// Word Hunt's rules data: the ten levels, the eight directions and the grid generator. Pure code
// (no drawing), shared by the Play scene and the menu's live backdrop (main.ts).
import { rng } from '@core';

export type Cell = [number, number];

export interface Level { n: number; words: number; dirs: number; time: number }

/** 10 levels: the grid grows, more words hide in more directions, the clock tightens. */
export const LEVELS: Level[] = [
  { n: 8, words: 5, dirs: 2, time: 150 },
  { n: 8, words: 6, dirs: 3, time: 150 },
  { n: 9, words: 7, dirs: 4, time: 165 },
  { n: 10, words: 8, dirs: 6, time: 175 },
  { n: 11, words: 9, dirs: 8, time: 185 },
  { n: 12, words: 10, dirs: 8, time: 190 },
  { n: 12, words: 10, dirs: 8, time: 175 },
  { n: 12, words: 11, dirs: 8, time: 170 },
  { n: 12, words: 11, dirs: 8, time: 160 },
  { n: 12, words: 12, dirs: 8, time: 160 },
];

// [dr, dc]: right, down, down-right, up-right, then the reversed four
export const DIRS: Cell[] = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]];

/** The highlighter colours of found words, in the order they are used. */
export const FOUND_COLORS = [0xff4fa3, 0x5dff7a, 0xffd23f, 0x3ee6ff, 0x8b5cff, 0xff9a2e, 0xec3013, 0x4fd1c5];

export interface Placed { text: string; cells: Cell[] }

/**
 * A level's grid: words from the pool (longest placed first), overlaps allowed where letters
 * agree, no chosen word containing another or its reverse; the rest filled with random letters
 * of the language's alphabet. Up to 40 attempts, then two fewer words.
 */
export function generate(L: Level, pool: string[], alphabet: string): { grid: string[][]; placed: Placed[] } {
  for (let attempt = 0; attempt < 40; attempt++) {
    const n = L.n;
    const grid: string[][] = Array.from({ length: n }, () => Array<string>(n).fill(''));
    const chosen: string[] = [];
    for (const w of rng.shuffle([...pool])) {
      if (chosen.length >= L.words) break;
      if ([...w].length > n) continue;
      const rev = [...w].reverse().join('');
      if (chosen.some((c) => c.includes(w) || w.includes(c) || c.includes(rev) || rev.includes(c))) continue;
      chosen.push(w);
    }
    chosen.sort((a, b) => b.length - a.length);
    const placed: Placed[] = [];
    let ok = true;
    for (const w of chosen) {
      const letters = [...w];
      let done = false;
      for (let tries = 0; tries < 300 && !done; tries++) {
        const [dr, dc] = DIRS[rng.int(0, L.dirs - 1)];
        const r0 = rng.int(0, n - 1), c0 = rng.int(0, n - 1);
        const r1 = r0 + dr * (letters.length - 1), c1 = c0 + dc * (letters.length - 1);
        if (r1 < 0 || r1 >= n || c1 < 0 || c1 >= n) continue;
        let fits = true;
        for (let i = 0; i < letters.length && fits; i++) {
          const ch = grid[r0 + dr * i][c0 + dc * i];
          if (ch !== '' && ch !== letters[i]) fits = false;
        }
        if (!fits) continue;
        const cells: Cell[] = [];
        for (let i = 0; i < letters.length; i++) {
          grid[r0 + dr * i][c0 + dc * i] = letters[i];
          cells.push([r0 + dr * i, c0 + dc * i]);
        }
        placed.push({ text: w, cells });
        done = true;
      }
      if (!done) { ok = false; break; }
    }
    if (!ok || placed.length < Math.min(L.words, 4)) continue;
    const abc = [...alphabet];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (grid[r][c] === '') grid[r][c] = rng.pick(abc);
    return { grid, placed };
  }
  // practically unreachable: fall back to fewer words
  return generate({ ...L, words: Math.max(3, L.words - 2) }, pool, alphabet);
}

/** The cells on the straight line from a to b (one of the 8 directions), or null. */
export function line(a: Cell, b: Cell): Cell[] | null {
  const dr = b[0] - a[0], dc = b[1] - a[1];
  if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return null;
  const len = Math.max(Math.abs(dr), Math.abs(dc));
  const sr = Math.sign(dr), sc = Math.sign(dc);
  const out: Cell[] = [];
  for (let i = 0; i <= len; i++) out.push([a[0] + sr * i, a[1] + sc * i]);
  return out;
}
