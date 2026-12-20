// Memory Match's menu theme (src/core/menu-theme.ts): a picture-card game laid out on a blue felt
// table, in the game's own colours (the card back's brand red and darker diamonds, its gold
// medallion, the paper face, the navy table). Baloo 2, round and friendly like the Kenney animal
// faces; a gold logo with a red rim over two cards, a face-down back and a face-up panda. The
// buttons are cards themselves (a white card rim round a coloured face with the back's diamond
// print and a gloss band; PLAY the back's red, the rest a sky blue); hover lights a gold glow, the
// chosen switch segment a gold rim. The switch sits in a dark slot, a row of little cards (backs
// and faces) runs round the screen with a fanned pair in each corner, and the how-to is written
// on a big paper card face with paw prints and red corner diamonds. Every piece is painted once
// on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type HudSkin, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';
import { BALOO_2 } from '@core/fonts/baloo-2';
import { GOLD, NAVY, RED, RED_DARK } from './board';

const SKY = 0x2f7fd8, PAPER = '#f3f2f2', PAPER_LOW = '#dfe6f2', INK = '#2a0d08';
export const FACE = `"${BALOO_2}", "Nunito", sans-serif`;

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** The back's diamond print over a region (already clipped): rows of small diamonds `s` apart. */
function diamonds(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, s: number, col: string): void {
  c.fillStyle = col;
  const d = s * 0.32;
  for (let yy = y + s / 2, k = 0; yy < y + h + s; yy += s, k++) {
    for (let xx = x + s / 2 + (k % 2) * (s / 2) - s; xx < x + w + s; xx += s) {
      c.beginPath(); c.moveTo(xx, yy - d); c.lineTo(xx + d, yy); c.lineTo(xx, yy + d); c.lineTo(xx - d, yy); c.closePath(); c.fill();
    }
  }
}

/** A card back: white rim, red face with the diamond print and the gold medallion; w×h at (x, y). */
function cardBack(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const r = w * 0.12, rim = Math.max(1.5, w * 0.06);
  c.fillStyle = '#ffffff'; c.fill(rounded(x, y, w, h, r));
  const inner = rounded(x + rim, y + rim, w - rim * 2, h - rim * 2, r * 0.7);
  c.fillStyle = rgba(RED); c.fill(inner);
  c.save(); c.clip(inner);
  diamonds(c, x + rim, y + rim, w - rim * 2, h - rim * 2, w * 0.2, rgba(RED_DARK));
  c.restore();
  const m = w * 0.17;
  c.fillStyle = rgba(GOLD); c.beginPath(); c.arc(x + w / 2, y + h / 2, m, 0, Math.PI * 2); c.fill();
  c.fillStyle = rgba(RED); c.beginPath(); c.arc(x + w / 2, y + h / 2, m * 0.6, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + w / 2, y + h / 2, m * 0.25, 0, Math.PI * 2); c.fill();
}

/** A card face: white rim, paper top and a pale blue lower half; w×h at (x, y). */
function cardFace(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const r = w * 0.12, rim = Math.max(1.5, w * 0.06);
  c.fillStyle = '#ffffff'; c.fill(rounded(x, y, w, h, r));
  c.fillStyle = PAPER; c.fill(rounded(x + rim, y + rim, w - rim * 2, h - rim * 2, r * 0.7));
  c.fillStyle = PAPER_LOW; c.fill(rounded(x + rim, y + h / 2, w - rim * 2, h / 2 - rim, r * 0.7));
}

/** A panda face in the Kenney round style: white head, dark ears and eye patches, a nose; radius r. */
function panda(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.fillStyle = '#4a4a4f';
  c.beginPath(); c.arc(x - r * 0.78, y - r * 0.62, r * 0.38, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(x + r * 0.78, y - r * 0.62, r * 0.38, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#e9e9ee'; c.beginPath(); c.ellipse(x, y + r * 0.5, r * 0.72, r * 0.42, 0, 0, Math.PI * 2); c.fill();
  for (const s of [-1, 1]) {
    c.fillStyle = '#4a4a4f'; c.beginPath(); c.ellipse(x + s * r * 0.38, y - r * 0.05, r * 0.27, r * 0.31, s * -0.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + s * r * 0.38, y - r * 0.08, r * 0.14, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#1d1d22'; c.beginPath(); c.arc(x + s * r * 0.38, y - r * 0.08, r * 0.08, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = '#3a3a40'; c.beginPath(); c.ellipse(x, y + r * 0.3, r * 0.16, r * 0.1, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#3a3a40'; c.lineWidth = r * 0.07; c.lineCap = 'round';
  c.beginPath(); c.arc(x - r * 0.1, y + r * 0.42, r * 0.1, 0.2, Math.PI - 0.2); c.arc(x + r * 0.1, y + r * 0.42, r * 0.1, 0.2, Math.PI - 0.2); c.stroke();
}

/** A paw print: a pad and four toes, s across. */
function paw(c: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number, col: string): void {
  c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = col;
  c.beginPath(); c.ellipse(0, s * 0.12, s * 0.28, s * 0.22, 0, 0, Math.PI * 2); c.fill();
  for (const [tx, ty] of [[-0.3, -0.18], [-0.1, -0.34], [0.1, -0.34], [0.3, -0.18]]) {
    c.beginPath(); c.ellipse(tx * s, ty * s, s * 0.1, s * 0.13, 0, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

/**
 * The card button: a white card rim round a face in the piece's colour, lighter at the top, with
 * the back's diamond print and a gloss band, on a darker lip. Hover glows gold, a press pushes the
 * face onto its lip, the chosen switch segment wears a gold rim, a disabled card is grey. The
 * track is a dark slot; the board the navy felt with a white card rim.
 */
const cardPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  if (kind === 'track' || kind === 'board') {
    const sunk = kind === 'track';
    const shape = rounded(0, 0, w, h, sunk ? h / 2 : 24);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = sunk ? 6 : 16; c.shadowOffsetY = sunk ? 1 : 6;
    c.fillStyle = sunk ? '#0c1626' : '#1a3152'; c.fill(shape);
    c.restore();
    c.save(); c.clip(shape);
    if (!sunk) diamonds(c, 0, 0, w, h, 44, 'rgba(40,71,116,0.55)');
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sunk ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.restore();
    c.lineWidth = sunk ? 2.5 : 4; c.strokeStyle = sunk ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.85)';
    c.stroke(rounded(sunk ? 1.25 : 2, sunk ? 1.25 : 2, w - (sunk ? 2.5 : 4), h - (sunk ? 2.5 : 4), sunk ? (h - 2.5) / 2 : 22));
    return;
  }
  const col = off ? 0x8a93a6 : o.color;
  const lip = 7, fh = h - lip;
  const rad = round ? Math.min(w, fh) / 2 : Math.min(fh * 0.3, 20);
  const top = down ? lip - 2 : 0;
  const face = (y: number, i = 0): Path2D => {
    if (!round) return rounded(i, y + i, w - i * 2, fh - i * 2, rad - i);
    const p = new Path2D(); p.arc(w / 2, y + fh / 2, Math.min(w, fh) / 2 - i, 0, Math.PI * 2); return p;
  };
  // the lip, with the shadow or the hover glow
  c.save();
  c.shadowColor = over ? rgba(GOLD, 0.95) : 'rgba(0,0,0,0.5)';
  c.shadowBlur = over ? 22 : 8; c.shadowOffsetY = over ? 0 : 3;
  c.fillStyle = rgba(shadeColor(col, -0.45)); c.fill(face(lip));
  c.restore();
  // the white card rim, then the coloured face inside it
  c.fillStyle = off ? '#d5d9e2' : '#ffffff'; c.fill(face(top));
  const rim = round ? 4 : 5;
  const inner = face(top, rim);
  const body = c.createLinearGradient(0, top, 0, top + fh);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0.04 : 0.18)));
  body.addColorStop(1, rgba(shadeColor(col, -0.1)));
  c.fillStyle = body; c.fill(inner);
  c.save(); c.clip(inner);
  diamonds(c, 0, top, w, fh, round ? 16 : 22, rgba(shadeColor(col, -0.22), 0.55));
  if (!off && !down) {
    c.fillStyle = 'rgba(255,255,255,0.28)';
    if (round) { c.beginPath(); c.ellipse(w / 2, top + fh * 0.3, w * 0.3, fh * 0.15, 0, 0, Math.PI * 2); c.fill(); }
    else c.fill(rounded(rim + 6, top + rim + 3, w - rim * 2 - 12, fh * 0.28, rad * 0.6));
  }
  c.restore();
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.9); c.shadowBlur = over ? 12 : 6;
    c.lineWidth = 4; c.strokeStyle = rgba(P.trim); c.stroke(face(top, 2));
    c.restore();
  }
};

/**
 * The paper picture card behind the how-to and on the pause, result and level-clear screens: a
 * white card rim round the paper face (pale blue lower half), paw prints walking across it and a
 * red diamond in the two top corners like a playing card's pips.
 */
const pictureCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 22);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 20; c.shadowOffsetY = 8;
  c.fillStyle = '#ffffff'; c.fill(shape);
  c.restore();
  const inner = rounded(10, 10, w - 20, h - 20, 16);
  c.fillStyle = PAPER; c.fill(inner);
  c.save(); c.clip(inner);
  const g = c.createLinearGradient(0, h * 0.45, 0, h);
  g.addColorStop(0, 'rgba(223,230,242,0)'); g.addColorStop(0.35, PAPER_LOW); g.addColorStop(1, '#d3ddef');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  // paw prints walking across the card
  const steps = Math.max(4, Math.round(w / 110));
  for (let k = 0; k < steps; k++) {
    const t = (k + 0.5) / steps;
    paw(c, 40 + t * (w - 80), h * 0.78 - t * h * 0.5 + (k % 2 ? 14 : -14), 34, 1.1, 'rgba(42,64,110,0.08)');
  }
  c.restore();
  c.lineWidth = 2; c.strokeStyle = 'rgba(42,64,110,0.18)'; c.stroke(inner);
  // the corner pips, in the two top corners (clear of the text below)
  for (const [x, y] of [[28, 30], [w - 28, 30]]) {
    c.fillStyle = rgba(RED);
    c.beginPath(); c.moveTo(x, y - 11); c.lineTo(x + 8, y); c.lineTo(x, y + 11); c.lineTo(x - 8, y); c.closePath(); c.fill();
  }
};

/** The emblem: two cards side by side, a face-down back and a face-up panda, with gold sparkles. */
export function memoryEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  const halo = c.createRadialGradient(0, 0, 4 * u, 0, 0, 50 * u);
  halo.addColorStop(0, 'rgba(255,210,63,0.35)'); halo.addColorStop(1, 'rgba(255,210,63,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  const cw = 34 * u, ch = 44 * u;
  const card = (x: number, rot: number, draw: () => void): void => {
    c.save(); c.translate(x, 2 * u); c.rotate(rot);
    c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 6 * u; c.shadowOffsetY = 2 * u;
    c.fillStyle = '#ffffff'; c.fill(rounded(-cw / 2, -ch / 2, cw, ch, cw * 0.12));
    c.shadowColor = 'transparent';
    draw();
    c.restore();
  };
  card(-17 * u, -0.22, () => cardBack(c, -cw / 2, -ch / 2, cw, ch));
  card(17 * u, 0.2, () => { cardFace(c, -cw / 2, -ch / 2, cw, ch); panda(c, 0, 2 * u, 10.5 * u); });
  // sparkles
  c.fillStyle = rgba(GOLD);
  for (const [x, y, s] of [[0, -33, 6], [-36, -24, 4], [37, 26, 4.5]]) {
    c.beginPath();
    c.moveTo(x * u, (y - s) * u); c.quadraticCurveTo(x * u, y * u, (x + s) * u, y * u);
    c.quadraticCurveTo(x * u, y * u, x * u, (y + s) * u); c.quadraticCurveTo(x * u, y * u, (x - s) * u, y * u);
    c.quadraticCurveTo(x * u, y * u, x * u, (y - s) * u); c.fill();
  }
  c.restore();
}

/** Round the screen: a row of little cards, backs and faces with a coloured dot; a fanned pair in each corner. */
const CARD_BORDER: BorderStyle = {
  thick: 22,
  inset: 10,
  edge(c, len, thick) {
    const w = 13, h = 17, step = 22, y = (thick - h) / 2;
    const dots = ['#ffffff', '#3ecf6e', '#f7c21a', '#f49ac1', '#a5672f'];
    let k = 0;
    for (let x = 6; x + w <= len - 4; x += step, k++) {
      c.globalAlpha = 0.9;
      if (k % 2 === 0) cardBack(c, x, y, w, h);
      else {
        cardFace(c, x, y, w, h);
        c.fillStyle = dots[(k >> 1) % dots.length];
        c.beginPath(); c.arc(x + w / 2, y + h / 2, 3.6, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1; c.stroke();
      }
    }
    c.globalAlpha = 1;
  },
  corner: {
    size: 50,
    inset: 4,
    draw(c, size) {
      const w = size * 0.42, h = w * 1.3;
      c.save(); c.translate(size * 0.42, size * 0.52); c.rotate(-0.3);
      cardBack(c, -w / 2, -h / 2, w, h);
      c.restore();
      c.save(); c.translate(size * 0.6, size * 0.5); c.rotate(0.22);
      cardFace(c, -w / 2, -h / 2, w, h);
      panda(c, 0, h * 0.02, w * 0.28);
      c.restore();
    },
  },
};

/**
 * The HUD chips: a card lying on the felt, face down in the table's navy (the white card rim, a
 * darker lip under it, a gloss band), with a red diamond pip in each end like a playing card's.
 * Baloo 2 digits in white.
 */
const HUD_SKIN: HudSkin = {
  pad: 10,
  font: BALOO_2,
  weight: '800',
  text: '#ffffff',
  caption: '#ffd23f',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(14, h * 0.3), lip = 3;
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = '#9aa6bc'; c.fill(rounded(0, lip, w, h - lip, rad));
    c.restore();
    c.fillStyle = '#ffffff'; c.fill(rounded(0, 0, w, h - lip, rad));
    const inner = rounded(3.5, 3.5, w - 7, h - lip - 7, rad - 3);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#24426c'); g.addColorStop(1, rgba(NAVY));
    c.fillStyle = g; c.fill(inner);
    c.save(); c.clip(inner);
    c.fillStyle = 'rgba(255,255,255,0.14)'; c.fillRect(0, 4, w, (h - lip) * 0.3);
    c.restore();
    if (w > h + 2) for (const x of [11, w - 11]) {
      const y = (h - lip) / 2, d = 4;
      c.fillStyle = rgba(RED);
      c.beginPath(); c.moveTo(x, y - d); c.lineTo(x + d * 0.75, y); c.lineTo(x, y + d); c.lineTo(x - d * 0.75, y); c.closePath(); c.fill();
    }
    c.restore();
  },
};

export const MEMORY_THEME: MenuTheme = {
  font: BALOO_2,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: RED, secondary: SKY, board: NAVY, trim: GOLD,
    label: '#ffffff', labelStroke: INK, muted: '#a9b8d4', accent: '#ffd23f',
    heading: '#d0281a', body: '#24304a', icon: 0xffffff, shade: 0x08111f,
  },
  logo: {
    fill: ['#fffbe8', '#ffe57a', '#ffc21a'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#ec3013',
    depth: '#7a1309',
    shadow: 'rgba(0,0,0,0.55)',
    size: 132,
    upper: true,
    lineHeight: 0.95,
    emblem: { draw: memoryEmblem, size: 210, overlap: 0.26 },
  },
  skin: cardPainter,
  frame: { border: CARD_BORDER, notes: pictureCard, vignette: 0.55, dim: 0.25 },
  overlays: { lose: '#d0281a', win: '#1e8a4a', titles: ['timeUp'] },
  hud: HUD_SKIN,
  // the level-clear card and the online tally (PlayScene), painted ahead
  cards: [{ w: 600, h: 480 }, { w: 600, h: 300 }],
};
