// Color Gate's menu theme (src/core/menu-theme.ts): Righteous, neon rings in a violet night.
// Every button is a neon gate: a dark glass pill whose rim is a glowing tube in the piece's colour
// (PLAY's tube runs through all four gate colours like a ring, the rest glow purple), a thin white
// highlight inside the tube and a soft halo. The track is a dark glass slot, the board a pane of the
// night with faint stars. Round the screen runs a neon tube in the four colours, broken into arcs
// like a ring, with a colour-switcher orb in each corner; the how-to is written on a night-glass
// card with a ring's arc rising behind the text and a star on its top edge; the emblem is the
// spinning four-colour ring with the ball hopping through it and a star above. Everything is
// painted once on a canvas under the Ayvago intro.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { RIGHTEOUS } from '@core/fonts/righteous';
import { PALETTE } from './gates';

const [CYAN, MAGENTA, YELLOW, PURPLE] = PALETTE;
const NIGHT = 0x0b0820, VIOLET = 0x1a1036;
const INK = '#0b0820';
const TAU = Math.PI * 2;

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A neon stroke: a wide soft glow, the solid tube and a thin bright core. */
function neon(c: CanvasRenderingContext2D, path: Path2D, col: number | CanvasGradient, width: number, a = 1): void {
  const style = typeof col === 'number' ? rgba(col) : col;
  c.save();
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.globalAlpha = a;
  c.shadowColor = typeof col === 'number' ? rgba(col, 0.95) : 'rgba(255,255,255,0.6)';
  c.shadowBlur = width * 1.6;
  c.strokeStyle = style; c.lineWidth = width; c.stroke(path);
  c.shadowBlur = 0;
  c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = Math.max(1, width * 0.28); c.stroke(path);
  c.restore();
}

/** A gradient running round a w x h pill through the four gate colours (the ring's order). */
function ringGradient(c: CanvasRenderingContext2D, w: number, h: number): CanvasGradient {
  const g = c.createConicGradient(-Math.PI / 4, w / 2, h / 2);
  const cols = [CYAN, MAGENTA, YELLOW, PURPLE];
  cols.forEach((col, i) => {
    g.addColorStop(i / 4 + 0.005, rgba(col));
    g.addColorStop((i + 1) / 4 - 0.005, rgba(col));
  });
  g.addColorStop(1, rgba(CYAN));
  return g;
}

/** The colour switcher: a glossy orb split in four with a white rim. */
function orb(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.save();
  c.shadowColor = 'rgba(255,255,255,0.5)'; c.shadowBlur = r * 0.6;
  PALETTE.forEach((col, i) => {
    c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, (i * TAU) / 4, ((i + 1) * TAU) / 4); c.closePath();
    c.fillStyle = rgba(col); c.fill();
  });
  c.restore();
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.05, x, y, r);
  g.addColorStop(0, 'rgba(255,255,255,0.75)'); g.addColorStop(0.4, 'rgba(255,255,255,0.1)'); g.addColorStop(1, 'rgba(0,0,0,0.35)');
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = g; c.fill();
  c.lineWidth = Math.max(1.5, r * 0.1); c.strokeStyle = '#ffffff'; c.stroke();
}

/** The gold five-point star the gates carry. */
function star(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const p = new Path2D();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    if (i) p.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else p.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  p.closePath();
  c.save();
  c.shadowColor = 'rgba(255,210,63,0.9)'; c.shadowBlur = r * 0.8;
  const g = c.createLinearGradient(0, y - r, 0, y + r);
  g.addColorStop(0, '#fff3a6'); g.addColorStop(0.5, '#ffd23f'); g.addColorStop(1, '#f39a1a');
  c.fillStyle = g; c.fill(p);
  c.restore();
  c.lineJoin = 'round'; c.lineWidth = Math.max(1.2, r * 0.12); c.strokeStyle = '#a8560c'; c.stroke(p);
}

/** The glossy ball, in a colour. */
function ball(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: number): void {
  c.save();
  c.shadowColor = rgba(col, 0.95); c.shadowBlur = r * 1.4;
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.06, x, y, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, rgba(shadeColor(col, 0.4))); g.addColorStop(0.85, rgba(col)); g.addColorStop(1, rgba(shadeColor(col, -0.35)));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.restore();
  c.lineWidth = Math.max(1.5, r * 0.1); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
}

/**
 * The neon gate: a dark glass pill whose rim glows in the piece's colour (PLAY in the ring's four
 * colours), a halo on hover, a brighter tube when chosen, dimmed when pressed or disabled.
 */
const neonPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, i, w - i * 2, h - i * 2, h / 2 - i);
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, TAU); return p;
  };
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    const body = sunk ? shape(0) : rounded(0, 0, w, h, Math.min(26, h / 2));
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = sunk ? 6 : 18; c.shadowOffsetY = sunk ? 1 : 6;
    c.fillStyle = sunk ? 'rgba(6,4,18,0.92)' : rgba(VIOLET, 0.92); c.fill(body);
    c.restore();
    c.save(); c.clip(body);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sunk ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.08)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (!sunk) {
      for (let i = 0; i < Math.round((w * h) / 2400); i++) {
        const sx = ((i * 113 + o.seed) % 997) / 997 * w, sy = ((i * 67 + o.seed * 7) % 991) / 991 * h;
        c.fillStyle = `rgba(255,255,255,${0.12 + (i % 4) * 0.07})`; c.fillRect(sx, sy, 1.6, 1.6);
      }
    }
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = sunk ? 'rgba(139,92,255,0.55)' : 'rgba(255,255,255,0.28)'; c.stroke(body);
    return;
  }
  const four = !off && o.color === P.primary;
  const col = off ? 0x5a5670 : o.color;
  const tube = Math.max(4, Math.min(7, h * 0.09));
  c.save();
  if (down) { c.translate(w / 2, h / 2 + 2); c.scale(0.97, 0.97); c.translate(-w / 2, -h / 2); }
  // the dark glass inside the tube
  const inner = shape(tube * 0.6);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, rgba(shadeColor(col, -0.62), 0.96)); g.addColorStop(1, rgba(shadeColor(col, -0.8), 0.96));
  c.fillStyle = g; c.fill(inner);
  c.save(); c.clip(inner);
  // the glass's glow from the tube and its gloss
  const glow = c.createRadialGradient(w / 2, h * 1.1, h * 0.2, w / 2, h * 1.1, Math.max(w, h) * 0.75);
  glow.addColorStop(0, rgba(col, over ? 0.5 : 0.32)); glow.addColorStop(1, rgba(col, 0));
  c.fillStyle = glow; c.fillRect(0, 0, w, h);
  if (!down && !off) {
    const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.22)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.5);
  }
  c.restore();
  // the neon tube round it
  const rim = shape(tube * 0.6 + 0.5);
  const a = off ? 0.45 : down ? 0.75 : 1;
  neon(c, rim, four ? ringGradient(c, w, h) : col, tube * (over || on ? 1.25 : 1), a);
  if (four) {
    // the gaps between the ring's arcs, as on the real rings
    c.save();
    // only through the tube, not the glass inside it
    const band = new Path2D();
    band.addPath(shape(-tube * 0.4));
    band.addPath(shape(tube * 1.5));
    c.clip(band, 'evenodd');
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#000';
    const cx = w / 2, cy = h / 2;
    for (const k of [0, 1, 2, 3]) {
      const an = -Math.PI / 4 + (k * Math.PI) / 2;
      const r = Math.hypot(w, h);
      c.save(); c.translate(cx, cy); c.rotate(an);
      c.fillRect(0, -1.5, r, 3);
      c.restore();
    }
    c.restore();
  }
  if (over || on) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.9); c.shadowBlur = 10;
    c.lineWidth = 2; c.strokeStyle = rgba(on ? 0xffffff : P.trim, 0.9); c.stroke(shape(tube * 1.7));
    c.restore();
  }
  c.restore();
};

/**
 * The how-to card: a pane of night glass with a few stars, a ring's four-colour arc rising behind
 * the text from the bottom edge and a gold star on its top edge.
 */
const nightCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 28);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.65)'; c.shadowBlur = 20; c.shadowOffsetY = 6;
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(26,16,54,0.9)'); g.addColorStop(1, 'rgba(11,8,32,0.92)');
  c.fillStyle = g; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  for (let i = 0; i < Math.round((w * h) / 1900); i++) {
    const sx = ((i * 131) % 997) / 997 * w, sy = ((i * 71 + 17) % 991) / 991 * h;
    c.fillStyle = `rgba(255,255,255,${0.1 + (i % 4) * 0.06})`; c.fillRect(sx, sy, i % 7 ? 1.6 : 3, i % 7 ? 1.6 : 3);
  }
  // a big ring's top arcs rising from below the card, faint
  const R = Math.max(w * 0.42, h * 1.1);
  PALETTE.forEach((col, i) => {
    const p = new Path2D();
    p.arc(w / 2, h + R * 0.62, R, Math.PI + (i * Math.PI) / 4 + 0.03, Math.PI + ((i + 1) * Math.PI) / 4 - 0.03);
    neon(c, p, col, 10, 0.22);
  });
  c.restore();
  const rim = rounded(1.5, 1.5, w - 3, h - 3, 27);
  c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.3)'; c.stroke(rim);
  neon(c, rounded(5, 5, w - 10, h - 10, 24), PURPLE, 2.5, 0.65);
  star(c, w / 2, 4, 16);
};

/** Round the screen: a neon tube in the gate colours, broken into arcs; an orb in each corner. */
const NEON_BORDER: BorderStyle = {
  thick: 16,
  inset: 8,
  edge(c, len, thick) {
    const y = thick / 2, seg = 150, gap = 16;
    for (let x = 34, i = 0; x < len - 34; x += seg, i++) {
      const p = new Path2D();
      p.moveTo(x + gap / 2, y); p.lineTo(Math.min(len - 34, x + seg - gap / 2), y);
      neon(c, p, PALETTE[i % 4], 4, 0.85);
    }
  },
  corner: {
    size: 44,
    inset: 4,
    draw(c, s) { orb(c, s / 2, s / 2, s * 0.34); },
  },
};

/** The emblem: the four-colour ring, the ball hopping up through it, a star above. */
export function gateEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  const halo = c.createRadialGradient(50 * u, 50 * u, 6 * u, 50 * u, 50 * u, 50 * u);
  halo.addColorStop(0, 'rgba(139,92,255,0.45)'); halo.addColorStop(1, 'rgba(139,92,255,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  // the ring, turned 45 degrees like the gates when they spawn
  PALETTE.forEach((col, i) => {
    const a0 = Math.PI / 4 + (i * Math.PI) / 2;
    const p = new Path2D();
    p.arc(50 * u, 54 * u, 34 * u, a0 + 0.05, a0 + Math.PI / 2 - 0.05);
    neon(c, p, col, 9 * u);
  });
  // the trail of the hop and the ball inside, cyan like the ring's bottom
  for (let i = 0; i < 6; i++) {
    c.fillStyle = rgba(CYAN, 0.12 + i * 0.07);
    c.beginPath(); c.arc(50 * u, (92 - i * 6) * u, (2 + i * 0.7) * u, 0, TAU); c.fill();
  }
  ball(c, 50 * u, 56 * u, 9 * u, CYAN);
  star(c, 50 * u, 12 * u, 10 * u);
  // a switcher orb to the side
  orb(c, 86 * u, 24 * u, 7 * u);
  c.restore();
}

/**
 * The HUD chips (and the pause button): a small neon gate, a dark violet glass pill with a glowing
 * purple tube for its rim (the white core of the tube inside it), a soft gloss on the glass and
 * the tube's halo in the pad. Nothing but the pill's round ends lives in the end caps; the tube
 * and the glass run plain in between.
 */
const HUD_SKIN: HudSkin = {
  pad: 12,
  font: RIGHTEOUS,
  weight: 'normal',
  text: '#ffffff',
  caption: '#3ee6ff',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const tube = Math.max(3, Math.min(5, h * 0.075));
    const shape = (i: number) => rounded(i, i, w - i * 2, h - i * 2, h / 2 - i);
    const inner = shape(tube * 0.6);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(shadeColor(PURPLE, -0.6), 0.95)); g.addColorStop(1, rgba(NIGHT, 0.95));
    c.fillStyle = g; c.fill(inner);
    c.restore();
    c.save(); c.clip(inner);
    const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.14)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.5);
    c.restore();
    neon(c, shape(tube / 2), PURPLE, tube, 0.95);
    c.restore();
  },
};

export const GATE_THEME: MenuTheme = {
  font: RIGHTEOUS,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: MAGENTA, secondary: PURPLE, board: VIOLET, trim: YELLOW,
    label: '#ffffff', labelStroke: INK, muted: '#a99bd6', accent: '#ffd23f',
    heading: '#3ee6ff', body: '#eee9ff', icon: 0xffffff, shade: NIGHT,
  },
  logo: {
    fill: ['#ffffff', '#a8f4ff', '#3ee6ff', '#ff4fa3'],
    outline: INK,
    outlineWidth: 0.12,
    rim: rgba(PURPLE),
    depth: '#3a1d7a',
    shadow: 'rgba(62,230,255,0.45)',
    size: 132,
    upper: true,
    lineHeight: 0.92,
    emblem: { draw: gateEmblem, size: 230, overlap: 0.24 },
  },
  skin: neonPainter,
  frame: { border: NEON_BORDER, notes: nightCard, vignette: 0.5, dim: 0.2 },
  overlays: { lose: '#ff7aa8', win: '#7dff9a', titles: ['wrong', 'fell'] },
  hud: HUD_SKIN,
};
