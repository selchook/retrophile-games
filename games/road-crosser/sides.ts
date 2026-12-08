import type { Rect } from './frame';
import { INK, TREE_PAL, TREE_ROWS, ZEBRA, asphalt, rgba, roadEmblem, sprite } from './theme';

// Landscape only: the roadside beside the framed field, painted once in the menu theme's pixel
// look (theme.ts). A dark verge with pixel trees and grass tufts, and a zebra crossing (the menu
// frame's border) down each edge of the field, where the lanes end. The Play scene adds a slab of
// asphalt (the menu's how-to card) on the left showing the five homes (filled as the frog gets
// home) and the chick's bonus, and the road emblem on the right over the touch hint or the keys
// (`slabLayout`: where the Play scene puts the live pieces).

const RAIL = 18;

export interface Slabs { left: Rect; right: Rect }

/** The two slabs beside a field at `f` on a `w` × `h` screen (under the HUD chips' rows). */
export function slabLayout(w: number, h: number, f: Rect): Slabs {
  const m = 22;
  return {
    left: { x: m, y: 160, w: f.x - RAIL - m * 2, h: 250 },
    right: { x: f.x + f.w + RAIL + m, y: 120, w: w - (f.x + f.w + RAIL) - m * 2, h: 260 },
  };
}

/** The left slab's pieces: the heading, the five homes' centres, the chick row. */
export function homesLayout(r: Rect): { titleY: number; homes: Array<[number, number]>; chickY: number } {
  const step = Math.min(60, (r.w - 40) / 5), x0 = r.x + r.w / 2 - step * 2;
  return { titleY: r.y + 40, homes: Array.from({ length: 5 }, (_, i) => [x0 + step * i, r.y + 112] as [number, number]), chickY: r.y + r.h - 56 };
}

/** Paints the roadside round the field (`f`) into a `w` × `h` canvas; `slabs` adds the Play scene's slabs. */
export function paintRoadside(slabs: boolean): (c: CanvasRenderingContext2D, w: number, h: number, f: Rect) => void {
  return (c, w, h, f) => {
    // the dark verge with tufts of grass and pixel trees
    c.fillStyle = '#16331d'; c.fillRect(0, 0, w, h);
    let seed = 5;
    const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    c.fillStyle = 'rgba(76,175,80,0.22)';
    for (let i = 0; i < 260; i++) c.fillRect(Math.floor(rnd() * w / 6) * 6, Math.floor(rnd() * h / 6) * 6, 6, 6);
    const trees: Array<[number, number]> = [];
    for (let i = 0; i < 22; i++) trees.push([rnd() * w, rnd() * h]);
    // (clear of the field, the HUD rows and, in play, the slab and the emblem)
    const S = slabLayout(w, h, f);
    const hit = (x: number, y: number, r: Rect): boolean => x > r.x - 60 && x < r.x + r.w + 10 && y > r.y - 60 && y < r.y + r.h + 10;
    for (const [x, y] of trees) {
      if (x > f.x - 60 && x < f.x + f.w + 20) continue;
      if (y < 130 || (slabs && (hit(x, y, S.left) || hit(x, y, S.right)))) continue;
      sprite(c, TREE_ROWS, Math.round(x), Math.round(y), 6, TREE_PAL);
    }
    // the zebra crossing down each edge of the field
    for (const x of [f.x - RAIL, f.x + f.w]) {
      c.save();
      c.translate(x + RAIL, 0);
      c.rotate(Math.PI / 2);
      ZEBRA.edge!(c, h, RAIL);
      c.restore();
    }
    if (!slabs) return;
    c.save(); c.translate(S.left.x, S.left.y); asphalt(c, S.left.w, S.left.h, 7); c.restore();
    // the left slab: a lily-pad bay under each home
    for (const [x, y] of homesLayout(S.left).homes) {
      c.fillStyle = INK; c.fillRect(x - 26, y - 26, 52, 52);
      c.fillStyle = '#2a7fd4'; c.fillRect(x - 23, y - 23, 46, 46);
      c.fillStyle = rgba(0x3fae4a); c.beginPath(); c.arc(x, y + 2, 18, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#2a7fd4'; c.beginPath(); c.moveTo(x, y + 2); c.lineTo(x + 20, y - 8); c.lineTo(x + 20, y + 12); c.closePath(); c.fill();
    }
    // the right side: the road emblem
    const R = S.right, size = Math.min(R.w - 40, R.h - 20);
    c.save(); c.translate(R.x + (R.w - size) / 2, R.y + (R.h - size) / 2); roadEmblem(c, size); c.restore();
  };
}
