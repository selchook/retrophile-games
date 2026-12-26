// Istanbul Drive: the player out of the car: the way from the wheel to the pavement and back, on foot between, what they carry, and
// the camera that goes with them. Holds together ride.ts (the car), boarding.ts (through the door), onfoot.ts (the body) and cargo.ts.
import { THREE } from '@core/three';
import { Boarding } from './boarding';
import { Cargo, type Goods } from './cargo';
import type { Block } from './drive';
import { Floors } from './floors';
import type { Soul } from './folk';
import { benchYaw } from './things';
import { G } from './map';
import { OnFoot, Shoulder, type Want } from './onfoot';
import type { Cam } from './ride';
import type { Town } from './town';

export type Stage = 'seat' | 'out' | 'foot' | 'in';
export type Refusal = 'fast' | 'room' | 'far' | null;
/** Things on their way from hand to hand (or counter): towards the player, or away from them. */
interface Pass { t: number; mine: boolean; to: Soul | null; at: [number, number, number]; things: Cargo[]; then: () => void }
/** What has been handed over: it hangs from the other's hand, or stands where it was put. */
interface Given { c: Cargo; to: Soul | null; left: boolean; at: [number, number, number]; yaw: number }
const A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), smooth = (t: number): number => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
const STILL: Want = { x: 0, z: 0, run: false };
/** The seat beside the driver, for bags: left, up, ahead of the driver's own hips; the first bag's place and the second's. */
const BESIDE = [[0.05, 0.02, 0.16], [-0.04, 0.02, -0.02]];

export class Outing {
  stage: Stage = 'seat'; foot: OnFoot | null = null; readonly cam = new Shoulder(); readonly floors: Floors; /** In hand (right, left), on the seat, ready on a counter, given away. */ readonly hand: Cargo[] = []; readonly car: Cargo[] = []; ready: Cargo | null = null; private given: Given[] = []; /** What lies in the car comes along when the player gets out: this is where it goes. */ bring = false; pass: Pass | null = null; /** How much of the picture is the walker's: 0 the car's, 1 theirs. */ private k = 0; private was: Cam = 'chase'; private blocks: Block[] = []; /** Doors falling shut and opening, footsteps: read once by the scene. */ heard: ('door' | 'open' | 'step')[] = []; /** What the body went through, how hard: read once by the scene. */ felt: ['jump' | 'land' | 'thud' | 'sit' | 'brush', number][] = []; private body: Soul | null = null; private t = 0;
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
    if (this.bring) this.hand.push(...this.car.splice(0)); this.was = r.cam; r.cam = 'chase'; if (this.was !== 'chase') r.jump(); r.board(1); this.stage = 'out'; this.k = 0; this.cam.start(c.yaw); return null;
  }
  /** Stands before the driver's door from the start, turned to the street: the garage. then: the camera of the drive that follows. */
  wait(): void { const r = this.town.ride; if (this.stage !== 'seat' || !r.hero || !r.driver) return; r.draw(0, this.town.hour); const m = r.racer, s = Boarding.beside(r.id, r.frame), fx = Math.sin(m.yaw), fz = Math.cos(m.yaw); this.was = r.cam; r.cam = 'chase'; const f = (this.foot = new OnFoot(r.stand(), this.floors)); f.put(s.x + fx * 0.42 + fz * 0.05, s.z + fz * 0.42 - fx * 0.05, m.yaw + 0.62); this.stage = 'foot'; this.k = 0; this.cam.start(m.yaw); }
  /** The day begins: in at once, or through the door if there is room; cam: what the driver looks through then. */
  start(cam: Cam): void { if (this.stage !== 'foot') { this.town.ride.cam = cam; return; } this.was = cam; if (this.back() || !this.foot?.goal) { this.sit(); this.town.ride.cam = cam; } }
  /** Room for the door and for whoever stands beside it. */
  private free(): boolean {
    const r = this.town.ride, F = r.frame, s = Boarding.beside(r.id, F), fx = Math.sin(r.car.yaw), fz = Math.cos(r.car.yaw), near = this.all(s.x, s.z, false); for (const k of [0, 0.75]) { const p = { x: s.x + fx * k, z: s.z + fz * k }, q = { ...p }; this.floors.push(p, 0.2); if (Math.hypot(p.x - q.x, p.z - q.z) > 0.16 || Math.abs(this.floors.height(q.x, q.z) - (F.o[1])) > 0.6) return false; for (const o of near) { const dx = q.x - o.x, dz = q.z - o.z, a = Math.sin(o.yaw), b = Math.cos(o.yaw); if (Math.abs(dx * a + dz * b) < o.hl + 0.2 && Math.abs(dx * b - dz * a) < o.hw + 0.2) return false; } } return true;
  }
  /** Goes to the car and gets in, if it is near. */
  back(): Refusal {
    const f = this.foot, r = this.town.ride, c = r.car; if (this.stage !== 'foot' || !f || this.pass) return null; if (f.goal) return null; if (this.off > 7) return 'far'; if (!this.free()) return 'room'; const s = Boarding.beside(r.id, r.frame), m = r.racer, fx = Math.sin(m.yaw), fz = Math.cos(m.yaw), own = (x: number, z: number): [number, number] => [(x - m.x) * fx + (z - m.z) * fz, (x - m.x) * fz - (z - m.z) * fx], way = (a: number, b: number): { x: number; z: number } => ({ x: m.x + fx * a + fz * b, z: m.z + fz * a - fx * b }), [a, b] = own(f.x, f.z), L = m.hl + 0.55, W = m.hw + 0.45, via: { x: number; z: number }[] = [];
    // round the car by the shorter end
    if (b < m.hw - 0.05) { const [ta] = own(s.x, s.z), head = Math.abs(L - a) + Math.abs(L - ta) < Math.abs(-L - a) + Math.abs(-L - ta) ? 1 : -1; if (b < -m.hw + 0.1 && Math.abs(a) < L - 0.1) via.push(way(head * L, -W)); via.push(way(head * L, W)); }
    f.to([...via, s], s.yaw, () => { const h = r.board(-1); h.meet(f.x, f.z, f.yaw, f.w.prints(), r.frame, this.floors.ground); r.hero!.root.position.set(f.x, f.y, f.z); this.foot = null; this.stage = 'in'; }); c.pedals.gas = 0; return null;
  }
  /** A bench to sit down on, right here: not while something is in hand. */
  get bench(): number { const f = this.foot; return this.stage === 'foot' && f && f.state === 'free' && !f.goal && !this.pass && !this.hand.length && !f.room ? this.town.folk.bench(f.x, f.z, 1.7) : -1; }
  get seated(): boolean { const s = this.foot?.state; return s === 'bench'; }
  private seat_ = -1;
  /** Sits down on it, or gets up again. */
  rest(): void { const f = this.foot; if (!f) return; if (f.state === 'bench') { f.rise(); return; } const i = this.bench; if (i < 0) return; const b = this.town.city.map.benches[i]; this.seat_ = i; this.town.folk.keep(i, true); f.sit({ x: b.x, z: b.z, yaw: benchYaw(this.town.city.map, b.x, b.z), y: 0.555 }); }
  /** Beside the car again, whatever happened. */
  rescue(): void { const f = this.foot; if (!f) return; const r = this.town.ride, s = Boarding.beside(r.id, r.frame); f.put(s.x, s.z, s.yaw); this.cam.start(r.car.yaw); }
  /** Back at the wheel at once: the car was carried off, the day is over. */
  sit(): void { if (this.stage === 'seat') return; const r = this.town.ride; r.boarding = null; r.legs = null; this.foot = null; this.stage = 'seat'; this.k = 0; r.view.swing(0); r.man(this.town.hero); r.cam = this.was; r.jump(); this.town.traffic.walker = null; this.town.folk.hero = null; this.car.push(...this.hand.splice(0)); this.pass = null; }

  // ---------------------------------------------------------------- things in hand

  /** Something to fetch stands ready there. */
  lay(kind: Goods, name: string, cloth: string, metal: string, at: readonly [number, number, number], yaw: number): void { this.ready?.free(); const c = (this.ready = new Cargo(kind, name, cloth, metal)); this.town.world.scene.add(c.root); c.stand(at[0], at[1], at[2], yaw); }
  /** All of it goes: the job is over, or given up; keep: what was handed over stays where it is. */
  drop(keep = false): void { for (const c of [...this.hand, ...this.car, ...(keep ? [] : this.given.map((g) => g.c))]) c.free(); this.ready?.free(); this.ready = null; this.hand.length = this.car.length = 0; if (!keep) this.given.length = 0; this.pass = null; if (this.foot) for (const g of this.foot.w.grips) g.k = 0; }
  /** Takes what stands ready. */
  fetch(then: () => void): void { const c = this.ready; if (!c || this.pass) return; this.pass = { t: 0, mine: true, to: null, at: c.top(), things: [c], then }; }
  /** Hands over what is in hand. */
  give(to: Soul | null, at: readonly [number, number, number], then: () => void): void { if (!this.hand.length || this.pass) return; this.pass = { t: 0, mine: false, to, at: [at[0], at[1], at[2]], things: [...this.hand], then }; }
  get busy(): boolean { return !!this.pass; }

  // ---------------------------------------------------------------- a moment

  step(dt: number, want: Want | null): void {
    this.t += dt; const T = this.town, f = this.foot; if (this.stage === 'seat') { T.traffic.walker = null; T.folk.hero = null; return; } const P = T.ride.car.pedals; P.gas = 0; P.brake = 0; P.hand = 1; const q = (this.body ??= T.folk.stand(0, 0, 0, 0.5)); const g = T.ride.boarding;
    if (f) { f.facing = null; f.laden = this.hand.length > 0; if (this.seat_ >= 0 && !f.bench) { T.folk.keep(this.seat_, false); this.seat_ = -1; } if (this.pass) { const p = this.pass, dx = p.at[0] - f.x, dz = p.at[2] - f.z; if (Math.hypot(dx, dz) > 0.2) f.facing = Math.atan2(dx, dz) + (p.things[0]?.kind === 'box' || p.things.length > 1 ? 0 : 0.35); }
      const x0 = f.x, z0 = f.z; f.step(dt, this.pass || !want ? STILL : want, this.all(f.x, f.z)); this.jostle(f, dt); if (T.city.surf.at(f.x, f.z) === G.none && T.city.surf.at(x0, z0) !== G.none) { f.x = x0; f.z = z0; f.v = 0; } // not into the sea
      if (f.tread) this.heard.push('step'); this.felt.push(...f.noise.splice(0)); q.x = f.x; q.z = f.z; q.yaw = f.yaw; q.v = f.v; }
    else if (g) { q.x = g.at[0]; q.z = g.at[2]; q.yaw = g.yaw; q.v = 0; }
    T.folk.hero = q; T.traffic.walker = { x: q.x, z: q.z, yaw: q.yaw, vx: Math.sin(q.yaw) * q.v, vz: Math.cos(q.yaw) * q.v, hl: 0.3, hw: 0.3 };
  }
  /** Shoulder to shoulder: people give way a little, and so does the player. */
  private jostle(f: OnFoot, dt: number): void { if (f.bench) return; const s = Math.sin(f.yaw) * f.v, c = Math.cos(f.yaw) * f.v; for (const l of [this.town.folk.souls, this.town.folk.guests, this.town.company.list, this.town.people.extra]) for (const o of l) { const dx = f.x - o.x, dz = f.z - o.z; if (Math.abs(dx) > 0.5 || Math.abs(dz) > 0.5) continue; const d = Math.hypot(dx, dz) || 0.01, out = 0.45 - d; if (out <= 0) continue; const nx = -dx / d, nz = -dz / d, px = Math.cos(f.yaw), pz = -Math.sin(f.yaw), by = nx * px + nz * pz + (o.seed - 0.5) * 0.3 >= 0 ? 1 : -1, wx = nx * 0.45 + px * by * 0.9, wz = nz * 0.45 + pz * by * 0.9 /* they give way to the side they are on already */, sits = o.mode === 'sit' || !!o.inn?.chair, hit = s * nx + c * nz - (sits ? 0 : (Math.sin(o.yaw) * nx + Math.cos(o.yaw) * nz) * o.v); if (hit > 0.7 && this.t - this.met > 0.45 && f.state !== 'down') { this.met = this.t; this.felt.push(['brush', hit]); f.brush(hit, -nx, -nz); if (!sits) this.town.folk.jolt(o, wx * hit * 0.6, wz * hit * 0.6); else o.blow = [nx * hit * 0.3, nz * hit * 0.3]; }
    const k = Math.min(1, dt * 9) * out; f.x += (dx / d) * k; f.z += (dz / d) * k; if (l === this.town.folk.souls && o.mode !== 'sit') { o.x += wx * k; o.z += wz * k; f.x -= px * by * k * 0.4; f.z -= pz * by * k * 0.4; if (f.v > 2.4 && o.mode !== 'leap' && o.mode !== 'cross') { o.mode = 'stare'; o.t = 0; o.next = null; } } } }
  private met = -9;

  /** The figure and what it carries, after the car has been drawn. */
  draw(dt: number): void {
    const T = this.town, r = T.ride, h = r.hero, cam = T.world.camera, g = r.boarding;
    if (g?.sound) { this.heard.push(g.sound === 1 ? 'door' : 'open'); g.sound = 0; }
    if (this.stage === 'out' && !g && r.legs) { const f = (this.foot = new OnFoot(r.legs, this.floors)), s = this.leftAt; f.put(s[0], s[1], s[2], false); this.stage = 'foot'; }
    if (this.stage === 'in' && !g) { this.stage = 'seat'; this.car.push(...this.hand.splice(0)); r.cam = this.was; if (this.was !== 'chase') r.jump(); }
    if (g) this.leftAt = [g.at[0], g.at[2], g.yaw];
    const f = this.foot; if (f && h) { h.root.position.set(f.x, f.y, f.z); h.root.quaternion.setFromAxisAngle(UP, f.yaw); }
    this.carry(dt); if (f && h) h.show(f.w, cam.position.distanceTo(h.root.position), !this.cam.tight, f.room ? 1 : 0);
  }
  private leftAt: [number, number, number] = [0, 0, 0];
  /** Where a place in the world is in the walker's own frame. */
  private own(f: OnFoot, p: readonly number[]): [number, number, number] { const dx = p[0] - f.x, dz = p[2] - f.z, s = Math.sin(f.yaw), c = Math.cos(f.yaw); return [c * dx - s * dz, p[1] - f.y, s * dx + c * dz]; }
  private carry(dt: number): void {
    const f = this.foot, p = this.pass, g = this.town.ride.boarding, H = this.hand; this.car.forEach((c, i) => this.seat(c, i, 0)); if (this.given.length) this.held(dt);
    if (p && f) {
      p.t += dt; const out = smooth(p.t / 0.55), home = smooth((p.t - 0.85) / 0.6), e = out * (1 - home), has = p.mine ? p.t > 0.7 : p.t < 0.75;
      if (p.mine && has && this.ready) { H.unshift(this.ready); this.ready = null; } if (!p.mine && !has && H.length) { H.splice(0).forEach((c, i) => this.given.push({ c, to: p.to, left: i > 0, at: [p.at[0] + (i ? 0.3 * Math.cos(this.yaw) : 0), p.at[1], p.at[2] - (i ? 0.3 * Math.sin(this.yaw) : 0)], yaw: this.yaw })); }
      p.things.forEach((c, i) => { const at = this.own(f, p.at), far = Math.hypot(at[0], at[2]), m = Math.min(1, 0.62 / Math.max(0.01, far)); at[0] = at[0] * m + (p.things.length > 1 ? (i ? 0.16 : -0.16) : 0); at[2] *= m; if (!p.mine) at[1] = Math.min(at[1] + (c.kind === 'box' ? 0 : p.to ? 0 : 0.45), 1.35); c.hold(f.w, p.mine ? out : has ? 1 : 1 - smooth((p.t - 0.75) / 0.4), f.v, at, e, i > 0); if (has) this.inHand(dt, c, f, i > 0); }); // no farther than an arm reaches
      if (p.t > 1.45) { this.pass = null; if (!p.mine) for (const q of f.w.grips) q.k = 0; p.then(); } return;
    }
    if (f) { H.forEach((c, i) => { c.hold(f.w, 1, f.v, null, 0, i > 0); this.inHand(dt, c, f, i > 0); }); return; }
    if (g) H.forEach((c, i) => this.seat(c, i, smooth((g.s - 1.0) / 1.0))); // in and out of the car it goes with its owner
  }
  /** On the seat beside the driver; k: how far it is in the hand of whoever gets out with it. */
  private seat(c: Cargo, i: number, k: number): void {
    const r = this.town.ride, F = r.frame, d = r.driver, g = r.boarding; if (!d) return; const o = BESIDE[Math.min(1, i)], at = [-d.c.hip[0] + o[0], d.c.hip[1] - 0.075 + o[1], d.c.hip[2] + o[2]], put = (q: number): number => F.o[q] + F.l[q] * at[0] + F.u[q] * at[1] + F.f[q] * at[2], yaw = Math.atan2(F.f[0], F.f[2]) + 0.12 + i * 0.2; if (k <= 0 || !g || !r.legs) { c.stand(put(0), put(1), put(2), yaw); return; }
    const j = r.legs.joint(i ? 'hanL' : 'hanR'), A3 = g.axes, hand = [0, 1, 2].map((q) => g.at[q] + A3[0][q] * j[0] + A3[1][q] * (j[1] - 0.08) + A3[2][q] * j[2]), top = c.kind === 'box' ? 0 : 0.45; c.stand(hand[0] + (put(0) - hand[0]) * (1 - k), hand[1] - top + (put(1) - hand[1] + top) * (1 - k) + 0.16 * Math.sin(Math.PI * k), hand[2] + (put(2) - hand[2]) * (1 - k), yaw + k);
  }
  /** After the body has moved: where its hand is now. */
  private inHand(dt: number, c: Cargo, f: OnFoot, left: boolean): void { const [L, R] = f.w.grips, at = c.kind === 'box' ? [(L.at[0] + R.at[0]) / 2, (L.at[1] + R.at[1]) / 2 + 0.018, (L.at[2] + R.at[2]) / 2 + 0.02] : (left ? L : R).at, s = Math.sin(f.yaw), k = Math.cos(f.yaw); c.hang(dt, f.x + k * at[0] + s * at[2], f.y + at[1], f.z - s * at[0] + k * at[2], f.yaw); }
  /** Given away: it hangs from the other's hand, or stands on the counter; forgotten when nobody is near any more. */
  private held(dt: number): void { this.given = this.given.filter((g) => { if (Math.hypot(g.at[0] - this.x, g.at[2] - this.z) > 60) { g.c.free(); return false; } const h = g.to ? this.town.people.hand(g.to, g.left) : null; if (h) g.c.hang(dt, h[0], h[1] - (g.c.kind === 'box' ? 0.02 : 0), h[2], g.to!.yaw); else if (!g.to) g.c.stand(g.at[0], g.at[1], g.at[2], g.yaw + Math.PI); return true; }); }

  /** The camera after the car's own: over from it to the walker's and back. */
  view(dt: number, cam: THREE.PerspectiveCamera): void {
    const g = this.town.ride.boarding, f = this.foot, to = this.stage === 'foot' ? 1 : g ? smooth(((this.stage === 'out' ? g.s : g.s) - 1.5) / 1.1) : 0; this.k = this.stage === 'foot' ? Math.min(1, this.k + dt * 1.6) : Math.min(this.stage === 'in' ? this.k : 1, to); if (this.stage === 'out') this.k = to * 0.35; if (this.stage === 'in') this.k = Math.max(0, this.k - dt * 0.6); if (this.stage === 'seat') { this.k = 0; return; } if (f) this.cam.update(dt, f, this.tall); else if (g) { const s = this.shade ??= new OnFoot(this.town.ride.legs!, this.floors); s.x = g.at[0]; s.z = g.at[2]; s.y = this.floors.height(s.x, s.z); s.yaw = g.yaw; s.v = 0; s.room = null; this.cam.update(dt, s, this.tall); }
    const k = smooth(this.k), C = this.cam; A.fromArray(C.eye); B.fromArray(C.aim); const q0 = Q.copy(cam.quaternion), fov = cam.fov; const p = cam.position.clone().lerp(A, k); cam.up.copy(UP); cam.position.copy(A); cam.lookAt(B); const q1 = cam.quaternion.clone(); cam.quaternion.copy(q0).slerp(q1, k); cam.position.copy(p); cam.fov = fov + (C.fov - fov) * k; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  private shade: OnFoot | null = null;
}
