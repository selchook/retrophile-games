import { GOLD, INK, MARQUEE, PHOSPHOR, SPACE, VIOLET, bunker, chamfer, crtCard, invaderEmblem, rgba } from './theme';
import type { Rect } from './frame';

// Landscape only: the cabinet beside the framed field, painted once in the menu theme's look
// (theme.ts). Deep-space violet with a few fixed stars, the marquee of marching invaders down each
// edge of the field, and a CRT panel on each side: the left one carries the score and level chips
// above the invader emblem, the right one the lives and the score advance table (`panelLayout`:
// where the Play scene puts the live pieces), with the fire button below it on touch screens and
// a row of bunkers there otherwise.

const RAIL = 24;

/** Panel rectangles of the two sides for a field at `f` on a `w` × `h` screen. */
export function panels(w: number, h: number, f: Rect): { left: Rect; right: Rect } {
  const m = 18;
  return {
    left: { x: m, y: 150, w: f.x - RAIL - m * 2, h: h - 150 - m },
    right: { x: f.x + f.w + RAIL + m, y: 112, w: w - (f.x + f.w + RAIL) - m * 2, h: h - 112 - m },
  };
}

/** The score advance table's rows (UFO, then the three row colours) and the fire button's place. */
export function panelLayout(w: number, h: number, f: Rect): { iconX: number; textX: number; rows: number[]; fire: [number, number] } {
  const r = panels(w, h, f).right;
  const top = r.y + 70;
  return {
    iconX: r.x + 96, textX: r.x + 190,
    rows: [0, 1, 2, 3].map((i) => top + i * 72),
    fire: [r.x + r.w / 2, r.y + r.h - 100],
  };
}

export function paintSides(c: CanvasRenderingContext2D, w: number, h: number, f: Rect, mode: 'menu' | 'touch' | 'keys'): void {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, rgba(SPACE)); g.addColorStop(1, '#05040c');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  let seed = 11;
  const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 120; i++) {
    const x = Math.floor(rnd() * w), y = Math.floor(rnd() * h);
    c.fillStyle = `rgba(255,255,255,${0.2 + rnd() * 0.45})`;
    c.fillRect(x, y, 2, 2);
  }
  // the marquee of marching invaders down both edges of the field
  for (const x of [f.x - RAIL, f.x + f.w]) {
    c.save();
    c.translate(x + RAIL, 0);
    c.rotate(Math.PI / 2);
    MARQUEE.edge!(c, h, RAIL);
    c.restore();
  }
  // the menu keeps to the sky and the marquee: nothing beside its buttons that looks clickable
  if (mode === 'menu') return;
  const p = panels(w, h, f);
  for (const r of [p.left, p.right]) {
    c.save(); c.translate(r.x, r.y); crtCard(c, r.w, r.h); c.restore();
  }
  // the left panel: the emblem in its upper part
  const size = Math.min(p.left.w - 80, 240);
  c.save(); c.translate(p.left.x + (p.left.w - size) / 2, p.left.y + 46); invaderEmblem(c, size); c.restore();
  // its foot: the ground line and the laser base's bunker row, as on the field
  const fy = p.left.y + p.left.h - 70;
  c.fillStyle = rgba(PHOSPHOR, 0.8); c.fillRect(p.left.x + 30, fy + 44, p.left.w - 60, 3);
  const bp = 4, bw = 15 * bp;
  for (let i = 0; i < 3; i++) bunker(c, p.left.x + p.left.w * (0.25 + i * 0.25) - bw / 2, fy, bp, i === 1);
  // the right panel: dotted leaders of the score advance table, and the fire well or bunkers
  const L = panelLayout(w, h, f);
  c.fillStyle = rgba(PHOSPHOR, 0.35);
  for (const y of L.rows) for (let x = L.iconX + 44; x < L.textX - 14; x += 10) c.fillRect(x, y - 1, 4, 3);
  if (mode === 'touch') {
    const [fx, fy2] = L.fire;
    c.fillStyle = INK; c.fill(chamfer(fx - 96, fy2 - 96, 192, 192, 20));
    c.fillStyle = rgba(VIOLET, 0.6); c.fill(chamfer(fx - 90, fy2 - 90, 180, 180, 18));
    c.lineWidth = 2; c.strokeStyle = rgba(GOLD, 0.7); c.stroke(chamfer(fx - 90, fy2 - 90, 180, 180, 18));
  } else {
    const by = p.right.y + p.right.h - 100;
    c.fillStyle = rgba(PHOSPHOR, 0.8); c.fillRect(p.right.x + 30, by + 58, p.right.w - 60, 3);
    for (let i = 0; i < 3; i++) bunker(c, p.right.x + p.right.w * (0.25 + i * 0.25) - 30, by + 10, 4, i === 2);
  }
}
