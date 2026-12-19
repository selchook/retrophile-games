// Fruit Slash's boot intro (src/core/intro-kit.ts `sceneIntro`): the dark chopping board of the
// game. An orange, a watermelon and a kiwi are tossed up from below; at the top of their arcs the
// glowing blade sweeps through all three in one stroke, the halves spin apart, juice splashes and
// stains the board and a ring of gold stars pops for the combo; then the Fruit Slash logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { FRUITS, type FruitKind } from './art';

const TAU = Math.PI * 2;
const hex = (c: number, a = 1) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
const kind = (key: string): FruitKind => FRUITS.find((f) => f.key === key) ?? FRUITS[0];

const SL0 = 1.95, SL1 = 2.2;           // the blade's stroke
const G = 1500;                         // gravity (design units / s²)

// ------------------------------------------------------------------ fruit sprites (cached per size)

const sprites = new Map<string, HTMLCanvasElement>();
function sprite(f: FruitKind, half: boolean, R: number): HTMLCanvasElement {
  const px = Math.max(8, Math.round(R));
  const key = `${f.key}|${half ? 'h' : 'w'}|${px}`;
  const hit = sprites.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  const pad = Math.ceil(px * 0.25);
  cv.width = cv.height = 2 * (px + pad);
  const c = cv.getContext('2d')!;
  c.translate(px + pad, px + pad);
  if (half) paintHalf(c, f, px); else paintWhole(c, f, px);
  sprites.set(key, cv);
  return cv;
}

function circle(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void {
  c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
}

/** A whole fruit as the game paints it, centred on (0, 0), radius r. */
function paintWhole(c: CanvasRenderingContext2D, f: FruitKind, r: number): void {
  const k = r / f.r;
  circle(c, 4 * k, 6 * k, r, 'rgba(0,0,0,0.25)');
  if (f.key === 'lemon') {
    c.fillStyle = hex(f.skinDark); c.beginPath(); c.ellipse(0, 0, r * 1.05, r * 0.85, 0, 0, TAU); c.fill();
    c.fillStyle = hex(f.skin); c.beginPath(); c.ellipse(-2 * k, -3 * k, r * 0.97, r * 0.77, 0, 0, TAU); c.fill();
    circle(c, r - 2 * k, 0, 6 * k, hex(f.skinDark)); circle(c, -r + 2 * k, 0, 6 * k, hex(f.skinDark));
  } else {
    circle(c, 0, 0, r, hex(f.skinDark));
    circle(c, -3 * k, -4 * k, r - 4 * k, hex(f.skin));
  }
  c.save();
  c.beginPath(); c.arc(0, 0, r - 2 * k, 0, TAU); c.clip();
  if (f.key === 'melon') {
    c.strokeStyle = hex(f.skinDark, 0.9); c.lineWidth = 8 * k; c.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      const x = i * 24 * k, hh = Math.sqrt(Math.max(0, r * r - x * x)) - 6 * k;
      c.beginPath(); c.moveTo(x, -hh); c.quadraticCurveTo(x + (i % 2 ? 10 : -10) * k, 0, x + (i % 2 ? 6 : -6) * k, hh); c.stroke();
    }
  }
  if (f.key === 'orange') {
    c.fillStyle = hex(f.skinDark, 0.5);
    for (let i = 0; i < 26; i++) { const a = i * 2.4, d = ((i * 7) % (f.r - 12)) * k; c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d, 2 * k, 0, TAU); c.fill(); }
  }
  if (f.key === 'kiwi') {
    c.fillStyle = 'rgba(94,58,24,0.6)';
    for (let i = 0; i < 40; i++) { const a = i * 2.1, d = ((i * 11) % (f.r - 6)) * k; c.fillRect(Math.cos(a) * d, Math.sin(a) * d, 2 * k, 3 * k); }
  }
  if (f.key === 'plum') {
    c.strokeStyle = hex(f.skinDark, 0.8); c.lineWidth = 3 * k;
    c.beginPath(); c.arc(10 * k, 0, r - 10 * k, -1.9, 1.9); c.stroke();
  }
  c.restore();
  if (f.key === 'orange') { c.fillStyle = '#3a7d1e'; c.beginPath(); c.ellipse(4 * k, -r + 6 * k, 9 * k, 4.5 * k, 0, 0, TAU); c.fill(); }
  if (f.key === 'apple' || f.key === 'plum') {
    c.strokeStyle = '#5a3010'; c.lineWidth = 5 * k; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, -r + 7 * k); c.lineTo(5 * k, -r - 4 * k); c.stroke();
    if (f.key === 'apple') { c.fillStyle = '#3fa34d'; c.beginPath(); c.ellipse(18 * k, -r + 4 * k, 13 * k, 6 * k, 0, 0, TAU); c.fill(); }
  }
  // the highlight
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(-r * 0.38, -r * 0.42, r * 0.27, r * 0.16, 0, 0, TAU); c.fill();
  circle(c, -r * 0.5, -r * 0.5, 4 * k, 'rgba(255,255,255,0.6)');
}

/** Half a fruit: its cut face as the game paints it (rind ring, flesh, seeds), flat edge along y = 0, dome up. */
function paintHalf(c: CanvasRenderingContext2D, f: FruitKind, r: number): void {
  const k = r / f.r;
  const dome = (rad: number, fill: string) => { c.fillStyle = fill; c.beginPath(); c.arc(0, 0, rad, Math.PI, 0); c.closePath(); c.fill(); };
  dome(r, hex(f.skinDark));
  dome(r - 6 * k, hex(f.rind));
  dome(r - 12 * k, hex(f.flesh));
  c.fillStyle = hex(f.seed);
  if (f.key === 'melon') {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + 0.3 + i * 0.33, d = r * 0.55 + (i % 2) * 8 * k;
      c.beginPath(); c.ellipse(Math.cos(a) * d, Math.sin(a) * d, 3 * k, 5 * k, a + Math.PI / 2, 0, TAU); c.fill();
    }
  } else if (f.key === 'kiwi') {
    dome(r * 0.28, '#f4ffe0');
    c.fillStyle = hex(f.seed);
    for (let i = 0; i < 10; i++) { const a = Math.PI + 0.15 + i * 0.31; circle(c, Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, 2.5 * k, hex(f.seed)); }
  } else if (f.key === 'orange' || f.key === 'lemon') {
    c.strokeStyle = hex(f.rind, 0.9); c.lineWidth = 3 * k;
    for (let i = 1; i < 6; i++) {
      const a = Math.PI + (i * Math.PI) / 6;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * (r - 12 * k), Math.sin(a) * (r - 12 * k)); c.stroke();
    }
  } else {
    c.beginPath(); c.ellipse(-9 * k, -12 * k, 3.5 * k, 6 * k, 0, 0, TAU); c.ellipse(9 * k, -12 * k, 3.5 * k, 6 * k, 0, 0, TAU); c.fill();
  }
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(-r + 8 * k, -4 * k, (r - 8 * k) * 2, 3 * k);
}

// ------------------------------------------------------------------ the chopping board (cached per size)

let board: { key: string; canvas: HTMLCanvasElement } | null = null;
function boardLayer(w: number, h: number, u: number): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(h)}`;
  if (board?.key === key) return board.canvas;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
  const c = cv.getContext('2d')!;
  const plank = Math.round(120 * u);
  const r = introRng(11);
  for (let i = 0; i * plank < w; i++) {
    const x = i * plank;
    c.fillStyle = i % 2 ? '#4a2c17' : '#412612'; c.fillRect(x, 0, plank, h);
    c.fillStyle = '#2a170b'; c.fillRect(x, 0, Math.max(2, 5 * u), h);
    c.fillStyle = 'rgba(90,56,32,0.5)'; c.fillRect(x + 5 * u, 0, Math.max(1, 3 * u), h);
    for (let k = 0; k < 9; k++) {
      c.fillStyle = 'rgba(47,26,12,0.45)';
      c.fillRect(x + (20 + r() * 80) * u, r() * h, 4 * u, (60 + r() * 90) * u);
    }
    c.fillStyle = 'rgba(42,23,11,0.7)';
    c.beginPath(); c.ellipse(x + 60 * u, r() * h, 11 * u, 17 * u, 0, 0, TAU); c.fill();
  }
  const top = c.createLinearGradient(0, 0, 0, 260 * u);
  top.addColorStop(0, 'rgba(0,0,0,0.55)'); top.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = top; c.fillRect(0, 0, w, 260 * u);
  const bot = c.createLinearGradient(0, h - 300 * u, 0, h);
  bot.addColorStop(0, 'rgba(0,0,0,0)'); bot.addColorStop(1, 'rgba(0,0,0,0.6)');
  c.fillStyle = bot; c.fillRect(0, h - 300 * u, w, 300 * u);
  const side = c.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.3, w / 2, h * 0.45, Math.max(w, h) * 0.75);
  side.addColorStop(0, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,0,0,0.45)');
  c.fillStyle = side; c.fillRect(0, 0, w, h);
  board = { key, canvas: cv };
  return cv;
}

// ------------------------------------------------------------------ the scene

function star(c: CanvasRenderingContext2D, x: number, y: number, R: number): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rad = i % 2 ? R * 0.45 : R;
    if (i) c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); else c.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  c.closePath(); c.fill();
}

export const FRUIT_SLASH_INTRO = sceneIntro({
  background: '#1e0f06',
  dimColor: '18,9,4',
  scene(c, t, w, h, u, kit) {
    const dpr = kit.dpr;
    const put = (sp: HTMLCanvasElement) => c.drawImage(sp, -sp.width / dpr / 2, -sp.height / dpr / 2, sp.width / dpr, sp.height / dpr);
    const portrait = h > w;
    c.drawImage(boardLayer(w, h, u), 0, 0, w, h);
    const cx = w / 2;
    const k = portrait ? 1.5 : 1.35;
    // the blade's stroke: a straight line rising left to right through the three apexes
    const spread = (portrait ? 200 : 250) * u, rise = (portrait ? 140 : 90) * u;
    const midY = h * (portrait ? 0.4 : 0.4);
    const P0 = { x: cx - spread * 1.75, y: midY + rise * 1.75 }, P1 = { x: cx + spread * 1.75, y: midY - rise * 1.75 };
    const head = (time: number) => {
      const p = E.out(seg(time, SL0, SL1));
      return { x: P0.x + (P1.x - P0.x) * p, y: P0.y + (P1.y - P0.y) * p };
    };
    const ang = Math.atan2(P1.y - P0.y, P1.x - P0.x);
    // the three fruit: their apex sits on the stroke, reached as the blade passes
    const cutAt = (x: number) => {
      const target = (x - P0.x) / (P1.x - P0.x);
      // invert E.out: 1 - (1 - p)^3 = target
      return SL0 + (1 - Math.cbrt(1 - target)) * (SL1 - SL0);
    };
    const fruit = [
      { f: kind('orange'), x: cx - spread, y: midY + rise, t0: 0.85, spin: -2.4 },
      { f: kind('melon'), x: cx, y: midY, t0: 0.95, spin: 1.6 },
      { f: kind('kiwi'), x: cx + spread, y: midY - rise, t0: 0.9, spin: 2.8 },
    ];
    for (const fr of fruit) {
      const tc = cutAt(fr.x);
      const R = fr.f.r * u * k;
      const y0 = h + R + 20 * u;
      const A = (y0 - fr.y) / ((tc - fr.t0) ** 2);
      const drift = (portrait ? 30 : 60) * u * Math.sign(fr.x - cx);
      // juice stains left on the board
      if (t >= tc) {
        const r = introRng(fr.f.key.length * 13);
        c.fillStyle = hex(fr.f.juice, 0.4 * Math.min(1, (t - tc) * 6) * (1 - 0.6 * seg(t, tc + 0.4, tc + 1.4)));
        for (let i = 0; i < 4; i++) {
          const a = r() * TAU, d = (0.3 + r()) * R;
          c.beginPath(); c.ellipse(fr.x + Math.cos(a) * d, fr.y + Math.sin(a) * d, R * (0.1 + r() * 0.14), R * (0.08 + r() * 0.1), r() * 3, 0, TAU); c.fill();
        }
      }
      if (t < fr.t0) continue;
      if (t < tc) {
        // whole, on its arc
        const s = t - tc;
        const x = fr.x + drift * s, y = fr.y + A * s * s;
        const sp = sprite(fr.f, false, R * dpr);
        c.save(); c.translate(x, y); c.rotate(fr.spin * (t - fr.t0) * 0.6);
        put(sp);
        c.restore();
        continue;
      }
      // cut: two halves fly apart across the stroke, spinning, and fall
      const s = t - tc;
      const sp = sprite(fr.f, true, R * dpr);
      const nx = Math.cos(ang - Math.PI / 2), ny = Math.sin(ang - Math.PI / 2);
      for (const side of [1, -1]) {
        const v = 220 * u;
        const x = fr.x + drift * s + nx * v * s * side + Math.cos(ang) * 80 * u * s;
        const y = fr.y + ny * v * s * side - 260 * u * s + 0.5 * G * u * s * s;
        c.save(); c.translate(x, y);
        c.rotate(ang + (side > 0 ? 0 : Math.PI) + side * fr.spin * s * 0.9);
        put(sp);
        c.restore();
      }
      // juice drops
      const r = introRng(fr.f.key.length * 7 + 3);
      for (let i = 0; i < 14; i++) {
        const a = r() * TAU, v = (180 + r() * 420) * u, life = 0.5 + r() * 0.4, sz = (4 + r() * 7) * u * k;
        if (s > life) continue;
        const x = fr.x + Math.cos(a) * v * s, y = fr.y + Math.sin(a) * v * s + 0.5 * G * u * s * s;
        c.fillStyle = hex(fr.f.juice, 1 - s / life);
        c.beginPath(); c.arc(x, y, sz * (1 - 0.5 * s / life), 0, TAU); c.fill();
      }
      // a flash where it was cut
      const fl = 1 - seg(s, 0, 0.18);
      if (fl > 0) {
        c.fillStyle = `rgba(255,255,255,${0.7 * fl})`;
        c.beginPath(); c.arc(fr.x, fr.y, R * (0.6 + 0.8 * (1 - fl)), 0, TAU); c.fill();
      }
    }

    // the blade's streak: a cyan glow round a white core, tapering to the tail
    if (t >= SL0 && t < SL1 + 0.25) {
      const hd = head(t), tl = head(Math.max(SL0, t - 0.12 - Math.max(0, t - SL1) * 0.6));
      const fade = 1 - seg(t, SL1, SL1 + 0.25);
      const dx = hd.x - tl.x, dy = hd.y - tl.y, len = Math.hypot(dx, dy) || 1;
      const px = -dy / len, py = dx / len;
      const quad = (wd: number, fill: string) => {
        c.fillStyle = fill;
        c.beginPath();
        c.moveTo(tl.x, tl.y);
        c.lineTo(hd.x + px * wd, hd.y + py * wd);
        c.arc(hd.x, hd.y, wd, Math.atan2(py, px), Math.atan2(py, px) + Math.PI, true);
        c.closePath(); c.fill();
      };
      quad(16 * u * k, `rgba(62,230,255,${0.35 * fade})`);
      quad(9 * u * k, `rgba(62,230,255,${0.7 * fade})`);
      quad(4 * u * k, `rgba(255,255,255,${fade})`);
    }

    // the combo: a ring of gold stars bursting round the watermelon's cut
    const cb = seg(t, 2.25, 2.95);
    if (cb > 0 && cb < 1) {
      const mx = cx, my = midY;
      c.fillStyle = `rgba(255,214,70,${1 - seg(cb, 0.6, 1)})`;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU + 0.2, d = (60 + 200 * E.out(cb)) * u * k;
        star(c, mx + Math.cos(a) * d, my + Math.sin(a) * d * 0.8, (14 + 12 * (1 - cb)) * u * k);
      }
      c.strokeStyle = `rgba(255,240,180,${0.8 * (1 - cb)})`; c.lineWidth = 6 * u * (1 - cb) + 1;
      c.beginPath(); c.arc(mx, my, (40 + 240 * E.out(cb)) * u * k, 0, TAU); c.stroke();
    }

    // the next toss: a lemon and a plum rising behind the logo
    for (const [key, x0, t0, apex] of [['lemon', -0.55, 2.9, 0.3], ['plum', 0.5, 3.15, 0.26]] as const) {
      if (t < t0) continue;
      const f = kind(key), R = f.r * u * k, y0 = h + R + 20 * u, tA = t0 + 1.1;
      const s = t - tA, A = (y0 - h * apex) / (1.1 * 1.1);
      const x = cx + x0 * spread + 50 * u * (t - t0) * -Math.sign(x0), y = h * apex + A * s * s;
      const sp = sprite(f, false, R * dpr);
      c.save(); c.translate(x, y); c.rotate((t - t0) * 1.5);
      put(sp);
      c.restore();
    }
  },
});
