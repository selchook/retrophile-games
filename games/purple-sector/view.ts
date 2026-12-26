// Purple Sector: one circuit with its cars on screen: puts ground, scenery, cars and effects together,
// and holds the cameras (near and far chase, roll hoop, cockpit, behind, trackside, a slow fly-by).
import Phaser from 'phaser';
import { THREE, World3D } from '@core/three';
import { CrewView, driverWear } from './crewview';
import { PedalCam, Pilot, type Rect } from './pilot';
import { stopTime } from './stop';
import { CarViews } from './cars';
import { clamp, damp, lerp, smooth, wrapPi } from './defs';
import { bentMost, flat } from './damage';
import { Fx } from './fx';
import { Ground } from './ground';
import { Land } from './land';
import { Pace, STEPS, step } from './pace';
import { Rain, Sheen } from './rain';
import type { Car, Session } from './race';
import { Scenery } from './scenery';
import type { Track } from './track';

export type CamId = 'chase' | 'far' | 'hoop' | 'cockpit';
export const CAMS: CamId[] = ['chase', 'far', 'hoop', 'cockpit'];
const lands = new Map<string, Land>();
const landOf = (t: Track): Land => { let l = lands.get(t.def.id); if (!l) { lands.clear(); lands.set(t.def.id, l = new Land(t)); } return l; };

export const newWorld = (scene: Phaser.Scene): World3D => new World3D(scene, { fov: 60, near: 0.12, far: 3200, background: null, shadows: true });

export class RaceView {
  readonly ground: Ground; readonly scenery: Scenery; readonly cars: CarViews; readonly crew: CrewView; readonly fx: Fx; readonly rain: Rain; private sheen: Sheen | null = null;
  cam: CamId = 'chase'; /** Overrides the driver's camera. */ show: 'drive' | 'back' | 'tv' | 'fly' = 'drive';
  /** The driving line: 0 off, 1 before bends, 2 everywhere. */ aid = 2;
  private pos = new THREE.Vector3(); private look = new THREE.Vector3(); private vel = new THREE.Vector3(); private old = new THREE.Vector3(); private yaw = 0; private snap = true; private shakeT = 0; private shakeA = 0; private t = 0; private tvAt: THREE.Vector3 | null = null; private tvS = 0; private fov = 60; private wide: boolean; private size: { width: number; height: number };

  /** Builds the circuit in `world`, which must be new or cleared. */
  constructor(readonly world: World3D, scene: Phaser.Scene, readonly session: Session, o: { low?: boolean; focus?: Car; /** Render scale at the best step. */ quality?: number } = {}) {
    const t = session.track, land = landOf(t); this.wide = scene.scale.width > scene.scale.height; this.size = scene.scale; const low = o.low ?? !this.wide;
    this.ground = new Ground(this.world, scene.game, t, land, low); this.scenery = new Scenery(this.world, scene.game, t, land, this.ground.look, this.ground.fine, low);
    this.cars = new CarViews(this.world, scene.game, session.cars, low, t); this.crew = new CrewView(this.world, scene.game, low); this.fx = new Fx(this.world, low); this.rain = new Rain(this.world, low, !!this.ground.look.night, session.cars.length); if (!low && t.def.rain > 0) { this.sheen = new Sheen(this.world); Object.assign(this.ground.u, this.sheen.u); } this.focus = o.focus ?? session.me; this.quality = o.quality ?? 1; this.low = low; if (low) this.small = this.world.scene.children.filter((q) => q.name === 'flags' || q.name === 'shade' || q.name === 'umbrellas'); this.economy();
  }
  /** How far the camera has swung round the car in the pits, 0..1, and by what angle. */ private orbit = 0; private swing = 1;
  /** Where the picture from the footwell goes (seen from the cockpit only); null: none. */ pedals: Rect | null = null; private foot: PedalCam | null = null; /** The driver beside the car: in the garage. */ pilot: Pilot | null = null;
  /** Is the picture from the footwell up? */ get feet(): boolean { return !!this.foot?.on; }
  /** Puts the driver beside the car, or sends them away. */
  attend(on: boolean): void { this.pilot = on ? this.pilot ?? new Pilot() : null; this.crew.extras = this.pilot ? [this.pilot] : []; this.cars.empty = on; }
  private stand(p: Pilot, c: Car, t: Track, eye: THREE.Vector3): void { const side = 1.75, turn = 0.62, sn = Math.sin(c.h), cs = Math.cos(c.h); this.body.makeRotationY(c.h + turn).setPosition(c.x + sn * 0.55 + cs * side, c.y + 0.55 * t.slope(c.s) + 0.004, c.z + cs * 0.55 - sn * side); p.at.copy(this.body); this.at.copy(eye).applyMatrix4(this.body.invert()); p.tint = driverWear(c.team); p.update(this.t, [this.at.x, this.at.y, this.at.z]); }
  /** Too small to tell in a phone's mirrors. */ private small: THREE.Object3D[] = [];
  private pace = new Pace(); private quality: number; private low: boolean;
  /** Once per drawn frame: a device that falls behind gets a lighter picture. */
  keepPace(): void { if (this.pace.frame()) this.economy(); }
  /** Draws what the present step of pace.ts allows. */
  economy(): void { const q = STEPS[step()]; this.world.setQuality(this.quality * q.scale); this.ground.sun.castShadow = q.shadows; this.cars.economy(this.low || !q.fine, !q.shadows); this.crew.economy(q.shadows); }
  focus: Car;
  shake(a: number): void { this.shakeA = Math.max(this.shakeA, a); this.shakeT = 0.4; }
  /** Puts the camera where it belongs at once (a cut). */
  cut(): void { this.snap = true; this.tvAt = null; }

  update(dt: number): void {
    const s = this.session, c = this.focus, t = s.track, cam = this.world.camera; this.t += dt;
    const g = this.ground; g.update(dt); g.weather(s.cloud, s.rain, s.wet);
    const drive = this.show === 'drive' || this.show === 'back'; g.u.uAid.value = drive && c.human && c.mode !== 'pit' ? this.aid : 0; g.u.uCar.value.set(c.s, c.v, c.d, clamp(60 + c.v * 1.9, 70, 190));
    this.cars.cockpit = this.show === 'drive' && this.cam === 'cockpit'; if (s.phase === 'grid') this.cars.ready();
    this.camera(dt, c, t, cam);
    this.vel.copy(cam.position).sub(this.old).divideScalar(Math.max(dt, 1e-3)); this.old.copy(cam.position); if (this.vel.lengthSq() > 120 * 120) this.vel.set(0, 0, 0);
    if (this.pilot) this.stand(this.pilot, c, t, cam.position); if (this.pedals && this.cars.cockpit && !this.director && step() === 0) { this.foot ??= new PedalCam(this.world, this.crew); this.foot.update(dt, c, this.pedals, this.size.width, this.size.height); } else this.foot?.hide();
    this.crew.update(dt, s, this.cars, cam.position, Math.tan((cam.fov * Math.PI) / 360) / 0.577);
    this.cars.update(dt, cam.position, Math.tan((cam.fov * Math.PI) / 360) / 0.577, (q) => t.slope(q), s.wet, !!g.look.night);
    const d = g.look.dirt; this.fx.cars(s.cars, dt, cam.position, s.wet, t.def.trap === 'gravel' ? [0.62, 0.55, 0.44] : t.def.trap === 'grass' ? [0.45, 0.44, 0.30] : [d[0] * 0.8, d[1] * 0.8, d[2] * 0.8], g.air); this.fx.update(dt);
    this.rain.update(dt, s, c, this.vel, g.air, this.world.renderer.domElement.height, this.show !== 'drive' ? 0 : this.cam === 'cockpit' ? 1 : this.cam === 'hoop' ? 0.7 : 0, (i) => this.at.set(0, 0.33, -2.32).applyMatrix4(this.cars.frame(i, t.slope(s.cars[i].s), this.body)));
    this.excite(dt); this.scenery.setLights(s.phase === 'grid' ? s.lights : 0); this.scenery.update(dt, s.rain);
    // the shadow box moves in steps of its own pixels so that edges do not crawl
    const sun = g.sun, off = sun.position.clone().sub(sun.target.position), fwd = new THREE.Vector3(); cam.getWorldDirection(fwd); const p = drive ? new THREE.Vector3(c.x, c.y, c.z).addScaledVector(fwd.setY(0).normalize(), 14) : new THREE.Vector3(c.x, c.y, c.z); const px = 68 / sun.shadow.mapSize.x * 8; p.set(Math.round(p.x / px) * px, Math.round(p.y), Math.round(p.z / px) * px); sun.target.position.copy(p); sun.position.copy(p).add(off);
    this.behind(c, t);
    if (this.sheen) { if (step() === 0 && s.wet > 0.12) this.sheen.draw(this.world, c.x, c.y, c.z, t.heading(c.s), t.slope(c.s), s.wet); else this.ground.u.uRefA.value = 0; }
  }

  /** How loud and wild the people are, 0..1: up at the lights, at a place won, when someone breaks down and at the flag; it dies away by itself. */
  hype = 0; private was = { phase: '', place: 0, done: false, out: false };
  private excite(dt: number): void {
    const s = this.session, w = this.was, me = s.me, done = me.done > 0; let k = 0;
    if (w.phase === 'grid' && s.phase === 'run') k = 1; if (w.phase && s.place < w.place && s.phase === 'run') k = 0.55; if (done && !w.done) k = 1; if (me.out && !w.out) k = 0.6; if (s.phase === 'grid') k = 0.05 * s.lights;
    this.was = { phase: s.phase, place: s.place, done, out: me.out }; this.hype = Math.max(k, this.hype * Math.exp(-dt / (done ? 14 : 6)));
    // while nothing goes on a wave runs along the stands
    const len = s.track.len, wave = this.hype < 0.12 ? ((this.t % 46) * 24) % len : -1e5; this.scenery.watch(s.cars, this.world.camera.position, this.hype, wave > len / 2 ? wave - len : wave - 190, s.cars.some((c) => c.done > 0));
  }

  /** What is behind the car, in the cockpit's mirrors. */
  private behind(c: Car, t: Track): void { this.cars.live(this.cars.cockpit)?.draw(this.world, c, Math.atan(t.slope(c.s)), step(), this.small, this.ground.rows); }

  /** Someone else holds the camera (the menu's slow lap). */
  private nod = new THREE.Vector3(); private body = new THREE.Matrix4(); private at = new THREE.Vector3();
  director: ((dt: number, cam: THREE.PerspectiveCamera) => void) | null = null;
  private camera(dt: number, c: Car, t: Track, cam: THREE.PerspectiveCamera): void {
    if (this.director) { this.director(dt, cam); return; }
    const k = this.snap ? 1 : 0, sn = Math.sin(c.h), cs = Math.cos(c.h), fast = clamp(c.v / 88, 0, 1), P = this.pos, L = this.look; let fov = 60; cam.up.set(0, 1, 0); const tall = this.wide ? 0 : 1;
    const at = (l: number, w: number, h: number, out: THREE.Vector3): THREE.Vector3 => out.set(c.x + sn * l + cs * w, c.y + h - l * 0, c.z + cs * l - sn * w), pitch = Math.atan(t.slope(c.s));
    if (this.show === 'drive' && this.cam === 'cockpit') {
      // the eye is in the car and stays at its place behind the wheel: the head only gives a little to the forces
      const i = this.session.cars.indexOf(c), nod = this.nod, k = this.snap ? 1 : 1 - Math.exp(-9 * dt); nod.z += (clamp(-c.ax * 0.00045, -0.007, 0.022) - nod.z) * k; nod.x += (clamp(-c.ay * 0.00036, -0.015, 0.015) - nod.x) * k; nod.y = Math.sin(c.s * 0.9) * 0.0016 * fast + Math.sin(this.t * 61) * 0.0007 * fast;
      const m = this.cars.frame(i, t.slope(c.s), this.body); P.set(nod.x, 0.773 + nod.y - nod.z * 0.35, -0.055 + nod.z).applyMatrix4(m); L.set(c.steer * 0.7, 0.773 - 10 * Math.tan(0.125) - nod.z * 6, 10).applyMatrix4(m); cam.up.setFromMatrixColumn(m, 1); fov = 66 + fast + tall * 17;
    }
    else if (this.show === 'drive' && this.cam === 'hoop') { at(-0.72, 0.0, 1.22, P); at(12, c.steer * 0.7, 0.55 + 12 * Math.tan(pitch), L); fov = lerp(60, 72, fast) + tall * 12; }
    else if (this.show === 'drive' || this.show === 'back') {
      const back = this.show === 'back', far = this.cam === 'far'; let dist = (far ? 8.4 : 5.9) + fast * 0.9 + clamp(-c.ax * 0.012, -0.35, 0.5) + tall * 1.8, high = (far ? 3.0 : 1.95) + tall * 0.55;
      // the camera turns a little later than the car and looks into the bend
      const want = c.h + wrapPi(c.dir - c.h) * 0.4; this.yaw = this.snap ? want : this.yaw + wrapPi(want - this.yaw) * (1 - Math.exp(-7.5 * dt)); 
      // while the crew works it swings round to the front of the car on the side of the lane, and is back behind it when the sign goes up
      const end = stopTime(c.pitFix), stop = c.mode === 'pit' && c.pitT > 0 && c.pitT < end - 0.3; this.orbit = this.snap ? (stop ? 1 : 0) : damp(this.orbit, stop ? 1 : 0, stop ? 1.7 : 4.5, dt); if (stop) this.swing = 0.75 + 1.35 * smooth(0, end, c.pitT); const o = this.orbit; dist = lerp(dist, 6.5, o); high = lerp(high, 2.15, o);
      const y = this.yaw + (back ? Math.PI : 0) + o * this.swing * t.def.pit, ahead = Math.sin(y), ac = Math.cos(y); P.set(c.x - ahead * dist, 0, c.z - ac * dist); const road = c.y - (back ? -1 : 1) * dist * Math.tan(pitch); P.y = this.snap ? road + high : damp(cam.position.y, road + high, 14, dt); L.set(c.x + ahead * 9, c.y + (back ? -1 : 1) * 9 * Math.tan(pitch) + 0.75 - tall * 0.75, c.z + ac * 9); fov = lerp(lerp(far ? 54 : 57, far ? 64 : 70, fast ** 1.4), 52, o) + tall * 9; if (o > 0.001) L.lerp(this.at.set(c.x, c.y + 0.55, c.z), o); void k;
    } else if (this.show === 'tv') this.tv(c, t, P, L, (f) => { fov = f; });
    else { const a = this.t * 0.09 + 0.6, r = this.wide ? 9.5 : 14.5; P.set(c.x + Math.sin(a) * r, c.y + 2.6 + Math.sin(this.t * 0.17) * 0.9, c.z + Math.cos(a) * r); L.set(c.x, c.y + 0.6, c.z); fov = 42; }
    if (this.shakeT > 0) { this.shakeT -= dt; const q = this.shakeA * clamp(this.shakeT / 0.4, 0, 1); P.x += (Math.random() - 0.5) * q; P.y += (Math.random() - 0.5) * q; P.z += (Math.random() - 0.5) * q; if (this.shakeT <= 0) this.shakeA = 0; }
    if (this.show === 'drive' && c.v > 40) { const q = (this.cam === 'cockpit' ? 0.3 : 1) * smooth(55, 88, c.v) * 0.012 + (c.ground === 1 ? 0.03 : c.ground === 2 ? 0.05 : 0); P.y += (Math.random() - 0.5) * q; P.x += (Math.random() - 0.5) * q * 0.6; }
    if (this.show === 'drive' && c.damage > 0 && c.v > 3) { const q = (flat(c.parts) * 0.02 + bentMost(c.parts) * 0.012) * clamp(c.v / 25, 0.2, 1); P.y += Math.sin(this.t * 47) * q * 0.6 + (Math.random() - 0.5) * q; P.x += (Math.random() - 0.5) * q * 0.7; }
    cam.position.copy(P); cam.lookAt(L); this.fov = this.snap ? fov : damp(this.fov, fov, 5, dt); if (Math.abs(cam.fov - this.fov) > 0.02) { cam.fov = this.fov; cam.updateProjectionMatrix(); } this.snap = false;
  }

  /** The best lap's ghost at `sec` into the lap (nothing outside it). */
  ghost(trace: number[] | null, sec: number): void {
    const n = trace ? trace.length / 3 : 0, q = sec * 10, i = Math.floor(q), t = this.session.track, c = this.focus;
    if (!trace || sec < 0 || i + 1 >= n) { this.cars.ghost(null); return; }
    const f = q - i, a = i * 3, b = a + 3, s0 = trace[a] / 10, s = t.wrap(s0 + t.diff(s0, trace[b] / 10) * f), p = t.point(s, lerp(trace[a + 1], trace[b + 1], f) / 20), h = t.heading(s) + lerp(trace[a + 2], trace[b + 2], f) / 200;
    this.cars.ghost(Math.hypot(p.x - c.x, p.z - c.z) < 3.4 ? null : { x: p.x, y: p.y, z: p.z, h, pitch: -Math.atan(t.slope(s)), spin: s / 0.35 });
  }

  /** Trackside: a camera on a post at the next bend follows the car, then the next one takes over. */
  private tv(c: Car, t: Track, P: THREE.Vector3, L: THREE.Vector3, fov: (f: number) => void): void {
    const far = this.tvAt ? Math.hypot(this.tvAt.x - c.x, this.tvAt.z - c.z) : 1e9, gone = this.tvAt && t.diff(this.tvS, c.s) > 60;
    if (!this.tvAt || gone || far > 260) { this.tvS = t.wrap(c.s + 95); const side = -Math.sign(t.read(t.k, this.tvS) || 1), room = t.read(side > 0 ? t.roomL : t.roomR, this.tvS), w = t.read(side > 0 ? t.wallL : t.wallR, this.tvS), q = t.point(this.tvS, side * Math.min(w - 0.1, room)); this.tvAt = new THREE.Vector3(q.x, q.y + 4.9, q.z); this.snap = true; }
    P.copy(this.tvAt); L.set(c.x, c.y + 0.6, c.z); fov(clamp((this.wide ? 1100 : 760) / Math.max(14, Math.hypot(P.x - c.x, P.z - c.z)), 10, this.wide ? 52 : 40));
  }
}
