// Pixel Logic's boot intro (src/core/intro-kit.ts `sceneIntro`): the mosaic workshop's 10 × 10
// grid at night, its clues shown as little runs of paint. The gold cursor paints the rows in cyan
// strokes and crosses out the gaps, each solved clue dims, and when the last row is in, the cyan
// pixels flip in a wave into the hidden picture, a rocket whose flame flickers, with a sparkle burst.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { PUZZLES, PALETTE } from './puzzles';

const PIC = (PUZZLES.find((p) => p.name.en === 'Rocket') ?? PUZZLES[9]).rows;
const N = PIC.length;
const PRE = 2;                     // rows painted when the intro opens
const ROW0 = 0.95, ROW_T = 0.15;   // then a row every ROW_T seconds
const rowAt = (r: number) => (r < PRE ? -1 : ROW0 + (r - PRE) * ROW_T);
const DONE = ROW0 + (N - PRE) * ROW_T;          // the last row is in
const REVEAL = DONE + 0.12;                     // the picture flips in

const CYAN = 0x3ee6ff, GOLD = 0xffd23f, PLUM = 0x2a2440, DEEP = 0x1a1626;
const css = (c: number, a = 1) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
const shade = (c: number, k: number) => {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
};

/** The runs of filled cells along a line. */
function runs(line: boolean[]): number[] {
  const out: number[] = [];
  let n = 0;
  for (const f of line) { if (f) n++; else if (n) { out.push(n); n = 0; } }
  if (n) out.push(n);
  return out;
}
const filled = (r: number, k: number) => PIC[r][k] !== '.';
const ROW_RUNS = PIC.map((_, r) => runs(PIC[r].split('').map((_, k) => filled(r, k))));
const COL_RUNS = PIC.map((_, k) => runs(PIC.map((_, r) => filled(r, k))));

function pixel(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: number): void {
  c.fillStyle = css(col); c.fillRect(x, y, s, s);
  c.fillStyle = css(shade(col, 0.35)); c.fillRect(x, y, s, Math.max(1, s * 0.18));
  c.fillStyle = css(shade(col, -0.3)); c.fillRect(x, y + s * 0.82, s, Math.max(1, s * 0.18));
}

function cross(c: CanvasRenderingContext2D, x: number, y: number, s: number, a: number): void {
  const p = s * 0.3;
  c.strokeStyle = `rgba(160,150,190,${0.75 * a})`; c.lineWidth = Math.max(1.5, s * 0.07); c.lineCap = 'round';
  c.beginPath(); c.moveTo(x + p, y + p); c.lineTo(x + s - p, y + s - p); c.moveTo(x + s - p, y + p); c.lineTo(x + p, y + s - p); c.stroke();
}

/** A clue: its runs as little bars of paint, laid out from `x`, `y` along (dx, dy). */
function clue(c: CanvasRenderingContext2D, list: number[], x: number, y: number, s: number, across: boolean, solved: number): void {
  const unit = s * 0.13, gap = s * 0.2, th = s * 0.2;
  let at = 0;
  const total = list.reduce((a, n) => a + n * unit, 0) + gap * (list.length - 1);
  for (const n of list) {
    const len = n * unit;
    const col = solved > 0 ? `rgba(120,112,150,${0.5 + 0.5 * (1 - solved)})` : '#f3f2f2';
    c.fillStyle = col;
    c.beginPath();
    if (across) c.roundRect(x - total + at, y - th / 2, len, th, th / 2);
    else c.roundRect(x - th / 2, y - total + at, th, len, th / 2);
    c.fill();
    at += len + gap;
  }
}

interface Geo { s: number; x0: number; y0: number; cw: number }
function geo(w: number, h: number, u: number): Geo {
  const land = w > h;
  const clueCells = 2.6;
  const s = land ? Math.min((h - 200 * u) / (N + clueCells), 44 * u) : Math.min((w * 0.9) / (N + clueCells), 56 * u);
  const cw = clueCells * s, tot = (N + clueCells) * s;
  const x0 = (w - tot) / 2 + cw;
  const y0 = land ? (h - 140 * u - tot) / 2 + cw : h * 0.42 - tot / 2 + cw;
  return { s, x0, y0, cw };
}

// the room and the empty board, painted once per size
const boards = new Map<string, HTMLCanvasElement>();
function board(w: number, h: number, u: number, k: number, G: Geo): HTMLCanvasElement {
  const key = `${w}x${h}|${k}`;
  const hit = boards.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
  const c = cv.getContext('2d')!;
  c.scale(k, k);
  const bg = c.createRadialGradient(w / 2, h * 0.42, 30 * u, w / 2, h * 0.42, Math.max(w, h) * 0.75);
  bg.addColorStop(0, '#2c2448'); bg.addColorStop(0.6, '#1a1626'); bg.addColorStop(1, '#0e0b16');
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  // the workshop wall: a faint mosaic of pixels in the picture palette
  const r = introRng(5), cols = Object.values(PALETTE), step = 26 * u;
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
    const v = r();
    if (v < 0.07) { c.fillStyle = css(cols[Math.floor(r() * cols.length)], 0.1); c.fillRect(x + 2, y + 2, step - 4, step - 4); }
    else if (v < 0.6) { c.fillStyle = 'rgba(255,255,255,0.025)'; c.fillRect(x + 2, y + 2, step - 4, step - 4); }
  }
  const { s, x0, y0, cw } = G, b = s * N;
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 24 * u; c.shadowOffsetY = 8 * u;
  c.fillStyle = '#120e1e';
  c.beginPath(); c.roundRect(x0 - cw - 10 * u, y0 - cw - 10 * u, b + cw + 20 * u, b + cw + 20 * u, 14 * u); c.fill();
  c.restore();
  c.fillStyle = css(DEEP); c.fillRect(x0 - cw, y0, cw - 4 * u, b); c.fillRect(x0, y0 - cw, b, cw - 4 * u);
  for (let rr = 0; rr < N; rr++) for (let kk = 0; kk < N; kk++) {
    c.fillStyle = css(PLUM); c.fillRect(x0 + kk * s + 1, y0 + rr * s + 1, s - 2, s - 2);
  }
  // the gold line every five cells and round the grid
  c.fillStyle = css(GOLD, 0.85);
  for (let i = 0; i <= N; i += 5) { c.fillRect(x0 + i * s - 1.5, y0, 3, b); c.fillRect(x0, y0 + i * s - 1.5, b, 3); }
  c.lineWidth = 3 * u; c.strokeStyle = css(GOLD); c.strokeRect(x0, y0, b, b);
  boards.set(key, cv);
  return cv;
}

export const NONOGRAM_INTRO = sceneIntro({
  background: '#0e0b16',
  dimColor: '10,8,18',
  scene(c, t, w, h, u, kit) {
    const G = geo(w, h, u), { s, x0, y0, cw } = G, b = s * N;
    c.drawImage(board(w, h, u, kit.dpr, G), 0, 0, w, h);
    // the clues: a row's dims once the row is painted, a column's once its last cell is in
    ROW_RUNS.forEach((list, r) => clue(c, list, x0 - 10 * u, y0 + r * s + s / 2, s, true, seg(t, rowAt(r) + ROW_T, rowAt(r) + ROW_T + 0.2)));
    COL_RUNS.forEach((list, k) => {
      let last = -1;
      for (let r = N - 1; r >= 0; r--) if (filled(r, k)) { last = r; break; }
      const at = last < 0 ? -1 : rowAt(last) + ROW_T;
      clue(c, list, x0 + k * s + s / 2, y0 - 10 * u, s, false, seg(t, at, at + 0.2));
    });
    void cw;
    // the cells: painted cyan along each row's stroke, the gaps crossed, then the reveal wave
    let cursor: { x: number; y: number } | null = null;
    for (let r = 0; r < N; r++) {
      const t0 = rowAt(r);
      for (let k = 0; k < N; k++) {
        const x = x0 + k * s, y = y0 + r * s;
        const at = t0 < 0 ? -1 : t0 + (k / N) * ROW_T;
        if (t >= at && t >= t0 && t0 >= 0 && t < at + ROW_T / N) cursor = { x, y };
        if (!filled(r, k)) {
          const q = t0 < 0 ? 1 : seg(t, t0 + ROW_T * 0.6, t0 + ROW_T * 1.4);
          if (q > 0) cross(c, x, y, s, q);
          continue;
        }
        if (t < at) continue;
        const wave = seg(t, REVEAL + (r + k) * 0.025, REVEAL + (r + k) * 0.025 + 0.16);
        const pop = t0 < 0 ? 1 : seg(t, at, at + 0.1);
        const flip = wave > 0 && wave < 1 ? Math.abs(Math.cos(wave * Math.PI)) : 1;
        let col = wave >= 0.5 ? PALETTE[PIC[r][k]] : CYAN;
        // the flame flickers once it is revealed
        if (wave >= 0.5 && PIC[r][k] === 'o') col = Math.sin(t * 24 + k * 2 + r) > 0 ? 0xff9a2e : 0xffd23f;
        const sz = (s - 2) * (pop < 1 ? 0.6 + 0.4 * E.outBack(pop) : 1);
        c.save();
        c.translate(x + s / 2, y + s / 2);
        c.scale(1, flip);
        pixel(c, -sz / 2, -sz / 2, sz, col);
        c.restore();
        if (wave > 0.4 && wave < 0.9) { c.fillStyle = `rgba(255,255,255,${0.6 * (1 - wave)})`; c.fillRect(x + 1, y + 1, s - 2, s - 2); }
      }
    }
    // the gold cursor riding the stroke
    if (cursor && t < DONE) {
      const cc = cursor as { x: number; y: number };
      c.lineWidth = 3.5 * u; c.strokeStyle = css(GOLD);
      c.strokeRect(cc.x - 1.5 * u, cc.y - 1.5 * u, s + 3 * u, s + 3 * u);
    }
    // the payoff: the frame flashes and sparkles burst round it
    const f = seg(t, REVEAL + 0.4, REVEAL + 0.9);
    if (f > 0 && f < 1) {
      c.lineWidth = 6 * u * (1 - f) + 2; c.strokeStyle = `rgba(255,236,150,${1 - f})`;
      const g = 8 * u + 30 * u * E.out(f);
      c.strokeRect(x0 - g, y0 - g, b + g * 2, b + g * 2);
    }
    const sp = t - (REVEAL + 0.35);
    if (sp > 0 && sp < 1.2) {
      const r = introRng(29), cols = ['#3ee6ff', '#ffd23f', '#ff8fb8', '#ffffff', '#e8413c'];
      for (let i = 0; i < 26; i++) {
        const a = r() * Math.PI * 2, v = (180 + r() * 360) * u, life = 0.7 + r() * 0.5;
        if (sp > life) continue;
        const q = sp / life, d = b * 0.5 + v * sp;
        const px = x0 + b / 2 + Math.cos(a) * d, py = y0 + b / 2 + Math.sin(a) * d + 120 * u * sp * sp;
        const sz = Math.max(2, s * 0.28 * (1 - q));
        c.fillStyle = cols[i % cols.length];
        c.globalAlpha = 1 - q * 0.6;
        c.fillRect(px - sz / 2, py - sz / 2, sz, sz);
      }
      c.globalAlpha = 1;
    }
  },
});
