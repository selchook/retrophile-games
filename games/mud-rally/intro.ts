// Mud Rally's boot intro (src/core/intro-kit.ts `sceneIntro`): the dirt arena at dusk under its
// floodlights, seen from the side. The orange monster truck charges in throwing mud, fires its
// nitro up the ramp, flies with its wheels hanging, lands with a bounce in a burst of mud and
// drives on while a green rival takes the ramp behind it; then the Mud Rally logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { splat } from './theme';

const TAU = Math.PI * 2;
const INK = '#1a1410';
const MUD = ['#5a3a1e', '#6e4826', '#4a2e16', '#7a5430'];
const LIP = 1.75;            // the player's truck leaves the ramp
const AIR = 0.7;             // time in the air
const RIVAL = 1.45;          // the rival follows this much later

// the arena (sky, stands, floodlights, wall, ground and ramp), painted once per size
let arena: { key: string; canvas: HTMLCanvasElement } | null = null;
function arenaLayer(w: number, h: number, u: number, groundY: number, rampX: number, rampH: number): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(h)}`;
  if (arena?.key === key) return arena.canvas;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
  const c = cv.getContext('2d')!;
  const r = introRng(23);
  // a dusk sky
  const sky = c.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#1c1630'); sky.addColorStop(0.5, '#4a2a4a'); sky.addColorStop(0.85, '#c8643a'); sky.addColorStop(1, '#f0a050');
  c.fillStyle = sky; c.fillRect(0, 0, w, groundY);
  for (let i = 0; i < 50; i++) { c.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.5})`; c.fillRect(r() * w, r() * groundY * 0.4, 1.5, 1.5); }
  // the stands: tiers packed with a crowd of coloured dots
  const standTop = groundY - 190 * u, wallTop = groundY - 70 * u;
  c.fillStyle = '#241a24';
  c.beginPath(); c.moveTo(0, standTop + 30 * u); c.lineTo(w, standTop); c.lineTo(w, wallTop); c.lineTo(0, wallTop); c.closePath(); c.fill();
  const crowd = ['#f0761a', '#ffc21a', '#e8e8f0', '#3f9a3a', '#4a7ad0', '#c8332a', '#8a5ad0'];
  for (let y = standTop + 14 * u; y < wallTop - 6 * u; y += 13 * u) {
    for (let x = 4 * u; x < w; x += 11 * u) {
      if (y < standTop + 30 * u * (1 - x / w) + 8 * u) continue;
      c.fillStyle = crowd[Math.floor(r() * crowd.length)];
      c.globalAlpha = 0.55 + r() * 0.35;
      c.beginPath(); c.arc(x + r() * 4 * u, y + r() * 3 * u, 3.6 * u, 0, TAU); c.fill();
    }
  }
  c.globalAlpha = 1;
  // floodlight towers with their beams
  for (const fx of [w * 0.14, w * 0.86]) {
    const top = standTop - 170 * u;
    c.fillStyle = '#2b2f36'; c.fillRect(fx - 5 * u, top, 10 * u, standTop - top + 40 * u);
    c.fillStyle = '#3a3f47'; c.fillRect(fx - 40 * u, top - 34 * u, 80 * u, 38 * u);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      c.fillStyle = '#fff6d0'; c.fillRect(fx - 35 * u + i * 18 * u, top - 30 * u + j * 17 * u, 14 * u, 13 * u);
    }
    const beam = c.createLinearGradient(0, top, 0, groundY);
    beam.addColorStop(0, 'rgba(255,240,200,0.22)'); beam.addColorStop(1, 'rgba(255,240,200,0)');
    c.fillStyle = beam;
    c.beginPath(); c.moveTo(fx - 40 * u, top); c.lineTo(fx + 40 * u, top); c.lineTo(w / 2 + (fx - w / 2) * 0.1 + 220 * u, groundY); c.lineTo(w / 2 + (fx - w / 2) * 0.1 - 220 * u, groundY); c.closePath(); c.fill();
  }
  // the arena wall in hazard stripes, tyre stacks in front of it
  c.fillStyle = INK; c.fillRect(0, wallTop, w, 44 * u);
  for (let x = -40 * u, i = 0; x < w + 40 * u; x += 30 * u, i++) {
    c.fillStyle = i % 2 ? '#ffc21a' : '#1a1410';
    c.beginPath(); c.moveTo(x, wallTop + 6 * u); c.lineTo(x + 30 * u, wallTop + 6 * u); c.lineTo(x + 18 * u, wallTop + 38 * u); c.lineTo(x - 12 * u, wallTop + 38 * u); c.closePath(); c.fill();
  }
  c.fillStyle = '#6c7580'; c.fillRect(0, wallTop, w, 6 * u); c.fillRect(0, wallTop + 38 * u, w, 6 * u);
  // the dirt
  const dirt = c.createLinearGradient(0, wallTop + 44 * u, 0, h);
  dirt.addColorStop(0, '#5a3a1e'); dirt.addColorStop(0.3, '#7a5430'); dirt.addColorStop(1, '#3a2412');
  c.fillStyle = dirt; c.fillRect(0, wallTop + 44 * u, w, h);
  for (let x = 30 * u; x < w; x += 170 * u) {
    for (const k of [0, 1]) {
      c.fillStyle = '#16171a';
      c.beginPath(); c.ellipse(x + k * 40 * u, wallTop + 52 * u, 22 * u, 9 * u, 0, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(x + k * 40 * u, wallTop + 44 * u, 22 * u, 9 * u, 0, 0, TAU); c.fill();
      c.fillStyle = '#2c2e33';
      c.beginPath(); c.ellipse(x + k * 40 * u, wallTop + 42 * u, 10 * u, 4 * u, 0, 0, TAU); c.fill();
    }
  }
  // ruts and mud puddles on the track
  for (let i = 0; i < 40; i++) {
    c.fillStyle = `rgba(30,18,8,${0.15 + r() * 0.2})`;
    c.fillRect(r() * w, groundY + (r() * 2 - 0.4) * 40 * u, (20 + r() * 70) * u, 2 * u);
  }
  for (const px of [0.22, 0.78]) {
    c.fillStyle = '#3a2412'; c.beginPath(); c.ellipse(w * px, groundY + 14 * u, 110 * u, 16 * u, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,230,190,0.15)'; c.beginPath(); c.ellipse(w * px - 20 * u, groundY + 10 * u, 50 * u, 4 * u, 0, 0, TAU); c.fill();
  }
  for (let i = 0; i < 10; i++) splat(c, r() * w, groundY + (10 + r() * 60) * u, (6 + r() * 10) * u, r);
  // the ramp: a dirt mound with a timber lip
  const ramp = new Path2D();
  ramp.moveTo(rampX - rampH * 2.4, groundY + 2 * u);
  ramp.quadraticCurveTo(rampX - rampH * 0.8, groundY - rampH * 0.15, rampX, groundY - rampH);
  ramp.lineTo(rampX + rampH * 0.35, groundY - rampH * 0.95);
  ramp.quadraticCurveTo(rampX + rampH * 0.9, groundY - rampH * 0.2, rampX + rampH * 1.6, groundY + 2 * u);
  ramp.closePath();
  const rg = c.createLinearGradient(0, groundY - rampH, 0, groundY);
  rg.addColorStop(0, '#8a603a'); rg.addColorStop(1, '#5a3a1e');
  c.fillStyle = rg; c.fill(ramp);
  c.lineWidth = 3 * u; c.strokeStyle = INK; c.stroke(ramp);
  c.fillStyle = '#ffc21a'; c.fillRect(rampX - 6 * u, groundY - rampH - 3 * u, rampH * 0.4, 7 * u);
  c.strokeStyle = INK; c.lineWidth = 2 * u; c.strokeRect(rampX - 6 * u, groundY - rampH - 3 * u, rampH * 0.4, 7 * u);
  arena = { key, canvas: cv };
  return cv;
}

/** A monster-truck wheel, its tread turned by `spin`. */
function wheel(c: CanvasRenderingContext2D, x: number, y: number, r: number, spin: number, k: number): void {
  c.fillStyle = '#16171a';
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.fillStyle = '#2c2e33';
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + spin;
    c.save(); c.translate(x + Math.cos(a) * r, y + Math.sin(a) * r); c.rotate(a);
    c.fillRect(-2.6 * k, -3 * k, 4.2 * k, 6 * k);
    c.restore();
  }
  c.strokeStyle = INK; c.lineWidth = 2 * k; c.beginPath(); c.arc(x, y, r + 1.2 * k, 0, TAU); c.stroke();
  c.fillStyle = '#c4cbd2'; c.beginPath(); c.arc(x, y, r * 0.48, 0, TAU); c.fill();
  c.strokeStyle = INK; c.lineWidth = 1.4 * k; c.stroke();
  c.fillStyle = '#3a3f47';
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + spin; c.beginPath(); c.arc(x + Math.cos(a) * r * 0.28, y + Math.sin(a) * r * 0.28, 1.4 * k, 0, TAU); c.fill(); }
}

/** The truck side-on, facing right, its wheels' bottoms at y = 0; `k` px per unit (70 units long). */
function truck(c: CanvasRenderingContext2D, k: number, body: [string, string, string], spin: number, droop: number, nitro: number, t: number): void {
  c.lineJoin = 'round';
  const wy = (16 + droop) * k;             // the wheels' centres below the body (15 units in radius)
  c.save();
  c.translate(0, -31 * k);
  // suspension arms and the chassis
  c.strokeStyle = '#2b2f36'; c.lineWidth = 3.4 * k; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-22 * k, wy); c.lineTo(-12 * k, 2 * k); c.moveTo(22 * k, wy); c.lineTo(12 * k, 2 * k); c.stroke();
  c.fillStyle = '#2b2f36'; c.fillRect(-26 * k, 0, 52 * k, 5 * k);
  const p = new Path2D();
  p.moveTo(-34 * k, 0); p.lineTo(-34 * k, -10 * k); p.lineTo(-8 * k, -10 * k); p.lineTo(-4 * k, -24 * k);
  p.lineTo(14 * k, -24 * k); p.lineTo(20 * k, -12 * k); p.lineTo(33 * k, -10 * k); p.quadraticCurveTo(37 * k, -8 * k, 36 * k, 0);
  p.closePath();
  const bg = c.createLinearGradient(0, -24 * k, 0, 0);
  bg.addColorStop(0, body[0]); bg.addColorStop(0.55, body[1]); bg.addColorStop(1, body[2]);
  c.fillStyle = bg; c.fill(p);
  c.strokeStyle = INK; c.lineWidth = 2.6 * k; c.stroke(p);
  c.fillStyle = '#9fd8ff';
  c.beginPath(); c.moveTo(-2 * k, -12 * k); c.lineTo(1 * k, -21.5 * k); c.lineTo(12 * k, -21.5 * k); c.lineTo(16.5 * k, -12 * k); c.closePath(); c.fill();
  c.lineWidth = 1.6 * k; c.stroke();
  c.fillStyle = '#ffc21a';
  c.beginPath(); c.moveTo(-32 * k, -5 * k); c.lineTo(-6 * k, -5 * k); c.lineTo(0, -8 * k); c.lineTo(6 * k, -4 * k); c.lineTo(30 * k, -5 * k); c.lineTo(30 * k, -2.5 * k); c.lineTo(-32 * k, -2.5 * k); c.closePath(); c.fill();
  for (const x of [0, 5, 10]) { c.fillStyle = '#fff3a0'; c.beginPath(); c.arc(x * k, -26 * k, 1.8 * k, 0, TAU); c.fill(); c.strokeStyle = INK; c.lineWidth = 1 * k; c.stroke(); }
  // nitro flame out of the back
  if (nitro > 0) {
    const fl = (0.8 + 0.3 * Math.sin(t * 60)) * nitro;
    c.fillStyle = 'rgba(80,170,255,0.85)';
    c.beginPath(); c.moveTo(-34 * k, -9 * k); c.lineTo((-34 - 26 * fl) * k, -6 * k); c.lineTo(-34 * k, -3 * k); c.closePath(); c.fill();
    c.fillStyle = '#ffd23f';
    c.beginPath(); c.moveTo(-34 * k, -8 * k); c.lineTo((-34 - 14 * fl) * k, -6 * k); c.lineTo(-34 * k, -4 * k); c.closePath(); c.fill();
  }
  // a headlight
  c.fillStyle = '#fff6d0'; c.beginPath(); c.arc(34 * k, -6 * k, 2 * k, 0, TAU); c.fill();
  wheel(c, -22 * k, wy, 15 * k, spin, k);
  wheel(c, 22 * k, wy, 15 * k, spin, k);
  c.restore();
}

interface Pose { x: number; y: number; ang: number; air: boolean; droop: number }

/** Where a truck is at time `s` after its own lip time: up the ramp, in the air, then rolling on. */
function pose(s: number, rampX: number, groundY: number, rampH: number, v: number, peak: number): Pose {
  // the jump: from the lip (height rampH) to the ground in AIR seconds, `peak` above the lip
  const a = (AIR * AIR) / 2, b = -AIR * Math.sqrt(2 * peak), cc = -rampH;
  const sg = (-b + Math.sqrt(b * b - 4 * a * cc)) / (2 * a);
  const g = sg * sg, vy = Math.sqrt(2 * peak * g);
  if (s < 0) {
    const x = rampX + v * s;
    // up the ramp's curve (quadratic from rampX - 2.4 H to the lip)
    const x0 = rampX - rampH * 2.4;
    if (x < x0) return { x, y: groundY, ang: 0, air: false, droop: 0 };
    const q = (x - x0) / (rampX - x0);
    return { x, y: groundY - rampH * q * q, ang: -Math.atan2(2 * rampH * q, rampX - x0) * 0.9, air: false, droop: 0 };
  }
  if (s < AIR) {
    return { x: rampX + v * s, y: groundY - rampH - vy * s + 0.5 * g * s * s, ang: -0.62 + 0.74 * (s / AIR), air: true, droop: 4 * Math.min(1, s * 6) };
  }
  const q = s - AIR;
  const x = rampX + v * AIR + v * (q - 0.25 * Math.min(q, 1.2) * Math.min(q, 1.2));
  const bounce = Math.sin(Math.PI * Math.min(1, q / 0.28)) * (1 - Math.min(1, q / 0.28));
  return { x, y: groundY, ang: 0.12 * (1 - Math.min(1, q / 0.2)), air: false, droop: -5 * bounce };
}

export const MUD_RALLY_INTRO = sceneIntro({
  background: '#1c1630',
  dimColor: '16,10,8',
  scene(c, t, w, h, u) {
    const portrait = h > w;
    const groundY = h - (portrait ? 470 : 196) * u;
    const rampH = (portrait ? 110 : 84) * u;
    const rampX = w * (portrait ? 0.32 : 0.44);
    const k = (portrait ? 3.4 : 3.3) * u;                 // px per truck unit (the truck is ~70 units long)
    const v = (portrait ? 430 : 560) * u;
    const peak = (portrait ? 300 : 150) * u;

    // the landing shakes the arena
    const land = LIP + AIR;
    const sh = t > land && t < land + 0.35 ? (1 - seg(t, land, land + 0.35)) * 7 * u : 0;
    c.translate(Math.sin(t * 71) * sh, Math.cos(t * 53) * sh);
    c.drawImage(arenaLayer(w, h, u, groundY, rampX, rampH), 0, 0, w, h);
    // the floodlights flicker a little
    c.fillStyle = `rgba(255,246,208,${0.05 + 0.04 * Math.sin(t * 7)})`;
    c.fillRect(0, 0, w, groundY);

    const drive = (lip: number, body: [string, string, string], seed: number) => {
      const s = t - lip;
      const P = pose(s, rampX, groundY, rampH, v, peak);
      if (P.x < -60 * k || P.x > w + 60 * k) return P;
      // dust and mud thrown off the back wheel while it rolls
      if (!P.air) {
        const r = introRng(seed);
        for (let i = 0; i < 10; i++) {
          const ph = (t * 3 + i / 10) % 1;
          const dx = -(30 + ph * 140 + r() * 30) * k * 0.35, dy = -(ph * 60 + r() * 30) * k * 0.3 + ph * ph * 40 * k * 0.3;
          c.fillStyle = MUD[i % MUD.length];
          c.globalAlpha = 0.75 * (1 - ph);
          c.beginPath(); c.arc(P.x - 22 * k + dx, P.y - 6 * k + dy, (2 + r() * 3) * k * 0.5 * (1 + ph), 0, TAU); c.fill();
        }
        c.globalAlpha = 1;
      }
      // the shadow on the ground
      c.fillStyle = 'rgba(0,0,0,0.3)';
      const hgt = Math.max(0, groundY - P.y);
      c.beginPath(); c.ellipse(P.x, groundY + 2 * u, 40 * k * (1 - Math.min(0.5, hgt / (600 * u))), 5 * k, 0, 0, TAU); c.fill();
      c.save();
      c.translate(P.x, P.y);
      c.rotate(P.ang);
      const nitro = 1 - seg(s, 0.4, 0.6);
      truck(c, k, body, (P.x / (15 * k)), P.droop, s > -0.5 ? Math.max(0, Math.min(1, (s + 0.5) * 5)) * nitro : 0, t);
      c.restore();
      return P;
    };
    // the green rival behind, then the orange truck
    drive(LIP + RIVAL, ['#7ad070', '#3f9a3a', '#1e5a1a'], 4);
    drive(LIP, ['#ff9a4a', '#f0761a', '#9a3e08'], 9);

    // the landing: a burst of mud and a ring of dust
    const lq = t - land;
    if (lq > 0 && lq < 1.2) {
      const P = pose(AIR, rampX, groundY, rampH, v, peak);
      const r = introRng(31);
      for (let i = 0; i < 26; i++) {
        const a = -Math.PI * (0.08 + r() * 0.84), sp = (220 + r() * 520) * u, life = 0.6 + r() * 0.5;
        if (lq > life) continue;
        const x = P.x + (r() - 0.5) * 50 * k + Math.cos(a) * sp * lq, y = groundY + Math.sin(a) * sp * lq + 1400 * u * lq * lq;
        if (y > groundY + 30 * u) continue;
        c.fillStyle = MUD[i % MUD.length];
        c.beginPath(); c.arc(x, y, (5 + r() * 9) * u * (portrait ? 1.3 : 1), 0, TAU); c.fill();
      }
      const d = seg(lq, 0, 0.7);
      c.fillStyle = `rgba(170,130,90,${0.45 * (1 - d)})`;
      for (const side of [-1, 1]) {
        c.beginPath(); c.ellipse(P.x + side * (30 + 120 * d) * k * 0.4, groundY - 6 * u, (24 + 50 * d) * u, (12 + 16 * d) * u, 0, 0, TAU); c.fill();
      }
    }
    // a chequered flag waving at the far end
    const fx = w * (portrait ? 0.86 : 0.9), fy = groundY - 210 * u;
    c.fillStyle = '#3a3f47'; c.fillRect(fx - 3 * u, fy, 6 * u, 160 * u);
    const cs = 12 * u;
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
      const wave = Math.sin(t * 8 - i * 0.8) * 5 * u * (i / 4);
      c.fillStyle = (i + j) % 2 ? '#ffffff' : '#16171a';
      c.fillRect(fx + 3 * u + i * cs, fy + j * cs + wave, cs + 0.5, cs + 0.5);
    }
  },
});
