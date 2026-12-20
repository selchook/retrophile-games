// Twin Corridor's menu theme (src/core/menu-theme.ts): Baloo 2, soft and calm. The buttons are
// smooth pastel pebbles (PLAY a mint one, the rest lavender) with a pearly gloss and a soft
// shadow, the switches sit in a sunk lilac groove, the how-to is written on a frosted card, and an
// arched doorway with a glowing crystal between two little figures stands behind the logo. Every
// piece is painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type HudSkin } from '@core';
import { BALOO_2 } from '@core/fonts/baloo-2';

/** The "continue the run?" card and its two skin buttons (PlayScene.showChoose). */
export const CHOOSE = { landW: 620, portW: 600, h: 330, yes: { w: 440, h: 76, color: 0x4fb89a }, no: { w: 300, h: 62, color: 0x8a80b8 } };

export const MINT_UI = 0x4fb89a, LAVENDER = 0x8a80c8, PLUM_INK = '#3d3570', GOLD_SOFT = 0xffe3a3;

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/**
 * The pebble skin: a rounded face in the piece's colour, lighter at the top, a pearly gloss band
 * and a thin white rim inside the edge. Hover glows soft gold, a press sinks it, the chosen switch
 * segment wears a gold rim, a disabled piece is a pale grey. The switch's track is a sunk groove.
 */
const pebblePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(h / 2, 30);
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, i, w - i * 2, h - i * 2, rad - i);
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const outer = shape(0);
  c.save();
  c.translate(0, down ? 3 : 0);
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.95) : 'rgba(40,30,90,0.35)';
  c.shadowBlur = down ? 4 : over ? 18 : 12;
  c.shadowOffsetY = down ? 1 : 5;
  c.fillStyle = '#000'; c.fill(outer);
  c.restore();
  if (kind === 'track') {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(shadeColor(P.board, -0.25))); g.addColorStop(1, rgba(P.board));
    c.fillStyle = g; c.fill(outer);
    c.save(); c.clip(outer);
    const sh = c.createLinearGradient(0, 0, 0, h * 0.5);
    sh.addColorStop(0, 'rgba(20,10,50,0.4)'); sh.addColorStop(1, 'rgba(20,10,50,0)');
    c.fillStyle = sh; c.fillRect(0, 0, w, h);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.35)'; c.stroke(shape(1));
    c.restore();
    return;
  }
  const col = off ? 0xb8b4c8 : kind === 'board' ? P.board : o.color;
  const body = c.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0.05 : 0.3)));
  body.addColorStop(0.6, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.18)));
  c.fillStyle = body; c.fill(outer);
  c.save();
  c.clip(outer);
  if (!down && !off) {
    const gl = c.createLinearGradient(0, 0, 0, h * 0.55);
    gl.addColorStop(0, 'rgba(255,255,255,0.5)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl;
    c.beginPath(); c.ellipse(w / 2, h * 0.08, w * 0.56, h * 0.42, 0, 0, Math.PI * 2); c.fill();
  }
  c.restore();
  c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.75)'; c.stroke(shape(2.5));
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.95); c.shadowBlur = over ? 12 : 7;
    c.lineWidth = over ? 4 : 3.5; c.strokeStyle = rgba(P.trim); c.stroke(shape(1.5));
    c.restore();
  }
  c.restore();
};

/** The frosted card behind the how-to and on the pause and result screens. */
const frostCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 32);
  c.save();
  c.shadowColor = 'rgba(40,30,90,0.35)'; c.shadowBlur = 18; c.shadowOffsetY = 8;
  c.fillStyle = '#fbf8ff'; c.fill(shape);
  c.restore();
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#efe9fb');
  c.fillStyle = g; c.fill(shape);
  c.lineWidth = 3; c.strokeStyle = 'rgba(138,128,200,0.45)';
  c.stroke(rounded(9, 9, w - 18, h - 18, 25));
};

/** A tiny figure (head and body) in a colour, standing at (x, y). */
function figure(c: CanvasRenderingContext2D, x: number, y: number, u: number, color: string): void {
  c.fillStyle = color;
  c.strokeStyle = PLUM_INK;
  c.lineWidth = 1.6 * u;
  const body = rounded(x - 6 * u, y - 15 * u, 12 * u, 15 * u, 5 * u);
  c.fill(body); c.stroke(body);
  c.beginPath(); c.arc(x, y - 21 * u, 6 * u, 0, Math.PI * 2); c.fill(); c.stroke();
}

/** The emblem: an arched doorway with a glowing crystal and the twins in peach and mint. */
export function corridorEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  c.lineJoin = 'round';
  const halo = c.createRadialGradient(0, -6 * u, 2 * u, 0, -6 * u, 48 * u);
  halo.addColorStop(0, 'rgba(255,236,170,0.75)'); halo.addColorStop(1, 'rgba(255,236,170,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  // the arch
  const arch = new Path2D();
  arch.moveTo(-30 * u, 34 * u);
  arch.lineTo(-30 * u, -6 * u);
  arch.arc(0, -6 * u, 30 * u, Math.PI, 0);
  arch.lineTo(30 * u, 34 * u);
  arch.closePath();
  c.fillStyle = '#efe9fb'; c.fill(arch);
  c.strokeStyle = PLUM_INK; c.lineWidth = 3 * u; c.stroke(arch);
  const inner = new Path2D();
  inner.moveTo(-20 * u, 34 * u);
  inner.lineTo(-20 * u, -6 * u);
  inner.arc(0, -6 * u, 20 * u, Math.PI, 0);
  inner.lineTo(20 * u, 34 * u);
  inner.closePath();
  const ig = c.createLinearGradient(0, -26 * u, 0, 34 * u);
  ig.addColorStop(0, '#fff6d6'); ig.addColorStop(1, '#c9b6ff');
  c.fillStyle = ig; c.fill(inner);
  c.lineWidth = 2 * u; c.stroke(inner);
  // the crystal in the doorway
  c.fillStyle = '#fff1a8';
  c.beginPath(); c.moveTo(0, -18 * u); c.lineTo(8 * u, -6 * u); c.lineTo(0, 8 * u); c.lineTo(-8 * u, -6 * u); c.closePath(); c.fill();
  c.strokeStyle = '#b08a2a'; c.lineWidth = 1.6 * u; c.stroke();
  // the floor and the twins either side
  c.fillStyle = '#b9a9cf';
  c.fillRect(-46 * u, 34 * u, 92 * u, 6 * u);
  figure(c, -38 * u, 34 * u, u, '#ffa77a');
  figure(c, 38 * u, 34 * u, u, '#5fd6b0');
  c.restore();
}

/**
 * The HUD chips: a calm plum pebble of the board's colour with the pearly gloss band and the thin
 * white rim of the buttons; the gloss is a straight band, so the 3-slice stretch keeps it smooth.
 */
export const HUD_SKIN: HudSkin = {
  pad: 12,
  font: BALOO_2,
  weight: '800',
  text: '#ffffff',
  caption: '#fff1c4',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const col = 0x5a5296;
    const rad = Math.min(h / 2, 22);
    const shape = (i: number): Path2D => rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i));
    c.save(); c.shadowColor = 'rgba(30,20,80,0.45)'; c.shadowBlur = 10; c.shadowOffsetY = 4;
    c.fillStyle = rgba(col, 0.92); c.fill(shape(0)); c.restore();
    const body = c.createLinearGradient(0, 0, 0, h);
    body.addColorStop(0, rgba(shadeColor(col, 0.22), 0.92)); body.addColorStop(0.6, rgba(col, 0.92)); body.addColorStop(1, rgba(shadeColor(col, -0.2), 0.94));
    c.fillStyle = body; c.fill(shape(0));
    const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.32)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fill(rounded(4, 3, w - 8, h * 0.46, Math.max(2, rad - 4)));
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.7)'; c.stroke(shape(2.5));
    c.restore();
  },
};

export const CORRIDOR_THEME: MenuTheme = {
  font: BALOO_2,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: MINT_UI, secondary: LAVENDER, board: 0x6b62a8, trim: GOLD_SOFT,
    label: '#ffffff', labelStroke: PLUM_INK, muted: '#d9d3f2', accent: '#fff1c4',
    heading: '#5b4f9a', body: PLUM_INK, icon: 0xffffff, shade: 0x3a3268,
  },
  logo: {
    fill: ['#ffffff', '#fff0f6', '#d8c6ff'],
    outline: PLUM_INK,
    outlineWidth: 0.12,
    rim: '#ffffff',
    depth: '#2c2558',
    size: 118,
    lineHeight: 0.92,
    emblem: { draw: corridorEmblem, size: 210, overlap: 0.34 },
  },
  skin: pebblePainter,
  frame: { border: null, notes: frostCard, vignette: 0.3, dim: 0 },
  overlays: { lose: '#7a6fb0', win: '#ffe3a3' },
  pieces: [{ kind: 'button', w: CHOOSE.yes.w, h: CHOOSE.yes.h, color: CHOOSE.yes.color }, { kind: 'button', w: CHOOSE.no.w, h: CHOOSE.no.h, color: CHOOSE.no.color }],
  cards: [{ w: CHOOSE.landW, h: CHOOSE.h }, { w: CHOOSE.portW, h: CHOOSE.h }],
  hud: HUD_SKIN,
};
