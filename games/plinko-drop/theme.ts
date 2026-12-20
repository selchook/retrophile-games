// Peg Drop's menu theme (src/core/menu-theme.ts): Shrikhand, a prize-show peg board under the
// studio lights, in the game's own neon (the board's violet, the jackpot's pink, the gold balls
// and the pockets' colours). The buttons are glossy marquee panels with a row of chaser bulbs
// along their foot (PLAY the jackpot pink, the rest violet), the switches sit in a dark glass
// slot, marquee bulbs run round the screen with a gold star in each corner, the how-to is on the
// board's own dark glass with faint pegs and the coloured pockets along its foot, and a little peg
// board with a gold ball zigzagging down it stands behind the gold logo. Every piece is painted
// once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type HudSkin, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';
import { SHRIKHAND } from '@core/fonts/shrikhand';

const PINK = 0xff4fa3, VIOLET = 0x6a3fd0, NIGHT = 0x140f2a, GOLD = 0xffd23f, CYAN = 0x3ee6ff;
const INK = '#120a2a';
/** The pockets' colours, left to right as on a typical board: 5, 10, 20, 25, 50, 100. */
const POCKETS = [0x2b6cb0, 0x2f855a, 0x38a169, 0xb7791f, 0xdd6b20, 0xe53e3e];

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

function star(c: CanvasRenderingContext2D, x: number, y: number, ro: number, ri: number): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? ri : ro; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  c.closePath();
}

/** A lit marquee bulb: a glow, a warm glass bead, a hot spot. */
function bulb(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: number, lit = true): void {
  if (lit) {
    const g = c.createRadialGradient(x, y, 0, x, y, r * 2.6);
    g.addColorStop(0, rgba(col, 0.55)); g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g; c.fillRect(x - r * 2.6, y - r * 2.6, r * 5.2, r * 5.2);
  }
  const b = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  b.addColorStop(0, '#ffffff'); b.addColorStop(0.45, rgba(lit ? col : shadeColor(col, -0.5))); b.addColorStop(1, rgba(shadeColor(col, -0.45)));
  c.fillStyle = b; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
}

/** A glossy peg (the game's chrome-violet look). */
function peg(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#cfc6ff'); g.addColorStop(1, '#6d5cc4');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
}

/** A gold ball with its highlight. */
function goldBall(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.save();
  c.shadowColor = 'rgba(255,210,63,0.8)'; c.shadowBlur = r * 0.9;
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#fffbe0'); g.addColorStop(0.45, '#ffd23f'); g.addColorStop(1, '#b7791f');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.restore();
}

// ------------------------------------------------------------------ the skin

/**
 * The marquee panel: a glossy face in the piece's colour (PLAY the jackpot pink, the rest the
 * board's violet) under a gold rim, a gloss band, and a row of chaser bulbs along its foot. Hover
 * glows gold, a press sinks it and dims the bulbs, the chosen switch segment has a cyan rim, a
 * disabled piece is slate. The track is a dark glass slot; the board the game's night glass.
 */
const marqueePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(h / 2, 20);
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i));
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const outer = shape(0);
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.save();
    c.shadowColor = sunk ? 'rgba(0,0,0,0.55)' : rgba(VIOLET, 0.5); c.shadowBlur = sunk ? 6 : 18;
    c.fillStyle = rgba(sunk ? 0x0a0718 : NIGHT); c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sunk ? 'rgba(0,0,0,0.5)' : rgba(VIOLET, 0.35)); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = sunk ? 'rgba(207,198,255,0.3)' : rgba(GOLD, 0.6); c.stroke(shape(1));
    return;
  }
  const col = off ? 0x4a4566 : o.color;
  c.save();
  c.translate(0, down ? 3 : 0);
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.95) : rgba(shadeColor(col, -0.3), 0.7);
  c.shadowBlur = down ? 5 : over ? 22 : 14;
  c.shadowOffsetY = down ? 1 : 5;
  // the gold rim
  const rim = c.createLinearGradient(0, 0, 0, h);
  rim.addColorStop(0, '#fff3b0'); rim.addColorStop(0.5, rgba(off ? 0x7a7590 : GOLD)); rim.addColorStop(1, rgba(off ? 0x4a4566 : 0xb7791f));
  c.fillStyle = rim; c.fill(outer);
  c.restore();
  const face = shape(round ? 3.5 : 4.5);
  const body = c.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0 : 0.28)));
  body.addColorStop(0.55, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.38)));
  c.fillStyle = body; c.fill(face);
  c.save(); c.clip(face);
  if (!down && !off) {
    const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.45)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fill(rounded(8, 6, w - 16, h * 0.4, Math.max(2, rad - 7)));
  }
  if (!round && !off && h >= 50) {
    // chaser bulbs along the foot, every other one gold
    const n = Math.max(3, Math.floor((w - 40) / 22));
    const gap = (w - 40) / (n - 1);
    for (let i = 0; i < n; i++) bulb(c, 20 + i * gap, h - 11, 3.4, i % 2 ? GOLD : 0xffffff, !down);
  }
  c.restore();
  c.lineWidth = 2; c.strokeStyle = INK; c.stroke(shape(0.75));
  if (on || over) {
    c.save();
    const ring = over ? P.trim : CYAN;
    c.shadowColor = rgba(ring, 0.95); c.shadowBlur = over ? 14 : 9;
    c.lineWidth = over ? 4 : 3.5; c.strokeStyle = rgba(ring); c.stroke(shape(1.5));
    c.restore();
  }
  c.restore();
};

/** The how-to and the pause and result screens' card: the board's night glass, faint pegs, the pockets along its foot. */
const boardCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 26);
  c.save();
  c.shadowColor = rgba(VIOLET, 0.6); c.shadowBlur = 22; c.shadowOffsetY = 6;
  c.fillStyle = rgba(0x0d0a22, 0.96); c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const g = c.createRadialGradient(w / 2, h * 0.3, 10, w / 2, h * 0.3, Math.max(w, h) * 0.75);
  g.addColorStop(0, rgba(VIOLET, 0.35)); g.addColorStop(1, rgba(VIOLET, 0));
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  // faint staggered pegs
  c.fillStyle = 'rgba(207,198,255,0.09)';
  for (let y = 30, row = 0; y < h - 40; y += 40, row++) {
    for (let x = (row % 2 ? 44 : 24); x < w - 10; x += 40) { c.beginPath(); c.arc(x, y, 4, 0, Math.PI * 2); c.fill(); }
  }
  // the pockets along the foot
  const pw = (w - 36) / 9;
  for (let i = 0; i < 9; i++) {
    const col = POCKETS[[0, 1, 2, 3, 5, 3, 4, 1, 4][i]];
    c.fillStyle = rgba(col, 0.55); c.fillRect(18 + i * pw + 3, h - 16, pw - 6, 10);
  }
  c.restore();
  c.lineWidth = 3; c.strokeStyle = rgba(GOLD, 0.85); c.stroke(rounded(2, 2, w - 4, h - 4, 24));
  c.lineWidth = 1.5; c.strokeStyle = rgba(PINK, 0.5); c.stroke(rounded(9, 9, w - 18, h - 18, 19));
  // a bulb in each corner
  for (const [x, y] of [[18, 18], [w - 18, 18], [18, h - 18], [w - 18, h - 18]]) bulb(c, x, y, 4.5, GOLD);
};

/** Round the screen: marquee bulbs on a violet strip, a gold star in each corner. */
const MARQUEE: BorderStyle = {
  thick: 18,
  inset: 3,
  edge(c, len, thick) {
    c.fillStyle = rgba(0x2a1a5a, 0.95); c.fill(rounded(0, 2, len, thick - 4, (thick - 4) / 2));
    c.lineWidth = 1.5; c.strokeStyle = rgba(GOLD, 0.7); c.stroke(rounded(0.75, 2.75, len - 1.5, thick - 5.5, (thick - 5.5) / 2));
    for (let x = 14, k = 0; x < len - 8; x += 22, k++) bulb(c, x, thick / 2, 3.6, k % 3 === 0 ? PINK : k % 3 === 1 ? GOLD : 0xffffff);
  },
  corner: {
    size: 46,
    inset: 0,
    draw(c, s) {
      c.save();
      c.shadowColor = 'rgba(255,210,63,0.8)'; c.shadowBlur = 8;
      star(c, s / 2, s / 2, s * 0.44, s * 0.2);
      const g = c.createLinearGradient(0, 0, 0, s);
      g.addColorStop(0, '#fff6c0'); g.addColorStop(1, '#e0a020');
      c.fillStyle = g; c.fill();
      c.restore();
      c.lineWidth = 2; c.strokeStyle = INK; star(c, s / 2, s / 2, s * 0.44, s * 0.2); c.stroke();
    },
  },
};

/** The emblem: a little peg board with a gold ball zigzagging down it on its trail, the jackpot pocket below. */
export function plinkoEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  const halo = c.createRadialGradient(size / 2, size * 0.45, 6 * u, size / 2, size * 0.45, 52 * u);
  halo.addColorStop(0, rgba(VIOLET, 0.65)); halo.addColorStop(1, rgba(VIOLET, 0));
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  // the pegs in a triangle
  const pegs: [number, number][] = [];
  for (let row = 0; row < 5; row++) for (let k = 0; k <= row; k++) pegs.push([50 + (k - row / 2) * 15, 14 + row * 14]);
  for (const [x, y] of pegs) peg(c, x * u, y * u, 3.4 * u);
  // the pockets at the foot, the middle one the jackpot
  for (let i = 0; i < 5; i++) {
    const x = 50 + (i - 2) * 15;
    c.fillStyle = rgba(i === 2 ? 0xe53e3e : POCKETS[[1, 4, 5, 4, 1][i]]);
    c.fill(rounded((x - 6.5) * u, 86 * u, 13 * u, 10 * u, 2 * u));
  }
  c.fillStyle = '#ffe066'; c.font = `900 ${7 * u}px "${SHRIKHAND}", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('100', 50 * u, 91.5 * u);
  // the trail zigzagging down to the jackpot
  const path: [number, number][] = [[50, 4], [50, 8], [44, 18], [49, 30], [55, 42], [50, 55], [52, 68], [50, 80]];
  for (let i = 1; i < path.length; i++) {
    const f = i / path.length;
    c.strokeStyle = rgba(GOLD, 0.15 + f * 0.6); c.lineWidth = (1.5 + f * 4) * u; c.lineCap = 'round';
    c.beginPath(); c.moveTo(path[i - 1][0] * u, path[i - 1][1] * u); c.lineTo(path[i][0] * u, path[i][1] * u); c.stroke();
  }
  goldBall(c, 50 * u, 78 * u, 7 * u);
  // sparkles
  c.fillStyle = '#ffffff';
  for (const [x, y, s] of [[66, 70, 2.4], [34, 64, 1.8], [62, 86, 1.6], [24, 30, 1.4], [78, 24, 1.8]]) {
    star(c, x * u, y * u, s * 1.6 * u, s * 0.5 * u); c.fill();
  }
}

/**
 * The HUD chips (MenuTheme.hud): a strip of the board's dark glass in a violet marquee frame,
 * a pink neon line glowing inside the frame and a lit gold chaser bulb at each end. Bulbs only in
 * the end caps; the glass and the neon run along the chip, so the core's 3-slice can stretch it.
 */
const PLINKO_HUD: HudSkin = {
  pad: 12,
  font: SHRIKHAND,
  text: '#ffffff',
  caption: '#ffd23f',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(14, h * 0.32), f = 3.5;
    const outer = rounded(0, 0, w, h, rad);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = rgba(VIOLET); c.fill(outer);
    c.restore();
    const vg = c.createLinearGradient(0, 0, 0, h);
    vg.addColorStop(0, rgba(shadeColor(VIOLET, 0.35))); vg.addColorStop(1, rgba(shadeColor(VIOLET, -0.45)));
    c.fillStyle = vg; c.fill(outer);
    const glass = rounded(f, f, w - f * 2, h - f * 2, rad - f);
    const gg = c.createLinearGradient(0, f, 0, h - f);
    gg.addColorStop(0, rgba(shadeColor(NIGHT, 0.12), 0.96)); gg.addColorStop(1, rgba(shadeColor(NIGHT, -0.3), 0.96));
    c.fillStyle = gg; c.fill(glass);
    c.save(); c.clip(glass);
    c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(0, f, w, (h - f * 2) * 0.42);
    c.restore();
    // the pink neon inside the frame
    c.save();
    c.shadowColor = rgba(PINK, 0.9); c.shadowBlur = 5;
    c.lineWidth = 1.5; c.strokeStyle = rgba(PINK, 0.85); c.stroke(rounded(f + 2, f + 2, w - f * 2 - 4, h - f * 2 - 4, rad - f - 2));
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(rounded(0.75, 0.75, w - 1.5, h - 1.5, rad));
    bulb(c, f + 1, h / 2, 2.6, GOLD);
    bulb(c, w - f - 1, h / 2, 2.6, GOLD);
    c.restore();
  },
};

export const PLINKO_THEME: MenuTheme = {
  font: SHRIKHAND,
  fontScale: 0.92,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: PINK, secondary: VIOLET, board: NIGHT, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#b9b4d6', accent: '#ffd23f',
    heading: '#ff4fa3', body: '#f1edff', icon: 0xffffff, shade: 0x07051a,
  },
  logo: {
    fill: ['#fffbe0', '#ffd23f', '#ff9f1c'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#ff4fa3',
    depth: '#4a1f8a',
    shadow: 'rgba(139,92,255,0.6)',
    size: 108,
    upper: false,
    lineHeight: 1.0,
    emblem: { draw: plinkoEmblem, size: 220, overlap: 0.22 },
  },
  skin: marqueePainter,
  frame: { border: MARQUEE, notes: boardCard, vignette: 0.45, dim: 0.15 },
  overlays: { lose: '#ff6a8a', win: '#5dff7a', titles: ['goalMissed'] },
  hud: PLINKO_HUD,
};
