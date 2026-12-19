// Letter Loop's boot intro (src/core/intro-kit.ts `sceneIntro`): the letter wheel at dusk beside a
// small crossword. A fingertip swipes the orange line across three of the wheel's letter discs and
// lets go; the discs fly into the empty word's squares, which pop green with gold sparkles; then the
// logo lands. Only the wheel's single letters are drawn: the squares fill with colour, not words.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { SHRIKHAND } from '@core/fonts/shrikhand';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const TAU = Math.PI * 2;
const FACE = `"${SHRIKHAND}", "Nunito", sans-serif`;
const ORANGE = '#ff8a3d', CREAM = '#fff6e2', INK = '#24263a', GOOD = '#3ddc84', GOLD = '#ffd23f';

// the crossword on a 5 x 5 grid: the found words, then the word the swipe finds
const WORDS: Array<Array<[number, number]>> = [
  [[2, 0], [2, 1], [2, 2], [2, 3], [2, 4]],
  [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2]],
  [[4, 0], [4, 1], [4, 2]],
];
const TARGET: Array<[number, number]> = [[0, 2], [0, 3], [0, 4]];
const FOUND = new Set([0, 1].flatMap((i) => WORDS[i].map(([r, k]) => `${r},${k}`)));
const CELLS = [...new Set([...WORDS.flat(), ...TARGET].map(([r, k]) => `${r},${k}`))].map((s) => s.split(',').map(Number) as [number, number]);

const LETTERS = ['A', 'R', 'K', 'E', 'S'];
const PATH = [3, 1, 0];                           // the swipe: E, R, A (as on the emblem)
const SWIPE = 1.3, STEP = 0.32, LET_GO = SWIPE + STEP * 2 + 0.22, FLY = 0.36;

let skyCache: { key: string; cv: HTMLCanvasElement } | null = null;
/** The dusk sky of the game, navy to violet, with soft glows and stars (cached per size). */
function sky(w: number, h: number): HTMLCanvasElement {
  const key = `${w}x${h}`;
  if (skyCache?.key === key) return skyCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w); cv.height = Math.ceil(h);
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, w * 0.3, h);
  g.addColorStop(0, '#1c3b6e'); g.addColorStop(1, '#5b2a86');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const r = introRng(4), m = Math.max(w, h);
  for (const col of ['255,138,61', '67,97,238', '255,121,198']) {
    const x = r() * w, y = r() * h, rad = (0.3 + r() * 0.3) * m;
    const b = c.createRadialGradient(x, y, 0, x, y, rad);
    b.addColorStop(0, `rgba(${col},0.16)`); b.addColorStop(1, `rgba(${col},0)`);
    c.fillStyle = b; c.fillRect(0, 0, w, h);
  }
  skyCache = { key, cv };
  return cv;
}

function disc(c: CanvasRenderingContext2D, x: number, y: number, r: number, letter: string, lit: number): void {
  c.fillStyle = 'rgba(0,0,0,0.28)';
  c.beginPath(); c.arc(x, y + r * 0.12, r, 0, TAU); c.fill();
  c.fillStyle = lit > 0.5 ? ORANGE : CREAM;
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.35)';
  c.beginPath(); c.ellipse(x - r * 0.25, y - r * 0.45, r * 0.45, r * 0.22, -0.3, 0, TAU); c.fill();
  if (letter) {
    c.fillStyle = lit > 0.5 ? '#ffffff' : INK;
    c.font = `${Math.round(r * 1.05)}px ${FACE}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(letter, x, y + r * 0.1);
  }
}

function sparkle(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number): void {
  c.fillStyle = `rgba(255,236,150,${a})`;
  c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
}

export const LOOP_INTRO = sceneIntro({
  background: '#1c3b6e',
  dimColor: '14,16,40',
  scene(c, t, w, h, u) {
    const land = w > h;
    c.drawImage(sky(w, h), 0, 0, w, h);
    // twinkling stars
    const sr = introRng(7);
    for (let i = 0; i < 60; i++) {
      const x = sr() * w, y = sr() * h, ph = sr() * TAU, z = (1 + sr() * 2) * u;
      c.fillStyle = `rgba(255,246,226,${0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2.4 + ph))})`;
      c.fillRect(x, y, z, z);
    }

    // the crossword (left / top) and the wheel (right / bottom)
    const cell = land ? Math.min(82 * u, h * 0.115) : 100 * u;
    const gx = land ? w * 0.3 : w / 2, gy = land ? h * 0.47 : h * 0.26;
    const wx = land ? w * 0.72 : w / 2, wy = land ? h * 0.5 : h * 0.64;
    const WR = (land ? 200 : 250) * u, ring = WR * 0.68, lr = WR * 0.26;
    const cellAt = (r: number, k: number): [number, number] => [gx + (k - 2) * cell, gy + (r - 2) * cell];

    // the crossword's glass panel
    c.fillStyle = 'rgba(0,0,0,0.18)'; c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 2 * u;
    c.beginPath(); c.roundRect(gx - cell * 2.5 - 24 * u, gy - cell * 2.5 - 24 * u, cell * 5 + 48 * u, cell * 5 + 48 * u, 28 * u); c.fill(); c.stroke();
    for (const [r, k] of CELLS) {
      const [x, y] = cellAt(r, k), s = cell - 8 * u;
      const ti = TARGET.findIndex(([a, b]) => a === r && b === k);
      const land0 = ti >= 0 ? LET_GO + ti * 0.1 + FLY : 99;
      const done = FOUND.has(`${r},${k}`) || t >= land0;
      let sc = 1;
      if (ti >= 0 && t >= land0) { const p = seg(t, land0, land0 + 0.3); sc = 1 + 0.22 * Math.sin(p * Math.PI); }
      c.save();
      c.translate(x, y); c.scale(sc, sc);
      c.fillStyle = done ? GOOD : 'rgba(255,255,255,0.22)';
      c.beginPath(); c.roundRect(-s / 2, -s / 2, s, s, s * 0.2); c.fill();
      if (done) {
        c.fillStyle = 'rgba(255,255,255,0.3)'; c.beginPath(); c.roundRect(-s * 0.4, -s * 0.42, s * 0.8, s * 0.2, s * 0.1); c.fill();
        c.fillStyle = 'rgba(20,90,50,0.35)'; c.beginPath(); c.roundRect(-s / 2, s * 0.32, s, s * 0.18, s * 0.1); c.fill();
      }
      c.restore();
    }
    // the shine along the new word, and its sparkles
    const shine = seg(t, LET_GO + FLY + 0.35, LET_GO + FLY + 0.8);
    if (shine > 0 && shine < 1) {
      const [x0, y0] = cellAt(0, 2), x1 = x0 + cell * 3;
      const bx = lerp(x0 - cell, x1, shine);
      const g = c.createLinearGradient(bx - cell * 0.6, 0, bx + cell * 0.6, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(x0 - cell / 2, y0 - cell / 2 + 4 * u, cell * 3, cell - 8 * u);
    }
    TARGET.forEach(([r, k], i) => {
      const l0 = LET_GO + i * 0.1 + FLY, p = seg(t, l0, l0 + 0.7);
      if (p <= 0 || p >= 1) return;
      const [x, y] = cellAt(r, k), rn = introRng(50 + i);
      for (let n = 0; n < 7; n++) {
        const a = rn() * TAU, d = (20 + rn() * 70) * u * E.out(p);
        sparkle(c, x + Math.cos(a) * d, y + Math.sin(a) * d, (8 + rn() * 8) * u * (1 - p), 1 - p);
      }
    });

    // the wheel's plate
    c.fillStyle = 'rgba(0,0,0,0.18)'; c.beginPath(); c.arc(wx, wy + 8 * u, WR + 5 * u, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.14)'; c.beginPath(); c.arc(wx, wy, WR, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.3)'; c.lineWidth = 3 * u; c.stroke();
    // the wheel turns slowly once the word is in (the letters stay upright)
    const turn = 0.35 * E.inOut(seg(t, 3.0, 5.3));
    const pos = LETTERS.map((_, i): [number, number] => {
      const a = -Math.PI / 2 + (i / LETTERS.length) * TAU + turn;
      return [wx + Math.cos(a) * ring, wy + Math.sin(a) * ring];
    });
    // the swipe: the line follows the fingertip from letter to letter, then fades as it lets go
    const reached = PATH.filter((_, i) => t >= SWIPE + i * STEP).length;
    const fade = 1 - seg(t, LET_GO, LET_GO + 0.2);
    let tip: [number, number] | null = null;
    if (t >= SWIPE - 0.25 && fade > 0) {
      const pts = PATH.slice(0, Math.max(1, reached)).map((i) => pos[i]);
      if (reached >= 1 && reached < PATH.length) {
        const p = E.inOut(seg(t, SWIPE + (reached - 1) * STEP + 0.06, SWIPE + reached * STEP));
        const a = pos[PATH[reached - 1]], b = pos[PATH[reached]];
        tip = [lerp(a[0], b[0], p), lerp(a[1], b[1], p)];
      } else if (reached === 0) {
        const p = E.out(seg(t, SWIPE - 0.25, SWIPE));
        const a = pos[PATH[0]];
        tip = [a[0] + (1 - p) * 60 * u, a[1] + (1 - p) * 90 * u];
      } else tip = pos[PATH[PATH.length - 1]];
      if (reached >= 1) {
        c.save();
        c.globalAlpha = fade;
        c.lineCap = 'round'; c.lineJoin = 'round';
        c.strokeStyle = 'rgba(255,138,61,0.9)'; c.lineWidth = 20 * u;
        c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
        for (const [x, y] of pts.slice(1)) c.lineTo(x, y);
        c.lineTo(tip[0], tip[1]);
        c.stroke();
        c.restore();
      }
    }
    LETTERS.forEach((l, i) => {
      const k = PATH.indexOf(i);
      const lit = k >= 0 && k < reached && t < LET_GO ? 1 : 0;
      // a pop as the line reaches it
      const p = k >= 0 ? seg(t, SWIPE + k * STEP, SWIPE + k * STEP + 0.2) : 0;
      const sc = 1 + 0.18 * Math.sin(p * Math.PI);
      disc(c, pos[i][0], pos[i][1], lr * sc, l, lit);
    });
    // the fingertip
    if (tip && fade > 0) {
      c.fillStyle = `rgba(255,255,255,${0.25 * fade})`;
      c.beginPath(); c.arc(tip[0], tip[1], 26 * u, 0, TAU); c.fill();
      c.fillStyle = `rgba(255,255,255,${0.85 * fade})`;
      c.beginPath(); c.arc(tip[0], tip[1], 11 * u, 0, TAU); c.fill();
    }
    // the letters fly from the wheel into their squares
    PATH.forEach((li, i) => {
      const t0 = LET_GO + i * 0.1, p = seg(t, t0, t0 + FLY);
      if (p <= 0 || p >= 1) return;
      const e = E.inOut(p);
      const [sx, sy] = pos[li], [tx, ty] = cellAt(TARGET[i][0], TARGET[i][1]);
      const x = lerp(sx, tx, e), y = lerp(sy, ty, e) - Math.sin(e * Math.PI) * 80 * u;
      disc(c, x, y, lerp(lr, cell * 0.42, e), LETTERS[li], 1);
    });
    // the gold bonus star bobbing by the wheel
    const sx = wx + WR * 0.82, sy = wy - WR * 0.82 + Math.sin(t * 2.5) * 6 * u, R = 22 * u;
    c.fillStyle = GOLD;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5 + Math.sin(t * 1.5) * 0.15, rr = i % 2 ? R * 0.45 : R;
      c.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
    }
    c.closePath(); c.fill();
  },
});
