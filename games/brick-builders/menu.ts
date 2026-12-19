// Brick Builders' menu theme (src/core/menu-theme.ts): toy bricks. Buttons are glossy plastic bricks
// in the button's colour (red for the main actions, blue for the rest) with a row of studs along the
// top and a darker lip under the face; boards are green studded baseplates with a yellow rim; the
// how-to, pause and result cards are white plates with studs along the top. A wall of bricks in four
// colours runs round the screen with a red 2×2 brick at each corner. The logo's emblem is a little
// stack of bricks with a flag and a trowel. HUD chips are blue bricks with two studs on each end.
// Display face: Bungee (SIL OFL, capitals only, covers Turkish); body text stays Nunito. The menu
// itself is the core's: PLAY, Easy / Normal and the how-to; the races, the crew and the workshop are
// on the build map after PLAY (one place per choice).
import { shadeColor, type MenuTheme, type SkinPainter, type BorderStyle, type HudSkin } from '@core';
import { BUNGEE } from '@core/fonts/bungee';
import { prebakeScreens, screenCards } from './screens';
import { prebakePlay } from './hud';
import { INK, RED, BLUE, YELLOW, GREEN, BASE, ORANGE, WHITE, css, stud, studTop, brickFace, isoBrick } from './paint';

// ------------------------------------------------------------------ the skin

export const brickPainter: SkinPainter = (c, kind, w, h, o) => {
  const st = o.state;
  const off = st === 'off';
  const base = off ? 0x9aa0b4 : o.color;
  c.save();
  if (kind === 'board' || kind === 'plate' && w > 300) {
    // a green baseplate: a yellow plastic rim, studs all over in a soft grid
    const rad = 22;
    c.save(); c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 18; c.shadowOffsetY = 9;
    c.fillStyle = css(shadeColor(YELLOW, -0.35)); c.beginPath(); c.roundRect(0, 6, w, h - 6, rad); c.fill(); c.restore();
    const rim = c.createLinearGradient(0, 0, 0, h);
    rim.addColorStop(0, css(shadeColor(YELLOW, 0.2))); rim.addColorStop(1, css(shadeColor(YELLOW, -0.12)));
    c.fillStyle = rim; c.beginPath(); c.roundRect(0, 0, w, h - 6, rad); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = css(shadeColor(YELLOW, -0.55)); c.stroke();
    const m = 12;
    const inner = new Path2D(); inner.roundRect(m, m, w - 2 * m, h - 6 - 2 * m, rad - 8);
    c.save(); c.clip(inner);
    const plate = kind === 'board' ? BASE : shadeColor(BASE, 0.06);
    const g = c.createLinearGradient(0, m, 0, h - m);
    g.addColorStop(0, css(shadeColor(plate, 0.1))); g.addColorStop(1, css(shadeColor(plate, -0.12)));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const step = 34;
    for (let y = m + step / 2; y < h - m; y += step) for (let x = m + step / 2; x < w - m; x += step) studTop(c, x, y, 9, plate);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = css(shadeColor(BASE, -0.5)); c.stroke(inner);
    c.restore();
    return;
  }
  if (kind === 'track') {
    c.fillStyle = css(shadeColor(BLUE, -0.55), 0.9); c.beginPath(); c.roundRect(0, 0, w, h, Math.min(12, h / 2)); c.fill();
    c.lineWidth = 2; c.strokeStyle = css(shadeColor(BLUE, -0.75)); c.stroke();
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(6, 3, w - 12, 3);
    c.restore();
    return;
  }
  if (kind === 'round') {
    // a round brick seen from above: a disc and a stud on it
    const r = Math.min(w, h) / 2 - 3, x = w / 2, y = h / 2 + (st === 'down' ? 2 : 0);
    if (st === 'over' || st === 'on') { c.save(); c.shadowColor = st === 'on' ? '#fff27a' : '#ffffff'; c.shadowBlur = 16; c.fillStyle = css(base); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.restore(); }
    c.save(); c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = st === 'down' ? 2 : 7; c.shadowOffsetY = st === 'down' ? 1 : 4;
    c.fillStyle = css(shadeColor(base, -0.42)); c.beginPath(); c.arc(x, y + 3, r, 0, Math.PI * 2); c.fill(); c.restore();
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, css(shadeColor(base, 0.35))); g.addColorStop(1, css(shadeColor(base, -0.08)));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = css(shadeColor(base, -0.6)); c.stroke();
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.4)'; c.beginPath(); c.arc(x, y, r * 0.62, Math.PI * 1.1, Math.PI * 1.8); c.stroke();
    if (st === 'on') { c.lineWidth = 3.5; c.strokeStyle = '#fff27a'; c.beginPath(); c.arc(x, y, r - 1, 0, Math.PI * 2); c.stroke(); }
    c.restore();
    return;
  }
  // a brick button (or a small plate): studs on top, a glossy face, a lip
  const glow = st === 'over' ? 'rgba(255,255,255,0.9)' : st === 'on' ? '#fff27a' : null;
  brickFace(c, 0, 4, w, h - 4, base, { lip: kind === 'plate' ? 6 : Math.max(6, Math.round(h * 0.13)), down: st === 'down', glow, rad: kind === 'plate' ? 8 : 10, studs: Math.max(1, Math.round(w / 46)) });
  if (st === 'on') { c.lineWidth = 3.5; c.strokeStyle = '#fff27a'; c.beginPath(); c.roundRect(2, 6, w - 4, h - 4 - Math.max(6, Math.round(h * 0.13)) - 4, 9); c.stroke(); }
  c.restore();
};

// ------------------------------------------------------------------ the frame: a wall of bricks

const WALL = [RED, YELLOW, BLUE, GREEN];

function edgeBricks(c: CanvasRenderingContext2D, len: number, thick: number): void {
  // 1×2 bricks seen from the side, studs towards the screen edge
  const bw = thick * 2.6;
  for (let i = 0, x = 0; x < len; i++, x += bw) {
    const col = WALL[i % WALL.length];
    const w = Math.min(bw, len - x);
    c.save();
    const g = c.createLinearGradient(0, 4, 0, thick);
    g.addColorStop(0, css(shadeColor(col, 0.2))); g.addColorStop(1, css(shadeColor(col, -0.2)));
    c.fillStyle = g; c.fillRect(x + 0.5, 5, w - 1, thick - 5);
    c.strokeStyle = css(shadeColor(col, -0.6)); c.lineWidth = 1.2; c.strokeRect(x + 0.5, 5, w - 1, thick - 5);
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x + 3, 6.5, w - 6, 1.6);
    for (const f of [0.27, 0.73]) {
      const sx = x + w * f;
      if (sx > len - 2) continue;
      c.fillStyle = css(shadeColor(col, 0.05)); c.fillRect(sx - thick * 0.22, 1, thick * 0.44, 5);
      c.fillStyle = css(shadeColor(col, 0.3)); c.fillRect(sx - thick * 0.22, 1, thick * 0.44, 1.6);
    }
    c.restore();
  }
}

function cornerBrick(c: CanvasRenderingContext2D, s: number): void {
  // a red 2×2 brick from above: four studs
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 6; c.shadowOffsetY = 3;
  c.fillStyle = css(shadeColor(RED, -0.35)); c.beginPath(); c.roundRect(2, 4, s - 4, s - 4, 6); c.fill();
  c.restore();
  const g = c.createLinearGradient(0, 0, s, s);
  g.addColorStop(0, css(shadeColor(RED, 0.25))); g.addColorStop(1, css(shadeColor(RED, -0.1)));
  c.fillStyle = g; c.beginPath(); c.roundRect(2, 2, s - 4, s - 6, 6); c.fill();
  c.lineWidth = 2; c.strokeStyle = css(shadeColor(RED, -0.6)); c.stroke();
  for (const fx of [0.3, 0.7]) for (const fy of [0.3, 0.68]) studTop(c, s * fx, s * fy, s * 0.13, RED);
}

export const BRICK_BORDER: BorderStyle = { thick: 16, inset: 4, edge: edgeBricks, corner: { size: 46, draw: cornerBrick, inset: 0 } };

// ------------------------------------------------------------------ the cards

/** The cards behind the how-to, the pause and the result: a white plate with studs on top. */
export function paintCard(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 18; c.shadowOffsetY = 8;
  c.fillStyle = css(shadeColor(WHITE, -0.3)); c.beginPath(); c.roundRect(0, 10, w, h - 10, 18); c.fill();
  c.restore();
  // studs along the top
  const n = Math.max(2, Math.round(w / 52));
  for (let i = 0; i < n; i++) stud(c, (w / n) * (i + 0.5), 6, 11, WHITE, 6);
  const g = c.createLinearGradient(0, 6, 0, h);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, css(WHITE)); g.addColorStop(1, '#e4e6f0');
  c.fillStyle = g; c.beginPath(); c.roundRect(0, 6, w, h - 12, 18); c.fill();
  c.fillStyle = css(shadeColor(WHITE, -0.25)); c.beginPath(); c.roundRect(0, h - 14, w, 10, [0, 0, 18, 18]); c.fill();
  c.lineWidth = 3; c.strokeStyle = css(BLUE); c.beginPath(); c.roundRect(1.5, 7.5, w - 3, h - 12, 17); c.stroke();
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(47,127,216,0.35)'; c.beginPath(); c.roundRect(10, 16, w - 20, h - 30, 12); c.stroke();
}

// ------------------------------------------------------------------ the emblem

/** A little stack of bricks (red 2×4, yellow 2×2, blue 1×2) with a flag on top and a trowel leaning on it. */
export function brickEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  // a warm halo
  const halo = c.createRadialGradient(size / 2, size * 0.56, 6 * u, size / 2, size * 0.56, 50 * u);
  halo.addColorStop(0, 'rgba(255,230,120,0.75)'); halo.addColorStop(1, 'rgba(255,200,80,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  // a green plate under it
  isoBrick(c, 14 * u, 86 * u, 64 * u, 22 * u, 5 * u, GREEN, 6, 2);
  isoBrick(c, 20 * u, 78 * u, 48 * u, 16 * u, 17 * u, RED, 4, 2);
  isoBrick(c, 30 * u, 58 * u, 26 * u, 14 * u, 16 * u, YELLOW, 2, 2);
  isoBrick(c, 34 * u, 40 * u, 18 * u, 7 * u, 13 * u, BLUE, 2, 1);
  // the flag
  c.lineCap = 'round';
  c.strokeStyle = INK; c.lineWidth = 3.4 * u;
  c.beginPath(); c.moveTo(45 * u, 26 * u); c.lineTo(45 * u, 4 * u); c.stroke();
  c.strokeStyle = '#ffffff'; c.lineWidth = 1.8 * u; c.stroke();
  c.fillStyle = css(ORANGE); c.strokeStyle = INK; c.lineWidth = 1.8 * u;
  c.beginPath(); c.moveTo(46 * u, 5 * u); c.quadraticCurveTo(58 * u, 4 * u, 64 * u, 10 * u); c.quadraticCurveTo(56 * u, 13 * u, 46 * u, 16 * u); c.closePath(); c.fill(); c.stroke();
  // the trowel, leaning on the right
  c.save(); c.translate(80 * u, 66 * u); c.rotate(0.5);
  c.fillStyle = '#c8d2e4'; c.strokeStyle = INK; c.lineWidth = 2 * u;
  c.beginPath(); c.moveTo(0, -24 * u); c.lineTo(9 * u, -6 * u); c.lineTo(0, 2 * u); c.lineTo(-9 * u, -6 * u); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.moveTo(0, -21 * u); c.lineTo(4 * u, -8 * u); c.lineTo(0, -3 * u); c.closePath(); c.fill();
  c.strokeStyle = INK; c.lineWidth = 2.4 * u; c.beginPath(); c.moveTo(0, 2 * u); c.lineTo(0, 9 * u); c.stroke();
  c.fillStyle = '#b8743a'; c.beginPath(); c.roundRect(-3 * u, 8 * u, 6 * u, 16 * u, 3 * u); c.fill(); c.stroke();
  c.restore();
  c.restore();
}

// ------------------------------------------------------------------ the HUD chips

export const HUD_SKIN: HudSkin = {
  pad: 12,
  font: BUNGEE,
  weight: '400',
  upper: true,
  text: '#ffffff',
  caption: '#ffe27a',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(10, h / 3.4);
    const lip = 5;
    // the lip and a soft shadow
    c.save(); c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 7; c.shadowOffsetY = 3;
    c.fillStyle = css(shadeColor(BLUE, -0.5)); c.beginPath(); c.roundRect(0, 2, w, h - 2, rad); c.fill(); c.restore();
    // studs in the end caps (the middle stretches)
    const sr = Math.min(7, h * 0.15);
    const cap = Math.min(w / 2, h / 2 + pad);
    for (const x of [cap * 0.42, w - cap * 0.42]) stud(c, x, 2, sr, BLUE, 3.5);
    const g = c.createLinearGradient(0, 0, 0, h - lip);
    g.addColorStop(0, css(shadeColor(BLUE, 0.28))); g.addColorStop(0.55, css(shadeColor(BLUE, 0.02))); g.addColorStop(1, css(shadeColor(BLUE, -0.2)));
    c.fillStyle = g; c.beginPath(); c.roundRect(0, 0, w, h - lip, rad); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.28)'; c.beginPath(); c.roundRect(3, 2, w - 6, (h - lip) * 0.38, rad * 0.7); c.fill();
    c.lineWidth = 2; c.strokeStyle = css(shadeColor(BLUE, -0.62)); c.beginPath(); c.roundRect(1, 1, w - 2, h - 2, rad); c.stroke();
    c.restore();
  },
};

// ------------------------------------------------------------------ the theme

export const BRICK_THEME: MenuTheme = {
  font: BUNGEE,
  fontScale: 0.82,
  palette: {
    primary: RED, secondary: BLUE, board: BASE, trim: YELLOW,
    label: '#ffffff', labelStroke: INK, muted: '#d8e4ff', accent: '#ffd23a',
    heading: '#c8301e', body: '#1d2140', icon: 0xffffff, shade: 0x0e1638,
  },
  logo: {
    fill: ['#fffbe0', '#ffe04a', '#ffb21a', '#ff7a1a'],
    outline: INK,
    rim: '#ffffff',
    depth: '#b8281a',
    size: 128,
    upper: true,
    emblem: { draw: brickEmblem, size: 230, overlap: 0.26 },
  },
  skin: brickPainter,
  frame: { border: BRICK_BORDER, notes: paintCard, vignette: 0.42, dim: 0.1 },
  overlays: { lose: '#c8301e', win: '#2f9a4a', adColor: GREEN, titles: ['runOver', 'allBuilt', 'runDone'] },
  hud: HUD_SKIN,
  // the inner screens' cards in the orientation this run was given (read by the core at boot)
  get cards() { return screenCards(); },
  prebake: (scene) => { prebakeScreens(scene); prebakePlay(scene); },
};
