// Color Road's menu theme (src/core/menu-theme.ts): Racing Sans One, a synthwave highway at dusk.
// Every button is one of the road's blocks seen head-on: a front face in its colour with the
// lighter top face above it, a dark outline, the white glint and its symbol at both ends (PLAY is
// the neon pink circle block, the rest the cyan diamond block), a press pushes it into the road. The track
// is a strip of asphalt with the lane lines, the board a slab of the night road
// trimmed with a pink neon edge and the kerb along its foot. Round the screen
// runs the pink and cyan kerb with a striped sun in each corner; the how-to is written on the
// synthwave grid running to a glowing horizon, and the emblem is the sun setting over the road
// with a ball rolling at a row of blocks. Everything is painted once on a canvas under the intro.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { RACING_SANS_ONE } from '@core/fonts/racing-sans-one';
import { PALETTE } from './symbols';

const RED = PALETTE[0], BLUE = PALETTE[1], YELLOW = PALETTE[2];
const PINK = 0xff4fa3, CYAN = 0x45dcf2, ASPHALT = 0x221a3d, NIGHT = 0x120c2a;
const INK = '#0b0818';
const TAU = Math.PI * 2;

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** One of the game's symbols, white with a dark rim. */
function symbol(c: CanvasRenderingContext2D, id: number, x: number, y: number, r: number, a = 1): void {
  const p = new Path2D();
  switch (id) {
    case 0: p.arc(x, y, r, 0, TAU); break;
    case 1: p.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7); break;
    case 2: p.moveTo(x, y - r * 1.05); p.lineTo(x + r * 1.05, y + r * 0.8); p.lineTo(x - r * 1.05, y + r * 0.8); p.closePath(); break;
    default: p.moveTo(x, y - r * 1.15); p.lineTo(x + r * 0.9, y); p.lineTo(x, y + r * 1.15); p.lineTo(x - r * 0.9, y); p.closePath();
  }
  c.save();
  c.globalAlpha = a; c.lineJoin = 'round';
  c.lineWidth = Math.max(1.5, r * 0.3); c.strokeStyle = 'rgba(0,0,0,0.7)'; c.stroke(p);
  c.fillStyle = '#ffffff'; c.fill(p);
  c.restore();
}

/** The striped synthwave sun: a pink-to-gold disc with the cut bands of its lower half. */
function sun(c: CanvasRenderingContext2D, x: number, y: number, r: number, glow = true): void {
  c.save();
  if (glow) { c.shadowColor = 'rgba(255,79,163,0.8)'; c.shadowBlur = r * 0.6; }
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.closePath();
  const g = c.createLinearGradient(0, y - r, 0, y + r);
  g.addColorStop(0, '#ffd83a'); g.addColorStop(1, '#ff4fa3');
  c.fillStyle = g; c.fill();
  c.restore();
  c.save();
  c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 4; i++) {
    const by = y + r * (0.1 + i * 0.24), bh = r * (0.05 + i * 0.035);
    c.fillRect(x - r - 2, by, r * 2 + 4, bh);
  }
  c.restore();
}

/**
 * The block: a front face in the piece's colour, the lighter top face over it, a dark outline,
 * the glint and the colour's symbol at both ends. Hover lights the top face gold-rimmed, a press
 * sinks the block, the chosen switch segment is rimmed white, a disabled block is a dim slate.
 */
const blockPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    const body = rounded(0, 0, w, h, sunk ? h / 2 : 18);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = sunk ? 4 : 16; c.shadowOffsetY = sunk ? 1 : 6;
    c.fillStyle = rgba(sunk ? 0x150f2a : ASPHALT, 0.95); c.fill(body);
    c.restore();
    c.save(); c.clip(body);
    // the lane lines and a faint stripe across
    c.strokeStyle = 'rgba(255,255,255,0.07)'; c.lineWidth = 3;
    for (let x = w / 3; x < w - 4; x += w / 3) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    if (!sunk) {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(255,79,163,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    }
    c.restore();
    if (sunk) {
      c.lineWidth = 2; c.strokeStyle = 'rgba(69,220,242,0.45)'; c.stroke(body);
      return;
    }
    // the card's trim: a pink neon edge, a thin cyan line inside it and the kerb along its foot
    c.save(); c.clip(body);
    for (let x = 0, i = 0; x < w; x += 34, i++) { c.fillStyle = rgba(i % 2 ? PINK : CYAN, 0.9); c.fillRect(x, h - 9, 34, 9); }
    c.restore();
    c.save();
    c.shadowColor = rgba(PINK, 0.9); c.shadowBlur = 8;
    c.lineWidth = 2.5; c.strokeStyle = rgba(PINK, 0.85); c.stroke(rounded(1.5, 1.5, w - 3, h - 3, 17));
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = rgba(CYAN, 0.35); c.stroke(rounded(6, 6, w - 12, h - 17, 13));
    return;
  }
  const col = off ? 0x4a4466 : o.color;
  if (kind === 'round') {
    const r = Math.min(w, h) / 2;
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 8; c.shadowOffsetY = down ? 1 : 4;
    const g = c.createRadialGradient(w / 2 - r * 0.3, h / 2 - r * 0.35, r * 0.1, w / 2, h / 2, r);
    g.addColorStop(0, rgba(shadeColor(col, 0.35))); g.addColorStop(1, rgba(shadeColor(col, -0.2)));
    c.fillStyle = g; c.beginPath(); c.arc(w / 2, h / 2, r - 1, 0, TAU); c.fill();
    c.restore();
    c.lineWidth = 3; c.strokeStyle = over || on ? rgba(P.trim) : '#ffffff'; c.beginPath(); c.arc(w / 2, h / 2, r - 2.5, 0, TAU); c.stroke();
    return;
  }
  const top = Math.max(6, Math.min(14, h * 0.17));
  const sink = down ? top * 0.7 : 0;
  // the shadow on the road
  c.fillStyle = 'rgba(0,0,0,0.45)'; c.fill(rounded(4, 8, w - 4, h - 2, 6));
  c.save();
  c.translate(0, sink);
  // top face: a trapezoid leaning back
  const inset = Math.min(18, w * 0.05);
  const topP = new Path2D();
  topP.moveTo(0, top); topP.lineTo(inset, 0); topP.lineTo(w - inset, 0); topP.lineTo(w, top); topP.closePath();
  c.fillStyle = rgba(shadeColor(col, off ? 0.1 : 0.35)); c.fill(topP);
  // front face
  const fh = h - top - sink;
  const face = c.createLinearGradient(0, top, 0, top + fh);
  face.addColorStop(0, rgba(shadeColor(col, 0.08))); face.addColorStop(1, rgba(shadeColor(col, -0.22)));
  c.fillStyle = face; c.fillRect(0, top, w, fh);
  // the glint along its top edge
  if (!off) { c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(6, top + 5, w - 12, Math.max(3, fh * 0.07)); }
  c.lineJoin = 'round';
  c.lineWidth = 2.5; c.strokeStyle = 'rgba(0,0,0,0.6)';
  c.stroke(topP); c.strokeRect(0, top, w, fh);
  if (over || on) {
    c.save();
    c.shadowColor = rgba(on ? 0xffffff : P.trim, 0.9); c.shadowBlur = 12;
    c.lineWidth = 3; c.strokeStyle = rgba(on ? 0xffffff : P.trim);
    const all = new Path2D(); all.moveTo(0, top + fh); all.lineTo(0, top); all.lineTo(inset, 0); all.lineTo(w - inset, 0); all.lineTo(w, top); all.lineTo(w, top + fh); all.closePath();
    c.stroke(all);
    c.restore();
  }
  if (!off && w >= 200) {
    const id = Math.max(0, PALETTE.indexOf(o.color));
    const r = Math.min(10, fh * 0.15);
    for (const x of [r + 16, w - r - 16]) symbol(c, id, x, top + fh / 2, r, 0.95);
  }
  c.restore();
};

/**
 * The how-to card: the synthwave grid running to a glowing horizon at its top, a dark slab framed
 * by a pink neon line, the kerb's stripes along its foot.
 */
const gridCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 20);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.65)'; c.shadowBlur = 18; c.shadowOffsetY = 6;
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(58,21,80,0.92)'); g.addColorStop(0.25, 'rgba(26,15,51,0.92)'); g.addColorStop(1, 'rgba(11,8,24,0.94)');
  c.fillStyle = g; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  // the grid: lines to a vanishing point above the card and rows closing in towards the horizon
  const hy = 10, vx = w / 2;
  c.strokeStyle = 'rgba(255,79,163,0.18)'; c.lineWidth = 1.5;
  for (let i = -10; i <= 10; i++) { c.beginPath(); c.moveTo(vx + i * 8, hy); c.lineTo(vx + i * w * 0.16, h); c.stroke(); }
  for (let k = 1; k < 9; k++) {
    const y = hy + (h - hy) * Math.pow(k / 8, 1.8);
    c.strokeStyle = `rgba(69,220,242,${0.05 + k * 0.012})`;
    c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke();
  }
  const hz = c.createLinearGradient(0, 0, 0, 26);
  hz.addColorStop(0, 'rgba(255,79,163,0.45)'); hz.addColorStop(1, 'rgba(255,79,163,0)');
  c.fillStyle = hz; c.fillRect(0, 0, w, 26);
  c.restore();
  c.save();
  c.shadowColor = rgba(PINK, 0.9); c.shadowBlur = 8;
  c.lineWidth = 2.5; c.strokeStyle = rgba(PINK, 0.85); c.stroke(rounded(2, 2, w - 4, h - 4, 18));
  c.restore();
  // kerb stripes along the foot
  c.save(); c.clip(rounded(2, 2, w - 4, h - 4, 18));
  for (let x = 0, i = 0; x < w; x += 34, i++) { c.fillStyle = rgba(i % 2 ? PINK : CYAN, 0.9); c.fillRect(x, h - 9, 34, 7); }
  c.restore();
  sun(c, w / 2, 0, 20);
};

/** Round the screen: the road's kerb, pink and cyan stripes; a striped sun in each corner. */
const KERB_BORDER: BorderStyle = {
  thick: 14,
  inset: 6,
  edge(c, len, thick) {
    const y0 = 2, hh = thick - 4, seg = 44;
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(0, y0 + 3, len, hh);
    c.beginPath(); c.rect(0, y0, len, hh); c.clip();
    for (let x = 0, i = 0; x < len; x += seg, i++) {
      c.fillStyle = rgba(i % 2 ? PINK : CYAN); c.fillRect(x, y0, seg, hh);
    }
    c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(0, y0 + 1, len, 2);
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, y0 + hh - 3, len, 3);
    c.restore();
  },
  corner: {
    size: 46,
    inset: 2,
    draw(c, s) {
      c.fillStyle = rgba(NIGHT); c.beginPath(); c.arc(s / 2, s / 2, s * 0.44, 0, TAU); c.fill();
      sun(c, s / 2, s / 2, s * 0.36);
    },
  },
};

/** The emblem: the sun setting over the road, a ball rolling at a row of blocks. */
export function roadEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  const halo = c.createRadialGradient(50 * u, 44 * u, 6 * u, 50 * u, 44 * u, 50 * u);
  halo.addColorStop(0, 'rgba(255,79,163,0.5)'); halo.addColorStop(1, 'rgba(255,79,163,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  sun(c, 50 * u, 40 * u, 26 * u);
  // the road from the horizon to the bottom, with its kerbs
  const hy = 52 * u;
  c.fillStyle = rgba(ASPHALT); c.beginPath(); c.moveTo(46 * u, hy); c.lineTo(54 * u, hy); c.lineTo(92 * u, 98 * u); c.lineTo(8 * u, 98 * u); c.closePath(); c.fill();
  c.lineWidth = 3 * u;
  c.strokeStyle = rgba(PINK); c.beginPath(); c.moveTo(46 * u, hy); c.lineTo(8 * u, 98 * u); c.stroke();
  c.strokeStyle = rgba(CYAN); c.beginPath(); c.moveTo(54 * u, hy); c.lineTo(92 * u, 98 * u); c.stroke();
  c.fillStyle = rgba(PINK, 0.7); c.fillRect(0, hy - 1 * u, size, 2 * u);
  // a row of blocks on the road
  const blocks: Array<[number, number]> = [[RED, 0], [BLUE, 1], [YELLOW, 2]];
  blocks.forEach(([col, id], i) => {
    const x = (33 + i * 12) * u, y = 64 * u, bw = 10 * u, bh = 8 * u;
    c.fillStyle = rgba(shadeColor(col, 0.35)); c.fillRect(x, y - 2 * u, bw, 2 * u);
    c.fillStyle = rgba(col); c.fillRect(x, y, bw, bh);
    c.lineWidth = 0.8 * u; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.strokeRect(x, y, bw, bh);
    symbol(c, id, x + bw / 2, y + bh / 2, 2 * u);
  });
  // the ball rolling at the blue block, with its speed streaks
  c.strokeStyle = rgba(BLUE, 0.5); c.lineCap = 'round';
  for (const [o, l] of [[-7, 10], [0, 14], [7, 10]] as const) {
    c.lineWidth = 2 * u; c.beginPath(); c.moveTo((50 + o) * u, 96 * u); c.lineTo((50 + o * 0.8) * u, (96 + l) * u); c.stroke();
  }
  c.save();
  c.shadowColor = rgba(BLUE, 0.9); c.shadowBlur = 8 * u;
  c.fillStyle = rgba(BLUE); c.beginPath(); c.arc(50 * u, 86 * u, 11 * u, 0, TAU); c.fill();
  c.restore();
  c.lineWidth = 2.2 * u; c.strokeStyle = '#ffffff'; c.beginPath(); c.arc(50 * u, 86 * u, 10.5 * u, 0, TAU); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(46 * u, 82 * u, 3 * u, 0, TAU); c.fill();
  symbol(c, 1, 50 * u, 86 * u, 4 * u);
  c.restore();
}

/**
 * The HUD chips (and the pause button): a slab of the night road like the menu's boards, dark
 * asphalt with a faint pink glow from above, the pink neon edge with its halo in the pad, a thin
 * cyan lane line inside it and a short white lane dash in each end. The dashes sit in the end
 * caps; the asphalt and the neon run plain in between.
 */
const HUD_SKIN: HudSkin = {
  pad: 12,
  font: RACING_SANS_ONE,
  weight: 'normal',
  text: '#ffffff',
  caption: '#45dcf2',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(h / 2, 14);
    const body = rounded(0, 0, w, h, rad);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = rgba(ASPHALT, 0.96); c.fill(body);
    c.restore();
    c.save(); c.clip(body);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,79,163,0.16)'); g.addColorStop(0.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.25)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.22)';
    const dh = Math.max(6, h * 0.22);
    c.fillRect(7, h / 2 - dh / 2, 2.5, dh); c.fillRect(w - 9.5, h / 2 - dh / 2, 2.5, dh);
    c.restore();
    c.lineWidth = 1.2; c.strokeStyle = rgba(CYAN, 0.45); c.stroke(rounded(4.5, 4.5, w - 9, h - 9, Math.max(2, rad - 4)));
    c.save();
    c.shadowColor = rgba(PINK, 0.9); c.shadowBlur = 7;
    c.lineWidth = 2.5; c.strokeStyle = rgba(PINK, 0.9); c.stroke(rounded(1.25, 1.25, w - 2.5, h - 2.5, rad - 1));
    c.restore();
    c.restore();
  },
};

export const ROAD_THEME: MenuTheme = {
  font: RACING_SANS_ONE,
  fontScale: 1.05,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: PINK, secondary: CYAN, board: ASPHALT, trim: 0xffd83a,
    label: '#ffffff', labelStroke: INK, muted: '#b3a6d9', accent: '#ffd83a',
    heading: '#45dcf2', body: '#f1ecff', icon: 0xffffff, shade: NIGHT,
  },
  logo: {
    fill: ['#ffffff', '#9ff1ff', '#45dcf2', '#2a5fd0', '#ff7ad0'],
    outline: INK,
    outlineWidth: 0.12,
    rim: rgba(PINK),
    depth: '#5a1658',
    shadow: 'rgba(255,79,163,0.55)',
    size: 140,
    upper: true,
    lineHeight: 0.9,
    emblem: { draw: roadEmblem, size: 230, overlap: 0.24 },
  },
  skin: blockPainter,
  frame: { border: KERB_BORDER, notes: gridCard, vignette: 0.45, dim: 0.18 },
  overlays: { lose: '#ff8a9a', win: '#7dff9a', titles: ['wrong'] },
  hud: HUD_SKIN,
};

