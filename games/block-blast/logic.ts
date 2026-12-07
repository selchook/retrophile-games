// The pieces of Block Burst and the board's pure rules (does a shape fit, which lines a placement
// fills), shared by the Play scene and the menu's live backdrop (main.ts). No Phaser here.

/** puzzle2 square tiles (the orange set is numbered one higher). */
export const BLOCK_TILES = [
  'tiles_red/tilered_01.png', 'tiles_blue/tileblue_01.png', 'tiles_green/tilegreen_01.png',
  'tiles_yellow/tileyellow_01.png', 'tiles_pink/tilepink_01.png', 'tiles_orange/tileorange_02.png',
];
export const TINTS = [0xff4f4f, 0x3ea8ff, 0x5dd65d, 0xffd23f, 0xff79c6, 0xff9a3c];

export const N = 8;

export type Shape = [number, number][];
const rot = (s: Shape): Shape => s.map(([x, y]) => [-y, x] as [number, number]);
const norm = (s: Shape): Shape => {
  const mx = Math.min(...s.map((p) => p[0])), my = Math.min(...s.map((p) => p[1]));
  return s.map(([x, y]) => [x - mx, y - my] as [number, number]);
};
const rots = (s: Shape, n = 4): Shape[] => {
  const out: Shape[] = [norm(s)];
  for (let i = 1; i < n; i++) out.push(norm(rot(out[i - 1])));
  return out;
};
const line = (n: number): Shape => Array.from({ length: n }, (_, i) => [i, 0] as [number, number]);
const rect = (w: number, h: number): Shape => {
  const s: Shape = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) s.push([x, y]);
  return s;
};

/** [shape, weight early, weight late] */
export const POOL: [Shape, number, number][] = [
  [[[0, 0]], 3, 1],
  ...rots(line(2), 2).map((s) => [s, 3, 1] as [Shape, number, number]),
  ...rots(line(3), 2).map((s) => [s, 3, 2] as [Shape, number, number]),
  ...rots(line(4), 2).map((s) => [s, 2, 2] as [Shape, number, number]),
  ...rots(line(5), 2).map((s) => [s, 0.5, 2] as [Shape, number, number]),
  [rect(2, 2), 3, 2],
  [rect(3, 3), 0.4, 1.6],
  [rect(2, 3), 0.6, 1.5], [rect(3, 2), 0.6, 1.5],
  ...rots([[0, 0], [1, 0], [0, 1]]).map((s) => [s, 2, 1.2] as [Shape, number, number]),
  ...rots([[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]]).map((s) => [s, 0.4, 1.4] as [Shape, number, number]),
  ...rots([[0, 0], [1, 0], [2, 0], [1, 1]]).map((s) => [s, 1, 1.4] as [Shape, number, number]),
  ...rots([[0, 0], [0, 1], [0, 2], [1, 2]]).map((s) => [s, 0.8, 1.3] as [Shape, number, number]),
  ...rots([[0, 0], [1, 0], [1, 1], [2, 1]], 2).map((s) => [s, 0.8, 1.3] as [Shape, number, number]),
  ...rots([[1, 0], [2, 0], [0, 1], [1, 1]], 2).map((s) => [s, 0.8, 1.3] as [Shape, number, number]),
];


/** Whether shape s fits with its top-left at (r, c) on board b (-1 = empty). */
export function fitsOn(b: number[][], s: Shape, r: number, c: number): boolean {
  return s.every(([x, y]) => r + y >= 0 && r + y < N && c + x >= 0 && c + x < N && b[r + y][c + x] < 0);
}

/** The full rows and columns of board b, counting shape `extra` placed at (r, c) when given. */
export function fullLinesOn(b: number[][], extra: Shape | null, r: number, c: number): { rows: number[]; cols: number[] } {
  const filled = (rr: number, cc: number) => b[rr][cc] >= 0 || (!!extra && extra.some(([x, y]) => r + y === rr && c + x === cc));
  const rows: number[] = [], cols: number[] = [];
  for (let i = 0; i < N; i++) {
    let rf = true, cf = true;
    for (let j = 0; j < N; j++) { if (!filled(i, j)) rf = false; if (!filled(j, i)) cf = false; }
    if (rf) rows.push(i);
    if (cf) cols.push(i);
  }
  return { rows, cols };
}

/** A random shape from the pool, weighted for the level (early weights to late ones by level 7). */
export function randomShape(level: number): Shape {
  const k = Math.min(1, (level - 1) / 6);
  const weights = POOL.map(([, a, b]) => a + (b - a) * k);
  let x = Math.random() * weights.reduce((s, w) => s + w, 0);
  for (let i = 0; i < POOL.length; i++) { x -= weights[i]; if (x <= 0) return POOL[i][0]; }
  return POOL[0][0];
}

/**
 * The backdrop's bot (main.ts): of every tray piece at every spot it fits, the one that clears the
 * most lines, else the one that touches the most filled cells and walls (a tidy board).
 */
export function botPick(b: number[][], shapes: Array<Shape | null>): { i: number; r: number; c: number } | null {
  let best: { i: number; r: number; c: number } | null = null, bs = -Infinity;
  shapes.forEach((s, i) => {
    if (!s) return;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      if (!fitsOn(b, s, r, c)) continue;
      const { rows, cols } = fullLinesOn(b, s, r, c);
      let touch = 0;
      for (const [x, y] of s) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const rr = r + y + dy, cc = c + x + dx;
        if (rr < 0 || rr >= N || cc < 0 || cc >= N || b[rr][cc] >= 0) touch++;
      }
      const score = (rows.length + cols.length) * 100 + touch * 3 + s.length + Math.random() * 4;
      if (score > bs) { bs = score; best = { i, r, c }; }
    }
  });
  return best;
}
