// Istanbul Drive: the player out of the car: the way from the wheel to the pavement and back, on foot between, what they carry, and
// the camera that goes with them. Holds together ride.ts (the car), boarding.ts (through the door), onfoot.ts (the body) and cargo.ts.
import { THREE } from '@core/three';
import { Boarding } from './boarding';
import { Cargo, type Goods } from './cargo';
import type { Block } from './drive';
import { Floors } from './floors';
import type { Soul } from './folk';
import { OnFoot, Shoulder, type Want } from './onfoot';
import type { Cam } from './ride';
import type { Town } from './town';

export type Stage = 'seat' | 'out' | 'foot' | 'in';
export type Refusal = 'fast' | 'room' | 'far' | null;
/** A thing on its way from hand to hand (or counter): towards the player, or away from them. */
interface Pass { t: number; mine: boolean; to: Soul | null; at: [number, number, number]; then: () => void }
const A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), smooth = (t: number): number => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
const STILL: Want = { x: 0, z: 0, run: false };
/** The seat beside the driver, for bags: left, up, ahead of the driver's own hips. */
const BESIDE = [0, 0.02, 0.10];

export class Outing {
  stage: Stage = 'seat'; foot: OnFoot | null = null; readonly cam = new Shoulder(); readonly floors: Floors; /** What is carried, or lies in the car. */ cargo: Cargo | null = null; /** It lies on the seat. */ private laid = false; pass: Pass | null = null; /** How much of the picture is the walker's: 0 the car's, 1 theirs. */ private k = 0; private was: Cam = 'chase'; private blocks: Block[] = []; /** Doors falling shut and opening, footsteps: read once by the scene. */ heard: ('door' | 'open' | 'step')[] = []; private body: Soul | null = null; private t = 0; private armed = 0;
  constructor(readonly town: Town) { this.floors = new Floors(town.city.surf, town.city.solids, town.city.venues.list); }
  /** Where the player is, whichever way they go about. */
  get x(): number { return this.foot ? this.foot.x : this.town.ride.car.p[0]; }
  get z(): number { return this.foot ? this.foot.z : this.town.ride.car.p[2]; }
  get yaw(): number { return this.foot ? this.foot.yaw : this.town.ride.car.yaw; }
  get tall(): number { return this.town.ride.legs ? this.town.ride.legs.b.hip * 1.9 : 1.75; }
  /** Metres from the walker to the driver's door. */
  get off(): number { const s = Boarding.beside(this.town.ride.id, this.town.ride.frame); return Math.hypot(s.x - this.x, s.z - this.z); }
  private all(x: number, z: number, own = true): Block[] {
    const T = this.town, m = T.city.map, c = T.ride.car, l = T.traffic.blocks(x, z, 9, (a, b) => m.height(a, b), this.blocks); if (own) { const r = T.ride.racer; l.push({ ...(l[0] ?? {}), x: r.x, z: r.z, yaw: r.yaw, vx: c.v[0], vz: c.v[2], hl: r.hl, hw: r.hw } as Block); } return l;
  }

  /** Gets out, if the car stands and there is room beside it. */
  leave(): Refusal {
    const r = this.town.ride, c = r.car; if (this.stage !== 'seat') return null; if (Math.abs(c.kmh) > 4 || c.U[1] < 0.8 || !r.driver) return 'fast'; if (!this.free()) return 'room';
    this.was = r.cam; r.cam = 'chase'; if (this.was !== 'chase') r.jump(); r.board(1); this.stage = 'out'; this.k = 0; this.cam.start(c.yaw); return null;
  }
  /** Room for the door and for whoever stands beside it. */
  private free(): boolean {
    const r = this.town.ride, F = r.frame, s = Boarding.beside(r.id, F), fx = Math.sin(r.car.yaw), fz = Math.cos(r.car.yaw), near = this.all(s.x, s.z, false); for (const k of [0, 0.75]) { const p = { x: s.x + fx * k, z: s.z + fz * k }, q = { ...p }; this.floors.push(p, 0.2); if (Math.hypot(p.x - q.x, p.z - q.z) > 0.16 || Math.abs(this.floors.height(q.x, q.z) - (F.o[1])) > 0.6) return false; for (const o of near) { const dx = q.x - o.x, dz = q.z - o.z, a = Math.sin(o.yaw), b = Math.cos(o.yaw); if (Math.abs(dx * a + dz * b) < o.hl + 0.2 && Math.abs(dx * b - dz * a) < o.hw + 0.2) return false; } } return true;
  }
  /** Goes to the car and gets in, if it is near. */
  back(): Refusal {
    const f = this.foot, r = this.town.ride, c = r.car; if (this.stage !== 'foot' || !f || this.pass) return null; if (f.goal) return null; if (this.off > 7) return 'far'; if (!this.free()) return 'room'; const s = Boarding.beside(r.id, r.frame), m = r.racer, fx = Math.sin(m.yaw), fz = Math.cos(m.yaw), own = (x: number, z: number): [number, number] => [(x - m.x) * fx + (z - m.z) * fz, (x - m.x) * fz - (z - m.z) * fx], way = (a: number, b: number): { x: number; z: number } => ({ x: m.x + fx * a + fz * b, z: m.z + fz * a - fx * b }), [a, b] = own(f.x, f.z), L = m.hl + 0.55, W = m.hw + 0.45, via: { x: number; z: number }[] = [];
    // round the car by the shorter end
    if (b < m.hw - 0.05) { const [ta] = own(s.x, s.z), head = Math.abs(L - a) + Math.abs(L - ta) < Math.abs(-L - a) + Math.abs(-L - ta) ? 1 : -1; if (b < -m.hw + 0.1 && Math.abs(a) < L - 0.1) via.push(way(head * L, -W)); via.push(way(head * L, W)); }
    f.to([...via, s], s.yaw, () => { const h = r.board(-1); h.meet(f.x, f.z, f.yaw, r.frame, this.floors.ground); r.hero!.root.position.set(f.x, f.y, f.z); this.foot = null; this.stage = 'in'; }); c.pedals.gas = 0; return null;
  }
  /** Beside the car again, whatever happened. */
  rescue(): void { const f = this.foot; if (!f) return; const r = this.town.ride, s = Boarding.beside(r.id, r.frame); f.put(s.x, s.z, s.yaw); this.cam.start(r.car.yaw); }
  /** Back at the wheel at once: the car was carried off, the day is over. */
  sit(): void { if (this.stage === 'seat') return; const r = this.town.ride; r.boarding = null; r.legs = null; this.foot = null; this.stage = 'seat'; this.k = 0; r.view.swing(0); r.man(this.town.hero); r.cam = this.was; r.jump(); this.town.traffic.walker = null; this.town.folk.hero = null; this.laid = !!this.cargo; }

  // ---------------------------------------------------------------- things in hand

  /** Something to fetch stands ready there. */
  ready(kind: Goods, name: string, cloth: string, metal: string, x: number, y: number, z: number, yaw: number): void { this.drop(); const c = (this.cargo = new Cargo(kind, name, cloth, metal)); this.town.world.scene.add(c.root); c.stand(x, y, z, yaw); this.armed = 0; this.laid = false; }
  drop(): void { this.cargo?.free(); this.cargo = null; this.armed = 0; this.laid = false; this.pass = null; if (this.foot) for (const g of this.foot.w.grips) g.k = 0; }
  /** Takes it from where it stands. */
  fetch(then: () => void): void { const c = this.cargo; if (!c || this.pass) return; this.pass = { t: 0, mine: true, to: null, at: c.top(), then }; }
  /** Hands it over. */
  give(to: Soul | null, at: [number, number, number], then: () => void): void { if (!this.cargo || this.pass) return; this.pass = { t: 0, mine: false, to, at, then }; }
  get busy(): boolean { return !!this.pass; }

  // ---------------------------------------------------------------- a moment

  step(dt: number, want: Want | null): void {
    this.t += dt; const T = this.town, f = this.foot; if (this.stage === 'seat') { T.traffic.walker = null; T.folk.hero = null; return; } const P = T.ride.car.pedals; P.gas = 0; P.brake = 0; P.hand = 1; const q = (this.body ??= T.folk.stand(0, 0, 0, 0.5)); const g = T.ride.boarding;
    if (f) { if (this.pass) { const p = this.pass, dx = p.at[0] - f.x, dz = p.at[2] - f.z; if (Math.hypot(dx, dz) > 0.2) f.yaw += wrap(Math.atan2(dx, dz) + (this.cargo?.kind === 'box' ? 0 : 0.35) - f.yaw) * Math.min(1, dt * 5); }
      f.step(dt, this.pass || !want ? STILL : want, this.all(f.x, f.z)); this.jostle(f, dt); if (f.tread) this.heard.push('step'); q.x = f.x; q.z = f.z; q.yaw = f.yaw; q.v = f.v; }
    else if (g) { q.x = g.at[0]; q.z = g.at[2]; q.yaw = g.yaw; q.v = 0; }
    T.folk.hero = q; T.traffic.walker = { x: q.x, z: q.z, yaw: q.yaw, vx: Math.sin(q.yaw) * q.v, vz: Math.cos(q.yaw) * q.v, hl: 0.3, hw: 0.3 };
  }
  /** Shoulder to shoulder: people give way a little, and so does the player. */
  private jostle(f: OnFoot, dt: number): void { for (const l of [this.town.folk.souls, this.town.folk.guests]) for (const o of l) { const dx = f.x - o.x, dz = f.z - o.z; if (Math.abs(dx) > 0.5 || Math.abs(dz) > 0.5) continue; const d = Math.hypot(dx, dz) || 0.01, out = 0.45 - d; if (out <= 0) continue; const k = Math.min(1, dt * 9) * out; f.x += (dx / d) * k; f.z += (dz / d) * k; if (l === this.town.folk.souls && o.mode !== 'sit') { o.x -= (dx / d) * k; o.z -= (dz / d) * k; if (f.v > 2.4 && o.mode !== 'leap' && o.mode !== 'cross') { o.mode = 'stare'; o.t = 0; o.next = null; f.v *= 0.6; } } } }

  /** The figure and what it carries, after the car has been drawn. */
  draw(dt: number): void {
    const T = this.town, r = T.ride, h = r.hero, cam = T.world.camera, c = this.cargo, g = r.boarding;
    if (g?.sound) { this.heard.push(g.sound === 1 ? 'door' : 'open'); g.sound = 0; }
    if (this.stage === 'out' && !g && r.legs) { const f = (this.foot = new OnFoot(r.legs, this.floors)), s = this.leftAt; f.put(s[0], s[1], s[2], false); this.stage = 'foot'; if (this.laid) this.laid = false; }
    if (this.stage === 'in' && !g) { this.stage = 'seat'; r.cam = this.was; if (this.was !== 'chase') r.jump(); }
    if (g) this.leftAt = [g.at[0], g.at[2], g.yaw];
    const f = this.foot; if (f && h) { h.root.position.set(f.x, f.y, f.z); h.root.quaternion.setFromAxisAngle(UP, f.yaw); }
    if (c) this.carry(dt, c); if (f && h) h.show(f.w, cam.position.distanceTo(h.root.position), !this.cam.tight, f.room ? 0.85 : 1);
  }
  private leftAt: [number, number, number] = [0, 0, 0];
  /** Where a place in the world is in the walker's own frame. */
  private own(f: OnFoot, p: readonly number[]): [number, number, number] { const dx = p[0] - f.x, dz = p[2] - f.z, s = Math.sin(f.yaw), c = Math.cos(f.yaw); return [c * dx - s * dz, p[1] - f.y, s * dx + c * dz]; }
  private carry(dt: number, c: Cargo): void {
    const T = this.town, r = T.ride, f = this.foot, p = this.pass, g = r.boarding;
    if (p && f) {
      p.t += dt; const out = smooth(p.t / 0.55), home = smooth((p.t - 0.85) / 0.6), e = out * (1 - home), has = p.mine ? p.t > 0.7 : p.t < 0.75, at = this.own(f, p.at), far = Math.hypot(at[0], at[2]), m = Math.min(1, 0.62 / Math.max(0.01, far)); at[0] *= m; at[2] *= m; // no farther than an arm reaches
      c.hold(f.w, p.mine ? Math.max(this.armed, out) : has ? 1 : 1 - smooth((p.t - 0.75) / 0.4), f.v, at, e); if (p.mine && has) this.armed = 1; if (has) this.inHand(dt, c, f); else if (!p.mine) this.away(dt, c, p); if (p.t > 1.45) { this.pass = null; if (!p.mine) { this.armed = 0; for (const q of f.w.grips) q.k = 0; } p.then(); } return;
    }
    if (f && this.armed) { c.hold(f.w, 1, f.v); this.inHand(dt, c, f); return; }
    // in and out of the car it goes with its owner, and lies on the seat beside them on the way
    if (this.armed && (this.laid || g || this.stage === 'seat')) { const F = r.frame, d = r.driver!, s = -d.c.hip[0] * 2, at = [d.c.hip[0] + s + BESIDE[0], d.c.hip[1] - 0.075 + BESIDE[1], d.c.hip[2] + BESIDE[2]], put = (q: number): number => F.o[q] + F.l[q] * at[0] + F.u[q] * at[1] + F.f[q] * at[2], k = g ? smooth((g.s - 1.0) / 1.0) : 0, yaw = Math.atan2(F.f[0], F.f[2]);
      if (k <= 0) { c.stand(put(0), put(1), put(2), yaw + 0.12); this.laid = true; } else { const w = r.legs!, b = g!, j = w.joint('hanR'), A3 = b.axes, hand = [0, 1, 2].map((q) => b.at[q] + A3[0][q] * j[0] + A3[1][q] * (j[1] - 0.08) + A3[2][q] * j[2]), top = c.kind === 'box' ? 0 : 0.45; c.stand(hand[0] + (put(0) - hand[0]) * (1 - k), hand[1] - top + (put(1) - hand[1] + top) * (1 - k) + 0.16 * Math.sin(Math.PI * k), hand[2] + (put(2) - hand[2]) * (1 - k), yaw + 0.12 + k); } }
  }
  /** After the body has moved: where its hand is now. */
  private inHand(dt: number, c: Cargo, f: OnFoot): void { const [L, R] = f.w.grips, at = c.kind === 'box' ? [(L.at[0] + R.at[0]) / 2, (L.at[1] + R.at[1]) / 2 + 0.018, (L.at[2] + R.at[2]) / 2 + 0.02] : R.at, s = Math.sin(f.yaw), k = Math.cos(f.yaw); c.hang(dt, f.x + k * at[0] + s * at[2], f.y + at[1], f.z - s * at[0] + k * at[2], f.yaw); }
  /** Given away: it hangs from the other's hand. */
  private away(dt: number, c: Cargo, p: Pass): void { const h = p.to ? this.town.people.hand(p.to) : null; if (h) c.hang(dt, h[0], h[1], h[2], p.to!.yaw); else c.stand(p.at[0], p.at[1] - (c.kind === 'box' ? 0 : 0.45), p.at[2], this.yaw); }

  /** The camera after the car's own: over from it to the walker's and back. */
  view(dt: number, cam: THREE.PerspectiveCamera): void {
    const g = this.town.ride.boarding, f = this.foot, to = this.stage === 'foot' ? 1 : g ? smooth(((this.stage === 'out' ? g.s : g.s) - 1.5) / 1.1) : 0; this.k = this.stage === 'foot' ? Math.min(1, this.k + dt * 1.6) : Math.min(this.stage === 'in' ? this.k : 1, to); if (this.stage === 'out') this.k = to * 0.35; if (this.stage === 'in') this.k = Math.max(0, this.k - dt * 0.6); if (this.stage === 'seat') { this.k = 0; return; } if (f) this.cam.update(dt, f, this.tall); else if (g) { const s = this.shade ??= new OnFoot(this.town.ride.legs!, this.floors); s.x = g.at[0]; s.z = g.at[2]; s.y = this.floors.height(s.x, s.z); s.yaw = g.yaw; s.v = 0; s.room = null; this.cam.update(dt, s, this.tall); }
    const k = smooth(this.k), C = this.cam; A.fromArray(C.eye); B.fromArray(C.aim); const q0 = Q.copy(cam.quaternion), fov = cam.fov; const p = cam.position.clone().lerp(A, k); cam.up.copy(UP); cam.position.copy(A); cam.lookAt(B); const q1 = cam.quaternion.clone(); cam.quaternion.copy(q0).slerp(q1, k); cam.position.copy(p); cam.fov = fov + (C.fov - fov) * k; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  private shade: OnFoot | null = null;
  free2(): void { this.drop(); }
}
