// Gem Match's boot intro (src/core/intro-kit.ts `sceneIntro`): the frosted glass board on the
// amethyst night with its bokeh. A gem lights up under the selection ring and swaps with its
// neighbour, three emeralds line up and burst, the columns fall, the fall lines up three topazes
// for a cascade, they burst too and the progress bar fills with a sparkle; then the Gem Match
// logo lands while the orbs drift on.
import { sceneIntro, introEase as E, introSeg as seg } from '@core';

const TAU = Math.PI * 2;
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const N = 7;

// gem colours and cuts (the game's glossy Kenney gems): ruby diamond, sapphire pentagon, emerald
// square, topaz pentagon, amethyst diamond
const GEMS: Array<{ col: number; n: number; rot: number }> = [
  { col: 0xe8323a, n: 4, rot: -Math.PI / 2 },
  { col: 0x3aa8f0, n: 5, rot: -Math.PI / 2 },
  { col: 0x7ccf2e, n: 4, rot: -Math.PI / 4 },
  { col: 0xffc21f, n: 5, rot: -Math.PI / 2 },
  { col: 0xa070dc, n: 4, rot: -Math.PI / 2 },
];
// R B G Y P
const BOARD = [
  'PYRGBRG',
  'BGBYPGP',
  'YRPRYBR',
  'RPGBGYY',
  'GBYGRPB',
  'PYRPBGR',
  'BRGYPRG',
];
const KEY: Record<string, number> = { R: 0, B: 1, G: 2, Y: 3, P: 4 };

const SEL = 1.1, SWAP: [number, number] = [1.35, 1.6];
const BURST1: [number, number] = [1.66, 1.88], FALL1: [number, number] = [1.88, 2.2];
const BURST2: [number, number] = [2.28, 2.5], FALL2: [number, number] = [2.5, 2.82];
const FULL = 2.9;   // the progress bar tops up

// ---------------------------------------------------------------- the board's states
type State = Map<number, number>;                     // gem id -> row
const gems: Array<{ c: number; k: number }> = [];      // id -> column, colour
const s0: State = new Map();
BOARD.forEach((row, r) => [...row].forEach((ch, c) => { gems.push({ c, k: KEY[ch] }); s0.set(gems.length - 1, r); }));
const idAt = (s: State, r: number, c: number) => [...s].find(([id, row]) => row === r && gems[id].c === c)![0];

function fall(s: State, removed: number[], fresh: Record<number, number[]>): { to: State; spawn: Map<number, number> } {
  const to: State = new Map(), spawn = new Map<number, number>();
  for (let c = 0; c < N; c++) {
    const col = [...s].filter(([id]) => gems[id].c === c && !removed.includes(id)).sort((a, b) => b[1] - a[1]);
    col.forEach(([id], i) => to.set(id, N - 1 - i));
    const m = N - col.length;
    (fresh[c] ?? []).slice(0, m).forEach((k, i) => {
      gems.push({ c, k });
      const id = gems.length - 1, row = m - 1 - i;
      to.set(id, row); spawn.set(id, row - m);
    });
  }
  return { to, spawn };
}
const SA = idAt(s0, 3, 3), SB = idAt(s0, 4, 3);
const s1: State = new Map(s0); s1.set(SA, 4); s1.set(SB, 3);
const pop1 = [2, 3, 4].map((c) => idAt(s1, 3, c));
const f1 = fall(s1, pop1, { 2: [KEY.B], 3: [KEY.P], 4: [KEY.G] });
const pop2 = [4, 5, 6].map((c) => idAt(f1.to, 3, c));
const f2 = fall(f1.to, pop2, { 4: [KEY.R], 5: [KEY.Y], 6: [KEY.B] });

/** A falling gem's progress: gravity, then a small settle. */
const drop = (p: number) => (p < 0.78 ? (p / 0.78) ** 2 : 1 - 0.07 * Math.sin(((p - 0.78) / 0.22) * Math.PI));

// ---------------------------------------------------------------- painters
function shade(col: number, k: number): string {
  const f = (v: number) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
  return `rgb(${f((col >> 16) & 255)},${f((col >> 8) & 255)},${f(col & 255)})`;
}

/** A cut stone seen from above: its outline, a table and the facets between, lit from the top left. */
function stone(c: CanvasRenderingContext2D, x: number, y: number, r: number, n: number, col: number, rot: number): void {
  const outer: Array<[number, number]> = [], inner: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU;
    outer.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
    inner.push([x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55]);
  }
  const path = (pts: Array<[number, number]>) => { c.beginPath(); pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py))); c.closePath(); };
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = r * 0.25; c.shadowOffsetY = r * 0.08;
  c.fillStyle = shade(col, -0.45); path(outer); c.fill();
  c.restore();
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, mid = rot + ((i + 0.5) / n) * TAU;
    const k = Math.cos(mid + Math.PI * 0.75);
    c.fillStyle = shade(col, k > 0 ? k * 0.45 : k * 0.4);
    c.beginPath(); c.moveTo(...outer[i]); c.lineTo(...outer[j]); c.lineTo(...inner[j]); c.lineTo(...inner[i]); c.closePath(); c.fill();
  }
  const tg = c.createLinearGradient(x - r * 0.5, y - r * 0.5, x + r * 0.5, y + r * 0.5);
  tg.addColorStop(0, shade(col, 0.5)); tg.addColorStop(1, shade(col, 0.05));
  c.fillStyle = tg; path(inner); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = Math.max(1, r * 0.05); path(outer); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.7)';
  c.beginPath(); c.ellipse(x - r * 0.2, y - r * 0.24, r * 0.16, r * 0.08, -0.6, 0, TAU); c.fill();
}

// gems painted once per size (device px)
const gemCache = new Map<string, HTMLCanvasElement>();
function gemSprite(k: number, px: number): HTMLCanvasElement {
  const key = `${k}|${px}`;
  let cv = gemCache.get(key);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = cv.height = px;
    const g = GEMS[k];
    stone(cv.getContext('2d')!, px / 2, px / 2, px * (g.n === 4 && g.rot !== -Math.PI / 2 ? 0.43 : 0.42), g.n, g.col, g.rot);
    gemCache.set(key, cv);
  }
  return cv;
}

// the night and the board's glass, painted once per size
let backCache: { key: string; canvas: HTMLCanvasElement } | null = null;
function backdrop(w: number, h: number, dpr: number, bx: number, by: number, bs: number, s: number): HTMLCanvasElement {
  const key = `${w}|${h}|${dpr}|${bx}|${by}|${bs}`;
  if (backCache?.key === key) return backCache.canvas;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * dpr); cv.height = Math.ceil(h * dpr);
  const c = cv.getContext('2d')!;
  c.scale(dpr, dpr);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#2a0f5c'); g.addColorStop(1, '#0b0522');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  let seed = 31;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const blobs = ['#ff4fd8', '#6a5cff', '#00d4ff'];
  const m = Math.max(w, h);
  for (let k = 0; k < 6; k++) {
    const x = rnd() * w, y = rnd() * h, r = m * (0.17 + rnd() * 0.2);
    const rg = c.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, blobs[k % 3] + '55'); rg.addColorStop(1, blobs[k % 3] + '00');
    c.fillStyle = rg; c.fillRect(0, 0, w, h);
  }
  for (let k = 0; k < 26; k++) {
    const x = rnd() * w, y = rnd() * h, r = m * (0.005 + rnd() * 0.02);
    const rg = c.createRadialGradient(x, y, r * 0.2, x, y, r);
    rg.addColorStop(0, blobs[k % 3] + '40'); rg.addColorStop(0.8, blobs[k % 3] + '22'); rg.addColorStop(1, blobs[k % 3] + '00');
    c.fillStyle = rg; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }
  const vg = c.createRadialGradient(w / 2, h * 0.45, m * 0.25, w / 2, h * 0.5, m * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.45)');
  c.fillStyle = vg; c.fillRect(0, 0, w, h);
  // the frosted board: a soft glow, glass, cells and a light streak
  const pad = s * 0.2, x0 = bx - pad, y0 = by - pad, W = bs + pad * 2, rad = s * 0.42;
  c.save();
  c.shadowColor = '#b07cff'; c.shadowBlur = s * 0.4;
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.roundRect(x0, y0, W, W, rad); c.fill();
  c.restore();
  c.save();
  c.beginPath(); c.roundRect(x0, y0, W, W, rad); c.clip();
  const sheen = c.createLinearGradient(0, y0, 0, y0 + W);
  sheen.addColorStop(0, 'rgba(255,255,255,0.2)'); sheen.addColorStop(0.45, 'rgba(255,255,255,0.07)'); sheen.addColorStop(1, 'rgba(255,255,255,0.12)');
  c.fillStyle = sheen; c.fillRect(x0, y0, W, W);
  c.fillStyle = 'rgba(10,6,30,0.3)'; c.fillRect(x0, y0, W, W);
  for (let r = 0; r < N; r++) for (let k = 0; k < N; k++) {
    const cx = bx + k * s + 3, cy = by + r * s + 3, cs = s - 6;
    const a = (r + k) % 2 ? 0.1 : 0.16;
    const cg = c.createLinearGradient(0, cy, 0, cy + cs);
    cg.addColorStop(0, `rgba(255,255,255,${a + 0.06})`); cg.addColorStop(1, `rgba(255,255,255,${a - 0.04})`);
    c.fillStyle = cg; c.beginPath(); c.roundRect(cx, cy, cs, cs, s * 0.2); c.fill();
  }
  c.fillStyle = 'rgba(255,255,255,0.12)';
  c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + W * 0.62, y0); c.lineTo(x0, y0 + W * 0.42); c.closePath(); c.fill();
  c.restore();
  c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 2;
  c.beginPath(); c.roundRect(x0 + 1, y0 + 1, W - 2, W - 2, rad - 1); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 6;
  c.beginPath(); c.roundRect(x0 + 5, y0 + 5, W - 10, W - 10, rad - 4); c.stroke();
  backCache = { key, canvas: cv };
  return cv;
}

/** A four-pointed sparkle. */
function sparkle(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number): void {
  if (a <= 0 || r <= 0) return;
  c.fillStyle = `rgba(255,255,255,${a})`;
  c.beginPath();
  c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
}

export const GEM_INTRO = sceneIntro({
  background: '#0b0522',
  dimColor: '8,3,22',
  scene(c, t, w, h, u, kit) {
    const land = w > h;
    const s = Math.round((land ? 66 : 90) * u);
    const bs = s * N;
    const bx = Math.round(w / 2 - bs / 2), by = Math.round(h * (land ? 0.45 : 0.42) - bs / 2);
    c.drawImage(backdrop(w, h, kit.dpr, bx, by, bs, s), 0, 0, w, h);
    // a few orbs drifting over the night
    for (let i = 0; i < 7; i++) {
      const x = ((i * 0.31 + t * 0.02 * (1 + (i % 3))) % 1.2 - 0.1) * w, y = h * (0.15 + ((i * 0.43) % 0.8)) + Math.sin(t + i) * 12 * u;
      c.fillStyle = ['rgba(255,79,216,0.12)', 'rgba(106,92,255,0.14)', 'rgba(0,212,255,0.12)'][i % 3];
      c.beginPath(); c.arc(x, y, (10 + (i % 4) * 7) * u, 0, TAU); c.fill();
    }

    // the progress bar above the board, filling with each burst
    const barW = bs * 0.8, barH = Math.max(8, s * 0.16), barX = w / 2 - barW / 2, barY = by - s * 0.2 - s * 0.55;
    const fill = 0.18 + 0.3 * E.out(seg(t, BURST1[0], BURST1[0] + 0.4)) + 0.3 * E.out(seg(t, BURST2[0], BURST2[0] + 0.4)) + 0.22 * E.out(seg(t, FULL, FULL + 0.3));
    c.fillStyle = 'rgba(10,5,30,0.6)'; c.beginPath(); c.roundRect(barX - 3, barY - 3, barW + 6, barH + 6, barH); c.fill();
    const bg = c.createLinearGradient(barX, 0, barX + barW, 0);
    bg.addColorStop(0, '#ff4fd8'); bg.addColorStop(0.5, '#b07cff'); bg.addColorStop(1, '#00d4ff');
    c.fillStyle = bg; c.beginPath(); c.roundRect(barX, barY, Math.max(barH, barW * fill), barH, barH / 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(barX + barH / 2, barY + 2, Math.max(0, barW * fill - barH), barH * 0.25);
    const tipA = 1 - seg(t, FULL + 0.1, FULL + 0.8);
    if (t > BURST1[0]) sparkle(c, barX + barW * fill, barY + barH / 2, barH * (1.4 + Math.sin(t * 14) * 0.3) * (t > FULL ? 1.6 : 1), Math.min(1, tipA + 0.3));

    // the gems
    const X = (col: number) => bx + (col + 0.5) * s, Y = (row: number) => by + (row + 0.5) * s;
    const px = Math.round(s * 0.92 * kit.dpr);
    const draw = (id: number, row: number, scale = 1, white = 0) => {
      const g = gems[id];
      const d = (px / kit.dpr) * scale;
      const x = X(g.c), y = Y(row) + Math.sin(t * 2 + id) * 0.8 * u;
      c.drawImage(gemSprite(g.k, px), x - d / 2, y - d / 2, d, d);
      if (white > 0) {
        c.fillStyle = `rgba(255,255,255,${white})`;
        c.beginPath(); c.arc(x, y, d * 0.38, 0, TAU); c.fill();
      }
    };
    c.save();
    c.beginPath(); c.rect(bx - s * 0.2, by - s * 0.05, bs + s * 0.4, bs + s * 0.25); c.clip();
    if (t < SWAP[1]) {
      const p = E.inOut(seg(t, SWAP[0], SWAP[1]));
      for (const [id, row] of s0) {
        if (id === SA || id === SB) continue;
        draw(id, row);
      }
      // the swap: the picked gem rides a little over the other
      draw(SB, lerp(4, 3, p), 1 - 0.08 * Math.sin(p * Math.PI));
      draw(SA, lerp(3, 4, p), 1 + 0.14 * Math.sin(p * Math.PI) + (t > SEL ? 0.06 * Math.sin(t * 16) * (1 - p) : 0));
    } else if (t < FALL1[0]) {
      const p = seg(t, BURST1[0], BURST1[1]);
      for (const [id, row] of s1) {
        if (pop1.includes(id)) { if (p < 1) draw(id, row, 1 + 0.35 * E.out(p), Math.min(1, p * 2)); }
        else draw(id, row);
      }
    } else if (t < BURST2[0]) {
      const p = drop(seg(t, FALL1[0], FALL1[1]));
      for (const [id, row] of f1.to) draw(id, lerp(s1.get(id) ?? f1.spawn.get(id)!, row, p));
    } else if (t < FALL2[0]) {
      const p = seg(t, BURST2[0], BURST2[1]);
      for (const [id, row] of f1.to) {
        if (pop2.includes(id)) { if (p < 1) draw(id, row, 1 + 0.35 * E.out(p), Math.min(1, p * 2)); }
        else draw(id, row);
      }
    } else {
      const p = drop(seg(t, FALL2[0], FALL2[1]));
      for (const [id, row] of f2.to) draw(id, lerp(f1.to.get(id) ?? f2.spawn.get(id)!, row, p));
    }
    c.restore();

    // the selection ring on the picked gem
    const ring = seg(t, SEL, SEL + 0.15) * (1 - seg(t, SWAP[1], SWAP[1] + 0.1));
    if (ring > 0) {
      const p = E.inOut(seg(t, SWAP[0], SWAP[1]));
      const rx = X(3), ry = Y(lerp(3, 4, p));
      c.strokeStyle = `rgba(255,230,120,${ring})`; c.lineWidth = Math.max(2, s * 0.06);
      c.beginPath(); c.roundRect(rx - s * 0.5 + 2, ry - s * 0.5 + 2, s - 4, s - 4, s * 0.22); c.stroke();
      c.strokeStyle = `rgba(255,255,255,${ring * 0.5})`; c.lineWidth = Math.max(1, s * 0.025);
      c.beginPath(); c.roundRect(rx - s * 0.5 + 6, ry - s * 0.5 + 6, s - 12, s - 12, s * 0.18); c.stroke();
    }

    // bursts: a shockwave, shards and sparkles out of each popped gem
    const bursts: Array<[number, number[], State]> = [[BURST1[0], pop1, s1], [BURST2[0], pop2, f1.to]];
    for (const [at, ids, st] of bursts) {
      const e = t - at - 0.12;
      if (e < 0 || e > 0.7) continue;
      const q = e / 0.7;
      // the row's beam of light
      const ys = Y(st.get(ids[0])!);
      const x0 = X(gems[ids[0]].c), x1 = X(gems[ids[2]].c);
      c.fillStyle = `rgba(255,255,255,${0.5 * (1 - q) ** 2})`;
      c.beginPath(); c.roundRect(x0 - s * 0.5, ys - s * 0.3 * (1 - q), x1 - x0 + s, s * 0.6 * (1 - q) + 1, s * 0.3); c.fill();
      for (const id of ids) {
        const g = gems[id], x = X(g.c), y = Y(st.get(id)!);
        c.strokeStyle = `rgba(255,255,255,${0.8 * (1 - q)})`; c.lineWidth = s * 0.06 * (1 - q) + 1;
        c.beginPath(); c.arc(x, y, s * (0.3 + q * 0.9), 0, TAU); c.stroke();
        for (let n = 0; n < 7; n++) {
          const a = (n / 7) * TAU + id, v = s * (2.2 + (n % 3) * 0.8);
          const sx = x + Math.cos(a) * v * e, sy = y + Math.sin(a) * v * e + s * 2 * e * e;
          c.fillStyle = shade(GEMS[g.k].col, n % 2 ? 0.3 : -0.1);
          const r = s * 0.09 * (1 - q);
          c.beginPath(); c.moveTo(sx, sy - r); c.lineTo(sx + r * 0.7, sy); c.lineTo(sx, sy + r); c.lineTo(sx - r * 0.7, sy); c.closePath(); c.fill();
        }
        sparkle(c, x + s * 0.2, y - s * 0.25, s * 0.35 * Math.sin(q * Math.PI), 1 - q);
      }
    }
    // the board glints once the bar is full, and keeps twinkling after
    if (t > FULL) {
      for (let i = 0; i < 6; i++) {
        const ph = (t * 0.9 + i * 0.37) % 1;
        const gx = bx + ((i * 0.618 + 0.1) % 1) * bs, gy = by + ((i * 0.377 + 0.2) % 1) * bs;
        sparkle(c, gx, gy, s * 0.22 * Math.sin(ph * Math.PI), 0.9 * Math.sin(ph * Math.PI));
      }
    }
  },
});
