// Maze Muncher's menu theme (src/core/menu-theme.ts): a maze-chase cabinet in the game's own retro
// look (Press Start 2P, with the house's full-height Turkish İ, Ö and Ü in front of it) and
// colours: the maze's blue walls on navy, the muncher's yellow, the dots' peach, the door's pink
// and the four ghosts' red, pink, cyan and orange on black. The buttons are pieces of maze wall
// (the walls' double blue band round a navy or blue face, stepped pixel corners) and the big ones
// stage a little chase on their ends: the muncher eating a dot on the left, a ghost on the right;
// a maze corridor of dots runs round the screen with a power pellet in each corner, the how-to
// sits in a black maze box, and the muncher chomps a row of dots with a ghost turning blue behind
// the logo. Hard edges, no blur: every piece is painted once on a canvas under the Ayvago intro;
// nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

const WALL = 0x3a5bff, NAVY = 0x0b0b40, YELLOW = 0xffd23f, DOT = 0xffe0b0, DOOR = 0xff8ad8;
const RED = 0xff3b3b, PINK = 0xff8ad8, SCARED = 0x2a3bff;
const INK = '#04041a';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

// ------------------------------------------------------------------ pixel art

const MUNCH = [
  '....kkkkk....', '..kkkkkkkkk..', '.kkkkkkkkkkk.', '.kkkkkkkkk...', 'kkkkkkkkk....', 'kkkkkkk......', 'kkkkk........',
  'kkkkkkk......', 'kkkkkkkkk....', '.kkkkkkkkk...', '.kkkkkkkkkkk.', '..kkkkkkkkk..', '....kkkkk....',
];
const GHOST = [
  '.....kkkk.....', '...kkkkkkkk...', '..kkkkkkkkkk..', '.kkwwkkkkwwkk.', '.kwwwwkkwwwwk.', '.kwwbbkkwwbbk.', 'kkwwbbkkwwbbkk',
  'kkkwwkkkkwwkkk', 'kkkkkkkkkkkkkk', 'kkkkkkkkkkkkkk', 'kkkkkkkkkkkkkk', 'kkkkkkkkkkkkkk', 'kk.kkk..kkk.kk', 'k...kk..kk...k',
];
const SCARED_FACE = [
  '.....kkkk.....', '...kkkkkkkk...', '..kkkkkkkkkk..', '.kkkkkkkkkkkk.', '.kkkkkkkkkkkk.', '.kkkwwkkwwkkk.', 'kkkkwwkkwwkkkk',
  'kkkkkkkkkkkkkk', 'kkkkkkkkkkkkkk', 'kkwkkwkkwkkwkk', 'kwkwwkwwkwwkwk', 'kkkkkkkkkkkkkk', 'kk.kkk..kkk.kk', 'k...kk..kk...k',
];

/** Draws a pixel sprite with `p` px cells: k in `body`, w white (or `eye`), b the blue pupils. */
function sprite(c: CanvasRenderingContext2D, rows: string[], x: number, y: number, p: number, body: string, eye = '#ffffff'): void {
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = ch === 'w' ? eye : ch === 'b' ? '#1d3cff' : body;
    c.fillRect(x + i * p, y + j * p, p, p);
  }));
}

/** The sprite's silhouette grown by one pixel, as an ink outline under it. */
function outline(c: CanvasRenderingContext2D, rows: string[], x: number, y: number, p: number): void {
  c.fillStyle = INK;
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') c.fillRect(x + (i - 1) * p, y + (j - 1) * p, p * 3, p * 3); }));
}

/** A rectangle with stepped pixel corners of `k` px. */
function chamfer(x: number, y: number, w: number, h: number, k: number): Path2D {
  const p = new Path2D(), s = k / 2;
  p.moveTo(x + k, y); p.lineTo(x + w - k, y); p.lineTo(x + w - k, y + s); p.lineTo(x + w - s, y + s); p.lineTo(x + w - s, y + k); p.lineTo(x + w, y + k);
  p.lineTo(x + w, y + h - k); p.lineTo(x + w - s, y + h - k); p.lineTo(x + w - s, y + h - s); p.lineTo(x + w - k, y + h - s); p.lineTo(x + w - k, y + h);
  p.lineTo(x + k, y + h); p.lineTo(x + k, y + h - s); p.lineTo(x + s, y + h - s); p.lineTo(x + s, y + h - k); p.lineTo(x, y + h - k);
  p.lineTo(x, y + k); p.lineTo(x + s, y + k); p.lineTo(x + s, y + s); p.lineTo(x + k, y + s); p.closePath();
  return p;
}

/** A square pixel dot (or pellet) centred on (x, y). */
function dot(c: CanvasRenderingContext2D, x: number, y: number, r: number, color = DOT): void {
  c.fillStyle = rgba(color);
  const s = Math.round(r * 2);
  c.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
  if (r >= 4) { c.fillRect(Math.round(x - s / 2 - r * 0.4), Math.round(y - s / 4), Math.round(s + r * 0.8), Math.round(s / 2)); c.fillRect(Math.round(x - s / 4), Math.round(y - s / 2 - r * 0.4), Math.round(s / 2), Math.round(s + r * 0.8)); }
}

// ------------------------------------------------------------------ the skin

/**
 * The maze key: a piece of the game's wall (an ink outline, the walls' blue band, a navy groove,
 * then the face in the piece's colour inside stepped pixel corners) with a lit top band; a press
 * sinks the face. Hover wears a yellow band, the chosen switch segment a peach one, a disabled key
 * is slate. Big keys stage a chase on their ends: the muncher about to eat a dot on the left, a ghost
 * on the right. The track is a black maze corridor with a row of dots.
 */
const mazePainter: SkinPainter = (c, kind, w, h, o) => {
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const k = Math.max(6, Math.min(14, Math.round(h * 0.16)));
  if (kind === 'track' || kind === 'board') {
    c.fillStyle = INK; c.fill(chamfer(-3, -3, w + 6, h + 6, k + 2));
    c.fillStyle = rgba(WALL); c.fill(chamfer(0, 0, w, h, k));
    c.fillStyle = rgba(NAVY); c.fill(chamfer(4, 4, w - 8, h - 8, k - 2));
    c.fillStyle = '#000000'; c.fill(chamfer(8, 8, w - 16, h - 16, k - 4));
    if (kind === 'track') for (let x = 22; x < w - 14; x += 22) dot(c, x, h / 2, 2, DOT);
    return;
  }
  const band = off ? 0x4a4c6a : over ? YELLOW : on ? DOT : WALL;
  const col = off ? 0x2a2c44 : o.color;
  const dy = down ? 3 : 0;
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.fill(chamfer(3, 8, w, h, k));
  c.fillStyle = INK; c.fill(chamfer(-3, -3 + dy, w + 6, h + 6, k + 2));
  c.fillStyle = rgba(band); c.fill(chamfer(0, dy, w, h, k));
  c.fillStyle = rgba(NAVY); c.fill(chamfer(5, dy + 5, w - 10, h - 10, k - 2));
  const face = chamfer(9, dy + 9, w - 18, h - 18, Math.max(3, k - 4));
  c.fillStyle = rgba(col); c.fill(face);
  c.save(); c.clip(face);
  c.fillStyle = rgba(shadeColor(col, 0.3)); c.fillRect(9, dy + 9, w - 18, Math.max(3, Math.round(h * 0.08)));
  c.fillStyle = rgba(shadeColor(col, -0.35)); c.fillRect(9, dy + h - 9 - Math.max(3, Math.round(h * 0.08)), w - 18, Math.max(3, Math.round(h * 0.08)));
  c.restore();
  if (kind === 'button' && w >= 260 && h >= 70 && !off) {
    const p = Math.max(2, Math.round(h / 34));
    const sy = dy + (h - 13 * p) / 2;
    outline(c, MUNCH, 22, sy, p); sprite(c, MUNCH, 22, sy, p, rgba(YELLOW));
    dot(c, 22 + 15 * p, dy + h / 2, p * 0.9);
    const gx = w - 22 - 14 * p;
    outline(c, GHOST, gx, sy, p); sprite(c, GHOST, gx, sy, p, rgba(o.color === RED ? PINK : RED));
  }
};

/** The how-to card and the pause and result screens' card: a black box in the maze's walls. */
const mazeCard: NotesPainter = (c, w, h) => {
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(chamfer(6, 10, w, h, 18));
  c.fillStyle = INK; c.fill(chamfer(0, 0, w, h, 18));
  c.fillStyle = rgba(WALL); c.fill(chamfer(3, 3, w - 6, h - 6, 16));
  c.fillStyle = rgba(NAVY); c.fill(chamfer(8, 8, w - 16, h - 16, 13));
  c.fillStyle = rgba(WALL); c.fill(chamfer(12, 12, w - 24, h - 24, 11));
  c.fillStyle = 'rgba(0,0,0,0.97)'; c.fill(chamfer(15, 15, w - 30, h - 30, 9));
  // the ghost-house door on the top edge, a power pellet in the top corners
  c.fillStyle = rgba(DOOR); c.fillRect(w / 2 - 30, 6, 60, 6);
  dot(c, 32, 32, 6); dot(c, w - 32, 32, 6);
};

/** The emblem: the muncher chomping a row of dots, a ghost turning blue behind it. */
export function muncherEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  const halo = c.createRadialGradient(size / 2, size * 0.5, 6 * u, size / 2, size * 0.5, 100 * u);
  halo.addColorStop(0, 'rgba(58,91,255,0.45)'); halo.addColorStop(1, 'rgba(58,91,255,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  // a stretch of corridor: two wall bands above and below
  const top = Math.round(44 * u), bot = Math.round(150 * u);
  for (const y of [top, bot]) {
    c.fillStyle = INK; c.fillRect(6 * u, y - 3 * u, size - 12 * u, 16 * u);
    c.fillStyle = rgba(WALL); c.fillRect(8 * u, y - u, size - 16 * u, 12 * u);
    c.fillStyle = rgba(NAVY); c.fillRect(12 * u, y + 3 * u, size - 24 * u, 4 * u);
  }
  const p = Math.max(2, Math.round(6 * u)), my = Math.round(size / 2 - 6.5 * p + 4 * u);
  // the scared ghost on the left, fleeing; the muncher; the dots it is about to eat on the right
  const gp = Math.max(2, Math.round(4.4 * u));
  outline(c, SCARED_FACE, 10 * u, my + 10 * u, gp); sprite(c, SCARED_FACE, 10 * u, my + 10 * u, gp, rgba(SCARED), '#ffd0a0');
  const mx = Math.round(80 * u);
  outline(c, MUNCH, mx, my, p); sprite(c, MUNCH, mx, my, p, rgba(YELLOW));
  c.fillStyle = '#ffffff'; c.fillRect(mx + 3 * p, my + 2 * p, 2 * p, p);
  for (let i = 0; i < 2; i++) dot(c, mx + 15 * p + i * 22 * u, size / 2 + 4 * u, 3.5 * u);
  dot(c, size - 18 * u, size / 2 + 4 * u, 8 * u);
}

/** Round the screen: a maze corridor (the walls' double band) with a row of dots, pellets in the corners. */
const CORRIDOR: BorderStyle = {
  thick: 22,
  inset: 6,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 0, len, thick);
    c.fillStyle = rgba(WALL); c.fillRect(0, 2, len, 4); c.fillRect(0, thick - 6, len, 4);
    c.fillStyle = '#000000'; c.fillRect(0, 6, len, thick - 12);
    for (let x = 40; x < len - 40; x += 18) dot(c, x, thick / 2, 1.5);
  },
  corner: {
    size: 48,
    inset: 2,
    draw(c, size) {
      c.fillStyle = INK; c.fill(chamfer(0, 0, size, size, 12));
      c.fillStyle = rgba(WALL); c.fill(chamfer(2, 2, size - 4, size - 4, 11));
      c.fillStyle = rgba(NAVY); c.fill(chamfer(6, 6, size - 12, size - 12, 8));
      c.fillStyle = '#000000'; c.fill(chamfer(9, 9, size - 18, size - 18, 6));
      dot(c, size / 2, size / 2, 7);
    },
  },
};

export const MUNCHER_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: WALL, secondary: NAVY, board: 0x000000, trim: YELLOW,
    label: '#ffffff', labelStroke: INK, muted: '#8b90c8', accent: '#ffd23f',
    heading: '#ffd23f', body: '#fff3e0', icon: 0xffffff, shade: 0x02020c,
  },
  logo: {
    fill: ['#fff8d0', '#ffe066', '#ffb52e'],
    outline: INK,
    outlineWidth: 0.16,
    rim: '#3a5bff',
    depth: '#1d2a9a',
    bevel: false,
    shadow: 'rgba(255,210,63,0.4)',
    size: 96,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: muncherEmblem, size: 210, overlap: 0.2 },
  },
  skin: mazePainter,
  frame: { border: CORRIDOR, notes: mazeCard, vignette: 0.5, dim: 0.3 },
  // the HUD chips as little maze boxes: the walls' blue band round black
  hud: {
    pad: 8,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill(chamfer(2, 4, w, h, 8));
      c.fillStyle = INK; c.fill(chamfer(-2, -2, w + 4, h + 4, 9));
      c.fillStyle = rgba(WALL); c.fill(chamfer(0, 0, w, h, 8));
      c.fillStyle = rgba(NAVY); c.fill(chamfer(3, 3, w - 6, h - 6, 6));
      c.fillStyle = 'rgba(0,0,0,0.95)'; c.fill(chamfer(5, 5, w - 10, h - 10, 5));
    },
    text: '#ffffff', caption: '#ffd23f',
  },
  overlays: { lose: '#ff5a5a', win: '#ffe066' },
};
