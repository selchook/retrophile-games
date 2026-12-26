// Istanbul Drive: people on foot. They stroll along the pavements, go round corners, wait at zebra crossings and cross
// when it is safe, stand at the bus stops, talk in twos and sit on the benches; by the sea some run. They go where they face:
// they turn and gather speed as a body does, and look ahead for a way round posts and each other. Nobody is ever hit: whoever
// sees the car coming runs aside, and a hard rule keeps every person outside its outline. Pure simulation, no view (gait.ts moves the limbs).
import { lanesOf, mouth, zebras } from './lanes';
import { AVENUE, COAST, G, type CityMap, type Edge } from './map';
import type { Post, Solids, Surface } from './surface';
import type { Spot } from './places';
import { benchYaw } from './things';
import { legOf, type Net } from './route';
import type { Eye, Racer, Traffic } from './traffic';
import type { Inn } from './company';
import { PERCH, way } from './onfoot';

export type Mode = 'walk' | 'corner' | 'kerb' | 'cross' | 'leap' | 'stare' | 'back' | 'stand' | 'seek' | 'sit' | 'rise';
/** The figures of people.glb: eight who walk, two who run. */
export const CAST = ['hoodie', 'shirt', 'suit', 'elder', 'jeans', 'dress', 'coat', 'granny', 'runner', 'jogger'] as const; const RUNNERS = 8, SEATED = 5; /** Quick enough on their feet to dive out of a car's way. */ const NIMBLE = [0, 1, 4, 8, 9]; const RISE = 1.05; // the last two run; the first five wear trousers and may sit down
export interface Soul { id: number; x: number; z: number; yaw: number; /** Metres a second, the way it faces. */ v: number; pace: number; /** Its figure in CAST. */ kind: number; seed: number; /** Decides at crossings and corners: a pair shares it. */ fate: number; mode: Mode; t: number; e: number; side: number; s: number; dir: number; lat: number; /** Where it looks, against the way it faces. */ look: number; tx: number; tz: number; next: { e: number; side: number; s: number; dir: number } | null; lx: number; lz: number; zebra: number; skip: number; /** Who it is with. */ mate: number; veer: number; think: number; /** In a house of taste (company.ts). */ inn?: Inn; /** Pushed: metres a second, dying away. */ kx: number; kz: number; /** A blow the view has not shown yet: metres a second in the world. */ blow: [number, number] | null; /** Dives aside instead of running. */ dive: boolean; /** Which bench it sits on. */ seat: number }

export class Folk {
  readonly souls: Soul[] = []; /** Those who wait for the player at the kerb: placed and moved by the scene. */ readonly guests: Soul[] = []; want = 40; /** The player on foot: people walk round them, cars let them cross. */ hero: Soul | null = null; /** People who had to jump, since the last look. */ scared = 0; private ids = 1; private fresh = 0; private rng: () => number; private m = new Map<number, [number, number]>(); private z = new Map<number, number[]>(); private paves = new Map<number, [number, number][]>(); private seats = new Map<number, number>(); private posts: Post[] = [];
  constructor(readonly net: Net, readonly solids: Solids, readonly traffic: Traffic, readonly ground: Surface, seed = 3) { let a = seed >>> 0; this.rng = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  private get map(): CityMap { return this.net.map; }
  private ends(e: Edge): [number, number] { let v = this.m.get(e.id); if (!v) this.m.set(e.id, (v = [mouth(this.map, e, 0) + 0.6, e.len - mouth(this.map, e, 1) - 0.6])); return v; }
  private stripes(e: Edge): number[] { let v = this.z.get(e.id); if (!v) this.z.set(e.id, (v = zebras(this.map, e))); return v; }
  /** A place on a pavement: side 1 = right of the street's own direction; lat 0 at the kerb … 1 at the houses. */
  private at(e: Edge, side: number, s: number, lat: number): { x: number; z: number; tx: number; tz: number } { const p = this.map.along(e, Math.max(0, Math.min(e.len, s))), o = side * (e.w / 2 + 0.45 + lat * Math.max(0, e.walk - 0.95)); return { x: p.x - p.tz * o, z: p.z + p.tx * o, tx: p.tx, tz: p.tz }; }
  private dry(x: number, z: number): boolean { const k = this.ground.at(x, z); return k !== G.road && k !== G.median && k !== G.rock && k !== G.none; }
  /** The stretches of one side that really have a pavement: a divided street has none along its island, only its other half. */
  private paved(e: Edge, side: number): [number, number][] {
    const key = e.id * 2 + (side > 0 ? 1 : 0); let v = this.paves.get(key); if (v) return v; this.paves.set(key, (v = [])); const [a, b] = this.ends(e), n = Math.max(2, Math.ceil((b - a) / 3)); let from = NaN;
    for (let i = 0; i <= n; i++) {
      const s = a + ((b - a) * i) / n, good = [0, 0.5, 1].every((l) => { const p = this.at(e, side, s, l); return this.dry(p.x, p.z); });
      if (good && from !== from) from = s; if (from === from && (!good || i === n)) { const to = good ? s : s - (b - a) / n, last = v[v.length - 1]; if (last && from - last[1] < 9) last[1] = to; else v.push([from, to]); from = NaN; } // a driveway does not end it
    } return (v.splice(0, v.length, ...v.filter((q) => q[1] - q[0] > 5)), v);
  }
  private stretch(e: Edge, side: number, s: number): [number, number] | null { return this.paved(e, side).find((q) => s > q[0] - 2.5 && s < q[1] + 2.5) ?? null; }
  /** What a crossing leads to: the other pavement (at a corner a few steps on), or the other half of a divided street: from its island, or without a stop where there is none. Null = nowhere. */
  private across(e: Edge, side: number, z: number): { e: Edge; side: number; z: number; then: 'walk' | 'back' | 'kerb' | 'cross' } | null {
    if (this.stretch(e, -side, z)) return { e, side: -side, z, then: 'walk' }; for (const [a, b] of this.paved(e, -side)) if (z > a - 9 && z < b + 9) return { e, side: -side, z: Math.max(a, Math.min(b, z)), then: 'back' }; const p = this.map.along(e, z), o = -side * (e.w / 2 + 0.6), n = this.map.nearest(p.x - p.tz * o, p.z + p.tx * o, 14, (f) => f !== e && f.cls < 7); if (!n) return null;
    const f = n.e, t = this.stripes(f).find((q) => Math.abs(q - n.s) < 6); if (t === undefined) return null; const r = this.map.along(f, t), to = -side * (p.tz * r.tz + p.tx * r.tx), s = to > 0 ? -1 : 1; // the halves run side by side
    return Math.abs(to) > 0.75 && this.stretch(f, -s, t) ? { e: f, side: s, z: t, then: n.off * s > f.w / 2 - 0.1 ? 'kerb' : 'cross' } : null;
  }
  /** Back to the nearest pavement. */
  private home(q: Soul): void {
    let d0 = 1e9; for (const i of this.map.around(q.x, q.z, 40)) { const e = this.map.edges[i], n = this.ok(e) ? this.map.nearest(q.x, q.z, 40, (f) => f === e) : null; if (n) for (const side of [1, -1]) for (const [a, b] of this.paved(e, side)) { const s = Math.max(a, Math.min(b, n.s)), p = this.at(e, side, s, q.lat), d = Math.hypot(p.x - q.x, p.z - q.z); if (d < d0) { d0 = d; q.e = i; q.side = side; q.s = s; } } }
    q.mode = d0 < 1e9 ? 'back' : 'stand'; q.t = 0; q.next = null;
  }
  private ok = (e: Edge): boolean => e.walk > 1.1 && e.cls < 7 && this.ends(e)[1] - this.ends(e)[0] > 6;

  // ---------------------------------------------------------------- coming and going

  private born(eye: Eye, first: boolean): void {
    const map = this.map, near = [...map.around(eye.x, eye.z, 90)].map((i) => map.edges[i]).filter(this.ok); if (!near.length) return; const fx = Math.sin(eye.yaw), fz = Math.cos(eye.yaw), R = this.rng;
    for (let k = 0; k < 12; k++) {
      let e = near[Math.floor(R() * near.length)]; if (e.name !== AVENUE && !COAST.includes(e.name) && R() < 0.5) e = near[Math.floor(R() * near.length)]; const [a, b] = this.ends(e), s = a + (b - a) * R(), side = R() < 0.5 ? 1 : -1, lat = 0.3 + 0.6 * R(), p = this.at(e, side, s, lat), dx = p.x - eye.x, dz = p.z - eye.z, d = Math.hypot(dx, dz); if (d > 88 || d < 6 || (!first && (d < 60 && (dx * fx + dz * fz) / d > 0.35)) || !this.solids.clear(p.x, p.z, 0.45) || !this.stretch(e, side, s)) continue;
      const id = this.ids++, dir = R() < 0.5 ? 1 : -1, run = R() < (COAST.includes(e.name) ? 0.3 : 0.03), kind = run ? RUNNERS + Math.floor(R() * 2) : Math.floor(R() * RUNNERS), pace = run ? 2.5 + 0.5 * R() : (kind === 3 || kind === 7 ? 0.85 : 1.1) + 0.42 * R(), q = this.soul({ id, x: p.x, z: p.z, yaw: Math.atan2(p.tx * dir, p.tz * dir), v: pace, pace, kind, seed: R(), fate: R(), e: e.id, side, s, dir, lat });
      // some wait for the bus, some sit on a bench, some only stand and talk
      const luck = run ? 1 : R(); if (luck < 0.12) { const st = map.stops.find((o) => { const f = map.edges[o.e], w = this.at(f, o.side, o.s, 0.5); return Math.hypot(w.x - eye.x, w.z - eye.z) < 85 && this.count(o.e, o.s) < 4; }); if (st) { const f = map.edges[st.e], w = this.at(f, st.side, st.s + (R() - 0.5) * 5, 0.25 + 0.3 * R()); if (!this.dry(w.x, w.z)) continue; q.x = w.x; q.z = w.z; q.yaw = Math.atan2(w.tz * st.side, -w.tx * st.side) + (R() - 0.5); q.mode = 'stand'; q.v = 0; q.e = st.e; q.s = st.s; q.side = st.side; } }
      else if (luck < 0.26) { const i = map.benches.findIndex((o, j) => Math.hypot(o.x - eye.x, o.z - eye.z) < 85 && !this.seats.has(j)); if (i >= 0) { const o = map.benches[i], turned = benchYaw(map, o.x, o.z); this.seats.set(i, id); q.seat = i; q.x = o.x + Math.sin(turned) * PERCH; q.z = o.z + Math.cos(turned) * PERCH; q.yaw = turned; q.v = 0; q.mode = 'sit'; q.t = 2 + 30 * R(); q.kind = kind % SEATED; } } else if (luck < 0.30) { q.mode = 'stand'; q.v = 0; q.yaw += (R() - 0.5) * 3; }
      this.souls.push(q); if (luck < 0.30 || run || luck > 0.62) return;
      // the rest are in twos: they stand and talk, or go side by side
      const talk = luck < 0.42, m = this.soul({ ...q, id: this.ids++, seed: R(), kind: (kind + 1 + Math.floor(R() * (RUNNERS - 1))) % RUNNERS, mate: id }); q.mate = m.id; m.pace = q.pace = Math.min(q.pace, 1.25); const wide = Math.max(0.5, e.walk - 0.95); if (talk) { q.mode = m.mode = 'stand'; q.v = m.v = 0; const a = R() * 6.28; m.x = q.x + Math.sin(a) * 0.95; m.z = q.z + Math.cos(a) * 0.95; q.yaw = a; m.yaw = a + Math.PI; if (!this.solids.clear(m.x, m.z, 0.4) || !this.dry(m.x, m.z)) { q.mate = -1; q.mode = 'walk'; return; } } else { const o = 0.66 / wide; m.lat = q.lat > 0.5 ? q.lat - o : q.lat + o; if (m.lat < 0 || m.lat > 1) { q.mate = -1; return; } const w = this.at(e, side, s, m.lat); m.x = w.x; m.z = w.z; }
      this.souls.push(m); return;
    }
  }
  private soul(o: Partial<Soul>): Soul { return { id: 0, x: 0, z: 0, yaw: 0, v: 0, pace: 1.3, kind: 0, seed: 0.5, fate: 0.5, mode: 'walk', t: 0, e: 0, side: 1, s: 0, dir: 1, lat: 0.5, look: 0, tx: 0, tz: 0, next: null, lx: 0, lz: 0, zebra: -1, skip: -1, mate: -1, veer: 0, think: 0, kx: 0, kz: 0, blow: null, dive: false, seat: -1, ...o }; }
  /** Pushed by somebody or something: it gives way a step, and the view shows the blow. */
  jolt(q: Soul, x: number, z: number): void { q.kx += x * 0.8; q.kz += z * 0.8; q.blow = q.blow ? [q.blow[0] + x, q.blow[1] + z] : [x, z]; }
  private count(e: number, s: number): number { return this.souls.filter((q) => q.mode === 'stand' && q.e === e && Math.abs(q.s - s) < 1).length; }
  /** Somebody at the kerb beside a place where the car will stop. */
  guest(sp: Spot, seed: number, kinds: readonly number[] | null = null): Soul { const p = this.at(sp.e, sp.dir, sp.s, 0.12), k = (seed * 0.000977 + 0.13) % 1, q = this.soul({ id: this.ids++, x: p.x, z: p.z, yaw: Math.atan2(sp.x - p.x, sp.z - p.z), kind: kinds ? kinds[Math.floor(k * kinds.length)] : Math.floor(k * RUNNERS), seed: k, fate: k, mode: 'stare', e: sp.e.id, side: sp.dir, s: sp.s, dir: sp.dir, tx: p.x, tz: p.z }); this.guests.push(q); return q; }
  /** Somebody at a place of the scene's own choosing. */
  stand(x: number, z: number, yaw: number, seed: number, kind = Math.floor(seed * RUNNERS)): Soul { return this.soul({ id: this.ids++, x, z, yaw, kind, seed, fate: seed, mode: 'stand' }); }
  /** A guest goes: into the car (out of sight), or off along the pavement. */
  part(q: Soul, walk: boolean): void { const i = this.guests.indexOf(q); if (i >= 0) this.guests.splice(i, 1); if (walk) { this.home(q); this.souls.push(q); } }
  fill(eye: Eye): void { this.souls.length = 0; this.seats.clear(); for (let i = 0; i < this.want * 2 && this.souls.length < this.want; i++) this.born(eye, true); }

  // ---------------------------------------------------------------- a moment

  run(dt: number, eye: Eye, me: Racer | null): void {
    const map = this.map, feet = this.traffic.feet; feet.clear(); this.fresh -= dt; if (this.fresh <= 0 && this.souls.length < this.want) { this.fresh = 0.12; this.born(eye, false); }
    for (let i = this.souls.length - 1; i >= 0; i--) { const q = this.souls[i], d = Math.hypot(q.x - eye.x, q.z - eye.z); if (d > 105 || (this.souls.length > this.want && d > 45)) { this.souls.splice(i, 1); for (const [k, v] of this.seats) if (v === q.id) this.seats.delete(k); } }
    const sp = me ? Math.hypot(me.vx, me.vz) : 0, H = this.hero; if (H) for (const i of map.around(H.x, H.z, 14)) { const e = map.edges[i]; if (!e.net) continue; for (const z of this.stripes(e)) { const p = map.along(e, z), dx = H.x - p.x, dz = H.z - p.z; if (Math.abs(dx * p.tx + dz * p.tz) < 2.4 && Math.abs(dz * p.tx - dx * p.tz) < e.w / 2 + 1.1) this.step(feet, e.id, z); } }
    for (const q of this.souls) {
      q.t += dt; const e = map.edges[q.e]; let want = 0, gx = q.x, gz = q.z, see = 0; if (me) this.beware(q, me, sp);
      switch (q.mode) {
        case 'walk': {
          const st = this.stretch(e, q.side, q.s); if (!st) { this.home(q); break; } const [a, b] = st, h = this.at(e, q.side, q.s, q.lat); q.s += q.dir * Math.max(-0.5 * dt, Math.min(2 * q.pace * dt, q.dir * ((q.x - h.x) * h.tx + (q.z - h.z) * h.tz))); want = q.pace * this.beside(q); const p = this.at(e, q.side, q.s + q.dir * (1.3 + q.pace * 0.7), q.lat); gx = p.x; gz = p.z;
          for (const [n, z] of this.stripes(e).entries()) if (n !== q.skip && Math.abs(q.s - z) < 0.6) { q.skip = n; if (((q.fate * 97 + n * 0.37 + q.e * 0.13) % 1) < 0.7 && q.kind < RUNNERS && this.across(e, q.side, z)) { q.mode = 'kerb'; q.t = 0; q.zebra = z; } }
          if (q.kind < SEATED && q.mate < 0 && q.think < dt && (q.fate * 53) % 1 < 0.22 && q.t > 6) { const i = map.benches.findIndex((o, j) => Math.hypot(o.x - q.x, o.z - q.z) < 3.4 && !this.seats.has(j)); if (i >= 0) { this.seats.set(i, q.id); q.seat = i; q.mode = 'seek'; q.t = 0; break; } }
          const left = q.dir > 0 ? b - q.s : q.s - a; if (left < 1.8 && q.mode === 'walk') { const n = this.round(q, e); if (!n) { q.dir = -q.dir; q.skip = -1; } else if (left < 0) { q.next = n; q.mode = 'corner'; q.t = 0; } } break;
        }
        case 'corner': { const n = q.next!, f = map.edges[n.e], p = this.at(f, n.side, n.s, q.lat); gx = p.x; gz = p.z; want = q.pace * this.beside(q); if (Math.hypot(p.x - q.x, p.z - q.z) < 0.9 || q.t > 25) { q.e = n.e; q.side = n.side; q.s = n.s; q.dir = n.dir; q.next = null; q.skip = -1; q.mode = 'walk'; } break; }
        case 'kerb': { const p = map.along(e, q.zebra), o = q.side * (e.w / 2 + 0.4); gx = p.x - p.tz * o; gz = p.z + p.tx * o; const off = ((q.seed * 7) % 1 - 0.5) * 1.6; gx += p.tx * off; gz += p.tz * off; const d = Math.hypot(gx - q.x, gz - q.z); want = d > 0.3 ? Math.min(q.pace, 0.35 + d * 1.4) : 0; if (d < 0.55) { q.yaw = turn(q.yaw, Math.atan2(p.tz * q.side, -p.tx * q.side), dt * 4); see = Math.sin(q.t * 1.6 + q.seed * 6) * 1.1; if (this.lit(e) !== 0) this.step(feet, e.id, q.zebra); if (q.t > 1 && this.clear(e, q.zebra, q, me, sp)) { q.mode = 'cross'; q.t = 0; } else if (q.t > 34 && this.stretch(e, q.side, q.zebra)) { q.mode = 'walk'; q.s = q.zebra; } } break; }
        case 'cross': { const p = map.along(e, q.zebra), o = -q.side * (e.w / 2 + 0.6); gx = p.x - p.tz * o; gz = p.z + p.tx * o; const off = ((q.seed * 7) % 1 - 0.5) * 1.6; gx += p.tx * off; gz += p.tz * off; want = q.pace * 1.2; see = Math.sin(q.t * 1.1 + q.seed * 6) * 0.5; this.step(feet, e.id, q.zebra); if (Math.hypot(gx - q.x, gz - q.z) < 0.7) { const n = this.across(e, q.side, q.zebra); q.side = n?.side ?? -q.side; q.s = n?.z ?? q.zebra; q.mode = n?.then ?? 'walk'; q.t = 0; if (n && n.e !== e) { q.e = n.e.id; q.zebra = n.z; break; } q.dir = (q.fate * 10) % 1 < 0.5 ? 1 : -1; } break; }
        case 'leap': { const g = q.t < 0.62 ? Math.min(1, dt * 11) : Math.min(1, dt * 7), on = q.t < 0.62 ? 1 : 0; q.tx += (q.lx * on - q.tx) * g; q.tz += (q.lz * on - q.tz) * g; q.x += q.tx * dt; q.z += q.tz * dt; q.v = Math.hypot(q.tx, q.tz); if (q.dive) { const l = Math.hypot(q.lx, q.lz) || 1, d = (way('roll', q.t) - way('roll', q.t - dt)) * 0.62; q.x += (q.lx / l) * d - q.tx * dt; q.z += (q.lz / l) * d - q.tz * dt; q.v = 0; q.yaw = turn(q.yaw, Math.atan2(q.lx, q.lz), dt * 13); if (q.t < 1.4) break; q.dive = false; } else if (on) q.yaw = turn(q.yaw, Math.atan2(q.lx, q.lz), dt * 9); if (q.t > 0.95) { q.mode = 'stare'; q.v = 0; q.t = 0; } break; }
        case 'stare': { if (me) { const to = Math.atan2(me.x - q.x, me.z - q.z); see = wrap(to - q.yaw); if (Math.abs(see) > 0.5) q.yaw = turn(q.yaw, to, dt * 3.2); } if (q.t > 2.6 + q.seed) this.home(q); break; }
        case 'back': { const p = this.at(e, q.side, q.s, q.lat); gx = p.x; gz = p.z; want = Math.min(1.7, q.pace * 1.2); if (Math.hypot(gx - q.x, gz - q.z) < 0.7 || q.t > 14) q.mode = 'walk'; break; }
        case 'stand': { const m = q.mate >= 0 ? this.who(q.mate) : null; if (m && m.mode === 'stand') { const to = Math.atan2(m.x - q.x, m.z - q.z); see = wrap(to - q.yaw); if (Math.abs(see) > 0.6) q.yaw = turn(q.yaw, to, dt * 3); } if (q.t > 25 + q.fate * 60) { q.mode = 'back'; q.t = 0; } break; }
        case 'seek': { const o = map.benches[q.seat], y = benchYaw(map, o.x, o.z), s = Math.sin(y), c = Math.cos(y), ahead = (q.x - o.x) * s + (q.z - o.z) * c, side = (q.x - o.x) * c - (q.z - o.z) * s, near = ahead > PERCH - 0.08 && Math.abs(side) < 0.6; // to its open side first, then back against it
          const a = near ? PERCH : 1.05, e = side < 0 ? -1 : 1; gx = o.x + s * a; gz = o.z + c * a; if (ahead < 0.45) { const u = Math.abs(side) < 1.1 ? [e * 1.35, Math.min(0, ahead)] : [e * 1.2, 0.95]; gx = o.x + c * u[0] + s * u[1]; gz = o.z - s * u[0] + c * u[1]; } /* from behind: round its end */ const d = Math.hypot(gx - q.x, gz - q.z); if (!near) { want = Math.min(q.pace, 0.4 + d); } else { q.v *= Math.max(0, 1 - dt * 6); const off = wrap(y - q.yaw), k = Math.min(1, (dt * 0.75) / Math.max(1e-3, d)); q.yaw += Math.max(-2.6 * dt, Math.min(2.6 * dt, off)); if (Math.abs(off) < 1.2) { q.x += (gx - q.x) * k; q.z += (gz - q.z) * k; } if (d < 0.05 && Math.abs(off) < 0.06) { q.x = gx; q.z = gz; q.yaw = y; q.v = 0; q.mode = 'sit'; q.t = 0; } } if (q.t > 14 && q.mode === 'seek') { this.up(q); this.home(q); } break; }
        case 'sit': if (q.t > 34 + q.fate * 70) { q.mode = 'rise'; q.t = 0; } break;
        case 'rise': if (q.t > RISE) { this.up(q); this.home(q); } break;
      }
      // the step itself: it turns towards the goal, or the way round what stands before it, and goes where it faces
      if (q.kx || q.kz) { const m = Math.exp(-dt * 5.5); q.x += q.kx * dt; q.z += q.kz * dt; q.kx *= m; q.kz *= m; if (Math.abs(q.kx) + Math.abs(q.kz) < 0.03) q.kx = q.kz = 0; }
      const fixed = q.mode === 'sit' || q.mode === 'rise' || (q.mode === 'seek' && Math.hypot(q.x - map.benches[q.seat].x, q.z - map.benches[q.seat].z) < 1.35); if (q.mode !== 'leap' && q.mode !== 'sit' && q.mode !== 'rise') {
        const dx = gx - q.x, dz = gz - q.z, d = Math.hypot(dx, dz); let to = d > 0.02 ? Math.atan2(dx, dz) : q.yaw; if (want > 0) { q.think -= dt; if (q.think <= 0) { q.think = 0.12 + 0.05 * q.seed; q.veer = this.wayRound(q, to, Math.min(d, 1.1 + want * 1.1)); } to += q.veer; if (q.mode === 'walk' && !q.veer && d < 1) to = this.along(e, q); }
        const off = wrap(to - q.yaw), pull = want > 0 ? want * Math.max(0, Math.cos(Math.min(1.571, Math.abs(off)))) ** 0.8 : 0; q.v += Math.max(-3.2 * dt, Math.min((want > 2 ? 2.6 : 1.7) * dt, pull - q.v)); if (want > 0) q.yaw += Math.max(-1, Math.min(1, off * 3.4 / (q.v > 0.4 ? 2.8 : 3.8))) * (q.v > 0.4 ? 2.8 : 3.8) * dt; const v = Math.min(q.v, want > 0 && d < 0.3 ? d / dt : 9); q.x += Math.sin(q.yaw) * v * dt; q.z += Math.cos(q.yaw) * v * dt;
        if (!fixed) for (const o of this.solids.postsNear(q.x, q.z, 0.30, this.posts)) { const px = q.x - o.x, pz = q.z - o.z, l = Math.hypot(px, pz) || 0.01, out = 0.30 + o.r - l; q.x += (px / l) * out; q.z += (pz / l) * out; }
        for (const o of this.souls) { if (o === q) continue; const px = q.x - o.x, pz = q.z - o.z; if (Math.abs(px) > 0.5 || Math.abs(pz) > 0.5) continue; const l = Math.hypot(px, pz) || 0.01, out = 0.46 - l; if (out > 0) { const cx = Math.sin(o.yaw) * o.v - Math.sin(q.yaw) * q.v, cz = Math.cos(o.yaw) * o.v - Math.cos(q.yaw) * q.v, hit = (cx * px + cz * pz) / l; if (hit > 1.1 && !q.blow && !q.kx) this.jolt(q, (px / l) * hit * 0.35, (pz / l) * hit * 0.35); q.x += (px / l) * out * Math.min(1, dt * 6); q.z += (pz / l) * out * Math.min(1, dt * 6); } }
      }
      // a car that comes fast and near is worth a look
      if (me && sp > 6 && q.mode !== 'leap' && q.mode !== 'kerb') { const dx = me.x - q.x, dz = me.z - q.z, l = Math.hypot(dx, dz); if (l < 7 + sp * 0.35 && (q.seed * 17) % 1 < 0.55) see = wrap(Math.atan2(dx, dz) - q.yaw); } if (Math.abs(see) > 1.9) see = 0; q.look = see;
      if (me) this.keepOut(q, me);
    }
  }
  /** A free bench within reach of somebody at a place: its number, or -1. */
  bench(x: number, z: number, r: number): number { let b = -1; this.map.benches.forEach((o, i) => { const d = Math.hypot(o.x - x, o.z - z); if (d < r && !this.seats.has(i)) { r = d; b = i; } }); return b; }
  /** The player's: taken, given back. */
  keep(i: number, on: boolean): void { if (on) this.seats.set(i, 0); else if (this.seats.get(i) === 0) this.seats.delete(i); }
  /** Leaves its bench to others. */
  private up(q: Soul): void { if (q.seat >= 0) this.seats.delete(q.seat); q.seat = -1; }
  private who(id: number): Soul | null { return this.souls.find((o) => o.id === id) ?? null; }
  /** Two who go together keep level: who is ahead slows, who is behind hurries. */
  private beside(q: Soul): number { if (q.mate < 0) return 1; const m = this.who(q.mate); if (!m || m.mode !== q.mode) { if (!m) q.mate = -1; return 1; } const f = (m.x - q.x) * Math.sin(q.yaw) + (m.z - q.z) * Math.cos(q.yaw); return Math.abs(f) > 6 ? 1 : Math.max(0.6, Math.min(1.25, 1 + f * 0.35)); }
  /** The smallest turn that leaves the next steps free of posts, walls and people, theirs reckoned on. */
  private wayRound(q: Soul, to: number, far: number): number {
    const near: Soul[] = []; for (const o of this.souls) if (o !== q && Math.abs(o.x - q.x) < 3.2 && Math.abs(o.z - q.z) < 3.2) near.push(o); const H = this.hero; if (H && Math.abs(H.x - q.x) < 3.2 && Math.abs(H.z - q.z) < 3.2) near.push(H); const posts = this.solids.postsNear(q.x, q.z, far + 0.4, this.posts); if (!near.length && !posts.length) return 0; let best = 0, least = 1e9; const v = Math.max(0.6, q.v);
    for (const a of [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95]) {
      const s = Math.sin(to + a), c = Math.cos(to + a); let cost = Math.abs(a) * 1.1 + Math.abs(a - q.veer) * 0.35 + (a < 0 ? 0 : 0.04); if (a && !this.solids.clear(q.x + s * 0.9, q.z + c * 0.9, 0.38)) cost += 4;
      for (const o of posts) { const dx = o.x - q.x, dz = o.z - q.z, f = Math.max(0, Math.min(far, dx * s + dz * c)), l = Math.hypot(dx - s * f, dz - c * f) - o.r; if (l < 0.42) cost += (0.42 - l) * 9; }
      for (const o of near) { const with_ = o.id === q.mate, ox = Math.sin(o.yaw) * o.v - s * v, oz = Math.cos(o.yaw) * o.v - c * v, dx = o.x - q.x, dz = o.z - q.z, vv = ox * ox + oz * oz, t = vv > 0.02 ? Math.max(0, Math.min(1.7, -(dx * ox + dz * oz) / vv)) : 0, l = Math.hypot(dx + ox * t, dz + oz * t), r = with_ ? 0.42 : 0.62; if (l < r) cost += ((r - l) * 5) / (0.6 + t * 0.5); }
      if (cost < least) { least = cost; best = a; }
    } return best;
  }
  private along(e: Edge, q: Soul): number { const p = this.map.along(e, Math.max(0, Math.min(e.len, q.s))); return Math.atan2(p.tx * q.dir, p.tz * q.dir); }
  private step(feet: Map<number, number[]>, e: number, s: number): void { const l = feet.get(e); if (l) l.push(s); else feet.set(e, [s]); }
  /** -1 a crossing without lights, 0 red man, else seconds of green. */
  private lit(e: Edge): number { const d = lanesOf(e, 1) ? 1 : -1, m = Math.max(this.traffic.man(legOf(e, d)), lanesOf(e, -d) ? this.traffic.man(legOf(e, -d)) : -1); return m; }
  private clear(e: Edge, at: number, q: Soul, me: Racer | null, sp: number): boolean {
    const n = at === q.zebra && e.id === q.e ? this.across(e, q.side, at) : null; if (n?.then === 'cross' && !this.clear(n.e, n.z, q, me, sp)) return false;
    const man = this.lit(e), need = e.w / (q.pace * 1.2) + 0.6; if (man >= 0) { if (man < need) return false; } const p = this.map.along(e, at), x = p.x, z = p.z; if (me && sp > 1.5) { const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz), to = (dx * me.vx + dz * me.vz) / (d * sp || 1); if (d < 9 || (to > 0.8 && d / sp < need + 0.7 && d < 70)) return false; }
    if (man < 0) for (const c of this.traffic.cars) { const dx = x - c.px, dz = z - c.pz, d = Math.hypot(dx, dz); if (d < 60 && c.v > 1.2 && (dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw)) / (d || 1) > 0.85 && (d < 6 || d / c.v < 1.6)) return false; } return true;
  }
  /** Round the corner of the block: the pavement of the next street; null = back where it came from. */
  private round(q: Soul, e: Edge): Soul['next'] {
    const map = this.map, end = q.dir > 0 ? 1 : 0, own = this.ends(e), last = this.stretch(e, q.side, q.s); if (last && (end ? own[1] - last[1] : last[0] - own[0]) > 1) return null; const n = end ? e.b : e.a, out = (f: Edge, away: boolean): number => { const p = map.along(f, away ? Math.min(4, f.len) : Math.max(0, f.len - 4)), k = away ? 1 : -1; return Math.atan2(p.tx * k, p.tz * k); }; const mine = out(e, !end), right = (q.side > 0) === !end; let best: { e: Edge; away: boolean } | null = null, bd = 9;
    for (const i of map.nodes[n].edges) { const f = map.edges[i]; for (const away of [true, false]) { if ((away ? f.a : f.b) !== n || (f === e && away === !end)) continue; let d = right ? mine - out(f, away) : out(f, away) - mine; d = ((d % 6.2832) + 6.2832) % 6.2832; if (d < 1e-3) d = 6.28; if (d < bd) { bd = d; best = { e: f, away }; } } }
    if (best && this.ok(best.e)) { const side = (right ? -1 : 1) * (best.away ? 1 : -1), [a, b] = this.ends(best.e), s = best.away ? a : b, p = this.at(best.e, side, s, q.lat); const d = Math.hypot(p.x - q.x, p.z - q.z); let wet = 0; for (let i = 0.5; i < d; i++) if (!this.dry(q.x + ((p.x - q.x) * i) / d, q.z + ((p.z - q.z) * i) / d)) wet++; if (d < 26 && wet < 5 && this.stretch(best.e, side, s)) return { e: best.e.id, side, s, dir: best.away ? 1 : -1 }; } return null;
  }

  // ---------------------------------------------------------------- out of the way

  private beware(q: Soul, me: Racer, sp: number): void {
    if (sp < 2.2 || q.mode === 'leap') return; const dx = q.x - me.x, dz = q.z - me.z, d = Math.hypot(dx, dz); if (d > 5 + sp * 1.0) return; const ux = me.vx / sp, uz = me.vz / sp, fwd = dx * ux + dz * uz, off = dx * uz - dz * ux; if (fwd < -me.hl || fwd > me.hl + 0.6 + sp * 0.95 || Math.abs(off) > me.hw + 0.75) return;
    const s = off >= 0 ? 1 : -1, v = 3.4 + Math.max(0, me.hw + 0.8 - Math.abs(off)) * 1.1; for (const k of [s, -s]) { const nx = q.x + uz * k * 2.2, nz = q.z - ux * k * 2.2; if (this.solids.clear(nx, nz, 0.35) || k === -s) { q.lx = uz * k * v; q.lz = -ux * k * v; break; } } q.dive = sp > 8.5 && NIMBLE.includes(q.kind) && q.mode !== 'sit' && q.mode !== 'rise' && fwd / sp < 0.95 && (q.seed * 29) % 1 < 0.6; q.mode = 'leap'; q.t = 0; q.next = null; q.tx = Math.sin(q.yaw) * q.v; q.tz = Math.cos(q.yaw) * q.v; q.mate = -1; this.scared++; this.up(q);
  }
  /** Whatever else happens: outside the car's outline, always. */
  private keepOut(q: Soul, me: Racer): void {
    const fx = Math.sin(me.yaw), fz = Math.cos(me.yaw), dx = q.x - me.x, dz = q.z - me.z, a = dx * fx + dz * fz, b = dx * fz - dz * fx, hl = me.hl + 0.32, hw = me.hw + 0.32; if (Math.abs(a) >= hl || Math.abs(b) >= hw) return; const T: [number, number, number][] = [[a, Math.sign(b || 1) * hw, hw - Math.abs(b)], [a, -Math.sign(b || 1) * hw, hw + Math.abs(b)], [Math.sign(a || 1) * hl, b, hl - Math.abs(a)], [-Math.sign(a || 1) * hl, b, hl + Math.abs(a)]]; T.sort((p, r) => p[2] - r[2]);
    for (const [i, [u, w]] of T.entries()) { const x = me.x + fx * u + fz * w, z = me.z + fz * u - fx * w; if (i < 3 && !this.solids.clear(x, z, 0.22)) continue; q.x = x; q.z = z; break; } if (q.mode !== 'leap' && Math.hypot(me.vx, me.vz) > 1) { q.mode = 'stare'; q.t = 0; q.next = null; }
  }
}
function turn(a: number, b: number, k: number): number { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * Math.min(1, k); }
function wrap(a: number): number { return Math.atan2(Math.sin(a), Math.cos(a)); }
