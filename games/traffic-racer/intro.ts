// Lane Weaver's boot intro (src/core/intro-kit.ts `sceneIntro`): the four-lane motorway from above
// in the game's chunky pixel look, trees and cones on the verges. The red car pulls away, swerves
// out from behind a slow blue car with a near-miss spark, threads the gap between two more, grabs a
// fuel can with a pop and boosts away with its exhaust flaring; the traffic keeps flowing behind.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { RED, YELLOW, ASPHALT, WHITE, INK, rgba } from './theme';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const shade = (c: number, k: number): number => {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
};

type Cell = [number, number, number, number, string];
function cells(c: CanvasRenderingContext2D, x: number, y: number, list: Cell[], outline: boolean): void {
  if (outline) { c.fillStyle = INK; for (const [i, j, w, h] of list) c.fillRect(x + i - 1, y + j - 1, w + 2, h + 2); }
  for (const [i, j, w, h, col] of list) { c.fillStyle = col; c.fillRect(x + i, y + j, w, h); }
}
/** A car from above (10 × 18 cells, nose up) in `col`, like the game's red car. */
function car(c: CanvasRenderingContext2D, x: number, y: number, col: number): void {
  const R = rgba(col), DR = rgba(shade(col, -0.4)), LR = rgba(shade(col, 0.35)), T = '#16171c';
  cells(c, x, y, [[1, 0, 8, 18, R], [0, 2, 10, 14, R]], true);
  cells(c, x, y, [
    [-1, 3, 1, 3, T], [10, 3, 1, 3, T], [-1, 12, 1, 3, T], [10, 12, 1, 3, T],
    [1, 0, 8, 1, LR], [0, 2, 1, 14, LR], [9, 2, 1, 14, DR], [1, 17, 8, 1, DR],
    [2, 5, 6, 3, '#9fd4ff'], [2, 5, 6, 1, '#e8f6ff'], [2, 12, 6, 2, '#3b6a8f'],
    [2, 8, 6, 4, rgba(shade(col, -0.15))],
    [1, 0, 2, 1, '#fff6c0'], [7, 0, 2, 1, '#fff6c0'],
    [1, 17, 2, 1, '#ff6a5a'], [7, 17, 2, 1, '#ff6a5a'],
  ], false);
}
/** A fuel can (7 × 9 cells). */
function can(c: CanvasRenderingContext2D, x: number, y: number): void {
  cells(c, x, y, [[0, 1, 7, 8, '#d8261e'], [4, 0, 2, 1, '#8a8f99']], true);
  cells(c, x, y, [[0, 4, 7, 2, rgba(YELLOW)], [1, 1, 1, 7, '#ff6a5a'], [6, 1, 1, 8, '#8a1410']], false);
}
/** A round pixel tree from above. */
function tree(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  for (const [rr, col, dx] of [[r + 1, '#14301a', 0], [r, '#2f7a34', 0], [r - 3, '#4aa84a', -1]] as Array<[number, string, number]>) {
    c.fillStyle = col;
    for (let j = -rr; j <= rr; j++) { const half = Math.round(Math.sqrt(Math.max(0, rr * rr - j * j))); c.fillRect(x + dx - half, y + dx + j, half * 2 + 1, 1); }
  }
}

// ---------------------------------------------------------------- the drive (in cells)

const LANE = 22;                              // lane width
/** Speed (cells/s): rolling, pulling away, the boost after the fuel can, cruising. */
const speed = (t: number) => {
  const pull = E.inOut(seg(t, 0.85, 1.45)), boost = E.out(seg(t, 2.8, 3.0)) * (1 - E.inOut(seg(t, 3.6, 4.4)));
  return 34 + 96 * pull + 70 * boost;
};
const DIST: number[] = [];
for (let i = 0, d = 0; i <= 600; i++) { DIST.push(d); d += speed(i / 100) / 100; }
const dist = (t: number) => { const i = Math.max(0, Math.min(599, Math.floor(t * 100))); return lerp(DIST[i], DIST[i + 1], t * 100 - i); };
/** The red car's lane (fractional while it swerves). */
const laneAt = (t: number) => 2 - E.inOut(seg(t, 1.5, 1.72));
// traffic: [lane, the moment the red car draws level, its own speed, colour]
const TRAFFIC: Array<[number, number, number, number]> = [
  [2, 1.95, 46, 0x1f58b8], [0, 2.42, 50, 0xf4f6f0], [2, 2.42, 42, 0x2bb673],
  [3, 3.5, 52, 0xffcf1f], [0, 4.05, 48, 0x8a4fd8], [2, 4.55, 44, 0xf26a10], [3, 1.2, 40, 0x8a8f99],
];
const NEAR = [1.95, 2.42];                    // near misses
const FUEL = 2.76;                            // the can is taken

let low: HTMLCanvasElement | null = null;

export const TRAFFIC_RACER_INTRO = sceneIntro({
  background: '#0f1a10',
  dimColor: '6,8,10',
  scene(c, t, w, h, u) {
    const portrait = h > w;
    const px = Math.max(2, (portrait ? 4 : 5) * u); // one cell in CSS px
    const LW = Math.ceil(w / px), LH = Math.ceil(h / px);
    low ??= document.createElement('canvas');
    if (low.width !== LW || low.height !== LH) { low.width = LW; low.height = LH; }
    const g = low.getContext('2d')!;
    const d = dist(t);
    const shake = NEAR.some((n) => t > n && t < n + 0.12) ? (Math.floor(t * 60) % 2 ? 1 : -1) : 0;
    const roadW = LANE * 4 + 8, rx = Math.round(LW / 2 - roadW / 2) + shake, lane0 = rx + 4;
    const carY = Math.round(LH * (portrait ? 0.6 : 0.58));
    const scroll = (k = 1) => (d * k) % 1000;

    // the verges: mown grass stripes scrolling past
    for (let y = 0; y < LH; y++) {
      const band = Math.floor((y - scroll()) / 10) & 1;
      g.fillStyle = band ? '#3f8a3a' : '#378034'; g.fillRect(0, y, LW, 1);
    }
    // the road: asphalt with grit, yellow edges, dashed white lane lines
    g.fillStyle = rgba(ASPHALT); g.fillRect(rx, 0, roadW, LH);
    g.fillStyle = 'rgba(255,255,255,0.06)';
    const grit = introRng(2);
    for (let i = 0; i < 160; i++) { const gx = rx + Math.floor(grit() * roadW), gy = Math.floor((grit() * 400 + d) % 400); if (gy < LH) g.fillRect(gx, gy, 1, 1); }
    g.fillStyle = INK; g.fillRect(rx - 1, 0, 1, LH); g.fillRect(rx + roadW, 0, 1, LH);
    g.fillStyle = rgba(YELLOW); g.fillRect(rx + 1, 0, 2, LH); g.fillRect(rx + roadW - 3, 0, 2, LH);
    g.fillStyle = rgba(WHITE);
    for (let i = 1; i < 4; i++) for (let y = -20 + (d % 20); y < LH; y += 20) g.fillRect(lane0 + i * LANE - 1, Math.floor(y), 2, 10);
    // roadside: trees and cones scrolling with the road
    const side = introRng(5);
    for (let i = 0; i < (portrait ? 40 : 70); i++) {
      const left = i % 2 === 0, off = 10 + side() * (portrait ? 12 : 70), wy = side() * 1400, r = 5 + Math.floor(side() * 5);
      const y = Math.floor(((wy + d) % 1400) - 60);
      if (y < -20 || y > LH + 20) continue;
      const x = left ? rx - Math.round(off) - r : rx + roadW + Math.round(off) + r;
      if (x < -r || x > LW + r) continue;
      if (i % 7 === 3) { g.fillStyle = INK; g.fillRect(x - 3, y - 3, 7, 7); g.fillStyle = '#ff7a1a'; g.fillRect(x - 2, y - 2, 5, 5); g.fillStyle = '#f4f6f0'; g.fillRect(x - 1, y - 1, 3, 3); g.fillStyle = '#ff7a1a'; g.fillRect(x, y, 1, 1); }
      else tree(g, x, y, r);
    }

    // the fuel can lying in lane 1 until the car takes it
    const laneX = (l: number) => Math.round(lane0 + l * LANE + LANE / 2);
    const canY = Math.round(carY - (dist(FUEL) - d)) + 4;
    if (t < FUEL) {
      const bob = Math.floor(t * 6) % 2;
      can(g, laneX(1) - 3, canY - bob);
      if (Math.floor(t * 8) % 2) { g.fillStyle = '#fff6c0'; g.fillRect(laneX(1) + 4, canY - 3, 1, 1); }
    }
    // traffic: each car keeps its own speed; we meet it when the red car draws level
    for (const [l, at, v, col] of TRAFFIC) {
      const s = dist(at) + v * (t - at);
      const y = Math.round(carY - (s - d));
      if (y < -30 || y > LH + 30) continue;
      car(g, laneX(l) - 5, y, col);
    }

    // the red car and its exhaust flame (a short one as it pulls away, a long one on the boost)
    const lx = Math.round(lerp(laneX(2), laneX(1), 2 - laneAt(t))) - 5;
    const boost = seg(t, 2.8, 3.0) * (1 - seg(t, 3.6, 4.4));
    if (boost > 0 || (t > 0.9 && t < 1.5)) {
      const fl = Math.floor(t * 30) % 2 ? 1 : 0;
      const len = Math.round((boost > 0 ? 4 + 5 * boost : 3) + fl * 2);
      g.fillStyle = '#ff6a1a'; g.fillRect(lx + 2, carY + 18, 2, len); g.fillRect(lx + 6, carY + 18, 2, len);
      g.fillStyle = rgba(YELLOW); g.fillRect(lx + 2, carY + 18, 2, Math.ceil(len / 2)); g.fillRect(lx + 6, carY + 18, 2, Math.ceil(len / 2));
    }
    car(g, lx, carY, RED);
    // speed lines once it is moving fast
    const fast = seg(speed(t), 90, 190);
    if (fast > 0) {
      const rr = introRng(Math.floor(t * 20));
      g.fillStyle = `rgba(255,255,255,${0.35 + 0.4 * fast})`;
      for (let i = 0; i < 6 + 10 * fast; i++) { const x = rx + Math.floor(rr() * roadW); const y = Math.floor(rr() * LH); g.fillRect(x, y, 1, Math.round(6 + 14 * fast)); }
    }
    // near misses: white sparks off the side that brushed past and a quick flash
    for (const n of NEAR) {
      const s = t - n;
      if (s < 0 || s > 0.4) continue;
      const rr = introRng(Math.round(n * 100));
      for (let i = 0; i < 12; i++) {
        const sideX = i % 2 ? lx + 11 : lx - 2;
        const vx = (i % 2 ? 1 : -1) * (10 + rr() * 30), vy = 20 + rr() * 60;
        g.fillStyle = i % 3 ? '#ffffff' : rgba(YELLOW);
        g.fillRect(Math.round(sideX + vx * s), Math.round(carY + 6 + vy * s), 1, 1);
      }
      if (s < 0.08) { g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, 0, LW, LH); }
    }
    // the fuel pop: a ring of pixels and a few sparkles
    const fs = t - FUEL;
    if (fs >= 0 && fs < 0.5) {
      const r = Math.round(4 + 22 * E.out(fs / 0.5));
      g.fillStyle = fs < 0.25 ? '#ffffff' : rgba(YELLOW);
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; g.fillRect(Math.round(laneX(1) + Math.cos(a) * r), Math.round(carY + 4 + Math.sin(a) * r), 2, 2); }
    }

    c.imageSmoothingEnabled = false;
    c.drawImage(low, 0, 0, LW * px, LH * px);
    c.imageSmoothingEnabled = true;
  },
});
