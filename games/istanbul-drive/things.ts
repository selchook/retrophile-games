// Istanbul Drive: what stands along the streets and the shore: benches, bus shelters, bins, signs, bollards, cones, café
// tables, boats at their berths. Worked out from the map chunk by chunk, when somebody first comes near; whatever a car
// can knock over is a post of the collisions as well. Pure data, no view.
import { isMajor, lanesOf, lit, mouth, zebras } from './lanes';
import { AVENUE, COAST, G, rnd, type CityMap, type Edge } from './map';
import { POST, type Post, type Solids, type Surface } from './surface';

export interface Item { kind: string; x: number; z: number; yaw: number; /** Height above the ground; a number of its own for what floats. */ y: number; afloat: boolean; s: number; post: Post | null }
const HOLD = { bench: 1500, shelter: 16000, bin: 500, sign: 900, bollard: 2600, cone: 40, table: 260, planter: 1400, parasol: 200 } as const;

/** Which way a bench looks: at the street, or out to sea on the shore's side of the coast road. */
export function benchYaw(map: CityMap, x: number, z: number): number { const n = map.nearest(x, z, 70, (e) => e.cls < 7); if (!n) return 0; const p = map.along(n.e, n.s), sea = COAST.includes(n.e.name) && Math.hypot(p.x - x, p.z - z) > n.e.w / 2 + 6 ? -1 : 1; return Math.atan2((p.x - x) * sea, (p.z - z) * sea); }

export class Things {
  private made = new Map<number, Item[]>(); readonly of = new Map<Post, Item>(); private ids = 0;
  constructor(readonly map: CityMap, readonly surf: Surface, readonly solids: Solids, /** Room kept free: before a venue. */ private kept: ((x: number, z: number) => boolean) | null = null) {}
  /** Everything small that stands in a chunk. */
  chunk(c: number): Item[] {
    let L = this.made.get(c); if (L) return L; L = []; this.made.set(c, L); const map = this.map, [ox, oz] = map.corner(c), C = map.chunk, near: Post[] = [], mine = (x: number, z: number): boolean => x >= ox && x < ox + C && z >= oz && z < oz + C;
    const put = (kind: string, x: number, z: number, yaw: number, o: { hold?: number; r?: number; post?: number; room?: number; ground?: readonly number[]; s?: number } = {}): boolean => {
      if (!mine(x, z) || this.kept?.(x, z)) return false; if (o.ground && !o.ground.includes(this.surf.at(x, z))) return false; const room = o.room ?? 0.5; if (room > 0 && (!this.solids.clear(x, z, room) || this.solids.postsNear(x, z, room, near).length)) return false;
      const post = o.hold ? this.solids.post({ x, z, r: o.r ?? 0.12, hold: o.hold, kind: o.post ?? POST.sign, id: this.ids++, down: false }) : null, it: Item = { kind, x, z, yaw, y: 0, afloat: false, s: o.s ?? 1, post }; L!.push(it); if (post) this.of.set(post, it); return true;
    };
    const PAVED = [G.walk, G.plaza, G.path, G.yard] as const, cx = ox + C / 2, cz = oz + C / 2; map.benches.forEach((b) => { if (mine(b.x, b.z)) L!.push({ kind: 'bench', x: b.x, z: b.z, yaw: benchYaw(map, b.x, b.z), y: 0, afloat: false, s: 1, post: null }); });
    for (const q of map.stops) { const e = map.edges[q.e], p = map.along(e, q.s), at = (o: number, l: number): [number, number] => [p.x - p.tz * q.side * o + p.tx * l, p.z + p.tx * q.side * o + p.tz * l], yaw = Math.atan2(p.tz * q.side, -p.tx * q.side), h = e.w / 2; if (!mine(p.x, p.z)) continue; const [x, z] = at(h + Math.min(e.walk - 0.95, 2.2), 0); if (e.walk >= 2.5 && put('shelter', x, z, yaw, { hold: HOLD.shelter, r: 0.5, post: POST.stop, room: 1.0 })) { const [bx, bz] = at(h + 0.6, 3.1); put('bin', bx, bz, yaw, { hold: HOLD.bin, r: 0.25, post: POST.bin, ground: PAVED }); } else { const [sx, sz] = at(h + 0.45, 0); put('sign_way', sx, sz, yaw + Math.PI / 2, { hold: HOLD.sign, r: 0.06 }); } }
    for (const i of map.around(cx, cz, C * 0.75)) this.street(map.edges[i], put, PAVED);
    for (const p of map.pieces[c] ?? []) if (p.cls === G.pier) this.berths(p.rings[0], L);
    return L;
  }
  /** Water with piers: worth making from further away. */
  near(c: number): boolean { return this.map.pieces[c]?.some((p) => p.cls === G.pier) ?? false; }
  private street(e: Edge, put: (kind: string, x: number, z: number, yaw: number, o?: { hold?: number; r?: number; post?: number; room?: number; ground?: readonly number[]; s?: number }) => boolean, PAVED: readonly number[]): void {
    if (e.cls === 7) return; const map = this.map, a = mouth(map, e, 0), b = e.len - mouth(map, e, 1), major = isMajor(e), ave = e.name === AVENUE, R = (k: number): number => rnd(e.id, k, 17), h = e.w / 2;
    /** s along the street, o to its right; faces along the street times f, or across it. */
    const at = (kind: string, s: number, o: number, turn: number, x?: Parameters<typeof put>[4]): boolean => { const p = map.along(e, s); return put(kind, p.x - p.tz * o, p.z + p.tx * o, Math.atan2(p.tx, p.tz) + turn, x); }, sign = (kind: string, s: number, dir: number, left = false): boolean => at('sign_' + kind, s, dir * (h + 0.42) * (left ? -1 : 1), dir > 0 ? Math.PI : 0, { hold: HOLD.sign, r: 0.06, room: 0.6 });
    if (b - a < 5) return; const oneway = !e.lf || !e.lb;
    if (e.net) for (const dir of [1, -1]) {
      const end = dir > 0 ? b : a, n = map.nodes[dir > 0 ? e.b : e.a]; if (!lanesOf(e, dir)) { if (oneway) { sign('noentry', dir > 0 ? a + 1.2 : b - 1.2, dir); if (e.w > 9) sign('noentry', dir > 0 ? a + 1.2 : b - 1.2, dir, true); } continue; }
      if (n.edges.length > 2 && !lit(map, e, dir > 0 ? 1 : 0) && e.cls > 3 && n.edges.some((i) => isMajor(map.edges[i])) && !major) sign('stop', end - dir * 1.2, dir);
      if (major && b - a > 70 && R(dir + 3) < 0.55) sign(e.speed >= 65 ? '70' : e.speed <= 35 ? '30' : '50', (dir > 0 ? a : b) + dir * 14, dir); if (ave && R(dir + 6) < 0.3 && b - a > 40) sign('way', (dir > 0 ? a : b) + dir * 5, dir);
    }
    for (const z of zebras(map, e)) { for (const dir of [1, -1]) if (lanesOf(e, dir) && !lit(map, e, dir > 0 ? 1 : 0)) sign('cross', z - dir * 2.4, dir); if (ave || COAST.includes(e.name)) for (const k of [1, -1]) for (const s of [-2.3, 2.3]) at('bollard', z + s, k * (h + 0.35), 0, { hold: HOLD.bollard, r: 0.08, post: POST.bollard, ground: PAVED, room: 0.4 }); }
    if ((ave || major || COAST.includes(e.name)) && e.walk > 1.7) for (let s = a + 9 + R(20) * 30; s < b - 5; s += 48 + R(s | 0) * 30) at('bin', s, (R(s + 1) < 0.5 ? 1 : -1) * (h + 0.55), Math.PI / 2, { hold: HOLD.bin, r: 0.25, post: POST.bin, ground: PAVED });
    // benches between the trees, looking at the street; people come by and sit down (folk.ts reads them from the map)
    if ((ave || COAST.includes(e.name)) && e.walk >= 3) for (const k of [1, -1]) for (let s = a + 7 + R(50 + k) * 16; s < b - 6; s += 34 + R(s * 2 + k) * 22) { const o = k * (h + 1.35), p = map.along(e, s), x = p.x - p.tz * o, z = p.z + p.tx * o; if (put('bench', x, z, benchYaw(map, x, z), { hold: HOLD.bench, r: 0.5, post: POST.bench, ground: PAVED, room: 0.85 })) map.benches.push({ x, z }); }
    // cafés put tables out where the pavement is broad; planters close the row
    if (e.walk >= 3.3 && (ave || R(30) < 0.4)) for (const k of [1, -1]) for (let s = a + 5 + R(31 + k) * 14; s < b - 9; s += 22 + R(s * 3 + k) * 26) { const o = k * (h + e.walk - 1.25), n = 2 + Math.floor(R(s + k * 5) * 3), wall = this.behind(e, s + n, o, k); if (!wall) continue; for (let i = 0; i < n; i++) { const ok = at('table', s + i * 2.5, o, 0, { hold: HOLD.table, r: 0.36, ground: PAVED, room: 0.62 }); if (ok && (i % 2 === 0 || n < 3)) at('parasol', s + i * 2.5 + 0.02, o + k * 0.02, R(i + s) * 1.5, { room: 0, ground: PAVED }); } for (const g of [-1.7, n * 2.5 - 0.8]) at('planter', s + g, o, Math.PI / 2, { hold: HOLD.planter, r: 0.42, ground: PAVED, room: 0.5 }); }
    // cones: a hole in the road here and there, and shopkeepers who keep a place free
    if (e.net && !e.park && e.w > 6.4 && b - a > 45 && R(40) < 0.14) { const s0 = a + 14 + R(41) * (b - a - 34), dir = e.lf ? 1 : -1; for (let i = 0; i < 6; i++) at('cone', s0 + i * 2 * dir, dir * (h - 0.3 - Math.min(0.55, i * 0.28)), 0, { hold: HOLD.cone, r: 0.17, post: POST.cone, room: 0.2 }); } else if (ave && R(42) < 0.4) for (let i = 0; i < 3; i++) at('cone', a + 12 + R(43) * (b - a - 24) + i * 1.6, h + 0.5, 0, { hold: HOLD.cone, r: 0.17, post: POST.cone, room: 0.3 });
  }
  /** A house stands behind this place on the pavement. */
  private behind(e: Edge, s: number, o: number, k: number): boolean { const p = this.map.along(e, Math.min(e.len, s)); for (const d of [1.6, 2.8, 4]) { const q = o + k * d; if (!this.solids.clear(p.x - p.tz * q, p.z + p.tx * q, 1.2)) return true; } return false; }
  /** Boats along a pier, bows out, wherever there is water beside it. */
  private berths(r: Float32Array, L: Item[]): void {
    const n = r.length / 2, wet = (x: number, z: number): boolean => this.surf.at(x, z) === G.none, marina = r[0] < -1900; for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = r[i * 2], az = r[i * 2 + 1], bx = r[j * 2], bz = r[j * 2 + 1], l = Math.hypot(bx - ax, bz - az); if (l < 12) continue; const tx = (bx - ax) / l, tz = (bz - az) / l; for (const k of [1, -1]) { const nx = tz * k, nz = -tx * k; if (!wet(ax + (tx * l) / 2 + nx * 5, az + (tz * l) / 2 + nz * 5)) continue; const gap = marina ? 4.3 : 7; for (let s = 3; s < l - 3; s += gap) { const x = ax + tx * s, z = az + tz * s, q = rnd(Math.round(x), Math.round(z), 5), long = marina ? 6.2 : 4.6; if (q < (marina ? 0.22 : 0.45) || !wet(x + nx * 1.5, z + nz * 1.5) || !wet(x + nx * long * 2, z + nz * long * 2) || !wet(x + nx * long + tx * 2, z + nz * long + tz * 2) || !wet(x + nx * long - tx * 2, z + nz * long - tz * 2)) continue; const X = x + nx * long, Z = z + nz * long; if (L.some((o) => o.afloat && Math.hypot(o.x - X, o.z - Z) < 4)) continue; L.push({ kind: marina ? (q < 0.72 ? 'yacht' : 'cruiser') : q < 0.8 ? 'fisher' : 'cruiser', x: X, z: Z, yaw: Math.atan2(nx, nz), y: 0.1, afloat: true, s: 0.88 + 0.3 * rnd(Math.round(x), 3, 9), post: null }); } } }
  }
}
