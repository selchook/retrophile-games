// Merge 2048's menu theme (src/core/menu-theme.ts): the game's own number tiles on a plum board,
// in Baloo 2, round and heavy like the tiles' numbers. The buttons are tiles (a coloured face on a
// darker lip, a gloss band along the top; PLAY wears the 2048 tile's violet), the switches sit in
// a slot of the board, a row of little tiles in the run of values (2 blue to 2048 violet) borders
// the screen with a 2048 tile in each corner, the how-to is written on a plum board card with the
// tile colours along its top, and a 2 x 2 cluster of tiles (2, 16, 128, 2048) stands behind the
// logo. Every piece is painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { isLandscape, shadeColor, type HudSkin, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';
import { BALOO_2 } from '@core/fonts/baloo-2';
import { PALETTE } from './board';

export const VIOLET = 0x8b5cff, RED = 0xec3013;
const BLUE = 0x5b6ee1, PLUM = 0x2b2540, GOLD = 0xffd23f;
const INK = '#17132a';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** The 2048 screen's card (PlayScene.showWin), by orientation. */
export function winCard(land: boolean): { w: number; h: number } {
  return land ? { w: 640, h: 520 } : { w: 620, h: 560 };
}

/**
 * A number tile as in the game, `s` wide at (x, y): a face in the value's colour on a darker lip,
 * a gloss band along its top and the number in white (dark on the light middle values).
 */
export function tile(c: CanvasRenderingContext2D, x: number, y: number, s: number, v: number): void {
  const col = PALETTE[v] ?? 0xf3f2f2, r = s * 0.12;
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = s * 0.08; c.shadowOffsetY = s * 0.05;
  c.fillStyle = rgba(shadeColor(col, -0.35)); c.fill(rounded(x, y + s * 0.05, s, s * 0.95, r));
  c.restore();
  c.fillStyle = rgba(col); c.fill(rounded(x, y, s, s * 0.93, r));
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.fill(rounded(x + s * 0.07, y + s * 0.05, s * 0.86, s * 0.09, s * 0.045));
  const dark = v >= 16 && v <= 128;
  const t = String(v);
  c.font = `800 ${Math.round(s * [0, 0.56, 0.5, 0.42, 0.32][t.length])}px "${BALOO_2}", sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineWidth = s * 0.05; c.lineJoin = 'round';
  c.strokeStyle = dark ? '#ffffff' : '#000000'; c.strokeText(t, x + s / 2, y + s * 0.5);
  c.fillStyle = dark ? '#201e1d' : '#ffffff'; c.fillText(t, x + s / 2, y + s * 0.5);
}

/**
 * The tile skin: buttons are tiles (a coloured face on a lip a shade darker, the gloss band, a soft
 * shadow); hover rims them gold, a press pushes the face down onto its lip, the chosen switch
 * segment has a gold rim, a disabled one is slate. The track is a sunk slot of the board, the board
 * the plum slab with its violet rim and a faint grid of cells; a round knob is a round tile.
 */
const tilePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(h * 0.28, 20);
  const shape = (x: number, y: number, ww: number, hh: number, rr: number): Path2D => {
    if (!round) return rounded(x, y, ww, hh, rr);
    const p = new Path2D(); p.ellipse(x + ww / 2, y + hh / 2, ww / 2, hh / 2, 0, 0, Math.PI * 2); return p;
  };
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = sunk ? 6 : 16; c.shadowOffsetY = sunk ? 0 : 6;
    c.fillStyle = rgba(sunk ? 0x1c1730 : PLUM); c.fill(rounded(0, 0, w, h, sunk ? h / 2 : 22));
    c.restore();
    c.save(); c.clip(rounded(0, 0, w, h, sunk ? h / 2 : 22));
    if (sunk) {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    } else {
      c.fillStyle = 'rgba(58,51,84,0.7)';
      const s = 46, gap = 8;
      for (let y = gap; y + s <= h; y += s + gap) for (let x = gap; x + s <= w; x += s + gap) c.fill(rounded(x, y, s, s, 8));
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(255,255,255,0.08)'); g.addColorStop(0.4, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    }
    c.restore();
    c.lineWidth = 2.5; c.strokeStyle = sunk ? 'rgba(170,140,255,0.35)' : rgba(0xaa8cff, 0.75);
    c.stroke(rounded(1.25, 1.25, w - 2.5, h - 2.5, sunk ? h / 2 : 21));
    return;
  }
  const col = off ? 0x4a4562 : o.color;
  const lip = Math.max(5, Math.round(h * 0.08)), dy = down ? lip - 2 : 0;
  // shadow and lip
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.9) : 'rgba(0,0,0,0.5)'; c.shadowBlur = over ? 18 : 10; c.shadowOffsetY = over ? 0 : 4;
  c.fillStyle = rgba(shadeColor(col, -0.38)); c.fill(shape(0, lip, w, h - lip, rad));
  c.restore();
  const face = shape(0, dy, w, h - lip, rad);
  const g = c.createLinearGradient(0, dy, 0, dy + h - lip);
  g.addColorStop(0, rgba(shadeColor(col, 0.12))); g.addColorStop(1, rgba(shadeColor(col, -0.08)));
  c.fillStyle = g; c.fill(face);
  if (!off) {
    c.fillStyle = 'rgba(255,255,255,0.35)';
    if (round) c.fill(shape(w * 0.2, dy + h * 0.08, w * 0.6, h * 0.16, h * 0.08));
    else c.fill(rounded(rad * 0.6, dy + 5, w - rad * 1.2, Math.max(6, h * 0.12), h * 0.06));
  }
  if (on || over) {
    c.lineWidth = 4; c.strokeStyle = rgba(P.trim); c.stroke(shape(2, dy + 2, w - 4, h - lip - 4, rad - 2));
  } else {
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.22)'; c.stroke(shape(1, dy + 1, w - 2, h - lip - 2, rad - 1));
  }
};

/** The plum board card behind the how-to and on the pause and result screens. */
const boardCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 26);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 22; c.shadowOffsetY = 8;
  c.fillStyle = 'rgba(36,29,61,0.95)'; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  c.fillStyle = 'rgba(58,51,84,0.35)';
  for (let y = 34; y + 40 < h; y += 52) for (let x = 14; x + 40 < w; x += 52) c.fill(rounded(x, y, 40, 40, 8));
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255,255,255,0.08)'); g.addColorStop(0.5, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.restore();
  c.lineWidth = 3; c.strokeStyle = 'rgba(170,140,255,0.7)'; c.stroke(rounded(1.5, 1.5, w - 3, h - 3, 25));
  // the run of tile colours along the top
  const vals = [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048];
  const span = Math.min(w * 0.6, 440), sw = span / vals.length, x0 = (w - span) / 2;
  vals.forEach((v, i) => { c.fillStyle = rgba(PALETTE[v]); c.fill(rounded(x0 + i * sw + 1, 8, sw - 2, 8, 4)); });
};

/** The emblem: a 2 x 2 cluster of tiles, 2, 16 and 128 round the 2048 tile, a little askew. */
export function mergeEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100, s = 40 * u, g = 5 * u;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 0, 6 * u, 0, 0, 50 * u);
  halo.addColorStop(0, 'rgba(139,92,255,0.45)'); halo.addColorStop(1, 'rgba(139,92,255,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  c.rotate(-0.1);
  tile(c, -s - g / 2, -s - g / 2, s, 2);
  tile(c, g / 2, -s - g / 2, s, 16);
  tile(c, -s - g / 2, g / 2, s, 128);
  tile(c, g / 2 - 2 * u, g / 2 - 2 * u, s + 4 * u, 2048);
  c.restore();
}

/** Round the screen: little tiles in the run of values, a 2048 tile in each corner. */
const TILE_BORDER: BorderStyle = {
  thick: 20,
  inset: 8,
  edge(c, len, thick) {
    const vals = [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024];
    const s = 12, step = 30;
    let i = 0;
    for (let x = 4; x + s <= len; x += step, i++) {
      const col = PALETTE[vals[i % vals.length]];
      c.fillStyle = rgba(shadeColor(col, -0.4), 0.9); c.fill(rounded(x, (thick - s) / 2 + 2, s, s, 3));
      c.fillStyle = rgba(col, 0.9); c.fill(rounded(x, (thick - s) / 2, s, s - 1, 3));
    }
  },
  corner: {
    size: 46,
    inset: 6,
    // a violet 2048 tile with a sparkle (no number: the corners are mirrored)
    draw(c, size) {
      const s = size - 8, col = PALETTE[2048];
      c.fillStyle = rgba(shadeColor(col, -0.38)); c.fill(rounded(4, 6, s, s - 2, 8));
      c.fillStyle = rgba(col); c.fill(rounded(4, 4, s, s - 4, 8));
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.fill(rounded(8, 7, s - 8, 4, 2));
      const m = size / 2, r = s * 0.34, k = s * 0.08;
      c.fillStyle = '#ffffff';
      c.beginPath(); c.moveTo(m, m - r); c.lineTo(m + k, m - k); c.lineTo(m + r, m); c.lineTo(m + k, m + k);
      c.lineTo(m, m + r); c.lineTo(m - k, m + k); c.lineTo(m - r, m); c.lineTo(m - k, m - k); c.closePath(); c.fill();
    },
  },
};

/**
 * The HUD chips: a plum tile of the board (a darker lip under the face, a gloss band, the lavender
 * rim) with a little value tile in each end, the 2's blue on the left and the 2048 violet on the
 * right. Baloo 2 digits in white.
 */
const HUD_SKIN: HudSkin = {
  pad: 10,
  font: BALOO_2,
  weight: '800',
  text: '#ffffff',
  caption: '#ffd23f',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(14, h * 0.28), lip = 4, fh = h - lip;
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = rgba(0x17132a); c.fill(rounded(0, lip, w, fh, rad));
    c.restore();
    const face = rounded(0, 0, w, fh, rad);
    const g = c.createLinearGradient(0, 0, 0, fh);
    g.addColorStop(0, rgba(shadeColor(PLUM, 0.14), 0.97)); g.addColorStop(1, rgba(shadeColor(PLUM, -0.12), 0.97));
    c.fillStyle = g; c.fill(face);
    c.fillStyle = 'rgba(255,255,255,0.08)'; c.fill(rounded(rad * 0.6, 4, w - rad * 1.2, Math.max(5, fh * 0.14), 3));
    c.lineWidth = 2; c.strokeStyle = rgba(0xaa8cff, 0.75); c.stroke(rounded(1, 1, w - 2, fh - 2, rad - 1));
    if (w > h + 2) {
      const s = 6, y = fh / 2 - s / 2;
      c.fillStyle = rgba(PALETTE[2] ?? BLUE); c.fill(rounded(7, y, s, s, 1.5));
      c.fillStyle = rgba(PALETTE[2048] ?? VIOLET); c.fill(rounded(w - 7 - s, y, s, s, 1.5));
    }
    c.restore();
  },
};

export const MERGE_THEME: MenuTheme = {
  font: BALOO_2,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: VIOLET, secondary: BLUE, board: PLUM, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#a69cc8', accent: '#ffd23f',
    heading: '#ffa53a', body: '#ece6ff', icon: 0xffffff, shade: 0x0a0716,
  },
  logo: {
    fill: ['#ffffff', '#f3ecff', '#c9a8ff'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#8b5cff',
    depth: '#3a1f7a',
    shadow: 'rgba(139,92,255,0.45)',
    size: 136,
    upper: true,
    lineHeight: 0.9,
    emblem: { draw: mergeEmblem, size: 220, overlap: 0.3 },
  },
  skin: tilePainter,
  frame: { border: TILE_BORDER, notes: boardCard, vignette: 0.55, dim: 0.3 },
  overlays: { lose: '#ff8a7a', win: '#ffd23f' },
  hud: HUD_SKIN,
  pieces: [
    { kind: 'button', w: 400, h: 96, variant: 'primary' },
    { kind: 'button', w: 400, h: 96, color: RED },
  ],
  get cards() { return [winCard(isLandscape())]; },
};
