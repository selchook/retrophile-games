// Istanbul Drive: people on foot. They stroll along the pavements, go round corners, wait at zebra crossings and cross
// when it is safe, stand at the bus stops and sit on the benches. Nobody is ever hit: whoever sees the car coming leaps
// aside, and a hard rule keeps every person outside its outline. Pure simulation, no view.
import { lanesOf, mouth, zebras } from './lanes';
import { AVENUE, COAST, type CityMap, type Edge } from './map';
import type { Post, Solids } from './surface';
import type { Spot } from './places';
import { benchYaw } from './things';
import { legOf, type Net } from './route';
import type { Eye, Racer, Traffic } from './traffic';

export type Mode = 'walk' | 'corner' | 'kerb' | 'cross' | 'leap' | 'stare' | 'back' | 'stand' | 'sit';
export interface Soul { id: number; x: number; z: number; yaw: number; v: number; pace: number; kind: number; seed: number; mode: Mode; t: number; e: number; side: number; s: number; dir: number; lat: number; phase: number; /** 0 standing … 1 a brisk walk. */ amp: number; tx: number; tz: number; next: { e: number; side: number; s: number; dir: number } | null; lx: number; lz: number; zebra: number; skip: number; gone: boolean }

export class Folk {
  readonly souls: Soul[] = []; /** Those who wait for the player at the kerb: placed and moved by the scene. */ readonly guests: Soul[] = []; want = 40; /** People who had to jump, since the last look. */ scared = 0; private ids = 1; private fresh = 0; private rng: () => number; private m = new Map<number, [number, number]>(); private z = new Map<number, number[]>(); private seats = new Map<number, number>(); private posts: Post[] = [];
  constructor(readonly net: Net, readonly solids: Solids, readonly traffic: Traffic, seed = 3) { let a = seed >>> 0; this.rng = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  private get map(): CityMap { return this.net.map; }
  private ends(e: Edge): [number, number] { let v = this.m.get(e.id); if (!v) this.m.set(e.id, (v = [mouth(this.map, e, 0) + 0.6, e.len - mouth(this.map, e, 1) - 0.6])); return v; }
  private stripes(e: Edge): number[] { let v = this.z.get(e.id); if (!v) this.z.set(e.id, (v = zebras(this.map, e))); return v; }
  /** A place on a pavement: side 1 = right of the street's own direction; lat 0 at the kerb … 1 at the houses. */
  private at(e: Edge, side: number, s: number, lat: number): { x: number; z: number; tx: number; tz: number } { const p = this.map.along(e, Math.max(0, Math.min(e.len, s))), o = side * (e.w / 2 + 0.45 + lat * Math.max(0, e.walk - 0.95)); return { x: p.x - p.tz * o, z: p.z + p.tx * o, tx: p.tx, tz: p.tz }; }
  private ok = (e: Edge): boolean => e.walk > 1.1 && e.cls < 7 && this.ends(e)[1] - this.ends(e)[0] > 6;

  // ---------------------------------------------------------------- coming and going

  private born(eye: Eye, first: boolean): void {
    const map = this.map, near = [...map.around(eye.x, eye.z, 90)].map((i) => map.edges[i]).filter(this.ok); if (!near.length) return; const fx = Math.sin(eye.yaw), fz = Math.cos(eye.yaw), R = this.rng;
    for (let k = 0; k < 6; k++) {
      let e = near[Math.floor(R() * near.length)]; if (e.name !== AVENUE && !COAST.includes(e.name) && R() < 0.5) e = near[Math.floor(R() * near.length)]; const [a, b] = this.ends(e), s = a + (b - a) * R(), side = R() < 0.5 ? 1 : -1, lat = 0.3 + 0.6 * R(), p = this.at(e, side, s, lat), dx = p.x - eye.x, dz = p.z - eye.z, d = Math.hypot(dx, dz); if (d > 88 || d < 6 || (!first && (d < 60 && (dx * fx + dz * fz) / d > 0.35)) || !this.solids.clear(p.x, p.z, 0.45)) continue;
      const id = this.ids++, seed = R(), dir = R() < 0.5 ? 1 : -1, q: Soul = { id, x: p.x, z: p.z, yaw: Math.atan2(p.tx * dir, p.tz * dir), v: 0, pace: 1.05 + 0.5 * R(), kind: Math.floor(R() * 4), seed, mode: 'walk', t: 0, e: e.id, side, s, dir, lat, phase: R() * 6, amp: 0, tx: 0, tz: 0, next: null, lx: 0, lz: 0, zebra: -1, skip: -1, gone: false };
      // some wait for the bus, some sit on a bench, some only stand and talk
      const luck = R(); if (luck < 0.12) { const st = map.stops.find((o) => { const f = map.edges[o.e], w = this.at(f, o.side, o.s, 0.5); return Math.hypot(w.x - eye.x, w.z - eye.z) < 85 && this.count(o.e, o.s) < 4; }); if (st) { const f = map.edges[st.e], w = this.at(f, st.side, st.s + (R() - 0.5) * 5, 0.25 + 0.3 * R()); q.x = w.x; q.z = w.z; q.yaw = Math.atan2(w.tz * st.side, -w.tx * st.side) + (R() - 0.5); q.mode = 'stand'; q.e = st.e; q.s = st.s; q.side = st.side; } }
      else if (luck < 0.26) { const i = map.benches.findIndex((o, j) => Math.hypot(o.x - eye.x, o.z - eye.z) < 85 && !this.seats.has(j)); if (i >= 0) { const o = map.benches[i], turned = benchYaw(map, o.x, o.z); this.seats.set(i, id); q.x = o.x; q.z = o.z; q.yaw = turned; q.mode = 'sit'; q.next = null; } } else if (luck < 0.33) q.mode = 'stand';
      this.souls.push(q); return;
    }
  }
  private count(e: number, s: number): number { return this.souls.filter((q) => q.mode === 'stand' && q.e === e && Math.abs(q.s - s) < 1).length; }
  /** Somebody at the kerb beside a place where the car will stop. */
  guest(sp: Spot, seed: number): Soul { const p = this.at(sp.e, sp.dir, sp.s, 0.12), k = (seed * 0.000977 + 0.13) % 1, q: Soul = { id: this.ids++, x: p.x, z: p.z, yaw: Math.atan2(sp.x - p.x, sp.z - p.z), v: 0, pace: 1.3, kind: Math.floor(k * 4), seed: k, mode: 'stare', t: 0, e: sp.e.id, side: sp.dir, s: sp.s, dir: sp.dir, lat: 0.5, phase: 0, amp: 0, tx: p.x, tz: p.z, next: null, lx: 0, lz: 0, zebra: -1, skip: -1, gone: false }; this.guests.push(q); return q; }
  /** A guest goes: into the car (out of sight), or off along the pavement. */
  part(q: Soul, walk: boolean): void { const i = this.guests.indexOf(q); if (i >= 0) this.guests.splice(i, 1); if (walk) { q.mode = 'back'; q.t = 0; this.souls.push(q); } }
  fill(eye: Eye): void { this.souls.length = 0; this.seats.clear(); for (let i = 0; i < this.want * 2 && this.souls.length < this.want; i++) this.born(eye, true); }

  // ---------------------------------------------------------------- a moment

  run(dt: number, eye: Eye, me: Racer | null): void {
    const map = this.map, feet = this.traffic.feet; feet.clear(); this.fresh -= dt; if (this.fresh <= 0 && this.souls.length < this.want) { this.fresh = 0.12; this.born(eye, false); }
    for (let i = this.souls.length - 1; i >= 0; i--) { const q = this.souls[i], d = Math.hypot(q.x - eye.x, q.z - eye.z); if (d > 105 || (this.souls.length > this.want && d > 45)) { this.souls.splice(i, 1); for (const [k, v] of this.seats) if (v === q.id) this.seats.delete(k); } }
    const sp = me ? Math.hypot(me.vx, me.vz) : 0;
    for (const q of this.souls) {
      q.t += dt; const e = map.edges[q.e]; let want = 0, gx = q.x, gz = q.z; if (me) this.beware(q, me, sp);
      switch (q.mode) {
        case 'walk': {
          const [a, b] = this.ends(e); q.s += q.dir * q.pace * dt; want = q.pace; const p = this.at(e, q.side, q.s, q.lat); gx = p.x; gz = p.z;
          for (const [n, z] of this.stripes(e).entries()) if (n !== q.skip && Math.abs(q.s - z) < 0.6) { q.skip = n; if (((q.seed * 97 + n * 0.37 + q.id * 0.13) % 1) < 0.5) { q.mode = 'kerb'; q.t = 0; q.zebra = z; } }
          if ((q.dir > 0 ? q.s > b : q.s < a) && q.mode === 'walk') this.round(q, e); break;
        }
        case 'corner': { const n = q.next!, f = map.edges[n.e], p = this.at(f, n.side, n.s, q.lat); gx = p.x; gz = p.z; want = q.pace; if (Math.hypot(p.x - q.x, p.z - q.z) < 0.5 || q.t > 25) { q.e = n.e; q.side = n.side; q.s = n.s; q.dir = n.dir; q.next = null; q.skip = -1; q.mode = 'walk'; } break; }
        case 'kerb': { const p = map.along(e, q.zebra), o = q.side * (e.w / 2 + 0.4); gx = p.x - p.tz * o; gz = p.z + p.tx * o; const d = Math.hypot(gx - q.x, gz - q.z); want = d > 0.35 ? q.pace : 0; if (d < 0.5) { if (this.lit(e) !== 0) this.step(feet, e.id, q.zebra); if (q.t > 1 && this.clear(e, q, me, sp)) { q.mode = 'cross'; q.t = 0; } else if (q.t > 34) { q.mode = 'walk'; q.s = q.zebra; } } break; }
        case 'cross': { const p = map.along(e, q.zebra), o = -q.side * (e.w / 2 + 0.6); gx = p.x - p.tz * o; gz = p.z + p.tx * o; want = q.pace * 1.25; this.step(feet, e.id, q.zebra); if (Math.hypot(gx - q.x, gz - q.z) < 0.5) { q.side = -q.side; q.s = q.zebra; q.mode = 'walk'; q.dir = q.seed * 10 % 1 < 0.5 ? 1 : -1; } break; }
        case 'leap': { q.x += q.lx * dt; q.z += q.lz * dt; const k = Math.exp(-dt * 2.6); q.lx *= k; q.lz *= k; if (q.t > 0.65) { q.mode = 'stare'; q.t = 0; } break; }
        case 'stare': { if (me) q.yaw = turn(q.yaw, Math.atan2(me.x - q.x, me.z - q.z), dt * 5); if (q.t > 2.2) { q.mode = 'back'; q.t = 0; const n = map.nearest(q.x, q.z, 40, this.ok); if (n) { q.e = n.e.id; q.side = n.off > 0 ? 1 : -1; const [a, b] = this.ends(n.e); q.s = Math.max(a, Math.min(b, n.s)); } else q.mode = 'stand'; } break; }
        case 'back': { const p = this.at(e, q.side, q.s, q.lat); gx = p.x; gz = p.z; want = q.pace * 1.3; if (Math.hypot(gx - q.x, gz - q.z) < 0.4 || q.t > 14) q.mode = 'walk'; break; }
        case 'stand': if (q.t > 25 + q.seed * 60) { q.mode = 'back'; q.t = 0; } break; case 'sit': break;
      }
      // the step itself: towards the goal, round the posts in the way
      q.v += (want - q.v) * Math.min(1, dt * 5); q.amp += ((q.mode === 'leap' ? 0 : Math.min(1.25, q.v / 1.3)) - q.amp) * Math.min(1, dt * 7); if (want > 0) { const dx = gx - q.x, dz = gz - q.z, d = Math.hypot(dx, dz), v = Math.min(q.v * (d > 1 ? 1.35 : 1), d / dt); if (d > 0.02) { q.x += (dx / d) * v * dt; q.z += (dz / d) * v * dt; q.yaw = turn(q.yaw, q.mode === 'walk' && d < 0.6 ? this.along(e, q) : Math.atan2(dx, dz), dt * 7); } } q.phase += (q.v * dt * Math.PI) / 0.72;
      if (want > 0) for (const o of this.solids.postsNear(q.x, q.z, 0.45, this.posts)) { const dx = q.x - o.x, dz = q.z - o.z, d = Math.hypot(dx, dz) || 0.01, out = 0.45 + o.r - d, fx = Math.sin(q.yaw), fz = Math.cos(q.yaw), k = dx * fz - dz * fx >= 0 ? 1 : -1; q.x += (dx / d) * out * 0.5 + fz * k * out * 0.4; q.z += (dz / d) * out * 0.5 - fx * k * out * 0.4; }
      if (me) this.keepOut(q, me);
    }
  }
  private along(e: Edge, q: Soul): number { const p = this.map.along(e, Math.max(0, Math.min(e.len, q.s))); return Math.atan2(p.tx * q.dir, p.tz * q.dir); }
  private step(feet: Map<number, number[]>, e: number, s: number): void { const l = feet.get(e); if (l) l.push(s); else feet.set(e, [s]); }
  /** -1 a crossing without lights, 0 red man, else seconds of green. */
  private lit(e: Edge): number { const d = lanesOf(e, 1) ? 1 : -1, m = Math.max(this.traffic.man(legOf(e, d)), lanesOf(e, -d) ? this.traffic.man(legOf(e, -d)) : -1); return m; }
  private clear(e: Edge, q: Soul, me: Racer | null, sp: number): boolean {
    const man = this.lit(e), need = e.w / (q.pace * 1.2) + 0.6; if (man >= 0) { if (man < need) return false; } const p = this.map.along(e, q.zebra), x = p.x, z = p.z; if (me && sp > 1.5) { const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz), to = (dx * me.vx + dz * me.vz) / (d * sp || 1); if (d < 9 || (to > 0.8 && d / sp < need + 0.7 && d < 70)) return false; }
    if (man < 0) for (const c of this.traffic.cars) { const dx = x - c.px, dz = z - c.pz, d = Math.hypot(dx, dz); if (d < 60 && c.v > 1.2 && (dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw)) / (d || 1) > 0.85 && (d < 6 || d / c.v < 1.6)) return false; } return true;
  }
  /** Round the corner of the block: the pavement of the next street, or back where it came from. */
  private round(q: Soul, e: Edge): void {
    const map = this.map, end = q.dir > 0 ? 1 : 0, n = end ? e.b : e.a, out = (f: Edge, away: boolean): number => { const p = map.along(f, away ? Math.min(4, f.len) : Math.max(0, f.len - 4)), k = away ? 1 : -1; return Math.atan2(p.tx * k, p.tz * k); }; const mine = out(e, !end), right = (q.side > 0) === !end; let best: { e: Edge; away: boolean } | null = null, bd = 9;
    for (const i of map.nodes[n].edges) { const f = map.edges[i]; for (const away of [true, false]) { if ((away ? f.a : f.b) !== n || (f === e && away === !end)) continue; let d = right ? mine - out(f, away) : out(f, away) - mine; d = ((d % 6.2832) + 6.2832) % 6.2832; if (d < 1e-3) d = 6.28; if (d < bd) { bd = d; best = { e: f, away }; } } }
    if (best && this.ok(best.e)) { const side = (right ? -1 : 1) * (best.away ? 1 : -1), [a, b] = this.ends(best.e), s = best.away ? a : b, p = this.at(best.e, side, s, q.lat); if (Math.hypot(p.x - q.x, p.z - q.z) < 26) { q.next = { e: best.e.id, side, s, dir: best.away ? 1 : -1 }; q.mode = 'corner'; q.t = 0; return; } } q.dir = -q.dir; q.skip = -1;
  }

  // ---------------------------------------------------------------- out of the way

  private beware(q: Soul, me: Racer, sp: number): void {
    if (sp < 2.2 || q.mode === 'leap') return; const dx = q.x - me.x, dz = q.z - me.z, d = Math.hypot(dx, dz); if (d > 5 + sp * 1.0) return; const ux = me.vx / sp, uz = me.vz / sp, fwd = dx * ux + dz * uz, off = dx * uz - dz * ux; if (fwd < -me.hl || fwd > me.hl + 0.6 + sp * 0.95 || Math.abs(off) > me.hw + 0.75) return;
    const s = off >= 0 ? 1 : -1, v = 5.2 + Math.max(0, me.hw + 0.8 - Math.abs(off)) * 1.6; for (const k of [s, -s]) { const nx = q.x + uz * k * 2.2, nz = q.z - ux * k * 2.2; if (this.solids.clear(nx, nz, 0.35) || k === -s) { q.lx = uz * k * v; q.lz = -ux * k * v; break; } } q.mode = 'leap'; q.t = 0; q.next = null; q.yaw = Math.atan2(q.lx, q.lz); this.scared++; for (const [k, w] of this.seats) if (w === q.id) this.seats.delete(k);
  }
  /** Whatever else happens: outside the car's outline, always. */
  private keepOut(q: Soul, me: Racer): void {
    const fx = Math.sin(me.yaw), fz = Math.cos(me.yaw), dx = q.x - me.x, dz = q.z - me.z, a = dx * fx + dz * fz, b = dx * fz - dz * fx, hl = me.hl + 0.32, hw = me.hw + 0.32; if (Math.abs(a) >= hl || Math.abs(b) >= hw) return; const T: [number, number, number][] = [[a, Math.sign(b || 1) * hw, hw - Math.abs(b)], [a, -Math.sign(b || 1) * hw, hw + Math.abs(b)], [Math.sign(a || 1) * hl, b, hl - Math.abs(a)], [-Math.sign(a || 1) * hl, b, hl + Math.abs(a)]]; T.sort((p, r) => p[2] - r[2]);
    for (const [i, [u, w]] of T.entries()) { const x = me.x + fx * u + fz * w, z = me.z + fz * u - fx * w; if (i < 3 && !this.solids.clear(x, z, 0.22)) continue; q.x = x; q.z = z; break; } if (q.mode !== 'leap' && Math.hypot(me.vx, me.vz) > 1) { q.mode = 'stare'; q.t = 0; q.next = null; }
  }
}
function turn(a: number, b: number, k: number): number { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * Math.min(1, k); }
