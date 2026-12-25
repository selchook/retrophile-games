// Purple Sector: behind the menu one car takes a slow lap of a circuit, another one on every visit
// (menuScene, src/core/menu-scene.ts), past the people in the stands and on the banks. The menu's
// panels fill the middle and the bottom, so the cameras hold the car in the upper corners, and the
// picture dips for a moment when they change.
import type Phaser from 'phaser';
import { menuScene } from '@core';
import { WORLD_DEPTH } from '@core/three';
import { circuit } from './circuits';
import { TUNING, clamp, damp, lerp, seeded, smooth, wrapPi } from './defs';
import { loadMeta } from './meta';
import { Session, type Car } from './race';
import { trackOf, type Track } from './track';
import { RaceView, newWorld } from './view';

/** Metres per second: never faster than this, and slower where it bends. */
const TOP = 25, SLOW = 11, EASE = 2.3;
/** Seconds of a camera and of the dip between two. */
const SHOT = 13, DIP = 0.32;

/** The car on its lap: along the driving line, the wheel turned by the bend. */
class Stroll {
  private v: number;
  constructor(private t: Track, private c: Car, s: number) { c.s = s; c.mode = 'hold'; this.v = this.want(s); this.place(0); }
  private want(s: number): number { let v = TOP; for (let q = -4; q <= 44; q += 6) v = Math.min(v, Math.sqrt(EASE / Math.max(1e-4, Math.abs(this.t.read(this.t.lk, s + q))))); return Math.max(SLOW, v); }
  private at(s: number): { x: number; y: number; z: number } { return this.t.point(s, this.t.read(this.t.line, s) * 0.8); }
  private place(dt: number): void {
    const { t, c } = this, a = this.at(c.s - 1.8), b = this.at(c.s + 1.8), p = this.at(c.s), h = Math.atan2(b.x - a.x, b.z - a.z), turn = dt ? wrapPi(h - c.h) / Math.max(0.5, this.v * dt) : 0;
    Object.assign(c, p); c.d = t.read(t.line, c.s) * 0.8; c.h = c.dir = h; c.steer = damp(c.steer, clamp(Math.atan(turn * 3.6) / 0.3, -1, 1), 7, dt);
  }
  update(dt: number): void {
    const { t, c } = this, want = this.want(c.s), a = clamp((want - this.v) * 0.9, -3.4, 2.2); this.v += a * dt; c.s = t.wrap(c.s + (this.v * dt) / Math.max(0.6, 1 - t.read(t.k, c.s) * c.d)); this.place(dt);
    c.v = this.v; c.ax = damp(c.ax, a, 6, dt); c.ay = damp(c.ay, this.v * this.v * t.read(t.lk, c.s), 6, dt); c.gas = a > 0.2 ? 0.35 : 0.12; c.brake = a < -1 ? 0.2 : 0; c.gear = this.v > 19 ? 2 : 1; c.rpm = damp(c.rpm, 0.4 + this.v / 70, 5, dt);
  }
}

interface Shot { /** Metres ahead of the car and to its left, height: from .. to. */ a: [number, number]; b: number; h: [number, number]; fov: number; /** Stays beside the road and turns after the car. */ post?: boolean }
const SHOTS: Shot[] = [
  { a: [-6.5, 5.5], b: 10, h: [1.3, 2.0], fov: 46 },
  { a: [12, 10], b: 3.6, h: [1.0, 1.7], fov: 45 },
  { a: [58, 58], b: 0, h: [3.4, 3.4], fov: 30, post: true },
  { a: [-12, -10], b: -4, h: [3.2, 5.2], fov: 44 },
  { a: [3, 9], b: 9, h: [0.75, 1.1], fov: 47 },
];

/** Builds the menu's backdrop in `scene`. */
export function menuLap(scene: Phaser.Scene): void {
  const id = menuScene() ?? 'saltwind', track = trackOf(circuit(id)), rnd = seeded(track.def.seed);
  const s = new Session({ track, kind: 'trial', laps: 99, team: loadMeta().team, tyre: 'medium', weather: 'dry', tune: TUNING.normal, seed: track.def.seed, brakeHelp: true, manual: false, playerName: '' });
  const world = newWorld(scene), view = new RaceView(world, scene, s, { low: true, quality: 0.8 }), people = view.scenery.stretches, W = scene.scale.width, H = scene.scale.height;
  // the lap begins short of a bank or a stand away from the pits, the same place on every visit, so that the still matches
  const first = people.filter((q) => !track.inPitZone((q.s0 + q.s1) / 2))[0] ?? people[0], c = s.me, car = new Stroll(track, c, track.wrap(first ? (first.s0 + first.s1) / 2 - 24 : 300));
  let k = 0, shot = SHOTS[0], t = 0, side = 1, corner = -1, post = 0;
  /** Which side of the car the camera takes: across from the people it passes next, else outside. */
  const across = (): number => { const at = c.s + 60, q = people.find((p) => Math.abs(track.diff((p.s0 + p.s1) / 2, at)) < (p.s1 - p.s0) / 2 + 40); return q ? -q.side : rnd() < 0.5 ? 1 : -1; };
  const cut = (n: number): void => { k = n; shot = SHOTS[k]; t = 0; side = across(); corner = -corner; post = track.wrap(c.s + shot.a[0]); };
  cut(0); view.aid = 0;
  view.director = (dt, cam) => {
    t += dt; const f = smooth(0, SHOT, t), wall = (at: number, e: number): number => track.read(e > 0 ? track.wallL : track.wallR, at) - 0.9; const h = lerp(shot.h[0], shot.h[1], f); let at: number, d: number, fov = shot.fov;
    if (shot.post) { at = post; d = side * (wall(at, side) - 0.3); } else { at = c.s + lerp(shot.a[0], shot.a[1], f); d = clamp(c.d + side * shot.b, -wall(at, -1), wall(at, 1)); }
    const p = track.point(track.wrap(at), d); cam.position.set(p.x, p.y + h, p.z); const far = Math.hypot(p.x - c.x, p.z - c.z); if (shot.post) fov = clamp(1300 / Math.max(16, far), 16, 46);
    cam.up.set(0, 1, 0); cam.lookAt(c.x, c.y + 0.55, c.z); cam.fov = fov;
    // the car off the middle, up in a corner: the frame is moved, not the camera
    cam.setViewOffset(W, H, -corner * W * 0.29, H * 0.19, W, H); cam.updateProjectionMatrix();
  };
  car.update(1 / 60); view.cut(); view.update(1 / 60);
  const dip = scene.add.rectangle(W / 2, H / 2, W, H, 0x0c0912, 1).setDepth(WORLD_DEPTH + 1).setAlpha(0);
  const step = (d: number): void => {
    car.update(d); s.time += d; view.update(d); view.keepPace();
    const gone = shot.post && t > 4 && track.diff(post, c.s) > 46, left = SHOT - t; dip.setAlpha(Math.max(k || t > 1 ? smooth(DIP, 0, t) : 0, gone ? 1 : smooth(DIP, 0, left)));
    if (left <= 0 || gone) cut((k + 1 + Math.floor(rnd() * (SHOTS.length - 1))) % SHOTS.length);
  };
  // the boot screen's still shows the first moment, so that the live scene goes on from it
  const still = new URLSearchParams(location.search).has('menubackdrop'); world.onFrame = (dt) => step(still ? 1e-4 : Math.min(dt, 0.05));
  // for tests: which circuit, and time that passes at once
  (window as unknown as { __psMenu?: unknown }).__psMenu = { id, skip: (sec: number): void => { for (let i = 0; i < sec * 20; i++) step(0.05); } };
  scene.events.once('shutdown', () => { world.onFrame = null; });
}
