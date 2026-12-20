// Whack-a-Mole's menu theme (src/core/menu-theme.ts): Spicy Rice, a garden fair's whacking booth.
// PLAY is the mallet's red head with its yellow bands; the other buttons are patches of the mown
// lawn (light and dark stripes) on a rim of the holes' dug earth; the switches sit in a dark hole
// slot, a white picket fence runs round the screen with a mole peeking from a molehill in each
// corner, the how-to is painted on a wooden garden sign and a mole popping from its hole under the
// falling mallet, stars flying, stands behind the logo. Every piece is painted once on a canvas
// under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { SPICY_RICE } from '@core/fonts/spicy-rice';

export const RED = 0xc0392b, YELLOW = 0xf1c40f, LAWN = 0x4f9a35, EARTH = 0x8a5a35, HOLE = 0x2a1a0e, WOOD = 0xd9a467;
export const INK = '#2a1606';

export const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** Wood grain lines across a w x h board, seeded. */
function grain(c: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, seed: number, a = 0.18): void {
  let s = seed >>> 0 || 1;
  const rnd = () => { s = (s * 16807) % 2147483647 || 1; return s / 2147483647; };
  c.strokeStyle = `rgba(90,50,15,${a})`; c.lineWidth = 1.2;
  for (let y = y0 + 4; y < y0 + h; y += 5 + rnd() * 6) {
    c.beginPath(); c.moveTo(x0, y);
    for (let x = x0; x <= x0 + w; x += 24) c.lineTo(x, y + Math.sin(x * 0.03 + rnd() * 2) * 1.6);
    c.stroke();
  }
}

/** A mole's face peeking up: brown head, pale muzzle, pink nose, beady eyes, two front teeth. */
function moleFace(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.save();
  c.translate(x, y);
  const g = c.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r);
  g.addColorStop(0, '#a77a55'); g.addColorStop(1, '#5e3a1f');
  c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, r, r * 0.95, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = INK; c.lineWidth = Math.max(1, r * 0.08); c.stroke();
  c.fillStyle = '#e8c9a4'; c.beginPath(); c.ellipse(0, r * 0.32, r * 0.5, r * 0.36, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ff7aa8'; c.beginPath(); c.ellipse(0, r * 0.12, r * 0.2, r * 0.14, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = INK;
  for (const sx of [-1, 1]) { c.beginPath(); c.arc(sx * r * 0.36, -r * 0.2, r * 0.1, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = '#ffffff';
  for (const sx of [-1, 1]) c.fillRect(sx > 0 ? 0.5 : -r * 0.14 - 0.5, r * 0.42, r * 0.14, r * 0.18);
  c.restore();
}

/** A hole in the ground: the dug earth rim and the dark mouth (as the Play scene's holes). */
function hole(c: CanvasRenderingContext2D, x: number, y: number, w: number): void {
  c.fillStyle = rgba(EARTH); c.beginPath(); c.ellipse(x, y + w * 0.06, w / 2, w * 0.22, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#9c6a40'; c.beginPath(); c.ellipse(x, y + w * 0.02, w * 0.47, w * 0.18, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = rgba(HOLE); c.beginPath(); c.ellipse(x, y, w * 0.38, w * 0.13, 0, 0, Math.PI * 2); c.fill();
}

/** The mallet: a red head with yellow bands on a wooden handle, drawn round its head's centre. */
function mallet(c: CanvasRenderingContext2D, x: number, y: number, s: number, angle: number): void {
  c.save();
  c.translate(x, y); c.rotate(angle);
  c.fillStyle = '#8b5a2b'; c.fill(rounded(-s * 0.08, s * 0.2, s * 0.16, s * 1.1, s * 0.06));
  c.strokeStyle = INK; c.lineWidth = s * 0.04; c.stroke(rounded(-s * 0.08, s * 0.2, s * 0.16, s * 1.1, s * 0.06));
  const head = rounded(-s * 0.5, -s * 0.25, s, s * 0.5, s * 0.12);
  const g = c.createLinearGradient(0, -s * 0.25, 0, s * 0.25);
  g.addColorStop(0, '#f06a5a'); g.addColorStop(0.45, rgba(RED)); g.addColorStop(1, '#8e2418');
  c.fillStyle = g; c.fill(head);
  c.fillStyle = rgba(YELLOW);
  c.fillRect(-s * 0.36, -s * 0.25, s * 0.1, s * 0.5); c.fillRect(s * 0.26, -s * 0.25, s * 0.1, s * 0.5);
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.fill(rounded(-s * 0.46, -s * 0.21, s * 0.92, s * 0.14, s * 0.07));
  c.lineWidth = s * 0.05; c.strokeStyle = INK; c.stroke(head);
  c.restore();
}

/**
 * The garden's pieces. A red face is the mallet's head (glossy red, a yellow band at each end); any
 * other face is a patch of mown lawn in stripes on a rim of dug earth. Hover glows yellow, a press
 * sinks it, the chosen switch segment has a yellow rim, a disabled piece is grey gravel. The track is
 * a dark hole slot; the board a slab of earth.
 */
const gardenPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(h / 2, 18);
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i));
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const outer = shape(0);
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.save();
    c.shadowColor = 'rgba(20,10,0,0.6)'; c.shadowBlur = sunk ? 5 : 16; c.shadowOffsetY = sunk ? 1 : 6;
    c.fillStyle = rgba(EARTH); c.fill(outer);
    c.restore();
    const inner = shape(sunk ? 4 : 6);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(sunk ? 0x120a04 : shadeColor(EARTH, -0.25))); g.addColorStop(1, rgba(sunk ? HOLE : shadeColor(EARTH, -0.05)));
    c.fillStyle = g; c.fill(inner);
    c.save(); c.clip(inner);
    let s = o.seed >>> 0 || 1;
    const rnd = () => { s = (s * 16807) % 2147483647 || 1; return s / 2147483647; };
    c.fillStyle = sunk ? 'rgba(255,220,180,0.06)' : 'rgba(40,20,5,0.25)';
    for (let i = 0; i < Math.round(w * h / 500); i++) { c.beginPath(); c.arc(rnd() * w, rnd() * h, 1 + rnd() * 2.5, 0, Math.PI * 2); c.fill(); }
    c.restore();
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,230,190,0.3)'; c.stroke(shape(1));
    c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(outer);
    return;
  }
  const head = o.color === P.primary && !off;
  const col = off ? 0x8d8d8d : o.color;
  c.save();
  c.translate(0, down ? 3 : 0);
  c.save();
  c.shadowColor = over ? rgba(0xffe14d, 0.95) : 'rgba(20,10,0,0.55)';
  c.shadowBlur = down ? 4 : over ? 22 : 10;
  c.shadowOffsetY = down ? 1 : 5;
  c.fillStyle = rgba(head ? shadeColor(col, -0.45) : EARTH); c.fill(outer);
  c.restore();
  // the rim: dark red under the mallet's head, dug earth under the lawn
  c.fillStyle = rgba(head ? shadeColor(col, -0.45) : EARTH); c.fill(outer);
  const rimW = Math.max(3, Math.min(6, h * 0.09));
  const face = shape(rimW);
  const body = c.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0.05 : 0.3)));
  body.addColorStop(0.5, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.3)));
  c.fillStyle = body; c.fill(face);
  c.save(); c.clip(face);
  if (head) {
    // the yellow bands at the ends of the head
    if (!round) {
      const bw = Math.max(8, Math.min(16, w * 0.05)), inset = Math.min(rad, 20) + 6;
      c.fillStyle = rgba(YELLOW);
      c.fillRect(inset, 0, bw, h); c.fillRect(w - inset - bw, 0, bw, h);
      c.fillStyle = 'rgba(0,0,0,0.15)';
      c.fillRect(inset + bw - 3, 0, 3, h); c.fillRect(w - inset - 3, 0, 3, h);
    }
  } else if (!off) {
    // mown stripes
    const sw = Math.max(14, Math.min(26, w / 10));
    c.fillStyle = 'rgba(255,255,255,0.09)';
    for (let x = 0; x < w; x += sw * 2) c.fillRect(x, 0, sw, h);
    // little grass blades along the top
    c.strokeStyle = rgba(shadeColor(LAWN, 0.4), 0.8); c.lineWidth = 1.5;
    for (let x = rimW + 6; x < w - rimW - 4; x += 9) { c.beginPath(); c.moveTo(x, rimW + 7); c.lineTo(x + 2, rimW + 2); c.stroke(); }
  }
  if (!down && !off) {
    const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.32)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fill(rounded(rimW + 3, rimW + 2, w - rimW * 2 - 6, h * 0.4, Math.max(2, rad - rimW - 2)));
  } else if (down) {
    const top = c.createLinearGradient(0, 0, 0, 14);
    top.addColorStop(0, 'rgba(0,0,0,0.4)'); top.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = top; c.fillRect(0, 0, w, 14);
  }
  c.restore();
  c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(outer);
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.95); c.shadowBlur = over ? 14 : 8;
    c.lineWidth = over ? 4 : 3.5; c.strokeStyle = rgba(P.trim); c.stroke(shape(1.5));
    c.restore();
  }
  c.restore();
};

/** The how-to card: a wooden garden sign, three planks with nails, a tuft of grass at its foot. */
export const gardenSign: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 16);
  c.save();
  c.shadowColor = 'rgba(20,10,0,0.6)'; c.shadowBlur = 20; c.shadowOffsetY = 8;
  c.fillStyle = '#7a4a22'; c.fill(shape);
  c.restore();
  const pad = 8;
  const inner = rounded(pad, pad, w - pad * 2, h - pad * 2, 10);
  c.save(); c.clip(inner);
  const n = Math.max(2, Math.round((h - pad * 2) / 70));
  const ph = (h - pad * 2) / n;
  for (let i = 0; i < n; i++) {
    const y = pad + i * ph;
    const g = c.createLinearGradient(0, y, 0, y + ph);
    g.addColorStop(0, rgba(shadeColor(WOOD, 0.22))); g.addColorStop(1, rgba(shadeColor(WOOD, -0.06)));
    c.fillStyle = g; c.fillRect(0, y, w, ph);
    grain(c, 0, y, w, ph, 977 + i * 31, 0.14);
    c.fillStyle = 'rgba(90,50,15,0.35)'; c.fillRect(0, y + ph - 2, w, 2);
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(0, y, w, 1.5);
  }
  c.lineWidth = 8; c.strokeStyle = 'rgba(70,35,8,0.18)'; c.stroke(inner);
  c.restore();
  c.lineWidth = 2; c.strokeStyle = INK; c.stroke(shape);
  // nails at the plank ends
  for (let i = 0; i < n; i++) {
    const y = pad + (i + 0.5) * ph;
    for (const x of [pad + 12, w - pad - 12]) {
      c.fillStyle = '#5c5c62'; c.beginPath(); c.arc(x, y, 3.6, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.arc(x - 1, y - 1, 1.3, 0, Math.PI * 2); c.fill();
    }
  }
};

/** Round the screen: a white picket fence, a mole peeking from a molehill in each corner. */
export const FENCE_BORDER: BorderStyle = {
  thick: 18,
  inset: 4,
  edge(c, len, thick) {
    // the rail behind, then the pickets with pointed tops towards the screen edge
    c.save();
    c.shadowColor = 'rgba(20,10,0,0.45)'; c.shadowBlur = 4; c.shadowOffsetY = 2;
    c.fillStyle = '#d8d2c4'; c.fillRect(0, thick * 0.45, len, thick * 0.28);
    c.restore();
    for (let x = 4; x < len - 4; x += 14) {
      const p = new Path2D();
      p.moveTo(x, thick - 1); p.lineTo(x, 5); p.lineTo(x + 4.5, 1); p.lineTo(x + 9, 5); p.lineTo(x + 9, thick - 1); p.closePath();
      c.fillStyle = '#fbf8f0'; c.fill(p);
      c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(x + 6.5, 5, 2.5, thick - 6);
      c.lineWidth = 1; c.strokeStyle = 'rgba(60,40,20,0.7)'; c.stroke(p);
    }
  },
  corner: {
    size: 52,
    inset: 2,
    draw(c, s) {
      // a mound of earth with the hole, the mole peeking out
      c.save();
      c.shadowColor = 'rgba(20,10,0,0.5)'; c.shadowBlur = 5; c.shadowOffsetY = 2;
      c.fillStyle = rgba(EARTH); c.beginPath(); c.ellipse(s / 2, s * 0.66, s * 0.48, s * 0.3, 0, 0, Math.PI * 2); c.fill();
      c.restore();
      c.fillStyle = rgba(HOLE); c.beginPath(); c.ellipse(s / 2, s * 0.6, s * 0.3, s * 0.1, 0, 0, Math.PI * 2); c.fill();
      c.save();
      c.beginPath(); c.rect(0, 0, s, s * 0.6); c.ellipse(s / 2, s * 0.6, s * 0.3, s * 0.1, 0, 0, Math.PI); c.clip();
      moleFace(c, s / 2, s * 0.46, s * 0.2);
      c.restore();
    },
  },
};

/** The emblem: a mole popping out of its hole, the mallet swinging down at it, stars flying. */
export function moleEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 8 * u, 6 * u, 0, 8 * u, 50 * u);
  halo.addColorStop(0, 'rgba(255,240,150,0.55)'); halo.addColorStop(1, 'rgba(255,240,150,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  // the hole, then the mole clipped to rise out of its mouth
  hole(c, 0, 32 * u, 74 * u);
  c.save();
  c.beginPath(); c.rect(-50 * u, -50 * u, 100 * u, 82 * u); c.ellipse(0, 32 * u, 28 * u, 9.6 * u, 0, 0, Math.PI); c.clip();
  // the body under the head
  c.fillStyle = '#6e4526'; c.beginPath(); c.ellipse(0, 30 * u, 20 * u, 18 * u, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = INK; c.lineWidth = 1.6 * u; c.stroke();
  moleFace(c, 0, 10 * u, 18 * u);
  c.restore();
  // the bonk stars
  c.fillStyle = '#ffe14d'; c.strokeStyle = INK; c.lineWidth = 1.2 * u;
  for (const [x, y, r] of [[-26, -8, 6], [24, -16, 5], [-14, -24, 4]] as const) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 * u : r * u;
      c.lineTo(x * u + Math.cos(a) * rr, y * u + Math.sin(a) * rr);
    }
    c.closePath(); c.fill(); c.stroke();
  }
  // the swing lines and the mallet coming down from the upper right
  c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineCap = 'round'; c.lineWidth = 2.4 * u;
  for (const r of [40, 46]) { c.beginPath(); c.arc(26 * u, 18 * u, r * u, -Math.PI * 0.62, -Math.PI * 0.4); c.stroke(); }
  mallet(c, 18 * u, -30 * u, 30 * u, -0.5);
  c.restore();
}

/**
 * The HUD chips: a slab of the booth's dug earth, a strip of mown lawn along its top, the dark
 * hole-brown face of the boards inside an earth rim and the ink edge of the buttons. Straight runs
 * only, so the 3-slice stretch keeps it whole.
 */
export const HUD_SKIN: HudSkin = {
  pad: 10,
  font: SPICY_RICE,
  weight: '400',
  text: '#ffffff',
  caption: '#ffe14d',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(h / 2, 16);
    const shape = (i: number): Path2D => rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i));
    c.save(); c.shadowColor = 'rgba(20,10,0,0.55)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = rgba(EARTH); c.fill(shape(0)); c.restore();
    const inner = shape(3.5);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(shadeColor(EARTH, -0.35), 0.97)); g.addColorStop(1, rgba(HOLE, 0.97));
    c.fillStyle = g; c.fill(inner);
    c.save(); c.clip(shape(0));
    const lawn = c.createLinearGradient(0, 0, 0, 6);
    lawn.addColorStop(0, rgba(shadeColor(LAWN, 0.25))); lawn.addColorStop(1, rgba(LAWN));
    c.fillStyle = lawn; c.fillRect(0, 0, w, 5);
    c.fillStyle = 'rgba(20,40,10,0.45)'; c.fillRect(0, 5, w, 1.2);
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,230,190,0.28)'; c.stroke(shape(4.5));
    c.lineWidth = 2; c.strokeStyle = INK; c.stroke(shape(0.5));
    c.restore();
  },
};

export const MOLE_THEME: MenuTheme = {
  font: SPICY_RICE,
  fontScale: 0.95,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: RED, secondary: LAWN, board: EARTH, trim: 0xffe14d,
    label: '#ffffff', labelStroke: INK, muted: '#d7f0c8', accent: '#ffe14d',
    heading: '#b03a1e', body: INK, icon: 0xffffff, shade: 0x13240c,
  },
  logo: {
    fill: ['#fff7c2', '#ffd23f', '#f39c12'],
    outline: INK,
    outlineWidth: 0.13,
    rim: '#ffffff',
    depth: '#7a3a12',
    shadow: 'rgba(10,30,5,0.55)',
    size: 118,
    upper: false,
    lineHeight: 0.95,
    emblem: { draw: moleEmblem, size: 220, overlap: 0.28 },
  },
  skin: gardenPainter,
  frame: { border: FENCE_BORDER, notes: gardenSign, vignette: 0.5, dim: 0.15 },
  overlays: { lose: '#b3261e', win: '#2e7d32', titles: ['timeUp'] },
  hud: HUD_SKIN,
};
