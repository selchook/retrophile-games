// Mangala's menu theme (src/core/menu-theme.ts): a coffeehouse board and İznik tiles. Shrikhand's
// warm letters in honey gold with a turquoise rim; the buttons are glazed tiles (PLAY turquoise, the
// rest cobalt) with a cream line and a row of dots painted round the glaze and little eight-pointed
// stars in the corners of the big ones; the switches sit in a carved walnut groove; the how-to is on
// a walnut panel framed by a band of cobalt tiles with a star in each corner; a tile band of
// turquoise lozenges runs round the screen with a Seljuk star in each corner; and a small carved
// board full of glass marbles stands behind the logo. Every piece is painted once on a canvas under
// the Ayvago intro.
import { shadeColor, type HudSkin, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';
import { SHRIKHAND } from '@core/fonts/shrikhand';
import { grain, paintMarble, paintPit, star } from './board';

const TURQ = 0x17a398, COBALT = 0x1f4e9c, WOOD = 0x2a170b, GOLD = 0xf2c14e, CORAL = 0xe2513c;
const INK = '#1a0c05';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A row of painted dots along a rounded rectangle's outline (a glaze rim). */
function dotsAlong(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, gap: number, r: number, color: string): void {
  c.fillStyle = color;
  for (let a = x + gap / 2; a < x + w; a += gap) {
    c.beginPath(); c.arc(a, y, r, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(a, y + h, r, 0, Math.PI * 2); c.fill();
  }
  for (let b = y + gap / 2; b < y + h; b += gap) {
    c.beginPath(); c.arc(x, b, r, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(x + w, b, r, 0, Math.PI * 2); c.fill();
  }
}

/**
 * The glazed tile: a rounded face in the piece's colour with a deep glaze (lighter at the top, a
 * gloss band), a cream line painted inside with a row of dots, little stars in the corners of the
 * big buttons. Hover glows gold, a press sinks it, the chosen switch segment wears a gold rim, a
 * disabled piece is a dull grey glaze. The track is a carved walnut groove with a row of tiny stars;
 * the board a walnut panel with a gold edge.
 */
const tilePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(h * 0.3, 18);
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, i, w - i * 2, h - i * 2, rad - i * 0.5);
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const outer = shape(0);
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = sunk ? 6 : 14; c.shadowOffsetY = sunk ? 0 : 4;
    c.fillStyle = rgba(sunk ? 0x120904 : WOOD); c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    if (!sunk) grain(c, 0, 0, w, h, o.seed, 1.1, 6);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sunk ? 'rgba(0,0,0,0.6)' : 'rgba(255,210,150,0.07)'); g.addColorStop(1, sunk ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,0.25)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (sunk) for (let x = 16; x < w - 8; x += 30) star(c, x, h / 2, 3.2, 'rgba(23,163,152,0.3)');
    c.restore();
    c.lineWidth = 2; c.strokeStyle = sunk ? 'rgba(242,193,78,0.28)' : rgba(GOLD, 0.55); c.stroke(shape(1));
    return;
  }
  const col = off ? 0x5d5a58 : o.color;
  c.save();
  c.translate(0, down ? 3 : 0);
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.9) : 'rgba(0,0,0,0.6)';
  c.shadowBlur = down ? 4 : over ? 20 : 10;
  c.shadowOffsetY = down ? 1 : over ? 2 : 5;
  c.fillStyle = rgba(shadeColor(col, -0.4)); c.fill(outer);
  c.restore();
  const body = c.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0.1 : 0.35)));
  body.addColorStop(0.5, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.35)));
  c.fillStyle = body; c.fill(outer);
  c.save();
  c.clip(outer);
  // the glaze's depth: a soft light pool and a gloss band
  const pool = c.createRadialGradient(w * 0.35, h * 0.2, 2, w * 0.35, h * 0.2, Math.max(w, h) * 0.7);
  pool.addColorStop(0, 'rgba(255,255,255,0.18)'); pool.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = pool; c.fillRect(0, 0, w, h);
  if (!down && !off) {
    const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.42)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fill(rounded(4, 3, w - 8, h * 0.46, rad - 3));
  }
  c.restore();
  // the painted rim: a cream line and a row of dots inside the edge
  c.lineWidth = 3; c.strokeStyle = 'rgba(20,8,2,0.85)'; c.stroke(shape(1.5));
  if (Math.min(w, h) > 40) {
    const ins = round ? Math.min(w, h) * 0.14 : 7;
    c.lineWidth = 2; c.strokeStyle = off ? 'rgba(230,225,215,0.3)' : 'rgba(255,244,220,0.75)'; c.stroke(shape(ins));
    if (!round && w > 120 && h > 60) {
      dotsAlong(c, ins + 7, ins + 7, w - (ins + 7) * 2, h - (ins + 7) * 2, 16, 1.7, off ? 'rgba(230,225,215,0.3)' : 'rgba(255,244,220,0.55)');
      for (const [x, y] of [[ins + 9, ins + 9], [w - ins - 9, ins + 9], [ins + 9, h - ins - 9], [w - ins - 9, h - ins - 9]]) star(c, x, y, 7, off ? 'rgba(230,225,215,0.4)' : rgba(GOLD), 'rgba(20,8,2,0.6)');
    }
  }
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.9); c.shadowBlur = over ? 12 : 6;
    c.lineWidth = 3.5; c.strokeStyle = rgba(P.trim); c.stroke(shape(1.5));
    c.restore();
  }
  c.restore();
};

/** A band of cobalt tiles: cream edges, turquoise lozenges with a coral heart, white dots between. */
function tileBand(c: CanvasRenderingContext2D, x: number, y: number, len: number, th: number, vertical = false): void {
  c.save();
  c.translate(x, y);
  if (vertical) c.rotate(Math.PI / 2);
  c.fillStyle = rgba(COBALT); c.fillRect(0, 0, len, th);
  c.fillStyle = 'rgba(255,244,220,0.85)'; c.fillRect(0, 0, len, 1.6); c.fillRect(0, th - 1.6, len, 1.6);
  const step = th * 1.6;
  for (let a = step / 2; a < len; a += step) {
    c.fillStyle = rgba(TURQ);
    c.beginPath(); c.moveTo(a, 3); c.lineTo(a + th * 0.42, th / 2); c.lineTo(a, th - 3); c.lineTo(a - th * 0.42, th / 2); c.closePath(); c.fill();
    c.fillStyle = rgba(CORAL);
    c.beginPath(); c.arc(a, th / 2, th * 0.12, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.8)';
    c.beginPath(); c.arc(a + step / 2, th / 2, th * 0.08, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

/** A Seljuk star medallion: cobalt star, turquoise inner star, coral heart, gold outline. */
function medallion(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = r * 0.4;
  star(c, x, y, r, rgba(COBALT), rgba(GOLD));
  c.restore();
  star(c, x, y, r * 0.6, rgba(TURQ), 'rgba(255,244,220,0.8)');
  c.fillStyle = rgba(CORAL);
  c.beginPath(); c.arc(x, y, r * 0.18, 0, Math.PI * 2); c.fill();
}

/** The walnut panel behind the how-to and on the pause and result screens, framed by a tile band. */
const tilePanel: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 20);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 22; c.shadowOffsetY = 6;
  c.fillStyle = 'rgba(36,18,8,0.95)'; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#4a2810'); g.addColorStop(1, '#25120a');
  c.globalAlpha = 0.95; c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalAlpha = 1;
  grain(c, 0, 0, w, h, 23 + Math.round(h), 0.9, 7);
  const lamp = c.createRadialGradient(w / 2, 0, 10, w / 2, 0, Math.max(w, h));
  lamp.addColorStop(0, 'rgba(255,190,110,0.14)'); lamp.addColorStop(1, 'rgba(0,0,0,0.2)');
  c.fillStyle = lamp; c.fillRect(0, 0, w, h);
  c.restore();
  // the tile band round the panel, a star in each corner
  const m = 9, th = 12;
  tileBand(c, m, m, w - m * 2, th);
  tileBand(c, m, h - m - th, w - m * 2, th);
  tileBand(c, m + th, m, h - m * 2, th, true);
  tileBand(c, w - m, m, h - m * 2, th, true);
  c.lineWidth = 3; c.strokeStyle = 'rgba(14,6,2,0.95)'; c.stroke(rounded(1.5, 1.5, w - 3, h - 3, 19));
  for (const [x, y] of [[m + th / 2, m + th / 2], [w - m - th / 2, m + th / 2], [m + th / 2, h - m - th / 2], [w - m - th / 2, h - m - th / 2]]) medallion(c, x, y, 13);
};

/** The emblem: a small carved board, its pits full of glass marbles, under a Seljuk star. */
export function mangalaEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  const halo = c.createRadialGradient(size / 2, size / 2, 4 * u, size / 2, size / 2, 50 * u);
  halo.addColorStop(0, 'rgba(255,190,110,0.4)'); halo.addColorStop(1, 'rgba(255,190,110,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  medallion(c, size / 2, size * 0.3, 15 * u);
  // the board
  const bw = 94 * u, bh = 40 * u, x0 = size / 2 - bw / 2, y0 = size * 0.42;
  const plate = rounded(x0, y0, bw, bh, 12 * u);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8 * u; c.shadowOffsetY = 3 * u;
  c.fillStyle = '#6a3a18'; c.fill(plate);
  c.restore();
  c.save(); c.clip(plate);
  const base = c.createLinearGradient(0, y0, 0, y0 + bh);
  base.addColorStop(0, '#a0602f'); base.addColorStop(1, '#5e3315');
  c.fillStyle = base; c.fillRect(x0, y0, bw, bh);
  grain(c, x0, y0, bw, bh, 9, 1.1, 2.2 * u);
  c.restore();
  c.lineWidth = 2 * u; c.strokeStyle = '#3e220c'; c.stroke(plate);
  const pw = 9.6 * u, ph = 14 * u, sw = 10 * u, sh = 32 * u;
  const stores = [x0 + 7 * u, x0 + bw - 7 * u];
  for (const sx of stores) paintPit(c, sx, y0 + bh / 2, sw, sh);
  let k = 0;
  for (let i = 0; i < 6; i++) {
    const px = x0 + 18 * u + i * 11.6 * u;
    for (const py of [y0 + bh * 0.28, y0 + bh * 0.72]) {
      paintPit(c, px, py, pw, ph);
      const n = (i + (py > y0 + bh / 2 ? 2 : 0)) % 4 + 1;
      for (let j = 0; j < n; j++) paintMarble(c, px + (j % 2 ? 1.6 : -1.6) * u, py + (j - (n - 1) / 2) * 2.6 * u, 2.1 * u, k++);
    }
  }
  for (let j = 0; j < 7; j++) paintMarble(c, stores[1] + (j % 2 ? 1.4 : -1.4) * u, y0 + bh / 2 + (j - 3) * 3.4 * u, 2.2 * u, k++);
  for (let j = 0; j < 4; j++) paintMarble(c, stores[0] + (j % 2 ? 1.4 : -1.4) * u, y0 + bh / 2 + (j - 1.5) * 3.4 * u, 2.2 * u, k++);
  c.restore();
}

/** Round the screen: a band of cobalt tiles with turquoise lozenges; a Seljuk star in each corner. */
const TILE_BORDER: BorderStyle = {
  thick: 16,
  inset: 10,
  edge(c, len, thick) {
    tileBand(c, 0, 0, len, thick);
  },
  corner: {
    size: 56,
    inset: 2,
    draw(c, size) {
      medallion(c, size / 2, size / 2, size / 2 - 3);
    },
  },
};

/**
 * The HUD chips: a walnut plaque from the board (dark grain, the lamp's warm sheen at the top), a
 * cream line painted inside the rim as on the glazed tiles, and a little turquoise eight-pointed
 * star in each end. Shrikhand digits in cream.
 */
const HUD_SKIN: HudSkin = {
  pad: 10,
  font: SHRIKHAND,
  weight: '400',
  text: '#fff6e0',
  caption: '#f2c14e',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(14, h / 2.6);
    const outer = rounded(0, 0, w, h, rad);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = 'rgba(36,18,8,0.96)'; c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#55301a'); g.addColorStop(1, '#25120a');
    c.globalAlpha = 0.96; c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalAlpha = 1;
    grain(c, 0, 0, w, h, 41, 0.8, 7);
    c.fillStyle = 'rgba(255,190,110,0.12)'; c.fillRect(0, 2, w, h * 0.35);
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,244,220,0.7)'; c.stroke(rounded(4.5, 4.5, w - 9, h - 9, rad - 4));
    c.lineWidth = 2.5; c.strokeStyle = 'rgba(14,6,2,0.95)'; c.stroke(rounded(1.25, 1.25, w - 2.5, h - 2.5, rad));
    if (w > h + 2) for (const x of [8.5, w - 8.5]) star(c, x, h / 2, 3.6, rgba(TURQ), rgba(GOLD));
    c.restore();
  },
};

export const MANGALA_THEME: MenuTheme = {
  font: SHRIKHAND,
  fontScale: 0.92,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: TURQ, secondary: COBALT, board: WOOD, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#b89a72', accent: '#ffd23f',
    heading: '#f2c14e', body: '#f6e7cf', icon: 0xffffff, shade: 0x120904,
  },
  logo: {
    fill: ['#fff6e0', '#ffd88a', '#e08a2a'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#17a398',
    depth: '#5a2a0e',
    shadow: 'rgba(0,0,0,0.6)',
    size: 140,
    upper: false,
    lineHeight: 0.95,
    emblem: { draw: mangalaEmblem, size: 240, overlap: 0.22 },
  },
  skin: tilePainter,
  frame: { border: TILE_BORDER, notes: tilePanel, vignette: 0.55, dim: 0.28 },
  overlays: { lose: '#ff7a4a', win: '#ffd23f', titles: ['youWin', 'youLose', 'draw'] },
  hud: HUD_SKIN,
};
