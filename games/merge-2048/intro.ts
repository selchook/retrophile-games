// Merge 2048's boot intro (src/core/intro-kit.ts `sceneIntro`): the plum board in a dusky room of
// drifting tiles. A swipe left slides the tiles, the pairs merge with a pop and a 1024 is born
// beside another; a swipe up slams the two 1024s together into the violet 2048 tile, which bursts
// in a ring of light and confetti. The tiles are the game's own (theme.ts `tile`). Canvas 2D only.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { tile } from './theme';
import { PALETTE } from './board';
import { BALOO_2 } from '@core/fonts/baloo-2';

const TAU = Math.PI * 2;
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const css = (c: number, a = 1) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

const S1 = 1.3, S2 = 2.35, SLIDE = 0.16;
const WIN = S2 + SLIDE;                    // the 2048 tile is made

type Move = [v: number, r0: number, c0: number, r1: number, c1: number];
type Cell = [v: number, r: number, c: number, kind?: 'merge' | 'spawn'];
// the first swipe (left), the board after it, the second swipe (up), the board after it
const MOVES1: Move[] = [
  [4, 0, 0, 0, 0], [4, 0, 2, 0, 0], [2, 0, 3, 0, 1],
  [64, 1, 0, 1, 0], [64, 1, 1, 1, 0], [8, 1, 3, 1, 1],
  [1024, 2, 0, 2, 0], [2, 2, 2, 2, 1],
  [512, 3, 1, 3, 0], [512, 3, 3, 3, 0],
];
const STATE1: Cell[] = [[8, 0, 0, 'merge'], [2, 0, 1], [128, 1, 0, 'merge'], [8, 1, 1], [1024, 2, 0], [2, 2, 1], [1024, 3, 0, 'merge'], [2, 3, 3, 'spawn']];
const MOVES2: Move[] = [
  [8, 0, 0, 0, 0], [128, 1, 0, 1, 0], [1024, 2, 0, 2, 0], [1024, 3, 0, 2, 0],
  [2, 0, 1, 0, 1], [8, 1, 1, 1, 1], [2, 2, 1, 2, 1], [2, 3, 3, 0, 3],
];
const STATE2: Cell[] = [[8, 0, 0], [128, 1, 0], [2048, 2, 0, 'merge'], [2, 0, 1], [8, 1, 1], [2, 2, 1], [2, 0, 3], [4, 3, 2, 'spawn']];

// the tiles painted once per size (with their shadow), kept once the font is in
const sprites = new Map<string, HTMLCanvasElement>();
function sprite(v: number, s: number): HTMLCanvasElement {
  const key = `${v}|${Math.round(s)}`;
  const hit = sprites.get(key);
  if (hit) return hit;
  const pad = Math.ceil(s * 0.15);
  const cv = document.createElement('canvas');
  cv.width = cv.height = Math.max(1, Math.ceil(s + pad * 2));
  const c = cv.getContext('2d')!;
  tile(c, pad, pad, s, v);
  if (document.fonts.check(`800 32px "${BALOO_2}"`)) sprites.set(key, cv);
  return cv;
}

/** The room: a dusky plum gradient and a faint grid, painted once per size. */
let bgCache: { key: string; cv: HTMLCanvasElement } | null = null;
function backdrop(w: number, h: number, u: number): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(h)}`;
  if (bgCache?.key === key) return bgCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, w * 0.4, h);
  g.addColorStop(0, '#1c1736'); g.addColorStop(1, '#2e2048');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const glow = c.createRadialGradient(w * 0.8, h * 0.2, 10, w * 0.8, h * 0.2, Math.max(w, h) * 0.5);
  glow.addColorStop(0, 'rgba(255,120,80,0.14)'); glow.addColorStop(1, 'rgba(255,120,80,0)');
  c.fillStyle = glow; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(170,140,255,0.07)'; c.lineWidth = 1.5 * u;
  const step = 64 * u;
  for (let x = 0; x < w; x += step) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
  for (let y = 0; y < h; y += step) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  bgCache = { key, cv };
  return cv;
}

function sparkle(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string): void {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(x, y - s); c.quadraticCurveTo(x, y, x + s, y); c.quadraticCurveTo(x, y, x, y + s); c.quadraticCurveTo(x, y, x - s, y); c.quadraticCurveTo(x, y, x, y - s);
  c.fill();
}

export const MERGE_INTRO = sceneIntro({
  background: '#1c1736',
  dimColor: '10,7,22',
  scene(c, t, w, h, u) {
    const land = w > h;
    c.drawImage(backdrop(w, h, u), 0, 0, w, h);
    // blank little tiles drifting up behind
    const r = introRng(13);
    const vals = [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048];
    for (let i = 0; i < 16; i++) {
      const s = (18 + r() * 30) * u, x = r() * w, sp = (14 + r() * 22) * u;
      const y = ((r() * (h + 100 * u) - t * sp) % (h + 100 * u) + h + 100 * u) % (h + 100 * u) - 50 * u;
      c.save(); c.translate(x, y); c.rotate(r() * 0.8 - 0.4 + t * 0.1 * (i % 2 ? 1 : -1));
      c.fillStyle = css(PALETTE[vals[i % vals.length]], 0.18);
      c.beginPath(); c.roundRect(-s / 2, -s / 2, s, s, s * 0.18); c.fill();
      c.restore();
    }

    // the board
    const cell = (land ? 112 : 150) * u, gap = cell * 0.12;
    const size = cell * 4 + gap * 5;
    const bx = w / 2 - size / 2, by = (land ? h * 0.45 : h * 0.42) - size / 2;
    const at = (rr: number, cc: number) => ({ x: bx + gap + cc * (cell + gap), y: by + gap + rr * (cell + gap) });
    // the board shakes a little when the 2048 lands
    const shake = Math.max(0, 1 - (t - WIN) / 0.3) * (t > WIN ? 1 : 0);
    c.save();
    c.translate(Math.sin(t * 90) * 6 * u * shake, Math.cos(t * 70) * 4 * u * shake);
    c.fillStyle = '#17132a';
    c.beginPath(); c.roundRect(bx, by + 8 * u, size, size, 24 * u); c.fill();
    c.fillStyle = '#2b2540';
    c.beginPath(); c.roundRect(bx, by, size, size, 24 * u); c.fill();
    c.strokeStyle = 'rgba(170,140,255,0.75)'; c.lineWidth = 3 * u; c.stroke();
    c.fillStyle = 'rgba(16,12,32,0.55)';
    for (let rr = 0; rr < 4; rr++) for (let cc = 0; cc < 4; cc++) {
      const p = at(rr, cc);
      c.beginPath(); c.roundRect(p.x, p.y, cell, cell, cell * 0.12); c.fill();
    }

    const put = (v: number, x: number, y: number, k = 1) => {
      const sp = sprite(v, cell);
      const sw = sp.width * k, sh = sp.height * k;
      c.drawImage(sp, x + cell / 2 - sw / 2, y + cell / 2 - sh / 2, sw, sh);
    };
    const slide = (moves: Move[], p: number) => {
      for (const [v, r0, c0, r1, c1] of moves) {
        const a = at(r0, c0), b = at(r1, c1);
        put(v, lerp(a.x, b.x, p), lerp(a.y, b.y, p));
      }
    };
    const settle = (cells: Cell[], s0: number) => {
      // spawned tiles last, so a merged tile's pop never hides under them
      for (const [v, rr, cc, kind] of cells) {
        const p = at(rr, cc);
        if (kind === 'spawn') {
          const q = seg(t, s0 + 0.12, s0 + 0.32);
          if (q > 0) put(v, p.x, p.y, E.outBack(q));
        } else if (kind === 'merge') {
          const q = seg(t, s0, s0 + 0.24);
          put(v, p.x, p.y, 1 + Math.sin(q * Math.PI) * (v === 2048 ? 0.32 : 0.2));
        } else put(v, p.x, p.y);
      }
    };
    if (t < S1) slide(MOVES1, 0);
    else if (t < S1 + SLIDE) slide(MOVES1, E.inOut(seg(t, S1, S1 + SLIDE)));
    else if (t < S2) settle(STATE1, S1 + SLIDE);
    else if (t < S2 + SLIDE) slide(MOVES2, E.inOut(seg(t, S2, S2 + SLIDE)));
    else settle(STATE2, WIN);

    // the merges' little bursts
    for (const [s0, cells] of [[S1 + SLIDE, STATE1], [WIN, STATE2]] as const) {
      const q = seg(t, s0, s0 + 0.45);
      if (q <= 0 || q >= 1) continue;
      for (const [v, rr, cc, kind] of cells) {
        if (kind !== 'merge') continue;
        const p = at(rr, cc), cx = p.x + cell / 2, cy = p.y + cell / 2;
        const big = v === 2048 ? 2 : 1;
        c.strokeStyle = css(PALETTE[v], 1 - q); c.lineWidth = 6 * u * (1 - q) * big;
        c.beginPath(); c.roundRect(cx - cell / 2 - q * 30 * u * big, cy - cell / 2 - q * 30 * u * big, cell + q * 60 * u * big, cell + q * 60 * u * big, cell * 0.2); c.stroke();
        for (let k = 0; k < 4 * big; k++) {
          const a = k * TAU / (4 * big) + 0.4;
          sparkle(c, cx + Math.cos(a) * cell * 0.8 * big * E.out(q), cy + Math.sin(a) * cell * 0.8 * big * E.out(q), 10 * u * big * (1 - q), '#ffffff');
        }
      }
    }
    c.restore();

    // the swipe: a bright streak across the board in the swipe's direction
    for (const [s0, dx, dy] of [[S1 - 0.12, -1, 0], [S2 - 0.12, 0, -1]] as const) {
      const q = seg(t, s0, s0 + 0.32);
      if (q <= 0 || q >= 1) continue;
      const cx = bx + size / 2, cy = by + size / 2;
      const hx = cx - dx * size * 0.3 + dx * size * 0.6 * E.out(q), hy = cy - dy * size * 0.3 + dy * size * 0.6 * E.out(q);
      const tx = hx - dx * size * 0.35, ty = hy - dy * size * 0.35;
      const g = c.createLinearGradient(tx, ty, hx, hy);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(255,255,255,${0.7 * (1 - q * 0.6)})`);
      c.strokeStyle = g; c.lineWidth = 22 * u; c.lineCap = 'round';
      c.beginPath(); c.moveTo(tx, ty); c.lineTo(hx, hy); c.stroke();
      c.fillStyle = `rgba(255,255,255,${0.9 * (1 - q)})`;
      c.beginPath(); c.arc(hx, hy, 16 * u, 0, TAU); c.fill();
    }

    // the 2048: a glow behind it from then on, confetti raining out
    if (t > WIN) {
      const p = at(2, 0), cx = p.x + cell / 2, cy = p.y + cell / 2;
      const q = seg(t, WIN, WIN + 1.2);
      const rr = introRng(99);
      for (let i = 0; i < 26; i++) {
        const a = -Math.PI / 2 + (rr() - 0.5) * 2.6, v = (300 + rr() * 420) * u;
        const s = t - WIN;
        if (q >= 1) break;
        const x = cx + Math.cos(a) * v * s, y = cy + Math.sin(a) * v * s + 700 * u * s * s;
        c.save(); c.translate(x, y); c.rotate(s * (6 + i));
        c.fillStyle = css(PALETTE[vals[i % vals.length]], 1 - q * q);
        c.fillRect(-6 * u, -3.5 * u, 12 * u, 7 * u);
        c.restore();
      }
    }
  },
});
