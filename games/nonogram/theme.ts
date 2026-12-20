// Pixel Logic's menu theme (src/core/menu-theme.ts): a mosaic workshop at night, in the puzzle's
// own colours (the plum cells, the cyan paint, the gold line every five cells, the violet of MARK
// mode, the picture palette of the reveal). Bungee, a blocky sign face, writes the title. The
// buttons are tiles of the grid: a rounded face cut into faint pixels, a dark rim and a staircase of
// painted pixels in a corner (PLAY cyan paint, the rest violet); hover and the chosen switch
// segment wear the gold five-line. A strip of grid cells, some painted and some crossed, runs round
// the screen with a little pixel picture in each corner, the how-to sits on a plum card ruled like
// the grid, and a solved 5 x 5 heart with its clues stands behind the logo. Every piece is painted
// once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type HudSkin, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';
import { BUNGEE } from '@core/fonts/bungee';

const PLUM = 0x2a2440, DEEP = 0x1a1626, CYAN = 0x3ee6ff, TEAL = 0x1f9ab4, VIOLET = 0x6a4bd0, GOLD = 0xffd23f;
const RED = 0xe8413c;
const INK = '#120e1e';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A painted pixel: a square in its colour with a light top edge and a dark bottom one. */
function pixel(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: number): void {
  c.fillStyle = rgba(col); c.fillRect(x, y, s, s);
  c.fillStyle = rgba(shadeColor(col, 0.35)); c.fillRect(x, y, s, Math.max(1, s * 0.18));
  c.fillStyle = rgba(shadeColor(col, -0.3)); c.fillRect(x, y + s * 0.82, s, Math.max(1, s * 0.18));
}

/** A crossed-out cell's X, as MARK mode draws it. */
function cross(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string, w: number): void {
  const p = s * 0.26;
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x + p, y + p); c.lineTo(x + s - p, y + s - p); c.moveTo(x + s - p, y + p); c.lineTo(x + p, y + s - p); c.stroke();
}

/**
 * The grid tile: a rounded face in the piece's colour, lighter at the top, cut into faint pixels,
 * a dark ink rim and a staircase of painted pixels in the top-right corner of the wide ones. Hover
 * and the chosen switch segment wear the gold five-line, a press sinks the tile, a disabled one is
 * slate. The track is a sunk row of empty cells; the board a plum panel ruled like the grid.
 */
const tilePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(h * 0.22, 14);
  const shape = (i: number, dy = 0): Path2D => {
    if (!round) return rounded(i, i + dy, w - i * 2, h - i * 2, rad - i);
    const p = new Path2D(); p.arc(w / 2, h / 2 + dy, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const grid = (step: number, a: number, a5: number): void => {
    for (let x = step, k = 1; x < w; x += step, k++) { c.fillStyle = k % 5 ? `rgba(0,0,0,${a})` : rgba(GOLD, a5); c.fillRect(x, 0, k % 5 ? 1 : 2, h); }
    for (let y = step, k = 1; y < h; y += step, k++) { c.fillStyle = k % 5 ? `rgba(0,0,0,${a})` : rgba(GOLD, a5); c.fillRect(0, y, w, k % 5 ? 1 : 2); }
  };
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    const outer = shape(0);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = sunk ? 6 : 14; c.shadowOffsetY = sunk ? 0 : 4;
    c.fillStyle = rgba(sunk ? 0x120f1c : PLUM); c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sunk ? 'rgba(0,0,0,0.35)' : rgba(shadeColor(PLUM, 0.12))); g.addColorStop(1, sunk ? 'rgba(0,0,0,0)' : rgba(shadeColor(PLUM, -0.25)));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    grid(sunk ? 20 : 24, 0.35, sunk ? 0.18 : 0.28);
    c.restore();
    c.lineWidth = 3; c.strokeStyle = sunk ? 'rgba(138,132,160,0.45)' : rgba(CYAN, 0.6); c.stroke(shape(1.5));
    return;
  }
  const col = off ? 0x3d3850 : o.color;
  const dy = down ? 3 : 0;
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.8) : 'rgba(0,0,0,0.55)';
  c.shadowBlur = over ? 18 : 8; c.shadowOffsetY = over ? 0 : 4;
  c.fillStyle = rgba(shadeColor(col, -0.55)); c.fill(shape(0, 5));
  c.restore();
  const face = shape(0, dy);
  const body = c.createLinearGradient(0, dy, 0, h + dy);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0.05 : 0.25)));
  body.addColorStop(0.55, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.25)));
  c.fillStyle = body; c.fill(face);
  c.save(); c.clip(face);
  c.translate(0, dy);
  // the face cut into faint pixels
  grid(Math.max(12, Math.round(h / 6)), 0.1, 0);
  if (!down && !off) {
    const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.3)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.5);
  }
  // a staircase of painted pixels in the corner of a wide tile
  if (kind === 'button' && w >= 200 && h >= 70 && !off) {
    const s = Math.round(h / 8), x1 = w - 12 - s * 3, y1 = 10;
    for (const [k, r, pc] of [[2, 0, GOLD], [1, 1, 0xffffff], [2, 1, CYAN], [0, 2, RED], [1, 2, GOLD], [2, 2, 0xffffff]] as const) pixel(c, x1 + k * s, y1 + r * s, s - 1, pc);
  }
  c.restore();
  c.lineWidth = 3.5; c.strokeStyle = off ? 'rgba(20,16,30,0.7)' : INK; c.stroke(shape(1.5, dy));
  c.lineWidth = 1.5; c.strokeStyle = rgba(shadeColor(col, 0.5), off ? 0.2 : 0.6); c.stroke(shape(4.5, dy));
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.9); c.shadowBlur = over ? 12 : 6;
    c.lineWidth = 4; c.strokeStyle = rgba(P.trim); c.stroke(shape(2, dy));
    c.restore();
  }
};

/** The plum card behind the how-to and on the pause and result screens, ruled like the grid. */
const gridCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 20);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 20; c.shadowOffsetY = 6;
  c.fillStyle = 'rgba(30,25,46,0.95)'; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const s = 30;
  for (let x = s, k = 1; x < w; x += s, k++) { c.fillStyle = k % 5 ? 'rgba(0,0,0,0.3)' : 'rgba(255,210,63,0.12)'; c.fillRect(x, 0, k % 5 ? 1 : 2, h); }
  for (let y = s, k = 1; y < h; y += s, k++) { c.fillStyle = k % 5 ? 'rgba(0,0,0,0.3)' : 'rgba(255,210,63,0.12)'; c.fillRect(0, y, w, k % 5 ? 1 : 2); }
  c.restore();
  c.lineWidth = 4; c.strokeStyle = rgba(CYAN, 0.8); c.stroke(rounded(2, 2, w - 4, h - 4, 19));
  c.lineWidth = 1.5; c.strokeStyle = rgba(GOLD, 0.35); c.stroke(rounded(9, 9, w - 18, h - 18, 14));
  // painted pixels at the corners, as if the picture were coming through
  const p = 12;
  for (const [x, y, sx, sy] of [[14, 14, 1, 1], [w - 14 - p, 14, -1, 1], [14, h - 14 - p, 1, -1], [w - 14 - p, h - 14 - p, -1, -1]]) {
    pixel(c, x, y, p, CYAN); pixel(c, x + sx * (p + 2), y, p, GOLD); pixel(c, x, y + sy * (p + 2), p, RED);
  }
};

/** The emblem: a solved 5 x 5 heart with its clues, the bottom tip still crossed in progress. */
export function pixelEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100, s = 13 * u, cw = 22 * u, n = 5;
  const b = s * n, x0 = (size - b - cw) / 2 + cw, y0 = (size - b - cw) / 2 + cw;
  const halo = c.createRadialGradient(size / 2, size / 2, 4 * u, size / 2, size / 2, 52 * u);
  halo.addColorStop(0, 'rgba(62,230,255,0.35)'); halo.addColorStop(1, 'rgba(62,230,255,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8 * u; c.shadowOffsetY = 3 * u;
  c.fillStyle = INK; c.fill(rounded(x0 - cw - 3 * u, y0 - cw - 3 * u, b + cw + 6 * u, b + cw + 6 * u, 6 * u));
  c.restore();
  c.fillStyle = rgba(DEEP); c.fillRect(x0 - cw, y0, cw - 2 * u, b); c.fillRect(x0, y0 - cw, b, cw - 2 * u);
  const heart = ['.r.r.', 'rrrrr', 'rrrrr', '.rrr.', '..r..'];
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) {
    const x = x0 + k * s, y = y0 + r * s;
    if (heart[r][k] === 'r') pixel(c, x + 0.6 * u, y + 0.6 * u, s - 1.2 * u, r < 4 ? RED : CYAN);
    else { c.fillStyle = rgba(PLUM); c.fillRect(x + 0.6 * u, y + 0.6 * u, s - 1.2 * u, s - 1.2 * u); cross(c, x, y, s, 'rgba(160,150,190,0.8)', 1.4 * u); }
  }
  c.lineWidth = 2.4 * u; c.strokeStyle = rgba(GOLD); c.strokeRect(x0, y0, b, b);
  // the clues, in the board's face
  c.fillStyle = '#f3f2f2'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `${Math.round(8 * u)}px "${BUNGEE}", sans-serif`;
  const rows = ['1 1', '5', '5', '3', '1'], cols = ['2', '4', '4', '4', '2'];
  rows.forEach((t, r) => c.fillText(t, x0 - cw / 2, y0 + r * s + s / 2 + 0.5 * u));
  cols.forEach((t, k) => c.fillText(t, x0 + k * s + s / 2, y0 - cw / 2 + 0.5 * u));
}

/** Round the screen: a strip of grid cells, some painted and some crossed, a gold line every five. */
const CELL_BORDER: BorderStyle = {
  thick: 22,
  inset: 8,
  edge(c, len, thick) {
    c.fillStyle = 'rgba(18,14,30,0.94)'; c.fillRect(0, 0, len, thick);
    const s = thick, cols = [CYAN, CYAN, GOLD, RED, 0x3fbf4f, 0xff8fb8];
    for (let x = 0, k = 0; x < len; x += s, k++) {
      const h = (k * 7 + 2) % 9;
      if (h < 3) pixel(c, x + 2, 2, s - 4, cols[(k * 5) % cols.length]);
      else if (h < 5) cross(c, x, 0, s, 'rgba(138,132,160,0.7)', 2);
      else { c.fillStyle = rgba(PLUM); c.fillRect(x + 2, 2, s - 4, s - 4); }
      c.fillStyle = k % 5 === 0 ? rgba(GOLD, 0.85) : 'rgba(0,0,0,0.9)';
      c.fillRect(x, 0, k % 5 === 0 ? 2 : 1, thick);
    }
    c.fillStyle = rgba(GOLD, 0.8); c.fillRect(0, 0, len, 2); c.fillRect(0, thick - 2, len, 2);
  },
  corner: {
    size: 50,
    inset: 4,
    draw(c, size) {
      // a little pixel gem: a diamond of colours, the same in every mirrored corner
      const s = (size - 6) / 5;
      c.fillStyle = INK; c.fillRect(0, 0, size, size);
      const gem = ['..c..', '.cwc.', 'cwgwc', '.cwc.', '..c..'];
      for (let r = 0; r < 5; r++) for (let k = 0; k < 5; k++) {
        const ch = gem[r][k], x = 3 + k * s, y = 3 + r * s;
        if (ch === '.') { c.fillStyle = rgba(PLUM); c.fillRect(x + 0.5, y + 0.5, s - 1, s - 1); continue; }
        pixel(c, x + 0.5, y + 0.5, s - 1, ch === 'c' ? CYAN : ch === 'w' ? 0xf3f2f2 : GOLD);
      }
      c.lineWidth = 2; c.strokeStyle = rgba(GOLD); c.strokeRect(2, 2, size - 4, size - 4);
    },
  },
};

/**
 * The HUD chips (MenuTheme.hud): a plum tile of the grid with the ink rim of the menu's tiles, a
 * cyan paint line inside it and the gold five-line ruled along its foot; a painted pixel (cyan at
 * the left, gold at the right) sits in each end cap, and the middle stays plain so the core's
 * 3-slice can stretch it.
 */
const PIXEL_HUD: HudSkin = {
  pad: 10,
  font: BUNGEE,
  // a caps-only face: readouts upper-cased in the current language (Turkish i → İ)
  upper: true,
  text: '#ffffff',
  caption: '#ffd23f',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(12, h * 0.26);
    const outer = rounded(0, 0, w, h, rad);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = rgba(DEEP); c.fill(outer);
    c.restore();
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(shadeColor(PLUM, 0.12), 0.96)); g.addColorStop(1, rgba(shadeColor(DEEP, -0.1), 0.96));
    c.fillStyle = g; c.fill(outer);
    c.save(); c.clip(outer);
    // the grid's gold five-line along the foot, and a faint row line along the top
    c.fillStyle = rgba(GOLD, 0.55); c.fillRect(0, h - 7, w, 2);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, 7, w, 1);
    c.restore();
    c.lineWidth = 3; c.strokeStyle = INK; c.stroke(rounded(1.5, 1.5, w - 3, h - 3, rad - 1));
    c.lineWidth = 1.5; c.strokeStyle = rgba(CYAN, 0.55); c.stroke(rounded(4, 4, w - 8, h - 8, rad - 3));
    // a painted pixel in each end cap
    const s = Math.max(4, Math.round(h * 0.12));
    pixel(c, 6, 6, s, CYAN);
    pixel(c, w - 6 - s, h - 9 - s, s, GOLD);
    c.restore();
  },
};

export const PIXEL_THEME: MenuTheme = {
  font: BUNGEE,
  fontScale: 0.82,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: 'upper',
  palette: {
    primary: TEAL, secondary: VIOLET, board: PLUM, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#8a84a0', accent: '#ffd23f',
    heading: '#3ee6ff', body: '#ece8f8', icon: 0xffffff, shade: 0x0a0812,
  },
  logo: {
    fill: ['#ffffff', '#b8f6ff', '#3ee6ff'],
    outline: INK,
    outlineWidth: 0.14,
    rim: '#ffd23f',
    depth: '#3a2470',
    shadow: 'rgba(62,230,255,0.45)',
    size: 118,
    upper: true,
    lineHeight: 1.0,
    emblem: { draw: pixelEmblem, size: 220, overlap: 0.24 },
  },
  skin: tilePainter,
  frame: { border: CELL_BORDER, notes: gridCard, vignette: 0.55, dim: 0.3 },
  overlays: { lose: '#ff8a9a', win: '#5dff7a', titles: ['allDone', 'timeUp'] },
  hud: PIXEL_HUD,
};
