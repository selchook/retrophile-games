// Mine Sweeper's boot intro (src/core/intro-kit.ts `sceneIntro`): the minefield in the game's pixel
// look. The indigo covers pop in row by row, the gold cursor glides to a square and presses it, the
// opening floods across the field in a ripple of numbers, a flag drops onto a mine with a bounce
// and one more square is read open; then the logo lands. Hard pixels on a 2D canvas, the game's
// own colours and number palette (theme.ts), nothing loaded.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { NUM_COLORS } from './theme';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const INDIGO = '#4c54a6', COVER_HI = '#8c95e8', COVER_LO = '#1b1e3d', COVER_DK = '#2c3170', FLOOR = '#1a1c33';
const RIM = '#6a73c4', GOLD = '#ffd23f', RED = '#ec3013', INK = '#07081a';

const CLICK = 1.48;      // the first square pressed
const FLAG = 2.42;       // the flag lands
const SECOND = 2.86;     // a second square read open

/** 3×5 pixel digits. */
const DIGITS: Record<number, string[]> = {
  1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['###', '..#', '###', '#..', '###'], 3: ['###', '..#', '###', '..#', '###'],
  4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '###', '..#', '###'], 6: ['###', '#..', '###', '#.#', '###'],
  7: ['###', '..#', '..#', '..#', '..#'], 8: ['###', '#.#', '###', '#.#', '###'],
};

interface Field {
  cols: number; rows: number;
  mine: boolean[]; num: number[];
  /** When each square opens (Infinity: stays covered). */
  open: number[];
  click: number; flag: number; second: number;
}

const fields = new Map<string, Field>();
/** The field for a size: mines kept clear of the first click, its flood and the flag picked from it. */
function field(cols: number, rows: number): Field {
  const key = `${cols}x${rows}`;
  const hit = fields.get(key);
  if (hit) return hit;
  const n = cols * rows;
  const cr = Math.floor(rows / 2), cc = Math.floor(cols / 2) - 1;
  const click = cr * cols + cc;
  const r = introRng(cols * 31 + rows * 7);
  const mine = Array.from({ length: n }, (_, i) => {
    const y = Math.floor(i / cols), x = i % cols;
    if (Math.max(Math.abs(y - cr), Math.abs(x - cc)) <= (cols > rows ? 2 : 1)) return false;
    return r() < (cols > rows ? 0.15 : 0.19);
  });
  const nb = (i: number): number[] => {
    const y = Math.floor(i / cols), x = i % cols, out: number[] = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const yy = y + dy, xx = x + dx;
      if (yy >= 0 && yy < rows && xx >= 0 && xx < cols) out.push(yy * cols + xx);
    }
    return out;
  };
  const num = mine.map((_, i) => nb(i).filter((j) => mine[j]).length);
  // the flood from the click: zeros spread, numbers stop it; each square opens by its distance
  const open = new Array<number>(n).fill(Infinity);
  const dist = new Array<number>(n).fill(-1);
  dist[click] = 0;
  const q = [click];
  while (q.length) {
    const i = q.shift()!;
    if (num[i] !== 0) continue;
    for (const j of nb(i)) if (dist[j] < 0 && !mine[j]) { dist[j] = dist[i] + 1; q.push(j); }
  }
  dist.forEach((d, i) => { if (d >= 0) open[i] = CLICK + 0.06 + d * 0.055; });
  // the flag: a mine touching the flood, nearest the click; the second square: a covered safe one next to it
  const near = (i: number) => Math.hypot(Math.floor(i / cols) - cr, (i % cols) - cc);
  const edge = (i: number) => nb(i).some((j) => open[j] < Infinity);
  const flags = mine.map((m, i) => (m && edge(i) ? i : -1)).filter((i) => i >= 0).sort((a, b) => near(a) - near(b));
  const flag = flags[0] ?? 0;
  const seconds = mine.map((m, i) => (!m && open[i] === Infinity && edge(i) ? i : -1)).filter((i) => i >= 0)
    .sort((a, b) => Math.hypot(Math.floor(a / cols) - Math.floor(flag / cols), (a % cols) - (flag % cols)) - Math.hypot(Math.floor(b / cols) - Math.floor(flag / cols), (b % cols) - (flag % cols)));
  const second = seconds[0] ?? click;
  open[second] = Math.min(open[second], SECOND);
  const f: Field = { cols, rows, mine, num, open, click, flag, second };
  fields.set(key, f);
  return f;
}

/** The classic hard bevel: light top and left, dark bottom and right (inverted when sunk). */
function bevel(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, b: number, light: string, dark: string, sunk = false): void {
  const [tl, br] = sunk ? [dark, light] : [light, dark];
  c.fillStyle = tl;
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w - b, y + b); c.lineTo(x + b, y + b); c.lineTo(x + b, y + h - b); c.lineTo(x, y + h); c.closePath(); c.fill();
  c.fillStyle = br;
  c.beginPath(); c.moveTo(x + w, y + h); c.lineTo(x, y + h); c.lineTo(x + b, y + h - b); c.lineTo(x + w - b, y + h - b); c.lineTo(x + w - b, y + b); c.lineTo(x + w, y); c.closePath(); c.fill();
}

function cover(c: CanvasRenderingContext2D, x: number, y: number, s: number, sunk: boolean): void {
  const b = Math.max(2, Math.round(s * 0.1));
  c.fillStyle = COVER_LO; c.fillRect(x, y, s, s);
  c.fillStyle = INDIGO; c.fillRect(x + 1, y + 1, s - 2, s - 2);
  bevel(c, x + 1, y + 1, s - 2, s - 2, b, COVER_HI, COVER_DK, sunk);
}

function digit(c: CanvasRenderingContext2D, n: number, cx: number, cy: number, q: number): void {
  const rows = DIGITS[n];
  if (!rows) return;
  const x0 = Math.round(cx - 1.5 * q), y0 = Math.round(cy - 2.5 * q);
  for (const [col, off] of [['#000000', 1], [NUM_COLORS[n], 0]] as const) {
    c.fillStyle = col;
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === '#') c.fillRect(x0 + i * q + off * Math.max(1, Math.round(q / 2)), y0 + j * q + off * Math.max(1, Math.round(q / 2)), q, q); }));
  }
}

/** A pixel flag on its pole, in a 16p box at (x, y) (the theme's). */
function flag(c: CanvasRenderingContext2D, x: number, y: number, p: number): void {
  c.fillStyle = RED;
  for (const [i, j, w] of [[5, 2, 5], [5, 3, 6], [5, 4, 7], [5, 5, 6], [5, 6, 5]]) c.fillRect(x + i * p, y + j * p, w * p, p);
  c.fillStyle = GOLD; c.fillRect(x + 4 * p, y + 2 * p, p, 10 * p);
  c.fillStyle = '#f3f2f2'; c.fillRect(x + 2 * p, y + 12 * p, 6 * p, p); c.fillRect(x + p, y + 13 * p, 8 * p, p);
}

export const SWEEPER_INTRO = sceneIntro({
  background: '#07081a',
  dimColor: '5,6,18',
  scene(c, t, w, h, u) {
    const portrait = h > w;
    // the night behind the field: a dark gradient of hard bands and drifting pixel stars
    const bands = ['#07081a', '#0a0b22', '#0d0f2a', '#111433', '#14173b'];
    bands.forEach((col, i) => { c.fillStyle = col; c.fillRect(0, Math.floor((h * i) / bands.length), w, Math.ceil(h / bands.length) + 1); });
    const sr = introRng(9);
    const px = Math.max(2, Math.round(3 * u));
    for (let i = 0; i < 60; i++) {
      const x = Math.round((sr() * w + t * 10 * u * (0.5 + sr())) % w), y = Math.round(sr() * h);
      c.fillStyle = sr() < 0.3 ? '#8c95e8' : '#3a4080';
      c.fillRect(x - (x % px), y - (y % px), px, px);
    }

    const cols = portrait ? 8 : 12, rows = portrait ? 11 : 6;
    const s = Math.floor(portrait ? Math.min(78 * u, (w - 80 * u) / cols, (h * 0.58) / rows) : Math.min(58 * u, (h * 0.52) / rows));
    const F = field(cols, rows);
    const fw = s * cols, fh = s * rows;
    const x0 = Math.round(w / 2 - fw / 2), y0 = Math.round((portrait ? h * 0.42 : h * 0.4) - fh / 2);
    const fr = Math.max(4, Math.round(s * 0.12));
    // the field's frame
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(x0 - fr * 2 + fr, y0 - fr * 2 + fr * 1.5, fw + fr * 4, fh + fr * 4);
    c.fillStyle = INK; c.fillRect(x0 - fr * 2, y0 - fr * 2, fw + fr * 4, fh + fr * 4);
    c.fillStyle = RIM; c.fillRect(x0 - fr, y0 - fr, fw + fr * 2, fh + fr * 2);
    bevel(c, x0 - fr, y0 - fr, fw + fr * 2, fh + fr * 2, Math.max(2, Math.round(fr / 2)), COVER_HI, COVER_LO);
    c.fillStyle = '#0b0c1a'; c.fillRect(x0, y0, fw, fh);

    const q = Math.max(2, Math.round(s / 9));
    const cellXY = (i: number) => [x0 + (i % cols) * s, y0 + Math.floor(i / cols) * s] as const;
    for (let i = 0; i < cols * rows; i++) {
      const [x, y] = cellXY(i);
      const col = i % cols, row = Math.floor(i / cols);
      const pop = seg(t, 0.12 + (col + row) * 0.035, 0.32 + (col + row) * 0.035);
      if (t >= F.open[i]) {
        c.fillStyle = FLOOR; c.fillRect(x + 1, y + 1, s - 2, s - 2);
        c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x + 1, y + 1, s - 2, Math.max(1, Math.round(s * 0.06)));
        const age = t - F.open[i];
        const n = F.num[i];
        if (n > 0) {
          const bounce = age < 0.18 ? Math.round(-Math.sin((age / 0.18) * Math.PI) * q * 1.5) : 0;
          digit(c, n, x + s / 2, y + s / 2 + bounce, q);
        }
        // the flash of a square opening
        if (age < 0.16) {
          const k = 1 - age / 0.16, inset = Math.round((s / 2) * (1 - k));
          c.fillStyle = `rgba(255,255,255,${0.75 * k})`; c.fillRect(x + inset, y + inset, s - inset * 2, s - inset * 2);
        }
        continue;
      }
      if (pop <= 0) continue;
      // covers pop in, row by row; a press sinks the cover under the cursor
      const sunk = (i === F.click && t > CLICK - 0.08) || (i === F.second && t > SECOND - 0.08);
      if (pop < 1) {
        const k = E.outBack(pop), ss = Math.max(2, Math.round(s * k));
        cover(c, Math.round(x + (s - ss) / 2), Math.round(y + (s - ss) / 2), ss, false);
      } else cover(c, x, y, s, sunk);
      if (i === F.flag && t > FLAG - 0.25) {
        const fp = seg(t, FLAG - 0.25, FLAG);
        const drop = fp < 1 ? Math.round(-(1 - fp) * (1 - fp) * s * 1.2) : Math.round(-Math.abs(Math.sin(seg(t, FLAG, FLAG + 0.3) * Math.PI * 2)) * (1 - seg(t, FLAG, FLAG + 0.3)) * s * 0.2);
        const p = Math.max(1, Math.round(s / 18));
        flag(c, x + Math.round((s - 16 * p) / 2) + p, y + Math.round((s - 16 * p) / 2) + drop, p);
      }
    }
    // pixel sparks off the flood and the flag
    const burst = (x: number, y: number, at: number, seed: number, cols2: string[]) => {
      const a = t - at;
      if (a < 0 || a > 0.5) return;
      const r = introRng(seed);
      for (let k = 0; k < 6; k++) {
        const ang = r() * Math.PI * 2, v = (60 + r() * 120) * u;
        c.fillStyle = cols2[k % cols2.length];
        const pp = Math.max(2, Math.round(q * (1 - a / 0.5) * 1.2));
        c.fillRect(Math.round(x + Math.cos(ang) * v * a), Math.round(y + Math.sin(ang) * v * a), pp, pp);
      }
    };
    for (let i = 0; i < cols * rows; i++) {
      if (F.open[i] === Infinity || (i * 7) % 3) continue;
      const [x, y] = cellXY(i);
      burst(x + s / 2, y + s / 2, F.open[i], i + 3, ['#3ee6ff', '#ffffff', '#5dff7a']);
    }
    const [fx, fy] = cellXY(F.flag);
    burst(fx + s / 2, fy + s / 2, FLAG, 77, [RED, GOLD, '#ffffff']);
    burst(fx + s / 2, fy + s / 2, FLAG + 0.04, 78, [RED, GOLD]);

    // the ripple of the flood: a gold square ring spreading from the click
    const [kx, ky] = cellXY(F.click);
    const rp = seg(t, CLICK, CLICK + 0.7);
    if (rp > 0 && rp < 1) {
      const rr = Math.round(lerp(s * 0.5, Math.max(fw, fh) * 0.75, E.out(rp)));
      c.strokeStyle = `rgba(255,210,63,${0.8 * (1 - rp)})`; c.lineWidth = Math.max(2, Math.round(q * 1.2));
      c.strokeRect(kx + s / 2 - rr, ky + s / 2 - rr, rr * 2, rr * 2);
    }

    // the gold cursor: glides in, presses, goes to the flag, then to the second square
    const [sx, sy] = cellXY(F.second);
    const start: [number, number] = [x0 + fw + s, y0 - s];
    let cxp: number, cyp: number;
    if (t < 1.42) { const p = E.inOut(seg(t, 0.95, 1.38)); cxp = lerp(start[0], kx, p); cyp = lerp(start[1], ky, p); }
    else if (t < 2.4) { const p = E.inOut(seg(t, 1.8, 2.12)); cxp = lerp(kx, fx, p); cyp = lerp(ky, fy, p); }
    else { const p = E.inOut(seg(t, 2.5, 2.8)); cxp = lerp(fx, sx, p); cyp = lerp(fy, sy, p); }
    if (t > 0.9) {
      const press = [CLICK, FLAG - 0.25, SECOND].some((a) => t > a - 0.1 && t < a + 0.05);
      const g = press ? Math.round(q * 0.6) : 0;
      const b = Math.max(3, Math.round(q * 1.3));
      const x = Math.round(cxp) + g, y = Math.round(cyp) + g, ss = s - g * 2;
      c.fillStyle = INK;
      c.fillRect(x - b - 1, y - b - 1, ss + 2 * b + 2, b + 2); c.fillRect(x - b - 1, y + ss - 1, ss + 2 * b + 2, b + 2);
      c.fillRect(x - b - 1, y - b - 1, b + 2, ss + 2 * b + 2); c.fillRect(x + ss - 1, y - b - 1, b + 2, ss + 2 * b + 2);
      c.fillStyle = GOLD;
      c.fillRect(x - b, y - b, ss + 2 * b, b); c.fillRect(x - b, y + ss, ss + 2 * b, b);
      c.fillRect(x - b, y - b, b, ss + 2 * b); c.fillRect(x + ss, y - b, b, ss + 2 * b);
    }

    // the field cleared well: gold pixels twinkling over the opened floor
    if (t > SECOND + 0.15) {
      const r = introRng(123);
      for (let k = 0; k < 18; k++) {
        const i = Math.floor(r() * cols * rows);
        if (F.open[i] === Infinity) continue;
        const [x, y] = cellXY(i);
        const tw = Math.sin(t * 7 + k * 1.7);
        if (tw < 0.4) continue;
        const pp = Math.max(2, Math.round(q * tw));
        c.fillStyle = k % 2 ? GOLD : '#ffffff';
        c.fillRect(Math.round(x + r() * s), Math.round(y + r() * s), pp, pp);
      }
    }
  },
});
