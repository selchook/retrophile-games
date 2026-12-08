// Pixel Runner's menu theme (src/core/menu-theme.ts): a pixel-platformer arcade cabinet in the
// game's own retro look (Press Start 2P, with the house's full-height Turkish İ, Ö and Ü in front
// of it) and the colours of its tiles: the grass green and the warm dirt of the ground, the coin's
// gold, the slime's pink and the banded blue of the sky. PLAY is a gold bonus block (a hard pixel
// bevel, a rivet in each corner); the other buttons are blocks of the run's ground, a grass cap
// over speckled dirt; hover and the chosen switch segment wear a gold or white pixel rim, a press
// sinks the block. A strip of grass-topped ground runs round the screen with a spinning gold coin
// in each corner, the how-to sits on a pixel sky panel with a sun and clouds over a strip of grass,
// and the emblem is a jump over a pit: an arc of coins, a gem at its top, a slime and a flag on
// the far side. Hard edges, no blur: every piece is painted once on a canvas under the Ayvago
// intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

const GOLD = 0xffcc00, GRASS = 0x80be1f, DIRT = 0xc58f5c, NIGHT = 0x1d2a3a, PINK = 0xe98af4, SKY = 0x4a8fd6;
const INK = '#1b1410';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/** A rectangle with its corners notched by one pixel step `k` (the pixel art's rounded corner). */
function notched(x: number, y: number, w: number, h: number, k: number): Path2D {
  const p = new Path2D();
  p.moveTo(x + k, y); p.lineTo(x + w - k, y); p.lineTo(x + w - k, y + k); p.lineTo(x + w, y + k); p.lineTo(x + w, y + h - k);
  p.lineTo(x + w - k, y + h - k); p.lineTo(x + w - k, y + h); p.lineTo(x + k, y + h); p.lineTo(x + k, y + h - k); p.lineTo(x, y + h - k);
  p.lineTo(x, y + k); p.lineTo(x + k, y + k); p.closePath();
  return p;
}

/** Speckles of darker dirt, `px` px each, seeded so a size always looks the same. */
function speckle(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, px: number, col: number, seed: number, density = 0.05): void {
  let s = seed >>> 0 || 7;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  c.fillStyle = rgba(shadeColor(col, -0.22));
  for (let yy = y; yy < y + h - px; yy += px) for (let xx = x; xx < x + w - px; xx += px) if (rnd() < density) c.fillRect(xx, yy, px, px);
  c.fillStyle = rgba(shadeColor(col, 0.18));
  for (let yy = y; yy < y + h - px; yy += px) for (let xx = x; xx < x + w - px; xx += px) if (rnd() < density * 0.5) c.fillRect(xx, yy, px, px);
}

/** The grass cap of a ground block: a band with a stepped lower edge and a light top line. */
function grassCap(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, px: number): void {
  c.fillStyle = rgba(GRASS); c.fillRect(x, y, w, h);
  c.fillStyle = rgba(GRASS);
  for (let xx = x, i = 0; xx < x + w; xx += px * 2, i++) if (i % 3 !== 1) c.fillRect(xx, y + h, px * 2, px);
  c.fillStyle = rgba(shadeColor(GRASS, 0.35)); c.fillRect(x, y, w, px);
  c.fillStyle = rgba(shadeColor(GRASS, -0.25));
  for (let xx = x + px * 3; xx < x + w - px; xx += px * 5) c.fillRect(xx, y + px * 2, px, px);
}

/** A pixel coin, face on (`squash` 1) or turning (narrower). */
function pixelCoin(c: CanvasRenderingContext2D, cx: number, cy: number, px: number, squash = 1): void {
  const rows = [[3, 4], [2, 6], [1, 8], [1, 8], [1, 8], [1, 8], [2, 6], [3, 4]];
  const W = 10 * squash;
  const ox = cx - (W * px) / 2, oy = cy - 4 * px;
  rows.forEach(([a, n], r) => {
    const x0 = ox + a * squash * px - px, w = (n * squash + 2) * px;
    c.fillStyle = INK; c.fillRect(Math.round(x0), Math.round(oy + r * px - (r === 0 ? px : 0)), Math.round(w), px * (r === 0 || r === 7 ? 2 : 1));
  });
  rows.forEach(([a, n], r) => {
    const x0 = ox + a * squash * px, w = n * squash * px;
    c.fillStyle = r < 2 ? '#fee481' : r > 5 ? '#caa000' : rgba(GOLD);
    c.fillRect(Math.round(x0), Math.round(oy + r * px), Math.max(px, Math.round(w)), px);
  });
  if (squash > 0.6) {
    c.fillStyle = '#e4b701'; c.fillRect(Math.round(cx - px / 2), Math.round(oy + 2 * px), px, px * 4);
    c.fillStyle = '#ffffff'; c.fillRect(Math.round(ox + 3 * squash * px), Math.round(oy + px * 2), px, px);
  }
}

// ------------------------------------------------------------------ the skin

/**
 * A gold face (PLAY, the gold knob) is a bonus block: gold with a hard two-step bevel and a rivet
 * in each corner. Any other face is a block of the run's ground: a grass cap over speckled dirt
 * in its colour. A press sinks the block, hover wears a gold pixel rim, the chosen switch segment
 * a white one, a disabled block is slate. The track is a dark pit slot; the board night sky.
 */
const blockPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const px = Math.max(3, Math.min(5, Math.round(h / 16)));
  const k = px * 2;
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.fillStyle = INK; c.fill(notched(-px, -px, w + px * 2, h + px * 2, k));
    c.fillStyle = rgba(sunk ? 0x0b1206 : NIGHT); c.fill(notched(0, 0, w, h, k));
    if (sunk) { c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(k, 0, w - 2 * k, px * 2); }
    else {
      c.fillStyle = rgba(SKY, 0.35); c.fillRect(px * 2, px * 2, w - px * 4, px);
      speckle(c, px * 2, px * 4, w - px * 4, h - px * 6, px, NIGHT, o.seed, 0.03);
    }
    return;
  }
  const bonus = o.color === P.primary;
  const col = off ? 0x5a6470 : o.color;
  const dy = down ? px : 0;
  // the drop shadow, hard
  c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill(notched(px, px * 2, w, h, k));
  c.fillStyle = INK; c.fill(notched(-px, -px + dy, w + px * 2, h + px * 2, k + px));
  c.fillStyle = rgba(col); c.fill(notched(0, dy, w, h, k));
  if (bonus && !off) {
    // the bonus block: two-step bevel, light top-left, dark bottom-right
    c.fillStyle = rgba(shadeColor(col, 0.45)); c.fillRect(k, dy, w - 2 * k, px); c.fillRect(0, dy + k, px, h - 2 * k);
    c.fillStyle = rgba(shadeColor(col, 0.2)); c.fillRect(k, dy + px, w - 2 * k, px); c.fillRect(px, dy + k, px, h - 2 * k);
    c.fillStyle = rgba(shadeColor(col, -0.35)); c.fillRect(k, dy + h - px, w - 2 * k, px); c.fillRect(w - px, dy + k, px, h - 2 * k);
    c.fillStyle = rgba(shadeColor(col, -0.18)); c.fillRect(k, dy + h - 2 * px, w - 2 * k, px); c.fillRect(w - 2 * px, dy + k, px, h - 2 * k);
    if (kind !== 'round') {
      for (const [x, y] of [[k + px, dy + k + px], [w - k - 2 * px, dy + k + px], [k + px, dy + h - k - 2 * px], [w - k - 2 * px, dy + h - k - 2 * px]]) {
        c.fillStyle = INK; c.fillRect(x - px / 2, y - px / 2, px * 2, px * 2);
        c.fillStyle = '#fee481'; c.fillRect(x - px / 2, y - px / 2, px, px);
      }
    }
  } else if (!off) {
    // a block of ground: speckled dirt under a grass cap
    const cap = Math.max(px * 3, Math.round(h * 0.26 / px) * px);
    c.save(); c.clip(notched(0, dy, w, h, k));
    speckle(c, 0, dy + cap, w, h - cap, px, col, o.seed);
    // no grass on the dark plate under the Ayvago logo: its white lettering needs dark ground all over
    if (kind !== 'round' && !(kind === 'plate' && o.color === P.board)) grassCap(c, 0, dy, w, cap, px);
    c.fillStyle = rgba(shadeColor(col, -0.3)); c.fillRect(0, dy + h - px, w, px);
    c.restore();
  }
  if (over || on) {
    c.fillStyle = over ? rgba(P.trim) : '#ffffff';
    const t = px;
    c.fillRect(k, -px * 2 + dy, w - 2 * k, t); c.fillRect(k, h + px + dy, w - 2 * k, t);
    c.fillRect(-px * 2, k + dy, t, h - 2 * k); c.fillRect(w + px, k + dy, t, h - 2 * k);
  }
};

/** The how-to card and the pause and result cards: a pixel sky panel, sun and clouds, grass along the bottom. */
const skyPanel: NotesPainter = (c, w, h) => {
  const px = 4;
  c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill(notched(px * 2, px * 3, w, h, px * 3));
  c.fillStyle = INK; c.fill(notched(-px, -px, w + px * 2, h + px * 2, px * 4));
  const inner = notched(0, 0, w, h, px * 3);
  c.save(); c.clip(inner);
  const bands = ['#a3d2ef', '#b7ddf1', '#c9e7f3', '#d6eef4', '#e2f3f7'];
  const bh = Math.ceil((h * 0.8) / bands.length / px) * px;
  bands.forEach((col, i) => { c.fillStyle = col; c.fillRect(0, i * bh, w, bh + 1); });
  c.fillStyle = '#e2f3f7'; c.fillRect(0, bands.length * bh, w, h);
  // the sun, top right, and two clouds
  const sx = w - px * 16, sy = px * 4;
  c.fillStyle = 'rgba(255,240,180,0.6)'; c.fillRect(sx - px, sy + px, px * 9, px * 5); c.fillRect(sx + px, sy - px, px * 5, px * 9);
  c.fillStyle = '#fff3b0'; c.fillRect(sx, sy + px, px * 7, px * 5); c.fillRect(sx + px, sy, px * 5, px * 7);
  const cloud = (x: number, y: number, n: number) => {
    c.fillStyle = '#ffffff';
    c.fillRect(x, y + px * 2, n * px, px * 2); c.fillRect(x + px, y + px, (n - 3) * px, px); c.fillRect(x + px * 2, y, (n - 6) * px, px);
  };
  cloud(px * 6, px * 5, 14); cloud(w * 0.42, px * 3, 10);
  // the ground along the bottom: grass over a strip of dirt
  const gy = h - px * 5;
  c.fillStyle = rgba(DIRT); c.fillRect(0, gy + px * 2, w, px * 3);
  speckle(c, 0, gy + px * 2, w, px * 3, px, DIRT, 11, 0.12);
  grassCap(c, 0, gy, w, px * 2, px);
  c.restore();
  // a hard pixel bevel inside the ink frame
  c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(px * 3, 0, w - px * 6, px); c.fillRect(0, px * 3, px, h - px * 9);
};

/** Round the screen: a strip of grass-topped ground, a spinning gold coin in each corner. */
const GROUND_STRIP: BorderStyle = {
  thick: 18,
  inset: 4,
  edge(c, len, thick) {
    const px = 3;
    c.fillStyle = INK; c.fillRect(0, 0, len, thick);
    c.fillStyle = rgba(DIRT); c.fillRect(0, px, len, thick - px * 2);
    speckle(c, 0, px * 3, len, thick - px * 4, px, DIRT, 5, 0.1);
    grassCap(c, 0, px, len, px * 2, px);
  },
  corner: {
    size: 44,
    inset: 0,
    draw(c, s) {
      c.fillStyle = INK; c.fill(notched(0, 0, s, s, 6));
      c.fillStyle = rgba(NIGHT); c.fill(notched(3, 3, s - 6, s - 6, 4));
      pixelCoin(c, s / 2, s / 2, 3, 1);
    },
  },
};

/** The emblem: a jump over a pit, an arc of coins with a gem at its top, a slime and the flag beyond. */
export function runnerEmblem(c: CanvasRenderingContext2D, size: number): void {
  const px = Math.max(2, Math.round(size / 64));
  const halo = c.createRadialGradient(size / 2, size * 0.55, size * 0.05, size / 2, size * 0.55, size * 0.5);
  halo.addColorStop(0, 'rgba(255,204,0,0.4)'); halo.addColorStop(1, 'rgba(255,204,0,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  const gy = size - px * 16;
  // the two ledges with the pit between them
  for (const [x0, x1] of [[px * 2, px * 24], [size - px * 24, size - px * 2]]) {
    c.fillStyle = INK; c.fillRect(x0 - px, gy - px, x1 - x0 + px * 2, size - gy);
    c.fillStyle = rgba(DIRT); c.fillRect(x0, gy + px * 3, x1 - x0, size - gy - px * 4);
    speckle(c, x0, gy + px * 3, x1 - x0, size - gy - px * 4, px, DIRT, 3, 0.12);
    grassCap(c, x0, gy, x1 - x0, px * 3, px);
  }
  // the arc of coins over the pit, a gem at its top
  for (let i = 0; i < 5; i++) {
    const k = (i + 0.5) / 5, x = px * 20 + k * (size - px * 40), y = gy - px * 10 - Math.sin(k * Math.PI) * px * 22;
    if (i === 2) {
      const gx = Math.round(x), gyy = Math.round(y);
      c.fillStyle = INK; c.fillRect(gx - px * 4, gyy - px * 4, px * 8, px * 8);
      c.fillStyle = '#3ee6ff'; c.fillRect(gx - px * 3, gyy - px * 3, px * 6, px * 6);
      c.fillStyle = '#c8fbff'; c.fillRect(gx - px * 3, gyy - px * 3, px * 3, px * 2);
      c.fillStyle = '#1b9fc0'; c.fillRect(gx, gyy + px, px * 3, px * 2);
    } else pixelCoin(c, x, y, px * 0.8, i % 2 ? 0.5 : 1);
  }
  // the slime on the near ledge, the flag on the far one
  const sx = px * 8, sy = gy - px * 7;
  c.fillStyle = INK; c.fillRect(sx - px, sy - px, px * 12, px * 8);
  c.fillStyle = rgba(PINK); c.fillRect(sx, sy + px, px * 10, px * 6); c.fillRect(sx + px, sy, px * 8, px);
  c.fillStyle = '#f6c9fa'; c.fillRect(sx + px, sy + px, px * 3, px);
  c.fillStyle = INK; c.fillRect(sx + px * 3, sy + px * 3, px, px * 2); c.fillRect(sx + px * 6, sy + px * 3, px, px * 2);
  const fx = size - px * 10;
  c.fillStyle = INK; c.fillRect(fx - px, gy - px * 24, px * 3, px * 24);
  c.fillStyle = '#c7d5d5'; c.fillRect(fx, gy - px * 23, px, px * 23);
  c.fillStyle = INK; c.fillRect(fx + px * 2, gy - px * 24, px * 9, px * 7);
  c.fillStyle = '#73cd4b'; c.fillRect(fx + px * 2, gy - px * 23, px * 8, px * 5);
  c.fillStyle = '#b1e39b'; c.fillRect(fx + px * 2, gy - px * 23, px * 8, px);
}

export const RUNNER_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: GOLD, secondary: DIRT, board: NIGHT, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#a3d2ef', accent: '#ffcc00',
    heading: '#b8327a', body: '#1d2a3a', icon: 0xffffff, shade: 0x0b1206,
  },
  logo: {
    fill: ['#fff6c0', '#ffcc00', '#ff8a00'],
    outline: INK,
    outlineWidth: 0.16,
    rim: '#ffffff',
    depth: '#5a3a10',
    bevel: false,
    shadow: 'rgba(11,18,6,0.55)',
    size: 96,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: runnerEmblem, size: 200, overlap: 0.14 },
  },
  skin: blockPainter,
  frame: { border: GROUND_STRIP, notes: skyPanel, vignette: 0.4, dim: 0.1 },
  overlays: { lose: '#c81e1e', win: '#2f8f1a' },
  // the HUD chips as little night-sky panels with a grass line along the top
  hud: {
    pad: 8,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      const k = Math.min(6, Math.round(h * 0.15));
      c.fillStyle = 'rgba(0,0,0,0.45)'; c.fill(notched(3, 4, w, h, k));
      c.fillStyle = INK; c.fill(notched(-2, -2, w + 4, h + 4, k + 1));
      c.fillStyle = 'rgba(29,42,58,0.92)'; c.fill(notched(0, 0, w, h, k));
      c.fillStyle = rgba(GRASS); c.fillRect(k, 0, w - 2 * k, 3);
      c.fillStyle = rgba(shadeColor(GRASS, 0.35)); c.fillRect(k, 0, w - 2 * k, 1);
    },
    text: '#ffffff', caption: '#ffcc00',
  },
};
