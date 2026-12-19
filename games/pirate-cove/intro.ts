// Pirate Cove's boot intro (src/core/intro-kit.ts `sceneIntro`): a bright sea full of islands, seen
// from the side. The black-sailed pirate ship sails in on the swell, heels over as its broadside
// fires at a floating target raft, the raft bursts into planks and splashes, and a treasure chest
// bobs up and opens in a gold glow, coins flying; then the Pirate Cove logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const TAU = Math.PI * 2;
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const SHOTS = [1.45, 1.57, 1.69];    // the three guns fire
const FLIGHT = 0.36;
const HIT = SHOTS[2] + FLIGHT;      // the raft bursts
const CHEST = HIT + 0.3;            // the chest bobs up
const OPEN = CHEST + 0.45;

// the sky, the far islands and the sea's base, painted once per size
let view: { key: string; canvas: HTMLCanvasElement } | null = null;
function backdrop(w: number, h: number, u: number, hy: number): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(h)}`;
  if (view?.key === key) return view.canvas;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
  const c = cv.getContext('2d')!;
  const sky = c.createLinearGradient(0, 0, 0, hy);
  sky.addColorStop(0, '#3aa8e8'); sky.addColorStop(0.7, '#8fd8ff'); sky.addColorStop(1, '#d8f3ff');
  c.fillStyle = sky; c.fillRect(0, 0, w, hy);
  // the sun's glow high on the left
  const sun = c.createRadialGradient(w * 0.2, hy * 0.25, 0, w * 0.2, hy * 0.25, 260 * u);
  sun.addColorStop(0, 'rgba(255,255,240,0.9)'); sun.addColorStop(0.15, 'rgba(255,250,220,0.6)'); sun.addColorStop(1, 'rgba(255,250,220,0)');
  c.fillStyle = sun; c.fillRect(0, 0, w, hy);
  const sea = c.createLinearGradient(0, hy, 0, h);
  sea.addColorStop(0, '#4cc6ea'); sea.addColorStop(0.35, '#1e8fc8'); sea.addColorStop(1, '#0f4f80');
  c.fillStyle = sea; c.fillRect(0, hy, w, h - hy);
  // far islands: green humps with a sandy rim and a palm or two
  const r = introRng(14);
  const isles = [[0.08, 120, 46], [0.34, 70, 26], [0.62, 160, 58], [0.93, 90, 34]];
  for (const [fx, iw, ih] of isles) {
    const x = w * fx, ww = iw * u, hh = ih * u;
    c.fillStyle = '#f0dc9a';
    c.beginPath(); c.ellipse(x, hy, ww * 1.08, 6 * u, 0, 0, TAU); c.fill();
    c.fillStyle = '#3f9a5a';
    c.beginPath(); c.ellipse(x, hy, ww, hh, 0, Math.PI, TAU); c.fill();
    c.fillStyle = '#5ab86a';
    c.beginPath(); c.ellipse(x - ww * 0.2, hy - hh * 0.2, ww * 0.55, hh * 0.7, 0, Math.PI, TAU); c.fill();
    for (let p = 0; p < 2; p++) {
      const px = x + (r() - 0.5) * ww, top = hy - hh - (14 + r() * 18) * u;
      c.strokeStyle = '#7a5430'; c.lineWidth = 3 * u; c.lineCap = 'round';
      c.beginPath(); c.moveTo(px, hy - hh * 0.6); c.quadraticCurveTo(px + 6 * u, (top + hy - hh) / 2, px + 3 * u, top); c.stroke();
      c.strokeStyle = '#2f8a44'; c.lineWidth = 4 * u;
      for (const a of [-2.6, -2.0, -1.1, -0.5]) {
        c.beginPath(); c.moveTo(px + 3 * u, top); c.quadraticCurveTo(px + 3 * u + Math.cos(a) * 14 * u, top + Math.sin(a) * 8 * u, px + 3 * u + Math.cos(a) * 22 * u, top + 8 * u); c.stroke();
      }
    }
  }
  c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(0, hy - 1, w, 2);
  view = { key, canvas: cv };
  return cv;
}

function cloud(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  c.fillStyle = 'rgba(255,255,255,0.92)';
  c.beginPath();
  c.arc(x, y, 24 * s, 0, TAU); c.arc(x + 28 * s, y - 10 * s, 30 * s, 0, TAU); c.arc(x + 60 * s, y, 22 * s, 0, TAU);
  c.fill();
  c.fillRect(x, y, 60 * s, 22 * s);
}

/** The pirate ship side-on, bow to the right, its waterline at y = 0; `k` px per unit (100 units long). */
function ship(c: CanvasRenderingContext2D, k: number, t: number, recoil: number): void {
  c.lineJoin = 'round';
  // masts and black sails, billowing
  const masts = [[-22, 82], [8, 96], [34, 70]];
  for (const [mx, mh] of masts) {
    c.fillStyle = '#5a3215'; c.fillRect((mx - 1.4) * k, -mh * k, 2.8 * k, mh * k);
    for (const [y0, y1, wd] of [[-mh + 6, -mh * 0.62, mh * 0.26], [-mh * 0.58, -mh * 0.2 - 4, mh * 0.34]]) {
      const bil = (3 + Math.sin(t * 2.4 + mx) * 1.2) * k;
      c.fillStyle = '#1c1c24';
      c.beginPath();
      c.moveTo((mx - wd) * k, y0 * k); c.lineTo((mx + wd) * k, y0 * k);
      c.quadraticCurveTo((mx + wd) * k + bil, (y0 + y1) / 2 * k, (mx + wd) * k, y1 * k);
      c.lineTo((mx - wd) * k, y1 * k);
      c.quadraticCurveTo((mx - wd) * k + bil, (y0 + y1) / 2 * k, (mx - wd) * k, y0 * k);
      c.closePath(); c.fill();
      c.strokeStyle = '#3a3a48'; c.lineWidth = 1.2 * k; c.stroke();
      c.fillStyle = '#6a5a3a'; c.fillRect((mx - wd - 1) * k, (y0 - 1.2) * k, (wd * 2 + 2) * k, 1.6 * k);
    }
  }
  // a black pennant with a gold star on the main mast
  const fw = Math.sin(t * 7) * 2 * k;
  c.fillStyle = '#1c1c24';
  c.beginPath(); c.moveTo(9.4 * k, -96 * k); c.lineTo(26 * k, -92 * k + fw); c.lineTo(9.4 * k, -86 * k); c.closePath(); c.fill();
  c.fillStyle = '#e8c068'; c.beginPath(); c.arc(15 * k, -91.5 * k + fw * 0.5, 1.8 * k, 0, TAU); c.fill();
  // rigging
  c.strokeStyle = 'rgba(40,24,10,0.7)'; c.lineWidth = 0.8 * k;
  c.beginPath(); c.moveTo(-48 * k, -12 * k); c.lineTo(-22 * k, -82 * k); c.lineTo(8 * k, -96 * k); c.lineTo(34 * k, -70 * k); c.lineTo(62 * k, -14 * k); c.stroke();
  // the hull: dark timber with a gold rail, a raised stern and a bowsprit
  const hull = new Path2D();
  hull.moveTo(-50 * k, -22 * k); hull.lineTo(-36 * k, -22 * k); hull.lineTo(-34 * k, -14 * k);
  hull.lineTo(36 * k, -14 * k); hull.lineTo(48 * k, -20 * k);
  hull.quadraticCurveTo(48 * k, 0, 30 * k, 6 * k); hull.lineTo(-38 * k, 6 * k);
  hull.quadraticCurveTo(-50 * k, 2 * k, -50 * k, -22 * k);
  hull.closePath();
  const hg = c.createLinearGradient(0, -22 * k, 0, 6 * k);
  hg.addColorStop(0, '#6b3d1c'); hg.addColorStop(1, '#2e1a0c');
  c.fillStyle = hg; c.fill(hull);
  c.strokeStyle = '#1b1006'; c.lineWidth = 1.6 * k; c.stroke(hull);
  c.strokeStyle = '#c9973a'; c.lineWidth = 1.6 * k;
  c.beginPath(); c.moveTo(-50 * k, -20 * k); c.lineTo(-36 * k, -20 * k); c.lineTo(-34 * k, -12 * k); c.lineTo(37 * k, -12 * k); c.lineTo(47 * k, -18 * k); c.stroke();
  c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 0.8 * k;
  for (const y of [-6, 0]) { c.beginPath(); c.moveTo(-46 * k, y * k); c.lineTo(42 * k, y * k); c.stroke(); }
  c.strokeStyle = '#5a3215'; c.lineWidth = 2 * k;
  c.beginPath(); c.moveTo(46 * k, -18 * k); c.lineTo(64 * k, -26 * k); c.stroke();
  // the stern windows
  c.fillStyle = '#ffd88a';
  for (const y of [-18, -12]) c.fillRect(-47 * k, y * k, 4 * k, 3 * k);
  // the gun ports, their muzzles pushed in by the recoil
  for (let i = 0; i < 3; i++) {
    const px = (-12 + i * 16) * k, py = -8 * k;
    c.fillStyle = '#c9973a'; c.fillRect(px - 3.4 * k, py - 3.4 * k, 6.8 * k, 6.8 * k);
    c.fillStyle = '#120a04'; c.fillRect(px - 2.6 * k, py - 2.6 * k, 5.2 * k, 5.2 * k);
    c.fillStyle = '#2a2a30'; c.fillRect(px - 1.5 * k, py - 1.5 * k + (1 - recoil) * 0, 3 * k, 3 * k);
  }
}

export const PIRATE_COVE_INTRO = sceneIntro({
  background: '#0f2740',
  dimColor: '8,20,34',
  scene(c, t, w, h, u) {
    const portrait = h > w;
    const hy = Math.round(h * (portrait ? 0.4 : 0.38));
    c.drawImage(backdrop(w, h, u, hy), 0, 0, w, h);
    // clouds drifting
    for (let i = 0; i < 4; i++) {
      const x = ((i * 0.31 + t * 0.012) % 1.2) * w * 1.1 - 0.15 * w;
      cloud(c, x, hy * (0.2 + 0.17 * (i % 3)), (0.8 + 0.3 * (i % 2)) * u);
    }
    // gulls
    c.strokeStyle = 'rgba(40,60,80,0.8)'; c.lineWidth = 2.4 * u; c.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const gx = ((0.2 + i * 0.27 + t * 0.03) % 1) * w, gy = hy * (0.35 + 0.15 * i) + Math.sin(t * 2 + i) * 6 * u;
      const fl = Math.sin(t * 9 + i * 2) * 5 * u;
      c.beginPath(); c.moveTo(gx - 12 * u, gy - fl); c.quadraticCurveTo(gx - 5 * u, gy - 7 * u, gx, gy); c.quadraticCurveTo(gx + 5 * u, gy - 7 * u, gx + 12 * u, gy - fl); c.stroke();
    }
    // the swell: bands of lighter water rolling by
    for (let b = 0; b < 7; b++) {
      const y0 = hy + (b + 1) * (h - hy) * 0.11 * (1 + b * 0.18);
      if (y0 > h) break;
      c.strokeStyle = `rgba(255,255,255,${0.18 + b * 0.03})`; c.lineWidth = (1.5 + b * 0.7) * u;
      c.beginPath();
      for (let x = -20; x <= w + 20; x += 16 * u) {
        const y = y0 + Math.sin(x / ((60 + b * 20) * u) + t * (1.4 + b * 0.2) + b) * (2 + b) * u;
        if (x < 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
    }

    const waterY = Math.round(h * (portrait ? 0.6 : 0.64));
    const k = (portrait ? 3.4 : 3.6) * u;
    // the ship sails in and slows to fire, then makes for the chest
    const sx = lerp(-0.35 * w, w * (portrait ? 0.3 : 0.32), E.out(seg(t, 0, 1.6))) + 70 * u * E.inOut(seg(t, OPEN, OPEN + 2));
    const bob = Math.sin(t * 2.1) * 4 * u;
    const fired = SHOTS.reduce((m, s0) => Math.max(m, t >= s0 ? 1 - seg(t, s0, s0 + 0.4) : 0), 0);
    const heel = Math.sin(t * 1.7) * 0.025 - 0.06 * fired;
    // the target raft: a ring of barrels under a red and white bullseye board
    const tx = w * (portrait ? 0.8 : 0.76), tyW = waterY + 12 * u;
    const rbob = Math.sin(t * 2.6 + 1) * 4 * u;
    if (t < HIT) {
      c.save(); c.translate(tx, tyW + rbob); c.rotate(Math.sin(t * 2) * 0.05);
      const s = (portrait ? 1.6 : 1.4) * u;
      c.fillStyle = '#7a5430'; c.fillRect(-46 * s, -8 * s, 92 * s, 12 * s);
      for (const bx of [-34, -12, 10, 32]) {
        c.fillStyle = '#8a5a2a'; c.fillRect((bx - 9) * s, -26 * s, 18 * s, 22 * s);
        c.fillStyle = '#3a3f47'; c.fillRect((bx - 9) * s, -22 * s, 18 * s, 3 * s); c.fillRect((bx - 9) * s, -11 * s, 18 * s, 3 * s);
      }
      c.fillStyle = '#5a3215'; c.fillRect(-3 * s, -90 * s, 6 * s, 66 * s);
      for (const [rad, col] of [[30, '#f4ecd2'], [23, '#c8332a'], [16, '#f4ecd2'], [9, '#c8332a']] as const) {
        c.fillStyle = col; c.beginPath(); c.arc(0, -84 * s, rad * s, 0, TAU); c.fill();
      }
      c.strokeStyle = '#2e1a0c'; c.lineWidth = 2 * s; c.beginPath(); c.arc(0, -84 * s, 30 * s, 0, TAU); c.stroke();
      c.restore();
    }

    // the ship
    c.save();
    c.translate(sx, waterY + bob); c.rotate(heel);
    ship(c, k, t, fired);
    c.restore();
    // foam at the bow and along the waterline
    c.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 9; i++) {
      const fx = sx + (-44 + i * 11) * k, fy = waterY + bob + 6 * k + Math.sin(t * 6 + i) * 2 * u;
      c.beginPath(); c.ellipse(fx, fy, 7 * k * 0.6, 2.2 * k * 0.6, 0, 0, TAU); c.fill();
    }

    // the broadside: muzzle flashes, smoke puffs, balls on their arcs
    SHOTS.forEach((s0, i) => {
      const q = t - s0;
      if (q < 0) return;
      const mx = sx + (-12 + i * 16) * k + 4 * k, my = waterY + bob - 8 * k;
      if (q < 0.12) {
        c.fillStyle = `rgba(255,220,120,${1 - q / 0.12})`;
        c.beginPath(); c.arc(mx + 6 * k, my, 6 * k * (0.6 + q * 5), 0, TAU); c.fill();
      }
      const sm = seg(q, 0, 1.4);
      if (sm < 1) {
        c.fillStyle = `rgba(240,240,240,${0.8 * (1 - sm)})`;
        for (let j = 0; j < 3; j++) {
          c.beginPath(); c.arc(mx + (8 + j * 7 + sm * 40) * k * 0.6, my - sm * 30 * u - j * 4 * u, (5 + j * 2 + sm * 14) * k * 0.6, 0, TAU); c.fill();
        }
      }
      const fq = q / FLIGHT;
      if (fq < 1) {
        const bx = lerp(mx + 6 * k, tx + (i - 1) * 24 * u, fq), by = lerp(my, tyW - 90 * u, fq) - Math.sin(Math.PI * fq) * 70 * u;
        c.fillStyle = '#1a1a20'; c.beginPath(); c.arc(bx, by, 4.5 * u * (portrait ? 1.3 : 1), 0, TAU); c.fill();
      }
    });

    // the raft bursts: planks and barrel staves fly, water splashes up
    const hq = t - HIT;
    if (hq > 0 && hq < 1.3) {
      const fl = 1 - seg(hq, 0, 0.2);
      if (fl > 0) {
        c.fillStyle = `rgba(255,236,170,${0.9 * fl})`;
        c.beginPath(); c.arc(tx, tyW - 80 * u, 100 * u * (1.4 - fl), 0, TAU); c.fill();
      }
      const r = introRng(19);
      for (let i = 0; i < 16; i++) {
        const a = -Math.PI * (0.1 + r() * 0.8), v = (200 + r() * 380) * u, life = 0.8 + r() * 0.4;
        if (hq > life) continue;
        const x = tx + Math.cos(a) * v * hq, y = tyW - 70 * u + Math.sin(a) * v * hq + 900 * u * hq * hq;
        if (y > tyW + 10 * u) continue;
        c.save(); c.translate(x, y); c.rotate(hq * (5 + r() * 8));
        c.fillStyle = i % 3 === 0 ? '#c8332a' : i % 3 === 1 ? '#f4ecd2' : '#8a5a2a';
        c.fillRect(-12 * u, -4 * u, 24 * u, 8 * u);
        c.restore();
      }
      // a column of spray
      const sp = seg(hq, 0, 0.9);
      c.fillStyle = `rgba(255,255,255,${0.85 * (1 - sp)})`;
      for (let j = -3; j <= 3; j++) {
        const hgt = (130 - Math.abs(j) * 26) * u * Math.sin(Math.PI * Math.min(1, sp * 1.3));
        c.beginPath(); c.ellipse(tx + j * 20 * u, tyW - hgt / 2, 12 * u, hgt / 2 + 2, 0, 0, TAU); c.fill();
      }
    }

    // the treasure chest bobs up, opens in a gold glow, coins fly
    if (t > CHEST) {
      const up = E.outBack(seg(t, CHEST, CHEST + 0.4));
      const s = (portrait ? 1.8 : 1.5) * u;
      const cx = tx, cy = tyW + 6 * s + (1 - up) * 40 * u + rbob;
      const open = E.outBack(seg(t, OPEN, OPEN + 0.3));
      const glow = seg(t, OPEN, OPEN + 0.3);
      if (glow > 0) {
        const pulse = 0.85 + 0.15 * Math.sin(t * 6);
        const rg = c.createRadialGradient(cx, cy - 30 * s, 0, cx, cy - 30 * s, 130 * s * pulse);
        rg.addColorStop(0, `rgba(255,224,120,${0.75 * glow})`); rg.addColorStop(1, 'rgba(255,224,120,0)');
        c.fillStyle = rg; c.fillRect(cx - 140 * s, cy - 170 * s, 280 * s, 280 * s);
      }
      c.save(); c.translate(cx, cy); c.rotate(Math.sin(t * 2.4) * 0.06);
      // the chest's body
      c.fillStyle = '#7a4a1e'; c.fillRect(-28 * s, -26 * s, 56 * s, 28 * s);
      c.fillStyle = '#c9973a'; c.fillRect(-28 * s, -26 * s, 56 * s, 4 * s); c.fillRect(-20 * s, -26 * s, 5 * s, 28 * s); c.fillRect(15 * s, -26 * s, 5 * s, 28 * s);
      if (open > 0.2) { c.fillStyle = '#ffd84a'; c.beginPath(); c.ellipse(0, -26 * s, 24 * s, 6 * s * Math.min(1, open), 0, 0, TAU); c.fill(); }
      // the lid, swinging open about its back edge
      c.save(); c.translate(-28 * s, -26 * s); c.rotate(-1.9 * open);
      c.fillStyle = '#8a5a2a';
      c.beginPath(); c.moveTo(0, 0); c.lineTo(56 * s, 0); c.quadraticCurveTo(56 * s, -18 * s, 28 * s, -18 * s); c.quadraticCurveTo(0, -18 * s, 0, 0); c.closePath(); c.fill();
      c.fillStyle = '#c9973a'; c.fillRect(8 * s, -16 * s, 5 * s, 16 * s); c.fillRect(43 * s, -16 * s, 5 * s, 16 * s);
      c.restore();
      c.fillStyle = '#ffe08a'; c.fillRect(-4 * s, -20 * s, 8 * s, 8 * s);
      c.restore();
      // the water lapping round it
      c.fillStyle = '#1e8fc8'; c.fillRect(cx - 40 * s, cy + 2 * s, 80 * s, 14 * s);
      c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.ellipse(cx, cy + 3 * s, 38 * s, 4 * s, 0, 0, TAU); c.fill();
      // coins
      const cq = t - OPEN;
      if (cq > 0) {
        const r = introRng(5);
        for (let i = 0; i < 14; i++) {
          const a = -Math.PI / 2 + (r() - 0.5) * 1.6, v = (260 + r() * 260) * u, life = 1.1 + r() * 0.5;
          const q = cq % life;
          const x = cx + Math.cos(a) * v * q, y = cy - 30 * s + Math.sin(a) * v * q + 700 * u * q * q;
          if (y > cy + 10 * s) continue;
          const turn = Math.abs(Math.cos(t * 9 + i));
          c.fillStyle = '#ffd84a'; c.beginPath(); c.ellipse(x, y, 7 * s * turn + 1, 7 * s, 0, 0, TAU); c.fill();
          c.strokeStyle = '#b8862a'; c.lineWidth = 1.5 * s; c.stroke();
        }
      }
    }
  },
});
