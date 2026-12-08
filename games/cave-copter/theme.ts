// Cave Copter's menu theme (src/core/menu-theme.ts): a lantern-lit mine shaft in the game's retro
// look (Press Start 2P, with the house's full-height Turkish İ, Ö and Ü in front of it) and the
// cave's own colours: the dark rock walls, the glowing edge lines of its zones (the brown cave's
// clay, the lava zone's ember orange, the ice zone's blue), the red helicopter and the gold stars.
// The buttons are bolted mine plates with stepped pixel corners and hard bevels (PLAY ember orange
// with hazard stripes at both ends, the rest dark rock), the switches sit in a groove of cave with
// an ember line, timber props with iron nails frame the screen with a glowing lantern in each
// corner, the how-to is chalked on a slab of cave rock, and a pixel helicopter flying out between
// stalactites and stalagmites stands behind the logo. Hard edges, no blur: every piece is painted
// once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

const EMBER = 0xf08a24, LAVA = 0xff7a3d, ROCK = 0x5b3d29, WALL = 0x3b2618, BED = 0x1a110c, CLAY = 0x8a5a3a;
const GOLD = 0xffd23f, ICE = 0x9fe8ff, RED = 0xec3013, DARKRED = 0x9a1d0b, TIMBER = 0x7a4f2a;
const INK = '#120a06';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

// ------------------------------------------------------------------ pixel art

/** A rectangle with stepped pixel corners of `k` px. */
function chamfer(x: number, y: number, w: number, h: number, k: number): Path2D {
  const p = new Path2D(), s = k / 2;
  p.moveTo(x + k, y); p.lineTo(x + w - k, y); p.lineTo(x + w - k, y + s); p.lineTo(x + w - s, y + s); p.lineTo(x + w - s, y + k); p.lineTo(x + w, y + k);
  p.lineTo(x + w, y + h - k); p.lineTo(x + w - s, y + h - k); p.lineTo(x + w - s, y + h - s); p.lineTo(x + w - k, y + h - s); p.lineTo(x + w - k, y + h);
  p.lineTo(x + k, y + h); p.lineTo(x + k, y + h - s); p.lineTo(x + s, y + h - s); p.lineTo(x + s, y + h - k); p.lineTo(x, y + h - k);
  p.lineTo(x, y + k); p.lineTo(x + s, y + k); p.lineTo(x + s, y + s); p.lineTo(x + k, y + s); p.closePath();
  return p;
}

type Part = [number, number, number, number, string];

/** The game's red helicopter in pixel cells (24 x 14, facing right), `p` px a cell, top-left (x, y). */
function pixelHeli(c: CanvasRenderingContext2D, x: number, y: number, p: number, blade = 1): void {
  const R = rgba(RED), DR = rgba(DARKRED), G = '#888888', B = rgba(ICE);
  const parts: Part[] = [
    [0, 2, 2, 4, R],        // tail fin
    [1, 5, 9, 2, R],        // tail boom
    [12, 1, 2, 2, '#333333'], // rotor mast
    [9, 3, 11, 7, R],       // cabin
    [10, 8, 9, 2, DR],      // its belly
    [12, 10, 1, 2, '#333333'], [17, 10, 1, 2, '#333333'], // skid struts
    [10, 12, 10, 1, '#333333'], // the skid
  ];
  c.fillStyle = INK;
  for (const [i, j, w, h] of parts) c.fillRect(x + (i - 1) * p, y + (j - 1) * p, (w + 2) * p, (h + 2) * p);
  for (const [i, j, w, h, col] of parts) { c.fillStyle = col; c.fillRect(x + i * p, y + j * p, w * p, h * p); }
  // the canopy, its glint, the yellow stripe, a cabin highlight and the tail rotor
  c.fillStyle = B; c.fillRect(x + 15 * p, y + 4 * p, 5 * p, 3 * p); c.fillRect(x + 20 * p, y + 5 * p, p, 3 * p);
  c.fillStyle = '#ffffff'; c.fillRect(x + 17 * p, y + 4 * p, p, p);
  c.fillStyle = rgba(GOLD); c.fillRect(x + 10 * p, y + 7 * p, 5 * p, p);
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x + 9 * p, y + 3 * p, 6 * p, p);
  c.fillStyle = '#cccccc'; c.fillRect(x - p, y + 2 * p, p, 3 * p);
  // the rotor blade: a grey bar, blurred at its ends
  c.fillStyle = INK; c.fillRect(x + (13 - 10 * blade) * p, y - p, 20 * blade * p + p, 3 * p);
  c.fillStyle = G; c.fillRect(x + (13 - 10 * blade) * p + p, y, (20 * blade - 1) * p + p, p);
}

/** A stalactite (down) or stalagmite in pixel steps, `n` rows of `p` px, its base at `base`. */
function spike(c: CanvasRenderingContext2D, cx: number, base: number, n: number, p: number, down: boolean, edge: number): void {
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < n; j++) {
      const half = Math.max(1, Math.round((n - j) * 0.42));
      const y = down ? base + j * p : base - (j + 1) * p;
      if (pass === 0) { c.fillStyle = INK; c.fillRect(cx - (half + 1) * p, y, (half * 2 + 2) * p, p); continue; }
      c.fillStyle = rgba(WALL); c.fillRect(cx - half * p, y, half * 2 * p, p);
      c.fillStyle = rgba(edge); c.fillRect(cx - half * p, y, p, p); c.fillRect(cx + (half - 1) * p, y, p, p);
    }
  }
}

/** A hanging mine lantern (frame, amber glass, a glow), `size` px, top-left (x, y). */
function lantern(c: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const p = Math.max(2, Math.round(size / 14));
  const cx = x + size / 2;
  const glow = c.createRadialGradient(cx, y + size * 0.58, 1, cx, y + size * 0.58, size * 0.55);
  glow.addColorStop(0, 'rgba(255,190,80,0.75)'); glow.addColorStop(1, 'rgba(255,150,40,0)');
  c.fillStyle = glow; c.fillRect(x, y, size, size);
  const rows = ['..kkk..', '...k...', '.kkkkk.', 'kgyyygk', 'kgywygk', 'kgyyygk', 'kgyyygk', '.kkkkk.', '..kkk..'];
  const ox = Math.round(cx - 3.5 * p), oy = Math.round(y + size * 0.1);
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = ch === 'k' ? INK : ch === 'g' ? '#5a5a5a' : ch === 'w' ? '#fff6d0' : '#ffb03a';
    c.fillRect(ox + i * p, oy + j * p, p, p);
  }));
}

/** A small gold star in pixel cells (7 x 7). */
function pixelStar(c: CanvasRenderingContext2D, x: number, y: number, p: number): void {
  const rows = ['...k...', '..kyk..', 'kkkyykk', '.kyyyk.', '..kyk..', '.kk.kk.', 'k.....k'];
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = ch === 'k' ? '#9f882a' : '#ffcc00';
    c.fillRect(x + i * p, y + j * p, p, p);
  }));
}

/** Pixel speckle of rock grain over a rectangle (seeded, so a size always looks the same). */
function grain(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, col: string, n: number): void {
  let s = (seed >>> 0) || 7;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  c.fillStyle = col;
  for (let i = 0; i < n; i++) c.fillRect(Math.round(x + r() * (w - 4)), Math.round(y + r() * (h - 4)), r() < 0.3 ? 4 : 2, 2);
}

// ------------------------------------------------------------------ the skin

/**
 * The mine plate: a face in the piece's colour inside stepped pixel corners and an ink outline, a
 * hard bevel (light top and left, dark bottom and right), rock grain and four bolts; a press inverts
 * the bevel and sinks it. The wide keys carry hazard stripes at both ends. Hover wears a gold rim,
 * the chosen switch segment an ember one, a disabled plate is slate. The track is a groove of cave
 * with an ember line; the board a slab of cave rock.
 */
const minePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const k = Math.max(6, Math.min(14, Math.round(h * 0.16)));
  if (kind === 'track') {
    c.fillStyle = INK; c.fill(chamfer(-3, -3, w + 6, h + 6, k + 2));
    const face = chamfer(0, 0, w, h, k);
    c.fillStyle = rgba(BED); c.fill(face);
    c.save(); c.clip(face);
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(0, 0, w, 6);
    grain(c, 0, 0, w, h, o.seed, rgba(WALL, 0.9), Math.round(w * h / 160));
    c.fillStyle = rgba(LAVA, 0.8); c.fillRect(0, h - 3, w, 3);
    c.restore();
    return;
  }
  if (kind === 'board') {
    slab(c, w, h, o.seed);
    return;
  }
  const col = off ? 0x4a4a52 : o.color;
  const dy = down ? 3 : 0;
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.fill(chamfer(3, 7, w, h, k));
  c.fillStyle = INK; c.fill(chamfer(-3, -3 + dy, w + 6, h + 6, k + 2));
  const face = chamfer(0, dy, w, h, k);
  c.fillStyle = rgba(col); c.fill(face);
  c.save(); c.clip(face);
  grain(c, 0, dy, w, h, o.seed, rgba(shadeColor(col, -0.22), 0.8), Math.round(w * h / 260));
  const b = Math.max(4, Math.round(h * 0.08));
  const light = rgba(shadeColor(col, 0.38)), dark = rgba(shadeColor(col, -0.5));
  c.fillStyle = down ? dark : light; c.fillRect(0, dy, w, b); c.fillRect(0, dy, b, h);
  c.fillStyle = down ? light : dark; c.fillRect(0, dy + h - b - 2, w, b + 2); c.fillRect(w - b, dy, b, h);
  if (!off) {
    if (kind === 'button' && w >= 260 && h >= 70) {
      // hazard stripes at both ends, as on mining gear
      for (const x0 of [b + 6, w - b - 6 - 34]) {
        c.fillStyle = INK; c.fillRect(x0 - 2, dy + b + 4, 38, h - 2 * b - 10);
        c.save();
        c.beginPath(); c.rect(x0, dy + b + 6, 34, h - 2 * b - 14); c.clip();
        c.fillStyle = rgba(GOLD); c.fillRect(x0, dy, 34, h);
        c.fillStyle = INK;
        for (let s = -h; s < 34 + h; s += 16) {
          c.beginPath(); c.moveTo(x0 + s, dy + h); c.lineTo(x0 + s + 8, dy + h); c.lineTo(x0 + s + 8 + h, dy); c.lineTo(x0 + s + h, dy); c.closePath(); c.fill();
        }
        c.restore();
      }
    } else if (kind !== 'round') {
      // four bolts in the corners
      const m = Math.max(9, Math.min(13, h * 0.17)), bs = Math.max(3, Math.round(h / 22));
      for (const [bx, by] of [[m, m], [w - m, m], [m, h - m], [w - m, h - m]]) {
        c.fillStyle = INK; c.fillRect(bx - bs, dy + by - bs, bs * 2, bs * 2);
        c.fillStyle = '#9a9a9a'; c.fillRect(bx - bs + 1, dy + by - bs + 1, bs * 2 - 2, bs * 2 - 2);
        c.fillStyle = '#e0e0e0'; c.fillRect(bx - bs + 1, dy + by - bs + 1, bs - 1, bs - 1);
      }
    }
  }
  c.restore();
  if (over || on) {
    c.lineWidth = 5; c.strokeStyle = rgba(over ? P.trim : LAVA); c.stroke(chamfer(-1.5, -1.5 + dy, w + 3, h + 3, k + 1));
  }
};

/** A slab of cave rock: stepped corners, an ink outline, grain, a clay rim and an ember line along the top. */
export function slab(c: CanvasRenderingContext2D, w: number, h: number, seed = 11): void {
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.fill(chamfer(6, 10, w, h, 18));
  c.fillStyle = INK; c.fill(chamfer(0, 0, w, h, 18));
  c.fillStyle = rgba(CLAY); c.fill(chamfer(4, 4, w - 8, h - 8, 16));
  const face = chamfer(9, 9, w - 18, h - 18, 12);
  c.fillStyle = rgba(0x24170f); c.fill(face);
  c.save(); c.clip(face);
  grain(c, 9, 9, w - 18, h - 18, seed, 'rgba(90,61,41,0.55)', Math.round(w * h / 300));
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(9, 9, w - 18, 6);
  c.restore();
  c.fillStyle = rgba(LAVA, 0.85); c.fillRect(20, 6, w - 40, 2);
}

/** The how-to card and the pause and result screens' card: the slab, a little crystal in its top corners. */
const slabCard: NotesPainter = (c, w, h) => {
  slab(c, w, h);
  for (const [x, col] of [[22, ICE], [w - 34, 0x6fbf3f]] as const) {
    c.fillStyle = INK; c.fillRect(x - 2, 20, 16, 18);
    c.fillStyle = rgba(col); c.fillRect(x, 22, 4, 14); c.fillRect(x + 4, 26, 4, 10); c.fillRect(x + 8, 24, 4, 12);
    c.fillStyle = '#ffffff'; c.fillRect(x, 22, 2, 4);
  }
};

/** The emblem: the red helicopter flying out between stalactites and stalagmites, a star ahead. */
export function caveEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  const p = Math.max(2, Math.round(4 * u));
  const bx = Math.round(12 * u), by = Math.round(22 * u), bw = Math.round(176 * u), bh = Math.round(156 * u);
  c.fillStyle = INK; c.fill(chamfer(bx - 4 * u, by - 4 * u, bw + 8 * u, bh + 8 * u, 20 * u));
  const badge = chamfer(bx, by, bw, bh, 18 * u);
  c.save(); c.clip(badge);
  // the tunnel: dark bed, a lantern's warm light in the middle
  c.fillStyle = rgba(BED); c.fillRect(bx, by, bw, bh);
  const glow = c.createRadialGradient(bx + bw * 0.55, by + bh * 0.5, 4, bx + bw * 0.55, by + bh * 0.5, bw * 0.6);
  glow.addColorStop(0, 'rgba(255,150,50,0.38)'); glow.addColorStop(1, 'rgba(255,120,40,0)');
  c.fillStyle = glow; c.fillRect(bx, by, bw, bh);
  // the ceiling and the floor with their ember edge lines
  c.fillStyle = rgba(WALL);
  c.fillRect(bx, by, bw, 16 * u); c.fillRect(bx, by + bh - 16 * u, bw, 16 * u);
  c.fillStyle = rgba(LAVA); c.fillRect(bx, by + 16 * u, bw, p); c.fillRect(bx, by + bh - 16 * u - p, bw, p);
  spike(c, bx + 34 * u, by + 16 * u, 9, p, true, LAVA);
  spike(c, bx + 150 * u, by + 16 * u, 6, p, true, LAVA);
  spike(c, bx + 112 * u, by + bh - 16 * u, 7, p, false, LAVA);
  spike(c, bx + 18 * u, by + bh - 16 * u, 5, p, false, LAVA);
  c.restore();
  c.lineWidth = Math.max(2, 3 * u); c.strokeStyle = rgba(CLAY); c.stroke(chamfer(bx + 3 * u, by + 3 * u, bw - 6 * u, bh - 6 * u, 15 * u));
  // the exhaust puffs and the helicopter, nose down a little, rotor spinning
  c.fillStyle = 'rgba(255,255,255,0.75)';
  for (const [dx, dy, s] of [[16, 98, 3], [32, 94, 4], [50, 90, 5]]) c.fillRect(bx + dx * u, by + dy * u, s * p * 0.8, s * p * 0.8);
  c.save();
  c.translate(bx + 96 * u, by + 78 * u);
  c.rotate(0.08);
  pixelHeli(c, -12 * p, -6 * p, p, 0.75);
  c.restore();
  pixelStar(c, bx + bw - 38 * u, by + 66 * u, p);
}

/** Round the screen: timber props with iron nails, a lantern in each corner. */
const TIMBERS: BorderStyle = {
  thick: 22,
  inset: 4,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 0, len, thick);
    c.fillStyle = rgba(TIMBER); c.fillRect(0, 2, len, thick - 4);
    c.fillStyle = rgba(shadeColor(TIMBER, 0.25)); c.fillRect(0, 3, len, 3);
    c.fillStyle = rgba(shadeColor(TIMBER, -0.35));
    for (let x = 0; x < len; x += 36) { c.fillRect(x + 6, 9, 18, 2); c.fillRect(x + 20, 14, 12, 2); }
    // the joints between the props, each with two nails
    for (let x = 90; x < len - 20; x += 120) {
      c.fillStyle = INK; c.fillRect(x, 2, 3, thick - 4);
      c.fillStyle = '#b8b8b8'; c.fillRect(x - 8, 6, 3, 3); c.fillRect(x + 8, thick - 9, 3, 3);
    }
    c.fillStyle = rgba(LAVA, 0.55); c.fillRect(0, thick - 2, len, 2);
  },
  corner: {
    size: 54,
    inset: 0,
    draw(c, size) {
      c.fillStyle = INK; c.fill(chamfer(0, 0, size, size, 10));
      c.fillStyle = rgba(TIMBER); c.fill(chamfer(3, 3, size - 6, size - 6, 8));
      c.fillStyle = rgba(0x2a1a10); c.fill(chamfer(7, 7, size - 14, size - 14, 6));
      lantern(c, 6, 4, size - 12);
    },
  },
};

export const CAVE_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: EMBER, secondary: ROCK, board: 0x24170f, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#a68c72', accent: '#ffd23f',
    heading: '#ffb03a', body: '#f3e6d0', icon: 0xffffff, shade: 0x050302,
  },
  logo: {
    fill: ['#fff1c2', '#ffb347', '#e0541c'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#ffd23f',
    depth: '#4a1408',
    bevel: false,
    shadow: 'rgba(255,122,61,0.4)',
    size: 96,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: caveEmblem, size: 220, overlap: 0.16 },
  },
  skin: minePainter,
  frame: { border: TIMBERS, notes: slabCard, vignette: 0.5, dim: 0.12 },
  // the HUD chips as little slabs of cave rock with an ember line
  hud: {
    pad: 8,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(chamfer(2, 4, w, h, 8));
      c.fillStyle = INK; c.fill(chamfer(-2, -2, w + 4, h + 4, 9));
      c.fillStyle = rgba(CLAY); c.fill(chamfer(0, 0, w, h, 8));
      c.fillStyle = 'rgba(28,18,12,0.95)'; c.fill(chamfer(3, 3, w - 6, h - 6, 6));
      c.fillStyle = rgba(LAVA, 0.85); c.fillRect(8, h - 6, w - 16, 2);
    },
    text: '#ffffff', caption: '#ffb03a',
  },
  overlays: { lose: '#ff6a3d', win: '#7dff6a' },
};
