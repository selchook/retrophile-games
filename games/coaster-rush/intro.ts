// Coaster Rush's boot intro (src/core/intro-kit.ts `sceneIntro`): a sunny fair of timber houses,
// a windmill and bunting under a red-and-cream sunburst. The red train clanks up the chain lift,
// hangs at the crest, plunges down the drop through a line of tokens that pop as it passes and
// whips round the loop with its riders' arms up, sparks flying, then races off. Canvas 2D only.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const TAU = Math.PI * 2;
const INK = '#4a0a12';
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

const LIFT = 0.9;      // the train reaches the foot of the lift
const CREST = 2.1;     // it tips over the top
const GONE = 3.25;     // it leaves the screen on the right

interface Pt { x: number; y: number }
interface Path { pts: Pt[]; len: number[]; total: number; crest: number; liftStart: number; loop: [number, number] }

/** The track in design units (x right of centre, y up from the ground as negatives), sampled smooth. */
function buildPath(): Path {
  const ctrl: Pt[] = [
    { x: -760, y: -90 }, { x: -620, y: -90 }, { x: -520, y: -96 }, { x: -470, y: -120 },
    { x: -380, y: -235 }, { x: -290, y: -350 }, { x: -210, y: -440 }, { x: -150, y: -470 }, { x: -95, y: -455 },
    { x: -50, y: -380 }, { x: 0, y: -240 }, { x: 50, y: -120 }, { x: 110, y: -80 }, { x: 200, y: -70 },
  ];
  const pre: Pt[] = [];
  // Catmull-Rom through the control points
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
    for (let k = 0; k < 12; k++) {
      const t = k / 12, t2 = t * t, t3 = t2 * t;
      pre.push({
        x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  // the loop: a circle from its foot, up the right side, over and down, drifting a little sideways
  const lc = { x: 230, y: -220 }, R = 150;
  const loopFrom = pre.length;
  for (let k = 0; k <= 48; k++) {
    const a = (k / 48) * TAU;
    pre.push({ x: lc.x + Math.sin(a) * R + (k / 48) * 46, y: lc.y + Math.cos(a) * R });
  }
  const loopTo = pre.length;
  for (let k = 1; k <= 16; k++) pre.push({ x: lc.x + 46 + k * 40, y: -70 - Math.sin((k / 16) * Math.PI) * 30 });
  const len: number[] = [0];
  for (let i = 1; i < pre.length; i++) len.push(len[i - 1] + Math.hypot(pre[i].x - pre[i - 1].x, pre[i].y - pre[i - 1].y));
  let crest = 0;
  pre.forEach((p, i) => { if (i < loopFrom && p.y < pre[crest].y) crest = i; });
  const liftStart = pre.findIndex((p) => p.x >= -470);
  return { pts: pre, len, total: len[len.length - 1], crest: len[crest], liftStart: len[liftStart], loop: [len[loopFrom], len[loopTo]] };
}
const PATH = buildPath();

/** The point and heading at arc length `s` (clamped; extrapolated past the ends). */
function at(s: number): { x: number; y: number; a: number } {
  const { pts, len } = PATH;
  if (s <= 0) return { x: pts[0].x + s, y: pts[0].y, a: 0 };
  if (s >= PATH.total) { const p = pts[pts.length - 1]; return { x: p.x + (s - PATH.total), y: p.y, a: 0 }; }
  let lo = 0, hi = len.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (len[m] <= s) lo = m; else hi = m; }
  const a = pts[lo], b = pts[hi], f = (s - len[lo]) / (len[hi] - len[lo] || 1);
  return { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), a: Math.atan2(b.y - a.y, b.x - a.x) };
}

/** How far along the track the front car is at time `t`. */
function headAt(t: number): number {
  const s0 = PATH.liftStart - 260, s1 = PATH.liftStart, s2 = PATH.crest + 20;
  if (t < LIFT) return lerp(s0, s1, E.out(seg(t, 0.2, LIFT)));
  if (t < CREST) return lerp(s1, s2, seg(t, LIFT, CREST));
  const p = seg(t, CREST, GONE);
  const v0 = (s2 - s1) / (CREST - LIFT);            // the lift's pace, then gravity takes over
  const d = GONE - CREST;
  const extra = PATH.total + 500 - s2 - v0 * d;
  return s2 + v0 * d * p + extra * p * p;
}

function star(c: CanvasRenderingContext2D, x: number, y: number, R: number, fill: string): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? R * 0.45 : R;
    i ? c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath(); c.fillStyle = fill; c.fill();
}

/** The sky, sunburst, hills and village, painted once per size. */
let bgCache: { key: string; cv: HTMLCanvasElement } | null = null;
function backdrop(w: number, h: number, u: number, gy: number): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(h)}`;
  if (bgCache?.key === key) return bgCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
  const c = cv.getContext('2d')!;
  const sky = c.createLinearGradient(0, 0, 0, gy);
  sky.addColorStop(0, '#4f9ee8'); sky.addColorStop(0.7, '#a8d8f8'); sky.addColorStop(1, '#fdf0d0');
  c.fillStyle = sky; c.fillRect(0, 0, w, h);
  // the sunburst, faint behind everything
  const sx = w / 2, sy = gy - 330 * u;
  c.save();
  c.globalAlpha = 0.22;
  for (let i = 0; i < 24; i++) {
    const a0 = (i / 24) * TAU, a1 = ((i + 1) / 24) * TAU;
    c.fillStyle = i % 2 ? '#fbe6c0' : '#d42a36';
    c.beginPath(); c.moveTo(sx, sy); c.arc(sx, sy, Math.max(w, h), a0, a1); c.closePath(); c.fill();
  }
  c.restore();
  const sun = c.createRadialGradient(sx, sy, 10 * u, sx, sy, 160 * u);
  sun.addColorStop(0, 'rgba(255,250,220,0.9)'); sun.addColorStop(1, 'rgba(255,240,200,0)');
  c.fillStyle = sun; c.fillRect(0, 0, w, h);
  // clouds
  const r = introRng(5);
  for (let i = 0; i < 5; i++) {
    const x = r() * w, y = (0.08 + r() * 0.25) * gy, k = (0.7 + r() * 0.6) * u;
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [dx, dy, rr] of [[0, 0, 26], [28, -8, 22], [-28, -4, 20], [52, 6, 16], [-50, 8, 15]]) {
      c.beginPath(); c.arc(x + dx * k, y + dy * k, rr * k, 0, TAU); c.fill();
    }
  }
  // hills
  for (const [col, base, amp, f] of [['#8fcf6a', 70, 50, 0.004], ['#6cb84e', 20, 34, 0.007]] as const) {
    c.fillStyle = col;
    c.beginPath(); c.moveTo(0, h);
    for (let x = 0; x <= w + 10; x += 10) c.lineTo(x, gy - base * u - Math.sin(x * f / u + base) * amp * u);
    c.lineTo(w, h); c.closePath(); c.fill();
  }
  // the meadow
  const g = c.createLinearGradient(0, gy - 30 * u, 0, h);
  g.addColorStop(0, '#5aa83e'); g.addColorStop(1, '#3d7a2a');
  c.fillStyle = g; c.fillRect(0, gy - 20 * u, w, h);
  // timber houses
  const houses = w > h ? [0.05, 0.16, 0.6, 0.97] : [0.08, 0.5, 0.9];
  for (const [i, f] of houses.entries()) {
    const x = w * f, k = (0.9 + (i % 2) * 0.25) * u, y = gy - 14 * u;
    const hw = 70 * k, hh = 60 * k;
    c.fillStyle = '#fbf1dc'; c.fillRect(x - hw / 2, y - hh, hw, hh);
    c.strokeStyle = '#6a3a1e'; c.lineWidth = 4 * k;
    c.strokeRect(x - hw / 2, y - hh, hw, hh);
    c.beginPath(); c.moveTo(x - hw / 2, y - hh / 2); c.lineTo(x + hw / 2, y - hh / 2);
    c.moveTo(x - hw / 2, y - hh); c.lineTo(x, y - hh / 2); c.lineTo(x + hw / 2, y - hh); c.stroke();
    c.fillStyle = i % 2 ? '#2a7a6a' : '#c8323a';
    c.beginPath(); c.moveTo(x - hw / 2 - 10 * k, y - hh); c.lineTo(x, y - hh - 50 * k); c.lineTo(x + hw / 2 + 10 * k, y - hh); c.closePath(); c.fill();
    c.strokeStyle = INK; c.lineWidth = 2.5 * k; c.stroke();
    c.fillStyle = '#ffd86a'; c.fillRect(x - 10 * k, y - 26 * k, 20 * k, 16 * k);
  }
  bgCache = { key, cv };
  return cv;
}

/** Striped fair tents with flags in the meadow under the ride (the portrait screen's lower half). */
function tents(c: CanvasRenderingContext2D, w: number, gy: number, u: number, t: number): void {
  for (const [f, dy, k, col] of [[0.2, 210, 1.15, '#d42a36'], [0.55, 250, 1.35, '#2a5fa8'], [0.85, 200, 1.05, '#d42a36']] as const) {
    const x = w * f, y = gy + dy * u, s = k * u;
    c.fillStyle = 'rgba(20,50,10,0.25)';
    c.beginPath(); c.ellipse(x, y + 4 * s, 80 * s, 12 * s, 0, 0, TAU); c.fill();
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i % 2 ? '#fbf1dc' : col;
      c.beginPath(); c.moveTo(x - 70 * s + i * 23.3 * s, y); c.lineTo(x - 70 * s + (i + 1) * 23.3 * s, y); c.lineTo(x, y - 110 * s); c.closePath(); c.fill();
    }
    c.strokeStyle = INK; c.lineWidth = 3 * s; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(x - 70 * s, y); c.lineTo(x, y - 110 * s); c.lineTo(x + 70 * s, y); c.closePath(); c.stroke();
    c.fillStyle = '#4a0a12';
    c.beginPath(); c.moveTo(x - 16 * s, y); c.lineTo(x, y - 40 * s); c.lineTo(x + 16 * s, y); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(x, y - 110 * s); c.lineTo(x, y - 140 * s); c.stroke();
    c.fillStyle = '#ffcf4a';
    const wave = Math.sin(t * 5 + f * 9) * 4 * s;
    c.beginPath(); c.moveTo(x, y - 140 * s); c.lineTo(x + 26 * s, y - 133 * s + wave); c.lineTo(x, y - 126 * s); c.closePath(); c.fill();
  }
}

/** A car of the train, nose to +x, riders' arms up when `thrill`. */
function car(c: CanvasRenderingContext2D, k: number, thrill: number, seed: number): void {
  c.lineJoin = 'round'; c.lineCap = 'round';
  for (const [j, x] of [-8, 8].entries()) {
    const arm = thrill * (0.8 + 0.2 * Math.sin(seed * 3 + j));
    c.strokeStyle = INK; c.lineWidth = 5 * k;
    c.beginPath(); c.moveTo((x - 3) * k, -16 * k); c.lineTo((x - 6 - arm * 2) * k, (-16 - arm * 14) * k); c.moveTo((x + 3) * k, -16 * k); c.lineTo((x + 6 + arm * 2) * k, (-16 - arm * 14) * k); c.stroke();
    c.strokeStyle = '#f2c8a0'; c.lineWidth = 3 * k; c.stroke();
    c.fillStyle = ['#f2c8a0', '#c88a5a', '#8a5a3a'][(seed + j) % 3]; c.strokeStyle = INK; c.lineWidth = 2 * k;
    c.beginPath(); c.arc(x * k, -18 * k, 6 * k, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = ['#3a2a1a', '#e8b030', '#6a3a1a', '#1a1a2a'][(seed * 2 + j) % 4];
    c.beginPath(); c.arc(x * k, -20 * k, 6 * k, Math.PI, TAU); c.fill();
  }
  const g = c.createLinearGradient(0, -14 * k, 0, 6 * k);
  g.addColorStop(0, '#ff5a5a'); g.addColorStop(1, '#a8141e');
  c.fillStyle = g; c.strokeStyle = INK; c.lineWidth = 2.5 * k;
  c.beginPath(); c.moveTo(-22 * k, 4 * k); c.lineTo(20 * k, 4 * k); c.quadraticCurveTo(26 * k, -4 * k, 20 * k, -14 * k); c.lineTo(-20 * k, -14 * k); c.quadraticCurveTo(-24 * k, -6 * k, -22 * k, 4 * k); c.closePath();
  c.fill(); c.stroke();
  c.fillStyle = '#ffcf4a'; c.fillRect(-18 * k, -6 * k, 36 * k, 3 * k);
  c.fillStyle = '#2a2030';
  for (const x of [-12, 12]) { c.beginPath(); c.arc(x * k, 6 * k, 4 * k, 0, TAU); c.fill(); }
}

export const COASTER_INTRO = sceneIntro({
  background: '#2a5fa8',
  dimColor: '40,8,16',
  scene(c, t, w, h, u) {
    const land = w > h;
    const gy = land ? h * 0.86 : h * 0.68;
    c.drawImage(backdrop(w, h, u, gy), 0, 0, w, h);
    const sc = (land ? 1 : 0.86) * u;
    const ox = w / 2 + (land ? 0 : -10 * sc);
    const X = (x: number) => ox + x * sc, Y = (y: number) => gy + y * sc;

    // the windmill turning on the hill (landscape), striped tents in the meadow (portrait)
    if (!land) tents(c, w, gy, u, t);
    else {
    const wx = land ? w * 0.9 : w * 0.2, wy = gy - (land ? 150 : 500) * u;
    c.fillStyle = '#d8c8a8'; c.strokeStyle = INK; c.lineWidth = 2.5 * u;
    c.beginPath(); c.moveTo(wx - 22 * u, wy + 80 * u); c.lineTo(wx - 12 * u, wy); c.lineTo(wx + 12 * u, wy); c.lineTo(wx + 22 * u, wy + 80 * u); c.closePath(); c.fill(); c.stroke();
    c.save(); c.translate(wx, wy); c.rotate(t * 1.4);
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2);
      c.fillStyle = '#fbf1dc'; c.fillRect(-6 * u, 6 * u, 12 * u, 56 * u); c.strokeRect(-6 * u, 6 * u, 12 * u, 56 * u);
    }
    c.restore();
    c.fillStyle = '#c8323a'; c.beginPath(); c.arc(wx, wy, 6 * u, 0, TAU); c.fill(); c.stroke();
    }

    // supports: red posts from the track down to the ground
    const { pts } = PATH;
    c.lineCap = 'butt';
    for (let i = 0; i < pts.length; i += 9) {
      const p = pts[i];
      const s = PATH.len[i];
      if (s > PATH.loop[0] + 10 && s < PATH.loop[1] - 10) continue;
      if (p.y > -60) continue;
      c.strokeStyle = INK; c.lineWidth = 9 * sc;
      c.beginPath(); c.moveTo(X(p.x), Y(p.y) + 4 * sc); c.lineTo(X(p.x), gy + 4 * u); c.stroke();
      c.strokeStyle = '#c8323a'; c.lineWidth = 5.5 * sc; c.stroke();
    }
    // the loop's own legs
    for (const dx of [-70, 70]) {
      c.strokeStyle = INK; c.lineWidth = 10 * sc;
      c.beginPath(); c.moveTo(X(253 + dx * 0.4), Y(-90)); c.lineTo(X(253 + dx), gy + 4 * u); c.stroke();
      c.strokeStyle = '#c8323a'; c.lineWidth = 6 * sc; c.stroke();
    }
    // the rails: dark outline, the blue steel, a light top line; the chain up the lift
    const trace = () => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(X(p.x), Y(p.y)) : c.moveTo(X(p.x), Y(p.y)))); };
    c.lineJoin = 'round'; c.lineCap = 'round';
    trace(); c.strokeStyle = INK; c.lineWidth = 15 * sc; c.stroke();
    c.strokeStyle = '#2a5fa8'; c.lineWidth = 10 * sc; c.stroke();
    c.strokeStyle = 'rgba(200,225,255,0.8)'; c.lineWidth = 2.5 * sc; c.stroke();
    // the chain on the lift, crawling up
    c.save();
    c.setLineDash([6 * sc, 6 * sc]); c.lineDashOffset = -t * 40 * sc;
    c.strokeStyle = '#2a2030'; c.lineWidth = 3 * sc;
    c.beginPath();
    for (let s = PATH.liftStart; s < PATH.crest - 30; s += 8) { const p = at(s); s === PATH.liftStart ? c.moveTo(X(p.x), Y(p.y) - 1) : c.lineTo(X(p.x), Y(p.y) - 1); }
    c.stroke();
    c.restore();

    // tokens down the drop, popping as the train passes
    const head = headAt(t);
    for (let i = 0; i < 5; i++) {
      const s = PATH.crest + 80 + i * 55;
      const p = at(s);
      const tx = X(p.x + Math.sin(p.a) * 44), ty = Y(p.y - Math.cos(p.a) * 44);
      if (head < s - 10) {
        const bob = Math.sin(t * 4 + i) * 3 * sc;
        c.fillStyle = '#ffcf4a'; c.strokeStyle = INK; c.lineWidth = 2.5 * sc;
        c.beginPath(); c.arc(tx, ty + bob, 13 * sc, 0, TAU); c.fill(); c.stroke();
        star(c, tx, ty + bob, 7 * sc, '#fff6d0');
      } else {
        // the pop: a ring and two stars flying up
        const tPass = (() => { let lo = CREST, hi = GONE; for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (headAt(m) < s - 10) lo = m; else hi = m; } return lo; })();
        const q = seg(t, tPass, tPass + 0.45);
        if (q < 1) {
          c.strokeStyle = `rgba(255,207,74,${1 - q})`; c.lineWidth = 4 * sc * (1 - q);
          c.beginPath(); c.arc(tx, ty, 13 * sc + 30 * sc * q, 0, TAU); c.stroke();
          star(c, tx - 20 * sc * q, ty - 40 * sc * q, 8 * sc * (1 - q), '#ffcf4a');
          star(c, tx + 22 * sc * q, ty - 30 * sc * q, 6 * sc * (1 - q), '#fff6d0');
        }
      }
    }

    // the train: three cars along the track, the riders' arms up once it drops
    const thrill = E.out(seg(t, CREST - 0.1, CREST + 0.3));
    const speed = t > CREST ? seg(t, CREST, GONE) : 0;
    for (let i = 2; i >= 0; i--) {
      const s = head - i * 66;
      const p = at(s);
      const x = X(p.x), y = Y(p.y);
      if (x < -80 * sc || x > w + 80 * sc) continue;
      c.save();
      c.translate(x, y); c.rotate(p.a);
      c.translate(0, -13 * sc);
      car(c, sc * 1.4, thrill, i + 1);
      c.restore();
      // sparks off the wheels in the loop and the drop
      if (speed > 0.25 && i === 2) {
        const r = introRng(Math.floor(t * 30));
        for (let k = 0; k < 4; k++) {
          c.fillStyle = k % 2 ? '#ffcf4a' : '#ffffff';
          c.fillRect(x - Math.cos(p.a) * (30 + r() * 30) * sc, y - Math.sin(p.a) * (30 + r() * 30) * sc + (r() - 0.5) * 16 * sc, 4 * sc, 4 * sc);
        }
      }
    }
    // speed lines behind the train on the drop
    if (speed > 0.15 && speed < 0.95) {
      const p = at(head - 140);
      c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 3 * sc;
      for (let k = 0; k < 3; k++) {
        const q = at(head - 150 - k * 14);
        c.beginPath(); c.moveTo(X(q.x) - Math.sin(p.a) * (k - 1) * 18 * sc, Y(q.y) + Math.cos(p.a) * (k - 1) * 18 * sc);
        c.lineTo(X(q.x) - Math.cos(p.a) * 60 * sc - Math.sin(p.a) * (k - 1) * 18 * sc, Y(q.y) - Math.sin(p.a) * 60 * sc + Math.cos(p.a) * (k - 1) * 18 * sc);
        c.stroke();
      }
    }
    // a burst of stars over the loop as the train tops it
    const top = at(PATH.loop[0] + (PATH.loop[1] - PATH.loop[0]) / 2);
    let tTop = 0; { let lo = CREST, hi = GONE; for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (headAt(m) - 66 < PATH.loop[0] + (PATH.loop[1] - PATH.loop[0]) / 2) lo = m; else hi = m; } tTop = lo; }
    const b = seg(t, tTop, tTop + 0.6);
    if (b > 0 && b < 1) {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU + 0.3;
        star(c, X(top.x) + Math.cos(a) * 90 * sc * E.out(b), Y(top.y) - 30 * sc + Math.sin(a) * 90 * sc * E.out(b), 10 * sc * (1 - b), k % 2 ? '#ffcf4a' : '#ffffff');
      }
    }

    // bunting across the top, swaying
    const by = land ? 34 * u : h * 0.05;
    for (const [row, sag] of [[0, 40], [1, 30]] as const) {
      const y0 = by + row * 24 * u;
      const xa = row ? w * 0.1 : -10, xb = row ? w * 0.9 : w + 10;
      c.strokeStyle = '#6a3a1e'; c.lineWidth = 2 * u;
      c.beginPath();
      for (let i = 0; i <= 20; i++) { const f = i / 20; const x = lerp(xa, xb, f), y = y0 + Math.sin(f * Math.PI) * sag * u; i ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.stroke();
      const n = Math.round((xb - xa) / (40 * u));
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n, x = lerp(xa, xb, f), y = y0 + Math.sin(f * Math.PI) * sag * u;
        const sway = Math.sin(t * 3 + i * 0.7) * 3 * u;
        c.fillStyle = ['#d42a36', '#ffcf4a', '#2a5fa8', '#fbf1dc'][(i + row) % 4];
        c.beginPath(); c.moveTo(x - 12 * u, y); c.lineTo(x + 12 * u, y); c.lineTo(x + sway, y + 26 * u); c.closePath(); c.fill();
      }
    }
  },
});
