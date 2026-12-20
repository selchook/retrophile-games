// Foosball's menu theme (src/core/menu-theme.ts): Grandstander, a friendly table in a warm games
// room. Buttons are green felt set in varnished table wood with a cream rail (PLAY in the home
// team's red), the switches sit in a dark slot, a chrome rod with red grips runs round the screen,
// the how-to is a cream score card pinned on wood, and a toy player on its rod kicks a ball behind
// the logo. Every piece is painted once on a canvas (the core caches it under the Ayvago intro);
// nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type BorderStyle, type HudSkin } from '@core';
import { CAM_PIECES } from './camera';
import { GRANDSTANDER } from '@core/fonts/grandstander';

export const RED = 0xe8483c, BLUE = 0x2f86e0, FELT = 0x2f9a4c, WOOD = 0xc98b4e, DARK_WOOD = 0x6b3f1e, YELLOW = 0xffd23f;
export const INK = '#3a1f0a';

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

/** Wood grain lines inside the current clip. */
function grain(c: CanvasRenderingContext2D, w: number, h: number, r: () => number, alpha = 1): void {
  for (let i = 0; i < Math.max(6, h / 5); i++) {
    const y0 = r() * h, amp = 1 + r() * 2.5;
    c.strokeStyle = r() < 0.75 ? `rgba(90,40,10,${(0.08 + r() * 0.12) * alpha})` : `rgba(255,225,170,${(0.08 + r() * 0.1) * alpha})`;
    c.lineWidth = 0.8 + r() * 1.6;
    c.beginPath();
    for (let x = -4; x <= w + 4; x += 8) { const y = y0 + Math.sin(x * 0.025 + i) * amp; if (x < 0) c.moveTo(x, y); else c.lineTo(x, y); }
    c.stroke();
  }
}

/** Felt fibres inside the current clip. */
function fibres(c: CanvasRenderingContext2D, w: number, h: number, r: () => number): void {
  for (let i = 0; i < Math.min(2200, (w * h) / 20); i++) {
    c.fillStyle = r() < 0.5 ? `rgba(255,255,255,${r() * 0.08})` : `rgba(0,0,0,${r() * 0.12})`;
    c.fillRect(r() * w, r() * h, 1, 1 + r() * 1.5);
  }
}

/** The toy ball: white with orange spots. */
export function toyBall(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.4)'; c.shadowBlur = r * 0.5; c.shadowOffsetY = r * 0.25;
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.75, '#fff6e6'); g.addColorStop(1, '#d9c7a8');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.restore();
  c.save();
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.clip();
  c.fillStyle = '#ff8a1f';
  for (const [dx, dy, s] of [[-0.35, -0.2, 0.28], [0.35, 0.15, 0.3], [-0.05, 0.6, 0.22], [0.45, -0.55, 0.2]]) {
    c.beginPath(); c.arc(x + dx * r, y + dy * r, s * r, 0, Math.PI * 2); c.fill();
  }
  c.restore();
  c.strokeStyle = 'rgba(60,40,20,0.55)'; c.lineWidth = Math.max(1, r * 0.08);
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
}

/**
 * The skin: felt in the piece's colour set in varnished wood with a cream rail inside the edge.
 * Hover glows yellow, a press sinks it, the chosen switch segment has a yellow rim, a disabled
 * piece is faded. The switch's track is a dark slot in the wood.
 */
const tablePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette, r = rng(o.seed);
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(24, h * 0.34);
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i * 0.7));
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const outer = shape(0);
  c.save();
  c.translate(0, down ? 3 : 0);
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.95) : 'rgba(40,18,4,0.55)';
  c.shadowBlur = down ? 3 : over ? 16 : 10;
  c.shadowOffsetY = down ? 1 : over ? 3 : 7;
  c.fillStyle = '#000'; c.fill(outer);
  c.restore();
  // the wooden frame
  const wg = c.createLinearGradient(0, 0, 0, h);
  wg.addColorStop(0, rgba(shadeColor(WOOD, 0.18))); wg.addColorStop(1, rgba(shadeColor(WOOD, -0.25)));
  c.fillStyle = wg; c.fill(outer);
  c.save(); c.clip(outer); grain(c, w, h, r); c.restore();
  const bw = Math.max(4, Math.min(9, Math.min(w, h) * 0.12));
  if (kind === 'track') {
    const slot = shape(bw);
    c.fillStyle = '#2a170a'; c.fill(slot);
    c.save(); c.clip(slot);
    const sh = c.createLinearGradient(0, 0, 0, h);
    sh.addColorStop(0, 'rgba(0,0,0,0.6)'); sh.addColorStop(0.4, 'rgba(0,0,0,0.05)'); sh.addColorStop(1, 'rgba(255,255,255,0.08)');
    c.fillStyle = sh; c.fillRect(0, 0, w, h);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = INK; c.stroke(outer);
    c.restore();
    return;
  }
  // the felt inlay
  const col = off ? 0x7d8a80 : o.color;
  const inlay = shape(bw);
  const body = c.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0.02 : 0.22)));
  body.addColorStop(0.55, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.3)));
  c.fillStyle = body; c.fill(inlay);
  c.save(); c.clip(inlay);
  fibres(c, w, h, r);
  if (kind === 'board') {
    // pitch stripes
    c.fillStyle = 'rgba(255,255,255,0.05)';
    for (let x = 0; x < w; x += 40) c.fillRect(x, 0, 20, h);
  }
  if (!down && !off) {
    const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.26)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.5);
  } else {
    const top = c.createLinearGradient(0, 0, 0, 14);
    top.addColorStop(0, 'rgba(0,0,0,0.42)'); top.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = top; c.fillRect(0, 0, w, 14);
  }
  c.restore();
  // the cream rail between wood and felt, and a chalk line inside the felt on big pieces
  c.lineWidth = 2.4; c.strokeStyle = off ? 'rgba(240,230,210,0.6)' : '#fff1d6'; c.stroke(inlay);
  if (Math.min(w, h) >= 44 && kind !== 'round') {
    c.lineWidth = 1.6; c.strokeStyle = off ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.55)';
    c.stroke(shape(bw + 6));
  }
  c.lineWidth = 2; c.strokeStyle = INK; c.stroke(outer);
  if (!off && kind === 'button' && w >= 200) for (const x of [h * 0.42, w - h * 0.42]) toyBall(c, x, h / 2, Math.min(10, h * 0.13));
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.95); c.shadowBlur = over ? 12 : 7;
    c.lineWidth = over ? 4 : 3.5; c.strokeStyle = rgba(P.trim); c.stroke(shape(1.5));
    c.restore();
  }
  if (down) { c.fillStyle = 'rgba(0,0,0,0.14)'; c.fill(outer); }
  c.restore();
};

/** The how-to card: a cream score card pinned on a wooden board, a green header band. */
export function scoreCard(c: CanvasRenderingContext2D, w: number, h: number): void {
  const r = rng(Math.round(w * 13 + h));
  const shape = rounded(0, 0, w, h, 20);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 14; c.shadowOffsetY = 7;
  c.fillStyle = rgba(WOOD); c.fill(shape);
  c.restore();
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, rgba(shadeColor(WOOD, 0.2))); g.addColorStop(1, rgba(shadeColor(WOOD, -0.12)));
  c.fillStyle = g; c.fill(shape);
  c.save(); c.clip(shape); grain(c, w, h, r); c.restore();
  const pad = 16;
  const card = rounded(pad, pad, w - pad * 2, h - pad * 2, 10);
  c.fillStyle = '#fffaf0'; c.fill(card);
  c.save(); c.clip(card);
  c.fillStyle = rgba(FELT); c.fillRect(pad, pad, w - pad * 2, 8);
  c.fillStyle = '#ffffff'; c.fillRect(pad, pad + 8, w - pad * 2, 2);
  c.strokeStyle = 'rgba(47,154,76,0.12)'; c.lineWidth = 1.2;
  for (let y = pad + 50; y < h - pad; y += 34) { c.beginPath(); c.moveTo(pad, y); c.lineTo(w - pad, y); c.stroke(); }
  c.restore();
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(80,50,20,0.45)'; c.stroke(card);
  c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(shape);
  // two red and blue pins at the top corners
  for (const [x, col] of [[pad + 10, RED], [w - pad - 10, BLUE]] as const) {
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.4)'; c.shadowBlur = 3; c.shadowOffsetY = 2;
    const pg = c.createRadialGradient(x - 2, pad + 6, 1, x, pad + 8, 7);
    pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.35, rgba(col)); pg.addColorStop(1, rgba(shadeColor(col, -0.4)));
    c.fillStyle = pg; c.beginPath(); c.arc(x, pad + 8, 7, 0, Math.PI * 2); c.fill();
    c.restore();
  }
}

/** A chrome rod round the screen, with a red rubber grip in each corner. */
const ROD_BORDER: BorderStyle = {
  thick: 16,
  inset: 4,
  edge: (c, len, thick) => {
    const y = thick / 2;
    const g = c.createLinearGradient(0, y - 5, 0, y + 5);
    g.addColorStop(0, '#8d969e'); g.addColorStop(0.3, '#ffffff'); g.addColorStop(0.6, '#c8d0d8'); g.addColorStop(1, '#5d666e');
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 3; c.shadowOffsetY = 2;
    c.fillStyle = g; c.fillRect(0, y - 5, len, 10);
    c.restore();
    // little rubber bumpers along it
    for (let x = 60; x < len - 40; x += 180) {
      const bg = c.createLinearGradient(0, y - 8, 0, y + 8);
      bg.addColorStop(0, '#4a4a52'); bg.addColorStop(0.5, '#2a2a30'); bg.addColorStop(1, '#151518');
      c.fillStyle = bg; c.fill(rounded(x, y - 8, 10, 16, 3));
    }
  },
  corner: {
    size: 46,
    inset: 0,
    draw: (c, s) => {
      c.save();
      c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 4; c.shadowOffsetY = 2;
      const g = c.createRadialGradient(s * 0.4, s * 0.38, 2, s * 0.5, s * 0.5, s * 0.42);
      g.addColorStop(0, '#ff9a8a'); g.addColorStop(0.45, rgba(RED)); g.addColorStop(1, '#8a1e18');
      c.fillStyle = g; c.beginPath(); c.arc(s * 0.5, s * 0.5, s * 0.36, 0, Math.PI * 2); c.fill();
      c.restore();
      c.strokeStyle = 'rgba(60,10,8,0.6)'; c.lineWidth = 1.5;
      c.beginPath(); c.arc(s * 0.5, s * 0.5, s * 0.36, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 2;
      c.beginPath(); c.arc(s * 0.5, s * 0.5, s * 0.26, -2.6, -1.4); c.stroke();
    },
  },
};

/** The emblem behind the logo: a toy player on its rod, mid-kick, the ball flying off the felt. */
export function playerEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2);
  c.lineJoin = 'round';
  const halo = c.createRadialGradient(0, 6 * u, 6 * u, 0, 6 * u, 50 * u);
  halo.addColorStop(0, 'rgba(255,240,170,0.6)'); halo.addColorStop(1, 'rgba(255,240,170,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -50 * u, 100 * u, 100 * u);
  // the felt
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 8 * u; c.shadowOffsetY = 4 * u;
  c.fillStyle = '#1f6a34';
  c.beginPath(); c.ellipse(0, 32 * u, 46 * u, 13 * u, 0, 0, Math.PI * 2); c.fill();
  c.restore();
  const fg = c.createLinearGradient(0, 20 * u, 0, 44 * u);
  fg.addColorStop(0, '#4cc16a'); fg.addColorStop(1, '#2f9a4c');
  c.fillStyle = fg;
  c.beginPath(); c.ellipse(0, 31 * u, 43 * u, 11.5 * u, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1.6 * u;
  c.beginPath(); c.ellipse(0, 31 * u, 16 * u, 4.6 * u, 0, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = INK; c.lineWidth = 2 * u;
  c.beginPath(); c.ellipse(0, 31 * u, 43 * u, 11.5 * u, 0, 0, Math.PI * 2); c.stroke();
  // the rod across, a red grip on the right
  const rg = c.createLinearGradient(0, -24 * u, 0, -16 * u);
  rg.addColorStop(0, '#9aa3ab'); rg.addColorStop(0.35, '#ffffff'); rg.addColorStop(1, '#5d666e');
  c.fillStyle = rg; c.fill(rounded(-48 * u, -24 * u, 84 * u, 7 * u, 3 * u));
  c.strokeStyle = INK; c.lineWidth = 1.4 * u; c.stroke(rounded(-48 * u, -24 * u, 84 * u, 7 * u, 3 * u));
  c.fillStyle = rgba(RED); c.fill(rounded(30 * u, -27 * u, 20 * u, 13 * u, 5 * u));
  c.stroke(rounded(30 * u, -27 * u, 20 * u, 13 * u, 5 * u));
  // the player, tilted into the kick
  c.save();
  c.translate(-6 * u, -20 * u);
  c.rotate(-0.42);
  const skin = '#f2c49b', shirt = rgba(RED), dark = '#a82a22';
  const part = (p: Path2D, fill: string) => { c.fillStyle = fill; c.fill(p); c.strokeStyle = INK; c.lineWidth = 1.8 * u; c.stroke(p); };
  part(rounded(-6 * u, 22 * u, 12 * u, 14 * u, 2 * u), dark);          // socks
  part(rounded(-8 * u, 34 * u, 16 * u, 7 * u, 3 * u), '#2b2b30');      // boot
  part(rounded(-6 * u, 15 * u, 12 * u, 8 * u, 2 * u), skin);           // legs
  part(rounded(-8.5 * u, 8 * u, 17 * u, 9 * u, 3 * u), '#ffffff');     // shorts
  part(rounded(-9.5 * u, -9 * u, 19 * u, 19 * u, 7 * u), shirt);       // shirt
  c.fillStyle = '#ffffff'; c.fillRect(-9.5 * u, -2 * u, 19 * u, 3 * u);
  const head = new Path2D(); head.arc(0, -17 * u, 9.5 * u, 0, Math.PI * 2);
  part(head, skin);
  const hair = new Path2D(); hair.arc(0, -18 * u, 10 * u, Math.PI * 1.02, Math.PI * 1.98); hair.closePath();
  part(hair, '#6b3d1f');
  c.fillStyle = '#1a1a22';
  for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 3.4 * u, -16 * u, 1.4 * u, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = '#ff9a8a';
  for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 5.8 * u, -13 * u, 1.3 * u, 0, Math.PI * 2); c.fill(); }
  c.strokeStyle = INK; c.lineWidth = 1.4 * u; c.beginPath(); c.arc(0, -13.5 * u, 3 * u, 0.2, Math.PI - 0.2); c.stroke();
  c.restore();
  // the ball flying off with speed lines
  c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 2.4 * u; c.lineCap = 'round';
  for (const [y, l] of [[14, 12], [20, 16], [26, 10]]) { c.beginPath(); c.moveTo(10 * u, y * u); c.lineTo((10 + l) * u, (y - 2) * u); c.stroke(); }
  toyBall(c, 32 * u, 16 * u, 7.5 * u);
  c.restore();
}

/**
 * The HUD chips: a strip of the table, varnished wood round a dark green felt inlay with the cream
 * rail between them and a gloss on the felt; the felt is darker than the buttons' so the white
 * readouts stand out over the pitch. The pause button is a square of the same make.
 */
export const HUD_SKIN: HudSkin = {
  pad: 10,
  font: GRANDSTANDER,
  weight: '900',
  text: '#ffffff',
  caption: '#ffd23f',
  chip(c, w, h, pad) {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(16, h * 0.34);
    const shape = (i: number): Path2D => rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i * 0.7));
    const outer = shape(0);
    c.save();
    c.shadowColor = 'rgba(40,18,4,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 4;
    c.fillStyle = '#000'; c.fill(outer);
    c.restore();
    const wg = c.createLinearGradient(0, 0, 0, h);
    wg.addColorStop(0, rgba(shadeColor(WOOD, 0.18))); wg.addColorStop(1, rgba(shadeColor(WOOD, -0.25)));
    c.fillStyle = wg; c.fill(outer);
    const bw = 4;
    const inlay = shape(bw);
    const felt = shadeColor(FELT, -0.45);
    const body = c.createLinearGradient(0, 0, 0, h);
    body.addColorStop(0, rgba(shadeColor(felt, 0.2))); body.addColorStop(0.55, rgba(felt)); body.addColorStop(1, rgba(shadeColor(felt, -0.35)));
    c.fillStyle = body; c.fill(inlay);
    c.save(); c.clip(inlay);
    const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,255,255,0.16)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.5);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = '#fff1d6'; c.stroke(inlay);
    c.lineWidth = 2; c.strokeStyle = INK; c.stroke(outer);
    c.restore();
  },
};

export const FOOS_THEME: MenuTheme = {
  font: GRANDSTANDER,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: RED, secondary: FELT, board: DARK_WOOD, trim: YELLOW,
    label: '#ffffff', labelStroke: INK, muted: '#fbe6c4', accent: '#ffd23f',
    heading: '#c0392b', body: '#2a1a0c', icon: 0xffffff, shade: 0x2a1606,
  },
  logo: {
    fill: ['#ffffff', '#fff2a8', '#ffc21a'],
    outline: INK,
    outlineWidth: 0.13,
    rim: '#ffffff',
    depth: '#7a3a12',
    size: 130,
    upper: true,
    lineHeight: 0.92,
    emblem: { draw: playerEmblem, size: 220, overlap: 0.42 },
  },
  skin: tablePainter,
  frame: { border: ROD_BORDER, notes: scoreCard, vignette: 0.4, dim: 0.22 },
  // the menu's slim CAMERA switch in landscape (camera.ts)
  pieces: CAM_PIECES,
  overlays: { lose: '#c0392b', titles: ['loseMatch'] },
  hud: HUD_SKIN,
};
