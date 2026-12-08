// Light Cycles' menu theme (src/core/menu-theme.ts): a neon grid cabinet in the game's own retro
// look (Press Start 2P, with the house's full-height Turkish İ, Ö and Ü in front of it) and
// colours: the player's cyan, the rivals' orange, the arena's violet rim and grid and the
// obstacles' pink on near-black. The buttons are dark glass plates on the grid with stepped pixel
// corners and a hard neon tube round them (PLAY cyan, the rest violet), and the big ones carry a
// pixel light cycle trailing its wall; two light trails run round the screen, turning at right
// angles in the corners, the how-to glows on a black grid screen in a violet tube, and two cycles
// cut across each other on the grid behind the logo. Hard edges, no blur: every piece is painted
// once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

const CYAN = 0x3ee6ff, ORANGE = 0xff8a2a, VIOLET = 0x8b5cff, LILAC = 0xb48cff, PINK = 0xff4fa3, GOLD = 0xffd23f;
const FLOOR = 0x090720, GRID = 0x1d1850, GRID5 = 0x2f2780;
const INK = '#05040f';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

// ------------------------------------------------------------------ pixel art

/** The light cycle seen from above, nose to the right (12 x 7 cells): k body, w canopy. */
const CYCLE = ['..kkkkkkk...', '.kkwwwkkkkk.', 'kkkwwwkkkkkk', 'kkkkkkkkkkkk', 'kkkwwwkkkkkk', '.kkwwwkkkkk.', '..kkkkkkk...'];

/** Draws the cycle with `p` px cells, nose right, its top-left at (x, y). */
function cycle(c: CanvasRenderingContext2D, x: number, y: number, p: number, color: number, outline = true): void {
  if (outline) {
    c.fillStyle = INK;
    CYCLE.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') c.fillRect(x + i * p - p / 2, y + j * p - p / 2, p * 2, p * 2); }));
  }
  CYCLE.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = ch === 'w' ? '#ffffff' : rgba(color);
    c.fillRect(x + i * p, y + j * p, p, p);
  }));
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

/** The arena floor's grid over a box: a line every `cell` px, brighter every fifth. */
function grid(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cell: number): void {
  c.fillStyle = rgba(FLOOR); c.fillRect(x, y, w, h);
  for (let i = 0, gx = x; gx <= x + w; gx += cell, i++) { c.fillStyle = rgba(i % 5 ? GRID : GRID5); c.fillRect(gx, y, 1, h); }
  for (let j = 0, gy = y; gy <= y + h; gy += cell, j++) { c.fillStyle = rgba(j % 5 ? GRID : GRID5); c.fillRect(x, gy, w, 1); }
}

/** A light trail from (x1, y1) to (x2, y2) (axis-aligned): a wide faint band, the wall, a white core. */
function trail(c: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: number, t: number): void {
  const x = Math.min(x1, x2), y = Math.min(y1, y2), w = Math.abs(x2 - x1), h = Math.abs(y2 - y1);
  c.fillStyle = rgba(color, 0.22); c.fillRect(x - t * 2, y - t * 2, w + t * 4, h + t * 4);
  c.fillStyle = rgba(color); c.fillRect(x - t, y - t, w + t * 2, h + t * 2);
  c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(x - t / 4, y - t / 4, w + t / 2, h + t / 2);
}

// ------------------------------------------------------------------ the skin

/**
 * The grid plate: dark glass over the arena's grid inside stepped pixel corners and an ink
 * outline, a hard neon tube in the piece's colour round it (a wide faint band, the tube, a white
 * core line on top) and a lit top band; a press sinks it and brightens the tube. Hover wears a gold
 * tube, the chosen switch segment a cyan one, a disabled plate is slate. Wide buttons carry a pixel
 * light cycle at the left end trailing its wall along the bottom. The track is a slot of grid.
 */
const gridPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const k = Math.max(6, Math.min(14, Math.round(h * 0.16)));
  if (kind === 'track' || kind === 'board') {
    c.fillStyle = INK; c.fill(chamfer(-3, -3, w + 6, h + 6, k + 2));
    const face = chamfer(0, 0, w, h, k);
    c.save(); c.clip(face);
    grid(c, 0, 0, w, h, Math.max(10, Math.round(h / 4)));
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(0, 0, w, 5); c.fillRect(0, 0, 4, h);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = rgba(LILAC, 0.7); c.stroke(chamfer(1, 1, w - 2, h - 2, k));
    return;
  }
  const col = off ? 0x4a4866 : over ? GOLD : on ? CYAN : o.color;
  const dy = down ? 3 : 0;
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.fill(chamfer(3, 8, w, h, k));
  // the tube's wide faint band, then the ink outline
  c.fillStyle = rgba(col, off ? 0.1 : 0.28); c.fill(chamfer(-6, -6 + dy, w + 12, h + 12, k + 4));
  c.fillStyle = INK; c.fill(chamfer(-2, -2 + dy, w + 4, h + 4, k + 1));
  const face = chamfer(0, dy, w, h, k);
  c.save(); c.clip(face);
  grid(c, 0, dy, w, h, Math.max(10, Math.round(h / 5)));
  // dark glass over the grid, tinted with the piece's colour, a lit band on top
  c.fillStyle = rgba(shadeColor(off ? 0x4a4866 : o.color, -0.72), down ? 0.62 : 0.72); c.fillRect(0, dy, w, h);
  c.fillStyle = rgba(col, 0.25); c.fillRect(0, dy, w, Math.round(h * 0.38));
  c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(0, dy, w, 3);
  if (kind === 'button' && w >= 260 && h >= 70 && !off) {
    // a light cycle at the left end, its wall running back along the bottom
    const p = Math.max(3, Math.round(h / 26));
    const cy = dy + h - 7 * p - Math.round(h * 0.14), cx = Math.round(h * 0.18);
    trail(c, -4, cy + 3.5 * p, cx + p, cy + 3.5 * p, col, Math.max(2, p * 0.6));
    cycle(c, cx, cy, p, col);
  }
  c.restore();
  // the neon tube with its white core
  c.lineWidth = down ? 5 : 4; c.strokeStyle = rgba(col); c.stroke(chamfer(1, 1 + dy, w - 2, h - 2, k));
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,0.85)'; c.stroke(chamfer(1, 1 + dy, w - 2, h - 2, k));
};

/** The how-to card and the pause and result screens' card: a black grid screen in a violet tube. */
const gridCard: NotesPainter = (c, w, h) => {
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(chamfer(6, 10, w, h, 18));
  c.fillStyle = rgba(VIOLET, 0.25); c.fill(chamfer(-4, -4, w + 8, h + 8, 20));
  c.fillStyle = INK; c.fill(chamfer(0, 0, w, h, 18));
  const screen = chamfer(6, 6, w - 12, h - 12, 14);
  c.save(); c.clip(screen);
  grid(c, 6, 6, w - 12, h - 12, 24);
  c.fillStyle = 'rgba(5,4,15,0.78)'; c.fillRect(6, 6, w - 12, h - 12);
  c.restore();
  c.lineWidth = 4; c.strokeStyle = rgba(LILAC); c.stroke(chamfer(4, 4, w - 8, h - 8, 15));
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,0.8)'; c.stroke(chamfer(4, 4, w - 8, h - 8, 15));
  // a cyan and an orange trail meeting the top corners (the text keeps the rest of the screen)
  trail(c, 20, 26, 60, 26, CYAN, 2); trail(c, 60, 26, 60, 40, CYAN, 2);
  trail(c, w - 20, 26, w - 60, 26, ORANGE, 2); trail(c, w - 60, 26, w - 60, 40, ORANGE, 2);
};

/** The emblem: two light cycles cutting across each other on the grid, a spark where they near. */
export function cyclesEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  const halo = c.createRadialGradient(size / 2, size * 0.45, 6 * u, size / 2, size * 0.45, 100 * u);
  halo.addColorStop(0, 'rgba(139,92,255,0.45)'); halo.addColorStop(1, 'rgba(139,92,255,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  // a diamond of grid under them, fading out
  c.save();
  c.beginPath(); c.moveTo(size / 2, 10 * u); c.lineTo(size - 8 * u, size * 0.5); c.lineTo(size / 2, size - 14 * u); c.lineTo(8 * u, size * 0.5); c.closePath(); c.clip();
  grid(c, 0, 0, size, size, Math.round(16 * u));
  c.restore();
  const t = Math.max(2, 4 * u);
  // the cyan cycle comes in from the left and turns up; the orange one comes down past it
  trail(c, 12 * u, 156 * u, 66 * u, 156 * u, CYAN, t);
  trail(c, 66 * u, 156 * u, 66 * u, 110 * u, CYAN, t);
  trail(c, 188 * u, 40 * u, 136 * u, 40 * u, ORANGE, t);
  trail(c, 136 * u, 40 * u, 136 * u, 92 * u, ORANGE, t);
  const p = Math.max(2, Math.round(4 * u));
  // the cycles are drawn nose right, so turned: the cyan one heading up, the orange one down
  c.save(); c.translate(66 * u, 110 * u); c.rotate(-Math.PI / 2); cycle(c, 0, -3.5 * p, p, CYAN); c.restore();
  c.save(); c.translate(136 * u, 92 * u); c.rotate(Math.PI / 2); cycle(c, 0, -3.5 * p, p, ORANGE); c.restore();
  // a pink obstacle block between them
  c.fillStyle = rgba(PINK, 0.3); c.fillRect(88 * u, 88 * u, 26 * u, 26 * u);
  c.fillStyle = rgba(PINK); c.fillRect(92 * u, 92 * u, 18 * u, 18 * u);
  c.fillStyle = rgba(GOLD);
  for (const [dx, dy] of [[0, 0], [-8, -6], [8, -6]]) c.fillRect(66 * u + dx * u - 2 * u, 56 * u + dy * u - 8 * u, 4 * u, 4 * u);
}

/** Round the screen: a cyan and an orange light trail on a strip of grid. */
const TRAILS: BorderStyle = {
  thick: 22,
  inset: 6,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 0, len, thick);
    grid(c, 0, 2, len, thick - 4, 10);
    c.fillStyle = 'rgba(5,4,15,0.45)'; c.fillRect(0, 2, len, thick - 4);
    // the cyan wall on the outer lane, the orange on the inner one, each jogging a lane now and then
    trail(c, 0, 7, len * 0.48, 7, CYAN, 2);
    trail(c, len * 0.48, 7, len * 0.48, 15, CYAN, 2);
    trail(c, len * 0.48, 15, len, 15, CYAN, 2);
    trail(c, 0, 15, len * 0.3, 15, ORANGE, 1.5);
    trail(c, len * 0.6, 7, len, 7, ORANGE, 1.5);
  },
  corner: {
    size: 48,
    inset: 2,
    draw(c, size) {
      c.fillStyle = INK; c.fill(chamfer(0, 0, size, size, 10));
      c.save(); c.clip(chamfer(3, 3, size - 6, size - 6, 8)); grid(c, 3, 3, size - 6, size - 6, 9); c.restore();
      c.lineWidth = 2; c.strokeStyle = rgba(LILAC); c.stroke(chamfer(3, 3, size - 6, size - 6, 8));
      // a trail turning the corner, its head glowing
      trail(c, size - 6, 15, 15, 15, CYAN, 2);
      trail(c, 15, 15, 15, size - 6, CYAN, 2);
      c.fillStyle = rgba(CYAN, 0.35); c.fillRect(size / 2 + 2, size / 2 + 2, 14, 14);
      c.fillStyle = '#ffffff'; c.fillRect(size / 2 + 6, size / 2 + 6, 6, 6);
    },
  },
};

export const CYCLES_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: CYAN, secondary: VIOLET, board: FLOOR, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#8f88c8', accent: '#ffd23f',
    heading: '#7ff3ff', body: '#eef0ff', icon: 0xffffff, shade: 0x03020a,
  },
  logo: {
    fill: ['#f2ffff', '#7ff3ff', '#1fa8d8'],
    outline: INK,
    outlineWidth: 0.16,
    rim: '#ff8a2a',
    depth: '#2a1b70',
    bevel: false,
    shadow: 'rgba(62,230,255,0.5)',
    size: 96,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: cyclesEmblem, size: 210, overlap: 0.2 },
  },
  skin: gridPainter,
  frame: { border: TRAILS, notes: gridCard, vignette: 0.5, dim: 0.3 },
  // the HUD chips as little grid screens in a violet tube
  hud: {
    pad: 8,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill(chamfer(2, 4, w, h, 8));
      c.fillStyle = INK; c.fill(chamfer(-2, -2, w + 4, h + 4, 9));
      c.fillStyle = 'rgba(9,7,32,0.94)'; c.fill(chamfer(0, 0, w, h, 8));
      c.lineWidth = 2; c.strokeStyle = rgba(LILAC, 0.9); c.stroke(chamfer(1, 1, w - 2, h - 2, 8));
      c.fillStyle = rgba(CYAN, 0.8); c.fillRect(8, h - 5, w - 16, 2);
    },
    text: '#ffffff', caption: '#7ff3ff',
  },
  overlays: { lose: '#ff6a5a', win: '#7ff3ff', titles: ['champion'] },
};
