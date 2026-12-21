// Castlewright's menu theme (src/core/menu-theme.ts): a storybook castle. Buttons are enamel plates in
// the button's colour (the Castle Kit's royal blue for the main actions, warm sandstone for the
// rest) with a gold inner rim and gold studs, lit gold when hovered or chosen; boards are castle
// walls: sandstone masonry round a deep blue tapestry, merlons along the top; the how-to, pause and
// result cards are parchment. Each screen corner holds a little round turret with a blue roof and a
// red pennant, joined by a band of sandstone. The logo's emblem is a royal shield with a tower and a
// mason's trowel. HUD chips are blue enamel plaques with a gold rim. Display face: MedievalSharp
// (SIL OFL, covers Turkish); body text stays Nunito. The menu itself is the core's: PLAY, Easy /
// Normal and the how-to; the island is picked after PLAY on the island chart (one place per choice).
import { type MenuTheme, type SkinPainter, type BorderStyle, type HudSkin } from '@core';
import { MEDIEVALSHARP } from '@core/fonts/medievalsharp';
import { prebakeScreens, screenCards } from './screens';
import { prebakePlay } from './hud';
import { INK, SAND, SAND_DARK, ROYAL, ROYAL_DARK, GOLD, GREEN, css, shade, masonry, merlons, parchment, stud, castleEmblem } from './paint';

// ------------------------------------------------------------------ the skin

/** A deep blue tapestry with a faint diamond weave (the field inside a board). */
function tapestry(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#2c3c8e'); g.addColorStop(1, '#1a2460');
  c.fillStyle = g; c.fillRect(x, y, w, h);
  c.strokeStyle = 'rgba(255,214,120,0.07)'; c.lineWidth = 1.5;
  for (let k = -h; k < w; k += 26) { c.beginPath(); c.moveTo(x + k, y); c.lineTo(x + k + h, y + h); c.stroke(); c.beginPath(); c.moveTo(x + k + h, y); c.lineTo(x + k, y + h); c.stroke(); }
}

export const castlePainter: SkinPainter = (c, kind, w, h, o) => {
  const down = o.state === 'down', off = o.state === 'off', on = o.state === 'on', over = o.state === 'over';
  const base = off ? 0x8a8078 : o.color;
  c.save();
  if (kind === 'board' || kind === 'plate') {
    const board = kind === 'board';
    const top = board ? 16 : 4, rim = board ? 20 : 9;
    c.save(); c.shadowColor = 'rgba(20,8,0,0.55)'; c.shadowBlur = 18; c.shadowOffsetY = 9;
    c.fillStyle = css(shade(SAND, -0.3)); c.beginPath(); c.roundRect(0, top, w, h - top, 10); c.fill(); c.restore();
    c.save(); c.beginPath(); c.roundRect(0, top, w, h - top, 10); c.clip();
    masonry(c, 0, top, w, h - top, SAND, o.seed + w * 7 + h, board ? 22 : 14);
    c.restore();
    // the tapestry field
    c.save(); c.beginPath(); c.roundRect(rim, top + rim, w - rim * 2, h - top - rim * 2, 8); c.clip();
    tapestry(c, rim, top + rim, w - rim * 2, h - top - rim * 2);
    c.restore();
    c.lineWidth = 3; c.strokeStyle = INK; c.beginPath(); c.roundRect(rim, top + rim, w - rim * 2, h - top - rim * 2, 8); c.stroke();
    c.lineWidth = 1.5; c.strokeStyle = css(GOLD, 0.6); c.beginPath(); c.roundRect(rim + 5, top + rim + 5, w - rim * 2 - 10, h - top - rim * 2 - 10, 6); c.stroke();
    c.lineWidth = 3; c.strokeStyle = INK; c.beginPath(); c.roundRect(1.5, top + 1.5, w - 3, h - top - 3, 10); c.stroke();
    if (board) merlons(c, 10, top + 2, w - 20, 14, 26, SAND);
    c.restore();
    return;
  }
  if (kind === 'track') {
    c.fillStyle = 'rgba(26,36,96,0.85)'; c.beginPath(); c.roundRect(0, 0, w, h, h / 2); c.fill();
    c.lineWidth = 2; c.strokeStyle = css(GOLD, 0.85); c.stroke();
    c.restore();
    return;
  }
  const lip = kind === 'round' ? 6 : Math.min(8, h * 0.14);
  const dy = down ? lip - 1 : 0;
  const rad = kind === 'round' ? Math.min(w, h) / 2 : Math.min(h / 3, 12);
  const shape = (yy: number) => { const p = new Path2D(); if (kind === 'round') p.ellipse(w / 2, yy + (h - lip) / 2, w / 2, (h - lip) / 2, 0, 0, Math.PI * 2); else p.roundRect(0, yy, w, h - lip, rad); return p; };
  if (over || on) { c.save(); c.shadowColor = 'rgba(255,210,90,1)'; c.shadowBlur = over ? 18 : 14; c.fillStyle = css(GOLD); c.fill(shape(dy)); c.restore(); }
  // the underside
  c.save(); c.shadowColor = 'rgba(20,8,0,0.5)'; c.shadowBlur = down ? 3 : 9; c.shadowOffsetY = down ? 1 : 5;
  c.fillStyle = css(shade(base, -0.5)); c.fill(shape(lip)); c.restore();
  c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(shape(lip));
  // the face: enamel in the button's colour (sandstone shows its blocks)
  const face = shape(dy);
  c.save(); c.clip(face);
  const light = ((base >> 16) & 255) + ((base >> 8) & 255) + (base & 255) > 480;
  if (light) masonry(c, 0, dy, w, h - lip, base, o.seed + w * 3 + h, Math.max(14, (h - lip) / 2));
  else {
    const g = c.createLinearGradient(0, dy, 0, dy + h - lip);
    g.addColorStop(0, css(shade(base, 0.22))); g.addColorStop(0.55, css(base)); g.addColorStop(1, css(shade(base, -0.25)));
    c.fillStyle = g; c.fillRect(0, dy, w, h - lip);
  }
  c.fillStyle = 'rgba(255,255,255,0.2)';
  if (kind === 'round') { c.beginPath(); c.ellipse(w / 2, dy + h * 0.24, w * 0.3, h * 0.1, 0, 0, Math.PI * 2); c.fill(); }
  else { c.beginPath(); c.roundRect(6, dy + 3, w - 12, (h - lip) * 0.32, Math.max(2, rad - 4)); c.fill(); }
  c.restore();
  c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(face);
  // the gold inner rim and studs
  if (kind !== 'round') {
    c.lineWidth = 1.6; c.strokeStyle = css(on || over ? 0xfff0b0 : GOLD, off ? 0.35 : 0.85);
    c.beginPath(); c.roundRect(4.5, dy + 4.5, w - 9, h - lip - 9, Math.max(2, rad - 4)); c.stroke();
    if (h >= 40 && w >= 90 && !off) { stud(c, 13, dy + (h - lip) / 2, 3.6); stud(c, w - 13, dy + (h - lip) / 2, 3.6); }
  } else {
    c.lineWidth = 1.6; c.strokeStyle = css(GOLD, off ? 0.35 : 0.85);
    c.beginPath(); c.ellipse(w / 2, dy + (h - lip) / 2, w / 2 - 4.5, (h - lip) / 2 - 4.5, 0, 0, Math.PI * 2); c.stroke();
  }
  if (over || on) { c.lineWidth = 2.5; c.strokeStyle = '#ffe9a0'; c.stroke(face); }
  c.restore();
};

// ------------------------------------------------------------------ the frame: turrets and a sandstone band

/** A round tower seen from straight above (merlons round a blue cone roof), so its mirror images in the other corners still read right. */
function turret(c: CanvasRenderingContext2D, s: number): void {
  const u = s / 100;
  const cx = 38 * u, cy = 38 * u, R = 30 * u;
  c.save();
  c.shadowColor = 'rgba(20,8,0,0.5)'; c.shadowBlur = 10 * u;
  // the stone drum
  const g = c.createRadialGradient(cx - 8 * u, cy - 8 * u, 4 * u, cx, cy, R);
  g.addColorStop(0, '#fde4c7'); g.addColorStop(1, '#d08a5a');
  c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fill();
  c.restore();
  c.lineWidth = 3 * u; c.strokeStyle = INK; c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.stroke();
  // merlons round the rim
  const n = 12;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    c.save();
    c.translate(cx + Math.cos(a) * (R - 4 * u), cy + Math.sin(a) * (R - 4 * u));
    c.rotate(a);
    c.fillStyle = k % 2 ? '#f7d2a8' : '#e7b48a';
    c.beginPath(); c.roundRect(-4 * u, -5 * u, 8 * u, 10 * u, 1.5 * u); c.fill();
    c.lineWidth = 1.6 * u; c.stroke();
    c.restore();
  }
  // the cone roof from above: eight facets, light and dark in turn
  const r = R * 0.68;
  for (let k = 0; k < 8; k++) {
    const a0 = (k / 8) * Math.PI * 2, a1 = ((k + 1) / 8) * Math.PI * 2;
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r); c.lineTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r); c.closePath();
    c.fillStyle = k % 2 ? '#5a6ee0' : '#8a9cff'; c.fill();
  }
  c.lineWidth = 2.5 * u; c.strokeStyle = INK; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
  // the gold finial
  c.fillStyle = '#ffc845'; c.beginPath(); c.arc(cx, cy, 5 * u, 0, Math.PI * 2); c.fill(); c.lineWidth = 2 * u; c.stroke();
}

function band(c: CanvasRenderingContext2D, len: number, thick: number): void {
  c.save();
  masonry(c, 0, 0, len, thick, SAND, 11, thick);
  c.fillStyle = 'rgba(58,30,16,0.85)'; c.fillRect(0, thick - 1.5, len, 1.5);
  c.fillStyle = 'rgba(255,240,210,0.6)'; c.fillRect(0, 0, len, 1.2);
  c.restore();
}

export const CASTLE_BORDER: BorderStyle = { thick: 7, inset: 3, edge: band, corner: { size: 88, draw: turret, inset: 0 } };

/** The cards behind the how-to, the pause and the result: parchment. */
export function paintCard(c: CanvasRenderingContext2D, w: number, h: number): void {
  parchment(c, 0, 4, w, h - 6, w * 3 + h, 16);
}

// ------------------------------------------------------------------ the HUD chips

export const HUD_SKIN: HudSkin = {
  pad: 10,
  font: MEDIEVALSHARP,
  weight: '400',
  text: '#fff4dc',
  caption: '#ffd36a',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const r = Math.min(14, h / 2.4);
    c.shadowColor = 'rgba(20,8,0,0.55)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(70,92,210,0.94)'); g.addColorStop(1, 'rgba(30,44,120,0.94)');
    c.fillStyle = g; c.beginPath(); c.roundRect(0, 0, w, h, r); c.fill();
    c.shadowColor = 'transparent';
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.beginPath(); c.roundRect(3, 3, w - 6, h * 0.4, Math.min(10, h / 3)); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = INK; c.beginPath(); c.roundRect(1, 1, w - 2, h - 2, r); c.stroke();
    c.lineWidth = 1.6; c.strokeStyle = css(GOLD, 0.9); c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, Math.max(3, r - 3)); c.stroke();
    c.restore();
  },
};

// ------------------------------------------------------------------ the theme

export const CASTLE_THEME: MenuTheme = {
  font: MEDIEVALSHARP,
  fontScale: 1,
  playFont: true,
  palette: {
    primary: ROYAL, secondary: SAND_DARK, board: ROYAL_DARK, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#f3dcc0', accent: '#ffd36a',
    heading: '#6a2a12', body: '#3a1e10', icon: 0xfff4dc, shade: 0x1a0c04,
  },
  logo: {
    fill: ['#fffaf0', '#ffe8b8', '#f6b868', '#c8763a'],
    outline: INK,
    rim: '#fff8e6',
    depth: '#6a2a12',
    size: 128,
    emblem: { draw: castleEmblem, size: 240, overlap: 0.3 },
  },
  skin: castlePainter,
  frame: { border: CASTLE_BORDER, notes: paintCard, vignette: 0.5, dim: 0.12 },
  overlays: { lose: '#b8382e', win: '#2c4ab8', adColor: GREEN, titles: ['loseDeck', 'loseStuck', 'winAll', 'finalDone'] },
  hud: HUD_SKIN,
  // the island-clear card and the tutorial card in the orientation this run was given (read by the core at boot)
  get cards() { return screenCards(); },
  prebake: (scene) => { prebakeScreens(scene); prebakePlay(scene); },
};
