// Paradox Isles's menu theme (src/core/menu-theme.ts): Cinzel's engraved capitals for the calm,
// monument-like islands, a palette from the game's dawn sky and blocks, and a logo whose emblem is
// an impossible triangle of cubes: one bar of Meadow grass, one of Dune sand, one of Frost snow,
// closing on a glowing pad where no real triangle could. The buttons are smooth sky-stone slabs
// with an isometric side under them, the how-to sits on a cloud card, and a thread of little
// diamond beads with a cube in every corner runs round the screen. Every piece is painted once
// on a canvas (the core caches it); nothing here runs in play.
import { shadeColor, type BorderStyle, type HudSkin, type MenuTheme, type SkinPainter } from '@core';
import { CINZEL } from '@core/fonts/cinzel';
import { prebakeMap, mapCard } from './mapui';
import { prebakeClear, clearCard } from './clear';
import { prebakeChapter, chapterCard } from './chapter';

export const INK = '#26365e';
export const SKY = 0x5f9fd8, APRICOT = 0xee8f55, DUSK = 0x2c4a78, GLOW = 0xfff0b0;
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

// ------------------------------------------------------------------ isometric cubes

/** The three faces of a cube: its top, left and right colours. */
interface CubeLook { top: string; left: string; right: string; edge: string; cap?: string }

const MEADOW: CubeLook = { top: '#7fd36a', left: '#b97a46', right: '#8f5a32', edge: '#4a2c18', cap: '#a6ec8a' };
const DUNES: CubeLook = { top: '#f6e2b0', left: '#e0a866', right: '#bf8446', edge: '#6a3e1c', cap: '#fff3d0' };
const FROST: CubeLook = { top: '#f4fbff', left: '#a9c2d8', right: '#7f9bb8', edge: '#2e4460', cap: '#ffffff' };

/** One cube, its top face's centre at (x, y), half width s (true isometric proportions). */
function cube(c: CanvasRenderingContext2D, x: number, y: number, s: number, look: CubeLook): void {
  const hh = s * 0.577, vh = s * 1.155;
  const face = (pts: number[][], fill: string | CanvasGradient) => {
    c.beginPath();
    pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
    c.closePath();
    c.fillStyle = fill; c.fill();
  };
  const lg = c.createLinearGradient(0, y, 0, y + hh + vh);
  lg.addColorStop(0, look.left); lg.addColorStop(1, rgba(shadeColor(parseInt(look.left.slice(1), 16), -0.18)));
  face([[x - s, y], [x, y + hh], [x, y + hh + vh], [x - s, y + vh]], lg);
  const rg = c.createLinearGradient(0, y, 0, y + hh + vh);
  rg.addColorStop(0, look.right); rg.addColorStop(1, rgba(shadeColor(parseInt(look.right.slice(1), 16), -0.22)));
  face([[x + s, y], [x, y + hh], [x, y + hh + vh], [x + s, y + vh]], rg);
  const tg = c.createLinearGradient(x - s, y - hh, x + s, y + hh);
  tg.addColorStop(0, look.cap ?? look.top); tg.addColorStop(1, look.top);
  face([[x, y - hh], [x + s, y], [x, y + hh], [x - s, y]], tg);
  // fine edges: dark outline, a light rim on the top face
  c.lineJoin = 'round';
  c.lineWidth = Math.max(1, s * 0.05); c.strokeStyle = look.edge;
  c.beginPath();
  c.moveTo(x, y - hh); c.lineTo(x + s, y); c.lineTo(x + s, y + vh); c.lineTo(x, y + hh + vh); c.lineTo(x - s, y + vh); c.lineTo(x - s, y); c.closePath();
  c.moveTo(x - s, y); c.lineTo(x, y + hh); c.lineTo(x + s, y); c.moveTo(x, y + hh); c.lineTo(x, y + hh + vh);
  c.stroke();
  c.lineWidth = Math.max(1, s * 0.035); c.strokeStyle = 'rgba(255,255,255,0.55)';
  c.beginPath(); c.moveTo(x - s * 0.86, y); c.lineTo(x, y - hh * 0.86); c.lineTo(x + s * 0.86, y); c.stroke();
}

/** The right-hand face of a cube centred at (x, y) as a path (for the impossible join's clip). */
function rightFace(x: number, y: number, s: number): Path2D {
  const hh = s * 0.577, vh = s * 1.155;
  const p = new Path2D();
  p.moveTo(x + s, y); p.lineTo(x, y + hh); p.lineTo(x, y + hh + vh); p.lineTo(x + s, y + vh); p.closePath();
  return p;
}

/** A soft cloud of overlapping puffs. */
function cloud(c: CanvasRenderingContext2D, x: number, y: number, k: number, alpha: number): void {
  c.save();
  c.fillStyle = `rgba(255,255,255,${alpha})`;
  c.shadowColor = 'rgba(40,70,120,0.25)'; c.shadowBlur = 6 * k; c.shadowOffsetY = 2 * k;
  for (const [dx, dy, r] of [[0, 0, 12], [13, -4, 10], [-13, -2, 9], [24, 3, 7], [-23, 4, 7], [5, 5, 10]]) {
    c.beginPath(); c.arc(x + dx * k, y + dy * k, r * k, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

/** A four-pointed sparkle. */
function sparkle(c: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string): void {
  c.fillStyle = colour;
  c.beginPath();
  c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r);
  c.fill();
}

/**
 * The emblem: an impossible triangle of cubes. Four cubes of Meadow run down-right, four of Dunes
 * down-left, four of Frost climb straight up, and the Frost bar's top cube is also the Meadow
 * bar's first: seen along the view axis the far end and the near end are the same place. A pad
 * glows on that top, clouds drift under it.
 */
export function paradoxEmblem(c: CanvasRenderingContext2D, size: number): void {
  const s = size / 6.6;
  const hh = s * 0.577, vh = s * 1.155;
  const N = 3;
  // the grid's origin on the canvas: the triangle spans x -s..4s and y -hh..6hh+hh+vh
  const ox = size / 2 - 1.5 * s, oy = (size - (6 * hh + 2 * hh + vh)) / 2 + hh;
  const at = (x: number, y: number, z: number) => ({ x: ox + (x - y) * s, y: oy + (x + y) * hh - z * vh });
  const cubes: Array<{ p: [number, number, number]; look: CubeLook }> = [];
  for (let i = 0; i <= N; i++) cubes.push({ p: [i, 0, 0], look: MEADOW });
  for (let j = 1; j <= N; j++) cubes.push({ p: [N, j, 0], look: DUNES });
  for (let k = 1; k <= N; k++) cubes.push({ p: [N, N, k], look: FROST });
  // a halo behind it all
  const halo = c.createRadialGradient(size / 2, size / 2, s * 0.5, size / 2, size / 2, size * 0.48);
  halo.addColorStop(0, 'rgba(255,244,200,0.55)'); halo.addColorStop(1, 'rgba(255,244,200,0)');
  c.fillStyle = halo;
  c.beginPath(); c.arc(size / 2, size / 2, size * 0.48, 0, Math.PI * 2); c.fill();
  // clouds behind the lower corners
  const low = at(N, N, 0), right = at(N, 0, 0);
  cloud(c, low.x - s * 0.9, low.y + vh + hh * 1.2, s / 22, 0.85);
  cloud(c, right.x + s * 1.1, right.y + vh * 0.9, s / 26, 0.7);
  // the cubes far to near; the near Frost top hides the first Meadow cube (same place on screen)
  const order = cubes.filter((q) => !(q.p[0] === 0 && q.p[1] === 0 && q.p[2] === 0))
    .sort((a, b) => (a.p[0] + a.p[1] + a.p[2]) - (b.p[0] + b.p[1] + b.p[2]));
  for (const q of order) { const p = at(...q.p); cube(c, p.x, p.y, s, q.look); }
  // the impossible join: the Meadow bar's second cube shows in front of the shared cube's right face
  const joint = at(0, 0, 0), second = at(1, 0, 0);
  c.save();
  c.clip(rightFace(joint.x, joint.y, s));
  cube(c, second.x, second.y, s, MEADOW);
  c.restore();
  // the glowing pad on the shared top
  const pad = c.createRadialGradient(joint.x, joint.y, 1, joint.x, joint.y, s * 0.62);
  pad.addColorStop(0, '#ffffff'); pad.addColorStop(0.5, '#fff3a8'); pad.addColorStop(1, 'rgba(255,214,110,0)');
  c.fillStyle = pad;
  c.beginPath(); c.ellipse(joint.x, joint.y, s * 0.6, hh * 0.6, 0, 0, Math.PI * 2); c.fill();
  c.lineWidth = Math.max(1, s * 0.05); c.strokeStyle = 'rgba(255,200,90,0.9)';
  c.beginPath(); c.ellipse(joint.x, joint.y, s * 0.42, hh * 0.42, 0, 0, Math.PI * 2); c.stroke();
  sparkle(c, joint.x + s * 0.55, joint.y - hh * 1.6, s * 0.22, 'rgba(255,255,255,0.95)');
  sparkle(c, right.x + s * 0.9, right.y - hh * 1.4, s * 0.14, 'rgba(255,250,220,0.9)');
}

// ------------------------------------------------------------------ the skin

/**
 * Sky stone: smooth pastel slabs in the piece's colour, lit from above, standing on an isometric
 * side of the same stone (the islands' blocks). Hover lights them with a warm dawn glow, a press
 * sinks the slab onto its side, the chosen switch segment wears a gold rim, a disabled one is
 * grey stone. Round knobs are polished pebbles; the switch track is a groove in a dusk slab.
 */
const stonePainter: SkinPainter = (c, kind, w, h, o) => {
  const r = rng(o.seed);
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const side = kind === 'track' || kind === 'board' ? 0 : round ? Math.max(4, h * 0.09) : Math.max(5, Math.min(10, h * 0.12));
  const sink = down ? side * 0.7 : 0;
  const fh = h - side;
  const rad = round ? Math.min(w, fh) / 2 : Math.min(fh * 0.34, 26);
  const col = off ? shadeColor(0x9aa6b8, 0) : o.color;
  const shapeAt = (y: number, hh: number): Path2D => {
    if (round) { const p = new Path2D(); p.ellipse(w / 2, y + hh / 2, w / 2, hh / 2, 0, 0, Math.PI * 2); return p; }
    return rounded(0, y, w, hh, rad);
  };
  // the soft shadow on the sky
  c.save();
  c.shadowColor = over ? rgba(GLOW, 0.95) : 'rgba(20,40,80,0.35)';
  c.shadowBlur = over ? 18 : 10; c.shadowOffsetY = over ? 2 : 6;
  c.fillStyle = '#000'; c.fill(shapeAt(side, fh));
  c.restore();
  if (kind === 'track') {
    const shape = shapeAt(0, h);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(shadeColor(DUSK, -0.25))); g.addColorStop(1, rgba(shadeColor(DUSK, 0.15)));
    c.fillStyle = g; c.fill(shape);
    c.save(); c.clip(shape);
    const top = c.createLinearGradient(0, 0, 0, 14);
    top.addColorStop(0, 'rgba(0,0,0,0.45)'); top.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = top; c.fillRect(0, 0, w, 14);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.4)'; c.stroke(shape);
    return;
  }
  // the isometric side under the slab (darker stone)
  if (side > 0) {
    const sg = c.createLinearGradient(0, side, 0, h);
    sg.addColorStop(0, rgba(shadeColor(col, -0.32))); sg.addColorStop(1, rgba(shadeColor(col, -0.5)));
    c.fillStyle = sg; c.fill(shapeAt(side, fh));
  }
  const shape = shapeAt(sink, fh);
  const body = c.createLinearGradient(0, sink, 0, sink + fh);
  body.addColorStop(0, rgba(shadeColor(col, down || off ? 0.12 : 0.42)));
  body.addColorStop(0.55, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.14)));
  c.fillStyle = body; c.fill(shape);
  c.save();
  c.clip(shape);
  // faint isometric lines across the stone, and a few soft speckles
  c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 1.2;
  for (let x = -fh * 2; x < w + fh * 2; x += 26) {
    c.beginPath(); c.moveTo(x, sink); c.lineTo(x + fh * 1.73, sink + fh); c.stroke();
    c.beginPath(); c.moveTo(x, sink + fh); c.lineTo(x + fh * 1.73, sink); c.stroke();
  }
  for (let i = 0; i < Math.max(3, (w * fh) / 2200); i++) {
    c.fillStyle = `rgba(255,255,255,${0.04 + r() * 0.06})`;
    c.beginPath(); c.arc(r() * w, sink + r() * fh, 1 + r() * 3, 0, Math.PI * 2); c.fill();
  }
  // a soft gloss on the upper half
  if (!down && !off) {
    const gl = c.createLinearGradient(0, sink, 0, sink + fh * 0.55);
    gl.addColorStop(0, 'rgba(255,255,255,0.32)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, sink, w, fh * 0.55);
  }
  if (kind === 'board') {
    // a board: a few tiny cubes' tops scattered like a pattern
    for (let i = 0; i < Math.max(3, (w * h) / 12000); i++) {
      const x = r() * w, y = r() * h, s2 = 5 + r() * 5;
      c.fillStyle = 'rgba(255,255,255,0.07)';
      c.beginPath(); c.moveTo(x, y - s2 * 0.58); c.lineTo(x + s2, y); c.lineTo(x, y + s2 * 0.58); c.lineTo(x - s2, y); c.closePath(); c.fill();
    }
  }
  c.restore();
  // the rim: white inner light, a darker outline
  c.lineWidth = 2.5; c.strokeStyle = 'rgba(255,255,255,0.45)';
  if (round) { c.beginPath(); c.ellipse(w / 2, sink + fh / 2, w / 2 - 3, fh / 2 - 3, 0, 0, Math.PI * 2); c.stroke(); }
  else c.stroke(rounded(2.5, sink + 2.5, w - 5, fh - 5, rad - 2));
  c.lineWidth = 2; c.strokeStyle = rgba(shadeColor(col, -0.55)); c.stroke(shape);
  if (on || over) {
    c.save();
    c.shadowColor = rgba(GLOW, 0.95); c.shadowBlur = over ? 12 : 8;
    c.lineWidth = over ? 3.5 : 4; c.strokeStyle = rgba(on ? 0xffd86a : GLOW); c.stroke(shape);
    c.restore();
  }
  if (round && !off) sparkle(c, w * 0.32, sink + fh * 0.3, Math.min(w, fh) * 0.09, 'rgba(255,255,255,0.75)');
};

/** The cloud card behind the how-to and the overlays: pale sky paper with a scalloped cloud edge on top. */
function cloudCard(c: CanvasRenderingContext2D, w: number, h: number): void {
  const r = rng(Math.round(w * 7 + h * 3));
  const shape = rounded(0, 0, w, h, 26);
  c.save();
  c.shadowColor = 'rgba(20,40,80,0.4)'; c.shadowBlur = 14; c.shadowOffsetY = 6;
  c.fillStyle = '#fff'; c.fill(shape);
  c.restore();
  c.save();
  c.clip(shape);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#fbfdff'); g.addColorStop(1, '#e3eefb');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  // a faint isometric lattice
  c.strokeStyle = 'rgba(70,110,170,0.06)'; c.lineWidth = 1;
  for (let x = -h * 2; x < w + h * 2; x += 34) {
    c.beginPath(); c.moveTo(x, 0); c.lineTo(x + h * 1.73, h); c.stroke();
    c.beginPath(); c.moveTo(x, h); c.lineTo(x + h * 1.73, 0); c.stroke();
  }
  // soft clouds low on the card
  for (let i = 0; i < Math.max(2, w / 220); i++) cloud(c, r() * w, h - 10 - r() * 26, 1.2 + r() * 0.6, 0.55);
  c.restore();
  c.lineWidth = 3; c.strokeStyle = 'rgba(95,159,216,0.55)'; c.stroke(rounded(6, 6, w - 12, h - 12, 21));
  c.lineWidth = 2; c.strokeStyle = 'rgba(38,54,94,0.45)'; c.stroke(shape);
  // the cloud edge along the top
  c.save();
  c.fillStyle = '#ffffff';
  c.shadowColor = 'rgba(40,70,120,0.25)'; c.shadowBlur = 5; c.shadowOffsetY = 2;
  for (let x = 30; x < w - 24; x += 26 + r() * 20) {
    const rr = 9 + r() * 9;
    c.beginPath(); c.arc(x, 2, rr, Math.PI, 0); c.fill();
  }
  c.restore();
}

/** Round the screen: a fine gold thread strung with diamond beads, an isometric cube in each corner. */
const BEAD_BORDER: BorderStyle = {
  thick: 14,
  inset: 6,
  edge: (c, len, thick) => {
    const y = thick / 2;
    c.strokeStyle = 'rgba(255,240,200,0.75)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, y); c.lineTo(len, y); c.stroke();
    c.strokeStyle = 'rgba(38,54,94,0.35)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(0, y + 2); c.lineTo(len, y + 2); c.stroke();
    for (let x = 22; x < len - 10; x += 44) {
      const s = 6;
      const g = c.createLinearGradient(x - s, y - s, x + s, y + s);
      g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#ffd98a');
      c.fillStyle = g; c.strokeStyle = 'rgba(38,54,94,0.6)'; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(x, y - s * 0.9); c.lineTo(x + s, y); c.lineTo(x, y + s * 0.9); c.lineTo(x - s, y); c.closePath(); c.fill(); c.stroke();
    }
  },
  corner: {
    size: 56,
    inset: 2,
    draw: (c, size) => {
      const s = size * 0.3;
      c.save();
      c.shadowColor = 'rgba(20,40,80,0.4)'; c.shadowBlur = 5; c.shadowOffsetY = 2;
      cube(c, size / 2, size / 2 - s * 0.7, s, MEADOW);
      c.restore();
    },
  },
};

// ------------------------------------------------------------------ the theme

/**
 * The HUD chips (MenuTheme.hud): a slab of dusk sky-stone like the menu's buttons, standing on its
 * darker isometric side, lit at the top with a white inner rim, a diamond bead of the border's
 * thread at each end. Beads only in the end caps; the middle is a plain run the core's 3-slice
 * can stretch.
 */
const PARADOX_HUD: HudSkin = {
  pad: 10,
  font: CINZEL,
  // Cinzel draws lower case as small capitals: readouts upper-cased in the current language (Turkish i → İ)
  upper: true,
  weight: '900',
  text: '#ffffff',
  caption: '#fff0b8',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const side = Math.max(4, Math.round(h * 0.1)), fh = h - side;
    const rad = Math.min(14, fh * 0.34);
    c.save();
    c.shadowColor = 'rgba(10,20,50,0.5)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = rgba(shadeColor(DUSK, -0.45)); c.fill(rounded(0, side, w, fh, rad));
    c.restore();
    const face = rounded(0, 0, w, fh, rad);
    const g = c.createLinearGradient(0, 0, 0, fh);
    g.addColorStop(0, rgba(shadeColor(DUSK, 0.22), 0.97)); g.addColorStop(0.55, rgba(DUSK, 0.97)); g.addColorStop(1, rgba(shadeColor(DUSK, -0.18), 0.97));
    c.fillStyle = g; c.fill(face);
    c.save(); c.clip(face);
    const gl = c.createLinearGradient(0, 0, 0, fh * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.2)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, fh * 0.5);
    c.restore();
    c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,255,255,0.38)'; c.stroke(rounded(2.5, 2.5, w - 5, fh - 5, rad - 2));
    c.lineWidth = 2; c.strokeStyle = rgba(shadeColor(DUSK, -0.6)); c.stroke(face);
    // a diamond bead at each end
    const bead = (x: number): void => {
      const y = fh / 2, s = 3.6;
      const bg = c.createLinearGradient(x - s, y - s, x + s, y + s);
      bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, '#ffd98a');
      c.fillStyle = bg; c.strokeStyle = 'rgba(20,30,60,0.7)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(x, y - s * 1.1); c.lineTo(x + s, y); c.lineTo(x, y + s * 1.1); c.lineTo(x - s, y); c.closePath(); c.fill(); c.stroke();
    };
    bead(7.5);
    bead(w - 7.5);
    c.restore();
  },
};

export const PARADOX_THEME: MenuTheme = {
  font: CINZEL,
  fontScale: 0.92,
  // the in-game text in the theme face too (menu-theme.ts playFont)
  playFont: 'upper',
  palette: {
    primary: APRICOT, secondary: SKY, board: DUSK, trim: GLOW,
    label: '#ffffff', labelStroke: INK, muted: '#c9d8ee', accent: '#fff0b8',
    heading: '#d9703a', body: INK, icon: 0xffffff, shade: 0x1a2c58,
  },
  logo: {
    fill: ['#fffdf0', '#ffe39a', '#f3a05e'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#ffffff',
    depth: '#1b2748',
    size: 132,
    lineHeight: 0.9,
    emblem: { draw: paradoxEmblem, size: 260, overlap: 0.26 },
  },
  skin: stonePainter,
  // the sky stays bright: a light vignette, almost no dimming
  frame: { border: BEAD_BORDER, notes: cloudCard, vignette: 0.32, dim: 0.06 },
  overlays: { win: '#ffe39a', lose: '#d9703a', titles: ['winTitle'] },
  // the chapter cards (mapui.ts), the island-clear card (clear.ts) and the chapter-complete panel
  // (chapter.ts), per orientation (getters: the theme is built before launch() decides the orientation)
  get cards() { return [mapCard(), clearCard(), chapterCard()]; },
  prebake: (scene) => { prebakeMap(scene); prebakeClear(scene); prebakeChapter(scene); },
  hud: PARADOX_HUD,
};

