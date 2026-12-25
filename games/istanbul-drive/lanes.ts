// Istanbul Drive: where things are across a street: lanes, parked cars, pavements. Offsets count from the
// centre line to the right of its direction.
import { AVENUE, COAST, type CityMap, type Edge } from './map';

export const PARK_W = 2.05;
export const parkW = (e: Edge): number => (e.park && e.w >= 5.6 ? PARK_W : 0);
export const laneW = (e: Edge): number => (e.w - parkW(e)) / Math.max(1, e.lf + e.lb);
/** Middle of a lane; dir 1 = along the street, -1 = against it; lane 0 is the rightmost. A street too narrow for two lanes shares its middle. */
export function laneAt(e: Edge, dir: number, lane: number): number { const w = laneW(e); if (e.lf + e.lb === 2 && e.lb === 1 && w < 2.35) return dir * Math.max(0.4, Math.min(1.12, w - 0.95)) - parkW(e) / 2; return dir > 0 ? e.w / 2 - parkW(e) - w * (lane + 0.5) : -(e.w / 2 - w * (lane + 0.5)); }
/** Two cars cannot pass each other here: the traffic uses it one way only. */
export const narrow = (e: Edge): boolean => e.lf + e.lb === 2 && e.lb === 1 && laneW(e) < 1.95;
export const lanesOf = (e: Edge, dir: number): number => (dir > 0 ? e.lf : e.lb);
/** Two streets that leave a junction side by side share their ground for a while: how far from it a car on one is clear of the other. */
function apart(map: CityMap, e: Edge, end: 0 | 1, o: Edge, at: number): number {
  const p = map.along(e, end ? e.len : 0), q = map.along(o, at ? o.len : 0), u = end ? -1 : 1, v = at ? -1 : 1; if ((p.tx * q.tx + p.tz * q.tz) * u * v < 0.5) return 0; const most = Math.min(16, e.len * 0.45, o.len * 0.45); let s = 2;
  for (; s < most; s += 1) { const a = map.along(e, end ? e.len - s : s), b = map.along(o, at ? o.len - s : s); if (Math.abs((a.x - b.x) * b.tz - (a.z - b.z) * b.tx) > 2.6) break; } return s;
}
/** How far a street's own surface reaches past a node before the junction ends: marks and stop lines keep clear of it. */
export function mouth(map: CityMap, e: Edge, end: 0 | 1): number {
  const n = map.nodes[end ? e.b : e.a]; let r = 0, k = 0; for (const id of n.edges) { const o = map.edges[id]; if (id === e.id || o.cls === 7) continue; k++; const at = o.a === (end ? e.b : e.a) ? 0 : 1, p = map.along(o, at ? o.len : 0), q = map.along(e, end ? e.len : 0), cross = Math.abs(p.tx * q.tz - p.tz * q.tx); if (cross > 0.35) r = Math.max(r, o.w / 2 / Math.max(0.5, cross)); else r = Math.max(r, 0.5, apart(map, e, end, o, at)); }
  return k < 1 ? 0 : k === 1 && r <= 0.5 ? 0 : Math.min(r + 1.2, e.len * 0.45);
}

export const isMajor = (e: Edge): boolean => e.cls <= 3 || e.name === AVENUE || COAST.includes(e.name);
/** Lights at an end of a street. */
export const lit = (map: CityMap, e: Edge, end: 0 | 1): boolean => { const n = map.nodes[end ? e.b : e.a]; return n.signal && n.edges.length > 2; };
/** Where people cross a street: the real crossings, and one before every light. */
const crossed = new Map<number, number[]>();
export function zebras(map: CityMap, e: Edge, a = mouth(map, e, 0), b = e.len - mouth(map, e, 1)): number[] {
  let Z = crossed.get(e.id); if (Z) return Z; Z = []; crossed.set(e.id, Z); if (e.cls === 7 || b - a < 3) return Z; for (const q of map.crossings) if (q.e === e.id) Z.push(Math.max(a + 2.2, Math.min(b - 2.2, q.s))); const sa = lit(map, e, 0), sb = lit(map, e, 1);
  if (isMajor(e) || sa || sb) { if (sa && !Z.some((s) => s < a + 12)) Z.push(a + 2.2); if (sb && !Z.some((s) => s > b - 12)) Z.push(b - 2.2); } return Z;
}
/** Where one stops before a junction: on the street's own measure, for its direction or against it. */
export function stopLine(map: CityMap, e: Edge, dir: number, a = mouth(map, e, 0), b = e.len - mouth(map, e, 1)): number { const end = dir > 0 ? b : a, z = zebras(map, e, a, b).filter((s) => Math.abs(s - end) < 12); return (z.length ? (dir > 0 ? Math.min(...z) : Math.max(...z)) : end) - dir * (z.length ? 2.7 : 0.6); }
