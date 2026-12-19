// Block Burst's boot intro (src/core/intro-kit.ts `sceneIntro`): the night-violet room and the
// frosted 8 x 8 board, half full of the game's bevelled candy blocks. A pink L piece lifts out of
// the tray, swings over the board and drops into the one gap that completes a row and a column;
// both lines flash in a beam of light and burst into sparks; then the Block Burst logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { block } from './theme';
import { TINTS } from './logic';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const N = 8;
const ROW = 5, COL = 4;                       // the row and the column the piece completes
const PIECE: Array<[number, number]> = [[0, -1], [-1, 0], [0, 0]];   // (dr, dc) round (ROW, COL): the L
const PIECE_COL = 4;                          // pink
const LIFT = 1.15, MOVE = 1.45, DROP = 1.95, LAND = 2.08, CLEAR = 2.22;

/** The board's blocks (colour index, -1 empty): a mid-game spread, row ROW and column COL full but the piece's three cells. */
const BOARD: number[][] = (() => {
  const r = introRng(41);
  const b = Array.from({ length: N }, () => new Array<number>(N).fill(-1));
  for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) if (r() < 0.38) b[i][k] = Math.floor(r() * TINTS.length);
  for (let k = 0; k < N; k++) b[ROW][k] = Math.floor(r() * TINTS.length);
  for (let i = 0; i < N; i++) b[i][COL] = Math.floor(r() * TINTS.length);
  for (const [dr, dc] of PIECE) b[ROW + dr][COL + dc] = -1;
  // keep the corners round the gap a little open so the L reads
  b[ROW - 1][COL - 1] = -1; b[ROW - 1][COL + 1] = -1;
  return b;
})();

const sprites = new Map<string, HTMLCanvasElement>();
/** A bevelled block `s` px square (device pixels), cached. */
function blockSprite(col: number, s: number): HTMLCanvasElement {
  const key = `${col}|${s}`;
  let cv = sprites.get(key);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = cv.height = s;
    block(cv.getContext('2d')!, 0, 0, s, s, TINTS[col], Math.max(2, Math.round(s * 0.13)));
    sprites.set(key, cv);
  }
  return cv;
}

let room: { key: string; cv: HTMLCanvasElement } | null = null;
/** The room's backdrop: the night-violet gradient, soft colour clouds, a faint grid and a vignette. */
function backdrop(w: number, h: number): HTMLCanvasElement {
  const key = `${w}x${h}`;
  if (room?.key === key) return room.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w); cv.height = Math.ceil(h);
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#1b1446'); g.addColorStop(0.5, '#120e30'); g.addColorStop(1, '#0a0820');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const r = introRng(8);
  for (const col of ['#8b5cff', '#3ea8ff', '#ff79c6', '#5dd65d', '#ffd23f']) {
    const x = r() * w, y = r() * h, rad = (0.3 + r() * 0.35) * Math.max(w, h);
    const b = c.createRadialGradient(x, y, 0, x, y, rad);
    b.addColorStop(0, col + '30'); b.addColorStop(1, col + '00');
    c.fillStyle = b; c.fillRect(0, 0, w, h);
  }
  c.strokeStyle = 'rgba(255,255,255,0.03)'; c.lineWidth = 1;
  const step = Math.max(24, Math.min(w, h) / 18);
  for (let x = 0; x < w; x += step) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
  for (let y = 0; y < h; y += step) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  const v = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.4, w / 2, h / 2, Math.max(w, h) * 0.7);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.5)');
  c.fillStyle = v; c.fillRect(0, 0, w, h);
  room = { key, cv };
  return cv;
}

/** The frosted glass board with its recessed cells, `S` px across (cell `s`), at its top-left corner. */
function board(c: CanvasRenderingContext2D, x: number, y: number, s: number, glow: number): void {
  const S = s * N, pad = s * 0.28;
  c.fillStyle = 'rgba(0,0,0,0.4)';
  c.beginPath(); c.roundRect(x - pad, y - pad + s * 0.14, S + pad * 2, S + pad * 2, s * 0.4); c.fill();
  c.fillStyle = 'rgba(16,12,40,0.92)';
  c.beginPath(); c.roundRect(x - pad, y - pad, S + pad * 2, S + pad * 2, s * 0.4); c.fill();
  const g = c.createLinearGradient(0, y - pad, 0, y + S + pad);
  g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(0.45, 'rgba(255,255,255,0.02)'); g.addColorStop(1, 'rgba(139,92,255,0.14)');
  c.fillStyle = g; c.fill();
  c.lineWidth = Math.max(2, s * 0.06);
  c.strokeStyle = `rgba(${lerp(170, 255, glow) | 0},${lerp(140, 230, glow) | 0},255,${0.85 + 0.15 * glow})`;
  c.stroke();
  c.fillStyle = 'rgba(6,4,20,0.55)';
  for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) c.fillRect(x + k * s + s * 0.06, y + i * s + s * 0.06, s * 0.88, s * 0.88);
}

export const BLAST_INTRO = sceneIntro({
  background: '#0a0820',
  dimColor: '8,6,26',
  scene(c, t, w, h, u, kit) {
    const land = w > h;
    c.drawImage(backdrop(w, h), 0, 0, w, h);
    // the board and the tray piece's resting place (landscape: tray to the right; portrait: below)
    const S = land ? Math.min(h * 0.66, w * 0.42) : Math.min(w * 0.84, h * 0.46);
    const s = S / N;
    const bx = land ? w / 2 - S * 0.32 : w / 2, by = land ? h * 0.47 : h * 0.4;
    const x0 = bx - S / 2, y0 = by - S / 2;
    const trayX = land ? x0 + S + Math.min(200 * u, (w - x0 - S) / 2) : w / 2;
    const trayY = land ? by : y0 + S + 150 * u;

    // a small shake on the landing and on the clear
    const k1 = 1 - seg(t, LAND, LAND + 0.18), k2 = 1 - seg(t, CLEAR + 0.1, CLEAR + 0.4);
    const sh = (k1 > 0 && k1 < 1 ? k1 * 5 : 0) + (k2 > 0 && k2 < 1 ? k2 * 7 : 0);
    c.save();
    if (sh > 0) c.translate(Math.sin(t * 90) * sh * u, Math.cos(t * 77) * sh * u * 0.6);

    const flash = seg(t, CLEAR, CLEAR + 0.08) * (1 - seg(t, CLEAR + 0.25, CLEAR + 0.6));
    board(c, x0, y0, s, flash);
    // the tray's glass slot
    c.fillStyle = 'rgba(255,255,255,0.06)';
    c.strokeStyle = 'rgba(170,140,255,0.35)'; c.lineWidth = 2 * u;
    c.beginPath(); c.roundRect(trayX - 95 * u, trayY - 95 * u, 190 * u, 190 * u, 22 * u); c.fill(); c.stroke();

    const dpr = kit.dpr;
    const bs = Math.round((s - s * 0.08) * dpr);
    const draw = (col: number, cx: number, cy: number, size: number) => {
      c.drawImage(blockSprite(col, bs), cx - size / 2, cy - size / 2, size, size);
    };
    // the cleared cells pop out from the crossing outward
    const popAt = (i: number, k: number) => CLEAR + 0.1 + (Math.abs(i - ROW) + Math.abs(k - COL)) * 0.035;
    const inLine = (i: number, k: number) => i === ROW || k === COL;
    for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) {
      let col = BOARD[i][k];
      const piece = PIECE.some(([dr, dc]) => ROW + dr === i && COL + dc === k);
      if (piece) { if (t < LAND) continue; col = PIECE_COL; }
      if (col < 0) continue;
      const cx = x0 + k * s + s / 2, cy = y0 + i * s + s / 2;
      let size = s * 0.92;
      if (inLine(i, k) && t > CLEAR) {
        const p = seg(t, popAt(i, k), popAt(i, k) + 0.16);
        if (p >= 1) continue;
        size *= 1 + 0.25 * Math.sin(p * Math.PI) - p;
      } else {
        // the blocks round the drop jolt a little
        const d = Math.hypot(i - ROW, k - COL), j = seg(t, LAND + d * 0.02, LAND + 0.2 + d * 0.02);
        if (j > 0 && j < 1) size *= 1 + 0.08 * Math.sin(j * Math.PI) / (1 + d * 0.5);
      }
      draw(col, cx, cy, size);
    }
    // the beam along the full row and column
    if (t > CLEAR && t < CLEAR + 0.6) {
      const p = seg(t, CLEAR, CLEAR + 0.6), a = Math.sin(Math.min(1, p * 1.6) * Math.PI) * 0.95;
      const ry = y0 + ROW * s + s / 2, cxl = x0 + COL * s + s / 2, th = s * (0.6 + p * 0.9);
      const gr = c.createLinearGradient(0, ry - th, 0, ry + th);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr; c.fillRect(x0 - s * 0.6, ry - th, S + s * 1.2, th * 2);
      const gc = c.createLinearGradient(cxl - th, 0, cxl + th, 0);
      gc.addColorStop(0, 'rgba(255,255,255,0)'); gc.addColorStop(0.5, `rgba(255,255,255,${a})`); gc.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gc; c.fillRect(cxl - th, y0 - s * 0.6, th * 2, S + s * 1.2);
    }
    // sparks from every cleared block, in its colour
    if (t > CLEAR + 0.1) {
      const r = introRng(77);
      for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) {
        if (!inLine(i, k)) continue;
        const piece = PIECE.some(([dr, dc]) => ROW + dr === i && COL + dc === k);
        const col = piece ? PIECE_COL : BOARD[i][k];
        const st = popAt(i, k) + 0.08, cx = x0 + k * s + s / 2, cy = y0 + i * s + s / 2;
        for (let n = 0; n < 5; n++) {
          const a = r() * Math.PI * 2, v = (90 + r() * 220) * u, life = 0.55 + r() * 0.45, q = t - st;
          if (q < 0 || q > life) continue;
          const f = 1 - q / life, z = Math.max(1.5, s * 0.2 * f);
          c.fillStyle = n % 3 === 2 ? '#ffffff' : '#' + TINTS[col].toString(16).padStart(6, '0');
          c.globalAlpha = Math.min(1, f * 1.5);
          c.fillRect(cx + Math.cos(a) * v * q - z / 2, cy + Math.sin(a) * v * q + 160 * u * q * q - z / 2, z, z);
        }
      }
      c.globalAlpha = 1;
    }

    // the L piece: rests in the tray, lifts, swings over the board and drops into its gap
    if (t < LAND) {
      const tx = x0 + COL * s + s / 2, ty = y0 + ROW * s + s / 2;
      const lift = E.outBack(seg(t, LIFT, LIFT + 0.3)), mv = E.inOut(seg(t, MOVE, DROP));
      const drop = seg(t, DROP, LAND);
      const scale = lerp(0.62, 1.06, lift) * lerp(1, 0.94, drop);
      const hover = (1 - drop) * 30 * u * Math.min(1, lift * 2);
      const arc = Math.sin(mv * Math.PI) * 60 * u;
      const px = lerp(trayX, tx, mv) + (1 - mv) * s * 0.33, py = lerp(trayY, ty, mv) - hover - arc + (1 - mv) * s * 0.33;
      const bob = t < LIFT ? Math.sin(t * 4) * 3 * u : 0;
      const wob = lift > 0 && mv < 1 ? Math.sin(t * 16) * 0.05 * (1 - mv) : 0;
      c.save();
      c.translate(px, py + bob); c.rotate(wob); c.scale(scale, scale);
      // its shadow on the board as it comes over
      if (mv > 0.5) {
        c.fillStyle = `rgba(0,0,0,${0.3 * mv})`;
        for (const [dr, dc] of PIECE) c.fillRect(dc * s - s * 0.42 + hover * 0.4, dr * s - s * 0.42 + hover, s * 0.84, s * 0.84);
      }
      for (const [dr, dc] of PIECE) draw(PIECE_COL, dc * s, dr * s, s * 0.92);
      c.restore();
    }
    // the next piece pops into the tray once the lines are gone: a blue 2 x 2
    const np = seg(t, 2.95, 3.25);
    if (np > 0) {
      const sc = 0.62 * E.outBack(np), bob = Math.sin(t * 4) * 3 * u;
      for (const [dr, dc] of [[-0.5, -0.5], [-0.5, 0.5], [0.5, -0.5], [0.5, 0.5]]) draw(1, trayX + dc * s * sc, trayY + dr * s * sc + bob, s * 0.92 * sc);
    }
    // the landing ring
    const rp = seg(t, LAND, LAND + 0.4);
    if (rp > 0 && rp < 1) {
      c.strokeStyle = `rgba(255,121,198,${1 - rp})`; c.lineWidth = 4 * u * (1 - rp) + 1;
      c.beginPath(); c.arc(x0 + (COL - 0.3) * s + s / 2, y0 + (ROW - 0.3) * s + s / 2, s * (0.8 + rp * 1.6), 0, Math.PI * 2); c.stroke();
    }
    c.restore();
  },
});
