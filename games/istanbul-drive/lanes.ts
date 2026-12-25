// Istanbul Drive: where things are across a street: lanes, parked cars, pavements. Offsets count from the
// centre line to the right of its direction.
import type { CityMap, Edge } from './map';

export const PARK_W = 2.05;
export const parkW = (e: Edge): number => (e.park && e.w >= 5.6 ? PARK_W : 0);
export const laneW = (e: Edge): number => (e.w - parkW(e)) / Math.max(1, e.lf + e.lb);
/** Middle of a lane; dir 1 = along the street, -1 = against it; lane 0 is the rightmost. A street too narrow for two lanes shares its middle. */
export function laneAt(e: Edge, dir: number, lane: number): number { const w = laneW(e); if (e.lf + e.lb === 2 && e.lb === 1 && w < 2.35) return dir * Math.min(0.75, w * 0.3) - parkW(e) / 2; return dir > 0 ? e.w / 2 - parkW(e) - w * (lane + 0.5) : -(e.w / 2 - w * (lane + 0.5)); }
export const lanesOf = (e: Edge, dir: number): number => (dir > 0 ? e.lf : e.lb);
/** How far a street's own surface reaches past a node before the junction ends: marks and stop lines keep clear of it. */
export function mouth(map: CityMap, e: Edge, end: 0 | 1): number {
  const n = map.nodes[end ? e.b : e.a]; let r = 0, k = 0; for (const id of n.edges) { const o = map.edges[id]; if (id === e.id || o.cls === 7) continue; k++; const at = o.a === (end ? e.b : e.a) ? 0 : 1, p = map.along(o, at ? o.len : 0), q = map.along(e, end ? e.len : 0), cross = Math.abs(p.tx * q.tz - p.tz * q.tx); if (cross > 0.35) r = Math.max(r, o.w / 2 / Math.max(0.5, cross)); else r = Math.max(r, 0.5); }
  return k < 1 ? 0 : k === 1 && r <= 0.5 ? 0 : Math.min(r + 1.2, e.len * 0.45);
}
