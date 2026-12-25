import { ArcadeScene } from '@core';
import { THREE, World3D } from '@core/three';
import { City, REACH } from './city';
import { setCity } from './map';
import { CARS, type CarId } from './cars';
import { CarView } from './carview';
import { Car } from './drive';
import { Fleet } from './fleet';
import { Folk } from './folk';
import { FolkView } from './folkview';
import { Net } from './route';
import { Traffic } from './traffic';

export class PlayScene extends ArcadeScene {
  world!: World3D; city!: City; traffic!: Traffic; fleet!: Fleet; folk!: Folk; people!: FolkView;
  createGame(): void {
    this.world = new World3D(this, { fov: 60, near: 0.12, far: 20000, background: null, shadows: true });
    this.city = new City(this.world, this.game, setCity(this.cache.binary.get('ist-map')), REACH.mid); this.traffic = new Traffic(new Net(this.city.map), this.city.solids, 5); this.traffic.want = 40; this.fleet = new Fleet(this.city, this.traffic); this.folk = new Folk(this.traffic.net, this.city.solids, this.traffic, 3); this.people = new FolkView(this.city, this.folk);
    (window as unknown as { __play: PlayScene }).__play = this;
  }
  /** Lets the streets round a place live for some seconds. */
  live(x: number, z: number, yaw: number, sec: number): void { const eye = { x, z, yaw }; this.traffic.cars.length = 0; this.traffic.fill(eye); this.folk.fill(eye); for (let i = 0; i < sec * 30; i++) { this.traffic.run(1 / 30, eye, null); this.folk.run(1 / 30, eye, null); } }
  look(x: number, z: number, yaw: number, up: number, pitch: number, hour: number, rain: number, reach = 170): void {
    const p = new THREE.Vector3(x, this.city.map.height(x, z), z); this.city.setTime(hour, rain); this.city.settle(p, yaw, reach); const c = this.world.camera; c.position.set(x, p.y + up, z); c.lookAt(x + Math.sin(yaw) * 10, p.y + up + Math.tan(pitch) * 10, z + Math.cos(yaw) * 10); this.city.update(p, yaw, 0.01, 1); c.updateMatrixWorld(); this.fleet.update(0.02, c); this.people.update(c);
  }
  /** A car on the road at a place, seen from an angle: distance, height. */
  show(id: CarId, color: number, flake: number, x: number, z: number, yaw: number, from: number, dist: number, up: number, hour: number, rain: number, dents = 0): void {
    const map = this.city.map, hit = map.nearest(x, z), c = new Car(CARS[id], this.city.surf, this.city.solids); if (hit) { const a = map.along(hit.e, hit.s); x = a.x; z = a.z; yaw = Math.atan2(a.tx, a.tz); } c.place(x, z, yaw); for (let i = 0; i < 60; i++) c.run(1 / 60); const v = new CarView(id, { color, flake }, null, null); this.world.scene.add(v.root); if (dents) v.dent(0.6, 0, 2, 0.3, 0.9); c.pedals.steer = 0.5; c.steer = -0.35; for (const w of c.wheels) if (w.front) w.angle = -0.35; v.pose(c, 1); v.light({ beam: hour > 18 ? 1 : 0.2, brake: 0, left: 0, right: 0, back: 0 });
    this.look(x, z, yaw, 2, 0, hour, rain, 100); const cam = this.world.camera, a = yaw + from; cam.position.set(x + Math.sin(a) * dist, c.p[1] + up, z + Math.cos(a) * dist); cam.fov = 40; cam.updateProjectionMatrix(); cam.lookAt(x, c.p[1] + 0.1, z); this.city.update(new THREE.Vector3(x, c.p[1], z), a + Math.PI, 0.01, 1); (this as unknown as { v: CarView }).v = v;
  }
  updateGame(): void { /* a still */ }
}
