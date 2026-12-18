// Slide Puzzle's menu theme (src/core/menu-theme.ts): the arcade tile tray, in the game's own pixel
// look (Press Start 2P, with the house's full-height Turkish İ, Ö and Ü in front of it) and colours
// (the night-navy tray with its cyan neon rim, the rainbow tiles that tell the rows apart). The
// buttons are the tiles themselves, chunky rounded blocks with a light top, a shadow under them and a
// gloss strip, that sink when pressed; PLAY is the first tile's coral, the rest the tray's blue, and
// hover and the chosen switch segment wear a gold ring. A row of rainbow tiles with gaps in it runs
// round the screen, the how-to lies in an empty tray, and a 3 x 3 tray one slide from solved stands
// behind the logo. Painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';

const NAVY = 0x121a2e, TRAY = 0x0b1222, CYAN = 0x3ee6ff, GOLD = 0xffd23f, BLUE = 0x3a58b8;
const INK = '#060a16';

function rgba(c: number, a = 1): string {
  return `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
}

/** The game's rainbow (PlayScene's tileColor): a tile's colour by its solved square on an n x n board. */
export function rainbow(index: number, n: number): number {
  const r = Math.floor(index / n), c = index % n;
  const h = ((r / n) * 0.75 + (c / n) * 0.12) % 1, s = 0.62, v = 0.95;
  const i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
  const [R, G, B] = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i % 6];
  return (Math.round(R * 255) << 16) | (Math.round(G * 255) << 8) | Math.round(B * 255);
}

function round(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath(); c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

/** One tile as on the board: a shadow, a light rim, a face in its colour, a gloss strip. */
function tile(c: CanvasRenderingContext2D, x: number, y: number, s: number, color: number, label?: string): void {
  const r = s * 0.14;
  c.fillStyle = 'rgba(0,0,0,0.5)'; round(c, x + s * 0.02, y + s * 0.07, s * 0.98, s * 0.95, r); c.fill();
  c.fillStyle = rgba(shadeColor(color, 0.35)); round(c, x, y, s * 0.97, s * 0.92, r); c.fill();
  c.fillStyle = rgba(color); round(c, x + s * 0.06, y + s * 0.06, s * 0.85, s * 0.78, r * 0.75); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillRect(x + s * 0.11, y + s * 0.1, s * 0.75, Math.max(1.5, s * 0.045));
  if (!label) return;
  c.save();
  c.font = `${Math.round(s * 0.36)}px "Press Start 2P", monospace`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineWidth = Math.max(2, s * 0.08); c.strokeStyle = '#000'; c.lineJoin = 'round';
  c.strokeText(label, x + s * 0.485, y + s * 0.49);
  c.fillStyle = '#fff'; c.fillText(label, x + s * 0.485, y + s * 0.49);
  c.restore();
}

/** The tray: a dark well with the cyan neon rim and faint slots. */
function tray(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, slot: number, r: number): void {
  c.fillStyle = INK; round(c, x - 3, y - 3, w + 6, h + 6, r + 3); c.fill();
  c.fillStyle = rgba(TRAY, 0.97); round(c, x, y, w, h, r); c.fill();
  c.lineWidth = 4; c.strokeStyle = rgba(CYAN, 0.9); round(c, x + 2, y + 2, w - 4, h - 4, r - 1); c.stroke();
  if (!slot) return;
  c.fillStyle = 'rgba(255,255,255,0.04)';
  for (let yy = y + 12; yy + slot <= y + h - 8; yy += slot) for (let xx = x + 12; xx + slot <= x + w - 8; xx += slot) {
    round(c, xx + 3, yy + 3, slot - 6, slot - 6, 8); c.fill();
  }
}

/**
 * The tile face: a chunky rounded block in the piece's colour with a lighter rim, a drop shadow and
 * a gloss strip; a press sinks it onto its shadow; hover and the chosen switch segment wear a gold
 * ring; a disabled tile is slate. Wide buttons carry a little tile on the left. The track is a tray
 * strip, the board a tray.
 */
const tilePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'track' || kind === 'board') {
    tray(c, 0, 0, w, h, kind === 'board' ? 64 : 0, Math.min(18, h / 2));
    return;
  }
  const col = off ? 0x3b4257 : o.color;
  const r = kind === 'round' ? Math.min(w, h) / 2 : Math.min(18, h * 0.24);
  const sink = down ? Math.round(h * 0.05) : 0;
  const drop = Math.round(Math.max(5, h * 0.08));
  c.fillStyle = 'rgba(0,0,0,0.55)'; round(c, 1, drop, w - 1, h - drop + 1, r); c.fill();
  c.fillStyle = INK; round(c, -2, -2 + sink, w + 4, h - drop + 4, r + 2); c.fill();
  c.fillStyle = rgba(shadeColor(col, 0.35)); round(c, 0, sink, w, h - drop, r); c.fill();
  const b = Math.max(4, Math.round(h * 0.07));
  c.fillStyle = rgba(col); round(c, b, b + sink, w - 2 * b, h - drop - 2 * b, Math.max(4, r - b)); c.fill();
  if (!off) {
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.fillRect(b + r * 0.6, b + 3 + sink, w - 2 * b - r * 1.2, Math.max(2, h * 0.04));
    if (kind === 'button' && w >= 200 && h >= 70) {
      // a little 2 x 2 tray, three tiles and the gap
      const s = (h - drop) * 0.56, x = b + 12, y = (h - drop - s) / 2 + sink;
      c.fillStyle = 'rgba(6,10,22,0.55)'; round(c, x - 3, y - 3, s + 6, s + 6, 6); c.fill();
      [0, 1, 2].forEach((i) => tile(c, x + (i % 2) * s / 2, y + Math.floor(i / 2) * s / 2, s / 2, shadeColor(col, i === 1 ? 0.7 : 0.5)));
    }
  }
  if (over || on) {
    c.lineWidth = 5; c.strokeStyle = rgba(over ? P.trim : GOLD);
    round(c, -3.5, -3.5 + sink, w + 7, h - drop + 7, r + 4); c.stroke();
  }
};

/** The how-to card and the pause and result screens' card: an empty tray with its slots. */
const trayCard: NotesPainter = (c, w, h) => {
  c.fillStyle = 'rgba(0,0,0,0.5)'; round(c, 6, 10, w, h, 22); c.fill();
  tray(c, 0, 0, w, h, 56, 22);
  // a rainbow tile in each corner, as if the tray were being filled
  const s = 34;
  [[12, 12, 0], [w - 12 - s, 12, 2], [12, h - 12 - s, 6], [w - 12 - s, h - 12 - s, 7]].forEach(([x, y, i]) => tile(c, x, y, s, rainbow(i, 3)));
};

/** The emblem: a 3 x 3 tray one slide from solved, the 8 next to the gap. */
export function slideEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100, s = 27 * u, b = s * 3, x0 = (size - b) / 2, y0 = (size - b) / 2 + 2 * u;
  const halo = c.createRadialGradient(size / 2, size / 2, 4 * u, size / 2, size / 2, 52 * u);
  halo.addColorStop(0, 'rgba(62,230,255,0.4)'); halo.addColorStop(1, 'rgba(62,230,255,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  tray(c, x0 - 5 * u, y0 - 5 * u, b + 10 * u, b + 10 * u, 0, 7 * u);
  const order = [1, 2, 3, 4, 5, 6, 7, 0, 8];
  order.forEach((v, i) => {
    if (!v) return;
    tile(c, x0 + (i % 3) * s + 0.6 * u, y0 + Math.floor(i / 3) * s + 0.6 * u, s - 1.2 * u, rainbow(v - 1, 3), String(v));
  });
}

/** Round the screen: a row of rainbow tiles with a gap now and then (no numbers: the edges are mirrored). */
const TILE_BORDER: BorderStyle = {
  thick: 22,
  inset: 8,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 0, len, thick);
    c.fillStyle = rgba(TRAY); c.fillRect(0, 2, len, thick - 4);
    for (let x = 0, k = 0; x < len; x += thick, k++) {
      if ((k * 7 + 3) % 11 === 0) continue;
      tile(c, x + 1, 1, thick - 2, rainbow(k % 16, 4));
    }
  },
  corner: {
    size: 46,
    inset: 4,
    draw(c, size) {
      c.fillStyle = INK; round(c, 0, 0, size, size, 8); c.fill();
      c.lineWidth = 3; c.strokeStyle = rgba(CYAN); round(c, 2, 2, size - 4, size - 4, 7); c.stroke();
      const s = (size - 10) / 2;
      tile(c, 5, 5, s, rainbow(0, 3));
      tile(c, 5 + s, 5, s, rainbow(1, 3));
      tile(c, 5, 5 + s, s, rainbow(3, 3));
    },
  },
};

/** The size buttons' faces (the Play scene's CHOOSE SIZE screen), painted ahead. */
export const SIZE_COLORS = [0x2f9a5a, 0xd08a1e, 0xc23a3a];
export const SIZE_SIZES = [{ w: 440, h: 104 }, { w: 360, h: 104 }];

/**
 * The HUD chips: little tray strips in the pixel look, square cornered, a hard ink edge, the tray's
 * cyan rim and its dark well, and a tiny rainbow tile in each top corner (in the end caps; the flat
 * run between them stretches cleanly). The square one is the pause button.
 */
const HUD_SKIN: HudSkin = {
  pad: 6,
  text: '#ffffff',
  caption: '#3ee6ff',
  chip(c, w, h, pad) {
    c.translate(pad, pad);
    w = Math.round(w); h = Math.round(h);
    c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(4, 4, w, h);
    c.fillStyle = INK; c.fillRect(0, 0, w, h);
    c.fillStyle = rgba(CYAN); c.fillRect(3, 3, w - 6, h - 6);
    c.fillStyle = rgba(TRAY); c.fillRect(6, 6, w - 12, h - 12);
    c.fillStyle = rgba(NAVY); c.fillRect(6, 6, w - 12, 3);
    const pip = (x: number, col: number): void => {
      c.fillStyle = rgba(col); c.fillRect(x, 8, 4, 4);
      c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(x, 8, 2, 1);
    };
    pip(8, 0xe8545a); pip(w - 12, 0x5dff7a);
  },
};

export const SLIDE_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: 0xe8545a, secondary: BLUE, board: NAVY, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#8fa0c8', accent: '#ffd23f',
    heading: '#3ee6ff', body: '#e6ecff', icon: 0xffffff, shade: 0x050812,
  },
  logo: {
    fill: ['#ffffff', '#bff6ff', '#3ee6ff'],
    outline: INK,
    outlineWidth: 0.16,
    rim: '#e8545a',
    depth: '#1a2a55',
    bevel: false,
    shadow: 'rgba(62,230,255,0.4)',
    size: 92,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: slideEmblem, size: 200, overlap: 0.22 },
  },
  skin: tilePainter,
  pieces: [
    ...SIZE_COLORS.flatMap((color) => SIZE_SIZES.map(({ w, h }) => ({ kind: 'button' as const, w, h, color }))),
  ],
  frame: { border: TILE_BORDER, notes: trayCard, vignette: 0.55, dim: 0.3 },
  overlays: { lose: '#ffd23f', win: '#5dff7a', titles: ['allSolved'] },
  hud: HUD_SKIN,
};
