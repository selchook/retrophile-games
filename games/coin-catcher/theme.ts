// Coin Catcher's menu theme (src/core/menu-theme.ts): Shrikhand, a treasure picnic on the meadow.
// PLAY is a gold coin stamped with its milled rim; the other buttons are blocks of the meadow's
// ground (a wavy grass cap over the dirt, as along the bottom of the field); the switches sit in a
// slot of the wicker basket, a woven wicker band runs round the screen with a gold coin in each
// corner, the how-to is written on the basket's gingham picnic cloth and a basket brimming with
// coins and a gem catches the falling gold behind the logo. Every piece is painted once on a
// canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { SHRIKHAND } from '@core/fonts/shrikhand';

export const GOLD = 0xf6c21c, DIRT = 0x9a6337, GRASS = 0x7ccf3a, WICKER = 0xb57538, WICKER_DK = 0x6b3e1f;
export const INK = '#3d200b';

export const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

export function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A basket weave inside the current clip: over-under strands in two shades, `step` px a strand. */
export function weave(c: CanvasRenderingContext2D, w: number, h: number, step: number, light: number, dark: number): void {
  c.fillStyle = rgba(dark); c.fillRect(0, 0, w, h);
  for (let y = 0, row = 0; y < h; y += step, row++) {
    for (let x = -step, col = 0; x < w + step; x += step * 2, col++) {
      const ox = x + (row % 2) * step;
      const g = c.createLinearGradient(0, y, 0, y + step);
      g.addColorStop(0, rgba(shadeColor(light, 0.25))); g.addColorStop(0.5, rgba(light)); g.addColorStop(1, rgba(shadeColor(light, -0.3)));
      c.fillStyle = g;
      c.fill(rounded(ox + 1, y + 1, step * 2 - 2, step - 2, (step - 2) / 2));
    }
  }
  // the upright stakes the strands weave round
  c.fillStyle = 'rgba(40,18,4,0.35)';
  for (let x = step; x < w; x += step * 2) c.fillRect(x - 1, 0, 2, h);
}

/** The ground's grass cap: a wavy strip of grass with a lighter lip, `h` px deep. */
export function grassCap(c: CanvasRenderingContext2D, w: number, h: number, wave: number): void {
  const p = new Path2D();
  p.moveTo(0, 0); p.lineTo(w, 0); p.lineTo(w, h * 0.7);
  const n = Math.max(3, Math.round(w / wave));
  for (let i = n; i >= 0; i--) {
    const x = (i / n) * w;
    p.lineTo(x, i % 2 ? h : h * 0.62);
  }
  p.closePath();
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, rgba(shadeColor(GRASS, 0.3))); g.addColorStop(1, rgba(shadeColor(GRASS, -0.2)));
  c.fillStyle = g; c.fill(p);
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(0, 0, w, Math.max(2, h * 0.14));
}

/** The milled rim of a coin: little notches round an ellipse-free rounded rect. */
function milled(c: CanvasRenderingContext2D, w: number, h: number, inset: number, col: number): void {
  c.strokeStyle = rgba(shadeColor(col, -0.35), 0.9); c.lineWidth = 2;
  c.setLineDash([3, 4]);
  c.stroke(rounded(inset, inset, w - inset * 2, h - inset * 2, Math.max(2, h / 2 - inset)));
  c.setLineDash([]);
}

/**
 * The meadow's pieces. A gold face (PLAY, the gold coin knob) is a stamped coin with a milled rim
 * and a shine; any other face is a block of the meadow's ground, a grass cap over its dirt; hover
 * rims it in gold light, a press sinks it, the chosen switch segment has a gold rim, a disabled
 * piece is grey stone. The track is a dark slot in the wicker; the board the basket's weave.
 */
const meadowPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(h / 2, 20);
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i));
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const outer = shape(0);
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.save();
    c.shadowColor = 'rgba(30,14,2,0.6)'; c.shadowBlur = sunk ? 5 : 16; c.shadowOffsetY = sunk ? 1 : 6;
    c.fillStyle = rgba(WICKER_DK); c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    weave(c, w, h, sunk ? 9 : 12, sunk ? shadeColor(WICKER, -0.25) : WICKER, sunk ? 0x2a1606 : WICKER_DK);
    if (sunk) { c.fillStyle = 'rgba(20,8,0,0.5)'; c.fillRect(0, 0, w, h); }
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sunk ? 'rgba(0,0,0,0.5)' : 'rgba(255,240,200,0.18)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.restore();
    c.lineWidth = 3; c.strokeStyle = rgba(sunk ? 0x2a1606 : shadeColor(WICKER, 0.25)); c.stroke(shape(1.5));
    c.lineWidth = 1.5; c.strokeStyle = rgba(0x2a1606, 0.9); c.stroke(outer);
    return;
  }
  const coin = o.color === P.primary || round;
  const col = off ? 0x8a8f96 : o.color;
  c.save();
  c.translate(0, down ? 3 : 0);
  // the drop shadow, or a gold glow on hover
  c.save();
  c.shadowColor = over ? rgba(0xfff2a0, 0.95) : 'rgba(40,20,4,0.55)';
  c.shadowBlur = down ? 4 : over ? 22 : 10;
  c.shadowOffsetY = down ? 1 : 5;
  c.fillStyle = rgba(shadeColor(col, -0.45)); c.fill(outer);
  c.restore();
  // the thick edge (a coin's milled side, the ground's darker dirt)
  c.fillStyle = rgba(shadeColor(col, -0.4)); c.fill(outer);
  const faceIn = Math.max(3, Math.min(6, h * 0.08));
  const face = shape(faceIn * 0.6);
  const body = c.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0.05 : 0.35)));
  body.addColorStop(0.5, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.25)));
  c.fillStyle = body; c.fill(face);
  c.save(); c.clip(face);
  if (coin && !off) {
    // the stamped inner field of a coin, a ring of milling and a diagonal shine
    const inner = shape(faceIn + 5);
    const f = c.createLinearGradient(0, 0, 0, h);
    f.addColorStop(0, rgba(shadeColor(col, -0.12))); f.addColorStop(1, rgba(shadeColor(col, 0.15)));
    c.fillStyle = f; c.fill(inner);
    milled(c, w, h, faceIn + 2, col);
    if (!down) {
      const sh = c.createLinearGradient(0, 0, w, h);
      sh.addColorStop(0.25, 'rgba(255,255,255,0)'); sh.addColorStop(0.36, 'rgba(255,255,255,0.45)');
      sh.addColorStop(0.42, 'rgba(255,255,255,0)'); sh.addColorStop(0.5, 'rgba(255,255,255,0.22)'); sh.addColorStop(0.54, 'rgba(255,255,255,0)');
      c.fillStyle = sh; c.fillRect(0, 0, w, h);
    }
  } else if (!off) {
    // the ground: a few pebbles in the dirt, the grass cap on top
    let s = o.seed >>> 0;
    const rnd = () => { s = (s * 16807) % 2147483647 || 1; return s / 2147483647; };
    c.fillStyle = 'rgba(60,30,8,0.28)';
    for (let i = 0; i < Math.round(w * h / 900); i++) {
      c.beginPath(); c.ellipse(rnd() * w, h * 0.4 + rnd() * h * 0.6, 2 + rnd() * 3, 1.5 + rnd() * 2, 0, 0, Math.PI * 2); c.fill();
    }
    if (kind !== 'round') grassCap(c, w, Math.min(h * 0.34, 22), 16);
    if (down) {
      const top = c.createLinearGradient(0, 0, 0, 14);
      top.addColorStop(0, 'rgba(0,0,0,0.4)'); top.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = top; c.fillRect(0, 0, w, 14);
    }
  }
  c.restore();
  c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(outer);
  // a gem set at each end of the wide gold button
  if (coin && !off && kind === 'button' && w >= 260) {
    const r = Math.min(9, h * 0.11);
    gem(c, faceIn + r + 12, h / 2, r, 0x3ee6ff);
    gem(c, w - faceIn - r - 12, h / 2, r, 0xff5f7e);
  }
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.95); c.shadowBlur = over ? 14 : 8;
    c.lineWidth = over ? 4 : 3.5; c.strokeStyle = rgba(P.trim); c.stroke(shape(1.5));
    c.restore();
  }
  c.restore();
};

/** A cut gem (the Kenney gems' diamond shape): a faceted crown over a pointed pavilion. */
function gem(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: number): void {
  c.save();
  c.translate(x, y);
  c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = r * 0.4; c.shadowOffsetY = r * 0.15;
  const body = new Path2D();
  body.moveTo(-r, -r * 0.25); body.lineTo(-r * 0.55, -r * 0.75); body.lineTo(r * 0.55, -r * 0.75); body.lineTo(r, -r * 0.25); body.lineTo(0, r); body.closePath();
  c.fillStyle = rgba(col); c.fill(body);
  c.shadowColor = 'transparent';
  c.fillStyle = rgba(shadeColor(col, 0.45));
  c.beginPath(); c.moveTo(-r * 0.55, -r * 0.75); c.lineTo(r * 0.55, -r * 0.75); c.lineTo(r * 0.3, -r * 0.25); c.lineTo(-r * 0.3, -r * 0.25); c.closePath(); c.fill();
  c.fillStyle = rgba(shadeColor(col, -0.3));
  c.beginPath(); c.moveTo(r * 0.3, -r * 0.25); c.lineTo(r, -r * 0.25); c.lineTo(0, r); c.closePath(); c.fill();
  c.strokeStyle = rgba(shadeColor(col, -0.55)); c.lineWidth = Math.max(1, r * 0.12); c.lineJoin = 'round'; c.stroke(body);
  c.restore();
}

/** A gold coin face-on: milled edge, stamped ring and a star in the middle, a shine. */
export function coinFace(c: CanvasRenderingContext2D, x: number, y: number, r: number, squash = 1): void {
  c.save();
  c.translate(x, y); c.scale(squash, 1);
  c.save();
  c.shadowColor = 'rgba(40,20,0,0.5)'; c.shadowBlur = r * 0.35; c.shadowOffsetY = r * 0.12;
  c.fillStyle = '#b8860b'; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
  c.restore();
  const g = c.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
  g.addColorStop(0, '#fff6b0'); g.addColorStop(0.55, rgba(GOLD)); g.addColorStop(1, '#d99a06');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * 0.9, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(150,95,0,0.75)'; c.lineWidth = Math.max(1, r * 0.08);
  c.beginPath(); c.arc(0, 0, r * 0.66, 0, Math.PI * 2); c.stroke();
  // the star stamped in the middle
  c.fillStyle = 'rgba(190,120,0,0.75)';
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.2 : r * 0.44;
    c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  c.closePath(); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.65)'; c.lineWidth = Math.max(1, r * 0.08);
  c.beginPath(); c.arc(0, 0, r * 0.8, Math.PI * 1.1, Math.PI * 1.55); c.stroke();
  c.restore();
}

/**
 * The how-to card: the basket's picnic cloth, a cream gingham in a wicker rim, a grass tuft along
 * the bottom edge.
 */
const picnicCloth: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 26);
  c.save();
  c.shadowColor = 'rgba(30,14,2,0.6)'; c.shadowBlur = 20; c.shadowOffsetY = 8;
  c.fillStyle = rgba(WICKER_DK); c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  weave(c, w, h, 12, WICKER, WICKER_DK);
  c.restore();
  c.lineWidth = 2; c.strokeStyle = rgba(0x2a1606); c.stroke(shape);
  const pad = 12;
  const cloth = rounded(pad, pad, w - pad * 2, h - pad * 2, 16);
  c.fillStyle = '#fff8e6'; c.fill(cloth);
  c.save(); c.clip(cloth);
  // the gingham: faint red bands both ways, darker where they cross
  const band = 22;
  c.fillStyle = 'rgba(232,84,62,0.08)';
  for (let x = pad; x < w; x += band * 2) c.fillRect(x, 0, band, h);
  for (let y = pad; y < h; y += band * 2) c.fillRect(0, y, w, band);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(180,120,60,0.12)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.lineWidth = 10; c.strokeStyle = 'rgba(90,50,10,0.18)'; c.stroke(cloth);
  c.restore();
  // a little coin and gem pinning the cloth's top corners
  coinFace(c, pad + 8, pad + 8, 13);
  gem(c, w - pad - 8, pad + 8, 11, 0x3ee6ff);
};

/** Round the screen: a woven wicker band (the basket's rim) with a gold coin in each corner. */
export const WICKER_BORDER: BorderStyle = {
  thick: 18,
  inset: 6,
  edge(c, len, thick) {
    const y0 = 2, hh = thick - 4;
    c.save();
    c.shadowColor = 'rgba(30,14,2,0.55)'; c.shadowBlur = 6; c.shadowOffsetY = 2;
    c.fillStyle = rgba(WICKER_DK); c.fill(rounded(0, y0, len, hh, hh / 2));
    c.restore();
    c.save(); c.clip(rounded(0, y0, len, hh, hh / 2));
    c.translate(0, y0);
    // a twisted rim: diagonal strands
    for (let x = -hh; x < len + hh; x += 9) {
      const g = c.createLinearGradient(x, 0, x + 9, hh);
      g.addColorStop(0, rgba(shadeColor(WICKER, 0.3))); g.addColorStop(1, rgba(shadeColor(WICKER, -0.25)));
      c.fillStyle = g;
      c.beginPath(); c.moveTo(x, hh); c.lineTo(x + hh * 0.7, 0); c.lineTo(x + hh * 0.7 + 6, 0); c.lineTo(x + 6, hh); c.closePath(); c.fill();
    }
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = rgba(0x2a1606, 0.9); c.stroke(rounded(0, y0, len, hh, hh / 2));
  },
  corner: {
    size: 46,
    inset: 2,
    draw(c, s) {
      c.save();
      c.shadowColor = 'rgba(255,220,80,0.6)'; c.shadowBlur = 10;
      coinFace(c, s / 2, s / 2, s * 0.38);
      c.restore();
    },
  },
};

/** The emblem: the wicker basket brimming with gold and a gem, coins falling into it, a sparkle. */
export function coinEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 4 * u, 6 * u, 0, 4 * u, 50 * u);
  halo.addColorStop(0, 'rgba(255,230,120,0.6)'); halo.addColorStop(1, 'rgba(255,230,120,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  // the falling coins, tumbling (squashed) with little speed lines
  c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineCap = 'round'; c.lineWidth = 2 * u;
  for (const [x, y] of [[-26, -40], [4, -46], [28, -30]] as const) {
    c.beginPath(); c.moveTo(x * u, (y - 16) * u); c.lineTo(x * u, (y - 8) * u); c.stroke();
  }
  coinFace(c, -26 * u, -34 * u, 8 * u, 0.55);
  coinFace(c, 4 * u, -40 * u, 9 * u, 1);
  coinFace(c, 28 * u, -24 * u, 7 * u, 0.3);
  // the heap of gold in the basket, a gem on top
  for (const [x, y, r] of [[-20, 2, 11], [16, 3, 11], [-4, -4, 12], [-28, 10, 9], [26, 10, 9], [6, 6, 10]] as const) coinFace(c, x * u, y * u, r * u);
  gem(c, 12 * u, -12 * u, 9 * u, 0x3ee6ff);
  gem(c, -16 * u, -8 * u, 6 * u, 0xff5f7e);
  // the basket: a trapezoid of weave with a rolled rim
  const bk = new Path2D();
  bk.moveTo(-40 * u, 10 * u); bk.lineTo(40 * u, 10 * u); bk.lineTo(30 * u, 44 * u); bk.lineTo(-30 * u, 44 * u); bk.closePath();
  c.save();
  c.shadowColor = 'rgba(40,20,0,0.55)'; c.shadowBlur = 6 * u; c.shadowOffsetY = 3 * u;
  c.fillStyle = rgba(WICKER_DK); c.fill(bk);
  c.restore();
  c.save(); c.clip(bk);
  c.translate(-40 * u, 10 * u);
  weave(c, 80 * u, 34 * u, 6 * u, WICKER, WICKER_DK);
  c.restore();
  c.lineWidth = 2 * u; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(bk);
  const rim = rounded(-44 * u, 6 * u, 88 * u, 9 * u, 4.5 * u);
  const rg = c.createLinearGradient(0, 6 * u, 0, 15 * u);
  rg.addColorStop(0, '#e2a868'); rg.addColorStop(1, '#8a5226');
  c.fillStyle = rg; c.fill(rim);
  c.lineWidth = 1.6 * u; c.strokeStyle = INK; c.stroke(rim);
  // a sparkle off the gem
  c.fillStyle = '#ffffff';
  const sp = (x: number, y: number, r: number) => {
    c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
    c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
  };
  sp(24 * u, -18 * u, 6 * u); sp(-34 * u, -6 * u, 4 * u);
  c.restore();
}

/**
 * The HUD chips (and the pause button): a block of the meadow's ground like the menu's buttons, a
 * rich dark dirt face under a thin strip of grass with its light lip, the darker dirt edge and the
 * ink outline, and a pebble in each end. The pebbles sit in the end caps; the grass strip and the
 * dirt run plain in between.
 */
const HUD_SKIN: HudSkin = {
  pad: 10,
  font: SHRIKHAND,
  weight: 'normal',
  text: '#fff8e0',
  caption: '#fff07a',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(h / 2, 20);
    const shape = (i: number) => rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i));
    const outer = shape(0), face = shape(3);
    const dirt = shadeColor(DIRT, -0.38);
    c.save();
    c.shadowColor = 'rgba(40,20,4,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 4;
    c.fillStyle = rgba(shadeColor(dirt, -0.35)); c.fill(outer);
    c.restore();
    const body = c.createLinearGradient(0, 0, 0, h);
    body.addColorStop(0, rgba(shadeColor(dirt, 0.15))); body.addColorStop(1, rgba(shadeColor(dirt, -0.3)));
    c.fillStyle = body; c.fill(face);
    c.save(); c.clip(face);
    const gh = 3 + Math.max(7, Math.round(h * 0.16));
    const g = c.createLinearGradient(0, 3, 0, gh);
    g.addColorStop(0, rgba(shadeColor(GRASS, 0.3))); g.addColorStop(1, rgba(shadeColor(GRASS, -0.2)));
    c.fillStyle = g; c.fillRect(0, 0, w, gh);
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(0, 3, w, 2);
    c.fillStyle = 'rgba(30,14,2,0.35)'; c.fillRect(0, gh, w, 2);
    for (const x of [rad * 0.55, w - rad * 0.55]) {
      c.fillStyle = 'rgba(30,14,2,0.45)'; c.beginPath(); c.ellipse(x, h * 0.66, 3.2, 2.2, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255,220,170,0.25)'; c.beginPath(); c.ellipse(x - 0.6, h * 0.66 - 0.8, 1.4, 0.9, 0, 0, Math.PI * 2); c.fill();
    }
    c.restore();
    c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(outer);
    c.restore();
  },
};

export const COIN_THEME: MenuTheme = {
  font: SHRIKHAND,
  fontScale: 0.92,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: GOLD, secondary: DIRT, board: WICKER, trim: 0xfff07a,
    label: '#ffffff', labelStroke: INK, muted: '#f3dcb8', accent: '#ffd23f',
    heading: '#c2410c', body: INK, icon: 0xffffff, shade: 0x163447,
  },
  logo: {
    fill: ['#fffbe0', '#ffd23f', '#f29a0b'],
    outline: INK,
    outlineWidth: 0.13,
    rim: '#ffffff',
    depth: '#8a4a14',
    shadow: 'rgba(22,52,71,0.55)',
    size: 118,
    upper: false,
    lineHeight: 0.95,
    emblem: { draw: coinEmblem, size: 220, overlap: 0.28 },
  },
  skin: meadowPainter,
  frame: { border: WICKER_BORDER, notes: picnicCloth, vignette: 0.45, dim: 0.12 },
  overlays: { lose: '#c62828', win: '#2e7d32' },
  hud: HUD_SKIN,
};

