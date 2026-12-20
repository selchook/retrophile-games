// Color Wheel's menu theme (src/core/menu-theme.ts): Bungee, the wheel at the centre of a storm of
// dots. Every button is a segment cut from the wheel's band: a flat, bold face in its colour that
// curves like the ring, a white highlight arc along its outer edge, a heavy dark outline and the
// colour's symbol at both ends (PLAY is the green diamond segment, the rest the purple plus one); a
// press drops it towards the centre. The track is the dark core, the board a purple-tinted slice of the
// turning rays, rimmed purple and lit green along its top. Round the screen, dots in the ring's colours ride their faint guide lines in towards the
// middle, with a little five-colour wheel in each corner; the how-to is written on a purple-tinted card
// lit by rays from its top edge, where a ring segment sits, and the emblem is the wheel itself with
// dots flying in from every side. Everything is painted once on a canvas under the Ayvago intro.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { BUNGEE } from '@core/fonts/bungee';
import { PALETTE } from './symbols';

const RED = PALETTE[0], BLUE = PALETTE[1], YELLOW = PALETTE[2], GREEN = PALETTE[3], PURPLE = PALETTE[4];
const DEEP = 0x15112a, CORE = 0x1c1830, CARD = 0x2a1a4e;
const INK = '#0c0a18';
const TAU = Math.PI * 2;

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** One of the game's symbols, white with a dark rim. */
function symbol(c: CanvasRenderingContext2D, id: number, x: number, y: number, r: number, a = 1): void {
  const p = new Path2D();
  switch (id) {
    case 0: p.arc(x, y, r, 0, TAU); break;
    case 1: p.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7); break;
    case 2: p.moveTo(x, y - r * 1.05); p.lineTo(x + r * 1.05, y + r * 0.8); p.lineTo(x - r * 1.05, y + r * 0.8); p.closePath(); break;
    case 3: p.moveTo(x, y - r * 1.15); p.lineTo(x + r * 0.9, y); p.lineTo(x, y + r * 1.15); p.lineTo(x - r * 0.9, y); p.closePath(); break;
    default: {
      const w = r * 0.4;
      const pts = [[-w, -r], [w, -r], [w, -w], [r, -w], [r, w], [w, w], [w, r], [-w, r], [-w, w], [-r, w], [-r, -w], [-w, -w]];
      pts.forEach(([px, py], i) => (i ? p.lineTo(x + px, y + py) : p.moveTo(x + px, y + py)));
      p.closePath();
    }
  }
  c.save();
  c.globalAlpha = a; c.lineJoin = 'round';
  c.lineWidth = Math.max(1.5, r * 0.3); c.strokeStyle = 'rgba(0,0,0,0.7)'; c.stroke(p);
  c.fillStyle = '#ffffff'; c.fill(p);
  c.restore();
}

/** A dot as it flies in: its colour, a white rim, a highlight and its symbol. */
function dot(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: number, sym: number): void {
  c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.arc(x, y + r * 0.15, r * 1.12, 0, TAU); c.fill();
  c.fillStyle = rgba(col); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.lineWidth = Math.max(1.5, r * 0.16); c.strokeStyle = 'rgba(255,255,255,0.92)'; c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(x - r * 0.3, y - r * 0.35, r * 0.27, 0, TAU); c.fill();
  symbol(c, sym, x, y, r * 0.42);
}

/** The wheel: n segments of the band in the ring's colours, the dark core, white highlight arcs. */
function wheel(c: CanvasRenderingContext2D, x: number, y: number, r: number, n: number, rot = 0, syms = false): void {
  const band = r * 0.4, mid = r - band / 2;
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.arc(x, y + r * 0.06, r + r * 0.05, 0, TAU); c.fill();
  for (let i = 0; i < n; i++) {
    const a0 = rot + (i * TAU) / n + 0.02, a1 = rot + ((i + 1) * TAU) / n - 0.02;
    c.strokeStyle = rgba(PALETTE[i]); c.lineWidth = band;
    c.beginPath(); c.arc(x, y, mid, a0, a1); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.3)'; c.lineWidth = band * 0.12;
    c.beginPath(); c.arc(x, y, r - band * 0.14, a0, a1); c.stroke();
    if (syms) {
      const am = (a0 + a1) / 2;
      symbol(c, i, x + Math.cos(am) * mid, y + Math.sin(am) * mid, band * 0.22);
    }
  }
  c.lineWidth = Math.max(1, r * 0.035); c.strokeStyle = 'rgba(0,0,0,0.6)';
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
  c.beginPath(); c.arc(x, y, r - band, 0, TAU); c.stroke();
  c.fillStyle = rgba(CORE); c.beginPath(); c.arc(x, y, r - band - r * 0.05, 0, TAU); c.fill();
  c.lineWidth = Math.max(1, r * 0.03); c.strokeStyle = 'rgba(255,255,255,0.25)'; c.stroke();
  c.restore();
}

/** A band segment w x h: its outer edge bulges up like the ring's, its inner edge follows it. */
function segment(w: number, h: number, dy = 0): Path2D {
  const b = Math.min(h * 0.16, w * 0.06);
  const p = new Path2D();
  const r = Math.min(10, h * 0.2);
  p.moveTo(r, b + dy);
  p.quadraticCurveTo(w / 2, -b + dy, w - r, b + dy);
  p.quadraticCurveTo(w, b + dy, w, b + r + dy);
  p.lineTo(w, h - r + dy);
  p.quadraticCurveTo(w, h + dy, w - r, h + dy);
  p.quadraticCurveTo(w / 2, h - 2 * b + dy, r, h + dy);
  p.quadraticCurveTo(0, h + dy, 0, h - r + dy);
  p.lineTo(0, b + r + dy);
  p.quadraticCurveTo(0, b + dy, r, b + dy);
  p.closePath();
  return p;
}

/**
 * The wheel segment: a flat bold face in the piece's colour curved like the ring's band, the white
 * highlight arc along its outer edge, a heavy dark outline and symbol studs. Hover glows gold, a
 * press drops it a little, the chosen switch segment flashes white like a matched segment.
 */
const segmentPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    const body = rounded(0, 0, w, h, sunk ? h / 2 : 24);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = sunk ? 4 : 16; c.shadowOffsetY = sunk ? 1 : 6;
    if (sunk) { c.fillStyle = rgba(0x0c0a18, 0.95); c.fill(body); } else {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, rgba(shadeColor(CARD, 0.12), 0.96)); g.addColorStop(1, rgba(shadeColor(CARD, -0.35), 0.96));
      c.fillStyle = g; c.fill(body);
    }
    c.restore();
    if (!sunk) {
      // a slice of the turning rays
      c.save(); c.clip(body);
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 + (i - 3.5) * 0.28;
        c.fillStyle = rgba(PALETTE[i % 5], 0.07);
        c.beginPath(); c.moveTo(w / 2, h * 1.6); c.arc(w / 2, h * 1.6, Math.max(w, h) * 2, a - 0.07, a + 0.07); c.closePath(); c.fill();
      }
      c.restore();
    }
    c.lineWidth = 3; c.strokeStyle = sunk ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.6)'; c.stroke(body);
    if (!sunk) {
      // the card's trim: a purple band inside the outline, lit green along the top like a matched segment
      c.lineWidth = 3; c.strokeStyle = rgba(PURPLE, 0.75); c.stroke(rounded(3.5, 3.5, w - 7, h - 7, 21));
      c.save(); c.clip(body);
      const lit = c.createLinearGradient(0, 0, w, 0);
      lit.addColorStop(0, rgba(GREEN, 0)); lit.addColorStop(0.5, rgba(GREEN, 0.9)); lit.addColorStop(1, rgba(GREEN, 0));
      c.fillStyle = lit; c.fillRect(24, 3, w - 48, 4);
      c.restore();
    }
    return;
  }
  const col = off ? 0x4a4466 : on ? 0xffffff : o.color;
  if (kind === 'round') {
    const r = Math.min(w, h) / 2 - 2;
    c.save();
    c.translate(0, down ? 3 : 0);
    if (over) { c.shadowColor = rgba(P.trim, 0.9); c.shadowBlur = 16; }
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.arc(w / 2, h / 2 + 4, r, 0, TAU); c.fill();
    c.fillStyle = rgba(col); c.beginPath(); c.arc(w / 2, h / 2, r, 0, TAU); c.fill();
    c.restore();
    c.lineWidth = 3.5; c.strokeStyle = INK; c.beginPath(); c.arc(w / 2, h / 2 + (down ? 3 : 0), r, 0, TAU); c.stroke();
    return;
  }
  const dy = down ? 4 : 0;
  // the shadow it casts
  c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill(segment(w, h, 6));
  const body = segment(w, h, dy);
  if (over) { c.save(); c.shadowColor = rgba(P.trim, 0.95); c.shadowBlur = 20; c.fillStyle = rgba(col); c.fill(body); c.restore(); }
  c.fillStyle = rgba(col); c.fill(body);
  c.save(); c.clip(body);
  // the darker inner half and the white highlight arc along the outer edge, as on the ring
  c.fillStyle = rgba(shadeColor(col, -0.14)); c.fillRect(0, dy + h * 0.62, w, h);
  if (!off) {
    const b = Math.min(h * 0.16, w * 0.06);
    c.strokeStyle = 'rgba(255,255,255,0.32)'; c.lineWidth = Math.max(3, h * 0.08);
    c.beginPath(); c.moveTo(8, b + h * 0.14 + dy); c.quadraticCurveTo(w / 2, -b + h * 0.14 + dy, w - 8, b + h * 0.14 + dy); c.stroke();
  }
  c.restore();
  c.lineJoin = 'round';
  c.lineWidth = 4; c.strokeStyle = on ? rgba(P.trim) : INK; c.stroke(body);
  if (!off && w >= 200) {
    const id = Math.max(0, PALETTE.indexOf(o.color));
    const r = Math.min(10, h * 0.13);
    for (const x of [r + 18, w - r - 18]) symbol(c, on ? 0 : id, x, h / 2 + dy + 2, r, on ? 0.3 : 0.95);
  }
};

/**
 * The how-to card: a dark card lit by rays fanning down from its top edge, where a segment of the
 * ring sits, with the five colours along its foot.
 */
const rayCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 24);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.65)'; c.shadowBlur = 18; c.shadowOffsetY = 6;
  c.fillStyle = rgba(CARD, 0.8); c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  for (let i = 0; i < 11; i++) {
    const a = Math.PI / 2 + (i - 5) * 0.2;
    c.fillStyle = rgba(PALETTE[i % 5], 0.07);
    c.beginPath(); c.moveTo(w / 2, -20); c.arc(w / 2, -20, Math.max(w, h) * 1.4, a - 0.06, a + 0.06); c.closePath(); c.fill();
  }
  const cols = [RED, BLUE, YELLOW, GREEN, PURPLE];
  const segW = (w - 80) / cols.length;
  cols.forEach((col, i) => { c.fillStyle = rgba(col); c.fill(rounded(40 + i * segW + 3, h - 10, segW - 6, 6, 3)); });
  c.restore();
  c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,0.65)'; c.stroke(shape);
  c.lineWidth = 2.5; c.strokeStyle = rgba(PURPLE, 0.7); c.stroke(rounded(4, 4, w - 8, h - 8, 20));
  // a segment of the ring on the top edge, its colours meeting there
  const R = 70, cx = w / 2, cy = 52;
  [RED, BLUE, YELLOW].forEach((col, i) => {
    const a0 = -Math.PI / 2 - 0.5 + i * 0.34, a1 = a0 + 0.32;
    c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 22;
    c.beginPath(); c.arc(cx, cy, R, a0, a1); c.stroke();
    c.strokeStyle = rgba(col); c.lineWidth = 17;
    c.beginPath(); c.arc(cx, cy, R, a0 + 0.012, a1 - 0.012); c.stroke();
  });
};

/** Round the screen: dots riding their guide lines in; a little five-colour wheel in each corner. */
const DOTS_BORDER: BorderStyle = {
  thick: 22,
  inset: 4,
  edge(c, len, thick) {
    const y = thick / 2;
    c.save();
    c.setLineDash([6, 10]); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.22)';
    c.beginPath(); c.moveTo(40, y); c.lineTo(len - 40, y); c.stroke();
    c.restore();
    const n = Math.max(2, Math.round(len / 170));
    for (let i = 0; i < n; i++) {
      const x = 60 + ((len - 120) * (i + 0.5)) / n;
      dot(c, x, y, thick * 0.36, PALETTE[i % 5], i % 5);
    }
  },
  corner: {
    size: 50,
    inset: 2,
    draw(c, s) { wheel(c, s / 2, s / 2, s * 0.42, 5, -Math.PI / 2); },
  },
};

/** The emblem: the wheel with its symbols, dots flying in on their guide lines, a gold x2 core. */
export function wheelEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  // rays turning behind it
  for (let i = 0; i < 10; i++) {
    const a = (i * TAU) / 10;
    c.fillStyle = rgba(PALETTE[i % 5], 0.12);
    c.beginPath(); c.moveTo(50 * u, 52 * u); c.arc(50 * u, 52 * u, 50 * u, a, a + 0.28); c.closePath(); c.fill();
  }
  // the dots on their guides
  const flying: Array<[number, number, number]> = [[-2.6, 44, 0], [-0.5, 44, 1], [2.3, 42, 3]];
  for (const [a, d, k] of flying) {
    const x = 50 * u + Math.cos(a) * d * u, y = 52 * u + Math.sin(a) * d * u;
    c.strokeStyle = rgba(PALETTE[k], 0.45); c.lineWidth = 1.5 * u;
    c.beginPath(); c.moveTo(50 * u + Math.cos(a) * 31 * u, 52 * u + Math.sin(a) * 31 * u); c.lineTo(x, y); c.stroke();
    dot(c, x, y, 6.5 * u, PALETTE[k], k);
  }
  wheel(c, 50 * u, 52 * u, 28 * u, 5, -Math.PI / 2, true);
  c.font = `${11 * u}px "${BUNGEE}", sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineWidth = 2.5 * u; c.strokeStyle = INK; c.strokeText('x2', 50 * u, 53 * u);
  c.fillStyle = '#ffd23f'; c.fillText('x2', 50 * u, 53 * u);
  c.restore();
}

/**
 * The HUD chips: a slice of the wheel's dark core under a heavy ink outline, the purple trim band of
 * the cards inside it, a white highlight along the top like the band's and a coloured dot of the
 * ring in each end cap (red on the left, blue on the right). The pause button is a little round
 * hub of the same core with the five colours round its rim.
 */
export const HUD_SKIN: HudSkin = {
  // a caps-only face: readouts upper-cased in the current language (Turkish i → İ)
  upper: true,
  pad: 10,
  font: BUNGEE,
  weight: '400',
  text: '#ffffff',
  caption: '#ffd23f',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const square = w <= h + 1;
    if (square) {
      const r = h / 2, x = w / 2, y = h / 2;
      c.save();
      c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
      c.fillStyle = INK; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      c.restore();
      // the five colours of the ring round the hub
      for (let i = 0; i < 5; i++) {
        const a0 = -Math.PI / 2 + (i * TAU) / 5 + 0.05, a1 = -Math.PI / 2 + ((i + 1) * TAU) / 5 - 0.05;
        c.strokeStyle = rgba(PALETTE[i]); c.lineWidth = r * 0.2;
        c.beginPath(); c.arc(x, y, r * 0.86, a0, a1); c.stroke();
      }
      const g = c.createLinearGradient(0, y - r, 0, y + r);
      g.addColorStop(0, rgba(shadeColor(CORE, 0.18))); g.addColorStop(1, rgba(shadeColor(CORE, -0.3)));
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 0.72, 0, TAU); c.fill();
      c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,0.25)'; c.stroke();
      c.restore();
      return;
    }
    const rad = Math.min(h / 2, 16);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = INK; c.fill(rounded(0, 0, w, h, rad));
    c.restore();
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(shadeColor(CARD, 0.05), 0.97)); g.addColorStop(1, rgba(shadeColor(CORE, -0.25), 0.97));
    c.fillStyle = g; c.fill(rounded(3, 3, w - 6, h - 6, rad - 3));
    // the purple trim band and the band's white highlight along the top
    c.lineWidth = 2; c.strokeStyle = rgba(PURPLE, 0.8); c.stroke(rounded(4.5, 4.5, w - 9, h - 9, rad - 4.5));
    c.fillStyle = 'rgba(255,255,255,0.2)'; c.fillRect(rad, 7, w - rad * 2, 2);
    // a dot of the ring in each end cap
    const dr = Math.min(3.6, h * 0.08);
    c.fillStyle = rgba(RED); c.beginPath(); c.arc(9.5, h / 2, dr, 0, TAU); c.fill();
    c.fillStyle = rgba(BLUE); c.beginPath(); c.arc(w - 9.5, h / 2, dr, 0, TAU); c.fill();
    c.restore();
  },
};

export const WHEEL_THEME: MenuTheme = {
  font: BUNGEE,
  fontScale: 0.92,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: 'upper',
  palette: {
    primary: GREEN, secondary: PURPLE, board: CARD, trim: 0xffd23f,
    label: '#ffffff', labelStroke: INK, muted: '#a69fc4', accent: '#ffd23f',
    heading: '#ffd23f', body: '#efeaff', icon: 0xffffff, shade: DEEP,
  },
  logo: {
    fill: ['#ffffff', '#d4ffd9', '#5fe07e', '#24944a'],
    outline: INK,
    outlineWidth: 0.11,
    rim: rgba(PURPLE),
    depth: '#3a1d6e',
    shadow: 'rgba(0,0,0,0.6)',
    size: 118,
    lineHeight: 0.95,
    emblem: { draw: wheelEmblem, size: 240, overlap: 0.22 },
  },
  skin: segmentPainter,
  frame: { border: DOTS_BORDER, notes: rayCard, vignette: 0.45, dim: 0.2 },
  overlays: { lose: '#ff7a7a', win: '#7dff9a', titles: ['wrong'] },
  hud: HUD_SKIN,
};
