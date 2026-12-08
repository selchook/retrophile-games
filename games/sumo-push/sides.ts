import type { Rect } from './frame';
import { CX, CY } from './dohyo';

// Landscape only: the framed part of the 720 × 1280 hall (the dohyo's platform with the crowd
// round it, without the empty top and bottom of the portrait screen) and the hall painted beside it.

/** The framed region in hall units: full width, from y 250 to 1150 round the dohyo (CY 700). */
export const FIELD_REGION: Rect = { x: 0, y: 250, w: 720, h: 900 };

/** A small seeded random, so the hall is the same every time. */
function seeded(n: number): () => number {
  let s = n >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/**
 * The sumo hall beside the framed field: the hall's plum floor, a warm light pool round the
 * dohyo, rows of spectators in the hall's own colours (as round the ring in the Play scene) filling
 * both panels on rising tiers, and the purple tassels (fusa) of the hanging roof's corners.
 */
export function paintSides(c: CanvasRenderingContext2D, w: number, h: number, f: Rect): void {
  const z = f.w / FIELD_REGION.w;
  const X = (x: number) => f.x + (x - FIELD_REGION.x) * z, Y = (y: number) => f.y + (y - FIELD_REGION.y) * z;
  const cx = X(CX), cy = Y(CY);
  c.fillStyle = '#1b1420'; c.fillRect(0, 0, w, h);
  const pool = c.createRadialGradient(cx, cy, 200 * z, cx, cy, w * 0.6);
  pool.addColorStop(0, 'rgba(255,200,140,0.10)'); pool.addColorStop(1, 'rgba(255,200,140,0)');
  c.fillStyle = pool; c.fillRect(0, 0, w, h);
  // tiers: darker bands rising away from the ring
  for (let k = 0; k < 6; k++) {
    const rx = (470 + k * 120) * z, ry = rx * 1.1;
    c.strokeStyle = `rgba(10,6,14,${0.35 - k * 0.04})`; c.lineWidth = 26 * z;
    c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); c.stroke();
  }
  // the crowd, everywhere but under the platform (the field adds its own round the ring)
  const px0 = X(CX - 345), px1 = X(CX + 345), py0 = Y(CY - 345), py1 = Y(CY + 345);
  const rnd = seeded(7);
  const cols = ['#3a2a40', '#4a3450', '#2e2238'];
  for (let k = 0; k < 900; k++) {
    const a = rnd() * Math.PI * 2, r = (400 + rnd() * 900) * z;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 1.1;
    if (x > px0 - 12 && x < px1 + 12 && y > py0 - 12 && y < py1 + 12) continue;
    if (x < -10 || x > w + 10 || y < -10 || y > h + 10) continue;
    const s = (10 + rnd() * 6) * z;
    c.fillStyle = cols[k % 3]; c.beginPath(); c.arc(x, y, s, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(106,80,112,0.6)'; c.beginPath(); c.arc(x - 2 * z, y - 3 * z, 4 * z, 0, Math.PI * 2); c.fill();
  }
  // the roof's four tassels, hanging at the corners of the ring's square
  const fusa: Array<[number, string]> = [[-1, '#3b6fd0'], [1, '#e8e4d8']];
  for (const [side, col] of fusa) {
    for (const [dy, tone] of [[-1, col], [1, side < 0 ? '#2c8a4a' : '#c8302a']] as const) {
      const x = side < 0 ? f.x - 70 : f.x + f.w + 70, y = cy + dy * 190 * z;
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x - 2, 0, 4, y - 40);
      c.fillStyle = tone; c.beginPath(); c.moveTo(x, y - 44); c.lineTo(x + 18, y + 30); c.lineTo(x - 18, y + 30); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(x - 6, y - 40, 4, 66);
      c.fillStyle = '#d9b44a'; c.beginPath(); c.arc(x, y - 46, 8, 0, Math.PI * 2); c.fill();
    }
  }
}
