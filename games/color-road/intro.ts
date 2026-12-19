// Color Road's boot intro (src/core/intro-kit.ts `sceneIntro`): the synthwave highway at dusk, the
// striped sun on the horizon and the neon grid rolling by. The blue ball smashes the blue block of
// the first row, rolls through a yellow colour gate and turns yellow, swerves a lane and smashes
// the yellow block of the next row; then the Color Road logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { PALETTE } from './symbols';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const TAU = Math.PI * 2;
const PINK = '#ff4fa3';
const BLUE = 1, YELLOW = 2;
const SPEED = 3.4;                          // depth units a second
const ZMAX = 9;
/** The rows of blocks: when they reach the ball, the lane colours (-1 none), the lane the ball takes. */
const ROWS = [
  { at: 1.6, lanes: [0, BLUE, 3], hit: 1 },
  { at: 2.85, lanes: [BLUE, 0, YELLOW], hit: 2 },
  { at: 3.9, lanes: [4, YELLOW, -1], hit: -1 },
  { at: 4.7, lanes: [-1, 5, 0], hit: -1 },
];
const GATE = 2.2;
const SWERVE = [2.3, 2.62];

const hex = (c: number, a = 1) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
function shade(c: number, k: number): number {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
}

/** One of the game's symbols (circle, square, triangle, diamond, plus, star), white with a dark rim. */
function symbol(c: CanvasRenderingContext2D, id: number, x: number, y: number, r: number): void {
  const p = new Path2D();
  switch (id) {
    case 0: p.arc(x, y, r, 0, TAU); break;
    case 1: p.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7); break;
    case 2: p.moveTo(x, y - r * 1.05); p.lineTo(x + r * 1.05, y + r * 0.8); p.lineTo(x - r * 1.05, y + r * 0.8); p.closePath(); break;
    case 3: p.moveTo(x, y - r * 1.15); p.lineTo(x + r * 0.9, y); p.lineTo(x, y + r * 1.15); p.lineTo(x - r * 0.9, y); p.closePath(); break;
    case 4: { const a = r * 0.36; p.rect(x - a, y - r, 2 * a, 2 * r); p.rect(x - r, y - a, 2 * r, 2 * a); break; }
    default:
      for (let i = 0; i < 10; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI) / 5, rad = i % 2 ? r * 0.45 : r * 1.1;
        if (i) p.lineTo(x + Math.cos(ang) * rad, y + Math.sin(ang) * rad); else p.moveTo(x + Math.cos(ang) * rad, y + Math.sin(ang) * rad);
      }
      p.closePath();
  }
  c.save();
  c.lineJoin = 'round';
  c.lineWidth = Math.max(1.5, r * 0.3); c.strokeStyle = 'rgba(0,0,0,0.7)'; c.stroke(p);
  c.fillStyle = '#ffffff'; c.fill(p);
  c.restore();
}

// the dusk sky with its striped sun, painted once per size
let sky: { key: string; canvas: HTMLCanvasElement } | null = null;
function skyLayer(w: number, hy: number, u: number): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(hy)}`;
  if (sky?.key === key) return sky.canvas;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(hy));
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, hy);
  g.addColorStop(0, '#0b0820'); g.addColorStop(0.55, '#2a1150'); g.addColorStop(0.85, '#6a1d6e'); g.addColorStop(1, '#c23a7e');
  c.fillStyle = g; c.fillRect(0, 0, w, hy);
  const r = introRng(3);
  for (let i = 0; i < 90; i++) {
    c.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.6})`;
    const s = r() < 0.8 ? 1.5 : 2.5;
    c.fillRect(r() * w, r() * hy * 0.75, s, s);
  }
  // the sun on the horizon, its lower half cut into bands
  const R = Math.min(170 * u, hy * 0.7), sx = w / 2, sy = hy - R * 0.25;
  const halo = c.createRadialGradient(sx, sy, R * 0.6, sx, sy, R * 1.9);
  halo.addColorStop(0, 'rgba(255,79,163,0.5)'); halo.addColorStop(1, 'rgba(255,79,163,0)');
  c.fillStyle = halo; c.fillRect(0, 0, w, hy);
  const sun = document.createElement('canvas');
  sun.width = sun.height = Math.ceil(R * 2 + 4);
  const sc = sun.getContext('2d')!;
  const sg = sc.createLinearGradient(0, 0, 0, R * 2);
  sg.addColorStop(0, '#ffd83a'); sg.addColorStop(1, '#ff4fa3');
  sc.fillStyle = sg; sc.beginPath(); sc.arc(R + 2, R + 2, R, 0, TAU); sc.fill();
  sc.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 5; i++) sc.fillRect(0, R + 2 + R * (0.08 + i * 0.19), R * 2 + 4, R * (0.04 + i * 0.03));
  c.drawImage(sun, sx - R - 2, sy - R - 2);
  // far mountains in silhouette
  c.fillStyle = '#1a0a33';
  c.beginPath(); c.moveTo(0, hy);
  for (let x = 0; x <= w + 40; x += 40) c.lineTo(x, hy - (14 + 26 * Math.abs(Math.sin(x * 0.011)) + 18 * Math.abs(Math.sin(x * 0.031))) * u);
  c.lineTo(w, hy); c.closePath(); c.fill();
  sky = { key, canvas: cv };
  return cv;
}

export const COLOR_ROAD_INTRO = sceneIntro({
  background: '#0b0820',
  dimColor: '10,6,26',
  scene(c, t, w, h, u) {
    const portrait = h > w;
    const hy = Math.round(h * (portrait ? 0.34 : 0.3));
    const ground = h - (portrait ? 360 : 236) * u;          // the ball's foot
    const cam = ground - hy;
    const LW = (portrait ? 300 : 380) * u;
    const cx = w / 2;
    const sxAt = (x: number, z: number) => cx + x / z;
    const syAt = (z: number, hh = 0) => hy + (cam - hh) / z;
    const travel = SPEED * t;
    const zOf = (arrive: number) => 1 + SPEED * (arrive - t);

    c.drawImage(skyLayer(w, hy, u), 0, 0, w, hy);
    // the plain with its neon grid rolling toward us
    const pl = c.createLinearGradient(0, hy, 0, h);
    pl.addColorStop(0, '#2a0f3e'); pl.addColorStop(1, '#0c0618');
    c.fillStyle = pl; c.fillRect(0, hy, w, h - hy);
    c.lineWidth = Math.max(1, 1.5 * u);
    for (let k = 0; k < 14; k++) {
      const z = 0.5 + k * 0.7 - ((travel * 1) % 0.7);
      if (z < 0.45 || z > ZMAX) continue;
      c.strokeStyle = `rgba(255,79,163,${0.55 * Math.min(1, 1.6 / z)})`;
      const y = syAt(z);
      c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke();
    }
    c.strokeStyle = 'rgba(69,220,242,0.4)';
    for (let k = -8; k <= 8; k++) {
      if (Math.abs(k) < 2) continue;
      const X = k * LW * 0.75;
      c.beginPath(); c.moveTo(cx, hy); c.lineTo(sxAt(X, 0.4), syAt(0.4)); c.stroke();
    }
    // the road and its kerbs
    const zn = 0.45;
    c.fillStyle = '#221a3d';
    c.beginPath(); c.moveTo(cx, hy); c.lineTo(sxAt(LW, zn), syAt(zn)); c.lineTo(sxAt(-LW, zn), syAt(zn)); c.closePath(); c.fill();
    // kerb stripes, pink and white, moving
    for (let k = 0; k < 40; k++) {
      const z0 = 0.45 + k * 0.25 - (travel % 0.5), z1 = z0 + 0.25;
      if (z1 < 0.45 || z0 > ZMAX) continue;
      const a = Math.max(z0, 0.45);
      c.fillStyle = k % 2 ? '#ffffff' : PINK;
      for (const s of [-1, 1]) {
        const k1 = 1.0, k2 = 1.1;
        c.beginPath();
        c.moveTo(sxAt(s * LW * k1, a), syAt(a)); c.lineTo(sxAt(s * LW * k2, a), syAt(a));
        c.lineTo(sxAt(s * LW * k2, z1), syAt(z1)); c.lineTo(sxAt(s * LW * k1, z1), syAt(z1)); c.closePath(); c.fill();
      }
    }
    // lane dashes
    c.fillStyle = 'rgba(69,220,242,0.75)';
    for (let k = 0; k < 24; k++) {
      const z0 = 0.45 + k * 0.6 - (travel % 1.2), z1 = z0 + 0.3;
      if (z1 < 0.45 || z0 > ZMAX) continue;
      const a = Math.max(z0, 0.45);
      for (const lx of [-LW / 3, LW / 3]) {
        const d = 5 * u;
        c.beginPath();
        c.moveTo(sxAt(lx - d, a), syAt(a)); c.lineTo(sxAt(lx + d, a), syAt(a));
        c.lineTo(sxAt(lx + d, z1), syAt(z1)); c.lineTo(sxAt(lx - d, z1), syAt(z1)); c.closePath(); c.fill();
      }
    }
    // the horizon glow line
    c.fillStyle = 'rgba(255,79,163,0.8)'; c.fillRect(0, hy - 1, w, 2);

    // the ball: blue, yellow after the gate; it swerves to the right lane after the gate
    const ballCol = t < GATE ? BLUE : YELLOW;
    const laneX = (i: number) => (i - 1) * (LW * 2 / 3);
    const bx = lerp(laneX(1), laneX(2), E.inOut(seg(t, SWERVE[0], SWERVE[1])));
    const BR = LW * 0.15;

    // a block (front face, lighter top, outline, glint and symbol) at depth z
    const block = (lane: number, col: number, z: number) => {
      const x = laneX(lane), half = (LW / 3) * 0.78, H = Math.min(LW * 0.3, cam * 0.4), D = 0.16;
      const xl = sxAt(x - half, z), xr = sxAt(x + half, z), yb = syAt(z), yt = syAt(z, H);
      const xlb = sxAt(x - half, z + D), xrb = sxAt(x + half, z + D), ytb = syAt(z + D, H);
      const colr = PALETTE[col];
      c.fillStyle = hex(shade(colr, 0.35));
      c.beginPath(); c.moveTo(xl, yt); c.lineTo(xr, yt); c.lineTo(xrb, ytb); c.lineTo(xlb, ytb); c.closePath(); c.fill();
      c.fillStyle = hex(colr); c.fillRect(xl, yt, xr - xl, yb - yt);
      c.fillStyle = hex(shade(colr, -0.3)); c.fillRect(xl, yb - (yb - yt) * 0.16, xr - xl, (yb - yt) * 0.16);
      c.lineWidth = Math.max(1, 2.5 * u / z); c.strokeStyle = 'rgba(11,8,24,0.85)';
      c.strokeRect(xl, yt, xr - xl, yb - yt);
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(xl + (xr - xl) * 0.08, yt + (yb - yt) * 0.1, (xr - xl) * 0.22, (yb - yt) * 0.1);
      symbol(c, col, (xl + xr) / 2, (yt + yb) / 2, (yb - yt) * 0.24);
    };
    // the yellow colour gate: two pillars and a glowing band across the road
    const gate = (z: number) => {
      const H = Math.min(LW * 1.2, cam * 0.85), yb = syAt(z), yt = syAt(z, H);
      const xl = sxAt(-LW * 1.05, z), xr = sxAt(LW * 1.05, z), pw = 16 * u / z;
      const g = c.createLinearGradient(0, yt, 0, yb);
      g.addColorStop(0, hex(PALETTE[YELLOW], 0.55)); g.addColorStop(1, hex(PALETTE[YELLOW], 0.12));
      c.fillStyle = g; c.fillRect(xl, yt, xr - xl, yb - yt);
      c.fillStyle = hex(PALETTE[YELLOW]);
      c.fillRect(xl - pw, yt, pw, yb - yt); c.fillRect(xr, yt, pw, yb - yt);
      c.fillRect(xl - pw, yt - pw, xr - xl + 2 * pw, pw);
      c.fillStyle = 'rgba(255,255,255,0.7)';
      c.fillRect(xl - pw * 0.6, yt, pw * 0.25, yb - yt); c.fillRect(xr + pw * 0.35, yt, pw * 0.25, yb - yt);
      symbol(c, YELLOW, (xl + xr) / 2, yt + (yb - yt) * 0.25, 26 * u / z);
    };

    // far to near: the gate and the rows ahead of the ball
    const items: Array<{ z: number; draw: () => void }> = [];
    const zg = zOf(GATE);
    if (zg > 0.5 && zg < ZMAX) items.push({ z: zg, draw: () => gate(zg) });
    for (const row of ROWS) {
      const z = zOf(row.at);
      if (z < 0.55 || z > ZMAX) continue;
      row.lanes.forEach((col, lane) => {
        if (col < 0) return;
        if (lane === row.hit && t >= row.at - 0.02) return;   // smashed
        items.push({ z, draw: () => block(lane, col, z) });
      });
    }
    items.sort((a, b) => b.z - a.z);
    for (const it of items) if (it.z >= 1) it.draw();

    // the ball, with its shadow, speed streaks and a squash on every hit
    const sq = ROWS.reduce((m, r) => (r.hit >= 0 ? Math.max(m, 1 - seg(t, r.at, r.at + 0.2)) * (t >= r.at ? 1 : 0) : m), 0);
    const bsx = sxAt(bx, 1), bsy = ground - BR;
    c.fillStyle = 'rgba(0,0,0,0.4)';
    c.beginPath(); c.ellipse(bsx, ground, BR * 0.95, BR * 0.22, 0, 0, TAU); c.fill();
    c.strokeStyle = hex(PALETTE[ballCol], 0.45); c.lineCap = 'round'; c.lineWidth = 5 * u;
    for (const o of [-0.6, 0, 0.6]) {
      c.beginPath(); c.moveTo(bsx + o * BR, bsy + BR * 0.9); c.lineTo(bsx + o * BR * 0.8, bsy + BR * (1.5 + 0.4 * Math.abs(Math.sin(t * 9 + o * 4)))); c.stroke();
    }
    c.save();
    c.translate(bsx, bsy + sq * BR * 0.12);
    c.scale(1 + sq * 0.18, 1 - sq * 0.15);
    const bc = PALETTE[ballCol];
    c.fillStyle = hex(bc); c.beginPath(); c.arc(0, 0, BR, 0, TAU); c.fill();
    c.save(); c.clip();
    for (let i = 0; i < 2; i++) {
      const p = ((t * 2.2 + i * 0.5) % 1) * 2 - 1, yy = p * BR;
      const ww = Math.sqrt(Math.max(0, BR * BR - yy * yy));
      c.fillStyle = hex(shade(bc, -0.25), 0.8);
      c.beginPath(); c.ellipse(0, yy, ww, (10 * (1 - Math.abs(p)) + 2) * u / 2, 0, 0, TAU); c.fill();
    }
    c.restore();
    c.lineWidth = 5 * u; c.strokeStyle = 'rgba(255,255,255,0.95)'; c.beginPath(); c.arc(0, 0, BR, 0, TAU); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(-BR * 0.32, -BR * 0.36, BR * 0.22, 0, TAU); c.fill();
    symbol(c, ballCol, 0, 0, BR * 0.32);
    c.restore();

    // the blocks the ball has passed, beside it
    for (const it of items) if (it.z < 1) it.draw();

    // the gate switch: a yellow flash ring round the ball
    const gs = seg(t, GATE, GATE + 0.45);
    if (gs > 0 && gs < 1) {
      c.strokeStyle = hex(PALETTE[YELLOW], 1 - gs); c.lineWidth = 8 * u * (1 - gs) + 2;
      c.beginPath(); c.arc(bsx, bsy, BR * (1 + gs * 1.6), 0, TAU); c.stroke();
      c.fillStyle = hex(PALETTE[YELLOW], 0.25 * (1 - gs)); c.fillRect(0, 0, w, h);
    }
    // the smashes: shards of the block, a white burst and rising sparks
    for (const row of ROWS) {
      if (row.hit < 0) continue;
      const q = t - row.at;
      if (q < 0 || q > 0.9) continue;
      const col = PALETTE[row.lanes[row.hit]];
      const ix = sxAt(laneX(row.hit), 1), iy = ground - Math.min(LW * 0.3, cam * 0.4) / 2;
      const fl = 1 - seg(q, 0, 0.22);
      if (fl > 0) {
        c.fillStyle = `rgba(255,255,255,${0.85 * fl})`;
        c.beginPath(); c.arc(ix, iy, BR * (1.2 + (1 - fl) * 1.4), 0, TAU); c.fill();
      }
      const r = introRng(31 + row.hit * 7);
      for (let i = 0; i < 16; i++) {
        const a = -Math.PI * (0.1 + r() * 0.8), v = (260 + r() * 420) * u, sz = (10 + r() * 16) * u;
        const x = ix + Math.cos(a) * v * q * (i % 2 ? 1 : -1) * 0.8, y = iy + Math.sin(a) * v * q + 900 * u * q * q;
        c.save();
        c.translate(x, y); c.rotate(q * (6 + r() * 8));
        c.globalAlpha = 1 - seg(q, 0.5, 0.9);
        c.fillStyle = hex(i % 3 ? col : shade(col, 0.4));
        c.fillRect(-sz / 2, -sz / 2, sz, sz * 0.7);
        c.restore();
      }
    }
    // a pink haze at the very foot, the road running under the lockup
    const foot = c.createLinearGradient(0, h - 120 * u, 0, h);
    foot.addColorStop(0, 'rgba(12,6,24,0)'); foot.addColorStop(1, 'rgba(12,6,24,0.6)');
    c.fillStyle = foot; c.fillRect(0, h - 120 * u, w, 120 * u);
  },
});
