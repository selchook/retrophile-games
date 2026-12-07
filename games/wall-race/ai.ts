// Wall Race computer players. Pure TypeScript on top of rules.ts: the AI worker (ai-worker.ts),
// the scene's main-thread fallback and the node checks (check-rules.mjs) all call chooseMove().
//
// Two players (Normal): iterative-deepening alpha-beta (negamax) to depth 3 over every pawn move
// plus a pruned set of promising walls: the walls that cut the opponent's current shortest path
// (its first steps) or sit round the opponent's pawn, kept only when they make the opponent's
// path longer than they make our own, best first. The evaluation is the shortest-path race:
// (opponent's distance - own distance), walls in hand, and an exact verdict once neither side can
// wall any more. A time budget stops the deepening early; the best finished depth is played.
//
// Two players (Easy): one ply of the same evaluation with noise, fewer walls (and only once the
// player gets close), and a habit of simply walking its shortest path.
//
// Four players: one ply for everyone (fast, and fair to the human): run for the goal, or wall the
// leader (the opponent who would finish first if nobody walled) when that pays more.
//
// Against back-and-forth loops: a pawn move back onto a square from the AI's last few moves pays
// a penalty unless it is truly better, ties prefer the move that shortens the AI's own path, and a
// pawn move that gets it nowhere never beats walking its shortest path.
import { Game, PASS, SQ, G, N, INF, isWallMove, wallMove, sqX, sqY, onGoal, type Move } from './rules';

export type Level = 'easy' | 'normal';

const WIN = 100000;
/** Root moves within this much of the best are searched exactly, so the tie rules can sort them. */
const TIE_MARGIN = 80;
/** Normal's deepest search (plies); the time budget may stop it a depth earlier. */
export const NORMAL_DEPTH = 3;

interface Cand { m: Move; key: number }

/** A small seeded random source (the AI must be repeatable for tests). */
function rand(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

/** The walls that block the step from square a to the neighbouring square b. */
function blockersOf(a: number, b: number, out: Move[]): void {
  const ax = sqX(a), ay = sqY(a), bx = sqX(b), by = sqY(b);
  if (ax === bx) {
    // a vertical step: a horizontal wall in the groove between the two rows
    const y = Math.min(ay, by);
    for (const x of [ax - 1, ax]) if (x >= 0 && x < G) out.push(wallMove(x, y, 0));
  } else {
    const x = Math.min(ax, bx);
    for (const y of [ay - 1, ay]) if (y >= 0 && y < G) out.push(wallMove(x, y, 1));
  }
}

/** Candidate walls against `target` for a player: on its shortest path and round its pawn. */
function wallIdeas(g: Game, target: number, pathSteps: number): Move[] {
  const out: Move[] = [];
  const path = g.path(target);
  let at = g.pos[target];
  for (let i = 0; i < Math.min(pathSteps, path.length); i++) {
    blockersOf(at, path[i], out);
    at = path[i];
  }
  const tx = sqX(g.pos[target]), ty = sqY(g.pos[target]);
  for (let y = ty - 1; y <= ty; y++) for (let x = tx - 1; x <= tx; x++) {
    if (x < 0 || y < 0 || x >= G || y >= G) continue;
    out.push(wallMove(x, y, 0), wallMove(x, y, 1));
  }
  return [...new Set(out)];
}

// ================================================================ two players

class Duel {
  nodes = 0;
  deadline = 0;
  aborted = false;

  private g: Game;
  private wallCap: number;

  constructor(g: Game, wallCap: number) {
    this.g = g;
    this.wallCap = wallCap;
  }

  /** Static value for the player on turn. */
  eval(): number {
    const g = this.g, p = g.turn, q = 1 - p;
    // a finished game: the move that ended it was the opponent's (play() leaves the turn with the
    // winner), so the side to move here has lost
    if (g.winner >= 0) return -WIN;
    const dp = g.dist(p), dq = g.dist(q);
    // nobody can wall any more: the race is decided (the player on turn moves first)
    if (g.walls[p] === 0 && g.walls[q] === 0) return dp <= dq ? 5000 - dp * 10 : -5000 + dq * 10;
    let e = (dq - dp) * 100 + (g.walls[p] - g.walls[q]) * 22;
    // the side on turn is half a step ahead
    e += 40;
    // walls matter less once the opponent is close to the goal and cannot be stopped in time
    if (g.walls[q] === 0 && dp <= dq) e += 300;
    if (g.walls[p] === 0 && dq < dp) e -= 300;
    return e;
  }

  /** Moves for the player on turn, best guesses first. */
  moves(): Move[] {
    const g = this.g, p = g.turn, q = 1 - p;
    const dp = g.dist(p), dq = g.dist(q);
    const cand: Cand[] = [];
    for (const s of g.pawnMoves(p)) {
      const nd = g.dist(p, s);
      cand.push({ m: s, key: (dp - nd) * 100 + 1 });
    }
    if (g.walls[p] > 0) {
      const out = [0, 0];
      const walls: Cand[] = [];
      for (const m of wallIdeas(g, q, 6)) {
        if (!g.wallDists(m, p, out)) continue;
        const gain = (out[q] - dq) - (out[p] - dp);
        if (gain > 0) walls.push({ m, key: gain * 100 - 10 });
      }
      walls.sort((a, b) => b.key - a.key);
      cand.push(...walls.slice(0, this.wallCap));
    }
    cand.sort((a, b) => b.key - a.key);
    return cand.map((c) => c.m);
  }

  search(depth: number, alpha: number, beta: number): number {
    this.nodes++;
    if ((this.nodes & 255) === 0 && Date.now() > this.deadline) this.aborted = true;
    if (this.aborted) return 0;
    const g = this.g;
    if (g.winner >= 0 || depth === 0) {
      // a win sooner is worth more than a win later
      const e = this.eval();
      return e >= WIN ? WIN + depth : e <= -WIN ? -WIN - depth : e;
    }
    const ms = this.moves();
    if (!ms.length) { g.play(PASS); const v = -this.search(depth - 1, -beta, -alpha); g.undo(); return v; }
    let best = -Infinity;
    for (const m of ms) {
      g.play(m);
      const v = -this.search(depth - 1, -beta, -alpha);
      g.undo();
      if (this.aborted) return 0;
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  }

  /** Root: scores every move, with the anti back-and-forth rule and ties to the shortest path. */
  root(maxDepth: number): { move: Move; score: number; depth: number } {
    const g = this.g, p = g.turn;
    let order = this.moves();
    if (!order.length) return { move: g.legalMoves()[0] ?? PASS, score: 0, depth: 0 };
    const own = g.dist(p);
    const trail = g.trail[p];
    const tie = (m: Move): number => {
      if (isWallMove(m)) return 0;
      const nd = g.dist(p, m);
      let k = (own - nd) * 3;                 // forward is better among equals
      if (trail.slice(-4).includes(m) && nd >= own) k -= 60;   // never shuffle back and forth
      return k;
    };
    let best: { move: Move; score: number; depth: number } = { move: order[0], score: -Infinity, depth: 0 };
    for (let depth = 1; depth <= maxDepth; depth++) {
      const scored: Array<{ m: Move; v: number }> = [];
      let alpha = -Infinity;
      for (const m of order) {
        g.play(m);
        const v = -this.search(depth - 1, -Infinity, -alpha + TIE_MARGIN) + tie(m);
        g.undo();
        if (this.aborted) break;
        scored.push({ m, v });
        if (v > alpha) alpha = v;
      }
      if (this.aborted) break;
      scored.sort((a, b) => b.v - a.v);
      best = { move: scored[0].m, score: scored[0].v, depth };
      order = scored.map((s) => s.m);
      if (Math.abs(scored[0].v) >= WIN - 10) break;
    }
    return best;
  }
}

/** The step along the player's own shortest path (the timeout move, Easy's habit, a fallback). */
export function pathStep(g: Game, p = g.turn): Move {
  const moves = g.pawnMoves(p);
  if (!moves.length) return g.mustPass() ? PASS : g.legalMoves(p)[0] ?? PASS;
  let best = moves[0], bd = INF + 1;
  for (const s of moves) {
    const d = g.dist(p, s);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}

function duelEasy(g: Game, seed: number): Move {
  const r = rand(seed);
  const p = g.turn, q = 1 - p;
  // a third of the time it simply walks
  if (r() < 0.33) return pathStep(g);
  const dq = g.dist(q), dp = g.dist(p);
  const cand: Array<{ m: Move; v: number }> = [];
  for (const s of g.pawnMoves(p)) cand.push({ m: s, v: (dp - g.dist(p, s)) * 100 });
  // walls only once the player is getting close, and only some of them
  if (g.walls[p] > 0 && dq <= 5 && r() < 0.6) {
    const out = [0, 0];
    for (const m of wallIdeas(g, q, 3)) {
      if (r() < 0.4) continue;
      if (!g.wallDists(m, p, out)) continue;
      cand.push({ m, v: ((out[q] - dq) - (out[p] - dp)) * 80 - 40 });
    }
  }
  for (const c of cand) c.v += (r() - 0.5) * 140;
  cand.sort((a, b) => b.v - a.v);
  return cand.length ? cand[0].m : pathStep(g);
}

// ================================================================ four players

/** Turns until player i would finish walking from now, counted from the player on turn. */
function finishAt(g: Game, i: number, d: number): number {
  const n = g.players;
  return d * n + ((i - g.turn + n) % n);
}

function fourMove(g: Game, level: Level, seed: number): Move {
  const r = rand(seed);
  const p = g.turn, n = g.players;
  const easy = level === 'easy';
  if (easy && r() < 0.35) return pathStep(g);
  const d = g.pos.map((_, i) => g.dist(i));
  // the leader: the opponent who would finish first if nobody walled
  let leader = -1, lead = Infinity;
  for (let i = 0; i < n; i++) {
    if (i === p) continue;
    const f = finishAt(g, i, d[i]);
    if (f < lead) { lead = f; leader = i; }
  }
  const mine = finishAt(g, p, d[p]);
  // the race seen from here: the first and second opponent to finish against our own finish
  const value = (dist: number[]): number => {
    let first = Infinity, second = Infinity;
    for (let i = 0; i < n; i++) {
      if (i === p) continue;
      const f = finishAt(g, i, dist[i]);
      if (f < first) { second = first; first = f; } else if (f < second) second = f;
    }
    let v = first * 10 + second * 3 - finishAt(g, p, dist[p]) * 10;
    // an opponent about to arrive must be slowed now: the next turn may be too late
    for (let i = 0; i < n; i++) if (i !== p && d[i] <= 2 && dist[i] > d[i]) v += (dist[i] - d[i]) * 25;
    return v;
  };
  const trail = g.trail[p].slice(-4);
  const cand: Array<{ m: Move; v: number }> = [];
  for (const s of g.pawnMoves(p)) {
    const nd = g.dist(p, s);
    if (onGoal(g.goals[p], s)) return s;
    const dist = d.slice();
    dist[p] = nd;
    let v = value(dist) + (d[p] - nd) * 3;
    if (trail.includes(s) && nd >= d[p]) v -= 25;
    cand.push({ m: s, v });
  }
  // walls only matter when someone threatens to finish before us
  if (g.walls[p] > 0 && leader >= 0 && (lead <= mine + n || d[leader] <= 3)) {
    const out = d.slice();
    const ideas = wallIdeas(g, leader, easy ? 2 : 5);
    for (const m of ideas) {
      if (easy && r() < 0.5) continue;
      if (!g.wallDists(m, p, out)) continue;
      // a wall costs a turn of walking: it must be worth more than a step
      let v = value(out) - 6;
      // spending the last walls early is a waste
      if (g.walls[p] === 1 && d[leader] > 3) v -= 8;
      cand.push({ m, v });
    }
  }
  if (!cand.length) return g.mustPass() ? PASS : pathStep(g);
  if (easy) for (const c of cand) c.v += (r() - 0.5) * 16;
  cand.sort((a, b) => b.v - a.v);
  return cand[0].m;
}

// ================================================================ entry

export interface ThinkResult { move: Move; depth: number; nodes: number; ms: number }

/**
 * The move for the player on turn. `budgetMs` caps the two-player search (it stops deepening and
 * plays the best finished depth); `seed` makes the noisy levels repeatable.
 */
export function chooseMove(g0: Game, level: Level, budgetMs = 900, seed = 1, depth = NORMAL_DEPTH): ThinkResult {
  const t0 = Date.now();
  const g = g0.clone();
  if (g.over) return { move: PASS, depth: 0, nodes: 0, ms: 0 };
  if (g.mustPass()) return { move: PASS, depth: 0, nodes: 0, ms: Date.now() - t0 };
  // a winning step is always taken
  for (const s of g.pawnMoves()) if (onGoal(g.goals[g.turn], s)) return { move: s, depth: 0, nodes: 0, ms: Date.now() - t0 };
  if (g.players === 4) return { move: fourMove(g, level, seed), depth: 1, nodes: 0, ms: Date.now() - t0 };
  if (level === 'easy') return { move: duelEasy(g, seed), depth: 1, nodes: 0, ms: Date.now() - t0 };
  const duel = new Duel(g, 9);
  duel.deadline = t0 + budgetMs;
  const r = duel.root(depth);
  const move = r.move;
  return { move, depth: r.depth, nodes: duel.nodes, ms: Date.now() - t0 };
}

export { N, SQ };
