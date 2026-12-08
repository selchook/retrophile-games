// Alien Invaders' menu theme (src/core/menu-theme.ts): an arcade cabinet in its attract mode, in
// the game's own retro look (Press Start 2P, with the house's full-height Turkish İ, Ö and Ü in
// front of it) and colours: the bunkers' phosphor green, the fleet's orange, blue and green rows,
// the mystery UFO's pink and the gold of the level banners on a deep-space violet. The buttons are
// chunky cabinet keys with stepped pixel corners, hard bevels and CRT scan lines (PLAY a green
// phosphor key, the rest violet), hover and the chosen switch segment wear a gold or green rim; a
// marquee of marching pixel invaders runs round the screen with the mystery UFO in each corner, the
// how-to glows on a CRT screen in its bezel, and a pixel invader over a bunker, hit by the laser
// base's shot, stands behind the logo. Hard edges, no blur: every piece is painted once on a
// canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

export const GREEN = 0x27a844, PHOSPHOR = 0x5dff7a, VIOLET = 0x3a2c7c, SPACE = 0x0c0a1e, GOLD = 0xffd23f;
export const ORANGE = 0xec7a2c, BLUE = 0x3e9ec4, ROWGREEN = 0x6fa35a, PINK = 0xff4fa3;
export const INK = '#06040f';

export const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

// ------------------------------------------------------------------ pixel art

export const CRAB = [
  ['..k.....k..', '...k...k...', '..kkkkkkk..', '.kk.kkk.kk.', 'kkkkkkkkkkk', 'k.kkkkkkk.k', 'k.k.....k.k', '...kk.kk...'],
  ['..k.....k..', 'k..k...k..k', 'k.kkkkkkk.k', 'kkk.kkk.kkk', 'kkkkkkkkkkk', '.kkkkkkkkk.', '..k.....k..', '.k.......k.'],
];
const SQUID = [
  ['...kk...', '..kkkk..', '.kkkkkk.', 'kk.kk.kk', 'kkkkkkkk', '..k..k..', '.k.kk.k.', 'k.k..k.k'],
  ['...kk...', '..kkkk..', '.kkkkkk.', 'kk.kk.kk', 'kkkkkkkk', '.k.kk.k.', 'k......k', '.k....k.'],
];
export const UFO = ['.....kkkkkk.....', '...kkkkkkkkkk...', '..kkkkkkkkkkkk..', '.kk.kk.kk.kk.kk.', 'kkkkkkkkkkkkkkkk', '..kkk..kk..kkk..', '...k........k...'];

/** Draws a pixel sprite (rows of 'k' and '.') with `p` px cells, its top-left at (x, y). */
export function sprite(c: CanvasRenderingContext2D, rows: string[], x: number, y: number, p: number, color: string): void {
  c.fillStyle = color;
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === 'k') c.fillRect(x + i * p, y + j * p, p, p); }));
}

/** The game's bunker (the same 15 x 10 cells, an arch underneath) with `p` px cells. */
export function bunker(c: CanvasRenderingContext2D, x: number, y: number, p: number, bite = false): void {
  const W = 15, H = 10;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const corner = (j === 0 && (i < 3 || i > W - 4)) || (j === 1 && (i < 2 || i > W - 3)) || (j === 2 && (i < 1 || i > W - 2));
    const arch = j >= 6 && i >= 4 && i <= W - 5 && !(j === 6 && (i === 4 || i === W - 5));
    const bitten = bite && ((j <= 1 && i >= 9 && i <= 11) || (j === 2 && i === 10));
    if (corner || arch || bitten) continue;
    c.fillStyle = j < 2 ? '#8dff9f' : '#5dff7a';
    c.fillRect(x + i * p, y + j * p, p, p);
  }
}

/** A rectangle with stepped pixel corners of `k` px. */
export function chamfer(x: number, y: number, w: number, h: number, k: number): Path2D {
  const p = new Path2D(), s = k / 2;
  p.moveTo(x + k, y); p.lineTo(x + w - k, y); p.lineTo(x + w - k, y + s); p.lineTo(x + w - s, y + s); p.lineTo(x + w - s, y + k); p.lineTo(x + w, y + k);
  p.lineTo(x + w, y + h - k); p.lineTo(x + w - s, y + h - k); p.lineTo(x + w - s, y + h - s); p.lineTo(x + w - k, y + h - s); p.lineTo(x + w - k, y + h);
  p.lineTo(x + k, y + h); p.lineTo(x + k, y + h - s); p.lineTo(x + s, y + h - s); p.lineTo(x + s, y + h - k); p.lineTo(x, y + h - k);
  p.lineTo(x, y + k); p.lineTo(x + s, y + k); p.lineTo(x + s, y + s); p.lineTo(x + k, y + s); p.closePath();
  return p;
}

/** CRT scan lines over the current clip: a dark line every `gap` px. */
export function scanlines(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, gap: number, a: number): void {
  c.fillStyle = `rgba(0,0,0,${a})`;
  for (let yy = y + gap - 1; yy < y + h; yy += gap) c.fillRect(x, yy, w, 1);
}

// ------------------------------------------------------------------ the skin

/**
 * The cabinet key: a face in the piece's colour inside stepped pixel corners and an ink outline,
 * with a hard bevel (light top and left bands, dark bottom and right) and scan lines; a press
 * inverts the bevel and sinks the face. Hover wears a gold rim, the chosen switch segment a green
 * phosphor one, a disabled key is slate. Wide keys carry a ghost invader at the left end. The
 * track is a dark slot of screen with a green line; the board a CRT panel.
 */
const cabinetPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const k = Math.max(6, Math.min(14, Math.round(h * 0.16)));
  if (kind === 'track' || kind === 'board') {
    c.fillStyle = INK; c.fill(chamfer(-3, -3, w + 6, h + 6, k + 2));
    const face = chamfer(0, 0, w, h, k);
    c.fillStyle = rgba(kind === 'track' ? 0x07051a : SPACE); c.fill(face);
    c.save(); c.clip(face);
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(0, 0, w, 5); c.fillRect(0, 0, 4, h);
    c.fillStyle = rgba(PHOSPHOR, 0.55); c.fillRect(0, h - 3, w, 3);
    scanlines(c, 0, 0, w, h, 4, 0.25);
    c.restore();
    return;
  }
  const col = off ? 0x3a3d5a : o.color;
  const dy = down ? 3 : 0;
  // the drop under the key and its outline
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(chamfer(3, 7, w, h, k));
  c.fillStyle = INK; c.fill(chamfer(-3, -3 + dy, w + 6, h + 6, k + 2));
  const face = chamfer(0, dy, w, h, k);
  c.fillStyle = rgba(col); c.fill(face);
  c.save(); c.clip(face);
  const b = Math.max(4, Math.round(h * 0.08));
  const light = rgba(shadeColor(col, 0.42)), dark = rgba(shadeColor(col, -0.5));
  c.fillStyle = down ? dark : light; c.fillRect(0, dy, w, b); c.fillRect(0, dy, b, h);
  c.fillStyle = down ? light : dark; c.fillRect(0, dy + h - b - 2, w, b + 2); c.fillRect(w - b, dy, b, h);
  if (!off) {
    // a lit band under the top bevel, as on a backlit arcade key
    c.fillStyle = rgba(shadeColor(col, 0.2)); c.fillRect(b + 4, dy + b + 3, w - 2 * b - 8, 3);
    if (kind === 'button' && w >= 260 && h >= 70) {
      const p = Math.round(h / 30);
      sprite(c, CRAB[0], b + 14, dy + (h - 8 * p) / 2, p, rgba(shadeColor(col, -0.35), 0.8));
    }
  }
  scanlines(c, 0, dy, w, h, 4, 0.1);
  c.restore();
  if (over || on) {
    c.lineWidth = 5; c.strokeStyle = rgba(over ? P.trim : PHOSPHOR); c.stroke(chamfer(-1.5, -1.5 + dy, w + 3, h + 3, k + 1));
  }
};

/** The how-to card and the pause and result screens' card: a CRT screen in its cabinet bezel. */
export const crtCard: NotesPainter = (c, w, h) => {
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(chamfer(6, 10, w, h, 18));
  c.fillStyle = INK; c.fill(chamfer(0, 0, w, h, 18));
  c.fillStyle = rgba(0x2a2152); c.fill(chamfer(4, 4, w - 8, h - 8, 16));
  c.fillStyle = rgba(0x4a3c96); c.fillRect(14, 6, w - 28, 3);
  const screen = chamfer(12, 12, w - 24, h - 24, 12);
  c.fillStyle = 'rgba(7,5,20,0.97)'; c.fill(screen);
  c.save(); c.clip(screen);
  const glow = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h) * 0.6);
  glow.addColorStop(0, rgba(PHOSPHOR, 0.07)); glow.addColorStop(1, rgba(PHOSPHOR, 0));
  c.fillStyle = glow; c.fillRect(12, 12, w - 24, h - 24);
  scanlines(c, 12, 12, w - 24, h - 24, 3, 0.35);
  c.restore();
  c.lineWidth = 2; c.strokeStyle = rgba(PHOSPHOR, 0.7); c.stroke(chamfer(15, 15, w - 30, h - 30, 10));
  // a little invader in the top corners, as on a marquee (the text keeps the rest of the screen)
  sprite(c, CRAB[0], 24, 22, 2, rgba(ORANGE, 0.9));
  sprite(c, CRAB[1], w - 24 - 22, 22, 2, rgba(BLUE, 0.9));
};

/** The emblem: a pixel invader over the game's bunker, hit by the laser base's shot. */
export function invaderEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  const halo = c.createRadialGradient(size / 2, size * 0.36, 6 * u, size / 2, size * 0.4, 100 * u);
  halo.addColorStop(0, 'rgba(93,255,122,0.4)'); halo.addColorStop(1, 'rgba(93,255,122,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  const p = Math.round(10 * u), iw = 11 * p, ix = Math.round((size - iw) / 2), iy = Math.round(18 * u);
  // the invader, outlined in ink
  for (const [ox, oy] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) sprite(c, CRAB[0], ix + ox * u, iy + oy * u, p, INK);
  sprite(c, CRAB[0], ix, iy, p, rgba(ORANGE));
  c.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 11; i++) if (CRAB[0][0][i] === 'k' || CRAB[0][2][i] === 'k') c.fillRect(ix + i * p, iy + (CRAB[0][0][i] === 'k' ? 0 : 2) * p, p, Math.round(p * 0.35));
  // the shot rising into it, and the spark where it hits
  const sx = Math.round(size / 2 - 2 * u), top = iy + 8 * p + 4 * u;
  c.fillStyle = INK; c.fillRect(sx - 3 * u, top, 10 * u, 62 * u);
  c.fillStyle = '#7fd8ff'; c.fillRect(sx, top + 2 * u, 4 * u, 58 * u);
  c.fillStyle = '#ffffff'; c.fillRect(sx + u, top + 2 * u, 2 * u, 16 * u);
  c.fillStyle = '#ffd23f';
  for (const [dx, dy] of [[-14, -4], [14, -4], [-8, -12], [8, -12], [0, -16]]) c.fillRect(sx + dx * u, top + dy * u, 4 * u, 4 * u);
  // a bomb falling to the side and the bunker below
  c.fillStyle = rgba(0xec3013); for (const [dx, dy] of [[0, 0], [4, 4], [0, 8], [4, 12]]) c.fillRect(size * 0.2 + dx * u, iy + 9 * p + dy * u, 4 * u, 4 * u);
  const bp = Math.round(6 * u), bx = Math.round((size - 15 * bp) / 2), by = Math.round(size - 10 * bp - 8 * u);
  c.fillStyle = INK; c.fillRect(bx - 3 * u, by - 3 * u, 15 * bp + 6 * u, 10 * bp + 6 * u);
  bunker(c, bx, by, bp, true);
}

/** Round the screen: a marquee of marching pixel invaders in the fleet's row colours. */
export const MARQUEE: BorderStyle = {
  thick: 24,
  inset: 6,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 0, len, thick);
    c.fillStyle = rgba(0x1c1640); c.fillRect(0, 2, len, thick - 4);
    c.fillStyle = rgba(PHOSPHOR, 0.75); c.fillRect(0, thick - 3, len, 2);
    const cols = [ORANGE, BLUE, ROWGREEN];
    for (let x = 14, k = 0; x < len - 30; x += 46, k++) {
      const squid = k % 4 === 3;
      const rows = squid ? SQUID[k % 2] : CRAB[k % 2];
      sprite(c, rows, x + (squid ? 3 : 0), 3, 2, rgba(squid ? PINK : cols[k % 3]));
    }
  },
  corner: {
    size: 52,
    inset: 2,
    draw(c, size) {
      c.fillStyle = INK; c.fill(chamfer(0, 0, size, size, 10));
      c.fillStyle = rgba(VIOLET); c.fill(chamfer(3, 3, size - 6, size - 6, 8));
      c.fillStyle = rgba(0x1c1640); c.fill(chamfer(7, 7, size - 14, size - 14, 6));
      c.lineWidth = 2; c.strokeStyle = rgba(GOLD); c.stroke(chamfer(7, 7, size - 14, size - 14, 6));
      sprite(c, UFO, (size - 32) / 2, (size - 14) / 2, 2, rgba(PINK));
    },
  },
};

export const INVADERS_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: GREEN, secondary: VIOLET, board: SPACE, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#8a86c0', accent: '#ffd23f',
    heading: '#5dff7a', body: '#e8ffe9', icon: 0xffffff, shade: 0x05040c,
  },
  logo: {
    fill: ['#f4fff2', '#8dff9f', '#2fd04f'],
    outline: INK,
    outlineWidth: 0.16,
    rim: '#3e9ec4',
    depth: '#0f3a18',
    bevel: false,
    shadow: 'rgba(93,255,122,0.45)',
    size: 96,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: invaderEmblem, size: 210, overlap: 0.2 },
  },
  skin: cabinetPainter,
  frame: { border: MARQUEE, notes: crtCard, vignette: 0.5, dim: 0.35 },
  // the HUD chips as little cabinet screens: stepped corners, a violet bezel, a phosphor line
  hud: {
    pad: 8,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill(chamfer(2, 4, w, h, 8));
      c.fillStyle = INK; c.fill(chamfer(-2, -2, w + 4, h + 4, 9));
      c.fillStyle = rgba(0x2a2152); c.fill(chamfer(0, 0, w, h, 8));
      c.fillStyle = 'rgba(7,5,20,0.92)'; c.fill(chamfer(3, 3, w - 6, h - 6, 6));
      c.fillStyle = rgba(PHOSPHOR, 0.8); c.fillRect(8, h - 5, w - 16, 2);
    },
    text: '#ffffff', caption: '#8dff9f',
  },
  overlays: { lose: '#ff5a4a', win: '#5dff7a', titles: ['invaded'] },
};
