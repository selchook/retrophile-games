// Firefly Isle's menu theme (src/core/menu-theme.ts): a storybook of a summer night. Boards are
// night-blue paper sprinkled with fireflies in a frame of twigs; buttons are leaves (two corners drawn
// out, a midrib of light) that glow like a lantern when hovered or chosen; the how-to, pause, result
// and the game's own cards are parchment pages with pressed leaves. The screen edge is a twig with a
// sprig and a firefly in each corner. The logo's emblem is a jar of fireflies. HUD chips are little
// night-blue tags with a twig rim. Display face: Ribeye (SIL OFL, covers Turkish).
import type { BorderStyle, HudSkin, MenuTheme, SkinPainter } from '@core';
import { RIBEYE } from '@core/fonts/ribeye';
import { AMBER, GLOW, INK, LEAF, NIGHT, NIGHT_DARK, TEAL, TWIG, css, glowDot, jarEmblem, leaf, leafRect, nightPaper, parchment, shade, twig } from './paint';
import { prebakePlay } from './hud';
import { prebakeScreens, screenCards } from './screens';

const painter: SkinPainter = (c, kind, w, h, o) => {
  const down = o.state === 'down', off = o.state === 'off', on = o.state === 'on', over = o.state === 'over';
  const base = off ? 0x8796a3 : o.color;
  c.save();
  if (kind === 'board') {
    c.save(); c.shadowColor = 'rgba(3,10,26,0.65)'; c.shadowBlur = 20; c.shadowOffsetY = 8; c.fillStyle = css(NIGHT_DARK); c.beginPath(); c.roundRect(8, 8, w - 16, h - 20, 20); c.fill(); c.restore();
    nightPaper(c, 8, 8, w - 16, h - 20, 20, Math.round(w * 7 + h));
    const t = 11, a = 11, b = h - 15;
    twig(c, 14, a, w - 14, a, t, 3); twig(c, 14, b, w - 14, b, t, 7); twig(c, a, 14, a, b - 3, t, 11); twig(c, w - a, 14, w - a, b - 3, t, 17);
    for (const [x, y, r] of [[a, a, 0.78], [w - a, a, 2.36], [a, b, -0.78], [w - a, b, -2.36]] as const) { leaf(c, x, y, 46, r - 0.62, LEAF); leaf(c, x, y, 46, r + 0.62, 0x5cba62); c.fillStyle = INK; c.beginPath(); c.arc(x, y, 9, 0, 6.3); c.fill(); c.fillStyle = css(AMBER); c.beginPath(); c.arc(x, y, 6, 0, 6.3); c.fill(); c.fillStyle = '#fff2c0'; c.beginPath(); c.arc(x - 1.6, y - 1.8, 2, 0, 6.3); c.fill(); }
    c.restore();
    return;
  }
  if (kind === 'plate') {
    c.save(); c.shadowColor = 'rgba(3,10,26,0.55)'; c.shadowBlur = 8; c.shadowOffsetY = 4; c.fillStyle = css(NIGHT_DARK); c.beginPath(); c.roundRect(1, 1, w - 2, h - 6, 14); c.fill(); c.restore();
    nightPaper(c, 1, 1, w - 2, h - 6, 14, Math.round(w + h * 3), false);
    c.lineWidth = 5; c.strokeStyle = INK; c.beginPath(); c.roundRect(3, 3, w - 6, h - 10, 12); c.stroke();
    c.lineWidth = 2.4; c.strokeStyle = css(shade(TWIG, 0.2)); c.stroke();
    c.restore();
    return;
  }
  if (kind === 'track') {
    c.fillStyle = css(shade(NIGHT_DARK, -0.25), 0.95); c.beginPath(); c.roundRect(0, 0, w, h, h / 2); c.fill();
    c.lineWidth = 4.5; c.strokeStyle = INK; c.stroke(); c.lineWidth = 2; c.strokeStyle = css(shade(TWIG, 0.15)); c.stroke();
    c.restore();
    return;
  }
  const lip = kind === 'round' ? 6 : Math.min(8, h * 0.13), dy = down ? lip - 2 : 0, fh = h - lip;
  const shape = (yy: number, inset = 0): Path2D => {
    if (kind !== 'round') return leafRect(w, fh, yy, inset);
    const p = new Path2D(); p.ellipse(w / 2, yy + fh / 2, w / 2 - inset, fh / 2 - inset, 0, 0, Math.PI * 2); return p;
  };
  if (over || on) { c.save(); c.shadowColor = css(GLOW); c.shadowBlur = over ? 22 : 16; c.fillStyle = css(GLOW); c.fill(shape(dy)); c.fill(shape(dy)); c.restore(); }
  c.save(); c.shadowColor = 'rgba(3,10,26,0.6)'; c.shadowBlur = down ? 3 : 10; c.shadowOffsetY = down ? 1 : 5; c.fillStyle = css(shade(base, -0.5)); c.fill(shape(lip)); c.restore();
  c.lineWidth = 3; c.strokeStyle = INK; c.stroke(shape(lip));
  const face = shape(dy);
  c.save(); c.clip(face);
  const g = c.createLinearGradient(0, dy, 0, dy + fh);
  g.addColorStop(0, css(shade(base, 0.3))); g.addColorStop(0.5, css(base)); g.addColorStop(1, css(shade(base, -0.2)));
  c.fillStyle = g; c.fillRect(0, dy, w, fh);
  c.fillStyle = 'rgba(255,255,255,0.2)'; c.beginPath(); c.ellipse(w / 2, dy - fh * 0.14, w * 0.62, fh * 0.44, 0, 0, 6.3); c.fill();
  if (kind !== 'round' && h >= 44 && w >= 100) { // the leaf's veins, faint at both ends
    c.strokeStyle = 'rgba(255,255,235,0.26)'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath();
    for (let q = 0; q < 3; q++) for (const s of [-1, 1]) { const x0 = 16 + q * 17, y0 = dy + fh / 2; c.moveTo(x0, y0); c.lineTo(x0 + 13, y0 + s * fh * 0.36); c.moveTo(w - x0, y0); c.lineTo(w - x0 - 13, y0 + s * fh * 0.36); }
    c.moveTo(6, dy + fh / 2); c.lineTo(62, dy + fh / 2); c.moveTo(w - 6, dy + fh / 2); c.lineTo(w - 62, dy + fh / 2); c.stroke();
  }
  c.restore();
  c.lineWidth = 3; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(face);
  if (h >= 40) { c.lineWidth = 1.8; c.strokeStyle = off ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,230,0.65)'; c.stroke(shape(dy, 3.6)); }
  if (over || on) { c.save(); c.clip(face); c.lineWidth = 7; c.strokeStyle = css(GLOW); c.stroke(face); c.restore(); }
  c.restore();
};

/** The screen's frame: a twig, and in each corner a sprig of leaves with a firefly. */
export const BORDER: BorderStyle = {
  thick: 13, inset: 5,
  edge: (c, len, t) => twig(c, 0, t / 2, len, t / 2, t - 4, 23),
  corner: {
    size: 92, inset: 0,
    draw: (c) => {
      for (const [r, l, col] of [[0.1, 62, LEAF], [1.47, 62, LEAF], [0.45, 52, 0x5cba62], [1.12, 52, 0x5cba62], [0.785, 42, 0x86cf6a]] as const) leaf(c, 13, 13, l, r, col);
      glowDot(c, 58, 58, 17); glowDot(c, 80, 40, 8, 0.8); glowDot(c, 13, 13, 16);
    },
  },
};

export const paintCard = (c: CanvasRenderingContext2D, w: number, h: number): void => parchment(c, 5, 3, w - 10, h - 10);

export const HUD_SKIN: HudSkin = {
  pad: 10,
  font: RIBEYE,
  weight: '400',
  text: '#fff8e2',
  caption: '#ffd98a',
  chip: (c, w, h, pad) => {
    c.save(); c.translate(pad, pad);
    const r = Math.min(20, h / 2);
    c.save(); c.shadowColor = 'rgba(3,10,26,0.55)'; c.shadowBlur = 8; c.shadowOffsetY = 3; c.fillStyle = INK; c.beginPath(); c.roundRect(0, 0, w, h, r); c.fill(); c.restore();
    c.save(); c.beginPath(); c.roundRect(2, 2, w - 4, h - 4, r - 2); c.clip();
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, css(shade(NIGHT, 0.14), 0.96)); g.addColorStop(1, css(NIGHT_DARK, 0.96));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.1)'; c.fillRect(0, 0, w, Math.min(h * 0.4, 18));
    c.restore();
    // the twig round it, a leaf at the left end
    c.lineWidth = 5; c.strokeStyle = css(shade(TWIG, 0.02)); c.beginPath(); c.roundRect(3.4, 3.4, w - 6.8, h - 6.8, r - 3); c.stroke();
    c.lineWidth = 1.6; c.strokeStyle = css(shade(TWIG, 0.5), 0.9); c.beginPath(); c.roundRect(2.6, 2.4, w - 5.2, h - 5.2, r - 2); c.stroke();
    if (h < 60 && w > h * 1.2) { leaf(c, 11, 9, 17, 3.7, LEAF); leaf(c, 11, 9, 15, 5.1, 0x5cba62); }
    c.restore();
  },
};

export const STORYBOOK_THEME: MenuTheme = {
  font: RIBEYE,
  fontScale: 0.94,
  playFont: true,
  palette: {
    primary: AMBER, secondary: TEAL, board: NIGHT, trim: GLOW,
    label: '#fffdf0', labelStroke: INK, muted: '#c6d8ea', accent: '#ffe48a',
    heading: '#9a4a12', body: '#3c2a18', icon: 0xffffff, shade: 0x071630,
  },
  logo: {
    fill: ['#fffbe0', '#ffe88a', '#ffc23c', '#f08a1c'],
    outline: INK,
    rim: '#ffe9a8',
    depth: '#1f5a3c',
    size: 150,
    emblem: { draw: jarEmblem, size: 260, overlap: 0.4 },
  },
  skin: painter,
  frame: { border: BORDER, notes: paintCard, vignette: 0.42, dim: 0.06 },
  overlays: { card: paintCard, lose: '#2f5f8f', win: '#b85a10', adColor: LEAF, titles: ['winTitle', 'loseHearts', 'loseDays'] },
  hud: HUD_SKIN,
  get cards() { return screenCards(); },
  prebake: (scene) => { prebakePlay(scene); prebakeScreens(scene); },
};
