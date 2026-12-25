// Istanbul Drive: places with a name where people want to go, the spots a photographer likes, the workshops, and how a
// place on the map becomes a spot at the kerb. Names and places from the map's own data (OpenStreetMap contributors).
import { laneAt, lanesOf } from './lanes';
import { AVENUE, COAST, type CityMap, type Edge } from './map';
import { legOf, type Net } from './route';

export interface Name { tr: string; en: string }
/** A place at the kerb: which street, how far along it, for which direction; x, z = the middle of the lane there. */
export interface Spot { e: Edge; s: number; dir: 1 | -1; x: number; z: number; yaw: number; name: Name; known: boolean }

const P = (x: number, z: number, tr: string, en = tr): [number, number, Name] => [x, z, { tr, en }];
export const PLACES = [
  P(-2215, -1440, 'Kalamış Marina'), P(-2257, -1652, 'Kalamış Parkı', 'Kalamış Park'), P(-1860, -1127, 'Behice Yazgan Parkı', 'Behice Yazgan Park'), P(-1146, -962, 'Çamlık Parkı', 'Çamlık Park'), P(-778, -1576, 'Özgürlük Parkı', 'Özgürlük Park'), P(-594, -540, 'Göztepe 60. Yıl Parkı', 'Göztepe 60th Year Park'), P(-484, -1006, 'Özgecan Aslan Parkı', 'Özgecan Aslan Park'), P(-743, -93, 'Dalyan Parkı', 'Dalyan Park'),
  P(-603, 87, 'Caddebostan Plajı', 'Caddebostan Beach'), P(1346, 1154, 'Caddebostan Sahil Parkı', 'Caddebostan Coast Park'), P(1793, 1139, 'Bostancı Halk Plajı', 'Bostancı Public Beach'), P(1577, 1244, 'Bostancı Kayıkçı Limanı', 'Bostancı Boatmen’s Harbour'), P(2317, 1412, 'Bostancı Deniz Otobüsü İskelesi', 'Bostancı Sea Bus Pier'), P(2456, 1466, 'Bostancı Vapur İskelesi', 'Bostancı Ferry Pier'),
  P(1497, 622, 'Suadiye'), P(965, 262, 'Şaşkınbakkal'), P(-174, -224, 'Caddebostan'), P(-811, -985, 'Çiftehavuzlar'), P(-1183, -1213, 'Selamiçeşme'), P(-2087, -1521, 'Kalamış'), P(2673, 759, 'Bostancı'), P(604, -420, 'Erenköy'),
];
/** Where a car looks good: the sea behind it, a park, an old mansion, the plane trees. */
export const VIEWS = [
  P(-2215, -1440, 'Kalamış Marina'), P(-755, -380, 'Gül Bahçesi', 'the Rose Garden'), P(-743, -93, 'Dalyan Parkı', 'Dalyan Park'), P(-603, 87, 'Caddebostan Plajı', 'Caddebostan Beach'), P(1346, 1154, 'Sahil Parkı', 'the Coast Park'), P(1577, 1244, 'Kayıkçı Limanı', 'the Boatmen’s Harbour'), P(2456, 1466, 'Vapur İskelesi', 'the Ferry Pier'), P(965, 262, 'Çınarların Altı', 'Under the Plane Trees'), P(-1183, -1213, 'Selamiçeşme'), P(-778, -1576, 'Özgürlük Parkı', 'Özgürlük Park'),
];
const SHOPS: [number, number][] = [[-1500, -1040], [120, -420], [1480, 160], [2330, 860]];

/** A spot on a street, clear of its junctions. */
export function spotOn(net: Net, e: Edge, s: number, dir: 1 | -1, name?: Name): Spot {
  const a = net.m0[e.id] + 7, b = e.len - net.m1[e.id] - 7, q = a < b ? Math.max(a, Math.min(b, s)) : e.len / 2, p = net.map.along(e, q), off = laneAt(e, dir, 0); return { e, s: q, dir, x: p.x - p.tz * off, z: p.z + p.tx * off, yaw: Math.atan2(p.tx * dir, p.tz * dir), name: name ?? { tr: e.name || 'Ara Sokak', en: e.name || 'Side Street' }, known: !!name };
}
const fits = (net: Net, e: Edge): boolean => e.net && e.len > 34 && (!!net.easy[legOf(e, 1)] || !!net.easy[legOf(e, -1)]);
/** The kerb nearest to a place: on the side of the street where the place lies, if one may drive there. */
export function spotAt(net: Net, x: number, z: number, name?: Name, reach = 220): Spot | null {
  const h = net.map.nearest(x, z, reach, (e) => fits(net, e)); if (!h) return null; const side = h.off >= 0 ? 1 : -1, dir = net.easy[legOf(h.e, side)] ? side : (-side as 1 | -1); return spotOn(net, h.e, h.s, dir as 1 | -1, name);
}
/** What the city offers for the game: every list worked out once. */
export class Places {
  readonly known: Spot[]; readonly views: Spot[]; readonly shops: Spot[]; readonly cams: { spot: Spot; x: number; z: number; yaw: number; limit: number }[] = []; private streets: Edge[];
  constructor(readonly net: Net) {
    const all = (l: [number, number, Name][]): Spot[] => l.map(([x, z, n]) => spotAt(net, x, z, n)).filter((s): s is Spot => !!s); this.known = all(PLACES); this.views = all(VIEWS); this.shops = SHOPS.map(([x, z]) => spotAt(net, x, z, { tr: 'Oto Servis', en: 'Car Workshop' }, 400)).filter((s): s is Spot => !!s);
    this.streets = net.spots.map((i) => net.map.edges[i]).filter((e) => e.len > 60 && e.name);
    // speed cameras on the avenue and the coast road, a good way apart
    const long = net.map.edges.filter((e) => (e.name === AVENUE || COAST.includes(e.name)) && e.len > 80 && lanesOf(e, 1) > 1 && net.easy[legOf(e, 1)] && net.map.inside(e.x[0], e.z[0])).sort((a, b) => a.x[0] - b.x[0]); const near = (x: number, z: number, main: boolean): boolean => this.cams.some((c) => (c.spot.e.name === AVENUE) === main && Math.hypot(c.x - x, c.z - z) < 1050);
    for (const e of long) { const s = spotOn(net, e, e.len * 0.55, 1), p = net.map.along(e, s.s), o = e.w / 2 + 0.7; if (near(s.x, s.z, e.name === AVENUE)) continue; this.cams.push({ spot: s, x: p.x - p.tz * o, z: p.z + p.tx * o, yaw: s.yaw + Math.PI, limit: e.speed }); }
  }
  get map(): CityMap { return this.net.map; }
  /** Any street with a name, inside the area. */
  street(r: () => number): Spot { for (;;) { const e = this.streets[Math.floor(r() * this.streets.length)], q = this.map.along(e, e.len / 2); if (!this.map.inside(q.x, q.z)) continue; const d = r() < 0.5 ? 1 : -1; return spotOn(this.net, e, e.len * (0.3 + 0.4 * r()), this.net.easy[legOf(e, d)] ? d : (-d as 1 | -1)); } }
}
