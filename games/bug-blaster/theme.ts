// Bug Blaster's menu theme (src/core/menu-theme.ts): a night-garden arcade cabinet, in the game's
// own retro look (Press Start 2P, with the house's full-height Turkish İ, Ö and Ü in front of it)
// and colours: the first wave's red mushrooms and lime centipede, the spider's violet body and
// yellow legs, the player zone's cyan glow on the dark grid. The buttons are mushroom caps: a
// rounded pixel dome with cream spots, a lit top and a cream rim over dark gills (PLAY the red
// cap, the rest the spider's violet); hover and the chosen switch segment wear a yellow or lime
// rim. A strip of night soil with grass tufts and little pixel mushrooms in the six wave colours
// runs round the screen with the pixel spider in each corner, the how-to sits on a piece of the
// grid with the lit zone at its foot, and the pixel centipede curling over a mushroom, a bolt from
// the wand on its way up, stands behind the logo. Hard edges, no blur: every piece is painted once
// on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

export const RED = 0xd8301a, VIOLET = 0x4a2f9a, NIGHT = 0x0b0918, YELLOW = 0xffd23f, LIME = 0x5dff7a, CYAN = 0x3ee6ff;
const CREAM = 0xf3ead2;
export const INK = '#06040e';
export const WAVE_CAPS = ['#ec3013', '#3ee6ff', '#ffd23f', '#5dff7a', '#ff4fa3', '#8b5cff'];

export const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

// ------------------------------------------------------------------ pixel art

/** A mushroom: k outline, c cap, s spot, t stem, d gills. */
export const MUSH = [
  '...kkkkkk...',
  '..kccccsck..',
  '.kcssccccck.',
  'kccssccccsck',
  'kccccccsscck',
  'kcsccccsscck',
  'kkkkkkkkkkkk',
  '.kddddddddk.',
  '....kttk....',
  '....kttk....',
  '....kttk....',
  '...kkkkkk...',
];
/** The spider, top view: k outline, v body, l light, y legs, e eyes. */
export const SPIDER = [
  'y..........y',
  '.y...kk...y.',
  '..y.kvvk.y..',
  'yyykvllvkyyy',
  '...kvvvvk...',
  'yyykvvvvkyyy',
  '..ykevvekyy.',
  '.y..kkkk..y.',
  'y..........y',
];
const SEG = ['.kkkk.', 'kgggwk', 'kggggk', 'kggggk', 'kggggk', '.kkkk.'];
/** The centipede's head: feelers, two big eyes. */
const HEAD = ['k......k', '.k....k.', '..kkkk..', '.kggggk.', 'kgeggegk', 'kgpggpgk', 'kggggggk', '.kkkkkk.'];

export function sprite(c: CanvasRenderingContext2D, rows: string[], x: number, y: number, p: number, pal: Record<string, string>): void {
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    const col = pal[ch];
    if (!col) return;
    c.fillStyle = col;
    c.fillRect(Math.round(x + i * p), Math.round(y + j * p), Math.ceil(p), Math.ceil(p));
  }));
}

export const mushPal = (cap: string): Record<string, string> => ({ k: INK, c: cap, s: '#f3ead2', t: '#d8d0c0', d: '#7a6f60' });
export const SPIDER_PAL = { k: INK, v: '#8b5cff', l: '#b894ff', y: '#ffd23f', e: '#ec3013' };

/**
 * A mushroom-cap plate: the top corners rounded in three pixel steps (a dome), the bottom ones in
 * one. `u` is the step size.
 */
function cap(x: number, y: number, w: number, h: number, u: number): Path2D {
  const p = new Path2D();
  p.moveTo(x + 3 * u, y);
  p.lineTo(x + w - 3 * u, y); p.lineTo(x + w - 3 * u, y + u); p.lineTo(x + w - u, y + u); p.lineTo(x + w - u, y + 3 * u); p.lineTo(x + w, y + 3 * u);
  p.lineTo(x + w, y + h - u); p.lineTo(x + w - u, y + h - u); p.lineTo(x + w - u, y + h);
  p.lineTo(x + u, y + h); p.lineTo(x + u, y + h - u); p.lineTo(x, y + h - u);
  p.lineTo(x, y + 3 * u); p.lineTo(x + u, y + 3 * u); p.lineTo(x + u, y + u); p.lineTo(x + 3 * u, y + u);
  p.closePath();
  return p;
}

/** A plain plate with one pixel step on each corner. */
export function notch(x: number, y: number, w: number, h: number, u: number): Path2D {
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

/** The game's grid: dark cells with a faint line every `cell` px, from (x, y). */
function grid(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cell: number): void {
  c.fillStyle = rgba(NIGHT); c.fillRect(x, y, w, h);
  c.fillStyle = '#15122a';
  for (let gx = x; gx < x + w; gx += cell) c.fillRect(gx, y, 1, h);
  for (let gy = y; gy < y + h; gy += cell) c.fillRect(x, gy, w, 1);
}

// ------------------------------------------------------------------ the skin

/**
 * The mushroom cap: a flat face in the piece's colour inside a pixel dome and an ink outline, a
 * hard lit top edge, cream spots on the upper half, a cream rim and dark gills along the bottom; a
 * press swaps the light and sinks the face. Hover wears a yellow rim, the chosen switch segment a
 * lime one, a disabled cap is slate. The track is a slot of the grid with the zone's cyan line;
 * the board a dark grid panel.
 */
const capPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const u = Math.max(3, Math.min(8, Math.round(h / 12)));
  if (kind === 'track' || kind === 'board') {
    c.fillStyle = INK; c.fill(notch(-3, -3, w + 6, h + 6, u + 2));
    const face = notch(0, 0, w, h, u);
    c.save(); c.clip(face);
    grid(c, 0, 0, w, h, 20);
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(0, 0, w, 4);
    if (kind === 'track') { c.fillStyle = rgba(CYAN, 0.5); c.fillRect(0, h - 4, w, 2); }
    scanlines(c, 0, 0, w, h, 4, 0.2);
    c.restore();
    return;
  }
  const col = off ? 0x3b3950 : o.color;
  const dy = down ? 3 : 0;
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(cap(4, 7, w, h, u));
  c.fillStyle = INK; c.fill(cap(-3, -3 + dy, w + 6, h + 6, u + 1));
  const face = cap(0, dy, w, h, u);
  c.fillStyle = rgba(col); c.fill(face);
  c.save(); c.clip(face);
  const b = Math.max(3, Math.round(h * 0.07));
  const light = rgba(shadeColor(col, 0.4)), dark = rgba(shadeColor(col, -0.55));
  c.fillStyle = down ? dark : light; c.fillRect(0, dy, w, b);
  // the cap's rim and the gills under it
  const gill = Math.max(5, Math.round(h * 0.14));
  c.fillStyle = rgba(shadeColor(col, -0.18)); c.fillRect(0, dy + h * 0.55, w, h * 0.45 - gill);
  c.fillStyle = off ? '#5a586e' : rgba(CREAM, 0.85); c.fillRect(0, dy + h - gill - 3, w, 3);
  c.fillStyle = down ? light : dark; c.fillRect(0, dy + h - gill, w, gill);
  c.fillStyle = 'rgba(0,0,0,0.25)';
  for (let x = u * 2; x < w - u; x += u * 2) c.fillRect(x, dy + h - gill + 2, Math.max(1, u / 2), gill - 3);
  // cream spots, seeded by size so a button always looks the same
  if (!off && kind !== 'round' && h >= 40) {
    let s = (o.seed ^ (w * 7 + h * 13)) >>> 0;
    const r = (): number => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const n = Math.max(2, Math.min(6, Math.round(w / 90)));
    c.fillStyle = rgba(CREAM, 0.32);
    for (let i = 0; i < n; i++) {
      const sx = (i + 0.2 + r() * 0.6) * (w / n), sy = dy + b + 3 + r() * h * 0.3;
      const z = u * (r() < 0.5 ? 2 : 3);
      c.fillRect(sx - z / 2, sy, z, z - u); c.fillRect(sx - z / 2 + u / 2, sy - u / 2, z - u, z);
    }
  }
  scanlines(c, 0, dy, w, h, 4, 0.1);
  c.restore();
  if (over || on) {
    c.lineWidth = 5; c.strokeStyle = rgba(over ? P.trim : LIME); c.stroke(cap(-1.5, -1.5 + dy, w + 3, h + 3, u));
  }
};

/** The how-to card and the pause and result screens' card: a piece of the grid in a violet bezel. */
export const fieldCard: NotesPainter = (c, w, h) => {
  const u = 6;
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(notch(6, 10, w, h, u * 2));
  c.fillStyle = INK; c.fill(notch(0, 0, w, h, u * 2));
  c.fillStyle = rgba(VIOLET); c.fill(notch(4, 4, w - 8, h - 8, u * 2));
  c.fillStyle = rgba(shadeColor(VIOLET, 0.35)); c.fillRect(u * 3, 6, w - u * 6, 3);
  const screen = notch(12, 12, w - 24, h - 24, u);
  c.save(); c.clip(screen);
  grid(c, 12, 12, w - 24, h - 24, 24);
  c.fillStyle = 'rgba(6,4,14,0.55)'; c.fillRect(12, 12, w - 24, h - 24);
  // the lit player zone at its foot
  const zh = Math.min(46, h * 0.16);
  c.fillStyle = rgba(CYAN, 0.07); c.fillRect(12, h - 12 - zh, w - 24, zh);
  c.fillStyle = rgba(CYAN, 0.35); c.fillRect(12, h - 12 - zh, w - 24, 2);
  scanlines(c, 12, 12, w - 24, h - 24, 3, 0.3);
  c.restore();
  c.lineWidth = 2; c.strokeStyle = rgba(LIME, 0.55); c.stroke(notch(16, 16, w - 32, h - 32, u));
  // two mushrooms in the top corners
  sprite(c, MUSH, 26, 24, 2.5, mushPal('#ec3013'));
  sprite(c, MUSH, w - 26 - 30, 24, 2.5, mushPal('#5dff7a'));
};

/** The emblem: the pixel centipede curling over a big mushroom, its head coming down the right. */
export function centipedeEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  const halo = c.createRadialGradient(size / 2, size * 0.55, 6 * u, size / 2, size * 0.55, 100 * u);
  halo.addColorStop(0, 'rgba(93,255,122,0.34)'); halo.addColorStop(1, 'rgba(93,255,122,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  // the big mushroom in the middle
  const mp = 8.5 * u;
  sprite(c, MUSH, size / 2 - 6 * mp, size * 0.4, mp, mushPal('#ec3013'));
  // the centipede on an arc over it, from the lower left over the top to the head at the right
  const n = 7, R = 76 * u, ox = size / 2, oy = size * 0.64, sp = 7 * u;
  const at = (i: number): [number, number] => {
    const a = Math.PI * (1.0 + (i / (n - 1)) * 0.92);
    return [ox + Math.cos(a) * R, oy + Math.sin(a) * R];
  };
  for (let i = 0; i < n - 1; i++) {
    const [x, y] = at(i);
    c.fillStyle = INK; c.fillRect(x - 4.5 * sp, y + 0.5 * sp, 9 * sp, sp * 1.5);
    c.fillStyle = '#2a9e48'; c.fillRect(x - 4 * sp, y + 0.5 * sp, sp, 2 * sp); c.fillRect(x + 3 * sp, y + 0.5 * sp, sp, 2 * sp);
    sprite(c, SEG, x - 3 * sp, y - 3 * sp, sp, { k: INK, g: '#5dff7a', w: '#e8ffe8' });
  }
  const [hx, hy] = at(n - 1);
  sprite(c, HEAD, hx - 4 * sp, hy - 4 * sp, sp, { k: INK, g: '#8dff9f', e: '#ffffff', p: INK });
}

/** Round the screen: night soil with grass tufts and little mushrooms in the six wave colours. */
export const SOIL: BorderStyle = {
  thick: 20,
  inset: 6,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 0, len, thick);
    c.fillStyle = '#1d1430'; c.fillRect(0, 2, len, thick - 4);
    c.fillStyle = '#2b1f46'; for (let x = 7; x < len; x += 23) c.fillRect(x, 5 + (x % 3) * 3, 3, 3);
    // grass tufts along the inner side
    c.fillStyle = rgba(0x2a9e48);
    for (let x = 4; x < len; x += 12) { c.fillRect(x, thick - 5, 3, 3); c.fillRect(x + 4, thick - 8, 3, 6); }
    c.fillStyle = rgba(LIME, 0.8); c.fillRect(0, thick - 3, len, 1);
    let k = 0;
    for (let x = 60; x < len - 70; x += 120) {
      sprite(c, MUSH, x, 2, 1.35, mushPal(WAVE_CAPS[k++ % WAVE_CAPS.length]));
    }
  },
  corner: {
    size: 52,
    inset: 1,
    draw(c, size) {
      c.fillStyle = INK; c.fill(notch(0, 0, size, size, 8));
      c.fillStyle = rgba(VIOLET); c.fill(notch(3, 3, size - 6, size - 6, 6));
      c.fillStyle = rgba(NIGHT); c.fill(notch(7, 7, size - 14, size - 14, 4));
      sprite(c, SPIDER, (size - 36) / 2, (size - 27) / 2, 3, SPIDER_PAL);
    },
  },
};

export const BUG_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: RED, secondary: VIOLET, board: NIGHT, trim: YELLOW,
    label: '#ffffff', labelStroke: INK, muted: '#9a90c8', accent: '#ffd23f',
    heading: '#8dff9f', body: '#f1eefe', icon: 0xffffff, shade: 0x05030c,
  },
  logo: {
    fill: ['#fbffc8', '#c8ff4a', '#5dff7a', '#1f9e3c'],
    outline: INK,
    outlineWidth: 0.16,
    rim: '#ff4fa3',
    depth: '#2c0f44',
    bevel: false,
    shadow: 'rgba(139,92,255,0.55)',
    size: 96,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: centipedeEmblem, size: 230, overlap: 0.14 },
  },
  skin: capPainter,
  frame: { border: SOIL, notes: fieldCard, vignette: 0.5, dim: 0.18 },
  overlays: { lose: '#ff6a55', win: '#8dff9f' },
  // the HUD chips as little grid read-outs: a violet bezel with pixel corners, a lime line
  hud: {
    pad: 8,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      const u = Math.max(3, Math.round(h / 10));
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill(notch(2, 4, w, h, u));
      c.fillStyle = INK; c.fill(notch(-2, -2, w + 4, h + 4, u + 1));
      c.fillStyle = rgba(VIOLET); c.fill(notch(0, 0, w, h, u));
      c.fillStyle = 'rgba(8,6,20,0.94)'; c.fill(notch(3, 3, w - 6, h - 6, u - 1));
      c.fillStyle = rgba(LIME, 0.75); c.fillRect(u + 2, h - 5, w - 2 * u - 4, 2);
    },
    text: '#ffffff', caption: '#8dff9f',
  },
};
