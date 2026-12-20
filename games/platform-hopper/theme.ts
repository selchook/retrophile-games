// Platform Hopper's menu theme (src/core/menu-theme.ts): a sunny meadow from the game's own Kenney
// tiles, in Grandstander. PLAY is a cut gem (the game's blue gem: a faceted crown of lighter and
// darker planes round a smooth table, a sparkle); the other buttons are blocks of the levels'
// ground, a scalloped grass cap over the warm dirt with its zigzag; hover glows in gem gold and a
// press sinks the block. A strip of grass-topped ground runs round the screen with one of the four
// gems in each corner, the how-to hangs on a wooden signboard like the ones along a level, and the
// emblem is the goal of every level: the raised flag on a grass block, gems round it and a slime
// below. Every piece is painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type HudSkin, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';
import { GRANDSTANDER } from '@core/fonts/grandstander';

const GEM = 0x1ea7e1, DIRT = 0xc58f5c, EARTH = 0x5a3a22, GRASS = 0x80be1f, GOLD = 0xffcc00, FLAG = 0xe86a17, WOOD = 0xc98d4f;
const INK = '#3b2414';
const GEM_COLS = [0x1ea7e1, 0x73cd4b, 0xe86a17, 0xffcc00];

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** The dirt's zigzag, like the Kenney ground tiles: rows of chevrons in a darker shade. */
function zigzag(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: number, step: number): void {
  c.strokeStyle = rgba(shadeColor(col, -0.12)); c.lineWidth = Math.max(2, step * 0.28); c.lineJoin = 'miter';
  for (let yy = y + step * 0.6; yy < y + h + step; yy += step) {
    c.beginPath();
    for (let xx = x - step, i = 0; xx < x + w + step; xx += step / 2, i++) {
      const py = yy + (i % 2 ? step * 0.32 : 0);
      if (i === 0) c.moveTo(xx, py); else c.lineTo(xx, py);
    }
    c.stroke();
  }
}

/** The grass cap: a band of grass with a scalloped lower edge and a light lip. */
function grassCap(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const p = new Path2D();
  const n = Math.max(3, Math.round(w / (h * 1.1)));
  p.moveTo(x, y); p.lineTo(x + w, y); p.lineTo(x + w, y + h * 0.7);
  for (let i = n; i > 0; i--) {
    const x1 = x + (i / n) * w, x0 = x + ((i - 1) / n) * w;
    p.quadraticCurveTo((x0 + x1) / 2, y + h * 1.25, x0, y + h * 0.7);
  }
  p.closePath();
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, rgba(shadeColor(GRASS, 0.25))); g.addColorStop(1, rgba(shadeColor(GRASS, -0.08)));
  c.fillStyle = g; c.fill(p);
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x, y, w, Math.max(2, h * 0.14));
}

/** A cut gem like the game's items: a faceted crown over a pointed pavilion. */
function gem(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: number): void {
  c.save();
  c.translate(x, y);
  c.shadowColor = 'rgba(0,0,0,0.3)'; c.shadowBlur = r * 0.4; c.shadowOffsetY = r * 0.15;
  const body = new Path2D();
  body.moveTo(-r, -r * 0.2); body.lineTo(-r * 0.55, -r * 0.7); body.lineTo(r * 0.55, -r * 0.7); body.lineTo(r, -r * 0.2); body.lineTo(0, r * 0.85); body.closePath();
  c.fillStyle = rgba(col); c.fill(body);
  c.shadowColor = 'transparent';
  c.fillStyle = rgba(shadeColor(col, 0.45));
  c.beginPath(); c.moveTo(-r * 0.55, -r * 0.7); c.lineTo(r * 0.55, -r * 0.7); c.lineTo(r * 0.3, -r * 0.2); c.lineTo(-r * 0.3, -r * 0.2); c.closePath(); c.fill();
  c.fillStyle = rgba(shadeColor(col, -0.25));
  c.beginPath(); c.moveTo(r * 0.3, -r * 0.2); c.lineTo(r, -r * 0.2); c.lineTo(0, r * 0.85); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.75)';
  c.beginPath(); c.moveTo(-r * 0.75, -r * 0.25); c.lineTo(-r * 0.45, -r * 0.6); c.lineTo(-r * 0.35, -r * 0.25); c.closePath(); c.fill();
  c.strokeStyle = rgba(shadeColor(col, -0.5)); c.lineWidth = Math.max(1, r * 0.1); c.lineJoin = 'round'; c.stroke(body);
  c.restore();
}

function sparkle(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.fillStyle = '#ffffff';
  c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
}

// ------------------------------------------------------------------ the skin

/**
 * A gem-blue face (PLAY, the gem knob) is a cut gem: a smooth table framed by four facets (a light
 * top, darker sides and bottom) and a sparkle. Any other face is a block of the levels' ground in
 * its colour, a scalloped grass cap over zigzag dirt. Hover glows in gem gold, a press sinks the
 * block, the chosen switch segment wears a gold rim, a disabled block is grey stone. The track is a
 * dark earth slot; the board dark earth under a strip of grass.
 */
const meadowPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(18, h * 0.3);
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i));
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const outer = shape(0);
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.save();
    c.shadowColor = 'rgba(40,20,5,0.55)'; c.shadowBlur = sunk ? 4 : 14; c.shadowOffsetY = sunk ? 1 : 5;
    c.fillStyle = rgba(sunk ? 0x3a2414 : EARTH); c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    zigzag(c, 0, 0, w, h, sunk ? 0x3a2414 : EARTH, 22);
    if (sunk) { const g = c.createLinearGradient(0, 0, 0, 12); g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, 12); }
    else grassCap(c, 0, 0, w, Math.min(18, h * 0.2));
    c.restore();
    c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(outer);
    return;
  }
  const gemFace = o.color === P.primary;
  const col = off ? 0x9a9a9a : o.color;
  c.save();
  c.translate(0, down ? 3 : 0);
  c.save();
  c.shadowColor = over ? rgba(GOLD, 0.95) : 'rgba(40,20,5,0.5)';
  c.shadowBlur = down ? 3 : over ? 22 : 10;
  c.shadowOffsetY = down ? 1 : 5;
  c.fillStyle = rgba(shadeColor(col, -0.45)); c.fill(outer);
  c.restore();
  c.fillStyle = rgba(shadeColor(col, -0.4)); c.fill(outer);
  const face = shape(3);
  c.save(); c.clip(face);
  if (gemFace && !off) {
    // the facets: a bevel band round a table, light from the top left
    const b = Math.min(h * 0.24, 22);
    const planes: Array<[number, Array<[number, number]>]> = [
      [0.5, [[0, 0], [w, 0], [w - b, b], [b, b]]],
      [-0.1, [[w, 0], [w, h], [w - b, h - b], [w - b, b]]],
      [-0.3, [[0, h], [w, h], [w - b, h - b], [b, h - b]]],
      [0.2, [[0, 0], [b, b], [b, h - b], [0, h]]],
    ];
    for (const [k, pts] of planes) {
      c.fillStyle = rgba(shadeColor(col, k));
      c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill();
    }
    const t = c.createLinearGradient(0, b, 0, h - b);
    t.addColorStop(0, rgba(shadeColor(col, 0.25))); t.addColorStop(1, rgba(shadeColor(col, -0.05)));
    c.fillStyle = t; c.fillRect(b, b, w - 2 * b, h - 2 * b);
    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1.5;
    c.strokeRect(b, b, w - 2 * b, h - 2 * b);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(b, b); c.moveTo(w, 0); c.lineTo(w - b, b); c.moveTo(0, h); c.lineTo(b, h - b); c.moveTo(w, h); c.lineTo(w - b, h - b); c.stroke();
    if (!down) {
      const sh = c.createLinearGradient(0, 0, w, h);
      sh.addColorStop(0.2, 'rgba(255,255,255,0)'); sh.addColorStop(0.3, 'rgba(255,255,255,0.28)'); sh.addColorStop(0.38, 'rgba(255,255,255,0)');
      c.fillStyle = sh; c.fillRect(0, 0, w, h);
    }
  } else if (!off) {
    // a block of the levels' ground
    const body = c.createLinearGradient(0, 0, 0, h);
    body.addColorStop(0, rgba(shadeColor(col, 0.12))); body.addColorStop(1, rgba(shadeColor(col, -0.15)));
    c.fillStyle = body; c.fillRect(0, 0, w, h);
    zigzag(c, 0, Math.min(h * 0.3, 20), w, h, col, Math.max(14, Math.min(22, h * 0.3)));
    // no grass on the dark plate under the Ayvago logo: its white lettering needs dark ground all over
    if (kind === 'plate' && o.color === P.board) { /* bare earth */ }
    else if (!round) grassCap(c, 0, 0, w, Math.min(h * 0.3, 22));
    else grassCap(c, 0, 0, w, h * 0.32);
    if (down) { const g = c.createLinearGradient(0, 0, 0, 14); g.addColorStop(0, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, 14); }
  } else {
    c.fillStyle = rgba(col); c.fillRect(0, 0, w, h);
  }
  c.restore();
  c.lineWidth = 2.5; c.strokeStyle = gemFace && !off ? rgba(shadeColor(col, -0.55)) : INK; c.stroke(outer);
  if (gemFace && !off && kind === 'button' && w >= 200) { sparkle(c, w - 30, 16, 9); sparkle(c, 26, h - 18, 5); }
  if (on || over) {
    c.save();
    c.shadowColor = rgba(GOLD, 0.95); c.shadowBlur = over ? 14 : 8;
    c.lineWidth = over ? 4 : 3.5; c.strokeStyle = rgba(P.trim); c.stroke(shape(1.5));
    c.restore();
  }
  c.restore();
};

/** The how-to card and the pause and result cards: a wooden signboard of three planks, nailed. */
const signboard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 16);
  c.save();
  c.shadowColor = 'rgba(40,20,5,0.55)'; c.shadowBlur = 18; c.shadowOffsetY = 8;
  c.fillStyle = rgba(shadeColor(WOOD, -0.5)); c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const n = Math.max(2, Math.round(h / 110));
  for (let i = 0; i < n; i++) {
    const y0 = (h * i) / n, y1 = (h * (i + 1)) / n;
    const g = c.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, rgba(shadeColor(WOOD, 0.42))); g.addColorStop(1, rgba(shadeColor(WOOD, 0.22)));
    c.fillStyle = g; c.fillRect(0, y0, w, y1 - y0);
    // grain
    c.strokeStyle = 'rgba(120,70,30,0.16)'; c.lineWidth = 1.5;
    for (let k = 1; k < 4; k++) {
      const yy = y0 + ((y1 - y0) * k) / 4;
      c.beginPath(); c.moveTo(0, yy);
      for (let x = 0; x <= w; x += 40) c.lineTo(x, yy + Math.sin(x / 70 + i * 2 + k) * 2.5);
      c.stroke();
    }
    c.fillStyle = 'rgba(90,50,20,0.45)'; c.fillRect(0, y1 - 2, w, 2);
    c.fillStyle = 'rgba(255,240,210,0.35)'; c.fillRect(0, y0, w, 1.5);
  }
  c.restore();
  c.lineWidth = 4; c.strokeStyle = rgba(shadeColor(WOOD, -0.35)); c.stroke(rounded(2, 2, w - 4, h - 4, 14));
  c.lineWidth = 2; c.strokeStyle = INK; c.stroke(shape);
  // nails at the ends of each plank
  for (let i = 0; i < n; i++) {
    const y = (h * (i + 0.5)) / n;
    for (const x of [16, w - 16]) {
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.arc(x + 1, y + 1.5, 4, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#8a8f96'; c.beginPath(); c.arc(x, y, 4, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#d5d9de'; c.beginPath(); c.arc(x - 1, y - 1, 1.6, 0, Math.PI * 2); c.fill();
    }
  }
};

/** Round the screen: a strip of grass-topped ground, a gem in each corner. */
const GROUND_FRAME: BorderStyle = {
  thick: 16,
  inset: 6,
  edge(c, len, thick) {
    const y0 = 1, hh = thick - 2;
    c.save();
    c.shadowColor = 'rgba(40,20,5,0.5)'; c.shadowBlur = 5; c.shadowOffsetY = 2;
    c.fillStyle = rgba(DIRT); c.fill(rounded(0, y0, len, hh, hh / 2));
    c.restore();
    c.save(); c.clip(rounded(0, y0, len, hh, hh / 2));
    zigzag(c, 0, y0 + 5, len, hh, DIRT, 10);
    grassCap(c, 0, y0, len, hh * 0.45);
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(rounded(0, y0, len, hh, hh / 2));
  },
  corner: {
    size: 44,
    inset: 2,
    draw(c, s) {
      const halo = c.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
      halo.addColorStop(0, 'rgba(255,255,255,0.6)'); halo.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = halo; c.fillRect(0, 0, s, s);
      gem(c, s / 2, s / 2 + 1, s * 0.34, GEM_COLS[0]);
    },
  },
};

/** The emblem: the raised flag on a grass block, gems round it and a slime below. */
export function hopperEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 0, 6 * u, 0, 0, 50 * u);
  halo.addColorStop(0, 'rgba(255,255,255,0.75)'); halo.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  // the grass block
  const blk = rounded(-26 * u, 14 * u, 52 * u, 30 * u, 6 * u);
  c.save();
  c.shadowColor = 'rgba(40,20,5,0.45)'; c.shadowBlur = 5 * u; c.shadowOffsetY = 3 * u;
  c.fillStyle = rgba(DIRT); c.fill(blk);
  c.restore();
  c.save(); c.clip(blk);
  zigzag(c, -26 * u, 22 * u, 52 * u, 24 * u, DIRT, 9 * u);
  grassCap(c, -26 * u, 14 * u, 52 * u, 9 * u);
  c.restore();
  c.lineWidth = 2 * u; c.strokeStyle = INK; c.stroke(blk);
  // the flag, raised
  c.fillStyle = '#acc0c1'; c.fillRect(-3 * u, -40 * u, 4 * u, 55 * u);
  c.strokeStyle = INK; c.lineWidth = 1.5 * u; c.strokeRect(-3 * u, -40 * u, 4 * u, 55 * u);
  c.fillStyle = '#ffd83c'; c.beginPath(); c.arc(-1 * u, -42 * u, 3.5 * u, 0, Math.PI * 2); c.fill(); c.stroke();
  const fl = new Path2D();
  fl.moveTo(1 * u, -38 * u); fl.quadraticCurveTo(14 * u, -44 * u, 26 * u, -36 * u); fl.lineTo(24 * u, -20 * u); fl.quadraticCurveTo(12 * u, -26 * u, 1 * u, -22 * u); fl.closePath();
  c.fillStyle = rgba(FLAG); c.fill(fl);
  c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(1 * u, -37 * u, 22 * u, 3 * u);
  c.lineWidth = 1.8 * u; c.strokeStyle = INK; c.stroke(fl);
  // the gems round it
  gem(c, -36 * u, -14 * u, 8 * u, GEM_COLS[0]);
  gem(c, -24 * u, -32 * u, 6.5 * u, GEM_COLS[1]);
  gem(c, 36 * u, -6 * u, 8 * u, GEM_COLS[3]);
  gem(c, 32 * u, -28 * u, 6 * u, GEM_COLS[2]);
  sparkle(c, -40 * u, -28 * u, 4 * u); sparkle(c, 40 * u, -20 * u, 3.5 * u);
  // the slime peeking at the block's foot
  const sl = new Path2D();
  sl.moveTo(-44 * u, 44 * u); sl.quadraticCurveTo(-44 * u, 26 * u, -32 * u, 26 * u); sl.quadraticCurveTo(-22 * u, 26 * u, -22 * u, 44 * u); sl.closePath();
  c.fillStyle = '#9ad937'; c.fill(sl); c.lineWidth = 1.8 * u; c.strokeStyle = '#3d5a10'; c.stroke(sl);
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(-36 * u, 34 * u, 3 * u, 0, Math.PI * 2); c.arc(-29 * u, 34 * u, 3 * u, 0, Math.PI * 2); c.fill();
  c.fillStyle = INK; c.beginPath(); c.arc(-35.5 * u, 34.5 * u, 1.4 * u, 0, Math.PI * 2); c.arc(-28.5 * u, 34.5 * u, 1.4 * u, 0, Math.PI * 2); c.fill();
  c.restore();
}

/**
 * The HUD chips (MenuTheme.hud): a block of the levels' ground: dark earth under a band of grass
 * with a light lip, the grass's scalloped edge dipping at each end and a pebble in the earth of
 * each end cap. Detail only in the caps; the middle is a plain run of grass over earth the
 * core's 3-slice can stretch.
 */
const HOPPER_HUD: HudSkin = {
  pad: 10,
  font: GRANDSTANDER,
  weight: '900',
  text: '#ffffff',
  caption: '#ffd83c',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(12, h * 0.28), gh = Math.max(6, Math.round(h * 0.17));
    const outer = rounded(0, 0, w, h, rad);
    c.save();
    c.shadowColor = 'rgba(20,30,40,0.55)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = rgba(EARTH); c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(shadeColor(EARTH, 0.12))); g.addColorStop(1, rgba(shadeColor(EARTH, -0.35)));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    // the grass band, its edge dipping in a scallop at each end
    const p = new Path2D();
    const e = Math.min(h * 0.5, w / 2);
    p.moveTo(0, 0); p.lineTo(w, 0); p.lineTo(w, gh + 2);
    p.quadraticCurveTo(w - e * 0.5, gh + 7, w - e, gh);
    p.lineTo(e, gh);
    p.quadraticCurveTo(e * 0.5, gh + 7, 0, gh + 2);
    p.closePath();
    const gg = c.createLinearGradient(0, 0, 0, gh + 6);
    gg.addColorStop(0, rgba(shadeColor(GRASS, 0.25))); gg.addColorStop(1, rgba(shadeColor(GRASS, -0.1)));
    c.fillStyle = gg; c.fill(p);
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(0, 0, w, 2);
    c.restore();
    c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(rounded(1.25, 1.25, w - 2.5, h - 2.5, rad - 1));
    // a pebble in the earth at each end
    for (const [x, y, r] of [[8, h - 9, 2.4], [w - 9, h - 11, 2]] as const) {
      c.fillStyle = rgba(shadeColor(DIRT, -0.15)); c.beginPath(); c.ellipse(x, y, r * 1.3, r, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.arc(x - r * 0.4, y - r * 0.35, r * 0.4, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  },
};

export const HOPPER_THEME: MenuTheme = {
  font: GRANDSTANDER,
  fontScale: 0.92,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: GEM, secondary: DIRT, board: EARTH, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#f1dcc0', accent: '#ffd83c',
    heading: '#c0392b', body: INK, icon: 0xffffff, shade: 0x1d3a52,
  },
  logo: {
    fill: ['#ffffff', '#c8f0ff', '#69c5eb', '#1ea7e1'],
    outline: '#123a5a',
    outlineWidth: 0.13,
    rim: '#ffffff',
    depth: '#0b2a45',
    shadow: 'rgba(29,58,82,0.5)',
    size: 120,
    upper: false,
    lineHeight: 0.95,
    emblem: { draw: hopperEmblem, size: 210, overlap: 0.26 },
  },
  skin: meadowPainter,
  frame: { border: GROUND_FRAME, notes: signboard, vignette: 0.35, dim: 0.08 },
  overlays: { lose: '#b3261e', win: '#2e7d32' },
  hud: HOPPER_HUD,
};
