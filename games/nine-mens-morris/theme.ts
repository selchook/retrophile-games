// Nine Men's Morris' menu theme (src/core/menu-theme.ts): an old tavern board. Cinzel's carved
// Roman capitals in ivory and brass; the buttons are oiled cherry and walnut tiles with an inlaid
// ivory line and brass pins at its corners, like the board's points; the switches sit in a sunk
// walnut groove; the how-to is carved on a walnut panel framed by the board's outer square with
// its eight points; an inlaid line with points runs round the screen with a corner of the board's
// three squares in each corner; and the board itself, a mill of ivory stones shining in gold,
// stands behind the logo. Every piece is painted once on a canvas under the Ayvago intro.
import { shadeColor, type HudSkin, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';
import { CINZEL } from '@core/fonts/cinzel';
import { grain, paintLines, paintStone } from './board';

const CHERRY = 0xa8601f, WALNUT = 0x5a3519, DARK = 0x2a1a0f, BRASS = 0xf2c14e;
const INK = '#24130a';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A brass pin (a point of the board) at (x, y). */
function pin(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.save();
  c.fillStyle = 'rgba(30,14,4,0.75)';
  c.beginPath(); c.arc(x, y + r * 0.25, r * 1.15, 0, Math.PI * 2); c.fill();
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, 0, x, y, r);
  g.addColorStop(0, '#fff4c8'); g.addColorStop(0.5, '#e8b64a'); g.addColorStop(1, '#8a5a14');
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.restore();
}

/**
 * The inlaid tile: a rounded wooden face in the piece's colour, grained, lighter at the top, with
 * a gloss band, a dark edge and an ivory line inlaid inside it (brass pins at its corners on the
 * big buttons). Hover lights a brass rim, a press sinks it, the chosen switch segment wears the
 * brass rim, a disabled piece is a dull grey wood. The switch's track is a sunk walnut groove with
 * a row of points; the board is a walnut panel with a brass edge.
 */
const woodPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(h * 0.28, 16);
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, i, w - i * 2, h - i * 2, rad - i * 0.6);
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const outer = shape(0);
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = sunk ? 6 : 14; c.shadowOffsetY = sunk ? 0 : 4;
    c.fillStyle = rgba(sunk ? 0x140b05 : DARK); c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    if (!sunk) grain(c, 0, 0, w, h, o.seed, 1, 5);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sunk ? 'rgba(0,0,0,0.6)' : 'rgba(255,220,170,0.08)');
    g.addColorStop(1, sunk ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,0.25)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (sunk) {
      // the groove's points, faint
      c.fillStyle = 'rgba(242,193,78,0.16)';
      for (let x = 14; x < w - 6; x += 28) { c.beginPath(); c.arc(x, h / 2, 2.2, 0, Math.PI * 2); c.fill(); }
    }
    c.restore();
    c.lineWidth = 2; c.strokeStyle = sunk ? 'rgba(242,193,78,0.3)' : rgba(BRASS, 0.55); c.stroke(shape(1));
    return;
  }
  const col = off ? 0x5c5048 : o.color;
  c.save();
  c.translate(0, down ? 3 : 0);
  // the drop shadow (a hover glow in brass)
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.85) : 'rgba(0,0,0,0.6)';
  c.shadowBlur = down ? 4 : over ? 20 : 10;
  c.shadowOffsetY = down ? 1 : over ? 2 : 5;
  c.fillStyle = rgba(shadeColor(col, -0.45)); c.fill(outer);
  c.restore();
  c.save();
  c.clip(outer);
  const body = c.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0.05 : 0.24)));
  body.addColorStop(0.55, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.32)));
  c.fillStyle = body; c.fillRect(0, 0, w, h);
  grain(c, 0, 0, w, h, o.seed, off ? 0.6 : 1.3, Math.max(3, h / 14));
  if (!down && !off) {
    const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,245,220,0.36)'); gl.addColorStop(1, 'rgba(255,245,220,0)');
    c.fillStyle = gl; c.fill(rounded(4, 3, w - 8, h * 0.46, rad - 3));
  }
  c.restore();
  // the dark edge, and the ivory line inlaid inside it
  c.lineWidth = 3; c.strokeStyle = 'rgba(30,14,4,0.9)'; c.stroke(shape(1.5));
  const ins = round ? Math.min(w, h) * 0.16 : Math.min(9, h * 0.16);
  if (Math.min(w, h) > 40) {
    c.lineWidth = 2; c.strokeStyle = off ? 'rgba(220,210,200,0.25)' : 'rgba(255,236,200,0.5)';
    c.stroke(shape(ins));
    if (kind === 'button' && w > 120 && h > 60) for (const [x, y] of [[ins, ins], [w - ins, ins], [ins, h - ins], [w - ins, h - ins]]) pin(c, x, y, 4.2);
  }
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.9); c.shadowBlur = over ? 12 : 6;
    c.lineWidth = 3.5; c.strokeStyle = rgba(P.trim); c.stroke(shape(1.5));
    c.restore();
  }
  c.restore();
};

/** The walnut panel behind the how-to and on the pause and result screens: the board's outer square inlaid in ivory. */
const walnutPanel: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 22);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 22; c.shadowOffsetY = 6;
  c.fillStyle = 'rgba(36,20,10,0.95)'; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#4a2c16'); g.addColorStop(1, '#26150a');
  c.globalAlpha = 0.94; c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalAlpha = 1;
  grain(c, 0, 0, w, h, 53 + Math.round(w), 0.9, 7);
  const lamp = c.createRadialGradient(w * 0.5, 0, 10, w * 0.5, 0, Math.max(w, h));
  lamp.addColorStop(0, 'rgba(255,200,120,0.14)'); lamp.addColorStop(1, 'rgba(0,0,0,0.2)');
  c.fillStyle = lamp; c.fillRect(0, 0, w, h);
  c.restore();
  // the edge, and the outer square of the board inlaid inside it with its eight points
  c.lineWidth = 3; c.strokeStyle = 'rgba(14,6,2,0.95)'; c.stroke(rounded(1.5, 1.5, w - 3, h - 3, 21));
  c.lineWidth = 1.6; c.strokeStyle = rgba(BRASS, 0.45); c.stroke(rounded(4.5, 4.5, w - 9, h - 9, 18));
  const m = 16;
  c.lineWidth = 3; c.strokeStyle = 'rgba(255,236,200,0.32)';
  c.strokeRect(m, m, w - m * 2, h - m * 2);
  for (const [x, y] of [[m, m], [w / 2, m], [w - m, m], [m, h / 2], [w - m, h / 2], [m, h - m], [w / 2, h - m], [w - m, h - m]]) pin(c, x, y, 5);
};

/** The emblem: the oak board with its three squares, a mill of ivory stones shining along the top, two ebony stones. */
export function morrisEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  const halo = c.createRadialGradient(size / 2, size / 2, 6 * u, size / 2, size / 2, 50 * u);
  halo.addColorStop(0, 'rgba(255,200,110,0.4)'); halo.addColorStop(1, 'rgba(255,200,110,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  // the board, turned a little
  c.translate(size / 2, size / 2);
  c.rotate(-0.08);
  const bw = 72 * u, x0 = -bw / 2;
  const plate = rounded(x0, x0, bw, bw, 7 * u);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 10 * u; c.shadowOffsetY = 4 * u;
  c.fillStyle = '#7a4c1e'; c.fill(plate);
  c.restore();
  c.save(); c.clip(plate);
  const base = c.createLinearGradient(x0, x0, -x0, -x0);
  base.addColorStop(0, '#e0ae6a'); base.addColorStop(1, '#b07a3c');
  c.fillStyle = base; c.fillRect(x0, x0, bw, bw);
  grain(c, x0, x0, bw, bw, 11, 1.1, 2.6 * u);
  c.restore();
  c.lineWidth = 2.2 * u; c.strokeStyle = '#5a3412'; c.stroke(plate);
  const gu = 10 * u, gx = -3 * gu, gy = -3 * gu;
  paintLines(c, gx, gy, gu, 1.6 * u, 2.6 * u);
  // the mill along the top: a gold glow under three ivory stones
  c.save();
  c.lineCap = 'round';
  c.shadowColor = 'rgba(255,210,63,0.95)'; c.shadowBlur = 9 * u;
  c.strokeStyle = 'rgba(255,210,63,0.85)'; c.lineWidth = 5 * u;
  c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx + 6 * gu, gy); c.stroke();
  c.restore();
  for (const x of [0, 3, 6]) paintStone(c, gx + x * gu, gy, 6.4 * u, 1);
  paintStone(c, gx + 2 * gu, gy + 4 * gu, 6.4 * u, 2);
  paintStone(c, gx + 5 * gu, gy + 3 * gu, 6.4 * u, 2);
  paintStone(c, gx + 1 * gu, gy + 3 * gu, 6.4 * u, 1);
  c.restore();
}

/** Round the screen: the board's inlaid line with its points; a corner of the three squares in each corner. */
const INLAY_BORDER: BorderStyle = {
  thick: 18,
  inset: 10,
  edge(c, len, thick) {
    const y = thick / 2, step = 64;
    c.lineCap = 'round';
    c.strokeStyle = 'rgba(255,225,170,0.22)'; c.lineWidth = 6;
    c.beginPath(); c.moveTo(0, y + 1); c.lineTo(len, y + 1); c.stroke();
    c.strokeStyle = 'rgba(74,44,16,0.95)'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(0, y); c.lineTo(len, y); c.stroke();
    for (let x = step / 2; x <= len; x += step) pin(c, x, y, 3.6);
  },
  corner: {
    size: 60,
    inset: 6,
    draw(c, size) {
      // the board's three nested squares, seen at their corner, a point where they turn
      c.lineCap = 'round';
      for (const a of [8, 22, 36]) {
        c.strokeStyle = 'rgba(74,44,16,0.95)'; c.lineWidth = 4;
        c.beginPath(); c.moveTo(a, size + 2); c.lineTo(a, a); c.lineTo(size + 2, a); c.stroke();
        c.strokeStyle = 'rgba(255,225,170,0.25)'; c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(a + 2.5, size + 2); c.lineTo(a + 2.5, a + 2.5); c.lineTo(size + 2, a + 2.5); c.stroke();
        if (a > 8) pin(c, a, a, 3.8);
      }
      paintStone(c, 8, 8, 8, 1);
    },
  },
};

/**
 * The HUD chips (MenuTheme.hud): a walnut tile like the board's frame, grained along its length,
 * lit at the top, with the ivory line inlaid inside its dark edge and a brass pin (a point of the
 * board) on that line at each end. The pins sit in the chip's end caps, so the core's 3-slice
 * stretches only the plain grained middle.
 */
const MORRIS_HUD: HudSkin = {
  pad: 10,
  // the readouts keep the core's face: Cinzel sets a lowercase i as a small capital without its
  // dot, which turns Turkish 'Rakip' or 'Seri' into dotless-ı words
  text: '#fff4dc',
  caption: '#f2c14e',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(14, h * 0.32);
    const outer = rounded(0, 0, w, h, rad);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = rgba(DARK); c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#6a4022'); g.addColorStop(0.5, '#4a2c16'); g.addColorStop(1, '#2c180a');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    // grain along the run only (straight lines: the stretched middle keeps them)
    for (const [y, a, lw] of [[h * 0.2, 0.1, 1.4], [h * 0.38, 0.14, 1], [h * 0.55, 0.12, 1.6], [h * 0.74, 0.16, 1.1], [h * 0.88, 0.1, 1.3]]) {
      c.fillStyle = `rgba(20,8,2,${a})`; c.fillRect(0, y, w, lw);
    }
    const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,236,200,0.22)'); gl.addColorStop(1, 'rgba(255,236,200,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.5);
    c.restore();
    // the dark edge, a brass hairline, and the ivory line inlaid inside
    c.lineWidth = 2.5; c.strokeStyle = 'rgba(20,8,2,0.95)'; c.stroke(rounded(1.25, 1.25, w - 2.5, h - 2.5, rad - 1));
    c.lineWidth = 1.2; c.strokeStyle = rgba(BRASS, 0.5); c.stroke(rounded(3, 3, w - 6, h - 6, rad - 2.5));
    const ins = 6;
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,236,200,0.38)'; c.stroke(rounded(ins, ins, w - ins * 2, h - ins * 2, rad - ins + 1));
    // a brass pin on the inlay at each end, mid-height
    pin(c, ins, h / 2, 2.6);
    pin(c, w - ins, h / 2, 2.6);
    c.restore();
  },
};

export const MORRIS_THEME: MenuTheme = {
  font: CINZEL,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: 'upper',
  palette: {
    primary: CHERRY, secondary: WALNUT, board: DARK, trim: BRASS,
    label: '#fff4dc', labelStroke: INK, muted: '#b89a72', accent: '#f2c14e',
    heading: '#f2c14e', body: '#f3e6cc', icon: 0xfff4dc, shade: 0x120a05,
  },
  logo: {
    fill: ['#fffaf0', '#f6e2b5', '#d7a65a'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#f2c14e',
    depth: '#5a3519',
    shadow: 'rgba(0,0,0,0.6)',
    size: 120,
    upper: true,
    lineHeight: 0.95,
    emblem: { draw: morrisEmblem, size: 230, overlap: 0.28 },
  },
  skin: woodPainter,
  frame: { border: INLAY_BORDER, notes: walnutPanel, vignette: 0.55, dim: 0.28 },
  overlays: { lose: '#e8754a', win: '#f2c14e', titles: ['youWin', 'youLose', 'draw'] },
  hud: MORRIS_HUD,
};
