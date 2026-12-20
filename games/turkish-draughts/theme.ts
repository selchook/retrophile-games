// Turkish Draughts' menu theme (src/core/menu-theme.ts): a coffeehouse game of dama. Cinzel's
// engraved capitals in brass on walnut; the buttons are lacquered wooden tiles with a brass inlay
// (PLAY in kilim red, the rest in walnut), the switches sit in a sunk groove, the round knobs are
// draughts pieces, a strip of board squares runs round the screen with a brass cap and a piece in
// each corner, the how-to is written on a walnut tray lined with dark felt and edged with squares,
// and a crowned dama stands on a corner of the board behind the logo. Every piece is painted once
// on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { CINZEL } from '@core/fonts/cinzel';
import { paintSquares, stud } from './board';

const KILIM = 0xa8322a, WALNUT = 0x6b3d1c, DARK = 0x2e1a0c, BRASS = 0xe0b050;
const INK = '#241005';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rng(seed: number): () => number {
  let s = (seed >>> 0) % 2147483647 || 1;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** Fine grain lines inside the current clip. */
function grain(c: CanvasRenderingContext2D, w: number, h: number, r: () => number, alpha = 1): void {
  for (let i = 0; i < Math.max(6, h / 4); i++) {
    const y0 = r() * h, amp = 0.8 + r() * 2;
    c.strokeStyle = r() < 0.78 ? `rgba(30,12,2,${(0.1 + r() * 0.14) * alpha})` : `rgba(255,226,180,${(0.07 + r() * 0.1) * alpha})`;
    c.lineWidth = 0.7 + r() * 1.4;
    c.beginPath();
    for (let x = -4; x <= w + 4; x += 8) { const y = y0 + Math.sin(x * 0.02 + i * 1.7) * amp; if (x < 0) c.moveTo(x, y); else c.lineTo(x, y); }
    c.stroke();
  }
}

/** A draughts piece seen from above: a disc with turned rings, white (ivory) or black (ebony). */
export function piece(c: CanvasRenderingContext2D, x: number, y: number, r: number, white: boolean): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = r * 0.35; c.shadowOffsetY = r * 0.18;
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  if (white) { g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#efe6d6'); g.addColorStop(1, '#b8a88c'); }
  else { g.addColorStop(0, '#6a6460'); g.addColorStop(0.7, '#2c2826'); g.addColorStop(1, '#100e0d'); }
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.restore();
  c.lineWidth = Math.max(1, r * 0.07);
  c.strokeStyle = white ? 'rgba(120,100,70,0.55)' : 'rgba(255,255,255,0.18)';
  for (const k of [0.72, 0.45]) { c.beginPath(); c.arc(x, y, r * k, 0, Math.PI * 2); c.stroke(); }
  c.strokeStyle = white ? 'rgba(90,70,40,0.6)' : 'rgba(0,0,0,0.7)';
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
}

/** A gold crown, `w` wide, its base centred on (x, y). */
export function crown(c: CanvasRenderingContext2D, x: number, y: number, w: number): void {
  const h = w * 0.62, s = w / 2;
  c.save();
  c.translate(x, y);
  const p = new Path2D();
  p.moveTo(-s, 0); p.lineTo(-s, -h * 0.75); p.lineTo(-s * 0.5, -h * 0.35); p.lineTo(0, -h); p.lineTo(s * 0.5, -h * 0.35); p.lineTo(s, -h * 0.75); p.lineTo(s, 0); p.closePath();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = w * 0.12; c.shadowOffsetY = w * 0.05;
  const g = c.createLinearGradient(0, -h, 0, 0);
  g.addColorStop(0, '#fff2b0'); g.addColorStop(0.5, '#ffd23f'); g.addColorStop(1, '#a86a08');
  c.fillStyle = g; c.fill(p);
  c.shadowColor = 'transparent';
  c.lineWidth = Math.max(1.2, w * 0.05); c.strokeStyle = '#5a3200'; c.stroke(p);
  c.fillStyle = '#d8281c';
  c.beginPath(); c.arc(0, -h * 0.3, w * 0.09, 0, Math.PI * 2); c.fill();
  for (const px of [-s, 0, s]) { c.fillStyle = '#fff6d0'; c.beginPath(); c.arc(px, px ? -h * 0.75 : -h, w * 0.06, 0, Math.PI * 2); c.fill(); }
  c.restore();
}

/**
 * The lacquered tile: a rounded face of polished wood in the piece's colour with grain under the
 * lacquer, a gloss band, a brass inlay line inside the edge and brass studs at the ends of wide
 * buttons. Hover glows brass, a press sinks it, the chosen switch segment wears a brass rim, a
 * disabled piece is dull. The track is a sunk walnut groove; the board a dark walnut panel with a
 * brass inlay; a round knob is a draughts piece.
 */
const lacquerPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette, r = rng(o.seed);
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'round') {
    const R = Math.min(w, h) / 2;
    c.save(); c.translate(0, down ? 2 : 0);
    piece(c, w / 2, h / 2, R - 1, o.color !== P.primary);
    if (over || on) { c.save(); c.shadowColor = rgba(P.trim, 0.9); c.shadowBlur = 10; c.lineWidth = 3; c.strokeStyle = rgba(P.trim); c.beginPath(); c.arc(w / 2, h / 2, R - 1.5, 0, Math.PI * 2); c.stroke(); c.restore(); }
    c.restore();
    return;
  }
  const rad = Math.min(h / 2, 14);
  const shape = (i: number): Path2D => rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i * 0.7));
  const outer = shape(0);
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = sunk ? 4 : 14; c.shadowOffsetY = sunk ? 1 : 5;
    c.fillStyle = rgba(sunk ? 0x1c0e05 : DARK); c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(sunk ? 0x120802 : shadeColor(DARK, 0.18))); g.addColorStop(1, rgba(sunk ? 0x2a160a : shadeColor(DARK, -0.25)));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    grain(c, w, h, r, sunk ? 0.5 : 0.9);
    if (sunk) {
      const top = c.createLinearGradient(0, 0, 0, 12);
      top.addColorStop(0, 'rgba(0,0,0,0.6)'); top.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = top; c.fillRect(0, 0, w, 12);
    }
    c.restore();
    c.lineWidth = 2; c.strokeStyle = sunk ? 'rgba(224,176,80,0.35)' : rgba(BRASS, 0.7); c.stroke(sunk ? shape(1) : shape(6));
    if (!sunk) { c.lineWidth = 2; c.strokeStyle = INK; c.stroke(shape(0.5)); }
    return;
  }
  const col = off ? 0x4a3a2c : o.color;
  c.save();
  c.translate(0, down ? 3 : 0);
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.85) : 'rgba(0,0,0,0.55)';
  c.shadowBlur = down ? 3 : over ? 18 : 9;
  c.shadowOffsetY = down ? 1 : over ? 2 : 5;
  c.fillStyle = rgba(shadeColor(col, -0.6)); c.fill(outer);
  c.restore();
  const body = c.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0 : 0.22)));
  body.addColorStop(0.55, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.35)));
  c.fillStyle = body; c.fill(outer);
  c.save(); c.clip(outer);
  grain(c, w, h, r, col === P.primary ? 0.45 : 1);
  if (!down && !off) {
    const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,240,215,0.4)'); gl.addColorStop(1, 'rgba(255,240,215,0)');
    c.fillStyle = gl; c.fill(rounded(4, 3, w - 8, h * 0.46, rad - 3));
  }
  c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(0, h - 4, w, 4);
  c.restore();
  // the brass inlay and the dark edge
  c.lineWidth = 2; c.strokeStyle = rgba(BRASS, off ? 0.3 : 0.75); c.stroke(shape(5));
  c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(shape(1));
  if (kind === 'button' && w >= 200 && !off) for (const x of [16, w - 16]) { stud(c, x, h / 2, 4.5); }
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.95); c.shadowBlur = over ? 12 : 7;
    c.lineWidth = 3.5; c.strokeStyle = rgba(shadeColor(P.trim, 0.2)); c.stroke(shape(1.5));
    c.restore();
  }
  if (down) { c.fillStyle = 'rgba(0,0,0,0.14)'; c.fill(outer); }
  c.restore();
};

/** The tray behind the how-to and on the pause and result screens: walnut, dark felt, a row of squares along the top. */
const trayCard: NotesPainter = (c, w, h) => {
  const r = rng(w * 31 + h);
  const outer = rounded(0, 0, w, h, 20);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 22; c.shadowOffsetY = 8;
  c.fillStyle = '#3a200c'; c.fill(outer);
  c.restore();
  c.save(); c.clip(outer);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#7a4520'); g.addColorStop(1, '#40220c');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  grain(c, w, h, r);
  c.restore();
  // the felt well
  const m = 12;
  const inner = rounded(m, m, w - m * 2, h - m * 2, 12);
  c.fillStyle = 'rgba(30,14,6,0.9)'; c.fill(inner);
  c.save(); c.clip(inner);
  for (let i = 0; i < Math.min(2500, (w * h) / 40); i++) {
    c.fillStyle = r() < 0.5 ? `rgba(255,220,170,${r() * 0.05})` : `rgba(0,0,0,${r() * 0.18})`;
    c.fillRect(m + r() * (w - m * 2), m + r() * (h - m * 2), 1, 1.5);
  }
  c.shadowColor = 'rgba(0,0,0,0.85)'; c.shadowBlur = 10;
  c.lineWidth = 8; c.strokeStyle = 'rgba(0,0,0,0.8)'; c.stroke(inner);
  c.restore();
  c.lineWidth = 2; c.strokeStyle = rgba(BRASS, 0.7); c.stroke(inner);
  c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(outer);
  // a strip of board squares across the top edge, the middle third
  const s = 9, n = Math.floor((w * 0.36) / s);
  const x0 = (w - n * s) / 2;
  for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) {
    c.fillStyle = (i + k) % 2 ? '#b97c43' : '#f0cf9c';
    c.fillRect(x0 + i * s, 1 + k * s - s / 2 + 2, s, s);
  }
  c.lineWidth = 1.5; c.strokeStyle = INK; c.strokeRect(x0, 3 - s / 2, n * s, s * 2);
  for (const [x, y] of [[m + 8, m + 8], [w - m - 8, m + 8], [m + 8, h - m - 8], [w - m - 8, h - m - 8]]) stud(c, x, y, 4);
};

/**
 * The emblem: a corner of the board seen at a slant, a black man on it and a crowned white dama (two
 * pieces stacked) in front, the crown on top.
 */
export function damaEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 0, 6 * u, 0, 0, 50 * u);
  halo.addColorStop(0, 'rgba(255,200,110,0.35)'); halo.addColorStop(1, 'rgba(255,200,110,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  // the board corner: a 4 x 4 patch turned 45° and squashed, in a walnut frame
  c.save();
  c.translate(0, 14 * u);
  c.scale(1, 0.55);
  c.rotate(Math.PI / 4);
  const s = 15 * u, n = 4, half = (s * n) / 2;
  c.fillStyle = '#4a260c';
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 10 * u; c.shadowOffsetY = 6 * u;
  c.fillRect(-half - 5 * u, -half - 5 * u, s * n + 10 * u, s * n + 10 * u);
  c.shadowColor = 'transparent';
  c.strokeStyle = rgba(BRASS, 0.85); c.lineWidth = 1.6 * u;
  c.strokeRect(-half - 2.5 * u, -half - 2.5 * u, s * n + 5 * u, s * n + 5 * u);
  paintSquares(c, -half, -half, s, n, rng(7));
  c.restore();
  // a black man behind, the white dama in front
  piece(c, -20 * u, 8 * u, 11 * u, false);
  piece(c, 6 * u, 20 * u, 15 * u, true);
  piece(c, 6 * u, 13 * u, 14 * u, true);
  crown(c, 6 * u, 10 * u, 20 * u);
  c.restore();
}

/** Round the screen: a strip of board squares between walnut rails, a brass cap with a piece in each corner. */
const BOARD_BORDER: BorderStyle = {
  thick: 18,
  inset: 8,
  edge(c, len, thick) {
    c.fillStyle = '#4a260c'; c.fillRect(0, 0, len, thick);
    const s = (thick - 6) / 2;
    for (let x = 0, i = 0; x < len; x += s, i++) for (let k = 0; k < 2; k++) {
      c.fillStyle = (i + k) % 2 ? 'rgba(185,124,67,0.95)' : 'rgba(240,207,156,0.95)';
      c.fillRect(x, 3 + k * s, s, s);
    }
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, thick - 3, len, 3);
    c.fillStyle = 'rgba(255,220,170,0.25)'; c.fillRect(0, 0, len, 1.5);
  },
  corner: {
    size: 46,
    inset: 4,
    draw(c, size) {
      const p = rounded(3, 3, size - 6, size - 6, 9);
      c.save();
      c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 6; c.shadowOffsetY = 2;
      const g = c.createLinearGradient(0, 0, size, size);
      g.addColorStop(0, '#f6d77a'); g.addColorStop(0.5, '#c99a3a'); g.addColorStop(1, '#7a5214');
      c.fillStyle = g; c.fill(p);
      c.restore();
      c.lineWidth = 1.5; c.strokeStyle = '#5a3a0c'; c.stroke(p);
      piece(c, size / 2, size / 2, size * 0.3, true);
    },
  },
};

/**
 * The HUD chips: a walnut plaque from the coffeehouse table, straight grain along the run, the
 * buttons' brass inlay and dark edge, a brass stud at each end (in the caps, which the 3-slice
 * stretch leaves alone). The readouts keep the core's face: Cinzel sets lower case as small
 * capitals, so a Turkish lower-case i would lose its dot (Rakip, Seri).
 */
export const HUD_SKIN: HudSkin = {
  pad: 10,
  text: '#fff4dc',
  caption: '#ffd76a',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(h / 2, 12);
    const shape = (i: number): Path2D => rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i * 0.7));
    c.save(); c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = rgba(DARK, 0.95); c.fill(shape(0)); c.restore();
    c.save(); c.clip(shape(0));
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(shadeColor(WALNUT, -0.15), 0.95)); g.addColorStop(0.55, rgba(shadeColor(WALNUT, -0.45), 0.95)); g.addColorStop(1, rgba(DARK, 0.97));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let y = 5, i = 0; y < h - 3; y += 3.5 + (i % 3), i++) {
      c.fillStyle = i % 4 === 1 ? 'rgba(255,226,180,0.07)' : 'rgba(30,12,2,0.2)'; c.fillRect(0, y, w, 1);
    }
    const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,240,215,0.18)'); gl.addColorStop(1, 'rgba(255,240,215,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.5);
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = rgba(BRASS, 0.75); c.stroke(shape(4.5));
    c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(shape(1));
    if (w > h + 1) for (const x of [9, w - 9]) stud(c, x, h / 2, 2.6);
    c.restore();
  },
};

export const DAMA_THEME: MenuTheme = {
  font: CINZEL,
  fontScale: 0.92,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: 'upper',
  palette: {
    primary: KILIM, secondary: WALNUT, board: DARK, trim: BRASS,
    label: '#fff4dc', labelStroke: INK, muted: '#b08a60', accent: '#ffd76a',
    heading: '#ffcf6a', body: '#f6e6c8', icon: 0xfff4dc, shade: 0x120803,
  },
  logo: {
    fill: ['#fff6d8', '#ffd76a', '#c88a24'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#e0b050',
    depth: '#5a2a0c',
    size: 132,
    upper: true,
    lineHeight: 0.95,
    emblem: { draw: damaEmblem, size: 220, overlap: 0.26 },
  },
  skin: lacquerPainter,
  frame: { border: BOARD_BORDER, notes: trayCard, vignette: 0.55, dim: 0.3 },
  overlays: { lose: '#e0563c', win: '#ffd76a', titles: ['draw', 'youWin', 'youLose'] },
  hud: HUD_SKIN,
};
