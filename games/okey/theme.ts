// Okey's menu theme (src/core/menu-theme.ts): the istaka and its tiles. Baloo 2's round letters in
// tile ivory, raised on the cream side of a tile with a red rim, over four fives (a set in
// the four tile colours) standing on a sliver of maple rack in the okey's gold glow. The buttons are
// okey tiles lying on their side: an ivory body with its thick side below and an enamel inlay in the
// piece's colour (PLAY in the tiles' red, the rest in their blue) with the tile's little circle at
// either end of the long ones; the switches sit in the rack's dark groove; round knobs are ivory
// discs with an enamel centre; a maple rail with a row of the four colours' dots runs round the
// screen with a false-joker tile in each corner, and the how-to sits on a rack: maple round a dark
// shelf. Every piece is painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';
import { BALOO_2 } from '@core/fonts/baloo-2';
import { NUM_COLORS } from './art';
import { prebakeOkey, railChip, PANEL, BANNER } from './screens';

const RED = 0xd7263d, BLUE = 0x1f5fb8, DARK = 0x2a170a, GOLD = 0xffc83d;
const MAPLE_HI = '#d39558', MAPLE = '#a8683a', MAPLE_LO = '#6e3f1c';
const INK = '#1d1d24';
const TILE_FONT = '"Fredoka", "Nunito", sans-serif';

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

/** Wavy maple grain inside the current clip. */
function grain(c: CanvasRenderingContext2D, w: number, h: number, r: () => number, a = 0.22): void {
  c.lineWidth = 1.4;
  for (let y = 2; y < h; y += 4 + r() * 4) {
    c.strokeStyle = `rgba(70,35,10,${a * (0.4 + r() * 0.6)})`;
    c.beginPath();
    c.moveTo(0, y);
    c.bezierCurveTo(w * 0.35, y + r() * 6 - 3, w * 0.65, y - r() * 6 + 3, w, y + r() * 3 - 1.5);
    c.stroke();
  }
}

/** A maple gradient top to bottom over y..y+h. */
function maple(c: CanvasRenderingContext2D, y: number, h: number): CanvasGradient {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, MAPLE_HI); g.addColorStop(0.5, MAPLE); g.addColorStop(1, MAPLE_LO);
  return g;
}

/** The little circle under a tile's number, with its shine. */
function tileDot(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  c.fillStyle = color;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.45)';
  c.beginPath(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.32, 0, Math.PI * 2); c.fill();
}

/** A five-pointed star (the false joker's). */
function star5(c: CanvasRenderingContext2D, x: number, y: number, R: number): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? R * 0.42 : R;
    if (i) c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  c.closePath(); c.fill();
}

/**
 * An okey tile standing up at (x, y) (its top-left), w x h, as the game's own tiles are painted
 * (art.ts): an ivory face over a cream side, a thin brown edge. `face` paints the number or star.
 */
function tile(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, face?: (cx: number, cy: number, u: number) => void): void {
  const r = w * 0.15, side = h * 0.1, u = w / 62;
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 6 * u; c.shadowOffsetY = 4 * u;
  c.fillStyle = '#cbbd9d'; c.fill(rounded(x, y, w, h, r));
  c.restore();
  const g = c.createLinearGradient(0, y, 0, y + h - side);
  g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#ece2cb');
  c.fillStyle = g; c.fill(rounded(x, y, w, h - side, r));
  c.lineWidth = Math.max(1, 1.5 * u); c.strokeStyle = 'rgba(80,60,30,0.35)'; c.stroke(rounded(x + 0.5, y + 0.5, w - 1, h - 1, r));
  face?.(x + w / 2, y, u);
}

/**
 * The tile key: an okey tile lying on its side, an ivory body with the tile's thicker cream side
 * along the bottom and an enamel inlay in the piece's colour (a gloss band, the tile's little circle
 * in ivory at either end of a long one). Hover glows gold, a press sinks it, the chosen switch
 * segment wears a gold rim, a disabled key has a dull grey inlay. The track is the rack's dark
 * groove, the board a maple panel round a dark shelf, a round knob an ivory disc with an enamel centre.
 */
const tilePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette, r = rng(o.seed);
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'round') {
    const R = Math.min(w, h) / 2 - 2, cx = w / 2, cy = h / 2 + (down ? 2 : 0);
    c.save();
    c.shadowColor = over ? rgba(GOLD, 0.9) : 'rgba(0,0,0,0.5)'; c.shadowBlur = over ? 14 : 8; c.shadowOffsetY = over ? 1 : 4;
    c.fillStyle = '#cbbd9d'; c.beginPath(); c.arc(cx, cy + 2, R, 0, Math.PI * 2); c.fill();
    c.restore();
    const g = c.createLinearGradient(0, cy - R, 0, cy + R);
    g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#e4d8bd');
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy - 1, R - 1, 0, Math.PI * 2); c.fill();
    const col = off ? 0x8a8478 : o.color;
    const e = c.createRadialGradient(cx - R * 0.2, cy - R * 0.3, R * 0.1, cx, cy, R * 0.75);
    e.addColorStop(0, rgba(shadeColor(col, 0.3))); e.addColorStop(1, rgba(shadeColor(col, -0.3)));
    c.fillStyle = e; c.beginPath(); c.arc(cx, cy - 1, R * 0.74, 0, Math.PI * 2); c.fill();
    c.lineWidth = 2; c.strokeStyle = 'rgba(80,60,30,0.45)'; c.beginPath(); c.arc(cx, cy - 1, R - 1, 0, Math.PI * 2); c.stroke();
    if (over || on) { c.save(); c.shadowColor = rgba(GOLD, 0.9); c.shadowBlur = 10; c.lineWidth = 3; c.strokeStyle = rgba(GOLD); c.beginPath(); c.arc(cx, cy - 1, R, 0, Math.PI * 2); c.stroke(); c.restore(); }
    return;
  }
  const rad = Math.min(h / 2, 14);
  const shape = (x: number, y: number, ww: number, hh: number, rr = rad): Path2D => rounded(x, y, ww, hh, rr);
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    const outer = shape(0, 0, w, h);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = sunk ? 4 : 14; c.shadowOffsetY = sunk ? 1 : 5;
    c.fillStyle = sunk ? '#1a0d05' : maple(c, 0, h); c.fill(outer);
    c.restore();
    if (!sunk) { c.save(); c.clip(outer); grain(c, w, h, r); c.restore(); }
    const inset = sunk ? 0 : Math.min(10, h * 0.14);
    const inner = shape(inset, inset, w - inset * 2, h - inset * 2, Math.max(3, rad - inset * 0.6));
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(shadeColor(DARK, 0.12))); g.addColorStop(1, rgba(shadeColor(DARK, -0.45)));
    c.fillStyle = g; c.fill(inner);
    c.save(); c.clip(inner);
    // the groove's shadow at the top and the shelf's lit lip along the bottom, as on the rack
    const top = c.createLinearGradient(0, inset, 0, inset + 12);
    top.addColorStop(0, 'rgba(0,0,0,0.65)'); top.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = top; c.fillRect(0, inset, w, 12);
    const lip = c.createLinearGradient(0, h - inset - 8, 0, h - inset);
    lip.addColorStop(0, 'rgba(255,220,170,0)'); lip.addColorStop(1, 'rgba(255,220,170,0.3)');
    c.fillStyle = lip; c.fillRect(0, h - inset - 8, w, 8);
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = sunk ? 'rgba(255,220,170,0.25)' : 'rgba(255,230,190,0.55)'; c.stroke(shape(0.75, 0.75, w - 1.5, h - 1.5));
    return;
  }
  const plate = kind === 'plate';
  const big = h >= 56 && !plate;
  const side = big ? 8 : plate ? 6 : 5;
  const col = off ? 0x6d665b : o.color;
  c.save();
  c.translate(0, down ? 3 : 0);
  // the tile's body and its cream side
  c.save();
  c.shadowColor = over ? rgba(GOLD, 0.85) : 'rgba(0,0,0,0.55)';
  c.shadowBlur = down ? 3 : over ? 18 : 9;
  c.shadowOffsetY = down ? 1 : over ? 2 : 5;
  c.fillStyle = off ? '#b4aa95' : '#cbbd9d'; c.fill(shape(0, 0, w, h));
  c.restore();
  const face = c.createLinearGradient(0, 0, 0, h - side);
  face.addColorStop(0, off ? '#e2dccd' : '#fffaf0'); face.addColorStop(1, off ? '#cfc6b2' : '#ece2cb');
  c.fillStyle = face; c.fill(shape(0, 0, w, h - side));
  // the enamel inlay
  const ix = big ? 9 : plate ? 5 : 6, iy = big ? 8 : plate ? 4 : 5;
  const inlay = shape(ix, iy, w - ix * 2, h - side - iy * 2, Math.max(3, rad - ix * 0.6));
  const e = c.createLinearGradient(0, iy, 0, h - side - iy);
  e.addColorStop(0, rgba(shadeColor(col, down ? 0 : 0.2))); e.addColorStop(0.6, rgba(col)); e.addColorStop(1, rgba(shadeColor(col, -0.32)));
  c.fillStyle = e; c.fill(inlay);
  c.save(); c.clip(inlay);
  // a hint of the inlay's inner shadow, and its gloss
  const sh = c.createLinearGradient(0, iy, 0, iy + 8);
  sh.addColorStop(0, 'rgba(0,0,0,0.35)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = sh; c.fillRect(0, iy, w, 8);
  if (!down && !off) {
    const gl = c.createLinearGradient(0, iy, 0, iy + (h - side) * 0.45);
    gl.addColorStop(0, 'rgba(255,255,255,0.3)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fill(shape(ix + 4, iy + 3, w - ix * 2 - 8, (h - side) * 0.4, rad - 4));
  }
  c.restore();
  // the tile's circle in ivory at either end of a long key
  if (w >= 2.6 * h && big) {
    for (const x of [ix + 16, w - ix - 16]) tileDot(c, x, (h - side) / 2, 6, off ? '#d8d0bf' : '#fff6e2');
  }
  c.lineWidth = 1.5; c.strokeStyle = rgba(shadeColor(col, -0.55), 0.6); c.stroke(inlay);
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(80,60,30,0.55)'; c.stroke(shape(0.75, 0.75, w - 1.5, h - 1.5));
  if (on || over) {
    c.save();
    c.shadowColor = rgba(GOLD, 0.95); c.shadowBlur = over ? 12 : 7;
    c.lineWidth = 3.5; c.strokeStyle = rgba(P.trim); c.stroke(shape(1.5, 1.5, w - 3, h - 3));
    c.restore();
  }
  if (down) { c.fillStyle = 'rgba(0,0,0,0.12)'; c.fill(shape(0, 0, w, h)); }
  c.restore();
};

/** The how-to and the pause and result screens' card: an istaka, maple round a dark shelf, a tile colour's circle in each corner. */
const rackCard: NotesPainter = (c, w, h) => {
  const r = rng(w * 31 + h);
  const outer = rounded(0, 0, w, h, 20);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 22; c.shadowOffsetY = 8;
  c.fillStyle = maple(c, 0, h); c.fill(outer);
  c.restore();
  c.save(); c.clip(outer); grain(c, w, h, r); c.restore();
  // the shelf: a dark groove with its shadow at the top and a lit lip along the bottom
  const fx = 16, fy = 16, fb = 22;
  const shelf = rounded(fx, fy, w - fx * 2, h - fy - fb, 10);
  const g = c.createLinearGradient(0, fy, 0, h - fb);
  g.addColorStop(0, '#3e2413'); g.addColorStop(1, '#1f1108');
  c.fillStyle = g; c.fill(shelf);
  c.save(); c.clip(shelf);
  for (let i = 0; i < Math.min(1800, (w * h) / 60); i++) { c.fillStyle = r() < 0.5 ? 'rgba(255,220,170,0.03)' : 'rgba(0,0,0,0.08)'; c.fillRect(r() * w, r() * h, 2, 2); }
  const top = c.createLinearGradient(0, fy, 0, fy + 16);
  top.addColorStop(0, 'rgba(0,0,0,0.7)'); top.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = top; c.fillRect(0, fy, w, 16);
  c.restore();
  const lip = c.createLinearGradient(0, h - fb - 2, 0, h - fb + 8);
  lip.addColorStop(0, 'rgba(60,30,10,0.75)'); lip.addColorStop(1, 'rgba(255,220,170,0.4)');
  c.fillStyle = lip; c.fillRect(fx, h - fb - 2, w - fx * 2, 10);
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,230,190,0.35)'; c.stroke(rounded(fx + 0.5, fy + 0.5, w - fx * 2 - 1, h - fy - fb - 1, 10));
  c.lineWidth = 2; c.strokeStyle = 'rgba(255,230,190,0.55)'; c.stroke(rounded(1, 1, w - 2, h - 2, 19));
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(40,20,5,0.8)'; c.stroke(outer);
  // a tile colour's circle in each corner of the frame
  ([[9, 9], [w - 9, 9], [9, h - 11], [w - 9, h - 11]] as const).forEach(([x, y], i) => tileDot(c, x, y, 5, NUM_COLORS[i]));
};

/** The emblem: a set of four fives in the four tile colours, standing on a sliver of maple rack in the okey's gold glow. */
export function okeyEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  const halo = c.createRadialGradient(size / 2, size * 0.45, 4 * u, size / 2, size * 0.45, size * 0.5);
  halo.addColorStop(0, 'rgba(255,200,61,0.5)'); halo.addColorStop(0.5, 'rgba(255,200,61,0.18)'); halo.addColorStop(1, 'rgba(255,200,61,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  // the four fives standing side by side on the rack, leaning a little apart
  const tw = 23 * u, th = 32 * u, gap = 1 * u;
  [-1.5, -0.5, 0.5, 1.5].forEach((k, i) => {
    c.save();
    c.translate(size / 2 + k * (tw + gap), 64 * u - Math.cos(k * 0.5) * 4 * u);
    c.rotate((k * 5 * Math.PI) / 180);
    tile(c, -tw / 2, -th, tw, th, (cx, y) => {
      c.fillStyle = NUM_COLORS[i];
      c.font = `700 ${Math.round(15 * u)}px ${TILE_FONT}`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('5', cx, y + th * 0.37);
      tileDot(c, cx, y + th * 0.76, 2.1 * u, NUM_COLORS[i]);
    });
    c.restore();
  });
  // the rack's front edge in front of the tiles' feet
  const rx = 1 * u, ry = 58 * u, rw = 98 * u, rh = 13 * u;
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 6 * u; c.shadowOffsetY = 3 * u;
  c.fillStyle = maple(c, ry, rh); c.fill(rounded(rx, ry, rw, rh, 4 * u));
  c.restore();
  c.save(); c.clip(rounded(rx, ry, rw, rh, 4 * u)); grain(c, size, size, rng(7), 0.25); c.restore();
  c.fillStyle = 'rgba(255,230,190,0.55)'; c.fillRect(rx + 3 * u, ry + 1.5 * u, rw - 6 * u, 1.4 * u);
  c.lineWidth = Math.max(1, 0.8 * u); c.strokeStyle = 'rgba(40,20,5,0.8)'; c.stroke(rounded(rx, ry, rw, rh, 4 * u));
}

/** A number tile leaning by `a`, centred on (x, y), `u` its scale (null: face down, 0: the false joker). */
function lying(c: CanvasRenderingContext2D, x: number, y: number, a: number, u: number, n: number | null, col = 0, glow = false): void {
  const w = 62 * u, h = 86 * u;
  c.save();
  c.translate(x, y); c.rotate(a);
  if (glow) {
    const g = c.createRadialGradient(0, 0, w * 0.3, 0, 0, h * 0.95);
    g.addColorStop(0, 'rgba(255,205,70,0.95)'); g.addColorStop(1, 'rgba(255,205,70,0)');
    c.fillStyle = g; c.fillRect(-h, -h, h * 2, h * 2);
  }
  tile(c, -w / 2, -h / 2, w, h, (cx, top) => {
    if (n === null) { c.fillStyle = 'rgba(214,196,158,0.9)'; c.fill(rounded(-w / 2, top, w, h * 0.9, w * 0.15)); c.lineWidth = 3 * u; c.strokeStyle = 'rgba(120,80,30,0.45)'; c.stroke(rounded(-w / 2 + 10 * u, top + 10 * u, w - 20 * u, h - 28 * u, 6 * u)); return; }
    if (n === 0) { c.fillStyle = '#2a7a3d'; star5(c, cx, top + h * 0.44, w * 0.34); return; }
    c.fillStyle = NUM_COLORS[col];
    c.font = `700 ${Math.round((n >= 10 ? 36 : 42) * u)}px ${TILE_FONT}`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(n), cx, top + h * 0.38);
    tileDot(c, cx, top + h * 0.72, 6.5 * u, NUM_COLORS[col]);
  });
  c.restore();
}

/**
 * The result screen's card (solo and online): the okey table in the rack's maple. The heading stands
 * on the wood, the score on the felt and the buttons, tiles themselves, on the istaka in front. A win:
 * finished runs and a set, the okey glowing; a loss: the hand thrown over, most of it face down.
 */
function resultTable(c: CanvasRenderingContext2D, w: number, h: number, win: boolean): void {
  const r = rng(w * 13 + h), outer = rounded(0, 0, w, h, 20), m = 16, top = 128, bottom = h - 204;
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 22; c.shadowOffsetY = 8;
  c.fillStyle = maple(c, 0, h); c.fill(outer);
  c.restore();
  c.save(); c.clip(outer); grain(c, w, h, r, 0.28); c.restore();
  // the heading's board: a dark groove, as on the rack's name plate
  const plate = rounded(m, m, w - m * 2, top - m * 2 + 4, 12), pg = c.createLinearGradient(0, m, 0, top);
  pg.addColorStop(0, '#2a170a'); pg.addColorStop(1, '#4a2b16');
  c.fillStyle = pg; c.fill(plate); c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,230,190,0.45)'; c.stroke(plate);
  // the felt
  const felt = rounded(m, top, w - m * 2, bottom - top, 14);
  const fg = c.createRadialGradient(w / 2, (top + bottom) / 2, 40, w / 2, (top + bottom) / 2, w * 0.55);
  fg.addColorStop(0, '#1f8a55'); fg.addColorStop(0.6, '#136a40'); fg.addColorStop(1, '#0a4227');
  c.fillStyle = fg; c.fill(felt);
  c.save(); c.clip(felt);
  for (let i = 0; i < 1800; i++) { c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)'; c.fillRect(m + r() * w, top + r() * (bottom - top), 2, 2); }
  c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.08)';
  for (const k of [0, 18]) { c.beginPath(); c.ellipse(w / 2, (top + bottom) / 2, 226 - k, 142 - k, 0, 0, Math.PI * 2); c.stroke(); }
  c.shadowColor = 'rgba(0,0,0,0.75)'; c.shadowBlur = 16; c.lineWidth = 10; c.strokeStyle = 'rgba(0,0,0,0.75)'; c.stroke(rounded(m - 5, top - 5, w - m * 2 + 10, bottom - top + 10, 17));
  c.restore();
  // [x from the edge, y, lean, number (null face down, 0 joker), colour, glow], left then right
  const L = win
    ? [[52, 206, -0.2, 11, 0], [104, 196, -0.05, 12, 0], [156, 202, 0.1, 13, 0], [58, 330, -0.12, 7, 1], [110, 326, 0, 7, 2], [162, 332, 0.12, 7, 3]]
    : [[60, 200, -0.5, null], [128, 214, 0.35, 4, 2], [186, 196, -0.15, null], [66, 336, 0.7, 9, 3], [132, 322, -0.3, null], [188, 350, 0.2, null]];
  const R = win
    ? [[156, 202, -0.1, 1, 2], [104, 196, 0.05, 2, 2], [52, 206, 0.2, 3, 2], [140, 328, -0.16, 0, 0], [70, 326, 0.12, 5, 0, 1]]
    : [[186, 206, 0.3, null], [122, 196, -0.4, 13, 0], [60, 212, 0.15, null], [184, 344, -0.6, 2, 1], [120, 330, 0.12, null], [58, 340, -0.2, null]];
  const u = 0.8;
  for (const [x, y, a, n, col, glow] of L as Array<[number, number, number, number | null, number?, number?]>) lying(c, m + x, y, a, u, n, col, !!glow);
  for (const [x, y, a, n, col, glow] of R as Array<[number, number, number, number | null, number?, number?]>) lying(c, w - m - x, y, a, u, n, col, !!glow);
  // the istaka in front: its long groove under the buttons and the lit lip
  const g0 = bottom + 14, gr = rounded(m + 6, g0, w - m * 2 - 12, h - g0 - 26, 12);
  const gg = c.createLinearGradient(0, g0, 0, h - 26);
  gg.addColorStop(0, 'rgba(40,20,6,0.85)'); gg.addColorStop(0.25, 'rgba(70,38,16,0.7)'); gg.addColorStop(1, 'rgba(110,66,32,0.5)');
  c.fillStyle = gg; c.fill(gr);
  c.fillStyle = 'rgba(255,225,180,0.45)'; c.fillRect(m + 14, h - 27, w - m * 2 - 28, 3);
  c.lineWidth = 2; c.strokeStyle = 'rgba(255,230,190,0.55)'; c.stroke(rounded(1, 1, w - 2, h - 2, 19));
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(40,20,5,0.8)'; c.stroke(outer);
  for (let i = 0; i < 4; i++) for (const s of [0, 1]) tileDot(c, s ? w - 26 - i * 16 : 26 + i * 16, h - 13, 4, NUM_COLORS[i]);
}

/** Round the screen: a maple rail between two ivory hairlines with a row of the four colours' circles; a false-joker tile in each corner. */
const RACK_BORDER: BorderStyle = {
  thick: 16,
  inset: 6,
  edge(c, len, thick) {
    c.fillStyle = maple(c, 0, thick); c.fillRect(0, 0, len, thick);
    c.save(); c.beginPath(); c.rect(0, 0, len, thick); c.clip(); grain(c, len, thick, rng(len), 0.18); c.restore();
    c.fillStyle = 'rgba(255,240,215,0.6)'; c.fillRect(0, 2, len, 1.2); c.fillRect(0, thick - 3.2, len, 1.2);
    for (let x = 18, i = 0; x < len - 10; x += 30, i++) tileDot(c, x, thick / 2, 3.2, NUM_COLORS[i % 4]);
  },
  corner: {
    size: 44,
    inset: 2,
    draw(c, size) {
      const tw = size * 0.62, th = size * 0.84;
      tile(c, (size - tw) / 2, (size - th) / 2 - 1, tw, th, (cx, y) => {
        c.fillStyle = '#2a7a3d';
        star5(c, cx, y + th * 0.42, tw * 0.34);
      });
    },
  },
};

export const OKEY_THEME: MenuTheme = {
  font: BALOO_2,
  fontScale: 1,
  palette: {
    primary: RED, secondary: BLUE, board: DARK, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#ddd3bf', accent: '#ffd23f',
    heading: '#ffc83d', body: '#f6ead2', icon: 0xffffff, shade: 0x04140b,
  },
  logo: {
    fill: ['#fffdf6', '#f4ead6', '#d8c7a4'],
    outline: '#2a170a',
    outlineWidth: 0.12,
    rim: '#d7263d',
    depth: '#8a6a3a',
    shadow: 'rgba(0,0,0,0.6)',
    size: 190,
    lineHeight: 0.95,
    emblem: { draw: okeyEmblem, size: 200, overlap: 0.3 },
  },
  skin: tilePainter,
  frame: { border: RACK_BORDER, notes: rackCard, vignette: 0.5, dim: 0.26 },
  overlays: { result: resultTable, lose: '#ff9f80', win: '#ffd23f', titles: ['matchWon', 'noWinner'] },
  // the in-game screens (screens.ts): the hand panel and the okey banner on the rack card, every
  // chip of the HUD (the scoreboard, the pile and indicator captions, the pause and chat buttons) a
  // maple-rimmed groove, and every key, label and digit of the table painted under the intro
  cards: [{ w: PANEL.w, h: PANEL.h }, { w: BANNER.w, h: BANNER.h }],
  hud: { pad: 10, chip: (c, w, h, pad) => railChip(c, pad, pad, w, h), font: BALOO_2, text: '#fff6e2', caption: '#ffd23f' },
  prebake: (scene) => prebakeOkey(scene),
};
