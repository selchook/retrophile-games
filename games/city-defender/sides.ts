import { shadeColor } from '@core';
import { AMBER, INK, RAIL, cityEmblem, chamfer, hazard, lamp, radarCard, rgba, scanlines, screw, skyline } from './theme';
import { GROUND_Y } from './field';
import type { Rect } from './frame';

// Landscape only: the bunker's command console beside the framed field, painted once in the menu
// theme's look (theme.ts). Olive gunmetal wall plates with screws and scanlines, the theme's rail
// with its amber range scale down both edges of the field, the ground and dim far-off skylines
// carried on from the field's own ground line, and an amber radar tube on each side: the left one
// carries the city emblem and the row of six city lamps (the Play scene's live CITIES read-out) in
// its top half, the right one the points table (`panelLayout`: where the Play scene puts the live pieces).

const RAIL_W = 20;
const GUN_WALL = 0x23281c;

/** Panel rectangles of the two sides for a field at `f` on a `w` × `h` screen. */
export function panels(w: number, h: number, f: Rect): { left: Rect; right: Rect } {
  const m = 20, bottom = Math.round(h * 0.79);
  return {
    left: { x: m, y: 150, w: f.x - RAIL_W - m * 2, h: bottom - 150 },
    right: { x: f.x + f.w + RAIL_W + m, y: 112, w: w - (f.x + f.w + RAIL_W) - m * 2, h: bottom - 112 },
  };
}

/** Where the live pieces go: the emblem and city row on the left, the points table on the right. */
export function panelLayout(w: number, h: number, f: Rect): {
  emblem: { x: number; y: number; size: number };
  cities: { caption: number; y: number; xs: number[] };
  table: { iconX: number; textX: number; rows: number[]; bonus: { caption: number; value: number; x: number } };
} {
  const p = panels(w, h, f);
  const L = p.left, R = p.right;
  // the emblem and the city row keep to the tube's top half: its foot stays a quiet radar scope
  const size = Math.min(L.w - 120, 140);
  const cityY = L.y + 228;
  const step = Math.min(56, (L.w - 60) / 6);
  const top = R.y + 70;
  return {
    emblem: { x: L.x + (L.w - size) / 2, y: L.y + 18, size },
    cities: { caption: cityY - 50, y: cityY, xs: [0, 1, 2, 3, 4, 5].map((i) => L.x + L.w / 2 + (i - 2.5) * step) },
    table: {
      iconX: R.x + 90, textX: R.x + 170, rows: [0, 1, 2].map((i) => top + i * 74),
      bonus: { caption: top + 3 * 74 + 10, value: top + 3 * 74 + 50, x: R.x + R.w / 2 },
    },
  };
}

export function paintSides(c: CanvasRenderingContext2D, w: number, h: number, f: Rect, consoles: boolean): void {
  const zoom = f.h / 1280;
  const ground = Math.round(GROUND_Y * zoom);
  // the bunker wall: olive gunmetal plates, screwed down, a faint scan over everything
  const g = c.createLinearGradient(0, 0, 0, ground);
  g.addColorStop(0, '#0e100a'); g.addColorStop(1, rgba(GUN_WALL));
  c.fillStyle = g; c.fillRect(0, 0, w, ground);
  const plate = 120;
  for (let y = 0; y < ground; y += plate) for (let x = 0; x < w; x += plate) {
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x, y, plate, 2); c.fillRect(x, y, 2, plate);
    c.fillStyle = 'rgba(255,255,255,0.04)'; c.fillRect(x + 2, y + 2, plate - 4, 1);
    screw(c, x + 10, y + 10, 2);
  }
  // far-off skylines standing on the field's ground line, then the ground itself
  for (const [x0, x1] of [[0, f.x], [f.x + f.w, w]]) {
    c.save(); c.beginPath(); c.rect(x0, 0, x1 - x0, h); c.clip();
    for (let x = x0 - 20; x < x1; x += 92) skyline(c, x, ground, 1.1, '#141a10', rgba(AMBER, 0.35));
    c.restore();
  }
  c.fillStyle = '#2b1d0e'; c.fillRect(0, ground, w, h - ground);
  c.fillStyle = '#8a6238'; c.fillRect(0, ground, w, Math.max(3, Math.round(6 * zoom)));
  scanlines(c, 0, 0, w, h, 4, 0.18);
  // the console rail down both edges of the field, its range scale towards the field
  c.save(); c.transform(0, 1, 1, 0, f.x - RAIL_W, 0); RAIL.edge!(c, h, RAIL_W); c.restore();
  c.save(); c.translate(f.x + f.w + RAIL_W, 0); c.rotate(Math.PI / 2); RAIL.edge!(c, h, RAIL_W); c.restore();
  // the menu keeps to the wall: nothing beside its buttons that looks clickable
  if (!consoles) return;
  const p = panels(w, h, f);
  for (const r of [p.left, p.right]) {
    c.save(); c.translate(r.x, r.y); radarCard(c, r.w, r.h); c.restore();
    // a hazard-striped foot plate with two lamps under each tube
    const fy = r.y + r.h + 10;
    c.fillStyle = INK; c.fill(chamfer(r.x + 40, fy - 2, r.w - 80, 18, 5));
    c.save(); c.clip(chamfer(r.x + 42, fy, r.w - 84, 14, 4)); hazard(c, r.x + 42, fy, r.w - 84, 14, 8); c.restore();
    lamp(c, r.x + 18, fy + 2, 10, true); lamp(c, r.x + r.w - 28, fy + 2, 10, false);
  }
  const L = panelLayout(w, h, f);
  c.save(); c.translate(L.emblem.x, L.emblem.y); cityEmblem(c, L.emblem.size); c.restore();
  // the city lamps' sockets and the table's dotted leaders
  for (const x of L.cities.xs) {
    c.fillStyle = INK; c.fill(chamfer(x - 25, L.cities.y - 26, 50, 50, 6));
    c.fillStyle = rgba(shadeColor(GUN_WALL, -0.3)); c.fill(chamfer(x - 23, L.cities.y - 24, 46, 46, 5));
  }
  c.fillStyle = rgba(AMBER, 0.4);
  for (const y of L.table.rows) for (let x = L.table.iconX + 40; x < L.table.textX - 14; x += 10) c.fillRect(x, y - 1, 4, 3);
}
