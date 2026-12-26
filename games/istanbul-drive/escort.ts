// Istanbul Drive: somebody who comes along. They wait, follow the player on foot along the way the player went, walk round the car
// to the passenger's door, get in there as the driver does on the other side (boarding.ts), ride along, and get out again. The people
// at front doors and kerbs who take a delivery are looked after here too. Pure numbers but for the seat's matrix.
import { THREE } from '@core/three';
import { Beside, Boarding, mirrored, type Frame } from './boarding';
import type { Inn } from './company';
import type { Soul } from './folk';
import { BONE_COUNT, type Print } from './gait';
import type { Town } from './town';

export type Friend = Soul & { inn: Inn };
export type Leg = 'wait' | 'follow' | 'come' | 'in' | 'ride' | 'out' | 'off';
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v)), wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const M = new THREE.Matrix4(), N = new THREE.Matrix4(), E = new THREE.Euler(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
/** A direction as the mirror along the middle of the car shows it. */
const flip = (v: readonly number[], F: Frame): [number, number, number] => { const d = 2 * (v[0] * F.l[0] + v[1] * F.l[1] + v[2] * F.l[2]); return [v[0] - d * F.l[0], v[1] - d * F.l[1], v[2] - d * F.l[2]]; };
/** A place, likewise. */
const across = (p: readonly number[], F: Frame): [number, number, number] => { const q = flip([p[0] - F.o[0], p[1] - F.o[1], p[2] - F.o[2]], F); return [q[0] + F.o[0], q[1] + F.o[1], q[2] + F.o[2]]; };

/** Somebody who belongs to the player's errand, standing somewhere. */
export function friend(town: Town, x: number, z: number, yaw: number, seed: number, kind: number, floor: number): Friend { const q = town.folk.stand(x, z, yaw, seed, kind) as Friend; q.inn = { venue: null, floor, chair: null, top: 0, mood: 'none', t: 0, len: 2, wear: null, room: !!town.outing.floors.inside(x, z), staff: false }; return q; }

export class Escort {
  leg: Leg = 'wait'; /** On their way through the door. */ private g: Boarding | null = null; /** How far the door is open. */ door = 0; /** 1 = the door falls shut, 2 = it opens; read once. */ sound = 0; private trail: { x: number; z: number }[] = []; private via: { x: number; z: number }[] = []; private t = 0; private stuck = 0; private lean = [0, 0]; private after: (() => void) | null = null;
  constructor(readonly town: Town, readonly q: Friend) { q.inn.ground = town.outing.floors.ground; }
  get aboard(): boolean { return this.leg === 'ride'; }
  /** In the car, or half in it: drawn with the car. */
  get seated(): boolean { return this.leg === 'ride' || !!this.g; }
  /** The car has to wait for them. */
  get holds(): boolean { return this.leg === 'come' || this.leg === 'in' || this.leg === 'out'; }
  /** Goes where the player goes from now on. */
  follow(): void { this.leg = 'follow'; this.trail.length = 0; this.q.inn.mood = 'none'; }
  /** Straight to the car. */
  come(): void { if (this.leg === 'ride' || this.leg === 'in') return; this.leg = 'come'; this.t = 0; this.stuck = 0; this.via = []; }
  /** Gets out where the car stands, then goes their own way. */
  leave(then: () => void): void { this.after = then; if (this.leg === 'ride') { this.leg = 'out'; this.board(1); } else { this.leg = 'off'; then(); } }

  /** At once: in the seat, or beside the car. */
  settle(): void { if (this.leg === 'come' || this.leg === 'in' || this.leg === 'follow') this.leg = 'ride'; else if (this.leg === 'out') { this.leg = 'off'; const p = this.spot; this.q.x = p.x; this.q.z = p.z; this.q.yaw = p.yaw; this.after?.(); } this.g = null; this.door = 0; }

  private get hip(): readonly [number, number, number] { return this.town.ride.driver?.c.hip ?? [0.38, 0.6, -0.2]; }
  /** Where they stand beside the passenger's door. */
  private get spot(): { x: number; z: number; yaw: number } { return Boarding.beside(this.town.ride.id, this.town.ride.frame, -1); }

  step(dt: number): void {
    const q = this.q, O = this.town.outing, T = this.town; this.t += dt; q.inn.t += dt; if (this.leg === 'off') return;
    if (this.leg === 'wait') { const hx = O.x - q.x, hz = O.z - q.z, d = Math.hypot(hx, hz), off = wrap(Math.atan2(hx, hz) - q.yaw); q.v = 0; q.look = O.foot && d < 7 ? clamp(off, -1.1, 1.1) : 0; if (O.foot && d < 3.4) q.yaw = wrap(q.yaw + clamp(off, -dt * 2.4, dt * 2.4)); if (d < 6 && O.foot && q.inn.mood === 'none' && q.inn.t > 2) { q.inn.mood = 'greet'; q.inn.t = 0; } else if (q.inn.mood === 'greet' && q.inn.t > 1.8) q.inn.mood = 'clasp'; return; }
    if (this.leg === 'follow') {
      const last = this.trail[this.trail.length - 1] ?? q; if (Math.hypot(O.x - last.x, O.z - last.z) > 0.34) this.trail.push({ x: O.x, z: O.z }); let far = 0, px = q.x, pz = q.z; for (const p of this.trail) { far += Math.hypot(p.x - px, p.z - pz); px = p.x; pz = p.z; } far += Math.hypot(O.x - px, O.z - pz);
      if ((O.foot && O.off < 4.6 && T.ride.car.kmh < 3) || O.stage === 'seat') { this.come(); return; } if (far > 22) { while (this.trail.length > 24) this.trail.shift(); q.x = this.trail[0].x; q.z = this.trail[0].z; }
      const near = Math.hypot(O.x - q.x, O.z - q.z), want = near < 1.25 ? 0 : clamp((far - 1.35) * 1.5, 0, 4.4); while (this.trail.length > 1 && Math.hypot(this.trail[0].x - q.x, this.trail[0].z - q.z) < 0.4) this.trail.shift(); const g = this.trail[0]; this.walk(dt, want > 0.15 && g ? g : null, want); if (want <= 0.15) { const off = wrap(Math.atan2(O.x - q.x, O.z - q.z) - q.yaw); q.look = clamp(off, -1.1, 1.1); if (Math.abs(off) > 1.2) q.yaw = wrap(q.yaw + clamp(off, -dt * 2, dt * 2)); } else q.look = 0; return;
    }
    if (this.leg === 'come') {
      const r = T.ride.racer, W = r.hw + 0.5, L = r.hl + 0.5, fx = Math.sin(r.yaw), fz = Math.cos(r.yaw), dx = q.x - r.x, dz = q.z - r.z, a = dx * fx + dz * fz, b = dx * fz - dz * fx, way = (u: number, w: number): { x: number; z: number } => ({ x: r.x + fx * u + fz * w, z: r.z + fz * u - fx * w }), goal = this.spot;
      if (b > -r.hw) { const ta = (goal.x - r.x) * fx + (goal.z - r.z) * fz, head = Math.abs(L - a) + Math.abs(L - ta) < Math.abs(-L - a) + Math.abs(-L - ta) ? 1 : -1; this.via = b > r.hw && Math.abs(a) < L - 0.12 ? [way(head * L, Math.max(b, W))] : [way(head * L, -W)]; } else this.via = [goal];
      const g = this.via[0], turned = wrap(goal.yaw - q.yaw), d = Math.hypot(g.x - q.x, g.z - q.z), end = this.via[0] === goal, seat = T.outing.stage === 'seat'; if (end && d < 0.16) { this.walk(dt, null, 0); q.yaw = wrap(q.yaw + clamp(turned, -dt * 3.4, dt * 3.4)); } else this.walk(dt, g, end ? clamp(d * 1.7, 0.4, seat ? 2.4 : 1.7) : seat ? 2.6 : 1.7); q.look = 0; this.stuck = q.v < 0.25 && d > 0.3 ? this.stuck + dt : 0; if ((end && d < 0.17 && Math.abs(turned) < 0.35 && q.v < 0.2) || this.t > 14 || this.stuck > 1.6) { if (d > 0.4 || !end) { q.x = goal.x; q.z = goal.z; q.yaw = goal.yaw; } this.leg = 'in'; q.v = 0; q.look = 0; this.board(-1); }
      else if (!seat && this.t > 1 && (T.outing.off > 9 || !T.outing.foot)) { if (T.outing.stage === 'foot') this.follow(); } return;
    }
    if (this.leg === 'in' || this.leg === 'out') return; // boards when the car is drawn
    // beside the driver
    const c = T.ride.car; this.lean[0] = clamp(-c.ax * 0.014, -0.16, 0.16); this.lean[1] = clamp(-c.az * 0.0125, -0.06, 0.14);
  }
  /** The driver's side as the mirror along the middle of the car shows this one. */
  private board(way: 1 | -1): void {
    const T = this.town, r = T.ride, q = this.q, F = r.frame, w = this.rider(), g = (this.g = new Boarding(w, w.w, r.id)); g.start(way); this.shift = 0; if (way > 0) return; const was = T.people.walker(q), a = Math.atan2(F.f[0], F.f[2]), prints = was?.prints(); if (was) w.w.take(was, true);
    const [x, , z] = across([q.x, F.o[1], q.z], F); g.meet(x, z, 2 * a - q.yaw, prints ? ([1, 0].map((i): Print => { const p = prints[i], [X, , Z] = across([p.x, F.o[1], p.z], F); return { x: X, y: p.y, z: Z, yaw: 2 * a - p.yaw }; }) as [Print, Print]) : null, F, this.under(F));
  }
  private shift = 0; private bones = new Float32Array(BONE_COUNT * 12);
  private under(F: Frame): (x: number, z: number) => number { return (x, z) => { const p = across([x, F.o[1], z], F); return this.town.city.surf.height(p[0], p[2]); }; }
  private body: Beside | null = null; private car = '';
  private rider(): Beside { const T = this.town, id = T.ride.id; if (!this.body || this.car !== id) { this.car = id; this.body = new Beside(T.people.figure(this.q.kind), this.q.seed, id, this.hip); } return this.body; }
  private walk(dt: number, g: { x: number; z: number } | null, want: number): void {
    const q = this.q, F = this.town.outing.floors; let v = 0; if (g) { const dx = g.x - q.x, dz = g.z - q.z, off = wrap(Math.atan2(dx, dz) - q.yaw); q.yaw = wrap(q.yaw + clamp(off * Math.min(1, dt * 9), -dt * 3.6, dt * 3.6)); v = want * Math.max(0, Math.cos(Math.min(1.5, Math.abs(off)))); } q.v += clamp(v - q.v, -dt * 5, dt * 3); q.x += Math.sin(q.yaw) * q.v * dt; q.z += Math.cos(q.yaw) * q.v * dt; F.push(q, 0.2); q.inn.floor = F.height(q.x, q.z); q.inn.ground = F.ground; q.inn.room = !!F.inside(q.x, q.z);
  }
  /** In the car: once a frame, after it has been moved. They get in and out, sit beside the driver, look about, talk a little, sway with the car. */
  seat(dt: number): void {
    const T = this.town, r = T.ride, q = this.q, pose = this.pose, g = this.g, size = 0.955 + 0.09 * ((q.seed * 13) % 1);
    if (g) {
      const F = r.frame; g.update(dt, F, this.under(F)); this.door = g.done ? 0 : g.door; r.view.swing2(this.door); if (g.sound) { this.sound = g.sound; g.sound = 0; } const O = across(g.at, F), l = flip(g.axes[0], F), u = flip(g.axes[1], F), f = flip(g.axes[2], F); M.makeBasis(A.set(-l[0], -l[1], -l[2]), B.fromArray(u), C.fromArray(f)).setPosition(O[0], O[1], O[2]); this.shift += dt; const k = g.way < 0 ? 1 - clamp(this.shift / 0.9, 0, 1) : clamp((g.s - 1.7) / 0.9, 0, 1); M.scale(A.setScalar(1 + (size - 1) * k));
      q.x = O[0]; q.z = O[2]; q.yaw = Math.atan2(f[0], f[2]); q.v = 0; pose.bones = mirrored(g.w.bones, this.bones); pose.hip = 0; pose.z = 0; T.people.place(M, 0, 0, 0, pose, q.seed, 0.1, q.kind, T.city.surf.height(q.x, q.z));
      if (g.done) { this.g = null; this.door = 0; if (this.leg === 'in') { this.leg = 'ride'; this.pull = [0, 0]; this.lean = [0, 0]; this.to = 0; this.glance = 1; } else { q.inn.floor = T.city.surf.height(q.x, q.z); this.leg = 'off'; this.after?.(); } } return;
    }
    if (this.leg !== 'ride') return; const o = this.rider(), w = o.w; this.glance -= dt; if (this.glance <= 0) { const u = Math.random(); this.talk = u < 0.32; this.to = this.talk ? 0.75 + Math.random() * 0.3 : u < 0.6 ? -0.5 - Math.random() * 0.45 : (Math.random() - 0.5) * 0.3; this.glance = this.talk ? 2 + Math.random() * 3 : 1.5 + Math.random() * 4; }
    // told in the mirror like the way in: the driver's side is their right hand's
    for (const i of [0, 1]) { this.pull[i] += ((this.lean[i] - w.sway[i]) * 60 - 9 * this.pull[i]) * Math.min(dt, 0.04); w.sway[i] += this.pull[i] * Math.min(dt, 0.04); } w.gaze = null; for (const a of w.grips) a.k = Math.max(0, a.k - dt * 3); w.place(dt, 0, 0, 0, this.talk ? 'chat' : 'sit', -this.to, o.placed); pose.bones = mirrored(w.bones, this.bones); pose.hip = 0; pose.z = 0; r.view.body.updateWorldMatrix(true, false); M.copy(r.view.body.matrixWorld); T.people.place(M, -o.at[0], o.at[1], o.at[2], pose, q.seed, 0.1, q.kind);
  }
  private pull = [0, 0]; private glance = 0; private to = 0; private talk = false; private pose = { bones: new Float32Array(0), hip: 0, z: 0 };
}
