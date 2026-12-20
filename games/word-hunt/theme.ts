// Word Hunt's menu theme (src/core/menu-theme.ts): a puzzle page under a desk lamp at night, in
// the game's own pieces. Grandstander, a white-and-tile-blue logo with a pink highlighter rim over
// a little letter grid with a pink capsule round its middle row and a magnifying glass. The buttons
// are letter tiles like the grid's (PLAY a pink highlighter tile, the rest the Kenney tile blue)
// with a raised rim, a sunk inner square and a darker side under them; hover lights a yellow
// highlighter glow. The switch sits in a sunk navy slot with a faint tile grid, a row of little
// tiles runs round the screen (every few a highlighted one) with a magnifying glass in each
// corner, and the how-to is written on a ruled puzzle-book page with a pink highlighter stroke.
// Every piece is painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { GRANDSTANDER } from '@core/fonts/grandstander';

/** The level-clear card's height (PlayScene; widths: the grid, landscape 580, portrait 660). */
export const CLEAR_H = 220;

const PINK = 0xff4fa3, TILE = 0x2a9fd6, NAVY = 0x14213d, YELLOW = 0xffd23f, GREEN = 0x5dff7a;
const INK = '#0d1830';
const FACE = `"${GRANDSTANDER}", "Nunito", sans-serif`;

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A letter tile as on the grid: a rim, a sunk inner square, a dark line under its top; s wide at (x, y). */
export function tile(c: CanvasRenderingContext2D, x: number, y: number, s: number, col = TILE, letter = ''): void {
  const r = s * 0.12;
  c.fillStyle = rgba(shadeColor(col, -0.45)); c.fill(rounded(x, y + s * 0.06, s, s, r));
  c.fillStyle = rgba(shadeColor(col, 0.12)); c.fill(rounded(x, y, s, s, r));
  const k = s * 0.14;
  c.fillStyle = rgba(shadeColor(col, -0.1)); c.fillRect(x + k, y + k, s - k * 2, s - k * 2);
  c.fillStyle = rgba(shadeColor(col, -0.38)); c.fillRect(x + k, y + k, s - k * 2, Math.max(1, s * 0.03));
  if (letter) {
    c.save();
    c.font = `${Math.round(s * 0.6)}px ${FACE}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineJoin = 'round'; c.lineWidth = Math.max(2, s * 0.08); c.strokeStyle = 'rgba(0,0,0,0.75)';
    c.strokeText(letter, x + s / 2, y + s * 0.54);
    c.fillStyle = '#ffffff'; c.fillText(letter, x + s / 2, y + s * 0.54);
    c.restore();
  }
}

/** A highlighter capsule from (x1, y1) to (x2, y2), `r` its half height. */
function capsule(c: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, r: number, col: number, a: number): void {
  c.save();
  c.translate(x1, y1); c.rotate(Math.atan2(y2 - y1, x2 - x1));
  const len = Math.hypot(x2 - x1, y2 - y1);
  c.fillStyle = rgba(col, a); c.fill(rounded(-r, -r, len + r * 2, r * 2, r));
  c.lineWidth = Math.max(1.5, r * 0.14); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.stroke(rounded(-r, -r, len + r * 2, r * 2, r));
  c.restore();
}

/** A magnifying glass, the lens centred at (x, y) with radius r, the handle to the lower right. */
function glass(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.save();
  c.lineCap = 'round';
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = r * 0.3; c.shadowOffsetY = r * 0.1;
  c.strokeStyle = '#5a3a1e'; c.lineWidth = r * 0.42;
  c.beginPath(); c.moveTo(x + r * 0.8, y + r * 0.8); c.lineTo(x + r * 1.75, y + r * 1.75); c.stroke();
  c.restore();
  c.save();
  c.lineCap = 'round'; c.strokeStyle = '#8a5a2e'; c.lineWidth = r * 0.22;
  c.beginPath(); c.moveTo(x + r * 0.95, y + r * 0.95); c.lineTo(x + r * 1.65, y + r * 1.65); c.stroke();
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(160,220,255,0.12)');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#e8eef8'; c.lineWidth = r * 0.2; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = 'rgba(120,140,170,0.9)'; c.lineWidth = r * 0.06; c.beginPath(); c.arc(x, y, r * 1.08, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = r * 0.1;
  c.beginPath(); c.arc(x, y, r * 0.66, Math.PI * 1.1, Math.PI * 1.45); c.stroke();
  c.restore();
}

/**
 * The letter tile: a rounded face in the piece's colour with a lighter raised rim, a sunk inner
 * panel with a dark line under its top edge (the Kenney tile's look) and a darker side under it.
 * Hover glows yellow like a highlighter, a press pushes the tile onto its side, the chosen switch
 * segment wears a yellow rim, a disabled tile is slate. The track is a sunk navy slot with a
 * faint tile grid; the board a navy panel with a cyan edge.
 */
const tilePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    const shape = rounded(0, 0, w, h, Math.min(h / 2, sunk ? h / 2 : 20));
    c.save();
    c.shadowColor = sunk ? 'rgba(0,0,0,0.5)' : 'rgba(62,200,255,0.3)'; c.shadowBlur = sunk ? 6 : 14;
    c.fillStyle = sunk ? '#08101f' : rgba(NAVY); c.fill(shape);
    c.restore();
    c.save(); c.clip(shape);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sunk ? 'rgba(0,0,0,0.5)' : 'rgba(42,159,214,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(42,159,214,0.14)'; c.lineWidth = 1.5;
    const step = sunk ? 16 : 22;
    for (let x = step; x < w; x += step) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = step; y < h; y += step) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.restore();
    c.lineWidth = 2.5; c.strokeStyle = sunk ? 'rgba(120,180,230,0.35)' : 'rgba(62,230,255,0.7)';
    c.stroke(rounded(1.25, 1.25, w - 2.5, h - 2.5, Math.min(h / 2, sunk ? h / 2 : 20) - 1));
    return;
  }
  const col = off ? 0x56627a : o.color;
  const side = 6, fh = h - side;
  const rad = round ? Math.min(w, fh) / 2 : Math.min(fh * 0.24, 16);
  const top = down ? side - 1 : 0;
  const face = (y: number, i = 0): Path2D => {
    if (!round) return rounded(i, y + i, w - i * 2, fh - i * 2, rad - i);
    const p = new Path2D(); p.arc(w / 2, y + fh / 2, Math.min(w, fh) / 2 - i, 0, Math.PI * 2); return p;
  };
  // the side under the face, and the glow round it
  c.save();
  c.shadowColor = over ? rgba(YELLOW, 0.95) : 'rgba(0,0,0,0.5)';
  c.shadowBlur = over ? 22 : 8; c.shadowOffsetY = over ? 0 : 3;
  c.fillStyle = rgba(shadeColor(col, -0.5)); c.fill(face(side));
  c.restore();
  // the raised rim, a shade lighter
  c.fillStyle = rgba(shadeColor(col, 0.16)); c.fill(face(top));
  // the sunk inner panel and its dark line along the top
  const k = Math.min(9, fh * 0.13);
  const inner = round ? face(top, k) : rounded(k, top + k, w - k * 2, fh - k * 2, Math.max(2, rad - k));
  const body = c.createLinearGradient(0, top, 0, top + fh);
  body.addColorStop(0, rgba(shadeColor(col, down ? -0.12 : -0.02)));
  body.addColorStop(1, rgba(shadeColor(col, -0.16)));
  c.fillStyle = body; c.fill(inner);
  if (!off) {
    c.save(); c.clip(inner);
    c.fillStyle = rgba(shadeColor(col, -0.45), 0.9); c.fillRect(0, top + k, w, 2.5);
    const gl = c.createLinearGradient(0, top + k, 0, top + fh * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.16)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, top + k + 2.5, w, fh * 0.4);
    c.restore();
  }
  c.lineWidth = 2; c.strokeStyle = rgba(shadeColor(col, -0.55), 0.9); c.stroke(face(top, 1));
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.9); c.shadowBlur = over ? 12 : 6;
    c.lineWidth = 4; c.strokeStyle = rgba(P.trim); c.stroke(face(top, 2));
    c.restore();
  }
};

/**
 * The puzzle-book page behind the how-to and on the pause and result screens: cream paper with
 * faint blue rules, a pink margin line, a folded corner and a pink highlighter stroke at the top.
 */
const pageCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 18);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 20; c.shadowOffsetY = 8;
  c.fillStyle = '#fbf5e3'; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(230,215,180,0.35)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(70,130,210,0.16)';
  for (let y = 44; y < h - 6; y += 30) c.fillRect(0, y, w, 2);
  c.fillStyle = 'rgba(255,79,163,0.35)'; c.fillRect(34, 0, 2, h);
  // the folded corner, bottom right
  const f = 34;
  c.fillStyle = 'rgba(20,33,61,0.9)';
  c.beginPath(); c.moveTo(w - f, h); c.lineTo(w, h - f); c.lineTo(w, h); c.closePath(); c.fill();
  c.fillStyle = '#e6d6ae';
  c.beginPath(); c.moveTo(w - f, h); c.lineTo(w, h - f); c.lineTo(w - f, h - f); c.closePath(); c.fill();
  c.restore();
  c.lineWidth = 3; c.strokeStyle = 'rgba(42,159,214,0.8)'; c.stroke(rounded(1.5, 1.5, w - 3, h - 3, 17));
  // a pink highlighter stroke along the top edge
  c.save();
  c.globalAlpha = 0.8; c.strokeStyle = rgba(PINK); c.lineCap = 'round'; c.lineWidth = 9;
  c.beginPath(); c.moveTo(w * 0.32, 8); c.lineTo(w * 0.68, 8); c.stroke();
  c.restore();
};

/** The emblem: a 3 x 3 letter grid, a pink capsule round its middle row, a green one down a diagonal, a magnifying glass. */
export function huntEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100, s = 22 * u, gap = 2 * u;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 0, 4 * u, 0, 0, 50 * u);
  halo.addColorStop(0, 'rgba(42,159,214,0.4)'); halo.addColorStop(1, 'rgba(42,159,214,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  const x0 = -1.5 * s - gap, y0 = -1.5 * s - gap - 4 * u;
  const rows = ['KSE', 'ABC', 'YTL'];
  const cx = (k: number): number => x0 + k * (s + gap) + s / 2;
  const cy = (k: number): number => y0 + k * (s + gap) + s / 2;
  for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) tile(c, cx(k) - s / 2, cy(r) - s / 2, s, TILE, rows[r][k]);
  capsule(c, cx(0), cy(0), cx(2), cy(2), s * 0.42, GREEN, 0.35);
  capsule(c, cx(0), cy(1), cx(2), cy(1), s * 0.44, PINK, 0.45);
  glass(c, cx(2) + 2 * u, cy(2) + 2 * u, 13 * u);
  c.restore();
}

/** Round the screen: a row of little tiles, every fifth highlighted; a magnifying glass in each corner. */
const TILE_BORDER: BorderStyle = {
  thick: 20,
  inset: 10,
  edge(c, len, thick) {
    const s = 14, step = 24, y = (thick - s) / 2;
    let k = 0;
    for (let x = 4; x + s <= len; x += step, k++) {
      const hot = k % 5 === 2;
      c.globalAlpha = hot ? 1 : 0.7;
      tile(c, x, y, s, hot ? PINK : TILE);
    }
    c.globalAlpha = 1;
  },
  corner: {
    size: 52,
    inset: 6,
    draw(c, size) {
      tile(c, 4, 4, size * 0.5, YELLOW);
      glass(c, size * 0.42, size * 0.42, size * 0.22);
    },
  },
};

/**
 * The HUD chips: a dark letter tile like the buttons (a darker side under the face, a raised rim,
 * a sunk inner panel with its dark line along the top) in the night navy of the board, with the
 * board's cyan edge. Plain runs only, so the 3-slice stretch keeps it whole.
 */
export const HUD_SKIN: HudSkin = {
  pad: 10,
  font: GRANDSTANDER,
  weight: '900',
  text: '#ffffff',
  caption: '#ffd23f',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const col = 0x1c3260;
    const side = 4, fh = h - side;
    const rad = Math.min(fh * 0.3, 14);
    c.save(); c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 7; c.shadowOffsetY = 2;
    c.fillStyle = rgba(shadeColor(col, -0.55), 0.97); c.fill(rounded(0, side, w, fh, rad)); c.restore();
    c.fillStyle = rgba(shadeColor(col, 0.14), 0.96); c.fill(rounded(0, 0, w, fh, rad));
    const k = 4;
    const inner = rounded(k, k, w - k * 2, fh - k * 2, Math.max(2, rad - k));
    const body = c.createLinearGradient(0, k, 0, fh - k);
    body.addColorStop(0, rgba(col, 0.97)); body.addColorStop(1, rgba(shadeColor(col, -0.25), 0.97));
    c.fillStyle = body; c.fill(inner);
    c.save(); c.clip(inner);
    c.fillStyle = rgba(shadeColor(col, -0.55), 0.9); c.fillRect(0, k, w, 2);
    const gl = c.createLinearGradient(0, k + 2, 0, fh * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.12)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, k + 2, w, fh * 0.4);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = 'rgba(62,230,255,0.6)'; c.stroke(rounded(1, 1, w - 2, fh - 2, rad - 1));
    c.restore();
  },
};

export const HUNT_THEME: MenuTheme = {
  font: GRANDSTANDER,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: PINK, secondary: TILE, board: NAVY, trim: YELLOW,
    label: '#ffffff', labelStroke: INK, muted: '#9fb6d9', accent: '#ffd23f',
    heading: '#d62f7f', body: '#1d2a4a', icon: 0xffffff, shade: 0x070d1c,
  },
  logo: {
    fill: ['#ffffff', '#d8f4ff', '#5cc8f2'],
    outline: INK,
    outlineWidth: 0.13,
    rim: '#ff4fa3',
    depth: '#0d2a55',
    shadow: 'rgba(0,0,0,0.55)',
    size: 128,
    upper: true,
    lineHeight: 0.92,
    emblem: { draw: huntEmblem, size: 220, overlap: 0.3 },
  },
  skin: tilePainter,
  frame: { border: TILE_BORDER, notes: pageCard, vignette: 0.55, dim: 0.25 },
  overlays: { lose: '#c62828', win: '#1e8a4a', titles: ['allFound', 'timeUp'] },
  cards: [{ w: 580, h: CLEAR_H }, { w: 660, h: CLEAR_H }],
  hud: HUD_SKIN,
};
