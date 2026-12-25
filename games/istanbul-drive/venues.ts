// Istanbul Drive: the houses of taste on the avenue: which fronts have a patisserie, a restaurant or a fashion house at
// street level, under which (made-up) name, and what of it one can walk on or into. Pure data, no view: venues.bin comes
// from tools/istanbul-drive/build-venues.py, venueview.ts draws it.
import { unzlibSync } from 'three/examples/jsm/libs/fflate.module.js';
import { AVENUE, G, rnd, type CityMap, type House } from './map';
import { Surface, type Solids } from './surface';

export type Kind = 'kafe' | 'lokanta' | 'butik' | 'terzi' | 'canta' | 'mucevher';
export const PARTS = ['front', 'core', 'mid', 'fine', 'terrace', 'tfine'] as const; export type Part = (typeof PARTS)[number];
/** Where a piece stands: number, x, y, z, turn, size, leaf of the door. */
export type Stand = [number, number, number, number, number, number, number];
export interface Plan {
  name: Kind; w: number; d: number; /** How deep the terrace is; 0 none. */ t: number; gap: [number, number] | null; step: [number, number] | null; /** x0, x1, z, height, leaves. */ door: [number, number, number, number, number];
  /** Middle x, y and height of the letters, how far out, how wide at most. */ sign: [number, number, number, number, number]; blade: [number, number, number, number]; parts: Record<Part, Stand[]>; panes: [Part, number, number, number, number, number, number, number][];
  /** x, y, z, turn, height of the seat, out of doors, at a table. */ seats: [number, number, number, number, number, number, number][]; staff: [number, number, number, string][]; /** Out of doors, x0, z0, x1, z1, height. */ solid: [number, number, number, number, number, number][]; out: [number, number, number, number][];
}
export interface Mark { name: string; house: Kind; /** Cloth, woodwork, metal, the front's tint, the walls. */ colours: [string, string, string, string, string]; stone: number; wide: number; at: [number, number][]; mono: [number, number] }
export interface Kit { nv: number[]; ni: number[]; houses: Plan[]; letters: { nv: number[]; ni: number[] }; marks: Mark[]; p: Int16Array; u: Int16Array; i: Uint16Array; n: Int8Array; c: Uint8Array; e: Uint8Array; light: Uint8Array; lp: Int16Array; li: Uint16Array; ln: Int8Array }

let kit: Kit | null = null;
export function openKit(raw: ArrayBuffer): Kit {
  if (kit) return kit; const b = unzlibSync(new Uint8Array(raw)), n = b[0] | (b[1] << 8) | (b[2] << 16), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))) as Pick<Kit, 'nv' | 'ni' | 'houses' | 'letters' | 'marks'>; let at = 4 + n; const sum = (a: number[]): number => a.reduce((p, q) => p + q, 0);
  // columns, each number less the one before: undone while they are put side by side again
  const wide = <T extends Int16Array | Uint16Array>(rows: number, k: number, T: new (n: number) => T): T => { const o = new T(rows * k), m = rows * k; let v = 0; for (let c = 0, s = 0; c < k; c++) for (let r = 0; r < rows; r++, s++) { v = (v + b[at + s] + (b[at + m + s] << 8)) & 65535; o[r * k + c] = v; } at += m * 2; return o; };
  const slim = <T extends Int8Array | Uint8Array>(rows: number, k: number, T: new (n: number) => T): T => { const o = new T(rows * k); let v = 0; for (let c = 0, s = 0; c < k; c++) for (let r = 0; r < rows; r++, s++) { v = (v + b[at + s]) & 255; o[r * k + c] = v; } at += rows * k; return o; };
  const V = sum(head.nv), I = sum(head.ni), L = sum(head.houses.map((h) => sum(PARTS.map((p) => sum(h.parts[p].map((s) => head.nv[s[0]])))))), g = sum(head.letters.nv);
  kit = { ...head, p: wide(V, 3, Int16Array), u: wide(V, 2, Int16Array), i: wide(I, 1, Uint16Array), n: slim(V, 3, Int8Array), c: slim(V, 3, Uint8Array), e: slim(V, 3, Uint8Array), light: slim(L, 2, Uint8Array), lp: wide(g, 3, Int16Array), li: wide(sum(head.letters.ni), 1, Uint16Array), ln: slim(g, 3, Int8Array) }; if (at !== b.length) throw new Error('venues.bin does not add up'); return kit;
}

/** How high the ground floor of such a house is. */
export const STOREY = 4.5;
export interface Venue {
  id: number; kind: Kind; plan: Plan; mark: number; name: string; house: House; /** The side of the house, from a to b as seen from outside right to left, and which stretch of it: metres from b. */ ax: number; az: number; bx: number; bz: number; from: number; to: number;
  /** The middle of the front on the ground, its floor, which way it looks. */ x: number; z: number; y: number; nx: number; nz: number; yaw: number; terrace: boolean;
}
/** From a venue's own measures (x to the right as seen from the street, z towards it) to the map and back. */
export const toMap = (v: Venue, x: number, z: number): [number, number] => [v.x + v.nz * x + v.nx * z, v.z - v.nx * x + v.nz * z];
export const toVenue = (v: Venue, x: number, z: number): [number, number] => { const a = x - v.x, b = z - v.z; return [a * v.nz - b * v.nx, a * v.nx + b * v.nz]; };
const inRing = (h: House, x: number, z: number): boolean => { let c = false; for (let i = 0, j = h.x.length - 1; i < h.x.length; j = i++) if (h.z[i] > z !== h.z[j] > z && x < ((h.x[j] - h.x[i]) * (z - h.z[i])) / (h.z[j] - h.z[i]) + h.x[i]) c = !c; return c; };
interface Front { h: House; ax: number; az: number; bx: number; bz: number; nx: number; nz: number; l: number; kerb: number; s: number }
/** The sides of houses that look at the avenue. */
function fronts(map: CityMap, shops: (h: House) => boolean): Front[] {
  const out: Front[] = [];
  for (const h of map.houses) {
    if (!h.inner || h.roof === 3 || !shops(h)) continue; const n = h.x.length; let a = 0; for (let i = 0, j = n - 1; i < n; j = i++) a += h.x[j] * h.z[i] - h.x[i] * h.z[j]; const s = a > 0 ? 1 : -1;
    for (let k = 0; k < n; k++) {
      const i = s > 0 ? k : (n - k) % n, j = s > 0 ? (k + 1) % n : (n - k - 1 + n) % n, ax = h.x[i], az = h.z[i], bx = h.x[j], bz = h.z[j], l = Math.hypot(bx - ax, bz - az); if (l < 4) continue; const nx = (bz - az) / l, nz = -(bx - ax) / l, mx = (ax + bx) / 2, mz = (az + bz) / 2, q = map.nearest(mx + nx * 6, mz + nz * 6, 30, (e) => e.name === AVENUE); if (!q) continue;
      const p = map.along(q.e, q.s), dx = p.x - mx, dz = p.z - mz, d = Math.hypot(dx, dz), kerb = d - q.e.w / 2; if ((dx * nx + dz * nz) / d < 0.9 || kerb > 17 || kerb < 1) continue; out.push({ h, ax, az, bx, bz, nx, nz, l, kerb, s: mx - mz * 0.6 });
    }
  }
  return out.sort((p, q) => p.s - q.s);
}
const plans = new WeakMap<CityMap, { venues: Venue[]; of: Map<number, Venue[]> }>();
/** Paves the ground before the shops of the avenue and hands out the names; once for a map. */
export function venuesOf(map: CityMap, kit: Kit, shops: (h: House) => boolean): { venues: Venue[]; of: Map<number, Venue[]> } {
  const old = plans.get(map); if (old) return old; const surf = new Surface(map), F = fronts(map, shops), venues: Venue[] = [], of = new Map<number, Venue[]>(), plan = new Map(kit.houses.map((h) => [h.name, h])), left = new Map<Kind, number[]>(); kit.marks.forEach((m, i) => { const l = left.get(m.house); if (l) l.push(i); else left.set(m.house, [i]); });
  // of every kind its share; an ordinary shop stays here and there, and no name comes twice in a row
  const SHARE: Record<Kind, number> = { kafe: 7, lokanta: 6, butik: 4.5, canta: 3, terzi: 2.8, mucevher: 2 }, KINDS = Object.keys(SHARE) as Kind[], used = Object.fromEntries(KINDS.map((k) => [k, 0])) as Record<Kind, number>;
  for (const f of F) {
    let room = f.l, from = 0; for (let more = 0; more < 3; more++) { // a long house has more than one
      let done: Venue | null = null; const plain = rnd(f.h.id, more, 5) < 0.42;
      for (const k of KINDS.slice().sort((p, q) => used[p] / SHARE[p] - used[q] / SHARE[q])) { const p = plan.get(k)!; if (plain && !p.t) continue; done = fit(map, surf, f, p, from, room); if (done) { const list = left.get(k)!; done.mark = list[used[k]++ % list.length]; done.name = kit.marks[done.mark].name; break; } }
      if (!done) break; done.id = venues.length; venues.push(done); const l = of.get(f.h.id); if (l) l.push(done); else of.set(f.h.id, [done]); from = done.to + 3.3; room = f.l - from; if (room < 6) break;
    }
  }
  pave(map, surf, F); const o = { venues, of }; plans.set(map, o); return o;
}
function fit(map: CityMap, surf: Surface, f: Front, p: Plan, from: number, room: number): Venue | null {
  const w = p.w, spare = room - w; if (spare < (from ? 0.1 : -0.02)) return null; const rest = f.l - w; // a rest wide enough for a shop of its own stays on one side
  const at = from ? from : rest < 3.3 ? rest / 2 : rest < 6.6 && rnd(f.h.id, 9, 77) < 0.5 ? rest : 0, c = at + w / 2, tx = (f.ax - f.bx) / f.l, tz = (f.az - f.bz) / f.l, x = f.bx + tx * c, z = f.bz + tz * c;
  const base = Math.min(...Array.from(f.h.x, (q, i) => map.height(q, f.h.z[i]))), high = Math.max(...Array.from(f.h.x, (q, i) => map.height(q, f.h.z[i]))), y = Math.min(high, base + 0.9) + 0.13 + 0.03;
  const v: Venue = { id: 0, kind: p.name, plan: p, mark: 0, name: '', house: f.h, ax: f.ax, az: f.az, bx: f.bx, bz: f.bz, from: at, to: at + w, x, z, y, nx: f.nx, nz: f.nz, yaw: Math.atan2(f.nx, f.nz), terrace: p.t > 0 };
  for (const u of [-1, -0.5, 0, 0.5, 1]) for (const o of [0.35, 0.7, 1]) { const [X, Z] = toMap(v, u * (w / 2 - 0.2), -p.d * o); if (!inRing(f.h, X, Z) || map.height(X, Z) + 0.14 > y) return null; }
  const deep = p.t ? p.t + 1.2 : 1.6; if (f.kerb < (p.t ? p.t + 3.4 : 2.6)) return null; let low = 1e9;
  for (let u = -w / 2; u <= w / 2; u += w / 8) for (let o = 0.3; o <= deep; o += 0.6) { const [X, Z] = toMap(v, u, o), g = surf.at(X, Z), h = map.height(X, Z); if (g === G.road || g === G.none || h + 0.14 > y) return null; low = Math.min(low, h); }
  if (y - low > 1.15) return null; const T = map.trees; // no trunk in the way
  const near = map.chunkAt(x, z); if (near < 0) return null; for (const dc of [0, 1, -1, map.nx, -map.nx, map.nx + 1, map.nx - 1, -map.nx + 1, -map.nx - 1]) { const cc = near + dc; if (cc < 0 || cc >= map.nx * map.ny) continue; for (let i = T.at[cc]; i < T.at[cc + 1]; i++) { const [a, b] = toVenue(v, T.x[i], T.z[i]); if (Math.abs(a) < w / 2 + 0.4 && b > -p.d && b < (p.t || 1) + 0.5) return null; } }
  for (const q of map.walls) for (let i = 0; i + 1 < q.x.length; i++) for (let k = 0; k <= 4; k++) { const [a, b] = toVenue(v, q.x[i] + ((q.x[i + 1] - q.x[i]) * k) / 4, q.z[i] + ((q.z[i + 1] - q.z[i]) * k) / 4); if (Math.abs(a) < w / 2 && b > 0 && b < (p.t || 1)) return null; }
  return v;
}
/** Granite from the shops' doors to the pavement, where the map only knows of a plot. */
function pave(map: CityMap, surf: Surface, F: Front[]): void {
  const add: { c: number; ring: number[] }[] = [];
  for (const f of F) {
    const n = Math.max(2, Math.ceil(f.l / 1.2)), D: number[] = []; for (let i = 0; i <= n; i++) { const u = Math.min(f.l - 0.15, Math.max(0.15, (f.l * i) / n)), x = f.bx + ((f.ax - f.bx) * u) / f.l, z = f.bz + ((f.az - f.bz) * u) / f.l; let d = 0.25; while (d < 15 && surf.at(x + f.nx * d, z + f.nz * d) === G.plot) d += 0.25; const g = surf.at(x + f.nx * d, z + f.nz * d); D.push(d >= 15 || g === G.none ? 3.5 : d < 0.4 ? 0 : d + 0.2); }
    for (let i = 0; i < n; ) { let j = i + 1; while (j < n && Math.abs(D[j + 1] - (D[i] + ((D[j] - D[i]) / Math.max(1, j - i)) * (j + 1 - i))) < 0.12) j++; const P = (k: number, d: number): number[] => [f.bx + ((f.ax - f.bx) * k) / n + f.nx * d, f.bz + ((f.az - f.bz) * k) / n + f.nz * d]; if (D[i] + D[j] > 0.3) split(map, [...P(i, 0), ...P(j, 0), ...P(j, D[j]), ...P(i, D[i])], add); i = j; }
  }
  for (const { c, ring } of add) (map.pieces[c] ??= []).push({ cls: G.plaza, rings: [Float32Array.from(ring)], up: 0.012 });
}
function split(map: CityMap, ring: number[], out: { c: number; ring: number[] }[]): void {
  const C = map.chunk; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < ring.length; i += 2) { x0 = Math.min(x0, ring[i]); x1 = Math.max(x1, ring[i]); z0 = Math.min(z0, ring[i + 1]); z1 = Math.max(z1, ring[i + 1]); }
  const cut = (P: number[], a: number, b: number, c: number): number[] => { const o: number[] = [], n = P.length; for (let i = 0; i < n; i += 2) { const x = P[i], z = P[i + 1], j = (i + 2) % n, X = P[j], Z = P[j + 1], d = a * x + b * z + c, D = a * X + b * Z + c; if (d >= 0) o.push(x, z); if (d > 0 !== D > 0 && d !== D) { const t = d / (d - D); o.push(x + (X - x) * t, z + (Z - z) * t); } } return o; };
  for (let j = Math.floor((z0 - map.z0) / C); j <= Math.floor((z1 - map.z0) / C); j++) for (let i = Math.floor((x0 - map.x0) / C); i <= Math.floor((x1 - map.x0) / C); i++) { if (i < 0 || j < 0 || i >= map.nx || j >= map.ny) continue; const X = map.x0 + i * C, Z = map.z0 + j * C; let P = cut(ring, 1, 0, -X); if (P.length > 5) P = cut(P, -1, 0, X + C); if (P.length > 5) P = cut(P, 0, 1, -Z); if (P.length > 5) P = cut(P, 0, -1, Z + C); if (P.length > 5) out.push({ c: j * map.nx + i, ring: P }); }
}
/** The rims of the terraces hold a car up. */
export function venueSolids(venues: readonly Venue[], solids: Solids): void {
  for (const v of venues) { const w = v.plan.w / 2; if (!v.terrace) continue; const t = v.plan.t, P = ([[-w, 0], [-w, t], [w, t], [w, 0]] as const).map(([x, z]) => toMap(v, x, z)); for (let i = 0; i < 3; i++) solids.fence(P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], 1, 0); }
}
