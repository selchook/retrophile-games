// Skate Street: the street-art painters behind the menu theme, the inner screens and the HUD. Every
// piece is painted once on a canvas and cached by the core (nothing here runs per frame):
//   - buttons are spray-painted blobs on the wall: a fat marker outline, overspray specks round the
//     edge, two paint drips under it and a gloss streak; hover glows like a neon tag;
//   - boards are concrete slabs with faded tags, a stencilled border and masking tape on the corners;
//   - cards are wheat-pasted posters with torn edges and tape;
//   - the frame is a strip of asphalt with a yellow road marking, a die-cut sticker in each corner;
//   - HUD chips are asphalt with a yellow painted rim;
//   - the logo's emblem is a stencilled skateboard flying over a paint splat.

export const INK = '#1b1726';
export const ASPHALT = 0x2a2733;
export const YELLOW = 0xffd21f;
export const PINK = 0xff3e8a;
export const CYAN = 0x26d0ff;
export const LIME = 0x8ae234;
export const ORANGE = 0xff7a1f;
export const CONCRETE = 0xbdb8b0;
export const PAPER = '#f6f0e2';

export const css = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
export function shade(c: number, k: number): number {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
}

export function rng(seed: number): () => number {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

/** A rounded blob whose edge wobbles a little (sprayed by hand). */
export function blob(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, wob: number, seed: number): void {
  const R = rng(seed);
  const pts: [number, number][] = [];
  const n = Math.max(16, Math.round((w + h) / 9));
  // walk round a rounded rectangle
  const per = 2 * (w + h - 4 * r) + 2 * Math.PI * r;
  for (let i = 0; i < n; i++) {
    let t = (i / n) * per;
    let px = 0, py = 0;
    const seg = [w - 2 * r, Math.PI * r / 2, h - 2 * r, Math.PI * r / 2, w - 2 * r, Math.PI * r / 2, h - 2 * r, Math.PI * r / 2];
    let k = 0;
    while (k < seg.length && t > seg[k]) { t -= seg[k]; k++; }
    const a = (j: number) => (t / (Math.PI * r / 2)) * (Math.PI / 2) + j * Math.PI / 2;
    switch (k) {
      case 0: px = x + r + t; py = y; break;
      case 1: px = x + w - r + Math.sin(a(0)) * r; py = y + r - Math.cos(a(0)) * r; break;
      case 2: px = x + w; py = y + r + t; break;
      case 3: px = x + w - r + Math.cos(a(0)) * r; py = y + h - r + Math.sin(a(0)) * r; break;
      case 4: px = x + w - r - t; py = y + h; break;
      case 5: px = x + r - Math.sin(a(0)) * r; py = y + h - r + Math.cos(a(0)) * r; break;
      case 6: px = x; py = y + h - r - t; break;
      default: px = x + r - Math.cos(a(0)) * r; py = y + r - Math.sin(a(0)) * r; break;
    }
    const cx = x + w / 2, cy = y + h / 2, dx = px - cx, dy = py - cy, l = Math.hypot(dx, dy) || 1;
    const o = (R() - 0.5) * wob;
    pts.push([px + (dx / l) * o, py + (dy / l) * o]);
  }
  c.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
    if (i === 0) c.moveTo(mx, my); else c.quadraticCurveTo(p[0], p[1], mx, my);
  }
  const p = pts[0], q = pts[1];
  c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  c.closePath();
}

/** Fine overspray specks round a shape's box. */
export function overspray(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string, seed: number, n = 60): void {
  const R = rng(seed);
  c.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const side = Math.floor(R() * 4);
    const t = R();
    const o = 2 + R() * 7;
    const px = side === 0 ? x + t * w : side === 1 ? x + w + o : side === 2 ? x + t * w : x - o;
    const py = side === 0 ? y - o : side === 1 ? y + t * h : side === 2 ? y + h + o : y + t * h;
    c.globalAlpha = 0.25 + R() * 0.5;
    c.beginPath(); c.arc(px, py, 0.6 + R() * 1.6, 0, Math.PI * 2); c.fill();
  }
  c.globalAlpha = 1;
}

/** Paint drips hanging under a shape. */
export function drips(c: CanvasRenderingContext2D, x: number, y: number, w: number, col: string, seed: number, n = 2, len = 14): void {
  const R = rng(seed);
  c.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const px = x + w * (0.18 + R() * 0.64), l = len * (0.5 + R()), wd = 3 + R() * 3;
    c.beginPath();
    c.moveTo(px - wd, y - 2);
    c.lineTo(px - wd * 0.6, y + l);
    c.arc(px, y + l, wd * 0.62, Math.PI, 0, true);
    c.lineTo(px + wd, y - 2);
    c.closePath();
    c.fill();
  }
}

/** Concrete: a grey slab with specks, a crack and faded tags. */
export function concrete(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, base = CONCRETE): void {
  const R = rng(seed);
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, css(shade(base, 0.08))); g.addColorStop(1, css(shade(base, -0.12)));
  c.fillStyle = g; c.fillRect(x, y, w, h);
  const n = Math.min(3000, Math.round((w * h) / 22));
  for (let i = 0; i < n; i++) {
    c.fillStyle = R() < 0.5 ? `rgba(255,255,255,${0.05 + R() * 0.1})` : `rgba(40,36,50,${0.06 + R() * 0.14})`;
    const s = 1 + R() * 2;
    c.fillRect(x + R() * w, y + R() * h, s, s);
  }
  // a hairline crack
  c.strokeStyle = 'rgba(40,36,50,0.28)'; c.lineWidth = 1.2;
  c.beginPath();
  let px = x + w * (0.2 + R() * 0.6), py = y;
  c.moveTo(px, py);
  for (let i = 0; i < 8; i++) { px += (R() - 0.5) * 22; py += h / 8; c.lineTo(px, py); }
  c.stroke();
}

/** A few faded spray tags (loops and zigzags) over a wall. */
export function tags(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, alpha = 0.16): void {
  const R = rng(seed);
  const cols = [PINK, CYAN, YELLOW, LIME];
  c.save();
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (let i = 0; i < Math.max(2, Math.round((w * h) / 26000)); i++) {
    c.strokeStyle = css(cols[i % cols.length], alpha);
    c.lineWidth = 5 + R() * 7;
    let px = x + R() * w * 0.8, py = y + h * (0.2 + R() * 0.6);
    c.beginPath(); c.moveTo(px, py);
    for (let k = 0; k < 6; k++) {
      const nx = px + 14 + R() * 30, ny = py + (R() - 0.5) * 50;
      c.quadraticCurveTo(px + (R() - 0.5) * 40, py - 30 - R() * 20, nx, ny);
      px = nx; py = ny;
    }
    c.stroke();
  }
  c.restore();
}

/** A strip of masking tape across a corner. */
export function tape(c: CanvasRenderingContext2D, x: number, y: number, len: number, ang: number, seed: number): void {
  const R = rng(seed);
  c.save();
  c.translate(x, y); c.rotate(ang);
  c.shadowColor = 'rgba(0,0,0,0.25)'; c.shadowBlur = 3; c.shadowOffsetY = 1;
  c.fillStyle = 'rgba(240,226,180,0.92)';
  c.beginPath();
  c.moveTo(-len / 2, -9);
  for (let i = 0; i <= 4; i++) c.lineTo(-len / 2 + (len * i) / 4, -9 + (i % 2 ? 1.5 : -1));
  c.lineTo(len / 2 + (R() - 0.5) * 3, 9);
  for (let i = 4; i >= 0; i--) c.lineTo(-len / 2 + (len * i) / 4, 9 + (i % 2 ? -1.5 : 1));
  c.closePath(); c.fill();
  c.shadowColor = 'transparent';
  c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(-len / 2 + 3, -6, len - 6, 3);
  c.restore();
}

/** A wheat-pasted poster: off-white paper, torn edges, wrinkles, tape at the top. */
export function poster(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number): void {
  const R = rng(seed);
  c.save();
  c.shadowColor = 'rgba(10,6,20,0.45)'; c.shadowBlur = 14; c.shadowOffsetY = 6;
  c.beginPath();
  const step = 9;
  c.moveTo(x, y + 2);
  for (let px = x; px <= x + w; px += step) c.lineTo(px, y + 2 + (R() - 0.5) * 4);
  for (let py = y; py <= y + h; py += step) c.lineTo(x + w + (R() - 0.5) * 4, py);
  for (let px = x + w; px >= x; px -= step) c.lineTo(px, y + h - 2 + (R() - 0.5) * 5);
  for (let py = y + h; py >= y; py -= step) c.lineTo(x + (R() - 0.5) * 4, py);
  c.closePath();
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#fbf6ea'); g.addColorStop(1, '#ece3cf');
  c.fillStyle = g; c.fill();
  c.restore();
  c.save();
  c.clip();
  // paper fibre and a couple of paste wrinkles
  for (let i = 0; i < Math.min(1500, (w * h) / 60); i++) { c.fillStyle = `rgba(120,100,70,${R() * 0.08})`; c.fillRect(x + R() * w, y + R() * h, 1 + R() * 2, 1); }
  c.strokeStyle = 'rgba(120,100,70,0.12)'; c.lineWidth = 2;
  for (let i = 0; i < 3; i++) { const yy = y + h * (0.2 + R() * 0.6); c.beginPath(); c.moveTo(x, yy); c.quadraticCurveTo(x + w / 2, yy + (R() - 0.5) * 30, x + w, yy + (R() - 0.5) * 20); c.stroke(); }
  // a printed band at the top in pink
  c.fillStyle = css(PINK, 0.9); c.fillRect(x, y, w, 8);
  c.restore();
  tape(c, x + 30, y + 6, 70, -0.5, seed + 1);
  tape(c, x + w - 30, y + 6, 70, 0.5, seed + 2);
}

// ------------------------------------------------------------------ the emblem

/** A paint splat (for the emblem and the course pins). */
export function splat(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, col: string, seed: number): void {
  const R = rng(seed);
  c.fillStyle = col;
  c.beginPath();
  const n = 22;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, rr = r * (0.78 + R() * 0.3) * (i % 3 === 0 ? 1.12 : 1);
    const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
    if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
  }
  c.closePath(); c.fill();
  for (let i = 0; i < 9; i++) {
    const a = R() * Math.PI * 2, d = r * (1.15 + R() * 0.5), s = r * (0.05 + R() * 0.09);
    c.beginPath(); c.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, s, 0, Math.PI * 2); c.fill();
  }
  drips(c, cx - r * 0.6, cy + r * 0.7, r * 1.2, col, seed + 3, 3, r * 0.45);
}

/** The logo's emblem: a stencilled board flying over a pink splat, speed streaks behind it. */
export function skateEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  splat(c, 50 * u, 52 * u, 36 * u, css(PINK), 41);
  // speed streaks
  c.strokeStyle = css(CYAN); c.lineCap = 'round';
  for (const [y, l, w] of [[34, 22, 4], [44, 30, 5], [54, 18, 4]]) { c.lineWidth = w * u; c.beginPath(); c.moveTo(8 * u, y * u); c.lineTo((8 + l) * u, (y - 4) * u); c.stroke(); }
  // the board, side view, tilted up like an ollie
  c.translate(56 * u, 48 * u);
  c.rotate(-0.38);
  c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 6 * u; c.shadowOffsetY = 3 * u;
  c.fillStyle = INK;
  c.beginPath();
  c.moveTo(-34 * u, -4 * u);
  c.quadraticCurveTo(-42 * u, -14 * u, -38 * u, -16 * u);
  c.lineTo(-30 * u, -8 * u);
  c.lineTo(30 * u, -8 * u);
  c.lineTo(38 * u, -16 * u);
  c.quadraticCurveTo(42 * u, -14 * u, 34 * u, -4 * u);
  c.lineTo(28 * u, 2 * u);
  c.lineTo(-28 * u, 2 * u);
  c.closePath(); c.fill();
  c.shadowColor = 'transparent';
  // grip edge and a yellow stripe
  c.fillStyle = css(YELLOW); c.fillRect(-26 * u, -4 * u, 52 * u, 3 * u);
  // trucks and wheels
  for (const x of [-18, 18]) {
    c.fillStyle = '#9aa0b0'; c.fillRect((x - 6) * u, 2 * u, 12 * u, 4 * u);
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc((x - 5) * u, 10 * u, 5.5 * u, 0, Math.PI * 2); c.arc((x + 5) * u, 10 * u, 5.5 * u, 0, Math.PI * 2); c.fill();
    c.lineWidth = 2 * u; c.strokeStyle = INK; c.beginPath(); c.arc((x - 5) * u, 10 * u, 5.5 * u, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.arc((x + 5) * u, 10 * u, 5.5 * u, 0, Math.PI * 2); c.stroke();
  }
  c.restore();
  // a little star sticker
  star(c, 80 * u, 24 * u, 9 * u, css(YELLOW));
}

export function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string): void {
  c.save();
  c.lineJoin = 'round';
  const path = (rr: number) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? rr * 0.48 : rr; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } c.closePath(); };
  c.fillStyle = '#ffffff'; path(r * 1.28); c.fill();
  c.fillStyle = col; path(r); c.fill();
  c.lineWidth = Math.max(1.5, r * 0.14); c.strokeStyle = INK; path(r); c.stroke();
  c.restore();
}
