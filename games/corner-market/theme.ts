// Corner Market's menu theme (src/core/menu-theme.ts): a neighbourhood grocer's. Buttons are enamel
// shop signs in the button's colour (red for the main actions, teal for the rest) with a cream
// inner line and a rivet in each corner, a sunny rim when hovered or chosen; boards are kraft
// cardboard with packing tape over the corners; plates are lighter cardboard; the how-to, pause,
// result, day-done and tutorial cards are till-roll receipts. The screen edge is a red and cream
// candy-striped shop trim with a shopping bag full of goods in each corner. The logo's emblem is a
// basket of shopping under a little awning. HUD chips are teal enamel price tags with a cream
// rim and a hole. Display face: Lobster (SIL OFL, covers Turkish); body text stays Nunito. The menu
// itself is the core's: PLAY, Easy / Normal and the how-to; the day is picked after PLAY on the
// calendar (one place per choice).
import { type MenuTheme, type SkinPainter, type BorderStyle, type HudSkin } from '@core';
import { LOBSTER } from '@core/fonts/lobster';
import { prebakeScreens, screenCards } from './screens';
import { prebakePlay } from './hud';
import { INK, RED, RED_DARK, CREAM, TEAL, TEAL_DARK, SUN, KRAFT, KRAFT_DARK, css, shade, kraft, tape, receipt, rivet, marketEmblem, bagCorner } from './paint';

// ------------------------------------------------------------------ the skin

export const marketPainter: SkinPainter = (c, kind, w, h, o) => {
  const down = o.state === 'down', off = o.state === 'off', on = o.state === 'on', over = o.state === 'over';
  const base = off ? 0xa89a90 : o.color;
  c.save();
  if (kind === 'board' || kind === 'plate') {
    const board = kind === 'board';
    const r = board ? 18 : 12;
    c.save(); c.shadowColor = 'rgba(40,20,10,0.5)'; c.shadowBlur = board ? 18 : 8; c.shadowOffsetY = board ? 8 : 4;
    c.fillStyle = css(KRAFT_DARK); c.beginPath(); c.roundRect(0, 3, w, h - 3, r); c.fill(); c.restore();
    kraft(c, 0, 0, w, h - 5, r, Math.round(w + h));
    if (!board) { c.fillStyle = 'rgba(255,240,210,0.16)'; c.beginPath(); c.roundRect(0, 0, w, h - 5, r); c.fill(); }
    // a printed panel inside a board (the box's printed side)
    if (board) {
      c.lineWidth = 2; c.strokeStyle = 'rgba(90,50,20,0.35)'; c.setLineDash([10, 6]);
      c.beginPath(); c.roundRect(14, 14, w - 28, h - 33, r - 6); c.stroke(); c.setLineDash([]);
      // packing tape over the corners
      const tw = Math.min(46, w * 0.08);
      tape(c, -6, 30, 30, -6, tw);
      tape(c, w - 30, -6, w + 6, 30, tw);
      tape(c, -6, h - 40, 30, h - 4, tw);
      tape(c, w - 30, h - 4, w + 6, h - 40, tw);
    }
    c.lineWidth = 3; c.strokeStyle = INK; c.beginPath(); c.roundRect(1.5, 1.5, w - 3, h - 8, r); c.stroke();
    c.restore();
    return;
  }
  if (kind === 'track') {
    c.fillStyle = css(shade(KRAFT_DARK, -0.25), 0.94); c.beginPath(); c.roundRect(0, 0, w, h, h / 2); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
    c.fillStyle = 'rgba(20,0,0,0.22)'; c.beginPath(); c.roundRect(3, 3, w - 6, h * 0.35, h / 3); c.fill();
    c.restore();
    return;
  }
  // buttons and round knobs: an enamel sign on a darker back plate
  const lip = kind === 'round' ? 6 : Math.min(8, h * 0.13);
  const dy = down ? lip - 2 : 0;
  const rad = kind === 'round' ? Math.min(w, h) / 2 : Math.min((h - lip) / 2.4, 16);
  const shape = (yy: number, inset = 0) => {
    const p = new Path2D();
    if (kind === 'round') p.ellipse(w / 2, yy + (h - lip) / 2, w / 2 - inset, (h - lip) / 2 - inset, 0, 0, Math.PI * 2);
    else p.roundRect(inset, yy + inset, w - inset * 2, h - lip - inset * 2, Math.max(2, rad - inset));
    return p;
  };
  if (over || on) { c.save(); c.shadowColor = css(SUN); c.shadowBlur = over ? 20 : 14; c.fillStyle = css(SUN); c.fill(shape(dy)); c.restore(); }
  c.save(); c.shadowColor = 'rgba(40,10,10,0.5)'; c.shadowBlur = down ? 3 : 10; c.shadowOffsetY = down ? 1 : 5;
  c.fillStyle = css(shade(base, -0.45)); c.fill(shape(lip)); c.restore();
  c.lineWidth = 3; c.strokeStyle = INK; c.stroke(shape(lip));
  const face = shape(dy);
  c.save(); c.clip(face);
  const g = c.createLinearGradient(0, dy, 0, dy + h - lip);
  g.addColorStop(0, css(shade(base, 0.28))); g.addColorStop(0.55, css(base)); g.addColorStop(1, css(shade(base, -0.16)));
  c.fillStyle = g; c.fillRect(0, dy, w, h - lip);
  // the enamel's shine: a soft diagonal band
  c.fillStyle = 'rgba(255,255,255,0.2)';
  c.beginPath(); c.moveTo(w * 0.08, dy); c.lineTo(w * 0.34, dy); c.lineTo(w * 0.2, dy + h); c.lineTo(-w * 0.06, dy + h); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(0, dy, w, (h - lip) * 0.16);
  c.restore();
  c.lineWidth = 3; c.strokeStyle = INK; c.stroke(face);
  // the cream inner line of a sign
  if (h >= 40) { c.lineWidth = 2; c.strokeStyle = off ? 'rgba(255,244,220,0.5)' : css(CREAM, 0.9); c.stroke(shape(dy, 5.5)); }
  if (over || on) { c.lineWidth = 3; c.strokeStyle = css(SUN); c.save(); c.clip(face); c.stroke(face); c.restore(); }
  if (kind !== 'round' && h >= 48 && w >= 110) for (const [x, y] of [[11, dy + 11], [w - 11, dy + 11], [11, dy + h - lip - 11], [w - 11, dy + h - lip - 11]]) rivet(c, x, y, 3.2);
  c.restore();
};

// ------------------------------------------------------------------ the frame: a candy-striped shop trim, shopping bags in the corners

function trim(c: CanvasRenderingContext2D, len: number, thick: number): void {
  c.save();
  c.beginPath(); c.roundRect(0, 1, len, thick - 2, (thick - 2) / 2); c.clip();
  c.fillStyle = css(CREAM); c.fillRect(0, 0, len, thick);
  c.fillStyle = css(RED);
  const st = thick * 1.1;
  for (let x = -thick; x < len + thick; x += st * 2) {
    c.beginPath(); c.moveTo(x, thick); c.lineTo(x + st, thick); c.lineTo(x + st + thick, 0); c.lineTo(x + thick, 0); c.closePath(); c.fill();
  }
  c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(0, 1, len, thick * 0.3);
  c.restore();
  c.lineWidth = 2; c.strokeStyle = INK; c.beginPath(); c.roundRect(0, 1, len, thick - 2, (thick - 2) / 2); c.stroke();
}

export const MARKET_BORDER: BorderStyle = { thick: 11, inset: 6, edge: trim, corner: { size: 86, draw: bagCorner, inset: 0 } };

/** The cards behind the how-to, the pause, the result and the game's own cards: till-roll receipts. */
export function paintCard(c: CanvasRenderingContext2D, w: number, h: number): void {
  receipt(c, 4, 2, w - 8, h - 8);
}

// ------------------------------------------------------------------ the HUD chips: price tags

export const HUD_SKIN: HudSkin = {
  pad: 10,
  font: LOBSTER,
  weight: '400',
  text: '#ffffff',
  caption: '#ffe08a',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const r = Math.min(12, h / 3);
    c.shadowColor = 'rgba(40,10,10,0.5)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = css(TEAL_DARK); c.beginPath(); c.roundRect(0, 2, w, h - 2, r); c.fill();
    c.shadowColor = 'transparent';
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, css(shade(TEAL, 0.25), 0.97)); g.addColorStop(0.6, css(TEAL, 0.97)); g.addColorStop(1, css(TEAL_DARK, 0.97));
    c.fillStyle = g; c.beginPath(); c.roundRect(0, 0, w, h - 3, r); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); c.roundRect(5, 3, w - 10, h * 0.3, h * 0.12); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = INK; c.beginPath(); c.roundRect(1, 1, w - 2, h - 4, r); c.stroke();
    c.lineWidth = 1.6; c.strokeStyle = css(CREAM, 0.85); c.setLineDash([5, 3]); c.beginPath(); c.roundRect(4.5, 4.5, w - 9, h - 11, Math.max(3, r - 4)); c.stroke(); c.setLineDash([]);
    // the tag's hole on its left edge
    c.fillStyle = 'rgba(20,40,40,0.6)'; c.beginPath(); c.arc(7.5, (h - 3) / 2, 2.6, 0, Math.PI * 2); c.fill();
    c.restore();
  },
};

// ------------------------------------------------------------------ the theme

export const MARKET_THEME: MenuTheme = {
  font: LOBSTER,
  fontScale: 1,
  playFont: true,
  palette: {
    primary: RED, secondary: TEAL, board: KRAFT_DARK, trim: SUN,
    label: '#ffffff', labelStroke: INK, muted: '#fff0dc', accent: '#ffe08a',
    heading: '#c2362c', body: '#2a1820', icon: 0xffffff, shade: 0x200a10,
  },
  logo: {
    fill: ['#ffffff', '#fff4d0', '#ffc84a', '#ff8a3a'],
    outline: INK,
    rim: '#ffffff',
    depth: css(RED_DARK),
    size: 136,
    emblem: { draw: marketEmblem, size: 236, overlap: 0.3 },
  },
  skin: marketPainter,
  frame: { border: MARKET_BORDER, notes: paintCard, vignette: 0.4, dim: 0.06 },
  overlays: { lose: '#c2362c', win: '#2a8a5a', adColor: 0x3aa84a, titles: ['loseHearts', 'winAll', 'finalDone'] },
  hud: HUD_SKIN,
  // the day-done card and the tutorial card in the orientation this run was given (read by the core at boot)
  get cards() { return screenCards(); },
  prebake: (scene) => { prebakeScreens(scene); prebakePlay(scene); },
};
