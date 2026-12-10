// Clover Farm: the hand-made map, in metres (x east, z south, y up; the camera looks north). Where
// every station, plot, building and tree stands, and what the farmer bumps into. Pure data, shared
// by the rules (sim.ts), the 3D world (world.ts) and the autopilot (bot.ts).

export interface P2 { x: number; z: number }
export interface Circle { x: number; z: number; r: number }
export interface Rect { x0: number; x1: number; z0: number; z1: number }

/** Where the farmer may walk. */
export const BOUNDS: Rect = { x0: -20.5, x1: 20.5, z0: -16.5, z1: 15.5 };

export const SPAWN: P2 = { x: 0, z: 3 };

/** The field's twelve plots (2 × 2 m), in the order they are unlocked (the first six from day one). */
export const PLOT_SIZE = 2;
export const PLOTS: P2[] = (() => {
  const cols = [-10.2, -12.7, -15.2], rows = [-4.6, -2.1, 0.4, 2.9];
  const out: P2[] = [];
  for (const x of cols) for (const z of rows) out.push({ x, z });
  // first column, then the first two of the second, so the first six sit next to the yard
  return [out[0], out[1], out[2], out[3], out[4], out[5], out[6], out[7], out[8], out[9], out[10], out[11]];
})();
/** The field's dirt patch (drawn under the plots). */
export const FIELD: Rect = { x0: -16.6, x1: -8.8, z0: -6, z1: 4.3 };

/** Stations: the point the farmer works at and how near counts. */
export const WELL: Circle = { x: -4.6, z: -2.6, r: 2.1 };
export const SILO: Circle = { x: 7.2, z: -8.6, r: 2.2 };
export const FEED_TROUGH: Circle = { x: 8.7, z: -2.8, r: 1.7 };
export const WATER_TROUGH: Circle = { x: 8.7, z: 6.6, r: 1.7 };
export const MARKET: Circle = { x: -1.2, z: 10.4, r: 2.8 };

/** The pasture (fenced; the gate is a gap in the west fence). Animals stay inside INNER. */
export const PASTURE: Rect = { x0: 7.4, x1: 19.4, z0: -5.2, z1: 9 };
export const GATE = { z0: 0.6, z1: 3.6 };
export const INNER: Rect = { x0: 9.4, x1: 18.4, z0: -4.2, z1: 8 };

/** Buildings and props (positions of their footprints' centres; rotation about y in radians). */
export const BUILDINGS = {
  barn: { x: 0, z: -12, rot: 0 },
  silo: { x: 7.2, z: -11.2, rot: 0 },
  windmill: { x: -15.2, z: -12.2, rot: 0.25 },
  waterTower: { x: 15.6, z: -12.4, rot: 0 },
  coop: { x: 11.2, z: -12.6, rot: -0.2 },
  shed: { x: -8.6, z: -12.4, rot: 0 },
  well: { x: -4.6, z: -3.6, rot: 0 },
};
export const POND: Circle = { x: -13.6, z: 10.6, r: 3.4 };
/** The market stall's donkey, beside the stall. */
export const DONKEY: P2 = { x: 2.8, z: 11.3 };

/** What the farmer bumps into: circles and boxes. */
export const SOLID_CIRCLES: Circle[] = [
  { x: 7.2, z: -11.2, r: 2.0 },  // silo
  { x: -15.2, z: -12.2, r: 2.2 }, // windmill
  { x: 15.6, z: -12.4, r: 1.6 }, // water tower
  { x: 11.2, z: -12.6, r: 1.5 }, // coop
  { x: -4.6, z: -3.6, r: 0.85 }, // well
  { x: POND.x, z: POND.z, r: POND.r - 0.5 },
];
export const SOLID_RECTS: Rect[] = [
  { x0: -4, x1: 4, z0: -16.2, z1: -7.8 },   // barn
  { x0: -11.6, x1: -5.6, z0: -15.6, z1: -9.3 }, // shed
  { x0: -3.1, x1: 0.7, z0: 11.0, z1: 12.6 }, // the stall's counter
];

/** The pasture fence as thin boxes, with the gate left open. */
const F = 0.25;
export const FENCE_RECTS: Rect[] = [
  { x0: PASTURE.x0, x1: PASTURE.x1, z0: PASTURE.z0 - F, z1: PASTURE.z0 + F },
  { x0: PASTURE.x0, x1: PASTURE.x1, z0: PASTURE.z1 - F, z1: PASTURE.z1 + F },
  { x0: PASTURE.x1 - F, x1: PASTURE.x1 + F, z0: PASTURE.z0, z1: PASTURE.z1 },
  { x0: PASTURE.x0 - F, x1: PASTURE.x0 + F, z0: PASTURE.z0, z1: GATE.z0 },
  { x0: PASTURE.x0 - F, x1: PASTURE.x0 + F, z0: GATE.z1, z1: PASTURE.z1 },
];

/** Where visitors come from: foxes out of the west woods (towards the field), deer from the east. */
export const FOX_DENS: P2[] = [{ x: -23, z: -8 }, { x: -23, z: 6 }, { x: -18, z: 19 }];
export const DEER_TRAILS: P2[] = [{ x: 24, z: -1 }, { x: 24, z: 12 }, { x: 18, z: -20 }];

/** Pushes a circle of radius r at (x, z) out of every solid, the fences and the map's edge. */
export function collide(p: P2, r: number, fences = true): void {
  for (const c of SOLID_CIRCLES) {
    const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = c.r + r;
    if (d < min && d > 1e-6) { p.x = c.x + (dx / d) * min; p.z = c.z + (dz / d) * min; }
  }
  const rects = fences ? [...SOLID_RECTS, ...FENCE_RECTS] : SOLID_RECTS;
  for (const b of rects) {
    const cx = Math.max(b.x0, Math.min(p.x, b.x1)), cz = Math.max(b.z0, Math.min(p.z, b.z1));
    const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
    if (d >= r) continue;
    if (d > 1e-6) { p.x = cx + (dx / d) * r; p.z = cz + (dz / d) * r; continue; }
    // inside the box: out by the nearest side
    const out = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z];
    const k = out.indexOf(Math.min(...out));
    if (k === 0) p.x = b.x0 - r; else if (k === 1) p.x = b.x1 + r; else if (k === 2) p.z = b.z0 - r; else p.z = b.z1 + r;
  }
  p.x = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, p.x));
  p.z = Math.max(BOUNDS.z0, Math.min(BOUNDS.z1, p.z));
}

export const inRect = (p: P2, b: Rect, m = 0): boolean => p.x >= b.x0 - m && p.x <= b.x1 + m && p.z >= b.z0 - m && p.z <= b.z1 + m;
export const dist = (a: P2, b: P2): number => Math.hypot(a.x - b.x, a.z - b.z);
