// Hex's menu theme (src/core/menu-theme.ts): the night board of glass hexes. Russo One's solid
// geometric letters in white and ice blue with a red rim; the buttons are cut like long hexagons
// (the plates and knobs are hexes) of coloured glass with a bevel and a gloss, PLAY in the red
// side's colour, the rest in deep steel blue; the switches sit in a sunk honeycomb groove; the
// how-to is on a dark glass card whose edges carry the board's colours (red at the top and bottom,
// blue at the sides); a row of small hexes runs round the screen with a red and a blue gem in every
// corner; and a little board with a red chain bridging it stands behind the logo. Every piece is
// painted once on a canvas under the Ayvago intro.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { RUSSO_ONE } from '@core/fonts/russo-one';
import { honeycomb, hexCorners, paintStone, RED_COL, BLUE_COL } from './board';

const RED = RED_COL, BLUE = BLUE_COL, STEEL = 0x2d4f9e, NIGHT = 0x1a2340, GOLD = 0xffd23f;
const INK = '#0a0f24';
const SQ3 = Math.sqrt(3);

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/** A polygon with rounded corners. */
function poly(pts: Array<[number, number]>, r: number): Path2D {
  const p = new Path2D();
  const n = pts.length;
  const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(pts[n - 1], pts[0]);
  p.moveTo(start[0], start[1]);
  for (let k = 0; k < n; k++) {
    const a = pts[k], b = pts[(k + 1) % n];
    p.arcTo(a[0], a[1], b[0], b[1], r);
  }
  p.closePath();
  return p;
}

/** A long hexagon filling w x h (pointed ends), inset by i; or a regular hex for square pieces. */
function hexShape(w: number, h: number, i: number, round: boolean): Path2D {
  if (round || Math.abs(w - h) < 2) {
    const r = Math.min(w, h) / 2 - i;
    return poly(hexCorners(w / 2, h / 2, r, -Math.PI / 6), r * 0.18);
  }
  const tip = Math.min(h * 0.32, w * 0.2);
  return poly([[tip + i * 0.5, i], [w - tip - i * 0.5, i], [w - i, h / 2], [w - tip - i * 0.5, h - i], [tip + i * 0.5, h - i], [i, h / 2]], Math.min(8, h * 0.12));
}

/**
 * The glass tile: a long hexagon (a hex for plates and knobs) of coloured glass, lighter at the top,
 * a bevel line inside, a gloss band and a bright rim in a lighter tint. Hover glows gold, a press
 * sinks it, the chosen switch segment wears a gold rim, a disabled piece is a dim slate. The
 * switch's track is a sunk honeycomb groove; the board is a night-blue glass panel.
 */
const glassPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    const outer = sunk ? hexShape(w, h, 0, false) : new Path2D();
    if (!sunk) outer.roundRect(0, 0, w, h, Math.min(18, h / 2));
    c.save();
    c.shadowColor = sunk ? 'rgba(0,0,0,0.55)' : rgba(BLUE, 0.3); c.shadowBlur = sunk ? 6 : 14;
    c.fillStyle = rgba(sunk ? 0x070a18 : NIGHT); c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    honeycomb(c, w, h, sunk ? 9 : 14, 'rgba(122,140,200,0.14)', -Math.PI / 6);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sunk ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.06)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = sunk ? 'rgba(122,140,200,0.4)' : rgba(BLUE, 0.7); c.stroke(outer);
    return;
  }
  const col = off ? 0x4a5068 : o.color;
  const rim = off ? 0x6a7090 : shadeColor(col, 0.5);
  const outer = hexShape(w, h, 0, round);
  c.save();
  c.translate(0, down ? 3 : 0);
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.95) : off ? 'rgba(0,0,0,0.4)' : rgba(col, 0.6);
  c.shadowBlur = down ? 5 : over ? 22 : 12;
  c.shadowOffsetY = down ? 1 : 4;
  c.fillStyle = rgba(col); c.fill(outer);
  c.restore();
  const body = c.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0.08 : 0.32)));
  body.addColorStop(0.5, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.38)));
  c.fillStyle = body; c.fill(outer);
  c.save();
  c.clip(outer);
  // the glass: a faint honeycomb inside and a gloss band on the upper half
  honeycomb(c, w, h, Math.max(8, h * 0.22), 'rgba(255,255,255,0.07)', -Math.PI / 6);
  if (!down && !off) {
    const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.45)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.48);
  }
  c.restore();
  // the bevel line inside and the rim
  if (Math.min(w, h) > 40) { c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,0.3)'; c.stroke(hexShape(w, h, 6, round)); }
  c.lineWidth = 3; c.strokeStyle = rgba(rim, off ? 0.6 : 0.95); c.stroke(hexShape(w, h, 1.5, round));
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.95); c.shadowBlur = over ? 14 : 8;
    c.lineWidth = 3.5; c.strokeStyle = rgba(P.trim); c.stroke(hexShape(w, h, 1.5, round));
    c.restore();
  }
  c.restore();
};

/** The dark glass card: a faint honeycomb, its top and bottom edges red and its sides blue, like the board. */
const edgeCard: NotesPainter = (c, w, h) => {
  const shape = new Path2D(); shape.roundRect(0, 0, w, h, 22);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 20;
  c.fillStyle = 'rgba(10,14,32,0.93)'; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(45,79,158,0.3)'); g.addColorStop(1, 'rgba(10,14,32,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  honeycomb(c, w, h, 22, 'rgba(122,140,200,0.1)', -Math.PI / 6);
  c.restore();
  c.lineWidth = 2; c.strokeStyle = 'rgba(122,140,200,0.5)'; c.stroke(shape);
  const edge = (x1: number, y1: number, x2: number, y2: number, col: number): void => {
    c.save();
    c.lineCap = 'round';
    c.shadowColor = rgba(col, 0.9); c.shadowBlur = 10;
    c.strokeStyle = rgba(col); c.lineWidth = 5;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    c.restore();
  };
  edge(28, 2.5, w - 28, 2.5, RED); edge(28, h - 2.5, w - 28, h - 2.5, RED);
  edge(2.5, 28, 2.5, h - 28, BLUE); edge(w - 2.5, 28, w - 2.5, h - 28, BLUE);
};

/** The emblem: a little 5 x 5 board, its edges red and blue, a red chain of stones bridging top to bottom. */
export function hexEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100, r = 7.4 * u, n = 5, rot = -Math.PI / 6;
  const er: [number, number] = [SQ3 * r, 0], ec: [number, number] = [SQ3 * r / 2, 1.5 * r];
  const w = (n - 1) * er[0] + (n - 1) * ec[0], h = (n - 1) * ec[1];
  const x0 = size / 2 - w / 2, y0 = size / 2 - h / 2;
  const at = (rr: number, cc: number): [number, number] => [x0 + rr * er[0] + cc * ec[0], y0 + rr * er[1] + cc * ec[1]];
  c.save();
  const halo = c.createRadialGradient(size / 2, size / 2, 4 * u, size / 2, size / 2, 50 * u);
  halo.addColorStop(0, 'rgba(62,155,255,0.35)'); halo.addColorStop(1, 'rgba(62,155,255,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  const hex = (x: number, y: number, rr: number): void => {
    const p = hexCorners(x, y, rr, rot);
    c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (let k = 1; k < 6; k++) c.lineTo(p[k][0], p[k][1]); c.closePath();
  };
  // the coloured edges: a thick glow round the rhombus, red along the top and bottom rows
  const edge = (a: [number, number], b: [number, number], col: number): void => {
    c.save(); c.lineCap = 'round';
    c.shadowColor = rgba(col, 0.9); c.shadowBlur = 6 * u;
    c.strokeStyle = rgba(col); c.lineWidth = 3.4 * u;
    c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
    c.restore();
  };
  const o = r * 1.05;
  const [tl, tr, bl, br] = [at(0, 0), at(n - 1, 0), at(0, n - 1), at(n - 1, n - 1)];
  edge([tl[0] - o * 0.5, tl[1] - o], [tr[0] + o * 0.5, tr[1] - o], RED);
  edge([bl[0] - o * 0.5, bl[1] + o], [br[0] + o * 0.5, br[1] + o], RED);
  edge([tl[0] - o, tl[1]], [bl[0] - o, bl[1]], BLUE);
  edge([tr[0] + o, tr[1]], [br[0] + o, br[1]], BLUE);
  for (let rr = 0; rr < n; rr++) for (let cc = 0; cc < n; cc++) {
    const [x, y] = at(rr, cc);
    const g = c.createLinearGradient(x, y - r, x, y + r);
    g.addColorStop(0, '#3e4f80'); g.addColorStop(1, '#222d52');
    c.fillStyle = g; hex(x, y, r - 0.8 * u); c.fill();
    c.lineWidth = 1.2 * u; c.strokeStyle = 'rgba(150,168,230,0.9)'; c.stroke();
  }
  // the red bridge, top to bottom, glowing
  const chain: Array<[number, number]> = [[2, 0], [2, 1], [1, 2], [1, 3], [1, 4]];
  c.save();
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.shadowColor = 'rgba(255,210,63,0.95)'; c.shadowBlur = 8 * u;
  c.strokeStyle = 'rgba(255,210,63,0.8)'; c.lineWidth = 3 * u;
  c.beginPath();
  chain.forEach(([rr, cc], k) => { const [x, y] = at(rr, cc); if (k) c.lineTo(x, y); else c.moveTo(x, y); });
  c.stroke();
  c.restore();
  for (const [rr, cc] of chain) { const [x, y] = at(rr, cc); paintStone(c, x, y, r * 0.72, 1); }
  for (const [rr, cc] of [[0, 2], [3, 1], [3, 3], [4, 2]] as const) { const [x, y] = at(rr, cc); paintStone(c, x, y, r * 0.72, 2); }
  c.restore();
}

/** Round the screen: a row of small glass hexes; a red and a blue gem in each corner. */
const HEX_BORDER: BorderStyle = {
  thick: 20,
  inset: 8,
  edge(c, len, thick) {
    const r = thick / 2 - 1, step = SQ3 * r + 2;
    for (let x = r, k = 0; x < len; x += step, k++) {
      const p = hexCorners(x, thick / 2, r, -Math.PI / 6);
      c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (let j = 1; j < 6; j++) c.lineTo(p[j][0], p[j][1]); c.closePath();
      c.fillStyle = k % 6 === 3 ? 'rgba(62,155,255,0.35)' : 'rgba(34,45,82,0.75)'; c.fill();
      c.lineWidth = 1.6; c.strokeStyle = 'rgba(150,168,230,0.7)'; c.stroke();
    }
  },
  corner: {
    size: 54,
    inset: 4,
    draw(c, size) {
      const p = hexCorners(size / 2, size / 2, size / 2 - 3, -Math.PI / 6);
      c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (let j = 1; j < 6; j++) c.lineTo(p[j][0], p[j][1]); c.closePath();
      c.save();
      c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 6;
      c.fillStyle = '#26315a'; c.fill();
      c.restore();
      c.lineWidth = 3; c.strokeStyle = rgba(GOLD, 0.85); c.stroke();
      paintStone(c, size / 2 - 7, size / 2 - 4, 9, 1);
      paintStone(c, size / 2 + 8, size / 2 + 6, 9, 2);
    },
  },
};

/**
 * The HUD chips: a long hexagon of the dark glass card (pointed ends in the caps), its top and
 * bottom edges glowing red and its pointed ends blue, as the board's edges and the how-to card's.
 * The pause button is a hex of the same glass, its edges in the two sides' colours.
 */
export const HUD_SKIN: HudSkin = {
  pad: 11,
  font: RUSSO_ONE,
  weight: '400',
  text: '#ffffff',
  caption: '#9cc8ff',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const square = w <= h + 1;
    let pts: Array<[number, number]>;
    if (square) pts = hexCorners(w / 2, h / 2, h / 2, -Math.PI / 6);
    else { const tip = h * 0.28; pts = [[tip, 0], [w - tip, 0], [w, h / 2], [w - tip, h], [tip, h], [0, h / 2]]; }
    const outer = poly(pts, Math.min(6, h * 0.12));
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = 'rgba(10,14,32,0.95)'; c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(45,79,158,0.55)'); g.addColorStop(0.55, 'rgba(26,35,64,0.3)'); g.addColorStop(1, 'rgba(10,14,32,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(122,140,200,0.55)'; c.stroke(outer);
    // the edges in the sides' colours: red along the top and bottom, blue at the ends
    const n = pts.length;
    for (let k = 0; k < n; k++) {
      const a = pts[k], b = pts[(k + 1) % n];
      const side = square ? Math.abs(a[0] - b[0]) < 0.5 : Math.abs(a[1] - b[1]) > 0.5;
      const col = side ? BLUE : RED;
      const ix = (b[0] - a[0]) * 0.2, iy = (b[1] - a[1]) * 0.2;
      c.save();
      c.lineCap = 'round';
      c.shadowColor = rgba(col, 0.9); c.shadowBlur = 5;
      c.strokeStyle = rgba(col); c.lineWidth = 2.5;
      const inset = (p: [number, number]): [number, number] => [p[0] + (w / 2 - p[0]) * (2.2 / (w / 2)), p[1] + (h / 2 - p[1]) * (2.2 / (h / 2))];
      const p1 = inset([a[0] + ix, a[1] + iy]), p2 = inset([b[0] - ix, b[1] - iy]);
      c.beginPath(); c.moveTo(p1[0], p1[1]); c.lineTo(p2[0], p2[1]); c.stroke();
      c.restore();
    }
    c.restore();
  },
};

export const HEX_THEME: MenuTheme = {
  font: RUSSO_ONE,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: RED, secondary: STEEL, board: NIGHT, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#8a98c8', accent: '#ffd23f',
    heading: '#9cc8ff', body: '#e4ebff', icon: 0xffffff, shade: 0x060914,
  },
  logo: {
    fill: ['#ffffff', '#dfe9ff', '#7fb6ff'],
    outline: INK,
    outlineWidth: 0.13,
    rim: '#ff4f5e',
    depth: '#1a2450',
    shadow: 'rgba(62,155,255,0.45)',
    size: 140,
    upper: true,
    lineHeight: 0.95,
    emblem: { draw: hexEmblem, size: 240, overlap: 0.26 },
  },
  skin: glassPainter,
  frame: { border: HEX_BORDER, notes: edgeCard, vignette: 0.55, dim: 0.3 },
  overlays: { lose: '#ff4f5e', win: '#ffd23f', titles: ['youWin', 'youLose'] },
  hud: HUD_SKIN,
};
