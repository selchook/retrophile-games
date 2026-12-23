// Making Waves: the colours and the canvas painters shared by the theme, the HUD and the screens:
// navy boat planks with a rope rail, coral and ocean buttons with a white wave along the foot, cards
// of stitched sailcloth, lifebuoys in the corners, the logo's emblem.
export const INK = '#0a2a4a';
export const NAVY = 0x12406e;
export const NAVY_DARK = 0x0b2b4e;
export const OCEAN = 0x1f86cc;
export const CORAL = 0xff5f42;
export const SUN = 0xffd23a;
export const SAILCLOTH = 0xfff7e4;
export const ROPE = 0xe9c98a;
export const LEAF = 0x2fae6a;

export const css = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/** Lightens (k > 0) or darkens (k < 0) a colour. */
export function shade(c: number, k: number): number {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
}

type C = CanvasRenderingContext2D;

/** Painted boat planks lying across a rectangle. */
export function planks(c: C, x: number, y: number, w: number, h: number, r: number, color: number): void {
  c.save();
  c.beginPath(); c.roundRect(x, y, w, h, r); c.clip();
  const n = Math.max(1, Math.round(h / 58)), ph = h / n;
  for (let i = 0; i < n; i++) {
    const g = c.createLinearGradient(0, y + i * ph, 0, y + (i + 1) * ph), k = (i % 2 ? 0.05 : 0) + 0.02;
    g.addColorStop(0, css(shade(color, 0.14 + k))); g.addColorStop(0.25, css(shade(color, k))); g.addColorStop(1, css(shade(color, -0.12 + k)));
    c.fillStyle = g; c.fillRect(x, y + i * ph, w, ph + 1);
    c.fillStyle = 'rgba(0,10,30,0.35)'; c.fillRect(x, y + (i + 1) * ph - 2, w, 2);
    c.fillStyle = 'rgba(255,255,255,0.1)'; c.fillRect(x, y + i * ph, w, 1.5);
  }
  c.restore();
}

/** A twisted rope along a straight line. */
export function rope(c: C, x0: number, y0: number, x1: number, y1: number, t: number): void {
  const len = Math.hypot(x1 - x0, y1 - y0);
  c.save();
  c.translate(x0, y0); c.rotate(Math.atan2(y1 - y0, x1 - x0));
  c.fillStyle = INK; c.beginPath(); c.roundRect(-1, -t / 2 - 1.5, len + 2, t + 3, t / 2); c.fill();
  c.beginPath(); c.roundRect(0, -t / 2, len, t, t / 2); c.clip();
  c.fillStyle = css(ROPE); c.fillRect(0, -t / 2, len, t);
  c.strokeStyle = 'rgba(120,78,24,0.75)'; c.lineWidth = Math.max(1.4, t * 0.17);
  for (let x = -t; x < len + t; x += t * 0.72) { c.beginPath(); c.moveTo(x, t / 2); c.quadraticCurveTo(x + t * 0.5, t * 0.15, x + t * 0.72, -t / 2); c.stroke(); }
  c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(0, -t / 2, len, t * 0.28);
  c.restore();
}

/** A wave crest line: `n` little curls from x0 to x1, filled down to y1. */
export function waves(c: C, x: number, y: number, w: number, h: number, step: number, fill: string): void {
  c.save();
  c.beginPath(); c.moveTo(x, y + h);
  c.lineTo(x, y + h * 0.4);
  for (let xx = x; xx < x + w; xx += step) c.bezierCurveTo(xx + step * 0.3, y - h * 0.35, xx + step * 0.62, y - h * 0.1, xx + step, y + h * 0.4);
  c.lineTo(x + w + step, y + h); c.closePath();
  c.fillStyle = fill; c.fill();
  c.restore();
}

/** A red and white lifebuoy. */
export function buoyRing(c: C, x: number, y: number, r: number, color = '#ff5140'): void {
  const w = r * 0.42, m = r - w / 2;
  c.save();
  c.lineWidth = w + r * 0.12; c.strokeStyle = INK; c.beginPath(); c.arc(x, y, m, 0, Math.PI * 2); c.stroke();
  c.lineWidth = w; c.strokeStyle = '#ffffff'; c.beginPath(); c.arc(x, y, m, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = color;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; c.beginPath(); c.arc(x, y, m, a - 0.42, a + 0.42); c.stroke(); }
  c.lineWidth = w * 0.22; c.strokeStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.arc(x, y, m + w * 0.2, Math.PI * 1.05, Math.PI * 1.7); c.stroke();
  c.restore();
}

/** A sheet of sailcloth: stitched hem, seams, brass eyelets, laced to a rope along the top. */
export function sailcloth(c: C, x: number, y: number, w: number, h: number, slim = false): void {
  c.save();
  const top = y + (slim ? 8 : 14), r = 18, hh = h - (slim ? 14 : 22);
  c.shadowColor = 'rgba(4,20,44,0.5)'; c.shadowBlur = 16; c.shadowOffsetY = 6;
  c.fillStyle = css(NAVY_DARK); c.beginPath(); c.roundRect(x, top, w, hh + 6, r); c.fill();
  c.shadowColor = 'transparent';
  c.fillStyle = css(CORAL); c.beginPath(); c.roundRect(x + 3, top, w - 6, hh + 1, r - 2); c.fill();
  const ix = x + 10, iy = top + 6, iw = w - 20, ih = hh - 14;
  const g = c.createLinearGradient(0, iy, 0, iy + ih);
  g.addColorStop(0, '#fffdf5'); g.addColorStop(0.7, css(SAILCLOTH)); g.addColorStop(1, '#f6e6c4');
  c.fillStyle = g; c.beginPath(); c.roundRect(ix, iy, iw, ih, r - 6); c.fill();
  c.save();
  c.beginPath(); c.roundRect(ix, iy, iw, ih, r - 6); c.clip();
  // the cloth's panels, sewn on a slant
  c.strokeStyle = 'rgba(90,120,150,0.13)'; c.lineWidth = 2;
  for (let xx = ix - ih; xx < ix + iw; xx += 118) { c.beginPath(); c.moveTo(xx, iy + ih); c.lineTo(xx + ih * 0.35, iy); c.stroke(); }
  c.fillStyle = 'rgba(31,134,204,0.1)';
  waves(c, ix - 20, iy + ih - Math.min(60, ih * 0.16), iw + 40, Math.min(60, ih * 0.16), 64, 'rgba(31,134,204,0.13)');
  waves(c, ix, iy + ih - Math.min(34, ih * 0.09), iw + 40, Math.min(34, ih * 0.09), 46, 'rgba(31,134,204,0.16)');
  c.restore();
  c.setLineDash([9, 7]); c.lineWidth = 2.2; c.strokeStyle = 'rgba(210,90,60,0.65)'; c.beginPath(); c.roundRect(ix + 7, iy + 7, iw - 14, ih - 14, r - 11); c.stroke(); c.setLineDash([]);
  // the rope and its lacing
  const ry = slim ? top + 1 : top + 1, n = Math.max(3, Math.round(w / 90));
  rope(c, x + 12, ry, x + w - 12, ry, slim ? 8 : 11);
  for (let i = 0; i <= n; i++) {
    const ex = ix + 22 + ((iw - 44) * i) / n, ey = iy + (slim ? 12 : 15);
    c.strokeStyle = 'rgba(120,78,24,0.9)'; c.lineWidth = 3; c.beginPath(); c.moveTo(ex - 5, ry - 5); c.lineTo(ex, ey); c.lineTo(ex + 5, ry - 5); c.stroke();
    c.fillStyle = '#d9a63a'; c.beginPath(); c.arc(ex, ey, 5.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = INK; c.beginPath(); c.arc(ex, ey, 2.4, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

/** A speedboat seen from its side, jumping: used by the emblem and the race icon. */
export function sideBoat(c: C, x: number, y: number, s: number, color: number, rot = 0): void {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
  c.lineJoin = 'round'; c.lineWidth = 0.05; c.strokeStyle = INK;
  const hull = new Path2D('M-0.95 -0.05 L0.55 -0.12 Q1 -0.14 1.12 -0.26 Q0.92 0.28 0.35 0.34 L-0.8 0.34 Q-0.95 0.3 -0.95 -0.05 Z');
  c.fillStyle = css(color); c.fill(hull);
  c.save(); c.clip(hull); c.fillStyle = '#ffffff'; c.fillRect(-1, 0.06, 2.3, 0.08); c.fillStyle = css(shade(color, -0.35)); c.fillRect(-1, 0.2, 2.3, 0.3); c.restore();
  c.stroke(hull);
  c.fillStyle = '#bfefff'; c.beginPath(); c.moveTo(0.02, -0.1); c.lineTo(0.2, -0.42); c.lineTo(0.3, -0.42); c.lineTo(0.44, -0.12); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#ffd9b0'; c.beginPath(); c.arc(-0.22, -0.46, 0.17, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = css(SUN); c.beginPath(); c.arc(-0.22, -0.5, 0.18, Math.PI, 0); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = css(shade(color, 0.3)); c.beginPath(); c.roundRect(-0.42, -0.3, 0.4, 0.22, 0.06); c.fill(); c.stroke();
  c.restore();
}

/** The logo's emblem: a lifebuoy with the sun in it, a speedboat leaping out over the waves. */
export function waveEmblem(c: C, s: number): void {
  c.save();
  const g = c.createRadialGradient(s / 2, s * 0.46, s * 0.05, s / 2, s * 0.46, s * 0.5);
  g.addColorStop(0, 'rgba(255,244,190,0.95)'); g.addColorStop(0.6, 'rgba(120,214,255,0.45)'); g.addColorStop(1, 'rgba(120,214,255,0)');
  c.fillStyle = g; c.beginPath(); c.arc(s / 2, s * 0.46, s * 0.5, 0, Math.PI * 2); c.fill();
  const x = s * 0.5, y = s * 0.44, r = s * 0.38;
  const sky = c.createLinearGradient(0, y - r, 0, y + r);
  sky.addColorStop(0, '#3fb4ff'); sky.addColorStop(1, '#ffe9a8');
  c.fillStyle = sky; c.beginPath(); c.arc(x, y, r * 0.75, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffd23a'; c.beginPath(); c.arc(x + r * 0.22, y - r * 0.12, r * 0.24, 0, Math.PI * 2); c.fill();
  buoyRing(c, x, y, r);
  waves(c, s * 0.06, s * 0.6, s * 0.86, s * 0.2, s * 0.2, INK);
  waves(c, s * 0.08, s * 0.615, s * 0.82, s * 0.19, s * 0.2, '#1f86cc');
  sideBoat(c, s * 0.47, s * 0.5, s * 0.33, CORAL, -0.24);
  waves(c, s * 0.02, s * 0.69, s * 0.92, s * 0.18, s * 0.17, INK);
  waves(c, s * 0.04, s * 0.705, s * 0.88, s * 0.17, s * 0.17, '#5fd0ff');
  c.fillStyle = '#ffffff';
  for (const [dx, dy, q] of [[0.14, 0.52, 0.02], [0.1, 0.45, 0.014], [0.2, 0.44, 0.016], [0.86, 0.62, 0.016], [0.9, 0.55, 0.012]]) { c.beginPath(); c.arc(s * dx, s * dy, s * q, 0, Math.PI * 2); c.fill(); }
  c.restore();
}

/** A frame corner: a lifebuoy on a knot. */
export function buoyCorner(c: C, s: number): void { buoyRing(c, s / 2, s / 2, s * 0.44); }
