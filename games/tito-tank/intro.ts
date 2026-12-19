// Tito's Tank's boot intro (src/core/intro-kit.ts `sceneIntro`): a sunny range of rolling hills,
// a wind pennant flapping on the middle one. The teal tank raises its barrel, its power ring fills
// from gold to coral, it fires with a kick and a puff, the shell lobs high over the hill along its
// dotted trail and smacks a bullseye target dead centre, which bursts into confetti and splinters.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const TAU = Math.PI * 2;
const INK = '#13233f';
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

const AIM = [0.9, 1.5] as const;       // the barrel rises
const CHARGE = [1.4, 1.95] as const;   // the power ring fills
const FIRE = 1.95;
const HIT = 2.85;

interface Land { gy: number; tx: number; bx: number; ground: (x: number) => number }

function land(w: number, h: number, u: number): Land {
  const wide = w > h;
  const gy = wide ? h * 0.74 : h * 0.66;
  const tx = w * (wide ? 0.16 : 0.18), bx = w * (wide ? 0.83 : 0.8), mx = w * 0.5;
  const G = (x: number, m: number, s: number) => Math.exp(-(((x - m) / s) ** 2));
  const ground = (x: number) => gy - u * (70 * G(x, tx, 160 * u) + (wide ? 170 : 150) * G(x, mx, (wide ? 190 : 150) * u) + 90 * G(x, bx, 150 * u)) - 8 * u * Math.sin(x / (60 * u));
  return { gy, tx, bx, ground };
}

function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    i ? c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath(); c.fillStyle = fill; c.fill();
}

/** Sky, sun, far mountains and the hills with their trees, painted once per size. */
let bgCache: { key: string; cv: HTMLCanvasElement } | null = null;
function backdrop(w: number, h: number, u: number, L: Land): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(h)}`;
  if (bgCache?.key === key) return bgCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
  const c = cv.getContext('2d')!;
  const sky = c.createLinearGradient(0, 0, 0, L.gy);
  sky.addColorStop(0, '#6fb6e8'); sky.addColorStop(0.7, '#bfe0f2'); sky.addColorStop(1, '#f2e6c8');
  c.fillStyle = sky; c.fillRect(0, 0, w, h);
  const sx = w * 0.72, sy = L.gy - 420 * u;
  const sun = c.createRadialGradient(sx, sy, 10 * u, sx, sy, 220 * u);
  sun.addColorStop(0, 'rgba(255,250,220,1)'); sun.addColorStop(0.2, 'rgba(255,240,190,0.8)'); sun.addColorStop(1, 'rgba(255,230,170,0)');
  c.fillStyle = sun; c.fillRect(0, 0, w, h);
  // two mountain ranges
  for (const [col, base, amp, seed] of [['#a8bfd8', 150, 160, 3], ['#8aa6c4', 90, 110, 9]] as const) {
    const r = introRng(seed);
    c.fillStyle = col;
    c.beginPath(); c.moveTo(0, L.gy);
    let x = -60 * u;
    while (x < w + 60 * u) {
      c.lineTo(x, L.gy - base * u); x += (80 + r() * 90) * u;
      c.lineTo(x, L.gy - (base + amp * (0.5 + r() * 0.5)) * u); x += (80 + r() * 90) * u;
    }
    c.lineTo(w, L.gy); c.closePath(); c.fill();
  }
  // the hills: soil with a grass lip
  c.beginPath(); c.moveTo(0, h);
  for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, L.ground(x));
  c.lineTo(w, h); c.closePath();
  const soil = c.createLinearGradient(0, L.gy - 150 * u, 0, h);
  soil.addColorStop(0, '#8a6038'); soil.addColorStop(1, '#5a3a20');
  c.fillStyle = soil; c.fill();
  const r = introRng(12);
  c.fillStyle = 'rgba(60,35,15,0.35)';
  for (let i = 0; i < (w * h) / 2500; i++) {
    const x = r() * w, y = L.ground(x) + 30 * u + r() * (h - L.gy + 120 * u);
    c.beginPath(); c.ellipse(x, y, (6 + r() * 10) * u, (3 + r() * 5) * u, 0, 0, TAU); c.fill();
  }
  c.strokeStyle = '#3f9a3c'; c.lineWidth = 16 * u; c.lineJoin = 'round';
  c.beginPath(); for (let x = 0; x <= w + 8; x += 8) (x ? c.lineTo(x, L.ground(x) + 6 * u) : c.moveTo(x, L.ground(x) + 6 * u)); c.stroke();
  c.strokeStyle = '#69c45a'; c.lineWidth = 5 * u;
  c.beginPath(); for (let x = 0; x <= w + 8; x += 8) (x ? c.lineTo(x, L.ground(x)) : c.moveTo(x, L.ground(x))); c.stroke();
  // round trees here and there, clear of the tank and the target
  for (let i = 0; i < 9; i++) {
    const x = w * (0.04 + r() * 0.92);
    if (Math.abs(x - L.tx) < 110 * u || Math.abs(x - L.bx) < 90 * u || Math.abs(x - w / 2) < 50 * u) continue;
    const y = L.ground(x) + 4 * u, k = (0.8 + r() * 0.5) * u;
    c.fillStyle = '#6a4a2a'; c.fillRect(x - 3 * k, y - 26 * k, 6 * k, 26 * k);
    c.fillStyle = '#2f8a3c'; c.beginPath(); c.arc(x, y - 36 * k, 20 * k, 0, TAU); c.fill();
    c.fillStyle = '#4fb04a'; c.beginPath(); c.arc(x - 6 * k, y - 42 * k, 11 * k, 0, TAU); c.fill();
  }
  bgCache = { key, cv };
  return cv;
}

/** The teal tank (the emblem's), its treads on the ground at (0, 0), barrel at `aim` radians up from level. */
function tank(c: CanvasRenderingContext2D, s: number, aim: number, kick: number): void {
  c.save(); c.translate(0, -36 * s); c.rotate(-aim);
  c.translate(-kick * 8 * s, 0);
  c.fillStyle = INK; c.beginPath(); c.roundRect(-2 * s, -7 * s, 56 * s, 14 * s, 6 * s); c.fill();
  c.fillStyle = '#5b6476'; c.beginPath(); c.roundRect(0, -4.5 * s, 52 * s, 9 * s, 4 * s); c.fill();
  c.fillStyle = '#9aa3b5'; c.fillRect(2 * s, -4 * s, 46 * s, 2.5 * s);
  c.restore();
  c.fillStyle = INK; c.beginPath(); c.roundRect(-58 * s, -12 * s, 116 * s, 28 * s, 14 * s); c.fill();
  c.fillStyle = '#2b313c'; c.beginPath(); c.roundRect(-55 * s, -9 * s, 110 * s, 22 * s, 11 * s); c.fill();
  for (let k = 0; k < 6; k++) { c.fillStyle = '#8a93a4'; c.beginPath(); c.arc((-42 + k * 16.8) * s, 2 * s, 6 * s, 0, TAU); c.fill(); }
  const hg = c.createLinearGradient(0, -30 * s, 0, -10 * s);
  hg.addColorStop(0, '#7fe6ee'); hg.addColorStop(0.45, '#22b8c8'); hg.addColorStop(1, '#137480');
  c.fillStyle = INK; c.beginPath(); c.moveTo(-50 * s, -32 * s); c.lineTo(50 * s, -32 * s); c.lineTo(63 * s, -12 * s); c.lineTo(-63 * s, -12 * s); c.closePath(); c.fill();
  c.fillStyle = hg; c.beginPath(); c.moveTo(-48 * s, -30 * s); c.lineTo(48 * s, -30 * s); c.lineTo(59 * s, -14 * s); c.lineTo(-59 * s, -14 * s); c.closePath(); c.fill();
  c.fillStyle = INK; c.beginPath(); c.ellipse(0, -30 * s, 30 * s, 21 * s, 0, Math.PI, 0); c.fill();
  c.fillStyle = hg; c.beginPath(); c.ellipse(0, -30 * s, 27 * s, 18 * s, 0, Math.PI, 0); c.fill();
  c.fillStyle = '#137480'; c.beginPath(); c.ellipse(-4 * s, -46 * s, 10 * s, 4 * s, 0, 0, TAU); c.fill();
  star(c, -32 * s, -22 * s, 6 * s, '#ffffff');
}

/** The bullseye on its post, the board facing left; `spin` turns it edge-on. */
function target(c: CanvasRenderingContext2D, x: number, y: number, k: number, spin: number): void {
  c.fillStyle = '#6a4a2a'; c.strokeStyle = INK; c.lineWidth = 2.5 * k;
  c.beginPath(); c.rect(x - 4 * k, y - 70 * k, 8 * k, 70 * k); c.fill(); c.stroke();
  c.save(); c.translate(x, y - 84 * k); c.scale(Math.max(0.08, Math.cos(spin)), 1);
  for (const [r, col] of [[40, '#ffffff'], [36, '#f2545b'], [27, '#ffffff'], [18, '#f2545b'], [9, '#ffd23f']] as const) {
    c.fillStyle = col; c.beginPath(); c.arc(0, 0, r * k, 0, TAU); c.fill();
  }
  c.lineWidth = 3 * k; c.strokeStyle = INK; c.beginPath(); c.arc(0, 0, 40 * k, 0, TAU); c.stroke();
  c.restore();
}

export const TANK_INTRO = sceneIntro({
  background: '#6fb6e8',
  dimColor: '13,27,51',
  dim: 0.42,
  scene(c, t, w, h, u) {
    const wide = w > h;
    const L = land(w, h, u);
    c.drawImage(backdrop(w, h, u, L), 0, 0, w, h);
    // clouds drifting with the wind
    const r = introRng(6);
    for (let i = 0; i < 5; i++) {
      const k = (0.8 + r() * 0.7) * u, sp = (12 + r() * 16) * u;
      const x = ((r() * (w + 300 * u) + t * sp) % (w + 300 * u)) - 150 * u, y = L.gy * (0.08 + r() * 0.35);
      c.fillStyle = 'rgba(255,255,255,0.9)';
      for (const [dx, dy, rr] of [[0, 0, 26], [28, -8, 22], [-28, -4, 20], [52, 6, 16], [-50, 8, 15]]) { c.beginPath(); c.arc(x + dx * k, y + dy * k, rr * k, 0, TAU); c.fill(); }
    }
    // the wind pennant on the middle hill
    const mx = w * 0.5 + 40 * u, my = L.ground(w * 0.5 + 40 * u) + 4 * u;
    c.strokeStyle = INK; c.lineWidth = 3 * u;
    c.beginPath(); c.moveTo(mx, my); c.lineTo(mx, my - 90 * u); c.stroke();
    c.fillStyle = '#ffd23f';
    c.beginPath(); c.moveTo(mx, my - 90 * u);
    for (let i = 1; i <= 6; i++) c.lineTo(mx + i * 9 * u, my - 90 * u + 10 * u * (i / 6) + Math.sin(t * 9 - i * 0.9) * 4 * u * (i / 6));
    for (let i = 6; i >= 0; i--) c.lineTo(mx + i * 9 * u, my - 68 * u - 2 * u * (i / 6) + Math.sin(t * 9 - i * 0.9) * 4 * u * (i / 6));
    c.closePath(); c.fill(); c.stroke();

    const s = (wide ? 1.3 : 1.25) * u;
    const tx = L.tx, ty = L.ground(tx) + 4 * u;
    const slope = Math.atan2(L.ground(tx + 20 * u) - L.ground(tx - 20 * u), 40 * u);
    const aim = lerp(0.25, wide ? 0.95 : 1.05, E.inOut(seg(t, AIM[0], AIM[1])));
    const kick = Math.max(0, 1 - (t - FIRE) / 0.25) * (t > FIRE ? 1 : 0);
    const bounce = t > HIT + 0.15 ? Math.abs(Math.sin((t - HIT - 0.15) * 8)) * 10 * u * Math.max(0, 1 - (t - HIT - 0.15) / 1.2) : 0;
    // the barrel's tip, where the shell leaves
    const ang = slope - aim;
    const pivot = { x: tx + Math.sin(slope) * 36 * s, y: ty - bounce - Math.cos(slope) * 36 * s };
    const tip = { x: pivot.x + Math.cos(ang) * 54 * s, y: pivot.y + Math.sin(ang) * 54 * s };
    const bx = L.bx, by = L.ground(bx) + 4 * u;
    const tc = { x: bx, y: by - 84 * 1.2 * u };

    // the shell's path: a lob from the tip to the target's centre, drifting a little with the wind
    const apex = Math.min(tip.y, tc.y) - (wide ? 300 : 360) * u;
    const path = (p: number) => {
      const x = lerp(tip.x, tc.x, p) - Math.sin(p * Math.PI) * 30 * u;
      const y0 = lerp(tip.y, tc.y, p);
      return { x, y: y0 - 4 * p * (1 - p) * (y0 - apex) };
    };
    // the aiming arc: dots growing out from the barrel while aiming
    const aimShow = seg(t, AIM[0] + 0.2, AIM[1]) * (1 - seg(t, FIRE, FIRE + 0.2));
    if (aimShow > 0) {
      for (let k = 1; k <= 7; k++) {
        const p = (k / 7) * 0.32 * aimShow;
        const q = path(p);
        c.fillStyle = `rgba(255,255,255,${0.85 - k * 0.07})`;
        c.beginPath(); c.arc(q.x, q.y, (4 - k * 0.3) * u, 0, TAU); c.fill();
      }
    }
    // the trail of dots and the shell in flight
    const fly = seg(t, FIRE, HIT);
    if (t > FIRE && t < HIT + 0.6) {
      const fade = 1 - seg(t, HIT + 0.1, HIT + 0.6);
      for (let k = 0; k < 24; k++) {
        const p = (k / 24);
        if (p > fly) break;
        const q = path(p);
        c.fillStyle = `rgba(255,255,255,${0.75 * fade})`;
        c.beginPath(); c.arc(q.x, q.y, 3.5 * u, 0, TAU); c.fill();
      }
      if (t < HIT) {
        const q = path(fly), q2 = path(Math.min(1, fly + 0.02));
        c.save(); c.translate(q.x, q.y); c.rotate(Math.atan2(q2.y - q.y, q2.x - q.x));
        c.fillStyle = INK; c.beginPath(); c.roundRect(-14 * u, -8 * u, 28 * u, 16 * u, 8 * u); c.fill();
        c.fillStyle = '#2b2f38'; c.beginPath(); c.roundRect(-12 * u, -6 * u, 24 * u, 12 * u, 6 * u); c.fill();
        c.fillStyle = '#c9a34a'; c.fillRect(-12 * u, -5 * u, 6 * u, 10 * u);
        c.restore();
      }
    }

    // the target, spinning off its post after the hit
    const spin = t > HIT ? (t - HIT) * 14 : Math.sin(t * 2) * 0.1;
    if (t < HIT + 0.5) target(c, bx, by, 1.2 * u, spin);
    else { c.fillStyle = '#6a4a2a'; c.strokeStyle = INK; c.lineWidth = 2.5 * u; c.beginPath(); c.rect(bx - 4.8 * u, by - 84 * u, 9.6 * u, 84 * u); c.fill(); c.stroke(); }

    // the tank, tilted on its hill
    c.save(); c.translate(tx, ty - bounce); c.rotate(slope);
    tank(c, s, aim, kick);
    c.restore();
    // the power ring round the tank, gold to coral
    const ch = seg(t, CHARGE[0], CHARGE[1]) * (1 - seg(t, FIRE, FIRE + 0.25));
    if (ch > 0) {
      const R = 86 * s;
      c.lineCap = 'round';
      c.strokeStyle = 'rgba(19,35,63,0.45)'; c.lineWidth = 10 * u;
      c.beginPath(); c.arc(tx, ty - 30 * s, R, Math.PI * 0.8, Math.PI * 2.2); c.stroke();
      const col = `rgb(${Math.round(lerp(255, 242, ch))},${Math.round(lerp(210, 84, ch))},${Math.round(lerp(63, 91, ch))})`;
      c.strokeStyle = col; c.lineWidth = 7 * u;
      c.beginPath(); c.arc(tx, ty - 30 * s, R, Math.PI * 0.8, Math.PI * (0.8 + 1.4 * Math.min(1, seg(t, CHARGE[0], CHARGE[1])))); c.stroke();
    }
    // the shot: muzzle flash and smoke
    const mf = seg(t, FIRE, FIRE + 0.5);
    if (mf > 0 && mf < 1) {
      if (mf < 0.3) star(c, tip.x, tip.y, 26 * u * (1 - mf / 0.3) + 8 * u, '#fff2a0');
      for (let i = 0; i < 4; i++) {
        c.fillStyle = `rgba(230,230,235,${0.8 * (1 - mf)})`;
        c.beginPath(); c.arc(tip.x + Math.cos(ang) * (10 + i * 12) * u * mf - i * 6 * u, tip.y + Math.sin(ang) * (10 + i * 12) * u * mf - 10 * u * mf, (10 + 10 * mf) * u, 0, TAU); c.fill();
      }
    }
    // the hit: a flash, a ring, splinters, confetti and stars
    const hq = seg(t, HIT, HIT + 1.1);
    if (hq > 0 && hq < 1) {
      const fl = 1 - seg(t, HIT, HIT + 0.25);
      if (fl > 0) {
        const g = c.createRadialGradient(tc.x, tc.y, 0, tc.x, tc.y, 140 * u);
        g.addColorStop(0, `rgba(255,250,220,${fl})`); g.addColorStop(1, 'rgba(255,220,120,0)');
        c.fillStyle = g; c.beginPath(); c.arc(tc.x, tc.y, 140 * u, 0, TAU); c.fill();
      }
      c.strokeStyle = `rgba(255,255,255,${1 - hq})`; c.lineWidth = 5 * u * (1 - hq);
      c.beginPath(); c.arc(tc.x, tc.y, 40 * u + 140 * u * E.out(hq), 0, TAU); c.stroke();
      const rr = introRng(44);
      const st = t - HIT;
      for (let i = 0; i < 30; i++) {
        const a = -Math.PI / 2 + (rr() - 0.5) * 3.2, v = (220 + rr() * 380) * u;
        const x = tc.x + Math.cos(a) * v * st, y = tc.y + Math.sin(a) * v * st + 600 * u * st * st;
        c.save(); c.translate(x, y); c.rotate(st * (5 + i));
        c.fillStyle = ['#f2545b', '#ffd23f', '#22b8c8', '#ffffff', '#69c45a'][i % 5];
        c.globalAlpha = 1 - hq;
        if (i % 3 === 0) { c.fillStyle = '#8a5a30'; c.fillRect(-9 * u, -2.5 * u, 18 * u, 5 * u); } else c.fillRect(-6 * u, -3.5 * u, 12 * u, 7 * u);
        c.restore();
      }
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.5;
        star(c, tc.x + Math.cos(a) * 120 * u * E.out(hq), tc.y + Math.sin(a) * 120 * u * E.out(hq), 14 * u * (1 - hq), '#ffd23f');
      }
    }
  },
});
