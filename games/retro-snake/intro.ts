// Retro Snake's boot intro (src/core/intro-kit.ts `sceneIntro`): the dark green checkerboard in the
// game's pixel look. The snake slides in cell by cell through the wrapping edge, gulps an apple
// (and grows), turns up and snaps the golden crown in a flash of gold pixels, then slithers on
// behind the Retro Snake logo. Canvas 2D only: hard-edged squares, no images.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const STEP = 0.12;                     // a cell every 0.12 s
const INK = '#06140a';
const APPLE = ['....sll.', '...sll..', '.rrsrrr.', 'rwwrrrrr', 'rwrrrrrr', 'rrrrrrrd', 'rrrrrrdd', '.rrrrdd.', '..rd.d..'];
const APPLE_COL: Record<string, string> = { s: '#6b4423', l: '#5dd84a', r: '#ec3013', w: '#ffb0a0', d: '#9a1c0a' };
const CROWN = ['y...y...y', 'yy.yyy.yy', 'yyyyyyyyy', 'yYyyRyyYy', 'yyyyyyyyy', '.ddddddd.'];
const CROWN_COL: Record<string, string> = { y: '#ffd23f', Y: '#ffffff', R: '#ec3013', d: '#c8961a' };

type Cell = { x: number; y: number };

const mix = (a: number, b: number, k: number): string => {
  const f = (s: number) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k);
  return `rgb(${f(16)},${f(8)},${f(0)})`;
};

function sprite(c: CanvasRenderingContext2D, rows: string[], cols: Record<string, string>, x: number, y: number, p: number, outline = true): void {
  if (outline) {
    c.fillStyle = INK;
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') c.fillRect(x + (i - 1) * p, y + (j - 1) * p, p * 3, p * 3); }));
  }
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    const col = cols[ch];
    if (!col) return;
    c.fillStyle = col;
    c.fillRect(x + i * p, y + j * p, p, p);
  }));
}

/** The head's path: in through the left edge to the apple, up, along to the crown, then on round. */
function buildPath(cols: number, rows: number, land: boolean): { path: Cell[]; apple: Cell; crown: Cell; tApple: number; tCrown: number } {
  const m = Math.floor(rows * (land ? 0.62 : 0.55));
  const apple = { x: Math.min(cols - 7, 10), y: m };
  const crown = { x: Math.min(cols - 2, apple.x + 5), y: m - 3 };
  const path: Cell[] = [];
  let p = { x: -4, y: m };
  const go = (dx: number, dy: number, n: number) => { for (let i = 0; i < n; i++) { p = { x: p.x + dx, y: p.y + dy }; path.push(p); } };
  path.push(p);
  go(1, 0, apple.x + 4);
  go(0, -1, 3);
  go(1, 0, crown.x - apple.x);
  go(0, -1, 2);
  go(-1, 0, 8);
  go(0, 1, 2);
  go(-1, 0, 6);
  go(0, 1, 6);
  const idx = (q: Cell) => path.findIndex((k) => k.x === q.x && k.y === q.y);
  return { path, apple, crown, tApple: idx(apple) * STEP, tCrown: idx(crown) * STEP };
}

export const SNAKE_INTRO = sceneIntro({
  background: '#0f1a12',
  dimColor: '4,10,6',
  scene(c, t, w, h, u) {
    const land = w > h;
    const C = Math.round((land ? 44 : 42) * u);
    const cols = land ? Math.floor((w - 60 * u) / C) : Math.floor((w - 24 * u) / C);
    const rows = Math.floor((h - (land ? 210 : 290) * u) / C);
    const ox = Math.round((w - cols * C) / 2), oy = Math.round(land ? 36 * u : 90 * u);
    const p = Math.max(2, Math.round(C / 10));

    // the room and the checkerboard field with its soft green rim
    c.fillStyle = '#0f1a12'; c.fillRect(-20, -20, w + 40, h + 40);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      c.fillStyle = (x + y) % 2 ? '#16261a' : '#1b2e1f';
      c.fillRect(ox + x * C, oy + y * C, C, C);
    }
    c.strokeStyle = 'rgba(63,191,63,0.55)'; c.lineWidth = Math.max(2, 4 * u);
    c.strokeRect(ox - 5 * u, oy - 5 * u, cols * C + 10 * u, rows * C + 10 * u);

    const { path, apple, crown, tApple, tCrown } = buildPath(cols, rows, land);
    // a few rocks, clear of the snake's way
    const rr = introRng(13);
    for (let i = 0; i < 7; i++) {
      const q = { x: Math.floor(rr() * cols), y: Math.floor(rr() * rows) };
      if (path.some((k) => Math.abs(k.x - q.x) + Math.abs(k.y - q.y) < 2)) continue;
      const x = ox + q.x * C, y = oy + q.y * C;
      c.fillStyle = '#2a1f17'; c.fillRect(x + 1, y + 1, C - 2, C - 2);
      c.fillStyle = '#5a4636'; c.fillRect(x + p * 0.6, y + p * 0.6, C - p * 1.2, C - p * 1.2);
      c.fillStyle = '#8c6e52'; c.fillRect(x + p * 0.6, y + p * 0.6, C - p * 1.2, p * 1.6);
    }

    const step = Math.min(path.length - 1, Math.floor(t / STEP));
    const grown = 7 + (t >= tApple ? 3 : 0) + (t >= tCrown ? 4 : 0);
    const cell = (q: Cell) => ({ x: ox + q.x * C, y: oy + q.y * C });
    const inField = (q: Cell) => q.x >= 0 && q.x < cols && q.y >= 0 && q.y < rows;

    // the apple, bobbing, and the crown, glinting (until eaten)
    const ap = Math.max(2, Math.round(C / 8));
    if (t < tApple) {
      const a = cell(apple), bob = Math.round(Math.sin(t * 6) * 1.2) * ap * 0.5;
      sprite(c, APPLE, APPLE_COL, a.x + (C - 8 * ap) / 2, a.y + (C - 9 * ap) / 2 + bob, ap);
    }
    if (t < tCrown) {
      const k = cell(crown), cp = Math.max(2, Math.round(C / 7));
      const appear = E.outBack(seg(t, 0.9, 1.3));
      if (appear > 0) {
        c.save(); c.translate(k.x + C / 2, k.y + C / 2); c.scale(appear, appear);
        sprite(c, CROWN, CROWN_COL, -4.5 * cp, -3 * cp, cp);
        c.restore();
        if (Math.sin(t * 7) > 0.6) { c.fillStyle = '#ffffff'; c.fillRect(k.x + C * 0.8, k.y + C * 0.05, p, p * 3); c.fillRect(k.x + C * 0.8 - p, k.y + C * 0.05 + p, p * 3, p); }
      }
    }

    // the snake: tail to head, a lime-to-forest gradient, the head flashes gold after the crown
    const body: Cell[] = [];
    for (let i = 0; i < grown && step - i >= 0; i++) body.push(path[step - i]);
    const goldFlash = t >= tCrown && t < tCrown + 0.4 && Math.floor((t - tCrown) * 14) % 2 === 0;
    for (let i = body.length - 1; i >= 0; i--) {
      const q = body[i];
      if (!inField(q)) continue;
      const { x, y } = cell(q);
      const f = i / Math.max(1, grown - 1);
      const inset = Math.round(i === 0 ? p * 0.3 : p * (0.7 + f * 0.9));
      c.fillStyle = INK; c.fillRect(x + inset - p * 0.5, y + inset - p * 0.5, C - inset * 2 + p, C - inset * 2 + p);
      c.fillStyle = goldFlash ? (i % 2 ? '#ffd23f' : '#fff2a0') : mix(0x9dff6a, 0x1f7a2e, f);
      c.fillRect(x + inset, y + inset, C - inset * 2, C - inset * 2);
      c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(x + inset + p, y + inset + p * 0.5, C - inset * 2 - p * 2, p);
      // a joint to the next segment so the body reads as one
      const n = body[i + 1];
      if (n && inField(n) && Math.abs(n.x - q.x) + Math.abs(n.y - q.y) === 1) {
        const jx = Math.min(x, ox + n.x * C), jy = Math.min(y, oy + n.y * C);
        c.fillStyle = goldFlash ? '#ffd23f' : mix(0x9dff6a, 0x1f7a2e, f);
        if (n.x !== q.x) c.fillRect(jx + C - inset, y + inset + p, inset * 2, C - inset * 2 - p * 2);
        else c.fillRect(x + inset + p, jy + C - inset, C - inset * 2 - p * 2, inset * 2);
      }
    }
    // the head's eyes look the way it is going, a flick of tongue now and then
    const hd = body[0], nx = path[Math.min(path.length - 1, step + 1)];
    if (hd && inField(hd)) {
      const d = { x: Math.sign(nx.x - hd.x) || 1, y: Math.sign(nx.y - hd.y) };
      if (nx === hd) { d.x = 1; d.y = 0; }
      const { x, y } = cell(hd), cx = x + C / 2, cy = y + C / 2;
      for (const s of [-1, 1]) {
        const ex = cx + d.x * C * 0.16 - d.y * C * 0.2 * s, ey = cy + d.y * C * 0.16 + d.x * C * 0.2 * s;
        c.fillStyle = '#ffffff'; c.fillRect(Math.round(ex - p * 1.5), Math.round(ey - p * 1.5), p * 3, p * 3);
        c.fillStyle = '#000000'; c.fillRect(Math.round(ex - p * 0.75 + d.x * p * 0.75), Math.round(ey - p * 0.75 + d.y * p * 0.75), Math.ceil(p * 1.5), Math.ceil(p * 1.5));
      }
      if (Math.floor(t * 4) % 3 === 0) {
        c.fillStyle = '#ec3013';
        const tx = cx + d.x * C * 0.5, ty = cy + d.y * C * 0.5;
        const bx = Math.round(tx - p / 2 + (d.x > 0 ? p : d.x < 0 ? -p * 3 : 0)), by = Math.round(ty - p / 2 + (d.y > 0 ? p : d.y < 0 ? -p * 3 : 0));
        c.fillRect(bx, by, p + Math.abs(d.x) * p * 2, p + Math.abs(d.y) * p * 2);
        // the fork
        const fx = tx + d.x * p * 3.5, fy = ty + d.y * p * 3.5;
        c.fillRect(Math.round(fx - p / 2 - d.y * p), Math.round(fy - p / 2 - d.x * p), p, p);
        c.fillRect(Math.round(fx - p / 2 + d.y * p), Math.round(fy - p / 2 + d.x * p), p, p);
      }
    }

    // the gulps: a ring of pixels for the apple, a gold burst and a flash for the crown
    const burst = (q: Cell, t0: number, cols2: string[], n: number, reach: number) => {
      const k = seg(t, t0, t0 + 0.55);
      if (k <= 0 || k >= 1) return;
      const { x, y } = cell(q), cx = x + C / 2, cy = y + C / 2;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, d = reach * E.out(k);
        c.fillStyle = cols2[i % cols2.length];
        c.fillRect(Math.round((cx + Math.cos(a) * d) / p) * p, Math.round((cy + Math.sin(a) * d) / p) * p, p * 2, p * 2);
      }
    };
    burst(apple, tApple, ['#ec3013', '#ffb0a0', '#5dd84a'], 12, C * 1.6);
    burst(crown, tCrown, ['#ffd23f', '#ffffff', '#c8961a'], 20, C * 3);
    burst(crown, tCrown + 0.12, ['#fff2a0'], 12, C * 1.8);
    const fl = seg(t, tCrown, tCrown + 0.3);
    if (fl > 0 && fl < 1) { c.fillStyle = `rgba(255,226,120,${0.3 * (1 - fl)})`; c.fillRect(-20, -20, w + 40, h + 40); }
  },
});
