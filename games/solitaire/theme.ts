// Solitaire's menu theme (src/core/menu-theme.ts): a card table in a quiet club. Lobster's script
// in gold over a fanned hand of the game's own cards; the buttons are table felt with a gold
// stitched seam set in a mahogany rail (PLAY in the burgundy of the card backs), the switches sit in
// a dark felt groove, round knobs are poker chips, a mahogany rail with gold suit pips runs round
// the screen with a gold medallion in each corner, and the how-to is printed on a big cream card
// with a gold frame and a pip in each corner. Every piece is painted once on a canvas under the
// Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { LOBSTER } from '@core/fonts/lobster';
import { CW, CH, drawBack, drawFace, suitPath } from './art';

const BURGUNDY = 0xa8183a, FELT = 0x1f7a4a, DARK = 0x0b3320, GOLD = 0xe2b45a, MAHOGANY = 0x5a2414;
const INK = '#1a0c06';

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

/** Felt fibres inside the current clip. */
function fibres(c: CanvasRenderingContext2D, w: number, h: number, r: () => number): void {
  for (let i = 0; i < Math.min(2000, (w * h) / 18); i++) {
    c.fillStyle = r() < 0.5 ? `rgba(255,255,255,${r() * 0.06})` : `rgba(0,0,0,${r() * 0.12})`;
    c.fillRect(r() * w, r() * h, 1, 1 + r());
  }
}

/** A poker chip seen from above in a colour, with its edge stripes and an inner ring. */
function chip(c: CanvasRenderingContext2D, x: number, y: number, R: number, col: number): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = R * 0.3; c.shadowOffsetY = R * 0.12;
  c.fillStyle = rgba(col); c.beginPath(); c.arc(x, y, R, 0, Math.PI * 2); c.fill();
  c.restore();
  c.fillStyle = '#fff6e0';
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    c.beginPath(); c.arc(x, y, R, a - 0.18, a + 0.18); c.arc(x, y, R * 0.74, a + 0.18, a - 0.18, true); c.closePath(); c.fill();
  }
  c.strokeStyle = 'rgba(255,246,224,0.8)'; c.lineWidth = Math.max(1, R * 0.06);
  c.beginPath(); c.arc(x, y, R * 0.6, 0, Math.PI * 2); c.stroke();
  c.fillStyle = rgba(shadeColor(col, -0.15)); c.beginPath(); c.arc(x, y, R * 0.55, 0, Math.PI * 2); c.fill();
  c.strokeStyle = rgba(shadeColor(col, -0.5)); c.lineWidth = Math.max(1, R * 0.05);
  c.beginPath(); c.arc(x, y, R, 0, Math.PI * 2); c.stroke();
}

/**
 * The felt key: green (or burgundy) baize with a gold stitched seam inside a mahogany rail, a soft
 * sheen along the top. Hover glows gold, a press sinks it into the rail, the chosen switch segment
 * wears a gold rim, a disabled key is grey felt. The track is a dark felt groove, the board a
 * mahogany panel over dark felt, a round knob a poker chip.
 */
const feltPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette, r = rng(o.seed);
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'round') {
    const R = Math.min(w, h) / 2;
    chip(c, w / 2, h / 2 + (down ? 2 : 0), R - 1, o.color === P.primary ? BURGUNDY : o.color === P.secondary ? 0x23406e : o.color);
    if (over || on) { c.save(); c.shadowColor = rgba(GOLD, 0.9); c.shadowBlur = 10; c.lineWidth = 3; c.strokeStyle = rgba(GOLD); c.beginPath(); c.arc(w / 2, h / 2, R - 1.5, 0, Math.PI * 2); c.stroke(); c.restore(); }
    return;
  }
  const rad = Math.min(h / 2, 16);
  const shape = (i: number): Path2D => rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i * 0.6));
  const outer = shape(0);
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = sunk ? 4 : 14; c.shadowOffsetY = sunk ? 1 : 5;
    c.fillStyle = rgba(sunk ? 0x061c12 : MAHOGANY); c.fill(outer);
    c.restore();
    const inset = sunk ? 0 : 7;
    const felt = shape(inset);
    c.fillStyle = rgba(sunk ? 0x07261a : DARK); c.fill(felt);
    c.save(); c.clip(felt); fibres(c, w, h, r);
    if (sunk) { const top = c.createLinearGradient(0, 0, 0, 12); top.addColorStop(0, 'rgba(0,0,0,0.6)'); top.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = top; c.fillRect(0, 0, w, 12); }
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = rgba(GOLD, sunk ? 0.3 : 0.7); c.stroke(shape(inset + 1));
    return;
  }
  const col = off ? 0x4a5550 : o.color;
  c.save();
  c.translate(0, down ? 3 : 0);
  // the mahogany rail and its shadow
  c.save();
  c.shadowColor = over ? rgba(GOLD, 0.85) : 'rgba(0,0,0,0.55)';
  c.shadowBlur = down ? 3 : over ? 18 : 9;
  c.shadowOffsetY = down ? 1 : over ? 2 : 5;
  const rail = c.createLinearGradient(0, 0, 0, h);
  rail.addColorStop(0, rgba(shadeColor(MAHOGANY, 0.3))); rail.addColorStop(1, rgba(shadeColor(MAHOGANY, -0.35)));
  c.fillStyle = rail; c.fill(outer);
  c.restore();
  // the baize
  const felt = shape(5);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, rgba(shadeColor(col, down ? -0.05 : 0.18))); g.addColorStop(1, rgba(shadeColor(col, -0.3)));
  c.fillStyle = g; c.fill(felt);
  c.save(); c.clip(felt);
  fibres(c, w, h, r);
  if (!down && !off) {
    const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.22)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.5);
  }
  c.restore();
  // the gold stitched seam
  c.setLineDash([7, 5]); c.lineWidth = 2; c.strokeStyle = rgba(GOLD, off ? 0.3 : 0.8); c.stroke(shape(10)); c.setLineDash([]);
  c.lineWidth = 2; c.strokeStyle = INK; c.stroke(shape(0.5));
  if (on || over) {
    c.save();
    c.shadowColor = rgba(GOLD, 0.95); c.shadowBlur = over ? 12 : 7;
    c.lineWidth = 3.5; c.strokeStyle = rgba(shadeColor(GOLD, 0.2)); c.stroke(shape(1.5));
    c.restore();
  }
  if (down) { c.fillStyle = 'rgba(0,0,0,0.14)'; c.fill(outer); }
  c.restore();
};

/** The how-to and the pause and result screens' card: a big cream playing card with a gold frame and a pip in each corner. */
const bigCard: NotesPainter = (c, w, h) => {
  const outer = rounded(0, 0, w, h, 22);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 22; c.shadowOffsetY = 8;
  c.fillStyle = '#fbf7ee'; c.fill(outer);
  c.restore();
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#fffdf6'); g.addColorStop(1, '#efe6d2');
  c.fillStyle = g; c.fill(outer);
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(30,30,40,0.35)'; c.stroke(outer);
  c.lineWidth = 2.5; c.strokeStyle = '#c99a2e'; c.stroke(rounded(10, 10, w - 20, h - 20, 14));
  c.lineWidth = 1; c.strokeStyle = 'rgba(201,154,46,0.5)'; c.stroke(rounded(15, 15, w - 30, h - 30, 10));
  // a pip in each corner: spade and heart, club and diamond
  const pips: Array<[number, number, number]> = [[30, 32, 3], [w - 30, 32, 2], [30, h - 30, 0], [w - 30, h - 30, 1]];
  for (const [x, y, s] of pips) { c.fillStyle = s === 1 || s === 2 ? '#cf2338' : '#1d2433'; suitPath(c, s, x, y, 22); }
};

/** The emblem: a fanned hand of the game's own cards (a back, the ace of spades, the king of hearts, the queen of diamonds). */
export function handEmblem(c: CanvasRenderingContext2D, size: number): void {
  const k = (size * 0.62) / CH;
  const cards: Array<[number, number, number] | null> = [null, [3, 1, -6], [2, 13, 6], [1, 12, 18]];
  c.save();
  c.translate(size / 2, size * 0.92);
  const halo = c.createRadialGradient(0, -size * 0.45, 4, 0, -size * 0.45, size * 0.55);
  halo.addColorStop(0, 'rgba(255,226,140,0.35)'); halo.addColorStop(1, 'rgba(255,226,140,0)');
  c.fillStyle = halo; c.fillRect(-size / 2, -size, size, size);
  cards.forEach((cd, i) => {
    const angle = (-24 + i * 16) * (Math.PI / 180);
    c.save();
    c.rotate(angle);
    c.translate(-CW * k / 2, -CH * k - size * 0.08);
    c.scale(k, k);
    c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 10; c.shadowOffsetX = 3; c.shadowOffsetY = 4;
    c.fillStyle = '#000'; c.beginPath(); c.roundRect(1, 1, CW - 2, CH - 2, 10); c.fill();
    c.shadowColor = 'transparent';
    if (cd) drawFace(c, cd[0], cd[1]); else drawBack(c);
    c.restore();
  });
  c.restore();
}

/** Round the screen: the table's mahogany rail with a gold inlay and gold suit pips, a gold medallion with a spade in each corner. */
const RAIL: BorderStyle = {
  thick: 18,
  inset: 6,
  edge(c, len, thick) {
    const g = c.createLinearGradient(0, 0, 0, thick);
    g.addColorStop(0, '#7a3420'); g.addColorStop(0.5, '#5a2414'); g.addColorStop(1, '#3a1408');
    c.fillStyle = g; c.fillRect(0, 0, len, thick);
    c.fillStyle = 'rgba(255,220,180,0.25)'; c.fillRect(0, 1, len, 1.5);
    c.fillStyle = rgba(GOLD, 0.7); c.fillRect(0, thick - 4, len, 1.5);
    for (let x = 40, i = 0; x < len - 20; x += 80, i++) { c.fillStyle = rgba(GOLD, 0.85); suitPath(c, i % 4, x, thick / 2 - 1, 10); }
  },
  corner: {
    size: 44,
    inset: 2,
    draw(c, size) {
      const R = size / 2 - 3;
      c.save();
      c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 5; c.shadowOffsetY = 2;
      const g = c.createLinearGradient(0, 0, size, size);
      g.addColorStop(0, '#fff0b0'); g.addColorStop(0.5, '#e2b45a'); g.addColorStop(1, '#8a6414');
      c.fillStyle = g; c.beginPath(); c.arc(size / 2, size / 2, R, 0, Math.PI * 2); c.fill();
      c.restore();
      c.lineWidth = 1.5; c.strokeStyle = '#5a3a0c'; c.beginPath(); c.arc(size / 2, size / 2, R, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#3a1408'; suitPath(c, 3, size / 2, size / 2 + 1, R * 1.05);
    },
  },
};

/**
 * The HUD chips: little felt keys like the buttons, dark baize with a soft sheen set in a polished
 * mahogany rail, a fine gold seam inside it and a gold pin at each end (in the end caps; the felt
 * and the rail between them stretch cleanly, so no dashed stitching). The square one is the
 * pause button.
 */
const HUD_SKIN: HudSkin = {
  pad: 10,
  // the house face for the readouts: Lobster's script capitals (MOVES, HAMLE) read poorly small
  text: '#fffaf0',
  caption: '#ffe27a',
  chip(c, w, h, pad) {
    c.translate(pad, pad);
    const rad = Math.min(h / 2, 14);
    const shape = (i: number): Path2D => rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i * 0.6));
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    const rail = c.createLinearGradient(0, 0, 0, h);
    rail.addColorStop(0, rgba(shadeColor(MAHOGANY, 0.35))); rail.addColorStop(1, rgba(shadeColor(MAHOGANY, -0.35)));
    c.fillStyle = rail; c.fill(shape(0));
    c.restore();
    const felt = shape(4);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(shadeColor(DARK, 0.25))); g.addColorStop(1, rgba(shadeColor(DARK, -0.35)));
    c.fillStyle = g; c.fill(felt);
    c.save(); c.clip(felt);
    const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.14)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.5);
    const top = c.createLinearGradient(0, 4, 0, 10);
    top.addColorStop(0, 'rgba(0,0,0,0.4)'); top.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = top; c.fillRect(0, 4, w, 6);
    c.restore();
    c.lineWidth = 1.2; c.strokeStyle = rgba(GOLD, 0.6); c.stroke(shape(6.5));
    c.lineWidth = 2; c.strokeStyle = INK; c.stroke(shape(0.5));
    c.fillStyle = 'rgba(255,230,200,0.25)'; c.fillRect(rad, 1.5, w - rad * 2, 1);
    for (const x of [2, w - 2]) {
      const pg = c.createRadialGradient(x - 0.6, h / 2 - 0.6, 0.2, x, h / 2, 2.2);
      pg.addColorStop(0, '#fff6d0'); pg.addColorStop(0.6, rgba(GOLD)); pg.addColorStop(1, '#6a4a10');
      c.fillStyle = pg; c.beginPath(); c.arc(x, h / 2, 2.2, 0, Math.PI * 2); c.fill();
    }
  },
};

export const SOLITAIRE_THEME: MenuTheme = {
  font: LOBSTER,
  fontScale: 1.08,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: BURGUNDY, secondary: FELT, board: DARK, trim: GOLD,
    label: '#fffaf0', labelStroke: INK, muted: '#9cc8a8', accent: '#ffe27a',
    heading: '#a8183a', body: '#2b2320', icon: 0xfffaf0, shade: 0x03140c,
  },
  logo: {
    fill: ['#fffbe8', '#ffe27a', '#d8a030'],
    outline: '#2a1406',
    outlineWidth: 0.12,
    rim: '#a8183a',
    depth: '#5a1020',
    size: 150,
    lineHeight: 0.95,
    emblem: { draw: handEmblem, size: 160, overlap: 0.24 },
  },
  skin: feltPainter,
  frame: { border: RAIL, notes: bigCard, vignette: 0.55, dim: 0.28 },
  overlays: { lose: '#a8183a', win: '#1f8a50', titles: ['solved', 'noMoves', 'gaveUp'] },
  hud: HUD_SKIN,
};
