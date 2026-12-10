// Clover Farm 2.0: the hand-made map, in metres (x east, z south, y up; the camera looks north).
// A 4 × 4 grid of 20 m cells: the home farm fills the middle 2 × 2, and twelve square parcels ring
// it, each with its own scenery (a meadow, a stream under a bridge, a lake, an orchard …) and its
// own slots: field plots, fruit-tree spots, building lots, animal pens and decor spots. Pure data,
// shared by the rules (sim.ts), the 3D world (world.ts), the view (view.ts) and the autopilot.

export interface P2 { x: number; z: number }
export interface Circle { x: number; z: number; r: number }
export interface Rect { x0: number; x1: number; z0: number; z1: number }

export const CELL = 20;
/** The map: x and z from -MAP to MAP. */
export const MAP = 40;
export const SPAWN: P2 = { x: 0, z: 3 };

export type ParcelTheme = 'meadow' | 'stream' | 'flowers' | 'orchard' | 'lake' | 'forest' | 'hill' | 'birches' | 'rocks' | 'pines' | 'autumn' | 'riverside';

export interface Parcel {
  i: number;
  /** Grid cell (each from -2 to 1). */
  cx: number;
  cz: number;
  theme: ParcelTheme;
  rect: Rect;
  c: P2;
}

/** The twelve parcels, in the order they are listed in the shop (the first is the natural first buy). */
const RING: [number, number, ParcelTheme][] = [
  [1, -1, 'meadow'], [1, 0, 'stream'], [0, 1, 'flowers'], [-1, 1, 'orchard'], [-2, 0, 'lake'], [-2, -1, 'forest'],
  [-1, -2, 'hill'], [0, -2, 'birches'], [1, -2, 'rocks'], [-2, -2, 'pines'], [-2, 1, 'autumn'], [1, 1, 'riverside'],
];

export const PARCELS: Parcel[] = RING.map(([cx, cz, theme], i) => ({
  i, cx, cz, theme,
  rect: { x0: cx * CELL, x1: cx * CELL + CELL, z0: cz * CELL, z1: cz * CELL + CELL },
  c: { x: cx * CELL + CELL / 2, z: cz * CELL + CELL / 2 },
}));

/** The home farm's cells. */
export const HOME: Rect = { x0: -CELL, x1: CELL, z0: -CELL, z1: CELL };

/** The parcel a point stands in (-1: home, -2: off the map). */
export function parcelAt(x: number, z: number): number {
  if (x >= HOME.x0 && x < HOME.x1 && z >= HOME.z0 && z < HOME.z1) return -1;
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
  const p = PARCELS.find((q) => q.cx === cx && q.cz === cz);
  return p ? p.i : -2;
}

/** Parcels sharing an edge with this one (home counts as -1). */
export function neighbours(i: number): number[] {
  const p = PARCELS[i];
  const out: number[] = [];
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = (p.cx + dx) * CELL + CELL / 2, z = (p.cz + dz) * CELL + CELL / 2;
    const k = parcelAt(x, z);
    if (k !== -2) out.push(k);
  }
  return out;
}

// ------------------------------------------------------------------ slots

export interface PlotSlot { x: number; z: number; parcel: number }
export interface TreeSlot { x: number; z: number; parcel: number }
export interface Lot { x: number; z: number; parcel: number }
export interface DecorSlot { x: number; z: number; parcel: number }
export interface Pen {
  parcel: number;
  /** The fence. */
  rect: Rect;
  /** Where the animals stay. */
  inner: Rect;
  /** The gap in the fence: on which side and where along it. */
  gate: { side: 'w' | 'e' | 'n' | 's'; a: number; b: number };
  /** The feeder: the trough's centre (inside) and where the farmer works it (outside). */
  trough: P2;
  feeder: Circle;
  cap: number;
}

export const PLOT_SIZE = 2;
/** A building lot is a 7 m square; the farmer works the building from its south side. */
export const LOT_HALF = 3.4;
export const lotFront = (l: Lot): Circle => ({ x: l.x, z: l.z + LOT_HALF + 0.9, r: 2.3 });

export const PLOTS: PlotSlot[] = [];
export const TREE_SLOTS: TreeSlot[] = [];
export const LOTS: Lot[] = [];
export const DECOR_SLOTS: DecorSlot[] = [];
export const PENS: Pen[] = [];
/** Scenery the farmer bumps into (trees, rocks, water). */
export const SOLID_CIRCLES: Circle[] = [];
export const SOLID_RECTS: Rect[] = [];
/** Water in the parcels (drawn by the world): ponds, the lake, the stream and the river. */
export const WATERS: ({ kind: 'circle'; c: Circle; parcel: number } | { kind: 'rect'; r: Rect; parcel: number })[] = [];
/** The stream's bridge (a walkable gap in its water). */
export const BRIDGES: { x: number; z: number; w: number; along: 'x' | 'z' }[] = [];
/** The hill's mound. */
export const HILLS: (Circle & { h: number; parcel: number })[] = [];

// ------------------------------------------------------------------ the home farm

/** The home field: twelve plots, the first six open from the start. */
export const FIELD: Rect = { x0: -16.6, x1: -8.8, z0: -6, z1: 4.3 };
for (const x of [-10.2, -12.7, -15.2]) for (const z of [-4.6, -2.1, 0.4, 2.9]) PLOTS.push({ x, z, parcel: -1 });
export const HOME_PLOTS = 12;

export const MARKET: Circle = { x: -1.2, z: 10.4, r: 2.8 };
export const DONKEY: P2 = { x: 2.8, z: 11.3 };
export const POND: Circle = { x: -13.6, z: 10.6, r: 3.4 };
export const WELL: P2 = { x: -4.6, z: -3.6 };
/** The barn (storage), the silo, the coop and its hens' yard. */
export const BARN: P2 = { x: 0, z: -12 };
export const SILO: P2 = { x: 6.6, z: -11.6 };
/** The parked tractor, west of the field; the water tower behind it. */
export const TRACTOR: P2 = { x: -18.3, z: 6.1 };
export const WATER_TOWER: P2 = { x: -18.2, z: -5.4 };
export const COOP: P2 = { x: 14.6, z: -16.2 };
export const COOP_DOOR: Circle = { x: 14.6, z: -13.4, r: 2.2 };
export const HEN_YARD: Rect = { x0: 9.8, x1: 18.6, z0: -18.6, z1: -9.2 };
export const COOP_TROUGH: P2 = { x: 11.4, z: -13.6 };
/** The old windmill behind the field, the bushes round the yard and the hay at the silo's foot. */
export const WINDMILL = { x: -11.6, z: -18.6, rot: 0.2 };
export const HOME_BUSHES: P2[] = [{ x: -4.6, z: -8.8 }, { x: 4.4, z: -8.4 }, { x: -6.6, z: 6.8 }, { x: 3.6, z: 7.0 }, { x: -19, z: 3.2 }, { x: -17.6, z: 15.6 }, { x: 9.8, z: 18.6 }];
export const HAY: Circle = { x: 4.1, z: -9.5, r: 1.6 };

/** The home pasture (fenced, the gate a gap in the west fence). */
PENS.push({
  parcel: -1,
  rect: { x0: 7.4, x1: 19.4, z0: -5.2, z1: 9 },
  inner: { x0: 9.4, x1: 18.4, z0: -4.2, z1: 8 },
  gate: { side: 'w', a: 0.6, b: 3.6 },
  trough: { x: 8.3, z: -2.8 },
  feeder: { x: 6.9, z: -2.8, r: 1.6 },
  cap: 6,
});

LOTS.push({ x: -15.4, z: -13.6, parcel: -1 }, { x: -7.8, z: -13.6, parcel: -1 }, { x: 13.6, z: 14.4, parcel: -1 });
for (const [x, z] of [[-4.2, 4.2], [4.2, 4.2], [-4.6, -6.6], [4.4, -6.4], [4.6, 12.6], [-6.8, 15.4]]) DECOR_SLOTS.push({ x, z, parcel: -1 });

SOLID_CIRCLES.push(
  { x: SILO.x, z: SILO.z, r: 2.0 },
  { x: COOP.x, z: COOP.z, r: 1.6 },
  { x: WELL.x, z: WELL.z, r: 0.85 },
  { x: POND.x, z: POND.z, r: POND.r + 0.3 }, // the water and its rim of stones
  { x: TRACTOR.x, z: TRACTOR.z, r: 1.4 },
  { x: WATER_TOWER.x, z: WATER_TOWER.z, r: 1.1 },
);
SOLID_RECTS.push(
  { x0: -4, x1: 4, z0: -16.2, z1: -7.8 },   // the barn
  { x0: -3.1, x1: 0.7, z0: 11.0, z1: 12.6 }, // the stall's counter
);

// ------------------------------------------------------------------ the parcels

/** Adds a parcel's slots, from local coordinates (the cell's centre is 0, 0). */
function build(p: Parcel): void {
  const L = (x: number, z: number): P2 => ({ x: p.c.x + x, z: p.c.z + z });
  const plots = (x: number, z: number, cols: number, rows: number) => {
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) { const q = L(x + c * 2.5, z + r * 2.5); PLOTS.push({ ...q, parcel: p.i }); }
  };
  const trees = (x: number, z: number, cols: number, rows: number, pitch = 4.4) => {
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) { const q = L(x + c * pitch, z + r * pitch); TREE_SLOTS.push({ ...q, parcel: p.i }); }
  };
  const lot = (x: number, z: number) => LOTS.push({ ...L(x, z), parcel: p.i });
  const decor = (...pts: [number, number][]) => { for (const [x, z] of pts) DECOR_SLOTS.push({ ...L(x, z), parcel: p.i }); };
  const pen = (x0: number, z0: number, w: number, h: number, cap: number) => {
    const a = L(x0, z0);
    const rect = { x0: a.x, x1: a.x + w, z0: a.z, z1: a.z + h };
    const midZ = (rect.z0 + rect.z1) / 2;
    PENS.push({
      parcel: p.i, rect, inner: { x0: rect.x0 + 2.0, x1: rect.x1 - 1.0, z0: rect.z0 + 1.0, z1: rect.z1 - 1.0 },
      gate: { side: 's', a: rect.x0 + w / 2 - 1.5, b: rect.x0 + w / 2 + 1.5 },
      trough: { x: rect.x0 + 0.9, z: midZ }, feeder: { x: rect.x0 - 0.5, z: midZ, r: 1.6 }, cap,
    });
  };
  const rock = (x: number, z: number, r: number) => SOLID_CIRCLES.push({ ...L(x, z), r });
  switch (p.theme) {
    case 'meadow':
      pen(-7.5, -7.5, 9, 10, 4); lot(6, -4.4); decor([5, 6], [-4, 6.4]);
      break;
    case 'stream': {
      plots(-8, -5, 2, 2); lot(5.4, -4.6); decor([-6.5, 5.5], [5.5, 6]);
      // the stream runs north–south a little east of the middle; the bridge crosses it mid-way
      const sx = p.c.x + 0.6, w = 2.6;
      WATERS.push({ kind: 'rect', r: { x0: sx - w / 2, x1: sx + w / 2, z0: p.rect.z0, z1: p.c.z - 1.8 }, parcel: p.i });
      WATERS.push({ kind: 'rect', r: { x0: sx - w / 2, x1: sx + w / 2, z0: p.c.z + 1.8, z1: p.rect.z1 }, parcel: p.i });
      SOLID_RECTS.push({ x0: sx - w / 2 - 0.1, x1: sx + w / 2 + 0.1, z0: p.rect.z0 - 2, z1: p.c.z - 1.8 }, { x0: sx - w / 2 - 0.1, x1: sx + w / 2 + 0.1, z0: p.c.z + 1.8, z1: p.rect.z1 + 2 });
      BRIDGES.push({ x: sx, z: p.c.z, w: 3.6, along: 'x' });
      break;
    }
    case 'flowers':
      plots(-7.5, -6, 3, 2); lot(5.6, -4.6); decor([-5.5, 4.5], [2.5, 5.5]);
      break;
    case 'orchard':
      trees(-6.6, -5.2, 4, 2); decor([-5.5, 5.8], [5.5, 5.8]);
      break;
    case 'lake':
      plots(-3.5, -7, 2, 2); lot(5.4, -4.4); decor([4.6, 6.4], [-2.2, -1]);
      WATERS.push({ kind: 'circle', c: { ...L(-4.6, 4.4), r: 4.6 }, parcel: p.i });
      SOLID_CIRCLES.push({ ...L(-4.6, 4.4), r: 4.1 });
      break;
    case 'forest':
      pen(-1.5, -7.5, 10, 10, 4); lot(-5.4, 4.4); decor([3, 6], [-6.5, -6]);
      break;
    case 'hill':
      plots(-7.5, -1, 2, 2); lot(5.2, 3.2); decor([-6.4, 6.6], [-1.6, 6.8]);
      HILLS.push({ ...L(3.6, -5), r: 5, h: 2.6, parcel: p.i });
      SOLID_CIRCLES.push({ ...L(3.6, -5), r: 4.4 });
      break;
    case 'birches':
      plots(-7.5, -1, 3, 2); lot(5.6, -4.8); decor([-6.5, -5.5], [5.6, 5.6]);
      break;
    case 'rocks':
      pen(-7.5, -2.5, 10, 10, 4); lot(6, -6); decor([-5.5, -6.5], [5.4, 4.6]);
      rock(6.8, 7.6, 1.1); rock(-1.2, -7.4, 0.9);
      break;
    case 'pines':
      trees(-6.6, 0.6, 4, 2); lot(-3.8, -5.6); decor([5.4, -6.4], [2.0, -5.0]);
      break;
    case 'autumn':
      plots(-2.5, -6.4, 3, 2); lot(-5.6, 4.0); decor([5.6, 5.6], [-7, -6.2]);
      break;
    case 'riverside': {
      pen(-7.5, -7.5, 9, 9, 4); lot(6, -4.4); decor([4.8, 3.8], [-5.2, 3.6]);
      // the river runs along the parcel's south edge
      const r = { x0: p.rect.x0 - 2, x1: p.rect.x1 + 2, z0: p.rect.z1 - 5, z1: p.rect.z1 + 2 };
      WATERS.push({ kind: 'rect', r, parcel: p.i });
      SOLID_RECTS.push({ x0: r.x0, x1: r.x1, z0: r.z0 + 0.4, z1: r.z1 });
      break;
    }
  }
}
for (const p of PARCELS) build(p);

/**
 * Where the farmer can buy the land next door: the middle of every edge a parcel shares with the
 * home farm or another parcel (a "for sale" sign stands there while the parcel can be bought).
 */
export interface LandGate { parcel: number; from: number; x: number; z: number; along: 'x' | 'z' }
export const LAND_GATES: LandGate[] = [];
/** Moves a few gates along their edge, clear of the yards beside them. */
const GATE_SHIFT: Record<string, number> = { 'birches:-1': -5, 'stream:-1': 2.5 };
for (const p of PARCELS) {
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const k = parcelAt(p.c.x + dx * CELL, p.c.z + dz * CELL);
    if (k === -2) continue;
    const along: 'x' | 'z' = dx !== 0 ? 'z' : 'x';
    const shift = GATE_SHIFT[`${p.theme}:${k}`] ?? 0;
    const x = dx !== 0 ? p.c.x + (dx * CELL) / 2 : p.c.x + shift;
    const z = dz !== 0 ? p.c.z + (dz * CELL) / 2 : p.c.z + shift;
    LAND_GATES.push({ parcel: p.i, from: k, x, z, along });
  }
}

/** Every pen's fence as thin boxes, the gate left open. */
const F = 0.25;
export const FENCE_RECTS: Rect[] = [];
for (const pen of PENS) {
  const r = pen.rect, g = pen.gate;
  const side = (s: 'w' | 'e' | 'n' | 's'): Rect[] => {
    const box = (x0: number, x1: number, z0: number, z1: number): Rect => ({ x0, x1, z0, z1 });
    const horiz = s === 'n' || s === 's';
    const at = s === 'w' ? r.x0 : s === 'e' ? r.x1 : s === 'n' ? r.z0 : r.z1;
    const lo = horiz ? r.x0 : r.z0, hi = horiz ? r.x1 : r.z1;
    const segs: [number, number][] = g.side === s ? [[lo, g.a], [g.b, hi]] : [[lo, hi]];
    return segs.filter(([a, b]) => b - a > 0.05).map(([a, b]) => (horiz ? box(a, b, at - F, at + F) : box(at - F, at + F, a, b)));
  };
  FENCE_RECTS.push(...side('w'), ...side('e'), ...side('n'), ...side('s'));
}

// ------------------------------------------------------------------ walking

/** Whether a point is on land the farm owns (`owned`: one flag per parcel). */
export function onOwned(x: number, z: number, owned: boolean[]): boolean {
  const k = parcelAt(x, z);
  return k === -1 || (k >= 0 && !!owned[k]);
}

/**
 * Pushes a circle of radius r at (x, z) out of every solid, the fences, the extra solids (the
 * farm's buildings and decor) and off land the farm does not own; `from` is where it was before
 * the move (it slides along the edge of the owned land).
 */
export function collide(p: P2, r: number, owned: boolean[], extra: { circles: Circle[]; rects: Rect[] }, fences = true, from?: P2): void {
  for (const list of [SOLID_CIRCLES, extra.circles]) for (const c of list) {
    const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = c.r + r;
    if (d < min && d > 1e-6) { p.x = c.x + (dx / d) * min; p.z = c.z + (dz / d) * min; }
  }
  const lists = fences ? [SOLID_RECTS, FENCE_RECTS, extra.rects] : [SOLID_RECTS, extra.rects];
  for (const list of lists) for (const b of list) {
    const cx = Math.max(b.x0, Math.min(p.x, b.x1)), cz = Math.max(b.z0, Math.min(p.z, b.z1));
    const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
    if (d >= r) continue;
    if (d > 1e-6) { p.x = cx + (dx / d) * r; p.z = cz + (dz / d) * r; continue; }
    const out = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z];
    const k = out.indexOf(Math.min(...out));
    if (k === 0) p.x = b.x0 - r; else if (k === 1) p.x = b.x1 + r; else if (k === 2) p.z = b.z0 - r; else p.z = b.z1 + r;
  }
  // the owned land's edge: keep a margin of r inside it
  const ok = (x: number, z: number) => onOwned(x - r, z - r, owned) && onOwned(x + r, z - r, owned) && onOwned(x - r, z + r, owned) && onOwned(x + r, z + r, owned)
    && Math.abs(x) < MAP - r && Math.abs(z) < MAP - r;
  if (!ok(p.x, p.z)) {
    const f = from ?? { x: 0, z: 0 };
    if (ok(p.x, f.z)) p.z = f.z;
    else if (ok(f.x, p.z)) p.x = f.x;
    else { p.x = f.x; p.z = f.z; }
  }
}

export const inRect = (p: P2, b: Rect, m = 0): boolean => p.x >= b.x0 - m && p.x <= b.x1 + m && p.z >= b.z0 - m && p.z <= b.z1 + m;
export const dist = (a: P2, b: P2): number => Math.hypot(a.x - b.x, a.z - b.z);
