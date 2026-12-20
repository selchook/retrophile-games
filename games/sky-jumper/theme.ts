// Sky Jumper's menu theme (src/core/menu-theme.ts): a breezy morning sky in Grandstander, a round,
// bouncy display face, and the colours of the Kenney Jumper pack: the sky blue of the first metres,
// the grass green and soil tan of the floating platforms, the carrot orange, the golden carrot and the
// spring's orange cap. Every button is a floating platform (a cap in its colour with a wavy edge over
// a tapering soil body with its strata): PLAY a grass platform, the rest sky-ice ones; the switches
// sit in a slot of the night sky high above with its stars, puffy clouds run round the screen with a
// spring in each corner, the how-to is written on a big cloud, and a golden carrot leaping off a
// spring on a grass platform, with clouds and speed lines, stands behind the logo. Every piece is
// painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';
import { GRANDSTANDER } from '@core/fonts/grandstander';

const GRASS = 0x2ecc71, SOIL = 0xd29353, SOIL_DARK = 0xad7741, ICE = 0x4aa8e8, CARROT = 0xe86a17, GOLD = 0xffcc00;
const SPRING = 0xf5873f, STEEL = 0x98b6b8, SKY = 0x7cc8ef, NIGHT = 0x22246b;
const INK = '#14305a';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A floating platform's outline: a rounded top, sides tapering to a narrower rounded bottom. */
function platformShape(x: number, y: number, w: number, h: number): Path2D {
  const r = Math.min(h * 0.28, 22), inset = Math.min(w * 0.06, h * 0.22);
  const p = new Path2D();
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y);
  p.quadraticCurveTo(x + w, y, x + w, y + r);
  p.lineTo(x + w - inset, y + h - r * 0.8);
  p.quadraticCurveTo(x + w - inset - 2, y + h, x + w - inset - r, y + h);
  p.lineTo(x + inset + r, y + h);
  p.quadraticCurveTo(x + inset + 2, y + h, x + inset, y + h - r * 0.8);
  p.lineTo(x, y + r);
  p.quadraticCurveTo(x, y, x + r, y);
  p.closePath();
  return p;
}

/** The cap's lower edge: a gentle wave across the platform at height `y`. */
function capWave(c: CanvasRenderingContext2D, w: number, y: number, amp: number, seed: number): void {
  c.beginPath();
  c.moveTo(-4, -4); c.lineTo(w + 4, -4); c.lineTo(w + 4, y);
  const n = Math.max(3, Math.round(w / 70));
  for (let i = n; i >= 0; i--) {
    const xx = (w * i) / n, yy = y + Math.sin(i * 1.7 + seed) * amp;
    c.quadraticCurveTo(xx + w / n / 2, yy + amp * 0.9, xx, yy);
  }
  c.closePath();
}

/** A puffy cloud of round lobes along a base, `w` wide, its base at `y`. */
export function cloud(c: CanvasRenderingContext2D, x: number, y: number, w: number, fill: string): void {
  c.fillStyle = fill;
  const lobes = [[0.18, 0.28], [0.42, 0.4], [0.68, 0.32], [0.86, 0.2]];
  c.beginPath();
  for (const [fx, fr] of lobes) { c.moveTo(x + fx * w + fr * w, y); c.arc(x + fx * w, y, fr * w, Math.PI, 0); }
  c.fill();
  c.fillRect(x, y - 2, w, 4);
}

/** The game's spring: an orange cap over a stack of steel coils, `s` px wide, its foot at (x, y). */
function spring(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  const coil = s * 0.16;
  for (let i = 0; i < 3; i++) {
    const ww = s * (0.62 - i * 0.08);
    c.fillStyle = rgba(shadeColor(STEEL, -0.15 * i));
    c.fill(rounded(x - ww / 2, y - coil * (i + 1), ww, coil * 0.9, coil * 0.45));
  }
  c.fillStyle = rgba(SPRING);
  c.fill(rounded(x - s / 2, y - coil * 3 - s * 0.2, s, s * 0.2, s * 0.06));
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x - s / 2 + 3, y - coil * 3 - s * 0.2 + 2, s - 6, s * 0.05);
}

/** A carrot (gold or orange) with its leafy top, `s` long, pointing along `angle`. */
function carrot(c: CanvasRenderingContext2D, x: number, y: number, s: number, angle: number, gold: boolean): void {
  c.save();
  c.translate(x, y); c.rotate(angle);
  c.fillStyle = gold ? '#e5b700' : '#27ae60';
  for (const a of [-0.5, 0, 0.5]) {
    c.save(); c.rotate(a); c.beginPath(); c.ellipse(0, -s * 0.62, s * 0.1, s * 0.2, 0, 0, Math.PI * 2); c.fill(); c.restore();
  }
  c.fillStyle = gold ? '#ffcc00' : rgba(CARROT);
  c.beginPath(); c.moveTo(-s * 0.2, -s * 0.42); c.quadraticCurveTo(0, -s * 0.52, s * 0.2, -s * 0.42); c.lineTo(s * 0.03, s * 0.5); c.lineTo(-s * 0.03, s * 0.5); c.closePath(); c.fill();
  c.fillStyle = gold ? 'rgba(255,240,160,0.8)' : 'rgba(255,255,255,0.25)';
  c.beginPath(); c.moveTo(-s * 0.12, -s * 0.4); c.lineTo(-s * 0.02, -s * 0.4); c.lineTo(-s * 0.01, s * 0.3); c.closePath(); c.fill();
  c.strokeStyle = gold ? 'rgba(160,110,0,0.6)' : 'rgba(150,60,10,0.55)'; c.lineWidth = Math.max(1.5, s * 0.03);
  for (const t of [-0.15, 0.05, 0.22]) { c.beginPath(); c.moveTo(-s * 0.14 * (1 - t), s * t); c.lineTo(-s * 0.02, s * (t + 0.04)); c.stroke(); }
  c.restore();
}

/**
 * The floating platform: a cap in the piece's colour (a wavy lower edge and a light lip) over a soil
 * body with strata, tapering to the bottom. Hover lifts a soft white glow round it, a press squashes
 * it like a bounce, the chosen switch segment has a gold rim, a disabled one is stone. The track is a
 * slot of the night sky with stars; the board a cloud.
 */
const platformPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'track') {
    const shape = rounded(0, 0, w, h, h / 2);
    c.save();
    c.shadowColor = 'rgba(20,48,90,0.45)'; c.shadowBlur = 4; c.shadowOffsetY = 1;
    c.fillStyle = rgba(NIGHT); c.fill(shape);
    c.restore();
    c.save(); c.clip(shape);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(0x0d0a26)); g.addColorStop(1, rgba(NIGHT));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    let s = o.seed >>> 0 || 3;
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < Math.round(w * h / 240); i++) { c.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`; const z = r() < 0.2 ? 2.4 : 1.4; c.fillRect(r() * w, r() * h, z, z); }
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(0, 0, w, 5);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.4)'; c.stroke(rounded(1, 1, w - 2, h - 2, h / 2));
    return;
  }
  if (kind === 'board') {
    cloudCard(c, w, h);
    return;
  }
  // the plate under the Ayvago logo (the board's colour): a night platform, a dark sky cap with its
  // stars over dark soil, so the white AYVAGO lettering reads on it
  const brand = kind === 'plate' && o.color === P.board;
  const soil = brand ? 0x5b3a1f : SOIL, soilDark = brand ? 0x3e2712 : SOIL_DARK;
  const col = off ? 0x9aa4ad : brand ? NIGHT : o.color;
  const round = kind === 'round';
  c.save();
  if (down) { c.translate(w * 0.03, h * 0.12); c.scale(0.94, 0.82); }
  const shape = round ? (() => { const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2, 0, Math.PI * 2); return p; })() : platformShape(0, 0, w, h);
  c.save();
  c.shadowColor = over ? 'rgba(255,255,255,0.95)' : 'rgba(20,48,90,0.45)';
  c.shadowBlur = over ? 22 : down ? 3 : 10; c.shadowOffsetY = down ? 1 : 7;
  c.fillStyle = rgba(soilDark); c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  // the soil and its strata
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, rgba(shadeColor(soil, 0.08))); g.addColorStop(1, rgba(shadeColor(soil, -0.12)));
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.strokeStyle = rgba(soilDark, 0.55); c.lineWidth = Math.max(2, h * 0.035);
  for (const f of [0.62, 0.8]) {
    c.beginPath(); c.moveTo(0, h * f);
    for (let xx = 0; xx <= w; xx += 24) c.lineTo(xx, h * f + Math.sin(xx * 0.05 + o.seed) * h * 0.03);
    c.stroke();
  }
  // the cap in the piece's colour, a wavy edge, a light lip
  const capH = round ? h * 0.5 : h * 0.4;
  c.save();
  capWave(c, w, capH, Math.max(2, h * 0.05), o.seed % 7);
  c.clip();
  c.fillStyle = rgba(col); c.fillRect(0, 0, w, h);
  c.fillStyle = rgba(shadeColor(col, 0.3)); c.fillRect(0, 0, w, Math.max(3, h * 0.08));
  c.fillStyle = rgba(shadeColor(col, -0.2)); c.fillRect(0, capH - Math.max(3, h * 0.06), w, h);
  if (brand) {
    let s = o.seed >>> 0 || 5;
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < Math.round(w / 9); i++) { c.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.5})`; c.fillRect(r() * w, 4 + r() * (capH - 10), 1.6, 1.6); }
  }
  c.restore();
  c.restore();
  c.lineWidth = 2.5; c.strokeStyle = rgba(shadeColor(soilDark, -0.45)); c.stroke(shape);
  if (on || over) {
    c.save();
    c.shadowColor = over ? 'rgba(255,255,255,0.9)' : rgba(P.trim, 0.9); c.shadowBlur = 10;
    c.lineWidth = 4; c.strokeStyle = over ? '#ffffff' : rgba(P.trim); c.stroke(shape);
    c.restore();
  }
  c.restore();
};

/** The how-to card and the pause and result screens' card: a big white cloud, bumps on its top edge. */
export function cloudCard(c: CanvasRenderingContext2D, w: number, h: number): void {
  // the body and the bumps along its top edge as one shape (low bumps, inside the canvas's room)
  const shape = rounded(0, 0, w, h, 34);
  const n = Math.max(3, Math.round(w / 90));
  for (let i = 0; i < n; i++) {
    const cx = (w * (i + 0.5)) / n, r = Math.min(40, w / n / 2) * (i % 2 ? 0.8 : 1);
    const bump = new Path2D();
    bump.ellipse(cx, 12, r, Math.min(20, r * 0.55), 0, 0, Math.PI * 2);
    shape.addPath(bump);
  }
  c.save();
  c.shadowColor = 'rgba(20,48,90,0.45)'; c.shadowBlur = 18; c.shadowOffsetY = 8;
  c.fillStyle = '#ffffff';
  c.fill(shape);
  c.restore();
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(173,230,255,0.45)');
  c.fillStyle = g; c.fill(rounded(0, 0, w, h, 34));
  c.lineWidth = 3; c.strokeStyle = 'rgba(124,200,239,0.6)'; c.stroke(rounded(6, 6, w - 12, h - 12, 28));
}

const cloudNotes: NotesPainter = (c, w, h) => {
  cloudCard(c, w, h);
  carrot(c, 30, h - 30, 30, -0.7, false);
  carrot(c, w - 30, h - 30, 30, 0.7, true);
};

/** The emblem: a golden carrot leaping off a spring on a grass platform, clouds and speed lines. */
export function jumperEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  // a disc of morning sky with a cloud
  c.save();
  c.beginPath(); c.arc(size / 2, size / 2, 92 * u, 0, Math.PI * 2); c.clip();
  const g = c.createLinearGradient(0, 8 * u, 0, size - 8 * u);
  g.addColorStop(0, rgba(0x3a62b8)); g.addColorStop(0.45, rgba(0x5aa5e0)); g.addColorStop(1, rgba(SKY));
  c.fillStyle = g; c.fillRect(0, 0, size, size);
  for (const [sx, sy] of [[44, 40], [150, 58], [64, 78]]) { c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(sx * u, sy * u, 3 * u, 3 * u); }
  cloud(c, 112 * u, 136 * u, 70 * u, 'rgba(255,255,255,0.85)');
  cloud(c, 18 * u, 112 * u, 50 * u, 'rgba(255,255,255,0.7)');
  c.restore();
  c.lineWidth = 6 * u; c.strokeStyle = '#ffffff'; c.beginPath(); c.arc(size / 2, size / 2, 92 * u, 0, Math.PI * 2); c.stroke();
  // the grass platform with its spring
  const px = 46 * u, py = 150 * u, pw = 108 * u, ph = 34 * u;
  c.save();
  c.shadowColor = 'rgba(20,48,90,0.45)'; c.shadowBlur = 6 * u; c.shadowOffsetY = 3 * u;
  c.fillStyle = rgba(SOIL); c.fill(platformShape(px, py, pw, ph));
  c.restore();
  c.save(); c.clip(platformShape(px, py, pw, ph));
  c.fillStyle = rgba(GRASS); c.fillRect(px, py, pw, ph * 0.42);
  c.fillStyle = rgba(shadeColor(GRASS, 0.3)); c.fillRect(px, py, pw, ph * 0.1);
  c.restore();
  c.lineWidth = 2 * u; c.strokeStyle = rgba(shadeColor(SOIL_DARK, -0.45)); c.stroke(platformShape(px, py, pw, ph));
  spring(c, 100 * u, py + 2 * u, 52 * u);
  // speed lines either side of the leap and the golden carrot flying up, tip first
  c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineCap = 'round'; c.lineWidth = 4 * u;
  for (const [x0, y0, l] of [[70, 96, 30], [130, 96, 30], [84, 112, 18], [116, 112, 18]]) { c.beginPath(); c.moveTo(x0 * u, y0 * u); c.lineTo(x0 * u, (y0 + l) * u); c.stroke(); }
  carrot(c, 100 * u, 62 * u, 72 * u, Math.PI * 0.94, true);
  // a little sparkle at the tip of the leap
  c.fillStyle = '#ffffff';
  c.beginPath(); c.moveTo(136 * u, 22 * u); c.quadraticCurveTo(138 * u, 32 * u, 148 * u, 34 * u); c.quadraticCurveTo(138 * u, 36 * u, 136 * u, 46 * u);
  c.quadraticCurveTo(134 * u, 36 * u, 124 * u, 34 * u); c.quadraticCurveTo(134 * u, 32 * u, 136 * u, 22 * u); c.fill();
}

/** Round the screen: a bank of puffy clouds, a spring in each corner. */
const CLOUDS: BorderStyle = {
  thick: 22,
  inset: 0,
  edge(c, len, thick) {
    c.fillStyle = 'rgba(173,230,255,0.9)';
    c.fillRect(0, 0, len, thick * 0.4);
    for (let x = 0, i = 0; x < len + 30; x += 34, i++) {
      const r = i % 3 === 0 ? thick * 0.72 : thick * 0.55;
      c.beginPath(); c.arc(x, thick * 0.3, r, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, len, thick * 0.3);
    for (let x = 0, i = 0; x < len + 30; x += 34, i++) {
      const r = (i % 3 === 0 ? thick * 0.72 : thick * 0.55) - 3;
      c.beginPath(); c.arc(x, thick * 0.22, r, 0, Math.PI * 2); c.fill();
    }
  },
  corner: {
    size: 58,
    inset: 0,
    draw(c, s) {
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(s * 0.36, s * 0.36, s * 0.36, 0, Math.PI * 2); c.fill();
      c.save();
      c.translate(s * 0.36, s * 0.42);
      spring(c, 0, s * 0.2, s * 0.44);
      c.restore();
    },
  },
};

export const SKY_THEME: MenuTheme = {
  font: GRANDSTANDER,
  fontScale: 0.92,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: GRASS, secondary: ICE, board: 0xffffff, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#b9c8ff', accent: '#ffe066',
    heading: '#e8641a', body: '#1f3a5f', icon: 0xffffff, shade: 0x0d2a4a,
  },
  logo: {
    fill: ['#ffffff', '#fff1a8', '#ffc21a'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#ffffff',
    depth: '#0b2148',
    shadow: 'rgba(13,42,74,0.5)',
    size: 128,
    upper: true,
    lineHeight: 0.92,
    emblem: { draw: jumperEmblem, size: 220, overlap: 0.2 },
  },
  skin: platformPainter,
  frame: { border: CLOUDS, notes: cloudNotes, vignette: 0.42, dim: 0.06 },
  // the HUD chips as little clouds; the pause button a sky-blue puff so its white icon reads
  hud: {
    pad: 10,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      c.save();
      c.shadowColor = 'rgba(20,48,90,0.4)'; c.shadowBlur = 6; c.shadowOffsetY = 3;
      c.fillStyle = w === h ? rgba(ICE) : '#ffffff';
      c.fill(rounded(0, 0, w, h, h / 2));
      c.restore();
      c.fillStyle = w === h ? 'rgba(255,255,255,0.3)' : 'rgba(173,230,255,0.45)';
      c.fillRect(h / 2, h - 7, w - h, 3);
    },
    text: '#1f3a5f', caption: '#e8641a',
  },
  overlays: { lose: '#d9452b', win: '#1f9d55', titles: ['fell', 'ouch'] },
};

