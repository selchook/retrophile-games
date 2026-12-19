// Road Crosser's boot intro (src/core/intro-kit.ts `sceneIntro`), in the game's chunky pixel look:
// the field from above, three lanes of traffic, a grass median, a river of drifting logs and the
// hedge with its lily-pad homes. The frog hops lane by lane as cars whoosh past right behind it,
// rides two logs across the river and lands in a home, which lights up with pixel stars.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { sprite, TREE_ROWS, TREE_PAL, INK } from './theme';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const HOP = 0.18;
// the hops: row 0 (start) → 1, 2, 3 (road) → 4 (median) → 5, 6 (river) → 7 (home)
const HOPS = [1.0, 1.25, 1.5, 1.75, 2.0, 2.45, 2.9];
const HOME = HOPS[6] + HOP;
const ROWS = 8;
const V1 = 210, V2 = -170;              // the two logs' speeds (design units per second)

const FROG = [
  '.kkkk......kkkk.',
  'kwwwwk....kwwwwk',
  'kwwbbkkkkkkbbwwk',
  'kwwbbggggggbbwwk',
  'kgwwggggggggwwgk',
  'kggggggggggggggk',
  'kgppggggggggppgk',
  'kggkggggggggkggk',
  'kgggkkkkkkkkgggk',
  '.kggggggggggggk.',
  '..kddkkkkkkddk..',
  '...kk......kk...',
];
const FROG_PAL = { k: INK, w: '#ffffff', b: '#10202e', g: '#5dc94a', p: '#ff8fa3', d: '#3c8330' };
const CAR = [
  '..kkkkkkkkkk..',
  '.kkrrrrrrrrkk.',
  'kkrrbbrrrbbrrk',
  'krrrbbrrrbbrry',
  'krrrbbrrrbbrry',
  'kkrrbbrrrbbrrk',
  '.kkrrrrrrrrkk.',
  '..kkkkkkkkkk..',
];
const CAR_COLS = ['#ec3013', '#ffd23f', '#3ea6ff', '#ff8a2a'];

/** The field's still layers (grass, road, river, hedge), painted once per size. */
let cache: { key: string; cv: HTMLCanvasElement } | null = null;
function field(w: number, h: number, top: number, L: number, p: number): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(h)}`;
  if (cache?.key === key) return cache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
  const c = cv.getContext('2d')!;
  const rowY = (r: number) => Math.round(top + (ROWS - 1 - r) * L);
  // the meadow everywhere, then the bands
  c.fillStyle = '#4caf50'; c.fillRect(0, 0, w, h);
  const r = introRng(31);
  c.fillStyle = '#3d9a41';
  for (let i = 0; i < (w * h) / 900; i++) c.fillRect(Math.round(r() * w / p) * p, Math.round(r() * h / p) * p, p, p);
  // forest above the hedge (tall screens)
  for (let y = rowY(7) - 9 * p * 1.4; y > -10 * p * 1.4; y -= 7 * p * 1.4)
    for (let x = ((y / p) % 2) * 4 * p - 4 * p; x < w; x += 9 * p * 1.4) sprite(c, TREE_ROWS, x, y, p * 1.4, TREE_PAL);
  // the road: three lanes, yellow edges, white dashes
  c.fillStyle = '#3b3b44'; c.fillRect(0, rowY(3), w, L * 3);
  c.fillStyle = '#34343c';
  for (let i = 0; i < (w * L * 3) / 600; i++) c.fillRect(Math.round(r() * w / p) * p, rowY(3) + Math.round(r() * L * 3 / p) * p, p, p);
  c.fillStyle = '#ffd23f'; c.fillRect(0, rowY(3), w, p); c.fillRect(0, rowY(1) + L - p, w, p);
  c.fillStyle = '#ffffff';
  for (const rr of [1, 2]) for (let x = p * 2; x < w; x += p * 14) c.fillRect(x, rowY(rr) - Math.round(p / 2), p * 6, p);
  // the median: a lighter strip
  c.fillStyle = '#6fd36a'; c.fillRect(0, rowY(4), w, L);
  c.fillStyle = '#5dc94a';
  for (let x = 0; x < w; x += p * 6) c.fillRect(x, rowY(4) + (x / p % 3) * p, p * 2, p);
  // the river
  c.fillStyle = '#2a7fd4'; c.fillRect(0, rowY(6), w, L * 2);
  // the hedge with its bays
  c.fillStyle = '#1f6b2a'; c.fillRect(0, rowY(7), w, L);
  c.fillStyle = '#2f8f3a';
  for (let x = 0; x < w; x += p * 4) c.fillRect(x, rowY(7) + ((x / p) % 8 < 4 ? p : p * 2), p * 2, p);
  c.fillStyle = INK; c.fillRect(0, rowY(7) - p, w, p);
  cache = { key, cv };
  return cache.cv;
}

/** A floating log, `len` px long, its left end at x. */
function log(c: CanvasRenderingContext2D, x: number, y: number, len: number, hgt: number, p: number): void {
  x = Math.round(x / p) * p;
  c.fillStyle = INK; c.fillRect(x, y, len, hgt);
  c.fillStyle = '#8b5a2b'; c.fillRect(x + p, y + p, len - p * 2, hgt - p * 2);
  c.fillStyle = '#a8743d'; c.fillRect(x + p * 3, y + p * 2, len * 0.6, p);
  c.fillStyle = '#6a4220'; c.fillRect(x + p * 6, y + hgt - p * 3, len * 0.4, p);
  c.fillStyle = '#d9b07a'; c.fillRect(x + len - p * 4, y + p * 2, p * 2, hgt - p * 4);
}

/** Pixel stars: a plus of cells. */
function pixStar(c: CanvasRenderingContext2D, x: number, y: number, p: number, col: string): void {
  c.fillStyle = col;
  x = Math.round(x / p) * p; y = Math.round(y / p) * p;
  c.fillRect(x - p, y, p * 3, p); c.fillRect(x, y - p, p, p * 3);
}

export const ROAD_INTRO = sceneIntro({
  background: '#1f6b2a',
  dimColor: '6,14,8',
  scene(c, t, w, h, u) {
    const land = w > h;
    const L = Math.round((land ? 66 : 104) * u);
    const p = Math.max(2, Math.round(L / 14));
    const bottom = land ? h - 4 * u : h - 200 * u;
    const top = Math.round(bottom - ROWS * L);
    c.drawImage(field(w, h, top, L, p), 0, 0, w, h);
    const rowY = (r: number) => top + (ROWS - 1 - r) * L;
    const cx = Math.round(w / 2 / p) * p;

    // the frog's place: its row, its x (it rides the logs), and the hop's lift
    const fp = Math.max(2, Math.round(L / 17));
    let row = 0, fx = cx, lift = 0;
    const x5 = cx, x6 = cx + V1 * u * (HOPS[5] - HOPS[4] - HOP), x7 = x6 + V2 * u * (HOPS[6] - HOPS[5] - HOP);
    for (let i = 0; i < HOPS.length; i++) if (t >= HOPS[i]) row = i + 1;
    const hopping = row > 0 && t < HOPS[row - 1] + HOP;
    if (hopping) lift = Math.sin(seg(t, HOPS[row - 1], HOPS[row - 1] + HOP) * Math.PI);
    if (row === 5 && !hopping) fx = x5 + V1 * u * (t - HOPS[4] - HOP);
    else if (row === 6) fx = hopping ? x6 : x6 + V2 * u * (t - HOPS[5] - HOP);
    else if (row >= 7) fx = x7;
    const fyRow = hopping ? lerp(rowY(row - 1), rowY(row), E.out(seg(t, HOPS[row - 1], HOPS[row - 1] + HOP))) : rowY(row);

    // river ripples
    c.fillStyle = '#5aa8f0';
    for (const rr of [5, 6]) {
      const dir = rr === 5 ? 1 : -1;
      for (let x = 0; x < w + 40 * p; x += 23 * p) {
        const xx = (((x + dir * t * 40 * u) % (w + 40 * p)) + w + 40 * p) % (w + 40 * p) - 20 * p;
        c.fillRect(Math.round(xx / p) * p, rowY(rr) + Math.round(L * (0.3 + ((x / p) % 3) * 0.2) / p) * p, p * 4, p);
      }
    }
    // logs: each river row's logs repeat across the screen; one passes under the frog
    const logLen = Math.round(L * 3 / p) * p, logH = L - p * 4;
    for (const [rr, v, land0, x0] of [[5, V1, HOPS[4] + HOP, x5], [6, V2, HOPS[5] + HOP, x6]] as const) {
      const gap = logLen + L * 2.4;
      const base = x0 + v * u * (t - land0) - logLen / 2;
      for (let k = -6; k <= 6; k++) {
        const x = base + k * gap;
        if (x > w || x + logLen < 0) continue;
        log(c, x, rowY(rr) + p * 2, logLen, logH, p);
      }
    }
    // the homes: lily-pad bays along the hedge, one right where the frog lands
    const bayW = Math.round(L * 1.3 / p) * p, bayGap = Math.round(L * 3.2);
    for (let k = -6; k <= 6; k++) {
      const bx = Math.round((x7 + k * bayGap - bayW / 2) / p) * p;
      if (bx > w || bx + bayW < 0) continue;
      const by = rowY(7) + p * 2;
      c.fillStyle = '#2a7fd4'; c.fillRect(bx, by, bayW, L - p * 2);
      c.fillStyle = '#3fae4a';
      c.fillRect(bx + p * 2, by + p * 2, bayW - p * 4, L - p * 6);
      c.fillStyle = '#2a7fd4'; c.fillRect(bx + bayW / 2 - p, by + p * 2, p * 2, (L - p * 6) / 2);
    }
    // cars: three lanes; each lane's car whooshes past right behind the frog as it hops on
    const carP = Math.max(2, Math.round(L / 10));
    const carW = CAR[0].length * carP, carH = CAR.length * carP;
    for (const [rr, v] of [[1, 330], [2, -400], [3, 360]] as const) {
      const tPass = HOPS[rr] + 0.04;                      // the car's nose reaches the frog's column
      const dir = Math.sign(v);
      const nose = cx + v * u * (t - tPass) - dir * fp * 8;
      const gap = carW + L * 4.2;
      for (let k = -8; k <= 8; k++) {
        const xn = nose - dir * k * gap;
        const x = dir > 0 ? xn - carW : xn;
        if (x > w || x + carW < 0) continue;
        const pal = { k: INK, r: CAR_COLS[(rr + Math.abs(k)) % CAR_COLS.length], b: '#9fd8ff', y: '#ffe680' };
        const y = rowY(rr) + Math.round((L - carH) / 2 / p) * p;
        c.save();
        if (dir < 0) { c.translate(Math.round(x) * 2 + carW, 0); c.scale(-1, 1); }
        sprite(c, CAR, Math.round(x / p) * p, y, carP, pal);
        c.restore();
        // the whoosh: speed lines behind the car just after the near miss
        if (k === 0 && t > tPass - 0.05 && t < tPass + 0.35) {
          c.fillStyle = 'rgba(255,255,255,0.8)';
          for (let s = 0; s < 3; s++) c.fillRect(Math.round((dir > 0 ? x - (6 + s * 4) * p : x + carW + (2 + s * 4) * p) / p) * p, y + (2 + s * 2) * carP, p * 3, p);
        }
      }
    }

    // the frog, a little bigger mid-hop, with a pixel shadow
    const fw = 16 * fp, fh = 12 * fp;
    const sc = 1 + lift * 0.25;
    if (!hopping && t > 0) {
      c.fillStyle = 'rgba(0,0,0,0.25)';
      c.fillRect(Math.round((fx - fw / 2 + fp) / p) * p, Math.round((fyRow + L / 2 + fh / 2 - fp) / p) * p, fw - fp * 2, fp * 2);
    }
    const ffp = Math.max(2, Math.round(fp * sc));
    sprite(c, FROG, Math.round((fx - 8 * ffp) / p) * p, Math.round((fyRow + L / 2 - 6 * ffp - lift * L * 0.25) / p) * p, ffp, FROG_PAL);

    // the home lights up: a white flash in the bay, pixel stars bursting out
    const q = seg(t, HOME, HOME + 0.7);
    if (q > 0 && q < 1) {
      const hx = x7, hy = rowY(7) + L / 2;
      if (q < 0.25) { c.fillStyle = `rgba(255,255,255,${0.8 * (1 - q * 4)})`; c.fillRect(Math.round((hx - L) / p) * p, rowY(7), Math.round(2 * L / p) * p, L); }
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const d = L * 1.6 * E.out(q);
        pixStar(c, hx + Math.cos(a) * d, hy + Math.sin(a) * d * 0.8, p * (q < 0.7 ? 2 : 1), i % 2 ? '#ffd23f' : '#ffffff');
      }
    }
  },
});
