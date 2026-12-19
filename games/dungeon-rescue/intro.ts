// Dungeon Rescue's boot intro (src/core/intro-kit.ts `sceneIntro`): the castle dungeon in a side
// cut, torches flickering on the stone. The knight tiptoes in and ducks behind a barrel as the
// guard turns round with his lantern and sweeps the floor with its cone of light; the guard turns
// away, the knight slips to the cell, a key glints in the lock, the barred gate rises and the
// freed townsman hops out with joy; then the logo lands. Painted on a 2D canvas with the theme's
// own pieces (paint.ts: torch flames, keys, rivets, oak), nothing loaded.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { flame, keyShape, rivet, oak, css, GOLD, ROYAL, CRIMSON, OAK, INK } from './paint';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const TAU = Math.PI * 2;

// the stage in design units (landscape: 1 unit = 1 px), its floor at y = 0
// (an upright phone packs the same story closer together, seen nearer)
let BARREL = -170, CELL0 = 40, CELL1 = 240, GUARD = 440, ENTER = -720, BANNER = -400;
let TORCHES = [-300, 330];
const ARRIVE = 1.55;          // the knight reaches the barrel
const LOOK = [1.62, 2.18];    // the guard faces the knight's way
const SNEAK = [2.2, 2.46];    // to the cell
const KEY = 2.5;              // the key turns
const GATE = [2.56, 2.8];     // the gate rises
const FREE = 2.78;            // the townsman steps out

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

/** The dungeon wall and floor (no torches, no cell gate): painted once per size. */
function backdrop(w: number, h: number, fy: number, Z: number, cx: number, kx: number, dpr: number): HTMLCanvasElement {
  return sprite(`bg|${Math.round(w)}|${Math.round(h)}|${dpr}`, w * dpr, h * dpr, (c) => {
    c.scale(dpr, dpr);
    // the wall: rows of slate blocks, darker towards the vault
    c.fillStyle = '#16121a'; c.fillRect(0, 0, w, fy);
    const bh = 44 * Z, bw = 92 * Z;
    const r = introRng(3);
    for (let y = fy, row = 0; y > -bh; y -= bh, row++) {
      const off = (row % 2) * bw * 0.5;
      for (let x = -off; x < w; x += bw) {
        const tone = 56 + r() * 22 - row * 2.2;
        c.fillStyle = `rgb(${tone * 0.95},${tone * 0.9},${tone * 1.05})`;
        c.beginPath(); c.roundRect(x + 2, y - bh + 2, bw - 4, bh - 4, 5 * Z); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.06)'; c.fillRect(x + 4, y - bh + 3, bw - 8, 3 * Z);
        if (r() < 0.12) { c.fillStyle = 'rgba(63,122,58,0.35)'; c.beginPath(); c.ellipse(x + r() * bw, y - bh * 0.2, 14 * Z, 6 * Z, 0, 0, TAU); c.fill(); }
      }
    }
    // the vault's darkness overhead and at the sides
    const top = c.createLinearGradient(0, 0, 0, fy);
    top.addColorStop(0, 'rgba(8,6,10,0.85)'); top.addColorStop(0.55, 'rgba(8,6,10,0.25)'); top.addColorStop(1, 'rgba(8,6,10,0)');
    c.fillStyle = top; c.fillRect(0, 0, w, fy);
    // the cell's recess and arch, straw on its floor
    const x0 = cx + CELL0 * kx, x1 = cx + CELL1 * kx, ch = 230 * Z;
    c.fillStyle = '#0c0a0e';
    c.beginPath(); c.moveTo(x0, fy); c.lineTo(x0, fy - ch * 0.75); c.quadraticCurveTo((x0 + x1) / 2, fy - ch * 1.12, x1, fy - ch * 0.75); c.lineTo(x1, fy); c.closePath(); c.fill();
    c.fillStyle = 'rgba(216,168,56,0.35)';
    for (let i = 0; i < 26; i++) { c.save(); c.translate(lerp(x0, x1, r()), fy - r() * 10 * Z); c.rotate(r() - 0.5); c.fillRect(-9 * Z, -1, 18 * Z, 2 * Z); c.restore(); }
    c.strokeStyle = '#4a424e'; c.lineWidth = 14 * Z;
    c.beginPath(); c.moveTo(x0 - 6 * Z, fy); c.lineTo(x0 - 6 * Z, fy - ch * 0.75); c.quadraticCurveTo((x0 + x1) / 2, fy - ch * 1.16, x1 + 6 * Z, fy - ch * 0.75); c.lineTo(x1 + 6 * Z, fy); c.stroke();
    // a crimson banner with a gold key between the torches
    const bx = cx + BANNER * kx, by = fy - (BANNER > -300 ? 470 : 330) * Z;
    {
      c.fillStyle = css(CRIMSON);
      c.beginPath(); c.moveTo(bx - 40 * Z, by); c.lineTo(bx + 40 * Z, by); c.lineTo(bx + 40 * Z, by + 130 * Z); c.lineTo(bx, by + 110 * Z); c.lineTo(bx - 40 * Z, by + 130 * Z); c.closePath(); c.fill();
      c.strokeStyle = css(GOLD); c.lineWidth = 3 * Z; c.stroke();
      c.strokeStyle = css(GOLD); c.lineWidth = 4 * Z; keyShape(c, bx, by + 55 * Z, 26 * Z, Math.PI / 2);
    }
    // the floor: flagstones along the front, the foundation under them
    c.fillStyle = '#2a2430'; c.fillRect(0, fy, w, h - fy);
    for (let x = -r() * 120 * Z, k = 0; x < w; x += (100 + r() * 50) * Z, k++) {
      c.fillStyle = k % 2 ? '#4a4250' : '#433b48';
      c.beginPath(); c.roundRect(x + 2, fy + 2, (96 + r() * 40) * Z, 36 * Z, 4 * Z); c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(0, fy, w, 3 * Z);
    const low = c.createLinearGradient(0, fy + 40 * Z, 0, h);
    low.addColorStop(0, 'rgba(10,8,12,0.4)'); low.addColorStop(1, 'rgba(10,8,12,0.95)');
    c.fillStyle = low; c.fillRect(0, fy + 40 * Z, w, h - fy);
  });
}

/** An oak barrel with iron hoops, its foot centred at (x, y). */
function barrel(c: CanvasRenderingContext2D, x: number, y: number, Z: number, dpr: number): void {
  const bw = 92 * Z, bh = 116 * Z;
  const s = sprite(`barrel|${Math.round(bw * dpr)}`, (bw + 8) * dpr, (bh + 8) * dpr, (p) => {
    p.scale(dpr, dpr); p.translate(4, 4);
    const body = new Path2D();
    body.moveTo(bw * 0.12, 0); body.quadraticCurveTo(-bw * 0.04, bh / 2, bw * 0.12, bh);
    body.lineTo(bw * 0.88, bh); body.quadraticCurveTo(bw * 1.04, bh / 2, bw * 0.88, 0); body.closePath();
    p.save(); p.clip(body);
    p.translate(bw, 0); p.rotate(Math.PI / 2);
    oak(p, 0, 0, bh, bw, OAK, 9, bw / 5);
    p.restore();
    p.save(); p.clip(body);
    const g = p.createLinearGradient(0, 0, bw, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.45)'); g.addColorStop(0.4, 'rgba(255,220,160,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0.5)');
    p.fillStyle = g; p.fillRect(0, 0, bw, bh);
    for (const k of [0.16, 0.84]) { p.fillStyle = '#4c4e58'; p.fillRect(0, bh * k - 5 * Z, bw, 10 * Z); p.fillStyle = 'rgba(255,255,255,0.25)'; p.fillRect(0, bh * k - 5 * Z, bw, 2 * Z); }
    p.restore();
    p.lineWidth = 2.5 * Z; p.strokeStyle = INK; p.stroke(body);
    p.fillStyle = '#3a2614'; p.beginPath(); p.ellipse(bw / 2, 0, bw * 0.38, 7 * Z, 0, 0, TAU); p.fill(); p.stroke();
  });
  c.drawImage(s, x - bw / 2 - 4, y - bh - 4, s.width / dpr, s.height / dpr);
}

/** Legs walking: two short legs, `ph` the stride phase, `amp` how much it steps. */
function legs(c: CanvasRenderingContext2D, s: number, ph: number, amp: number, col: string, top: number): void {
  c.lineCap = 'round';
  c.strokeStyle = col; c.lineWidth = s * 0.11;
  for (const k of [-1, 1]) {
    const sw = Math.sin(ph + (k > 0 ? 0 : Math.PI)) * amp;
    const lift = Math.max(0, Math.cos(ph + (k > 0 ? 0 : Math.PI))) * amp * 0.5;
    c.beginPath(); c.moveTo(k * s * 0.05, top); c.lineTo(k * s * 0.05 + sw * s * 0.14, -s * 0.05 - lift * s * 0.08); c.stroke();
    c.fillStyle = '#2a2026'; c.beginPath(); c.ellipse(k * s * 0.05 + sw * s * 0.14 + s * 0.03, -s * 0.035 - lift * s * 0.08, s * 0.07, s * 0.04, 0, 0, TAU); c.fill();
  }
}

/** The knight, facing right, feet at (x, y), `s` tall; `crouch` 0..1, `ph` the stride. */
function knight(c: CanvasRenderingContext2D, x: number, y: number, s: number, crouch: number, ph: number, amp: number, look: number): void {
  c.save();
  c.translate(x, y);
  const dy = crouch * s * 0.2;
  legs(c, s, ph, amp, '#7a808c', -s * 0.3 + dy);
  c.translate(0, dy);
  c.rotate(crouch * 0.18);
  // the blue tabard with its gold trim, a silver arm tiptoeing forward
  c.fillStyle = css(ROYAL);
  c.beginPath(); c.roundRect(-s * 0.17, -s * 0.62, s * 0.34, s * 0.36, s * 0.08); c.fill();
  c.strokeStyle = css(GOLD); c.lineWidth = s * 0.025;
  c.beginPath(); c.roundRect(-s * 0.15, -s * 0.6, s * 0.3, s * 0.32, s * 0.07); c.stroke();
  c.fillStyle = css(GOLD); c.fillRect(-s * 0.17, -s * 0.36, s * 0.34, s * 0.04);
  c.strokeStyle = '#b8bcc8'; c.lineWidth = s * 0.08; c.lineCap = 'round';
  c.beginPath(); c.moveTo(s * 0.05, -s * 0.54); c.lineTo(s * 0.22, -s * 0.44 - crouch * s * 0.04); c.stroke();
  // the helmet: a round silver bucket, a dark visor slit with eyes in it, a red plume
  const hy = -s * 0.8;
  const g = c.createLinearGradient(-s * 0.22, 0, s * 0.22, 0);
  g.addColorStop(0, '#6a6e78'); g.addColorStop(0.45, '#e4e8f0'); g.addColorStop(1, '#5a5e68');
  c.fillStyle = g; c.beginPath(); c.arc(0, hy, s * 0.22, 0, TAU); c.fill();
  c.strokeStyle = INK; c.lineWidth = s * 0.02; c.stroke();
  c.fillStyle = '#16121a'; c.beginPath(); c.roundRect(-s * 0.04, hy - s * 0.05, s * 0.25, s * 0.08, s * 0.03); c.fill();
  c.fillStyle = '#ffffff';
  c.beginPath(); c.arc(s * (0.06 + look * 0.03), hy - s * 0.01, s * 0.022, 0, TAU); c.arc(s * (0.14 + look * 0.03), hy - s * 0.01, s * 0.022, 0, TAU); c.fill();
  c.fillStyle = css(CRIMSON);
  c.beginPath(); c.moveTo(-s * 0.02, hy - s * 0.2); c.quadraticCurveTo(-s * 0.2, hy - s * 0.42, -s * 0.36, hy - s * 0.22); c.quadraticCurveTo(-s * 0.18, hy - s * 0.3, -s * 0.06, hy - s * 0.15); c.closePath(); c.fill();
  c.restore();
}

/** The guard, facing `dir` (1 right, -1 left), feet at (x, y), his lantern held out on a short pole. */
function guard(c: CanvasRenderingContext2D, x: number, y: number, s: number, dir: number, t: number, turn: number): { lx: number; ly: number } {
  c.save();
  c.translate(x, y);
  c.scale(dir * (1 - turn * 0.6), 1);
  legs(c, s, 0, 0, '#3e2c22', -s * 0.3);
  const breath = Math.sin(t * 3) * s * 0.01;
  // the round maroon tunic and his belt
  c.fillStyle = '#7a2a30';
  c.beginPath(); c.ellipse(0, -s * 0.46 + breath, s * 0.22, s * 0.21, 0, 0, TAU); c.fill();
  c.fillStyle = '#2a1a12'; c.fillRect(-s * 0.21, -s * 0.38 + breath, s * 0.42, s * 0.05);
  c.fillStyle = css(GOLD); c.fillRect(-s * 0.03, -s * 0.385 + breath, s * 0.06, s * 0.06);
  // the face under an iron kettle hat, a big moustache
  const hy = -s * 0.8;
  c.fillStyle = '#f0c49a'; c.beginPath(); c.arc(0, hy, s * 0.17, 0, TAU); c.fill();
  c.fillStyle = '#1a1214'; c.beginPath(); c.arc(s * 0.08, hy - s * 0.02, s * 0.022, 0, TAU); c.fill();
  c.fillStyle = '#5a3a20';
  c.beginPath(); c.ellipse(s * 0.1, hy + s * 0.06, s * 0.09, s * 0.035, 0.2, 0, TAU); c.fill();
  c.fillStyle = '#5c606c';
  c.beginPath(); c.ellipse(0, hy - s * 0.1, s * 0.3, s * 0.06, 0, 0, TAU); c.fill();
  c.beginPath(); c.arc(0, hy - s * 0.1, s * 0.17, Math.PI, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(-s * 0.08, hy - s * 0.24, s * 0.05, s * 0.1);
  // the arm and the lantern on its pole
  const sw = Math.sin(t * 2.4) * 0.06;
  c.strokeStyle = '#7a2a30'; c.lineWidth = s * 0.08; c.lineCap = 'round';
  c.beginPath(); c.moveTo(s * 0.1, -s * 0.55); c.lineTo(s * 0.26, -s * 0.52); c.stroke();
  c.strokeStyle = '#3a2614'; c.lineWidth = s * 0.03;
  c.beginPath(); c.moveTo(s * 0.24, -s * 0.52); c.lineTo(s * 0.44, -s * 0.66); c.stroke();
  const lx = s * 0.46 + Math.sin(sw) * s * 0.05, ly = -s * 0.56;
  c.strokeStyle = '#2a2026'; c.lineWidth = s * 0.015;
  c.beginPath(); c.moveTo(s * 0.44, -s * 0.66); c.lineTo(lx, ly - s * 0.07); c.stroke();
  c.fillStyle = '#ffd88a'; c.beginPath(); c.roundRect(lx - s * 0.05, ly - s * 0.07, s * 0.1, s * 0.13, s * 0.02); c.fill();
  c.strokeStyle = '#3a2c20'; c.lineWidth = s * 0.02; c.stroke();
  c.restore();
  return { lx: x + dir * (1 - turn * 0.6) * lx, ly: y + ly };
}

/** The freed townsman, feet at (x, y): straw hair, a green tunic, arms up when `joy`. */
function townsman(c: CanvasRenderingContext2D, x: number, y: number, s: number, joy: number, ph: number, amp: number, sad: number): void {
  c.save();
  c.translate(x, y);
  legs(c, s, ph, amp, '#6a4a2a', -s * 0.3);
  c.fillStyle = '#3f7a3a';
  c.beginPath(); c.roundRect(-s * 0.16, -s * 0.6, s * 0.32, s * 0.34, s * 0.09); c.fill();
  c.fillStyle = '#8a5a2a'; c.fillRect(-s * 0.16, -s * 0.36, s * 0.32, s * 0.04);
  c.strokeStyle = '#3f7a3a'; c.lineWidth = s * 0.075; c.lineCap = 'round';
  for (const k of [-1, 1]) {
    c.beginPath(); c.moveTo(k * s * 0.12, -s * 0.54);
    c.lineTo(k * s * lerp(0.2, 0.26, joy), lerp(-s * 0.34, -s * 0.9, joy)); c.stroke();
  }
  const hy = -s * 0.79;
  c.fillStyle = '#f2c8a0'; c.beginPath(); c.arc(0, hy, s * 0.19, 0, TAU); c.fill();
  c.fillStyle = '#e0b040';
  c.beginPath(); c.arc(0, hy - s * 0.04, s * 0.2, Math.PI * 1.05, Math.PI * 1.95); c.fill();
  for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * s * 0.07, hy - s * 0.2); c.lineTo(i * s * 0.07 + s * 0.03, hy - s * 0.27); c.lineTo(i * s * 0.07 + s * 0.05, hy - s * 0.19); c.fill(); }
  c.fillStyle = '#1a1214';
  c.beginPath(); c.arc(-s * 0.06, hy, s * 0.022, 0, TAU); c.arc(s * 0.06, hy, s * 0.022, 0, TAU); c.fill();
  c.strokeStyle = '#7a3a20'; c.lineWidth = s * 0.02;
  c.beginPath();
  if (sad > 0.5) c.arc(0, hy + s * 0.11, s * 0.05, Math.PI + 0.4, TAU - 0.4);
  else c.arc(0, hy + s * 0.05, s * 0.07, 0.25, Math.PI - 0.25);
  c.stroke();
  c.restore();
}

function heart(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  c.moveTo(x, y + r * 0.9);
  c.bezierCurveTo(x - r * 1.4, y - r * 0.1, x - r * 0.6, y - r * 1.1, x, y - r * 0.35);
  c.bezierCurveTo(x + r * 0.6, y - r * 1.1, x + r * 1.4, y - r * 0.1, x, y + r * 0.9);
  c.fill();
}

export const DUNGEON_INTRO = sceneIntro({
  background: '#0c0a0e',
  dimColor: '10,8,12',
  scene(c, t, w, h, u, kit) {
    const dpr = kit.dpr;
    const portrait = h > w;
    const cx = w / 2;
    if (portrait) { BARREL = -205; CELL0 = -70; CELL1 = 130; GUARD = 285; ENTER = -520; BANNER = -150; TORCHES = [-250, 215]; }
    else { BARREL = -170; CELL0 = 40; CELL1 = 240; GUARD = 440; ENTER = -720; BANNER = -400; TORCHES = [-300, 330]; }
    const kx = portrait ? Math.min(0.98 * u, w / 760) : Math.min(w / 2 - 30 * u, 560 * u) / 540;
    const Z = portrait ? 1.12 * u : Math.max(kx, 0.78 * u);
    const fy = portrait ? h * 0.66 : h - 200 * u;
    const X = (v: number) => cx + v * kx;
    const S = 140 * Z;
    c.drawImage(backdrop(w, h, fy, Z, cx, kx, dpr), 0, 0, w, h);

    // torches on the wall, flickering, with their warm light on the stone
    for (const tx of TORCHES) {
      const x = X(tx), y = fy - 250 * Z;
      const fl = 1 + 0.08 * Math.sin(t * 13 + tx) + 0.05 * Math.sin(t * 29 + tx);
      const glow = c.createRadialGradient(x, y, 10 * Z, x, y, 260 * Z * fl);
      glow.addColorStop(0, 'rgba(255,170,70,0.32)'); glow.addColorStop(1, 'rgba(255,140,40,0)');
      c.fillStyle = glow; c.fillRect(x - 270 * Z, y - 270 * Z, 540 * Z, 540 * Z);
      c.fillStyle = '#3a2c24'; c.fillRect(x - 5 * Z, y, 10 * Z, 46 * Z);
      c.fillStyle = '#5c606c'; c.fillRect(x - 12 * Z, y + 30 * Z, 24 * Z, 8 * Z);
      flame(c, x, y + 2 * Z, 22 * Z * fl);
    }

    // the guard turns towards the knight, sweeps the floor with his lantern, turns away again
    const toLeft = t >= LOOK[0] && t < LOOK[1] + 0.1;
    const turn = Math.max(1 - Math.abs(t - LOOK[0]) / 0.08, 1 - Math.abs(t - LOOK[1] - 0.05) / 0.08, 0);
    const gdir = toLeft ? -1 : 1;
    const gx = X(GUARD) + Math.sin(t * 1.3) * 6 * Z;
    // the lantern's cone (drawn under the figures)
    const reach = toLeft ? lerp(90, 680, E.out(seg(t, LOOK[0] + 0.04, LOOK[0] + 0.32))) : 230;
    const lx = gx + gdir * S * 0.46, ly = fy - S * 0.56;
    const coneA = toLeft ? 0.85 : 0.55;
    const cone = c.createLinearGradient(lx, 0, lx + gdir * reach * kx, 0);
    cone.addColorStop(0, `rgba(255,226,140,${0.5 * coneA})`); cone.addColorStop(1, 'rgba(255,226,140,0)');
    c.fillStyle = cone;
    c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx + gdir * reach * kx, fy + 6 * Z); c.lineTo(lx + gdir * 50 * kx, fy + 6 * Z); c.closePath(); c.fill();
    c.fillStyle = `rgba(255,226,140,${0.14 * coneA})`;
    c.beginPath(); c.ellipse(lx + gdir * reach * kx * 0.55, fy + 8 * Z, reach * kx * 0.42, 9 * Z, 0, 0, TAU); c.fill();

    // the cell's townsman: waits sadly, then steps out and hops with joy
    const free = seg(t, FREE, FREE + 0.3);
    const tx0 = X((CELL0 + CELL1) / 2 + 20), tx1 = X(CELL1 + 70);
    const hop = t > FREE + 0.3 ? Math.abs(Math.sin((t - FREE - 0.3) * 8)) * 26 * Z * (1 - seg(t, 3.4, 4)) : 0;
    const joy = E.out(seg(t, FREE + 0.25, FREE + 0.4));
    townsman(c, lerp(tx0, tx1, E.inOut(free)), fy - hop, S * 0.92, joy, t * 14, free > 0 && free < 1 ? 1 : 0, t < GATE[0] ? 1 : 0);

    // the gate: iron bars with gold rivets, rising into the arch once the key turns
    const x0 = X(CELL0), x1 = X(CELL1), gh = 230 * Z * 0.82;
    const lift = E.inOut(seg(t, GATE[0], GATE[1]));
    const jig = t > KEY && t < GATE[0] ? Math.sin(t * 80) * 2 * Z : 0;
    c.save();
    c.beginPath(); c.rect(x0 - 10 * Z, fy - 260 * Z, x1 - x0 + 20 * Z, 262 * Z); c.clip();
    c.translate(jig, -lift * gh * 0.92);
    const n = 5;
    for (let i = 0; i <= n; i++) {
      const bx = lerp(x0 + 6 * Z, x1 - 6 * Z, i / n);
      c.fillStyle = '#2a2a32'; c.fillRect(bx - 6 * Z, fy - gh, 12 * Z, gh);
      c.fillStyle = '#6a6e7a'; c.fillRect(bx - 4 * Z, fy - gh, 5 * Z, gh);
      c.fillStyle = '#2a2a32';
      c.beginPath(); c.moveTo(bx - 7 * Z, fy); c.lineTo(bx + 7 * Z, fy); c.lineTo(bx, fy + 10 * Z); c.closePath(); c.fill();
    }
    for (const k of [0.25, 0.65]) {
      const by = fy - gh * k;
      c.fillStyle = '#34343e'; c.fillRect(x0, by - 6 * Z, x1 - x0, 12 * Z);
      for (let i = 0; i <= n; i++) rivet(c, lerp(x0 + 6 * Z, x1 - 6 * Z, i / n), by, 3.5 * Z);
    }
    // the lock plate
    const lkx = (x0 + x1) / 2, lky = fy - gh * 0.45;
    c.fillStyle = '#4a3a20'; c.beginPath(); c.roundRect(lkx - 16 * Z, lky - 20 * Z, 32 * Z, 40 * Z, 5 * Z); c.fill();
    c.fillStyle = css(GOLD); c.beginPath(); c.roundRect(lkx - 12 * Z, lky - 16 * Z, 24 * Z, 32 * Z, 4 * Z); c.fill();
    c.fillStyle = INK; c.beginPath(); c.arc(lkx, lky - 3 * Z, 4 * Z, 0, TAU); c.fill(); c.fillRect(lkx - 2 * Z, lky - 3 * Z, 4 * Z, 11 * Z);
    c.restore();

    // the barrel the knight hides behind
    const kxPos = t < ARRIVE ? lerp(ENTER, BARREL - 12, seg(t, 0.85, ARRIVE)) : t < SNEAK[0] ? BARREL - 12 : lerp(BARREL - 12, CELL0 + 20, E.inOut(seg(t, SNEAK[0], SNEAK[1])));
    const hiding = t >= ARRIVE && t < SNEAK[0];
    const crouch = hiding ? 0.35 + 1.25 * E.out(seg(t, ARRIVE, ARRIVE + 0.12)) * (1 - seg(t, SNEAK[0] - 0.08, SNEAK[0])) : 0.35;
    const walking = (t > 0.85 && t < ARRIVE) || (t > SNEAK[0] && t < SNEAK[1]);
    const peek = hiding ? Math.sin(t * 6) : 0;
    const kb = walking ? Math.abs(Math.sin(t * 9)) * 5 * Z : 0;
    const behind = t < SNEAK[0] + 0.1;
    if (behind) knight(c, X(kxPos), fy - kb, S, crouch, t * 9, walking ? 1 : 0, peek);
    barrel(c, X(BARREL), fy, Z, dpr);
    if (!behind) knight(c, X(kxPos), fy - kb, S, crouch, t * 9, walking ? 1 : 0, 0);

    // the guard himself
    guard(c, gx, fy, S * 1.02, gdir, t, turn);

    // the key: it glints in the lock and turns with a click of sparks
    const ks = t - KEY;
    if (ks > -0.12 && ks < 0.5) {
      const kp = seg(t, KEY - 0.12, KEY + 0.1);
      const kx2 = (x0 + x1) / 2 - 4 * Z, ky2 = fy - gh * 0.45;
      c.lineWidth = 7 * Z; c.strokeStyle = INK; keyShape(c, kx2 - 22 * Z, ky2, 26 * Z, kp * Math.PI / 2);
      c.lineWidth = 4 * Z; c.strokeStyle = '#f2cf6a'; keyShape(c, kx2 - 22 * Z, ky2, 26 * Z, kp * Math.PI / 2);
      const sp = seg(t, KEY + 0.08, KEY + 0.45);
      if (sp > 0 && sp < 1) {
        c.fillStyle = `rgba(255,226,140,${1 - sp})`;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU;
          c.beginPath(); c.arc(kx2 + Math.cos(a) * 40 * Z * sp, ky2 + Math.sin(a) * 40 * Z * sp, 4 * Z * (1 - sp) + 1, 0, TAU); c.fill();
        }
      }
    }
    // the gate's dust as it rises, and hearts over the freed townsman
    const ds = seg(t, GATE[0], GATE[1] + 0.4);
    if (ds > 0 && ds < 1) {
      const r = introRng(11);
      for (let i = 0; i < 10; i++) {
        c.fillStyle = `rgba(200,190,170,${0.5 * (1 - ds)})`;
        c.beginPath(); c.arc(lerp(x0, x1, r()), fy - 4 * Z - ds * 30 * Z * r(), (8 + r() * 12) * Z * (0.5 + ds), 0, TAU); c.fill();
      }
    }
    const hs = t - FREE - 0.25;
    if (hs > 0) {
      const r = introRng(5);
      for (let i = 0; i < 6; i++) {
        const life = 0.9 + r() * 0.5, s0 = i * 0.12;
        const p = (hs - s0) / life;
        if (p < 0 || p > 1) continue;
        c.fillStyle = i % 2 ? `rgba(232,72,90,${1 - p})` : `rgba(255,210,90,${1 - p})`;
        heart(c, tx1 + (r() - 0.5) * 80 * Z + Math.sin(p * 8) * 8 * Z, fy - S * 1.1 - p * 110 * Z, (9 + r() * 6) * Z);
      }
    }
    // dust motes drifting in the torchlight
    const m = introRng(77);
    for (let i = 0; i < 24; i++) {
      const x = (m() * w + t * (8 + m() * 10) * u) % w, y = fy - m() * (fy * 0.8) + Math.sin(t + i) * 6 * u;
      c.fillStyle = `rgba(255,220,160,${0.15 + 0.2 * m()})`;
      c.fillRect(x, y, 2 * u, 2 * u);
    }
  },
});
