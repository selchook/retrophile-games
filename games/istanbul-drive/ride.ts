// Istanbul Drive: the player's car as a whole: the simulation, its picture, its lamps and clocks, the marks that knocks
// leave, and the camera that follows it (behind, on the bonnet, in the driver's seat).
import { THREE } from '@core/three';
import { Clocks, plate } from './cards';
import { CARS, type CarId } from './cars';
import { CarView, type Paint } from './carview';
import { Boarding, type Frame } from './boarding';
import type { City } from './city';
import { Car, type Knock } from './drive';
import { COCKPITS, Driver } from './driver';
import { build, Walker } from './gait';
import { Fx } from './fx';
import type { HeroView } from './hero';
import type { Racer } from './traffic';
import { POST } from './surface';
import { grain } from './sparse';
import { U } from './stuff';

export type Cam = 'chase' | 'bonnet' | 'seat';
export const CAMS: Cam[] = ['chase', 'bonnet', 'seat'];
/** Where the driver's eyes are: left, up from the ground, ahead of the middle of the axles. */
const SEAT: Record<CarId, [number, number, number]> = { leylak: [0.33, 1.19, -0.22], poyraz: [0.37, 1.14, -0.24], mehtap: [0.41, 1.3, -0.2], lodos: [0.4, 1.4, -0.22], kackar: [0.36, 1.57, -0.26] };
export const PLATE: Record<CarId, string> = { leylak: '34 LEYLAK', poyraz: '34 POYRAZ', mehtap: '34 MEHTAP', lodos: '34 LODOS', kackar: '34 KAÇKAR' };
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), M4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);

export class Ride {
  readonly car: Car; readonly view: CarView; readonly clocks: Clocks; readonly fx: Fx; cam: Cam = 'chase'; back = false; /** Indicators: −1 left, 1 right. */ ind = 0; /** Knocks of the last frame, for sounds and the rules. */ bumps: Knock[] = []; fuel = 0.8; private blink = 0; private hd = 0; private py = 0; private pull = 0; private jolt = 0; private look = 0; private cut = true; beams = 0; /** Who drives, and their picture; null while nobody sits in it. */ driver: Driver | null = null; hero: HeroView | null = null; horn = false; /** Getting out or in at the moment. */ boarding: Boarding | null = null; /** The body on foot; null while it sits. */ legs: Walker | null = null;
  constructor(readonly city: City, readonly id: CarId, paint: Paint, fx?: Fx) { this.car = new Car(CARS[id], city.surf, city.solids); this.clocks = new Clocks(id); this.view = new CarView(id, paint, plate(PLATE[id]), this.clocks.map); this.view.draw(COCKPITS[id].pull, COCKPITS[id].tilt); city.world.scene.add(this.view.root); this.fx = fx ?? new Fx(city); }
  /** Somebody takes the wheel, or leaves it (null). */
  man(h: HeroView | null): void { this.hero = h; if (!h) { this.driver = null; return; } if (this.driver?.who !== h.id) this.driver = new Driver(h.id, this.id); this.view.body.add(h.root); h.root.rotation.set(0, 0, 0); h.root.position.fromArray(this.driver.at); this.view.draw(this.driver.pull, this.driver.c.tilt); }
  /** The driver stands beside the car already. */
  stand(): Walker { const h = this.hero!, d = this.driver!; this.legs = new Walker(build(h.id), 0.37); this.boarding = null; this.city.world.scene.add(h.root); this.view.draw(d.pull, d.c.tilt); this.view.swing(0); return this.legs; }
  /** The driver gets out (1) or in (-1). */
  board(way: 1 | -1): Boarding { const h = this.hero!, d = this.driver!, w = (this.legs ??= new Walker(build(h.id), 0.37)); this.boarding = new Boarding(d, w, this.id); this.boarding.start(way); this.city.world.scene.add(h.root); this.view.draw(d.pull, d.c.tilt); return this.boarding; }
  /** Where the body of the car is, for whoever gets out of it. */
  get frame(): Frame { const b = this.view.body; b.updateWorldMatrix(true, false); const e = b.matrixWorld.elements; return { o: [e[12], e[13], e[14]], l: [e[0], e[1], e[2]], u: [e[4], e[5], e[6]], f: [e[8], e[9], e[10]] }; }
  private climb(dt: number, ground: (x: number, z: number) => number): void {
    const g = this.boarding!, h = this.hero!, d = this.driver!, w = this.legs!; g.update(dt, this.frame, ground); this.view.swing(g.door); const [x, y, z] = g.axes; M4.makeBasis(A.fromArray(x), B.fromArray(y), C.fromArray(z)); h.root.quaternion.setFromRotationMatrix(M4); h.root.position.fromArray(g.at); h.show(w, this.city.world.camera.position.distanceTo(h.root.position), true, -0.2 + 0.2 * Math.min(1, g.s)); this.view.pose(this.car, dt, d.hands.turn);
    if (!g.done) return; this.boarding = null; if (g.way > 0) w.land(g.at[1]); else { this.legs = null; this.man(h); d.w.take(w); this.view.swing(0); }
  }
  free(): void { if (this.hero) this.hero.root.removeFromParent(); this.view.free(); this.clocks.map.dispose(); }
  place(x: number, z: number, yaw: number): void { this.car.place(x, z, yaw); for (let i = 0; i < 30; i++) this.car.run(1 / 60); this.car.knocks.length = 0; this.hd = yaw; this.cut = true; }
  /** The car as the traffic and the people see it. */
  get racer(): Racer { const c = this.car, s = c.spec, m = c.ahead - s.len / 2; return { x: c.p[0] + c.F[0] * m, z: c.p[2] + c.F[2] * m, yaw: c.yaw, vx: c.v[0], vz: c.v[2], hl: s.len / 2, hw: s.wide / 2 } as Racer; }
  get lit(): boolean { return this.city.light.night > 0.22 || this.city.rain > 0.35; }

  /** Moves the car for a frame and takes in what it ran into. */
  run(dt: number): void {
    const c = this.car, fx = this.fx; c.wet = this.city.light.wet; c.run(dt); this.bumps = c.knocks.splice(0); this.fuel = Math.max(0.12, this.fuel - (c.throttle * 0.00035 + 0.00002) * dt);
    for (const k of this.bumps) {
      const s = c.spec, hard = k.dv > 1.3; if (hard && k.what !== 'ground') { this.view.dent(k.x, 0.55 - s.cg, k.z, Math.min(0.3, 0.02 + (k.dv - 1.3) * 0.028), k.what === 'post' ? 0.42 : Math.min(1.1, 0.5 + k.dv * 0.05)); this.jolt = Math.min(1, this.jolt + k.dv * 0.09); }
      if (k.scrape > 3 && k.what !== 'fence' && Math.random() < 0.5) fx.sparks(k.wx, k.wy, k.wz, c.v[0], c.v[2], 2); if (k.dv > 2.2) { fx.bits(k.wx, k.wy, k.wz, c.v[0], c.v[2], Math.min(26, 5 + k.dv * 2), [[0.75, 0.78, 0.8], [0.12, 0.12, 0.13], this.view.paint.color.toArray() as [number, number, number], ...(k.z > 0 ? [] : [[0.6, 0.04, 0.03] as [number, number, number]])]); }
      const q = k.post; if (!q) continue; const y = this.city.surf.height(q.x, q.z); if (q.kind === POST.tree) { if (k.dv > 1.5) fx.leaves(q.x, y + 5, q.z, Math.min(40, 8 + k.dv * 4)); } else if (q.down) { const n = this.city.nameOf(q); if (n) fx.topple(n.name, q, n.yaw, c.v[0], c.v[2], y, n.hinged); this.city.solids.fallen.add(Math.round(q.x * 10) + ',' + Math.round(q.z * 10)); this.city.touch(); }
    }
    fx.wheels(c, dt, this.city.light.wet);
  }
  /** Puts the picture where the car is. */
  draw(dt: number, hour: number): void {
    const c = this.car, v = this.view, s = c.spec, night = this.city.light.night; this.blink = (this.blink + dt * 1.5) % 1; const on = this.blink < 0.5, back = c.gear < 0; const m = this.legs ? null : this.driver; if (this.boarding) this.climb(dt, (x, z) => this.city.surf.height(x, z)); else if (m) m.update(dt, { steer: c.steer, kmh: c.kmh, ax: c.ax, az: c.az, ay: c.ay, gas: c.pedals.gas, brake: c.pedals.brake, hand: c.pedals.hand, gear: c.gear, ind: this.ind, horn: this.horn, back: this.back }); if (!this.boarding) v.pose(c, dt, this.driver?.hands.turn); if (m && this.hero) this.hero.show(m.w, this.cam === 'seat' ? 0 : this.city.world.camera.position.distanceTo(v.root.position), this.cam !== 'seat', -0.2); this.beams += ((this.lit ? 1 : s.year > '2000' ? 0.1 : 0) - this.beams) * Math.min(1, dt * 6); const stop = back ? c.pedals.gas : c.pedals.brake; v.light({ beam: this.beams, brake: Math.max(stop > 0.05 ? 1 : 0, c.pedals.hand * 0.0), left: this.ind < 0 && on ? 1 : 0, right: this.ind > 0 && on ? 1 : 0, back: back ? 1 : 0 });
    const f = c.ahead - 0.25; U.uBeam.value.set(c.p[0] + c.F[0] * f + c.U[0] * 0.1, c.p[1] + c.F[1] * f + (0.68 - s.cg), c.p[2] + c.F[2] * f, this.lit ? this.beams * (0.25 + 0.75 * night) * (1 - Math.min(0.7, c.harm[0] * 0.6)) : 0); U.uBeamD.value.set(c.F[0], c.F[1] - 0.012, c.F[2]).normalize();
    v.inside(this.cam === 'seat'); v.thin(this.cam === 'chase' ? grain.value : 0); if (this.cam === 'seat') { this.clocks.draw({ kmh: c.kmh, rpm: c.rpm, gear: back ? 'R' : c.manual ? String(c.gear) : c.kmh < 1 && c.pedals.gas < 0.05 ? 'N' : 'D' + c.gear, fuel: this.fuel, hour, left: this.ind < 0 && on, right: this.ind > 0 && on, beam: this.lit, esc: c.escOn || c.absOn, warn: c.health < 0.45, night }, dt); (v.dial.material as THREE.MeshBasicMaterial).color.setScalar(s.tone === 'old' || s.tone === 'truck' ? 0.35 + 0.5 * (1 - night) : 0.62 + 0.38 * (1 - night)); }
  }
  /** The camera. */
  follow(dt: number): void {
    const c = this.car, s = c.spec, cam = this.city.world.camera, sp = Math.hypot(c.v[0], c.v[2]), k = (r: number): number => (this.cut ? 1 : 1 - Math.exp(-dt * r)); this.jolt *= Math.exp(-dt * 5); const rough = c.wheels.some((w) => w.cls === 3 || w.cls === 4 || w.cls === 10) ? Math.min(1, sp / 12) : 0, sh = this.jolt * 0.10 + rough * 0.012 + Math.max(0, sp - 35) * 0.0004, sx = (Math.random() - 0.5) * sh, sy = (Math.random() - 0.5) * sh;
    this.look += ((this.back ? 1 : 0) - this.look) * (this.back !== this.look > 0.5 ? 1 : k(20));
    if (this.cam === 'chase') {
      const going = sp > 2.5 && c.speed > 0 ? c.yaw + wrap(Math.atan2(c.v[0], c.v[2]) - c.yaw) * 0.55 : c.yaw; this.hd += wrap(going - this.hd) * k(2.6 + Math.min(4, sp * 0.22)); this.py += (c.p[1] - this.py) * k(9); this.pull += (Math.max(-6, Math.min(9, c.az)) - this.pull) * k(3); const a = this.hd + this.look * Math.PI, dist = 3.9 + s.len * 0.64 + this.pull * 0.05 + sp * 0.008, up = 1.12 + s.high * 0.66, x = c.p[0] - Math.sin(a) * dist, z = c.p[2] - Math.cos(a) * dist, free = Math.max(0.32, this.city.solids.sight(c.p[0], c.p[2], x, z) - 0.06); A.set(c.p[0] - Math.sin(a) * dist * free, this.py - s.cg + up + (1 - free) * 0.7, c.p[2] - Math.cos(a) * dist * free); A.y = Math.max(A.y, this.city.surf.height(A.x, A.z) + 0.5);
      cam.position.set(A.x + sx, A.y + sy, A.z); cam.up.copy(UP); cam.lookAt(c.p[0] + Math.sin(a) * 2.2, this.py - s.cg + s.high * 0.62 + 0.28, c.p[2] + Math.cos(a) * 2.2); cam.fov = 49 + Math.min(11, sp * 0.24);
    } else {
      const off = s.base * (0.5 - s.front), seat = SEAT[this.id], P = this.cam === 'seat' ? A.set(seat[0], seat[1] - s.cg, seat[2] + off) : A.set(0, s.high * 0.72 - s.cg + 0.12, c.ahead - s.nose - 0.35); P.x += Math.max(-0.03, Math.min(0.03, -c.ax * 0.004)); P.z += Math.max(-0.05, Math.min(0.04, -c.az * 0.005)); P.applyQuaternion(this.view.root.quaternion).add(this.view.root.position); cam.position.set(P.x + sx * 0.4, P.y + sy * 0.4, P.z);
      const turn = this.look > 0.5 ? (this.cam === 'seat' ? Math.PI * 0.88 : Math.PI) : 0; this.pull += (Math.max(-0.42, Math.min(0.42, c.steer * 0.9)) - this.pull) * k(4); const y = turn + (turn ? 0 : this.pull * (this.cam === 'seat' ? 1 : 0.6)), pitch = this.cam === 'seat' ? (s.tone === 'old' ? -0.17 : s.tone === 'truck' ? -0.16 : -0.075) : -0.05; B.set(Math.sin(y), pitch, Math.cos(y)).applyQuaternion(this.view.root.quaternion).add(cam.position); cam.up.set(c.U[0], c.U[1], c.U[2]).lerp(UP, 0.45).normalize(); cam.lookAt(B); cam.fov = this.cam === 'seat' ? 60 : 54 + Math.min(8, sp * 0.16);
    }
    this.cut = false; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  /** Which way the camera looks. */
  get facing(): number { const e = this.city.world.camera.matrixWorld.elements; return Math.atan2(-e[8], -e[10]); }
  swap(): Cam { this.cam = CAMS[(CAMS.indexOf(this.cam) + 1) % CAMS.length]; this.cut = true; this.pull = 0; return this.cam; }
  jump(): void { this.cut = true; }
  mend(): void { this.car.harm.fill(0); for (const w of this.car.wheels) w.bent = 0; this.view.mend(); }
}
