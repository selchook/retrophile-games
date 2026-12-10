// Clover Farm: the farm's paths of packed earth. A grid of half-metre cells over the whole map, one
// byte each (1: path). The farmer lays and digs them up with a brush of 2 × 2 cells (about a metre
// square) under their feet, on land the farm owns and never over a field, a pen, a building lot, a
// decor or tree spot, the water, a building or the hen yard. A farm that never changed its paths
// keeps the first ones (the save holds null); one that did saves its cells as a bitset in base64.
// Pure data: the rules (sim.ts) change the cells, the ground (world.ts) paints them.
import {
  MAP, FIELD, PLOTS, PENS, LOTS, LOT_HALF, DECOR_SLOTS, TREE_SLOTS, SOLID_CIRCLES, SOLID_RECTS, WATERS, HILLS, HEN_YARD,
  POND, WINDMILL, HOME_BUSHES, HAY, LAND_GATES, parcelAt, type P2, type Rect,
} from './layout';

/** A cell's side, in metres. */
export const PATH_CELL = 0.5;
/** Cells along each side of the map. */
export const PATH_N = Math.round((MAP * 2) / PATH_CELL);

export const cellX = (i: number): number => -MAP + ((i % PATH_N) + 0.5) * PATH_CELL;
export const cellZ = (i: number): number => -MAP + (Math.floor(i / PATH_N) + 0.5) * PATH_CELL;

/** The cell a point is in (-1 off the map). */
export function cellAt(x: number, z: number): number {
  const gx = Math.floor((x + MAP) / PATH_CELL), gz = Math.floor((z + MAP) / PATH_CELL);
  return gx < 0 || gz < 0 || gx >= PATH_N || gz >= PATH_N ? -1 : gx + gz * PATH_N;
}

/** The brush's middle: the cells' corner nearest the point. */
export function brushCentre(x: number, z: number): P2 {
  return { x: -MAP + Math.round((x + MAP) / PATH_CELL) * PATH_CELL, z: -MAP + Math.round((z + MAP) / PATH_CELL) * PATH_CELL };
}

/** The four cells round the brush's middle. */
export function brushCells(x: number, z: number): number[] {
  const u = Math.round((x + MAP) / PATH_CELL), v = Math.round((z + MAP) / PATH_CELL);
  const out: number[] = [];
  for (const gz of [v - 1, v]) for (const gx of [u - 1, u]) if (gx >= 0 && gz >= 0 && gx < PATH_N && gz < PATH_N) out.push(gx + gz * PATH_N);
  return out;
}

const inBox = (x: number, z: number, b: Rect, m: number) => x >= b.x0 - m && x <= b.x1 + m && z >= b.z0 - m && z <= b.z1 + m;

/** The beds of the parcels' plots (the home field is one bed). */
let beds: Rect[] | null = null;
function plotBeds(): Rect[] {
  if (beds) return beds;
  const out: Rect[] = [FIELD];
  const parcels = new Set(PLOTS.filter((q) => q.parcel >= 0).map((q) => q.parcel));
  for (const i of parcels) {
    const ps = PLOTS.filter((q) => q.parcel === i);
    out.push({ x0: Math.min(...ps.map((q) => q.x)) - 1.45, x1: Math.max(...ps.map((q) => q.x)) + 1.45, z0: Math.min(...ps.map((q) => q.z)) - 1.45, z1: Math.max(...ps.map((q) => q.z)) + 1.45 });
  }
  return (beds = out);
}

/** Whether no path may go through a cell (what stands there or must stay clear). */
export function pathBlocked(i: number): boolean {
  const x = cellX(i), z = cellZ(i);
  const near = (c: P2, r: number) => Math.hypot(c.x - x, c.z - z) < r;
  for (const b of plotBeds()) if (inBox(x, z, b, 0.2)) return true;
  for (const pen of PENS) if (inBox(x, z, pen.rect, 0.35)) return true;
  for (const l of LOTS) if (inBox(x, z, { x0: l.x - LOT_HALF, x1: l.x + LOT_HALF, z0: l.z - LOT_HALF, z1: l.z + LOT_HALF + 1.6 }, 0.2)) return true;
  for (const d of DECOR_SLOTS) if (near(d, 1.25)) return true;
  for (const t of TREE_SLOTS) if (near(t, 1.0)) return true;
  // the solids: the buildings, the rocks, the pond, the trees round the parcels' edges
  for (const c of SOLID_CIRCLES) if (near(c, c.r + 0.3)) return true;
  for (const b of SOLID_RECTS) if (inBox(x, z, b, 0.3)) return true;
  if (near(POND, POND.r + 1.15)) return true;
  for (const w of WATERS) if (w.kind === 'circle' ? near(w.c, w.c.r + 0.6) : inBox(x, z, w.r, 0.4)) return true;
  for (const h of HILLS) if (near(h, h.r + 0.2)) return true;
  if (inBox(x, z, HEN_YARD, 0.3)) return true;
  if (near(WINDMILL, 2.4) || near(HAY, HAY.r)) return true;
  for (const b of HOME_BUSHES) if (near(b, 0.8)) return true;
  return false;
}

/** Whether a cell is on land the farm owns (`owned`: one flag per parcel). */
export function pathLand(i: number, owned: boolean[]): boolean {
  const k = parcelAt(cellX(i), cellZ(i));
  return k === -1 || (k >= 0 && !!owned[k]);
}

/** The first farm's paths: from the barn down to the stall, out to the field, the pasture and the hen house, and to every edge of the home farm. */
export function defaultPaths(): Uint8Array {
  const cells = new Uint8Array(PATH_N * PATH_N);
  const lines: P2[][] = [
    [{ x: 0, z: -7.6 }, { x: 0, z: 2 }, { x: -1.2, z: 9.2 }],
    [{ x: 0, z: 1.5 }, { x: 4, z: 2.1 }, { x: 6.6, z: 2.1 }],
    [{ x: 0, z: -1 }, { x: -4.6, z: -1.4 }, { x: -8.2, z: -0.8 }],
    [{ x: 3, z: -6 }, { x: 7, z: -8.4 }, { x: 10.6, z: -11.2 }],
  ];
  for (const gt of LAND_GATES) {
    if (gt.from !== -1) continue;
    const inX = gt.along === 'z' ? gt.x - Math.sign(gt.x) * 6 : gt.x, inZ = gt.along === 'x' ? gt.z - Math.sign(gt.z) * 6 : gt.z;
    lines.push([{ x: inX * 0.4, z: inZ * 0.4 }, { x: inX, z: inZ }, { x: gt.x - Math.sign(gt.x) * (gt.along === 'z' ? 0.5 : 0), z: gt.z - Math.sign(gt.z) * (gt.along === 'x' ? 0.5 : 0) }]);
  }
  for (const pts of lines) for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1], b = pts[k], n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.2);
    for (let s = 0; s <= n; s++) for (const i of brushCells(a.x + ((b.x - a.x) * s) / n, a.z + ((b.z - a.z) * s) / n)) cells[i] = 1;
  }
  return cells;
}

const BYTES = (PATH_N * PATH_N) / 8;

/** The cells as a bitset in base64 (the save). */
export function encodePaths(cells: Uint8Array): string {
  const bytes = new Uint8Array(BYTES);
  for (let i = 0; i < cells.length; i++) if (cells[i]) bytes[i >> 3] |= 1 << (i & 7);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

/** The cells back from the save; null when the value is not a bitset of the map's size. */
export function decodePaths(v: unknown): Uint8Array | null {
  if (typeof v !== 'string' || v.length !== Math.ceil(BYTES / 3) * 4) return null;
  let bin: string;
  try { bin = atob(v); } catch { return null; }
  if (bin.length !== BYTES) return null;
  const cells = new Uint8Array(PATH_N * PATH_N);
  for (let i = 0; i < cells.length; i++) cells[i] = (bin.charCodeAt(i >> 3) >> (i & 7)) & 1;
  return cells;
}
