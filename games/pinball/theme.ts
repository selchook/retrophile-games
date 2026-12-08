// Pinball's menu theme (src/core/menu-theme.ts): a pinball cabinet's backbox in the game's retro
// look (Press Start 2P with the house's full-height Turkish İ, Ö and Ü in front of it) and the
// tables' own colours: the Neon Nights purple, the pop bumpers' neon pink, the rails' cyan glow,
// the flippers' red and the dot-matrix display's amber. The buttons are cut-corner backglass
// panels in a chrome bezel with hard pixel bands, a neon tube along the top and an LED dot grid on
// the face (PLAY neon pink, the rest deep violet); the switches sit in a dot-matrix display, the
// screen is framed by the cabinet's chrome side rails with a pop bumper in each corner, the how-to
// glows on the amber dot-matrix display, and the emblem is a silver ball over two red flippers in
// front of a pop bumper. Hard edges, no blur: every piece is painted once on a canvas under the
// Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

const PINK = 0xff4fa3, CYAN = 0x3ee6ff, GOLD = 0xffd23f, AMBER = 0xffb54d, RED = 0xff3b2a, VIOLET = 0x3a2a8a;
const NIGHT = 0x160c34, DEEP = 0x0b0620, CHROME = 0xc9d1dc;
const INK = '#07040f';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

// ------------------------------------------------------------------ pixel art

/** A rectangle with its corners cut at 45° by `k` px (a backglass panel). */
function cut(x: number, y: number, w: number, h: number, k: number): Path2D {
  const p = new Path2D();
  p.moveTo(x + k, y); p.lineTo(x + w - k, y); p.lineTo(x + w, y + k); p.lineTo(x + w, y + h - k);
  p.lineTo(x + w - k, y + h); p.lineTo(x + k, y + h); p.lineTo(x, y + h - k); p.lineTo(x, y + k); p.closePath();
  return p;
}

/** An LED dot grid over a rectangle: `s` px apart, 2 px dots. */
function dots(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, s: number, col: string): void {
  c.fillStyle = col;
  for (let j = y + s / 2; j < y + h; j += s) for (let i = x + s / 2; i < x + w; i += s) c.fillRect(Math.round(i), Math.round(j), 2, 2);
}

/** Paints a chrome bezel (hard light, mid and dark bands) round a cut-corner panel. */
function bezel(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, k: number, band: number): void {
  c.fillStyle = INK; c.fill(cut(x - 3, y - 3, w + 6, h + 6, k + 2));
  c.fillStyle = '#5c6472'; c.fill(cut(x, y, w, h, k));
  c.save(); c.clip(cut(x, y, w, h, k));
  c.fillStyle = '#eef3f8'; c.fillRect(x, y, w, band * 0.5); c.fillRect(x, y, band * 0.5, h);
  c.fillStyle = rgba(CHROME); c.fillRect(x, y + band * 0.5, w, band * 0.5);
  c.fillStyle = '#2e333c'; c.fillRect(x, y + h - band * 0.5, w, band * 0.5); c.fillRect(x + w - band * 0.5, y, band * 0.5, h);
  c.restore();
}

type Cell = [number, number, number, number, string];
const cells = (c: CanvasRenderingContext2D, x: number, y: number, p: number, list: Cell[], outline = true): void => {
  if (outline) { c.fillStyle = INK; for (const [i, j, w, h] of list) c.fillRect(x + (i - 1) * p, y + (j - 1) * p, (w + 2) * p, (h + 2) * p); }
  for (const [i, j, w, h, col] of list) { c.fillStyle = col; c.fillRect(x + i * p, y + j * p, w * p, h * p); }
};

/** A pixel pop bumper seen from above (15 x 15 cells): pink skirt ring, white cap, gold star. */
function pixelBumper(c: CanvasRenderingContext2D, x: number, y: number, p: number): void {
  const P = rgba(PINK), DP = rgba(shadeColor(PINK, -0.45)), W = '#ffffff', G = '#d9dde6', S = rgba(GOLD);
  const disc = (r: number, col: string): Cell[] => {
    const out: Cell[] = [];
    for (let j = -r; j <= r; j++) { const half = Math.round(Math.sqrt(r * r - j * j + r * 0.6)); out.push([7 - half, 7 + j, half * 2 + 1, 1, col]); }
    return out;
  };
  cells(c, x, y, p, disc(7, DP));
  cells(c, x, y, p, disc(6, P), false);
  cells(c, x, y, p, disc(4, G), false);
  cells(c, x, y, p, disc(3, W), false);
  cells(c, x, y, p, [[7, 4, 1, 2, S], [5, 6, 5, 1, S], [6, 7, 3, 1, S], [5, 8, 2, 1, S], [8, 8, 2, 1, S]], false);
  cells(c, x, y, p, [[3, 3, 2, 1, 'rgba(255,255,255,0.7)']], false);
}

/** A pixel flipper (12 x 4 cells), pivot left, pointing right; mirrored for the right one. */
function pixelFlipper(c: CanvasRenderingContext2D, x: number, y: number, p: number, mirror: boolean): void {
  c.save();
  c.translate(x, y);
  if (mirror) c.scale(-1, 1);
  const R = rgba(RED), DR = rgba(shadeColor(RED, -0.45)), L = rgba(shadeColor(RED, 0.4));
  cells(c, 0, 0, p, [[0, 0, 4, 4, R], [4, 1, 6, 3, R], [10, 2, 2, 2, R]]);
  cells(c, 0, 0, p, [[1, 0, 3, 1, L], [4, 1, 6, 1, L], [0, 3, 4, 1, DR], [4, 3, 8, 1, DR], [1, 1, 2, 2, '#ffffff']], false);
  cells(c, 0, 0, p, [[1, 1, 2, 2, '#c9d1dc']], false);
  c.restore();
}

/** The silver ball (9 x 9 cells). */
function pixelBall(c: CanvasRenderingContext2D, x: number, y: number, p: number): void {
  const rows = ['..kkkkk..', '.kwwggsk.', 'kwwwgggsk', 'kwwggggsk', 'kggggggsk', 'kgggggssk', 'kgggsssdk', '.ksssddk.', '..kkkkk..'];
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = ch === 'k' ? INK : ch === 'w' ? '#ffffff' : ch === 'g' ? '#d6dce6' : ch === 's' ? '#8f98a8' : '#4d5462';
    c.fillRect(x + i * p, y + j * p, p, p);
  }));
}

// ------------------------------------------------------------------ the skin

/**
 * The backglass panel: a cut-corner face in the piece's colour inside a chrome bezel, a neon tube
 * along the top, an LED dot grid and a hard shine band; a press sinks it and dims the tube. Hover
 * wears a cyan neon rim, the chosen switch segment a gold one; a disabled panel is slate. The
 * track is a dot-matrix display; the board a deep violet panel in chrome.
 */
const backglassPainter: SkinPainter = (c, kind, w, h, o) => {
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const k = Math.max(6, Math.min(16, Math.round(h * 0.2)));
  if (kind === 'track') {
    c.fillStyle = INK; c.fill(cut(-3, -3, w + 6, h + 6, k + 2));
    c.fillStyle = '#3a404b'; c.fill(cut(0, 0, w, h, k));
    const face = cut(4, 4, w - 8, h - 8, Math.max(2, k - 3));
    c.fillStyle = '#140904'; c.fill(face);
    c.save(); c.clip(face); dots(c, 4, 4, w - 8, h - 8, 5, 'rgba(255,140,40,0.13)'); c.restore();
    return;
  }
  if (kind === 'board') { panel(c, w, h); return; }
  const col = off ? 0x4a4a5a : o.color;
  const dy = down ? 3 : 0;
  const band = Math.max(6, Math.min(10, Math.round(h * 0.12)));
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.fill(cut(4, 8, w, h, k));
  bezel(c, 0, dy, w, h, k, band);
  const fx = band, fy = dy + band, fw = w - band * 2, fh = h - band * 2;
  const face = cut(fx, fy, fw, fh, Math.max(2, k - band * 0.6));
  c.fillStyle = rgba(down ? shadeColor(col, -0.2) : col); c.fill(face);
  c.save(); c.clip(face);
  // a darker lower half and a hard shine band, then the LED grid over all of it
  c.fillStyle = rgba(shadeColor(col, -0.3)); c.fillRect(fx, fy + fh * 0.55, fw, fh * 0.45);
  c.fillStyle = 'rgba(255,255,255,0.2)'; c.fillRect(fx, fy + 4, fw, Math.max(3, fh * 0.14));
  if (kind !== 'round') dots(c, fx, fy, fw, fh, 6, 'rgba(0,0,0,0.16)');
  // the neon tube along the top
  if (!off && kind === 'button') {
    c.fillStyle = rgba(down ? shadeColor(col, 0.2) : 0xffffff, down ? 0.6 : 0.85);
    c.fillRect(fx + k, fy + 2, fw - 2 * k, 2);
  }
  c.restore();
  if (!off && kind === 'button' && w >= 240 && h >= 70) {
    // two little lamps at the ends, as on a backbox
    for (const lx of [fx + 14, fx + fw - 24]) {
      c.fillStyle = INK; c.fillRect(lx - 2, fy + fh / 2 - 7, 14, 14);
      c.fillStyle = rgba(GOLD); c.fillRect(lx, fy + fh / 2 - 5, 10, 10);
      c.fillStyle = '#ffffff'; c.fillRect(lx + 2, fy + fh / 2 - 3, 3, 3);
    }
  }
  if (over || on) {
    c.lineWidth = 5; c.strokeStyle = rgba(over ? CYAN : GOLD); c.stroke(cut(-2.5, -2.5 + dy, w + 5, h + 5, k + 1));
  }
};

/** A deep violet panel in chrome with a neon line under its top edge (boards, the logo plate). */
function panel(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.fill(cut(6, 10, w, h, 16));
  bezel(c, 0, 0, w, h, 16, 10);
  const face = cut(8, 8, w - 16, h - 16, 11);
  c.fillStyle = rgba(NIGHT); c.fill(face);
  c.save(); c.clip(face);
  dots(c, 8, 8, w - 16, h - 16, 8, 'rgba(120,90,255,0.08)');
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(8, 8, w - 16, 5);
  c.restore();
  c.fillStyle = rgba(CYAN, 0.85); c.fillRect(22, 13, w - 44, 2);
}

/** The how-to card and the pause and result screens' card: the amber dot-matrix display. */
const dmdCard: NotesPainter = (c, w, h) => {
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.fill(cut(6, 10, w, h, 18));
  bezel(c, 0, 0, w, h, 18, 12);
  const face = cut(12, 12, w - 24, h - 24, 10);
  c.fillStyle = '#120803'; c.fill(face);
  c.save(); c.clip(face);
  dots(c, 12, 12, w - 24, h - 24, 6, 'rgba(255,140,40,0.09)');
  c.fillStyle = 'rgba(255,150,60,0.08)'; c.fillRect(12, 12, w - 24, 26);
  c.restore();
  // bolts in the bezel's corners
  for (const [x, y] of [[20, 20], [w - 26, 20], [20, h - 26], [w - 26, h - 26]]) {
    c.fillStyle = INK; c.fillRect(x - 1, y - 1, 8, 8);
    c.fillStyle = '#9aa3b2'; c.fillRect(x, y, 6, 6);
    c.fillStyle = '#ffffff'; c.fillRect(x, y, 3, 3);
  }
};

/** The emblem: a silver ball over two red flippers, a pop bumper behind, in a backglass badge. */
export function pinballEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  const p = Math.max(2, Math.round(4 * u));
  const bx = Math.round(14 * u), by = Math.round(18 * u), bw = Math.round(172 * u), bh = Math.round(164 * u);
  bezel(c, bx, by, bw, bh, 26 * u, 10 * u);
  const face = cut(bx + 10 * u, by + 10 * u, bw - 20 * u, bh - 20 * u, 18 * u);
  c.save(); c.clip(face);
  const g = c.createLinearGradient(0, by, 0, by + bh);
  g.addColorStop(0, '#24115e'); g.addColorStop(1, '#07051a');
  c.fillStyle = g; c.fillRect(bx, by, bw, bh);
  dots(c, bx, by, bw, bh, 8 * u, 'rgba(62,230,255,0.12)');
  // the inlane guides, lit cyan
  c.fillStyle = rgba(CYAN);
  for (let i = 0; i < 7; i++) {
    c.fillRect(bx + (22 + i * 6) * u, by + (104 + i * 5) * u, p, p);
    c.fillRect(bx + bw - (22 + i * 6) * u - p, by + (104 + i * 5) * u, p, p);
  }
  c.restore();
  c.lineWidth = Math.max(2, 3 * u); c.strokeStyle = rgba(PINK); c.stroke(cut(bx + 13 * u, by + 13 * u, bw - 26 * u, bh - 26 * u, 15 * u));
  pixelBumper(c, bx + bw / 2 - 7.5 * p, by + 18 * u, p);
  pixelFlipper(c, bx + 30 * u, by + bh - 46 * u, p, false);
  pixelFlipper(c, bx + bw - 30 * u, by + bh - 46 * u, p, true);
  // the ball on its way down, with a little trail
  c.fillStyle = rgba(CYAN, 0.45);
  for (const [dx, dy, s] of [[-20, -26, 2], [-12, -16, 3]]) c.fillRect(bx + bw * 0.6 + dx * u, by + 96 * u + dy * u, s * p * 0.7, s * p * 0.7);
  pixelBall(c, bx + bw * 0.6 - 4.5 * p, by + 96 * u - 4.5 * p, p);
}

/** Round the screen: the cabinet's chrome side rails with bolts, a pop bumper in each corner. */
const RAILS: BorderStyle = {
  thick: 18,
  inset: 4,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 0, len, thick);
    c.fillStyle = '#5c6472'; c.fillRect(0, 2, len, thick - 4);
    c.fillStyle = '#eef3f8'; c.fillRect(0, 3, len, 3);
    c.fillStyle = rgba(CHROME); c.fillRect(0, 6, len, 3);
    c.fillStyle = '#2e333c'; c.fillRect(0, thick - 6, len, 3);
    for (let x = 60; x < len - 20; x += 110) {
      c.fillStyle = INK; c.fillRect(x - 1, 6, 7, 7);
      c.fillStyle = '#9aa3b2'; c.fillRect(x, 7, 5, 5);
      c.fillStyle = '#ffffff'; c.fillRect(x, 7, 2, 2);
    }
    c.fillStyle = rgba(PINK, 0.7); c.fillRect(0, thick - 2, len, 2);
  },
  corner: {
    size: 58,
    inset: 0,
    draw(c, size) {
      c.fillStyle = INK; c.fill(cut(0, 0, size, size, 12));
      c.fillStyle = rgba(DEEP); c.fill(cut(3, 3, size - 6, size - 6, 10));
      const p = Math.max(2, Math.floor((size - 10) / 15));
      pixelBumper(c, (size - 15 * p) / 2, (size - 15 * p) / 2, p);
    },
  },
};

export const PINBALL_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: PINK, secondary: VIOLET, board: NIGHT, trim: CYAN,
    label: '#ffffff', labelStroke: INK, muted: '#9a8fd0', accent: '#ffd23f',
    heading: '#ffb54d', body: '#ffe7c4', icon: 0xffffff, shade: 0x05030f,
  },
  logo: {
    fill: ['#ffffff', '#ffe066', '#ff8a1f'],
    outline: '#1a0b3d',
    outlineWidth: 0.12,
    rim: '#ff4fa3',
    depth: '#5a1a6e',
    bevel: false,
    shadow: 'rgba(62,230,255,0.45)',
    size: 104,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: pinballEmblem, size: 220, overlap: 0.14 },
  },
  skin: backglassPainter,
  frame: { border: RAILS, notes: dmdCard, vignette: 0.5, dim: 0.18 },
  // the HUD chips (the target and mission panel, the pause button) as little dot-matrix displays in chrome
  hud: {
    pad: 8,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(cut(2, 4, w, h, 8));
      c.fillStyle = INK; c.fill(cut(-2, -2, w + 4, h + 4, 9));
      c.fillStyle = '#5c6472'; c.fill(cut(0, 0, w, h, 8));
      c.fillStyle = '#eef3f8'; c.fillRect(8, 1, w - 16, 2);
      c.fillStyle = 'rgba(18,8,3,0.96)'; c.fill(cut(4, 4, w - 8, h - 8, 6));
      c.fillStyle = rgba(AMBER, 0.6); c.fillRect(10, h - 7, w - 20, 2);
    },
    text: '#ffffff', caption: '#ffb54d',
  },
  overlays: { lose: '#ff5a6e', win: '#7dff6a' },
};
