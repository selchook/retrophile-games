// Tappy Plane's menu theme (src/core/menu-theme.ts): a sunny airshow in the game's retro look
// (Press Start 2P, with the house's full-height Turkish İ, Ö and Ü in front of it) and the Kenney
// Tappy Plane colours: the plane's red, the grass green and earth brown of the strips and spires,
// the gold of the medals and stars, the pale sky and the parchment of the pack's UI panel. The
// buttons are riveted fuselage panels with stepped pixel corners and hard bevels (PLAY the plane's
// red with a little pixel plane on it, the rest grass green), the switches sit in a slot of earth
// under a grass line, a line of airshow pennants runs round the screen with a gold medal in each
// corner, the how-to is written on the pack's parchment panel and a pixel plane threading the gap
// between two spires stands behind the logo. Hard edges, no blur: every piece is painted once on a
// canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

const RED = 0xd24343, DARKRED = 0x9e2c2c, GREEN = 0x5f9a2a, GRASS = 0x96c23a, EARTH = 0x97714a, DEEP = 0x5c3f24;
const GOLD = 0xf5d657, SKY = 0xd5ecf5, SKYBLUE = 0x7cc4e8, PARCH = 0xe0d1af, NAVY = 0x13283a;
const GUNMETAL = 0x24384c;
const INK = '#2a1a12';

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

/**
 * The red propeller plane in pixel cells (22 x 15, facing right), `p` px a cell, top-left (x, y).
 * Every part is outlined in ink first; `shade` draws the whole plane in one colour (a ghost).
 */
function pixelPlane(c: CanvasRenderingContext2D, x: number, y: number, p: number, shade?: string): void {
  const R = rgba(RED), DR = rgba(DARKRED), G = '#b2b4c2', L = '#d0d3e5', B = '#9fe8ff';
  const parts: Part[] = [
    [1, 2, 3, 6, R],       // tail fin
    [2, 6, 15, 5, R],      // fuselage
    [3, 9, 13, 2, DR],     // its belly
    [6, 1, 9, 2, R],       // upper wing
    [8, 3, 1, 3, G], [13, 3, 1, 3, G], // struts
    [10, 4, 3, 2, B],      // the cockpit glass
    [5, 7, 10, 2, DR],     // lower wing
    [16, 5, 3, 6, G],      // the cowl
    [11, 11, 1, 2, G],     // the wheel strut
    [10, 13, 3, 2, '#3d3d3d'], // the wheel
  ];
  if (shade) {
    // a decal: the parts alone, no outline, so the wings, struts and wheel stay apart
    c.fillStyle = shade;
    for (const [i, j, w, h] of parts) c.fillRect(x + i * p, y + j * p, w * p, h * p);
    c.fillRect(x + 20 * p, y + 3 * p, p, 11 * p);
    return;
  }
  c.fillStyle = INK;
  for (const [i, j, w, h] of parts) c.fillRect(x + (i - 1) * p, y + (j - 1) * p, (w + 2) * p, (h + 2) * p);
  for (const [i, j, w, h, col] of parts) { c.fillStyle = col; c.fillRect(x + i * p, y + j * p, w * p, h * p); }
  // highlights, the propeller disc and its hub
  c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(x + 3 * p, y + 6 * p, 13 * p, p); c.fillRect(x + 6 * p, y + p, 9 * p, p);
  c.fillStyle = INK; c.fillRect(x + 19 * p, y + 2 * p, 3 * p, 13 * p);
  c.fillStyle = L; c.fillRect(x + 20 * p, y + 3 * p, p, 11 * p);
  c.fillStyle = INK; c.fillRect(x + 19 * p, y + 7 * p, 2 * p, 3 * p);
  c.fillStyle = '#ffffff'; c.fillRect(x + 11 * p, y + 4 * p, p, p);
}

/** A rock spire in pixel steps, `n` rows of `p` px from its tip down (or up, `down`), grass streaks. */
function spire(c: CanvasRenderingContext2D, cx: number, base: number, n: number, p: number, down = false): void {
  for (let j = 0; j < n; j++) {
    const half = Math.round(0.5 + j * 0.32);
    const y = down ? base + j * p : base - (j + 1) * p;
    c.fillStyle = INK; c.fillRect(cx - (half + 1) * p, y, (half * 2 + 2) * p, p);
  }
  for (let j = 0; j < n; j++) {
    const half = Math.round(0.5 + j * 0.32);
    const y = down ? base + j * p : base - (j + 1) * p;
    c.fillStyle = rgba(EARTH); c.fillRect(cx - half * p, y, half * 2 * p, p);
    c.fillStyle = rgba(shadeColor(EARTH, 0.18)); c.fillRect(cx - half * p, y, Math.max(1, Math.round(half * 0.6)) * p, p);
    if (j % 4 === 1 && half > 1) { c.fillStyle = rgba(GRASS); c.fillRect(cx + (half - 1) * p, y, p, 2 * p); }
    if (j % 5 === 3 && half > 2) { c.fillStyle = rgba(GREEN); c.fillRect(cx - half * p, y, p, 2 * p); }
  }
}

/** A pixel cloud: three stacked runs. */
function pixelCloud(c: CanvasRenderingContext2D, x: number, y: number, p: number, a = 1): void {
  c.fillStyle = `rgba(255,255,255,${a})`;
  c.fillRect(x + 2 * p, y, 4 * p, p); c.fillRect(x + p, y + p, 8 * p, p); c.fillRect(x, y + 2 * p, 11 * p, 2 * p);
}

/** A gold star in pixel cells (7 x 7). */
function pixelStar(c: CanvasRenderingContext2D, x: number, y: number, p: number): void {
  const rows = ['...k...', '..kyk..', 'kkkyykk', '.kyyyk.', '..kyk..', '.kk.kk.', 'k.....k'];
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = ch === 'k' ? '#9f882a' : '#ffcc00';
    c.fillRect(x + i * p, y + j * p, p, p);
  }));
}

/** A gold medal (stepped disc, red ribbon), `size` px, top-left (x, y). */
function pixelMedal(c: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const p = Math.max(2, Math.round(size / 13));
  c.fillStyle = INK; c.fillRect(x + 3 * p, y, 2 * p, 4 * p); c.fillRect(x + 7 * p, y, 2 * p, 4 * p);
  c.fillStyle = rgba(RED); c.fillRect(x + 3.5 * p, y, p, 3.5 * p); c.fillRect(x + 7.5 * p, y, p, 3.5 * p);
  const rows = ['..kkkkkk..', '.kyyyyyyk.', 'kyywwyyyyk', 'kywyyyyyok', 'kyyyyyyyok', 'kyyyyyyook', '.kyyyoook.', '..kkkkkk..'];
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = ch === 'k' ? INK : ch === 'w' ? '#fff4c0' : ch === 'o' ? '#c9a000' : rgba(GOLD);
    c.fillRect(x + (i + 1) * p, y + (j + 3.5) * p, p, p);
  }));
}

// ------------------------------------------------------------------ the skin

/**
 * The fuselage panel: a face in the piece's colour inside stepped pixel corners and an ink outline,
 * a hard bevel (light top and left, dark bottom and right) and a row of rivets along the top and the
 * bottom; a press inverts the bevel and sinks it. Hover wears a gold rim, the chosen switch segment a
 * white one, a disabled panel is slate. The wide keys carry a ghost pixel plane at the left end. The
 * track is a slot of earth under a grass line; the board the pack's parchment panel.
 */
const panelPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const k = Math.max(6, Math.min(14, Math.round(h * 0.16)));
  if (kind === 'track') {
    c.fillStyle = INK; c.fill(chamfer(-3, -3, w + 6, h + 6, k + 2));
    const face = chamfer(0, 0, w, h, k);
    c.fillStyle = rgba(DEEP); c.fill(face);
    c.save(); c.clip(face);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, 0, w, 6);
    c.fillStyle = rgba(EARTH, 0.6);
    for (let x = 6, i = 0; x < w; x += 14, i++) c.fillRect(x, h - 10 - (i % 3) * 4, 4, 4);
    c.fillStyle = rgba(GRASS); c.fillRect(0, 0, w, 3);
    c.restore();
    return;
  }
  if (kind === 'board') {
    parchment(c, w, h);
    return;
  }
  // the plate under the Ayvago logo (the board's colour): a dark gunmetal cockpit panel with the same
  // rivets, so the white AYVAGO lettering reads on it
  const col = off ? 0x6c7480 : kind === 'plate' && o.color === P.board ? GUNMETAL : o.color;
  const dy = down ? 3 : 0;
  c.fillStyle = 'rgba(19,40,58,0.45)'; c.fill(chamfer(3, 7, w, h, k));
  c.fillStyle = INK; c.fill(chamfer(-3, -3 + dy, w + 6, h + 6, k + 2));
  const face = chamfer(0, dy, w, h, k);
  c.fillStyle = rgba(col); c.fill(face);
  c.save(); c.clip(face);
  const b = Math.max(4, Math.round(h * 0.08));
  const light = rgba(shadeColor(col, 0.4)), dark = rgba(shadeColor(col, -0.45));
  c.fillStyle = down ? dark : light; c.fillRect(0, dy, w, b); c.fillRect(0, dy, b, h);
  c.fillStyle = down ? light : dark; c.fillRect(0, dy + h - b - 2, w, b + 2); c.fillRect(w - b, dy, b, h);
  if (!off) {
    // a painted stripe under the top bevel, like a fuselage's trim line
    c.fillStyle = rgba(shadeColor(col, 0.2)); c.fillRect(b + 4, dy + b + 3, w - 2 * b - 8, 3);
    if (kind === 'button' || kind === 'plate') {
      const rv = Math.max(2, Math.round(h / 30));
      c.fillStyle = rgba(shadeColor(col, -0.55));
      for (let x = k + 6; x < w - k - 4; x += kind === 'button' ? 22 : 14) {
        c.fillRect(x, dy + b + 9, rv + 1, rv + 1); c.fillRect(x, dy + h - b - 9 - rv, rv + 1, rv + 1);
      }
      c.fillStyle = rgba(shadeColor(col, 0.5));
      for (let x = k + 6; x < w - k - 4; x += kind === 'button' ? 22 : 14) {
        c.fillRect(x, dy + b + 9, rv, rv); c.fillRect(x, dy + h - b - 9 - rv, rv, rv);
      }
    }
    if (kind === 'button' && w >= 260 && h >= 70) {
      const p = Math.max(2, Math.round(h / 34));
      pixelPlane(c, b + 14, dy + (h - 16 * p) / 2, p, rgba(shadeColor(col, 0.3), 0.6));
    }
  }
  c.restore();
  if (over || on) {
    c.lineWidth = 5; c.strokeStyle = rgba(over ? P.trim : 0xffffff); c.stroke(chamfer(-1.5, -1.5 + dy, w + 3, h + 3, k + 1));
  }
};

/** The pack's parchment panel: stepped corners, an ink outline, a light inner line and a dotted border. */
export function parchment(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.fillStyle = 'rgba(19,40,58,0.45)'; c.fill(chamfer(6, 10, w, h, 18));
  c.fillStyle = INK; c.fill(chamfer(0, 0, w, h, 18));
  c.fillStyle = rgba(0xd3bf8f); c.fill(chamfer(4, 4, w - 8, h - 8, 16));
  c.fillStyle = rgba(PARCH); c.fill(chamfer(9, 9, w - 18, h - 18, 12));
  c.fillStyle = rgba(0xece0c5); c.fillRect(20, 10, w - 40, 3);
  c.fillStyle = rgba(0xc9b07c);
  for (let x = 22; x < w - 22; x += 12) { c.fillRect(x, 16, 4, 2); c.fillRect(x, h - 18, 4, 2); }
}

/** The how-to card and the pause and result screens' card: the parchment, a pixel cloud and star in its corners. */
const parchmentCard: NotesPainter = (c, w, h) => {
  parchment(c, w, h);
  pixelStar(c, 20, 24, 2);
  pixelStar(c, w - 34, 24, 2);
};

/** The emblem: the red plane threading the gap between two spires, a puff trail, a star ahead. */
export function planeEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  const p = Math.max(2, Math.round(4 * u));
  // the sky badge: hard bands of sky, pixel clouds, a grass and earth strip below
  const bx = Math.round(14 * u), by = Math.round(20 * u), bw = Math.round(172 * u), bh = Math.round(160 * u);
  c.fillStyle = INK; c.fill(chamfer(bx - 4 * u, by - 4 * u, bw + 8 * u, bh + 8 * u, 20 * u));
  const badge = chamfer(bx, by, bw, bh, 18 * u);
  c.save(); c.clip(badge);
  const bands = [SKYBLUE, 0xa6d8f0, 0xc2e5f5, SKY];
  bands.forEach((b, i) => { c.fillStyle = rgba(b); c.fillRect(bx, by + (bh * i) / 4, bw, bh / 4 + 1); });
  pixelCloud(c, bx + 18 * u, by + 26 * u, p, 0.9);
  pixelCloud(c, bx + 108 * u, by + 112 * u, p, 0.8);
  // the spires: one from the ceiling, one from the ground
  spire(c, bx + 52 * u, by, 13, p, true);
  spire(c, bx + 128 * u, by + bh - 18 * u, 14, p);
  // the ground strip
  c.fillStyle = rgba(EARTH); c.fillRect(bx, by + bh - 18 * u, bw, 18 * u);
  c.fillStyle = rgba(GRASS); c.fillRect(bx, by + bh - 20 * u, bw, 6 * u);
  c.fillStyle = rgba(GREEN); for (let x = bx; x < bx + bw; x += 3 * p) c.fillRect(x, by + bh - 14 * u, p, p);
  c.restore();
  c.lineWidth = Math.max(2, 3 * u); c.strokeStyle = 'rgba(255,255,255,0.65)'; c.stroke(chamfer(bx + 4 * u, by + 4 * u, bw - 8 * u, bh - 8 * u, 14 * u));
  // the puff trail and the plane, climbing through the gap
  c.fillStyle = 'rgba(255,255,255,0.9)';
  for (const [dx, dy, s] of [[8, 104, 3], [24, 98, 4], [42, 92, 5]]) c.fillRect(bx + dx * u, by + dy * u, s * p * 0.8, s * p * 0.8);
  c.save();
  c.translate(bx + 92 * u, by + 74 * u);
  c.rotate(-0.22);
  pixelPlane(c, -11 * p, -8 * p, p);
  c.restore();
  pixelStar(c, bx + bw - 34 * u, by + 20 * u, p);
}

/** Round the screen: a line of airshow pennants in the plane's red, gold, sky blue and grass green. */
const PENNANTS: BorderStyle = {
  thick: 26,
  inset: 4,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 3, len, 4);
    c.fillStyle = '#e8e2d0'; c.fillRect(0, 4, len, 2);
    const cols = [RED, GOLD, SKYBLUE, GRASS];
    const step = 30;
    for (let x = 8, k = 0; x < len - 24; x += step, k++) {
      // a stepped pixel pennant: rows narrowing to the tip
      const rows = Math.round((thick - 8) / 3);
      for (let j = 0; j < rows; j++) {
        const half = Math.max(1, Math.round(9 * (1 - j / rows)));
        c.fillStyle = INK; c.fillRect(x + 10 - half - 2, 6 + j * 3, half * 2 + 4, 3 + (j === rows - 1 ? 2 : 0));
      }
      for (let j = 0; j < rows; j++) {
        const half = Math.max(1, Math.round(9 * (1 - j / rows)));
        c.fillStyle = rgba(cols[k % cols.length]); c.fillRect(x + 10 - half, 7 + j * 3, half * 2, 3);
        if (j === 0) { c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x + 10 - half, 7, half * 2, 1); }
      }
    }
  },
  corner: {
    size: 50,
    inset: 2,
    draw(c, size) {
      c.fillStyle = INK; c.fill(chamfer(0, 0, size, size, 10));
      c.fillStyle = rgba(NAVY); c.fill(chamfer(3, 3, size - 6, size - 6, 8));
      c.fillStyle = rgba(0x1f4a6a); c.fill(chamfer(7, 7, size - 14, size - 14, 6));
      pixelMedal(c, 9, 6, size - 16);
    },
  },
};

export const PLANE_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: RED, secondary: GREEN, board: PARCH, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#e6d6b0', accent: '#ffd23f',
    heading: '#b8322e', body: '#3a2412', icon: 0xffffff, shade: NAVY,
  },
  logo: {
    fill: ['#fffbe6', '#ffe066', '#f0a020'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#d24343',
    depth: '#7a3a10',
    bevel: false,
    shadow: 'rgba(19,40,58,0.55)',
    size: 96,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: planeEmblem, size: 220, overlap: 0.16 },
  },
  skin: panelPainter,
  frame: { border: PENNANTS, notes: parchmentCard, vignette: 0.42, dim: 0.08 },
  // the HUD chips as little parchment plates with an ink outline and stepped corners
  hud: {
    pad: 8,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      c.fillStyle = 'rgba(19,40,58,0.4)'; c.fill(chamfer(2, 4, w, h, 8));
      c.fillStyle = INK; c.fill(chamfer(-2, -2, w + 4, h + 4, 9));
      if (w === h) {
        // the pause button: a little red fuselage panel, so its white icon reads
        c.fillStyle = rgba(DARKRED); c.fill(chamfer(0, 0, w, h, 8));
        c.fillStyle = rgba(RED); c.fill(chamfer(0, 0, w - 4, h - 5, 8));
        c.fillStyle = rgba(shadeColor(RED, 0.35)); c.fillRect(6, 3, w - 16, 3);
        return;
      }
      c.fillStyle = rgba(0xd3bf8f); c.fill(chamfer(0, 0, w, h, 8));
      c.fillStyle = rgba(PARCH); c.fill(chamfer(3, 3, w - 6, h - 6, 6));
      c.fillStyle = rgba(RED); c.fillRect(8, h - 6, w - 16, 2);
    },
    text: '#2a1a12', caption: '#9e2c2c',
  },
  overlays: { lose: '#c0302b', win: '#2f7d1f', titles: ['crashed'] },
};
