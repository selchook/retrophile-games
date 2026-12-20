// Clover Farm's menu theme (src/core/menu-theme.ts): a sunny barnyard. Grandstander on painted barn
// boards (vertical planks in barn red or meadow green, a white trim, nail heads), the how-to and the
// pause / result card on a cream ledger sheet pinned in a light wooden frame, a split-rail fence
// round the screen with a four-leaf clover badge in each corner, and the logo over a red barn under
// a big clover. Everything is painted on canvas once (under the Ayvago intro) and cached.
import { type MenuTheme, type SkinPainter, type BorderStyle, type HudSkin } from '@core';
import { GRANDSTANDER } from '@core/fonts/grandstander';

export const BARN = 0xc8402e, MEADOW = 0x4f9a3a, WOOD = 0x6a4426, SUN = 0xffcf3f, SKY = 0x3b8fd0;
export const INK = '#4a2c14';
export const LABEL_STROKE = '#3a1e0c';
export const PAPER_INK = '#4a2c14';

export const css = (c: number, a = 1): string => {
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  return a >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
};
export const shade = (c: number, k: number): number => {
  const f = (v: number) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
};
function rng(seed: number): () => number {
  let s = (seed >>> 0) % 2147483647 || 1;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

/** Planks across a box: each a slightly different shade, with grain lines and a dark seam. */
function planks(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: number, r: () => number, vertical: boolean, width: number): void {
  const n = Math.max(1, Math.round((vertical ? w : h) / width));
  const step = (vertical ? w : h) / n;
  for (let i = 0; i < n; i++) {
    const col = shade(color, (r() - 0.5) * 0.16);
    const px = vertical ? x + i * step : x, py = vertical ? y : y + i * step;
    const pw = vertical ? step : w, ph = vertical ? h : step;
    const g = c.createLinearGradient(px, py, vertical ? px + pw : px, vertical ? py : py + ph);
    g.addColorStop(0, css(shade(col, 0.08))); g.addColorStop(1, css(shade(col, -0.1)));
    c.fillStyle = g; c.fillRect(px, py, pw + 0.5, ph + 0.5);
    c.strokeStyle = css(shade(col, -0.25), 0.35); c.lineWidth = 1;
    for (let k = 0; k < 3; k++) {
      c.beginPath();
      if (vertical) { const gx = px + step * (0.2 + r() * 0.6); c.moveTo(gx, py); c.bezierCurveTo(gx + 3, py + ph * 0.3, gx - 3, py + ph * 0.6, gx + (r() - 0.5) * 4, py + ph); }
      else { const gy = py + step * (0.2 + r() * 0.6); c.moveTo(px, gy); c.bezierCurveTo(px + pw * 0.3, gy + 2, px + pw * 0.6, gy - 2, px + pw, gy + (r() - 0.5) * 3); }
      c.stroke();
    }
    if (i > 0) { c.fillStyle = 'rgba(30,12,4,0.45)'; if (vertical) c.fillRect(px - 1, py, 2, ph); else c.fillRect(px, py - 1, pw, 2); }
  }
}

function nail(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
  g.addColorStop(0, '#f2efe6'); g.addColorStop(0.6, '#9a958a'); g.addColorStop(1, '#4a463e');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
}

/** A four-leaf clover, centred on (x, y), leaves of radius r. */
export function clover(c: CanvasRenderingContext2D, x: number, y: number, r: number, color = '#3fae3a', rim = '#1f5a1a'): void {
  c.save();
  c.translate(x, y);
  c.strokeStyle = rim; c.lineWidth = Math.max(1.5, r * 0.16); c.lineCap = 'round';
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(r * 0.5, r * 1.4, r * 1.2, r * 1.9); c.stroke();
  for (let k = 0; k < 4; k++) {
    c.save();
    c.rotate(k * Math.PI / 2 + Math.PI / 4);
    const leaf = new Path2D();
    // a heart-shaped leaf pointing outwards
    leaf.moveTo(0, 0);
    leaf.bezierCurveTo(-r * 1.05, -r * 0.35, -r * 0.85, -r * 1.55, 0, -r * 1.05);
    leaf.bezierCurveTo(r * 0.85, -r * 1.55, r * 1.05, -r * 0.35, 0, 0);
    const g = c.createLinearGradient(0, 0, 0, -r * 1.4);
    g.addColorStop(0, css(shade(parseInt(color.slice(1), 16), -0.15))); g.addColorStop(1, css(shade(parseInt(color.slice(1), 16), 0.2)));
    c.fillStyle = g; c.fill(leaf);
    c.lineWidth = Math.max(1.2, r * 0.12); c.strokeStyle = rim; c.stroke(leaf);
    c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = Math.max(1, r * 0.08);
    c.beginPath(); c.moveTo(0, -r * 0.2); c.lineTo(0, -r * 0.85); c.stroke();
    c.restore();
  }
  c.restore();
}

/**
 * The barn-board skin: vertical planks in the face colour under a gloss, a white painted trim and
 * nail heads in the corners. Hover glows sunflower, the selected piece gets a sunflower rim, a
 * press sinks it, 'off' fades it. Boards and the switch's track are dark horizontal planks; a
 * round piece is a log slice.
 */
export const barnSkin: SkinPainter = (c, kind, w, h, o) => {
  const r = rng(o.seed);
  const sunk = o.state === 'down' || o.state === 'off' || kind === 'track';
  const off = o.state === 'off';
  const round = kind === 'round';
  const R = round ? Math.min(w, h) / 2 : Math.min(18, h * 0.28);
  const shapeAt = (i: number): Path2D => {
    const p = new Path2D();
    if (round) p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2);
    else p.roundRect(i, i, w - i * 2, h - i * 2, Math.max(3, R - i));
    return p;
  };
  const outer = shapeAt(0);
  c.save();
  c.translate(0, o.state === 'down' ? 3 : 0);
  if (o.state === 'over') {
    c.save(); c.shadowColor = css(SUN, 0.95); c.shadowBlur = 18; c.fillStyle = css(SUN); c.fill(outer); c.restore();
  }
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = sunk ? 3 : 10; c.shadowOffsetY = sunk ? 1 : 6;
  c.fillStyle = '#000'; c.fill(outer);
  c.restore();
  if (kind === 'board' || kind === 'track' || o.color === o.palette.board) {
    c.save(); c.clip(outer);
    planks(c, 0, 0, w, h, o.color === o.palette.board ? o.color : WOOD, r, false, kind === 'track' ? h : 34);
    if (kind === 'track') { const top = c.createLinearGradient(0, 0, 0, 14); top.addColorStop(0, 'rgba(0,0,0,0.5)'); top.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = top; c.fillRect(0, 0, w, 14); }
    c.restore();
    if (kind === 'board') for (const [x, y] of [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]]) nail(c, x, y, 4);
    c.lineWidth = 2; c.strokeStyle = 'rgba(30,12,4,0.85)'; c.stroke(outer);
    c.restore();
    return;
  }
  const col = off ? shade(o.color, -0.35) : o.color;
  if (round) {
    // a log slice: bark round the rim, growth rings inside
    c.fillStyle = '#5a3a1e'; c.fill(outer);
    const inner = shapeAt(5);
    c.save(); c.clip(inner);
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, css(shade(col, 0.25))); g.addColorStop(1, css(shade(col, -0.15)));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = css(shade(col, -0.3), 0.4); c.lineWidth = 1.2;
    for (let rr = 6; rr < w / 2 - 5; rr += 5) { c.beginPath(); c.arc(w / 2 + (r() - 0.5) * 2, h / 2 + (r() - 0.5) * 2, rr, 0, Math.PI * 2); c.stroke(); }
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(20,10,0,0.8)'; c.stroke(outer);
    if (o.state === 'on') { c.lineWidth = 4; c.strokeStyle = css(SUN); c.stroke(shapeAt(1)); }
    c.restore();
    return;
  }
  // the white trim, then the planks inside it
  const trim = Math.max(4, Math.min(7, h * 0.08));
  c.fillStyle = off ? '#b8b2a6' : '#fbf6ea'; c.fill(outer);
  const face = shapeAt(trim);
  c.save(); c.clip(face);
  planks(c, 0, 0, w, h, col, r, true, Math.max(22, Math.min(34, w / 9)));
  const gl = c.createLinearGradient(0, 0, 0, h);
  gl.addColorStop(0, sunk ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.28)');
  gl.addColorStop(0.5, 'rgba(255,255,255,0.03)');
  gl.addColorStop(1, 'rgba(40,10,0,0.28)');
  c.fillStyle = gl; c.fillRect(0, 0, w, h);
  c.restore();
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(40,16,4,0.55)'; c.stroke(face);
  if (!round && h >= 40) for (const [x, y] of [[trim + 8, trim + 8], [w - trim - 8, trim + 8], [trim + 8, h - trim - 8], [w - trim - 8, h - trim - 8]]) nail(c, x, y, 2.6);
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(30,12,4,0.85)'; c.stroke(outer);
  if (o.state === 'on') { c.lineWidth = 4; c.strokeStyle = css(SUN); c.stroke(shapeAt(1)); }
  if (o.state === 'down') { c.fillStyle = 'rgba(0,0,0,0.12)'; c.fill(outer); }
  c.restore();
};

// ------------------------------------------------------------------ the ledger card

/** Doodles in pencil on the ledger: a wheat sprig bottom left, a clover bottom right. */
function ledgerDoodles(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.save();
  c.globalAlpha = 0.28;
  clover(c, w - 46, h - 52, 11, '#3fae3a', '#2a5a20');
  c.strokeStyle = '#8a6a2a'; c.lineWidth = 2; c.lineCap = 'round';
  const x = 40, y = h - 26;
  c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 4, y - 30, x + 14, y - 56); c.stroke();
  for (let k = 0; k < 5; k++) {
    const t = 0.35 + k * 0.13, gx = x + 14 * t * t * 1.2, gy = y - 56 * t;
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(gx + s * 5, gy - 4, 3, 7, s * 0.6, 0, Math.PI * 2); c.stroke(); }
  }
  c.restore();
}

/** The how-to and the pause / result card: a cream ledger sheet pinned in a light wooden frame. */
export function ledgerCard(c: CanvasRenderingContext2D, w: number, h: number): void {
  const fw = 14, r = rng(w * 7 + h);
  const outer = new Path2D(); outer.roundRect(0, 0, w, h, 14);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 16; c.shadowOffsetY = 8;
  c.fillStyle = '#000'; c.fill(outer);
  c.restore();
  c.save(); c.clip(outer);
  planks(c, 0, 0, w, h, 0xb07a44, r, false, 28);
  c.restore();
  // the sheet
  const sheet = new Path2D(); sheet.roundRect(fw, fw, w - fw * 2, h - fw * 2, 6);
  c.save(); c.clip(sheet);
  const paper = c.createLinearGradient(0, fw, 0, h - fw);
  paper.addColorStop(0, '#fffaf0'); paper.addColorStop(1, '#f4e8cc');
  c.fillStyle = paper; c.fillRect(0, 0, w, h);
  for (let i = 0; i < (w * h) / 600; i++) { c.fillStyle = 'rgba(120,80,30,0.05)'; c.fillRect(r() * w, r() * h, 2, 2); }
  // a gingham band across the top
  const band = 18, s = 9;
  c.fillStyle = '#fff4ea'; c.fillRect(fw, fw, w - fw * 2, band);
  c.fillStyle = css(MEADOW, 0.45);
  for (let x = fw; x < w - fw; x += s * 2) c.fillRect(x, fw, s, band);
  c.fillRect(fw, fw, w - fw * 2, s);
  c.fillStyle = css(shade(MEADOW, -0.1));
  for (let x = fw; x < w - fw; x += s * 2) c.fillRect(x, fw, s, s);
  c.fillStyle = 'rgba(40,60,20,0.35)'; c.fillRect(fw, fw + band, w - fw * 2, 1.5);
  // faint ruled lines
  c.strokeStyle = 'rgba(60,120,60,0.12)'; c.lineWidth = 1;
  for (let y = fw + band + 40; y < h - fw - 10; y += 38) { c.beginPath(); c.moveTo(fw + 16, y); c.lineTo(w - fw - 16, y); c.stroke(); }
  c.save(); c.translate(fw, fw); ledgerDoodles(c, w - fw * 2, h - fw * 2); c.restore();
  c.restore();
  c.lineWidth = 2; c.strokeStyle = 'rgba(60,30,10,0.6)'; c.stroke(sheet);
  for (const [x, y] of [[fw / 2 + 1, fw / 2 + 1], [w - fw / 2 - 1, fw / 2 + 1], [fw / 2 + 1, h - fw / 2 - 1], [w - fw / 2 - 1, h - fw / 2 - 1]]) nail(c, x, y, 4);
  c.lineWidth = 2; c.strokeStyle = 'rgba(30,12,4,0.85)'; c.stroke(outer);
}

// ------------------------------------------------------------------ the frame: a split-rail fence

const fenceEdge: BorderStyle['edge'] = (c, len, t) => {
  const r = rng(len + t);
  // two rails along the strip
  for (const [y, hh] of [[t * 0.18, t * 0.24], [t * 0.58, t * 0.24]]) {
    const g = c.createLinearGradient(0, y, 0, y + hh);
    g.addColorStop(0, '#c89a5e'); g.addColorStop(0.5, '#a0703a'); g.addColorStop(1, '#6a4422');
    c.fillStyle = g; c.fillRect(0, y, len, hh);
    c.strokeStyle = 'rgba(60,30,10,0.35)'; c.lineWidth = 1;
    for (let k = 0; k < len / 60; k++) { const x = r() * len; c.beginPath(); c.moveTo(x, y + hh * 0.4); c.lineTo(x + 20 + r() * 30, y + hh * 0.5); c.stroke(); }
    c.fillStyle = 'rgba(30,12,4,0.6)'; c.fillRect(0, y + hh - 1.5, len, 1.5);
  }
  // posts every so often
  for (let x = 30; x < len - 10; x += 120) {
    const g = c.createLinearGradient(x, 0, x + t * 0.5, 0);
    g.addColorStop(0, '#8a5a2e'); g.addColorStop(0.5, '#b88450'); g.addColorStop(1, '#6a4020');
    c.fillStyle = g; c.beginPath(); c.roundRect(x, 0, t * 0.5, t, 3); c.fill();
    c.strokeStyle = 'rgba(30,12,4,0.7)'; c.lineWidth = 1.2; c.stroke();
  }
};

/** A round wooden badge with a four-leaf clover, in each corner. */
function cloverBadge(c: CanvasRenderingContext2D, size: number): void {
  const cx = size * 0.42, cy = size * 0.42, R = size * 0.36;
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 6; c.shadowOffsetY = 2;
  c.fillStyle = '#7a4a22'; c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fill();
  c.restore();
  const g = c.createRadialGradient(cx, cy, 0, cx, cy, R);
  g.addColorStop(0, '#fff6dc'); g.addColorStop(1, '#ead6a4');
  c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R - 4, 0, Math.PI * 2); c.fill();
  clover(c, cx, cy - R * 0.08, R * 0.32);
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(30,12,4,0.85)'; c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.stroke();
}

export const FENCE_BORDER: BorderStyle = { thick: 18, inset: 4, edge: fenceEdge, corner: { size: 58, draw: cloverBadge, inset: 0 } };

// ------------------------------------------------------------------ the emblem

/** A red barn with white trim on a green hill, a big four-leaf clover rising behind it in the sun. */
export function barnEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  const glow = c.createRadialGradient(0, -14 * u, 4 * u, 0, -14 * u, 50 * u);
  glow.addColorStop(0, 'rgba(255,226,120,0.85)'); glow.addColorStop(1, 'rgba(255,226,120,0)');
  c.fillStyle = glow; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  // sun rays
  c.save(); c.globalAlpha = 0.35; c.fillStyle = '#fff1a8';
  for (let k = 0; k < 12; k++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(-3 * u, -14 * u); c.lineTo(3 * u, -14 * u); c.lineTo(0, -48 * u); c.closePath(); c.fill(); }
  c.restore();
  clover(c, 0, -24 * u, 13 * u, '#4cc23f', '#1f5a1a');
  const ink = '#2a1206';
  c.lineJoin = 'round';
  // the hill
  c.fillStyle = '#6cbf3c'; c.strokeStyle = ink; c.lineWidth = 1.6 * u;
  c.beginPath(); c.moveTo(-46 * u, 44 * u); c.quadraticCurveTo(0, 22 * u, 46 * u, 44 * u); c.closePath(); c.fill(); c.stroke();
  // the barn: a gambrel roof over a red body
  c.fillStyle = css(BARN);
  c.beginPath();
  c.moveTo(-26 * u, 38 * u); c.lineTo(-26 * u, 6 * u); c.lineTo(-20 * u, -6 * u); c.lineTo(0, -14 * u); c.lineTo(20 * u, -6 * u); c.lineTo(26 * u, 6 * u); c.lineTo(26 * u, 38 * u); c.closePath();
  c.fill(); c.stroke();
  c.strokeStyle = 'rgba(80,10,0,0.35)'; c.lineWidth = 1 * u;
  for (let x = -22; x < 26; x += 6) { c.beginPath(); c.moveTo(x * u, 4 * u); c.lineTo(x * u, 37 * u); c.stroke(); }
  // roof
  c.fillStyle = '#5a3a2a'; c.strokeStyle = ink; c.lineWidth = 1.6 * u;
  c.beginPath(); c.moveTo(-30 * u, 8 * u); c.lineTo(-22 * u, -8 * u); c.lineTo(0, -17 * u); c.lineTo(22 * u, -8 * u); c.lineTo(30 * u, 8 * u); c.lineTo(26 * u, 8 * u); c.lineTo(19 * u, -4 * u); c.lineTo(0, -11 * u); c.lineTo(-19 * u, -4 * u); c.lineTo(-26 * u, 8 * u); c.closePath(); c.fill(); c.stroke();
  // the loft window and the big doors with their white X
  c.fillStyle = '#fbf6ea';
  c.beginPath(); c.rect(-5 * u, -4 * u, 10 * u, 8 * u); c.fill(); c.stroke();
  c.fillStyle = '#3a1a0c'; c.fillRect(-3.5 * u, -2.5 * u, 7 * u, 5 * u);
  c.fillStyle = css(shade(BARN, -0.12));
  c.beginPath(); c.rect(-13 * u, 14 * u, 26 * u, 24 * u); c.fill();
  c.strokeStyle = '#fbf6ea'; c.lineWidth = 2.4 * u;
  c.strokeRect(-13 * u, 14 * u, 26 * u, 24 * u);
  c.beginPath(); c.moveTo(0, 14 * u); c.lineTo(0, 38 * u); c.stroke();
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 13 * u, 14 * u); c.lineTo(0, 38 * u); c.moveTo(s * 13 * u, 38 * u); c.lineTo(0, 14 * u); c.stroke(); }
  c.strokeStyle = ink; c.lineWidth = 1.2 * u; c.strokeRect(-13 * u, 14 * u, 26 * u, 24 * u);
  // white trim on the corners
  c.strokeStyle = '#fbf6ea'; c.lineWidth = 2 * u;
  c.beginPath(); c.moveTo(-25 * u, 8 * u); c.lineTo(-25 * u, 37 * u); c.moveTo(25 * u, 8 * u); c.lineTo(25 * u, 37 * u); c.stroke();
  c.restore();
}

// ------------------------------------------------------------------ the theme

/** The panels on the plank board (shop, building, market, land), their tiles, and the ledger cards. */
export const PANEL = { w: 1140, h: 640 };
export const TILE = { w: 168, h: 214, gap: 12, cols: 6 };
export const CONFIRM = { w: 700, h: 420 };

/**
 * The HUD chips (and the pause button): a barn-board plaque, one plank of the farm's brown wood
 * laid along the chip with its grain, the barn's white trim set in round it and a nail head in
 * each end. The nails sit in the end caps; plank, grain and trim run plain in between.
 */
const HUD_SKIN: HudSkin = {
  pad: 10,
  font: GRANDSTANDER,
  weight: '700',
  text: '#fffbe6',
  caption: '#ffe27a',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const R = Math.min(14, h * 0.28);
    const at = (i: number) => { const p = new Path2D(); p.roundRect(i, i, w - i * 2, h - i * 2, Math.max(3, R - i)); return p; };
    const outer = at(0);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 8; c.shadowOffsetY = 4;
    c.fillStyle = '#000'; c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    planks(c, 0, 0, w, h, shade(WOOD, -0.08), rng(Math.round(h * 5)), false, h);
    const gl = c.createLinearGradient(0, 0, 0, h);
    gl.addColorStop(0, 'rgba(255,240,210,0.16)'); gl.addColorStop(0.5, 'rgba(255,240,210,0)'); gl.addColorStop(1, 'rgba(0,0,0,0.22)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,248,224,0.85)'; c.stroke(at(4));
    c.lineWidth = 2; c.strokeStyle = 'rgba(30,12,4,0.85)'; c.stroke(outer);
    nail(c, 10, h / 2, 2.6);
    nail(c, w - 10, h / 2, 2.6);
    c.restore();
  },
};

export const FARM_THEME: MenuTheme = {
  font: GRANDSTANDER,
  // the in-game text in the theme face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: BARN, secondary: MEADOW, board: WOOD, trim: SUN,
    label: '#ffffff', labelStroke: LABEL_STROKE, muted: '#efe2c4', accent: '#ffe27a',
    heading: '#c8402e', body: PAPER_INK, icon: 0xffffff, shade: 0x1a2a10,
  },
  logo: {
    fill: ['#fffbe6', '#fff07a', '#ffc531', '#f08a1c'],
    outline: '#3a1e0c',
    rim: '#fff8e0',
    depth: '#7a3a12',
    size: 150,
    emblem: { draw: barnEmblem, size: 240, overlap: 0.22 },
  },
  skin: barnSkin,
  frame: { border: FENCE_BORDER, notes: ledgerCard, vignette: 0.45, dim: 0.3 },
  overlays: {
    lose: '#c8402e',
    win: '#ffcf3f',
    adColor: MEADOW,
  },
  cards: [{ w: CONFIRM.w, h: CONFIRM.h }],
  hud: HUD_SKIN,
};
