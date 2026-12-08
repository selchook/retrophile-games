// Traffic Racer's menu theme (src/core/menu-theme.ts): the motorway in the game's retro look
// (Press Start 2P with the house's full-height Turkish İ, Ö and Ü in front of it) and the road's
// own colours: roadworks orange, the information signs' blue, the lane paint's white and yellow,
// the asphalt and the player's red car. The main button (PLAY, RESUME, RETRY) is an orange
// roadworks arrow board pointed at both ends, with a white reflective border, black chevrons and
// amber lamps; the other buttons are blue information signs with a reflective border line, bolts
// and, under a wide one, two grey posts. The switches sit in a strip of asphalt with a dashed lane
// line, the screen is framed by black-and-yellow hazard stripes with a traffic cone in each
// corner, the how-to is a big blue information sign, and the emblem is the red car on its lane in
// a yellow warning diamond. Hard edges, no blur: every piece is painted once on a canvas under the
// Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

export const ORANGE = 0xf26a10, BLUE = 0x1f58b8, YELLOW = 0xffcf1f, WHITE = 0xf4f6f0, ASPHALT = 0x2a2c33, RED = 0xe0302a;
export const INK = '#0a0b0e';

export const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

// ------------------------------------------------------------------ pixel art

/** A rectangle with its corners stepped by `k` px (a pixel rounded sign). */
export function stepRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, k: number): void {
  const s = Math.max(1, Math.round(k / 2));
  c.fillRect(x + k, y, w - 2 * k, h);
  c.fillRect(x, y + k, w, h - 2 * k);
  c.fillRect(x + s, y + s, w - 2 * s, h - 2 * s);
}

/**
 * A roadworks arrow board: a long sign whose two ends come to a point, drawn in `step` px stairs so
 * the slopes stay pixel-hard. `a` is how far each point reaches in from the end.
 */
function arrowBoard(x: number, y: number, w: number, h: number, a: number, step: number): Path2D {
  const p = new Path2D();
  const n = Math.max(1, Math.round(h / 2 / step)), sy = h / 2 / n, sx = a / n;
  p.moveTo(x + a, y); p.lineTo(x + w - a, y);
  for (let i = 1; i <= n; i++) { p.lineTo(x + w - a + sx * (i - 1), y + sy * i); p.lineTo(x + w - a + sx * i, y + sy * i); }
  for (let i = n - 1; i >= 0; i--) { p.lineTo(x + w - a + sx * (i + 1), y + h - sy * i); p.lineTo(x + w - a + sx * i, y + h - sy * i); }
  p.lineTo(x + a, y + h);
  for (let i = 1; i <= n; i++) { p.lineTo(x + a - sx * (i - 1), y + h - sy * i); p.lineTo(x + a - sx * i, y + h - sy * i); }
  for (let i = n - 1; i >= 0; i--) { p.lineTo(x + a - sx * (i + 1), y + sy * i); p.lineTo(x + a - sx * i, y + sy * i); }
  p.closePath();
  return p;
}

type Cell = [number, number, number, number, string];
const cells = (c: CanvasRenderingContext2D, x: number, y: number, p: number, list: Cell[], outline = true): void => {
  if (outline) { c.fillStyle = INK; for (const [i, j, w, h] of list) c.fillRect(x + (i - 1) * p, y + (j - 1) * p, (w + 2) * p, (h + 2) * p); }
  for (const [i, j, w, h, col] of list) { c.fillStyle = col; c.fillRect(x + i * p, y + j * p, w * p, h * p); }
};

/** The player's red car seen from above (10 x 18 cells), nose up. */
function pixelCar(c: CanvasRenderingContext2D, x: number, y: number, p: number): void {
  const R = rgba(RED), DR = rgba(shadeColor(RED, -0.4)), LR = rgba(shadeColor(RED, 0.35)), G = '#9fd4ff', DG = '#3b6a8f', T = '#16171c';
  cells(c, x, y, p, [[1, 0, 8, 18, R], [0, 2, 10, 14, R]]);
  cells(c, x, y, p, [
    [-1, 3, 1, 3, T], [10, 3, 1, 3, T], [-1, 12, 1, 3, T], [10, 12, 1, 3, T],           // tyres
    [1, 0, 8, 1, LR], [0, 2, 1, 14, LR], [9, 2, 1, 14, DR], [1, 17, 8, 1, DR],         // body light and shade
    [2, 5, 6, 3, G], [2, 5, 6, 1, '#e8f6ff'], [2, 12, 6, 2, DG],                         // windscreen, rear window
    [2, 8, 6, 4, shadeColorStr(RED, -0.15)],                                            // roof
    [1, 0, 2, 1, '#fff6c0'], [7, 0, 2, 1, '#fff6c0'],                                   // headlights
    [1, 17, 2, 1, '#ff6a5a'], [7, 17, 2, 1, '#ff6a5a'],                                 // tail lights
  ], false);
}
const shadeColorStr = (c: number, k: number): string => rgba(shadeColor(c, k));

/** A traffic cone seen from above (13 x 13 cells): orange base, a white reflective band, the tip. */
function pixelCone(c: CanvasRenderingContext2D, x: number, y: number, p: number): void {
  const O = '#ff7a1a', DO = '#b84a0a', W = '#f4f6f0';
  cells(c, x, y, p, [[0, 0, 13, 13, '#2a2c33']]);
  cells(c, x, y, p, [[0, 0, 13, 13, DO], [1, 1, 11, 11, O], [3, 3, 7, 7, W], [4, 4, 5, 5, O], [5, 5, 3, 3, '#ffb36a'], [6, 6, 1, 1, '#ffffff']], false);
}

/** A hex bolt (4 px cells). */
export function bolt(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  c.fillStyle = INK; c.fillRect(x - 1, y - 1, s + 2, s + 2);
  c.fillStyle = '#b8bec8'; c.fillRect(x, y, s, s);
  c.fillStyle = '#ffffff'; c.fillRect(x, y, Math.ceil(s / 2), Math.ceil(s / 2));
}

// ------------------------------------------------------------------ the skin

/**
 * An information sign (every piece but the main button): a face in the piece's colour inside a
 * white reflective border line, an ink outline, a hard shine across the top, bolts in the corners and, on a wide sign, two grey posts
 * showing underneath. A press sinks it; hover lights an amber reflector rim, the chosen switch
 * segment a white one; a disabled sign is weathered grey. The track is asphalt with a dashed lane
 * line; boards (and the plate under the Ayvago logo) are dark asphalt with a yellow edge line.
 */
const signPainter: SkinPainter = (c, kind, w, h, o) => {
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const k = Math.max(4, Math.min(10, Math.round(h * 0.12)));
  if (kind === 'track') {
    c.fillStyle = INK; stepRect(c, -3, -3, w + 6, h + 6, k + 2);
    c.fillStyle = rgba(ASPHALT); stepRect(c, 0, 0, w, h, k);
    c.fillStyle = 'rgba(255,255,255,0.06)';
    for (let i = 0; i < (w * h) / 60; i++) c.fillRect(((i * 37) % (w - 8)) + 4, ((i * 53) % (h - 8)) + 4, 2, 2);
    c.fillStyle = rgba(YELLOW, 0.8); c.fillRect(k, 4, w - 2 * k, 2); c.fillRect(k, h - 6, w - 2 * k, 2);
    c.fillStyle = 'rgba(255,255,255,0.35)';
    for (let x = 14; x < w - 24; x += 34) c.fillRect(x, h / 2 - 1, 18, 3);
    return;
  }
  if (kind === 'board' || (kind === 'plate' && o.color === o.palette.board)) { asphaltPanel(c, w, h); return; }
  if (kind === 'button' && !off && o.color === o.palette.primary) { roadworksBoard(c, w, h, o.color, down, over, on); return; }
  const col = off ? 0x5a6066 : o.color;
  const dy = down ? 3 : 0;
  const posts = kind === 'button' && w >= 240 && h >= 70;
  if (posts) {
    for (const px of [w * 0.25 - 6, w * 0.75 - 6]) {
      c.fillStyle = INK; c.fillRect(px - 2, h - 6, 16, 20);
      c.fillStyle = '#8a929c'; c.fillRect(px, h - 6, 12, 18);
      c.fillStyle = '#c4cad2'; c.fillRect(px, h - 6, 4, 18);
    }
  }
  c.fillStyle = 'rgba(0,0,0,0.55)'; stepRect(c, 4, 7, w, h, k);
  c.fillStyle = INK; stepRect(c, -2, dy - 2, w + 4, h + 4, k + 1);
  c.fillStyle = rgba(down ? shadeColor(col, -0.2) : col); stepRect(c, 0, dy, w, h, k);
  // the lower half a shade darker, a hard shine band at the top
  c.fillStyle = rgba(shadeColor(col, -0.22)); c.fillRect(k, dy + h * 0.58, w - 2 * k, h * 0.42 - k);
  c.fillRect(Math.ceil(k / 2), dy + h * 0.58, w - k, h * 0.42 - k);
  c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(k, dy + 3, w - 2 * k, Math.max(2, Math.round(h * 0.1)));
  // the white reflective border line inside the edge
  const b = Math.max(4, Math.round(h * 0.08)), lw = kind === 'round' || h < 60 ? 2 : 3;
  if (kind !== 'round') {
    c.fillStyle = off ? '#9aa0a6' : rgba(WHITE);
    c.fillRect(b + k / 2, dy + b, w - 2 * b - k, lw); c.fillRect(b + k / 2, dy + h - b - lw, w - 2 * b - k, lw);
    c.fillRect(b, dy + b + k / 2, lw, h - 2 * b - k); c.fillRect(w - b - lw, dy + b + k / 2, lw, h - 2 * b - k);
  }
  if (!off && kind === 'button' && h >= 56) {
    const s = h >= 90 ? 5 : 4;
    for (const [bx, by] of [[b + 6, b + 6], [w - b - 6 - s, b + 6], [b + 6, h - b - 6 - s], [w - b - 6 - s, h - b - 6 - s]]) bolt(c, bx, by + dy, s);
  }
  if (over || on) {
    c.fillStyle = rgba(over ? YELLOW : WHITE);
    const t = 4;
    c.fillRect(k, dy - 2 - t, w - 2 * k, t); c.fillRect(k, dy + h + 2, w - 2 * k, t);
    c.fillRect(-2 - t, dy + k, t, h - 2 * k); c.fillRect(w + 2, dy + k, t, h - 2 * k);
  }
};

/**
 * The main button (PLAY, RESUME, RETRY): an orange roadworks arrow board pointed at both ends, a
 * white reflective border following its outline, a black chevron pointing outwards in each end,
 * amber lamps on top and two posts under a wide one. A press sinks it; hover lights an amber rim,
 * a chosen one a white rim.
 */
function roadworksBoard(c: CanvasRenderingContext2D, w: number, h: number, col: number, down: boolean, over: boolean, on: boolean): void {
  const dy = down ? 3 : 0;
  const a = Math.round(Math.min(h * 0.42, w * 0.12));
  const step = Math.max(3, Math.round(h / 16));
  if (w >= 240 && h >= 70) {
    for (const px of [w * 0.28 - 6, w * 0.72 - 6]) {
      c.fillStyle = INK; c.fillRect(px - 2, h - 6, 16, 20);
      c.fillStyle = '#8a929c'; c.fillRect(px, h - 6, 12, 18);
      c.fillStyle = '#c4cad2'; c.fillRect(px, h - 6, 4, 18);
    }
  }
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(arrowBoard(4, 7, w, h, a, step));
  c.fillStyle = INK; c.fill(arrowBoard(-3, dy - 3, w + 6, h + 6, a + 2, step));
  const face = arrowBoard(0, dy, w, h, a, step);
  c.fillStyle = rgba(down ? shadeColor(col, -0.2) : col); c.fill(face);
  c.save(); c.clip(face);
  c.fillStyle = rgba(shadeColor(col, -0.2)); c.fillRect(0, dy + h * 0.58, w, h * 0.42);
  c.fillStyle = 'rgba(255,255,255,0.2)'; c.fillRect(0, dy + 3, w, Math.max(2, Math.round(h * 0.1)));
  c.restore();
  // the white reflective border, a few px inside the outline
  const b = Math.max(5, Math.round(h * 0.09));
  c.lineWidth = h < 60 ? 2 : 3; c.strokeStyle = rgba(WHITE);
  c.stroke(arrowBoard(b, dy + b, w - 2 * b, h - 2 * b, Math.max(2, a - b * 0.5), step));
  // black chevrons pointing out at both ends
  if (h >= 56) {
    const ch = Math.round(h * 0.34), cw = Math.round(ch * 0.45), t = Math.max(4, Math.round(h * 0.07));
    const chevron = (x: number, dir: number): void => {
      const p = new Path2D(), cy = dy + h / 2;
      p.moveTo(x, cy - ch / 2); p.lineTo(x + t, cy - ch / 2); p.lineTo(x + t + dir * cw, cy); p.lineTo(x + t, cy + ch / 2);
      p.lineTo(x, cy + ch / 2); p.lineTo(x + dir * cw, cy); p.closePath();
      c.fillStyle = '#16171c'; c.fill(p);
    };
    // one chevron in each pointed end, its tip just inside the reflective border, clear of the label
    chevron(w - b - 10 - t - cw, 1);
    chevron(b + 10 + cw, -1);
  }
  // two amber lamps on top of a wide board
  if (w >= 240 && h >= 70) {
    for (const lx of [a + 10, w - a - 24]) {
      c.fillStyle = INK; c.fillRect(lx - 2, dy - 12, 18, 12);
      c.fillStyle = '#ffb21f'; c.fillRect(lx, dy - 10, 14, 9);
      c.fillStyle = '#fff2b0'; c.fillRect(lx + 2, dy - 9, 5, 3);
    }
  }
  if (over || on) {
    c.lineWidth = 5; c.strokeStyle = rgba(over ? YELLOW : WHITE);
    c.stroke(arrowBoard(-7, dy - 7, w + 14, h + 14, a + 4, step));
  }
}

/** Dark asphalt with a yellow edge line and a little grit: boards and the Ayvago logo's plate. */
function asphaltPanel(c: CanvasRenderingContext2D, w: number, h: number): void {
  const k = Math.max(4, Math.min(10, Math.round(Math.min(w, h) * 0.12)));
  c.fillStyle = 'rgba(0,0,0,0.55)'; stepRect(c, 4, 7, w, h, k);
  c.fillStyle = INK; stepRect(c, -2, -2, w + 4, h + 4, k + 1);
  c.fillStyle = '#1d1f25'; stepRect(c, 0, 0, w, h, k);
  c.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < (w * h) / 80; i++) c.fillRect(((i * 41) % (w - 8)) + 4, ((i * 59) % (h - 8)) + 4, 2, 2);
  c.fillStyle = rgba(YELLOW, 0.75); c.fillRect(k + 4, 5, w - 2 * k - 8, 2);
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(k, h - 6, w - 2 * k, 4);
}

/** The how-to card and the pause and result screens' card: a big blue information sign. */
const infoSign: NotesPainter = (c, w, h) => {
  // two posts behind the sign
  for (const px of [w * 0.22, w * 0.78 - 18]) {
    c.fillStyle = INK; c.fillRect(px - 2, h - 20, 22, 40);
    c.fillStyle = '#8a929c'; c.fillRect(px, h - 20, 18, 38);
    c.fillStyle = '#c4cad2'; c.fillRect(px, h - 20, 5, 38);
  }
  c.fillStyle = 'rgba(0,0,0,0.55)'; stepRect(c, 6, 10, w, h, 12);
  c.fillStyle = INK; stepRect(c, -3, -3, w + 6, h + 6, 14);
  c.fillStyle = rgba(shadeColor(BLUE, -0.25)); stepRect(c, 0, 0, w, h, 12);
  c.fillStyle = rgba(shadeColor(BLUE, -0.12)); c.fillRect(12, 8, w - 24, h - 16);
  c.fillStyle = 'rgba(255,255,255,0.07)'; c.fillRect(12, 8, w - 24, 22);
  c.fillStyle = rgba(WHITE);
  c.fillRect(18, 10, w - 36, 4); c.fillRect(18, h - 14, w - 36, 4);
  c.fillRect(10, 18, 4, h - 36); c.fillRect(w - 14, 18, 4, h - 36);
  for (const [x, y] of [[22, 22], [w - 30, 22], [22, h - 30], [w - 30, h - 30]]) bolt(c, x, y, 6);
};

/** The emblem: the red car on its lane, inside a yellow warning diamond with a black rim. */
export function racerEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  const p = Math.max(2, Math.round(5 * u));
  const cx = size / 2, cy = size / 2;
  // the diamond, drawn in pixel rows
  const R = Math.round(88 * u), step = Math.max(2, Math.round(4 * u));
  const diamond = (r: number, col: string): void => {
    c.fillStyle = col;
    for (let j = -r; j <= r; j += step) { const half = r - Math.abs(j); c.fillRect(Math.round(cx - half), Math.round(cy + j), Math.round(half * 2), step); }
  };
  diamond(R + 4 * u, INK);
  diamond(R, rgba(YELLOW));
  diamond(R - 9 * u, INK);
  diamond(R - 14 * u, rgba(YELLOW));
  // a stretch of road down the middle
  c.save();
  c.beginPath(); c.moveTo(cx, cy - R + 16 * u); c.lineTo(cx + R - 16 * u, cy); c.lineTo(cx, cy + R - 16 * u); c.lineTo(cx - R + 16 * u, cy); c.closePath(); c.clip();
  const rw = Math.round(70 * u);
  c.fillStyle = rgba(ASPHALT); c.fillRect(cx - rw / 2, 0, rw, size);
  c.fillStyle = rgba(WHITE); c.fillRect(cx - rw / 2, 0, 3 * u, size); c.fillRect(cx + rw / 2 - 3 * u, 0, 3 * u, size);
  c.fillStyle = 'rgba(255,255,255,0.75)';
  for (let y = cy - R; y < cy + R; y += 26 * u) c.fillRect(cx - 1.5 * u - rw * 0.25, y, 3 * u, 13 * u);
  // speed lines behind the car
  c.fillStyle = 'rgba(255,255,255,0.55)';
  c.fillRect(cx + rw * 0.36, cy + 22 * u, 2 * u, 26 * u); c.fillRect(cx - rw * 0.06 - 2 * u, cy + 34 * u, 2 * u, 22 * u);
  c.restore();
  pixelCar(c, Math.round(cx + rw * 0.18 - 5 * p), Math.round(cy - 9 * p + 2 * u), p);
}

/** Round the screen: black-and-yellow hazard stripes with a white line inside, a traffic cone (from above) in each corner. */
export const HAZARD: BorderStyle = {
  thick: 16,
  inset: 4,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 0, len, thick);
    c.save();
    c.beginPath(); c.rect(0, 2, len, thick - 6); c.clip();
    c.fillStyle = rgba(YELLOW); c.fillRect(0, 2, len, thick - 6);
    c.fillStyle = '#16171c';
    for (let x = -thick; x < len + thick; x += 24) {
      c.beginPath(); c.moveTo(x, 2); c.lineTo(x + 12, 2); c.lineTo(x + 12 + thick, thick); c.lineTo(x + thick, thick); c.closePath(); c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(0, 2, len, 2);
    c.restore();
    c.fillStyle = rgba(WHITE, 0.85); c.fillRect(0, thick - 3, len, 2);
  },
  corner: {
    size: 60,
    inset: 0,
    draw(c, size) {
      c.fillStyle = INK; stepRect(c, 0, 0, size, size, 8);
      c.fillStyle = '#2a2c33'; stepRect(c, 3, 3, size - 6, size - 6, 6);
      const p = Math.max(2, Math.floor((size - 14) / 13));
      pixelCone(c, (size - 13 * p) / 2, (size - 13 * p) / 2, p);
    },
  },
};

export const RACER_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: ORANGE, secondary: BLUE, board: 0x1d1f25, trim: YELLOW,
    label: '#ffffff', labelStroke: INK, muted: '#9aa7b8', accent: '#ffcf1f',
    heading: '#ffcf1f', body: '#ffffff', icon: 0xffffff, shade: 0x07090c,
  },
  logo: {
    fill: ['#fff7b8', '#ffcf1f', '#f29a12'],
    outline: '#101116',
    outlineWidth: 0.12,
    rim: '#f4f6f0',
    depth: '#7a2410',
    bevel: false,
    shadow: 'rgba(0,0,0,0.6)',
    size: 104,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: racerEmblem, size: 210, overlap: 0.14 },
  },
  skin: signPainter,
  frame: { border: HAZARD, notes: infoSign, vignette: 0.5, dim: 0.2 },
  // the HUD chips (score, lives, level, fuel, distance, speed, combo, pause) as little asphalt signs
  hud: {
    pad: 8,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      c.fillStyle = 'rgba(0,0,0,0.5)'; stepRect(c, 2, 4, w, h, 6);
      c.fillStyle = INK; stepRect(c, -2, -2, w + 4, h + 4, 7);
      c.fillStyle = 'rgba(29,31,37,0.94)'; stepRect(c, 0, 0, w, h, 6);
      c.fillStyle = rgba(WHITE, 0.8);
      c.fillRect(6, 3, w - 12, 2); c.fillRect(6, h - 5, w - 12, 2);
      c.fillStyle = rgba(YELLOW); c.fillRect(3, 6, 2, h - 12); c.fillRect(w - 5, 6, 2, h - 12);
    },
    text: '#ffffff', caption: '#ffcf1f',
  },
  overlays: { lose: '#ff4d3d', win: '#3fd46a' },
};
