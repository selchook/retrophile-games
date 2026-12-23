// Making Waves' menu theme (src/core/menu-theme.ts): a regatta pontoon. Boards are navy boat planks
// with a rope rail; buttons are painted in coral or ocean blue with a white wave along the foot and a
// yellow glow when hovered or chosen; the how-to, pause, result and the game's own cards are stitched
// sailcloth laced to a rope. The screen edge is a red and white mooring rope with a lifebuoy in each
// corner. The logo's emblem is a lifebuoy with a speedboat leaping out of it. HUD chips are navy tags
// with a wave along the foot. Display face: Sansita Swashed (SIL OFL, covers Turkish). The menu itself
// is the core's: PLAY, the difficulty, the steering and the how-to; harbour and boat are picked after
// PLAY (one place per choice).
import { STEERING_PIECES, type BorderStyle, type HudSkin, type MenuTheme, type SkinPainter } from '@core';
import { SANSITA_SWASHED } from '@core/fonts/sansita-swashed';
import { CORAL, INK, NAVY, NAVY_DARK, OCEAN, SUN, buoyCorner, css, planks, rope, sailcloth, shade, waveEmblem, waves } from './paint';
import { prebakeScreens, screenCards } from './screens';
import { prebakePlay } from './hud';

const painter: SkinPainter = (c, kind, w, h, o) => {
  const down = o.state === 'down', off = o.state === 'off', on = o.state === 'on', over = o.state === 'over';
  const base = off ? 0x8fa3b5 : o.color;
  c.save();
  if (kind === 'board' || kind === 'plate') {
    const board = kind === 'board', r = board ? 22 : 13;
    c.save(); c.shadowColor = 'rgba(2,14,34,0.6)'; c.shadowBlur = board ? 18 : 8; c.shadowOffsetY = board ? 8 : 4;
    c.fillStyle = css(NAVY_DARK); c.beginPath(); c.roundRect(0, 3, w, h - 3, r); c.fill(); c.restore();
    planks(c, 0, 0, w, h - 5, r, board ? NAVY : shade(NAVY, 0.16));
    if (board) {
      c.save(); c.beginPath(); c.roundRect(0, 0, w, h - 5, r); c.clip();
      waves(c, -20, h - 46, w + 60, 46, 62, 'rgba(95,208,255,0.16)'); waves(c, 0, h - 28, w + 60, 28, 46, 'rgba(95,208,255,0.2)');
      c.restore();
      const m = 11, t = 9;
      rope(c, r, m, w - r, m, t); rope(c, r, h - 5 - m, w - r, h - 5 - m, t); rope(c, m, r, m, h - 5 - r, t); rope(c, w - m, r, w - m, h - 5 - r, t);
      for (const [x, y] of [[r - 4, r - 4], [w - r + 4, r - 4], [r - 4, h - r - 1], [w - r + 4, h - r - 1]]) { c.fillStyle = INK; c.beginPath(); c.arc(x, y, 12, 0, 6.3); c.fill(); c.fillStyle = '#d9a63a'; c.beginPath(); c.arc(x, y, 9.5, 0, 6.3); c.fill(); c.fillStyle = '#fff0b8'; c.beginPath(); c.arc(x - 2.5, y - 2.5, 3.4, 0, 6.3); c.fill(); }
    }
    c.lineWidth = 3; c.strokeStyle = INK; c.beginPath(); c.roundRect(1.5, 1.5, w - 3, h - 8, r); c.stroke();
    c.restore();
    return;
  }
  if (kind === 'track') {
    c.fillStyle = css(shade(NAVY_DARK, -0.2), 0.94); c.beginPath(); c.roundRect(0, 0, w, h, h / 2); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
    c.fillStyle = 'rgba(0,0,20,0.3)'; c.beginPath(); c.roundRect(3, 3, w - 6, h * 0.35, h / 3); c.fill();
    c.restore();
    return;
  }
  const lip = kind === 'round' ? 6 : Math.min(8, h * 0.13), dy = down ? lip - 2 : 0;
  const rad = kind === 'round' ? Math.min(w, h) / 2 : Math.min((h - lip) / 2, 24);
  const shape = (yy: number, inset = 0): Path2D => {
    const p = new Path2D();
    if (kind === 'round') p.ellipse(w / 2, yy + (h - lip) / 2, w / 2 - inset, (h - lip) / 2 - inset, 0, 0, Math.PI * 2);
    else p.roundRect(inset, yy + inset, w - inset * 2, h - lip - inset * 2, Math.max(2, rad - inset));
    return p;
  };
  if (over || on) { c.save(); c.shadowColor = css(SUN); c.shadowBlur = over ? 20 : 14; c.fillStyle = css(SUN); c.fill(shape(dy)); c.restore(); }
  c.save(); c.shadowColor = 'rgba(2,14,34,0.55)'; c.shadowBlur = down ? 3 : 10; c.shadowOffsetY = down ? 1 : 5; c.fillStyle = css(shade(base, -0.45)); c.fill(shape(lip)); c.restore();
  c.lineWidth = 3; c.strokeStyle = INK; c.stroke(shape(lip));
  const face = shape(dy), fh = h - lip;
  c.save(); c.clip(face);
  const g = c.createLinearGradient(0, dy, 0, dy + fh);
  g.addColorStop(0, css(shade(base, 0.28))); g.addColorStop(0.5, css(base)); g.addColorStop(1, css(shade(base, -0.16)));
  c.fillStyle = g; c.fillRect(0, dy, w, fh);
  c.fillStyle = 'rgba(255,255,255,0.28)'; c.beginPath(); c.ellipse(w / 2, dy - fh * 0.12, w * 0.62, fh * 0.42, 0, 0, 6.3); c.fill();
  if (kind !== 'round' && h >= 48 && w >= 110) { waves(c, -8, dy + fh * 0.74, w + 40, fh * 0.3, 34, 'rgba(255,255,255,0.3)'); waves(c, -24, dy + fh * 0.84, w + 60, fh * 0.2, 28, 'rgba(255,255,255,0.55)'); }
  c.restore();
  c.lineWidth = 3; c.strokeStyle = INK; c.stroke(face);
  if (h >= 40) { c.lineWidth = 2; c.strokeStyle = off ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.75)'; c.stroke(shape(dy, 3.5)); }
  if (over || on) { c.lineWidth = 3.5; c.strokeStyle = css(SUN); c.save(); c.clip(face); c.stroke(face); c.restore(); }
  c.restore();
};

/** The frame: a red and white mooring rope, a lifebuoy in each corner. */
function mooring(c: CanvasRenderingContext2D, len: number, thick: number): void {
  c.save();
  c.fillStyle = INK; c.beginPath(); c.roundRect(0, 0, len, thick, thick / 2); c.fill();
  c.beginPath(); c.roundRect(0, 1.5, len, thick - 3, thick / 2); c.clip();
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, len, thick);
  c.fillStyle = css(CORAL);
  for (let x = -thick; x < len + thick; x += thick * 4) { c.beginPath(); c.moveTo(x, thick); c.lineTo(x + thick * 2, thick); c.lineTo(x + thick * 2.7, 0); c.lineTo(x + thick * 0.7, 0); c.fill(); }
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(0, 1.5, len, thick * 0.28);
  c.fillStyle = 'rgba(0,20,50,0.22)'; c.fillRect(0, thick * 0.68, len, thick * 0.3);
  c.restore();
}
export const BORDER: BorderStyle = { thick: 11, inset: 6, edge: mooring, corner: { size: 66, draw: buoyCorner, inset: 0 } };

export const paintCard = (c: CanvasRenderingContext2D, w: number, h: number): void => sailcloth(c, 4, 2, w - 8, h - 6);
export const paintNotes = (c: CanvasRenderingContext2D, w: number, h: number): void => sailcloth(c, 4, 2, w - 8, h - 6, true);

export const HUD_SKIN: HudSkin = {
  pad: 10,
  font: SANSITA_SWASHED,
  weight: '900',
  text: '#ffffff',
  caption: '#9fe4ff',
  chip: (c, w, h, pad) => {
    c.save(); c.translate(pad, pad);
    const r = Math.min(20, h / 2);
    c.shadowColor = 'rgba(2,14,34,0.55)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = INK; c.beginPath(); c.roundRect(0, 0, w, h, r); c.fill();
    c.shadowColor = 'transparent';
    c.save(); c.beginPath(); c.roundRect(2, 2, w - 4, h - 4, r - 2); c.clip();
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, css(shade(NAVY, 0.22), 0.96)); g.addColorStop(1, css(NAVY_DARK, 0.96));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.14)'; c.fillRect(0, 0, w, Math.min(h * 0.4, 20));
    // the foot: a plain light band in the middle run (chips stretch there), it reads as water
    c.fillStyle = css(0x5fd0ff, 0.9); c.fillRect(0, h - 6, w, 6); c.fillStyle = css(CORAL); c.fillRect(0, h - 3.5, w, 4);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.75)'; c.beginPath(); c.roundRect(2.5, 2.5, w - 5, h - 5, r - 2); c.stroke();
    c.restore();
  },
};

export const REGATTA_THEME: MenuTheme = {
  font: SANSITA_SWASHED,
  fontScale: 1.02,
  playFont: true,
  palette: {
    primary: CORAL, secondary: OCEAN, board: NAVY, trim: SUN,
    label: '#ffffff', labelStroke: INK, muted: '#d5efff', accent: '#ffe07a',
    heading: '#d23f22', body: '#12304e', icon: 0xffffff, shade: 0x04182e,
  },
  logo: {
    fill: ['#ffffff', '#dff6ff', '#7fdcff', '#1f9be0'],
    outline: INK,
    rim: '#ffffff',
    depth: '#c43a22',
    size: 136,
    emblem: { draw: waveEmblem, size: 250, overlap: 0.3 },
  },
  skin: painter,
  pieces: [...STEERING_PIECES],
  frame: { border: BORDER, notes: paintNotes, vignette: 0.32, dim: 0.04 },
  overlays: { card: paintCard, lose: '#1f6fae', win: '#d23f22', adColor: 0x2fae6a, titles: ['cChampion', 'cSecond', 'cThird', 'cRest'] },
  hud: HUD_SKIN,
  get cards() { return screenCards(); },
  prebake: (scene) => { prebakeScreens(scene); prebakePlay(scene); },
};
