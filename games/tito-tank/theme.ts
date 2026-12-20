// Tito's Tank's menu theme (src/core/menu-theme.ts): an artillery duel over sunny hills. Saira
// Stencil One, the army stencil on a tank's side, in sunset gold over the emblem (the teal tank
// lobbing a shell along a dotted arc into a setting sun); the buttons are the tanks' own painted
// hulls with their bevelled gradient, a rivet row and the white star (PLAY the coral tank, the rest
// the teal one); the switches run in a strip of the round's soil under its grass; rolling hills of
// grass over soil frame the screen with a starred team badge in each corner; and the how-to is
// written on a panel of the morning sky over two mountain ranges. Every piece is painted once on a
// canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { SAIRA_STENCIL_ONE } from '@core/fonts/saira-stencil-one';

const CORAL = 0xf2545b, TEAL = 0x22b8c8, NAVY = 0x0d1b33, GOLD = 0xffd23f, GRASS = 0x3f9a3c, SOIL = 0x6b4a2b;
const INK = '#13233f';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A five-point star of outer radius r at (x, y). */
function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void {
  c.fillStyle = fill;
  c.beginPath();
  for (let k = 0; k < 10; k++) {
    const rr = k % 2 ? r * 0.43 : r, a = -Math.PI / 2 + (k * Math.PI) / 5;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath(); c.fill();
}

/** A strip of the round's ground, w x h at (x, y): soil with its pebbles under a grass lip on top. */
function soil(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number): void {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#8a5f37'); g.addColorStop(1, '#4b3220');
  c.fillStyle = g; c.fillRect(x, y, w, h);
  let s = seed >>> 0 || 1;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  c.fillStyle = 'rgba(40,24,12,0.35)';
  for (let i = 0; i < (w * h) / 160; i++) { c.beginPath(); c.ellipse(x + rnd() * w, y + 4 + rnd() * (h - 4), 2 + rnd() * 3, 1.5 + rnd() * 2, 0, 0, Math.PI * 2); c.fill(); }
}

/**
 * The tanks' painted hulls. A button or plate is a hull in its team colour: the light-to-dark
 * gradient of the tank's side, a dark rim, a rivet row and a gloss; a wide button carries the white
 * star at its left end and slanted ends like a hull. Hover glows gold, a press sinks it, the chosen
 * switch segment has a gold rim, a disabled one is gun-metal grey. The logo's plate (the board
 * colour) and the boards are night-sky navy with stars; the track a strip of soil under grass.
 */
const hullPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const wide = kind === 'button' && w >= 200;
  const r = round ? Math.min(w, h) / 2 : Math.min(h * 0.28, 16);
  const shape = (i: number, dy = 0): Path2D => {
    if (round) { const p = new Path2D(); p.arc(w / 2, h / 2 + dy, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p; }
    if (!wide) return rounded(i, i + dy, w - i * 2, h - i * 2, Math.max(2, r - i));
    // a hull: slanted ends, narrower on top
    const s = h * 0.22, p = new Path2D();
    p.moveTo(s + i, i + dy); p.lineTo(w - s - i, i + dy); p.lineTo(w - i, h * 0.55 + dy); p.lineTo(w - i - 4, h - i + dy);
    p.lineTo(i + 4, h - i + dy); p.lineTo(i, h * 0.55 + dy); p.closePath();
    return p;
  };
  if (kind === 'track') {
    c.save(); c.clip(rounded(0, 0, w, h, h / 2));
    soil(c, 0, 0, w, h, o.seed);
    c.fillStyle = rgba(GRASS); c.fillRect(0, 0, w, Math.max(5, h * 0.16));
    c.fillStyle = '#69c45a'; c.fillRect(0, 0, w, Math.max(2, h * 0.06));
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, h - 5, w, 5);
    c.restore();
    c.lineWidth = 3; c.strokeStyle = INK; c.stroke(rounded(1.5, 1.5, w - 3, h - 3, h / 2));
    return;
  }
  if (kind === 'board' || (kind === 'plate' && o.color === P.board)) {
    c.save();
    c.shadowColor = 'rgba(5,10,25,0.6)'; c.shadowBlur = 14; c.shadowOffsetY = 6;
    c.fillStyle = rgba(NAVY); c.fill(shape(0));
    c.restore();
    c.save(); c.clip(shape(0));
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1f2a5a'); g.addColorStop(1, '#0a1430');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    let s = o.seed >>> 0 || 1;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < (w * h) / 600; i++) { c.fillStyle = `rgba(255,255,255,${0.25 + rnd() * 0.5})`; c.fillRect(rnd() * w, rnd() * h, 1.6, 1.6); }
    c.restore();
    c.lineWidth = 2.5; c.strokeStyle = 'rgba(127,230,238,0.45)'; c.stroke(shape(1.5));
    return;
  }
  const col = off ? 0x6b7486 : o.color;
  const dy = down ? 3 : 0;
  c.save();
  c.shadowColor = over ? rgba(GOLD, 0.9) : 'rgba(5,10,25,0.55)';
  c.shadowBlur = over ? 20 : down ? 4 : 10; c.shadowOffsetY = down ? 1 : 6;
  c.fillStyle = rgba(shadeColor(col, -0.45)); c.fill(shape(0, dy));
  c.restore();
  const rim = Math.max(3, Math.min(5, Math.round(h * 0.06)));
  const face = shape(rim, dy);
  const g = c.createLinearGradient(0, dy, 0, dy + h);
  g.addColorStop(0, rgba(shadeColor(col, 0.45))); g.addColorStop(0.45, rgba(col)); g.addColorStop(1, rgba(shadeColor(col, -0.38)));
  c.fillStyle = g; c.fill(face);
  c.save(); c.clip(face);
  if (!off) {
    const gl = c.createLinearGradient(0, dy, 0, dy + h * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.32)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, dy, w, h * 0.45);
  }
  c.fillStyle = 'rgba(0,0,0,0.16)'; c.fillRect(0, dy + h * 0.84, w, h * 0.16);
  // the rivet row along the hull
  if (!round && w >= 90) {
    c.fillStyle = 'rgba(0,0,0,0.25)';
    const ry = dy + h * 0.76;
    for (let x = wide ? h * 0.9 : 14; x < w - 14; x += 16) { c.beginPath(); c.arc(x, ry, Math.max(1.4, h * 0.022), 0, Math.PI * 2); c.fill(); }
  }
  c.restore();
  if (wide && !off) star(c, h * 0.55, dy + h * 0.46, h * 0.17, 'rgba(255,255,255,0.92)');
  c.lineWidth = 2; c.strokeStyle = INK; c.stroke(shape(0.5, dy));
  if (on || over) {
    c.save();
    c.shadowColor = rgba(GOLD, 0.95); c.shadowBlur = 8;
    c.lineWidth = over ? 4 : 3.5; c.strokeStyle = rgba(P.trim); c.stroke(shape(1.5, dy));
    c.restore();
  }
};

/** The how-to card and the pause and result screens' card: the morning sky over two mountain ranges. */
const skyCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 18);
  c.save();
  c.shadowColor = 'rgba(5,10,25,0.6)'; c.shadowBlur = 20; c.shadowOffsetY = 8;
  c.fillStyle = INK; c.fill(shape);
  c.restore();
  const inner = rounded(5, 5, w - 10, h - 10, 14);
  c.save(); c.clip(inner);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#9fd2ff'); g.addColorStop(0.65, '#e4f3ff'); g.addColorStop(1, '#ffe8c8');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  // the sun's glow at the top right and the two ranges along the bottom, faint under the text
  const sun = c.createRadialGradient(w * 0.86, h * 0.18, 4, w * 0.86, h * 0.18, h * 0.5);
  sun.addColorStop(0, 'rgba(255,246,208,0.9)'); sun.addColorStop(1, 'rgba(255,246,208,0)');
  c.fillStyle = sun; c.fillRect(0, 0, w, h);
  for (const [base, amp, col, seed] of [[h * 0.82, h * 0.16, 'rgba(134,172,214,0.45)', 3], [h * 0.9, h * 0.1, 'rgba(95,141,184,0.45)', 7]] as const) {
    let s = seed;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    c.fillStyle = col; c.beginPath(); c.moveTo(0, h);
    for (let x = 0, y = base; x <= w + 60; x += 40 + rnd() * 60, y = base - rnd() * amp) c.lineTo(x, y);
    c.lineTo(w, h); c.closePath(); c.fill();
  }
  c.fillStyle = 'rgba(63,154,60,0.55)'; c.fillRect(0, h - 12, w, 12);
  c.restore();
  c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.7)'; c.stroke(rounded(7, 7, w - 14, h - 14, 12));
  // the two team stars on the top corners
  star(c, 30, 30, 10, rgba(TEAL)); star(c, w - 30, 30, 10, rgba(CORAL));
};

/** The emblem: the teal tank on its hill lobbing a shell along a dotted arc, a setting sun behind. */
export function duelEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  const sun = c.createRadialGradient(118 * u, 92 * u, 4 * u, 118 * u, 92 * u, 92 * u);
  sun.addColorStop(0, 'rgba(255,240,192,1)'); sun.addColorStop(0.3, 'rgba(255,176,112,0.85)'); sun.addColorStop(1, 'rgba(255,154,98,0)');
  c.fillStyle = sun; c.fillRect(0, 0, size, size);
  c.fillStyle = '#fff6dc'; c.beginPath(); c.arc(118 * u, 92 * u, 26 * u, 0, Math.PI * 2); c.fill();
  // the hill
  c.fillStyle = INK; c.beginPath(); c.ellipse(70 * u, 196 * u, 92 * u, 46 * u, 0, Math.PI, 0); c.fill();
  c.fillStyle = rgba(GRASS); c.beginPath(); c.ellipse(70 * u, 198 * u, 88 * u, 42 * u, 0, Math.PI, 0); c.fill();
  c.fillStyle = '#69c45a'; c.beginPath(); c.ellipse(70 * u, 199 * u, 84 * u, 37 * u, 0, Math.PI, Math.PI * 1.5); c.fill();
  // the dotted arc and the shell at its top right
  c.fillStyle = '#ffffff';
  for (let k = 0; k < 9; k++) {
    const t = k / 9, x = 86 * u + t * 96 * u, y = 118 * u - Math.sin(t * Math.PI * 0.85) * 70 * u;
    c.globalAlpha = 0.35 + t * 0.6; c.beginPath(); c.arc(x, y, (2.2 + t * 1.6) * u, 0, Math.PI * 2); c.fill();
  }
  c.globalAlpha = 1;
  c.save(); c.translate(178 * u, 72 * u); c.rotate(0.5);
  c.fillStyle = INK; c.fill(rounded(-12 * u, -7 * u, 24 * u, 14 * u, 7 * u));
  c.fillStyle = '#2b2f38'; c.fill(rounded(-10 * u, -5 * u, 20 * u, 10 * u, 5 * u));
  c.fillStyle = '#c9a34a'; c.fillRect(-9 * u, -4 * u, 5 * u, 8 * u);
  c.restore();
  // the tank: treads, hull, dome, barrel raised towards the arc, the star
  c.save(); c.translate(62 * u, 150 * u); c.rotate(-0.12);
  const s = 1.15 * u;
  c.save(); c.translate(0, -36 * s); c.rotate(-0.72);
  c.fillStyle = INK; c.fill(rounded(-2 * s, -7 * s, 52 * s, 14 * s, 6 * s));
  c.fillStyle = '#5b6476'; c.fill(rounded(0, -4.5 * s, 48 * s, 9 * s, 4 * s));
  c.fillStyle = '#9aa3b5'; c.fillRect(2 * s, -4 * s, 42 * s, 2.5 * s);
  c.restore();
  c.fillStyle = INK; c.fill(rounded(-58 * s, -12 * s, 116 * s, 28 * s, 14 * s));
  c.fillStyle = '#2b313c'; c.fill(rounded(-55 * s, -9 * s, 110 * s, 22 * s, 11 * s));
  for (let k = 0; k < 6; k++) { c.fillStyle = '#8a93a4'; c.beginPath(); c.arc((-42 + k * 16.8) * s, 2 * s, 6 * s, 0, Math.PI * 2); c.fill(); }
  const hg = c.createLinearGradient(0, -30 * s, 0, -10 * s);
  hg.addColorStop(0, '#7fe6ee'); hg.addColorStop(0.45, rgba(TEAL)); hg.addColorStop(1, '#137480');
  c.fillStyle = INK; c.beginPath(); c.moveTo(-50 * s, -32 * s); c.lineTo(50 * s, -32 * s); c.lineTo(63 * s, -12 * s); c.lineTo(-63 * s, -12 * s); c.closePath(); c.fill();
  c.fillStyle = hg; c.beginPath(); c.moveTo(-48 * s, -30 * s); c.lineTo(48 * s, -30 * s); c.lineTo(59 * s, -14 * s); c.lineTo(-59 * s, -14 * s); c.closePath(); c.fill();
  c.fillStyle = INK; c.beginPath(); c.ellipse(0, -30 * s, 30 * s, 21 * s, 0, Math.PI, 0); c.fill();
  c.fillStyle = hg; c.beginPath(); c.ellipse(0, -30 * s, 27 * s, 18 * s, 0, Math.PI, 0); c.fill();
  star(c, -30 * s, -22 * s, 6 * s, '#ffffff');
  c.restore();
}

/** Round the screen: rolling hills of grass over soil, a starred team badge in each corner. */
const HILLS: BorderStyle = {
  thick: 18,
  inset: 4,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 0, len, thick);
    soil(c, 0, 1, len, thick - 2, 9);
    // the grass lip on the inner side, rolling gently
    c.fillStyle = rgba(GRASS);
    c.beginPath(); c.moveTo(0, thick);
    for (let x = 0; x <= len; x += 8) c.lineTo(x, thick - 6 - Math.sin(x / 47) * 2.5);
    c.lineTo(len, thick); c.closePath(); c.fill();
    c.fillStyle = '#69c45a';
    for (let x = 0; x <= len; x += 8) c.fillRect(x, thick - 7 - Math.sin(x / 47) * 2.5, 8, 2);
  },
  corner: {
    size: 50,
    inset: 0,
    draw(c, s) {
      const g = c.createLinearGradient(0, 0, 0, s);
      g.addColorStop(0, '#7fe6ee'); g.addColorStop(0.5, rgba(TEAL)); g.addColorStop(1, '#137480');
      c.fillStyle = INK; c.beginPath(); c.arc(s / 2, s / 2, s / 2 - 1, 0, Math.PI * 2); c.fill();
      c.fillStyle = g; c.beginPath(); c.arc(s / 2, s / 2, s / 2 - 4, 0, Math.PI * 2); c.fill();
      c.strokeStyle = rgba(GOLD); c.lineWidth = 2; c.beginPath(); c.arc(s / 2, s / 2, s / 2 - 7, 0, Math.PI * 2); c.stroke();
      star(c, s / 2, s / 2 + 1, s * 0.24, '#ffffff');
    },
  },
};

/**
 * The HUD chips: a navy armour plate like the boards, a bevelled top, the teal rim of the board
 * and a rivet in each corner (in the end caps, so the 3-slice stretch leaves them round).
 */
export const HUD_SKIN: HudSkin = {
  pad: 10,
  font: SAIRA_STENCIL_ONE,
  weight: '400',
  text: '#ffffff',
  caption: '#ffd23f',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const r = Math.min(h * 0.28, 12);
    const shape = rounded(0, 0, w, h, r);
    c.save(); c.shadowColor = 'rgba(5,10,25,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = rgba(NAVY, 0.94); c.fill(shape); c.restore();
    c.save(); c.clip(shape);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(48,66,120,0.92)'); g.addColorStop(0.5, 'rgba(24,38,78,0.92)'); g.addColorStop(1, 'rgba(10,20,46,0.95)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.14)'; c.fillRect(0, 0, w, 2.5);
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(0, h - 3, w, 3);
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(127,230,238,0.55)'; c.stroke(rounded(3, 3, w - 6, h - 6, Math.max(2, r - 2)));
    c.lineWidth = 2; c.strokeStyle = INK; c.stroke(rounded(0.5, 0.5, w - 1, h - 1, r));
    // rivets in the corners
    const k = Math.max(7, Math.min(9, h * 0.16));
    for (const [x, y] of [[k, k], [w - k, k], [k, h - k], [w - k, h - k]]) {
      const rg = c.createRadialGradient(x - 0.8, y - 0.8, 0.3, x, y, 2.6);
      rg.addColorStop(0, '#dfe8f8'); rg.addColorStop(1, '#4a5a80');
      c.fillStyle = rg; c.beginPath(); c.arc(x, y, 2.2, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  },
};

export const DUEL_THEME: MenuTheme = {
  font: SAIRA_STENCIL_ONE,
  fontScale: 0.95,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: CORAL, secondary: TEAL, board: NAVY, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#a9c4e8', accent: '#ffd23f',
    heading: '#d23a42', body: INK, icon: 0xffffff, shade: 0x0a1226,
  },
  logo: {
    fill: ['#ffffff', '#ffe08a', '#ffb347'],
    outline: INK,
    outlineWidth: 0.13,
    rim: '#7fe6ee',
    depth: '#7a2a10',
    shadow: 'rgba(5,10,25,0.6)',
    size: 128,
    upper: true,
    lineHeight: 0.95,
    emblem: { draw: duelEmblem, size: 210, overlap: 0.22 },
  },
  skin: hullPainter,
  frame: { border: HILLS, notes: skyCard, vignette: 0.5, dim: 0.18 },
  overlays: { lose: '#c2373e', win: '#1f8a4a', titles: ['champion', 'defeat'] },
  hud: HUD_SKIN,
};
