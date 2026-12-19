// Lights Out's boot intro (src/core/intro-kit.ts `sceneIntro`): the arcade switchboard at night in
// the game's pixel look. A 5 x 5 board of amber lamps glows in its cyan panel; the yellow cursor
// hops from lamp to lamp, each press flipping a cross of lamps with a pop, until the last press
// puts every lamp out, the panel flashes and pixel sparks fly; then the logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { bulb } from './theme';

const N = 5;
// the presses: [time, col, row]; the board starts as the sum of their crosses, so the last one clears it
const PRESSES: [number, number, number][] = [[1.25, 1, 1], [1.7, 3, 1], [2.15, 2, 3], [2.6, 2, 2]];
const CLEAR = PRESSES[PRESSES.length - 1][0];
const INK = '#07081a', CYAN = '#3ee6ff', YELLOW = '#ffd23f';
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

const cross = (col: number, row: number): number[] =>
  [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [col + dx, row + dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < N && y < N).map(([x, y]) => y * N + x);

/** The board's lamps at time `t` and, per lamp, when it last flipped. */
function boardAt(t: number): { on: boolean[]; flipped: number[] } {
  const on = new Array<boolean>(N * N).fill(false), flipped = new Array<number>(N * N).fill(-9);
  for (const [, col, row] of PRESSES) for (const i of cross(col, row)) on[i] = !on[i];
  for (const [pt, col, row] of PRESSES) if (t >= pt) for (const i of cross(col, row)) { on[i] = !on[i]; flipped[i] = pt; }
  return { on, flipped };
}

// the lamp tiles, painted once per size (the theme's own lamp painter)
const tiles = new Map<string, HTMLCanvasElement>();
function tile(s: number, lit: boolean): HTMLCanvasElement {
  const key = `${Math.round(s)}|${lit}`;
  let cv = tiles.get(key);
  if (!cv) {
    cv = document.createElement('canvas');
    const pad = Math.ceil(s * 0.45);
    cv.width = cv.height = Math.round(s) + pad * 2;
    bulb(cv.getContext('2d')!, pad, pad, Math.round(s), lit);
    tiles.set(key, cv);
  }
  return cv;
}

/** A stepped (pixel) chamfered rectangle. */
function chamfer(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, k: number): void {
  c.beginPath();
  c.moveTo(x + k, y); c.lineTo(x + w - k, y); c.lineTo(x + w - k, y + k / 2); c.lineTo(x + w - k / 2, y + k / 2);
  c.lineTo(x + w - k / 2, y + k); c.lineTo(x + w, y + k); c.lineTo(x + w, y + h - k); c.lineTo(x + w - k / 2, y + h - k);
  c.lineTo(x + w - k / 2, y + h - k / 2); c.lineTo(x + w - k, y + h - k / 2); c.lineTo(x + w - k, y + h); c.lineTo(x + k, y + h);
  c.lineTo(x + k, y + h - k / 2); c.lineTo(x + k / 2, y + h - k / 2); c.lineTo(x + k / 2, y + h - k); c.lineTo(x, y + h - k);
  c.lineTo(x, y + k); c.lineTo(x + k / 2, y + k); c.lineTo(x + k / 2, y + k / 2); c.lineTo(x + k, y + k / 2); c.closePath();
}

export const LIGHTS_INTRO = sceneIntro({
  background: '#07081a',
  dimColor: '5,6,18',
  scene(c, t, w, h, u) {
    const land = w > h, cx = w / 2;
    const px = Math.max(2, Math.round(4 * u));
    // the night: a deep indigo room with a dim pixel grid and a slow cyan scan
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#07081a'); bg.addColorStop(0.6, '#10123a'); bg.addColorStop(1, '#0a0b24');
    c.fillStyle = bg; c.fillRect(-20, -20, w + 40, h + 40);
    const gs = 24 * u;
    c.fillStyle = 'rgba(62,230,255,0.07)';
    for (let x = (w / 2) % gs; x < w; x += gs) for (let y = 0; y < h; y += gs) c.fillRect(Math.round(x), Math.round(y), px / 2, px / 2);
    const scan = ((t * 0.35) % 1.3) * h;
    c.fillStyle = 'rgba(62,230,255,0.05)'; c.fillRect(0, scan, w, 40 * u);

    // the board
    const side = land ? Math.min(460 * u, h - 230 * u) : Math.min(w - 90 * u, 620 * u);
    const s = side / N, x0 = cx - side / 2, y0 = land ? 60 * u : h * 0.4 - side / 2;
    const { on, flipped } = boardAt(t);
    const done = seg(t, CLEAR + 0.15, CLEAR + 0.5);
    // the lamps' warm glow on the room, fading as they go out
    const litCount = on.filter(Boolean).length;
    if (litCount > 0) {
      const g = c.createRadialGradient(cx, y0 + side / 2, 0, cx, y0 + side / 2, side * 0.95);
      g.addColorStop(0, `rgba(255,176,0,${0.03 * litCount})`); g.addColorStop(1, 'rgba(255,176,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    }
    // the panel: ink, navy, a cyan rim that flashes when the board is cleared
    const m = 22 * u, k = 18 * u;
    c.fillStyle = 'rgba(0,0,0,0.5)'; chamfer(c, x0 - m + px * 2, y0 - m + px * 3, side + 2 * m, side + 2 * m, k); c.fill();
    c.fillStyle = INK; chamfer(c, x0 - m, y0 - m, side + 2 * m, side + 2 * m, k); c.fill();
    c.fillStyle = '#14163a'; chamfer(c, x0 - m + px, y0 - m + px, side + 2 * m - 2 * px, side + 2 * m - 2 * px, k - px); c.fill();
    const flash = done > 0 ? (1 - done) : 0;
    c.lineWidth = px; c.strokeStyle = flash > 0 ? `rgba(255,255,255,${0.4 + 0.6 * flash})` : CYAN;
    chamfer(c, x0 - m + px * 1.5, y0 - m + px * 1.5, side + 2 * m - 3 * px, side + 2 * m - 3 * px, k - px); c.stroke();
    // the marquee of tiny bulbs on the panel's top and bottom edge, chasing
    for (const ey of [y0 - m - px * 0.5, y0 + side + m - px * 0.5]) {
      const n = 12;
      for (let i = 0; i < n; i++) {
        const lit = (i + Math.floor(t * 6)) % 3 === 0 || done > 0;
        c.fillStyle = lit ? YELLOW : '#3a3d6a';
        c.fillRect(Math.round(x0 + (i + 0.5) * side / n - px / 2), Math.round(ey - px / 2), px * 2, px * 2);
      }
    }
    // the moves meter: a pip per press (under the board on a phone, beside it on a wide screen)
    for (let i = 0; i < PRESSES.length; i++) {
      const lit = t >= PRESSES[i][0];
      const pop = seg(t, PRESSES[i][0], PRESSES[i][0] + 0.2);
      const ps = Math.round((land ? 26 : 40) * u * (1 + 0.3 * Math.sin(pop * Math.PI)));
      const gap = (land ? 46 : 70) * u;
      const px0 = land ? x0 + side + m + 50 * u : cx + (i - (PRESSES.length - 1) / 2) * gap;
      const py0 = land ? y0 + side / 2 + (i - (PRESSES.length - 1) / 2) * gap : y0 + side + m + 90 * u;
      c.fillStyle = INK; c.fillRect(Math.round(px0 - ps / 2 - px), Math.round(py0 - ps / 2 - px), ps + 2 * px, ps + 2 * px);
      c.fillStyle = lit ? (done > 0 ? CYAN : YELLOW) : '#23264a';
      c.fillRect(Math.round(px0 - ps / 2), Math.round(py0 - ps / 2), ps, ps);
      c.fillStyle = lit ? '#ffffff' : '#3a3d6a'; c.fillRect(Math.round(px0 - ps / 2 + px), Math.round(py0 - ps / 2 + px), px, px);
    }
    // the lamps: a flipped lamp pops (squash, then back)
    for (let i = 0; i < N * N; i++) {
      const col = i % N, row = Math.floor(i / N);
      const pop = seg(t, flipped[i], flipped[i] + 0.25);
      const sc = pop > 0 && pop < 1 ? 1 + 0.18 * Math.sin(pop * Math.PI) : 1;
      // the cleared board breathes once in a wave of cyan
      const wave = done > 0 ? Math.max(0, 1 - Math.abs(done * 2.2 - (col + row) / (2 * N - 2) * 1.4 - 0.2) * 3) : 0;
      const cv = tile(s, on[i]);
      const dw = cv.width * sc;
      const tx = x0 + col * s + s / 2, ty = y0 + row * s + s / 2;
      c.drawImage(cv, Math.round(tx - dw / 2), Math.round(ty - dw / 2), Math.round(dw), Math.round(dw));
      if (wave > 0) { c.fillStyle = `rgba(62,230,255,${0.45 * wave})`; c.fillRect(Math.round(tx - s * 0.42), Math.round(ty - s * 0.42), Math.round(s * 0.84), Math.round(s * 0.84)); }
      // sparks off a lamp going dark
      if (!on[i] && pop > 0 && pop < 1) {
        const r = introRng(i * 7 + Math.round(flipped[i] * 10));
        for (let q = 0; q < 6; q++) {
          const a = r() * Math.PI * 2, v = (30 + r() * 70) * u * pop;
          c.fillStyle = q % 2 ? YELLOW : '#fff3b0';
          c.fillRect(Math.round(tx + Math.cos(a) * v), Math.round(ty + Math.sin(a) * v), px, px);
        }
      }
    }
    // the cursor: the game's yellow selection frame hopping from lamp to lamp, pressing as it lands
    const cur = (tt: number): [number, number] => {
      let col = 2, row = 2;
      for (let i = 0; i < PRESSES.length; i++) {
        const [pt, pc, pr] = PRESSES[i];
        const from = i === 0 ? [2, 4] : [PRESSES[i - 1][1], PRESSES[i - 1][2]];
        const m2 = E.inOut(seg(tt, pt - 0.3, pt - 0.06));
        if (tt < pt - 0.3) { col = from[0]; row = from[1]; break; }
        col = lerp(from[0], pc, m2); row = lerp(from[1], pr, m2);
      }
      return [col, row];
    };
    const ca = E.out(seg(t, 0.9, 1.1)) * (1 - E.out(seg(t, CLEAR + 0.3, CLEAR + 0.6)));
    if (ca > 0) {
      const [ccol, crow] = cur(t);
      let press = 0;
      for (const [pt] of PRESSES) { const p = seg(t, pt - 0.06, pt + 0.14); if (p > 0 && p < 1) press = Math.sin(p * Math.PI); }
      const inset = s * (0.02 + press * 0.07);
      const fx = x0 + ccol * s + inset, fy = y0 + crow * s + inset, fs = s - inset * 2;
      c.globalAlpha = ca;
      c.lineWidth = px; c.strokeStyle = INK; chamfer(c, fx - px, fy - px, fs + 2 * px, fs + 2 * px, px * 3); c.stroke();
      c.strokeStyle = YELLOW; chamfer(c, fx, fy, fs, fs, px * 3); c.stroke();
      c.globalAlpha = 1;
      // a ring flies out on each press
      for (const [pt, pc, pr] of PRESSES) {
        const p = seg(t, pt, pt + 0.35);
        if (p <= 0 || p >= 1) continue;
        const rr = s * (0.5 + p * 1.1);
        c.strokeStyle = `rgba(255,210,63,${1 - p})`; c.lineWidth = px;
        c.strokeRect(Math.round(x0 + (pc + 0.5) * s - rr), Math.round(y0 + (pr + 0.5) * s - rr), Math.round(rr * 2), Math.round(rr * 2));
      }
    }
    // the payoff: pixel stars burst out of the dark board
    const b = t - (CLEAR + 0.15);
    if (b > 0 && b < 1.6) {
      const r = introRng(91);
      for (let i = 0; i < 34; i++) {
        const a = r() * Math.PI * 2, v = (180 + r() * 340) * u;
        const x = cx + Math.cos(a) * (side * 0.3 + v * b), y = y0 + side / 2 + Math.sin(a) * (side * 0.3 + v * b) + 140 * u * b * b;
        const q = Math.max(px, Math.round(px * 2 * (1 - b / 1.6)));
        c.fillStyle = [YELLOW, CYAN, '#ffffff', '#ffb000'][i % 4];
        c.fillRect(Math.round(x), Math.round(y), q, q);
        if (i % 4 === 2) { c.fillRect(Math.round(x - q), Math.round(y + q / 2 - px / 2), q * 3, px); }
      }
    }
  },
});
