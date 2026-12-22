// Belt Works' menu theme (src/core/menu-theme.ts): a toy factory. Buttons are enamelled steel plates
// in the button's colour (orange for the main actions, indigo for the rest) on a dark back plate, a
// rivet in each corner and a thin hazard strip along the bottom of the big ones, a yellow rim when
// hovered or chosen; boards are riveted indigo steel panels with hazard tape across the corners;
// plates are lighter steel; the how-to, pause, result, level-clear and tutorial cards are work
// orders clipped to a steel clipboard. The screen edge is a hazard-striped rail with an orange cog
// in each corner. The logo's emblem is a big cog behind a conveyor carrying a box and a cog. HUD
// chips are indigo steel tags with an orange edge and two rivets. Display face: Saira Stencil One
// (SIL OFL, covers Turkish); body text stays Nunito. The menu itself is the core's: PLAY and the
// how-to; the level is picked after PLAY on the factory map (one place per choice).
import { type MenuTheme, type SkinPainter, type BorderStyle, type HudSkin } from '@core';
import { SAIRA_STENCIL_ONE } from '@core/fonts/saira-stencil-one';
import { prebakeScreens, screenCards } from './screens';
import { prebakePlay } from './hud';
import { INK, STEEL, STEEL_DARK, STEEL_LIGHT, ORANGE, ORANGE_DARK, SUN, css, shade, steel, hazard, rivet, workOrder, beltEmblem, cogCorner } from './paint';

// ------------------------------------------------------------------ the skin

export const factoryPainter: SkinPainter = (c, kind, w, h, o) => {
  const down = o.state === 'down', off = o.state === 'off', on = o.state === 'on', over = o.state === 'over';
  const base = off ? 0x8a8ca8 : o.color;
  c.save();
  if (kind === 'board' || kind === 'plate') {
    const board = kind === 'board';
    const r = board ? 18 : 12;
    c.save(); c.shadowColor = 'rgba(8,8,30,0.6)'; c.shadowBlur = board ? 18 : 8; c.shadowOffsetY = board ? 8 : 4;
    c.fillStyle = css(STEEL_DARK); c.beginPath(); c.roundRect(0, 3, w, h - 3, r); c.fill(); c.restore();
    steel(c, 0, 0, w, h - 5, r, board ? STEEL : STEEL_LIGHT, Math.round(w + h));
    if (board) {
      // an inner recessed panel and hazard tape across the corners
      c.fillStyle = 'rgba(16,16,50,0.25)'; c.beginPath(); c.roundRect(14, 14, w - 28, h - 33, r - 6); c.fill();
      c.lineWidth = 2; c.strokeStyle = 'rgba(200,204,255,0.25)'; c.stroke();
      const tw = Math.min(30, w * 0.05);
      for (const [x0, y0, x1, y1] of [[-8, 34, 34, -8], [w - 34, -8, w + 8, 34], [-8, h - 44, 34, h - 2], [w - 34, h - 2, w + 8, h - 44]]) {
        c.save();
        const a = Math.atan2(y1 - y0, x1 - x0), len = Math.hypot(x1 - x0, y1 - y0);
        c.translate(x0, y0); c.rotate(a);
        hazard(c, 0, -tw / 2, len, tw, tw * 0.6);
        c.restore();
      }
      for (const [x, y] of [[26, h / 2 - 3], [w - 26, h / 2 - 3]]) rivet(c, x, y, 5);
    } else {
      for (const [x, y] of [[10, 10], [w - 10, 10], [10, h - 15], [w - 10, h - 15]]) rivet(c, x, y, 3);
    }
    c.lineWidth = 3; c.strokeStyle = INK; c.beginPath(); c.roundRect(1.5, 1.5, w - 3, h - 8, r); c.stroke();
    c.restore();
    return;
  }
  if (kind === 'track') {
    c.fillStyle = css(shade(STEEL_DARK, -0.25), 0.94); c.beginPath(); c.roundRect(0, 0, w, h, h / 2); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
    c.fillStyle = 'rgba(0,0,20,0.3)'; c.beginPath(); c.roundRect(3, 3, w - 6, h * 0.35, h / 3); c.fill();
    c.restore();
    return;
  }
  // buttons and round knobs: an enamelled plate on a darker back plate
  const lip = kind === 'round' ? 6 : Math.min(8, h * 0.13);
  const dy = down ? lip - 2 : 0;
  const rad = kind === 'round' ? Math.min(w, h) / 2 : Math.min((h - lip) / 2.6, 14);
  const shape = (yy: number, inset = 0) => {
    const p = new Path2D();
    if (kind === 'round') p.ellipse(w / 2, yy + (h - lip) / 2, w / 2 - inset, (h - lip) / 2 - inset, 0, 0, Math.PI * 2);
    else p.roundRect(inset, yy + inset, w - inset * 2, h - lip - inset * 2, Math.max(2, rad - inset));
    return p;
  };
  if (over || on) { c.save(); c.shadowColor = css(SUN); c.shadowBlur = over ? 20 : 14; c.fillStyle = css(SUN); c.fill(shape(dy)); c.restore(); }
  c.save(); c.shadowColor = 'rgba(8,8,30,0.55)'; c.shadowBlur = down ? 3 : 10; c.shadowOffsetY = down ? 1 : 5;
  c.fillStyle = css(shade(base, -0.5)); c.fill(shape(lip)); c.restore();
  c.lineWidth = 3; c.strokeStyle = INK; c.stroke(shape(lip));
  const face = shape(dy);
  c.save(); c.clip(face);
  const g = c.createLinearGradient(0, dy, 0, dy + h - lip);
  g.addColorStop(0, css(shade(base, 0.3))); g.addColorStop(0.5, css(base)); g.addColorStop(1, css(shade(base, -0.2)));
  c.fillStyle = g; c.fillRect(0, dy, w, h - lip);
  c.fillStyle = 'rgba(255,255,255,0.26)'; c.fillRect(0, dy, w, (h - lip) * 0.18);
  // a thin hazard strip along the bottom of a big button
  if (kind !== 'round' && h >= 56 && w >= 150) hazard(c, 0, dy + h - lip - 9, w, 9, 9);
  c.restore();
  c.lineWidth = 3; c.strokeStyle = INK; c.stroke(face);
  if (h >= 40) { c.lineWidth = 1.6; c.strokeStyle = off ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.55)'; c.stroke(shape(dy, 5)); }
  if (over || on) { c.lineWidth = 3; c.strokeStyle = css(SUN); c.save(); c.clip(face); c.stroke(face); c.restore(); }
  if (kind !== 'round' && h >= 48 && w >= 110) for (const [x, y] of [[11, dy + 11], [w - 11, dy + 11]]) rivet(c, x, y, 3.2);
  c.restore();
};

// ------------------------------------------------------------------ the frame: a hazard-striped rail, cogs in the corners

function rail(c: CanvasRenderingContext2D, len: number, thick: number): void {
  c.save();
  c.beginPath(); c.roundRect(0, 1, len, thick - 2, 3); c.clip();
  hazard(c, 0, 0, len, thick, thick * 1.1);
  c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(0, 1, len, thick * 0.28);
  c.restore();
  c.lineWidth = 2; c.strokeStyle = INK; c.beginPath(); c.roundRect(0, 1, len, thick - 2, 3); c.stroke();
}

export const FACTORY_BORDER: BorderStyle = { thick: 10, inset: 6, edge: rail, corner: { size: 72, draw: cogCorner, inset: 0 } };

/** The cards behind the how-to, the pause, the result and the game's own cards: work orders on a clipboard. */
export function paintCard(c: CanvasRenderingContext2D, w: number, h: number): void {
  workOrder(c, 4, 2, w - 8, h - 8);
}

/** The menu's how-to card: the same work order with a slim clip, so the heading near its top stays clear. */
export function paintNotes(c: CanvasRenderingContext2D, w: number, h: number): void {
  workOrder(c, 4, 2, w - 8, h - 8, true);
}

// ------------------------------------------------------------------ the HUD chips: steel tags

export const HUD_SKIN: HudSkin = {
  pad: 10,
  font: SAIRA_STENCIL_ONE,
  weight: '400',
  text: '#ffffff',
  caption: '#ffd27a',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const r = Math.min(10, h / 3);
    c.shadowColor = 'rgba(8,8,30,0.55)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = css(ORANGE_DARK); c.beginPath(); c.roundRect(0, 2, w, h - 2, r); c.fill();
    c.shadowColor = 'transparent';
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, css(shade(STEEL, 0.25), 0.97)); g.addColorStop(0.6, css(STEEL, 0.97)); g.addColorStop(1, css(STEEL_DARK, 0.97));
    c.fillStyle = g; c.beginPath(); c.roundRect(0, 0, w, h - 4, r); c.fill();
    // the orange edge along the bottom
    c.fillStyle = css(ORANGE); c.fillRect(r * 0.6, h - 8, w - r * 1.2, 3);
    c.fillStyle = 'rgba(255,255,255,0.2)'; c.beginPath(); c.roundRect(5, 3, w - 10, h * 0.28, h * 0.1); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = INK; c.beginPath(); c.roundRect(1, 1, w - 2, h - 5, r); c.stroke();
    rivet(c, 7.5, (h - 4) / 2, 2.6);
    rivet(c, w - 7.5, (h - 4) / 2, 2.6);
    c.restore();
  },
};

// ------------------------------------------------------------------ the theme

export const FACTORY_THEME: MenuTheme = {
  font: SAIRA_STENCIL_ONE,
  fontScale: 1,
  playFont: true,
  palette: {
    primary: ORANGE, secondary: STEEL, board: STEEL_DARK, trim: SUN,
    label: '#ffffff', labelStroke: INK, muted: '#e4e6ff', accent: '#ffd27a',
    heading: '#c25a10', body: '#1a1a36', icon: 0xffffff, shade: 0x0c0c24,
  },
  logo: {
    fill: ['#ffffff', '#fff2c8', '#ffc24a', '#f08a1e'],
    outline: INK,
    rim: '#ffffff',
    depth: css(STEEL_DARK),
    size: 132,
    emblem: { draw: beltEmblem, size: 240, overlap: 0.3 },
  },
  skin: factoryPainter,
  frame: { border: FACTORY_BORDER, notes: paintNotes, vignette: 0.45, dim: 0.08 },
  overlays: { card: paintCard, lose: '#c23a2a', win: '#2a8a4a', adColor: 0x34b05a, titles: ['loseHearts', 'winAll', 'finalDone'] },
  hud: HUD_SKIN,
  // the level-clear card and the tutorial cards in the orientation this run was given (read by the core at boot)
  get cards() { return screenCards(); },
  prebake: (scene) => { prebakeScreens(scene); prebakePlay(scene); },
};

export { ORANGE, STEEL };
