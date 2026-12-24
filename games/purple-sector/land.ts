// Purple Sector: the lie of the land round a circuit (pure data): a grid of heights that meets the
// road's own height at the barriers and goes over into the landscape, the distance of every point
// from the road, the sea, and where things may stand.
import { clamp, lerp, smooth } from './defs';
import { hills, type CircuitDef } from './circuits';
import type { Track } from './track';

export const CELL = 12;
const MARGIN = 620;

/** Height of the sea, for the circuits that have one. */
export const seaLevel = (c: CircuitDef): number | null => (c.id === 'saltwind' ? -7.5 : c.id === 'harbor' ? -3.4 : null);

/** The landscape without the road. far: 0 at the circuit, 1 well away from it. */
function wild(c: CircuitDef, x: number, z: number, far: number): number {
  const h = hills(c, x, z);
  if (c.id === 'saltwind') return lerp(h + far * 26 * (0.6 + 0.4 * Math.sin(x * 0.006)), -16, smooth(-10, -95, z)) - (z < -10 ? 0 : 0);
  if (c.id === 'harbor') return lerp(h + far * 3, -12, smooth(452, 478, z));
  if (c.id === 'highmoor') { // ridges: folded waves, the finer ones stronger where it is high
    const f = (k: number, a: number, b: number): number => 1 - Math.abs(Math.sin(x * k * Math.cos(a) + z * k * Math.sin(a) + b + 0.7 * Math.sin(x * k * 0.63 - z * k * 0.48 + a))); const r = f(0.0068, 0.5, 1.1) * f(0.0055, 2.2, 0.3), q = f(0.017, 1.2, 2) * 0.55 + f(0.031, 2.7, 0.8) * 0.3 + f(0.058, 0.2, 1.7) * 0.15;
    return h + far * (26 + 150 * r * (0.55 + 0.75 * q) + 22 * q); }
  if (c.id === 'copper') { const r = Math.sin(x * 0.0072 + 0.7) + Math.cos(z * 0.0081 + x * 0.0031) + 0.35 * Math.sin(x * 0.021 + z * 0.017), t = smooth(0.35, 0.5, r) * 34 + smooth(0.95, 1.08, r) * 30 + smooth(1.45, 1.55, r) * 24; return h + smooth(0.08, 0.4, far) * t; }
  if (c.id === 'pinewood') return h + far * 34 * (0.7 + 0.5 * Math.sin(x * 0.007 + 1) * Math.cos(z * 0.006));
  if (c.id === 'crown') return h + far * 16;
  return h;
}

export class Land {
  readonly x0: number; readonly z0: number; readonly nx: number; readonly nz: number;
  readonly y: Float32Array; readonly dist: Float32Array; readonly near: Int16Array;
  readonly sea: number | null;

  constructor(readonly track: Track) {
    const t = track, c = t.def; let ax = Infinity, bx = -Infinity, az = Infinity, bz = -Infinity;
    for (let i = 0; i < t.n; i++) { ax = Math.min(ax, t.x[i]); bx = Math.max(bx, t.x[i]); az = Math.min(az, t.z[i]); bz = Math.max(bz, t.z[i]); }
    this.x0 = ax - MARGIN; this.z0 = az - MARGIN; this.nx = Math.ceil((bx - ax + 2 * MARGIN) / CELL) + 1; this.nz = Math.ceil((bz - az + 2 * MARGIN) / CELL) + 1; this.sea = seaLevel(c);
    const N = this.nx * this.nz; this.y = new Float32Array(N); this.dist = new Float32Array(N); this.near = new Int16Array(N);
    // distance to the road: exact near it (buckets), by rows of samples elsewhere
    for (let j = 0; j < this.nz; j++) {
      let guess = 0;
      for (let i = 0; i < this.nx; i++) {
        const x = this.x0 + i * CELL, z = this.z0 + j * CELL; let best = Infinity, bi = guess;
        for (let k = 0; k < t.n; k += 6) { const e = (t.x[k] - x) ** 2 + (t.z[k] - z) ** 2; if (e < best) { best = e; bi = k; } }
        for (let k = bi - 5; k <= bi + 5; k++) { const q = t.at(k), e = (t.x[q] - x) ** 2 + (t.z[q] - z) ** 2; if (e < best) { best = e; bi = q; } }
        guess = bi; const q = j * this.nx + i, d = Math.sqrt(best); this.dist[q] = d; this.near[q] = bi;
        const side = (x - t.x[bi]) * Math.cos(t.h[bi]) - (z - t.z[bi]) * Math.sin(t.h[bi]) > 0, w = (side ? t.wallL : t.wallR)[bi];
        this.y[q] = lerp(t.y[bi] - 0.6, wild(c, x, z, smooth(110, 520, d)), smooth(w + 6, w + 62, d));
      }
    }
  }
  private at(a: Float32Array, x: number, z: number): number {
    const fx = clamp((x - this.x0) / CELL, 0, this.nx - 1.001), fz = clamp((z - this.z0) / CELL, 0, this.nz - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, q = j * this.nx + i;
    return (a[q] * (1 - u) + a[q + 1] * u) * (1 - v) + (a[q + this.nx] * (1 - u) + a[q + this.nx + 1] * u) * v;
  }
  height(x: number, z: number): number { return this.at(this.y, x, z); }
  distance(x: number, z: number): number { return this.at(this.dist, x, z); }
  /** Metres behind the barrier of the nearest stretch of road (negative: on the circuit's side). */
  behind(x: number, z: number): number {
    const t = this.track, i = Math.round(clamp((x - this.x0) / CELL, 0, this.nx - 1)), j = Math.round(clamp((z - this.z0) / CELL, 0, this.nz - 1)); let b = this.near[j * this.nx + i], best = Infinity, bi = b;
    for (let k = -4; k <= 4; k++) { const q = t.at(b + k), e = (t.x[q] - x) ** 2 + (t.z[q] - z) ** 2; if (e < best) { best = e; bi = q; } } b = bi;
    const side = (x - t.x[b]) * Math.cos(t.h[b]) - (z - t.z[b]) * Math.sin(t.h[b]) > 0; return Math.sqrt(best) - (side ? t.wallL : t.wallR)[b];
  }
}
