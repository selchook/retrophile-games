import { AMBER, BLACK, CYAN, DRIFT, glassCard, rgba, rock, stormEmblem } from './theme';
import type { Rect } from './frame';

// Landscape only: the vector cabinet beside the framed field, painted once in the menu theme's
// look (theme.ts). Black space with a few fixed stars, the drift of jagged rocks down each edge of
// the field, and a vector-glass panel on each side: the left one carries the score and wave chips
// above the storm emblem, the right one the lives and the points table (`panelLayout`: where the
// Play scene puts the live pieces), with the fire and hyperspace buttons below it on touch screens
// and a few drifting rocks there otherwise.

const RAIL = 22;

/** Panel rectangles of the two sides for a field at `f` on a `w` × `h` screen. */
export function panels(w: number, h: number, f: Rect): { left: Rect; right: Rect } {
  const m = 18;
  return {
    left: { x: m, y: 150, w: f.x - RAIL - m * 2, h: h - 150 - m },
    right: { x: f.x + f.w + RAIL + m, y: 112, w: w - (f.x + f.w + RAIL) - m * 2, h: h - 112 - m },
  };
}

/** The points table's rows (three rock sizes, two UFOs) and the two touch buttons' places. */
export function panelLayout(w: number, h: number, f: Rect): { iconX: number; textX: number; rows: number[]; fire: [number, number]; hyper: [number, number] } {
  const r = panels(w, h, f).right;
  const top = r.y + 56, cx = r.x + r.w / 2;
  return {
    iconX: r.x + 96, textX: r.x + 196,
    rows: [0, 1, 2, 3, 4].map((i) => top + i * 58),
    fire: [cx + 84, r.y + r.h - 96], hyper: [cx - 84, r.y + r.h - 96],
  };
}

export function paintSides(c: CanvasRenderingContext2D, w: number, h: number, f: Rect, mode: 'menu' | 'touch' | 'keys'): void {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0b0f1e'); g.addColorStop(1, rgba(BLACK));
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  let seed = 5;
  const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 130; i++) {
    const x = Math.floor(rnd() * w), y = Math.floor(rnd() * h);
    c.fillStyle = rnd() < 0.15 ? rgba(CYAN, 0.6) : `rgba(255,255,255,${0.2 + rnd() * 0.45})`;
    c.fillRect(x, y, 2, 2);
  }
  // the drift of rocks down both edges of the field
  for (const x of [f.x - RAIL, f.x + f.w]) {
    c.save();
    c.translate(x + RAIL, 0);
    c.rotate(Math.PI / 2);
    DRIFT.edge!(c, h, RAIL);
    c.restore();
  }
  // the menu keeps to space and the drift: nothing beside its buttons that looks clickable
  if (mode === 'menu') return;
  const p = panels(w, h, f);
  for (const r of [p.left, p.right]) { c.save(); c.translate(r.x, r.y); glassCard(c, r.w, r.h); c.restore(); }
  // the left panel: the emblem in its upper part, a few rocks drifting at its foot
  const size = Math.min(p.left.w - 80, 250);
  c.save(); c.translate(p.left.x + (p.left.w - size) / 2, p.left.y + 40); stormEmblem(c, size); c.restore();
  rock(c, p.left.x + p.left.w * 0.28, p.left.y + p.left.h - 90, 30, 7);
  rock(c, p.left.x + p.left.w * 0.62, p.left.y + p.left.h - 70, 16, 3);
  rock(c, p.left.x + p.left.w * 0.8, p.left.y + p.left.h - 120, 10, 6);
  // the right panel: dotted leaders of the points table, and the buttons' wells or more rocks
  const L = panelLayout(w, h, f);
  c.fillStyle = rgba(CYAN, 0.35);
  for (const y of L.rows) for (let x = L.iconX + 46; x < L.textX - 14; x += 10) c.fillRect(x, y - 1, 4, 3);
  if (mode === 'touch') {
    for (const [x, y] of [L.fire, L.hyper]) {
      c.lineWidth = 2; c.strokeStyle = rgba(AMBER, 0.6);
      c.beginPath(); c.arc(x, y, 84, 0, Math.PI * 2); c.stroke();
    }
  } else {
    rock(c, p.right.x + p.right.w * 0.3, p.right.y + p.right.h - 80, 22, 2);
    rock(c, p.right.x + p.right.w * 0.7, p.right.y + p.right.h - 100, 13, 9);
  }
}
