// The Ayvago Winter Cup's menu theme (src/core/menu-theme.ts): Racing Sans One, ice blue, deep navy and a
// warm red. The buttons are blocks of clear ice with snow heaped on top (PLAY in red, like a
// knitted winter scarf, the rest in glacier blue), the switches sit in a groove of dark ice, a
// frame of icicles with a snowflake in each corner hangs round the screen, the how-to is a sheet
// of frosted glass with snow on its top edge, and a six-armed ice crystal with a gold star in its
// heart stands behind the logo. Every piece is painted once on a canvas (the core caches it under
// the Ayvago intro); nothing here runs in play.
import { shadeColor, labelTexture, overlayHeadingStyle, t, type MenuTheme, type SkinPainter, type BorderStyle, type HudSkin } from '@core';
import { RACING_SANS_ONE } from '@core/fonts/racing-sans-one';
import { prebakeCup, boardCard, eventCard } from './panels';
import { prebakeCallouts, INK } from './callouts';
import { ordinal } from './strings';

export const RED = 0xe8453c, ICE = 0x2f8fd8, NAVY = 0x10284f, FROST = 0x9fdcff, GOLD = 0xffc233;

function rng(seed: number): () => number {
  let s = (seed >>> 0) % 2147483647 || 1;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A heap of snow along the top edge from x0 to x1 at y, with soft bumps and a drip or two. */
function snowCap(c: CanvasRenderingContext2D, x0: number, x1: number, y: number, depth: number, r: () => number): void {
  c.save();
  c.beginPath();
  c.moveTo(x0, y + depth * 0.4);
  const n = Math.max(3, Math.round((x1 - x0) / (depth * 2.2)));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const bump = depth * (0.7 + r() * 0.5);
    c.quadraticCurveTo(x - (x1 - x0) / n / 2, y - bump * 0.55, x, y - bump * 0.15);
  }
  c.lineTo(x1, y + depth * 0.4);
  // the underside: a wavy line with drips hanging down
  for (let i = n; i >= 0; i--) {
    const x = x0 + ((x1 - x0) * i) / n;
    const drip = r() < 0.3 ? depth * (0.6 + r() * 0.9) : depth * (0.25 + r() * 0.25);
    c.quadraticCurveTo(x + (x1 - x0) / n / 2, y + drip, x, y + depth * 0.35);
  }
  c.closePath();
  c.shadowColor = 'rgba(10,30,70,0.35)';
  c.shadowBlur = 4;
  c.shadowOffsetY = 2;
  const g = c.createLinearGradient(0, y - depth, 0, y + depth);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#d6e9f8');
  c.fillStyle = g;
  c.fill();
  c.restore();
}

/** A six-armed snowflake centred on (x, y), radius r. */
function snowflake(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, width = Math.max(1.2, r * 0.12)): void {
  c.save();
  c.translate(x, y);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    c.save();
    c.rotate((i * Math.PI) / 3);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -r);
    for (const k of [0.45, 0.7]) {
      const b = r * (k === 0.45 ? 0.32 : 0.22);
      c.moveTo(0, -r * k);
      c.lineTo(-b, -r * k - b);
      c.moveTo(0, -r * k);
      c.lineTo(b, -r * k - b);
    }
    c.stroke();
    c.restore();
  }
  c.restore();
}

/**
 * The ice skin: each piece is a block of clear ice in the piece's colour (PLAY red, the rest
 * glacier blue) with a bevelled lit top, frost streaks inside and snow heaped on the top edge.
 * Hover glows frosty cyan, a press sinks the block, the chosen switch segment wears a cyan rim, a
 * disabled block is grey. The switch's track is a groove of dark ice with snow specks.
 */
const icePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette, r = rng(o.seed);
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(12, h * 0.22);
  const outer = round ? (() => { const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2, 0, Math.PI * 2); return p; })() : rounded(0, 0, w, h, rad);
  c.save();
  c.translate(0, down ? 3 : 0);
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.95) : 'rgba(5,15,40,0.55)';
  c.shadowBlur = down ? 3 : over ? 16 : 10;
  c.shadowOffsetY = down ? 1 : over ? 3 : 6;
  c.fillStyle = '#000';
  c.fill(outer);
  c.restore();
  if (kind === 'track') {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(shadeColor(NAVY, -0.3)));
    g.addColorStop(1, rgba(NAVY));
    c.fillStyle = g;
    c.fill(outer);
    c.save();
    c.clip(outer);
    for (let i = 0; i < (w * h) / 60; i++) { c.fillStyle = `rgba(255,255,255,${0.08 + r() * 0.15})`; c.fillRect(r() * w, r() * h, 1.6, 1.6); }
    c.restore();
    c.lineWidth = 2;
    c.strokeStyle = rgba(FROST, 0.55);
    c.stroke(outer);
    c.restore();
    return;
  }
  const col = off ? 0x8b97a8 : o.color;
  c.save();
  c.clip(outer);
  const body = c.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0.1 : 0.35)));
  body.addColorStop(0.5, rgba(shadeColor(col, 0.02)));
  body.addColorStop(1, rgba(shadeColor(col, -0.32)));
  c.fillStyle = body;
  c.fillRect(0, 0, w, h);
  // frost streaks and tiny bubbles inside the ice
  c.strokeStyle = 'rgba(255,255,255,0.16)';
  c.lineWidth = 1.2;
  for (let i = 0; i < Math.max(3, w / 40); i++) {
    const x = r() * w, y = r() * h;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 10 + r() * 30, y + (r() - 0.5) * 14);
    c.stroke();
  }
  for (let i = 0; i < w / 14; i++) { c.fillStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); c.arc(r() * w, h * 0.3 + r() * h * 0.6, 0.8 + r() * 1.6, 0, Math.PI * 2); c.fill(); }
  // a glassy sheen across the top half
  const sh = c.createLinearGradient(0, 0, 0, h * 0.55);
  sh.addColorStop(0, 'rgba(255,255,255,0.38)');
  sh.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = sh;
  c.fillRect(0, 0, w, h * 0.55);
  if (kind === 'board') {
    c.fillStyle = 'rgba(255,255,255,0.05)';
    for (let x = -h; x < w; x += 22) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + h, 0); c.lineTo(x + h + 8, 0); c.lineTo(x + 8, h); c.fill(); }
  }
  c.restore();
  c.lineWidth = 2.2;
  c.strokeStyle = rgba(shadeColor(col, -0.6));
  c.stroke(outer);
  // a thin bright inner edge
  c.lineWidth = 1.4;
  c.strokeStyle = 'rgba(255,255,255,0.45)';
  c.stroke(round ? (() => { const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - 3, 0, Math.PI * 2); return p; })() : rounded(3, 3, w - 6, h - 6, Math.max(2, rad - 3)));
  // snow on top of buttons and plates
  if (!off && (kind === 'button' || kind === 'plate') && h >= 30) snowCap(c, rad * 0.6, w - rad * 0.6, 2, Math.min(9, h * 0.13), r);
  if (!off && round && w >= 40) snowCap(c, w * 0.22, w * 0.78, h * 0.1, Math.min(7, h * 0.1), r);
  if (!off && kind === 'button' && w >= 200) for (const x of [24, w - 24]) snowflake(c, x, h * 0.58, Math.min(10, h * 0.13), 'rgba(255,255,255,0.75)');
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.95);
    c.shadowBlur = over ? 12 : 7;
    c.lineWidth = over ? 4 : 3.5;
    c.strokeStyle = rgba(shadeColor(P.trim, 0.25));
    c.stroke(round ? outer : rounded(1.5, 1.5, w - 3, h - 3, rad));
    c.restore();
  }
  if (down) { c.fillStyle = 'rgba(0,0,0,0.12)'; c.fill(outer); }
  c.restore();
};

/** The frosted glass sheet behind the how-to and on the pause, result and cup screens. */
export function frostCard(c: CanvasRenderingContext2D, w: number, h: number): void {
  const shape = rounded(0, 0, w, h, 18);
  c.save();
  c.shadowColor = 'rgba(0,10,40,0.5)';
  c.shadowBlur = 16;
  c.shadowOffsetY = 8;
  c.fillStyle = '#f2f8ff';
  c.fill(shape);
  c.restore();
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#fbfdff');
  g.addColorStop(1, '#dcecfa');
  c.fillStyle = g;
  c.fill(shape);
  // frost creeping in from the corners
  c.save();
  c.clip(shape);
  const r = rng(Math.round(w * 7 + h));
  for (const [cx, cy] of [[0, 0], [w, 0], [0, h], [w, h]]) {
    const fg = c.createRadialGradient(cx, cy, 2, cx, cy, Math.min(w, h) * 0.45);
    fg.addColorStop(0, 'rgba(160,205,240,0.45)');
    fg.addColorStop(1, 'rgba(160,205,240,0)');
    c.fillStyle = fg;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 7; i++) {
      const a = r() * Math.PI * 2, d = r() * Math.min(w, h) * 0.22;
      snowflake(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d, 4 + r() * 7, 'rgba(255,255,255,0.7)', 1.2);
    }
  }
  c.restore();
  c.lineWidth = 3;
  c.strokeStyle = rgba(ICE, 0.65);
  c.stroke(rounded(7, 7, w - 14, h - 14, 12));
  c.lineWidth = 2;
  c.strokeStyle = rgba(shadeColor(ICE, -0.4));
  c.stroke(shape);
  snowCap(c, 16, w - 16, 3, 11, r);
}

/** A frame of icicles round the screen, hanging from a strip of snow, a snowflake in each corner. */
const ICICLE_BORDER: BorderStyle = {
  thick: 30,
  inset: 0,
  edge: (c, len, thick) => {
    const r = rng(Math.round(len));
    // the icicles first (behind the snow), different lengths
    for (let x = 6; x < len - 6; x += 9 + r() * 10) {
      const l = thick * (0.35 + r() * 0.6), wd = 3 + r() * 4;
      const g = c.createLinearGradient(0, 8, 0, 8 + l);
      g.addColorStop(0, 'rgba(225,244,255,0.95)');
      g.addColorStop(1, 'rgba(150,210,250,0.55)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x - wd, 8);
      c.lineTo(x + wd, 8);
      c.lineTo(x + r() * 1.5, 8 + l);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(80,140,200,0.35)';
      c.lineWidth = 0.8;
      c.stroke();
    }
    // the strip of snow along the edge
    c.save();
    c.shadowColor = 'rgba(10,30,70,0.35)';
    c.shadowBlur = 4;
    c.shadowOffsetY = 2;
    c.fillStyle = '#f7fbff';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(len, 0);
    c.lineTo(len, 7);
    for (let x = len; x >= 0; x -= 14) c.quadraticCurveTo(x - 7, 13 + r() * 4, x - 14, 8 + r() * 2);
    c.closePath();
    c.fill();
    c.restore();
  },
  corner: {
    size: 64,
    inset: 0,
    draw: (c, s) => {
      c.save();
      const g = c.createRadialGradient(s * 0.42, s * 0.42, 2, s * 0.42, s * 0.42, s * 0.42);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, s, s);
      c.shadowColor = 'rgba(10,40,90,0.6)';
      c.shadowBlur = 4;
      snowflake(c, s * 0.42, s * 0.42, s * 0.3, '#ffffff', 3.4);
      snowflake(c, s * 0.42, s * 0.42, s * 0.3, rgba(ICE), 1.4);
      c.restore();
    },
  },
};

/**
 * The emblem behind the logo: a large six-armed ice crystal, faceted and glinting, with a gold
 * star in its heart and a soft cold halo.
 */
export function crystalEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 0, 6 * u, 0, 0, 50 * u);
  halo.addColorStop(0, 'rgba(190,235,255,0.75)');
  halo.addColorStop(1, 'rgba(190,235,255,0)');
  c.fillStyle = halo;
  c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  // the arms: a faceted blade with two pairs of branches, light and shade on each side
  for (let i = 0; i < 6; i++) {
    c.save();
    c.rotate((i * Math.PI) / 3);
    const blade = (len: number, wd: number, y0: number) => {
      c.beginPath();
      c.moveTo(0, y0);
      c.lineTo(-wd, y0 - len * 0.25);
      c.lineTo(0, y0 - len);
      c.lineTo(wd, y0 - len * 0.25);
      c.closePath();
      const g = c.createLinearGradient(-wd, 0, wd, 0);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, '#cdeeff');
      g.addColorStop(0.51, '#7cc4f2');
      g.addColorStop(1, '#3d8fd6');
      c.fillStyle = g;
      c.fill();
      c.strokeStyle = '#123a72';
      c.lineWidth = 1.6 * u;
      c.stroke();
    };
    blade(44 * u, 6 * u, -4 * u);
    for (const [y, l] of [[-20, 16], [-31, 11]]) {
      for (const s of [-1, 1]) {
        c.save();
        c.translate(0, y * u);
        c.rotate(s * 0.95);
        blade(l * u, 3.2 * u, 0);
        c.restore();
      }
    }
    c.restore();
  }
  // the hexagonal heart and its gold star
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    const x = Math.cos(a) * 13 * u, y = Math.sin(a) * 13 * u;
    i ? c.lineTo(x, y) : c.moveTo(x, y);
  }
  c.closePath();
  const hg = c.createLinearGradient(0, -13 * u, 0, 13 * u);
  hg.addColorStop(0, '#e8f7ff');
  hg.addColorStop(1, '#5aa8e6');
  c.fillStyle = hg;
  c.fill();
  c.strokeStyle = '#123a72';
  c.lineWidth = 1.8 * u;
  c.stroke();
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? 3.6 * u : 8.5 * u;
    i ? c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  c.closePath();
  const sg = c.createRadialGradient(-2 * u, -3 * u, 1, 0, 0, 9 * u);
  sg.addColorStop(0, '#fff6c2');
  sg.addColorStop(1, '#e0a10e');
  c.fillStyle = sg;
  c.fill();
  c.strokeStyle = '#7a5206';
  c.lineWidth = 1.2 * u;
  c.stroke();
  // glints
  c.fillStyle = 'rgba(255,255,255,0.95)';
  for (const [x, y, s] of [[-24, -30, 3], [30, 12, 2.4], [-8, 36, 2]]) {
    c.beginPath();
    c.moveTo(x * u, (y - s * 2) * u); c.lineTo((x + s * 0.5) * u, y * u); c.lineTo(x * u, (y + s * 2) * u); c.lineTo((x - s * 0.5) * u, y * u);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo((x - s * 2) * u, y * u); c.lineTo(x * u, (y + s * 0.5) * u); c.lineTo((x + s * 2) * u, y * u); c.lineTo(x * u, (y - s * 0.5) * u);
    c.closePath();
    c.fill();
  }
  c.restore();
}

/**
 * The HUD chips: a block of deep night ice (dark, so the white readouts hold over bright snow) with
 * a glassy sheen, a frost rim and a band of snow along its top, heaped a little higher at the two
 * ends (in the end caps, which the 3-slice stretch leaves alone; the middle is a straight run).
 */
export const HUD_SKIN: HudSkin = {
  pad: 10,
  font: RACING_SANS_ONE,
  weight: '400',
  text: '#ffffff',
  caption: '#9fdcff',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(12, h * 0.3);
    const outer = rounded(0, 0, w, h, rad);
    c.save(); c.shadowColor = 'rgba(5,15,40,0.55)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = rgba(NAVY, 0.93); c.fill(outer); c.restore();
    c.save(); c.clip(outer);
    const body = c.createLinearGradient(0, 0, 0, h);
    body.addColorStop(0, rgba(shadeColor(ICE, -0.35), 0.9)); body.addColorStop(0.55, rgba(NAVY, 0.92)); body.addColorStop(1, rgba(shadeColor(NAVY, -0.35), 0.95));
    c.fillStyle = body; c.fillRect(0, 0, w, h);
    const sh = c.createLinearGradient(0, 0, 0, h * 0.5);
    sh.addColorStop(0, 'rgba(255,255,255,0.2)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = sh; c.fillRect(0, 0, w, h * 0.5);
    // the snow along the top: a straight band, heaped at both ends
    const sg = c.createLinearGradient(0, 0, 0, 5);
    sg.addColorStop(0, '#ffffff'); sg.addColorStop(1, '#d6e9f8');
    c.fillStyle = sg; c.fillRect(0, 0, w, 5);
    const e = Math.min(rad + 10, h / 2 + 4);
    for (const [x0, dir] of [[0, 1], [w, -1]] as const) {
      c.beginPath(); c.moveTo(x0, 0); c.lineTo(x0, 11);
      c.quadraticCurveTo(x0 + dir * e * 0.4, 11.5, x0 + dir * e, 4.8); c.lineTo(x0 + dir * e, 0); c.closePath(); c.fill();
    }
    c.fillStyle = 'rgba(120,170,220,0.5)'; c.fillRect(0, 5, w, 1);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = rgba(shadeColor(NAVY, -0.5)); c.stroke(outer);
    c.lineWidth = 1.3; c.strokeStyle = rgba(FROST, 0.55); c.stroke(rounded(2.5, 2.5, w - 5, h - 5, Math.max(2, rad - 2.5)));
    c.restore();
  },
};

export const FROST_THEME: MenuTheme = {
  font: RACING_SANS_ONE,
  fontScale: 0.92,
  palette: {
    primary: RED, secondary: ICE, board: NAVY, trim: FROST,
    label: '#ffffff', labelStroke: INK, muted: '#9fc0e6', accent: '#ffd23f',
    heading: '#2f62c8', body: '#14294d', icon: 0xffffff, shade: 0x06142e,
  },
  logo: {
    fill: ['#ffffff', '#d9f1ff', '#6fb6ee', '#2f62c8'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#ffffff',
    depth: '#0a1a38',
    size: 124,
    lineHeight: 0.92,
    emblem: { draw: crystalEmblem, size: 210, overlap: 0.4 },
  },
  skin: icePainter,
  frame: { border: ICICLE_BORDER, notes: frostCard, vignette: 0.45, dim: 0.22 },
  overlays: { lose: '#2f62c8', titles: ['champion', 'youWin', 'youLose', 'draw'] },
  hud: HUD_SKIN,
  // the event card, the results board and the medal table (panels.ts)
  get cards() { return [eventCard(), boardCard()]; },
  prebake: (scene) => {
    prebakeCup(scene);
    prebakeCallouts(scene);
    // the result heading of a 2nd, 3rd or 4th place ("YOU FINISHED 2nd"), as the result screen paints it
    for (let n = 2; n <= 4; n++) labelTexture(scene, t('placeTitle', { n: ordinal(n) }), overlayHeadingStyle(false));
  },
};
