// Wall Race rules engine: pure TypeScript, no Phaser, no DOM. The scene, the AI (ai.ts), the AI
// worker and the node checks (check-rules.mjs) all play through this one module, so every screen
// and every test applies exactly the same rules.
//
// The board is 9×9 squares, (x, y) with x = column 0..8 left to right and y = row 0..8 top to
// bottom; square index s = y * 9 + x. Walls sit in the grooves between squares and are two squares
// long. A wall is named by its midpoint, the groove crossing ("anchor") (ax, ay), 0..7 each, between
// squares (ax, ay), (ax + 1, ay), (ax, ay + 1) and (ax + 1, ay + 1):
//   - a horizontal wall at (ax, ay) separates rows ay and ay + 1 in columns ax and ax + 1;
//   - a vertical wall at (ax, ay) separates columns ax and ax + 1 in rows ay and ay + 1.
//
// Moves are small integers, which keeps the search fast and the online messages tiny:
//   0..80              the pawn steps (or jumps) to that square;
//   81 + o * 64 + a    a wall, o = 0 horizontal / 1 vertical, a = ay * 8 + ax;
//   PASS (-1)          only when the player has no legal move at all (a 4-player corner case).
// Only erasable TypeScript here (no enums, no parameter properties).

export const N = 9;
export const G = N - 1;
export const SQ = N * N;
export const ANCH = G * G;
export const PASS = -1;
/** A round that reaches this many turns without a winner ends level (never in normal play). */
export const MAX_PLIES = 400;

export type Orient = 0 | 1;
export type Move = number;
export type WallVerdict = 'ok' | 'bounds' | 'overlap' | 'cross' | 'block' | 'none';

export const sqOf = (x: number, y: number): number => y * N + x;
export const sqX = (s: number): number => s % N;
export const sqY = (s: number): number => (s / N) | 0;
export const isWallMove = (m: Move): boolean => m >= SQ;
export const wallMove = (x: number, y: number, o: Orient): Move => SQ + o * ANCH + y * G + x;
export function wallOf(m: Move): { x: number; y: number; o: Orient } {
  const w = m - SQ;
  const a = w & 63;
  return { x: a % G, y: (a / G) | 0, o: (w >> 6) as Orient };
}

/** Directions: 0 up (y - 1), 1 right (x + 1), 2 down (y + 1), 3 left (x - 1). */
export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];
const STEP = [-N, 1, N, -1];

/** A player's goal: every square whose `axis` coordinate equals `line`. */
export interface Goal { axis: 'x' | 'y'; line: number }

/**
 * The four seats round the board, clockwise seen from above: 0 bottom (aims for the top row),
 * 1 left (aims for the right column), 2 top (aims for the bottom row), 3 right (aims for the
 * left column). Two players use seats 0 and 2; four players use all four.
 */
export const SIDES: ReadonlyArray<{ start: number; goal: Goal }> = [
  { start: sqOf(4, 8), goal: { axis: 'y', line: 0 } },
  { start: sqOf(0, 4), goal: { axis: 'x', line: 8 } },
  { start: sqOf(4, 0), goal: { axis: 'y', line: 8 } },
  { start: sqOf(8, 4), goal: { axis: 'x', line: 0 } },
];

/** Walls each player starts with: 10 in a two-player game, 5 with four players. */
export const wallsFor = (players: number): number => (players === 4 ? 5 : 10);

export function onGoal(goal: Goal, s: number): boolean {
  return (goal.axis === 'y' ? sqY(s) : sqX(s)) === goal.line;
}

/** A compact copy of a game for the AI worker and the online resync. */
export interface Snapshot {
  sides: number[];
  pos: number[];
  walls: number[];
  turn: number;
  ply: number;
  winner: number;
  placed: number[];
  /** The last few squares of each player's pawn (the AI's anti back-and-forth memory). */
  trail: number[][];
}

interface Step { m: Move; p: number; from: number }

// Shared BFS buffers (the engine is single-threaded): a queue and a visit stamp per square.
const queue = new Int16Array(SQ);
const seen = new Int32Array(SQ);
const prev = new Int16Array(SQ);
let stamp = 1;
const INF = 999;

export class Game {
  /** Seat (0..3, see SIDES) of each player. */
  sides: number[];
  goals: Goal[];
  pos: number[];
  walls: number[];
  turn = 0;
  ply = 0;
  /** Index of the player who reached their goal, or -1. */
  winner = -1;
  /** Wall anchors taken by a horizontal (h) or vertical (v) wall. */
  h = new Uint8Array(ANCH);
  v = new Uint8Array(ANCH);
  /** Blocked steps: bS[s] between s and the square below it, bE[s] between s and the one to its right. */
  bS = new Uint8Array(SQ);
  bE = new Uint8Array(SQ);
  /** Walls on the board, in the order they were placed (as moves). */
  placed: Move[] = [];
  hist: Step[] = [];
  trail: number[][];

  constructor(players: 2 | 4 = 2, first = 0) {
    this.sides = players === 4 ? [0, 1, 2, 3] : [0, 2];
    this.goals = this.sides.map((s) => SIDES[s].goal);
    this.pos = this.sides.map((s) => SIDES[s].start);
    this.walls = this.sides.map(() => wallsFor(players));
    this.turn = first % this.sides.length;
    this.trail = this.sides.map(() => []);
  }

  get players(): number { return this.sides.length; }
  get over(): boolean { return this.winner >= 0 || this.drawn; }
  get drawn(): boolean { return this.winner < 0 && this.ply >= MAX_PLIES; }

  /** The player whose pawn stands on square s, or -1. */
  occupant(s: number): number {
    for (let i = 0; i < this.pos.length; i++) if (this.pos[i] === s) return i;
    return -1;
  }

  /** True when a pawn may step from s one square in direction d (no wall, not off the board). */
  canStep(s: number, d: number): boolean {
    const x = s % N, y = (s / N) | 0;
    switch (d) {
      case 0: return y > 0 && !this.bS[s - N];
      case 1: return x < G && !this.bE[s];
      case 2: return y < G && !this.bS[s];
      default: return x > 0 && !this.bE[s - 1];
    }
  }

  // ------------------------------------------------------------ pawn moves

  /**
   * The squares player p's pawn may move to:
   *   - one square up, down, left or right, unless a wall is in the way;
   *   - face to face with another pawn: straight over it, when nothing is behind it;
   *   - when the straight jump is blocked (a wall, the board's edge or, with four players, a
   *     second pawn behind it: jumping two pawns is not allowed): diagonally to either side of that
   *     pawn, unless a wall stands on that side of it or the square is taken.
   * Jumps never chain: a pawn jumps over exactly one pawn.
   */
  pawnMoves(p = this.turn): number[] {
    const out: number[] = [];
    const s = this.pos[p];
    for (let d = 0; d < 4; d++) {
      if (!this.canStep(s, d)) continue;
      const n = s + STEP[d];
      if (this.occupant(n) < 0) { out.push(n); continue; }
      if (this.canStep(n, d) && this.occupant(n + STEP[d]) < 0) { out.push(n + STEP[d]); continue; }
      for (const d2 of [(d + 1) & 3, (d + 3) & 3]) {
        if (!this.canStep(n, d2)) continue;
        const t = n + STEP[d2];
        if (this.occupant(t) < 0 && !out.includes(t)) out.push(t);
      }
    }
    return out;
  }

  // ------------------------------------------------------------ walls

  /** Puts a wall's blocks on the board (no checks); `k` = 1 places, -1 lifts. */
  private mark(m: Move, k: number): void {
    const { x, y, o } = wallOf(m);
    const a = y * G + x;
    if (o === 0) {
      this.h[a] += k;
      this.bS[sqOf(x, y)] += k;
      this.bS[sqOf(x + 1, y)] += k;
    } else {
      this.v[a] += k;
      this.bE[sqOf(x, y)] += k;
      this.bE[sqOf(x, y + 1)] += k;
    }
  }

  /**
   * Whether a wall fits where it is asked for, without the path test: on the board, not on top of
   * (or half over) another wall, not crossing one at the same midpoint.
   */
  wallFits(m: Move): WallVerdict {
    if (!Number.isInteger(m) || m < SQ || m >= SQ + 2 * ANCH) return 'bounds';
    const { x, y, o } = wallOf(m);
    const a = y * G + x;
    if (o === 0) {
      if (this.h[a] || (x > 0 && this.h[a - 1]) || (x < G - 1 && this.h[a + 1])) return 'overlap';
      if (this.v[a]) return 'cross';
    } else {
      if (this.v[a] || (y > 0 && this.v[a - G]) || (y < G - 1 && this.v[a + G])) return 'overlap';
      if (this.h[a]) return 'cross';
    }
    return 'ok';
  }

  /**
   * The full verdict on player p placing wall m: 'none' with no walls left, then the fit, then
   * 'block' when the wall would leave any player (every player, not only the opponent) without a
   * path to their goal. Pawns never block a path for this test; only walls do.
   */
  wallCheck(m: Move, p = this.turn): WallVerdict {
    if (this.walls[p] <= 0) return 'none';
    const fit = this.wallFits(m);
    if (fit !== 'ok') return fit;
    this.mark(m, 1);
    let ok = true;
    for (let i = 0; i < this.pos.length && ok; i++) if (this.dist(i) >= INF) ok = false;
    this.mark(m, -1);
    return ok ? 'ok' : 'block';
  }

  /**
   * For the AI: when wall m is legal for p, every player's shortest distance with it in place
   * (written into `out`), else null. One pass does the legality test and the evaluation.
   */
  wallDists(m: Move, p: number, out: number[]): boolean {
    if (this.walls[p] <= 0 || this.wallFits(m) !== 'ok') return false;
    this.mark(m, 1);
    let ok = true;
    for (let i = 0; i < this.pos.length; i++) {
      out[i] = this.dist(i);
      if (out[i] >= INF) { ok = false; break; }
    }
    this.mark(m, -1);
    return ok;
  }

  // ------------------------------------------------------------ paths

  /** Shortest number of steps from player p's pawn to their goal, through walls only (pawns ignored). INF when cut off. */
  dist(p: number, from = this.pos[p]): number {
    const goal = this.goals[p];
    if (onGoal(goal, from)) return 0;
    const st = ++stamp;
    let head = 0, tail = 0;
    queue[tail++] = from;
    seen[from] = st;
    prev[from] = 0;
    // prev[] doubles as the distance here
    while (head < tail) {
      const s = queue[head++];
      const dn = prev[s] + 1;
      for (let d = 0; d < 4; d++) {
        if (!this.canStep(s, d)) continue;
        const n = s + STEP[d];
        if (seen[n] === st) continue;
        if (onGoal(goal, n)) return dn;
        seen[n] = st;
        prev[n] = dn;
        queue[tail++] = n;
      }
    }
    return INF;
  }

  /**
   * One shortest path for player p as the squares after the pawn's own, ending on the goal (the
   * "show path" hint and the AI's wall candidates). Empty on the goal or when cut off. Ties prefer
   * going straight towards the goal.
   */
  path(p: number, from = this.pos[p]): number[] {
    const goal = this.goals[p];
    if (onGoal(goal, from)) return [];
    const st = ++stamp;
    let head = 0, tail = 0;
    queue[tail++] = from;
    seen[from] = st;
    prev[from] = -1;
    // the goal's direction first, so straight runs are preferred among equal paths
    const order = goal.axis === 'y' ? (goal.line === 0 ? [0, 1, 3, 2] : [2, 1, 3, 0]) : goal.line === 0 ? [3, 0, 2, 1] : [1, 0, 2, 3];
    while (head < tail) {
      const s = queue[head++];
      for (const d of order) {
        if (!this.canStep(s, d)) continue;
        const n = s + STEP[d];
        if (seen[n] === st) continue;
        seen[n] = st;
        prev[n] = s;
        if (onGoal(goal, n)) {
          const out: number[] = [];
          for (let c = n; c !== from; c = prev[c]) out.push(c);
          return out.reverse();
        }
        queue[tail++] = n;
      }
    }
    return [];
  }

  // ------------------------------------------------------------ turns

  /** Every legal move of player p (each wall is fully checked: for the UI and tests, not the search). */
  legalMoves(p = this.turn): Move[] {
    const out: Move[] = this.pawnMoves(p);
    if (this.walls[p] > 0) for (let m = SQ; m < SQ + 2 * ANCH; m++) if (this.wallCheck(m, p) === 'ok') out.push(m);
    return out;
  }

  /** True when the player on turn has no legal move at all (then, and only then, they pass). */
  mustPass(): boolean {
    if (this.pawnMoves().length) return false;
    if (this.walls[this.turn] <= 0) return true;
    for (let m = SQ; m < SQ + 2 * ANCH; m++) if (this.wallCheck(m) === 'ok') return false;
    return true;
  }

  /** Whether move m is legal for the player on turn now. */
  isLegal(m: Move): boolean {
    if (this.over) return false;
    if (m === PASS) return this.mustPass();
    if (isWallMove(m)) return this.wallCheck(m) === 'ok';
    return Number.isInteger(m) && this.pawnMoves().includes(m);
  }

  /** Plays a move for the player on turn (it must be legal: check with isLegal first). */
  play(m: Move): void {
    const p = this.turn;
    const from = this.pos[p];
    if (m !== PASS) {
      if (isWallMove(m)) {
        this.mark(m, 1);
        this.walls[p]--;
        this.placed.push(m);
      } else {
        this.pos[p] = m;
        const tr = this.trail[p];
        tr.push(from);
        if (tr.length > 6) tr.shift();
        if (onGoal(this.goals[p], m)) this.winner = p;
      }
    }
    this.hist.push({ m, p, from });
    this.ply++;
    if (this.winner < 0) this.turn = (p + 1) % this.sides.length;
  }

  /** Takes back the last move. */
  undo(): void {
    const st = this.hist.pop();
    if (!st) return;
    if (st.m !== PASS) {
      if (isWallMove(st.m)) {
        this.mark(st.m, -1);
        this.walls[st.p]++;
        this.placed.pop();
      } else {
        this.pos[st.p] = st.from;
        this.trail[st.p].pop();
      }
    }
    this.ply--;
    this.turn = st.p;
    this.winner = -1;
  }

  /** The last move played, or null. */
  last(): { m: Move; p: number; from: number } | null {
    return this.hist.length ? this.hist[this.hist.length - 1] : null;
  }

  snapshot(): Snapshot {
    return {
      sides: [...this.sides], pos: [...this.pos], walls: [...this.walls], turn: this.turn, ply: this.ply,
      winner: this.winner, placed: [...this.placed], trail: this.trail.map((t) => [...t]),
    };
  }

  static from(s: Snapshot): Game {
    const g = new Game(s.sides.length === 4 ? 4 : 2, 0);
    g.sides = [...s.sides];
    g.goals = g.sides.map((i) => SIDES[i].goal);
    g.pos = [...s.pos];
    g.walls = [...s.walls];
    g.turn = s.turn;
    g.ply = s.ply;
    g.winner = s.winner;
    for (const m of s.placed) { g.mark(m, 1); g.placed.push(m); }
    g.trail = s.trail.map((t) => [...t]);
    return g;
  }

  clone(): Game {
    return Game.from(this.snapshot());
  }
}

export { INF };
