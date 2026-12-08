// City Defender's menu theme (src/core/menu-theme.ts): a missile-defence command console, in the
// game's own retro look (Press Start 2P, with the house's full-height Turkish İ, Ö and Ü in front
// of it) and colours: the interceptors' cyan trails, the warheads' red, the blasts' flickering
// white, yellow and orange, the cities' blue towers with lit yellow windows, all on the indigo
// night sky. The buttons are console keys with the city's skyline along their foot, its windows
// lit (PLAY the alert red of the launch key, the rest indigo); hover and the chosen switch segment
// wear a yellow or cyan rim. A console rail with a scale of ticks and red warning lamps runs round
// the screen with a radar scope in each corner, the how-to glows on a radar screen with its range
// rings, and a pixel skyline under a flickering blast, two warhead trails coming in and the
// interceptor's cyan trail going up, stands behind the logo. Hard edges, no blur: every piece is
// painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

const ALERT = 0xd2262c, INDIGO = 0x2d2a78, NIGHT = 0x0d0a24, YELLOW = 0xffd23f, CYAN = 0x3ee6ff, WINDOW = 0xffe27a;
const TOWER = [0x3e6fd8, 0x5d8af0, 0x4a5fc1, 0x6aa2ff, 0x3e6fd8];
const INK = '#05040f';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/** A plate with one pixel step of `u` px on each corner. */
function notch(x: number, y: number, w: number, h: number, u: number): Path2D {
  const p = new Path2D();
  p.moveTo(x + u, y); p.lineTo(x + w - u, y); p.lineTo(x + w - u, y + u); p.lineTo(x + w, y + u);
  p.lineTo(x + w, y + h - u); p.lineTo(x + w - u, y + h - u); p.lineTo(x + w - u, y + h);
  p.lineTo(x + u, y + h); p.lineTo(x + u, y + h - u); p.lineTo(x, y + h - u); p.lineTo(x, y + u); p.lineTo(x + u, y + u);
  p.closePath();
  return p;
}

function scanlines(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, gap: number, a: number): void {
  c.fillStyle = `rgba(0,0,0,${a})`;
  for (let yy = y + gap - 1; yy < y + h; yy += gap) c.fillRect(x, yy, w, 1);
}

/**
 * The game's city, the same five towers with lit windows, `p` px per texel, its foot at (x, y).
 * `tint` draws it in one colour (a silhouette), `lit` the window colour.
 */
function skyline(c: CanvasRenderingContext2D, x: number, y: number, p: number, tint?: string, lit = rgba(WINDOW)): void {
  const blds = [[0, 22, 26], [10, 14, 40], [22, 12, 30], [32, 16, 46], [46, 18, 34]];
  blds.forEach(([bx, w, h], i) => {
    c.fillStyle = tint ?? rgba(TOWER[i]);
    c.fillRect(Math.round(x + bx * p), Math.round(y - h * p), Math.ceil(w * p), Math.ceil(h * p));
    c.fillStyle = lit;
    for (let wy = 48 - h + 4; wy < 44; wy += 7) for (let wx = bx + 3; wx < bx + w - 3; wx += 5) {
      if ((wx * 7 + wy * 3 + i) % 4) c.fillRect(Math.round(x + wx * p), Math.round(y - (48 - wy) * p), Math.max(1, Math.round(2 * p)), Math.max(1, Math.round(3 * p)));
    }
  });
}

/** A pixel disc (a blast), `r` px across in `p` px steps. */
function disc(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, p: number, color: string): void {
  c.fillStyle = color;
  for (let y = -r; y <= r; y += p) {
    const half = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)) / p) * p;
    c.fillRect(Math.round(cx - half), Math.round(cy + y), half * 2, p);
  }
}

/** A trail of square pixels from (x0, y0) to (x1, y1). */
function trail(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, p: number, color: string, core?: string): void {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (p * 0.8));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
    c.fillStyle = INK; c.fillRect(Math.round(x - p), Math.round(y - p), p * 2, p * 2);
  }
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
    c.fillStyle = color; c.fillRect(Math.round(x - p / 2), Math.round(y - p / 2), p, p);
    if (core) { c.fillStyle = core; c.fillRect(Math.round(x - p / 4), Math.round(y - p / 4), Math.max(1, p / 2), Math.max(1, p / 2)); }
  }
}

// ------------------------------------------------------------------ the skin

/**
 * The console key: a flat face in the piece's colour inside stepped corners and an ink outline, a
 * hard lit top edge and, along its foot, the city's skyline in a darker shade of the face with its
 * windows lit; a press swaps the edges and sinks the face. Hover wears a yellow rim, the chosen
 * switch segment a cyan one, a disabled key is slate. The track is a dark slot with a cyan scale;
 * the board a dark console panel.
 */
const consolePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const u = Math.max(4, Math.min(10, Math.round(h / 10)));
  if (kind === 'track' || kind === 'board') {
    c.fillStyle = INK; c.fill(notch(-3, -3, w + 6, h + 6, u + 2));
    const face = notch(0, 0, w, h, u);
    c.fillStyle = rgba(kind === 'track' ? 0x07061a : NIGHT); c.fill(face);
    c.save(); c.clip(face);
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(0, 0, w, 5);
    c.fillStyle = rgba(CYAN, 0.55);
    for (let x = u * 2; x < w - u * 2; x += 10) c.fillRect(x, h - 6, 2, x % 50 < 10 ? 4 : 2);
    scanlines(c, 0, 0, w, h, 4, 0.25);
    c.restore();
    return;
  }
  const col = off ? 0x3a3a55 : o.color;
  const dy = down ? 3 : 0;
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(notch(4, 7, w, h, u));
  c.fillStyle = INK; c.fill(notch(-3, -3 + dy, w + 6, h + 6, u + 2));
  const face = notch(0, dy, w, h, u);
  c.fillStyle = rgba(col); c.fill(face);
  c.save(); c.clip(face);
  const b = Math.max(4, Math.round(h * 0.07));
  const light = rgba(shadeColor(col, 0.45)), dark = rgba(shadeColor(col, -0.55));
  c.fillStyle = down ? dark : light; c.fillRect(0, dy, w, b);
  // the skyline along the foot: dark towers with a few lit windows
  if (kind !== 'round' && h >= 40) {
    const p = Math.max(0.5, (h * 0.36) / 46), span = 64 * p;
    const silhouette = rgba(shadeColor(col, -0.3));
    const lit = off ? 'rgba(255,255,255,0.15)' : rgba(WINDOW, 0.75);
    for (let x = -((o.seed % 5) * 9); x < w; x += span + 6 * p) skyline(c, x, dy + h - b, p, silhouette, lit);
  }
  c.fillStyle = down ? light : dark; c.fillRect(0, dy + h - b, w, b);
  scanlines(c, 0, dy, w, h, 4, 0.1);
  c.restore();
  if (over || on) {
    c.lineWidth = 5; c.strokeStyle = rgba(over ? P.trim : CYAN); c.stroke(notch(-1.5, -1.5 + dy, w + 3, h + 3, u + 1));
  }
};

/** The how-to card and the pause and result screens' card: a radar screen with its range rings. */
const radarCard: NotesPainter = (c, w, h) => {
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(notch(6, 10, w, h, 14));
  c.fillStyle = INK; c.fill(notch(0, 0, w, h, 14));
  c.fillStyle = rgba(INDIGO); c.fill(notch(4, 4, w - 8, h - 8, 12));
  c.fillStyle = rgba(shadeColor(INDIGO, 0.4)); c.fillRect(20, 6, w - 40, 3);
  const screen = notch(12, 12, w - 24, h - 24, 8);
  c.fillStyle = 'rgba(4,8,20,0.97)'; c.fill(screen);
  c.save(); c.clip(screen);
  // range rings from the middle of the foot, as the bases see the sky, and the bearing lines
  const ox = w / 2, oy = h - 12;
  c.strokeStyle = rgba(CYAN, 0.1); c.lineWidth = 2;
  for (let r = 60; r < Math.max(w, h) * 1.2; r += 60) { c.beginPath(); c.arc(ox, oy, r, Math.PI, Math.PI * 2); c.stroke(); }
  for (const a of [0.2, 0.35, 0.5, 0.65, 0.8]) { c.beginPath(); c.moveTo(ox, oy); c.lineTo(ox - Math.cos(a * Math.PI) * w * 2, oy - Math.sin(a * Math.PI) * w * 2); c.stroke(); }
  const glow = c.createRadialGradient(ox, oy, 10, ox, oy, Math.max(w, h));
  glow.addColorStop(0, rgba(CYAN, 0.1)); glow.addColorStop(1, rgba(CYAN, 0));
  c.fillStyle = glow; c.fillRect(12, 12, w - 24, h - 24);
  scanlines(c, 12, 12, w - 24, h - 24, 3, 0.35);
  c.restore();
  c.lineWidth = 2; c.strokeStyle = rgba(CYAN, 0.65); c.stroke(notch(16, 16, w - 32, h - 32, 6));
  // a warning lamp in each top corner
  for (const x of [30, w - 42]) { c.fillStyle = INK; c.fillRect(x - 2, 24, 16, 12); c.fillStyle = rgba(0xff4a3a); c.fillRect(x, 26, 12, 8); c.fillStyle = '#ffd0c8'; c.fillRect(x + 2, 27, 4, 2); }
};

/** The emblem: the pixel skyline under a flickering blast, two warheads coming in, the interceptor going up. */
export function cityEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  const halo = c.createRadialGradient(size * 0.55, size * 0.34, 6 * u, size * 0.55, size * 0.34, 96 * u);
  halo.addColorStop(0, 'rgba(255,190,70,0.45)'); halo.addColorStop(1, 'rgba(255,190,70,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  const p = Math.max(2, Math.round(4 * u));
  const bx = size * 0.58, by = size * 0.34;
  // the warheads' red trails, one caught in the blast, one still coming down to the left
  trail(c, size * 0.98, 0, bx + 10 * u, by - 8 * u, p, '#ec3013', '#ffd23f');
  trail(c, size * 0.1, 2 * u, size * 0.3, size * 0.5, p, '#ec3013', '#ffd23f');
  c.fillStyle = '#ffffff'; c.fillRect(Math.round(size * 0.3 - p), Math.round(size * 0.5 - p), p * 2, p * 2);
  // the interceptor's cyan trail up from the middle base to the blast
  trail(c, size * 0.5, size * 0.86, bx, by, p, '#3ee6ff', '#ffffff');
  // the blast: rings of the game's flicker colours
  disc(c, bx, by, 44 * u, p, INK);
  disc(c, bx, by, 40 * u, p, '#ec3013');
  disc(c, bx, by, 32 * u, p, '#ff7b00');
  disc(c, bx, by, 23 * u, p, '#ffd23f');
  disc(c, bx, by, 13 * u, p, '#ffffff');
  // the ground and two cities either side of a base
  const gy = size * 0.95, sp = 1.25 * u;
  c.fillStyle = INK; c.fillRect(0, gy - 2 * u, size, size - gy + 2 * u);
  c.fillStyle = '#8a6238'; c.fillRect(0, gy, size, 4 * u);
  c.fillStyle = INK; c.beginPath(); c.moveTo(size * 0.5 - 30 * u, gy); c.lineTo(size * 0.5, gy - 30 * u); c.lineTo(size * 0.5 + 30 * u, gy); c.fill();
  c.fillStyle = '#8a6238'; c.beginPath(); c.moveTo(size * 0.5 - 24 * u, gy); c.lineTo(size * 0.5, gy - 24 * u); c.lineTo(size * 0.5 + 24 * u, gy); c.fill();
  c.fillStyle = INK; c.fillRect(size * 0.5 - 8 * u, gy - 40 * u, 16 * u, 16 * u);
  c.fillStyle = '#c8cfe0'; c.fillRect(size * 0.5 - 6 * u, gy - 38 * u, 12 * u, 12 * u);
  for (const x of [size * 0.06, size * 0.6]) {
    c.fillStyle = INK; c.fillRect(x - 2 * u, gy - 48 * sp - 2 * u, 64 * sp + 4 * u, 48 * sp + 2 * u);
    skyline(c, x, gy, sp);
  }
}

/** Round the screen: a console rail with a scale of ticks and red warning lamps. */
const RAIL: BorderStyle = {
  thick: 20,
  inset: 6,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 0, len, thick);
    c.fillStyle = rgba(0x1c1a52); c.fillRect(0, 2, len, thick - 4);
    c.fillStyle = rgba(0x3a37a0); c.fillRect(0, 2, len, 2);
    c.fillStyle = rgba(CYAN, 0.7);
    for (let x = 0; x < len; x += 12) c.fillRect(x, thick - 6, 2, x % 60 === 0 ? 4 : 2);
    for (let x = 80; x < len - 80; x += 160) {
      c.fillStyle = INK; c.fillRect(x - 1, 4, 14, 10);
      c.fillStyle = rgba(0xff4a3a); c.fillRect(x, 5, 12, 8);
      c.fillStyle = '#ffd0c8'; c.fillRect(x + 2, 6, 4, 2);
      c.fillStyle = INK; c.fillRect(x + 21, 4, 14, 10);
      c.fillStyle = rgba(YELLOW); c.fillRect(x + 22, 5, 12, 8);
    }
  },
  corner: {
    size: 52,
    inset: 1,
    draw(c, size) {
      c.fillStyle = INK; c.fill(notch(0, 0, size, size, 8));
      c.fillStyle = rgba(INDIGO); c.fill(notch(3, 3, size - 6, size - 6, 6));
      const r = size / 2 - 9, o = size / 2;
      c.fillStyle = INK; c.beginPath(); c.arc(o, o, r + 2, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#061226'; c.beginPath(); c.arc(o, o, r, 0, Math.PI * 2); c.fill();
      c.strokeStyle = rgba(CYAN, 0.35); c.lineWidth = 1.5;
      c.beginPath(); c.arc(o, o, r * 0.55, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(o - r, o); c.lineTo(o + r, o); c.moveTo(o, o - r); c.lineTo(o, o + r); c.stroke();
      c.fillStyle = rgba(CYAN, 0.35); c.beginPath(); c.moveTo(o, o); c.arc(o, o, r, -Math.PI / 2, -Math.PI / 8); c.closePath(); c.fill();
      c.strokeStyle = rgba(CYAN); c.lineWidth = 2; c.beginPath(); c.moveTo(o, o); c.lineTo(o + Math.cos(-Math.PI / 8) * r, o + Math.sin(-Math.PI / 8) * r); c.stroke();
      c.fillStyle = '#ff4a3a'; c.fillRect(o + r * 0.25, o - r * 0.6, 4, 4);
    },
  },
};

export const DEFENDER_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: ALERT, secondary: INDIGO, board: NIGHT, trim: YELLOW,
    label: '#ffffff', labelStroke: INK, muted: '#8f8cc8', accent: '#ffd23f',
    heading: '#3ee6ff', body: '#eef0ff', icon: 0xffffff, shade: 0x05040f,
  },
  logo: {
    fill: ['#ffffff', '#c8f8ff', '#3ee6ff', '#1d7fd8'],
    outline: INK,
    outlineWidth: 0.16,
    rim: '#ec3013',
    depth: '#0c1a52',
    bevel: false,
    shadow: 'rgba(62,230,255,0.45)',
    size: 96,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: cityEmblem, size: 220, overlap: 0.12 },
  },
  skin: consolePainter,
  frame: { border: RAIL, notes: radarCard, vignette: 0.5, dim: 0.2 },
  overlays: { lose: '#ff6a55', win: '#5dff7a', titles: ['fallen'] },
  // the HUD chips as little console read-outs: stepped corners, an indigo bezel, a cyan scale
  hud: {
    pad: 8,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      const u = Math.max(3, Math.round(h / 10));
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill(notch(2, 4, w, h, u));
      c.fillStyle = INK; c.fill(notch(-2, -2, w + 4, h + 4, u + 1));
      c.fillStyle = rgba(INDIGO); c.fill(notch(0, 0, w, h, u));
      c.fillStyle = 'rgba(5,6,22,0.94)'; c.fill(notch(3, 3, w - 6, h - 6, u - 1));
      c.fillStyle = rgba(CYAN, 0.75); c.fillRect(u + 2, h - 5, w - 2 * u - 4, 2);
    },
    text: '#ffffff', caption: '#3ee6ff',
  },
};
