// The ground under the venues' dressing. Every venue's terrain is a grid mesh (a PlaneGeometry
// whose vertices were lifted to a height function); a prop placed by that height function can
// still float where the mesh's flat triangles cut under a curved slope, so props are placed on
// the mesh as it is drawn: `GridGround` reads a terrain grid back with the mesh's own triangles.
// `Placer` sets a prop on the lowest ground under its footprint (its corners, the middle of its
// sides and its centre), so no leg or corner hangs in the air on a slope (the uphill side sinks
// into the snow instead), and records every placement. `groundReport` then checks every record
// against the venue's real ground meshes with rays cast straight down: the dev-only test hook
// `__fc.groundCheck()` (PlayScene) lists the floaters and the props buried too deep, per venue.
import { THREE } from '@core/three';

export type GroundFn = (x: number, z: number) => number;

/** The index i with a[i] <= v <= a[i + 1] in an ascending array (clamped to the ends). */
function cell(a: ArrayLike<number>, v: number): number {
  let lo = 0, hi = a.length - 2;
  if (v <= a[0]) return 0;
  if (v >= a[a.length - 1]) return a.length - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (a[mid] <= v) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/**
 * A terrain grid read back exactly as three.js draws it: columns at `xs`, rows at `zs` (rows run
 * towards +z), heights row by row; each cell is the two triangles of a PlaneGeometry (a, b, d) and
 * (b, c, d), split along the diagonal from (col, row + 1) to (col + 1, row).
 */
export class GridGround {
  constructor(readonly xs: ArrayLike<number>, readonly zs: ArrayLike<number>, readonly ys: ArrayLike<number>) {}

  /** From a PlaneGeometry grid of nx × nz vertices whose positions are already in place. */
  static fromGeometry(geo: THREE.BufferGeometry, nx: number, nz: number): GridGround {
    const p = geo.getAttribute('position');
    const xs = new Float64Array(nx), zs = new Float64Array(nz), ys = new Float64Array(nx * nz);
    for (let i = 0; i < nx; i++) xs[i] = p.getX(i);
    for (let j = 0; j < nz; j++) zs[j] = p.getZ(j * nx);
    for (let k = 0; k < nx * nz; k++) ys[k] = p.getY(k);
    return new GridGround(xs, zs, ys);
  }

  readonly y: GroundFn = (x, z) => {
    const xs = this.xs, zs = this.zs, ys = this.ys, nx = xs.length;
    const i = cell(xs, x), j = cell(zs, z);
    const fx = Math.max(0, Math.min(1, (x - xs[i]) / (xs[i + 1] - xs[i])));
    const fz = Math.max(0, Math.min(1, (z - zs[j]) / (zs[j + 1] - zs[j])));
    const a = ys[j * nx + i], d = ys[j * nx + i + 1], b = ys[(j + 1) * nx + i], c = ys[(j + 1) * nx + i + 1];
    if (fx + fz <= 1) return a + (d - a) * fx + (b - a) * fz;
    return c + (b - c) * (1 - fx) + (d - c) * (1 - fz);
  };
}

/** One placed thing: what it is, its lowest point, its height and the ground points it stands on. */
export interface PropRec {
  kind: string;
  base: number;
  h: number;
  pts: [number, number][];
  /** How deep it may go into the snow on purpose (rocks, trunks, a cabin's plinth), in metres. */
  bury?: number;
}

/**
 * Corners, side middles and the centre of a w × d rectangle centred on (x, z), turned `rot` about
 * y like a kit model (`Bake.add`: its local x runs along (cos rot, −sin rot)).
 */
export function rectPts(x: number, z: number, w: number, d: number, rot = 0): [number, number][] {
  const c = Math.cos(rot), s = Math.sin(rot), out: [number, number][] = [];
  for (const u of [-0.5, 0, 0.5]) for (const v of [-0.5, 0, 0.5]) {
    const lx = u * w, lz = v * d;
    out.push([x + lx * c + lz * s, z - lx * s + lz * c]);
  }
  return out;
}

/** A ring of points (and the centre) of radius r round (x, z): a trunk, a post. */
export function ringPts(x: number, z: number, r: number): [number, number][] {
  const out: [number, number][] = [[x, z]];
  for (let k = 0; k < 6; k++) out.push([x + Math.cos(k * 1.047) * r, z + Math.sin(k * 1.047) * r]);
  return out;
}

/** Sets things on a venue's ground and keeps the record of every placement. */
export class Placer {
  readonly recs: PropRec[] = [];

  constructor(public ground: GroundFn) {}

  low(pts: [number, number][]): number {
    let m = Infinity;
    for (const [x, z] of pts) m = Math.min(m, this.ground(x, z));
    return m;
  }

  high(pts: [number, number][]): number {
    let m = -Infinity;
    for (const [x, z] of pts) m = Math.max(m, this.ground(x, z));
    return m;
  }

  rec(kind: string, base: number, h: number, pts: [number, number][], bury?: number): void {
    this.recs.push({ kind, base, h, pts, bury });
  }

  /**
   * A post, a mast or a trunk of radius r at (x, z) standing `h` high: its foot on the lowest ground
   * round it, sunk `sink` metres. Returns the foot's height.
   */
  post(kind: string, x: number, z: number, r: number, h: number, sink = 0.05): number {
    const pts = ringPts(x, z, r);
    const y = this.low(pts) - sink;
    this.rec(kind, y, h, pts, sink + (this.high(pts) - this.low(pts)) + 0.02);
    return y;
  }

  /**
   * A box-shaped building (w × d, turned rot) whose walls reach the ground all round: the foot at
   * the lowest ground under it minus `sink`. Returns the foot's height.
   */
  block(kind: string, x: number, z: number, w: number, d: number, rot: number, h: number, sink = 0.15): number {
    const pts = rectPts(x, z, w, d, rot);
    const lo = this.low(pts), hi = this.high(pts);
    const y = lo - sink;
    this.rec(kind, y, h + (hi - lo), pts, sink + (hi - lo) + 0.02);
    return y;
  }
}

/** The lowest point and the bottom slice's x/z box of a set of vertices (the feet of a model). */
export interface Foot {
  x0: number; x1: number; z0: number; z1: number; y0: number; h: number;
}

/** The footprint of vertex positions: the box of the vertices in the bottom 8% of the height. */
export function footOf(pos: ArrayLike<number>): Foot {
  let y0 = Infinity, y1 = -Infinity;
  for (let i = 1; i < pos.length; i += 3) { y0 = Math.min(y0, pos[i]); y1 = Math.max(y1, pos[i]); }
  const h = y1 - y0, cut = y0 + Math.max(0.02, h * 0.08);
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < pos.length; i += 3) {
    if (pos[i + 1] > cut) continue;
    x0 = Math.min(x0, pos[i]); x1 = Math.max(x1, pos[i]);
    z0 = Math.min(z0, pos[i + 2]); z1 = Math.max(z1, pos[i + 2]);
  }
  return { x0, x1, z0, z1, y0, h };
}

/** The footprint of a kit model as drawn (its meshes in the model's own space). */
export function footOfObject(obj: THREE.Object3D): Foot {
  obj.updateMatrixWorld(true);
  const pts: number[] = [];
  const v = new THREE.Vector3();
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const p = m.geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
      pts.push(v.x, v.y, v.z);
    }
  });
  return footOf(pts);
}

// ------------------------------------------------------------------ the check

export interface GroundStats {
  venue: string;
  props: number;
  /** Props with a point of their footprint more than 5 cm above the ground under it. */
  floaters: { kind: string; at: [number, number]; gap: number }[];
  /** Props buried deeper than they were meant to be (or more than half their height). */
  buried: { kind: string; at: [number, number]; depth: number; h: number }[];
  /** The worst gap over every prop (m; ≤ 0 when nothing floats) and the deepest unplanned burial. */
  maxGap: number;
  maxBury: number;
  /** Per kind: count and worst gap. */
  kinds: Record<string, { n: number; gap: number }>;
}

/**
 * Checks every placed prop of a venue against its real ground meshes (`userData.ground`): a ray
 * cast straight down at each footprint point finds the snow under it. Floating: the prop's lowest
 * point is more than `tol` above the snow under any point. Buried: the snow is deeper over it than
 * the placement allowed and than half its height.
 */
export function groundReport(name: string, group: THREE.Group, recs: PropRec[], tol = 0.05): GroundStats {
  group.updateMatrixWorld(true);
  const grounds: THREE.Object3D[] = [];
  group.traverse((o) => { if (o.userData.ground) grounds.push(o); });
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  const from = new THREE.Vector3();
  const gx = group.position.x, gy = group.position.y, gz = group.position.z;
  const groundAt = (x: number, z: number): number => {
    from.set(x + gx, 2000, z + gz);
    ray.set(from, down);
    const hit = ray.intersectObjects(grounds, false)[0];
    return hit ? hit.point.y - gy : -Infinity;
  };
  const out: GroundStats = { venue: name, props: recs.length, floaters: [], buried: [], maxGap: -Infinity, maxBury: 0, kinds: {} };
  for (const r of recs) {
    let gap = -Infinity, depth = 0;
    for (const [x, z] of r.pts) {
      const g = groundAt(x, z);
      if (!Number.isFinite(g)) continue;
      gap = Math.max(gap, r.base - g);
      depth = Math.max(depth, g - r.base);
    }
    const k = (out.kinds[r.kind] ??= { n: 0, gap: -Infinity });
    k.n++;
    k.gap = Math.max(k.gap, gap);
    out.maxGap = Math.max(out.maxGap, gap);
    const allowed = Math.max(r.bury ?? 0.1, r.h * 0.5);
    if (gap > tol) out.floaters.push({ kind: r.kind, at: [Math.round(r.pts[0][0] * 10) / 10, Math.round(r.pts[0][1] * 10) / 10], gap: Math.round(gap * 1000) / 1000 });
    if (depth > allowed + 0.02) out.buried.push({ kind: r.kind, at: [Math.round(r.pts[0][0] * 10) / 10, Math.round(r.pts[0][1] * 10) / 10], depth: Math.round(depth * 100) / 100, h: Math.round(r.h * 100) / 100 });
    out.maxBury = Math.max(out.maxBury, depth - (r.bury ?? 0));
  }
  out.maxGap = Math.round(out.maxGap * 1000) / 1000;
  out.maxBury = Math.round(out.maxBury * 100) / 100;
  for (const k of Object.values(out.kinds)) k.gap = Math.round(k.gap * 1000) / 1000;
  return out;
}
