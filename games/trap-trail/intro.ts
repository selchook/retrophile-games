// Trap Trail's boot intro (src/core/intro-kit.ts `sceneIntro`): floating grass isles in a bright sky.
// The little hero sprints along the first isle, leaps the gap over a whirring saw blade, grabs three
// coins on the way, lands in a puff of dust and slaps the goal flag, which shoots up its pole in a
// burst of gold stars; then the Trap Trail logo lands while the hero hops for joy.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { grassCap, stripes, star, INK, GOLD } from './paint';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const TAU = Math.PI * 2;
const RUN = 0.9, JUMP = 1.66, LAND = 2.4, FLAG = 2.86;

let skyCache: { key: string; cv: HTMLCanvasElement } | null = null;
/** The sky: deep blue above, pale at the horizon, with far isles (cached per size). */
function sky(w: number, h: number, u: number): HTMLCanvasElement {
  const key = `${w}x${h}`;
  if (skyCache?.key === key) return skyCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w); cv.height = Math.ceil(h);
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#2f86d8'); g.addColorStop(0.5, '#6cc0f5'); g.addColorStop(1, '#cdeeff');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const sun = c.createRadialGradient(w * 0.15, h * 0.15, 0, w * 0.15, h * 0.15, Math.max(w, h) * 0.4);
  sun.addColorStop(0, 'rgba(255,250,220,0.55)'); sun.addColorStop(1, 'rgba(255,250,220,0)');
  c.fillStyle = sun; c.fillRect(0, 0, w, h);
  const r = introRng(17);
  for (let i = 0; i < 5; i++) {
    const x = r() * w, y = h * (0.25 + r() * 0.5), s = (30 + r() * 50) * u;
    c.fillStyle = 'rgba(150,200,240,0.55)';
    c.beginPath(); c.moveTo(x - s, y); c.lineTo(x + s, y); c.lineTo(x + s * 0.4, y + s * 0.9); c.lineTo(x - s * 0.3, y + s); c.closePath(); c.fill();
    c.fillStyle = 'rgba(170,225,170,0.6)'; c.fillRect(x - s * 1.05, y - s * 0.18, s * 2.1, s * 0.22);
  }
  skyCache = { key, cv };
  return cv;
}

function cloud(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  c.fillStyle = 'rgba(255,255,255,0.9)';
  for (const [dx, dy, r] of [[-0.6, 0.15, 0.45], [0, -0.1, 0.6], [0.6, 0.15, 0.42]] as const) {
    c.beginPath(); c.ellipse(x + dx * s, y + dy * s, r * s * 1.2, r * s * 0.75, 0, 0, TAU); c.fill();
  }
}

/** A floating isle: a grass cap with drips over layered earth tapering to a point; its top edge at y. */
function isle(c: CanvasRenderingContext2D, x0: number, x1: number, y: number, u: number, seed: number): void {
  const w = x1 - x0, d = Math.min(220 * u, w * 0.75);
  const body = new Path2D();
  body.moveTo(x0, y); body.lineTo(x1, y); body.lineTo(x1 - w * 0.2, y + d * 0.6); body.lineTo(x0 + w * 0.55, y + d); body.lineTo(x0 + w * 0.15, y + d * 0.55); body.closePath();
  c.save(); c.clip(body); stripes(c, x0, y, w, d, seed); c.restore();
  c.lineWidth = 3 * u; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(body);
  grassCap(c, x0 - 6 * u, y - 10 * u, w + 12 * u, 22 * u, seed, undefined, 12 * u);
  c.lineWidth = 2.5 * u; c.strokeStyle = INK; c.beginPath(); c.roundRect(x0 - 6 * u, y - 10 * u, w + 12 * u, 20 * u, 8 * u); c.stroke();
}

/** The hero, a little toy runner `s` tall standing on (x, y): `run` sets the stride, `sq` squashes. */
function hero(c: CanvasRenderingContext2D, x: number, y: number, s: number, run: number, air: boolean, sq: number, cheer: boolean): void {
  c.save();
  c.translate(x, y); c.scale(1 + sq, 1 - sq);
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.strokeStyle = INK; c.lineWidth = s * 0.05;
  const leg = (a: number, col: string) => {
    c.save(); c.translate(0, -s * 0.3); c.rotate(a);
    c.fillStyle = col; c.beginPath(); c.roundRect(-s * 0.07, 0, s * 0.14, s * 0.26, s * 0.06); c.fill(); c.stroke();
    c.fillStyle = '#3a2a2a'; c.beginPath(); c.ellipse(s * 0.04, s * 0.28, s * 0.11, s * 0.06, 0, 0, TAU); c.fill(); c.stroke();
    c.restore();
  };
  const sw = air ? 0.7 : Math.sin(run) * 0.8;
  leg(air ? -0.6 : -sw, '#2a5aa8');
  const arm = (a: number) => {
    c.save(); c.translate(0, -s * 0.58); c.rotate(a);
    c.fillStyle = '#ffa31a'; c.beginPath(); c.roundRect(-s * 0.06, 0, s * 0.12, s * 0.24, s * 0.06); c.fill(); c.stroke();
    c.fillStyle = '#f2c49b'; c.beginPath(); c.arc(0, s * 0.26, s * 0.06, 0, TAU); c.fill(); c.stroke();
    c.restore();
  };
  arm(cheer ? Math.PI * 0.9 : air ? -2.4 : sw * 0.9);
  // body
  c.fillStyle = '#ffa31a'; c.beginPath(); c.roundRect(-s * 0.15, -s * 0.66, s * 0.3, s * 0.38, s * 0.1); c.fill(); c.stroke();
  c.fillStyle = '#2a5aa8'; c.beginPath(); c.roundRect(-s * 0.15, -s * 0.38, s * 0.3, s * 0.1, s * 0.04); c.fill(); c.stroke();
  leg(air ? 0.5 : sw, '#3468c0');
  arm(cheer ? -Math.PI * 0.9 : air ? 2.2 : -sw * 0.9);
  // head
  c.fillStyle = '#f2c49b'; c.beginPath(); c.arc(s * 0.03, -s * 0.84, s * 0.2, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = '#6b3d1f'; c.beginPath(); c.arc(s * 0.01, -s * 0.88, s * 0.205, Math.PI * 1.05, Math.PI * 1.95); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#e8483a'; c.beginPath(); c.roundRect(-s * 0.2, -s * 1.02, s * 0.4, s * 0.08, s * 0.04); c.fill(); c.stroke();
  c.fillStyle = INK; c.beginPath(); c.arc(s * 0.12, -s * 0.84, s * 0.028, 0, TAU); c.fill();
  c.strokeStyle = INK; c.lineWidth = s * 0.03; c.beginPath(); c.arc(s * 0.1, -s * 0.77, s * 0.05, 0.2, Math.PI - 0.6); c.stroke();
  c.restore();
}

function coin(c: CanvasRenderingContext2D, x: number, y: number, r: number, spin: number): void {
  const sx = Math.max(0.15, Math.abs(Math.cos(spin)));
  c.save(); c.translate(x, y); c.scale(sx, 1);
  c.fillStyle = '#c87a1a'; c.beginPath(); c.ellipse(r * 0.12, r * 0.12, r, r * 1.08, 0, 0, TAU); c.fill();
  const g = c.createLinearGradient(0, -r, 0, r); g.addColorStop(0, '#ffe27a'); g.addColorStop(1, '#f0a020');
  c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, r, r * 1.08, 0, 0, TAU); c.fill();
  c.lineWidth = Math.max(1.5, r * 0.16); c.strokeStyle = INK; c.stroke();
  star(c, 0, r * 0.04, r * 0.55, 0xffc83a, '#a8600a');
  c.restore();
}

function saw(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number): void {
  c.save(); c.translate(x, y); c.rotate(a);
  c.fillStyle = '#9aa2ae'; c.strokeStyle = INK; c.lineWidth = Math.max(2, r * 0.08);
  c.beginPath();
  for (let i = 0; i < 24; i++) { const b = (i / 24) * TAU, rr = i % 2 ? r * 0.74 : r; c.lineTo(Math.cos(b) * rr, Math.sin(b) * rr); }
  c.closePath(); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(0, 0, r * 0.6, Math.PI, Math.PI * 1.5); c.lineTo(0, 0); c.fill();
  c.fillStyle = '#5a6270'; c.beginPath(); c.arc(0, 0, r * 0.2, 0, TAU); c.fill(); c.stroke();
  c.restore();
}

export const TRAIL_INTRO = sceneIntro({
  background: '#2f86d8',
  dimColor: '10,28,64',
  scene(c, t, w, h, u) {
    const land = w > h;
    c.drawImage(sky(w, h, u), 0, 0, w, h);
    const cr = introRng(3);
    for (let i = 0; i < 6; i++) {
      const s = (40 + cr() * 50) * u, y = cr() * h * 0.55, sp = (10 + cr() * 18) * u;
      cloud(c, ((cr() * (w + 300 * u) + t * sp) % (w + 300 * u)) - 150 * u, y, s);
    }
    // the two isles, the gap between them, and the hero's size
    const S = (land ? 96 : 116) * u;
    const ax0 = w * (land ? 0.05 : 0.03), ax1 = w * (land ? 0.36 : 0.38), ay = h * (land ? 0.62 : 0.66);
    const bx0 = w * (land ? 0.58 : 0.6), bx1 = w * (land ? 0.94 : 0.97), by = h * (land ? 0.56 : 0.61);
    const flagX = w * (land ? 0.86 : 0.89), H = (land ? 190 : 330) * u;
    const bob = (k: number) => Math.sin(t * 1.3 + k) * 5 * u;
    const yA = ay + bob(0), yB = by + bob(2);
    isle(c, ax0, ax1, yA, u, 11);
    isle(c, bx0, bx1, yB, u, 23);

    // the saw blade on its post, rising and sinking in the gap
    const gx = (ax1 + bx0) / 2, sr = (land ? 44 : 50) * u;
    const sy = lerp(yA, yB, 0.5) + 40 * u - Math.max(0, Math.sin(t * 2.4)) * 70 * u;
    c.fillStyle = '#6a7282'; c.strokeStyle = INK; c.lineWidth = 2.5 * u;
    c.beginPath(); c.roundRect(gx - 6 * u, sy, 12 * u, h, 4 * u); c.fill(); c.stroke();
    saw(c, gx, sy, sr, t * 14);
    c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 3 * u;
    for (const k of [0, 1]) { c.beginPath(); c.arc(gx, sy, sr * (1.25 + k * 0.2), -0.9 + k * 0.3, -0.3 + k * 0.3); c.stroke(); }

    // the goal flag: it shoots up its pole when the hero slaps it
    const fy = yB - 10 * u, ph = (land ? 150 : 180) * u;
    const up = E.outBack(seg(t, FLAG, FLAG + 0.4));
    c.fillStyle = '#c8ccd4'; c.strokeStyle = INK; c.lineWidth = 2.5 * u;
    c.beginPath(); c.rect(flagX - 3 * u, fy - ph, 6 * u, ph); c.fill(); c.stroke();
    c.fillStyle = '#e8e8f0'; c.beginPath(); c.arc(flagX, fy - ph - 4 * u, 7 * u, 0, TAU); c.fill(); c.stroke();
    const fTop = fy - lerp(ph * 0.42, ph * 0.98, up), fw = 70 * u, wave = Math.sin(t * 7) * 6 * u;
    c.fillStyle = '#e8483a';
    c.beginPath(); c.moveTo(flagX + 3 * u, fTop);
    c.quadraticCurveTo(flagX + fw * 0.5, fTop - 10 * u + wave, flagX + fw, fTop + 14 * u);
    c.quadraticCurveTo(flagX + fw * 0.5, fTop + 30 * u - wave, flagX + 3 * u, fTop + 42 * u);
    c.closePath(); c.fill(); c.stroke();
    star(c, flagX + fw * 0.42, fTop + 18 * u, 10 * u, 0xfff3dc);

    // the hero's run, leap and landing
    const runA = seg(t, RUN, JUMP - 0.08);
    let hx: number, hy: number, air = false, sq = 0, cheer = false, run = t * 18;
    if (t < JUMP) {
      hx = lerp(ax0 - S, ax1 - S * 0.3, runA); hy = yA - 10 * u;
      const cr2 = seg(t, JUMP - 0.1, JUMP);
      sq = Math.sin(cr2 * Math.PI) * 0.18;
    } else if (t < LAND) {
      const p = seg(t, JUMP, LAND);
      hx = lerp(ax1 - S * 0.3, bx0 + S * 0.5, p);
      hy = lerp(yA, yB, p) - 10 * u - 4 * H * p * (1 - p);
      air = true; sq = -0.12 * Math.sin(p * Math.PI);
    } else if (t < FLAG) {
      const p = seg(t, LAND + 0.08, FLAG);
      hx = lerp(bx0 + S * 0.5, flagX - S * 0.35, p); hy = yB - 10 * u;
      const l = seg(t, LAND, LAND + 0.18); sq = Math.sin(l * Math.PI) * 0.22;
    } else {
      hx = flagX - S * 0.35;
      const hop = ((t - FLAG - 0.2) % 0.55) / 0.55;
      hy = yB - 10 * u - (t > FLAG + 0.2 ? Math.sin(hop * Math.PI) * 30 * u : 0);
      cheer = true; run = 0;
    }
    // the coins along the arc, taken as the hero passes
    for (let i = 0; i < 3; i++) {
      const p = 0.25 + i * 0.25, at = lerp(JUMP, LAND, p);
      const cx = lerp(ax1 - S * 0.3, bx0 + S * 0.5, p), cy = lerp(yA, yB, p) - 10 * u - 4 * H * p * (1 - p) - S * 0.6;
      if (t < at) coin(c, cx, cy + Math.sin(t * 3 + i) * 4 * u, 16 * u, t * 4 + i);
      const q = seg(t, at, at + 0.5);
      if (q > 0 && q < 1) {
        const r = introRng(80 + i);
        for (let n = 0; n < 8; n++) {
          const a = r() * TAU, d = (15 + r() * 45) * u * E.out(q);
          star(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d - 20 * u * q, 6 * u * (1 - q), GOLD, null);
        }
        c.strokeStyle = `rgba(255,236,150,${1 - q})`; c.lineWidth = 3 * u;
        c.beginPath(); c.arc(cx, cy, (14 + 30 * q) * u, 0, TAU); c.stroke();
      }
    }
    // dust as it takes off and lands
    for (const [t0, x0, y0] of [[JUMP, ax1 - S * 0.3, yA - 8 * u], [LAND, bx0 + S * 0.5, yB - 8 * u]] as const) {
      const q = seg(t, t0, t0 + 0.5);
      if (q <= 0 || q >= 1) continue;
      for (let i = -2; i <= 2; i++) {
        c.fillStyle = `rgba(255,250,235,${0.8 * (1 - q)})`;
        c.beginPath(); c.arc(x0 + i * 16 * u * (0.5 + q), y0 - Math.abs(i) * 3 * u - q * 10 * u, (5 + q * 9) * u, 0, TAU); c.fill();
      }
    }
    hero(c, hx, hy, S, run, air, sq, cheer);
    // the flag's burst of stars
    const fp = seg(t, FLAG, FLAG + 0.9);
    if (fp > 0 && fp < 1) {
      const r = introRng(91);
      for (let i = 0; i < 14; i++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 2.8, v = (90 + r() * 170) * u;
        const x = flagX + Math.cos(a) * v * fp, y = fTop + Math.sin(a) * v * fp + 160 * u * fp * fp;
        star(c, x, y, (7 + r() * 8) * u * (1 - fp * 0.6), i % 3 ? GOLD : 0xffffff, INK);
      }
      c.strokeStyle = `rgba(255,255,255,${1 - fp})`; c.lineWidth = 4 * u;
      c.beginPath(); c.arc(flagX, fTop + 20 * u, (20 + 90 * E.out(fp)) * u, 0, TAU); c.stroke();
    }
  },
});
