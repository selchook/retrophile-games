// Istanbul Drive: somebody who comes along. They wait, follow the player on foot along the way the player went, walk round the car
// to the passenger's door, sit down sideways and swing their legs in, ride beside the driver, and get out the same way. The people
// at front doors and kerbs who take a delivery are looked after here too. Pure numbers but for the seat's matrix.
import { THREE } from '@core/three';
import type { Inn } from './company';
import { DOORS } from './doors';
import type { Soul } from './folk';
import { Walker, type Chair } from './gait';
import type { Town } from './town';

export type Friend = Soul & { inn: Inn };
export type Leg = 'wait' | 'follow' | 'come' | 'in' | 'ride' | 'out' | 'off';
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v)), wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), ease = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number): number => a + (b - a) * k;
/** The moments of getting in: the door open, before the seat, sitting sideways, legs in, the door shut. */
const OPEN = 0.55, TURNED = 1.3, SAT = 1.95, SWUNG = 2.65, END = 3.15, STAND: Chair = { h: 0.5, ahead: 0.42, lean: 3 };
const M = new THREE.Matrix4(), N = new THREE.Matrix4(), E = new THREE.Euler();

/** Somebody who belongs to the player's errand, standing somewhere. */
export function friend(town: Town, x: number, z: number, yaw: number, seed: number, kind: number, floor: number): Friend { const q = town.folk.stand(x, z, yaw, seed, kind) as Friend; q.inn = { venue: null, floor, chair: null, top: 0, mood: 'none', t: 0, len: 2, wear: null, room: !!town.outing.floors.inside(x, z), staff: false }; return q; }

export class Escort {
  leg: Leg = 'wait'; /** How far through the door they are, and how far it is open. */ s = 0; door = 0; /** 1 = the door falls shut, 2 = it opens; read once. */ sound = 0; private trail: { x: number; z: number }[] = []; private via: { x: number; z: number }[] = []; private t = 0; private stuck = 0; private lean = [0, 0]; private after: (() => void) | null = null;
  constructor(readonly town: Town, readonly q: Friend) { q.inn.ground = town.outing.floors.ground; }
  get aboard(): boolean { return this.leg === 'ride'; }
  /** The car has to wait for them. */
  get holds(): boolean { return this.leg === 'come' || this.leg === 'in' || this.leg === 'out'; }
  /** Goes where the player goes from now on. */
  follow(): void { this.leg = 'follow'; this.trail.length = 0; this.q.inn.mood = 'none'; }
  /** Straight to the car. */
  come(): void { if (this.leg === 'ride' || this.leg === 'in') return; this.leg = 'come'; this.t = 0; this.stuck = 0; this.via = []; }
  /** Gets out where the car stands, then goes their own way. */
  leave(then: () => void): void { this.after = then; if (this.leg === 'ride') { this.leg = 'out'; this.s = END; } else { this.leg = 'off'; then(); } }

  /** At once: in the seat, or beside the car. */
  settle(): void { if (this.leg === 'come' || this.leg === 'in' || this.leg === 'follow') { this.leg = 'ride'; this.s = END; } else if (this.leg === 'out') { this.leg = 'off'; this.q.inn.chair = null; this.after?.(); } this.door = 0; }

  private get hip(): readonly [number, number, number] { return this.town.ride.driver?.c.hip ?? [0.38, 0.6, -0.2]; }
  /** A place beside the car (left, ahead) in the world. */
  private at(a: number, b: number): { x: number; z: number } { const F = this.town.ride.frame; return { x: F.o[0] + F.l[0] * a + F.f[0] * b, z: F.o[2] + F.l[2] * a + F.f[2] * b }; }
  private get way(): number { const f = this.town.ride.frame.f; return Math.atan2(f[0], f[2]); }

  step(dt: number): void {
    const q = this.q, O = this.town.outing, T = this.town; this.t += dt; q.inn.t += dt; if (this.leg === 'off') return;
    if (this.leg === 'wait') { const hx = O.x - q.x, hz = O.z - q.z, d = Math.hypot(hx, hz), off = wrap(Math.atan2(hx, hz) - q.yaw); q.v = 0; q.look = O.foot && d < 7 ? clamp(off, -1.1, 1.1) : 0; if (O.foot && d < 3.4) q.yaw = wrap(q.yaw + clamp(off, -dt * 2.4, dt * 2.4)); if (d < 6 && O.foot && q.inn.mood === 'none' && q.inn.t > 2) { q.inn.mood = 'greet'; q.inn.t = 0; } else if (q.inn.mood === 'greet' && q.inn.t > 1.8) q.inn.mood = 'clasp'; return; }
    if (this.leg === 'follow') {
      const last = this.trail[this.trail.length - 1] ?? q; if (Math.hypot(O.x - last.x, O.z - last.z) > 0.34) this.trail.push({ x: O.x, z: O.z }); let far = 0, px = q.x, pz = q.z; for (const p of this.trail) { far += Math.hypot(p.x - px, p.z - pz); px = p.x; pz = p.z; } far += Math.hypot(O.x - px, O.z - pz);
      if ((O.foot && O.off < 4.6 && T.ride.car.kmh < 3) || O.stage === 'seat') { this.come(); return; } if (far > 22) { while (this.trail.length > 24) this.trail.shift(); q.x = this.trail[0].x; q.z = this.trail[0].z; }
      const near = Math.hypot(O.x - q.x, O.z - q.z), want = near < 1.25 ? 0 : clamp((far - 1.35) * 1.5, 0, 4.4); while (this.trail.length > 1 && Math.hypot(this.trail[0].x - q.x, this.trail[0].z - q.z) < 0.4) this.trail.shift(); const g = this.trail[0]; this.walk(dt, want > 0.15 && g ? g : null, want); if (want <= 0.15) { const off = wrap(Math.atan2(O.x - q.x, O.z - q.z) - q.yaw); q.look = clamp(off, -1.1, 1.1); if (Math.abs(off) > 1.2) q.yaw = wrap(q.yaw + clamp(off, -dt * 2, dt * 2)); } else q.look = 0; return;
    }
    if (this.leg === 'come') {
      const r = T.ride.racer, W = r.hw + 0.5, L = r.hl + 0.5, D = DOORS[T.ride.id], fx = Math.sin(r.yaw), fz = Math.cos(r.yaw), dx = q.x - r.x, dz = q.z - r.z, a = dx * fx + dz * fz, b = dx * fz - dz * fx, way = (u: number, w: number): { x: number; z: number } => ({ x: r.x + fx * u + fz * w, z: r.z + fz * u - fx * w }), goal = this.at(-(D.hinge[0] + 0.62), D.hole[1] - 0.30);
      if (b > -r.hw) { const ta = (goal.x - r.x) * fx + (goal.z - r.z) * fz, head = Math.abs(L - a) + Math.abs(L - ta) < Math.abs(-L - a) + Math.abs(-L - ta) ? 1 : -1; this.via = b > r.hw && Math.abs(a) < L - 0.12 ? [way(head * L, Math.max(b, W))] : [way(head * L, -W)]; } else this.via = [goal];
      const g = this.via[0], d = Math.hypot(g.x - q.x, g.z - q.z), end = this.via[0] === goal, seat = T.outing.stage === 'seat'; this.walk(dt, d > 0.1 ? g : null, end ? clamp(d * 1.7, 0.4, seat ? 2.4 : 1.7) : seat ? 2.6 : 1.7); q.look = 0; this.stuck = q.v < 0.25 && d > 0.3 ? this.stuck + dt : 0; if ((end && d < 0.24) || this.t > 14 || this.stuck > 1.6) { if (Math.hypot(goal.x - q.x, goal.z - q.z) > 1.6) { q.x = goal.x; q.z = goal.z; q.yaw = this.way - Math.PI / 2; } this.leg = 'in'; this.s = 0; this.sound = 2; q.v = 0; this.from = [q.x, q.z, q.yaw]; }
      else if (!seat && this.t > 1 && (T.outing.off > 9 || !T.outing.foot)) { if (T.outing.stage === 'foot') this.follow(); } return;
    }
    if (this.leg === 'in' || this.leg === 'out') {
      const was = this.s; this.s = clamp(this.s + (this.leg === 'in' ? dt : -dt), 0, END); this.pose(); if (this.leg === 'in') { if (was < END - 0.06 && this.s >= END - 0.06) this.sound = 1; if (this.s >= END) { this.leg = 'ride'; this.door = 0; } } else { if (was >= SWUNG && this.s < SWUNG) this.sound = 2; if (this.s <= 0) { this.sound = 1; this.door = 0; q.inn.chair = null; this.leg = 'off'; this.after?.(); } } return;
    }
    // beside the driver
    const c = T.ride.car; this.lean[0] += (clamp(-c.ax * 0.011, -0.07, 0.07) - this.lean[0]) * Math.min(1, dt * 5); this.lean[1] += (clamp(-c.az * 0.012, -0.07, 0.10) - this.lean[1]) * Math.min(1, dt * 5);
  }
  private from: [number, number, number] = [0, 0, 0];
  /** Where the body is at a moment of getting in. */
  private pose(): void {
    const q = this.q, i = q.inn, s = this.s, D = DOORS[this.town.ride.id], h = this.hip, y0 = this.town.city.surf.height(q.x, q.z), F = this.town.ride.frame, way = this.way, out = way - Math.PI / 2, base = F.o[1], cab = this.town.ride.driver?.c.floor ?? 0.25; this.door = ease(0, OPEN, s) * (1 - ease(SWUNG - 0.1, END - 0.06, s)); q.v = 0; i.ground = undefined; i.room = false;
    const P1 = this.leg === 'in' ? { x: this.from[0], z: this.from[1] } : this.at(-(D.hinge[0] + 0.62), D.hole[1] - 0.30), P2 = this.at(-(D.hinge[0] + 0.30), h[2] + 0.10), P3 = this.at(-(h[0] + 0.20), h[2] + 0.02), P4 = this.at(-h[0], h[2]);
    const a = ease(0.30, TURNED, s), b = ease(TURNED - 0.1, SAT, s), c = ease(SAT, SWUNG, s); q.x = mix(mix(mix(P1.x, P2.x, a), P3.x, b), P4.x, c); q.z = mix(mix(mix(P1.z, P2.z, a), P3.z, b), P4.z, c); const y1 = this.leg === 'in' ? this.from[2] : out; q.yaw = c > 0 ? wrap(out + (Math.PI / 2) * c) : wrap(y1 + wrap(out - y1) * ease(0.25, TURNED - 0.1, s));
    i.floor = mix(y0, base + cab, ease(SAT - 0.15, SWUNG - 0.2, s)); const hip = base + h[1] - i.floor; i.chair = s > TURNED - 0.12 ? { h: hip, ahead: mix(STAND.ahead, 0.60, c), lean: mix(-8, 18, ease(SAT - 0.2, SWUNG, s)) } : null; i.mood = 'none'; q.look = this.leg === 'in' ? 0 : 0.4 * (1 - c);
  }
  private walk(dt: number, g: { x: number; z: number } | null, want: number): void {
    const q = this.q, F = this.town.outing.floors; let v = 0; if (g) { const dx = g.x - q.x, dz = g.z - q.z, off = wrap(Math.atan2(dx, dz) - q.yaw); q.yaw = wrap(q.yaw + clamp(off, -dt * 5.2, dt * 5.2)); v = want * Math.max(0, Math.cos(Math.min(1.5, Math.abs(off)))); } q.v += clamp(v - q.v, -dt * 5, dt * 3); q.x += Math.sin(q.yaw) * q.v * dt; q.z += Math.cos(q.yaw) * q.v * dt; F.push(q, 0.2); q.inn.floor = F.height(q.x, q.z); q.inn.ground = F.ground; q.inn.room = !!F.inside(q.x, q.z);
  }
  /** On the seat beside the driver: once a frame while they ride. They look about, talk a little, sway with the car. */
  seat(dt: number): void {
    if (this.leg !== 'ride') return; const T = this.town, h = this.hip, r = T.ride, c = r.driver?.c, f = c?.floor ?? 0.25; r.view.body.updateWorldMatrix(true, false); N.makeTranslation(-h[0], h[1], h[2]); M.copy(r.view.body.matrixWorld).multiply(N).multiply(N.makeRotationFromEuler(E.set(this.lean[1], 0, this.lean[0]))); N.makeTranslation(h[0], -h[1], -h[2]); M.multiply(N);
    let w = this.w; if (!w) { w = this.w = new Walker(T.people.figure(this.q.kind), this.q.seed); w.chair = { h: h[1] - f, ahead: 0.60, lean: Math.min(20, c?.lean ?? 18) }; for (let i = 0; i < 24; i++) w.update(0.12, 0, 0, 0, 0, 'sit', 0, 1, () => 0); }
    this.glance -= dt; if (this.glance <= 0) { const u = Math.random(); this.talk = u < 0.32; this.to = this.talk ? 0.75 + Math.random() * 0.3 : u < 0.6 ? -0.5 - Math.random() * 0.45 : (Math.random() - 0.5) * 0.3; this.glance = this.talk ? 2 + Math.random() * 3 : 1.5 + Math.random() * 4; } w.update(dt, 0, 0, 0, 0, this.talk ? 'chat' : 'sit', this.to, 1, () => 0); const j = w.joint('thiL'); this.pose2.bones = w.bones; this.pose2.hip = j[1]; this.pose2.z = j[2];
    T.people.place(M, -h[0], h[1], h[2], this.pose2, this.q.seed, 0.1, this.q.kind);
  }
  private w: Walker | null = null; private glance = 0; private to = 0; private talk = false; private pose2 = { bones: new Float32Array(0), hip: 0, z: 0 };
}
