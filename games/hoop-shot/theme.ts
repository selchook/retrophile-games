// Hoop Shot's menu theme (src/core/menu-theme.ts): Bungee, a three-point contest night in the arena.
// The buttons are basketball leather (PLAY: the ball's orange, pebbled, with its black seams) or the
// home team's plum jersey with white piping; the switches sit in the scoreboard's dark slot, the
// court's varnished maple runs round the screen with its painted sideline and a ball in each corner,
// the how-to is written on the coach's whiteboard (an X-and-O play sketched faintly in marker, a
// clip at the top) and a ball on fire on its arc (a hot streak) stands behind the orange logo.
// Every piece is painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type HudSkin, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';
import { BUNGEE } from '@core/fonts/bungee';

const ORANGE = 0xf26b1d, PLUM = 0x5b2a86, DARK = 0x221728, GOLD = 0xffd23f, MAPLE = 0xd9a05b;
const INK = '#1b1420';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rng(seed: number): () => number {
  let s = (seed >>> 0) % 2147483647 || 1;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** Pebbles of ball leather inside the current clip. */
function pebbles(c: CanvasRenderingContext2D, w: number, h: number, r: () => number, a = 1): void {
  for (let i = 0; i < Math.min(1600, (w * h) / 26); i++) {
    const x = r() * w, y = r() * h;
    c.fillStyle = r() < 0.5 ? `rgba(0,0,0,${0.1 * a})` : `rgba(255,255,255,${0.08 * a})`;
    c.beginPath(); c.arc(x, y, 0.9 + r() * 0.9, 0, Math.PI * 2); c.fill();
  }
}

/** A basketball: orange leather, black seams, a highlight. */
export function basketball(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = r * 0.5; c.shadowOffsetY = r * 0.22;
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffb070'); g.addColorStop(0.55, rgba(ORANGE)); g.addColorStop(1, '#9a3a08');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.restore();
  c.save();
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.clip();
  c.strokeStyle = '#2a1408'; c.lineWidth = Math.max(1, r * 0.08); c.lineCap = 'round';
  c.beginPath(); c.moveTo(x - r, y); c.lineTo(x + r, y); c.stroke();
  c.beginPath(); c.moveTo(x, y - r); c.lineTo(x, y + r); c.stroke();
  c.beginPath(); c.ellipse(x - r * 1.05, y, r * 0.62, r * 1.05, 0, -Math.PI / 2, Math.PI / 2); c.stroke();
  c.beginPath(); c.ellipse(x + r * 1.05, y, r * 0.62, r * 1.05, 0, Math.PI / 2, Math.PI * 1.5); c.stroke();
  c.restore();
  c.strokeStyle = 'rgba(40,16,4,0.8)'; c.lineWidth = Math.max(1, r * 0.06);
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
}

/**
 * The leather skin: a face of pebbled leather in the piece's colour (orange PLAY gets the ball's
 * black seam along it, the plum pieces a white jersey piping), a dark rim, a soft gloss. Hover glows
 * gold, a press sinks it, the chosen switch segment has a gold rim, a disabled piece is faded. The
 * track is the scoreboard's dark slot; the board a plum panel with a faint court line.
 */
const leatherPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette, r = rng(o.seed);
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(h / 2, 26);
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i));
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const outer = shape(0);
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = sunk ? 6 : 16; c.shadowOffsetY = sunk ? 0 : 6;
    c.fillStyle = rgba(sunk ? 0x0d0910 : DARK); c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sunk ? 'rgba(0,0,0,0.5)' : 'rgba(91,42,134,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (!sunk) { c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 3; c.beginPath(); c.arc(w / 2, h + h * 0.4, h * 0.9, Math.PI, 0); c.stroke(); }
    c.restore();
    c.lineWidth = 2; c.strokeStyle = sunk ? 'rgba(255,255,255,0.14)' : 'rgba(255,210,63,0.5)'; c.stroke(shape(1));
    return;
  }
  const col = off ? 0x5a5060 : o.color;
  const isBall = col === ORANGE;
  c.save();
  c.translate(0, down ? 3 : 0);
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.95) : 'rgba(10,4,14,0.6)';
  c.shadowBlur = down ? 4 : over ? 20 : 11;
  c.shadowOffsetY = down ? 1 : over ? 3 : 7;
  c.fillStyle = rgba(shadeColor(col, -0.55)); c.fill(outer);
  c.restore();
  const body = c.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0.02 : 0.3)));
  body.addColorStop(0.55, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.35)));
  c.fillStyle = body; c.fill(shape(2));
  c.save(); c.clip(shape(2));
  pebbles(c, w, h, r, off ? 0.5 : 1);
  if (kind !== 'round' && !off) {
    if (isBall) {
      // the ball's seams: one along the middle, two curving at the ends
      c.strokeStyle = 'rgba(30,12,4,0.85)'; c.lineWidth = 2.6;
      c.beginPath(); c.moveTo(0, h * 0.82); c.quadraticCurveTo(w / 2, h * 0.96, w, h * 0.82); c.stroke();
      for (const [x, d] of [[h * 0.55, -1], [w - h * 0.55, 1]] as const) {
        c.beginPath(); c.ellipse(x + d * h * 0.35, h / 2, h * 0.3, h * 0.62, 0, d < 0 ? -Math.PI / 2 : Math.PI / 2, d < 0 ? Math.PI / 2 : Math.PI * 1.5); c.stroke();
      }
    } else {
      // jersey piping: a white and a gold stripe along the foot
      c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(0, h - 11, w, 3);
      c.fillStyle = rgba(GOLD, 0.9); c.fillRect(0, h - 7, w, 2.5);
    }
  }
  if (!down && !off) {
    const gl = c.createLinearGradient(0, 0, 0, h * 0.55);
    gl.addColorStop(0, 'rgba(255,255,255,0.34)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fill(rounded(6, 4, w - 12, h * 0.42, Math.max(2, rad - 5)));
  } else {
    const top = c.createLinearGradient(0, 0, 0, 14);
    top.addColorStop(0, 'rgba(0,0,0,0.4)'); top.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = top; c.fillRect(0, 0, w, 14);
  }
  c.restore();
  c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(shape(1.25));
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.95); c.shadowBlur = over ? 14 : 8;
    c.lineWidth = over ? 4 : 3.5; c.strokeStyle = rgba(P.trim); c.stroke(shape(1.5));
    c.restore();
  }
  c.restore();
};

/** The coach's whiteboard: an aluminium frame, a play sketched faintly in marker, a clip on top. */
const whiteboard: NotesPainter = (c, w, h) => {
  const r = rng(Math.round(w * 7 + h));
  const shape = rounded(0, 0, w, h, 18);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 18; c.shadowOffsetY = 8;
  const fr = c.createLinearGradient(0, 0, 0, h);
  fr.addColorStop(0, '#e8ebf0'); fr.addColorStop(0.5, '#a9b0bb'); fr.addColorStop(1, '#d6dae1');
  c.fillStyle = fr; c.fill(shape);
  c.restore();
  const pad = 9;
  const board = rounded(pad, pad, w - pad * 2, h - pad * 2, 10);
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#eef0f4');
  c.fillStyle = g; c.fill(board);
  c.save(); c.clip(board);
  // the half court in faint marker, and a play: X's and O's with arrows
  c.strokeStyle = 'rgba(40,60,140,0.12)'; c.lineWidth = 3;
  c.beginPath(); c.arc(w / 2, pad, Math.min(w * 0.42, 260), 0, Math.PI); c.stroke();
  c.strokeRect(w / 2 - 70, pad, 140, Math.min(h * 0.55, 170));
  c.font = `700 30px "${BUNGEE}", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = 0; i < 5; i++) {
    const x = pad + 40 + r() * (w - pad * 2 - 80), y = pad + 30 + r() * (h - pad * 2 - 60);
    c.fillStyle = i % 2 ? 'rgba(200,40,30,0.12)' : 'rgba(40,60,140,0.12)';
    c.fillText(i % 2 ? 'X' : 'O', x, y);
  }
  c.strokeStyle = 'rgba(200,40,30,0.12)'; c.lineWidth = 2.5; c.setLineDash([8, 7]);
  c.beginPath(); c.moveTo(w * 0.18, h * 0.75); c.quadraticCurveTo(w * 0.3, h * 0.35, w * 0.46, h * 0.3); c.stroke();
  c.setLineDash([]);
  // the gloss of the board
  const sh = c.createLinearGradient(0, 0, w, h);
  sh.addColorStop(0.2, 'rgba(255,255,255,0)'); sh.addColorStop(0.3, 'rgba(255,255,255,0.5)'); sh.addColorStop(0.4, 'rgba(255,255,255,0)');
  c.fillStyle = sh; c.fillRect(0, 0, w, h);
  c.restore();
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(80,90,110,0.5)'; c.stroke(board);
  c.lineWidth = 2; c.strokeStyle = INK; c.stroke(shape);
  // the marker tray along the foot with an orange and a blue marker
  c.fillStyle = '#9aa1ad'; c.fill(rounded(w * 0.62, h - 8, w * 0.3, 8, 3));
  c.fillStyle = rgba(ORANGE); c.fill(rounded(w * 0.65, h - 13, 46, 7, 3));
  c.fillStyle = '#2d5bd0'; c.fill(rounded(w * 0.65 + 54, h - 13, 46, 7, 3));
  // the clip
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.4)'; c.shadowBlur = 4; c.shadowOffsetY = 2;
  const cg = c.createLinearGradient(0, -6, 0, 18);
  cg.addColorStop(0, '#f4f6f8'); cg.addColorStop(1, '#8a919c');
  c.fillStyle = cg; c.fill(rounded(w / 2 - 44, -6, 88, 22, 6));
  c.restore();
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(40,40,50,0.6)'; c.stroke(rounded(w / 2 - 44, -6, 88, 22, 6));
};

/** Round the screen: the court's varnished maple with its painted sideline; a ball in each corner. */
const COURT_BORDER: BorderStyle = {
  thick: 18,
  inset: 4,
  edge(c, len, thick) {
    const r = rng(len);
    const g = c.createLinearGradient(0, 0, 0, thick);
    g.addColorStop(0, rgba(shadeColor(MAPLE, 0.15))); g.addColorStop(1, rgba(shadeColor(MAPLE, -0.2)));
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 5; c.shadowOffsetY = 2;
    c.fillStyle = g; c.fillRect(0, 0, len, thick);
    c.restore();
    // the boards' joints and grain
    for (let x = 0; x < len; x += 60 + r() * 50) { c.fillStyle = 'rgba(90,50,10,0.3)'; c.fillRect(x, 0, 1.5, thick); }
    for (let i = 0; i < len / 30; i++) { c.fillStyle = 'rgba(120,70,20,0.18)'; c.fillRect(r() * len, r() * thick, 10 + r() * 30, 1); }
    // the painted sideline and the plum apron along the inside
    c.fillStyle = '#ffffff'; c.fillRect(0, thick * 0.55, len, 2.5);
    c.fillStyle = rgba(PLUM, 0.85); c.fillRect(0, thick - 4, len, 4);
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(0, 0, len, 1.5);
  },
  corner: {
    size: 50,
    inset: 0,
    draw(c, s) { basketball(c, s / 2, s / 2, s * 0.38); },
  },
};

/** The emblem: a ball on fire on its arc (a hot streak), the dotted shot line and sparks behind it. */
export function hoopEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(4 * u, 0, 6 * u, 4 * u, 0, 50 * u);
  halo.addColorStop(0, 'rgba(255,170,80,0.6)'); halo.addColorStop(1, 'rgba(255,170,80,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  // the shot's arc, dotted, rising from the left
  c.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 9; i++) {
    const k = i / 9, x = -46 * u + k * 40 * u, y = 34 * u - Math.sin(k * Math.PI * 0.55) * 40 * u;
    c.beginPath(); c.arc(x, y, (1.2 + k * 1.6) * u, 0, Math.PI * 2); c.fill();
  }
  // flames trailing the ball
  const flame = (len: number, wid: number, col: string, a: number) => {
    c.save();
    c.rotate(-0.55);
    c.globalAlpha = a;
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(0, -wid * u);
    c.quadraticCurveTo(-len * 0.5 * u, -wid * 1.3 * u, -len * u, 0);
    c.quadraticCurveTo(-len * 0.5 * u, wid * 1.3 * u, 0, wid * u);
    c.closePath(); c.fill();
    c.restore();
  };
  c.save();
  c.translate(8 * u, -4 * u);
  c.shadowColor = 'rgba(255,120,20,0.9)'; c.shadowBlur = 10 * u;
  flame(50, 20, '#ff4a1a', 0.85);
  flame(40, 14, '#ff9a2a', 0.95);
  flame(28, 9, '#ffe27a', 1);
  c.restore();
  // sparks
  c.fillStyle = '#ffe27a';
  for (const [x, y, r] of [[-24, 4, 2.2], [-30, -8, 1.6], [-16, 16, 1.8], [-36, 10, 1.3], [26, -26, 1.6], [32, 6, 1.4]]) {
    c.beginPath(); c.arc(x * u, y * u, r * u, 0, Math.PI * 2); c.fill();
  }
  basketball(c, 10 * u, -6 * u, 22 * u);
  // a gold star: the three-point mark
  c.save();
  c.translate(34 * u, 22 * u);
  c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 3 * u; c.shadowOffsetY = 1.5 * u;
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = (i % 2 ? 5 : 11) * u; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  c.closePath();
  c.fillStyle = rgba(GOLD); c.fill();
  c.restore();
  c.restore();
}

/**
 * The HUD chips: the arena scoreboard's dark slot, a plum edge with the jersey's white and gold
 * piping along its foot, and a gold hairline. Bungee digits in white.
 */
const HUD_SKIN: HudSkin = {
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
    const rad = Math.min(14, h / 2.6);
    c.save();
    c.shadowColor = 'rgba(10,4,14,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = rgba(shadeColor(PLUM, -0.35)); c.fill(rounded(0, 0, w, h, rad));
    c.restore();
    const face = rounded(3, 3, w - 6, h - 6, rad - 2);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(46,30,58,0.94)'); g.addColorStop(1, 'rgba(13,9,16,0.94)');
    c.fillStyle = g; c.fill(face);
    c.save(); c.clip(face);
    c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(0, 3, w, h * 0.38);
    c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillRect(0, h - 9, w, 2);
    c.fillStyle = rgba(GOLD, 0.85); c.fillRect(0, h - 6, w, 1.5);
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = rgba(GOLD, 0.55); c.stroke(face);
    c.lineWidth = 2; c.strokeStyle = INK; c.stroke(rounded(1, 1, w - 2, h - 2, rad));
    c.restore();
  },
};

export const HOOP_THEME: MenuTheme = {
  font: BUNGEE,
  fontScale: 0.92,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: 'upper',
  palette: {
    primary: ORANGE, secondary: PLUM, board: DARK, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#cbb8e0', accent: '#ffd23f',
    heading: '#e2561a', body: INK, icon: 0xffffff, shade: 0x0e0a12,
  },
  logo: {
    fill: ['#fff4dc', '#ffb347', '#f26b1d'],
    outline: INK,
    outlineWidth: 0.13,
    rim: '#ffffff',
    depth: '#7a2e08',
    shadow: 'rgba(0,0,0,0.6)',
    size: 112,
    upper: true,
    lineHeight: 0.95,
    emblem: { draw: hoopEmblem, size: 220, overlap: 0.3 },
  },
  skin: leatherPainter,
  frame: { border: COURT_BORDER, notes: whiteboard, vignette: 0.5, dim: 0.2 },
  overlays: { lose: '#d02a1a', win: '#1f9d55', titles: ['out', 'timeUp'] },
  hud: HUD_SKIN,
};
