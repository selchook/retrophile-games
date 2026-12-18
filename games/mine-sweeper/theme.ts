// Mine Sweeper's menu theme (src/core/menu-theme.ts): the minefield itself, in the game's own pixel
// look (Press Start 2P, with the house's full-height Turkish İ, Ö and Ü in front of it) and colours
// (the raised indigo covers, the dark opened floor, the red of a mine going off, the number colours,
// the gold cursor). The buttons are raised field tiles with the classic hard bevel (light top-left
// edge, dark bottom-right) that sinks into an inverted bevel when pressed, PLAY a red alarm tile,
// the rest indigo covers; hover and the chosen switch segment wear the gold cursor. A row of covers
// and opened squares with mines in it runs round the screen with a mine on a red tile in each
// corner, the how-to lies on a patch of opened floor, and a 3 x 3 corner of a field (numbers, a
// flag, a mine going off) stands behind the logo. Hard edges, no blur: every piece is painted once
// on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type HudSkin, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

const INDIGO = 0x4c54a6, COVER_HI = 0x8c95e8, COVER_RIM = 0x6a73c4, COVER_LO = 0x1b1e3d, FLOOR = 0x1a1c33;
const RED = 0xec3013, GOLD = 0xffd23f;
const INK = '#07081a';
export const NUM_COLORS = ['', '#3ee6ff', '#5dff7a', '#ff5a5a', '#c38bff', '#ffa53a', '#2fe0c8', '#ffffff', '#aab0d0'];

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/** The classic raised bevel: `b` px light on the top and left, dark on the bottom and right (inverted when `sunk`). */
function bevel(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, b: number, light: string, dark: string, sunk = false): void {
  const [tl, br] = sunk ? [dark, light] : [light, dark];
  c.fillStyle = tl;
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w - b, y + b); c.lineTo(x + b, y + b); c.lineTo(x + b, y + h - b); c.lineTo(x, y + h); c.closePath(); c.fill();
  c.fillStyle = br;
  c.beginPath(); c.moveTo(x + w, y + h); c.lineTo(x, y + h); c.lineTo(x + b, y + h - b); c.lineTo(x + w - b, y + h - b); c.lineTo(x + w - b, y + b); c.lineTo(x + w, y); c.closePath(); c.fill();
}

/** A pixel-art mine (16 x 16 grid of `p` px cells), its top-left at (x, y). */
export function mine(c: CanvasRenderingContext2D, x: number, y: number, p: number): void {
  const rows = [
    '.......k........',
    '.......k........',
    '...k..kkk..k....',
    '....kkkkkkk.....',
    '...kkwwkkkkk....',
    '...kwwkkkkkk....',
    '.kkkkkkkkkkkkk..',
    '...kkkkkkkkk....',
    '...kkkkkkkkk....',
    '....kkkkkkk.....',
    '...k..kkk..k....',
    '.......k........',
    '.......k........',
  ];
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = ch === 'w' ? '#ffffff' : '#111322';
    c.fillRect(x + i * p, y + (j + 1.5) * p, p, p);
  }));
}

/** A pixel-art flag on its pole, in a `16p` box at (x, y). */
function flag(c: CanvasRenderingContext2D, x: number, y: number, p: number): void {
  c.fillStyle = '#ec3013';
  for (const [i, j, w] of [[5, 2, 5], [5, 3, 6], [5, 4, 7], [5, 5, 6], [5, 6, 5]]) c.fillRect(x + i * p, y + j * p, w * p, p);
  c.fillStyle = '#ffd23f'; c.fillRect(x + 4 * p, y + 2 * p, p, 10 * p);
  c.fillStyle = '#f3f2f2'; c.fillRect(x + 2 * p, y + 12 * p, 6 * p, p); c.fillRect(x + 1 * p, y + 13 * p, 8 * p, p);
}

/** A number in the field's face and colour, centred at (x, y). */
function number(c: CanvasRenderingContext2D, n: number, x: number, y: number, size: number): void {
  c.save();
  c.font = `${size}px "Press Start 2P", monospace`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineWidth = Math.max(2, size * 0.16); c.strokeStyle = '#000'; c.lineJoin = 'round';
  c.strokeText(String(n), x, y + size * 0.06);
  c.fillStyle = NUM_COLORS[n]; c.fillText(String(n), x, y + size * 0.06);
  c.restore();
}

/** A raised cover tile, `s` wide at (x, y), as in the field. */
function cover(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  const b = Math.max(2, Math.round(s * 0.1));
  c.fillStyle = rgba(COVER_LO); c.fillRect(x, y, s, s);
  c.fillStyle = rgba(INDIGO); c.fillRect(x + 1, y + 1, s - 2, s - 2);
  bevel(c, x + 1, y + 1, s - 2, s - 2, b, rgba(COVER_HI), rgba(0x2c3170));
}

/**
 * The field tile: a flat face in the piece's colour inside the classic hard bevel and a black
 * outline; a press inverts the bevel and shifts the face, as a cell does; hover and the chosen
 * switch segment wear the gold cursor; a disabled tile is slate. Wide buttons carry a little mine
 * at one end. The track is a strip of opened floor; the board a field's dark frame.
 */
const fieldPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'track' || kind === 'board') {
    c.fillStyle = INK; c.fillRect(-3, -3, w + 6, h + 6);
    c.fillStyle = rgba(FLOOR); c.fillRect(0, 0, w, h);
    const s = kind === 'track' ? Math.max(16, h) : 40;
    c.fillStyle = 'rgba(11,12,26,0.9)';
    for (let x = s; x < w; x += s) c.fillRect(x - 1, 0, 2, h);
    for (let y = s; y < h; y += s) c.fillRect(0, y - 1, w, 2);
    bevel(c, 0, 0, w, h, 4, 'rgba(0,0,0,0.55)', rgba(COVER_RIM, 0.7));
    return;
  }
  const col = off ? 0x3a3d5a : o.color;
  const b = Math.max(4, Math.min(8, Math.round(h * 0.09)));
  const dy = down ? 2 : 0;
  // the outline and the drop under the tile
  c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(2, 6, w, h);
  c.fillStyle = INK; c.fillRect(-3, -3, w + 6, h + 6);
  if (kind === 'round') {
    c.fillStyle = rgba(col); c.fillRect(0, 0, w, h);
    bevel(c, 0, 0, w, h, b, rgba(shadeColor(col, 0.45)), rgba(shadeColor(col, -0.5)), down);
  } else {
    c.fillStyle = rgba(col); c.fillRect(0, 0, w, h);
    bevel(c, 0, 0, w, h, b, rgba(shadeColor(col, 0.45)), rgba(shadeColor(col, -0.5)), down);
    if (!off) {
      // a light band on the face's top, as the cover's highlight
      c.fillStyle = rgba(shadeColor(col, 0.2)); c.fillRect(b + 2, b + 2 + dy, w - 2 * b - 4, 4);
      if (kind === 'button' && w >= 200 && h >= 70) mine(c, b + 10, (h - 13 * 3 - 12) / 2 + dy, 3);
    }
  }
  if (over || on) {
    c.lineWidth = 5; c.strokeStyle = rgba(over ? P.trim : GOLD); c.strokeRect(-1.5, -1.5, w + 3, h + 3);
  }
};

/** The how-to card and the pause and result screens' card: a patch of opened floor in the field's frame. */
const floorCard: NotesPainter = (c, w, h) => {
  c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(6, 10, w, h);
  c.fillStyle = INK; c.fillRect(0, 0, w, h);
  c.fillStyle = rgba(COVER_RIM); c.fillRect(4, 4, w - 8, h - 8);
  c.fillStyle = 'rgba(13,15,31,0.97)'; c.fillRect(12, 12, w - 24, h - 24);
  // the opened squares of the floor
  const s = 44;
  c.fillStyle = 'rgba(26,28,51,0.9)';
  for (let y = 14; y < h - 14; y += s) for (let x = 14; x < w - 14; x += s) c.fillRect(x, y, Math.min(s - 3, w - 14 - x), Math.min(s - 3, h - 14 - y));
  bevel(c, 12, 12, w - 24, h - 24, 4, 'rgba(0,0,0,0.6)', rgba(COVER_HI, 0.5));
  // a covered square with a mine under each corner, as a reminder
  for (const [x, y] of [[18, 18], [w - 18 - 30, 18], [18, h - 18 - 30], [w - 18 - 30, h - 18 - 30]]) {
    c.fillStyle = rgba(RED); c.fillRect(x, y, 30, 30);
    mine(c, x - 1, y - 3, 2);
  }
};

/** The emblem: a 3 x 3 corner of a field: numbers, a flag on a cover and a mine going off. */
export function sweeperEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100, s = 27 * u, b = s * 3, x0 = (size - b) / 2, y0 = (size - b) / 2 + 3 * u;
  const halo = c.createRadialGradient(size / 2, size / 2, 4 * u, size / 2, size / 2, 52 * u);
  halo.addColorStop(0, 'rgba(236,48,19,0.45)'); halo.addColorStop(1, 'rgba(236,48,19,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  c.fillStyle = INK; c.fillRect(x0 - 5 * u, y0 - 5 * u, b + 10 * u, b + 10 * u);
  c.fillStyle = rgba(COVER_RIM); c.fillRect(x0 - 3 * u, y0 - 3 * u, b + 6 * u, b + 6 * u);
  const cells: Array<number | 'c' | 'f' | 'm'> = [1, 1, 'c', 2, 'm', 'f', 1, 2, 'c'];
  cells.forEach((v, i) => {
    const x = x0 + (i % 3) * s, y = y0 + Math.floor(i / 3) * s;
    if (v === 'c' || v === 'f') { cover(c, x, y, s); if (v === 'f') flag(c, x + s * 0.12, y + s * 0.06, s / 18); return; }
    c.fillStyle = '#0b0c1a'; c.fillRect(x, y, s, s);
    c.fillStyle = v === 'm' ? rgba(RED) : rgba(FLOOR); c.fillRect(x + 1.2 * u, y + 1.2 * u, s - 2.4 * u, s - 2.4 * u);
    if (v === 'm') mine(c, x + s * 0.06, y - s * 0.04, s / 17);
    else number(c, v, x + s / 2, y + s / 2, s * 0.55);
  });
}

/** Round the screen: a row of field squares, covered and opened, a mine on a red square now and then. */
const FIELD_BORDER: BorderStyle = {
  thick: 22,
  inset: 8,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 0, len, thick);
    for (let x = 0, k = 0; x < len; x += thick, k++) {
      const h = (k * 5 + 1) % 13;
      if (h === 0) { c.fillStyle = rgba(RED); c.fillRect(x + 1, 1, thick - 2, thick - 2); mine(c, x + 1, -1, (thick - 2) / 16); }
      else if (h < 5) { c.fillStyle = rgba(FLOOR); c.fillRect(x + 1, 1, thick - 2, thick - 2); }
      else cover(c, x + 1, 1, thick - 2);
    }
  },
  corner: {
    size: 46,
    inset: 4,
    draw(c, size) {
      c.fillStyle = INK; c.fillRect(0, 0, size, size);
      c.fillStyle = rgba(RED); c.fillRect(3, 3, size - 6, size - 6);
      bevel(c, 3, 3, size - 6, size - 6, 4, rgba(0xff7a5a), rgba(0x7a1408));
      mine(c, 5, 2, (size - 10) / 16);
    },
  },
};

/** The difficulty buttons' faces (the Play scene's CHOOSE DIFFICULTY screen), painted ahead. */
export const DIFF_COLORS = [0x2f8a4f, 0xc77a14, 0xb3261e];
export const DIFF_SIZES = [{ w: 440, h: 96 }, { w: 360, h: 96 }];

/**
 * The HUD chips: the field's counter window, a pane of opened floor sunk into a raised indigo cover
 * frame (the cover's light top-left bevel outside, the floor's dark inverted bevel inside, an ink
 * outline, a hard drop). Square pixel edges, flat fills, no blur; Press Start 2P digits.
 */
const HUD_SKIN: HudSkin = {
  pad: 6,
  font: 'Ayvago Pixel TR", "Press Start 2P',
  weight: 'normal',
  text: '#ffffff',
  caption: '#ffd23f',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(1, 4, w + 2, h);
    c.fillStyle = INK; c.fillRect(-2, -2, w + 4, h + 4);
    c.fillStyle = rgba(INDIGO); c.fillRect(0, 0, w, h);
    bevel(c, 0, 0, w, h, 3, rgba(COVER_HI), rgba(COVER_LO));
    c.fillStyle = 'rgba(13,15,31,0.97)'; c.fillRect(5, 5, w - 10, h - 10);
    bevel(c, 5, 5, w - 10, h - 10, 2, 'rgba(0,0,0,0.7)', rgba(COVER_RIM, 0.8));
    c.restore();
  },
};

export const SWEEPER_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: 0xc8321c, secondary: INDIGO, board: FLOOR, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#8a90c8', accent: '#ffd23f',
    heading: '#ff5a5a', body: '#e8eaff', icon: 0xffffff, shade: 0x04050f,
  },
  logo: {
    fill: ['#ffffff', '#c8ccff', '#8c95e8'],
    outline: INK,
    outlineWidth: 0.16,
    rim: '#ec3013',
    depth: '#1b1e3d',
    bevel: false,
    shadow: 'rgba(236,48,19,0.45)',
    size: 92,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: sweeperEmblem, size: 200, overlap: 0.22 },
  },
  skin: fieldPainter,
  pieces: DIFF_COLORS.flatMap((color) => DIFF_SIZES.map(({ w, h }) => ({ kind: 'button' as const, w, h, color }))),
  frame: { border: FIELD_BORDER, notes: floorCard, vignette: 0.55, dim: 0.3 },
  overlays: { lose: '#ff5a5a', win: '#5dff7a', titles: ['timeUp'] },
  hud: HUD_SKIN,
};
