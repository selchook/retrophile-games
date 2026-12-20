// Sea Battle's menu theme (src/core/menu-theme.ts): a warship's chart room. Saira Stencil One's
// letters are the stencils painted on a hull, white with a signal-red rim; the buttons are riveted
// steel plates (PLAY signal red, the rest navy grey) with a brushed face and a rivet at each corner;
// the switches sit in a dark steel channel; the how-to is a plotting chart (the game's own 10 x 10
// grid, a compass rose) in a brass frame; a twisted rope runs round the screen with a brass ship's
// wheel in each corner; and a porthole looking out on a warship under a red gun sight stands
// behind the logo. Every piece is painted once on a canvas under the Ayvago intro.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { SAIRA_STENCIL_ONE } from '@core/fonts/saira-stencil-one';
import { compass, paintShip } from './sea';

/** The fleet setup buttons (ROTATE, AUTO, READY: PlayScene), in the theme skin; widths per orientation (sea.ts btnW). */
export const SETUP_BTN_H = 88;
export const SETUP_BLUE = 0x2a6fd6;
export const SETUP_GREEN = 0x2fa84f;

const SIGNAL = 0xc8402e, STEEL = 0x34597e, NAVY = 0x0b2442, BRASS = 0xe2b04a;
const INK = '#06111f';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A domed rivet: a dark rim, a lit face. */
function rivet(c: CanvasRenderingContext2D, x: number, y: number, r: number, face = '#c9d3de'): void {
  c.fillStyle = 'rgba(0,0,0,0.55)';
  c.beginPath(); c.arc(x + r * 0.25, y + r * 0.35, r, 0, Math.PI * 2); c.fill();
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, face); g.addColorStop(1, 'rgba(40,50,62,1)');
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
}

/** Fine horizontal streaks of brushed steel. */
function brushed(c: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  let a = seed * 9301 + 49297;
  const rnd = (): number => { a = (a * 9301 + 49297) % 233280; return a / 233280; };
  for (let y = 1; y < h; y += 2) {
    c.fillStyle = rnd() < 0.5 ? `rgba(255,255,255,${0.02 + rnd() * 0.05})` : `rgba(0,0,0,${0.03 + rnd() * 0.06})`;
    c.fillRect(0, y, w, 1);
  }
}

/**
 * The steel plate: a bevelled face in the piece's colour, brushed, with a dark seam inside the edge
 * and a rivet at each corner (big buttons get a row of them along the long edges). Hover glows
 * brass, a press sinks it, the chosen switch segment wears a brass rim, a disabled piece is bare
 * grey steel. The track is a dark channel with a sonar line and rivets; the board a navy panel.
 */
const steelPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(h * 0.22, 12);
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, i, w - i * 2, h - i * 2, rad - i * 0.5);
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const outer = shape(0);
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = sunk ? 6 : 14; c.shadowOffsetY = sunk ? 0 : 4;
    c.fillStyle = rgba(sunk ? 0x050d18 : NAVY); c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    brushed(c, w, h, o.seed);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sunk ? 'rgba(0,0,0,0.55)' : 'rgba(143,200,255,0.08)'); g.addColorStop(1, sunk ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,0.3)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (sunk) {
      c.strokeStyle = 'rgba(93,255,160,0.16)'; c.lineWidth = 1.5;
      c.beginPath();
      for (let x = 0; x <= w; x += 3) c.lineTo(x, h / 2 + Math.sin(x / 7) * h * 0.12 * Math.sin((x / w) * Math.PI));
      c.stroke();
    }
    c.restore();
    c.lineWidth = 2; c.strokeStyle = sunk ? 'rgba(143,200,255,0.25)' : rgba(BRASS, 0.5); c.stroke(shape(1));
    if (h > 30) for (const x of [rad + 4, w - rad - 4]) rivet(c, x, h / 2, Math.min(3.4, h * 0.08));
    return;
  }
  const col = off ? 0x5b6470 : o.color;
  c.save();
  c.translate(0, down ? 3 : 0);
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.9) : 'rgba(0,0,0,0.65)';
  c.shadowBlur = down ? 4 : over ? 20 : 10;
  c.shadowOffsetY = down ? 1 : over ? 2 : 5;
  c.fillStyle = rgba(shadeColor(col, -0.45)); c.fill(outer);
  c.restore();
  const body = c.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0.05 : 0.3)));
  body.addColorStop(0.45, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.4)));
  c.fillStyle = body; c.fill(outer);
  c.save();
  c.clip(outer);
  brushed(c, w, h, o.seed + 3);
  if (!down && !off) {
    const gl = c.createLinearGradient(0, 0, 0, h * 0.45);
    gl.addColorStop(0, 'rgba(255,255,255,0.3)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fill(rounded(3, 2, w - 6, h * 0.42, rad - 2));
  }
  c.restore();
  c.lineWidth = 3; c.strokeStyle = 'rgba(4,10,20,0.9)'; c.stroke(shape(1.5));
  if (Math.min(w, h) > 40) {
    // the plate's seam: a dark groove with a lit lower lip
    const ins = round ? Math.min(w, h) * 0.13 : 6;
    c.lineWidth = 2; c.strokeStyle = 'rgba(0,0,0,0.4)'; c.stroke(shape(ins));
    c.lineWidth = 1; c.strokeStyle = off ? 'rgba(220,225,230,0.18)' : 'rgba(255,255,255,0.28)'; c.stroke(shape(ins + 1.5));
    if (!round) {
      const r = Math.min(3.6, h * 0.06), m = ins + 8;
      const spots: Array<[number, number]> = [[m, m], [w - m, m], [m, h - m], [w - m, h - m]];
      if (w > 200 && h > 60) for (let x = m + 34; x < w - m - 20; x += 34) spots.push([x, m - 1], [x, h - m + 1]);
      for (const [x, y] of spots) rivet(c, x, y, r, off ? '#9aa3ad' : '#d6dee8');
    }
  }
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.9); c.shadowBlur = over ? 12 : 6;
    c.lineWidth = 3.5; c.strokeStyle = rgba(P.trim); c.stroke(shape(1.5));
    c.restore();
  }
  c.restore();
};

/** The plotting chart behind the how-to and on the pause and result screens, in a brass frame. */
const chartPanel: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 14);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 22; c.shadowOffsetY = 6;
  c.fillStyle = 'rgba(8,24,44,0.95)'; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#12355f'); g.addColorStop(1, '#0a1f3a');
  c.globalAlpha = 0.96; c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalAlpha = 1;
  // the chart's grid, a heavier line every fifth square
  const step = 22;
  for (let x = 14, k = 0; x < w; x += step, k++) {
    c.fillStyle = k % 5 ? 'rgba(143,200,255,0.07)' : 'rgba(143,200,255,0.14)'; c.fillRect(x, 0, 1, h);
  }
  for (let y = 14, k = 0; y < h; y += step, k++) {
    c.fillStyle = k % 5 ? 'rgba(143,200,255,0.07)' : 'rgba(143,200,255,0.14)'; c.fillRect(0, y, w, 1);
  }
  const r = Math.min(h * 0.42, 90);
  compass(c, w - r - 18, h - r - 14, r, 'rgba(226,176,74,0.12)');
  const lamp = c.createRadialGradient(w / 2, 0, 10, w / 2, 0, Math.max(w, h));
  lamp.addColorStop(0, 'rgba(160,210,255,0.1)'); lamp.addColorStop(1, 'rgba(0,0,0,0.22)');
  c.fillStyle = lamp; c.fillRect(0, 0, w, h);
  c.restore();
  // the brass frame and its rivets
  c.lineWidth = 7; c.strokeStyle = rgba(shadeColor(BRASS, -0.35)); c.stroke(rounded(3.5, 3.5, w - 7, h - 7, 12));
  c.lineWidth = 3; c.strokeStyle = rgba(BRASS); c.stroke(rounded(3.5, 3.5, w - 7, h - 7, 12));
  c.lineWidth = 1; c.strokeStyle = 'rgba(255,240,200,0.5)'; c.stroke(rounded(9, 9, w - 18, h - 18, 8));
  for (const [x, y] of [[16, 16], [w - 16, 16], [16, h - 16], [w - 16, h - 16]]) rivet(c, x, y, 4.2, '#f0d08a');
};

/** A length of twisted rope: a tan core with the strands' slanting shadows and lights. */
function rope(c: CanvasRenderingContext2D, len: number, th: number): void {
  c.save();
  const body = rounded(0, 0, len, th, th / 2);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 5; c.shadowOffsetY = 2;
  c.fillStyle = '#b38b52'; c.fill(body);
  c.restore();
  c.clip(body);
  const g = c.createLinearGradient(0, 0, 0, th);
  g.addColorStop(0, '#e8cb94'); g.addColorStop(0.5, '#c49a5c'); g.addColorStop(1, '#6e4e24');
  c.fillStyle = g; c.fillRect(0, 0, len, th);
  const s = th * 0.9;
  for (let a = -th; a < len + th; a += s) {
    c.strokeStyle = 'rgba(70,44,14,0.75)'; c.lineWidth = th * 0.16;
    c.beginPath(); c.moveTo(a, 0); c.lineTo(a + th * 0.75, th); c.stroke();
    c.strokeStyle = 'rgba(255,240,205,0.45)'; c.lineWidth = th * 0.1;
    c.beginPath(); c.moveTo(a + s * 0.38, 0); c.lineTo(a + s * 0.38 + th * 0.75, th); c.stroke();
  }
  c.restore();
}

/** A brass ship's wheel: rim, eight spokes with handles, a hub. */
function helm(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.save();
  c.translate(x, y);
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = r * 0.25; c.shadowOffsetY = r * 0.06;
  const brass = c.createLinearGradient(-r, -r, r, r);
  brass.addColorStop(0, '#fff0b8'); brass.addColorStop(0.5, rgba(BRASS)); brass.addColorStop(1, '#8a6420');
  c.strokeStyle = brass; c.fillStyle = brass;
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    c.lineWidth = r * 0.1;
    c.beginPath(); c.moveTo(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2); c.lineTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82); c.stroke();
    c.beginPath(); c.arc(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88, r * 0.11, 0, Math.PI * 2); c.fill();
  }
  c.lineWidth = r * 0.14;
  c.beginPath(); c.arc(0, 0, r * 0.62, 0, Math.PI * 2); c.stroke();
  c.shadowColor = 'transparent';
  c.lineWidth = r * 0.04; c.strokeStyle = 'rgba(60,40,10,0.7)';
  c.beginPath(); c.arc(0, 0, r * 0.62, 0, Math.PI * 2); c.stroke();
  c.beginPath(); c.arc(0, 0, r * 0.22, 0, Math.PI * 2); c.fill();
  c.fillStyle = rgba(NAVY);
  c.beginPath(); c.arc(0, 0, r * 0.09, 0, Math.PI * 2); c.fill();
  c.restore();
}

/** The emblem: a brass porthole looking out on a warship, a red gun sight on her bridge. */
export function seaEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100, cx = size / 2, cy = size / 2, R = 40 * u;
  c.save();
  const halo = c.createRadialGradient(cx, cy, 4 * u, cx, cy, 50 * u);
  halo.addColorStop(0, 'rgba(120,190,255,0.35)'); halo.addColorStop(1, 'rgba(120,190,255,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  // the bezel
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8 * u; c.shadowOffsetY = 3 * u;
  const brass = c.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  brass.addColorStop(0, '#fff0b8'); brass.addColorStop(0.45, rgba(BRASS)); brass.addColorStop(1, '#7a5418');
  c.fillStyle = brass;
  c.beginPath(); c.arc(cx, cy, R + 7 * u, 0, Math.PI * 2); c.fill();
  c.restore();
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4 + Math.PI / 8;
    rivet(c, cx + Math.cos(a) * (R + 3.4 * u), cy + Math.sin(a) * (R + 3.4 * u), 1.9 * u, '#f6dc9a');
  }
  // the sea through the glass
  c.save();
  c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.clip();
  const sea = c.createLinearGradient(0, cy - R, 0, cy + R);
  sea.addColorStop(0, '#1b66b0'); sea.addColorStop(1, '#0a2f5c');
  c.fillStyle = sea; c.fillRect(cx - R, cy - R, R * 2, R * 2);
  const cell = 10 * u;
  c.strokeStyle = 'rgba(143,200,255,0.3)'; c.lineWidth = 0.8 * u;
  c.beginPath();
  for (let k = -5; k <= 5; k++) {
    c.moveTo(cx + k * cell, cy - R); c.lineTo(cx + k * cell, cy + R);
    c.moveTo(cx - R, cy + k * cell); c.lineTo(cx + R, cy + k * cell);
  }
  c.stroke();
  // a miss and a hit peg, the warship
  c.fillStyle = '#e8f4ff'; c.beginPath(); c.arc(cx - 2.5 * cell, cy - 2.5 * cell, 2.6 * u, 0, Math.PI * 2); c.fill();
  c.save(); c.translate(cx - 2 * cell, cy - 0.5 * cell); paintShip(c, 4, cell * 4, cell); c.restore();
  c.fillStyle = '#ec3013'; c.strokeStyle = '#5a0a00'; c.lineWidth = 1 * u;
  c.beginPath(); c.arc(cx + 1.5 * cell, cy + 2.5 * cell, 3.4 * u, 0, Math.PI * 2); c.fill(); c.stroke();
  const gl = c.createLinearGradient(cx - R, cy - R, cx, cy);
  gl.addColorStop(0, 'rgba(255,255,255,0.35)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = gl; c.beginPath(); c.ellipse(cx - R * 0.3, cy - R * 0.45, R * 0.55, R * 0.25, -0.6, 0, Math.PI * 2); c.fill();
  c.restore();
  // the gun sight
  c.strokeStyle = '#ff4a2a'; c.lineWidth = 2.4 * u;
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 3 * u;
  c.beginPath(); c.arc(cx, cy, 11 * u, 0, Math.PI * 2); c.stroke();
  c.beginPath();
  c.moveTo(cx, cy - 20 * u); c.lineTo(cx, cy - 6 * u); c.moveTo(cx, cy + 6 * u); c.lineTo(cx, cy + 20 * u);
  c.moveTo(cx - 20 * u, cy); c.lineTo(cx - 6 * u, cy); c.moveTo(cx + 6 * u, cy); c.lineTo(cx + 20 * u, cy);
  c.stroke();
  c.fillStyle = '#ff4a2a'; c.beginPath(); c.arc(cx, cy, 1.6 * u, 0, Math.PI * 2); c.fill();
  c.restore();
}

/** Round the screen: a twisted rope; a brass ship's wheel in each corner. */
const ROPE_BORDER: BorderStyle = {
  thick: 14,
  inset: 10,
  edge(c, len, thick) {
    rope(c, len, thick);
  },
  corner: {
    size: 58,
    inset: 0,
    draw(c, size) {
      helm(c, size / 2, size / 2, size / 2 - 2);
    },
  },
};

/**
 * The HUD chips: small navy steel plates like the buttons, brushed, with a dark seam, a thin brass
 * rim and a rivet in each corner (the corners sit in the chip's end caps, the brushed run between
 * them stretches cleanly). The square one is the pause button.
 */
const HUD_SKIN: HudSkin = {
  pad: 10,
  // the house face for the readouts: the stencil's 0 reads as two brackets
  text: '#ffffff',
  caption: '#e2b04a',
  chip(c, w, h, pad) {
    c.translate(pad, pad);
    const rad = Math.min(h * 0.24, 12);
    const outer = rounded(0, 0, w, h, rad);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = INK; c.fill(outer);
    c.restore();
    const body = c.createLinearGradient(0, 0, 0, h);
    body.addColorStop(0, rgba(shadeColor(STEEL, -0.05)));
    body.addColorStop(0.5, rgba(shadeColor(STEEL, -0.4)));
    body.addColorStop(1, rgba(NAVY));
    c.fillStyle = body; c.fill(outer);
    c.save(); c.clip(outer);
    brushed(c, w, h, 5);
    const gl = c.createLinearGradient(0, 0, 0, h * 0.45);
    gl.addColorStop(0, 'rgba(255,255,255,0.18)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.45);
    c.restore();
    c.lineWidth = 2.5; c.strokeStyle = 'rgba(4,10,20,0.95)'; c.stroke(rounded(1.25, 1.25, w - 2.5, h - 2.5, rad - 1));
    c.lineWidth = 1.5; c.strokeStyle = rgba(BRASS, 0.75); c.stroke(rounded(3.5, 3.5, w - 7, h - 7, rad - 3));
    const r = Math.min(2.6, h * 0.05), m = Math.max(8, rad * 0.75);
    for (const [x, y] of [[m, m], [w - m, m], [m, h - m], [w - m, h - m]]) rivet(c, x, y, r, '#d6dee8');
  },
};

export const SEA_THEME: MenuTheme = {
  font: SAIRA_STENCIL_ONE,
  fontScale: 1,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: SIGNAL, secondary: STEEL, board: NAVY, trim: BRASS,
    label: '#ffffff', labelStroke: INK, muted: '#8fa8c4', accent: '#ffd23f',
    heading: '#e2b04a', body: '#e4eef8', icon: 0xffffff, shade: 0x050d18,
  },
  logo: {
    fill: ['#ffffff', '#e2ebf4', '#9fb3c8'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#d8402c',
    depth: '#0b2442',
    shadow: 'rgba(0,0,0,0.6)',
    size: 132,
    upper: true,
    lineHeight: 0.95,
    emblem: { draw: seaEmblem, size: 200, overlap: 0.2 },
  },
  skin: steelPainter,
  frame: { border: ROPE_BORDER, notes: chartPanel, vignette: 0.5, dim: 0.3 },
  overlays: { lose: '#ff6a4a', win: '#ffd23f', titles: ['youWin', 'youLose'] },
  pieces: [...[170, 210].flatMap((w) => [{ kind: 'button' as const, w, h: SETUP_BTN_H, color: SETUP_BLUE }, { kind: 'button' as const, w, h: SETUP_BTN_H, color: SETUP_GREEN }])],
  hud: HUD_SKIN,
};
