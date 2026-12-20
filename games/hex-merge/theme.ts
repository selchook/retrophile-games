// Hex Merge's menu theme (src/core/menu-theme.ts): a honeycomb in a violet night sky, in
// Audiowide, wide and spacey like the supernova the game builds to. The buttons are long hex
// capsules (pointed ends, a face in its colour on a darker side, a gloss band; PLAY in the 6's
// pink), the knobs are hex tiles, the switches sit in a sunk hex slot, a chain of little hexes
// (now and then one lit in a piece colour) borders the screen with a supernova hex in each corner,
// the how-to is written on a dark honeycomb card with the seven piece colours along its top, and a
// flower of hexes (1 to 6 round a bursting 7) stands behind the logo. Every piece is painted once
// on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { AUDIOWIDE } from '@core/fonts/audiowide';
import '@core/fonts/audiowide-plain-zero';
import { HEX_COLORS, SQ3 } from './board';

const PINK = 0xff4fa3, INDIGO = 0x5a3fb0, NIGHT = 0x1e1436, GOLD = 0xffd23f, CYAN = 0x3ee6ff;
const INK = '#120a24';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/** A flat-top hexagon of circumradius r round (x, y). */
function hex(x: number, y: number, r: number): Path2D {
  const p = new Path2D();
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 3) * k;
    if (k) p.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); else p.moveTo(x + r, y);
  }
  p.closePath();
  return p;
}

/** A long hex capsule (pointed ends) in the box (x, y, w, h). */
function capsule(x: number, y: number, w: number, h: number): Path2D {
  const k = Math.min(h * 0.36, w / 4);
  const p = new Path2D();
  p.moveTo(x + k, y); p.lineTo(x + w - k, y); p.lineTo(x + w, y + h / 2);
  p.lineTo(x + w - k, y + h); p.lineTo(x + k, y + h); p.lineTo(x, y + h / 2); p.closePath();
  return p;
}

/** A piece as in the game: a hex in its colour with a lighter rim, a darker middle and a gloss bar. */
export function hexTile(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: number): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = r * 0.15; c.shadowOffsetY = r * 0.08;
  c.fillStyle = rgba(shadeColor(col, -0.45)); c.fill(hex(x, y, r * 0.95));
  c.restore();
  c.fillStyle = rgba(col); c.fill(hex(x, y - r * 0.02, r * 0.86));
  c.fillStyle = rgba(shadeColor(col, -0.18)); c.fill(hex(x, y + r * 0.03, r * 0.6));
  c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillRect(x - r * 0.36, y - r * 0.68, r * 0.72, Math.max(2, r * 0.08));
}

/**
 * The hex skin: buttons and plates are hex capsules (a coloured face on a side a shade darker, a
 * gloss band, a thin light rim); hover glows gold, a press pushes the face onto its side, the chosen
 * switch segment has a gold rim, a disabled one is slate. Knobs are hex tiles; the track is a sunk
 * capsule slot, the board a dark panel with a faint honeycomb.
 */
const hexPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'board') {
    const shape = new Path2D(); shape.roundRect(0, 0, w, h, 22);
    c.save(); c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 16; c.shadowOffsetY = 6;
    c.fillStyle = rgba(NIGHT); c.fill(shape); c.restore();
    c.save(); c.clip(shape);
    c.strokeStyle = 'rgba(139,92,255,0.14)'; c.lineWidth = 1.5;
    for (let col = 0, x = 0; x < w + 30; col++, x += 18 * 1.5) for (let y = (col % 2) * 18 * SQ3 / 2; y < h + 30; y += 18 * SQ3) c.stroke(hex(x, y, 18));
    c.restore();
    c.lineWidth = 2.5; c.strokeStyle = rgba(0xaa8cff, 0.8); c.beginPath(); c.roundRect(1.25, 1.25, w - 2.5, h - 2.5, 21); c.stroke();
    return;
  }
  if (kind === 'track') {
    c.save(); c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 6;
    c.fillStyle = '#0d0818'; c.fill(capsule(0, 0, w, h)); c.restore();
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(60,40,110,0.25)');
    c.fillStyle = g; c.fill(capsule(0, 0, w, h));
    c.lineWidth = 2; c.strokeStyle = 'rgba(170,140,255,0.4)'; c.stroke(capsule(1, 1, w - 2, h - 2));
    return;
  }
  const col = off ? 0x4a4562 : o.color;
  const side = Math.max(5, Math.round(h * 0.08)), dy = down ? side - 2 : 0;
  if (kind === 'round') {
    const r = Math.min(w, h - side) / 2 / (SQ3 / 2) * 0.98, x = w / 2, y = (h - side) / 2;
    c.save();
    c.shadowColor = over ? rgba(P.trim, 0.9) : 'rgba(0,0,0,0.5)'; c.shadowBlur = over ? 16 : 8;
    c.fillStyle = rgba(shadeColor(col, -0.42)); c.fill(hex(x, y + side, Math.min(r, w / 2)));
    c.restore();
    const rr = Math.min(r, w / 2);
    c.fillStyle = rgba(col); c.fill(hex(x, y + dy, rr));
    c.fillStyle = rgba(shadeColor(col, -0.12)); c.fill(hex(x, y + dy + rr * 0.05, rr * 0.66));
    if (!off) { c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(x - rr * 0.3, y + dy - rr * 0.7, rr * 0.6, Math.max(2, rr * 0.08)); }
    c.lineWidth = on || over ? 3.5 : 2; c.strokeStyle = on || over ? rgba(P.trim) : 'rgba(255,255,255,0.35)'; c.stroke(hex(x, y + dy, rr - 1.5));
    return;
  }
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.9) : 'rgba(0,0,0,0.5)'; c.shadowBlur = over ? 18 : 10; c.shadowOffsetY = over ? 0 : 4;
  c.fillStyle = rgba(shadeColor(col, -0.42)); c.fill(capsule(0, side, w, h - side));
  c.restore();
  const face = capsule(0, dy, w, h - side);
  const g = c.createLinearGradient(0, dy, 0, dy + h - side);
  g.addColorStop(0, rgba(shadeColor(col, 0.18))); g.addColorStop(0.55, rgba(col)); g.addColorStop(1, rgba(shadeColor(col, -0.15)));
  c.fillStyle = g; c.fill(face);
  if (!off) {
    c.save(); c.clip(face);
    const gl = c.createLinearGradient(0, dy, 0, dy + (h - side) * 0.45);
    gl.addColorStop(0, 'rgba(255,255,255,0.38)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, dy, w, (h - side) * 0.45);
    c.restore();
  }
  if (on || over) { c.lineWidth = 4; c.strokeStyle = rgba(P.trim); c.stroke(capsule(2, dy + 2, w - 4, h - side - 4)); }
  else { c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.3)'; c.stroke(capsule(1, dy + 1, w - 2, h - side - 2)); }
};

/** The dark honeycomb card behind the how-to and on the pause and result screens. */
const combCard: NotesPainter = (c, w, h) => {
  const shape = new Path2D(); shape.roundRect(0, 0, w, h, 26);
  c.save();
  c.shadowColor = 'rgba(139,92,255,0.4)'; c.shadowBlur = 22;
  c.fillStyle = 'rgba(22,14,40,0.95)'; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const g = c.createRadialGradient(w / 2, 0, 10, w / 2, 0, Math.max(w, h));
  g.addColorStop(0, 'rgba(90,63,176,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(139,92,255,0.12)'; c.lineWidth = 1.5;
  for (let col = 0, x = 0; x < w + 40; col++, x += 22 * 1.5) for (let y = (col % 2) * 22 * SQ3 / 2; y < h + 40; y += 22 * SQ3) c.stroke(hex(x, y, 22));
  c.restore();
  c.lineWidth = 3; c.strokeStyle = rgba(CYAN, 0.6);
  c.beginPath(); c.roundRect(1.5, 1.5, w - 3, h - 3, 25); c.stroke();
  // the seven piece colours along the top
  for (let v = 1; v <= 7; v++) { c.fillStyle = rgba(HEX_COLORS[v]); c.fill(hex(w / 2 + (v - 4) * 26, 14, 9)); }
};

/** The emblem: a flower of hexes, the numbers 1 to 6 round a 7 going supernova. */
export function hexEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100, r = 15 * u;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 0, 4 * u, 0, 0, 50 * u);
  halo.addColorStop(0, 'rgba(139,92,255,0.6)'); halo.addColorStop(0.5, 'rgba(255,79,163,0.18)'); halo.addColorStop(1, 'rgba(139,92,255,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  const ring: Array<[number, number]> = [[0, -1], [1, -1], [1, 0], [0, 1], [-1, 1], [-1, 0]];
  ring.forEach(([q, rr], k) => {
    const x = 1.5 * r * q * 1.06, y = SQ3 * r * (rr + q / 2) * 1.06;
    hexTile(c, x, y, r, HEX_COLORS[k + 1]);
    c.font = `${Math.round(r * 0.9)}px "${AUDIOWIDE}", sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = r * 0.22; c.lineJoin = 'round'; c.strokeStyle = '#000000'; c.strokeText(String(k + 1), x, y + r * 0.04);
    c.fillStyle = '#ffffff'; c.fillText(String(k + 1), x, y + r * 0.04);
  });
  hexTile(c, 0, 0, r * 1.05, HEX_COLORS[7]);
  // the burst: eight rays and a white star in the middle
  c.save();
  c.shadowColor = 'rgba(255,255,255,0.95)'; c.shadowBlur = 10 * u;
  c.fillStyle = '#ffffff';
  const s1 = r * 0.62, s2 = r * 0.16;
  c.beginPath();
  for (let k = 0; k < 16; k++) {
    const a = (Math.PI / 8) * k - Math.PI / 2, rad = k % 2 ? s2 : (k % 4 ? s1 * 0.6 : s1);
    if (k) c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); else c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  c.closePath(); c.fill();
  c.restore();
  c.restore();
}

/** Round the screen: a chain of little hexes, every fourth lit in a piece colour; a supernova hex in each corner. */
const HEX_BORDER: BorderStyle = {
  thick: 20,
  inset: 8,
  edge(c, len, thick) {
    const r = 7, step = 22, y = thick / 2;
    let i = 0;
    for (let x = r + 2; x + r <= len; x += step, i++) {
      if (i % 4 === 2) { c.fillStyle = rgba(HEX_COLORS[1 + ((i >> 2) % 6)], 0.9); c.fill(hex(x, y, r)); }
      else { c.lineWidth = 2; c.strokeStyle = 'rgba(139,92,255,0.6)'; c.stroke(hex(x, y, r)); }
    }
  },
  corner: {
    size: 48,
    inset: 6,
    draw(c, size) {
      const m = size / 2;
      const g = c.createRadialGradient(m, m, 2, m, m, m);
      g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(139,92,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, size, size);
      hexTile(c, m, m, m * 0.82, HEX_COLORS[7]);
      c.fillStyle = '#ffffff';
      c.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (Math.PI / 4) * k - Math.PI / 2, rad = k % 2 ? m * 0.1 : m * 0.42;
        if (k) c.lineTo(m + Math.cos(a) * rad, m + Math.sin(a) * rad); else c.moveTo(m + Math.cos(a) * rad, m + Math.sin(a) * rad);
      }
      c.closePath(); c.fill();
    },
  },
};

/**
 * The HUD chips: a long hex capsule of the honeycomb card's dark violet glass on a deeper indigo
 * side, a violet rim, a cyan gloss line along the top and a little piece hex in each pointed end
 * (the 1's colour on the left, the 7's on the right). The pause button is a hex tile of the same
 * glass on its side.
 */
export const HUD_SKIN: HudSkin = {
  pad: 11,
  // Audiowide, with the plain zero (@core/fonts/audiowide-plain-zero) like Crater Colony's
  font: AUDIOWIDE,
  weight: '400',
  text: '#ffffff',
  caption: '#3ee6ff',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const square = w <= h + 1;
    const side = 4, fh = h - side;
    const shape = (y: number, i = 0): Path2D => {
      if (square) return hex(w / 2, y + fh / 2, fh / 2 / (SQ3 / 2) * 0.98 - i);
      const k = fh * 0.32, p = new Path2D();
      p.moveTo(k + i * 0.5, y + i); p.lineTo(w - k - i * 0.5, y + i); p.lineTo(w - i, y + fh / 2);
      p.lineTo(w - k - i * 0.5, y + fh - i); p.lineTo(k + i * 0.5, y + fh - i); p.lineTo(i, y + fh / 2); p.closePath();
      return p;
    };
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = rgba(shadeColor(INDIGO, -0.45)); c.fill(shape(side));
    c.restore();
    const face = shape(0);
    const g = c.createLinearGradient(0, 0, 0, fh);
    g.addColorStop(0, 'rgba(58,40,110,0.97)'); g.addColorStop(0.6, 'rgba(30,20,54,0.97)'); g.addColorStop(1, 'rgba(20,12,38,0.97)');
    c.fillStyle = g; c.fill(face);
    c.lineWidth = 2; c.strokeStyle = rgba(0xaa8cff, 0.85); c.stroke(shape(0, 1));
    if (square) {
      c.fillStyle = rgba(CYAN, 0.7); c.fillRect(w / 2 - fh * 0.2, 5, fh * 0.4, 2);
    } else {
      c.fillStyle = rgba(CYAN, 0.55); c.fillRect(fh * 0.5, 4, w - fh, 2);
      const r = Math.min(4.6, fh * 0.12);
      c.fillStyle = rgba(HEX_COLORS[1]); c.fill(hex(9, fh / 2, r));
      c.fillStyle = rgba(HEX_COLORS[7]); c.fill(hex(w - 9, fh / 2, r));
    }
    c.restore();
  },
};

export const HEX_THEME: MenuTheme = {
  font: AUDIOWIDE,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: PINK, secondary: INDIGO, board: NIGHT, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#a49cc8', accent: '#ffd23f',
    heading: '#3ee6ff', body: '#ece6ff', icon: 0xffffff, shade: 0x07040f,
  },
  logo: {
    fill: ['#ffffff', '#d8fbff', '#3ee6ff'],
    outline: INK,
    outlineWidth: 0.13,
    rim: '#ff4fa3',
    depth: '#3a1450',
    shadow: 'rgba(139,92,255,0.5)',
    size: 116,
    upper: true,
    lineHeight: 0.95,
    emblem: { draw: hexEmblem, size: 230, overlap: 0.3 },
  },
  skin: hexPainter,
  frame: { border: HEX_BORDER, notes: combCard, vignette: 0.55, dim: 0.3 },
  overlays: { lose: '#ff7aa8', win: '#ffd23f', titles: ['boardFull'] },
  hud: HUD_SKIN,
};
