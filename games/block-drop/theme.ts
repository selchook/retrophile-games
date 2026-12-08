// Block Drop's menu theme (src/core/menu-theme.ts): a falling-block arcade cabinet at night, in the
// game's retro pixel look (Press Start 2P with the house's full-height Turkish İ, Ö and Ü in front
// of it) and the colours of its glossy Kenney blocks and the well's neon violet rim. The buttons
// are rows of bevelled blocks, like a piece lying in the well (PLAY the red Z block, the rest the
// violet T), with a hard drop under them that a press closes; hover and the chosen switch segment
// wear a gold outline. A row of little cabinet lights runs round the screen with a block bracket
// in each corner, the how-to sits on a panel of the dark glass well with a strip of the seven
// colours along its foot, and a T piece falling onto a stack whose full row flashes stands behind the
// logo. Hard edges, no blur: every piece is painted once on a canvas under the Ayvago intro.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

const RED = 0xe2403a, VIOLET = 0x6c46c8, NIGHT = 0x0c0a24, GOLD = 0xffd23f, RIM = 0x8b5cff;
/** The seven pieces' colours: I, J, L, O, S, T, Z. */
const SEVEN = [0x3ec8ff, 0x4f6bff, 0xff9a2e, 0xffd23f, 0x7fd23a, 0xa45cf0, 0xf23737];
const INK = '#0b0720';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/**
 * One glossy block, as on the Kenney squares: a dark outline, a light bevel on the top and the
 * left, a dark one on the right and the bottom, the face and two gloss pixels top-left.
 */
function block(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: number, b?: number): void {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  const e = b ?? Math.max(3, Math.round(Math.min(w, h) * 0.16));
  const o = Math.max(2, Math.round(e * 0.45));
  c.fillStyle = INK; c.fillRect(x, y, w, h);
  const ix = x + o, iy = y + o, iw = w - 2 * o, ih = h - 2 * o;
  const quad = (pts: number[][], fill: string): void => {
    c.fillStyle = fill;
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (const [px, py] of pts.slice(1)) c.lineTo(px, py);
    c.closePath(); c.fill();
  };
  quad([[ix, iy], [ix + iw, iy], [ix + iw - e, iy + e], [ix + e, iy + e]], rgba(shadeColor(col, 0.45)));
  quad([[ix, iy], [ix + e, iy + e], [ix + e, iy + ih - e], [ix, iy + ih]], rgba(shadeColor(col, 0.22)));
  quad([[ix + iw, iy], [ix + iw, iy + ih], [ix + iw - e, iy + ih - e], [ix + iw - e, iy + e]], rgba(shadeColor(col, -0.25)));
  quad([[ix, iy + ih], [ix + e, iy + ih - e], [ix + iw - e, iy + ih - e], [ix + iw, iy + ih]], rgba(shadeColor(col, -0.42)));
  c.fillStyle = rgba(col); c.fillRect(ix + e, iy + e, iw - 2 * e, ih - 2 * e);
  const g = Math.max(2, Math.round(e * 0.6));
  c.fillStyle = 'rgba(255,255,255,0.75)';
  c.fillRect(ix + e + g * 0.5, iy + e + g * 0.5, g, g);
  c.fillRect(ix + e + g * 2, iy + e + g * 0.5, g, g);
  c.fillRect(ix + e + g * 0.5, iy + e + g * 2, g, g);
}

/** A strip of the dark glass well: smoked fill, faint cell squares, a neon violet rim in hard pixels. */
function well(c: CanvasRenderingContext2D, w: number, h: number, cell: number, rim = 3): void {
  c.fillStyle = INK; c.fillRect(-rim, -rim, w + 2 * rim, h + 2 * rim);
  c.fillStyle = rgba(RIM); c.fillRect(-rim, -rim, w + 2 * rim, h + 2 * rim);
  c.fillStyle = rgba(NIGHT); c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,255,255,0.035)';
  for (let y = 4; y + cell - 8 <= h; y += cell) for (let x = 4; x + cell - 8 <= w; x += cell) c.fillRect(x + 2, y + 2, cell - 8, cell - 8);
  c.fillStyle = 'rgba(255,255,255,0.1)';
  for (let y = cell; y < h - 2; y += cell) for (let x = cell; x < w - 2; x += cell) c.fillRect(x - 1, y - 1, 2, 2);
  c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(0, 0, w, 4); c.fillRect(0, 0, 4, h);
}

/**
 * The block skin. Buttons are a row of bevelled blocks in their colour (one block per square of
 * the button) on a hard drop that a press closes; plates and knobs are one block. Hover and the
 * chosen segment get a gold outline; a disabled piece is a grey block. The switch track and the
 * boards are strips of the dark well.
 */
const blockPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'track' || kind === 'board') {
    well(c, w, h, kind === 'track' ? Math.max(18, Math.round(h * 0.8)) : 40);
    return;
  }
  const col = off ? 0x5a5870 : o.color;
  const dy = down ? 5 : 0;
  // the drop under the block row
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(2, 7, w - 2, h - 3);
  const bh = h - 6;
  const n = kind === 'button' ? Math.max(1, Math.round(w / bh)) : 1;
  for (let i = 0; i < n; i++) {
    const x0 = Math.round((w * i) / n), x1 = Math.round((w * (i + 1)) / n);
    block(c, x0, dy, x1 - x0, bh, col, Math.max(4, Math.round(Math.min(bh, x1 - x0) * 0.13)));
  }
  if (over || on) {
    c.fillStyle = rgba(over ? P.trim : GOLD);
    c.fillRect(-4, dy - 4, w + 8, 4); c.fillRect(-4, dy + bh, w + 8, 4);
    c.fillRect(-4, dy - 4, 4, bh + 8); c.fillRect(w, dy - 4, 4, bh + 8);
  }
};

/** The how-to card and the pause and result screens' card: a panel of the dark well with a seven-colour strip at its foot. */
const wellCard: NotesPainter = (c, w, h) => {
  c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(8, 10, w, h);
  // a stepped pixel frame: violet rim, ink edge, notched corners
  const n = 8;
  c.fillStyle = INK; c.fillRect(n, 0, w - 2 * n, h); c.fillRect(0, n, w, h - 2 * n);
  c.fillStyle = rgba(RIM);
  c.fillRect(n + 3, 3, w - 2 * n - 6, 4); c.fillRect(n + 3, h - 7, w - 2 * n - 6, 4);
  c.fillRect(3, n + 3, 4, h - 2 * n - 6); c.fillRect(w - 7, n + 3, 4, h - 2 * n - 6);
  for (const [x, y] of [[7, 7], [w - 11, 7], [7, h - 11], [w - 11, h - 11]]) c.fillRect(x, y, 4, 4);
  c.fillStyle = 'rgba(10,8,32,0.97)'; c.fillRect(10, 10, w - 20, h - 20);
  const s = 40;
  c.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 14; y + s - 6 <= h - 10; y += s) for (let x = 14; x + s - 6 <= w - 10; x += s) c.fillRect(x + 2, y + 2, s - 8, s - 8);
  c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(10, 10, w - 20, 4);
  // the seven pieces' colours along the bottom edge, as little blocks (the top edge carries the emblem)
  const b = 16, gap = 4, run = SEVEN.length * b + (SEVEN.length - 1) * gap;
  SEVEN.forEach((col, i) => block(c, (w - run) / 2 + i * (b + gap), h - b / 2 - 2, b, b, col, 3));
};

/** The emblem: a T piece falling with speed streaks onto a stack whose full row flashes white. */
export function dropEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100, s = 11 * u, e = Math.max(2, Math.round(s * 0.16));
  const halo = c.createRadialGradient(size / 2, size / 2, 4 * u, size / 2, size / 2, 50 * u);
  halo.addColorStop(0, 'rgba(139,92,255,0.45)'); halo.addColorStop(1, 'rgba(139,92,255,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  const x0 = 50 * u - 4 * s, y0 = 92 * u;
  // the stack: three rows of an 8-wide well, the middle one full and flashing white
  const rows = ['Z..OO.TS', '########', 'JJ.LLTTT'];
  const idx: Record<string, number> = { I: 0, J: 1, L: 2, O: 3, S: 4, T: 5, Z: 6 };
  rows.forEach((row, r) => [...row].forEach((ch, k) => {
    if (ch === '.') return;
    block(c, x0 + k * s, y0 - (3 - r) * s, s, s, ch === '#' ? 0xfff4c8 : SEVEN[idx[ch]], e);
  }));
  // the flash spilling out of the full row
  const fy = y0 - 2 * s + s / 2;
  c.fillStyle = 'rgba(255,230,140,0.9)';
  c.fillRect(x0 - 14 * u, fy - 1.5 * u, 12 * u, 3 * u); c.fillRect(x0 + 8 * s + 2 * u, fy - 1.5 * u, 12 * u, 3 * u);
  c.fillStyle = 'rgba(255,230,140,0.6)';
  c.fillRect(x0 - 20 * u, fy - 1 * u, 4 * u, 2 * u); c.fillRect(x0 + 8 * s + 16 * u, fy - 1 * u, 4 * u, 2 * u);
  // the falling T piece, lined up with the gap it will fill, and its streaks
  const tx = x0 + 1 * s, ty = 22 * u;
  c.fillStyle = 'rgba(164,92,240,0.5)';
  for (const k of [0, 1, 2]) c.fillRect(tx + k * s + 3 * u, ty - 16 * u, s - 6 * u, 14 * u);
  c.fillStyle = 'rgba(255,255,255,0.55)';
  for (const k of [0, 2]) c.fillRect(tx + k * s + 4.5 * u, ty - 24 * u, 2 * u, 6 * u);
  for (const k of [0, 1, 2]) block(c, tx + k * s, ty, s, s, SEVEN[5], e);
  block(c, tx + s, ty + s, s, s, SEVEN[5], e);
}

/** Round the screen: a row of cabinet lights (alternating pink and cyan) on a dark rail, a block bracket in each corner. */
const LIGHT_BORDER: BorderStyle = {
  thick: 14,
  inset: 8,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 2, len, thick - 4);
    c.fillStyle = rgba(RIM, 0.75); c.fillRect(0, thick / 2 - 1, len, 2);
    const step = 36;
    for (let x = step / 2, k = 0; x < len; x += step, k++) {
      const col = k % 2 ? 0x3ee6ff : 0xff4fa3;
      c.fillStyle = INK; c.fillRect(Math.round(x - 6), 1, 12, thick - 2);
      c.fillStyle = rgba(col); c.fillRect(Math.round(x - 4), 3, 8, thick - 6);
      c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillRect(Math.round(x - 3), 4, 3, 3);
    }
  },
  corner: {
    size: 60,
    inset: 4,
    draw(c, size) {
      // a J-shaped bracket of five blocks hugging the corner
      const s = size / 3;
      const cells: Array<[number, number, number]> = [[0, 0, SEVEN[3]], [1, 0, SEVEN[6]], [2, 0, SEVEN[0]], [0, 1, SEVEN[4]], [0, 2, SEVEN[5]]];
      for (const [x, y, col] of cells) block(c, x * s, y * s, s, s, col, 3);
    },
  },
};

export const BLOCK_DROP_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: RED, secondary: VIOLET, board: NIGHT, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#a99ad8', accent: '#ffd23f',
    heading: '#ff8ac8', body: '#eee8ff', icon: 0xffffff, shade: 0x05031a,
  },
  logo: {
    fill: ['#fffbe0', '#ffd23f', '#ff8a2e'],
    outline: INK,
    outlineWidth: 0.16,
    rim: '#8b5cff',
    depth: '#2c1470',
    bevel: false,
    shadow: 'rgba(139,92,255,0.55)',
    size: 84,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: dropEmblem, size: 200, overlap: 0.2 },
  },
  skin: blockPainter,
  frame: { border: LIGHT_BORDER, notes: wellCard, vignette: 0.5, dim: 0.38 },
  overlays: { lose: '#ff8ac8', win: '#5dff7a' },
};
