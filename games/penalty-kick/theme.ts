// Penalty Kick's menu theme (src/core/menu-theme.ts): Russo One, a cup night under the floodlights.
// The buttons are the stadium's LED ad boards (a dark housing, a glossy face in the board's colour
// with a fine LED grid and a floodlight gloss; PLAY on the red board, the rest blue), the switches
// sit in the boards' dark rail, a strip of goal net runs round the screen with a corner flag in each
// corner, the how-to is written on the stadium's big screen (a navy LED panel framed in white like
// the goal, a strip of striped grass along its foot) and a ball bulging the net of a little goal
// stands behind the green logo. Every piece is painted once on a canvas under the Ayvago intro;
// nothing here runs in play.
import { shadeColor, type HudSkin, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';
import { RUSSO_ONE } from '@core/fonts/russo-one';

const RED = 0xec3013, BLUE = 0x2d6cdf, NAVY = 0x0f1a2e, GRASS = 0x2f9a3e, GOLD = 0xffd23f;
const INK = '#08101f';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A fine LED dot grid inside the current clip. */
function leds(c: CanvasRenderingContext2D, w: number, h: number, step: number, a: number): void {
  c.fillStyle = `rgba(0,0,0,${a})`;
  for (let y = step / 2; y < h; y += step) for (let x = step / 2; x < w; x += step) c.fillRect(x - 0.5, y - 0.5, step * 0.32, step * 0.32);
}

/** Mown stripes of grass across a w x h box at (x, y) inside the current clip. */
function grass(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#2a8a3a'); g.addColorStop(1, '#3fb24f');
  c.fillStyle = g; c.fillRect(x, y, w, h);
  c.fillStyle = 'rgba(255,255,255,0.07)';
  for (let sx = x; sx < x + w; sx += 56) c.fillRect(sx, y, 28, h);
}

/**
 * The ad-board skin: a dark housing round a glossy face in the piece's colour with an LED grid and
 * a floodlight gloss. Hover glows gold, a press sinks it, the chosen switch segment has a gold rim,
 * a disabled board is switched off (dark slate). The track is the boards' dark rail; the board is a
 * navy LED panel.
 */
const boardPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(h * 0.22, 14);
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i * 0.6));
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const outer = shape(0);
  const bw = Math.max(4, Math.min(7, Math.min(w, h) * 0.09));
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = sunk ? 6 : 16; c.shadowOffsetY = sunk ? 0 : 6;
    c.fillStyle = '#0b0e1a'; c.fill(outer);
    c.restore();
    const inner = shape(bw);
    c.fillStyle = rgba(sunk ? 0x05070f : NAVY); c.fill(inner);
    c.save(); c.clip(inner);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sunk ? 'rgba(0,0,0,0.5)' : 'rgba(45,108,223,0.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    leds(c, w, h, 6, 0.35);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = sunk ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.5)'; c.stroke(shape(1));
    return;
  }
  const col = off ? 0x2a3044 : o.color;
  c.save();
  c.translate(0, down ? 3 : 0);
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.95) : off ? 'rgba(0,0,0,0.4)' : rgba(shadeColor(col, 0.2), 0.6);
  c.shadowBlur = down ? 5 : over ? 22 : 13;
  c.shadowOffsetY = down ? 1 : 5;
  c.fillStyle = '#0b0e1a'; c.fill(outer);
  c.restore();
  // the housing: dark metal with a light top edge
  const hg = c.createLinearGradient(0, 0, 0, h);
  hg.addColorStop(0, '#2a3248'); hg.addColorStop(0.5, '#141a2b'); hg.addColorStop(1, '#0a0d18');
  c.fillStyle = hg; c.fill(outer);
  // the lit face
  const face = shape(bw);
  const body = c.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0.05 : 0.32)));
  body.addColorStop(0.5, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.45)));
  c.fillStyle = body; c.fill(face);
  c.save(); c.clip(face);
  if (kind !== 'round') leds(c, w, h, 5, off ? 0.25 : 0.16);
  if (!down && !off) {
    // the floodlights' gloss across the top half
    const gl = c.createLinearGradient(0, 0, 0, h * 0.52);
    gl.addColorStop(0, 'rgba(255,255,255,0.4)'); gl.addColorStop(1, 'rgba(255,255,255,0.02)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.48);
  } else {
    const top = c.createLinearGradient(0, 0, 0, 16);
    top.addColorStop(0, 'rgba(0,0,0,0.45)'); top.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = top; c.fillRect(0, 0, w, 16);
  }
  c.restore();
  c.lineWidth = 1.6; c.strokeStyle = off ? 'rgba(255,255,255,0.15)' : 'rgba(255,255,255,0.55)'; c.stroke(face);
  c.lineWidth = 2; c.strokeStyle = INK; c.stroke(outer);
  // a ball at each end of the wide boards
  if (!off && kind === 'button' && w >= 260) {
    const r = Math.min(10, h * 0.11);
    for (const x of [bw + r + 9, w - bw - r - 9]) ball(c, x, h / 2, r);
  }
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.95); c.shadowBlur = over ? 14 : 8;
    c.lineWidth = over ? 4 : 3.5; c.strokeStyle = rgba(P.trim); c.stroke(shape(1.5));
    c.restore();
  }
  c.restore();
};

/** A football: white with black patches and a highlight. */
function ball(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = r * 0.5; c.shadowOffsetY = r * 0.2;
  c.fillStyle = '#f7f7f2'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.restore();
  c.save();
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.clip();
  const pent = (px: number, py: number, s: number, rot: number) => {
    c.beginPath();
    for (let i = 0; i < 5; i++) { const a = rot + (i / 5) * Math.PI * 2; c.lineTo(px + Math.cos(a) * s, py + Math.sin(a) * s); }
    c.closePath(); c.fill();
  };
  c.fillStyle = '#1c1c22';
  pent(x, y, r * 0.32, -Math.PI / 2);
  c.strokeStyle = '#1c1c22'; c.lineWidth = Math.max(1, r * 0.06);
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * Math.PI * 2 + Math.PI / 5;
    c.beginPath(); c.moveTo(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3); c.lineTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7); c.stroke();
    pent(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92, r * 0.24, a + Math.PI);
  }
  c.fillStyle = 'rgba(255,255,255,0.4)'; c.beginPath(); c.arc(x - r * 0.32, y - r * 0.35, r * 0.26, 0, Math.PI * 2); c.fill();
  c.restore();
  c.strokeStyle = 'rgba(20,20,30,0.8)'; c.lineWidth = Math.max(1, r * 0.07);
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
}

/** The stadium's big screen: a navy LED panel framed in white like the goal, grass along its foot. */
const screenCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 16);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 20; c.shadowOffsetY = 8;
  c.fillStyle = '#0b1324'; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#16264a'); g.addColorStop(0.7, '#0c1630'); g.addColorStop(1, '#0a1226');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  leds(c, w, h, 6, 0.28);
  // a floodlight's glow in the top corners
  for (const x of [0, w]) {
    const r = c.createRadialGradient(x, 0, 0, x, 0, Math.min(260, w * 0.45));
    r.addColorStop(0, 'rgba(255,250,215,0.16)'); r.addColorStop(1, 'rgba(255,250,215,0)');
    c.fillStyle = r; c.fillRect(0, 0, w, h);
  }
  // grass along the foot with the goal line
  grass(c, 0, h - 16, w, 16);
  c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(0, h - 16, w, 2.5);
  c.restore();
  // the goal frame: white posts and bar with a soft shade
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 4; c.shadowOffsetX = 2; c.shadowOffsetY = 2;
  c.lineWidth = 6; c.strokeStyle = '#e6e9f0'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(3, h - 16); c.lineTo(3, 3); c.lineTo(w - 3, 3); c.lineTo(w - 3, h - 16); c.stroke();
  c.restore();
  c.lineWidth = 2; c.strokeStyle = '#ffffff';
  c.beginPath(); c.moveTo(2, h - 16); c.lineTo(2, 2); c.lineTo(w - 2, 2); c.lineTo(w - 2, h - 16); c.stroke();
};

/** Round the screen: a strip of goal net between two white cords; a corner flag in each corner. */
const NET_BORDER: BorderStyle = {
  thick: 16,
  inset: 6,
  edge(c, len, thick) {
    c.fillStyle = 'rgba(8,16,31,0.55)'; c.fillRect(0, 2, len, thick - 4);
    c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 1.2;
    const step = 10;
    for (let x = -thick; x < len + thick; x += step) {
      c.beginPath(); c.moveTo(x, 2); c.lineTo(x + thick - 4, thick - 2); c.stroke();
      c.beginPath(); c.moveTo(x + thick - 4, 2); c.lineTo(x, thick - 2); c.stroke();
    }
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 3; c.shadowOffsetY = 1;
    c.fillStyle = '#eef1f6'; c.fillRect(0, 1, len, 2.5); c.fillRect(0, thick - 3.5, len, 2.5);
    c.restore();
  },
  corner: {
    size: 54,
    inset: 2,
    draw(c, s) {
      // a corner flag: a white-and-red pole with a flag streaming inwards, a quarter circle of chalk
      c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2.5;
      c.beginPath(); c.arc(4, 4, s * 0.62, 0, Math.PI / 2); c.stroke();
      c.save();
      c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 3; c.shadowOffsetX = 1; c.shadowOffsetY = 2;
      c.fillStyle = '#f3f2f2'; c.fillRect(10, 8, 4, s - 16);
      c.fillStyle = rgba(RED);
      for (let y = 8; y < s - 8; y += 10) c.fillRect(10, y, 4, 5);
      c.beginPath(); c.moveTo(14, 9); c.quadraticCurveTo(s * 0.55, 6, s * 0.72, 16); c.quadraticCurveTo(s * 0.5, 22, 14, 27); c.closePath();
      c.fillStyle = rgba(GOLD); c.fill();
      c.restore();
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(12, 7, 3, 0, Math.PI * 2); c.fill();
    },
  },
};

/** The emblem: a little goal under the floodlights, the ball bulging the net in the top corner. */
export function goalEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 0, 6 * u, 0, 0, 50 * u);
  halo.addColorStop(0, 'rgba(255,250,215,0.5)'); halo.addColorStop(1, 'rgba(255,250,215,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  // grass
  c.save();
  c.beginPath(); c.ellipse(0, 30 * u, 48 * u, 12 * u, 0, 0, Math.PI * 2); c.clip();
  grass(c, -48 * u, 18 * u, 96 * u, 24 * u);
  c.restore();
  c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 1.6 * u;
  c.beginPath(); c.moveTo(-44 * u, 27 * u); c.lineTo(44 * u, 27 * u); c.stroke();
  // the net, bulging round the ball's spot
  const gl = -38 * u, gr = 38 * u, gt = -22 * u, gb = 27 * u, bx = 22 * u, by = -8 * u;
  c.fillStyle = 'rgba(11,19,36,0.55)'; c.fillRect(gl, gt, gr - gl, gb - gt);
  const bulge = (x: number, y: number): [number, number] => {
    const k = Math.exp(-((x - bx) ** 2 + (y - by) ** 2) / (2 * (14 * u) ** 2));
    return [x + (x - bx) * k * 0.35, y + (y - by) * k * 0.35];
  };
  c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 0.9 * u;
  for (let x = gl; x <= gr + 0.1; x += 5 * u) {
    c.beginPath();
    for (let y = gt; y <= gb + 0.1; y += 2 * u) { const [px, py] = bulge(x, y); if (y === gt) c.moveTo(px, py); else c.lineTo(px, py); }
    c.stroke();
  }
  for (let y = gt; y <= gb + 0.1; y += 5 * u) {
    c.beginPath();
    for (let x = gl; x <= gr + 0.1; x += 2 * u) { const [px, py] = bulge(x, y); if (x === gl) c.moveTo(px, py); else c.lineTo(px, py); }
    c.stroke();
  }
  // posts and bar
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 3 * u; c.shadowOffsetX = 1.5 * u; c.shadowOffsetY = 1.5 * u;
  c.strokeStyle = '#eef1f6'; c.lineWidth = 4.2 * u; c.lineJoin = 'round'; c.lineCap = 'round';
  c.beginPath(); c.moveTo(gl, gb); c.lineTo(gl, gt); c.lineTo(gr, gt); c.lineTo(gr, gb); c.stroke();
  c.restore();
  // the ball's flight: a curling white streak from the spot
  c.lineCap = 'round';
  for (const [w, a] of [[7, 0.18], [4, 0.35], [2, 0.7]] as const) {
    c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = w * u;
    c.beginPath(); c.moveTo(-14 * u, 44 * u); c.quadraticCurveTo(-18 * u, 6 * u, bx - 6 * u, by + 4 * u); c.stroke();
  }
  // flashes in the crowd and the ball in the net
  c.fillStyle = '#ffffff';
  for (const [x, y] of [[-30, -38], [-8, -44], [28, -40], [40, -30]]) { c.beginPath(); c.arc(x * u, y * u, 1.6 * u, 0, Math.PI * 2); c.fill(); }
  ball(c, bx, by, 8.5 * u);
  c.restore();
}

/**
 * The HUD chips (MenuTheme.hud): a pitch-side LED ad board, switched to the scoreboard: a dark
 * housing round a navy face with fine LED rows, a floodlight gloss at the top and a strip of the
 * pitch's grass along the foot; a white screw holds each end of the housing. Screws only in the
 * end caps; the LED rows run along the chip, so the core's 3-slice can stretch the middle.
 */
const PENALTY_HUD: HudSkin = {
  pad: 10,
  font: RUSSO_ONE,
  text: '#ffffff',
  caption: '#ffd23f',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(10, h * 0.22), f = 3;
    const outer = rounded(0, 0, w, h, rad);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = '#05080f'; c.fill(outer);
    c.restore();
    const hg = c.createLinearGradient(0, 0, 0, h);
    hg.addColorStop(0, '#3a4660'); hg.addColorStop(1, '#121a2a');
    c.fillStyle = hg; c.fill(outer);
    const face = rounded(f, f, w - f * 2, h - f * 2, rad - f);
    const fg = c.createLinearGradient(0, f, 0, h - f);
    fg.addColorStop(0, rgba(shadeColor(NAVY, 0.12))); fg.addColorStop(1, rgba(shadeColor(NAVY, -0.3)));
    c.fillStyle = fg; c.fill(face);
    c.save(); c.clip(face);
    // LED rows along the board, a floodlight gloss, the grass along the foot
    c.fillStyle = 'rgba(80,140,255,0.07)';
    for (let y = f + 2; y < h - f - 4; y += 3) c.fillRect(0, y, w, 1);
    const gl = c.createLinearGradient(0, f, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.2)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, f, w, h * 0.5 - f);
    c.fillStyle = rgba(GRASS); c.fillRect(0, h - f - 3, w, 3);
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(0, h - f - 3, w, 1);
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.stroke(face);
    c.lineWidth = 1; c.strokeStyle = 'rgba(255,255,255,0.22)'; c.stroke(rounded(0.5, 0.5, w - 1, h - 1, rad));
    // a screw at each end of the housing
    for (const x of [f + 4, w - f - 4]) {
      const sg = c.createRadialGradient(x - 0.8, h * 0.3 - 0.8, 0.2, x, h * 0.3, 2.4);
      sg.addColorStop(0, '#ffffff'); sg.addColorStop(1, '#8a98b0');
      c.fillStyle = sg; c.beginPath(); c.arc(x, h * 0.3, 2.2, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  },
};

export const PENALTY_THEME: MenuTheme = {
  font: RUSSO_ONE,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: RED, secondary: BLUE, board: NAVY, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#9fb0d0', accent: '#ffd23f',
    heading: '#7dff8a', body: '#eef3ff', icon: 0xffffff, shade: 0x060a16,
  },
  logo: {
    fill: ['#ffffff', '#d8ffd0', '#5fdc6a'],
    outline: INK,
    outlineWidth: 0.13,
    rim: '#ffffff',
    depth: rgba(shadeColor(GRASS, -0.55)),
    shadow: 'rgba(0,0,0,0.6)',
    size: 124,
    upper: true,
    lineHeight: 0.92,
    emblem: { draw: goalEmblem, size: 220, overlap: 0.3 },
  },
  skin: boardPainter,
  frame: { border: NET_BORDER, notes: screenCard, vignette: 0.5, dim: 0.25 },
  overlays: { lose: '#ff6b5a', win: '#ffd23f', titles: ['out', 'champion', 'youWin', 'youLose'] },
  hud: PENALTY_HUD,
};
