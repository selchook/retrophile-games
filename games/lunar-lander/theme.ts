// Moon Landing's menu theme (src/core/menu-theme.ts): a retro lunar-module arcade cabinet in the
// game's own retro look (Press Start 2P, with the house's full-height Turkish İ, Ö and Ü in front
// of it) and colours: the module's gold foil and silver cabin, the moon's slate rock, the pads'
// green landing lights and their amber flags on black space. The buttons are hard-edged pixel
// hull plates with stepped corners (PLAY in crinkled gold foil, the rest riveted slate), with a
// green landing-light rim on hover and an amber one on the chosen switch segment. A row of runway
// lights runs round the screen with a pixel Earth in each corner, the how-to sits on a telemetry
// screen (black glass, a faint phosphor grid, a ridge with a lit pad along its foot) between amber
// brackets, and a pixel module firing its engine over a lit pad stands behind the logo. Hard edges,
// no blur: every piece is painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

const FOIL = 0xd9a520, SLATE = 0x3a3d56, SPACE = 0x05050c, PAD = 0x5dff7a, AMBER = 0xffd23f, ROCK = 0x3a3a46, RIM = 0x9a9aa8;
const INK = '#06060e';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/** A plate with stepped pixel corners: two `s` px steps cut out of each corner. */
function stepped(x: number, y: number, w: number, h: number, s: number): Path2D {
  const p = new Path2D();
  p.moveTo(x + 2 * s, y); p.lineTo(x + w - 2 * s, y); p.lineTo(x + w - 2 * s, y + s); p.lineTo(x + w - s, y + s); p.lineTo(x + w - s, y + 2 * s); p.lineTo(x + w, y + 2 * s);
  p.lineTo(x + w, y + h - 2 * s); p.lineTo(x + w - s, y + h - 2 * s); p.lineTo(x + w - s, y + h - s); p.lineTo(x + w - 2 * s, y + h - s); p.lineTo(x + w - 2 * s, y + h);
  p.lineTo(x + 2 * s, y + h); p.lineTo(x + 2 * s, y + h - s); p.lineTo(x + s, y + h - s); p.lineTo(x + s, y + h - 2 * s); p.lineTo(x, y + h - 2 * s);
  p.lineTo(x, y + 2 * s); p.lineTo(x + s, y + 2 * s); p.lineTo(x + s, y + s); p.lineTo(x + 2 * s, y + s); p.closePath();
  return p;
}

function scanlines(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, gap: number, a: number): void {
  c.fillStyle = `rgba(0,0,0,${a})`;
  for (let yy = y + gap - 1; yy < y + h; yy += gap) c.fillRect(x, yy, w, 1);
}

/** A small deterministic hash in 0..1 for pixel patterns. */
const hash = (i: number, j: number, s = 0): number => {
  const v = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

/** The lunar module in pixels (15 x 16 cells): silver cabin, blue window, gold foil, legs and feet. */
const MODULE = [
  '.......w.......',
  '......kwk......',
  '....kkkkkkk....',
  '...ksssssssk...',
  '..ksssbbbsssk..',
  '..kssbbcbbssk..',
  '..ksssbbbsssk..',
  '..kkkkkkkkkkk..',
  '.kGGGGGGGGGGGk.',
  '.kgggggggggggk.',
  '.kgdgggggggdgk.',
  '.kkkkkkkkkkkkk.',
  '..l..kdddk..l..',
  '.l....kdk....l.',
  'l.............l',
  'LL...........LL',
];
const MODULE_PAL: Record<string, string> = {
  k: INK, w: '#d7dbe6', s: '#d7dbe6', b: '#1e3a7a', c: '#7fb2ff', G: '#f2c94c', g: '#d9a520', d: '#55555f', l: '#b0b4c0', L: '#e6e8f0',
};

function sprite(c: CanvasRenderingContext2D, rows: string[], pal: Record<string, string>, x: number, y: number, p: number): void {
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = pal[ch];
    c.fillRect(x + i * p, y + j * p, p, p);
  }));
}

/** A pixel Earth of radius `r` cells (`p` px each) centred at (x, y): oceans, land, a lit limb and a night side. */
function earth(c: CanvasRenderingContext2D, x: number, y: number, r: number, p: number): void {
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    const d = Math.hypot(i + 0.5, j + 0.5);
    if (d > r) continue;
    const land = hash(Math.floor((i + 20) / 2), Math.floor((j + 20) / 2), 3) > 0.62;
    let col = land ? '#3fae5a' : '#2a6fd0';
    if (i + j > r * 0.7) col = land ? '#24683a' : '#173f80';           // the night side
    else if (i + j < -r * 0.9) col = land ? '#7fe08f' : '#5fa0ff';     // the lit limb
    if (d > r - 1) col = i + j > 0 ? '#0e2550' : '#9fd0ff';
    c.fillStyle = col;
    c.fillRect(Math.round(x + i * p), Math.round(y + j * p), p, p);
  }
}

/** A jagged pixel ridge along a strip: rock with a light rim, `n` px cells, and one lit pad. */
function ridge(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, p: number, padAt: number): void {
  const cols = Math.ceil(w / p);
  const padC = Math.floor(cols * padAt), padW = Math.max(3, Math.round(cols * 0.09));
  let hgt = Math.round(h / p / 2);
  for (let i = 0; i < cols; i++) {
    const onPad = i >= padC && i < padC + padW;
    if (!onPad && i !== padC + padW) hgt = Math.max(1, Math.min(Math.floor(h / p), hgt + Math.round((hash(i, 7) - 0.5) * 2.4)));
    const top = y + h - hgt * p;
    c.fillStyle = rgba(ROCK); c.fillRect(x + i * p, top, p, y + h - top);
    c.fillStyle = rgba(onPad ? PAD : RIM); c.fillRect(x + i * p, top, p, Math.max(2, p / 2));
    if (onPad && (i === padC || i === padC + padW - 1)) { c.fillStyle = rgba(AMBER); c.fillRect(x + i * p, top - p, Math.max(2, p / 2), p); }
  }
}

// ------------------------------------------------------------------ the skin

/**
 * The hull plate: a hard-edged plate with stepped pixel corners in the piece's colour, an ink rim, a
 * lit top band, a dark foot and an inner line. The gold (PLAY) is crinkled foil, the slate is
 * riveted; a press darkens and sinks it. Hover wears a green landing-light rim, the chosen switch
 * segment an amber one, a disabled plate is dark. The track and the board are black glass with a
 * green phosphor line.
 */
const hullPainter: SkinPainter = (c, kind, w, h, o) => {
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const s = Math.max(3, Math.min(7, Math.round(h * 0.08)));
  if (kind === 'track' || kind === 'board') {
    c.fillStyle = INK; c.fill(stepped(-3, -3, w + 6, h + 6, s));
    const face = stepped(0, 0, w, h, s);
    c.fillStyle = rgba(SPACE); c.fill(face);
    c.save(); c.clip(face);
    scanlines(c, 0, 0, w, h, 4, 0.5);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = rgba(PAD, 0.45); c.stroke(stepped(5, 5, w - 10, h - 10, s));
    return;
  }
  const col = off ? 0x2a2a38 : down ? shadeColor(o.color, -0.18) : o.color;
  const foil = o.color === FOIL && !off;
  const dy = down ? 3 : 0;
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.fill(stepped(4, 7, w, h, s));
  c.fillStyle = INK; c.fill(stepped(-4, -4 + dy, w + 8, h + 8, s + 1));
  const face = stepped(0, dy, w, h, s);
  c.fillStyle = rgba(col); c.fill(face);
  c.save(); c.clip(face);
  if (foil) {
    // crinkled foil: hard light and dark pixel flecks
    const q = Math.max(4, Math.round(h / 14));
    for (let j = 0; j * q < h; j++) for (let i = 0; i * q < w; i++) {
      const v = hash(i, j, o.seed);
      if (v > 0.9) { c.fillStyle = rgba(shadeColor(col, 0.2)); c.fillRect(i * q, dy + j * q, q, q); }
      else if (v < 0.07) { c.fillStyle = rgba(shadeColor(col, -0.12)); c.fillRect(i * q, dy + j * q, q, q); }
    }
  }
  c.fillStyle = rgba(shadeColor(col, down ? -0.1 : 0.3)); c.fillRect(0, dy, w, Math.max(4, Math.round(h * 0.12)));
  c.fillStyle = rgba(shadeColor(col, -0.45)); c.fillRect(0, dy + h - Math.max(5, Math.round(h * 0.12)), w, h);
  scanlines(c, 0, dy, w, h, 4, 0.08);
  c.restore();
  if (!off) {
    c.lineWidth = 2; c.strokeStyle = rgba(shadeColor(col, 0.55), 0.85); c.stroke(stepped(s + 3, dy + s + 3, w - 2 * s - 6, h - 2 * s - 6, Math.max(2, s - 1)));
    if (!foil && kind !== 'round' && w > 50 && h > 40) {
      // rivets: square pixel heads in the corners
      const r = Math.max(3, Math.round(s * 0.8));
      for (const [x, y] of [[2 * s + 3, dy + 2 * s + 3], [w - 2 * s - 3 - r, dy + 2 * s + 3], [2 * s + 3, dy + h - 2 * s - 3 - r], [w - 2 * s - 3 - r, dy + h - 2 * s - 3 - r]]) {
        c.fillStyle = rgba(shadeColor(col, -0.55)); c.fillRect(x + 1, y + 1, r, r);
        c.fillStyle = rgba(shadeColor(col, 0.45)); c.fillRect(x, y, r, r);
      }
    }
  }
  if (over || on) {
    c.lineWidth = 5; c.strokeStyle = rgba(over ? PAD : AMBER); c.stroke(stepped(-2, -2 + dy, w + 4, h + 4, s + 1));
  }
};

/** The how-to card and the pause and result screens' card: a telemetry screen between amber brackets. */
const telemetryCard: NotesPainter = (c, w, h) => {
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.fill(stepped(6, 10, w, h, 8));
  c.fillStyle = INK; c.fill(stepped(0, 0, w, h, 8));
  c.fillStyle = rgba(SLATE); c.fill(stepped(4, 4, w - 8, h - 8, 7));
  const glass = stepped(10, 10, w - 20, h - 20, 6);
  c.fillStyle = 'rgba(4,6,12,0.97)'; c.fill(glass);
  c.save(); c.clip(glass);
  // a faint phosphor grid
  c.fillStyle = rgba(PAD, 0.06);
  for (let x = 10 + 24; x < w - 10; x += 24) c.fillRect(x, 10, 1, h - 20);
  for (let y = 10 + 24; y < h - 10; y += 24) c.fillRect(10, y, w - 20, 1);
  // the ridge with its lit pad along the foot
  ridge(c, 10, h - 28, w - 20, 16, 4, 0.68);
  scanlines(c, 10, 10, w - 20, h - 20, 3, 0.35);
  c.restore();
  c.lineWidth = 2; c.strokeStyle = rgba(PAD, 0.55); c.stroke(stepped(15, 15, w - 30, h - 30, 5));
  // amber corner brackets
  c.fillStyle = rgba(AMBER);
  const L = 24, T = 4;
  for (const [x, y, sx, sy] of [[6, 6, 1, 1], [w - 6, 6, -1, 1], [6, h - 6, 1, -1], [w - 6, h - 6, -1, -1]]) {
    c.fillRect(sx > 0 ? x : x - L, sy > 0 ? y : y - T, L, T);
    c.fillRect(sx > 0 ? x : x - T, sy > 0 ? y : y - L, T, L);
  }
};

/** The emblem: the module firing its engine above a lit pad on a pixel ridge, the Earth behind. */
export function landerEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  const p = Math.max(2, Math.round(5 * u));
  // stars
  c.fillStyle = '#ffffff';
  for (let k = 0; k < 16; k++) {
    const x = hash(k, 1) * size, y = hash(k, 2) * size * 0.62;
    c.globalAlpha = 0.35 + hash(k, 3) * 0.6;
    c.fillRect(Math.round(x), Math.round(y), k % 4 ? Math.max(1, p / 2) : p, k % 4 ? Math.max(1, p / 2) : p);
  }
  c.globalAlpha = 1;
  earth(c, size * 0.2, size * 0.2, 6, p);
  // the ridge and the pad under the module
  ridge(c, 0, size * 0.74, size, size * 0.2, p, 0.42);
  // the engine's flame: hard pixel tongues
  const mx = Math.round(size * 0.5 - 7.5 * p), my = Math.round(size * 0.2);
  const fx = mx + 7.5 * p, fy = my + 14 * p;
  const flame: [number, string][] = [[3, '#ffffff'], [3, '#ffd23f'], [3, '#ffd23f'], [2, '#ff9a3d'], [2, '#ff7b00'], [1, '#ff7b00'], [1, '#ec3013']];
  flame.forEach(([n, col], j) => {
    c.fillStyle = col;
    c.fillRect(Math.round(fx - (n * p) / 2), fy + j * p, n * p, p);
  });
  // glow pixels thrown off the flame
  c.fillStyle = '#ffd23f';
  for (const [dx, dy] of [[-3, 5], [4, 6], [-4, 8], [5, 3]]) c.fillRect(fx + dx * p, fy + dy * p, p / 2 + 1, p / 2 + 1);
  sprite(c, MODULE, MODULE_PAL, mx, my, p);
}

/** Round the screen: runway lights, green and amber, on a black strip with a slate centre line. */
const RUNWAY: BorderStyle = {
  thick: 18,
  inset: 6,
  edge(c, len, thick) {
    c.fillStyle = 'rgba(3,3,8,0.92)'; c.fillRect(0, 1, len, thick - 2);
    c.fillStyle = rgba(SLATE); c.fillRect(0, thick / 2 - 1, len, 2);
    for (let x = 18, k = 0; x < len - 12; x += 30, k++) {
      const col = k % 3 === 2 ? AMBER : PAD;
      c.fillStyle = rgba(col, 0.25); c.fillRect(x - 4, thick / 2 - 4, 8, 8);
      c.fillStyle = rgba(col); c.fillRect(x - 2, thick / 2 - 2, 4, 4);
    }
  },
  corner: {
    size: 44,
    inset: 2,
    draw(c, size) {
      c.fillStyle = INK; c.fillRect(2, 2, size - 4, size - 4);
      earth(c, size / 2 - 2, size / 2 - 2, 4, 5);
    },
  },
};

export const LANDER_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: FOIL, secondary: SLATE, board: SPACE, trim: PAD,
    label: '#ffffff', labelStroke: INK, muted: '#8a8fa8', accent: '#ffd23f',
    heading: '#5dff7a', body: '#e8ecff', icon: 0xffffff, shade: 0x020206,
  },
  logo: {
    fill: ['#ffffff', '#fff1b0', '#ffd23f', '#d9a520'],
    outline: INK,
    outlineWidth: 0.16,
    rim: '#5dff7a',
    depth: '#5a3d08',
    bevel: false,
    shadow: 'rgba(93,255,122,0.35)',
    size: 92,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: landerEmblem, size: 210, overlap: 0.16 },
  },
  skin: hullPainter,
  frame: { border: RUNWAY, notes: telemetryCard, vignette: 0.45, dim: 0.12 },
  overlays: { lose: '#ff5a4a', win: '#5dff7a' },
  // the HUD chips as little telemetry read-outs: stepped corners, black glass, a green line
  hud: {
    pad: 8,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      const s = Math.max(3, Math.round(h * 0.1));
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill(stepped(2, 4, w, h, s));
      c.fillStyle = INK; c.fill(stepped(-3, -2, w + 6, h + 4, s));
      c.fillStyle = 'rgba(6,8,16,0.94)'; c.fill(stepped(0, 0, w, h, s));
      c.lineWidth = 2; c.strokeStyle = rgba(PAD, 0.7); c.stroke(stepped(3, 3, w - 6, h - 6, Math.max(2, s - 1)));
    },
    text: '#ffffff', caption: '#5dff7a',
  },
};
