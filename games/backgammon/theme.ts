// Backgammon's menu theme (src/core/menu-theme.ts): a mother-of-pearl tavla box, the kind every
// Turkish household keeps on a shelf. Berkshire Swash in brass over two dice showing şeşbeş (6-5)
// in front of an ivory and an ebony checker; the buttons are walnut with a pearl inlay along their
// edge (PLAY in the red of the board's points), the switches sit in a dark walnut groove, round
// knobs are checkers, a walnut band inlaid with pearl lozenges runs round the screen with a pearl
// eight-pointed star in each corner, and the how-to sits on the board's green felt in a walnut
// frame. Every piece is painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { BERKSHIRE_SWASH } from '@core/fonts/berkshire-swash';
import { prebakeScreens, screenCards } from './screens';

const RED = 0xb23a28, WALNUT = 0x6e3d1d, DARK = 0x2a1407, BRASS = 0xf1d48a, FELT = 0x1f5e3b;
const INK = '#1e0d03';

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

/** Wavy walnut grain inside the current clip. */
function grain(c: CanvasRenderingContext2D, w: number, h: number, r: () => number, a = 0.22): void {
  c.lineWidth = 1.2;
  for (let y = 0; y < h; y += 3 + r() * 4) {
    c.strokeStyle = `rgba(30,12,3,${a * (0.4 + r() * 0.6)})`;
    c.beginPath();
    c.moveTo(0, y);
    c.bezierCurveTo(w * 0.33, y + r() * 6 - 3, w * 0.66, y - r() * 6 + 3, w, y + r() * 3 - 1.5);
    c.stroke();
  }
}

/** A mother-of-pearl gradient (pale with a pink and a green sheen) for a shape at x..x+s. */
function pearl(c: CanvasRenderingContext2D, x: number, y: number, s: number): CanvasGradient {
  const g = c.createLinearGradient(x, y, x + s, y + s);
  g.addColorStop(0, '#fffaf0'); g.addColorStop(0.35, '#f3e4ea'); g.addColorStop(0.65, '#e2f0ea'); g.addColorStop(1, '#f6eedc');
  return g;
}

/** A pearl lozenge centred on (x, y), `w` wide and `h` tall. */
function lozenge(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, alpha = 1): void {
  c.save();
  c.globalAlpha = alpha;
  c.fillStyle = pearl(c, x - w / 2, y - h / 2, Math.max(w, h));
  c.beginPath(); c.moveTo(x, y - h / 2); c.lineTo(x + w / 2, y); c.lineTo(x, y + h / 2); c.lineTo(x - w / 2, y); c.closePath(); c.fill();
  c.lineWidth = 0.8; c.strokeStyle = 'rgba(60,30,10,0.5)'; c.stroke();
  c.restore();
}

/** An eight-pointed star (two squares turned 45 degrees), centred on (x, y), radius R. */
function star8(c: CanvasRenderingContext2D, x: number, y: number, R: number): Path2D {
  const p = new Path2D();
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 - Math.PI / 2, r = k % 2 ? R * 0.62 : R;
    if (k) p.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else p.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  p.closePath();
  return p;
}

/** A checker seen from above (ivory, ebony or a colour), with its rings and a glossy highlight. */
function checker(c: CanvasRenderingContext2D, x: number, y: number, R: number, col: number): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = R * 0.35; c.shadowOffsetY = R * 0.14;
  const g = c.createRadialGradient(x - R * 0.3, y - R * 0.35, R * 0.1, x, y, R);
  g.addColorStop(0, rgba(shadeColor(col, 0.35))); g.addColorStop(1, rgba(shadeColor(col, -0.25)));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, Math.PI * 2); c.fill();
  c.restore();
  c.lineWidth = Math.max(1, R * 0.07); c.strokeStyle = rgba(shadeColor(col, -0.45), 0.8);
  c.beginPath(); c.arc(x, y, R * 0.72, 0, Math.PI * 2); c.stroke();
  c.beginPath(); c.arc(x, y, R * 0.42, 0, Math.PI * 2); c.stroke();
  c.lineWidth = Math.max(1, R * 0.05); c.strokeStyle = rgba(shadeColor(col, -0.6));
  c.beginPath(); c.arc(x, y, R - 0.5, 0, Math.PI * 2); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.25)';
  c.beginPath(); c.ellipse(x - R * 0.25, y - R * 0.38, R * 0.42, R * 0.2, -0.4, 0, Math.PI * 2); c.fill();
}

/**
 * The walnut key: grained walnut (tinted towards the button's colour) with a row of pearl lozenges
 * inlaid along the top and bottom edges, a brass rim. Hover glows brass, a press sinks it, the
 * chosen switch segment wears a bright brass rim, a disabled key is dull grey wood. The track is a
 * dark walnut groove, the board a walnut panel round the board's green felt, a round knob a checker.
 */
const inlayPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette, r = rng(o.seed);
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'round') {
    const R = Math.min(w, h) / 2;
    checker(c, w / 2, h / 2 + (down ? 2 : 0), R - 2, o.color === P.primary ? RED : o.color === P.secondary ? 0xf4e2bb : o.color);
    if (over || on) { c.save(); c.shadowColor = rgba(BRASS, 0.9); c.shadowBlur = 10; c.lineWidth = 3; c.strokeStyle = rgba(BRASS); c.beginPath(); c.arc(w / 2, h / 2, R - 2, 0, Math.PI * 2); c.stroke(); c.restore(); }
    return;
  }
  const rad = Math.min(h / 2, 12);
  const shape = (i: number): Path2D => rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i * 0.6));
  const outer = shape(0);
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = sunk ? 4 : 14; c.shadowOffsetY = sunk ? 1 : 5;
    c.fillStyle = rgba(sunk ? 0x160a03 : WALNUT); c.fill(outer);
    c.restore();
    if (!sunk) { c.save(); c.clip(outer); grain(c, w, h, r); c.restore(); }
    const inset = sunk ? 0 : 8;
    const inner = shape(inset);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(sunk ? 0x1c0d04 : shadeColor(FELT, 0.05))); g.addColorStop(1, rgba(sunk ? 0x0e0602 : shadeColor(FELT, -0.35)));
    c.fillStyle = g; c.fill(inner);
    if (sunk) { c.save(); c.clip(inner); const top = c.createLinearGradient(0, 0, 0, 10); top.addColorStop(0, 'rgba(0,0,0,0.6)'); top.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = top; c.fillRect(0, 0, w, 10); c.restore(); }
    c.lineWidth = 1.5; c.strokeStyle = rgba(BRASS, sunk ? 0.3 : 0.6); c.stroke(shape(inset + 0.5));
    return;
  }
  const col = off ? 0x6a5a50 : o.color;
  c.save();
  c.translate(0, down ? 3 : 0);
  // the body: walnut, its colour pulled towards the button's own
  c.save();
  c.shadowColor = over ? rgba(BRASS, 0.85) : 'rgba(0,0,0,0.6)';
  c.shadowBlur = down ? 3 : over ? 18 : 9;
  c.shadowOffsetY = down ? 1 : over ? 2 : 5;
  const body = c.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, rgba(shadeColor(col, down ? -0.05 : 0.15))); body.addColorStop(1, rgba(shadeColor(col, -0.4)));
  c.fillStyle = body; c.fill(outer);
  c.restore();
  c.save(); c.clip(outer); grain(c, w, h, r, off ? 0.12 : 0.2);
  if (!down && !off) {
    const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,240,210,0.22)'); gl.addColorStop(1, 'rgba(255,240,210,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.5);
  }
  c.restore();
  // the pearl inlay: a lozenge row along the top and bottom edges, a thin brass line inside it
  if (h >= 40) {
    const lw = 9, lh = 6, gap = 16;
    for (let x = 18; x < w - 14; x += gap) { lozenge(c, x, 7, lw, lh, off ? 0.35 : 0.9); lozenge(c, x, h - 7, lw, lh, off ? 0.35 : 0.9); }
  }
  c.lineWidth = 1.2; c.strokeStyle = rgba(BRASS, off ? 0.25 : 0.55); c.stroke(shape(h >= 40 ? 12 : 5));
  c.lineWidth = 2; c.strokeStyle = INK; c.stroke(shape(0.5));
  if (on || over) {
    c.save();
    c.shadowColor = rgba(BRASS, 0.95); c.shadowBlur = over ? 12 : 7;
    c.lineWidth = 3.5; c.strokeStyle = rgba(shadeColor(BRASS, 0.15)); c.stroke(shape(1.5));
    c.restore();
  }
  if (down) { c.fillStyle = 'rgba(0,0,0,0.14)'; c.fill(outer); }
  c.restore();
};

/** The how-to and the pause and result screens' card: the board's green felt in a walnut frame with a pearl star in each corner. */
const feltCard: NotesPainter = (c, w, h) => {
  const r = rng(w * 31 + h);
  const outer = rounded(0, 0, w, h, 20);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 22; c.shadowOffsetY = 8;
  c.fillStyle = rgba(WALNUT); c.fill(outer);
  c.restore();
  c.save(); c.clip(outer); grain(c, w, h, r); c.restore();
  const felt = rounded(14, 14, w - 28, h - 28, 10);
  const g = c.createRadialGradient(w / 2, h / 2, 30, w / 2, h / 2, Math.max(w, h) * 0.7);
  g.addColorStop(0, '#2a7a4e'); g.addColorStop(1, '#123e27');
  c.fillStyle = g; c.fill(felt);
  c.save(); c.clip(felt);
  for (let i = 0; i < Math.min(2500, (w * h) / 40); i++) { c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)'; c.fillRect(r() * w, r() * h, 2, 2); }
  c.shadowColor = 'rgba(0,0,0,0.8)'; c.shadowBlur = 14; c.lineWidth = 10; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.stroke(rounded(9, 9, w - 18, h - 18, 12));
  c.restore();
  c.lineWidth = 1.5; c.strokeStyle = rgba(BRASS, 0.6); c.stroke(rounded(13.5, 13.5, w - 27, h - 27, 10));
  c.lineWidth = 2; c.strokeStyle = INK; c.stroke(outer);
  for (const [x, y] of [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]]) {
    const s = star8(c, x, y, 11);
    c.fillStyle = pearl(c, x - 11, y - 11, 22); c.fill(s);
    c.lineWidth = 1; c.strokeStyle = 'rgba(60,30,10,0.6)'; c.stroke(s);
  }
};

/** A die (ivory or red) seen at an angle, with its pips: `n` on the face. */
function die(c: CanvasRenderingContext2D, x: number, y: number, s: number, angle: number, n: number, red: boolean): void {
  c.save();
  c.translate(x, y); c.rotate(angle);
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = s * 0.18; c.shadowOffsetY = s * 0.08;
  const g = c.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
  g.addColorStop(0, red ? '#e0503c' : '#fffaf0'); g.addColorStop(1, red ? '#8e2218' : '#d8c9a8');
  c.fillStyle = g; c.beginPath(); c.roundRect(-s / 2, -s / 2, s, s, s * 0.2); c.fill();
  c.shadowColor = 'transparent';
  c.lineWidth = Math.max(1, s * 0.03); c.strokeStyle = red ? '#4a0e08' : '#6a5030'; c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.3)'; c.beginPath(); c.roundRect(-s / 2 + s * 0.08, -s / 2 + s * 0.06, s * 0.84, s * 0.3, s * 0.12); c.fill();
  const q = s * 0.26, pr = s * 0.085;
  const at: Record<number, Array<[number, number]>> = {
    1: [[0, 0]],
    2: [[-q, -q], [q, q]],
    5: [[-q, -q], [q, -q], [0, 0], [-q, q], [q, q]],
    6: [[-q, -q], [q, -q], [-q, 0], [q, 0], [-q, q], [q, q]],
  };
  c.fillStyle = red ? '#fff4e0' : '#2a1407';
  for (const [px, py] of at[n] ?? []) { c.beginPath(); c.arc(px, py, pr, 0, Math.PI * 2); c.fill(); }
  c.restore();
}

/** The emblem: şeşbeş (a six and a five) rolled in front of an ivory and an ebony checker. */
export function diceEmblem(c: CanvasRenderingContext2D, size: number): void {
  const halo = c.createRadialGradient(size / 2, size * 0.55, 4, size / 2, size * 0.55, size * 0.55);
  halo.addColorStop(0, 'rgba(255,220,150,0.35)'); halo.addColorStop(1, 'rgba(255,220,150,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  checker(c, size * 0.36, size * 0.38, size * 0.25, 0xf4e2bb);
  checker(c, size * 0.64, size * 0.34, size * 0.25, 0x2a2624);
  die(c, size * 0.3, size * 0.72, size * 0.36, -0.28, 6, false);
  die(c, size * 0.7, size * 0.74, size * 0.36, 0.22, 5, true);
}

/**
 * The result screen's card (solo and online): the tavla box lying open. The board's points stand on
 * either side of a dark walnut plaque for the score, the heading and the buttons on the box's own
 * wood. A win: the ivory checkers hold the board and the dice show a double six; a loss: the ebony
 * ones do, a two and a one, and one ivory checker is left behind.
 */
function resultBoard(c: CanvasRenderingContext2D, w: number, h: number, win: boolean): void {
  const r = rng(w * 17 + h), outer = rounded(0, 0, w, h, 20);
  const top = 134, bottom = h - 210, side = 246, m = 16, IVORY = 0xf4e2bb, EBONY = 0x2a2624;
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 22; c.shadowOffsetY = 8;
  const wood = c.createLinearGradient(0, 0, 0, h);
  wood.addColorStop(0, '#7d4824'); wood.addColorStop(0.5, '#64371a'); wood.addColorStop(1, '#47260f');
  c.fillStyle = wood; c.fill(outer);
  c.restore();
  c.save(); c.clip(outer); grain(c, w, h, r, 0.3); c.restore();
  // the plaque the score is written on
  const px = m + side + 8, pw = w - px * 2, plaque = rounded(px, top, pw, bottom - top, 10);
  const pg = c.createRadialGradient(w / 2, (top + bottom) / 2, 20, w / 2, (top + bottom) / 2, pw * 0.8);
  pg.addColorStop(0, '#4a2a14'); pg.addColorStop(1, '#1f0f05');
  c.fillStyle = pg; c.fill(plaque);
  c.lineWidth = 2; c.strokeStyle = rgba(BRASS, 0.7); c.stroke(plaque);
  for (let y = top + 18; y < bottom - 10; y += 18) { lozenge(c, px + 11, y, 7, 11, 0.85); lozenge(c, px + pw - 11, y, 7, 11, 0.85); }
  // the two halves of the board
  const n = 5, pt = side / n, tall = (bottom - top) * 0.42, R = pt * 0.43;
  for (const x0 of [m, w - m - side]) {
    const half = rounded(x0, top, side, bottom - top, 8);
    const fg = c.createLinearGradient(0, top, 0, bottom);
    fg.addColorStop(0, '#2a7a4e'); fg.addColorStop(1, '#18502f');
    c.fillStyle = fg; c.fill(half);
    c.save(); c.clip(half);
    for (let i = 0; i < 700; i++) { c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.07)'; c.fillRect(x0 + r() * side, top + r() * (bottom - top), 2, 2); }
    for (let i = 0; i < n; i++) for (const up of [false, true]) {
      const x = x0 + i * pt, y = up ? bottom : top, tip = up ? bottom - tall : top + tall;
      c.beginPath(); c.moveTo(x + 2, y); c.lineTo(x + pt / 2, tip); c.lineTo(x + pt - 2, y); c.closePath();
      c.fillStyle = (i % 2 === 0) !== up ? '#c4402c' : '#f0dfbb'; c.fill();
      c.lineWidth = 1.5; c.strokeStyle = 'rgba(40,18,5,0.55)'; c.stroke();
    }
    c.shadowColor = 'rgba(0,0,0,0.8)'; c.shadowBlur = 12; c.lineWidth = 8; c.strokeStyle = 'rgba(0,0,0,0.8)'; c.stroke(rounded(x0 - 4, top - 4, side + 8, bottom - top + 8, 11));
    c.restore();
    c.lineWidth = 2; c.strokeStyle = rgba(BRASS, 0.75); c.stroke(half);
  }
  // the checkers left standing: [half, point, from the bottom, how many, mine]
  const mine = win ? IVORY : EBONY, other = win ? EBONY : IVORY;
  const stacks: Array<[number, number, boolean, number, number]> = [
    [0, 0, false, 4, mine], [0, 2, false, 2, mine], [0, 1, true, 4, mine], [0, 4, true, 3, mine],
    [1, 4, false, 4, mine], [1, 2, false, 2, mine], [1, 0, true, 3, mine], [1, 3, true, 1, other],
  ];
  for (const [k, i, up, count, col] of stacks) {
    const x = (k ? w - m - side : m) + (i + 0.5) * pt;
    for (let j = 0; j < count; j++) checker(c, x, up ? bottom - 4 - R - j * R * 1.5 : top + 4 + R + j * R * 1.5, R, col);
  }
  // the last roll, on the right half
  const dx = w - m - side / 2 + 18, dy = (top + bottom) / 2 - 8;
  die(c, dx - 36, dy, 50, -0.22, win ? 6 : 2, false);
  die(c, dx + 30, dy + 10, 50, 0.3, win ? 6 : 1, true);
  // pearl inlay under the heading and over the buttons, stars in the corners
  for (let x = 34; x < w - 24; x += 22) for (const y of [top - 13, bottom + 13]) lozenge(c, x, y, 12, 8, 0.92);
  c.lineWidth = 1.5; c.strokeStyle = rgba(BRASS, 0.6); c.stroke(rounded(8, 8, w - 16, h - 16, 14));
  c.lineWidth = 2; c.strokeStyle = INK; c.stroke(outer);
  for (const [x, y] of [[24, 24], [w - 24, 24], [24, h - 24], [w - 24, h - 24]]) {
    const s = star8(c, x, y, 13);
    c.fillStyle = pearl(c, x - 13, y - 13, 26); c.fill(s);
    c.lineWidth = 1; c.strokeStyle = 'rgba(60,30,10,0.6)'; c.stroke(s);
  }
}

/** Round the screen: a walnut band inlaid with pearl lozenges between two brass lines, a pearl star in a walnut square at each corner. */
const INLAY: BorderStyle = {
  thick: 18,
  inset: 6,
  edge(c, len, thick) {
    const g = c.createLinearGradient(0, 0, 0, thick);
    g.addColorStop(0, '#8a4e26'); g.addColorStop(0.5, '#6e3d1d'); g.addColorStop(1, '#43230c');
    c.fillStyle = g; c.fillRect(0, 0, len, thick);
    c.fillStyle = rgba(BRASS, 0.55); c.fillRect(0, 2, len, 1.2); c.fillRect(0, thick - 3.2, len, 1.2);
    for (let x = 14, i = 0; x < len - 8; x += 22, i++) {
      if (i % 3 === 2) { c.fillStyle = pearl(c, x - 3, thick / 2 - 3, 6); c.beginPath(); c.arc(x, thick / 2, 2.4, 0, Math.PI * 2); c.fill(); }
      else lozenge(c, x, thick / 2, 12, 8);
    }
  },
  corner: {
    size: 40,
    inset: 2,
    draw(c, size) {
      c.save();
      c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 5; c.shadowOffsetY = 2;
      c.fillStyle = '#5a3016'; c.beginPath(); c.roundRect(2, 2, size - 4, size - 4, 6); c.fill();
      c.restore();
      c.lineWidth = 1.5; c.strokeStyle = rgba(BRASS, 0.7); c.beginPath(); c.roundRect(4, 4, size - 8, size - 8, 4); c.stroke();
      const s = star8(c, size / 2, size / 2, size * 0.36);
      c.fillStyle = pearl(c, 0, 0, size); c.fill(s);
      c.lineWidth = 1; c.strokeStyle = 'rgba(60,30,10,0.6)'; c.stroke(s);
      c.fillStyle = rgba(RED); c.beginPath(); c.arc(size / 2, size / 2, size * 0.08, 0, Math.PI * 2); c.fill();
    },
  },
};

/**
 * The HUD chips (and the pause button): a strip of the tavla box's dark walnut with its grain,
 * a brass line set in round the edge and a mother-of-pearl lozenge inlaid at each end. The
 * lozenges sit in the end caps; grain, brass and the walnut run plain in between.
 */
const HUD_SKIN: HudSkin = {
  pad: 10,
  font: BERKSHIRE_SWASH,
  weight: 'normal',
  text: '#fff6e6',
  caption: '#f1d48a',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(h / 2, 12);
    const shape = (i: number): Path2D => rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i * 0.6));
    const outer = shape(0);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 4;
    const body = c.createLinearGradient(0, 0, 0, h);
    body.addColorStop(0, rgba(shadeColor(WALNUT, -0.05))); body.addColorStop(1, rgba(shadeColor(DARK, -0.2)));
    c.fillStyle = body; c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    // grain straight along the strip (the box's wavy grain would smear in the stretched middle)
    const r = rng(Math.round(h * 7));
    for (let y = 2; y < h; y += 3 + r() * 4) { c.fillStyle = `rgba(30,12,3,${0.1 + r() * 0.14})`; c.fillRect(0, y, w, 1.2); }
    const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,240,210,0.18)'); gl.addColorStop(1, 'rgba(255,240,210,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.5);
    c.restore();
    c.lineWidth = 1.3; c.strokeStyle = rgba(BRASS, 0.6); c.stroke(shape(4.5));
    c.lineWidth = 2; c.strokeStyle = INK; c.stroke(shape(0.5));
    const lh = Math.min(16, h * 0.3);
    lozenge(c, 9.5, h / 2, 6, lh, 0.9);
    lozenge(c, w - 9.5, h / 2, 6, lh, 0.9);
    c.restore();
  },
};

export const TAVLA_THEME: MenuTheme = {
  font: BERKSHIRE_SWASH,
  fontScale: 1,
  palette: {
    primary: RED, secondary: WALNUT, board: DARK, trim: BRASS,
    label: '#fff6e6', labelStroke: INK, muted: '#d9b48a', accent: '#ffd23f',
    heading: '#f1d48a', body: '#f4e2bb', icon: 0xfff6e6, shade: 0x0b0502,
  },
  logo: {
    fill: ['#fff6dc', '#f1d48a', '#b8862e'],
    outline: '#2a1206',
    outlineWidth: 0.12,
    rim: '#b23a28',
    depth: '#4a1a0c',
    size: 150,
    lineHeight: 0.95,
    emblem: { draw: diceEmblem, size: 170, overlap: 0.24 },
  },
  skin: inlayPainter,
  frame: { border: INLAY, notes: feltCard, vignette: 0.55, dim: 0.3 },
  overlays: { result: resultBoard, lose: '#ff9f80', win: '#f1d48a', titles: ['youWin', 'youLose', 'peerLeft'] },
  hud: HUD_SKIN,
  // the in-game screens (screens.ts): the score panel, the banner, the calls, the player card and
  // the quick chat, painted under the boot screen
  get cards() { return screenCards(); },
  prebake: prebakeScreens,
};
