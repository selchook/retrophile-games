// Fish Frenzy's boot intro (src/core/intro-kit.ts `sceneIntro`): the sunny reef, rays of light
// swaying through the water over sand, weed and shells, little schools drifting by. The orange
// fish swims in, snaps up a little yellow fish in a pop of bubbles and grows, then chases down a
// pink one and grows again with a sparkle.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
const shade = (c: number, k: number): number => {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
};
const ORANGE = 0xf7941d, PINK = 0xe58ad8, YELLOW = 0xffd75e, GREEN = 0x2bb673, SAND = 0xf3e2b3, BLUE = 0x4aa8e8;

/** A side-on fish like the theme's (body, tail, fin, eye, an open or shut mouth), 100 units long, facing right. */
function fishShape(c: CanvasRenderingContext2D, len: number, col: number, open: boolean): void {
  const u = len / 100;
  c.lineJoin = 'round';
  const outline = rgba(shade(col, -0.45));
  c.beginPath(); c.moveTo(-34 * u, 0); c.lineTo(-52 * u, -22 * u); c.quadraticCurveTo(-46 * u, 0, -52 * u, 22 * u); c.closePath();
  c.fillStyle = rgba(shade(col, -0.12)); c.fill(); c.lineWidth = 4 * u; c.strokeStyle = outline; c.stroke();
  c.beginPath(); c.moveTo(-16 * u, -22 * u); c.quadraticCurveTo(0, -42 * u, 16 * u, -24 * u); c.closePath();
  c.fill(); c.stroke();
  const body = new Path2D();
  if (open) {
    body.moveTo(46 * u, -14 * u);
    body.quadraticCurveTo(30 * u, -30 * u, 0, -28 * u);
    body.quadraticCurveTo(-36 * u, -24 * u, -38 * u, 0);
    body.quadraticCurveTo(-36 * u, 24 * u, 0, 28 * u);
    body.quadraticCurveTo(30 * u, 30 * u, 46 * u, 14 * u);
    body.lineTo(24 * u, 2 * u);
    body.closePath();
  } else body.ellipse(0, 0, 46 * u, 28 * u, 0, 0, Math.PI * 2);
  const g = c.createLinearGradient(0, -28 * u, 0, 28 * u);
  g.addColorStop(0, rgba(shade(col, 0.3))); g.addColorStop(0.55, rgba(col)); g.addColorStop(1, rgba(shade(col, -0.2)));
  c.fillStyle = g; c.fill(body);
  c.save(); c.clip(body);
  c.fillStyle = 'rgba(255,255,255,0.28)';
  c.beginPath(); c.ellipse(-4 * u, -14 * u, 30 * u, 8 * u, -0.1, 0, Math.PI * 2); c.fill();
  c.lineWidth = Math.max(1, 3 * u); c.strokeStyle = rgba(shade(col, -0.28), 0.5);
  for (let x = -24; x < 20; x += 12) for (let y = -6; y < 26; y += 11) { c.beginPath(); c.arc((x + (y % 2 ? 6 : 0)) * u, y * u, 7 * u, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); }
  c.restore();
  c.lineWidth = 4 * u; c.strokeStyle = outline; c.stroke(body);
  c.beginPath(); c.moveTo(-2 * u, 4 * u); c.quadraticCurveTo(-18 * u, 12 * u, -6 * u, 18 * u); c.closePath();
  c.fillStyle = rgba(shade(col, -0.18)); c.fill();
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(24 * u, -8 * u, 7 * u, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#10202e'; c.beginPath(); c.arc(26 * u, -8 * u, 4 * u, 0, Math.PI * 2); c.fill();
}

const fishes = new Map<string, HTMLCanvasElement>();
/** A fish sprite `px` device px long (cached), its centre in the middle of the canvas. */
function fishSprite(col: number, open: boolean, px: number): HTMLCanvasElement {
  const key = `${col}|${open}|${px}`;
  const hit = fishes.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = Math.round(px * 1.2); cv.height = Math.round(px * 0.8);
  const c = cv.getContext('2d')!;
  c.translate(cv.width / 2 + px * 0.04, cv.height / 2 + px * 0.04);
  fishShape(c, px, col, open);
  fishes.set(key, cv);
  return cv;
}
/** Draws a fish `len` long at (x, y), facing `dir` (1 right, -1 left), tilted by `rot`, its tail wagging at `wag`. */
function drawFish(c: CanvasRenderingContext2D, dpr: number, x: number, y: number, len: number, col: number, open: boolean, dir: number, rot: number, wag: number): void {
  const img = fishSprite(col, open, Math.max(12, Math.round(len * dpr)));
  c.save();
  c.translate(x, y); c.rotate(rot); c.scale(dir * (1 + 0.04 * Math.sin(wag)), 1 - 0.03 * Math.sin(wag));
  const dw = len * 1.2, dh = len * 0.8;
  c.drawImage(img, -dw / 2 - len * 0.04, -dh / 2 - len * 0.04, dw, dh);
  c.restore();
}

function bubble(c: CanvasRenderingContext2D, x: number, y: number, r: number, a = 0.8): void {
  c.lineWidth = Math.max(1, r * 0.22);
  c.strokeStyle = `rgba(255,255,255,${a})`;
  c.fillStyle = `rgba(255,255,255,${a * 0.18})`;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = `rgba(255,255,255,${a})`;
  c.beginPath(); c.arc(x - r * 0.35, y - r * 0.35, r * 0.25, 0, Math.PI * 2); c.fill();
}

let reefCv: HTMLCanvasElement | null = null;
let reefKey = '';
/** The still part of the reef (water, sand, rocks, shells, a starfish), painted once per size. */
function reef(w: number, h: number, u: number, dpr: number): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(h)}@${dpr}`;
  if (reefCv && reefKey === key) return reefCv;
  reefKey = key;
  reefCv = document.createElement('canvas');
  reefCv.width = Math.round(w * dpr); reefCv.height = Math.round(h * dpr);
  const c = reefCv.getContext('2d')!;
  c.scale(dpr, dpr);
  const sea = c.createLinearGradient(0, 0, 0, h);
  sea.addColorStop(0, '#7fd6f5'); sea.addColorStop(0.35, '#2a9fd0'); sea.addColorStop(0.75, '#145a8c'); sea.addColorStop(1, '#0b3560');
  c.fillStyle = sea; c.fillRect(0, 0, w, h);
  // the surface shimmer at the top
  c.fillStyle = 'rgba(255,255,255,0.18)';
  for (let x = 0; x < w; x += 60 * u) { c.beginPath(); c.ellipse(x + 30 * u, 8 * u, 26 * u, 4 * u, 0, 0, Math.PI * 2); c.fill(); }
  // far rocks, then the sand
  const fy = h - 150 * u;
  c.fillStyle = '#1b4f7a';
  const r = introRng(12);
  for (let x = -40 * u; x < w + 40 * u; x += (90 + r() * 90) * u) { c.beginPath(); c.ellipse(x, fy + 30 * u, (60 + r() * 60) * u, (40 + r() * 60) * u, 0, Math.PI, 0); c.fill(); }
  const sand = c.createLinearGradient(0, fy, 0, h);
  sand.addColorStop(0, rgba(SAND)); sand.addColorStop(1, '#c9b07a');
  c.fillStyle = sand;
  c.beginPath(); c.moveTo(0, h);
  for (let x = 0; x <= w + 20 * u; x += 20 * u) c.lineTo(x, fy + 30 * u + Math.sin(x / (90 * u)) * 14 * u);
  c.lineTo(w, h); c.closePath(); c.fill();
  c.fillStyle = 'rgba(160,130,80,0.35)';
  for (let i = 0; i < 80; i++) c.fillRect(r() * w, fy + 50 * u + r() * 100 * u, 3 * u, 2 * u);
  // shells and a starfish on the sand
  for (const [fx, col] of [[0.12, 0xffc7b8], [0.42, 0xffe0a0], [0.86, 0xffc7b8]] as Array<[number, number]>) {
    const x = w * fx, y = fy + 52 * u, s = 26 * u;
    const p = new Path2D();
    p.moveTo(x - s * 0.18, y); p.lineTo(x - s * 0.5, y - s * 0.45); p.quadraticCurveTo(x, y - s * 1.05, x + s * 0.5, y - s * 0.45); p.lineTo(x + s * 0.18, y); p.closePath();
    c.fillStyle = rgba(col); c.fill(p);
    c.strokeStyle = rgba(shade(col, -0.45)); c.lineWidth = 2 * u; c.stroke(p);
  }
  const sx = w * 0.68, sy = fy + 60 * u, sr = 22 * u;
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5 + 0.3, rad = i % 2 ? sr * 0.42 : sr; c.lineTo(sx + Math.cos(a) * rad, sy + Math.sin(a) * rad); }
  c.closePath(); c.fillStyle = '#ff8a4c'; c.fill(); c.lineWidth = 2.5 * u; c.strokeStyle = '#a8401c'; c.stroke();
  return reefCv;
}

/** Weed swaying up from (x, y). */
function weed(c: CanvasRenderingContext2D, x: number, y: number, h: number, col: number, t: number, phase: number): void {
  c.lineCap = 'round';
  c.strokeStyle = rgba(col); c.lineWidth = Math.max(2, h * 0.09);
  for (const [dx, k] of [[-h * 0.12, 0.8], [0, 1], [h * 0.12, 0.65]] as const) {
    const sway = Math.sin(t * 1.6 + phase + dx) * h * 0.18;
    c.beginPath(); c.moveTo(x + dx, y);
    c.bezierCurveTo(x + dx + h * 0.2, y - h * k * 0.35, x + dx - h * 0.15 + sway * 0.5, y - h * k * 0.65, x + dx + sway, y - h * k);
    c.stroke();
  }
}

// the orange fish's path: [t, x share of w, y share of h]
const PATH: Array<[number, number, number]> = [
  [0.5, -0.16, 0.6], [1.5, 0.28, 0.55], [2.2, 0.5, 0.47], [2.95, 0.68, 0.34], [3.8, 0.8, 0.42], [5.3, 1.05, 0.5],
];
const GULP1 = 2.2, GULP2 = 2.95;
function along(t: number): [number, number] {
  if (t <= PATH[0][0]) return [PATH[0][1], PATH[0][2]];
  for (let i = 1; i < PATH.length; i++) {
    const [t1, x1, y1] = PATH[i], [t0, x0, y0] = PATH[i - 1];
    if (t <= t1) {
      // a smooth glide between keys, with the speed carried through (smoothstep on each leg)
      const p = (t - t0) / (t1 - t0), s = p * p * (3 - 2 * p) * 0.5 + p * 0.5;
      return [lerp(x0, x1, s), lerp(y0, y1, s)];
    }
  }
  const l = PATH[PATH.length - 1];
  return [l[1], l[2]];
}

export const FISH_FRENZY_INTRO = sceneIntro({
  background: '#0b3560',
  dimColor: '4,20,40',
  scene(c, t, w, h, u, kit) {
    c.drawImage(reef(w, h, u, kit.dpr), 0, 0, w, h);
    const portrait = h > w;
    const X = (fx: number) => (portrait ? lerp(-0.05 * w, 1.05 * w, fx) : fx * w);

    // rays of sunlight swaying down through the water
    for (let i = 0; i < 5; i++) {
      const x = w * (0.1 + i * 0.22) + Math.sin(t * 0.7 + i * 1.7) * 40 * u;
      const g = c.createLinearGradient(0, 0, 0, h * 0.8);
      g.addColorStop(0, 'rgba(255,255,255,0.16)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 50 * u, 0); c.lineTo(x + 160 * u, h * 0.8); c.lineTo(x + 70 * u, h * 0.8); c.closePath(); c.fill();
    }
    // a little school of blue fish drifting across far behind
    const r = introRng(4);
    c.globalAlpha = 0.55;
    for (let i = 0; i < 9; i++) {
      const bx = ((r() * 1.4 * w - t * 40 * u) % (1.4 * w) + 1.4 * w) % (1.4 * w) - 0.2 * w;
      const by = h * (0.18 + r() * 0.2) + Math.sin(t * 2 + i) * 6 * u;
      drawFish(c, kit.dpr, bx, by, (26 + r() * 10) * u, BLUE, false, -1, 0, t * 9 + i);
    }
    c.globalAlpha = 1;
    // weed along the sand
    const fy = h - 150 * u;
    for (let i = 0; i < 9; i++) {
      const x = w * (0.04 + i * 0.12) + (i % 2) * 20 * u;
      weed(c, x, fy + 46 * u, (70 + (i % 3) * 30) * u, i % 3 === 1 ? PINK : GREEN, t, i);
    }

    // the prey: a yellow fish idling, then darting; a pink one further on, fleeing late
    const prey = (col: number, fx0: number, fy0: number, gulp: number, len: number, mouth: number, seed: number) => {
      if (t >= gulp) return;
      // it ends right at the orange fish's mouth as the jaws close
      const [ex, ey] = along(gulp);
      const p = E.inOut(seg(t, 0, gulp));
      const panic = seg(t, gulp - 0.6, gulp);
      const x = lerp(X(fx0), X(ex) + mouth * u, p) + Math.sin(t * 3 + seed) * 6 * u * (1 - p);
      const y = lerp(fy0 * h, ey * h, p) + Math.sin(t * (4 + panic * 14) + seed) * (6 + panic * 6) * u * (1 - p * p);
      drawFish(c, kit.dpr, x, y, len * u, col, false, 1, Math.sin(t * 5 + seed) * 0.08, t * (8 + panic * 20));
    };
    prey(YELLOW, 0.4, 0.5, GULP1, 66, 72, 1);
    prey(PINK, 0.6, 0.38, GULP2, 74, 86, 2);

    // the orange fish: it follows its path, opens wide before each gulp and grows after it
    const [fx, fy0] = along(t);
    const [nx, ny] = along(t + 0.03);
    const x = X(fx), y = fy0 * h + Math.sin(t * 2.4) * 5 * u;
    const vx = X(nx) - x, vy = ny * h - fy0 * h;
    const rot = Math.max(-0.45, Math.min(0.45, Math.atan2(vy, Math.max(1e-3, Math.abs(vx)))));
    const grow = (g: number) => 0.24 * E.outBack(seg(t, g, g + 0.35));
    const size = 150 * u * (1 + grow(GULP1) + grow(GULP2));
    const open = (t > GULP1 - 0.3 && t < GULP1 + 0.05) || (t > GULP2 - 0.3 && t < GULP2 + 0.05);
    drawFish(c, kit.dpr, x, y, size, ORANGE, open, 1, rot, t * 12);
    // a trail of bubbles
    for (let i = 0; i < 6; i++) {
      const age = (t * 1.5 + i / 6) % 1;
      const [bx, by] = along(t - age * 0.6);
      bubble(c, X(bx) - size * 0.5, by * h - age * 60 * u, (3 + 4 * (1 - age)) * u, 0.7 * (1 - age));
    }
    // the gulps: a puff of bubbles and a spray of sparkles at the mouth
    for (const g of [GULP1, GULP2]) {
      const s = t - g;
      if (s < 0 || s > 0.9) continue;
      const [gx, gy] = along(g);
      const mx = X(gx) + 76 * u, my = gy * h;
      const rr = introRng(Math.round(g * 10));
      for (let i = 0; i < 12; i++) {
        const a = rr() * Math.PI * 2, v = (60 + rr() * 140) * u, life = 0.5 + rr() * 0.4;
        if (s > life) continue;
        bubble(c, mx + Math.cos(a) * v * s, my + Math.sin(a) * v * s - 80 * u * s, (4 + rr() * 6) * u, 0.9 * (1 - s / life));
      }
      const ring = E.out(Math.min(1, s / 0.45));
      c.strokeStyle = g === GULP2 ? `rgba(255,215,94,${0.9 * (1 - ring)})` : `rgba(93,255,122,${0.8 * (1 - ring)})`;
      c.lineWidth = 5 * u;
      c.beginPath(); c.arc(mx - 40 * u, my, 50 * u + 90 * u * ring, 0, Math.PI * 2); c.stroke();
      if (g === GULP2) {
        c.fillStyle = '#ffe9a8';
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2, d = (60 + 120 * E.out(Math.min(1, s / 0.6))) * u, sz = 9 * u * (1 - s / 0.9);
          const px = mx - 40 * u + Math.cos(a) * d, py = my + Math.sin(a) * d;
          c.beginPath(); c.moveTo(px, py - sz); c.lineTo(px + sz * 0.35, py); c.lineTo(px, py + sz); c.lineTo(px - sz * 0.35, py); c.closePath(); c.fill();
        }
      }
    }
    // bubbles rising from the sand
    const rb = introRng(77);
    for (let i = 0; i < 14; i++) {
      const bx = rb() * w, speed = (40 + rb() * 60) * u, ph = rb() * h;
      const by = h - ((t * speed + ph) % h);
      bubble(c, bx + Math.sin(t * 2 + i) * 6 * u, by, (2 + rb() * 5) * u, 0.5);
    }
  },
});
