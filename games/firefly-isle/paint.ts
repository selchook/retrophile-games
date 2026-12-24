// Firefly Isle: the colours and the canvas painters shared by the theme, the HUD, the map and the
// screens: night-blue paper sprinkled with fireflies in a twig frame, buttons shaped like leaves,
// parchment pages with pressed leaves, and the logo's emblem, a jar of fireflies.
export const INK = '#0d2138';
export const NIGHT = 0x1f4166;
export const NIGHT_DARK = 0x102645;
export const AMBER = 0xf5a524;
export const LEAF = 0x3a9d5c;
export const TEAL = 0x2a86a8;
export const BERRY = 0xd9506a;
export const GLOW = 0xffe27a;
export const PAPER = 0xfdf0d2;
export const TWIG = 0x8a5f3c;

export const css = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/** Lightens (k > 0) or darkens (k < 0) a colour. */
export function shade(c: number, k: number): number {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
}

export type C2 = CanvasRenderingContext2D;
const rnd = (seed: number): (() => number) => { let s = seed | 0; return () => { s = (Math.imul(s, 1103515245) + 12345) | 0; return ((s >>> 8) & 0xffff) / 65536; }; };

/** A firefly's light: a soft halo with a bright heart. */
export function glowDot(c: C2, x: number, y: number, r: number, a = 1): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255,252,220,${a})`); g.addColorStop(0.18, `rgba(255,232,130,${0.95 * a})`); g.addColorStop(0.5, `rgba(255,205,80,${0.32 * a})`); g.addColorStop(1, 'rgba(255,190,60,0)');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill();
}

/** A leaf from its stem at (x, y), `len` long, growing towards `rot`. */
export function leaf(c: C2, x: number, y: number, len: number, rot: number, color: number, outline = true): void {
  const w = len * 0.36;
  c.save(); c.translate(x, y); c.rotate(rot);
  const p = new Path2D(); p.moveTo(0, 0); p.bezierCurveTo(len * 0.18, -w, len * 0.7, -w * 0.95, len, 0); p.bezierCurveTo(len * 0.7, w * 0.95, len * 0.18, w, 0, 0);
  const g = c.createLinearGradient(0, -w, 0, w); g.addColorStop(0, css(shade(color, 0.3))); g.addColorStop(0.5, css(color)); g.addColorStop(0.51, css(shade(color, -0.12))); g.addColorStop(1, css(shade(color, -0.3)));
  c.fillStyle = g; c.fill(p);
  if (outline) { c.lineWidth = Math.max(1.4, len * 0.055); c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(p); }
  c.strokeStyle = 'rgba(255,255,220,0.5)'; c.lineWidth = Math.max(1, len * 0.03); c.beginPath(); c.moveTo(len * 0.08, 0); c.lineTo(len * 0.88, 0);
  for (const k of [0.3, 0.5, 0.68]) { c.moveTo(len * k, 0); c.lineTo(len * (k + 0.13), -w * 0.42); c.moveTo(len * k, 0); c.lineTo(len * (k + 0.13), w * 0.42); }
  c.stroke(); c.restore();
}

/** A twig along a straight line, a little crooked, with bark. */
export function twig(c: C2, x0: number, y0: number, x1: number, y1: number, t: number, seed = 3): void {
  const len = Math.hypot(x1 - x0, y1 - y0), r = rnd(seed), n = Math.max(2, Math.round(len / 70)), pts: [number, number][] = [];
  for (let q = 0; q <= n; q++) pts.push([(q / n) * len, q % n === 0 ? 0 : (r() - 0.5) * t * 0.9]);
  c.save(); c.translate(x0, y0); c.rotate(Math.atan2(y1 - y0, x1 - x0)); c.lineCap = 'round'; c.lineJoin = 'round';
  const path = (dy: number): void => { c.beginPath(); pts.forEach(([x, y], q) => { if (q) c.lineTo(x, y + dy); else c.moveTo(x, y + dy); }); };
  path(0); c.lineWidth = t + 3.5; c.strokeStyle = INK; c.stroke();
  path(0); c.lineWidth = t; c.strokeStyle = css(TWIG); c.stroke();
  path(-t * 0.2); c.lineWidth = t * 0.34; c.strokeStyle = css(shade(TWIG, 0.32)); c.stroke();
  path(t * 0.3); c.lineWidth = t * 0.24; c.strokeStyle = css(shade(TWIG, -0.35), 0.8); c.stroke();
  c.fillStyle = css(shade(TWIG, -0.4), 0.7);
  for (let q = 0; q < len / 46; q++) { c.beginPath(); c.ellipse(r() * len, (r() - 0.5) * t * 0.4, t * 0.26, t * 0.12, 0, 0, 6.3); c.fill(); }
  c.restore();
}

/** Night-blue paper with a few fireflies and grass along the foot. */
export function nightPaper(c: C2, x: number, y: number, w: number, h: number, r: number, seed = 5, grass = true): void {
  const q = rnd(seed);
  c.save(); c.beginPath(); c.roundRect(x, y, w, h, r); c.clip();
  const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, css(shade(NIGHT, 0.04))); g.addColorStop(0.6, css(NIGHT)); g.addColorStop(1, css(NIGHT_DARK));
  c.fillStyle = g; c.fillRect(x, y, w, h);
  for (let n = 0; n < (w * h) / 5200; n++) { c.fillStyle = `rgba(210,232,255,${0.06 + q() * 0.16})`; c.beginPath(); c.arc(x + q() * w, y + q() * h * 0.8, 0.8 + q() * 1.1, 0, 6.3); c.fill(); }
  if (grass && h > 160) {
    for (const [k, a] of [[0.1, 0.4], [0.065, 0.75]] as const) {
      c.fillStyle = css(shade(LEAF, -0.62), a);
      for (let p = -10; p < w + 20; p += 13) { const t = h * k * (0.6 + q()), l = (q() - 0.5) * 18; c.beginPath(); c.moveTo(x + p - 7, y + h + 2); c.quadraticCurveTo(x + p + l * 0.4, y + h - t * 0.6, x + p + l, y + h - t); c.quadraticCurveTo(x + p + 5 + l * 0.3, y + h - t * 0.5, x + p + 8, y + h + 2); c.fill(); }
    }
    for (let n = 0; n < Math.min(16, w / 60); n++) glowDot(c, x + 20 + q() * (w - 40), y + h * (0.72 + q() * 0.24), 8 + q() * 9, 0.75);
  }
  c.restore();
}

/** A parchment page: warm paper, a worn edge, a pressed leaf in two corners. */
export function parchment(c: C2, x: number, y: number, w: number, h: number, leaves = true, seed = 9): void {
  const q = rnd(seed), edge = new Path2D();
  const step = 26, jag = (): number => q() * 3.4;
  edge.moveTo(x + 8, y + jag());
  for (let p = step; p < w - 8; p += step) edge.lineTo(x + p, y + jag());
  edge.lineTo(x + w - jag(), y + 8);
  for (let p = step; p < h - 8; p += step) edge.lineTo(x + w - jag(), y + p);
  edge.lineTo(x + w - 8, y + h - jag());
  for (let p = step; p < w - 8; p += step) edge.lineTo(x + w - p, y + h - jag());
  edge.lineTo(x + jag(), y + h - 8);
  for (let p = step; p < h - 8; p += step) edge.lineTo(x + jag(), y + h - p);
  edge.closePath();
  c.save(); c.shadowColor = 'rgba(4,14,32,0.6)'; c.shadowBlur = 16; c.shadowOffsetY = 7; c.fillStyle = css(PAPER); c.fill(edge); c.restore();
  c.save(); c.clip(edge);
  const g = c.createRadialGradient(x + w / 2, y + h * 0.45, Math.min(w, h) * 0.2, x + w / 2, y + h / 2, Math.hypot(w, h) * 0.56);
  g.addColorStop(0, '#fff8e4'); g.addColorStop(0.7, css(PAPER)); g.addColorStop(1, '#e8cd97');
  c.fillStyle = g; c.fillRect(x, y, w, h);
  for (let n = 0; n < (w * h) / 5000; n++) { c.fillStyle = `rgba(160,110,50,${0.04 + q() * 0.07})`; c.beginPath(); c.ellipse(x + q() * w, y + q() * h, 1 + q() * 3, 0.8 + q() * 1.4, q() * 3, 0, 6.3); c.fill(); }
  if (leaves) {
    const s = Math.min(64, h * 0.26);
    c.globalAlpha = 0.85;
    leaf(c, x + 8, y + h - 6, s, -0.95, 0x9cc070, false); leaf(c, x + 8, y + h - 6, s * 0.8, -0.35, 0xb9cf7c, false);
    leaf(c, x + w - 8, y + 8, s * 0.9, 2.2, 0xe0a95a, false); leaf(c, x + w - 8, y + 8, s * 0.7, 2.8, 0xd0c070, false);
    c.globalAlpha = 1;
  }
  c.restore();
  c.lineWidth = 2.6; c.strokeStyle = 'rgba(92,58,24,0.9)'; c.lineJoin = 'round'; c.stroke(edge);
}

/** A leaf-shaped panel: two opposite corners drawn out, two round. */
export function leafRect(w: number, h: number, y = 0, inset = 0): Path2D {
  const p = new Path2D(), a = Math.min(h * 0.62, 34), b = Math.min(h * 0.16, 9);
  p.roundRect(inset, y + inset, w - inset * 2, h - inset * 2, [Math.max(2, a - inset), Math.max(2, b - inset), Math.max(2, a - inset), Math.max(2, b - inset)]);
  return p;
}

/** The logo's emblem: a jar full of fireflies on a mossy stone, leaves behind it, a halo round it. */
export function jarEmblem(c: C2, s: number): void {
  const u = s / 100;
  c.save(); c.scale(u, u);
  const halo = c.createRadialGradient(50, 50, 6, 50, 50, 50); halo.addColorStop(0, 'rgba(255,236,150,0.95)'); halo.addColorStop(0.45, 'rgba(255,206,90,0.5)'); halo.addColorStop(1, 'rgba(255,190,60,0)');
  c.fillStyle = halo; c.fillRect(0, 0, 100, 100);
  for (const [a, l, col] of [[-2.55, 38, 0x3a9d5c], [-0.6, 38, 0x3a9d5c], [-2.95, 34, 0x5cba62], [-0.2, 34, 0x5cba62], [2.75, 30, 0x2f8a55], [0.4, 30, 0x2f8a55]] as const) leaf(c, 50 + Math.cos(a) * 14, 66 + Math.sin(a) * 8, l, a, col);
  // the wire handle
  c.lineWidth = 3.4; c.strokeStyle = INK; c.beginPath(); c.arc(50, 27, 17, Math.PI * 1.03, Math.PI * 1.97); c.stroke(); c.lineWidth = 1.5; c.strokeStyle = '#d6b36a'; c.stroke();
  // the glass
  const jar = new Path2D(); jar.moveTo(35, 30); jar.bezierCurveTo(27, 34, 25, 40, 25, 48); jar.lineTo(25, 77); jar.bezierCurveTo(25, 86, 31, 88, 38, 88); jar.lineTo(62, 88); jar.bezierCurveTo(69, 88, 75, 86, 75, 77); jar.lineTo(75, 48); jar.bezierCurveTo(75, 40, 73, 34, 65, 30); jar.closePath();
  const gl = c.createLinearGradient(0, 30, 0, 88); gl.addColorStop(0, '#2c5f86'); gl.addColorStop(1, '#17395c');
  c.fillStyle = gl; c.fill(jar);
  c.save(); c.clip(jar);
  const warm = c.createRadialGradient(50, 62, 3, 50, 62, 34); warm.addColorStop(0, 'rgba(255,238,150,0.95)'); warm.addColorStop(1, 'rgba(255,190,60,0)'); c.fillStyle = warm; c.fillRect(20, 26, 60, 64);
  c.fillStyle = css(shade(LEAF, -0.25)); for (let q = 0; q < 12; q++) { c.beginPath(); c.moveTo(24 + q * 4.6, 90); c.lineTo(27 + q * 4.6 + (q % 3) - 1, 76 - (q * 7) % 6); c.lineTo(30 + q * 4.6, 90); c.fill(); }
  c.restore();
  for (const [x, y, r] of [[42, 50, 11], [59, 58, 13], [44, 69, 12], [60, 76, 8], [52, 41, 8]] as const) glowDot(c, x, y, r);
  for (const [x, y] of [[42, 50], [59, 58], [44, 69]] as const) { c.fillStyle = '#4a3420'; c.beginPath(); c.ellipse(x, y - 2.3, 1.7, 2.5, 0, 0, 6.3); c.fill(); c.fillStyle = 'rgba(255,255,255,0.85)'; for (const d of [-1, 1]) { c.beginPath(); c.ellipse(x + d * 3, y - 4.3, 3, 1.4, d * -0.6, 0, 6.3); c.fill(); } }
  c.lineWidth = 3; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(jar);
  c.lineWidth = 2.6; c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineCap = 'round'; c.beginPath(); c.moveTo(30.5, 47); c.lineTo(30.5, 70); c.moveTo(30.5, 75); c.lineTo(30.5, 77); c.stroke();
  // the cork and its string
  c.fillStyle = '#c98f55'; c.strokeStyle = INK; c.lineWidth = 2.8; c.beginPath(); c.roundRect(34, 19, 32, 12, 3.5); c.fill(); c.stroke();
  c.fillStyle = '#e4b47a'; c.fillRect(36, 20.8, 28, 3.4); c.fillStyle = '#8a5a30'; for (const [x, y] of [[41, 27], [50, 26], [58, 28]]) { c.beginPath(); c.arc(x, y, 1, 0, 6.3); c.fill(); }
  c.lineWidth = 2.6; c.strokeStyle = INK; c.beginPath(); c.moveTo(33, 33); c.lineTo(67, 33); c.stroke(); c.lineWidth = 1.4; c.strokeStyle = '#ffdf9a'; c.stroke();
  for (const [x, y, r] of [[14, 30, 9], [87, 24, 10], [88, 62, 7], [11, 66, 7], [70, 10, 7], [28, 11, 6]] as const) glowDot(c, x, y, r);
  c.restore();
}
