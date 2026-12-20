// Reversi's menu theme (src/core/menu-theme.ts): Cinzel, a quiet games club with green felt,
// walnut and brass. Buttons are lacquered discs seen side on: the face (PLAY the felt's emerald,
// the rest black lacquer) with a brass inlay line, standing on an edge that shows a disc's two
// layers, white over black; hover glows brass and the chosen switch segment wears a brass rim.
// The switch sits in a walnut slot lined with felt, a walnut rail with brass studs runs round the
// screen with a disc mid-flip in each corner, the how-to is on a felt card in a walnut frame with
// brass corner brackets, and the four opening discs (one turning over) sit behind the logo. Every
// piece is painted once on a canvas (the core caches it under the Ayvago intro); nothing here runs
// in play.
import { shadeColor, type HudSkin, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';
import { CINZEL } from '@core/fonts/cinzel';

const FELT = 0x1f8a4c, EMERALD = 0x178a4a, LACQUER = 0x1c1d22, WALNUT = 0x6e3f1b, BRASS = 0xd9a441, IVORY = 0xf3efe2;
const INK = '#120c06';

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

/** Walnut filling a path: a warm gradient with grain lines. */
function walnut(c: CanvasRenderingContext2D, p: Path2D, w: number, h: number, seed: number): void {
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#8a5428'); g.addColorStop(0.5, rgba(WALNUT)); g.addColorStop(1, '#55300f');
  c.fillStyle = g; c.fill(p);
  const r = rng(seed);
  c.save(); c.clip(p);
  for (let i = 0; i < Math.max(5, h / 4); i++) {
    const y0 = r() * h;
    c.strokeStyle = r() < 0.7 ? `rgba(40,18,4,${0.12 + r() * 0.14})` : `rgba(255,210,150,${0.06 + r() * 0.08})`;
    c.lineWidth = 0.8 + r() * 1.4;
    c.beginPath();
    for (let x = -4; x <= w + 4; x += 8) { const y = y0 + Math.sin(x * 0.03 + i) * 2; if (x < 0) c.moveTo(x, y); else c.lineTo(x, y); }
    c.stroke();
  }
  c.restore();
}

/** Felt filling a path, with fibres. */
function felt(c: CanvasRenderingContext2D, p: Path2D, w: number, h: number, seed: number, col = FELT): void {
  c.fillStyle = rgba(col); c.fill(p);
  const r = rng(seed);
  c.save(); c.clip(p);
  for (let i = 0; i < Math.min(2500, (w * h) / 30); i++) {
    c.fillStyle = r() < 0.5 ? `rgba(255,255,255,${r() * 0.07})` : `rgba(0,0,0,${r() * 0.12})`;
    c.fillRect(r() * w, r() * h, 1, 1 + r() * 1.5);
  }
  const v = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.7);
  v.addColorStop(0, 'rgba(255,255,220,0.05)'); v.addColorStop(1, 'rgba(0,0,0,0.25)');
  c.fillStyle = v; c.fillRect(0, 0, w, h);
  c.restore();
}

/** A disc from above: black or white, glossy, with the raised rim of the game's discs. */
export function disc(c: CanvasRenderingContext2D, x: number, y: number, r: number, white: boolean): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = r * 0.35; c.shadowOffsetY = r * 0.15;
  c.fillStyle = white ? '#c9c4b8' : '#0c0c0e';
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.restore();
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  if (white) { g.addColorStop(0, '#ffffff'); g.addColorStop(0.75, '#f1ede2'); g.addColorStop(1, '#cfc9bb'); }
  else { g.addColorStop(0, '#5a5a62'); g.addColorStop(0.6, '#222226'); g.addColorStop(1, '#0c0c0e'); }
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 0.95, 0, Math.PI * 2); c.fill();
  c.lineWidth = r * 0.09; c.strokeStyle = white ? 'rgba(150,140,120,0.6)' : 'rgba(255,255,255,0.22)';
  c.beginPath(); c.arc(x, y, r * 0.7, 0, Math.PI * 2); c.stroke();
}

/** A disc turning over, seen edge on: a narrow ellipse, white face over its black underside. */
function flipping(c: CanvasRenderingContext2D, x: number, y: number, r: number, k = 0.35): void {
  const t = r * 0.22;
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = r * 0.3; c.shadowOffsetY = r * 0.12;
  c.fillStyle = '#0c0c0e'; c.beginPath(); c.ellipse(x + t * 0.5, y, r * k, r, 0, 0, Math.PI * 2); c.fill();
  c.restore();
  const g = c.createLinearGradient(x - r * k, 0, x + r * k, 0);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#cfc9bb');
  c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r * k, r, 0, 0, Math.PI * 2); c.fill();
  c.lineWidth = Math.max(1, r * 0.06); c.strokeStyle = 'rgba(120,110,90,0.7)'; c.stroke();
}

/** A brass stud. */
function stud(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#fff1c0'); g.addColorStop(0.5, rgba(BRASS)); g.addColorStop(1, '#6a4612');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.lineWidth = Math.max(1, r * 0.2); c.strokeStyle = 'rgba(60,36,8,0.8)'; c.stroke();
}

/**
 * Lacquered disc buttons: the face in its colour (emerald PLAY, black lacquer for the rest), a
 * gloss band and a brass inlay line inside the edge, standing on a disc's side: a white layer
 * over a black one. Pressed, the face sinks onto it; hover glows brass; the chosen switch segment
 * wears a brass rim; a disabled piece is a dull grey. The track is a walnut slot lined with felt,
 * the board a felt panel in walnut.
 */
const discPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    const outer = rounded(0, 0, w, h, sunk ? h / 2 : 20);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 10; c.shadowOffsetY = 4;
    c.fillStyle = rgba(WALNUT); c.fill(outer);
    c.restore();
    walnut(c, outer, w, h, o.seed);
    const inset = sunk ? 6 : 10;
    const inner = rounded(inset, inset, w - inset * 2, h - inset * 2, sunk ? (h - inset * 2) / 2 : 12);
    felt(c, inner, w, h, o.seed + 7, sunk ? 0x0f4a28 : FELT);
    if (sunk) {
      c.save(); c.clip(inner);
      const g = c.createLinearGradient(0, inset, 0, h);
      g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.45, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.restore();
    }
    c.lineWidth = 2; c.strokeStyle = rgba(BRASS, 0.75); c.stroke(inner);
    c.lineWidth = 3; c.strokeStyle = '#2e1606'; c.stroke(rounded(1.5, 1.5, w - 3, h - 3, sunk ? (h - 3) / 2 : 19));
    return;
  }
  const col = off ? 0x5c5e60 : o.color;
  const edge = 7, fh = h - edge;
  const rad = round ? Math.min(w, fh) / 2 : Math.min(fh / 2, 16);
  const face = (y: number, i = 0): Path2D => {
    if (!round) return rounded(i, y + i, w - i * 2, fh - i * 2, rad - i);
    const p = new Path2D(); p.arc(w / 2, y + fh / 2, Math.min(w, fh) / 2 - i, 0, Math.PI * 2); return p;
  };
  const top = down ? edge - 2 : 0;
  // the disc's side: black underneath, a white layer over it
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.85) : 'rgba(0,0,0,0.55)';
  c.shadowBlur = over ? 20 : 9; c.shadowOffsetY = over ? 0 : 4;
  c.fillStyle = '#0c0c0e'; c.fill(face(edge));
  c.restore();
  c.fillStyle = '#e9e4d6'; c.fill(face(edge * 0.5 + (down ? 1 : 0)));
  const body = c.createLinearGradient(0, top, 0, top + fh);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0.08 : 0.32)));
  body.addColorStop(0.5, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.25)));
  c.fillStyle = body; c.fill(face(top));
  if (!off) {
    c.save(); c.clip(face(top));
    const gl = c.createLinearGradient(0, top, 0, top + fh * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.32)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl;
    if (round) { c.beginPath(); c.ellipse(w / 2, top + fh * 0.3, w * 0.32, fh * 0.18, 0, 0, Math.PI * 2); c.fill(); }
    else c.fill(rounded(6, top + 3, w - 12, fh * 0.4, rad - 4));
    c.restore();
  }
  // the brass inlay just inside the edge, and the edge itself
  c.lineWidth = 1.6; c.strokeStyle = rgba(BRASS, off ? 0.35 : 0.85); c.stroke(face(top, round ? 6 : 5));
  c.lineWidth = 2; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.stroke(face(top, 1));
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.9); c.shadowBlur = over ? 12 : 6;
    c.lineWidth = 3.5; c.strokeStyle = rgba(P.trim); c.stroke(face(top, 1.75));
    c.restore();
  }
};

/** A felt card in a walnut frame with brass corner brackets: the how-to, the pause and result screens. */
const feltCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 22);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 22; c.shadowOffsetY = 8;
  c.fillStyle = rgba(WALNUT); c.fill(shape);
  c.restore();
  walnut(c, shape, w, h, 17);
  const f = 14, inner = rounded(f, f, w - f * 2, h - f * 2, 12);
  felt(c, inner, w, h, 23, 0x145c33);
  // faint grid lines, as the board's
  c.save(); c.clip(inner);
  c.strokeStyle = 'rgba(10,60,30,0.55)'; c.lineWidth = 2;
  for (let x = f + 48; x < w - f; x += 48) { c.beginPath(); c.moveTo(x, f); c.lineTo(x, h - f); c.stroke(); }
  for (let y = f + 48; y < h - f; y += 48) { c.beginPath(); c.moveTo(f, y); c.lineTo(w - f, y); c.stroke(); }
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(f, f, w - f * 2, h - f * 2);
  c.restore();
  c.lineWidth = 2; c.strokeStyle = rgba(BRASS, 0.8); c.stroke(inner);
  c.lineWidth = 3; c.strokeStyle = '#2e1606'; c.stroke(rounded(1.5, 1.5, w - 3, h - 3, 21));
  // brass corner brackets
  const b = 30;
  c.save();
  c.lineWidth = 5; c.lineCap = 'round'; c.strokeStyle = rgba(BRASS);
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 3; c.shadowOffsetY = 1;
  for (const [x, y, sx, sy] of [[f + 4, f + 4, 1, 1], [w - f - 4, f + 4, -1, 1], [f + 4, h - f - 4, 1, -1], [w - f - 4, h - f - 4, -1, -1]]) {
    c.beginPath(); c.moveTo(x, y + sy * b); c.lineTo(x, y); c.lineTo(x + sx * b, y); c.stroke();
  }
  c.restore();
  for (const [x, y] of [[f + 4, f + 4], [w - f - 4, f + 4], [f + 4, h - f - 4], [w - f - 4, h - f - 4]]) stud(c, x, y, 4.5);
};

/** The emblem: the four opening discs on a square of felt, the white one at top right turning over. */
export function reversiEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 0, 4 * u, 0, 0, 50 * u);
  halo.addColorStop(0, 'rgba(255,220,150,0.32)'); halo.addColorStop(1, 'rgba(255,220,150,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  const s = 30 * u, half = s, fr = 6 * u;
  // walnut frame and felt
  c.save();
  c.translate(-half - fr, -half - fr);
  const outer = rounded(0, 0, 2 * (half + fr), 2 * (half + fr), 6 * u);
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 8 * u; c.shadowOffsetY = 3 * u;
  c.fillStyle = rgba(WALNUT); c.fill(outer);
  c.shadowColor = 'transparent';
  walnut(c, outer, 2 * (half + fr), 2 * (half + fr), 5);
  c.restore();
  felt(c, rounded(-half, -half, 2 * half, 2 * half, 2 * u), 2 * half, 2 * half, 9);
  c.strokeStyle = '#0f5a2e'; c.lineWidth = 1.6 * u;
  c.beginPath(); c.moveTo(0, -half); c.lineTo(0, half); c.moveTo(-half, 0); c.lineTo(half, 0); c.stroke();
  c.lineWidth = 1.2 * u; c.strokeStyle = rgba(BRASS, 0.8); c.strokeRect(-half, -half, 2 * half, 2 * half);
  const r = 12.5 * u, o = s / 2;
  disc(c, -o, -o, r, true);
  disc(c, -o, o, r, false);
  disc(c, o, o, r, true);
  flipping(c, o, -o, r, 0.32);
  for (const [x, y] of [[-half - fr * 0.5, -half - fr * 0.5], [half + fr * 0.5, -half - fr * 0.5], [-half - fr * 0.5, half + fr * 0.5], [half + fr * 0.5, half + fr * 0.5]]) stud(c, x, y, 2.6 * u);
  c.restore();
}

/** Round the screen: a walnut rail with brass studs, a disc in each corner. */
const WALNUT_BORDER: BorderStyle = {
  thick: 18,
  inset: 8,
  edge(c, len, thick) {
    const p = rounded(0, 2, len, thick - 4, 4);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 4;
    c.fillStyle = rgba(WALNUT); c.fill(p);
    c.restore();
    walnut(c, p, len, thick, 3);
    c.lineWidth = 1; c.strokeStyle = rgba(BRASS, 0.55);
    c.beginPath(); c.moveTo(0, thick / 2); c.lineTo(len, thick / 2); c.stroke();
    for (let x = 36; x <= len - 20; x += 72) stud(c, x, thick / 2, 3.2);
  },
  corner: {
    size: 46,
    inset: 4,
    draw(c, size) {
      disc(c, size / 2 + 4, size / 2 + 4, size / 2 - 8, false);
      disc(c, size / 2 - 3, size / 2 - 3, size / 2 - 8, true);
    },
  },
};

/**
 * The HUD chips (MenuTheme.hud): a strip of the table's dark felt set in a walnut rail, a brass
 * inlay line inside the rail and a brass stud at each end, like the frame round the how-to card.
 * Detail only in the end caps; the middle is plain felt the core's 3-slice can stretch.
 */
const REVERSI_HUD: HudSkin = {
  pad: 10,
  // the readouts keep the core's face: Cinzel sets a lowercase i as a small capital without its
  // dot, which turns Turkish 'Rakip' or 'Seri' into dotless-ı words
  text: '#f3efe2',
  caption: '#e8c06a',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(14, h * 0.32), f = 4;
    const outer = rounded(0, 0, w, h, rad);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = rgba(WALNUT); c.fill(outer);
    c.restore();
    // the walnut rail: a warm vertical gradient (no grain across the run)
    const wg = c.createLinearGradient(0, 0, 0, h);
    wg.addColorStop(0, '#9a6030'); wg.addColorStop(0.5, rgba(WALNUT)); wg.addColorStop(1, '#4a2808');
    c.fillStyle = wg; c.fill(outer);
    // the felt inside it, deep green, lit a little at the top
    const inner = rounded(f, f, w - f * 2, h - f * 2, rad - f + 1);
    const fg = c.createLinearGradient(0, f, 0, h - f);
    fg.addColorStop(0, '#16603a'); fg.addColorStop(0.5, '#0f4a2a'); fg.addColorStop(1, '#0a3820');
    c.fillStyle = fg; c.fill(inner);
    c.save(); c.clip(inner);
    const sh = c.createLinearGradient(0, f, 0, f + 6);
    sh.addColorStop(0, 'rgba(0,0,0,0.45)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = sh; c.fillRect(0, f, w, 6);
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = rgba(BRASS, 0.75); c.stroke(inner);
    c.lineWidth = 2; c.strokeStyle = '#2e1606'; c.stroke(rounded(1, 1, w - 2, h - 2, rad - 0.5));
    // a brass stud at each end, on the rail's inlay
    stud(c, f + 2.5, h / 2, 2.8);
    stud(c, w - f - 2.5, h / 2, 2.8);
    c.restore();
  },
};

export const REVERSI_THEME: MenuTheme = {
  font: CINZEL,
  fontScale: 0.92,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: 'upper',
  palette: {
    primary: EMERALD, secondary: LACQUER, board: 0x0f3a22, trim: BRASS,
    label: '#f3efe2', labelStroke: INK, muted: '#8fb8a0', accent: '#e8c06a',
    heading: '#e8c06a', body: '#eef4ea', icon: IVORY, shade: 0x041008,
  },
  logo: {
    fill: ['#ffffff', '#f3efe2', '#c9c1ad'],
    outline: INK,
    outlineWidth: 0.11,
    rim: '#d9a441',
    depth: '#1c1d22',
    bevel: true,
    shadow: 'rgba(0,0,0,0.6)',
    size: 140,
    upper: true,
    lineHeight: 0.9,
    emblem: { draw: reversiEmblem, size: 230, overlap: 0.3 },
  },
  skin: discPainter,
  frame: { border: WALNUT_BORDER, notes: feltCard, vignette: 0.55, dim: 0.3 },
  overlays: { lose: '#ff6a4a', win: '#7dff9a', titles: ['youWin', 'youLose', 'draw'] },
  hud: REVERSI_HUD,
};
