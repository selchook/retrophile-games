// Paint Roll's menu theme (src/core/menu-theme.ts): a painter's maze, in the colours of the game's
// own board (violet wall blocks, a night-violet floor) and its six paints. Rubik Wet Paint, a bold
// face dripping with paint, for the logo, labels and the in-play headings. The buttons are paint
// tiles laid on the floor: a glossy tile in its colour with a lit top edge, a shaded foot and wet
// paint running off its bottom edge; round pieces are the game's ball (white, ringed in the
// colour); hover glows yellow, a press pushes the tile down. A row of the maze's wall blocks runs
// round the screen with a paint splash in each corner, the how-to sits on a stretch of floor
// framed in wall blocks with a freshly painted lane along its foot, and the emblem is a small
// maze with the ball rolling out of its painted trail. Every piece is painted once on a canvas
// under the Ayvago intro; nothing here runs in play except the level-clear card.
import { shadeColor, type HudSkin, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';
import { RUBIK_WET_PAINT } from '@core/fonts/rubik-wet-paint';
import { PALETTE } from './symbols';
import { WALL, WALL_HI, WALL_LO, WALL_LINE, FLOOR, FLOOR_DOT, BG } from './board';

/** The level select's page arrows (PlayScene), in the theme skin. */
export const PAGE_BTN = { w: 140, h: 90 };

const [RED, BLUE, YELLOW, GREEN] = PALETTE;
const INK = '#120a24';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** One wall block of the maze: violet face, lit top, shaded foot, dark grout. */
function block(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  c.fillStyle = rgba(WALL); c.fillRect(x, y, w, h);
  c.fillStyle = rgba(WALL_HI); c.fillRect(x, y, w, h * 0.18);
  c.fillStyle = rgba(WALL_LO); c.fillRect(x, y + h * 0.82, w, h * 0.18);
  c.lineWidth = 2; c.strokeStyle = rgba(WALL_LINE); c.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

/** Wet paint running off an edge at y: a few rounded drips of seeded length. */
function drips(c: CanvasRenderingContext2D, x0: number, x1: number, y: number, col: number, maxLen: number, seed: number): void {
  let s = seed * 9301 + 49297;
  const rnd = (): number => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  c.fillStyle = rgba(col);
  const n = Math.max(1, Math.floor((x1 - x0) / 46));
  for (let k = 0; k < n; k++) {
    const x = x0 + ((k + 0.3 + rnd() * 0.4) * (x1 - x0)) / n;
    const len = maxLen * (0.35 + rnd() * 0.65), r = Math.max(2.5, maxLen * 0.22);
    c.beginPath();
    c.moveTo(x - r, y - 2);
    c.lineTo(x - r, y + len - r);
    c.arc(x, y + len - r, r, Math.PI, 0, true);
    c.lineTo(x + r, y - 2);
    c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.beginPath(); c.arc(x - r * 0.35, y + len - r * 1.2, r * 0.3, 0, Math.PI * 2); c.fill();
    c.fillStyle = rgba(col);
  }
}

/** The game's ball: white, ringed in a colour, a dark outer line, a soft shine. */
function ball(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: number): void {
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(x + r * 0.1, y + r * 0.16, r, 0, Math.PI * 2); c.fill();
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d9d4ea');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.lineWidth = Math.max(2, r * 0.24); c.strokeStyle = rgba(col);
  c.beginPath(); c.arc(x, y, r - c.lineWidth / 2, 0, Math.PI * 2); c.stroke();
  c.lineWidth = Math.max(1, r * 0.08); c.strokeStyle = INK;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
  c.fillStyle = rgba(col); c.beginPath(); c.arc(x, y, r * 0.3, 0, Math.PI * 2); c.fill();
}

/** A paint splash: a blob with round splats thrown round it. */
function splash(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: number, seed: number): void {
  let s = seed * 7919 + 104729;
  const rnd = (): number => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  c.fillStyle = rgba(col);
  c.beginPath();
  for (let k = 0; k <= 16; k++) {
    const a = (k / 16) * Math.PI * 2, rr = r * (0.78 + rnd() * 0.32);
    if (k === 0) c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath(); c.fill();
  for (let k = 0; k < 6; k++) {
    const a = rnd() * Math.PI * 2, d = r * (1.15 + rnd() * 0.45), rr = r * (0.1 + rnd() * 0.14);
    c.beginPath(); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, rr, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = 'rgba(255,255,255,0.35)';
  c.beginPath(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.22, 0, Math.PI * 2); c.fill();
}

/**
 * The paint skin. Buttons and plates are glossy paint tiles (a lit top edge, a shaded foot, paint
 * running off the bottom), knobs the game's ball; hover glows yellow, the chosen segment wears a
 * yellow ring, a press pushes the tile down, a disabled one is bare floor. The switch track is a
 * floor lane with its studs, the boards a wall of blocks.
 */
const paintPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  if (kind === 'track') {
    const lane = rounded(0, 0, w, h, h / 2);
    c.fillStyle = rgba(FLOOR); c.fill(lane);
    c.save(); c.clip(lane);
    c.fillStyle = rgba(FLOOR_DOT);
    for (let x = h / 2; x < w; x += h) { c.beginPath(); c.arc(x, h / 2, Math.max(2, h * 0.08), 0, Math.PI * 2); c.fill(); }
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(0, 0, w, 4);
    c.restore();
    c.lineWidth = 3; c.strokeStyle = rgba(WALL_LINE); c.stroke(lane);
    return;
  }
  if (kind === 'board') {
    const B = 30;
    c.save(); c.clip(rounded(0, 0, w, h, 12));
    for (let y = 0; y < h; y += B) for (let x = -((y / B) % 2) * B / 2; x < w; x += B) block(c, x, y, B, Math.min(B, h - y));
    c.restore();
    c.lineWidth = 3; c.strokeStyle = INK; c.stroke(rounded(0, 0, w, h, 12));
    return;
  }
  if (kind === 'round') {
    const r = Math.min(w, h) / 2 - 2, dy = down ? 2 : 0;
    c.save();
    if (over) { c.shadowColor = rgba(P.trim, 0.95); c.shadowBlur = 18; }
    ball(c, w / 2, h / 2 + dy, r, off ? 0x7a7488 : o.color);
    c.restore();
    if (on || over) { c.lineWidth = 3; c.strokeStyle = rgba(P.trim); c.beginPath(); c.arc(w / 2, h / 2 + dy, r + 2.5, 0, Math.PI * 2); c.stroke(); }
    return;
  }
  const col = off ? FLOOR : o.color;
  const dy = down ? 4 : 0;
  const rad = Math.min(h * 0.28, 18);
  const foot = Math.max(5, h * 0.1);
  // the tile's dark side under it (the tile sits on it; a press pushes the tile down onto it)
  c.fillStyle = rgba(shadeColor(col, -0.5)); c.fill(rounded(0, foot, w, h - foot + 2, rad));
  if (!off && !down) drips(c, rad, w - rad, h - 2, shadeColor(col, -0.08), 14, o.seed);
  const face = rounded(0, dy, w, h - foot, rad);
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.95) : 'rgba(10,4,24,0.5)';
  c.shadowBlur = over ? 20 : 8;
  c.shadowOffsetY = over ? 0 : 3;
  c.fillStyle = rgba(col); c.fill(face);
  c.restore();
  c.save(); c.clip(face);
  const g = c.createLinearGradient(0, dy, 0, dy + h - foot);
  g.addColorStop(0, rgba(shadeColor(col, off ? 0.1 : 0.32)));
  g.addColorStop(0.5, rgba(col));
  g.addColorStop(1, rgba(shadeColor(col, -0.18)));
  c.fillStyle = g; c.fillRect(0, dy, w, h);
  if (!off) {
    // the wet shine: a white band along the top, a glint at the right
    c.fillStyle = 'rgba(255,255,255,0.32)'; c.fill(rounded(rad * 0.6, dy + 5, w - rad * 1.2, Math.max(4, (h - foot) * 0.16), 4));
    c.fillStyle = 'rgba(255,255,255,0.8)';
    c.beginPath(); c.arc(w - rad - 4, dy + (h - foot) * 0.34, Math.max(2, h * 0.05), 0, Math.PI * 2); c.fill();
  } else {
    c.fillStyle = rgba(FLOOR_DOT);
    c.beginPath(); c.arc(w / 2, dy + (h - foot) / 2, Math.max(3, h * 0.07), 0, Math.PI * 2); c.fill();
  }
  c.restore();
  c.lineWidth = 3; c.strokeStyle = INK; c.stroke(face);
  if (on || over) { c.lineWidth = 3.5; c.strokeStyle = rgba(P.trim); c.stroke(rounded(-2, dy - 2, w + 4, h - foot + 4, rad + 2)); }
};

/**
 * The how-to card, the pause and result screens' card and the level-clear card: a stretch of the
 * maze's floor framed in wall blocks, a freshly painted lane along its foot dripping over the blocks.
 */
const floorCard: NotesPainter = (c, w, h) => {
  const F = 16;
  c.save();
  c.shadowColor = 'rgba(6,2,16,0.6)'; c.shadowBlur = 18; c.shadowOffsetY = 6;
  c.fillStyle = rgba(WALL); c.fill(rounded(0, 0, w, h, 14));
  c.restore();
  c.save(); c.clip(rounded(0, 0, w, h, 14));
  for (let x = 0; x < w; x += F * 2) { block(c, x, 0, F * 2, F); block(c, x, h - F, F * 2, F); }
  for (let y = F; y < h - F; y += F * 2) { block(c, 0, y, F, Math.min(F * 2, h - F - y)); block(c, w - F, y, F, Math.min(F * 2, h - F - y)); }
  c.restore();
  const pane = rounded(F, F, w - 2 * F, h - 2 * F, 6);
  c.fillStyle = rgba(FLOOR, 0.97); c.fill(pane);
  c.save(); c.clip(pane);
  // the floor's studs, faint
  c.fillStyle = rgba(FLOOR_DOT, 0.7);
  for (let y = F + 24; y < h - F; y += 48) for (let x = F + 24; x < w - F; x += 48) { c.beginPath(); c.arc(x, y, 3, 0, Math.PI * 2); c.fill(); }
  c.restore();
  c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(pane);
  // a freshly painted lane along the foot, on the wall blocks under the floor, running off them
  const n = PALETTE.length, seg = (w - 2 * F) / n;
  PALETTE.forEach((col, k) => {
    c.fillStyle = rgba(col); c.fillRect(F + k * seg, h - F + 1, seg + 1, 6);
    drips(c, F + k * seg + 6, F + (k + 1) * seg - 6, h - F + 6, col, F - 6, k + 3);
  });
  c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(F, h - F + 1, w - 2 * F, 1.5);
  c.lineWidth = 3; c.strokeStyle = INK; c.stroke(rounded(0, 0, w, h, 14));
};

/** The emblem: a small maze, its lanes painted red behind the ball that is rolling out of it, a splash where it started. */
export function paintEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  const halo = c.createRadialGradient(size / 2, size / 2, 4 * u, size / 2, size / 2, 50 * u);
  halo.addColorStop(0, 'rgba(155,79,216,0.45)'); halo.addColorStop(1, 'rgba(155,79,216,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  // a 6 x 6 maze (walls '#', floor '.', painted 'p') on a slight tilt
  const map = [
    '######',
    '#pppp#',
    '#p##p#',
    '#p#..#',
    '#pppp#',
    '######',
  ];
  const cs = 13 * u, ox = 50 * u - 3 * cs, oy = 48 * u - 3 * cs;
  c.save();
  c.translate(50 * u, 48 * u); c.rotate(-0.12); c.translate(-50 * u, -48 * u);
  c.fillStyle = 'rgba(0,0,0,0.45)'; c.fill(rounded(ox - 2 * u, oy + 3 * u, cs * 6 + 4 * u, cs * 6 + 4 * u, 4 * u));
  map.forEach((row, y) => [...row].forEach((ch, x) => {
    const px = ox + x * cs, py = oy + y * cs;
    if (ch === '#') { block(c, px, py, cs, cs); return; }
    c.fillStyle = rgba(FLOOR); c.fillRect(px, py, cs, cs);
    if (ch === 'p') {
      c.fillStyle = rgba(RED); c.fillRect(px + 1, py + 1, cs - 2, cs - 2);
      c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(px + 2, py + 2, cs - 4, 1.6 * u);
    } else {
      c.fillStyle = rgba(FLOOR_DOT); c.beginPath(); c.arc(px + cs / 2, py + cs / 2, 1.2 * u, 0, Math.PI * 2); c.fill();
    }
  }));
  c.restore();
  // splashes of the other paints round the maze
  splash(c, 15 * u, 82 * u, 7 * u, BLUE, 2);
  splash(c, 86 * u, 18 * u, 6 * u, YELLOW, 5);
  splash(c, 12 * u, 18 * u, 4.5 * u, GREEN, 8);
  // the ball rolling out at the bottom right with a red streak behind it
  c.strokeStyle = rgba(RED, 0.55); c.lineCap = 'round';
  for (const [k, wd] of [[0, 7], [1, 4]] as const) {
    c.lineWidth = wd * u; c.beginPath(); c.moveTo((62 + k * 2) * u, (66 - k * 5) * u); c.lineTo((76 + k) * u, (76 - k * 3) * u); c.stroke();
  }
  ball(c, 82 * u, 80 * u, 10 * u, RED);
}

/** Round the screen: a row of the maze's wall blocks, a paint splash on each corner. */
const WALL_BORDER: BorderStyle = {
  thick: 16,
  inset: 6,
  edge(c, len, thick) {
    for (let x = 0; x < len; x += thick * 2) block(c, x, 0, Math.min(thick * 2, len - x), thick);
  },
  corner: {
    size: 60,
    inset: 2,
    draw(c, size) {
      splash(c, size * 0.36, size * 0.36, size * 0.26, YELLOW, 11);
      ball(c, size * 0.36, size * 0.36, size * 0.17, RED);
    },
  },
};

/**
 * The HUD chips (MenuTheme.hud): a tile of the maze's night floor framed in the violet of its
 * wall blocks (lit top, shaded foot, dark grout), with a wet shine along the top and a drop of
 * fresh paint running off the foot at each end (red at the left, blue at the right). Drops and
 * glints sit in the end caps; the middle is a plain run the core's 3-slice can stretch.
 */
const PAINT_HUD: HudSkin = {
  pad: 14,
  text: '#ffffff',
  caption: '#ffd83a',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(12, h * 0.28), f = 5;
    const outer = rounded(0, 0, w, h, rad);
    c.save();
    c.shadowColor = 'rgba(10,4,24,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = rgba(WALL_LO); c.fill(outer);
    c.restore();
    // the wall-block frame: lit top, violet face, shaded foot
    const wg = c.createLinearGradient(0, 0, 0, h);
    wg.addColorStop(0, rgba(shadeColor(WALL_HI, 0.15))); wg.addColorStop(0.35, rgba(WALL_HI)); wg.addColorStop(1, rgba(WALL));
    c.fillStyle = wg; c.fill(outer);
    // the floor inside it
    const inner = rounded(f, f, w - f * 2, h - f * 2, rad - f + 1);
    const fg = c.createLinearGradient(0, f, 0, h - f);
    fg.addColorStop(0, rgba(shadeColor(FLOOR, -0.25))); fg.addColorStop(1, rgba(shadeColor(FLOOR, 0.05)));
    c.fillStyle = fg; c.fill(inner);
    c.lineWidth = 1.5; c.strokeStyle = rgba(WALL_LINE); c.stroke(inner);
    c.save(); c.clip(inner);
    c.fillStyle = 'rgba(255,255,255,0.1)'; c.fillRect(0, f + 2, w, Math.max(3, h * 0.12));
    c.restore();
    c.lineWidth = 2; c.strokeStyle = INK; c.stroke(rounded(1, 1, w - 2, h - 2, rad - 1));
    // a glint of wet paint at the top right
    c.fillStyle = 'rgba(255,255,255,0.75)';
    c.beginPath(); c.arc(w - f - 5, f + 5, 1.8, 0, Math.PI * 2); c.fill();
    // fresh paint running off the foot at each end
    // (a puddle of paint along the frame's foot, a drop hanging from it, as the menu's tiles drip)
    const drop = (x: number, col: number, len: number): void => {
      const r = 3.2, top = h - 4;
      c.fillStyle = rgba(col);
      c.beginPath();
      c.moveTo(x - r - 4, top); c.quadraticCurveTo(x - r, top, x - r * 0.75, top + 5);
      c.lineTo(x - r * 0.8, top + len - r); c.arc(x, top + len - r, r, Math.PI, 0, true);
      c.lineTo(x + r * 0.75, top + 5); c.quadraticCurveTo(x + r, top, x + r + 4, top);
      c.closePath(); c.fill();
      c.fillRect(x - r - 4, top - 1.5, (r + 4) * 2, 2);
      c.fillStyle = 'rgba(255,255,255,0.55)';
      c.beginPath(); c.arc(x - r * 0.35, top + len - r * 1.25, r * 0.32, 0, Math.PI * 2); c.fill();
    };
    // (shorter under the square pause button, clear of the chip row below it)
    const k = w === h ? 0.55 : 1;
    drop(Math.min(13, h * 0.3), RED, 13 * k);
    drop(w - Math.min(14, h * 0.32), BLUE, 10 * k);
    c.restore();
  },
};

export const PAINT_THEME: MenuTheme = {
  font: RUBIK_WET_PAINT,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: RED, secondary: BLUE, board: WALL, trim: YELLOW,
    label: '#ffffff', labelStroke: '#1a0f2e', muted: '#b9b0e0', accent: '#ffd83a',
    heading: '#45dcf2', body: '#f1ecff', icon: 0xffffff, shade: BG,
  },
  logo: {
    fill: ['#ffffff', '#ffe98a', '#ffb13a'],
    outline: '#1a0f2e',
    outlineWidth: 0.11,
    rim: '#9b4fd8',
    depth: '#3b2a7a',
    shadow: 'rgba(155,79,216,0.5)',
    size: 132,
    upper: true,
    lineHeight: 0.95,
    emblem: { draw: paintEmblem, size: 210, overlap: 0.18 },
  },
  skin: paintPainter,
  frame: { border: WALL_BORDER, notes: floorCard, vignette: 0.5, dim: 0.28 },
  overlays: { lose: '#ff8a7a', win: '#7dff8a', titles: ['setDone', 'allClear'] },
  // the level-clear card in play (PlayScene.levelClear)
  cards: [{ w: 600, h: 380 }],
  pieces: [{ kind: 'button', w: PAGE_BTN.w, h: PAGE_BTN.h }],
  hud: PAINT_HUD,
};
