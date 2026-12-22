// Belt Works: the colours and the canvas painters shared by the theme, the HUD, the screens and the
// 3D view: riveted indigo steel, orange hazard stripes, work-order paper on a clipboard, the parts'
// icons (a cog in its colour, a box with a colour tag), the logo's emblem and the frame's cogs.
import { MIX_COLOR, type Part } from './defs';

export const INK = '#1a1a36';
export const STEEL = 0x4b4f9e;
export const STEEL_DARK = 0x2c2f66;
export const STEEL_LIGHT = 0x7c80cc;
export const ORANGE = 0xf29a2e;
export const ORANGE_DARK = 0xb8661a;
export const PAPER = 0xfff6e2;
export const GO = 0x34b05a;
export const STOP = 0xe24a3a;
export const SUN = 0xffd04a;
export const CARD = 0x3f8ee0;

export const css = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/** Lightens (k > 0) or darkens (k < 0) a colour. */
export function shade(c: number, k: number): number {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
}

// ------------------------------------------------------------------ materials

/** A rivet: a small domed bolt head. */
export function rivet(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#f4f4ff'); g.addColorStop(0.5, '#a8acd8'); g.addColorStop(1, '#3a3c70');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.lineWidth = Math.max(1, r * 0.3); c.strokeStyle = 'rgba(16,16,40,0.7)'; c.stroke();
}

/** Brushed steel plate in a colour (a vertical sheen and faint brushing lines). */
export function steel(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, color: number, seed = 1): void {
  c.save();
  c.beginPath(); c.roundRect(x, y, w, h, r); c.clip();
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, css(shade(color, 0.22))); g.addColorStop(0.5, css(color)); g.addColorStop(1, css(shade(color, -0.22)));
  c.fillStyle = g; c.fillRect(x, y, w, h);
  let s = seed * 9301 + 49297;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  c.globalAlpha = 0.08;
  for (let i = 0; i < h / 2; i++) { c.fillStyle = rnd() < 0.5 ? '#ffffff' : '#000020'; c.fillRect(x, y + rnd() * h, w, 1); }
  c.globalAlpha = 1;
  c.restore();
}

/** Orange and indigo hazard stripes inside a rectangle. */
export function hazard(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, step = 0): void {
  c.save();
  c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.fillStyle = css(ORANGE); c.fillRect(x, y, w, h);
  c.fillStyle = css(STEEL_DARK);
  const st = step || Math.max(8, Math.min(w, h) * 0.9);
  for (let xx = x - h - st; xx < x + w + h; xx += st * 2) {
    c.beginPath(); c.moveTo(xx, y + h); c.lineTo(xx + st, y + h); c.lineTo(xx + st + h, y); c.lineTo(xx + h, y); c.closePath(); c.fill();
  }
  c.restore();
}

/** A cog: n teeth round a ring with a hole. */
export function cog(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, n = 10, rot = 0, stroke: string | null = INK): void {
  c.save();
  c.translate(x, y); c.rotate(rot);
  const p = new Path2D();
  const ri = r * 0.78, tw = Math.PI / n * 0.55;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    p.lineTo(Math.cos(a - tw) * ri, Math.sin(a - tw) * ri);
    p.lineTo(Math.cos(a - tw * 0.6) * r, Math.sin(a - tw * 0.6) * r);
    p.lineTo(Math.cos(a + tw * 0.6) * r, Math.sin(a + tw * 0.6) * r);
    p.lineTo(Math.cos(a + tw) * ri, Math.sin(a + tw) * ri);
  }
  p.closePath();
  p.moveTo(r * 0.3, 0); p.arc(0, 0, r * 0.3, 0, Math.PI * 2, true);
  c.fillStyle = fill; c.fill(p, 'evenodd');
  if (stroke) { c.lineWidth = Math.max(1.5, r * 0.09); c.strokeStyle = stroke; c.lineJoin = 'round'; c.stroke(p); }
  c.restore();
}

/** Work-order paper on a clipboard: the cards behind the how-to, the pause, the result and the game's panels. */
/** A work order on a steel clipboard. `low`: a slim clip and the paper close to the top (the menu's
 *  how-to card, whose heading sits near its top edge). */
export function workOrder(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, low = false): void {
  c.save();
  // the board
  c.shadowColor = 'rgba(10,10,30,0.5)'; c.shadowBlur = 16; c.shadowOffsetY = 6;
  c.fillStyle = css(STEEL_DARK); c.beginPath(); c.roundRect(x, y + 8, w, h - 8, 16); c.fill();
  c.shadowColor = 'transparent';
  steel(c, x, y + 8, w, h - 8, 16, STEEL, Math.round(w));
  c.lineWidth = 3; c.strokeStyle = INK; c.beginPath(); c.roundRect(x + 1.5, y + 9.5, w - 3, h - 11, 15); c.stroke();
  // the paper
  const px = x + 14, py = y + (low ? 18 : 26), pw = w - 28, ph = h - (low ? 32 : 42);
  c.fillStyle = css(PAPER); c.beginPath(); c.roundRect(px, py, pw, ph, 6); c.fill();
  c.strokeStyle = 'rgba(60,90,160,0.13)'; c.lineWidth = 1;
  for (let yy = py + 22; yy < py + ph - 6; yy += 22) { c.beginPath(); c.moveTo(px + 8, yy); c.lineTo(px + pw - 8, yy); c.stroke(); }
  c.strokeStyle = 'rgba(226,74,58,0.25)'; c.beginPath(); c.moveTo(px + 30, py + 4); c.lineTo(px + 30, py + ph - 4); c.stroke();
  c.lineWidth = 2; c.strokeStyle = 'rgba(26,26,54,0.5)'; c.beginPath(); c.roundRect(px, py, pw, ph, 6); c.stroke();
  // the clip
  if (low) {
    // a slim clip on the board's top rim
    const cw = Math.min(110, w * 0.2), cx = x + w / 2 - cw / 2;
    c.fillStyle = '#a4a8d8'; c.beginPath(); c.roundRect(cx, y + 2, cw, 14, 6); c.fill();
    c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
    rivet(c, cx + 9, y + 9, 3); rivet(c, cx + cw - 9, y + 9, 3);
    c.restore();
    return;
  }
  const cw = Math.min(150, w * 0.34), cx = x + w / 2 - cw / 2;
  const g = c.createLinearGradient(0, y, 0, y + 34);
  g.addColorStop(0, '#e8eaff'); g.addColorStop(0.5, '#a4a8d8'); g.addColorStop(1, '#5c60a0');
  c.fillStyle = g; c.beginPath(); c.roundRect(cx, y, cw, 32, 9); c.fill();
  c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
  c.fillStyle = css(STEEL_DARK); c.beginPath(); c.roundRect(cx + cw / 2 - 18, y + 7, 36, 9, 4); c.fill();
  rivet(c, cx + 12, y + 16, 4); rivet(c, cx + cw - 12, y + 16, 4);
  c.restore();
}

// ------------------------------------------------------------------ the parts' icons

/** A part as the HUD and the doors' signs show it: a cog in its colour, in a box when packed. */
export function partIcon(c: CanvasRenderingContext2D, s: number, p: Part): void {
  const col = css(MIX_COLOR[p.mix]);
  if (!p.boxed) { cog(c, s / 2, s / 2, s * 0.42, col, 9, 0.1); return; }
  // a cardboard box with the colour on a tag
  c.save();
  const x = s * 0.1, y = s * 0.24, w = s * 0.8, h = s * 0.62;
  c.fillStyle = '#e7a45a'; c.beginPath(); c.roundRect(x, y, w, h, s * 0.05); c.fill();
  c.fillStyle = '#c47c38'; c.fillRect(x, y, w, h * 0.22);
  c.fillStyle = 'rgba(255,240,200,0.6)'; c.fillRect(x + w * 0.44, y, w * 0.12, h);
  c.lineWidth = s * 0.045; c.strokeStyle = INK; c.beginPath(); c.roundRect(x, y, w, h, s * 0.05); c.stroke();
  c.beginPath(); c.moveTo(x, y + h * 0.22); c.lineTo(x + w, y + h * 0.22); c.stroke();
  c.fillStyle = col; c.beginPath(); c.arc(s * 0.5, y + h * 0.62, s * 0.17, 0, Math.PI * 2); c.fill();
  c.lineWidth = s * 0.035; c.stroke();
  c.restore();
}

// ------------------------------------------------------------------ the logo's emblem and the frame's corners

/** The logo's emblem: a big orange cog behind a short conveyor belt carrying a box and a cog. */
export function beltEmblem(c: CanvasRenderingContext2D, s: number): void {
  c.save();
  const g = c.createRadialGradient(s / 2, s * 0.46, s * 0.05, s / 2, s * 0.46, s * 0.5);
  g.addColorStop(0, 'rgba(255,214,140,0.9)'); g.addColorStop(0.6, 'rgba(242,154,46,0.45)'); g.addColorStop(1, 'rgba(242,154,46,0)');
  c.fillStyle = g; c.beginPath(); c.arc(s / 2, s * 0.46, s * 0.5, 0, Math.PI * 2); c.fill();
  cog(c, s * 0.5, s * 0.42, s * 0.36, css(ORANGE), 12, 0.12);
  cog(c, s * 0.5, s * 0.42, s * 0.16, css(shade(ORANGE, -0.25)), 8, 0.3, null);
  cog(c, s * 0.2, s * 0.22, s * 0.13, css(STEEL_LIGHT), 8, 0.4);
  // the belt
  const by = s * 0.66, bh = s * 0.14, bx = s * 0.08, bw = s * 0.84;
  c.fillStyle = css(STEEL_DARK); c.beginPath(); c.roundRect(bx, by, bw, bh, bh / 2); c.fill();
  c.lineWidth = s * 0.018; c.strokeStyle = INK; c.stroke();
  c.fillStyle = '#5a5e9a'; c.beginPath(); c.roundRect(bx + s * 0.02, by + s * 0.015, bw - s * 0.04, bh * 0.45, bh / 3); c.fill();
  for (let i = 0; i < 6; i++) { const x = bx + bh / 2 + i * (bw - bh) / 5; c.fillStyle = '#9aa0e0'; c.beginPath(); c.arc(x, by + bh / 2, bh * 0.22, 0, Math.PI * 2); c.fill(); }
  // chevrons on the belt
  c.fillStyle = css(SUN);
  for (let i = 0; i < 3; i++) {
    const x = s * (0.36 + i * 0.12), y = by + bh * 0.5;
    c.beginPath(); c.moveTo(x, y - bh * 0.3); c.lineTo(x + s * 0.04, y); c.lineTo(x, y + bh * 0.3); c.lineTo(x - s * 0.02, y + bh * 0.3); c.lineTo(x + s * 0.02, y); c.lineTo(x - s * 0.02, y - bh * 0.3); c.closePath(); c.fill();
  }
  // a box and a red cog riding it
  c.save(); c.translate(s * 0.12, by - s * 0.27); partIcon(c, s * 0.3, { mix: 3, boxed: true }); c.restore();
  cog(c, s * 0.78, by - s * 0.08, s * 0.09, css(MIX_COLOR[1]), 9, 0.2);
  c.restore();
}

/** A frame corner: a cog with a bolt. */
export function cogCorner(c: CanvasRenderingContext2D, s: number): void {
  cog(c, s * 0.5, s * 0.5, s * 0.42, css(ORANGE), 10, 0.15);
  c.fillStyle = css(STEEL_DARK); c.beginPath(); c.arc(s * 0.5, s * 0.5, s * 0.16, 0, Math.PI * 2); c.fill();
  rivet(c, s * 0.5, s * 0.5, s * 0.1);
}

/** A star (the levels' stars, the clear card). */
export function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, stroke: string | null = INK): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.46 : r;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
  c.fillStyle = fill; c.fill();
  if (stroke) { c.lineWidth = Math.max(2, r * 0.13); c.lineJoin = 'round'; c.strokeStyle = stroke; c.stroke(); }
}
