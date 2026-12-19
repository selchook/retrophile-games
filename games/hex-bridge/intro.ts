// Hex's boot intro (src/core/intro-kit.ts `sceneIntro`): the night board of glass hexes, lying
// down on a wide screen and standing upright on a phone, red edges at the top and bottom. Red and
// blue glass stones clink down in turn; the last red stone hangs, glowing, then drops into the gap,
// and a gold light runs along the finished red bridge from edge to edge as both red edges flare.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { paintStone, hexCorners, RED_COL, BLUE_COL } from './board';

const N = 7, SQ3 = Math.sqrt(3);
const RED = 1, BLUE = 2;
// a = the red direction (edge to edge), b = across; a step along a keeps b or lowers it by one
const CHAIN: [number, number][] = [[0, 4], [1, 4], [2, 3], [3, 3], [4, 2], [5, 2], [6, 1]];
// the moves in order: [a, b, side]; four stand at the start, the last red one closes the bridge
const MOVES: [number, number, number][] = [
  [1, 4, RED], [3, 2, BLUE], [4, 2, RED], [4, 3, BLUE],
  [5, 2, RED], [2, 4, BLUE], [2, 3, RED], [5, 3, BLUE], [0, 4, RED], [1, 2, BLUE], [6, 1, RED], [3, 4, BLUE],
  [3, 3, RED],
];
const PRESET = 4, FIRST = 0.95, STEP = 0.14;
const FINAL = 2.55;               // the closing stone lands
const HOVER = 0.32;               // it hangs over its cell first
const placeAt = (k: number) => (k < PRESET ? -1 : k === MOVES.length - 1 ? FINAL : FIRST + (k - PRESET) * STEP);

const css = (c: number, a: number) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

interface Geo { r: number; ox: number; oy: number; ea: [number, number]; eb: [number, number]; rot: number }

function geo(w: number, h: number, u: number): Geo {
  const land = w > h;
  if (land) {
    const r = Math.min(46 * u, (w * 0.8) / 17.6, (h - 200 * u) / 11);
    const ea: [number, number] = [SQ3 * r / 2, 1.5 * r], eb: [number, number] = [SQ3 * r, 0];
    const cx = w / 2, cy = (h - 150 * u) / 2 + 10 * u;
    return { r, ea, eb, rot: -Math.PI / 6, ox: cx - 3 * (ea[0] + eb[0]), oy: cy - 3 * (ea[1] + eb[1]) };
  }
  const r = Math.min(58 * u, (w * 0.88) / 11, (h - 420 * u) / 17.6);
  const ea: [number, number] = [0, SQ3 * r], eb: [number, number] = [-1.5 * r, SQ3 * r / 2];
  const cx = w / 2, cy = h * 0.44;
  return { r, ea, eb, rot: Math.PI / 3, ox: cx - 3 * (ea[0] + eb[0]), oy: cy - 3 * (ea[1] + eb[1]) };
}

const at = (G: Geo, a: number, b: number): [number, number] => [G.ox + a * G.ea[0] + b * G.eb[0], G.oy + a * G.ea[1] + b * G.eb[1]];

function hexPath(c: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number): void {
  const p = hexCorners(x, y, r, rot);
  c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (let k = 1; k < 6; k++) c.lineTo(p[k][0], p[k][1]); c.closePath();
}

// the room and the empty board, painted once per size
const boards = new Map<string, HTMLCanvasElement>();
function board(w: number, h: number, u: number, k: number, G: Geo): HTMLCanvasElement {
  const key = `${w}x${h}|${k}`;
  const hit = boards.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
  const c = cv.getContext('2d')!;
  c.scale(k, k);
  const bg = c.createRadialGradient(w / 2, h * 0.42, 20 * u, w / 2, h * 0.42, Math.max(w, h) * 0.8);
  bg.addColorStop(0, '#1d2a55'); bg.addColorStop(0.55, '#111a38'); bg.addColorStop(1, '#090d20');
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  // a faint honeycomb on the walls
  const hr = 34 * u;
  c.strokeStyle = 'rgba(120,140,220,0.07)'; c.lineWidth = 1.5;
  for (let x = -hr, n = 0; x < w + hr * 2; x += 1.5 * hr, n++) {
    for (let y = (n % 2) * SQ3 * hr / 2 - hr; y < h + hr * 2; y += SQ3 * hr) { hexPath(c, x, y, hr * 0.92, 0); c.stroke(); }
  }
  // the coloured edges: red along a = 0 and a = N - 1, blue along b = 0 and b = N - 1
  const edge = (a0: number, b0: number, a1: number, b1: number, col: number) => {
    const [x0, y0] = at(G, a0, b0), [x1, y1] = at(G, a1, b1);
    c.save(); c.lineCap = 'round';
    c.shadowColor = css(col, 0.9); c.shadowBlur = 14 * u;
    c.strokeStyle = css(col, 1); c.lineWidth = 9 * u;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    c.restore();
  };
  const o = 0.68, e = 0.35;
  edge(-o, -e, -o, N - 1 + e, RED_COL); edge(N - 1 + o, -e, N - 1 + o, N - 1 + e, RED_COL);
  edge(-e, -o, N - 1 + e, -o, BLUE_COL); edge(-e, N - 1 + o, N - 1 + e, N - 1 + o, BLUE_COL);
  // the glass cells
  for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
    const [x, y] = at(G, a, b);
    const g = c.createLinearGradient(x, y - G.r, x, y + G.r);
    g.addColorStop(0, '#3e4f80'); g.addColorStop(1, '#222d52');
    c.fillStyle = g; hexPath(c, x, y, G.r - 1.5 * u, G.rot); c.fill();
    c.lineWidth = 2 * u; c.strokeStyle = 'rgba(150,168,230,0.85)'; c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.07)'; hexPath(c, x - G.r * 0.1, y - G.r * 0.15, G.r * 0.55, G.rot); c.fill();
  }
  boards.set(key, cv);
  return cv;
}

export const HEX_BRIDGE_INTRO = sceneIntro({
  background: '#090d20',
  dimColor: '6,8,22',
  scene(c, t, w, h, u, kit) {
    const G = geo(w, h, u);
    // the board settles a little as the dark lifts
    const jolt = t > FINAL ? Math.max(0, 1 - (t - FINAL) / 0.3) : 0;
    const jy = jolt > 0 ? Math.sin(t * 80) * 5 * u * jolt : 0;
    c.save();
    c.translate(0, jy);
    c.drawImage(board(w, h, u, kit.dpr, G), 0, 0, w, h);
    const sr = G.r * 0.72;
    // the stones
    MOVES.forEach(([a, b, side], n) => {
      const t0 = placeAt(n);
      const [x, y] = at(G, a, b);
      if (n === MOVES.length - 1) {
        // the closing stone: it appears over its cell, glowing, then drops
        const show = seg(t, FINAL - HOVER - 0.2, FINAL - HOVER);
        if (show <= 0) return;
        const fall = seg(t, FINAL - 0.12, FINAL);
        const lift = (1 - fall * fall) * 60 * u * E.out(show);
        if (t < FINAL) {
          const gl = c.createRadialGradient(x, y - lift, sr * 0.5, x, y - lift, sr * 2.4);
          gl.addColorStop(0, css(0xffd23f, 0.55 * show)); gl.addColorStop(1, css(0xffd23f, 0));
          c.fillStyle = gl; c.beginPath(); c.arc(x, y - lift, sr * 2.4, 0, Math.PI * 2); c.fill();
          c.strokeStyle = css(0xffd23f, 0.6 + 0.4 * Math.sin(t * 20)); c.lineWidth = 3 * u;
          hexPath(c, x, y, G.r - 4 * u, G.rot); c.stroke();
        }
        c.save(); c.globalAlpha = show;
        paintStone(c, x, y - lift, sr * (t < FINAL ? 1.12 : 1), side);
        c.restore();
        return;
      }
      if (t0 > 0 && t < t0 - 0.12) return;
      const p = t0 < 0 ? 1 : seg(t, t0 - 0.12, t0);
      const drop = (1 - p * p) * 40 * u;
      const bump = t0 > 0 ? seg(t, t0, t0 + 0.16) : 1;
      const s = bump < 1 ? 1 + Math.sin(bump * Math.PI) * 0.12 : 1;
      c.save(); c.globalAlpha = Math.min(1, p * 2);
      paintStone(c, x, y - drop, sr * s, side);
      c.restore();
      // a small ring as it clinks down
      if (t0 > 0 && bump > 0 && bump < 1) {
        c.strokeStyle = css(side === RED ? RED_COL : BLUE_COL, 0.8 * (1 - bump)); c.lineWidth = 3 * u;
        c.beginPath(); c.arc(x, y, sr * (1 + bump * 0.8), 0, Math.PI * 2); c.stroke();
      }
    });
    // the bridge's gold light, traced edge to edge once it is whole
    const trace = E.inOut(seg(t, FINAL + 0.08, FINAL + 0.55));
    if (trace > 0) {
      const pts = CHAIN.map(([a, b]) => at(G, a, b));
      const start = at(G, -0.68, CHAIN[0][1]), end = at(G, N - 1 + 0.68, CHAIN[CHAIN.length - 1][1]);
      const path = [start, ...pts, end];
      const segs = path.length - 1, upto = trace * segs;
      c.save();
      c.lineCap = 'round'; c.lineJoin = 'round';
      const pulse = 0.75 + 0.25 * Math.sin(t * 6);
      for (const [lw, col] of [[18 * u, `rgba(255,210,63,${0.3 * pulse})`], [5 * u, 'rgba(255,236,150,0.95)']] as const) {
        c.strokeStyle = col; c.lineWidth = lw;
        c.beginPath(); c.moveTo(path[0][0], path[0][1]);
        for (let i = 1; i <= Math.ceil(upto); i++) {
          const f = Math.min(1, upto - (i - 1));
          c.lineTo(path[i - 1][0] + (path[i][0] - path[i - 1][0]) * f, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * f);
        }
        c.stroke();
      }
      // a gold ring round each stone of the bridge as the light passes it
      pts.forEach(([x, y], i) => {
        const q = seg(upto, i + 0.5, i + 1.2);
        if (q <= 0) return;
        c.strokeStyle = `rgba(255,226,120,${0.95 * pulse})`; c.lineWidth = 3.5 * u;
        c.beginPath(); c.arc(x, y, sr * (1.12 + 0.1 * Math.sin(t * 6 + i)), 0, Math.PI * 2); c.stroke();
      });
      c.restore();
    }
    // the win: the closing stone's flash, sparks along the bridge, the red edges flaring
    const win = t - FINAL;
    if (win > 0) {
      const [fx, fy] = at(G, MOVES[MOVES.length - 1][0], MOVES[MOVES.length - 1][1]);
      const fl = 1 - seg(win, 0, 0.3);
      if (fl > 0) {
        c.fillStyle = `rgba(255,245,220,${0.85 * fl})`;
        c.beginPath(); c.arc(fx, fy, sr * (1.2 + (1 - fl) * 1.5), 0, Math.PI * 2); c.fill();
      }
      const flare = Math.max(0, 1 - seg(win, 0.4, 1.4)) * seg(win, 0.35, 0.5);
      if (flare > 0) {
        c.save(); c.lineCap = 'round';
        for (const ea of [-0.68, N - 1 + 0.68]) {
          const [x0, y0] = at(G, ea, -0.35), [x1, y1] = at(G, ea, N - 1 + 0.35);
          c.strokeStyle = `rgba(255,220,200,${0.8 * flare})`; c.lineWidth = 6 * u;
          c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
          c.strokeStyle = css(RED_COL, 0.35 * flare); c.lineWidth = 26 * u;
          c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
        }
        c.restore();
      }
      const r = introRng(13);
      CHAIN.forEach(([a, b], i) => {
        const s = win - 0.1 - i * 0.065;
        if (s < 0 || s > 0.7) return;
        const [x, y] = at(G, a, b);
        for (let n = 0; n < 7; n++) {
          const ang = r() * Math.PI * 2, v = (90 + r() * 160) * u, q = s / 0.7;
          c.fillStyle = n % 2 ? `rgba(255,226,120,${1 - q})` : `rgba(255,255,255,${1 - q})`;
          const d = v * s;
          c.beginPath(); c.arc(x + Math.cos(ang) * d, y + Math.sin(ang) * d, 4 * u * (1 - q) + 1, 0, Math.PI * 2); c.fill();
        }
      });
    }
    c.restore();
  },
});
