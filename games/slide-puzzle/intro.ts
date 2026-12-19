// Slide Puzzle's boot intro (src/core/intro-kit.ts `sceneIntro`): the night-navy room and the
// tray with its cyan neon rim, a 4 x 4 board of rainbow tiles a few slides from solved. The tiles
// clack into place one by one, each lighting up as it lands home; the last slide completes the
// rainbow, the missing corner tile pops in, a shine sweeps the rows and pixel sparks fly; then the
// Slide Puzzle logo lands. Canvas 2D only, in the game's tile look.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { rainbow } from './theme';

const N = 4;
const GAP_PATH = [0, 1, 5, 6, 10, 11, 15];        // the gap's way to the corner, one slide each
const MOVE0 = 1.0, MOVE_DT = 0.27, SLIDE = 0.18;
const SOLVED = MOVE0 + (GAP_PATH.length - 2) * MOVE_DT + SLIDE;   // the last slide lands
const INK = '#060a16';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
const lighten = (c: number, k: number): number => {
  const f = (v: number) => Math.round(v + (255 - v) * k);
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
};
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

function round(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath(); c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

/** One tile as on the board: a shadow, a light rim, a face in its colour, a gloss strip. */
function tile(c: CanvasRenderingContext2D, x: number, y: number, s: number, color: number): void {
  const r = s * 0.14;
  c.fillStyle = 'rgba(0,0,0,0.5)'; round(c, x + s * 0.02, y + s * 0.07, s * 0.98, s * 0.95, r); c.fill();
  c.fillStyle = rgba(lighten(color, 0.35)); round(c, x, y, s * 0.97, s * 0.92, r); c.fill();
  c.fillStyle = rgba(color); round(c, x + s * 0.06, y + s * 0.06, s * 0.85, s * 0.78, r * 0.75); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillRect(x + s * 0.11, y + s * 0.1, s * 0.75, Math.max(1.5, s * 0.045));
  // a pixel pip in the middle: the tile's own colour, brighter
  const p = Math.max(2, Math.round(s * 0.07));
  c.fillStyle = rgba(lighten(color, 0.6)); c.fillRect(Math.round(x + s * 0.485 - p * 1.5), Math.round(y + s * 0.45 - p * 1.5), p * 3, p * 3);
}

let roomCache: { key: string; cv: HTMLCanvasElement } | null = null;
function room(w: number, h: number): HTMLCanvasElement {
  const key = `${w}x${h}`;
  if (roomCache?.key === key) return roomCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w); cv.height = Math.ceil(h);
  const c = cv.getContext('2d')!;
  const bg = c.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#18223d'); bg.addColorStop(1, '#0a0f1e');
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(62,230,255,0.035)';
  for (let x = -h; x < w; x += 56) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 18, 0); c.lineTo(x + 18 + h, h); c.lineTo(x + h, h); c.fill(); }
  roomCache = { key, cv };
  return cv;
}

/** Where each tile (its solved index) stands before the first slide. */
function startBoard(): number[] {
  const b = Array.from({ length: N * N }, (_, i) => (i === N * N - 1 ? -1 : i));
  for (let i = GAP_PATH.length - 1; i > 0; i--) {
    const from = GAP_PATH[i], to = GAP_PATH[i - 1];
    b[from] = b[to]; b[to] = -1;
  }
  return b;
}
const START = startBoard();

export const SLIDE_INTRO = sceneIntro({
  background: '#121a2e',
  dimColor: '6,8,18',
  scene(c, t, w, h, u) {
    const land = w > h;
    c.drawImage(room(w, h), 0, 0, w, h);
    const B = land ? 440 * u : 600 * u;
    const s = B / N, x0 = (w - B) / 2, y0 = land ? (h - 150 * u - B) / 2 + 10 * u : h * 0.44 - B / 2;
    const p = Math.max(2, Math.round(4 * u));

    // the tray: an ink edge, the dark well, the cyan neon rim pulsing when solved
    const solved = seg(t, SOLVED, SOLVED + 0.4);
    const glowA = 0.9 + 0.1 * Math.sin(t * 6);
    c.fillStyle = INK; round(c, x0 - 22 * u, y0 - 22 * u, B + 44 * u, B + 44 * u, 26 * u); c.fill();
    c.fillStyle = '#0b1222'; round(c, x0 - 18 * u, y0 - 18 * u, B + 36 * u, B + 36 * u, 22 * u); c.fill();
    c.lineWidth = (5 + 4 * solved * (1 - seg(t, SOLVED + 0.4, SOLVED + 1.2))) * u;
    c.strokeStyle = solved > 0 ? `rgba(255,236,140,${glowA})` : `rgba(62,230,255,${glowA})`;
    round(c, x0 - 15 * u, y0 - 15 * u, B + 30 * u, B + 30 * u, 20 * u); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.04)';
    for (let i = 0; i < N * N; i++) { round(c, x0 + (i % N) * s + 4 * u, y0 + Math.floor(i / N) * s + 4 * u, s - 8 * u, s - 8 * u, 8 * u); c.fill(); }

    // the board at time t: replay the slides
    const board = START.slice();
    let moving: { v: number; from: number; to: number; k: number } | null = null;
    for (let i = 0; i < GAP_PATH.length - 1; i++) {
      const t0 = MOVE0 + i * MOVE_DT;
      if (t < t0) break;
      const from = GAP_PATH[i + 1], to = GAP_PATH[i];
      const v = board[from];
      board[to] = v; board[from] = -1;
      const k = seg(t, t0, t0 + SLIDE);
      if (k < 1) moving = { v, from, to, k };
    }
    const cellXY = (i: number) => ({ x: x0 + (i % N) * s, y: y0 + Math.floor(i / N) * s });
    const landed = (i: number) => { const j = GAP_PATH.indexOf(i); return j >= 0 && j < GAP_PATH.length - 1 ? MOVE0 + j * MOVE_DT + SLIDE : -10; };

    // the solve's shine: a diagonal wave across the tiles
    const wave = seg(t, SOLVED + 0.15, SOLVED + 0.85);
    for (let i = 0; i < N * N; i++) {
      const v = board[i];
      if (v < 0) continue;
      let { x, y } = cellXY(i);
      if (moving && moving.v === v) {
        const a = cellXY(moving.from), b = cellXY(moving.to), e = E.outBack(moving.k);
        x = lerp(a.x, b.x, e); y = lerp(a.y, b.y, e);
        // speed lines behind it
        c.fillStyle = 'rgba(62,230,255,0.5)';
        const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y);
        for (let k = -1; k <= 1; k++) {
          const len = s * (0.3 - Math.abs(k) * 0.1) * (1 - moving.k);
          const cx = x + s / 2 - dx * (s * 0.55 + len / 2) + dy * k * s * 0.22, cy = y + s / 2 - dy * (s * 0.55 + len / 2) + dx * k * s * 0.22;
          c.fillRect(Math.round(cx - (dx ? len / 2 : p / 2)), Math.round(cy - (dy ? len / 2 : p / 2)), dx ? len : p, dy ? len : p);
        }
      }
      // home tiles glow: their own colour round the edge (a flash as one lands home)
      const home = v === i && !(moving && moving.v === v);
      if (home) {
        const just = 1 - seg(t, landed(i), landed(i) + 0.4);
        c.fillStyle = rgba(lighten(rainbow(v, N), 0.4), 0.35 + 0.5 * (just > 0 && just < 1 ? just : 0));
        round(c, x - 3 * u, y - 3 * u, s * 0.97 + 6 * u, s * 0.92 + 6 * u, s * 0.16); c.fill();
      }
      tile(c, x + 2 * u, y + 2 * u, s - 4 * u, rainbow(v, N));
      const d = (i % N + Math.floor(i / N)) / (2 * N - 2);
      const sh = 1 - Math.abs(wave * 1.4 - 0.2 - d) * 5;
      if (sh > 0) { c.fillStyle = `rgba(255,255,255,${0.6 * sh})`; round(c, x + 2 * u, y + 2 * u, (s - 4 * u) * 0.97, (s - 4 * u) * 0.92, s * 0.14); c.fill(); }
    }
    // the clack: a little puff of pixels where each slide lands
    for (let i = 0; i < GAP_PATH.length - 1; i++) {
      const tl = MOVE0 + i * MOVE_DT + SLIDE * 0.6, k = seg(t, tl, tl + 0.3);
      if (k <= 0 || k >= 1) continue;
      const { x, y } = cellXY(GAP_PATH[i]);
      c.fillStyle = `rgba(255,255,255,${1 - k})`;
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) c.fillRect(Math.round(x + s / 2 + dx * s * (0.45 + 0.2 * k)), Math.round(y + s / 2 + dy * s * (0.45 + 0.2 * k)), p, p);
    }

    // the missing corner tile pops in to finish the rainbow
    const pop = E.outBack(seg(t, SOLVED + 0.05, SOLVED + 0.4));
    if (pop > 0) {
      const { x, y } = cellXY(N * N - 1);
      c.save(); c.translate(x + s / 2, y + s / 2); c.scale(pop, pop);
      tile(c, -s / 2 + 2 * u, -s / 2 + 2 * u, s - 4 * u, rainbow(N * N - 1, N));
      c.restore();
    }
    // and pixel sparks fly off the tray
    const since = t - SOLVED - 0.05;
    if (since > 0) {
      const r = introRng(17);
      for (let i = 0; i < 36; i++) {
        const a = r() * Math.PI * 2, v = (200 + r() * 260) * u, life = 0.7 + r() * 0.6;
        if (since > life) continue;
        const bx = x0 + B / 2 + Math.cos(a) * B * 0.45, by = y0 + B / 2 + Math.sin(a) * B * 0.45;
        c.fillStyle = rgba(i % 3 === 0 ? 0xffd23f : i % 3 === 1 ? 0x3ee6ff : rainbow(i % 16, N));
        const q = Math.round(p * (1.5 - since / life));
        c.fillRect(Math.round(bx + Math.cos(a) * v * since), Math.round(by + Math.sin(a) * v * since + 200 * u * since * since), q, q);
      }
      const fl = 1 - seg(since, 0, 0.25);
      if (fl > 0) { c.fillStyle = `rgba(200,250,255,${0.25 * fl})`; c.fillRect(-20, -20, w + 40, h + 40); }
    }
  },
});
