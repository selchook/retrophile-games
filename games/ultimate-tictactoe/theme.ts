// Ultimate Tic-Tac-Toe's menu theme (src/core/menu-theme.ts): Bungee, a board of boards at night.
// Buttons are chunky bevelled tiles like a small board seen up close (PLAY in the gold of a board
// you must play, the rest the board's violet) with a 3 x 3 grid etched faintly into their face; a
// press sinks them, hover rims them in gold. The switch sits in a sunk violet tray, a row of pink X
// and cyan O marks runs round the screen with a little won board in each corner, the how-to is on
// the big board's violet panel, and a tiny ultimate board (the centre board glowing gold, an X and
// an O won) stands behind the logo. Every piece is painted once on a canvas (the core caches it
// under the Ayvago intro); nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { BUNGEE } from '@core/fonts/bungee';

const PINK = 0xff4fa3, CYAN = 0x3ee6ff, GOLD = 0xffc42e, VIOLET = 0x5a46c8, PURPLE = 0x8b5cff, NIGHT = 0x221d44;
const INK = '#140f33';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** An X mark: two thick pink strokes with a dark outline and a highlight. */
function xMark(c: CanvasRenderingContext2D, x: number, y: number, r: number, col = PINK): void {
  c.save();
  c.lineCap = 'round';
  const seg = (w: number, s: string) => {
    c.lineWidth = w; c.strokeStyle = s;
    c.beginPath(); c.moveTo(x - r, y - r); c.lineTo(x + r, y + r); c.moveTo(x + r, y - r); c.lineTo(x - r, y + r); c.stroke();
  };
  seg(r * 0.62, 'rgba(0,0,0,0.5)');
  seg(r * 0.42, rgba(col));
  c.restore();
}

/** An O mark: a thick cyan ring with a dark outline. */
function oMark(c: CanvasRenderingContext2D, x: number, y: number, r: number, col = CYAN): void {
  c.save();
  c.lineWidth = r * 0.62; c.strokeStyle = 'rgba(0,0,0,0.5)';
  c.beginPath(); c.arc(x, y, r * 0.95, 0, Math.PI * 2); c.stroke();
  c.lineWidth = r * 0.42; c.strokeStyle = rgba(col);
  c.beginPath(); c.arc(x, y, r * 0.95, 0, Math.PI * 2); c.stroke();
  c.restore();
}

/** A small board's 3 x 3 grid inside a square. */
function grid(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string, w: number): void {
  c.save();
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round';
  const m = s * 0.06;
  for (let q = 1; q < 3; q++) {
    c.beginPath(); c.moveTo(x + q * s / 3, y + m); c.lineTo(x + q * s / 3, y + s - m); c.stroke();
    c.beginPath(); c.moveTo(x + m, y + q * s / 3); c.lineTo(x + s - m, y + q * s / 3); c.stroke();
  }
  c.restore();
}

/**
 * Bevelled tiles: a flat face in the piece's colour with a hard light bevel along the top and left,
 * a dark one along the bottom and right, a faint 3 x 3 grid etched into the face and a gloss on its
 * upper half. Pressed, the bevel flips and the face sinks; hover and the chosen switch segment wear a
 * gold rim (hover with a glow); a disabled piece is slate. The track is a sunk violet tray, the board
 * a violet panel with a purple rim.
 */
const tilePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    const outer = rounded(0, 0, w, h, sunk ? 14 : 18);
    c.save();
    c.shadowColor = sunk ? 'rgba(0,0,0,0.5)' : rgba(PURPLE, 0.5); c.shadowBlur = sunk ? 6 : 14;
    c.fillStyle = rgba(sunk ? 0x120e2c : NIGHT); c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sunk ? 'rgba(0,0,0,0.55)' : 'rgba(80,70,160,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.restore();
    c.lineWidth = 3; c.strokeStyle = sunk ? 'rgba(108,100,184,0.6)' : rgba(PURPLE, 0.9); c.stroke(rounded(1.5, 1.5, w - 3, h - 3, sunk ? 12.5 : 16.5));
    return;
  }
  const col = off ? 0x4a4870 : o.color;
  const rad = round ? Math.min(w, h) / 2 : Math.min(h / 2, 12);
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i));
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const outer = shape(0);
  c.save();
  c.translate(0, down ? 2 : 0);
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.9) : 'rgba(0,0,0,0.55)';
  c.shadowBlur = over ? 20 : 8; c.shadowOffsetY = over ? 0 : down ? 2 : 5;
  c.fillStyle = rgba(col); c.fill(outer);
  c.restore();
  // the bevel: light from the top left (dark there when pressed)
  const bev = c.createLinearGradient(0, 0, w * 0.35, h);
  const hi = rgba(shadeColor(col, 0.45)), lo = rgba(shadeColor(col, -0.45));
  bev.addColorStop(0, down ? lo : hi); bev.addColorStop(1, down ? hi : lo);
  c.fillStyle = bev; c.fill(outer);
  const b = Math.max(4, Math.min(7, h * 0.11));
  const face = shape(b);
  const fg = c.createLinearGradient(0, b, 0, h - b);
  fg.addColorStop(0, rgba(shadeColor(col, down ? 0 : 0.12))); fg.addColorStop(1, rgba(shadeColor(col, -0.12)));
  c.fillStyle = fg; c.fill(face);
  c.save(); c.clip(face);
  // the etched grid, faint
  if (!round) {
    const s = h - b * 2, x0 = w / 2 - s * 1.5;
    for (let k = 0; k < 3; k++) grid(c, x0 + k * s, b, s, 'rgba(0,0,0,0.12)', 2);
  } else grid(c, w / 2 - (h - b * 2) / 2, b, h - b * 2, 'rgba(0,0,0,0.14)', 2);
  if (!down && !off) {
    const gl = c.createLinearGradient(0, b, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.3)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.5);
  }
  c.restore();
  c.lineWidth = 2; c.strokeStyle = 'rgba(10,6,30,0.75)'; c.stroke(shape(1));
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.9); c.shadowBlur = over ? 12 : 6;
    c.lineWidth = 4; c.strokeStyle = rgba(P.trim); c.stroke(shape(2));
    c.restore();
  }
  c.restore();
};

/** The big board's violet panel: the how-to card and the pause and result screens' card. */
const boardCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 20);
  c.save();
  c.shadowColor = rgba(PURPLE, 0.55); c.shadowBlur = 22;
  c.fillStyle = 'rgba(27,23,56,0.95)'; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(51,44,106,0.6)'); g.addColorStop(1, 'rgba(20,16,44,0.2)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  // the board's lines, faint, as a big 3 x 3
  c.strokeStyle = 'rgba(108,100,184,0.16)'; c.lineWidth = 6; c.lineCap = 'round';
  for (let q = 1; q < 3; q++) {
    c.beginPath(); c.moveTo((q * w) / 3, 18); c.lineTo((q * w) / 3, h - 18); c.stroke();
    c.beginPath(); c.moveTo(18, (q * h) / 3); c.lineTo(w - 18, (q * h) / 3); c.stroke();
  }
  c.restore();
  c.lineWidth = 4; c.strokeStyle = rgba(PURPLE, 0.95); c.stroke(rounded(2, 2, w - 4, h - 4, 18));
  // an X and an O in two corners
  xMark(c, 26, 26, 8); oMark(c, w - 26, 26, 8);
};

/** The emblem: a tiny ultimate board, the centre board glowing gold, an X won and an O won. */
export function utttEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 0, 4 * u, 0, 0, 50 * u);
  halo.addColorStop(0, 'rgba(139,92,255,0.45)'); halo.addColorStop(1, 'rgba(139,92,255,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  const sb = 27 * u, gap = 3.5 * u, W = sb * 3 + gap * 2, x0 = -W / 2, y0 = -W / 2;
  const frame = rounded(x0 - 4 * u, y0 - 4 * u, W + 8 * u, W + 8 * u, 5 * u);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 8 * u; c.shadowOffsetY = 3 * u;
  c.fillStyle = rgba(NIGHT); c.fill(frame);
  c.restore();
  c.lineWidth = 1.6 * u; c.strokeStyle = rgba(PURPLE); c.stroke(frame);
  for (let b = 0; b < 9; b++) {
    const x = x0 + (b % 3) * (sb + gap), y = y0 + Math.floor(b / 3) * (sb + gap);
    c.fillStyle = '#332c6a'; c.fill(rounded(x, y, sb, sb, 2 * u));
    grid(c, x, y, sb, 'rgba(108,100,184,0.9)', 1.2 * u);
    const cell = sb / 3, at = (k: number): [number, number] => [x + (k % 3) * cell + cell / 2, y + Math.floor(k / 3) * cell + cell / 2];
    if (b === 0) { c.fillStyle = 'rgba(11,10,26,0.5)'; c.fillRect(x, y, sb, sb); xMark(c, x + sb / 2, y + sb / 2, 8.5 * u); }
    else if (b === 8) { c.fillStyle = 'rgba(11,10,26,0.5)'; c.fillRect(x, y, sb, sb); oMark(c, x + sb / 2, y + sb / 2, 9 * u); }
    else {
      for (const k of [(b * 2) % 9, (b * 5 + 1) % 9]) {
        const [mx, my] = at(k);
        if ((b + k) % 2) xMark(c, mx, my, 2.6 * u); else oMark(c, mx, my, 2.7 * u);
      }
    }
    if (b === 4) {
      c.save();
      c.shadowColor = rgba(GOLD, 0.95); c.shadowBlur = 6 * u;
      c.lineWidth = 1.8 * u; c.strokeStyle = rgba(GOLD); c.stroke(rounded(x - 1 * u, y - 1 * u, sb + 2 * u, sb + 2 * u, 2.5 * u));
      c.restore();
    }
  }
  c.restore();
}

/** Round the screen: a row of pink X and cyan O marks on a violet strip, a little won board in each corner. */
const MARK_BORDER: BorderStyle = {
  thick: 20,
  inset: 8,
  edge(c, len, thick) {
    const p = rounded(0, 3, len, thick - 6, (thick - 6) / 2);
    c.fillStyle = 'rgba(27,23,56,0.85)'; c.fill(p);
    c.lineWidth = 1.5; c.strokeStyle = rgba(PURPLE, 0.7); c.stroke(p);
    for (let x = 30, k = 0; x <= len - 20; x += 40, k++) {
      if (k % 2) oMark(c, x, thick / 2, 4.2); else xMark(c, x, thick / 2, 4);
    }
  },
  corner: {
    size: 46,
    inset: 4,
    draw(c, size) {
      const s = size - 8;
      c.fillStyle = '#332c6a'; c.fill(rounded(4, 4, s, s, 6));
      grid(c, 4, 4, s, 'rgba(108,100,184,0.9)', 2);
      c.lineWidth = 2.5; c.strokeStyle = rgba(GOLD); c.stroke(rounded(4, 4, s, s, 6));
      xMark(c, size / 2, size / 2, s * 0.3);
    },
  },
};

/**
 * The HUD chips: a tile of the night board, bevel-lit from the top, in the board's purple rim with a
 * faint cyan inner line like the O marks; plain runs only, so the 3-slice stretch keeps it whole.
 * The readouts keep the core's face: Bungee draws lower case as capitals, so a Turkish lower-case
 * i would lose its dot (Rakip, Seri).
 */
export const HUD_SKIN: HudSkin = {
  pad: 12,
  text: '#ffffff',
  caption: '#ffd23f',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(h / 2, 12);
    const outer = rounded(0, 0, w, h, rad);
    c.save(); c.shadowColor = rgba(PURPLE, 0.45); c.shadowBlur = 10; c.shadowOffsetY = 2;
    c.fillStyle = rgba(NIGHT, 0.94); c.fill(outer); c.restore();
    c.save(); c.clip(outer);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(shadeColor(VIOLET, -0.2), 0.75)); g.addColorStop(0.5, rgba(NIGHT, 0.2)); g.addColorStop(1, 'rgba(0,0,0,0.3)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(0, 0, w, 3);
    c.restore();
    c.lineWidth = 3; c.strokeStyle = rgba(PURPLE, 0.95); c.stroke(rounded(1.5, 1.5, w - 3, h - 3, rad - 1));
    c.lineWidth = 1; c.strokeStyle = rgba(CYAN, 0.35); c.stroke(rounded(5, 5, w - 10, h - 10, Math.max(2, rad - 4)));
    c.restore();
  },
};

export const UTTT_THEME: MenuTheme = {
  font: BUNGEE,
  fontScale: 0.86,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: 'upper',
  palette: {
    primary: GOLD, secondary: VIOLET, board: NIGHT, trim: 0xffe066,
    label: '#ffffff', labelStroke: INK, muted: '#a9a3d8', accent: '#ffd23f',
    heading: '#ffd23f', body: '#ece8ff', icon: 0xffffff, shade: 0x07061a,
  },
  logo: {
    fill: ['#ffffff', '#f1ebff', '#c5b5ff'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#ffc42e',
    depth: '#3b2a8c',
    bevel: true,
    shadow: 'rgba(139,92,255,0.5)',
    size: 118,
    upper: true,
    lineHeight: 0.95,
    emblem: { draw: utttEmblem, size: 190, overlap: 0.14 },
  },
  skin: tilePainter,
  frame: { border: MARK_BORDER, notes: boardCard, vignette: 0.55, dim: 0.3 },
  overlays: { lose: '#ff5a7a', win: '#5dff7a', titles: ['youWin', 'youLose', 'draw'] },
  hud: HUD_SKIN,
};
