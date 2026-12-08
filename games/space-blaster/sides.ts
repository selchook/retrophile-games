import { CYAN, DEEP, INK, ORANGE, HULL, cut, fighterEmblem, radarCard, rgba, scanlines } from './theme';
import type { Rect } from './frame';

// Landscape only: the cockpit beside the framed field, painted once in the menu theme's look
// (theme.ts). Deep space with a few fixed stars, a hull rail with hazard stripes down each edge of
// the field, a console plate on each side: the left one carries the score and wave chips above
// the fighter emblem, the right one the lives, the power-up status board and the points table
// (`consoleLayout`: where the Play scene puts the live pieces).

const RAIL = 20;
const BOARD_H = 160;

/** Where the Play scene puts the status rows (power-up icon and bar) and the points table. */
export function consoleLayout(w: number, h: number, f: Rect): {
  status: { iconX: number; barX: number; barW: number; rows: number[] };
  table: { x: number; textX: number; rows: number[] };
  legend: { x: number; textX: number; rows: number[] };
} {
  const { left: l, right: r } = plates(w, h, f);
  const top = r.y + 16;
  const t0 = top + BOARD_H + 24, t1 = r.y + r.h - 20, n = 4, step = (t1 - t0) / n;
  return {
    status: { iconX: r.x + 64, barX: r.x + 96, barW: r.w - 96 - 50, rows: [top + 66, top + 116] },
    table: { x: r.x + 80, textX: r.x + 210, rows: Array.from({ length: n }, (_, i) => t0 + step * (i + 0.5)) },
    legend: { x: l.x + 64, textX: l.x + 104, rows: [l.y + l.h - 128, l.y + l.h - 64] },
  };
}

/** Plate rectangles of the two side panels for a field at `f` on a `w` × `h` screen. */
export function plates(w: number, h: number, f: Rect): { left: Rect; right: Rect } {
  const m = 18;
  return {
    left: { x: m, y: 150, w: f.x - RAIL - m * 2, h: h - 150 - m },
    right: { x: f.x + f.w + RAIL + m, y: 112, w: w - (f.x + f.w + RAIL) - m * 2, h: h - 112 - m },
  };
}

function plate(c: CanvasRenderingContext2D, r: Rect): void {
  c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill(cut(r.x + 5, r.y + 8, r.w, r.h, 24));
  c.fillStyle = INK; c.fill(cut(r.x - 3, r.y - 3, r.w + 6, r.h + 6, 26));
  c.fillStyle = rgba(0x1c2560); c.fill(cut(r.x, r.y, r.w, r.h, 24));
  c.fillStyle = rgba(ORANGE); c.fillRect(r.x + 30, r.y + 2, Math.min(120, r.w * 0.3), 3);
  const inner = cut(r.x + 10, r.y + 10, r.w - 20, r.h - 20, 18);
  c.fillStyle = 'rgba(6,7,26,0.94)'; c.fill(inner);
  c.save(); c.clip(inner);
  c.fillStyle = rgba(CYAN, 0.05);
  for (let x = r.x + 40; x < r.x + r.w; x += 36) c.fillRect(x, r.y, 1, r.h);
  for (let y = r.y + 40; y < r.y + r.h; y += 36) c.fillRect(r.x, y, r.w, 1);
  scanlines(c, r.x, r.y, r.w, r.h, 4, 0.3);
  c.restore();
}

export function paintSides(c: CanvasRenderingContext2D, w: number, h: number, f: Rect, consoles = true): void {
  // deep space
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, rgba(DEEP)); g.addColorStop(1, '#04030d');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  let seed = 7;
  const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 140; i++) {
    const x = Math.floor(rnd() * w), y = Math.floor(rnd() * h), s = rnd() < 0.15 ? 3 : 2;
    c.fillStyle = rnd() < 0.2 ? rgba(CYAN, 0.6) : `rgba(255,255,255,${0.25 + rnd() * 0.5})`;
    c.fillRect(x, y, s, s);
  }
  rails(c, h, f);
  // the menu keeps to space and the rails: nothing beside its buttons that looks clickable
  if (!consoles) return;
  const p = plates(w, h, f);
  plate(c, p.left);
  plate(c, p.right);
  // the left plate: the fighter emblem in its upper part (the lower part stays quiet)
  const size = Math.min(p.left.w - 60, p.left.h - 80, 250);
  c.save();
  c.translate(p.left.x + (p.left.w - size) / 2, p.left.y + 30);
  fighterEmblem(c, size);
  c.restore();
  // the right plate: the status board's radar screen, then the points table's rows
  c.save();
  c.translate(p.right.x + 16, p.right.y + 16);
  radarCard(c, p.right.w - 32, BOARD_H);
  c.restore();
  const L = consoleLayout(w, h, f).table;
  c.fillStyle = rgba(CYAN, 0.35);
  for (const y of L.rows) for (let x = L.x + 46; x < L.textX - 14; x += 10) c.fillRect(x, y - 1, 4, 3);
}

/** The hull rails down the field's edges. */
function rails(c: CanvasRenderingContext2D, h: number, f: Rect): void {
  for (const x of [f.x - RAIL, f.x + f.w]) {
    c.save();
    c.translate(x + RAIL, 0);
    c.rotate(Math.PI / 2);
    HULL.edge!(c, h, RAIL);
    c.restore();
  }
}
