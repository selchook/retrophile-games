// Firefly Isle: the island on screen: the land in chunks round the walker, the sky and the water, the
// walker, the camera, and everything that lives there (things.ts).
import Phaser from 'phaser';
import { THREE, World3D, playerCharacter3d } from '@core/three';
import { C, HALF, clamp, lerp, smooth, wrapPi } from './defs';
import { buildIsle, type Isle } from './places';
import { CHUNK, CN, Land, landMaterial } from './terrain';
import { decor } from './decor';
import { Sky } from './sky';
import { Things } from './things';
import { Bits } from './glow';
import { Rubble } from './rubble';
import { Person } from './figures';
import { piece } from './kit';
import type { Sim } from './sim';

const SIZE = CHUNK * C;
let theIsle: Isle | null = null;
let theLand: Land | null = null;
/** The island, made once and kept (under the intro). */
export const isleOf = (): Isle => (theIsle ??= buildIsle());
export const landOf = (): Land => (theLand ??= new Land(isleOf().world, decor(isleOf())));

interface Slot { near: THREE.Mesh | null; far: THREE.Mesh | null; x: number; z: number; empty: boolean }

export class IsleView {
  readonly w3: World3D;
  readonly sky: Sky;
  readonly isle = isleOf();
  readonly land = landOf();
  readonly lm = landMaterial();
  readonly things: Things;
  readonly bits: Bits;
  readonly rubble: Rubble;
  readonly me: Person;
  private leaf: THREE.Mesh; private leafK = 0;
  private lamp: THREE.PointLight;
  private slots: Slot[] = [];
  /** Chunks nearer than this are built in full. */
  radius: number;
  built = 0;

  // the camera: where it looks from round the walker
  yaw = Math.PI; pitch = 0.36; dist = 7.4; wantDist = 7.4;
  private touchT = 9; private camD = 7.4; private look = new THREE.Vector3(); private shakeT = 0; private shakeA = 0; private stepped = false;
  /** Set by a cutscene: the camera is somebody else's. */
  free = false;
  /** What the walker does instead of what the rules say (a rest after the last heart, a cheer). */
  pose: string | null = null;
  private lift = 0; private snapped = true; private easeT = 0; private easeP = new THREE.Vector3(); private easeQ = new THREE.Quaternion();
  readonly hero = new THREE.Vector3(); heroYaw = 0;
  /** Where the camera swings to when a high wall is right behind it. */
  private aim: number | null = null;
  private px = 0; private py = 0; private pz = 0; private pyaw = 0;

  constructor(host: Phaser.Scene, o: { radius?: number; quality?: number; fov?: number; dist?: number } = {}) {
    this.radius = o.radius ?? 76;
    this.w3 = new World3D(host, { fov: o.fov ?? 52, near: 0.25, far: 1400, background: 0xbfe6f7, quality: o.quality ?? 1 });
    this.wantDist = this.dist = this.camD = o.dist ?? 7.4;
    this.sky = new Sky(this.w3, this.isle.world);
    for (let c = 0; c < CN * CN; c++) {
      const empty = this.land.empty(c), g = empty ? null : this.land.far(c);
      const s: Slot = { near: null, far: g ? new THREE.Mesh(g, this.lm.mat) : null, x: ((c % CN) + 0.5) * SIZE - HALF, z: (Math.floor(c / CN) + 0.5) * SIZE - HALF, empty };
      if (s.far) { s.far.matrixAutoUpdate = false; this.w3.scene.add(s.far); }
      this.slots.push(s);
    }
    this.things = new Things(this.w3, this.isle);
    this.bits = new Bits(this.w3);
    this.rubble = new Rubble(this.w3, this.isle, this.bits);
    this.me = new Person(playerCharacter3d());
    this.w3.scene.add(this.me.root);
    this.leaf = new THREE.Mesh(piece('lily_large', 0, [8.4, 4, 8.4], { leafsGreen: 0x7ddc5a, leafsDark: 0x4fae48 }), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    this.leaf.castShadow = true; this.leaf.visible = false;
    this.w3.scene.add(this.leaf);
    this.lamp = new THREE.PointLight(0xffd488, 0, 16, 1.3);
    this.w3.scene.add(this.lamp);
  }

  private gap(s: Slot, x: number, z: number): number { return Math.hypot(Math.max(0, Math.abs(x - s.x) - SIZE / 2), Math.max(0, Math.abs(z - s.z) - SIZE / 2)); }

  /** Builds the nearest missing chunk (or all of them) and lets go of those left behind. */
  stream(x: number, z: number, all = false): void {
    for (;;) {
      let best = -1, bd = this.radius;
      this.slots.forEach((s, c) => { if (s.empty) return; const d = this.gap(s, x, z); if (!s.near && d < bd) { bd = d; best = c; } if (s.near && d > this.radius + 20) this.drop(s); });
      if (best < 0) return;
      const s = this.slots[best], m = new THREE.Mesh(this.land.near(best), this.lm.mat);
      m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false;
      s.near = m; this.w3.scene.add(m); if (s.far) s.far.visible = false;
      this.built++;
      if (!all) return;
    }
  }
  private drop(s: Slot): void { if (!s.near) return; this.w3.scene.remove(s.near); s.near.geometry.dispose(); s.near = null; if (s.far) s.far.visible = true; }

  // ---------------------------------------------------------------- the camera

  /** The walker is somewhere else at once: no gliding of the picture. */
  snap(sim: Sim): void { this.aim = null; this.px = sim.x; this.py = sim.y; this.pz = sim.z; this.pyaw = sim.yaw; this.hero.set(sim.x, sim.y, sim.z); this.heroYaw = sim.yaw; this.look.copy(this.hero).y += 1.5; this.yaw = sim.yaw; this.stream(sim.x, sim.z, true); this.camD = this.dist; this.snapped = true; }
  /** Remembers where the walker was before a step of the rules. */
  before(sim: Sim): void { this.px = sim.x; this.py = sim.y; this.pz = sim.z; this.pyaw = sim.yaw; this.stepped = true; }
  turn(dyaw: number, dpitch: number): void { this.yaw = wrapPi(this.yaw + dyaw); this.pitch = clamp(this.pitch + dpitch, -0.25, 1.15); this.touchT = 0; }
  /** Takes the camera away from the follower, and gives it back in a glide. */
  hold(): void { this.free = true; }
  release(): void { if (!this.free) return; this.free = false; this.easeT = 1; this.easeP.copy(this.w3.camera.position); this.easeQ.copy(this.w3.camera.quaternion); }
  shake(a: number): void { this.shakeA = Math.max(this.shakeA, a); this.shakeT = 0; }
  /** A way in the world for a way on the screen (x right, y up). */
  heading(x: number, y: number): { x: number; z: number } { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return { x: s * y - c * x, z: c * y + s * x }; }

  /** The camera behind the walker; once the walker moves it swings round by itself. */
  follow(dt: number, sim: Sim): void {
    const v = this.w3.camera, h = this.hero, w = this.isle.world, ride = sim.mode === 'ride' || sim.mode === 'canoe', sp = sim.speed;
    this.touchT += dt;
    if (this.touchT > (ride ? 0.7 : 1.5) && sp > 1.5) {
      const d = wrapPi(this.heroYaw - this.yaw), k = Math.abs(d) > 2.5 ? 0.15 : 1;
      this.yaw = wrapPi(this.yaw + d * Math.min(1, dt * (ride ? 1.7 : sim.mode === 'glide' ? 1.6 : 0.85) * k * Math.min(1, sp / 6)));
      this.pitch += ((sim.mode === 'glide' ? 0.5 : sim.vy < -9 ? 0.6 : 0.36) - this.pitch) * Math.min(1, dt * 0.7);
    }
    this.wantDist = this.dist * (sim.mode === 'canoe' ? 1.35 : sim.mode === 'ride' ? 1.18 : sim.mode === 'glide' ? 1.3 : 1);
    const ty = h.y + (sim.mode === 'ride' ? 2.1 : sim.mode === 'canoe' ? 1.2 : 1.45);
    this.look.x = lerp(this.look.x, h.x, Math.min(1, dt * 16)); this.look.z = lerp(this.look.z, h.z, Math.min(1, dt * 16)); this.look.y = lerp(this.look.y, ty, Math.min(1, dt * 9));
    // land that rises behind the walker lifts the camera over it; what still stands between thins out (terrain.ts)
    const sy = -Math.sin(this.yaw), cy = -Math.cos(this.yaw), knee = h.y + 0.35;
    // the land r metres behind the walker, a little to the sides as well: cliffs are not cut straight
    const top = (dx: number, dz: number, r: number, wide = 1): number => {
      const x = this.look.x + dx * r, z = this.look.z + dz * r, m = Math.min(0.38, r * 0.16) * wide;
      return Math.max(w.ground(x, z), w.ground(x + dz * m, z - dx * m), w.ground(x - dz * m, z + dx * m), w.waterAt(x, z)) + 0.1;
    };
    let need = this.pitch, high = -99;
    for (let q = 1; q <= 20; q++) {
      // an edge may be anywhere since the last sample, and its lip hangs over a little
      const r = (q / 20) * this.wantDist, g = top(sy, cy, r), a = Math.atan2(g - knee, Math.max(0.3, r - this.wantDist / 20 - 0.2));
      high = Math.max(high, g); need = Math.max(need, a - Math.asin(Math.min(1, (Math.cos(a) * (this.look.y - knee)) / this.wantDist)));
    }
    // a wall too high to look over: the camera comes in before it instead, and swings along it to where it has room
    let d = this.wantDist;
    if (high > h.y + 4.7 && need > Math.max(this.pitch, 1.05)) {
      const room = (yaw: number, p: number, wide = 1): number => {
        const c = Math.cos(p), up = Math.sin(p), ax = -Math.sin(yaw), az = -Math.cos(yaw); let r = 0.3;
        while (r < this.wantDist && top(ax, az, r * c + 0.5, wide) + 0.15 < this.look.y + up * r) r += 0.2;
        return Math.min(r, this.wantDist);
      };
      let best = -9;
      for (const p of [this.pitch, 0.6, 0.85, 1.1]) {
        if (p < this.pitch) continue;
        const q = room(this.yaw, p), k = q - (p - this.pitch) * 1.2;
        if (k > best) { best = k; need = p; d = Math.max(1.5, q); }
      }
      if (d < 4.6 && this.aim === null) {
        let turn = 0; best = -9;
        for (let q = 1; q <= 10; q++) for (const o of [q * 0.2, q * -0.2]) { const k = Math.min(5.4, room(this.yaw + o, Math.max(this.pitch, 0.36), 2.5)) - q * 0.12; if (k > best) { best = k; turn = o; } }
        this.aim = wrapPi(this.yaw + turn);
      }
    }
    if (this.aim !== null) {
      // (not while the player looks round, nor while walking off from the wall: that makes room by itself)
      const q = wrapPi(this.aim - this.yaw);
      if (this.touchT < 0.5 || Math.abs(q) < 0.03 || (sp > 1 && Math.abs(wrapPi(this.heroYaw - this.yaw)) < 0.9)) this.aim = null;
      else this.yaw = wrapPi(this.yaw + clamp(q * 2.6, -1.9, 1.9) * dt);
    }
    const lift = Math.min(need, Math.max(this.pitch, 1.12)) - this.pitch;
    this.lift = this.snapped ? lift : lerp(this.lift, lift, Math.min(1, dt * (lift > this.lift ? 9 : 2.4)));
    const pitch = this.pitch + this.lift, cp = Math.cos(pitch), dx = sy * cp, dy = Math.sin(pitch), dz = cy * cp;
    if (this.snapped) { this.camD = d; this.snapped = false; }
    this.camD = d < this.camD ? lerp(this.camD, d, Math.min(1, dt * 14)) : lerp(this.camD, d, Math.min(1, dt * 2.2));
    const x = this.look.x + dx * this.camD, z = this.look.z + dz * this.camD, y = Math.max(this.look.y + dy * this.camD, Math.max(w.ground(x, z), w.waterAt(x, z)) + 0.55);
    this.shakeT += dt;
    const sh = this.shakeA * Math.exp(-this.shakeT * 6);
    v.position.set(x + Math.sin(this.shakeT * 71) * sh, y + Math.sin(this.shakeT * 83) * sh, z);
    v.lookAt(this.look);
    if (this.easeT > 0) { this.easeT = Math.max(0, this.easeT - dt * 1.8); const q = smooth(0, 1, this.easeT); v.position.lerp(this.easeP, q); v.quaternion.slerp(this.easeQ, q); }
    if (sh < 0.002) this.shakeA = 0;
  }

  // ---------------------------------------------------------------- a frame

  /** Draws the state `alpha` of the way from the last step to this one. */
  update(dt: number, sim: Sim, alpha = 1): void {
    if (!this.stepped) this.before(sim);
    this.hero.set(lerp(this.px, sim.x, alpha), lerp(this.py, sim.y, alpha), lerp(this.pz, sim.z, alpha));
    this.heroYaw = wrapPi(this.pyaw + wrapPi(sim.yaw - this.pyaw) * alpha);
    this.sky.set(sim.hour);
    if (!this.free) this.follow(dt, sim);
    this.stream(this.hero.x, this.hero.z);
    this.things.heroYaw = this.heroYaw;
    this.drawMe(dt, sim);
    this.things.update(dt, sim, this.hero, this.sky.dark);
    this.rubble.update(dt, sim.rocks);
    this.bits.update(dt, this.sky.dark);
    const h = this.hero, e = this.w3.camera.position;
    this.lm.uni.uTime.value += dt; this.lm.uni.uEye.value.copy(e); this.lm.uni.uHero.value.set(h.x, h.y + 1, h.z);
    this.lamp.position.set(h.x, h.y + 2.3, h.z); this.lamp.intensity = this.sky.dark * 9;
    this.sky.update(dt, h);
  }

  private drawMe(dt: number, sim: Sim): void {
    const p = this.me, m = sim.mode === 'vault' && sim.onHorse >= 0 ? 'ride' : sim.mode, r = p.root, h = this.hero;
    let y = h.y, bank = 0;
    if (m === 'canoe') y = -0.02 + Math.sin(performance.now() / 600) * 0.03;
    if (m === 'ride') y = h.y + 1.12;
    if (m === 'swim') y = h.y - 0.05;
    const turn = wrapPi(sim.yaw - this.pyaw) * 60;
    if (m === 'glide') bank = clamp(-turn * 0.3, -0.45, 0.45); else if (m === 'ground' && sim.speed > 4) bank = clamp(-turn * 0.035, -0.18, 0.18);
    r.position.set(h.x, y, h.z);
    if (m === 'canoe' || m === 'ride') { const back = m === 'canoe' ? -0.25 : 0.05; r.position.x += Math.sin(this.heroYaw) * back; r.position.z += Math.cos(this.heroYaw) * back; }
    r.rotation.set(0, this.heroYaw, lerp(r.rotation.z, bank, Math.min(1, dt * 7)), 'YXZ');
    const k = m === 'swim' ? clamp(sim.speed / 2, 0, 1) : m === 'canoe' ? clamp(sim.speed / 3, 0, 1) : 1;
    p.act(this.pose ?? m, sim.speed, sim.vy, k);
    p.update(dt);
    // hurt a moment ago: it blinks
    r.visible = !(sim.safeT > 0 && sim.safeT < 1.8 && Math.floor(sim.safeT * 12) % 2 === 0);
    this.leafK = lerp(this.leafK, m === 'glide' ? 1 : 0, Math.min(1, dt * 12));
    this.leaf.visible = this.leafK > 0.05;
    if (this.leaf.visible) { this.leaf.position.set(h.x, y + 2.05 + 0.05 * Math.sin(performance.now() / 160), h.z); this.leaf.rotation.set(0.12, this.heroYaw, r.rotation.z * 1.1, 'YXZ'); this.leaf.scale.setScalar(this.leafK); }
  }
}
export { smooth };
