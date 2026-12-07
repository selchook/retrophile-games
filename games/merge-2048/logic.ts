// The slide rule of 2048, shared by the Play scene and the menu's live backdrop (main.ts): every
// tile moves as far as it can in the direction, equal tiles that meet merge once (the front one
// takes the doubled value, the other is marked dead and slides onto it). Pure: it works on any
// objects with a value and a cell, so the backdrop's bot can also play on plain numbers.

export type Dir = 'up' | 'down' | 'left' | 'right';
export const DIRS: Dir[] = ['up', 'down', 'left', 'right'];
export const N = 4;

export interface Cell { v: number; r: number; c: number; dead?: boolean; merged?: boolean }

/** The four lines of the board, each from the side the tiles slide to. */
export function lines(d: Dir): Array<Array<[number, number]>> {
  const out: Array<Array<[number, number]>> = [];
  for (let i = 0; i < N; i++) {
    const line: Array<[number, number]> = [];
    for (let j = 0; j < N; j++) {
      if (d === 'left') line.push([i, j]);
      else if (d === 'right') line.push([i, N - 1 - j]);
      else if (d === 'up') line.push([j, i]);
      else line.push([N - 1 - j, i]);
    }
    out.push(line);
  }
  return out;
}

export interface Slide<T extends Cell> {
  /** The board after the move (dead tiles left out). */
  next: (T | null)[][];
  /** Every tile that took part, with its new cell; merged ones carry the doubled value. */
  moving: T[];
  moved: boolean;
  /** The sum of the merged tiles' new values. */
  gained: number;
}

/**
 * One slide. Tiles get their new `r` / `c`; a merge doubles the front tile's `v` and sets its
 * `merged` (cleared by the caller once drawn) and the other's `dead`. A slide that changes nothing
 * clears the marks again and reports `moved: false`.
 */
export function slide<T extends Cell>(grid: (T | null)[][], d: Dir): Slide<T> {
  const next: (T | null)[][] = Array.from({ length: N }, () => new Array<T | null>(N).fill(null));
  const moving: T[] = [];
  let moved = false, gained = 0;
  for (const line of lines(d)) {
    let slot = 0;
    let last: T | null = null;
    for (const [r, c] of line) {
      const tile = grid[r][c];
      if (!tile) continue;
      if (last && !last.merged && last.v === tile.v) {
        last.merged = true;
        last.v *= 2;
        gained += last.v;
        tile.dead = true;
        tile.r = last.r; tile.c = last.c;
        moving.push(tile);
        moved = true;
        continue;
      }
      const [nr, nc] = line[slot++];
      if (nr !== r || nc !== c) moved = true;
      tile.r = nr; tile.c = nc;
      next[nr][nc] = tile;
      moving.push(tile);
      last = tile;
    }
  }
  if (!moved) for (const m of moving) m.merged = false;
  return { next, moving, moved, gained };
}

/** Whether any slide can still change the board (an empty cell or two equal neighbours). */
export function canMove(v: number[][]): boolean {
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if (!v[r][c]) return true;
    if (c < N - 1 && v[r][c] === v[r][c + 1]) return true;
    if (r < N - 1 && v[r][c] === v[r + 1][c]) return true;
  }
  return false;
}

/** A slide on plain numbers (0 = empty): the new values and the points, or null when nothing moves. */
export function slideValues(v: number[][], d: Dir): { vals: number[][]; gained: number } | null {
  const grid = v.map((row, r) => row.map((x, c): Cell | null => (x ? { v: x, r, c } : null)));
  const s = slide(grid, d);
  if (!s.moved) return null;
  return { vals: s.next.map((row) => row.map((t) => t?.v ?? 0)), gained: s.gained };
}

/**
 * The backdrop's bot (main.ts): a greedy corner player. It weighs each slide by the empty cells
 * it leaves, the points it makes and how well the big tiles hug the bottom-left corner, and
 * slides up only when nothing else moves. Sensible play that builds 256s and 512s before it locks.
 */
export function botMove(v: number[][]): Dir | null {
  let best: Dir | null = null, bs = -Infinity;
  for (const d of DIRS) {
    const s = slideValues(v, d);
    if (!s) continue;
    let empty = 0, shape = 0;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const x = s.vals[r][c];
      if (!x) { empty++; continue; }
      // big tiles low and to the left
      shape += Math.log2(x) * (r + 1) * (N - c);
    }
    const score = empty * 12 + Math.log2(s.gained + 1) * 3 + shape * 0.6 - (d === 'up' ? 400 : 0) + Math.random() * 2;
    if (score > bs) { bs = score; best = d; }
  }
  return best;
}
