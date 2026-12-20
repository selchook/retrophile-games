// Block Burst's menu theme (src/core/menu-theme.ts): the game's bevelled candy blocks on a frosted
// night-violet board, in Bungee, square and solid like the blocks. The buttons are blocks (a flat
// face with four bevels, light on top and dark below, as the Kenney tiles in play; PLAY a green go
// block), the knobs small blocks, the switches sit in a frosted groove, a row of little blocks in
// the six colours borders the screen with an L piece in each corner, the how-to is written on a
// frosted glass card, and a little board with a full row blasting in a beam of light stands behind
// the logo. Every piece is painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { BUNGEE } from '@core/fonts/bungee';
import { TINTS } from './logic';

const GREEN = 0x3fbf4a, BLUE = 0x2f86d8, NIGHT = 0x16123a, GOLD = 0xffd23f;
const INK = '#120c2e';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/**
 * A bevelled block like the puzzle tiles in play, w x h at (x, y): a flat face in its colour and
 * four bevels (`b` deep), the top one lightest, the sides lighter, the bottom one darkest; `sunk`
 * turns the light round (a pressed key).
 */
export function block(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: number, b: number, sunk = false): void {
  const light = (k: number) => rgba(shadeColor(col, sunk ? -k : k));
  const quad = (pts: number[][], fill: string) => {
    c.fillStyle = fill; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (const p of pts.slice(1)) c.lineTo(p[0], p[1]);
    c.closePath(); c.fill();
  };
  const x2 = x + w, y2 = y + h;
  quad([[x, y], [x2, y], [x2 - b, y + b], [x + b, y + b]], light(0.42));
  quad([[x, y], [x + b, y + b], [x + b, y2 - b], [x, y2]], light(0.2));
  quad([[x2, y], [x2, y2], [x2 - b, y2 - b], [x2 - b, y + b]], light(0.12));
  quad([[x, y2], [x + b, y2 - b], [x2 - b, y2 - b], [x2, y2]], light(-0.32));
  c.fillStyle = rgba(col); c.fillRect(x + b, y + b, w - b * 2, h - b * 2);
}

/**
 * The block skin: buttons, plates and knobs are bevelled blocks (a soft shadow under them); hover
 * rims them gold, a press turns the bevels round and pushes the face down, the chosen switch
 * segment has a gold rim, a disabled one is slate. The track is a frosted groove, the board the
 * game's frosted glass slab with its violet rim.
 */
const blockPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track', r = sunk ? 10 : 22;
    c.save(); c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = sunk ? 6 : 18; c.shadowOffsetY = sunk ? 0 : 6;
    c.fillStyle = sunk ? 'rgba(8,6,24,0.9)' : 'rgba(16,12,40,0.9)'; c.fill(rounded(0, 0, w, h, r)); c.restore();
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sunk ? 'rgba(0,0,0,0.4)' : 'rgba(255,255,255,0.14)'); g.addColorStop(0.45, 'rgba(255,255,255,0.03)'); g.addColorStop(1, 'rgba(139,92,255,0.12)');
    c.fillStyle = g; c.fill(rounded(0, 0, w, h, r));
    if (!sunk) {
      c.save(); c.clip(rounded(0, 0, w, h, r));
      c.strokeStyle = 'rgba(255,255,255,0.05)'; c.lineWidth = 1.5;
      for (let x = 20; x < w; x += 40) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
      for (let y = 20; y < h; y += 40) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
      c.restore();
    }
    c.save(); c.shadowColor = '#8b5cff'; c.shadowBlur = sunk ? 0 : 14;
    c.lineWidth = sunk ? 2 : 3; c.strokeStyle = sunk ? 'rgba(170,140,255,0.4)' : 'rgba(170,140,255,0.9)'; c.stroke(rounded(1, 1, w - 2, h - 2, r - 1));
    c.restore();
    return;
  }
  const col = off ? 0x4a4866 : o.color;
  const round = kind === 'round';
  const s = round ? Math.min(w, h) - 8 : 0;
  const bx = round ? (w - s) / 2 : 0, by = round ? (h - s) / 2 : 0, bw = round ? s : w, bh = round ? s : h - 4;
  const bev = Math.max(6, Math.round(Math.min(bw, bh) * 0.12)), dy = down ? 3 : 0;
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.9) : 'rgba(0,0,0,0.55)'; c.shadowBlur = over ? 18 : 10; c.shadowOffsetY = over ? 0 : 5;
  c.fillStyle = rgba(shadeColor(col, -0.4)); c.fillRect(bx, by + dy, bw, bh);
  c.restore();
  block(c, bx, by + dy, bw, bh, col, bev, down);
  if (on || over) { c.lineWidth = 4; c.strokeStyle = rgba(P.trim); c.strokeRect(bx + 2, by + dy + 2, bw - 4, bh - 4); }
  else { c.lineWidth = 2; c.strokeStyle = 'rgba(0,0,0,0.35)'; c.strokeRect(bx + 1, by + dy + 1, bw - 2, bh - 2); }
};

/** The frosted glass card behind the how-to and on the pause and result screens. */
const glassCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 26);
  c.save(); c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 22; c.shadowOffsetY = 8;
  c.fillStyle = 'rgba(18,14,44,0.93)'; c.fill(shape); c.restore();
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255,255,255,0.14)'); g.addColorStop(0.4, 'rgba(255,255,255,0.03)'); g.addColorStop(1, 'rgba(139,92,255,0.14)');
  c.fillStyle = g; c.fill(shape);
  c.save(); c.clip(shape);
  c.strokeStyle = 'rgba(255,255,255,0.04)'; c.lineWidth = 1.5;
  for (let x = 24; x < w; x += 48) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
  for (let y = 24; y < h; y += 48) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  c.restore();
  c.save(); c.shadowColor = '#8b5cff'; c.shadowBlur = 12;
  c.lineWidth = 3; c.strokeStyle = 'rgba(170,140,255,0.85)'; c.stroke(rounded(1.5, 1.5, w - 3, h - 3, 25));
  c.restore();
  // six little blocks along the top, one of each colour
  TINTS.forEach((t, i) => block(c, w / 2 + (i - 3) * 26 + 2, 6, 22, 22, t, 5));
};

/** The emblem: a little 5 x 4 board with a full row blasting in a beam of light. */
export function blastEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100, s = 17 * u, x0 = -2.5 * s, y0 = -2 * s;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 0, 4 * u, 0, 0, 50 * u);
  halo.addColorStop(0, 'rgba(139,92,255,0.45)'); halo.addColorStop(1, 'rgba(139,92,255,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  // the board's glass
  c.fillStyle = 'rgba(16,12,40,0.9)'; c.fill(rounded(x0 - 4 * u, y0 - 4 * u, 5 * s + 8 * u, 4 * s + 8 * u, 6 * u));
  c.lineWidth = 2 * u; c.strokeStyle = 'rgba(170,140,255,0.9)'; c.stroke(rounded(x0 - 4 * u, y0 - 4 * u, 5 * s + 8 * u, 4 * s + 8 * u, 6 * u));
  const map = ['01.23', '4.105', '22222', '3.4.1'];
  map.forEach((row, r) => [...row].forEach((ch, k) => {
    if (ch === '.') return;
    block(c, x0 + k * s + 1 * u, y0 + r * s + 1 * u, s - 2 * u, s - 2 * u, TINTS[Number(ch)], 3 * u);
  }));
  // the beam across the full row
  const by = y0 + 2.5 * s;
  const g = c.createLinearGradient(0, by - s * 0.9, 0, by + s * 0.9);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(x0 - 12 * u, by - s * 0.9, 5 * s + 24 * u, s * 1.8);
  // sparks
  c.fillStyle = '#ffffff';
  for (const [sx, sy, sr] of [[-46, -6, 2.4], [46, 6, 2.2], [-38, 12, 1.6], [40, -12, 1.8]]) {
    c.beginPath(); c.arc(sx * u, sy * u + by, sr * u, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

/** Round the screen: little blocks in the six colours; an L piece in each corner. */
const BLOCK_BORDER: BorderStyle = {
  thick: 20,
  inset: 8,
  edge(c, len, thick) {
    const s = 14, step = 30;
    let i = 0;
    for (let x = 4; x + s <= len; x += step, i++) block(c, x, (thick - s) / 2, s, s, TINTS[i % TINTS.length], 3);
  },
  corner: {
    size: 50,
    inset: 4,
    draw(c) {
      const s = 20;
      block(c, 4, 4, s, s, TINTS[3], 4);
      block(c, 4, 4 + s + 2, s, s, TINTS[3], 4);
      block(c, 4 + s + 2, 4, s, s, TINTS[3], 4);
    },
  },
};

/**
 * The HUD chips (and the pause button): one of the game's bevelled blocks in the board's night
 * violet (light top bevel, darker sides, the darkest foot) with a soft shadow under it and a
 * violet rim. The side bevels are in the end caps; the face and the top and bottom bevels run
 * plain in between.
 */
const HUD_SKIN: HudSkin = {
  pad: 10,
  font: BUNGEE,
  // a caps-only face: readouts upper-cased in the current language (Turkish i → İ)
  upper: true,
  weight: 'normal',
  text: '#ffffff',
  caption: '#ffd23f',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const col = 0x3a2c86, bev = Math.max(5, Math.round(h * 0.11));
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 4;
    c.fillStyle = rgba(shadeColor(col, -0.4)); c.fillRect(0, 0, w, h);
    c.restore();
    block(c, 0, 0, w, h, col, bev);
    const g = c.createLinearGradient(0, bev, 0, h - bev);
    g.addColorStop(0, 'rgba(255,255,255,0.08)'); g.addColorStop(1, 'rgba(0,0,0,0.18)');
    c.fillStyle = g; c.fillRect(bev, bev, w - bev * 2, h - bev * 2);
    c.lineWidth = 2; c.strokeStyle = INK; c.strokeRect(1, 1, w - 2, h - 2);
    c.restore();
  },
};

export const BLAST_THEME: MenuTheme = {
  font: BUNGEE,
  fontScale: 0.92,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: 'upper',
  palette: {
    primary: GREEN, secondary: BLUE, board: NIGHT, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#a8a0d0', accent: '#ffd23f',
    heading: '#ff79c6', body: '#ece8ff', icon: 0xffffff, shade: 0x07051a,
  },
  logo: {
    fill: ['#ffffff', '#ffe58a', '#ff9a3c'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#8b5cff',
    depth: '#3a1f7a',
    shadow: 'rgba(139,92,255,0.45)',
    size: 112,
    upper: true,
    lineHeight: 0.95,
    emblem: { draw: blastEmblem, size: 220, overlap: 0.28 },
  },
  skin: blockPainter,
  frame: { border: BLOCK_BORDER, notes: glassCard, vignette: 0.55, dim: 0.3 },
  overlays: { lose: '#ff8a8a', win: '#ffd23f' },
  hud: HUD_SKIN,
};
