// Skate Street's menu theme (src/core/menu-theme.ts): street art. Bangers (SIL OFL, covers Turkish)
// for the logo, labels, headings, banners and the HUD's digits; body text stays Nunito.
//   - Buttons: spray-painted blobs with a marker outline, overspray and drips, a neon glow on hover;
//     the main action is hot pink, the rest asphalt grey, a chosen tab yellow.
//   - Boards: concrete slabs with faded tags, a stencil border and masking tape (the map, the panels).
//   - Cards (how-to, pause, result, the course-clear card, the coach): wheat-pasted posters.
//   - The frame: asphalt strips with a yellow road marking round the screen, a die-cut sticker in
//     every corner. HUD chips: asphalt with a yellow painted rim and Bangers digits.
//   - The logo: yellow-to-orange letters with a pink extruded side over a stencilled board flying
//     over a paint splat.
// The menu itself is the core's: PLAY, Easy / Normal and the how-to. The mode (tour or endless) and
// the course are picked after PLAY on the street map (one place per choice).
import { type MenuTheme, type SkinPainter, type BorderStyle, type HudSkin } from '@core';
import { BANGERS } from '@core/fonts/bangers';
import { prebakeScreens, screenCards } from './screens';
import { prebakePlay } from './hud';
import {
  INK, ASPHALT, YELLOW, PINK, CYAN, LIME, CONCRETE, css, shade, blob, overspray, drips, concrete, tags, tape, poster, skateEmblem, star, rng,
} from './paint';

// ------------------------------------------------------------------ the skin

export const sprayPainter: SkinPainter = (c, kind, w, h, o) => {
  const st = o.state;
  const down = st === 'down', off = st === 'off', on = st === 'on', over = st === 'over';
  c.save();
  if (kind === 'board' || kind === 'plate') {
    const board = kind === 'board';
    c.save();
    c.shadowColor = 'rgba(10,6,20,0.55)'; c.shadowBlur = board ? 16 : 8; c.shadowOffsetY = board ? 8 : 4;
    c.fillStyle = css(shade(CONCRETE, -0.3));
    c.beginPath(); c.roundRect(0, 0, w, h, board ? 14 : 10); c.fill();
    c.restore();
    c.save(); c.beginPath(); c.roundRect(0, 0, w, h, board ? 14 : 10); c.clip();
    concrete(c, 0, 0, w, h, o.seed + w * 3 + h, board ? 0x9c98a4 : 0xaaa6b0);
    if (board) tags(c, 0, 0, w, h, o.seed + 7, 0.14);
    // a darker stencilled field inside a board
    if (board) {
      c.fillStyle = 'rgba(27,23,38,0.62)';
      c.beginPath(); c.roundRect(14, 14, w - 28, h - 28, 10); c.fill();
    }
    c.restore();
    c.lineWidth = 3.5; c.strokeStyle = INK; c.beginPath(); c.roundRect(1.5, 1.5, w - 3, h - 3, board ? 13 : 9); c.stroke();
    if (board) {
      c.setLineDash([14, 9]); c.lineWidth = 2; c.strokeStyle = css(YELLOW, 0.75);
      c.beginPath(); c.roundRect(20, 20, w - 40, h - 40, 8); c.stroke(); c.setLineDash([]);
      tape(c, 26, 12, 64, -0.55, o.seed + 3);
      tape(c, w - 26, 12, 64, 0.55, o.seed + 4);
    }
    c.restore();
    return;
  }
  if (kind === 'track') {
    c.fillStyle = css(ASPHALT, 0.94); c.beginPath(); c.roundRect(0, 0, w, h, h / 2.4); c.fill();
    c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
    c.setLineDash([10, 8]); c.lineWidth = 2; c.strokeStyle = css(YELLOW, 0.55);
    c.beginPath(); c.moveTo(h / 2, h / 2); c.lineTo(w - h / 2, h / 2); c.stroke(); c.setLineDash([]);
    c.restore();
    return;
  }
  // buttons and round knobs: a sprayed blob
  const base = off ? 0x6e6a78 : o.color;
  const dy = down ? 3 : 0;
  const round = kind === 'round';
  const hh = h - 6;
  const seed = o.seed + Math.round(w) * 13 + Math.round(h) * 7;
  const R = rng(seed);
  const shape = () => { if (round) { c.beginPath(); c.ellipse(w / 2, dy + hh / 2, w / 2 - 2, hh / 2 - 2, 0, 0, Math.PI * 2); } else blob(c, 2, dy + 2, w - 4, hh - 4, Math.min(hh / 2.6, 16), 3.2, seed); };
  // the glow of a hovered or chosen button: a neon tag
  if (over || on) {
    c.save(); c.shadowColor = css(on ? YELLOW : CYAN); c.shadowBlur = 16;
    c.fillStyle = css(on ? YELLOW : CYAN, 0.9); shape(); c.fill(); c.restore();
  }
  // a hard shadow below (the wall it is painted on)
  if (!down) { c.save(); c.translate(0, 5); c.fillStyle = 'rgba(10,6,20,0.55)'; shape(); c.fill(); c.restore(); }
  overspray(c, 4, dy + 4, w - 8, hh - 8, css(base, 0.9), seed + 1, Math.round((w + h) / 3));
  c.save();
  shape(); c.clip();
  const g = c.createLinearGradient(0, dy, 0, dy + hh);
  g.addColorStop(0, css(shade(base, 0.25))); g.addColorStop(0.55, css(base)); g.addColorStop(1, css(shade(base, -0.22)));
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  // spray texture: soft dots
  for (let i = 0; i < (w * h) / 40; i++) { c.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)'; c.fillRect(R() * w, dy + R() * hh, 2, 2); }
  // the gloss streak
  c.fillStyle = 'rgba(255,255,255,0.28)';
  if (round) { c.beginPath(); c.ellipse(w * 0.42, dy + hh * 0.3, w * 0.24, hh * 0.1, -0.4, 0, Math.PI * 2); c.fill(); }
  else { c.beginPath(); c.roundRect(10, dy + 5, w - 20, Math.max(4, hh * 0.22), 6); c.fill(); }
  c.restore();
  if (!off && !down && !round && w > 70) drips(c, 8, dy + hh - 4, w - 16, css(shade(base, -0.05)), seed + 2, w > 180 ? 3 : 2, Math.min(12, hh * 0.3));
  c.lineWidth = 3.5; c.strokeStyle = INK; c.lineJoin = 'round'; shape(); c.stroke();
  if (on) { c.lineWidth = 2.5; c.strokeStyle = '#fff6c0'; shape(); c.stroke(); }
  c.restore();
};

// ------------------------------------------------------------------ the frame

/** The top strip: asphalt with a yellow dashed road marking and a white edge line. */
function edge(c: CanvasRenderingContext2D, len: number, thick: number): void {
  c.fillStyle = css(ASPHALT, 0.96); c.fillRect(0, 0, len, thick);
  const R = rng(len);
  for (let i = 0; i < len / 3; i++) { c.fillStyle = `rgba(255,255,255,${R() * 0.08})`; c.fillRect(R() * len, R() * thick, 2, 2); }
  c.fillStyle = css(YELLOW, 0.9);
  for (let x = 6; x < len; x += 34) c.fillRect(x, thick / 2 - 1.5, 20, 3);
  c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillRect(0, thick - 2, len, 2);
}

/** A corner: a die-cut sticker (a pink star on a cyan disc), seen from the front so its mirrors read right. */
function corner(c: CanvasRenderingContext2D, s: number): void {
  const u = s / 100;
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 8 * u; c.shadowOffsetY = 3 * u;
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(40 * u, 40 * u, 32 * u, 0, Math.PI * 2); c.fill();
  c.restore();
  c.fillStyle = css(CYAN); c.beginPath(); c.arc(40 * u, 40 * u, 27 * u, 0, Math.PI * 2); c.fill();
  c.lineWidth = 3 * u; c.strokeStyle = INK; c.stroke();
  star(c, 40 * u, 41 * u, 17 * u, css(PINK));
}

export const STREET_BORDER: BorderStyle = { thick: 9, inset: 3, edge, corner: { size: 76, draw: corner, inset: 0 } };

/** The cards behind the how-to, the pause, the result and the game's own panels: posters. */
export function paintCard(c: CanvasRenderingContext2D, w: number, h: number): void {
  poster(c, 0, 2, w, h - 4, w * 5 + h);
}

// ------------------------------------------------------------------ the HUD chips

export const HUD_SKIN: HudSkin = {
  pad: 10,
  font: BANGERS,
  weight: '400',
  text: '#ffffff',
  caption: '#ffd21f',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const r = Math.min(13, h / 2.5);
    c.shadowColor = 'rgba(10,6,20,0.55)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = css(ASPHALT, 0.93); c.beginPath(); c.roundRect(0, 0, w, h, r); c.fill();
    c.shadowColor = 'transparent';
    c.fillStyle = 'rgba(255,255,255,0.07)'; c.beginPath(); c.roundRect(3, 3, w - 6, h * 0.42, Math.min(9, r)); c.fill();
    c.lineWidth = 3; c.strokeStyle = INK; c.beginPath(); c.roundRect(1.5, 1.5, w - 3, h - 3, r); c.stroke();
    c.lineWidth = 2.2; c.strokeStyle = css(YELLOW, 0.95); c.beginPath(); c.roundRect(5, 5, w - 10, h - 10, Math.max(3, r - 4)); c.stroke();
    c.restore();
  },
};

// ------------------------------------------------------------------ the theme

export const STREET_THEME: MenuTheme = {
  font: BANGERS,
  fontScale: 1.08,
  playFont: true,
  palette: {
    primary: PINK, secondary: 0x4a4658, board: ASPHALT, trim: YELLOW,
    label: '#ffffff', labelStroke: INK, muted: '#cfc8dc', accent: '#ffd21f',
    heading: '#e0206a', body: '#2a2236', icon: 0xffffff, shade: 0x120e1c,
  },
  logo: {
    fill: ['#fffbd0', '#ffe14a', '#ffb21f', '#ff7a1f'],
    outline: INK,
    rim: '#ffffff',
    depth: '#d01e66',
    size: 150,
    emblem: { draw: skateEmblem, size: 250, overlap: 0.32 },
  },
  skin: sprayPainter,
  frame: { border: STREET_BORDER, notes: paintCard, vignette: 0.45, dim: 0.12 },
  overlays: { lose: '#d01e66', win: '#1d8fc4', adColor: LIME, titles: ['winTour', 'tourDone', 'outOfBoards', 'roadEnd'] },
  hud: HUD_SKIN,
  // the course-clear card and the coach card in the orientation this run was given
  get cards() { return screenCards(); },
  prebake: (scene) => { prebakeScreens(scene); prebakePlay(scene); },
};
