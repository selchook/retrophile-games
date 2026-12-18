// Lights Out's menu theme (src/core/menu-theme.ts): an arcade switchboard at night, in the game's
// own pixel look (Press Start 2P, with the house's full-height Turkish İ, Ö and Ü in front of it).
// The buttons are chunky pixel keys with hard bevels (PLAY a lit amber key, the rest indigo with
// a cyan edge), the switches sit in a dark slot, a marquee of little bulbs runs round the screen
// with a lit bulb tile in each corner, the how-to is written on the board's dark panel with its
// cyan rim, and a 3 x 3 board with a cross of lights on stands behind the logo. Hard edges, no
// blur: every piece is painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type HudSkin, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

const AMBER = 0xffb000, INDIGO = 0x2e3270, NAVY = 0x14163a, CYAN = 0x3ee6ff, YELLOW = 0xffd23f;
const INK = '#07081a';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/** A rectangle with stepped (pixel) corners of `k` px. */
function chamfer(x: number, y: number, w: number, h: number, k: number): Path2D {
  const p = new Path2D();
  p.moveTo(x + k, y); p.lineTo(x + w - k, y); p.lineTo(x + w - k, y + k / 2); p.lineTo(x + w - k / 2, y + k / 2);
  p.lineTo(x + w - k / 2, y + k); p.lineTo(x + w, y + k); p.lineTo(x + w, y + h - k); p.lineTo(x + w - k / 2, y + h - k);
  p.lineTo(x + w - k / 2, y + h - k / 2); p.lineTo(x + w - k, y + h - k / 2); p.lineTo(x + w - k, y + h); p.lineTo(x + k, y + h);
  p.lineTo(x + k, y + h - k / 2); p.lineTo(x + k / 2, y + h - k / 2); p.lineTo(x + k / 2, y + h - k); p.lineTo(x, y + h - k);
  p.lineTo(x, y + k); p.lineTo(x + k / 2, y + k); p.lineTo(x + k / 2, y + k / 2); p.lineTo(x + k, y + k / 2); p.closePath();
  return p;
}

/** A bulb tile as in the game (lit amber or dark glass), `s` wide, top-left (x, y). */
export function bulb(c: CanvasRenderingContext2D, x: number, y: number, s: number, lit: boolean): void {
  const u = s / 120;
  const rr = (rx: number, ry: number, w: number, h: number, r: number, col: string) => {
    c.fillStyle = col; c.beginPath(); c.roundRect(x + rx * u, y + ry * u, w * u, h * u, r * u); c.fill();
  };
  if (lit) {
    c.save();
    const g = c.createRadialGradient(x + s / 2, y + s / 2, 0, x + s / 2, y + s / 2, s * 0.85);
    g.addColorStop(0, 'rgba(255,210,63,0.45)'); g.addColorStop(1, 'rgba(255,210,63,0)');
    c.fillStyle = g; c.fillRect(x - s * 0.4, y - s * 0.4, s * 1.8, s * 1.8);
    c.restore();
    rr(4, 8, 112, 112, 22, '#7a4a00'); rr(4, 4, 112, 108, 22, '#ffb000'); rr(12, 10, 96, 92, 18, '#ffd23f');
    c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(x + 60 * u, y + 56 * u, 26 * u, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.arc(x + 52 * u, y + 48 * u, 9 * u, 0, Math.PI * 2); c.fill();
  } else {
    rr(4, 8, 112, 112, 22, '#05060f'); rr(4, 4, 112, 108, 22, '#23264a'); rr(12, 10, 96, 92, 18, '#161833');
    c.fillStyle = '#2c2f5a'; c.beginPath(); c.arc(x + 60 * u, y + 56 * u, 26 * u, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(74,79,138,0.6)'; c.beginPath(); c.arc(x + 52 * u, y + 48 * u, 7 * u, 0, Math.PI * 2); c.fill();
  }
}

/**
 * The pixel key: a face with stepped corners, a flat colour, a light band along the top and a
 * dark one along the bottom (its side), a black outline. Hover lights a cyan outline, a press
 * pushes the key down onto its side, the chosen switch segment has a yellow outline, a disabled key
 * is slate. The track is a dark slot with a dotted floor; the board the switchboard's panel; a
 * round knob is a bulb.
 */
const pixelPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'round') {
    bulb(c, (w - Math.min(w, h)) / 2, (h - Math.min(w, h)) / 2 + (down ? 2 : 0), Math.min(w, h), o.color === P.primary || over || on);
    return;
  }
  const k = Math.max(8, Math.min(14, Math.round(h * 0.2 / 2) * 2));
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.fillStyle = INK; c.fill(chamfer(-3, -3, w + 6, h + 6, k + 2));
    c.fillStyle = rgba(sunk ? 0x090a1e : NAVY); c.fill(chamfer(0, 0, w, h, k));
    c.fillStyle = sunk ? 'rgba(0,0,0,0.5)' : rgba(shadeColor(NAVY, 0.15));
    c.fillRect(k / 2, 0, w - k, 4);
    c.fillStyle = 'rgba(62,230,255,0.12)';
    for (let y = 8; y < h - 4; y += 8) for (let x = 8; x < w - 4; x += 8) c.fillRect(x, y, 2, 2);
    c.lineWidth = 3; c.strokeStyle = sunk ? 'rgba(62,230,255,0.3)' : rgba(CYAN, 0.85); c.stroke(chamfer(3, 3, w - 6, h - 6, k - 2));
    return;
  }
  const col = off ? 0x3a3d5a : o.color;
  const side = 6, dy = down ? side - 2 : 0;
  // the key's side under its face, then the outline round both
  c.fillStyle = INK; c.fill(chamfer(-3, -3, w + 6, h + side + 6, k + 2));
  c.fillStyle = rgba(shadeColor(col, -0.55)); c.fill(chamfer(0, side, w, h, k));
  const face = chamfer(0, dy, w, h, k);
  c.fillStyle = rgba(col); c.fill(face);
  c.save(); c.clip(face);
  if (!off) {
    c.fillStyle = rgba(shadeColor(col, 0.35)); c.fillRect(0, dy, w, 6);
    c.fillStyle = rgba(shadeColor(col, 0.18)); c.fillRect(0, dy + 6, w, 4);
  }
  c.fillStyle = rgba(shadeColor(col, -0.28)); c.fillRect(0, dy + h - 6, w, 6);
  // a row of pixel studs at the ends of wide keys
  if (kind === 'button' && w >= 200 && !off) {
    c.fillStyle = rgba(shadeColor(col, -0.35));
    for (const x of [14, w - 20]) for (const y of [h / 2 - 7, h / 2 + 3]) c.fillRect(x, dy + y, 6, 4);
  }
  c.restore();
  const rim = over ? CYAN : on ? YELLOW : col === P.secondary ? shadeColor(CYAN, -0.25) : shadeColor(col, 0.5);
  c.lineWidth = over || on ? 4 : 3; c.strokeStyle = rgba(rim, off ? 0.4 : 1);
  c.stroke(chamfer(2, dy + 2, w - 4, h - 4, k - 1));
};

/** The how-to card and the pause and result screens' card: the board's dark panel with its cyan rim and rivets. */
const panelCard: NotesPainter = (c, w, h) => {
  const k = 20;
  c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill(chamfer(0, 8, w, h, k));
  c.fillStyle = INK; c.fill(chamfer(0, 0, w, h, k));
  c.fillStyle = 'rgba(20,22,58,0.96)'; c.fill(chamfer(8, 8, w - 16, h - 16, k - 4));
  c.fillStyle = 'rgba(62,230,255,0.06)';
  for (let y = 16; y < h - 10; y += 12) c.fillRect(10, y, w - 20, 2);
  c.lineWidth = 6; c.strokeStyle = rgba(CYAN); c.stroke(chamfer(3, 3, w - 6, h - 6, k - 1));
  c.lineWidth = 2; c.strokeStyle = 'rgba(62,230,255,0.35)'; c.stroke(chamfer(12, 12, w - 24, h - 24, k - 6));
  for (const [x, y] of [[18, 18], [w - 18, 18], [18, h - 18], [w - 18, h - 18]]) {
    c.fillStyle = '#05060f'; c.fillRect(x - 5, y - 4, 10, 10);
    c.fillStyle = '#7a80c8'; c.fillRect(x - 5, y - 5, 8, 8);
    c.fillStyle = '#c8ccff'; c.fillRect(x - 5, y - 5, 3, 3);
  }
  // indicator lamps along the top edge: a few lit
  const n = Math.max(3, Math.floor((w * 0.3) / 22));
  const x0 = w / 2 - ((n - 1) * 22) / 2;
  for (let i = 0; i < n; i++) {
    const lit = i % 3 !== 1;
    c.fillStyle = INK; c.fillRect(x0 + i * 22 - 7, -4, 14, 14);
    c.fillStyle = lit ? '#ffd23f' : '#2c2f5a'; c.fillRect(x0 + i * 22 - 5, -2, 10, 10);
    if (lit) { c.fillStyle = '#fff3b0'; c.fillRect(x0 + i * 22 - 5, -2, 4, 4); }
  }
};

/** The emblem: a 3 x 3 board on its panel, the middle cross lit. */
export function lightsEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  const s = 26 * u, gap = 2 * u, b = s * 3 + gap * 2, x0 = (size - b) / 2, y0 = (size - b) / 2 + 4 * u;
  const halo = c.createRadialGradient(size / 2, size / 2, 4 * u, size / 2, size / 2, 52 * u);
  halo.addColorStop(0, 'rgba(255,176,0,0.4)'); halo.addColorStop(1, 'rgba(255,176,0,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  c.fillStyle = INK; c.fill(chamfer(x0 - 7 * u, y0 - 7 * u, b + 14 * u, b + 14 * u, 8 * u));
  c.fillStyle = '#14163a'; c.fill(chamfer(x0 - 4 * u, y0 - 4 * u, b + 8 * u, b + 8 * u, 6 * u));
  c.lineWidth = 2.5 * u; c.strokeStyle = rgba(CYAN); c.stroke(chamfer(x0 - 5.5 * u, y0 - 5.5 * u, b + 11 * u, b + 11 * u, 7 * u));
  const lit = [1, 3, 4, 5, 7];
  for (let i = 0; i < 9; i++) bulb(c, x0 + (i % 3) * (s + gap), y0 + Math.floor(i / 3) * (s + gap), s, lit.includes(i));
}

/** Round the screen: a marquee of small bulbs on a dark rail, a lit bulb tile in each corner. */
const MARQUEE: BorderStyle = {
  thick: 16,
  inset: 8,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 0, len, thick);
    c.fillStyle = '#1c1f48'; c.fillRect(0, 2, len, thick - 4);
    c.fillStyle = 'rgba(62,230,255,0.55)'; c.fillRect(0, 2, len, 2);
    const step = 26;
    for (let x = step / 2, i = 0; x < len; x += step, i++) {
      const lit = i % 2 === 0;
      c.fillStyle = INK; c.fillRect(x - 5, thick / 2 - 5, 10, 10);
      c.fillStyle = lit ? '#ffd23f' : '#3a3d7a'; c.fillRect(x - 4, thick / 2 - 4, 8, 8);
      if (lit) { c.fillStyle = '#fff3b0'; c.fillRect(x - 4, thick / 2 - 4, 3, 3); }
    }
  },
  corner: {
    size: 44,
    inset: 4,
    draw(c, size) {
      c.fillStyle = INK; c.fillRect(2, 2, size - 4, size - 4);
      bulb(c, 4, 4, size - 8, true);
    },
  },
};

/**
 * The HUD chips: a pixel plate of the switchboard panel. Stepped corners, a hard ink outline and a
 * hard drop shadow, the navy face with a lighter band along the top, a 3 px cyan rim and a lit
 * amber lamp pixel in each end. Flat fills, no blur; Press Start 2P digits.
 */
const HUD_SKIN: HudSkin = {
  pad: 6,
  font: 'Ayvago Pixel TR", "Press Start 2P',
  weight: 'normal',
  text: '#ffffff',
  caption: '#ffd23f',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const k = 6;
    c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(chamfer(-1, 2, w + 4, h + 3, k + 2));
    c.fillStyle = INK; c.fill(chamfer(-2, -2, w + 4, h + 4, k + 2));
    c.fillStyle = rgba(NAVY, 0.96); c.fill(chamfer(0, 0, w, h, k));
    c.fillStyle = rgba(shadeColor(NAVY, 0.22)); c.fillRect(k, 3, w - 2 * k, 4);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(k, h - 7, w - 2 * k, 4);
    c.lineWidth = 3; c.strokeStyle = rgba(CYAN, 0.85); c.stroke(chamfer(1.5, 1.5, w - 3, h - 3, k - 1));
    if (w > h + 2) for (const x of [6, w - 10]) {
      c.fillStyle = rgba(AMBER); c.fillRect(x, h / 2 - 2, 4, 4);
      c.fillStyle = '#fff3b0'; c.fillRect(x, h / 2 - 2, 2, 2);
    }
    c.restore();
  },
};

export const LIGHTS_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: AMBER, secondary: INDIGO, board: NAVY, trim: YELLOW,
    label: '#ffffff', labelStroke: INK, muted: '#8a90c8', accent: '#ffd23f',
    heading: '#ffd23f', body: '#e8eaff', icon: 0xffffff, shade: 0x04050f,
  },
  logo: {
    fill: ['#fffbe0', '#ffd23f', '#ff9a00'],
    outline: INK,
    outlineWidth: 0.16,
    rim: '#3ee6ff',
    depth: '#3a2000',
    bevel: false,
    shadow: 'rgba(255,176,0,0.5)',
    size: 96,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: lightsEmblem, size: 200, overlap: 0.22 },
  },
  skin: pixelPainter,
  frame: { border: MARQUEE, notes: panelCard, vignette: 0.55, dim: 0.3 },
  overlays: { lose: '#ff5a4a', win: '#5dff7a' },
  hud: HUD_SKIN,
};
