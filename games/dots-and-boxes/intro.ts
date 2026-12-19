// Dots and Boxes' boot intro (src/core/intro-kit.ts `sceneIntro`): the neon board on a midnight
// panel, a game half played with pink two boxes ahead. Cyan and pink draw their lines in turn,
// each with a tap ring; pink gives away the bottom row and cyan sweeps the whole chain, four boxes
// lighting up one after the other with rings, sparkles and a flash along the row. Canvas 2D only.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const TAU = Math.PI * 2;
const CYAN = '62,230,255', PINK = '255,79,163';
const COLS = 4, ROWS = 3;              // boxes
const DRAW = 0.14;                     // how long a line takes to draw

type Side = 'c' | 'p';
interface Edge { k: string; r: number; col: number; h: boolean; side: Side; at: number }

const E0: [string, Side][] = [
  ['H0,1', 'p'], ['H0,2', 'c'], ['H0,3', 'p'], ['V0,0', 'p'], ['V0,3', 'c'], ['V0,4', 'p'], ['H1,3', 'c'],
  ['H1,0', 'p'], ['V1,0', 'c'], ['V1,1', 'p'], ['H2,0', 'p'],
  ['H2,1', 'p'], ['H2,2', 'c'], ['H2,3', 'p'], ['H3,0', 'p'], ['H3,1', 'c'], ['H3,2', 'p'], ['H3,3', 'c'],
];
const MOVES: [number, string, Side][] = [
  [0.95, 'V1,3', 'p'], [1.2, 'H0,0', 'c'], [1.45, 'V0,2', 'p'], [1.7, 'H1,1', 'c'], [1.95, 'V2,4', 'p'],
  [2.2, 'V2,3', 'c'], [2.38, 'V2,2', 'c'], [2.56, 'V2,1', 'c'], [2.74, 'V2,0', 'c'],
];
const CHAIN_END = 2.74 + DRAW;

function edge(k: string, side: Side, at: number): Edge {
  const [r, c] = k.slice(1).split(',').map(Number);
  return { k, r, col: c, h: k[0] === 'H', side, at };
}
const EDGES: Edge[] = [...E0.map(([k, s]) => edge(k, s, -1)), ...MOVES.map(([t, k, s]) => edge(k, s, t))];
const byKey = new Map(EDGES.map((e) => [e.k, e]));

/** Each box's owner and the time it was closed (the end of its last line; -1 from the start). */
const BOXES: { r: number; c: number; side: Side; at: number }[] = [];
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  const sides = [`H${r},${c}`, `H${r + 1},${c}`, `V${r},${c}`, `V${r},${c + 1}`].map((k) => byKey.get(k));
  if (sides.some((s) => !s)) continue;
  const last = sides.reduce((a, b) => (b!.at > a!.at ? b : a))!;
  BOXES.push({ r, c, side: last.side, at: last.at < 0 ? -1 : last.at + DRAW });
}

function sparkle(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string): void {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(x, y - s); c.quadraticCurveTo(x, y, x + s, y); c.quadraticCurveTo(x, y, x, y + s); c.quadraticCurveTo(x, y, x - s, y); c.quadraticCurveTo(x, y, x, y - s);
  c.fill();
}

/** A neon line: a wide soft stroke under a bright core (no blur). */
function neon(c: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, col: string, wd: number): void {
  c.lineCap = 'round';
  c.strokeStyle = `rgba(${col},0.22)`; c.lineWidth = wd * 3.2;
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  c.strokeStyle = `rgba(${col},1)`; c.lineWidth = wd;
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = wd * 0.3;
  c.stroke();
}

/** The backdrop: midnight with a faint dot grid and soft glows, painted once per size. */
let bgCache: { key: string; cv: HTMLCanvasElement } | null = null;
function backdrop(w: number, h: number, u: number): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(h)}`;
  if (bgCache?.key === key) return bgCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0b0c26'); g.addColorStop(1, '#1a1446');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (const [x, y, col] of [[0.15, 0.2, CYAN], [0.85, 0.75, PINK]] as const) {
    const r = c.createRadialGradient(w * x, h * y, 10, w * x, h * y, Math.max(w, h) * 0.45);
    r.addColorStop(0, `rgba(${col},0.14)`); r.addColorStop(1, `rgba(${col},0)`);
    c.fillStyle = r; c.fillRect(0, 0, w, h);
  }
  c.fillStyle = 'rgba(154,164,255,0.16)';
  const step = 48 * u;
  for (let y = step / 2; y < h; y += step) for (let x = step / 2; x < w; x += step) { c.beginPath(); c.arc(x, y, 2 * u, 0, TAU); c.fill(); }
  bgCache = { key, cv };
  return cv;
}

export const DOTS_INTRO = sceneIntro({
  background: '#0b0c26',
  dimColor: '6,6,22',
  scene(c, t, w, h, u) {
    const land = w > h;
    c.drawImage(backdrop(w, h, u), 0, 0, w, h);
    // drifting neon motes
    const r = introRng(3);
    for (let i = 0; i < 18; i++) {
      const x = r() * w, y = ((r() * h - t * (12 + r() * 20) * u) % h + h) % h, col = i % 2 ? CYAN : PINK;
      c.fillStyle = `rgba(${col},${0.25 + 0.25 * Math.sin(t * 2 + i)})`;
      c.beginPath(); c.arc(x, y, (2 + (i % 3)) * u, 0, TAU); c.fill();
    }

    const cell = (land ? 118 : 150) * u;
    const bw = COLS * cell, bh = ROWS * cell;
    const x0 = w / 2 - bw / 2, y0 = (land ? h * 0.46 : h * 0.42) - bh / 2;
    // the board comes up a little as the lockup leaves the middle
    const rise = E.out(seg(t, 0.6, 1.2));
    const by = y0 + (1 - rise) * 30 * u;
    const P = (r: number, cc: number) => ({ x: x0 + cc * cell, y: by + r * cell });

    // the panel
    const pad = 42 * u;
    c.fillStyle = 'rgba(20,22,58,0.92)';
    c.beginPath(); c.roundRect(x0 - pad, by - pad, bw + pad * 2, bh + pad * 2, 26 * u); c.fill();
    c.strokeStyle = `rgba(${CYAN},0.2)`; c.lineWidth = 10 * u; c.stroke();
    c.strokeStyle = `rgba(${CYAN},0.8)`; c.lineWidth = 2.5 * u; c.stroke();

    // empty slots: faint dashes
    c.save();
    c.setLineDash([6 * u, 8 * u]); c.strokeStyle = 'rgba(154,164,255,0.18)'; c.lineWidth = 2 * u;
    for (let rr = 0; rr <= ROWS; rr++) { c.beginPath(); c.moveTo(P(rr, 0).x, P(rr, 0).y); c.lineTo(P(rr, COLS).x, P(rr, COLS).y); c.stroke(); }
    for (let cc = 0; cc <= COLS; cc++) { c.beginPath(); c.moveTo(P(0, cc).x, P(0, cc).y); c.lineTo(P(ROWS, cc).x, P(ROWS, cc).y); c.stroke(); }
    c.restore();

    // claimed boxes: the fill pops in, then the mark (a ring for cyan, a cross for pink)
    for (const b of BOXES) {
      const p = b.at < 0 ? 1 : seg(t, b.at, b.at + 0.3);
      if (p <= 0) continue;
      const col = b.side === 'c' ? CYAN : PINK;
      const cx = P(b.r, b.c).x + cell / 2, cy = P(b.r, b.c).y + cell / 2;
      const s = (cell - 14 * u) * (b.at < 0 ? 1 : E.outBack(p));
      const flash = b.at < 0 ? 0 : 1 - seg(t, b.at, b.at + 0.4);
      c.fillStyle = `rgba(${col},${0.32 + 0.5 * flash})`;
      c.beginPath(); c.roundRect(cx - s / 2, cy - s / 2, s, s, 8 * u); c.fill();
      const m = b.at < 0 ? 1 : E.outBack(seg(t, b.at + 0.08, b.at + 0.36));
      if (m > 0) {
        c.lineCap = 'round'; c.strokeStyle = '#ffffff'; c.lineWidth = 7 * u * Math.min(1, m);
        const d = cell * 0.2 * m;
        c.beginPath();
        if (b.side === 'c') c.arc(cx, cy, d * 1.05, 0, TAU);
        else { c.moveTo(cx - d, cy - d); c.lineTo(cx + d, cy + d); c.moveTo(cx + d, cy - d); c.lineTo(cx - d, cy + d); }
        c.stroke();
      }
      if (b.at >= 0) {
        const q = seg(t, b.at, b.at + 0.55);
        if (q > 0 && q < 1) {
          c.strokeStyle = `rgba(${col},${1 - q})`; c.lineWidth = 4 * u;
          c.beginPath(); c.roundRect(cx - s / 2 - q * 26 * u, cy - s / 2 - q * 26 * u, s + q * 52 * u, s + q * 52 * u, 12 * u); c.stroke();
          for (let k = 0; k < 4; k++) {
            const a = k * TAU / 4 + 0.6 + b.c;
            sparkle(c, cx + Math.cos(a) * cell * 0.7 * E.out(q), cy + Math.sin(a) * cell * 0.7 * E.out(q), 12 * u * (1 - q), '#ffffff');
          }
        }
      }
    }

    // the lines: the starting ones, then each move growing from its first dot
    const lw = 7 * u;
    for (const e of EDGES) {
      const p = e.at < 0 ? 1 : seg(t, e.at, e.at + DRAW);
      if (p <= 0) continue;
      const a = P(e.r, e.col), b = e.h ? P(e.r, e.col + 1) : P(e.r + 1, e.col);
      neon(c, a.x, a.y, a.x + (b.x - a.x) * E.out(p), a.y + (b.y - a.y) * E.out(p), e.side === 'c' ? CYAN : PINK, lw);
      // the tap ring of a fresh move
      if (e.at >= 0) {
        const q = seg(t, e.at - 0.08, e.at + 0.3);
        if (q > 0 && q < 1) {
          const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          c.strokeStyle = `rgba(255,255,255,${0.8 * (1 - q)})`; c.lineWidth = 3 * u;
          c.beginPath(); c.arc(mx, my, (10 + 34 * q) * u, 0, TAU); c.stroke();
        }
      }
    }
    // the dots
    for (let rr = 0; rr <= ROWS; rr++) for (let cc = 0; cc <= COLS; cc++) {
      const p = P(rr, cc);
      c.fillStyle = 'rgba(143,155,255,0.3)';
      c.beginPath(); c.arc(p.x, p.y, 13 * u, 0, TAU); c.fill();
      c.fillStyle = '#f3f2f2';
      c.beginPath(); c.arc(p.x, p.y, 8 * u, 0, TAU); c.fill();
      c.strokeStyle = '#9aa4ff'; c.lineWidth = 2.5 * u; c.stroke();
    }

    // the chain swept: a flash of light runs along the bottom row
    const f = seg(t, CHAIN_END, CHAIN_END + 0.5);
    if (f > 0 && f < 1) {
      const y = P(ROWS - 0.5, 0).y;
      const x = P(0, COLS).x - (bw + 80 * u) * E.inOut(f);
      const g = c.createLinearGradient(x - 120 * u, 0, x + 120 * u, 0);
      g.addColorStop(0, `rgba(${CYAN},0)`); g.addColorStop(0.5, `rgba(220,250,255,${0.7 * (1 - f)})`); g.addColorStop(1, `rgba(${CYAN},0)`);
      c.fillStyle = g; c.fillRect(x - 120 * u, y - cell / 2, 240 * u, cell);
    }
  },
});
