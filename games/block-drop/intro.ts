// Block Drop's boot intro (src/core/intro-kit.ts `sceneIntro`): the candy-gem well at night, in the
// game's pixel look. A T piece drops in over a ragged stack, turns twice, slides over its gap and
// hard-drops; the two rows it completes flash white, pop gem by gem into sparkles and the stack
// settles; then the Block Drop logo lands. The gems are the game's own (`paintGem`, art.ts).
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { THEMES, flavour, paintGem } from './art';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const COLS = 8;
const PIECE: Record<string, number> = { I: 0, J: 1, L: 2, O: 3, S: 4, T: 5, Z: 6 };
/** The stack, bottom row first; rows 0 and 1 are completed by the T piece pointing down at column 3. */
const STACK = ['ZLO.SJIT', 'JI...ZOL', 'OI....SZ', 'L.....OJ', 'S.......'];
const SPAWN = 1.0, TURNS = [1.5, 1.72], SLIDES = [1.92, 2.08], DROP = 2.28, LOCK = 2.36, POP = 2.55, SETTLE = 2.98;
const PINK = '#ff4fa3', CYAN = '#3ee6ff', RIM = '#8b5cff', INK = '#0b0720';

// gems painted once per size (sharp at the device's pixel ratio)
const gems = new Map<string, HTMLCanvasElement>();
function gem(c: CanvasRenderingContext2D, p: number, x: number, y: number, s: number, dpr: number): void {
  const px = Math.max(4, Math.round(s * dpr));
  const key = `${p}|${px}`;
  let g = gems.get(key);
  if (!g) {
    g = document.createElement('canvas');
    g.width = g.height = px;
    paintGem(g.getContext('2d')!, 0, 0, px, flavour(p, 0), p);
    gems.set(key, g);
  }
  c.drawImage(g, x, y, s, s);
}

// the night behind the well, painted once per size
let night: { key: string; canvas: HTMLCanvasElement } | null = null;
function backdrop(w: number, h: number, u: number): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(h)}`;
  if (night?.key === key) return night.canvas;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
  const c = cv.getContext('2d')!;
  const th = THEMES[0];
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, th.top); g.addColorStop(1, th.bottom);
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const r = introRng(21);
  for (let k = 0; k < 6; k++) {
    const x = r() * w, y = r() * h, rad = (220 + r() * 260) * u, col = th.blobs[k % th.blobs.length];
    const b = c.createRadialGradient(x, y, 0, x, y, rad);
    b.addColorStop(0, col + '38'); b.addColorStop(1, col + '00');
    c.fillStyle = b; c.fillRect(0, 0, w, h);
  }
  c.strokeStyle = 'rgba(255,255,255,0.03)'; c.lineWidth = 2;
  for (let x = -h; x < w; x += 24) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + h, h); c.stroke(); }
  night = { key, canvas: cv };
  return cv;
}

export const BLOCK_DROP_INTRO = sceneIntro({
  background: '#07051a',
  dimColor: '6,4,20',
  scene(c, t, w, h, u, kit) {
    const portrait = h > w;
    c.drawImage(backdrop(w, h, u), 0, 0, w, h);
    // pixel stars twinkling
    const px = Math.max(2, Math.round(3 * u));
    const sr = introRng(5);
    for (let i = 0; i < 70; i++) {
      const x = Math.round(sr() * w), y = Math.round(sr() * h), ph = sr() * 6.28, sp = 1.5 + sr() * 3;
      c.fillStyle = `rgba(255,255,255,${0.15 + 0.45 * (0.5 + 0.5 * Math.sin(t * sp + ph))})`;
      c.fillRect(x, y, px, px);
    }

    // the well: 8 columns, its foot clear of the Ayvago lockup
    const s = Math.round((portrait ? 60 : 44) * u);
    const rows = portrait ? 14 : 11;
    const ww = COLS * s, wh = rows * s;
    const bottom = Math.round(h - (portrait ? 250 : 196) * u);
    // a small bump of the whole well when the piece locks
    const bump = t > LOCK && t < LOCK + 0.25 ? Math.sin((t - LOCK) * 60) * 5 * u * (1 - seg(t, LOCK, LOCK + 0.25)) : 0;
    const x0 = Math.round(w / 2 - ww / 2), top = bottom - wh;
    c.save();
    c.translate(0, Math.round(bump));
    // the glass case and its studded neon frame (hard edges)
    const f = Math.max(4, Math.round(8 * u));
    c.fillStyle = INK; c.fillRect(x0 - 2 * f, top - 2 * f, ww + 4 * f, wh + 4 * f);
    c.fillStyle = RIM; c.fillRect(x0 - f - px, top - f - px, ww + 2 * f + 2 * px, wh + 2 * f + 2 * px);
    c.fillStyle = '#2c1470'; c.fillRect(x0 - f, top - f, ww + 2 * f, wh + 2 * f);
    c.fillStyle = 'rgba(12,10,36,0.92)'; c.fillRect(x0, top, ww, wh);
    // a faint lattice inside the glass
    c.fillStyle = 'rgba(139,92,255,0.08)';
    for (let k = 1; k < COLS; k++) c.fillRect(x0 + k * s - 1, top, 2, wh);
    for (let k = 1; k < rows; k++) c.fillRect(x0, top + k * s - 1, ww, 2);
    // cabinet lights along the top and bottom rails
    for (const ry of [top - 2 * f, bottom + f]) {
      for (let k = 0; k < 9; k++) {
        const lx = x0 - f + (k + 0.5) * ((ww + 2 * f) / 9);
        const on = Math.floor(t * 6 + k) % 2 === 0;
        c.fillStyle = k % 2 ? CYAN : PINK;
        c.globalAlpha = on ? 1 : 0.45;
        c.fillRect(Math.round(lx - px), ry + Math.round(f / 2 - px / 2), px * 2, px);
      }
      c.globalAlpha = 1;
    }
    // jewel corners
    for (const [cx, cy] of [[x0 - 2 * f, top - 2 * f], [x0 + ww, top - 2 * f], [x0 - 2 * f, bottom], [x0 + ww, bottom]]) {
      gem(c, 3, cx - f * 0.5, cy - f * 0.5, 3 * f, kit.dpr);
    }

    const cellX = (col: number) => x0 + col * s;
    const cellY = (row: number) => bottom - (row + 1) * s;
    // the stack; rows 0 and 1 clear, the rest settles two rows down
    const settle = E.inOut(seg(t, SETTLE, SETTLE + 0.22));
    STACK.forEach((line, row) => {
      [...line].forEach((ch, col) => {
        if (ch === '.') return;
        const p = PIECE[ch];
        if (row < 2) {
          if (t >= POP + Math.abs(col - 3.5) * 0.05) return;
          gem(c, p, cellX(col), cellY(row), s, kit.dpr);
          return;
        }
        gem(c, p, cellX(col), cellY(row) + 2 * s * settle, s, kit.dpr);
      });
    });

    // the T piece: falls a row at a time, turns twice (pointing down), slides left, hard-drops
    const BASE: Array<[number, number]> = [[-1, 0], [0, 0], [1, 0], [0, -1]];   // pointing up
    const rot = Math.PI * (E.out(seg(t, TURNS[0], TURNS[0] + 0.12)) * 0.5 + E.out(seg(t, TURNS[1], TURNS[1] + 0.12)) * 0.5);
    const col = 5 - (t >= SLIDES[0] ? 1 : 0) - (t >= SLIDES[1] ? 1 : 0)
      + (t >= SLIDES[0] && t < SLIDES[0] + 0.06 ? 0.3 * (1 - seg(t, SLIDES[0], SLIDES[0] + 0.06)) : 0)
      + (t >= SLIDES[1] && t < SLIDES[1] + 0.06 ? 0.3 * (1 - seg(t, SLIDES[1], SLIDES[1] + 0.06)) : 0);
    const startRow = rows - 2;
    const fallRow = startRow - Math.floor(Math.max(0, t - SPAWN) / 0.24);
    const dropP = E.inOut(seg(t, DROP, LOCK));
    const row = t < DROP ? fallRow : lerp(startRow - Math.floor((DROP - SPAWN) / 0.24), 1, dropP);
    const showPiece = t >= SPAWN && t < POP + 0.2;
    if (showPiece) {
      const pcx = cellX(col) + s / 2, pcy = cellY(row) + s / 2;
      // the landing guide: a glow under the cells it will rest on
      if (t < LOCK) {
        c.fillStyle = 'rgba(255,122,184,0.18)';
        c.fillRect(cellX(col) - s, top, 3 * s, cellY(1) - top);
      }
      // hard-drop trails
      if (t > DROP && t < LOCK + 0.25) {
        const a = 1 - seg(t, LOCK, LOCK + 0.25);
        const ty0 = cellY(startRow - Math.floor((DROP - SPAWN) / 0.24));
        for (const k of [-1, 0, 1]) {
          c.fillStyle = `rgba(255,143,196,${0.35 * a})`;
          c.fillRect(cellX(3 + k) + s * 0.2, ty0, s * 0.6, pcy - ty0);
          c.fillStyle = `rgba(255,255,255,${0.5 * a})`;
          c.fillRect(cellX(3 + k) + s * 0.45, ty0, Math.max(2, s * 0.1), pcy - ty0);
        }
      }
      const alpha = t < LOCK ? 1 : 1 - seg(t, POP, POP + 0.2);
      c.save();
      c.globalAlpha = alpha;
      c.translate(pcx, pcy);
      c.rotate(rot);
      const pop = 1 + 0.25 * (1 - seg(t, SPAWN, SPAWN + 0.15));
      c.scale(pop, pop);
      for (const [dx, dy] of BASE) gem(c, 5, dx * s - s / 2, dy * s - s / 2, s, kit.dpr);
      c.restore();
    }

    // the completed rows flash white, then each gem pops into a ring and rising sparkles
    if (t >= LOCK && t < POP + 0.6) {
      const fl = seg(t, LOCK, LOCK + 0.08) * (1 - seg(t, POP - 0.05, POP + 0.2));
      if (fl > 0) {
        const blink = 0.55 + 0.45 * Math.sin((t - LOCK) * 40);
        c.fillStyle = `rgba(255,244,216,${0.85 * fl * blink})`;
        c.fillRect(x0, cellY(1), ww, 2 * s);
        // the flash spills out of the well on both sides
        c.fillStyle = `rgba(255,230,140,${0.9 * fl})`;
        for (const r of [0, 1]) {
          const ly = cellY(r) + s / 2 - px;
          c.fillRect(x0 - 3 * f - 30 * u * fl, ly, 24 * u, px * 2);
          c.fillRect(x0 + ww + 3 * f + 30 * u * fl, ly, 24 * u, px * 2);
        }
      }
    }
    const rr = introRng(9);
    for (let r = 0; r < 2; r++) for (let k = 0; k < COLS; k++) {
      const t0 = POP + Math.abs(k - 3.5) * 0.05;
      const q = t - t0;
      const ox = rr(), oy = rr(), oz = rr();
      if (q < 0 || q > 0.75) continue;
      const cx = cellX(k) + s / 2, cy = cellY(r) + s / 2;
      // a square ring that grows and fades (pixel look)
      const ring = seg(q, 0, 0.3);
      if (ring < 1) {
        const rs = s * (0.5 + ring * 0.6);
        c.strokeStyle = `rgba(255,255,255,${1 - ring})`;
        c.lineWidth = px;
        c.strokeRect(Math.round(cx - rs / 2), Math.round(cy - rs / 2), Math.round(rs), Math.round(rs));
      }
      // three sparkles rising from each gem
      for (let j = 0; j < 3; j++) {
        const life = 0.55 + oz * 0.2;
        if (q > life) continue;
        const sx = cx + (ox - 0.5 + (j - 1) * 0.35) * s * 1.4 * (q / life + 0.2);
        const sy = cy - (40 + oy * 90 + j * 30) * u * E.out(q / life);
        c.fillStyle = [PINK, '#ffd27a', '#ffffff', CYAN][(k + j + r) % 4];
        const ps = Math.max(2, Math.round(px * 1.6 * (1 - q / life) + px * 0.4));
        c.fillRect(Math.round(sx), Math.round(sy), ps, ps);
      }
    }

    // the next piece already on its way (behind the logo)
    if (t > SETTLE + 0.3) {
      const nr = rows - 1 - Math.floor((t - SETTLE - 0.3) / 0.3);
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) gem(c, 3, cellX(3 + dx), cellY(nr - dy), s, kit.dpr);
    }
    c.restore();
  },
});
