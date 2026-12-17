// Crater Colony: the canvas painters behind the theme and the 2D art (no Phaser objects here, only
// 2D canvas drawing, so everything is painted once under the Ayvago intro).
//   - the palette and small helpers (css, rng);
//   - hull panels: brushed steel with seams and rivets, and the cyan light strip of the colony;
//   - the module icons for the cards, the codex and the map (iconPainter): each module as a little
//     drawing of the real model (dome, glass dome, generator, drill rig, lab, dish, pad, monorail);
//   - the emblem: a domed habitat in a crater under a ringed planet and the stars.
import type { CardId } from './defs';

export const INK = '#0a1322';
export const NAVY = 0x16233a;
export const HULL = 0xc7d1dc;
export const HULL_DARK = 0x273449;
export const CYAN = 0x4ae8ff;
export const ORANGE = 0xf39a2c;
export const TEAL = 0x2a8ea6;
export const GREEN = 0x3db36a;
export const RED = 0xd8485a;
export const GREY = 0x67748a;
export const GOLD = 0xffd25a;

export const css = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

export function shade(c: number, k: number): number {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
}

/** A tiny seeded generator for the painters (same look every boot). */
export function rng(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0;
  return () => { a ^= a << 13; a >>>= 0; a ^= a >> 17; a ^= a << 5; a >>>= 0; return (a % 100000) / 100000; };
}

/** Brushed steel in `base`: fine horizontal streaks and a soft top light. */
export function brushed(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, base: number, seed: number): void {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, css(shade(base, 0.18)));
  g.addColorStop(0.55, css(base));
  g.addColorStop(1, css(shade(base, -0.22)));
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
  const r = rng(seed);
  c.save();
  c.globalAlpha = 0.09;
  for (let i = 0; i < h / 2.2; i++) {
    const yy = y + r() * h;
    c.fillStyle = r() < 0.5 ? '#ffffff' : '#000000';
    c.fillRect(x + r() * w * 0.3, yy, w * (0.3 + r() * 0.7), 1);
  }
  c.restore();
}

/** A rivet: a small domed head with a highlight. */
export function rivet(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.beginPath(); c.arc(x + r * 0.25, y + r * 0.3, r, 0, Math.PI * 2); c.fill();
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#b8c4d2'); g.addColorStop(1, '#4a566a');
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.restore();
}

/** The colony's light strip: a dark slot with a glowing cyan tube (dimmer when `lit` is low). */
export function lightStrip(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, lit = 1, color = CYAN): void {
  c.save();
  c.fillStyle = 'rgba(4,10,20,0.85)';
  c.beginPath(); c.roundRect(x, y, w, h, h / 2); c.fill();
  c.shadowColor = css(color, 0.9 * lit); c.shadowBlur = h * 2.2 * lit;
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, css(shade(color, 0.6), 0.55 + 0.45 * lit)); g.addColorStop(1, css(color, 0.45 + 0.55 * lit));
  c.fillStyle = g;
  c.beginPath(); c.roundRect(x + 2, y + h * 0.25, w - 4, h * 0.5, h / 4); c.fill();
  c.restore();
}

/** Panel seams: a few recessed lines across a hull panel. */
export function seams(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, step = 120): void {
  const r = rng(seed);
  c.save();
  c.lineWidth = 1.5;
  for (let xx = x + step * (0.6 + r() * 0.5); xx < x + w - 30; xx += step * (0.8 + r() * 0.5)) {
    c.strokeStyle = 'rgba(0,0,0,0.28)'; c.beginPath(); c.moveTo(xx, y); c.lineTo(xx, y + h); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.12)'; c.beginPath(); c.moveTo(xx + 1.5, y); c.lineTo(xx + 1.5, y + h); c.stroke();
  }
  c.restore();
}

/** Small stars over a dark field. */
export function stars(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, n: number, seed: number): void {
  const r = rng(seed);
  c.save();
  for (let i = 0; i < n; i++) {
    const s = r() < 0.12 ? 1.8 : 1;
    c.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.6})`;
    c.beginPath(); c.arc(x + r() * w, y + r() * h, s, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

// ------------------------------------------------------------------ the module icons

type Ctx = CanvasRenderingContext2D;

const metal = (c: Ctx, x0: number, y0: number, x1: number, y1: number, light = 0xf2f6fa, dark = 0x9aa8ba): CanvasGradient => {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, css(light)); g.addColorStop(1, css(dark));
  return g;
};

function outline(c: Ctx, u: number): void { c.lineWidth = 2.4 * u; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); }

/** Ground shadow under an icon. */
function groundShadow(c: Ctx, x: number, y: number, rx: number, u: number): void {
  c.fillStyle = 'rgba(0,0,0,0.28)';
  c.beginPath(); c.ellipse(x, y, rx, rx * 0.24, 0, 0, Math.PI * 2); c.fill();
  void u;
}

function dome(c: Ctx, u: number, glassy: boolean): void {
  groundShadow(c, 50 * u, 80 * u, 40 * u, u);
  // the base ring with the orange band
  c.beginPath(); c.roundRect(14 * u, 60 * u, 72 * u, 18 * u, 5 * u);
  c.fillStyle = metal(c, 0, 60 * u, 0, 78 * u, 0xe8eef4, 0x8d9aac); c.fill(); outline(c, u);
  c.fillStyle = css(ORANGE); c.fillRect(16 * u, 70 * u, 68 * u, 5 * u);
  // the dome
  c.beginPath(); c.moveTo(18 * u, 61 * u); c.bezierCurveTo(18 * u, 22 * u, 82 * u, 22 * u, 82 * u, 61 * u); c.closePath();
  if (glassy) {
    const g = c.createLinearGradient(0, 26 * u, 0, 62 * u);
    g.addColorStop(0, 'rgba(160,255,230,0.95)'); g.addColorStop(1, 'rgba(40,150,130,0.95)');
    c.fillStyle = g; c.fill(); outline(c, u);
    // plants inside
    c.save(); c.clip();
    c.fillStyle = '#2f9a3e';
    for (const [x, h] of [[30, 16], [42, 22], [55, 18], [68, 14]] as [number, number][]) {
      c.beginPath(); c.ellipse(x * u, (61 - h / 2) * u, 6 * u, (h / 2) * u, 0, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = '#7de08a';
    for (const [x, h] of [[36, 12], [49, 15], [62, 11]] as [number, number][]) { c.beginPath(); c.ellipse(x * u, (61 - h / 2) * u, 4 * u, (h / 2) * u, 0, 0, Math.PI * 2); c.fill(); }
    c.restore();
    // glass ribs
    c.strokeStyle = 'rgba(10,40,40,0.55)'; c.lineWidth = 1.6 * u;
    for (const k of [-0.5, 0, 0.5]) { c.beginPath(); c.moveTo((50 + k * 64) * u, 61 * u); c.quadraticCurveTo((50 + k * 30) * u, 22 * u, 50 * u, 32 * u); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.ellipse(36 * u, 38 * u, 7 * u, 3 * u, -0.6, 0, Math.PI * 2); c.fill();
  } else {
    c.fillStyle = metal(c, 20 * u, 26 * u, 80 * u, 62 * u, 0xffffff, 0xa4b2c4); c.fill(); outline(c, u);
    // the top hatch and the windows
    c.fillStyle = css(HULL_DARK); c.beginPath(); c.ellipse(50 * u, 33 * u, 9 * u, 3.5 * u, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#7fe6ff';
    for (const x of [30, 44, 58]) { c.beginPath(); c.roundRect(x * u, 47 * u, 10 * u, 7 * u, 2 * u); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.ellipse(34 * u, 36 * u, 8 * u, 3 * u, -0.5, 0, Math.PI * 2); c.fill();
  }
}

function generator(c: Ctx, u: number): void {
  groundShadow(c, 50 * u, 80 * u, 38 * u, u);
  // the plinth
  c.beginPath(); c.roundRect(12 * u, 64 * u, 76 * u, 14 * u, 4 * u); c.fillStyle = metal(c, 0, 64 * u, 0, 78 * u, 0xdfe6ee, 0x8492a6); c.fill(); outline(c, u);
  // two arched coils
  for (const x of [22, 52]) {
    c.beginPath(); c.moveTo(x * u, 64 * u); c.lineTo(x * u, 40 * u); c.quadraticCurveTo((x + 13) * u, 24 * u, (x + 26) * u, 40 * u); c.lineTo((x + 26) * u, 64 * u); c.closePath();
    c.fillStyle = metal(c, 0, 26 * u, 0, 64 * u, 0xffd27a, 0xd27a12); c.fill(); outline(c, u);
    c.fillStyle = css(HULL_DARK); c.fillRect((x + 6) * u, 46 * u, 14 * u, 18 * u);
  }
  // the bolt
  c.beginPath();
  c.moveTo(56 * u, 8 * u); c.lineTo(38 * u, 40 * u); c.lineTo(50 * u, 40 * u); c.lineTo(42 * u, 62 * u); c.lineTo(64 * u, 30 * u); c.lineTo(52 * u, 30 * u); c.closePath();
  c.save(); c.shadowColor = 'rgba(255,230,80,0.9)'; c.shadowBlur = 10 * u; c.fillStyle = '#ffe34a'; c.fill(); c.restore();
  outline(c, u);
}

function crystal(c: Ctx, x: number, y: number, s: number, u: number, col = '#c58cff'): void {
  c.beginPath(); c.moveTo(x, y - s * 1.6); c.lineTo(x + s * 0.7, y - s * 0.4); c.lineTo(x + s * 0.45, y + s * 0.3); c.lineTo(x - s * 0.45, y + s * 0.3); c.lineTo(x - s * 0.7, y - s * 0.4); c.closePath();
  c.fillStyle = col; c.fill(); c.lineWidth = 1.6 * u; c.strokeStyle = INK; c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.moveTo(x, y - s * 1.6); c.lineTo(x - s * 0.25, y - s * 0.2); c.lineTo(x - s * 0.6, y - s * 0.4); c.closePath(); c.fill();
}

function drill(c: Ctx, u: number): void {
  groundShadow(c, 50 * u, 82 * u, 40 * u, u);
  // crystals at the foot
  crystal(c, 20 * u, 78 * u, 9 * u, u); crystal(c, 82 * u, 80 * u, 7 * u, u); crystal(c, 72 * u, 78 * u, 10 * u, u);
  // the A-frame rig
  c.lineCap = 'round';
  for (const [x0, x1] of [[24, 44], [76, 56]] as [number, number][]) {
    c.beginPath(); c.moveTo(x0 * u, 76 * u); c.lineTo(x1 * u, 12 * u); c.lineWidth = 7 * u; c.strokeStyle = INK; c.stroke();
    c.lineWidth = 4 * u; c.strokeStyle = css(ORANGE); c.stroke();
  }
  for (const y of [34, 54]) {
    const k = (76 - y) / 64;
    c.beginPath(); c.moveTo((24 + 20 * k) * u, y * u); c.lineTo((76 - 20 * k) * u, y * u); c.lineWidth = 5 * u; c.strokeStyle = INK; c.stroke();
    c.lineWidth = 2.5 * u; c.strokeStyle = '#ffd08a'; c.stroke();
  }
  // the shaft and the bit
  c.beginPath(); c.roundRect(45 * u, 8 * u, 10 * u, 60 * u, 3 * u); c.fillStyle = metal(c, 45 * u, 0, 55 * u, 0, 0xffffff, 0x7d8aa0); c.fill(); outline(c, u);
  c.beginPath(); c.moveTo(43 * u, 66 * u); c.lineTo(57 * u, 66 * u); c.lineTo(50 * u, 82 * u); c.closePath(); c.fillStyle = '#5a6478'; c.fill(); outline(c, u);
  c.beginPath(); c.roundRect(38 * u, 6 * u, 24 * u, 9 * u, 3 * u); c.fillStyle = css(HULL_DARK); c.fill(); outline(c, u);
}

function lab(c: Ctx, u: number): void {
  groundShadow(c, 50 * u, 80 * u, 40 * u, u);
  // the slanted hangar
  c.beginPath(); c.moveTo(12 * u, 78 * u); c.lineTo(12 * u, 44 * u); c.lineTo(30 * u, 32 * u); c.lineTo(88 * u, 32 * u); c.lineTo(88 * u, 78 * u); c.closePath();
  c.fillStyle = metal(c, 0, 32 * u, 0, 78 * u, 0xffffff, 0xa0aec0); c.fill(); outline(c, u);
  c.fillStyle = css(ORANGE); c.fillRect(13 * u, 66 * u, 74 * u, 5 * u);
  c.fillStyle = css(HULL_DARK); c.beginPath(); c.roundRect(20 * u, 48 * u, 18 * u, 30 * u, 2 * u); c.fill();
  // the window with a flask
  c.fillStyle = '#7fe6ff'; c.beginPath(); c.roundRect(46 * u, 42 * u, 34 * u, 18 * u, 3 * u); c.fill(); c.lineWidth = 2 * u; c.strokeStyle = INK; c.stroke();
  c.beginPath(); c.moveTo(60 * u, 44 * u); c.lineTo(60 * u, 49 * u); c.lineTo(54 * u, 58 * u); c.lineTo(72 * u, 58 * u); c.lineTo(66 * u, 49 * u); c.lineTo(66 * u, 44 * u); c.closePath();
  c.fillStyle = '#c78cff'; c.fill(); c.lineWidth = 1.6 * u; c.strokeStyle = INK; c.stroke();
  // the little dish on the roof
  c.beginPath(); c.moveTo(70 * u, 32 * u); c.lineTo(72 * u, 22 * u); c.lineWidth = 3 * u; c.strokeStyle = INK; c.stroke();
  c.beginPath(); c.ellipse(74 * u, 18 * u, 10 * u, 5 * u, -0.5, 0, Math.PI); c.fillStyle = '#e8eef4'; c.fill(); outline(c, u);
}

function dish(c: Ctx, u: number): void {
  groundShadow(c, 50 * u, 82 * u, 30 * u, u);
  // the mast
  c.beginPath(); c.moveTo(38 * u, 80 * u); c.lineTo(50 * u, 46 * u); c.lineTo(62 * u, 80 * u); c.closePath();
  c.fillStyle = metal(c, 0, 46 * u, 0, 80 * u, 0xdfe6ee, 0x7a889c); c.fill(); outline(c, u);
  // the bowl
  c.save(); c.translate(48 * u, 40 * u); c.rotate(-0.55);
  c.beginPath(); c.ellipse(0, 0, 30 * u, 12 * u, 0, 0, Math.PI); c.closePath();
  c.fillStyle = metal(c, 0, -12 * u, 0, 12 * u, 0xffffff, 0x9aa8ba); c.fill(); outline(c, u);
  c.beginPath(); c.ellipse(0, 0, 30 * u, 6 * u, 0, 0, Math.PI * 2); c.fillStyle = '#dfe6ee'; c.fill(); outline(c, u);
  c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -20 * u); c.lineWidth = 2.5 * u; c.strokeStyle = INK; c.stroke();
  c.fillStyle = css(ORANGE); c.beginPath(); c.arc(0, -21 * u, 3.5 * u, 0, Math.PI * 2); c.fill();
  c.restore();
  // the waves
  c.strokeStyle = css(CYAN); c.lineCap = 'round';
  for (let i = 0; i < 3; i++) { c.lineWidth = (3.4 - i * 0.6) * u; c.beginPath(); c.arc(30 * u, 14 * u, (8 + i * 8) * u, -2.6, -1.3); c.stroke(); }
}

function rocket(c: Ctx, x: number, y: number, s: number, u: number): void {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.beginPath(); c.moveTo(0, -30 * u); c.bezierCurveTo(10 * u, -20 * u, 10 * u, 0, 9 * u, 12 * u); c.lineTo(-9 * u, 12 * u); c.bezierCurveTo(-10 * u, 0, -10 * u, -20 * u, 0, -30 * u);
  c.fillStyle = metal(c, -9 * u, 0, 9 * u, 0, 0xffffff, 0x9aa8ba); c.fill(); outline(c, u);
  c.fillStyle = css(ORANGE); c.beginPath(); c.moveTo(-9 * u, 4 * u); c.lineTo(-17 * u, 16 * u); c.lineTo(-9 * u, 12 * u); c.closePath(); c.fill(); outline(c, u);
  c.beginPath(); c.moveTo(9 * u, 4 * u); c.lineTo(17 * u, 16 * u); c.lineTo(9 * u, 12 * u); c.closePath(); c.fill(); outline(c, u);
  c.fillStyle = '#7fe6ff'; c.beginPath(); c.arc(0, -12 * u, 4 * u, 0, Math.PI * 2); c.fill(); c.lineWidth = 1.5 * u; c.strokeStyle = INK; c.stroke();
  c.restore();
}

function pad(c: Ctx, u: number): void {
  groundShadow(c, 50 * u, 80 * u, 42 * u, u);
  // the pad, seen from above at a slant
  c.beginPath(); c.ellipse(50 * u, 72 * u, 42 * u, 12 * u, 0, 0, Math.PI * 2); c.fillStyle = metal(c, 0, 60 * u, 0, 84 * u, 0xe8eef4, 0x7d8aa0); c.fill(); outline(c, u);
  c.beginPath(); c.ellipse(50 * u, 72 * u, 30 * u, 8 * u, 0, 0, Math.PI * 2); c.lineWidth = 3 * u; c.strokeStyle = css(ORANGE); c.stroke();
  c.fillStyle = '#ffffff'; c.fillRect(46 * u, 69 * u, 8 * u, 6 * u); c.fillRect(38 * u, 71 * u, 24 * u, 2 * u);
  // the rocket coming down, its flame
  c.save(); c.shadowColor = 'rgba(255,170,60,0.9)'; c.shadowBlur = 8 * u;
  c.fillStyle = '#ffb040'; c.beginPath(); c.moveTo(43 * u, 50 * u); c.lineTo(57 * u, 50 * u); c.lineTo(50 * u, 66 * u); c.closePath(); c.fill(); c.restore();
  rocket(c, 50 * u, 38 * u, 1, u);
}

function rail(c: Ctx, u: number): void {
  groundShadow(c, 50 * u, 82 * u, 42 * u, u);
  // pylons
  for (const x of [20, 80]) { c.beginPath(); c.roundRect((x - 4) * u, 50 * u, 8 * u, 32 * u, 2 * u); c.fillStyle = metal(c, 0, 50 * u, 0, 82 * u, 0xdfe6ee, 0x7a889c); c.fill(); outline(c, u); }
  // the beam
  c.beginPath(); c.roundRect(6 * u, 46 * u, 88 * u, 8 * u, 3 * u); c.fillStyle = css(HULL_DARK); c.fill(); outline(c, u);
  // the capsule train
  c.beginPath(); c.moveTo(18 * u, 44 * u); c.lineTo(18 * u, 26 * u); c.quadraticCurveTo(18 * u, 18 * u, 28 * u, 18 * u); c.lineTo(70 * u, 18 * u); c.quadraticCurveTo(86 * u, 18 * u, 86 * u, 34 * u); c.lineTo(86 * u, 44 * u); c.closePath();
  c.fillStyle = metal(c, 0, 18 * u, 0, 44 * u, 0xffffff, 0xa0aec0); c.fill(); outline(c, u);
  c.fillStyle = '#e8584a'; c.fillRect(19 * u, 36 * u, 66 * u, 5 * u);
  c.fillStyle = '#7fe6ff';
  for (const x of [26, 42, 58]) { c.beginPath(); c.roundRect(x * u, 23 * u, 11 * u, 9 * u, 2 * u); c.fill(); }
  c.beginPath(); c.moveTo(74 * u, 23 * u); c.lineTo(80 * u, 23 * u); c.quadraticCurveTo(84 * u, 26 * u, 84 * u, 32 * u); c.lineTo(74 * u, 32 * u); c.closePath(); c.fill();
}

function rover(c: Ctx, u: number): void {
  groundShadow(c, 50 * u, 80 * u, 40 * u, u);
  // boulder dust behind
  c.fillStyle = 'rgba(200,190,170,0.6)';
  for (const [x, y, r] of [[82, 60, 8], [90, 68, 6], [76, 70, 5]] as [number, number, number][]) { c.beginPath(); c.arc(x * u, y * u, r * u, 0, Math.PI * 2); c.fill(); }
  // the body
  c.beginPath(); c.moveTo(14 * u, 62 * u); c.lineTo(20 * u, 44 * u); c.lineTo(64 * u, 44 * u); c.lineTo(78 * u, 56 * u); c.lineTo(78 * u, 64 * u); c.closePath();
  c.fillStyle = metal(c, 0, 44 * u, 0, 64 * u, 0xffffff, 0x98a6b8); c.fill(); outline(c, u);
  c.fillStyle = '#7fe6ff'; c.beginPath(); c.moveTo(52 * u, 47 * u); c.lineTo(63 * u, 47 * u); c.lineTo(71 * u, 55 * u); c.lineTo(52 * u, 55 * u); c.closePath(); c.fill();
  c.fillStyle = css(ORANGE); c.fillRect(20 * u, 56 * u, 30 * u, 4 * u);
  // the plough blade
  c.beginPath(); c.moveTo(78 * u, 52 * u); c.lineTo(90 * u, 50 * u); c.lineTo(90 * u, 72 * u); c.lineTo(80 * u, 70 * u); c.closePath(); c.fillStyle = css(ORANGE); c.fill(); outline(c, u);
  // the mast and its light
  c.beginPath(); c.moveTo(28 * u, 44 * u); c.lineTo(28 * u, 30 * u); c.lineWidth = 3 * u; c.strokeStyle = INK; c.stroke();
  c.fillStyle = '#ffe34a'; c.beginPath(); c.arc(28 * u, 28 * u, 4 * u, 0, Math.PI * 2); c.fill(); c.lineWidth = 1.5 * u; c.stroke();
  // six wheels
  for (const x of [22, 42, 62]) { c.beginPath(); c.arc(x * u, 68 * u, 9 * u, 0, Math.PI * 2); c.fillStyle = '#2a3242'; c.fill(); outline(c, u); c.fillStyle = '#9aa8ba'; c.beginPath(); c.arc(x * u, 68 * u, 3.5 * u, 0, Math.PI * 2); c.fill(); }
}

function hq(c: Ctx, u: number): void {
  groundShadow(c, 50 * u, 80 * u, 44 * u, u);
  c.beginPath(); c.moveTo(8 * u, 78 * u); c.lineTo(8 * u, 46 * u); c.quadraticCurveTo(8 * u, 30 * u, 24 * u, 30 * u); c.lineTo(76 * u, 30 * u); c.quadraticCurveTo(92 * u, 30 * u, 92 * u, 46 * u); c.lineTo(92 * u, 78 * u); c.closePath();
  c.fillStyle = metal(c, 0, 30 * u, 0, 78 * u, 0xffffff, 0xa0aec0); c.fill(); outline(c, u);
  c.fillStyle = css(ORANGE); c.fillRect(9 * u, 64 * u, 82 * u, 6 * u);
  c.fillStyle = css(HULL_DARK); c.beginPath(); c.roundRect(36 * u, 46 * u, 28 * u, 32 * u, 3 * u); c.fill();
  // the flag
  c.beginPath(); c.moveTo(70 * u, 30 * u); c.lineTo(70 * u, 8 * u); c.lineWidth = 2.5 * u; c.strokeStyle = INK; c.stroke();
  c.fillStyle = css(CYAN); c.beginPath(); c.moveTo(70 * u, 9 * u); c.lineTo(88 * u, 14 * u); c.lineTo(70 * u, 19 * u); c.closePath(); c.fill(); c.lineWidth = 1.5 * u; c.stroke();
}

/** Paints a card's (or the HQ's) icon into a `size` box. */
export function paintIcon(c: Ctx, id: CardId | 'hq', size: number): void {
  const u = size / 100;
  c.save();
  switch (id) {
    case 'hab': dome(c, u, false); break;
    case 'green': dome(c, u, true); break;
    case 'power': generator(c, u); break;
    case 'drill': drill(c, u); break;
    case 'lab': lab(c, u); break;
    case 'dish': dish(c, u); break;
    case 'pad': pad(c, u); break;
    case 'rail': rail(c, u); break;
    case 'rover': rover(c, u); break;
    case 'hq': hq(c, u); break;
  }
  c.restore();
}

/** Small ground glyphs for the rule lines: a crystal deposit, an ice patch, a boulder. */
export function paintGround(c: Ctx, g: 'crystal' | 'ice' | 'rock' | 'crater', size: number): void {
  const u = size / 100;
  c.save();
  if (g === 'crystal') { crystal(c, 38 * u, 78 * u, 18 * u, u * 2); crystal(c, 66 * u, 82 * u, 14 * u, u * 2, '#a46cf0'); }
  else if (g === 'ice') {
    c.beginPath(); c.ellipse(50 * u, 66 * u, 44 * u, 20 * u, 0, 0, Math.PI * 2);
    const gr = c.createLinearGradient(0, 46 * u, 0, 86 * u); gr.addColorStop(0, '#f4fdff'); gr.addColorStop(1, '#8ccfe8');
    c.fillStyle = gr; c.fill(); c.lineWidth = 4 * u; c.strokeStyle = INK; c.stroke();
    c.strokeStyle = 'rgba(60,140,180,0.7)'; c.lineWidth = 3 * u;
    c.beginPath(); c.moveTo(24 * u, 62 * u); c.lineTo(44 * u, 70 * u); c.lineTo(60 * u, 60 * u); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.ellipse(36 * u, 58 * u, 10 * u, 4 * u, -0.3, 0, Math.PI * 2); c.fill();
  } else if (g === 'rock') {
    c.beginPath(); c.moveTo(14 * u, 84 * u); c.lineTo(24 * u, 46 * u); c.lineTo(48 * u, 30 * u); c.lineTo(76 * u, 40 * u); c.lineTo(88 * u, 84 * u); c.closePath();
    c.fillStyle = '#8a8478'; c.fill(); c.lineWidth = 4 * u; c.strokeStyle = INK; c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.moveTo(24 * u, 46 * u); c.lineTo(48 * u, 30 * u); c.lineTo(46 * u, 56 * u); c.closePath(); c.fill();
  } else {
    c.beginPath(); c.ellipse(50 * u, 66 * u, 44 * u, 20 * u, 0, 0, Math.PI * 2); c.fillStyle = '#7a756c'; c.fill(); c.lineWidth = 4 * u; c.strokeStyle = INK; c.stroke();
    c.beginPath(); c.ellipse(50 * u, 68 * u, 30 * u, 12 * u, 0, 0, Math.PI * 2); c.fillStyle = '#3a3630'; c.fill();
  }
  c.restore();
}

// ------------------------------------------------------------------ the emblem

/** A domed habitat in a crater under a ringed planet and the stars (the logo's emblem). */
export function colonyEmblem(c: Ctx, size: number): void {
  const u = size / 100;
  c.save();
  // the night sky disc
  c.save();
  c.beginPath(); c.arc(50 * u, 50 * u, 46 * u, 0, Math.PI * 2); c.clip();
  const sky = c.createLinearGradient(0, 4 * u, 0, 96 * u);
  sky.addColorStop(0, '#0a1430'); sky.addColorStop(0.7, '#183056'); sky.addColorStop(1, '#264a72');
  c.fillStyle = sky; c.fillRect(0, 0, size, size);
  stars(c, 4 * u, 4 * u, 92 * u, 50 * u, 26, 11);
  // the ringed planet
  c.save(); c.translate(70 * u, 26 * u); c.rotate(-0.35);
  c.beginPath(); c.ellipse(0, 0, 22 * u, 6 * u, 0, Math.PI, Math.PI * 2); c.lineWidth = 3 * u; c.strokeStyle = 'rgba(255,214,140,0.9)'; c.stroke();
  const pg = c.createRadialGradient(-4 * u, -4 * u, 2 * u, 0, 0, 13 * u);
  pg.addColorStop(0, '#ffe2a8'); pg.addColorStop(1, '#e0702c');
  c.fillStyle = pg; c.beginPath(); c.arc(0, 0, 12 * u, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.ellipse(0, 0, 22 * u, 6 * u, 0, 0, Math.PI); c.stroke();
  c.restore();
  // the crater: a grey bowl with a lit rim
  const gg = c.createLinearGradient(0, 58 * u, 0, 100 * u);
  gg.addColorStop(0, '#b8b4ac'); gg.addColorStop(1, '#6a665e');
  c.fillStyle = gg; c.beginPath(); c.ellipse(50 * u, 82 * u, 60 * u, 26 * u, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#4e4a44'; c.beginPath(); c.ellipse(50 * u, 84 * u, 40 * u, 13 * u, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.ellipse(50 * u, 66 * u, 46 * u, 6 * u, 0, Math.PI, Math.PI * 2); c.fill();
  c.restore();
  // the habitat dome on the crater floor, a corridor and a small dish
  c.save(); c.translate(10 * u, 30 * u); c.scale(0.62, 0.62); dome(c, u, false); c.restore();
  c.save(); c.translate(48 * u, 46 * u); c.scale(0.44, 0.44); dome(c, u, true); c.restore();
  c.save(); c.translate(70 * u, 44 * u); c.scale(0.34, 0.34); dish(c, u); c.restore();
  // the ring round it: hull steel with a cyan light and rivets
  c.beginPath(); c.arc(50 * u, 50 * u, 46 * u, 0, Math.PI * 2);
  c.lineWidth = 7 * u; c.strokeStyle = css(HULL_DARK); c.stroke();
  c.lineWidth = 2.6 * u; c.strokeStyle = css(CYAN); c.save(); c.shadowColor = css(CYAN); c.shadowBlur = 6 * u; c.stroke(); c.restore();
  c.beginPath(); c.arc(50 * u, 50 * u, 49.5 * u, 0, Math.PI * 2); c.lineWidth = 1.5 * u; c.strokeStyle = INK; c.stroke();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; rivet(c, 50 * u + Math.cos(a) * 46 * u, 50 * u + Math.sin(a) * 46 * u, 2 * u); }
  c.restore();
}
