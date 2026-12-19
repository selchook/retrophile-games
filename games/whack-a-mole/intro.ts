// Whack-a-Mole's boot intro (src/core/intro-kit.ts `sceneIntro`): the sunny fair garden, a hedge
// and a white picket fence behind a lawn of holes. Moles peek up and duck, then a golden mole pops
// out of the middle hole; the red mallet winds up and thumps down on the rim beside it, the lawn
// shakes, stars and gold coins fly, and the mole hops up grinning before it ducks with a wink;
// then the Whack-a-Mole logo lands. Canvas 2D only: the garden is painted once per size.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const INK = '#2a1606';
const WIND = 1.7, SWING = 1.98, HIT = 2.12;          // the mallet: wind up, swing, thump
const GOLD_UP = 1.35, GOLD_DOWN = 2.85;               // the golden mole's time out of its hole
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

let gardenCache: { key: string; cv: HTMLCanvasElement } | null = null;

/** The garden behind the holes: sky, round trees, the hedge, the fence and the striped lawn. */
function garden(w: number, h: number, u: number, lawnY: number): HTMLCanvasElement {
  const key = `${w}x${h}`;
  if (gardenCache?.key === key) return gardenCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w); cv.height = Math.ceil(h);
  const c = cv.getContext('2d')!;
  const sky = c.createLinearGradient(0, 0, 0, lawnY);
  sky.addColorStop(0, '#7cc8f0'); sky.addColorStop(1, '#c8ecfb');
  c.fillStyle = sky; c.fillRect(0, 0, w, lawnY);
  const r = introRng(8);
  // round trees on the hedge line
  for (let x = -20 * u; x < w + 40 * u; x += (70 + r() * 60) * u) {
    const s = (0.8 + r() * 0.5) * u;
    c.fillStyle = '#6a4424'; c.fillRect(x - 6 * s, lawnY - 70 * s, 12 * s, 50 * s);
    c.fillStyle = r() < 0.5 ? '#3f8a3a' : '#4a9a40';
    for (const [dx, dy, rr] of [[-22, -84, 30], [22, -86, 32], [0, -112, 34]]) { c.beginPath(); c.arc(x + dx * s, lawnY + dy * s, rr * s, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.beginPath(); c.arc(x - 8 * s, lawnY - 122 * s, 14 * s, 0, Math.PI * 2); c.fill();
  }
  // the hedge
  c.fillStyle = '#5aa83f'; c.fillRect(0, lawnY - 36 * u, w, 40 * u);
  for (let x = 0; x < w; x += 26 * u) { c.beginPath(); c.arc(x, lawnY - 36 * u, 16 * u, Math.PI, 0); c.fill(); }
  // the picket fence
  c.fillStyle = '#d8d2c4'; c.fillRect(0, lawnY - 30 * u, w, 7 * u);
  for (let x = 6 * u; x < w; x += 24 * u) {
    c.fillStyle = '#fbf8f0';
    c.beginPath(); c.moveTo(x, lawnY); c.lineTo(x, lawnY - 40 * u); c.lineTo(x + 7 * u, lawnY - 48 * u); c.lineTo(x + 14 * u, lawnY - 40 * u); c.lineTo(x + 14 * u, lawnY); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(60,40,20,0.6)'; c.lineWidth = 1.2 * u; c.stroke();
  }
  // the lawn in mown stripes, flowers dotted about
  c.fillStyle = '#6cbf4f'; c.fillRect(0, lawnY, w, h - lawnY);
  c.fillStyle = 'rgba(255,255,255,0.1)';
  for (let y = lawnY + 30 * u; y < h; y += 120 * u) c.fillRect(0, y, w, 60 * u);
  for (let i = 0; i < (w * (h - lawnY)) / (9000 * u * u); i++) {
    const x = r() * w, y = lawnY + 20 * u + r() * (h - lawnY);
    c.fillStyle = ['#ffffff', '#ffe14d', '#ff7aa8'][i % 3];
    for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(x + Math.cos(k * 1.57) * 3 * u, y + Math.sin(k * 1.57) * 3 * u, 2.4 * u, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#f39c12'; c.beginPath(); c.arc(x, y, 1.8 * u, 0, Math.PI * 2); c.fill();
  }
  gardenCache = { key, cv };
  return cv;
}

/** A hole: the dug earth rim, a lighter lip and the dark mouth, `wd` across. */
function hole(c: CanvasRenderingContext2D, x: number, y: number, wd: number): void {
  c.fillStyle = '#8a5a35'; c.beginPath(); c.ellipse(x, y + wd * 0.06, wd / 2, wd * 0.22, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#9c6a40'; c.beginPath(); c.ellipse(x, y + wd * 0.02, wd * 0.47, wd * 0.18, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#2a1a0e'; c.beginPath(); c.ellipse(x, y, wd * 0.38, wd * 0.13, 0, 0, Math.PI * 2); c.fill();
}

/** A mole rising `rise` (0..1) out of the hole at (x, y): a body, its face; gold for the golden one. */
function mole(c: CanvasRenderingContext2D, x: number, y: number, wd: number, rise: number, gold: boolean, wink: boolean, grin: boolean): void {
  if (rise <= 0) return;
  const r = wd * 0.24;
  c.save();
  c.beginPath(); c.rect(x - wd, y - wd * 2, wd * 2, wd * 2); c.ellipse(x, y, wd * 0.38, wd * 0.13, 0, 0, Math.PI); c.clip();
  const hy = y + r * 1.4 - rise * r * 2.4;
  const [light, dark] = gold ? ['#ffe98a', '#c88a12'] : ['#a77a55', '#5e3a1f'];
  c.fillStyle = dark; c.beginPath(); c.ellipse(x, hy + r * 1.1, r * 1.1, r * 1.1, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = INK; c.lineWidth = Math.max(1, r * 0.08); c.stroke();
  const g = c.createRadialGradient(x - r * 0.3, hy - r * 0.4, r * 0.1, x, hy, r);
  g.addColorStop(0, light); g.addColorStop(1, dark);
  c.fillStyle = g; c.beginPath(); c.ellipse(x, hy, r, r * 0.95, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = gold ? '#fff6d0' : '#e8c9a4'; c.beginPath(); c.ellipse(x, hy + r * 0.32, r * 0.5, r * 0.36, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ff7aa8'; c.beginPath(); c.ellipse(x, hy + r * 0.12, r * 0.2, r * 0.14, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = INK; c.strokeStyle = INK; c.lineWidth = r * 0.09; c.lineCap = 'round';
  for (const sx of [-1, 1]) {
    if (wink && sx > 0) { c.beginPath(); c.moveTo(x + r * 0.26, hy - r * 0.2); c.lineTo(x + r * 0.46, hy - r * 0.24); c.stroke(); continue; }
    c.beginPath(); c.arc(x + sx * r * 0.36, hy - r * 0.2, r * 0.1, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + sx * r * 0.36 - r * 0.03, hy - r * 0.23, r * 0.035, 0, Math.PI * 2); c.fill(); c.fillStyle = INK;
  }
  if (grin) { c.beginPath(); c.arc(x, hy + r * 0.38, r * 0.22, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); }
  c.fillStyle = '#ffffff';
  c.fillRect(x - r * 0.14, hy + r * 0.44, r * 0.13, r * 0.17); c.fillRect(x + r * 0.01, hy + r * 0.44, r * 0.13, r * 0.17);
  if (gold) {
    c.fillStyle = 'rgba(255,255,255,0.8)';
    const k = (Math.sin(hy * 0.05 + x) + 1) / 2;
    c.beginPath(); c.arc(x - r * 0.5, hy - r * 0.55, r * (0.06 + 0.06 * k), 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

/** The mallet: a red head with yellow bands on a wooden handle, drawn round its head's centre. */
function mallet(c: CanvasRenderingContext2D, x: number, y: number, s: number, angle: number): void {
  c.save();
  c.translate(x, y); c.rotate(angle);
  c.fillStyle = '#8b5a2b'; c.beginPath(); c.roundRect(-s * 0.08, s * 0.2, s * 0.16, s * 1.1, s * 0.06); c.fill();
  c.strokeStyle = INK; c.lineWidth = s * 0.04; c.stroke();
  const g = c.createLinearGradient(0, -s * 0.25, 0, s * 0.25);
  g.addColorStop(0, '#f06a5a'); g.addColorStop(0.45, '#c0392b'); g.addColorStop(1, '#8e2418');
  c.fillStyle = g; c.beginPath(); c.roundRect(-s * 0.5, -s * 0.25, s, s * 0.5, s * 0.12); c.fill();
  c.fillStyle = '#f1c40f';
  c.fillRect(-s * 0.36, -s * 0.25, s * 0.1, s * 0.5); c.fillRect(s * 0.26, -s * 0.25, s * 0.1, s * 0.5);
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.roundRect(-s * 0.46, -s * 0.21, s * 0.92, s * 0.14, s * 0.07); c.fill();
  c.lineWidth = s * 0.05; c.strokeStyle = INK; c.beginPath(); c.roundRect(-s * 0.5, -s * 0.25, s, s * 0.5, s * 0.12); c.stroke();
  c.restore();
}

function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = rot - Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  c.closePath(); c.fill(); c.stroke();
}

export const MOLE_INTRO = sceneIntro({
  background: '#3f7d3a',
  dimColor: '14,26,10',
  scene(c, t, w, h, u) {
    const land = w > h;
    const lawnY = land ? h * 0.34 : h * 0.3;
    // the thump shakes the garden
    const sh = t > HIT && t < HIT + 0.3 ? (1 - (t - HIT) / 0.3) * 8 * u : 0;
    c.translate(Math.sin(t * 90) * sh, Math.cos(t * 75) * sh * 0.6);
    c.drawImage(garden(w, h, u, lawnY), 0, 0, w, h);

    const wd = (land ? 190 : 196) * u;
    const cols = [-1, 0, 1].map((k) => w / 2 + k * (land ? 300 : 228) * u);
    const rows = land ? [h * 0.5, h * 0.71] : [h * 0.42, h * 0.56, h * 0.7];
    const holes = rows.flatMap((y) => cols.map((x) => ({ x, y })));
    const goldI = land ? 1 : 4;
    // the plain moles' peeks: [hole, up, down]
    const peeks: [number, number, number][] = land
      ? [[0, 0.9, 1.6], [5, 1.2, 1.9], [3, 2.4, 3.1], [2, 2.9, 3.7], [4, 3.4, 4.2], [0, 4.0, 4.8]]
      : [[0, 0.9, 1.6], [8, 1.2, 1.9], [6, 2.4, 3.1], [2, 2.9, 3.7], [7, 3.4, 4.2], [3, 4.0, 4.8]];
    const riseOf = (up: number, down: number) => {
      if (t < up || t > down + 0.2) return 0;
      return t < down ? E.outBack(seg(t, up, up + 0.2)) : 1 - seg(t, down, down + 0.15);
    };

    for (const [i, p] of holes.entries()) {
      hole(c, p.x, p.y, wd);
      if (i === goldI) {
        // the golden mole: up, a hop at the thump, a wink, then down
        let rise = riseOf(GOLD_UP, GOLD_DOWN);
        const hop = t > HIT ? Math.sin(Math.min(1, (t - HIT) / 0.35) * Math.PI) * 0.35 : 0;
        rise += hop;
        if (rise > 0 && t < GOLD_DOWN) {
          const glow = c.createRadialGradient(p.x, p.y - wd * 0.2, 0, p.x, p.y - wd * 0.2, wd * 0.6);
          glow.addColorStop(0, `rgba(255,236,120,${0.45 + 0.15 * Math.sin(t * 8)})`); glow.addColorStop(1, 'rgba(255,236,120,0)');
          c.fillStyle = glow; c.beginPath(); c.arc(p.x, p.y - wd * 0.2, wd * 0.6, 0, Math.PI * 2); c.fill();
        }
        mole(c, p.x, p.y, wd, rise, true, t > HIT + 0.35 && t < GOLD_DOWN, t > HIT);
      } else {
        for (const [hi, up, down] of peeks) if (hi === i) mole(c, p.x, p.y, wd, riseOf(up, down), false, false, false);
      }
    }

    // the mallet: winds up over the right of the golden hole, thumps down on its rim
    const g = holes[goldI];
    const s = 120 * u;
    // it turns round the hand that holds it, off to the right, so its arc never reaches the mole
    const L = 1.25 * s, aDown = -2.0;
    const strike = { x: g.x + wd * 0.64, y: g.y - wd * 0.08 };
    const hand = { x: strike.x - L * Math.sin(aDown), y: strike.y + L * Math.cos(aDown) };
    const headAt = (a: number) => ({ x: hand.x + L * Math.sin(a), y: hand.y - L * Math.cos(a) });
    const appear = E.out(seg(t, WIND - 0.35, WIND));
    const fade = 1 - seg(t, HIT + 0.55, HIT + 0.85);
    if (appear > 0 && fade > 0) {
      const aRest = -0.35, aUp = 0.35;
      const a = t < SWING ? lerp(aRest, aUp, E.inOut(seg(t, WIND, SWING))) : lerp(aUp, aDown, Math.pow(seg(t, SWING, HIT), 2));
      const m = headAt(a);
      c.globalAlpha = appear * fade;
      // swing lines along the arc during the thump
      if (t > SWING && t < HIT + 0.15) {
        c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 4 * u; c.lineCap = 'round';
        for (const rr of [1.1, 1.3]) { c.beginPath(); c.arc(hand.x, hand.y, L * rr, a - Math.PI / 2 + 0.15, Math.min(aUp, a + 0.9) - Math.PI / 2, false); c.stroke(); }
      }
      mallet(c, m.x, m.y + (1 - appear) * 30 * u, s, a);
      c.globalAlpha = 1;
    }
    const down = strike;

    // the thump: a dust ring on the grass, stars and gold coins thrown up
    const since = t - HIT;
    if (since > 0) {
      const k = seg(since, 0, 0.5);
      if (k < 1) {
        c.fillStyle = `rgba(230,205,160,${0.7 * (1 - k)})`;
        for (let i = 0; i < 9; i++) {
          const a = Math.PI + (i / 8) * Math.PI;
          c.beginPath(); c.arc(down.x + Math.cos(a) * 70 * u * E.out(k), down.y + s * 0.15 + Math.sin(a) * 18 * u * E.out(k), (10 + 8 * (1 - k)) * u, 0, Math.PI * 2); c.fill();
        }
      }
      const r = introRng(14);
      c.lineWidth = 2 * u; c.strokeStyle = INK;
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI / 2 + 0.35 + (r() - 0.5) * 2.2, v = (220 + r() * 220) * u, life = 0.9 + r() * 0.4;
        if (since > life) continue;
        const x = down.x + Math.cos(a) * v * since, y = down.y - wd * 0.1 + Math.sin(a) * v * since + 520 * u * since * since;
        const fadeK = 1 - seg(since, life - 0.25, life);
        c.globalAlpha = fadeK;
        if (i % 3 === 0) {
          const spin = Math.abs(Math.cos(since * 11 + i));
          c.fillStyle = '#c8901a'; c.beginPath(); c.ellipse(x, y, 14 * u * spin + 1, 14 * u, 0, 0, Math.PI * 2); c.fill(); c.stroke();
          c.fillStyle = '#ffd23f'; c.beginPath(); c.ellipse(x, y, 10 * u * spin + 0.5, 10 * u, 0, 0, Math.PI * 2); c.fill();
        } else {
          c.fillStyle = '#ffe14d'; star(c, x, y, (12 + r() * 8) * u, since * 6 + i);
        }
        c.globalAlpha = 1;
      }
      const fl = 1 - seg(since, 0, 0.18);
      if (fl > 0) { c.fillStyle = `rgba(255,250,220,${0.35 * fl})`; c.fillRect(-20, -20, w + 40, h + 40); }
    }
  },
});
