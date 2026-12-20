// Sudoku's menu theme (src/core/menu-theme.ts): a puzzle book at midnight, in the grid's own
// colours (the navy cells, the lavender box lines, the violet selected cell, the gold selection
// ring, the cyan placed digits). The house face Fredoka writes the title. The buttons are grid
// tiles: a rounded face with a lavender box line round it, a faint cell line inside and pencil
// notes in a corner of the wide ones (PLAY is the violet selected cell, the rest indigo); hover and
// the chosen switch segment wear the gold selection ring. A strip of cells with a few digits runs
// round the screen with a 3 x 3 box in each corner, the how-to sits on a sheet of grid paper and a
// 3 x 3 box being solved stands behind the logo. Every piece is painted once on a canvas under the
// Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';

export const NAVY = 0x1b1e3a, NAVY2 = 0x20244a, VIOLET = 0x6b4fd0, INDIGO = 0x3b4188, LINE = 0x6a73c4;
export const LAV = 0xd8dcff, GOLD = 0xffd23f, CYAN = 0x5ee8ff;
const INK = '#0b0d22';
const FONT = 'Fredoka';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A digit in the grid's face, centred at (x, y). */
function digit(c: CanvasRenderingContext2D, d: number | string, x: number, y: number, size: number, color: string): void {
  c.save();
  c.font = `700 ${size}px "${FONT}", "Nunito", sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(String(d), x, y + size * 0.04);
  c.restore();
}

/**
 * The grid tile: a rounded face in the piece's colour, lighter at the top with a soft gloss, a
 * lavender box line round it and a faint cell line inside; the wide buttons carry pencil notes in
 * their top-left corner. Hover and the chosen switch segment wear the gold selection ring, a press
 * sinks the tile, a disabled one is slate. The track is a sunk navy groove ruled like the grid; the
 * board a navy panel with the box lines.
 */
const tilePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(h * 0.24, 16);
  const shape = (i: number, dy = 0): Path2D => {
    if (!round) return rounded(i, i + dy, w - i * 2, h - i * 2, rad - i);
    const p = new Path2D(); p.arc(w / 2, h / 2 + dy, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    const outer = shape(0);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = sunk ? 6 : 14; c.shadowOffsetY = sunk ? 0 : 4;
    c.fillStyle = rgba(sunk ? 0x0d0f24 : NAVY); c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sunk ? 'rgba(0,0,0,0.4)' : rgba(NAVY2)); g.addColorStop(1, sunk ? 'rgba(0,0,0,0)' : rgba(shadeColor(NAVY, -0.25)));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    // the grid's thin cell lines, every third one a box line
    const step = sunk ? 22 : 26;
    for (let x = step, k = 1; x < w; x += step, k++) {
      c.fillStyle = k % 3 ? rgba(LINE, 0.16) : rgba(LAV, 0.22);
      c.fillRect(x, 0, k % 3 ? 1 : 2, h);
    }
    for (let y = step, k = 1; y < h; y += step, k++) {
      c.fillStyle = k % 3 ? rgba(LINE, 0.16) : rgba(LAV, 0.22);
      c.fillRect(0, y, w, k % 3 ? 1 : 2);
    }
    c.restore();
    c.lineWidth = sunk ? 2 : 3; c.strokeStyle = sunk ? rgba(LINE, 0.55) : rgba(LAV, 0.85); c.stroke(shape(sunk ? 1 : 1.5));
    return;
  }
  const col = off ? 0x3a3d5c : o.color;
  const dy = down ? 3 : 0;
  // the tile's side under it, then its face
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.8) : 'rgba(0,0,0,0.55)';
  c.shadowBlur = over ? 18 : 8; c.shadowOffsetY = over ? 0 : 4;
  c.fillStyle = rgba(shadeColor(col, -0.5)); c.fill(shape(0, 4));
  c.restore();
  const face = shape(0, dy);
  const body = c.createLinearGradient(0, dy, 0, h + dy);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0.04 : 0.24)));
  body.addColorStop(0.6, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.22)));
  c.fillStyle = body; c.fill(face);
  c.save(); c.clip(face);
  if (!down && !off) {
    const gl = c.createLinearGradient(0, dy, 0, dy + h * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.28)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, dy, w, h * 0.5);
  }
  // pencil notes in the corner of a wide tile, as in an empty cell
  if (kind === 'button' && w >= 200 && h >= 70 && !off) {
    const s = Math.round(h * 0.15);
    for (const [r, k, n] of [[0, 0, 1], [0, 2, 3], [1, 1, 5]]) digit(c, n, 14 + k * s * 1.05 + s / 2, dy + 10 + r * s * 1.1 + s / 2, s, rgba(LAV, 0.32));
  }
  c.restore();
  // the faint cell line inside, then the lavender box line round the tile
  if (!round) { c.lineWidth = 1.5; c.strokeStyle = rgba(LAV, off ? 0.12 : 0.22); c.stroke(rounded(7, 7 + dy, w - 14, h - 14, rad - 6)); }
  c.lineWidth = 3; c.strokeStyle = rgba(off ? 0x5a5d80 : LAV, off ? 0.6 : 0.9); c.stroke(shape(1.5, dy));
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.9); c.shadowBlur = over ? 12 : 6;
    c.lineWidth = 4; c.strokeStyle = rgba(P.trim); c.stroke(shape(2, dy));
    c.restore();
  }
};

/** A gold selection bracket at a corner of a box (dx, dy say which way it opens). */
function bracket(c: CanvasRenderingContext2D, x: number, y: number, len: number, dx: number, dy: number, lw: number): void {
  c.save();
  c.shadowColor = rgba(GOLD, 0.7); c.shadowBlur = 6;
  c.lineWidth = lw; c.lineCap = 'round'; c.strokeStyle = rgba(GOLD);
  c.beginPath(); c.moveTo(x + dx * len, y); c.lineTo(x, y); c.lineTo(x, y + dy * len); c.stroke();
  c.restore();
}

/** The sheet of grid paper behind the how-to and on the pause and result screens. */
const gridSheet: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 22);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 20; c.shadowOffsetY = 6;
  c.fillStyle = 'rgba(16,18,44,0.95)'; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(69,80,156,0.28)'); g.addColorStop(1, 'rgba(10,10,30,0.1)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  // the grid's cells as faint ruling, a box line every third
  const s = 34;
  for (let x = s, k = 1; x < w; x += s, k++) { c.fillStyle = k % 3 ? 'rgba(106,115,196,0.1)' : 'rgba(216,220,255,0.12)'; c.fillRect(x, 0, k % 3 ? 1 : 2, h); }
  for (let y = s, k = 1; y < h; y += s, k++) { c.fillStyle = k % 3 ? 'rgba(106,115,196,0.1)' : 'rgba(216,220,255,0.12)'; c.fillRect(0, y, w, k % 3 ? 1 : 2); }
  c.restore();
  c.lineWidth = 4; c.strokeStyle = rgba(LAV, 0.85); c.stroke(rounded(2, 2, w - 4, h - 4, 21));
  c.lineWidth = 1.5; c.strokeStyle = rgba(LINE, 0.5); c.stroke(rounded(10, 10, w - 20, h - 20, 15));
  // the gold selection ring's corners
  const L = Math.min(46, w * 0.12);
  bracket(c, 16, 16, L, 1, 1, 4); bracket(c, w - 16, 16, L, -1, 1, 4);
  bracket(c, 16, h - 16, L, 1, -1, 4); bracket(c, w - 16, h - 16, L, -1, -1, 4);
};

/** The emblem: a 3 x 3 box being solved: givens in white, placed digits in cyan, the selected cell violet in its gold ring, pencil notes in one cell. */
export function sudokuEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100, s = 27 * u, b = s * 3, x0 = (size - b) / 2, y0 = (size - b) / 2 + 3 * u;
  const halo = c.createRadialGradient(size / 2, size / 2, 4 * u, size / 2, size / 2, 52 * u);
  halo.addColorStop(0, 'rgba(107,79,208,0.5)'); halo.addColorStop(1, 'rgba(107,79,208,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8 * u; c.shadowOffsetY = 3 * u;
  c.fillStyle = INK; c.fill(rounded(x0 - 5 * u, y0 - 5 * u, b + 10 * u, b + 10 * u, 6 * u));
  c.restore();
  const cells: Array<[number | null, string]> = [
    [5, '#f3f2f2'], [null, ''], [8, '#5ee8ff'],
    [null, 'notes'], [3, 'sel'], [1, '#f3f2f2'],
    [9, '#5ee8ff'], [7, '#f3f2f2'], [null, ''],
  ];
  cells.forEach(([d, col], i) => {
    const x = x0 + (i % 3) * s, y = y0 + Math.floor(i / 3) * s;
    c.fillStyle = rgba(col === 'sel' ? VIOLET : (i % 2 ? NAVY2 : NAVY)); c.fillRect(x, y, s, s);
    if (col === 'notes') {
      for (const [n, k] of [[2, 1], [4, 3], [6, 5]] as const) digit(c, n, x + ((k % 3) + 0.5) * (s / 3), y + (Math.floor(k / 3) + 0.5) * (s / 3) + s * 0.08, s * 0.3, '#9fb4ff');
    } else if (d) digit(c, d, x + s / 2, y + s / 2, s * 0.68, col === 'sel' ? '#5ee8ff' : col);
  });
  c.strokeStyle = rgba(LINE, 0.8); c.lineWidth = 1.4 * u;
  for (let k = 1; k < 3; k++) {
    c.beginPath(); c.moveTo(x0 + k * s, y0); c.lineTo(x0 + k * s, y0 + b); c.stroke();
    c.beginPath(); c.moveTo(x0, y0 + k * s); c.lineTo(x0 + b, y0 + k * s); c.stroke();
  }
  c.lineWidth = 3.4 * u; c.strokeStyle = rgba(LAV); c.strokeRect(x0, y0, b, b);
  // the selection ring on the middle cell
  c.save();
  c.shadowColor = rgba(GOLD, 0.9); c.shadowBlur = 8 * u;
  c.lineWidth = 3 * u; c.strokeStyle = rgba(GOLD); c.strokeRect(x0 + s + 2 * u, y0 + s + 2 * u, s - 4 * u, s - 4 * u);
  c.restore();
}

/** Round the screen: a strip of cells with a box line every third and a few digits pencilled in. */
const CELL_BORDER: BorderStyle = {
  thick: 24,
  inset: 8,
  edge(c, len, thick) {
    c.fillStyle = 'rgba(14,16,38,0.92)'; c.fillRect(0, 0, len, thick);
    const s = thick;
    for (let x = 0, k = 0; x < len; x += s, k++) {
      const box = k % 3 === 0;
      c.fillStyle = box ? rgba(LAV, 0.75) : rgba(LINE, 0.5);
      c.fillRect(x, 0, box ? 2 : 1, thick);
      // some cells shaded as in play: a copy of the selected digit (indigo), now and then the
      // selected cell itself (violet in its gold ring); no digits, as the strip is turned and mirrored
      const h = (k * 7 + 3) % 11;
      if (h < 3) {
        c.fillStyle = rgba(h < 1 ? VIOLET : 0x45509c, 0.9); c.fillRect(x + 3, 4, s - 5, thick - 8);
        if (h < 1) { c.lineWidth = 2; c.strokeStyle = rgba(GOLD); c.strokeRect(x + 4, 5, s - 7, thick - 10); }
      }
    }
    c.fillStyle = rgba(LAV, 0.8); c.fillRect(0, 0, len, 2); c.fillRect(0, thick - 2, len, 2);
  },
  corner: {
    size: 52,
    inset: 4,
    draw(c, size) {
      const s = (size - 8) / 3, x0 = 4, y0 = 4;
      c.fillStyle = INK; c.fillRect(0, 0, size, size);
      for (let i = 0; i < 9; i++) {
        c.fillStyle = rgba(i === 4 ? VIOLET : i % 2 ? NAVY2 : NAVY);
        c.fillRect(x0 + (i % 3) * s, y0 + Math.floor(i / 3) * s, s, s);
      }
      // two copies of the selected digit, shaded
      c.fillStyle = rgba(0x45509c); c.fillRect(x0, y0, s, s); c.fillRect(x0 + 2 * s, y0 + 2 * s, s, s);
      c.strokeStyle = rgba(LINE, 0.8); c.lineWidth = 1;
      for (let k = 1; k < 3; k++) {
        c.beginPath(); c.moveTo(x0 + k * s, y0); c.lineTo(x0 + k * s, y0 + 3 * s); c.stroke();
        c.beginPath(); c.moveTo(x0, y0 + k * s); c.lineTo(x0 + 3 * s, y0 + k * s); c.stroke();
      }
      c.lineWidth = 3; c.strokeStyle = rgba(LAV); c.strokeRect(x0, y0, 3 * s, 3 * s);
      c.lineWidth = 2; c.strokeStyle = rgba(GOLD); c.strokeRect(x0 + s + 2, y0 + s + 2, s - 4, s - 4);
    },
  },
};

/** The difficulty buttons' faces (the Play scene's CHOOSE DIFFICULTY screen), painted ahead. */
export const DIFF_COLORS = [0x2fa84f, 0x2f7fd9, 0xd98a1a, 0xc23a3a];
export const DIFF_W = 440, DIFF_H = 100;

/**
 * The HUD chips: navy cells of the grid like the skin's board, lighter at the top, a faint cell
 * line inside and the lavender box line round them, with a small gold selection bracket at two
 * corners (in the end caps; the run between them stretches cleanly). The square one is the pause
 * button.
 */
const HUD_SKIN: HudSkin = {
  pad: 10,
  font: FONT,
  weight: '700',
  text: '#ffffff',
  caption: '#5ee8ff',
  chip(c, w, h, pad) {
    c.translate(pad, pad);
    const rad = Math.min(h * 0.26, 12);
    const outer = rounded(0, 0, w, h, rad);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = rgba(shadeColor(NAVY, -0.3)); c.fill(rounded(0, 2, w, h, rad));
    c.restore();
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(shadeColor(NAVY2, 0.12))); g.addColorStop(1, rgba(shadeColor(NAVY, -0.25)));
    c.fillStyle = g; c.fill(outer);
    c.lineWidth = 1.2; c.strokeStyle = rgba(LAV, 0.2); c.stroke(rounded(5, 5, w - 10, h - 10, rad - 4));
    c.lineWidth = 2.5; c.strokeStyle = rgba(LAV, 0.85); c.stroke(rounded(1.25, 1.25, w - 2.5, h - 2.5, rad - 1));
    const L = Math.min(9, h * 0.2);
    bracket(c, 4.5, 4.5, L, 1, 1, 2);
    bracket(c, w - 4.5, h - 4.5, L, -1, -1, 2);
  },
};

export const SUDOKU_THEME: MenuTheme = {
  font: FONT,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: VIOLET, secondary: INDIGO, board: NAVY, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#8a90c8', accent: '#ffd23f',
    heading: '#5ee8ff', body: '#e8eaff', icon: 0xffffff, shade: 0x05061a,
  },
  logo: {
    fill: ['#ffffff', '#e4e7ff', '#a9b6ff'],
    outline: INK,
    outlineWidth: 0.13,
    rim: '#ffd23f',
    depth: '#3a2a8a',
    shadow: 'rgba(107,79,208,0.55)',
    size: 140,
    upper: true,
    emblem: { draw: sudokuEmblem, size: 230, overlap: 0.26 },
  },
  skin: tilePainter,
  pieces: DIFF_COLORS.map((color) => ({ kind: 'button' as const, w: DIFF_W, h: DIFF_H, color })),
  frame: { border: CELL_BORDER, notes: gridSheet, vignette: 0.55, dim: 0.3 },
  overlays: { lose: '#ff8a8a', win: '#ffd23f', titles: ['tooMany', 'allSolved'] },
  hud: HUD_SKIN,
};
