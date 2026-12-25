// Istanbul Drive: behind the menu: the old car at the kerb while the street goes by.
import Phaser from 'phaser';
import { THREE } from '@core/three';
import { CARS } from './cars';
import { REACH } from './city';
import { PAINTS } from './meta';
import { spotAt } from './places';
import { Town } from './town';

/** Where it stands, at which hour, and where the camera goes: metres ahead and to the left of the car, its height, how far beside the car it looks. */
export const MENU_SPOT = { x: 1113, z: 938, hour: 17.4, ahead: 7.2, left: 3.6, up: 1.35, look: 0 };
export function menuStreet(scene: Phaser.Scene, o: typeof MENU_SPOT): Town {
  const touch = scene.sys.game.device.input.touch, T = new Town(scene, REACH.low, { cars: 18, folk: 22, quality: touch ? 0.75 : 0.85, seed: 11 }); T.hour = o.hour; T.take('leylak', PAINTS.leylak[0]); const s = spotAt(T.net, o.x, o.z, undefined, 200)!; T.enter(s.x, s.z, s.yaw, 8); T.ride.car.pedals.hand = 1; let t = 0;
  const P = new THREE.Vector3(), place = (c: THREE.PerspectiveCamera): void => { const r = T.ride.car, k = Math.sin(t * 0.11), l = o.left + k * 0.5, f = o.ahead - Math.abs(k) * 0.4, fx = r.F[0], fz = r.F[2]; P.set(r.p[0] + fx * f + fz * l, r.p[1] - CARS.leylak.cg + o.up + 0.1 * k, r.p[2] + fz * f - fx * l); c.position.copy(P); c.up.set(0, 1, 0); c.lookAt(r.p[0] + fz * o.look, r.p[1] - CARS.leylak.cg + 0.95, r.p[2] - fx * o.look); c.fov = 40; c.updateProjectionMatrix(); };
  T.draw(1 / 60, 40, place); T.world.onFrame = (dt) => { const d = Math.min(dt, 0.05); t += d; T.step(d); T.draw(d, 3, place); }; scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { T.world.onFrame = null; T.ride.free(); }); return T;
}
