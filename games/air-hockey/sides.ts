import { T, B, PINK, VIOLET, GOLD } from './table';
import type { Rect } from './frame';

// Landscape only: the part of the 720 × 1280 table that is framed (the rails and both goal
// pockets, without the portrait HUD band above the table), and the arena painted beside it.

/** The framed region in table units: full width, from just above the top goal pocket to the bottom. */
export const FIELD_REGION: Rect = { x: 0, y: 90, w: 720, h: 1190 };

const rgba = (c: number, a: number): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/**
 * The arena round the table in landscape: the night-blue floor of the table's own backdrop, a violet
 * halo, neon floor stripes, and on each side a big ring in that player's colour, level with their
 * half of the table (yours lower left, the opponent's upper right; not behind the menu).
 */
export function paintSides(c: CanvasRenderingContext2D, w: number, h: number, f: Rect, bottom: number, top: number, rings = true): void {
  // the table texture's own backdrop (table.ts), continued in table units so the seams vanish
  const z = f.w / 720;
  c.save();
  c.translate(f.x, f.y - FIELD_REGION.y * z); c.scale(z, z);
  const bg = c.createLinearGradient(0, 0, 0, 1280);
  bg.addColorStop(0, '#0b1132'); bg.addColorStop(0.5, '#070b22'); bg.addColorStop(1, '#0b1132');
  c.fillStyle = bg; c.fillRect(-f.x / z - 10, 0, w / z + 20, 1280);
  const halo = c.createRadialGradient(360, (T + B) / 2, 200, 360, (T + B) / 2, 760);
  halo.addColorStop(0, 'rgba(139,92,255,0.18)'); halo.addColorStop(1, 'rgba(139,92,255,0)');
  c.fillStyle = halo; c.fillRect(-f.x / z - 10, 0, w / z + 20, 1280);
  c.restore();
  // diagonal floor stripes in the panels
  c.save();
  c.beginPath(); c.rect(0, 0, f.x - 30, h); c.rect(f.x + f.w + 30, 0, w - f.x - f.w - 30, h); c.clip();
  c.lineWidth = 2;
  for (let i = -h; i < w + h; i += 46) {
    c.strokeStyle = rgba(VIOLET, 0.07);
    c.beginPath(); c.moveTo(i, 0); c.lineTo(i - h * 0.6, h); c.stroke();
  }
  c.restore();
  // a soft air-hole grid in each panel
  for (const [x0, x1] of [[0, f.x], [f.x + f.w, w]]) {
    for (let y = 14, row = 0; y < h; y += 28, row++) {
      for (let x = x0 + 14 + (row % 2) * 14; x < x1 - 6; x += 28) {
        const edge = Math.min(Math.abs(x - f.x), Math.abs(x - (f.x + f.w)));
        const a = Math.min(1, edge / 160) * 0.5;
        c.fillStyle = `rgba(0,0,12,${a})`; c.beginPath(); c.arc(x, y, 2, 0, Math.PI * 2); c.fill();
        c.fillStyle = `rgba(170,200,255,${a * 0.22})`; c.beginPath(); c.arc(x + 0.6, y + 0.8, 1.1, 0, Math.PI * 2); c.fill();
      }
    }
  }
  // the players' rings, level with their halves
  const ring = (x: number, y: number, col: number) => {
    c.save();
    c.shadowColor = rgba(col, 0.9); c.shadowBlur = 24;
    c.strokeStyle = rgba(col, 0.32); c.lineWidth = 6;
    c.beginPath(); c.arc(x, y, 118, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = rgba(col, 0.18); c.lineWidth = 3;
    c.beginPath(); c.arc(x, y, 78, 0, Math.PI * 2); c.stroke();
    c.restore();
    c.fillStyle = rgba(col, 0.06); c.beginPath(); c.arc(x, y, 118, 0, Math.PI * 2); c.fill();
    c.fillStyle = rgba(col, 0.4); c.beginPath(); c.arc(x, y, 9, 0, Math.PI * 2); c.fill();
  };
  const sy = (y: number) => f.y + (y - FIELD_REGION.y) * (f.h / FIELD_REGION.h);
  if (rings) {
    ring(f.x / 2, sy(B - 220), bottom);
    ring(w - f.x / 2, sy(T + 470), top);
  }
  // a pink centre line runs out from the table's own across both panels, and gold rails edge them
  const my = sy((T + B) / 2);
  c.save();
  c.shadowColor = rgba(PINK, 0.9); c.shadowBlur = 14;
  for (const [x0, x1] of [[24, f.x - 18], [f.x + f.w + 18, w - 24]]) {
    const g = c.createLinearGradient(x0, 0, x1, 0);
    const near = x0 < f.x;
    g.addColorStop(near ? 0 : 1, rgba(PINK, 0));
    g.addColorStop(near ? 1 : 0, rgba(PINK, 0.55));
    c.strokeStyle = g; c.lineWidth = 4;
    c.beginPath(); c.moveTo(x0, my); c.lineTo(x1, my); c.stroke();
  }
  c.restore();
  c.fillStyle = rgba(GOLD, 0.5);
  for (const x of [f.x - 18, f.x + f.w + 18]) for (const y of [sy(T - 18), sy(B + 18)]) { c.beginPath(); c.arc(x, y, 4, 0, Math.PI * 2); c.fill(); }
}
