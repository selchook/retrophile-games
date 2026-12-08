// Tank Arena's menu theme (src/core/menu-theme.ts): a desert war-games arcade cabinet in the game's
// own retro look (Press Start 2P, with the house's full-height Turkish İ, Ö and Ü in front of it)
// and colours: the arena's sand, the sandbags' khaki, olive armour, the red barrels' warning orange
// and the player's blue tank. The buttons are riveted armour plates with stepped pixel corners and
// a hard bevel (PLAY a blaze-orange plate with hazard stripes at both ends, the rest olive drab);
// the switches run in a tread slot; a tank tread rolls round the screen with a pixel tank in each
// corner; the how-to is a field briefing on a dark map board with its grid; and a pixel tank firing
// over sandbags, in a gun sight, stands behind the logo. Hard edges, no blur: every piece is painted
// once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

const BLAZE = 0xe0702a, OLIVE = 0x5b6b2f, STEEL = 0x2b2e26, SAND = 0xd8c48e, GOLD = 0xffd23f;
const KHAKI = 0xa8865a, BLUE = 0x2ea3dd, MAP = 0x1d2416;
const INK = '#14130c';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

// ------------------------------------------------------------------ pixel art

/** The blue tank seen from above, barrel up: t treads, h hull, c turret, g gun, l light. */
const TANK = [
  '......g......',
  '......g......',
  '......g......',
  '......g......',
  'ttt...g...ttt',
  'ttthhhghhhttt',
  'ttthhcgchhttt',
  'ttthcclcchttt',
  'ttthccccchttt',
  'ttthcccccbttt',
  'ttthhcccbhttt',
  'ttthhhhhhhttt',
  'ttthhhhhhhttt',
  'ttthhhhhhhttt',
  'ttt.......ttt',
];
const TANK_COLORS: Record<string, string> = { t: '#2b2b2b', h: rgba(BLUE), c: '#5cc8f0', g: '#1c5d80', l: '#d8f4ff', b: '#1f7fb0' };

/** Draws a pixel sprite from rows of keys in `colors` with `p` px cells, its top-left at (x, y). */
function sprite(c: CanvasRenderingContext2D, rows: string[], x: number, y: number, p: number, colors: Record<string, string>): void {
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    const col = colors[ch];
    if (!col) return;
    c.fillStyle = col;
    c.fillRect(x + i * p, y + j * p, p, p);
  }));
}

/** Tread links: a dark run with lighter pads every few px (vertical when `up`). */
function tread(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, p: number): void {
  c.fillStyle = '#2b2b2b'; c.fillRect(x, y, w, h);
  c.fillStyle = '#4a4a44';
  for (let k = 0; k < w; k += p * 3) c.fillRect(x + k, y + p, p * 2, h - 2 * p);
  c.fillStyle = '#6a6a5e';
  for (let k = 0; k < w; k += p * 3) c.fillRect(x + k, y + p, p * 2, p);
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

/** Square pixel rivets at the four inner corners of a w x h plate. */
function rivets(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, inset: number, r: number, col: number): void {
  for (const [rx, ry] of [[x + inset, y + inset], [x + w - inset - r, y + inset], [x + inset, y + h - inset - r], [x + w - inset - r, y + h - inset - r]]) {
    c.fillStyle = INK; c.fillRect(rx - 1, ry - 1, r + 2, r + 2);
    c.fillStyle = rgba(shadeColor(col, 0.45)); c.fillRect(rx, ry, r, r);
    c.fillStyle = rgba(shadeColor(col, -0.35)); c.fillRect(rx + r / 2, ry + r / 2, r / 2, r / 2);
  }
}

// ------------------------------------------------------------------ the skin

/**
 * The armour plate: a face in the piece's colour inside stepped pixel corners and an ink outline,
 * a hard bevel (light top and left bands, dark bottom and right) and rivets in its corners; PLAY's
 * blaze-orange plate wears yellow-and-black hazard stripes at both ends. A press inverts the bevel
 * and sinks it; hover wears a gold rim, the chosen switch segment a sand one; a disabled plate is
 * bare steel. The track is a slot of tank tread; the board (and the Ayvago logo's plate) dark steel.
 */
const armourPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const k = Math.max(6, Math.min(14, Math.round(h * 0.16)));
  if (kind === 'track') {
    c.fillStyle = INK; c.fill(chamfer(-3, -3, w + 6, h + 6, k + 2));
    const face = chamfer(0, 0, w, h, k);
    c.save(); c.clip(face);
    tread(c, 0, 0, w, h, 4);
    c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(0, 4, w, h - 8);
    c.restore();
    return;
  }
  if (kind === 'board' || (kind === 'plate' && o.color === P.board)) {
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill(chamfer(3, 7, w, h, k));
    c.fillStyle = INK; c.fill(chamfer(-3, -3, w + 6, h + 6, k + 2));
    const face = chamfer(0, 0, w, h, k);
    c.fillStyle = rgba(STEEL); c.fill(face);
    c.save(); c.clip(face);
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(0, 0, w, 3); c.fillRect(0, 0, 3, h);
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(0, h - 4, w, 4); c.fillRect(w - 3, 0, 3, h);
    c.restore();
    if (h >= 40) rivets(c, 0, 0, w, h, 7, 4, STEEL);
    return;
  }
  const col = off ? 0x55584c : o.color;
  const dy = down ? 3 : 0;
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(chamfer(3, 7, w, h, k));
  c.fillStyle = INK; c.fill(chamfer(-3, -3 + dy, w + 6, h + 6, k + 2));
  const face = chamfer(0, dy, w, h, k);
  c.fillStyle = rgba(col); c.fill(face);
  c.save(); c.clip(face);
  const b = Math.max(4, Math.round(h * 0.08));
  // hazard stripes at both ends of the PLAY plate
  if (!off && col === BLAZE && kind === 'button' && w >= 200) {
    const sw = Math.min(h * 0.9, w * 0.14);
    for (const x0 of [0, w - sw]) {
      c.save(); c.beginPath(); c.rect(x0, dy, sw, h); c.clip();
      c.fillStyle = '#1a1a14'; c.fillRect(x0, dy, sw, h);
      c.fillStyle = '#f2c230';
      for (let s = -h; s < sw + h; s += 16) { c.beginPath(); c.moveTo(x0 + s, dy + h); c.lineTo(x0 + s + 8, dy + h); c.lineTo(x0 + s + 8 + h, dy); c.lineTo(x0 + s + h, dy); c.closePath(); c.fill(); }
      c.restore();
    }
  }
  const light = rgba(shadeColor(col, 0.4)), dark = rgba(shadeColor(col, -0.5));
  c.fillStyle = down ? dark : light; c.fillRect(0, dy, w, b); c.fillRect(0, dy, b, h);
  c.fillStyle = down ? light : dark; c.fillRect(0, dy + h - b - 2, w, b + 2); c.fillRect(w - b, dy, b, h);
  if (!off) { c.fillStyle = rgba(shadeColor(col, 0.18)); c.fillRect(b + 4, dy + b + 3, w - 2 * b - 8, 3); }
  // a plate's weld seam: a faint dotted line under the face
  c.fillStyle = 'rgba(0,0,0,0.12)';
  for (let x = b + 6; x < w - b - 6; x += 8) c.fillRect(x, dy + h - b - 8, 4, 2);
  c.restore();
  if (kind !== 'round' && h >= 44 && w >= 80) rivets(c, 0, dy, w, h, b + 3, 4, col);
  if (over || on) {
    c.lineWidth = 5; c.strokeStyle = rgba(over ? P.trim : SAND); c.stroke(chamfer(-1.5, -1.5 + dy, w + 3, h + 3, k + 1));
  }
};

/** The how-to card and the pause and result screens' card: a field map on a dark board in a steel bezel. */
const mapCard: NotesPainter = (c, w, h) => {
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(chamfer(6, 10, w, h, 18));
  c.fillStyle = INK; c.fill(chamfer(0, 0, w, h, 18));
  c.fillStyle = rgba(OLIVE); c.fill(chamfer(4, 4, w - 8, h - 8, 16));
  c.fillStyle = rgba(shadeColor(OLIVE, 0.35)); c.fillRect(14, 6, w - 28, 3);
  c.fillStyle = rgba(shadeColor(OLIVE, -0.45)); c.fillRect(14, h - 9, w - 28, 3);
  const map = chamfer(12, 12, w - 24, h - 24, 12);
  c.fillStyle = rgba(MAP, 0.97); c.fill(map);
  c.save(); c.clip(map);
  // the map grid, a contour and a dashed route
  c.fillStyle = rgba(SAND, 0.07);
  for (let x = 12; x < w; x += 32) c.fillRect(x, 12, 2, h);
  for (let y = 12; y < h; y += 32) c.fillRect(12, y, w, 2);
  c.strokeStyle = rgba(SAND, 0.08); c.lineWidth = 2;
  c.beginPath(); c.ellipse(w * 0.82, h * 0.7, w * 0.12, h * 0.22, 0.3, 0, Math.PI * 2); c.stroke();
  c.beginPath(); c.ellipse(w * 0.82, h * 0.7, w * 0.07, h * 0.13, 0.3, 0, Math.PI * 2); c.stroke();
  c.restore();
  c.lineWidth = 2; c.strokeStyle = rgba(SAND, 0.55); c.stroke(chamfer(15, 15, w - 30, h - 30, 10));
  rivets(c, 0, 0, w, h, 5, 4, OLIVE);
  // a little blue tank and a red X in the top corners, as on a battle plan
  sprite(c, TANK, 24, 22, 2, TANK_COLORS);
  c.fillStyle = '#ec3013';
  for (let i = 0; i < 7; i++) { c.fillRect(w - 46 + i * 3, 24 + i * 3, 4, 4); c.fillRect(w - 46 + (6 - i) * 3, 24 + i * 3, 4, 4); }
};

/** The emblem: the blue tank firing over a sandbag wall, in a gun sight. */
export function tankEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200, m = size / 2;
  const halo = c.createRadialGradient(m, m * 0.9, 6 * u, m, m, 100 * u);
  halo.addColorStop(0, 'rgba(224,112,42,0.45)'); halo.addColorStop(1, 'rgba(224,112,42,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  // the gun sight: a stepped ring and ticks
  const ring = Math.round(4 * u);
  c.fillStyle = INK;
  for (let a = 0; a < 64; a++) {
    const t = (a / 64) * Math.PI * 2;
    c.fillRect(Math.round(m + Math.cos(t) * 88 * u) - ring, Math.round(m + Math.sin(t) * 88 * u) - ring, ring * 2 + 2, ring * 2 + 2);
  }
  c.fillStyle = rgba(SAND);
  for (let a = 0; a < 64; a++) {
    const t = (a / 64) * Math.PI * 2;
    c.fillRect(Math.round(m + Math.cos(t) * 88 * u) - ring / 2, Math.round(m + Math.sin(t) * 88 * u) - ring / 2, ring + 1, ring + 1);
  }
  for (const [dx, dy, w, h] of [[-100, -3, 26, 6], [74, -3, 26, 6], [-3, -100, 6, 26], [-3, 74, 6, 26]]) {
    c.fillStyle = INK; c.fillRect(m + (dx - 2) * u, m + (dy - 2) * u, (w + 4) * u, (h + 4) * u);
    c.fillStyle = rgba(SAND); c.fillRect(m + dx * u, m + dy * u, w * u, h * u);
  }
  // the tank, outlined in ink, barrel up, and its muzzle flash
  const p = Math.round(9 * u), tx = Math.round(m - 6.5 * p), ty = Math.round(m - 6 * p);
  const ink: Record<string, string> = {};
  for (const k of Object.keys(TANK_COLORS)) ink[k] = INK;
  for (const [ox, oy] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) sprite(c, TANK, tx + ox * u, ty + oy * u, p, ink);
  sprite(c, TANK, tx, ty, p, TANK_COLORS);
  c.fillStyle = '#ffd23f';
  for (const [dx, dy] of [[0, -2], [-2, -1], [2, -1], [-1, -3], [1, -3], [0, -4]]) c.fillRect(m - p / 2 + dx * p * 0.7, ty + dy * p * 0.8, p * 0.8, p * 0.8);
  c.fillStyle = '#ffffff'; c.fillRect(m - p * 0.3, ty - 2.2 * p, p * 0.6, p * 0.6);
  // the sandbag wall in front
  const bw = 30 * u, bh = 15 * u, by = size - 40 * u;
  for (let row = 0; row < 2; row++) for (let i = 0; i < 5 - row; i++) {
    const bx = m - (5 - row) * bw / 2 + i * bw, yy = by - row * bh;
    c.fillStyle = INK; c.fillRect(bx - 2 * u, yy - 2 * u, bw + 2 * u, bh + 4 * u);
    c.fillStyle = rgba(KHAKI); c.fillRect(bx, yy, bw - 2 * u, bh);
    c.fillStyle = rgba(shadeColor(KHAKI, 0.3)); c.fillRect(bx, yy, bw - 2 * u, 3 * u);
    c.fillStyle = rgba(shadeColor(KHAKI, -0.35)); c.fillRect(bx, yy + bh - 3 * u, bw - 2 * u, 3 * u);
  }
}

/** Round the screen: a tank tread, a pixel tank on a steel plate in each corner. */
const TREADS: BorderStyle = {
  thick: 20,
  inset: 6,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 0, len, thick);
    tread(c, 0, 2, len, thick - 4, 3);
    c.fillStyle = rgba(BLAZE, 0.8); c.fillRect(0, thick - 3, len, 2);
  },
  corner: {
    size: 54,
    inset: 2,
    draw(c, size) {
      c.fillStyle = INK; c.fill(chamfer(0, 0, size, size, 10));
      c.fillStyle = rgba(OLIVE); c.fill(chamfer(3, 3, size - 6, size - 6, 8));
      c.fillStyle = rgba(STEEL); c.fill(chamfer(7, 7, size - 14, size - 14, 6));
      c.lineWidth = 2; c.strokeStyle = rgba(GOLD); c.stroke(chamfer(7, 7, size - 14, size - 14, 6));
      sprite(c, TANK, (size - 26) / 2, (size - 30) / 2, 2, TANK_COLORS);
    },
  },
};

export const ARENA_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: BLAZE, secondary: OLIVE, board: STEEL, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#b9b08a', accent: '#ffd23f',
    heading: '#f2c14e', body: '#f3ead0', icon: 0xffffff, shade: 0x0c0b06,
  },
  logo: {
    fill: ['#fff4d0', '#f2c14e', '#d9822b'],
    outline: INK,
    outlineWidth: 0.16,
    rim: '#5b6b2f',
    depth: '#3d2a10',
    bevel: false,
    shadow: 'rgba(224,112,42,0.4)',
    size: 96,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: tankEmblem, size: 200, overlap: 0.18 },
  },
  skin: armourPainter,
  frame: { border: TREADS, notes: mapCard, vignette: 0.6, dim: 0.42 },
  // the HUD chips as little steel plates with an orange line
  hud: {
    pad: 8,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill(chamfer(2, 4, w, h, 8));
      c.fillStyle = INK; c.fill(chamfer(-2, -2, w + 4, h + 4, 9));
      c.fillStyle = rgba(OLIVE); c.fill(chamfer(0, 0, w, h, 8));
      c.fillStyle = 'rgba(29,36,22,0.94)'; c.fill(chamfer(3, 3, w - 6, h - 6, 6));
      c.fillStyle = rgba(BLAZE, 0.85); c.fillRect(8, h - 5, w - 16, 2);
    },
    text: '#ffffff', caption: '#f2c14e',
  },
  overlays: { lose: '#ff6a3d', win: '#9be25a' },
};
