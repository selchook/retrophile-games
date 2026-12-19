// Color Gate's boot intro (src/core/intro-kit.ts `sceneIntro`): the violet neon night. A four-colour
// ring spins above the cyan ball; the ball hops up through the cyan arc as it swings into line,
// grabs the gold star in the ring's heart, slips out through the top as cyan comes round again
// and flies into the colour orb, which repaints it magenta in a burst; then the logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg, shadeColor } from '@core';
import { PALETTE } from './gates';

const TAU = Math.PI * 2;
const [CYAN, MAGENTA] = PALETTE;
const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

// the world in the game's units (720 across): the ball starts at y 0, the ring and the orb above
const G = 1750, HOP = -650, BALL_R = 20, RING_R = 175, RING_T = 28;
const RING_Y = -400, ORB_Y = -650, RING2_Y = -1080;
// the climb, then hops 0.743 s apart (one hop's flight) that hold the ball in place
const HOPS = [1.15, 1.45, 1.75, 2.05, 2.35, 2.65, 2.95, 3.693, 4.436, 5.179];
const DT = 1 / 240;

/** The ball's height over time (hops under gravity, resting on the floor before the first). */
const TRACK: Float32Array = (() => {
  const n = Math.ceil(5.6 / DT), out = new Float32Array(n);
  let y = 0, v = 0, k = 0;
  for (let i = 0; i < n; i++) {
    const t = i * DT;
    while (k < HOPS.length && HOPS[k] <= t) { v = HOP; k++; }
    if (k > 0) { v += G * DT; y += v * DT; }
    if (y > 0) { y = 0; v = 0; }
    out[i] = y;
  }
  return out;
})();
const ballY = (t: number): number => TRACK[Math.min(TRACK.length - 1, Math.max(0, Math.round(t / DT)))];
/** The first time the ball rises past height `y`. */
function crossing(y: number): number {
  for (let i = 0; i < TRACK.length; i++) if (TRACK[i] <= y) return i * DT;
  return 5;
}
const T_BOTTOM = crossing(RING_Y + RING_R + RING_T / 2 + BALL_R);
const T_STAR = crossing(RING_Y);
const T_TOP = crossing(RING_Y - RING_R + RING_T / 2 + BALL_R);
const T_ORB = crossing(ORB_Y + 20);
// the ring turns so cyan (arc 0) faces down as the ball enters and up as it leaves
const SPIN = Math.PI / (T_TOP - T_BOTTOM);
const ringAngle = (t: number): number => Math.PI / 2 - Math.PI / 4 + SPIN * (t - T_BOTTOM);

/** The camera's height: it climbs after the ball and never goes back down. */
function camY(t: number): number {
  let m = 0;
  for (let s = 0; s <= t; s += 1 / 60) m = Math.min(m, ballY(s) + 140);
  return m;
}

/** A neon stroke without blur: two soft halos, the tube and its bright core. */
function neonArc(c: CanvasRenderingContext2D, x: number, y: number, r: number, a0: number, a1: number, th: number, col: number): void {
  c.lineCap = 'round';
  for (const [wd, al] of [[th + 22, 0.12], [th + 10, 0.22], [th, 1]] as const) {
    c.strokeStyle = rgba(col, al); c.lineWidth = wd;
    c.beginPath(); c.arc(x, y, r, a0, a1); c.stroke();
  }
  c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = Math.max(1, th * 0.16);
  c.beginPath(); c.arc(x, y, r - th * 0.22, a0 + 0.03, a1 - 0.03); c.stroke();
}

function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, a: number): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`);
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
}

function ball(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: number): void {
  glow(c, x, y, r * 2.6, `${(col >> 16) & 255},${(col >> 8) & 255},${col & 255}`, 0.45);
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.06, x, y, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, rgba(shadeColor(col, 0.4))); g.addColorStop(0.85, rgba(col)); g.addColorStop(1, rgba(shadeColor(col, -0.35)));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.lineWidth = Math.max(1.5, r * 0.1); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.stroke();
}

function star(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  glow(c, x, y, r * 2.4, '255,210,63', 0.5);
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
  const g = c.createLinearGradient(0, y - r, 0, y + r);
  g.addColorStop(0, '#fff3a6'); g.addColorStop(0.5, '#ffd23f'); g.addColorStop(1, '#f39a1a');
  c.fillStyle = g; c.fill();
  c.lineJoin = 'round'; c.lineWidth = Math.max(1.2, r * 0.12); c.strokeStyle = '#a8560c'; c.stroke();
}

function orb(c: CanvasRenderingContext2D, x: number, y: number, r: number, spin: number): void {
  glow(c, x, y, r * 2.2, '255,255,255', 0.25);
  PALETTE.forEach((col, i) => {
    c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, spin + (i * TAU) / 4, spin + ((i + 1) * TAU) / 4); c.closePath();
    c.fillStyle = rgba(col); c.fill();
  });
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.05, x, y, r);
  g.addColorStop(0, 'rgba(255,255,255,0.75)'); g.addColorStop(0.4, 'rgba(255,255,255,0.1)'); g.addColorStop(1, 'rgba(0,0,0,0.35)');
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = g; c.fill();
  c.lineWidth = Math.max(1.5, r * 0.1); c.strokeStyle = '#ffffff'; c.stroke();
}

let sky: { key: string; cv: HTMLCanvasElement } | null = null;
/** The violet night with its colour clouds (cached per size). */
function night(w: number, h: number): HTMLCanvasElement {
  const key = `${w}x${h}`;
  if (sky?.key === key) return sky.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w); cv.height = Math.ceil(h);
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0b0820'); g.addColorStop(0.55, '#1a1036'); g.addColorStop(1, '#2a1240');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const r = introRng(3), m = Math.max(w, h);
  for (let i = 0; i < 9; i++) {
    const x = r() * w, y = r() * h, rad = (0.15 + r() * 0.25) * m, col = PALETTE[i % 4];
    const n = c.createRadialGradient(x, y, 0, x, y, rad);
    n.addColorStop(0, rgba(col, 0.12)); n.addColorStop(1, rgba(col, 0));
    c.fillStyle = n; c.fillRect(0, 0, w, h);
  }
  const v = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.4, w / 2, h / 2, m * 0.7);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.5)');
  c.fillStyle = v; c.fillRect(0, 0, w, h);
  sky = { key, cv };
  return cv;
}

export const GATE_INTRO = sceneIntro({
  background: '#0b0820',
  dimColor: '8,5,22',
  scene(c, t, w, h, u) {
    const land = w > h;
    c.drawImage(night(w, h), 0, 0, w, h);
    // the world's scale: the ring must fit a landscape screen's height
    const k = land ? Math.min(u * 0.82, h / 860) : u;
    const cam = camY(t);
    const baseY = land ? h * 0.8 : h * 0.68;
    const sy = (wy: number) => baseY + (wy - cam) * k;
    const cx = w / 2;

    // two layers of stars that slide down as the camera climbs
    for (let layer = 0; layer < 2; layer++) {
      const r = introRng(11 + layer * 7), par = 0.3 + layer * 0.35, n = land ? 70 : 90;
      for (let i = 0; i < n; i++) {
        const x = r() * w, y0 = r() * h, big = r() < 0.12, col = r() < 0.6 ? 0xffffff : PALETTE[Math.floor(r() * 4)];
        const y = (((y0 - cam * k * par) % h) + h) % h;
        const tw = 0.55 + 0.45 * Math.sin(t * (2 + r() * 3) + i);
        c.fillStyle = rgba(col, (big ? 0.9 : 0.5) * tw);
        const z = (big ? 3 : 1.6) * Math.max(1, u * 1.2);
        c.fillRect(x, y, z, z);
      }
    }

    // the ring: four neon quarters turning
    const ry = sy(RING_Y), rr = RING_R * k, th = RING_T * k;
    const a = ringAngle(t);
    PALETTE.forEach((col, i) => {
      const a0 = a + (i * Math.PI) / 2;
      neonArc(c, cx, ry, rr, a0 + 0.04, a0 + Math.PI / 2 - 0.04, th, col);
    });
    // the next gate above, waiting with magenta at its foot
    const r2 = sy(RING2_Y), a2 = Math.PI / 4 + 0.9 * (t - 3.6);
    PALETTE.forEach((col, i) => {
      const a0 = a2 + (i * Math.PI) / 2;
      neonArc(c, cx, r2, rr, a0 + 0.04, a0 + Math.PI / 2 - 0.04, th, col);
    });
    star(c, cx, r2, (26 + 3 * Math.sin(t * 7)) * k);
    // a flash on the arc the ball slips through
    for (const tp of [T_BOTTOM, T_TOP]) {
      const f = seg(t, tp, tp + 0.35);
      if (f > 0 && f < 1) {
        const yy = tp === T_BOTTOM ? ry + rr : ry - rr;
        glow(c, cx, yy, (40 + 60 * f) * k, '62,230,255', 0.8 * (1 - f));
      }
    }

    // the star in the ring's heart, taken in a pop of sparkles
    if (t < T_STAR) star(c, cx, ry, (26 + 3 * Math.sin(t * 7)) * k);
    const sp = seg(t, T_STAR, T_STAR + 0.6);
    if (sp > 0 && sp < 1) {
      c.strokeStyle = `rgba(255,210,63,${1 - sp})`; c.lineWidth = 4 * k * (1 - sp) + 1;
      c.beginPath(); c.arc(cx, ry, (20 + 90 * E.out(sp)) * k, 0, TAU); c.stroke();
      const r = introRng(9);
      for (let i = 0; i < 12; i++) {
        const an = r() * TAU, d = (40 + r() * 110) * k * E.out(sp);
        star(c, cx + Math.cos(an) * d, ry + Math.sin(an) * d, 7 * k * (1 - sp));
      }
    }

    // the colour orb, then a burst in the four colours as it repaints the ball
    const oy = sy(ORB_Y);
    if (t < T_ORB) orb(c, cx, oy, 30 * k * (1 + 0.06 * Math.sin(t * 6)), t * 1.5);
    const op = seg(t, T_ORB, T_ORB + 0.8);
    if (op > 0 && op < 1) {
      glow(c, cx, oy, 160 * k * E.out(op), '255,79,163', 0.7 * (1 - op));
      const r = introRng(21);
      for (let i = 0; i < 26; i++) {
        const an = r() * TAU, d = (60 + r() * 220) * k * E.out(op), z = (4 + r() * 6) * k * (1 - op);
        c.fillStyle = rgba(PALETTE[i % 4]);
        c.beginPath(); c.arc(cx + Math.cos(an) * d, oy + Math.sin(an) * d + 80 * k * op * op, z, 0, TAU); c.fill();
      }
    }

    // the ball and its trail, cyan until the orb, then magenta
    const col = t < T_ORB ? CYAN : MAGENTA;
    for (let i = 6; i >= 1; i--) {
      const ty = sy(ballY(t - i * 0.03));
      c.fillStyle = rgba(col, 0.32 - i * 0.045);
      c.beginPath(); c.arc(cx, ty, BALL_R * k * (1 - i * 0.1), 0, TAU); c.fill();
    }
    const by = sy(ballY(t));
    // a squash on each hop
    let sq = 0;
    for (const h0 of HOPS) { const p = seg(t, h0, h0 + 0.12); if (p > 0 && p < 1) sq = Math.sin(p * Math.PI) * 0.18; }
    c.save();
    c.translate(cx, by); c.scale(1 - sq, 1 + sq);
    ball(c, 0, 0, BALL_R * k * 1.15, col);
    c.restore();
  },
});
