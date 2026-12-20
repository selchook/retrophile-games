// Rope Swing's menu theme (src/core/menu-theme.ts): climbing gear in the game's cave, in Sancreek,
// a poster face with a touch of the frontier. PLAY is a gold plate the colour of the game's coins,
// lashed at both ends with the hero's rope; the other buttons are slabs of the pale ceiling rock
// (the Kenney tile's blue-grey with its block seams), one rope lashing at the left end. Hover
// glows in coin gold and a press sinks the slab. A twisted rope runs round the screen with the
// rope's iron hook ring in each corner, the how-to is a dark cave slate lashed to the wall with
// rope, and the emblem is a swing: a chunk of ceiling, the hooked rope and the arc of coins it
// flies along. Every piece is painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type HudSkin, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';
import { SANCREEK } from '@core/fonts/sancreek';

const GOLD = 0xffcc00, ROCK = 0xacc0c1, ROCK_DK = 0x869595, ROPE = 0xc8925a, ROPE_DK = 0x4a2c12, CAVE = 0x2b2622, SLATE = 0x343c3e;
const IRON = 0x9aa3ad, IRON_DK = 0x4a4f56, GRASS = 0x80be1f;
const INK = '#2a1a0c';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/**
 * A rope band across (x, y)–(x + w, y + h): a dark core under slanted twists of light rope, the
 * look of the game's two-tone rope up close. Vertical when `w` < `h`.
 */
function ropeBand(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const vert = h > w, th = vert ? w : h, len = vert ? h : w;
  c.save();
  c.translate(x, y);
  if (vert) { c.translate(w, 0); c.rotate(Math.PI / 2); }
  c.fillStyle = rgba(ROPE_DK); c.fill(rounded(0, 0, len, th, th / 2));
  c.save(); c.clip(rounded(0, 0, len, th, th / 2));
  const step = th * 0.62;
  for (let s = -th; s < len + th; s += step) {
    const g = c.createLinearGradient(s, 0, s + step * 0.5, th);
    g.addColorStop(0, rgba(shadeColor(ROPE, 0.3))); g.addColorStop(1, rgba(shadeColor(ROPE, -0.12)));
    c.fillStyle = g;
    c.beginPath(); c.moveTo(s, 0); c.lineTo(s + step * 0.82, 0); c.lineTo(s + step * 0.82 + th * 0.55, th); c.lineTo(s + th * 0.55, th); c.closePath(); c.fill();
  }
  const sh = c.createLinearGradient(0, 0, 0, th);
  sh.addColorStop(0, 'rgba(255,240,210,0.28)'); sh.addColorStop(0.45, 'rgba(255,240,210,0)'); sh.addColorStop(1, 'rgba(30,15,0,0.35)');
  c.fillStyle = sh; c.fillRect(0, 0, len, th);
  c.restore();
  c.restore();
}

/** The rope's anchor: the iron ring the hook bites with, a bolt in its middle. */
function hookRing(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = r * 0.5; c.shadowOffsetY = r * 0.18;
  c.fillStyle = rgba(IRON); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.restore();
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#e6ebef'); g.addColorStop(1, rgba(IRON));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = rgba(IRON_DK); c.beginPath(); c.arc(x, y, r * 0.45, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.4)'; c.beginPath(); c.arc(x - r * 0.12, y - r * 0.12, r * 0.16, 0, Math.PI * 2); c.fill();
  c.lineWidth = Math.max(1, r * 0.12); c.strokeStyle = rgba(IRON_DK); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
}

/** One of the game's coins, face on: a gold disc, a sunk ring and a shine. */
function coin(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = r * 0.4; c.shadowOffsetY = r * 0.15;
  c.fillStyle = '#caa000'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.restore();
  c.fillStyle = rgba(GOLD); c.beginPath(); c.arc(x, y, r * 0.86, 0, Math.PI * 2); c.fill();
  c.lineWidth = Math.max(1, r * 0.12); c.strokeStyle = '#e4b701'; c.beginPath(); c.arc(x, y, r * 0.58, 0, Math.PI * 2); c.stroke();
  c.fillStyle = '#fee481'; c.beginPath(); c.ellipse(x - r * 0.3, y - r * 0.32, r * 0.22, r * 0.12, -0.6, 0, Math.PI * 2); c.fill();
  c.lineWidth = Math.max(1, r * 0.1); c.strokeStyle = INK; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
}

/** The ceiling rock's block seams: staggered rows of short joints in a darker shade. */
function seams(c: CanvasRenderingContext2D, w: number, h: number, col: number, row: number): void {
  c.strokeStyle = rgba(shadeColor(col, -0.2), 0.8); c.lineWidth = 2;
  for (let y = row, i = 0; y < h; y += row, i++) {
    c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke();
    for (let x = (i % 2 ? row : 0) + row * 0.5; x < w; x += row * 2) { c.beginPath(); c.moveTo(x, y - row); c.lineTo(x, y); c.stroke(); }
  }
  c.strokeStyle = rgba(shadeColor(col, 0.25), 0.7); c.lineWidth = 1.5;
  for (let y = row + 2; y < h; y += row) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
}

// ------------------------------------------------------------------ the skin

/**
 * A coin-gold face (PLAY, the gold knob) is a gold plate, rimmed like a coin and lashed with rope
 * at both ends. Any other face is a slab of the ceiling rock in its colour with its block seams and
 * a rope lashing at the left end (a round knob or a small square plate goes without). Hover glows
 * in gold, a press sinks the slab, the chosen switch segment wears a gold rim, a disabled slab is
 * dull grey. The track is a dark cave slot; the board dark cave rock edged in rope.
 */
const gearPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(16, h * 0.28);
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i));
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const outer = shape(0);
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = sunk ? 4 : 14; c.shadowOffsetY = sunk ? 1 : 5;
    c.fillStyle = rgba(sunk ? 0x1c1916 : CAVE); c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    seams(c, w, h, sunk ? 0x1c1916 : CAVE, 22);
    if (sunk) { const g = c.createLinearGradient(0, 0, 0, 12); g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, 12); }
    c.restore();
    if (!sunk && w > 60 && h > 40) { ropeBand(c, 6, 3, w - 12, 9); }
    c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(outer);
    return;
  }
  const goldFace = o.color === P.primary;
  const col = off ? 0x8c8f90 : o.color;
  c.save();
  c.translate(0, down ? 3 : 0);
  c.save();
  c.shadowColor = over ? rgba(GOLD, 0.95) : 'rgba(10,6,2,0.55)';
  c.shadowBlur = down ? 3 : over ? 22 : 10;
  c.shadowOffsetY = down ? 1 : 5;
  c.fillStyle = rgba(shadeColor(col, -0.5)); c.fill(outer);
  c.restore();
  c.fillStyle = rgba(shadeColor(col, -0.45)); c.fill(outer);
  const face = shape(3);
  c.save(); c.clip(face);
  const body = c.createLinearGradient(0, 0, 0, h);
  if (goldFace && !off) {
    body.addColorStop(0, '#fff2a8'); body.addColorStop(0.35, rgba(GOLD)); body.addColorStop(1, '#d99a00');
    c.fillStyle = body; c.fillRect(0, 0, w, h);
    // a coin's sunk rim inside the edge, and a sheen across
    c.strokeStyle = '#c78f00'; c.lineWidth = 3; c.stroke(rounded(9, 9, w - 18, h - 18, Math.max(2, rad - 7)));
    c.strokeStyle = 'rgba(255,250,215,0.85)'; c.lineWidth = 1.5; c.stroke(rounded(11, 11, w - 22, h - 22, Math.max(2, rad - 9)));
    if (!down) {
      const sh = c.createLinearGradient(0, 0, w, h);
      sh.addColorStop(0.18, 'rgba(255,255,255,0)'); sh.addColorStop(0.28, 'rgba(255,255,255,0.35)'); sh.addColorStop(0.36, 'rgba(255,255,255,0)');
      c.fillStyle = sh; c.fillRect(0, 0, w, h);
    }
  } else {
    body.addColorStop(0, rgba(shadeColor(col, 0.14))); body.addColorStop(1, rgba(shadeColor(col, -0.14)));
    c.fillStyle = body; c.fillRect(0, 0, w, h);
    if (!off) seams(c, w, h, col, Math.max(16, Math.min(24, h * 0.34)));
    c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(0, 0, w, Math.max(3, h * 0.08));
  }
  if (down) { const g = c.createLinearGradient(0, 0, 0, 14); g.addColorStop(0, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, 14); }
  c.restore();
  c.lineWidth = 2.5; c.strokeStyle = goldFace && !off ? '#7a4a00' : INK; c.stroke(outer);
  // the rope lashings: both ends of a wide gold plate, the left end of a wide slab
  if (!round && kind === 'button' && w >= 120 && !off) {
    const bw = Math.min(20, w * 0.07);
    ropeBand(c, 18, -3, bw, h + 6);
    if (goldFace) ropeBand(c, w - 18 - bw, -3, bw, h + 6);
  }
  if (on || over) {
    c.save();
    c.shadowColor = rgba(GOLD, 0.95); c.shadowBlur = over ? 14 : 8;
    c.lineWidth = over ? 4 : 3.5; c.strokeStyle = rgba(P.trim); c.stroke(shape(1.5));
    c.restore();
  }
  c.restore();
};

/** The how-to card and the pause and result cards: a dark cave slate, lashed to the wall with rope. */
const slate: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 14);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 18; c.shadowOffsetY = 8;
  c.fillStyle = rgba(shadeColor(SLATE, -0.4)); c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, rgba(shadeColor(SLATE, 0.12))); g.addColorStop(1, rgba(shadeColor(SLATE, -0.18)));
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  // faint chisel strokes and a grain of lighter stone
  c.strokeStyle = 'rgba(172,192,193,0.08)'; c.lineWidth = 2;
  for (let i = 0; i < Math.ceil(w / 90); i++) {
    const x = i * 90 + ((i * 37) % 30);
    c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 40, h); c.stroke();
  }
  c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(0, 0, w, 3);
  c.restore();
  c.lineWidth = 3; c.strokeStyle = rgba(ROCK_DK, 0.9); c.stroke(rounded(3, 3, w - 6, h - 6, 12));
  c.lineWidth = 2; c.strokeStyle = INK; c.stroke(shape);
  // rope lashed round the top corners, held by hook rings
  const L = Math.min(70, h * 0.55);
  for (const right of [false, true]) {
    c.save();
    if (right) { c.translate(w, 0); c.scale(-1, 1); }
    c.save(); c.translate(0, L); c.rotate(-Math.PI / 4);
    ropeBand(c, 3, -5, L * Math.SQRT2 - 6, 10);
    c.restore();
    hookRing(c, 16, 16, 8);
    c.restore();
  }
};

/** Round the screen: a twisted rope, the hook ring in each corner. */
const ROPE_FRAME: BorderStyle = {
  thick: 13,
  inset: 7,
  edge(c, len, thick) {
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 4; c.shadowOffsetY = 2;
    ropeBand(c, 0, 1, len, thick - 2);
    c.restore();
  },
  corner: {
    size: 40,
    inset: 3,
    draw(c, s) {
      hookRing(c, s / 2, s / 2, s * 0.34);
    },
  },
};

/** The emblem: a swing. A chunk of the ceiling, the rope hooked under it and the arc of coins. */
export function ropeEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 0, 6 * u, 0, 0, 50 * u);
  halo.addColorStop(0, 'rgba(255,240,190,0.7)'); halo.addColorStop(1, 'rgba(255,240,190,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  // the ceiling chunk with its orange edge row, as in the game's tiles
  const rock = rounded(-30 * u, -46 * u, 60 * u, 22 * u, 5 * u);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.4)'; c.shadowBlur = 5 * u; c.shadowOffsetY = 3 * u;
  c.fillStyle = rgba(ROCK); c.fill(rock);
  c.restore();
  c.save(); c.clip(rock);
  c.translate(-30 * u, -46 * u); seams(c, 60 * u, 22 * u, ROCK, 8 * u);
  c.fillStyle = '#e86a17'; c.fillRect(0, 17 * u, 60 * u, 5 * u);
  c.fillStyle = '#fca66c'; c.fillRect(0, 17 * u, 60 * u, 1.5 * u);
  c.restore();
  c.lineWidth = 1.8 * u; c.strokeStyle = INK; c.stroke(rock);
  // the swing's arc, dotted, with coins along it
  c.setLineDash([3 * u, 5 * u]); c.lineWidth = 2 * u; c.strokeStyle = 'rgba(255,255,255,0.85)';
  c.beginPath(); c.arc(0, -24 * u, 56 * u, Math.PI * 0.2, Math.PI * 0.8); c.stroke();
  c.setLineDash([]);
  for (const a of [0.28, 0.5, 0.72]) coin(c, Math.cos(Math.PI * a) * 56 * u, -24 * u + Math.sin(Math.PI * a) * 56 * u, 7 * u);
  // the rope from the hook down to its knot, swung forward
  const kx = -26 * u, ky = 22 * u;
  c.save(); c.translate(0, -24 * u); c.rotate(Math.atan2(kx, -(ky + 24 * u)) + Math.PI);
  ropeBand(c, -3.2 * u, 0, 6.4 * u, Math.hypot(kx, ky + 24 * u));
  c.restore();
  hookRing(c, 0, -22 * u, 6 * u);
  // the grip: a knot at the rope's end
  c.fillStyle = rgba(ROPE); c.beginPath(); c.arc(kx, ky, 5.5 * u, 0, Math.PI * 2); c.fill();
  c.lineWidth = 1.6 * u; c.strokeStyle = rgba(ROPE_DK); c.stroke();
  c.beginPath(); c.moveTo(kx - 3 * u, ky + 4 * u); c.lineTo(kx - 5 * u, ky + 11 * u); c.moveTo(kx + 1 * u, ky + 5 * u); c.lineTo(kx + 1 * u, ky + 12 * u);
  c.lineWidth = 2.6 * u; c.strokeStyle = rgba(ROPE); c.stroke();
  // a tuft of the ledge's grass at the bottom right, where the swing lands
  c.fillStyle = rgba(GRASS); c.fill(rounded(24 * u, 36 * u, 24 * u, 8 * u, 3 * u));
  c.lineWidth = 1.5 * u; c.strokeStyle = '#3d5a10'; c.stroke(rounded(24 * u, 36 * u, 24 * u, 8 * u, 3 * u));
  c.restore();
}

/**
 * The HUD chips (MenuTheme.hud): a strip of the how-to's dark cave slate, lit along its top, with
 * the pale rock's line inside its dark edge and the hero's rope lashed round each end. The
 * lashings are the end caps; the slate between them is a plain run the core's 3-slice can stretch.
 */
const ROPE_HUD: HudSkin = {
  pad: 10,
  font: SANCREEK,
  text: '#ffffff',
  caption: '#ffcc00',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(12, h * 0.26);
    const shape = rounded(0, 0, w, h, rad);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = rgba(shadeColor(SLATE, -0.4)); c.fill(shape);
    c.restore();
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(shadeColor(SLATE, 0.1), 0.97)); g.addColorStop(1, rgba(shadeColor(SLATE, -0.3), 0.97));
    c.fillStyle = g; c.fill(shape);
    c.save(); c.clip(shape);
    c.fillStyle = 'rgba(255,255,255,0.1)'; c.fillRect(0, 0, w, 3);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = rgba(ROCK_DK, 0.85); c.stroke(rounded(2.5, 2.5, w - 5, h - 5, rad - 2));
    c.lineWidth = 2; c.strokeStyle = INK; c.stroke(shape);
    // the rope lashed round each end
    ropeBand(c, 4, -2, 7, h + 4);
    ropeBand(c, w - 11, -2, 7, h + 4);
    c.restore();
  },
};

export const ROPE_THEME: MenuTheme = {
  font: SANCREEK,
  fontScale: 0.86,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: GOLD, secondary: ROCK_DK, board: CAVE, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#c9d6d6', accent: '#ffd83c',
    heading: '#ffcc00', body: '#eef4f2', icon: 0xffffff, shade: 0x120d08,
  },
  logo: {
    fill: ['#fffbe0', '#ffd84a', '#f0a000'],
    outline: INK,
    outlineWidth: 0.13,
    rim: '#ffffff',
    depth: '#5a3410',
    shadow: 'rgba(20,10,0,0.55)',
    size: 116,
    upper: false,
    lineHeight: 0.95,
    emblem: { draw: ropeEmblem, size: 200, overlap: 0.24 },
  },
  skin: gearPainter,
  frame: { border: ROPE_FRAME, notes: slate, vignette: 0.4, dim: 0.1 },
  overlays: { lose: '#ff7a66', win: '#9be36f' },
  hud: ROPE_HUD,
};
