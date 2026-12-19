// Pipe Flow's boot intro (src/core/intro-kit.ts `sceneIntro`): the plumber's workshop wall and a
// grid of grey pipes between the water tank and the drain. A tap turns the one crooked elbow into
// line, the route from the tank lights up green, the red valve wheel spins open and the water runs
// through every bend down into the drain with a splash; then the Pipe Flow logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const TAU = Math.PI * 2;
const COLS = 5;
const SRC_COL = 1, DRN_COL = 3;
const TAP = 1.28, TURN = 0.28, LIGHT = 1.62, VALVE = 1.9, FLOW = 2.05;
type Kind = 'straight' | 'elbow' | 'tee';
/** A pipe: its kind and quarter turns (clockwise); canonical openings are straight N-S, elbow N-E, tee N-E-S. */
interface Pipe { kind: Kind; rot: number }
interface Step { r: number; c: number; pipe: Pipe; first: boolean }
/** The crooked elbow's place in the route: turned once by the tap. */
const CROOKED = 2;
interface Board { rows: number; route: Step[]; others: Map<string, Pipe>; step: number }
const boards = new Map<number, Board>();
/**
 * The board of `rows` rows (4 on a wide screen, 6 on a phone): the route in the water's order (each
 * cell, its pipe, and whether the water comes in by the canonical first opening) and a jumble of
 * grey pipes in the other cells.
 */
function board(rows: number): Board {
  let b = boards.get(rows);
  if (b) return b;
  const route: Step[] = [
    { r: 0, c: 1, pipe: { kind: 'straight', rot: 0 }, first: true },
    { r: 1, c: 1, pipe: { kind: 'elbow', rot: 0 }, first: true },
    { r: 1, c: 2, pipe: { kind: 'elbow', rot: 2 }, first: false },
  ];
  for (let r = 2; r < rows - 1; r++) route.push({ r, c: 2, pipe: { kind: 'straight', rot: 0 }, first: true });
  route.push({ r: rows - 1, c: 2, pipe: { kind: 'elbow', rot: 0 }, first: true });
  route.push({ r: rows - 1, c: 3, pipe: { kind: 'elbow', rot: 2 }, first: false });
  const r = introRng(29), others = new Map<string, Pipe>();
  const kinds: Kind[] = ['straight', 'elbow', 'tee', 'elbow'];
  for (let i = 0; i < rows; i++) for (let k = 0; k < COLS; k++) {
    if (route.some((p) => p.r === i && p.c === k)) continue;
    others.set(`${i},${k}`, { kind: kinds[Math.floor(r() * kinds.length)], rot: Math.floor(r() * 4) });
  }
  b = { rows, route, others, step: 0.84 / route.length };
  boards.set(rows, b);
  return b;
}

/** One pipe in canonical position round (0, 0), cell `s`: a dark rim, the body in its colour, a highlight, flanges. */
function pipe(c: CanvasRenderingContext2D, kind: Kind, s: number, body: string, light: string): void {
  const h = s / 2;
  const trace = () => {
    c.beginPath();
    if (kind === 'elbow') c.arc(h, -h, h, Math.PI, Math.PI / 2, true);
    else { c.moveTo(0, -h); c.lineTo(0, h); }
    if (kind === 'tee') { c.moveTo(0, 0); c.lineTo(h, 0); }
  };
  c.lineCap = 'butt';
  c.strokeStyle = 'rgba(8,14,20,0.9)'; c.lineWidth = s * 0.42; trace(); c.stroke();
  c.strokeStyle = body; c.lineWidth = s * 0.32; trace(); c.stroke();
  c.strokeStyle = light; c.lineWidth = s * 0.08;
  c.save(); c.translate(-s * 0.06, -s * 0.03); trace(); c.stroke(); c.restore();
  // the flanges at the openings
  const flange = (x: number, y: number, vert: boolean) => {
    c.fillStyle = 'rgba(8,14,20,0.9)';
    if (vert) c.fillRect(x - s * 0.25, y - s * 0.05, s * 0.5, s * 0.1); else c.fillRect(x - s * 0.05, y - s * 0.25, s * 0.1, s * 0.5);
    c.fillStyle = body;
    if (vert) c.fillRect(x - s * 0.22, y - s * 0.035, s * 0.44, s * 0.07); else c.fillRect(x - s * 0.035, y - s * 0.22, s * 0.07, s * 0.44);
  };
  flange(0, -h + s * 0.05, true);
  if (kind !== 'elbow') flange(0, h - s * 0.05, true);
  if (kind !== 'straight') flange(h - s * 0.05, 0, false);
}

/** The water inside a route pipe, `f` of the way along from where it comes in. */
function water(c: CanvasRenderingContext2D, kind: Kind, s: number, first: boolean, f: number, t: number): void {
  if (f <= 0) return;
  const h = s / 2;
  const trace = () => {
    c.beginPath();
    if (kind === 'elbow') {
      if (first) c.arc(h, -h, h, Math.PI, Math.PI - f * Math.PI / 2, true);
      else c.arc(h, -h, h, Math.PI / 2, Math.PI / 2 + f * Math.PI / 2, false);
    } else if (first) { c.moveTo(0, -h); c.lineTo(0, -h + 2 * h * f); } else { c.moveTo(0, h); c.lineTo(0, h - 2 * h * f); }
  };
  c.lineCap = 'butt';
  c.strokeStyle = '#1f6fd1'; c.lineWidth = s * 0.24; trace(); c.stroke();
  c.strokeStyle = '#3ee6ff'; c.lineWidth = s * 0.15; trace(); c.stroke();
  // the current: bright dashes running along
  c.setLineDash([s * 0.12, s * 0.22]); c.lineDashOffset = -t * s * 1.6;
  c.strokeStyle = 'rgba(255,255,255,0.65)'; c.lineWidth = s * 0.05; trace(); c.stroke();
  c.setLineDash([]);
}

function valveWheel(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number): void {
  c.save();
  c.translate(x, y); c.rotate(a);
  c.lineCap = 'round';
  c.strokeStyle = '#7a1e14'; c.lineWidth = r * 0.34; c.beginPath(); c.arc(0, r * 0.06, r * 0.8, 0, TAU); c.stroke();
  c.strokeStyle = '#d8402e'; c.lineWidth = r * 0.26; c.beginPath(); c.arc(0, 0, r * 0.8, 0, TAU); c.stroke();
  c.lineWidth = r * 0.16;
  for (let k = 0; k < 4; k++) {
    const b = Math.PI / 4 + (k * Math.PI) / 2;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(b) * r * 0.8, Math.sin(b) * r * 0.8); c.stroke();
  }
  c.fillStyle = '#c9d3de'; c.beginPath(); c.arc(0, 0, r * 0.22, 0, TAU); c.fill();
  c.restore();
}

let wallCache: { key: string; cv: HTMLCanvasElement } | null = null;
/** The workshop wall: dark tiles, two big pipes behind, a vignette (cached per size). */
function wall(w: number, h: number, u: number): HTMLCanvasElement {
  const key = `${w}x${h}`;
  if (wallCache?.key === key) return wallCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w); cv.height = Math.ceil(h);
  const c = cv.getContext('2d')!;
  const bg = c.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#1d2b3a'); bg.addColorStop(1, '#101820');
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  const T = 64 * u;
  for (let y = 0; y < h; y += T) for (let x = 0; x < w; x += T) {
    c.fillStyle = (Math.round(x / T) + Math.round(y / T)) % 2 ? 'rgba(255,255,255,0.025)' : 'rgba(255,255,255,0.045)';
    c.fillRect(x + 2, y + 2, T - 4, T - 4);
  }
  for (const [y, th] of [[h * 0.12, 34], [h * 0.9, 26]]) {
    const g = c.createLinearGradient(0, y - th * u / 2, 0, y + th * u / 2);
    g.addColorStop(0, 'rgba(90,120,150,0.22)'); g.addColorStop(0.4, 'rgba(150,180,210,0.26)'); g.addColorStop(1, 'rgba(30,45,60,0.3)');
    c.fillStyle = g; c.fillRect(0, y - th * u / 2, w, th * u);
    for (let x = 60 * u; x < w; x += 220 * u) { c.fillStyle = 'rgba(120,150,180,0.25)'; c.fillRect(x - 7 * u, y - th * u / 2 - 6 * u, 14 * u, th * u + 12 * u); }
  }
  const R = Math.max(w, h);
  const vg = c.createRadialGradient(w / 2, h / 2, R * 0.25, w / 2, h / 2, R * 0.8);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)');
  c.fillStyle = vg; c.fillRect(0, 0, w, h);
  wallCache = { key, cv };
  return cv;
}

export const PIPE_INTRO = sceneIntro({
  background: '#101820',
  dimColor: '8,12,18',
  scene(c, t, w, h, u) {
    const land = w > h;
    c.drawImage(wall(w, h, u), 0, 0, w, h);
    const { rows: ROWS, route: ROUTE, others: OTHERS, step: STEP } = board(land ? 4 : 6);
    const s = land ? Math.min(92 * u, (h * 0.6) / ROWS) : Math.min(124 * u, (w * 0.86) / COLS);
    const x0 = w / 2 - (COLS * s) / 2, y0 = (land ? h * 0.45 : h * 0.44) - (ROWS * s) / 2;
    const cell = (r: number, k: number): [number, number] => [x0 + k * s + s / 2, y0 + r * s + s / 2];

    // the drain's splash shakes the board a touch
    const done = FLOW + ROUTE.length * STEP;
    const j = 1 - seg(t, done, done + 0.25), sh = j > 0 && j < 1 ? j * 4 * u : 0;
    c.save();
    c.translate(Math.sin(t * 90) * sh, Math.cos(t * 70) * sh);

    // the panel and its checkered cells
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.strokeStyle = '#3a5a78'; c.lineWidth = 5 * u;
    c.beginPath(); c.roundRect(x0 - 12 * u, y0 - 12 * u, COLS * s + 24 * u, ROWS * s + 24 * u, 14 * u); c.fill(); c.stroke();
    for (let i = 0; i < ROWS; i++) for (let k = 0; k < COLS; k++) {
      c.fillStyle = (i + k) % 2 ? '#22303f' : '#1c2834';
      c.fillRect(x0 + k * s + 2, y0 + i * s + 2, s - 4, s - 4);
    }

    // the tank over the source column, its stub and valve; the drain grate under the drain column
    const [sx] = cell(0, SRC_COL), [dx] = cell(0, DRN_COL), yb = y0 + ROWS * s;
    const pw = s * 0.32;
    const flowIn = seg(t, VALVE + 0.1, FLOW);
    c.fillStyle = 'rgba(8,14,20,0.9)'; c.fillRect(sx - pw * 0.66, y0 - s * 0.34, pw * 1.32, s * 0.34);
    c.fillStyle = t > LIGHT ? '#3fae4a' : '#8a9aa8'; c.fillRect(sx - pw / 2, y0 - s * 0.34, pw, s * 0.34);
    if (flowIn > 0) { c.fillStyle = '#3ee6ff'; c.fillRect(sx - pw * 0.23, y0 - s * 0.34, pw * 0.46, s * 0.34 * flowIn); }
    c.fillStyle = 'rgba(0,0,0,0.6)'; c.beginPath(); c.roundRect(sx - s * 0.55, y0 - s * 0.95, s * 1.1, s * 0.62, 10 * u); c.fill();
    c.fillStyle = '#1f6fd1'; c.beginPath(); c.roundRect(sx - s * 0.5, y0 - s * 0.92, s, s * 0.56, 8 * u); c.fill();
    const lvl = 0.14 + 0.03 * Math.sin(t * 3);
    c.fillStyle = '#3ee6ff'; c.beginPath(); c.roundRect(sx - s * 0.44, y0 - s * 0.88, s * 0.88, s * lvl, 6 * u); c.fill();
    const spin = E.inOut(seg(t, VALVE, VALVE + 0.45)) * Math.PI * 2;
    valveWheel(c, sx + s * 0.32, y0 - s * 0.98, s * 0.2, spin);
    c.fillStyle = 'rgba(255,255,255,0.8)';
    c.beginPath(); c.arc(sx - s * 0.18, y0 - s * 0.66 + Math.sin(t * 4) * 4 * u, s * 0.07, 0, TAU); c.fill();
    const drained = t > done;
    c.fillStyle = 'rgba(8,14,20,0.9)'; c.fillRect(dx - pw * 0.66, yb, pw * 1.32, s * 0.3);
    c.fillStyle = t > LIGHT ? '#3fae4a' : '#8a9aa8'; c.fillRect(dx - pw / 2, yb, pw, s * 0.3);
    if (drained) { c.fillStyle = '#3ee6ff'; c.fillRect(dx - pw * 0.23, yb, pw * 0.46, s * 0.3 * seg(t, done, done + 0.1)); }
    c.fillStyle = 'rgba(0,0,0,0.6)'; c.beginPath(); c.roundRect(dx - s * 0.5, yb + s * 0.28, s, s * 0.5, 10 * u); c.fill();
    c.fillStyle = '#5d6b78'; c.beginPath(); c.roundRect(dx - s * 0.46, yb + s * 0.3, s * 0.92, s * 0.44, 8 * u); c.fill();
    c.fillStyle = '#1a222b';
    for (let k = 0; k < 4; k++) c.fillRect(dx - s * 0.36 + k * s * 0.2, yb + s * 0.36, s * 0.1, s * 0.32);

    // the grey jumble
    for (const [key, p] of OTHERS) {
      const [i, k] = key.split(',').map(Number), [x, y] = cell(i, k);
      c.save(); c.translate(x, y); c.rotate((p.rot * Math.PI) / 2);
      pipe(c, p.kind, s, '#6e7e8c', 'rgba(255,255,255,0.22)');
      c.restore();
    }
    // the route: grey, turning green in a wave from the tank once it is joined, then filling
    ROUTE.forEach((step, i) => {
      const [x, y] = cell(step.r, step.c);
      let rot = step.pipe.rot, pop = 0;
      if (i === CROOKED) {
        const p = seg(t, TAP, TAP + TURN);
        rot = step.pipe.rot - 1 + E.outBack(p);
        pop = Math.sin(p * Math.PI) * 0.1;
      }
      const lit = seg(t, LIGHT + i * 0.05, LIGHT + i * 0.05 + 0.08);
      const glow = Math.sin(seg(t, LIGHT + i * 0.05, LIGHT + i * 0.05 + 0.35) * Math.PI);
      c.save(); c.translate(x, y); c.scale(1 + pop + glow * 0.05, 1 + pop + glow * 0.05); c.rotate((rot * Math.PI) / 2);
      if (glow > 0) { c.fillStyle = `rgba(120,255,140,${0.22 * glow})`; c.fillRect(-s / 2, -s / 2, s, s); }
      pipe(c, step.pipe.kind, s, lit > 0.5 ? '#3fae4a' : '#8a9aa8', lit > 0.5 ? 'rgba(220,255,220,0.45)' : 'rgba(255,255,255,0.28)');
      water(c, step.pipe.kind, s, step.first, seg(t, FLOW + i * STEP, FLOW + (i + 1) * STEP), t);
      c.restore();
    });
    c.restore();

    // the tap: a fingertip pressing the crooked elbow and a ripple
    const cr = ROUTE[CROOKED], [tx, ty] = cell(cr.r, cr.c);
    const fin = seg(t, TAP - 0.3, TAP) * (1 - seg(t, TAP + 0.2, TAP + 0.45));
    if (fin > 0) {
      const press = 1 - 0.15 * Math.sin(seg(t, TAP - 0.06, TAP + 0.1) * Math.PI);
      c.fillStyle = `rgba(255,255,255,${0.25 * fin})`; c.beginPath(); c.arc(tx + 10 * u, ty + 12 * u, 30 * u * press, 0, TAU); c.fill();
      c.fillStyle = `rgba(255,255,255,${0.85 * fin})`; c.beginPath(); c.arc(tx + 10 * u, ty + 12 * u, 12 * u * press, 0, TAU); c.fill();
    }
    const rp = seg(t, TAP, TAP + 0.45);
    if (rp > 0 && rp < 1) {
      c.strokeStyle = `rgba(255,194,63,${1 - rp})`; c.lineWidth = 4 * u;
      c.beginPath(); c.arc(tx, ty, s * (0.4 + rp * 0.5), 0, TAU); c.stroke();
    }
    // the splash out of the drain
    const sp = seg(t, done, done + 1.0);
    if (sp > 0 && sp < 1) {
      const r = introRng(61), gy = yb + s * 0.4;
      for (let i = 0; i < 22; i++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 2.2, v = (160 + r() * 260) * u;
        const x = dx + Math.cos(a) * v * sp, y = gy + Math.sin(a) * v * sp + 520 * u * sp * sp;
        c.fillStyle = i % 3 ? `rgba(62,230,255,${1 - sp})` : `rgba(255,255,255,${1 - sp})`;
        c.beginPath(); c.arc(x, y, (4 + r() * 6) * u * (1 - sp * 0.5), 0, TAU); c.fill();
      }
      c.strokeStyle = `rgba(62,230,255,${1 - sp})`; c.lineWidth = 3 * u;
      c.beginPath(); c.ellipse(dx, gy, s * (0.3 + sp * 0.8), s * (0.1 + sp * 0.2), 0, 0, TAU); c.stroke();
    }
  },
});
