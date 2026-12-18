// Simon Says' menu theme (src/core/menu-theme.ts): the electronic memory toy, in the game's retro
// pixel look (Press Start 2P with the house's full-height Turkish İ, Ö and Ü in front of it) and the
// colours of its four pads on the dark plastic case. The buttons are chunky pixel pads in their
// colour (PLAY the green top pad, the rest the blue one) with a hard bevel and a drop that a press
// closes; hover lights them up in the pad's bright tone and the chosen switch segment wears a gold
// outline. A rail of little pad lights runs round the screen with a tiny four-pad toy in each
// corner, the how-to sits on a panel of the toy's case with a speaker grille along its top, and a
// pixel Simon board with its green pad lit stands behind the logo. Hard edges, no blur: every
// piece is painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';

/** The pads, dim and lit: green, red, blue, yellow (board.ts). */
const DIM = [0x1f8a2c, 0x9a1818, 0x1846a8, 0xa88a00];
const LIT = [0x7dff8a, 0xff6a5a, 0x6ab0ff, 0xffee55];
const CASE = 0x222026, RIM = 0x3a3640, GOLD = 0xffd23f;
const INK = '#0b0a0e';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/** Lit tone for a face colour: the pad's own bright tone when it is one, else a lighter shade. */
function litOf(col: number): number {
  const i = DIM.indexOf(col);
  return i >= 0 ? LIT[i] : shadeColor(col, 0.45);
}

/** A chunky pixel pad: an ink outline, a light top and left bevel, a dark bottom and right one, the face. */
function pad(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: number, b: number): void {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  c.fillStyle = INK; c.fillRect(x, y, w, h);
  c.fillStyle = rgba(shadeColor(col, -0.45)); c.fillRect(x + 3, y + 3, w - 6, h - 6);
  c.fillStyle = rgba(shadeColor(col, 0.35)); c.fillRect(x + 3, y + 3, w - 6 - b, h - 6 - b);
  c.fillStyle = rgba(col); c.fillRect(x + 3 + b, y + 3 + b, w - 6 - 2 * b, h - 6 - 2 * b);
}

/**
 * The pad skin. Buttons, plates and knobs are pixel pads in their colour; hover lights them in the
 * pad's bright tone with a few light pixels, the chosen segment wears a gold outline, a press
 * sinks them onto their drop, a disabled pad is grey. The switch track and the boards are panels
 * of the dark plastic case with a pixel rim.
 */
const padPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'track' || kind === 'board') {
    c.fillStyle = INK; c.fillRect(-3, -3, w + 6, h + 6);
    c.fillStyle = rgba(RIM); c.fillRect(0, 0, w, h);
    c.fillStyle = rgba(CASE); c.fillRect(4, 4, w - 8, h - 8);
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(4, 4, w - 8, 4); c.fillRect(4, 4, 4, h - 8);
    return;
  }
  const base = off ? 0x55525c : o.color;
  const col = over || down ? litOf(base) : base;
  const dy = down ? 5 : 0;
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(2, 7, w - 2, h - 3);
  const b = Math.max(4, Math.min(8, Math.round(Math.min(w, h) * 0.1)));
  pad(c, 0, dy, w, h - 6, col, b);
  if (over || down) {
    // the lit pad: a few bright pixels like a lamp behind the plastic
    c.fillStyle = 'rgba(255,255,255,0.55)';
    c.fillRect(b + 6, dy + b + 6, 6, 6); c.fillRect(b + 14, dy + b + 6, 6, 6); c.fillRect(b + 6, dy + b + 14, 6, 6);
  }
  if (on || over) {
    c.fillStyle = rgba(over ? P.trim : GOLD);
    c.fillRect(-4, dy - 4, w + 8, 4); c.fillRect(-4, dy + h - 6, w + 8, 4);
    c.fillRect(-4, dy - 4, 4, h + 2); c.fillRect(w, dy - 4, 4, h + 2);
  }
};

/** The how-to card and the pause and result screens' card: a panel of the toy's case with a speaker grille along its top. */
const caseCard: NotesPainter = (c, w, h) => {
  c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(8, 10, w, h);
  const n = 8;
  c.fillStyle = INK; c.fillRect(n, 0, w - 2 * n, h); c.fillRect(0, n, w, h - 2 * n);
  c.fillStyle = rgba(RIM); c.fillRect(n, 4, w - 2 * n, h - 8); c.fillRect(4, n, w - 8, h - 2 * n);
  c.fillStyle = rgba(CASE, 0.98); c.fillRect(12, 12, w - 24, h - 24);
  c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(12, 12, w - 24, 4); c.fillRect(12, 12, 4, h - 24);
  // the speaker grille: two rows of square holes along the top, either side of the middle
  c.fillStyle = 'rgba(0,0,0,0.55)';
  for (let k = 0; k < 2; k++) {
    for (let x = 28; x < w * 0.3; x += 12) c.fillRect(x, 22 + k * 10, 6, 6);
    for (let x = w - 34; x > w * 0.7; x -= 12) c.fillRect(x, 22 + k * 10, 6, 6);
  }
  // the four pads' colours as little lamps in the corners
  const lamp = (x: number, y: number, col: number): void => { c.fillStyle = INK; c.fillRect(x - 2, y - 2, 14, 14); c.fillStyle = rgba(col); c.fillRect(x, y, 10, 10); c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(x + 2, y + 2, 3, 3); };
  lamp(20, h - 32, LIT[0]); lamp(w - 30, h - 32, LIT[1]); lamp(20, 20 + 40, LIT[3]); lamp(w - 30, 20 + 40, LIT[2]);
};

/**
 * The emblem: a Simon board in pixels, its green pad lit with light spilling round it, painted on
 * a small canvas and blown up without smoothing so every pixel stays square.
 */
export function simonEmblem(c: CanvasRenderingContext2D, size: number): void {
  const N = 40;
  const px = document.createElement('canvas');
  px.width = N; px.height = N;
  const p = px.getContext('2d')!;
  const cx = N / 2 - 0.5, cy = N / 2 - 0.5;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy);
      let col: string | null = null;
      if (r <= 18.5) col = r > 16.5 ? INK : rgba(CASE);
      if (r <= 16 && r >= 6.5 && Math.abs(Math.abs(dx) - Math.abs(dy)) > 1.6) {
        const a = Math.atan2(dy, dx) * 180 / Math.PI;
        const i = a >= -135 && a < -45 ? 0 : a >= -45 && a < 45 ? 1 : a >= 45 && a < 135 ? 2 : 3;
        const lit = i === 0;
        // a light top-left edge on every pad, the lit one bright all over
        col = rgba(lit ? LIT[0] : r > 14.5 || dx + dy < -14 ? shadeColor(DIM[i], 0.25) : DIM[i]);
      }
      if (r < 6.5 && r > 5) col = rgba(RIM);
      if (r <= 5) col = '#0e0c12';
      if (col) { p.fillStyle = col; p.fillRect(x, y, 1, 1); }
    }
  }
  // the glint on the lit pad and a gold pixel in the centre
  p.fillStyle = '#ffffff'; p.fillRect(15, 7, 2, 1); p.fillRect(14, 8, 1, 1);
  p.fillStyle = rgba(GOLD); p.fillRect(19, 19, 2, 2);
  // the halo of the lit pad
  const halo = c.createRadialGradient(size / 2, size * 0.3, 2, size / 2, size * 0.3, size * 0.45);
  halo.addColorStop(0, 'rgba(125,255,138,0.45)'); halo.addColorStop(1, 'rgba(125,255,138,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  c.save();
  c.imageSmoothingEnabled = false;
  const s = Math.floor(size / N) * N || size;
  c.drawImage(px, (size - s) / 2, (size - s) / 2, s, s);
  c.restore();
}

/** Round the screen: a dark rail with little pad lamps in the four colours, a four-pad toy in each corner. */
const LAMP_BORDER: BorderStyle = {
  thick: 14,
  inset: 8,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 2, len, thick - 4);
    c.fillStyle = rgba(RIM); c.fillRect(0, thick / 2 - 1, len, 2);
    const step = 40;
    for (let x = step / 2, k = 0; x < len; x += step, k++) {
      c.fillStyle = INK; c.fillRect(Math.round(x - 6), 1, 12, thick - 2);
      c.fillStyle = rgba(k % 4 === 0 ? LIT[0] : DIM[k % 4]); c.fillRect(Math.round(x - 4), 3, 8, thick - 6);
    }
  },
  corner: {
    size: 52,
    inset: 4,
    draw(c, size) {
      const h = Math.floor(size / 2);
      c.fillStyle = INK; c.fillRect(0, 0, size, size);
      pad(c, 2, 2, h - 2, h - 2, DIM[0], 4); pad(c, h, 2, h - 2, h - 2, DIM[1], 4);
      pad(c, 2, h, h - 2, h - 2, DIM[3], 4); pad(c, h, h, h - 2, h - 2, DIM[2], 4);
      c.fillStyle = '#0e0c12'; c.fillRect(h - 7, h - 7, 14, 14);
      c.fillStyle = rgba(GOLD); c.fillRect(h - 2, h - 2, 4, 4);
    },
  },
};

/**
 * The HUD chips: little panels of the toy's case in the pixel look, a hard ink outline, the rim,
 * the dark plastic face with its shaded top edge and a pad lamp at each end (green left, red
 * right, in the end caps so the flat run between them stretches cleanly). The square one is the
 * pause button.
 */
const HUD_SKIN: HudSkin = {
  pad: 6,
  text: '#ffffff',
  caption: '#ffee55',
  chip(c, w, h, pad) {
    c.translate(pad, pad);
    w = Math.round(w); h = Math.round(h);
    c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(4, 4, w, h);
    c.fillStyle = INK; c.fillRect(0, 0, w, h);
    c.fillStyle = rgba(RIM); c.fillRect(3, 3, w - 6, h - 6);
    c.fillStyle = rgba(CASE); c.fillRect(6, 6, w - 12, h - 12);
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(6, 6, w - 12, 3);
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(6, h - 9, w - 12, 3);
    const lamp = (x: number, col: number): void => {
      c.fillStyle = INK; c.fillRect(x - 1, 6, 6, 6);
      c.fillStyle = rgba(col); c.fillRect(x, 7, 4, 4);
    };
    lamp(7, LIT[0]); lamp(w - 11, LIT[1]);
  },
};

export const SIMON_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: DIM[0], secondary: DIM[2], board: CASE, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#9a94a8', accent: '#ffd23f',
    heading: '#ffee55', body: '#ece8f4', icon: 0xffffff, shade: 0x060508,
  },
  logo: {
    fill: ['#ffffff', '#fff0a0', '#ffc22e'],
    outline: INK,
    outlineWidth: 0.16,
    rim: '#2ecc40',
    depth: '#0f3a16',
    bevel: false,
    shadow: 'rgba(125,255,138,0.4)',
    size: 84,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: simonEmblem, size: 200, overlap: 0.18 },
  },
  skin: padPainter,
  frame: { border: LAMP_BORDER, notes: caseCard, vignette: 0.5, dim: 0.3 },
  overlays: { lose: '#ff6a5a', win: '#7dff8a' },
  hud: HUD_SKIN,
};
