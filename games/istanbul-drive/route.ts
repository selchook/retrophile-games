// Istanbul Drive: the streets as a net to drive on: which way each may be used, the part of the net from which every
// other place can be reached, and the quickest way between two places. Pure data.
import { CityMap, type Edge } from './map';
import { laneAt, lanesOf, mouth } from './lanes';

/** A street used one way: twice its id, plus one against its direction. */
export const legOf = (e: Edge, dir: number): number => e.id * 2 + (dir > 0 ? 0 : 1);
export interface Way { legs: number[]; len: number; time: number; /** Where on the first and the last street. */ s0: number; s1: number }

export class Net {
  /** Legs one can always leave and always come back to. */ readonly good: Uint8Array; /** The same without ever turning round in a dead end: the streets for the game's targets. */ readonly easy: Uint8Array; private out: number[][]; readonly m0: Float32Array; readonly m1: Float32Array; readonly spots: number[] = [];
  constructor(readonly map: CityMap) {
    const E = map.edges, N = E.length * 2; this.out = Array.from({ length: N }, () => []); this.m0 = new Float32Array(E.length); this.m1 = new Float32Array(E.length); const back: number[][] = Array.from({ length: N }, () => []);
    for (const e of E) { this.m0[e.id] = mouth(map, e, 0); this.m1[e.id] = mouth(map, e, 1); }
    for (const e of E) for (const d of [1, -1]) { if (!e.net || !lanesOf(e, d)) continue; const a = legOf(e, d), n = map.nodes[d > 0 ? e.b : e.a]; for (const id of n.edges) { const o = E[id]; if (!o.net) continue; for (const q of [1, -1]) { if ((q > 0 ? o.a : o.b) !== (d > 0 ? e.b : e.a) || !lanesOf(o, q)) continue; if (o === e && n.edges.filter((k) => E[k].net).length > 1) continue; const b = legOf(o, q); this.out[a].push(b); back[b].push(a); } } }
    // the largest set of legs that all reach each other
    const seen = (from: number, g: number[][], turn = true): Uint8Array => { const s = new Uint8Array(N), q = [from]; s[from] = 1; while (q.length) { const u = q.pop()!; for (const v of g[u]) if (!s[v] && (turn || v >> 1 !== u >> 1)) { s[v] = 1; q.push(v); } } return s; }; let best = new Uint8Array(N), most = 0;
    for (let k = 0; k < 6; k++) { const pick = E.filter((e) => e.net && e.lf > 0 && e.len > 40)[k * 97]; if (!pick) break; const a = seen(legOf(pick, 1), this.out), b = seen(legOf(pick, 1), back), c = a.map((v, i) => v & b[i]), n = c.reduce((x, y) => x + y, 0); if (n > most) { most = n; best = c as Uint8Array<ArrayBuffer>; } if (most > N * 0.2) break; }
    let easy = new Uint8Array(N); most = 0; for (let k = 0; k < 8 && most < N * 0.2; k++) { const pick = E.filter((e) => best[legOf(e, 1)] && e.len > 40)[k * 61]; if (!pick) break; const a = seen(legOf(pick, 1), this.out, false), b = seen(legOf(pick, 1), back, false), c = a.map((v, i) => v & b[i]), n = c.reduce((x, y) => x + y, 0); if (n > most) { most = n; easy = c as Uint8Array<ArrayBuffer>; } } this.easy = easy;
    this.good = best; for (let i = 0; i < N; i++) if (best[i]) this.out[i] = this.out[i].filter((v) => best[v]); for (const e of E) if ((easy[legOf(e, 1)] || easy[legOf(e, -1)]) && e.len > 30) this.spots.push(e.id);
  }
  /** The street a car is on and which way it goes there. Of two carriageways side by side it is the one that runs the car's way, if the car stands on it. */
  under(x: number, z: number, yaw: number, reach: number, ok: (e: Edge) => boolean = (e) => e.net): { e: Edge; s: number; off: number; d: number; dir: 1 | -1; dot: number } | null {
    const not = new Set<number>(); let first: { e: Edge; s: number; off: number; d: number; dir: 1 | -1; dot: number } | null = null;
    for (let k = 0; k < 4; k++) {
      const h = this.map.nearest(x, z, k ? Math.min(reach, 16) : reach, (e) => ok(e) && !not.has(e.id)); if (!h) break; const p = this.map.along(h.e, h.s), dot = Math.sin(yaw) * p.tx + Math.cos(yaw) * p.tz, dir = dot >= 0 ? 1 : -1, r = { ...h, dir: dir as 1 | -1, dot };
      if (lanesOf(h.e, dir) && (!first || (h.d < h.e.w / 2 + 1 && Math.abs(dot) > 0.6))) return r; first ??= r; not.add(h.e.id);
    }
    return first;
  }
  next(leg: number): readonly number[] { return this.out[leg]; }
  edge(leg: number): Edge { return this.map.edges[leg >> 1]; }
  dir(leg: number): 1 | -1 { return leg & 1 ? -1 : 1; }
  /** How much the way turns from one leg into the next: radians, positive to the right. */
  bend(a: number, b: number): number { const e = this.edge(a), o = this.edge(b), p = this.map.along(e, this.dir(a) > 0 ? e.len - 0.1 : 0.1), da = this.dir(a), q = this.map.along(o, this.dir(b) > 0 ? 0.1 : o.len - 0.1), db = this.dir(b), ax = p.tx * da, az = p.tz * da, bx = q.tx * db, bz = q.tz * db; return Math.atan2(ax * bz - az * bx, ax * bx + az * bz); }
  /** The quickest way from a place on a street to another; dir 0 = either way round at the start. */
  way(from: Edge, s0: number, dir: number, to: Edge, s1: number): Way | null {
    const N = this.map.edges.length * 2, cost = new Float32Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N), heap: [number, number][] = []; const pace = (e: Edge): number => (e.speed / 3.6) * (e.cls <= 3 ? 0.8 : 0.62);
    const push = (c: number, v: number): void => { let i = heap.length; heap.push([c, v]); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= c) break; heap[i] = heap[p]; i = p; } heap[i] = [c, v]; }, pop = (): [number, number] => { const r = heap[0], l = heap.pop()!; if (heap.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[k][0] >= l[0]) break; heap[i] = heap[k]; i = k; } heap[i] = l; } return r; };
    const straight = from === to && [1, -1].find((d) => (dir === 0 || dir === d) && lanesOf(from, d) && (s1 - s0) * d > 0); if (straight) { const len = Math.abs(s1 - s0); return { legs: [legOf(from, straight)], len, time: len / ((from.speed / 3.6) * 0.85), s0, s1 }; }
    const starts: number[] = []; for (const d of [1, -1]) if (lanesOf(from, d) && (dir === 0 || d === dir || !lanesOf(from, dir))) { const v = legOf(from, d); starts.push(v); cost[v] = (d > 0 ? from.len - s0 : s0) / pace(from); push(cost[v], v); }
    let end = -1; while (heap.length) { const [c, v] = pop(); if (done[v]) continue; /* the target lies behind on the same street: once round and back */ const again = from === to && prev[v] < 0; if (!again) { done[v] = 1; if (this.edge(v) === to) { end = v; break; } } else cost[v] = Infinity; for (const o of this.out[v]) { if (done[o]) continue; const e = this.edge(o), b = Math.abs(this.bend(v, o)), n = c + e.len / pace(e) + (b > 0.5 ? 2 + b * 2 : 0) + (o >> 1 === v >> 1 ? 25 : 0) + (e.cls >= 4 ? 1.5 : 0); if (n < cost[o]) { cost[o] = n; prev[o] = v; push(n, o); } } }
    if (end < 0) return null; const legs = [end]; let v = end; while (prev[v] >= 0) { v = prev[v]; legs.push(v); if (from === to && starts.includes(v)) break; if (legs.length > 3000) return null; } legs.reverse(); let len = 0, time = 0; legs.forEach((l, i) => { const e = this.edge(l), d = this.dir(l), g = Math.max(0, i === 0 ? (d > 0 ? from.len - s0 : s0) : i === legs.length - 1 ? (d > 0 ? s1 : to.len - s1) : e.len); len += g; time += g / ((e.speed / 3.6) * 0.85) + (i && Math.abs(this.bend(legs[i - 1], l)) > 0.5 ? 2.5 : 0); }); return { legs, len, time, s0, s1 };
  }
  /** Points along a way on the lane it uses, a few metres apart: for the map, the arrows and the driver of the tests. */
  line(w: Way, gap = 4, lane = 0): { x: number; z: number; leg: number }[] {
    const out: { x: number; z: number; leg: number }[] = [], map = this.map; w.legs.forEach((l, i) => { const e = this.edge(l), d = this.dir(l), first = i === 0, last = i === w.legs.length - 1; let a = first ? w.s0 : d > 0 ? this.m0[e.id] : e.len - this.m1[e.id], b = last ? w.s1 : d > 0 ? e.len - this.m1[e.id] : this.m0[e.id]; if ((b - a) * d < 0) { a = b = (a + b) / 2; } const n = Math.max(1, Math.round(Math.abs(b - a) / gap)), off = laneAt(e, d, Math.min(lane, lanesOf(e, d) - 1));
      const pts: { x: number; z: number; leg: number }[] = []; for (let k = 0; k <= n; k++) { const p = map.along(e, a + ((b - a) * k) / n); pts.push({ x: p.x - p.tz * off, z: p.z + p.tx * off, leg: l }); }
      if (out.length) { const j = this.join(w.legs[i - 1], l, out[out.length - 1], pts[0], gap); out.push(...j.map((q) => ({ ...q, leg: l }))); } out.push(...pts); }); return out;
  }
  /** The curve through a junction, from the end of one lane to the start of the next, without its ends. */
  join(a: number, b: number, p: { x: number; z: number }, q: { x: number; z: number }, gap = 2): { x: number; z: number }[] {
    const e = this.edge(a), o = this.edge(b), da = this.dir(a), db = this.dir(b), t = this.map.along(e, da > 0 ? e.len - this.m1[e.id] : this.m0[e.id]), u = this.map.along(o, db > 0 ? this.m0[o.id] : o.len - this.m1[o.id]), D = Math.hypot(q.x - p.x, q.z - p.z), k = D * (Math.abs(this.bend(a, b)) > 2.4 ? 0.9 : 0.42), ax = p.x + t.tx * da * k, az = p.z + t.tz * da * k, bx = q.x - u.tx * db * k, bz = q.z - u.tz * db * k, n = Math.max(2, Math.round((D * 1.15) / gap)), out: { x: number; z: number }[] = [];
    for (let i = 1; i < n; i++) { const s = i / n, r = 1 - s, c0 = r * r * r, c1 = 3 * r * r * s, c2 = 3 * r * s * s, c3 = s * s * s; out.push({ x: p.x * c0 + ax * c1 + bx * c2 + q.x * c3, z: p.z * c0 + az * c1 + bz * c2 + q.z * c3 }); } return out;
  }
}
