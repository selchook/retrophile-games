// Istanbul Drive: places with a name where people want to go, the spots a photographer likes, the workshops, and how a
// place on the map becomes a spot at the kerb; and where one goes on foot from there: a counter, a front door, a guest who waits.
// Names and places from the map's own data (OpenStreetMap contributors), the houses of taste made up (venues.ts).
import type { Entry } from './build';
import { navOf } from './company';
import { laneAt, lanesOf } from './lanes';
import { AVENUE, COAST, type CityMap, type Edge, type House } from './map';
import { legOf, type Net } from './route';
import type { Post, Solids } from './surface';
import { toMap, type Plan, type Venue } from './venues';

export interface Name { tr: string; en: string }
/** A place at the kerb: which street, how far along it, for which direction; x, z = the middle of the lane there. */
export interface Spot { e: Edge; s: number; dir: 1 | -1; x: number; z: number; yaw: number; name: Name; known: boolean }

/** Where one goes on foot: x, z where to stand, yaw which way one faces there. */
export interface Step { x: number; z: number; yaw: number; what: 'counter' | 'door' | 'guest'; /** In which venue: its number in the list, or -1. */ v: number; /** Where the other one stands, or the thing to fetch: x, height, z. */ to: [number, number, number]; /** The floor there. */ y: number }
/** What the walking jobs need to know of the city; the checks do without. */
export interface Doors { venues: readonly Venue[]; solids: Solids; door: (h: House) => Entry | null }

const P = (x: number, z: number, tr: string, en = tr): [number, number, Name] => [x, z, { tr, en }];
export const PLACES = [
  P(-2215, -1440, 'Kalamış Marina'), P(-2257, -1652, 'Kalamış Parkı', 'Kalamış Park'), P(-1860, -1127, 'Behice Yazgan Parkı', 'Behice Yazgan Park'), P(-1146, -962, 'Çamlık Parkı', 'Çamlık Park'), P(-778, -1576, 'Özgürlük Parkı', 'Özgürlük Park'), P(-594, -540, 'Göztepe 60. Yıl Parkı', 'Göztepe 60th Year Park'), P(-484, -1006, 'Özgecan Aslan Parkı', 'Özgecan Aslan Park'), P(-743, -93, 'Dalyan Parkı', 'Dalyan Park'),
  P(-540, 0, 'Caddebostan Plajı', 'Caddebostan Beach'), P(1346, 1154, 'Suadiye Sahil Parkı', 'Suadiye Coast Park'), P(1793, 1139, 'Bostancı Halk Plajı', 'Bostancı Public Beach'), P(1577, 1244, 'Bostancı Kayıkçı Limanı', 'Bostancı Boatmen’s Harbour'), P(2317, 1412, 'Bostancı Deniz Otobüsü İskelesi', 'Bostancı Sea Bus Pier'), P(2456, 1466, 'Bostancı Vapur İskelesi', 'Bostancı Ferry Pier'),
  P(1497, 622, 'Suadiye'), P(965, 262, 'Şaşkınbakkal'), P(-174, -224, 'Caddebostan'), P(-811, -985, 'Çiftehavuzlar'), P(-1183, -1213, 'Selamiçeşme'), P(-2087, -1521, 'Kalamış'), P(2340, 1172, 'Bostancı'), P(604, -420, 'Erenköy'),
];
/** Where a car looks good: the sea behind it, a park, an old mansion, the plane trees. */
export const VIEWS = [
  P(-2215, -1440, 'Kalamış Marina'), P(-755, -380, 'Gül Bahçesi', 'the Rose Garden'), P(-743, -93, 'Dalyan Parkı', 'Dalyan Park'), P(-540, 0, 'Caddebostan Plajı', 'Caddebostan Beach'), P(1346, 1154, 'Sahil Parkı', 'the Coast Park'), P(1577, 1244, 'Kayıkçı Limanı', 'the Boatmen’s Harbour'), P(2456, 1466, 'Vapur İskelesi', 'the Ferry Pier'), P(965, 262, 'Çınarların Altı', 'Under the Plane Trees'), P(-1183, -1213, 'Selamiçeşme'), P(-778, -1576, 'Özgürlük Parkı', 'Özgürlük Park'),
];
const SHOPS: [number, number][] = [[-1500, -1040], [120, -420], [1480, 160], [2330, 860]];

/** A spot on a street, clear of its junctions. */
export function spotOn(net: Net, e: Edge, s: number, dir: 1 | -1, name?: Name, lane = 0): Spot {
  const a = net.m0[e.id] + 7, b = e.len - net.m1[e.id] - 7, q = a < b ? Math.max(a, Math.min(b, s)) : e.len / 2, p = net.map.along(e, q), off = laneAt(e, dir, lane); return { e, s: q, dir, x: p.x - p.tz * off, z: p.z + p.tx * off, yaw: Math.atan2(p.tx * dir, p.tz * dir), name: name ?? { tr: e.name || 'Ara Sokak', en: e.name || 'Side Street' }, known: !!name };
}
const fits = (net: Net, e: Edge): boolean => e.net && e.len > 34 && (!!net.easy[legOf(e, 1)] || !!net.easy[legOf(e, -1)]);
/** The kerb nearest to a place: on the side of the street where the place lies, if one may drive there. */
export function spotAt(net: Net, x: number, z: number, name?: Name, reach = 220): Spot | null {
  const h = net.map.nearest(x, z, reach, (e) => fits(net, e)); if (!h) return null; const side = h.off >= 0 ? 1 : -1, dir = net.easy[legOf(h.e, side)] ? side : (-side as 1 | -1); return spotOn(net, h.e, h.s, dir as 1 | -1, name);
}
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v)), wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** At a counter: where the customer stands and which way they face, which of the staff serves there, where goods stand ready (x, z, height). In the plan's own measures. */
export interface Desk { x: number; z: number; yaw: number; clerk: number; top: [number, number, number] }
const desks = new WeakMap<Plan, Desk>();
export function deskOf(p: Plan): Desk { let o = desks.get(p); if (!o) { const far = (d: Desk): number => Math.hypot(d.x - d.top[0], d.z - d.top[1]); o = p.staff.map((s, i) => (s[3] === 'counter' ? i : -1)).filter((i) => i >= 0).map((i) => desk(p, i)).sort((a, c) => far(a) - far(c))[0] ?? desk(p, 0); desks.set(p, o); } return o; }
function desk(p: Plan, clerk: number): Desk {
  const nav = navOf(p), [sx, sz, yaw] = p.staff[clerk], fx = Math.sin(yaw), fz = Math.cos(yaw); let box: [number, number, number, number, number] | null = null, near = 1.1;
  for (const [out, a, b, c, d, h] of p.solid) { if (out || h < 0.7 || h > 1.35) continue; const x = clamp(sx, a, c) - sx, z = clamp(sz, b, d) - sz, q = Math.hypot(x, z); if (q < near && x * fx + z * fz > 0.02) { near = q; box = [a, b, c, d, h]; } }
  if (!box) { const q = nav.near(sx + fx * 1.6, sz + fz * 1.6) ?? [0, -1]; return { x: q[0], z: q[1], yaw: wrap(yaw + Math.PI), clerk, top: [sx + fx * 0.6, sz + fz * 0.6, 1] }; }
  const [a, b, c, d, h] = box, wide = Math.abs(fz) > 0.7, mx = wide ? clamp(sx, a + 0.2, c - 0.2) : (a + c) / 2, mz = wide ? (b + d) / 2 : clamp(sz, b + 0.2, d - 0.2), deep = wide ? (d - b) / 2 : (c - a) / 2, at = [mx + fx * (deep + 0.42), mz + fz * (deep + 0.42)], q = nav.near(at[0], at[1]) ?? at, edge = Math.max(0, deep - 0.2), side = (v: number, lo: number, hi: number): number => clamp(v + (v + 0.3 < hi - 0.15 ? 0.16 : -0.16), lo + 0.17, hi - 0.17), top: Desk['top'] = wide ? [side(q[0], a, c), mz + fz * edge, h] : [mx + fx * edge, side(q[1], b, d), h];
  return { x: q[0], z: q[1], yaw: Math.atan2(top[0] - q[0], top[1] - q[1]), clerk, top };
}
/** Where somebody waits to be fetched: just inside, beside the door. */
export function waitOf(p: Plan): { x: number; z: number; yaw: number } { const nav = navOf(p), m = (p.door[0] + p.door[1]) / 2; let b: [number, number] | null = null, v = -1e9; for (const x of [m - 1.7, m - 1.3, m + 1.3, m + 1.7]) for (const z of [-1.5, -2.1]) { const q = nav.near(x, z); if (!q) continue; const off = Math.abs(q[0] - m), s = -Math.hypot(q[0] - x, q[1] - z) * 3 - (off < 0.95 ? 2 : 0); if (s > v) { v = s; b = q; } } const q = b ?? [m, -1.6]; return { x: q[0], z: q[1], yaw: Math.atan2(m - q[0], 0.4 - q[1]) }; }

/** What the city offers for the game: every list worked out once. */
export class Places {
  readonly known: Spot[]; readonly views: Spot[]; readonly shops: Spot[]; readonly cams: { spot: Spot; x: number; z: number; yaw: number; limit: number }[] = []; private streets: Edge[]; private kerbs = new Map<number, Spot | null>(); private posts: Post[] = [];
  constructor(readonly net: Net, readonly doors: Doors | null = null) {
    const all = (l: [number, number, Name][]): Spot[] => l.map(([x, z, n]) => spotAt(net, x, z, n)).filter((s): s is Spot => !!s); this.known = all(PLACES); this.views = all(VIEWS); this.shops = SHOPS.map(([x, z]) => spotAt(net, x, z, { tr: 'Oto Servis', en: 'Car Workshop' }, 400)).filter((s): s is Spot => !!s);
    this.streets = net.spots.map((i) => net.map.edges[i]).filter((e) => e.len > 60 && e.name);
    // speed cameras on the avenue and the coast road, a good way apart
    const long = net.map.edges.filter((e) => (e.name === AVENUE || COAST.includes(e.name)) && e.len > 80 && lanesOf(e, 1) > 1 && net.easy[legOf(e, 1)] && net.map.inside(e.x[0], e.z[0])).sort((a, b) => a.x[0] - b.x[0]); const near = (x: number, z: number, main: boolean): boolean => this.cams.some((c) => (c.spot.e.name === AVENUE) === main && Math.hypot(c.x - x, c.z - z) < 1050);
    for (const e of long) { const s = spotOn(net, e, e.len * 0.55, 1), p = net.map.along(e, s.s), o = e.w / 2 + 0.7; if (near(s.x, s.z, e.name === AVENUE)) continue; this.cams.push({ spot: s, x: p.x - p.tz * o, z: p.z + p.tx * o, yaw: s.yaw + Math.PI, limit: e.speed }); }
  }
  get map(): CityMap { return this.net.map; }
  get venues(): readonly Venue[] { return this.doors?.venues ?? []; }
  /** The kerb before a venue: the lane that passes its door. */
  kerb(v: Venue): Spot | null {
    let s = this.kerbs.get(v.id); if (s !== undefined) return s; s = null; const m = (v.plan.door[0] + v.plan.door[1]) / 2, [x, z] = toMap(v, m, 3), h = this.map.nearest(x, z, 40, (e) => fits(this.net, e)); if (h) { const side: 1 | -1 = h.off >= 0 ? 1 : -1, own = !!this.net.easy[legOf(h.e, side)], dir = own ? side : (-side as 1 | -1); s = spotOn(this.net, h.e, h.s, dir, { tr: v.name, en: v.name }, own || lanesOf(h.e, side) ? 0 : lanesOf(h.e, dir) - 1); if (Math.hypot(s.x - v.x, s.z - v.z) > 26 || !this.map.inside(s.x, s.z)) s = null; } this.kerbs.set(v.id, s); return s;
  }
  /** Where one goes in a venue. */
  step(v: Venue, what: 'counter' | 'guest'): Step { const id = this.venues.indexOf(v); if (what === 'guest') { const w = waitOf(v.plan), [x, z] = toMap(v, w.x, w.z), yaw = wrap(w.yaw + v.yaw); return { x: x + Math.sin(yaw) * 1.05, z: z + Math.cos(yaw) * 1.05, yaw: wrap(yaw + Math.PI), what, v: id, to: [x, v.y, z], y: v.y }; } const d = deskOf(v.plan), [x, z] = toMap(v, d.x, d.z), [a, b] = toMap(v, d.top[0], d.top[1]); return { x, z, yaw: wrap(d.yaw + v.yaw), what, v: id, to: [a, v.y + d.top[2], b], y: v.y }; }
  /** Nothing in the way between two places outdoors. */
  private open(ax: number, az: number, bx: number, bz: number): boolean { const S = this.doors!.solids, n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.3); for (let i = 0; i <= n; i++) { const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n; if (!S.clear(x, z, 0.3) || S.postsNear(x, z, 0.3, this.posts).length) return false; } return true; }
  /** Somebody's front door, so far from a place, that one can walk up to from the kerb. */
  home(r: () => number, from: Spot, least: number, most: number): { spot: Spot; step: Step } | null {
    const D = this.doors; if (!D) return null; const H = this.map.houses; for (let i = 0; i < 60; i++) {
      const h = H[Math.floor(r() * H.length)], d = Math.hypot(h.cx - from.x, h.cz - from.z); if (d < least || d > most || !h.inner || !this.map.inside(h.cx, h.cz)) continue; const q = D.door(h); if (!q) continue; const x = q.x + q.nx * 1.62, z = q.z + q.nz * 1.62, s = spotAt(this.net, x, z, undefined, 16); if (!s || !s.e.name) continue; const p = this.map.along(s.e, s.s), off = (x - p.x) * -p.tz + (z - p.z) * p.tx, k = s.e.w / 2 + 0.5, kx = p.x - p.tz * Math.sign(off) * k, kz = p.z + p.tx * Math.sign(off) * k; if (Math.abs(off) < k || !this.open(kx, kz, x, z)) continue;
      const no = 1 + (h.id % 94); s.name = { tr: `${s.e.name} No: ${no}`, en: `${s.e.name} No. ${no}` }; s.known = true; return { spot: s, step: { x, z, yaw: Math.atan2(-q.nx, -q.nz), what: 'door', v: -1, to: [q.x + q.nx * 0.52, q.y + 0.02, q.z + q.nz * 0.52], y: this.map.height(x, z) } };
    } return null;
  }
  /** Any street with a name, inside the area. */
  street(r: () => number): Spot { for (;;) { const e = this.streets[Math.floor(r() * this.streets.length)], q = this.map.along(e, e.len / 2); if (!this.map.inside(q.x, q.z)) continue; const d = r() < 0.5 ? 1 : -1; return spotOn(this.net, e, e.len * (0.3 + 0.4 * r()), this.net.easy[legOf(e, d)] ? d : (-d as 1 | -1)); } }
}
