// Bomb Maze's menu theme (src/core/menu-theme.ts): a fuse-lit stone maze. Bungee's blocky capitals
// in flame colours; the buttons are the maze's own pieces with a chunky ink outline and a hard
// bevel: PLAY a red-hot tile with a lit bomb at its end, the rest the crates' wood with their
// corner braces; the switches run in a dark corridor of the maze's checkered grass; a wall of the
// grey stone pillars (a crate every few blocks) frames the screen with a lit bomb in each corner;
// the how-to sits on a dark slab in a stone rim; and a bomb on the blast's flame cross stands
// behind the logo. Every piece is painted once on a canvas under the Ayvago intro; nothing here
// runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';
import { BUNGEE } from '@core/fonts/bungee';

const FLAME = 0xf0661c, CRATE = 0xb07a45, SLAB = 0x231d33, GOLD = 0xffd23f, GRASS = 0x3f8f4a;
const STONE = 0xacc0c1, STONE_DK = 0x6f8384, INK = '#1d1426';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** One of the maze's grey stone pillars, s x s at (x, y): a bevelled block with its paler squares. */
function stone(c: CanvasRenderingContext2D, x: number, y: number, s: number, seed = 0): void {
  const r = Math.max(2, s * 0.12);
  c.fillStyle = rgba(STONE_DK); c.fill(rounded(x, y, s, s, r));
  c.fillStyle = rgba(STONE); c.fill(rounded(x + s * 0.06, y + s * 0.05, s * 0.88, s * 0.84, r * 0.8));
  c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(x + s * 0.1, y + s * 0.07, s * 0.8, Math.max(1, s * 0.06));
  c.fillStyle = 'rgba(215,228,228,0.9)';
  const spots: Array<[number, number, number]> = [[0.22, 0.3, 0.16], [0.6, 0.55, 0.12], [0.3, 0.66, 0.1], [0.66, 0.22, 0.09]];
  spots.forEach(([u, v, k], i) => { if ((i + seed) % 4 !== 3) c.fillRect(x + s * u, y + s * v, s * k, s * k); });
}

/** One of the maze's crates, s x s at (x, y): a wooden frame and its X brace. */
function crate(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  const r = Math.max(2, s * 0.1);
  c.fillStyle = '#7a4f28'; c.fill(rounded(x, y, s, s, r));
  c.fillStyle = rgba(0xae7640); c.fill(rounded(x + s * 0.05, y + s * 0.05, s * 0.9, s * 0.9, r * 0.8));
  c.fillStyle = rgba(0xbb844d); c.fillRect(x + s * 0.18, y + s * 0.18, s * 0.64, s * 0.64);
  c.save();
  c.beginPath(); c.rect(x + s * 0.18, y + s * 0.18, s * 0.64, s * 0.64); c.clip();
  c.strokeStyle = rgba(0x9a6634); c.lineWidth = s * 0.16;
  c.beginPath(); c.moveTo(x + s * 0.18, y + s * 0.18); c.lineTo(x + s * 0.82, y + s * 0.82);
  c.moveTo(x + s * 0.82, y + s * 0.18); c.lineTo(x + s * 0.18, y + s * 0.82); c.stroke();
  c.restore();
}

/** A round black bomb of radius r at (x, y) with its fuse and, when lit, the spark. */
function bomb(c: CanvasRenderingContext2D, x: number, y: number, r: number, lit = true): void {
  // fuse cap and cord
  c.fillStyle = '#3b3b4a'; c.fillRect(x + r * 0.32, y - r * 1.02, r * 0.5, r * 0.36);
  c.strokeStyle = '#c9a26b'; c.lineWidth = Math.max(1.5, r * 0.14); c.lineCap = 'round';
  c.beginPath(); c.moveTo(x + r * 0.58, y - r * 1.0); c.quadraticCurveTo(x + r * 0.8, y - r * 1.5, x + r * 1.15, y - r * 1.38); c.stroke();
  // body
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#6a6a80'); g.addColorStop(0.45, '#2c2c38'); g.addColorStop(1, '#14141c');
  c.fillStyle = INK; c.beginPath(); c.arc(x, y, r + Math.max(1.5, r * 0.1), 0, Math.PI * 2); c.fill();
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.ellipse(x - r * 0.38, y - r * 0.42, r * 0.22, r * 0.13, -0.7, 0, Math.PI * 2); c.fill();
  if (!lit) return;
  const sx = x + r * 1.18, sy = y - r * 1.4;
  const glow = c.createRadialGradient(sx, sy, 0, sx, sy, r * 0.7);
  glow.addColorStop(0, 'rgba(255,243,160,1)'); glow.addColorStop(0.4, 'rgba(255,178,26,0.8)'); glow.addColorStop(1, 'rgba(255,90,26,0)');
  c.fillStyle = glow; c.beginPath(); c.arc(sx, sy, r * 0.7, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#fff3a0'; c.lineWidth = Math.max(1, r * 0.07);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.3;
    c.beginPath(); c.moveTo(sx + Math.cos(a) * r * 0.16, sy + Math.sin(a) * r * 0.16); c.lineTo(sx + Math.cos(a) * r * 0.42, sy + Math.sin(a) * r * 0.42); c.stroke();
  }
}

/** A flame cell as the Play scene draws it: an orange glow, a yellow body and a white core. */
function flame(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const r = Math.min(w, h);
  c.fillStyle = 'rgba(255,90,26,0.9)'; c.fill(rounded(x, y, w, h, r * 0.3));
  c.fillStyle = '#ffb21a'; c.fill(rounded(x + r * 0.13, y + r * 0.13, w - r * 0.26, h - r * 0.26, r * 0.22));
  c.fillStyle = '#fff3a0'; c.fill(rounded(x + r * 0.3, y + r * 0.3, w - r * 0.6, h - r * 0.6, r * 0.14));
}

/**
 * The maze's pieces. A button or plate is a chunky tile in its colour (ink outline, a hard bevel, a
 * gloss): PLAY's red-hot face carries a lit bomb at its left end, the crate-wood ones the crate's
 * corner braces; hover rims it in fuse gold, a press sinks it, the chosen switch segment glows
 * gold, a disabled tile is grey stone. The logo's plate (the board colour) is a dark slab. The
 * track is a corridor of the maze's grass in shadow; the board a dark slab in a stone rim.
 */
const mazePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const r = round ? Math.min(w, h) / 2 : Math.min(h * 0.3, 16);
  const shape = (i: number, dy = 0): Path2D => {
    if (!round) return rounded(i, i + dy, w - i * 2, h - i * 2, Math.max(2, r - i));
    const p = new Path2D(); p.arc(w / 2, h / 2 + dy, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  if (kind === 'track') {
    c.fillStyle = INK; c.fill(shape(-3));
    c.save(); c.clip(shape(0));
    const s = Math.max(14, Math.round(h / 2));
    for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
      c.fillStyle = rgba(((x + y) / s) % 2 ? 0x2c6435 : 0x27592f); c.fillRect(x, y, s, s);
    }
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(0, 0, w, 6); c.fillRect(0, 0, 4, h);
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(0, h - 3, w, 3);
    c.restore();
    return;
  }
  if (kind === 'board' || (kind === 'plate' && o.color === P.board)) {
    // a dark slab in a stone rim (the logo's plate too, so the white lettering reads)
    c.save();
    c.shadowColor = 'rgba(5,3,12,0.6)'; c.shadowBlur = 12; c.shadowOffsetY = 5;
    c.fillStyle = INK; c.fill(shape(-3));
    c.restore();
    c.fillStyle = rgba(STONE_DK); c.fill(shape(0));
    c.fillStyle = rgba(STONE, 0.7); c.fill(rounded(2, 2, w - 4, 3, 2));
    const inset = Math.max(4, Math.min(8, Math.round(h * 0.09)));
    c.fillStyle = rgba(SLAB); c.fill(shape(inset));
    c.save(); c.clip(shape(inset));
    const gl = c.createLinearGradient(0, 0, 0, h);
    gl.addColorStop(0, 'rgba(255,255,255,0.08)'); gl.addColorStop(1, 'rgba(0,0,0,0.25)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h);
    c.restore();
    return;
  }
  const col = off ? 0x7d8794 : o.color;
  const dy = down ? 3 : 0;
  // the drop under the tile, the ink outline, the face
  c.fillStyle = 'rgba(10,6,20,0.5)'; c.fill(shape(-1, 6));
  c.fillStyle = INK; c.fill(shape(-3, dy));
  const face = shape(0, dy);
  c.fillStyle = rgba(col); c.fill(face);
  c.save(); c.clip(face);
  const b = Math.max(4, Math.round(h * 0.1));
  const hot = !off && col === FLAME;
  if (hot) {
    const g = c.createLinearGradient(0, dy, 0, dy + h);
    g.addColorStop(0, '#ffb21a'); g.addColorStop(0.5, rgba(FLAME)); g.addColorStop(1, '#c83a12');
    c.fillStyle = g; c.fillRect(0, dy, w, h);
  }
  // bevel: light top band, dark bottom band (inverted when pressed)
  c.fillStyle = rgba(shadeColor(col, down ? -0.35 : 0.35)); c.fillRect(0, dy, w, b);
  c.fillStyle = rgba(shadeColor(col, down ? 0.3 : -0.38)); c.fillRect(0, dy + h - b, w, b);
  if (!off && !round && col === CRATE) {
    // the crate's corner braces at both ends
    c.strokeStyle = rgba(shadeColor(col, -0.28)); c.lineWidth = Math.max(4, h * 0.1);
    const e = Math.min(h * 0.75, w * 0.2);
    c.beginPath();
    c.moveTo(b, dy + b); c.lineTo(e, dy + h - b);
    c.moveTo(w - b, dy + b); c.lineTo(w - e, dy + h - b);
    c.stroke();
    c.fillStyle = rgba(shadeColor(col, -0.4));
    for (const nx of [b * 1.6, w - b * 1.6]) for (const ny of [dy + b * 1.9, dy + h - b * 1.9]) { c.beginPath(); c.arc(nx, ny, Math.max(1.6, h * 0.035), 0, Math.PI * 2); c.fill(); }
  }
  if (!off) {
    const gl = c.createLinearGradient(0, dy, 0, dy + h * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.3)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(b, dy + b, w - 2 * b, h * 0.42);
  }
  c.restore();
  if (hot && kind === 'button' && w >= 240 && h >= 64) bomb(c, h * 0.62, dy + h * 0.58, h * 0.22);
  if (over || on) {
    c.save();
    c.shadowColor = rgba(GOLD, 0.95); c.shadowBlur = over ? 14 : 8;
    c.lineWidth = over ? 4.5 : 3.5; c.strokeStyle = rgba(P.trim); c.stroke(shape(1, dy));
    c.restore();
  }
};

/** The how-to card and the pause and result screens' card: a dark slab in a rim of the maze's stone. */
const slabCard: NotesPainter = (c, w, h) => {
  c.save();
  c.shadowColor = 'rgba(5,3,12,0.7)'; c.shadowBlur = 20; c.shadowOffsetY = 8;
  c.fillStyle = INK; c.fill(rounded(-3, -3, w + 6, h + 6, 18));
  c.restore();
  // the rim: a run of little stone blocks, a crate at each corner
  const s = 15;
  c.save(); c.clip(rounded(0, 0, w, h, 16));
  c.fillStyle = rgba(STONE_DK); c.fillRect(0, 0, w, h);
  for (let x = 0, k = 0; x < w; x += s, k++) { stone(c, x, 0, s, k); stone(c, x, h - s, s, k + 2); }
  for (let y = s, k = 0; y < h - s; y += s, k++) { stone(c, 0, y, s, k + 1); stone(c, w - s, y, s, k + 3); }
  crate(c, 0, 0, s); crate(c, w - s, 0, s); crate(c, 0, h - s, s); crate(c, w - s, h - s, s);
  c.restore();
  const inner = rounded(s, s, w - 2 * s, h - 2 * s, 8);
  c.fillStyle = 'rgba(25,19,38,0.97)'; c.fill(inner);
  c.save(); c.clip(inner);
  // a faint checker of the maze floor under the text
  const k = 40;
  for (let y = s; y < h - s; y += k) for (let x = s; x < w - s; x += k) {
    if (((x - s) / k + (y - s) / k) % 2) { c.fillStyle = rgba(GRASS, 0.05); c.fillRect(x, y, k, k); }
  }
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(s, s, w - 2 * s, 6);
  c.restore();
  c.lineWidth = 2; c.strokeStyle = 'rgba(255,210,63,0.35)'; c.stroke(rounded(s + 4, s + 4, w - 2 * s - 8, h - 2 * s - 8, 6));
};

/** The emblem: a lit bomb on the blast's flame cross, over a tile of the maze's grass. */
export function bombEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200, m = size / 2;
  const halo = c.createRadialGradient(m, m, 10 * u, m, m, 100 * u);
  halo.addColorStop(0, 'rgba(255,178,26,0.55)'); halo.addColorStop(1, 'rgba(255,90,26,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  // the flame cross: the blast running out in four directions
  const t = 46 * u, L = 92 * u;
  c.fillStyle = INK;
  c.fill(rounded(m - L - 4 * u, m - t / 2 - 4 * u, 2 * L + 8 * u, t + 8 * u, 18 * u));
  c.fill(rounded(m - t / 2 - 4 * u, m - L - 4 * u, t + 8 * u, 2 * L + 8 * u, 18 * u));
  flame(c, m - L, m - t / 2, 2 * L, t);
  flame(c, m - t / 2, m - L, t, 2 * L);
  flame(c, m - 34 * u, m - 34 * u, 68 * u, 68 * u);
  // the bomb in the middle, fuse lit
  bomb(c, m - 6 * u, m + 8 * u, 38 * u);
}

/** Round the screen: a wall of the maze's stone pillars, a crate every few blocks, a lit bomb in each corner. */
const STONE_WALL: BorderStyle = {
  thick: 22,
  inset: 4,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 0, len, thick);
    for (let x = 1, k = 0; x < len; x += thick, k++) {
      if (k % 5 === 2) crate(c, x, 1, thick - 2); else stone(c, x, 1, thick - 2, k);
    }
  },
  corner: {
    size: 54,
    inset: 0,
    draw(c, s) {
      c.fillStyle = INK; c.fill(rounded(0, 0, s, s, 8));
      stone(c, 2, 2, s - 4, 1);
      bomb(c, s * 0.46, s * 0.56, s * 0.24);
    },
  },
};

export const MAZE_THEME: MenuTheme = {
  font: BUNGEE,
  fontScale: 0.8,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: 'upper',
  palette: {
    primary: FLAME, secondary: CRATE, board: SLAB, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#b8aed6', accent: '#ffd23f',
    heading: '#ffb21a', body: '#f3efff', icon: 0xffffff, shade: 0x120e1c,
  },
  logo: {
    fill: ['#fff6c2', '#ffd23f', '#ff7a1a'],
    outline: INK,
    outlineWidth: 0.14,
    rim: '#ffb21a',
    depth: '#7a2a0a',
    shadow: 'rgba(10,6,20,0.65)',
    size: 120,
    upper: true,
    lineHeight: 0.95,
    emblem: { draw: bombEmblem, size: 230, overlap: 0.26 },
  },
  skin: mazePainter,
  frame: { border: STONE_WALL, notes: slabCard, vignette: 0.6, dim: 0.42 },
  // the HUD chips as little dark slabs in a stone rim
  hud: {
    pad: 8,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      c.fillStyle = 'rgba(0,0,0,0.45)'; c.fill(rounded(1, 4, w, h, h / 2));
      c.fillStyle = INK; c.fill(rounded(-2, -2, w + 4, h + 4, h / 2 + 2));
      c.fillStyle = rgba(STONE_DK); c.fill(rounded(0, 0, w, h, h / 2));
      c.fillStyle = 'rgba(25,19,38,0.94)'; c.fill(rounded(3, 3, w - 6, h - 6, h / 2 - 3));
      c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(h / 2, 4, w - h, 2);
    },
    text: '#ffffff', caption: '#ffd23f',
  },
  overlays: { lose: '#ff7a3d', win: '#7dff8a', titles: ['gameOver'] },
};
