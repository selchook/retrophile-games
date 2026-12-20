// Axe Throw's menu theme (src/core/menu-theme.ts): Sancreek, a lumberjack contest at night in the
// pines. The buttons are buffalo-check flannel (PLAY the lumberjack's red and black, the rest the
// forest's green and black) with a stitched seam and a leather tab; the switches sit in a dark bark
// slot. Logs run round the screen with their sawn ends in the corners, the how-to is chalked on a
// board of sanded pine planks with an axe bitten into its corner, and the spinning log with axes
// all round its rim and an apple on top stands behind the steel-and-ember logo. Every piece is
// painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { SANCREEK } from '@core/fonts/sancreek';

const RED = 0xb3261e, PINE = 0x2f5a34, BARK = 0x3a2412, WOOD = 0xd9a066, AMBER = 0xffb347;
const INK = '#1a0f08';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rng(seed: number): () => number {
  let s = (seed >>> 0) % 2147483647 || 1;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A sawn log end of radius r at (x, y): bark rim, pale wood, growth rings, a crack. */
export function logEnd(c: CanvasRenderingContext2D, x: number, y: number, r: number, shadow = true): void {
  c.save();
  if (shadow) { c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = r * 0.3; c.shadowOffsetY = r * 0.12; }
  c.fillStyle = '#4a2a12'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.restore();
  c.fillStyle = '#6b3d1c'; c.beginPath(); c.arc(x, y, r * 0.95, 0, Math.PI * 2); c.fill();
  const g = c.createRadialGradient(x - r * 0.2, y - r * 0.25, r * 0.1, x, y, r * 0.88);
  g.addColorStop(0, '#f0c48c'); g.addColorStop(1, rgba(WOOD));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 0.87, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(160,100,50,0.75)'; c.lineWidth = Math.max(0.8, r * 0.03);
  for (const k of [0.72, 0.56, 0.4, 0.25]) { c.beginPath(); c.arc(x + r * (0.87 - k) * 0.05, y, r * k, 0, Math.PI * 2); c.stroke(); }
  c.fillStyle = '#8b5a2b'; c.beginPath(); c.arc(x, y, r * 0.06, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(110,60,25,0.8)'; c.lineWidth = Math.max(0.8, r * 0.025);
  c.beginPath(); c.moveTo(x + r * 0.05, y - r * 0.85); c.lineTo(x + r * 0.1, y - r * 0.5); c.stroke();
}

/** A throwing axe, blade up, `len` long, its head at the top; drawn about the handle's foot (0, 0). */
function axe(c: CanvasRenderingContext2D, len: number, grey = false): void {
  const u = len / 190;
  c.save();
  c.scale(u, u);
  c.translate(-40, -190);
  c.fillStyle = grey ? '#5a4a3e' : '#5a3418'; c.fill(rounded(33, 40, 14, 150, 6));
  c.fillStyle = grey ? '#8a7a6e' : '#8b5a2b'; c.fill(rounded(35, 40, 8, 148, 4));
  c.fillStyle = '#2b1a10'; c.fillRect(32, 150, 16, 6); c.fillRect(32, 162, 16, 6); c.fillRect(32, 174, 16, 6);
  c.fillStyle = '#6c7380';
  c.beginPath(); c.moveTo(4, 6); c.lineTo(76, 6); c.lineTo(54, 58); c.lineTo(26, 58); c.closePath(); c.fill();
  c.fillStyle = grey ? '#a0a4ac' : '#c8ccd6';
  c.beginPath(); c.moveTo(6, 4); c.lineTo(74, 4); c.lineTo(56, 46); c.lineTo(24, 46); c.closePath(); c.fill();
  c.fillStyle = '#ffffff'; c.fillRect(6, 2, 68, 6);
  c.fillStyle = '#3a3f48'; c.fillRect(32, 34, 16, 18);
  c.restore();
}

// ------------------------------------------------------------------ the skin

/** Buffalo check: the face colour crossed with black bands, both ways, and a fine weave. */
function plaid(c: CanvasRenderingContext2D, w: number, h: number, col: number, cell: number, r: () => number): void {
  c.fillStyle = rgba(col); c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(10,6,4,0.42)';
  for (let x = 0; x < w; x += cell * 2) c.fillRect(x, 0, cell, h);
  for (let y = 0; y < h; y += cell * 2) c.fillRect(0, y, w, cell);
  for (let i = 0; i < Math.min(1500, (w * h) / 26); i++) {
    c.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.07)';
    c.fillRect(r() * w, r() * h, r() < 0.5 ? 3 : 1, r() < 0.5 ? 1 : 3);
  }
}

/**
 * The flannel patch: buffalo check in the piece's colour (PLAY the lumberjack red, the rest the
 * pine green), a cream stitched seam, a leather tab riveted on the left end and a soft sheen. Hover
 * glows lantern amber, a press sinks it, the chosen switch segment has an amber rim, a disabled
 * piece is grey wool. The track is a dark bark slot; the board a plank of charred pine.
 */
const flannelPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette, r = rng(o.seed);
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(h / 2, 14);
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i));
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const outer = shape(0);
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = sunk ? 6 : 16; c.shadowOffsetY = sunk ? 1 : 6;
    c.fillStyle = rgba(sunk ? 0x140c06 : BARK); c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    // bark grooves
    for (let x = 0; x < w; x += 7 + r() * 9) { c.fillStyle = `rgba(0,0,0,${0.15 + r() * 0.2})`; c.fillRect(x, 0, 2 + r() * 2, h); }
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sunk ? 'rgba(0,0,0,0.5)' : 'rgba(255,190,120,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0.25)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = sunk ? 'rgba(255,200,140,0.18)' : rgba(AMBER, 0.45); c.stroke(shape(1));
    return;
  }
  const col = off ? 0x5a5550 : o.color;
  c.save();
  c.translate(0, down ? 3 : 0);
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.95) : 'rgba(0,0,0,0.6)';
  c.shadowBlur = down ? 4 : over ? 20 : 10;
  c.shadowOffsetY = down ? 1 : over ? 2 : 6;
  c.fillStyle = INK; c.fill(outer);
  c.restore();
  const face = shape(2.5);
  c.save(); c.clip(face);
  plaid(c, w, h, down ? shadeColor(col, -0.12) : col, Math.max(8, Math.round(h / 5)), r);
  const sh = c.createLinearGradient(0, 0, 0, h);
  sh.addColorStop(0, down ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.22)'); sh.addColorStop(0.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.3)');
  c.fillStyle = sh; c.fillRect(0, 0, w, h);
  c.restore();
  if (!off) {
    c.save();
    c.setLineDash([6, 4]); c.lineWidth = 1.8; c.strokeStyle = 'rgba(255,240,210,0.8)';
    c.stroke(shape(7));
    c.restore();
    if (!round && w > 120) {
      // a leather tab with two rivets on the left end
      const tx = 10, tw = Math.min(22, h * 0.32);
      c.fillStyle = '#7a4a22'; c.fill(rounded(tx, h * 0.28, tw, h * 0.44, 4));
      c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(tx + 2, h * 0.28 + 2, tw - 4, 3);
      c.fillStyle = '#e8d0a0';
      for (const yy of [0.38, 0.62]) { c.beginPath(); c.arc(tx + tw / 2, h * yy, 2.2, 0, Math.PI * 2); c.fill(); }
    }
  }
  c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(shape(1.25));
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.95); c.shadowBlur = over ? 14 : 8;
    c.lineWidth = over ? 4 : 3.5; c.strokeStyle = rgba(P.trim); c.stroke(shape(1.5));
    c.restore();
  }
  c.restore();
};

/** The chalk board of sanded pine planks: knots and grain, nail heads, an axe bitten into the corner. */
const pineBoard: NotesPainter = (c, w, h) => {
  const r = rng(Math.round(w * 3 + h * 7));
  const shape = rounded(0, 0, w, h, 8);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 18; c.shadowOffsetY = 8;
  c.fillStyle = '#e2b77a'; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const plank = 46;
  for (let y = 0, k = 0; y < h; y += plank, k++) {
    const g = c.createLinearGradient(0, y, 0, y + plank);
    const base = k % 2 ? 0xe6bd82 : 0xf0cb92;
    g.addColorStop(0, rgba(shadeColor(base, 0.08))); g.addColorStop(1, rgba(shadeColor(base, -0.08)));
    c.fillStyle = g; c.fillRect(0, y, w, plank);
    for (let i = 0; i < w / 18; i++) {
      c.strokeStyle = `rgba(150,90,40,${0.12 + r() * 0.12})`; c.lineWidth = 1;
      const yy = y + 4 + r() * (plank - 8), x0 = r() * w;
      c.beginPath(); c.moveTo(x0, yy); c.bezierCurveTo(x0 + 40, yy - 2, x0 + 80, yy + 2, x0 + 120 + r() * 80, yy); c.stroke();
    }
    if (r() < 0.8) {
      const kx = 40 + r() * (w - 80), ky = y + plank / 2;
      c.fillStyle = 'rgba(140,80,30,0.35)'; c.beginPath(); c.ellipse(kx, ky, 9, 5, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(140,80,30,0.25)'; c.beginPath(); c.ellipse(kx, ky, 16, 9, 0, 0, Math.PI * 2); c.stroke();
    }
    c.fillStyle = 'rgba(80,40,10,0.45)'; c.fillRect(0, y + plank - 2, w, 2);
    // nail heads at both ends
    for (const nx of [16, w - 16]) {
      c.fillStyle = '#5a5f68'; c.beginPath(); c.arc(nx, y + plank / 2, 3.2, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.arc(nx - 1, y + plank / 2 - 1, 1.2, 0, Math.PI * 2); c.fill();
    }
  }
  c.restore();
  c.lineWidth = 3; c.strokeStyle = 'rgba(70,36,12,0.9)'; c.stroke(shape);
  // an axe bitten into the top-right corner
  c.save();
  c.translate(w - 34, 30); c.rotate(-0.75);
  c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 5; c.shadowOffsetY = 3;
  c.translate(0, 70);
  axe(c, 100);
  c.restore();
};

/** Round the screen: logs with their bark, sawn ends in the corners. */
const LOGS: BorderStyle = {
  thick: 20,
  inset: 2,
  edge(c, len, thick) {
    const r = rng(len * 3);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 5; c.shadowOffsetY = 2;
    const g = c.createLinearGradient(0, 0, 0, thick);
    g.addColorStop(0, '#8a5a30'); g.addColorStop(0.45, '#6b3d1c'); g.addColorStop(1, '#3a2010');
    c.fillStyle = g; c.fill(rounded(0, 1, len, thick - 2, thick / 2));
    c.restore();
    c.save(); c.clip(rounded(0, 1, len, thick - 2, thick / 2));
    for (let x = 0; x < len; x += 4 + r() * 10) {
      c.fillStyle = `rgba(20,10,4,${0.2 + r() * 0.25})`;
      c.fillRect(x, 2 + r() * 4, 10 + r() * 30, 1.5);
      c.fillRect(x + 6, thick - 6 - r() * 4, 8 + r() * 24, 1.5);
    }
    c.fillStyle = 'rgba(255,220,170,0.18)'; c.fillRect(0, 3, len, 2);
    c.restore();
  },
  corner: {
    size: 46,
    inset: 0,
    draw(c, s) { logEnd(c, s / 2, s / 2, s * 0.44); },
  },
};

/** The emblem: the log spinning with axes all round its rim, an apple on top, motion arcs. */
export function axeEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  const cx = size / 2, cy = size * 0.5;
  const halo = c.createRadialGradient(cx, cy, 6 * u, cx, cy, 50 * u);
  halo.addColorStop(0, 'rgba(255,179,71,0.55)'); halo.addColorStop(1, 'rgba(255,179,71,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  // motion arcs
  c.strokeStyle = 'rgba(255,240,210,0.65)'; c.lineCap = 'round';
  for (const [a0, a1, rr, lw] of [[-2.6, -1.9, 44, 2.6], [0.4, 1.1, 44, 2.6], [-2.4, -2.0, 48, 1.6], [0.6, 1.0, 48, 1.6]]) {
    c.lineWidth = lw * u; c.beginPath(); c.arc(cx, cy, rr * u, a0, a1); c.stroke();
  }
  // axes round the rim, blades bitten into the log, handles out (as they stick in play)
  const LR = 22;
  for (const a of [0.35, 1.75, 2.75, 3.85, 5.2]) {
    c.save();
    c.translate(cx + Math.cos(a) * (LR + 22) * u, cy + Math.sin(a) * (LR + 22) * u);
    c.rotate(a - Math.PI / 2);
    axe(c, 28 * u, a === 2.75);
    c.restore();
  }
  logEnd(c, cx, cy, LR * u);
  // the apple on top
  const ax = cx + 2 * u, ay = cy - 28 * u;
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.4)'; c.shadowBlur = 3 * u; c.shadowOffsetY = 1.5 * u;
  c.fillStyle = '#d62828'; c.beginPath(); c.arc(ax, ay, 7.5 * u, 0, Math.PI * 2); c.fill();
  c.restore();
  c.fillStyle = '#ff8a80'; c.beginPath(); c.arc(ax - 2.6 * u, ay - 2.6 * u, 2 * u, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#5a3418'; c.fillRect(ax - 0.6 * u, ay - 11.5 * u, 1.4 * u, 5 * u);
  c.fillStyle = '#4caf50'; c.beginPath(); c.ellipse(ax + 3.4 * u, ay - 9.5 * u, 3.4 * u, 1.7 * u, -0.4, 0, Math.PI * 2); c.fill();
}

/**
 * The HUD chips (and the pause button): a plaque of dark bark-stained wood with grain running
 * along it, a sanded pine rim, an ember line along the foot and a steel nail in each end. Nails
 * sit in the end caps; the grain lines run the whole length, so the middle stays a plain run.
 */
const HUD_SKIN: HudSkin = {
  pad: 10,
  // the readouts stay in the house face: Sancreek's 1 reads as a Roman I
  text: '#fff6e6',
  caption: '#ffb347',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(h / 2, 14), rim = 4;
    const outer = rounded(0, 0, w, h, rad), face = rounded(rim, rim, w - rim * 2, h - rim * 2, Math.max(2, rad - rim));
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 4;
    const pine = c.createLinearGradient(0, 0, 0, h);
    pine.addColorStop(0, rgba(shadeColor(WOOD, 0.25))); pine.addColorStop(1, rgba(shadeColor(WOOD, -0.35)));
    c.fillStyle = pine; c.fill(outer);
    c.restore();
    const body = c.createLinearGradient(0, 0, 0, h);
    body.addColorStop(0, rgba(shadeColor(BARK, 0.12), 0.97)); body.addColorStop(1, rgba(shadeColor(BARK, -0.45), 0.97));
    c.fillStyle = body; c.fill(face);
    c.save(); c.clip(face);
    const r = rng(Math.round(h * 13));
    for (let y = rim + 3; y < h - rim; y += 3 + r() * 4) { c.fillStyle = `rgba(0,0,0,${0.12 + r() * 0.16})`; c.fillRect(0, y, w, 1); }
    c.fillStyle = rgba(AMBER, 0.55); c.fillRect(0, h - rim - 3, w, 2);
    c.restore();
    c.lineWidth = 1; c.strokeStyle = 'rgba(255,220,170,0.35)'; c.stroke(rounded(rim + 0.5, rim + 0.5, w - rim * 2 - 1, h - rim * 2 - 1, Math.max(2, rad - rim)));
    c.lineWidth = 2; c.strokeStyle = INK; c.stroke(outer);
    for (const x of [rim + 6, w - rim - 6]) {
      c.fillStyle = '#5c6068'; c.beginPath(); c.arc(x, h / 2, 2.6, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#c8ccd4'; c.beginPath(); c.arc(x - 0.7, h / 2 - 0.7, 1.1, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  },
};

export const AXE_THEME: MenuTheme = {
  font: SANCREEK,
  fontScale: 0.96,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: RED, secondary: PINE, board: BARK, trim: AMBER,
    label: '#fff6e6', labelStroke: INK, muted: '#d8c8a8', accent: '#ffb347',
    heading: '#8a1f14', body: '#3a2410', icon: 0xfff6e6, shade: 0x070b08,
  },
  logo: {
    fill: ['#ffffff', '#dfe3ea', '#9aa2b0', '#6c7380'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#ffb347',
    depth: '#5a2a10',
    shadow: 'rgba(255,140,40,0.45)',
    size: 104,
    upper: true,
    lineHeight: 1.0,
    emblem: { draw: axeEmblem, size: 230, overlap: 0.26 },
  },
  skin: flannelPainter,
  frame: { border: LOGS, notes: pineBoard, vignette: 0.5, dim: 0.15 },
  overlays: { lose: '#9a1c12', win: '#2a6a2a' },
  hud: HUD_SKIN,
};
