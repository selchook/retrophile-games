// Block Drop's menu theme (src/core/menu-theme.ts): a candy-gem arcade cabinet at night, in the
// game's retro pixel look (Press Start 2P with the house's full-height Turkish İ, Ö and Ü in front
// of it) and the flavours of its first level's candy palette (pink, lilac, mint and butter; art.ts)
// with the well frame's neon violet. The buttons are glossy candy bars with a little gem set into
// each end (PLAY in pink, the rest lilac), sunk when pressed; hover and the chosen switch segment
// wear a gold rounded outline. A row of little cabinet lights runs round the screen with a cluster of three
// gems in each corner, the how-to sits on a panel of the dark glass well with four candies along
// its foot, and a candy piece falling onto a stack whose full row flashes stands behind the logo.
// Every piece is painted once on a canvas under the Ayvago intro.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { FLAVOUR, THEMES, paintGem } from './art';

const NIGHT = 0x0c0a24, GOLD = 0xffd23f, RIM = 0x8b5cff;
/** The first level's four candy flavours: pink, lilac, mint, butter. */
const CANDY = THEMES[0].candy;
const PINK = CANDY[0], LILAC = 0x7a5ad8;
const INK = '#0b0720';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/** Piece `p` (I J L O S T Z = 0..6) as a gem of the first level, its motif on it. */
function gem(c: CanvasRenderingContext2D, x: number, y: number, s: number, p: number): void {
  paintGem(c, x, y, s, CANDY[FLAVOUR[p]], p);
}

/** A strip of the dark glass well: smoked fill, faint cell squares, a neon violet rim in hard pixels. */
function well(c: CanvasRenderingContext2D, w: number, h: number, cell: number, rim = 3): void {
  c.fillStyle = INK; c.fillRect(-rim, -rim, w + 2 * rim, h + 2 * rim);
  c.fillStyle = rgba(RIM); c.fillRect(-rim, -rim, w + 2 * rim, h + 2 * rim);
  c.fillStyle = rgba(NIGHT); c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,255,255,0.035)';
  for (let y = 4; y + cell - 8 <= h; y += cell) for (let x = 4; x + cell - 8 <= w; x += cell) c.fillRect(x + 2, y + 2, cell - 8, cell - 8);
  c.fillStyle = 'rgba(255,255,255,0.1)';
  for (let y = cell; y < h - 2; y += cell) for (let x = cell; x < w - 2; x += cell) c.fillRect(x - 1, y - 1, 2, 2);
  c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(0, 0, w, 4); c.fillRect(0, 0, 4, h);
}

/** A glossy candy bar in `col`: a soft rounded slab lit from above, a gloss band along its top. */
function candyBar(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: number): void {
  const r = Math.min(h * 0.42, 26);
  rr(c, x, y, w, h, r); c.fillStyle = rgba(shadeColor(col, -0.62)); c.fill();
  const i = Math.max(2, h * 0.05);
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, rgba(shadeColor(col, 0.35))); g.addColorStop(0.5, rgba(col)); g.addColorStop(1, rgba(shadeColor(col, -0.3)));
  rr(c, x + i, y + i, w - 2 * i, h - 2 * i, r - i); c.fillStyle = g; c.fill();
  c.lineWidth = Math.max(1.5, h * 0.03); c.strokeStyle = rgba(shadeColor(col, 0.55), 0.6);
  rr(c, x + i * 2.2, y + i * 2.2, w - i * 4.4, h - i * 4.4, r - i * 2); c.stroke();
  rr(c, x + r * 0.6, y + h * 0.12, w - r * 1.2, h * 0.22, h * 0.11); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fill();
}

/**
 * The candy skin. Buttons are a glossy candy bar in their colour with a small candy gem set into
 * each end; plates and knobs are one gem. A press sinks the face. Hover and the chosen segment get
 * a gold rounded outline; a disabled piece is slate. The switch track and the boards are strips of
 * the dark well.
 */
const candyPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'track' || kind === 'board') {
    well(c, w, h, kind === 'track' ? Math.max(18, Math.round(h * 0.8)) : 40);
    return;
  }
  const col = off ? 0x5a5870 : o.color;
  const dy = down ? 4 : 0;
  const bh = h - 6, r = Math.min(bh * 0.42, 26);
  c.fillStyle = 'rgba(0,0,0,0.6)'; rr(c, 2, 7, w - 2, h - 5, r); c.fill();
  if (kind === 'button' && w > bh * 1.6) {
    candyBar(c, 0, dy, w, bh, col);
    const g = Math.round(bh * 0.42);
    if (w >= bh * 2.6) {
      paintGem(c, bh * 0.3, dy + (bh - g) / 2, g, shadeColor(col, 0.25), -1);
      paintGem(c, w - bh * 0.3 - g, dy + (bh - g) / 2, g, shadeColor(col, 0.25), -1);
    }
  } else {
    const s = Math.min(w, bh);
    paintGem(c, (w - s) / 2, dy + (bh - s) / 2, s, col, -1);
  }
  if (over || on) {
    c.lineWidth = 4; c.strokeStyle = rgba(over ? P.trim : GOLD);
    rr(c, -2, dy - 2, w + 4, bh + 4, r + 2); c.stroke();
  }
};

/** The how-to card and the pause and result screens' card: a panel of the dark well with four candies at its foot. */
const wellCard: NotesPainter = (c, w, h) => {
  c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(8, 10, w, h);
  // a stepped pixel frame: violet rim, ink edge, notched corners
  const n = 8;
  c.fillStyle = INK; c.fillRect(n, 0, w - 2 * n, h); c.fillRect(0, n, w, h - 2 * n);
  c.fillStyle = rgba(RIM);
  c.fillRect(n + 3, 3, w - 2 * n - 6, 4); c.fillRect(n + 3, h - 7, w - 2 * n - 6, 4);
  c.fillRect(3, n + 3, 4, h - 2 * n - 6); c.fillRect(w - 7, n + 3, 4, h - 2 * n - 6);
  for (const [x, y] of [[7, 7], [w - 11, 7], [7, h - 11], [w - 11, h - 11]]) c.fillRect(x, y, 4, 4);
  c.fillStyle = 'rgba(10,8,32,0.97)'; c.fillRect(10, 10, w - 20, h - 20);
  c.fillStyle = 'rgba(255,255,255,0.05)';
  for (let y = 30; y < h - 16; y += 40) for (let x = 30; x < w - 16; x += 40) { c.beginPath(); c.arc(x, y, 2, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(10, 10, w - 20, 4);
  // four candies along the bottom edge (the top edge carries the emblem)
  const b = 20, gap = 6, run = 4 * b + 3 * gap;
  [0, 5, 2, 3].forEach((p, i) => gem(c, (w - run) / 2 + i * (b + gap), h - b / 2 - 2, b, p));
};

/** The emblem: a candy S piece falling with speed streaks onto a stack whose full row flashes white. */
export function dropEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100, s = 11 * u;
  const halo = c.createRadialGradient(size / 2, size / 2, 4 * u, size / 2, size / 2, 50 * u);
  halo.addColorStop(0, 'rgba(255,122,184,0.4)'); halo.addColorStop(1, 'rgba(255,122,184,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  const x0 = 50 * u - 4 * s, y0 = 92 * u;
  // the stack: three rows of an 8-wide well, the middle one full and flashing white
  const rows = ['ZL..OOT.', '########', 'JJ.LLITT'];
  const idx: Record<string, number> = { I: 0, J: 1, L: 2, O: 3, S: 4, T: 5, Z: 6 };
  rows.forEach((row, r) => [...row].forEach((ch, k) => {
    if (ch === '.') return;
    const x = x0 + k * s, y = y0 - (3 - r) * s;
    if (ch === '#') { paintGem(c, x, y, s, 0xfff4d8, -1); return; }
    gem(c, x, y, s, idx[ch]);
  }));
  // the flash spilling out of the full row
  const fy = y0 - 2 * s + s / 2;
  c.fillStyle = 'rgba(255,230,140,0.9)';
  c.fillRect(x0 - 14 * u, fy - 1.5 * u, 12 * u, 3 * u); c.fillRect(x0 + 8 * s + 2 * u, fy - 1.5 * u, 12 * u, 3 * u);
  c.fillStyle = 'rgba(255,230,140,0.6)';
  c.fillRect(x0 - 20 * u, fy - 1 * u, 4 * u, 2 * u); c.fillRect(x0 + 8 * s + 16 * u, fy - 1 * u, 4 * u, 2 * u);
  // the falling S piece, lined up with the gap it will fill, and its streaks
  const tx = x0 + 2 * s, ty = 18 * u;
  const cells: Array<[number, number]> = [[1, 0], [2, 0], [0, 1], [1, 1]];
  c.fillStyle = rgba(PINK, 0.45);
  for (const k of [1, 2]) c.fillRect(tx + k * s + 3 * u, ty - 14 * u, s - 6 * u, 12 * u);
  c.fillStyle = 'rgba(255,255,255,0.55)';
  for (const k of [1, 2]) c.fillRect(tx + k * s + 4.5 * u, ty - 22 * u, 2 * u, 6 * u);
  for (const [cx, cy] of cells) gem(c, tx + cx * s, ty + cy * s, s, 4);
}

/** Round the screen: a row of cabinet lights (alternating pink and cyan) on a dark rail, three candies in each corner. */
const LIGHT_BORDER: BorderStyle = {
  thick: 14,
  inset: 8,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 2, len, thick - 4);
    c.fillStyle = rgba(RIM, 0.75); c.fillRect(0, thick / 2 - 1, len, 2);
    const step = 36;
    for (let x = step / 2, k = 0; x < len; x += step, k++) {
      const col = k % 2 ? 0x3ee6ff : 0xff4fa3;
      c.fillStyle = INK; c.fillRect(Math.round(x - 6), 1, 12, thick - 2);
      c.fillStyle = rgba(col); c.fillRect(Math.round(x - 4), 3, 8, thick - 6);
      c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillRect(Math.round(x - 3), 4, 3, 3);
    }
  },
  corner: {
    size: 60,
    inset: 4,
    draw(c, size) {
      // a cluster of three candies hugging the corner
      const s = size / 2.2;
      gem(c, 0, 0, s, 3);
      gem(c, s * 1.05, 0, s * 0.8, 0);
      gem(c, 0, s * 1.05, s * 0.8, 2);
    },
  },
};

/**
 * The HUD chips (and the pause button), in the game's pixel look: a pane of the dark glass well
 * in a hard 3 px neon-violet rim, a flat candy-pink line along its top ending in a mint and a
 * butter pixel, and a hard 3 px drop shadow. Square corners and flat fills only; the two pixels
 * sit in the end caps, the rest runs plain.
 */
const HUD_SKIN: HudSkin = {
  pad: 4,
  font: 'Ayvago Pixel TR", "Press Start 2P',
  weight: 'normal',
  text: '#ffffff',
  caption: '#ffd23f',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    c.fillStyle = 'rgba(0,0,0,0.7)'; c.fillRect(3, 3, w - 3, h - 3);
    c.fillStyle = rgba(RIM); c.fillRect(0, 0, w - 3, h - 3);
    c.fillStyle = rgba(NIGHT, 0.95); c.fillRect(3, 3, w - 9, h - 9);
    c.fillStyle = rgba(PINK); c.fillRect(3, 3, w - 9, 3);
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(3, h - 9, w - 9, 3);
    // a mint and a butter pixel in the top corners, clear of the readout
    c.fillStyle = rgba(CANDY[2]); c.fillRect(3, 3, 3, 3);
    c.fillStyle = rgba(CANDY[3]); c.fillRect(w - 9, 3, 3, 3);
    c.restore();
  },
};

export const BLOCK_DROP_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: PINK, secondary: LILAC, board: NIGHT, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#a99ad8', accent: '#ffd23f',
    heading: '#ff8ac8', body: '#eee8ff', icon: 0xffffff, shade: 0x05031a,
  },
  logo: {
    fill: ['#fff4fa', '#ffb8da', '#ff5fa2'],
    outline: INK,
    outlineWidth: 0.16,
    rim: '#8b5cff',
    depth: '#2c1470',
    bevel: false,
    shadow: 'rgba(255,95,162,0.5)',
    size: 84,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: dropEmblem, size: 200, overlap: 0.2 },
  },
  skin: candyPainter,
  frame: { border: LIGHT_BORDER, notes: wellCard, vignette: 0.5, dim: 0.38 },
  overlays: { lose: '#ff8ac8', win: '#5dff7a' },
  hud: HUD_SKIN,
};
