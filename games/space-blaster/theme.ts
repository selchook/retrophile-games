// Space Blaster's menu theme (src/core/menu-theme.ts): a vertical shoot-'em-up cabinet, in the
// game's own retro look (Press Start 2P, with the house's full-height Turkish İ, Ö and Ü in front
// of it) and colours: the red fighter and its lasers, the hot orange of the explosions, the gold of
// the wave banner and the cyan of the shield on a deep nebula blue. The buttons are cockpit plates
// with two corners cut off at 45 degrees, a hard lit top edge, a dark keel and a row of status
// lights (PLAY the fighter's red, the rest navy); hover and the chosen switch segment wear a gold
// or cyan rim. A hull rail with hazard stripes runs round the screen with the bolt power-up in
// each corner, the how-to glows on a radar screen, and the pixel fighter firing its twin lasers in
// front of a ringed planet stands behind the logo. Hard edges, no blur: every piece is painted
// once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

export const RED = 0xd8341f, NAVY = 0x23307a, DEEP = 0x0a0b24, GOLD = 0xffd23f, CYAN = 0x3ee6ff, ORANGE = 0xff6a3d;
export const INK = '#05040f';

export const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

// ------------------------------------------------------------------ pixel art

/** The red fighter, top view: k outline, r hull, w highlight, b canopy, o / y engine flames. */
export const FIGHTER = [
  '.......k.......',
  '......kwk......',
  '......krk......',
  '.....krrrk.....',
  '.....krbrk.....',
  '....krrbrrk....',
  '.k..krrrrrk..k.',
  'kwk.krrrrrk.kwk',
  'krkkrrrrrrrkkrk',
  'krrrrrrwrrrrrrk',
  'krrrrrwwwrrrrrk',
  'krrkrrrrrrrkrrk',
  'kk..krrrrrk..kk',
  '....kkrrrkk....',
  '.....kykyk.....',
  '......o.o......',
  '......o.o......',
];
export const BOLT = ['...kkk', '..kyyk', '.kyyk.', 'kyyyyk', 'kkyyk.', '.kyk..', '.kk...'];
export const SHIELD = ['.kkkkk.', 'kcccccc', 'kcwcccc', 'kcccccc', '.kcccc.', '..kcc..', '...k...'];
const PAL: Record<string, string> = { k: INK, r: '#d8341f', w: '#ffd0c0', b: '#3ee6ff', o: '#ffb347', y: '#ffd23f', c: '#3ea8ff' };

export function sprite(c: CanvasRenderingContext2D, rows: string[], x: number, y: number, p: number, only?: string): void {
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = only ?? PAL[ch];
    c.fillRect(x + i * p, y + j * p, p, p);
  }));
}

/** A plate with its top-left and bottom-right corners cut off at 45 degrees (`k` px). */
export function cut(x: number, y: number, w: number, h: number, k: number): Path2D {
  const p = new Path2D();
  p.moveTo(x + k, y); p.lineTo(x + w, y); p.lineTo(x + w, y + h - k); p.lineTo(x + w - k, y + h); p.lineTo(x, y + h); p.lineTo(x, y + k); p.closePath();
  return p;
}

export function scanlines(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, gap: number, a: number): void {
  c.fillStyle = `rgba(0,0,0,${a})`;
  for (let yy = y + gap - 1; yy < y + h; yy += gap) c.fillRect(x, yy, w, 1);
}

// ------------------------------------------------------------------ the skin

/**
 * The cockpit plate: a flat face in the piece's colour inside cut corners and an ink outline, a
 * hard lit top edge, a dark keel and, on wide buttons, three status lights at the right end; a
 * press swaps the edges and sinks the face. Hover wears a gold rim, the chosen switch segment a
 * cyan one, a disabled plate is slate. The track is a dark slot with a dotted cyan guide line; the
 * board a dark panel.
 */
const cockpitPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const k = Math.max(8, Math.min(22, Math.round(h * 0.26)));
  if (kind === 'track' || kind === 'board') {
    c.fillStyle = INK; c.fill(cut(-3, -3, w + 6, h + 6, k + 2));
    const face = cut(0, 0, w, h, k);
    c.fillStyle = rgba(kind === 'track' ? 0x06071a : DEEP); c.fill(face);
    c.save(); c.clip(face);
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(0, 0, w, 5);
    c.fillStyle = rgba(CYAN, 0.6);
    for (let x = k; x < w - k; x += 12) c.fillRect(x, h - 5, 6, 2);
    scanlines(c, 0, 0, w, h, 4, 0.25);
    c.restore();
    return;
  }
  const col = off ? 0x3a3d5a : o.color;
  const dy = down ? 3 : 0;
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(cut(4, 7, w, h, k));
  c.fillStyle = INK; c.fill(cut(-3, -3 + dy, w + 6, h + 6, k + 2));
  const face = cut(0, dy, w, h, k);
  c.fillStyle = rgba(col); c.fill(face);
  c.save(); c.clip(face);
  const b = Math.max(4, Math.round(h * 0.07));
  const light = rgba(shadeColor(col, 0.45)), dark = rgba(shadeColor(col, -0.55));
  c.fillStyle = down ? dark : light; c.fillRect(0, dy, w, b);
  c.fillStyle = down ? light : dark; c.fillRect(0, dy + h - b - 3, w, b + 3);
  // a second, darker hull plate along the lower half
  c.fillStyle = rgba(shadeColor(col, -0.14)); c.fillRect(0, dy + h * 0.56, w, h * 0.44 - b - 3);
  if (!off && kind === 'button' && w >= 220 && h >= 70) {
    const lx = w - k - 26, ly = dy + h / 2 - 14;
    for (let i = 0; i < 3; i++) {
      c.fillStyle = INK; c.fillRect(lx - 1, ly + i * 10 - 1, 14, 8);
      c.fillStyle = [rgba(GOLD), rgba(CYAN), rgba(0x5dff7a)][i]; c.fillRect(lx, ly + i * 10, 12, 6);
    }
  }
  scanlines(c, 0, dy, w, h, 4, 0.1);
  c.restore();
  if (over || on) {
    c.lineWidth = 5; c.strokeStyle = rgba(over ? P.trim : CYAN); c.stroke(cut(-1.5, -1.5 + dy, w + 3, h + 3, k + 1));
  }
};

/** The how-to card and the pause and result screens' card: a radar screen in a cockpit bezel. */
export const radarCard: NotesPainter = (c, w, h) => {
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(cut(6, 10, w, h, 30));
  c.fillStyle = INK; c.fill(cut(0, 0, w, h, 30));
  c.fillStyle = rgba(0x1c2560); c.fill(cut(4, 4, w - 8, h - 8, 27));
  c.fillStyle = rgba(ORANGE); c.fillRect(34, 6, Math.min(140, w * 0.3), 3);
  const screen = cut(12, 12, w - 24, h - 24, 22);
  c.fillStyle = 'rgba(5,6,22,0.97)'; c.fill(screen);
  c.save(); c.clip(screen);
  c.fillStyle = rgba(CYAN, 0.06);
  for (let x = 12 + 36; x < w - 12; x += 36) c.fillRect(x, 12, 1, h - 24);
  for (let y = 12 + 36; y < h - 12; y += 36) c.fillRect(12, y, w - 24, 1);
  const glow = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h) * 0.6);
  glow.addColorStop(0, rgba(CYAN, 0.07)); glow.addColorStop(1, rgba(CYAN, 0));
  c.fillStyle = glow; c.fillRect(12, 12, w - 24, h - 24);
  scanlines(c, 12, 12, w - 24, h - 24, 3, 0.35);
  c.restore();
  c.lineWidth = 2; c.strokeStyle = rgba(CYAN, 0.7); c.stroke(cut(16, 16, w - 32, h - 32, 19));
  // the two power-ups in the top corners
  sprite(c, BOLT, 30, 24, 3);
  sprite(c, SHIELD, w - 30 - 21, 24, 3);
};

/** The emblem: the pixel fighter firing its twin lasers in front of a ringed planet. */
export function fighterEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  const halo = c.createRadialGradient(size / 2, size * 0.45, 6 * u, size / 2, size * 0.45, 100 * u);
  halo.addColorStop(0, 'rgba(255,106,61,0.42)'); halo.addColorStop(1, 'rgba(255,106,61,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  // the planet behind, flat pixel bands and a ring
  const cx = size * 0.66, cy = size * 0.34, r = 38 * u;
  c.fillStyle = INK; c.beginPath(); c.arc(cx, cy, r + 3 * u, 0, Math.PI * 2); c.fill();
  c.save(); c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.clip();
  const bands = ['#6a3fd8', '#8b5cf0', '#5a2fb8', '#9b6cff', '#4a24a0'];
  for (let i = 0; i < 8; i++) { c.fillStyle = bands[i % bands.length]; c.fillRect(cx - r, cy - r + i * (r / 4), r * 2, r / 4 + 1); }
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(cx, cy - r, r, r * 2);
  c.restore();
  c.strokeStyle = INK; c.lineWidth = 9 * u; c.beginPath(); c.ellipse(cx, cy + 2 * u, r * 1.6, r * 0.38, -0.25, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = '#ffd23f'; c.lineWidth = 4 * u; c.beginPath(); c.ellipse(cx, cy + 2 * u, r * 1.6, r * 0.38, -0.25, 0, Math.PI * 2); c.stroke();
  // the twin lasers
  const p = Math.round(7 * u), sw = 15 * p, sx = Math.round((size - sw) / 2), sy = Math.round(size - 17 * p - 6 * u);
  for (const lx of [sx + p * 1, sx + p * 13]) {
    c.fillStyle = INK; c.fillRect(lx - u * 2, 8 * u, p + 4 * u, sy + 6 * p - 8 * u);
    c.fillStyle = '#ff5a4a'; c.fillRect(lx, 10 * u, p, sy + 6 * p - 12 * u);
    c.fillStyle = '#ffe0d8'; c.fillRect(lx + p * 0.3, 10 * u, p * 0.4, sy + 6 * p - 12 * u);
  }
  sprite(c, FIGHTER, sx, sy, p);
}

/** Round the screen: a hull rail with hazard stripes now and then. */
export const HULL: BorderStyle = {
  thick: 20,
  inset: 6,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 0, len, thick);
    c.fillStyle = rgba(0x1c2560); c.fillRect(0, 2, len, thick - 4);
    c.fillStyle = rgba(ORANGE, 0.85); c.fillRect(0, 2, len, 2);
    c.fillStyle = rgba(CYAN, 0.75); c.fillRect(0, thick - 4, len, 2);
    for (let x = 70; x < len - 80; x += 150) {
      c.save();
      c.beginPath(); c.rect(x, 5, 44, thick - 10); c.clip();
      c.fillStyle = rgba(GOLD); c.fillRect(x, 5, 44, thick - 10);
      c.fillStyle = INK;
      for (let s = -thick; s < 44; s += 10) { c.beginPath(); c.moveTo(x + s, 5); c.lineTo(x + s + 5, 5); c.lineTo(x + s + 5 + thick, thick); c.lineTo(x + s + thick, thick); c.closePath(); c.fill(); }
      c.restore();
      c.fillStyle = rgba(0xff5a4a); c.fillRect(x + 54, 7, 6, thick - 14); c.fillRect(x + 64, 7, 6, thick - 14);
    }
  },
  corner: {
    size: 50,
    inset: 2,
    draw(c, size) {
      const o = new Path2D(), k = 14;
      o.moveTo(k, 0); o.lineTo(size - k, 0); o.lineTo(size, k); o.lineTo(size, size - k); o.lineTo(size - k, size); o.lineTo(k, size); o.lineTo(0, size - k); o.lineTo(0, k); o.closePath();
      c.fillStyle = INK; c.fill(o);
      c.save(); c.translate(4, 4); c.scale((size - 8) / size, (size - 8) / size);
      c.fillStyle = rgba(RED); c.fill(o);
      c.restore();
      c.save(); c.translate(9, 9); c.scale((size - 18) / size, (size - 18) / size);
      c.fillStyle = rgba(shadeColor(RED, -0.35)); c.fill(o);
      c.restore();
      sprite(c, BOLT, (size - 24) / 2, (size - 28) / 2, 4);
    },
  },
};

export const BLASTER_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: RED, secondary: NAVY, board: DEEP, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#8a93c8', accent: '#ffd23f',
    heading: '#ffb347', body: '#eef0ff', icon: 0xffffff, shade: 0x04030f,
  },
  logo: {
    fill: ['#fffbe8', '#ffd23f', '#ff8a3d', '#e8401f'],
    outline: INK,
    outlineWidth: 0.16,
    rim: '#3ee6ff',
    depth: '#4a0f06',
    bevel: false,
    shadow: 'rgba(255,106,61,0.5)',
    size: 96,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: fighterEmblem, size: 210, overlap: 0.18 },
  },
  skin: cockpitPainter,
  frame: { border: HULL, notes: radarCard, vignette: 0.5, dim: 0.3 },
  overlays: { lose: '#ff5a4a', win: '#5dff7a' },
  // the HUD chips as little cockpit read-outs: cut corners, a navy bezel, a cyan line
  hud: {
    pad: 8,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      const k = Math.min(12, h * 0.3);
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill(cut(2, 4, w, h, k));
      c.fillStyle = INK; c.fill(cut(-2, -2, w + 4, h + 4, k + 1));
      c.fillStyle = rgba(0x1c2560); c.fill(cut(0, 0, w, h, k));
      c.fillStyle = 'rgba(5,6,22,0.92)'; c.fill(cut(3, 3, w - 6, h - 6, k - 1));
      c.fillStyle = rgba(CYAN, 0.8); c.fillRect(k, h - 5, w - 2 * k, 2);
    },
    text: '#ffffff', caption: '#ffb347',
  },
};
