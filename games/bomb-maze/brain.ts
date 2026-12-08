import { COLS, ROWS, DIRS, WALL, CRATE, FUSE, idx } from './view';

// The bots' reading of the maze: blast shapes, a danger map that predicts every blast (chains
// included) and a breadth-first search through it. Pure functions over the board's state, shared
// by the Play scene's bots and the menu's attract mode (demo.ts).

export const INF = 1e9;

/** What the brain reads of a maze. */
export interface BoardState {
  grid: Uint8Array;
  bombAt: ArrayLike<unknown>;
  bombs: ReadonlyArray<{ c: number; range: number; t: number }>;
  flameUntil: Float32Array;
  now: number;
}

/** The cells a bomb on `c` with `range` sets alight. */
export function blastCells(s: BoardState, c: number, range: number): number[] {
  const out = [c];
  const x0 = c % COLS, y0 = Math.floor(c / COLS);
  for (const [dx, dy] of DIRS) {
    for (let k = 1; k <= range; k++) {
      const x = x0 + dx * k, y = y0 + dy * k;
      const i = idx(x, y);
      if (s.grid[i] === WALL) break;
      out.push(i);
      if (s.grid[i] === CRATE || s.bombAt[i]) break;
    }
  }
  return out;
}

/** Seconds until each cell is in a blast (chains included); 0 for burning cells, INF when safe. */
export function danger(s: BoardState, extra?: { c: number; range: number }): Float32Array {
  const d = new Float32Array(COLS * ROWS).fill(INF);
  for (let i = 0; i < d.length; i++) if (s.flameUntil[i] > s.now) d[i] = 0;
  const list = s.bombs.map((b) => ({ c: b.c, range: b.range, t: b.t }));
  if (extra) list.push({ c: extra.c, range: extra.range, t: FUSE });
  // chain reactions: a bomb inside an earlier blast goes off with it
  for (let pass = 0; pass < list.length; pass++) {
    let changed = false;
    for (const b of list) for (const i of blastCellsSim(s, b.c, b.range, list)) {
      const o = list.find((q) => q.c === i && q !== b);
      if (o && o.t > b.t) { o.t = b.t; changed = true; }
    }
    if (!changed) break;
  }
  for (const b of list) for (const i of blastCellsSim(s, b.c, b.range, list)) d[i] = Math.min(d[i], b.t);
  return d;
}

function blastCellsSim(s: BoardState, c: number, range: number, list: Array<{ c: number }>): number[] {
  const out = [c];
  const x0 = c % COLS, y0 = Math.floor(c / COLS);
  for (const [dx, dy] of DIRS) {
    for (let k = 1; k <= range; k++) {
      const i = idx(x0 + dx * k, y0 + dy * k);
      if (s.grid[i] === WALL) break;
      out.push(i);
      if (s.grid[i] === CRATE || list.some((q) => q.c === i)) break;
    }
  }
  return out;
}

/**
 * Breadth-first search from `start` for an actor walking `speed` cells per second. Cells are
 * passable when free and not burning, and a cell that will blow up is only crossed if we get there
 * well before it does. Returns the first step towards the nearest cell that satisfies `goal`, or null.
 */
export function search(s: BoardState, speed: number, start: number, d: Float32Array, goal: (i: number) => boolean, avoidDanger: boolean, blocked = -1): [number, number] | null {
  const prev = new Int16Array(COLS * ROWS).fill(-1);
  const dist = new Int16Array(COLS * ROWS).fill(-1);
  const q = [start];
  dist[start] = 0;
  while (q.length) {
    const c = q.shift()!;
    if (c !== start && goal(c)) {
      let k = c;
      while (prev[k] !== start) k = prev[k];
      return [(k % COLS) - (start % COLS), Math.floor(k / COLS) - Math.floor(start / COLS)];
    }
    const x = c % COLS, y = Math.floor(c / COLS);
    for (const [dx, dy] of DIRS) {
      const n = idx(x + dx, y + dy);
      if (dist[n] >= 0 || n === blocked) continue;
      if (s.grid[n] !== 0 || s.bombAt[n]) continue;
      const arrive = (dist[c] + 1) / speed;
      if (d[n] < INF) {
        if (avoidDanger) continue;
        if (d[n] === 0 || d[n] - arrive < 0.45) continue;
      }
      dist[n] = dist[c] + 1;
      prev[n] = c;
      q.push(n);
    }
  }
  return null;
}

/** Whether a bomb on `from` with `range` would reach `target`. */
export function inLine(s: BoardState, from: number, range: number, target: number): boolean {
  return blastCells(s, from, range).includes(target);
}
