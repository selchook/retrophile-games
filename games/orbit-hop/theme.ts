// Orbit Hop's menu theme (src/core/menu-theme.ts): a little solar system in Righteous, a rounded
// retro-future face, and the game's own colours: the deep violet of space, the planets' bright
// orange, blue, yellow, green, purple and pink, the white dotted orbits, the gold stars and the
// ship's blue. Every button is a small planet stretched into a pill (a lit face, a shadowed
// limb, faint craters) circled by its dotted orbit: PLAY the orange planet, the rest violet ones;
// the switches sit in a slot of deep space with its stars, a dotted orbit runs round the screen with
// little planets on it and a ringed planet in each corner, the how-to is written on a pane of night
// sky with a planet and its orbit in one corner, and the ship launching off a blue planet's orbit
// towards a yellow one stands behind the logo. Every piece is painted once on a canvas under the
// Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';
import { RIGHTEOUS } from '@core/fonts/righteous';
import { PLANET_COLS } from './space';

const ORANGE = 0xff8a1f, VIOLET = 0x5a3fc0, SPACE = 0x0b0a24, DEEP = 0x14112e, GOLD = 0xffd23f;
const BLUE = 0x3b6fe0, YELLOW = 0xffd83a, SHIP = 0x4aa3ff;
const INK = '#0b0a24';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A seeded random source, so a size always looks the same. */
function seeded(seed: number): () => number {
  let s = (seed >>> 0) || 5;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

/** Stars over a rectangle: small dots, a few brighter ones. */
function starfield(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, density = 500): void {
  const r = seeded(seed);
  for (let i = 0; i < Math.round((w * h) / density); i++) {
    c.fillStyle = `rgba(${r() < 0.3 ? '255,230,176' : '220,232,255'},${0.3 + r() * 0.6})`;
    const z = r() < 0.15 ? 2.6 : 1.4;
    c.fillRect(x + r() * w, y + r() * h, z, z);
  }
}

/** A lit planet: its colour, a shadowed limb, a light spot and faint craters. */
function planet(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: number, seed = 3): void {
  c.save();
  c.fillStyle = rgba(col, 0.2); c.beginPath(); c.arc(x, y, r * 1.28, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.clip();
  c.fillStyle = rgba(col); c.fillRect(x - r, y - r, r * 2, r * 2);
  c.fillStyle = 'rgba(0,0,0,0.22)'; c.beginPath(); c.arc(x + r * 0.32, y + r * 0.3, r * 0.82, 0, Math.PI * 2); c.fill();
  c.fillStyle = rgba(col); c.beginPath(); c.arc(x - r * 0.12, y - r * 0.12, r * 0.74, 0, Math.PI * 2); c.fill();
  const rnd = seeded(seed);
  for (let i = 0; i < 3; i++) { c.fillStyle = 'rgba(0,0,0,0.16)'; c.beginPath(); c.arc(x + (rnd() - 0.6) * r, y + (rnd() - 0.6) * r, r * (0.1 + rnd() * 0.12), 0, Math.PI * 2); c.fill(); }
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(x - r * 0.4, y - r * 0.42, r * 0.18, 0, Math.PI * 2); c.fill();
  c.restore();
}

/** A dotted orbit circle (or the arc from a0 to a1). */
function orbit(c: CanvasRenderingContext2D, x: number, y: number, r: number, dot: number, a = 0.75, a0 = 0, a1 = Math.PI * 2): void {
  const n = Math.max(12, Math.floor((r * (a1 - a0)) / (dot * 3.6)));
  c.fillStyle = `rgba(255,255,255,${a})`;
  for (let i = 0; i <= n; i++) { const t = a0 + ((a1 - a0) * i) / n; c.beginPath(); c.arc(x + Math.cos(t) * r, y + Math.sin(t) * r, dot, 0, Math.PI * 2); c.fill(); }
}

/** Dots along a rounded rectangle's outline, `gap` px apart. */
function dottedRound(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, gap: number, dot: number, fill: string): void {
  r = Math.min(r, w / 2, h / 2);
  const straightW = w - 2 * r, straightH = h - 2 * r, arc = (Math.PI / 2) * r;
  const total = 2 * straightW + 2 * straightH + 4 * arc;
  c.fillStyle = fill;
  for (let d = 0; d < total; d += gap) {
    let s = d, px = 0, py = 0;
    const seg = [straightW, arc, straightH, arc, straightW, arc, straightH, arc];
    let k = 0;
    while (k < 8 && s > seg[k]) { s -= seg[k]; k++; }
    const f = seg[k] ? s / seg[k] : 0;
    switch (k) {
      case 0: px = x + r + f * straightW; py = y; break;
      case 1: px = x + w - r + Math.sin(f * Math.PI / 2) * r; py = y + r - Math.cos(f * Math.PI / 2) * r; break;
      case 2: px = x + w; py = y + r + f * straightH; break;
      case 3: px = x + w - r + Math.cos(f * Math.PI / 2) * r; py = y + h - r + Math.sin(f * Math.PI / 2) * r; break;
      case 4: px = x + w - r - f * straightW; py = y + h; break;
      case 5: px = x + r - Math.sin(f * Math.PI / 2) * r; py = y + h - r + Math.cos(f * Math.PI / 2) * r; break;
      case 6: px = x; py = y + h - r - f * straightH; break;
      default: px = x + r - Math.cos(f * Math.PI / 2) * r; py = y + r - Math.sin(f * Math.PI / 2) * r;
    }
    c.beginPath(); c.arc(px, py, dot, 0, Math.PI * 2); c.fill();
  }
}

/** A four-point twinkle. */
function twinkle(c: CanvasRenderingContext2D, x: number, y: number, r: number, a = 1): void {
  c.fillStyle = `rgba(255,255,255,${a})`;
  c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
}

/** The little blue ship (nose up), `s` px long, centred at (0, 0) of the current transform. */
function ship(c: CanvasRenderingContext2D, s: number): void {
  const u = s / 40;
  c.fillStyle = INK;
  c.beginPath(); c.moveTo(0, -22 * u); c.lineTo(9 * u, -4 * u); c.lineTo(21 * u, 8 * u); c.lineTo(20 * u, 16 * u); c.lineTo(7 * u, 12 * u); c.lineTo(5 * u, 18 * u);
  c.lineTo(-5 * u, 18 * u); c.lineTo(-7 * u, 12 * u); c.lineTo(-20 * u, 16 * u); c.lineTo(-21 * u, 8 * u); c.lineTo(-9 * u, -4 * u); c.closePath(); c.fill();
  c.fillStyle = rgba(SHIP);
  c.beginPath(); c.moveTo(0, -18 * u); c.lineTo(7 * u, -3 * u); c.lineTo(18 * u, 8 * u); c.lineTo(17 * u, 13 * u); c.lineTo(5 * u, 9 * u); c.lineTo(3 * u, 15 * u);
  c.lineTo(-3 * u, 15 * u); c.lineTo(-5 * u, 9 * u); c.lineTo(-17 * u, 13 * u); c.lineTo(-18 * u, 8 * u); c.lineTo(-7 * u, -3 * u); c.closePath(); c.fill();
  c.fillStyle = '#d8f0ff'; c.beginPath(); c.ellipse(0, -4 * u, 3.5 * u, 6 * u, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(-1 * u, -16 * u, 2 * u, 8 * u);
}

/**
 * The planet pill: a face in the piece's colour lit from the top left with a shadowed lower limb and
 * faint craters, a dotted orbit just inside its edge and a twinkle on the wide ones. Hover glows in
 * its colour, a press sinks it, the chosen switch segment has a gold dotted orbit, a disabled one is
 * grey rock. The track is a slot of deep space; the board a pane of night sky.
 */
const planetPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : h / 2;
  if (kind === 'track') {
    const shape = rounded(0, 0, w, h, h / 2);
    c.fillStyle = rgba(SPACE); c.fill(shape);
    c.save(); c.clip(shape);
    const g = c.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(90,63,192,0.35)'); g.addColorStop(1, 'rgba(59,111,224,0.2)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    starfield(c, 0, 0, w, h, o.seed, 220);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, 0, w, 5);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = 'rgba(169,163,224,0.55)'; c.stroke(rounded(1, 1, w - 2, h - 2, h / 2));
    return;
  }
  if (kind === 'board') {
    nightPane(c, w, h, o.seed);
    return;
  }
  const col = off ? 0x6a6878 : o.color;
  c.save();
  if (down) { c.translate(w * 0.02, h * 0.06); c.scale(0.96, 0.9); }
  const shape = round ? (() => { const p = new Path2D(); p.arc(w / 2, h / 2, rad, 0, Math.PI * 2); return p; })() : rounded(0, 0, w, h, rad);
  c.save();
  c.shadowColor = over ? rgba(shadeColor(col, 0.3), 0.95) : 'rgba(5,4,26,0.6)';
  c.shadowBlur = over ? 24 : down ? 4 : 12; c.shadowOffsetY = down ? 1 : 6;
  c.fillStyle = rgba(shadeColor(col, -0.35)); c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  // the lit face: bright upper left, a darker limb along the bottom right
  const g = c.createRadialGradient(w * 0.3, h * 0.1, 4, w * 0.45, h * 0.4, Math.max(w, h) * 0.75);
  g.addColorStop(0, rgba(shadeColor(col, 0.3))); g.addColorStop(0.55, rgba(col)); g.addColorStop(1, rgba(shadeColor(col, -0.3)));
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(0,0,0,0.18)';
  c.beginPath(); c.ellipse(w * 0.55, h * 1.25, w * 0.62, h * 0.62, 0, 0, Math.PI * 2); c.fill();
  if (!off && w > 100) {
    const rnd = seeded(o.seed);
    for (let i = 0; i < Math.round(w / 70); i++) {
      c.fillStyle = 'rgba(0,0,0,0.12)';
      c.beginPath(); c.arc(rnd() * w, h * (0.25 + rnd() * 0.5), h * (0.06 + rnd() * 0.07), 0, Math.PI * 2); c.fill();
    }
  }
  c.fillStyle = 'rgba(255,255,255,0.22)'; c.fill(rounded(rad * 0.5, 3, w - rad, h * 0.22, h * 0.11));
  c.restore();
  c.lineWidth = 2; c.strokeStyle = INK; c.stroke(shape);
  // the dotted orbit just inside the edge
  if (!off && !round) dottedRound(c, 7, 7, w - 14, h - 14, rad - 7, 11, on ? 2.6 : 1.8, on ? rgba(P.trim) : 'rgba(255,255,255,0.55)');
  if (!off && round) orbit(c, w / 2, h / 2, rad - 7, 1.6, 0.55);
  if (!off && kind === 'button' && w >= 260) twinkle(c, w - rad * 0.9, h * 0.3, Math.max(5, h * 0.08), 0.85);
  if (on) { c.lineWidth = 3; c.strokeStyle = rgba(P.trim); c.stroke(shape); }
  c.restore();
};

/** A pane of night sky: stars, a violet glow in one corner, a planet with its orbit in another. */
export function nightPane(c: CanvasRenderingContext2D, w: number, h: number, seed = 9, deco = false): void {
  const shape = rounded(0, 0, w, h, 26);
  c.save();
  c.shadowColor = 'rgba(5,4,26,0.7)'; c.shadowBlur = 20; c.shadowOffsetY = 8;
  c.fillStyle = rgba(DEEP); c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const g = c.createRadialGradient(w * 0.1, h * 0.05, 4, w * 0.1, h * 0.05, Math.max(w, h) * 0.7);
  g.addColorStop(0, 'rgba(155,79,216,0.38)'); g.addColorStop(1, 'rgba(155,79,216,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const g2 = c.createRadialGradient(w * 0.95, h, 4, w * 0.95, h, Math.max(w, h) * 0.6);
  g2.addColorStop(0, 'rgba(59,111,224,0.3)'); g2.addColorStop(1, 'rgba(59,111,224,0)');
  c.fillStyle = g2; c.fillRect(0, 0, w, h);
  starfield(c, 0, 0, w, h, seed, 650);
  if (deco) {
    const pr = Math.min(26, h * 0.16);
    orbit(c, w - pr * 1.3, h - pr * 1.1, pr * 2.1, 1.6, 0.45, Math.PI * 0.95, Math.PI * 1.6);
    planet(c, w - pr * 1.3, h - pr * 1.1, pr, YELLOW, seed);
  }
  c.restore();
  c.lineWidth = 2; c.strokeStyle = 'rgba(169,163,224,0.6)'; c.stroke(rounded(1, 1, w - 2, h - 2, 25));
  dottedRound(c, 8, 8, w - 16, h - 16, 19, 12, 1.5, 'rgba(255,255,255,0.35)');
}

const nightCard: NotesPainter = (c, w, h) => nightPane(c, w, h, 21, true);

/** The emblem: the ship launching off a blue planet's dotted orbit towards a ringed yellow one. */
export function orbitEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  c.save();
  c.beginPath(); c.arc(size / 2, size / 2, 94 * u, 0, Math.PI * 2); c.clip();
  const g = c.createRadialGradient(70 * u, 60 * u, 4, size / 2, size / 2, 110 * u);
  g.addColorStop(0, rgba(0x2a1f6a)); g.addColorStop(1, rgba(SPACE));
  c.fillStyle = g; c.fillRect(0, 0, size, size);
  starfield(c, 0, 0, size, size, 7, 260 / u);
  // the yellow planet ahead, ringed, with its orbit
  orbit(c, 146 * u, 58 * u, 38 * u, 1.8 * u, 0.6);
  planet(c, 146 * u, 58 * u, 20 * u, YELLOW, 4);
  c.save(); c.translate(146 * u, 58 * u); c.rotate(-0.35);
  c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 3 * u; c.beginPath(); c.ellipse(0, 0, 30 * u, 8 * u, 0, 0, Math.PI * 2); c.stroke();
  c.restore();
  // the blue planet the ship leaves, and its orbit
  orbit(c, 70 * u, 132 * u, 50 * u, 2.2 * u, 0.8);
  planet(c, 70 * u, 132 * u, 30 * u, BLUE, 11);
  c.restore();
  // the rim
  c.lineWidth = 5 * u; c.strokeStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.arc(size / 2, size / 2, 94 * u, 0, Math.PI * 2); c.stroke();
  c.lineWidth = 2 * u; c.strokeStyle = rgba(ORANGE); c.beginPath(); c.arc(size / 2, size / 2, 99 * u, 0, Math.PI * 2); c.stroke();
  // the flight: a dashed line from the orbit towards the yellow planet, a star on the way
  const sx = 105 * u, sy = 96 * u;
  c.strokeStyle = 'rgba(255,210,63,0.8)'; c.lineWidth = 3 * u; c.setLineDash([6 * u, 6 * u]);
  c.beginPath(); c.moveTo(sx, sy); c.lineTo(132 * u, 72 * u); c.stroke(); c.setLineDash([]);
  // the flame and the ship
  const ang = Math.atan2(72 - 96, 132 - 105);
  c.save(); c.translate(sx, sy); c.rotate(ang + Math.PI / 2);
  const fl = c.createLinearGradient(0, 10 * u, 0, 40 * u);
  fl.addColorStop(0, 'rgba(255,230,120,1)'); fl.addColorStop(0.5, 'rgba(255,138,31,0.9)'); fl.addColorStop(1, 'rgba(255,138,31,0)');
  c.fillStyle = fl; c.beginPath(); c.moveTo(-6 * u, 12 * u); c.quadraticCurveTo(0, 46 * u, 6 * u, 12 * u); c.closePath(); c.fill();
  ship(c, 30 * u);
  c.restore();
  twinkle(c, 118 * u, 46 * u, 7 * u);
  twinkle(c, 40 * u, 52 * u, 4 * u, 0.8);
}

/** Round the screen: a dotted orbit with little planets on it, a ringed planet in each corner. */
const ORBITS: BorderStyle = {
  thick: 18,
  inset: 8,
  edge(c, len, thick) {
    const y = thick * 0.4;
    c.fillStyle = 'rgba(255,255,255,0.7)';
    for (let x = 4; x < len; x += 12) { c.beginPath(); c.arc(x, y, 1.8, 0, Math.PI * 2); c.fill(); }
    for (let x = 150, i = 0; x < len - 60; x += 230, i++) planet(c, x, y, 6.5, PLANET_COLS[(i * 3) % PLANET_COLS.length], i + 2);
  },
  corner: {
    size: 56,
    inset: 2,
    draw(c, s) {
      planet(c, s * 0.42, s * 0.42, s * 0.2, ORANGE, 5);
      c.save(); c.translate(s * 0.42, s * 0.42); c.rotate(-0.4);
      c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(0, 0, s * 0.36, s * 0.1, 0, 0, Math.PI * 2); c.stroke();
      c.restore();
    },
  },
};

export const ORBIT_THEME: MenuTheme = {
  font: RIGHTEOUS,
  fontScale: 0.95,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: ORANGE, secondary: VIOLET, board: DEEP, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#a9a3e0', accent: '#ffd23f',
    heading: '#ffd23f', body: '#e8ecff', icon: 0xffffff, shade: 0x05041a,
  },
  logo: {
    fill: ['#ffffff', '#d8ecff', '#7fb8ff'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#ff8a1f',
    depth: '#2a1f6a',
    shadow: 'rgba(5,4,26,0.6)',
    size: 124,
    upper: true,
    lineHeight: 0.95,
    emblem: { draw: orbitEmblem, size: 220, overlap: 0.22 },
  },
  skin: planetPainter,
  frame: { border: ORBITS, notes: nightCard, vignette: 0.45, dim: 0.08 },
  // the HUD chips as small panes of night sky with a dotted orbit line
  hud: {
    pad: 10,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      c.save();
      c.shadowColor = 'rgba(5,4,26,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
      c.fillStyle = 'rgba(20,17,46,0.92)'; c.fill(rounded(0, 0, w, h, h / 2));
      c.restore();
      c.lineWidth = 2; c.strokeStyle = 'rgba(169,163,224,0.7)'; c.stroke(rounded(1, 1, w - 2, h - 2, h / 2 - 1));
      c.fillStyle = 'rgba(255,255,255,0.45)';
      for (let x = h / 2; x < w - h / 2; x += 9) { c.beginPath(); c.arc(x, h - 6, 1.2, 0, Math.PI * 2); c.fill(); }
    },
    text: '#ffffff', caption: '#ffd23f',
  },
  overlays: { lose: '#ff6b5a', win: '#5dff9a', titles: ['lost', 'burned', 'comet'] },
};
