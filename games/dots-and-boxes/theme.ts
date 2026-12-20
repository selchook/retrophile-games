// Dots and Boxes' menu theme (src/core/menu-theme.ts): Righteous, neon on a midnight board, the
// colours of the two sides (cyan you, pink the rival). The buttons are glossy neon tiles with a
// glow in their colour (PLAY pink, the rest indigo with a cyan rim), the switches sit in a sunk
// groove, the how-to is written on a dark glass card dotted like the board, a row of dots and
// dashed line slots runs round the screen with a claimed box in each corner, and a little board
// (a cyan box, a pink box, a line being drawn) stands behind the logo. Every piece is painted once
// on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { RIGHTEOUS } from '@core/fonts/righteous';

const CYAN = 0x3ee6ff, PINK = 0xff4fa3, INDIGO = 0x3a3f9e, NAVY = 0x14163a, GOLD = 0xffd23f;
const INK = '#120f33';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/**
 * The neon tile: a rounded face in the piece's colour, lighter at the top, a gloss band, a bright
 * rim in a lighter tint and a soft glow of the same colour round it. Hover glows gold, a press
 * sinks it, the chosen switch segment wears a gold rim, a disabled piece is a dim slate. The
 * switch's track is a sunk navy groove with faint dots; the board is a navy panel with a cyan edge.
 */
const neonPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(h / 2, 18);
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, i, w - i * 2, h - i * 2, rad - i);
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const outer = shape(0);
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.save();
    c.shadowColor = sunk ? 'rgba(0,0,0,0.5)' : rgba(CYAN, 0.35);
    c.shadowBlur = sunk ? 6 : 16;
    c.fillStyle = rgba(sunk ? 0x090a22 : NAVY); c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sunk ? 'rgba(0,0,0,0.45)' : rgba(shadeColor(NAVY, 0.12)));
    g.addColorStop(1, sunk ? 'rgba(0,0,0,0)' : rgba(shadeColor(NAVY, -0.2)));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    // the board's dots, faint
    c.fillStyle = 'rgba(154,164,255,0.18)';
    const step = sunk ? 18 : 24;
    for (let y = step / 2; y < h; y += step) for (let x = step / 2; x < w; x += step) { c.beginPath(); c.arc(x, y, 1.6, 0, Math.PI * 2); c.fill(); }
    c.restore();
    c.lineWidth = 2; c.strokeStyle = sunk ? 'rgba(154,164,255,0.35)' : rgba(CYAN, 0.7); c.stroke(shape(1));
    return;
  }
  const col = off ? 0x4a4d70 : o.color;
  const rim = off ? 0x6a6d90 : col === P.secondary ? CYAN : shadeColor(col, 0.45);
  c.save();
  c.translate(0, down ? 3 : 0);
  // the glow
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.95) : off ? 'rgba(0,0,0,0.4)' : rgba(rim, 0.7);
  c.shadowBlur = down ? 6 : over ? 22 : 14;
  c.shadowOffsetY = down ? 1 : 3;
  c.fillStyle = rgba(col); c.fill(outer);
  c.restore();
  const body = c.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0.05 : 0.28)));
  body.addColorStop(0.55, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.3)));
  c.fillStyle = body; c.fill(outer);
  c.save();
  c.clip(outer);
  if (!down && !off) {
    const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.42)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fill(rounded(4, 3, w - 8, h * 0.48, rad - 3));
  }
  c.restore();
  c.lineWidth = 3; c.strokeStyle = rgba(rim, off ? 0.6 : 0.95); c.stroke(shape(1.5));
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.95); c.shadowBlur = over ? 14 : 8;
    c.lineWidth = 3.5; c.strokeStyle = rgba(P.trim); c.stroke(shape(1.5));
    c.restore();
  }
  c.restore();
};

/** The dark glass card behind the how-to and on the pause and result screens, dotted like the board. */
const glassCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 26);
  c.save();
  c.shadowColor = rgba(CYAN, 0.35); c.shadowBlur = 22;
  c.fillStyle = 'rgba(14,15,44,0.92)'; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(58,63,158,0.35)'); g.addColorStop(1, 'rgba(10,10,30,0.2)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(154,164,255,0.14)';
  for (let y = 22; y < h; y += 36) for (let x = 22; x < w; x += 36) { c.beginPath(); c.arc(x, y, 2, 0, Math.PI * 2); c.fill(); }
  c.restore();
  // a cyan rim with a pink stroke along the top, the two sides' colours
  c.lineWidth = 3; c.strokeStyle = rgba(CYAN, 0.75); c.stroke(rounded(1.5, 1.5, w - 3, h - 3, 25));
  c.save();
  c.shadowColor = rgba(PINK, 0.9); c.shadowBlur = 10;
  c.lineWidth = 5; c.lineCap = 'round'; c.strokeStyle = rgba(PINK);
  c.beginPath(); c.moveTo(w * 0.3, 2); c.lineTo(w * 0.7, 2); c.stroke();
  c.restore();
};

/** A glowing dot of the board at (x, y). */
function dot(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.save();
  c.shadowColor = 'rgba(143,155,255,0.9)'; c.shadowBlur = r * 2.2;
  c.fillStyle = '#f3f2f2';
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.restore();
  c.lineWidth = Math.max(1, r * 0.3); c.strokeStyle = '#9aa4ff';
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
}

/** A drawn line in a side's colour, with its glow. */
function bar(c: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, col: number, wd: number): void {
  c.save();
  c.lineCap = 'round';
  c.shadowColor = rgba(col, 0.9); c.shadowBlur = wd * 1.6;
  c.strokeStyle = rgba(col); c.lineWidth = wd;
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  c.restore();
}

/** The emblem: a 3 x 2 board with a cyan box (ring) and a pink box (cross), a line half drawn. */
export function dotsEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100, s = 30 * u;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 0, 4 * u, 0, 0, 50 * u);
  halo.addColorStop(0, 'rgba(62,230,255,0.35)'); halo.addColorStop(1, 'rgba(62,230,255,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  const x0 = -1.5 * s, y0 = -1 * s;
  // the claimed boxes
  const box = (bx: number, by: number, col: number): void => {
    c.fillStyle = rgba(col, 0.45);
    c.fillRect(x0 + bx * s + 3 * u, y0 + by * s + 3 * u, s - 6 * u, s - 6 * u);
  };
  box(0, 0, CYAN); box(2, 1, PINK);
  const lw = 4.2 * u;
  // the cyan box's sides and the pink box's sides
  bar(c, x0, y0, x0 + s, y0, CYAN, lw); bar(c, x0, y0, x0, y0 + s, CYAN, lw);
  bar(c, x0 + s, y0, x0 + s, y0 + s, CYAN, lw); bar(c, x0, y0 + s, x0 + s, y0 + s, PINK, lw);
  bar(c, x0 + 2 * s, y0 + s, x0 + 3 * s, y0 + s, PINK, lw); bar(c, x0 + 3 * s, y0 + s, x0 + 3 * s, y0 + 2 * s, PINK, lw);
  bar(c, x0 + 2 * s, y0 + s, x0 + 2 * s, y0 + 2 * s, CYAN, lw); bar(c, x0 + 2 * s, y0 + 2 * s, x0 + 3 * s, y0 + 2 * s, PINK, lw);
  // a line being drawn, half way
  bar(c, x0 + s, y0, x0 + 1.55 * s, y0, CYAN, lw);
  // the marks
  c.lineWidth = 3.4 * u; c.lineCap = 'round';
  c.strokeStyle = '#ffffff';
  c.beginPath(); c.arc(x0 + s / 2, y0 + s / 2, 7.5 * u, 0, Math.PI * 2); c.stroke();
  const mx = x0 + 2.5 * s, my = y0 + 1.5 * s, d = 6.5 * u;
  c.beginPath(); c.moveTo(mx - d, my - d); c.lineTo(mx + d, my + d); c.moveTo(mx + d, my - d); c.lineTo(mx - d, my + d); c.stroke();
  for (let r = 0; r <= 2; r++) for (let k = 0; k <= 3; k++) dot(c, x0 + k * s, y0 + r * s, 4.4 * u);
  c.restore();
}

/** Round the screen: a row of dots joined by dashed line slots, a claimed box in each corner. */
const DOT_BORDER: BorderStyle = {
  thick: 22,
  inset: 10,
  edge(c, len, thick) {
    const y = thick / 2, step = 44;
    c.lineWidth = 3; c.strokeStyle = 'rgba(58,63,158,0.85)';
    for (let x = 0; x + step <= len + 1; x += step) {
      for (let k = 0; k < 3; k++) {
        const a = x + step * (0.25 + k * 0.2);
        c.beginPath(); c.moveTo(a, y); c.lineTo(a + step * 0.1, y); c.stroke();
      }
    }
    for (let x = 0; x <= len + 1; x += step) dot(c, x, y, 4);
  },
  corner: {
    size: 46,
    inset: 8,
    draw(c, size) {
      const a = 8, b = size - 8;
      c.fillStyle = rgba(CYAN, 0.35); c.fillRect(a + 3, a + 3, b - a - 6, b - a - 6);
      bar(c, a, a, b, a, CYAN, 4); bar(c, a, a, a, b, CYAN, 4); bar(c, b, a, b, b, PINK, 4); bar(c, a, b, b, b, PINK, 4);
      for (const [x, y] of [[a, a], [b, a], [a, b], [b, b]]) dot(c, x, y, 5);
    },
  },
};

/**
 * The HUD chips: a strip of the dark glass card, a cyan neon rim glowing round it, a pink neon
 * stroke along the top (the two sides' colours) and a glowing board dot in each end cap. The pause
 * button is a square of the same glass with a dot in each corner.
 */
export const HUD_SKIN: HudSkin = {
  pad: 12,
  font: RIGHTEOUS,
  weight: '400',
  text: '#ffffff',
  caption: '#3ee6ff',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const square = w <= h + 1;
    const rad = square ? 16 : Math.min(h / 2, 16);
    const shape = rounded(0, 0, w, h, rad);
    c.save();
    c.shadowColor = rgba(CYAN, 0.45); c.shadowBlur = 10;
    c.fillStyle = 'rgba(14,15,44,0.94)'; c.fill(shape);
    c.restore();
    c.save(); c.clip(shape);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(58,63,158,0.5)'); g.addColorStop(1, 'rgba(10,10,30,0.25)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.restore();
    c.lineWidth = 2.5; c.strokeStyle = rgba(CYAN, 0.85); c.stroke(rounded(1.25, 1.25, w - 2.5, h - 2.5, rad - 1));
    c.save();
    c.shadowColor = rgba(PINK, 0.9); c.shadowBlur = 6;
    c.lineWidth = 2; c.lineCap = 'round'; c.strokeStyle = rgba(PINK, 0.95);
    const m = square ? w * 0.3 : rad + 2;
    c.beginPath(); c.moveTo(m, 4.5); c.lineTo(w - m, 4.5); c.stroke();
    c.restore();
    if (square) {
      for (const [x, y] of [[8, 8], [w - 8, 8], [8, h - 8], [w - 8, h - 8]]) dot(c, x, y, 2.2);
    } else {
      const r = Math.min(3, h * 0.07);
      dot(c, 9, h / 2, r); dot(c, w - 9, h / 2, r);
    }
    c.restore();
  },
};

export const DOTS_THEME: MenuTheme = {
  font: RIGHTEOUS,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: PINK, secondary: INDIGO, board: NAVY, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#8a90c8', accent: '#ffd23f',
    heading: '#ff4fa3', body: '#e8eaff', icon: 0xffffff, shade: 0x05061a,
  },
  logo: {
    fill: ['#ffffff', '#c8f8ff', '#3ee6ff'],
    outline: INK,
    outlineWidth: 0.13,
    rim: '#ff4fa3',
    depth: '#2a1450',
    shadow: 'rgba(62,230,255,0.45)',
    size: 128,
    upper: true,
    lineHeight: 0.92,
    emblem: { draw: dotsEmblem, size: 230, overlap: 0.3 },
  },
  skin: neonPainter,
  frame: { border: DOT_BORDER, notes: glassCard, vignette: 0.55, dim: 0.3 },
  overlays: { lose: '#ff4fa3', win: '#5dff7a', titles: ['champion', 'youWin', 'youLose'] },
  hud: HUD_SKIN,
};
