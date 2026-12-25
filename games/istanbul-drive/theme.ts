// Istanbul Drive's menu theme (src/core/menu-theme.ts): the dashboard of a grand old car. Panels are stitched leather
// in a walnut frame with chrome hairlines, buttons enamelled push-buttons in chrome rings; the how-to, the pause, the
// result and the game's own cards are the same panels; the screen's edge is a chrome bumper strip. The logo is a
// chrome badge in script over an enamel emblem of the coast road at sunset. HUD chips are smoked glass in chrome.
// Display face: Sansita Swashed Black (SIL OFL, covers Turkish).
import { STEERING_PIECES, type BorderStyle, type HudSkin, type MenuTheme, type SkinPainter } from '@core';
import { SANSITA_SWASHED } from '@core/fonts/sansita-swashed';
import { GREEN, INK, LEATHER, PAPER, PETROL, RED, badge, box, bumper, bumperCorner, chromeFill, css, panel, plaque, shade } from './paint';
import { prebakeHud } from './hud';
import { prebakeScreens, screenCards } from './screens';

const painter: SkinPainter = (c, kind, w, h, o) => {
  const down = o.state === 'down', off = o.state === 'off', on = o.state === 'on', over = o.state === 'over'; c.save();
  if (kind === 'board') { panel(c, 1, 0, w - 2, h - 5, { seed: 11 + (w % 7), frame: Math.min(15, h * 0.13), r: Math.min(24, h * 0.22) }); c.restore(); return; }
  if (kind === 'track') { const r = Math.min(16, h * 0.3); c.fillStyle = 'rgba(14,8,5,.92)'; c.fill(box(0, 0, w, h, r)); c.lineWidth = 3; c.strokeStyle = chromeFill(c, 0, h); c.stroke(box(1.5, 1.5, w - 3, h - 3, r - 1)); c.restore(); return; }
  const col = off ? 0x5b5049 : o.color, lip = kind === 'plate' ? 4 : Math.min(7, h * 0.1), dy = down ? lip - 1 : 0, fh = h - lip, ring = kind === 'plate' ? 3 : Math.max(4, Math.min(6, h * 0.075)), rad = kind === 'round' ? fh : kind === 'plate' ? Math.min(14, h * 0.18) : Math.min(22, h * 0.32), shape = (y: number, i: number): Path2D => (kind === 'round' ? ((): Path2D => { const p = new Path2D(); p.ellipse(w / 2, y + fh / 2, w / 2 - i, fh / 2 - i, 0, 0, 7); return p; })() : box(i, y + i, w - i * 2, fh - i * 2, rad - i * 0.8));
  if (over || on) { c.save(); c.shadowColor = css(on ? 0xffd98a : 0xfff2d6, 0.95); c.shadowBlur = on ? 16 : 13; c.fillStyle = css(shade(col, 0.1)); c.fill(shape(dy, 0)); c.restore(); }
  c.save(); c.shadowColor = 'rgba(6,2,0,.6)'; c.shadowBlur = down ? 3 : 8; c.shadowOffsetY = down ? 1 : 4; c.fillStyle = '#2d2520'; c.fill(shape(lip, 0)); c.restore();
  c.fillStyle = chromeFill(c, dy, fh); c.fill(shape(dy, 0)); c.lineWidth = 1; c.strokeStyle = 'rgba(20,12,8,.7)'; c.stroke(shape(dy, 0.5));
  const f = shape(dy, ring); c.save(); c.clip(f); const g = c.createLinearGradient(0, dy, 0, dy + fh), base = kind === 'plate' ? shade(col, on ? -0.18 : over ? -0.3 : -0.42) : col, k = over ? 0.12 : 0; g.addColorStop(0, css(shade(base, 0.22 + k))); g.addColorStop(0.47, css(shade(base, 0.05 + k))); g.addColorStop(0.53, css(shade(base, k - 0.1))); g.addColorStop(1, css(shade(base, k - 0.32))); c.fillStyle = g; c.fillRect(0, dy, w, fh);
  if (kind !== 'plate') { const s = c.createLinearGradient(0, dy, 0, dy + fh * 0.5); s.addColorStop(0, 'rgba(255,255,255,.42)'); s.addColorStop(1, 'rgba(255,255,255,.06)'); c.fillStyle = s; c.fill(kind === 'round' ? ((): Path2D => { const p = new Path2D(); p.ellipse(w / 2, dy + fh * 0.3, w * 0.34, fh * 0.2, 0, 0, 7); return p; })() : box(ring + 4, dy + ring + 2, w - ring * 2 - 8, fh * 0.32, rad * 0.6)); }
  else { c.fillStyle = 'rgba(255,240,215,.1)'; c.fillRect(0, dy, w, ring + 2); }
  c.restore(); c.lineWidth = 1.6; c.strokeStyle = 'rgba(16,8,4,.72)'; c.stroke(f); if (on) { c.lineWidth = 3; c.strokeStyle = '#ffd36b'; c.stroke(shape(dy, ring * 0.5)); } c.restore();
};

export const BORDER: BorderStyle = { thick: 11, inset: 5, edge: bumper, corner: { size: 58, draw: bumperCorner, inset: 0 } };
export const paintCard = (c: CanvasRenderingContext2D, w: number, h: number): void => panel(c, 3, 2, w - 6, h - (h < 200 ? 3 : 9), { seed: 29, ...(h < 200 ? { frame: 9, seam: 5, r: 18 } : {}) });
export const HUD_SKIN: HudSkin = { pad: 9, font: SANSITA_SWASHED, text: PAPER, caption: '#e9b872', chip: (c, w, h, pad) => plaque(c, pad, pad, w, h, Math.min(14, h * 0.28)) };

export const DASH_THEME: MenuTheme = {
  font: SANSITA_SWASHED, fontScale: 0.98, playFont: true,
  palette: { primary: RED, secondary: PETROL, board: LEATHER, trim: 0xd7dde1, label: '#fff8e8', labelStroke: INK, muted: '#d8c3a2', accent: '#ffcf6b', heading: '#f3c27a', body: '#f1e4cb', icon: 0xfff8e8, shade: 0x120a06 },
  logo: { fill: ['#ffffff', '#dfe7eb', '#8b979f', '#59646c', '#eef3f5', '#a8b3ba'], outline: INK, rim: '#e8b04b', depth: '#7d1a14', size: 150, lineHeight: 0.9, emblem: { draw: badge, size: 262, overlap: 0.24 } },
  skin: painter, pieces: [...STEERING_PIECES],
  frame: { border: BORDER, notes: paintCard, vignette: 0.24, dim: 0 },
  overlays: { card: paintCard, ink: '#f1e4cb', lose: '#f0dcb8', win: '#ffcf6b', adColor: GREEN, titles: ['endWin', 'endLose', 'endRank'] },
  hud: HUD_SKIN,
  get cards() { return screenCards(); },
  prebake: (s) => { prebakeHud(s); prebakeScreens(s); },
};
