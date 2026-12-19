// Simon Says' boot intro (src/core/intro-kit.ts `sceneIntro`): the electronic memory toy in the
// game's pixel look, on a dark table under a lamp. The toy plays green, red, blue with pixel sound
// rings; a pixel hand taps the same three pads back, each lighting as it is pressed, and the whole
// toy flashes in all four colours with a burst of pixel stars; then the logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

// the pads (top, right, bottom, left as in the game): dim and lit
const DIM = ['#1f8a2c', '#9a1818', '#1846a8', '#a88a00'];
const LIT = ['#7dff8a', '#ff6a5a', '#6ab0ff', '#ffee55'];
const EDGE = ['#4fae5a', '#c0453f', '#4870c8', '#cdb030'];
const CASE = '#222026', RIM = '#3a3640', INK = '#0b0a0e', GOLD = '#ffd23f';
const SHOW: [number, number][] = [[1.1, 0], [1.42, 1], [1.74, 2]];     // the toy plays
const TAPS: [number, number][] = [[2.12, 0], [2.42, 1], [2.72, 2]];    // the player repeats
const WIN = 3.0;
const LEN = 0.24;
const RES = 48;                                                         // the toy's pixels across

// the toy as a low-resolution pixel picture, one per lit pad (-1 none, 4 all), drawn scaled up
const toys = new Map<number, HTMLCanvasElement>();
function toy(lit: number): HTMLCanvasElement {
  let cv = toys.get(lit);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = cv.height = RES;
  const p = cv.getContext('2d')!;
  const c0 = RES / 2 - 0.5;
  for (let y = 0; y < RES; y++) for (let x = 0; x < RES; x++) {
    const dx = x - c0, dy = y - c0, r = Math.hypot(dx, dy);
    let col: string | null = null;
    if (r <= 23) col = r > 21 ? INK : CASE;
    if (r <= 20 && r >= 8 && Math.abs(Math.abs(dx) - Math.abs(dy)) > 1.8) {
      const a = Math.atan2(dy, dx) * 180 / Math.PI;
      const i = a >= -135 && a < -45 ? 0 : a >= -45 && a < 45 ? 1 : a >= 45 && a < 135 ? 2 : 3;
      const on = lit === 4 || lit === i;
      col = on ? (r > 18.5 ? '#ffffff' : LIT[i]) : (r > 18.5 || dx + dy < -18 ? EDGE[i] : DIM[i]);
    }
    if (r < 8 && r > 6) col = RIM;
    if (r <= 6) col = '#141218';
    if (col) { p.fillStyle = col; p.fillRect(x, y, 1, 1); }
  }
  // the case's gloss
  p.fillStyle = 'rgba(255,255,255,0.18)'; p.fillRect(14, 4, 6, 1); p.fillRect(10, 6, 3, 1);
  toys.set(lit, cv);
  return cv;
}

// a pixel pointing hand (white glove look, ink outline)
const HAND = [
  '....kk......',
  '...kwwk.....',
  '...kwwk.....',
  '...kwwk.....',
  '...kwwkkk...',
  '...kwwkwwkk.',
  '.kkkwwkwwkwk',
  'kwwkwwwwwkwk',
  'kwwwwwwwwwwk',
  '.kwwwwwwwwwk',
  '..kwwwwwwwk.',
  '...kwwwwwk..',
  '....kkkkk...',
];
function hand(c: CanvasRenderingContext2D, x: number, y: number, px: number): void {
  HAND.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = ch === 'k' ? INK : '#f4f0e8';
    c.fillRect(Math.round(x + (i - 4.5) * px), Math.round(y + j * px), px, px);
  }));
}

export const SIMON_INTRO = sceneIntro({
  background: '#0c0b10',
  dimColor: '6,5,9',
  scene(c, t, w, h, u) {
    const land = w > h, cx = w / 2;
    const D = land ? Math.min(470 * u, h - 200 * u) : Math.min(w - 70 * u, 640 * u);
    const cy = land ? 40 * u + D / 2 : h * 0.41;
    const k = Math.max(1, Math.floor(D / RES)), size = k * RES, px = k;
    // the room: a dark wall, a lamp's pool of light on the table
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0c0b10'); bg.addColorStop(1, '#1a1722');
    c.fillStyle = bg; c.fillRect(-20, -20, w + 40, h + 40);
    // the pixel dots of the wall
    c.fillStyle = 'rgba(255,255,255,0.04)';
    const st = px * 6;
    for (let y = 0; y < h; y += st) for (let x = ((y / st) % 2) * st / 2; x < w; x += st) c.fillRect(Math.round(x), Math.round(y), px, px);

    // which pad is lit now
    let lit = -1;
    for (const [s0, i] of SHOW) if (t >= s0 && t < s0 + LEN) lit = i;
    for (const [s0, i] of TAPS) if (t >= s0 && t < s0 + LEN) lit = i;
    const win = seg(t, WIN, WIN + 0.6);
    if (win > 0 && win < 1 && Math.floor(win * 6) % 2 === 0) lit = 4;
    // the glow of the lit pad on the wall (stepped rings, no blur)
    const glowCol = lit === 4 ? GOLD : lit >= 0 ? LIT[lit] : null;
    if (glowCol) {
      c.fillStyle = glowCol;
      for (let i = 3; i >= 1; i--) {
        c.globalAlpha = 0.06;
        const rr = size / 2 + i * 24 * u;
        c.beginPath(); c.arc(cx, cy, rr, 0, Math.PI * 2); c.fill();
      }
      c.globalAlpha = 1;
    }
    // the toy's shadow and the toy (a little bounce when it lands at the start and at the win)
    const land0 = E.outBack(seg(t, 0.1, 0.6));
    const bump = win > 0 && win < 1 ? Math.sin(win * Math.PI * 3) * (1 - win) * 0.04 : 0;
    const sc = (0.85 + 0.15 * land0) * (1 + bump);
    const ds = Math.round(size * sc);
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.fillRect(Math.round(cx - ds * 0.45), Math.round(cy + ds * 0.46), Math.round(ds * 0.9), px * 3);
    c.imageSmoothingEnabled = false;
    c.drawImage(toy(lit), Math.round(cx - ds / 2), Math.round(cy - ds / 2), ds, ds);
    c.imageSmoothingEnabled = true;
    // the centre: three gold pips for the three notes, lit as the player gets each right
    for (let i = 0; i < 3; i++) {
      const on = t >= TAPS[i][0];
      c.fillStyle = on ? GOLD : '#3a3640';
      c.fillRect(Math.round(cx + (i - 1) * px * 3 - px), Math.round(cy - px), px * 2, px * 2);
    }
    // the memory strip: a block per note in its colour as the toy plays it, a gold rim once repeated
    for (let i = 0; i < SHOW.length; i++) {
      const [s0, pad] = SHOW[i];
      if (t <= s0) continue;
      const a = E.outBack(seg(t, s0, s0 + 0.2));
      const bs = Math.round((land ? 40 : 56) * u / px) * px, gap = bs + px * 6;
      const bx = land ? cx + ds / 2 + 90 * u : cx + (i - 1) * gap;
      const by = land ? cy + (i - 1) * gap : cy + ds / 2 + 110 * u;
      const q = Math.max(px, Math.round(bs * a / px) * px);
      const ok = t >= TAPS[i][0];
      c.fillStyle = ok ? GOLD : INK;
      c.fillRect(Math.round(bx - q / 2 - px * 2), Math.round(by - q / 2 - px * 2), q + px * 4, q + px * 4);
      c.fillStyle = INK; c.fillRect(Math.round(bx - q / 2 - px), Math.round(by - q / 2 - px), q + px * 2, q + px * 2);
      c.fillStyle = ok ? LIT[pad] : DIM[pad]; c.fillRect(Math.round(bx - q / 2), Math.round(by - q / 2), q, q);
      c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(Math.round(bx - q / 2 + px), Math.round(by - q / 2 + px), px * 2, px);
    }
    // the pads' centres, for the rings and the hand
    const padAt = (i: number): [number, number] => {
      const a = [-Math.PI / 2, 0, Math.PI / 2, Math.PI][i], rr = ds * 0.3;
      return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
    };
    // the toy's notes: square pixel rings spreading from the lit pad
    for (const [s0, i] of [...SHOW, ...TAPS]) {
      const p = seg(t, s0, s0 + 0.5);
      if (p <= 0 || p >= 1) continue;
      const [x, y] = padAt(i);
      const rr = (20 + p * 120) * u;
      c.fillStyle = LIT[i]; c.globalAlpha = 1 - p;
      const n = 16;
      for (let q = 0; q < n; q++) {
        const a = (q / n) * Math.PI * 2;
        c.fillRect(Math.round(x + Math.cos(a) * rr - px / 2), Math.round(y + Math.sin(a) * rr - px / 2), px, px);
      }
      c.globalAlpha = 1;
    }
    // the hand: comes in after the toy has played, taps each pad (a dip on the tap), leaves after the win
    const ha = E.out(seg(t, 1.85, 2.05)) * (1 - E.out(seg(t, WIN + 0.1, WIN + 0.4)));
    if (ha > 0) {
      let hx = 0, hy = 0;
      const start: [number, number] = [cx + ds * 0.55, cy + ds * 0.55];
      for (let i = 0; i < TAPS.length; i++) {
        const [s0, pad] = TAPS[i];
        const from = i === 0 ? start : padAt(TAPS[i - 1][1]);
        const to = padAt(pad);
        const m = E.inOut(seg(t, s0 - 0.26, s0 - 0.03));
        if (i === 0 || t >= s0 - 0.26) { hx = from[0] + (to[0] - from[0]) * m; hy = from[1] + (to[1] - from[1]) * m; }
      }
      if (t > WIN) { const m = E.inOut(seg(t, WIN + 0.05, WIN + 0.4)); hx += (start[0] - hx) * m; hy += (start[1] - hy) * m; }
      let dip = 0;
      for (const [s0] of TAPS) { const p = seg(t, s0 - 0.04, s0 + 0.14); if (p > 0 && p < 1) dip = Math.sin(p * Math.PI); }
      c.globalAlpha = ha;
      const hp = Math.max(2, Math.round(px * 1.6 * (1 - dip * 0.12)));
      hand(c, hx, hy - px * 2, hp);
      c.globalAlpha = 1;
    }
    // the win: pixel stars and notes burst out round the toy
    const b = t - WIN;
    if (b > 0 && b < 1.8) {
      const r = introRng(23);
      for (let i = 0; i < 40; i++) {
        const a = r() * Math.PI * 2, v = (120 + r() * 300) * u;
        const d = ds * 0.48 + v * b;
        const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d + 80 * u * b * b;
        const q = Math.max(px, Math.round(px * 2.5 * (1 - b / 1.8)));
        c.fillStyle = [LIT[0], LIT[1], LIT[2], LIT[3], '#ffffff'][i % 5];
        c.fillRect(Math.round(x - q / 2), Math.round(y - q / 2), q, q);
        if (i % 5 === 4) { c.fillRect(Math.round(x - q * 1.5), Math.round(y - px / 2), q * 3, px); c.fillRect(Math.round(x - px / 2), Math.round(y - q * 1.5), px, q * 3); }
      }
    }
  },
});
