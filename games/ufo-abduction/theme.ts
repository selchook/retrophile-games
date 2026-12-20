// UFO Abduction's menu theme (src/core/menu-theme.ts): Lobster, a 1950s drive-in B-movie poster
// of a flying saucer over the farm at night. Its colours are the game's own: the saucer's lime
// hull and glass dome, the tractor beam's mint glow, the moon's cream and the violet night sky.
// The buttons are saucer hulls: a polished pill with a glass gleam along the top and a row of
// running lights along the rim (PLAY the beam's green, the rest the night's violet); hover and the
// chosen switch segment wear a moon-cream or mint rim. A band of the saucer's riveted hull with
// chasing lights runs round the screen with a little saucer beaming in each corner, the how-to sits
// on a pane of night sky with the moon and a beam of light from above, and the saucer lifting a cow
// in its beam in front of the moon stands behind the logo. Every piece is painted once on a canvas
// under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';
import { LOBSTER } from '@core/fonts/lobster';

export const LIME = 0x2fb86a, VIOLET = 0x4a3a8c, NIGHT = 0x17123a, MOON = 0xfff0b8, MINT = 0x7dffb0, PINK = 0xff6fb5, YELLOW = 0xffd23f;
export const INK = '#0f0b26';
const LIGHTS = [MINT, YELLOW, PINK];

export const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

/** A glowing light: a soft halo and a bright core. */
function lamp(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: number): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r * 2.4);
  g.addColorStop(0, rgba(col, 0.75)); g.addColorStop(1, rgba(col, 0));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 2.4, 0, Math.PI * 2); c.fill();
  c.fillStyle = rgba(shadeColor(col, 0.55)); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
}

/** The flying saucer, side on, centred at (x, y), `s` px per unit (about 100 units wide). */
function saucer(c: CanvasRenderingContext2D, x: number, y: number, s: number, lights = true): void {
  c.save(); c.translate(x, y); c.scale(s, s);
  // the glass dome with an alien inside
  c.fillStyle = 'rgba(160,240,255,0.55)'; c.strokeStyle = INK; c.lineWidth = 3;
  c.beginPath(); c.ellipse(0, -8, 24, 22, 0, Math.PI, Math.PI * 2); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#6fe07a'; c.beginPath(); c.ellipse(0, -14, 8, 9, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = INK; c.beginPath(); c.ellipse(-3, -15, 2.2, 3, 0, 0, Math.PI * 2); c.ellipse(3, -15, 2.2, 3, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.ellipse(-11, -20, 5, 8, -0.6, 0, Math.PI * 2); c.fill();
  // the hull: a lime disc with a darker underside and a silver rim
  const hull = c.createLinearGradient(0, -12, 0, 14);
  hull.addColorStop(0, '#b8f5a0'); hull.addColorStop(0.45, rgba(LIME)); hull.addColorStop(1, '#13623a');
  c.fillStyle = hull; c.beginPath(); c.ellipse(0, 0, 50, 14, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#d9e3ea'; c.beginPath(); c.ellipse(0, -2, 46, 5, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#13623a'; c.beginPath(); c.ellipse(0, 11, 20, 5, 0, 0, Math.PI * 2); c.fill();
  if (lights) for (let i = -2; i <= 2; i++) lamp(c, i * 17, 6, 3.2, LIGHTS[(i + 3) % 3]);
  c.restore();
}

/** A cartoon cow, front on, centred at (x, y), `s` px per unit (about 40 units wide). */
function cow(c: CanvasRenderingContext2D, x: number, y: number, s: number, tilt: number): void {
  c.save(); c.translate(x, y); c.rotate(tilt); c.scale(s, s);
  c.strokeStyle = INK; c.lineWidth = 2.5; c.lineJoin = 'round';
  // legs dangling
  c.fillStyle = '#ffffff';
  for (const lx of [-12, -4, 4, 12]) { c.beginPath(); c.roundRect(lx - 3, 8, 6, 14, 3); c.fill(); c.stroke(); }
  c.fillStyle = INK; for (const lx of [-12, -4, 4, 12]) c.fillRect(lx - 3, 18, 6, 4);
  // body
  c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(0, 4, 20, 13, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = INK; c.beginPath(); c.ellipse(-8, 2, 6, 5, 0.4, 0, Math.PI * 2); c.ellipse(10, 8, 5, 4, -0.3, 0, Math.PI * 2); c.fill();
  // head with horns, ears and the pink snout
  c.fillStyle = '#f3e6c8'; c.beginPath(); c.moveTo(-10, -16); c.lineTo(-14, -24); c.lineTo(-6, -18); c.moveTo(10, -16); c.lineTo(14, -24); c.lineTo(6, -18); c.fill(); c.stroke();
  c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(-15, -12, 6, 3.5, -0.4, 0, Math.PI * 2); c.ellipse(15, -12, 6, 3.5, 0.4, 0, Math.PI * 2); c.fill(); c.stroke();
  c.beginPath(); c.ellipse(0, -10, 12, 11, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#ffb3c8'; c.beginPath(); c.ellipse(0, -4, 9, 5.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = INK; c.beginPath(); c.arc(-3, -4, 1.4, 0, Math.PI * 2); c.arc(3, -4, 1.4, 0, Math.PI * 2); c.arc(-5, -13, 2, 0, Math.PI * 2); c.arc(5, -13, 2, 0, Math.PI * 2); c.fill();
  c.restore();
}

// ------------------------------------------------------------------ the skin

/**
 * The saucer hull: a polished pill in the piece's colour with a dark outline, a light top half and
 * a darker underside, a glass gleam along the top and, on wide buttons, a row of running lights
 * along the rim; a press sinks it and dims the gleam. Hover wears a moon-cream rim, the chosen
 * switch segment a mint one, a disabled hull is slate. The track is a dark violet groove; the
 * board a pane of night glass.
 */
const hullPainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const r = kind === 'round' ? Math.min(w, h) / 2 : Math.min(h / 2, 40);
  if (kind === 'track' || kind === 'board') {
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.fill(rounded(0, 4, w, h, r));
    const face = rounded(0, 0, w, h, r);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(0x0e0a26)); g.addColorStop(1, rgba(kind === 'track' ? 0x231a52 : NIGHT));
    c.fillStyle = g; c.fill(face);
    c.lineWidth = 2; c.strokeStyle = rgba(MINT, kind === 'track' ? 0.35 : 0.25); c.stroke(rounded(1, 1, w - 2, h - 2, r));
    return;
  }
  const col = off ? 0x4a4a62 : o.color;
  const dy = down ? 3 : 0;
  c.fillStyle = 'rgba(8,6,24,0.5)'; c.fill(rounded(2, 7, w, h, r));
  c.fillStyle = INK; c.fill(rounded(-2.5, -2.5 + dy, w + 5, h + 5, r + 2));
  const face = rounded(0, dy, w, h, r);
  const g = c.createLinearGradient(0, dy, 0, dy + h);
  g.addColorStop(0, rgba(shadeColor(col, 0.38))); g.addColorStop(0.5, rgba(col)); g.addColorStop(0.52, rgba(shadeColor(col, -0.12))); g.addColorStop(1, rgba(shadeColor(col, -0.45)));
  c.fillStyle = g; c.fill(face);
  c.save(); c.clip(face);
  // the silver rim line round the middle, and the glass gleam along the top
  c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(0, dy + h * 0.5 - 1, w, 2);
  const gl = c.createLinearGradient(0, dy, 0, dy + h * 0.45);
  gl.addColorStop(0, `rgba(255,255,255,${down ? 0.2 : 0.45})`); gl.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = gl; c.fill(rounded(r * 0.5, dy + 3, w - r, h * 0.42, h * 0.2));
  // running lights along the rim of wide buttons
  if (!off && kind === 'button' && w >= 200 && h >= 60) {
    const n = Math.max(5, Math.round(w / 46));
    for (let i = 0; i < n; i++) lamp(c, r * 0.7 + (i * (w - r * 1.4)) / (n - 1), dy + h - h * 0.13, Math.max(2.5, h * 0.035), LIGHTS[(i + o.seed) % 3]);
  }
  c.restore();
  if (over || on) {
    c.lineWidth = 4; c.strokeStyle = rgba(over ? P.trim : MINT); c.stroke(rounded(-1, -1 + dy, w + 2, h + 2, r + 1));
  }
};

/** The how-to card and the pause and result screens' card: a pane of night sky, the moon, a beam from above. */
export const nightPane: NotesPainter = (c, w, h) => {
  const r = 28;
  c.fillStyle = 'rgba(5,4,16,0.5)'; c.fill(rounded(4, 10, w, h, r));
  c.fillStyle = INK; c.fill(rounded(-3, -3, w + 6, h + 6, r + 3));
  const face = rounded(0, 0, w, h, r);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#120d33'); g.addColorStop(0.7, '#2a1f5c'); g.addColorStop(1, '#3b2d72');
  c.fillStyle = g; c.fill(face);
  c.save(); c.clip(face);
  // stars, seeded so the card always looks the same
  let s = 7;
  const rnd = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < Math.round((w * h) / 2600); i++) {
    c.fillStyle = `rgba(255,255,255,${0.25 + rnd() * 0.5})`;
    const z = rnd() < 0.85 ? 2 : 3;
    c.fillRect(rnd() * w, rnd() * h, z, z);
  }
  // a soft beam of light from the top middle
  const bw = Math.min(w * 0.5, 260);
  const bg = c.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, rgba(MINT, 0.16)); bg.addColorStop(1, rgba(MINT, 0.02));
  c.fillStyle = bg; c.beginPath(); c.moveTo(w / 2 - bw * 0.22, 0); c.lineTo(w / 2 + bw * 0.22, 0); c.lineTo(w / 2 + bw, h); c.lineTo(w / 2 - bw, h); c.closePath(); c.fill();
  // the moon in the top right corner
  const mx = w - 56, my = 50;
  const halo = c.createRadialGradient(mx, my, 10, mx, my, 70);
  halo.addColorStop(0, rgba(MOON, 0.3)); halo.addColorStop(1, rgba(MOON, 0));
  c.fillStyle = halo; c.fillRect(mx - 70, my - 70, 140, 140);
  c.fillStyle = rgba(MOON); c.beginPath(); c.arc(mx, my, 22, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#e8dca0'; c.beginPath(); c.arc(mx - 7, my - 5, 5, 0, Math.PI * 2); c.arc(mx + 8, my + 7, 3.5, 0, Math.PI * 2); c.fill();
  // the dark farm hills along the foot
  c.fillStyle = 'rgba(16,40,42,0.85)';
  c.beginPath(); c.ellipse(w * 0.2, h + 16, w * 0.4, 40, 0, Math.PI, Math.PI * 2); c.fill();
  c.beginPath(); c.ellipse(w * 0.78, h + 22, w * 0.45, 42, 0, Math.PI, Math.PI * 2); c.fill();
  c.restore();
  c.lineWidth = 2.5; c.strokeStyle = rgba(MINT, 0.6); c.stroke(rounded(7, 7, w - 14, h - 14, r - 6));
};

/** The emblem: the saucer beaming a cow up in front of the moon. */
export function saucerEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  // the moon behind, upper left
  const mx = 58 * u, my = 64 * u;
  const halo = c.createRadialGradient(mx, my, 10 * u, mx, my, 70 * u);
  halo.addColorStop(0, rgba(MOON, 0.45)); halo.addColorStop(1, rgba(MOON, 0));
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  c.fillStyle = rgba(MOON); c.strokeStyle = INK; c.lineWidth = 3 * u;
  c.beginPath(); c.arc(mx, my, 34 * u, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#e8dca0'; c.beginPath(); c.arc(mx - 10 * u, my - 8 * u, 7 * u, 0, Math.PI * 2); c.arc(mx + 12 * u, my + 10 * u, 5 * u, 0, Math.PI * 2); c.arc(mx + 8 * u, my - 14 * u, 3 * u, 0, Math.PI * 2); c.fill();
  // the beam from the saucer down past the foot
  const sx = 112 * u, sy = 58 * u;
  const bg = c.createLinearGradient(0, sy, 0, size);
  bg.addColorStop(0, rgba(MINT, 0.6)); bg.addColorStop(1, rgba(MINT, 0.12));
  c.fillStyle = bg; c.beginPath(); c.moveTo(sx - 18 * u, sy + 10 * u); c.lineTo(sx + 18 * u, sy + 10 * u); c.lineTo(sx + 56 * u, size); c.lineTo(sx - 56 * u, size); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(230,255,240,0.55)'; c.lineWidth = 3 * u;
  for (const f of [0.35, 0.6, 0.85]) {
    const y = sy + 10 * u + (size - sy - 10 * u) * f, half = 18 * u + 38 * u * f;
    c.beginPath(); c.moveTo(sx - half, y); c.lineTo(sx + half, y); c.stroke();
  }
  cow(c, sx + 4 * u, 132 * u, 1.35 * u, 0.25);
  saucer(c, sx, sy, 1.15 * u);
  // sparkles round the beam
  c.fillStyle = '#ffffff';
  for (const [x, y, z] of [[60, 140, 4], [168, 110, 3], [150, 170, 3.5], [74, 186, 2.5]]) {
    c.beginPath(); c.moveTo(x * u, (y - z * 2) * u); c.lineTo((x + z * 0.6) * u, y * u); c.lineTo(x * u, (y + z * 2) * u); c.lineTo((x - z * 0.6) * u, y * u); c.closePath(); c.fill();
  }
}

/** Round the screen: a band of the saucer's riveted hull with chasing lights. */
export const HULL: BorderStyle = {
  thick: 18,
  inset: 6,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fill(rounded(0, 0, len, thick, thick / 2));
    const g = c.createLinearGradient(0, 0, 0, thick);
    g.addColorStop(0, '#6b5bb4'); g.addColorStop(0.5, rgba(VIOLET)); g.addColorStop(1, '#241a52');
    c.fillStyle = g; c.fill(rounded(2, 2, len - 4, thick - 4, (thick - 4) / 2));
    for (let x = 16, i = 0; x < len - 10; x += 26, i++) {
      if (i % 3 === 2) { c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(x, thick / 2, 1.8, 0, Math.PI * 2); c.fill(); continue; }
      lamp(c, x, thick / 2, 2.8, LIGHTS[i % 3]);
    }
  },
  corner: {
    size: 58,
    inset: 0,
    draw(c, size) {
      c.fillStyle = INK; c.beginPath(); c.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2); c.fill();
      const g = c.createRadialGradient(size / 2, size * 0.4, 2, size / 2, size / 2, size / 2);
      g.addColorStop(0, '#3b2d72'); g.addColorStop(1, '#120d33');
      c.fillStyle = g; c.beginPath(); c.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2); c.fill();
      c.fillStyle = rgba(MINT, 0.35); c.beginPath(); c.moveTo(size / 2 - 6, size * 0.46); c.lineTo(size / 2 + 6, size * 0.46); c.lineTo(size / 2 + 14, size * 0.86); c.lineTo(size / 2 - 14, size * 0.86); c.closePath(); c.fill();
      saucer(c, size / 2, size * 0.4, size / 150, false);
    },
  },
};

export const UFO_THEME: MenuTheme = {
  font: LOBSTER,
  fontScale: 1,
  // the in-game text (txt titles, popups, banners) in the display face too (menu-theme.ts playFont)
  playFont: true,
  palette: {
    primary: LIME, secondary: VIOLET, board: NIGHT, trim: MOON,
    label: '#ffffff', labelStroke: INK, muted: '#b9b0e6', accent: '#ffe27a',
    heading: '#7dffb0', body: '#f1eeff', icon: 0xffffff, shade: 0x0b0920,
  },
  logo: {
    fill: ['#f2fff6', '#a8ffcf', '#5ce39a', '#23a862'],
    outline: INK,
    outlineWidth: 0.12,
    rim: '#fff0b8',
    depth: '#0d4a2a',
    shadow: 'rgba(125,255,176,0.4)',
    size: 128,
    upper: false,
    lineHeight: 0.95,
    emblem: { draw: saucerEmblem, size: 230, overlap: 0.22 },
  },
  skin: hullPainter,
  frame: { border: HULL, notes: nightPane, vignette: 0.5, dim: 0.12 },
  overlays: { lose: '#ff8a7a', win: '#7dffb0' },
  // the HUD chips as panes of night glass with a mint line along the foot
  hud: {
    pad: 10,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      const r = Math.min(h / 2, 18);
      c.fillStyle = 'rgba(5,4,16,0.45)'; c.fill(rounded(1, 4, w, h, r));
      c.fillStyle = INK; c.fill(rounded(-2, -2, w + 4, h + 4, r + 2));
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(42,31,92,0.95)'); g.addColorStop(1, 'rgba(18,13,51,0.95)');
      c.fillStyle = g; c.fill(rounded(0, 0, w, h, r));
      c.fillStyle = rgba(MINT, 0.7); c.fillRect(r, h - 4, w - 2 * r, 2);
    },
    text: '#ffffff', caption: '#a8ffcf',
  },
};
