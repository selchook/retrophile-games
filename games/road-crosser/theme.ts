// Road Crosser's menu theme (src/core/menu-theme.ts): a roadside arcade cabinet in the game's retro
// look (Press Start 2P, with the house's full-height Turkish İ, Ö and Ü in front of it) and the
// field's own colours: the frog green, the grass and hedge greens, the asphalt with its yellow edge
// lines and white dashes, the river blue. The buttons are pixel road signs with stepped corners, a
// hard bevel, a white inner border, bolts and little hop-forward arrows (PLAY the highway-sign green,
// the rest asphalt with a yellow border); the switches sit in a strip of road with its dashed centre
// line, a zebra crossing frames the screen with a traffic light in each corner, the how-to is
// painted on a slab of asphalt between two yellow lines, the HUD chips are little asphalt plates,
// and a pixel frog on the median between the river and the road stands behind the logo. Hard
// edges, no blur: every piece is painted once on a canvas under the Ayvago intro; nothing here runs
// in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

export const SIGN = 0x2e9e47, ASPHALT = 0x3b3b44, TAR = 0x24242b, LINE = 0xffd23f, RIVER = 0x2a7fd4;
export const GRASS = 0x4caf50, HEDGE = 0x1f6b2a, FROG = 0x5dc94a, RED = 0xec3013;
export const INK = '#0d1410';

export const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

// ------------------------------------------------------------------ pixel art

/** A rectangle with stepped pixel corners of `k` px. */
export function chamfer(x: number, y: number, w: number, h: number, k: number): Path2D {
  const p = new Path2D(), s = k / 2;
  p.moveTo(x + k, y); p.lineTo(x + w - k, y); p.lineTo(x + w - k, y + s); p.lineTo(x + w - s, y + s); p.lineTo(x + w - s, y + k); p.lineTo(x + w, y + k);
  p.lineTo(x + w, y + h - k); p.lineTo(x + w - s, y + h - k); p.lineTo(x + w - s, y + h - s); p.lineTo(x + w - k, y + h - s); p.lineTo(x + w - k, y + h);
  p.lineTo(x + k, y + h); p.lineTo(x + k, y + h - s); p.lineTo(x + s, y + h - s); p.lineTo(x + s, y + h - k); p.lineTo(x, y + h - k);
  p.lineTo(x, y + k); p.lineTo(x + s, y + k); p.lineTo(x + s, y + s); p.lineTo(x + k, y + s); p.closePath();
  return p;
}

/** Draws rows of pixel cells: each character a colour from `pal` ('.' is empty). */
export function sprite(c: CanvasRenderingContext2D, rows: string[], x: number, y: number, p: number, pal: Record<string, string>): void {
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    const col = pal[ch];
    if (!col) return;
    c.fillStyle = col;
    c.fillRect(Math.round(x + i * p), Math.round(y + j * p), Math.ceil(p), Math.ceil(p));
  }));
}

/** The frog, front on, as the game's round frog (16 x 12 cells). */
const FROG_ROWS = [
  '.kkkk......kkkk.',
  'kwwwwk....kwwwwk',
  'kwwbbkkkkkkbbwwk',
  'kwwbbggggggbbwwk',
  'kgwwggggggggwwgk',
  'kggggggggggggggk',
  'kgppggggggggppgk',
  'kggkggggggggkggk',
  'kgggkkkkkkkkgggk',
  '.kggggggggggggk.',
  '..kddkkkkkkddk..',
  '...kk......kk...',
];
const FROG_PAL = { k: INK, w: '#ffffff', b: '#10202e', g: rgba(FROG), p: '#ff8fa3', d: rgba(shadeColor(FROG, -0.35)) };

/** A red car seen from above, driving right (12 x 7 cells). */
const CAR_ROWS = [
  '.kkkkkkkkkk.',
  'kkrrrrrrrrkk',
  'krrbbrrrbbrk',
  'krrbbrrrbbry',
  'krrbbrrrbbrk',
  'kkrrrrrrrrkk',
  '.kkkkkkkkkk.',
];
const CAR_PAL = { k: INK, r: rgba(RED), b: '#9fd8ff', y: '#ffe680' };

/** A small pixel tree of the hedge (8 x 8 cells). */
export const TREE_ROWS = ['..kkkk..', '.kggggk.', 'kgglgggk', 'kggggglk', 'kglggggk', '.kggggk.', '..kkkk..', '...kk...'];
export const TREE_PAL = { k: INK, g: rgba(0x2f8f3a), l: rgba(0x6fd36a) };

/** Pixel speckle over a rectangle (seeded, so a size always looks the same). */
function grain(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, col: string, n: number): void {
  let s = (seed >>> 0) || 7;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  c.fillStyle = col;
  for (let i = 0; i < n; i++) c.fillRect(Math.round(x + r() * (w - 4)), Math.round(y + r() * (h - 4)), 2, 2);
}

/** A little up arrow in pixel steps (hop forward), `p` px a cell, centred at (x, y). */
function upArrow(c: CanvasRenderingContext2D, x: number, y: number, p: number, col: string): void {
  sprite(c, ['..k..', '.kkk.', 'kkkkk', '.kkk.', '.kkk.'], x - 2.5 * p, y - 2.5 * p, p, { k: col });
}

// ------------------------------------------------------------------ the skin

/**
 * The road sign: an ink outline round stepped corners, the face in the piece's colour with a hard
 * bevel (light top and left, dark bottom and right), a white (PLAY) or yellow inner border with
 * pixel corners, a bolt at each end and, on the wide keys, a hop-forward arrow beside the label. A
 * press inverts the bevel and sinks it; hover wears a yellow rim, the chosen switch segment a white
 * one; a disabled sign is slate. The track is a strip of road with its dashed centre line; the
 * board a slab of asphalt between yellow edge lines; a knob a round pixel sign.
 */
const signPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const k = Math.max(6, Math.min(12, Math.round(h * 0.14)));
  if (kind === 'track') {
    c.fillStyle = INK; c.fill(chamfer(-3, -3, w + 6, h + 6, k + 2));
    const face = chamfer(0, 0, w, h, k);
    c.fillStyle = rgba(ASPHALT); c.fill(face);
    c.save(); c.clip(face);
    grain(c, 0, 0, w, h, o.seed, 'rgba(255,255,255,0.08)', Math.round(w * h / 140));
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(0, 0, w, 5);
    c.fillStyle = rgba(LINE); c.fillRect(0, 5, w, 3); c.fillRect(0, h - 4, w, 3);
    c.fillStyle = 'rgba(255,255,255,0.35)';
    for (let x = 10; x < w; x += 36) c.fillRect(x, Math.round(h / 2) - 2, 18, 4);
    c.restore();
    return;
  }
  if (kind === 'board') { asphalt(c, w, h, o.seed); return; }
  const col = off ? 0x5a5f66 : kind === 'plate' && o.color === P.board ? TAR : o.color;
  const dy = down ? 3 : 0;
  if (kind === 'round') {
    // a round sign in pixel steps
    const r = Math.min(w, h) / 2, p = Math.max(2, Math.round(r / 10));
    const disc = (rad: number, fill: string, oy = 0): void => {
      c.fillStyle = fill;
      for (let y = -rad; y < rad; y += p) {
        const half = Math.floor(Math.sqrt(Math.max(0, rad * rad - (y + p / 2) * (y + p / 2))) / p) * p;
        c.fillRect(Math.round(w / 2 - half), Math.round(h / 2 + y + oy), half * 2, p);
      }
    };
    disc(r, 'rgba(0,0,0,0.55)', 4);
    disc(r, INK, dy);
    disc(r - p, rgba(shadeColor(col, down ? -0.3 : 0.3)), dy);
    disc(r - p * 2, rgba(col), dy + (down ? -1 : 1));
    if (on || over) { c.fillStyle = over ? rgba(LINE) : '#ffffff'; c.fillRect(w / 2 - r * 0.5, h / 2 + r - p * 2 + dy, r, p); }
    return;
  }
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.fill(chamfer(3, 7, w, h, k));
  if (on || over) { c.fillStyle = over ? rgba(LINE) : '#ffffff'; c.fill(chamfer(-6, -6 + dy, w + 12, h + 12, k + 4)); }
  c.fillStyle = INK; c.fill(chamfer(-3, -3 + dy, w + 6, h + 6, k + 2));
  const face = chamfer(0, dy, w, h, k);
  c.fillStyle = rgba(col); c.fill(face);
  c.save(); c.clip(face);
  if (col === TAR || col === ASPHALT) grain(c, 0, dy, w, h, o.seed, 'rgba(255,255,255,0.08)', Math.round(w * h / 160));
  const b = Math.max(3, Math.round(h * 0.06));
  const light = rgba(shadeColor(col, 0.35)), dark = rgba(shadeColor(col, -0.45));
  c.fillStyle = down ? dark : light; c.fillRect(0, dy, w, b); c.fillRect(0, dy, b, h);
  c.fillStyle = down ? light : dark; c.fillRect(0, dy + h - b, w, b); c.fillRect(w - b, dy, b, h);
  if (!off && kind !== 'plate' && h >= 44) {
    // the sign's inner border
    const i = b + Math.max(3, Math.round(h * 0.06)), t = Math.max(2, Math.round(h * 0.045));
    const border = col === P.primary ? '#ffffff' : rgba(LINE);
    c.fillStyle = border;
    const ik = Math.max(4, k - 3);
    c.fill(chamfer(i, dy + i, w - i * 2, h - i * 2, ik));
    c.fillStyle = rgba(col);
    c.fill(chamfer(i + t, dy + i + t, w - (i + t) * 2, h - (i + t) * 2, Math.max(2, ik - 2)));
    if (col === TAR || col === ASPHALT) grain(c, i + t, dy + i + t, w - (i + t) * 2, h - (i + t) * 2, o.seed + 3, 'rgba(255,255,255,0.07)', Math.round(w * h / 200));
    // bolts at both ends, and a hop-forward arrow beside the label on wide keys
    const p = Math.max(2, Math.round(h * 0.04));
    for (const x of [i + t + p * 2, w - i - t - p * 4]) {
      c.fillStyle = INK; c.fillRect(x - p, dy + h / 2 - p * 2, p * 4, p * 4);
      c.fillStyle = '#c9ced6'; c.fillRect(x, dy + h / 2 - p, p * 2, p * 2);
    }
    if (kind === 'button' && w >= 240) {
      const ap = Math.max(2, Math.round(h * 0.05));
      upArrow(c, i + t + p * 2 + ap * 6, dy + h / 2, ap, border);
      upArrow(c, w - i - t - p * 2 - ap * 7, dy + h / 2, ap, border);
    }
  }
  c.restore();
};

/** A slab of asphalt: an ink outline, grain, yellow edge lines along the top and bottom. */
export function asphalt(c: CanvasRenderingContext2D, w: number, h: number, seed = 11): void {
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.fill(chamfer(6, 10, w, h, 16));
  c.fillStyle = INK; c.fill(chamfer(0, 0, w, h, 16));
  const face = chamfer(4, 4, w - 8, h - 8, 14);
  c.fillStyle = rgba(ASPHALT); c.fill(face);
  c.save(); c.clip(face);
  grain(c, 4, 4, w - 8, h - 8, seed, 'rgba(255,255,255,0.07)', Math.round(w * h / 150));
  grain(c, 4, 4, w - 8, h - 8, seed + 5, 'rgba(0,0,0,0.25)', Math.round(w * h / 200));
  c.fillStyle = rgba(LINE); c.fillRect(4, 7, w - 8, 3); c.fillRect(4, h - 10, w - 8, 3);
  c.restore();
}

/** The how-to card and the pause and result screens' card: asphalt, a car and the frog in its corners. */
const roadCard: NotesPainter = (c, w, h) => {
  asphalt(c, w, h);
  sprite(c, CAR_ROWS, w - 60, 24, 4, CAR_PAL);
  sprite(c, FROG_ROWS, 16, h - 72, 3, FROG_PAL);
};

/** Round the screen: a zebra crossing, a pixel traffic light in each corner. */
export const ZEBRA: BorderStyle = {
  thick: 18,
  inset: 4,
  edge(c, len, thick) {
    c.fillStyle = rgba(TAR); c.fillRect(0, 0, len, thick);
    c.fillStyle = INK; c.fillRect(0, thick - 2, len, 2);
    for (let x = 4; x < len - 8; x += 24) {
      c.fillStyle = '#e9ecef'; c.fillRect(x, 3, 12, thick - 7);
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x, thick - 6, 12, 2);
    }
  },
  corner: {
    size: 56,
    inset: 2,
    draw(c, s) {
      const p = Math.max(2, Math.round(s / 28));
      const x = Math.round(s * 0.22), y = Math.round(s * 0.06), bw = p * 10, bh = p * 24;
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(x + p, y + p * 2, bw, bh);
      c.fillStyle = INK; c.fill(chamfer(x - p, y - p, bw + p * 2, bh + p * 2, p * 3));
      c.fillStyle = '#2c2f36'; c.fill(chamfer(x, y, bw, bh, p * 2));
      const lamps = ['#ff3b2f', '#ffd23f', '#5dff7a'];
      lamps.forEach((col, i) => {
        const cy = y + p * 2 + i * p * 7;
        c.fillStyle = '#111317'; c.fillRect(x + p * 2, cy, p * 6, p * 6);
        c.fillStyle = col; c.fillRect(x + p * 3, cy + p, p * 4, p * 4);
        c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(x + p * 3, cy + p, p, p);
      });
    },
  },
};

/** The emblem: the frog on the grass median between the river (a log afloat) and the road (a car). */
export function roadEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  const bx = Math.round(14 * u), by = Math.round(18 * u), bw = Math.round(172 * u), bh = Math.round(164 * u);
  c.fillStyle = INK; c.fill(chamfer(bx - 5 * u, by - 5 * u, bw + 10 * u, bh + 10 * u, 22 * u));
  const badge = chamfer(bx, by, bw, bh, 20 * u);
  c.save(); c.clip(badge);
  const band = (y0: number, y1: number, col: number): void => { c.fillStyle = rgba(col); c.fillRect(bx, by + bh * y0, bw, bh * (y1 - y0) + 1); };
  band(0, 0.2, HEDGE); band(0.2, 0.46, RIVER); band(0.46, 0.62, GRASS); band(0.62, 1, ASPHALT);
  const p = Math.max(2, Math.round(4 * u));
  // hedge trees, river ripples and a log, the road's lines and a car
  for (let i = 0; i < 5; i++) sprite(c, TREE_ROWS, bx + 4 * u + i * 36 * u, by + 2 * u, p * 0.9, TREE_PAL);
  c.fillStyle = 'rgba(160,210,255,0.8)';
  for (const [x, y] of [[0.1, 0.26], [0.62, 0.3], [0.86, 0.4]]) c.fillRect(bx + bw * x, by + bh * y, p * 4, p);
  c.fillStyle = INK; c.fillRect(bx + bw * 0.04, by + bh * 0.31, bw * 0.46, p * 6);
  c.fillStyle = '#8b5a2b'; c.fillRect(bx + bw * 0.04 + p, by + bh * 0.31 + p, bw * 0.46 - p * 2, p * 4);
  c.fillStyle = '#a8743d'; c.fillRect(bx + bw * 0.04 + p * 3, by + bh * 0.31 + p, bw * 0.3, p);
  c.fillStyle = '#d9b07a'; c.fillRect(bx + bw * 0.5 - p * 3, by + bh * 0.31 + p, p * 2, p * 4);
  c.fillStyle = rgba(shadeColor(GRASS, -0.2));
  for (let x = 6; x < bw; x += 26) c.fillRect(bx + x, by + bh * 0.5 + (x % 3) * p, p * 2, p * 2);
  c.fillStyle = rgba(LINE); c.fillRect(bx, by + bh * 0.62, bw, p);
  c.fillStyle = 'rgba(255,255,255,0.6)';
  for (let x = 4; x < bw; x += 30) c.fillRect(bx + x, by + bh * 0.82, p * 4, p);
  sprite(c, CAR_ROWS, bx + bw * 0.52, by + bh * 0.68, p * 1.1, CAR_PAL);
  c.restore();
  // the frog sits on the median, bigger than life, over the edge of the river
  const fp = Math.max(3, Math.round(6 * u));
  sprite(c, FROG_ROWS, size / 2 - 8 * fp - 18 * u, by + bh * 0.54 - 6 * fp, fp, FROG_PAL);
}

export const ROAD_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: SIGN, secondary: ASPHALT, board: TAR, trim: LINE,
    label: '#ffffff', labelStroke: INK, muted: '#9aa39c', accent: '#ffd23f',
    heading: '#ffd23f', body: '#f2f5ee', icon: 0xffffff, shade: 0x06100a,
  },
  logo: {
    fill: ['#f2ffc4', '#9be65a', '#2f9e3a'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#ffd23f',
    depth: '#0b3d17',
    bevel: false,
    shadow: 'rgba(0,0,0,0.6)',
    size: 92,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: roadEmblem, size: 220, overlap: 0.14 },
  },
  skin: signPainter,
  frame: { border: ZEBRA, notes: roadCard, vignette: 0.5, dim: 0.1 },
  // the HUD chips as little asphalt plates with a yellow edge line
  hud: {
    pad: 8,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(chamfer(2, 4, w, h, 8));
      c.fillStyle = INK; c.fill(chamfer(-2, -2, w + 4, h + 4, 9));
      c.fillStyle = rgba(ASPHALT); c.fill(chamfer(0, 0, w, h, 8));
      c.fillStyle = 'rgba(36,36,43,0.95)'; c.fill(chamfer(3, 3, w - 6, h - 6, 6));
      c.fillStyle = rgba(LINE, 0.9); c.fillRect(8, h - 6, w - 16, 2);
    },
    text: '#ffffff', caption: '#ffd23f',
  },
  overlays: { lose: '#ff5a3d', win: '#7dff6a' },
};
