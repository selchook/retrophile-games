// Corner Market: the colours and the canvas painters shared by the theme, the HUD, the screens and
// the 3D view (the goods' icons, the coin, the logo's emblem, the awning stripes, kraft cardboard,
// till-roll paper and enamel shop signs).
import type { Product } from './defs';

export const INK = '#2a1820';
export const RED = 0xe2463a;
export const RED_DARK = 0xa82a24;
export const CREAM = 0xfff4dc;
export const TEAL = 0x23b3a4;
export const TEAL_DARK = 0x137a72;
export const SUN = 0xffc93a;
export const KRAFT = 0xc99a62;
export const KRAFT_DARK = 0x8a6236;
export const BERRY = 0xd64a7a;
export const LEAF = 0x5ab84a;

export const css = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/** Lightens (k > 0) or darkens (k < 0) a colour. */
export function shade(c: number, k: number): number {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
}

// ------------------------------------------------------------------ materials

/** Corrugated kraft cardboard with a strip of packing tape. */
export function kraft(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, seed = 1): void {
  c.save();
  c.beginPath(); c.roundRect(x, y, w, h, r); c.clip();
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, css(shade(KRAFT, 0.12))); g.addColorStop(1, css(shade(KRAFT, -0.08)));
  c.fillStyle = g; c.fillRect(x, y, w, h);
  // fibres
  let s = seed * 9301 + 49297;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  c.globalAlpha = 0.14;
  for (let i = 0; i < (w * h) / 260; i++) {
    c.fillStyle = rnd() < 0.5 ? css(KRAFT_DARK) : '#fff2d8';
    c.fillRect(x + rnd() * w, y + rnd() * h, 1 + rnd() * 5, 1);
  }
  c.globalAlpha = 1;
  // the corrugation showing faintly
  c.strokeStyle = 'rgba(120,80,40,0.08)'; c.lineWidth = 2;
  for (let xx = x + 3; xx < x + w; xx += 7) { c.beginPath(); c.moveTo(xx, y); c.lineTo(xx, y + h); c.stroke(); }
  c.restore();
}

/** A strip of brown packing tape across (x0,y0)-(x1,y1). */
export function tape(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number): void {
  c.save();
  const a = Math.atan2(y1 - y0, x1 - x0), len = Math.hypot(x1 - x0, y1 - y0);
  c.translate(x0, y0); c.rotate(a);
  c.fillStyle = 'rgba(214,168,96,0.78)';
  c.beginPath();
  c.moveTo(0, -w / 2);
  for (let i = 0; i <= 6; i++) c.lineTo(len, -w / 2 + (w * i) / 6 + (i % 2 ? 2 : -2) * 0.6);
  c.lineTo(0, w / 2);
  c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(0, -w / 2 + 2, len, w * 0.25);
  c.restore();
}

/** Till-roll paper: warm white with a zig-zag torn top and bottom edge and faint dotted lines. */
export function receipt(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  c.save();
  const zig = 9;
  const path = new Path2D();
  path.moveTo(x, y + zig);
  for (let xx = x, k = 0; xx <= x + w; xx += zig, k++) path.lineTo(Math.min(x + w, xx), y + (k % 2 ? 0 : zig));
  path.lineTo(x + w, y + h - zig);
  for (let xx = x + w, k = 0; xx >= x; xx -= zig, k++) path.lineTo(Math.max(x, xx), y + h - (k % 2 ? 0 : zig));
  path.closePath();
  c.shadowColor = 'rgba(40,20,20,0.45)'; c.shadowBlur = 16; c.shadowOffsetY = 6;
  c.fillStyle = '#fffaf0'; c.fill(path);
  c.shadowColor = 'transparent';
  c.clip(path);
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(230,220,200,0.35)');
  c.fillStyle = g; c.fillRect(x, y, w, h);
  c.fillStyle = 'rgba(120,100,90,0.10)';
  for (let yy = y + 30; yy < y + h - 20; yy += 26) for (let xx = x + 18; xx < x + w - 18; xx += 8) c.fillRect(xx, yy, 3, 1.4);
  c.restore();
}

/** Red and cream awning stripes with a scalloped lower edge (the frame's top, the menu's sign). */
export function awning(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, stripe: number): void {
  c.save();
  const scal = stripe / 2;
  const path = new Path2D();
  path.moveTo(x, y);
  path.lineTo(x + w, y);
  path.lineTo(x + w, y + h - scal);
  for (let xx = x + w; xx > x; xx -= stripe) path.arc(xx - stripe / 2, y + h - scal, stripe / 2, 0, Math.PI, false);
  path.closePath();
  c.save(); c.shadowColor = 'rgba(30,10,10,0.45)'; c.shadowBlur = 8; c.shadowOffsetY = 4; c.fillStyle = css(RED_DARK); c.fill(path); c.restore();
  c.clip(path);
  for (let xx = x, k = 0; xx < x + w; xx += stripe, k++) {
    const g = c.createLinearGradient(0, y, 0, y + h);
    const col = k % 2 ? CREAM : RED;
    g.addColorStop(0, css(shade(col, 0.15))); g.addColorStop(1, css(shade(col, -0.12)));
    c.fillStyle = g; c.fillRect(xx, y, stripe + 0.5, h);
  }
  c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(x, y, w, h * 0.18);
  c.restore();
  c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(path);
}

/** A little round rivet. */
export function rivet(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#9aa0a8');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.lineWidth = 1.4; c.strokeStyle = 'rgba(40,24,32,0.7)'; c.stroke();
}

// ------------------------------------------------------------------ icons (drawn into an s×s box)

type Icon = (c: CanvasRenderingContext2D, s: number) => void;

function outline(c: CanvasRenderingContext2D, s: number): void { c.lineWidth = Math.max(2, s * 0.05); c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); }

const bread: Icon = (c, s) => {
  c.beginPath();
  c.moveTo(s * 0.14, s * 0.66);
  c.bezierCurveTo(s * 0.08, s * 0.3, s * 0.92, s * 0.3, s * 0.86, s * 0.66);
  c.quadraticCurveTo(s * 0.86, s * 0.76, s * 0.76, s * 0.76);
  c.lineTo(s * 0.24, s * 0.76);
  c.quadraticCurveTo(s * 0.14, s * 0.76, s * 0.14, s * 0.66);
  const g = c.createLinearGradient(0, s * 0.3, 0, s * 0.76);
  g.addColorStop(0, '#f6c06a'); g.addColorStop(1, '#c4762e');
  c.fillStyle = g; c.fill(); outline(c, s);
  c.lineWidth = s * 0.035; c.strokeStyle = '#fbe2a8';
  for (const k of [0.34, 0.5, 0.66]) { c.beginPath(); c.moveTo(s * (k - 0.05), s * 0.42); c.lineTo(s * (k + 0.05), s * 0.56); c.stroke(); }
};
const drinks: Icon = (c, s) => {
  c.beginPath();
  c.moveTo(s * 0.43, s * 0.1); c.lineTo(s * 0.57, s * 0.1); c.lineTo(s * 0.57, s * 0.26);
  c.quadraticCurveTo(s * 0.7, s * 0.32, s * 0.7, s * 0.44); c.lineTo(s * 0.7, s * 0.84);
  c.quadraticCurveTo(s * 0.7, s * 0.9, s * 0.64, s * 0.9); c.lineTo(s * 0.36, s * 0.9);
  c.quadraticCurveTo(s * 0.3, s * 0.9, s * 0.3, s * 0.84); c.lineTo(s * 0.3, s * 0.44);
  c.quadraticCurveTo(s * 0.3, s * 0.32, s * 0.43, s * 0.26); c.closePath();
  const g = c.createLinearGradient(s * 0.3, 0, s * 0.7, 0);
  g.addColorStop(0, '#b48af8'); g.addColorStop(1, '#6a3ac8');
  c.fillStyle = g; c.fill(); outline(c, s);
  c.fillStyle = '#fff4dc'; c.fillRect(s * 0.3, s * 0.52, s * 0.4, s * 0.16);
  c.fillStyle = '#e2463a'; c.fillRect(s * 0.41, s * 0.06, s * 0.18, s * 0.08);
  c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(s * 0.36, s * 0.4, s * 0.05, s * 0.4);
};
const snacks: Icon = (c, s) => {
  c.beginPath();
  c.moveTo(s * 0.22, s * 0.14); c.lineTo(s * 0.78, s * 0.14);
  c.lineTo(s * 0.74, s * 0.5); c.lineTo(s * 0.8, s * 0.88); c.lineTo(s * 0.2, s * 0.88); c.lineTo(s * 0.26, s * 0.5); c.closePath();
  const g = c.createLinearGradient(s * 0.2, 0, s * 0.8, 0);
  g.addColorStop(0, '#ffa64a'); g.addColorStop(1, '#e2552a');
  c.fillStyle = g; c.fill(); outline(c, s);
  c.lineWidth = s * 0.03; c.strokeStyle = INK;
  for (let x = 0.26; x < 0.76; x += 0.08) { c.beginPath(); c.moveTo(s * x, s * 0.14); c.lineTo(s * (x + 0.04), s * 0.2); c.stroke(); }
  c.fillStyle = '#ffe14a'; c.beginPath(); c.arc(s * 0.5, s * 0.52, s * 0.14, 0, Math.PI * 2); c.fill(); outline(c, s * 0.6);
};
const cans: Icon = (c, s) => {
  c.beginPath(); c.roundRect(s * 0.27, s * 0.18, s * 0.46, s * 0.68, s * 0.06);
  const g = c.createLinearGradient(s * 0.27, 0, s * 0.73, 0);
  g.addColorStop(0, '#ff7a6a'); g.addColorStop(0.5, '#e2463a'); g.addColorStop(1, '#a82a24');
  c.fillStyle = g; c.fill(); outline(c, s);
  c.fillStyle = '#dfe4ea'; c.beginPath(); c.ellipse(s * 0.5, s * 0.2, s * 0.23, s * 0.06, 0, 0, Math.PI * 2); c.fill(); outline(c, s * 0.7);
  c.fillStyle = '#fff4dc'; c.fillRect(s * 0.27, s * 0.44, s * 0.46, s * 0.18);
  c.fillStyle = '#5ab84a'; c.beginPath(); c.ellipse(s * 0.5, s * 0.53, s * 0.08, s * 0.05, 0.6, 0, Math.PI * 2); c.fill();
};
const milk: Icon = (c, s) => {
  c.beginPath();
  c.moveTo(s * 0.3, s * 0.3); c.lineTo(s * 0.4, s * 0.12); c.lineTo(s * 0.6, s * 0.12); c.lineTo(s * 0.7, s * 0.3);
  c.lineTo(s * 0.7, s * 0.88); c.lineTo(s * 0.3, s * 0.88); c.closePath();
  c.fillStyle = '#f4f8ff'; c.fill(); outline(c, s);
  c.fillStyle = '#3a90e0'; c.fillRect(s * 0.3, s * 0.48, s * 0.4, s * 0.26);
  c.beginPath(); c.moveTo(s * 0.3, s * 0.3); c.lineTo(s * 0.7, s * 0.3); outline(c, s * 0.7);
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(s * 0.5, s * 0.61, s * 0.07, 0, Math.PI * 2); c.fill();
};
const flowers: Icon = (c, s) => {
  c.beginPath(); c.moveTo(s * 0.3, s * 0.6); c.lineTo(s * 0.7, s * 0.6); c.lineTo(s * 0.64, s * 0.9); c.lineTo(s * 0.36, s * 0.9); c.closePath();
  c.fillStyle = '#d0703a'; c.fill(); outline(c, s);
  c.strokeStyle = '#3a8a3a'; c.lineWidth = s * 0.05; c.beginPath(); c.moveTo(s * 0.5, s * 0.6); c.lineTo(s * 0.5, s * 0.4); c.stroke();
  const petal = (x: number, y: number, col: string) => {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      c.fillStyle = col; c.beginPath(); c.arc(x + Math.cos(a) * s * 0.09, y + Math.sin(a) * s * 0.09, s * 0.08, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = '#ffd84a'; c.beginPath(); c.arc(x, y, s * 0.06, 0, Math.PI * 2); c.fill();
  };
  petal(s * 0.5, s * 0.32, '#f06ab0');
  c.beginPath(); c.arc(s * 0.5, s * 0.32, s * 0.19, 0, Math.PI * 2); c.lineWidth = s * 0.03; c.strokeStyle = 'rgba(42,24,32,0.5)'; c.stroke();
};
const clothes: Icon = (c, s) => {
  c.beginPath();
  c.moveTo(s * 0.36, s * 0.16); c.quadraticCurveTo(s * 0.5, s * 0.26, s * 0.64, s * 0.16);
  c.lineTo(s * 0.88, s * 0.3); c.lineTo(s * 0.78, s * 0.46); c.lineTo(s * 0.7, s * 0.42);
  c.lineTo(s * 0.7, s * 0.86); c.lineTo(s * 0.3, s * 0.86); c.lineTo(s * 0.3, s * 0.42);
  c.lineTo(s * 0.22, s * 0.46); c.lineTo(s * 0.12, s * 0.3); c.closePath();
  const g = c.createLinearGradient(0, s * 0.16, 0, s * 0.86);
  g.addColorStop(0, '#4ad8b8'); g.addColorStop(1, '#1a9a7a');
  c.fillStyle = g; c.fill(); outline(c, s);
  c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillRect(s * 0.3, s * 0.56, s * 0.4, s * 0.06);
};

export const PRODUCT_ICON: Record<Product, Icon> = { bread, drinks, snacks, cans, milk, flowers, clothes };

/** A gold coin with a stamped star. */
export const coinIcon: Icon = (c, s) => {
  const r = s * 0.4;
  const g = c.createRadialGradient(s * 0.42, s * 0.4, r * 0.1, s / 2, s / 2, r);
  g.addColorStop(0, '#fff3a8'); g.addColorStop(0.6, '#ffc93a'); g.addColorStop(1, '#d8901a');
  c.fillStyle = g; c.beginPath(); c.arc(s / 2, s / 2, r, 0, Math.PI * 2); c.fill(); outline(c, s);
  c.beginPath(); c.arc(s / 2, s / 2, r * 0.72, 0, Math.PI * 2); c.lineWidth = s * 0.03; c.strokeStyle = 'rgba(160,90,10,0.7)'; c.stroke();
  star(c, s / 2, s / 2, r * 0.42, '#fff6c8', 'rgba(160,90,10,0.8)');
};

/** A shopper (the customers count). */
export const shopperIcon: Icon = (c, s) => {
  c.fillStyle = '#ffd9b0';
  c.beginPath(); c.arc(s * 0.5, s * 0.32, s * 0.17, 0, Math.PI * 2); c.fill(); outline(c, s);
  c.fillStyle = '#23b3a4';
  c.beginPath(); c.moveTo(s * 0.22, s * 0.9); c.quadraticCurveTo(s * 0.22, s * 0.52, s * 0.5, s * 0.52); c.quadraticCurveTo(s * 0.78, s * 0.52, s * 0.78, s * 0.9); c.closePath(); c.fill(); outline(c, s);
  c.fillStyle = '#5a3a2a'; c.beginPath(); c.arc(s * 0.5, s * 0.26, s * 0.17, Math.PI, 0); c.fill();
};

/** A round shop clock. */
export const clockIcon: Icon = (c, s) => {
  c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(s / 2, s / 2, s * 0.38, 0, Math.PI * 2); c.fill(); outline(c, s);
  c.lineWidth = s * 0.07; c.strokeStyle = INK; c.lineCap = 'round';
  c.beginPath(); c.moveTo(s / 2, s / 2); c.lineTo(s / 2, s * 0.26); c.moveTo(s / 2, s / 2); c.lineTo(s * 0.68, s * 0.58); c.stroke();
  c.fillStyle = css(RED); c.beginPath(); c.arc(s / 2, s / 2, s * 0.06, 0, Math.PI * 2); c.fill();
};

/** A cardboard box (what you carry). */
export const boxIcon: Icon = (c, s) => {
  c.beginPath(); c.rect(s * 0.16, s * 0.3, s * 0.68, s * 0.54); c.fillStyle = '#d8a868'; c.fill(); outline(c, s);
  c.beginPath(); c.moveTo(s * 0.16, s * 0.3); c.lineTo(s * 0.3, s * 0.16); c.lineTo(s * 0.98 - s * 0.14, s * 0.16); c.lineTo(s * 0.84, s * 0.3); c.closePath(); c.fillStyle = '#e8c08a'; c.fill(); outline(c, s);
  c.fillStyle = 'rgba(214,168,96,0.95)'; c.fillRect(s * 0.44, s * 0.3, s * 0.12, s * 0.54);
};

export function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, stroke: string | null = INK): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
  c.fillStyle = fill; c.fill();
  if (stroke) { c.lineWidth = Math.max(1.5, r * 0.16); c.strokeStyle = stroke; c.lineJoin = 'round'; c.stroke(); }
}

// ------------------------------------------------------------------ the logo's emblem: a basket full of shopping under a little awning

export function marketEmblem(c: CanvasRenderingContext2D, s: number): void {
  c.save();
  // a sunny disc behind
  const g = c.createRadialGradient(s / 2, s * 0.46, s * 0.05, s / 2, s * 0.46, s * 0.48);
  g.addColorStop(0, 'rgba(255,236,160,0.95)'); g.addColorStop(0.7, 'rgba(255,200,90,0.55)'); g.addColorStop(1, 'rgba(255,200,90,0)');
  c.fillStyle = g; c.beginPath(); c.arc(s / 2, s * 0.46, s * 0.48, 0, Math.PI * 2); c.fill();
  // the awning
  awning(c, s * 0.12, s * 0.06, s * 0.76, s * 0.2, s * 0.095);
  // goods peeking out of the basket
  const icon = (f: Icon, x: number, y: number, k: number, rot: number) => {
    c.save(); c.translate(x, y); c.rotate(rot); c.translate(-k / 2, -k / 2); f(c, k); c.restore();
  };
  icon(flowers, s * 0.33, s * 0.4, s * 0.3, -0.3);
  icon(drinks, s * 0.52, s * 0.36, s * 0.32, 0.05);
  icon(bread, s * 0.68, s * 0.46, s * 0.3, 0.35);
  icon(milk, s * 0.42, s * 0.47, s * 0.24, -0.12);
  // the basket
  c.beginPath();
  c.moveTo(s * 0.16, s * 0.5); c.lineTo(s * 0.84, s * 0.5); c.lineTo(s * 0.76, s * 0.88); c.quadraticCurveTo(s * 0.75, s * 0.92, s * 0.7, s * 0.92);
  c.lineTo(s * 0.3, s * 0.92); c.quadraticCurveTo(s * 0.25, s * 0.92, s * 0.24, s * 0.88); c.closePath();
  const bg = c.createLinearGradient(0, s * 0.5, 0, s * 0.92);
  bg.addColorStop(0, css(shade(TEAL, 0.25))); bg.addColorStop(1, css(TEAL_DARK));
  c.fillStyle = bg; c.fill();
  c.lineWidth = s * 0.03; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
  // the weave
  c.save(); c.clip();
  c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = s * 0.018;
  for (let y = s * 0.6; y < s * 0.92; y += s * 0.09) { c.beginPath(); c.moveTo(s * 0.1, y); c.lineTo(s * 0.9, y); c.stroke(); }
  for (let x = s * 0.24; x < s * 0.84; x += s * 0.1) { c.beginPath(); c.moveTo(x, s * 0.5); c.lineTo(x + s * 0.02, s * 0.92); c.stroke(); }
  c.restore();
  // the rim and the handle
  c.fillStyle = css(shade(TEAL, 0.4)); c.beginPath(); c.roundRect(s * 0.12, s * 0.47, s * 0.76, s * 0.07, s * 0.03); c.fill();
  c.lineWidth = s * 0.025; c.strokeStyle = INK; c.stroke();
  c.lineWidth = s * 0.05; c.strokeStyle = INK; c.lineCap = 'round';
  c.beginPath(); c.moveTo(s * 0.2, s * 0.49); c.quadraticCurveTo(s * 0.12, s * 0.32, s * 0.26, s * 0.3); c.stroke();
  c.lineWidth = s * 0.028; c.strokeStyle = css(shade(TEAL, 0.5));
  c.beginPath(); c.moveTo(s * 0.2, s * 0.49); c.quadraticCurveTo(s * 0.12, s * 0.32, s * 0.26, s * 0.3); c.stroke();
  // a price tag on the basket
  c.save(); c.translate(s * 0.66, s * 0.72); c.rotate(-0.25);
  c.fillStyle = css(SUN); c.beginPath(); c.moveTo(-s * 0.1, -s * 0.05); c.lineTo(s * 0.06, -s * 0.05); c.lineTo(s * 0.1, 0); c.lineTo(s * 0.06, s * 0.05); c.lineTo(-s * 0.1, s * 0.05); c.closePath(); c.fill();
  c.lineWidth = s * 0.015; c.strokeStyle = INK; c.stroke();
  c.fillStyle = INK; c.beginPath(); c.arc(s * 0.055, 0, s * 0.012, 0, Math.PI * 2); c.fill();
  c.restore();
  // sparkles
  star(c, s * 0.86, s * 0.3, s * 0.05, '#ffffff', null);
  star(c, s * 0.13, s * 0.64, s * 0.035, '#ffffff', null);
  c.restore();
}

/** A shopping bag (the frame's corners). */
export function bagCorner(c: CanvasRenderingContext2D, s: number): void {
  c.save();
  c.translate(s * 0.5, s * 0.52); c.rotate(-0.12); c.translate(-s * 0.5, -s * 0.52);
  c.beginPath(); c.moveTo(s * 0.2, s * 0.34); c.lineTo(s * 0.8, s * 0.34); c.lineTo(s * 0.86, s * 0.9); c.lineTo(s * 0.14, s * 0.9); c.closePath();
  c.fillStyle = css(KRAFT); c.fill(); c.lineWidth = s * 0.04; c.strokeStyle = INK; c.stroke();
  c.fillStyle = css(RED); c.fillRect(s * 0.17, s * 0.52, s * 0.66, s * 0.12);
  c.lineWidth = s * 0.05; c.strokeStyle = INK; c.lineCap = 'round';
  c.beginPath(); c.arc(s * 0.5, s * 0.34, s * 0.16, Math.PI, 0); c.stroke();
  const peek = (f: Icon, x: number, k: number, r: number) => { c.save(); c.translate(x, s * 0.26); c.rotate(r); c.translate(-k / 2, -k / 2); f(c, k); c.restore(); };
  c.save(); c.beginPath(); c.rect(0, 0, s, s * 0.36); c.clip();
  peek(bread, s * 0.38, s * 0.34, -0.4); peek(flowers, s * 0.62, s * 0.36, 0.3);
  c.restore();
  c.restore();
}
