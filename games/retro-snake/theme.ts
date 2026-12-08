// Retro Snake's menu theme (src/core/menu-theme.ts): a green-phosphor arcade cabinet in the game's
// own retro look (Press Start 2P, with the house's full-height Turkish İ, Ö and Ü in front of it)
// and colours: the snake's lime-to-forest gradient, the field's dark checkerboard, the apple's red
// and the golden crown. The buttons are snake bodies with stepped pixel corners and hard bevels,
// segment seams and a scale checker across them, and the big ones look ahead with a pair of pixel
// eyes; a pixel snake slithers round the screen with an apple in each corner, the how-to glows
// on a checkerboard LCD in a moss-green bezel, and a coiled pixel snake flicks its tongue at an
// apple behind the logo. Hard edges, no blur: every piece is painted once on a canvas under the
// Ayvago intro; nothing here runs in play.
import { COLORS, shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

const LIME = 0x9dff6a, GREEN = 0x3fbf3f, FOREST = 0x1f7a2e, MOSS = 0x2c5a36, FIELD = 0x16261a, FIELD2 = 0x1b2e1f;
const GOLD = 0xffd23f, RED = 0xec3013;
const INK = '#06140a';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
const mix = (a: number, b: number, k: number): number => {
  const f = (s: number) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k);
  return (f(16) << 16) | (f(8) << 8) | f(0);
};

// ------------------------------------------------------------------ pixel art

/** A pixel apple, 8 x 9 cells: s stem, l leaf, r red, w shine, d shadow. */
const APPLE = ['....sll.', '...sll..', '.rrsrrr.', 'rwwrrrrr', 'rwrrrrrr', 'rrrrrrrd', 'rrrrrrdd', '.rrrrdd.', '..rd.d..'];
const APPLE_COL: Record<string, string> = { s: '#6b4423', l: '#5dd84a', r: '#ec3013', w: '#ffb0a0', d: '#9a1c0a' };

/** Draws a coloured pixel sprite with `p` px cells, its top-left at (x, y). */
function sprite(c: CanvasRenderingContext2D, rows: string[], cols: Record<string, string>, x: number, y: number, p: number): void {
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    const col = cols[ch];
    if (!col) return;
    c.fillStyle = col;
    c.fillRect(x + i * p, y + j * p, p, p);
  }));
}

/** The same sprite as a solid silhouette (for outlines). */
function silhouette(c: CanvasRenderingContext2D, rows: string[], x: number, y: number, p: number, color: string): void {
  c.fillStyle = color;
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') c.fillRect(x + i * p, y + j * p, p, p); }));
}

/** A rectangle with stepped pixel corners of `k` px. */
function chamfer(x: number, y: number, w: number, h: number, k: number): Path2D {
  const p = new Path2D(), s = k / 2;
  p.moveTo(x + k, y); p.lineTo(x + w - k, y); p.lineTo(x + w - k, y + s); p.lineTo(x + w - s, y + s); p.lineTo(x + w - s, y + k); p.lineTo(x + w, y + k);
  p.lineTo(x + w, y + h - k); p.lineTo(x + w - s, y + h - k); p.lineTo(x + w - s, y + h - s); p.lineTo(x + w - k, y + h - s); p.lineTo(x + w - k, y + h);
  p.lineTo(x + k, y + h); p.lineTo(x + k, y + h - s); p.lineTo(x + s, y + h - s); p.lineTo(x + s, y + h - k); p.lineTo(x, y + h - k);
  p.lineTo(x, y + k); p.lineTo(x + s, y + k); p.lineTo(x + s, y + s); p.lineTo(x + k, y + s); p.closePath();
  return p;
}

/** CRT scan lines over the current clip: a dark line every `gap` px. */
function scanlines(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, gap: number, a: number): void {
  c.fillStyle = `rgba(0,0,0,${a})`;
  for (let yy = y + gap - 1; yy < y + h; yy += gap) c.fillRect(x, yy, w, 1);
}

/** The field's checkerboard in a box. */
function checker(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cell: number, a = 1): void {
  for (let j = 0; j * cell < h; j++) for (let i = 0; i * cell < w; i++) {
    c.fillStyle = rgba((i + j) % 2 ? FIELD : FIELD2, a);
    c.fillRect(x + i * cell, y + j * cell, Math.min(cell, w - i * cell), Math.min(cell, h - j * cell));
  }
}

/** One snake segment: a stepped square with a lit top and a dark underside, as the game draws it. */
function segment(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: number, outline = true): void {
  const k = Math.max(2, Math.round(s * 0.22));
  if (outline) { c.fillStyle = INK; c.fill(chamfer(x - 2, y - 2, s + 4, s + 4, k + 1)); }
  c.fillStyle = rgba(col); c.fill(chamfer(x, y, s, s, k));
  c.fillStyle = rgba(shadeColor(col, 0.35)); c.fillRect(x + k, y + 2, s - 2 * k, Math.max(2, Math.round(s * 0.14)));
  c.fillStyle = rgba(shadeColor(col, -0.35)); c.fillRect(x + k, y + s - Math.max(2, Math.round(s * 0.14)) - 1, s - 2 * k, Math.max(2, Math.round(s * 0.14)));
}

/** The snake's pair of eyes looking right, on a head of height h whose eye line is x, centre y. */
function eyes(c: CanvasRenderingContext2D, x: number, y: number, h: number): void {
  const e = Math.round(h * 0.18), pu = Math.round(h * 0.09);
  for (const dy of [-1, 1]) {
    const ex = Math.round(x - e / 2), ey = Math.round(y + dy * h * 0.2 - e / 2);
    c.fillStyle = INK; c.fillRect(ex - 2, ey - 2, e + 4, e + 4);
    c.fillStyle = '#ffffff'; c.fillRect(ex, ey, e, e);
    c.fillStyle = '#000000'; c.fillRect(ex + e - pu - Math.round(e * 0.15), ey + Math.round((e - pu) / 2), pu, pu);
  }
}

// ------------------------------------------------------------------ the skin

/**
 * The snake key: a face in the piece's colour inside stepped pixel corners and an ink outline,
 * a hard bevel (light top and left bands, dark bottom and right), segment seams and a faint scale
 * checker; a press inverts the bevel and sinks the face. Big keys are a snake's head looking
 * right (two pixel eyes and a forked tongue at the end). Hover wears a gold rim, the chosen
 * switch segment a lime one, a disabled key is slate. The track is a strip of the checkerboard
 * field, the board an LCD panel.
 */
const snakePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const k = Math.max(6, Math.min(14, Math.round(h * 0.16)));
  if (kind === 'track' || kind === 'board') {
    c.fillStyle = INK; c.fill(chamfer(-3, -3, w + 6, h + 6, k + 2));
    const face = chamfer(0, 0, w, h, k);
    c.fillStyle = rgba(FIELD); c.fill(face);
    c.save(); c.clip(face);
    checker(c, 0, 0, w, h, Math.max(10, Math.round(h / 4)));
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(0, 0, w, 5); c.fillRect(0, 0, 4, h);
    c.fillStyle = rgba(LIME, 0.5); c.fillRect(0, h - 3, w, 3);
    scanlines(c, 0, 0, w, h, 4, 0.22);
    c.restore();
    return;
  }
  const col = off ? 0x3a4a40 : o.color;
  const dy = down ? 3 : 0;
  const big = kind === 'button' && w >= 260 && h >= 70 && !off;
  // a forked tongue flicking out of the big key's head (drawn first: the head covers its root)
  if (big) {
    const ty = dy + h / 2, tp = Math.max(3, Math.round(h / 22));
    c.fillStyle = rgba(RED); c.fillRect(w - 6, ty - tp / 2, 12, tp);
    c.fillRect(w + 6, ty - tp * 1.5, tp, tp); c.fillRect(w + 6, ty + tp / 2, tp, tp);
  }
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(chamfer(3, 7, w, h, k));
  c.fillStyle = INK; c.fill(chamfer(-3, -3 + dy, w + 6, h + 6, k + 2));
  const face = chamfer(0, dy, w, h, k);
  c.fillStyle = rgba(col); c.fill(face);
  c.save(); c.clip(face);
  // the scales: a faint checker of a lighter tone
  const sc = Math.max(8, Math.round(h / 6));
  c.fillStyle = rgba(shadeColor(col, 0.14), 0.55);
  for (let j = 0; j * sc < h; j++) for (let i = 0; i * sc < w; i++) if ((i + j) % 2) c.fillRect(i * sc, dy + j * sc, sc, sc);
  // segment seams across the body, as the game's snake is a row of cells
  if (kind === 'button' && w > h * 1.6) {
    const seg = h * 0.9;
    c.fillStyle = rgba(shadeColor(col, -0.45), 0.6);
    const end = big ? w - h * 0.62 : w;
    for (let x = seg; x < end - seg * 0.4; x += seg) c.fillRect(Math.round(x), dy, 3, h);
    if (big) c.fillRect(Math.round(end), dy, 3, h);
  }
  // the head: the last cell of a big key, a shade brighter
  if (big) { c.fillStyle = rgba(shadeColor(col, 0.2), 0.7); c.fillRect(Math.round(w - h * 0.62), dy, Math.round(h * 0.62), h); }
  const b = Math.max(4, Math.round(h * 0.08));
  const light = rgba(shadeColor(col, 0.42)), dark = rgba(shadeColor(col, -0.5));
  c.fillStyle = down ? dark : light; c.fillRect(0, dy, w, b); c.fillRect(0, dy, b, h);
  c.fillStyle = down ? light : dark; c.fillRect(0, dy + h - b - 2, w, b + 2); c.fillRect(w - b, dy, b, h);
  if (!off) { c.fillStyle = rgba(shadeColor(col, 0.22)); c.fillRect(b + 4, dy + b + 3, w - 2 * b - 8, 3); }
  scanlines(c, 0, dy, w, h, 4, 0.08);
  c.restore();
  if (big) eyes(c, w - b - h * 0.22, dy + h / 2, h);
  if (over || on) {
    c.lineWidth = 5; c.strokeStyle = rgba(over ? P.trim : LIME); c.stroke(chamfer(-1.5, -1.5 + dy, w + 3, h + 3, k + 1));
  }
};

/** The how-to card and the pause and result screens' card: a checkerboard LCD in a moss bezel. */
const lcdCard: NotesPainter = (c, w, h) => {
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(chamfer(6, 10, w, h, 18));
  c.fillStyle = INK; c.fill(chamfer(0, 0, w, h, 18));
  c.fillStyle = rgba(MOSS); c.fill(chamfer(4, 4, w - 8, h - 8, 16));
  c.fillStyle = rgba(shadeColor(MOSS, 0.3)); c.fillRect(14, 6, w - 28, 3);
  c.fillStyle = rgba(shadeColor(MOSS, -0.4)); c.fillRect(14, h - 9, w - 28, 3);
  const screen = chamfer(12, 12, w - 24, h - 24, 12);
  c.fillStyle = 'rgba(6,14,9,0.97)'; c.fill(screen);
  c.save(); c.clip(screen);
  checker(c, 12, 12, w - 24, h - 24, 32, 0.55);
  const glow = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h) * 0.6);
  glow.addColorStop(0, rgba(LIME, 0.08)); glow.addColorStop(1, rgba(LIME, 0));
  c.fillStyle = glow; c.fillRect(12, 12, w - 24, h - 24);
  scanlines(c, 12, 12, w - 24, h - 24, 3, 0.35);
  c.restore();
  c.lineWidth = 2; c.strokeStyle = rgba(LIME, 0.7); c.stroke(chamfer(15, 15, w - 30, h - 30, 10));
  // an apple in each top corner of the screen (the text keeps the rest)
  sprite(c, APPLE, APPLE_COL, 24, 22, 2);
  sprite(c, APPLE, APPLE_COL, w - 24 - 16, 22, 2);
};

/** The emblem: a coiled pixel snake flicking its tongue at an apple. */
export function snakeEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  const halo = c.createRadialGradient(size / 2, size * 0.45, 6 * u, size / 2, size * 0.45, 100 * u);
  halo.addColorStop(0, 'rgba(157,255,106,0.4)'); halo.addColorStop(1, 'rgba(157,255,106,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  const s = Math.round(24 * u), g = Math.round(27 * u);
  const x0 = Math.round(size / 2 - 3.5 * g), y0 = Math.round(size * 0.16);
  // tail to head: an S coil, the head on the top row looking right at the apple
  const path = [[0, 5], [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [5, 4], [5, 3], [4, 3], [3, 3], [2, 3], [1, 3], [1, 2], [1, 1], [2, 1], [3, 1], [4, 1]];
  const n = path.length;
  // the body joints first (filling the gaps between cells), then the cells
  for (let i = 0; i < n - 1; i++) {
    const [ax, ay] = path[i], [bx, by] = path[i + 1];
    const col = mix(FOREST, LIME, (i + 0.5) / (n - 1));
    c.fillStyle = INK;
    c.fillRect(x0 + Math.min(ax, bx) * g - 2, y0 + Math.min(ay, by) * g - 2, Math.abs(ax - bx) * g + s + 4, Math.abs(ay - by) * g + s + 4);
    c.fillStyle = rgba(col);
    c.fillRect(x0 + Math.min(ax, bx) * g + 3 * u, y0 + Math.min(ay, by) * g + 3 * u, Math.abs(ax - bx) * g + s - 6 * u, Math.abs(ay - by) * g + s - 6 * u);
  }
  path.forEach(([px, py], i) => segment(c, x0 + px * g, y0 + py * g, s, mix(FOREST, LIME, i / (n - 1)), false));
  // the head: a bit bigger, eyes and a forked tongue
  const [hx, hy] = path[n - 1];
  const HX = x0 + hx * g - 3 * u, HY = y0 + hy * g - 3 * u, HS = s + 6 * u;
  c.fillStyle = INK; c.fill(chamfer(HX - 3 * u, HY - 3 * u, HS + 6 * u, HS + 6 * u, 7 * u));
  segment(c, HX, HY, HS, LIME, false);
  const p = Math.max(2, Math.round(3 * u));
  for (const dy of [-1, 1]) {
    const ex = HX + HS * 0.55, ey = HY + HS / 2 + dy * HS * 0.24 - p;
    c.fillStyle = '#ffffff'; c.fillRect(ex, ey, p * 2.4, p * 2.4);
    c.fillStyle = '#000000'; c.fillRect(ex + p * 1.2, ey + p * 0.6, p * 1.2, p * 1.2);
  }
  const ty = HY + HS / 2;
  c.fillStyle = rgba(RED);
  c.fillRect(HX + HS + 2 * u, ty - 2 * u, 16 * u, 4 * u);
  c.fillRect(HX + HS + 16 * u, ty - 7 * u, 4 * u, 5 * u);
  c.fillRect(HX + HS + 16 * u, ty + 2 * u, 4 * u, 5 * u);
  // the apple it is after, outlined in ink
  const ap = Math.round(5 * u), ax = Math.round(HX + HS + 26 * u), ay = Math.round(y0 + 0.2 * g);
  for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) silhouette(c, APPLE, ax + ox * 3 * u, ay + oy * 3 * u, ap, INK);
  sprite(c, APPLE, APPLE_COL, ax, ay, ap);
  // a golden crown sparkle above
  c.fillStyle = rgba(GOLD);
  for (const [dx, dy] of [[0, 0], [-8, 8], [8, 8], [0, 16]]) c.fillRect(ax + 18 * u + dx * u, ay - 22 * u + dy * u, 4 * u, 4 * u);
}

/** Round the screen: a pixel snake slithering along a strip of the field, an apple in each corner. */
const SLITHER: BorderStyle = {
  thick: 24,
  inset: 6,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 0, len, thick);
    checker(c, 0, 2, len, thick - 4, 10);
    c.fillStyle = rgba(LIME, 0.6); c.fillRect(0, thick - 3, len, 2);
    // the body: a wave of segments, bright and dark in turn, rising and falling a cell
    const s = 12;
    for (let x = 30, i = 0; x < len - 42; x += 14, i++) {
      const y = 6 + (Math.floor(i / 5) % 2 ? 2 : 0);
      const col = i % 2 ? GREEN : mix(GREEN, LIME, 0.6);
      c.fillStyle = INK; c.fillRect(x - 1, y - 1, s + 2, s + 2);
      c.fillStyle = rgba(col); c.fillRect(x, y, s, s);
      c.fillStyle = rgba(shadeColor(col, 0.4)); c.fillRect(x + 2, y + 1, s - 4, 2);
    }
  },
  corner: {
    size: 52,
    inset: 2,
    draw(c, size) {
      c.fillStyle = INK; c.fill(chamfer(0, 0, size, size, 10));
      c.fillStyle = rgba(MOSS); c.fill(chamfer(3, 3, size - 6, size - 6, 8));
      c.fillStyle = rgba(FIELD); c.fill(chamfer(7, 7, size - 14, size - 14, 6));
      c.lineWidth = 2; c.strokeStyle = rgba(GOLD); c.stroke(chamfer(7, 7, size - 14, size - 14, 6));
      sprite(c, APPLE, APPLE_COL, (size - 24) / 2, (size - 27) / 2, 3);
    },
  },
};

export const SNAKE_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: GREEN, secondary: MOSS, board: FIELD, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#8fb894', accent: '#ffd23f',
    heading: '#9dff6a', body: '#eaffdf', icon: 0xffffff, shade: 0x040a06,
  },
  logo: {
    fill: ['#f4ffe8', '#b8ff8a', '#3fbf3f'],
    outline: INK,
    outlineWidth: 0.16,
    rim: '#ffd23f',
    depth: '#14501e',
    bevel: false,
    shadow: 'rgba(157,255,106,0.45)',
    size: 96,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: snakeEmblem, size: 210, overlap: 0.2 },
  },
  skin: snakePainter,
  // the mode chooser's two keys in the Play scene
  pieces: [
    { kind: 'button', w: 420, h: 110, color: 0x2f9e44 },
    { kind: 'button', w: 420, h: 110, color: COLORS.red },
  ],
  frame: { border: SLITHER, notes: lcdCard, vignette: 0.5, dim: 0.32 },
  // the HUD chips as little LCD screens: stepped corners, a moss bezel, a lime line
  hud: {
    pad: 8,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill(chamfer(2, 4, w, h, 8));
      c.fillStyle = INK; c.fill(chamfer(-2, -2, w + 4, h + 4, 9));
      c.fillStyle = rgba(MOSS); c.fill(chamfer(0, 0, w, h, 8));
      c.fillStyle = 'rgba(6,14,9,0.92)'; c.fill(chamfer(3, 3, w - 6, h - 6, 6));
      c.fillStyle = rgba(LIME, 0.8); c.fillRect(8, h - 5, w - 16, 2);
    },
    text: '#ffffff', caption: '#b8ff8a',
  },
  overlays: { lose: '#ff6a50', win: '#9dff6a' },
};
