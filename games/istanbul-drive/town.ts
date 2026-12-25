// Istanbul Drive: the city with everything that lives in it: streets, traffic, people, the player's car. The play scene
// and the menu's moving picture both run one of these.
import type Phaser from 'phaser';
import { THREE, World3D } from '@core/three';
import type { CarId } from './cars';
import type { Paint } from './carview';
import { City, type Reach } from './city';
import type { Block } from './drive';
import { Fleet } from './fleet';
import { Folk } from './folk';
import { FolkView } from './folkview';
import { setCity } from './map';
import { Ride } from './ride';
import { Net } from './route';
import { Traffic, type Eye } from './traffic';

const V = new THREE.Vector3(), P = new THREE.Vector3();
export class Town {
  readonly world: World3D; readonly city: City; readonly net: Net; readonly traffic: Traffic; readonly fleet: Fleet; readonly folk: Folk; readonly people: FolkView; ride!: Ride; hour = 9; rain = 0; private blocks: Block[] = []; private clock = 1e9;
  constructor(scene: Phaser.Scene, reach: Reach, o: { cars: number; folk: number; quality?: number; seed?: number }) {
    this.world = new World3D(scene, { fov: 52, near: 0.12, far: 20000, background: null, shadows: true, quality: o.quality ?? 1 }); const seed = o.seed ?? 5;
    this.city = new City(this.world, scene.game, setCity(scene.cache.binary.get('ist-map')), reach); this.net = new Net(this.city.map); this.traffic = new Traffic(this.net, this.city.solids, seed); this.traffic.want = o.cars; this.fleet = new Fleet(this.city, this.traffic); this.folk = new Folk(this.net, this.city.solids, this.traffic, seed + 2); this.folk.want = o.folk; this.people = new FolkView(this.city, this.folk);
  }
  /** The next picture has the hour's light at once. */
  relight(): void { this.clock = 1e9; }
  /** The player gets another car, standing where the old one stood. */
  take(id: CarId, paint: Paint): Ride { const o = this.ride as Ride | undefined, r = (this.ride = new Ride(this.city, id, paint, o?.fx)); if (o) { r.cam = o.cam; r.place(o.car.p[0], o.car.p[2], o.car.yaw); o.free(); } return r; }
  /** Puts the car somewhere and lets the streets round it fill up. */
  enter(x: number, z: number, yaw: number, warm = 6): void {
    this.ride.place(x, z, yaw); this.city.setTime(this.hour, this.rain); this.city.settle(P.set(x, this.ride.car.p[1], z), yaw, 150); const eye: Eye = { x, z, yaw }; this.traffic.cars.length = 0; this.traffic.fill(eye); this.folk.fill(eye); const me = this.ride.racer; for (let i = 0; i < warm * 20; i++) { this.traffic.run(1 / 20, eye, me); this.folk.run(1 / 20, eye, me); } this.traffic.honks.length = 0; this.folk.scared = 0; this.ride.fx.clear();
  }
  /** A moment passes. */
  step(dt: number): void {
    const r = this.ride, c = r.car, m = this.city.map; c.blocks = this.traffic.blocks(c.p[0], c.p[2], 16, (x, z) => m.height(x, z), this.blocks); r.run(dt); const me = r.racer, eye: Eye = { x: c.p[0], z: c.p[2], yaw: r.facing }; this.traffic.run(dt, eye, me); this.folk.run(dt, eye, me);
  }
  draw(dt: number, ms = 3, cam3?: (c: THREE.PerspectiveCamera) => void): void {
    this.clock += dt; if (this.clock > 0.25) { this.clock = 0; this.city.setTime(this.hour, this.rain); } const r = this.ride, c = r.car, cam = this.world.camera; r.draw(dt, this.hour); r.follow(dt); cam3?.(cam); r.fx.update(dt, cam.position, V.set(c.v[0], 0, c.v[2]), this.rain, r.cam === 'seat'); cam.updateMatrixWorld(); this.render(P.set(c.p[0], c.p[1], c.p[2]), r.facing, dt, ms);
  }
  /** Everything but the player's car, seen from the camera as it stands. */
  render(p: THREE.Vector3, yaw: number, dt: number, ms: number): void { const cam = this.world.camera; cam.updateMatrixWorld(); this.city.update(p, yaw, dt, ms); this.fleet.update(dt, cam); this.people.update(cam); }
}
