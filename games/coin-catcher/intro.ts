// Coin Catcher's boot intro (src/core/intro-kit.ts `sceneIntro`): the treasure picnic on a sunny
// meadow. Gold starts to rain; the runner dashes under it with the wicker basket over the head,
// catches a coin and a gem in golden pops, sidesteps a bomb that thuds into the grass in a puff,
// and snaps up three coins in a row for a combo burst; then the logo lands. Painted on a 2D canvas
// with the theme's coin and weave (theme.ts), nothing loaded.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { coinFace, weave, grassCap, rgba, WICKER, WICKER_DK, INK } from './theme';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const TAU = Math.PI * 2;
const smooth = (p: number) => p * p * (3 - 2 * p);

/** The runner's place (share of the spread either side of the middle) over time. */
const PATH: Array<[number, number]> = [
  [0, 0], [1.0, 0], [1.36, -0.75], [1.5, -0.75], [1.8, 0.15], [1.94, 0.15], [2.2, 0.82], [2.38, 0.82],
  [2.52, 0.6], [2.6, 0.6], [2.72, 0.95], [2.86, 0.95], [3.2, 0.78],
];
function runnerX(t: number): number {
  for (let i = 1; i < PATH.length; i++) {
    const [t1, x1] = PATH[i];
    if (t <= t1) { const [t0, x0] = PATH[i - 1]; return lerp(x0, x1, smooth(seg(t, t0, t1))); }
  }
  return PATH[PATH.length - 1][1];
}

type Kind = 'coin' | 'gem' | 'bomb';
/** What falls: where, when it starts, when it reaches the basket (a bomb: the ground). */
const DROPS: Array<{ kind: Kind; x: number; from: number; at: number; col?: number }> = [
  { kind: 'coin', x: -0.75, from: 0.75, at: 1.42 },
  { kind: 'gem', x: 0.15, from: 1.1, at: 1.86, col: 0x3ee6ff },
  { kind: 'bomb', x: 0.15, from: 1.62, at: 2.36 },
  { kind: 'coin', x: 0.82, from: 1.8, at: 2.42 },
  { kind: 'coin', x: 0.6, from: 1.95, at: 2.56 },
  { kind: 'gem', x: 0.95, from: 2.05, at: 2.74, col: 0xff5f7e },
];
const CATCHES = DROPS.filter((d) => d.kind !== 'bomb');
const LAST = CATCHES[CATCHES.length - 1].at;

const cache = new Map<string, HTMLCanvasElement>();
function sprite(key: string, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  let s = cache.get(key);
  if (!s) {
    s = document.createElement('canvas');
    s.width = Math.max(1, Math.ceil(w)); s.height = Math.max(1, Math.ceil(h));
    paint(s.getContext('2d')!);
    cache.set(key, s);
  }
  return s;
}

/** A gold coin face (the theme's) as a sprite of radius r. */
function coinSprite(r: number, dpr: number): HTMLCanvasElement {
  const R = r * dpr;
  return sprite(`coin|${Math.round(R)}`, R * 2.6, R * 2.6, (c) => coinFace(c, R * 1.3, R * 1.25, R));
}

/** A cut gem: a faceted crown over a pointed pavilion (as on the theme's picnic cloth). */
function gem(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: number): void {
  const sh = (k: number) => {
    const f = (v: number) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k));
    return (f((col >> 16) & 255) << 16) | (f((col >> 8) & 255) << 8) | f(col & 255);
  };
  c.save();
  c.translate(x, y);
  const body = new Path2D();
  body.moveTo(-r, -r * 0.25); body.lineTo(-r * 0.55, -r * 0.75); body.lineTo(r * 0.55, -r * 0.75); body.lineTo(r, -r * 0.25); body.lineTo(0, r); body.closePath();
  c.fillStyle = rgba(col); c.fill(body);
  c.fillStyle = rgba(sh(0.45));
  c.beginPath(); c.moveTo(-r * 0.55, -r * 0.75); c.lineTo(r * 0.55, -r * 0.75); c.lineTo(r * 0.3, -r * 0.25); c.lineTo(-r * 0.3, -r * 0.25); c.closePath(); c.fill();
  c.fillStyle = rgba(sh(-0.3));
  c.beginPath(); c.moveTo(r * 0.3, -r * 0.25); c.lineTo(r, -r * 0.25); c.lineTo(0, r); c.closePath(); c.fill();
  c.strokeStyle = rgba(sh(-0.55)); c.lineWidth = Math.max(1, r * 0.12); c.lineJoin = 'round'; c.stroke(body);
  c.restore();
}

/** A cartoon bomb with its fuse sparking. */
function bomb(c: CanvasRenderingContext2D, x: number, y: number, r: number, t: number): void {
  c.save();
  c.translate(x, y); c.rotate(Math.sin(t * 9) * 0.25);
  c.fillStyle = '#23232e'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.3)'; c.beginPath(); c.arc(-r * 0.35, -r * 0.35, r * 0.28, 0, TAU); c.fill();
  c.fillStyle = '#4a4a58'; c.fillRect(-r * 0.3, -r * 1.2, r * 0.6, r * 0.35);
  c.strokeStyle = '#8a6a3a'; c.lineWidth = r * 0.14; c.lineCap = 'round';
  c.beginPath(); c.moveTo(0, -r * 1.2); c.quadraticCurveTo(r * 0.3, -r * 1.6, r * 0.55, -r * 1.5); c.stroke();
  const f = 0.7 + 0.3 * Math.sin(t * 40);
  c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(r * 0.6, -r * 1.55, r * 0.26 * f, 0, TAU); c.fill();
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(r * 0.6, -r * 1.55, r * 0.11, 0, TAU); c.fill();
  c.restore();
}

/** A four-point sparkle. */
function sparkle(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
}

/** The wicker basket (rim at the top, `bw` across at the rim), painted once per size. */
function basketSprite(bw: number, dpr: number): HTMLCanvasElement {
  const W = bw * dpr, H = bw * 0.5 * dpr;
  return sprite(`basket|${Math.round(W)}`, W + 8, H + 8, (c) => {
    c.translate(4, 4);
    const body = new Path2D();
    body.moveTo(W * 0.04, H * 0.18); body.lineTo(W * 0.96, H * 0.18); body.lineTo(W * 0.84, H); body.lineTo(W * 0.16, H); body.closePath();
    c.fillStyle = rgba(WICKER_DK); c.fill(body);
    c.save(); c.clip(body);
    weave(c, W, H, Math.max(4, W / 16), WICKER, WICKER_DK);
    c.restore();
    c.lineWidth = Math.max(2, W * 0.018); c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(body);
    const rim = new Path2D(); rim.roundRect(0, 0, W, H * 0.24, H * 0.12);
    const g = c.createLinearGradient(0, 0, 0, H * 0.24);
    g.addColorStop(0, '#e2a868'); g.addColorStop(1, '#8a5226');
    c.fillStyle = g; c.fill(rim);
    c.stroke(rim);
  });
}

/** The meadow: sky, sun, hills, the grass strip and the dirt under it. Painted once per size. */
function meadow(w: number, h: number, u: number, gy: number, dpr: number): HTMLCanvasElement {
  return sprite(`bg|${Math.round(w)}|${Math.round(h)}|${dpr}`, w * dpr, h * dpr, (c) => {
    c.scale(dpr, dpr);
    const sky = c.createLinearGradient(0, 0, 0, gy);
    sky.addColorStop(0, '#3fb2f2'); sky.addColorStop(0.7, '#9fdcff'); sky.addColorStop(1, '#dff5ff');
    c.fillStyle = sky; c.fillRect(0, 0, w, gy + 4);
    // two rows of hills
    const hill = (base: number, amp: number, col: string, seed: number) => {
      const r = introRng(seed);
      c.fillStyle = col;
      c.beginPath(); c.moveTo(0, gy + 2);
      const n = 6;
      const ys = Array.from({ length: n + 1 }, () => base - amp * (0.4 + r() * 0.6));
      for (let i = 0; i <= n * 8; i++) {
        const f = i / 8, k = Math.floor(f), p = smooth(f - k);
        c.lineTo((i / (n * 8)) * w, lerp(ys[k], ys[Math.min(n, k + 1)], p));
      }
      c.lineTo(w, gy + 2); c.closePath(); c.fill();
    };
    hill(gy - 40 * u, 120 * u, '#9ad66a', 3);
    hill(gy, 70 * u, '#6fc04a', 8);
    // a few trees on the near hill
    const r = introRng(12);
    for (let i = 0; i < 5; i++) {
      const x = (0.06 + i * 0.22 + r() * 0.06) * w, y = gy - 30 * u - r() * 20 * u, s = (26 + r() * 14) * u;
      c.fillStyle = '#7a4a26'; c.fillRect(x - s * 0.1, y, s * 0.2, s * 0.9);
      c.fillStyle = '#3f9a3a'; c.beginPath(); c.arc(x, y - s * 0.2, s * 0.62, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.18)'; c.beginPath(); c.arc(x - s * 0.2, y - s * 0.42, s * 0.26, 0, TAU); c.fill();
    }
    // the ground: the grass cap over the dirt
    c.fillStyle = '#b07c4f'; c.fillRect(0, gy, w, h - gy);
    c.fillStyle = 'rgba(80,45,20,0.25)';
    const d = introRng(5);
    for (let i = 0; i < 60; i++) c.fillRect(d() * w, gy + 30 * u + d() * (h - gy), (4 + d() * 8) * u, (3 + d() * 3) * u);
    c.save(); c.translate(0, gy - 6 * u); grassCap(c, w, 34 * u, 22 * u); c.restore();
    // flowers in the grass
    const f = introRng(77);
    for (let i = 0; i < 16; i++) {
      const x = f() * w, y = gy + (4 + f() * 14) * u;
      c.fillStyle = ['#ffffff', '#ffd23f', '#ff7aa8'][i % 3];
      for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; c.beginPath(); c.arc(x + Math.cos(a) * 3.2 * u, y + Math.sin(a) * 3.2 * u, 2.4 * u, 0, TAU); c.fill(); }
      c.fillStyle = '#f39c12'; c.beginPath(); c.arc(x, y, 2 * u, 0, TAU); c.fill();
    }
  });
}

/** The runner seen from the front, `H` tall, feet at (x, y), arms up holding the basket's sides. */
function runner(c: CanvasRenderingContext2D, x: number, y: number, H: number, run: number, lean: number, t: number, cheer: number): void {
  c.save();
  c.translate(x, y); c.rotate(lean * 0.16);
  const step = Math.sin(t * 22) * run;
  c.lineCap = 'round'; c.lineJoin = 'round';
  // legs
  c.strokeStyle = '#2f3b6a'; c.lineWidth = H * 0.1;
  for (const s of [-1, 1]) {
    const lift = Math.max(0, s * step) * H * 0.09;
    c.beginPath(); c.moveTo(s * H * 0.07, -H * 0.32); c.lineTo(s * H * 0.08, -lift - H * 0.05); c.stroke();
    c.fillStyle = '#3a2416'; c.beginPath(); c.ellipse(s * H * 0.09, -lift - H * 0.03, H * 0.07, H * 0.04, 0, 0, TAU); c.fill();
  }
  // the body: a red shirt
  c.fillStyle = '#e8543e';
  c.beginPath(); c.roundRect(-H * 0.16, -H * 0.64, H * 0.32, H * 0.36, H * 0.1); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(-H * 0.12, -H * 0.6, H * 0.06, H * 0.26);
  // arms up to the basket's sides
  c.strokeStyle = '#e8543e'; c.lineWidth = H * 0.085;
  for (const s of [-1, 1]) {
    c.beginPath(); c.moveTo(s * H * 0.13, -H * 0.58); c.lineTo(s * H * 0.3, -H * 0.82 - cheer * H * 0.05); c.lineTo(s * H * 0.33, -H * 1.0 - cheer * H * 0.05); c.stroke();
  }
  c.fillStyle = '#f5c79a';
  for (const s of [-1, 1]) { c.beginPath(); c.arc(s * H * 0.33, -H * 1.02 - cheer * H * 0.05, H * 0.05, 0, TAU); c.fill(); }
  // the head: skin, a brown cap of hair, eyes and a grin
  c.fillStyle = '#f5c79a'; c.beginPath(); c.arc(0, -H * 0.78, H * 0.15, 0, TAU); c.fill();
  c.fillStyle = '#5a3418'; c.beginPath(); c.arc(0, -H * 0.8, H * 0.155, Math.PI * 1.05, Math.PI * 1.95); c.fill();
  c.fillStyle = '#1a1020';
  c.beginPath(); c.arc(-H * 0.055 + lean * H * 0.03, -H * 0.78, H * 0.02, 0, TAU); c.arc(H * 0.055 + lean * H * 0.03, -H * 0.78, H * 0.02, 0, TAU); c.fill();
  c.strokeStyle = '#7a2a1a'; c.lineWidth = H * 0.018;
  c.beginPath(); c.arc(lean * H * 0.03, -H * 0.73, H * 0.05, 0.2, Math.PI - 0.2); c.stroke();
  c.restore();
}

export const COIN_INTRO = sceneIntro({
  background: '#3fb2f2',
  dimColor: '30,16,4',
  scene(c, t, w, h, u, kit) {
    const dpr = kit.dpr;
    const portrait = h > w;
    const gy = portrait ? h * 0.78 : h - 190 * u;
    c.drawImage(meadow(w, h, u, gy, dpr), 0, 0, w, h);
    // the sun and its slow rays, clouds drifting
    const sx = w * 0.16, sy = portrait ? h * 0.12 : h * 0.17, sr = 44 * u;
    c.save();
    c.translate(sx, sy); c.rotate(t * 0.25);
    c.fillStyle = 'rgba(255,240,150,0.35)';
    for (let i = 0; i < 10; i++) { c.rotate(TAU / 10); c.beginPath(); c.moveTo(0, -sr * 1.2); c.lineTo(sr * 0.25, -sr * 2.1); c.lineTo(-sr * 0.25, -sr * 2.1); c.closePath(); c.fill(); }
    c.restore();
    c.fillStyle = '#ffe36a'; c.beginPath(); c.arc(sx, sy, sr, 0, TAU); c.fill();
    c.fillStyle = '#fff6b8'; c.beginPath(); c.arc(sx - sr * 0.2, sy - sr * 0.2, sr * 0.55, 0, TAU); c.fill();
    const cr = introRng(31);
    for (let i = 0; i < 4; i++) {
      const y = (portrait ? h * 0.08 : h * 0.1) + cr() * (portrait ? h * 0.22 : h * 0.25), s = (34 + cr() * 22) * u;
      const x = ((cr() * (w + 300 * u) + t * (14 + i * 6) * u) % (w + 300 * u)) - 150 * u;
      c.fillStyle = 'rgba(255,255,255,0.92)';
      for (const [dx, dy, k] of [[0, 0, 1], [s * 0.9, s * 0.15, 0.8], [-s * 0.9, s * 0.2, 0.7], [s * 0.35, -s * 0.35, 0.8]]) {
        c.beginPath(); c.arc(x + dx, y + dy, s * k, 0, TAU); c.fill();
      }
    }

    const cx = w / 2;
    const spread = Math.min(w / 2 - 90 * u, 330 * u);
    const H = portrait ? 190 * u : 150 * u;
    const bw = H * 0.92;
    const rimY = gy - H * 1.18;
    const hx = cx + runnerX(t) * spread;
    const vx = (runnerX(t + 0.02) - runnerX(t - 0.02)) / 0.04;
    const run = Math.min(1, Math.abs(vx) * 0.8);
    const caught = CATCHES.filter((d) => t >= d.at);
    const cheer = E.out(seg(t, LAST + 0.05, LAST + 0.3));

    // the falling treasure
    const cs = Math.max(16 * u, H * 0.16);
    for (const d of DROPS) {
      if (t < d.from || (d.kind !== 'bomb' && t >= d.at)) continue;
      const x = cx + d.x * spread;
      const end = d.kind === 'bomb' ? gy - cs * 0.6 : rimY;
      if (d.kind === 'bomb' && t >= d.at) continue;
      const y = lerp(-cs * 2, end, seg(t, d.from, d.at) ** 1.6);
      c.fillStyle = 'rgba(255,255,255,0.45)';
      c.fillRect(x - 1.5 * u, y - cs * 3, 3 * u, cs * 1.8);
      if (d.kind === 'coin') {
        const s = coinSprite(cs, dpr), k = Math.abs(Math.cos(t * 7 + d.x * 5));
        const sw = s.width / dpr, sh = s.height / dpr;
        c.drawImage(s, x - (sw * Math.max(0.15, k)) / 2, y - sh / 2, sw * Math.max(0.15, k), sh);
      } else if (d.kind === 'gem') gem(c, x, y, cs * 0.95, d.col!);
      else bomb(c, x, y, cs * 1.05, t);
    }
    // the bomb thuds into the grass in a puff of smoke
    const bombDrop = DROPS[2];
    const bs = t - bombDrop.at;
    if (bs >= 0 && bs < 0.9) {
      const bx = cx + bombDrop.x * spread, by = gy - cs * 0.6;
      const r = introRng(19);
      for (let i = 0; i < 9; i++) {
        const a = Math.PI + (i / 8) * Math.PI, v = (60 + r() * 60) * u;
        const pr = (14 + r() * 14) * u * (0.6 + bs);
        c.fillStyle = `rgba(${i % 2 ? '230,230,236' : '190,190,200'},${0.85 * (1 - bs / 0.9)})`;
        c.beginPath(); c.arc(bx + Math.cos(a) * v * bs * 1.6, by + Math.sin(a) * v * bs - 20 * u * bs, pr, 0, TAU); c.fill();
      }
      const fl = 1 - seg(t, bombDrop.at, bombDrop.at + 0.18);
      if (fl > 0) {
        c.fillStyle = `rgba(255,200,80,${fl})`;
        c.save(); c.translate(bx, by);
        c.beginPath();
        for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, rr = (i % 2 ? 18 : 40) * u * (1.2 - fl * 0.4); c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        c.closePath(); c.fill(); c.restore();
      }
    }

    // the runner, the basket over the head with the haul showing over its rim
    let squash = 0;
    for (const d of CATCHES) squash = Math.max(squash, 1 - E.out(seg(t, d.at, d.at + 0.25)));
    if (squash >= 1) squash = 0;
    const hop = cheer > 0 ? Math.abs(Math.sin((t - LAST) * 9)) * 16 * u * (1 - seg(t, LAST + 0.6, LAST + 1.4)) : 0;
    c.fillStyle = 'rgba(40,60,10,0.3)';
    c.beginPath(); c.ellipse(hx, gy + 4 * u, H * 0.3, H * 0.06, 0, 0, TAU); c.fill();
    runner(c, hx, gy - hop, H, run, Math.max(-1, Math.min(1, vx * 0.5)), t, cheer);
    const by = rimY - hop + squash * 8 * u;
    c.save();
    c.translate(hx, by);
    c.scale(1 + squash * 0.1, 1 - squash * 0.12);
    // the heap of gold peeking over the rim
    const n = caught.length;
    const heap: Array<[number, number, number]> = [[-0.22, 0.02, 0.13], [0.2, 0.03, 0.13], [0, -0.04, 0.15], [-0.08, -0.12, 0.12], [0.12, -0.14, 0.11]];
    for (let i = 0; i < Math.min(n, heap.length); i++) {
      const [px, py, pr] = heap[i];
      const s = coinSprite(bw * pr, dpr);
      c.drawImage(s, px * bw - s.width / dpr / 2, py * bw - s.height / dpr / 2, s.width / dpr, s.height / dpr);
    }
    if (n >= 2) gem(c, bw * 0.05, -bw * 0.13, bw * 0.08, 0x3ee6ff);
    const b = basketSprite(bw, dpr);
    c.drawImage(b, -bw / 2 - 4 / dpr, -bw * 0.04, b.width / dpr, b.height / dpr);
    c.restore();

    // a golden pop for each catch, the last one bigger (the combo)
    for (const d of CATCHES) {
      const s = t - d.at;
      if (s < 0 || s > 0.8) continue;
      const big = d === CATCHES[CATCHES.length - 1] ? 1.8 : 1;
      const px = cx + d.x * spread, py = rimY;
      const p = s / 0.8;
      c.strokeStyle = `rgba(255,230,110,${1 - p})`; c.lineWidth = 5 * u * (1 - p) + 1;
      c.beginPath(); c.arc(px, py, (20 + 90 * E.out(p)) * u * big, 0, TAU); c.stroke();
      const r = introRng(Math.round(d.at * 100));
      c.fillStyle = d.kind === 'gem' ? rgba(d.col!) : '#ffd23f';
      for (let i = 0; i < 8 * big; i++) {
        const a = -Math.PI / 2 + (r() - 0.5) * Math.PI * 1.6, v = (120 + r() * 160) * u * big;
        c.globalAlpha = 1 - p;
        sparkle(c, px + Math.cos(a) * v * s, py + Math.sin(a) * v * s + 240 * u * s * s, (6 + r() * 6) * u * (1 - p * 0.5));
      }
      c.globalAlpha = 1;
    }
    // the combo: sparkles orbiting the basket after the last catch
    if (cheer > 0) {
      c.fillStyle = '#fff6b0';
      for (let i = 0; i < 5; i++) {
        const a = t * 3 + (i / 5) * TAU;
        sparkle(c, hx + Math.cos(a) * bw * 0.75, by + Math.sin(a) * bw * 0.3, (5 + 3 * Math.sin(t * 8 + i)) * u * cheer);
      }
    }
  },
});
