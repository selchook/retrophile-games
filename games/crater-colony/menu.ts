// Crater Colony's menu theme (src/core/menu-theme.ts): a moon colony's hull. Buttons are brushed hull
// plates in the button's colour (signal orange for the main actions, teal for the rest) with a rivet
// at each end and the colony's cyan light strip along the bottom edge, lit when hovered or chosen;
// boards are dark navy hull panels with seams, rows of rivets and a light strip across the top; the
// how-to, pause and result cards are pale steel panels with a smoked window band. Each screen corner
// holds a riveted hull bracket with a cyan lamp, joined by thin lit rails along the edges. The logo's
// emblem is a domed habitat in a crater under a ringed planet. HUD chips are smoked navy glass with a
// cyan rim. Display face: Audiowide (SIL OFL, covers Turkish); body text stays Nunito. The menu
// itself is the core's: PLAY, Easy / Normal and the how-to; the sector is picked after PLAY on the
// sector map (one place per choice).
import { shadeColor, type MenuTheme, type SkinPainter, type BorderStyle, type HudSkin } from '@core';
import { AUDIOWIDE } from '@core/fonts/audiowide';
import '@core/fonts/audiowide-plain-zero';
import { prebakeScreens, screenCards } from './screens';
import { prebakePlay } from './hud';
import { INK, HULL, HULL_DARK, NAVY, CYAN, ORANGE, TEAL, GREEN, css, brushed, rivet, lightStrip, seams, colonyEmblem } from './paint';

// ------------------------------------------------------------------ the skin

export const hullPainter: SkinPainter = (c, kind, w, h, o) => {
  const down = o.state === 'down', off = o.state === 'off', on = o.state === 'on', over = o.state === 'over';
  const base = off ? 0x5a6274 : o.color;
  c.save();
  if (kind === 'board' || kind === 'plate') {
    const board = kind === 'board';
    c.save(); c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 20; c.shadowOffsetY = 10;
    c.fillStyle = css(NAVY); c.beginPath(); c.roundRect(0, 4, w, h - 4, 16); c.fill(); c.restore();
    c.save(); c.beginPath(); c.roundRect(0, 4, w, h - 4, 16); c.clip();
    brushed(c, 0, 4, w, h - 4, board ? HULL_DARK : shadeColor(HULL_DARK, 0.08), o.seed + w * 7 + h);
    seams(c, 0, 4, w, h - 4, o.seed + 5, board ? 150 : 90);
    // a slightly lighter inner field
    c.fillStyle = 'rgba(120,170,220,0.07)'; c.beginPath(); c.roundRect(16, board ? 44 : 14, w - 32, h - (board ? 64 : 30), 12); c.fill();
    c.restore();
    c.lineWidth = 3; c.strokeStyle = INK; c.beginPath(); c.roundRect(1.5, 5.5, w - 3, h - 7, 15); c.stroke();
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(160,210,255,0.35)'; c.beginPath(); c.roundRect(5, 9, w - 10, h - 15, 12); c.stroke();
    if (board) {
      lightStrip(c, 26, 16, w - 52, 10);
      for (let x = 22; x < w - 10; x += 44) { rivet(c, x, h - 12, 3.2); }
      for (const [x, y] of [[13, 18], [w - 13, 18]] as [number, number][]) rivet(c, x, y, 4.5);
    } else {
      for (const [x, y] of [[10, 13], [w - 10, 13], [10, h - 10], [w - 10, h - 10]] as [number, number][]) rivet(c, x, y, 3.4);
    }
    c.restore();
    return;
  }
  if (kind === 'track') {
    c.fillStyle = 'rgba(6,12,24,0.75)'; c.beginPath(); c.roundRect(0, 0, w, h, h / 2); c.fill();
    c.lineWidth = 2; c.strokeStyle = css(CYAN, 0.8); c.stroke();
    c.restore();
    return;
  }
  const lip = kind === 'round' ? 6 : Math.min(8, h * 0.14);
  const dy = down ? lip - 1 : 0;
  const rad = kind === 'round' ? Math.min(w, h) / 2 : Math.min(h / 3, 12);
  const shape = (yy: number) => { const p = new Path2D(); if (kind === 'round') p.ellipse(w / 2, yy + (h - lip) / 2, w / 2, (h - lip) / 2, 0, 0, Math.PI * 2); else p.roundRect(0, yy, w, h - lip, rad); return p; };
  // the colony's cyan glow when hovered or chosen
  if (over || on) { c.save(); c.shadowColor = on ? 'rgba(255,200,90,1)' : 'rgba(90,230,255,1)'; c.shadowBlur = over ? 18 : 14; c.fillStyle = css(on ? 0xffd070 : CYAN); c.fill(shape(dy)); c.restore(); }
  // the dark underside
  c.save(); c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = down ? 3 : 9; c.shadowOffsetY = down ? 1 : 5;
  c.fillStyle = css(shadeColor(base, -0.55)); c.fill(shape(lip)); c.restore();
  c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(shape(lip));
  // the brushed face
  const face = shape(dy);
  c.save(); c.clip(face);
  brushed(c, 0, dy, w, h - lip, base, o.seed + w * 3 + h);
  c.fillStyle = 'rgba(255,255,255,0.18)';
  if (kind === 'round') { c.beginPath(); c.ellipse(w / 2, dy + h * 0.24, w * 0.3, h * 0.11, 0, 0, Math.PI * 2); c.fill(); }
  else { c.beginPath(); c.roundRect(5, dy + 3, w - 10, (h - lip) * 0.36, Math.max(2, rad - 4)); c.fill(); }
  c.restore();
  c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(face);
  if (kind !== 'round' && h >= 40 && w >= 90) {
    // rivets at the ends and the light strip along the bottom
    rivet(c, 11, dy + (h - lip) / 2, 3.2); rivet(c, w - 11, dy + (h - lip) / 2, 3.2);
    lightStrip(c, 22, dy + h - lip - 10, w - 44, 6, over || on ? 1 : 0.35, on ? 0xffd070 : CYAN);
  }
  if (over || on) { c.lineWidth = 2.5; c.strokeStyle = on ? '#ffd070' : css(CYAN); c.stroke(face); }
  c.restore();
};

// ------------------------------------------------------------------ the frame: hull brackets and lit rails

function cornerBracket(c: CanvasRenderingContext2D, s: number): void {
  const u = s / 100;
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 8 * u; c.shadowOffsetY = 3 * u;
  const p = new Path2D();
  p.moveTo(4 * u, 4 * u); p.lineTo(86 * u, 4 * u); p.lineTo(86 * u, 20 * u); p.lineTo(30 * u, 20 * u); p.lineTo(20 * u, 30 * u); p.lineTo(20 * u, 86 * u); p.lineTo(4 * u, 86 * u); p.closePath();
  c.fillStyle = css(HULL_DARK); c.fill(p);
  c.restore();
  c.save(); c.clip(p); brushed(c, 0, 0, s, s, 0x3a4860, 7); c.restore();
  c.lineWidth = 2.2 * u; c.strokeStyle = INK; c.stroke(p);
  c.lineWidth = 1.2 * u; c.strokeStyle = 'rgba(160,210,255,0.4)';
  c.beginPath(); c.moveTo(8 * u, 82 * u); c.lineTo(8 * u, 8 * u); c.lineTo(82 * u, 8 * u); c.stroke();
  for (const [x, y] of [[74, 12], [12, 74], [40, 12], [12, 40]] as [number, number][]) rivet(c, x * u, y * u, 2.6 * u);
  // the lamp
  c.save(); c.shadowColor = css(CYAN); c.shadowBlur = 12 * u;
  c.fillStyle = css(CYAN); c.beginPath(); c.arc(13 * u, 13 * u, 4.5 * u, 0, Math.PI * 2); c.fill(); c.restore();
  c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.arc(12 * u, 12 * u, 1.6 * u, 0, Math.PI * 2); c.fill();
  c.restore();
}

function edgeRail(c: CanvasRenderingContext2D, len: number, thick: number): void {
  c.save();
  c.fillStyle = 'rgba(10,18,32,0.75)'; c.fillRect(0, 0, len, thick);
  c.fillStyle = 'rgba(160,210,255,0.35)'; c.fillRect(0, thick - 1.5, len, 1.5);
  c.shadowColor = css(CYAN, 0.9); c.shadowBlur = 6;
  c.fillStyle = css(CYAN, 0.75); c.fillRect(0, thick * 0.38, len, 2);
  c.restore();
}

export const HULL_BORDER: BorderStyle = { thick: 7, inset: 4, edge: edgeRail, corner: { size: 92, draw: cornerBracket, inset: 2 } };

// ------------------------------------------------------------------ the cards

/** The cards behind the how-to, the pause and the result: a pale steel panel with a window band. */
export function paintCard(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 18; c.shadowOffsetY = 8;
  c.fillStyle = css(HULL); c.beginPath(); c.roundRect(0, 6, w, h - 6, 16); c.fill();
  c.restore();
  c.save(); c.beginPath(); c.roundRect(0, 6, w, h - 6, 16); c.clip();
  brushed(c, 0, 6, w, h - 6, 0xdde4ec, w * 3 + h);
  const g = c.createRadialGradient(w / 2, h * 0.35, 10, w / 2, h * 0.4, Math.max(w, h) * 0.75);
  g.addColorStop(0, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(40,70,110,0.16)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.restore();
  lightStrip(c, 22, 14, w - 44, 8);
  c.lineWidth = 3; c.strokeStyle = INK; c.beginPath(); c.roundRect(1.5, 7.5, w - 3, h - 9, 15); c.stroke();
  for (const [x, y] of [[12, 18], [w - 12, 18], [12, h - 12], [w - 12, h - 12]] as [number, number][]) rivet(c, x, y, 3.6);
}

// ------------------------------------------------------------------ the HUD chips

export const HUD_SKIN: HudSkin = {
  pad: 10,
  font: AUDIOWIDE,
  weight: '400',
  text: '#eaf8ff',
  caption: '#7fe8ff',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(34,52,80,0.9)'); g.addColorStop(1, 'rgba(12,20,36,0.9)');
    c.fillStyle = g; c.beginPath(); c.roundRect(0, 0, w, h, Math.min(14, h / 2.4)); c.fill();
    c.shadowColor = 'transparent';
    c.fillStyle = 'rgba(150,220,255,0.10)'; c.beginPath(); c.roundRect(3, 3, w - 6, h * 0.42, Math.min(10, h / 3)); c.fill();
    c.lineWidth = 2; c.strokeStyle = css(CYAN, 0.8); c.beginPath(); c.roundRect(1, 1, w - 2, h - 2, Math.min(14, h / 2.4)); c.stroke();
    c.restore();
  },
};

// ------------------------------------------------------------------ the theme

export const COLONY_THEME: MenuTheme = {
  font: AUDIOWIDE,
  fontScale: 0.86,
  palette: {
    primary: ORANGE, secondary: TEAL, board: HULL_DARK, trim: CYAN,
    label: '#ffffff', labelStroke: INK, muted: '#a8c4dc', accent: '#7fe8ff',
    heading: '#0d4f6e', body: '#14202f', icon: 0xeaf8ff, shade: 0x03060c,
  },
  logo: {
    fill: ['#ffffff', '#c8f6ff', '#5fd8f0', '#2a8ea6'],
    outline: INK,
    rim: '#e8fbff',
    depth: '#0d2a40',
    size: 124,
    emblem: { draw: colonyEmblem, size: 250, overlap: 0.3 },
  },
  skin: hullPainter,
  frame: { border: HULL_BORDER, notes: paintCard, vignette: 0.55, dim: 0.18 },
  overlays: { lose: '#c8402e', win: '#1a7aa0', adColor: GREEN, titles: ['loseDeck', 'loseRoom', 'winAll', 'runDone', 'finalDone'] },
  hud: HUD_SKIN,
  // the sector-clear card in the orientation this run was given (read by the core at boot)
  get cards() { return screenCards(); },
  prebake: (scene) => { prebakeScreens(scene); prebakePlay(scene); },
};
