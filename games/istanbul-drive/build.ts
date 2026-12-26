// Istanbul Drive: builds one chunk of the city: ground with its kerbs, road paint, houses, and for the chunks near by
// the balconies, shop signs and awnings. Only arrays of numbers here; city.ts turns them into meshes.
import { ShapeUtils, Vector2 } from 'three';
import { AVENUE, CityMap, G, LIFT, MOSQUE, STATION, rnd, type Edge, type House } from './map';
import { isMajor, laneAt, laneW, lanesOf, lit, mouth, parkW, stopLine, zebras } from './lanes';
import type { Fences, Fence } from './fences';
import type { Surface } from './surface';
import { D, F, S, SPAN } from './sheets';
import { STOREY, type Venue } from './venues';

/** Growing arrays of a mesh; positions count from the chunk's corner. */
export class Mesh {
  p: number[] = []; n: number[] = []; c: number[] = []; g: number[] = []; a: number[] = []; b: number[] = []; i: number[] = [];
  constructor(readonly ox: number, readonly oz: number) {}
  get size(): number { return this.p.length / 3; }
  /** A corner of the ground: place on the sheet and which sheet. */
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, w: number, l: number, c: readonly number[] = WHITE): number { this.p.push(x - this.ox, y, z - this.oz); this.n.push(nx, ny, nz); this.g.push(u, w, l); this.c.push(c[0], c[1], c[2]); return this.size - 1; }
  /** A corner of a wall: bays along, floors up; the set of tiles; bays, seed, room, share of lit windows. */
  w(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, w: number, set: readonly number[], more: readonly number[], c: readonly number[]): number { this.p.push(x - this.ox, y, z - this.oz); this.n.push(nx, ny, nz); this.g.push(u, w); this.a.push(...set); this.b.push(...more); this.c.push(c[0], c[1], c[2]); return this.size - 1; }
  tri(a: number, b: number, c: number): void { this.i.push(a, b, c); }
  quad(a: number, b: number, c: number, d: number): void { this.i.push(a, b, c, a, c, d); }
}
const WHITE = [1, 1, 1] as const;
const SHEET = [S.earth, S.asphalt, S.slabs, S.grass, S.sand, S.cycle, S.cobble, S.tartan, S.concrete, S.granite, S.grass, S.rocks, S.asphalt];
const TINT: readonly (readonly number[])[] = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1], [0.95, 1, 0.9], [1, 1, 1], [0.86, 0.86, 0.88]];

/** The granite before the shops, a little warmer than the squares'. */ const COURT = [0.84, 0.80, 0.74];

const V2: Vector2[][] = [];
/** Triangles of a polygon with holes; points are x, z pairs. */
function cut(rings: Float32Array[]): { pts: number[]; tri: number[] } {
  const pts: number[] = [], L = rings.map((r, k) => { const a = (V2[k] ??= []); a.length = 0; for (let i = 0; i < r.length; i += 2) a.push(new Vector2(r[i], r[i + 1])); return a; });
  const outer = L[0], holes = L.slice(1), f = ShapeUtils.triangulateShape(outer, holes), tri: number[] = []; for (const q of [outer, ...holes]) for (const v of q) pts.push(v.x, v.y); for (const t of f) tri.push(t[0], t[1], t[2]); return { pts, tri };
}
function clip(P: number[], a: number, b: number, c: number): number[] { // keeps a x + b z + c >= 0
  const out: number[] = [], n = P.length; for (let i = 0; i < n; i += 2) { const x = P[i], z = P[i + 1], j = (i + 2) % n, X = P[j], Z = P[j + 1], d = a * x + b * z + c, D = a * X + b * Z + c; if (d >= 0) out.push(x, z); if (d > 0 !== D > 0 && d !== D) { const t = d / (d - D); out.push(x + (X - x) * t, z + (Z - z) * t); } } return out;
}

/** A small thing that stands somewhere: a node of props.glb. */
export interface Thing { kind: string; x: number; y: number; z: number; a: number; s?: number }
export interface Built { ground: Mesh; paint: Mesh; /** What years of traffic left on the road. */ wear: Mesh; walls: Mesh; rails: Mesh; signs: Mesh; trim: Mesh; things: Thing[] }

/** The sides of a house: which way each looks and whether it faces a street; seen from outside a is on the right, b on the left. */
function sidesOf(h: House, surf: Surface): Side[] {
  const n = h.x.length, out: Side[] = []; let a = 0; for (let i = 0, j = n - 1; i < n; j = i++) a += h.x[j] * h.z[i] - h.x[i] * h.z[j]; const s = a > 0 ? 1 : -1;
  for (let k = 0; k < n; k++) { const i = s > 0 ? k : (n - k) % n, j = s > 0 ? (k + 1) % n : (n - k - 1 + n) % n, ax = h.x[i], az = h.z[i], bx = h.x[j], bz = h.z[j], l = Math.hypot(bx - ax, bz - az); if (l < 0.05) continue; const nx = (bz - az) / l, nz = -(bx - ax) / l, f = (d: number): boolean => { const q = surf.at((ax + bx) / 2 + nx * d, (az + bz) / 2 + nz * d); return q === G.walk || q === G.plaza || q === G.road || q === G.cycle; }; out.push({ ax, az, bx, bz, nx, nz, l, street: h.inner && (f(1.5) || f(4) || f(7)) }); }
  return out;
}
/** How far a house may reach out over the pavement on that side: to a hand's breadth before the kerb of the road, 3 m at most. */
export function reachOf(q: { ax: number; az: number; bx: number; bz: number; nx: number; nz: number; l: number }, surf: Surface): number {
  const n = Math.max(1, Math.ceil(q.l / 0.4)); let free = 3.25; for (let i = -1; i <= n + 1; i++) { const x = q.ax + ((q.bx - q.ax) * i) / n, z = q.az + ((q.bz - q.az) * i) / n; for (let d = 0.25; d < free; d += 0.25) if (surf.at(x + q.nx * d, z + q.nz * d) === G.road) free = d; } return Math.max(0, free - 0.4);
}
/** How high the ground floor of a house is. */
const floorOf = (map: CityMap, h: House): [number, number] => { const l = Array.from(h.x, (x, i) => map.height(x, h.z[i])), base = Math.min(...l); return [base, Math.min(Math.max(...l), base + 0.9) + 0.13]; };
/** The door of a block of flats: its middle at the wall, which way it looks, the top of its step. */
export interface Entry { x: number; z: number; y: number; nx: number; nz: number }
/** The way in from the street, if the house has one there (house() paints the same door); null where shops take the front. */
export function wayIn(map: CityMap, surf: Surface, h: House): Entry | null {
  if (!h.inner || h.roof === 2 || h.roof === 3) return null; const st = style(h); if (st.low[0] === F.arch) return null;
  for (const q of sidesOf(h, surf)) { if (!q.street || (st.shops && q.l > 2.6) || q.l <= 4) continue; const n = Math.max(1, Math.round(q.l / 3.2)), u = (Math.floor(n / 2) + 0.5) / n; return { x: q.bx + (q.ax - q.bx) * u, z: q.bz + (q.az - q.bz) * u, y: floorOf(map, h)[1], nx: q.nx, nz: q.nz }; } return null;
}

export class Builder {
  constructor(private map: CityMap, private surf: Surface, private fences: Fences | null = null, private venues: Map<number, Venue[]> | null = null) {}
  private up(x: number, z: number, cls: number, out: number[]): void { const e = 2, f = (a: number, b: number): number => (cls === G.sand || cls === G.rock ? this.map.top(cls, a, b) : this.map.height(a, b)); const gx = (f(x + e, z) - f(x - e, z)) / (2 * e), gz = (f(x, z + e) - f(x, z - e)) / (2 * e), l = Math.hypot(gx, 1, gz); out[0] = -gx / l; out[1] = 1 / l; out[2] = -gz / l; }

  /** Lays a flat polygon over the land: cut along the land's own triangles, so nothing floats or sinks. */
  private lay(m: Mesh, tri: number[], cls: number, sheet: number, tint: readonly number[], raise = 0): void {
    const map = this.map, T = cls === G.sand || cls === G.rock ? 4 : 32, x0 = map.x0, z1 = map.z0 + map.ny * map.chunk, span = SPAN[sheet], N = [0, 1, 0];
    const put = (P: number[]): void => { let a0 = 0; for (let i = 0, n = P.length; i < n; i += 2) { const j = (i + 2) % n; a0 += P[i] * P[j + 1] - P[j] * P[i + 1]; } if (Math.abs(a0) < 1e-4) return; const base = m.size, k = P.length / 2; for (let i = 0; i < P.length; i += 2) { const x = P[i], z = P[i + 1]; this.up(x, z, cls, N); m.v(x, map.top(cls, x, z) + raise, z, N[0], N[1], N[2], (x - m.ox) / span, -(z - m.oz) / span, sheet, tint); } for (let i = 1; i + 1 < k; i++) if (a0 > 0) m.tri(base, base + i + 1, base + i); else m.tri(base, base + i, base + i + 1); };
    const i0 = Math.floor((Math.min(tri[0], tri[2], tri[4]) - x0) / T + 1e-6), i1 = Math.floor((Math.max(tri[0], tri[2], tri[4]) - x0) / T - 1e-6), j0 = Math.floor((z1 - Math.max(tri[1], tri[3], tri[5])) / T + 1e-6), j1 = Math.floor((z1 - Math.min(tri[1], tri[3], tri[5])) / T - 1e-6);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      let P = tri; const X = x0 + i * T, Z = z1 - j * T; if (i0 < i1) { P = clip(P, 1, 0, -X); if (P.length > 5) P = clip(P, -1, 0, X + T); } if (j0 < j1 && P.length > 5) { P = clip(P, 0, -1, Z); if (P.length > 5) P = clip(P, 0, 1, -(Z - T)); } if (P.length < 6) continue;
      if (T < 32) { put(P); continue; } const q = clip(P, -1, 1, X + T - Z), w = clip(P, 1, -1, Z - X - T); if (q.length > 5) put(q); if (w.length > 5) put(w); // the two halves of a land square
    }
  }

  *chunk(c: number, near: boolean): Generator<void, Built> {
    const map = this.map, [ox, oz] = map.corner(c), O = (): Mesh => new Mesh(ox, oz), b: Built = { ground: O(), paint: O(), wear: O(), walls: O(), rails: O(), signs: O(), trim: O(), things: [] }, C = map.chunk;
    let work = 0;
    for (const p of map.pieces[c] ?? []) {
      const { pts, tri } = cut(p.rings), sheet = SHEET[p.cls]; for (let i = 0; i < tri.length; i += 3) this.lay(b.ground, [pts[tri[i] * 2], pts[tri[i] * 2 + 1], pts[tri[i + 1] * 2], pts[tri[i + 1] * 2 + 1], pts[tri[i + 2] * 2], pts[tri[i + 2] * 2 + 1]], p.cls, sheet, p.up ? COURT : TINT[p.cls], p.up ?? 0);
      const road = p.cls === G.road, high = p.cls === G.grass || p.cls === G.median || p.cls === G.pier || p.cls === G.pitch || p.cls === G.path || p.cls === G.yard; if (!road && !high) { if ((work += tri.length) > 300) { work = 0; yield; } continue; }
      p.rings.forEach((r, hole) => {
        let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1]; const out = a > 0 === (hole === 0) ? 1 : -1; let run = 0;
        for (let i = 0; i < r.length; i += 2) {
          const j = (i + 2) % r.length, ax = r[i], az = r[i + 1], bx = r[j], bz = r[j + 1], l = Math.hypot(bx - ax, bz - az); if (l < 0.02) continue; const nx = ((bz - az) / l) * out, nz = (-(bx - ax) / l) * out;
          const rim = (v: number, w: number, o: number): boolean => Math.abs(v - o) < 0.02 && Math.abs(w - o) < 0.02; if (rim(ax, bx, ox) || rim(ax, bx, ox + C) || rim(az, bz, oz) || rim(az, bz, oz + C)) continue;
          const steps = Math.ceil(l / 16); for (let k = 0; k < steps; k++) { const X = ax + ((bx - ax) * k) / steps, Z = az + ((bz - az) * k) / steps, XX = ax + ((bx - ax) * (k + 1)) / steps, ZZ = az + ((bz - az) * (k + 1)) / steps, h = map.height(X, Z), H = map.height(XX, ZZ), q = l / steps, m = b.ground;
            if (road) { // the kerb: its face towards the road and a stone's width on top
              const o = this.surf.at((X + XX) / 2 + nx * 0.3, (Z + ZZ) / 2 + nz * 0.3); if (o === G.road || o === G.yard || o === G.none) { run += q; continue; } const y = Math.max(0.13, LIFT[o]) + 0.012, w = 0.15;
              const f = [m.v(X, h - 0.02, Z, -nx, 0, -nz, run, 0, S.kerb), m.v(XX, H - 0.02, ZZ, -nx, 0, -nz, run + q, 0, S.kerb), m.v(XX, H + y, ZZ, -nx, 0, -nz, run + q, 0.17, S.kerb), m.v(X, h + y, Z, -nx, 0, -nz, run, 0.17, S.kerb), m.v(X, h + y, Z, 0, 1, 0, run, 0.2, S.kerb), m.v(XX, H + y, ZZ, 0, 1, 0, run + q, 0.2, S.kerb), m.v(XX + nx * w, H + y, ZZ + nz * w, 0, 1, 0, run + q, 0.4, S.kerb), m.v(X + nx * w, h + y, Z + nz * w, 0, 1, 0, run, 0.4, S.kerb)];
              if (out > 0) { m.quad(f[0], f[1], f[2], f[3]); m.quad(f[4], f[5], f[6], f[7]); } else { m.quad(f[0], f[3], f[2], f[1]); m.quad(f[4], f[7], f[6], f[5]); }
            } else { // a hem, so no gap shows beside a lower neighbour
              const y = map.top(p.cls, X, Z), Y = map.top(p.cls, XX, ZZ), d = p.cls === G.pier ? 3.2 : 0.16, f = [m.v(X, y - d, Z, nx, 0, nz, run, 0, S.concrete), m.v(XX, Y - d, ZZ, nx, 0, nz, run + q, 0, S.concrete), m.v(XX, Y, ZZ, nx, 0, nz, run + q, d / 4, S.concrete), m.v(X, y, Z, nx, 0, nz, run, d / 4, S.concrete)]; if (out > 0) m.quad(f[0], f[3], f[2], f[1]); else m.quad(f[0], f[1], f[2], f[3]);
            } run += q; }
        }
      });
      if ((work += tri.length) > 300) { work = 0; yield; }
    }
    yield; this.marks(b.paint, c); yield; if (near) { yield* this.wear(b.wear, b.paint, c); yield; } let k = 0; for (const h of map.houseOf[c]) { this.house(b, h, near); if (++k % (near ? 3 : 5) === 0) yield; } if (near && this.fences) { yield; const L = this.fences.chunk(c); yield; for (const f of L) { this.fence(b, f); if (++k % 5 === 0) yield; } } return b;
  }

  // ---------------------------------------------------------------- paint on the road

  private quadOn(m: Mesh, x: number, z: number, tx: number, tz: number, l0: number, l1: number, w0: number, w1: number, col: readonly number[] = WHITE): void {
    // along the street l0 … l1, to the right w0 … w1
    const P = (l: number, w: number): number => { const X = x + tx * l - tz * w, Z = z + tz * l + tx * w; return m.v(X, this.map.height(X, Z) + 0.008, Z, 0, 1, 0, X / 2 - m.ox / 2, -Z / 2 + m.oz / 2, S.paint, col); }; const a = P(l0, w0), b = P(l1, w0), c = P(l1, w1), d = P(l0, w1); m.quad(a, d, c, b);
  }
  private line(m: Mesh, e: Edge, s0: number, s1: number, off: number, w: number, dash: number, gap: number, own: (x: number, z: number) => boolean, col: readonly number[] = WHITE): void {
    const p = { x: 0, z: 0, tx: 0, tz: 1 }; for (let s = s0; s < s1 - 0.4; s += dash + gap) { const end = Math.min(s1, s + dash); this.map.along(e, (s + end) / 2, p); if (!own(p.x - p.tz * off, p.z + p.tx * off)) continue; const l = (end - s) / 2; this.quadOn(m, p.x, p.z, p.tx, p.tz, -l, l, off - w / 2, off + w / 2, col); }
  }
  private marks(m: Mesh, c: number): void {
    const map = this.map, C = map.chunk, [ox, oz] = map.corner(c), own = (x: number, z: number): boolean => x >= ox && x < ox + C && z >= oz && z < oz + C, p = { x: 0, z: 0, tx: 0, tz: 1 };
    for (const id of map.around(ox + C / 2, oz + C / 2, C / 2 + 20)) {
      const e = map.edges[id]; if (e.cls === 7) continue; const a = mouth(map, e, 0), b = e.len - mouth(map, e, 1), n = e.lf + e.lb, w = laneW(e), right = e.w / 2 - parkW(e); if (b - a < 3) continue; const major = isMajor(e);
      if (major && w > 2.2) {
        for (let i = 1; i < e.lf; i++) this.line(m, e, a, b, right - w * i, 0.12, 3, 4.5, own); for (let i = 1; i < e.lb; i++) this.line(m, e, a, b, -(e.w / 2 - w * i), 0.12, 3, 4.5, own);
        if (e.lb) { const mid = right - w * e.lf; if (n > 2) { this.line(m, e, a, b, mid - 0.13, 0.12, 6, 0, own); this.line(m, e, a, b, mid + 0.13, 0.12, 6, 0, own); } else this.line(m, e, a, b, mid, 0.12, 3, 3, own); }
      }
      if (parkW(e) && major) { this.line(m, e, a + 2, b - 4, right, 0.10, 0.6, 0.6, own); }
      // zebra crossings: the real ones, and before every light
      const Z = zebras(map, e, a, b), sa = lit(map, e, 0), sb = lit(map, e, 1);
      for (const s of Z) { map.along(e, s, p); if (!own(p.x, p.z)) continue; for (let o = -e.w / 2 + 0.45; o < e.w / 2 - 0.5; o += 1.0) this.quadOn(m, p.x, p.z, p.tx, p.tz, -1.6, 1.6, o, o + 0.5); }
      for (const dir of [1, -1]) {
        const lanes = lanesOf(e, dir), sig = dir > 0 ? sb : sa; if (!lanes || (!sig && !major)) continue; const end = dir > 0 ? b : a, z = Z.filter((s) => Math.abs(s - end) < 12), at = stopLine(map, e, dir, a, b); map.along(e, at, p); if (!own(p.x, p.z) || !(sig || (e.cls > 2 && !z.length && map.nodes[dir > 0 ? e.b : e.a].edges.length > 2))) continue;
        const o0 = laneAt(e, dir, 0) + (dir * w) / 2, o1 = laneAt(e, dir, lanes - 1) - (dir * w) / 2; if (w > 2.2) this.quadOn(m, p.x, p.z, p.tx, p.tz, -0.2, 0.2, Math.min(o0, o1) + 0.15, Math.max(o0, o1) - 0.15);
        if (sig && lanes > 1 && b - a > 45) for (let i = 0; i < lanes; i++) { map.along(e, at - dir * 9, p); const o = laneAt(e, dir, i), q = (l0: number, l1: number, w0: number, w1: number): void => this.quadOn(m, p.x, p.z, p.tx * dir, p.tz * dir, l0, l1, o * dir + w0, o * dir + w1); q(-2.2, 1.0, -0.08, 0.08); for (let k = 0; k < 5; k++) q(1.0 + k * 0.28, 1.0 + (k + 1) * 0.28, -0.34 + k * 0.07, 0.34 - k * 0.07); if (i === 0) { q(-1.0, -0.8, 0, 0.75); for (let k = 0; k < 4; k++) q(-1.25 + k * 0.08, -0.55 - k * 0.08, 0.6 + k * 0.14, 0.75 + k * 0.14); } }
      }
    }
  }

  // ---------------------------------------------------------------- what traffic left on it

  /** A picture laid flat: l long, w wide, turned by a. */
  private lie(m: Mesh, x: number, z: number, tx: number, tz: number, a: number, l: number, w: number, cell: number, op: number): void {
    const c = Math.cos(a), s = Math.sin(a), ux = tx * c - tz * s, uz = tz * c + tx * s, k = m.size, col = [op, op, op]; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const X = x + (ux * l * p - uz * w * q) / 2, Z = z + (uz * l * p + ux * w * q) / 2; m.v(X, this.map.height(X, Z) + 0.013, Z, 0, 1, 0, (q + 1) / 2, (p + 1) / 2, cell, col); } m.quad(k, k + 3, k + 2, k + 1);
  }
  /** A picture that repeats along a street, from off - w / 2 (u0) to off + w / 2 (u1). */
  private ribbon(m: Mesh, e: Edge, s0: number, s1: number, off: number, w: number, cell: number, op: number, len: number, own: (x: number, z: number) => boolean, u0 = 0.01, u1 = 0.99, lift = 0.013, ok?: (x: number, z: number) => boolean, col: readonly number[] = [op, op, op]): void {
    const n = Math.max(1, Math.ceil((s1 - s0) / 6)), p = { x: 0, z: 0, tx: 0, tz: 1 }, row = (s: number): [number, number, number, number] => { this.map.along(e, s, p); return [p.x - p.tz * (off - w / 2), p.z + p.tx * (off - w / 2), p.x - p.tz * (off + w / 2), p.z + p.tx * (off + w / 2)]; }; if (s1 - s0 < 0.5) return;
    for (let i = 0; i < n; i++) { const a = s0 + ((s1 - s0) * i) / n, b = s0 + ((s1 - s0) * (i + 1)) / n, A = row(a), B = row(b), mx = (A[0] + B[2]) / 2, mz = (A[1] + B[3]) / 2; if (!own(mx, mz) || (ok && !(ok(mx, mz) && ok((A[0] + A[2]) / 2, (A[1] + A[3]) / 2) && ok((B[0] + B[2]) / 2, (B[1] + B[3]) / 2)))) continue; const k = m.size, f = (x: number, z: number, u: number, s: number): number => m.v(x, this.map.height(x, z) + lift, z, 0, 1, 0, u, s / len, cell, col); f(A[0], A[1], u0, a); f(A[2], A[3], u1, a); f(B[2], B[3], u1, b); f(B[0], B[1], u0, b); m.quad(k, k + 1, k + 2, k + 3); }
  }
  private *wear(m: Mesh, paint: Mesh, c: number): Generator<void> {
    const map = this.map, C = map.chunk, [ox, oz] = map.corner(c), own = (x: number, z: number): boolean => x >= ox && x < ox + C && z >= oz && z < oz + C, p = { x: 0, z: 0, tx: 0, tz: 1 }, foot = (x: number, z: number): boolean => { const g = this.surf.at(x, z); return g === G.walk || g === G.plaza; }; let made = 0;
    for (const id of map.around(ox + C / 2, oz + C / 2, C / 2 + 20)) {
      const e = map.edges[id]; if (e.cls === 7) continue; const a = mouth(map, e, 0), b = e.len - mouth(map, e, 1), w = laneW(e), major = isMajor(e), h = e.w / 2, R = (k: number): number => rnd(e.id, k, 71); if (b - a < 3) continue;
      for (const dir of [1, -1]) for (let i = 0; i < lanesOf(e, dir); i++) { const o = laneAt(e, dir, i), g = Math.min(0.78, w * 0.27); for (const s of [-1, 1]) this.ribbon(m, e, a - 1, b + 1, o + s * g, 0.66, D.track, (major ? 0.60 : 0.42) + 0.14 * R(3 + i), 9, own); }
      for (const s of [1, -1]) this.ribbon(m, e, a, b, s * (h - 0.42), 0.84, D.dust, major ? 0.5 : 0.72, 5, own, s > 0 ? 0.99 : 0.01, s > 0 ? 0.01 : 0.99);
      if (R(1) < 0.7) this.ribbon(m, e, a + (b - a) * R(2) * 0.4, b - (b - a) * R(4) * 0.4, major ? h - parkW(e) - w * Math.max(1, e.lf) : (R(5) - 0.5) * 0.8, 0.30, D.join, 0.75, 4, own);
      if (e.walk > 1.7 && (major || e.name === AVENUE)) for (const s of [1, -1]) this.ribbon(paint, e, a, b, s * (h + e.walk * 0.58), 0.4, S.tactile, 1, 1.6, own, 0, 0.25, LIFT[G.walk] + 0.012, foot, WHITE);
      let n = 0; for (let s = a + 2 + R(6) * 6; s < b - 2; s += (major ? 7 : 4.5) + rnd(e.id, n, 72) * (major ? 15 : 10)) {
        const r = (k: number): number => rnd(e.id * 7 + k, n, 73), k = r(0), far = (h - 1.2) * (r(1) * 2 - 1); n++; map.along(e, s, p); const X = p.x - p.tz * far, Z = p.z + p.tx * far, at = (o: number): [number, number] => [p.x - p.tz * o, p.z + p.tx * o]; if (!own(X, Z)) continue; const put = (o: number, t: number, l: number, q: number, cell: number, op: number): void => this.lie(m, ...at(o), p.tx, p.tz, t, l, q, cell, op);
        if (k < 0.15) put(far, 0, 1.2 + r(2) * 2.6, 0.9 + r(3) * 1.4, D.patch, 0.9); else if (k < 0.25) put(far, 0, 1 + r(2) * 2.2, 0.9 + r(3) * 1.2, D.patchOld, 0.7); else if (k < 0.42) put(far * 0.6, (r(4) - 0.5) * 0.5, 4 + r(2) * 3, 3 + r(3) * 1.5, r(5) < 0.5 ? D.sealA : D.sealB, 0.85); else if (k < 0.58) put(far * 0.7, r(4) * 6.3, 3 + r(2) * 2, 3 + r(3) * 2, r(5) < 0.5 ? D.crackA : D.crackB, 0.9);
        else if (k < 0.66) { if (!major) put(far, r(4) * 6.3, 1.8 + r(2) * 1.6, 1.8 + r(3) * 1.6, D.net, 0.8); } else if (k < 0.75) put(parkW(e) ? h - 1.1 : far, r(4) * 0.6, 1.1 + r(2) * 0.8, 0.8 + r(3) * 0.4, D.oil, 0.9); else if (k < 0.88) put(far * 0.8, 0, 0.86, 0.86, r(5) < 0.75 ? D.cover : D.coverSq, 1); else if (!major || r(6) < 0.4) { const o = (r(1) < 0.5 ? 1 : -1) * (h - 0.75 - r(3) * 0.4); put(o, r(4) * 6.3, 2.0 + r(2) * 1.2, 1.7, r(5) < 0.5 ? D.leavesA : D.leavesB, 0.95); }
      }
      for (let s = a + 4 + R(7) * 9, i = 0; s < b - 1; s += 24 + R(20 + i) * 10, i++) for (const q of [1, -1]) { map.along(e, s + q * 1.5, p); const o = q * (h - 0.29), X = p.x - p.tz * o, Z = p.z + p.tx * o; if (own(X, Z)) this.lie(m, X, Z, p.tx, p.tz, 0, 0.62, 0.44, D.drain, 1); }
      if (++made % 4 === 0) yield;
    }
  }

  // ---------------------------------------------------------------- houses

  /** A flat four-sided face with its front towards n, on a sheet of the ground's material. */
  private flat(t: Mesh, P: readonly (readonly [number, number, number])[], n: readonly [number, number, number], sheet: number, c: readonly number[], span = 4): void {
    const [A, B, , D] = P, ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], vz = D[2] - A[2], out = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2], k = t.size;
    for (const q of P) { const u = Math.abs(n[1]) > 0.7 ? q[0] - t.ox : (q[0] - t.ox) * n[2] - (q[2] - t.oz) * n[0], w = Math.abs(n[1]) > 0.7 ? q[2] - t.oz : q[1]; t.v(q[0], q[1], q[2], n[0], n[1], n[2], u / span, w / span, sheet, c); }
    if (out > 0) t.quad(k, k + 1, k + 2, k + 3); else t.quad(k, k + 3, k + 2, k + 1);
  }
  /** A block with a rectangular plan: from a to b along the ground, w wide to each side. */
  private bar(t: Mesh, ax: number, az: number, bx: number, bz: number, w: number, ya: number, yb: number, ha: number, hb: number, sheet: number, c: readonly number[], span = 4): void {
    const l = Math.hypot(bx - ax, bz - az) || 1, nx = (-(bz - az) / l) * w, nz = ((bx - ax) / l) * w, N = [nx / w, 0, nz / w] as const, T = [(bx - ax) / l, 0, (bz - az) / l] as const;
    for (const s of [1, -1]) this.flat(t, [[ax + nx * s, ya, az + nz * s], [bx + nx * s, yb, bz + nz * s], [bx + nx * s, yb + hb, bz + nz * s], [ax + nx * s, ya + ha, az + nz * s]], [N[0] * s, 0, N[2] * s], sheet, c, span);
    this.flat(t, [[ax + nx, ya + ha, az + nz], [bx + nx, yb + hb, bz + nz], [bx - nx, yb + hb, bz - nz], [ax - nx, ya + ha, az - nz]], [0, 1, 0], sheet, c, span);
    for (const [x, z, y, h, s] of [[ax, az, ya, ha, -1], [bx, bz, yb, hb, 1]] as const) this.flat(t, [[x + nx, y, z + nz], [x - nx, y, z - nz], [x - nx, y + h, z - nz], [x + nx, y + h, z + nz]], [T[0] * s, 0, T[2] * s], sheet, c, span);
  }
  /** A ledge round a house: it stands out from every side by that side's own measure. */
  private ledge(t: Mesh, sides: Side[], off: readonly number[], y0: number, y1: number, sheet: number, c: readonly number[]): void {
    const n = sides.length, P = sides.map((q, i): [number, number] => { const j = (i + n - 1) % n, p = sides[j], a = off[i], b = off[j], det = q.nx * p.nz - q.nz * p.nx, m = Math.max(a, b); let x = q.ax + q.nx * a, z = q.az + q.nz * a; if (Math.abs(det) > 0.25) { const A = q.ax * q.nx + q.az * q.nz + a, B = q.ax * p.nx + q.az * p.nz + b; x = (A * p.nz - B * q.nz) / det; z = (q.nx * B - p.nx * A) / det; const d = Math.hypot(x - q.ax, z - q.az), far = m * 1.8 + 0.01; if (d > far) { x = q.ax + ((x - q.ax) * far) / d; z = q.az + ((z - q.az) * far) / d; } } return [x, z]; });
    sides.forEach((q, i) => { const A = P[i], B = P[(i + 1) % n], l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (l < 0.03) return; const nx = (B[1] - A[1]) / l, nz = -(B[0] - A[0]) / l, inn = 0.06, ax = q.ax - q.nx * inn, az = q.az - q.nz * inn, bx = q.bx - q.nx * inn, bz = q.bz - q.nz * inn; this.flat(t, [[A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], y1, B[1]], [A[0], y1, A[1]]], [nx, 0, nz], sheet, c); this.flat(t, [[ax, y0, az], [bx, y0, bz], [B[0], y0, B[1]], [A[0], y0, A[1]]], [0, -1, 0], sheet, c); this.flat(t, [[ax, y1, az], [bx, y1, bz], [B[0], y1, B[1]], [A[0], y1, A[1]]], [0, 1, 0], sheet, c); });
  }

  private house(b: Built, h: House, near: boolean): void {
    const map = this.map, m = b.walls, R = (k: number): number => rnd(h.id, k), [base, y0] = floorOf(map, h), st = style(h), guests = this.venues?.get(h.id);
    if (h.roof === 3) { this.canopy(b, h, base); return; }
    const sides = sidesOf(h, this.surf), gf = guests ? STOREY : st.ground, top = y0 + gf + (h.floors - 1) * 3, para = h.roof === 1 || h.roof === 2 ? 0 : h.floors > 1 ? 0.9 : 0.35, seed = Math.floor(h.seed * 250), lit = Math.floor((0.30 + R(9) * 0.4) * 255);
    /** A piece of a side between two of its bays, o metres before it. */
    const wall = (q: Side, ya: number, yb: number, va: number, vb: number, bays: number, u0: number, u1: number, o: number, set: readonly number[], more: readonly number[], tint: readonly number[]): void => { const X = (u: number): number => q.bx + ((q.ax - q.bx) * u) / bays + q.nx * o, Z = (u: number): number => q.bz + ((q.az - q.bz) * u) / bays + q.nz * o, i = m.w(X(u0), ya, Z(u0), q.nx, 0, q.nz, u0, va, set, more, tint); m.w(X(u1), ya, Z(u1), q.nx, 0, q.nz, u1, va, set, more, tint); m.w(X(u1), yb, Z(u1), q.nx, 0, q.nz, u1, vb, set, more, tint); m.w(X(u0), yb, Z(u0), q.nx, 0, q.nz, u0, vb, set, more, tint); m.quad(i, i + 1, i + 2, i + 3); };
    const dull = R(24) < 0.3 ? Math.floor(R(29) * sides.length) : -1; // the side with no windows, where the next house was to stand
    let shopNo = 0, entrance = false; const long = Math.max(...sides.map((q) => q.l)), out = sides.map(() => 0), trim = [st.tint[0] * 0.82, st.tint[1] * 0.82, st.tint[2] * 0.82], flush = st.flush, up = flush ? top + para : top, most = sides.map((q) => (near && h.inner ? reachOf(q, this.surf) : 3));
    for (const [no, q] of sides.entries()) {
      const bays = Math.max(1, Math.round(q.l / 3.2)), blank = q.l < 1.9 || (no === dull && !q.street && h.inner && h.use < 3), Bn = q.l < 1.9 ? q.l / 3.2 : bays, main = q.street || q.l > long * 0.7;
      if (base < y0 - 0.05) wall(q, base - 0.6, y0, 0.0, 0.1, Bn, 0, Bn, 0, FOUR(st.foot), [bays, seed, 0, 0], st.tint);
      // the street's level
      const shops = q.street && st.shops && q.l > 2.6, door = q.street && !shops && !entrance && q.l > 4 && !blank && st.low[0] !== F.arch, set = blank ? FOUR(st.foot) : shops ? st.front : st.low, kinds = h.shops.length ? h.shops : DEFAULT, kind = kinds[shopNo % kinds.length], room = shops ? 1 + ROOM[kind] : 0, low = (u0: number, u1: number, S: readonly number[]): void => wall(q, y0, y0 + gf, 0, 1, Bn, u0, u1, 0, S, [bays, seed, room, lit], shops ? WHITE : st.tint);
      const V = guests && near ? guests.filter((v) => Math.abs(v.ax - q.ax) + Math.abs(v.az - q.az) + Math.abs(v.bx - q.bx) + Math.abs(v.bz - q.bz) < 0.01).sort((a, c) => a.from - c.from) : null;
      if (V?.length) { // a venue brings a front of its own (venueview.ts); what is left beside it is a shop, or plain wall
        let s0 = 0; for (const s1 of [...V.map((v) => v.from), q.l]) { const l = s1 - s0; if (l > 0.05) { const P = (s: number): [number, number] => [q.bx + ((q.ax - q.bx) * s) / q.l, q.bz + ((q.az - q.bz) * s) / q.l], [bx, bz] = P(s0), [ax, az] = P(s1), n = Math.max(1, Math.round(l / 3.2)), part: Side = { ...q, ax, az, bx, bz, l }; if (l < 2.4) wall(part, y0, y0 + gf, 0, gf / 3, l / 3.2, 0, l / 3.2, 0, FOUR(st.plain), [1, seed, 0, 0], st.tint); else { wall(part, y0, y0 + 3.7, 0, 1, n, 0, n, 0, set, [n, seed, room, lit], WHITE); wall(part, y0 + 3.7, y0 + gf, 0, (gf - 3.7) / 3, n, 0, n, 0, FOUR(st.plain), [1, seed, 0, 0], st.tint); this.sign(b, part, 0, 1, y0 + 3.02, y0 + 3.66, kind, Math.floor(R(40) * 2), R(60), most[no]); } } s0 = V.find((v) => v.from === s1)?.to ?? s1; }
      } else if (door) { entrance = true; const e = Math.floor(bays / 2); if (e > 0) low(0, e, set); low(e, e + 1, FOUR(F.entrance)); if (e + 1 < bays) low(e + 1, bays, set); if (near && most[no] > 0.5) this.porch(b, q, bays, e, y0, trim, R(15), most[no]); } else low(0, Bn, set);
      if (V?.length) shopNo += 1; else if (shops && near) { for (let i = 0; i < bays; i += 2) { const last = i + 3 > bays ? bays : i + 2; this.sign(b, q, i / bays, last / bays, y0 + gf * 0.815, y0 + gf * 0.99, kinds[shopNo++ % kinds.length], Math.floor(R(40 + i + shopNo) * 2), R(60 + i + shopNo), most[no]); if (last === bays) break; } } else if (shops) shopNo += Math.ceil(bays / 2);
      const jut0 = near && h.floors > 2 && !blank && main && q.l > 3 ? Math.min(most[no], q.street ? st.jut : st.jut * 0.6) : 0, jut = jut0 < 0.25 ? 0 : jut0;
      if (h.floors > 1) {
        const face = blank ? FOUR(st.plain) : main ? st.face : st.side, more = [bays, seed, 0, lit], y = y0 + gf; if (!jut) wall(q, y, top, 0, h.floors - 1, Bn, 0, Bn, 0, face, more, st.tint); else {
          // bays without a balcony stand out over the pavement, those with one stay behind
          const open = (i: number): boolean => DOORS.has(face[Math.min(i, bays - 1 - i) % 4]); out[no] = jut; for (let i = 0; i < bays; ) { let e = i + 1; const f = open(i); while (e < bays && open(e) === f) e++; if (f) wall(q, y, top, 0, h.floors - 1, bays, i, e, 0, face, more, st.tint); else { const g = (u: number, o: number, yy: number): readonly [number, number, number] => [q.bx + ((q.ax - q.bx) * u) / bays + q.nx * o, yy, q.bz + ((q.az - q.bz) * u) / bays + q.nz * o]; wall(q, y, up, 0, h.floors - 1 + (up - top) / 3, bays, i, e, jut, face, more, st.tint); this.flat(b.trim, [g(i, 0, y), g(e, 0, y), g(e, jut, y), g(i, jut, y)], [0, -1, 0], S.render, trim); const tx = (q.ax - q.bx) / q.l, tz = (q.az - q.bz) / q.l; for (const [u, s] of [[i, -1], [e, 1]] as const) { const A = g(u, s < 0 ? 0 : jut, 0), B = g(u, s < 0 ? jut : 0, 0), w = jut / 3.2, S4 = FOUR(st.plain), k = m.w(A[0], y, A[2], tx * s, 0, tz * s, 0, 0, S4, [1, seed, 0, 0], st.tint); m.w(B[0], y, B[2], tx * s, 0, tz * s, w, 0, S4, [1, seed, 0, 0], st.tint); m.w(B[0], up, B[2], tx * s, 0, tz * s, w, (up - y) / 3, S4, [1, seed, 0, 0], st.tint); m.w(A[0], up, A[2], tx * s, 0, tz * s, 0, (up - y) / 3, S4, [1, seed, 0, 0], st.tint); m.quad(k, k + 1, k + 2, k + 3); } } i = e; }
        }
      }
      if (para) { wall(q, top, top + para, 0, 0.3, Bn, 0, Bn, 0, FOUR(st.plain), [bays, seed, 0, 0], st.tint); }
      if (near && st.balcony && h.floors > 2 && !blank && main && q.l > 3) this.balconies(b, h, q, bays, y0 + gf, st, seed, most[no]);
    }
    // the edge of the roof: an eave of concrete, or a thin sheet of metal over the parapet
    if (near && para) { if (flush) this.ledge(b.trim, sides, out.map((v) => v + 0.07), up, up + 0.07, S.render, METAL); else { this.ledge(b.trim, sides, out.map((v, i) => v + Math.min(h.floors > 2 ? st.eave : 0.2, Math.max(0.03, most[i] - v))), top - 0.02, top + 0.16, S.render, trim); this.ledge(b.trim, sides, out.map(() => 0.08), top + para, top + para + 0.08, S.render, trim); } }
    // roof
    const ring = new Float32Array(h.x.length * 2); h.x.forEach((x, i) => { ring[i * 2] = x; ring[i * 2 + 1] = h.z[i]; });
    if (h.roof === 2) this.mosque(b, h, sides, top); else if (h.roof === 1) this.hip(b, h, sides, top, Math.max(0.05, Math.min(0.55, ...most))); else {
      const { pts, tri } = cut([ring]), g = b.ground, k = g.size; for (let i = 0; i < pts.length; i += 2) g.v(pts[i], top + 0.02, pts[i + 1], 0, 1, 0, (pts[i] - g.ox) / 5, -(pts[i + 1] - g.oz) / 5, S.bitumen); for (let i = 0; i < tri.length; i += 3) { const A = tri[i], B = tri[i + 1], D = tri[i + 2], o = (pts[B * 2] - pts[A * 2]) * (pts[D * 2 + 1] - pts[A * 2 + 1]) - (pts[D * 2] - pts[A * 2]) * (pts[B * 2 + 1] - pts[A * 2 + 1]); if (o > 0) g.tri(k + A, k + D, k + B); else g.tri(k + A, k + B, k + D); }
      if (h.floors > 3 && h.r > 7 && h.inner) { // the top of the stairs, square to the house and well inside its edge
        const q = sides.reduce((a, c) => (c.l > a.l ? c : a)), a = Math.atan2(q.bz - q.az, q.bx - q.ax), at = this.spot(h, 2.1, 1.7, a, R(5)); if (at) { const y = top + 2.6; this.box(m, at[0], top, at[1], 2.1, 2.6, 1.7, a, st); if (near) { const u = Math.cos(a), v = Math.sin(a); this.bar(b.trim, at[0] - u * 2.3, at[1] - v * 2.3, at[0] + u * 2.3, at[1] + v * 2.3, 1.9, y - 0.02, y - 0.02, 0.16, 0.16, S.render, trim); } }
      }
      // solar water heaters look south, dishes to the satellite, coolers stand where there is room
      if (near && h.inner && h.floors > 2 && h.r > 6) { const n = 1 + Math.floor(R(70) * 4); for (let i = 0; i < n; i++) { const a = R(71 + i) * 6.283, d = Math.min(h.r * 0.45, 3.2 + R(76 + i) * 3), x = h.cx + Math.cos(a) * d, z = h.cz + Math.sin(a) * d, k = R(81 + i); if (!inRing(h, x, z) || Math.min(...h.x.map((hx, j) => Math.hypot(hx - x, h.z[j] - z))) < 1.4) continue; b.things.push({ kind: k < 0.5 ? 'tank' : k < 0.8 ? 'dish' : 'cooler', x, y: top + 0.02, z, a: k < 0.8 ? 0.15 - R(86) * 0.3 : a }); } }
    }
  }
  /** Room on a roof for something of that size, near its middle if it can be. */
  private spot(h: House, hx: number, hz: number, a: number, r: number): [number, number] | null {
    const c = Math.cos(a), s = Math.sin(a), fits = (x: number, z: number): boolean => { for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 1], [0, -1], [1, 0], [-1, 0]]) { const X = p * (hx + 1), Z = q * (hz + 1); if (!inRing(h, x + X * c - Z * s, z + X * s + Z * c)) return false; } return true; };
    for (let i = 0; i < 26; i++) { const t = r * 6.28 + i * 2.4, d = i ? Math.sqrt(i / 26) * h.r * 0.8 : 0, x = h.cx + Math.cos(t) * d, z = h.cz + Math.sin(t) * d; if (fits(x, z)) return [x, z]; } return null;
  }
  private box(m: Mesh, x: number, y: number, z: number, hx: number, hy: number, hz: number, a: number, st: Style): void {
    const c = Math.cos(a), s = Math.sin(a), P = (p: number, q: number): [number, number] => [x + p * c - q * s, z + p * s + q * c], K = [P(-hx, -hz), P(hx, -hz), P(hx, hz), P(-hx, hz)], more = [1, 0, 0, 0];
    for (let i = 0; i < 4; i++) { const [ax, az] = K[i], [bx, bz] = K[(i + 1) % 4], l = Math.hypot(bx - ax, bz - az), nx = (bz - az) / l, nz = -(bx - ax) / l, k = m.w(bx, y, bz, nx, 0, nz, 0, 0, FOUR(st.plain), more, st.tint); m.w(ax, y, az, nx, 0, nz, l / 3.2, 0, FOUR(st.plain), more, st.tint); m.w(ax, y + hy, az, nx, 0, nz, l / 3.2, hy / 3, FOUR(st.plain), more, st.tint); m.w(bx, y + hy, bz, nx, 0, nz, 0, hy / 3, FOUR(st.plain), more, st.tint); m.quad(k, k + 1, k + 2, k + 3); }
    const k = m.size; for (const [px, pz] of K) m.w(px, y + hy, pz, 0, 1, 0, 0.1, 0.5, FOUR(st.plain), more, [0.6, 0.6, 0.6]); m.quad(k, k + 3, k + 2, k + 1);
  }
  /** The way in: a step, a slab over the door on two thin posts or hung from the wall. */
  private porch(b: Built, q: Side, bays: number, e: number, y0: number, c: readonly number[], r: number, most: number): void {
    const P = (u: number, o: number): [number, number] => [q.bx + ((q.ax - q.bx) * u) / bays + q.nx * o, q.bz + ((q.az - q.bz) * u) / bays + q.nz * o], t = b.trim, g = this.map.height(...P(e + 0.5, 0.6)) - 0.1, d = Math.min(1.05 + r * 0.5, most), [ax, az] = P(e + 0.08, d / 2), [bx, bz] = P(e + 0.92, d / 2), dark = r > 0.45 ? c : METAL;
    this.bar(t, ax, az, bx, bz, d / 2, y0 + 2.70, y0 + 2.70, r > 0.45 ? 0.16 : 0.08, r > 0.45 ? 0.16 : 0.08, S.render, dark); this.flat(t, [[...P(e + 0.08, 0), 0], [...P(e + 0.92, 0), 0], [...P(e + 0.92, d), 0], [...P(e + 0.08, d), 0]].map(([x, z]) => [x, y0 + 2.70, z] as const), [0, -1, 0], S.render, dark);
    if (y0 + 0.02 > g) { const [sx, sz] = P(e + 0.12, 0.5), [ex, ez] = P(e + 0.88, 0.5); this.bar(t, sx, sz, ex, ez, 0.5, g, g, y0 + 0.02 - g, y0 + 0.02 - g, S.granite, [0.8, 0.8, 0.8], 3.2); if (y0 - g > 0.3 && most > 1.3) { const [ox, oz] = P(e + 0.12, 1.15), [ux, uz] = P(e + 0.88, 1.15); this.bar(t, ox, oz, ux, uz, 0.16, g, g, (y0 - g) / 2, (y0 - g) / 2, S.granite, [0.8, 0.8, 0.8], 3.2); } }
    if (r > 0.75) for (const u of [e + 0.12, e + 0.88]) { const [x, z] = P(u, d - 0.12), [X, Z] = P(u + 0.03, d - 0.12); this.bar(t, x, z, X, Z, 0.05, g, g, y0 + 2.70 - g, y0 + 2.70 - g, S.render, METAL); }
  }
  /** A garden's front: a wall with a railing, a hedge behind a kerb, a stone wall, or mesh between posts. */
  private fence(b: Built, f: Fence): void {
    const t = b.trim, H = (x: number, z: number): number => this.map.height(x, z) + 0.05, r = rnd(f.seed, 1, 64), n = f.x.length - 1, wallC = PLASTER[Math.floor(r * PLASTER.length)].map((v) => v * 0.8), set = FOUR(f.seed % 3 ? F.railBars : F.railWhite);
    const rail = (ax: number, az: number, bx: number, bz: number, ya: number, yb: number, hi: number, tile: readonly number[]): void => { const l = Math.hypot(bx - ax, bz - az), nx = (bz - az) / l, nz = -(bx - ax) / l, m = b.rails, u = l / 3.2, v0 = 0.055, v1 = 0.357, k = m.w(bx, ya + (yb - ya), bz, nx, 0, nz, 0, v0, tile, [200, 1, 0, 0], WHITE); m.w(ax, ya, az, nx, 0, nz, u, v0, tile, [200, 1, 0, 0], WHITE); m.w(ax, ya + hi, az, nx, 0, nz, u, v1, tile, [200, 1, 0, 0], WHITE); m.w(bx, yb + hi, bz, nx, 0, nz, 0, v1, tile, [200, 1, 0, 0], WHITE); m.quad(k, k + 1, k + 2, k + 3); };
    for (let i = 0; i < n; i++) {
      const [ax, az, bx, bz] = [f.x[i], f.z[i], f.x[i + 1], f.z[i + 1]], l = Math.hypot(bx - ax, bz - az); if (l < 0.1) continue; const ya = H(ax, az), yb = H(bx, bz);
      if (f.kind === 0) { this.bar(t, ax, az, bx, bz, 0.10, ya - 0.15, yb - 0.15, 0.60, 0.60, S.render, wallC); this.bar(t, ax, az, bx, bz, 0.14, ya + 0.45, yb + 0.45, 0.05, 0.05, S.render, STONE); rail(ax, az, bx, bz, ya + 0.50, yb + 0.50, 0.78, set); }
      else if (f.kind === 2) { const hi = f.side ? 0.85 : 1.5; this.bar(t, ax, az, bx, bz, 0.13, ya - 0.15, yb - 0.15, hi, hi, S.cobble, [1.35, 1.3, 1.2], 1.6); this.bar(t, ax, az, bx, bz, 0.18, ya + hi - 0.15, yb + hi - 0.15, 0.07, 0.07, S.render, STONE); }
      else if (f.kind === 3) { rail(ax, az, bx, bz, ya + 0.1, yb + 0.1, 1.75, FOUR(F.railBars)); const m = Math.ceil(l / 3); for (let k = 0; k < m; k++) { const x = ax + ((bx - ax) * k) / m, z = az + ((bz - az) * k) / m; this.bar(t, x, z, x + (bx - ax) / l * 0.07, z + (bz - az) / l * 0.07, 0.035, H(x, z) - 0.1, H(x, z) - 0.1, 2.0, 2.0, S.render, METAL); } }
      else this.hedge(t, ax, az, bx, bz, f.side, f.seed + i);
    }
    if (f.kind === 0 || f.kind === 2) for (const i of [0, n]) { const j = i ? n - 1 : 1, x = f.x[i], z = f.z[i], l = Math.hypot(f.x[j] - x, f.z[j] - z) || 1, ux = ((f.x[j] - x) / l) * 0.32, uz = ((f.z[j] - z) / l) * 0.32, y = H(x, z) - 0.15, hi = f.kind ? 1.25 : 1.5; if (f.side) { this.bar(t, x, z, x + ux, z + uz, 0.17, y, y, hi, hi, f.kind ? S.cobble : S.render, f.kind ? [1.35, 1.3, 1.2] : wallC, f.kind ? 1.6 : 4); this.bar(t, x - ux * 0.14, z - uz * 0.14, x + ux * 1.14, z + uz * 1.14, 0.22, y + hi, y + hi, 0.07, 0.07, S.render, STONE); } }
  }
  /** Clipped box or laurel: a rounded, uneven body of leaves a pace deep. */
  private hedge(t: Mesh, ax: number, az: number, bx: number, bz: number, side: number, seed: number): void {
    const l = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / l, tz = (bz - az) / l, sx = tz * (side || 1), sz = -tx * (side || 1), n = Math.max(1, Math.round(l / 0.8)), PROF = [[0.02, 0, 1, 0], [-0.02, 0.55, 1, 0.1], [0.08, 0.86, 0.6, 0.8], [0.34, 0.95, 0, 1], [0.60, 0.86, -0.6, 0.8], [0.70, 0.5, -1, 0.1], [0.66, 0, -1, 0]] as const, k = t.size, g = 0.75 + 0.35 * rnd(seed, 2), C = [g * 0.95, g, g * 0.9]; // before, height, which way it looks
    for (let i = 0; i <= n; i++) { const x = ax + tx * ((l * i) / n), z = az + tz * ((l * i) / n), y = this.map.height(x, z) + 0.05, end = i === 0 || i === n ? 0.10 : 0; let v = 0; PROF.forEach(([o, h, no, ny], j) => { const e = 0.07 * (rnd(seed, i, j) - 0.5), O = o + e + (o < 0.34 ? end : -end), hh = h ? h + 0.09 * (rnd(seed, i, j + 9) - 0.5) - end * 0.6 : 0, d = Math.hypot(no, ny); if (j) v += Math.hypot(o - PROF[j - 1][0], h - PROF[j - 1][1]); t.v(x - sx * O, y + hh, z - sz * O, (sx * no) / d, ny / d, (sz * no) / d, (l * i) / n / 1.6 + seed * 0.37, v / 1.6, S.hedge, C); }); }
    const m = PROF.length, turn = tz * sx - tx * sz > 0; for (let i = 0; i < n; i++) for (let j = 0; j + 1 < m; j++) { const a = k + i * m + j; if (turn) t.quad(a, a + 1, a + m + 1, a + m); else t.quad(a, a + m, a + m + 1, a + 1); } for (const i of [0, n]) for (let j = 1; j + 1 < m; j++) { const a = k + i * m; t.tri(a, a + j, a + j + 1); t.tri(a, a + j + 1, a + j); }
  }
  /** Balconies stand before the bays with a door: a slab, a front and two sides. */
  private balconies(b: Built, h: House, q: { ax: number; az: number; bx: number; bz: number; nx: number; nz: number; l: number }, bays: number, y: number, st: Style, seed: number, most: number): void {
    const dx = (q.ax - q.bx) / bays, dz = (q.az - q.bz) / bays, deep = 1.15 + rnd(h.id, 3) * 0.35, d = most >= deep ? deep : most > 0.6 ? most : Math.max(0.06, Math.min(0.2, most)) /* a railing before the door */, has = (i: number): boolean => { const col = Math.min(i, bays - 1 - i); return i >= 0 && i < bays && DOORS.has(st.face[col % 4]); };
    for (let i = 0; i < bays; i++) {
      if (!has(i) || has(i - 1)) continue; let e = i; while (has(e + 1)) e++; const n = e - i + 1, X = (u: number, o: number): number => q.bx + dx * u + q.nx * o, Z = (u: number, o: number): number => q.bz + dz * u + q.nz * o, a = i + 0.04, z = e + 0.96, more = [n, seed, 0, 0], set = FOUR(st.balcony), w = Math.hypot(dx, dz) * (z - a), tx = dx / Math.hypot(dx, dz), tz = dz / Math.hypot(dx, dz);
      for (let f = 0; f < h.floors - 1; f++) {
        const y0 = y + f * 3 + 0.02, y1 = y0 + 1.07, r = b.rails; let k = r.w(X(a, d), y0, Z(a, d), q.nx, 0, q.nz, 0, 0, set, more, st.tint); r.w(X(z, d), y0, Z(z, d), q.nx, 0, q.nz, n, 0, set, more, st.tint); r.w(X(z, d), y1, Z(z, d), q.nx, 0, q.nz, n, 0.357, set, more, st.tint); r.w(X(a, d), y1, Z(a, d), q.nx, 0, q.nz, 0, 0.357, set, more, st.tint); r.quad(k, k + 1, k + 2, k + 3);
        for (const [u, s] of [[a, -1], [z, 1]] as const) { k = r.w(X(u, 0), y0, Z(u, 0), tx * s, 0, tz * s, 0, 0, set, more, st.tint); r.w(X(u, d), y0, Z(u, d), tx * s, 0, tz * s, d / 3.2, 0, set, more, st.tint); r.w(X(u, d), y1, Z(u, d), tx * s, 0, tz * s, d / 3.2, 0.357, set, more, st.tint); r.w(X(u, 0), y1, Z(u, 0), tx * s, 0, tz * s, 0, 0.357, set, more, st.tint); r.quad(k, k + 1, k + 2, k + 3); }
        const t = b.trim, c = [st.tint[0] * 0.8, st.tint[1] * 0.8, st.tint[2] * 0.8]; for (const [yy, ny] of [[y0 - 0.06, -1], [y0 + 0.05, 1]] as const) { k = t.v(X(a, 0), yy, Z(a, 0), 0, ny, 0, 0, 0, S.render, c); t.v(X(z, 0), yy, Z(z, 0), 0, ny, 0, w / 4, 0, S.render, c); t.v(X(z, d), yy, Z(z, d), 0, ny, 0, w / 4, d / 4, S.render, c); t.v(X(a, d), yy, Z(a, d), 0, ny, 0, 0, d / 4, S.render, c); if (ny > 0) t.quad(k, k + 3, k + 2, k + 1); else t.quad(k, k + 1, k + 2, k + 3); }
      }
    }
  }
  /** A shop's sign, and an awning over some. */
  private sign(b: Built, q: { ax: number; az: number; bx: number; bz: number; nx: number; nz: number; l: number }, u0: number, u1: number, y0: number, y1: number, kind: number, which: number, r: number, most = 3): void {
    const w = (u1 - u0) * q.l, H = y1 - y0, len = Math.min(w - 0.2, H * 8), mid = (u0 + u1) / 2, a = mid - len / 2 / q.l, z = mid + len / 2 / q.l, o = 0.14, P = (u: number, d: number): [number, number] => [q.bx + (q.ax - q.bx) * u + q.nx * d, q.bz + (q.az - q.bz) * u + q.nz * d], m = b.signs, sx = which * 0.5, row = kind, ty = (v: number): number => 1 - (row + 1 - v) / 20, tx = (q.ax - q.bx) / q.l, tz = (q.az - q.bz) / q.l;
    const back = [sx + 0.012, ty(0.5)] as const, face = (p: [number, number][], ys: number[], n: [number, number, number], uv: (readonly [number, number])[]): void => { const k = m.size; p.forEach(([x, zz], i) => m.v(x, ys[i], zz, n[0], n[1], n[2], uv[i][0], uv[i][1], 0)); m.quad(k, k + 1, k + 2, k + 3); };
    face([P(a, o), P(z, o), P(z, o), P(a, o)], [y0, y0, y1, y1], [q.nx, 0, q.nz], [[sx, ty(0)], [sx + 0.5, ty(0)], [sx + 0.5, ty(1)], [sx, ty(1)]]); face([P(a, 0), P(a, o), P(a, o), P(a, 0)], [y0, y0, y1, y1], [-tx, 0, -tz], [back, back, back, back]); face([P(z, o), P(z, 0), P(z, 0), P(z, o)], [y0, y0, y1, y1], [tx, 0, tz], [back, back, back, back]); face([P(a, 0), P(z, 0), P(z, o), P(a, o)], [y0, y0, y0, y0], [0, -1, 0], [back, back, back, back]);
    if (!(kind === 0 || kind === 1 || kind === 2 || kind === 8 || kind === 15) || r > 0.7 || w < 3 || most < 0.7) return; const t = b.trim, n = Math.round(w / 0.42), out = Math.min(1.5, most), ya = y0 - 0.05, yb = y0 - 0.62, col = AWN[Math.floor(r * 97) % AWN.length], nl = Math.hypot(out, ya - yb), ny = out / nl, nh = (ya - yb) / nl;
    for (let i = 0; i < n; i++) { const g = u0 + ((i + 0.0) / n) * (u1 - u0), e = u0 + ((i + 1) / n) * (u1 - u0), c = i % 2 ? [1.5, 1.45, 1.35] : col, k = t.size, [x0, z0] = P(g, 0.02), [x1, z1] = P(e, 0.02), [x2, z2] = P(e, out), [x3, z3] = P(g, out); for (const s of [1, -1]) { t.v(x0, ya, z0, q.nx * nh * s, ny * s, q.nz * nh * s, 0, 0, S.concrete, c); t.v(x1, ya, z1, q.nx * nh * s, ny * s, q.nz * nh * s, 0.1, 0, S.concrete, c); t.v(x2, yb, z2, q.nx * nh * s, ny * s, q.nz * nh * s, 0.1, 0.3, S.concrete, c); t.v(x3, yb, z3, q.nx * nh * s, ny * s, q.nz * nh * s, 0, 0.3, S.concrete, c); } t.quad(k, k + 3, k + 2, k + 1); t.quad(k + 4, k + 5, k + 6, k + 7); const v = t.size; t.v(x3, yb, z3, q.nx, 0, q.nz, 0, 0, S.concrete, c); t.v(x2, yb, z2, q.nx, 0, q.nz, 0.1, 0, S.concrete, c); t.v(x2, yb - 0.24, z2, q.nx, 0, q.nz, 0.1, 0.1, S.concrete, c); t.v(x3, yb - 0.24, z3, q.nx, 0, q.nz, 0, 0.1, S.concrete, c); t.quad(v, v + 3, v + 2, v + 1); }
  }
  /** A hipped roof with tiles: the outline drawn together towards a ridge along the longer side. */
  private hip(b: Built, h: House, sides: { ax: number; az: number; bx: number; bz: number; nx: number; nz: number; l: number }[], y: number, o: number): void {
    const L = sides.reduce((p, q) => (q.l > p.l ? q : p)), tx = (L.bx - L.ax) / L.l, tz = (L.bz - L.az) / L.l; let a0 = 1e9, a1 = -1e9, w0 = 1e9, w1 = -1e9; h.x.forEach((x, i) => { const a = (x - h.cx) * tx + (h.z[i] - h.cz) * tz, w = -(x - h.cx) * tz + (h.z[i] - h.cz) * tx; a0 = Math.min(a0, a); a1 = Math.max(a1, a); w0 = Math.min(w0, w); w1 = Math.max(w1, w); });
    const over = (e: number): boolean => [[a0 - e, w0 - e], [a1 + e, w0 - e], [a1 + e, w1 + e], [a0 - e, w1 + e]].some(([a, w]) => this.surf.at(h.cx + tx * a - tz * w, h.cz + tz * a + tx * w) === G.road); while (o > -0.6 && over(o)) o -= 0.1; // the roof is a rectangle, the house not always
    a0 -= o; a1 += o; w0 -= o; w1 += o; const half = (w1 - w0) / 2, rise = Math.min(3.6, half * 0.52), mid = (w0 + w1) / 2, r0 = Math.min((a0 + a1) / 2 - 0.01, a0 + half), r1 = Math.max((a0 + a1) / 2 + 0.01, a1 - half), g = b.ground, P = (a: number, w: number): [number, number] => [h.cx + tx * a - tz * w, h.cz + tz * a + tx * w], ye = y - 0.06;
    const face = (pts: [number, number, number][]): void => { const q = pts.map(([a, w, e]) => { const [X, Z] = P(a, w); return [X, ye + e, Z]; }), u = [q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]], v = [q[q.length - 1][0] - q[0][0], q[q.length - 1][1] - q[0][1], q[q.length - 1][2] - q[0][2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(n[0], n[1], n[2]); n = n.map((k) => k / l); const flip = n[1] < 0; if (flip) n = n.map((k) => -k); const T = [n[2], 0, -n[0]], tl = Math.hypot(T[0], T[2]) || 1, k = g.size, sl = Math.hypot(n[0], n[2]) || 1; for (const p of q) { const along = (p[0] * T[0] + p[2] * T[2]) / tl, up = (p[1] - ye) / sl; g.v(p[0], p[1], p[2], n[0], n[1], n[2], along / 3.2, up / 3.2, S.tiles); } for (let i = 1; i + 1 < q.length; i++) if (flip) g.tri(k, k + i + 1, k + i); else g.tri(k, k + i, k + i + 1); };
    face([[a0, w0, 0], [a1, w0, 0], [r1, mid, rise], [r0, mid, rise]]); face([[a1, w1, 0], [a0, w1, 0], [r0, mid, rise], [r1, mid, rise]]); face([[a0, w1, 0], [a0, w0, 0], [r0, mid, rise]]); face([[a1, w0, 0], [a1, w1, 0], [r1, mid, rise]]);
    const t = b.trim, k = t.size; for (const [a, w] of [[a0, w0], [a1, w0], [a1, w1], [a0, w1]]) { const [X, Z] = P(a, w); t.v(X, ye - 0.02, Z, 0, -1, 0, a / 4, w / 4, S.concrete, [0.9, 0.88, 0.82]); } t.quad(k, k + 1, k + 2, k + 3); t.quad(k, k + 3, k + 2, k + 1);
  }
  /** Domes and minarets, seen over the roofs. */
  private mosque(b: Built, h: House, sides: { ax: number; az: number; bx: number; bz: number; nx: number; nz: number; l: number }[], y: number): void {
    const { pts, tri } = cut([Float32Array.from(Array.from(h.x).flatMap((x, i) => [x, h.z[i]]))]), g = b.ground, k0 = g.size; for (let i = 0; i < pts.length; i += 2) g.v(pts[i], y, pts[i + 1], 0, 1, 0, pts[i] / 5, -pts[i + 1] / 5, S.bitumen, [0.62, 0.68, 0.74]); for (let i = 0; i < tri.length; i += 3) g.tri(k0 + tri[i], k0 + tri[i + 2], k0 + tri[i + 1]); for (let i = 0; i < tri.length; i += 3) g.tri(k0 + tri[i], k0 + tri[i + 1], k0 + tri[i + 2]);
    let inR = 1e9; for (const q of sides) inR = Math.min(inR, Math.abs((h.cx - q.ax) * q.nx + (h.cz - q.az) * q.nz)); const R = Math.max(2.2, Math.min(9, inR * 0.86)), lead = [0.55, 0.62, 0.70], m = b.walls, stone = [1, 0.98, 0.94];
    const turn = (x: number, z: number, prof: [number, number][], n: number, sheet: number, c: readonly number[]): void => { const k = g.size; prof.forEach(([r, yy], j) => { const p = prof[Math.max(0, j - 1)], q = prof[Math.min(prof.length - 1, j + 1)], dr = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dr, dy) || 1; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; g.v(x + Math.cos(a) * r, yy, z + Math.sin(a) * r, (Math.cos(a) * dy) / l, -dr / l, (Math.sin(a) * dy) / l, (i / n) * 8, yy / 4, sheet, c); } }); for (let j = 0; j + 1 < prof.length; j++) for (let i = 0; i < n; i++) { const a = k + j * (n + 1) + i; g.quad(a, a + n + 1, a + n + 2, a + 1); } };
    turn(h.cx, h.cz, [[R * 1.02, y], [R * 1.02, y + R * 0.32], [R * 1.06, y + R * 0.34]], 24, S.concrete, stone); turn(h.cx, h.cz, Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * (Math.PI / 2); return [Math.max(0.02, Math.cos(a) * R), y + R * 0.34 + Math.sin(a) * R * 0.86] as [number, number]; }), 24, S.bitumen, lead); turn(h.cx, h.cz, [[0.10, y + R * 1.18], [0.10, y + R * 1.18 + 1.1], [0.01, y + R * 1.18 + 1.4]], 6, S.paint, [0.9, 0.72, 0.3]);
    const q = sides.reduce((p, s) => (s.l > p.l ? s : p)), H = y + Math.max(16, R * 3.2), mx = q.ax + q.nx * -0.2, mz = q.az + q.nz * -0.2; turn(mx, mz, [[1.05, y - 9], [1.05, y + 1.5], [0.72, y + 3], [0.66, H - 7], [1.15, H - 6.4], [1.15, H - 5.4], [0.58, H - 5.4], [0.56, H]], 14, S.concrete, stone); turn(mx, mz, [[0.72, H], [0.03, H + 5]], 14, S.bitumen, lead);
  }
  /** A roof on posts: stations' platforms, petrol stations. */
  private canopy(b: Built, h: House, y: number): void {
    const { pts, tri } = cut([Float32Array.from(Array.from(h.x).flatMap((x, i) => [x, h.z[i]]))]), g = b.trim, H = y + 4.6; for (const [dy, ny] of [[0, -1], [0.35, 1]] as const) { const k = g.size; for (let i = 0; i < pts.length; i += 2) g.v(pts[i], H + dy, pts[i + 1], 0, ny, 0, pts[i] / 5, pts[i + 1] / 5, S.concrete, [1.2, 1.2, 1.2]); for (let i = 0; i < tri.length; i += 3) { const A = tri[i], B = tri[i + 1], D = tri[i + 2], o = (pts[B * 2] - pts[A * 2]) * (pts[D * 2 + 1] - pts[A * 2 + 1]) - (pts[D * 2] - pts[A * 2]) * (pts[B * 2 + 1] - pts[A * 2 + 1]); if (o > 0 === ny > 0) g.tri(k + A, k + D, k + B); else g.tri(k + A, k + B, k + D); } }
    for (let i = 0, n = h.x.length; i < n; i++) { const j = (i + 1) % n, k = g.size; for (const [x, z, yy] of [[h.x[i], h.z[i], H], [h.x[j], h.z[j], H], [h.x[j], h.z[j], H + 0.35], [h.x[i], h.z[i], H + 0.35]]) g.v(x, yy, z, x - h.cx, 0, z - h.cz, 0, 0, S.concrete, [1.2, 1.2, 1.2]); g.quad(k, k + 1, k + 2, k + 3); g.quad(k, k + 3, k + 2, k + 1); }
  }
}

const inRing = (h: House, x: number, z: number): boolean => { let c = false; for (let i = 0, j = h.x.length - 1; i < h.x.length; j = i++) if (h.z[i] > z !== h.z[j] > z && x < ((h.x[j] - h.x[i]) * (z - h.z[i])) / (h.z[j] - h.z[i]) + h.x[i]) c = !c; return c; };

// ------------------------------------------------------------------ how a house is dressed

interface Side { ax: number; az: number; bx: number; bz: number; nx: number; nz: number; l: number; street: boolean }
const METAL = [0.16, 0.16, 0.17], STONE = [0.78, 0.76, 0.72];
interface Style { /** How far the bays without a balcony stand out over the street, and the roof's edge beyond them. */ jut: number; eave: number; /** The front runs up to the edge of the roof. */ flush: boolean; face: readonly number[]; side: readonly number[]; front: readonly number[]; low: readonly number[]; plain: number; foot: number; balcony: number; shops: boolean; ground: number; tint: readonly number[] }
const DOORS: ReadonlySet<number> = new Set([F.door, F.stoneW, F.wood, F.travertD]);
const four = new Map<number, readonly number[]>(); const FOUR = (t: number): readonly number[] => { let a = four.get(t); if (!a) four.set(t, (a = [t, t, t, t])); return a; };
const DEFAULT = [3, 0, 8, 11, 4, 1, 14, 9]; /** The room behind the glass of each kind of shop. */ const ROOM = [0, 0, 4, 1, 1, 3, 6, 3, 2, 3, 6, 5, 3, 6, 1, 4, 6, 3];
const AWN = [[0.62, 0.12, 0.10], [0.10, 0.30, 0.20], [0.12, 0.22, 0.42], [0.55, 0.30, 0.08], [0.30, 0.10, 0.18]];
const lin = (h: number): readonly number[] => [16, 8, 0].map((s) => Math.pow(((h >> s) & 255) / 255, 2.2) * 1.32);
const PLASTER = [0xf4efe4, 0xf0e6cf, 0xe9dcc3, 0xf2ead9, 0xe6e2d8, 0xf3ddb8, 0xefc9a6, 0xe3b392, 0xd9d6cd, 0xc9d3cf, 0xf6f1e8, 0xe8cfa8, 0xd8c2ab, 0xf1d9cf, 0xdadfe2].map(lin), MOSAIC = [0xe8e4da, 0xcfd9d6, 0xd8c8b0, 0xb9c6cc, 0xc9b9a6, 0xe4d6bd].map(lin), STONES = [0xffffff, 0xf4efe6, 0xe2ddd4, 0xc9c4bb, 0xb9b8b6].map(lin), WOODS = [0xffffff, 0xf4e8c8, 0xe9f0ee, 0xf6dcd2, 0xdfe9f2].map(lin);
export function style(h: House): Style {
  const r = (k: number): number => rnd(h.id, k + 100), of = <T,>(l: readonly T[], k: number): T => l[Math.floor(r(k) * l.length)], busy = h.shops.length > 0 || h.ave, FR = [[F.shopDark, F.shopOpen, F.shopDark, F.shopDark], [F.shopWhite, F.shopWhite, F.shopOpen, F.shopWhite], [F.shopWood, F.shopWood, F.shopDark, F.shopWood], [F.shopSteel, F.shopWhite, F.shopSteel, F.shutter], [F.shopGreen, F.shopGreen, F.shopWood, F.shopGreen], [F.shopDark, F.shopSteel, F.shopWhite, F.shopWood]];
  const old = [F.railBars, F.railBars, F.railWhite, F.railWhite, F.railWall, F.railWall, F.railGlass], o: Style = { jut: r(20) < 0.72 && h.roof === 0 ? 0.55 + r(21) * 0.65 : 0, eave: r(22) < 0.6 ? 0.30 + r(23) * 0.45 : 0.10, flush: false, face: [F.two, F.door, F.three, F.door], side: of([[F.two, F.bath, F.small, F.two], [F.bath, F.small, F.twoAc, F.bath], [F.small, F.two, F.bath, F.plain]], 24), front: of(FR, 1), low: [F.baseW, F.base, F.baseW, F.baseW], plain: F.plain, foot: F.base, balcony: of(old, 2), shops: busy && (h.use < 3 || h.use === 5 || h.use === 6), ground: busy ? 3.7 : 3.1, tint: of(PLASTER, 3) };
  if (h.use === MOSQUE) return { ...o, jut: 0, face: FOUR(F.arch), side: FOUR(F.arch), low: FOUR(F.arch), plain: F.ashlar, foot: F.ashlar, shops: false, balcony: 0, ground: 3.4, tint: [1.15, 1.12, 1.04] };
  if (h.use === STATION || h.use === 12) return { ...o, jut: 0, face: [F.arch, F.arch, F.ashlar, F.arch], side: FOUR(F.arch), low: [F.arch, F.entrance, F.arch, F.arch], plain: F.ashlar, foot: F.ashlar, shops: false, balcony: 0, tint: [1.1, 1.05, 0.96] };
  if (h.use === 3 || h.use === 4) return { ...o, jut: 0, face: FOUR(F.three), side: [F.three, F.three, F.plain, F.three], balcony: 0, shops: false, tint: of([lin(0xf6d998), lin(0xf3e6c4), lin(0xe9b98e), lin(0xe8e6de)], 4) };
  if (h.use === 5 || (h.use === 6 && h.floors > 1)) return r(5) < 0.55 ? { ...o, jut: 0, flush: true, face: FOUR(F.curtain), side: FOUR(F.curtain), plain: F.stone, foot: F.stone, balcony: 0, shops: true, ground: 3.9, tint: of(STONES, 6) } : { ...o, jut: 0, flush: true, face: FOUR(F.ribbon), side: FOUR(F.ribbon), balcony: 0, shops: true, ground: 3.9, tint: of(PLASTER, 6) };
  if (h.use === 7) return { ...o, jut: 0, face: [F.small, F.plain, F.small, F.plain], side: FOUR(F.plain), low: [F.shutter, F.base, F.shutter, F.baseW], balcony: 0, shops: false };
  if (h.use === 11) return { ...o, jut: 0, low: [F.shopWood, F.shopWood, F.shutter, F.shopWood], shops: true, ground: 2.9, balcony: 0 };
  if (h.roof === 1 && h.floors < 4 && r(7) < 0.45) return { ...o, face: [F.boardsW, F.boardsW, F.boards, F.boardsW], side: [F.boardsW, F.boards, F.boardsW, F.boards], low: [F.boardsW, F.boardsW, F.boards, F.boardsW], plain: F.boards, foot: F.base, balcony: 0, shops: false, tint: of(WOODS, 8) };
  const fresh = h.floors >= 8 ? 0.72 : h.floors >= 5 ? 0.24 : 0.12;
  if (r(9) < fresh && r(25) < 0.42) { const t = r(26) < 0.7; return { ...o, flush: true, jut: o.jut * 0.9, face: t ? (r(27) < 0.5 ? [F.travertW, F.travertD, F.travertD, F.travertW] : [F.travertD, F.travertW, F.travertW, F.travertD]) : [F.brickW, F.door, F.brickW, F.brickW], side: t ? [F.travertW, F.travert, F.travertW, F.travert] : [F.brickW, F.brick, F.brickW, F.brick], low: t ? [F.travertW, F.travert, F.travertW, F.travertW] : [F.brickW, F.brick, F.brickW, F.brickW], plain: t ? F.travert : F.brick, foot: t ? F.travert : F.brick, balcony: r(28) < 0.7 ? F.railGlass : F.railBars, ground: busy ? 4.1 : 3.4, tint: t ? of(STONES, 11) : o.tint }; }
  if (r(9) < fresh) return { ...o, flush: true, ...(r(10) < 0.5 ? { face: [F.stoneW, F.stoneW, F.wood, F.stoneW], side: [F.stoneW, F.stone, F.wood, F.stone] } : r(10) < 0.8 ? { face: [F.wood, F.stoneW, F.stoneW, F.wood], side: [F.stone, F.stoneW, F.stone, F.stoneW] } : { face: [F.curtain, F.stoneW, F.curtain, F.stoneW], side: [F.curtain, F.stone, F.curtain, F.stone] }), low: [F.stoneW, F.entrance, F.stone, F.stoneW], plain: F.stone, foot: F.stone, balcony: F.railGlass, ground: busy ? 4.1 : 3.4, tint: of(STONES, 11) };
  if (r(12) < 0.28) return { ...o, face: [F.mosaicW, F.door, F.mosaicW, F.mosaicW], side: [F.mosaicW, F.bath, F.mosaicW, F.mosaic], plain: F.mosaic, tint: of(MOSAIC, 13) };
  const k = r(14); return { ...o, face: k < 0.18 ? [F.door, F.two, F.three, F.door] : k < 0.34 ? [F.three, F.door, F.door, F.two] : k < 0.5 ? [F.twoAc, F.three, F.door, F.two] : k < 0.64 ? [F.glazed, F.two, F.door, F.three] : k < 0.78 ? [F.two, F.glazed, F.twoAc, F.door] : k < 0.9 ? [F.three, F.door, F.twoAc, F.glazed] : o.face };
}
