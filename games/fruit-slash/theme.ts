// Fruit Slash's menu theme (src/core/menu-theme.ts): Racing Sans One, a fruit bar's chopping
// station. PLAY is a slice of watermelon (red flesh with black seeds over its white and green rind);
// the other buttons are planks of the dark chopping board with a knife's cut across them and the
// blade's cyan glint along the top; the switches sit in a groove of the board, a polished steel blade
// edge with a cyan gleam runs round the screen with a citrus slice in each corner, the how-to is
// written on a light maple cutting board with a handle hole and juice stains, and a watermelon cut
// in two under the blade's streak, juice flying, stands behind the logo. Every piece is painted once
// on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { RACING_SANS_ONE } from '@core/fonts/racing-sans-one';

const MELON = 0xff4d5e, RIND = 0x2f9e44, RIND_DK = 0x1b6b2c, WOOD = 0x4a2c17, WOOD_DK = 0x2a170b, BLADE = 0x3ee6ff, MAPLE = 0xe8c48e;
const INK = '#1e0f06';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 16807) % 2147483647 || 1; return s / 2147483647; };
}

/** Wood grain streaks over a w x h area (vertical planks like the Play scene's board run sideways here). */
function grain(c: CanvasRenderingContext2D, w: number, h: number, seed: number, col: string): void {
  const rnd = rng(seed);
  c.strokeStyle = col; c.lineWidth = 1.4;
  for (let y = 3; y < h; y += 4 + rnd() * 5) {
    c.beginPath(); c.moveTo(0, y);
    for (let x = 0; x <= w; x += 30) c.lineTo(x, y + Math.sin(x * 0.02 + rnd() * 3) * 1.5);
    c.stroke();
  }
}

/** A watermelon seed: a dark teardrop with a glint. */
function seed(c: CanvasRenderingContext2D, x: number, y: number, s: number, a: number): void {
  c.save();
  c.translate(x, y); c.rotate(a);
  c.fillStyle = '#1a1a1a';
  c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s * 0.7, 0, 0, s * 0.8); c.quadraticCurveTo(-s * 0.7, 0, 0, -s); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.4)'; c.beginPath(); c.arc(-s * 0.15, -s * 0.3, s * 0.18, 0, Math.PI * 2); c.fill();
  c.restore();
}

/** A citrus slice seen face-on: rind, pith and segments. */
function citrus(c: CanvasRenderingContext2D, x: number, y: number, r: number, skin: string, flesh: string): void {
  c.save();
  c.translate(x, y);
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = r * 0.3; c.shadowOffsetY = r * 0.1;
  c.fillStyle = skin; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
  c.shadowColor = 'transparent';
  c.fillStyle = '#fff6dc'; c.beginPath(); c.arc(0, 0, r * 0.86, 0, Math.PI * 2); c.fill();
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI * 2 + 0.06, a1 = ((i + 1) / 8) * Math.PI * 2 - 0.06;
    c.fillStyle = flesh;
    c.beginPath(); c.moveTo(Math.cos((a0 + a1) / 2) * r * 0.1, Math.sin((a0 + a1) / 2) * r * 0.1);
    c.arc(0, 0, r * 0.76, a0, a1); c.closePath(); c.fill();
  }
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(-r * 0.3, -r * 0.35, r * 0.18, 0, Math.PI * 2); c.fill();
  c.restore();
}

/**
 * The fruit bar's pieces. A melon-red face is a slice of watermelon (flesh with seeds over the white
 * and green rind); any other face is a plank of the dark chopping board with a knife's cut across it
 * and the blade's cyan glint on top. Hover glows cyan like the blade, a press sinks it, the chosen
 * switch segment has a gold rim, a disabled piece is ash grey. The track is a groove cut in the board;
 * the board a slab of it.
 */
const barPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(h / 2, 16);
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i));
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const outer = shape(0);
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.65)'; c.shadowBlur = sunk ? 5 : 16; c.shadowOffsetY = sunk ? 1 : 6;
    c.fillStyle = rgba(sunk ? 0x160b04 : WOOD); c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    if (!sunk) grain(c, w, h, o.seed, 'rgba(20,10,3,0.35)');
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sunk ? 'rgba(0,0,0,0.6)' : 'rgba(255,220,170,0.1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = sunk ? 'rgba(255,220,170,0.18)' : 'rgba(255,220,170,0.25)'; c.stroke(shape(1));
    c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(outer);
    return;
  }
  const melon = o.color === P.primary && !off;
  const col = off ? 0x6f6a66 : o.color;
  c.save();
  c.translate(0, down ? 3 : 0);
  c.save();
  c.shadowColor = over ? rgba(BLADE, 0.95) : 'rgba(0,0,0,0.6)';
  c.shadowBlur = down ? 4 : over ? 22 : 10;
  c.shadowOffsetY = down ? 1 : 5;
  c.fillStyle = rgba(melon ? RIND_DK : WOOD_DK); c.fill(outer);
  c.restore();
  if (melon) {
    // the rind along the bottom: dark green skin, light stripe, white pith; the red flesh above
    c.fillStyle = rgba(RIND_DK); c.fill(outer);
    c.save(); c.clip(outer);
    const rindH = Math.max(7, h * 0.2);
    c.fillStyle = rgba(RIND); c.fillRect(0, h - rindH, w, rindH);
    c.fillStyle = 'rgba(180,230,140,0.5)';
    for (let x = 6; x < w; x += 22) c.fillRect(x, h - rindH, 8, rindH);
    c.fillStyle = '#e9f8d8'; c.fillRect(0, h - rindH - 5, w, 5);
    const body = c.createLinearGradient(0, 0, 0, h - rindH - 5);
    body.addColorStop(0, rgba(shadeColor(col, down ? 0 : 0.25))); body.addColorStop(1, rgba(shadeColor(col, -0.15)));
    c.fillStyle = body; c.fill(rounded(0, 0, w, h - rindH - 5, Math.max(2, rad)));
    // the flesh's grain and seeds, kept to the edges so the label stays clear
    c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 1;
    for (let x = 10; x < w; x += 14) { c.beginPath(); c.moveTo(w / 2, h); c.lineTo(x, 0); c.stroke(); }
    if (kind !== 'round' && w >= 140) {
      const sy = (h - rindH) * 0.45;
      for (const [x, dy, a] of [[0.07, -0.1, -0.4], [0.13, 0.25, 0.3], [0.87, -0.1, 0.4], [0.93, 0.25, -0.3]] as const) {
        seed(c, w * x, sy + dy * h, Math.max(3, h * 0.07), a);
      }
    }
    if (!down) {
      const gl = c.createLinearGradient(0, 0, 0, h * 0.45);
      gl.addColorStop(0, 'rgba(255,255,255,0.35)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.45);
    }
    c.restore();
  } else {
    c.fillStyle = rgba(shadeColor(col, -0.4)); c.fill(outer);
    const face = shape(3);
    const body = c.createLinearGradient(0, 0, 0, h);
    body.addColorStop(0, rgba(shadeColor(col, down ? 0 : 0.2))); body.addColorStop(1, rgba(shadeColor(col, -0.25)));
    c.fillStyle = body; c.fill(face);
    c.save(); c.clip(face);
    if (!off) {
      grain(c, w, h, o.seed, 'rgba(20,10,3,0.3)');
      // a knife's cut across the plank, and the blade's cyan glint along the top edge
      c.strokeStyle = 'rgba(15,7,2,0.55)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(w * 0.62, h * 0.15); c.lineTo(w * 0.86, h * 0.8); c.stroke();
      c.strokeStyle = 'rgba(255,220,170,0.18)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(w * 0.62 + 2, h * 0.15); c.lineTo(w * 0.86 + 2, h * 0.8); c.stroke();
      const gl = c.createLinearGradient(0, 0, w, 0);
      gl.addColorStop(0, 'rgba(62,230,255,0)'); gl.addColorStop(0.3, 'rgba(160,245,255,0.7)'); gl.addColorStop(0.6, 'rgba(62,230,255,0)');
      c.fillStyle = gl; c.fillRect(0, 3, w, 2.5);
    }
    if (down) {
      const top = c.createLinearGradient(0, 0, 0, 14);
      top.addColorStop(0, 'rgba(0,0,0,0.45)'); top.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = top; c.fillRect(0, 0, w, 14);
    }
    c.restore();
  }
  c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(outer);
  if (on || over) {
    c.save();
    c.shadowColor = over ? rgba(BLADE, 0.95) : rgba(P.trim, 0.95); c.shadowBlur = over ? 14 : 8;
    c.lineWidth = over ? 4 : 3.5; c.strokeStyle = over ? rgba(0xbff8ff) : rgba(P.trim); c.stroke(shape(1.5));
    c.restore();
  }
  c.restore();
};

/** The how-to card: a light maple cutting board, a handle hole at the top, a few faint juice stains. */
const cuttingBoard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 24);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.7)'; c.shadowBlur = 22; c.shadowOffsetY = 9;
  c.fillStyle = rgba(shadeColor(MAPLE, -0.35)); c.fill(shape);
  c.restore();
  const face = rounded(4, 3, w - 8, h - 9, 21);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, rgba(shadeColor(MAPLE, 0.25))); g.addColorStop(1, rgba(shadeColor(MAPLE, -0.05)));
  c.fillStyle = g; c.fill(face);
  c.save(); c.clip(face);
  grain(c, w, h, 4242, 'rgba(140,90,40,0.16)');
  // juice stains
  for (const [x, y, r, col] of [[0.1, 0.75, 26, 'rgba(255,77,94,0.10)'], [0.9, 0.3, 20, 'rgba(255,166,43,0.12)'], [0.82, 0.85, 14, 'rgba(155,227,90,0.12)']] as const) {
    c.fillStyle = col; c.beginPath(); c.ellipse(w * x, h * y, r * 1.3, r, 0.4, 0, Math.PI * 2); c.fill();
  }
  // knife scores
  c.strokeStyle = 'rgba(110,70,30,0.18)'; c.lineWidth = 1.2;
  for (const [x1, y1, x2, y2] of [[0.06, 0.3, 0.2, 0.55], [0.75, 0.62, 0.95, 0.5], [0.4, 0.92, 0.58, 0.82]] as const) {
    c.beginPath(); c.moveTo(w * x1, h * y1); c.lineTo(w * x2, h * y2); c.stroke();
  }
  c.restore();
  c.lineWidth = 2; c.strokeStyle = INK; c.stroke(shape);
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,0.45)'; c.stroke(rounded(6, 5, w - 12, h - 13, 19));
  // the handle hole
  c.fillStyle = rgba(shadeColor(MAPLE, -0.45)); c.fill(rounded(w / 2 - 34, 10, 68, 13, 6.5));
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.fill(rounded(w / 2 - 32, 12, 64, 6, 3));
};

/** Round the screen: a polished steel blade edge with a cyan gleam; a citrus slice in each corner. */
const BLADE_BORDER: BorderStyle = {
  thick: 14,
  inset: 6,
  edge(c, len, thick) {
    const y0 = 2, hh = thick - 5;
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 5; c.shadowOffsetY = 2;
    const g = c.createLinearGradient(0, y0, 0, y0 + hh);
    g.addColorStop(0, '#5f6b76'); g.addColorStop(0.35, '#eef4f8'); g.addColorStop(0.6, '#a9b6c0'); g.addColorStop(1, '#3d4750');
    c.fillStyle = g; c.fill(rounded(0, y0, len, hh, hh / 2));
    c.restore();
    // the honed edge glints cyan along its inner side
    c.save();
    c.shadowColor = rgba(BLADE, 0.95); c.shadowBlur = 6;
    c.strokeStyle = rgba(0xbff8ff, 0.9); c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(6, y0 + hh - 0.5); c.lineTo(len - 6, y0 + hh - 0.5); c.stroke();
    c.restore();
    c.fillStyle = 'rgba(255,255,255,0.7)';
    for (let x = 90; x < len - 60; x += 220) { c.fillRect(x, y0 + hh * 0.3, 40, 1.5); }
  },
  corner: {
    size: 48,
    inset: 0,
    draw(c, s) {
      citrus(c, s / 2, s / 2, s * 0.4, '#ff9f1c', '#ffc04d');
    },
  },
};

/** The emblem: a watermelon cut in two halves flying apart under the blade's streak, juice and seeds flying. */
export function melonEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 0, 6 * u, 0, 0, 50 * u);
  halo.addColorStop(0, 'rgba(255,120,120,0.45)'); halo.addColorStop(1, 'rgba(255,120,120,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  const half = (x: number, y: number, a: number) => {
    c.save();
    c.translate(x * u, y * u); c.rotate(a);
    const r = 30 * u;
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 6 * u; c.shadowOffsetY = 3 * u;
    c.fillStyle = rgba(RIND_DK); c.beginPath(); c.arc(0, 0, r, 0, Math.PI); c.closePath(); c.fill();
    c.shadowColor = 'transparent';
    c.fillStyle = rgba(RIND); c.beginPath(); c.arc(0, 0, r * 0.93, 0, Math.PI); c.closePath(); c.fill();
    c.fillStyle = 'rgba(170,230,130,0.55)';
    for (let i = 1; i < 6; i++) { const aa = (i / 6) * Math.PI; c.beginPath(); c.moveTo(Math.cos(aa) * r * 0.6, Math.sin(aa) * r * 0.6); c.lineTo(Math.cos(aa) * r * 0.93, Math.sin(aa) * r * 0.93); c.lineWidth = 3 * u; c.strokeStyle = 'rgba(170,230,130,0.55)'; c.stroke(); }
    c.fillStyle = '#eaf8d6'; c.beginPath(); c.arc(0, 0, r * 0.84, 0, Math.PI); c.closePath(); c.fill();
    c.fillStyle = rgba(MELON); c.beginPath(); c.arc(0, 0, r * 0.76, 0, Math.PI); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(-r * 0.76, -1 * u, r * 1.52, 2 * u);
    for (const [sx, sy] of [[-0.4, 0.3], [0, 0.45], [0.4, 0.3], [-0.2, 0.15], [0.2, 0.15]] as const) seed(c, sx * r, sy * r, 2.6 * u, sx);
    c.restore();
  };
  // the two halves, cut faces turned up-left and down-right, drifting apart
  half(-12, -6, Math.PI + 0.55);
  half(12, 8, 0.55);
  // juice drops
  for (const [x, y, r] of [[-34, 14, 3.2], [30, -20, 2.6], [-26, -30, 2.2], [36, 24, 2], [4, -34, 1.8]] as const) {
    c.fillStyle = rgba(MELON, 0.9); c.beginPath(); c.arc(x * u, y * u, r * u, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.arc((x - r * 0.3) * u, (y - r * 0.3) * u, r * 0.35 * u, 0, Math.PI * 2); c.fill();
  }
  // the blade's streak through the cut: a cyan glow round a white core
  c.save();
  c.rotate(0.55);
  c.lineCap = 'round';
  c.shadowColor = rgba(BLADE, 1); c.shadowBlur = 12 * u;
  c.strokeStyle = rgba(BLADE, 0.55); c.lineWidth = 9 * u;
  c.beginPath(); c.moveTo(-48 * u, 1 * u); c.lineTo(48 * u, 1 * u); c.stroke();
  c.strokeStyle = '#ffffff'; c.lineWidth = 3 * u;
  c.beginPath(); c.moveTo(-44 * u, 1 * u); c.lineTo(46 * u, 1 * u); c.stroke();
  c.restore();
  c.restore();
}

/**
 * The HUD chips: a plank of the dark chopping board (its grain running along it), the blade's cyan
 * glint along the top edge as on the buttons, a warm hairline and a little citrus slice pinned in
 * each end (lime on the left, orange on the right). The pause button is a square of the same board.
 */
export const HUD_SKIN: HudSkin = {
  pad: 10,
  font: RACING_SANS_ONE,
  weight: '400',
  text: '#ffffff',
  caption: '#ffd23f',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const square = w <= h + 1;
    const rad = Math.min(h / 2, 14);
    const outer = rounded(0, 0, w, h, rad);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 4;
    c.fillStyle = rgba(WOOD_DK); c.fill(outer);
    c.restore();
    const face = rounded(2, 2, w - 4, h - 4, rad - 2);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(shadeColor(WOOD, 0.08))); g.addColorStop(1, rgba(shadeColor(WOOD_DK, -0.2)));
    c.fillStyle = g; c.fill(face);
    c.save(); c.clip(face);
    // grain along the plank: straight lines, so the stretched middle stays clean
    c.strokeStyle = 'rgba(20,10,3,0.3)'; c.lineWidth = 1.2;
    for (let y = 6; y < h - 3; y += 5.5) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.restore();
    c.save();
    c.shadowColor = rgba(BLADE, 0.9); c.shadowBlur = 5;
    c.fillStyle = rgba(BLADE, 0.9); c.fillRect(square ? w * 0.25 : rad, 5, square ? w * 0.5 : w - rad * 2, 2);
    c.restore();
    c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,220,170,0.25)'; c.stroke(rounded(4.5, 4.5, w - 9, h - 9, rad - 4.5));
    // a maple edge, as the cutting board's, so the plank stands off the dark board behind it
    c.lineWidth = 2; c.strokeStyle = rgba(MAPLE, 0.75); c.stroke(rounded(2, 2, w - 4, h - 4, rad - 2));
    c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(outer);
    if (!square) {
      const r = Math.min(6, h * 0.135);
      citrus(c, 10, h / 2 + 0.5, r, '#3f9e2a', '#a6e05a');
      citrus(c, w - 10, h / 2 + 0.5, r, '#f08a12', '#ffb84a');
    }
    c.restore();
  },
};

export const SLASH_THEME: MenuTheme = {
  font: RACING_SANS_ONE,
  fontScale: 1,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: MELON, secondary: 0x6b4226, board: WOOD, trim: 0xffd23f,
    label: '#ffffff', labelStroke: INK, muted: '#d9b896', accent: '#ffd23f',
    heading: '#c2263a', body: INK, icon: 0xffffff, shade: 0x120904,
  },
  logo: {
    fill: ['#fff6d6', '#ffb02e', '#ff4d5e'],
    outline: INK,
    outlineWidth: 0.13,
    rim: '#ffffff',
    depth: '#7a1020',
    shadow: 'rgba(0,0,0,0.6)',
    size: 124,
    upper: true,
    lineHeight: 0.95,
    emblem: { draw: melonEmblem, size: 220, overlap: 0.26 },
  },
  skin: barPainter,
  frame: { border: BLADE_BORDER, notes: cuttingBoard, vignette: 0.5, dim: 0.1 },
  overlays: { lose: '#c2263a', win: '#2e7d32', titles: ['boom', 'tooManyMiss'] },
  hud: HUD_SKIN,
};
