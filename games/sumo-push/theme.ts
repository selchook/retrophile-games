// Sumo Push's menu theme (src/core/menu-theme.ts): Spicy Rice, round and heavy like the wrestlers,
// in a sumo hall. PLAY is red lacquer and the other buttons indigo banner cloth, each bound in a
// twisted straw rope like the ring's tawara; the switches sit in a dark lacquer slot, the straw rope
// runs round the screen with a purple roof tassel (fusa) in each corner, the how-to is written on a
// banzuke sheet (cream washi, red rules, a red seal) and the referee's gunbai fan stands behind
// the logo. Every piece is painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { SPICY_RICE } from '@core/fonts/spicy-rice';

const LACQUER = 0xc8281c, INDIGO = 0x2c3a78, CLAY = 0xe6cf9a, DARK = 0x241822, GOLD = 0xffd23f, STRAW = 0xcdb060, PURPLE = 0x7a3ca0;
const INK = '#1b1420';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rng(seed: number): () => number {
  let s = (seed >>> 0) % 2147483647 || 1;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A straw rope along a path: a dark edge, the straw and a light ridge. */
function strawRope(c: CanvasRenderingContext2D, path: Path2D, wd: number): void {
  c.save();
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.lineWidth = wd + 3; c.strokeStyle = '#5a3e16'; c.stroke(path);
  c.lineWidth = wd; c.strokeStyle = rgba(STRAW); c.stroke(path);
  c.lineWidth = wd * 0.35; c.strokeStyle = 'rgba(255,240,190,0.55)'; c.stroke(path);
  c.restore();
}

/**
 * The hall skin: a face of red lacquer or indigo banner cloth bound in straw rope, a soft gloss.
 * Hover glows gold, a press sinks it, the chosen switch segment has a gold rim, a disabled piece is
 * faded. The track is a dark lacquer slot; the board is clay with a rope edge.
 */
const hallPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette, r = rng(o.seed);
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(h * 0.3, 20);
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i * 0.5));
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const outer = shape(0);
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = sunk ? 6 : 16; c.shadowOffsetY = sunk ? 0 : 6;
    c.fillStyle = sunk ? '#140c12' : rgba(CLAY); c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sunk ? 'rgba(0,0,0,0.55)' : 'rgba(255,255,255,0.2)'); g.addColorStop(1, sunk ? 'rgba(0,0,0,0)' : 'rgba(120,80,30,0.25)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (!sunk) for (let i = 0; i < (w * h) / 40; i++) { c.fillStyle = `rgba(120,80,40,${r() * 0.12})`; c.fillRect(r() * w, r() * h, 2, 2); }
    c.restore();
    if (sunk) { c.lineWidth = 2; c.strokeStyle = 'rgba(205,176,96,0.35)'; c.stroke(shape(1)); }
    else strawRope(c, shape(3), 6);
    return;
  }
  const col = off ? 0x5c5258 : o.color;
  const cloth = col === INDIGO;
  c.save();
  c.translate(0, down ? 3 : 0);
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.95) : 'rgba(10,4,10,0.6)';
  c.shadowBlur = down ? 4 : over ? 20 : 11;
  c.shadowOffsetY = down ? 1 : over ? 3 : 7;
  c.fillStyle = rgba(shadeColor(col, -0.5)); c.fill(outer);
  c.restore();
  const face = shape(5);
  const body = c.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0.04 : 0.3)));
  body.addColorStop(0.55, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.38)));
  c.fillStyle = body; c.fill(face);
  c.save(); c.clip(face);
  if (cloth) {
    // the weave of banner cloth and a white band of the banner's border
    c.strokeStyle = 'rgba(255,255,255,0.05)'; c.lineWidth = 1;
    for (let x = 0; x < w; x += 4) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillRect(0, h - 13, w, 3);
  } else if (!off) {
    // lacquer: a deep gloss and a thin gold line inside the edge
    c.strokeStyle = rgba(GOLD, 0.6); c.lineWidth = 1.5; c.stroke(shape(11));
  }
  if (!down && !off) {
    const gl = c.createLinearGradient(0, 0, 0, h * 0.55);
    gl.addColorStop(0, `rgba(255,255,255,${cloth ? 0.22 : 0.42})`); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fill(rounded(8, 7, w - 16, h * 0.4, Math.max(2, rad - 6)));
  } else {
    const top = c.createLinearGradient(0, 0, 0, 14);
    top.addColorStop(0, 'rgba(0,0,0,0.4)'); top.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = top; c.fillRect(0, 0, w, 14);
  }
  c.restore();
  // the straw rope binding round the face
  if (off) { c.lineWidth = 4; c.strokeStyle = 'rgba(160,150,130,0.6)'; c.stroke(shape(3)); }
  else strawRope(c, shape(3), Math.max(4, Math.min(7, h * 0.08)));
  c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(outer);
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.95); c.shadowBlur = over ? 14 : 8;
    c.lineWidth = over ? 4 : 3.5; c.strokeStyle = rgba(P.trim); c.stroke(shape(1.5));
    c.restore();
  }
  c.restore();
};

/** The banzuke sheet: cream washi with fibres, red rules down it, a red seal in the corner. */
const banzuke: NotesPainter = (c, w, h) => {
  const r = rng(Math.round(w * 11 + h));
  const shape = rounded(0, 0, w, h, 10);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 18; c.shadowOffsetY = 8;
  c.fillStyle = '#f6ecd6'; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#fbf4e4'); g.addColorStop(1, '#efe1c2');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0; i < (w * h) / 90; i++) {
    c.strokeStyle = `rgba(150,120,70,${0.05 + r() * 0.08})`; c.lineWidth = 0.6;
    const x = r() * w, y = r() * h, a = r() * Math.PI;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8); c.stroke();
  }
  // red rules: a double line under the top and down the sides, faint columns between
  c.strokeStyle = 'rgba(179,38,30,0.75)'; c.lineWidth = 2;
  c.strokeRect(12, 12, w - 24, h - 24);
  c.lineWidth = 1; c.strokeRect(17, 17, w - 34, h - 34);
  c.strokeStyle = 'rgba(179,38,30,0.1)';
  for (let x = 17 + 46; x < w - 17; x += 46) { c.beginPath(); c.moveTo(x, 17); c.lineTo(x, h - 17); c.stroke(); }
  c.restore();
  // the seal, bottom right
  c.save();
  c.translate(w - 44, h - 44);
  c.rotate(-0.08);
  c.fillStyle = 'rgba(190,30,24,0.85)'; c.fill(rounded(-17, -17, 34, 34, 5));
  c.strokeStyle = 'rgba(255,240,220,0.85)'; c.lineWidth = 2;
  c.strokeRect(-12, -12, 24, 24);
  c.beginPath(); c.arc(0, 0, 6, 0, Math.PI * 2); c.moveTo(-12, 0); c.lineTo(12, 0); c.stroke();
  c.restore();
  c.lineWidth = 2; c.strokeStyle = 'rgba(60,40,20,0.7)'; c.stroke(shape);
};

/** A purple roof tassel (fusa) hanging from a gold knot. */
function tassel(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 3; c.shadowOffsetY = 2;
  c.fillStyle = rgba(GOLD); c.beginPath(); c.arc(x, y, s * 0.2, 0, Math.PI * 2); c.fill();
  const g = c.createLinearGradient(x, y, x, y + s);
  g.addColorStop(0, rgba(shadeColor(PURPLE, 0.25))); g.addColorStop(1, rgba(shadeColor(PURPLE, -0.35)));
  c.fillStyle = g;
  c.beginPath(); c.moveTo(x - s * 0.14, y + s * 0.15); c.lineTo(x - s * 0.34, y + s); c.lineTo(x + s * 0.34, y + s); c.lineTo(x + s * 0.14, y + s * 0.15); c.closePath(); c.fill();
  c.restore();
  c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 1;
  for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(x + i * s * 0.05, y + s * 0.2); c.lineTo(x + i * s * 0.13, y + s * 0.98); c.stroke(); }
  c.fillStyle = rgba(GOLD); c.fillRect(x - s * 0.17, y + s * 0.24, s * 0.34, s * 0.07);
}

/** Round the screen: the ring's twisted straw rope; a purple roof tassel in each corner. */
const ROPE_BORDER: BorderStyle = {
  thick: 16,
  inset: 6,
  edge(c, len, thick) {
    const y = thick / 2;
    const p = new Path2D(); p.moveTo(0, y); p.lineTo(len, y);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 4; c.shadowOffsetY = 2;
    strawRope(c, p, 9);
    c.restore();
    c.strokeStyle = 'rgba(90,62,22,0.75)'; c.lineWidth = 1.6;
    for (let x = 4; x < len; x += 9) { c.beginPath(); c.moveTo(x, y - 4); c.lineTo(x + 5, y + 4); c.stroke(); }
  },
  corner: {
    size: 52,
    inset: 0,
    draw(c, s) {
      c.save();
      c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 4; c.shadowOffsetY = 2;
      c.fillStyle = rgba(STRAW); c.beginPath(); c.arc(s * 0.32, s * 0.32, s * 0.2, 0, Math.PI * 2); c.fill();
      c.restore();
      c.strokeStyle = '#5a3e16'; c.lineWidth = 2; c.beginPath(); c.arc(s * 0.32, s * 0.32, s * 0.2, 0, Math.PI * 2); c.stroke();
      tassel(c, s * 0.32, s * 0.32, s * 0.62);
    },
  },
};

/**
 * The emblem: the referee's gunbai (war fan), black lacquer rimmed in gold, a red sun with the
 * dohyo's straw ring on its face and a purple tassel on the handle, raised as a bout is called.
 */
export function dohyoEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100, tilt = -0.42;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(-4 * u, -12 * u, 6 * u, -4 * u, -12 * u, 48 * u);
  halo.addColorStop(0, 'rgba(255,200,120,0.75)'); halo.addColorStop(1, 'rgba(255,200,120,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  c.save();
  c.rotate(tilt);
  // the handle: wrapped wood with a gold cap
  c.fillStyle = '#6a4020'; c.fillRect(-4 * u, 4 * u, 8 * u, 36 * u);
  c.strokeStyle = '#2a160a'; c.lineWidth = 1.2 * u;
  for (let y = 10; y < 38; y += 4) { c.beginPath(); c.moveTo(-4 * u, y * u); c.lineTo(4 * u, (y + 3) * u); c.stroke(); }
  c.fillStyle = rgba(GOLD); c.fillRect(-5.5 * u, 38 * u, 11 * u, 4 * u);
  // the fan: a gourd-shaped paddle; its gold rim is the thick stroke the lacquer fill covers inside
  const paddle = new Path2D();
  paddle.ellipse(0, -20 * u, 28 * u, 26 * u, 0, 0, Math.PI * 2);
  const neck = new Path2D();
  neck.moveTo(-14 * u, 0); neck.quadraticCurveTo(-7 * u, 5 * u, -6 * u, 11 * u);
  neck.lineTo(6 * u, 11 * u); neck.quadraticCurveTo(7 * u, 5 * u, 14 * u, 0); neck.closePath();
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 7 * u; c.shadowOffsetY = 3 * u;
  c.lineJoin = 'round'; c.lineWidth = 7 * u; c.strokeStyle = '#8a5a10'; c.stroke(paddle); c.stroke(neck);
  c.restore();
  c.lineJoin = 'round'; c.lineWidth = 4.5 * u; c.strokeStyle = rgba(GOLD); c.stroke(paddle); c.stroke(neck);
  const lac = c.createLinearGradient(-26 * u, -46 * u, 26 * u, 8 * u);
  lac.addColorStop(0, '#4a2c3a'); lac.addColorStop(0.5, '#1f1219'); lac.addColorStop(1, '#0c060a');
  c.fillStyle = lac; c.fill(paddle); c.fill(neck);
  c.save(); c.clip(paddle);
  c.fillStyle = 'rgba(255,255,255,0.13)'; c.beginPath(); c.ellipse(-11 * u, -35 * u, 15 * u, 7 * u, -0.5, 0, Math.PI * 2); c.fill();
  c.restore();
  // the red sun with the dohyo's straw ring on it
  const sun = c.createRadialGradient(-5 * u, -25 * u, 2 * u, 0, -20 * u, 18 * u);
  sun.addColorStop(0, '#ff7a52'); sun.addColorStop(1, rgba(LACQUER));
  c.fillStyle = sun; c.beginPath(); c.arc(0, -20 * u, 17 * u, 0, Math.PI * 2); c.fill();
  c.fillStyle = rgba(CLAY); c.beginPath(); c.arc(0, -20 * u, 10 * u, 0, Math.PI * 2); c.fill();
  const ring = new Path2D(); ring.arc(0, -20 * u, 10 * u, 0, Math.PI * 2);
  strawRope(c, ring, 2.6 * u);
  c.fillStyle = '#fff1b0';
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; c.beginPath(); c.arc(Math.cos(a) * 23.5 * u, -20 * u + Math.sin(a) * 21.5 * u, 1.3 * u, 0, Math.PI * 2); c.fill(); }
  c.restore();
  // the purple tassel hangs straight from the fan's neck
  const tx = Math.cos(tilt) * 9 * u - Math.sin(tilt) * 6 * u, ty = Math.sin(tilt) * 9 * u + Math.cos(tilt) * 6 * u;
  tassel(c, tx + 2 * u, ty, 22 * u);
  c.restore();
}

/**
 * The HUD chips: a slab of dark lacquer with a thin gold line inside, bound in the straw rope of
 * the buttons. Only straight runs along the middle, so the 3-slice stretch keeps it whole.
 */
export const HUD_SKIN: HudSkin = {
  pad: 10,
  font: SPICY_RICE,
  weight: '400',
  text: '#fff6e0',
  caption: '#ffd23f',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(h / 2.6, 16);
    const outer = rounded(0, 0, w, h, rad);
    c.save();
    c.shadowColor = 'rgba(8,2,8,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(70,34,44,0.94)'); g.addColorStop(0.55, 'rgba(40,20,30,0.94)'); g.addColorStop(1, 'rgba(22,12,18,0.95)');
    c.fillStyle = g; c.fill(outer);
    c.restore();
    // lacquer gloss on the upper half
    const gl = c.createLinearGradient(0, 4, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,220,200,0.16)'); gl.addColorStop(1, 'rgba(255,220,200,0)');
    c.fillStyle = gl; c.fill(rounded(6, 5, w - 12, h * 0.42, Math.max(2, rad - 5)));
    c.lineWidth = 1.2; c.strokeStyle = rgba(GOLD, 0.55); c.stroke(rounded(7, 7, w - 14, h - 14, Math.max(2, rad - 6)));
    strawRope(c, rounded(2.5, 2.5, w - 5, h - 5, Math.max(2, rad - 2)), 3.5);
    c.lineWidth = 1.2; c.strokeStyle = INK; c.stroke(outer);
    c.restore();
  },
};

export const SUMO_THEME: MenuTheme = {
  font: SPICY_RICE,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: LACQUER, secondary: INDIGO, board: DARK, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#d6c6a0', accent: '#ffd23f',
    heading: '#b3261e', body: '#2a1a14', icon: 0xffffff, shade: 0x0e080c,
  },
  logo: {
    fill: ['#ffffff', '#ffe0c8', '#ff6a3a'],
    outline: INK,
    outlineWidth: 0.13,
    rim: '#ffd23f',
    depth: '#6a0e08',
    shadow: 'rgba(0,0,0,0.6)',
    size: 126,
    upper: true,
    lineHeight: 0.95,
    emblem: { draw: dohyoEmblem, size: 230, overlap: 0.18 },
  },
  skin: hallPainter,
  frame: { border: ROPE_BORDER, notes: banzuke, vignette: 0.5, dim: 0.2 },
  overlays: { lose: '#b3261e', win: '#1f7a3a', titles: ['matchLost', 'youWin', 'youLose'] },
  hud: HUD_SKIN,
};
