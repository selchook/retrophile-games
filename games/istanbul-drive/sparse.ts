// Istanbul Drive: the same shapes with far fewer triangles, for the plainest pictures (pace.ts). Corners that lie in one
// small cube, look the same way and are made of the same stuff become one of them, and triangles that fall flat by it are
// left out. Only the list of corners changes: the corners themselves stay, so a dent shows on both.
import { THREE } from '@core/three';

/** Tells apart what must not melt together (a lamp and the metal round it): 0 ... 8191. */
type Stuff = (i: number) => number;
interface Lists { full: THREE.BufferAttribute; by: Map<number, THREE.BufferAttribute> }
const known = new WeakMap<THREE.BufferGeometry, Lists>();
const lists = (g: THREE.BufferGeometry): Lists => { let l = known.get(g); if (!l) known.set(g, (l = { full: g.index!, by: new Map() })); return l; };
/** Every triangle of a shape, however much of it is drawn at the moment. */
export const corners = (g: THREE.BufferGeometry): THREE.BufferAttribute => lists(g).full;

function thinned(g: THREE.BufferGeometry, cell: number, stuff?: Stuff): THREE.BufferAttribute {
  const p = g.attributes.position, n = g.attributes.normal, ix = corners(g), count = p.count, home = new Float64Array(count), kind = new Float64Array(count), sum = new Map<number, [number, number, number, number]>();
  for (let i = 0; i < count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = ((Math.floor(x / cell) + 1024) * 2048 + Math.floor(y / cell) + 1024) * 2048 + Math.floor(z / cell) + 1024; home[i] = k; const s = sum.get(k); if (s) { s[0] += x; s[1] += y; s[2] += z; s[3]++; } else sum.set(k, [x, y, z, 1]); }
  const far = (i: number, x: number, y: number, z: number): number => (p.getX(i) - x) ** 2 + (p.getY(i) - y) ** 2 + (p.getZ(i) - z) ** 2, near = (best: Map<number, [number, number]>, key: number, i: number, d: number): void => { const b = best.get(key); if (!b) best.set(key, [i, d]); else if (d < b[1]) { b[0] = i; b[1] = d; } };
  // every cube has one corner in its middle; each way of looking takes its own corner next to that one, so that edges stay shut
  const mid = new Map<number, [number, number]>(), pick = new Map<number, [number, number]>(); for (let i = 0; i < count; i++) { const s = sum.get(home[i])!; near(mid, home[i], i, far(i, s[0] / s[3], s[1] / s[3], s[2] / s[3])); }
  for (let i = 0; i < count; i++) { const m = mid.get(home[i])![0], look = (Math.round(n.getX(i) * 1.2) + 1) * 9 + (Math.round(n.getY(i) * 1.2) + 1) * 3 + Math.round(n.getZ(i) * 1.2) + 1; kind[i] = (home[i] * 27 + look) * 8192 + (stuff ? stuff(i) & 8191 : 0); near(pick, kind[i], i, far(i, p.getX(m), p.getY(m), p.getZ(m))); }
  const out: number[] = []; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2), A = home[a], B = home[b], C = home[c]; if (A !== B && B !== C && A !== C) out.push(pick.get(kind[a])![0], pick.get(kind[b])![0], pick.get(kind[c])![0]); }
  return new THREE.BufferAttribute(count > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1);
}

/** Shapes that are thinned together. */
export class Sparse {
  private all: { g: THREE.BufferGeometry; /** Cubes this much larger than asked for, in the shape's own units. */ k: number; stuff?: Stuff; now: number }[] = []; private begun = false;
  /** One more shape; with `cell` it is thinned at once. */
  add(g: THREE.BufferGeometry, k: number, stuff?: Stuff, cell = 0): void { if (!g.index || this.all.some((q) => q.g === g)) return; corners(g); const q = { g, k, stuff, now: -1 }; this.all.push(q); if (cell) this.put(q, cell); }
  /** True when the list had to be worked out. */
  private put(q: Sparse['all'][number], cell: number): boolean { const l = lists(q.g), key = cell * q.k; let to = key ? l.by.get(key) : l.full; const fresh = !to; if (!to) l.by.set(key, (to = thinned(q.g, key, q.stuff))); q.g.setIndex(to); q.now = cell; return fresh; }
  /** Once a frame: cubes `cell` metres wide, 0 = the full shapes. All of them before the first picture, later one new list a frame. */
  tick(cell: number): void {
    for (const q of this.all) if (q.now !== cell && this.put(q, cell) && this.begun) return;
    this.begun = true;
  }
}
/** How wide the cubes are at the moment, metres; the pace of the game decides (pace.ts). */
export const grain = { value: 0 };
