// Air Hockey's menu theme (src/core/menu-theme.ts): Audiowide, an arcade air table under neon.
// The buttons are pieces of the table: a frame of the violet metal rail with its bright sweep,
// an inset of the playing surface in the piece's colour (PLAY in the red mallet's colour, the rest
// table blue) dotted with air holes, a chrome rim and a glow; the switches sit in a dark slot of
// the table, the rail runs round the screen with its screws and a gold-ringed puck in each corner,
// the how-to is written on a piece of the table's surface (air holes, the pink centre line, a goal
// crease at the top) and a red mallet smashes the gold puck behind the logo. Every piece is painted
// once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { AUDIOWIDE } from '@core/fonts/audiowide';
import '@core/fonts/audiowide-plain-zero'; // a plain 0 in scores (the face's slashed zero reads as Ø)
import { RED, BLUE, GOLD, PINK, VIOLET } from './table';

const TABLE = 0x1d3fb8, SURF = 0x0c1640, RAIL = 0x3b2a9c;
const INK = '#0a0b2a';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** The rail's metallic sweep across a w-wide piece (as on the table: dark ends, bright bands). */
function railFill(c: CanvasRenderingContext2D, x0: number, x1: number): CanvasGradient {
  const g = c.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, '#2d1f7a'); g.addColorStop(0.1, '#8a6bff'); g.addColorStop(0.5, '#3b2a9c');
  g.addColorStop(0.9, '#8a6bff'); g.addColorStop(1, '#2d1f7a');
  return g;
}

/** Rows of air holes inside the current clip, staggered like the table's. */
function airHoles(c: CanvasRenderingContext2D, w: number, h: number, step: number, a = 1): void {
  for (let y = step / 2, row = 0; y < h; y += step, row++) {
    for (let x = step / 2 + (row % 2) * (step / 2); x < w; x += step) {
      c.fillStyle = `rgba(0,0,14,${0.5 * a})`; c.beginPath(); c.arc(x, y, step * 0.075, 0, Math.PI * 2); c.fill();
      c.fillStyle = `rgba(190,210,255,${0.14 * a})`; c.beginPath(); c.arc(x + 0.5, y + 0.8, step * 0.04, 0, Math.PI * 2); c.fill();
    }
  }
}

/**
 * The table piece: a rail frame round an inset of glossy surface in the piece's colour with air
 * holes. Hover glows gold, a press sinks the inset, the chosen switch segment has a gold rim, a
 * disabled piece is a dim slate. The track is a dark slot cut in the table; the board a panel of
 * the playing surface in its rail.
 */
const tablePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(h / 2, 22);
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i));
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const outer = shape(0);
  const bw = Math.max(4, Math.min(8, Math.min(w, h) * 0.1));
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.save();
    c.shadowColor = sunk ? 'rgba(0,0,0,0.55)' : 'rgba(0,0,10,0.7)'; c.shadowBlur = sunk ? 6 : 18; c.shadowOffsetY = sunk ? 0 : 7;
    c.fillStyle = railFill(c, 0, w); c.fill(outer);
    c.restore();
    const inner = shape(bw);
    c.fillStyle = rgba(sunk ? 0x050820 : SURF); c.fill(inner);
    c.save(); c.clip(inner);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sunk ? 'rgba(0,0,0,0.55)' : 'rgba(40,60,150,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    airHoles(c, w, h, sunk ? 16 : 26, sunk ? 0.6 : 1);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.28)'; c.stroke(shape(1));
    c.lineWidth = 2; c.strokeStyle = sunk ? 'rgba(139,92,255,0.5)' : rgba(BLUE, 0.55); c.stroke(inner);
    return;
  }
  const col = off ? 0x3c3f66 : o.color;
  c.save();
  c.translate(0, down ? 3 : 0);
  // the glow in the piece's colour (gold on hover)
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.95) : off ? 'rgba(0,0,0,0.45)' : rgba(shadeColor(col, 0.2), 0.75);
  c.shadowBlur = down ? 6 : over ? 24 : 15;
  c.shadowOffsetY = down ? 1 : 4;
  c.fillStyle = '#000'; c.fill(outer);
  c.restore();
  // the rail frame
  c.fillStyle = off ? '#3a3a58' : railFill(c, 0, w); c.fill(outer);
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,0.35)'; c.stroke(shape(1));
  // the surface inset
  const inset = shape(bw);
  const body = c.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0 : 0.3)));
  body.addColorStop(0.55, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.38)));
  c.fillStyle = body; c.fill(inset);
  c.save(); c.clip(inset);
  if (kind !== 'round') airHoles(c, w, h, Math.max(14, Math.min(22, h * 0.24)), off ? 0.4 : 0.8);
  if (!down && !off) {
    const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.38)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fill(rounded(bw + 3, bw + 2, w - bw * 2 - 6, h * 0.42, Math.max(2, rad - bw - 2)));
    // the diagonal sheen of the table's lacquer
    const sh = c.createLinearGradient(0, 0, w, h);
    sh.addColorStop(0.35, 'rgba(255,255,255,0)'); sh.addColorStop(0.45, 'rgba(255,255,255,0.1)'); sh.addColorStop(0.55, 'rgba(255,255,255,0)');
    c.fillStyle = sh; c.fillRect(0, 0, w, h);
  } else {
    const top = c.createLinearGradient(0, 0, 0, 16);
    top.addColorStop(0, 'rgba(0,0,0,0.45)'); top.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = top; c.fillRect(0, 0, w, 16);
  }
  c.restore();
  c.lineWidth = 2.4; c.strokeStyle = off ? 'rgba(255,255,255,0.25)' : rgba(shadeColor(col, 0.55), 0.95); c.stroke(inset);
  c.lineWidth = 2; c.strokeStyle = INK; c.stroke(outer);
  // a gold-ringed puck at each end of the wide buttons
  if (!off && kind === 'button' && w >= 260) {
    const r = Math.min(9, h * 0.1);
    for (const x of [bw + r + 8, w - bw - r - 8]) puck(c, x, h / 2, r);
  }
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.95); c.shadowBlur = over ? 14 : 8;
    c.lineWidth = over ? 4 : 3.5; c.strokeStyle = rgba(P.trim); c.stroke(shape(1.5));
    c.restore();
  }
  c.restore();
};

/** The puck: black with a gold ring and a highlight. */
function puck(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = r * 0.6; c.shadowOffsetY = r * 0.25;
  const b = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  b.addColorStop(0, '#4a4f6a'); b.addColorStop(0.6, '#1d1f2c'); b.addColorStop(1, '#0c0c14');
  c.fillStyle = b; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.restore();
  c.strokeStyle = rgba(GOLD); c.lineWidth = Math.max(1.5, r * 0.18);
  c.beginPath(); c.arc(x, y, r * 0.88, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = rgba(GOLD, 0.45); c.lineWidth = Math.max(1, r * 0.07);
  c.beginPath(); c.arc(x, y, r * 0.55, 0, Math.PI * 2); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.45)';
  c.beginPath(); c.arc(x - r * 0.32, y - r * 0.38, r * 0.22, 0, Math.PI * 2); c.fill();
}

/** A mallet seen from above: a rim in the colour, a knob, a highlight. */
function mallet(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: number): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = r * 0.35; c.shadowOffsetX = r * 0.08; c.shadowOffsetY = r * 0.18;
  c.fillStyle = rgba(shadeColor(col, -0.55)); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.restore();
  const base = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.08, x, y, r);
  base.addColorStop(0, rgba(shadeColor(col, 0.45))); base.addColorStop(0.55, rgba(col)); base.addColorStop(1, rgba(shadeColor(col, -0.45)));
  c.fillStyle = base; c.beginPath(); c.arc(x, y, r * 0.92, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = r * 0.06; c.beginPath(); c.arc(x, y, r * 0.66, 0, Math.PI * 2); c.stroke();
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = r * 0.18; c.shadowOffsetY = r * 0.08;
  const knob = c.createRadialGradient(x - r * 0.13, y - r * 0.17, r * 0.04, x, y, r * 0.46);
  knob.addColorStop(0, rgba(shadeColor(col, 0.6))); knob.addColorStop(0.6, rgba(shadeColor(col, 0.05))); knob.addColorStop(1, rgba(shadeColor(col, -0.4)));
  c.fillStyle = knob; c.beginPath(); c.arc(x, y, r * 0.46, 0, Math.PI * 2); c.fill();
  c.restore();
  c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = r * 0.05;
  c.beginPath(); c.arc(x, y, r * 0.9, Math.PI * 1.05, Math.PI * 1.6); c.stroke();
}

/**
 * The how-to card: a piece of the playing surface in its rail: air holes, a goal crease glowing
 * along the top, the pink centre line faint across the middle.
 */
const surfaceCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 28);
  c.save();
  c.shadowColor = 'rgba(0,0,10,0.7)'; c.shadowBlur = 22; c.shadowOffsetY = 8;
  c.fillStyle = railFill(c, 0, w); c.fill(shape);
  c.restore();
  c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.3)'; c.stroke(rounded(1.5, 1.5, w - 3, h - 3, 27));
  const pad = 10;
  const surf = rounded(pad, pad, w - pad * 2, h - pad * 2, 20);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#13205a'); g.addColorStop(0.5, '#0c1640'); g.addColorStop(1, '#101c50');
  c.fillStyle = g; c.fill(surf);
  c.save(); c.clip(surf);
  airHoles(c, w, h, 28, 0.9);
  // the goal crease at the top, in the blue side's colour, and the centre line low down
  c.save();
  c.shadowColor = rgba(BLUE, 0.9); c.shadowBlur = 12;
  c.strokeStyle = rgba(BLUE, 0.55); c.lineWidth = 4;
  c.beginPath(); c.arc(w / 2, pad, Math.min(120, w * 0.2), 0, Math.PI); c.stroke();
  c.restore();
  c.fillStyle = rgba(BLUE, 0.07); c.beginPath(); c.arc(w / 2, pad, Math.min(120, w * 0.2), 0, Math.PI); c.fill();
  c.save();
  c.shadowColor = rgba(PINK, 0.9); c.shadowBlur = 10;
  c.strokeStyle = rgba(PINK, 0.28); c.lineWidth = 3;
  c.beginPath(); c.moveTo(pad, h - pad - 12); c.lineTo(w - pad, h - pad - 12); c.stroke();
  c.restore();
  const sheen = c.createLinearGradient(0, 0, w, h);
  sheen.addColorStop(0.3, 'rgba(255,255,255,0)'); sheen.addColorStop(0.42, 'rgba(255,255,255,0.05)'); sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  c.fillStyle = sheen; c.fillRect(0, 0, w, h);
  // inner shadow along the rail
  c.lineWidth = 14; c.strokeStyle = 'rgba(0,0,10,0.5)'; c.stroke(surf);
  c.restore();
  // the goal mouth cut in the top rail, glowing blue
  const gw = Math.min(150, w * 0.26);
  c.fillStyle = '#02030a'; c.fillRect(w / 2 - gw / 2, 0, gw, pad + 1);
  c.save();
  c.shadowColor = rgba(BLUE, 1); c.shadowBlur = 14;
  c.strokeStyle = rgba(BLUE, 0.95); c.lineWidth = 3;
  c.beginPath(); c.moveTo(w / 2 - gw / 2, pad); c.lineTo(w / 2 + gw / 2, pad); c.stroke();
  c.fillStyle = rgba(shadeColor(BLUE, 0.35));
  for (const x of [w / 2 - gw / 2, w / 2 + gw / 2]) { c.beginPath(); c.arc(x, pad, 5, 0, Math.PI * 2); c.fill(); }
  c.restore();
};

/** Round the screen: the table's violet rail with its bright sweep and screws; a puck in each corner. */
const RAIL_BORDER: BorderStyle = {
  thick: 18,
  inset: 6,
  edge(c, len, thick) {
    const y0 = 3, hh = thick - 6;
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 6; c.shadowOffsetY = 2;
    const g = c.createLinearGradient(0, y0, 0, y0 + hh);
    g.addColorStop(0, '#8a6bff'); g.addColorStop(0.35, '#c9b8ff'); g.addColorStop(0.55, rgba(RAIL)); g.addColorStop(1, '#22185e');
    c.fillStyle = g; c.fill(rounded(0, y0, len, hh, hh / 2));
    c.restore();
    // a neon line along its inner edge, the table's paint
    c.save();
    c.shadowColor = rgba(PINK, 0.9); c.shadowBlur = 6;
    c.strokeStyle = rgba(PINK, 0.7); c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(0, y0 + hh - 1); c.lineTo(len, y0 + hh - 1); c.stroke();
    c.restore();
    c.fillStyle = 'rgba(255,255,255,0.55)';
    for (let x = 70; x < len - 40; x += 150) { c.beginPath(); c.arc(x, y0 + hh / 2, 2.6, 0, Math.PI * 2); c.fill(); }
  },
  corner: {
    size: 48,
    inset: 2,
    draw(c, s) {
      c.save();
      c.shadowColor = rgba(GOLD, 0.6); c.shadowBlur = 10;
      puck(c, s / 2, s / 2, s * 0.36);
      c.restore();
    },
  },
};

/** The emblem: a red mallet smashing the gold puck off a neon face-off ring, sparks and streaks. */
export function hockeyEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 0, 6 * u, 0, 0, 50 * u);
  halo.addColorStop(0, 'rgba(139,92,255,0.5)'); halo.addColorStop(1, 'rgba(139,92,255,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  // the centre ring and line of the table
  c.save();
  c.shadowColor = rgba(PINK, 0.95); c.shadowBlur = 10 * u;
  c.strokeStyle = rgba(PINK, 0.9); c.lineWidth = 3 * u;
  c.beginPath(); c.arc(0, 4 * u, 34 * u, 0, Math.PI * 2); c.stroke();
  c.beginPath(); c.moveTo(-48 * u, 4 * u); c.lineTo(-36 * u, 4 * u); c.moveTo(36 * u, 4 * u); c.lineTo(48 * u, 4 * u); c.stroke();
  c.restore();
  // the puck's streaks, flying up and right
  c.lineCap = 'round';
  for (const [o, l, wd] of [[-6, 26, 3.2], [0, 36, 4.2], [6, 22, 3.2]] as const) {
    c.strokeStyle = rgba(GOLD, 0.75); c.lineWidth = wd * u;
    c.beginPath();
    c.moveTo((6 + o * 0.7) * u, (-2 + o * 0.7) * u);
    c.lineTo((6 + o * 0.7 - l * 0.72) * u, (-2 + o * 0.7 + l * 0.7) * u);
    c.stroke();
  }
  // the spark burst where it was struck
  c.save();
  c.shadowColor = rgba(GOLD, 1); c.shadowBlur = 8 * u;
  c.strokeStyle = '#fff6c8'; c.lineWidth = 2.2 * u;
  for (let i = 0; i < 7; i++) {
    const a = -0.4 + i * 0.5, r0 = 13 * u, r1 = (19 + (i % 2) * 6) * u;
    c.beginPath(); c.moveTo(-14 * u + Math.cos(a) * r0, 16 * u + Math.sin(a) * r0); c.lineTo(-14 * u + Math.cos(a) * r1, 16 * u + Math.sin(a) * r1); c.stroke();
  }
  c.restore();
  mallet(c, -22 * u, 22 * u, 22 * u, RED);
  c.save();
  c.shadowColor = rgba(GOLD, 0.9); c.shadowBlur = 12 * u;
  puck(c, 16 * u, -12 * u, 13 * u);
  c.restore();
  // the blue mallet waiting up the table
  mallet(c, 30 * u, -36 * u, 11 * u, BLUE);
  c.restore();
}

/**
 * The HUD chips (and the pause button): a short piece of the violet rail with its bright sweep at
 * both ends, round an inset of the dark playing surface with the chrome rim and the table's blue
 * inner line. The sweep and a pair of air holes sit in the end caps; the middle is a plain run.
 */
const HUD_SKIN: HudSkin = {
  pad: 10,
  font: AUDIOWIDE,
  weight: '400',
  text: '#ffffff',
  caption: '#9fb3ff',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const r = Math.min(h / 2, 22), bw = Math.max(4, Math.min(6, h * 0.085));
    const outer = rounded(0, 0, w, h, r), inner = rounded(bw, bw, w - bw * 2, h - bw * 2, r - bw);
    c.save();
    c.shadowColor = 'rgba(0,0,10,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = railFill(c, 0, w); c.fill(outer);
    c.restore();
    const body = c.createLinearGradient(0, 0, 0, h);
    body.addColorStop(0, 'rgba(26,40,104,0.96)'); body.addColorStop(1, 'rgba(7,12,40,0.96)');
    c.fillStyle = body; c.fill(inner);
    c.save(); c.clip(inner);
    const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(160,190,255,0.16)'); gl.addColorStop(1, 'rgba(160,190,255,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.5);
    // two air holes in each end cap
    for (const x of [bw + h * 0.16, w - bw - h * 0.16]) {
      for (const y of [h * 0.32, h * 0.68]) {
        c.fillStyle = 'rgba(0,0,14,0.6)'; c.beginPath(); c.arc(x, y, 1.6, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(190,210,255,0.2)'; c.beginPath(); c.arc(x + 0.4, y + 0.6, 0.8, 0, Math.PI * 2); c.fill();
      }
    }
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = rgba(BLUE, 0.55); c.stroke(inner);
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,0.32)'; c.stroke(rounded(1, 1, w - 2, h - 2, r - 1));
    c.lineWidth = 2; c.strokeStyle = INK; c.stroke(outer);
    c.restore();
  },
};

export const HOCKEY_THEME: MenuTheme = {
  font: AUDIOWIDE,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: RED, secondary: TABLE, board: SURF, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#9fb3ff', accent: '#ffd23f',
    heading: '#3ee6ff', body: '#e8ecff', icon: 0xffffff, shade: 0x050820,
  },
  logo: {
    fill: ['#ffffff', '#ffe98a', '#ffb21a'],
    outline: INK,
    outlineWidth: 0.13,
    rim: rgba(VIOLET),
    depth: '#2d1f7a',
    shadow: 'rgba(139,92,255,0.5)',
    size: 120,
    upper: true,
    lineHeight: 0.92,
    emblem: { draw: hockeyEmblem, size: 230, overlap: 0.3 },
  },
  skin: tablePainter,
  frame: { border: RAIL_BORDER, notes: surfaceCard, vignette: 0.5, dim: 0.28 },
  overlays: { lose: '#ff6b78', win: '#5dff7a', titles: ['youWin', 'youLose'] },
  hud: HUD_SKIN,
};
