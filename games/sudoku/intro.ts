// Sudoku's boot intro (src/core/intro-kit.ts `sceneIntro`): the puzzle book at midnight, a grid
// nearly solved on its dark slab beside the number pad. The gold selection ring hops to the last
// three empty cells of the middle box, a pad key lights and each digit pops in cyan; the box, its
// row and its column then light up in a sweep with sparkles; then the logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const NAVY = '#1b1e3a', NAVY2 = '#20244a', VIOLET = '#6b4fd0', LINE = '#6a73c4', LAV = '#d8dcff', GOLD = '#ffd23f', CYAN = '#5ee8ff';
const INK = '#0b0d22', FONT = '"Fredoka", "Nunito", sans-serif';
const PERM = [5, 3, 8, 1, 9, 7, 2, 6, 4];
/** A valid solved grid (a shifted pattern with its digits relabelled). */
const SOL = (r: number, c: number): number => PERM[(r * 3 + Math.floor(r / 3) + c) % 9];
// the moves: [time, row, col]; all three in the middle box, the last one completing row 5 and column 5 too
const MOVES: [number, number, number][] = [[1.3, 3, 4], [1.8, 4, 3], [2.3, 5, 5]];
const DONE = 2.45;

/** The empty cells (besides the three moves): a seeded scatter clear of the middle box, row 5 and column 5. */
const BLANKS = (() => {
  const r = introRng(7), out = new Set<number>();
  for (let i = 0; i < 81; i++) {
    const row = Math.floor(i / 9), col = i % 9;
    const inBox = row >= 3 && row <= 5 && col >= 3 && col <= 5;
    if (inBox || row === 5 || col === 5) continue;
    if (r() < 0.42) out.add(i);
  }
  return out;
})();
const NOTES = [...BLANKS].filter((_, i) => i % 4 === 1);

function digit(c: CanvasRenderingContext2D, d: number, x: number, y: number, size: number, color: string): void {
  c.font = `700 ${size}px ${FONT}`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(String(d), x, y + size * 0.04);
}

// the grid with its givens, painted once per size
let gridCv: HTMLCanvasElement | null = null, gridKey = '';
function gridSprite(G: number, dpr: number): HTMLCanvasElement {
  const key = `${Math.round(G)}|${dpr}|${document.fonts.check(`700 20px "Fredoka"`)}`;
  if (gridCv && gridKey === key) return gridCv;
  const cv = gridCv ?? document.createElement('canvas');
  cv.width = cv.height = Math.ceil(G * dpr);
  const c = cv.getContext('2d')!;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const s = G / 9;
  for (let i = 0; i < 81; i++) {
    const row = Math.floor(i / 9), col = i % 9;
    c.fillStyle = (Math.floor(row / 3) + Math.floor(col / 3)) % 2 ? NAVY2 : NAVY;
    c.fillRect(col * s, row * s, s, s);
    const move = MOVES.some(([, r, cc]) => r === row && cc === col);
    if (!move && !BLANKS.has(i)) digit(c, SOL(row, col), (col + 0.5) * s, (row + 0.5) * s, s * 0.6, '#f3f2f2');
    if (NOTES.includes(i)) {
      const d = SOL(row, col), other = PERM[(PERM.indexOf(d) + 4) % 9];
      for (const n of [d, other]) { const k = n - 1; digit(c, n, col * s + ((k % 3) + 0.5) * s / 3, row * s + (Math.floor(k / 3) + 0.5) * s / 3, s * 0.24, '#9fb4ff'); }
    }
  }
  c.strokeStyle = 'rgba(106,115,196,0.7)'; c.lineWidth = Math.max(1, s * 0.025);
  for (let k = 1; k < 9; k++) {
    if (k % 3 === 0) continue;
    c.beginPath(); c.moveTo(k * s, 0); c.lineTo(k * s, G); c.stroke();
    c.beginPath(); c.moveTo(0, k * s); c.lineTo(G, k * s); c.stroke();
  }
  c.strokeStyle = LAV; c.lineWidth = Math.max(2, s * 0.07);
  for (let k = 1; k < 3; k++) {
    c.beginPath(); c.moveTo(k * 3 * s, 0); c.lineTo(k * 3 * s, G); c.stroke();
    c.beginPath(); c.moveTo(0, k * 3 * s); c.lineTo(G, k * 3 * s); c.stroke();
  }
  gridCv = cv; gridKey = key;
  return cv;
}

export const SUDOKU_INTRO = sceneIntro({
  background: '#0e1028',
  dimColor: '8,9,24',
  scene(c, t, w, h, u, kit) {
    const land = w > h, cx = w / 2;
    // the room ruled like grid paper, a violet glow behind the slab
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0e1028'); bg.addColorStop(1, '#171a3c');
    c.fillStyle = bg; c.fillRect(-20, -20, w + 40, h + 40);
    const gs = 36 * u;
    c.fillStyle = 'rgba(106,115,196,0.08)';
    for (let x = (cx % gs); x < w; x += gs) c.fillRect(Math.round(x), 0, 1, h);
    for (let y = 0; y < h; y += gs) c.fillRect(0, Math.round(y), w, 1);

    // the layout: the grid with the pad beside it (landscape) or under it (portrait)
    const G = land ? Math.min(h - 230 * u, 490 * u) : Math.min(w - 64 * u, 660 * u);
    const key = land ? Math.min(84 * u, G / 3.4) : (G - 8 * 8 * u) / 9;
    const kgap = land ? 10 * u : 8 * u;
    const padW = land ? key * 3 + kgap * 2 : G, padH = land ? key * 3 + kgap * 2 : key;
    const gx = land ? cx - (G + 60 * u + padW) / 2 : cx - G / 2;
    const gy = land ? 52 * u : h * 0.42 - G / 2;
    const px0 = land ? gx + G + 60 * u : gx, py0 = land ? gy + (G - padH) / 2 : gy + G + 64 * u;
    const s = G / 9;
    const glow = c.createRadialGradient(gx + G / 2, gy + G / 2, 0, gx + G / 2, gy + G / 2, G * 0.95);
    glow.addColorStop(0, 'rgba(107,79,208,0.35)'); glow.addColorStop(1, 'rgba(107,79,208,0)');
    c.fillStyle = glow; c.fillRect(0, 0, w, h);
    // the slab and the grid
    const m = 12 * u;
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.roundRect(gx - m + 6 * u, gy - m + 10 * u, G + 2 * m, G + 2 * m, 16 * u); c.fill();
    c.fillStyle = INK; c.beginPath(); c.roundRect(gx - m, gy - m, G + 2 * m, G + 2 * m, 16 * u); c.fill();
    c.drawImage(gridSprite(G, kit.dpr), gx, gy, G, G);
    c.strokeStyle = LAV; c.lineWidth = Math.max(3, s * 0.08); c.strokeRect(gx, gy, G, G);

    const cellXY = (row: number, col: number): [number, number] => [gx + col * s, gy + row * s];
    const ringA = E.out(seg(t, 0.95, 1.1)) * (1 - E.out(seg(t, DONE, DONE + 0.3)));
    // the ring's place: hopping between the moves' cells
    let rr = 8, rc = 1;
    for (let i = 0; i < MOVES.length; i++) {
      const [mt, mr, mc] = MOVES[i];
      const [fr, fc] = i === 0 ? [8, 1] : [MOVES[i - 1][1], MOVES[i - 1][2]];
      const k = E.inOut(seg(t, mt - 0.4, mt - 0.12));
      if (i > 0 && t < mt - 0.4) break;
      rr = fr + (mr - fr) * k; rc = fc + (mc - fc) * k;
    }
    // the peers of the selected cell, softly tinted (as in the game)
    if (ringA > 0) {
      c.fillStyle = `rgba(107,79,208,${0.22 * ringA})`;
      c.fillRect(gx, gy + Math.round(rr) * s, G, s); c.fillRect(gx + Math.round(rc) * s, gy, s, G);
      const [sx, sy] = cellXY(rr, rc);
      c.fillStyle = `rgba(107,79,208,${0.85 * ringA})`; c.fillRect(sx, sy, s, s);
    }
    // the placed digits pop in, a sparkle each
    MOVES.forEach(([mt, mr, mc], i) => {
      const p = seg(t, mt, mt + 0.3);
      if (p <= 0) return;
      const [x, y] = cellXY(mr, mc);
      const k = 1 + 0.6 * (1 - E.outBack(p));
      c.save(); c.translate(x + s / 2, y + s / 2); c.scale(k, k);
      digit(c, SOL(mr, mc), 0, 0, s * 0.62, CYAN);
      c.restore();
      const sp = seg(t, mt, mt + 0.45);
      if (sp < 1) {
        c.strokeStyle = `rgba(94,232,255,${1 - sp})`; c.lineWidth = 3 * u;
        c.strokeRect(x + s / 2 - s * (0.5 + sp * 0.5), y + s / 2 - s * (0.5 + sp * 0.5), s * (1 + sp), s * (1 + sp));
        const r = introRng(i * 13 + 5);
        c.fillStyle = i % 2 ? GOLD : '#ffffff';
        for (let q = 0; q < 6; q++) {
          const a = r() * Math.PI * 2, v = s * (0.4 + sp * (0.6 + r()));
          c.beginPath(); c.arc(x + s / 2 + Math.cos(a) * v, y + s / 2 + Math.sin(a) * v, 2.5 * u * (1 - sp), 0, Math.PI * 2); c.fill();
        }
      }
    });
    // the gold selection ring
    if (ringA > 0) {
      const [sx, sy] = cellXY(rr, rc);
      let press = 0;
      for (const [mt] of MOVES) { const p = seg(t, mt - 0.05, mt + 0.15); if (p > 0 && p < 1) press = Math.sin(p * Math.PI); }
      const ins = 2 * u + press * 4 * u;
      c.globalAlpha = ringA;
      c.strokeStyle = 'rgba(255,210,63,0.35)'; c.lineWidth = 8 * u; c.strokeRect(sx + ins, sy + ins, s - ins * 2, s - ins * 2);
      c.strokeStyle = GOLD; c.lineWidth = 3.5 * u; c.strokeRect(sx + ins, sy + ins, s - ins * 2, s - ins * 2);
      c.globalAlpha = 1;
    }
    // the box, the row and the column completed: a light sweeps through them, then they glow
    const sw = seg(t, DONE, DONE + 0.6);
    if (sw > 0) {
      const fade = 1 - 0.6 * seg(t, DONE + 0.6, DONE + 1.4);
      const [lr, lc] = [MOVES[2][1], MOVES[2][2]];
      const lit = (row: number, col: number, d: number) => {
        const p = Math.max(0, 1 - Math.abs(sw * 1.6 - d) * 2.2);
        const a = (0.18 + 0.5 * p) * fade;
        c.fillStyle = `rgba(255,210,63,${a})`;
        c.fillRect(gx + col * s + 1, gy + row * s + 1, s - 2, s - 2);
      };
      for (let row = 0; row < 9; row++) for (let col = 0; col < 9; col++) {
        const inBox = row >= 3 && row <= 5 && col >= 3 && col <= 5;
        if (inBox || row === lr || col === lc) lit(row, col, Math.hypot(row - lr, col - lc) / 8);
      }
      // stars thrown from the completed cell
      const b = t - DONE;
      if (b < 1.6) {
        const r = introRng(31);
        const [x, y] = cellXY(lr, lc);
        for (let q = 0; q < 26; q++) {
          const a = r() * Math.PI * 2, v = (160 + r() * 320) * u;
          const sx = x + s / 2 + Math.cos(a) * v * b, sy = y + s / 2 + Math.sin(a) * v * b + 160 * u * b * b;
          const z = 7 * u * (1 - b / 1.6);
          c.fillStyle = [GOLD, CYAN, '#ffffff', VIOLET][q % 4];
          c.beginPath(); c.moveTo(sx, sy - z); c.lineTo(sx + z * 0.35, sy); c.lineTo(sx, sy + z); c.lineTo(sx - z * 0.35, sy); c.closePath(); c.fill();
        }
      }
    }
    // the number pad: nine grid tiles, the move's key lighting as it is pressed
    for (let d = 1; d <= 9; d++) {
      const i = d - 1;
      const kx = land ? px0 + (i % 3) * (key + kgap) : px0 + i * (key + kgap);
      const ky = land ? py0 + Math.floor(i / 3) * (key + kgap) : py0;
      let press = 0;
      for (const [mt, mr, mc] of MOVES) if (SOL(mr, mc) === d) { const p = seg(t, mt - 0.08, mt + 0.2); if (p > 0 && p < 1) press = Math.sin(p * Math.PI); }
      const dy = press * 4 * u;
      c.fillStyle = INK; c.beginPath(); c.roundRect(kx, ky + 5 * u, key, key, 10 * u); c.fill();
      c.fillStyle = press > 0 ? VIOLET : '#3b4188'; c.beginPath(); c.roundRect(kx, ky + dy, key, key, 10 * u); c.fill();
      c.strokeStyle = press > 0 ? GOLD : LINE; c.lineWidth = 2.5 * u; c.beginPath(); c.roundRect(kx + 1.5 * u, ky + dy + 1.5 * u, key - 3 * u, key - 3 * u, 9 * u); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.12)'; c.beginPath(); c.roundRect(kx + 6 * u, ky + dy + 5 * u, key - 12 * u, key * 0.22, 6 * u); c.fill();
      digit(c, d, kx + key / 2, ky + dy + key / 2, key * 0.52, press > 0 ? '#ffffff' : LAV);
    }
  },
});
