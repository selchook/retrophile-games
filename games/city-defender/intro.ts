// City Defender's boot intro (src/core/intro-kit.ts `sceneIntro`): the night over the six pixel
// cities and their three hill bases, in the game's retro look. Red warhead trails creep down from
// the top, the amber crosshair locks on, interceptors streak up in cyan and burst into flickering
// pixel fireballs that catch every warhead, one in a chain; the cities' windows light up and the
// City Defender logo lands. Canvas 2D only, with the menu's own skyline painter (theme.ts).
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { skyline, INK } from './theme';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const BASE_X = [70, 360, 650];
const CITY_X = [150, 220, 290, 430, 500, 570];
const FLICKER = ['#ffffff', '#ffd23f', '#ff7b00', '#ec3013', '#ff4fa3', '#3ee6ff'];

// the warheads: each passes (px, py) of the 720-wide field (py as a share of the ground's height)
// at its kill time `tk`, heading for a city; the interceptors meet them there
const WARHEADS = [
  { px: 300, py: 0.55, city: 1, tk: 1.95, base: 1, speed: 150 },
  { px: 530, py: 0.47, city: 4, tk: 2.25, base: 2, speed: 160 },
  { px: 180, py: 0.63, city: 0, tk: 2.6, base: 0, speed: 150 },
  { px: 225, py: 0.6, city: 2, tk: 2.75, base: -1, speed: 130 }, // caught in the chain
];
const FLY = 0.38;   // an interceptor's climb

type Pt = { x: number; y: number };

/** A pixel disc (a blast), radius `r`, in `p` px steps. */
function disc(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, p: number, color: string): void {
  c.fillStyle = color;
  for (let y = -r; y <= r; y += p) {
    const half = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)) / p) * p;
    c.fillRect(Math.round(cx - half), Math.round(cy + y), half * 2, p);
  }
}

/** A trail of square pixels from a to b, an ink edge round a coloured core. */
function trail(c: CanvasRenderingContext2D, a: Pt, b: Pt, p: number, color: string, core: string): void {
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / p));
  for (const pass of [0, 1, 2]) {
    c.fillStyle = pass === 0 ? INK : pass === 1 ? color : core;
    const s = pass === 0 ? p * 2 : pass === 1 ? p : Math.max(1, p / 2);
    for (let i = 0; i <= n; i++) {
      if (pass === 2 && i % 2) continue;
      const x = Math.round((a.x + ((b.x - a.x) * i) / n) / p) * p, y = Math.round((a.y + ((b.y - a.y) * i) / n) / p) * p;
      c.fillRect(x - s / 2, y - s / 2, s, s);
    }
  }
}

export const DEFENDER_INTRO = sceneIntro({
  background: '#0a0718',
  dimColor: '6,4,14',
  scene(c, t, w, h, u) {
    const land = w > h;
    const p = Math.max(2, Math.round(4 * u));
    const snap = (v: number) => Math.round(v / p) * p;
    const gy = snap(h - (land ? 175 : 250) * u);
    const fw = land ? Math.min(w * 0.92, 1150 * u) : w * 0.98;
    const s = fw / 720, x0 = (w - fw) / 2;
    const fx = (x: number) => x0 + x * s;

    // the night: a violet gradient with an amber glow on the horizon, twinkling pixel stars
    const sky = c.createLinearGradient(0, 0, 0, gy);
    sky.addColorStop(0, '#07051a'); sky.addColorStop(0.65, '#1a1040'); sky.addColorStop(1, '#3a1d3e');
    c.fillStyle = sky; c.fillRect(-20, -20, w + 40, gy + 20);
    const r = introRng(41);
    for (let i = 0; i < 110; i++) {
      const x = snap(r() * w), y = snap(r() * gy * 0.92), tw = Math.sin(t * (2 + r() * 4) + r() * 9);
      if (tw < -0.6) continue;
      c.fillStyle = r() < 0.2 ? '#ffe27a' : r() < 0.5 ? '#a8b4ff' : '#ffffff';
      c.fillRect(x, y, r() < 0.15 ? p : Math.max(1, p / 2), r() < 0.15 ? p : Math.max(1, p / 2));
    }
    // the ground
    c.fillStyle = INK; c.fillRect(-20, gy - p, w + 40, p);
    c.fillStyle = '#4a3624'; c.fillRect(-20, gy, w + 40, h - gy + 20);
    c.fillStyle = '#6b4a2a'; c.fillRect(-20, gy, w + 40, p);
    const gr = introRng(7);
    c.fillStyle = '#3a2a1a';
    for (let i = 0; i < 60; i++) c.fillRect(snap(gr() * w), snap(gy + p * 2 + gr() * (h - gy)), p, p);

    // the cities: their windows wake up once the sky is clear
    const cs = s * 0.95;
    const clear = seg(t, 2.95, 3.25);
    for (const [i, cx] of CITY_X.entries()) {
      const lit = clear > 0 && Math.sin(t * 9 + i) > -0.2 ? '#fff6b0' : '#ffe27a';
      skyline(c, Math.round(fx(cx) - 32 * cs), gy, cs, undefined, lit);
    }
    // the three bases: a dirt hill with a turret aiming at its target
    const bases: Pt[] = BASE_X.map((bx) => ({ x: fx(bx), y: gy - 44 * s }));
    for (const [i, b] of bases.entries()) {
      const hw = 50 * s, hh = 46 * s;
      c.fillStyle = INK;
      c.beginPath(); c.moveTo(b.x - hw - p, gy); c.lineTo(b.x, gy - hh - p); c.lineTo(b.x + hw + p, gy); c.fill();
      c.fillStyle = '#6b4a2a'; c.beginPath(); c.moveTo(b.x - hw, gy); c.lineTo(b.x, gy - hh); c.lineTo(b.x + hw, gy); c.fill();
      c.fillStyle = '#8a6238'; c.beginPath(); c.moveTo(b.x - hw * 0.6, gy); c.lineTo(b.x, gy - hh * 0.75); c.lineTo(b.x + hw * 0.6, gy); c.fill();
      // the turret turns toward its warhead before it fires
      const wh = WARHEADS.find((w0) => w0.base === i)!;
      const aimAt = { x: fx(wh.px), y: gy * wh.py };
      const turn = E.inOut(seg(t, wh.tk - FLY - 0.4, wh.tk - FLY - 0.05));
      const ang = lerp(-Math.PI / 2, Math.atan2(aimAt.y - b.y, aimAt.x - b.x), turn);
      const recoil = t > wh.tk - FLY ? Math.max(0, 1 - (t - (wh.tk - FLY)) * 6) * 6 * u : 0;
      c.save(); c.translate(b.x, b.y); c.rotate(ang);
      c.fillStyle = INK; c.fillRect(-p - recoil, -p * 1.5, 26 * s + p * 2, p * 3);
      c.fillStyle = '#b8c0cc'; c.fillRect(-recoil, -p * 0.5 - 1, 26 * s, p + 2);
      c.restore();
      c.fillStyle = INK; c.fillRect(snap(b.x - 12 * s) - p, snap(b.y - 8 * s) - p, snap(24 * s) + p * 2, snap(14 * s) + p * 2);
      c.fillStyle = '#6b725e'; c.fillRect(snap(b.x - 12 * s), snap(b.y - 8 * s), snap(24 * s), snap(14 * s));
      const ready = t < wh.tk - FLY || Math.sin(t * 20) > 0;
      c.fillStyle = ready ? '#ffa31a' : '#3a2a12'; c.fillRect(snap(b.x - p / 2), snap(b.y - 4 * s), p, p);
    }

    // the warheads: red trails creeping toward the cities until a blast takes them
    const blasts: { at: Pt; t0: number; max: number }[] = [];
    for (const wh of WARHEADS) {
      const P = { x: fx(wh.px), y: gy * wh.py };
      const tc = { x: fx(CITY_X[wh.city]), y: gy - 20 * s };
      const d = Math.hypot(tc.x - P.x, tc.y - P.y), vx = ((tc.x - P.x) / d) * wh.speed * u, vy = ((tc.y - P.y) / d) * wh.speed * u;
      const ts = wh.tk - (P.y + 20 * u) / vy;
      const S = { x: P.x - vx * (wh.tk - ts), y: -20 * u };
      const head = { x: P.x + vx * (Math.min(t, wh.tk) - wh.tk), y: P.y + vy * (Math.min(t, wh.tk) - wh.tk) };
      blasts.push({ at: P, t0: wh.tk, max: (wh.base < 0 ? 64 : 84) * u });
      if (head.y < -10 * u) continue;
      const fade = 1 - seg(t, wh.tk, wh.tk + 0.6);
      if (fade <= 0) continue;
      c.globalAlpha = fade;
      trail(c, S, head, p, '#ec3013', '#ff8a5a');
      c.globalAlpha = 1;
      if (t < wh.tk) {
        c.fillStyle = Math.sin(t * 30) > 0 ? '#ffffff' : '#ffd23f';
        c.fillRect(snap(head.x) - p, snap(head.y) - p, p * 2, p * 2);
      }
    }

    // the interceptors: a crosshair on the spot, a cyan climb from the base
    for (const wh of WARHEADS) {
      if (wh.base < 0) continue;
      const P = { x: fx(wh.px), y: gy * wh.py }, B = bases[wh.base];
      const lock = seg(t, wh.tk - FLY - 0.45, wh.tk - FLY - 0.2);
      if (lock > 0 && t < wh.tk) {
        const k = lerp(40, 14, E.out(lock)) * u, a = snap(P.x), b = snap(P.y);
        c.fillStyle = '#ffa31a';
        c.fillRect(a - k - p * 2, b - p / 2, p * 3, p); c.fillRect(a + k - p, b - p / 2, p * 3, p);
        c.fillRect(a - p / 2, b - k - p * 2, p, p * 3); c.fillRect(a - p / 2, b + k - p, p, p * 3);
        c.fillRect(a - p / 2, b - p / 2, p, p);
      }
      const fly = seg(t, wh.tk - FLY, wh.tk);
      const keep = 1 - seg(t, wh.tk, wh.tk + 0.5);
      if (fly > 0 && keep > 0) {
        const q = E.inOut(fly);
        c.globalAlpha = keep;
        trail(c, B, { x: lerp(B.x, P.x, q), y: lerp(B.y, P.y, q) }, p, '#3ee6ff', '#ffffff');
        c.globalAlpha = 1;
      }
    }

    // the blasts: flickering rings of pixels that swell, hold and shrink
    for (const [i, b] of blasts.entries()) {
      const s0 = t - b.t0;
      if (s0 < 0 || s0 > 1.05) continue;
      const grow = E.out(Math.min(1, s0 / 0.25)), shrink = 1 - seg(s0, 0.6, 1.05);
      const R = b.max * grow * shrink;
      if (R < p) continue;
      const f = Math.floor(t * 18 + i * 2);
      disc(c, b.at.x, b.at.y, R + p, p, INK);
      disc(c, b.at.x, b.at.y, R, p, FLICKER[f % 6]);
      disc(c, b.at.x, b.at.y, R * 0.7, p, FLICKER[(f + 2) % 6]);
      disc(c, b.at.x, b.at.y, R * 0.38, p, FLICKER[(f + 4) % 6]);
      // the first frame flashes the sky
      if (s0 < 0.1) { c.fillStyle = `rgba(255,240,200,${0.18 * (1 - s0 / 0.1)})`; c.fillRect(-20, -20, w + 40, h + 40); }
      // sparks thrown out of the blast
      const sr = introRng(60 + i);
      for (let k = 0; k < 12; k++) {
        const a = sr() * Math.PI * 2, v = (90 + sr() * 160) * u;
        if (s0 > 0.8) break;
        c.fillStyle = FLICKER[(k + f) % 6];
        c.fillRect(snap(b.at.x + Math.cos(a) * v * s0), snap(b.at.y + Math.sin(a) * v * s0 + 80 * u * s0 * s0), p, p);
      }
    }

    // all clear: a ring of amber pixels rises off each base
    if (clear > 0) {
      for (const b of bases) {
        const k = seg(t, 2.95, 3.6);
        if (k >= 1) continue;
        c.fillStyle = `rgba(255,163,26,${1 - k})`;
        for (let a = 0; a < 12; a++) {
          const ang = (a / 12) * Math.PI * 2;
          c.fillRect(snap(b.x + Math.cos(ang) * 60 * u * k), snap(b.y - 10 * u + Math.sin(ang) * 30 * u * k - 30 * u * k), p, p);
        }
      }
    }
  },
});
