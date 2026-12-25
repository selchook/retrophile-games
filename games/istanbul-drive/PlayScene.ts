import { ArcadeScene } from '@core';
import { THREE, World3D } from '@core/three';
import { City, REACH } from './city';
import { setCity } from './map';

export class PlayScene extends ArcadeScene {
  world!: World3D; city!: City;
  createGame(): void {
    this.world = new World3D(this, { fov: 60, near: 0.12, far: 20000, background: null, shadows: true });
    this.city = new City(this.world, this.game, setCity(this.cache.binary.get('ist-map')), REACH.mid);
    (window as unknown as { __play: PlayScene }).__play = this;
  }
  look(x: number, z: number, yaw: number, up: number, pitch: number, hour: number, rain: number, reach = 170): void {
    const p = new THREE.Vector3(x, this.city.map.height(x, z), z); this.city.setTime(hour, rain); this.city.settle(p, yaw, reach); const c = this.world.camera; c.position.set(x, p.y + up, z); c.lookAt(x + Math.sin(yaw) * 10, p.y + up + Math.tan(pitch) * 10, z + Math.cos(yaw) * 10); this.city.update(p, yaw, 0.01, 1);
  }
  updateGame(): void { /* a still */ }
}
