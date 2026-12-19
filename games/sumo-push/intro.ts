// Sumo Push's boot intro (src/core/intro-kit.ts `sceneIntro`): the dohyo seen from above in the
// sumo hall, the crowd round it. The two round wrestlers crouch at their start lines; red rocks back,
// charges and bumps blue, who slides back across the clay, over the straw rope and plops down
// outside the ring in a puff of dust; red glows gold and the crowd bounces. Canvas only.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const CHARGE = 1.3, HIT = 1.55, OUT = 2.15, LAND = 2.45, WIN = 2.55;
/** Where blue is shoved: up and a little to the right. */
const DIR = (() => { const a = -Math.PI / 2 + 0.7; return [Math.cos(a), Math.sin(a)]; })();

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

// a wrestler from above (the game's own drawing in dohyo.ts), facing +x, painted once per size
const wrestlerCache = new Map<string, HTMLCanvasElement>();
function wrestler(belt: string, dark: string, px: number): HTMLCanvasElement {
  const key = `${belt}|${Math.round(px)}`;
  let cv = wrestlerCache.get(key);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = cv.height = Math.ceil(px);
  const g = cv.getContext('2d')!;
  g.scale(px / 128, px / 128);
  const c = 64;
  const ell = (x: number, y: number, w: number, h: number, col: string) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2); g.fill(); };
  const circ = (x: number, y: number, r: number, col: string) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
  ell(c + 4, c + 6, 84, 104, 'rgba(0,0,0,0.25)');
  g.fillStyle = dark;
  for (const dy of [-22, -8, 6, 20]) g.fillRect(c - 50, c + dy - 3, 14, 6);
  ell(c, c, 82, 102, '#c98a5e');
  ell(c + 2, c - 2, 72, 92, '#f0bf94');
  ell(c + 8, c - 12, 34, 40, 'rgba(255,217,184,0.7)');
  g.lineWidth = 9; g.strokeStyle = belt; g.beginPath(); g.ellipse(c, c, 40, 50, 0, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 3; g.strokeStyle = dark; g.beginPath(); g.ellipse(c, c, 44, 54, 0, 0, Math.PI * 2); g.stroke();
  for (const s of [-1, 1]) {
    ell(c + 26, c + s * 34, 40, 24, '#c98a5e');
    ell(c + 28, c + s * 33, 34, 18, '#f0bf94');
    circ(c + 46, c + s * 30, 11, '#c98a5e');
    circ(c + 46, c + s * 30, 8, '#f4c8a0');
  }
  circ(c + 7, c, 22, '#c98a5e');
  circ(c + 8, c, 19, '#f0bf94');
  circ(c - 1, c, 21, '#1a1210');
  circ(c - 5, c - 6, 7, '#3a2a24');
  ell(c + 4, c, 22, 10, '#0a0606');
  g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(c - 6, c - 5, 3, 10);
  ell(c + 8, c - 2, 9, 3, '#5a4a44');
  wrestlerCache.set(key, cv);
  return cv;
}

// the hall round the platform: plum floor, tiers and the seated crowd, painted once per size
let hallCache: { key: string; cv: HTMLCanvasElement } | null = null;
function hall(w: number, h: number, cx: number, cy: number, R: number): HTMLCanvasElement {
  const key = [w, h, cx, cy, R].map(Math.round).join('|');
  if (hallCache?.key === key) return hallCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.round(w); cv.height = Math.round(h);
  const c = cv.getContext('2d')!;
  const z = R / 300;
  c.fillStyle = '#1b1420'; c.fillRect(0, 0, w, h);
  const pool = c.createRadialGradient(cx, cy, 200 * z, cx, cy, Math.max(w, h) * 0.6);
  pool.addColorStop(0, 'rgba(255,200,140,0.12)'); pool.addColorStop(1, 'rgba(255,200,140,0)');
  c.fillStyle = pool; c.fillRect(0, 0, w, h);
  for (let k = 0; k < 8; k++) {
    const rx = (470 + k * 120) * z;
    c.strokeStyle = `rgba(10,6,14,${Math.max(0.05, 0.35 - k * 0.04)})`; c.lineWidth = 26 * z;
    c.beginPath(); c.ellipse(cx, cy, rx, rx * 1.05, 0, 0, Math.PI * 2); c.stroke();
  }
  const half = 345 * z, r = introRng(7), cols = ['#3a2a40', '#4a3450', '#2e2238'];
  for (let k = 0; k < 1400; k++) {
    const a = r() * Math.PI * 2, d = (420 + r() * 1100) * z;
    const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 1.05;
    if (Math.abs(x - cx) < half + 14 * z && Math.abs(y - cy) < half + 14 * z) continue;
    if (x < -10 || x > w + 10 || y < -10 || y > h + 10) continue;
    const s = (10 + r() * 6) * z;
    c.fillStyle = cols[k % 3]; c.beginPath(); c.arc(x, y, s, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(106,80,112,0.6)'; c.beginPath(); c.arc(x - 2 * z, y - 3 * z, 4 * z, 0, Math.PI * 2); c.fill();
  }
  // the platform: a clay square with its wooden edge, and the ring on it
  const S = half * 2 + 30 * z;
  c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(cx - S / 2 + 8 * z, cy - S / 2 + 14 * z, S, S);
  c.fillStyle = '#9a6a3c'; c.fillRect(cx - S / 2, cy - S / 2, S, S);
  c.fillStyle = '#b07a46'; c.fillRect(cx - S / 2 + 14 * z, cy - S / 2 + 14 * z, S - 28 * z, S - 28 * z);
  for (let k = 0; k < 40; k++) {
    c.fillStyle = k % 2 ? 'rgba(168,114,66,0.5)' : 'rgba(184,130,76,0.5)';
    c.fillRect(cx - S / 2 + 14 * z, cy - S / 2 + 14 * z + k * ((S - 28 * z) / 40), S - 28 * z, 8 * z);
  }
  c.lineWidth = 10 * z; c.strokeStyle = '#6a4422'; c.strokeRect(cx - S / 2 + 4 * z, cy - S / 2 + 4 * z, S - 8 * z, S - 8 * z);
  const disc = (rr: number, col: string) => { c.fillStyle = col; c.beginPath(); c.arc(cx, cy, rr, 0, Math.PI * 2); c.fill(); };
  disc(R, '#e6cf9a'); disc(R * 0.82, '#d8bd84'); disc(R * 0.62, '#e2c991');
  c.lineWidth = 20 * z; c.strokeStyle = '#6a4a1c'; c.beginPath(); c.arc(cx, cy, R + 8 * z, 0, Math.PI * 2); c.stroke();
  c.lineWidth = 13 * z; c.strokeStyle = '#cdb060'; c.beginPath(); c.arc(cx, cy, R + 8 * z, 0, Math.PI * 2); c.stroke();
  c.lineWidth = 4 * z; c.strokeStyle = 'rgba(255,240,190,0.5)'; c.beginPath(); c.arc(cx, cy, R + 6 * z, 0, Math.PI * 2); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.9)';
  c.fillRect(cx - 36 * z, cy - 52 * z, 72 * z, 8 * z); c.fillRect(cx - 36 * z, cy + 44 * z, 72 * z, 8 * z);
  hallCache = { key, cv };
  return cv;
}

/** A roof tassel (fusa) on its cord. */
function fusa(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string, sway: number): void {
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x - 2 * s, -10, 4 * s, y + 10);
  c.save(); c.translate(x, y); c.rotate(sway);
  c.fillStyle = col; c.beginPath(); c.moveTo(0, -4 * s); c.lineTo(18 * s, 70 * s); c.lineTo(-18 * s, 70 * s); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(-6 * s, 0, 4 * s, 66 * s);
  c.fillStyle = '#d9b44a'; c.beginPath(); c.arc(0, -6 * s, 8 * s, 0, Math.PI * 2); c.fill();
  c.restore();
}

export const SUMO_INTRO = sceneIntro({
  background: '#140e18',
  dimColor: '14,8,12',
  scene(c, t, w, h, u, kit) {
    const land = w > h, d = Math.min(kit.dpr, 2);
    const R = land ? Math.min(h * 0.32, 236 * u) : Math.min(w * 0.4, 290 * u);
    const cx = w / 2, cy = land ? h * 0.5 : Math.min(h * 0.45, (h - 170 * u) / 2 + 20 * u);
    const z = R / 300;
    // the bump shakes the hall a little
    const sh = (1 - seg(t, HIT, HIT + 0.35)) * (t > HIT ? 1 : 0);
    const ox = Math.sin(t * 90) * 7 * u * sh, oy = Math.cos(t * 77) * 5 * u * sh;
    c.save(); c.translate(ox, oy);
    c.save(); c.scale(1 / d, 1 / d);
    c.drawImage(hall(w * d, h * d, cx * d, cy * d, R * d), 0, 0);
    c.restore();
    // the crowd bounces after the win (a few heads in front rows)
    const cheer = seg(t, WIN, WIN + 0.2);
    if (cheer > 0) {
      const r = introRng(21);
      for (let k = 0; k < 70; k++) {
        const a = r() * Math.PI * 2, dd = (380 + r() * 260) * z, ph = r() * 6;
        const x = cx + Math.cos(a) * dd, y = cy + Math.sin(a) * dd * 1.05;
        if (Math.abs(x - cx) < 360 * z && Math.abs(y - cy) < 360 * z) continue;
        const hop = Math.abs(Math.sin(t * 11 + ph)) * 9 * z * cheer;
        c.fillStyle = ['#ffd23f', '#ff8a6a', '#e8e4d8'][k % 3];
        c.beginPath(); c.arc(x, y - hop, (7 + r() * 4) * z, 0, Math.PI * 2); c.fill();
      }
    }
    // the roof's tassels at the corners
    const fs = z * 1.3, sway = Math.sin(t * 1.6) * 0.05;
    const fx = R + 140 * z;
    if (land) {
      fusa(c, cx - fx - 60 * z, cy - 210 * z, fs, '#3b6fd0', sway); fusa(c, cx - fx - 60 * z, cy + 150 * z, fs, '#2c8a4a', -sway);
      fusa(c, cx + fx + 60 * z, cy - 210 * z, fs, '#e8e4d8', -sway); fusa(c, cx + fx + 60 * z, cy + 150 * z, fs, '#c8302a', sway);
    }
    const ws = 128 * (WR(R) / 44);
    const red = wrestler('#ec3013', '#7a1006', ws * d), blue = wrestler('#3e9bff', '#0b3c78', ws * d);
    const put = (img: HTMLCanvasElement, x: number, y: number, ang: number, sc = 1) => {
      c.save(); c.translate(x, y); c.rotate(ang); c.scale(sc, sc);
      c.drawImage(img, -ws / 2, -ws / 2, ws, ws);
      c.restore();
    };
    // start: red on the lower line, blue on the upper one, crouched and breathing
    const startR = [cx, cy + 100 * z], startB = [cx, cy - 100 * z];
    const breathe = 1 + 0.025 * Math.sin(t * 5);
    // red: rocks back (anticipation), charges, follows through
    const back = E.out(seg(t, 0.95, CHARGE)) - E.inOut(seg(t, CHARGE, HIT));
    const push = E.out(seg(t, HIT, OUT));
    const contact = [startB[0], startB[1] + 70 * z];
    const outD = R + 30 * z - 100 * z; // how far blue travels to reach the rope
    let rx = startR[0], ry = startR[1] + back * 26 * z;
    if (t >= CHARGE) {
      const p = E.inOut(seg(t, CHARGE, HIT));
      rx = lerp(startR[0], contact[0], p); ry = lerp(startR[1] + 26 * z, contact[1] + 44 * z, p);
    }
    // blue is shoved along DIR from its line to the rope, then over it, and plops down outside
    const bTravel = push * outD + E.out(seg(t, OUT, LAND)) * 110 * z;
    const bx = startB[0] + DIR[0] * bTravel, by = startB[1] + DIR[1] * bTravel;
    if (t >= HIT) { // red follows through, keeping close behind blue until the rope
      const f = Math.min(push * outD, outD - 30 * z), k = E.out(seg(t, HIT, HIT + 0.2));
      rx = lerp(rx, startB[0] + DIR[0] * (f - 112 * z), k); ry = lerp(ry, startB[1] + DIR[1] * (f - 112 * z), k);
    }
    const redAng = lerp(-Math.PI / 2, Math.atan2(DIR[1], DIR[0]), E.out(seg(t, HIT, HIT + 0.25)));
    // the dash streaks behind red
    const dash = seg(t, CHARGE, HIT + 0.1);
    if (dash > 0 && dash < 1) {
      c.strokeStyle = `rgba(255,240,200,${0.5 * (1 - dash)})`; c.lineWidth = 6 * z; c.lineCap = 'round';
      for (const s of [-1, 0, 1]) { c.beginPath(); c.moveTo(rx + s * 22 * z, ry + 50 * z); c.lineTo(rx + s * 22 * z, ry + 140 * z); c.stroke(); }
    }
    // dust: kicked up behind blue's feet as it slides, and the plop outside the ring
    const r = introRng(3);
    for (let k = 0; k < 18; k++) {
      const at = HIT + 0.05 + k * 0.035, s = t - at;
      if (s < 0 || s > 0.6 || at > OUT + 0.1) continue;
      const tr = E.out(seg(at, HIT, OUT)) * outD;
      const x = startB[0] + DIR[0] * tr + (r() - 0.5) * 50 * z, y = startB[1] + DIR[1] * tr + (r() - 0.5) * 30 * z;
      c.fillStyle = `rgba(224,192,144,${0.7 * (1 - s / 0.6)})`;
      c.beginPath(); c.arc(x, y, (6 + s * 30) * z, 0, Math.PI * 2); c.fill();
    }
    const plop = t - LAND;
    if (plop > 0 && plop < 0.9) {
      const q = introRng(8);
      for (let k = 0; k < 14; k++) {
        const a = q() * Math.PI * 2, v = (60 + q() * 120) * z;
        c.fillStyle = `rgba(224,192,144,${0.75 * (1 - plop / 0.9)})`;
        c.beginPath(); c.arc(bx + Math.cos(a) * v * plop, by + Math.sin(a) * v * plop * 0.8, (8 + plop * 26) * z, 0, Math.PI * 2); c.fill();
      }
    }
    // blue: spins a little as it slides, wobbles on landing
    const spin = t < HIT ? 0 : E.out(seg(t, HIT, LAND)) * 0.9;
    const wob = plop > 0 ? Math.sin(plop * 18) * Math.exp(-plop * 5) * 0.18 : 0;
    const lift = Math.sin(Math.PI * seg(t, OUT, LAND)) * 0.12;
    put(blue, bx, by, Math.PI / 2 + spin + wob, breathe + lift);
    put(red, rx, ry, redAng, breathe * (t >= HIT && t < HIT + 0.15 ? 1.08 : 1));
    // the bump: a white flash and a ring between them
    const hit = seg(t, HIT, HIT + 0.35);
    if (hit > 0 && hit < 1) {
      const hx = (rx + bx) / 2, hy = (ry + by) / 2;
      c.fillStyle = `rgba(255,250,230,${0.8 * (1 - hit)})`;
      c.beginPath(); c.arc(hx, hy, (30 + 50 * hit) * z, 0, Math.PI * 2); c.fill();
      c.strokeStyle = `rgba(255,210,63,${1 - hit})`; c.lineWidth = 6 * z;
      c.beginPath(); c.arc(hx, hy, (40 + 120 * hit) * z, 0, Math.PI * 2); c.stroke();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + 0.3, r0 = (50 + 80 * hit) * z;
        c.beginPath(); c.moveTo(hx + Math.cos(a) * r0, hy + Math.sin(a) * r0); c.lineTo(hx + Math.cos(a) * (r0 + 26 * z), hy + Math.sin(a) * (r0 + 26 * z)); c.stroke();
      }
    }
    // the rope flashes where blue crossed it
    const cross = seg(t, OUT, OUT + 0.4);
    if (cross > 0 && cross < 1) {
      const a = Math.atan2(DIR[1], DIR[0]);
      c.strokeStyle = `rgba(255,226,122,${1 - cross})`; c.lineWidth = 16 * z; c.lineCap = 'round';
      c.beginPath(); c.arc(cx, cy, R + 8 * z, a - 0.35, a + 0.35); c.stroke();
    }
    // the win: a gold ring round red and sparkles rising
    const win = seg(t, WIN, WIN + 0.3);
    if (win > 0) {
      c.strokeStyle = `rgba(255,210,63,${0.9 - 0.3 * Math.sin(t * 8) * 0.5})`; c.lineWidth = 5 * z;
      c.beginPath(); c.arc(rx, ry, ws * 0.5 * (0.8 + 0.2 * E.outBack(win)), 0, Math.PI * 2); c.stroke();
      const s = t - WIN, q = introRng(5);
      for (let k = 0; k < 22; k++) {
        const a = q() * Math.PI * 2, v = (60 + q() * 160) * z, life = 0.7 + q() * 0.6;
        if (s > life) continue;
        const f = 1 - s / life, size = Math.max(2, 7 * z * f);
        c.fillStyle = k % 2 ? `rgba(255,210,63,${f})` : `rgba(255,255,255,${f})`;
        c.fillRect(rx + Math.cos(a) * v * s - size / 2, ry + Math.sin(a) * v * s - 60 * z * s - size / 2, size, size);
      }
    }
    c.restore();
  },
});

/** The wrestler radius for a ring of radius R (the game's 44 on a ring of 300, a little larger here). */
function WR(R: number): number { return R * 44 * 1.3 / 300; }
