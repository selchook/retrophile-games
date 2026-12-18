// Couch Hop's menu theme (src/core/menu-theme.ts): a cosy living room in cushions. Buttons are plump
// velvet cushions in the button's colour (coral for the main actions, teal for the rest) with gold
// piping and a fabric button in the middle; boards are buttoned (tufted) plum velvet like a sofa back,
// framed in warm wood; the how-to, pause and result cards are cream quilted pillows with a stitched
// seam. A twisted piping cord runs round the screen with a tasselled button at each corner. The
// logo's emblem is a sofa on the glowing floor with a child hopping over it. HUD chips are little
// plum cushions with a stitched seam and gold piping. Display face: Grandstander Black (SIL OFL,
// covers Turkish); body text stays Nunito. The menu itself is the core's: PLAY, Easy / Normal and the
// how-to; the run's rooms are on the home map after PLAY (one place per choice).
import { shadeColor, type MenuTheme, type SkinPainter, type BorderStyle, type HudSkin } from '@core';
import { GRANDSTANDER } from '@core/fonts/grandstander';
import { prebakeScreens, screenCards } from './screens';
import { prebakePlay } from './hud';
import { INK, PLUM, PLUM_DARK, CORAL, TEAL, GOLD, CREAM, WOOD, GREEN, css, rng, velvet, tufts, stitch, piping, lavaFloor } from './paint';

// ------------------------------------------------------------------ the skin

export const cushionPainter: SkinPainter = (c, kind, w, h, o) => {
  const down = o.state === 'down', off = o.state === 'off', on = o.state === 'on', over = o.state === 'over';
  const base = off ? 0x8a7a86 : o.color;
  c.save();
  if (kind === 'board' || kind === 'plate') {
    const board = kind === 'board';
    const rad = board ? 26 : 16;
    // the wooden frame
    c.save(); c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 20; c.shadowOffsetY = 10;
    c.fillStyle = css(WOOD); c.beginPath(); c.roundRect(0, 4, w, h - 4, rad); c.fill(); c.restore();
    const wg = c.createLinearGradient(0, 4, 0, h);
    wg.addColorStop(0, css(shadeColor(WOOD, 0.25))); wg.addColorStop(1, css(shadeColor(WOOD, -0.25)));
    c.fillStyle = wg; c.beginPath(); c.roundRect(0, 4, w, h - 4, rad); c.fill();
    c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
    // the buttoned velvet inside
    const m = board ? 14 : 8;
    const inner = new Path2D(); inner.roundRect(m, 4 + m, w - 2 * m, h - 4 - 2 * m, rad - 6);
    c.save(); c.clip(inner);
    velvet(c, m, 4 + m, w - 2 * m, h - 4 - 2 * m, board ? PLUM : shadeColor(PLUM, 0.08), o.seed + w * 7 + h);
    if (board) tufts(c, m, 4 + m, w - 2 * m, h - 4 - 2 * m, 64, PLUM);
    // a soft light from above
    const lg = c.createLinearGradient(0, 4 + m, 0, h);
    lg.addColorStop(0, 'rgba(255,230,255,0.12)'); lg.addColorStop(1, 'rgba(0,0,0,0.12)');
    c.fillStyle = lg; c.fillRect(0, 0, w, h);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = INK; c.stroke(inner);
    piping(c, m + 3, 4 + m + 3, w - 2 * m - 6, h - 4 - 2 * m - 6, rad - 8, GOLD, 2.5);
    c.restore();
    return;
  }
  if (kind === 'track') {
    c.fillStyle = css(PLUM_DARK, 0.85); c.beginPath(); c.roundRect(0, 0, w, h, h / 2); c.fill();
    stitch(c, 4, 4, w - 8, h - 8, (h - 8) / 2, 'rgba(246,201,90,0.6)', 1.4);
    c.restore();
    return;
  }
  // a cushion: round for knobs, plump rounded rect for buttons
  const lip = kind === 'round' ? 6 : Math.min(8, h * 0.14);
  const dy = down ? lip - 1 : 0;
  const rad = kind === 'round' ? Math.min(w, h) / 2 : Math.min((h - lip) / 2.1, 22);
  const shape = (yy: number) => { const p = new Path2D(); if (kind === 'round') p.ellipse(w / 2, yy + (h - lip) / 2, w / 2, (h - lip) / 2, 0, 0, Math.PI * 2); else p.roundRect(0, yy, w, h - lip, rad); return p; };
  // the warm glow when hovered or chosen
  if (over || on) { c.save(); c.shadowColor = on ? 'rgba(255,210,110,1)' : 'rgba(255,160,90,1)'; c.shadowBlur = over ? 20 : 14; c.fillStyle = css(GOLD); c.fill(shape(dy)); c.restore(); }
  // the underside
  c.save(); c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = down ? 3 : 9; c.shadowOffsetY = down ? 1 : 5;
  c.fillStyle = css(shadeColor(base, -0.5)); c.fill(shape(lip)); c.restore();
  c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(shape(lip));
  // the plump face: brighter in the middle, darker at the seams
  const face = shape(dy);
  c.save(); c.clip(face);
  velvet(c, 0, dy, w, h - lip, base, o.seed + w * 3 + h);
  const pg = c.createRadialGradient(w / 2, dy + (h - lip) * 0.42, 4, w / 2, dy + (h - lip) * 0.5, Math.max(w, h) * 0.62);
  pg.addColorStop(0, 'rgba(255,255,255,0.22)'); pg.addColorStop(0.6, 'rgba(255,255,255,0)'); pg.addColorStop(1, 'rgba(40,10,30,0.28)');
  c.fillStyle = pg; c.fillRect(0, 0, w, h);
  c.restore();
  c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(face);
  if (kind !== 'round' && h >= 40 && w >= 80) {
    piping(c, 5, dy + 5, w - 10, h - lip - 10, Math.max(4, rad - 5), over || on ? 0xffe08a : GOLD, 2.2);
    // buttons pinned at the two ends
    for (const bx of [16, w - 16]) {
      const by = dy + (h - lip) / 2;
      const dg = c.createRadialGradient(bx, by, 0, bx, by, 9);
      dg.addColorStop(0, 'rgba(0,0,0,0.35)'); dg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = dg; c.beginPath(); c.arc(bx, by, 9, 0, Math.PI * 2); c.fill();
      c.fillStyle = css(shadeColor(base, -0.2)); c.beginPath(); c.arc(bx, by, 3.6, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.4)'; c.beginPath(); c.arc(bx - 1, by - 1.2, 1.5, 0, Math.PI * 2); c.fill();
    }
  } else if (kind === 'round') {
    stitch(c, 6, dy + 6, w - 12, h - lip - 12, (Math.min(w, h - lip) - 12) / 2, 'rgba(255,240,220,0.5)', 1.3);
  }
  if (over || on) { c.lineWidth = 2.5; c.strokeStyle = on ? '#ffe08a' : '#ffc07a'; c.stroke(face); }
  c.restore();
};

// ------------------------------------------------------------------ the frame: a piping cord and tasselled buttons

function edgeCord(c: CanvasRenderingContext2D, len: number, thick: number): void {
  c.save();
  const y = thick / 2;
  c.lineCap = 'round';
  c.lineWidth = thick * 0.8; c.strokeStyle = css(shadeColor(CORAL, -0.45));
  c.beginPath(); c.moveTo(0, y + 1); c.lineTo(len, y + 1); c.stroke();
  c.lineWidth = thick * 0.62; c.strokeStyle = css(CORAL);
  c.beginPath(); c.moveTo(0, y); c.lineTo(len, y); c.stroke();
  // the twist
  c.strokeStyle = css(GOLD, 0.85); c.lineWidth = 1.6;
  for (let x = 0; x < len; x += 9) { c.beginPath(); c.moveTo(x, y + thick * 0.28); c.lineTo(x + 6, y - thick * 0.28); c.stroke(); }
  c.restore();
}

function cornerTassel(c: CanvasRenderingContext2D, s: number): void {
  const u = s / 100;
  c.save();
  // the tassel hanging down-right from the button
  c.save(); c.translate(30 * u, 30 * u); c.rotate(-0.6);
  c.fillStyle = css(GOLD); c.strokeStyle = INK; c.lineWidth = 1.8 * u;
  c.beginPath(); c.moveTo(-5 * u, 6 * u); c.lineTo(5 * u, 6 * u); c.lineTo(10 * u, 44 * u); c.lineTo(-10 * u, 44 * u); c.closePath(); c.fill(); c.stroke();
  c.strokeStyle = css(shadeColor(GOLD, -0.35)); c.lineWidth = 1.2 * u;
  for (let i = -8; i <= 8; i += 4) { c.beginPath(); c.moveTo(i * 0.6 * u, 14 * u); c.lineTo(i * u, 43 * u); c.stroke(); }
  c.fillStyle = css(CORAL); c.strokeStyle = INK; c.lineWidth = 1.8 * u;
  c.beginPath(); c.roundRect(-7 * u, 8 * u, 14 * u, 8 * u, 3 * u); c.fill(); c.stroke();
  c.restore();
  // the big tufted button
  c.save(); c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 8 * u; c.shadowOffsetY = 3 * u;
  c.fillStyle = css(PLUM); c.beginPath(); c.arc(28 * u, 28 * u, 22 * u, 0, Math.PI * 2); c.fill(); c.restore();
  const g = c.createRadialGradient(22 * u, 20 * u, 2 * u, 28 * u, 28 * u, 22 * u);
  g.addColorStop(0, css(shadeColor(PLUM, 0.45))); g.addColorStop(1, css(shadeColor(PLUM, -0.2)));
  c.fillStyle = g; c.beginPath(); c.arc(28 * u, 28 * u, 22 * u, 0, Math.PI * 2); c.fill();
  c.lineWidth = 2.2 * u; c.strokeStyle = INK; c.stroke();
  piping(c, 12 * u, 12 * u, 32 * u, 32 * u, 16 * u, GOLD, 2 * u);
  c.fillStyle = css(shadeColor(PLUM, -0.35)); c.beginPath(); c.arc(28 * u, 28 * u, 5 * u, 0, Math.PI * 2); c.fill();
  c.restore();
}

export const CUSHION_BORDER: BorderStyle = { thick: 10, inset: 6, edge: edgeCord, corner: { size: 84, draw: cornerTassel, inset: 2 } };

// ------------------------------------------------------------------ the cards

/** The cards behind the how-to, the pause and the result: a cream quilted pillow. */
export function paintCard(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 18; c.shadowOffsetY = 8;
  c.fillStyle = css(CREAM); c.beginPath(); c.roundRect(0, 6, w, h - 6, 22); c.fill();
  c.restore();
  c.save(); c.beginPath(); c.roundRect(0, 6, w, h - 6, 22); c.clip();
  const g = c.createRadialGradient(w / 2, h * 0.4, 10, w / 2, h * 0.45, Math.max(w, h) * 0.72);
  g.addColorStop(0, '#fffaf0'); g.addColorStop(0.7, css(CREAM)); g.addColorStop(1, '#e8cfae');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  // quilting: a soft diamond grid
  c.strokeStyle = 'rgba(160,110,80,0.14)'; c.lineWidth = 1.2;
  for (let i = -h; i < w + h; i += 46) {
    c.beginPath(); c.moveTo(i, 6); c.lineTo(i + h, h); c.stroke();
    c.beginPath(); c.moveTo(i + h, 6); c.lineTo(i, h); c.stroke();
  }
  c.restore();
  stitch(c, 12, 18, w - 24, h - 30, 16, 'rgba(200,100,70,0.55)', 1.8);
  piping(c, 3, 9, w - 6, h - 12, 20, CORAL, 3);
  c.lineWidth = 2.5; c.strokeStyle = INK; c.beginPath(); c.roundRect(1.5, 7.5, w - 3, h - 9, 21); c.stroke();
}

// ------------------------------------------------------------------ the emblem

/** A sofa on the glowing floor, a child hopping over it, bubbles and a teddy on the cushion. */
export function couchEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  // the warm halo
  const halo = c.createRadialGradient(0, 14 * u, 8 * u, 0, 14 * u, 52 * u);
  halo.addColorStop(0, 'rgba(255,190,90,0.7)'); halo.addColorStop(1, 'rgba(255,120,40,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  // the glowing floor, an oval
  c.save();
  c.beginPath(); c.ellipse(0, 34 * u, 44 * u, 12 * u, 0, 0, Math.PI * 2); c.clip();
  lavaFloor(c, -46 * u, 20 * u, 92 * u, 28 * u, 11);
  c.restore();
  c.lineWidth = 2 * u; c.strokeStyle = INK; c.beginPath(); c.ellipse(0, 34 * u, 44 * u, 12 * u, 0, 0, Math.PI * 2); c.stroke();
  // bubbles
  for (const [bx, by, br] of [[-34, 36, 3.2], [30, 38, 2.6], [36, 31, 1.8]] as [number, number, number][]) {
    c.fillStyle = '#ffe08a'; c.beginPath(); c.arc(bx * u, by * u, br * u, 0, Math.PI * 2); c.fill();
  }
  // the sofa
  const so = (x: number, y: number, w: number, h: number, r: number, col: number) => {
    c.fillStyle = css(col); c.beginPath(); c.roundRect(x * u, y * u, w * u, h * u, r * u); c.fill();
    c.lineWidth = 2 * u; c.strokeStyle = INK; c.stroke();
  };
  so(-30, 4, 60, 22, 6, shadeColor(CORAL, -0.18));    // the back
  so(-34, 16, 12, 18, 5, CORAL);                      // arms
  so(22, 16, 12, 18, 5, CORAL);
  so(-23, 18, 46, 12, 4, shadeColor(CORAL, 0.12));     // the seat
  c.fillStyle = '#6a3a1a'; c.fillRect(-30 * u, 33 * u, 4 * u, 4 * u); c.fillRect(26 * u, 33 * u, 4 * u, 4 * u);
  // tufting on the back
  c.fillStyle = css(shadeColor(CORAL, -0.45));
  for (const bx of [-16, 0, 16]) { c.beginPath(); c.arc(bx * u, 11 * u, 1.5 * u, 0, Math.PI * 2); c.fill(); }
  // a teddy on the seat
  c.save(); c.translate(12 * u, 14 * u);
  c.fillStyle = '#c8864a'; c.strokeStyle = INK; c.lineWidth = 1.4 * u;
  c.beginPath(); c.arc(-4 * u, -6 * u, 2.4 * u, 0, Math.PI * 2); c.arc(4 * u, -6 * u, 2.4 * u, 0, Math.PI * 2); c.fill(); c.stroke();
  c.beginPath(); c.arc(0, -2 * u, 5 * u, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#5a3018'; c.beginPath(); c.arc(-1.8 * u, -3 * u, 0.8 * u, 0, Math.PI * 2); c.arc(1.8 * u, -3 * u, 0.8 * u, 0, Math.PI * 2); c.fill();
  c.restore();
  // the hopping child: a joyful silhouette in a star pose, motion arcs under it
  c.save(); c.translate(-6 * u, -26 * u); c.rotate(-0.12);
  c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 2 * u; c.setLineDash([3 * u, 3 * u]);
  c.beginPath(); c.arc(-14 * u, 26 * u, 22 * u, -Math.PI * 0.95, -Math.PI * 0.55); c.stroke();
  c.setLineDash([]);
  c.fillStyle = css(TEAL); c.strokeStyle = INK; c.lineWidth = 2 * u; c.lineCap = 'round'; c.lineJoin = 'round';
  // limbs
  const limb = (x1: number, y1: number, x2: number, y2: number, col: string) => { c.strokeStyle = INK; c.lineWidth = 6.4 * u; c.beginPath(); c.moveTo(x1 * u, y1 * u); c.lineTo(x2 * u, y2 * u); c.stroke(); c.strokeStyle = col; c.lineWidth = 3.8 * u; c.stroke(); };
  limb(-3, 2, -13, -8, '#f2c690'); limb(3, 2, 13, -9, '#f2c690');
  limb(-2, 12, -11, 21, '#3a5ab0'); limb(2, 12, 10, 19, '#3a5ab0');
  c.fillStyle = css(TEAL); c.strokeStyle = INK; c.lineWidth = 2 * u;
  c.beginPath(); c.roundRect(-6 * u, -1 * u, 12 * u, 15 * u, 4 * u); c.fill(); c.stroke();
  c.fillStyle = '#f2c690'; c.beginPath(); c.arc(0, -7 * u, 6 * u, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#5a3018'; c.beginPath(); c.arc(0, -10 * u, 6 * u, Math.PI * 1.05, Math.PI * 1.95); c.fill();
  c.restore();
  c.restore();
}

// ------------------------------------------------------------------ the HUD chips

export const HUD_SKIN: HudSkin = {
  pad: 10,
  font: GRANDSTANDER,
  weight: '900',
  text: '#fff6ea',
  caption: '#ffd27a',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(18, h / 2.2);
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = css(PLUM_DARK); c.beginPath(); c.roundRect(0, 0, w, h, rad); c.fill();
    c.shadowColor = 'transparent';
    c.save(); c.beginPath(); c.roundRect(0, 0, w, h, rad); c.clip();
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(140,84,160,0.95)'); g.addColorStop(0.55, 'rgba(92,48,112,0.94)'); g.addColorStop(1, 'rgba(52,24,66,0.95)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,230,255,0.12)'; c.beginPath(); c.roundRect(4, 3, w - 8, h * 0.4, rad * 0.7); c.fill();
    c.restore();
    stitch(c, 4.5, 4.5, w - 9, h - 9, Math.max(2, rad - 4), 'rgba(255,226,170,0.55)', 1.2);
    c.lineWidth = 2.2; c.strokeStyle = css(GOLD, 0.95); c.beginPath(); c.roundRect(1.1, 1.1, w - 2.2, h - 2.2, rad); c.stroke();
    c.restore();
  },
};

// ------------------------------------------------------------------ the theme

export const COUCH_THEME: MenuTheme = {
  font: GRANDSTANDER,
  fontScale: 0.92,
  palette: {
    primary: CORAL, secondary: TEAL, board: PLUM, trim: GOLD,
    label: '#fff8ee', labelStroke: INK, muted: '#e4cfe8', accent: '#ffd27a',
    heading: '#a83c22', body: '#3a1c30', icon: 0xfff4e6, shade: 0x1a0c1e,
  },
  logo: {
    fill: ['#fffbe0', '#ffd860', '#ff9a3a', '#e8502a'],
    outline: INK,
    rim: '#fff0c8',
    depth: '#5a1c3a',
    size: 136,
    emblem: { draw: couchEmblem, size: 250, overlap: 0.3 },
  },
  skin: cushionPainter,
  frame: { border: CUSHION_BORDER, notes: paintCard, vignette: 0.5, dim: 0.16 },
  overlays: { lose: '#c8402e', win: '#2f8f5a', adColor: GREEN, titles: ['loseHearts', 'winAll'] },
  hud: HUD_SKIN,
  // the room-clear card in the orientation this run was given (read by the core at boot)
  get cards() { return screenCards(); },
  prebake: (scene) => { prebakeScreens(scene); prebakePlay(scene); },
};

void rng;
