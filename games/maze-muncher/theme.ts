// Maze Muncher's menu theme (src/core/menu-theme.ts): a mining cabinet in the game's own retro look
// (Press Start 2P, with the house's full-height Turkish İ, Ö and Ü in front of it) and colours: the
// mine's brown rock and timber shoring, the digger robot's safety orange, the ore's teal and the
// lantern's amber on near-black. The buttons are slabs of slate in a timber frame with a nail in
// each corner, and the big ones stage a little chase on their ends: the robot about to dig on the
// left, the cave bat on the right. A mine-cart track runs round the screen with a
// timber post and a glowing crystal at each corner, the how-to sits on a slate board with a
// lantern in each top corner, and the emblem shows the robot in a timbered tunnel with ore ahead
// and the bat curled into stone behind it. Hard edges, no blur on the pieces: every one is painted once on a
// canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';
import { paintGrid, ROBOT, ROBOT_PAL, CREATURES, CREATURE_COLORS, creaturePal, CURL, curlPal, CHIP, CHIP_PAL, GLOW, GLOW_PAL, FINDS, FINDS_PAL, INK } from './art';

const ORANGE = 0xe8702a, ROCK = 0x4a3a2e, SLATE = 0x241b15, WOOD = 0x8f5d2e, WOOD_LIT = 0xc98d4e, WOOD_DARK = 0x4a2d15;
const AMBER = 0xffc83a, TEAL = 0x3fe0c8, STEEL = 0xb8c0cc;

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/** A seeded random stream: a piece of a given size always gets the same grain and speckles. */
function seeded(seed: number): () => number {
  let s = (seed >>> 0) % 2147483647 || 1;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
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

/** Pixel speckles (gravel, stone grain) over a box, `n` per 1000 px². */
function speckle(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, base: number, rnd: () => number, n = 6, p = 3): void {
  const count = Math.round((w * h) / 1000 * n);
  for (let i = 0; i < count; i++) {
    c.fillStyle = rgba(shadeColor(base, rnd() < 0.5 ? -0.25 : 0.18));
    c.fillRect(Math.round(x + rnd() * (w - p)), Math.round(y + rnd() * (h - p)), p, p);
  }
}

/** A timber frame `t` px thick round a w x h box: planks with a lit edge and seams, a nail per corner. */
function timber(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, t: number, wood: number, rnd: () => number, k = 6): void {
  c.fillStyle = INK; c.fill(chamfer(x - 3, y - 3, w + 6, h + 6, k + 2));
  c.fillStyle = rgba(wood); c.fill(chamfer(x, y, w, h, k));
  c.fillStyle = rgba(shadeColor(wood, 0.28));
  c.fillRect(x + k, y + 1, w - k * 2, 2); c.fillRect(x + 1, y + k, 2, h - k * 2);
  c.fillStyle = rgba(WOOD_DARK);
  // plank seams: the top and bottom boards end where the side posts begin
  for (const sx of [x + t, x + w - t - 1]) { c.fillRect(sx, y, 1, t); c.fillRect(sx, y + h - t, 1, t); }
  for (let i = 0; i < 2; i++) {
    const sx = Math.round(x + t + rnd() * (w - t * 2));
    c.fillRect(sx, y + 2, 1, t - 3); c.fillRect(Math.round(x + t + rnd() * (w - t * 2)), y + h - t + 1, 1, t - 3);
  }
  c.fillStyle = rgba(STEEL);
  const n = Math.max(2, Math.round(t / 4));
  for (const [nx, ny] of [[x + t / 2, y + t / 2], [x + w - t / 2, y + t / 2], [x + t / 2, y + h - t / 2], [x + w - t / 2, y + h - t / 2]]) {
    c.fillRect(Math.round(nx - n / 2), Math.round(ny - n / 2), n, n);
  }
}

// ------------------------------------------------------------------ the skin

/**
 * The mine slab: a timber frame (planks, seams, a steel nail in every corner) round a stone face in
 * the piece's colour, with gravel speckles, a lit top band and a shaded foot; a press sinks the
 * face. Hover lights the timber with the lantern's amber, the chosen switch segment wears a teal
 * crystal frame, a disabled slab is grey stone. Big slabs stage a chase on their ends: the robot
 * drilling on the left, the cave bat on the right. The track is a dark pit with a
 * pair of rails.
 */
const minePainter: SkinPainter = (c, kind, w, h, o) => {
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const rnd = seeded(o.seed + w * 7 + h);
  const t = Math.max(6, Math.min(12, Math.round(h * 0.14)));
  const k = Math.max(4, Math.min(10, Math.round(h * 0.1)));
  if (kind === 'track' || kind === 'board') {
    timber(c, 0, 0, w, h, t, WOOD, rnd, k);
    c.fillStyle = rgba(kind === 'board' ? o.color : SLATE); c.fillRect(t, t, w - t * 2, h - t * 2);
    speckle(c, t, t, w - t * 2, h - t * 2, kind === 'board' ? o.color : SLATE, rnd, 4, 2);
    if (kind === 'track') {
      for (let x = t + 8; x < w - t - 6; x += 16) { c.fillStyle = rgba(WOOD_DARK); c.fillRect(x, t + 3, 5, h - t * 2 - 6); }
      for (const f of [0.35, 0.65]) { c.fillStyle = rgba(STEEL, 0.55); c.fillRect(t, Math.round(h * f) - 1, w - t * 2, 2); }
    }
    return;
  }
  const wood = off ? 0x55504c : over ? WOOD_LIT : on ? 0x2a9c8e : WOOD;
  const col = off ? 0x3a3734 : o.color;
  const dy = down ? 3 : 0;
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.fill(chamfer(3, 8, w, h, k));
  timber(c, 0, dy, w, h, t, wood, rnd, k);
  if (over) { c.fillStyle = rgba(AMBER, 0.9); c.fillRect(k, dy + 1, w - k * 2, 2); }
  if (on) { c.fillStyle = rgba(TEAL); c.fillRect(k, dy + 1, w - k * 2, 2); c.fillRect(k, dy + h - 3, w - k * 2, 2); }
  // the stone face, sunk into the frame
  const fx = t, fy = dy + t, fw = w - t * 2, fh = h - t * 2;
  c.fillStyle = INK; c.fillRect(fx - 1, fy - 1, fw + 2, fh + 2);
  c.fillStyle = rgba(col); c.fillRect(fx, fy, fw, fh);
  speckle(c, fx, fy, fw, fh, col, rnd, 5, Math.max(2, Math.round(h / 30)));
  const band = Math.max(3, Math.round(fh * 0.12));
  c.fillStyle = rgba(shadeColor(col, 0.32)); c.fillRect(fx, fy, fw, band);
  c.fillStyle = rgba(shadeColor(col, -0.38)); c.fillRect(fx, fy + fh - band, fw, band);
  if (kind === 'button' && w >= 260 && h >= 70 && !off) {
    const s = Math.round(fh * 0.8), sy = fy + (fh - s) / 2;
    paintGrid(c, ROBOT[0], fx + 2, sy, s, ROBOT_PAL);
    paintGrid(c, CREATURES[0][0], fx + fw - s - 2, sy, s, creaturePal(CREATURE_COLORS[0]));
  }
};

/** The how-to card and the pause and result screens' card: a slate board in timber, lanterns in its top corners. */
const slateCard: NotesPainter = (c, w, h) => {
  const rnd = seeded(w * 31 + h);
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(chamfer(6, 10, w, h, 14));
  timber(c, 0, 0, w, h, 16, WOOD, rnd, 12);
  c.fillStyle = INK; c.fillRect(15, 15, w - 30, h - 30);
  c.fillStyle = rgba(0x15100c); c.fillRect(16, 16, w - 32, h - 32);
  speckle(c, 16, 16, w - 32, h - 32, 0x15100c, rnd, 3, 3);
  // a lantern hung in each top corner, ore chips in the bottom ones
  for (const x of [34, w - 34]) {
    const glow = c.createRadialGradient(x, 34, 2, x, 34, 46);
    glow.addColorStop(0, rgba(AMBER, 0.4)); glow.addColorStop(1, rgba(AMBER, 0));
    c.fillStyle = glow; c.fillRect(x - 46, 0, 92, 82);
    paintGrid(c, FINDS[0], x - 15, 16, 30, FINDS_PAL);
  }
  for (const x of [26, w - 44]) paintGrid(c, CHIP, x, h - 44, 18, CHIP_PAL);
};

/** The emblem: the robot in a timbered tunnel, ore and a glow crystal ahead, the bat curled to stone behind. */
export function muncherEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  const halo = c.createRadialGradient(size * 0.62, size * 0.5, 6 * u, size * 0.62, size * 0.5, 100 * u);
  halo.addColorStop(0, rgba(TEAL, 0.45)); halo.addColorStop(1, rgba(TEAL, 0));
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  const rnd = seeded(17);
  // the tunnel: rock above and below, a timber beam along each face, two posts
  const top = Math.round(36 * u), bot = Math.round(158 * u), band = Math.round(16 * u);
  for (const y of [top - band, bot]) {
    c.fillStyle = INK; c.fillRect(6 * u, y - 3 * u, size - 12 * u, band + 6 * u);
    c.fillStyle = rgba(ROCK); c.fillRect(8 * u, y - u, size - 16 * u, band + 2 * u);
    speckle(c, 8 * u, y - u, size - 16 * u, band + 2 * u, ROCK, rnd, 30, Math.max(2, Math.round(3 * u)));
  }
  for (const y of [top, bot - 7 * u]) {
    c.fillStyle = INK; c.fillRect(6 * u, y - u, size - 12 * u, 9 * u);
    c.fillStyle = rgba(WOOD); c.fillRect(8 * u, y, size - 16 * u, 7 * u);
    c.fillStyle = rgba(WOOD_LIT); c.fillRect(8 * u, y, size - 16 * u, 2 * u);
  }
  const s = Math.round(100 * u), my = Math.round(size / 2 - s / 2 + 2 * u);
  // behind: a creature curled into stone; the robot; an ore chip and a glow crystal ahead
  paintGrid(c, CURL[0], 4 * u, my + 30 * u, Math.round(60 * u), curlPal(CREATURE_COLORS[0]));
  paintGrid(c, ROBOT[0], 54 * u, my, s, ROBOT_PAL);
  paintGrid(c, CHIP, 148 * u, size / 2 - 8 * u, 18 * u, CHIP_PAL);
  paintGrid(c, GLOW, 150 * u, my + 6 * u, Math.round(54 * u), GLOW_PAL);
}

/** Round the screen: a mine-cart track (sleepers and two steel rails), a timber post with a crystal in each corner. */
const TRACK: BorderStyle = {
  thick: 22,
  inset: 6,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 0, len, thick);
    c.fillStyle = rgba(0x1b130d); c.fillRect(0, 2, len, thick - 4);
    for (let x = 30; x < len - 30; x += 16) {
      c.fillStyle = rgba(WOOD_DARK); c.fillRect(x, 3, 7, thick - 6);
      c.fillStyle = rgba(WOOD); c.fillRect(x + 1, 4, 5, thick - 8);
    }
    for (const y of [6, thick - 8]) {
      c.fillStyle = rgba(0x5c6270); c.fillRect(0, y, len, 3);
      c.fillStyle = rgba(STEEL); c.fillRect(0, y, len, 1);
    }
  },
  corner: {
    size: 48,
    inset: 2,
    draw(c, size) {
      const rnd = seeded(5);
      timber(c, 3, 3, size - 6, size - 6, 9, WOOD, rnd, 6);
      c.fillStyle = INK; c.fillRect(12, 12, size - 24, size - 24);
      c.fillStyle = rgba(SLATE); c.fillRect(13, 13, size - 26, size - 26);
      paintGrid(c, CHIP, 14, 14, size - 28, CHIP_PAL, null);
    },
  },
};

export const MUNCHER_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: ORANGE, secondary: ROCK, board: 0x120c08, trim: AMBER,
    label: '#ffffff', labelStroke: INK, muted: '#a08a72', accent: '#ffc83a',
    heading: '#6ff0e0', body: '#f3e6d0', icon: 0xffffff, shade: 0x080503,
  },
  logo: {
    fill: ['#e8fffb', '#6ff0e0', '#1fa89a'],
    outline: INK,
    outlineWidth: 0.16,
    rim: '#ffc83a',
    depth: '#0d3a36',
    bevel: false,
    shadow: 'rgba(63,224,200,0.38)',
    size: 96,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: muncherEmblem, size: 210, overlap: 0.2 },
  },
  skin: minePainter,
  frame: { border: TRACK, notes: slateCard, vignette: 0.5, dim: 0.3 },
  // the HUD chips as little slate boards in timber
  hud: {
    pad: 8,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(2, 4, w, h);
      c.fillStyle = INK; c.fill(chamfer(-2, -2, w + 4, h + 4, 7));
      c.fillStyle = rgba(WOOD); c.fill(chamfer(0, 0, w, h, 6));
      c.fillStyle = rgba(WOOD_LIT); c.fillRect(6, 1, w - 12, 2);
      c.fillStyle = INK; c.fillRect(4, 4, w - 8, h - 8);
      c.fillStyle = 'rgba(21,16,12,0.96)'; c.fillRect(5, 5, w - 10, h - 10);
    },
    text: '#ffffff', caption: '#ffc83a',
  },
  overlays: { lose: '#ff8a5a', win: '#ffc83a' },
};
