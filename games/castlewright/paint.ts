// Castlewright: the canvas painters behind the theme and the 2D art (no Phaser objects here, only
// 2D canvas drawing, so everything is painted once under the Ayvago boot screen).
//   - the palette (the Castle Kit's sandstone, its royal-blue roofs, gold and a heraldic red);
//   - masonry: sandstone blocks in courses with mortar, chips and a warm light;
//   - merlons: the crenellated top edge of a wall;
//   - parchment: the cards behind the how-to, the pause, the result and the panels;
//   - the emblem: a heraldic shield with a round tower, its blue roof and a red pennant, a trowel;
//   - small glyphs: stars, a padlock, a castle (the target), a stack of blocks (pieces left).

export const INK = '#3a1e10';
export const SAND = 0xf2c49a;
export const SAND_LIGHT = 0xfde4c7;
export const SAND_DARK = 0xc98a5e;
export const ROYAL = 0x4a5fd0;
export const ROYAL_DARK = 0x283a8e;
export const GOLD = 0xffc845;
export const RED = 0xd8493e;
export const GREEN = 0x3fae6a;
export const PARCH = 0xf6e6c4;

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

/** Sandstone blocks in courses (the clip is the caller's). */
export function masonry(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, base: number, seed: number, course = 22): void {
  const r = rng(seed);
  c.fillStyle = css(shade(base, -0.28));
  c.fillRect(x, y, w, h);
  let row = 0;
  for (let yy = y; yy < y + h; yy += course, row++) {
    let xx = x - (row % 2 ? course * 0.9 : 0);
    while (xx < x + w) {
      const bw = course * (1.4 + r() * 1.3);
      const tone = shade(base, (r() - 0.5) * 0.14);
      const g = c.createLinearGradient(0, yy, 0, yy + course);
      g.addColorStop(0, css(shade(tone, 0.12)));
      g.addColorStop(1, css(shade(tone, -0.06)));
      c.fillStyle = g;
      c.beginPath();
      c.roundRect(xx + 1.2, yy + 1.2, bw - 2.4, course - 2.4, 3);
      c.fill();
      // a chip or two
      if (r() < 0.25) { c.fillStyle = css(shade(tone, -0.18), 0.7); c.beginPath(); c.arc(xx + bw * r(), yy + course * (0.3 + r() * 0.4), 1.6 + r() * 1.6, 0, Math.PI * 2); c.fill(); }
      xx += bw;
    }
  }
  // a warm light from the top
  const l = c.createLinearGradient(0, y, 0, y + h);
  l.addColorStop(0, 'rgba(255,240,210,0.18)');
  l.addColorStop(1, 'rgba(80,30,10,0.16)');
  c.fillStyle = l;
  c.fillRect(x, y, w, h);
}

/** Crenellations along a top edge: merlons `mw` wide with gaps, standing `mh` above y. */
export function merlons(c: CanvasRenderingContext2D, x: number, y: number, w: number, mh: number, mw: number, base: number): void {
  const n = Math.max(2, Math.round(w / (mw * 1.8)));
  const step = w / n;
  for (let k = 0; k < n; k++) {
    const mx = x + k * step + (step - mw) / 2;
    const g = c.createLinearGradient(0, y - mh, 0, y + 2);
    g.addColorStop(0, css(shade(base, 0.2)));
    g.addColorStop(1, css(shade(base, -0.05)));
    c.fillStyle = g;
    c.beginPath(); c.roundRect(mx, y - mh, mw, mh + 3, [3, 3, 0, 0]); c.fill();
    c.lineWidth = 2.2; c.strokeStyle = INK; c.stroke();
  }
}

/** A parchment sheet with burnt edges and a soft vignette (the card behind the how-to and the screens). */
export function parchment(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, r = 14): void {
  const rnd = rng(seed);
  c.save();
  c.shadowColor = 'rgba(40,20,5,0.5)'; c.shadowBlur = 16; c.shadowOffsetY = 7;
  c.fillStyle = css(PARCH); c.beginPath(); c.roundRect(x, y, w, h, r); c.fill();
  c.restore();
  c.save(); c.beginPath(); c.roundRect(x, y, w, h, r); c.clip();
  const g = c.createRadialGradient(x + w / 2, y + h * 0.42, Math.min(w, h) * 0.15, x + w / 2, y + h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, '#fbf1d8'); g.addColorStop(0.7, '#f0dcb0'); g.addColorStop(1, '#d8b47c');
  c.fillStyle = g; c.fillRect(x, y, w, h);
  // fibres and spots
  for (let k = 0; k < (w * h) / 900; k++) {
    c.fillStyle = `rgba(150,100,40,${0.04 + rnd() * 0.06})`;
    c.beginPath(); c.ellipse(x + rnd() * w, y + rnd() * h, 1 + rnd() * 6, 0.6 + rnd() * 1.4, rnd() * Math.PI, 0, Math.PI * 2); c.fill();
  }
  c.restore();
  c.lineWidth = 3; c.strokeStyle = INK; c.beginPath(); c.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, r); c.stroke();
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(160,100,40,0.55)'; c.beginPath(); c.roundRect(x + 7, y + 7, w - 14, h - 14, Math.max(4, r - 5)); c.stroke();
}

/** A gold rivet / stud. */
export function stud(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#fff6c8'); g.addColorStop(0.5, '#ffc845'); g.addColorStop(1, '#9a6a14');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.lineWidth = Math.max(1, r * 0.35); c.strokeStyle = 'rgba(58,30,16,0.8)'; c.stroke();
}

// ------------------------------------------------------------------ the emblem

function shieldPath(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + w, y);
  c.lineTo(x + w, y + h * 0.48);
  c.quadraticCurveTo(x + w, y + h * 0.86, x + w / 2, y + h);
  c.quadraticCurveTo(x, y + h * 0.86, x, y + h * 0.48);
  c.closePath();
}

/** The logo's emblem: a royal shield, a sandstone round tower with a blue roof and a red pennant, a trowel. */
export function castleEmblem(c: CanvasRenderingContext2D, s: number): void {
  const u = s / 100;
  c.save();
  // the shield
  c.save(); c.shadowColor = 'rgba(30,10,0,0.5)'; c.shadowBlur = 8 * u; c.shadowOffsetY = 4 * u;
  shieldPath(c, 14 * u, 22 * u, 72 * u, 74 * u);
  const g = c.createLinearGradient(0, 22 * u, 0, 96 * u);
  g.addColorStop(0, css(shade(ROYAL, 0.15))); g.addColorStop(1, css(ROYAL_DARK));
  c.fillStyle = g; c.fill(); c.restore();
  shieldPath(c, 14 * u, 22 * u, 72 * u, 74 * u);
  c.lineWidth = 6 * u; c.strokeStyle = INK; c.stroke();
  shieldPath(c, 19 * u, 27 * u, 62 * u, 64 * u);
  c.lineWidth = 2.5 * u; c.strokeStyle = css(GOLD); c.stroke();
  // the tower: body, crenellated top, a window and a door
  const tx = 36 * u, tw = 28 * u, ty = 44 * u, th = 40 * u;
  const tg = c.createLinearGradient(tx, 0, tx + tw, 0);
  tg.addColorStop(0, '#f7d2a8'); tg.addColorStop(0.55, '#fde4c7'); tg.addColorStop(1, '#d99a6a');
  c.fillStyle = tg; c.fillRect(tx, ty, tw, th);
  c.fillStyle = '#c87850'; c.fillRect(tx, ty + th - 8 * u, tw, 8 * u);
  c.lineWidth = 3.5 * u; c.strokeStyle = INK; c.strokeRect(tx, ty, tw, th);
  for (let k = 0; k < 3; k++) { c.fillStyle = '#fde4c7'; c.fillRect(tx - 2 * u + k * 11 * u, ty - 6 * u, 8 * u, 7 * u); c.strokeRect(tx - 2 * u + k * 11 * u, ty - 6 * u, 8 * u, 7 * u); }
  c.fillStyle = INK; c.beginPath(); c.roundRect(tx + 11 * u, ty + 10 * u, 6 * u, 9 * u, [3 * u, 3 * u, 0, 0]); c.fill();
  c.beginPath(); c.roundRect(tx + 9 * u, ty + th - 14 * u, 10 * u, 14 * u, [5 * u, 5 * u, 0, 0]); c.fill();
  // the roof
  c.beginPath(); c.moveTo(tx - 5 * u, ty - 6 * u); c.lineTo(tx + tw / 2, ty - 32 * u); c.lineTo(tx + tw + 5 * u, ty - 6 * u); c.closePath();
  const rg = c.createLinearGradient(tx, ty - 32 * u, tx + tw, ty);
  rg.addColorStop(0, '#8a9cff'); rg.addColorStop(1, '#3a4cb8');
  c.fillStyle = rg; c.fill(); c.lineWidth = 3.5 * u; c.strokeStyle = INK; c.stroke();
  // the pennant
  c.lineWidth = 2.5 * u; c.beginPath(); c.moveTo(tx + tw / 2, ty - 32 * u); c.lineTo(tx + tw / 2, ty - 48 * u); c.stroke();
  c.beginPath(); c.moveTo(tx + tw / 2, ty - 48 * u); c.quadraticCurveTo(tx + tw / 2 + 12 * u, ty - 50 * u, tx + tw / 2 + 22 * u, ty - 43 * u); c.lineTo(tx + tw / 2, ty - 38 * u); c.closePath();
  c.fillStyle = css(RED); c.fill(); c.lineWidth = 2.5 * u; c.stroke();
  // the trowel, crossing the shield's foot
  c.save();
  c.translate(66 * u, 80 * u); c.rotate(-0.7);
  c.fillStyle = '#c8d0dc'; c.beginPath(); c.moveTo(0, -4 * u); c.lineTo(20 * u, 0); c.lineTo(0, 4 * u); c.closePath(); c.fill();
  c.lineWidth = 2.5 * u; c.strokeStyle = INK; c.stroke();
  c.fillStyle = '#8a4a22'; c.beginPath(); c.roundRect(-16 * u, -2.6 * u, 14 * u, 5.2 * u, 2 * u); c.fill(); c.stroke();
  c.restore();
  c.restore();
}

// ------------------------------------------------------------------ small glyphs

export function star(c: CanvasRenderingContext2D, s: number, on: boolean): void {
  const cx = s / 2, cy = s / 2 + s * 0.03, R = s * 0.46, r = R * 0.48;
  c.beginPath();
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r : R; c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  c.closePath();
  if (on) { const g = c.createLinearGradient(0, 0, 0, s); g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, '#ffc845'); g.addColorStop(1, '#d88a14'); c.fillStyle = g; }
  else c.fillStyle = 'rgba(90,60,40,0.35)';
  c.fill();
  c.lineWidth = s * 0.06; c.strokeStyle = on ? INK : 'rgba(58,30,16,0.55)'; c.lineJoin = 'round'; c.stroke();
}

export function lock(c: CanvasRenderingContext2D, s: number): void {
  const u = s / 100;
  c.lineWidth = 9 * u; c.strokeStyle = INK; c.beginPath(); c.arc(50 * u, 42 * u, 20 * u, Math.PI, 0); c.stroke();
  c.lineWidth = 5 * u; c.strokeStyle = '#c8d0dc'; c.stroke();
  c.fillStyle = '#ffc845'; c.beginPath(); c.roundRect(24 * u, 42 * u, 52 * u, 42 * u, 7 * u); c.fill(); c.lineWidth = 5 * u; c.strokeStyle = INK; c.stroke();
  c.fillStyle = INK; c.beginPath(); c.arc(50 * u, 60 * u, 6 * u, 0, Math.PI * 2); c.fill(); c.fillRect(47 * u, 60 * u, 6 * u, 14 * u);
}

/** The target chip's glyph: a small castle gate under a pennant. */
export function castleGlyph(c: CanvasRenderingContext2D, s: number): void {
  const u = s / 100;
  c.save();
  c.lineJoin = 'round';
  const body = (x: number, y: number, w: number, h: number) => {
    const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#fde4c7'); g.addColorStop(1, '#e0a070');
    c.fillStyle = g; c.fillRect(x, y, w, h); c.lineWidth = 5 * u; c.strokeStyle = INK; c.strokeRect(x, y, w, h);
  };
  body(12 * u, 40 * u, 22 * u, 50 * u);
  body(66 * u, 40 * u, 22 * u, 50 * u);
  body(30 * u, 52 * u, 40 * u, 38 * u);
  for (const x of [12, 66]) for (let k = 0; k < 2; k++) { c.fillStyle = '#fde4c7'; c.fillRect((x + k * 13) * u, 31 * u, 9 * u, 10 * u); c.strokeRect((x + k * 13) * u, 31 * u, 9 * u, 10 * u); }
  c.fillStyle = INK; c.beginPath(); c.roundRect(42 * u, 66 * u, 16 * u, 24 * u, [8 * u, 8 * u, 0, 0]); c.fill();
  c.lineWidth = 4 * u; c.beginPath(); c.moveTo(50 * u, 52 * u); c.lineTo(50 * u, 18 * u); c.stroke();
  c.fillStyle = css(RED); c.beginPath(); c.moveTo(50 * u, 18 * u); c.lineTo(76 * u, 25 * u); c.lineTo(50 * u, 33 * u); c.closePath(); c.fill(); c.lineWidth = 4 * u; c.stroke();
  c.restore();
}

/** The pieces-left chip's glyph: three stacked sandstone blocks. */
export function blocksGlyph(c: CanvasRenderingContext2D, s: number): void {
  const u = s / 100;
  const block = (x: number, y: number, w: number, h: number, tone: string) => {
    c.fillStyle = tone; c.beginPath(); c.roundRect(x, y, w, h, 5 * u); c.fill();
    c.lineWidth = 5 * u; c.strokeStyle = INK; c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x + 5 * u, y + 4 * u, w - 10 * u, 5 * u);
  };
  block(10 * u, 60 * u, 40 * u, 28 * u, '#f2c49a');
  block(52 * u, 60 * u, 40 * u, 28 * u, '#e8b48a');
  block(30 * u, 28 * u, 40 * u, 30 * u, '#fde4c7');
}
