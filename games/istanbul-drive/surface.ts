// Istanbul Drive: what lies under a point, for the wheels and for the builder of the city. Each chunk's ground is
// drawn once into a sheet of half-metre squares, when somebody first asks. Pure data, no view.
import { CityMap, G, LIFT, segDist } from './map';

const CELL = 0.5;
export class Surface {
  private sheets = new Map<number, Uint8Array>(); private n: number; private lastC = -1; private lastA: Uint8Array | null = null;
  constructor(readonly map: CityMap) { this.n = Math.round(map.chunk / CELL); }
  private sheet(c: number): Uint8Array { if (c === this.lastC) return this.lastA!; this.lastA = this.draw(c); this.lastC = c; return this.lastA; }
  private draw(c: number): Uint8Array {
    const old = this.sheets.get(c); if (old) { this.sheets.delete(c); this.sheets.set(c, old); return old; } // the last used stay
    const n = this.n, a = new Uint8Array(n * n).fill(G.none), [ox, oz] = this.map.corner(c), xs: number[] = [];
    for (const p of this.map.pieces[c] ?? []) {
      let z0 = Infinity, z1 = -Infinity; const r0 = p.rings[0]; for (let i = 1; i < r0.length; i += 2) { z0 = Math.min(z0, r0[i]); z1 = Math.max(z1, r0[i]); }
      const j0 = Math.max(0, Math.floor((z0 - oz) / CELL)), j1 = Math.min(n - 1, Math.ceil((z1 - oz) / CELL));
      for (let j = j0; j <= j1; j++) {
        const z = oz + (j + 0.5) * CELL; xs.length = 0;
        for (const r of p.rings) for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) if (r[i + 1] > z !== r[k + 1] > z) xs.push(((r[k] - r[i]) * (z - r[i + 1])) / (r[k + 1] - r[i + 1]) + r[i]);
        xs.sort((q, w) => q - w); for (let i = 0; i + 1 < xs.length; i += 2) { const a0 = Math.max(0, Math.ceil((xs[i] - ox) / CELL - 0.5)), a1 = Math.min(n - 1, Math.floor((xs[i + 1] - ox) / CELL - 0.5)); if (a1 >= a0) a.fill(p.cls, j * n + a0, j * n + a1 + 1); }
      }
    }
    this.sheets.set(c, a); if (this.sheets.size > 90) this.sheets.delete(this.sheets.keys().next().value!); return a;
  }
  /** The class of the ground at a point (G); none = sea or beyond the map. */
  at(x: number, z: number): number { const m = this.map, c = m.chunkAt(x, z); if (c < 0) return G.none; const [ox, oz] = m.corner(c), n = this.n; return this.sheet(c)[Math.min(n - 1, Math.floor((z - oz) / CELL)) * n + Math.min(n - 1, Math.floor((x - ox) / CELL))]; }
  private lift(x: number, z: number): number { const k = this.at(x, z); return k === G.none ? 0.13 : k === G.sand || k === G.rock ? this.map.top(k, x, z) - this.map.height(x, z) : LIFT[k]; }
  /** Height a tyre stands on: over a kerb it climbs within half a metre, as a round tyre does. */
  height(x: number, z: number): number {
    const u = x / CELL - 0.5, v = z / CELL - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, L = (p: number, q: number): number => this.lift((p + 0.5) * CELL, (q + 0.5) * CELL); const c00 = this.at((i + 0.5) * CELL, (j + 0.5) * CELL), h = this.map.height(x, z);
    if (c00 === G.road && this.at((i + 1.5) * CELL, (j + 1.5) * CELL) === G.road && this.at((i + 1.5) * CELL, (j + 0.5) * CELL) === G.road && this.at((i + 0.5) * CELL, (j + 1.5) * CELL) === G.road) return h;
    return h + (L(i, j) * (1 - a) + L(i + 1, j) * a) * (1 - b) + (L(i, j + 1) * (1 - a) + L(i + 1, j + 1) * a) * b;
  }
}

// ------------------------------------------------------------------ what stands in the way

/** A wall piece (a house, a fence) with the height of its top above the ground, or a post. */
export interface Wall { ax: number; az: number; bx: number; bz: number; nx: number; nz: number; h: number; soft: number }
export interface Post { x: number; z: number; r: number; /** What it takes to break it: an impulse in N s, Infinity for trees. */ hold: number; kind: number; id: number; down: boolean }
export const POST = { tree: 0, lamp: 1, signal: 2, bench: 3, stop: 4, bin: 5, sign: 6, bollard: 7, cone: 8 } as const;

export class Solids {
  private walls = new Map<number, Wall[]>(); private posts = new Map<number, Post[]>(); private S = 24; private key = (x: number, z: number): number => (Math.floor(x / this.S) + 500) * 4096 + Math.floor(z / this.S) + 500;
  readonly lamps: Post[] = []; /** Places of what has been knocked over. */ readonly fallen = new Set<string>();
  constructor(map: CityMap) {
    for (const h of map.houses) { if (!h.inner || h.roof === 3) continue; const n = h.x.length; let area = 0; for (let i = 0, j = n - 1; i < n; j = i++) area += h.x[j] * h.z[i] - h.x[i] * h.z[j]; const s = area > 0 ? 1 : -1; for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.wall(h.x[i], h.z[i], h.x[j], h.z[j], s, 60, 0); } }
    for (const w of map.walls) for (let i = 0; i + 1 < w.x.length; i++) { this.wall(w.x[i], w.z[i], w.x[i + 1], w.z[i + 1], 1, 1.6, w.kind === 2 ? 1 : 0); this.wall(w.x[i], w.z[i], w.x[i + 1], w.z[i + 1], -1, 1.6, w.kind === 2 ? 1 : 0); }
    for (let i = 0; i < map.trees.x.length; i++) if (map.trees.kind[i] !== 5) this.post({ x: map.trees.x[i], z: map.trees.z[i], r: 0.14 + 0.16 * map.trees.size[i], hold: Infinity, kind: POST.tree, id: i, down: false });
    for (let i = 0; i < map.lamps.x.length; i++) this.lamps.push(this.post({ x: map.lamps.x[i], z: map.lamps.z[i], r: 0.1, hold: 9000, kind: POST.lamp, id: i, down: false }));
    map.benches.forEach((b, i) => this.post({ x: b.x, z: b.z, r: 0.5, hold: 1500, kind: POST.bench, id: i, down: false }));
  }
  private wall(ax: number, az: number, bx: number, bz: number, s: number, h: number, soft: number): void {
    const l = Math.hypot(bx - ax, bz - az); if (l < 0.05) return; const w: Wall = { ax, az, bx, bz, nx: ((bz - az) / l) * s, nz: (-(bx - ax) / l) * s, h, soft }, seen = new Set<number>();
    for (let k = 0, n = Math.ceil(l / 6); k <= n; k++) for (const [p, q] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) { const c = this.key(ax + ((bx - ax) * k) / n + p, az + ((bz - az) * k) / n + q); if (!seen.has(c)) { seen.add(c); const a = this.walls.get(c); if (a) a.push(w); else this.walls.set(c, [w]); } }
  }
  /** A fence holds from both sides. */
  fence(ax: number, az: number, bx: number, bz: number, h: number, soft: number): void { this.wall(ax, az, bx, bz, 1, h, soft); this.wall(ax, az, bx, bz, -1, h, soft); }
  post(p: Post): Post { const c = this.key(p.x, p.z), a = this.posts.get(c); if (a) a.push(p); else this.posts.set(c, [p]); return p; }
  wallsAt(x: number, z: number): readonly Wall[] { return this.walls.get(this.key(x, z)) ?? []; }
  postsNear(x: number, z: number, r: number, out: Post[]): Post[] { out.length = 0; const S = this.S; for (let a = Math.floor((x - r) / S); a <= Math.floor((x + r) / S); a++) for (let b = Math.floor((z - r) / S); b <= Math.floor((z + r) / S); b++) for (const p of this.posts.get(this.key(a * S + 1, b * S + 1)) ?? []) if (!p.down && Math.hypot(p.x - x, p.z - z) < r + p.r) out.push(p); return out; }
  /** The nearest wall to a point within reach, for people and parked cars. */
  clear(x: number, z: number, r: number): boolean { for (const w of this.wallsAt(x, z)) if (segDist(x, z, w.ax, w.az, w.bx, w.bz) < r) return false; return true; }
  /** How far one sees from a to b before a house stands in the way: 0 … 1. */
  sight(ax: number, az: number, bx: number, bz: number): number {
    const dx = bx - ax, dz = bz - az, n = Math.ceil(Math.hypot(dx, dz) / 2.5); let best = 1; const seen = new Set<Wall>(); for (let i = 0; i <= n; i++) for (const w of this.wallsAt(ax + (dx * i) / n, az + (dz * i) / n)) { if (w.h < 5 || seen.has(w)) continue; seen.add(w); const ex = w.bx - w.ax, ez = w.bz - w.az, d = dx * ez - dz * ex; if (Math.abs(d) < 1e-6) continue; const t = ((w.ax - ax) * ez - (w.az - az) * ex) / d, u = ((w.ax - ax) * dz - (w.az - az) * dx) / d; if (t > 0 && t < best && u >= 0 && u <= 1) best = t; } return best;
  }
}
