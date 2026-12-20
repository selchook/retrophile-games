// Shooting Gallery's menu theme (src/core/menu-theme.ts): Sancreek, a fairground shooting stall at
// night. Its colours are the stall's own: the red velvet curtains, the honey wood of the counter,
// the cream and red of the bullseye targets, the yellow ducks and the gold of the shells. The
// buttons are marquee signs: a painted board ringed with warm light bulbs (PLAY the curtain's red,
// the rest the counter's wood); hover and the chosen switch segment wear a gold or cream rim. A
// striped red-and-cream awning with a scalloped edge runs round the screen with a bullseye in each
// corner, the how-to is pinned to the stall as a cream prize poster on a wooden board, and a duck on
// its stick in front of a bullseye, under the red crosshair, stands behind the logo. Every piece is
// painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';
import { SANCREEK } from '@core/fonts/sancreek';

const VELVET = 0xb8282e, WOOD = 0x9a5f2c, WOOD_DK = 0x5a3418, CREAM = 0xfff1d2, GOLD = 0xffcf3f, BULB = 0xffe38a;
const DUCK = 0xffd23f, NIGHT = 0x2a1810;
const INK = '#2a1408';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A light bulb: a warm halo, a glass bulb and a white glint. */
function bulb(c: CanvasRenderingContext2D, x: number, y: number, r: number, lit = true): void {
  if (lit) {
    const g = c.createRadialGradient(x, y, 0, x, y, r * 2.6);
    g.addColorStop(0, rgba(BULB, 0.7)); g.addColorStop(1, rgba(BULB, 0));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 2.6, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = INK; c.beginPath(); c.arc(x, y, r + 1.2, 0, Math.PI * 2); c.fill();
  c.fillStyle = lit ? rgba(BULB) : '#8a7a5a'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, Math.PI * 2); c.fill();
}

/** Wood grain over the current clip: fine darker streaks. */
function grain(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, a = 0.18): void {
  let s = seed >>> 0 || 1;
  const rnd = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
  c.strokeStyle = `rgba(40,18,4,${a})`; c.lineWidth = 1.2;
  for (let yy = y + 3; yy < y + h; yy += 5 + rnd() * 6) {
    c.beginPath(); c.moveTo(x, yy);
    for (let xx = x; xx <= x + w; xx += 40) c.lineTo(xx, yy + Math.sin(xx * 0.02 + rnd() * 3) * 1.5);
    c.stroke();
  }
}

/** A bullseye: red and cream rings, centred at (x, y), radius r. */
function bullseye(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const rings = [rgba(VELVET), rgba(CREAM), rgba(VELVET), rgba(CREAM), rgba(VELVET)];
  c.fillStyle = INK; c.beginPath(); c.arc(x, y, r + Math.max(1.5, r * 0.08), 0, Math.PI * 2); c.fill();
  rings.forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r * (1 - i * 0.2), 0, Math.PI * 2); c.fill(); });
}

// ------------------------------------------------------------------ the skin

/**
 * The marquee sign: a painted board in the piece's colour with a dark outline, a light top edge, a
 * thin gold inner line and, on wide buttons, warm bulbs along the top and bottom; round knobs and
 * plates get a ring of four. A press sinks it and dims the bulbs. Hover wears a gold rim, the
 * chosen switch segment a cream one, a disabled sign is grey with its bulbs off. The track is a
 * dark groove in the counter; the board a dark wood panel.
 */
const marqueePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const r = kind === 'round' ? Math.min(w, h) / 2 : Math.min(18, h * 0.28);
  if (kind === 'track' || kind === 'board') {
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.fill(rounded(0, 4, w, h, r));
    const face = rounded(0, 0, w, h, r);
    c.fillStyle = rgba(kind === 'track' ? 0x2c170a : NIGHT); c.fill(face);
    c.save(); c.clip(face); grain(c, 0, 0, w, h, o.seed + 3, 0.35); c.restore();
    c.lineWidth = 2; c.strokeStyle = rgba(GOLD, 0.35); c.stroke(rounded(1, 1, w - 2, h - 2, r));
    return;
  }
  const col = off ? 0x6a625a : o.color;
  const dy = down ? 3 : 0;
  c.fillStyle = 'rgba(20,8,2,0.5)'; c.fill(rounded(2, 7, w, h, r));
  c.fillStyle = INK; c.fill(rounded(-2.5, -2.5 + dy, w + 5, h + 5, r + 2));
  const face = rounded(0, dy, w, h, r);
  const g = c.createLinearGradient(0, dy, 0, dy + h);
  g.addColorStop(0, rgba(shadeColor(col, 0.22))); g.addColorStop(0.55, rgba(col)); g.addColorStop(1, rgba(shadeColor(col, -0.35)));
  c.fillStyle = g; c.fill(face);
  c.save(); c.clip(face);
  if (col === WOOD || o.color === WOOD) grain(c, 0, dy, w, h, o.seed + 11, 0.22);
  c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(0, dy, w, Math.max(2, h * 0.05));
  c.restore();
  const inset = Math.max(6, Math.min(12, h * 0.14));
  c.lineWidth = 2; c.strokeStyle = off ? 'rgba(255,255,255,0.2)' : rgba(GOLD, 0.8);
  c.stroke(rounded(inset, dy + inset, w - inset * 2, h - inset * 2, Math.max(2, r - inset / 2)));
  const lit = !off && !down;
  const br = Math.max(2.5, Math.min(4.5, h * 0.05));
  if (kind === 'button' && w >= 200 && h >= 60) {
    const n = Math.max(6, Math.round(w / 34));
    for (let i = 0; i < n; i++) {
      const x = r + (i * (w - 2 * r)) / (n - 1);
      bulb(c, x, dy + inset / 2, br, lit);
      bulb(c, x, dy + h - inset / 2, br, lit);
    }
  } else if (kind === 'round' || kind === 'plate' || kind === 'button') {
    for (const [x, y] of [[inset / 2 + 2, inset / 2 + 2], [w - inset / 2 - 2, inset / 2 + 2], [inset / 2 + 2, h - inset / 2 - 2], [w - inset / 2 - 2, h - inset / 2 - 2]]) {
      if (kind === 'round') continue;
      bulb(c, x, dy + y, br * 0.8, lit);
    }
  }
  if (over || on) {
    c.lineWidth = 4; c.strokeStyle = rgba(over ? P.trim : CREAM); c.stroke(rounded(-1, -1 + dy, w + 2, h + 2, r + 1));
  }
};

/** The how-to card and the pause and result screens' card: a cream prize poster on a wooden board. */
const prizePoster: NotesPainter = (c, w, h) => {
  const r = 16;
  c.fillStyle = 'rgba(20,8,2,0.5)'; c.fill(rounded(4, 10, w, h, r));
  c.fillStyle = INK; c.fill(rounded(-3, -3, w + 6, h + 6, r + 3));
  const board = rounded(0, 0, w, h, r);
  c.fillStyle = rgba(WOOD); c.fill(board);
  c.save(); c.clip(board); grain(c, 0, 0, w, h, 17, 0.3);
  c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(0, 0, w, 3);
  c.restore();
  // the cream poster with a red band top and bottom
  const m = 14;
  const paper = rounded(m, m, w - 2 * m, h - 2 * m, 6);
  c.fillStyle = 'rgba(40,18,4,0.35)'; c.fill(rounded(m + 2, m + 4, w - 2 * m, h - 2 * m, 6));
  c.fillStyle = rgba(CREAM); c.fill(paper);
  c.save(); c.clip(paper);
  const pg = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h) * 0.7);
  pg.addColorStop(0, 'rgba(255,255,255,0)'); pg.addColorStop(1, 'rgba(150,90,30,0.18)');
  c.fillStyle = pg; c.fillRect(0, 0, w, h);
  c.fillStyle = rgba(VELVET); c.fillRect(m, m, w - 2 * m, 7); c.fillRect(m, h - m - 7, w - 2 * m, 7);
  c.fillStyle = rgba(GOLD); c.fillRect(m, m + 7, w - 2 * m, 2); c.fillRect(m, h - m - 9, w - 2 * m, 2);
  c.restore();
  // brass tacks in the corners
  for (const [x, y] of [[m + 12, m + 20], [w - m - 12, m + 20], [m + 12, h - m - 20], [w - m - 12, h - m - 20]]) {
    c.fillStyle = INK; c.beginPath(); c.arc(x, y, 5.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = rgba(GOLD); c.beginPath(); c.arc(x, y, 4.2, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.arc(x - 1.3, y - 1.3, 1.4, 0, Math.PI * 2); c.fill();
  }
};

/** A cartoon duck target, side on, facing right, centred at (x, y), `s` px per unit (about 60 wide). */
function duck(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.strokeStyle = INK; c.lineWidth = 3; c.lineJoin = 'round';
  // the stick
  c.fillStyle = '#c98b4a'; c.beginPath(); c.rect(-4, 14, 8, 40); c.fill(); c.stroke();
  // body and tail
  c.fillStyle = rgba(DUCK);
  c.beginPath(); c.moveTo(-30, -2); c.lineTo(-38, -14); c.lineTo(-22, -8); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.ellipse(-4, 4, 28, 16, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  // wing
  c.fillStyle = '#f0b52a'; c.beginPath(); c.ellipse(-8, 4, 13, 8, -0.2, 0, Math.PI * 2); c.fill(); c.stroke();
  // head and beak
  c.fillStyle = rgba(DUCK); c.beginPath(); c.arc(18, -16, 13, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#ff8a2a'; c.beginPath(); c.moveTo(28, -18); c.lineTo(42, -14); c.lineTo(28, -9); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = INK; c.beginPath(); c.arc(21, -19, 2.6, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(21.8, -19.8, 0.9, 0, Math.PI * 2); c.fill();
  c.restore();
}

/** The emblem: a duck on its stick in front of a bullseye, the red crosshair on the target's bullet hole. */
export function galleryEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  const halo = c.createRadialGradient(size / 2, size * 0.45, 8 * u, size / 2, size * 0.45, 100 * u);
  halo.addColorStop(0, rgba(BULB, 0.45)); halo.addColorStop(1, rgba(BULB, 0));
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  bullseye(c, 118 * u, 78 * u, 56 * u);
  // a bullet hole in the target
  c.fillStyle = INK; c.beginPath(); c.arc(140 * u, 60 * u, 5 * u, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(42,20,8,0.6)'; c.lineWidth = 1.5 * u;
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; c.beginPath(); c.moveTo(140 * u + Math.cos(a) * 6 * u, 60 * u + Math.sin(a) * 6 * u); c.lineTo(140 * u + Math.cos(a) * 10 * u, 60 * u + Math.sin(a) * 10 * u); c.stroke(); }
  duck(c, 70 * u, 124 * u, 1.5 * u);
  // the red crosshair on the duck
  const cx = 132 * u, cy = 70 * u, cr = 22 * u;
  c.lineCap = 'round';
  for (const [col, lw] of [[INK, 9 * u], ['#ec3013', 5 * u]] as const) {
    c.strokeStyle = col; c.lineWidth = lw;
    c.beginPath(); c.arc(cx, cy, cr, 0, Math.PI * 2); c.stroke();
    c.beginPath();
    c.moveTo(cx - cr - 12 * u, cy); c.lineTo(cx - cr * 0.45, cy); c.moveTo(cx + cr * 0.45, cy); c.lineTo(cx + cr + 12 * u, cy);
    c.moveTo(cx, cy - cr - 12 * u); c.lineTo(cx, cy - cr * 0.45); c.moveTo(cx, cy + cr * 0.45); c.lineTo(cx, cy + cr + 12 * u);
    c.stroke();
  }
}

/** Round the screen: a striped red-and-cream awning with a scalloped inner edge. */
const AWNING: BorderStyle = {
  thick: 22,
  inset: 4,
  edge(c, len, thick) {
    const band = thick - 7, stripe = 26;
    c.fillStyle = INK; c.fillRect(0, 0, len, band + 2);
    for (let x = 0, i = 0; x < len; x += stripe, i++) {
      c.fillStyle = i % 2 ? rgba(CREAM) : rgba(VELVET);
      c.fillRect(x, 1, stripe, band);
      // the scallop under each stripe
      c.fillStyle = INK; c.beginPath(); c.arc(x + stripe / 2, band, stripe / 2, 0, Math.PI); c.fill();
      c.fillStyle = i % 2 ? rgba(CREAM) : rgba(VELVET); c.beginPath(); c.arc(x + stripe / 2, band, stripe / 2 - 1.5, 0, Math.PI); c.fill();
    }
    c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(0, band - 3, len, 3);
    c.fillStyle = rgba(GOLD); c.fillRect(0, 1, len, 2);
  },
  corner: {
    size: 58,
    inset: 0,
    draw(c, size) {
      c.fillStyle = rgba(WOOD_DK); c.beginPath(); c.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2); c.fill();
      bullseye(c, size / 2, size / 2, size / 2 - 6);
      c.fillStyle = INK; c.beginPath(); c.arc(size / 2 + 6, size / 2 - 5, 3, 0, Math.PI * 2); c.fill();
    },
  },
};

export const GALLERY_THEME: MenuTheme = {
  font: SANCREEK,
  fontScale: 0.92,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: VELVET, secondary: WOOD, board: NIGHT, trim: GOLD,
    label: '#fff6e0', labelStroke: INK, muted: '#e6cfa8', accent: '#ffd23f',
    heading: '#a51f26', body: '#3a2210', icon: 0xffffff, shade: 0x1a0c05,
  },
  logo: {
    fill: ['#fff8dc', '#ffe08a', '#ffbf3a', '#e8851e'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#b8282e',
    depth: '#6a2410',
    shadow: 'rgba(20,8,2,0.6)',
    size: 116,
    upper: false,
    lineHeight: 0.95,
    emblem: { draw: galleryEmblem, size: 250, overlap: 0.2 },
  },
  skin: marqueePainter,
  frame: { border: AWNING, notes: prizePoster, vignette: 0.45, dim: 0.12 },
  overlays: { lose: '#a51f26', win: '#2e7d32', titles: ['timeUp'] },
  // the HUD chips as small wooden plaques with a gold line
  hud: {
    pad: 10,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      const r = Math.min(12, h * 0.3);
      c.fillStyle = 'rgba(20,8,2,0.45)'; c.fill(rounded(1, 4, w, h, r));
      c.fillStyle = INK; c.fill(rounded(-2, -2, w + 4, h + 4, r + 2));
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#6b3e1c'); g.addColorStop(1, '#3e2210');
      c.fillStyle = g; c.fill(rounded(0, 0, w, h, r));
      c.fillStyle = rgba(GOLD, 0.75); c.fillRect(r, h - 4, w - 2 * r, 2);
      c.fillStyle = 'rgba(255,255,255,0.15)'; c.fillRect(r, 2, w - 2 * r, 2);
    },
    text: '#fff6e0', caption: '#ffd23f',
  },
};
