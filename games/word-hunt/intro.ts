// Word Hunt's boot intro (src/core/intro-kit.ts `sceneIntro`): the letter grid on the night desk
// under a warm lamp. A magnifying glass drifts over the tiles, a pink highlighter sweeps down the
// diagonal, the found run's tiles pop up one after another with sparkles, and a green sweep finds
// a second run along a row. The tiles are the game's own (theme.ts `tile`). Canvas 2D only.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { GRANDSTANDER } from '@core/fonts/grandstander';
import { tile } from './theme';

const TAU = Math.PI * 2;
const N = 6;
const TILE = 0x2a9fd6, PINK = 0xff4fa3, GREEN = 0x5dff7a;
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const css = (c: number, a = 1) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

// the two finds: [first cell, last cell, sweep start, sweep end, colour]
const FINDS: { a: [number, number]; b: [number, number]; t0: number; t1: number; col: number }[] = [
  { a: [0, 0], b: [5, 5], t0: 1.55, t1: 2.25, col: PINK },
  { a: [1, 2], b: [1, 5], t0: 2.75, t1: 3.1, col: GREEN },
];

const LETTERS = (() => {
  const r = introRng(29), abc = 'ABCDEFGHJKLMNOPRSTUVYZ';
  return Array.from({ length: N * N }, () => abc[Math.floor(r() * abc.length)]);
})();

// tiles painted once per letter, colour and size, kept once the font is in
const sprites = new Map<string, HTMLCanvasElement>();
function sprite(letter: string, col: number, s: number): HTMLCanvasElement {
  const key = `${letter}|${col}|${Math.round(s)}`;
  const hit = sprites.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.ceil(s)); cv.height = Math.max(1, Math.ceil(s * 1.08));
  tile(cv.getContext('2d')!, 0, 0, s, col, letter);
  if (document.fonts.check(`32px "${GRANDSTANDER}"`)) sprites.set(key, cv);
  return cv;
}

function sparkle(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string): void {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(x, y - s); c.quadraticCurveTo(x, y, x + s, y); c.quadraticCurveTo(x, y, x, y + s); c.quadraticCurveTo(x, y, x - s, y); c.quadraticCurveTo(x, y, x, y - s);
  c.fill();
}

/** The night desk: navy, the lamp's warm pool, faint big letters, painted once per size. */
let bgCache: { key: string; cv: HTMLCanvasElement } | null = null;
function backdrop(w: number, h: number, u: number): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(h)}|${document.fonts.check(`32px "${GRANDSTANDER}"`)}`;
  if (bgCache?.key === key) return bgCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#14213d'); g.addColorStop(1, '#0d1830');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const lamp = c.createRadialGradient(w * 0.2, h * 0.08, 10, w * 0.2, h * 0.08, Math.max(w, h) * 0.6);
  lamp.addColorStop(0, 'rgba(255,214,120,0.28)'); lamp.addColorStop(1, 'rgba(255,214,120,0)');
  c.fillStyle = lamp; c.fillRect(0, 0, w, h);
  const r = introRng(3);
  c.font = `${Math.round(54 * u)}px "${GRANDSTANDER}", "Nunito", sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = 'rgba(120,170,230,0.07)';
  const step = 84 * u;
  for (let y = step / 2; y < h; y += step) for (let x = step / 2 + ((y / step) % 2) * step / 2; x < w; x += step)
    c.fillText('ABCDEKLMNRSTUYZ'[Math.floor(r() * 15)], x + (r() - 0.5) * 20 * u, y);
  bgCache = { key, cv };
  return cv;
}

export const HUNT_INTRO = sceneIntro({
  background: '#0d1830',
  dimColor: '6,10,24',
  scene(c, t, w, h, u) {
    const land = w > h;
    c.drawImage(backdrop(w, h, u), 0, 0, w, h);
    const s = (land ? 72 : 88) * u, gap = s * 0.1;
    const size = N * s + (N - 1) * gap;
    const pad = s * 0.35;
    const x0 = w / 2 - size / 2, y0 = (land ? h * 0.45 : h * 0.42) - size / 2;
    const cen = (rr: number, cc: number) => ({ x: x0 + cc * (s + gap) + s / 2, y: y0 + rr * (s + gap) + s / 2 });

    // the board
    c.fillStyle = 'rgba(10,20,42,0.9)';
    c.beginPath(); c.roundRect(x0 - pad, y0 - pad, size + pad * 2, size + pad * 2 + s * 0.06, 20 * u); c.fill();
    c.strokeStyle = 'rgba(62,200,255,0.25)'; c.lineWidth = 9 * u; c.stroke();
    c.strokeStyle = 'rgba(62,200,255,0.85)'; c.lineWidth = 2.5 * u; c.stroke();

    // the cells each find covers, and when its sweep reaches them
    const covered = new Map<string, { col: number; at: number; pop: number }>();
    for (const f of FINDS) {
      const n = Math.max(Math.abs(f.b[0] - f.a[0]), Math.abs(f.b[1] - f.a[1]));
      for (let k = 0; k <= n; k++) {
        const rr = f.a[0] + Math.sign(f.b[0] - f.a[0]) * k, cc = f.a[1] + Math.sign(f.b[1] - f.a[1]) * k;
        covered.set(`${rr},${cc}`, { col: f.col, at: lerp(f.t0, f.t1, n ? k / n : 0), pop: f.t1 + 0.05 + k * 0.07 });
      }
    }
    // the tiles: lit in the find's colour once the sweep has passed, popping up in a wave when it is found
    for (let rr = 0; rr < N; rr++) for (let cc = 0; cc < N; cc++) {
      const p = cen(rr, cc);
      const hit = covered.get(`${rr},${cc}`);
      let col = TILE, lift = 0, k = 1;
      if (hit && t >= hit.at) {
        col = t >= hit.pop ? hit.col : TILE;
        const q = seg(t, hit.pop, hit.pop + 0.3);
        lift = Math.sin(q * Math.PI) * 16 * u; k = 1 + Math.sin(q * Math.PI) * 0.15;
      }
      const sp = sprite(LETTERS[rr * N + cc], col, s);
      const sw = s * k, sh = sp.height * (s / sp.width) * k;
      c.drawImage(sp, p.x - sw / 2, p.y - s / 2 - lift - (sw - s) / 2, sw, sh);
    }
    // the highlighter capsules, growing along their runs
    for (const f of FINDS) {
      const q = seg(t, f.t0, f.t1);
      if (q <= 0) continue;
      const a = cen(...f.a), b = cen(...f.b);
      const ex = lerp(a.x, b.x, E.inOut(q)), ey = lerp(a.y, b.y, E.inOut(q));
      const r = s * 0.46;
      const done = t > f.t1 ? 1 : 0;
      c.save();
      c.translate(a.x, a.y); c.rotate(Math.atan2(b.y - a.y, b.x - a.x));
      const len = Math.hypot(ex - a.x, ey - a.y);
      c.fillStyle = css(f.col, 0.28 + 0.12 * done);
      c.beginPath(); c.roundRect(-r, -r, len + r * 2, r * 2, r); c.fill();
      c.strokeStyle = done ? '#ffffff' : css(f.col, 0.9); c.lineWidth = 3 * u; c.stroke();
      c.restore();
      // the found flash: sparkles along the run
      const fl = seg(t, f.t1, f.t1 + 0.7);
      if (fl > 0 && fl < 1) {
        const n = 6;
        for (let i = 0; i < n; i++) {
          const m = i / (n - 1), px = lerp(a.x, b.x, m), py = lerp(a.y, b.y, m);
          sparkle(c, px + Math.cos(i * 2.1) * s * 0.7 * E.out(fl), py - s * 0.6 * E.out(fl) + Math.sin(i * 2.1) * s * 0.3, 12 * u * (1 - fl), i % 2 ? '#ffd23f' : '#ffffff');
        }
      }
    }

    // the magnifying glass: drifts in, scans, then follows the pink sweep's end
    const f0 = FINDS[0];
    const start = cen(f0.a[0], f0.a[1]), end = cen(f0.b[0], f0.b[1]);
    const scan = cen(2, 4);
    let gx: number, gy: number;
    if (t < f0.t0) {
      const p = E.inOut(seg(t, 0.7, f0.t0 - 0.05));
      gx = lerp(lerp(w + 80 * u, scan.x, Math.min(1, p * 1.6)), start.x, Math.max(0, p * 1.6 - 0.6) / 1);
      gy = lerp(lerp(h * 0.2, scan.y, Math.min(1, p * 1.6)), start.y, Math.max(0, p * 1.6 - 0.6) / 1);
    } else {
      const q = E.inOut(seg(t, f0.t0, f0.t1));
      gx = lerp(start.x, end.x, q); gy = lerp(start.y, end.y, q);
      const away = E.inOut(seg(t, f0.t1 + 0.2, 3.2));
      gx = lerp(gx, x0 + size + pad * 0.4, away); gy = lerp(gy, y0 + size + pad * 0.2, away);
    }
    gy += Math.sin(t * 3) * 3 * u;
    const R = s * 0.62;
    c.save();
    c.lineCap = 'round';
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = R * 0.42;
    c.beginPath(); c.moveTo(gx + R * 0.85, gy + R * 0.9); c.lineTo(gx + R * 1.8, gy + R * 1.85); c.stroke();
    c.strokeStyle = '#5a3a1e'; c.lineWidth = R * 0.38;
    c.beginPath(); c.moveTo(gx + R * 0.8, gy + R * 0.8); c.lineTo(gx + R * 1.75, gy + R * 1.75); c.stroke();
    c.strokeStyle = '#8a5a2e'; c.lineWidth = R * 0.18;
    c.beginPath(); c.moveTo(gx + R * 0.95, gy + R * 0.95); c.lineTo(gx + R * 1.65, gy + R * 1.65); c.stroke();
    const lg = c.createRadialGradient(gx - R * 0.3, gy - R * 0.35, R * 0.1, gx, gy, R);
    lg.addColorStop(0, 'rgba(255,255,255,0.4)'); lg.addColorStop(1, 'rgba(160,220,255,0.1)');
    c.fillStyle = lg; c.beginPath(); c.arc(gx, gy, R, 0, TAU); c.fill();
    c.strokeStyle = '#e8eef8'; c.lineWidth = R * 0.18; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = R * 0.09;
    c.beginPath(); c.arc(gx, gy, R * 0.66, Math.PI * 1.1, Math.PI * 1.45); c.stroke();
    c.restore();
  },
});
