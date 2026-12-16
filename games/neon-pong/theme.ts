// Neon Paddle's menu theme (src/core/menu-theme.ts): a neon table cabinet in the game's own retro look
// (Press Start 2P, with the house's full-height Turkish İ, Ö and Ü in front of it) and colours:
// the CPU's hot pink, the player's cyan, the ball's yellow and the table's violet grid on deep
// purple. The buttons are the game's paddles (a bright bar with dark end caps, a hard white shine
// and stepped pixel corners; PLAY the player's cyan paddle, the rest the CPU's pink one), and the big
// ones have the ball just bouncing off them; the table's net and cyan side walls run round the
// screen with the ball in each corner, the how-to sits on a little neon table, and the ball zig-zags
// between the two paddles behind the logo. Hard edges, no blur: every piece is painted once on a
// canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

const PINK = 0xff4fa3, CYAN = 0x3ee6ff, BALL = 0xffd23f, GRID = 0x2b1660, DEEP = 0x07041a, GOLD = 0xffd23f;
const INK = '#0a0420';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

// ------------------------------------------------------------------ pixel art

/** The ball (8 x 8 cells): k yellow, w shine, d shade. */
const BALL_PX = ['..kkkk..', '.kwwkkk.', 'kwwkkkkk', 'kwkkkkkk', 'kkkkkkkd', 'kkkkkkdd', '.kkkkdd.', '..kkdd..'];

function ballSprite(c: CanvasRenderingContext2D, x: number, y: number, p: number, outline = true): void {
  if (outline) {
    c.fillStyle = INK;
    BALL_PX.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') c.fillRect(x + (i - 1) * p, y + (j - 1) * p, p * 3, p * 3); }));
  }
  BALL_PX.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = ch === 'w' ? '#fff6c8' : ch === 'd' ? '#c98a10' : rgba(BALL);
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

/** The table's grid over a box. */
function grid(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cell: number): void {
  c.fillStyle = rgba(DEEP); c.fillRect(x, y, w, h);
  c.fillStyle = rgba(GRID, 0.8);
  for (let gx = x + cell / 2; gx < x + w; gx += cell) c.fillRect(Math.round(gx), y, 2, h);
  for (let gy = y + cell / 2; gy < y + h; gy += cell) c.fillRect(x, Math.round(gy), w, 2);
}

/** A paddle bar: the colour with dark end caps, a white shine on top and a dark underside. */
function paddle(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: number, k: number): void {
  c.fillStyle = INK; c.fill(chamfer(x - 3, y - 3, w + 6, h + 6, k + 2));
  const face = chamfer(x, y, w, h, k);
  c.fillStyle = rgba(col); c.fill(face);
  c.save(); c.clip(face);
  const cap = Math.max(6, Math.round(h * 0.42));
  c.fillStyle = rgba(shadeColor(col, -0.45)); c.fillRect(x, y, cap, h); c.fillRect(x + w - cap, y, cap, h);
  c.fillStyle = rgba(shadeColor(col, -0.65)); c.fillRect(x + cap, y, 3, h); c.fillRect(x + w - cap - 3, y, 3, h);
  const b = Math.max(3, Math.round(h * 0.1));
  c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillRect(x + cap + 6, y + b, w - 2 * cap - 12, b);
  c.fillStyle = rgba(shadeColor(col, 0.3)); c.fillRect(x, y, w, b);
  c.fillStyle = rgba(shadeColor(col, -0.4)); c.fillRect(x, y + h - b - 1, w, b + 1);
  c.restore();
}

// ------------------------------------------------------------------ the skin

/**
 * The paddle key: the game's paddle as a button (the piece's colour, dark end caps, a hard white
 * shine, stepped pixel corners and an ink outline) over a neon glow band; a press sinks it. Hover
 * wears a gold glow band and rim, the chosen switch segment a cyan one, a disabled key is slate. Big
 * keys have the ball just bouncing off their top right, a trail of squares behind it. The track is a
 * slot of the table with its dashed net.
 */
const paddlePainter: SkinPainter = (c, kind, w, h, o) => {
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const k = Math.max(6, Math.min(14, Math.round(h * 0.16)));
  if (kind === 'track' || kind === 'board') {
    c.fillStyle = INK; c.fill(chamfer(-3, -3, w + 6, h + 6, k + 2));
    const face = chamfer(0, 0, w, h, k);
    c.save(); c.clip(face);
    grid(c, 0, 0, w, h, Math.max(14, Math.round(h / 3)));
    c.fillStyle = rgba(PINK, 0.5);
    for (let x = 10; x < w; x += 28) c.fillRect(x, Math.round(h / 2) - 1, 14, 3);
    c.fillStyle = rgba(CYAN, 0.8); c.fillRect(0, 0, 3, h); c.fillRect(w - 3, 0, 3, h);
    c.restore();
    return;
  }
  const col = off ? 0x4a4566 : o.color;
  const dy = down ? 3 : 0;
  const glow = over ? GOLD : on ? CYAN : col;
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.fill(chamfer(3, 8, w, h, k));
  if (!off) { c.fillStyle = rgba(glow, over || on ? 0.45 : 0.25); c.fill(chamfer(-7, -7 + dy, w + 14, h + 14, k + 5)); }
  paddle(c, 0, dy, w, h, col, k);
  if (over || on) { c.lineWidth = 4; c.strokeStyle = rgba(glow); c.stroke(chamfer(-4, -4 + dy, w + 8, h + 8, k + 3)); }
  if (kind === 'button' && w >= 260 && h >= 70 && !off) {
    const p = Math.max(2, Math.round(h / 30));
    const bx = w - Math.round(h * 0.42) - 9 * p, by = dy - 5 * p;
    c.fillStyle = rgba(BALL, 0.55);
    for (let i = 1; i <= 3; i++) c.fillRect(bx - i * 5 * p, by + 8 * p + i * 3 * p, (5 - i) * p, (5 - i) * p);
    ballSprite(c, bx, by, p);
  }
};

/** The how-to card and the pause and result screens' card: a little neon table. */
const tableCard: NotesPainter = (c, w, h) => {
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(chamfer(6, 10, w, h, 18));
  c.fillStyle = INK; c.fill(chamfer(0, 0, w, h, 18));
  const screen = chamfer(5, 5, w - 10, h - 10, 15);
  c.save(); c.clip(screen);
  grid(c, 5, 5, w - 10, h - 10, 40);
  c.fillStyle = 'rgba(7,4,26,0.72)'; c.fillRect(5, 5, w - 10, h - 10);
  c.restore();
  // the side walls in cyan, the top and bottom rims in pink
  c.fillStyle = rgba(CYAN, 0.25); c.fillRect(3, 20, 10, h - 40); c.fillRect(w - 13, 20, 10, h - 40);
  c.fillStyle = rgba(CYAN); c.fillRect(6, 20, 4, h - 40); c.fillRect(w - 10, 20, 4, h - 40);
  c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillRect(7, 20, 2, h - 40); c.fillRect(w - 9, 20, 2, h - 40);
  c.fillStyle = rgba(PINK, 0.8); c.fillRect(20, 6, w - 40, 3); c.fillRect(20, h - 9, w - 40, 3);
  // a ball in the top corners (the text keeps the rest of the table)
  ballSprite(c, 24, 22, 2); ballSprite(c, w - 24 - 16, 22, 2);
};

/** The emblem: the two paddles, the ball zig-zagging between them with its trail. */
export function pongEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  const halo = c.createRadialGradient(size / 2, size * 0.5, 6 * u, size / 2, size * 0.5, 100 * u);
  halo.addColorStop(0, 'rgba(255,79,163,0.4)'); halo.addColorStop(1, 'rgba(255,79,163,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  const ph = Math.round(14 * u), k = Math.max(3, Math.round(4 * u));
  paddle(c, 28 * u, 22 * u, 84 * u, ph, PINK, k);
  paddle(c, 92 * u, size - 22 * u - ph, 84 * u, ph, CYAN, k);
  // the ball's path: down from the pink paddle, off the right wall, towards the cyan one
  const pts = [[70, 40], [150, 100], [118, 140]];
  c.fillStyle = rgba(BALL, 0.5);
  for (let s = 0; s < pts.length - 1; s++) {
    const [x1, y1] = pts[s], [x2, y2] = pts[s + 1];
    for (let t = 0; t < 1; t += 0.14) c.fillRect((x1 + (x2 - x1) * t) * u - 2 * u, (y1 + (y2 - y1) * t) * u - 2 * u, 4 * u, 4 * u);
  }
  // the dashed net across the middle
  c.fillStyle = rgba(PINK, 0.55);
  for (let x = 14; x < 186; x += 20) c.fillRect(x * u, 98 * u, 10 * u, 3 * u);
  const p = Math.max(2, Math.round(4 * u));
  ballSprite(c, 118 * u - 4 * p, 140 * u - 4 * p, p);
}

/** Round the screen: the table's dashed net between cyan wall lines, the ball in each corner. */
const NET: BorderStyle = {
  thick: 22,
  inset: 6,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 0, len, thick);
    grid(c, 0, 2, len, thick - 4, 18);
    c.fillStyle = rgba(CYAN); c.fillRect(0, 3, len, 3);
    c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillRect(0, 4, len, 1);
    c.fillStyle = rgba(PINK, 0.85);
    for (let x = 30; x < len - 40; x += 26) c.fillRect(x, thick - 9, 14, 4);
  },
  corner: {
    size: 46,
    inset: 2,
    draw(c, size) {
      c.fillStyle = INK; c.fill(chamfer(0, 0, size, size, 10));
      c.save(); c.clip(chamfer(3, 3, size - 6, size - 6, 8)); grid(c, 3, 3, size - 6, size - 6, 12); c.restore();
      c.lineWidth = 2; c.strokeStyle = rgba(PINK); c.stroke(chamfer(3, 3, size - 6, size - 6, 8));
      ballSprite(c, (size - 24) / 2, (size - 24) / 2, 3);
    },
  },
};

export const PONG_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: CYAN, secondary: PINK, board: DEEP, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#9a88c8', accent: '#ffd23f',
    heading: '#ff8ad0', body: '#f3eeff', icon: 0xffffff, shade: 0x04020c,
  },
  logo: {
    fill: ['#ffffff', '#ff9ad0', '#ff4fa3'],
    outline: INK,
    outlineWidth: 0.16,
    rim: '#3ee6ff',
    depth: '#5a1450',
    bevel: false,
    shadow: 'rgba(255,79,163,0.5)',
    size: 96,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: pongEmblem, size: 210, overlap: 0.2 },
  },
  skin: paddlePainter,
  frame: { border: NET, notes: tableCard, vignette: 0.5, dim: 0.3 },
  // the HUD chips as little neon tables: a dark grid in a pink rim, a cyan line
  hud: {
    pad: 8,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill(chamfer(2, 4, w, h, 8));
      c.fillStyle = INK; c.fill(chamfer(-2, -2, w + 4, h + 4, 9));
      c.fillStyle = 'rgba(7,4,26,0.94)'; c.fill(chamfer(0, 0, w, h, 8));
      c.lineWidth = 2; c.strokeStyle = rgba(PINK, 0.9); c.stroke(chamfer(1, 1, w - 2, h - 2, 8));
      c.fillStyle = rgba(CYAN, 0.8); c.fillRect(8, h - 5, w - 16, 2);
    },
    text: '#ffffff', caption: '#ff8ad0',
  },
  overlays: { lose: '#ff6a6a', win: '#7ff3ff', titles: ['champion'] },
};
