// Skate Street: the 3D view of a ride. One World3D; the street (street.ts); the skate pieces of the
// course built as the rider comes near and dropped behind it (shared kit geometry, so building one
// is cheap); stickers spinning over the street; the slow riders; the player's rider (rider.ts);
// sparks, dust and confetti (fx3d.ts); and the chase camera behind the rider (a little closer in
// landscape, where the wider view would make the rider small), with shake on bails.
import Phaser from 'phaser';
import { World3D, THREE } from '@core/three';
import { isLandscape } from '@core';
import { DISTRICTS, K, clamp, lerp } from './defs';
import { profile, type Feature, type Sticker } from './course';
import { Pieces } from './kit';
import { Rider, type RiderPose } from './rider';
import { Street } from './street';
import { Particles, glowTex, puffTex, paperTex } from './fx3d';
import type { Sim } from './sim';

const BUILD_AHEAD = 125;
const DROP_BEHIND = 16;

/** Sticker designs (die-cut vinyl): a star, a wheel, a lightning bolt. */
function stickerTexture(kind: number): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d')!;
  const c = 64;
  const col = ['#ff3e8a', '#ffd21f', '#26d0ff'][kind];
  const shape = (r: number) => {
    g.beginPath();
    if (kind === 0) for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.5 : r; g.lineTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr); }
    else if (kind === 1) g.arc(c, c, r * 0.86, 0, Math.PI * 2);
    else { const s = r / 50; g.moveTo(c + 10 * s, c - 52 * s); g.lineTo(c - 26 * s, c + 8 * s); g.lineTo(c - 2 * s, c + 8 * s); g.lineTo(c - 14 * s, c + 52 * s); g.lineTo(c + 28 * s, c - 10 * s); g.lineTo(c + 4 * s, c - 10 * s); }
    g.closePath();
  };
  g.save(); g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 6; g.shadowOffsetY = 3;
  g.fillStyle = '#ffffff'; shape(58); g.fill(); g.restore();
  g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = '#ffffff'; shape(52); g.stroke();
  g.fillStyle = col; shape(50); g.fill();
  g.lineWidth = 4; g.strokeStyle = '#1b1726'; shape(50); g.stroke();
  if (kind === 1) { g.fillStyle = '#1b1726'; g.beginPath(); g.arc(c, c, 16, 0, Math.PI * 2); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(c, c, 7, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(c - 14, c - 22, 14, 6, -0.5, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface ViewOpts { quality?: number; menu?: boolean; finishAt?: number; districtAt: (d: number) => import('./defs').DistrictId }

export class View {
  readonly world: World3D;
  readonly pieces: Pieces;
  readonly street: Street;
  rider: Rider | null = null;
  private feats = new Map<number, { obj: THREE.Object3D; f: Feature; npc: Rider | null; poof: number }>();
  private stickers = new Map<number, THREE.Sprite>();
  private stickerMats: THREE.SpriteMaterial[] = [];
  readonly sparks: Particles;
  readonly dust: Particles;
  readonly confetti: Particles;
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camY = 0;
  private shakeT = 0;
  private shakeA = 0;
  private t = 0;
  private land = isLandscape();
  /** Camera distance factor (menu, store art). */
  camDist = 1;
  /** Shifts the look point sideways (m; the menu's free side). */
  sideShift = 0;
  /** Extra camera height (m; the menu). */
  lift = 0;
  /** Moves the picture up by this part of the screen height (the menu and the map in portrait). */
  shiftY = 0;
  private shiftNow = 0;
  private alt = false;

  constructor(private scene: Phaser.Scene, o: ViewOpts) {
    const D = DISTRICTS[o.districtAt(0)];
    this.alt = D.alt;
    this.world = new World3D(scene, { fov: 58, background: D.sky, fog: { color: D.fog, near: D.fogNear, far: D.fogFar }, quality: o.quality ?? 1, far: 220 });
    this.world.addLights({ sky: D.hemiSky, ground: D.hemiGround, ambient: D.ambient, sun: D.sun, intensity: D.sunI, dir: [-0.45, 1, 0.55], extent: 22 });
    this.pieces = new Pieces(scene);
    this.street = new Street(scene, this.world, this.pieces, o.districtAt, o.finishAt ?? Infinity);
    for (let k = 0; k < 3; k++) this.stickerMats.push(new THREE.SpriteMaterial({ map: stickerTexture(k), transparent: true, fog: true }));
    this.sparks = new Particles(this.world.scene, glowTex(), 140, true);
    this.dust = new Particles(this.world.scene, puffTex(), 60, false);
    this.confetti = new Particles(this.world.scene, paperTex(), 90, false);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.pieces.dispose();
      this.street.dispose();
      for (const m of this.stickerMats) { m.map?.dispose(); m.dispose(); }
    });
  }

  /** The player's rider (its Mini Character). */
  addRider(key: string): Rider {
    const r = new Rider(this.pieces, key);
    this.world.scene.add(r.root, r.shadow);
    this.rider = r;
    return r;
  }

  // ---------------------------------------------------------------- the course's pieces

  private build(f: Feature): THREE.Object3D {
    const g = new THREE.Group();
    const alt = this.alt;
    const len = f.d1 - f.d0;
    const tile = (key: string, n: number, o: { rot?: number; y?: number } = {}) => {
      for (let k = 0; k < n; k++) {
        const end = key === 'rail-low' && n > 1 && (k === 0 || k === n - 1);
        const p = this.pieces.get(end ? 'rail-low-end' : key, { alt });
        const seg = len / n;
        p.scale.z *= seg / K;
        // the first end bends down towards the rider, the last away from it
        p.rotation.y = (o.rot ?? 0) + (end && k === n - 1 ? Math.PI : 0);
        p.position.set(0, o.y ?? 0, len / 2 - seg * (k + 0.5));
        g.add(p);
      }
    };
    switch (f.kind) {
      case 'rail': tile('rail-low', Math.max(1, Math.round(len / K))); break;
      case 'high': tile('rail-high', Math.max(1, Math.round(len / K))); break;
      case 'ledge': tile('obstacle-box-grind', Math.max(1, Math.round(len / K))); break;
      case 'deck': tile('structure-wood-platform', Math.max(1, Math.round(len / K))); break;
      case 'bench': {
        const n = Math.max(1, Math.floor(len / 1.72));
        for (let k = 0; k < n; k++) {
          const p = this.pieces.get('bench', { alt });
          p.rotation.y = Math.PI / 2 * (k % 2 ? 1 : -1);
          p.position.set(0, 0, len / 2 - (len / n) * (k + 0.5));
          g.add(p);
        }
        break;
      }
      case 'pallet': g.add(this.pieces.get('pallet', { alt })); break;
      case 'fence': g.add(this.pieces.get('fence', { alt })); break;
      case 'steps': g.add(this.pieces.get('steps', { alt })); break;
      case 'pad': { const p = this.pieces.get('obstacle-box', { alt }); p.scale.z *= len / K; g.add(p); break; }
      case 'kicker': g.add(this.pieces.get('ramp', { alt })); break;
      case 'quarter': g.add(this.pieces.get('half-pipe-low', { alt })); break;
      case 'car': {
        const p = this.pieces.get('vehicle', { alt: f.id % 3 === 0 });
        p.rotation.y = f.id % 2 ? Math.PI / 2 : -Math.PI / 2;
        g.add(p);
        break;
      }
      default: break;
    }
    g.position.set(f.x, 0, -(f.d0 + f.d1) / 2);
    return g;
  }

  /** Builds what comes into range, drops what fell behind, moves the slow riders. */
  private syncFeatures(sim: Sim, dt: number): void {
    const d = sim.d;
    for (const f of sim.nearby(DROP_BEHIND, BUILD_AHEAD)) {
      if (this.feats.has(f.id)) continue;
      if (f.npc) {
        const npc = new Rider(this.pieces, f.kind === 'scooter' ? 'ss:character-skate-girl' : NPC_KEYS[f.id % NPC_KEYS.length], { npc: true, scooter: f.kind === 'scooter' });
        this.world.scene.add(npc.root, npc.shadow);
        this.feats.set(f.id, { obj: npc.root, f, npc, poof: 0 });
      } else {
        const obj = this.build(f);
        this.world.scene.add(obj);
        this.feats.set(f.id, { obj, f, npc: null, poof: 0 });
      }
    }
    for (const [id, e] of this.feats) {
      const f = e.f;
      if (f.cleared && e.poof <= 0) {
        e.poof = 0.001;
        const c = new THREE.Vector3();
        e.obj.getWorldPosition(c);
        this.dust.emit(c.x, 0.6, c.z, 8, { colors: [0xffffff, 0xe8e0d0], speed: 2.5, up: 2, life: 0.6, size: 1.4, grow: 1.2 });
      }
      if (e.poof > 0) {
        e.poof += dt;
        const s = Math.max(0, 1 - e.poof / 0.3);
        e.obj.scale.setScalar(Math.max(0.001, s));
        if (s <= 0) { this.drop(id); continue; }
      }
      if (f.d1 < d - DROP_BEHIND || f.d0 > d + BUILD_AHEAD + 40) { this.drop(id); continue; }
      if (e.npc) {
        const z = -(f.d0 + f.d1) / 2;
        e.npc.updateNpc(dt, f.x, 0, z);
      }
    }
  }

  private drop(id: number): void {
    const e = this.feats.get(id);
    if (!e) return;
    this.world.scene.remove(e.obj);
    if (e.npc) { this.world.scene.remove(e.npc.shadow); e.npc.dispose(); }
    this.feats.delete(id);
  }

  private syncStickers(sim: Sim, dt: number): void {
    const d = sim.d;
    for (const s of sim.course.stickers) {
      if (s.d > d + BUILD_AHEAD) break;
      if (s.taken || s.d < d - 6) continue;
      if (!this.stickers.has(s.id)) {
        const sp = new THREE.Sprite(this.stickerMats[s.id % 3]);
        sp.scale.set(0.95, 0.95, 1);
        sp.position.set(s.x, s.y, -s.d);
        this.world.scene.add(sp);
        this.stickers.set(s.id, sp);
      }
    }
    for (const [id, sp] of this.stickers) {
      const z = -sp.position.z;
      if (z < d - 6) { this.world.scene.remove(sp); this.stickers.delete(id); continue; }
      sp.position.y += Math.sin(this.t * 3 + id) * 0.004;
    }
    for (const m of this.stickerMats) m.rotation = Math.sin(this.t * 2.2) * 0.25;
    void dt;
  }

  /** A sticker picked up: gone with a burst of its colour. */
  take(s: Sticker): void {
    const sp = this.stickers.get(s.id);
    if (sp) { this.world.scene.remove(sp); this.stickers.delete(s.id); }
    this.sparks.emit(s.x, s.y, -s.d, 14, { colors: [[0xff3e8a, 0xffd21f, 0x26d0ff][s.id % 3], 0xffffff], speed: 4, up: 2, life: 0.45, size: 0.35, vz: -6 });
  }

  /** Starts another course in the same world (the run goes on in one scene). */
  reset(o: { finishAt?: number; districtAt: (d: number) => import('./defs').DistrictId }): void {
    for (const id of [...this.feats.keys()]) this.drop(id);
    for (const sp of this.stickers.values()) this.world.scene.remove(sp);
    this.stickers.clear();
    this.alt = DISTRICTS[o.districtAt(0)].alt;
    this.street.reset(o.districtAt, o.finishAt ?? Infinity);
    this.sparks.clear();
    this.dust.clear();
    this.confetti.clear();
    this.camPos.set(0, 0, 0);
    this.camY = 0;
    this.shakeT = 0;
  }

  // ---------------------------------------------------------------- per frame

  sync(sim: Sim, pose: RiderPose, dt: number): void {
    this.t += dt;
    this.syncFeatures(sim, dt);
    this.syncStickers(sim, dt);
    this.street.update(dt, sim.d);
    const ground = sim.support(sim.y + 0.05).h;
    if (this.rider) {
      this.rider.update(dt, sim, pose, ground);
      this.rider.setBlink(sim.invuln <= 0 || Math.floor(this.t * 12) % 2 === 0);
    }
    // grinding: sparks off the trucks
    if (sim.state === 'grind' && this.rider) {
      const b = this.rider.boardWorld;
      const hot = sim.grind?.f.kind === 'rail' || sim.grind?.f.kind === 'high';
      this.sparks.emit(b.x, b.y - 0.1, b.z + 0.5, hot ? 3 : 1, { colors: hot ? [0xffe27a, 0xffb02e, 0xffffff] : [0xffffff, 0xd8d0c0], speed: 3.5, up: 3, life: 0.4, size: 0.22, gravity: 14, vz: 2 });
    }
    this.sparks.update(dt, this.world.camera);
    this.dust.update(dt, this.world.camera);
    this.confetti.update(dt, this.world.camera);
    this.camera(sim, dt);
    this.world.followSun(new THREE.Vector3(sim.x, 0, -sim.d - 8));
  }

  /** Dust where the board lands (or skids). */
  puff(sim: Sim, n = 8, colors = [0xe8e0d0, 0xffffff]): void {
    this.dust.emit(sim.x, sim.y + 0.1, -sim.d, n, { colors, speed: 2.6, up: 0.8, life: 0.55, size: 0.9, grow: 1.4, vz: -2, drag: 2 });
  }

  /** Confetti thrown up round the rider (the finish, a huge combo). */
  party(sim: Sim, n = 40): void {
    this.confetti.emit(sim.x, sim.y + 2.5, -sim.d - 4, n, { colors: [0xff3e8a, 0xffd21f, 0x26d0ff, 0x8ae234, 0xffffff], speed: 5, up: 5, life: 1.6, size: 0.3, gravity: 6, drag: 1.2 });
  }

  shake(a: number, t = 0.35): void { this.shakeA = Math.max(this.shakeA, a); this.shakeT = Math.max(this.shakeT, t); }

  private camera(sim: Sim, dt: number): void {
    const land = this.land;
    const back = (land ? 5.6 : 8.2) * this.camDist;
    const high = (land ? 2.7 : 3.9) * this.camDist + this.lift;
    // the camera follows the height slowly, so an ollie reads as a jump
    this.camY = lerp(this.camY, sim.y * 0.6, Math.min(1, dt * 3));
    const x = sim.x * 0.55 + this.sideShift;
    const tp = new THREE.Vector3(x, this.camY + high, -sim.d + back);
    const tl = new THREE.Vector3(sim.x * 0.7 + this.sideShift, this.camY + 1.1 + (land ? 0 : 0.5), -sim.d - (land ? 7 : 9));
    if (this.camPos.lengthSq() === 0) { this.camPos.copy(tp); this.camLook.copy(tl); }
    this.camPos.x = lerp(this.camPos.x, tp.x, Math.min(1, dt * 6));
    this.camPos.y = lerp(this.camPos.y, tp.y, Math.min(1, dt * 6));
    this.camPos.z = tp.z;
    this.camLook.x = lerp(this.camLook.x, tl.x, Math.min(1, dt * 7));
    this.camLook.y = lerp(this.camLook.y, tl.y, Math.min(1, dt * 6));
    this.camLook.z = tl.z;
    const cam = this.world.camera;
    cam.position.copy(this.camPos);
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const a = this.shakeA * clamp(this.shakeT / 0.35, 0, 1);
      cam.position.x += (Math.random() - 0.5) * a;
      cam.position.y += (Math.random() - 0.5) * a;
    }
    // a touch wider at speed
    const fov = 58 + clamp((sim.speed - 10) * 0.9, 0, 7);
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = lerp(cam.fov, fov, Math.min(1, dt * 2)); cam.updateProjectionMatrix(); }
    cam.lookAt(this.camLook);
    if (this.shiftY !== this.shiftNow) {
      this.shiftNow = this.shiftY;
      if (this.shiftY) cam.setViewOffset(1, 1, 0, this.shiftY, 1, 1); else cam.clearViewOffset();
    }
  }

  /** A point in the street on screen (game pixels). */
  screen(x: number, y: number, d: number): { x: number; y: number; visible: boolean } { return this.world.toScreen(new THREE.Vector3(x, y, -d)); }

  stats(): { calls: number; triangles: number; feats: number } {
    const i = this.world.renderer.info;
    return { calls: i.render.calls, triangles: i.render.triangles, feats: this.feats.size };
  }

  /** The profile height of a feature at d (tests). */
  static top(f: Feature, d: number): number { return profile(f, d); }
}

const NPC_KEYS = ['mini:character-male-a', 'mini:character-male-c', 'mini:character-female-c', 'ss:character-skate-boy', 'mini:character-female-a'];
