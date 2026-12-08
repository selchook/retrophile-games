// City Defender's menu theme (src/core/menu-theme.ts): the missile-defence command console, in the
// game's own retro look (Press Start 2P, with the house's full-height Turkish İ, Ö and Ü in front
// of it). Its colours are the bunker's, not the sky's: olive gunmetal panels, steel bezels with
// screws, the amber glow of an old radar tube and the yellow-and-black hazard stripes round the
// launch key. The buttons are chamfered console keys in steel bezels: PLAY is the big amber LAUNCH
// key, lit from inside, its bezel striped yellow and black; the other keys are gunmetal with an
// amber indicator lamp that lights on hover and on the chosen switch segment (which also wears an
// amber rim). A gunmetal rail with an amber range scale and hazard-striped plates runs round the
// screen with an amber radar scope in each corner, the how-to glows on an amber radar tube with its
// range rings, and a pixel skyline under a flickering blast, two warhead trails coming in and the
// interceptor's trail going up, stands behind the logo. Hard edges, no blur: every piece is painted
// once on a canvas under the Ayvago intro; nothing here runs in play.
import { shadeColor, type MenuTheme, type SkinPainter, type NotesPainter, type BorderStyle } from '@core';

export const AMBER = 0xffa31a, GUN = 0x3a4230, STEEL = 0x6b725e, BOARD = 0x15180f, HAZARD = 0xffc81e, WINDOW = 0xffe27a;
export const TOWER = [0x3e6fd8, 0x5d8af0, 0x4a5fc1, 0x6aa2ff, 0x3e6fd8];
export const INK = '#07080a';

export const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/** A console key's outline: a rectangle with its four corners cut off at 45 degrees, `k` px each. */
export function chamfer(x: number, y: number, w: number, h: number, k: number): Path2D {
  const p = new Path2D();
  k = Math.max(0, Math.min(k, w / 2, h / 2));
  p.moveTo(x + k, y); p.lineTo(x + w - k, y); p.lineTo(x + w, y + k); p.lineTo(x + w, y + h - k);
  p.lineTo(x + w - k, y + h); p.lineTo(x + k, y + h); p.lineTo(x, y + h - k); p.lineTo(x, y + k);
  p.closePath();
  return p;
}

export function scanlines(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, gap: number, a: number): void {
  c.fillStyle = `rgba(0,0,0,${a})`;
  for (let yy = y + gap - 1; yy < y + h; yy += gap) c.fillRect(x, yy, w, 1);
}

/** Yellow-and-black hazard stripes over the current clip, `s` px wide. */
export function hazard(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, s: number): void {
  c.fillStyle = '#16160f'; c.fillRect(x, y, w, h);
  c.fillStyle = rgba(HAZARD);
  for (let xx = x - h; xx < x + w + h; xx += s * 2) {
    c.beginPath(); c.moveTo(xx, y + h); c.lineTo(xx + h, y); c.lineTo(xx + h + s, y); c.lineTo(xx + s, y + h); c.closePath(); c.fill();
  }
}

/** A screw head: a steel disc with a slot. */
export function screw(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.fillStyle = INK; c.fillRect(Math.round(x - r - 1), Math.round(y - r - 1), Math.round(2 * r + 2), Math.round(2 * r + 2));
  c.fillStyle = rgba(shadeColor(STEEL, 0.35)); c.fillRect(Math.round(x - r), Math.round(y - r), Math.round(2 * r), Math.round(2 * r));
  c.fillStyle = INK; c.fillRect(Math.round(x - r), Math.round(y - 0.5), Math.round(2 * r), 1);
}

/** An indicator lamp: a small square in a dark socket, lit amber or dark. */
export function lamp(c: CanvasRenderingContext2D, x: number, y: number, s: number, lit: boolean): void {
  c.fillStyle = INK; c.fillRect(Math.round(x - 2), Math.round(y - 2), Math.round(s + 4), Math.round(s + 4));
  c.fillStyle = lit ? rgba(AMBER) : '#3a2a12'; c.fillRect(Math.round(x), Math.round(y), Math.round(s), Math.round(s));
  if (lit) { c.fillStyle = '#fff1c8'; c.fillRect(Math.round(x + 1), Math.round(y + 1), Math.max(1, Math.round(s * 0.35)), Math.max(1, Math.round(s * 0.35))); }
}
/**
 * The game's city, the same five towers with lit windows, `p` px per texel, its foot at (x, y).
 * `tint` draws it in one colour (a silhouette), `lit` the window colour.
 */
export function skyline(c: CanvasRenderingContext2D, x: number, y: number, p: number, tint?: string, lit = rgba(WINDOW)): void {
  const blds = [[0, 22, 26], [10, 14, 40], [22, 12, 30], [32, 16, 46], [46, 18, 34]];
  blds.forEach(([bx, w, h], i) => {
    c.fillStyle = tint ?? rgba(TOWER[i]);
    c.fillRect(Math.round(x + bx * p), Math.round(y - h * p), Math.ceil(w * p), Math.ceil(h * p));
    c.fillStyle = lit;
    for (let wy = 48 - h + 4; wy < 44; wy += 7) for (let wx = bx + 3; wx < bx + w - 3; wx += 5) {
      if ((wx * 7 + wy * 3 + i) % 4) c.fillRect(Math.round(x + wx * p), Math.round(y - (48 - wy) * p), Math.max(1, Math.round(2 * p)), Math.max(1, Math.round(3 * p)));
    }
  });
}

/** A pixel disc (a blast), `r` px across in `p` px steps. */
function disc(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, p: number, color: string): void {
  c.fillStyle = color;
  for (let y = -r; y <= r; y += p) {
    const half = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)) / p) * p;
    c.fillRect(Math.round(cx - half), Math.round(cy + y), half * 2, p);
  }
}

/** A trail of square pixels from (x0, y0) to (x1, y1). */
function trail(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, p: number, color: string, core?: string): void {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (p * 0.8));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
    c.fillStyle = INK; c.fillRect(Math.round(x - p), Math.round(y - p), p * 2, p * 2);
  }
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
    c.fillStyle = color; c.fillRect(Math.round(x - p / 2), Math.round(y - p / 2), p, p);
    if (core) { c.fillStyle = core; c.fillRect(Math.round(x - p / 4), Math.round(y - p / 4), Math.max(1, p / 2), Math.max(1, p / 2)); }
  }
}

// ------------------------------------------------------------------ the skin

/**
 * The console key: a chamfered face in a steel bezel with an ink outline. PLAY (the amber primary)
 * is the LAUNCH key: its bezel is striped yellow and black and its face glows amber from inside.
 * The other keys are gunmetal with an amber lamp (at the left end of a wide key, in the top-right
 * corner of a switch segment), lit on hover and on the chosen
 * switch segment, which also wears an amber rim; hover wears a pale amber rim. A press sinks the
 * face and swaps its edges; a disabled key is dark with its lamp out. The track is a dark slot
 * with an amber range scale, the board a gunmetal panel screwed down at its corners.
 */
const consolePainter: SkinPainter = (c, kind, w, h, o) => {
  const P = o.palette;
  const down = o.state === 'down', off = o.state === 'off', over = o.state === 'over', on = o.state === 'on';
  const k = Math.max(5, Math.min(16, Math.round(Math.min(w, h) * 0.2)));
  if (kind === 'track' || kind === 'board') {
    c.fillStyle = INK; c.fill(chamfer(-3, -3, w + 6, h + 6, k + 2));
    const face = chamfer(0, 0, w, h, k);
    c.fillStyle = rgba(kind === 'track' ? 0x0c0e08 : GUN); c.fill(face);
    c.save(); c.clip(face);
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(0, 0, w, 5);
    if (kind === 'track') {
      c.fillStyle = rgba(AMBER, 0.6);
      for (let x = k; x < w - k; x += 10) c.fillRect(x, h - 6, 2, x % 50 < 10 ? 4 : 2);
    } else {
      c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(0, 5, w, 2);
    }
    scanlines(c, 0, 0, w, h, 4, 0.2);
    c.restore();
    if (kind === 'board' && w > 40 && h > 40) for (const [x, y] of [[k, k], [w - k, k], [k, h - k], [w - k, h - k]]) screw(c, x, y, 3);
    return;
  }
  const launch = o.color === AMBER && kind === 'button';
  const col = off ? 0x2a2c26 : o.color;
  const dy = down ? 3 : 0;
  const b = kind === 'round' ? Math.max(4, Math.round(h * 0.1)) : Math.max(5, Math.min(10, Math.round(h * 0.11)));
  // the shadow, the outline and the bezel
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(chamfer(4, 7, w, h, k));
  c.fillStyle = INK; c.fill(chamfer(-3, -3, w + 6, h + 6, k + 2));
  const bezel = chamfer(0, 0, w, h, k);
  c.save(); c.clip(bezel);
  if (launch && !off) hazard(c, 0, 0, w, h, Math.max(8, Math.round(h * 0.14)));
  else {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(shadeColor(STEEL, 0.3))); g.addColorStop(1, rgba(shadeColor(STEEL, -0.45)));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
  c.restore();
  // the face, inset in the bezel
  const fx = b, fy = b + dy, fw = w - 2 * b, fh = h - 2 * b - (down ? 0 : 3);
  c.fillStyle = INK; c.fill(chamfer(fx - 2, fy - 2, fw + 4, fh + 4, Math.max(2, k - b / 2) + 1));
  const face = chamfer(fx, fy, fw, fh, Math.max(2, k - b / 2));
  c.fillStyle = rgba(col); c.fill(face);
  c.save(); c.clip(face);
  if (launch && !off) {
    // lit from inside: a warm core, darker towards the edges
    const g = c.createRadialGradient(w / 2, fy + fh * 0.45, 4, w / 2, fy + fh * 0.45, Math.max(fw, fh) * 0.6);
    g.addColorStop(0, rgba(shadeColor(AMBER, 0.45))); g.addColorStop(0.55, rgba(AMBER)); g.addColorStop(1, rgba(shadeColor(AMBER, -0.35)));
    c.fillStyle = g; c.fillRect(fx, fy, fw, fh);
  }
  const e = Math.max(3, Math.round(fh * 0.08));
  const light = rgba(shadeColor(col, 0.4)), dark = rgba(shadeColor(col, -0.5));
  c.fillStyle = down ? dark : light; c.fillRect(fx, fy, fw, e);
  c.fillStyle = down ? light : dark; c.fillRect(fx, fy + fh - e, fw, e);
  scanlines(c, fx, fy, fw, fh, 4, launch ? 0.12 : 0.18);
  c.restore();
  // the lamp of a gunmetal key
  if (!launch && kind === 'button' && fh >= 30) {
    // at the left end of a wide key, in the top-right corner of a narrow one (a switch segment)
    const lit = !off && (on || over || down);
    if (fw >= 220) { const s = Math.max(6, Math.round(fh * 0.18)); lamp(c, fx + Math.max(8, s), fy + fh / 2 - s / 2, s, lit); }
    else if (fw >= 60) { const s = Math.max(4, Math.round(fh * 0.12)); lamp(c, fx + fw - s - 6, fy + e + 3, s, lit); }
  }
  if (kind === 'plate' && w >= 60 && h >= 50) for (const [x, y] of [[b + 4, b + 4 + dy], [w - b - 4, b + 4 + dy]]) screw(c, x, y, 2);
  if (over || on) {
    c.lineWidth = 5; c.strokeStyle = over ? rgba(P.trim) : rgba(AMBER); c.stroke(chamfer(-1.5, -1.5, w + 3, h + 3, k + 1));
  }
};

/** The how-to card and the pause and result screens' card: an amber radar tube with its range rings in a steel bezel. */
export const radarCard: NotesPainter = (c, w, h) => {
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(chamfer(6, 10, w, h, 18));
  c.fillStyle = INK; c.fill(chamfer(0, 0, w, h, 18));
  c.fillStyle = rgba(GUN); c.fill(chamfer(4, 4, w - 8, h - 8, 16));
  c.fillStyle = rgba(shadeColor(GUN, 0.4)); c.fillRect(22, 6, w - 44, 3);
  const screen = chamfer(14, 14, w - 28, h - 28, 10);
  c.fillStyle = 'rgba(16,9,2,0.97)'; c.fill(screen);
  c.save(); c.clip(screen);
  // range rings from the middle of the foot, as the bases see the sky, and the bearing lines
  const ox = w / 2, oy = h - 14;
  c.strokeStyle = rgba(AMBER, 0.12); c.lineWidth = 2;
  for (let r = 60; r < Math.max(w, h) * 1.2; r += 60) { c.beginPath(); c.arc(ox, oy, r, Math.PI, Math.PI * 2); c.stroke(); }
  for (const a of [0.2, 0.35, 0.5, 0.65, 0.8]) { c.beginPath(); c.moveTo(ox, oy); c.lineTo(ox - Math.cos(a * Math.PI) * w * 2, oy - Math.sin(a * Math.PI) * w * 2); c.stroke(); }
  const glow = c.createRadialGradient(ox, oy, 10, ox, oy, Math.max(w, h));
  glow.addColorStop(0, rgba(AMBER, 0.14)); glow.addColorStop(1, rgba(AMBER, 0));
  c.fillStyle = glow; c.fillRect(14, 14, w - 28, h - 28);
  scanlines(c, 14, 14, w - 28, h - 28, 3, 0.35);
  c.restore();
  c.lineWidth = 2; c.strokeStyle = rgba(AMBER, 0.55); c.stroke(chamfer(18, 18, w - 36, h - 36, 8));
  for (const [x, y] of [[10, h / 2], [w - 10, h / 2]]) screw(c, x, y, 3);
};

/** The emblem: the pixel skyline under a flickering blast, two warheads coming in, the interceptor going up. */
export function cityEmblem(c: CanvasRenderingContext2D, size: number): void {
  const u = size / 200;
  const halo = c.createRadialGradient(size * 0.55, size * 0.34, 6 * u, size * 0.55, size * 0.34, 96 * u);
  halo.addColorStop(0, 'rgba(255,190,70,0.45)'); halo.addColorStop(1, 'rgba(255,190,70,0)');
  c.fillStyle = halo; c.fillRect(0, 0, size, size);
  const p = Math.max(2, Math.round(4 * u));
  const bx = size * 0.58, by = size * 0.34;
  // the warheads' red trails, one caught in the blast, one still coming down to the left
  trail(c, size * 0.98, 0, bx + 10 * u, by - 8 * u, p, '#ec3013', '#ffd23f');
  trail(c, size * 0.1, 2 * u, size * 0.3, size * 0.5, p, '#ec3013', '#ffd23f');
  c.fillStyle = '#ffffff'; c.fillRect(Math.round(size * 0.3 - p), Math.round(size * 0.5 - p), p * 2, p * 2);
  // the interceptor's cyan trail up from the middle base to the blast
  trail(c, size * 0.5, size * 0.86, bx, by, p, '#3ee6ff', '#ffffff');
  // the blast: rings of the game's flicker colours
  disc(c, bx, by, 44 * u, p, INK);
  disc(c, bx, by, 40 * u, p, '#ec3013');
  disc(c, bx, by, 32 * u, p, '#ff7b00');
  disc(c, bx, by, 23 * u, p, '#ffd23f');
  disc(c, bx, by, 13 * u, p, '#ffffff');
  // the ground and two cities either side of a base
  const gy = size * 0.95, sp = 1.25 * u;
  c.fillStyle = INK; c.fillRect(0, gy - 2 * u, size, size - gy + 2 * u);
  c.fillStyle = '#8a6238'; c.fillRect(0, gy, size, 4 * u);
  c.fillStyle = INK; c.beginPath(); c.moveTo(size * 0.5 - 30 * u, gy); c.lineTo(size * 0.5, gy - 30 * u); c.lineTo(size * 0.5 + 30 * u, gy); c.fill();
  c.fillStyle = '#8a6238'; c.beginPath(); c.moveTo(size * 0.5 - 24 * u, gy); c.lineTo(size * 0.5, gy - 24 * u); c.lineTo(size * 0.5 + 24 * u, gy); c.fill();
  c.fillStyle = INK; c.fillRect(size * 0.5 - 8 * u, gy - 40 * u, 16 * u, 16 * u);
  c.fillStyle = '#c8cfe0'; c.fillRect(size * 0.5 - 6 * u, gy - 38 * u, 12 * u, 12 * u);
  for (const x of [size * 0.06, size * 0.6]) {
    c.fillStyle = INK; c.fillRect(x - 2 * u, gy - 48 * sp - 2 * u, 64 * sp + 4 * u, 48 * sp + 2 * u);
    skyline(c, x, gy, sp);
  }
}

/** Round the screen: a gunmetal console rail with an amber range scale and hazard-striped plates. */
export const RAIL: BorderStyle = {
  thick: 20,
  inset: 6,
  edge(c, len, thick) {
    c.fillStyle = INK; c.fillRect(0, 0, len, thick);
    c.fillStyle = rgba(GUN); c.fillRect(0, 2, len, thick - 4);
    c.fillStyle = rgba(shadeColor(GUN, 0.45)); c.fillRect(0, 2, len, 2);
    c.fillStyle = rgba(AMBER, 0.75);
    for (let x = 0; x < len; x += 12) c.fillRect(x, thick - 6, 2, x % 60 === 0 ? 4 : 2);
    for (let x = 90; x < len - 90; x += 220) {
      c.fillStyle = INK; c.fillRect(x - 1, 3, 46, 12);
      c.save(); c.beginPath(); c.rect(x, 4, 44, 10); c.clip(); hazard(c, x, 4, 44, 10, 6); c.restore();
    }
  },
  corner: {
    size: 52,
    inset: 1,
    draw(c, size) {
      c.fillStyle = INK; c.fill(chamfer(0, 0, size, size, 10));
      c.fillStyle = rgba(STEEL); c.fill(chamfer(3, 3, size - 6, size - 6, 8));
      const r = size / 2 - 9, o = size / 2;
      c.fillStyle = INK; c.beginPath(); c.arc(o, o, r + 2, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#180e03'; c.beginPath(); c.arc(o, o, r, 0, Math.PI * 2); c.fill();
      c.strokeStyle = rgba(AMBER, 0.4); c.lineWidth = 1.5;
      c.beginPath(); c.arc(o, o, r * 0.55, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(o - r, o); c.lineTo(o + r, o); c.moveTo(o, o - r); c.lineTo(o, o + r); c.stroke();
      c.fillStyle = rgba(AMBER, 0.4); c.beginPath(); c.moveTo(o, o); c.arc(o, o, r, -Math.PI / 2, -Math.PI / 8); c.closePath(); c.fill();
      c.strokeStyle = rgba(AMBER); c.lineWidth = 2; c.beginPath(); c.moveTo(o, o); c.lineTo(o + Math.cos(-Math.PI / 8) * r, o + Math.sin(-Math.PI / 8) * r); c.stroke();
      c.fillStyle = '#ff4a3a'; c.fillRect(o + r * 0.25, o - r * 0.6, 4, 4);
    },
  },
};

export const DEFENDER_THEME: MenuTheme = {
  // the house's full-height Turkish İ, Ö and Ü in front of Press Start 2P (src/core/turkish-font.ts)
  font: 'Ayvago Pixel TR", "Press Start 2P',
  fontScale: 0.66,
  palette: {
    primary: AMBER, secondary: GUN, board: BOARD, trim: 0xffd98a,
    label: '#ffffff', labelStroke: INK, muted: '#a3a88f', accent: '#ffb84a',
    heading: '#ffb21f', body: '#fff0d6', icon: 0xffffff, shade: 0x0d0a04,
  },
  logo: {
    fill: ['#ffffff', '#fff4d6', '#ffc35a', '#f08a10'],
    outline: INK,
    outlineWidth: 0.16,
    rim: '#ec3013',
    depth: '#4a2600',
    bevel: false,
    shadow: 'rgba(255,163,26,0.4)',
    size: 96,
    upper: true,
    lineHeight: 1.15,
    emblem: { draw: cityEmblem, size: 220, overlap: 0.12 },
  },
  skin: consolePainter,
  frame: { border: RAIL, notes: radarCard, vignette: 0.55, dim: 0.38 },
  overlays: { lose: '#ff6a55', win: '#5dff7a', titles: ['fallen'] },
  // the HUD chips as little console read-outs: chamfered corners, a steel bezel, an amber scale
  hud: {
    pad: 8,
    chip(c, w, h, pad) {
      c.translate(pad, pad);
      const k = Math.max(4, Math.round(h / 6));
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill(chamfer(2, 4, w, h, k));
      c.fillStyle = INK; c.fill(chamfer(-2, -2, w + 4, h + 4, k + 1));
      c.fillStyle = rgba(STEEL); c.fill(chamfer(0, 0, w, h, k));
      c.fillStyle = 'rgba(16,12,4,0.95)'; c.fill(chamfer(3, 3, w - 6, h - 6, k - 1));
      c.fillStyle = rgba(AMBER, 0.75); c.fillRect(k + 2, h - 5, w - 2 * k - 4, 2);
    },
    text: '#ffffff', caption: '#ffb21f',
  },
};
