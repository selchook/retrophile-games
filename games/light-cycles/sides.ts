import type { Rect } from './frame';
import { CELL, X0, Y0, FW, FH } from './view';

// Landscape only: the framed region (the whole 720 × 1280 view, the arena with the portrait HUD
// band above it, where the round badge keeps its place) and the grid painted beside it.

/** The framed region in view units: the whole portrait screen. */
export const FIELD_REGION: Rect = { x: 0, y: 0, w: 720, h: 1280 };

/**
 * Round the arena: the arena's dark grid carried on outwards in its own cells (brighter every
 * fifth line), fading towards the screen's edges, and two light trails, the player's cyan from the
 * lower left and the rival's orange from the upper right, running in at right angles to the rim.
 * Hard edges, no blur, like the rest of the retro look.
 */
export function paintSides(c: CanvasRenderingContext2D, w: number, h: number, f: Rect, rival: number, trails = true): void {
  const z = f.w / FIELD_REGION.w;
  const X = (x: number) => f.x + (x - FIELD_REGION.x) * z, Y = (y: number) => f.y + (y - FIELD_REGION.y) * z;
  c.fillStyle = '#05040f'; c.fillRect(0, 0, w, h);
  const ax0 = X(X0 - 2), ax1 = X(X0 + FW + 2), ay0 = Y(Y0 - 2), ay1 = Y(Y0 + FH + 2);
  const fade = (x: number) => {
    const d = x < ax0 ? ax0 - x : x > ax1 ? x - ax1 : 0;
    return Math.max(0, 1 - d / (f.x + 40));
  };
  const step = CELL * z;
  const line = (x: number, y: number, ww: number, hh: number, rgb: string, a: number) => {
    if (a <= 0.02) return;
    c.fillStyle = `rgba(${rgb},${a})`; c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(ww)), Math.max(1, Math.round(hh)));
  };
  // the grid in the arena's own cells over the whole screen (the arena's floor covers its part)
  const x0 = X(X0), y0 = Y(Y0);
  for (let i = -Math.ceil(x0 / step); x0 + i * step <= w; i++) {
    const x = x0 + i * step;
    line(x, 0, 1, h, i % 5 === 0 ? '47,39,128' : '29,24,80', fade(x));
  }
  for (let j = -Math.ceil(y0 / step); y0 + j * step <= h; j++) {
    const y = y0 + j * step, rgb = j % 5 === 0 ? '47,39,128' : '29,24,80';
    const n = 40;
    for (let k = 0; k < n; k++) {
      const sx = (w * k) / n, ex = (w * (k + 1)) / n;
      line(sx, y, ex - sx, 1, rgb, fade((sx + ex) / 2));
    }
  }
  if (!trails) return;
  // two light trails running in to the rim at right angles (the Play scene only)
  const trail = (pts: Array<[number, number]>, col: string) => {
    for (let i = 1; i < pts.length; i++) {
      const [x1, y1] = pts[i - 1], [x2, y2] = pts[i];
      const x = Math.min(x1, x2), y = Math.min(y1, y2), ww = Math.abs(x2 - x1), hh = Math.abs(y2 - y1);
      c.fillStyle = col + '0.25)'; c.fillRect(x - 5, y - 5, ww + 10, hh + 10);
      c.fillStyle = col + '0.95)'; c.fillRect(x - 2, y - 2, ww + 4, hh + 4);
      c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillRect(x - 0.5, y - 0.5, ww + 1, hh + 1);
    }
  };
  const g = (v: number) => Math.round(v / step) * step;
  const rgbOf = (n: number) => `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},`;
  trail([[g(40), h + 10], [g(40), g(ay1 - 120)], [g(ax0 * 0.55), g(ay1 - 120)], [g(ax0 * 0.55), g(ay1 - 260)], [ax0 - 6, g(ay1 - 260)]], 'rgba(62,230,255,');
  trail([[g(w - 40), -10], [g(w - 40), g(ay0 + 230)], [w - g((w - ax1) * 0.55), g(ay0 + 230)], [w - g((w - ax1) * 0.55), g(ay0 + 380)], [ax1 + 6, g(ay0 + 380)]], rgbOf(rival));
}
