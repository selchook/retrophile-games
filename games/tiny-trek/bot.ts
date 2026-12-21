// Tiny Trek: the solver and the bots, on the pure rules (sim.ts).
//   - placeSolution: the level's own solution (levels.ts), what the in-game autopilot plays;
//   - solve: a search over the helpers the tray holds, guided by where the trekkers really walk (a
//     helper only matters on a tile someone steps on or bumps into), shortest first;
//   - randomPlay: every helper dropped on a random legal tile with a random way ("no plan at all").
import { PIECES, type Dir, type PieceKind, type Tune } from './defs';
import { Sim, Board, type LevelDef } from './sim';

export type Goal = 'clear' | 'all' | 'best';
export type Move = [PieceKind, number, number, Dir?];

export function met(s: Sim, goal: Goal): boolean {
  if (s.state !== 'clear') return false;
  if (goal === 'clear') return true;
  if (s.home < s.total) return false;
  return goal === 'all' || s.star;
}

/** Puts the level's own solution down on a fresh island (returns false when a piece does not fit). */
export function placeSolution(s: Sim): boolean {
  for (const [kind, c, r, dir] of s.b.def.solution) if (!s.place(kind, s.b.idx(c, r), dir ?? 0)) return false;
  return true;
}

/** The tiles the trekkers stand on or bump into during a run, in the order they first do. */
function touched(s: Sim): number[] {
  const seen = new Set<number>(), out: number[] = [];
  const add = (i: number) => { if (i >= 0 && !seen.has(i)) { seen.add(i); out.push(i); } };
  add(s.b.pipeFront);
  while (s.state === 'plan' || s.state === 'run') {
    s.step();
    for (const w of s.walkers) if (w.st === 1) { add(w.i); add(s.b.nb(w.i, w.dir)); add(s.b.nb(s.b.nb(w.i, w.dir), w.dir)); }
  }
  return out;
}

export interface SolveResult { moves: Move[]; sims: number }

/** The shortest set of helpers that meets `goal` (iterative deepening), or null within `budget` runs. */
export function solve(def: LevelDef, tn: Tune, goal: Goal = 'clear', budget = 60000): SolveResult | null {
  const board = new Board(def);
  let sims = 0;
  const memo = new Set<string>();
  const total = PIECES.reduce((a, k) => a + ((def.pieces[k] ?? 0) + (def.pieces[k] ? tn.extra : 0)), 0);
  const build = (moves: Move[]): Sim => { const s = new Sim(board, tn); s.quiet = true; for (const [k, c, r, d] of moves) s.place(k, s.b.idx(c, r), d ?? 0); return s; };
  const dfs = (moves: Move[], depth: number): Move[] | null => {
    if (sims > budget) return null;
    const key = moves.map((m) => m.join(',')).sort().join(';');
    if (memo.has(key + '#' + depth)) return null;
    memo.add(key + '#' + depth);
    sims++;
    const s = build(moves);
    const probe = build(moves);
    const tiles = touched(probe);
    s.runOut();
    if (met(s, goal)) return moves;
    if (depth === 0) return null;
    const base = build(moves);
    for (const i of tiles) {
      for (const kind of PIECES) {
        if (base.left[kind] <= 0) continue;
        const spots: number[] = kind === 'plank' ? [0, 1, 2, 3].map((d) => board.nb(i, d)).concat([i]) : [i];
        for (const j of spots) {
          if (j < 0 || base.canPlace(kind, j) !== 'ok') continue;
          const dirs: Dir[] = kind === 'arrow' ? [0, 1, 2, 3] : kind === 'ladder' ? board.wallDirs(j) : [0];
          for (const d of dirs) {
            const r = dfs([...moves, [kind, board.col(j), board.row(j), d]], depth - 1);
            if (r) return r;
          }
        }
      }
    }
    return null;
  };
  for (let depth = 0; depth <= total; depth++) {
    memo.clear();
    const r = dfs([], depth);
    if (r) return { moves: r, sims };
    if (sims > budget) break;
  }
  return null;
}

/** Every helper dropped on a random legal tile with a random way, then the run. */
export function randomPlay(def: LevelDef, tn: Tune, rnd: () => number): Sim {
  const s = new Sim(def, tn);
  s.quiet = true;
  for (const kind of PIECES) {
    while (s.left[kind] > 0) {
      const spots = s.b.cells.map((_, i) => i).filter((i) => s.canPlace(kind, i) === 'ok');
      if (!spots.length) break;
      s.place(kind, spots[Math.floor(rnd() * spots.length)], Math.floor(rnd() * 4) as Dir);
    }
  }
  return s.runOut();
}

/** A small seeded random (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
