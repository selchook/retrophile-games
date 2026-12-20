// Archery's menu theme (src/core/menu-theme.ts): MedievalSharp, a greenwood archery tournament on
// a sunny range. The buttons are tournament banners: felt in the target's red (PLAY) or the
// forest's green, stitched round the edge, set in a frame of bow-wood with a gold braid along the
// foot; the switches sit in a dark felt slot. A string of bunting in the target's colours hangs
// round the screen with a little target in each corner, the how-to is the tournament score card
// on parchment with an arrow pinned through its corner, and a target with three arrows in it (one
// in the gold) stands behind the gold logo. Every piece is painted once on a canvas under the
// Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { MEDIEVALSHARP } from '@core/fonts/medievalsharp';
import { RING_COLORS } from './art';

const RED = 0xc8321f, GREEN = 0x2f6b3a, FELT = 0x1d3a24, GOLD = 0xffd23f, WOOD = 0x8a5a2b;
const INK = '#2a1608';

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

/** A ten-ring target face of radius r at (x, y), with a wooden rim. */
export function targetFace(c: CanvasRenderingContext2D, x: number, y: number, r: number, shadow = true): void {
  c.save();
  if (shadow) { c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = r * 0.3; c.shadowOffsetY = r * 0.12; }
  c.fillStyle = rgba(WOOD); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.restore();
  const inner = r * 0.93;
  for (let k = 0; k < 10; k++) {
    const rr = inner - (k * inner) / 10;
    c.fillStyle = rgba(RING_COLORS[k]); c.beginPath(); c.arc(x, y, rr, 0, Math.PI * 2); c.fill();
    c.lineWidth = Math.max(0.6, r * 0.012); c.strokeStyle = k === 2 || k === 3 ? 'rgba(140,140,140,0.6)' : 'rgba(0,0,0,0.35)'; c.stroke();
  }
  // the X ring and a soft sheen
  c.lineWidth = Math.max(0.6, r * 0.012); c.strokeStyle = 'rgba(0,0,0,0.45)';
  c.beginPath(); c.arc(x, y, inner / 20, 0, Math.PI * 2); c.stroke();
  const g = c.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.05, x, y, r);
  g.addColorStop(0, 'rgba(255,255,255,0.35)'); g.addColorStop(0.5, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, inner, 0, Math.PI * 2); c.fill();
}

/**
 * An arrow stuck at (x, y) flying in along `ang` (radians, 0 = from the left): the shaft and the
 * fletching stand out behind the point, `len` long.
 */
function stuckArrow(c: CanvasRenderingContext2D, x: number, y: number, ang: number, len: number, u: number): void {
  c.save();
  c.translate(x, y); c.rotate(ang);
  c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 3 * u; c.shadowOffsetY = 2 * u;
  c.lineCap = 'round';
  c.strokeStyle = '#4a2608'; c.lineWidth = 4.2 * u; c.beginPath(); c.moveTo(-len, 0); c.lineTo(0, 0); c.stroke();
  c.shadowColor = 'transparent';
  c.strokeStyle = '#c08546'; c.lineWidth = 2.2 * u; c.beginPath(); c.moveTo(-len, 0); c.lineTo(-2 * u, 0); c.stroke();
  // fletching: two red vanes and a white cock feather, a nock
  const f = (dy: number, col: string) => {
    c.fillStyle = col;
    c.beginPath(); c.moveTo(-len + 2 * u, 0); c.lineTo(-len - 3 * u, dy * 7 * u); c.lineTo(-len + 15 * u, dy * 2 * u); c.lineTo(-len + 18 * u, 0); c.closePath(); c.fill();
  };
  f(-1, '#ec3013'); f(1, '#c22810');
  c.fillStyle = '#ffffff'; c.fillRect(-len + 16 * u, -1.6 * u, 3 * u, 3.2 * u);
  c.fillStyle = INK; c.fillRect(-len - 4 * u, -1.6 * u, 4 * u, 3.2 * u);
  c.restore();
}

// ------------------------------------------------------------------ the skin

/** A faint felt weave inside the current clip. */
function weave(c: CanvasRenderingContext2D, w: number, h: number, r: () => number, a: number): void {
  for (let i = 0; i < Math.min(1400, (w * h) / 30); i++) {
    c.fillStyle = r() < 0.5 ? `rgba(0,0,0,${0.09 * a})` : `rgba(255,255,255,${0.07 * a})`;
    c.fillRect(r() * w, r() * h, 1 + r() * 2.5, 1);
  }
}

/**
 * The tournament banner: felt in the piece's colour (PLAY the target's red, the rest the forest
 * green) with a soft weave, a cream stitch round the edge and a gold braid along the foot, framed
 * in polished bow-wood. Hover glows gold, a press sinks it, the chosen switch segment has a gold
 * rim, a disabled piece is a faded grey-green. The track is a dark felt slot in a wooden rim; the
 * board a deep green felt panel.
 */
const bannerPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette, r = rng(o.seed);
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(h / 2, 16);
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i));
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const outer = shape(0);
  const wood = (path: Path2D) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(shadeColor(WOOD, 0.35))); g.addColorStop(0.5, rgba(WOOD)); g.addColorStop(1, rgba(shadeColor(WOOD, -0.4)));
    c.fillStyle = g; c.fill(path);
  };
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = sunk ? 6 : 16; c.shadowOffsetY = sunk ? 1 : 6;
    wood(outer);
    c.restore();
    const face = shape(sunk ? 4 : 6);
    c.fillStyle = rgba(sunk ? 0x10241a : FELT); c.fill(face);
    c.save(); c.clip(face);
    weave(c, w, h, r, 0.8);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(0,0,0,0.4)'); g.addColorStop(0.4, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,214,120,0.35)'; c.stroke(face);
    return;
  }
  const col = off ? 0x6a7a6a : o.color;
  c.save();
  c.translate(0, down ? 3 : 0);
  // drop shadow (a gold glow on hover) and the wooden frame
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.95) : 'rgba(10,20,8,0.55)';
  c.shadowBlur = down ? 4 : over ? 20 : 10;
  c.shadowOffsetY = down ? 1 : over ? 2 : 6;
  wood(outer);
  c.restore();
  // the grain of the frame
  c.save(); c.clip(outer);
  for (let i = 0; i < w / 8; i++) { c.fillStyle = 'rgba(60,30,8,0.22)'; c.fillRect(r() * w, r() * h, 14 + r() * 40, 1); }
  c.restore();
  const inset = round ? 4 : 5;
  const face = shape(inset);
  const body = c.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0 : 0.22)));
  body.addColorStop(0.6, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.32)));
  c.fillStyle = body; c.fill(face);
  c.save(); c.clip(face);
  weave(c, w, h, r, off ? 0.5 : 1);
  if (!round && !off) {
    // the gold braid along the foot
    c.fillStyle = rgba(shadeColor(GOLD, -0.25)); c.fillRect(0, h - inset - 9, w, 5);
    c.fillStyle = rgba(GOLD); for (let x = 0; x < w; x += 6) c.fillRect(x, h - inset - 9, 3, 5);
  }
  if (!down && !off) {
    const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.26)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.5);
  } else {
    const top = c.createLinearGradient(0, 0, 0, 14);
    top.addColorStop(0, 'rgba(0,0,0,0.4)'); top.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = top; c.fillRect(0, 0, w, 14);
  }
  c.restore();
  // the stitch round the edge
  if (!off) {
    c.save();
    c.setLineDash([5, 4]); c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,244,214,0.75)';
    c.stroke(shape(inset + 4));
    c.restore();
  }
  c.lineWidth = 2; c.strokeStyle = INK; c.stroke(face);
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.95); c.shadowBlur = over ? 14 : 8;
    c.lineWidth = over ? 4 : 3.5; c.strokeStyle = rgba(P.trim); c.stroke(shape(1.5));
    c.restore();
  }
  c.restore();
};

/** The tournament score card: parchment with burnt edges, ruled rows, end boxes, an arrow pinned through its corner. */
const scoreCard: NotesPainter = (c, w, h) => {
  const r = rng(Math.round(w * 5 + h));
  const shape = rounded(0, 0, w, h, 10);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 16; c.shadowOffsetY = 7;
  c.fillStyle = '#f3e4bf'; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.65);
  g.addColorStop(0, '#fbf1d6'); g.addColorStop(0.7, '#efdcae'); g.addColorStop(1, '#c9a66a');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0; i < (w * h) / 220; i++) { c.fillStyle = `rgba(120,80,30,${0.03 + r() * 0.05})`; c.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
  // ruled rows and the header rule in red ink
  c.strokeStyle = 'rgba(47,107,58,0.16)'; c.lineWidth = 1.2;
  for (let y = 46; y < h - 16; y += 30) { c.beginPath(); c.moveTo(22, y); c.lineTo(w - 22, y); c.stroke(); }
  c.strokeStyle = 'rgba(200,50,31,0.3)'; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(58, 12); c.lineTo(58, h - 12); c.stroke();
  // the ten end boxes along the foot, faint, and the ring colours down the margin
  const bw = Math.min(30, (w - 160) / 10);
  for (let i = 0; i < 10; i++) { c.strokeStyle = 'rgba(58,36,16,0.14)'; c.lineWidth = 1; c.strokeRect(w - 34 - (10 - i) * bw, h - 30, bw - 3, 18); }
  for (let i = 0; i < 5; i++) {
    const cols = [0xffd23f, 0xe8332a, 0x2f8fd8, 0x262626, 0xf4f4f4];
    c.fillStyle = rgba(cols[i], 0.7); c.beginPath(); c.arc(32, 30 + i * 22, 6, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(58,36,16,0.35)'; c.lineWidth = 1; c.stroke();
  }
  c.restore();
  c.lineWidth = 2.5; c.strokeStyle = 'rgba(90,52,16,0.85)'; c.stroke(shape);
  c.lineWidth = 1; c.strokeStyle = 'rgba(90,52,16,0.4)'; c.stroke(rounded(6, 6, w - 12, h - 12, 7));
  // an arrow pinned through the top-right corner
  stuckArrow(c, w - 26, 22, 0.42, 86, 1);
  c.fillStyle = 'rgba(60,30,8,0.55)'; c.beginPath(); c.arc(w - 26, 22, 3, 0, Math.PI * 2); c.fill();
};

/** Round the screen: a string of bunting in the target's colours on a rope; a little target in each corner. */
const BUNTING: BorderStyle = {
  thick: 22,
  inset: 4,
  edge(c, len, thick) {
    const cols = [0xffd23f, 0xe8332a, 0x2f8fd8, 0xf4f4f4, 0x262626];
    // the rope
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.4)'; c.shadowBlur = 3; c.shadowOffsetY = 1;
    c.strokeStyle = '#c9a26b'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(0, 5); c.lineTo(len, 5); c.stroke();
    c.restore();
    c.strokeStyle = 'rgba(90,52,16,0.6)'; c.lineWidth = 1; c.setLineDash([3, 3]);
    c.beginPath(); c.moveTo(0, 5); c.lineTo(len, 5); c.stroke();
    c.setLineDash([]);
    // the pennants
    const step = 34, pw = 22;
    for (let x = 18, k = 0; x < len - 16; x += step, k++) {
      c.save();
      c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 3; c.shadowOffsetY = 2;
      c.fillStyle = rgba(cols[k % cols.length]);
      c.beginPath(); c.moveTo(x - pw / 2, 5); c.lineTo(x + pw / 2, 5); c.lineTo(x, thick - 1); c.closePath(); c.fill();
      c.restore();
      c.fillStyle = 'rgba(255,255,255,0.25)';
      c.beginPath(); c.moveTo(x - pw / 2, 5); c.lineTo(x, 5); c.lineTo(x, thick - 1); c.closePath(); c.fill();
      c.lineWidth = 1; c.strokeStyle = 'rgba(40,20,8,0.45)';
      c.beginPath(); c.moveTo(x - pw / 2, 5); c.lineTo(x + pw / 2, 5); c.lineTo(x, thick - 1); c.closePath(); c.stroke();
    }
  },
  corner: {
    size: 46,
    inset: 0,
    draw(c, s) { targetFace(c, s / 2, s / 2, s * 0.42); },
  },
};

/** The emblem: a target with three arrows in it, one in the gold, sparkles round the bull. */
export function archeryEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  const cx = size * 0.56, cy = size * 0.5;
  const halo = c.createRadialGradient(cx, cy, 6 * u, cx, cy, 50 * u);
  halo.addColorStop(0, 'rgba(255,236,170,0.65)'); halo.addColorStop(1, 'rgba(255,236,170,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  // the stand's legs behind the face
  c.strokeStyle = rgba(shadeColor(WOOD, -0.2)); c.lineWidth = 4.5 * u; c.lineCap = 'round';
  c.beginPath(); c.moveTo(cx - 18 * u, cy + 44 * u); c.lineTo(cx - 4 * u, cy); c.stroke();
  c.beginPath(); c.moveTo(cx + 18 * u, cy + 44 * u); c.lineTo(cx + 4 * u, cy); c.stroke();
  targetFace(c, cx, cy, 34 * u);
  // three arrows: one in the gold, one in the red, one in the blue
  stuckArrow(c, cx + 9 * u, cy + 10 * u, 0.32, 44 * u, u);
  stuckArrow(c, cx - 2 * u, cy - 11 * u, -0.18, 50 * u, u);
  stuckArrow(c, cx + 1 * u, cy + 1 * u, 0.08, 56 * u, u);
  // sparkles round the bull
  c.fillStyle = '#fff6c8';
  for (const [x, y, s] of [[24, -26, 3.2], [30, 18, 2.4], [-28, 30, 2], [36, -6, 1.8]]) {
    c.save(); c.translate(cx + x * u, cy + y * u); c.rotate(Math.PI / 4);
    c.fillRect(-s * u, -s * 0.3 * u, s * 2 * u, s * 0.6 * u); c.fillRect(-s * 0.3 * u, -s * u, s * 0.6 * u, s * 2 * u);
    c.restore();
  }
}

/**
 * The HUD chips (and the pause button): a little tournament banner, the forest's dark felt in a
 * frame of bow-wood with a gold thread run along the felt's edge and a brass nail in each end of
 * the frame. Nails sit in the end caps; the felt, the wood and the thread run plain in between.
 */
const HUD_SKIN: HudSkin = {
  pad: 10,
  font: MEDIEVALSHARP,
  weight: 'normal',
  text: '#fff8e6',
  caption: '#ffd23f',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(h / 2, 16), fw = 6;
    const outer = rounded(0, 0, w, h, rad), face = rounded(fw, fw, w - fw * 2, h - fw * 2, Math.max(2, rad - fw));
    c.save();
    c.shadowColor = 'rgba(10,20,8,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 4;
    const wood = c.createLinearGradient(0, 0, 0, h);
    wood.addColorStop(0, rgba(shadeColor(WOOD, 0.35))); wood.addColorStop(0.5, rgba(WOOD)); wood.addColorStop(1, rgba(shadeColor(WOOD, -0.4)));
    c.fillStyle = wood; c.fill(outer);
    c.restore();
    const felt = c.createLinearGradient(0, 0, 0, h);
    felt.addColorStop(0, rgba(shadeColor(FELT, 0.18))); felt.addColorStop(1, rgba(shadeColor(FELT, -0.35)));
    c.fillStyle = felt; c.fill(face);
    c.save(); c.clip(face);
    const top = c.createLinearGradient(0, fw, 0, fw + 10);
    top.addColorStop(0, 'rgba(0,0,0,0.35)'); top.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = top; c.fillRect(0, 0, w, h);
    c.restore();
    c.lineWidth = 1.4; c.strokeStyle = 'rgba(255,210,63,0.6)'; c.stroke(rounded(fw + 3, fw + 3, w - fw * 2 - 6, h - fw * 2 - 6, Math.max(2, rad - fw - 3)));
    c.lineWidth = 2; c.strokeStyle = INK; c.stroke(outer);
    for (const x of [fw / 2, w - fw / 2]) {
      c.fillStyle = rgba(shadeColor(GOLD, -0.35)); c.beginPath(); c.arc(x, h / 2, 2.4, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fff1b0'; c.beginPath(); c.arc(x - 0.6, h / 2 - 0.6, 0.9, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  },
};

export const ARCHERY_THEME: MenuTheme = {
  font: MEDIEVALSHARP,
  fontScale: 1.02,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: RED, secondary: GREEN, board: FELT, trim: GOLD,
    label: '#fff8e6', labelStroke: INK, muted: '#d7e6c4', accent: '#ffd23f',
    heading: '#8a2a14', body: '#3a2410', icon: 0xfff8e6, shade: 0x0c1a10,
  },
  logo: {
    fill: ['#fff6c8', '#ffd23f', '#d99a1e'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#fffbe8',
    depth: '#5a3410',
    shadow: 'rgba(0,0,0,0.55)',
    size: 112,
    upper: true,
    lineHeight: 0.95,
    emblem: { draw: archeryEmblem, size: 210, overlap: 0.28 },
  },
  skin: bannerPainter,
  frame: { border: BUNTING, notes: scoreCard, vignette: 0.45, dim: 0.12 },
  overlays: { lose: '#a8241a', win: '#2a6e2e', titles: ['roundFail'] },
  hud: HUD_SKIN,
};

