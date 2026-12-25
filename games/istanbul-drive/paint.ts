// Istanbul Drive: what the game's flat pictures are made of: walnut, chrome, dark leather, enamel, cream dials;
// and its signs: jobs, turns, weather, workshop. Canvas only.
export type C = CanvasRenderingContext2D;
export const WALNUT = 0x6b3d1f, LEATHER = 0x2a1c16, RED = 0xb3271f, PETROL = 0x1f6671, AMBER = 0xe39a26, GREEN = 0x3c8f4c, SLATE = 0x5d4c42, VIOLET = 0x7a4fa3, CREAM = 0xf5ead0, SIGN = 0x1d4f9e;
export const INK = '#1a0f09', PAPER = '#f5ead0';
export const css = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
/** Lighter (k > 0) or darker (k < 0). */
export function shade(c: number, k: number): number { const f = (v: number): number => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)); return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255); }
const T = Math.PI * 2;
const seeded = (s: number) => (): number => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const box = (x: number, y: number, w: number, h: number, r: number): Path2D => { const p = new Path2D(); p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); return p; };

/** The bands of light in polished chrome, top to bottom. */
export function chromeFill(c: C, y: number, h: number): CanvasGradient { const g = c.createLinearGradient(0, y, 0, y + h); for (const [s, v] of [[0, '#ffffff'], [0.22, '#c3ccd2'], [0.46, '#6d7880'], [0.52, '#48525a'], [0.56, '#eef3f6'], [0.8, '#a7b2ba'], [1, '#e9eef1']] as const) g.addColorStop(s, v); return g; }
/** Walnut veneer: long grain with a knot or two. */
export function walnut(c: C, x: number, y: number, w: number, h: number, seed = 7): void {
  const R = seeded(seed), g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, css(shade(WALNUT, 0.16))); g.addColorStop(0.5, css(WALNUT)); g.addColorStop(1, css(shade(WALNUT, -0.35))); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = g; c.fillRect(x, y, w, h);
  const knots = Array.from({ length: Math.max(1, Math.round((w * h) / 90000)) }, () => [x + R() * w, y + R() * h, 14 + R() * 26]); const bend = (px: number, py: number): number => knots.reduce((s, [kx, ky, r]) => s + (py >= ky ? 1 : -1) * r * Math.exp(-(((px - kx) / (r * 2.6)) ** 2) - ((py - ky) / (r * 1.8)) ** 2), 0), wave = R() * 9;
  for (let i = -4, n = Math.ceil(h / 3.1) + 4; i < n; i++) { const y0 = y + i * 3.1 + R() * 2.4; c.strokeStyle = R() < 0.72 ? css(shade(WALNUT, -0.62), 0.1 + R() * 0.34) : css(shade(WALNUT, 0.42), 0.08 + R() * 0.16); c.lineWidth = 0.6 + R() * 1.7; c.beginPath(); for (let px = x - 4; px <= x + w + 12; px += 12) { const q = y0 + Math.sin(px * 0.011 + wave + i * 0.09) * 3.4 + bend(px, y0); if (px < x) c.moveTo(px, q); else c.lineTo(px, q); } c.stroke(); }
  for (const [kx, ky, r] of knots) { const k = c.createRadialGradient(kx, ky, 0, kx, ky, r * 0.7); k.addColorStop(0, 'rgba(24,10,4,.62)'); k.addColorStop(0.5, 'rgba(50,22,8,.3)'); k.addColorStop(1, 'rgba(50,22,8,0)'); c.fillStyle = k; c.beginPath(); c.ellipse(kx, ky, r, r * 0.62, 0, 0, T); c.fill(); }
  const s = c.createLinearGradient(0, y, 0, y + h); s.addColorStop(0, 'rgba(255,236,205,.24)'); s.addColorStop(0.18, 'rgba(255,236,205,.05)'); s.addColorStop(1, 'rgba(0,0,0,.18)'); c.fillStyle = s; c.fillRect(x, y, w, h); c.restore();
}
/** Dark leather with its grain. */
export function leather(c: C, x: number, y: number, w: number, h: number, seed = 3, alpha = 1): void {
  const R = seeded(seed), g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, css(shade(LEATHER, 0.1), alpha)); g.addColorStop(1, css(shade(LEATHER, -0.34), alpha)); c.fillStyle = g; c.fillRect(x, y, w, h);
  const n = Math.min(5200, (w * h) / 30); for (let i = 0; i < n; i++) { c.fillStyle = R() < 0.5 ? 'rgba(255,220,190,.045)' : 'rgba(0,0,0,.14)'; c.fillRect(x + R() * w, y + R() * h, 1 + R() * 1.6, 1 + R() * 1.2); }
}
/** A panel: a walnut frame with chrome hairlines round a field of stitched leather. */
export function panel(c: C, x: number, y: number, w: number, h: number, o: { frame?: number; /** How far in the seam runs. */ seam?: number; r?: number; seed?: number; shadow?: boolean } = {}): void {
  const m = o.seam ?? 9, f = o.frame ?? 15, r = o.r ?? 24, out = box(x, y, w, h, r), inn = box(x + f, y + f, w - f * 2, h - f * 2, Math.max(4, r - f * 0.7));
  c.save(); if (o.shadow !== false) { c.shadowColor = 'rgba(6,2,0,.62)'; c.shadowBlur = 12; c.shadowOffsetY = 5; } c.fillStyle = css(shade(WALNUT, -0.5)); c.fill(out); c.restore();
  c.save(); c.clip(out); walnut(c, x, y, w, h, o.seed ?? 11); c.restore(); c.lineWidth = 3; c.strokeStyle = chromeFill(c, y, h); c.stroke(box(x + 1.5, y + 1.5, w - 3, h - 3, r - 1));
  c.save(); c.clip(inn); leather(c, x + f, y + f, w - f * 2, h - f * 2, (o.seed ?? 11) + 5); const g = c.createLinearGradient(0, y + f, 0, y + f + 26); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x + f, y + f, w, 26); c.restore();
  c.lineWidth = 2.5; c.strokeStyle = chromeFill(c, y + f, h - f * 2); c.stroke(inn); c.save(); c.setLineDash([7, 5]); c.lineWidth = 1.5; c.strokeStyle = 'rgba(240,214,170,.3)'; c.stroke(box(x + f + m, y + f + m, w - (f + m) * 2, h - (f + m) * 2, Math.max(3, r - f - 5))); c.restore();
}
/** A plaque of the HUD: smoked glass in a chrome frame (its middle runs plain, so it can be stretched). */
export function plaque(c: C, x: number, y: number, w: number, h: number, r = 12): void {
  const p = box(x, y, w, h, r); c.save(); c.shadowColor = 'rgba(5,2,0,.55)'; c.shadowBlur = 7; c.shadowOffsetY = 3; c.fillStyle = 'rgba(24,14,9,.9)'; c.fill(p); c.restore();
  c.save(); c.clip(p); const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(122,78,46,.62)'); g.addColorStop(0.42, 'rgba(66,38,21,.42)'); g.addColorStop(0.5, 'rgba(34,18,10,.35)'); g.addColorStop(1, 'rgba(20,9,4,.55)'); c.fillStyle = g; c.fillRect(x, y, w, h); c.fillStyle = 'rgba(255,240,215,.13)'; c.fillRect(x, y, w, h * 0.1); c.restore();
  c.lineWidth = 2.5; c.strokeStyle = chromeFill(c, y, h); c.stroke(box(x + 1.25, y + 1.25, w - 2.5, h - 2.5, r - 1)); c.lineWidth = 1; c.strokeStyle = 'rgba(0,0,0,.55)'; c.stroke(box(x + 3, y + 3, w - 6, h - 6, Math.max(2, r - 3)));
}
/** A street sign: enamel in a colour with a white rim. */
export function signplate(c: C, x: number, y: number, w: number, h: number, col = SIGN): void {
  const p = box(x, y, w, h, 8); c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 6; c.shadowOffsetY = 3; c.fillStyle = css(col); c.fill(p); c.restore(); c.save(); c.clip(p); const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, css(shade(col, 0.2))); g.addColorStop(0.5, css(col)); g.addColorStop(1, css(shade(col, -0.22))); c.fillStyle = g; c.fillRect(x, y, w, h); c.restore(); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.92)'; c.stroke(box(x + 3.5, y + 3.5, w - 7, h - 7, 5));
}
/** A round chrome bezel. */
export function bezel(c: C, x: number, y: number, r: number, w: number): void {
  c.save(); c.lineWidth = w; c.strokeStyle = chromeFill(c, y - r, r * 2); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3; c.beginPath(); c.arc(x, y, r - w / 2, 0, T); c.stroke(); c.restore();
  c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(x, y, r - w * 0.28, 0, T); c.stroke(); c.strokeStyle = 'rgba(20,14,10,.75)'; c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, r - w, 0, T); c.stroke();
}

export type Icon = 'ride' | 'parcel' | 'rally' | 'photo' | 'shop' | 'cam' | 'pin' | 'left' | 'right' | 'round' | 'ahead' | 'arrive' | 'sun' | 'moon' | 'dusk' | 'dawn' | 'rain' | 'cloud' | 'star' | 'lock' | 'heart' | 'clock' | 'coin' | 'arrow' | 'tick' | 'me' | 'key' | 'person' | 'gauge' | 'car' | 'order' | 'errand' | 'guest';
export const KIND_COLOR = { ride: AMBER, parcel: PETROL, rally: RED, photo: VIOLET, order: 0x3f8a4a, errand: 0xb8406f, guest: 0x2c4fa0 } as const;
/** A sign, `s` px across, centred on x, y. */
export function icon(c: C, k: Icon, x: number, y: number, s: number, col = PAPER, back = INK): void {
  const u = s / 100; c.save(); c.translate(x, y); c.scale(u, u); c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 12; c.lineCap = 'round'; c.lineJoin = 'round'; const P = (f: () => void, fill = true): void => { c.beginPath(); f(); if (fill) c.fill(); else c.stroke(); };
  const poly = (p: number[][]): void => { p.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.closePath(); };
  switch (k) {
    case 'ride': case 'person': P(() => c.arc(k === 'ride' ? -8 : 0, -28, 15, 0, T)); P(() => { const o = k === 'ride' ? -8 : 0; c.roundRect(o - 20, -8, 40, 52, [18, 18, 8, 8]); }); if (k === 'ride') { c.lineWidth = 13; P(() => { c.moveTo(8, 4); c.lineTo(27, -14); c.lineTo(30, -42); }, false); } break;
    case 'parcel': P(() => poly([[-38, -18], [0, -36], [38, -18], [0, 0]])); P(() => poly([[-38, -8], [-5, 8], [-5, 44], [-38, 28]])); P(() => poly([[38, -8], [5, 8], [5, 44], [38, 28]])); break;
    case 'car': P(() => poly([[-26, -8], [-18, -32], [18, -32], [26, -8]])); P(() => c.roundRect(-40, -10, 80, 36, 10)); P(() => c.roundRect(-36, 18, 16, 22, 5)); P(() => c.roundRect(20, 18, 16, 22, 5)); c.fillStyle = back; P(() => poly([[-17, -11], [-12, -25], [12, -25], [17, -11]])); P(() => c.arc(-27, 7, 6, 0, T)); P(() => c.arc(27, 7, 6, 0, T)); break;
    case 'order': P(() => { c.arc(0, 14, 36, Math.PI, 0); c.closePath(); }); P(() => c.roundRect(-44, 19, 88, 12, 6)); P(() => c.arc(0, -28, 8, 0, T)); c.strokeStyle = back; c.lineWidth = 6; P(() => c.arc(0, 14, 24, Math.PI * 1.14, Math.PI * 1.42), false); break;
    case 'errand': P(() => poly([[-32, -12], [32, -12], [37, 42], [-37, 42]])); c.lineWidth = 8; P(() => { c.moveTo(-15, -4); c.lineTo(-15, -20); c.arc(0, -22, 15, Math.PI, 0); c.lineTo(15, -4); }, false); break;
    case 'guest': P(() => c.arc(0, -24, 17, 0, T)); P(() => { c.moveTo(-34, 44); c.quadraticCurveTo(-34, 0, 0, 0); c.quadraticCurveTo(34, 0, 34, 44); c.closePath(); }); c.fillStyle = back; P(() => poly([[0, 16], [-17, 7], [-17, 25]])); P(() => poly([[0, 16], [17, 7], [17, 25]])); break;
    case 'rally': c.lineWidth = 9; P(() => { c.moveTo(-34, 44); c.lineTo(-34, -42); }, false); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { if ((i + j) % 2) continue; c.fillRect(-28 + i * 17, -40 + j * 17, 17, 17); } c.lineWidth = 4; c.strokeRect(-28, -40, 68, 51); break;
    case 'photo': P(() => c.roundRect(-42, -22, 84, 58, 10)); P(() => poly([[-20, -20], [-12, -36], [12, -36], [20, -20]])); c.fillStyle = back; P(() => c.arc(0, 7, 19, 0, T)); c.fillStyle = col; P(() => c.arc(0, 7, 11, 0, T)); break;
    case 'shop': c.save(); c.rotate(-0.78); P(() => c.roundRect(-9, -20, 18, 66, 8)); c.lineWidth = 15; P(() => c.arc(0, -30, 16, Math.PI * 0.86, Math.PI * 2.14, true), false); c.restore(); break;
    case 'cam': P(() => c.roundRect(-36, -28, 58, 36, 7)); P(() => poly([[22, -18], [40, -28], [40, 8], [22, -2]])); c.lineWidth = 11; P(() => { c.moveTo(-8, 10); c.lineTo(-8, 44); }, false); c.fillStyle = back; P(() => c.arc(-14, -10, 9, 0, T)); break;
    case 'pin': case 'arrive': P(() => { c.arc(0, -14, 28, Math.PI * 0.86, Math.PI * 2.14); c.lineTo(0, 46); c.closePath(); }); c.fillStyle = back; P(() => c.arc(0, -14, 11, 0, T)); break;
    case 'left': case 'right': c.save(); if (k === 'left') c.scale(-1, 1); c.lineWidth = 17; c.lineCap = 'butt'; P(() => { c.moveTo(-18, 46); c.lineTo(-18, 2); c.quadraticCurveTo(-18, -18, 2, -18); c.lineTo(14, -18); }, false); P(() => poly([[10, -46], [44, -18], [10, 10]])); c.restore(); break;
    case 'round': c.lineWidth = 16; c.lineCap = 'butt'; P(() => { c.moveTo(26, 46); c.lineTo(26, -12); c.arc(2, -12, 24, 0, Math.PI, true); c.lineTo(-22, 8); }, false); P(() => poly([[-46, 4], [2, 4], [-22, 36]])); break;
    case 'ahead': c.lineWidth = 17; c.lineCap = 'butt'; P(() => { c.moveTo(0, 46); c.lineTo(0, -12); }, false); P(() => poly([[-29, -8], [29, -8], [0, -46]])); break;
    case 'arrow': P(() => poly([[0, -42], [32, 38], [0, 20], [-32, 38]])); break;
    case 'me': c.lineWidth = 10; c.strokeStyle = back; P(() => poly([[0, -40], [30, 34], [0, 16], [-30, 34]]), false); P(() => poly([[0, -40], [30, 34], [0, 16], [-30, 34]])); break;
    case 'sun': case 'dawn': case 'dusk': { const half = k !== 'sun', cy = half ? 16 : 0; c.save(); if (half) { c.beginPath(); c.rect(-60, -70, 120, 86); c.clip(); } P(() => c.arc(0, cy, 21, 0, T)); c.lineWidth = 9; for (let i = 0; i < 8; i++) { const a = (i / 8) * T; P(() => { c.moveTo(Math.cos(a) * 31, cy + Math.sin(a) * 31); c.lineTo(Math.cos(a) * 43, cy + Math.sin(a) * 43); }, false); } c.restore(); if (half) { c.lineWidth = 8; P(() => { c.moveTo(-42, 26); c.lineTo(42, 26); }, false); P(() => { c.moveTo(-24, 40); c.lineTo(24, 40); }, false); } break; }
    case 'moon': P(() => { c.arc(0, 0, 36, 0.35, Math.PI * 1.45); c.quadraticCurveTo(-18, 14, 34, 12); }); break;
    case 'rain': case 'cloud': { const o = k === 'rain' ? -14 : 0; P(() => { c.arc(-18, o + 6, 18, 0, T); c.arc(4, o - 8, 23, 0, T); c.arc(24, o + 7, 16, 0, T); c.rect(-18, o + 4, 42, 20); }); if (k === 'rain') { c.lineWidth = 8; for (const q of [-22, 2, 26]) P(() => { c.moveTo(q, 20); c.lineTo(q - 9, 42); }, false); } break; }
    case 'star': P(() => poly(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i / 10) * T, r = i % 2 ? 19 : 44; return [Math.cos(a) * r, Math.sin(a) * r + 3]; }))); break;
    case 'heart': P(() => { c.moveTo(0, 38); c.bezierCurveTo(-58, -4, -34, -46, 0, -18); c.bezierCurveTo(34, -46, 58, -4, 0, 38); }); break;
    case 'lock': P(() => c.roundRect(-30, -6, 60, 46, 9)); c.lineWidth = 11; P(() => { c.moveTo(-17, -6); c.lineTo(-17, -20); c.arc(0, -20, 17, Math.PI, 0); c.lineTo(17, -6); }, false); c.fillStyle = back; P(() => c.arc(0, 14, 7, 0, T)); break;
    case 'clock': c.lineWidth = 11; P(() => c.arc(0, 0, 36, 0, T), false); c.lineWidth = 9; P(() => { c.moveTo(0, -20); c.lineTo(0, 2); c.lineTo(15, 11); }, false); break;
    case 'coin': P(() => c.arc(0, 0, 42, 0, T)); c.fillStyle = back; c.strokeStyle = back; c.lineWidth = 9; P(() => { c.moveTo(-6, -26); c.lineTo(-6, 26); c.quadraticCurveTo(20, 24, 22, 2); }, false); c.lineWidth = 7; P(() => { c.moveTo(-20, 2); c.lineTo(10, -12); c.moveTo(-20, 16); c.lineTo(10, 2); }, false); break;
    case 'tick': c.lineWidth = 16; P(() => { c.moveTo(-30, 4); c.lineTo(-8, 26); c.lineTo(32, -24); }, false); break;
    case 'key': c.lineWidth = 11; P(() => c.arc(-20, -8, 18, 0, T), false); P(() => { c.moveTo(-3, -4); c.lineTo(40, 6); c.moveTo(24, 4); c.lineTo(20, 22); c.moveTo(38, 6); c.lineTo(35, 20); }, false); break;
    case 'gauge': c.lineWidth = 11; P(() => c.arc(0, 12, 36, Math.PI * 0.95, Math.PI * 2.05), false); c.lineWidth = 9; P(() => { c.moveTo(0, 12); c.lineTo(18, -12); }, false); break;
  }
  c.restore();
}

/** The badge: the coast road at sunset in an enamel ring, a gull above it. */
export function badge(c: C, s: number): void {
  const x = s / 2, y = s / 2, r = s * 0.43; c.save(); c.shadowColor = 'rgba(20,6,0,.6)'; c.shadowBlur = s * 0.05; c.shadowOffsetY = s * 0.02; c.fillStyle = INK; c.beginPath(); c.arc(x, y, r, 0, T); c.fill(); c.restore();
  c.save(); c.beginPath(); c.arc(x, y, r * 0.98, 0, T); c.clip(); const hz = y + r * 0.08, sky = c.createLinearGradient(0, y - r, 0, hz); sky.addColorStop(0, '#31507e'); sky.addColorStop(0.45, '#c2607a'); sky.addColorStop(0.8, '#f7a04b'); sky.addColorStop(1, '#ffd98a'); c.fillStyle = sky; c.fillRect(0, 0, s, hz);
  const sun = c.createRadialGradient(x - r * 0.2, hz - r * 0.1, 0, x - r * 0.2, hz - r * 0.1, r * 0.7); sun.addColorStop(0, 'rgba(255,246,206,.95)'); sun.addColorStop(0.3, 'rgba(255,226,150,.6)'); sun.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = sun; c.fillRect(0, 0, s, hz); c.fillStyle = '#fff3cf'; c.beginPath(); c.arc(x - r * 0.2, hz - r * 0.04, r * 0.2, 0, T); c.fill();
  const sea = c.createLinearGradient(0, hz, 0, y + r); sea.addColorStop(0, '#ffc777'); sea.addColorStop(0.12, '#3f8f98'); sea.addColorStop(1, '#0f3b4d'); c.fillStyle = sea; c.fillRect(0, hz, s, r); c.fillStyle = 'rgba(255,231,170,.7)'; for (let i = 0; i < 7; i++) c.fillRect(x - r * 0.2 - r * (0.16 - i * 0.012) + (i % 2) * r * 0.04, hz + r * (0.05 + i * 0.07), r * (0.32 - i * 0.03), r * 0.022);
  // the islands on the horizon
  c.fillStyle = '#4d4a6d'; c.beginPath(); c.moveTo(x + r * 0.12, hz + 1); c.quadraticCurveTo(x + r * 0.26, hz - r * 0.16, x + r * 0.42, hz - r * 0.03); c.quadraticCurveTo(x + r * 0.58, hz - r * 0.21, x + r * 0.8, hz - r * 0.02); c.lineTo(x + r, hz + 1); c.closePath(); c.fill();
  // the road along the water
  c.fillStyle = '#6d8f4e'; c.beginPath(); c.moveTo(x + r * 1.05, hz + r * 0.1); c.bezierCurveTo(x + r * 0.5, hz + r * 0.16, x + r * 0.05, hz + r * 0.36, x - r * 0.35, y + r * 1.05); c.lineTo(x + r * 1.05, y + r * 1.05); c.closePath(); c.fill();
  c.fillStyle = '#3a3436'; c.beginPath(); c.moveTo(x + r * 1.05, hz + r * 0.13); c.bezierCurveTo(x + r * 0.56, hz + r * 0.2, x + r * 0.14, hz + r * 0.42, x - r * 0.16, y + r * 1.05); c.lineTo(x + r * 0.72, y + r * 1.05); c.bezierCurveTo(x + r * 0.62, hz + r * 0.56, x + r * 0.76, hz + r * 0.3, x + r * 1.05, hz + r * 0.2); c.closePath(); c.fill();
  c.strokeStyle = '#ffe9b0'; c.lineWidth = r * 0.035; c.setLineDash([r * 0.13, r * 0.09]); c.beginPath(); c.moveTo(x + r * 0.27, y + r * 1.02); c.bezierCurveTo(x + r * 0.32, hz + r * 0.52, x + r * 0.6, hz + r * 0.26, x + r * 1.02, hz + r * 0.17); c.stroke(); c.setLineDash([]);
  c.strokeStyle = '#ffffff'; c.lineWidth = r * 0.06; c.lineCap = 'round'; const gull = (gx: number, gy: number, k: number): void => { c.lineWidth = r * 0.06 * k; c.beginPath(); c.moveTo(gx - r * 0.24 * k, gy - r * 0.02 * k); c.quadraticCurveTo(gx - r * 0.12 * k, gy - r * 0.17 * k, gx, gy); c.quadraticCurveTo(gx + r * 0.12 * k, gy - r * 0.17 * k, gx + r * 0.24 * k, gy - r * 0.05 * k); c.stroke(); }; gull(x + r * 0.28, y - r * 0.46, 1.15); gull(x - r * 0.42, y - r * 0.32, 0.7);
  const gl = c.createLinearGradient(0, y - r, 0, y); gl.addColorStop(0, 'rgba(255,255,255,.42)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gl; c.beginPath(); c.ellipse(x, y - r * 0.55, r * 0.86, r * 0.5, 0, 0, T); c.fill(); c.restore();
  bezel(c, x, y, r * 1.1, r * 0.17);
}
/** The screen's edge: a chrome strip with a rubber line, as on a bumper. */
export function bumper(c: C, len: number, h: number): void { c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(0, h - 1, len, 1); c.fillStyle = chromeFill(c, 0, h); c.fillRect(0, 0, len, h - 1); c.fillStyle = '#17110e'; c.fillRect(0, h * 0.4, len, h * 0.26); c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(0, h * 0.4, len, 1); }
export function bumperCorner(c: C, s: number): void {
  const p = new Path2D(); p.moveTo(0, 0); p.lineTo(s, 0); p.quadraticCurveTo(s * 0.98, s * 0.27, s * 0.62, s * 0.3); p.quadraticCurveTo(s * 0.33, s * 0.33, s * 0.3, s * 0.62); p.quadraticCurveTo(s * 0.27, s * 0.98, 0, s); p.closePath(); c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 7; c.shadowOffsetY = 2; c.fillStyle = '#6b757c'; c.fill(p); c.restore(); c.save(); c.clip(p); walnut(c, 0, 0, s, s, 21); c.restore(); c.lineWidth = 4; c.strokeStyle = chromeFill(c, 0, s); c.stroke(p); c.fillStyle = chromeFill(c, s * 0.12, s * 0.16); c.beginPath(); c.arc(s * 0.2, s * 0.2, s * 0.075, 0, T); c.fill(); c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 1.5; c.stroke();
}
