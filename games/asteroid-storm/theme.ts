// Asteroid Storm's menu theme (src/core/menu-theme.ts): a vector-monitor arcade cabinet, in the
// game's own retro look (Press Start 2P, with the house's full-height Turkish İ, Ö and Ü in front
// of it) and colours: the ice-blue ship and its lasers, the grey rocks, the engine's orange flame
// and the UFO's amber on black glass. The buttons are long hexagonal plates with pointed ends and
// the vector monitor's double line inside the rim (PLAY the ship's blue, the rest graphite); hover
// and the chosen switch segment wear an amber or cyan rim. A drift of jagged pixel rocks runs round
// the screen on a thin cyan line with a cratered boulder in each corner, the how-to glows on black
// glass between amber corner brackets, and a rock cracking under the ship's laser stands behind
// the logo. Hard edges, no blur: every piece is painted once on a canvas under the Ayvago intro;
// nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

export const ICE = 0x2a8fe0, GRAPHITE = 0x2e3550, BLACK = 0x05070f, AMBER = 0xffb000, CYAN = 0x6fd8ff, FLAME = 0xff9a3d;
const ROCK = 0x8a8a96, ROCK_HI = 0xc4c4cc, ROCK_LO = 0x55555f;
export const INK = '#03040a';

export const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/** A long hexagon: a plate whose left and right ends come to a point (`k` px deep). */
export function hex(x: number, y: number, w: number, h: number, k: number): Path2D {
  const p = new Path2D();
  p.moveTo(x + k, y); p.lineTo(x + w - k, y); p.lineTo(x + w, y + h / 2); p.lineTo(x + w - k, y + h); p.lineTo(x + k, y + h); p.lineTo(x, y + h / 2); p.closePath();
  return p;
}

export function scanlines(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, gap: number, a: number): void {
  c.fillStyle = `rgba(0,0,0,${a})`;
  for (let yy = y + gap - 1; yy < y + h; yy += gap) c.fillRect(x, yy, w, 1);
}

/** A jagged rock of radius `r` at (x, y): ink rim, faceted grey with a lit top-left, a few craters. */
export function rock(c: CanvasRenderingContext2D, x: number, y: number, r: number, seed: number): void {
  const n = 9 + (seed % 3);
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + seed * 0.37;
    const k = 0.78 + (((seed * 7 + i * 13) % 9) / 9) * 0.26;
    pts.push([x + Math.cos(a) * r * k, y + Math.sin(a) * r * k]);
  }
  const path = new Path2D();
  pts.forEach(([px, py], i) => (i ? path.lineTo(px, py) : path.moveTo(px, py)));
  path.closePath();
  c.save();
  c.lineJoin = 'miter'; c.lineWidth = Math.max(2, r * 0.16); c.strokeStyle = INK; c.stroke(path);
  c.fillStyle = rgba(ROCK); c.fill(path);
  c.clip(path);
  c.fillStyle = rgba(ROCK_HI); c.beginPath(); c.moveTo(x - r, y - r); c.lineTo(x + r * 0.5, y - r); c.lineTo(x - r, y + r * 0.4); c.closePath(); c.fill();
  c.fillStyle = rgba(ROCK_LO); c.beginPath(); c.moveTo(x + r, y + r); c.lineTo(x - r * 0.3, y + r); c.lineTo(x + r, y - r * 0.2); c.closePath(); c.fill();
  c.fillStyle = rgba(ROCK_LO);
  for (const [dx, dy, s] of [[0.2, -0.1, 0.24], [-0.3, 0.3, 0.16], [0.35, 0.35, 0.12]]) c.fillRect(x + dx * r - s * r / 2, y + dy * r - s * r / 2, s * r, s * r);
  c.restore();
}

/** The ship, a blue pixel fighter pointing up, with `p` px cells (13 x 13), its top-left at (x, y). */
const SHIP = [
  '......k......',
  '.....kbk.....',
  '.....kbk.....',
  '....kbwbk....',
  '....kbcbk....',
  '.k.kbbcbbk.k.',
  'kbkkbbbbbkkbk',
  'kbbbbbbbbbbbk',
  'kbbbkbbbkbbbk',
  'kk.kkbbbkk.kk',
  '....kkokk....',
  '.....kok.....',
  '......o......',
];
const SHIP_PAL: Record<string, string> = { k: INK, b: '#2a8fe0', w: '#d8f0ff', c: '#6fd8ff', o: '#ff9a3d' };

function sprite(c: CanvasRenderingContext2D, rows: string[], x: number, y: number, p: number): void {
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = SHIP_PAL[ch];
    c.fillRect(x + i * p, y + j * p, p, p);
  }));
}

// ------------------------------------------------------------------ the skin

/**
 * The vector plate: a long hexagon in the piece's colour with an ink rim, a hard lit upper half and
 * the vector monitor's double line inside the rim; a press darkens and sinks it. Hover wears an
 * amber rim, the chosen switch segment a cyan one, a disabled plate is slate. The track is a black
 * slot with a cyan line; the board black glass.
 */
const vectorPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const k = Math.max(8, Math.min(26, Math.round(h * 0.3)));
  if (kind === 'track' || kind === 'board') {
    c.fillStyle = INK; c.fill(hex(-3, -3, w + 6, h + 6, k + 1));
    const face = hex(0, 0, w, h, k);
    c.fillStyle = rgba(BLACK); c.fill(face);
    c.save(); c.clip(face);
    scanlines(c, 0, 0, w, h, 4, 0.4);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = rgba(CYAN, 0.5); c.stroke(hex(5, 5, w - 10, h - 10, k - 2));
    return;
  }
  const col = off ? 0x3a3d5a : down ? shadeColor(o.color, -0.15) : o.color;
  const dy = down ? 3 : 0;
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(hex(3, 7, w, h, k));
  c.fillStyle = INK; c.fill(hex(-4, -3 + dy, w + 8, h + 6, k + 1));
  const face = hex(0, dy, w, h, k);
  c.fillStyle = rgba(col); c.fill(face);
  c.save(); c.clip(face);
  c.fillStyle = rgba(shadeColor(col, down ? -0.2 : 0.18)); c.fillRect(0, dy, w, h * 0.46);
  c.fillStyle = rgba(shadeColor(col, -0.45)); c.fillRect(0, dy + h - 6, w, 6);
  scanlines(c, 0, dy, w, h, 4, 0.1);
  c.restore();
  if (!off) {
    // the vector monitor's double line inside the rim
    c.lineWidth = 2; c.strokeStyle = rgba(shadeColor(col, 0.6), 0.9); c.stroke(hex(6, dy + 6, w - 12, h - 12, k - 3));
    c.lineWidth = 1; c.strokeStyle = rgba(shadeColor(col, 0.6), 0.45); c.stroke(hex(11, dy + 11, w - 22, h - 22, k - 5));
  }
  if (over || on) {
    c.lineWidth = 5; c.strokeStyle = rgba(over ? P.trim : CYAN); c.stroke(hex(-2, -1.5 + dy, w + 4, h + 3, k + 1));
  }
};

/** The how-to card and the pause and result screens' card: black vector glass between amber brackets. */
export const glassCard: NotesPainter = (c, w, h) => {
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(6, 10, w, h);
  c.fillStyle = INK; c.fillRect(0, 0, w, h);
  c.fillStyle = rgba(0x161b2e); c.fillRect(4, 4, w - 8, h - 8);
  c.fillStyle = 'rgba(4,6,14,0.97)'; c.fillRect(10, 10, w - 20, h - 20);
  const glow = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h) * 0.6);
  glow.addColorStop(0, rgba(CYAN, 0.06)); glow.addColorStop(1, rgba(CYAN, 0));
  c.fillStyle = glow; c.fillRect(10, 10, w - 20, h - 20);
  scanlines(c, 10, 10, w - 20, h - 20, 3, 0.35);
  c.lineWidth = 2; c.strokeStyle = rgba(CYAN, 0.65); c.strokeRect(15, 15, w - 30, h - 30);
  c.lineWidth = 1; c.strokeStyle = rgba(CYAN, 0.3); c.strokeRect(20, 20, w - 40, h - 40);
  // amber corner brackets
  c.fillStyle = rgba(AMBER);
  const L = 26, T = 4;
  for (const [x, y, sx, sy] of [[6, 6, 1, 1], [w - 6, 6, -1, 1], [6, h - 6, 1, -1], [w - 6, h - 6, -1, -1]]) {
    c.fillRect(sx > 0 ? x : x - L, sy > 0 ? y : y - T, L, T);
    c.fillRect(sx > 0 ? x : x - T, sy > 0 ? y : y - L, T, L);
  }
};

/** The emblem: a big rock cracking under the blue ship's laser, fragments flying. */
export function stormEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  const halo = c.createRadialGradient(size * 0.55, size * 0.36, 6 * u, size * 0.55, size * 0.4, 100 * u);
  halo.addColorStop(0, 'rgba(255,154,61,0.42)'); halo.addColorStop(1, 'rgba(255,154,61,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  const rx = size * 0.56, ry = size * 0.34, rr = 52 * u;
  rock(c, rx, ry, rr, 4);
  // the crack the shot opens
  c.strokeStyle = INK; c.lineWidth = 6 * u; c.lineJoin = 'miter';
  const crack = [[rx - 30 * u, ry + 26 * u], [rx - 10 * u, ry + 6 * u], [rx - 18 * u, ry - 8 * u], [rx + 6 * u, ry - 26 * u]];
  c.beginPath(); crack.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
  c.strokeStyle = '#ffd23f'; c.lineWidth = 2.5 * u;
  c.beginPath(); crack.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
  // fragments
  rock(c, rx + 62 * u, ry - 34 * u, 11 * u, 2);
  rock(c, rx - 60 * u, ry - 40 * u, 8 * u, 5);
  rock(c, rx + 58 * u, ry + 30 * u, 7 * u, 1);
  // the laser from the ship, and the ship
  const p = Math.round(5 * u), sx = size * 0.16, sy = size * 0.62;
  c.save();
  c.translate(sx + 6.5 * p, sy + 6.5 * p); c.rotate(0.62); c.translate(-6.5 * p, -6.5 * p);
  c.fillStyle = INK; c.fillRect(6 * p - 2 * u, -78 * u, p + 4 * u, 74 * u);
  c.fillStyle = '#6fd8ff'; c.fillRect(6 * p, -76 * u, p, 72 * u);
  c.fillStyle = '#ffffff'; c.fillRect(6 * p + p * 0.3, -76 * u, p * 0.4, 30 * u);
  sprite(c, SHIP, 0, 0, p);
  c.restore();
  c.fillStyle = '#ffd23f';
  for (const [dx, dy] of [[-36, 22], [-24, 34], [-44, 8], [-30, 40]]) c.fillRect(rx + dx * u, ry + dy * u, 4 * u, 4 * u);
}

/** Round the screen: a drift of jagged rocks along a thin cyan line. */
export const DRIFT: BorderStyle = {
  thick: 22,
  inset: 6,
  edge(c, len, thick) {
    c.fillStyle = 'rgba(3,4,10,0.9)'; c.fillRect(0, 2, len, thick - 4);
    c.fillStyle = rgba(CYAN, 0.7); c.fillRect(0, thick / 2 - 1, len, 2);
    for (let x = 40, k = 0; x < len - 30; x += 64 + (k % 3) * 18, k++) rock(c, x, thick / 2, k % 2 ? 6 : 8.5, k);
  },
  corner: {
    size: 50,
    inset: 2,
    draw(c, size) {
      rock(c, size / 2, size / 2, size * 0.44, 3);
      c.fillStyle = rgba(FLAME); c.fillRect(size * 0.62, size * 0.28, 4, 4);
    },
  },
};

export const STORM_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: ICE, secondary: GRAPHITE, board: BLACK, trim: AMBER,
    label: '#ffffff', labelStroke: INK, muted: '#7f8aa8', accent: '#ffd23f',
    heading: '#6fd8ff', body: '#e6f4ff', icon: 0xffffff, shade: 0x020308,
  },
  logo: {
    fill: ['#ffffff', '#cdeaff', '#6fb8ff', '#2a6fd0'],
    outline: INK,
    outlineWidth: 0.16,
    rim: '#ff9a3d',
    depth: '#0a1e4a',
    bevel: false,
    shadow: 'rgba(62,168,255,0.5)',
    size: 92,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: stormEmblem, size: 210, overlap: 0.18 },
  },
  skin: vectorPainter,
  frame: { border: DRIFT, notes: glassCard, vignette: 0.5, dim: 0.15 },
  overlays: { lose: '#ff5a4a', win: '#5dff7a' },
  // the HUD chips as little vector read-outs: pointed ends, black glass, a cyan double line
  hud: {
    pad: 8,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      const k = Math.min(14, h * 0.32);
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill(hex(2, 4, w, h, k));
      c.fillStyle = INK; c.fill(hex(-3, -2, w + 6, h + 4, k + 1));
      c.fillStyle = 'rgba(6,9,20,0.94)'; c.fill(hex(0, 0, w, h, k));
      c.lineWidth = 2; c.strokeStyle = rgba(CYAN, 0.75); c.stroke(hex(3, 3, w - 6, h - 6, k - 1.5));
    },
    text: '#ffffff', caption: '#6fd8ff',
  },
};
