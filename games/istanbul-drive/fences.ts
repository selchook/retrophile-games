// Istanbul Drive: walls, railings and hedges. The mapped ones, and the fronts of the gardens between the pavements and
// the houses, worked out chunk by chunk when somebody first comes near (like things.ts); all of them hold a car. Pure
// data, no view.
import { mouth } from './lanes';
import { AVENUE, COAST, G, rnd, type CityMap, type Edge } from './map';
import type { Post, Solids, Surface } from './surface';

/** 0 a rendered wall with a railing on it, 1 a hedge behind a kerb, 2 a stone wall, 3 a tall mesh fence. */
export type FenceKind = 0 | 1 | 2 | 3;
export interface Fence { kind: FenceKind; /** Points along it. */ x: number[]; z: number[]; seed: number; /** Towards the house: +1 to the left of the way it runs, -1 to the right, 0 none. */ side: number }
export const FENCE_H = [1.25, 1.0, 0.95, 1.9] as const;

export class Fences {
  private made = new Map<number, Fence[]>(); private near: Post[] = [];
  constructor(readonly map: CityMap, readonly surf: Surface, readonly solids: Solids) {}
  chunk(c: number): Fence[] {
    let L = this.made.get(c); if (L) return L; L = []; this.made.set(c, L); const map = this.map, [ox, oz] = map.corner(c), C = map.chunk, mine = (x: number, z: number): boolean => x >= ox && x < ox + C && z >= oz && z < oz + C;
    // the mapped ones, cut at the chunk's edge
    map.walls.forEach((w, id) => {
      let run: Fence | null = null; for (let i = 0; i + 1 < w.x.length; i++) { const l = Math.hypot(w.x[i + 1] - w.x[i], w.z[i + 1] - w.z[i]), n = Math.max(1, Math.ceil(l / 12)); for (let k = 0; k < n; k++) { const at = (t: number): [number, number] => [w.x[i] + ((w.x[i + 1] - w.x[i]) * t) / n, w.z[i] + ((w.z[i + 1] - w.z[i]) * t) / n], [x, z] = at(k), [X, Z] = at(k + 1); if (!mine((x + X) / 2, (z + Z) / 2)) { run = null; continue; } if (!run) L!.push((run = { kind: w.kind === 1 ? 3 : 2, x: [x], z: [z], seed: id, side: 0 })); run.x.push(X); run.z.push(Z); } }
    });
    for (const id of map.around(ox + C / 2, oz + C / 2, C * 0.75)) { const e = map.edges[id]; if (e.cls > 1 && e.cls < 7 && e.walk > 0.7 && e.name !== AVENUE && !COAST.includes(e.name)) for (const k of [1, -1]) this.gardens(e, k, mine, L); }
    return L;
  }
  /** One side of a street: a fence behind the pavement wherever a garden lies before a house. */
  private gardens(e: Edge, k: number, mine: (x: number, z: number) => boolean, L: Fence[]): void {
    const map = this.map, a = mouth(map, e, 0) + 1.5, b = e.len - mouth(map, e, 1) - 1.5, o = e.w / 2 + e.walk + 0.18; if (b - a < 6) return;
    const spot = { x: 0, z: 0, tx: 0, tz: 1 }, at = (s: number, off: number): [number, number] => [spot.x - spot.tz * off * k, spot.z + spot.tx * off * k]; let run: Fence | null = null, gate = a + 3 + rnd(e.id, k, 61) * 14, no = 0, kind: FenceKind | 9 = this.pick(e, k, 0);
    const end = (): void => { if (run && (run.x.length < 4)) L.splice(L.indexOf(run), 1); else if (run) { const x = [run.x[0]], z = [run.z[0]]; for (let i = 1; i + 1 < run.x.length; i++) { const n = x.length - 1, ux = run.x[i] - x[n], uz = run.z[i] - z[n], vx = run.x[i + 1] - x[n], vz = run.z[i + 1] - z[n]; if (Math.abs(ux * vz - uz * vx) / (Math.hypot(vx, vz) || 1) > 0.03 || Math.hypot(vx, vz) > 14) { x.push(run.x[i]); z.push(run.z[i]); } } x.push(run.x[run.x.length - 1]); z.push(run.z[run.z.length - 1]); run.x = x; run.z = z; for (let i = 0; i + 1 < x.length; i++) this.solids.fence(x[i], z[i], x[i + 1], z[i + 1], FENCE_H[run.kind], run.kind === 1 ? 1 : 0); } run = null; };
    for (let s = a; s < b; s += 1) {
      map.along(e, s, spot); const [x, z] = at(s, o); if (s > gate + 1.7) { gate = s + 11 + rnd(e.id, k * 7 + ++no, 62) * 17; kind = this.pick(e, k, no); }
      let ok = kind !== 9 && s < gate && mine(x, z); if (ok) { const [ix, iz] = at(s, o - 0.65), [qx, qz] = at(s, o + 0.45); ok = this.surf.at(ix, iz) === G.walk && this.surf.at(qx, qz) === G.plot && this.solids.clear(x, z, 0.6) && !this.solids.postsNear(x, z, 0.4, this.near).length && this.house(at, s, o); }
      if (!ok) { end(); continue; } if (!run) L.push((run = { kind: kind as FenceKind, x: [], z: [], seed: e.id * 8 + no, side: -k })); run.x.push(x); run.z.push(z);
    }
    end();
  }
  private pick(e: Edge, k: number, no: number): FenceKind | 9 { const r = rnd(e.id, k * 5 + no * 11, 63); return r < 0.42 ? 0 : r < 0.68 ? 1 : r < 0.88 ? 2 : 9; }
  /** A house stands behind, with room for a garden before it. */
  private house(at: (s: number, off: number) => [number, number], s: number, o: number): boolean { for (const d of [1.0, 2.6, 4.2, 5.8, 7.4, 9]) { const [x, z] = at(s, o + d); if (!this.solids.clear(x, z, 0.85)) return d > 1.2; } return false; }
}
