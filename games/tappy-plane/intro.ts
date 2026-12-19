// Tappy Plane's boot intro (src/core/intro-kit.ts `sceneIntro`): the sunny airshow sky in the game's
// pixel look, hard bands of blue, pixel clouds drifting by, rock spires rising from the grass and
// hanging from the ceiling. The little red plane flaps along in puffs of smoke, threads the gap of
// the first pair of spires, snatches the gold star in it, then the next; the Tappy Plane logo
// lands. Canvas 2D only: chunky pixels, hard edges.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const INK = '#2a1a12';
const RED = '#d24343', DARKRED = '#9e2c2c', GREEN = '#5f9a2a', GRASS = '#96c23a', EARTH = '#97714a', EARTH_LIT = '#ae8a62';
const GRAV = 1500, FLAP = -520, SPEED = 300;
const TAPS = [0.25, 0.93, 1.61, 2.29, 2.97, 3.65, 4.33, 5.01];
const PASS = [1.9, 2.95, 4.0, 5.05];      // when the plane threads each pair
const GAP = 290;

/** The plane's height (design units, 0 = mid-flight) and speed at time t: gravity and the taps. */
function flight(t: number): { y: number; v: number } {
  let y = 0, v = -100, at = 0;
  for (const tap of TAPS) {
    if (tap > t) break;
    const dt = tap - at;
    y += v * dt + 0.5 * GRAV * dt * dt; v = FLAP; at = tap;
  }
  const dt = t - at;
  return { y: y + v * dt + 0.5 * GRAV * dt * dt, v: v + GRAV * dt };
}

/** The red propeller plane in pixel cells (22 x 15, facing right), `p` px a cell, centred. */
function pixelPlane(c: CanvasRenderingContext2D, p: number, prop: number): void {
  const x = -11 * p, y = -8 * p;
  const G = '#b2b4c2', B = '#9fe8ff';
  const parts: [number, number, number, number, string][] = [
    [1, 2, 3, 6, RED], [2, 6, 15, 5, RED], [3, 9, 13, 2, DARKRED], [6, 1, 9, 2, RED],
    [8, 3, 1, 3, G], [13, 3, 1, 3, G], [10, 4, 3, 2, B], [5, 7, 10, 2, DARKRED],
    [16, 5, 3, 6, G], [11, 11, 1, 2, G], [10, 13, 3, 2, '#3d3d3d'],
  ];
  c.fillStyle = INK;
  for (const [i, j, w, h] of parts) c.fillRect(x + (i - 1) * p, y + (j - 1) * p, (w + 2) * p, (h + 2) * p);
  for (const [i, j, w, h, col] of parts) { c.fillStyle = col; c.fillRect(x + i * p, y + j * p, w * p, h * p); }
  c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(x + 3 * p, y + 6 * p, 13 * p, p); c.fillRect(x + 6 * p, y + p, 9 * p, p);
  // the propeller: its blade flicks between long and short
  const half = prop ? 6 : 3;
  c.fillStyle = INK; c.fillRect(x + 19 * p, y + (8 - half - 1) * p, 3 * p, (half * 2 + 3) * p);
  c.fillStyle = '#d0d3e5'; c.fillRect(x + 20 * p, y + (8 - half) * p, p, (half * 2 + 1) * p);
  c.fillStyle = INK; c.fillRect(x + 19 * p, y + 7 * p, 2 * p, 3 * p);
  c.fillStyle = '#ffffff'; c.fillRect(x + 11 * p, y + 4 * p, p, p);
}

/** A rock spire in pixel rows from its root (wide) to its tip, pointing up from `root` or down from it. */
function spire(c: CanvasRenderingContext2D, cx: number, root: number, len: number, wide: number, p: number, down: boolean): void {
  const n = Math.max(2, Math.round(len / p));
  for (const pass of [0, 1]) for (let j = 0; j < n; j++) {
    const half = Math.max(1, Math.round((wide / p) * (1 - j / n) * 0.5 + 0.5));
    const y = down ? root + j * p : root - (j + 1) * p;
    if (pass === 0) { c.fillStyle = INK; c.fillRect(cx - (half + 1) * p, y, (half * 2 + 2) * p, p + 1); continue; }
    c.fillStyle = EARTH; c.fillRect(cx - half * p, y, half * 2 * p, p);
    c.fillStyle = EARTH_LIT; c.fillRect(cx - half * p, y, Math.max(1, Math.round(half * 0.6)) * p, p);
    if (j % 5 === 2 && half > 2) { c.fillStyle = GRASS; c.fillRect(cx + (half - 1) * p, y, p, 2 * p); }
    if (j % 6 === 4 && half > 3) { c.fillStyle = GREEN; c.fillRect(cx - half * p, y, p, 2 * p); }
  }
  // the tip
  c.fillStyle = INK; c.fillRect(cx - p, down ? root + n * p : root - n * p - p, 2 * p, p);
}

function pixelCloud(c: CanvasRenderingContext2D, x: number, y: number, p: number, a: number): void {
  c.fillStyle = `rgba(255,255,255,${a})`;
  c.fillRect(x + 2 * p, y, 4 * p, p); c.fillRect(x + p, y + p, 8 * p, p); c.fillRect(x, y + 2 * p, 11 * p, 2 * p);
}

function pixelStar(c: CanvasRenderingContext2D, x: number, y: number, p: number): void {
  const rows = ['...k...', '..kyk..', 'kkkyykk', '.kyyyk.', '..kyk..', '.kk.kk.', 'k.....k'];
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = ch === 'k' ? '#9f882a' : '#ffcc00';
    c.fillRect(x + (i - 3.5) * p, y + (j - 3.5) * p, p, p);
  }));
}

export const PLANE_INTRO = sceneIntro({
  background: '#5fa8d0',
  dimColor: '12,26,38',
  scene(c, t, w, h, u) {
    const land = w > h;
    const p = Math.max(2, Math.round(5 * u));
    const snap = (v: number) => Math.round(v / p) * p;
    const ground = snap(h - (land ? 120 : 170) * u), ceil = snap(land ? 46 * u : 110 * u);
    const mid = land ? h * 0.44 : h * 0.42;
    const px = w * (land ? 0.3 : 0.28);

    // the sky: hard bands from blue to pale, two layers of pixel clouds
    const bands = ['#7cc4e8', '#8fcdec', '#a6d8f0', '#bce2f3', '#d5ecf5'];
    bands.forEach((b, i) => { c.fillStyle = b; c.fillRect(-20, snap(ceil + ((ground - ceil) * i) / bands.length), w + 40, snap((ground - ceil) / bands.length) + p); });
    const cr = introRng(6);
    for (let i = 0; i < 9; i++) {
      const layer = i % 2, sp = (layer ? 40 : 90) * u;
      const x = ((cr() * (w + 300 * u) - t * sp) % (w + 300 * u) + w + 300 * u) % (w + 300 * u) - 150 * u;
      pixelCloud(c, snap(x), snap(ceil + 20 * u + cr() * (ground - ceil) * 0.8), layer ? p : p * 1.4, layer ? 0.6 : 0.9);
    }

    // the spire pairs, scrolling left; each gap sits on the plane's line as it gets there
    const scroll = SPEED * u * t;
    for (const [i, tp] of PASS.entries()) {
      const sx = px + SPEED * u * tp - scroll;
      if (sx < -200 * u || sx > w + 200 * u) continue;
      const gy = mid + flight(tp).y * u;
      const top = gy - (GAP / 2) * u, bot = gy + (GAP / 2) * u;
      const wide = (land ? 150 : 140) * u;
      spire(c, snap(sx), ceil, top - ceil, wide * 0.8, p, true);
      spire(c, snap(sx), ground, ground - bot, wide, p, false);
      // the gold star in the gap, until the plane takes it
      if (t < tp) {
        const bob = Math.round(Math.sin(t * 6 + i) * 1.5) * p;
        c.fillStyle = 'rgba(255,230,120,0.35)'; c.beginPath(); c.arc(sx, gy, 26 * u, 0, Math.PI * 2); c.fill();
        pixelStar(c, snap(sx), snap(gy) + bob, p);
      } else {
        const k = seg(t, tp, tp + 0.5);
        if (k < 1) {
          c.fillStyle = k < 0.5 ? '#ffffff' : '#ffcc00';
          for (let a = 0; a < 10; a++) {
            const ang = (a / 10) * Math.PI * 2, d = 70 * u * E.out(k);
            c.fillRect(snap(sx + Math.cos(ang) * d), snap(gy + Math.sin(ang) * d), p, p);
          }
        }
      }
    }

    // the ceiling and the ground: earth with a grass lip, scrolling stripes
    c.fillStyle = INK; c.fillRect(-20, ceil, w + 40, p); c.fillRect(-20, ground - p, w + 40, p);
    c.fillStyle = EARTH; c.fillRect(-20, -20, w + 40, ceil + 20); c.fillRect(-20, ground, w + 40, h - ground + 20);
    c.fillStyle = GRASS; c.fillRect(-20, ceil - 2 * p, w + 40, 2 * p); c.fillRect(-20, ground, w + 40, 2 * p);
    c.fillStyle = GREEN;
    const off = (scroll % (6 * p));
    for (let x = -off - 6 * p; x < w + 6 * p; x += 6 * p) { c.fillRect(snap(x), ground + 2 * p, p * 2, p); c.fillRect(snap(x + 3 * p), ceil - 3 * p, p * 2, p); }
    c.fillStyle = EARTH_LIT;
    for (let x = -off * 1 - 12 * p; x < w + 12 * p; x += 12 * p) c.fillRect(snap(x + 5 * p), ground + 5 * p, p * 3, p);

    // the plane: its puffs, then the plane tilted with its speed
    const f = flight(t);
    const py = mid + f.y * u;
    for (const tap of TAPS) {
      const k = (t - tap) / 0.7;
      if (k < 0 || k > 1) continue;
      const fy = mid + flight(tap).y * u;
      const x = px - 60 * u - (t - tap) * SPEED * u * 0.9;
      c.fillStyle = `rgba(255,255,255,${0.9 * (1 - k)})`;
      const s = snap((3 + 4 * k) * p * 0.6);
      c.fillRect(snap(x), snap(fy + 10 * u), s, s);
      c.fillRect(snap(x - 22 * u), snap(fy + 14 * u), s * 0.7, s * 0.7);
    }
    const ang = Math.max(-0.45, Math.min(0.7, f.v / 1100));
    c.save();
    c.translate(snap(px), snap(py)); c.rotate(Math.round(ang / 0.15) * 0.15);
    pixelPlane(c, p, Math.floor(t * 18) % 2);
    c.restore();
  },
});
