// Istanbul Drive: the real map, read from map.bin (tools/istanbul-drive/build-map.py). Metres; x east, z south
// (the file's y is north), heights above the sea. Everything here is plain data: the pure simulation and the view
// both read it.
import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js';

/** What the ground is made of; the order of the file. */
export const G = { plot: 0, road: 1, walk: 2, grass: 3, sand: 4, cycle: 5, path: 6, pitch: 7, pier: 8, plaza: 9, median: 10, rock: 11, yard: 12, none: 255 } as const;
export type GroundId = (typeof G)[keyof typeof G];
/** How far each stands above the carriageway. */
export const LIFT = [0.13, 0, 0.13, 0.15, 0.12, 0.13, 0.14, 0.15, 0.2, 0.13, 0.17, 0.1, 0.02];
export const CLASSES = ['trunk', 'primary', 'secondary', 'tertiary', 'residential', 'living_street', 'unclassified', 'service'] as const;
export const AVENUE = 'Bağdat Caddesi';
export const COAST = ['Çetin Emeç Bulvarı', 'Operatör Cemil Topuzlu Caddesi'];
export const MOSQUE = 8, STATION = 9;

type Run = { at: Uint32Array; x: Float32Array; z: Float32Array };

export interface Edge {
  id: number; a: number; b: number; /** Width between the kerbs, pavement width. */ w: number; walk: number; speed: number; name: string; cls: number;
  /** Lanes from a to b, from b to a; cars park on the right (1). */ lf: number; lb: number; park: boolean; one: boolean; /** Part of the network traffic and routes use. */ net: boolean; link: boolean;
  /** The centre line and the way along it. */ x: Float32Array; z: Float32Array; s: Float32Array; len: number;
}
export interface House { id: number; x: Float32Array; z: Float32Array; floors: number; use: number; /** 0 flat, 1 hipped with tiles, 2 dome, 3 canopy. */ roof: number; inner: boolean; ave: boolean; seed: number; shops: number[]; cx: number; cz: number; r: number }
export interface Piece { cls: number; rings: Float32Array[]; /** Laid over another by so much. */ up?: number }
export interface Node { x: number; z: number; signal: boolean; edges: number[]; /** Radius of the junction. */ r: number }

export class CityMap {
  readonly chunk: number; readonly x0: number; readonly z0: number; readonly nx: number; readonly ny: number;
  private ts: number; private tx: number; private ty: number; private y0: number; private h: Float32Array;
  readonly nodes: Node[] = []; readonly edges: Edge[] = []; readonly houses: House[] = []; readonly houseOf: House[][]; readonly names: Map<number, string>;
  readonly pieces: (Piece[] | null)[]; readonly trees: { x: Float32Array; z: Float32Array; kind: Uint8Array; size: Float32Array; at: Uint32Array }; readonly lamps: { x: Float32Array; z: Float32Array; a: Float32Array; kind: Uint8Array; at: Uint32Array };
  readonly crossings: { e: number; s: number }[] = []; readonly stops: { e: number; s: number; side: number }[] = []; readonly walls: { kind: number; x: Float32Array; z: Float32Array }[] = []; readonly benches: { x: number; z: number }[] = [];
  readonly play: { x: Float32Array; z: Float32Array }; readonly rails: { x: Float32Array; z: Float32Array }[]; readonly coast: { x: Float32Array; z: Float32Array }[];
  readonly isle: { x0: number; z0: number; dx: number; dz: number; nx: number; ny: number; h: Float32Array }; readonly source: string;

  constructor(raw: ArrayBuffer) {
    let u = new Uint8Array(raw); if (u[0] === 0x1f && u[1] === 0x8b) u = new Uint8Array(gunzipSync(u));
    const n = new DataView(u.buffer, u.byteOffset).getUint32(4, true), m = JSON.parse(new TextDecoder().decode(u.subarray(8, 8 + n))), base = u.byteOffset + 8 + n;
    const T = { u1: Uint8Array, i1: Int8Array, u2: Uint16Array, i2: Int16Array, i4: Int32Array } as const;
    const get = (k: string): ArrayLike<number> & Iterable<number> => { const [t, o, l] = m.arrays[k] as [keyof typeof T, number, number]; return new T[t](u.buffer as ArrayBuffer, base + o, l); };
    const run = (k: string, scale: number, restart = true): Run => { // lengths and differences back to points
      const N = get(k + 'N'), X = get(k + 'X'), Y = get(k + 'Y'), at = new Uint32Array(N.length + 1), x = new Float32Array(X.length), z = new Float32Array(X.length); let p = 0;
      for (let i = 0; i < N.length; i++) { at[i] = p; let a = 0, b = 0; for (let j = 0; j < N[i]; j++, p++) { a += X[p]; b += Y[p]; x[p] = a / scale; z[p] = restart ? -b / scale : b / scale; } } at[N.length] = p; return { at, x, z };
    };
    this.source = m.source; this.chunk = m.chunk; this.x0 = m.x0; this.y0 = m.y0; this.nx = m.nx; this.ny = m.ny; this.z0 = -(m.y0 + m.ny * m.chunk); this.ts = m.ts; this.tx = m.tx; this.ty = m.ty;
    this.h = Float32Array.from(get('height'), (v) => v / 50);
    const nx = get('nodeX'), ny = get('nodeY'), ns = get('nodeS'); for (let i = 0; i < nx.length; i++) this.nodes.push({ x: nx[i] / 100, z: -ny[i] / 100, signal: !!ns[i], edges: [], r: 0 });
    const er = run('edge', 100), A = get('edgeA'), B = get('edgeB'), W = get('edgeW'), S = get('edgeS'), NM = get('edgeName'), Cc = get('edgeC'), L = get('edgeL'), F = get('edgeF'), K = get('edgeK');
    for (let i = 0; i < A.length; i++) {
      const X = er.x.slice(er.at[i], er.at[i + 1]), Z = er.z.slice(er.at[i], er.at[i + 1]), far = (j: number, k: number): boolean => Math.hypot(X[j] - X[k], Z[j] - Z[k]) > 0.06, keep: number[] = [0]; for (let j = 1; j < X.length; j++) if (far(j, keep[keep.length - 1])) keep.push(j); if (keep.length < 2) keep.push(X.length - 1); // the data repeats a point here and there
      const x = Float32Array.from(keep, (j) => X[j]), z = Float32Array.from(keep, (j) => Z[j]), s = new Float32Array(x.length); for (let j = 1; j < x.length; j++) s[j] = s[j - 1] + Math.hypot(x[j] - x[j - 1], z[j] - z[j - 1]);
      this.edges.push({ id: i, a: A[i], b: B[i], w: W[i] / 20, walk: K[i] / 20, speed: S[i], name: m.streets[NM[i]], cls: Cc[i], lf: L[i] & 7, lb: (L[i] >> 3) & 7, park: !!(L[i] >> 6), one: !!(F[i] & 1), net: !!(F[i] & 2), link: !!(F[i] & 4), x, z, s, len: s[s.length - 1] });
      this.nodes[A[i]].edges.push(i); if (B[i] !== A[i]) this.nodes[B[i]].edges.push(i);
    }
    for (const q of this.nodes) q.r = q.edges.length < 2 ? 0 : Math.max(...q.edges.map((e) => this.edges[e].w / 2)) + 1;
    const ce = get('crossE'), cs = get('crossS'); for (let i = 0; i < ce.length; i++) this.crossings.push({ e: ce[i], s: cs[i] / 10 });
    const se = get('stopE'), ss = get('stopS'), sd = get('stopD'); for (let i = 0; i < se.length; i++) this.stops.push({ e: se[i], s: ss[i] / 10, side: sd[i] });
    // houses; the file counts rows of chunks from the south, the game from the north
    const flip = (c: number): number => (this.ny - 1 - Math.floor(c / this.nx)) * this.nx + (c % this.nx), total = this.nx * this.ny;
    const hr = run('house', 100), hc = get('houseC'), hf = get('houseF'), hu = get('houseU'), hs = get('houseR'), hn = get('houseS'), shop = get('shop'); this.houseOf = Array.from({ length: total }, () => []); let id = 0, sp = 0, no = -1; const hi = get('houseI');
    for (let c = 0; c < total; c++) for (let k = 0; k < hc[c]; k++, id++) {
      const x = hr.x.slice(hr.at[id], hr.at[id + 1]), z = hr.z.slice(hr.at[id], hr.at[id + 1]); let cx = 0, cz = 0, r = 0; for (let j = 0; j < x.length; j++) { cx += x[j] / x.length; cz += z[j] / x.length; } for (let j = 0; j < x.length; j++) r = Math.max(r, Math.hypot(x[j] - cx, z[j] - cz));
      const shops: number[] = []; for (let j = 0; j < hn[id]; j++) shops.push(shop[sp++]);
      no += hi[id]; const h: House = { id: no, x, z, floors: hf[id], use: hu[id] & 15, roof: (hu[id] >> 4) & 3, inner: !!((hu[id] >> 6) & 1), ave: !!(hu[id] >> 7), seed: hs[id] / 65535, shops, cx, cz, r }; this.houses.push(h); this.houseOf[flip(c)].push(h);
    }
    this.names = new Map((m.places as [number, string][]).map(([i, s]) => [i, s]));
    const gr = run('ring', 64, false), gc = get('groundC'), gn = get('groundN'), pk = get('pieceK'), pr = get('pieceR'); this.pieces = Array.from({ length: total }, () => null); let q = 0, r = 0;
    for (let i = 0; i < gc.length; i++) {
      const c = gc[i], ox = this.x0 + (c % this.nx) * this.chunk, oy = this.y0 + Math.floor(c / this.nx) * this.chunk, l: Piece[] = [];
      for (let k = 0; k < gn[i]; k++, q++) { const rings: Float32Array[] = []; for (let j = 0; j < pr[q]; j++, r++) { const o = new Float32Array((gr.at[r + 1] - gr.at[r]) * 2); for (let p = gr.at[r], w = 0; p < gr.at[r + 1]; p++) { o[w++] = ox + gr.x[p]; o[w++] = -(oy + gr.z[p]); } rings.push(o); } l.push({ cls: pk[q], rings }); }
      this.pieces[flip(c)] = l;
    }
    // trees and lamps: places inside their chunk, sorted by it
    const spots = (k: string): { x: Float32Array; z: Float32Array; at: Uint32Array; from: Uint32Array } => {
      const N = get(k + 'C'), X = get(k + 'X'), Y = get(k + 'Y'), at = new Uint32Array(total + 1), x = new Float32Array(X.length), z = new Float32Array(X.length), from = new Uint32Array(X.length), start = new Uint32Array(total + 1);
      for (let c = 0; c < total; c++) start[c + 1] = start[c] + N[c]; let p = 0;
      for (let c = 0; c < total; c++) { at[c] = p; const f = flip(c), ox = this.x0 + (f % this.nx) * this.chunk, oy = this.y0 + Math.floor(f / this.nx) * this.chunk; for (let j = start[f]; j < start[f + 1]; j++, p++) { x[p] = ox + X[j] / 100; z[p] = -(oy + Y[j] / 100); from[p] = j; } } at[total] = p; return { x, z, at, from };
    };
    const t = spots('tree'), tk = get('treeK'), tz = get('treeS'); this.trees = { x: t.x, z: t.z, at: t.at, kind: Uint8Array.from(t.from, (j) => tk[j]), size: Float32Array.from(t.from, (j) => tz[j] / 160) };
    const l = spots('lamp'), la = get('lampA'), lk = get('lampK'); this.lamps = { x: l.x, z: l.z, at: l.at, a: Float32Array.from(l.from, (j) => (la[j] / 255) * Math.PI * 2), kind: Uint8Array.from(l.from, (j) => lk[j]) };
    const wr = run('wall', 100), wk = get('wallK'); for (let i = 0; i < wk.length; i++) this.walls.push({ kind: wk[i], x: wr.x.slice(wr.at[i], wr.at[i + 1]), z: wr.z.slice(wr.at[i], wr.at[i + 1]) });
    const bx = get('benchX'), by = get('benchY'); for (let i = 0; i < bx.length; i++) this.benches.push({ x: bx[i] / 100, z: -by[i] / 100 });
    const list = (k: string): { x: Float32Array; z: Float32Array }[] => { const o = run(k, 100); return Array.from({ length: o.at.length - 1 }, (_, i) => ({ x: o.x.slice(o.at[i], o.at[i + 1]), z: o.z.slice(o.at[i], o.at[i + 1]) })); };
    this.play = list('play')[0]; this.rails = list('rail'); this.coast = list('coast');
    this.isle = { x0: m.isle.x0, z0: -m.isle.y0, dx: m.isle.dx, dz: -m.isle.dy, nx: m.isle.nx, ny: m.isle.ny, h: Float32Array.from(get('isleH'), (v) => v / 10) };
    this.grid(); this.shoreGrid();
  }

  // ---------------------------------------------------------------- the lie of the land

  /** Height of the land under a point: flat triangles over a 32 m grid, the same ones the view draws. */
  height(x: number, z: number): number {
    const u = (x - this.x0) / this.ts, v = (-z - this.y0) / this.ts, i = Math.max(0, Math.min(this.tx - 2, Math.floor(u))), j = Math.max(0, Math.min(this.ty - 2, Math.floor(v))), a = Math.max(0, Math.min(1, u - i)), b = Math.max(0, Math.min(1, v - j)), k = j * this.tx + i, H = this.h;
    return a + b < 1 ? H[k] + (H[k + 1] - H[k]) * a + (H[k + this.tx] - H[k]) * b : H[k + this.tx + 1] + (H[k + this.tx] - H[k + this.tx + 1]) * (1 - a) + (H[k + 1] - H[k + this.tx + 1]) * (1 - b);
  }
  chunkAt(x: number, z: number): number { const i = Math.floor((x - this.x0) / this.chunk), j = Math.floor((z - this.z0) / this.chunk); return i < 0 || j < 0 || i >= this.nx || j >= this.ny ? -1 : j * this.nx + i; }
  corner(c: number): [number, number] { return [this.x0 + (c % this.nx) * this.chunk, this.z0 + Math.floor(c / this.nx) * this.chunk]; }

  // ---------------------------------------------------------------- the shore

  private shore = new Map<number, number[]>();
  private shoreGrid(): void {
    this.coast.forEach((l) => { for (let i = 0; i + 1 < l.x.length; i++) { const n = Math.ceil(Math.hypot(l.x[i + 1] - l.x[i], l.z[i + 1] - l.z[i]) / 8) + 1; for (let k = 0; k <= n; k++) { const x = l.x[i] + ((l.x[i + 1] - l.x[i]) * k) / n, z = l.z[i] + ((l.z[i + 1] - l.z[i]) * k) / n, key = this.key(x, z), a = this.shore.get(key) ?? []; if (a.length < 4 || a[a.length - 4] !== l.x[i] || a[a.length - 3] !== l.z[i]) a.push(l.x[i], l.z[i], l.x[i + 1], l.z[i + 1]); this.shore.set(key, a); } } });
  }
  private key(x: number, z: number): number { return (Math.floor(x / 16) + 1000) * 4096 + Math.floor(z / 16) + 1000; }
  /** Metres to the water's edge, up to 16. */
  toShore(x: number, z: number): number {
    let d = 16; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = this.shore.get(this.key(x + a * 16, z + b * 16)); if (l) for (let i = 0; i < l.length; i += 4) d = Math.min(d, segDist(x, z, l[i], l[i + 1], l[i + 2], l[i + 3])); } return d;
  }
  /** Height of the finished ground of a class at a point; sand and rocks slope down into the sea. */
  top(cls: number, x: number, z: number): number {
    const y = this.height(x, z) + (LIFT[cls] ?? 0); if (cls !== G.sand && cls !== G.rock) return y;
    const k = Math.min(1, this.toShore(x, z) / (cls === G.sand ? 15 : 7)); return -0.7 + (y + 0.7) * k * (cls === G.sand ? 1 : 2 - k);
  }

  // ---------------------------------------------------------------- streets

  private cells = new Map<number, number[]>();
  private cell = (x: number, z: number): number => (Math.floor(x / 40) + 500) * 2048 + Math.floor(z / 40) + 500;
  private grid(): void {
    for (const e of this.edges) { const seen = new Set<number>(); for (let s = 0; s <= e.len + 9; s += 10) { const p = this.along(e, Math.min(s, e.len)); const k = this.cell(p.x, p.z); if (!seen.has(k)) { seen.add(k); const l = this.cells.get(k); if (l) l.push(e.id); else this.cells.set(k, [e.id]); } } }
  }
  /** A point on a street's centre line, and which way it runs there. */
  along(e: Edge, s: number, out: Spot = { x: 0, z: 0, tx: 0, tz: 1 }): Spot {
    const S = e.s; let i = 0, j = S.length - 2; while (i < j) { const m = (i + j + 1) >> 1; if (S[m] <= s) i = m; else j = m - 1; }
    const l = S[i + 1] - S[i] || 1, k = Math.max(0, Math.min(1, (s - S[i]) / l)); out.tx = (e.x[i + 1] - e.x[i]) / l; out.tz = (e.z[i + 1] - e.z[i]) / l; out.x = e.x[i] + (e.x[i + 1] - e.x[i]) * k; out.z = e.z[i] + (e.z[i + 1] - e.z[i]) * k; return out;
  }
  /** The street nearest to a point: how far along it, how far to the right of its middle. */
  nearest(x: number, z: number, reach = 45, ok: (e: Edge) => boolean = () => true): { e: Edge; s: number; off: number; d: number } | null {
    let best: { e: Edge; s: number; off: number; d: number } | null = null, d0 = reach; const R = Math.ceil(reach / 40), seen = new Set<number>();
    for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) for (const id of this.cells.get(this.cell(x + a * 40, z + b * 40)) ?? []) {
      if (seen.has(id)) continue; seen.add(id); const e = this.edges[id]; if (!ok(e)) continue;
      for (let i = 0; i + 1 < e.x.length; i++) { const dx = e.x[i + 1] - e.x[i], dz = e.z[i + 1] - e.z[i], l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - e.x[i]) * dx + (z - e.z[i]) * dz) / l)), px = x - e.x[i] - dx * t, pz = z - e.z[i] - dz * t, d = Math.hypot(px, pz); if (d < d0) { d0 = d; const q = Math.sqrt(l); best = { e, s: e.s[i] + t * q, off: (-px * dz + pz * dx) / q, d }; } }
    }
    return best;
  }
  /** Streets near a point. */
  around(x: number, z: number, reach: number): Set<number> { const out = new Set<number>(), R = Math.ceil(reach / 40); for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) for (const id of this.cells.get(this.cell(x + a * 40, z + b * 40)) ?? []) out.add(id); return out; }
  inside(x: number, z: number): boolean { return inRing(this.play.x, this.play.z, x, z); }
}
export interface Spot { x: number; z: number; tx: number; tz: number }

export function segDist(x: number, z: number, ax: number, az: number, bx: number, bz: number): number { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * t, z - az - dz * t); }
export function inRing(X: ArrayLike<number>, Z: ArrayLike<number>, x: number, z: number): boolean { let c = false; for (let i = 0, j = X.length - 1; i < X.length; j = i++) if (Z[i] > z !== Z[j] > z && x < ((X[j] - X[i]) * (z - Z[i])) / (Z[j] - Z[i]) + X[i]) c = !c; return c; }

/** A steady random number from up to three numbers. */
export function rnd(a: number, b = 0, c = 0): number { let h = 2166136261; for (const v of [a, b, c]) h = Math.imul(h ^ (Math.floor(v) | 0), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; return (h >>> 0) / 4294967296; }

let city: CityMap | null = null;
export const setCity = (raw: ArrayBuffer): CityMap => (city ??= new CityMap(raw));
export const theCity = (): CityMap => { if (!city) throw new Error('the map is not loaded'); return city; };
