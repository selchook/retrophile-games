// Letter Loop's menu theme (src/core/menu-theme.ts): the letter wheel at dusk, in the game's own
// colours (a navy-to-violet sky, cream letter discs, the orange swipe line, the gold bonus star).
// Shrikhand, a cream-to-peach logo over a little wheel with a swipe line linking three of its
// letters. The buttons are glossy pills (PLAY the swipe line's orange, the rest the shuffle
// button's blue) with a ring of tiny cream dots inside their rim, like letters round the wheel;
// hover lights a gold glow. The switch sits in a frosted violet groove, a chain of cream discs
// linked by orange swipe strokes runs round the screen with a little wheel in each corner, and the
// how-to is written on a frosted dusk-glass card with a wheel ring in its corner. Every piece is
// painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type HudSkin, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';
import { SHRIKHAND } from '@core/fonts/shrikhand';

/** The level-clear card's height (PlayScene; widths: the grid, landscape 620, portrait 636). */
export const CLEAR_H = 170;

const ORANGE = 0xff8a3d, BLUE = 0x4361ee, VIOLET = 0x3a2470, GOLD = 0xffd23f, CREAM = 0xfff6e2;
const INK = '#24263a';
const FACE = `"${SHRIKHAND}", "Nunito", sans-serif`;

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A cream letter disc at (x, y), radius r; lit (orange, white letter) when it is in the swipe. */
function disc(c: CanvasRenderingContext2D, x: number, y: number, r: number, letter: string, lit = false): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.4)'; c.shadowBlur = r * 0.4; c.shadowOffsetY = r * 0.12;
  c.fillStyle = rgba(lit ? ORANGE : CREAM);
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.restore();
  if (letter) {
    c.fillStyle = lit ? '#ffffff' : INK;
    c.font = `${Math.round(r * 1.05)}px ${FACE}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(letter, x, y + r * 0.08);
  }
}

/** The orange swipe stroke through some points, with round dots at each. */
function swipe(c: CanvasRenderingContext2D, pts: Array<[number, number]>, w: number, a = 0.9): void {
  c.save();
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = rgba(ORANGE, a); c.lineWidth = w;
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts.slice(1)) c.lineTo(x, y);
  c.stroke();
  c.fillStyle = rgba(ORANGE);
  for (const [x, y] of pts) { c.beginPath(); c.arc(x, y, w * 0.5, 0, Math.PI * 2); c.fill(); }
  c.restore();
}

/**
 * The pill: a glossy rounded face in the piece's colour, lighter at the top, with a band of gloss,
 * a ring of tiny cream dots just inside the rim and a soft dark rim. Hover glows gold, a press sinks
 * it, the chosen switch segment wears a gold rim, a disabled piece is a dim slate. The track is a
 * frosted violet groove; the board a dusk-glass panel with a cream rim. A round knob is a letter disc.
 */
const pillPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(h / 2, 30);
  const shape = (i: number, dy = 0): Path2D => {
    if (!round) return rounded(i, i + dy, w - i * 2, h - i * 2, rad - i);
    const p = new Path2D(); p.arc(w / 2, h / 2 + dy, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.save();
    c.shadowColor = sunk ? 'rgba(0,0,0,0.45)' : 'rgba(0,0,0,0.5)'; c.shadowBlur = sunk ? 6 : 16; c.shadowOffsetY = sunk ? 1 : 6;
    c.fillStyle = sunk ? 'rgba(20,14,50,0.92)' : rgba(VIOLET, 0.95); c.fill(shape(0));
    c.restore();
    c.save(); c.clip(shape(0));
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sunk ? 'rgba(0,0,0,0.45)' : 'rgba(67,97,238,0.35)');
    g.addColorStop(1, sunk ? 'rgba(91,42,134,0.25)' : 'rgba(91,42,134,0.2)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = sunk ? 'rgba(255,246,226,0.28)' : 'rgba(255,246,226,0.55)'; c.stroke(shape(1));
    return;
  }
  if (round && !off) {
    // a letter disc, orange when chosen or hovered
    const lit = on || over || o.color === P.primary;
    c.save();
    c.translate(0, down ? 2 : 0);
    c.shadowColor = over ? rgba(GOLD, 0.9) : 'rgba(0,0,0,0.45)'; c.shadowBlur = over ? 18 : 8; c.shadowOffsetY = over ? 0 : 3;
    c.fillStyle = rgba(lit ? ORANGE : CREAM); c.fill(shape(0));
    c.restore();
    c.lineWidth = 3; c.strokeStyle = rgba(lit ? shadeColor(ORANGE, -0.3) : 0xd8c9a8); c.stroke(shape(1.5, down ? 2 : 0));
    return;
  }
  const col = off ? 0x575a78 : o.color;
  const dy = down ? 3 : 0;
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.95) : 'rgba(0,0,0,0.5)';
  c.shadowBlur = over ? 22 : down ? 4 : 10; c.shadowOffsetY = over ? 0 : down ? 1 : 5;
  c.fillStyle = rgba(col); c.fill(shape(0, dy));
  c.restore();
  const body = c.createLinearGradient(0, dy, 0, h + dy);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0.08 : 0.3)));
  body.addColorStop(0.55, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.28)));
  c.fillStyle = body; c.fill(shape(0, dy));
  c.save(); c.clip(shape(0, dy));
  if (!down && !off) {
    const gl = c.createLinearGradient(0, dy, 0, dy + h * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.45)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fill(rounded(6, dy + 3, w - 12, h * 0.46, rad - 4));
  }
  // a ring of tiny cream dots inside the rim, like letters round the wheel
  if (!off && !round && w > 90) {
    c.fillStyle = 'rgba(255,246,226,0.55)';
    const inset = 9, step = 16;
    for (let x = rad; x <= w - rad + 0.5; x += step) {
      c.beginPath(); c.arc(x, dy + inset, 1.8, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(x, dy + h - inset, 1.8, 0, Math.PI * 2); c.fill();
    }
  }
  c.restore();
  c.lineWidth = 2.5; c.strokeStyle = rgba(shadeColor(col, -0.45), 0.9); c.stroke(shape(1.25, dy));
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.95); c.shadowBlur = over ? 14 : 8;
    c.lineWidth = 4; c.strokeStyle = rgba(P.trim); c.stroke(shape(2, dy));
    c.restore();
  }
};

/** The frosted dusk-glass card behind the how-to and on the pause and result screens. */
const duskCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 30);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 22; c.shadowOffsetY = 8;
  c.fillStyle = 'rgba(26,22,66,0.94)'; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(28,59,110,0.85)'); g.addColorStop(1, 'rgba(91,42,134,0.85)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  // a wheel ring in the top-right corner, faint
  const R = Math.min(h * 0.55, 150);
  c.strokeStyle = 'rgba(255,246,226,0.1)'; c.lineWidth = 3;
  c.beginPath(); c.arc(w - R * 0.35, R * 0.35, R, 0, Math.PI * 2); c.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    c.fillStyle = 'rgba(255,246,226,0.08)';
    c.beginPath(); c.arc(w - R * 0.35 + Math.cos(a) * R * 0.7, R * 0.35 + Math.sin(a) * R * 0.7, R * 0.16, 0, Math.PI * 2); c.fill();
  }
  // soft lights
  for (const [x, y, r] of [[0.12, 0.8, 60], [0.5, 0.95, 40], [0.85, 0.75, 50]] as const) {
    const l = c.createRadialGradient(w * x, h * y, 0, w * x, h * y, r);
    l.addColorStop(0, 'rgba(255,214,165,0.16)'); l.addColorStop(1, 'rgba(255,214,165,0)');
    c.fillStyle = l; c.fillRect(0, 0, w, h);
  }
  c.restore();
  c.lineWidth = 3; c.strokeStyle = 'rgba(255,246,226,0.5)'; c.stroke(rounded(1.5, 1.5, w - 3, h - 3, 29));
  // an orange swipe stroke along the top edge
  swipe(c, [[w * 0.36, 3], [w * 0.64, 3]], 7);
};

/** The emblem: a wheel of five letters, a swipe line linking three of them, a gold bonus star. */
export function loopEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 0, 4 * u, 0, 0, 50 * u);
  halo.addColorStop(0, 'rgba(255,138,61,0.35)'); halo.addColorStop(1, 'rgba(255,138,61,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  // the wheel's plate
  c.fillStyle = 'rgba(255,255,255,0.16)'; c.beginPath(); c.arc(0, 0, 40 * u, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 1.6 * u; c.stroke();
  const letters = ['A', 'R', 'K', 'E', 'S'];
  const pos = letters.map((_, i) => {
    const a = -Math.PI / 2 + (i / letters.length) * Math.PI * 2;
    return [Math.cos(a) * 27 * u, Math.sin(a) * 27 * u] as [number, number];
  });
  const path = [3, 1, 0];
  swipe(c, path.map((i) => pos[i]), 5.2 * u);
  letters.forEach((l, i) => disc(c, pos[i][0], pos[i][1], 10.5 * u, l, path.includes(i)));
  // the bonus star
  c.save();
  c.translate(30 * u, 30 * u);
  c.shadowColor = 'rgba(255,210,63,0.9)'; c.shadowBlur = 6 * u;
  c.fillStyle = rgba(GOLD);
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, r = (i % 2 ? 4.2 : 9.5) * u;
    if (i) c.lineTo(Math.cos(a) * r, Math.sin(a) * r); else c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  c.closePath(); c.fill();
  c.restore();
  c.restore();
}

/** Round the screen: cream discs linked here and there by an orange swipe stroke; a little wheel in each corner. */
const CHAIN_BORDER: BorderStyle = {
  thick: 22,
  inset: 8,
  edge(c, len, thick) {
    const y = thick / 2, step = 30, r = 6.5;
    const xs: number[] = [];
    for (let x = 20; x <= len - 20; x += step) xs.push(x);
    xs.forEach((x, k) => { if (k % 6 === 1 && xs[k + 1] !== undefined) swipe(c, [[x, y], [xs[k + 1], y], [xs[k + 2] ?? xs[k + 1], y]], 5, 0.85); });
    xs.forEach((x, k) => {
      const lit = k % 6 >= 1 && k % 6 <= 3;
      c.fillStyle = rgba(lit ? ORANGE : CREAM, lit ? 1 : 0.8);
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    });
  },
  corner: {
    size: 54,
    inset: 4,
    draw(c, size) {
      const cx = size / 2, cy = size / 2, R = size * 0.32;
      c.fillStyle = 'rgba(255,255,255,0.18)'; c.beginPath(); c.arc(cx, cy, R + 9, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 1.5; c.stroke();
      const pts = [0, 1, 2, 3].map((i) => { const a = -Math.PI / 2 + i * Math.PI / 2; return [cx + Math.cos(a) * R, cy + Math.sin(a) * R] as [number, number]; });
      swipe(c, [pts[0], pts[1]], 4);
      pts.forEach(([x, y], i) => disc(c, x, y, 6, '', i < 2));
    },
  },
};

/**
 * The HUD chips: a dusk-glass pill like the menu's boards (violet, a shuffle-blue sheen at the top,
 * a cream rim) with a cream letter dot in each rounded end, like a letter on the wheel's ring.
 */
const HUD_SKIN: HudSkin = {
  pad: 10,
  font: SHRIKHAND,
  weight: '400',
  text: '#fff6e2',
  caption: '#ffd23f',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const rad = h / 2;
    const outer = rounded(0, 0, w, h, rad);
    c.save();
    c.shadowColor = 'rgba(8,4,30,0.55)'; c.shadowBlur = 9; c.shadowOffsetY = 3;
    c.fillStyle = rgba(VIOLET, 0.94); c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(67,97,238,0.42)'); g.addColorStop(0.6, 'rgba(58,36,112,0)'); g.addColorStop(1, 'rgba(18,12,46,0.5)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fill(rounded(5, 3, w - 10, h * 0.4, rad));
    c.restore();
    c.lineWidth = 2; c.strokeStyle = rgba(CREAM, 0.7); c.stroke(rounded(1, 1, w - 2, h - 2, rad - 1));
    if (w > h + 2) {
      c.fillStyle = rgba(ORANGE);
      for (const x of [7, w - 7]) { c.beginPath(); c.arc(x, h / 2, 2.4, 0, Math.PI * 2); c.fill(); }
    }
    c.restore();
  },
};

export const LOOP_THEME: MenuTheme = {
  font: SHRIKHAND,
  fontScale: 0.92,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: ORANGE, secondary: BLUE, board: VIOLET, trim: GOLD,
    label: '#ffffff', labelStroke: '#2a1a52', muted: '#b9b4e6', accent: '#ffd23f',
    heading: '#ffb066', body: '#f4efff', icon: 0xffffff, shade: 0x120c2e,
  },
  logo: {
    fill: ['#fffaf0', '#ffe2b8', '#ffb066'],
    outline: '#2a1a52',
    outlineWidth: 0.12,
    rim: '#ff8a3d',
    depth: '#3a2270',
    shadow: 'rgba(0,0,0,0.5)',
    size: 124,
    upper: true,
    lineHeight: 0.95,
    emblem: { draw: loopEmblem, size: 220, overlap: 0.28 },
  },
  skin: pillPainter,
  frame: { border: CHAIN_BORDER, notes: duskCard, vignette: 0.5, dim: 0.25 },
  overlays: { lose: '#ff8fa3', win: '#7dffb0', titles: ['timeUp'] },
  cards: [{ w: 620, h: CLEAR_H }, { w: 636, h: CLEAR_H }],
  hud: HUD_SKIN,
};
