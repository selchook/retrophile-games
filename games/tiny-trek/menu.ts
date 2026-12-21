// Tiny Trek's menu theme (src/core/menu-theme.ts): a toy box. Buttons are glossy moulded plastic in
// the button's colour (mint for the main actions, lilac for the rest) with a sunny rim when hovered
// or chosen and a pair of toy studs; boards are lilac pegboards in a thick plastic rim with corner
// screws; the how-to, pause and result cards are cream stickers with a dashed edge. The screen edge
// is a string of coloured beads with a ringed planet in each corner. The logo's emblem is a little
// trekker in its helmet floating in a soap bubble. HUD chips are glossy violet capsules with a cream
// rim. Display face: Cherry Bomb One (SIL OFL, covers Turkish); body text stays Nunito. The menu
// itself is the core's: PLAY, Easy / Normal and the how-to; the level is picked after PLAY on the
// island map (one place per choice).
import { type MenuTheme, type SkinPainter, type BorderStyle, type HudSkin } from '@core';
import { CHERRY_BOMB } from '@core/fonts/cherry-bomb-one';
import { prebakeScreens, screenCards } from './screens';
import { prebakePlay } from './hud';
import { INK, LILAC, LILAC_DARK, MINT, PINK, SUN, TEAL, CORAL, BOARD, css, shade, stud, pegboard, sticker, trekEmblem, planet } from './paint';

// ------------------------------------------------------------------ the skin

export const toyPainter: SkinPainter = (c, kind, w, h, o) => {
  const down = o.state === 'down', off = o.state === 'off', on = o.state === 'on', over = o.state === 'over';
  const base = off ? 0x9a92b0 : o.color;
  c.save();
  if (kind === 'board' || kind === 'plate') {
    const board = kind === 'board';
    const rim = board ? 18 : 7, r = board ? 30 : 14;
    // the plastic tray
    c.save(); c.shadowColor = 'rgba(30,10,60,0.5)'; c.shadowBlur = 18; c.shadowOffsetY = 8;
    c.fillStyle = css(LILAC_DARK); c.beginPath(); c.roundRect(0, 4, w, h - 4, r); c.fill(); c.restore();
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, css(shade(LILAC, 0.25))); g.addColorStop(1, css(shade(LILAC, -0.12)));
    c.fillStyle = g; c.beginPath(); c.roundRect(0, 0, w, h - 6, r); c.fill();
    c.lineWidth = 3.5; c.strokeStyle = INK; c.beginPath(); c.roundRect(1.5, 1.5, w - 3, h - 9, r); c.stroke();
    // the gloss on the rim
    c.fillStyle = 'rgba(255,255,255,0.28)'; c.beginPath(); c.roundRect(8, 4, w - 16, rim * 0.6, rim * 0.3); c.fill();
    // the pegboard inside
    c.save(); c.beginPath(); c.roundRect(rim, rim, w - rim * 2, h - rim * 2 - 6, r - rim / 2); c.clip();
    pegboard(c, rim, rim, w - rim * 2, h - rim * 2 - 6, board ? BOARD : shade(BOARD, -0.05), board ? 28 : 18);
    // an inner shadow under the rim
    const sh = c.createLinearGradient(0, rim, 0, rim + 18);
    sh.addColorStop(0, 'rgba(40,20,90,0.35)'); sh.addColorStop(1, 'rgba(40,20,90,0)');
    c.fillStyle = sh; c.fillRect(rim, rim, w - rim * 2, 18);
    c.restore();
    c.lineWidth = 2.5; c.strokeStyle = 'rgba(42,26,74,0.85)'; c.beginPath(); c.roundRect(rim, rim, w - rim * 2, h - rim * 2 - 6, r - rim / 2); c.stroke();
    if (board) for (const [x, y] of [[rim / 2 + 2, rim / 2 + 2], [w - rim / 2 - 2, rim / 2 + 2], [rim / 2 + 2, h - rim / 2 - 8], [w - rim / 2 - 2, h - rim / 2 - 8]]) screw(c, x, y, 6.5);
    c.restore();
    return;
  }
  if (kind === 'track') {
    c.fillStyle = css(LILAC_DARK, 0.92); c.beginPath(); c.roundRect(0, 0, w, h, h / 2); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
    c.fillStyle = 'rgba(20,0,50,0.25)'; c.beginPath(); c.roundRect(3, 3, w - 6, h * 0.35, h / 3); c.fill();
    c.restore();
    return;
  }
  // buttons and round knobs: moulded plastic with a thick lip below
  const lip = kind === 'round' ? 7 : Math.min(9, h * 0.15);
  const dy = down ? lip - 2 : 0;
  const rad = kind === 'round' ? Math.min(w, h) / 2 : Math.min((h - lip) / 2, 22);
  const shape = (yy: number) => { const p = new Path2D(); if (kind === 'round') p.ellipse(w / 2, yy + (h - lip) / 2, w / 2, (h - lip) / 2, 0, 0, Math.PI * 2); else p.roundRect(0, yy, w, h - lip, rad); return p; };
  if (over || on) { c.save(); c.shadowColor = css(SUN); c.shadowBlur = over ? 20 : 14; c.fillStyle = css(SUN); c.fill(shape(dy)); c.restore(); }
  // the lip
  c.save(); c.shadowColor = 'rgba(30,10,60,0.5)'; c.shadowBlur = down ? 3 : 10; c.shadowOffsetY = down ? 1 : 5;
  c.fillStyle = css(shade(base, -0.42)); c.fill(shape(lip)); c.restore();
  c.lineWidth = 3; c.strokeStyle = INK; c.stroke(shape(lip));
  // the face
  const face = shape(dy);
  c.save(); c.clip(face);
  const g = c.createLinearGradient(0, dy, 0, dy + h - lip);
  g.addColorStop(0, css(shade(base, 0.32))); g.addColorStop(0.5, css(base)); g.addColorStop(1, css(shade(base, -0.18)));
  c.fillStyle = g; c.fillRect(0, dy, w, h - lip);
  // the gloss: a fat highlight band and a little shine spot
  c.fillStyle = 'rgba(255,255,255,0.32)';
  if (kind === 'round') { c.beginPath(); c.ellipse(w / 2, dy + (h - lip) * 0.26, w * 0.32, (h - lip) * 0.13, 0, 0, Math.PI * 2); c.fill(); }
  else { c.beginPath(); c.roundRect(8, dy + 4, w - 16, (h - lip) * 0.36, Math.max(3, rad - 6)); c.fill(); }
  c.fillStyle = 'rgba(255,255,255,0.75)'; c.beginPath(); c.ellipse(Math.min(rad, w * 0.2) + 4, dy + (h - lip) * 0.25, 5, 3, -0.5, 0, Math.PI * 2); c.fill();
  c.restore();
  c.lineWidth = 3; c.strokeStyle = INK; c.stroke(face);
  if (over || on) { c.lineWidth = 3; c.strokeStyle = css(SUN); c.save(); c.clip(face); c.stroke(face); c.restore(); }
  if (kind !== 'round' && h >= 40 && w >= 110 && !off) { stud(c, 15, dy + (h - lip) / 2, 4.2, shade(base, 0.25)); stud(c, w - 15, dy + (h - lip) / 2, 4.2, shade(base, 0.25)); }
  c.restore();
};

/** A cross-head plastic screw. */
function screw(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.fillStyle = '#e8e2f8'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
  c.lineWidth = 1.6; c.beginPath(); c.moveTo(x - r * 0.5, y); c.lineTo(x + r * 0.5, y); c.moveTo(x, y - r * 0.5); c.lineTo(x, y + r * 0.5); c.stroke();
}

// ------------------------------------------------------------------ the frame: a string of beads, planets in the corners

const BEADS = [PINK, SUN, MINT, TEAL, LILAC, CORAL];

function beads(c: CanvasRenderingContext2D, len: number, thick: number): void {
  c.save();
  const y = thick / 2;
  c.lineWidth = 2; c.strokeStyle = 'rgba(42,26,74,0.8)'; c.beginPath(); c.moveTo(0, y); c.lineTo(len, y); c.stroke();
  const step = thick * 1.35;
  for (let k = 0, x = step / 2; x < len; k++, x += step) {
    const col = BEADS[k % BEADS.length], r = thick * 0.42;
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, css(shade(col, 0.5))); g.addColorStop(1, css(col));
    c.fillStyle = g;
    if (k % 3 === 1) { c.beginPath(); c.roundRect(x - r * 0.9, y - r * 0.8, r * 1.8, r * 1.6, r * 0.5); c.fill(); c.lineWidth = 1.8; c.strokeStyle = INK; c.stroke(); }
    else { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.lineWidth = 1.8; c.strokeStyle = INK; c.stroke(); }
  }
  c.restore();
}

export const TOY_BORDER: BorderStyle = { thick: 12, inset: 6, edge: beads, corner: { size: 84, draw: planet, inset: 0 } };

/** The cards behind the how-to, the pause and the result: cream stickers. */
export function paintCard(c: CanvasRenderingContext2D, w: number, h: number): void {
  sticker(c, 0, 4, w, h - 6, 26);
}

// ------------------------------------------------------------------ the HUD chips

export const HUD_SKIN: HudSkin = {
  pad: 10,
  font: CHERRY_BOMB,
  weight: '400',
  text: '#ffffff',
  caption: '#ffe08a',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const r = h / 2;
    c.shadowColor = 'rgba(30,10,60,0.5)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = css(shade(LILAC_DARK, -0.25)); c.beginPath(); c.roundRect(0, 2, w, h - 2, r); c.fill();
    c.shadowColor = 'transparent';
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(160,130,255,0.96)'); g.addColorStop(0.55, 'rgba(110,80,220,0.96)'); g.addColorStop(1, 'rgba(80,50,180,0.96)');
    c.fillStyle = g; c.beginPath(); c.roundRect(0, 0, w, h - 3, r); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.26)'; c.beginPath(); c.roundRect(6, 3, w - 12, h * 0.34, h * 0.17); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = INK; c.beginPath(); c.roundRect(1, 1, w - 2, h - 4, r); c.stroke();
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,240,220,0.75)'; c.beginPath(); c.roundRect(4.5, 4.5, w - 9, h - 11, Math.max(3, r - 4)); c.stroke();
    c.restore();
  },
};

// ------------------------------------------------------------------ the theme

export const TINY_THEME: MenuTheme = {
  font: CHERRY_BOMB,
  fontScale: 0.96,
  playFont: true,
  palette: {
    primary: MINT, secondary: LILAC, board: LILAC_DARK, trim: SUN,
    label: '#ffffff', labelStroke: INK, muted: '#e8deff', accent: '#ffe08a',
    heading: '#6a3ab8', body: '#2a1a4a', icon: 0xffffff, shade: 0x1a0a3a,
  },
  logo: {
    fill: ['#ffffff', '#fff0b0', '#ffc83a', '#ff8a3a'],
    outline: INK,
    rim: '#ffffff',
    depth: '#5a2a98',
    size: 132,
    emblem: { draw: trekEmblem, size: 230, overlap: 0.32 },
  },
  skin: toyPainter,
  frame: { border: TOY_BORDER, notes: paintCard, vignette: 0.45, dim: 0.08 },
  overlays: { lose: '#c83a6a', win: '#3a8a4a', adColor: MINT, titles: ['timeUp', 'loseHearts', 'winAll', 'finalDone'] },
  hud: HUD_SKIN,
  // the level-clear card and the tutorial card in the orientation this run was given (read by the core at boot)
  get cards() { return screenCards(); },
  prebake: (scene) => { prebakeScreens(scene); prebakePlay(scene); },
};
