// Paradox Isles' boot intro (src/core/intro-kit.ts `sceneIntro`): two floating islands of meadow
// and sand cubes in a dawn sky, a gap between them. The hero waits on the left island; a blue
// switch is tapped, a pillar rises from the clouds and locks into the gap with a glow, and the
// hero walks across, picks up a gem and reaches the glowing pad, which flares. Canvas 2D only.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const TAU = Math.PI * 2;
const INK = '#26365e';
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

const TAP = 1.3;                 // the switch is tapped
const RISE = [1.4, 2.05] as const;   // the pillar rises and locks
const WALK = [2.2, 3.05] as const;   // the hero walks from x = 0 to x = 6
const GEM_X = 4;
const PAD_X = 6;

interface Look { top: string; left: string; right: string; edge: string; cap?: string }
const MEADOW: Look = { top: '#7fd36a', left: '#b97a46', right: '#8f5a32', edge: '#4a2c18', cap: '#a6ec8a' };
const DUNES: Look = { top: '#f6e2b0', left: '#e0a866', right: '#bf8446', edge: '#6a3e1c', cap: '#fff3d0' };
const STONE: Look = { top: '#c9d8ee', left: '#8fa6c8', right: '#6a82a8', edge: '#2e4460', cap: '#e8f0ff' };

/** A cube with its top face's centre at (x, y), half width s. */
function cube(c: CanvasRenderingContext2D, x: number, y: number, s: number, look: Look): void {
  const hh = s * 0.577, vh = s * 1.155;
  const face = (pts: number[][], fill: string) => {
    c.beginPath();
    pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
    c.closePath(); c.fillStyle = fill; c.fill();
  };
  face([[x - s, y], [x, y + hh], [x, y + hh + vh], [x - s, y + vh]], look.left);
  face([[x + s, y], [x, y + hh], [x, y + hh + vh], [x + s, y + vh]], look.right);
  face([[x, y - hh], [x + s, y], [x, y + hh], [x - s, y]], look.top);
  c.fillStyle = look.cap ?? look.top;
  c.beginPath(); c.moveTo(x, y - hh); c.lineTo(x - s * 0.5, y - hh * 0.5); c.lineTo(x, y); c.lineTo(x + s * 0.5, y - hh * 0.5); c.closePath(); c.fill();
  c.lineJoin = 'round';
  c.lineWidth = Math.max(1, s * 0.045); c.strokeStyle = look.edge;
  c.beginPath();
  c.moveTo(x, y - hh); c.lineTo(x + s, y); c.lineTo(x + s, y + vh); c.lineTo(x, y + hh + vh); c.lineTo(x - s, y + vh); c.lineTo(x - s, y); c.closePath();
  c.moveTo(x - s, y); c.lineTo(x, y + hh); c.lineTo(x + s, y); c.moveTo(x, y + hh); c.lineTo(x, y + hh + vh);
  c.stroke();
}

function sparkle(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string): void {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(x, y - s); c.quadraticCurveTo(x, y, x + s, y); c.quadraticCurveTo(x, y, x, y + s); c.quadraticCurveTo(x, y, x - s, y); c.quadraticCurveTo(x, y, x, y - s);
  c.fill();
}

function cloud(c: CanvasRenderingContext2D, x: number, y: number, k: number, a: number): void {
  c.fillStyle = `rgba(255,255,255,${a})`;
  for (const [dx, dy, r] of [[0, 0, 26], [28, -9, 22], [-28, -4, 20], [52, 5, 16], [-52, 7, 15], [10, 8, 22]]) {
    c.beginPath(); c.arc(x + dx * k, y + dy * k, r * k, 0, TAU); c.fill();
  }
}

/** A column of cubes: its top (meadow or stone) at z = 0, `depth` sand cubes under it. */
interface Col { x: number; y: number; depth: number; top: Look; tree?: boolean }
const BACK: Col[] = [
  { x: 1, y: -1, depth: 1, top: MEADOW, tree: true },
  { x: 0, y: 0, depth: 2, top: MEADOW }, { x: 1, y: 0, depth: 3, top: MEADOW }, { x: 2, y: 0, depth: 2, top: MEADOW },
  { x: 0, y: 1, depth: 1, top: MEADOW },
];
const FRONT: Col[] = [
  { x: 6, y: -1, depth: 1, top: MEADOW, tree: true },
  { x: 5, y: 0, depth: 2, top: STONE }, { x: 6, y: 0, depth: 3, top: STONE }, { x: 6, y: 1, depth: 1, top: MEADOW },
];

type At = (x: number, y: number, z: number) => { x: number; y: number };

function column(c: CanvasRenderingContext2D, at: At, s: number, col: Col, z0 = 0): void {
  for (let z = -col.depth; z <= 0; z++) {
    const p = at(col.x, col.y, z + z0);
    cube(c, p.x, p.y, s, z === 0 ? col.top : DUNES);
  }
  if (col.tree) {
    const p = at(col.x, col.y, z0);
    c.fillStyle = '#6a3e1c'; c.fillRect(p.x - s * 0.06, p.y - s * 0.5, s * 0.12, s * 0.5);
    c.fillStyle = '#4fae5a'; c.strokeStyle = '#2a5a2a'; c.lineWidth = Math.max(1, s * 0.04);
    c.beginPath(); c.moveTo(p.x, p.y - s * 1.5); c.lineTo(p.x + s * 0.36, p.y - s * 0.35); c.lineTo(p.x - s * 0.36, p.y - s * 0.35); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#7fd36a';
    c.beginPath(); c.moveTo(p.x, p.y - s * 1.5); c.lineTo(p.x - s * 0.36, p.y - s * 0.35); c.lineTo(p.x - s * 0.05, p.y - s * 0.4); c.closePath(); c.fill();
  }
}

/** The sky and both islands, painted once per size into two layers (behind and in front of the pillar). */
let cache: { key: string; sky: HTMLCanvasElement; back: HTMLCanvasElement; front: HTMLCanvasElement } | null = null;
function layers(w: number, h: number, u: number, at: At, s: number) {
  const key = `${Math.round(w)}x${Math.round(h)}`;
  if (cache?.key === key) return cache;
  const mk = () => { const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h)); return cv; };
  const sky = mk(), back = mk(), front = mk();
  const c = sky.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#f6b98a'); g.addColorStop(0.45, '#f4c4b0'); g.addColorStop(1, '#b7a8e0');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const sun = c.createRadialGradient(w * 0.5, h * 0.3, 10, w * 0.5, h * 0.3, Math.max(w, h) * 0.45);
  sun.addColorStop(0, 'rgba(255,244,200,0.7)'); sun.addColorStop(1, 'rgba(255,244,200,0)');
  c.fillStyle = sun; c.fillRect(0, 0, w, h);
  // far floating chunks
  const r = introRng(21);
  for (let i = 0; i < (w > h ? 4 : 5); i++) {
    const x = w * (0.08 + r() * 0.84), y = h * (0.12 + r() * 0.7);
    if (Math.abs(x - w / 2) < w * 0.25 && Math.abs(y - h * 0.45) < h * 0.2) continue;
    c.globalAlpha = 0.45;
    cube(c, x, y, 16 * u, DUNES); cube(c, x + 16 * u, y + 9 * u, 16 * u, DUNES); cube(c, x, y - 18 * u, 16 * u, DUNES);
    c.globalAlpha = 1;
  }
  const bc = back.getContext('2d')!;
  for (const col of BACK) column(bc, at, s, col);
  const fc = front.getContext('2d')!;
  for (const col of FRONT) column(fc, at, s, col);
  cache = { key, sky, back, front };
  return cache;
}

/** The hero: a little explorer, feet at (x, y), `walk` swings the legs, `cheer` lifts the arms. */
function hero(c: CanvasRenderingContext2D, x: number, y: number, k: number, walk: number, cheer: number): void {
  c.save();
  c.translate(x, y);
  c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 2.4 * k;
  c.fillStyle = 'rgba(38,54,94,0.25)';
  c.beginPath(); c.ellipse(0, 0, 14 * k, 6 * k, 0, 0, TAU); c.fill();
  const sw = Math.sin(walk) * 5 * k;
  c.fillStyle = '#4a5a8a';
  c.beginPath(); c.roundRect(-8 * k + sw, -18 * k, 7 * k, 18 * k, 3 * k); c.fill(); c.stroke();
  c.beginPath(); c.roundRect(1 * k - sw, -18 * k, 7 * k, 18 * k, 3 * k); c.fill(); c.stroke();
  c.fillStyle = '#5f9fd8';
  c.beginPath(); c.roundRect(-11 * k, -42 * k, 22 * k, 26 * k, 7 * k); c.fill(); c.stroke();
  c.fillStyle = '#ee8f55'; c.fillRect(-10 * k, -26 * k, 20 * k, 4 * k);
  for (const sgn of [-1, 1]) {
    c.save(); c.translate(sgn * 10 * k, -38 * k); c.rotate(sgn * lerp(0.25 + Math.sin(walk + (sgn > 0 ? Math.PI : 0)) * 0.3, 2.6, cheer));
    c.fillStyle = '#5f9fd8'; c.beginPath(); c.roundRect(-3.5 * k, 0, 7 * k, 16 * k, 3 * k); c.fill(); c.stroke();
    c.restore();
  }
  c.fillStyle = '#f2c8a0';
  c.beginPath(); c.arc(0, -54 * k, 13 * k, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = '#5a3418';
  c.beginPath(); c.arc(0, -57 * k, 13 * k, Math.PI * 1.05, Math.PI * 1.95); c.closePath(); c.fill();
  c.fillStyle = INK;
  c.beginPath(); c.arc(-4 * k, -53 * k, 1.8 * k, 0, TAU); c.fill();
  c.beginPath(); c.arc(5 * k, -53 * k, 1.8 * k, 0, TAU); c.fill();
  c.restore();
}

export const PARADOX_INTRO = sceneIntro({
  background: '#b7a8e0',
  dimColor: '26,36,70',
  dim: 0.38,
  scene(c, t, w, h, u) {
    const land = w > h;
    const s = (land ? 56 : 66) * u, hh = s * 0.577, vh = s * 1.155;
    const cx = w / 2, cy = land ? h * 0.42 : h * 0.4;
    const ox = cx - 3 * s, oy = cy - 3 * hh;
    const at: At = (x, y, z) => ({ x: ox + (x - y) * s, y: oy + (x + y) * hh - z * vh });
    const L = layers(w, h, u, at, s);
    c.drawImage(L.sky, 0, 0, w, h);
    // clouds drifting behind
    const r = introRng(8);
    for (let i = 0; i < 6; i++) {
      const k = (0.8 + r() * 0.9) * u, sp = (8 + r() * 14) * u;
      const x = ((r() * (w + 300 * u) + t * sp) % (w + 300 * u)) - 150 * u, y = h * (0.1 + r() * 0.75);
      cloud(c, x, y, k, 0.55);
    }
    c.drawImage(L.back, 0, 0, w, h);
    // the gap's pillar: two cubes wide, rising from the clouds and locking in
    const rise = E.outBack(seg(t, RISE[0], RISE[1]));
    const z0 = lerp(-8, 0, rise);
    if (t > RISE[0]) {
      c.globalAlpha = seg(t, RISE[0], RISE[0] + 0.12);
      for (const x of [3, 4]) column(c, at, s, { x, y: 0, depth: 3, top: MEADOW }, z0);
      c.globalAlpha = 1;
    }
    // the lock: a glow along the joins
    const lk = seg(t, RISE[1] - 0.1, RISE[1] + 0.5);
    if (lk > 0 && lk < 1) {
      for (const x of [2.5, 4.5]) {
        const p = at(x, 0, 0);
        c.strokeStyle = `rgba(255,240,176,${1 - lk})`; c.lineWidth = 6 * u * (1 - lk);
        c.beginPath(); c.moveTo(p.x - s * 0.5, p.y - hh * 0.5 - 10 * u * lk); c.lineTo(p.x + s * 0.5, p.y + hh * 0.5 - 10 * u * lk); c.stroke();
        sparkle(c, p.x, p.y - 20 * u * lk, 18 * u * (1 - lk), '#ffffff');
      }
    }
    c.drawImage(L.front, 0, 0, w, h);
    // cloud bank over the islands' feet
    const r2 = introRng(4);
    for (let i = 0; i < 9; i++) {
      const p = at(-1 + i * 1.1, 0.5, -3.6);
      cloud(c, p.x + Math.sin(t * 0.6 + i) * 8 * u, p.y + r2() * 30 * u, (0.9 + r2() * 0.5) * u * (land ? 1 : 1.2), 0.9);
    }

    // the pad on the last cube: a soft pulse, then a flare when the hero arrives
    const pad = at(PAD_X, 0, 0);
    const arrive = seg(t, WALK[1], WALK[1] + 0.6);
    const pulse = 0.7 + 0.3 * Math.sin(t * 4);
    const pg = c.createRadialGradient(pad.x, pad.y, 1, pad.x, pad.y, s * 0.75);
    pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.5, `rgba(255,243,168,${pulse})`); pg.addColorStop(1, 'rgba(255,214,110,0)');
    c.fillStyle = pg;
    c.beginPath(); c.ellipse(pad.x, pad.y, s * 0.75, hh * 0.75, 0, 0, TAU); c.fill();
    if (arrive > 0) {
      const a = 1 - arrive;
      const beam = c.createLinearGradient(0, pad.y - 260 * u, 0, pad.y);
      beam.addColorStop(0, 'rgba(255,244,200,0)'); beam.addColorStop(1, `rgba(255,244,200,${0.8 * a})`);
      c.fillStyle = beam;
      c.fillRect(pad.x - s * 0.55, pad.y - 260 * u, s * 1.1, 260 * u);
      c.strokeStyle = `rgba(255,214,110,${a})`; c.lineWidth = 4 * u;
      c.beginPath(); c.ellipse(pad.x, pad.y, s * (0.5 + arrive), hh * (0.5 + arrive), 0, 0, TAU); c.stroke();
      for (let i = 0; i < 6; i++) {
        const an = i * TAU / 6 + 0.3;
        sparkle(c, pad.x + Math.cos(an) * s * 1.3 * E.out(arrive), pad.y - 40 * u - Math.sin(an) * s * 1.1 * E.out(arrive), 10 * u * a, '#fffbe0');
      }
    }

    // the switch over the gap: a blue round button with an up-down arrow, pressed at TAP
    const btn = at(3.5, 0, 0);
    const bx = btn.x, by = btn.y - 120 * u * (land ? 1 : 1.15);
    const show = E.out(seg(t, 0.9, 1.15)) * (1 - seg(t, RISE[1], RISE[1] + 0.3));
    if (show > 0) {
      const press = 1 - 0.18 * Math.sin(seg(t, TAP, TAP + 0.2) * Math.PI);
      const R = 30 * u * show * press;
      c.fillStyle = '#26365e'; c.beginPath(); c.arc(bx, by + 4 * u, R, 0, TAU); c.fill();
      c.fillStyle = '#5f9fd8'; c.beginPath(); c.arc(bx, by, R, 0, TAU); c.fill();
      c.strokeStyle = '#ffffff'; c.lineWidth = 3 * u * show; c.stroke();
      c.fillStyle = '#ffffff';
      c.beginPath(); c.moveTo(bx, by - R * 0.7); c.lineTo(bx + R * 0.36, by - R * 0.25); c.lineTo(bx - R * 0.36, by - R * 0.25); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(bx, by + R * 0.7); c.lineTo(bx + R * 0.36, by + R * 0.25); c.lineTo(bx - R * 0.36, by + R * 0.25); c.closePath(); c.fill();
      c.fillRect(bx - R * 0.08, by - R * 0.3, R * 0.16, R * 0.6);
      const ring = seg(t, TAP, TAP + 0.45);
      if (ring > 0 && ring < 1) {
        c.strokeStyle = `rgba(255,255,255,${1 - ring})`; c.lineWidth = 3 * u;
        c.beginPath(); c.arc(bx, by, R + ring * 34 * u, 0, TAU); c.stroke();
      }
    }

    // the gem over the pillar, taken as the hero passes
    const wx = lerp(0, PAD_X, E.inOut(seg(t, WALK[0], WALK[1])));
    const g = at(GEM_X, 0, 0);
    const gy = g.y - 44 * u + Math.sin(t * 3) * 5 * u + (1 - rise) * 200 * u;
    if (wx < GEM_X - 0.1) {
      if (rise > 0.3) {
        c.fillStyle = '#ffd23f'; c.strokeStyle = '#6a3e1c'; c.lineWidth = 2 * u;
        c.beginPath(); c.moveTo(g.x, gy - 14 * u); c.lineTo(g.x + 11 * u, gy - 3 * u); c.lineTo(g.x, gy + 14 * u); c.lineTo(g.x - 11 * u, gy - 3 * u); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#fff6c0'; c.beginPath(); c.moveTo(g.x, gy - 14 * u); c.lineTo(g.x - 11 * u, gy - 3 * u); c.lineTo(g.x, gy - 3 * u); c.closePath(); c.fill();
      }
    } else {
      const tg = WALK[0] + (WALK[1] - WALK[0]) * 0.62;
      const q = seg(t, tg, tg + 0.4);
      if (q < 1) {
        sparkle(c, g.x, gy - 20 * u * q, 22 * u * (1 - q), '#fff3a0');
        c.strokeStyle = `rgba(255,210,63,${1 - q})`; c.lineWidth = 3 * u;
        c.beginPath(); c.arc(g.x, gy - 20 * u * q, 12 * u + 26 * u * q, 0, TAU); c.stroke();
      }
    }

    // the hero walks the path
    const hp = at(wx, 0, 0);
    const walking = t > WALK[0] && t < WALK[1];
    const cheer = E.outBack(seg(t, WALK[1] + 0.1, WALK[1] + 0.35));
    const hop = cheer > 0 ? Math.abs(Math.sin((t - WALK[1]) * 7)) * 10 * u : walking ? Math.abs(Math.sin(t * 14)) * 3 * u : 0;
    hero(c, hp.x, hp.y - hop, (land ? 1.15 : 1.3) * u, walking ? t * 14 : 0, cheer);
  },
});
