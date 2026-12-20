// Wall Race's menu theme (src/core/menu-theme.ts): a calm garden in Baloo 2. PLAY is a trimmed
// hedge (a leafy green cushion), the other buttons and plates are honey-wood planks with a soft
// grain, the switches sit in a dark wooden groove like the board's own, the how-to is written on a
// warm stone tile with a moss rim, a low hedge with little flower bushes in the corners runs round
// the screen, and a tiny garden board with a hedge wall and two pawns stands behind the logo.
// Every piece is painted once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle, type HudSkin } from '@core';
import { BALOO_2 } from '@core/fonts/baloo-2';

export const HEDGE = 0x4f9e3c, HONEY = 0xc98b4a, SOIL = 0x5e3b20, SUN = 0xffe27a;
const INK = '#2f2112';
const LEAF_DARK = '#2c5a22';

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/** A small seeded random source, so a piece of a given size always looks the same. */
function rnd(seed: number): () => number {
  let s = (seed >>> 0) % 2147483647 || 7;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** Whether a colour reads as green (a hedge face) rather than wood. */
const greenish = (c: number): boolean => ((c >> 8) & 255) > ((c >> 16) & 255) + 20;

/** Leaf speckles over a face: small dark and light ovals, clipped to the face. */
function leaves(c: CanvasRenderingContext2D, w: number, h: number, col: number, seed: number): void {
  const r = rnd(seed);
  const n = Math.round((w * h) / 70);
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, s = 2.2 + r() * 3.2;
    c.fillStyle = r() < 0.55 ? rgba(shadeColor(col, -0.3), 0.55) : rgba(shadeColor(col, 0.35), 0.5);
    c.beginPath(); c.ellipse(x, y, s * 1.4, s, r() * Math.PI, 0, Math.PI * 2); c.fill();
  }
}

/** A soft wood grain: long wavy lines and a knot or two. */
function grain(c: CanvasRenderingContext2D, w: number, h: number, col: number, seed: number): void {
  const r = rnd(seed);
  c.lineWidth = 1.4;
  for (let y = 5; y < h; y += 6 + r() * 6) {
    c.strokeStyle = rgba(shadeColor(col, -0.28), 0.32 + r() * 0.2);
    c.beginPath();
    const a = r() * 3, k = 0.02 + r() * 0.02;
    for (let x = 0; x <= w; x += 8) {
      const yy = y + Math.sin(x * k + a) * 1.6;
      if (x === 0) c.moveTo(x, yy); else c.lineTo(x, yy);
    }
    c.stroke();
  }
  if (w > 120) {
    const kx = w * (0.2 + r() * 0.6), ky = h * (0.3 + r() * 0.4);
    c.strokeStyle = rgba(shadeColor(col, -0.38), 0.5);
    c.beginPath(); c.ellipse(kx, ky, 6, 3, 0, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.ellipse(kx, ky, 10, 5, 0, 0, Math.PI * 2); c.stroke();
  }
}

/**
 * The garden skin: green faces are clipped hedges (a cushion of leaves with a lighter top), the
 * others honey wood with a grain. A gloss band on top, a darker rim inside the edge; hover glows
 * sunny gold, a press sinks the piece, the chosen switch segment wears a gold rim, an unchosen or
 * disabled piece is dull dark wood. The switch's track and the boards are dark soil-brown wood, sunk.
 */
const gardenPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const round = kind === 'round';
  const rad = round ? Math.min(w, h) / 2 : Math.min(h / 2, kind === 'board' ? 24 : 26);
  const shape = (i: number): Path2D => {
    if (!round) return rounded(i, i, w - i * 2, h - i * 2, rad - i);
    const p = new Path2D(); p.arc(w / 2, h / 2, Math.min(w, h) / 2 - i, 0, Math.PI * 2); return p;
  };
  const outer = shape(0);
  c.save();
  c.translate(0, down ? 3 : 0);
  // the soft shadow (a gold glow on hover)
  c.save();
  c.shadowColor = over ? rgba(P.trim, 0.95) : 'rgba(20,30,10,0.4)';
  c.shadowBlur = down ? 4 : over ? 18 : 10;
  c.shadowOffsetY = down ? 1 : 5;
  c.fillStyle = '#000'; c.fill(outer);
  c.restore();
  if (kind === 'track') {
    // the board's own groove: dark wood, sunk, a shade along the top
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(shadeColor(P.board, -0.35))); g.addColorStop(1, rgba(P.board));
    c.fillStyle = g; c.fill(outer);
    c.save(); c.clip(outer);
    grain(c, w, h, P.board, o.seed);
    const sh = c.createLinearGradient(0, 0, 0, h * 0.5);
    sh.addColorStop(0, 'rgba(10,6,0,0.45)'); sh.addColorStop(1, 'rgba(10,6,0,0)');
    c.fillStyle = sh; c.fillRect(0, 0, w, h);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,240,200,0.3)'; c.stroke(shape(1));
    c.restore();
    return;
  }
  // a sunk, unchosen or disabled piece is a dull dark wood, so the light labels on it stay readable
  const col = off ? 0x7a5a3c : kind === 'board' ? P.board : o.color;
  const hedge = !off && greenish(col);
  const body = c.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, rgba(shadeColor(col, down ? 0.04 : 0.26)));
  body.addColorStop(0.55, rgba(col));
  body.addColorStop(1, rgba(shadeColor(col, -0.22)));
  c.fillStyle = body; c.fill(outer);
  c.save();
  c.clip(outer);
  if (hedge) leaves(c, w, h, col, o.seed);
  else if (!off) grain(c, w, h, col, o.seed);
  if (!down && !off) {
    const gl = c.createLinearGradient(0, 0, 0, h * 0.5);
    gl.addColorStop(0, 'rgba(255,255,240,0.42)'); gl.addColorStop(1, 'rgba(255,255,240,0)');
    c.fillStyle = gl;
    c.beginPath(); c.ellipse(w / 2, h * 0.06, w * 0.55, h * 0.4, 0, 0, Math.PI * 2); c.fill();
  }
  c.restore();
  // a darker rim inside the edge (the hedge's clipped side, the plank's bevel)
  c.lineWidth = 3;
  c.strokeStyle = hedge ? 'rgba(30,60,20,0.65)' : off ? 'rgba(40,25,10,0.5)' : 'rgba(70,40,15,0.55)';
  c.stroke(shape(1.5));
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,250,225,0.45)'; c.stroke(shape(4));
  if (on || over) {
    c.save();
    c.shadowColor = rgba(P.trim, 0.95); c.shadowBlur = over ? 12 : 7;
    c.lineWidth = over ? 4 : 3.5; c.strokeStyle = rgba(P.trim); c.stroke(shape(1.5));
    c.restore();
  }
  c.restore();
};

/** The how-to card, and the pause and result card: a warm sandstone tile with a moss rim. */
const stoneCard: NotesPainter = (c, w, h) => {
  const shape = rounded(0, 0, w, h, 28);
  c.save();
  c.shadowColor = 'rgba(20,30,10,0.42)'; c.shadowBlur = 18; c.shadowOffsetY = 8;
  c.fillStyle = '#5c8a3a'; c.fill(shape);
  c.restore();
  // the moss rim
  const moss = c.createLinearGradient(0, 0, 0, h);
  moss.addColorStop(0, '#79ad4c'); moss.addColorStop(1, '#4e7f32');
  c.fillStyle = moss; c.fill(shape);
  c.save(); c.clip(shape); leaves(c, w, h, 0x669a40, Math.round(w * 7 + h)); c.restore();
  // the stone inside
  const inner = rounded(11, 11, w - 22, h - 22, 20);
  const stone = c.createLinearGradient(0, 11, 0, h - 11);
  stone.addColorStop(0, '#fbf1d8'); stone.addColorStop(1, '#ead8b0');
  c.fillStyle = stone; c.fill(inner);
  c.save(); c.clip(inner);
  const r = rnd(Math.round(w + h * 3));
  for (let i = 0; i < (w * h) / 900; i++) {
    c.fillStyle = r() < 0.5 ? 'rgba(160,120,70,0.12)' : 'rgba(255,255,255,0.25)';
    c.beginPath(); c.arc(r() * w, r() * h, 1 + r() * 2.4, 0, Math.PI * 2); c.fill();
  }
  c.restore();
  c.lineWidth = 2; c.strokeStyle = 'rgba(120,85,40,0.35)'; c.stroke(inner);
};

/** A clipped hedge strip: a green band of leafy bumps along the top, the screen edge at y = 0. */
function hedgeEdge(c: CanvasRenderingContext2D, len: number, thick: number): void {
  const r = rnd(len * 3 + thick);
  const g = c.createLinearGradient(0, 0, 0, thick);
  g.addColorStop(0, '#3f7f2e'); g.addColorStop(1, '#5aa83e');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(len, 0);
  // the inner side: soft leafy bumps
  const step = thick * 0.9;
  for (let x = len; x >= -step; x -= step) {
    const y = thick * (0.72 + r() * 0.18);
    c.quadraticCurveTo(x + step / 2, y + thick * 0.28, x, y);
  }
  c.closePath();
  c.fill();
  c.save(); c.clip(); leaves(c, len, thick, 0x4f9e3c, len); c.restore();
  // a shade line where the hedge meets the screen edge
  c.fillStyle = 'rgba(20,45,15,0.45)';
  c.fillRect(0, 0, len, 3);
}

/** A round flowering bush in the corner: green with pink and white blossoms. */
function bushCorner(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  const r = rnd(41);
  c.save();
  c.shadowColor = 'rgba(15,35,10,0.45)'; c.shadowBlur = 8 * u; c.shadowOffsetY = 3 * u;
  const g = c.createRadialGradient(36 * u, 32 * u, 6 * u, 40 * u, 40 * u, 52 * u);
  g.addColorStop(0, '#79c04f'); g.addColorStop(1, '#3a7a2a');
  c.fillStyle = g;
  c.beginPath();
  for (const [x, y, rr] of [[30, 30, 30], [58, 24, 22], [24, 58, 22], [52, 50, 24]]) {
    c.moveTo((x + rr) * u, y * u); c.arc(x * u, y * u, rr * u, 0, Math.PI * 2);
  }
  c.fill();
  c.restore();
  c.save();
  c.beginPath();
  for (const [x, y, rr] of [[30, 30, 30], [58, 24, 22], [24, 58, 22], [52, 50, 24]]) {
    c.moveTo((x + rr) * u, y * u); c.arc(x * u, y * u, rr * u, 0, Math.PI * 2);
  }
  c.clip();
  leaves(c, size, size, 0x5aa83e, 77);
  c.restore();
  // blossoms
  for (let i = 0; i < 9; i++) {
    const a = r() * Math.PI * 2, d = (8 + r() * 34) * u;
    const x = 38 * u + Math.cos(a) * d, y = 38 * u + Math.sin(a) * d;
    c.fillStyle = i % 3 === 0 ? '#ffffff' : '#ff9fb8';
    for (let k = 0; k < 5; k++) {
      const b = (k / 5) * Math.PI * 2;
      c.beginPath(); c.arc(x + Math.cos(b) * 2.6 * u, y + Math.sin(b) * 2.6 * u, 2.2 * u, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = '#ffd84a';
    c.beginPath(); c.arc(x, y, 1.6 * u, 0, Math.PI * 2); c.fill();
  }
}

const HEDGE_BORDER: BorderStyle = {
  thick: 22,
  inset: 0,
  edge: hedgeEdge,
  corner: { size: 92, draw: bushCorner, inset: 0 },
};

/** A little pawn: a disc, a body and a head, standing at (x, y). */
function pawn(c: CanvasRenderingContext2D, x: number, y: number, u: number, col: string): void {
  c.fillStyle = 'rgba(30,20,10,0.25)';
  c.beginPath(); c.ellipse(x, y + 2 * u, 9 * u, 3.4 * u, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = INK; c.lineWidth = 1.8 * u;
  c.fillStyle = col;
  c.beginPath(); c.ellipse(x, y, 8 * u, 3 * u, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  const body = rounded(x - 5.5 * u, y - 15 * u, 11 * u, 14 * u, 4.5 * u);
  c.fill(body); c.stroke(body);
  c.fillStyle = '#ffe1c2';
  c.beginPath(); c.arc(x, y - 20 * u, 6 * u, 0, Math.PI * 2); c.fill(); c.stroke();
}

/** The emblem: a small garden board seen at a slant, a hedge wall across it and two pawns. */
export function boardEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  c.save();
  c.translate(size / 2, size / 2 + 4 * u);
  c.lineJoin = 'round';
  // a sunny halo
  const halo = c.createRadialGradient(0, -4 * u, 4 * u, 0, -4 * u, 50 * u);
  halo.addColorStop(0, 'rgba(255,240,170,0.8)'); halo.addColorStop(1, 'rgba(255,240,170,0)');
  c.fillStyle = halo; c.fillRect(-50 * u, -54 * u, 100 * u, 100 * u);
  // the tray: a trapezoid (near side wider), wood with a dark rim
  const tray = new Path2D();
  tray.moveTo(-34 * u, -22 * u); tray.lineTo(34 * u, -22 * u); tray.lineTo(46 * u, 30 * u); tray.lineTo(-46 * u, 30 * u); tray.closePath();
  c.fillStyle = '#7a4c26';
  c.save(); c.translate(0, 5 * u); c.fill(tray); c.restore();
  const wood = c.createLinearGradient(0, -22 * u, 0, 30 * u);
  wood.addColorStop(0, '#d79b5c'); wood.addColorStop(1, '#a8682f');
  c.fillStyle = wood; c.fill(tray);
  c.strokeStyle = INK; c.lineWidth = 2.4 * u; c.stroke(tray);
  // 4 x 4 tiles on moss
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const at = (fx: number, fy: number) => {
    const y = lerp(-17 * u, 25 * u, fy);
    const half = lerp(28 * u, 39 * u, fy);
    return { x: lerp(-half, half, fx), y };
  };
  const moss = new Path2D();
  { const a = at(0, 0), b = at(1, 0), d = at(1, 1), e = at(0, 1); moss.moveTo(a.x, a.y); moss.lineTo(b.x, b.y); moss.lineTo(d.x, d.y); moss.lineTo(e.x, e.y); moss.closePath(); }
  c.fillStyle = '#4e7f32'; c.fill(moss);
  const n = 4, gap = 0.06;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x0 = i / n + gap / 2, x1 = (i + 1) / n - gap / 2, y0 = j / n + gap / 2, y1 = (j + 1) / n - gap / 2;
    const p = [at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)];
    c.fillStyle = (i + j) % 2 ? '#f3dfb4' : '#fbeccb';
    c.beginPath(); c.moveTo(p[0].x, p[0].y); for (const q of p.slice(1)) c.lineTo(q.x, q.y); c.closePath(); c.fill();
  }
  // a hedge wall across the middle groove, two squares long
  const h0 = at(0.25, 0.5), h1 = at(0.75, 0.5);
  const hedge = rounded(h0.x - 1 * u, h0.y - 7 * u, h1.x - h0.x + 2 * u, 9 * u, 4 * u);
  c.fillStyle = '#7a4c26'; c.fillRect(h0.x, h0.y, h1.x - h0.x, 3 * u);
  const hg = c.createLinearGradient(0, h0.y - 7 * u, 0, h0.y + 2 * u);
  hg.addColorStop(0, '#79c04f'); hg.addColorStop(1, '#3f7f2e');
  c.fillStyle = hg; c.fill(hedge);
  c.strokeStyle = LEAF_DARK; c.lineWidth = 1.8 * u; c.stroke(hedge);
  c.fillStyle = 'rgba(255,255,255,0.35)';
  for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(h0.x + (k + 0.5) * ((h1.x - h0.x) / 6), h0.y - 4.5 * u, 1.6 * u, 0, Math.PI * 2); c.fill(); }
  // the pawns: coral near, blue far
  const far = at(0.62, 0.12), near = at(0.375, 0.86);
  pawn(c, far.x, far.y + 2 * u, u * 0.82, '#4a90e8');
  pawn(c, near.x, near.y + 2 * u, u, '#f2694c');
  c.restore();
}

/**
 * The HUD chips: a plank of the board's dark soil-brown wood with straight grain along the run, a
 * hedge-green rim and the buttons' pale inner line; plain runs, so the 3-slice stretch keeps it.
 */
export const HUD_SKIN: HudSkin = {
  pad: 12,
  font: BALOO_2,
  weight: '800',
  text: '#fffbe6',
  caption: '#fff1b0',
  chip: (c, w, h, pad) => {
    c.save();
    c.translate(pad, pad);
    const rad = Math.min(h / 2, 16);
    const shape = (i: number): Path2D => rounded(i, i, w - i * 2, h - i * 2, Math.max(2, rad - i));
    c.save(); c.shadowColor = 'rgba(20,30,10,0.5)'; c.shadowBlur = 9; c.shadowOffsetY = 3;
    c.fillStyle = rgba(SOIL, 0.95); c.fill(shape(0)); c.restore();
    c.save(); c.clip(shape(0));
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(shadeColor(SOIL, 0.16), 0.95)); g.addColorStop(0.6, rgba(SOIL, 0.95)); g.addColorStop(1, rgba(shadeColor(SOIL, -0.3), 0.97));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let y = 6, i = 0; y < h - 4; y += 5 + (i % 3) * 1.5, i++) {
      c.fillStyle = rgba(shadeColor(SOIL, -0.4), 0.35); c.fillRect(0, y, w, 1.2);
    }
    const gl = c.createLinearGradient(0, 0, 0, h * 0.45);
    gl.addColorStop(0, 'rgba(255,255,240,0.2)'); gl.addColorStop(1, 'rgba(255,255,240,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h * 0.45);
    c.restore();
    c.lineWidth = 3; c.strokeStyle = rgba(shadeColor(HEDGE, -0.1)); c.stroke(shape(1.5));
    c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,250,225,0.4)'; c.stroke(shape(4.5));
    c.restore();
  },
};

export const GARDEN_THEME: MenuTheme = {
  font: BALOO_2,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: HEDGE, secondary: HONEY, board: SOIL, trim: SUN,
    label: '#ffffff', labelStroke: INK, muted: '#f0dfc0', accent: '#fff1b0',
    heading: '#3f6b2a', body: '#3a2a18', icon: 0xffffff, shade: 0x10240f,
  },
  logo: {
    fill: ['#fffbe6', '#d8f59a', '#6cbf3f'],
    outline: '#1f3d1a',
    outlineWidth: 0.12,
    rim: '#fff6d8',
    depth: '#16301a',
    size: 124,
    lineHeight: 0.92,
    emblem: { draw: boardEmblem, size: 210, overlap: 0.32 },
  },
  skin: gardenPainter,
  // the PLAYERS switch (menu.ts): a groove and its chosen / unchosen pieces, a little lower than
  // the core's Easy | Normal switch
  pieces: [
    { kind: 'track', w: 336, h: 88 },
    { kind: 'button', w: 152, h: 66, states: ['on', 'off'] },
  ],
  frame: { border: HEDGE_BORDER, notes: stoneCard, vignette: 0.32, dim: 0.22 },
  overlays: { lose: '#9a5b2e', win: '#ffe27a', titles: ['youWin', 'youLose', 'draw'] },
  hud: HUD_SKIN,
};
