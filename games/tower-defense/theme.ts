// Tower Defense's menu theme (src/core/menu-theme.ts): a field headquarters in the game's retro look
// (Press Start 2P with the house's full-height Turkish İ, Ö and Ü in front of it) and the map's own
// colours: the lawn's army green, the dirt road's brown, the sidebar's dark steel, the gold coins
// and rank chevrons, the cyan build cursor and the red-and-white base barrier. The buttons are
// square steel plates with a hard bevel, a stencilled dashed border and gold rank chevrons at both
// ends (PLAY army green, the rest gunmetal); the switches run along a strip of dirt road, a wall of
// sandbags rings the screen with a turret on its stone base in each corner, the how-to is a field
// map with its grid, a red enemy route and a compass, and the emblem is the game's gun turret on
// its base over the road, in an army shield with a gold star. Hard edges, no blur: every piece is
// painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

const ARMY = 0x4f7a28, GUNMETAL = 0x3a3548, STEEL = 0x1b1825, GOLD = 0xffd23f, CYAN = 0x3ee6ff;
const DIRT = 0xbb8044, RIM = 0x7a4f27, SAND = 0xc9b07a, KHAKI = 0xe6d9a8, RED = 0xe8342a;
const INK = '#0d0b12';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/** Seeded random numbers, so a size always looks the same. */
function seeded(seed: number): () => number {
  let s = (seed >>> 0) || 7;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

// ------------------------------------------------------------------ pixel art

/** Two gold rank chevrons pointing down, `p` px a cell, top-left (x, y): 7 x 7 cells. */
function chevrons(c: CanvasRenderingContext2D, x: number, y: number, p: number): void {
  for (const dy of [0, 3]) {
    for (let i = 0; i < 7; i++) {
      const j = dy + (i < 4 ? i : 6 - i) * 0.5;
      c.fillStyle = INK; c.fillRect(x + i * p - 1, y + Math.round(j * p) * 1 - 1, p + 2, p * 2 + 2);
    }
    for (let i = 0; i < 7; i++) {
      const j = dy + (i < 4 ? i : 6 - i) * 0.5;
      c.fillStyle = rgba(GOLD); c.fillRect(x + i * p, y + Math.round(j * p), p, p * 1.5);
    }
  }
}

/** A rivet: a dark square with a light corner. */
function rivet(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  c.fillStyle = INK; c.fillRect(x - s - 1, y - s - 1, s * 2 + 2, s * 2 + 2);
  c.fillStyle = '#7d7890'; c.fillRect(x - s, y - s, s * 2, s * 2);
  c.fillStyle = '#c9c4d8'; c.fillRect(x - s, y - s, s, s);
}

/** The game's gun turret seen from above on its stone base, `p` px a cell, centred at (cx, cy), barrel at angle `a`. */
function pixelTurret(c: CanvasRenderingContext2D, cx: number, cy: number, p: number, a: number, flash = false): void {
  // the stone base: a rounded square of grey blocks
  const base = ['..kkkkkkkk..', '.kssssssssk.', 'ksssllssllsk', 'kslssssssssk', 'kssssddssssk', 'ksssddddsssk', 'ksssddddsssk', 'kssssddssssk', 'kssssssssslk', 'ksllssssllsk', '.kssssssssk.', '..kkkkkkkk..'];
  const ox = cx - 6 * p, oy = cy - 6 * p;
  base.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = ch === 'k' ? INK : ch === 's' ? '#9aa1ab' : ch === 'l' ? '#c3c9d1' : '#6b717c';
    c.fillRect(ox + i * p, oy + j * p, p, p);
  }));
  // the turret: a green dome with a barrel
  c.save();
  c.translate(cx, cy);
  c.rotate(a);
  c.fillStyle = INK; c.fillRect(-p * 1.5, -p * 8, p * 3, p * 7);
  c.fillStyle = '#5c6372'; c.fillRect(-p * 0.5 - 1, -p * 8 + 1, p + 2, p * 6);
  c.fillStyle = '#c3c9d1'; c.fillRect(-p * 0.5, -p * 8 + 1, p * 0.5, p * 6);
  if (flash) {
    c.fillStyle = 'rgba(255,210,80,0.9)'; c.fillRect(-p * 2, -p * 11, p * 4, p * 3);
    c.fillStyle = '#fff6c8'; c.fillRect(-p, -p * 10.5, p * 2, p * 2);
  }
  const dome = ['.kkkk.', 'kgggGk', 'kggGGk', 'kgdggk', 'kddggk', '.kkkk.'];
  dome.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = ch === 'k' ? INK : ch === 'g' ? rgba(ARMY) : ch === 'G' ? rgba(shadeColor(ARMY, 0.35)) : rgba(shadeColor(ARMY, -0.35));
    c.fillRect((i - 3) * p, (j - 3) * p, p, p);
  }));
  c.restore();
}

/** One sandbag, w x h, top-left (x, y): tan with a darker seam and a light top edge. */
function sandbag(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  c.fillStyle = INK; c.fillRect(x, y, w, h);
  c.fillStyle = rgba(SAND); c.fillRect(x + 2, y + 2, w - 4, h - 4);
  c.fillStyle = rgba(shadeColor(SAND, 0.3)); c.fillRect(x + 4, y + 2, w - 8, 2);
  c.fillStyle = rgba(shadeColor(SAND, -0.3)); c.fillRect(x + 2, y + h - 4, w - 4, 2);
  c.fillStyle = rgba(shadeColor(SAND, -0.22)); c.fillRect(x + w / 2 - 1, y + 3, 2, h - 6);
}

// ------------------------------------------------------------------ the skin

/**
 * The steel plate: a square face in the piece's colour with an ink outline, a hard bevel (light top
 * and left, dark bottom and right), a stencilled dashed border and gold rank chevrons at both ends
 * (rivets on the small plates); a press inverts the bevel and sinks it. Hover wears a gold rim, the
 * chosen switch segment the cyan of the build cursor, a disabled plate is slate. The track is a
 * strip of the map's dirt road; the board the sidebar's dark steel.
 */
const steelPainter: SkinPainter = (c, kind, w, h, o) => {
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'track') { road(c, w, h, o.seed); return; }
  if (kind === 'board') { steelSlab(c, w, h); return; }
  const col = off ? 0x55535e : o.color;
  const dy = down ? 3 : 0;
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(4, 8, w, h);
  c.fillStyle = INK; c.fillRect(-3, -3 + dy, w + 6, h + 6);
  c.fillStyle = rgba(col); c.fillRect(0, dy, w, h);
  const b = Math.max(4, Math.round(h * 0.08));
  const light = rgba(shadeColor(col, 0.35)), dark = rgba(shadeColor(col, -0.5));
  c.fillStyle = down ? dark : light; c.fillRect(0, dy, w, b); c.fillRect(0, dy, b, h);
  c.fillStyle = down ? light : dark; c.fillRect(0, dy + h - b, w, b); c.fillRect(w - b, dy, b, h);
  // brushed steel: a few faint horizontal streaks
  const rnd = seeded(o.seed);
  c.fillStyle = rgba(shadeColor(col, 0.15), 0.5);
  for (let i = 0; i < Math.round(w / 30); i++) c.fillRect(b + rnd() * (w - 2 * b - 40), dy + b + 3 + rnd() * (h - 2 * b - 8), 20 + rnd() * 30, 2);
  if (!off && kind !== 'round') {
    // the stencilled dashed border
    const m = b + 5;
    c.fillStyle = rgba(shadeColor(col, -0.38));
    for (let x = m; x < w - m; x += 12) { c.fillRect(x, dy + m, 7, 2); c.fillRect(x, dy + h - m - 2, 7, 2); }
    for (let y = m; y < h - m; y += 12) { c.fillRect(m, dy + y, 2, 7); c.fillRect(w - m - 2, dy + y, 2, 7); }
    if (kind === 'button' && w >= 240 && h >= 70) {
      const p = Math.max(3, Math.round(h / 24));
      chevrons(c, m + 10, dy + h / 2 - 3.5 * p, p);
      chevrons(c, w - m - 10 - 7 * p, dy + h / 2 - 3.5 * p, p);
    } else if (h >= 40) {
      const s = Math.max(2, Math.round(h / 26)), q = b + 4 + s;
      for (const [x, y] of [[q, q], [w - q, q], [q, h - q], [w - q, h - q]]) rivet(c, x, dy + y, s);
    }
  }
  if (over || on) {
    c.lineWidth = 5; c.strokeStyle = rgba(over ? GOLD : CYAN); c.strokeRect(-2.5, -2.5 + dy, w + 5, h + 5);
  }
};

/** A strip of the map's dirt road: the dark rim, the dirt, two wheel ruts and pebbles. */
function road(c: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  c.fillStyle = INK; c.fillRect(-3, -3, w + 6, h + 6);
  c.fillStyle = rgba(RIM); c.fillRect(0, 0, w, h);
  c.fillStyle = rgba(DIRT); c.fillRect(0, 4, w, h - 8);
  c.fillStyle = rgba(shadeColor(DIRT, -0.25)); c.fillRect(0, Math.round(h * 0.3), w, 3); c.fillRect(0, Math.round(h * 0.68), w, 3);
  const rnd = seeded(seed);
  for (let i = 0; i < Math.round(w / 10); i++) {
    c.fillStyle = rnd() < 0.5 ? rgba(shadeColor(DIRT, -0.35)) : rgba(shadeColor(DIRT, 0.25));
    c.fillRect(Math.round(rnd() * (w - 3)), Math.round(4 + rnd() * (h - 11)), rnd() < 0.2 ? 4 : 2, 2);
  }
  c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(0, 4, w, 3);
}

/** The sidebar's dark steel: diagonal brushing, a bevelled rim and rivets in the corners. */
function steelSlab(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(6, 10, w, h);
  c.fillStyle = INK; c.fillRect(0, 0, w, h);
  c.fillStyle = rgba(GUNMETAL); c.fillRect(3, 3, w - 6, h - 6);
  c.fillStyle = rgba(STEEL); c.fillRect(8, 8, w - 16, h - 16);
  c.save(); c.beginPath(); c.rect(8, 8, w - 16, h - 16); c.clip();
  c.strokeStyle = 'rgba(255,255,255,0.03)'; c.lineWidth = 2;
  for (let y = -w; y < h; y += 14) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + w); c.stroke(); }
  c.restore();
  c.fillStyle = rgba(GOLD, 0.45); c.fillRect(18, 12, w - 36, 2);
  for (const [x, y] of [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]]) rivet(c, x, y, 3);
}

/** The how-to card and the pause and result screens' card: a field map in a steel frame. */
const mapCard: NotesPainter = (c, w, h) => {
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(6, 10, w, h);
  c.fillStyle = INK; c.fillRect(0, 0, w, h);
  c.fillStyle = rgba(GUNMETAL); c.fillRect(3, 3, w - 6, h - 6);
  c.fillStyle = rgba(shadeColor(GUNMETAL, 0.25)); c.fillRect(3, 3, w - 6, 3);
  const fx = 12, fy = 12, fw = w - 24, fh = h - 24;
  c.fillStyle = INK; c.fillRect(fx - 2, fy - 2, fw + 4, fh + 4);
  c.fillStyle = rgba(KHAKI); c.fillRect(fx, fy, fw, fh);
  c.save(); c.beginPath(); c.rect(fx, fy, fw, fh); c.clip();
  // map squares
  c.fillStyle = 'rgba(90,70,30,0.12)';
  for (let x = fx + 40; x < fx + fw; x += 40) c.fillRect(x, fy, 2, fh);
  for (let y = fy + 40; y < fy + fh; y += 40) c.fillRect(fx, y, fw, 2);
  // a patch of wood, a river and the enemy route with its X, all pale behind the text
  c.fillStyle = 'rgba(79,122,40,0.16)';
  for (let i = 0; i < 6; i++) c.fillRect(fx + fw - 120 + (i % 3) * 22, fy + 18 + Math.floor(i / 3) * 18, 18, 14);
  c.fillStyle = 'rgba(62,140,200,0.16)';
  for (let y = fy; y < fy + fh; y += 4) c.fillRect(fx + 22 + Math.round(Math.sin(y / 30) * 8), y, 8, 4);
  c.fillStyle = rgba(RED, 0.4);
  for (let x = fx + 40; x < fx + 160; x += 12) c.fillRect(x, fy + fh - 30, 7, 3);
  for (let y = fy + fh - 30; y > fy + fh - 90; y -= 12) c.fillRect(fx + 160, y - 7, 3, 7);
  c.fillRect(fx + 152, fy + fh - 100, 4, 4); c.fillRect(fx + 164, fy + fh - 100, 4, 4); c.fillRect(fx + 158, fy + fh - 94, 4, 4);
  c.fillRect(fx + 152, fy + fh - 88, 4, 4); c.fillRect(fx + 164, fy + fh - 88, 4, 4);
  c.restore();
  // a small compass in the top-right corner
  const cx = fx + fw - 26, cy = fy + 26;
  c.fillStyle = 'rgba(60,45,20,0.5)'; c.fillRect(cx - 1, cy - 14, 3, 28); c.fillRect(cx - 14, cy - 1, 28, 3);
  c.fillStyle = rgba(RED, 0.75); c.fillRect(cx - 2, cy - 14, 5, 8);
  for (const [x, y] of [[8, 8], [w - 8, 8], [8, h - 8], [w - 8, h - 8]]) rivet(c, x, y, 2);
};

/** The emblem: the game's gun turret on its base over the road, in an army shield with a gold star. */
export function fortEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  const p = Math.max(2, Math.round(4 * u));
  const shield = (inset: number): Path2D => {
    const s = new Path2D();
    const x0 = 22 * u + inset, x1 = 178 * u - inset, y0 = 20 * u + inset, ym = 128 * u, y1 = 186 * u - inset;
    s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, ym); s.lineTo(100 * u, y1); s.lineTo(x0, ym); s.closePath();
    return s;
  };
  c.fillStyle = INK; c.fill(shield(-4 * u));
  c.fillStyle = rgba(GOLD); c.fill(shield(0));
  c.fillStyle = INK; c.fill(shield(6 * u));
  const face = shield(9 * u);
  c.save(); c.clip(face);
  // the lawn in mown squares, the road across it
  for (let j = 0; j < 10; j++) for (let i = 0; i < 10; i++) {
    c.fillStyle = (i + j) % 2 ? '#3f9b4c' : '#43a251';
    c.fillRect(i * 20 * u, j * 20 * u, 20 * u, 20 * u);
  }
  c.save(); c.translate(100 * u, 110 * u); c.rotate(-0.5);
  c.fillStyle = rgba(RIM); c.fillRect(-140 * u, 26 * u, 280 * u, 40 * u);
  c.fillStyle = rgba(DIRT); c.fillRect(-140 * u, 30 * u, 280 * u, 32 * u);
  c.fillStyle = 'rgba(255,230,150,0.55)';
  for (let x = -120; x < 140; x += 46) { c.fillRect(x * u, 44 * u, 14 * u, 4 * u); }
  c.restore();
  c.restore();
  pixelTurret(c, 100 * u, 96 * u, p, 0.62, true);
  // the gold army star on the shield's top band
  const sx = 100 * u, sy = 20 * u;
  c.fillStyle = INK; c.fillRect(sx - 4 * p, sy - 3 * p, 8 * p, 6 * p);
  c.fillStyle = rgba(GOLD);
  c.fillRect(sx - p * 0.5, sy - 2.5 * p, p, p); c.fillRect(sx - 3.5 * p, sy - 1.5 * p, 7 * p, p);
  c.fillRect(sx - 2.5 * p, sy - 0.5 * p, 5 * p, p); c.fillRect(sx - 1.5 * p, sy + 0.5 * p, 3 * p, p);
  c.fillRect(sx - 2.5 * p, sy + 1.5 * p, 2 * p, p); c.fillRect(sx + 0.5 * p, sy + 1.5 * p, 2 * p, p);
}

/** Round the screen: a wall of sandbags, a turret on its stone base in each corner. */
const SANDBAGS: BorderStyle = {
  thick: 20,
  inset: 4,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 0, len, thick);
    const bw = 34, bh = thick / 2;
    for (let row = 0; row < 2; row++) {
      for (let x = row ? -bw / 2 : 0; x < len; x += bw) sandbag(c, x, row * bh, bw, bh);
    }
  },
  corner: {
    size: 60,
    inset: 0,
    draw(c, size) {
      c.fillStyle = INK; c.fillRect(0, 0, size, size);
      c.fillStyle = rgba(GUNMETAL); c.fillRect(3, 3, size - 6, size - 6);
      c.fillStyle = '#2d6b35'; c.fillRect(6, 6, size - 12, size - 12);
      const p = Math.max(2, Math.floor((size - 12) / 13));
      pixelTurret(c, size / 2, size / 2 + p, p, -0.78);
    },
  },
};

export const TD_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: ARMY, secondary: GUNMETAL, board: STEEL, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#e9dcc0', accent: '#ffd23f',
    heading: '#7a4f27', body: '#2a2214', icon: 0xffffff, shade: 0x050806,
  },
  logo: {
    fill: ['#f4f8dc', '#cfe08a', '#7da03a'],
    outline: '#0d0b12',
    outlineWidth: 0.12,
    rim: '#ffd23f',
    depth: '#2b3a12',
    bevel: false,
    shadow: 'rgba(0,0,0,0.6)',
    size: 100,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: fortEmblem, size: 210, overlap: 0.16 },
  },
  skin: steelPainter,
  frame: { border: SANDBAGS, notes: mapCard, vignette: 0.5, dim: 0.16 },
  // the HUD chips (lives, the wave counter, the gold, the pause button) as little steel plates with rivets
  hud: {
    pad: 8,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(2, 4, w, h);
      c.fillStyle = INK; c.fillRect(-2, -2, w + 4, h + 4);
      c.fillStyle = rgba(GUNMETAL); c.fillRect(0, 0, w, h);
      c.fillStyle = rgba(shadeColor(GUNMETAL, 0.3)); c.fillRect(0, 0, w, 2);
      c.fillStyle = 'rgba(22,20,30,0.96)'; c.fillRect(3, 3, w - 6, h - 6);
      c.fillStyle = rgba(GOLD, 0.6); c.fillRect(8, h - 6, w - 16, 2);
      if (h >= 34) for (const x of [6, w - 6]) { c.fillStyle = '#7d7890'; c.fillRect(x - 1.5, h / 2 - 1.5, 3, 3); }
    },
    text: '#ffffff', caption: '#ffd23f',
  },
  overlays: { lose: '#b3261e', win: '#2f6b1f', titles: ['victory'] },
};
