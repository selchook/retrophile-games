// Purple Sector: the colours and the canvas painters shared by the theme, the HUD and the screens.
// The look is a timing wall: dark carbon panels with cut corners and a strip of the three sector
// colours along the top, leaning buttons, purple and white kerbs round the screen, a stopwatch ring
// of three sectors in the logo.
import { TYRE, type TyreId } from './defs';
import type { CircuitDef } from './circuits';

export const INK = '#0b0912';
export const CARBON = 0x17131f;
export const CARBON_UP = 0x272036;
export const PURPLE = 0x8a3ff0;
export const LILAC = 0xc79bff;
export const GREEN = 0x2fd36b;
export const YELLOW = 0xffd23d;
export const RED = 0xff4a5e;
export const SLATE = 0x3b3350;
export const TONE = { purple: '#c07bff', green: '#4be685', yellow: '#ffd95a' } as const;

export const css = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
/** Lightens (k > 0) or darkens (k < 0) a colour. */
export function shade(c: number, k: number): number {
  const f = (v: number): number => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
}
type C = CanvasRenderingContext2D;

/** A rectangle with its top-left and bottom-right corners cut. */
export function cutRect(x: number, y: number, w: number, h: number, q: number): Path2D {
  const p = new Path2D(); q = Math.min(q, h / 2, w / 2);
  p.moveTo(x + q, y); p.lineTo(x + w - 3, y); p.quadraticCurveTo(x + w, y, x + w, y + 3); p.lineTo(x + w, y + h - q); p.lineTo(x + w - q, y + h); p.lineTo(x + 3, y + h); p.quadraticCurveTo(x, y + h, x, y + h - 3); p.lineTo(x, y + q); p.closePath();
  return p;
}
/** A leaning button face. */
export function lean(x: number, y: number, w: number, h: number, s: number, r = 5): Path2D {
  const p = new Path2D(), pts: [number, number][] = [[x + s, y], [x + w, y], [x + w - s, y + h], [x, y + h]];
  for (let i = 0; i < 4; i++) { const a = pts[(i + 3) % 4], b = pts[i], c = pts[(i + 1) % 4], la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]); const x0 = b[0] + ((a[0] - b[0]) / la) * r, y0 = b[1] + ((a[1] - b[1]) / la) * r; if (i) p.lineTo(x0, y0); else p.moveTo(x0, y0); p.quadraticCurveTo(b[0], b[1], b[0] + ((c[0] - b[0]) / lc) * r, b[1] + ((c[1] - b[1]) / lc) * r); }
  p.closePath(); return p;
}
/** The weave of carbon fibre over the current clip. */
export function weave(c: C, x: number, y: number, w: number, h: number, a = 0.05): void {
  c.save(); c.fillStyle = `rgba(255,255,255,${a})`;
  for (let j = 0; j * 4 < h; j++) for (let i = 0; i * 8 < w + 8; i++) c.fillRect(x + i * 8 + (j % 2 ? 4 : 0), y + j * 4, 4, 2);
  c.restore();
}
/** Purple, green and yellow: a lap's three sectors. */
export function sectorStrip(c: C, x: number, y: number, w: number, h: number): void {
  const n = [PURPLE, GREEN, YELLOW], gap = 4, u = (w - gap * 2) / 3;
  n.forEach((q, i) => { c.fillStyle = css(q); c.fill(lean(x + i * (u + gap), y, u, h, Math.min(h, 4), 1)); });
}
/** A timing-wall panel. */
export function panel(c: C, x: number, y: number, w: number, h: number, o: { cut?: number; strip?: boolean; alpha?: number; base?: number; edge?: string } = {}): void {
  const q = o.cut ?? 22, p = cutRect(x, y, w, h, q), base = o.base ?? CARBON, a = o.alpha ?? 0.96;
  c.save(); c.shadowColor = 'rgba(3,0,12,0.6)'; c.shadowBlur = 12; c.shadowOffsetY = 5; c.fillStyle = css(shade(base, -0.4), a); c.fill(p); c.restore();
  c.save(); c.clip(p);
  const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, css(shade(base, 0.09), a)); g.addColorStop(0.35, css(base, a)); g.addColorStop(1, css(shade(base, -0.35), a)); c.fillStyle = g; c.fillRect(x, y, w, h);
  weave(c, x, y, w, h, 0.02);
  if (o.strip) sectorStrip(c, x + q + 10, y + 9, w - q * 2 - 20, 5);
  c.restore();
  c.lineWidth = 2; c.strokeStyle = o.edge ?? 'rgba(199,155,255,0.38)'; c.stroke(cutRect(x + 1, y + 1, w - 2, h - 2, q));
}

/** One plate of the HUD: the chips, the tower, the timing box, the map and the dash. */
export function plate(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cut = 10): void {
  const p = cutRect(x, y, w, h, Math.min(cut, h * 0.3));
  c.save(); c.shadowColor = 'rgba(3,0,12,0.5)'; c.shadowBlur = 7; c.shadowOffsetY = 3; c.fillStyle = 'rgba(12,9,20,0.86)'; c.fill(p); c.restore();
  c.save(); c.clip(p); const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(64,52,92,0.55)'); g.addColorStop(0.45, 'rgba(28,22,42,0.35)'); g.addColorStop(1, 'rgba(8,5,16,0.45)'); c.fillStyle = g; c.fillRect(x, y, w, h);
  c.fillStyle = css(PURPLE); c.fillRect(x, y, w, 3); c.restore();
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(199,155,255,0.42)'; c.stroke(cutRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5, Math.min(cut, h * 0.3)));
}
/** A tyre from the side with its compound's band and letter, `s` px wide, centred. */
export function tyre(c: C, x: number, y: number, s: number, id: TyreId): void {
  const r = s / 2, d = TYRE[id];
  c.save(); c.translate(x, y);
  c.fillStyle = '#0a0a0e'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  const g = c.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r); g.addColorStop(0, '#3b3b45'); g.addColorStop(1, '#17171d'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * 0.95, 0, 7); c.fill();
  c.lineWidth = r * 0.15; c.strokeStyle = d.color; for (const q of [0.35, 0.35 + Math.PI]) { c.beginPath(); c.arc(0, 0, r * 0.77, q, q + Math.PI - 0.7); c.stroke(); }
  c.fillStyle = '#0c0c11'; c.beginPath(); c.arc(0, 0, r * 0.58, 0, 7); c.fill();
  c.fillStyle = d.color; c.font = `800 ${Math.round(r * 0.92)}px "Exo 2", "Nunito", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(d.letter, -r * 0.03, r * 0.06);
  c.restore();
}

/** The outline of a circuit fitted into a box (its own corners and radii). */
export function mapPath(d: CircuitDef, x: number, y: number, w: number, h: number): { path: Path2D; start: [number, number, number, number]; k: number } {
  const xs = d.p.map((q) => q[0] * 10), zs = d.p.map((q) => q[1] * 10), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), k = Math.min(w / (x1 - x0), h / (z1 - z0));
  const X = (v: number): number => x + w / 2 + (v - (x0 + x1) / 2) * k, Z = (v: number): number => y + h / 2 + (v - (z0 + z1) / 2) * k, n = d.p.length, p = new Path2D();
  p.moveTo(X((xs[0] + xs[1]) / 2), Z((zs[0] + zs[1]) / 2));
  for (let i = 1; i <= n; i++) { const a = i % n, b = (i + 1) % n; p.arcTo(X(xs[a]), Z(zs[a]), X(xs[b]), Z(zs[b]), d.p[a][2] * k); }
  p.closePath();
  const l = Math.hypot(xs[1] - xs[0], zs[1] - zs[0]), ux = (xs[1] - xs[0]) / l, uz = (zs[1] - zs[0]) / l;
  return { path: p, start: [X(xs[0] + ux * d.start), Z(zs[0] + uz * d.start), ux, uz], k };
}
/** The circuit drawn as a glowing road with its start line and the way round. */
export function drawMap(c: C, d: CircuitDef, x: number, y: number, w: number, h: number, t: number, color = '#ffffff'): void {
  const pad = t * 1.6, m = mapPath(d, x + pad, y + pad, w - pad * 2, h - pad * 2), [sx, sy, ux, uz] = m.start;
  c.save(); c.lineJoin = 'round'; c.lineWidth = t * 2.3; c.strokeStyle = 'rgba(0,0,0,0.55)'; c.stroke(m.path); c.lineWidth = t; c.strokeStyle = color; c.stroke(m.path);
  c.lineWidth = t * 0.8; c.strokeStyle = css(PURPLE); c.beginPath(); c.moveTo(sx - uz * t * 1.9, sy + ux * t * 1.9); c.lineTo(sx + uz * t * 1.9, sy - ux * t * 1.9); c.stroke();
  // an arrowhead on the straight shows the way round
  const ax = sx + ux * t * 4, ay = sy + uz * t * 4, q = t * 1.15; c.fillStyle = css(PURPLE); c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = t * 0.4; c.beginPath(); c.moveTo(ax + ux * q * 1.3, ay + uz * q * 1.3); c.lineTo(ax - ux * q - uz * q * 1.2, ay - uz * q + ux * q * 1.2); c.lineTo(ax - ux * q + uz * q * 1.2, ay - uz * q - ux * q * 1.2); c.closePath(); c.stroke(); c.fill();
  c.restore();
}

/** An open-wheel car seen from the front, `s` px wide, its wheels on y. */
export function carFront(c: C, x: number, y: number, s: number, main = '#8a3ff0', second = '#ffffff'): void {
  const u = s / 100; c.save(); c.translate(x, y); c.scale(u, u); c.lineJoin = 'round';
  const wheel = (cx: number): void => { c.fillStyle = '#0a0a10'; c.beginPath(); c.roundRect(cx - 9.5, -34, 19, 35, 6); c.fill(); c.fillStyle = '#2b2b36'; c.beginPath(); c.roundRect(cx - 6.5, -32, 5, 31, 2.5); c.fill(); c.fillStyle = '#ffd23d'; c.fillRect(cx - 9.5, -20, 2.4, 9); c.fillRect(cx + 7.1, -20, 2.4, 9); };
  // rear wing behind
  c.fillStyle = '#1a1626'; c.fillRect(-27, -58, 54, 4); c.fillStyle = main; c.fillRect(-28, -65, 56, 8); c.fillStyle = '#1a1626'; c.fillRect(-30, -66, 4, 24); c.fillRect(26, -66, 4, 24);
  // side pods and floor
  c.fillStyle = second; c.beginPath(); c.moveTo(-31, -12); c.lineTo(-27, -34); c.lineTo(-12, -40); c.lineTo(12, -40); c.lineTo(27, -34); c.lineTo(31, -12); c.closePath(); c.fill(); c.fillStyle = '#100d18'; c.beginPath(); c.roundRect(-27, -31, 15, 13, 4); c.roundRect(12, -31, 15, 13, 4); c.fill();
  // arms
  c.lineWidth = 2; c.strokeStyle = '#23202f'; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(q * 7, -22); c.lineTo(q * 37, -19); c.moveTo(q * 7, -14); c.lineTo(q * 37, -13); c.stroke(); }
  wheel(-42); wheel(42);
  // air box, halo and helmet
  c.fillStyle = main; c.beginPath(); c.moveTo(-9, -44); c.quadraticCurveTo(0, -72, 9, -44); c.closePath(); c.fill(); c.fillStyle = '#0d0a14'; c.beginPath(); c.ellipse(0, -57, 3.6, 4.4, 0, 0, 7); c.fill();
  c.fillStyle = '#ffd23d'; c.beginPath(); c.arc(0, -41, 8, Math.PI, 0); c.lineTo(8, -35); c.lineTo(-8, -35); c.closePath(); c.fill(); c.fillStyle = '#17131f'; c.fillRect(-7, -42, 14, 4.6);
  c.lineWidth = 3; c.strokeStyle = '#17131f'; c.beginPath(); c.arc(0, -36, 12.5, Math.PI, 0); c.stroke(); c.beginPath(); c.moveTo(0, -48); c.lineTo(0, -34); c.stroke();
  // nose
  c.fillStyle = main; c.beginPath(); c.moveTo(-12, -34); c.lineTo(12, -34); c.lineTo(7.5, -9); c.quadraticCurveTo(0, -4, -7.5, -9); c.closePath(); c.fill(); c.fillStyle = second; c.beginPath(); c.moveTo(-3.4, -34); c.lineTo(3.4, -34); c.lineTo(1.8, -8); c.lineTo(-1.8, -8); c.closePath(); c.fill();
  // front wing
  c.fillStyle = '#17131f'; c.beginPath(); c.moveTo(-49, -7); c.lineTo(49, -7); c.lineTo(46, -1); c.lineTo(-46, -1); c.closePath(); c.fill(); c.fillStyle = main; c.beginPath(); c.moveTo(-49, -11); c.lineTo(-10, -8); c.lineTo(10, -8); c.lineTo(49, -11); c.lineTo(49, -7); c.lineTo(-49, -7); c.closePath(); c.fill(); c.fillStyle = second; c.fillRect(-50.5, -15, 3, 14); c.fillRect(47.5, -15, 3, 14);
  c.restore();
}

/** The logo's emblem: a stopwatch ring in the three sector colours, the purple one the longest, a car coming out of it. */
export function emblem(c: C, size: number): void {
  const x = size / 2, y = size * 0.5, r = size * 0.36; c.save(); c.lineCap = 'butt';
  c.shadowColor = 'rgba(5,0,20,0.6)'; c.shadowBlur = size * 0.05; c.shadowOffsetY = size * 0.02;
  c.fillStyle = INK; c.beginPath(); c.arc(x, y, r * 1.2, 0, 7); c.fill(); c.shadowColor = 'transparent';
  // crown and pusher of the watch
  c.fillStyle = INK; c.beginPath(); c.roundRect(x - size * 0.055, y - r * 1.42, size * 0.11, size * 0.09, 6); c.fill(); c.fillStyle = '#e9e2ff'; c.beginPath(); c.roundRect(x - size * 0.04, y - r * 1.39, size * 0.08, size * 0.05, 5); c.fill();
  c.save(); c.translate(x, y); c.rotate(0.75); c.fillStyle = INK; c.beginPath(); c.roundRect(-size * 0.035, -r * 1.36, size * 0.07, size * 0.08, 5); c.fill(); c.fillStyle = '#ffd23d'; c.beginPath(); c.roundRect(-size * 0.022, -r * 1.33, size * 0.044, size * 0.05, 4); c.fill(); c.restore();
  const g = c.createRadialGradient(x, y - r * 0.4, r * 0.1, x, y, r); g.addColorStop(0, '#4b2f86'); g.addColorStop(1, '#17102b'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 0.98, 0, 7); c.fill();
  const arc = (a: number, b: number, col: string, w: number): void => { c.lineWidth = r * w; c.strokeStyle = col; c.beginPath(); c.arc(x, y, r * 1.02, a, b); c.stroke(); };
  const T = Math.PI * 2, a0 = -Math.PI / 2;
  arc(a0 + 0.05, a0 + T * 0.44, '#a45cff', 0.24); arc(a0 + T * 0.44 + 0.07, a0 + T * 0.72, '#2fd36b', 0.17); arc(a0 + T * 0.72 + 0.07, a0 + T - 0.05, '#ffd23d', 0.17);
  c.lineWidth = r * 0.05; c.strokeStyle = 'rgba(255,255,255,0.65)'; c.beginPath(); c.arc(x, y, r * 1.09, a0 + 0.1, a0 + T * 0.42); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = r * 0.03; for (let i = 0; i < 24; i++) { const q = (i / 24) * T; c.beginPath(); c.moveTo(x + Math.cos(q) * r * 0.86, y + Math.sin(q) * r * 0.86); c.lineTo(x + Math.cos(q) * r * (i % 2 ? 0.8 : 0.76), y + Math.sin(q) * r * (i % 2 ? 0.8 : 0.76)); c.stroke(); }
  c.restore(); carFront(c, x, y + r * 0.62, size * 0.62);
}

/** A purple and white kerb along the screen's edge. */
export function kerb(c: C, len: number, thick: number): void {
  c.save(); c.fillStyle = INK; c.fillRect(0, 0, len, thick); const u = thick * 3.2;
  for (let x = -u, i = 0; x < len + u; x += u, i++) { c.fillStyle = i % 2 ? '#f3eefc' : css(PURPLE); c.fill(lean(x, 1.5, u + thick * 0.7, thick - 3, thick * 0.7, 0.5)); }
  c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(0, 1.5, len, thick * 0.22); c.fillStyle = 'rgba(10,0,30,0.28)'; c.fillRect(0, thick * 0.7, len, thick * 0.3); c.restore();
}
/** The corner: a carbon plate with the start of a sector ring. */
export function kerbCorner(c: C, s: number): void {
  c.save(); const p = new Path2D(); p.moveTo(0, 0); p.lineTo(s, 0); p.lineTo(s * 0.72, s * 0.3); p.lineTo(s * 0.3, s * 0.72); p.lineTo(0, s); p.closePath();
  c.fillStyle = css(CARBON); c.fill(p); c.clip(p); weave(c, 0, 0, s, s, 0.06); c.lineWidth = s * 0.1; c.strokeStyle = css(PURPLE); c.beginPath(); c.arc(0, 0, s * 0.56, 0, 0.9); c.stroke(); c.strokeStyle = css(GREEN); c.beginPath(); c.arc(0, 0, s * 0.56, 0.98, 1.6); c.stroke(); c.strokeStyle = css(YELLOW); c.lineWidth = s * 0.07; c.beginPath(); c.arc(0, 0, s * 0.36, 0, 1.6); c.stroke(); c.restore();
  c.lineWidth = 2.5; c.strokeStyle = 'rgba(199,155,255,0.75)'; c.beginPath(); c.moveTo(s, 0); c.lineTo(s * 0.72, s * 0.3); c.lineTo(s * 0.3, s * 0.72); c.lineTo(0, s); c.stroke();
}
