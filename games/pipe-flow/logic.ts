// The grid's rules, shared by the Play scene and the menu's live backdrop (main.ts): pipe shapes
// and their openings, the grid sizes, and the generator of a solvable, scrambled grid.
import { rng } from '@core';

export type Kind = 'elbow' | 'straight' | 'tee' | 'cross';
export const N = 1, E = 2, S = 4, W = 8;
export const DIRS = [N, E, S, W];
export const DR: Record<number, [number, number]> = { [N]: [-1, 0], [E]: [0, 1], [S]: [1, 0], [W]: [0, -1] };
export const OPP: Record<number, number> = { [N]: S, [S]: N, [E]: W, [W]: E };
/** Openings of each sprite at rotation 0 (sprite art: elbow = E+S, straight = N+S, tee = W+E+S). */
export const BASE: Record<Kind, number> = { elbow: E | S, straight: N | S, tee: W | E | S, cross: 15 };
/** Grid sizes (cols, rows) by level; the last repeats. */
export const SIZES: Array<[number, number]> = [[5, 5], [5, 6], [6, 7], [6, 8], [7, 8], [7, 9]];

/** The openings of a mask turned r quarter turns clockwise. */
export const rot = (m: number, r: number): number => {
  for (let i = 0; i < r; i++) m = ((m << 1) | (m >> 3)) & 15;
  return m;
};

export interface Grid {
  cols: number;
  rows: number;
  /** The source's column (top row) and the drain's column (bottom row). */
  cs: number;
  cd: number;
  kinds: Kind[];
  /** The scrambled rotations the level starts with. */
  rots: number[];
  /** Rotations of the generated solution. */
  solution: number[];
  /** The route from the source to the drain, cell indices in order. */
  path: number[];
}

/** The direction from cell a to its neighbour b. */
function dirBetween(cols: number, a: number, b: number): number {
  const dr = Math.floor(b / cols) - Math.floor(a / cols), dc = (b % cols) - (a % cols);
  return dr < 0 ? N : dr > 0 ? S : dc > 0 ? E : W;
}

/** Random self-avoiding path from the top (column cs) to the bottom (column cd). */
function makePath(cols: number, rows: number, level: number): { path: number[]; cs: number; cd: number } {
  const n = cols * rows;
  const minLen = rows + Math.min(6, 1 + level), maxLen = Math.floor(n * 0.6);
  for (let attempt = 0; attempt < 300; attempt++) {
    const cs = rng.int(0, cols - 1);
    const cd = rng.int(0, cols - 1);
    const start = cs, end = (rows - 1) * cols + cd;
    const path = [start];
    const seen = new Set([start]);
    let budget = 3000;
    const dfs = (cur: number): boolean => {
      if (cur === end) return path.length >= minLen;
      if (--budget < 0 || path.length >= maxLen) return false;
      const r = Math.floor(cur / cols), c = cur % cols;
      const nb = rng.shuffle(DIRS.map((d) => [r + DR[d][0], c + DR[d][1]]).filter(([rr, cc]) => rr >= 0 && cc >= 0 && rr < rows && cc < cols).map(([rr, cc]) => rr * cols + cc));
      for (const q of nb) {
        if (seen.has(q)) continue;
        seen.add(q); path.push(q);
        if (dfs(q)) return true;
        seen.delete(q); path.pop();
      }
      return false;
    };
    if (dfs(start)) return { path, cs, cd };
  }
  // fallback: straight down then across
  return { path: [...Array(rows).keys()].map((r) => r * cols), cs: 0, cd: 0 };
}

/**
 * A grid of a level: a route of elbows and straights from the source to the drain, random decoys
 * (elbow, straight, tee, cross 3:2:2:1) everywhere else, and every route pipe turned 1-3 quarter
 * turns away from its solution, so the grid is solvable and never starts solved.
 */
export function generate(level: number): Grid {
  const [cols, rows] = SIZES[Math.min(level - 1, SIZES.length - 1)];
  const { path, cs, cd } = makePath(cols, rows, level);
  const n = cols * rows;
  const kinds: Kind[] = new Array(n);
  const rots: number[] = new Array(n).fill(0);
  const onPath = new Set(path);
  for (let k = 0; k < path.length; k++) {
    const i = path[k];
    const inDir = k === 0 ? N : dirBetween(cols, i, path[k - 1]);
    const outDir = k === path.length - 1 ? S : dirBetween(cols, i, path[k + 1]);
    const need = inDir | outDir;
    kinds[i] = OPP[inDir] === outDir ? 'straight' : 'elbow';
    rots[i] = [0, 1, 2, 3].find((r) => rot(BASE[kinds[i]], r) === need)!;
  }
  const decoyPool: Kind[] = ['elbow', 'elbow', 'elbow', 'straight', 'straight', 'tee', 'tee', 'cross'];
  for (let i = 0; i < n; i++) if (!onPath.has(i)) { kinds[i] = rng.pick(decoyPool); rots[i] = rng.int(0, 3); }
  const solution = [...rots];
  // scramble every rotation; make sure the level does not start solved
  for (const i of path) rots[i] = (rots[i] + rng.int(1, 3)) % 4;
  return { cols, rows, cs, cd, kinds, rots, solution, path };
}

/** The neighbour of cell i in direction d, or -1 off the grid. */
export function neighbor(cols: number, rows: number, i: number, d: number): number {
  const r = Math.floor(i / cols) + DR[d][0], c = (i % cols) + DR[d][1];
  if (r < 0 || c < 0 || r >= rows || c >= cols) return -1;
  return r * cols + c;
}
