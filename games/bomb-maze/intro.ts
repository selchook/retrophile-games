// Bomb Maze's boot intro (src/core/intro-kit.ts `sceneIntro`): the fuse-lit stone maze seen from
// above. The bomber trots down a grass corridor between the grey pillars, drops a bomb by three
// crates and ducks round a corner; the fuse burns down, the blast runs out in a flame cross, the
// crates burst into splinters and a power-up pops out of one; then the Bomb Maze logo lands.
import { sceneIntro, introEase as E, introSeg as seg, type IntroKit } from '@core';

const TAU = Math.PI * 2;
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

const DROP = 1.5;          // the bomb goes down
const BLAST = 2.3;         // the fuse runs out
const RANGE = 2;           // cells the flame runs each way
const TARGETS: Array<[number, number]> = [[2, 0], [0, -2], [0, 2]];   // the crates the blast takes
const POWER_AT = 2.55;     // the power-up pops out of the right-hand crate

// the bomber's walk: [time, cell x, cell y]
const WALK: Array<[number, number, number]> = [
  [0.95, -3, 0], [1.45, 0, 0], [1.55, 0, 0], [1.85, -2, 0], [2.0, -2, -1], [2.98, -2, -1], [3.15, -2, 0],
];

/** Whether a cell is kept clear for the action (no crate drawn there by the static layer). */
function actionCell(i: number, j: number): boolean {
  if (j === 0 && i >= -5 && i <= 4) return true;
  if (i === 0 && j >= -3 && j <= 3) return true;
  if (i === -2 && (j === -1 || j === -2)) return true;
  return false;
}
const pillar = (i: number, j: number) => (Math.abs(i) % 2 === 1) && (Math.abs(j) % 2 === 1);
const hash = (i: number, j: number) => {
  let h = (i * 73856093) ^ (j * 19349663) ^ 0x5bd1e995;
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath(); c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
}

/** A grey stone pillar s × s at (x, y): a bevelled block with its paler squares. */
function stone(c: CanvasRenderingContext2D, x: number, y: number, s: number, seed: number): void {
  const r = Math.max(2, s * 0.12);
  c.fillStyle = '#1d1426'; rr(c, x - 1, y - 1, s + 2, s + 2, r); c.fill();
  c.fillStyle = '#6f8384'; rr(c, x, y, s, s, r); c.fill();
  c.fillStyle = '#acc0c1'; rr(c, x + s * 0.06, y + s * 0.05, s * 0.88, s * 0.8, r * 0.8); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(x + s * 0.1, y + s * 0.07, s * 0.8, Math.max(1, s * 0.06));
  c.fillStyle = 'rgba(215,228,228,0.9)';
  const spots: Array<[number, number, number]> = [[0.22, 0.3, 0.16], [0.6, 0.55, 0.12], [0.3, 0.62, 0.1], [0.66, 0.22, 0.09]];
  spots.forEach(([u, v, k], n) => { if ((n + seed) % 4 !== 3) c.fillRect(x + s * u, y + s * v, s * k, s * k); });
}

/** A wooden crate s × s at (x, y) with its X brace. */
function crate(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  const r = Math.max(2, s * 0.1);
  c.fillStyle = '#1d1426'; rr(c, x - 1, y - 1, s + 2, s + 2, r); c.fill();
  c.fillStyle = '#7a4f28'; rr(c, x, y, s, s, r); c.fill();
  c.fillStyle = '#ae7640'; rr(c, x + s * 0.05, y + s * 0.05, s * 0.9, s * 0.9, r * 0.8); c.fill();
  c.fillStyle = '#bb844d'; c.fillRect(x + s * 0.18, y + s * 0.18, s * 0.64, s * 0.64);
  c.save();
  c.beginPath(); c.rect(x + s * 0.18, y + s * 0.18, s * 0.64, s * 0.64); c.clip();
  c.strokeStyle = '#9a6634'; c.lineWidth = s * 0.16;
  c.beginPath(); c.moveTo(x + s * 0.18, y + s * 0.18); c.lineTo(x + s * 0.82, y + s * 0.82);
  c.moveTo(x + s * 0.82, y + s * 0.18); c.lineTo(x + s * 0.18, y + s * 0.82); c.stroke();
  c.restore();
  c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(x + s * 0.08, y + s * 0.07, s * 0.84, Math.max(1, s * 0.05));
}

// the maze painted once per size: grass checker, pillars and the crates the story leaves alone
let mazeCache: { key: string; canvas: HTMLCanvasElement } | null = null;
function mazeLayer(w: number, h: number, s: number, ox: number, oy: number, dpr: number): HTMLCanvasElement {
  const key = `${w}|${h}|${s}|${dpr}`;
  if (mazeCache?.key === key) return mazeCache.canvas;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * dpr); cv.height = Math.ceil(h * dpr);
  const c = cv.getContext('2d')!;
  c.scale(dpr, dpr);
  const ni = Math.ceil(w / 2 / s) + 2, nj = Math.ceil(h / s) + 2;
  for (let j = -nj; j <= nj; j++) for (let i = -ni; i <= ni; i++) {
    const x = ox + (i - 0.5) * s, y = oy + (j - 0.5) * s;
    if (x > w + s || y > h + s || x < -2 * s || y < -2 * s) continue;
    c.fillStyle = (i + j) & 1 ? '#37803f' : '#3f8f4a';
    c.fillRect(x, y, s + 0.5, s + 0.5);
    c.fillStyle = (i + j) & 1 ? '#418d4a' : '#4a9e55';
    c.fillRect(x + s * 0.12, y + s * 0.16, s * 0.08, s * 0.08);
    c.fillRect(x + s * 0.58, y + s * 0.4, s * 0.08, s * 0.08);
    c.fillRect(x + s * 0.3, y + s * 0.74, s * 0.07, s * 0.07);
  }
  for (let j = -nj; j <= nj; j++) for (let i = -ni; i <= ni; i++) {
    const x = ox + (i - 0.5) * s, y = oy + (j - 0.5) * s;
    if (x > w + s || y > h + s || x < -2 * s || y < -2 * s) continue;
    // the shadow each block drops on the grass
    if (pillar(i, j) || (!actionCell(i, j) && hash(i, j) < 0.36)) {
      c.fillStyle = 'rgba(10,30,14,0.35)'; c.fillRect(x + s * 0.1, y + s * 0.14, s, s * 0.96);
    }
  }
  for (let j = -nj; j <= nj; j++) for (let i = -ni; i <= ni; i++) {
    const x = ox + (i - 0.5) * s, y = oy + (j - 0.5) * s;
    if (x > w + s || y > h + s || x < -2 * s || y < -2 * s) continue;
    if (pillar(i, j)) stone(c, x + 1, y + 1, s - 2, (i * 3 + j * 5) & 3);
    else if (!actionCell(i, j) && hash(i, j) < 0.36) crate(c, x + 2, y + 2, s - 4);
  }
  // a soft vignette, warm where the story happens
  const g = c.createRadialGradient(ox, oy, s, ox, oy, Math.max(w, h) * 0.7);
  g.addColorStop(0, 'rgba(255,170,60,0.12)'); g.addColorStop(0.5, 'rgba(20,10,30,0)'); g.addColorStop(1, 'rgba(20,10,30,0.55)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  mazeCache = { key, canvas: cv };
  return cv;
}

/** A round black bomb of radius r with its fuse and a spark that flickers with `t`. */
function bomb(c: CanvasRenderingContext2D, x: number, y: number, r: number, t: number): void {
  c.fillStyle = 'rgba(10,30,14,0.4)'; c.beginPath(); c.ellipse(x + r * 0.15, y + r * 0.9, r * 0.95, r * 0.35, 0, 0, TAU); c.fill();
  c.fillStyle = '#3b3b4a'; c.fillRect(x + r * 0.32, y - r * 1.02, r * 0.5, r * 0.36);
  c.strokeStyle = '#c9a26b'; c.lineWidth = Math.max(1.5, r * 0.14); c.lineCap = 'round';
  c.beginPath(); c.moveTo(x + r * 0.58, y - r * 1.0); c.quadraticCurveTo(x + r * 0.8, y - r * 1.5, x + r * 1.15, y - r * 1.38); c.stroke();
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#6a6a80'); g.addColorStop(0.45, '#2c2c38'); g.addColorStop(1, '#14141c');
  c.fillStyle = '#1d1426'; c.beginPath(); c.arc(x, y, r + Math.max(1.5, r * 0.1), 0, TAU); c.fill();
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.ellipse(x - r * 0.38, y - r * 0.42, r * 0.22, r * 0.13, -0.7, 0, TAU); c.fill();
  const sx = x + r * 1.18, sy = y - r * 1.4, k = 0.8 + 0.3 * Math.sin(t * 47);
  const glow = c.createRadialGradient(sx, sy, 0, sx, sy, r * 0.8 * k);
  glow.addColorStop(0, 'rgba(255,243,160,1)'); glow.addColorStop(0.4, 'rgba(255,178,26,0.8)'); glow.addColorStop(1, 'rgba(255,90,26,0)');
  c.fillStyle = glow; c.beginPath(); c.arc(sx, sy, r * 0.8 * k, 0, TAU); c.fill();
  c.strokeStyle = '#fff3a0'; c.lineWidth = Math.max(1, r * 0.07);
  for (let n = 0; n < 6; n++) {
    const a = (n / 6) * TAU + t * 9;
    c.beginPath(); c.moveTo(sx + Math.cos(a) * r * 0.16, sy + Math.sin(a) * r * 0.16); c.lineTo(sx + Math.cos(a) * r * 0.45 * k, sy + Math.sin(a) * r * 0.45 * k); c.stroke();
  }
}

/** The bomber seen from above: a round blue suit, a gold helmet, a little hop and swinging feet. */
function bomber(c: CanvasRenderingContext2D, x: number, y: number, s: number, step: number, dir: number, hop: number): void {
  const yy = y - hop * s * 0.25;
  c.fillStyle = 'rgba(10,30,14,0.4)'; c.beginPath(); c.ellipse(x, y + s * 0.34, s * 0.3, s * 0.1, 0, 0, TAU); c.fill();
  const sw = Math.sin(step * Math.PI) * s * 0.07;
  c.fillStyle = '#1d1426';
  c.beginPath(); c.ellipse(x - s * 0.12, yy + s * 0.3 + sw, s * 0.1, s * 0.07, 0, 0, TAU); c.fill();
  c.beginPath(); c.ellipse(x + s * 0.12, yy + s * 0.3 - sw, s * 0.1, s * 0.07, 0, 0, TAU); c.fill();
  // suit
  c.fillStyle = '#1d1426'; c.beginPath(); c.arc(x, yy + s * 0.1, s * 0.26, 0, TAU); c.fill();
  const bg = c.createLinearGradient(0, yy - s * 0.1, 0, yy + s * 0.34);
  bg.addColorStop(0, '#5b8cff'); bg.addColorStop(1, '#2f4fc0');
  c.fillStyle = bg; c.beginPath(); c.arc(x, yy + s * 0.1, s * 0.225, 0, TAU); c.fill();
  c.fillStyle = '#ffd23f'; c.fillRect(x - s * 0.2, yy + s * 0.12, s * 0.4, s * 0.06);
  // head and helmet
  c.fillStyle = '#1d1426'; c.beginPath(); c.arc(x, yy - s * 0.2, s * 0.235, 0, TAU); c.fill();
  c.fillStyle = '#ffd9b0'; c.beginPath(); c.arc(x, yy - s * 0.2, s * 0.205, 0, TAU); c.fill();
  c.fillStyle = '#ff8a1a'; c.beginPath(); c.arc(x, yy - s * 0.22, s * 0.21, Math.PI * 1.02, Math.PI * 1.98); c.fill();
  c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(x, yy - s * 0.42, s * 0.05, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.45)'; c.beginPath(); c.ellipse(x - s * 0.08, yy - s * 0.33, s * 0.06, s * 0.03, -0.4, 0, TAU); c.fill();
  // eyes, looking the way it walks
  c.fillStyle = '#1d1426';
  const ex = dir * s * 0.05;
  c.beginPath(); c.arc(x - s * 0.07 + ex, yy - s * 0.15, s * 0.03, 0, TAU); c.fill();
  c.beginPath(); c.arc(x + s * 0.07 + ex, yy - s * 0.15, s * 0.03, 0, TAU); c.fill();
}

/** The flame power-up plate. */
function powerPlate(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  const h = s * 0.4;
  c.fillStyle = 'rgba(0,0,0,0.35)'; rr(c, x - h + s * 0.04, y - h + s * 0.06, h * 2, h * 2, s * 0.14); c.fill();
  c.fillStyle = '#d9471a'; rr(c, x - h, y - h, h * 2, h * 2, s * 0.14); c.fill();
  c.lineWidth = Math.max(2, s * 0.05); c.strokeStyle = '#ffffff'; c.stroke();
  c.fillStyle = '#ffd23f';
  c.beginPath(); c.moveTo(x, y - h * 0.7); c.quadraticCurveTo(x + h * 0.7, y, x + h * 0.4, y + h * 0.45);
  c.arc(x, y + h * 0.25, h * 0.45, 0.4, Math.PI - 0.4); c.quadraticCurveTo(x - h * 0.6, y - h * 0.1, x, y - h * 0.7); c.fill();
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x, y + h * 0.3, h * 0.22, 0, TAU); c.fill();
}

/** A sparkle star. */
function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number): void {
  if (a <= 0) return;
  c.fillStyle = `rgba(255,248,200,${a})`;
  c.beginPath();
  c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
}

/** Where the bomber stands at t (cells), which way it faces and how far into a step it is. */
function walker(t: number): { i: number; j: number; dir: number; step: number } {
  let k = 0;
  while (k < WALK.length - 1 && t > WALK[k + 1][0]) k++;
  const [t0, i0, j0] = WALK[k];
  const [t1, i1, j1] = WALK[Math.min(k + 1, WALK.length - 1)];
  const p = t1 > t0 ? Math.max(0, Math.min(1, (t - t0) / (t1 - t0))) : 1;
  const moving = p > 0 && p < 1 && (i0 !== i1 || j0 !== j1);
  const dist = Math.abs(i1 - i0) + Math.abs(j1 - j0);
  return { i: lerp(i0, i1, p), j: lerp(j0, j1, p), dir: Math.sign(i1 - i0), step: moving ? (p * dist * 2) % 2 : 0 };
}

export const MAZE_INTRO = sceneIntro({
  background: '#14261a',
  dimColor: '12,8,20',
  scene(c, t, w, h, u, kit: IntroKit) {
    const land = w > h;
    const s = Math.round((land ? 96 : 124) * u);
    const ox = Math.round(w / 2 + s * 0.5), oy = Math.round(h * (land ? 0.42 : 0.4));
    // the blast shakes the whole maze
    const sh = (1 - seg(t, BLAST, BLAST + 0.4)) * (t > BLAST ? 1 : 0);
    if (sh > 0) c.translate(Math.sin(t * 90) * 7 * u * sh, Math.cos(t * 77) * 5 * u * sh);
    c.drawImage(mazeLayer(w, h, s, ox, oy, kit.dpr), 0, 0, w, h);
    const X = (i: number) => ox + i * s, Y = (j: number) => oy + j * s;

    // the three crates the blast takes, then their splinters
    for (const [ci, cj] of TARGETS) {
      if (t < BLAST + 0.05) {
        const wob = t > BLAST - 0.25 ? Math.sin(t * 70) * 1.5 * u : 0;
        crate(c, X(ci) - s / 2 + 2 + wob, Y(cj) - s / 2 + 2, s - 4);
      }
    }
    // the power-up left by the right-hand crate
    const pu = seg(t, POWER_AT, POWER_AT + 0.35);
    if (pu > 0) {
      const k = E.outBack(pu), bob = Math.sin(t * 5) * s * 0.04;
      c.save(); c.translate(X(2), Y(0) + bob); c.scale(k, k);
      powerPlate(c, 0, 0, s);
      c.restore();
      for (let n = 0; n < 4; n++) {
        const a = t * 2.4 + (n * TAU) / 4;
        star(c, X(2) + Math.cos(a) * s * 0.55, Y(0) + Math.sin(a) * s * 0.5, s * 0.12 * (0.6 + 0.4 * Math.sin(t * 8 + n)), pu);
      }
    }

    // the bomb, from the drop to the blast: it swells as the fuse burns down
    if (t >= DROP && t < BLAST) {
      const pop = E.outBack(seg(t, DROP, DROP + 0.2));
      const f = seg(t, DROP, BLAST);
      const pulse = 1 + 0.06 * Math.sin(t * (12 + 30 * f)) + 0.1 * f;
      bomb(c, X(0), Y(0) + s * 0.05, s * 0.3 * pop * pulse, t);
    }

    // the flame cross
    const fl = t >= BLAST ? E.out(seg(t, BLAST, BLAST + 0.12)) * (1 - seg(t, BLAST + 0.55, BLAST + 0.75)) : 0;
    if (fl > 0) {
      const len = (RANGE + 0.5) * s * E.out(seg(t, BLAST, BLAST + 0.12));
      const th = s * (0.9 + 0.06 * Math.sin(t * 60)) * fl;
      const bars: Array<[number, number, number, number]> = [
        [X(0) - len, Y(0) - th / 2, len * 2, th], [X(0) - th / 2, Y(0) - len, th, len * 2],
      ];
      for (const [x, y, bw, bh] of bars) {
        const r = Math.min(bw, bh);
        c.fillStyle = `rgba(255,90,26,${0.9 * fl})`; rr(c, x, y, bw, bh, r * 0.4); c.fill();
      }
      for (const [x, y, bw, bh] of bars) {
        const r = Math.min(bw, bh);
        c.fillStyle = '#ffb21a'; rr(c, x + r * 0.14, y + r * 0.14, bw - r * 0.28, bh - r * 0.28, r * 0.3); c.fill();
      }
      for (const [x, y, bw, bh] of bars) {
        const r = Math.min(bw, bh);
        c.fillStyle = '#fff3a0'; rr(c, x + r * 0.32, y + r * 0.32, bw - r * 0.64, bh - r * 0.64, r * 0.2); c.fill();
      }
      // the flash at its heart
      const fa = 1 - seg(t, BLAST, BLAST + 0.3);
      if (fa > 0) {
        const g = c.createRadialGradient(X(0), Y(0), 0, X(0), Y(0), s * 2.2);
        g.addColorStop(0, `rgba(255,250,220,${fa})`); g.addColorStop(1, 'rgba(255,200,80,0)');
        c.fillStyle = g; c.beginPath(); c.arc(X(0), Y(0), s * 2.2, 0, TAU); c.fill();
      }
    }
    // splinters and sparks
    if (t > BLAST) {
      const e = t - BLAST;
      TARGETS.forEach(([ci, cj], n) => {
        for (let k = 0; k < 9; k++) {
          const hsh = hash(k + n * 17, n * 5 + 3);
          const a = hsh * TAU, v = (1.2 + hash(k, n + 9) * 2.4) * s;
          const life = 0.55 + hash(n, k + 4) * 0.35;
          if (e > life) continue;
          const q = 1 - e / life;
          c.save();
          c.translate(X(ci) + Math.cos(a) * v * e, Y(cj) + Math.sin(a) * v * e + 1.6 * s * e * e);
          c.rotate(a + e * 12);
          c.fillStyle = k % 3 ? '#ae7640' : '#7a4f28';
          c.globalAlpha = Math.min(1, q * 1.6);
          c.fillRect(-s * 0.12, -s * 0.04, s * 0.24 * (0.5 + q * 0.5), s * 0.08);
          c.restore();
        }
      });
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * TAU + 0.2, v = (2.5 + hash(k, 2) * 2) * s, life = 0.45;
        if (e > life) continue;
        c.fillStyle = k % 2 ? '#fff3a0' : '#ffb21a';
        const q = s * 0.09 * (1 - e / life);
        c.beginPath(); c.arc(X(0) + Math.cos(a) * v * e, Y(0) + Math.sin(a) * v * e, q, 0, TAU); c.fill();
      }
    }

    // the bomber
    const wk = walker(t);
    const cheer = seg(t, 3.18, 3.6);
    const hop = Math.abs(Math.sin(wk.step * Math.PI)) * 0.25 + (cheer > 0 && cheer < 1 ? Math.sin(cheer * Math.PI * 2) ** 2 : 0) + (t > 3.6 ? 0.12 * Math.max(0, Math.sin(t * 6)) : 0);
    // a duck of fright as the blast goes off
    const duck = t > BLAST && t < BLAST + 0.3 ? 0.06 : 0;
    bomber(c, X(wk.i), Y(wk.j) + duck * s, s, wk.step, wk.dir || 1, hop);
  },
});
