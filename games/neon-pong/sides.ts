import type { Rect } from './frame';

// Landscape only: the framed part of the 720 × 1280 table (the walls and both goal lines, without
// the portrait HUD band above it) and the cabinet floor painted beside it.

/** The framed region in table units: full width, from the top of the grid (y 84) to the bottom. */
export const FIELD_REGION: Rect = { x: 0, y: 84, w: 720, h: 1196 };

const GRID = 'rgba(43,22,96,', PINK = 'rgba(255,79,163,', CYAN = 'rgba(62,230,255,';

/**
 * The table's violet grid running on past the cyan walls, fading out towards the screen's edges, the
 * pink net dashed out of the table at the centre line `mid` (table units), and hard pixel corner
 * marks in cyan: no blur, like the rest of the retro table.
 */
export function paintSides(c: CanvasRenderingContext2D, w: number, h: number, f: Rect, mid: number): void {
  const z = f.w / FIELD_REGION.w;
  const X = (x: number) => f.x + (x - FIELD_REGION.x) * z, Y = (y: number) => f.y + (y - FIELD_REGION.y) * z;
  c.fillStyle = '#07041a'; c.fillRect(0, 0, w, h);
  // the grid, aligned with the table's own (48 units from x 24, y 90)
  const step = 48 * z;
  const fade = (x: number) => {
    const d = x < f.x ? f.x - x : x - (f.x + f.w);
    return Math.max(0, 1 - d / (f.x * 1.05));
  };
  for (let x = X(24) - step * 40; x < w; x += step) {
    if (x > f.x - 2 && x < f.x + f.w + 2) continue;
    const a = fade(x) * 0.7;
    if (a <= 0.02) continue;
    c.fillStyle = GRID + a + ')'; c.fillRect(Math.round(x) - 1, 0, 2, h);
  }
  for (let y = Y(90) - step * 4; y < h; y += step) {
    for (const [x0, x1] of [[0, f.x], [f.x + f.w, w]]) {
      const segs = 24;
      for (let i = 0; i < segs; i++) {
        const sx = x0 + ((x1 - x0) * i) / segs, ex = x0 + ((x1 - x0) * (i + 1)) / segs;
        const a = fade((sx + ex) / 2) * 0.7;
        if (a <= 0.02) continue;
        c.fillStyle = GRID + a + ')'; c.fillRect(Math.round(sx), Math.round(y) - 1, Math.ceil(ex - sx), 2);
      }
    }
  }
  // the net, dashed out of the table into both panels
  const my = Math.round(Y(mid));
  for (const [x0, x1, dir] of [[f.x - 12, 20, -1], [f.x + f.w + 12, w - 20, 1]] as const) {
    for (let x = x0, i = 0; dir < 0 ? x > x1 : x < x1; x += dir * 26, i++) {
      const a = 0.55 * fade(x);
      if (a <= 0.03) break;
      c.fillStyle = PINK + a + ')';
      c.fillRect(dir < 0 ? x - 14 : x, my - 2, 14, 4);
    }
  }
  // stepped pixel corners round the table, cyan like its walls
  c.fillStyle = CYAN + '0.75)';
  const p = 6;
  for (const [x, y, sx, sy] of [[f.x - 18, 10, 1, 1], [f.x + f.w + 18, 10, -1, 1], [f.x - 18, h - 10, 1, -1], [f.x + f.w + 18, h - 10, -1, -1]]) {
    c.fillRect(x - (sx < 0 ? p : 0), y - (sy < 0 ? p * 4 : 0), p, p * 4);
    c.fillRect(x - (sx < 0 ? p * 4 : 0), y - (sy < 0 ? p : 0), p * 4, p);
  }
}
