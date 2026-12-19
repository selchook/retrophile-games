// Sea Battle's boot intro (src/core/intro-kit.ts `sceneIntro`): the chart room, the enemy's 10 x 10
// sea and our fleet's small sea. The red gun sight glides over the water: one shell splashes into an
// empty square, three walk along a hidden ship, and the last sinks it, so its grey outline rises in a
// ring of light; then the Sea Battle logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { paintWater, paintShip, compass } from './sea';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const TAU = Math.PI * 2;
const N = 10;
const SHIP = { r: 6, c: 4, len: 3 };
/** The shots: square and the time the shell lands; the first misses, the rest walk along the ship. */
const SHOTS: Array<{ r: number; c: number; at: number; hit: boolean }> = [
  { r: 2, c: 2, at: 1.42, hit: false },
  { r: 6, c: 4, at: 1.86, hit: true },
  { r: 6, c: 5, at: 2.24, hit: true },
  { r: 6, c: 6, at: 2.62, hit: true },
];
const SUNK = 2.72, FLIGHT = 0.28;

const seas = new Map<string, { cv: HTMLCanvasElement; pad: number }>();
/** A sea's water at a cell of `px` device pixels (cached; the enemy's and our own). */
function sea(px: number, tint: number): { cv: HTMLCanvasElement; pad: number } {
  const key = `${px}|${tint}`;
  let s = seas.get(key);
  if (!s) {
    const pad = Math.ceil(px * 0.5), S = px * N;
    const cv = document.createElement('canvas');
    cv.width = cv.height = S + pad * 2;
    paintWater(cv.getContext('2d')!, pad, pad, px, tint, 7 + (tint & 15));
    s = { cv, pad };
    seas.set(key, s);
  }
  return s;
}

const ships = new Map<string, HTMLCanvasElement>();
/** A warship `len` squares long at a cell of `px` device pixels (cached). */
function ship(len: number, px: number): HTMLCanvasElement {
  const key = `${len}|${px}`;
  let cv = ships.get(key);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = px * len; cv.height = px;
    paintShip(cv.getContext('2d')!, len, cv.width, cv.height);
    ships.set(key, cv);
  }
  return cv;
}
/** Our own fleet on the small sea: (row, column, length, across). */
const FLEET: Array<[number, number, number, boolean]> = [[1, 1, 5, true], [3, 7, 4, false], [5, 2, 3, true], [8, 5, 3, true], [6, 0, 2, false]];

let roomCache: { key: string; cv: HTMLCanvasElement } | null = null;
/** The chart room: deep navy, a faint plotting grid and a compass rose (cached per size). */
function room(w: number, h: number, u: number): HTMLCanvasElement {
  const key = `${w}x${h}`;
  if (roomCache?.key === key) return roomCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w); cv.height = Math.ceil(h);
  const c = cv.getContext('2d')!;
  const bg = c.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#0a2140'); bg.addColorStop(1, '#040d1d');
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(95,168,255,0.06)'; c.lineWidth = 1;
  c.beginPath();
  for (let x = 0; x <= w; x += 40 * u) { c.moveTo(x, 0); c.lineTo(x, h); }
  for (let y = 0; y <= h; y += 40 * u) { c.moveTo(0, y); c.lineTo(w, y); }
  c.stroke();
  compass(c, w * 0.12, h * 0.78, 110 * u, 'rgba(143,200,255,0.08)');
  compass(c, w * 0.88, h * 0.2, 90 * u, 'rgba(143,200,255,0.06)');
  const glow = c.createRadialGradient(w / 2, h * 0.45, 40, w / 2, h * 0.45, Math.max(w, h) * 0.75);
  glow.addColorStop(0, 'rgba(60,140,230,0.14)'); glow.addColorStop(1, 'rgba(0,0,0,0.45)');
  c.fillStyle = glow; c.fillRect(0, 0, w, h);
  roomCache = { key, cv };
  return cv;
}

/** The red gun sight: a ring, four ticks and a dot. */
function sight(c: CanvasRenderingContext2D, x: number, y: number, r: number, lock: number): void {
  c.save();
  c.translate(x, y); c.rotate(lock * Math.PI / 4);
  c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = r * 0.22;
  c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke();
  c.strokeStyle = lock > 0.5 ? '#ffd23f' : '#ff4a3a'; c.lineWidth = r * 0.12;
  c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke();
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    c.beginPath(); c.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55); c.lineTo(Math.cos(a) * r * 1.4, Math.sin(a) * r * 1.4); c.stroke();
  }
  c.fillStyle = c.strokeStyle; c.beginPath(); c.arc(0, 0, r * 0.1, 0, TAU); c.fill();
  c.restore();
}

function peg(c: CanvasRenderingContext2D, x: number, y: number, r: number, hit: boolean, pop: number): void {
  const k = 1 + 0.4 * Math.sin(pop * Math.PI);
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(x + r * 0.15, y + r * 0.25, r * k, 0, TAU); c.fill();
  c.fillStyle = hit ? '#e0402e' : '#f3f2f2'; c.beginPath(); c.arc(x, y, r * k, 0, TAU); c.fill();
  c.strokeStyle = hit ? '#ffffff' : '#2c3440'; c.lineWidth = r * 0.25; c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.3 * k, 0, TAU); c.fill();
}

export const SEA_INTRO = sceneIntro({
  background: '#040d1d',
  dimColor: '3,9,20',
  scene(c, t, w, h, u, kit) {
    const land = w > h;
    c.drawImage(room(w, h, u), 0, 0, w, h);
    const side = land ? Math.min(h * 0.7, w * 0.5) : Math.min(w * 0.92, h * 0.46);
    const cs = side / N;
    const x0 = (land ? w * 0.43 : w / 2) - side / 2, y0 = (land ? h * 0.45 : h * 0.37) - side / 2;
    // our own small sea with the fleet (landscape: to the right; portrait: below), where the shells come from
    const ss = land ? Math.min(h * 0.34, w * 0.2) : Math.min(w * 0.4, h * 0.2), cs2 = ss / N;
    const ox = land ? x0 + side + (w - x0 - side) / 2 - ss / 2 : w / 2 - ss / 2;
    const oy = land ? y0 + side - ss : y0 + side + Math.max(60 * u, (h - 180 * u - y0 - side - ss) / 2);
    const at = (r: number, k: number): [number, number] => [x0 + k * cs + cs / 2, y0 + r * cs + cs / 2];

    // a jolt on each hit
    let sh = 0;
    for (const s of SHOTS) if (s.hit) { const j = 1 - seg(t, s.at, s.at + 0.22); if (j > 0 && j < 1) sh = Math.max(sh, j * (s.at > 2.5 ? 7 : 4)); }
    c.save();
    c.translate(Math.sin(t * 95) * sh * u, Math.cos(t * 71) * sh * u);

    const px2 = Math.max(6, Math.round(cs2 * kit.dpr)), k2 = cs2 / px2;
    const W2 = sea(px2, 0x0b2f52);
    c.drawImage(W2.cv, ox - W2.pad * k2, oy - W2.pad * k2, W2.cv.width * k2, W2.cv.height * k2);
    for (const [r, q, len, across] of FLEET) {
      c.save();
      c.translate(ox + q * cs2, oy + r * cs2);
      if (!across) { c.translate(cs2, 0); c.rotate(Math.PI / 2); }
      c.drawImage(ship(len, px2), 0, 0, cs2 * len, cs2);
      c.restore();
    }
    // the rival's misses on our sea
    for (const [r, q] of [[2, 4], [7, 8], [4, 1]]) peg(c, ox + q * cs2 + cs2 / 2, oy + r * cs2 + cs2 / 2, cs2 * 0.22, false, 0);
    // a muzzle flash on our flagship as each shell leaves
    for (const s of SHOTS) {
      const f = seg(t, s.at - FLIGHT, s.at - FLIGHT + 0.18);
      if (f <= 0 || f >= 1) continue;
      const mx = ox + cs2 * 3.5, my = oy + cs2 * 1.5;
      const g = c.createRadialGradient(mx, my, 0, mx, my, cs2 * 2.5);
      g.addColorStop(0, `rgba(255,240,190,${1 - f})`); g.addColorStop(1, 'rgba(255,200,90,0)');
      c.fillStyle = g; c.fillRect(mx - cs2 * 2.5, my - cs2 * 2.5, cs2 * 5, cs2 * 5);
    }

    const px = Math.max(8, Math.round(cs * kit.dpr));
    const W = sea(px, 0x0d3a6e);
    const k = cs / px;
    c.drawImage(W.cv, x0 - W.pad * k, y0 - W.pad * k, W.cv.width * k, W.cv.height * k);
    // a slow glint of swell running over the water
    const gx = x0 + ((t * 0.12) % 1.4 - 0.2) * side;
    c.save();
    c.beginPath(); c.rect(x0, y0, side, side); c.clip();
    const gl = c.createLinearGradient(gx - side * 0.15, 0, gx + side * 0.15, 0);
    gl.addColorStop(0, 'rgba(191,227,255,0)'); gl.addColorStop(0.5, 'rgba(191,227,255,0.07)'); gl.addColorStop(1, 'rgba(191,227,255,0)');
    c.fillStyle = gl; c.fillRect(x0, y0, side, side);
    c.restore();

    // the sunk ship rises into view
    const sp = seg(t, SUNK, SUNK + 0.45);
    if (sp > 0) {
      const [sx, sy] = at(SHIP.r, SHIP.c);
      c.save();
      c.globalAlpha = E.out(sp);
      const sc = lerp(0.8, 1, E.outBack(sp));
      const cx = sx - cs / 2 + (cs * SHIP.len) / 2;
      c.translate(cx, sy); c.scale(sc, sc);
      c.drawImage(ship(SHIP.len, px), (-cs * SHIP.len) / 2, -cs / 2, cs * SHIP.len, cs);
      c.strokeStyle = '#ff6a4a'; c.lineWidth = 3 * u;
      c.beginPath(); c.roundRect((-cs * SHIP.len) / 2 + 2 * u, -cs / 2 + 2 * u, cs * SHIP.len - 4 * u, cs - 4 * u, cs * 0.3); c.stroke();
      c.restore();
      const ring = seg(t, SUNK, SUNK + 0.7);
      if (ring < 1) {
        c.strokeStyle = `rgba(255,210,63,${1 - ring})`; c.lineWidth = 4 * u * (1 - ring) + 1;
        c.beginPath(); c.ellipse(cx, sy, cs * (1.6 + ring * 1.6), cs * (0.6 + ring * 1.2), 0, 0, TAU); c.stroke();
      }
    }

    // the pegs, the splashes and the hits
    for (const s of SHOTS) {
      const q = t - s.at;
      if (q < 0) continue;
      const [x, y] = at(s.r, s.c);
      if (!s.hit) {
        const p = seg(q, 0, 0.7);
        if (p < 1) {
          c.strokeStyle = `rgba(230,245,255,${1 - p})`; c.lineWidth = 4 * u;
          c.beginPath(); c.arc(x, y, cs * (0.25 + p * 1.3), 0, TAU); c.stroke();
          c.beginPath(); c.arc(x, y, cs * (0.1 + p * 0.5), 0, TAU); c.stroke();
          const r = introRng(3 + s.c);
          c.fillStyle = `rgba(230,245,255,${1 - p})`;
          for (let i = 0; i < 10; i++) {
            const a = r() * TAU, d = cs * (0.2 + r() * 0.8) * E.out(p);
            c.beginPath(); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d - Math.sin(p * Math.PI) * cs * 0.6, 3 * u * (1 - p), 0, TAU); c.fill();
          }
        }
        peg(c, x, y, cs * 0.26, false, seg(q, 0.1, 0.35));
      } else {
        // a warm glow on the hit square, flickering
        const fl = 0.5 + 0.25 * Math.sin(t * 17 + s.c) + 0.15 * Math.sin(t * 29 + s.c * 3);
        const g = c.createRadialGradient(x, y, 0, x, y, cs * 0.8);
        g.addColorStop(0, `rgba(255,170,60,${0.5 * fl})`); g.addColorStop(1, 'rgba(255,120,40,0)');
        c.fillStyle = g; c.fillRect(x - cs, y - cs, cs * 2, cs * 2);
        peg(c, x, y, cs * 0.28, true, seg(q, 0.05, 0.3));
        const p = seg(q, 0, 0.55);
        if (p < 1) {
          const fg = c.createRadialGradient(x, y, 0, x, y, cs * (0.6 + p * 1.6));
          fg.addColorStop(0, `rgba(255,250,210,${1 - p})`); fg.addColorStop(0.4, `rgba(255,170,50,${0.8 * (1 - p)})`); fg.addColorStop(1, 'rgba(255,90,30,0)');
          c.fillStyle = fg; c.fillRect(x - cs * 2.2, y - cs * 2.2, cs * 4.4, cs * 4.4);
          const r = introRng(11 + s.c);
          for (let i = 0; i < 14; i++) {
            const a = r() * TAU, d = cs * (0.3 + r() * 1.8) * E.out(p);
            c.fillStyle = i % 3 ? `rgba(255,${150 + (i * 7) % 80},40,${1 - p})` : `rgba(255,255,220,${1 - p})`;
            const z = (4 + r() * 6) * u * (1 - p);
            c.fillRect(x + Math.cos(a) * d - z / 2, y + Math.sin(a) * d - z / 2, z, z);
          }
        }
        // a thin grey smoke drifting off
        const r2 = introRng(40 + s.c);
        for (let i = 0; i < 4; i++) {
          const life = 1.2 + r2() * 0.6, ph = ((q + i * 0.35) % life) / life;
          if (q < i * 0.1) continue;
          c.fillStyle = `rgba(180,190,205,${0.28 * (1 - ph)})`;
          c.beginPath(); c.arc(x + ph * cs * 0.6, y - ph * cs * 1.1, cs * (0.12 + ph * 0.3), 0, TAU); c.fill();
        }
      }
    }
    c.restore();

    // the sight: glides from shot to shot, locks on (turns and tightens) just before each shell lands
    const lead = FLIGHT + 0.12;
    let tx: number, ty: number, lock = 0;
    const start = at(4, 8);
    const prev = (i: number): [number, number] => (i === 0 ? start : at(SHOTS[i - 1].r, SHOTS[i - 1].c));
    let i = SHOTS.findIndex((s) => t < s.at + 0.05);
    if (i < 0) i = SHOTS.length;
    if (i < SHOTS.length) {
      const s = SHOTS[i], from = prev(i), to = at(s.r, s.c);
      const t0 = i === 0 ? 1.0 : SHOTS[i - 1].at + 0.08;
      const p = E.inOut(seg(t, t0, s.at - lead));
      tx = lerp(from[0], to[0], p); ty = lerp(from[1], to[1], p);
      lock = seg(t, s.at - lead, s.at - lead + 0.12);
    } else {
      // after the sinking it drifts off over open water
      const last = prev(SHOTS.length), p = E.inOut(seg(t, SUNK + 0.2, SUNK + 1.4));
      const dst = at(3, 7);
      tx = lerp(last[0], dst[0], p) + Math.sin(t * 1.3) * cs * 0.3 * p; ty = lerp(last[1], dst[1], p) + Math.cos(t * 1.1) * cs * 0.3 * p;
    }
    sight(c, tx, ty, cs * (0.78 - lock * 0.18) * (1 + 0.05 * Math.sin(t * 6)), lock);

    // the shells: a bright tracer arcing in from our side of the screen, a shadow on the water
    for (const s of SHOTS) {
      const p = seg(t, s.at - FLIGHT, s.at);
      if (p <= 0 || p >= 1) continue;
      const [x, y] = at(s.r, s.c);
      const fx = ox + cs2 * 3.5, fy = oy + cs2 * 1.5;
      const bx = lerp(fx, x, p), by = lerp(fy, y, p) - Math.sin(p * Math.PI) * side * 0.35;
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(lerp(fx, x, p), lerp(fy, y, p), 6 * u, 3 * u, 0, 0, TAU); c.fill();
      const q = Math.max(0, p - 0.12);
      const tx2 = lerp(fx, x, q), ty2 = lerp(fy, y, q) - Math.sin(q * Math.PI) * side * 0.35;
      const g = c.createLinearGradient(tx2, ty2, bx, by);
      g.addColorStop(0, 'rgba(255,200,120,0)'); g.addColorStop(1, 'rgba(255,230,170,0.9)');
      c.strokeStyle = g; c.lineWidth = 5 * u; c.lineCap = 'round';
      c.beginPath(); c.moveTo(tx2, ty2); c.lineTo(bx, by); c.stroke();
      c.fillStyle = '#2c3440'; c.beginPath(); c.arc(bx, by, 6 * u, 0, TAU); c.fill();
      c.fillStyle = '#ffe9b0'; c.beginPath(); c.arc(bx - 1.5 * u, by - 1.5 * u, 2.5 * u, 0, TAU); c.fill();
    }
  },
});
