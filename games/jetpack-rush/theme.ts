// Jetpack Rush's menu theme (src/core/menu-theme.ts): the lab corridor in Russo One. PLAY is a
// hazard-yellow blast-door plate with black-and-yellow warning stripes at both ends; the other
// buttons are the corridor's riveted steel wall panels (the navy of the lab wall, a lit top edge);
// hover and the chosen switch segment glow in the shield's cyan. A band of hazard tape runs round
// the screen with a zapper orb in each corner, the how-to glows on the green lab monitor of the
// wall (a steel bezel, a dark screen with scanlines) and the emblem is the jetpack itself, flames
// roaring, under a zapper beam strung between two orbs, coins flying past. Every piece is painted
// once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type HudSkin, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';
import { RUSSO_ONE } from '@core/fonts/russo-one';

const HAZARD = 0xffc81f, PANEL = 0x2f3866, NIGHT = 0x161a2e, SHIELD = 0x3ee6ff, ZAP = 0xffe14d, RED = 0xec3013;
const INK = '#0b0d18';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** Black-and-yellow warning stripes over (x, y, w, h), leaning `lean` px, `band` px a stripe. */
function stripes(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, band: number, lean = h): void {
  c.save();
  c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.fillStyle = rgba(HAZARD); c.fillRect(x, y, w, h);
  c.fillStyle = '#16130a';
  for (let sx = x - lean - band * 2; sx < x + w + band; sx += band * 2) {
    c.beginPath(); c.moveTo(sx, y + h); c.lineTo(sx + lean, y); c.lineTo(sx + lean + band, y); c.lineTo(sx + band, y + h); c.closePath(); c.fill();
  }
  c.restore();
}

function rivet(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.arc(x + 0.8, y + 1.2, r, 0, Math.PI * 2); c.fill();
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#c8d0f0'); g.addColorStop(1, '#3a4478');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
}

/** A zapper orb like the game's: a grey ring, a dark socket and a glowing yellow core. */
function orb(c: CanvasRenderingContext2D, x: number, y: number, r: number, glow = true): void {
  c.save();
  if (glow) {
    const h = c.createRadialGradient(x, y, r * 0.3, x, y, r * 2);
    h.addColorStop(0, rgba(ZAP, 0.5)); h.addColorStop(1, rgba(ZAP, 0));
    c.fillStyle = h; c.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
  }
  c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.arc(x + r * 0.08, y + r * 0.15, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#6b7398'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#9aa3c8'; c.beginPath(); c.arc(x - r * 0.08, y - r * 0.12, r * 0.77, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#30364f'; c.beginPath(); c.arc(x, y, r * 0.55, 0, Math.PI * 2); c.fill();
  c.fillStyle = rgba(ZAP); c.beginPath(); c.arc(x, y, r * 0.36, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x - r * 0.1, y - r * 0.1, r * 0.14, 0, Math.PI * 2); c.fill();
  c.lineWidth = Math.max(1, r * 0.08); c.strokeStyle = INK; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
  c.restore();
}

/** A jagged lightning bolt from (x1, y1) to (x2, y2): a soft glow, a yellow bolt, a white core. */
function bolt(c: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, w: number, seed: number): void {
  const len = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
  const n = Math.max(4, Math.round(len / (w * 4)));
  let s = seed;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= n; i++) {
    s = (s * 16807) % 2147483647;
    const o = i === 0 || i === n ? 0 : ((s / 2147483647) - 0.5) * w * 2.2;
    pts.push([x1 + (x2 - x1) * (i / n) + nx * o, y1 + (y2 - y1) * (i / n) + ny * o]);
  }
  c.save();
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = rgba(ZAP, 0.18); c.lineWidth = w * 3; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  for (const [lw, col] of [[w, rgba(ZAP, 0.85)], [w * 0.36, '#ffffff']] as const) {
    c.strokeStyle = col; c.lineWidth = lw;
    c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
  }
  c.restore();
}

// ------------------------------------------------------------------ the skin

/**
 * The lab's pieces. A hazard-yellow face (PLAY) is a blast-door plate with warning stripes at both
 * ends and a steel name plate between them; any other face is a riveted steel wall panel in its
 * colour with an inset frame like the corridor's. Hover glows in the shield's cyan, a press sinks
 * the plate, the chosen switch segment wears a cyan rim, a disabled piece is dull grey. The track
 * is a dark slot with a thin hazard line; the board the corridor's wall panel.
 */
const labPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(14, h * 0.22);
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i));
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const outer = shape(0);
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = sunk ? 4 : 16; c.shadowOffsetY = sunk ? 1 : 6;
    c.fillStyle = rgba(sunk ? 0x0b0d18 : NIGHT); c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(sunk ? 0x070810 : 0x232a4d)); g.addColorStop(1, rgba(sunk ? 0x161a2e : 0x1d2340));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (sunk) {
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(0, 0, w, 6);
      c.fillStyle = rgba(HAZARD, 0.55); c.fillRect(8, h - 4, w - 16, 2);
    } else {
      c.lineWidth = 2; c.strokeStyle = '#2f3866'; c.stroke(rounded(10, 10, w - 20, h - 20, 8));
    }
    c.restore();
    c.lineWidth = 2; c.strokeStyle = INK; c.stroke(outer);
    if (!sunk) for (const [x, y] of [[9, 9], [w - 9, 9], [9, h - 9], [w - 9, h - 9]]) rivet(c, x, y, 3.2);
    return;
  }
  const hazard = o.color === P.primary;
  const col = off ? 0x5a5f72 : o.color;
  c.save();
  c.translate(0, down ? 3 : 0);
  c.save();
  c.shadowColor = over ? rgba(SHIELD, 0.95) : 'rgba(0,0,0,0.6)';
  c.shadowBlur = down ? 3 : over ? 20 : 10;
  c.shadowOffsetY = down ? 1 : 5;
  c.fillStyle = rgba(shadeColor(col, -0.5)); c.fill(outer);
  c.restore();
  // the plate's dark edge, then its face
  c.fillStyle = rgba(shadeColor(col, -0.45)); c.fill(outer);
  const face = shape(3);
  const body = c.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0 : 0.28)));
  body.addColorStop(0.55, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.25)));
  c.fillStyle = body; c.fill(face);
  c.save(); c.clip(face);
  if (hazard && !off && !round) {
    // warning stripes at both ends, a steel name plate between them
    const end = Math.min(w * 0.16, 56);
    stripes(c, 0, 0, end, h, Math.max(9, h * 0.15), h * 0.6);
    stripes(c, w - end, 0, end, h, Math.max(9, h * 0.15), h * 0.6);
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(end, 0, 3, h); c.fillRect(w - end - 3, 0, 3, h);
    const plate = rounded(end + 8, 7, w - 2 * end - 16, h - 14, 8);
    const pg = c.createLinearGradient(0, 0, 0, h);
    pg.addColorStop(0, rgba(shadeColor(HAZARD, 0.3))); pg.addColorStop(1, rgba(shadeColor(HAZARD, -0.15)));
    c.fillStyle = pg; c.fill(plate);
    c.lineWidth = 2; c.strokeStyle = 'rgba(70,45,0,0.55)'; c.stroke(plate);
  } else if (!off) {
    // the wall panel's inset frame and a lit top edge
    c.lineWidth = 2; c.strokeStyle = rgba(shadeColor(col, 0.35), 0.8);
    if (!round) c.stroke(rounded(7, 7, w - 14, h - 14, Math.max(2, rad - 5)));
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(0, 3, w, 2);
  }
  if (down) {
    const top = c.createLinearGradient(0, 0, 0, 14);
    top.addColorStop(0, 'rgba(0,0,0,0.4)'); top.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = top; c.fillRect(0, 0, w, 14);
  }
  c.restore();
  c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(outer);
  if (!round && !hazard && kind === 'button' && h >= 50) {
    for (const [x, y] of [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]]) rivet(c, x, y, 3);
  }
  if (on || over) {
    c.save();
    c.shadowColor = rgba(SHIELD, 0.95); c.shadowBlur = over ? 14 : 8;
    c.lineWidth = over ? 4 : 3.5; c.strokeStyle = rgba(on ? P.trim : SHIELD); c.stroke(shape(1.5));
    c.restore();
  }
  c.restore();
};

/** The how-to card and the pause and result cards: the lab's green monitor in a riveted steel bezel. */
const monitor: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 18);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.65)'; c.shadowBlur = 20; c.shadowOffsetY = 8;
  c.fillStyle = '#1d2340'; c.fill(shape);
  c.restore();
  const bz = c.createLinearGradient(0, 0, 0, h);
  bz.addColorStop(0, '#454e78'); bz.addColorStop(0.5, '#2d3350'); bz.addColorStop(1, '#1b2036');
  c.fillStyle = bz; c.fill(shape);
  c.lineWidth = 2; c.strokeStyle = INK; c.stroke(shape);
  for (const [x, y] of [[11, 11], [w - 11, 11], [11, h - 11], [w - 11, h - 11]]) rivet(c, x, y, 4);
  const pad = 16;
  const screen = rounded(pad, pad, w - pad * 2, h - pad * 2, 12);
  c.fillStyle = '#081a1a'; c.fill(screen);
  c.save(); c.clip(screen);
  const glow = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h) * 0.7);
  glow.addColorStop(0, 'rgba(31,111,90,0.55)'); glow.addColorStop(1, 'rgba(31,111,90,0.08)');
  c.fillStyle = glow; c.fillRect(0, 0, w, h);
  // a faint grid and scanlines, like the monitor on the corridor wall
  c.fillStyle = 'rgba(93,255,122,0.06)';
  for (let x = pad + 24; x < w - pad; x += 24) c.fillRect(x, 0, 1, h);
  for (let y = pad + 24; y < h - pad; y += 24) c.fillRect(0, y, w, 1);
  c.fillStyle = 'rgba(0,0,0,0.22)';
  for (let y = pad; y < h; y += 3) c.fillRect(0, y, w, 1);
  c.restore();
  c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.7)'; c.stroke(screen);
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(93,255,122,0.35)'; c.stroke(rounded(pad + 3, pad + 3, w - pad * 2 - 6, h - pad * 2 - 6, 10));
  // the warning lamp and a status light on the top bezel
  c.fillStyle = rgba(ZAP); c.beginPath(); c.arc(w - 40, 8, 5, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#5dff7a'; c.beginPath(); c.arc(w - 58, 8, 4, 0, Math.PI * 2); c.fill();
};

/** Round the screen: hazard tape with a zapper orb in each corner. */
const HAZARD_TAPE: BorderStyle = {
  thick: 16,
  inset: 6,
  edge(c, len, thick) {
    const y0 = 2, hh = thick - 4;
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 6; c.shadowOffsetY = 2;
    c.fillStyle = INK; c.fillRect(0, y0, len, hh);
    c.restore();
    stripes(c, 0, y0 + 1, len, hh - 2, 12, hh);
    c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(0, y0 + 1, len, 1.5);
    c.lineWidth = 1.5; c.strokeStyle = INK; c.strokeRect(0, y0, len, hh);
  },
  corner: {
    size: 44,
    inset: 2,
    draw(c, s) { orb(c, s / 2, s / 2, s * 0.36); },
  },
};

/** The emblem: the jetpack with roaring flames, a zapper beam between two orbs behind it, coins flying by. */
export function jetpackEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 0, 6 * u, 0, 0, 50 * u);
  halo.addColorStop(0, 'rgba(62,230,255,0.4)'); halo.addColorStop(1, 'rgba(62,230,255,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  // the zapper beam, corner to corner behind the pack
  bolt(c, -40 * u, -30 * u, 40 * u, -6 * u, 5 * u, 7);
  orb(c, -40 * u, -30 * u, 8 * u, false);
  orb(c, 40 * u, -6 * u, 8 * u, false);
  // the flames under the two tanks
  for (const x of [-9, 9]) {
    const f = new Path2D();
    f.moveTo((x - 6) * u, 22 * u); f.quadraticCurveTo((x - 7) * u, 36 * u, x * u, 48 * u); f.quadraticCurveTo((x + 7) * u, 36 * u, (x + 6) * u, 22 * u); f.closePath();
    const g = c.createLinearGradient(0, 22 * u, 0, 48 * u);
    g.addColorStop(0, '#fff7c0'); g.addColorStop(0.35, '#ffd23f'); g.addColorStop(0.7, '#ff7a1a'); g.addColorStop(1, 'rgba(255,59,26,0)');
    c.fillStyle = g; c.fill(f);
  }
  // the pack: a harness plate with two tanks
  c.lineJoin = 'round';
  const plate = rounded(-20 * u, -16 * u, 40 * u, 38 * u, 7 * u);
  c.fillStyle = '#3b3f52'; c.fill(plate);
  c.lineWidth = 2.2 * u; c.strokeStyle = INK; c.stroke(plate);
  for (const x of [-16, 2]) {
    const tank = rounded(x * u, -22 * u, 14 * u, 42 * u, 7 * u);
    const tg = c.createLinearGradient(x * u, 0, (x + 14) * u, 0);
    tg.addColorStop(0, '#f2f4fa'); tg.addColorStop(0.5, '#d0d4e0'); tg.addColorStop(1, '#8a90a6');
    c.fillStyle = tg; c.fill(tank);
    c.fillStyle = rgba(RED); c.fillRect(x * u, -12 * u, 14 * u, 7 * u);
    c.fillStyle = '#23252f'; c.fillRect((x + 3) * u, 18 * u, 8 * u, 6 * u);
    c.lineWidth = 2 * u; c.strokeStyle = INK; c.stroke(tank);
    c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect((x + 3) * u, -18 * u, 2.5 * u, 24 * u);
  }
  // coins flying past on the right
  for (const [x, y, r, sq] of [[30, 18, 6, 1], [40, 32, 5, 0.5], [26, 36, 4.5, 0.25]] as const) {
    c.save(); c.translate(x * u, y * u); c.scale(sq, 1);
    c.fillStyle = '#b8860b'; c.beginPath(); c.arc(0, 0, r * u, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(0, 0, r * 0.78 * u, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff3a0'; c.beginPath(); c.arc(-r * 0.25 * u, -r * 0.25 * u, r * 0.3 * u, 0, Math.PI * 2); c.fill();
    c.restore();
  }
  c.restore();
}

/**
 * The HUD chips: a riveted steel plate of the lab wall (the panel's navy, a lit top edge, the ink
 * rim), a short band of hazard stripes closing each end and a rivet beside it. Russo One digits.
 */
const HUD_SKIN: HudSkin = {
  pad: 10,
  font: RUSSO_ONE,
  weight: '400',
  text: '#ffffff',
  caption: '#ffe14d',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(10, h * 0.22);
    const outer = rounded(0, 0, w, h, rad);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = rgba(shadeColor(PANEL, -0.5)); c.fill(outer);
    c.restore();
    const face = rounded(2.5, 2.5, w - 5, h - 5, rad - 2);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(shadeColor(PANEL, 0.05), 0.95)); g.addColorStop(1, rgba(shadeColor(PANEL, -0.45), 0.95));
    c.fillStyle = g; c.fill(face);
    c.save(); c.clip(face);
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(0, 3, w, 2);
    if (w > h + 2) {
      const band = Math.max(7, h * 0.16);
      stripes(c, 0, 0, band, h, 5, h * 0.5);
      stripes(c, w - band, 0, band, h, 5, h * 0.5);
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(band, 0, 2, h); c.fillRect(w - band - 2, 0, 2, h);
    }
    c.restore();
    c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(rounded(1.25, 1.25, w - 2.5, h - 2.5, rad));
    if (w <= h + 2) for (const [x, y] of [[9, 9], [w - 9, 9], [9, h - 9], [w - 9, h - 9]]) rivet(c, x, y, 2.6);
    c.restore();
  },
};

export const JETPACK_THEME: MenuTheme = {
  font: RUSSO_ONE,
  fontScale: 0.9,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: HAZARD, secondary: PANEL, board: NIGHT, trim: SHIELD,
    label: '#ffffff', labelStroke: INK, muted: '#8a93c0', accent: '#ffe14d',
    heading: '#ffd23f', body: '#dcfbe8', icon: 0xffffff, shade: 0x05060d,
  },
  logo: {
    fill: ['#fffbe0', '#ffe14d', '#ff9a1a'],
    outline: INK,
    outlineWidth: 0.14,
    rim: '#3ee6ff',
    depth: '#5a2a00',
    shadow: 'rgba(0,0,0,0.6)',
    size: 118,
    upper: true,
    lineHeight: 0.95,
    emblem: { draw: jetpackEmblem, size: 210, overlap: 0.24 },
  },
  skin: labPainter,
  frame: { border: HAZARD_TAPE, notes: monitor, vignette: 0.5, dim: 0.15 },
  overlays: { lose: '#ff6a4f', win: '#5dff7a' },
  hud: HUD_SKIN,
};
