// Pipe Flow's menu theme (src/core/menu-theme.ts): the plumber's workshop, in Russo One, square and
// sturdy like stamped steel. The buttons are lengths of pipe: a round-shaded cylinder in its colour
// (PLAY the linked-pipe green, the rest steel blue) with a bolted flange at each end; a press
// darkens it, hover lights the flanges in brass, the chosen switch segment gets a brass band. The
// knobs are valve wheels, the switches run in a glass water pipe, the how-to is drawn on a
// blueprint in a riveted steel frame, a steel pipe with flanges runs round the screen with a valve
// wheel on an elbow in each corner, and a green elbow pouring water stands behind the logo. Every
// piece is painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type HudSkin, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';
import { RUSSO_ONE } from '@core/fonts/russo-one';

/** The level-end cards (PlayScene): the band width per orientation (board.ts bandW) and both heights. */
const BAND_CARDS = [760, 720].flatMap((w) => [{ w, h: 150 }, { w, h: 130 }]);

const GREEN = 0x3fae4a, STEEL = 0x3a6a92, SLATE = 0x16202b, BRASS = 0xffc23f, WATER = 0x3ee6ff, RED = 0xd8402e;
const INK = '#0c1620';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A cylinder's shading across its thickness: dark edges, a bright band a third of the way down. */
function cylinder(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: number, horiz = true, r = 0): void {
  const g = horiz ? c.createLinearGradient(0, y, 0, y + h) : c.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, rgba(shadeColor(col, -0.45)));
  g.addColorStop(0.3, rgba(shadeColor(col, 0.45)));
  g.addColorStop(0.55, rgba(col));
  g.addColorStop(1, rgba(shadeColor(col, -0.55)));
  c.fillStyle = g;
  if (r) c.fill(rounded(x, y, w, h, r)); else c.fillRect(x, y, w, h);
}

/** A bolt head. */
function bolt(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
  g.addColorStop(0, '#f4f8fb'); g.addColorStop(1, '#5d6b78');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 1; c.stroke();
}

/** A valve wheel of radius r at (x, y): a rim, four spokes and a hub. */
function wheel(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: number): void {
  c.save();
  c.lineCap = 'round';
  c.strokeStyle = rgba(shadeColor(col, -0.45)); c.lineWidth = r * 0.34;
  c.beginPath(); c.arc(x, y + r * 0.06, r * 0.8, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = rgba(col); c.lineWidth = r * 0.26;
  c.beginPath(); c.arc(x, y, r * 0.8, 0, Math.PI * 2); c.stroke();
  c.lineWidth = r * 0.16;
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); c.stroke();
  }
  c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = r * 0.07;
  c.beginPath(); c.arc(x, y, r * 0.8, Math.PI * 1.05, Math.PI * 1.45); c.stroke();
  bolt(c, x, y, r * 0.22);
  c.restore();
}

/**
 * The pipe skin: a cylinder in the piece's colour between two bolted flanges; the knob is a valve
 * wheel on a steel disc, the track a glass pipe with water in it, the board a riveted steel plate.
 */
const pipePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'track') {
    const shape = rounded(0, 0, w, h, h / 2);
    c.save(); c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 6;
    c.fillStyle = 'rgba(8,14,22,0.95)'; c.fill(shape); c.restore();
    c.save(); c.clip(shape);
    const g = c.createLinearGradient(0, h * 0.45, 0, h);
    g.addColorStop(0, rgba(WATER, 0.28)); g.addColorStop(1, rgba(0x1f6fd1, 0.4));
    c.fillStyle = g; c.fillRect(0, h * 0.45, w, h);
    c.restore();
    c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 2; c.beginPath(); c.moveTo(h / 2, 5); c.lineTo(w - h / 2, 5); c.stroke();
    c.lineWidth = 2.5; c.strokeStyle = 'rgba(170,210,240,0.55)'; c.stroke(rounded(1.25, 1.25, w - 2.5, h - 2.5, h / 2 - 1));
    return;
  }
  if (kind === 'board') {
    const shape = rounded(0, 0, w, h, 14);
    c.save(); c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 16; c.shadowOffsetY = 6;
    c.fillStyle = '#26323e'; c.fill(shape); c.restore();
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, 'rgba(255,255,255,0.1)'); g.addColorStop(1, 'rgba(0,0,0,0.2)');
    c.fillStyle = g; c.fill(shape);
    c.lineWidth = 3; c.strokeStyle = '#5d7a96'; c.stroke(rounded(1.5, 1.5, w - 3, h - 3, 13));
    for (const [x, y] of [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]]) bolt(c, x, y, 4);
    return;
  }
  const col = off ? 0x5a6470 : down ? shadeColor(o.color, -0.18) : o.color;
  if (kind === 'round') {
    const R = Math.min(w, h) / 2 - 3, cx = w / 2, cy = h / 2 + (down ? 2 : 0);
    c.save(); c.shadowColor = over ? rgba(P.trim, 0.9) : 'rgba(0,0,0,0.5)'; c.shadowBlur = over ? 16 : 8; c.shadowOffsetY = over ? 0 : 3;
    const g = c.createRadialGradient(cx - R * 0.3, cy - R * 0.3, 0, cx, cy, R);
    g.addColorStop(0, rgba(shadeColor(col, 0.35))); g.addColorStop(1, rgba(shadeColor(col, -0.35)));
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fill(); c.restore();
    c.lineWidth = on || over ? 4 : 2.5; c.strokeStyle = on || over ? rgba(P.trim) : 'rgba(220,235,250,0.6)';
    c.beginPath(); c.arc(cx, cy, R - 1, 0, Math.PI * 2); c.stroke();
    for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; bolt(c, cx + Math.cos(a) * (R - 6), cy + Math.sin(a) * (R - 6), 2.4); }
    return;
  }
  const bh = h - 4, dy = down ? 2 : 0;
  const fl = Math.min(22, Math.max(12, w * 0.07)), body = bh * 0.78, by = dy + (bh - body) / 2;
  c.save();
  // a soft shadow under the whole length
  c.save(); c.shadowColor = over ? rgba(P.trim, 0.85) : 'rgba(0,0,0,0.5)'; c.shadowBlur = over ? 18 : 10; c.shadowOffsetY = over ? 0 : 5;
  c.fillStyle = rgba(shadeColor(col, -0.5)); c.fill(rounded(fl * 0.5, by, w - fl, body, 6)); c.restore();
  // the pipe
  cylinder(c, fl * 0.6, by, w - fl * 1.2, body, col);
  if (on) { c.fillStyle = rgba(P.trim, 0.9); c.fillRect(w / 2 - 10, by, 20, body); cylinder(c, w / 2 - 10, by, 20, body, P.trim); }
  // the flanges at both ends, bolted
  const flange = on || over ? P.trim : off ? 0x6a7480 : 0x9fb3c6;
  for (const x of [0, w - fl]) {
    cylinder(c, x, dy, fl, bh, flange, true, 5);
    c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 1.5; c.stroke(rounded(x + 0.75, dy + 0.75, fl - 1.5, bh - 1.5, 5));
    bolt(c, x + fl / 2, dy + bh * 0.16, Math.max(2.2, fl * 0.14));
    bolt(c, x + fl / 2, dy + bh * 0.84, Math.max(2.2, fl * 0.14));
  }
  c.restore();
};

/** The how-to on a blueprint: deep blue paper with a white grid, in a riveted steel frame. */
const blueprint: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 16);
  c.save(); c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 20; c.shadowOffsetY = 8;
  c.fillStyle = '#2e3c4a'; c.fill(shape); c.restore();
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#4f6478'); g.addColorStop(1, '#26323e');
  c.fillStyle = g; c.fill(shape);
  const inner = rounded(10, 10, w - 20, h - 20, 8);
  const bp = c.createLinearGradient(0, 10, 0, h - 10);
  bp.addColorStop(0, '#1b4f8f'); bp.addColorStop(1, '#123a6c');
  c.fillStyle = bp; c.fill(inner);
  c.save(); c.clip(inner);
  c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 1;
  for (let x = 10; x < w; x += 18) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
  for (let y = 10; y < h; y += 18) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  // a faint drawn pipe run in a corner, as on a plan
  c.strokeStyle = 'rgba(255,255,255,0.16)'; c.lineWidth = 2;
  c.strokeRect(w - 120, h - 70, 90, 40); c.beginPath(); c.moveTo(w - 30, h - 50); c.lineTo(w - 10, h - 50); c.stroke();
  c.restore();
  c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.35)'; c.stroke(inner);
  for (const [x, y] of [[18, 18], [w - 18, 18], [18, h - 18], [w - 18, h - 18]]) bolt(c, x, y, 5);
};

/** The emblem: a green elbow with a valve wheel, water pouring from its mouth into a splash. */
export function pipeEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  const halo = c.createRadialGradient(size / 2, size / 2, 4 * u, size / 2, size / 2, 50 * u);
  halo.addColorStop(0, 'rgba(62,230,255,0.38)'); halo.addColorStop(1, 'rgba(62,230,255,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  const t = 16 * u;
  // the run: in from the left, bending down
  cylinder(c, 8 * u, 28 * u, 42 * u, t, GREEN);
  cylinder(c, 50 * u, 28 * u, t, t, GREEN);
  cylinder(c, 50 * u, 28 * u + t, t, 22 * u, GREEN, false);
  // the elbow's flanges
  cylinder(c, 4 * u, 25 * u, 7 * u, t + 6 * u, 0x9fb3c6, false, 2 * u);
  cylinder(c, 47 * u, 64 * u, t + 6 * u, 6 * u, 0x9fb3c6, true, 2 * u);
  // water pouring from the mouth
  const wg = c.createLinearGradient(52 * u, 0, 64 * u, 0);
  wg.addColorStop(0, rgba(0x1f6fd1)); wg.addColorStop(0.5, rgba(WATER)); wg.addColorStop(1, rgba(0x1f6fd1));
  c.fillStyle = wg; c.fill(rounded(53 * u, 70 * u, 10 * u, 18 * u, 4 * u));
  c.fillStyle = rgba(WATER);
  for (const [x, y, r] of [[46, 88, 3.4], [70, 87, 3], [41, 82, 2], [75, 81, 2.2], [58, 92, 4.5]]) { c.beginPath(); c.arc(x * u, y * u, r * u, 0, Math.PI * 2); c.fill(); }
  // the valve wheel on top of the run
  c.fillStyle = '#5d6b78'; c.fillRect(27 * u, 18 * u, 5 * u, 11 * u);
  wheel(c, 29.5 * u, 15 * u, 13 * u, RED);
  c.restore();
}

/** Round the screen: a steel pipe with a flange every so often, an elbow with a valve wheel in each corner. */
const PIPE_BORDER: BorderStyle = {
  thick: 18,
  inset: 8,
  edge(c, len, thick) {
    cylinder(c, 0, 3, len, thick - 6, 0x6f8aa4);
    for (let x = 90; x < len - 60; x += 180) {
      cylinder(c, x - 5, 0, 10, thick, 0xa8bccf, false, 2);
      bolt(c, x, 3.5, 1.8); bolt(c, x, thick - 3.5, 1.8);
    }
  },
  corner: {
    size: 50,
    inset: 4,
    draw(c, size) {
      cylinder(c, 10, 10, size - 14, 18, 0x6f8aa4);
      cylinder(c, 10, 10, 18, size - 14, 0x6f8aa4, false);
      wheel(c, 19, 19, 15, RED);
    },
  },
};

/**
 * The HUD chips (MenuTheme.hud): a length of dark steel pipe, round-shaded top to bottom, between
 * two bolted flanges that stand proud of it, like the menu's pipe buttons. The flanges and their
 * bolts are the end caps; the pipe between them is a plain run the core's 3-slice can stretch.
 */
const PIPE_HUD: HudSkin = {
  pad: 10,
  font: RUSSO_ONE,
  text: '#ffffff',
  caption: '#ffc23f',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const fl = 7, inset = 3, body = 0x22405c;
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = '#0a1520'; c.fillRect(2, inset, w - 4, h - inset * 2);
    c.fill(rounded(0, 0, fl, h, 3)); c.fill(rounded(w - fl, 0, fl, h, 3));
    c.restore();
    // the pipe: round-shaded, the light kept high so the readout sits on the darker middle
    const g = c.createLinearGradient(0, inset, 0, h - inset);
    g.addColorStop(0, rgba(shadeColor(body, -0.4)));
    g.addColorStop(0.18, rgba(shadeColor(body, 0.35)));
    g.addColorStop(0.4, rgba(body));
    g.addColorStop(1, rgba(shadeColor(body, -0.6)));
    c.fillStyle = g; c.fillRect(2, inset, w - 4, h - inset * 2);
    c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(2, inset + (h - inset * 2) * 0.16, w - 4, 1.5);
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(4,10,16,0.9)'; c.strokeRect(2, inset, w - 4, h - inset * 2);
    // the flanges with their bolts
    for (const x of [0, w - fl]) {
      const fg = c.createLinearGradient(x, 0, x + fl, 0);
      fg.addColorStop(0, '#8fa9c0'); fg.addColorStop(0.5, '#5d7a96'); fg.addColorStop(1, '#2e4458');
      c.fillStyle = fg; c.fill(rounded(x, 0, fl, h, 3));
      c.lineWidth = 1.2; c.strokeStyle = 'rgba(4,10,16,0.9)'; c.stroke(rounded(x + 0.6, 0.6, fl - 1.2, h - 1.2, 2.5));
      bolt(c, x + fl / 2, 5.5, 1.9);
      bolt(c, x + fl / 2, h - 5.5, 1.9);
    }
    c.restore();
  },
};

export const PIPE_THEME: MenuTheme = {
  font: RUSSO_ONE,
  fontScale: 0.92,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: GREEN, secondary: STEEL, board: SLATE, trim: BRASS,
    label: '#ffffff', labelStroke: INK, muted: '#8fa6bb', accent: '#ffd23f',
    heading: '#7ff0ff', body: '#eaf4ff', icon: 0xffffff, shade: 0x060c12,
  },
  logo: {
    fill: ['#ffffff', '#a8f4ff', '#3cb8ff'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#9fe870',
    depth: '#1b3550',
    shadow: 'rgba(0,0,0,0.55)',
    size: 112,
    upper: true,
    lineHeight: 0.95,
    emblem: { draw: pipeEmblem, size: 210, overlap: 0.26 },
  },
  skin: pipePainter,
  frame: { border: PIPE_BORDER, notes: blueprint, vignette: 0.55, dim: 0.4 },
  overlays: { lose: '#ffc861', win: '#8dff8a' },
  cards: [...BAND_CARDS],
  hud: PIPE_HUD,
};
