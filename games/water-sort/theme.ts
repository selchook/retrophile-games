// Water Sort's menu theme (src/core/menu-theme.ts): the lab bench of the game, glass and coloured
// water on a deep night-blue, in Grandstander, round and bubbly like the liquid. The buttons are
// glass vials lying on their side, filled with water in their colour (PLAY cyan, the second
// choice pink) with a wavy surface, a few bubbles and a shine on the glass; a press tilts the
// water. The knobs are round flasks, the switches sit in an empty glass tube, a glass pipe of
// coloured water runs round the screen with a bubbling orb in each corner, the how-to is written on
// a frosted glass card with a tube of four colours along its top, and a tube pouring into another
// stands behind the logo. Every piece is painted once on a canvas under the Ayvago intro; nothing
// here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { GRANDSTANDER } from '@core/fonts/grandstander';
import { LIQUIDS } from './art';

/** The level-clear card's height for a banner of `n` lines (PlayScene; widths board.ts bannerW 660 / 680). */
export const clearCardH = (n: number): number => 66 + n * 36;

const CYAN = 0x22b8d6, PINK = 0xff5fae, NIGHT = 0x161236, GOLD = 0xffd23f;
const INK = '#0c1030';
const GLASS = 'rgba(216,244,255,0.9)';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A pseudo-random number in [0, 1) from a seed and an index (stable bubbles per piece). */
const rnd = (seed: number, i: number): number => {
  const x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * Water in its colour inside the current clip, from a wavy surface at `top` down to `bottom`:
 * a light-to-dark body, a bright line on the surface and a few bubbles. `tilt` leans the surface
 * (a pressed button sloshes).
 */
function water(c: CanvasRenderingContext2D, x0: number, x1: number, top: number, bottom: number, col: number, seed: number, tilt = 0, amp = 3): void {
  const w = x1 - x0;
  const surf = (x: number) => top + Math.sin(((x - x0) / w) * Math.PI * 4 + seed) * amp + ((x - x0) / w - 0.5) * tilt;
  const path = new Path2D();
  path.moveTo(x0, bottom);
  for (let x = x0; x <= x1; x += 4) path.lineTo(x, surf(x));
  path.lineTo(x1, surf(x1));
  path.lineTo(x1, bottom);
  path.closePath();
  const g = c.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, rgba(shadeColor(col, 0.3)));
  g.addColorStop(0.35, rgba(col));
  g.addColorStop(1, rgba(shadeColor(col, -0.35)));
  c.fillStyle = g; c.fill(path);
  c.beginPath();
  for (let x = x0; x <= x1; x += 4) (x === x0 ? c.moveTo(x, surf(x)) : c.lineTo(x, surf(x)));
  c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 2.5; c.stroke();
  // bubbles rising through it
  const n = Math.max(2, Math.round(w / 60));
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,0.5)'; c.fillStyle = 'rgba(255,255,255,0.12)';
  for (let i = 0; i < n; i++) {
    const bx = x0 + 10 + rnd(seed, i) * (w - 20), by = top + 8 + rnd(seed, i + 9) * Math.max(4, bottom - top - 16);
    const br = 2 + rnd(seed, i + 3) * 3;
    c.beginPath(); c.arc(bx, by, br, 0, Math.PI * 2); c.fill(); c.stroke();
  }
}

/**
 * The glass skin: buttons and plates are vials lying on their side, water in their colour up to
 * three quarters with a wavy surface; hover lights the glass, a press tilts the water and pushes
 * the vial down, the chosen switch segment has a gold rim, a disabled one holds slate water. The
 * knobs are round flasks, the track an empty glass tube, the board a frosted glass panel.
 */
const glassPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track', r = sunk ? h / 2 : 24;
    const shape = rounded(0, 0, w, h, r);
    c.save(); c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = sunk ? 6 : 18; c.shadowOffsetY = sunk ? 0 : 6;
    c.fillStyle = sunk ? 'rgba(6,8,26,0.9)' : 'rgba(18,16,48,0.9)'; c.fill(shape); c.restore();
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,0.13)'); g.addColorStop(0.45, 'rgba(255,255,255,0.02)'); g.addColorStop(1, 'rgba(62,230,255,0.1)');
    c.fillStyle = g; c.fill(shape);
    if (!sunk) {
      // a few bubbles drifting up the glass
      c.save(); c.clip(shape);
      c.strokeStyle = 'rgba(160,240,255,0.16)'; c.lineWidth = 2;
      for (let i = 0; i < Math.round((w * h) / 9000); i++) {
        c.beginPath(); c.arc(rnd(o.seed, i) * w, rnd(o.seed, i + 40) * h, 3 + rnd(o.seed, i + 80) * 7, 0, Math.PI * 2); c.stroke();
      }
      c.restore();
    }
    c.save(); c.shadowColor = '#3ee6ff'; c.shadowBlur = sunk ? 0 : 14;
    c.lineWidth = sunk ? 2.5 : 3; c.strokeStyle = sunk ? 'rgba(216,244,255,0.5)' : 'rgba(143,233,255,0.85)'; c.stroke(rounded(1.5, 1.5, w - 3, h - 3, r - 1));
    c.restore();
    if (sunk) { c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 2; c.beginPath(); c.moveTo(r, 4); c.lineTo(w - r, 4); c.stroke(); }
    return;
  }
  const col = off ? 0x4a5470 : o.color;
  const dy = down ? 3 : 0;
  if (kind === 'round') {
    // a round flask seen from the front: glass ball, water in its lower two thirds
    const r = Math.min(w, h) / 2 - 5, cx = w / 2, cy = h / 2 + dy;
    c.save(); c.shadowColor = over ? rgba(P.trim, 0.9) : 'rgba(0,0,0,0.55)'; c.shadowBlur = over ? 16 : 8; c.shadowOffsetY = over ? 0 : 4;
    c.fillStyle = 'rgba(10,14,40,0.9)'; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill(); c.restore();
    c.save(); c.beginPath(); c.arc(cx, cy, r - 2, 0, Math.PI * 2); c.clip();
    water(c, cx - r, cx + r, cy - r * 0.3, cy + r, col, o.seed, down ? r * 0.5 : 0, 2);
    c.restore();
    c.lineWidth = on || over ? 4 : 3; c.strokeStyle = on || over ? rgba(P.trim) : GLASS;
    c.beginPath(); c.arc(cx, cy, r - 1, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.arc(cx, cy, r * 0.7, Math.PI * 1.1, Math.PI * 1.45); c.stroke();
    return;
  }
  const bh = h - 4, r = Math.min(bh / 2, 30);
  const shape = rounded(0, dy, w, bh, r);
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.85) : 'rgba(0,0,0,0.55)'; c.shadowBlur = over ? 18 : 10; c.shadowOffsetY = over ? 0 : 5;
  c.fillStyle = 'rgba(10,14,40,0.92)'; c.fill(shape);
  c.restore();
  c.save(); c.clip(rounded(2, dy + 2, w - 4, bh - 4, r - 2));
  water(c, 0, w, dy + bh * 0.24, dy + bh, col, o.seed, down ? bh * 0.35 : 0);
  // the glass: a soft sheen over the top and a bright streak
  const g = c.createLinearGradient(0, dy, 0, dy + bh);
  g.addColorStop(0, 'rgba(255,255,255,0.2)'); g.addColorStop(0.3, 'rgba(255,255,255,0.03)'); g.addColorStop(1, 'rgba(0,0,0,0.12)');
  c.fillStyle = g; c.fillRect(0, dy, w, bh);
  c.restore();
  c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 3; c.lineCap = 'round';
  c.beginPath(); c.moveTo(r * 0.9, dy + bh * 0.14); c.lineTo(Math.min(w - r, r * 0.9 + w * 0.3), dy + bh * 0.14); c.stroke();
  c.lineWidth = on || over ? 4 : 3; c.strokeStyle = on ? rgba(P.trim) : over ? rgba(shadeColor(P.trim, 0.3)) : GLASS;
  c.stroke(rounded(1.5, dy + 1.5, w - 3, bh - 3, r - 1));
};

/** A small tube lying on its side with segments of water (the notes card's top, the border). */
function lyingTube(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cols: number[], seg?: number): void {
  const shape = rounded(x, y, w, h, h / 2);
  c.fillStyle = 'rgba(10,14,40,0.9)'; c.fill(shape);
  c.save(); c.clip(rounded(x + 1.5, y + 1.5, w - 3, h - 3, h / 2 - 1.5));
  const step = seg ?? w / cols.length;
  for (let i = 0, sx = x; sx < x + w; i++, sx += step) {
    const col = cols[i % cols.length];
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, rgba(shadeColor(col, 0.35))); g.addColorStop(0.5, rgba(col)); g.addColorStop(1, rgba(shadeColor(col, -0.3)));
    c.fillStyle = g; c.fillRect(sx, y + h * 0.18, step + 0.5, h);
  }
  c.restore();
  c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = Math.max(1, h * 0.12); c.lineCap = 'round';
  c.beginPath(); c.moveTo(x + h / 2, y + h * 0.3); c.lineTo(x + w - h / 2, y + h * 0.3); c.stroke();
  c.strokeStyle = GLASS; c.lineWidth = Math.max(1.5, h * 0.14); c.stroke(rounded(x + 0.5, y + 0.5, w - 1, h - 1, h / 2));
}

/** The frosted glass card behind the how-to and on the pause and result screens. */
const glassCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 26);
  c.save(); c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 22; c.shadowOffsetY = 8;
  c.fillStyle = 'rgba(16,16,46,0.94)'; c.fill(shape); c.restore();
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255,255,255,0.13)'); g.addColorStop(0.4, 'rgba(255,255,255,0.02)'); g.addColorStop(1, 'rgba(62,230,255,0.12)');
  c.fillStyle = g; c.fill(shape);
  // bubbles in the lower corners
  c.save(); c.clip(shape);
  c.strokeStyle = 'rgba(160,240,255,0.2)'; c.lineWidth = 2;
  for (const [bx, by, br] of [[0.06, 0.9, 9], [0.1, 0.78, 5], [0.04, 0.68, 4], [0.94, 0.88, 8], [0.9, 0.76, 4.5], [0.96, 0.66, 3.5]]) {
    c.beginPath(); c.arc(bx * w, by * h, br, 0, Math.PI * 2); c.stroke();
  }
  c.restore();
  c.save(); c.shadowColor = '#3ee6ff'; c.shadowBlur = 12;
  c.lineWidth = 3; c.strokeStyle = 'rgba(143,233,255,0.85)'; c.stroke(rounded(1.5, 1.5, w - 3, h - 3, 25));
  c.restore();
  // a little tube of four colours lying along the top edge
  lyingTube(c, w / 2 - 70, 8, 140, 20, [LIQUIDS[0], LIQUIDS[2], LIQUIDS[3], LIQUIDS[1]]);
};

/** One test tube for the emblem: glass, water layers (bottom first), lip; drawn upright at (0, 0) = mouth. */
function emblemTube(c: CanvasRenderingContext2D, u: number, layers: number[], mouth = 0): void {
  const w = 26 * u, h = 84 * u, lay = 17 * u;
  const body = new Path2D();
  body.moveTo(-w / 2, 0); body.lineTo(-w / 2, h - w / 2); body.arc(0, h - w / 2, w / 2, Math.PI, 0, true); body.lineTo(w / 2, 0); body.closePath();
  c.fillStyle = 'rgba(10,14,40,0.85)'; c.fill(body);
  c.save(); c.clip(body);
  for (let i = 0; i < layers.length; i++) {
    const col = LIQUIDS[layers[i]];
    const y = h - (i + 1) * lay - 2 * u;
    c.fillStyle = rgba(col); c.fillRect(-w / 2, y, w, lay + (i === 0 ? 4 * u : 0.5));
    c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(-w / 2, y, w, 2.5 * u);
  }
  // a tipped tube's water gathers at the mouth, running out
  if (mouth) { c.fillStyle = rgba(LIQUIDS[6]); c.fillRect(w / 2 - w * 0.55, 0, w * 0.55, mouth * u); }
  c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(-w / 2 + 4 * u, 8 * u, 3.5 * u, h - 22 * u);
  c.restore();
  c.lineWidth = 2.6 * u; c.strokeStyle = GLASS; c.stroke(body);
  c.fillStyle = GLASS; c.fill(rounded(-w / 2 - 3 * u, -3 * u, w + 6 * u, 6 * u, 3 * u));
}

/** The emblem: a tube tipping cyan water into another that holds three colours. */
export function pourEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100, k = u * 0.68;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 4 * u, 4 * u, 0, 4 * u, 50 * u);
  halo.addColorStop(0, 'rgba(62,230,255,0.42)'); halo.addColorStop(1, 'rgba(62,230,255,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  // the stream from the tipped tube's mouth down into the upright one
  c.fillStyle = rgba(LIQUIDS[6]); c.fill(rounded(25.5 * u, -30 * u, 5 * u, 24 * u, 2.5 * u));
  // the upright tube (right): red, blue, yellow and the cyan arriving
  c.save(); c.translate(28 * u, -14 * u); emblemTube(c, k, [0, 1, 2, 6]); c.restore();
  // the tipped tube (left), leaning in over it, its last cyan running out
  c.save(); c.translate(22 * u, -31 * u); c.rotate(1.75);
  emblemTube(c, k, [], 26); c.restore();
  // bubbles
  c.strokeStyle = 'rgba(200,250,255,0.8)'; c.lineWidth = 1.6 * u;
  for (const [bx, by, br] of [[-30, 22, 4], [-20, 34, 2.6], [-38, 8, 2], [44, -30, 3], [42, -18, 1.8]]) {
    c.beginPath(); c.arc(bx * u, by * u, br * u, 0, Math.PI * 2); c.stroke();
  }
  c.restore();
}

/** Round the screen: a glass pipe of coloured water, a bubbling orb in each corner. */
const PIPE_BORDER: BorderStyle = {
  thick: 18,
  inset: 8,
  edge(c, len, thick) {
    lyingTube(c, 0, (thick - 10) / 2, len, 10, [LIQUIDS[6], LIQUIDS[7], LIQUIDS[2], LIQUIDS[3], LIQUIDS[5], LIQUIDS[4]], 64);
  },
  corner: {
    size: 52,
    inset: 4,
    draw(c, size) {
      const r = size / 2 - 6, cx = size / 2, cy = size / 2;
      const g = c.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 2, cx, cy, r);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, rgba(LIQUIDS[6])); g.addColorStop(0.7, rgba(LIQUIDS[5])); g.addColorStop(1, rgba(shadeColor(LIQUIDS[5], -0.4)));
      c.save(); c.shadowColor = 'rgba(62,230,255,0.7)'; c.shadowBlur = 10;
      c.fillStyle = g; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill(); c.restore();
      c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1.5;
      for (const [bx, by, br] of [[0.1, 0.15, 3], [-0.25, 0.3, 2], [0.3, -0.05, 1.6]]) {
        c.beginPath(); c.arc(cx + bx * r * 2, cy + by * r * 2, br, 0, Math.PI * 2); c.stroke();
      }
      c.lineWidth = 3; c.strokeStyle = GLASS; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
    },
  },
};

/**
 * The HUD chips: a glass tube lying on its side, dark night glass with a shallow band of cyan water
 * along the bottom, a bright streak on top and the glowing glass rim of the boards. Straight runs
 * only, so the 3-slice stretch keeps the tube whole.
 */
export const HUD_SKIN: HudSkin = {
  pad: 12,
  font: GRANDSTANDER,
  weight: '900',
  text: '#ffffff',
  caption: '#7ff0ff',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const r = Math.min(h / 2, 22);
    const shape = rounded(0, 0, w, h, r);
    c.save(); c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 9; c.shadowOffsetY = 3;
    c.fillStyle = 'rgba(12,14,42,0.9)'; c.fill(shape); c.restore();
    c.save(); c.clip(rounded(2, 2, w - 4, h - 4, r - 2));
    const wt = h * 0.8;
    const wg = c.createLinearGradient(0, wt, 0, h);
    wg.addColorStop(0, rgba(shadeColor(CYAN, 0.2), 0.55)); wg.addColorStop(1, rgba(shadeColor(CYAN, -0.3), 0.6));
    c.fillStyle = wg; c.fillRect(0, wt, w, h - wt);
    c.fillStyle = 'rgba(200,250,255,0.5)'; c.fillRect(0, wt, w, 1.2);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,0.16)'); g.addColorStop(0.35, 'rgba(255,255,255,0.02)'); g.addColorStop(1, 'rgba(0,0,0,0.1)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.restore();
    c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(r * 0.8, h * 0.16); c.lineTo(Math.max(r * 0.8 + 1, w - r * 0.8), h * 0.16); c.stroke();
    c.save(); c.shadowColor = '#3ee6ff'; c.shadowBlur = 7;
    c.lineWidth = 2.5; c.strokeStyle = 'rgba(143,233,255,0.85)'; c.stroke(rounded(1.5, 1.5, w - 3, h - 3, r - 1));
    c.restore();
    c.restore();
  },
};

export const WATER_THEME: MenuTheme = {
  font: GRANDSTANDER,
  fontScale: 0.94,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: CYAN, secondary: PINK, board: NIGHT, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#9fb4d8', accent: '#ffd23f',
    heading: '#7ff0ff', body: '#e8f6ff', icon: 0xffffff, shade: 0x050418,
  },
  logo: {
    fill: ['#ffffff', '#a8f4ff', '#3cc8ff'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#ff5fae',
    depth: '#1d2a6e',
    shadow: 'rgba(62,230,255,0.45)',
    size: 108,
    upper: true,
    lineHeight: 0.95,
    emblem: { draw: pourEmblem, size: 220, overlap: 0.26 },
  },
  skin: glassPainter,
  frame: { border: PIPE_BORDER, notes: glassCard, vignette: 0.55, dim: 0.3 },
  overlays: { lose: '#ff8a8a', win: '#ffd23f', titles: ['stuck', 'timeUp'] },
  cards: [...[660, 680].flatMap((w) => [2, 3, 4, 5].map((n) => ({ w, h: clearCardH(n) })))],
  hud: HUD_SKIN,
};
