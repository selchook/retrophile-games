// Tile Triple's menu theme (src/core/menu-theme.ts): the game's own tiles on the felt table, in
// Spicy Rice, round and playful like the animal faces. The buttons are tiles: a coloured face on a
// wooden lip with a dark brown edge and a gloss band (PLAY a sunny orange like the chick, the rest
// a plum purple); a press pushes the face down onto its lip, hover rims it in gold, the chosen
// switch segment wears a gold edge. The switches sit in the wooden tray's groove, the how-to is
// written on a big cream tile, a line of little tiles runs round the screen with a chick tile in
// each corner, and three stacked tiles (a chick on a frog and a pig) stand behind the logo.
// Every piece is painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { SPICY_RICE } from '@core/fonts/spicy-rice';

const ORANGE = 0xff8c1a, PLUM = 0x8a4fd0, WOOD = 0xb8925a, DARKWOOD = 0x2b1a10, EDGE = 0x6b4a22, GOLD = 0xffd23f;
const CREAM = '#fff4dc';
const INK = '#3a2208';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

// ------------------------------------------------------------------ the animal faces

type Animal = 'chick' | 'frog' | 'pig';

/** A round animal face of radius r at (x, y), drawn like the Kenney round animals. */
function face(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: Animal): void {
  const ink = '#2a1a0a', lw = Math.max(1.2, r * 0.09);
  c.save();
  c.lineWidth = lw; c.strokeStyle = ink; c.lineJoin = 'round';
  const eye = (ex: number, ey: number, er: number): void => {
    c.fillStyle = ink; c.beginPath(); c.arc(ex, ey, er, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(ex - er * 0.3, ey - er * 0.35, er * 0.35, 0, Math.PI * 2); c.fill();
  };
  if (a === 'chick') {
    // a tuft on top
    c.fillStyle = '#ffc61a';
    c.beginPath(); c.moveTo(x - r * 0.15, y - r * 0.9); c.quadraticCurveTo(x - r * 0.1, y - r * 1.35, x + r * 0.05, y - r * 0.95);
    c.quadraticCurveTo(x + r * 0.25, y - r * 1.3, x + r * 0.2, y - r * 0.88); c.fill(); c.stroke();
    c.fillStyle = '#ffd93a'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.stroke();
    eye(x - r * 0.36, y - r * 0.1, r * 0.13); eye(x + r * 0.36, y - r * 0.1, r * 0.13);
    c.fillStyle = '#ff8a1a';
    c.beginPath(); c.moveTo(x - r * 0.2, y + r * 0.12); c.lineTo(x + r * 0.2, y + r * 0.12); c.lineTo(x, y + r * 0.4); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,120,120,0.45)';
    c.beginPath(); c.arc(x - r * 0.58, y + r * 0.22, r * 0.14, 0, Math.PI * 2); c.arc(x + r * 0.58, y + r * 0.22, r * 0.14, 0, Math.PI * 2); c.fill();
  } else if (a === 'frog') {
    c.fillStyle = '#5fd35a';
    for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * r * 0.45, y - r * 0.62, r * 0.36, 0, Math.PI * 2); c.fill(); c.stroke(); }
    c.beginPath(); c.ellipse(x, y + r * 0.08, r, r * 0.88, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#5fd35a';
    for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * r * 0.45, y - r * 0.62, r * 0.33, 0, Math.PI * 2); c.fill(); }
    for (const s of [-1, 1]) { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + s * r * 0.45, y - r * 0.62, r * 0.22, 0, Math.PI * 2); c.fill(); eye(x + s * r * 0.45, y - r * 0.6, r * 0.12); }
    c.beginPath(); c.arc(x, y + r * 0.05, r * 0.5, Math.PI * 0.2, Math.PI * 0.8); c.stroke();
  } else {
    c.fillStyle = '#ff9ccf';
    for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(x + s * r * 0.35, y - r * 0.8); c.lineTo(x + s * r * 0.85, y - r * 1.0); c.lineTo(x + s * r * 0.75, y - r * 0.45); c.closePath(); c.fill(); c.stroke();
    }
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.stroke();
    eye(x - r * 0.36, y - r * 0.22, r * 0.12); eye(x + r * 0.36, y - r * 0.22, r * 0.12);
    c.fillStyle = '#ff7ab8'; c.beginPath(); c.ellipse(x, y + r * 0.25, r * 0.36, r * 0.26, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = ink;
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * r * 0.13, y + r * 0.25, r * 0.06, r * 0.1, 0, 0, Math.PI * 2); c.fill(); }
  }
  c.restore();
}

/** A cream game tile w x h with its wooden lip at (x, y), optionally an animal on it. */
function tile(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, a?: Animal, shade = 0): void {
  const r = w * 0.18, lip = h * 0.1;
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.fill(rounded(x, y + lip * 1.4, w, h - lip * 0.4, r));
  c.fillStyle = rgba(WOOD); c.fill(rounded(x, y + lip * 0.6, w, h - lip * 0.6, r));
  c.fillStyle = CREAM; c.fill(rounded(x, y, w, h - lip, r));
  c.fillStyle = 'rgba(255,255,255,0.7)'; c.fill(rounded(x + w * 0.1, y + h * 0.04, w * 0.8, h * 0.07, h * 0.035));
  c.lineWidth = Math.max(1.5, w * 0.035); c.strokeStyle = rgba(EDGE); c.stroke(rounded(x, y, w, h - lip * 0.4, r));
  if (a) face(c, x + w / 2, y + (h - lip) / 2, w * 0.3, a);
  if (shade) { c.fillStyle = `rgba(30,20,10,${shade})`; c.fill(rounded(x, y, w, h - lip * 0.4, r)); }
  c.restore();
}

// ------------------------------------------------------------------ the skin

/**
 * The tile skin: a coloured face on a darker lip of its own colour, a dark brown edge and a gloss
 * band; a press pushes the face down onto the lip. The knobs are round tiles, the track the
 * wooden tray's groove, the board a dark wooden panel with a light rim.
 */
const tilePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track', r = sunk ? h / 2 : 22;
    const shape = rounded(0, 0, w, h, r);
    c.save(); c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = sunk ? 6 : 16; c.shadowOffsetY = sunk ? 0 : 6;
    c.fillStyle = rgba(DARKWOOD, 0.97); c.fill(shape); c.restore();
    c.save(); c.clip(shape);
    // the wood's grain
    c.strokeStyle = 'rgba(255,220,160,0.06)'; c.lineWidth = 2;
    for (let y = 6; y < h; y += 9) { c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + 3, w * 0.6, y - 3, w, y + 1); c.stroke(); }
    if (sunk) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, 0, w, h * 0.35); }
    c.restore();
    c.lineWidth = sunk ? 3 : 4; c.strokeStyle = rgba(WOOD); c.stroke(rounded(1.5, 1.5, w - 3, h - 3, r - 1));
    return;
  }
  const col = off ? 0x8a7f70 : o.color;
  const round = kind === 'round';
  const lip = Math.max(5, Math.min(10, h * 0.12));
  const fh = h - lip - 2, rad = round ? Math.min(w, fh) / 2 : Math.min(fh / 2, 18);
  const dy = down ? lip * 0.7 : 0;
  c.save();
  // the shadow and the lip
  c.save(); c.shadowColor = over ? rgba(P.trim, 0.9) : 'rgba(0,0,0,0.45)'; c.shadowBlur = over ? 18 : 8; c.shadowOffsetY = over ? 0 : 4;
  c.fillStyle = rgba(shadeColor(col, -0.42)); c.fill(rounded(0, lip, w, fh + 2, rad)); c.restore();
  const face = rounded(0, dy, w, fh, rad);
  const g = c.createLinearGradient(0, dy, 0, dy + fh);
  g.addColorStop(0, rgba(shadeColor(col, 0.22))); g.addColorStop(0.6, rgba(col)); g.addColorStop(1, rgba(shadeColor(col, -0.12)));
  c.fillStyle = g; c.fill(face);
  if (!off && !down) { c.fillStyle = 'rgba(255,255,255,0.4)'; c.fill(rounded(rad * 0.5 + 4, dy + 5, w - rad - 8, Math.max(4, fh * 0.14), fh * 0.07)); }
  c.lineWidth = on || over ? 4 : 3; c.strokeStyle = on || over ? rgba(P.trim) : rgba(EDGE);
  c.stroke(rounded(1.5, 1.5, w - 3, fh + lip - 1.5, rad));
  if (on || over) { c.lineWidth = 2; c.strokeStyle = rgba(EDGE); c.stroke(rounded(4, 4 + dy, w - 8, fh - 6, rad - 3)); }
  c.restore();
};

/** The how-to on a big cream tile with a wooden lip, a row of animal tiles along its top edge. */
const tileCard: NotesPainter = (c, w, h) => {
  const lip = 12, r = 28;
  c.save(); c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 20; c.shadowOffsetY = 8;
  c.fillStyle = rgba(shadeColor(WOOD, -0.2)); c.fill(rounded(0, lip, w, h - lip, r)); c.restore();
  c.fillStyle = rgba(WOOD); c.fill(rounded(0, lip * 0.5, w, h - lip * 0.5, r));
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#f6e6c4');
  c.fillStyle = g; c.fill(rounded(0, 0, w, h - lip, r));
  c.fillStyle = 'rgba(255,255,255,0.6)'; c.fill(rounded(24, 8, w - 48, 9, 4.5));
  // faint paw prints in the corners
  c.fillStyle = 'rgba(107,74,34,0.08)';
  for (const [px, py, s] of [[0.06, 0.82, 1.5], [0.94, 0.8, 1.5], [0.9, 0.18, 1.1], [0.1, 0.2, 1.1]]) {
    const x = px * w, y = py * h;
    c.beginPath(); c.ellipse(x, y + 4 * s, 8 * s, 7 * s, 0, 0, Math.PI * 2); c.fill();
    for (const [tx, ty] of [[-8, -6], [-3, -10], [3, -10], [8, -6]]) { c.beginPath(); c.ellipse(x + tx * s, y + ty * s, 2.8 * s, 3.4 * s, 0, 0, Math.PI * 2); c.fill(); }
  }
  c.lineWidth = 4; c.strokeStyle = rgba(EDGE); c.stroke(rounded(2, 2, w - 4, h - 4, r - 1));
  // three little tiles stand on the top edge
  const tw = 30, th = 34;
  (['frog', 'chick', 'pig'] as Animal[]).forEach((a, i) => tile(c, w / 2 + (i - 1) * 36 - tw / 2, -th / 2 + 2, tw, th, a));
};

/** The emblem: three tiles stacked like a level (a chick on top of a frog and a pig). */
export function tileEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100, w = 38 * u, h = 42 * u;
  c.save();
  const halo = c.createRadialGradient(size / 2, size / 2, 4 * u, size / 2, size / 2, 50 * u);
  halo.addColorStop(0, 'rgba(255,210,63,0.4)'); halo.addColorStop(1, 'rgba(255,210,63,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  tile(c, size / 2 - w - 1 * u, size / 2 - 6 * u, w, h, 'frog', 0.25);
  tile(c, size / 2 + 1 * u, size / 2 - 6 * u, w, h, 'pig', 0.25);
  tile(c, size / 2 - w / 2, size / 2 - 30 * u, w, h, 'chick');
  c.restore();
}

/** Round the screen: a line of little cream tiles end to end, a chick tile in each corner. */
const TILE_BORDER: BorderStyle = {
  thick: 20,
  inset: 8,
  edge(c, len, thick) {
    const tw = 18, th = thick - 2;
    for (let x = 0; x + tw <= len + 1; x += tw + 6) tile(c, x, 1, tw, th);
  },
  corner: {
    size: 50,
    inset: 4,
    draw(c, size) { tile(c, 5, 3, size - 10, size - 6, 'chick'); },
  },
};

/**
 * The HUD chips: a slab of the tray's dark wood with its light wooden rim and a cream tile's gloss
 * line, straight grain along the run (the 3-slice stretches the middle).
 */
export const HUD_SKIN: HudSkin = {
  pad: 10,
  font: SPICY_RICE,
  weight: '400',
  text: CREAM,
  caption: '#ffd23f',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const r = Math.min(16, h * 0.34);
    const shape = rounded(0, 0, w, h, r);
    c.save(); c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = rgba(DARKWOOD, 0.95); c.fill(shape); c.restore();
    c.save(); c.clip(shape);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,220,160,0.12)'); g.addColorStop(0.5, 'rgba(255,220,160,0)'); g.addColorStop(1, 'rgba(0,0,0,0.25)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,220,160,0.07)';
    for (let y = 7; y < h - 4; y += 7) c.fillRect(0, y, w, 1.5);
    c.restore();
    c.lineWidth = 3; c.strokeStyle = rgba(WOOD); c.stroke(rounded(1.5, 1.5, w - 3, h - 3, r - 1));
    c.lineWidth = 1; c.strokeStyle = rgba(EDGE); c.stroke(rounded(4, 4, w - 8, h - 8, Math.max(2, r - 3)));
    c.restore();
  },
};

export const TILE_THEME: MenuTheme = {
  font: SPICY_RICE,
  fontScale: 0.92,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: ORANGE, secondary: PLUM, board: DARKWOOD, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#d8c8a8', accent: '#ffd23f',
    heading: '#c8561a', body: '#4a3015', icon: 0xffffff, shade: 0x08140c,
  },
  logo: {
    fill: ['#fffbe8', '#ffe27a', '#ffa21f'],
    outline: INK,
    outlineWidth: 0.13,
    rim: '#fff4dc',
    depth: '#7a4a18',
    shadow: 'rgba(0,0,0,0.5)',
    size: 118,
    lineHeight: 0.98,
    emblem: { draw: tileEmblem, size: 210, overlap: 0.26 },
  },
  skin: tilePainter,
  frame: { border: TILE_BORDER, notes: tileCard, vignette: 0.5, dim: 0.25 },
  overlays: { lose: '#d2361f', win: '#2f8f3a', titles: ['trayFull'] },
  hud: HUD_SKIN,
};
