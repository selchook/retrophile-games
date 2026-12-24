// Firefly Isle's menu backdrop: dusk at the meadow's lantern stone, lit, its fireflies circling and the
// walker cheering beside it, the peak with the Great Tree behind. The island itself, with a run of
// the rules whose clock stands still; the camera breathes a little.
import type Phaser from 'phaser';
import { isLandscape } from '@core';
import { TUNING } from './defs';
import { Sim, idle, STEP } from './sim';
import { IsleView } from './view';

interface Shot { eye: number[]; at: number[]; fov: number; hero: [number, number]; t: number }
/** Where the camera stands and looks, per orientation. */
const SHOT: Record<'land' | 'port', Shot> = {
  land: { eye: [-5.4, 2.6, 5], at: [2.8, 3.6, -30], fov: 58, hero: [-2.4, -1.2], t: 156 },
  port: { eye: [4.2, 4, 11.4], at: [-9, 13, -40], fov: 58, hero: [2.6, 0.4], t: 156 },
};

export function backdrop(scene: Phaser.Scene): IsleView {
  const s = isLandscape() ? SHOT.land : SHOT.port;
  const v = new IsleView(scene, { radius: 64, quality: 0.85, fov: s.fov });
  const sim = new Sim(v.isle, TUNING.normal, false), st = v.isle.stones[0], w = v.isle.world;
  const set = (): void => { const hx = st.x + s.hero[0], hz = st.z + s.hero[1]; sim.place(hx, hz, Math.atan2(st.x - hx, st.z - hz)); v.snap(sim); v.w3.camera.fov = s.fov; v.w3.camera.updateProjectionMatrix(); };
  sim.stones.add(0); sim.said.add('keeper1');
  set(); v.hold(); v.pose = 'cheer';
  let t = 0;
  const step = (dt: number): void => {
    t += dt;
    const c = v.w3.camera, a = Math.sin(t * 0.16) * 0.05, [ex, ey, ez] = s.eye, x = st.x + ex * Math.cos(a) - ez * Math.sin(a), z = st.z + ez * Math.cos(a) + ex * Math.sin(a);
    c.position.set(x, Math.max(st.y + ey + Math.sin(t * 0.23) * 0.12, w.ground(x, z) + 1), z);
    c.lookAt(st.x + s.at[0], st.y + s.at[1], st.z + s.at[2]);
    // the animals and the fireflies live; the clock stands still
    sim.time = s.t; v.before(sim); sim.step(idle()); sim.events.length = 0; sim.time = s.t;
    v.update(dt, sim, 1);
  };
  for (let i = 0; i < 30; i++) step(STEP);
  v.w3.onFrame = (dt) => step(Math.min(dt, 0.05));
  return v;
}
