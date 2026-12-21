// Tiny Trek: the canvas painters behind the theme and the 2D art (no Phaser objects here, only 2D
// canvas drawing, so everything is painted once under the Ayvago boot screen).
//   - the palette: the trekkers' candy colours (lilac, bubble-gum pink, mint, sunshine) on a deep
//     space-violet ink;
//   - toy plastic: glossy moulded pieces with a thick ink outline, a lip underneath and two round
//     studs, like the bits of a toy set;
//   - the pegboard: a lilac plastic board with rows of moulded dots (boards and panels);
//   - the sticker: the cream cards behind the how-to, the pause, the result and the panels;
//   - the emblem: a little alien in its helmet inside a soap bubble, with sparkles;
//   - small glyphs: stars, a padlock, a trekker's face, a clock, footprints.

export const INK = '#2a1a4a';
export const LILAC = 0x8a6af0;
export const LILAC_DARK = 0x5a3ab8;
export const PINK = 0xff6aa8;
export const MINT = 0x3ec88a;
export const TEAL = 0x36b8c8;
export const SUN = 0xffc83a;
export const CREAM = 0xfff6e6;
export const BOARD = 0xc4b4ff;
export const CORAL = 0xff7a5a;

export function css(c: number, a = 1): string {
  return `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
}

/** Lighter (k > 0) or darker (k < 0). */
export function shade(c: number, k: number): number {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
}

export function rng(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** A round toy stud (a little moulded dome). */
export function stud(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: number): void {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, css(shade(color, 0.55)));
  g.addColorStop(0.6, css(color));
  g.addColorStop(1, css(shade(color, -0.3)));
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.lineWidth = Math.max(1.2, r * 0.32); c.strokeStyle = INK; c.stroke();
}

/** The pegboard: lilac plastic with rows of moulded dots (the clip is the caller's). */
export function pegboard(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, base: number, step = 26): void {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, css(shade(base, 0.12)));
  g.addColorStop(1, css(shade(base, -0.12)));
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
  for (let yy = y + step / 2; yy < y + h; yy += step) {
    for (let xx = x + step / 2 + ((Math.round((yy - y) / step) % 2) * step) / 2; xx < x + w; xx += step) {
      c.fillStyle = css(shade(base, -0.22), 0.7);
      c.beginPath(); c.arc(xx + 0.8, yy + 1, 3.2, 0, Math.PI * 2); c.fill();
      c.fillStyle = css(shade(base, 0.35), 0.8);
      c.beginPath(); c.arc(xx - 0.4, yy - 0.5, 2.4, 0, Math.PI * 2); c.fill();
    }
  }
}

/** A cream sticker card with a dashed lilac border (the notes behind the how-to, the pause, the result). */
export function sticker(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r = 22): void {
  c.save();
  c.shadowColor = 'rgba(30,10,60,0.45)'; c.shadowBlur = 16; c.shadowOffsetY = 7;
  c.fillStyle = css(CREAM); c.beginPath(); c.roundRect(x, y, w, h, r); c.fill();
  c.restore();
  c.save(); c.beginPath(); c.roundRect(x, y, w, h, r); c.clip();
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#fffaf2'); g.addColorStop(1, '#f6e8ff');
  c.fillStyle = g; c.fillRect(x, y, w, h);
  // a few faint confetti dots
  const rnd = rng(w * 7 + h);
  const cols = [PINK, SUN, MINT, LILAC, TEAL];
  for (let k = 0; k < (w * h) / 5200; k++) { c.fillStyle = css(cols[k % cols.length], 0.13); c.beginPath(); c.arc(x + rnd() * w, y + rnd() * h, 2 + rnd() * 3, 0, Math.PI * 2); c.fill(); }
  c.restore();
  c.lineWidth = 4; c.strokeStyle = INK; c.beginPath(); c.roundRect(x + 2, y + 2, w - 4, h - 4, r); c.stroke();
  c.setLineDash([10, 8]); c.lineWidth = 2.5; c.strokeStyle = css(LILAC, 0.7);
  c.beginPath(); c.roundRect(x + 10, y + 10, w - 20, h - 20, Math.max(6, r - 8)); c.stroke();
  c.setLineDash([]);
}

// ------------------------------------------------------------------ the emblem

/** A trekker's face in its helmet (the emblem, the HUD's walker chip, the map). */
export function alienFace(c: CanvasRenderingContext2D, cx: number, cy: number, R: number, face = 0xa58aff): void {
  // the helmet
  const hg = c.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
  hg.addColorStop(0, '#ffffff'); hg.addColorStop(0.7, '#eef0ff'); hg.addColorStop(1, '#b8bcd8');
  c.fillStyle = hg; c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fill();
  c.lineWidth = R * 0.09; c.strokeStyle = INK; c.stroke();
  // the dark visor
  c.fillStyle = '#2a2440'; c.beginPath(); c.ellipse(cx + R * 0.05, cy + R * 0.06, R * 0.7, R * 0.66, 0, 0, Math.PI * 2); c.fill();
  // the face
  const fg = c.createRadialGradient(cx - R * 0.1, cy - R * 0.1, R * 0.1, cx + R * 0.05, cy + R * 0.1, R * 0.62);
  fg.addColorStop(0, css(shade(face, 0.3))); fg.addColorStop(1, css(face));
  c.fillStyle = fg; c.beginPath(); c.ellipse(cx + R * 0.1, cy + R * 0.12, R * 0.55, R * 0.52, 0, 0, Math.PI * 2); c.fill();
  // three eyes and a smile
  c.fillStyle = '#2a2440';
  for (const [ex, ey, er] of [[-0.12, 0.02, 0.09], [0.22, 0.0, 0.11], [0.06, -0.2, 0.08]]) { c.beginPath(); c.arc(cx + R * ex, cy + R * ey, R * er, 0, Math.PI * 2); c.fill(); }
  c.lineWidth = R * 0.06; c.strokeStyle = '#2a2440'; c.lineCap = 'round';
  c.beginPath(); c.arc(cx + R * 0.08, cy + R * 0.2, R * 0.13, 0.2, Math.PI - 0.2); c.stroke();
  // the antenna bobble
  c.fillStyle = css(shade(face, 0.2)); c.beginPath(); c.arc(cx + R * 0.05, cy - R * 0.42, R * 0.09, 0, Math.PI * 2); c.fill();
  // a shine on the helmet
  c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.ellipse(cx - R * 0.55, cy - R * 0.5, R * 0.14, R * 0.08, -0.7, 0, Math.PI * 2); c.fill();
}

function sparkle(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  c.fillStyle = color;
  c.beginPath();
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, rr = k % 2 ? r * 0.32 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  c.closePath(); c.fill();
  c.lineWidth = Math.max(1, r * 0.18); c.strokeStyle = INK; c.stroke();
}

/** The logo's emblem: a little alien in its helmet, floating in a soap bubble with sparkles. */
export function trekEmblem(c: CanvasRenderingContext2D, s: number): void {
  const u = s / 100;
  c.save();
  // the bubble
  c.save(); c.shadowColor = 'rgba(30,10,60,0.45)'; c.shadowBlur = 10 * u; c.shadowOffsetY = 4 * u;
  const bg = c.createRadialGradient(42 * u, 40 * u, 6 * u, 50 * u, 52 * u, 40 * u);
  bg.addColorStop(0, 'rgba(255,255,255,0.75)'); bg.addColorStop(0.55, 'rgba(190,230,255,0.45)'); bg.addColorStop(0.85, 'rgba(200,170,255,0.55)'); bg.addColorStop(1, 'rgba(255,150,210,0.75)');
  c.fillStyle = bg; c.beginPath(); c.arc(50 * u, 52 * u, 40 * u, 0, Math.PI * 2); c.fill();
  c.restore();
  c.lineWidth = 4.5 * u; c.strokeStyle = INK; c.beginPath(); c.arc(50 * u, 52 * u, 40 * u, 0, Math.PI * 2); c.stroke();
  // the trekker inside, with a little foot showing
  c.fillStyle = '#a58aff'; c.lineWidth = 3 * u; c.strokeStyle = INK;
  c.beginPath(); c.ellipse(64 * u, 78 * u, 8 * u, 6 * u, 0.3, 0, Math.PI * 2); c.fill(); c.stroke();
  c.beginPath(); c.ellipse(72 * u, 60 * u, 8 * u, 6 * u, -0.6, 0, Math.PI * 2); c.fill(); c.stroke();
  alienFace(c, 48 * u, 54 * u, 25 * u);
  // the bubble's shine
  c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 5 * u; c.lineCap = 'round';
  c.beginPath(); c.arc(50 * u, 52 * u, 31 * u, Math.PI * 1.08, Math.PI * 1.42); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.95)'; c.beginPath(); c.arc(76 * u, 30 * u, 3.5 * u, 0, Math.PI * 2); c.fill();
  // sparkles round it
  sparkle(c, 12 * u, 22 * u, 8 * u, '#ffd84a');
  sparkle(c, 90 * u, 80 * u, 6 * u, '#ff8ac8');
  sparkle(c, 88 * u, 16 * u, 5 * u, '#8af0c8');
  c.restore();
}

// ------------------------------------------------------------------ small glyphs

export function star(c: CanvasRenderingContext2D, s: number, on: boolean): void {
  const cx = s / 2, cy = s / 2 + s * 0.03, R = s * 0.46, r = R * 0.5;
  c.beginPath();
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r : R; c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  c.closePath();
  if (on) { const g = c.createLinearGradient(0, 0, 0, s); g.addColorStop(0, '#fff6b8'); g.addColorStop(0.5, '#ffcc3a'); g.addColorStop(1, '#ff9a1a'); c.fillStyle = g; }
  else c.fillStyle = 'rgba(90,60,140,0.3)';
  c.fill();
  c.lineWidth = s * 0.07; c.strokeStyle = on ? INK : 'rgba(42,26,74,0.5)'; c.lineJoin = 'round'; c.stroke();
  if (on) { c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.ellipse(cx - s * 0.1, cy - s * 0.14, s * 0.07, s * 0.04, -0.6, 0, Math.PI * 2); c.fill(); }
}

export function lock(c: CanvasRenderingContext2D, s: number): void {
  const u = s / 100;
  c.lineWidth = 10 * u; c.strokeStyle = INK; c.beginPath(); c.arc(50 * u, 42 * u, 19 * u, Math.PI, 0); c.stroke();
  c.lineWidth = 5 * u; c.strokeStyle = '#d8dcf0'; c.stroke();
  c.fillStyle = css(SUN); c.beginPath(); c.roundRect(24 * u, 42 * u, 52 * u, 42 * u, 9 * u); c.fill(); c.lineWidth = 5 * u; c.strokeStyle = INK; c.stroke();
  c.fillStyle = INK; c.beginPath(); c.arc(50 * u, 60 * u, 6 * u, 0, Math.PI * 2); c.fill(); c.fillRect(47 * u, 60 * u, 6 * u, 14 * u);
}

/** The clock chip's glyph. */
export function clockGlyph(c: CanvasRenderingContext2D, s: number): void {
  const u = s / 100;
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(50 * u, 54 * u, 36 * u, 0, Math.PI * 2); c.fill();
  c.lineWidth = 8 * u; c.strokeStyle = INK; c.stroke();
  c.fillStyle = css(PINK); c.beginPath(); c.roundRect(40 * u, 6 * u, 20 * u, 12 * u, 4 * u); c.fill(); c.lineWidth = 5 * u; c.stroke();
  c.lineWidth = 7 * u; c.lineCap = 'round'; c.beginPath(); c.moveTo(50 * u, 54 * u); c.lineTo(50 * u, 32 * u); c.moveTo(50 * u, 54 * u); c.lineTo(66 * u, 62 * u); c.stroke();
}

/** A pair of footprints (the coach, the guide). */
export function feetGlyph(c: CanvasRenderingContext2D, s: number, color = '#ffffff'): void {
  const u = s / 100;
  const foot = (x: number, y: number, rot: number) => {
    c.save(); c.translate(x * u, y * u); c.rotate(rot);
    c.fillStyle = color; c.strokeStyle = INK; c.lineWidth = 4 * u;
    c.beginPath(); c.ellipse(0, 0, 11 * u, 17 * u, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    for (let k = 0; k < 3; k++) { c.beginPath(); c.arc((-7 + k * 7) * u, -22 * u, 4.2 * u, 0, Math.PI * 2); c.fill(); c.stroke(); }
    c.restore();
  };
  foot(36, 62, -0.25);
  foot(64, 40, 0.2);
}

/** A heart (the run's lives on the map). */
export function heart(c: CanvasRenderingContext2D, s: number): void {
  const u = s / 100;
  c.beginPath();
  c.moveTo(50 * u, 84 * u);
  c.bezierCurveTo(10 * u, 56 * u, 8 * u, 22 * u, 32 * u, 18 * u);
  c.bezierCurveTo(42 * u, 16 * u, 48 * u, 24 * u, 50 * u, 30 * u);
  c.bezierCurveTo(52 * u, 24 * u, 58 * u, 16 * u, 68 * u, 18 * u);
  c.bezierCurveTo(92 * u, 22 * u, 90 * u, 56 * u, 50 * u, 84 * u);
  c.closePath();
  const g = c.createLinearGradient(0, 18 * u, 0, 84 * u); g.addColorStop(0, '#ff9ac0'); g.addColorStop(1, '#ff4a7a');
  c.fillStyle = g; c.fill(); c.lineWidth = 6 * u; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
}

/** A little planet with a ring (the frame's corners). */
export function planet(c: CanvasRenderingContext2D, s: number): void {
  const u = s / 100;
  const cx = 46 * u, cy = 46 * u, R = 26 * u;
  c.save();
  c.shadowColor = 'rgba(30,10,60,0.5)'; c.shadowBlur = 8 * u;
  const g = c.createRadialGradient(cx - R * 0.4, cy - R * 0.4, R * 0.1, cx, cy, R);
  g.addColorStop(0, '#ffd0f0'); g.addColorStop(0.6, css(PINK)); g.addColorStop(1, '#c83a8a');
  c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fill();
  c.restore();
  c.lineWidth = 4 * u; c.strokeStyle = INK; c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.35)';
  for (const [x, y, r] of [[-8, -6, 5], [8, 8, 4], [-2, 12, 3]]) { c.beginPath(); c.arc(cx + x * u, cy + y * u, r * u, 0, Math.PI * 2); c.fill(); }
  // the ring, its front half over the planet
  c.lineWidth = 7 * u; c.strokeStyle = INK;
  c.beginPath(); c.ellipse(cx, cy, R * 1.55, R * 0.45, -0.45, 0.05, Math.PI - 0.05); c.stroke();
  c.lineWidth = 4 * u; c.strokeStyle = css(SUN);
  c.beginPath(); c.ellipse(cx, cy, R * 1.55, R * 0.45, -0.45, 0.05, Math.PI - 0.05); c.stroke();
  sparkle(c, 82 * u, 18 * u, 7 * u, '#ffffff');
}
