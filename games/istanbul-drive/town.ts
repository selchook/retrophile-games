// Istanbul Drive: the city with everything that lives in it: streets, traffic, people, the player's car. The play scene
// and the menu's moving picture both run one of these.
import type Phaser from 'phaser';
import { THREE, World3D } from '@core/three';
import type { CarId } from './cars';
import type { Paint } from './carview';
import { City, type Reach } from './city';
import type { Block } from './drive';
import { Fleet } from './fleet';
import { Company } from './company';
import type { Escort } from './escort';
import { Folk, type Soul } from './folk';
import { HeroView } from './hero';
import type { HeroId } from './heroes';
import { FolkView } from './folkview';
import { setCity } from './map';
import { Ride } from './ride';
import { Mirror } from './mirror';
import type { Want } from './onfoot';
import { Outing } from './outing';
import { step, STEPS } from './pace';
import { Net } from './route';
import { Traffic, type Eye } from './traffic';

const V = new THREE.Vector3(), P = new THREE.Vector3();
export class Town {
  readonly world: World3D; readonly city: City; readonly net: Net; readonly traffic: Traffic; readonly fleet: Fleet; readonly folk: Folk; readonly people: FolkView; /** Who sits and serves in the houses of taste. */ readonly company: Company; readonly mirror: Mirror; ride!: Ride; /** The player out of the car. */ readonly outing: Outing; /** Who the player is. */ hero: HeroView; /** Whoever comes along, and people who wait for the player at a door. */ escort: Escort | null = null; readonly others: Soul[] = []; hour = 9; rain = 0; private blocks: Block[] = []; private clock = 1e9; private tick = 0;
  constructor(scene: Phaser.Scene, reach: Reach, o: { cars: number; folk: number; seed?: number; who: HeroId; gloves?: number }) {
    this.world = new World3D(scene, { fov: 52, near: 0.12, far: 20000, background: null, shadows: true }); const seed = o.seed ?? 5;
    this.city = new City(this.world, scene.game, setCity(scene.cache.binary.get('ist-map')), reach); this.mirror = new Mirror(this.world); this.net = new Net(this.city.map); this.traffic = new Traffic(this.net, this.city.solids, seed); this.traffic.want = o.cars; this.fleet = new Fleet(this.city, this.traffic); this.folk = new Folk(this.net, this.city.solids, this.traffic, this.city.surf, seed + 2); this.folk.want = o.folk; this.people = new FolkView(this.city, this.folk, scene.game); this.fleet.people = this.people; this.company = new Company(this.city.venues.list, (x, z, yaw, s, k) => this.folk.stand(x, z, yaw, s, k), seed); this.people.company = this.company.list; this.hero = new HeroView(o.who, scene.game); this.hero.glove(scene.game, o.gloves ?? 0); this.outing = new Outing(this);
  }
  free(): void { this.outing.drop(); this.city.free(); this.mirror.free(); this.people.free(); this.hero.free(); }
  /** Somebody else gets in. */
  cast(scene: Phaser.Scene, who: HeroId): void { if (this.hero.id === who) return; this.outing.sit(); const o = this.hero; this.hero = new HeroView(who, scene.game); this.hero.glove(scene.game, o.gloves); this.ride.man(this.hero); o.free(); }
  /** The next picture has the hour's light at once. */
  relight(): void { this.clock = 1e9; }
  /** The player gets another car, standing where the old one stood. */
  take(id: CarId, paint: Paint): Ride { this.outing.sit(); const o = this.ride as Ride | undefined, r = (this.ride = new Ride(this.city, id, paint, o?.fx)); if (o) { r.cam = o.cam; r.place(o.car.p[0], o.car.p[2], o.car.yaw); o.free(); } r.man(this.hero); return r; }
  /** Puts the car somewhere and lets the streets round it fill up. */
  enter(x: number, z: number, yaw: number, warm = 6): void {
    this.outing.sit(); this.company.clear(); this.ride.place(x, z, yaw); this.city.setTime(this.hour, this.rain); this.city.settle(P.set(x, this.ride.car.p[1], z), yaw, 150); const eye: Eye = { x, z, yaw }; this.traffic.cars.length = 0; this.traffic.fill(eye); this.folk.fill(eye); const me = this.ride.racer; for (let i = 0; i < warm * 20; i++) { this.traffic.run(1 / 20, eye, me); this.folk.run(1 / 20, eye, me); } this.traffic.honks.length = 0; this.folk.scared = 0; this.ride.fx.clear(); this.mirror.stale();
  }
  /** A moment passes; want: where the player on foot wants to go. */
  step(dt: number, want: Want | null = null): void {
    const r = this.ride, c = r.car, m = this.city.map, O = this.outing; c.blocks = this.traffic.blocks(c.p[0], c.p[2], 16, (x, z) => m.height(x, z), this.blocks); r.run(dt); O.step(dt, want); const e = this.escort; if (e) { e.step(dt); if (e.holds && O.stage === 'seat') this.traffic.walker = { x: e.q.x, z: e.q.z, yaw: e.q.yaw, vx: Math.sin(e.q.yaw) * e.q.v, vz: Math.cos(e.q.yaw) * e.q.v, hl: 0.3, hw: 0.3 }; } this.people.extra = e?.seated ? this.others.filter((q) => q !== e.q) : this.others; const me = r.racer, eye: Eye = { x: O.x, z: O.z, yaw: r.facing }; this.traffic.run(dt, eye, me); this.folk.run(dt, eye, me); const V2 = this.world.camera.position, h = O.foot; this.company.run(dt, h ? eye : { x: V2.x, z: V2.z }, this.hour, this.rain, h, STEPS[step()].crowd); const W = this.city.venues.walkers; W.length = 0; if (h) W.push(h); for (const q of this.company.list) if (q.v > 0.2) W.push(q); if (e && e.q.v > 0.2) W.push(e.q);
  }
  draw(dt: number, ms = 3, cam3?: (c: THREE.PerspectiveCamera) => void): void {
    this.clock += dt; if (this.clock > 0.25) { this.clock = 0; this.city.setTime(this.hour, this.rain); } const r = this.ride, c = r.car, cam = this.world.camera, O = this.outing; r.view.swing2(this.escort?.door ?? 0); r.draw(dt, this.hour); if (O.stage !== 'foot') r.follow(dt); O.draw(dt); O.view(dt, cam); cam3?.(cam); r.fx.update(dt, cam.position, V.set(c.v[0], 0, c.v[2]), O.foot?.room ? 0 : this.rain, r.cam === 'seat'); cam.updateMatrixWorld(); this.render(O.foot ? P.set(O.foot.x, O.foot.y + 0.9, O.foot.z) : P.set(c.p[0], c.p[1], c.p[2]), r.facing, dt, ms);
  }
  /** Everything but the player's car, seen from the camera as it stands. */
  render(p: THREE.Vector3, yaw: number, dt: number, ms: number): void { const cam = this.world.camera; cam.updateMatrixWorld(); this.city.update(p, yaw, dt, ms); this.city.venues.update(dt, cam.position, p); const r = this.ride, c = r.car, s = c.spec, off = s.base * (0.5 - s.front) + s.base / 2 + s.nose - s.len / 2; this.fleet.mine(r.view.root.matrixWorld, off, s.cg, s.wide, s.len, Math.min(1, Math.max(0, 1.6 - (c.p[1] - this.city.map.height(c.p[0], c.p[2])) / s.cg * 0.6))); this.escort?.seat(dt); this.fleet.update(dt, cam); this.people.update(dt, cam, this.rain); this.reflect(); }
  /** The next side or two of what the paint mirrors. */
  reflect(all = false): void { const r = this.ride, c = r.car, n = STEPS[step()].mirror; this.tick++; if (!all && n < 1 && n > 0 && this.tick % Math.round(1 / n)) return; this.mirror.step(P.set(c.p[0], c.p[1] + 0.35, c.p[2]), [r.view.root, ...r.fx.airy, ...this.city.venues.small()], Math.ceil(n), all); }
}
