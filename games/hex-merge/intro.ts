// Hex Merge's boot intro (src/core/intro-kit.ts `sceneIntro`): the honeycomb plate in the violet
// night with its nebula blooms. A yellow 3 floats in and drops into the middle slot, the three 3s
// slide together and pop into a 4, which joins two 4s in a chain merge that bursts into a red 5
// with a shake, a ring of light and sparks in the piece colours.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { AUDIOWIDE } from '@core/fonts/audiowide';
import { hexTile } from './theme';

const SQ3 = Math.sqrt(3);
// the piece colours (board.ts HEX_COLORS)
const COL: Record<number, number> = { 1: 0x3ee6ff, 2: 0x5dff7a, 3: 0xffd23f, 4: 0xffa53a, 5: 0xec3013, 6: 0xff4fa3, 7: 0x8b5cff };
const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

const DROP = [1.15, 1.6];          // the hand piece moves over the slot and drops
const MERGE1 = [1.78, 2.0];        // the 3s slide in, the 4 pops
const MERGE2 = [2.25, 2.5];        // the 4s slide in, the 5 bursts

// the board: axial cells of radius 2; the middle slot is empty, its group sits round it
type Cell = [number, number, number];
const THREES: Cell[] = [[1, -1, 3], [0, -1, 3]];
const FOURS: Cell[] = [[-1, 1, 4], [0, 1, 4]];
const FILL: Cell[] = [[2, -2, 1], [2, -1, 6], [1, -2, 2], [-2, 2, 2], [-2, 1, 1], [-1, 2, 6], [2, 0, 2], [-2, 0, 6], [1, 1, 1], [-1, -1, 2]];

// tiles painted once per value and size (the number in the title face)
const tiles = new Map<string, HTMLCanvasElement>();
function tile(v: number, r: number): HTMLCanvasElement {
  const key = `${v}|${Math.round(r)}`;
  const hit = tiles.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  const s = Math.ceil(r * 2.4);
  cv.width = cv.height = s;
  const c = cv.getContext('2d')!;
  hexTile(c, s / 2, s / 2, r, COL[v]);
  c.font = `${Math.round(r * 0.9)}px "${AUDIOWIDE}", sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineWidth = r * 0.2; c.lineJoin = 'round'; c.strokeStyle = '#000000'; c.strokeText(String(v), s / 2, s / 2 + r * 0.04);
  c.fillStyle = '#ffffff'; c.fillText(String(v), s / 2, s / 2 + r * 0.04);
  if (document.fonts.check(`20px "${AUDIOWIDE}"`)) tiles.set(key, cv);
  return cv;
}

function hexPath(c: CanvasRenderingContext2D, x: number, y: number, r: number, flat = true): void {
  c.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 3) * k + (flat ? 0 : Math.PI / 6);
    if (k) c.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); else c.moveTo(x + r * Math.cos(a), y + r * Math.sin(a));
  }
  c.closePath();
}

function drawTile(c: CanvasRenderingContext2D, v: number, x: number, y: number, r: number, scale = 1, alpha = 1): void {
  const cv = tile(v, r);
  const s = cv.width * scale;
  c.globalAlpha = alpha;
  c.drawImage(cv, x - s / 2, y - s / 2, s, s);
  c.globalAlpha = 1;
}

/** A ring of light and sparks in a piece colour, `p` 0..1 through it. */
function burst(c: CanvasRenderingContext2D, x: number, y: number, R: number, p: number, col: number, seed: number, n: number): void {
  if (p <= 0 || p >= 1) return;
  c.lineWidth = R * 0.12 * (1 - p);
  c.strokeStyle = rgba(0xffffff, 1 - p);
  hexPath(c, x, y, R * (0.9 + 1.6 * E.out(p))); c.stroke();
  c.strokeStyle = rgba(col, 0.9 * (1 - p));
  c.lineWidth = R * 0.08 * (1 - p);
  hexPath(c, x, y, R * (0.7 + 2.4 * E.out(p))); c.stroke();
  const r = introRng(seed);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = R * (0.8 + (1.5 + r() * 2.2) * E.out(p));
    c.fillStyle = rgba(i % 3 ? col : 0xffffff, 1 - p);
    const s = R * 0.14 * (1 - p) + 1;
    hexPath(c, x + Math.cos(a) * d, y + Math.sin(a) * d, s); c.fill();
  }
}

export const HEXMERGE_INTRO = sceneIntro({
  background: '#0b0716',
  dimColor: '10,6,22',
  scene(c, t, w, h, u) {
    const tall = h > w * 1.4;
    // the night: violet gradient, nebula blooms in the piece colours, a faint honeycomb, stars
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#22163a'); bg.addColorStop(0.5, '#160f26'); bg.addColorStop(1, '#0b0716');
    c.fillStyle = bg; c.fillRect(-20, -20, w + 40, h + 40);
    const blooms: [number, number, number][] = tall
      ? [[0.2, 0.12, 0x3ee6ff], [0.85, 0.35, 0xff4fa3], [0.15, 0.7, 0x8b5cff], [0.8, 0.85, 0xffd23f]]
      : [[0.12, 0.2, 0x3ee6ff], [0.5, 0.9, 0xff4fa3], [0.85, 0.25, 0x8b5cff], [0.28, 0.65, 0xffd23f]];
    for (const [fx, fy, col] of blooms) {
      const x = fx * w + Math.sin(t * 0.4 + fx * 9) * 20 * u, y = fy * h, r = Math.max(w, h) * 0.32;
      const b = c.createRadialGradient(x, y, 0, x, y, r);
      b.addColorStop(0, rgba(col, 0.16)); b.addColorStop(1, rgba(col, 0));
      c.fillStyle = b; c.fillRect(0, 0, w, h);
    }
    const sr = introRng(7);
    for (let i = 0; i < 80; i++) {
      const x = sr() * w, y = sr() * h, ph = sr() * 6;
      c.fillStyle = `rgba(255,255,255,${0.15 + 0.4 * (0.5 + 0.5 * Math.sin(t * 2 + ph))})`;
      c.beginPath(); c.arc(x, y, (0.6 + sr() * 1.4) * u, 0, Math.PI * 2); c.fill();
    }

    // the board: a shake on the big merge
    const R = (tall ? 70 : 48) * u;
    const sh = (1 - seg(t, MERGE2[1], MERGE2[1] + 0.4)) * (t > MERGE2[1] ? 1 : 0);
    const cx = w / 2 + Math.sin(t * 70) * 7 * u * sh;
    const cy = (tall ? h * 0.43 : h * 0.4) + Math.cos(t * 60) * 5 * u * sh;
    const at = (q: number, r: number) => ({ x: cx + 1.5 * R * q * 1.04, y: cy + SQ3 * R * (r + q / 2) * 1.04 });

    // the plate: a big pointy-top hex with a glowing violet rim and a dashed cyan line
    const pr = R * 4.9;
    c.fillStyle = 'rgba(0,0,0,0.45)'; hexPath(c, cx, cy + 10 * u, pr, false); c.fill();
    const face = c.createRadialGradient(cx, cy, pr * 0.1, cx, cy, pr);
    face.addColorStop(0, '#2a1a4e'); face.addColorStop(1, '#120c22');
    c.fillStyle = face; hexPath(c, cx, cy, pr, false); c.fill();
    c.lineWidth = 4 * u; c.strokeStyle = rgba(0xaa8cff, 0.85 + 0.15 * Math.sin(t * 3)); c.stroke();
    c.setLineDash([10 * u, 8 * u]); c.lineWidth = 2 * u; c.strokeStyle = rgba(0x3ee6ff, 0.45);
    hexPath(c, cx, cy, pr * 0.92, false); c.stroke(); c.setLineDash([]);
    // the slots
    for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) {
      if (Math.abs(q + r) > 2) continue;
      const p = at(q, r);
      c.fillStyle = 'rgba(8,4,20,0.75)'; hexPath(c, p.x, p.y, R * 0.92); c.fill();
      c.lineWidth = 1.5 * u; c.strokeStyle = 'rgba(139,92,255,0.35)'; c.stroke();
    }
    // the target slot glows while the hand piece hovers
    const mid = at(0, 0);
    if (t < DROP[1]) {
      c.lineWidth = 3 * u; c.strokeStyle = rgba(0xffd23f, 0.4 + 0.4 * Math.sin(t * 8));
      hexPath(c, mid.x, mid.y, R * 0.9); c.stroke();
    }
    for (const [q, r, v] of FILL) { const p = at(q, r); drawTile(c, v, p.x, p.y, R, 1 + 0.02 * Math.sin(t * 2 + q * 3 + r)); }

    // the group: the 3s slide into the middle and fade as the 4 pops; then the 4s do the same
    const slide = (cells: Cell[], span: number[]) => {
      const k = E.inOut(seg(t, span[0], span[1]));
      if (k >= 1) return;
      for (const [q, r, v] of cells) {
        const p = at(q, r);
        // a little wind-up away from the middle first
        const back = Math.sin(seg(t, span[0] - 0.12, span[0]) * Math.PI) * 0.06;
        const x = lerp(p.x + (p.x - mid.x) * back, mid.x, k), y = lerp(p.y + (p.y - mid.y) * back, mid.y, k);
        drawTile(c, v, x, y, R, 1 - 0.25 * k, 1 - 0.5 * k);
      }
    };
    slide(THREES, MERGE1);
    slide(FOURS, MERGE2);

    // the piece in the middle: 3 dropped, then 4, then 5
    if (t >= DROP[1]) {
      const v = t < MERGE1[1] ? 3 : t < MERGE2[1] ? 4 : 5;
      const pop = v === 3 ? 1 - Math.sin(seg(t, DROP[1], DROP[1] + 0.2) * Math.PI) * 0.12
        : v === 4 ? lerp(0.4, 1, E.outBack(seg(t, MERGE1[1], MERGE1[1] + 0.3)))
          : lerp(0.3, 1, E.outBack(seg(t, MERGE2[1], MERGE2[1] + 0.35))) + 0.04 * Math.sin(Math.max(0, t - 2.9) * 4);
      if (v === 5) {
        const g = c.createRadialGradient(mid.x, mid.y, R * 0.2, mid.x, mid.y, R * 2.2);
        g.addColorStop(0, rgba(0xff6a3d, 0.45 * seg(t, MERGE2[1], MERGE2[1] + 0.2))); g.addColorStop(1, rgba(0xff6a3d, 0));
        c.fillStyle = g; c.fillRect(mid.x - R * 2.2, mid.y - R * 2.2, R * 4.4, R * 4.4);
      }
      drawTile(c, v, mid.x, mid.y, R, pop);
    }
    // the drop's puff, and the merges' bursts
    const puff = seg(t, DROP[1], DROP[1] + 0.35);
    if (puff > 0 && puff < 1) {
      c.lineWidth = 3 * u * (1 - puff); c.strokeStyle = `rgba(255,255,255,${0.8 * (1 - puff)})`;
      hexPath(c, mid.x, mid.y, R * (0.9 + 0.5 * puff)); c.stroke();
    }
    burst(c, mid.x, mid.y, R, seg(t, MERGE1[1], MERGE1[1] + 0.5), COL[4], 3, 12);
    burst(c, mid.x, mid.y, R * 1.3, seg(t, MERGE2[1], MERGE2[1] + 0.75), COL[5], 9, 22);
    const fl = 1 - seg(t, MERGE2[1], MERGE2[1] + 0.2);
    if (t > MERGE2[1] && fl > 0) { c.fillStyle = `rgba(255,240,230,${0.35 * fl})`; c.fillRect(0, 0, w, h); }

    // the hand piece: bobbing above the board, then gliding over the slot and dropping in
    if (t < DROP[1]) {
      const hover = { x: mid.x + pr * 0.8, y: cy - pr * 0.6 };
      const top = hover.y;
      const k = E.inOut(seg(t, DROP[0], DROP[1] - 0.15));
      const fall = E.out(seg(t, DROP[1] - 0.2, DROP[1]));
      const x = lerp(hover.x, mid.x, k);
      const y = lerp(top + Math.sin(t * 4) * 6 * u, mid.y - R * 1.4, k);
      const yy = lerp(y, mid.y, fall * fall);
      // its shadow on the board
      c.fillStyle = `rgba(0,0,0,${0.3 * k})`; hexPath(c, x, mid.y + R * 0.1, R * 0.8 * (0.6 + 0.4 * fall)); c.fill();
      drawTile(c, 3, x, yy, R, 1.18 - 0.18 * fall);
    }
  },
});
