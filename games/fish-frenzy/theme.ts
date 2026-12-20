// Fish Frenzy's menu theme (src/core/menu-theme.ts): a sunny reef in the Kenney fish pack's colours.
// Spicy Rice for the chunky, bubbly title; the orange of the player's fish, the teal of the shallows,
// the deep blue of the reef floor and the cream of its sand. Every button is a glossy fish-scale
// capsule (a dark outline, the face in its colour with rows of scales, a big bubble highlight and a
// trail of little bubbles at the end): PLAY the player's orange, the rest the shallows' teal. The
// switches sit in a sandy trench under the water, a garland of scallop shells and pearls frames the
// screen with a starfish in each corner, the how-to is written on a sand card with ripples of light,
// and the big orange fish chasing a little pink one through the reef stands behind the logo. Every
// piece is painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { SPICY_RICE } from '@core/fonts/spicy-rice';

const ORANGE = 0xf7941d, TEAL = 0x178a9c, DEEP = 0x0b3560, SAND = 0xf3e2b3, NAVY = 0x082440;
const PINK = 0xe58ad8, GREEN = 0x2bb673, GOLD = 0xffd75e;
const INK = '#0a2540';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function capsule(x: number, y: number, w: number, h: number, r = h / 2): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

function bubble(c: CanvasRenderingContext2D, x: number, y: number, r: number, a = 0.8): void {
  c.save();
  c.lineWidth = Math.max(1, r * 0.22);
  c.strokeStyle = `rgba(255,255,255,${a})`;
  c.fillStyle = `rgba(255,255,255,${a * 0.18})`;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = `rgba(255,255,255,${a})`;
  c.beginPath(); c.arc(x - r * 0.35, y - r * 0.35, r * 0.25, 0, Math.PI * 2); c.fill();
  c.restore();
}

/** Rows of fish scales (arcs) across a face, light on top, in the face's darker shade. */
function scales(c: CanvasRenderingContext2D, w: number, h: number, col: number, r: number): void {
  c.save();
  c.lineWidth = Math.max(1.5, r * 0.16);
  c.strokeStyle = rgba(shadeColor(col, -0.28), 0.55);
  for (let row = 0, y = h * 0.42; y < h + r; row++, y += r * 0.9) {
    for (let x = (row % 2) * r - r; x < w + r; x += r * 2) {
      c.beginPath(); c.arc(x, y, r, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
    }
  }
  c.restore();
}

/** A side-on fish (body, tail, fin, eye, an open or shut mouth), `len` long, facing right, centred at (x, y). */
function fish(c: CanvasRenderingContext2D, x: number, y: number, len: number, col: number, open = false): void {
  const u = len / 100;
  c.save();
  c.translate(x, y);
  c.lineJoin = 'round';
  const outline = rgba(shadeColor(col, -0.45));
  // tail
  c.beginPath(); c.moveTo(-34 * u, 0); c.lineTo(-52 * u, -22 * u); c.quadraticCurveTo(-46 * u, 0, -52 * u, 22 * u); c.closePath();
  c.fillStyle = rgba(shadeColor(col, -0.12)); c.fill(); c.lineWidth = 4 * u; c.strokeStyle = outline; c.stroke();
  // dorsal fin
  c.beginPath(); c.moveTo(-16 * u, -22 * u); c.quadraticCurveTo(0, -42 * u, 16 * u, -24 * u); c.closePath();
  c.fillStyle = rgba(shadeColor(col, -0.12)); c.fill(); c.stroke();
  // body
  const body = new Path2D();
  if (open) {
    body.moveTo(46 * u, -10 * u);
    body.quadraticCurveTo(30 * u, -30 * u, 0, -28 * u);
    body.quadraticCurveTo(-36 * u, -24 * u, -38 * u, 0);
    body.quadraticCurveTo(-36 * u, 24 * u, 0, 28 * u);
    body.quadraticCurveTo(30 * u, 30 * u, 46 * u, 10 * u);
    body.lineTo(28 * u, 2 * u);
    body.closePath();
  } else body.ellipse(0, 0, 46 * u, 28 * u, 0, 0, Math.PI * 2);
  const g = c.createLinearGradient(0, -28 * u, 0, 28 * u);
  g.addColorStop(0, rgba(shadeColor(col, 0.3))); g.addColorStop(0.55, rgba(col)); g.addColorStop(1, rgba(shadeColor(col, -0.2)));
  c.fillStyle = g; c.fill(body);
  c.save(); c.clip(body);
  c.fillStyle = 'rgba(255,255,255,0.28)';
  c.beginPath(); c.ellipse(-4 * u, -14 * u, 30 * u, 8 * u, -0.1, 0, Math.PI * 2); c.fill();
  c.restore();
  c.lineWidth = 4 * u; c.strokeStyle = outline; c.stroke(body);
  // side fin and eye
  c.beginPath(); c.moveTo(-2 * u, 4 * u); c.quadraticCurveTo(-18 * u, 12 * u, -6 * u, 18 * u); c.closePath();
  c.fillStyle = rgba(shadeColor(col, -0.18)); c.fill();
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(24 * u, -8 * u, 7 * u, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#10202e'; c.beginPath(); c.arc(26 * u, -8 * u, 4 * u, 0, Math.PI * 2); c.fill();
  c.restore();
}

/** A scallop shell, `s` wide, its hinge at the bottom centre (x, y). */
function shell(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: number): void {
  c.save();
  c.translate(x, y);
  const p = new Path2D();
  p.moveTo(-s * 0.18, 0);
  p.lineTo(-s * 0.5, -s * 0.45);
  p.quadraticCurveTo(0, -s * 1.05, s * 0.5, -s * 0.45);
  p.lineTo(s * 0.18, 0);
  p.closePath();
  c.fillStyle = rgba(col); c.fill(p);
  c.save(); c.clip(p);
  c.strokeStyle = rgba(shadeColor(col, -0.3)); c.lineWidth = Math.max(1, s * 0.06);
  for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(k * s * 0.2, -s * 0.85); c.stroke(); }
  c.restore();
  c.strokeStyle = rgba(shadeColor(col, -0.5)); c.lineWidth = Math.max(1, s * 0.07); c.stroke(p);
  c.fillStyle = rgba(shadeColor(col, -0.25)); c.fillRect(-s * 0.2, -s * 0.06, s * 0.4, s * 0.1);
  c.restore();
}

/** A five-armed starfish with dots, radius `r`, centred at (x, y). */
function starfish(c: CanvasRenderingContext2D, x: number, y: number, r: number, rot = 0): void {
  c.save();
  c.translate(x, y); c.rotate(rot);
  const p = new Path2D();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r * 0.42 : r;
    if (i === 0) p.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); else p.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  p.closePath();
  c.lineJoin = 'round';
  c.fillStyle = '#ff8a4c'; c.fill(p);
  c.lineWidth = Math.max(1.5, r * 0.12); c.strokeStyle = '#a8401c'; c.stroke(p);
  c.fillStyle = '#ffd2a8';
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    for (const k of [0.35, 0.6]) { c.beginPath(); c.arc(Math.cos(a) * r * k, Math.sin(a) * r * k, r * 0.07, 0, Math.PI * 2); c.fill(); }
  }
  c.restore();
}

/** Seaweed blades swaying up from (x, y). */
function weed(c: CanvasRenderingContext2D, x: number, y: number, h: number, col: number, lean = 1): void {
  c.save();
  c.lineCap = 'round';
  c.strokeStyle = rgba(col); c.lineWidth = Math.max(2, h * 0.14);
  for (const [dx, k] of [[-h * 0.16, 0.8], [0, 1], [h * 0.16, 0.65]] as const) {
    c.beginPath(); c.moveTo(x + dx, y);
    c.bezierCurveTo(x + dx + lean * h * 0.25, y - h * k * 0.35, x + dx - lean * h * 0.2, y - h * k * 0.65, x + dx + lean * h * 0.08, y - h * k);
    c.stroke();
  }
  c.restore();
}

/**
 * The skin. A button or plate is a glossy fish-scale capsule: a dark outline, the face in its colour
 * from light to dark with rows of scales, a big bubble highlight on top and a trail of bubbles at its
 * right end (wide buttons). Hover glows sea-white, a press sinks it, the chosen switch segment wears
 * a gold rim, a disabled one is grey-blue. A knob is one big bubble. The track is a sandy trench under
 * the water; the board a panel of deep water with rays of light. The plate under the Ayvago logo is
 * the deep reef blue, so its white letters read.
 */
const scalePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'track') {
    const outer = capsule(0, 0, w, h);
    c.fillStyle = rgba(NAVY); c.fill(outer);
    c.save(); c.clip(outer);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(0x0a3d66)); g.addColorStop(0.62, rgba(0x125582)); g.addColorStop(0.63, rgba(0xc9b27a)); g.addColorStop(1, rgba(0xe3cf98));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, 0, w, 5);
    let s = o.seed >>> 0;
    const rnd = () => { s = (s * 16807) % 2147483647 || 1; return s / 2147483647; };
    for (let i = 0; i < w / 18; i++) {
      c.fillStyle = rnd() < 0.5 ? 'rgba(150,120,70,0.6)' : 'rgba(255,250,230,0.6)';
      c.beginPath(); c.arc(rnd() * w, h * 0.7 + rnd() * h * 0.25, 1.2 + rnd() * 1.8, 0, Math.PI * 2); c.fill();
    }
    c.restore();
    c.lineWidth = 3; c.strokeStyle = rgba(NAVY); c.stroke(capsule(1.5, 1.5, w - 3, h - 3));
    return;
  }
  if (kind === 'board') {
    const outer = capsule(0, 0, w, h, Math.min(22, h / 2));
    c.save();
    c.shadowColor = 'rgba(2,14,30,0.6)'; c.shadowBlur = 16; c.shadowOffsetY = 6;
    c.fillStyle = rgba(NAVY); c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(0x1f7fb0)); g.addColorStop(1, rgba(DEEP));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.07)';
    for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(w * (0.1 + i * 0.25), 0); c.lineTo(w * (0.18 + i * 0.25), 0); c.lineTo(w * (0.32 + i * 0.25), h); c.lineTo(w * (0.2 + i * 0.25), h); c.fill(); }
    bubble(c, w - 18, h * 0.3, 5, 0.6); bubble(c, w - 30, h * 0.62, 3.5, 0.5);
    c.restore();
    c.lineWidth = 3; c.strokeStyle = rgba(NAVY); c.stroke(capsule(1.5, 1.5, w - 3, h - 3, Math.min(20, h / 2)));
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(160,230,255,0.35)'; c.stroke(capsule(4, 4, w - 8, h - 8, Math.min(18, h / 2)));
    return;
  }
  const col = off ? 0x7f93a3 : kind === 'plate' && o.color === P.board ? DEEP : o.color;
  c.save();
  if (down) { c.translate(w * 0.02, h * 0.08); c.scale(0.96, 0.88); }
  if (kind === 'round') {
    const r = Math.min(w, h) / 2;
    c.save();
    c.shadowColor = over ? 'rgba(200,245,255,0.95)' : 'rgba(2,14,30,0.55)'; c.shadowBlur = over ? 18 : 8; c.shadowOffsetY = down ? 1 : 4;
    c.fillStyle = INK; c.beginPath(); c.arc(w / 2, h / 2, r, 0, Math.PI * 2); c.fill();
    c.restore();
    const g = c.createRadialGradient(w / 2 - r * 0.3, h / 2 - r * 0.35, r * 0.1, w / 2, h / 2, r);
    g.addColorStop(0, rgba(shadeColor(col, 0.45))); g.addColorStop(0.7, rgba(col)); g.addColorStop(1, rgba(shadeColor(col, -0.3)));
    c.fillStyle = g; c.beginPath(); c.arc(w / 2, h / 2, r - 3, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.ellipse(w / 2 - r * 0.3, h / 2 - r * 0.42, r * 0.32, r * 0.18, -0.5, 0, Math.PI * 2); c.fill();
    if (on || over) { c.lineWidth = 3; c.strokeStyle = over ? '#ffffff' : rgba(P.trim); c.beginPath(); c.arc(w / 2, h / 2, r - 1.5, 0, Math.PI * 2); c.stroke(); }
    c.restore();
    return;
  }
  const outer = capsule(0, 0, w, h);
  c.save();
  c.shadowColor = over ? 'rgba(200,245,255,0.95)' : 'rgba(2,14,30,0.55)';
  c.shadowBlur = down ? 4 : over ? 22 : 10;
  c.shadowOffsetY = down ? 1 : 6;
  c.fillStyle = INK; c.fill(outer);
  c.restore();
  const f = Math.max(3, Math.min(5, Math.round(h * 0.07)));
  const face = capsule(f, f, w - f * 2, h - f * 2);
  const g = c.createLinearGradient(0, f, 0, h - f);
  g.addColorStop(0, rgba(shadeColor(col, 0.28))); g.addColorStop(0.5, rgba(col)); g.addColorStop(1, rgba(shadeColor(col, -0.25)));
  c.fillStyle = g; c.fill(face);
  c.save(); c.clip(face);
  if (!off) scales(c, w, h, col, Math.max(7, h * 0.16));
  // the big bubble highlight across the top
  c.fillStyle = 'rgba(255,255,255,0.32)';
  c.beginPath(); c.ellipse(w * 0.42, f + h * 0.17, w * 0.38, h * 0.13, 0, 0, Math.PI * 2); c.fill();
  c.restore();
  if (!off && kind === 'button' && w >= 180) {
    // a trail of bubbles rising at the right end
    const r = Math.max(3, h * 0.07);
    bubble(c, w - h * 0.32, h * 0.66, r * 1.3, 0.75);
    bubble(c, w - h * 0.5, h * 0.4, r, 0.65);
    bubble(c, w - h * 0.3, h * 0.26, r * 0.7, 0.55);
  }
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,0.35)'; c.stroke(capsule(f + 1.5, f + 1.5, w - f * 2 - 3, h - f * 2 - 3));
  if (on || over) {
    c.save();
    c.shadowColor = over ? 'rgba(200,245,255,0.95)' : rgba(P.trim, 0.95); c.shadowBlur = 8;
    c.lineWidth = 4; c.strokeStyle = over ? '#ffffff' : rgba(P.trim); c.stroke(capsule(1.5, 1.5, w - 3, h - 3));
    c.restore();
  }
  c.restore();
};

/** The how-to card: a sand card with ripples of light, a shell, a seaweed tuft and bubbles, in a teal rim. */
const sandCard: NotesPainter = (c, w, h) => {
  const outer = capsule(0, 0, w, h, 22);
  c.save();
  c.shadowColor = 'rgba(2,14,30,0.6)'; c.shadowBlur = 18; c.shadowOffsetY = 8;
  c.fillStyle = rgba(TEAL); c.fill(outer);
  c.restore();
  c.lineWidth = 3; c.strokeStyle = INK; c.stroke(outer);
  const pad = 8;
  const inner = capsule(pad, pad, w - pad * 2, h - pad * 2, 15);
  c.save(); c.clip(inner);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#fbf1d3'); g.addColorStop(1, rgba(SAND));
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  // ripples of light on the sand
  c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 2;
  for (let y = 26; y < h; y += 34) {
    c.beginPath();
    for (let x = 0; x <= w; x += 8) c.lineTo(x, y + Math.sin(x / 34 + y) * 5);
    c.stroke();
  }
  c.strokeStyle = 'rgba(200,170,110,0.35)'; c.lineWidth = 1.5;
  for (let y = 40; y < h; y += 34) {
    c.beginPath();
    for (let x = 0; x <= w; x += 8) c.lineTo(x, y + Math.sin(x / 40 + y * 0.7) * 4);
    c.stroke();
  }
  weed(c, w - 26, h - pad, Math.min(46, h * 0.3), GREEN, -1);
  weed(c, 22, h - pad, Math.min(36, h * 0.24), PINK, 1);
  c.restore();
  c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.6)'; c.stroke(capsule(pad + 2, pad + 2, w - pad * 2 - 4, h - pad * 2 - 4, 13));
  shell(c, w - 26, 34, 26, 0xffc7b8);
  bubble(c, 26, 24, 6, 0.9); bubble(c, 40, 36, 4, 0.8);
};

/** Round the screen: a twine garland of scallop shells and pearls, a starfish in each corner. */
const SHELL_BORDER: BorderStyle = {
  thick: 20,
  inset: 4,
  edge(c, len, thick) {
    c.strokeStyle = '#7a5a2e'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(0, 6); c.lineTo(len, 6); c.stroke();
    c.strokeStyle = '#d8b878'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(0, 5.5); c.lineTo(len, 5.5); c.stroke();
    const cols = [0xffc7b8, 0xfff1d6, 0xf7b267];
    for (let x = 14, k = 0; x < len - 10; x += 26, k++) {
      if (k % 2) {
        c.fillStyle = '#fdf8ee'; c.beginPath(); c.arc(x, 8, 4, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(80,60,40,0.6)'; c.lineWidth = 1; c.stroke();
        c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x - 1.2, 6.8, 1.3, 0, Math.PI * 2); c.fill();
      } else {
        c.save(); c.translate(x, 4); c.scale(1, -1);
        shell(c, 0, 0, thick - 4, cols[(k / 2) % cols.length]);
        c.restore();
      }
    }
  },
  corner: {
    size: 52,
    inset: 2,
    draw(c, s) {
      c.save();
      c.shadowColor = 'rgba(2,14,30,0.5)'; c.shadowBlur = 5; c.shadowOffsetY = 2;
      starfish(c, s * 0.48, s * 0.48, s * 0.44, 0.2);
      c.restore();
    },
  },
};

/** The emblem: the big orange fish, mouth open, chasing a little pink one through the reef. */
export function reefEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  c.save();
  c.beginPath(); c.arc(0, 0, 46 * u, 0, Math.PI * 2); c.clip();
  const g = c.createLinearGradient(0, -46 * u, 0, 46 * u);
  g.addColorStop(0, '#7fd6f5'); g.addColorStop(0.55, '#2a8fcb'); g.addColorStop(1, '#0b3560');
  c.fillStyle = g; c.fillRect(-46 * u, -46 * u, 92 * u, 92 * u);
  c.fillStyle = 'rgba(255,255,255,0.12)';
  for (const x of [-30, -6, 18]) { c.beginPath(); c.moveTo(x * u, -46 * u); c.lineTo((x + 9) * u, -46 * u); c.lineTo((x + 24) * u, 46 * u); c.lineTo((x + 12) * u, 46 * u); c.fill(); }
  // sand and weed
  c.fillStyle = rgba(SAND); c.beginPath(); c.ellipse(0, 52 * u, 60 * u, 18 * u, 0, 0, Math.PI * 2); c.fill();
  weed(c, -30 * u, 40 * u, 22 * u, GREEN, 1);
  weed(c, 28 * u, 40 * u, 18 * u, PINK, -1);
  shell(c, 8 * u, 40 * u, 9 * u, 0xffc7b8);
  c.restore();
  c.lineWidth = 3 * u; c.strokeStyle = 'rgba(255,255,255,0.8)';
  c.beginPath(); c.arc(0, 0, 46 * u, 0, Math.PI * 2); c.stroke();
  // the little pink fish fleeing, the big orange fish after it, bubbles between
  fish(c, 30 * u, -14 * u, 26 * u, PINK);
  bubble(c, 14 * u, -26 * u, 3 * u); bubble(c, 20 * u, -34 * u, 2 * u);
  fish(c, -6 * u, 6 * u, 62 * u, ORANGE, true);
  c.restore();
}

/**
 * The HUD chips: a capsule of the reef's deep water in the buttons' dark outline, lighter at the
 * top with a band of sunlight, a white hairline inside and a little trail of bubbles in the right
 * end. The pause button is a big bubble of the same water, like the menu's knobs.
 */
export const HUD_SKIN: HudSkin = {
  pad: 10,
  font: SPICY_RICE,
  weight: '400',
  text: '#ffffff',
  caption: '#ffd75e',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const square = w <= h + 1;
    if (square) {
      const r = h / 2, x = w / 2, y = h / 2;
      c.save();
      c.shadowColor = 'rgba(2,14,30,0.55)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
      c.fillStyle = INK; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
      c.restore();
      const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
      g.addColorStop(0, rgba(0x2a9ad0)); g.addColorStop(0.7, rgba(0x135a8c)); g.addColorStop(1, rgba(DEEP));
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r - 3, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(x - r * 0.32, y - r * 0.5, r * 0.26, r * 0.13, -0.5, 0, Math.PI * 2); c.fill();
      c.lineWidth = 1.5; c.strokeStyle = 'rgba(160,230,255,0.4)'; c.beginPath(); c.arc(x, y, r - 5, 0, Math.PI * 2); c.stroke();
      c.restore();
      return;
    }
    const outer = capsule(0, 0, w, h);
    c.save();
    c.shadowColor = 'rgba(2,14,30,0.55)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = INK; c.fill(outer);
    c.restore();
    const f = 3;
    const face = capsule(f, f, w - f * 2, h - f * 2);
    const g = c.createLinearGradient(0, f, 0, h - f);
    g.addColorStop(0, rgba(0x1f7fb0)); g.addColorStop(0.55, rgba(0x125582)); g.addColorStop(1, rgba(DEEP));
    c.fillStyle = g; c.fill(face);
    c.save(); c.clip(face);
    c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(0, f, w, h * 0.22);
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(160,230,255,0.45)'; c.stroke(capsule(f + 1.5, f + 1.5, w - f * 2 - 3, h - f * 2 - 3));
    const r = Math.max(1.8, Math.min(2.8, h * 0.065));
    bubble(c, w - 8, h * 0.64, r, 0.75);
    bubble(c, w - 10.5, h * 0.34, r * 0.7, 0.6);
    c.restore();
  },
};

export const REEF_THEME: MenuTheme = {
  font: SPICY_RICE,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: ORANGE, secondary: TEAL, board: DEEP, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#bfe6f5', accent: '#ffd75e',
    heading: '#0d5f86', body: '#1d3346', icon: 0xffffff, shade: NAVY,
  },
  logo: {
    fill: ['#fff7cc', '#ffc93a', '#f7801d'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#7fe0ff',
    depth: '#0b3560',
    shadow: 'rgba(2,14,30,0.55)',
    size: 128,
    lineHeight: 0.92,
    emblem: { draw: reefEmblem, size: 230, overlap: 0.26 },
  },
  skin: scalePainter,
  frame: { border: SHELL_BORDER, notes: sandCard, vignette: 0.45, dim: 0.1 },
  overlays: { lose: '#c2311f', win: '#1e7d4f', titles: ['eaten'] },
  hud: HUD_SKIN,
};
