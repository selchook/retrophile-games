// Secret Word's menu theme (src/core/menu-theme.ts): a codebreaker's dossier at night, in the
// game's own colours (the teal-to-violet night, cream tiles, the green / amber / grey marks).
// Saira Stencil One, as stamped on a secret file; a cream logo with a green rim over a gold
// padlock standing on a guess row of marked tiles. The buttons are the game's painted blocks (PLAY
// the green of a right letter, the rest the keyboard's slate blue) on a darker lip with a gloss
// band; hover lights an amber glow, the chosen switch segment a gold rim. The switch sits in a
// dark slot, a guess row of little marked tiles runs round the screen with a padlock in each
// corner, and the how-to is written on a manila dossier page with a folder tab, a paper clip and a
// red padlock stamp. Every piece is painted once on a canvas under the Ayvago intro; nothing here
// runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { SAIRA_STENCIL_ONE } from '@core/fonts/saira-stencil-one';
import { AMBER, CREAM, GOLD, GREEN, GREY } from './art';

const SLATE = 0x5865b0, NIGHT = 0x1c2c4f, STAMP = '#c0392b';
const INK = '#1b1838';
const FACE = `"${SAIRA_STENCIL_ONE}", "Nunito", sans-serif`;

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A tile of the game: a block in its mark's colour on a darker lip, with a gloss band; s wide at (x, y). */
function tile(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: number, letter = '', ink = '#ffffff'): void {
  const r = s * 0.19, lip = Math.max(2, s * 0.07);
  c.fillStyle = rgba(shadeColor(col, -0.4)); c.fill(rounded(x, y + lip, s, s - lip, r));
  c.fillStyle = rgba(col); c.fill(rounded(x, y, s, s - lip, r));
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.fill(rounded(x + s * 0.08, y + s * 0.06, s * 0.84, s * 0.26, r * 0.7));
  if (letter) {
    c.fillStyle = ink; c.font = `${Math.round(s * 0.62)}px ${FACE}`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(letter, x + s / 2, y + (s - lip) * 0.54);
  }
}

/** A padlock: a gold shackle over a body with a keyhole; the body `w` wide, its top-left at (x, y). */
function padlock(c: CanvasRenderingContext2D, x: number, y: number, w: number, body = GOLD): void {
  const h = w * 0.82;
  c.save();
  c.lineCap = 'round';
  c.strokeStyle = '#b9c2d6'; c.lineWidth = w * 0.16;
  c.beginPath(); c.arc(x + w / 2, y, w * 0.3, Math.PI, 0); c.lineTo(x + w * 0.8, y + h * 0.15); c.moveTo(x + w * 0.2, y); c.lineTo(x + w * 0.2, y + h * 0.15); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = w * 0.05;
  c.beginPath(); c.arc(x + w / 2, y, w * 0.3, Math.PI * 1.1, Math.PI * 1.45); c.stroke();
  c.restore();
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = w * 0.15; c.shadowOffsetY = w * 0.05;
  c.fillStyle = rgba(shadeColor(body, -0.35)); c.fill(rounded(x, y + w * 0.06, w, h, w * 0.16));
  c.restore();
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, rgba(shadeColor(body, 0.3))); g.addColorStop(1, rgba(body));
  c.fillStyle = g; c.fill(rounded(x, y, w, h, w * 0.16));
  c.fillStyle = '#2a2140';
  c.beginPath(); c.arc(x + w / 2, y + h * 0.42, w * 0.1, 0, Math.PI * 2); c.fill();
  c.fillRect(x + w / 2 - w * 0.045, y + h * 0.45, w * 0.09, h * 0.28);
}

/**
 * The block: a rounded face in the piece's colour on a darker lip, lighter at the top, with a
 * gloss band (the game's tiles and keys). Hover glows amber, a press pushes the face onto its lip,
 * the chosen switch segment wears a gold rim, a disabled block is the grey of a wrong letter. The
 * track is a dark slot with a faint row of empty slots; the board the night panel with a cream rim.
 */
const blockPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    const shape = rounded(0, 0, w, h, sunk ? h / 2 : 22);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = sunk ? 6 : 16; c.shadowOffsetY = sunk ? 1 : 6;
    c.fillStyle = sunk ? '#0f1630' : rgba(NIGHT); c.fill(shape);
    c.restore();
    c.save(); c.clip(shape);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sunk ? 'rgba(0,0,0,0.5)' : 'rgba(52,195,201,0.18)');
    g.addColorStop(1, sunk ? 'rgba(0,0,0,0)' : 'rgba(58,47,99,0.35)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.restore();
    c.lineWidth = 2.5; c.strokeStyle = sunk ? 'rgba(255,247,234,0.25)' : 'rgba(255,247,234,0.55)';
    c.stroke(rounded(1.25, 1.25, w - 2.5, h - 2.5, sunk ? (h - 2.5) / 2 : 21));
    return;
  }
  const col = off ? GREY : o.color;
  const lip = 7, fh = h - lip;
  const rad = round ? Math.min(w, fh) / 2 : Math.min(fh * 0.3, 22);
  const top = down ? lip - 2 : 0;
  const face = (y: number, i = 0): Path2D => {
    if (!round) return rounded(i, y + i, w - i * 2, fh - i * 2, rad - i);
    const p = new Path2D(); p.arc(w / 2, y + fh / 2, Math.min(w, fh) / 2 - i, 0, Math.PI * 2); return p;
  };
  c.save();
  c.shadowColor = over ? rgba(AMBER, 0.95) : 'rgba(0,0,0,0.5)';
  c.shadowBlur = over ? 22 : 8; c.shadowOffsetY = over ? 0 : 3;
  c.fillStyle = rgba(shadeColor(col, -0.42)); c.fill(face(lip));
  c.restore();
  const body = c.createLinearGradient(0, top, 0, top + fh);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0.04 : 0.22)));
  body.addColorStop(1, rgba(shadeColor(col, -0.08)));
  c.fillStyle = body; c.fill(face(top));
  if (!off && !down) {
    c.save(); c.clip(face(top));
    c.fillStyle = 'rgba(255,255,255,0.3)';
    if (round) { c.beginPath(); c.ellipse(w / 2, top + fh * 0.28, w * 0.32, fh * 0.16, 0, 0, Math.PI * 2); c.fill(); }
    else c.fill(rounded(8, top + 5, w - 16, fh * 0.3, rad * 0.7));
    c.restore();
  }
  c.lineWidth = 2; c.strokeStyle = rgba(shadeColor(col, -0.5), 0.85); c.stroke(face(top, 1));
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.9); c.shadowBlur = over ? 12 : 6;
    c.lineWidth = 4; c.strokeStyle = rgba(P.trim); c.stroke(face(top, 2));
    c.restore();
  }
};

/**
 * The dossier page behind the how-to and on the pause and result screens: manila paper with a
 * folder tab, faint rules, a paper clip at the top and a red padlock stamp in the corner.
 */
const dossierCard: NotesPainter = (c, w, h) => {
  const tabW = Math.min(180, w * 0.3), tabH = 16;
  const shape = new Path2D();
  shape.roundRect(0, tabH, w, h - tabH, 16);
  shape.roundRect(24, 0, tabW, tabH + 18, 10);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 20; c.shadowOffsetY = 8;
  c.fillStyle = '#efdcaa'; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#f6e7bd'); g.addColorStop(1, '#e6cf98');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(120,90,40,0.12)';
  for (let y = tabH + 40; y < h - 8; y += 30) c.fillRect(18, y, w - 36, 2);
  // the red padlock stamp, bottom right, a little turned
  c.save();
  c.translate(w - 46, h - 34); c.rotate(-0.18);
  c.globalAlpha = 0.45;
  c.strokeStyle = STAMP; c.lineWidth = 3;
  c.strokeRect(-28, -20, 56, 40);
  c.lineWidth = 1.5; c.strokeRect(-23, -15, 46, 30);
  c.fillStyle = STAMP;
  c.beginPath(); c.roundRect(-9, -4, 18, 14, 3); c.fill();
  c.lineWidth = 3; c.beginPath(); c.arc(0, -4, 6, Math.PI, 0); c.stroke();
  c.restore();
  c.restore();
  c.lineWidth = 2; c.strokeStyle = 'rgba(120,90,40,0.55)'; c.stroke(shape);
  // a paper clip over the top edge
  c.save();
  c.translate(w - 110, tabH - 10);
  c.strokeStyle = '#9aa3b8'; c.lineWidth = 4; c.lineCap = 'round';
  c.beginPath(); c.roundRect(0, 0, 22, 54, 11); c.stroke();
  c.beginPath(); c.roundRect(5, 8, 12, 36, 6); c.stroke();
  c.restore();
};

/** The emblem: a gold padlock standing on a guess row of marked tiles (green, amber, grey, green). */
export function secretEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 0, 4 * u, 0, 0, 50 * u);
  halo.addColorStop(0, 'rgba(52,195,201,0.35)'); halo.addColorStop(1, 'rgba(52,195,201,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  const s = 19 * u, gap = 3 * u, row = [GREEN, AMBER, GREY, GREEN], x0 = -(row.length * s + (row.length - 1) * gap) / 2;
  row.forEach((col, i) => tile(c, x0 + i * (s + gap), 14 * u, s, col, '?'));
  padlock(c, -15 * u, -26 * u, 30 * u);
  c.restore();
}

/** Round the screen: a guess row of little marked tiles; a padlock in each corner. */
const ROW_BORDER: BorderStyle = {
  thick: 20,
  inset: 10,
  edge(c, len, thick) {
    const s = 15, step = 22, y = (thick - s) / 2;
    const marks = [GREY, GREY, AMBER, GREY, GREEN, GREY, AMBER, CREAM];
    let k = 0;
    for (let x = 6; x + s <= len - 4; x += step, k++) {
      c.globalAlpha = 0.85;
      tile(c, x, y, s, marks[k % marks.length]);
    }
    c.globalAlpha = 1;
  },
  corner: {
    size: 48,
    inset: 6,
    draw(c, size) {
      padlock(c, size * 0.22, size * 0.3, size * 0.56);
    },
  },
};

/**
 * The HUD chips: dark keys of the game's keyboard, a slate block on a darker lip with a gloss band
 * and a cream hairline rim (all in the end caps or along the run, so the chip stretches cleanly).
 * The square one is the pause button.
 */
const HUD_SKIN: HudSkin = {
  pad: 10,
  // the house face for the readouts: the stencil's 0 reads as two brackets
  text: '#ffffff',
  caption: '#ffd04a',
  chip(c, w, h, pad) {
    c.translate(pad, pad);
    const lip = 5, fh = h - lip, r = Math.min(fh * 0.3, 14);
    const col = shadeColor(SLATE, -0.42);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = rgba(shadeColor(col, -0.5)); c.fill(rounded(0, lip, w, fh, r));
    c.restore();
    const body = c.createLinearGradient(0, 0, 0, fh);
    body.addColorStop(0, rgba(shadeColor(col, 0.18)));
    body.addColorStop(1, rgba(shadeColor(col, -0.2)));
    c.fillStyle = body; c.fill(rounded(0, 0, w, fh, r));
    c.fillStyle = 'rgba(255,255,255,0.13)'; c.fill(rounded(6, 4, w - 12, fh * 0.3, r * 0.6));
    c.lineWidth = 2; c.strokeStyle = rgba(shadeColor(col, -0.6), 0.9); c.stroke(rounded(1, 1, w - 2, fh - 2, r - 1));
    c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,247,234,0.4)'; c.stroke(rounded(3, 3, w - 6, fh - 6, r - 3));
  },
};

export const SECRET_THEME: MenuTheme = {
  font: SAIRA_STENCIL_ONE,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: GREEN, secondary: SLATE, board: NIGHT, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#a6b0d4', accent: '#ffd04a',
    heading: '#b3261e', body: '#2b2340', icon: 0xffffff, shade: 0x0b1226,
  },
  logo: {
    fill: ['#ffffff', '#fff3d6', '#ffd99a'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#2fb36d',
    depth: '#14203a',
    shadow: 'rgba(0,0,0,0.55)',
    size: 132,
    upper: true,
    lineHeight: 0.95,
    emblem: { draw: secretEmblem, size: 210, overlap: 0.26 },
  },
  skin: blockPainter,
  frame: { border: ROW_BORDER, notes: dossierCard, vignette: 0.55, dim: 0.25 },
  overlays: { lose: '#c62828', win: '#1e7a4a' },
  hud: HUD_SKIN,
};
