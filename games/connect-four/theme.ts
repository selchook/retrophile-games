// Four in a Row's menu theme (src/core/menu-theme.ts): Baloo 2, the classic toy in a blue toy-box
// room. Buttons are moulded plastic in the game's colours (PLAY the red chip's red, the rest the
// frame's blue) standing on a darker plastic lip, with a yellow rim for hover and the chosen
// switch segment; the switch sits in a slot of the blue frame, a blue rail with holes runs round
// the screen with a chip in each corner, the how-to is on a navy card under a row of holes with a
// few chips in them, and a little board with a red four on its diagonal stands behind the logo.
// Every piece is painted once on a canvas (the core caches it under the Ayvago intro); nothing here
// runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { BALOO_2 } from '@core/fonts/baloo-2';

const RED = 0xe8352a, YELLOW = 0xffd23f, BLUE = 0x2456d6, DEEP = 0x0b1f66, NAVY = 0x101a3a;
const INK = '#0b1f66';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A chip seen from above: a glossy disc in its colour with a raised ring, as the game's chips. */
export function chip(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: number): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = r * 0.35; c.shadowOffsetY = r * 0.14;
  c.fillStyle = rgba(shadeColor(col, -0.3));
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.restore();
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, rgba(shadeColor(col, 0.35))); g.addColorStop(0.7, rgba(col)); g.addColorStop(1, rgba(shadeColor(col, -0.2)));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 0.94, 0, Math.PI * 2); c.fill();
  // the raised ring and its notches, as on the red chip
  c.lineWidth = r * 0.13; c.strokeStyle = rgba(shadeColor(col, -0.28), 0.9);
  c.beginPath(); c.arc(x, y, r * 0.62, 0, Math.PI * 2); c.stroke();
  c.lineWidth = r * 0.06; c.strokeStyle = 'rgba(255,255,255,0.45)';
  c.beginPath(); c.arc(x, y, r * 0.66, Math.PI * 1.1, Math.PI * 1.8); c.stroke();
  if (col === RED) {
    c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = r * 0.16; c.lineCap = 'butt';
    for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(x, y, r * 0.81, k * Math.PI / 3, k * Math.PI / 3 + 0.4); c.stroke(); }
  }
}

/** A hole in the blue plastic: dark inside, a dark lip below and a light one above. */
function hole(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.fillStyle = '#0a1230';
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.lineWidth = Math.max(1.5, r * 0.18); c.strokeStyle = rgba(DEEP);
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
  c.lineWidth = Math.max(1, r * 0.1); c.strokeStyle = 'rgba(150,185,255,0.55)';
  c.beginPath(); c.arc(x, y, r * 1.18, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
}

/** Blue plastic filling a path, lighter at the top with a gloss line. */
function plastic(c: CanvasRenderingContext2D, p: Path2D, w: number, h: number, col = BLUE): void {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, rgba(shadeColor(col, 0.14))); g.addColorStop(0.55, rgba(col)); g.addColorStop(1, rgba(shadeColor(col, -0.22)));
  c.fillStyle = g; c.fill(p);
}

/**
 * Moulded plastic: the face in the piece's colour standing on a darker lip (pressed, it sinks onto
 * it), lighter at the top with a gloss band and a thin moulded edge. Hover and the chosen switch
 * segment wear a yellow rim with a glow; a disabled piece is a dull slate. The switch's track is a
 * slot in the blue frame with a row of holes; the board is a blue panel with a hole in each corner.
 */
const plasticPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    const outer = rounded(0, 0, w, h, sunk ? h / 2 : 22);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 10; c.shadowOffsetY = 4;
    c.fillStyle = rgba(BLUE); c.fill(outer);
    c.restore();
    plastic(c, outer, w, h);
    if (sunk) {
      const slot = rounded(6, 6, w - 12, h - 12, (h - 12) / 2);
      c.fillStyle = '#0a1230'; c.fill(slot);
      c.save(); c.clip(slot);
      const g = c.createLinearGradient(0, 6, 0, h);
      g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.4, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.restore();
      c.lineWidth = 2; c.strokeStyle = 'rgba(150,185,255,0.4)'; c.stroke(rounded(5, 5, w - 10, h - 10, (h - 10) / 2));
    } else {
      c.fillStyle = 'rgba(255,255,255,0.16)'; c.fill(rounded(10, 5, w - 20, 6, 3));
      for (const [x, y] of [[22, 22], [w - 22, 22], [22, h - 22], [w - 22, h - 22]]) hole(c, x, y, 7);
      c.lineWidth = 4; c.strokeStyle = rgba(DEEP); c.stroke(rounded(2, 2, w - 4, h - 4, 20));
    }
    return;
  }
  const col = off ? 0x5a6488 : o.color;
  const lip = 6, fh = h - lip;
  const rad = round ? Math.min(w, fh) / 2 : Math.min(fh / 2, 20);
  const face = (y: number, i = 0): Path2D => {
    if (!round) return rounded(i, y + i, w - i * 2, fh - i * 2, rad - i);
    const p = new Path2D(); p.arc(w / 2, y + fh / 2, Math.min(w, fh) / 2 - i, 0, Math.PI * 2); return p;
  };
  const top = down ? lip - 1 : 0;
  // the lip under the face, and the glow round it
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.9) : 'rgba(0,0,0,0.5)';
  c.shadowBlur = over ? 20 : 8; c.shadowOffsetY = over ? 0 : 3;
  c.fillStyle = rgba(shadeColor(col, -0.45)); c.fill(face(lip));
  c.restore();
  const body = c.createLinearGradient(0, top, 0, top + fh);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0.06 : 0.3)));
  body.addColorStop(0.5, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.18)));
  c.fillStyle = body; c.fill(face(top));
  if (!off) {
    c.save(); c.clip(face(top));
    const gl = c.createLinearGradient(0, top, 0, top + fh * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.45)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl;
    if (round) { c.beginPath(); c.ellipse(w / 2, top + fh * 0.3, w * 0.34, fh * 0.2, 0, 0, Math.PI * 2); c.fill(); }
    else c.fill(rounded(6, top + 3, w - 12, fh * 0.42, rad - 4));
    c.restore();
  }
  // the moulded edge, and the chip's ring on a round knob
  c.lineWidth = 2.5; c.strokeStyle = rgba(shadeColor(col, -0.4), 0.9); c.stroke(face(top, 1.25));
  if (round) {
    c.lineWidth = Math.max(2, fh * 0.06); c.strokeStyle = rgba(shadeColor(col, -0.3), 0.8);
    c.beginPath(); c.arc(w / 2, top + fh / 2, Math.min(w, fh) * 0.3, 0, Math.PI * 2); c.stroke();
  }
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.9); c.shadowBlur = over ? 12 : 6;
    c.lineWidth = 4; c.strokeStyle = rgba(P.trim); c.stroke(face(top, 2));
    c.restore();
  }
};

/** The navy card behind the how-to and on the pause and result screens, a row of holes along its top. */
const holeCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 26);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 20; c.shadowOffsetY = 6;
  c.fillStyle = 'rgba(10,18,48,0.94)'; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(36,86,214,0.32)'); g.addColorStop(1, 'rgba(10,18,48,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  // the blue rail along the top with its holes, a few chips sitting in them
  plastic(c, rounded(0, 0, w, 24, 0), w, 24);
  c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(14, 3, w - 28, 2);
  const n = Math.max(3, Math.floor((w - 40) / 40)), step = (w - 40) / (n - 1);
  for (let k = 0; k < n; k++) {
    const x = 20 + k * step;
    hole(c, x, 13, 7);
    if (k % 5 === 1) chip(c, x, 13, 7, RED);
    else if (k % 5 === 3) chip(c, x, 13, 7, YELLOW);
  }
  c.restore();
  c.lineWidth = 4; c.strokeStyle = rgba(BLUE); c.stroke(rounded(2, 2, w - 4, h - 4, 24));
  c.lineWidth = 2; c.strokeStyle = rgba(DEEP); c.stroke(rounded(5, 5, w - 10, h - 10, 21));
};

/** The emblem: a corner of the blue board, a red four on its diagonal, a yellow chip dropping in. */
export function c4Emblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 0, 4 * u, 0, 0, 50 * u);
  halo.addColorStop(0, 'rgba(255,210,63,0.3)'); halo.addColorStop(1, 'rgba(255,210,63,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  const s = 17 * u, cols = 4, rows = 4, x0 = -cols * s / 2, y0 = -rows * s / 2 + 6 * u, r = 6.6 * u;
  // the frame
  const fr = rounded(x0 - 4 * u, y0 - 4 * u, cols * s + 8 * u, rows * s + 8 * u, 7 * u);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 8 * u; c.shadowOffsetY = 3 * u;
  c.fillStyle = rgba(BLUE); c.fill(fr);
  c.restore();
  const g = c.createLinearGradient(0, y0, 0, y0 + rows * s);
  g.addColorStop(0, '#3b6cf0'); g.addColorStop(1, '#1b45b8');
  c.fillStyle = g; c.fill(fr);
  c.lineWidth = 2.4 * u; c.strokeStyle = rgba(DEEP); c.stroke(fr);
  // the holes: a red four on the rising diagonal, yellow chips round it
  const red = new Set(['0,3', '1,2', '2,1', '3,0']);
  const yellow = new Set(['1,3', '2,3', '2,2', '3,3', '3,1']);
  for (let cc = 0; cc < cols; cc++) for (let rr = 0; rr < rows; rr++) {
    const x = x0 + cc * s + s / 2, y = y0 + rr * s + s / 2, k = `${cc},${rr}`;
    hole(c, x, y, r);
    if (red.has(k)) chip(c, x, y, r, RED);
    else if (yellow.has(k)) chip(c, x, y, r, YELLOW);
  }
  // the winning line's glow
  c.save();
  c.lineCap = 'round'; c.shadowColor = 'rgba(255,240,180,0.95)'; c.shadowBlur = 8 * u;
  c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 2.2 * u;
  c.beginPath(); c.moveTo(x0 + s / 2, y0 + 3.5 * s); c.lineTo(x0 + 3.5 * s, y0 + s / 2); c.stroke();
  c.restore();
  // a yellow chip dropping into the first column, a fading trail behind it
  const dx = x0 + s / 2, dy = y0 - 13 * u;
  for (const [k, a] of [[2, 0.18], [1, 0.38]] as const) {
    c.globalAlpha = a; chip(c, dx, dy - k * 6 * u, r * 1.05, YELLOW);
  }
  c.globalAlpha = 1;
  chip(c, dx, dy, r * 1.05, YELLOW);
  c.restore();
}

/** Round the screen: the blue frame's rail with its holes, a chip in each corner. */
const RAIL_BORDER: BorderStyle = {
  thick: 20,
  inset: 8,
  edge(c, len, thick) {
    const p = rounded(0, 2, len, thick - 4, (thick - 4) / 2);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 4;
    plastic(c, p, len, thick);
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = rgba(DEEP); c.stroke(p);
    for (let x = 30; x <= len - 20; x += 40) hole(c, x, thick / 2, 4.5);
  },
  corner: {
    size: 46,
    inset: 4,
    draw(c, size) {
      chip(c, size / 2, size / 2, size / 2 - 4, RED);
    },
  },
};

/**
 * The HUD chips: a strip of the blue frame's moulded plastic on its darker lip, lighter at the top
 * with the gloss line, a navy window sunk in it for the readout and a hole of the frame in each end
 * cap. The pause button is a square of the same plastic with its window and a hole in each corner.
 */
export const HUD_SKIN: HudSkin = {
  pad: 10,
  font: BALOO_2,
  weight: '800',
  text: '#ffffff',
  caption: '#ffd23f',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const square = w <= h + 1;
    const lip = 4, fh = h - lip;
    const rad = square ? 16 : Math.min(fh / 2, 16);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 7; c.shadowOffsetY = 3;
    c.fillStyle = rgba(DEEP); c.fill(rounded(0, lip, w, fh, rad));
    c.restore();
    const face = rounded(0, 0, w, fh, rad);
    plastic(c, face, w, fh);
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(rad * 0.8, 3, w - rad * 1.6, 3);
    c.lineWidth = 2; c.strokeStyle = rgba(DEEP, 0.9); c.stroke(rounded(1, 1, w - 2, fh - 2, rad - 1));
    // the window the readout shows through
    const ins = square ? 9 : 5, side = square ? 9 : Math.min(13, fh * 0.3);
    const win = rounded(side, ins, w - side * 2, fh - ins * 2, square ? 10 : Math.min(9, (fh - ins * 2) / 2));
    c.fillStyle = 'rgba(10,18,48,0.88)'; c.fill(win);
    c.save(); c.clip(win);
    const sh = c.createLinearGradient(0, ins, 0, fh - ins);
    sh.addColorStop(0, 'rgba(0,0,0,0.5)'); sh.addColorStop(0.45, 'rgba(0,0,0,0)');
    c.fillStyle = sh; c.fillRect(0, 0, w, fh);
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(150,185,255,0.4)'; c.stroke(win);
    if (square) {
      for (const [x, y] of [[5, 5], [w - 5, 5], [5, fh - 5], [w - 5, fh - 5]]) hole(c, x, y, 2.2);
    } else {
      const r = Math.min(3.6, fh * 0.09);
      hole(c, side / 2 + 0.5, fh / 2, r); hole(c, w - side / 2 - 0.5, fh / 2, r);
    }
    c.restore();
  },
};

export const C4_THEME: MenuTheme = {
  font: BALOO_2,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: RED, secondary: BLUE, board: NAVY, trim: YELLOW,
    label: '#ffffff', labelStroke: INK, muted: '#8fa6e8', accent: '#ffd23f',
    heading: '#ffd23f', body: '#eef2ff', icon: 0xffffff, shade: 0x050b22,
  },
  logo: {
    fill: ['#fff6b8', '#ffd23f', '#f29a00'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#e8352a',
    depth: '#0b2b8a',
    bevel: true,
    shadow: 'rgba(0,0,0,0.5)',
    size: 136,
    upper: true,
    lineHeight: 0.88,
    emblem: { draw: c4Emblem, size: 230, overlap: 0.3 },
  },
  skin: plasticPainter,
  frame: { border: RAIL_BORDER, notes: holeCard, vignette: 0.55, dim: 0.3 },
  overlays: { lose: '#ff5a4a', win: '#5dff7a', titles: ['youWin', 'youLose', 'draw'] },
  hud: HUD_SKIN,
};
