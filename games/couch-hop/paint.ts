// Couch Hop: the palette and the small canvas painters the theme, the screens and the HUD share (no
// imports from them, so any module can use them first). The look: a cosy living room in cushions,
// plump upholstery with buttoned (tufted) velvet, gold piping and stitched seams, warm wood trim,
// and the glowing orange floor everyone must not touch.
import { shadeColor } from '@core';

export const INK = '#2a1430';
export const PLUM = 0x5a2f6e;
export const PLUM_DARK = 0x3a1c4a;
export const CORAL = 0xf06a3c;
export const TEAL = 0x2fa59a;
export const MUSTARD = 0xf2b43a;
export const GOLD = 0xf6c95a;
export const CREAM = 0xfff1dc;
export const WOOD = 0xb7773e;
export const LAVA = 0xff8a2a;
export const GREEN = 0x4caf50;

export const css = (c: number, a = 1): string => {
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  return a >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
};

export function rng(seed: number): () => number {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

/** Velvet: a soft vertical sheen and a faint nap, clipped to the current path. */
export function velvet(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, base: number, seed: number): void {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, css(shadeColor(base, 0.22)));
  g.addColorStop(0.45, css(base));
  g.addColorStop(1, css(shadeColor(base, -0.28)));
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
  const r = rng(seed);
  for (let i = 0; i < (w * h) / 180; i++) {
    c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
    c.fillRect(x + r() * w, y + r() * h, 1 + r() * 2, 1 + r() * 2);
  }
}

/** Diamond tufting: dimples with a fabric button in each, the folds between them. */
export function tufts(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, step: number, base: number): void {
  c.save();
  const rows = Math.max(1, Math.round(h / step)), cols = Math.max(1, Math.round(w / step));
  const sx = w / cols, sy = h / rows;
  // the folds
  c.strokeStyle = css(shadeColor(base, -0.4), 0.55);
  c.lineWidth = 1.4;
  for (let i = -rows; i <= cols; i++) {
    c.beginPath(); c.moveTo(x + i * sx, y); c.lineTo(x + (i + rows) * sx, y + h); c.stroke();
    c.beginPath(); c.moveTo(x + (i + rows) * sx, y); c.lineTo(x + i * sx, y + h); c.stroke();
  }
  // the buttons
  for (let r = 0; r <= rows; r++) {
    for (let k = 0; k <= cols; k++) {
      if ((r + k) % 2) continue;
      const bx = x + k * sx, by = y + r * sy;
      if (bx < x + 3 || bx > x + w - 3 || by < y + 3 || by > y + h - 3) continue;
      const rr = Math.max(2, step * 0.09);
      const dg = c.createRadialGradient(bx, by, 0, bx, by, rr * 3.2);
      dg.addColorStop(0, 'rgba(0,0,0,0.32)'); dg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = dg; c.beginPath(); c.arc(bx, by, rr * 3.2, 0, Math.PI * 2); c.fill();
      c.fillStyle = css(shadeColor(base, -0.15)); c.beginPath(); c.arc(bx, by, rr, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(bx - rr * 0.3, by - rr * 0.35, rr * 0.45, 0, Math.PI * 2); c.fill();
    }
  }
  c.restore();
}

/** A stitched seam: a dashed line along a rounded rect. */
export function stitch(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rad: number, color = 'rgba(255,240,220,0.55)', width = 1.6): void {
  c.save();
  c.setLineDash([5, 4]);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.beginPath(); c.roundRect(x, y, w, h, rad); c.stroke();
  c.restore();
}

/** Piping: a round cord along a rounded rect (dark under, light over). */
export function piping(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rad: number, color: number, width = 4): void {
  c.save();
  c.lineWidth = width + 2; c.strokeStyle = css(shadeColor(color, -0.5));
  c.beginPath(); c.roundRect(x, y + 1, w, h, rad); c.stroke();
  c.lineWidth = width; c.strokeStyle = css(color);
  c.beginPath(); c.roundRect(x, y, w, h, rad); c.stroke();
  c.lineWidth = Math.max(1, width * 0.35); c.strokeStyle = 'rgba(255,255,240,0.6)';
  c.beginPath(); c.roundRect(x, y - width * 0.18, w, h, rad); c.stroke();
  c.restore();
}

/** A five-point star. */
export function star(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
}

/** The glowing floor: orange swirls and two bubbles. */
export function lavaFloor(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number): void {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#ffb24a'); g.addColorStop(0.5, '#ff8a2a'); g.addColorStop(1, '#f0602e');
  c.fillStyle = g; c.fillRect(x, y, w, h);
  const r = rng(seed);
  for (let i = 0; i < 8; i++) {
    const cx = x + r() * w, cy = y + r() * h, rr = 6 + r() * (w * 0.12);
    const rg = c.createRadialGradient(cx, cy, 0, cx, cy, rr);
    rg.addColorStop(0, 'rgba(255,220,120,0.75)'); rg.addColorStop(1, 'rgba(255,220,120,0)');
    c.fillStyle = rg; c.beginPath(); c.arc(cx, cy, rr, 0, Math.PI * 2); c.fill();
  }
}

/** A teddy bear's head and ears (the room's stars). */
export function teddy(c: CanvasRenderingContext2D, x: number, y: number, s: number, lit = true): void {
  c.save();
  c.translate(x, y);
  const fur = lit ? '#c8864a' : '#6e5a64', dark = lit ? '#8a5228' : '#4a3a44', light = lit ? '#f2c690' : '#8e7c86';
  c.lineWidth = s * 0.08; c.strokeStyle = INK;
  for (const sx of [-1, 1]) {
    c.fillStyle = fur; c.beginPath(); c.arc(sx * s * 0.62, -s * 0.55, s * 0.3, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = light; c.beginPath(); c.arc(sx * s * 0.62, -s * 0.55, s * 0.15, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = fur; c.beginPath(); c.arc(0, 0, s * 0.82, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = light; c.beginPath(); c.ellipse(0, s * 0.3, s * 0.38, s * 0.3, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = dark;
  c.beginPath(); c.arc(-s * 0.3, -s * 0.12, s * 0.1, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(s * 0.3, -s * 0.12, s * 0.1, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.ellipse(0, s * 0.18, s * 0.14, s * 0.1, 0, 0, Math.PI * 2); c.fill();
  c.lineWidth = s * 0.06; c.strokeStyle = dark;
  c.beginPath(); c.moveTo(0, s * 0.26); c.lineTo(0, s * 0.38); c.moveTo(-s * 0.12, s * 0.44); c.quadraticCurveTo(0, s * 0.5, s * 0.12, s * 0.44); c.stroke();
  if (lit) { c.fillStyle = 'rgba(255,255,255,0.3)'; c.beginPath(); c.ellipse(-s * 0.28, -s * 0.45, s * 0.22, s * 0.12, -0.5, 0, Math.PI * 2); c.fill(); }
  c.restore();
}

/** A cookie with chips. */
export function cookie(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  c.save();
  c.lineWidth = s * 0.12; c.strokeStyle = INK;
  const g = c.createRadialGradient(x - s * 0.3, y - s * 0.3, s * 0.1, x, y, s);
  g.addColorStop(0, '#f6c27a'); g.addColorStop(1, '#c8823a');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, s, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#5a2e18';
  for (const [dx, dy] of [[-0.4, -0.3], [0.35, -0.4], [0.1, 0.1], [-0.3, 0.45], [0.5, 0.35]]) { c.beginPath(); c.arc(x + dx * s, y + dy * s, s * 0.13, 0, Math.PI * 2); c.fill(); }
  c.restore();
}
