// Brick Breaker's menu theme (src/core/menu-theme.ts): a synthwave arcade cabinet, in the game's
// own retro look (Press Start 2P, with the house's full-height Turkish İ, Ö and Ü in front of it)
// and colours: the rainbow of the bricks, the neon violet frame and pink floor of the night arcade
// and the cyan glow of the paddle and ball. The buttons are the game's own bricks: a glossy tile in
// a lighter frame band with a hard bevel (PLAY a red brick, the rest violet), and a press cracks
// it; hover and the chosen switch segment wear a gold or cyan rim. A row of rainbow bricks runs
// round the screen with a riveted steel block in each corner, the how-to glows on dark glass in a
// neon tube over a synthwave grid, and a little wall with one brick bursting under the ball, the
// paddle below, stands behind the logo. Hard edges, no blur: every piece is painted once on a
// canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

const RED = 0xe0474c, VIOLET = 0x5b3cc4, NIGHT = 0x0c0822, PINK = 0xff4fa3, CYAN = 0x3ee6ff, GOLD = 0xffd23f, NEON = 0xa98bff;
const RAINBOW = [0xe0474c, 0xf08a24, 0xffd23f, 0x86c232, 0x2aa7e0, 0xff8fc8];
const INK = '#07040f';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/** A rectangle with its corners clipped by `k` px (a brick tile's little bevelled corners). */
function tile(x: number, y: number, w: number, h: number, k: number): Path2D {
  const p = new Path2D();
  p.moveTo(x + k, y); p.lineTo(x + w - k, y); p.lineTo(x + w, y + k); p.lineTo(x + w, y + h - k); p.lineTo(x + w - k, y + h); p.lineTo(x + k, y + h); p.lineTo(x, y + h - k); p.lineTo(x, y + k); p.closePath();
  return p;
}

/** A brick like the game's: an ink outline, a lighter frame band, a gloss line and a dark lower lip. */
function brick(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: number, frame = true): void {
  const k = Math.max(2, Math.round(h * 0.18)), b = Math.max(2, Math.round(h * 0.16));
  c.fillStyle = INK; c.fill(tile(x - 2, y - 2, w + 4, h + 4, k + 1));
  c.fillStyle = rgba(frame ? shadeColor(col, 0.35) : col); c.fill(tile(x, y, w, h, k));
  c.fillStyle = rgba(col); c.fill(tile(x + b, y + b, w - 2 * b, h - 2 * b, Math.max(1, k - 1)));
  c.fillStyle = rgba(shadeColor(col, -0.4)); c.fillRect(x + k, y + h - b, w - 2 * k, b);
  c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(x + b + 2, y + b + 1, (w - 2 * b) * 0.45, Math.max(1, h * 0.1));
}

function scanlines(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, gap: number, a: number): void {
  c.fillStyle = `rgba(0,0,0,${a})`;
  for (let yy = y + gap - 1; yy < y + h; yy += gap) c.fillRect(x, yy, w, 1);
}

// ------------------------------------------------------------------ the skin

/**
 * The brick button: the game's tile in the piece's colour (a lighter frame band, a hard bevel, a
 * gloss line and an ink outline); a press sinks it and draws a crack across it. Hover wears a gold
 * rim, the chosen switch segment a cyan one, a disabled brick is slate. The track is a dark slot
 * in a violet neon line; the board dark glass.
 */
const brickPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const k = Math.max(5, Math.min(12, Math.round(h * 0.14)));
  if (kind === 'track' || kind === 'board') {
    c.fillStyle = INK; c.fill(tile(-3, -3, w + 6, h + 6, k + 1));
    c.fillStyle = rgba(NIGHT); c.fill(tile(0, 0, w, h, k));
    c.lineWidth = 2; c.strokeStyle = rgba(NEON, 0.7); c.stroke(tile(3, 3, w - 6, h - 6, k - 1));
    c.save(); c.clip(tile(0, 0, w, h, k)); scanlines(c, 0, 0, w, h, 4, 0.3); c.restore();
    return;
  }
  const col = off ? 0x3a3d5a : o.color;
  const dy = down ? 3 : 0;
  const b = Math.max(6, Math.round(h * 0.12));
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(tile(5, 8, w, h, k));
  c.fillStyle = INK; c.fill(tile(-3, -3 + dy, w + 6, h + 6, k + 1));
  // the frame band (lighter), then the face inside it
  c.fillStyle = rgba(shadeColor(col, 0.32)); c.fill(tile(0, dy, w, h, k));
  const face = tile(b, dy + b, w - 2 * b, h - 2 * b, Math.max(2, k - 3));
  c.fillStyle = rgba(col); c.fill(face);
  c.save(); c.clip(face);
  c.fillStyle = rgba(shadeColor(col, -0.38)); c.fillRect(0, dy + h - 2 * b - 4, w, b + 4);
  if (!off) { c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(b + 8, dy + b + 5, (w - 2 * b) * 0.42, 4); }
  scanlines(c, 0, dy, w, h, 4, 0.08);
  c.restore();
  // the frame band's own bevel: lit top, dark bottom
  c.fillStyle = rgba(shadeColor(col, 0.55)); c.fillRect(k, dy, w - 2 * k, 3);
  c.fillStyle = rgba(shadeColor(col, -0.5)); c.fillRect(k, dy + h - 3, w - 2 * k, 3);
  if (down && !off) {
    // a press cracks the brick
    c.lineJoin = 'miter'; c.lineCap = 'square';
    const cx = w * 0.72;
    const crack = [[cx, dy + b], [cx + 8, dy + h * 0.38], [cx - 4, dy + h * 0.55], [cx + 10, dy + h - b]];
    for (const [lw, s] of [[5, 'rgba(0,0,0,0.5)'], [2, 'rgba(255,255,255,0.55)']] as const) {
      c.lineWidth = lw; c.strokeStyle = s;
      c.beginPath(); crack.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
    }
  }
  if (over || on) {
    c.lineWidth = 5; c.strokeStyle = rgba(over ? P.trim : CYAN); c.stroke(tile(-1.5, -1.5 + dy, w + 3, h + 3, k + 1));
  }
};

/** The how-to card and the pause and result screens' card: dark glass in a neon tube over a synthwave grid. */
const neonCard: NotesPainter = (c, w, h) => {
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(tile(6, 10, w, h, 16));
  c.fillStyle = INK; c.fill(tile(0, 0, w, h, 16));
  c.fillStyle = 'rgba(14,9,36,0.97)'; c.fill(tile(4, 4, w - 8, h - 8, 14));
  c.save(); c.clip(tile(4, 4, w - 8, h - 8, 14));
  // the synthwave floor along the bottom third
  const hy = h * 0.68;
  const fg = c.createLinearGradient(0, hy, 0, h);
  fg.addColorStop(0, 'rgba(255,79,163,0.0)'); fg.addColorStop(1, 'rgba(139,92,255,0.16)');
  c.fillStyle = fg; c.fillRect(0, hy, w, h - hy);
  c.fillStyle = rgba(PINK, 0.16);
  for (let i = 0; i < 7; i++) { const t = i / 7, y = hy + (h - hy) * t * t; c.fillRect(0, Math.round(y), w, 1); }
  c.fillStyle = rgba(NEON, 0.12);
  for (let i = -10; i <= 10; i++) { c.beginPath(); c.moveTo(w / 2 + i * 26, hy); c.lineTo(w / 2 + i * 26 + 1, hy); c.lineTo(w / 2 + i * 120 + 1, h); c.lineTo(w / 2 + i * 120, h); c.closePath(); c.fill(); }
  scanlines(c, 0, 0, w, h, 3, 0.3);
  c.restore();
  // the neon tube: violet, a bright core and a thin cyan inner line, pink lamps at the top corners
  c.lineWidth = 5; c.strokeStyle = rgba(NEON); c.stroke(tile(8, 8, w - 16, h - 16, 12));
  c.lineWidth = 2; c.strokeStyle = '#e6dcff'; c.stroke(tile(8, 8, w - 16, h - 16, 12));
  c.lineWidth = 1.5; c.strokeStyle = rgba(CYAN, 0.45); c.stroke(tile(15, 15, w - 30, h - 30, 9));
  for (const x of [8, w - 8]) {
    c.fillStyle = INK; c.fillRect(x - 7, 1, 14, 14);
    c.fillStyle = rgba(PINK); c.fillRect(x - 5, 3, 10, 10);
    c.fillStyle = '#ffd0e8'; c.fillRect(x - 3, 5, 3, 3);
  }
};

/** The emblem: a little wall of bricks, one bursting under the ball, the paddle below. */
export function breakerEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  const halo = c.createRadialGradient(size / 2, size * 0.42, 6 * u, size / 2, size * 0.42, 100 * u);
  halo.addColorStop(0, 'rgba(62,230,255,0.38)'); halo.addColorStop(1, 'rgba(62,230,255,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  const bw = 34 * u, bh = 16 * u, gx = 4 * u, gy = 4 * u;
  const x0 = (size - (5 * bw + 4 * gx)) / 2, y0 = 14 * u;
  for (let r = 0; r < 3; r++) for (let col = 0; col < 5; col++) {
    if (r === 2 && col === 2) continue;   // the brick that bursts
    brick(c, x0 + col * (bw + gx), y0 + r * (bh + gy), bw, bh, RAINBOW[(r * 2 + col) % 6], r === 0);
  }
  // the bursting brick's shards and sparks
  const bx = x0 + 2 * (bw + gx), by = y0 + 2 * (bh + gy);
  brick(c, bx - 10 * u, by + 6 * u, bw * 0.45, bh * 0.8, RAINBOW[0], false);
  brick(c, bx + bw * 0.62, by + 10 * u, bw * 0.42, bh * 0.75, RAINBOW[0], false);
  c.fillStyle = '#ffd23f';
  for (const [dx, dy] of [[-6 * u, -2 * u], [bw + 4 * u, 0], [bw / 2, -6 * u], [-2 * u, bh + 2 * u], [bw + 2 * u, bh + 4 * u]]) c.fillRect(bx + dx, by + dy, 4 * u, 4 * u);
  // the ball flying up with a trail of sparks
  const cx = size / 2 + 4 * u, cy = by + bh + 34 * u, r = 11 * u;
  c.fillStyle = rgba(CYAN, 0.6);
  for (let i = 1; i <= 4; i++) c.fillRect(cx + i * 7 * u - 2 * u, cy + i * 9 * u, (6 - i) * u, (6 - i) * u);
  c.fillStyle = INK; c.beginPath(); c.arc(cx, cy, r + 3 * u, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#b8bccb'; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffffff'; c.fillRect(cx - r * 0.55, cy - r * 0.55, r * 0.5, r * 0.5);
  c.fillStyle = '#7a7f92'; c.fillRect(cx + r * 0.1, cy + r * 0.3, r * 0.5, r * 0.4);
  // the paddle
  const pw = 92 * u, ph = 18 * u, px = (size - pw) / 2 + 20 * u, py = size - ph - 12 * u;
  c.fillStyle = INK; c.fill(tile(px - 3 * u, py - 3 * u, pw + 6 * u, ph + 6 * u, 9 * u));
  c.fillStyle = rgba(CYAN); c.fill(tile(px, py, pw, ph, 7 * u));
  c.fillStyle = '#c8f8ff'; c.fillRect(px + 8 * u, py + 3 * u, pw - 16 * u, 4 * u);
  c.fillStyle = rgba(shadeColor(CYAN, -0.45)); c.fillRect(px + 6 * u, py + ph - 5 * u, pw - 12 * u, 3 * u);
}

/** Round the screen: a row of rainbow bricks. */
const WALL: BorderStyle = {
  thick: 22,
  inset: 6,
  edge(c, len, thick) {
    c.fillStyle = 'rgba(7,4,15,0.92)'; c.fillRect(0, 0, len, thick);
    const bw = 44, h = thick - 6;
    for (let x = 30, k = 0; x < len - 40; x += bw + 6, k++) brick(c, x, 3, bw, h, RAINBOW[k % 6], k % 3 === 0);
  },
  corner: {
    size: 48,
    inset: 2,
    draw(c, size) {
      // a riveted steel block: the unbreakable brick
      c.fillStyle = INK; c.fill(tile(0, 0, size, size, 6));
      c.fillStyle = '#8a90a6'; c.fill(tile(3, 3, size - 6, size - 6, 5));
      c.fillStyle = '#c4c9d8'; c.fillRect(6, 4, size - 12, 4); c.fillRect(4, 6, 4, size - 12);
      c.fillStyle = '#5a6078'; c.fillRect(6, size - 8, size - 12, 4); c.fillRect(size - 8, 6, 4, size - 12);
      c.fillStyle = '#6e748c'; c.fillRect(12, 12, size - 24, size - 24);
      for (const [x, y] of [[11, 11], [size - 15, 11], [11, size - 15], [size - 15, size - 15]]) {
        c.fillStyle = INK; c.fillRect(x - 1, y - 1, 6, 6);
        c.fillStyle = '#dfe3ee'; c.fillRect(x, y, 4, 4);
      }
    },
  },
};

export const BREAKER_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: RED, secondary: VIOLET, board: NIGHT, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#9a8cc8', accent: '#ffd23f',
    heading: '#ff8fc8', body: '#efe8ff', icon: 0xffffff, shade: 0x05030c,
  },
  logo: {
    fill: ['#fff6c8', '#ffd23f', '#ff8a3d', '#ff4fa3'],
    outline: INK,
    outlineWidth: 0.16,
    rim: '#3ee6ff',
    depth: '#4a1040',
    bevel: false,
    shadow: 'rgba(255,79,163,0.5)',
    size: 96,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: breakerEmblem, size: 210, overlap: 0.16 },
  },
  skin: brickPainter,
  frame: { border: WALL, notes: neonCard, vignette: 0.5, dim: 0.25 },
  overlays: { lose: '#ff5a4a', win: '#5dff7a' },
  // the HUD chips as little neon panels: clipped corners, dark glass, a violet tube
  hud: {
    pad: 8,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      const k = Math.min(8, h * 0.22);
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill(tile(2, 4, w, h, k));
      c.fillStyle = INK; c.fill(tile(-2, -2, w + 4, h + 4, k + 1));
      c.fillStyle = 'rgba(14,9,36,0.94)'; c.fill(tile(0, 0, w, h, k));
      c.lineWidth = 2; c.strokeStyle = rgba(NEON, 0.85); c.stroke(tile(3, 3, w - 6, h - 6, k - 1));
    },
    text: '#ffffff', caption: '#ff8fc8',
  },
};
