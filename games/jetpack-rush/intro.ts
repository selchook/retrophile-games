// Jetpack Rush's boot intro (src/core/intro-kit.ts `sceneIntro`): the lab corridor rushing past,
// navy wall panels, green monitors and hazard tape. The hero sprints along the floor, fires the
// jetpack, soars over a crackling zapper by a hair, sweeps up an arc of coins that pop one after
// the other and snatches a blue gem in a flash. Canvas 2D only.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const TAU = Math.PI * 2;
const INK = '#0b0d18';
const ZAP = '255,225,77';
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

const SPEED = 430;                     // design units per second
const LIFT = 1.05;                     // the jetpack fires
const ZAPPER = 1.95;                   // the zapper passes under the hero
const COINS = [2.15, 2.25, 2.35, 2.45, 2.55, 2.65, 2.75, 2.85];
const GEM = 3.05;

function orb(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const h = c.createRadialGradient(x, y, r * 0.3, x, y, r * 2.2);
  h.addColorStop(0, `rgba(${ZAP},0.5)`); h.addColorStop(1, `rgba(${ZAP},0)`);
  c.fillStyle = h; c.fillRect(x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);
  c.fillStyle = '#6b7398'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.fillStyle = '#9aa3c8'; c.beginPath(); c.arc(x - r * 0.08, y - r * 0.12, r * 0.77, 0, TAU); c.fill();
  c.fillStyle = '#30364f'; c.beginPath(); c.arc(x, y, r * 0.55, 0, TAU); c.fill();
  c.fillStyle = `rgb(${ZAP})`; c.beginPath(); c.arc(x, y, r * 0.36, 0, TAU); c.fill();
  c.lineWidth = Math.max(1, r * 0.1); c.strokeStyle = INK; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
}

/** A jagged bolt from (x1, y1) to (x2, y2), re-jagged each `seed`. */
function bolt(c: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, w: number, seed: number): void {
  const len = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
  const n = Math.max(4, Math.round(len / (w * 4)));
  const r = introRng(seed);
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = `rgba(${ZAP},0.18)`; c.lineWidth = w * 3.4; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const o = i === 0 || i === n ? 0 : (r() - 0.5) * w * 2.4;
    pts.push([x1 + (x2 - x1) * (i / n) + nx * o, y1 + (y2 - y1) * (i / n) + ny * o]);
  }
  for (const [lw, col] of [[w, `rgba(${ZAP},0.9)`], [w * 0.36, '#ffffff']] as const) {
    c.strokeStyle = col; c.lineWidth = lw;
    c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
  }
}

function sparkle(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string): void {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(x, y - s); c.quadraticCurveTo(x, y, x + s, y); c.quadraticCurveTo(x, y, x, y + s); c.quadraticCurveTo(x, y, x - s, y); c.quadraticCurveTo(x, y, x, y - s);
  c.fill();
}

/** One stretch of the lab wall (`len` design units wide, repeating), painted once per size. */
let wallCache: { key: string; cv: HTMLCanvasElement } | null = null;
const WALL = 320;
function wall(u: number, hgt: number): HTMLCanvasElement {
  const key = `${u.toFixed(3)}|${Math.round(hgt)}`;
  if (wallCache?.key === key) return wallCache.cv;
  const cv = document.createElement('canvas');
  const W = Math.max(1, Math.round(WALL * u)), H = Math.max(1, Math.round(hgt));
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#26305a'); g.addColorStop(1, '#1c2446');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // two panels with a lit edge, a seam between them
  for (const x of [0, W / 2]) {
    c.strokeStyle = 'rgba(120,140,210,0.25)'; c.lineWidth = 2 * u;
    c.strokeRect(x + 10 * u, 14 * u, W / 2 - 20 * u, H * 0.42);
    c.strokeRect(x + 10 * u, H * 0.5, W / 2 - 20 * u, H * 0.42);
  }
  c.fillStyle = '#121833'; c.fillRect(0, 0, 8 * u, H);
  c.fillStyle = 'rgba(150,170,230,0.25)'; c.fillRect(8 * u, 0, 2 * u, H);
  // a green monitor with code lines
  const mx = W * 0.6, my = H * 0.12, mw = 70 * u, mh = 46 * u;
  c.fillStyle = '#0a0e1a'; c.fillRect(mx - 4 * u, my - 4 * u, mw + 8 * u, mh + 8 * u);
  c.fillStyle = '#1d6a4a'; c.fillRect(mx, my, mw, mh);
  c.fillStyle = '#5dff9a';
  for (let i = 0; i < 4; i++) c.fillRect(mx + 8 * u, my + 8 * u + i * 9 * u, (20 + ((i * 37) % 36)) * u, 4 * u);
  // rivets
  c.fillStyle = 'rgba(200,210,255,0.35)';
  for (let y = 26 * u; y < H; y += 60 * u) { c.beginPath(); c.arc(20 * u, y, 2.5 * u, 0, TAU); c.fill(); c.beginPath(); c.arc(W / 2 + 20 * u, y, 2.5 * u, 0, TAU); c.fill(); }
  wallCache = { key, cv };
  return cv;
}

/** Hazard tape: yellow and black stripes across a strip, scrolled by `off`. */
function hazard(c: CanvasRenderingContext2D, x0: number, y: number, w: number, hh: number, off: number, u: number): void {
  c.save();
  c.beginPath(); c.rect(x0, y, w, hh); c.clip();
  c.fillStyle = '#ffc81f'; c.fillRect(x0, y, w, hh);
  c.fillStyle = '#141414';
  const step = 28 * u;
  for (let x = x0 - step * 2 - (off % (step * 2)); x < x0 + w + step; x += step * 2) {
    c.beginPath(); c.moveTo(x, y + hh); c.lineTo(x + step, y + hh); c.lineTo(x + step + hh, y); c.lineTo(x + hh, y); c.closePath(); c.fill();
  }
  c.restore();
}

/** The hero facing right with the pack on the back; `run` swings the legs, `fly` tucks them. */
function hero(c: CanvasRenderingContext2D, x: number, y: number, k: number, run: number, fly: number, t: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(fly * 0.12);
  c.lineJoin = 'round'; c.lineCap = 'round';
  // flames under the tanks
  if (fly > 0) {
    const fl = (0.75 + 0.25 * Math.sin(t * 60)) * Math.min(1, fly * 1.5);
    for (const dx of [-30, -20]) {
      const g = c.createLinearGradient(0, 8 * k, 0, (8 + 70 * fl) * k);
      g.addColorStop(0, '#fff7c0'); g.addColorStop(0.35, '#ffd23f'); g.addColorStop(0.7, '#ff7a1a'); g.addColorStop(1, 'rgba(255,59,26,0)');
      c.fillStyle = g;
      c.beginPath(); c.moveTo((dx - 6) * k, 8 * k); c.quadraticCurveTo((dx - 8) * k, (8 + 40 * fl) * k, dx * k, (8 + 70 * fl) * k); c.quadraticCurveTo((dx + 8) * k, (8 + 40 * fl) * k, (dx + 6) * k, 8 * k); c.closePath(); c.fill();
    }
  }
  c.strokeStyle = INK; c.lineWidth = 3 * k;
  // the pack
  for (const dx of [-38, -24]) {
    const tg = c.createLinearGradient(dx * k, 0, (dx + 13) * k, 0);
    tg.addColorStop(0, '#f2f4fa'); tg.addColorStop(1, '#8a90a6');
    c.fillStyle = tg;
    c.beginPath(); c.roundRect(dx * k, -50 * k, 13 * k, 56 * k, 6 * k); c.fill(); c.stroke();
    c.fillStyle = '#ec3013'; c.fillRect(dx * k + 1.5 * k, -38 * k, 10 * k, 8 * k);
  }
  // legs
  const sw = Math.sin(run) * 14 * (1 - fly);
  c.fillStyle = '#3a4a7a';
  for (const [i, s] of [[0, sw], [1, -sw]] as const) {
    c.save(); c.translate((i ? 4 : -6) * k, -6 * k); c.rotate((s / 20) + fly * (i ? 0.5 : 0.25));
    c.beginPath(); c.roundRect(-5 * k, 0, 10 * k, 30 * k, 5 * k); c.fill(); c.stroke();
    c.fillStyle = '#6a3a1a'; c.beginPath(); c.roundRect(-5 * k, 24 * k, 14 * k, 8 * k, 4 * k); c.fill(); c.stroke();
    c.fillStyle = '#3a4a7a';
    c.restore();
  }
  // body
  c.fillStyle = '#5a8ad8';
  c.beginPath(); c.roundRect(-14 * k, -46 * k, 28 * k, 44 * k, 10 * k); c.fill(); c.stroke();
  c.fillStyle = '#ffc81f'; c.fillRect(-13 * k, -24 * k, 26 * k, 5 * k);
  // arm forward
  c.fillStyle = '#f2c8a0';
  c.save(); c.translate(4 * k, -38 * k); c.rotate(-0.9 - fly * 0.6 + Math.sin(run) * 0.3 * (1 - fly));
  c.fillStyle = '#5a8ad8'; c.beginPath(); c.roundRect(-5 * k, 0, 10 * k, 22 * k, 5 * k); c.fill(); c.stroke();
  c.fillStyle = '#f2c8a0'; c.beginPath(); c.arc(0, 24 * k, 5.5 * k, 0, TAU); c.fill(); c.stroke();
  c.restore();
  // head
  c.fillStyle = '#f2c8a0';
  c.beginPath(); c.arc(2 * k, -64 * k, 17 * k, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = '#5a3418';
  c.beginPath(); c.arc(0, -68 * k, 17 * k, Math.PI * 1.05, Math.PI * 1.95); c.quadraticCurveTo(10 * k, -88 * k, -14 * k, -74 * k); c.closePath(); c.fill();
  c.fillStyle = INK;
  c.beginPath(); c.arc(11 * k, -64 * k, 2.4 * k, 0, TAU); c.fill();
  c.strokeStyle = INK; c.lineWidth = 2 * k;
  c.beginPath(); c.arc(10 * k, -57 * k, 4 * k, 0.2, Math.PI - 0.6); c.stroke();
  c.restore();
}

export const JETPACK_INTRO = sceneIntro({
  background: '#121833',
  dimColor: '5,6,13',
  scene(c, t, w, h, u) {
    const land = w > h;
    const top = land ? h * 0.08 : h * 0.2, floor = land ? h * 0.78 : h * 0.72;
    const scroll = SPEED * t * u;
    // the wall, scrolled at half the speed (depth)
    const wl = wall(u, floor - top);
    const ww = WALL * u, wo = (scroll * 0.5) % ww;
    for (let x = -wo; x < w; x += ww) c.drawImage(wl, x, top, ww, floor - top);
    // above and below the corridor (portrait): dark machinery with pipes
    c.fillStyle = '#0d1226';
    c.fillRect(0, 0, w, top); c.fillRect(0, floor, w, h - floor);
    const pipeOff = scroll % (200 * u);
    for (const [y0, sgn] of [[top, -1], [floor, 1]] as const) {
      if ((sgn < 0 && top < 40 * u) || (sgn > 0 && h - floor < 40 * u)) continue;
      for (let i = 0; i < 3; i++) {
        const y = y0 + sgn * (30 + i * 34) * u;
        c.fillStyle = ['#2a3358', '#3a4470', '#252c4c'][i]; c.fillRect(0, y - 9 * u, w, 18 * u);
        c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(0, y - 9 * u, w, 3 * u);
        c.fillStyle = '#4a5488';
        for (let x = -pipeOff + i * 60 * u; x < w; x += 200 * u) c.fillRect(x, y - 12 * u, 14 * u, 24 * u);
      }
    }
    // ceiling and floor strips with hazard tape
    c.fillStyle = '#2f3866'; c.fillRect(0, top - 6 * u, w, 22 * u);
    hazard(c, 0, top + 16 * u, w, 10 * u, scroll, u);
    c.fillStyle = '#2f3866'; c.fillRect(0, floor - 14 * u, w, 24 * u);
    hazard(c, 0, floor - 26 * u, w, 12 * u, scroll, u);

    const k = (land ? 1.6 : 1.5) * u;
    const hx = w * (land ? 0.3 : 0.28);
    const ground = floor - 26 * u - 32 * k;          // the hero's feet line
    const high = top + (floor - top) * 0.36;
    const heroY = (tt: number) => {
      const up = E.out(seg(tt, LIFT, LIFT + 0.8));
      return lerp(ground, high, up) + Math.sin(tt * 4) * 10 * u * up;
    };
    const sx = (T: number) => hx + (T - t) * SPEED * u;  // where a thing the hero meets at T is now

    // the zapper: two orbs and the bolt between them, from the floor to the middle
    const zx = sx(ZAPPER);
    if (zx > -80 * u && zx < w + 80 * u) {
      const zy1 = floor - 70 * u, zy2 = top + (floor - top) * 0.5;
      const near = 1 - Math.min(1, Math.abs(t - ZAPPER) / 0.15);
      bolt(c, zx - 40 * u, zy1, zx + 40 * u, zy2, (7 + near * 4) * u, Math.floor(t * 20));
      orb(c, zx - 40 * u, zy1, 16 * u); orb(c, zx + 40 * u, zy2, 16 * u);
      // the near miss: sparks off the top orb
      if (near > 0) for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.5;
        sparkle(c, zx + 40 * u + Math.cos(a) * 40 * u * (1 - near), zy2 + Math.sin(a) * 40 * u * (1 - near), 8 * u * near, '#fff7c0');
      }
    }
    // coins along the hero's line, popping as they're taken
    for (const [i, T] of COINS.entries()) {
      const x = sx(T), y = heroY(T) - 40 * k + Math.sin(i * 0.8) * 30 * u;
      if (t < T) {
        if (x > w + 30 * u) continue;
        const sq = Math.abs(Math.cos(t * 5 + i * 0.6));
        c.save(); c.translate(x, y); c.scale(Math.max(0.2, sq), 1);
        c.fillStyle = '#b8860b'; c.beginPath(); c.arc(0, 0, 20 * u, 0, TAU); c.fill();
        c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(0, 0, 15.5 * u, 0, TAU); c.fill();
        c.fillStyle = '#fff3a0'; c.beginPath(); c.arc(-5 * u, -5 * u, 5 * u, 0, TAU); c.fill();
        c.restore();
      } else {
        const q = seg(t, T, T + 0.35);
        if (q < 1) {
          const px = hx + 20 * k, py = heroY(T) - 40 * k + Math.sin(i * 0.8) * 30 * u - q * 40 * u;
          c.strokeStyle = `rgba(255,210,63,${1 - q})`; c.lineWidth = 4 * u * (1 - q);
          c.beginPath(); c.arc(px, py, (14 + 26 * q) * u, 0, TAU); c.stroke();
          sparkle(c, px, py, 14 * u * (1 - q), '#fff7c0');
        }
      }
    }
    // the gem
    const gx = sx(GEM), gy = heroY(GEM) - 40 * k;
    if (t < GEM) {
      if (gx < w + 40 * u) {
        const p = 1 + 0.1 * Math.sin(t * 10);
        c.save(); c.translate(gx, gy); c.scale(p, p);
        c.fillStyle = 'rgba(80,200,255,0.25)'; c.beginPath(); c.arc(0, 0, 34 * u, 0, TAU); c.fill();
        c.fillStyle = '#3ea6ff'; c.strokeStyle = INK; c.lineWidth = 2.5 * u;
        c.beginPath(); c.moveTo(-20 * u, -6 * u); c.lineTo(-10 * u, -16 * u); c.lineTo(10 * u, -16 * u); c.lineTo(20 * u, -6 * u); c.lineTo(0, 18 * u); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#bff0ff'; c.beginPath(); c.moveTo(-10 * u, -16 * u); c.lineTo(0, -6 * u); c.lineTo(-20 * u, -6 * u); c.closePath(); c.fill();
        c.restore();
      }
    } else {
      const q = seg(t, GEM, GEM + 0.5);
      if (q < 1) {
        const px = hx + 20 * k, py = heroY(GEM) - 40 * k;
        const g = c.createRadialGradient(px, py, 0, px, py, 120 * u * E.out(q));
        g.addColorStop(0, `rgba(220,245,255,${1 - q})`); g.addColorStop(1, 'rgba(62,166,255,0)');
        c.fillStyle = g; c.beginPath(); c.arc(px, py, 120 * u * E.out(q) + 1, 0, TAU); c.fill();
        for (let i = 0; i < 6; i++) {
          const a = i * TAU / 6;
          sparkle(c, px + Math.cos(a) * 80 * u * E.out(q), py + Math.sin(a) * 80 * u * E.out(q), 12 * u * (1 - q), '#bff0ff');
        }
      }
    }
    // the exhaust trail: puffs left behind
    if (t > LIFT) {
      const r = introRng(11);
      for (let i = 0; i < 14; i++) {
        const age = ((t - LIFT) * 6 + i / 14) % 1;
        const T = t - age * 0.6;
        if (T < LIFT) continue;
        const px = hx - 30 * k - (t - T) * SPEED * u, py = heroY(T) + 60 * k * Math.min(1, (T - LIFT) * 3) * 0.3 + 10 * k;
        c.fillStyle = `rgba(${r() < 0.5 ? '255,180,80' : '200,200,220'},${0.5 * (1 - age)})`;
        c.beginPath(); c.arc(px, py, (6 + 14 * age) * u, 0, TAU); c.fill();
      }
    }
    // the take-off dust
    const d = seg(t, LIFT, LIFT + 0.5);
    if (d > 0 && d < 1) {
      for (const s of [-1, 1]) {
        c.fillStyle = `rgba(220,220,240,${0.6 * (1 - d)})`;
        c.beginPath(); c.arc(hx - 25 * k + s * 50 * u * d - d * 60 * u, floor - 30 * u, (12 + 20 * d) * u, 0, TAU); c.fill();
      }
    }
    const fly = seg(t, LIFT - 0.05, LIFT + 0.25);
    hero(c, hx, heroY(t), k, t * 16, fly, t);
  },
});
