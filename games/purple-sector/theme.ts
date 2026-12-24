// Purple Sector's menu theme (src/core/menu-theme.ts): a timing wall. Panels are dark carbon with cut
// corners and the three sector colours along the top; buttons lean forward, purple for the main one;
// the how-to, pause, result and the game's own cards are the same panels. The screen edge is a purple
// and white kerb. The logo's emblem is a stopwatch ring of three sectors with a car coming out of it.
// HUD chips are small carbon plates with a purple hairline. Display face: Exo 2 ExtraBold Italic
// (SIL OFL, covers Turkish). The menu itself is the core's: PLAY, the difficulty, the steering and the
// how-to; mode, team, circuit and driving aids are picked after PLAY (one place per choice).
import { STEERING_PIECES, net, prebakeQuickChat, type BorderStyle, type HudSkin, type MenuTheme, type SkinPainter } from '@core';
import { EXO_2 } from '@core/fonts/exo-2';
import { CARBON, CARBON_UP, GREEN, INK, LILAC, PURPLE, SLATE, css, cutRect, emblem, kerb, kerbCorner, lean, panel, plate, sectorStrip, shade, weave } from './paint';
import { CHAT_SIZE, prebakePlay } from './hud';
import { prebakeScreens, screenCards } from './screens';

const painter: SkinPainter = (c, kind, w, h, o) => {
  const down = o.state === 'down', off = o.state === 'off', on = o.state === 'on', over = o.state === 'over';
  c.save();
  if (kind === 'board') { panel(c, 0, 0, w, h - 4, { strip: true, base: o.color === CARBON_UP ? CARBON_UP : CARBON }); c.restore(); return; }
  if (kind === 'track') {
    c.fillStyle = css(0x08060e, 0.94); c.fill(lean(0, 0, w, h, Math.min(12, h * 0.22), 4)); c.lineWidth = 2; c.strokeStyle = 'rgba(199,155,255,0.45)'; c.stroke(lean(1, 1, w - 2, h - 2, Math.min(12, h * 0.22), 4)); c.restore(); return;
  }
  if (kind === 'plate') {
    // a tile: a dark plate with its colour down the left side, lit all round when chosen
    const dy = down ? 2 : 0, col = off ? 0x5a5468 : o.color, p = cutRect(0, dy, w, h - 4, Math.min(16, h * 0.2));
    if (over || on) { c.save(); c.shadowColor = css(on ? col : LILAC, 0.95); c.shadowBlur = 14; c.fillStyle = css(col); c.fill(p); c.restore(); }
    c.save(); c.shadowColor = 'rgba(3,0,12,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 4; c.fillStyle = INK; c.fill(p); c.restore();
    c.save(); c.clip(p); const g = c.createLinearGradient(0, dy, 0, dy + h); const b = on ? shade(col, -0.52) : over ? shade(CARBON_UP, 0.12) : CARBON_UP;
    g.addColorStop(0, css(shade(b, 0.12))); g.addColorStop(1, css(shade(b, -0.32))); c.fillStyle = g; c.fillRect(0, dy, w, h); weave(c, 0, dy, w, h, 0.02);
    c.fillStyle = css(col); c.fillRect(0, dy, 5, h); c.restore();
    c.lineWidth = on || over ? 3 : 2; c.strokeStyle = on ? css(shade(col, 0.25)) : over ? css(LILAC) : 'rgba(199,155,255,0.3)'; c.stroke(cutRect(1.5, dy + 1.5, w - 3, h - 7, Math.min(16, h * 0.2))); c.restore(); return;
  }
  const base = off ? 0x5a5468 : o.color, lip = kind === 'round' ? 5 : Math.min(7, h * 0.1), dy = down ? lip - 1 : 0, fh = h - lip, sk = Math.min(18, h * 0.24);
  const shape = (y: number, inset = 0): Path2D => { if (kind !== 'round') return lean(inset, y + inset, w - inset * 2, fh - inset * 2, sk, 7 - inset * 0.5); const p = new Path2D(); p.ellipse(w / 2, y + fh / 2, w / 2 - inset, fh / 2 - inset, 0, 0, 7); return p; };
  if (over || on) { c.save(); c.shadowColor = css(on ? 0xffffff : LILAC, 0.9); c.shadowBlur = over ? 20 : 14; c.fillStyle = css(base); c.fill(shape(dy)); c.restore(); }
  c.save(); c.shadowColor = 'rgba(3,0,12,0.6)'; c.shadowBlur = down ? 3 : 9; c.shadowOffsetY = down ? 1 : 4; c.fillStyle = css(shade(base, -0.55)); c.fill(shape(lip)); c.restore();
  const f = shape(dy); c.save(); c.clip(f);
  const g = c.createLinearGradient(0, dy, 0, dy + fh); g.addColorStop(0, css(shade(base, over ? 0.42 : 0.26))); g.addColorStop(0.48, css(shade(base, over ? 0.16 : 0.02))); g.addColorStop(0.5, css(shade(base, over ? 0.06 : -0.08))); g.addColorStop(1, css(shade(base, -0.24))); c.fillStyle = g; c.fillRect(0, dy, w, fh);
  if (kind === 'button' && w >= 150 && h >= 48) {
    // two speed marks at the trailing end and the sector strip along the foot
    c.fillStyle = 'rgba(255,255,255,0.2)'; for (const q of [0, 1]) c.fill(lean(10 + sk * 0.2 + q * 13, dy + 9, sk * 0.9 + 7, fh - 18, sk * 0.86, 1));
    if (h >= 66) sectorStrip(c, w * 0.3, dy + fh - 8, w * 0.42, 4);
  }
  c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(0, dy, w, 2.5); c.restore();
  c.lineWidth = 2.5; c.strokeStyle = on || over ? '#ffffff' : off ? 'rgba(255,255,255,0.25)' : css(shade(base, 0.5), 0.9); c.stroke(shape(dy, 1)); c.restore();
};

export const BORDER: BorderStyle = { thick: 10, inset: 6, edge: kerb, corner: { size: 62, draw: kerbCorner, inset: 0 } };
export const paintCard = (c: CanvasRenderingContext2D, w: number, h: number): void => panel(c, 3, 2, w - 6, h - 8, { cut: 28, strip: true, alpha: 0.95 });

export const HUD_SKIN: HudSkin = { pad: 9, font: EXO_2, weight: '800', text: '#ffffff', caption: '#c79bff', chip: (c, w, h, pad) => plate(c, pad, pad, w, h) };

export const TIMING_THEME: MenuTheme = {
  font: EXO_2,
  fontScale: 0.98,
  playFont: true,
  palette: {
    primary: PURPLE, secondary: SLATE, board: CARBON, trim: LILAC,
    label: '#ffffff', labelStroke: INK, muted: '#cfc3ea', accent: '#ffd95a',
    heading: '#d3b0ff', body: '#ece6fb', icon: 0xffffff, shade: 0x0b0716,
  },
  logo: {
    fill: ['#ffffff', '#f0e4ff', '#c993ff', '#8a3ff0'],
    outline: INK, rim: '#a865ff', depth: '#43148f', size: 138, upper: true, lineHeight: 0.86,
    emblem: { draw: emblem, size: 270, overlap: 0.24 },
  },
  skin: painter,
  pieces: [...STEERING_PIECES],
  frame: { border: BORDER, notes: paintCard, vignette: 0.42, dim: 0.1 },
  overlays: { card: paintCard, ink: '#ece6fb', lose: '#e4d5ff', win: '#ffd95a', adColor: GREEN, titles: ['endChampion', 'endSeason', 'endWin', 'endPodium', 'endRace', 'endOut', 'endPurple', 'endTrial'] },
  hud: HUD_SKIN,
  get cards() { return screenCards(); },
  prebake: (scene) => { prebakePlay(scene); prebakeScreens(scene); if (net.active) prebakeQuickChat(scene, CHAT_SIZE); },
};
