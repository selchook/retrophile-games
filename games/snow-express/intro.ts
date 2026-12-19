// Snow Express' boot intro (src/core/intro-kit.ts `sceneIntro`): a snowy village at dusk, snow
// falling. The little red engine puffs out of the mountain tunnel with two wagons of green
// presents, heading for the wrong cabin; a tap flips the switch, the track lights up toward the
// green cabin, and the train pulls in: the presents hop inside and the windows glow. Canvas 2D only.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const TAU = Math.PI * 2;
const NAVY = '#12305e';
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

const OUT = 0.7;                      // the engine noses out of the tunnel
const FLIP = 1.4;                     // the switch is tapped
const ARRIVE = 2.6;                   // the train stops at the cabin
const HOPS = [2.62, 2.7, 2.78, 2.86];     // the presents hop inside

interface Pt { x: number; y: number }
interface Layout { land: boolean; S: number; E: number; B: number; map: (a: number, b: number) => Pt; dirA: number }

function layout(w: number, h: number, u: number): Layout {
  const land = w > h;
  if (land) {
    const ox = w / 2 - 470 * u, oy = h * 0.43;
    return { land, S: 380, E: 880, B: 165, map: (a, b) => ({ x: ox + a * u, y: oy + b * u }), dirA: 0 };
  }
  const ox = w / 2, oy = h * 0.11;
  return { land, S: 360, E: 800, B: 185, map: (a, b) => ({ x: ox - b * u, y: oy + a * u }), dirA: Math.PI / 2 };
}

/** The track in local units: the trunk then a branch (`side` -1 toward the target cabin, +1 the other). */
function branch(L: Layout, side: number): Pt[] {
  const pts: Pt[] = [];
  for (let a = -120; a <= L.S; a += 10) pts.push({ x: a, y: 0 });
  const m = L.S + (L.E - L.S) * 0.55;
  for (let k = 1; k <= 30; k++) {
    const t = k / 30, mt = 1 - t;
    const b = side * L.B;
    const p0 = { x: L.S, y: 0 }, p1 = { x: m, y: 0 }, p2 = { x: m - 40, y: b }, p3 = { x: L.E - 80, y: b };
    pts.push({
      x: mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * p3.x,
      y: mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * p3.y,
    });
  }
  for (let a = L.E - 70; a <= L.E + 10; a += 10) pts.push({ x: a, y: side * L.B });
  return pts;
}

function lengths(pts: Pt[]): number[] {
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  return len;
}

function along(pts: Pt[], len: number[], s: number): { x: number; y: number; a: number } {
  if (s <= 0) return { x: pts[0].x + s, y: pts[0].y, a: 0 };
  let i = 1;
  while (i < len.length - 1 && len[i] < s) i++;
  const a = pts[i - 1], b = pts[i], f = Math.min(1, (s - len[i - 1]) / (len[i] - len[i - 1] || 1));
  return { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), a: Math.atan2(b.y - a.y, b.x - a.x) };
}

function puff(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number): void {
  c.fillStyle = `rgba(255,255,255,${a})`;
  for (const [dx, dy, k] of [[0, 0, 1], [0.8, -0.3, 0.75], [-0.75, -0.2, 0.7]]) { c.beginPath(); c.arc(x + dx * r, y + dy * r, r * k, 0, TAU); c.fill(); }
}

function sparkle(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string): void {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(x, y - s); c.quadraticCurveTo(x, y, x + s, y); c.quadraticCurveTo(x, y, x, y + s); c.quadraticCurveTo(x, y, x - s, y); c.quadraticCurveTo(x, y, x, y - s);
  c.fill();
}

function pine(c: CanvasRenderingContext2D, x: number, y: number, k: number): void {
  c.fillStyle = '#5a3a2a'; c.fillRect(x - 4 * k, y - 10 * k, 8 * k, 12 * k);
  for (const [w0, y0, hh] of [[34, -8, 30], [27, -28, 28], [19, -46, 26]]) {
    c.fillStyle = '#2e6a4e';
    c.beginPath(); c.moveTo(x - w0 * k, y + y0 * k); c.lineTo(x, y + (y0 - hh) * k); c.lineTo(x + w0 * k, y + y0 * k); c.closePath(); c.fill();
    c.fillStyle = '#f4f8ff';
    c.beginPath(); c.moveTo(x - w0 * 0.55 * k, y + (y0 - hh * 0.45) * k); c.lineTo(x, y + (y0 - hh) * k); c.lineTo(x + w0 * 0.5 * k, y + (y0 - hh * 0.5) * k); c.quadraticCurveTo(x, y + (y0 - hh * 0.3) * k, x - w0 * 0.55 * k, y + (y0 - hh * 0.45) * k); c.fill();
  }
}

/** The tree icon (green) and the heart icon (red) of the two cabins' bubbles. */
function icon(c: CanvasRenderingContext2D, x: number, y: number, r: number, kind: 'tree' | 'heart'): void {
  c.fillStyle = kind === 'tree' ? '#2fbf5f' : '#e8453c';
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.strokeStyle = '#ffffff'; c.lineWidth = r * 0.16; c.stroke();
  c.fillStyle = '#ffffff';
  c.beginPath();
  if (kind === 'tree') { c.moveTo(x, y - r * 0.6); c.lineTo(x + r * 0.45, y + r * 0.35); c.lineTo(x - r * 0.45, y + r * 0.35); c.closePath(); c.fill(); c.fillRect(x - r * 0.08, y + r * 0.3, r * 0.16, r * 0.25); }
  else { c.moveTo(x, y + r * 0.5); c.bezierCurveTo(x - r * 0.9, y - r * 0.1, x - r * 0.35, y - r * 0.75, x, y - r * 0.25); c.bezierCurveTo(x + r * 0.35, y - r * 0.75, x + r * 0.9, y - r * 0.1, x, y + r * 0.5); c.fill(); }
}

/** A log cabin, front on, its base centred at (x, y); `lit` 0..1 warms its windows. */
function cabin(c: CanvasRenderingContext2D, x: number, y: number, k: number, lit: number, roof: string): void {
  c.save(); c.translate(x, y);
  c.lineJoin = 'round'; c.strokeStyle = NAVY; c.lineWidth = 2.5 * k;
  c.fillStyle = 'rgba(18,48,94,0.25)'; c.beginPath(); c.ellipse(0, 2 * k, 66 * k, 12 * k, 0, 0, TAU); c.fill();
  c.fillStyle = '#8a5a3a'; c.beginPath(); c.rect(-52 * k, -64 * k, 104 * k, 64 * k); c.fill(); c.stroke();
  c.strokeStyle = 'rgba(40,20,10,0.4)'; c.lineWidth = 2 * k;
  for (let yy = -52; yy < 0; yy += 12) { c.beginPath(); c.moveTo(-52 * k, yy * k); c.lineTo(52 * k, yy * k); c.stroke(); }
  c.strokeStyle = NAVY; c.lineWidth = 2.5 * k;
  c.fillStyle = roof; c.beginPath(); c.moveTo(-66 * k, -60 * k); c.lineTo(0, -112 * k); c.lineTo(66 * k, -60 * k); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#f8fbff'; c.beginPath(); c.moveTo(-70 * k, -60 * k); c.lineTo(0, -116 * k); c.lineTo(70 * k, -60 * k); c.quadraticCurveTo(40 * k, -70 * k, 20 * k, -64 * k); c.quadraticCurveTo(-10 * k, -74 * k, -70 * k, -60 * k); c.fill();
  // windows and a door
  const win = lit > 0 ? `rgb(${Math.round(lerp(70, 255, lit))},${Math.round(lerp(80, 220, lit))},${Math.round(lerp(120, 120, lit))})` : '#46506e';
  if (lit > 0) {
    const g = c.createRadialGradient(0, -38 * k, 4 * k, 0, -38 * k, 100 * k);
    g.addColorStop(0, `rgba(255,220,130,${0.55 * lit})`); g.addColorStop(1, 'rgba(255,220,130,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, -38 * k, 100 * k, 0, TAU); c.fill();
  }
  c.fillStyle = win;
  for (const wx of [-38, 18]) { c.beginPath(); c.rect(wx * k, -46 * k, 20 * k, 18 * k); c.fill(); c.stroke(); }
  c.fillStyle = '#5a3420'; c.beginPath(); c.rect(-10 * k, -34 * k, 20 * k, 34 * k); c.fill(); c.stroke();
  c.restore();
}

/** The snowy ground, trees, the mountain and its tunnel, painted once per size. */
let bgCache: { key: string; cv: HTMLCanvasElement } | null = null;
function backdrop(w: number, h: number, u: number, L: Layout): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(h)}`;
  if (bgCache?.key === key) return bgCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#9a90c8'); g.addColorStop(0.5, '#c4bde0'); g.addColorStop(1, '#e4e0f4');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const r = introRng(17);
  c.fillStyle = 'rgba(255,255,255,0.45)';
  for (let i = 0; i < 40; i++) { c.beginPath(); c.ellipse(r() * w, r() * h, (30 + r() * 60) * u, (8 + r() * 12) * u, 0, 0, TAU); c.fill(); }
  // pines away from the track
  const pts: Pt[] = [];
  for (let i = 0; i < 70 && pts.length < (L.land ? 16 : 18); i++) {
    const p = { x: r() * w, y: (0.06 + r() * 0.86) * h };
    let ok = true;
    for (let a = -100; a <= L.E + 60; a += 40) for (const b of [0, L.B, -L.B]) {
      if (b !== 0 && a < L.S) continue;
      const q = L.map(a, b);
      if (Math.hypot(q.x - p.x, q.y - p.y) < 110 * u) ok = false;
    }
    if (ok) pts.push(p);
  }
  pts.sort((a, b) => a.y - b.y).forEach((p) => pine(c, p.x, p.y, (0.9 + r() * 0.5) * u));
  bgCache = { key, cv };
  return cv;
}

/** The engine (top-down, nose to +x in its frame) with its chimney. */
function engine(c: CanvasRenderingContext2D, k: number): void {
  c.lineJoin = 'round'; c.strokeStyle = NAVY; c.lineWidth = 2.5 * k;
  c.fillStyle = 'rgba(18,48,94,0.25)'; c.beginPath(); c.roundRect(-34 * k, -15 * k, 70 * k, 36 * k, 10 * k); c.fill();
  c.fillStyle = '#2a2f3e'; c.beginPath(); c.roundRect(-32 * k, -18 * k, 66 * k, 36 * k, 9 * k); c.fill(); c.stroke();
  c.fillStyle = '#d8343c'; c.beginPath(); c.roundRect(-30 * k, -15 * k, 28 * k, 30 * k, 6 * k); c.fill(); c.stroke();
  c.fillStyle = '#ff6a6a'; c.fillRect(-27 * k, -12 * k, 22 * k, 6 * k);
  c.fillStyle = '#d8343c'; c.beginPath(); c.roundRect(-2 * k, -12 * k, 34 * k, 24 * k, 12 * k); c.fill(); c.stroke();
  c.fillStyle = '#ffd56a'; c.beginPath(); c.arc(30 * k, 0, 5 * k, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = '#1a1a22'; c.beginPath(); c.arc(16 * k, 0, 6 * k, 0, TAU); c.fill();
}

/** A wagon with two green presents (ribboned), nose to +x. */
function wagon(c: CanvasRenderingContext2D, k: number, left: number): void {
  c.lineJoin = 'round'; c.strokeStyle = NAVY; c.lineWidth = 2.5 * k;
  c.fillStyle = 'rgba(18,48,94,0.25)'; c.beginPath(); c.roundRect(-26 * k, -13 * k, 54 * k, 32 * k, 6 * k); c.fill();
  c.fillStyle = '#7a4a2a'; c.beginPath(); c.roundRect(-26 * k, -16 * k, 52 * k, 32 * k, 6 * k); c.fill(); c.stroke();
  for (let i = 0; i < left; i++) present(c, (i ? 11 : -11) * k, 0, k);
}

function present(c: CanvasRenderingContext2D, x: number, y: number, k: number): void {
  c.fillStyle = '#2fbf5f'; c.strokeStyle = NAVY; c.lineWidth = 2 * k;
  c.beginPath(); c.roundRect(x - 10 * k, y - 10 * k, 20 * k, 20 * k, 3 * k); c.fill(); c.stroke();
  c.fillStyle = '#ffd56a'; c.fillRect(x - 2 * k, y - 10 * k, 4 * k, 20 * k); c.fillRect(x - 10 * k, y - 2 * k, 20 * k, 4 * k);
}

export const SNOW_INTRO = sceneIntro({
  background: '#9a90c8',
  dimColor: '18,24,52',
  dim: 0.4,
  scene(c, t, w, h, u) {
    const L = layout(w, h, u);
    c.drawImage(backdrop(w, h, u, L), 0, 0, w, h);
    const flipped = t > FLIP + 0.1;
    const good = branch(L, -1), bad = branch(L, 1);
    const goodLen = lengths(good);
    const P = (p: Pt) => L.map(p.x, p.y);

    // the track: sleepers then two rails, for both branches; the live one glows after the flip
    const rails = (pts: Pt[], live: number) => {
      for (let i = 0; i < pts.length; i += 2) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        const an = Math.atan2(b.y - a.y, b.x - a.x);
        const q = P(pts[i]);
        c.save(); c.translate(q.x, q.y); c.rotate(an + L.dirA);
        c.fillStyle = '#6a4a3a'; c.fillRect(-4 * u, -17 * u, 8 * u, 34 * u);
        c.restore();
      }
      if (live > 0) {
        c.strokeStyle = `rgba(255,230,140,${0.45 * live})`; c.lineWidth = 34 * u; c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath(); pts.forEach((p, i) => { const q = P(p); i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); }); c.stroke();
      }
      for (const off of [-10, 10]) {
        c.strokeStyle = '#4a5068'; c.lineWidth = 4.5 * u; c.lineJoin = 'round';
        c.beginPath();
        pts.forEach((p, i) => {
          const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
          const an = Math.atan2(b.y - a.y, b.x - a.x);
          const q = P({ x: p.x - Math.sin(an) * off, y: p.y + Math.cos(an) * off });
          i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y);
        });
        c.stroke();
      }
    };
    const glow = E.out(seg(t, FLIP + 0.05, FLIP + 0.4)) * (1 - 0.5 * seg(t, ARRIVE, ARRIVE + 0.5));
    rails(bad, 0);
    rails(good, glow);

    // the cabins: the target (green, tree) on the good branch, the other (red, heart) on the bad one
    const hops = HOPS.filter((s) => t > s + 0.22).length;
    const lit = E.out(seg(t, HOPS[3] + 0.2, HOPS[3] + 0.6));
    const cabinAt = (side: number) => { const q = L.map(L.E + 80, side * L.B); return { x: q.x, y: q.y + (L.land ? 40 : 50) * u }; };
    const cg = cabinAt(-1), cb = cabinAt(1);
    const ck = (L.land ? 1.1 : 1.2) * u;
    // order by height so the nearer one overlaps
    for (const [side, cc] of [[1, cb], [-1, cg]].sort((a, b) => (a[1] as Pt).y - (b[1] as Pt).y) as [number, Pt][]) {
      cabin(c, cc.x, cc.y, ck, side < 0 ? lit : 0, side < 0 ? '#2e7a52' : '#b0303a');
      const bob = Math.sin(t * 3 + side) * 4 * u + (side < 0 && hops ? -Math.sin(seg(t, HOPS[0] + 0.2, HOPS[0] + 0.4) * Math.PI) * 10 * u : 0);
      icon(c, cc.x, cc.y - 150 * ck + bob, 22 * u, side < 0 ? 'tree' : 'heart');
    }

    // the train: head along the good branch (it only turns there after the flip; before, it is still on the trunk)
    const sStop = goodLen[goodLen.length - 1] - 30;
    const sOut = 120 - 40;
    // steady along the trunk up to the switch, then easing to a stop at the cabin
    const sFork = L.S + 120 - 30, T1 = FLIP + 0.2;
    const v0 = (sFork - sOut) / (T1 - OUT);
    const headAt = (tt: number) => {
      if (tt < OUT) return sOut - 60 + 60 * seg(tt, 0.3, OUT);
      if (tt < T1) return lerp(sOut, sFork, seg(tt, OUT, T1));
      const T = ARRIVE - T1, x = seg(tt, T1, ARRIVE);
      return sFork + v0 * T * (x * x * x - 2 * x * x + x) + (sStop - sFork) * (-2 * x * x * x + 3 * x * x);
    };
    const head = headAt(t);
    const tk = (L.land ? 1.35 : 1.45) * u;
    const ks = tk / u;
    const cars = [{ off: 0, kind: 'engine' }, { off: 64 * ks, kind: 'w', n: 2 - Math.min(2, hops) }, { off: 120 * ks, kind: 'w', n: 2 - Math.max(0, Math.min(2, hops - 2)) }];
    for (const car of cars.slice().reverse()) {
      const s = head - car.off;
      const p = along(good, goodLen, s);
      const q = P(p);
      c.save(); c.translate(q.x, q.y); c.rotate(p.a + L.dirA);
      if (car.kind === 'engine') engine(c, tk); else wagon(c, tk, car.n ?? 0);
      c.restore();
    }
    // steam puffs from the chimney, drifting back and up
    const moving = t > 0.3 && t < ARRIVE + 0.2;
    for (let i = 0; i < 7; i++) {
      const age = ((t * 1.6 + i / 7) % 1);
      const t0 = t - age * 0.6;
      if (!moving && age > 0.5) continue;
      const pp = along(good, goodLen, headAt(t0) + 16 * ks);
      const q = P(pp);
      puff(c, q.x + age * 30 * u, q.y - age * 70 * u, (8 + age * 16) * u, 0.85 * (1 - age));
    }

    // the mountain with its tunnel over the start of the track
    const tm = P({ x: -100, y: 0 });
    c.save(); c.translate(tm.x, tm.y); c.rotate(L.dirA);
    c.fillStyle = '#7a7aa8';
    c.beginPath(); c.ellipse(-90 * u, 0, 150 * u, 130 * u, 0, 0, TAU); c.fill();
    c.fillStyle = '#9a9ac8';
    c.beginPath(); c.ellipse(-110 * u, -30 * u, 110 * u, 80 * u, 0, 0, TAU); c.fill();
    c.fillStyle = '#f4f8ff';
    c.beginPath(); c.ellipse(-120 * u, -50 * u, 70 * u, 40 * u, 0, 0, TAU); c.fill();
    c.fillStyle = '#5a5a80';
    c.beginPath(); c.roundRect(-10 * u, -34 * u, 70 * u, 68 * u, 30 * u); c.fill();
    c.fillStyle = '#1a1a2e';
    c.beginPath(); c.roundRect(4 * u, -24 * u, 56 * u, 48 * u, 22 * u); c.fill();
    c.restore();

    // the switch: a round signal at the fork, its arrow pointing down the live branch; tapped at FLIP
    const sw = P({ x: L.S - 10, y: 0 });
    const off = (L.land ? 1 : -1);
    const bx = sw.x + (L.land ? 0 : 70 * u), by = sw.y + (L.land ? -64 * u : 0) * off;
    const turn = E.outBack(seg(t, FLIP, FLIP + 0.3));
    const dirBad = Math.atan2(P({ x: L.S + 120, y: L.B }).y - sw.y, P({ x: L.S + 120, y: L.B }).x - sw.x);
    const dirGood = Math.atan2(P({ x: L.S + 120, y: -L.B }).y - sw.y, P({ x: L.S + 120, y: -L.B }).x - sw.x);
    let dd = dirGood - dirBad; while (dd > Math.PI) dd -= TAU; while (dd < -Math.PI) dd += TAU;
    const ang = dirBad + dd * turn;
    const press = 1 - 0.15 * Math.sin(seg(t, FLIP - 0.05, FLIP + 0.15) * Math.PI);
    const R = 26 * u * press;
    c.strokeStyle = NAVY; c.lineWidth = 4 * u;
    c.beginPath(); c.moveTo(bx, by); c.lineTo(sw.x, sw.y); c.stroke();
    c.fillStyle = NAVY; c.beginPath(); c.arc(bx, by + 3 * u, R + 3 * u, 0, TAU); c.fill();
    c.fillStyle = flipped ? '#2fbf5f' : '#e8a43c'; c.beginPath(); c.arc(bx, by, R, 0, TAU); c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = 3 * u; c.stroke();
    c.save(); c.translate(bx, by); c.rotate(ang);
    c.fillStyle = '#ffffff';
    c.beginPath(); c.moveTo(R * 0.65, 0); c.lineTo(-R * 0.1, -R * 0.5); c.lineTo(-R * 0.1, -R * 0.18); c.lineTo(-R * 0.55, -R * 0.18); c.lineTo(-R * 0.55, R * 0.18); c.lineTo(-R * 0.1, R * 0.18); c.lineTo(-R * 0.1, R * 0.5); c.closePath(); c.fill();
    c.restore();
    const ring = seg(t, FLIP - 0.05, FLIP + 0.45);
    if (ring > 0 && ring < 1) {
      c.strokeStyle = `rgba(255,255,255,${1 - ring})`; c.lineWidth = 3.5 * u;
      c.beginPath(); c.arc(bx, by, R + 36 * u * ring, 0, TAU); c.stroke();
    }

    // the presents hop from the wagons into the green cabin
    const stop = along(good, goodLen, sStop - 92 * ks);
    const from = P(stop);
    for (const [i, s0] of HOPS.entries()) {
      const q = seg(t, s0, s0 + 0.22);
      if (q <= 0) continue;
      if (q < 1) {
        const x = lerp(from.x + (i % 2 ? 8 : -8) * u, cg.x, q), y = lerp(from.y, cg.y - 40 * ck, q) - Math.sin(q * Math.PI) * 70 * u;
        present(c, x, y, tk * (1 - q * 0.3));
      } else {
        const p2 = seg(t, s0 + 0.22, s0 + 0.6);
        if (p2 < 1) sparkle(c, cg.x + (i - 1.5) * 16 * u, cg.y - 50 * ck - p2 * 30 * u, 16 * u * (1 - p2), '#fff3c0');
      }
    }
    // the cabin's glow burst
    const gb = seg(t, HOPS[3] + 0.2, HOPS[3] + 0.8);
    if (gb > 0 && gb < 1) {
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8;
        sparkle(c, cg.x + Math.cos(a) * 110 * u * E.out(gb), cg.y - 60 * ck + Math.sin(a) * 80 * u * E.out(gb), 12 * u * (1 - gb), i % 2 ? '#ffd56a' : '#ffffff');
      }
    }

    // falling snow
    const r = introRng(5);
    c.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 70; i++) {
      const x0 = r() * w, sp = (30 + r() * 50) * u, sz = (1.5 + r() * 2.5) * u;
      const y = ((r() * h + t * sp) % (h + 10)) - 5;
      const x = x0 + Math.sin(t * 1.5 + i) * 12 * u;
      c.beginPath(); c.arc(x, y, sz, 0, TAU); c.fill();
    }
  },
});
