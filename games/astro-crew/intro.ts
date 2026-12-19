// Astro Crew's boot intro (src/core/intro-kit.ts `sceneIntro`): a violet starry sky over a curved
// orange planet with purple crystals. A landing pod drops in on its flame, the cat astronaut hops
// out, blasts a wobbling alien nest with cyan bolts while two little green aliens scurry off, and
// the nest bursts into crystals that fly to the hero, who jumps for joy. Canvas 2D only.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const TAU = Math.PI * 2;

const LAND = 1.5;                         // the pod touches down
const OUT = 1.75;                         // the astronaut hops out
const SHOTS = [2.0, 2.15, 2.3, 2.45];     // the bolts leave the blaster
const BOOM = 2.7;                         // the nest bursts

function sparkle(c: CanvasRenderingContext2D, x: number, y: number, s: number, col = '#ffffff'): void {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(x, y - s); c.quadraticCurveTo(x, y, x + s, y); c.quadraticCurveTo(x, y, x, y + s); c.quadraticCurveTo(x, y, x - s, y); c.quadraticCurveTo(x, y, x, y - s);
  c.fill();
}

/** A ringed planet, the theme's corner piece. */
function ringedPlanet(c: CanvasRenderingContext2D, x: number, y: number, r: number, body: string, dark: string, ring: string): void {
  c.save();
  c.translate(x, y); c.rotate(-0.35);
  c.strokeStyle = ring; c.lineWidth = r * 0.16;
  c.beginPath(); c.ellipse(0, 0, r * 1.75, r * 0.5, 0, Math.PI, TAU); c.stroke();
  const g = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  g.addColorStop(0, '#ffe0b0'); g.addColorStop(0.65, body); g.addColorStop(1, dark);
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
  c.strokeStyle = '#170c3a'; c.lineWidth = Math.max(1.5, r * 0.06); c.stroke();
  c.strokeStyle = ring; c.lineWidth = r * 0.16;
  c.beginPath(); c.ellipse(0, 0, r * 1.75, r * 0.5, 0, 0, Math.PI); c.stroke();
  c.restore();
}

/** The sky (gradient, nebula, a ringed planet), painted once per size. */
let skyCache: { key: string; cv: HTMLCanvasElement } | null = null;
function sky(w: number, h: number, u: number): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(h)}`;
  if (skyCache?.key === key) return skyCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#080420'); g.addColorStop(0.55, '#24135e'); g.addColorStop(1, '#4a2a8a');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const neb = c.createRadialGradient(w * 0.75, h * 0.25, 10, w * 0.75, h * 0.25, Math.max(w, h) * 0.5);
  neb.addColorStop(0, 'rgba(255,110,210,0.28)'); neb.addColorStop(1, 'rgba(255,110,210,0)');
  c.fillStyle = neb; c.fillRect(0, 0, w, h);
  const neb2 = c.createRadialGradient(w * 0.15, h * 0.35, 10, w * 0.15, h * 0.35, Math.max(w, h) * 0.4);
  neb2.addColorStop(0, 'rgba(90,232,255,0.16)'); neb2.addColorStop(1, 'rgba(90,232,255,0)');
  c.fillStyle = neb2; c.fillRect(0, 0, w, h);
  const r = introRng(41);
  for (let i = 0; i < (w * h) / 1400; i++) {
    c.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.5})`;
    const s = r() < 0.9 ? 1.2 : 2.2;
    c.fillRect(r() * w, r() * h * 0.8, s, s);
  }
  const land = w > h;
  ringedPlanet(c, land ? w * 0.84 : w * 0.78, land ? h * 0.2 : h * 0.14, 54 * u, '#ff9a3a', '#a2401a', '#c58aff');
  c.fillStyle = '#d6ccff';
  c.beginPath(); c.arc(land ? w * 0.13 : w * 0.2, land ? h * 0.16 : h * 0.1, 16 * u, 0, TAU); c.fill();
  c.fillStyle = 'rgba(120,100,200,0.6)';
  c.beginPath(); c.arc((land ? w * 0.13 : w * 0.2) + 4 * u, (land ? h * 0.16 : h * 0.1) - 3 * u, 4 * u, 0, TAU); c.fill();
  skyCache = { key, cv };
  return cv;
}

/** The planet's curved low-poly surface (top at `gy`), with crystals and rocks, painted once per size. */
let groundCache: { key: string; cv: HTMLCanvasElement } | null = null;
function ground(w: number, h: number, u: number, gy: number): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(h)}`;
  if (groundCache?.key === key) return groundCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
  const c = cv.getContext('2d')!;
  const R = Math.max(w * 1.6, 1500 * u), cx = w / 2, cy = gy + R;
  c.save();
  c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.clip();
  const g = c.createLinearGradient(0, gy, 0, h);
  g.addColorStop(0, '#ffa64a'); g.addColorStop(0.4, '#e8742e'); g.addColorStop(1, '#8a3418');
  c.fillStyle = g; c.fillRect(0, gy - 40 * u, w, h);
  // low-poly facets
  const r = introRng(9);
  const cell = 90 * u;
  for (let y = gy - 20 * u; y < h; y += cell * 0.55) {
    for (let x = -cell; x < w + cell; x += cell) {
      const ox = x + (r() - 0.5) * cell * 0.6, oy = y + (r() - 0.5) * cell * 0.3;
      c.fillStyle = r() < 0.5 ? `rgba(255,220,150,${0.06 + r() * 0.1})` : `rgba(90,20,10,${0.06 + r() * 0.12})`;
      c.beginPath(); c.moveTo(ox, oy); c.lineTo(ox + cell * (0.6 + r() * 0.5), oy + cell * (r() - 0.3) * 0.4); c.lineTo(ox + cell * (0.2 + r() * 0.5), oy + cell * 0.5); c.closePath(); c.fill();
    }
  }
  c.restore();
  // the rim light along the horizon
  c.strokeStyle = 'rgba(255,220,160,0.75)'; c.lineWidth = 3 * u;
  c.beginPath(); c.arc(cx, cy, R, Math.PI * 1.2, Math.PI * 1.8); c.stroke();
  // purple crystal spikes and rocks along the surface
  const surf = (x: number) => cy - Math.sqrt(Math.max(0, R * R - (x - cx) * (x - cx)));
  const spots = w > h ? [0.06, 0.2, 0.62, 0.95] : [0.05, 0.93];
  for (const [i, f] of spots.entries()) {
    const x = w * f, y = surf(x) + 12 * u;
    const k = (0.8 + (i % 2) * 0.5) * u;
    c.fillStyle = '#7a3ae0';
    c.beginPath(); c.moveTo(x - 10 * k, y); c.lineTo(x - 2 * k, y - 70 * k); c.lineTo(x + 8 * k, y); c.closePath(); c.fill();
    c.fillStyle = '#b07aff';
    c.beginPath(); c.moveTo(x - 2 * k, y - 70 * k); c.lineTo(x + 8 * k, y); c.lineTo(x + 1 * k, y); c.closePath(); c.fill();
    c.fillStyle = '#6a2ec8';
    c.beginPath(); c.moveTo(x + 6 * k, y); c.lineTo(x + 20 * k, y - 40 * k); c.lineTo(x + 26 * k, y); c.closePath(); c.fill();
  }
  // craters across the near ground
  const cr = introRng(77);
  for (let i = 0; i < (w > h ? 5 : 9); i++) {
    const x = w * (0.08 + cr() * 0.84), y = gy + 70 * u + cr() * Math.max(40 * u, h - gy - 250 * u);
    const s = (18 + cr() * 26) * u * (0.6 + (y - gy) / (h - gy));
    c.fillStyle = 'rgba(110,40,15,0.45)';
    c.beginPath(); c.ellipse(x, y, s * 1.8, s * 0.6, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,200,140,0.3)';
    c.beginPath(); c.ellipse(x, y + s * 0.2, s * 1.6, s * 0.4, 0, 0, Math.PI); c.fill();
  }
  for (const f of w > h ? [0.33, 0.78] : [0.3, 0.72]) {
    const x = w * f, y = surf(x) + 30 * u;
    c.fillStyle = '#8a4a2a';
    c.beginPath(); c.ellipse(x, y, 34 * u, 16 * u, 0, Math.PI, TAU); c.fill();
    c.fillStyle = '#b06a3a';
    c.beginPath(); c.ellipse(x - 6 * u, y - 4 * u, 20 * u, 9 * u, 0, Math.PI, TAU); c.fill();
  }
  groundCache = { key, cv };
  return cv;
}

/** The landing pod: a white capsule with a cyan window and red fins, `k` its scale, `open` 0..1 its hatch. */
function pod(c: CanvasRenderingContext2D, x: number, y: number, k: number, open: number): void {
  c.save();
  c.translate(x, y);
  c.lineJoin = 'round';
  c.strokeStyle = '#170c3a'; c.lineWidth = 3 * k;
  // legs
  c.beginPath(); c.moveTo(-22 * k, 20 * k); c.lineTo(-34 * k, 44 * k); c.moveTo(22 * k, 20 * k); c.lineTo(34 * k, 44 * k); c.stroke();
  // fins
  c.fillStyle = '#e8483a';
  for (const s of [-1, 1]) {
    c.beginPath(); c.moveTo(s * 24 * k, 0); c.lineTo(s * 44 * k, 34 * k); c.lineTo(s * 22 * k, 30 * k); c.closePath(); c.fill(); c.stroke();
  }
  // body
  const g = c.createLinearGradient(-30 * k, 0, 30 * k, 0);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#d8d4f0'); g.addColorStop(1, '#8a84b0');
  c.fillStyle = g;
  c.beginPath(); c.moveTo(0, -62 * k); c.bezierCurveTo(34 * k, -40 * k, 32 * k, 10 * k, 26 * k, 34 * k); c.lineTo(-26 * k, 34 * k); c.bezierCurveTo(-32 * k, 10 * k, -34 * k, -40 * k, 0, -62 * k); c.closePath(); c.fill(); c.stroke();
  // the window (a hatch that swings open)
  c.fillStyle = open > 0.5 ? '#1a1040' : '#5ae8ff';
  c.beginPath(); c.arc(0, -10 * k, 13 * k, 0, TAU); c.fill(); c.stroke();
  if (open < 1) {
    c.save();
    c.translate(-13 * k, -10 * k); c.scale(1 - open, 1);
    c.fillStyle = '#5ae8ff'; c.beginPath(); c.arc(13 * k, 0, 13 * k, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.arc(9 * k, -4 * k, 4 * k, 0, TAU); c.fill();
    c.restore();
  }
  c.fillStyle = '#ffd84a';
  c.beginPath(); c.arc(0, -46 * k, 4 * k, 0, TAU); c.fill();
  c.restore();
}

/** The cat astronaut facing right: a white suit, a glass helmet, a blaster; `cheer` lifts the arms. */
function astronaut(c: CanvasRenderingContext2D, x: number, y: number, k: number, step: number, cheer: number, recoil: number): void {
  c.save();
  c.translate(x, y);
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.strokeStyle = '#170c3a'; c.lineWidth = 3 * k;
  // shadow
  c.fillStyle = 'rgba(60,10,0,0.3)';
  c.beginPath(); c.ellipse(0, 2 * k, 26 * k, 6 * k, 0, 0, TAU); c.fill();
  // legs
  c.fillStyle = '#e8e4ff';
  const sw = Math.sin(step) * 6 * k;
  c.beginPath(); c.roundRect(-14 * k + sw, -22 * k, 11 * k, 22 * k, 5 * k); c.fill(); c.stroke();
  c.beginPath(); c.roundRect(3 * k - sw, -22 * k, 11 * k, 22 * k, 5 * k); c.fill(); c.stroke();
  // backpack
  c.fillStyle = '#ff8a2a';
  c.beginPath(); c.roundRect(-28 * k, -54 * k, 14 * k, 28 * k, 5 * k); c.fill(); c.stroke();
  // body
  const g = c.createLinearGradient(0, -58 * k, 0, -18 * k);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#c8c2ee');
  c.fillStyle = g;
  c.beginPath(); c.roundRect(-18 * k, -58 * k, 36 * k, 40 * k, 14 * k); c.fill(); c.stroke();
  c.fillStyle = '#5ae8ff';
  c.beginPath(); c.roundRect(-6 * k, -46 * k, 12 * k, 8 * k, 3 * k); c.fill();
  // arms: the blaster forward, or both up in a cheer
  if (cheer > 0) {
    for (const s of [-1, 1]) {
      c.fillStyle = '#e8e4ff';
      c.save(); c.translate(s * 14 * k, -52 * k); c.rotate(s * lerp(0.9, 2.5, cheer));
      c.beginPath(); c.roundRect(-5 * k, 0, 10 * k, 24 * k, 5 * k); c.fill(); c.stroke();
      c.restore();
    }
  } else {
    c.save(); c.translate(6 * k - recoil * 4 * k, -44 * k);
    c.fillStyle = '#e8e4ff';
    c.beginPath(); c.roundRect(0, -5 * k, 20 * k, 10 * k, 5 * k); c.fill(); c.stroke();
    c.fillStyle = '#4a4a6a';
    c.beginPath(); c.roundRect(14 * k, -9 * k, 24 * k, 10 * k, 3 * k); c.fill(); c.stroke();
    c.fillStyle = '#5ae8ff';
    c.beginPath(); c.arc(38 * k, -4 * k, 3.5 * k, 0, TAU); c.fill();
    c.restore();
  }
  // the cat's head in the helmet
  c.save(); c.translate(2 * k, -80 * k);
  c.fillStyle = '#ff9a4a';
  c.beginPath(); c.moveTo(-15 * k, -6 * k); c.lineTo(-12 * k, -22 * k); c.lineTo(-3 * k, -12 * k); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(15 * k, -6 * k); c.lineTo(12 * k, -22 * k); c.lineTo(3 * k, -12 * k); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.ellipse(0, 0, 17 * k, 15 * k, 0, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = '#fff2e0';
  c.beginPath(); c.ellipse(3 * k, 6 * k, 9 * k, 6 * k, 0, 0, TAU); c.fill();
  c.fillStyle = '#170c3a';
  const blink = cheer > 0 ? 0.25 : 1;
  c.beginPath(); c.ellipse(-3 * k, -2 * k, 2.6 * k, 3.6 * k * blink, 0, 0, TAU); c.fill();
  c.beginPath(); c.ellipse(9 * k, -2 * k, 2.6 * k, 3.6 * k * blink, 0, 0, TAU); c.fill();
  c.fillStyle = '#ff6a8a';
  c.beginPath(); c.arc(4 * k, 3 * k, 2 * k, 0, TAU); c.fill();
  // glass
  c.fillStyle = 'rgba(160,230,255,0.22)';
  c.strokeStyle = '#e8e4ff'; c.lineWidth = 3.5 * k;
  c.beginPath(); c.arc(0, -2 * k, 27 * k, 0, TAU); c.fill(); c.stroke();
  c.strokeStyle = '#170c3a'; c.lineWidth = 2 * k;
  c.beginPath(); c.arc(0, -2 * k, 29 * k, 0, TAU); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.6)';
  c.beginPath(); c.ellipse(-12 * k, -14 * k, 7 * k, 3.5 * k, -0.7, 0, TAU); c.fill();
  c.restore();
  c.restore();
}

/** The alien nest: a lumpy purple dome with glowing green pores, `wob` its squash. */
function nest(c: CanvasRenderingContext2D, x: number, y: number, k: number, wob: number, t: number): void {
  c.save();
  c.translate(x, y);
  c.scale(1 + wob * 0.12, 1 - wob * 0.1);
  c.strokeStyle = '#170c3a'; c.lineWidth = 3.5 * k; c.lineJoin = 'round';
  const g = c.createRadialGradient(-14 * k, -50 * k, 6 * k, 0, -30 * k, 70 * k);
  g.addColorStop(0, '#c77aff'); g.addColorStop(0.6, '#7a3ae0'); g.addColorStop(1, '#3a1680');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-58 * k, 0);
  c.bezierCurveTo(-66 * k, -40 * k, -36 * k, -92 * k, 0, -86 * k);
  c.bezierCurveTo(40 * k, -92 * k, 68 * k, -40 * k, 58 * k, 0);
  c.closePath(); c.fill(); c.stroke();
  const glow = 0.6 + 0.4 * Math.sin(t * 5);
  for (const [px, py, r] of [[-26, -40, 9], [8, -62, 7], [28, -28, 10], [-6, -20, 6], [-34, -14, 5]] as const) {
    c.fillStyle = `rgba(120,255,120,${0.35 * glow})`;
    c.beginPath(); c.arc(px * k, py * k, r * 1.6 * k, 0, TAU); c.fill();
    c.fillStyle = '#9dff6a';
    c.beginPath(); c.arc(px * k, py * k, r * k, 0, TAU); c.fill();
  }
  c.restore();
}

/** A little round green alien with big eyes, hopping. */
function alien(c: CanvasRenderingContext2D, x: number, y: number, k: number, dir: number): void {
  c.save();
  c.translate(x, y); c.scale(dir, 1);
  c.strokeStyle = '#170c3a'; c.lineWidth = 2.5 * k;
  c.fillStyle = '#4fc24a';
  c.beginPath(); c.moveTo(-4 * k, -30 * k); c.lineTo(-8 * k, -44 * k); c.stroke();
  c.beginPath(); c.arc(-8 * k, -46 * k, 3.5 * k, 0, TAU); c.fill(); c.stroke();
  c.beginPath(); c.ellipse(0, -16 * k, 18 * k, 17 * k, 0, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = '#ffffff';
  c.beginPath(); c.arc(6 * k, -20 * k, 7 * k, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = '#170c3a';
  c.beginPath(); c.arc(8 * k, -20 * k, 3 * k, 0, TAU); c.fill();
  c.restore();
}

export const ASTRO_INTRO = sceneIntro({
  background: '#080420',
  dimColor: '8,4,24',
  scene(c, t, w, h, u) {
    const land = w > h, cx = w / 2;
    c.drawImage(sky(w, h, u), 0, 0, w, h);
    // twinkles
    const tw = introRng(7);
    for (let i = 0; i < 14; i++) {
      const x = tw() * w, y = tw() * h * 0.55, ph = tw() * TAU;
      const a = 0.5 + 0.5 * Math.sin(t * 3 + ph);
      sparkle(c, x, y, (3 + tw() * 4) * u * a, 'rgba(255,255,255,0.9)');
    }
    const gy = land ? h * 0.64 : h * 0.58;
    c.drawImage(ground(w, h, u, gy), 0, 0, w, h);
    const k = land ? 1.45 * u : 1.7 * u;
    const spread = land ? 1 : 0.5;
    const R = Math.max(w * 1.6, 1500 * u);
    const surf = (x: number) => gy + R - Math.sqrt(Math.max(0, R * R - (x - cx) * (x - cx))) + 26 * u;

    // the nest and its two aliens
    const nx = cx + 330 * u * spread, ny = surf(nx);
    const hits = SHOTS.filter((s) => t > s + 0.16).length;
    const lastHit = SHOTS.map((s) => s + 0.16).filter((s) => t > s).pop() ?? -9;
    const wob = Math.max(0, 1 - (t - lastHit) / 0.2) * (0.6 + hits * 0.15);
    for (const [i, side] of [[0, -1], [1, 1]] as const) {
      const flee = seg(t, 2.05 + i * 0.1, 2.9);
      const ax = side < 0 ? lerp(nx - 90 * k, nx + 460 * u, E.inOut(flee)) : lerp(nx + 80 * k, nx + 520 * u, E.inOut(flee));
      const hop = Math.abs(Math.sin(t * (flee > 0 ? 12 : 5) + i * 1.3)) * (flee > 0 ? 22 : 10) * k;
      if (ax < w + 40 * u) alien(c, ax, surf(ax) - hop, k * 0.9, flee > 0 ? 1 : side < 0 ? 1 : -1);
    }
    if (t < BOOM) nest(c, nx, ny, k, wob, t);
    else {
      // the burst: a flash, shards, then crystals arcing to the hero
      const s = t - BOOM;
      const fl = 1 - seg(t, BOOM, BOOM + 0.3);
      if (fl > 0) {
        const fr = 130 * k * (1.3 - fl);
        const fg = c.createRadialGradient(nx, ny - 40 * k, 0, nx, ny - 40 * k, fr);
        fg.addColorStop(0, `rgba(255,255,255,${fl})`); fg.addColorStop(0.4, `rgba(220,170,255,${0.7 * fl})`); fg.addColorStop(1, 'rgba(160,90,255,0)');
        c.fillStyle = fg;
        c.beginPath(); c.arc(nx, ny - 40 * k, fr, 0, TAU); c.fill();
        c.strokeStyle = `rgba(157,255,106,${fl})`; c.lineWidth = 6 * k * fl;
        c.beginPath(); c.arc(nx, ny - 40 * k, fr * 0.9, 0, TAU); c.stroke();
        sparkle(c, nx, ny - 40 * k, 60 * k * fl, '#ffffff');
      }
      const r = introRng(23);
      for (let i = 0; i < 18; i++) {
        const a = -Math.PI * (0.1 + r() * 0.8), v = (160 + r() * 280) * u;
        const life = 0.6 + r() * 0.5;
        if (s > life) continue;
        const px = nx + Math.cos(a) * v * s, py = ny - 40 * k + Math.sin(a) * v * s + 500 * u * s * s;
        c.fillStyle = i % 3 ? '#9a5aff' : '#9dff6a';
        c.save(); c.translate(px, py); c.rotate(s * 8 + i);
        const q = 10 * k * (1 - s / life);
        c.fillRect(-q / 2, -q / 2, q, q);
        c.restore();
      }
      // a smoking ring where the nest stood
      c.fillStyle = 'rgba(40,10,60,0.45)';
      c.beginPath(); c.ellipse(nx, ny, 60 * k, 12 * k, 0, 0, TAU); c.fill();
    }

    // the pod drops in on its flame, then rests
    const px = cx - 300 * u * spread;
    const drop = E.out(seg(t, 0.7, LAND));
    const podY = lerp(-120 * u, surf(px) - 44 * k, drop);
    const bounce = t > LAND ? Math.sin(seg(t, LAND, LAND + 0.3) * Math.PI) * 8 * k : 0;
    if (t < LAND + 0.15) {
      const flick = 1 + 0.3 * Math.sin(t * 50);
      const fg = c.createLinearGradient(0, podY + 34 * k, 0, podY + 110 * k * flick);
      fg.addColorStop(0, '#fff2a0'); fg.addColorStop(0.4, '#ff8a2a'); fg.addColorStop(1, 'rgba(255,80,40,0)');
      c.fillStyle = fg;
      c.beginPath(); c.moveTo(px - 16 * k, podY + 34 * k); c.lineTo(px, podY + 110 * k * flick); c.lineTo(px + 16 * k, podY + 34 * k); c.closePath(); c.fill();
    }
    // the dust of the landing
    const dust = seg(t, LAND, LAND + 0.8);
    if (dust > 0 && dust < 1) {
      for (let i = 0; i < 10; i++) {
        const d = (i - 4.5) / 4.5;
        c.fillStyle = `rgba(255,200,150,${0.6 * (1 - dust)})`;
        c.beginPath(); c.arc(px + d * 110 * k * E.out(dust), surf(px) - 6 * k - Math.abs(d) * 10 * k * dust, (10 + 14 * dust) * k, 0, TAU); c.fill();
      }
    }
    pod(c, px, podY + bounce, k, seg(t, OUT - 0.15, OUT));

    // the astronaut hops out, plants its feet, blasts, then cheers
    if (t > OUT) {
      const hop = seg(t, OUT, OUT + 0.3);
      const ax = lerp(px, px + 80 * k, E.out(hop));
      const cheer = E.outBack(seg(t, BOOM + 0.45, BOOM + 0.7));
      const jump = cheer > 0 ? Math.abs(Math.sin((t - BOOM - 0.45) * 7)) * 24 * k : 0;
      const ay = surf(ax) - Math.sin(hop * Math.PI) * 50 * k - jump + 6 * k;
      const lastShot = SHOTS.filter((s) => t > s).pop() ?? -9;
      const recoil = Math.max(0, 1 - (t - lastShot) / 0.1);
      astronaut(c, ax, ay, k, hop < 1 ? hop * 10 : t > BOOM + 0.45 ? 0 : t * 4, cheer, recoil);
      // the bolts
      for (const s0 of SHOTS) {
        const s = seg(t, s0, s0 + 0.16);
        if (s <= 0 || s >= 1) continue;
        const sx = ax + 44 * k, sy = ay - 48 * k;
        const bx = lerp(sx, nx - 30 * k, s), by = lerp(sy, ny - 44 * k, s);
        c.strokeStyle = 'rgba(90,232,255,0.45)'; c.lineWidth = 12 * k; c.lineCap = 'round';
        c.beginPath(); c.moveTo(bx - 40 * k, by - (by - sy) * 0.1); c.lineTo(bx, by); c.stroke();
        c.strokeStyle = '#e8fdff'; c.lineWidth = 5 * k;
        c.beginPath(); c.moveTo(bx - 30 * k, by - (by - sy) * 0.08); c.lineTo(bx, by); c.stroke();
      }
      // the muzzle flash and the hit sparks
      for (const s0 of SHOTS) {
        const m = 1 - seg(t, s0, s0 + 0.08);
        if (m > 0 && m < 1) sparkle(c, ax + 46 * k, ay - 48 * k, 14 * k * m, '#bff6ff');
        const hs = seg(t, s0 + 0.16, s0 + 0.36);
        if (hs > 0 && hs < 1) sparkle(c, nx - 30 * k, ny - 44 * k, 26 * k * (1 - hs), '#ffffff');
      }
      // crystals from the burst fly to the hero and wink out with a sparkle
      if (t > BOOM) {
        for (let i = 0; i < 5; i++) {
          const g = seg(t, BOOM + 0.05 + i * 0.07, BOOM + 0.65 + i * 0.07);
          if (g <= 0) continue;
          if (g >= 1) {
            const pf = seg(t, BOOM + 0.65 + i * 0.07, BOOM + 0.9 + i * 0.07);
            if (pf < 1) sparkle(c, ax, ay - 50 * k, 18 * k * (1 - pf), '#9df6ff');
            continue;
          }
          const gx = lerp(nx, ax, E.inOut(g)), gy2 = lerp(ny - 50 * k, ay - 50 * k, g) - Math.sin(g * Math.PI) * (120 + i * 20) * u;
          c.save(); c.translate(gx, gy2); c.rotate(t * 5 + i);
          c.fillStyle = '#5ae8ff'; c.strokeStyle = '#170c3a'; c.lineWidth = 2 * k;
          c.beginPath(); c.moveTo(0, -10 * k); c.lineTo(7 * k, 0); c.lineTo(0, 10 * k); c.lineTo(-7 * k, 0); c.closePath(); c.fill(); c.stroke();
          c.restore();
        }
      }
    }
  },
});
