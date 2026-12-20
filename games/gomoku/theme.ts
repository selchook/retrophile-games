// Five in a Row's menu theme (src/core/menu-theme.ts): Spicy Rice, a go board in a dark wooden room.
// Buttons are kaya wood plaques with a lacquered panel inlaid (PLAY the red of a seal stamp, the
// rest ink black) and a stone set at each end; hover glows like lamplight, the chosen switch segment
// wears a gold rim. The switch sits in a dark groove cut in the wood, the board's edge with its grid
// ticks runs round the screen with a black and a white stone in each corner, the how-to is written
// on rice paper with a red seal, and a corner of the board with five black stones in a row stands
// behind the logo. Every piece is painted once on a canvas (the core caches it under the Ayvago
// intro); nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { SPICY_RICE } from '@core/fonts/spicy-rice';

const KAYA = 0xd9a55a, SEAL = 0xc8362b, INKC = 0x23201d, BROWN = 0x5a3a16, GOLD = 0xffcf6a;
const INK = '#1a0f06';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

function rng(seed: number): () => number {
  let s = (seed >>> 0) % 2147483647 || 1;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

/** Kaya wood filling a path: a warm gradient with wavy grain. */
function kaya(c: CanvasRenderingContext2D, p: Path2D, w: number, h: number, seed: number, dark = 0): void {
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, rgba(shadeColor(0xe6b468, -dark))); g.addColorStop(0.5, rgba(shadeColor(KAYA, -dark))); g.addColorStop(1, rgba(shadeColor(0xc9944a, -dark)));
  c.fillStyle = g; c.fill(p);
  const r = rng(seed);
  c.save(); c.clip(p);
  for (let i = 0; i < Math.max(6, h / 4); i++) {
    const y0 = r() * h;
    c.strokeStyle = r() < 0.75 ? `rgba(140,90,30,${0.12 + r() * 0.14})` : `rgba(255,235,190,${0.1 + r() * 0.12})`;
    c.lineWidth = 0.8 + r() * 1.6;
    c.beginPath();
    for (let x = -4; x <= w + 4; x += 8) { const y = y0 + Math.sin(x * 0.02 + i * 0.7) * 3; if (x < 0) c.moveTo(x, y); else c.lineTo(x, y); }
    c.stroke();
  }
  c.restore();
}

/** A go stone at (x, y): black slate or white shell, glossy, with a soft shadow. */
export function stone(c: CanvasRenderingContext2D, x: number, y: number, r: number, white: boolean): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = r * 0.4; c.shadowOffsetX = r * 0.08; c.shadowOffsetY = r * 0.18;
  const g = c.createRadialGradient(x - r * 0.32, y - r * 0.38, r * 0.08, x, y, r);
  if (white) { g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#ebe8e0'); g.addColorStop(1, '#a8a498'); }
  else { g.addColorStop(0, '#77777f'); g.addColorStop(0.35, '#2b2b31'); g.addColorStop(1, '#060608'); }
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.restore();
}

/** A red seal stamp: a rounded square in vermilion with five dots in a row cut out, a little worn. */
function seal(c: CanvasRenderingContext2D, x: number, y: number, s: number, seed = 3): void {
  c.save();
  c.translate(x, y); c.rotate(-0.06);
  c.fillStyle = 'rgba(200,54,43,0.92)';
  c.fill(rounded(-s / 2, -s / 2, s, s, s * 0.12));
  c.globalCompositeOperation = 'destination-out';
  c.lineWidth = s * 0.06; c.strokeStyle = '#000';
  c.stroke(rounded(-s / 2 + s * 0.1, -s / 2 + s * 0.1, s * 0.8, s * 0.8, s * 0.06));
  for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(-s * 0.28 + k * s * 0.14, s * 0.28 - k * s * 0.14, s * 0.06, 0, Math.PI * 2); c.fill(); }
  const r = rng(seed);
  for (let i = 0; i < 40; i++) { c.globalAlpha = 0.5 * r(); c.fillRect(-s / 2 + r() * s, -s / 2 + r() * s, 1 + r() * 2, 1 + r() * 2); }
  c.restore();
}

/**
 * Wood plaques: a kaya face with a lacquered panel inlaid in the piece's colour, lighter at the top
 * with a gloss band, a black and a white stone set into the wood at the two ends of a wide button.
 * Pressed, it sinks; hover glows warm gold; the chosen switch segment wears a gold rim; a disabled
 * piece is a dim panel. The switch's track is a dark groove in the wood; the board a kaya panel.
 */
const plaquePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    const outer = rounded(0, 0, w, h, sunk ? h / 2 : 14);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 10; c.shadowOffsetY = 4;
    c.fillStyle = rgba(KAYA); c.fill(outer);
    c.restore();
    kaya(c, outer, w, h, o.seed, sunk ? 0.12 : 0);
    if (sunk) {
      const groove = rounded(6, 6, w - 12, h - 12, (h - 12) / 2);
      c.fillStyle = '#2a1a0c'; c.fill(groove);
      c.save(); c.clip(groove);
      const g = c.createLinearGradient(0, 6, 0, h);
      g.addColorStop(0, 'rgba(0,0,0,0.6)'); g.addColorStop(0.5, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.restore();
      c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,235,190,0.35)'; c.stroke(rounded(5, 5, w - 10, h - 10, (h - 10) / 2));
    } else {
      c.strokeStyle = 'rgba(58,36,14,0.5)'; c.lineWidth = 1.5;
      for (let x = 24; x < w - 10; x += 24) { c.beginPath(); c.moveTo(x, 10); c.lineTo(x, h - 10); c.stroke(); }
      for (let y = 24; y < h - 10; y += 24) { c.beginPath(); c.moveTo(10, y); c.lineTo(w - 10, y); c.stroke(); }
    }
    c.lineWidth = 3; c.strokeStyle = rgba(BROWN); c.stroke(rounded(1.5, 1.5, w - 3, h - 3, sunk ? (h - 3) / 2 : 13));
    return;
  }
  const col = off ? 0x5e544a : o.color;
  const lip = 5, fh = h - lip;
  const rad = round ? Math.min(w, fh) / 2 : Math.min(fh / 2, 14);
  const face = (y: number, i = 0): Path2D => {
    if (!round) return rounded(i, y + i, w - i * 2, fh - i * 2, Math.max(2, rad - i));
    const p = new Path2D(); p.arc(w / 2, y + fh / 2, Math.min(w, fh) / 2 - i, 0, Math.PI * 2); return p;
  };
  const top = down ? lip - 1 : 0;
  // the plaque's thickness, and the lamplight glow on hover
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.85) : 'rgba(0,0,0,0.6)';
  c.shadowBlur = over ? 22 : 8; c.shadowOffsetY = over ? 0 : 4;
  c.fillStyle = rgba(BROWN); c.fill(face(lip));
  c.restore();
  kaya(c, face(top), w, h, o.seed, off ? 0.3 : 0);
  // the lacquer panel
  const inset = round ? Math.min(w, fh) * 0.16 : Math.min(10, fh * 0.17);
  const ends = !round && w > fh * 2.4 ? fh * 0.62 : 0;
  const panel = round
    ? (() => { const p = new Path2D(); p.arc(w / 2, top + fh / 2, Math.min(w, fh) / 2 - inset, 0, Math.PI * 2); return p; })()
    : rounded(inset + ends, top + inset, w - (inset + ends) * 2, fh - inset * 2, Math.max(2, rad - inset));
  const lac = c.createLinearGradient(0, top + inset, 0, top + fh - inset);
  lac.addColorStop(0, rgba(shadeColor(col, down ? 0.05 : 0.28)));
  lac.addColorStop(0.55, rgba(col));
  lac.addColorStop(1, rgba(shadeColor(col, -0.3)));
  c.fillStyle = lac; c.fill(panel);
  if (!off) {
    c.save(); c.clip(panel);
    const gl = c.createLinearGradient(0, top + inset, 0, top + fh * 0.55);
    gl.addColorStop(0, 'rgba(255,255,255,0.3)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, top, w, fh * 0.5);
    c.restore();
  }
  c.lineWidth = 2; c.strokeStyle = 'rgba(40,20,6,0.8)'; c.stroke(panel);
  if (ends) {
    const sr = Math.min(fh * 0.24, 14);
    stone(c, inset + ends / 2 + 1, top + fh / 2, sr, false);
    stone(c, w - inset - ends / 2 - 1, top + fh / 2, sr, true);
  }
  c.lineWidth = 2.5; c.strokeStyle = rgba(BROWN); c.stroke(face(top, 1.25));
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.9); c.shadowBlur = over ? 12 : 6;
    c.lineWidth = 3.5; c.strokeStyle = rgba(P.trim); c.stroke(face(top, 1.75));
    c.restore();
  }
};

/** Rice paper: the how-to card and the pause and result screens' card, with a red seal in a corner. */
const paperCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 10);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 20; c.shadowOffsetY = 8;
  c.fillStyle = '#f2e6cc'; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#f7eedb'); g.addColorStop(1, '#e8d8b6');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  // the paper's fibres
  const r = rng(29);
  for (let i = 0; i < Math.min(900, (w * h) / 120); i++) {
    c.strokeStyle = `rgba(150,110,60,${0.05 + r() * 0.1})`; c.lineWidth = 0.6 + r() * 0.8;
    const x = r() * w, y = r() * h, a = r() * Math.PI, l = 4 + r() * 14;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
  }
  const v = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(120,80,30,0.22)');
  c.fillStyle = v; c.fillRect(0, 0, w, h);
  c.restore();
  // dark wood rollers along the top and the bottom, as a hanging scroll
  for (const y of [0, h - 12]) {
    const roll = rounded(-2, y, w + 4, 12, 6);
    c.fillStyle = '#3a240e'; c.fill(roll);
    c.fillStyle = 'rgba(255,220,160,0.25)'; c.fillRect(4, y + 2, w - 8, 2);
  }
  seal(c, w - 36, 42, 32);
};

/** The emblem: a corner of the kaya board, five black stones in a row on its diagonal, white stones round them, a red seal. */
export function gomokuEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 0, 4 * u, 0, 0, 50 * u);
  halo.addColorStop(0, 'rgba(255,200,120,0.32)'); halo.addColorStop(1, 'rgba(255,200,120,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  const g = 13 * u, n = 6, half = (n - 1) * g / 2, pad = 6 * u;
  c.save();
  c.translate(-half - pad, -half - pad);
  const top = rounded(0, 0, 2 * (half + pad), 2 * (half + pad), 4 * u);
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 8 * u; c.shadowOffsetY = 4 * u;
  c.fillStyle = '#9c6a30'; c.fill(top);
  c.shadowColor = 'transparent';
  kaya(c, top, 2 * (half + pad), 2 * (half + pad), 11);
  c.lineWidth = 1.5 * u; c.strokeStyle = rgba(BROWN); c.stroke(top);
  c.restore();
  c.strokeStyle = 'rgba(58,36,14,0.9)'; c.lineWidth = 1.1 * u;
  for (let k = 0; k < n; k++) {
    c.beginPath(); c.moveTo(-half + k * g, -half); c.lineTo(-half + k * g, half); c.stroke();
    c.beginPath(); c.moveTo(-half, -half + k * g); c.lineTo(half, -half + k * g); c.stroke();
  }
  const r = 5.6 * u;
  for (const [x, y] of [[1, 0], [3, 1], [0, 3], [2, 4], [4, 5]]) stone(c, -half + x * g, -half + y * g, r, true);
  for (let k = 0; k < 5; k++) stone(c, -half + k * g, half - k * g - g, r, false);
  // the winning glow along the five
  c.save();
  c.lineCap = 'round'; c.shadowColor = 'rgba(255,230,150,0.9)'; c.shadowBlur = 6 * u;
  c.strokeStyle = 'rgba(255,240,180,0.55)'; c.lineWidth = 2.2 * u;
  c.beginPath(); c.moveTo(-half, half - g); c.lineTo(-half + 4 * g, half - 5 * g); c.stroke();
  c.restore();
  for (let k = 0; k < 5; k++) stone(c, -half + k * g, half - k * g - g, r, false);
  seal(c, half + pad - 3 * u, half + pad - 3 * u, 14 * u);
  c.restore();
}

/** Round the screen: the board's kaya edge with grid ticks, a black and a white stone in each corner. */
const BOARD_BORDER: BorderStyle = {
  thick: 18,
  inset: 8,
  edge(c, len, thick) {
    const p = rounded(0, 2, len, thick - 4, 3);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 4;
    c.fillStyle = rgba(KAYA); c.fill(p);
    c.restore();
    kaya(c, p, len, thick, 5);
    c.strokeStyle = 'rgba(58,36,14,0.85)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(0, thick / 2); c.lineTo(len, thick / 2); c.stroke();
    for (let x = 22; x <= len - 10; x += 44) { c.beginPath(); c.moveTo(x, 4); c.lineTo(x, thick - 4); c.stroke(); }
    c.lineWidth = 1.5; c.strokeStyle = rgba(BROWN); c.stroke(p);
  },
  corner: {
    size: 46,
    inset: 4,
    draw(c, size) {
      stone(c, size * 0.62, size * 0.62, size * 0.27, false);
      stone(c, size * 0.36, size * 0.36, size * 0.27, true);
    },
  },
};

/**
 * The HUD chips: a kaya frame round a black lacquer panel (the plaques' inlay, in the stones' ink),
 * a gloss along its top and a stone set into each end, black on the left and white on the right, as
 * on the wide buttons. The pause button is a square of the same lacquer in its kaya frame.
 */
export const HUD_SKIN: HudSkin = {
  pad: 10,
  font: SPICY_RICE,
  weight: '400',
  text: '#fff6e6',
  caption: '#ffcf6a',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const square = w <= h + 1;
    const rad = square ? 12 : Math.min(h / 2, 12);
    const outer = rounded(0, 0, w, h, rad);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = rgba(KAYA); c.fill(outer);
    c.restore();
    // plain kaya (no grain: the middle of the chip is stretched sideways)
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#ecbd74'); g.addColorStop(0.5, rgba(KAYA)); g.addColorStop(1, '#b9843e');
    c.fillStyle = g; c.fill(outer);
    const fr = 4;
    const panel = rounded(fr, fr, w - fr * 2, h - fr * 2, Math.max(2, rad - fr));
    const lac = c.createLinearGradient(0, fr, 0, h - fr);
    lac.addColorStop(0, rgba(shadeColor(INKC, 0.2))); lac.addColorStop(0.55, rgba(INKC)); lac.addColorStop(1, '#0d0b09');
    c.fillStyle = lac; c.fill(panel);
    c.save(); c.clip(panel);
    const gl = c.createLinearGradient(0, fr, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.16)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.5);
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(40,20,6,0.9)'; c.stroke(panel);
    c.lineWidth = 2; c.strokeStyle = rgba(BROWN); c.stroke(rounded(1, 1, w - 2, h - 2, rad - 1));
    if (!square) {
      const sr = Math.min(4.2, h * 0.1);
      stone(c, 9.5, h / 2, sr, false);
      stone(c, w - 9.5, h / 2, sr, true);
    }
    c.restore();
  },
};

export const GOMOKU_THEME: MenuTheme = {
  font: SPICY_RICE,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: SEAL, secondary: INKC, board: 0x2a1c10, trim: GOLD,
    label: '#fff6e6', labelStroke: INK, muted: '#b8946a', accent: '#ffcf6a',
    heading: '#a8281e', body: '#3a2410', icon: 0xfff6e6, shade: 0x0a0603,
  },
  logo: {
    fill: ['#fff1cc', '#f0c070', '#c98a3a'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#c8362b',
    depth: '#2a1a0c',
    bevel: true,
    shadow: 'rgba(0,0,0,0.6)',
    size: 132,
    upper: true,
    lineHeight: 0.92,
    emblem: { draw: gomokuEmblem, size: 230, overlap: 0.3 },
  },
  skin: plaquePainter,
  frame: { border: BOARD_BORDER, notes: paperCard, vignette: 0.55, dim: 0.3 },
  overlays: { ink: '#3a2410', lose: '#b02a1e', win: '#2f7d3a', titles: ['youWin', 'youLose', 'draw'] },
  hud: HUD_SKIN,
};
