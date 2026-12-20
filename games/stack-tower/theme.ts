// Stack Tower's menu theme (src/core/menu-theme.ts): Russo One, a rainbow tower climbing a sunset
// sky. Every button is one of the tower's blocks (a dark frame, the face in its colour, a light band
// on top and a dark band below, as the Play scene draws them): PLAY the warm coral of the first
// floors, the rest the violet of the floors near the stars; the switches sit in a slot of night sky
// with its stars, a run of rainbow bricks frames the screen with a little three-block stack in each
// corner, the how-to is written on a panel of the day-to-dusk sky with its clouds and a tower with a
// block sliding in and a trimmed slice falling stands behind the logo. Every piece is painted once on
// a canvas under the Ayvago intro; in play only the landscape side panels (panels.ts) borrow the
// block and the sky card, painted once into textures.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { RUSSO_ONE } from '@core/fonts/russo-one';
import { SKY, blockColor } from './view';

const CORAL = blockColor(0), VIOLET = blockColor(22), NIGHT = 0x1b1830;
const INK = '#1b1830';

export const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** One of the tower's blocks at (x, y), w x h: frame, face, light top band, dark bottom band. */
export function brick(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: number, r = 3): void {
  const f = Math.max(2, Math.round(h * 0.08)), band = Math.max(2, Math.round(h * 0.15));
  c.fillStyle = rgba(shadeColor(col, -0.42)); c.fill(rounded(x, y, w, h, r));
  c.fillStyle = rgba(col); c.fillRect(x + f, y + f, w - f * 2, h - f * 2);
  c.fillStyle = rgba(shadeColor(col, 0.22)); c.fillRect(x + f, y + f, w - f * 2, band);
  c.fillStyle = rgba(shadeColor(col, -0.22)); c.fillRect(x + f, y + h - f - band, w - f * 2, band);
}

/** A little four-point twinkle. */
function twinkle(c: CanvasRenderingContext2D, x: number, y: number, r: number, a = 1): void {
  c.fillStyle = `rgba(255,255,255,${a})`;
  c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
}

/** A soft cloud of three puffs. */
function cloud(c: CanvasRenderingContext2D, x: number, y: number, s: number, a: number): void {
  c.fillStyle = `rgba(255,255,255,${a})`;
  for (const [dx, dy, r] of [[-0.6, 0.15, 0.45], [0, -0.1, 0.6], [0.6, 0.15, 0.42]] as const) {
    c.beginPath(); c.ellipse(x + dx * s, y + dy * s, r * s * 1.2, r * s * 0.75, 0, 0, Math.PI * 2); c.fill();
  }
}

/** The day-to-dusk sky of the Play scene, top to bottom inverted (night above, day below). */
function skyFill(c: CanvasRenderingContext2D, h: number, from = 0, to = SKY.length - 2): CanvasGradient {
  const g = c.createLinearGradient(0, 0, 0, h);
  for (let i = to; i >= from; i--) g.addColorStop((to - i) / Math.max(1, to - from), rgba(SKY[i]));
  return g;
}

/**
 * The tower's pieces. A button or plate is a block in its colour (frame, face, light and dark bands,
 * a gloss); hover glows white like a perfect drop's ring, a press squashes it, the chosen switch
 * segment has a gold rim, a disabled block is grey stone. The track is a slot of night sky with
 * stars; the board a panel of dusk sky.
 */
const blockPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(h / 2, 10);
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i));
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const outer = shape(0);
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.save();
    c.shadowColor = 'rgba(5,3,20,0.6)'; c.shadowBlur = sunk ? 5 : 16; c.shadowOffsetY = sunk ? 1 : 6;
    c.fillStyle = rgba(NIGHT); c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    c.fillStyle = sunk ? skyFill(c, h, 4, 5) : skyFill(c, h, 2, 4); c.fillRect(0, 0, w, h);
    let s = o.seed >>> 0;
    const rnd = () => { s = (s * 16807) % 2147483647 || 1; return s / 2147483647; };
    for (let i = 0; i < Math.round(w * h / (sunk ? 260 : 700)); i++) {
      c.fillStyle = `rgba(255,255,255,${0.3 + rnd() * 0.6})`;
      const z = rnd() < 0.2 ? 2.4 : 1.4;
      c.fillRect(rnd() * w, rnd() * h, z, z);
    }
    if (sunk) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, 0, w, 6); }
    c.restore();
    c.lineWidth = 3; c.strokeStyle = rgba(shadeColor(VIOLET, -0.45)); c.stroke(shape(1.5));
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,0.18)'; c.stroke(shape(3.5));
    return;
  }
  const col = off ? 0x6f6f80 : o.color;
  c.save();
  if (down) { c.translate(w * 0.02, h * 0.1); c.scale(0.96, 0.84); }
  c.save();
  c.shadowColor = over ? 'rgba(255,255,255,0.95)' : 'rgba(10,6,30,0.55)';
  c.shadowBlur = down ? 4 : over ? 22 : 10;
  c.shadowOffsetY = down ? 1 : 6;
  c.fillStyle = rgba(shadeColor(col, -0.42)); c.fill(outer);
  c.restore();
  const f = Math.max(3, Math.min(6, Math.round(h * 0.08)));
  const face = shape(f);
  c.fillStyle = rgba(col); c.fill(face);
  c.save(); c.clip(face);
  const band = Math.max(4, Math.round(h * 0.15));
  c.fillStyle = rgba(shadeColor(col, 0.22)); c.fillRect(0, 0, w, f + band);
  c.fillStyle = rgba(shadeColor(col, -0.22)); c.fillRect(0, h - f - band, w, f + band);
  if (!off) {
    const gl = c.createLinearGradient(0, 0, 0, h * 0.55);
    gl.addColorStop(0, 'rgba(255,255,255,0.28)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.55);
  }
  c.restore();
  // a perfect-drop seam: thin white ticks at the face's ends on the wide buttons
  if (!off && kind === 'button' && w >= 200) {
    c.fillStyle = 'rgba(255,255,255,0.55)';
    for (const x of [f + 10, w - f - 14]) c.fillRect(x, h * 0.32, 4, h * 0.36);
  }
  c.lineWidth = 2; c.strokeStyle = INK; c.stroke(outer);
  if (on || over) {
    c.save();
    c.shadowColor = over ? 'rgba(255,255,255,0.95)' : rgba(P.trim, 0.95); c.shadowBlur = over ? 14 : 8;
    c.lineWidth = over ? 4 : 3.5; c.strokeStyle = over ? '#ffffff' : rgba(P.trim); c.stroke(shape(1.5));
    c.restore();
  }
  c.restore();
};

/** The how-to card: a panel of the sky from dusk down to day, clouds and a few stars, in a block frame. */
export const skyCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 14);
  c.save();
  c.shadowColor = 'rgba(10,6,30,0.65)'; c.shadowBlur = 20; c.shadowOffsetY = 8;
  c.fillStyle = rgba(shadeColor(VIOLET, -0.45)); c.fill(shape);
  c.restore();
  const pad = 9;
  const inner = rounded(pad, pad, w - pad * 2, h - pad * 2, 8);
  c.save(); c.clip(inner);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#c9b8ff'); g.addColorStop(0.45, '#e6ecff'); g.addColorStop(1, '#d4efff');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  cloud(c, w * 0.16, h * 0.72, Math.min(60, h * 0.22), 0.55);
  cloud(c, w * 0.84, h * 0.3, Math.min(52, h * 0.2), 0.5);
  twinkle(c, w * 0.08, h * 0.22, 6, 0.8); twinkle(c, w * 0.93, h * 0.78, 5, 0.7);
  c.lineWidth = 10; c.strokeStyle = 'rgba(40,30,90,0.12)'; c.stroke(inner);
  c.restore();
  // the frame's bands, like a block's
  c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(10, 2, w - 20, 3);
  c.lineWidth = 2; c.strokeStyle = INK; c.stroke(shape);
  // a little stack of three blocks on the card's top edge
  const bw = 34, bh = 12, cx = w / 2;
  brick(c, cx - bw / 2 - 4, -2, bw, bh, blockColor(2));
  brick(c, cx - bw / 2 + 3, -2 - bh, bw - 6, bh, blockColor(4));
};

/** Round the screen: a run of rainbow bricks, a little stack of three in each corner. */
const BRICK_BORDER: BorderStyle = {
  thick: 16,
  inset: 6,
  edge(c, len, thick) {
    const h = thick - 4, bw = 46;
    c.save();
    c.shadowColor = 'rgba(10,6,30,0.5)'; c.shadowBlur = 5; c.shadowOffsetY = 2;
    for (let x = 0, i = 0; x < len; x += bw, i++) brick(c, x + 1, 2, Math.min(bw - 2, len - x - 1), h, blockColor(i * 2), 2);
    c.restore();
  },
  corner: {
    size: 50,
    inset: 2,
    draw(c, s) {
      c.save();
      c.shadowColor = 'rgba(10,6,30,0.55)'; c.shadowBlur = 6; c.shadowOffsetY = 2;
      const h = s * 0.26;
      brick(c, s * 0.08, s * 0.66, s * 0.84, h, blockColor(0));
      brick(c, s * 0.16, s * 0.66 - h, s * 0.66, h, blockColor(3));
      brick(c, s * 0.12, s * 0.66 - h * 2, s * 0.56, h, blockColor(6));
      c.restore();
    },
  },
};

/** The emblem: a rainbow tower on a sunset disc, a block sliding in on top and a trimmed slice falling. */
export function towerEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  // the sky behind: a disc from dusk at the top to day at the bottom, a few stars
  c.save();
  c.beginPath(); c.arc(0, 0, 46 * u, 0, Math.PI * 2); c.clip();
  const g = c.createLinearGradient(0, -46 * u, 0, 46 * u);
  g.addColorStop(0, rgba(SKY[4])); g.addColorStop(0.35, rgba(SKY[3])); g.addColorStop(0.6, rgba(SKY[2])); g.addColorStop(0.85, rgba(SKY[1])); g.addColorStop(1, rgba(SKY[0]));
  c.fillStyle = g; c.fillRect(-46 * u, -46 * u, 92 * u, 92 * u);
  twinkle(c, -28 * u, -26 * u, 3.5 * u); twinkle(c, 24 * u, -34 * u, 2.6 * u); twinkle(c, 32 * u, -12 * u, 2 * u, 0.7);
  cloud(c, 24 * u, 22 * u, 10 * u, 0.55);
  c.fillStyle = '#2f6b3a'; c.fillRect(-46 * u, 36 * u, 92 * u, 12 * u);
  c.fillStyle = '#4caf50'; c.fillRect(-46 * u, 35 * u, 92 * u, 2.5 * u);
  c.restore();
  c.lineWidth = 3 * u; c.strokeStyle = 'rgba(255,255,255,0.75)';
  c.beginPath(); c.arc(0, 0, 46 * u, 0, Math.PI * 2); c.stroke();
  // the tower: floors stepping a little left and right, narrowing as they climb
  const bh = 9 * u;
  const floors: Array<[number, number]> = [[0, 50], [-2, 46], [1.5, 44], [-1, 40], [2, 37], [0.5, 35], [-1.5, 32]];
  let y = 35 * u - bh;
  brick(c, -28 * u, y, 56 * u, bh, 0x4b4b5c, 2 * u);
  floors.forEach(([dx, wd], i) => {
    y -= bh;
    brick(c, (dx - wd / 2) * u, y, wd * u, bh, blockColor(i + 1), 2 * u);
  });
  // the block sliding in from the right, with speed lines
  y -= bh;
  c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineCap = 'round'; c.lineWidth = 2 * u;
  for (const dy of [0.3, 0.7]) { c.beginPath(); c.moveTo(34 * u, y + bh * dy); c.lineTo(44 * u, y + bh * dy); c.stroke(); }
  brick(c, -4 * u, y, 32 * u, bh, blockColor(8), 2 * u);
  // the trimmed slice falling away on the left, turning
  c.save();
  c.translate(-30 * u, y + 16 * u); c.rotate(-0.6);
  brick(c, -5 * u, -4 * u, 10 * u, bh, blockColor(7), 1.5 * u);
  c.restore();
  // the perfect-drop sparkle
  twinkle(c, -16 * u, y - 4 * u, 6 * u);
  c.restore();
}

/**
 * The HUD chips: dark violet blocks of the tower (the skin's frame, face, light top band and dark
 * bottom band under a gloss) with the perfect-drop tick at each end (in the end caps; the bands
 * between them stretch cleanly). The square one is the pause button.
 */
const HUD_SKIN: HudSkin = {
  pad: 10,
  font: RUSSO_ONE,
  weight: '400',
  text: '#ffffff',
  caption: '#ffd23f',
  chip(c, w, h, pad) {
    c.translate(pad, pad);
    const col = shadeColor(VIOLET, -0.42);
    const rad = Math.min(h / 2, 10);
    const outer = rounded(0, 0, w, h, rad);
    c.save();
    c.shadowColor = 'rgba(10,6,30,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = rgba(shadeColor(col, -0.45)); c.fill(outer);
    c.restore();
    const f = 3, face = rounded(f, f, w - f * 2, h - f * 2, Math.max(2, rad - f));
    c.fillStyle = rgba(col); c.fill(face);
    c.save(); c.clip(face);
    const band = Math.max(4, Math.round(h * 0.13));
    c.fillStyle = rgba(shadeColor(col, 0.22)); c.fillRect(0, 0, w, f + band);
    c.fillStyle = rgba(shadeColor(col, -0.25)); c.fillRect(0, h - f - band, w, f + band);
    const gl = c.createLinearGradient(0, 0, 0, h * 0.55);
    gl.addColorStop(0, 'rgba(255,255,255,0.2)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.55);
    c.restore();
    c.fillStyle = 'rgba(255,255,255,0.5)';
    for (const x of [f + 3, w - f - 5]) c.fillRect(x, h * 0.34, 2, h * 0.32);
    c.lineWidth = 2; c.strokeStyle = INK; c.stroke(outer);
  },
};

export const TOWER_THEME: MenuTheme = {
  font: RUSSO_ONE,
  fontScale: 0.95,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: CORAL, secondary: VIOLET, board: 0x251a52, trim: 0xffd23f,
    label: '#ffffff', labelStroke: INK, muted: '#c9c0f0', accent: '#ffd23f',
    heading: '#5b3bc4', body: INK, icon: 0xffffff, shade: NIGHT,
  },
  logo: {
    fill: ['#ffffff', '#ffe08a', '#ff8a6b'],
    outline: INK,
    outlineWidth: 0.13,
    rim: '#ffffff',
    depth: '#5b2a8a',
    shadow: 'rgba(11,8,32,0.6)',
    size: 116,
    upper: true,
    lineHeight: 0.95,
    emblem: { draw: towerEmblem, size: 220, overlap: 0.26 },
  },
  skin: blockPainter,
  frame: { border: BRICK_BORDER, notes: skyCard, vignette: 0.5, dim: 0.15 },
  overlays: { lose: '#d0342c', win: '#1f9d55', titles: ['down'] },
  hud: HUD_SKIN,
};
