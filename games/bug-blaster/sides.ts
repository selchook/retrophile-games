import { INK, MUSH, SOIL, SPIDER, SPIDER_PAL, WAVE_CAPS, centipedeEmblem, fieldCard, mushPal, rgba, sprite } from './theme';
import type { Rect } from './frame';

// Landscape only: the night garden beside the framed field, painted once in the menu theme's look
// (theme.ts). Night soil with a scatter of little mushrooms, the soil strip with grass tufts down
// each edge of the field, and a grid panel in a violet bezel on each side: the left one carries
// the score and wave chips above the centipede emblem, the right one the lives and the points
// table (`panelLayout`: where the Play scene puts the live pieces), the spider at its foot.

const RAIL = 20;

/** Panel rectangles of the two sides for a field at `f` on a `w` × `h` screen. */
export function panels(w: number, h: number, f: Rect): { left: Rect; right: Rect } {
  const m = 18;
  return {
    left: { x: m, y: 150, w: f.x - RAIL - m * 2, h: h - 150 - m },
    right: { x: f.x + f.w + RAIL + m, y: 112, w: w - (f.x + f.w + RAIL) - m * 2, h: h - 112 - m },
  };
}

/** The points table's rows: head, body segment, spider, flea, mushroom. */
export function panelLayout(w: number, h: number, f: Rect): { iconX: number; textX: number; rows: number[] } {
  const r = panels(w, h, f).right;
  const top = r.y + 92;
  return { iconX: r.x + 80, textX: r.x + 170, rows: [0, 1, 2, 3, 4].map((i) => top + i * 66) };
}

export function paintSides(c: CanvasRenderingContext2D, w: number, h: number, f: Rect, panelsToo: boolean): void {
  // night soil
  c.fillStyle = '#120c20'; c.fillRect(0, 0, w, h);
  let seed = 3;
  const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  c.fillStyle = '#21183a';
  for (let i = 0; i < 260; i++) c.fillRect(Math.floor(rnd() * w), Math.floor(rnd() * h), 3, 3);
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(rnd() * w), y = Math.floor(rnd() * h);
    if ((x > f.x - 40 && x < f.x + f.w + 20) || y < 140) continue;
    c.globalAlpha = 0.35;
    sprite(c, MUSH, x, y, 2, mushPal(WAVE_CAPS[i % WAVE_CAPS.length]));
    c.globalAlpha = 1;
  }
  // the soil strips down both edges of the field, grass towards it
  // (the strip's inner side, its grass, maps onto the field's edge: a mirrored turn on the left)
  c.save(); c.transform(0, 1, 1, 0, f.x - RAIL, 0); SOIL.edge!(c, h, RAIL); c.restore();
  c.save(); c.translate(f.x + f.w + RAIL, 0); c.rotate(Math.PI / 2); SOIL.edge!(c, h, RAIL); c.restore();
  // the menu keeps to the soil: nothing beside its buttons that looks clickable
  if (!panelsToo) return;
  const p = panels(w, h, f);
  for (const r of [p.left, p.right]) { c.save(); c.translate(r.x, r.y); fieldCard(c, r.w, r.h); c.restore(); }
  const size = Math.min(p.left.w - 80, 260);
  c.save(); c.translate(p.left.x + (p.left.w - size) / 2, p.left.y + 60); centipedeEmblem(c, size); c.restore();
  // a row of mushrooms in the six wave colours along the left panel's lit zone
  for (let i = 0; i < 6; i++) sprite(c, MUSH, p.left.x + 34 + i * ((p.left.w - 100) / 5), p.left.y + p.left.h - 100, 3, mushPal(WAVE_CAPS[i]));
  // the right panel: dotted leaders, and the spider at the foot
  const L = panelLayout(w, h, f);
  c.fillStyle = rgba(0x5dff7a, 0.35);
  for (const y of L.rows) for (let x = L.iconX + 40; x < L.textX - 14; x += 10) c.fillRect(x, y - 1, 4, 3);
  c.fillStyle = INK;
  sprite(c, SPIDER, p.right.x + p.right.w / 2 - 30, p.right.y + p.right.h - 110, 5, SPIDER_PAL);
}
