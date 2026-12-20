// Gem Match's menu theme (src/core/menu-theme.ts): a jewel box. Shrikhand, heavy and glossy like a
// cut stone, on the game's amethyst night. The buttons are cut gems: a bright table in the middle,
// bevelled facets round it lit from the top left and a sparkle on the crown (PLAY a ruby, the rest
// sapphires); a press sinks the stone, hover rims it in gold, the chosen switch segment wears a gold
// setting. The switches sit in a velvet groove, the how-to is written on the box's quilted velvet
// lining with a gold rim, a necklace of little gems on a gold chain runs round the screen with a
// big cut stone in each corner, and three stones (ruby, sapphire, emerald) sparkle behind the logo.
// Every piece is painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { SHRIKHAND } from '@core/fonts/shrikhand';

const RUBY = 0xe0245e, SAPPHIRE = 0x3a5bd9, EMERALD = 0x22b86a, TOPAZ = 0xffb21f, AMETHYST = 0x9b5cff;
const VELVET = 0x1d0b3d, GOLD = 0xffd23f;
const INK = '#2a0a3a';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A four-pointed sparkle at (x, y). */
function sparkle(c: CanvasRenderingContext2D, x: number, y: number, r: number, a = 1): void {
  c.save();
  c.fillStyle = `rgba(255,255,255,${a})`;
  c.shadowColor = `rgba(255,255,255,${a})`; c.shadowBlur = r * 1.4;
  c.beginPath();
  c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r);
  c.fill();
  c.restore();
}

/**
 * A cut stone seen from above: an n-sided outline round (x, y), a table (the same shape at 55 %)
 * and the facets between them, each shaded by the way it faces (light from the top left).
 */
function stone(c: CanvasRenderingContext2D, x: number, y: number, r: number, n: number, col: number, rot = -Math.PI / 2): void {
  const outer: Array<[number, number]> = [], inner: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    outer.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
    inner.push([x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55]);
  }
  c.save();
  c.shadowColor = rgba(col, 0.7); c.shadowBlur = r * 0.5;
  c.fillStyle = rgba(shadeColor(col, -0.35));
  c.beginPath(); outer.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py))); c.closePath(); c.fill();
  c.restore();
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const mid = rot + ((i + 0.5) / n) * Math.PI * 2;
    // facing the light (up-left, angle -135 deg) brightens, facing away darkens
    const k = Math.cos(mid - (-Math.PI * 0.75));
    c.fillStyle = rgba(shadeColor(col, k > 0 ? k * 0.5 : k * 0.4));
    c.beginPath();
    c.moveTo(...outer[i]); c.lineTo(...outer[j]); c.lineTo(...inner[j]); c.lineTo(...inner[i]); c.closePath();
    c.fill();
  }
  const tg = c.createLinearGradient(x - r * 0.5, y - r * 0.5, x + r * 0.5, y + r * 0.5);
  tg.addColorStop(0, rgba(shadeColor(col, 0.55))); tg.addColorStop(1, rgba(shadeColor(col, 0.05)));
  c.fillStyle = tg;
  c.beginPath(); inner.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py))); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = Math.max(1, r * 0.05);
  c.beginPath(); outer.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py))); c.closePath(); c.stroke();
}

/**
 * The cut-gem skin: a rounded face in the piece's colour with a bevel of four facets (lit top, dim
 * bottom) round a bright table, a gloss on the table and a sparkle on the crown. The track is a
 * velvet groove, the board a quilted velvet panel with a gold edge.
 */
const gemPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track', r = sunk ? h / 2 : 22;
    const shape = rounded(0, 0, w, h, r);
    c.save(); c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = sunk ? 6 : 18; c.shadowOffsetY = sunk ? 0 : 6;
    c.fillStyle = sunk ? '#12062a' : rgba(VELVET); c.fill(shape); c.restore();
    c.save(); c.clip(shape);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sunk ? 'rgba(0,0,0,0.45)' : 'rgba(155,92,255,0.18)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (!sunk) {
      c.strokeStyle = 'rgba(255,255,255,0.05)'; c.lineWidth = 1.5;
      for (let d = -h; d < w; d += 26) { c.beginPath(); c.moveTo(d, 0); c.lineTo(d + h, h); c.moveTo(d + h, 0); c.lineTo(d, h); c.stroke(); }
    }
    c.restore();
    c.lineWidth = sunk ? 2 : 3; c.strokeStyle = sunk ? 'rgba(185,166,224,0.35)' : rgba(GOLD, 0.8);
    c.stroke(rounded(1.5, 1.5, w - 3, h - 3, r - 1));
    return;
  }
  const col = off ? 0x5a5070 : o.color;
  const dy = down ? 3 : 0;
  if (kind === 'round') {
    const r = Math.min(w, h) / 2 - 4;
    c.save(); c.translate(0, dy);
    if (over || on) { c.save(); c.shadowColor = rgba(P.trim, 0.9); c.shadowBlur = 14; c.fillStyle = rgba(P.trim); c.beginPath(); c.arc(w / 2, h / 2, r + 2, 0, Math.PI * 2); c.fill(); c.restore(); }
    stone(c, w / 2, h / 2, r, 8, col, -Math.PI / 2 + Math.PI / 8);
    if (!off && !down) sparkle(c, w / 2 - r * 0.35, h / 2 - r * 0.4, r * 0.22, 0.9);
    c.restore();
    return;
  }
  const bh = h - 4, rad = Math.min(bh / 2, 16);
  const b = Math.min(bh * 0.2, 13);
  c.save();
  c.translate(0, dy);
  // the stone's glow and shadow
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.95) : off ? 'rgba(0,0,0,0.4)' : rgba(shadeColor(col, 0.2), 0.65);
  c.shadowBlur = down ? 6 : over ? 22 : 14; c.shadowOffsetY = down ? 1 : 4;
  c.fillStyle = rgba(shadeColor(col, -0.35)); c.fill(rounded(0, 0, w, bh, rad));
  c.restore();
  // the four bevel facets: top lit, left half lit, right dim, bottom darkest
  const facet = (pts: Array<[number, number]>, k: number): void => {
    c.fillStyle = rgba(shadeColor(col, k));
    c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill();
  };
  c.save(); c.clip(rounded(0, 0, w, bh, rad));
  facet([[0, 0], [w, 0], [w - b, b], [b, b]], 0.42);
  facet([[0, 0], [b, b], [b, bh - b], [0, bh]], 0.12);
  facet([[w, 0], [w, bh], [w - b, bh - b], [w - b, b]], -0.18);
  facet([[0, bh], [b, bh - b], [w - b, bh - b], [w, bh]], -0.38);
  // the table
  const tg = c.createLinearGradient(0, b, 0, bh - b);
  tg.addColorStop(0, rgba(shadeColor(col, down ? 0.05 : 0.28))); tg.addColorStop(0.55, rgba(col)); tg.addColorStop(1, rgba(shadeColor(col, -0.15)));
  c.fillStyle = tg; c.fill(rounded(b, b, w - b * 2, bh - b * 2, Math.max(2, rad - b)));
  if (!down && !off) {
    const gl = c.createLinearGradient(0, b, 0, b + (bh - b * 2) * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.38)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fill(rounded(b + 3, b + 2, w - b * 2 - 6, (bh - b * 2) * 0.45, Math.max(2, rad - b - 2)));
  }
  c.restore();
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,0.3)'; c.stroke(rounded(b, b, w - b * 2, bh - b * 2, Math.max(2, rad - b)));
  c.lineWidth = on || over ? 3.5 : 2; c.strokeStyle = on || over ? rgba(P.trim) : rgba(shadeColor(col, 0.5), 0.9);
  c.stroke(rounded(1, 1, w - 2, bh - 2, rad));
  if (!off && !down && kind === 'button') sparkle(c, b + 10, b + 4, Math.min(9, bh * 0.14), 0.95);
  c.restore();
};

/** The jewel box's lining: quilted velvet with a gold rim and a row of little stones on top. */
const velvetCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 26);
  c.save(); c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 22; c.shadowOffsetY = 8;
  c.fillStyle = 'rgba(29,11,61,0.95)'; c.fill(shape); c.restore();
  c.save(); c.clip(shape);
  const g = c.createRadialGradient(w / 2, h * 0.3, 10, w / 2, h * 0.5, Math.max(w, h) * 0.7);
  g.addColorStop(0, 'rgba(120,60,200,0.32)'); g.addColorStop(1, 'rgba(10,4,30,0.3)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  // the quilting: a diamond grid of soft seams with a button at each crossing
  c.strokeStyle = 'rgba(255,255,255,0.05)'; c.lineWidth = 2;
  const q = 44;
  for (let d = -h; d < w + h; d += q) { c.beginPath(); c.moveTo(d, 0); c.lineTo(d + h, h); c.stroke(); c.beginPath(); c.moveTo(d, 0); c.lineTo(d - h, h); c.stroke(); }
  c.restore();
  c.lineWidth = 3; c.strokeStyle = rgba(GOLD, 0.85); c.stroke(rounded(1.5, 1.5, w - 3, h - 3, 25));
  c.lineWidth = 1.2; c.strokeStyle = rgba(GOLD, 0.4); c.stroke(rounded(8, 8, w - 16, h - 16, 19));
  // a row of little stones set in the top rim
  const cols = [EMERALD, SAPPHIRE, RUBY, TOPAZ, AMETHYST];
  for (let i = 0; i < cols.length; i++) stone(c, w / 2 + (i - 2) * 26, 3, 9, i === 2 ? 8 : 4, cols[i], i === 2 ? -Math.PI / 2 + Math.PI / 8 : 0);
};

/** The emblem: a big ruby flanked by a sapphire and an emerald, sparkling. */
export function gemEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  const halo = c.createRadialGradient(size / 2, size / 2, 4 * u, size / 2, size / 2, 50 * u);
  halo.addColorStop(0, 'rgba(255,79,216,0.38)'); halo.addColorStop(1, 'rgba(255,79,216,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  stone(c, size / 2 - 29 * u, size / 2 + 8 * u, 17 * u, 6, SAPPHIRE, 0);
  stone(c, size / 2 + 29 * u, size / 2 + 8 * u, 15 * u, 4, EMERALD, 0);
  stone(c, size / 2, size / 2 - 2 * u, 25 * u, 8, RUBY, -Math.PI / 2 + Math.PI / 8);
  sparkle(c, size / 2 - 9 * u, size / 2 - 14 * u, 7 * u);
  sparkle(c, size / 2 + 38 * u, size / 2 - 8 * u, 4.5 * u, 0.9);
  sparkle(c, size / 2 - 40 * u, size / 2 - 6 * u, 3.5 * u, 0.85);
  c.restore();
}

/** Round the screen: a gold chain strung with little stones, a big cut stone in each corner. */
const NECKLACE: BorderStyle = {
  thick: 20,
  inset: 8,
  edge(c, len, thick) {
    const y = thick / 2;
    c.strokeStyle = rgba(GOLD, 0.75); c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, y); c.lineTo(len, y); c.stroke();
    // chain links
    c.strokeStyle = rgba(shadeColor(GOLD, -0.3), 0.8); c.lineWidth = 1.5;
    for (let x = 6; x < len; x += 12) { c.beginPath(); c.ellipse(x, y, 5, 2.6, 0, 0, Math.PI * 2); c.stroke(); }
    const cols = [RUBY, SAPPHIRE, EMERALD, TOPAZ, AMETHYST];
    for (let x = 36, i = 0; x < len - 20; x += 60, i++) stone(c, x, y, 7, 4, cols[i % cols.length], 0);
  },
  corner: {
    size: 52,
    inset: 4,
    draw(c, size) {
      stone(c, size / 2, size / 2, size / 2 - 7, 8, RUBY, -Math.PI / 2 + Math.PI / 8);
      sparkle(c, size / 2 - 6, size / 2 - 8, 5);
    },
  },
};

/**
 * The HUD chips: a strip of the jewel box's violet velvet lining, lit from above, in a gold setting
 * (a bright rim and a fine inner line, as the how-to card's) with a little cut stone in each end
 * cap, a ruby on the left and a sapphire on the right. The pause button is a square of the same
 * velvet in its gold setting.
 */
export const HUD_SKIN: HudSkin = {
  pad: 11,
  font: SHRIKHAND,
  weight: '400',
  text: '#ffffff',
  caption: '#ffd23f',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const square = w <= h + 1;
    const rad = Math.min(h / 2, 16);
    const shape = rounded(0, 0, w, h, rad);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 9; c.shadowOffsetY = 4;
    c.fillStyle = 'rgba(29,11,61,0.96)'; c.fill(shape);
    c.restore();
    c.save(); c.clip(shape);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(120,60,200,0.45)'); g.addColorStop(0.6, 'rgba(40,16,80,0.2)'); g.addColorStop(1, 'rgba(10,4,30,0.4)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.restore();
    c.lineWidth = 2.5; c.strokeStyle = rgba(GOLD, 0.9); c.stroke(rounded(1.25, 1.25, w - 2.5, h - 2.5, rad - 1));
    c.lineWidth = 1; c.strokeStyle = rgba(GOLD, 0.4); c.stroke(rounded(5, 5, w - 10, h - 10, Math.max(2, rad - 5)));
    if (!square) {
      const r = Math.min(5, h * 0.11);
      stone(c, 9, h / 2, r, 6, RUBY);
      stone(c, w - 9, h / 2, r, 4, SAPPHIRE, 0);
    }
    c.restore();
  },
};

export const GEM_THEME: MenuTheme = {
  font: SHRIKHAND,
  fontScale: 0.9,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: RUBY, secondary: SAPPHIRE, board: VELVET, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#b9a6e0', accent: '#ffd23f',
    heading: '#ff9ae0', body: '#f1e8ff', icon: 0xffffff, shade: 0x0b0420,
  },
  logo: {
    fill: ['#ffffff', '#ffc4ef', '#ff4fd8'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#ffd23f',
    depth: '#5a1a7a',
    shadow: 'rgba(255,79,216,0.45)',
    size: 116,
    lineHeight: 0.98,
    emblem: { draw: gemEmblem, size: 220, overlap: 0.28 },
  },
  skin: gemPainter,
  frame: { border: NECKLACE, notes: velvetCard, vignette: 0.55, dim: 0.28 },
  overlays: { lose: '#ff8fa8', win: '#ffd23f' },
  hud: HUD_SKIN,
};
