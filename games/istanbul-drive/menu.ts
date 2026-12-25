// Istanbul Drive: behind the menu: the old car at the kerb while the street goes by.
import Phaser from 'phaser';
import { THREE } from '@core/three';
import { CARS } from './cars';
import { REACH } from './city';
import { loadMeta, PAINTS } from './meta';
import { Pace, start, step, STEPS } from './pace';
import { spotAt } from './places';
import { Town } from './town';

/** Where it stands, at which hour, and where the camera goes: metres ahead and to the left of the car, its height, how far to the left of the car it looks. */
export const MENU_SPOT = { x: 1802, z: 1060, hour: 18.2, ahead: 8.8, left: 5.6, up: 1.25, look: 3.6 };
export function menuStreet(scene: Phaser.Scene, o: typeof MENU_SPOT): Town {
  const touch = scene.sys.game.device.input.touch, base = touch ? 0.75 : 0.85, pace = new Pace(); start(touch, (scene.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer).gl); const T = new Town(scene, REACH.low, { cars: 18, folk: 22, seed: 11, who: loadMeta().who }); T.hour = o.hour; T.relight(); T.take('leylak', PAINTS.leylak[0]); const s = spotAt(T.net, o.x, o.z, undefined, 200)!; T.enter(s.x, s.z, s.yaw, 8); T.ride.car.pedals.hand = 1; let t = 0;
  const P = new THREE.Vector3(), place = (c: THREE.PerspectiveCamera): void => { const r = T.ride.car, k = Math.sin(t * 0.11), l = o.left + k * 0.5, f = o.ahead - Math.abs(k) * 0.4, fx = r.F[0], fz = r.F[2]; P.set(r.p[0] + fx * f + fz * l, r.p[1] - CARS.leylak.cg + o.up + 0.1 * k, r.p[2] + fz * f - fx * l); c.position.copy(P); c.up.set(0, 1, 0); c.lookAt(r.p[0] + fz * o.look, r.p[1] - CARS.leylak.cg + 0.75, r.p[2] - fx * o.look); c.fov = 42; c.updateProjectionMatrix(); };
  // a slow device shows itself here already: the game then starts at the step it needs
  const fit = (): void => { const st = STEPS[step()]; T.world.setQuality(Math.min(base, st.scale)); T.city.care({ ...st, reach: step() > 3 ? st.reach : REACH.low }); T.fleet.reach = st.cars; }; fit();
  (window as unknown as { __town: Town }).__town = T; T.draw(1 / 60, 40, place); T.world.onFrame = (dt) => { if (pace.frame()) fit(); const d = Math.min(dt, 0.05); t += d; T.step(d); T.draw(d, 3, place); }; scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { T.world.onFrame = null; T.ride.free(); T.free(); }); return T;
}
