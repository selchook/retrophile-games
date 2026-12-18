// Apex Cup's menu theme (src/core/menu-theme.ts): Racing Sans One on a race day. The buttons are
// glossy livery panels (a slanted cut on the corners, a racing stripe, a strip of red and white
// kerb along the bottom), the switches sit in a strip of asphalt, a red and white kerb runs round
// the screen with a chequered flag in each corner, the how-to and the inner screens are on a
// white pit board with a chequered band, and a little race car leaps out of a laurel of chequered
// flags behind the logo. Every piece is painted once on a canvas (the core caches it under the
// Ayvago intro); nothing here runs in play.
import { shadeColor, STEERING_PIECES, type MenuTheme, type SkinPainter, type BorderStyle, type HudSkin } from '@core';
import { RACING_SANS_ONE } from '@core/fonts/racing-sans-one';
import { prebakePanels, PANEL_PIECES, panelCards } from './panels';
import { prebakeCallouts } from './callouts';
import { GARAGE_PIECES } from './garage-menu';

export const RED = 0xe23b2e, ASPHALT = 0x2c313b, YELLOW = 0xffd23f, GREEN = 0x2f9e55, BLUE = 0x2f6fd6;
export const INK = '#16181d';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

export function rng(seed: number): () => number {
  let s = (seed >>> 0) % 2147483647 || 1;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

/** A panel with two opposite corners cut on a slant (a racing livery shape). */
function slant(x: number, y: number, w: number, h: number, k: number): Path2D {
  k = Math.min(k, w / 4, h / 2);
  const r = Math.min(6, h / 6);
  const p = new Path2D();
  p.moveTo(x + k, y);
  p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r);
  p.lineTo(x + w, y + h - k); p.lineTo(x + w - k, y + h);
  p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r);
  p.lineTo(x, y + k);
  p.closePath();
  return p;
}

/** Red and white kerb blocks along a strip (x, y, w, h), slanted. */
function kerb(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, step = h * 1.6): void {
  c.save();
  c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.fillStyle = '#f4f4f2'; c.fillRect(x, y, w, h);
  c.fillStyle = rgba(RED);
  for (let i = -h, k = 0; i < w + h; i += step, k++) {
    if (k % 2) continue;
    c.beginPath(); c.moveTo(x + i, y + h); c.lineTo(x + i + step, y + h); c.lineTo(x + i + step + h * 0.5, y); c.lineTo(x + i + h * 0.5, y); c.closePath(); c.fill();
  }
  c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(x, y + h - 2, w, 2);
  c.restore();
}

/** A chequered patch (cols × rows squares of `s`). */
function checks(c: CanvasRenderingContext2D, x: number, y: number, cols: number, rows: number, s: number, a = 1): void {
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    c.fillStyle = (i + j) % 2 ? `rgba(17,17,17,${a})` : `rgba(246,246,246,${a})`;
    c.fillRect(x + i * s, y + j * s, s, s);
  }
}

/**
 * The livery skin: a glossy slanted panel in the piece's colour with a pale racing stripe, a kerb
 * strip along the bottom of the big buttons, a gloss highlight on top. Hover glows yellow, a press
 * sinks it, the chosen switch segment has a yellow rim, a disabled panel is flat grey. The
 * switch's track is a strip of asphalt with a dashed white line.
 */
const liveryPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const k = Math.min(16, h * 0.28);
  const shape = (i: number): Path2D => {
    if (!round) return slant(i, i, w - i * 2, h - i * 2, k - i * 0.5);
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const outer = shape(0);
  c.save();
  c.translate(0, down ? 3 : 0);
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.95) : 'rgba(5,6,10,0.55)';
  c.shadowBlur = down ? 3 : over ? 16 : 9;
  c.shadowOffsetY = down ? 1 : over ? 3 : 6;
  c.fillStyle = '#000'; c.fill(outer);
  c.restore();
  if (kind === 'track') {
    c.fillStyle = '#23262d'; c.fill(outer);
    c.save(); c.clip(outer);
    const r = rng(o.seed);
    for (let i = 0; i < w * h / 40; i++) { c.fillStyle = `rgba(255,255,255,${r() * 0.05})`; c.fillRect(r() * w, r() * h, 1.5, 1.5); }
    c.fillStyle = 'rgba(255,255,255,0.16)';
    for (let x = 6; x < w; x += 30) c.fillRect(x, h / 2 - 1.5, 16, 3);
    const sh = c.createLinearGradient(0, 0, 0, h);
    sh.addColorStop(0, 'rgba(0,0,0,0.55)'); sh.addColorStop(0.35, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(255,255,255,0.05)');
    c.fillStyle = sh; c.fillRect(0, 0, w, h);
    c.restore();
    c.lineWidth = 3; c.strokeStyle = '#f4f4f2'; c.stroke(outer);
    c.lineWidth = 1.2; c.strokeStyle = '#0a0a0a'; c.stroke(outer);
    c.restore();
    return;
  }
  const col = off ? 0x6b7078 : o.color;
  const body = c.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0.05 : 0.32)));
  body.addColorStop(0.5, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.3)));
  c.fillStyle = body; c.fill(outer);
  c.save();
  c.clip(outer);
  if (!round && !off) {
    // a pale racing stripe across the panel, on the slant
    c.fillStyle = 'rgba(255,255,255,0.13)';
    const sx = w * 0.62;
    c.beginPath(); c.moveTo(sx, 0); c.lineTo(sx + h * 0.5, 0); c.lineTo(sx + h * 0.1, h); c.lineTo(sx - h * 0.4, h); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.08)';
    c.beginPath(); c.moveTo(sx + h * 0.62, 0); c.lineTo(sx + h * 0.78, 0); c.lineTo(sx + h * 0.38, h); c.lineTo(sx + h * 0.22, h); c.closePath(); c.fill();
  }
  if (kind === 'board') {
    // a carbon weave on the garage boards
    for (let y = 0; y < h; y += 6) for (let x = (y / 6) % 2 ? 0 : 6; x < w; x += 12) { c.fillStyle = 'rgba(255,255,255,0.035)'; c.fillRect(x, y, 6, 6); }
  }
  // the kerb strip along the bottom of big buttons and boards
  if (!round && !off && (kind === 'board' || (kind === 'button' && w >= 180 && h >= 64))) kerb(c, 0, h - 9, w, 9, 14);
  // gloss
  const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
  gl.addColorStop(0, `rgba(255,255,255,${down ? 0.1 : 0.32})`); gl.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.5);
  if (down) {
    const top = c.createLinearGradient(0, 0, 0, 14);
    top.addColorStop(0, 'rgba(0,0,0,0.4)'); top.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = top; c.fillRect(0, 0, w, 14);
  }
  c.restore();
  c.lineWidth = 2.4; c.strokeStyle = rgba(shadeColor(col, -0.65)); c.stroke(outer);
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,0.35)'; c.stroke(shape(3));
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.95); c.shadowBlur = over ? 12 : 7;
    c.lineWidth = over ? 4 : 3.5; c.strokeStyle = rgba(P.trim); c.stroke(shape(1.5));
    c.restore();
  }
  c.restore();
};

/** The pit board behind the how-to and the inner screens: white with a chequered band on top. */
export function pitBoard(c: CanvasRenderingContext2D, w: number, h: number): void {
  const shape = slant(0, 0, w, h, 26);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 16; c.shadowOffsetY = 8;
  c.fillStyle = '#f3f4f6'; c.fill(shape);
  c.restore();
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#dfe3e8');
  c.fillStyle = g; c.fill(shape);
  c.save();
  c.clip(shape);
  // the chequered band on top, a thin red line under it
  const s = 7;
  checks(c, 0, 0, Math.ceil(w / s), 2, s);
  c.fillStyle = rgba(RED); c.fillRect(0, s * 2, w, 4);
  // a faint speed-line pattern
  c.strokeStyle = 'rgba(40,50,70,0.05)'; c.lineWidth = 2;
  for (let x = -h; x < w; x += 26) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + h * 0.45, 0); c.stroke(); }
  // a red and white kerb in the bottom corners
  kerb(c, 0, h - 10, Math.min(110, w * 0.2), 10, 14);
  kerb(c, w - Math.min(110, w * 0.2), h - 10, Math.min(110, w * 0.2), 10, 14);
  c.restore();
  c.lineWidth = 3; c.strokeStyle = '#2c313b'; c.stroke(shape);
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,0.8)'; c.stroke(slant(5, 5, w - 10, h - 10, 22));
}

/** Red and white kerb round the screen, a chequered flag in each corner. */
const KERB_BORDER: BorderStyle = {
  thick: 16,
  inset: 0,
  edge: (c, len, thick) => {
    kerb(c, 0, 0, len, thick, 22);
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(0, 0, len, 1.5);
  },
  corner: {
    size: 66,
    inset: 0,
    draw: (c, s) => {
      c.save();
      c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 4; c.shadowOffsetY = 2;
      c.strokeStyle = '#d8dde3'; c.lineWidth = 3.5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(s * 0.14, s * 0.94); c.lineTo(s * 0.14, s * 0.1); c.stroke();
      c.restore();
      const fw = s * 0.72, fh = s * 0.46, x0 = s * 0.16, y0 = s * 0.1, n = 5, m = 3;
      const wave = (u: number) => Math.sin(u * Math.PI * 1.7) * s * 0.05;
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        const u0 = i / n, u1 = (i + 1) / n;
        c.fillStyle = (i + j) % 2 ? '#111' : '#f4f4f4';
        c.beginPath();
        c.moveTo(x0 + u0 * fw, y0 + (j / m) * fh + wave(u0)); c.lineTo(x0 + u1 * fw, y0 + (j / m) * fh + wave(u1));
        c.lineTo(x0 + u1 * fw, y0 + ((j + 1) / m) * fh + wave(u1)); c.lineTo(x0 + u0 * fw, y0 + ((j + 1) / m) * fh + wave(u0));
        c.closePath(); c.fill();
      }
    },
  },
};

/** A little top-down race car (for the emblem), nose up, `u` px per unit. */
export function topCar(c: CanvasRenderingContext2D, u: number, color: string): void {
  c.lineJoin = 'round';
  // tyres
  c.fillStyle = '#15171b';
  for (const [x, y] of [[-15, -20], [15, -20], [-15, 18], [15, 18]]) { c.beginPath(); c.roundRect((x - 5) * u, (y - 8) * u, 10 * u, 16 * u, 3 * u); c.fill(); }
  // the front wing and the rear wing
  c.fillStyle = '#f4f4f2'; c.strokeStyle = INK; c.lineWidth = 2 * u;
  c.beginPath(); c.roundRect(-19 * u, -36 * u, 38 * u, 7 * u, 2 * u); c.fill(); c.stroke();
  c.beginPath(); c.roundRect(-18 * u, 28 * u, 36 * u, 8 * u, 2 * u); c.fill(); c.stroke();
  // the body: a long nose, the side pods
  const b = new Path2D();
  b.moveTo(0, -38 * u); b.quadraticCurveTo(6 * u, -30 * u, 6 * u, -14 * u); b.lineTo(12 * u, -6 * u); b.lineTo(12 * u, 20 * u);
  b.quadraticCurveTo(10 * u, 30 * u, 0, 30 * u); b.quadraticCurveTo(-10 * u, 30 * u, -12 * u, 20 * u); b.lineTo(-12 * u, -6 * u);
  b.lineTo(-6 * u, -14 * u); b.quadraticCurveTo(-6 * u, -30 * u, 0, -38 * u); b.closePath();
  const g = c.createLinearGradient(-12 * u, 0, 12 * u, 0);
  g.addColorStop(0, shade(color, -0.25)); g.addColorStop(0.45, shade(color, 0.25)); g.addColorStop(1, shade(color, -0.3));
  c.fillStyle = g; c.fill(b);
  c.lineWidth = 2.4 * u; c.stroke(b);
  // the white stripe and number roundel, the cockpit
  c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillRect(-2 * u, -34 * u, 4 * u, 20 * u);
  c.fillStyle = '#f4f4f2'; c.beginPath(); c.arc(0, 14 * u, 6 * u, 0, Math.PI * 2); c.fill(); c.lineWidth = 1.4 * u; c.stroke();
  c.fillStyle = '#1f2a3a'; c.beginPath(); c.ellipse(0, 0, 5 * u, 8 * u, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(0, -1 * u, 3 * u, 0, Math.PI * 2); c.fill();
}
const shade = (hex: string, k: number): string => {
  const n = shadeColor(parseInt(hex.slice(1), 16), k);
  return '#' + n.toString(16).padStart(6, '0');
};

/** The emblem behind the logo: a race car between two crossed chequered flags, in a laurel. */
export function cupEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 0, 6 * u, 0, 0, 50 * u);
  halo.addColorStop(0, 'rgba(255,210,63,0.55)'); halo.addColorStop(1, 'rgba(255,210,63,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  // the laurel: leaves along two arcs
  for (const sgn of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 2 + sgn * (0.45 + i * 0.26);
      const x = Math.cos(a) * 40 * u, y = Math.sin(a) * 40 * u;
      c.save(); c.translate(x, y); c.rotate(a + sgn * 1.2);
      c.fillStyle = i % 2 ? '#2f8a45' : '#3fb05a'; c.strokeStyle = '#123a1e'; c.lineWidth = 1.2 * u;
      c.beginPath(); c.ellipse(0, 0, 7 * u, 3.2 * u, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.restore();
    }
  }
  // the two flags, crossed behind the car
  for (const sgn of [-1, 1]) {
    c.save();
    c.rotate(sgn * 0.62);
    c.strokeStyle = '#d8dde3'; c.lineWidth = 3 * u; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, 34 * u); c.lineTo(0, -40 * u); c.stroke();
    c.translate(sgn > 0 ? 0 : -26 * u, -40 * u);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
      c.fillStyle = (i + j) % 2 ? '#111' : '#f6f6f6';
      c.fillRect(i * 5.2 * u, j * 5.2 * u + Math.sin(i * 1.3) * 1.2 * u, 5.4 * u, 5.4 * u);
    }
    c.restore();
  }
  c.rotate(-0.12);
  c.scale(0.82, 0.82);
  topCar(c, u, '#e23b2e');
  c.restore();
}

/**
 * The HUD chips (and the pause button): a livery panel in the track's asphalt with the slanted
 * corners of the menu's buttons, a white rim with a black hairline, a gloss on top and a red
 * racing line along its foot. The slanted corners sit in the end caps; the asphalt, the gloss and
 * the red line run plain in between.
 */
const HUD_SKIN: HudSkin = {
  pad: 10,
  font: RACING_SANS_ONE,
  weight: 'normal',
  text: '#ffffff',
  caption: '#ffd23f',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const k = Math.min(14, h * 0.26);
    const outer = slant(0, 0, w, h, k);
    c.save();
    c.shadowColor = 'rgba(5,6,10,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 4;
    const body = c.createLinearGradient(0, 0, 0, h);
    body.addColorStop(0, 'rgba(58,63,74,0.96)'); body.addColorStop(0.5, 'rgba(38,42,50,0.96)'); body.addColorStop(1, 'rgba(22,24,29,0.96)');
    c.fillStyle = body; c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    const gl = c.createLinearGradient(0, 0, 0, h * 0.45);
    gl.addColorStop(0, 'rgba(255,255,255,0.14)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.45);
    c.fillStyle = rgba(RED); c.fillRect(0, h - 6, w, 3);
    c.restore();
    c.lineWidth = 2.5; c.strokeStyle = '#f4f4f2'; c.stroke(slant(1.25, 1.25, w - 2.5, h - 2.5, k - 0.6));
    c.lineWidth = 1.2; c.strokeStyle = '#0a0a0a'; c.stroke(outer);
    c.restore();
  },
};

export const APEX_THEME: MenuTheme = {
  font: RACING_SANS_ONE,
  fontScale: 1,
  palette: {
    primary: RED, secondary: ASPHALT, board: ASPHALT, trim: YELLOW,
    label: '#ffffff', labelStroke: INK, muted: '#a9b0b8', accent: '#ffd23f',
    heading: '#c22a1e', body: '#1d1f24', icon: 0xffffff, shade: 0x0a0c12,
  },
  logo: {
    fill: ['#fff6d0', '#ffd23f', '#ff7a1a', '#e23b2e'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#f4f4f2',
    depth: '#5a140c',
    size: 118,
    lineHeight: 0.9,
    emblem: { draw: cupEmblem, size: 190, overlap: 0.4 },
  },
  skin: liveryPainter,
  // the steering switch (touch screens), the menu's GARAGE button and the garage's boards in the same skin
  pieces: [...STEERING_PIECES, ...GARAGE_PIECES, ...PANEL_PIECES],
  frame: { border: KERB_BORDER, notes: pitBoard, vignette: 0.5, dim: 0 },
  overlays: { lose: '#c22a1e', titles: ['champion', 'champDone', 'outOfEntries'] },
  // the results, the garage and the cup standings of this run's orientation (a getter: the theme is
  // built before launch() decides the orientation)
  get cards() { return panelCards(); },
  prebake: (scene) => { prebakePanels(scene); prebakeCallouts(scene); },
  hud: HUD_SKIN,
};
