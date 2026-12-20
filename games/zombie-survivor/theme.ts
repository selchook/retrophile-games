// Zombie Survivor's menu theme (src/core/menu-theme.ts): a boarded-up safehouse on the night of
// the outbreak, in the game's own retro look (Press Start 2P, with the house's full-height Turkish
// İ, Ö and Ü in front of it) and colours: night blue-black, rotting toxic green, blood red and
// old pine boards. The keys are rough pixel boards nailed up over a window (PLAY a board daubed
// blood red, dripping; the rest bare pine, two planks to a key); the switches run in a dark plank
// slot; barbed wire runs round the screen with a pixel skull on a plate in each corner; the how-to
// is a survivor's torn note, taped up, with a bloody handprint; and a zombie's hand rises from a
// grave under a green moon behind the logo. Hard edges, no blur: every piece is painted once on a
// canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

/** The upgrade picks between waves (PlayScene), three skin buttons in their colours. */
export const PICK = { w: 360, h: 130, colors: [0xec3013, 0x8b5cff, 0x2a9d8f] };

const BLOOD = 0xb3261e, PINE = 0x9a6a3c, NIGHT = 0x161a22, TOXIC = 0x9be23a, BONE = 0xe8dfc4;
const RUST = 0x6b3a22, MOON = 0xd6f57a;
const INK = '#0b0d10';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/** A small seeded random (mulberry32), so a piece paints the same every time. */
function seeded(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------ pixel art

/** Draws a pixel sprite from rows of keys in `colors` with `p` px cells, its top-left at (x, y). */
function sprite(c: CanvasRenderingContext2D, rows: string[], x: number, y: number, p: number, colors: Record<string, string>): void {
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    const col = colors[ch];
    if (!col) return;
    c.fillStyle = col;
    c.fillRect(Math.round(x + i * p), Math.round(y + j * p), Math.ceil(p), Math.ceil(p));
  }));
}

/** The same sprite in ink, one cell's fraction round it: a hard outline. */
function outlined(c: CanvasRenderingContext2D, rows: string[], x: number, y: number, p: number, colors: Record<string, string>, o: number): void {
  const ink: Record<string, string> = {};
  for (const k of Object.keys(colors)) ink[k] = INK;
  for (const [dx, dy] of [[-o, 0], [o, 0], [0, -o], [0, o]]) sprite(c, rows, x + dx, y + dy, p, ink);
  sprite(c, rows, x, y, p, colors);
}

/** A zombie's hand reaching up out of a torn sleeve: k nails, g skin, d shade, r blood, s sleeve, t its shade. */
const HAND = [
  '..k.k.k..',
  '..g.g.g.k',
  '..g.g.g.g',
  '..g.g.g.g',
  '..ggggggg',
  'k.gggggdg',
  'g.ggggggd',
  'ggggggggd',
  '.gggggrdd',
  '..ggggrd.',
  '..gggggd.',
  '..ggrggd.',
  '.sssssss.',
  '.stssstss',
  '..sssss..',
  '..ssstss.',
  '..sssss..',
];
const HAND_COLORS: Record<string, string> = { k: '#2b3a1c', g: '#8fc456', d: '#5f8f34', r: '#8a1c1c', s: '#6b5a8e', t: '#4a3d66' };

/** A skull, front on: w bone, s its shade, e the eyes and nose. */
const SKULL = [
  '..wwwww..',
  '.wwwwwww.',
  'wwwwwwwws',
  'weewweews',
  'weewweews',
  'wwwwewwws',
  '.wwwwwws.',
  '..w.w.w..',
  '..wsws...',
];
const SKULL_COLORS: Record<string, string> = { w: rgba(BONE), s: '#a89f86', e: INK };

/**
 * A rough board: a rectangle whose edges are chipped in pixel steps (seeded), with a notch at each
 * corner. The same seed gives the same board in every state.
 */
function board(x: number, y: number, w: number, h: number, seed: number, step = 4): Path2D {
  const r = seeded(seed), p = new Path2D();
  const chip = () => (r() < 0.3 ? step : 0);
  p.moveTo(x + step, y);
  for (let i = x + step; i < x + w - step; i += step * 4) p.lineTo(i, y + chip());
  p.lineTo(x + w - step, y); p.lineTo(x + w - step, y + step); p.lineTo(x + w, y + step);
  for (let j = y + step; j < y + h - step; j += step * 4) p.lineTo(x + w - chip(), j);
  p.lineTo(x + w, y + h - step); p.lineTo(x + w - step, y + h - step); p.lineTo(x + w - step, y + h);
  for (let i = x + w - step; i > x + step; i -= step * 4) p.lineTo(i, y + h - chip());
  p.lineTo(x + step, y + h); p.lineTo(x + step, y + h - step); p.lineTo(x, y + h - step);
  for (let j = y + h - step; j > y + step; j -= step * 4) p.lineTo(x + chip(), j);
  p.lineTo(x, y + step); p.lineTo(x + step, y + step); p.closePath();
  return p;
}

/** A square nail head with its light and dark sides. */
function nail(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  c.fillStyle = INK; c.fillRect(x - 1, y - 1, s + 2, s + 2);
  c.fillStyle = '#9aa0a6'; c.fillRect(x, y, s, s);
  c.fillStyle = '#d7dce0'; c.fillRect(x, y, s / 2, s / 2);
  c.fillStyle = rgba(RUST); c.fillRect(x + s / 2, y + s / 2, s / 2, s / 2);
}

/** Wood grain: short pixel streaks a shade darker, seeded. */
function grain(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: number, seed: number): void {
  const r = seeded(seed + 7);
  c.fillStyle = rgba(shadeColor(col, -0.22));
  for (let k = 0; k < (w * h) / 900; k++) c.fillRect(Math.round(x + r() * w), Math.round(y + 4 + r() * (h - 8)), 10 + Math.round(r() * 30), 2);
  c.fillStyle = rgba(shadeColor(col, 0.16));
  for (let k = 0; k < (w * h) / 1800; k++) c.fillRect(Math.round(x + r() * w), Math.round(y + 4 + r() * (h - 8)), 8 + Math.round(r() * 18), 2);
}

/** A chain-link fence over a dark face: diagonal pixel runs both ways. */
function fence(c: CanvasRenderingContext2D, w: number, h: number, a: number): void {
  c.fillStyle = `rgba(160,170,180,${a})`;
  for (let s = -h; s < w + h; s += 22) {
    for (let t = 0; t < h; t += 2) {
      c.fillRect(s + t, t, 2, 2);
      c.fillRect(s + h - t, t, 2, 2);
    }
  }
}

// ------------------------------------------------------------------ the skin

/**
 * The boards: a rough pixel board in an ink outline with a hard bevel, split in two planks when tall
 * enough, grain and a nail at each plank's ends. PLAY's board is daubed blood red with drips from
 * its top edge; the rest are bare pine. A press inverts the bevel and sinks the board; hover and the
 * chosen switch segment wear a toxic-green rim; a disabled board is grey and weathered. The track is
 * a slot of dark planks; the board (and the Ayvago logo's plate) a night-dark panel behind a
 * chain-link fence in a rusty frame.
 */
const boardPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const seed = Math.round(w * 7 + h * 13);
  if (kind === 'track') {
    c.fillStyle = INK; c.fillRect(-3, -3, w + 6, h + 6);
    c.fillStyle = '#2a1d14'; c.fillRect(0, 0, w, h);
    grain(c, 0, 0, w, h, 0x2a1d14, seed);
    c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(0, h / 2 - 1, w, 2); c.fillRect(0, 0, w, 4);
    return;
  }
  if (kind === 'board' || (kind === 'plate' && o.color === P.board)) {
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(4, 8, w, h);
    c.fillStyle = INK; c.fillRect(-3, -3, w + 6, h + 6);
    c.fillStyle = rgba(RUST); c.fillRect(0, 0, w, h);
    c.fillStyle = rgba(shadeColor(RUST, 0.3)); c.fillRect(0, 0, w, 2); c.fillRect(0, 0, 2, h);
    const b = h >= 40 ? 5 : 3;
    c.fillStyle = rgba(NIGHT); c.fillRect(b, b, w - 2 * b, h - 2 * b);
    c.save(); c.beginPath(); c.rect(b, b, w - 2 * b, h - 2 * b); c.clip();
    fence(c, w, h, 0.07);
    c.restore();
    return;
  }
  const col = off ? 0x58534c : o.color;
  const dy = down ? 3 : 0;
  const step = h >= 50 ? 4 : 3;
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(board(4, 8, w, h, seed, step));
  c.fillStyle = INK; c.fill(board(-3, -3 + dy, w + 6, h + 6, seed, step + 1));
  const face = board(0, dy, w, h, seed, step);
  c.fillStyle = rgba(col); c.fill(face);
  c.save(); c.clip(face);
  grain(c, 0, dy, w, h, col, seed);
  const planks = kind !== 'round' && h >= 56 ? 2 : 1;
  const ph = h / planks;
  for (let k = 1; k < planks; k++) {
    c.fillStyle = INK; c.fillRect(0, dy + k * ph - 2, w, 3);
    c.fillStyle = rgba(shadeColor(col, 0.3)); c.fillRect(0, dy + k * ph + 1, w, 2);
  }
  const b = Math.max(3, Math.round(h * 0.07));
  const light = rgba(shadeColor(col, 0.35)), dark = rgba(shadeColor(col, -0.5));
  c.fillStyle = down ? dark : light; c.fillRect(0, dy, w, b); c.fillRect(0, dy, b, h);
  c.fillStyle = down ? light : dark; c.fillRect(0, dy + h - b, w, b); c.fillRect(w - b, dy, b, h);
  // PLAY's board: blood daubed on, dripping from the top
  if (!off && col === BLOOD) {
    const r = seeded(seed + 3);
    const dripW = Math.max(4, Math.round(h * 0.08));
    for (let x = b + 6; x < w - b - 10; x += dripW + Math.round(r() * dripW * 3)) {
      const len = b + 4 + Math.round(r() * h * 0.42);
      c.fillStyle = '#6e0f0b'; c.fillRect(x, dy, dripW, len);
      c.fillRect(x - 1, dy + len - 2, dripW + 2, dripW);
      c.fillStyle = '#e0473a'; c.fillRect(x + 1, dy + len - 2, 2, 2);
    }
  }
  c.restore();
  // nails at each plank's two ends
  const ns = Math.max(4, Math.min(6, Math.round(h * 0.09)));
  if (kind !== 'round' && w >= 70) {
    for (let k = 0; k < planks; k++) {
      const ny = dy + k * ph + ph / 2 - ns / 2;
      nail(c, b + 6, ny, ns);
      nail(c, w - b - 6 - ns, ny, ns);
    }
  }
  if (over || on) {
    c.lineWidth = 4; c.strokeStyle = rgba(over ? P.trim : TOXIC); c.stroke(board(-1.5, -1.5 + dy, w + 3, h + 3, seed, step));
  }
};

/** The how-to card and the pause and result screens' card: a survivor's torn note, taped up. */
const noteCard: NotesPainter = (c, w, h) => {
  const r = seeded(Math.round(w + h));
  // the torn outline: pixel steps along every edge
  const torn = new Path2D();
  const s = 6;
  torn.moveTo(8, 10);
  for (let x = 8; x < w - 8; x += s) torn.lineTo(x, 8 + Math.round(r() * 3) * 2);
  for (let y = 10; y < h - 10; y += s) torn.lineTo(w - 8 - Math.round(r() * 3) * 2, y);
  for (let x = w - 8; x > 8; x -= s) torn.lineTo(x, h - 8 - Math.round(r() * 3) * 2);
  for (let y = h - 10; y > 10; y -= s) torn.lineTo(8 + Math.round(r() * 3) * 2, y);
  torn.closePath();
  c.save(); c.translate(5, 8); c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(torn); c.restore();
  c.save(); c.translate(-3, -3); c.fillStyle = INK; c.fill(torn); c.restore();
  c.save(); c.translate(3, 3); c.fillStyle = INK; c.fill(torn); c.restore();
  c.fillStyle = rgba(BONE); c.fill(torn);
  c.save(); c.clip(torn);
  // ruled lines, a red margin, stains
  c.fillStyle = 'rgba(70,110,160,0.16)';
  for (let y = 40; y < h - 12; y += 26) c.fillRect(12, y, w - 24, 2);
  c.fillStyle = 'rgba(179,38,30,0.25)'; c.fillRect(46, 10, 2, h - 20);
  c.fillStyle = 'rgba(120,90,40,0.12)';
  for (let k = 0; k < 6; k++) { const x = r() * w, y = r() * h, z = 30 + r() * 50; c.fillRect(x, y, z, z * 0.6); }
  c.fillStyle = 'rgba(0,0,0,0.06)'; c.fillRect(12, h - 26, w - 24, 14);
  // a bloody handprint low on the right
  const hx = w - 92, hy = h - 74, u = 4;
  c.fillStyle = 'rgba(150,24,18,0.55)';
  c.fillRect(hx + 4 * u, hy + 6 * u, 9 * u, 8 * u);
  for (const [fx, fy, fh] of [[4, 0, 6], [7, -1, 7], [10, 0, 6], [13, 2, 5]]) c.fillRect(hx + fx * u, hy + fy * u, 2 * u, fh * u + u);
  c.fillRect(hx + u, hy + 7 * u, 3 * u, 2 * u); c.fillRect(hx, hy + 6 * u, 2 * u, 2 * u);
  c.fillRect(hx + 8 * u, hy + 14 * u, u, 3 * u); c.fillRect(hx + 11 * u, hy + 14 * u, u, 2 * u);
  c.restore();
  // tape across the top corners
  for (const [tx, ang] of [[34, -0.6], [w - 34, 0.6]]) {
    c.save(); c.translate(tx, 16); c.rotate(ang);
    c.fillStyle = 'rgba(214,201,150,0.82)'; c.fillRect(-26, -9, 52, 18);
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(-26, -9, 52, 3);
    c.restore();
  }
};

/** The emblem: a zombie's hand rising out of a grave mound under a green moon, two headstones behind. */
export function graveEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200, m = size / 2;
  // the moon, high on the right: a stepped pixel disc with a glow and craters
  const p = Math.max(2, Math.round(5 * u)), R = 50 * u, mx = m + 38 * u, cy = 58 * u;
  const halo = c.createRadialGradient(mx, cy, 10 * u, mx, cy, 90 * u);
  halo.addColorStop(0, 'rgba(155,226,58,0.5)'); halo.addColorStop(1, 'rgba(155,226,58,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  for (let y = -R; y <= R; y += p) for (let x = -R; x <= R; x += p) {
    const d = Math.hypot(x + p / 2, y + p / 2);
    if (d > R) continue;
    c.fillStyle = d > R - p * 1.2 ? INK : (x + y < -R * 0.6 ? '#f1ffbe' : rgba(MOON));
    c.fillRect(Math.round(mx + x), Math.round(cy + y), p, p);
  }
  c.fillStyle = 'rgba(95,143,52,0.55)';
  for (const [x, y, z] of [[-22, -16, 3], [12, -28, 2], [18, 8, 4], [-8, 20, 2]]) c.fillRect(Math.round(mx + x * u), Math.round(cy + y * u), z * p, z * p);
  // two headstones
  for (const [x, hgt, lean] of [[-62, 50, -1], [58, 42, 1]]) {
    const sx = m + x * u, sy = size - 44 * u - hgt * u, sw = 30 * u, sh = hgt * u;
    c.fillStyle = INK; c.fillRect(sx - 3 * u, sy - 3 * u + lean * 2 * u, sw + 6 * u, sh + 6 * u);
    c.fillStyle = '#5d6470'; c.fillRect(sx, sy + lean * 2 * u, sw, sh);
    c.fillStyle = '#7d8592'; c.fillRect(sx, sy + lean * 2 * u, sw, 4 * u);
    c.fillStyle = '#3c424c'; c.fillRect(sx + sw / 2 - 2 * u, sy + 10 * u, 4 * u, 18 * u); c.fillRect(sx + sw / 2 - 8 * u, sy + 15 * u, 16 * u, 4 * u);
  }
  // the hand
  const hp = Math.round(7 * u), hx = Math.round(m - 16 * u - 4.5 * hp), hy = Math.round(size - 50 * u - 15 * hp);
  outlined(c, HAND, hx, hy, hp, HAND_COLORS, Math.max(2, Math.round(3 * u)));
  // the mound in front
  const my = size - 48 * u;
  c.fillStyle = INK; c.fillRect(m - 92 * u, my - 4 * u, 184 * u, 50 * u);
  c.fillStyle = '#4a3423'; c.fillRect(m - 88 * u, my, 176 * u, 44 * u);
  c.fillStyle = '#6a4a30'; c.fillRect(m - 60 * u, my - 8 * u, 120 * u, 12 * u);
  c.fillStyle = INK; c.fillRect(m - 64 * u, my - 12 * u, 128 * u, 4 * u);
  c.fillStyle = '#5a7f2a';
  for (let x = -84; x < 84; x += 12) c.fillRect(m + x * u, my, 6 * u, 4 * u);
  c.fillStyle = '#2f2116';
  for (const [x, y] of [[-40, 14], [20, 22], [50, 8], [-70, 26], [0, 32]]) c.fillRect(m + x * u, my + y * u, 6 * u, 4 * u);
}

/** Round the screen: barbed wire on a dark band, a pixel skull on a rusty plate in each corner. */
const BARBED: BorderStyle = {
  thick: 18,
  inset: 6,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 0, len, thick);
    c.fillStyle = '#1d2129'; c.fillRect(0, 2, len, thick - 4);
    const mid = thick / 2;
    // two twisted strands: pixel runs that cross every 12 px
    for (let x = 0; x < len; x += 2) {
      const ph = Math.sin((x / 12) * Math.PI) * 2.5;
      c.fillStyle = '#8b939c'; c.fillRect(x, Math.round(mid - 1 + ph), 2, 2);
      c.fillStyle = '#5b626b'; c.fillRect(x, Math.round(mid - 1 - ph), 2, 2);
    }
    // a barb every 30 px
    for (let x = 14; x < len; x += 30) {
      c.fillStyle = INK; c.fillRect(x - 5, mid - 6, 10, 12);
      c.fillStyle = '#b8c0c8';
      for (let k = -4; k <= 4; k += 2) { c.fillRect(x + k, mid + k - 1, 2, 2); c.fillRect(x + k, mid - k - 1, 2, 2); }
      c.fillStyle = rgba(RUST); c.fillRect(x - 1, mid - 1, 2, 2);
    }
    c.fillStyle = rgba(TOXIC, 0.55); c.fillRect(0, thick - 3, len, 1);
  },
  corner: {
    size: 52,
    inset: 2,
    draw(c, size) {
      c.fillStyle = INK; c.fillRect(0, 0, size, size);
      c.fillStyle = rgba(RUST); c.fillRect(3, 3, size - 6, size - 6);
      c.fillStyle = rgba(NIGHT); c.fillRect(7, 7, size - 14, size - 14);
      c.fillStyle = rgba(TOXIC); c.fillRect(7, 7, size - 14, 2); c.fillRect(7, size - 9, size - 14, 2);
      sprite(c, SKULL, (size - 27) / 2, (size - 27) / 2, 3, SKULL_COLORS);
      for (const [x, y] of [[4, 4], [size - 8, 4], [4, size - 8], [size - 8, size - 8]]) { c.fillStyle = '#9aa0a6'; c.fillRect(x, y, 4, 4); }
    },
  },
};

export const HORDE_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: BLOOD, secondary: PINE, board: NIGHT, trim: TOXIC,
    label: '#ffffff', labelStroke: INK, muted: '#c9c1a6', accent: '#b6f24a',
    heading: '#a3201a', body: '#2a1a12', icon: 0xffffff, shade: 0x05070a,
  },
  logo: {
    fill: ['#efffc0', '#a8e84a', '#4f9a1c'],
    outline: INK,
    outlineWidth: 0.16,
    rim: '#6e0f0b',
    depth: '#2a0606',
    bevel: false,
    shadow: 'rgba(155,226,58,0.45)',
    size: 92,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: graveEmblem, size: 200, overlap: 0.16 },
  },
  skin: boardPainter,
  frame: { border: BARBED, notes: noteCard, vignette: 0.65, dim: 0.45 },
  // the HUD chips as little night panels in a rusty frame with a toxic-green line
  pieces: [...PICK.colors.map((color) => ({ kind: 'button' as const, w: PICK.w, h: PICK.h, color }))],
  hud: {
    pad: 8,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(2, 4, w, h);
      c.fillStyle = INK; c.fillRect(-2, -2, w + 4, h + 4);
      c.fillStyle = rgba(RUST); c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(22,26,34,0.94)'; c.fillRect(3, 3, w - 6, h - 6);
      c.fillStyle = rgba(TOXIC, 0.85); c.fillRect(6, h - 5, w - 12, 2);
      c.fillStyle = '#9aa0a6'; for (const x of [5, w - 8]) c.fillRect(x, 5, 3, 3);
    },
    text: '#ffffff', caption: '#b6f24a',
  },
  overlays: { lose: '#b3261e', win: '#3f8f1e' },
};
