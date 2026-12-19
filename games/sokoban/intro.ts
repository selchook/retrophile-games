// Box Pusher's boot intro (src/core/intro-kit.ts `sceneIntro`): the warehouse seen from above in
// the game's pixel look, red brick walls round a dark floor. The worker in the green cap shoves a
// wooden crate step by step onto its red target (it turns green in a burst of pixels), turns
// round and pushes the second crate down onto the other target; the room is solved and gold
// pixels shower the floor; then the logo lands. Hard pixels on a 2D canvas, nothing loaded.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const INK = '#120c18', GOLD = '#ffd23f';

// the room: walls round it, two crates, two targets, the worker
const ROWS = 7, COLS = 9;
const TARGETS: Array<[number, number]> = [[2, 7], [5, 5]];
type Dir = 'r' | 'l' | 'u' | 'd';
const STEP: Record<Dir, [number, number]> = { r: [0, 1], l: [0, -1], u: [-1, 0], d: [1, 0] };
/** The moves and when each starts; a move takes MOVE seconds. */
const MOVES: Array<[Dir, number]> = [['r', 1.0], ['r', 1.17], ['r', 1.34], ['r', 1.51], ['l', 1.86], ['d', 2.06], ['d', 2.23]];
const MOVE = 0.15;

interface State { worker: [number, number]; face: Dir; crates: Array<[number, number]>; pushing: number; done: number[] }

/** Replays the moves up to time t: where the worker and the crates are (in tiles, mid-move included). */
function stateAt(t: number): State & { solvedAt: number[] } {
  let worker: [number, number] = [2, 2];
  let face: Dir = 'r';
  const crates: Array<[number, number]> = [[2, 3], [3, 5]];
  const solvedAt = [Infinity, Infinity];
  let pushing = -1;
  for (const [d, at] of MOVES) {
    const [dr, dc] = STEP[d];
    const next: [number, number] = [worker[0] + dr, worker[1] + dc];
    const hit = crates.findIndex((k) => k[0] === next[0] && k[1] === next[1]);
    const end = at + MOVE;
    if (hit >= 0) {
      const dest: [number, number] = [next[0] + dr, next[1] + dc];
      if (TARGETS.some((g) => g[0] === dest[0] && g[1] === dest[1])) solvedAt[hit] = end;
    }
    if (t < at) break;
    face = d;
    const p = Math.min(1, (t - at) / MOVE);
    if (hit >= 0) {
      crates[hit] = [next[0] + dr * p, next[1] + dc * p];
      if (p < 1) pushing = hit;
    }
    worker = [lerp(worker[0], next[0], p), lerp(worker[1], next[1], p)];
    if (p < 1) break;
  }
  return { worker, face, crates, pushing, done: [], solvedAt };
}

const cache = new Map<string, HTMLCanvasElement>();
function sprite(key: string, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  let s = cache.get(key);
  if (!s) {
    s = document.createElement('canvas');
    s.width = Math.max(1, Math.ceil(w)); s.height = Math.max(1, Math.ceil(h));
    const c = s.getContext('2d')!;
    c.imageSmoothingEnabled = false;
    paint(c);
    cache.set(key, s);
  }
  return s;
}

const sh = (hex: string, k: number): string => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
};

/** A row of bricks `bh` tall (running bond), as on the theme's border. */
function bricks(c: CanvasRenderingContext2D, x: number, y: number, len: number, bh: number, odd: boolean, col: string): void {
  const bw = bh * 2;
  c.fillStyle = INK; c.fillRect(x, y, len, bh);
  for (let bx = x - (odd ? bw / 2 : 0); bx < x + len; bx += bw) {
    const x0 = Math.max(x, bx + 1), x1 = Math.min(x + len, bx + bw - 1);
    if (x1 <= x0) continue;
    c.fillStyle = col; c.fillRect(x0, y + 1, x1 - x0, bh - 2);
    c.fillStyle = sh(col, 0.3); c.fillRect(x0, y + 1, x1 - x0, 2);
    c.fillStyle = sh(col, -0.35); c.fillRect(x0, y + bh - 3, x1 - x0, 2);
  }
}

/** A pixel crate: ink outline, a lighter frame with nails, planks inside, a diagonal brace. */
function crate(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string): void {
  const b = Math.max(3, Math.round(s * 0.14)), o = Math.max(2, Math.round(b * 0.35));
  c.fillStyle = INK; c.fillRect(x, y, s, s);
  c.fillStyle = sh(col, 0.22); c.fillRect(x + o, y + o, s - 2 * o, s - 2 * o);
  c.fillStyle = sh(col, 0.5); c.fillRect(x + o, y + o, s - 2 * o, o);
  c.fillStyle = sh(col, -0.35); c.fillRect(x + o, y + s - 2 * o, s - 2 * o, o);
  const ix = x + b, iy = y + b, iw = s - 2 * b;
  c.fillStyle = sh(col, -0.45); c.fillRect(ix - o, iy - o, iw + 2 * o, iw + 2 * o);
  c.fillStyle = col; c.fillRect(ix, iy, iw, iw);
  c.fillStyle = sh(col, -0.3);
  for (let k = 1; k < 3; k++) c.fillRect(ix, Math.round(iy + (iw * k) / 3) - 1, iw, 2);
  // the brace, in pixel steps
  const p = Math.max(2, Math.round(iw / 9));
  c.fillStyle = sh(col, 0.3);
  for (let k = 0; k < 8; k++) c.fillRect(Math.round(ix + (k * (iw - p)) / 7), Math.round(iy + iw - p - (k * (iw - p)) / 7), p, p);
  const nl = Math.max(2, Math.round(b * 0.35));
  c.fillStyle = sh(col, -0.6);
  for (const [nx, ny] of [[x + b / 2, y + b / 2], [x + s - b / 2, y + b / 2], [x + b / 2, y + s - b / 2], [x + s - b / 2, y + s - b / 2]]) c.fillRect(Math.round(nx - nl / 2), Math.round(ny - nl / 2), nl, nl);
}

/** The red diamond of a target in pixel steps, centred at (x, y), `s` across. */
function target(c: CanvasRenderingContext2D, x: number, y: number, s: number, glow: number): void {
  const p = Math.max(2, Math.round(s / 8));
  for (let j = -4; j <= 3; j++) {
    const half = 4 - Math.abs(j + 0.5) - 0.5;
    c.fillStyle = j < 0 ? (glow ? '#ff8a8a' : '#e85a62') : (glow ? '#ff5a5a' : '#e0303a');
    c.fillRect(Math.round(x - (half + 0.5) * p), Math.round(y + j * p), Math.round((2 * half + 1) * p), p);
  }
}

/** The worker from above, facing `face`, in a tile of `s`: green cap with its peak, blue shoulders, hands forward when pushing. */
function worker(c: CanvasRenderingContext2D, x: number, y: number, s: number, face: Dir, push: boolean, step: number): void {
  const p = Math.max(2, Math.round(s / 16));
  c.save();
  c.translate(Math.round(x + s / 2), Math.round(y + s / 2));
  c.rotate({ u: 0, r: Math.PI / 2, d: Math.PI, l: -Math.PI / 2 }[face]);
  const R = (i: number, j: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(i * p, j * p, w * p, h * p); };
  // feet peeking out behind, alternating while walking
  R(-4, 3 + (step ? 1 : 0), 3, 3, '#3a2a20'); R(1, 3 + (step ? 0 : 1), 3, 3, '#3a2a20');
  // shoulders: an outline, the blue shirt and its highlight
  R(-7, -2, 14, 7, INK); R(-6, -1, 12, 5, '#3a6ad8'); R(-6, -1, 12, 1, '#6a9af0');
  // arms and hands: forward when pushing, at the sides otherwise
  if (push) { R(-6, -6, 3, 5, '#3a6ad8'); R(3, -6, 3, 5, '#3a6ad8'); R(-6, -8, 3, 2, '#f0c49a'); R(3, -8, 3, 2, '#f0c49a'); }
  else { R(-8, -1, 2, 4, '#f0c49a'); R(6, -1, 2, 4, '#f0c49a'); }
  // the head under the cap: ink, green cap, its peak toward the facing side
  R(-4, -5, 8, 8, INK); R(-3, -4, 6, 6, '#2f9e4f'); R(-2, -4, 3, 2, '#5fd07f');
  R(-3, -7, 6, 3, INK); R(-2, -6, 4, 2, '#1f7a3a');
  c.restore();
}

export const SOKOBAN_INTRO = sceneIntro({
  background: '#120c18',
  dimColor: '10,6,16',
  scene(c, t, w, h, u, kit) {
    const dpr = kit.dpr;
    const portrait = h > w;
    const s = Math.floor(portrait ? Math.min(76 * u, (w - 50 * u) / COLS) : Math.min(70 * u, (h * 0.66) / ROWS));
    const rw = s * COLS, rh = s * ROWS;
    const x0 = Math.round(w / 2 - rw / 2), y0 = Math.round((portrait ? h * 0.42 : h * 0.42) - rh / 2);
    // the warehouse round the room (dim bricks) and the room itself: walls and floor, painted once per size
    c.drawImage(sprite(`bg|${Math.round(w)}|${Math.round(h)}|${dpr}`, w * dpr, h * dpr, (g) => {
      g.scale(dpr, dpr);
      const bh = Math.round(s / 3);
      for (let y = 0, k = 0; y < h; y += bh, k++) bricks(g, 0, y, w, bh, k % 2 === 1, '#4a2430');
      // stacks of spare crates round the room (clear of it and of the foot of the screen)
      const cr = introRng(17);
      for (let i = 0; i < 40; i++) {
        const cs = s - 6;
        const x = Math.round(x0 % s) + Math.floor(cr() * (w / s)) * s + 3 - s, y = Math.round(y0 % s) + Math.floor(cr() * ((h - 200 * u) / s)) * s + 3 - s;
        if (x + cs > x0 - s * 0.4 && x < x0 + rw + s * 0.4 && y + cs > y0 - s * 0.4 && y < y0 + rh + s * 0.4) continue;
        crate(g, x, y, cs, cr() < 0.2 ? '#2f9e4f' : '#b8692e');
      }
      const v = g.createRadialGradient(w / 2, h * 0.42, Math.min(w, h) * 0.2, w / 2, h * 0.42, Math.max(w, h) * 0.75);
      v.addColorStop(0, 'rgba(18,12,24,0.35)'); v.addColorStop(1, 'rgba(18,12,24,0.85)');
      g.fillStyle = v; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x0 + 8, y0 + 12, rw, rh);
      for (let r = 0; r < ROWS; r++) for (let col = 0; col < COLS; col++) {
        const x = x0 + col * s, y = y0 + r * s;
        const wall = r === 0 || col === 0 || r === ROWS - 1 || col === COLS - 1;
        if (wall) {
          for (let k = 0; k < 3; k++) bricks(g, x, y + Math.round((k * s) / 3), s, Math.round(s / 3), (k + col) % 2 === 1, '#c8452f');
          if (r === ROWS - 1 || (col > 0 && col < COLS - 1 && r === 0)) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, y + s - 4, s, 4); }
        } else {
          g.fillStyle = INK; g.fillRect(x, y, s, s);
          g.fillStyle = (r + col) % 2 ? '#2e2440' : '#2a2038'; g.fillRect(x + 1, y + 1, s - 2, s - 2);
          g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(x + 1, y + 1, s - 2, 2);
        }
      }
      // the shadow the walls throw on the floor
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x0 + s, y0 + s, rw - 2 * s, Math.round(s * 0.18)); g.fillRect(x0 + s, y0 + s, Math.round(s * 0.18), rh - 2 * s);
    }), 0, 0, w, h);

    const st = stateAt(t);
    const solved = st.solvedAt.filter((a) => t >= a).length;
    const allAt = Math.max(...st.solvedAt);
    // the targets, glowing once taken
    TARGETS.forEach(([r, col], i) => target(c, x0 + col * s + s / 2, y0 + r * s + s / 2, s * 0.62, t >= st.solvedAt[i] ? 1 : 0));
    // dust puffs behind a pushed crate
    if (st.pushing >= 0) {
      const [r, col] = st.crates[st.pushing];
      const [dr, dc] = STEP[st.face];
      const r0 = introRng(Math.floor(t * 20));
      c.fillStyle = 'rgba(200,180,200,0.5)';
      for (let k = 0; k < 4; k++) {
        const q = Math.max(2, Math.round(s / 12));
        c.fillRect(Math.round(x0 + (col + 0.5 - dc * 0.6) * s + (r0() - 0.5) * s * 0.8), Math.round(y0 + (r + 0.5 - dr * 0.6) * s + (r0() - 0.5) * s * 0.8), q, q);
      }
    }
    // the crates: wood, green on a target with a pop
    st.crates.forEach(([r, col], i) => {
      const on = t >= st.solvedAt[i];
      const pop = on ? 1 - seg(t, st.solvedAt[i], st.solvedAt[i] + 0.2) : 0;
      const g = Math.round(pop * s * 0.08);
      crate(c, Math.round(x0 + col * s) - g + 2, Math.round(y0 + r * s) - g + 2, s - 4 + g * 2, on ? '#2f9e4f' : '#b8692e');
    });
    // the worker
    const [wr, wc] = st.worker;
    const moving = MOVES.some(([, at]) => t >= at && t < at + MOVE);
    const hop = t > allAt + 0.1 ? Math.round(Math.abs(Math.sin((t - allAt) * 10)) * s * 0.18 * (1 - seg(t, allAt + 0.6, allAt + 1.4))) : 0;
    worker(c, x0 + wc * s, y0 + wr * s - hop, s, t > allAt + 0.1 ? 'd' : st.face, st.pushing >= 0 || (moving && st.face === 'r'), moving ? Math.floor(t * 14) % 2 : 0);

    // the burst of pixels as a crate lands on its target
    st.solvedAt.forEach((at, i) => {
      const a = t - at;
      if (a < 0 || a > 0.7) return;
      const [r, col] = TARGETS[i];
      const cx2 = x0 + col * s + s / 2, cy2 = y0 + r * s + s / 2;
      const ring = Math.round(lerp(s * 0.5, s * 1.4, E.out(a / 0.7)));
      const q = Math.max(2, Math.round(s / 10));
      c.fillStyle = `rgba(255,210,63,${1 - a / 0.7})`;
      c.fillRect(cx2 - ring, cy2 - ring, ring * 2, q); c.fillRect(cx2 - ring, cy2 + ring - q, ring * 2, q);
      c.fillRect(cx2 - ring, cy2 - ring, q, ring * 2); c.fillRect(cx2 + ring - q, cy2 - ring, q, ring * 2);
      const r0 = introRng(50 + i);
      for (let k = 0; k < 10; k++) {
        const ang = r0() * Math.PI * 2, v = (80 + r0() * 160) * u;
        c.fillStyle = k % 2 ? '#5fd07f' : '#ffffff';
        c.fillRect(Math.round(cx2 + Math.cos(ang) * v * a), Math.round(cy2 + Math.sin(ang) * v * a), q, q);
      }
    });
    // the room solved: gold pixels raining over it, the walls flashing gold for a moment
    if (solved === TARGETS.length) {
      const a = t - allAt;
      const fl = 1 - seg(t, allAt, allAt + 0.4);
      if (fl > 0) {
        const q = Math.max(3, Math.round(s / 8));
        c.fillStyle = `rgba(255,210,63,${0.8 * fl})`;
        c.fillRect(x0 - q, y0 - q, rw + 2 * q, q); c.fillRect(x0 - q, y0 + rh, rw + 2 * q, q);
        c.fillRect(x0 - q, y0, q, rh); c.fillRect(x0 + rw, y0, q, rh);
      }
      const r0 = introRng(7);
      for (let k = 0; k < 40; k++) {
        const px = x0 + r0() * rw, delay = r0() * 0.6, sp = (120 + r0() * 160) * u;
        const b = a - delay;
        if (b < 0) continue;
        const py = y0 - s + b * sp;
        if (py > y0 + rh) continue;
        const q = Math.max(2, Math.round(s / (k % 3 ? 12 : 8)));
        c.fillStyle = k % 3 ? GOLD : '#ffffff';
        c.fillRect(Math.round(px), Math.round(py), q, q);
      }
    }
  },
});
