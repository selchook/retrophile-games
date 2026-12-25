// Istanbul Drive: the city on paper: a road map drawn from the same data the streets are built from (OpenStreetMap
// contributors). The round map on the dashboard and the map screen both draw it; nothing in it is a picture.
import { AVENUE, COAST, G, type CityMap, type Edge } from './map';
import { KIND_COLOR, css, icon, shade, type C, type Icon } from './paint';
import type { Kind } from './day';

/** What part of the city, how large (pixels a metre), which heading is up (north: Math.PI). */
export interface View { x: number; z: number; k: number; up: number; w: number; h: number }
export interface Mark { x: number; z: number; kind: Icon; color: number; /** Stays at the rim of the round map when it lies further out. */ far?: boolean; big?: boolean }
export const NORTH = Math.PI;
const T = Math.PI * 2, INKS = { sea: '#a4cbd3', land: '#f0e7d0', house: '#ddd0b4', edge: '#cbbb98', case: '#b9a67e', rail: '#7d7364', way: '#c22c1e', wayCase: '#fff6e2' };
const FLOOR: Record<number, string> = { [G.plot]: INKS.land, [G.road]: INKS.land, [G.walk]: INKS.land, [G.grass]: '#c5d6a2', [G.sand]: '#efdda6', [G.cycle]: INKS.land, [G.path]: '#e9dcb9', [G.pitch]: '#aecb93', [G.pier]: '#d8caac', [G.plaza]: '#eadfc4', [G.median]: '#c5d6a2', [G.rock]: '#cdc3ae', [G.yard]: INKS.land };
/** Streets from the least to the greatest: width in metres, the least width in pixels, colour, from which scale on. */
const ROADS = [{ m: 4, px: 0.8, col: '#fffdf6', from: 0.5 }, { m: 7, px: 1, col: '#fffdf6', from: 0.16 }, { m: 9, px: 1.8, col: '#fffdf6', from: 0 }, { m: 11, px: 2.6, col: '#fff3c9', from: 0 }, { m: 12, px: 3.4, col: '#ffdc73', from: 0 }, { m: 13, px: 3.8, col: '#f5a63c', from: 0 }] as const;
const rank = (e: Edge): number => (e.name === AVENUE ? 5 : COAST.includes(e.name) ? 4 : e.cls <= 2 ? 3 : e.cls === 3 ? 2 : e.cls === 7 || !e.net ? 0 : 1);
interface Leaf { floor: Map<string, Path2D>; houses: Path2D | null; roads: (Path2D | null)[] }

export class Atlas {
  private leaves: (Leaf | null | undefined)[]; private bits: Map<number, [Edge, number][]> | null = null; private rail = new Path2D(); private play = new Path2D();
  /** The whole city at a small scale, painted a little at a time. */
  base: HTMLCanvasElement | null = null; readonly bx = -2960; readonly bz = -3280; readonly bw = 6080; readonly bh = 5120; readonly bk = 0.34; private job: Generator<void> | null = null; ready = false;
  constructor(readonly map: CityMap) {
    this.leaves = new Array(map.nx * map.ny); for (const r of map.rails) for (let i = 0; i < r.x.length; i++) if (i) this.rail.lineTo(r.x[i], r.z[i]); else this.rail.moveTo(r.x[i], r.z[i]);
    const p = map.play; for (let i = 0; i < p.x.length; i++) if (i) this.play.lineTo(p.x[i], p.z[i]); else this.play.moveTo(p.x[i], p.z[i]); this.play.closePath();
  }
  /** Which stretches of street lie in which chunk. */
  private sorted(): Map<number, [Edge, number][]> { if (!this.bits) { this.bits = new Map(); for (const e of this.map.edges) for (let i = 0; i + 1 < e.x.length; i++) { const n = Math.max(1, Math.ceil((e.s[i + 1] - e.s[i]) / 80)); for (let q = 0; q < n; q++) { const u = (q + 0.5) / n, c = this.map.chunkAt(e.x[i] + (e.x[i + 1] - e.x[i]) * u, e.z[i] + (e.z[i + 1] - e.z[i]) * u); if (c < 0) continue; const l = this.bits.get(c); if (l) l.push([e, i + q / n]); else this.bits.set(c, [[e, i + q / n]]); } } } return this.bits; }
  private leaf(c: number): Leaf | null {
    const got = this.leaves[c]; if (got !== undefined) return got; const m = this.map, floor = new Map<string, Path2D>(), roads: (Path2D | null)[] = ROADS.map(() => null); let houses: Path2D | null = null;
    for (const p of m.pieces[c] ?? []) { const col = FLOOR[p.cls] ?? INKS.land; let q = floor.get(col); if (!q) floor.set(col, (q = new Path2D())); for (const r of p.rings) { for (let i = 0; i < r.length; i += 2) if (i) q.lineTo(r[i], r[i + 1]); else q.moveTo(r[i], r[i + 1]); q.closePath(); } }
    for (const h of m.houseOf[c]) { houses ??= new Path2D(); for (let i = 0; i < h.x.length; i++) if (i) houses.lineTo(h.x[i], h.z[i]); else houses.moveTo(h.x[i], h.z[i]); houses.closePath(); }
    for (const [e, u] of this.sorted().get(c) ?? []) { const i = Math.floor(u), n = Math.max(1, Math.ceil((e.s[i + 1] - e.s[i]) / 80)), a = u - i, b = a + 1 / n, k = rank(e), p = (roads[k] ??= new Path2D()), dx = e.x[i + 1] - e.x[i], dz = e.z[i + 1] - e.z[i]; p.moveTo(e.x[i] + dx * a, e.z[i] + dz * a); p.lineTo(e.x[i] + dx * b, e.z[i] + dz * b); }
    if (!floor.size) { const [x, z] = m.corner(c), h = m.chunk / 2; if ((x + h + 2600) * 4300 - (z + h + 3300) * 5700 > 0) { const q = new Path2D(); q.rect(x, z, m.chunk, m.chunk); floor.set(INKS.land, q); } } // beyond the data: land on the avenue's far side, the sea on the other
    return (this.leaves[c] = floor.size || houses || roads.some(Boolean) ? { floor, houses, roads } : null);
  }
  /** Chunks a view shows. */
  private seen(v: View): number[] {
    const m = this.map, n = Math.abs(Math.sin(v.up)) < 1e-6, R = Math.hypot(v.w, v.h) / 2 / v.k, rx = (n ? v.w / 2 / v.k : R) + 20, rz = (n ? v.h / 2 / v.k : R) + 20, out: number[] = [], half = m.chunk / 2;
    for (let j = Math.max(0, Math.floor((v.z - rz - m.z0) / m.chunk)); j <= Math.min(m.ny - 1, Math.floor((v.z + rz - m.z0) / m.chunk)); j++) for (let i = Math.max(0, Math.floor((v.x - rx - m.x0) / m.chunk)); i <= Math.min(m.nx - 1, Math.floor((v.x + rx - m.x0) / m.chunk)); i++) { if (!n && Math.hypot(m.x0 + i * m.chunk + half - v.x, m.z0 + j * m.chunk + half - v.z) > R + half * 1.45 + 10) continue; out.push(j * m.nx + i); }
    return out;
  }
  /** Sets the canvas to metres for a view. */
  private aim(c: C, v: View): void { c.translate(v.w / 2, v.h / 2); c.rotate(v.up + Math.PI); c.scale(v.k, v.k); c.translate(-v.x, -v.z); }
  private *steps(c: C, l: number[], k: number): Generator<void> {
    c.lineCap = 'round'; c.lineJoin = 'round'; const leaves = l.map((q) => this.leaf(q)).filter((q): q is Leaf => !!q); let n = 0;
    for (const f of leaves) { c.lineWidth = 0.7 / k; for (const [col, p] of f.floor) { c.fillStyle = c.strokeStyle = col; c.fill(p, 'evenodd'); c.stroke(p); } if (++n % 6 === 0) yield; }
    if (k > 0.25) { c.fillStyle = INKS.house; c.strokeStyle = INKS.edge; c.lineWidth = 0.6 / k; for (const f of leaves) { if (!f.houses) continue; c.fill(f.houses); if (k > 0.8) c.stroke(f.houses); if (++n % 6 === 0) yield; } }
    c.strokeStyle = INKS.rail; c.lineWidth = Math.max(2, 1.6 / k); c.stroke(this.rail); c.strokeStyle = '#efe6d2'; c.lineWidth = Math.max(1, 0.8 / k); c.setLineDash([9 / Math.min(1, k * 1.6), 9 / Math.min(1, k * 1.6)]); c.stroke(this.rail); c.setLineDash([]); yield;
    for (let r = 0; r < ROADS.length; r++) { const q = ROADS[r]; if (k < q.from) continue; c.strokeStyle = INKS.case; c.lineWidth = Math.max(q.m, q.px / k) + 1.6 / k; for (const f of leaves) { const p = f.roads[r]; if (p) c.stroke(p); if (++n % 24 === 0) yield; } }
    for (let r = 0; r < ROADS.length; r++) { const q = ROADS[r]; if (k < q.from) continue; c.strokeStyle = q.col; c.lineWidth = Math.max(q.m, q.px / k); for (const f of leaves) { const p = f.roads[r]; if (p) c.stroke(p); if (++n % 24 === 0) yield; } }
  }
  /** Draws the city into a canvas. */
  draw(c: C, v: View): void { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = INKS.sea; c.fillRect(0, 0, v.w, v.h); this.aim(c, v); for (const _ of this.steps(c, this.seen(v), v.k)) void _; c.restore(); }
  /** Goes on with the small picture of the whole city for a few milliseconds; true when it is done. */
  work(ms: number): boolean {
    if (this.ready) return true; if (!this.job) { const cv = (this.base = document.createElement('canvas')); cv.width = Math.round(this.bw * this.bk); cv.height = Math.round(this.bh * this.bk); const c = cv.getContext('2d')!, v: View = { x: this.bx + this.bw / 2, z: this.bz + this.bh / 2, k: this.bk, up: NORTH, w: cv.width, h: cv.height }; c.fillStyle = INKS.sea; c.fillRect(0, 0, cv.width, cv.height); this.aim(c, v); this.job = this.steps(c, this.seen(v), this.bk); }
    const t = performance.now(); do { if (this.job.next().done) { this.ready = true; this.job = null; return true; } } while (performance.now() - t < ms); return false;
  }
  /** The small picture, enlarged: quick, for a map on the move. */
  sketch(c: C, v: View): void { this.work(1e9); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = INKS.sea; c.fillRect(0, 0, v.w, v.h); this.aim(c, v); c.imageSmoothingQuality = 'high'; c.drawImage(this.base!, this.bx, this.bz, this.bw, this.bh); c.restore(); }
  /** What lies outside the part one can drive in goes pale. */
  veil(c: C, v: View): void { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); this.aim(c, v); const p = new Path2D(); p.rect(v.x - 2e4, v.z - 2e4, 4e4, 4e4); p.addPath(this.play); c.fillStyle = 'rgba(226,214,186,.72)'; c.fill(p, 'evenodd'); c.strokeStyle = 'rgba(150,60,30,.55)'; c.lineWidth = 2 / v.k; c.setLineDash([10 / v.k, 7 / v.k]); c.stroke(this.play); c.restore(); }
  /** The way still ahead. */
  way(c: C, v: View, pts: { x: number; z: number }[], from?: { x: number; z: number }): void { if (pts.length < 2) return; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); this.aim(c, v); c.lineCap = c.lineJoin = 'round'; const p = new Path2D(); if (from) p.moveTo(from.x, from.z); pts.forEach((q, i) => (i || from ? p.lineTo(q.x, q.z) : p.moveTo(q.x, q.z))); c.strokeStyle = INKS.wayCase; c.lineWidth = Math.max(9, 7.5 / v.k); c.stroke(p); c.strokeStyle = INKS.way; c.lineWidth = Math.max(5.5, 4.6 / v.k); c.stroke(p); c.restore(); }
  /** Where a place is in the picture. */
  at(v: View, x: number, z: number): [number, number] { const a = v.up + Math.PI, dx = (x - v.x) * v.k, dz = (z - v.z) * v.k; return [v.w / 2 + dx * Math.cos(a) - dz * Math.sin(a), v.h / 2 + dx * Math.sin(a) + dz * Math.cos(a)]; }
  /** The place under a point of the picture. */
  from(v: View, px: number, py: number): [number, number] { const a = -(v.up + Math.PI), dx = (px - v.w / 2) / v.k, dy = (py - v.h / 2) / v.k; return [v.x + dx * Math.cos(a) - dy * Math.sin(a), v.z + dx * Math.sin(a) + dy * Math.cos(a)]; }
}
/** An enamel pin with a sign on it. */
export function pin(c: C, x: number, y: number, r: number, k: Icon, col: number): void { c.save(); c.shadowColor = 'rgba(30,12,4,.55)'; c.shadowBlur = r * 0.35; c.shadowOffsetY = r * 0.12; c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(x, y, r, 0, T); c.fill(); c.restore(); const g = c.createLinearGradient(0, y - r, 0, y + r); g.addColorStop(0, css(shade(col, 0.25))); g.addColorStop(1, css(shade(col, -0.2))); c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 0.84, 0, T); c.fill(); icon(c, k, x, y, r * 1.12, '#fffaf0', css(col)); }
export const pinColor = (k: Kind): number => KIND_COLOR[k];
