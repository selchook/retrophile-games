// Bubble Pop's menu theme (src/core/menu-theme.ts): a fairground bubble booth, in the colours of the
// game's glossy Kenney bubbles and the shooting-gallery wood round its board. Spicy Rice, round and
// fat like the bubbles, for the logo and labels. The buttons are glossy bubble capsules (PLAY
// raspberry, the rest blue) with a white shine and a darker ring like the bubbles' outline, round
// pieces are whole bubbles; hover glows gold and a press squeezes them down. A wooden rail runs
// round the screen with a cluster of three bubbles in each corner, the how-to sits in a wooden
// frame round a dark violet pane (the launcher deck's glass), and a hanging cluster of bubbles with
// one popping over a cannon's dotted shot stands behind the logo. Every piece is painted once on a
// canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { SPICY_RICE } from '@core/fonts/spicy-rice';

const RASPBERRY = 0xf0466e, BLUE = 0x2f8fe0, WOOD = 0x8a5a2e, GOLD = 0xffd23f, PANE = 0x1a1236;
/** The bubbles: red, blue, green, yellow, pink, orange (board.ts TINTS). */
const BUBBLES = [0xff4f4f, 0x3ea8ff, 0x5dd65d, 0xffd23f, 0xff79c6, 0xff9a3c];
const INK = '#2a1408';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A glossy bubble of radius r at (x, y): lit from the top left, a darker outline ring, a white shine. */
function bubble(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: number): void {
  const body = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  body.addColorStop(0, rgba(shadeColor(col, 0.55)));
  body.addColorStop(0.55, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.35)));
  c.fillStyle = body;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.lineWidth = Math.max(1.5, r * 0.12); c.strokeStyle = rgba(shadeColor(col, -0.45));
  c.beginPath(); c.arc(x, y, r - c.lineWidth / 2, 0, Math.PI * 2); c.stroke();
  c.lineWidth = Math.max(1.5, r * 0.14); c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,0.85)';
  c.beginPath(); c.arc(x, y, r * 0.66, Math.PI * 1.08, Math.PI * 1.42); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.9)';
  c.beginPath(); c.arc(x + r * 0.32, y - r * 0.42, r * 0.09, 0, Math.PI * 2); c.fill();
}

/** A plank of shooting-gallery wood: warm brown, grain lines, a light top edge and a dark bottom one. */
function plank(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, seed: number): void {
  const shape = rounded(x, y, w, h, r);
  c.fillStyle = rgba(WOOD); c.fill(shape);
  c.save(); c.clip(shape);
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, rgba(shadeColor(WOOD, 0.22))); g.addColorStop(1, rgba(shadeColor(WOOD, -0.28)));
  c.fillStyle = g; c.fillRect(x, y, w, h);
  let s = seed * 9301 + 49297;
  const rnd = (): number => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  c.lineWidth = 1.2;
  for (let k = 0; k < Math.max(3, h / 7); k++) {
    const gy = y + 3 + rnd() * (h - 6);
    c.strokeStyle = `rgba(60,30,10,${0.18 + rnd() * 0.2})`;
    c.beginPath(); c.moveTo(x, gy);
    for (let gx = x; gx <= x + w; gx += 24) c.lineTo(gx, gy + Math.sin(gx * 0.03 + k) * 1.6);
    c.stroke();
  }
  c.fillStyle = 'rgba(255,220,170,0.35)'; c.fillRect(x, y, w, 2);
  c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x, y + h - 3, w, 3);
  c.restore();
  c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(shape);
}

/** A brass bolt head. */
function bolt(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
  g.addColorStop(0, '#fff2c0'); g.addColorStop(0.6, '#d9a640'); g.addColorStop(1, '#7a5412');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(60,36,6,0.8)'; c.lineWidth = Math.max(1, r * 0.25);
  c.beginPath(); c.moveTo(x - r * 0.55, y); c.lineTo(x + r * 0.55, y); c.stroke();
}

/**
 * The bubble skin. Buttons and plates are glossy capsules in their colour (a lit top, a darker
 * ring, a white shine on the left and a sparkle), knobs whole bubbles; hover glows gold, the chosen
 * segment wears a gold ring, a press squeezes them down, a disabled one is a grey bubble. The
 * switch track and the boards are planks of the booth's wood.
 */
const bubblePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'track') {
    plank(c, 0, 0, w, h, h / 2, o.seed);
    c.fillStyle = 'rgba(20,10,4,0.35)'; c.fill(rounded(4, 4, w - 8, h - 8, (h - 8) / 2));
    return;
  }
  if (kind === 'board') {
    plank(c, 0, 0, w, h, 16, o.seed);
    for (const [bx, by] of [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]]) bolt(c, bx, by, 5);
    return;
  }
  const col = off ? 0x7a7488 : o.color;
  const round = kind === 'round';
  const dy = down ? 3 : 0;
  const rad = round ? Math.min(w, h) / 2 : Math.min(h / 2, kind === 'plate' ? 22 : h / 2);
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, dy + i, w - 2 * i, h - 2 * i, rad - i);
    const p = new Path2D(); p.arc(w / 2, dy + h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.95) : 'rgba(20,8,30,0.55)';
  c.shadowBlur = over ? 20 : down ? 4 : 10;
  c.shadowOffsetY = over ? 0 : down ? 1 : 5;
  c.fillStyle = rgba(col); c.fill(shape(0));
  c.restore();
  const body = c.createRadialGradient(w * 0.3, dy + h * 0.2, Math.min(w, h) * 0.05, w * 0.5, dy + h * 0.55, Math.max(w, h) * 0.62);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0.25 : 0.45)));
  body.addColorStop(0.55, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.3)));
  c.fillStyle = body; c.fill(shape(0));
  c.lineWidth = 3.5; c.strokeStyle = rgba(shadeColor(col, -0.45)); c.stroke(shape(1.75));
  if (!off) {
    // the shine: a white streak along the upper left, and a sparkle on the right
    c.save(); c.clip(shape(0));
    c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = Math.max(3, h * 0.1);
    if (round) {
      const r = Math.min(w, h) / 2;
      c.beginPath(); c.arc(w / 2, dy + h / 2, r * 0.66, Math.PI * 1.08, Math.PI * 1.42); c.stroke();
    } else {
      c.beginPath(); c.moveTo(rad * 0.75, dy + h * 0.3); c.lineTo(Math.min(w * 0.42, rad * 0.75 + w * 0.3), dy + h * 0.3); c.stroke();
    }
    c.fillStyle = 'rgba(255,255,255,0.9)';
    c.beginPath(); c.arc(w - (round ? w * 0.32 : rad * 0.7), dy + h * (round ? 0.28 : 0.3), Math.max(2, h * 0.05), 0, Math.PI * 2); c.fill();
    c.restore();
  }
  if (on || over) {
    c.lineWidth = 3.5; c.strokeStyle = rgba(P.trim); c.stroke(shape(-1.5));
  }
};

/** The how-to card and the pause and result screens' card: a wooden frame round a dark violet pane, a bubble on each corner. */
const boothCard: NotesPainter = (c, w, h) => {
  c.save();
  c.shadowColor = 'rgba(10,4,20,0.6)'; c.shadowBlur = 18; c.shadowOffsetY = 6;
  c.fillStyle = rgba(WOOD); c.fill(rounded(0, 0, w, h, 22));
  c.restore();
  plank(c, 0, 0, w, h, 22, 7);
  const F = 14;
  const pane = rounded(F, F, w - 2 * F, h - 2 * F, 12);
  c.fillStyle = rgba(PANE, 0.97); c.fill(pane);
  c.save(); c.clip(pane);
  const g = c.createLinearGradient(0, F, 0, h - F);
  g.addColorStop(0, 'rgba(90,70,170,0.28)'); g.addColorStop(1, 'rgba(10,6,24,0)');
  c.fillStyle = g; c.fillRect(F, F, w - 2 * F, h - 2 * F);
  // a few faint bubbles rising in the glass
  c.strokeStyle = 'rgba(160,190,255,0.10)'; c.lineWidth = 2;
  for (const [fx, fy, fr] of [[0.08, 0.8, 18], [0.14, 0.55, 10], [0.9, 0.3, 14], [0.86, 0.7, 22], [0.5, 0.92, 9]]) {
    c.beginPath(); c.arc(F + fx * (w - 2 * F), F + fy * (h - 2 * F), fr, 0, Math.PI * 2); c.stroke();
  }
  c.restore();
  c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(pane);
  for (const [i, [bx, by]] of [[F, F], [w - F, F], [F, h - F], [w - F, h - F]].entries()) bubble(c, bx, by, 13, BUBBLES[[0, 1, 3, 4][i]]);
};

/** The emblem: a hanging cluster of bubbles, one popping, and the cannon's dotted shot rising to it. */
export function bubbleEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100, r = 8.4 * u;
  const halo = c.createRadialGradient(size / 2, size * 0.42, 4 * u, size / 2, size * 0.42, 50 * u);
  halo.addColorStop(0, 'rgba(255,121,198,0.38)'); halo.addColorStop(1, 'rgba(255,121,198,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  // three rows hanging from a wooden bar, the hex grid's offset
  c.fillStyle = rgba(WOOD); c.fillRect(10 * u, 6 * u, 80 * u, 6 * u);
  c.fillStyle = rgba(shadeColor(WOOD, 0.3)); c.fillRect(10 * u, 6 * u, 80 * u, 1.6 * u);
  const rows = [[0, 1, 3, 1, 2], [4, 3, -1, 2], [0, 4, 5]];
  const rowH = r * Math.sqrt(3);
  rows.forEach((row, ri) => row.forEach((ci, k) => {
    if (ci < 0) return;
    const x = 50 * u + (k - (row.length - 1) / 2) * 2 * r, y = 12 * u + r + ri * rowH;
    bubble(c, x, y, r, BUBBLES[ci]);
  }));
  // the popping bubble: a ring of sparks where the gap is
  const px = 50 * u + (2 - 1.5) * 2 * r, py = 12 * u + r + rowH;
  c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineCap = 'round'; c.lineWidth = 2.2 * u;
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4 + 0.3;
    c.beginPath(); c.moveTo(px + Math.cos(a) * r * 0.55, py + Math.sin(a) * r * 0.55); c.lineTo(px + Math.cos(a) * r * 1.05, py + Math.sin(a) * r * 1.05); c.stroke();
  }
  // the dotted shot: up from the cannon, banking off the right
  const path: Array<[number, number]> = [[40, 88], [52, 76], [64, 64], [76, 52], [70, 44], [64, 36]];
  for (const [i, [dx, dy]] of path.entries()) {
    c.fillStyle = 'rgba(11,9,32,0.6)'; c.beginPath(); c.arc(dx * u, dy * u, 2.6 * u, 0, Math.PI * 2); c.fill();
    c.fillStyle = rgba(BUBBLES[2], 1 - i * 0.08); c.beginPath(); c.arc(dx * u, dy * u, 1.8 * u, 0, Math.PI * 2); c.fill();
  }
  // the cannon: a steel barrel up and to the right on a hub, the green bubble loaded
  c.save();
  c.translate(36 * u, 92 * u); c.rotate(Math.PI / 4);
  const bg = c.createLinearGradient(-5 * u, 0, 5 * u, 0);
  bg.addColorStop(0, '#3a6ea8'); bg.addColorStop(0.5, '#8ec4f0'); bg.addColorStop(1, '#2a5080');
  c.fillStyle = bg; c.fillRect(-5 * u, -20 * u, 10 * u, 20 * u);
  c.fillRect(-6.5 * u, -21 * u, 13 * u, 3.2 * u);
  c.restore();
  c.fillStyle = '#5f6f86'; c.beginPath(); c.arc(36 * u, 92 * u, 9 * u, 0, Math.PI * 2); c.fill();
  bubble(c, 36 * u, 92 * u, 6 * u, BUBBLES[2]);
}

/** Round the screen: a rail of booth wood, a cluster of three bubbles in each corner. */
const RAIL_BORDER: BorderStyle = {
  thick: 14,
  inset: 8,
  edge(c, len, thick) { plank(c, 0, 1, len, thick - 2, 4, 3); },
  corner: {
    size: 56,
    inset: 4,
    draw(c, size) {
      const r = size * 0.2;
      bubble(c, r + 3, r + 3, r, BUBBLES[0]);
      bubble(c, r * 3 + 3, r + 4, r * 0.82, BUBBLES[3]);
      bubble(c, r + 4, r * 3 + 3, r * 0.82, BUBBLES[1]);
    },
  },
};

/**
 * The HUD chips (and the pause button): a glossy bubble capsule of the launcher deck's dark violet
 * glass, a darker ring round it like the bubbles' outline, the bubble's white shine curving in its
 * left end and a sparkle in its right. Shine and sparkle sit in the end caps; the body runs plain.
 */
const HUD_SKIN: HudSkin = {
  pad: 10,
  font: SPICY_RICE,
  weight: 'normal',
  text: '#ffffff',
  caption: '#ffd23f',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const rad = h / 2, shape = (i: number) => rounded(i, i, w - 2 * i, h - 2 * i, rad - i);
    c.save();
    c.shadowColor = 'rgba(20,8,30,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 4;
    c.fillStyle = rgba(PANE); c.fill(shape(0));
    c.restore();
    const body = c.createLinearGradient(0, 0, 0, h);
    body.addColorStop(0, rgba(shadeColor(PANE, 0.3), 0.97)); body.addColorStop(0.55, rgba(PANE, 0.97)); body.addColorStop(1, rgba(shadeColor(PANE, -0.4), 0.97));
    c.fillStyle = body; c.fill(shape(0));
    c.lineWidth = 3; c.strokeStyle = '#7a5ad8'; c.stroke(shape(1.5));
    c.lineWidth = 1; c.strokeStyle = 'rgba(255,255,255,0.18)'; c.stroke(shape(3.5));
    c.save(); c.clip(shape(0));
    // hugging the rim, clear of the readout and the pause icon
    c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = Math.max(2, h * 0.05);
    c.beginPath(); c.arc(rad, h / 2, rad * 0.76, Math.PI * 1.1, Math.PI * 1.36); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.85)';
    c.beginPath(); c.arc(w - rad * 0.42, h * 0.27, Math.max(1.6, h * 0.035), 0, Math.PI * 2); c.fill();
    c.restore();
    c.restore();
  },
};

export const BUBBLE_THEME: MenuTheme = {
  font: SPICY_RICE,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: RASPBERRY, secondary: BLUE, board: WOOD, trim: GOLD,
    label: '#ffffff', labelStroke: '#3a0e1e', muted: '#c9b8e8', accent: '#ffd23f',
    heading: '#ff9ccc', body: '#f3ecff', icon: 0xffffff, shade: 0x0c0820,
  },
  logo: {
    fill: ['#ffffff', '#ffd8ec', '#ff79c6'],
    outline: '#3a0e2a',
    outlineWidth: 0.12,
    rim: '#ffd23f',
    depth: '#7a1a4a',
    shadow: 'rgba(255,121,198,0.45)',
    size: 128,
    upper: true,
    lineHeight: 0.95,
    emblem: { draw: bubbleEmblem, size: 220, overlap: 0.16 },
  },
  skin: bubblePainter,
  frame: { border: RAIL_BORDER, notes: boothCard, vignette: 0.55, dim: 0.3 },
  overlays: { lose: '#ff8fb8', win: '#7dff8a' },
  hud: HUD_SKIN,
};
