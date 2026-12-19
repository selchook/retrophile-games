// Rooftop Courier's boot intro (src/core/intro-kit.ts `sceneIntro`): the old brick city at dusk,
// the sun going down behind the skyline. The courier sprints along a roof with the parcel, leaps
// the alley, lands in a roll of dust that sends the pigeons flapping, vaults a vent, and tosses
// the parcel into the glowing roof hatch, which answers in a burst of gold light and stamps; then
// the logo lands. Painted on a 2D canvas in the theme's dusk orange and indigo, nothing loaded.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const TAU = Math.PI * 2;
const ORANGE = '#e8692a', INDIGO = '#3b3d8c', INK = '#1d1230', CREAM = '#f6eedd';

// the stage in design units (x from the middle, heights up from roof A)
// (an upright phone packs the run closer together and sees it nearer)
let A1 = -190;                 // roof A ends
let B0 = -40;                  // roof B starts
const B_H = 34;                // its height over roof A
let VENT = 150;
const VENT_W = 70, VENT_H = 48;
let HATCH = 430;
const JUMP = [1.38, 1.8];
const VAULT = [2.12, 2.38];
const TOSS = [2.6, 2.86];

/** The courier's place: x, height, whether airborne, and the running speed (0..1). */
function courier(t: number): { x: number; y: number; air: boolean; run: number } {
  if (t < JUMP[0]) return { x: lerp(-820, A1 - 10, seg(t, 0.5, JUMP[0])), y: 0, air: false, run: t > 0.5 ? 1 : 0 };
  if (t < JUMP[1]) {
    const p = seg(t, JUMP[0], JUMP[1]);
    return { x: lerp(A1 - 10, B0 + 50, p), y: lerp(0, B_H, p) + 140 * 4 * p * (1 - p), air: true, run: 1 };
  }
  if (t < VAULT[0]) return { x: lerp(B0 + 50, VENT - 70, seg(t, JUMP[1], VAULT[0])), y: B_H, air: false, run: 1 };
  if (t < VAULT[1]) {
    const p = seg(t, VAULT[0], VAULT[1]);
    return { x: lerp(VENT - 70, VENT + 70, p), y: B_H + 76 * 4 * p * (1 - p) + VENT_H * 0.4 * Math.sin(Math.PI * p), air: true, run: 1 };
  }
  const p = E.out(seg(t, VAULT[1], TOSS[1] + 0.1));
  return { x: lerp(VENT + 70, HATCH - 95, p), y: B_H, air: false, run: 1 - p };
}

const cache = new Map<string, HTMLCanvasElement>();
function sprite(key: string, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  let s = cache.get(key);
  if (!s) {
    s = document.createElement('canvas');
    s.width = Math.max(1, Math.ceil(w)); s.height = Math.max(1, Math.ceil(h));
    paint(s.getContext('2d')!);
    cache.set(key, s);
  }
  return s;
}

/** A brick face clipped to the current path: staggered courses in four reds, lit windows. */
function brickFace(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, Z: number, seed: number): void {
  const r = introRng(seed);
  c.fillStyle = '#3a2228'; c.fillRect(x, y, w, h);
  const bh = 14 * Z, bw = 34 * Z;
  for (let row = 0, yy = y; yy < y + h; row++, yy += bh) {
    for (let xx = x - (row % 2 ? bw / 2 : 0); xx < x + w; xx += bw) {
      c.fillStyle = ['#8a3e2c', '#9a4a32', '#7a3426', '#a0563a'][Math.floor(r() * 4)];
      c.fillRect(xx + 1, yy + 1, bw - 2, bh - 2);
    }
  }
  // windows, many lit
  for (let wy = y + 50 * Z; wy < y + h - 30 * Z; wy += 80 * Z) {
    for (let wx = x + 30 * Z; wx < x + w - 50 * Z; wx += 90 * Z) {
      c.fillStyle = '#20142c'; c.fillRect(wx - 4 * Z, wy - 4 * Z, 44 * Z, 58 * Z);
      c.fillStyle = r() < 0.6 ? '#ffd27a' : '#46407a'; c.fillRect(wx, wy, 36 * Z, 50 * Z);
      c.fillStyle = '#20142c'; c.fillRect(wx + 17 * Z, wy, 2 * Z, 50 * Z); c.fillRect(wx, wy + 24 * Z, 36 * Z, 2 * Z);
    }
  }
  // the dusk light on the left of each wall, shade on the right
  const g = c.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, 'rgba(255,150,80,0.18)'); g.addColorStop(1, 'rgba(20,10,30,0.4)');
  c.fillStyle = g; c.fillRect(x, y, w, h);
  const d = c.createLinearGradient(0, y, 0, y + h);
  d.addColorStop(0, 'rgba(20,10,30,0)'); d.addColorStop(1, 'rgba(20,10,30,0.7)');
  c.fillStyle = d; c.fillRect(x, y, w, h);
}

/** Sky, sun, the far skyline, both roofs and their walls, the vent and the hatch's frame. Once per size. */
function backdrop(w: number, h: number, roofY: number, X: (x: number) => number, Z: number, dpr: number): HTMLCanvasElement {
  return sprite(`bg|${Math.round(w)}|${Math.round(h)}|${dpr}`, w * dpr, h * dpr, (c) => {
    c.scale(dpr, dpr);
    const sky = c.createLinearGradient(0, 0, 0, roofY);
    sky.addColorStop(0, '#2c2060'); sky.addColorStop(0.5, '#b8487a'); sky.addColorStop(0.85, '#ff9a4a'); sky.addColorStop(1, '#ffc46a');
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    const r = introRng(8);
    for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.5})`; c.fillRect(r() * w, r() * roofY * 0.35, 1.6 * Z, 1.6 * Z); }
    // the sun going down
    const sx = w * 0.7, sy = roofY - 90 * Z;
    const glow = c.createRadialGradient(sx, sy, 30 * Z, sx, sy, 320 * Z);
    glow.addColorStop(0, 'rgba(255,220,140,0.6)'); glow.addColorStop(1, 'rgba(255,170,80,0)');
    c.fillStyle = glow; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffd88a'; c.beginPath(); c.arc(sx, sy, 64 * Z, 0, TAU); c.fill();
    // the far skyline: roofs, chimneys, water towers, an antenna
    for (const [k, col, top] of [[0, '#6a3070', 150], [1, '#3a1d4a', 90]] as const) {
      const rr = introRng(20 + k);
      for (let x = -10; x < w; ) {
        const bw = (50 + rr() * 80) * Z, bh = (top * 0.5 + rr() * top) * Z;
        const base = roofY + (k ? 40 : 10) * Z;
        c.fillStyle = col; c.fillRect(x, base - bh, bw - 2 * Z, h);
        if (rr() < 0.25) { c.fillRect(x + bw * 0.3, base - bh - 34 * Z, bw * 0.34, 20 * Z); c.fillRect(x + bw * 0.32, base - bh - 14 * Z, 2 * Z, 14 * Z); c.fillRect(x + bw * 0.6, base - bh - 14 * Z, 2 * Z, 14 * Z); }
        else if (rr() < 0.3) c.fillRect(x + bw * 0.5, base - bh - 40 * Z, 2 * Z, 40 * Z);
        if (k) for (let i = 0; i < 6; i++) if (rr() < 0.5) { c.fillStyle = '#ffcf7a'; c.fillRect(x + rr() * (bw - 10 * Z), base - bh + rr() * bh, 4 * Z, 5 * Z); c.fillStyle = col; }
        x += bw;
      }
    }
    // roof A (left) and roof B (right, a little higher), the alley between them
    const yA = roofY, yB = roofY - B_H * Z;
    const ax0 = -10, ax1 = X(A1), bx0 = X(B0), bx1 = w + 10;
    c.fillStyle = '#140c20'; c.fillRect(ax1, yA, bx0 - ax1, h);
    for (const [x0, x1, y, seed] of [[ax0, ax1, yA, 3], [bx0, bx1, yB, 5]] as const) {
      c.save(); c.beginPath(); c.rect(x0, y, x1 - x0, h - y); c.clip();
      brickFace(c, x0, y, x1 - x0, h - y, Z, seed);
      c.restore();
      // the parapet: a stone coping along the roof's edge
      c.fillStyle = '#c8a888'; c.fillRect(x0, y - 10 * Z, x1 - x0, 12 * Z);
      c.fillStyle = 'rgba(255,240,220,0.5)'; c.fillRect(x0, y - 10 * Z, x1 - x0, 3 * Z);
      c.fillStyle = 'rgba(40,20,30,0.45)'; c.fillRect(x0, y + 2 * Z, x1 - x0, 5 * Z);
    }
    // a fire escape down the side of roof B's wall into the alley
    c.strokeStyle = '#241830'; c.lineWidth = 3 * Z;
    for (let y = yB + 70 * Z; y < h; y += 110 * Z) {
      c.beginPath(); c.moveTo(bx0, y); c.lineTo(bx0 - 46 * Z, y); c.lineTo(bx0 - 46 * Z, y - 24 * Z); c.stroke();
      for (let k2 = 0; k2 < 6; k2++) { c.beginPath(); c.moveTo(bx0 - 46 * Z + k2 * 8 * Z, y); c.lineTo(bx0 - 46 * Z + k2 * 8 * Z, y - 24 * Z); c.stroke(); }
    }
    // a water tower on roof A, a chimney on roof B
    const tx = X(A1 - 330);
    if (tx > 40 * Z) {
      c.fillStyle = '#2a1a34';
      c.fillRect(tx - 4 * Z, yA - 120 * Z, 6 * Z, 120 * Z); c.fillRect(tx + 56 * Z, yA - 120 * Z, 6 * Z, 120 * Z);
      c.fillStyle = '#5a3a3a'; c.beginPath(); c.roundRect(tx - 12 * Z, yA - 190 * Z, 82 * Z, 80 * Z, 6 * Z); c.fill();
      c.fillStyle = '#3a2430'; c.beginPath(); c.moveTo(tx - 16 * Z, yA - 188 * Z); c.lineTo(tx + 29 * Z, yA - 226 * Z); c.lineTo(tx + 74 * Z, yA - 188 * Z); c.closePath(); c.fill();
    }
    const chx = X(HATCH + 170);
    c.fillStyle = '#6a3026'; c.fillRect(chx, yB - 110 * Z, 46 * Z, 110 * Z);
    c.fillStyle = '#3a2430'; c.fillRect(chx - 5 * Z, yB - 116 * Z, 56 * Z, 10 * Z);
    // the vent box
    const vx = X(VENT) - (VENT_W / 2) * Z, vy = yB - VENT_H * Z;
    c.fillStyle = '#8a8ea0'; c.beginPath(); c.roundRect(vx, vy, VENT_W * Z, VENT_H * Z, 4 * Z); c.fill();
    c.fillStyle = '#5a5e70';
    for (let i = 0; i < 4; i++) c.fillRect(vx + 8 * Z, vy + (10 + i * 9) * Z, (VENT_W - 16) * Z, 4 * Z);
    c.strokeStyle = INK; c.lineWidth = 2 * Z; c.beginPath(); c.roundRect(vx, vy, VENT_W * Z, VENT_H * Z, 4 * Z); c.stroke();
  });
}

/** The courier in profile running right, feet at (0, 0), `s` tall, carrying the parcel (or not). */
function runner(c: CanvasRenderingContext2D, s: number, ph: number, run: number, tuck: number, parcel: boolean, cheer: number): void {
  c.lineCap = 'round'; c.lineJoin = 'round';
  const hip = -s * (0.48 - tuck * 0.1);
  // the legs: thigh and shin, swinging opposite each other
  for (const k of [0, Math.PI]) {
    const a = Math.sin(ph + k) * 0.75 * run + tuck * 0.9;
    const kneeX = Math.sin(a) * s * 0.24, kneeY = hip + Math.cos(a) * s * 0.24;
    const b = a - (0.3 + Math.max(0, Math.cos(ph + k)) * 1.2 * run + tuck * 1.4);
    const fx = kneeX + Math.sin(b) * s * 0.24, fy = kneeY + Math.cos(b) * s * 0.24;
    c.strokeStyle = k ? '#241a3a' : '#2e2450'; c.lineWidth = s * 0.1;
    c.beginPath(); c.moveTo(0, hip); c.lineTo(kneeX, kneeY); c.lineTo(fx, fy); c.stroke();
    c.fillStyle = '#f4f0e8'; c.beginPath(); c.ellipse(fx + s * 0.04, fy, s * 0.07, s * 0.035, 0, 0, TAU); c.fill();
  }
  // the jacket, leaning into the run
  const lean = 0.25 * run;
  const shx = Math.sin(lean) * s * 0.3, shy = hip - Math.cos(lean) * s * 0.3;
  c.strokeStyle = ORANGE; c.lineWidth = s * 0.2;
  c.beginPath(); c.moveTo(0, hip); c.lineTo(shx, shy); c.stroke();
  // the satchel on its strap
  c.strokeStyle = '#5a3418'; c.lineWidth = s * 0.03;
  c.beginPath(); c.moveTo(shx + s * 0.03, shy); c.lineTo(-s * 0.09, hip + s * 0.02); c.stroke();
  c.fillStyle = '#7a4a22'; c.beginPath(); c.roundRect(-s * 0.18, hip - s * 0.06, s * 0.13, s * 0.12, s * 0.03); c.fill();
  // the back arm swings; the front arm hugs the parcel (or punches the air)
  c.strokeStyle = '#c4501e'; c.lineWidth = s * 0.07;
  const sw = Math.sin(ph) * 0.9 * run;
  c.beginPath(); c.moveTo(shx, shy + s * 0.03); c.lineTo(shx - Math.sin(sw) * s * 0.2, shy + Math.cos(sw) * s * 0.2); c.stroke();
  c.strokeStyle = ORANGE;
  if (parcel) {
    c.beginPath(); c.moveTo(shx, shy + s * 0.03); c.lineTo(shx + s * 0.17, shy + s * 0.12); c.lineTo(shx + s * 0.1, shy + s * 0.2); c.stroke();
    parcelBox(c, shx + s * 0.13, shy + s * 0.14, s * 0.22, 0);
  } else {
    const up = cheer;
    c.beginPath(); c.moveTo(shx, shy + s * 0.03); c.lineTo(shx + s * lerp(0.18, 0.06, up), shy - s * lerp(-0.08, 0.3, up)); c.stroke();
  }
  // the head and the indigo cap
  const hx = shx + s * 0.04, hy = shy - s * 0.14;
  c.fillStyle = '#d9a070'; c.beginPath(); c.arc(hx, hy, s * 0.1, 0, TAU); c.fill();
  c.fillStyle = INDIGO; c.beginPath(); c.arc(hx, hy - s * 0.02, s * 0.105, Math.PI, TAU); c.fill();
  c.fillRect(hx, hy - s * 0.03, s * 0.16, s * 0.035);
  c.fillStyle = INK; c.beginPath(); c.arc(hx + s * 0.055, hy + s * 0.01, s * 0.014, 0, TAU); c.fill();
}

/** The parcel: a cardboard box with twine, `s` wide, centred at (x, y). */
function parcelBox(c: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number): void {
  c.save();
  c.translate(x, y); c.rotate(rot);
  c.fillStyle = '#c99257'; c.fillRect(-s / 2, -s * 0.36, s, s * 0.72);
  c.fillStyle = '#e4b67c'; c.fillRect(-s / 2, -s * 0.36, s, s * 0.16);
  c.strokeStyle = '#f4e6c8'; c.lineWidth = s * 0.08;
  c.beginPath(); c.moveTo(0, -s * 0.36); c.lineTo(0, s * 0.36); c.moveTo(-s / 2, 0); c.lineTo(s / 2, 0); c.stroke();
  c.strokeStyle = INK; c.lineWidth = s * 0.06; c.strokeRect(-s / 2, -s * 0.36, s, s * 0.72);
  c.restore();
}

/** A pigeon, `s` across, facing left, wings up while it flaps. */
function pigeon(c: CanvasRenderingContext2D, x: number, y: number, s: number, flap: number): void {
  c.fillStyle = '#8a8aa4';
  c.beginPath(); c.ellipse(x, y, s * 0.5, s * 0.3, 0, 0, TAU); c.fill();
  c.beginPath(); c.arc(x - s * 0.42, y - s * 0.22, s * 0.2, 0, TAU); c.fill();
  c.fillStyle = '#ffb04a'; c.beginPath(); c.moveTo(x - s * 0.6, y - s * 0.24); c.lineTo(x - s * 0.74, y - s * 0.18); c.lineTo(x - s * 0.6, y - s * 0.14); c.fill();
  c.fillStyle = '#5a5a74';
  const wy = Math.sin(flap) * s * 0.6;
  c.beginPath(); c.moveTo(x - s * 0.1, y - s * 0.1); c.lineTo(x + s * 0.35, y - s * 0.1 - wy); c.lineTo(x + s * 0.4, y); c.closePath(); c.fill();
}

export const COURIER_INTRO = sceneIntro({
  background: '#2c2060',
  dimColor: '12,8,24',
  scene(c, t, w, h, u, kit) {
    const dpr = kit.dpr;
    const portrait = h > w;
    if (portrait) { A1 = -150; B0 = -60; VENT = 80; HATCH = 330; } else { A1 = -190; B0 = -40; VENT = 150; HATCH = 430; }
    const kx = portrait ? Math.min(0.8 * u, w / 900) : u;
    const Z = portrait ? 1.05 * u : u;
    const cx = w / 2;
    const X = (x: number) => cx + x * kx;
    const roofY = portrait ? h * 0.62 : h - 215 * u;
    c.drawImage(backdrop(w, h, roofY, X, Z, dpr), 0, 0, w, h);
    const yB = roofY - B_H * Z;
    const Y = (y: number) => roofY - y * Z;

    // birds wheeling in the dusk sky
    const br = introRng(14);
    c.strokeStyle = 'rgba(40,20,50,0.7)'; c.lineWidth = 2 * Z; c.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const bx = ((br() * w + t * 30 * Z) % (w + 60 * Z)) - 30 * Z, by = roofY * (0.15 + br() * 0.3) + Math.sin(t * 2 + i) * 8 * Z, f = Math.sin(t * 8 + i) * 5 * Z;
      c.beginPath(); c.moveTo(bx - 9 * Z, by - f); c.lineTo(bx, by); c.lineTo(bx + 9 * Z, by - f); c.stroke();
    }

    // the hatch: a steel frame in the roof, its lid swung open, amber light welling up
    const hx = X(HATCH), hw = 110 * Z;
    const lit = seg(t, TOSS[1], TOSS[1] + 0.2);
    const beamA = 0.25 + 0.15 * Math.sin(t * 4) + lit * 0.5 * (1 - seg(t, TOSS[1] + 0.3, TOSS[1] + 1.4));
    const beam = c.createLinearGradient(0, yB, 0, yB - 260 * Z);
    beam.addColorStop(0, `rgba(255,201,74,${beamA})`); beam.addColorStop(1, 'rgba(255,201,74,0)');
    c.fillStyle = beam;
    c.beginPath(); c.moveTo(hx - hw * 0.45, yB); c.lineTo(hx + hw * 0.45, yB); c.lineTo(hx + hw * (0.8 + lit * 0.4), yB - 260 * Z); c.lineTo(hx - hw * (0.8 + lit * 0.4), yB - 260 * Z); c.closePath(); c.fill();
    c.fillStyle = '#4a4e60'; c.fillRect(hx - hw / 2, yB - 12 * Z, hw, 12 * Z);
    c.fillStyle = '#ffd27a'; c.fillRect(hx - hw / 2 + 8 * Z, yB - 10 * Z, hw - 16 * Z, 6 * Z);
    c.save();
    c.translate(hx + hw / 2, yB - 12 * Z); c.rotate(-1.2);
    c.fillStyle = '#6a6e80'; c.fillRect(0, -6 * Z, hw * 0.9, 8 * Z);
    c.restore();

    // pigeons on roof B, flapping off as the courier lands
    const fly = seg(t, JUMP[1] - 0.05, JUMP[1] + 1.2);
    for (const [px, d] of [[40, 0], [70, 0.08], [98, 0.15]] as const) {
      const f = Math.max(0, fly - d);
      const x = X(px) + f * 160 * Z, y = yB - 8 * Z - f * f * 300 * Z - f * 80 * Z;
      if (y > -30 * Z) pigeon(c, x, y, 20 * Z, f > 0 ? t * 30 + px : 0);
    }

    // the courier
    const p = courier(t);
    const S = 140 * Z;
    const held = t < TOSS[0];
    const cheer = E.out(seg(t, TOSS[1], TOSS[1] + 0.25));
    const tuck = p.air ? Math.sin(Math.PI * (t < JUMP[1] ? seg(t, JUMP[0], JUMP[1]) : seg(t, VAULT[0], VAULT[1]))) : 0;
    const crouch = Math.max(seg(t, JUMP[0] - 0.12, JUMP[0]) * (1 - seg(t, JUMP[0], JUMP[0] + 0.05)), 1 - seg(t, JUMP[1], JUMP[1] + 0.2) < 1 && t > JUMP[1] ? 1 - seg(t, JUMP[1], JUMP[1] + 0.2) : 0);
    const rx = X(p.x), ry = Y(p.y);
    c.fillStyle = 'rgba(20,10,30,0.35)';
    if (!p.air) { c.beginPath(); c.ellipse(rx, ry + 2 * Z, 34 * Z, 6 * Z, 0, 0, TAU); c.fill(); }
    // speed lines
    if (p.run > 0.3) {
      c.strokeStyle = 'rgba(255,246,230,0.55)'; c.lineWidth = 3 * Z;
      for (let i = 0; i < 3; i++) {
        const ly = ry - S * (0.3 + i * 0.2);
        c.beginPath(); c.moveTo(rx - S * (0.4 + i * 0.08), ly); c.lineTo(rx - S * (0.4 + i * 0.08) - 60 * Z * p.run, ly); c.stroke();
      }
    }
    c.save();
    c.translate(rx, ry + crouch * S * 0.06);
    if (p.air && t > JUMP[0] && t < JUMP[1]) c.rotate(0.12 * Math.sin(Math.PI * seg(t, JUMP[0], JUMP[1])));
    if (cheer > 0) c.translate(0, -Math.abs(Math.sin((t - TOSS[1]) * 9)) * 14 * Z * (1 - seg(t, 3.3, 3.9)));
    runner(c, S, t * 15, p.run, Math.max(tuck * 0.8, crouch * 0.6), held, cheer);
    c.restore();

    // the landing's dust
    for (const [at, x] of [[JUMP[1], B0 + 50], [VAULT[1], VENT + 70]] as const) {
      const d = t - at;
      if (d < 0 || d > 0.6) continue;
      const r = introRng(Math.round(at * 10));
      for (let i = 0; i < 7; i++) {
        const dir = i % 2 ? 1 : -1, v = (40 + r() * 70) * Z;
        c.fillStyle = `rgba(230,210,200,${0.6 * (1 - d / 0.6)})`;
        c.beginPath(); c.arc(X(x) + dir * v * d * 1.5, yB - 6 * Z - r() * 14 * Z * d * 3, (6 + r() * 8) * Z * (0.6 + d), 0, TAU); c.fill();
      }
    }

    // the parcel flies from the hands into the hatch
    if (!held && t < TOSS[1]) {
      const q = seg(t, TOSS[0], TOSS[1]);
      const fx = lerp(X(courier(TOSS[0]).x) + S * 0.2, hx, q), fy = lerp(yB - S * 0.65, yB - 6 * Z, q) - Math.sin(Math.PI * q) * 90 * Z;
      parcelBox(c, fx, fy, S * 0.22, q * 5);
    }
    // the delivery: a gold burst, stamps and sparks out of the hatch
    const ds = t - TOSS[1];
    if (ds > 0 && ds < 1.6) {
      const fl = 1 - seg(t, TOSS[1], TOSS[1] + 0.35);
      if (fl > 0) {
        c.strokeStyle = `rgba(255,220,120,${fl})`; c.lineWidth = 6 * Z * fl + 1;
        c.beginPath(); c.ellipse(hx, yB - 6 * Z, hw * (0.4 + (1 - fl) * 1.4), 30 * Z * (0.4 + (1 - fl) * 1.4), 0, 0, TAU); c.stroke();
      }
      const r = introRng(33);
      for (let i = 0; i < 14; i++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 1.6, v = (200 + r() * 260) * Z, life = 0.9 + r() * 0.6;
        if (ds > life) continue;
        const x = hx + Math.cos(a) * v * ds, y = yB - 10 * Z + Math.sin(a) * v * ds + 300 * Z * ds * ds;
        c.globalAlpha = 1 - ds / life;
        if (i % 3 === 0) {
          // a little postage stamp, perforated edge in cream
          c.save(); c.translate(x, y); c.rotate(ds * 4 + i);
          c.fillStyle = CREAM; c.fillRect(-9 * Z, -11 * Z, 18 * Z, 22 * Z);
          c.fillStyle = i % 2 ? ORANGE : INDIGO; c.fillRect(-6 * Z, -8 * Z, 12 * Z, 16 * Z);
          c.restore();
        } else {
          c.fillStyle = i % 2 ? '#ffd27a' : '#fff6e6';
          c.beginPath(); c.arc(x, y, (3 + r() * 3) * Z, 0, TAU); c.fill();
        }
      }
      c.globalAlpha = 1;
    }
  },
});
