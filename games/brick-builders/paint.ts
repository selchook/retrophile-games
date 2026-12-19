// Brick Builders: the palette and the small canvas painters the theme, the screens and the HUD share
// (no imports from them, so any module can use them first). The look: glossy toy bricks in bright
// primary colours, round studs on top, a green studded baseplate for boards, a dark navy ink.
import { shadeColor } from '@core';
import type { Shape } from './defs';

export const INK = '#1d2140';
export const RED = 0xe8402e;
export const BLUE = 0x2f7fd8;
export const YELLOW = 0xffc42e;
export const GREEN = 0x36a85a;
export const ORANGE = 0xff8a2a;
export const PURPLE = 0x8a5ad8;
export const WHITE = 0xf4f5fa;
export const BASE = 0x3c9a52;
export const NAVY = 0x22356e;

export const css = (c: number, a = 1): string => {
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  return a >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
};

/** A stud seen a little from above: a short cylinder, its top lit. */
export function stud(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: number, h = r * 0.55): void {
  const ry = r * 0.42;
  c.save();
  c.fillStyle = css(shadeColor(color, -0.35));
  c.beginPath(); c.ellipse(x, y + h, r, ry, 0, 0, Math.PI); c.lineTo(x - r, y); c.ellipse(x, y, r, ry, 0, Math.PI, 0, true); c.closePath(); c.fill();
  const g = c.createLinearGradient(x - r, 0, x + r, 0);
  g.addColorStop(0, css(shadeColor(color, -0.2))); g.addColorStop(0.35, css(shadeColor(color, 0.08))); g.addColorStop(1, css(shadeColor(color, -0.42)));
  c.fillStyle = g;
  c.beginPath(); c.moveTo(x - r, y); c.lineTo(x - r, y + h); c.ellipse(x, y + h, r, ry, 0, Math.PI, 0, true); c.lineTo(x + r, y); c.closePath(); c.fill();
  c.fillStyle = css(shadeColor(color, 0.22));
  c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.45)';
  c.beginPath(); c.ellipse(x - r * 0.3, y - ry * 0.2, r * 0.38, ry * 0.32, 0, 0, Math.PI * 2); c.fill();
  c.lineWidth = Math.max(1, r * 0.14); c.strokeStyle = css(shadeColor(color, -0.55), 0.7);
  c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, Math.PI * 2); c.stroke();
  c.restore();
}

/** A stud seen straight from above (the baseplate). */
export function studTop(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: number): void {
  c.fillStyle = css(shadeColor(color, -0.22));
  c.beginPath(); c.arc(x + r * 0.12, y + r * 0.16, r, 0, Math.PI * 2); c.fill();
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, css(shadeColor(color, 0.3))); g.addColorStop(1, css(shadeColor(color, 0.02)));
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r * 0.92, 0, Math.PI * 2); c.fill();
}

/**
 * A toy brick from the front: a glossy face, a darker lip under it, a row of studs along the top.
 * (x, y) is the top-left of the face; `lip` the visible side under it; `down` sinks it by the lip.
 */
export function brickFace(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: number, o: { lip?: number; studs?: number; studR?: number; rad?: number; glow?: string | null; down?: boolean; ink?: boolean } = {}): void {
  const lip = o.lip ?? Math.max(5, Math.round(h * 0.12));
  const rad = o.rad ?? Math.min(10, h * 0.2);
  const dy = o.down ? lip - 2 : 0;
  const fh = h - lip;
  c.save();
  if (o.glow) { c.save(); c.shadowColor = o.glow; c.shadowBlur = 18; c.fillStyle = o.glow; c.beginPath(); c.roundRect(x, y + dy, w, fh, rad); c.fill(); c.restore(); }
  // the drop shadow and the lip
  if (!o.down) { c.save(); c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 8; c.shadowOffsetY = 5; c.fillStyle = css(shadeColor(color, -0.45)); c.beginPath(); c.roundRect(x, y + lip, w, fh, rad); c.fill(); c.restore(); }
  c.fillStyle = css(shadeColor(color, -0.42));
  c.beginPath(); c.roundRect(x, y + lip, w, fh, rad); c.fill();
  // studs on the top edge
  const n = o.studs ?? Math.max(1, Math.round(w / (h * 0.62)));
  const sr = o.studR ?? Math.min(h * 0.17, (w / n) * 0.3);
  for (let i = 0; i < n; i++) stud(c, x + (w / n) * (i + 0.5), y + dy - sr * 0.35, sr, color, sr * 0.6);
  // the face
  const g = c.createLinearGradient(0, y + dy, 0, y + dy + fh);
  g.addColorStop(0, css(shadeColor(color, 0.22))); g.addColorStop(0.5, css(color)); g.addColorStop(1, css(shadeColor(color, -0.16)));
  c.fillStyle = g;
  c.beginPath(); c.roundRect(x, y + dy, w, fh, rad); c.fill();
  // gloss: a soft band over the top and a bright edge
  c.save(); c.beginPath(); c.roundRect(x, y + dy, w, fh, rad); c.clip();
  const gl = c.createLinearGradient(0, y + dy, 0, y + dy + fh * 0.5);
  gl.addColorStop(0, 'rgba(255,255,255,0.42)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = gl; c.fillRect(x, y + dy, w, fh * 0.5);
  c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillRect(x + rad * 0.6, y + dy + 2, w - rad * 1.2, 2);
  c.restore();
  if (o.ink !== false) { c.lineWidth = 2.5; c.strokeStyle = css(shadeColor(color, -0.6)); c.beginPath(); c.roundRect(x + 1, y + dy + 1, w - 2, fh - 2 + (o.down ? 0 : lip), rad); c.stroke(); }
  c.restore();
}

/**
 * A brick in a three-quarter view: the front face, the top with its studs, the right side. (x, y) is
 * the front face's bottom-left; w across, d deep (in the same units), h tall.
 */
export function isoBrick(c: CanvasRenderingContext2D, x: number, y: number, w: number, d: number, h: number, color: number, studsX: number, studsZ: number, slope = false): void {
  const kx = 0.55, ky = -0.42;
  const dx = d * kx, dy = d * ky;
  c.save();
  c.lineJoin = 'round';
  c.lineWidth = Math.max(1.5, h * 0.06);
  c.strokeStyle = css(shadeColor(color, -0.62));
  // the side
  c.fillStyle = css(shadeColor(color, -0.32));
  c.beginPath(); c.moveTo(x + w, y); c.lineTo(x + w + dx, y + dy); c.lineTo(x + w + dx, y + dy - h); c.lineTo(x + w, y - h); c.closePath(); c.fill(); c.stroke();
  if (slope) {
    // a slope: the front face low, the top running up to the back
    const fh = h * 0.28;
    c.fillStyle = css(color);
    c.beginPath(); c.rect(x, y - fh, w, fh); c.fill(); c.stroke();
    c.fillStyle = css(shadeColor(color, 0.12));
    c.beginPath(); c.moveTo(x, y - fh); c.lineTo(x + w, y - fh); c.lineTo(x + w + dx * 0.6, y + dy * 0.6 - h); c.lineTo(x + dx * 0.6, y + dy * 0.6 - h); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = css(shadeColor(color, 0.22));
    c.beginPath(); c.moveTo(x + dx * 0.6, y + dy * 0.6 - h); c.lineTo(x + w + dx * 0.6, y + dy * 0.6 - h); c.lineTo(x + w + dx, y + dy - h); c.lineTo(x + dx, y + dy - h); c.closePath(); c.fill(); c.stroke();
    const sr = Math.min(w / studsX, d) * 0.22;
    for (let i = 0; i < studsX; i++) stud(c, x + (w / studsX) * (i + 0.5) + dx * 0.8, y + dy * 0.8 - h - sr * 0.2, sr, color, sr * 0.5);
    c.restore();
    return;
  }
  // the front
  const g = c.createLinearGradient(0, y - h, 0, y);
  g.addColorStop(0, css(shadeColor(color, 0.14))); g.addColorStop(1, css(shadeColor(color, -0.1)));
  c.fillStyle = g;
  c.beginPath(); c.rect(x, y - h, w, h); c.fill(); c.stroke();
  // the top
  c.fillStyle = css(shadeColor(color, 0.24));
  c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + w, y - h); c.lineTo(x + w + dx, y + dy - h); c.lineTo(x + dx, y + dy - h); c.closePath(); c.fill(); c.stroke();
  // studs, back rows first
  const sr = Math.min(w / studsX, (Math.abs(dx) * 2) / studsZ) * 0.3;
  for (let j = studsZ - 1; j >= 0; j--) for (let i = 0; i < studsX; i++) {
    const fx = (i + 0.5) / studsX, fz = (j + 0.5) / studsZ;
    stud(c, x + w * fx + dx * fz, y - h + dy * fz - sr * 0.25, sr, color, sr * 0.55);
  }
  c.restore();
}

/** A brick shape as a white icon (tinted by colour in the HUD), centred in a `size` box. */
export function brickIcon(c: CanvasRenderingContext2D, s: Shape, size: number): void {
  const dims: Record<Shape, [number, number, boolean?]> = {
    '1x1': [1, 1], '1x2': [2, 1], '1x4': [4, 1], '1x6': [6, 1], '2x2': [2, 2], '2x4': [4, 2], '2x6': [6, 2], 'r1': [1, 1],
    's12': [2, 1, true], 's22': [2, 2, true], 's24': [4, 2, true], 's32': [3, 2, true], 'sco': [2, 2, true], 'si22': [2, 2],
  };
  const [nx, nz, slope] = dims[s];
  const unit = (size * 0.78) / (nx + nz * 0.55 + 0.2);
  const w = nx * unit, d = nz * unit, h = unit * 1.05;
  const tw = w + d * 0.55, th = h + d * 0.42;
  const x = (size - tw) / 2, y = (size + th) / 2;
  if (s === 'r1') {
    const r = unit * 0.95;
    c.save();
    c.fillStyle = css(0xd8dae6);
    c.beginPath(); c.ellipse(size / 2, y - r * 0.4, r, r * 0.42, 0, 0, Math.PI); c.lineTo(size / 2 - r, y - r * 1.4); c.ellipse(size / 2, y - r * 1.4, r, r * 0.42, 0, Math.PI, 0, true); c.closePath(); c.fill();
    c.lineWidth = 2; c.strokeStyle = css(0x50546a); c.stroke();
    c.fillStyle = css(0xffffff); c.beginPath(); c.ellipse(size / 2, y - r * 1.4, r, r * 0.42, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    stud(c, size / 2, y - r * 1.55, r * 0.55, 0xffffff, r * 0.3);
    c.restore();
    return;
  }
  isoBrick(c, x, y, w, d, h, 0xf2f3f8, nx, nz, !!slope);
}

/** A five-point star. */
export function star(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.46 : r;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
}

/** A stud coin (the purse): silver or gold. */
export function coin(c: CanvasRenderingContext2D, x: number, y: number, r: number, gold = true): void {
  const base = gold ? 0xffc42e : 0xd8dee8;
  c.save();
  c.fillStyle = css(shadeColor(base, -0.45));
  c.beginPath(); c.arc(x, y + r * 0.12, r, 0, Math.PI * 2); c.fill();
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, css(shadeColor(base, 0.45))); g.addColorStop(1, css(base));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 0.95, 0, Math.PI * 2); c.fill();
  c.lineWidth = r * 0.12; c.strokeStyle = css(shadeColor(base, -0.55)); c.stroke();
  // the stud on the coin
  stud(c, x, y - r * 0.1, r * 0.48, base, r * 0.22);
  c.restore();
}

/** The power-ups' pictures (the bubbles in the world, the toasts). */
export function paintPower(c: CanvasRenderingContext2D, kind: string, s: number): void {
  const u = s / 100;
  c.save();
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.lineWidth = 5 * u; c.strokeStyle = INK;
  if (kind === 'sneakers') {
    // a running shoe with speed lines
    c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 5 * u;
    for (const [y, l] of [[44, 22], [56, 30], [68, 18]]) { c.beginPath(); c.moveTo(8 * u, y * u); c.lineTo((8 + l) * u, y * u); c.stroke(); }
    c.strokeStyle = INK; c.lineWidth = 5 * u;
    c.fillStyle = '#3fcf6a';
    c.beginPath(); c.moveTo(30 * u, 30 * u); c.lineTo(52 * u, 30 * u); c.quadraticCurveTo(58 * u, 50 * u, 74 * u, 54 * u); c.quadraticCurveTo(94 * u, 58 * u, 92 * u, 72 * u); c.lineTo(28 * u, 72 * u); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(26 * u, 70 * u, 68 * u, 12 * u, 5 * u); c.fill(); c.stroke();
    c.lineWidth = 3.5 * u; for (const x of [50, 58, 66]) { c.beginPath(); c.moveTo(x * u, 44 * u); c.lineTo((x + 6) * u, 52 * u); c.stroke(); }
  } else if (kind === 'magnet') {
    c.lineWidth = 22 * u; c.strokeStyle = INK;
    c.beginPath(); c.arc(50 * u, 46 * u, 26 * u, Math.PI, 0); c.lineTo(76 * u, 78 * u); c.moveTo(24 * u, 46 * u); c.lineTo(24 * u, 78 * u); c.stroke();
    c.lineWidth = 14 * u; c.strokeStyle = '#e8402e';
    c.beginPath(); c.arc(50 * u, 46 * u, 26 * u, Math.PI, 0); c.lineTo(76 * u, 66 * u); c.moveTo(24 * u, 46 * u); c.lineTo(24 * u, 66 * u); c.stroke();
    c.strokeStyle = '#e6ecf4'; c.beginPath(); c.moveTo(24 * u, 68 * u); c.lineTo(24 * u, 80 * u); c.moveTo(76 * u, 68 * u); c.lineTo(76 * u, 80 * u); c.stroke();
    c.strokeStyle = '#ffe27a'; c.lineWidth = 4 * u;
    for (const [x, y] of [[12, 22], [88, 22], [50, 10]]) { c.beginPath(); c.moveTo(x * u, y * u); c.lineTo((x + (x < 50 ? -6 : x > 50 ? 6 : 0)) * u, (y - 6) * u); c.stroke(); }
  } else if (kind === 'tea') {
    // a cup with steam
    c.fillStyle = '#ffffff';
    c.beginPath(); c.moveTo(22 * u, 46 * u); c.lineTo(70 * u, 46 * u); c.lineTo(64 * u, 82 * u); c.quadraticCurveTo(46 * u, 88 * u, 28 * u, 82 * u); c.closePath(); c.fill(); c.stroke();
    c.lineWidth = 6 * u; c.beginPath(); c.arc(74 * u, 60 * u, 10 * u, -Math.PI / 2, Math.PI / 2); c.stroke();
    c.fillStyle = '#c8662a'; c.beginPath(); c.ellipse(46 * u, 48 * u, 22 * u, 5 * u, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 5 * u;
    for (const x of [36, 50]) { c.beginPath(); c.moveTo(x * u, 38 * u); c.bezierCurveTo((x - 8) * u, 28 * u, (x + 8) * u, 22 * u, x * u, 10 * u); c.stroke(); }
  }
  c.restore();
}
