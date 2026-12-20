// Color Bounce's menu theme (src/core/menu-theme.ts): Shrikhand, a candy tower at dusk.
// Every button is a bar of the tower: a glossy rounded bar in its colour with the white highlight
// streak and the deep drop shadow the bars cast, white symbol studs set into it (PLAY is the red
// circle bar, the rest the blue square bar), a split seam on the switches' chosen segment. The
// track is the grey start pad sunk into the night; the board a frosted dusk panel. Round the screen
// runs a sliding strip of the five colours with a ball in each corner; the how-to is written on a
// dusk-glass card with the landing marker bobbing on its top edge, and the emblem is the ball
// hopping onto a split bar. Everything is painted once on a canvas under the Ayvago intro.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { SHRIKHAND } from '@core/fonts/shrikhand';
import { PALETTE } from './symbols';

const RED = PALETTE[0], BLUE = PALETTE[1], YELLOW = PALETTE[2], GREEN = PALETTE[3], PURPLE = PALETTE[4];
const NIGHT = 0x1a1230, DUSK = 0x2e1f52, PAD = 0xd8d4f0;
const INK = '#1a1230';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** One of the game's symbols (circle, square, triangle, diamond, plus, star), white with a dark rim. */
function symbol(c: CanvasRenderingContext2D, id: number, x: number, y: number, r: number, fill = '#ffffff', a = 1): void {
  const p = new Path2D();
  switch (id) {
    case 0: p.arc(x, y, r, 0, Math.PI * 2); break;
    case 1: p.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7); break;
    case 2: p.moveTo(x, y - r * 1.05); p.lineTo(x + r * 1.05, y + r * 0.8); p.lineTo(x - r * 1.05, y + r * 0.8); p.closePath(); break;
    case 3: p.moveTo(x, y - r * 1.15); p.lineTo(x + r * 0.9, y); p.lineTo(x, y + r * 1.15); p.lineTo(x - r * 0.9, y); p.closePath(); break;
    case 4: {
      const w = r * 0.4;
      const pts = [[-w, -r], [w, -r], [w, -w], [r, -w], [r, w], [w, w], [w, r], [-w, r], [-w, w], [-r, w], [-r, -w], [-w, -w]];
      pts.forEach(([px, py], i) => (i ? p.lineTo(x + px, y + py) : p.moveTo(x + px, y + py)));
      p.closePath();
      break;
    }
    default:
      for (let i = 0; i < 10; i++) {
        const an = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.48 : r * 1.12;
        if (i) p.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); else p.moveTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr);
      }
      p.closePath();
  }
  c.save();
  c.globalAlpha = a;
  c.lineJoin = 'round';
  c.lineWidth = Math.max(1.5, r * 0.28); c.strokeStyle = 'rgba(0,0,0,0.7)'; c.stroke(p);
  c.fillStyle = fill; c.fill(p);
  c.restore();
}

/** The ball: its colour, a thick white rim, a highlight and its symbol. */
function ball(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: number, sym: number): void {
  c.save();
  c.shadowColor = rgba(col, 0.8); c.shadowBlur = r * 0.8;
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, rgba(shadeColor(col, 0.35))); g.addColorStop(0.7, rgba(col)); g.addColorStop(1, rgba(shadeColor(col, -0.25)));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.restore();
  c.lineWidth = r * 0.2; c.strokeStyle = '#ffffff'; c.beginPath(); c.arc(x, y, r * 0.9, 0, Math.PI * 2); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.4)'; c.beginPath(); c.arc(x - r * 0.35, y - r * 0.38, r * 0.3, 0, Math.PI * 2); c.fill();
  symbol(c, sym, x, y, r * 0.4);
}

/** The colours' symbols, by face colour (PLAY red = circle, blue = square ...). */
const symFor = (col: number): number => Math.max(0, PALETTE.indexOf(col));

/**
 * The tower bar: a glossy rounded bar in the piece's colour with a white streak, symbol studs and
 * the bar's offset drop shadow. Hover lifts it with a golden glow, a press drops it onto its shadow,
 * the chosen switch segment gets a white rim and a split seam, a disabled bar is a dim slate.
 */
const barPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(h / 2, 16);
  const shape = (dx: number, dy: number, i = 0): Path2D => {
    if (!round) return rounded(dx + i, dy + i, w - i * 2, h - i * 2, Math.max(2, rad - i));
    const p = new Path2D(); p.arc(w / 2 + dx, h / 2 + dy, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    // the shadow under it, offset like the bars'
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.fill(shape(4, sunk ? 5 : 8));
    const body = shape(0, 0);
    const g = c.createLinearGradient(0, 0, 0, h);
    if (sunk) { g.addColorStop(0, '#0d0820'); g.addColorStop(1, '#241a40'); } else { g.addColorStop(0, rgba(DUSK, 0.96)); g.addColorStop(1, rgba(NIGHT, 0.96)); }
    c.fillStyle = g; c.fill(body);
    c.save(); c.clip(body);
    if (!sunk) {
      // a few stars in the panel
      for (let i = 0; i < Math.round((w * h) / 2600); i++) {
        const sx = ((i * 97 + o.seed) % 1000) / 1000 * w, sy = ((i * 61 + o.seed * 3) % 1000) / 1000 * h;
        c.fillStyle = `rgba(255,255,255,${0.12 + (i % 4) * 0.06})`; c.fillRect(sx, sy, i % 5 ? 2 : 3, i % 5 ? 2 : 3);
      }
    } else {
      const s = c.createLinearGradient(0, 0, 0, 12);
      s.addColorStop(0, 'rgba(0,0,0,0.6)'); s.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = s; c.fillRect(0, 0, w, 12);
    }
    c.restore();
    c.lineWidth = sunk ? 2.5 : 3; c.strokeStyle = sunk ? rgba(PAD, 0.35) : rgba(PAD, 0.55); c.stroke(shape(0, 0, 1.5));
    return;
  }
  const col = off ? 0x4a4466 : o.color;
  const lift = down ? 6 : over ? -2 : 0;
  // the drop shadow the bar casts (the press lands on it)
  c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill(shape(4, 8));
  c.save();
  c.translate(down ? 3 : 0, lift);
  if (over) { c.save(); c.shadowColor = rgba(P.trim, 0.95); c.shadowBlur = 22; c.fillStyle = rgba(col); c.fill(shape(0, 0)); c.restore(); }
  const body = shape(0, 0);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, rgba(shadeColor(col, 0.22)));
  g.addColorStop(0.5, rgba(col));
  g.addColorStop(1, rgba(shadeColor(col, -0.28)));
  c.fillStyle = g; c.fill(body);
  c.save(); c.clip(body);
  if (on) {
    // the chosen segment wears a split seam: a second colour on its right end
    const sx = w * 0.78;
    c.fillStyle = rgba(YELLOW); c.fillRect(sx, 0, w - sx, h);
    c.fillStyle = 'rgba(0,0,0,0.7)'; c.fillRect(sx - 2, 0, 4, h);
  }
  // the white streak along the top, as on every bar
  if (!off) { c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(10, Math.max(3, h * 0.1), w - 20, Math.max(3, h * 0.08)); }
  // the bottom lip
  c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(0, h - Math.max(4, h * 0.1), w, h);
  c.restore();
  c.lineWidth = 2.5; c.strokeStyle = off ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.55)'; c.stroke(body);
  if (on || over) { c.lineWidth = 3; c.strokeStyle = on ? '#ffffff' : rgba(P.trim); c.stroke(shape(0, 0, 1.5)); }
  // symbol studs at the ends of wide bars, and on the round knob
  if (!off && kind === 'button' && w >= 200) {
    const r = Math.min(10, h * 0.13);
    for (const x of [r + 16, w - r - 16]) symbol(c, symFor(o.color), x, h / 2, r, '#ffffff', 0.92);
  } else if (!off && round) {
    symbol(c, symFor(o.color), w / 2, h / 2, Math.min(w, h) * 0.14, '#ffffff', 0.5);
  }
  c.restore();
};

/**
 * The how-to card: a pane of dusk glass with a few stars, the lavender start pad as its rim and the
 * white landing marker bobbing on its top edge.
 */
const duskCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 26);
  c.fillStyle = 'rgba(0,0,0,0.45)'; c.fill(rounded(5, 10, w, h, 26));
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, rgba(0x3a2766, 0.86)); g.addColorStop(1, rgba(0x1c1336, 0.9));
  c.fillStyle = g; c.fill(shape);
  c.save(); c.clip(shape);
  for (let i = 0; i < Math.round((w * h) / 2200); i++) {
    const sx = ((i * 131) % 997) / 997 * w, sy = ((i * 71 + 17) % 991) / 991 * h;
    c.fillStyle = `rgba(255,255,255,${0.1 + (i % 4) * 0.06})`; c.fillRect(sx, sy, i % 6 ? 2 : 4, i % 6 ? 2 : 4);
  }
  // the colours' glow rising from the bottom edge
  const glow = c.createLinearGradient(0, h - 50, 0, h);
  glow.addColorStop(0, 'rgba(155,79,216,0)'); glow.addColorStop(1, 'rgba(155,79,216,0.3)');
  c.fillStyle = glow; c.fillRect(0, h - 50, w, 50);
  c.restore();
  c.lineWidth = 4; c.strokeStyle = rgba(PAD, 0.85); c.stroke(rounded(2, 2, w - 4, h - 4, 24));
  // a strip of the colours along the bottom rim
  const cols = [RED, BLUE, YELLOW, GREEN, PURPLE];
  const segW = (w - 120) / cols.length;
  cols.forEach((col, i) => {
    c.fillStyle = rgba(col); c.fill(rounded(60 + i * segW + 2, h - 9, segW - 4, 7, 3));
  });
  // the landing marker on the top edge
  const mx = w / 2;
  c.save();
  c.shadowColor = 'rgba(255,255,255,0.7)'; c.shadowBlur = 8;
  c.fillStyle = '#ffffff';
  c.beginPath(); c.moveTo(mx - 14, -6); c.lineTo(mx + 14, -6); c.lineTo(mx, 14); c.closePath(); c.fill();
  c.restore();
  c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.8)';
  c.beginPath(); c.moveTo(mx - 14, -6); c.lineTo(mx + 14, -6); c.lineTo(mx, 14); c.closePath(); c.stroke();
};

/** Round the screen: a strip bar of the colours sliding round, a ball in each corner. */
const STRIP_BORDER: BorderStyle = {
  thick: 14,
  inset: 6,
  edge(c, len, thick) {
    const y0 = 2, hh = thick - 4, seg = 76;
    const cols = [RED, BLUE, YELLOW, GREEN, PURPLE];
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.fill(rounded(2, y0 + 3, len, hh, hh / 2));
    const body = rounded(0, y0, len, hh, hh / 2);
    c.clip(body);
    for (let x = 0, i = 0; x < len; x += seg, i++) {
      c.fillStyle = rgba(cols[i % cols.length]); c.fillRect(x, y0, seg, hh);
      c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(x + seg - 2, y0, 2, hh);
    }
    c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(0, y0 + 2, len, 2);
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,0.45)'; c.stroke(body);
  },
  corner: {
    size: 46,
    inset: 2,
    draw(c, s) { ball(c, s / 2, s / 2, s * 0.36, RED, 0); },
  },
};

/** The emblem: the ball hopping in a dotted arc onto a split bar, the white marker under it. */
export function bounceEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  const halo = c.createRadialGradient(size / 2, size / 2, 6 * u, size / 2, size / 2, 50 * u);
  halo.addColorStop(0, 'rgba(155,79,216,0.55)'); halo.addColorStop(1, 'rgba(155,79,216,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  // a solid bar it left, low left
  const bar = (x: number, y: number, w: number, cols: number[], split?: number) => {
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill(rounded(x + 2 * u, y + 4 * u, w, 11 * u, 4 * u));
    const body = rounded(x, y, w, 11 * u, 4 * u);
    c.save(); c.clip(body);
    if (split === undefined) { c.fillStyle = rgba(cols[0]); c.fillRect(x, y, w, 11 * u); }
    else {
      c.fillStyle = rgba(cols[0]); c.fillRect(x, y, split - x, 11 * u);
      c.fillStyle = rgba(cols[1]); c.fillRect(split, y, x + w - split, 11 * u);
      c.fillStyle = 'rgba(0,0,0,0.7)'; c.fillRect(split - 1 * u, y, 2 * u, 11 * u);
    }
    c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(x + 3 * u, y + 1.5 * u, w - 6 * u, 1.5 * u);
    c.restore();
    c.lineWidth = 1.2 * u; c.strokeStyle = 'rgba(0,0,0,0.55)'; c.stroke(body);
  };
  bar(4 * u, 80 * u, 40 * u, [YELLOW]);
  symbol(c, 2, 24 * u, 85.5 * u, 3 * u);
  bar(50 * u, 54 * u, 46 * u, [BLUE, RED], 72 * u);
  symbol(c, 1, 61 * u, 59.5 * u, 3 * u);
  symbol(c, 0, 84 * u, 59.5 * u, 3 * u);
  // the dotted arc of the hop
  for (let i = 0; i <= 9; i++) {
    const t = i / 10;
    const x = 22 * u + (62 * u - 22 * u) * t, y = 72 * u + (40 * u - 72 * u) * t - 52 * u * Math.sin(Math.PI * t);
    c.fillStyle = `rgba(255,255,255,${0.15 + t * 0.5})`;
    c.beginPath(); c.arc(x, y, (1.2 + t * 1.8) * u, 0, Math.PI * 2); c.fill();
  }
  // the landing marker over the blue half
  c.fillStyle = '#ffffff'; c.strokeStyle = 'rgba(0,0,0,0.8)'; c.lineWidth = 1.2 * u;
  c.beginPath(); c.moveTo(56 * u, 40 * u); c.lineTo(66 * u, 40 * u); c.lineTo(61 * u, 47 * u); c.closePath(); c.fill(); c.stroke();
  ball(c, 60 * u, 26 * u, 14 * u, BLUE, 1);
  c.restore();
}

/**
 * The HUD chips (and the pause button): one of the tower's bars in the dusk violet, lit from
 * above, with the white highlight streak along its top, the darker lip along its foot, the hard
 * offset shadow every bar casts and a lavender start-pad rim. The streak's rounded ends sit in the
 * end caps; the rest runs plain.
 */
const HUD_SKIN: HudSkin = {
  pad: 10,
  font: SHRIKHAND,
  weight: 'normal',
  text: '#ffffff',
  caption: '#ffd83a',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(h / 2, 16);
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill(rounded(3, 6, w, h, rad));
    const body = rounded(0, 0, w, h, rad);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(shadeColor(DUSK, 0.2), 0.97)); g.addColorStop(0.5, rgba(DUSK, 0.97)); g.addColorStop(1, rgba(shadeColor(DUSK, -0.35), 0.97));
    c.fillStyle = g; c.fill(body);
    c.save(); c.clip(body);
    const sh = Math.max(3, h * 0.07);
    c.fillStyle = 'rgba(255,255,255,0.28)'; c.fill(rounded(rad * 0.6, Math.max(3, h * 0.09), w - rad * 1.2, sh, sh / 2));
    c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(0, h - Math.max(4, h * 0.1), w, h);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = rgba(PAD, 0.55); c.stroke(rounded(1.5, 1.5, w - 3, h - 3, rad - 1.5));
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.stroke(body);
    c.restore();
  },
};

export const BOUNCE_THEME: MenuTheme = {
  font: SHRIKHAND,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: RED, secondary: BLUE, board: DUSK, trim: 0xffd83a,
    label: '#ffffff', labelStroke: INK, muted: '#b9b0dc', accent: '#ffd83a',
    heading: '#ffd83a', body: '#f1edff', icon: 0xffffff, shade: NIGHT,
  },
  logo: {
    fill: ['#ffffff', '#ffe36b', '#ff9a3c', '#ff4f8b'],
    outline: INK,
    outlineWidth: 0.12,
    rim: rgba(PURPLE),
    depth: '#3a1d6e',
    shadow: 'rgba(0,0,0,0.6)',
    size: 128,
    lineHeight: 0.95,
    emblem: { draw: bounceEmblem, size: 230, overlap: 0.26 },
  },
  skin: barPainter,
  frame: { border: STRIP_BORDER, notes: duskCard, vignette: 0.45, dim: 0.22 },
  overlays: { lose: '#ff8a80', win: '#7dff9a', titles: ['wrong'] },
  hud: HUD_SKIN,
};
