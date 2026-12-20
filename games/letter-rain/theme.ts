// Letter Rain's menu theme (src/core/menu-theme.ts): letter tiles in a rainy night, in the game's
// own colours: the blue-to-violet night sky, the cream tiles, the gold tile, the royal blue of the
// shuffle button and the cyan of a hint. Baloo 2 for the round, heavy title, drawn like the game's
// cream tiles. Every button is a letter tile: a rounded square-cornered face over a darker lip, a
// soft sheen, raindrops beaded on it and a value in its corner, PLAY the gold tile with its star,
// the rest the shuffle blue. The switches sit in a row of empty board slots, a string of raindrops
// and little blank tiles frames the screen with a rain cloud in each corner, the how-to is written
// on the night glass of the board with drops running down it, and a cloud raining letter tiles
// stands behind the logo. Every piece is painted once on a canvas under the Ayvago intro; nothing
// here runs in play.
import { shadeColor, type HudSkin, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';
import { BALOO_2 } from '@core/fonts/baloo-2';

/** The SEND button's face: a green plank in the theme skin (PlayScene). */
export const SEND_GREEN = 0x2fbf71;

const GOLD = 0xf6b42a, BLUE = 0x4361ee, NIGHT = 0x1d1b4a, VIOLET = 0x40235f, SKY = 0x173a5e, CYAN = 0x7df9ff;
const CREAM = 0xfff3d6, INK = '#1b1540';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rr(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A raindrop (a teardrop pointing up) of height `h`, its round end centred at (x, y). */
function drop(c: CanvasRenderingContext2D, x: number, y: number, h: number, fill: string, shine = true): void {
  const r = h * 0.34;
  c.save();
  c.beginPath();
  c.moveTo(x, y - h + r);
  c.bezierCurveTo(x + r * 0.35, y - h * 0.5, x + r, y - r * 0.4, x + r, y);
  c.arc(x, y, r, 0, Math.PI);
  c.bezierCurveTo(x - r, y - r * 0.4, x - r * 0.35, y - h * 0.5, x, y - h + r);
  c.closePath();
  c.fillStyle = fill; c.fill();
  if (shine) { c.fillStyle = 'rgba(255,255,255,0.75)'; c.beginPath(); c.ellipse(x - r * 0.38, y - r * 0.2, r * 0.18, r * 0.32, -0.3, 0, Math.PI * 2); c.fill(); }
  c.restore();
}

/** A five-pointed star. */
function star(c: CanvasRenderingContext2D, x: number, y: number, R: number, fill: string): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rad = i % 2 ? R * 0.45 : R;
    c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  c.closePath(); c.fillStyle = fill; c.fill();
}

/** A puffy rain cloud, `w` wide, its base centred at (x, y). */
function cloud(c: CanvasRenderingContext2D, x: number, y: number, w: number, top: string, bottom: string): void {
  const u = w / 100;
  const p = new Path2D();
  p.moveTo(x - 46 * u, y);
  p.arc(x - 30 * u, y - 14 * u, 18 * u, Math.PI * 0.75, Math.PI * 1.6);
  p.arc(x - 4 * u, y - 26 * u, 25 * u, Math.PI * 1.15, Math.PI * 1.9);
  p.arc(x + 26 * u, y - 16 * u, 20 * u, Math.PI * 1.35, Math.PI * 0.2);
  p.lineTo(x + 40 * u, y);
  p.closePath();
  const g = c.createLinearGradient(0, y - 50 * u, 0, y);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  c.fillStyle = g; c.fill(p);
  c.lineWidth = Math.max(1.5, 3 * u); c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(p);
}

/** One letter tile as the game paints it: lip, gradient face, sheen, rim, the letter and its value. */
function tile(c: CanvasRenderingContext2D, x: number, y: number, s: number, ch: string, gold: boolean, value: string): void {
  const r = s * 0.2, lip = s * 0.08;
  c.fillStyle = gold ? '#b37208' : '#c7a271'; c.fill(rr(x, y + lip, s, s - lip, r));
  const g = c.createLinearGradient(0, y, 0, y + s - lip);
  g.addColorStop(0, gold ? '#fff2a8' : '#fffaf0'); g.addColorStop(1, gold ? '#f6b42a' : '#f1ddb8');
  c.fillStyle = g; c.fill(rr(x, y, s, s - lip, r));
  c.fillStyle = 'rgba(255,255,255,0.5)'; c.fill(rr(x + s * 0.08, y + s * 0.05, s * 0.84, s * 0.3, r * 0.7));
  c.lineWidth = Math.max(1, s * 0.03); c.strokeStyle = INK; c.stroke(rr(x, y, s, s, r));
  c.fillStyle = gold ? '#5c3b00' : '#2b2d42';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `800 ${Math.round(s * 0.62)}px "${BALOO_2}", "Fredoka", sans-serif`;
  c.fillText(ch, x + s / 2, y + s * 0.5);
  c.font = `800 ${Math.round(s * 0.2)}px "${BALOO_2}", "Fredoka", sans-serif`;
  c.fillText(value, x + s * 0.8, y + s * 0.74);
}

/** A row of empty board slots (the switch's track and the notes card share it). */
function slots(c: CanvasRenderingContext2D, w: number, h: number, size: number, a: number): void {
  c.fillStyle = `rgba(255,255,255,${a})`;
  const gap = size * 0.14;
  for (let y = gap; y + size <= h; y += size + gap) for (let x = gap; x + size <= w; x += size + gap) c.fill(rr(x, y, size, size, size * 0.2));
}

/**
 * The skin. A button or plate is a letter tile: an ink outline, a darker lip under the face, the
 * face in its colour from light to dark with the tile's sheen, three raindrops beaded on it and a
 * value in the bottom-right corner (wide buttons); PLAY wears the gold tile's star. Hover lights a
 * hint-cyan ring round it, as the game rings a hinted tile; a press pushes the face onto its lip;
 * the chosen switch segment has the gold rim; a disabled one is slate. A knob is a round tile. The
 * track is a strip of the board's empty slots; the board a pane of night glass. The plate under
 * the Ayvago logo is the night indigo, so its white letters read.
 */
const tilePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'track') {
    const outer = rr(0, 0, w, h, Math.min(16, h * 0.3));
    c.fillStyle = INK; c.fill(outer);
    c.save(); c.clip(outer);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(0x0b1020)); g.addColorStop(1, rgba(NIGHT));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    slots(c, w, h, h * 0.36, 0.06);
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(0, 0, w, 4);
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,0.18)'; c.stroke(rr(1.5, 1.5, w - 3, h - 3, Math.min(14, h * 0.3)));
    return;
  }
  if (kind === 'board') {
    const outer = rr(0, 0, w, h, Math.min(24, h / 3));
    c.save();
    c.shadowColor = 'rgba(5,4,20,0.6)'; c.shadowBlur = 16; c.shadowOffsetY = 6;
    c.fillStyle = INK; c.fill(outer);
    c.restore();
    c.save(); c.clip(outer);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(0x232a5c)); g.addColorStop(1, rgba(NIGHT));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.18)'; c.stroke(rr(3, 3, w - 6, h - 6, Math.min(21, h / 3)));
    return;
  }
  const col = off ? 0x6b6f86 : kind === 'plate' && o.color === P.board ? NIGHT : o.color;
  const lip = Math.max(5, Math.round(h * 0.1));
  const r = kind === 'round' ? Math.min(w, h) / 2 : Math.min(22, h * 0.26);
  const sink = down ? lip * 0.7 : 0;
  // the ink outline and the shadow, then the lip
  c.save();
  c.shadowColor = over ? rgba(CYAN, 0.9) : 'rgba(5,4,20,0.55)'; c.shadowBlur = over ? 20 : 8; c.shadowOffsetY = down ? 1 : 4;
  c.fillStyle = INK; c.fill(rr(0, 0, w, h, r));
  c.restore();
  const f = 3;
  c.fillStyle = rgba(shadeColor(col, -0.42)); c.fill(rr(f, f + lip, w - f * 2, h - f * 2 - lip, r - f));
  const face = rr(f, f + sink, w - f * 2, h - f * 2 - lip, r - f);
  const g = c.createLinearGradient(0, f + sink, 0, h - lip);
  g.addColorStop(0, rgba(shadeColor(col, 0.32))); g.addColorStop(1, rgba(shadeColor(col, -0.12)));
  c.fillStyle = g; c.fill(face);
  c.save(); c.clip(face);
  // the tile's sheen across the top
  const sh = c.createLinearGradient(0, f + sink, 0, f + sink + h * 0.45);
  sh.addColorStop(0, 'rgba(255,255,255,0.5)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = sh; c.fill(rr(f + 6, f + sink + 4, w - f * 2 - 12, h * 0.38, r * 0.7));
  if (!off && kind === 'button' && w >= 150) {
    // raindrops beaded on the face, and the value in the corner, as on a letter tile
    const d = Math.max(7, h * 0.15);
    drop(c, w * 0.11, h * 0.58 + sink, d, 'rgba(255,255,255,0.32)');
    drop(c, w * 0.17, h * 0.34 + sink, d * 0.7, 'rgba(255,255,255,0.28)');
    drop(c, w * 0.86, h * 0.36 + sink, d * 0.8, 'rgba(255,255,255,0.3)');
    if (o.color === P.primary) star(c, w * 0.07 + 6, h * 0.24 + sink, Math.max(6, h * 0.1), '#ffffff');
    c.fillStyle = rgba(shadeColor(col, -0.5), 0.75);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `800 ${Math.round(Math.max(11, h * 0.2))}px "${BALOO_2}", "Fredoka", sans-serif`;
    c.fillText(o.color === P.primary ? '10' : '1', w - f - h * 0.2, h - lip - h * 0.2 + sink);
  }
  c.restore();
  c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.5)'; c.stroke(rr(f + 2, f + sink + 2, w - f * 2 - 4, h - f * 2 - lip - 4, r - f - 2));
  if (on || over) {
    c.save();
    c.shadowColor = over ? rgba(CYAN) : rgba(P.trim); c.shadowBlur = 10;
    c.lineWidth = 4; c.strokeStyle = over ? rgba(CYAN) : rgba(P.trim); c.stroke(rr(1.5, 1.5, w - 3, h - 3, r));
    c.restore();
  }
};

/** The how-to card: a pane of the board's night glass with faint slots and drops running down it. */
const glassCard: NotesPainter = (c, w, h) => {
  const outer = rr(0, 0, w, h, 22);
  c.save();
  c.shadowColor = 'rgba(5,4,20,0.65)'; c.shadowBlur = 18; c.shadowOffsetY = 8;
  c.fillStyle = INK; c.fill(outer);
  c.restore();
  const inner = rr(4, 4, w - 8, h - 8, 19);
  c.save(); c.clip(inner);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, rgba(0x24346a)); g.addColorStop(1, rgba(0x2e1f58));
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  slots(c, w, h, 46, 0.035);
  // drops running down the glass: a trail and a bead
  let s = 11;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < Math.round(w / 70); i++) {
    const x = 16 + rnd() * (w - 32), y0 = rnd() * h * 0.5, len = 20 + rnd() * h * 0.4;
    const tr = c.createLinearGradient(0, y0, 0, y0 + len);
    tr.addColorStop(0, 'rgba(160,196,255,0)'); tr.addColorStop(1, 'rgba(160,196,255,0.22)');
    c.strokeStyle = tr; c.lineWidth = 2.5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y0); c.lineTo(x + 1, y0 + len); c.stroke();
    drop(c, x + 1, y0 + len + 3, 9 + rnd() * 5, 'rgba(190,215,255,0.35)');
  }
  c.restore();
  c.lineWidth = 2; c.strokeStyle = rgba(CYAN, 0.4); c.stroke(rr(7, 7, w - 14, h - 14, 16));
  c.lineWidth = 1; c.strokeStyle = 'rgba(255,210,63,0.35)'; c.stroke(rr(11, 11, w - 22, h - 22, 13));
  // a gold tile and a cream one resting in the corners
  tile(c, w - 44, 14, 30, '★', true, '');
  tile(c, 14, h - 44, 26, '', false, '');
};

/** Round the screen: a string of raindrops and little blank tiles, a rain cloud in each corner. */
const RAIN_BORDER: BorderStyle = {
  thick: 22,
  inset: 4,
  edge(c, len, thick) {
    c.strokeStyle = 'rgba(11,16,32,0.8)'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(0, 5); c.lineTo(len, 5); c.stroke();
    c.strokeStyle = rgba(CYAN, 0.55); c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(0, 5); c.lineTo(len, 5); c.stroke();
    for (let x = 18, k = 0; x < len - 12; x += 24, k++) {
      if (k % 6 === 3) {
        const s = thick - 8;
        tile(c, x - s / 2, 6, s, '', k % 12 === 3, '');
      } else drop(c, x, 6 + (thick - 8) * (k % 2 ? 0.55 : 0.75), (thick - 8) * (k % 2 ? 0.55 : 0.75), k % 3 ? 'rgba(160,196,255,0.95)' : 'rgba(125,249,255,0.95)');
    }
  },
  corner: {
    size: 60,
    inset: 2,
    draw(c, s) {
      c.save();
      c.shadowColor = 'rgba(5,4,20,0.5)'; c.shadowBlur = 5; c.shadowOffsetY = 2;
      cloud(c, s * 0.5, s * 0.56, s * 0.9, '#ffffff', '#c3b9f0');
      c.restore();
      drop(c, s * 0.34, s * 0.86, s * 0.16, '#a0c4ff');
      drop(c, s * 0.6, s * 0.94, s * 0.13, '#7df9ff');
    },
  },
};

/** The emblem: a rain cloud raining letter tiles (a gold one among them) through the night. */
export function rainEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  // a round patch of night sky
  c.save();
  c.beginPath(); c.arc(50 * u, 52 * u, 46 * u, 0, Math.PI * 2); c.clip();
  const g = c.createLinearGradient(0, 6 * u, 0, 98 * u);
  g.addColorStop(0, rgba(SKY)); g.addColorStop(1, rgba(VIOLET));
  c.fillStyle = g; c.fillRect(0, 0, size, size);
  c.strokeStyle = 'rgba(160,196,255,0.35)'; c.lineWidth = 1.5 * u; c.lineCap = 'round';
  for (const [x, y] of [[14, 40], [26, 64], [70, 58], [86, 44], [80, 80], [40, 86]]) { c.beginPath(); c.moveTo(x * u, y * u); c.lineTo((x - 3) * u, (y + 9) * u); c.stroke(); }
  c.restore();
  c.lineWidth = 3 * u; c.strokeStyle = 'rgba(255,255,255,0.85)';
  c.beginPath(); c.arc(50 * u, 52 * u, 46 * u, 0, Math.PI * 2); c.stroke();
  // the cloud and the tiles falling from it
  cloud(c, 50 * u, 34 * u, 74 * u, '#ffffff', '#c3b9f0');
  c.save(); c.translate(22 * u, 46 * u); c.rotate(-0.22); tile(c, 0, 0, 24 * u, 'A', false, '1'); c.restore();
  c.save(); c.translate(40 * u, 58 * u); c.rotate(0.08); tile(c, 0, 0, 28 * u, 'K', true, '1'); c.restore();
  c.save(); c.translate(70 * u, 44 * u); c.rotate(0.24); tile(c, 0, 0, 22 * u, 'E', false, '1'); c.restore();
  drop(c, 32 * u, 86 * u, 8 * u, '#a0c4ff');
  drop(c, 74 * u, 80 * u, 7 * u, '#7df9ff');
  c.restore();
}

/**
 * The HUD chips: a tile of the board's night glass (the ink outline, a darker lip along the foot
 * like a letter tile's, a sheen across the top, a cyan hairline) with a raindrop beaded in the
 * corner of each end. Baloo 2 digits in cream.
 */
const HUD_SKIN: HudSkin = {
  pad: 10,
  font: BALOO_2,
  weight: '800',
  text: '#fff3d6',
  caption: '#ffd23f',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const r = Math.min(14, h * 0.3), lip = Math.max(4, Math.round(h * 0.09));
    c.save();
    c.shadowColor = 'rgba(5,4,20,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = INK; c.fill(rr(0, 0, w, h, r));
    c.restore();
    c.fillStyle = rgba(shadeColor(NIGHT, -0.35)); c.fill(rr(2.5, 2.5 + lip, w - 5, h - 5 - lip, r - 2));
    const face = rr(2.5, 2.5, w - 5, h - 5 - lip, r - 2);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(36,52,106,0.96)'); g.addColorStop(1, 'rgba(46,31,88,0.96)');
    c.fillStyle = g; c.fill(face);
    c.save(); c.clip(face);
    const sh = c.createLinearGradient(0, 0, 0, h * 0.45);
    sh.addColorStop(0, 'rgba(255,255,255,0.22)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = sh; c.fillRect(0, 0, w, h * 0.45);
    c.restore();
    c.lineWidth = 1.5; c.strokeStyle = rgba(CYAN, 0.45); c.stroke(rr(4.5, 4.5, w - 9, h - 9 - lip, r - 4));
    if (w > h + 2) for (const x of [9, w - 9]) drop(c, x, 13, 8, 'rgba(190,225,255,0.55)', false);
    c.restore();
  },
};

export const RAIN_THEME: MenuTheme = {
  font: BALOO_2,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: GOLD, secondary: BLUE, board: NIGHT, trim: 0xffd23f,
    label: '#ffffff', labelStroke: INK, muted: '#b9b6ff', accent: '#ffd23f',
    heading: '#ffd23f', body: '#e8e9ff', icon: 0xffffff, shade: 0x120f33,
  },
  logo: {
    fill: ['#ffffff', rgba(CREAM), '#f2cf8a'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#7df9ff',
    depth: '#3b2d7a',
    shadow: 'rgba(5,4,20,0.6)',
    size: 132,
    lineHeight: 0.86,
    emblem: { draw: rainEmblem, size: 220, overlap: 0.24 },
  },
  skin: tilePainter,
  frame: { border: RAIN_BORDER, notes: glassCard, vignette: 0.5, dim: 0.08 },
  overlays: { lose: '#ff8fa3', win: '#ffd23f', titles: ['boardFull'] },
  pieces: [{ kind: 'button', w: 300, h: 96, color: SEND_GREEN }, { kind: 'button', w: 280, h: 96, color: SEND_GREEN }],
  hud: HUD_SKIN,
};
