// Box Pusher's menu theme (src/core/menu-theme.ts): the warehouse, in the game's retro pixel look
// (Press Start 2P with the house's full-height Turkish İ, Ö and Ü in front of it) and the colours
// of its Kenney tiles (the red brick wall, the wooden crate, the green crate standing on its
// target, the worker's green cap, the red diamond of a target). The buttons are pixel crates: a
// wooden frame with corner nails round planked boards in the piece's colour (PLAY the green crate
// on a target, the rest wood), a hard drop under them that a press closes; hover and the chosen
// switch segment wear a gold outline. A row of red bricks runs round the screen with a crate in
// each corner, the how-to lies on a patch of dark warehouse floor in a brick frame, and a crate
// being pushed onto its target stands behind the logo. Hard edges, no blur: every piece is
// painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { CARD, prebakeResume } from './resume';

const WOOD = 0xb8692e, GREEN = 0x2f9e4f, BRICK = 0xc8452f, FLOOR = 0x231a2e, GOLD = 0xffd23f, TARGET = 0xe0303a;
const INK = '#120c18';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/**
 * A pixel crate `w` x `h` at (x, y): a black outline, a frame in a lighter shade of `col` with a
 * nail in each corner, planks inside with dark seams. `b` is the frame's width.
 */
function crate(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: number, b: number, planks = true): void {
  const o = Math.max(2, Math.round(b * 0.35));
  c.fillStyle = INK; c.fillRect(x, y, w, h);
  c.fillStyle = rgba(shadeColor(col, 0.22)); c.fillRect(x + o, y + o, w - 2 * o, h - 2 * o);
  // the frame's light top edge and dark bottom edge
  c.fillStyle = rgba(shadeColor(col, 0.5)); c.fillRect(x + o, y + o, w - 2 * o, o);
  c.fillStyle = rgba(shadeColor(col, -0.35)); c.fillRect(x + o, y + h - 2 * o, w - 2 * o, o);
  // the boards inside the frame
  const ix = x + b, iy = y + b, iw = w - 2 * b, ih = h - 2 * b;
  c.fillStyle = rgba(shadeColor(col, -0.45)); c.fillRect(ix - o, iy - o, iw + 2 * o, ih + 2 * o);
  c.fillStyle = rgba(col); c.fillRect(ix, iy, iw, ih);
  if (planks) {
    const n = Math.max(2, Math.round(ih / 22));
    c.fillStyle = rgba(shadeColor(col, -0.3));
    for (let k = 1; k < n; k++) c.fillRect(ix, Math.round(iy + (ih * k) / n) - 1, iw, 2);
    c.fillStyle = rgba(shadeColor(col, 0.12));
    for (let k = 0; k < n; k++) c.fillRect(ix, Math.round(iy + (ih * k) / n) + 1, iw, 2);
  }
  // nails
  const nl = Math.max(2, Math.round(b * 0.3));
  c.fillStyle = rgba(shadeColor(col, -0.6));
  for (const [nx, ny] of [[x + b / 2, y + b / 2], [x + w - b / 2, y + b / 2], [x + b / 2, y + h - b / 2], [x + w - b / 2, y + h - b / 2]]) {
    c.fillRect(Math.round(nx - nl / 2), Math.round(ny - nl / 2), nl, nl);
  }
}

/** A row of bricks `h` tall from x to x + len (running bond, offset by `odd`). */
function bricks(c: CanvasRenderingContext2D, x: number, y: number, len: number, h: number, odd: boolean): void {
  const bw = h * 2;
  c.fillStyle = INK; c.fillRect(x, y, len, h);
  for (let bx = x - (odd ? bw / 2 : 0); bx < x + len; bx += bw) {
    const x0 = Math.max(x, bx + 1), x1 = Math.min(x + len, bx + bw - 1);
    if (x1 <= x0) continue;
    c.fillStyle = rgba(BRICK); c.fillRect(x0, y + 1, x1 - x0, h - 2);
    c.fillStyle = rgba(shadeColor(BRICK, 0.3)); c.fillRect(x0, y + 1, x1 - x0, 2);
    c.fillStyle = rgba(shadeColor(BRICK, -0.35)); c.fillRect(x0, y + h - 3, x1 - x0, 2);
  }
}

/** The red diamond of a target, centred at (x, y), `s` across, drawn in pixel steps. */
function target(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  const p = Math.max(2, Math.round(s / 8));
  for (let j = -4; j <= 3; j++) {
    const half = 4 - Math.abs(j + 0.5) - 0.5;
    c.fillStyle = j < 0 ? rgba(shadeColor(TARGET, 0.25)) : rgba(TARGET);
    c.fillRect(Math.round(x - (half + 0.5) * p), Math.round(y + j * p), Math.round((2 * half + 1) * p), p);
  }
}

/**
 * The crate skin. Buttons and knobs are pixel crates in their colour; a press sinks them onto
 * their drop; hover and the chosen segment get a gold outline; a disabled crate is grey. The
 * switch track is a strip of dark floor; the board a floor patch in a brick rim.
 */
const cratePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'track' || kind === 'board') {
    c.fillStyle = INK; c.fillRect(-3, -3, w + 6, h + 6);
    c.fillStyle = rgba(FLOOR); c.fillRect(0, 0, w, h);
    const s = kind === 'track' ? Math.max(16, h) : 40;
    c.fillStyle = 'rgba(0,0,0,0.35)';
    for (let x = s; x < w; x += s) c.fillRect(x - 1, 0, 2, h);
    for (let y = s; y < h; y += s) c.fillRect(0, y - 1, w, 2);
    c.fillStyle = rgba(shadeColor(BRICK, -0.2)); c.fillRect(0, 0, w, 3); c.fillRect(0, h - 3, w, 3);
    return;
  }
  const col = off ? 0x5c5664 : o.color;
  const dy = down ? 4 : 0;
  // the drop under the crate
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(0, 6, w, h - 2);
  const b = Math.max(6, Math.min(12, Math.round(Math.min(w, h) * 0.13)));
  crate(c, 0, dy, w, h - 6, col, b, kind === 'button');
  if (over || on) {
    c.fillStyle = rgba(over ? P.trim : GOLD);
    c.fillRect(-3, dy - 3, w + 6, 4); c.fillRect(-3, dy + h - 7, w + 6, 4);
    c.fillRect(-3, dy - 3, 4, h - 2); c.fillRect(w - 1, dy - 3, 4, h - 2);
  }
};

/** The how-to card and the pause and result screens' card: dark warehouse floor in a brick frame. */
const floorCard: NotesPainter = (c, w, h) => {
  c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(6, 10, w, h);
  const t = 10;
  // the brick frame: rows of bricks top and bottom, columns down the sides
  c.fillStyle = INK; c.fillRect(0, 0, w, h);
  bricks(c, 0, 0, w, t, false);
  bricks(c, 0, h - t, w, t, true);
  for (let y = t, k = 0; y < h - t; y += t, k++) { bricks(c, 0, y, t, t, k % 2 === 0); bricks(c, w - t, y, t, t, k % 2 === 1); }
  // the floor inside, in big square tiles
  c.fillStyle = 'rgba(20,14,28,0.98)'; c.fillRect(t, t, w - 2 * t, h - 2 * t);
  const s = 48;
  c.fillStyle = 'rgba(40,30,52,0.9)';
  for (let y = t + 2; y < h - t - 2; y += s) for (let x = t + 2; x < w - t - 2; x += s) c.fillRect(x, y, Math.min(s - 4, w - t - 2 - x), Math.min(s - 4, h - t - 2 - y));
  c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(t, t, w - 2 * t, 4); c.fillRect(t, t, 4, h - 2 * t);
};

/** The emblem: a wooden crate being pushed onto its red target, with motion streaks behind it. */
export function crateEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  // a soft glow is the only round thing: hard pixels everywhere else
  const halo = c.createRadialGradient(size / 2, size / 2, 4 * u, size / 2, size / 2, 50 * u);
  halo.addColorStop(0, 'rgba(255,210,63,0.35)'); halo.addColorStop(1, 'rgba(255,210,63,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  // the floor line
  c.fillStyle = INK; c.fillRect(6 * u, 78 * u, 88 * u, 6 * u);
  c.fillStyle = rgba(0x4a3a5a); c.fillRect(8 * u, 79 * u, 84 * u, 3 * u);
  // the target ahead of the crate
  target(c, 79 * u, 72 * u, 20 * u);
  // motion streaks
  c.fillStyle = rgba(0xffffff, 0.75);
  for (const [y, l] of [[38, 14], [50, 20], [62, 12]]) c.fillRect((26 - l) * u, y * u, l * u, 3 * u);
  // the crate itself, a square of planks in its frame
  crate(c, 28 * u, 26 * u, 46 * u, 52 * u, WOOD, 8 * u);
  // its diagonal brace, as on the Kenney crate
  c.fillStyle = rgba(shadeColor(WOOD, 0.3));
  for (let k = 0; k < 9; k++) c.fillRect((36 + k * 3.4) * u, (65 - k * 3.6) * u, 5 * u, 5 * u);
}

/** Round the screen: a course of red bricks, with a crate in each corner. */
const BRICK_BORDER: BorderStyle = {
  thick: 20,
  inset: 8,
  edge(c, len, thick) { bricks(c, 0, 0, len, thick, false); },
  corner: {
    size: 46,
    inset: 4,
    draw(c, size) { crate(c, 0, 0, size, size, WOOD, 7); },
  },
};

/**
 * The HUD chips: crate frames in the pixel look, square cornered, a hard ink edge, the wooden frame
 * with its light top and dark bottom edge and a nail in each corner, round a patch of dark
 * warehouse floor that the readout sits on (the nails sit in the end caps; the flat run between
 * them stretches cleanly). The square one is the pause button.
 */
const HUD_SKIN: HudSkin = {
  pad: 6,
  text: '#ffffff',
  caption: '#ffb35a',
  chip(c, w, h, pad) {
    c.translate(pad, pad);
    w = Math.round(w); h = Math.round(h);
    c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(4, 4, w, h);
    c.fillStyle = INK; c.fillRect(0, 0, w, h);
    c.fillStyle = rgba(shadeColor(WOOD, 0.22)); c.fillRect(3, 3, w - 6, h - 6);
    c.fillStyle = rgba(shadeColor(WOOD, 0.5)); c.fillRect(3, 3, w - 6, 2);
    c.fillStyle = rgba(shadeColor(WOOD, -0.35)); c.fillRect(3, h - 5, w - 6, 2);
    c.fillStyle = rgba(shadeColor(WOOD, -0.55)); c.fillRect(8, 8, w - 16, h - 16);
    c.fillStyle = rgba(FLOOR); c.fillRect(9, 9, w - 18, h - 18);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(9, 9, w - 18, 2);
    c.fillStyle = rgba(shadeColor(WOOD, -0.6));
    for (const [x, y] of [[4, 4], [w - 6, 4], [4, h - 6], [w - 6, h - 6]]) c.fillRect(x, y, 2, 2);
  },
};

export const SOKOBAN_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: GREEN, secondary: WOOD, board: FLOOR, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#b8a6c8', accent: '#ffd23f',
    heading: '#ffb35a', body: '#f3ecff', icon: 0xffffff, shade: 0x08050c,
  },
  logo: {
    fill: ['#ffffff', '#ffe2a8', '#e89a4a'],
    outline: INK,
    outlineWidth: 0.16,
    rim: '#c8452f',
    depth: '#3a1c10',
    bevel: false,
    shadow: 'rgba(200,69,47,0.45)',
    size: 84,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: crateEmblem, size: 190, overlap: 0.2 },
  },
  skin: cratePainter,
  frame: { border: BRICK_BORDER, notes: floorCard, vignette: 0.55, dim: 0.35 },
  overlays: { lose: '#ffb35a', win: '#5dff7a' },
  hud: HUD_SKIN,
  // the saved run's CONTINUE / NEW RUN card (resume.ts), painted under the intro
  cards: [CARD],
  prebake: prebakeResume,
};
