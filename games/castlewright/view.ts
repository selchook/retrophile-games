// Castlewright: the 3D view of an island. It reads the island (rules.ts) and draws:
//   - the island on its 1 m grid: grass in a soft checker, hills, tall and small trees, rocky cliffs,
//     water channels with a sandy bed, turf-lipped earth sides and a sandy shelf under the sea round
//     it, all merged into one mesh on the Castle Kit's colour map; a foam line where land meets water;
//   - the castle, built from the kit: walls that tile themselves (straight, corner, junction), round
//     towers that grow up to three drums (the third with a roof), gatehouses with a portcullis, the
//     keep, wooden cottages with red roofs (Fantasy Town Kit), walled bridges over the water, and
//     banners that flutter on the towers; every piece drops in with a squash and a puff of dust;
//   - the courtyards: golden flagstones under every enclosed cell, lit by a sweep when a ring closes;
//   - the people: the mason (the player's own Mini Character) walks to each placement and works
//     with their own clips, cheers when a courtyard closes; villagers stroll inside the courtyards;
//   - the preview: the tray piece's see-through ghost on the cursor, a ring (green: fits, red: not),
//     the cells it fits on glowing;
//   - the sky of the island's hour (dawn to dusk), drifting clouds, a few birds, the sea to the fog;
//   - the camera: tilted over the island, turned in quarter steps (Q / E) and eased; the board is
//     fitted into a rectangle of the screen (landscape: left of the tray; portrait: above it).
import Phaser from 'phaser';
import { THREE, World3D, model, modelClips, playerCharacter3d, miniKey } from '@core/three';
import { kitMats, castleMap, pieceModel, Merger, place, type KitMats, type PieceModel, type Sides, VILLAGERS } from './kit';
import { Island, N4, type IslandEvent } from './rules';
import { ISLANDS, LINK, type PieceId, type Sky } from './defs';

const tm = new THREE.Matrix4(), tq = new THREE.Quaternion(), tv = new THREE.Vector3(), ts = new THREE.Vector3(), te = new THREE.Euler(), tc = new THREE.Color();

export interface Look { bg: number; fog: number; sun: number; sunI: number; dir: [number, number, number]; sky: number; ground: number; amb: number; sea: number; deep: number }
export const LOOKS: Record<Sky, Look> = {
  dawn: { bg: 0xf6c6b4, fog: 0xf3cbb8, sun: 0xffd0a0, sunI: 2.1, dir: [-0.8, 0.62, 0.35], sky: 0xffe6d8, ground: 0x6a5a6a, amb: 1.5, sea: 0x58a0cc, deep: 0x3a6a9a },
  morning: { bg: 0xa9dcff, fog: 0xbfe4ff, sun: 0xfff2dc, sunI: 2.4, dir: [-0.6, 1, 0.42], sky: 0xe2f4ff, ground: 0x6a6a5a, amb: 1.55, sea: 0x3aa2da, deep: 0x1f6aa8 },
  noon: { bg: 0x8ecfff, fog: 0xa8dcff, sun: 0xffffff, sunI: 2.5, dir: [-0.35, 1, 0.3], sky: 0xeaf6ff, ground: 0x6a6a5a, amb: 1.6, sea: 0x2f9cda, deep: 0x1a64a4 },
  afternoon: { bg: 0x9ccbf2, fog: 0xb4d8f4, sun: 0xfff0d0, sunI: 2.35, dir: [0.5, 0.95, 0.35], sky: 0xe4f0ff, ground: 0x6a6458, amb: 1.5, sea: 0x3a94cc, deep: 0x1e5e9a },
  golden: { bg: 0xffd6a0, fog: 0xffdcae, sun: 0xffc880, sunI: 2.3, dir: [0.72, 0.68, 0.25], sky: 0xffeacc, ground: 0x6a5a4a, amb: 1.45, sea: 0x4a90bc, deep: 0x2a5e8a },
  sunset: { bg: 0xffa486, fog: 0xffae90, sun: 0xff9a66, sunI: 2.15, dir: [0.82, 0.46, 0.12], sky: 0xffc0a0, ground: 0x5a4a5a, amb: 1.4, sea: 0x5a7eac, deep: 0x34507e },
  dusk: { bg: 0x6a64a8, fog: 0x7a70b0, sun: 0xd0b0ff, sunI: 1.75, dir: [0.6, 0.6, -0.3], sky: 0xb8b0ff, ground: 0x3a3450, amb: 1.4, sea: 0x3a5288, deep: 0x223460 },
};

/** The camera: tilt, field of view and the quarter turns. */
const CAM = { pitch: 0.86, fov: 34, yaw0: 0.62 };
const WATER_Y = -0.15;

class Inst {
  readonly mesh: THREE.InstancedMesh;
  n = 0;
  constructor(parent: THREE.Object3D, g: THREE.BufferGeometry, mat: THREE.Material, cap: number, colors = false) {
    this.mesh = new THREE.InstancedMesh(g, mat, Math.max(1, cap));
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    if (colors) for (let i = 0; i < Math.max(1, cap); i++) this.mesh.setColorAt(i, tc.set(0xffffff));
    this.mesh.count = 0;
    parent.add(this.mesh);
  }
  begin(): void { this.n = 0; }
  put(x: number, y: number, z: number, ry: number, s: number | THREE.Vector3, rx = 0): number {
    if (this.n >= this.mesh.instanceMatrix.count) return -1;
    tq.setFromEuler(te.set(rx, ry, 0, 'YXZ'));
    if (typeof s === 'number') ts.set(s, s, s); else ts.copy(s);
    tm.compose(tv.set(x, y, z), tq, ts);
    this.mesh.setMatrixAt(this.n, tm);
    return this.n++;
  }
  color(i: number, c: number): void { if (i >= 0) this.mesh.setColorAt(i, tc.setHex(c)); }
  end(): void {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

/** Dust, confetti and sparkles: one instanced mesh of small bits, moved on the CPU. */
class Fx {
  private inst: Inst;
  private ps: { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; s: number; c: number; g: number; spin: number }[] = [];
  constructor(parent: THREE.Object3D) {
    const g = new THREE.IcosahedronGeometry(1, 0);
    const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, depthWrite: false });
    this.inst = new Inst(parent, g, m, 320, true);
  }
  burst(x: number, y: number, z: number, n: number, colors: number[], speed = 2, size = 0.08, up = 1.5, gravity = 4): void {
    for (let i = 0; i < n && this.ps.length < 320; i++) {
      const a = Math.random() * Math.PI * 2, sp = speed * (0.3 + Math.random() * 0.7);
      this.ps.push({ x, y, z, vx: Math.cos(a) * sp, vy: up * (0.4 + Math.random()), vz: Math.sin(a) * sp, life: 0, max: 0.5 + Math.random() * 0.7, s: size * (0.6 + Math.random() * 0.8), c: colors[i % colors.length], g: gravity, spin: Math.random() * 8 });
    }
  }
  update(dt: number): void {
    const I = this.inst;
    I.begin();
    this.ps = this.ps.filter((p) => (p.life += dt) < p.max);
    for (const p of this.ps) {
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y = Math.max(0.02, p.y + p.vy * dt); p.z += p.vz * dt;
      p.vx *= 1 - dt * 1.8; p.vz *= 1 - dt * 1.8;
      const k = 1 - p.life / p.max;
      const i = I.put(p.x, p.y, p.z, p.life * p.spin, p.s * (0.4 + 0.6 * k));
      I.color(i, p.c);
    }
    I.end();
  }
  get count(): number { return this.ps.length; }
}

type FigClip = 'idle' | 'walk' | 'interact-right' | 'emote-yes' | 'jump' | 'pick-up';
const ONCE = new Set<FigClip>(['interact-right', 'emote-yes', 'jump', 'pick-up']);

/** A Mini Character with its own clips (one mixer), walking a path of points on the island. */
class Figure {
  readonly root = new THREE.Group();
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private current: THREE.AnimationAction | null = null;
  clip: FigClip | '' = '';
  private onceT = 0;
  path: THREE.Vector3[] = [];
  /** Where to face when standing (a placement), or null. */
  face: THREE.Vector3 | null = null;
  private queue: FigClip[] = [];
  speed = 1.25;
  /** Seconds to stand about before the next stroll. */
  wait = 0;

  constructor(parent: THREE.Object3D, key: string, scale: number) {
    const obj = model(key, { shadows: true });
    obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.frustumCulled = false;
      const src = m.material as THREE.MeshStandardMaterial;
      if (src.map) src.map.colorSpace = THREE.SRGBColorSpace;
      m.material = new THREE.MeshLambertMaterial({ map: src.map ?? null });
    });
    obj.scale.setScalar(scale);
    this.root.add(obj);
    parent.add(this.root);
    this.mixer = new THREE.AnimationMixer(obj);
    for (const c of modelClips(key)) {
      const a = this.mixer.clipAction(c);
      if (ONCE.has(c.name as FigClip)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions.set(c.name, a);
    }
    this.play('idle', 0);
  }

  play(clip: FigClip, fade = 0.15, speed = 1): void {
    const next = this.actions.get(clip);
    if (!next) return;
    next.timeScale = speed;
    if (this.current === next && !ONCE.has(clip)) return;
    next.reset().play();
    if (this.current && this.current !== next) this.current.crossFadeTo(next, fade, false);
    this.current = next;
    this.clip = clip;
    if (ONCE.has(clip)) this.onceT = (next.getClip().duration / speed) * 0.9;
  }

  /** One-off moves played in turn once the figure stands still. */
  act(...clips: FigClip[]): void { this.queue.push(...clips); }

  get busy(): boolean { return this.path.length > 0 || this.onceT > 0 || this.queue.length > 0; }

  update(dt: number): void {
    this.wait -= dt;
    const p = this.root.position;
    let yaw = this.root.rotation.y;
    if (this.path.length) {
      const goal = this.path[0];
      const dx = goal.x - p.x, dz = goal.z - p.z, d = Math.hypot(dx, dz);
      const step = this.speed * dt;
      if (d <= step) { p.x = goal.x; p.z = goal.z; this.path.shift(); }
      else { p.x += (dx / d) * step; p.z += (dz / d) * step; }
      if (d > 0.01) yaw = Math.atan2(dx, dz);
      this.play('walk', 0.15, this.speed / 1.25);
    } else {
      if (this.face) yaw = Math.atan2(this.face.x - p.x, this.face.z - p.z);
      this.onceT -= dt;
      if (this.onceT <= 0) {
        const next = this.queue.shift();
        if (next) this.play(next, 0.12, next === 'interact-right' ? 1.4 : 1);
        else this.play('idle', 0.2);
      }
    }
    let d = yaw - this.root.rotation.y;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.root.rotation.y += d * Math.min(1, dt * 12);
    this.mixer.update(dt);
  }

  drop(): void { this.mixer.stopAllAction(); this.root.removeFromParent(); }
}

interface PieceView { i: number; sig: string; m: PieceModel; t: number; kind: 'drop' | 'pop' | 'none'; baseY: number; flagM?: THREE.Matrix4 }
interface Bird { obj: THREE.Group; wl: THREE.Object3D; wr: THREE.Object3D; a: number; r: number; h: number; sp: number; ph: number }
interface Cloud { obj: THREE.Mesh; x: number; z: number; sp: number }

export class View {
  readonly world: World3D;
  readonly fx: Fx;
  island: Island | null = null;
  look: Look = LOOKS.morning;
  /** Quarter turns of the camera (any integer); `yaw` eases to it. */
  turn = 0;
  private yaw = CAM.yaw0;
  private mats: KitMats;
  private islandMat: THREE.MeshLambertMaterial;
  private seaMat: THREE.MeshLambertMaterial;
  private foamMat: THREE.MeshBasicMaterial;
  private glowMat: THREE.MeshBasicMaterial;
  private courtMat: THREE.MeshLambertMaterial;
  private sweepMat: THREE.MeshBasicMaterial;
  private cursorMat: THREE.MeshBasicMaterial;
  private cloudMat: THREE.MeshLambertMaterial;
  private birdMat: THREE.MeshLambertMaterial;
  private hemi: THREE.HemisphereLight | null = null;
  private board: THREE.Group | null = null;
  private legal: Inst | null = null;
  private courtInst: Inst | null = null;
  private sweep: Inst | null = null;
  private sweepT = 0;
  private sweepCells: number[] = [];
  private cursor: THREE.Mesh;
  private ghost: PieceModel | null = null;
  private ghostSig = '';
  private pieces = new Map<number, PieceView>();
  private mason: Figure | null = null;
  private villagers: Figure[] = [];
  private birds: Bird[] = [];
  private clouds: Cloud[] = [];
  private cloudSnap = true;
  private shakeT = 0;
  private shakeK = 0;
  private nudge = 0;
  private time = 0;
  private raycaster = new THREE.Raycaster();
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  /** Menu decor: the camera turns slowly round the island. */
  orbit = 0;
  /** The camera's tilt (radians down from the horizon). */
  pitch = CAM.pitch;
  /** Extra zoom (store art, the chart's preview). */
  zoom = 1;
  /** The screen area the board fills (game pixels): left of the tray, above it, beside a panel. */
  rect: [number, number, number, number] | null = null;
  private fitKey = '';
  private fitDist = 20;
  /** Called when a dropped piece lands (the scene plays the thunk). */
  onLand: ((i: number, piece: PieceId) => void) | null = null;

  constructor(private scene: Phaser.Scene, o: { quality?: number; decor?: boolean } = {}) {
    this.world = new World3D(scene, { fov: CAM.fov, background: 0xa9dcff, quality: o.quality ?? 1, far: 320, fog: { color: 0xbfe4ff, near: 40, far: 120 } });
    this.world.addLights({ sky: 0xe2f4ff, ground: 0x6a6a5a, ambient: 1.55, sun: 0xfff2dc, intensity: 2.4, dir: [-0.6, 1, 0.42], extent: 9 });
    this.hemi = this.world.scene.children.find((c) => (c as THREE.HemisphereLight).isHemisphereLight) as THREE.HemisphereLight ?? null;
    if (this.world.sun) this.world.sun.shadow.mapSize.set(o.decor ? 1024 : 2048, o.decor ? 1024 : 2048);
    this.mats = kitMats();
    this.islandMat = new THREE.MeshLambertMaterial({ map: castleMap() });
    this.seaMat = new THREE.MeshLambertMaterial({ color: 0x3aa2da, transparent: true, opacity: 0.84, depthWrite: false });
    this.foamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
    this.glowMat = new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending });
    this.courtMat = new THREE.MeshLambertMaterial({ color: 0xf6d89a });
    this.sweepMat = new THREE.MeshBasicMaterial({ color: 0xffe070, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.cursorMat = new THREE.MeshBasicMaterial({ color: 0x5aff8a, transparent: true, opacity: 0.95, depthWrite: false });
    this.cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, transparent: true, opacity: 0.92 });
    this.birdMat = new THREE.MeshLambertMaterial({ color: 0xf4f6fa, emissive: 0x30343c, side: THREE.DoubleSide });
    this.cursor = new THREE.Mesh(squareRing(0.98, 0.07), this.cursorMat);
    this.cursor.rotation.x = -Math.PI / 2;
    this.cursor.visible = false;
    this.cursor.renderOrder = 5;
    this.world.scene.add(this.cursor);
    this.fx = new Fx(this.world.scene);
    // the sea, out to the fog
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), this.seaMat);
    sea.position.y = WATER_Y;
    sea.renderOrder = 2;
    this.world.scene.add(sea);
    const deep = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x1f6aa8 }));
    deep.position.y = -0.9;
    deep.name = 'deep';
    this.world.scene.add(deep);
    this.skyThings(o.decor ?? false);
  }

  // ---------------------------------------------------------------- the sky

  private skyThings(decor: boolean): void {
    // clouds: a few soft lumps of low-poly puffs
    for (let k = 0; k < 7; k++) {
      const parts: THREE.BufferGeometry[] = [];
      const n = 3 + (k % 3);
      for (let j = 0; j < n; j++) {
        const s = 0.8 + Math.random() * 0.9;
        const g = new THREE.IcosahedronGeometry(s, 0);
        g.scale(1, 0.62, 1);
        g.translate((j - n / 2) * 1.1 + Math.random() * 0.4, Math.random() * 0.3, Math.random() * 0.8 - 0.4);
        parts.push(g);
      }
      const geo = mergeGeoms(parts);
      const m = new THREE.Mesh(geo, this.cloudMat);
      const a = (k / 7) * Math.PI * 2;
      const c: Cloud = { obj: m, x: Math.cos(a) * (14 + k * 2), z: Math.sin(a) * (14 + k * 2), sp: 0.25 + (k % 3) * 0.12 };
      m.position.set(c.x, 7 + (k % 3) * 1.6, c.z);
      this.world.scene.add(m);
      this.clouds.push(c);
    }
    // birds: two wings each, flapping round the island
    const wing = new THREE.BufferGeometry();
    wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.08, 0.34, 0.02, 0.02, 0, 0, 0.1], 3));
    wing.computeVertexNormals();
    for (let k = 0; k < (decor ? 5 : 4); k++) {
      const obj = new THREE.Group();
      obj.scale.setScalar(0.7);
      const wl = new THREE.Mesh(wing, this.birdMat), wr = new THREE.Mesh(wing, this.birdMat);
      wr.scale.x = -1;
      const hl = new THREE.Group(), hr = new THREE.Group();
      hl.add(wl); hr.add(wr);
      obj.add(hl, hr);
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.26, 5).rotateX(Math.PI / 2), this.birdMat);
      obj.add(body);
      this.world.scene.add(obj);
      this.birds.push({ obj, wl: hl, wr: hr, a: Math.random() * Math.PI * 2, r: 6 + k * 1.4, h: 4 + k * 0.6, sp: 0.18 + k * 0.03, ph: Math.random() * 6 });
    }
  }

  private applyLook(sky: Sky): void {
    const L = LOOKS[sky];
    this.look = L;
    (this.world.scene.background as THREE.Color).setHex(L.bg);
    const fog = this.world.scene.fog as THREE.Fog | null;
    if (fog) fog.color.setHex(L.fog);
    if (this.hemi) { this.hemi.color.setHex(L.sky); this.hemi.groundColor.setHex(L.ground); this.hemi.intensity = L.amb; }
    const sun = this.world.sun;
    if (sun) {
      sun.color.setHex(L.sun);
      sun.intensity = L.sunI;
      sun.position.set(L.dir[0], L.dir[1], L.dir[2]).normalize().multiplyScalar(40);
      sun.target.position.set(0, 0, 0);
    }
    this.seaMat.color.setHex(L.sea);
    const deep = this.world.scene.getObjectByName('deep') as THREE.Mesh | undefined;
    (deep?.material as THREE.MeshLambertMaterial | undefined)?.color.setHex(L.deep);
    this.cloudMat.color.setHex(sky === 'sunset' ? 0xffd8c8 : sky === 'dusk' ? 0xc8c0f0 : sky === 'dawn' ? 0xfff0ea : 0xffffff);
  }

  // ---------------------------------------------------------------- the board

  cx(c: number): number { return c - ((this.island?.size ?? 7) - 1) / 2; }
  cz(r: number): number { return r - ((this.island?.size ?? 7) - 1) / 2; }
  posOf(i: number): THREE.Vector3 { const s = this.island!; return new THREE.Vector3(this.cx(s.col(i)), 0, this.cz(s.row(i))); }

  /** Builds the whole island (a new one, a fresh start, or one rebuilt mid-island). */
  build(island: Island): void {
    this.clearBoard();
    this.island = island;
    this.applyLook(ISLANDS[island.n - 1].sky);
    const b = new THREE.Group();
    this.board = b;
    this.world.scene.add(b);
    const size = island.size;
    if (this.world.sun) {
      const e = size * 0.78;
      Object.assign(this.world.sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e });
      this.world.sun.shadow.camera.updateProjectionMatrix();
    }
    this.terrain();
    const quad = new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2);
    this.legal = new Inst(b, quad, this.glowMat, size * size);
    this.courtInst = new Inst(b, new THREE.PlaneGeometry(0.98, 0.98).rotateX(-Math.PI / 2), this.courtMat, size * size, true);
    this.courtInst.mesh.receiveShadow = true;
    this.sweep = new Inst(b, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.sweepMat, size * size);
    this.refreshPieces(-1);
    this.refreshCourts();
    // the mason, on a free cell near the middle; villagers wait for a courtyard
    this.mason = new Figure(b, playerCharacter3d(), 1);
    this.mason.root.position.copy(this.spotNear(this.centreCell()));
    this.mason.root.rotation.y = 0.6;
    this.villagers = [];
    this.setPreview(null, -1, []);
  }

  /** Frees what the last island put on the GPU (the kit's shared geometries stay). */
  private clearBoard(): void {
    if (!this.board) return;
    this.mason?.drop();
    for (const v of this.villagers) v.drop();
    this.mason = null;
    this.villagers = [];
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    this.board.traverse((o) => {
      if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
      const m = o as THREE.Mesh;
      if (m.userData.own && m.geometry) geos.add(m.geometry);
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) { (o as THREE.SkinnedMesh).skeleton.dispose(); mats.add(m.material as THREE.Material); }
    });
    for (const k of [this.legal, this.courtInst, this.sweep]) if (k) geos.add(k.mesh.geometry);
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    this.world.scene.remove(this.board);
    this.board = null;
    this.pieces.clear();
    if (this.ghost) { this.ghost.g.removeFromParent(); this.ghost = null; this.ghostSig = ''; }
  }

  private own(m: THREE.Mesh): THREE.Mesh { m.userData.own = true; return m; }

  /** The island's ground, sides, water beds, trees, rocks and hills: one merged mesh; and the foam. */
  private terrain(): void {
    const s = this.island!, b = this.board!, n = s.size, h = n / 2;
    const M = new Merger();
    const foam: number[] = [];
    const land = (c: number, r: number) => { const k = s.cell(c, r); return !!k && k.g !== 'water'; };
    const D = -0.62, LIP = -0.1;
    s.cells.forEach((k, i) => {
      const c = s.col(i), r = s.row(i), x = this.cx(c), z = this.cz(r);
      const rr = hash(i * 7 + s.n * 31);
      const x0 = x - 0.5, x1 = x + 0.5, z0 = z - 0.5, z1 = z + 0.5;
      if (k.g === 'water') {
        M.quad([x0, -0.34, z1], [x1, -0.34, z1], [x1, -0.34, z0], [x0, -0.34, z0], rr < 0.5 ? 'sand' : 'sandDark');
        return;
      }
      M.quad([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], (c + r) % 2 ? 'grass' : 'grass2');
      // earth sides where the land meets water or the island's edge (turf lip, then earth)
      const side = (dc: number, dr: number, a: number[], bb: number[]) => {
        if (land(c + dc, r + dr)) return;
        M.quad([a[0], 0, a[1]], [a[0], LIP, a[1]], [bb[0], LIP, bb[1]], [bb[0], 0, bb[1]], 'grassDark');
        M.quad([a[0], LIP, a[1]], [a[0], D, a[1]], [bb[0], D, bb[1]], [bb[0], LIP, bb[1]], rr < 0.5 ? 'dirt' : 'dirtDark');
        const fx = dc * 0.06, fz = dr * 0.06;
        foam.push(a[0], a[1], bb[0], bb[1], fx, fz);
      };
      side(1, 0, [x1, z1], [x1, z0]);
      side(-1, 0, [x0, z0], [x0, z1]);
      side(0, 1, [x0, z1], [x1, z1]);
      side(0, -1, [x1, z0], [x0, z0]);
      const rot = Math.floor(rr * 4) * (Math.PI / 2) + rr * 0.6;
      if (k.g === 'hill') M.model('ground-hills', place(x, 0.001, z, Math.floor(rr * 4) * (Math.PI / 2), [1, 1.1, 1]));
      else if (k.g === 'tree') {
        M.model(k.ch === 'T' ? 'tree-large' : 'tree-small', place(x + (rr - 0.5) * 0.12, 0, z + (hash(i) - 0.5) * 0.12, rot, k.ch === 'T' ? 1.05 : 1));
        if (rr > 0.6) M.model('tree-trunk', place(x + 0.3, 0, z - 0.3, rot, 0.6));
      } else if (k.g === 'rock') {
        M.model(rr < 0.5 ? 'rocks-large' : 'rocks-small', place(x, 0, z, rot, [0.82, 1.5, 0.82]));
      }
    });
    // the sandy shelf under the sea round the island, and a few rocks and logs on it
    const H = h + 1.1;
    M.quad([-H, -0.36, H], [H, -0.36, H], [H, -0.36, -H], [-H, -0.36, -H], 'sand');
    for (let k = 0; k < 9; k++) {
      const a = hash(k * 13 + s.n) * Math.PI * 2, d = h + 0.5 + hash(k * 7 + s.n * 3) * 0.6;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.abs(x) < h + 0.2 && Math.abs(z) < h + 0.2) continue;
      M.model(k % 3 ? 'rocks-small' : 'rocks-large', place(x, -0.36, z, a, 0.5 + hash(k) * 0.3));
    }
    const ground = this.own(new THREE.Mesh(M.build(), this.islandMat));
    ground.receiveShadow = true;
    ground.castShadow = true;
    b.add(ground);
    // the foam line along every edge of land that meets water
    const P: number[] = [];
    for (let k = 0; k < foam.length; k += 6) {
      const [ax, az, bx, bz, fx, fz] = foam.slice(k, k + 6);
      const y = WATER_Y + 0.006;
      P.push(ax, y, az, ax + fx * 2.2, y, az + fz * 2.2, bx + fx * 2.2, y, bz + fz * 2.2, ax, y, az, bx + fx * 2.2, y, bz + fz * 2.2, bx, y, bz);
    }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    const fm = this.own(new THREE.Mesh(fg, this.foamMat));
    fm.renderOrder = 3;
    b.add(fm);
  }

  // ---------------------------------------------------------------- the pieces

  /** Which sides of cell `i` link on (ring pieces next to it; a bridge falls back to its banks). */
  sides(i: number, cells = this.island!.cells): Sides {
    const s = this.island!, c = s.col(i), r = s.row(i);
    const at = (dc: number, dr: number) => { if (!s.inside(c + dc, r + dr)) return false; const k = cells[s.idx(c + dc, r + dr)]; return !!k.piece && LINK.has(k.piece); };
    const out = { e: at(1, 0), s: at(0, 1), w: at(-1, 0), n: at(0, -1) };
    if (cells[i].piece === 'bridge' && !out.e && !out.s && !out.w && !out.n) {
      const bank = (dc: number, dr: number) => { const k = s.cell(c + dc, r + dr); return !!k && k.g !== 'water'; };
      return { e: bank(1, 0), s: bank(0, 1), w: bank(-1, 0), n: bank(0, -1) };
    }
    return out;
  }

  private sigOf(i: number): string {
    const s = this.island!, k = s.cells[i];
    if (!k.piece) return '';
    const sd = this.sides(i);
    return [k.piece, k.level, k.banner ? 1 : 0, sd.e ? 1 : 0, sd.s ? 1 : 0, sd.w ? 1 : 0, sd.n ? 1 : 0, k.piece === 'gate' ? s.gateAxis(i) : ''].join('|');
  }

  private makePiece(i: number, mats: { castle: THREE.Material; town: THREE.Material }, cells = this.island!.cells): PieceModel {
    const s = this.island!, k = cells[i];
    return pieceModel({ piece: k.piece!, sides: this.sides(i, cells), level: k.level, banner: k.banner, axis: k.piece === 'gate' ? s.gateAxis(i, cells) : null, hill: k.g === 'hill' }, mats.castle, mats.town);
  }

  /** Brings every piece's model in line with the island; `dropAt`: the cell just placed (it drops in). */
  refreshPieces(dropAt: number, raise = false): void {
    const s = this.island!;
    for (let i = 0; i < s.cells.length; i++) {
      const sig = this.sigOf(i);
      const old = this.pieces.get(i);
      if ((old?.sig ?? '') === sig) continue;
      if (old) { old.m.g.removeFromParent(); this.pieces.delete(i); }
      if (!sig) continue;
      const m = this.makePiece(i, this.mats);
      const p = this.posOf(i);
      m.g.position.copy(p);
      this.board!.add(m.g);
      const kind: PieceView['kind'] = i === dropAt ? (raise ? 'pop' : 'drop') : 'none';
      const v: PieceView = { i, sig, m, t: kind === 'none' ? 1 : 0, kind, baseY: 0 };
      if (m.flag) v.flagM = m.flag.matrix.clone();
      this.pieces.set(i, v);
      if (kind === 'drop') { m.g.position.y = 3.2; m.g.scale.setScalar(1); }
      if (kind === 'pop') m.g.scale.set(1, 0.6, 1);
    }
  }

  /** Golden flagstones under every enclosed cell. */
  refreshCourts(): void {
    const s = this.island!, I = this.courtInst!;
    I.begin();
    s.enc.forEach((on, i) => {
      if (!on) return;
      const k = s.cells[i];
      const y = k.g === 'water' ? WATER_Y + 0.01 : k.g === 'hill' ? 0.012 : 0.012;
      const j = I.put(this.cx(s.col(i)), y, this.cz(s.row(i)), 0, 1);
      I.color(j, k.g === 'water' ? 0x9ad8ff : ((s.col(i) + s.row(i)) % 2 ? 0xf6d89a : 0xecc884));
    });
    I.end();
  }

  // ---------------------------------------------------------------- events from the rules

  /** Reacts to what a placement did (the scene plays the sounds). */
  apply(evs: IslandEvent[]): void {
    const s = this.island!;
    for (const e of evs) {
      switch (e.e) {
        case 'place': {
          this.refreshPieces(e.i, e.raise || e.piece === 'banner');
          if (e.raise || e.piece === 'banner') {
            const p = this.posOf(e.i);
            this.fx.burst(p.x, 1.5, p.z, 18, e.piece === 'banner' ? [0x6a7cf0, 0xffffff, 0xffd25a] : [0xf6d8b0, 0xffffff], 1.6, 0.06, 1.8);
          }
          this.sendMason(e.i);
          break;
        }
        case 'court': {
          this.refreshCourts();
          this.sweepCells = e.cells;
          this.sweepT = 0;
          this.shake(0.12);
          this.nudge = 1;
          // confetti over the new courtyard
          for (const i of e.cells.slice(0, 12)) { const p = this.posOf(i); this.fx.burst(p.x, 0.8, p.z, 8, [0xffd25a, 0x5a74e0, 0xe0584a, 0xffffff], 1.4, 0.06, 3, 3); }
          this.mason?.act('emote-yes', 'emote-yes');
          this.spawnVillager();
          break;
        }
        case 'undo': {
          this.refreshPieces(-1);
          this.refreshCourts();
          // villagers only stand where a courtyard still is
          this.villagers = this.villagers.filter((v) => { const ok = s.enc.some(Boolean); if (!ok) v.drop(); return ok; });
          if (e.i >= 0) { const p = this.posOf(e.i); this.fx.burst(p.x, 0.5, p.z, 16, [0xffffff, 0xd8e8ff], 1.2, 0.07, 1.2); }
          break;
        }
        default: break;
      }
    }
  }

  /** The island clear: everyone cheers. */
  celebrate(): void {
    this.mason?.act('jump', 'emote-yes', 'jump', 'emote-yes');
    for (const v of this.villagers) v.act('emote-yes', 'jump');
  }

  // ---------------------------------------------------------------- people

  private centreCell(): number { const s = this.island!; return s.idx(Math.floor(s.size / 2), Math.floor(s.size / 2)); }

  private walkable(i: number): boolean { const k = this.island!.cells[i]; return !k.piece && (k.g === 'grass' || k.g === 'hill'); }

  /** A point on a free cell near cell `i` (the cell itself when free). */
  private spotNear(i: number): THREE.Vector3 {
    const s = this.island!, c = s.col(i), r = s.row(i);
    for (let d = 0; d <= s.size; d++) for (let dr = -d; dr <= d; dr++) for (let dc = -d; dc <= d; dc++) {
      if (Math.max(Math.abs(dc), Math.abs(dr)) !== d) continue;
      if (!s.inside(c + dc, r + dr)) continue;
      const j = s.idx(c + dc, r + dr);
      if (this.walkable(j)) return this.posOf(j);
    }
    return this.posOf(i);
  }

  /** The mason walks (over free cells) to a cell beside the placement and works on it. */
  private sendMason(i: number): void {
    const m = this.mason, s = this.island;
    if (!m || !s) return;
    const from = this.cellAt(m.root.position.x, m.root.position.z);
    const goal = this.cellAt(this.spotNear(i).x, this.spotNear(i).z);
    const path = this.route(from, goal);
    const target = this.posOf(i);
    if (path) {
      // stop short of the piece: the last point is a little off the cell's middle, facing it
      const pts = path.map((j) => this.posOf(j));
      const last = pts[pts.length - 1];
      if (last) last.lerp(target, 0.18);
      m.path = pts;
    } else {
      // no way over the ground: a puff, and the mason is there
      const p = this.spotNear(i).lerp(target, 0.18);
      this.fx.burst(m.root.position.x, 0.3, m.root.position.z, 10, [0xffffff], 1, 0.06);
      m.root.position.copy(p);
      m.path = [];
    }
    m.face = target;
    m.act('interact-right');
  }

  private cellAt(x: number, z: number): number {
    const s = this.island!;
    const c = Math.max(0, Math.min(s.size - 1, Math.round(x + (s.size - 1) / 2))), r = Math.max(0, Math.min(s.size - 1, Math.round(z + (s.size - 1) / 2)));
    return s.idx(c, r);
  }

  /** Breadth-first over free cells (the start may be anything). */
  private route(from: number, to: number): number[] | null {
    const s = this.island!;
    if (from === to) return [to];
    const prev = new Map<number, number>([[from, -1]]);
    const q = [from];
    while (q.length) {
      const j = q.shift()!;
      if (j === to) break;
      const c = s.col(j), r = s.row(j);
      for (const [dc, dr] of N4) {
        if (!s.inside(c + dc, r + dr)) continue;
        const k = s.idx(c + dc, r + dr);
        if (prev.has(k) || !this.walkable(k)) continue;
        prev.set(k, j);
        q.push(k);
      }
    }
    if (!prev.has(to)) return null;
    const out: number[] = [];
    for (let j = to; j !== -1 && j !== from; j = prev.get(j)!) out.unshift(j);
    return out;
  }

  /** A villager appears in a courtyard and strolls about it. */
  private spawnVillager(): void {
    const s = this.island!;
    if (this.villagers.length >= 3) return;
    const free = s.enc.map((on, i) => (on && this.walkable(i) ? i : -1)).filter((i) => i >= 0);
    if (!free.length) return;
    const key = miniKey(VILLAGERS[this.villagers.length % VILLAGERS.length]);
    const v = new Figure(this.board!, key, 0.92);
    v.speed = 0.7;
    v.root.position.copy(this.posOf(free[Math.floor(Math.random() * free.length)]));
    v.root.position.x += (Math.random() - 0.5) * 0.4;
    v.act('emote-yes');
    this.villagers.push(v);
    this.fx.burst(v.root.position.x, 0.4, v.root.position.z, 12, [0xffffff, 0xffd25a], 1, 0.05, 1.5);
  }

  private stroll(v: Figure): void {
    const s = this.island!;
    if (v.busy || v.wait > 0) return;
    const here = this.cellAt(v.root.position.x, v.root.position.z);
    const c = s.col(here), r = s.row(here);
    const opts = N4.map(([dc, dr]) => (s.inside(c + dc, r + dr) ? s.idx(c + dc, r + dr) : -1)).filter((j) => j >= 0 && s.enc[j] && this.walkable(j));
    if (!opts.length || Math.random() < 0.4) { v.wait = 1 + Math.random() * 2.5; v.face = null; return; }
    const j = opts[Math.floor(Math.random() * opts.length)];
    const p = this.posOf(j);
    p.x += (Math.random() - 0.5) * 0.4; p.z += (Math.random() - 0.5) * 0.4;
    v.path = [p];
    v.face = null;
  }

  // ---------------------------------------------------------------- the preview

  /**
   * The cursor and the ghost: `piece` on cell `at` (-1: none); `cells`: where the piece fits
   * (glowing); `ok`: whether `at` is one of them.
   */
  setPreview(piece: PieceId | null, at: number, cells: number[], ok = false): void {
    const s = this.island;
    if (!s || !this.legal) return;
    const I = this.legal;
    I.begin();
    for (const i of cells) { const k = s.cells[i]; I.put(this.cx(s.col(i)), k.g === 'water' ? WATER_Y + 0.02 : k.piece ? 0.02 : 0.03, this.cz(s.row(i)), 0, 1); }
    I.end();
    this.cursor.visible = at >= 0;
    if (at >= 0) {
      const k = s.cells[at];
      this.cursor.position.set(this.cx(s.col(at)), k.g === 'water' ? WATER_Y + 0.03 : 0.05, this.cz(s.row(at)));
      this.cursorMat.color.setHex(!piece ? 0xffffff : ok ? 0x5aff8a : 0xff5a5a);
    }
    // the ghost: the piece as it would stand (a tower one level up, a banner on its tower)
    let sig = '';
    if (piece && at >= 0 && ok) sig = piece + '|' + at;
    else if (piece && at >= 0) sig = piece + '|' + at + '|x';
    if (sig !== this.ghostSig) {
      if (this.ghost) { this.ghost.g.removeFromParent(); this.ghost = null; }
      this.ghostSig = sig;
      if (piece && at >= 0) {
        const cells2 = s.cells.map((k) => ({ ...k }));
        const k = cells2[at];
        if (piece === 'banner') { if (k.piece === 'tower') k.banner = true; }
        else if (piece === 'tower' && k.piece === 'tower') k.level = Math.min(3, k.level + 1);
        else if (!k.piece) { k.piece = piece; k.level = piece === 'tower' ? 1 : 0; }
        if (k.piece && (ok || !s.cells[at].piece)) {
          this.ghost = this.makePiece(at, { castle: this.mats.ghost, town: this.mats.ghostTown }, cells2);
          this.ghost.g.traverse((o) => { o.castShadow = false; o.receiveShadow = false; o.renderOrder = 4; });
          this.ghost.g.position.copy(this.posOf(at));
          this.world.scene.add(this.ghost.g);
          // the real piece under a grown tower or a banner hides while the ghost shows
        }
      }
      for (const v of this.pieces.values()) v.m.g.visible = !(this.ghost && v.i === at && ok);
    }
    if (this.ghost) {
      this.mats.ghost.opacity = this.mats.ghostTown.opacity = ok ? 0.62 : 0.3;
      this.mats.ghost.emissive.setHex(ok ? 0x2a5a90 : 0x902a2a);
      this.mats.ghostTown.emissive.setHex(ok ? 0x2a5a90 : 0x902a2a);
    }
  }

  // ---------------------------------------------------------------- the camera

  /** Turns the view a quarter (-1 left, 1 right). */
  rotate(d: number): void { this.turn += d; }

  /** The grid step for a screen direction (arrow keys follow the turned view). */
  gridDir(dx: number, dy: number): [number, number] {
    const yaw = CAM.yaw0 + this.turn * (Math.PI / 2);
    const ux = -Math.sin(yaw), uz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const vx = rx * dx - ux * dy, vz = rz * dx - uz * dy;
    return Math.abs(vx) >= Math.abs(vz) ? [Math.sign(vx), 0] : [0, Math.sign(vz)];
  }

  private camera(dt: number): void {
    const cam = this.world.camera;
    const W = this.scene.scale.width, H = this.scene.scale.height;
    const goal = CAM.yaw0 + this.turn * (Math.PI / 2) + this.orbit * this.time;
    this.yaw += (goal - this.yaw) * Math.min(1, dt * 7);
    if (this.orbit) this.yaw = goal;
    const r = this.rect ?? [0, 0, W, H];
    const ox = W / 2 - (r[0] + r[2]) / 2, oy = H / 2 - (r[1] + r[3]) / 2;
    const key = `${this.yaw.toFixed(4)}|${this.pitch}|${r.join(',')}|${this.island?.size}|${W}x${H}`;
    if (key !== this.fitKey) { this.fitKey = key; this.fitDist = this.fit(r, ox, oy); }
    this.nudge = Math.max(0, this.nudge - dt * 1.6);
    const dist = (this.fitDist / this.zoom) * (1 - 0.06 * Math.sin(this.nudge * Math.PI));
    const sx = Math.sin(this.yaw) * Math.cos(this.pitch), sy = Math.sin(this.pitch), sz = Math.cos(this.yaw) * Math.cos(this.pitch);
    let jx = 0, jy = 0;
    if (this.shakeT > 0) { this.shakeT -= dt; const k = this.shakeK * Math.max(0, this.shakeT) * 2.4; jx = (Math.random() - 0.5) * k; jy = (Math.random() - 0.5) * k; }
    cam.position.set(sx * dist + jx, sy * dist + jy, sz * dist);
    cam.lookAt(jx * 0.5, 0, 0);
    cam.setViewOffset(W, H, ox, oy, W, H);
    cam.updateProjectionMatrix();
    const fog = this.world.scene.fog as THREE.Fog | null;
    if (fog) { fog.near = dist * 1.15; fog.far = dist * 3.2; }
  }

  /** The camera distance at which the board (and a little above it) just fills `r`. */
  private fit(r: number[], ox: number, oy: number): number {
    const cam = this.world.camera, W = this.scene.scale.width, H = this.scene.scale.height;
    const h = (this.island?.size ?? 7) / 2 + 0.25;
    const pts = [[-h, -0.4, -h], [h, -0.4, -h], [h, -0.4, h], [-h, -0.4, h], [-h, 1.2, -h], [h, 1.2, -h], [h, 1.2, h], [-h, 1.2, h]].map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    const sx = Math.sin(this.yaw) * Math.cos(this.pitch), sy = Math.sin(this.pitch), sz = Math.cos(this.yaw) * Math.cos(this.pitch);
    cam.setViewOffset(W, H, ox, oy, W, H);
    cam.updateProjectionMatrix();
    let lo = 2, hi = 200;
    for (let k = 0; k < 16; k++) {
      const d = (lo + hi) / 2;
      cam.position.set(sx * d, sy * d, sz * d);
      cam.lookAt(0, 0, 0);
      cam.updateMatrixWorld(true);
      const inside = pts.every((p) => {
        const v = tv.copy(p).project(cam);
        const x = ((v.x + 1) / 2) * W, y = ((1 - v.y) / 2) * H;
        return x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3];
      });
      if (inside) hi = d; else lo = d;
    }
    return hi;
  }

  shake(k: number): void { this.shakeK = Math.max(this.shakeT > 0 ? this.shakeK : 0, k); this.shakeT = 0.35; }

  // ---------------------------------------------------------------- picking and projecting

  /** The cell under a point of the screen (game pixels), or -1. */
  pick(px: number, py: number): number {
    const s = this.island;
    if (!s) return -1;
    const W = this.scene.scale.width, H = this.scene.scale.height;
    this.raycaster.setFromCamera(new THREE.Vector2((px / W) * 2 - 1, -(py / H) * 2 + 1), this.world.camera);
    const hit = this.raycaster.ray.intersectPlane(this.plane, tv);
    if (!hit) return -1;
    const c = Math.round(hit.x + (s.size - 1) / 2), r = Math.round(hit.z + (s.size - 1) / 2);
    return s.inside(c, r) ? s.idx(c, r) : -1;
  }

  /** Game pixels of a point above cell `i`. */
  screen(i: number, y = 0): { x: number; y: number } {
    const p = this.posOf(i);
    p.y = y;
    const o = this.world.toScreen(p);
    return { x: o.x, y: o.y };
  }

  /** How tall the piece on cell `i` stands (for numbers over it). */
  heightOf(i: number): number { return this.pieces.get(i)?.m.top ?? 0.2; }

  // ---------------------------------------------------------------- per frame

  sync(dt: number): void {
    this.time += dt;
    const T = this.time;
    this.camera(dt);
    // pieces: drop in with a squash, grow with a pop, banners flutter
    for (const v of this.pieces.values()) {
      const g = v.m.g;
      if (v.t < 1) {
        if (v.kind === 'drop') {
          const fall = 0.32;
          v.t = Math.min(1, v.t + dt / 0.62);
          const tt = v.t * 0.62;
          if (tt < fall) { const k = tt / fall; g.position.y = 3.2 * (1 - k * k); g.scale.set(0.92, 1.1, 0.92); }
          else {
            if (g.position.y > 0) {
              g.position.y = 0;
              const p = this.posOf(v.i);
              this.fx.burst(p.x, 0.08, p.z, 22, [0xe8d4b0, 0xd8c098, 0xffffff], 2.2, 0.07, 1.1, 3.5);
              this.shake(0.05);
              this.onLand?.(v.i, this.island!.cells[v.i].piece ?? 'wall');
            }
            const k = (tt - fall) / (0.62 - fall);
            const sq = Math.sin(k * Math.PI) * (1 - k) * 0.35;
            g.scale.set(1 + sq, 1 - sq * 1.2, 1 + sq);
          }
          if (v.t >= 1) g.scale.set(1, 1, 1);
        } else {
          v.t = Math.min(1, v.t + dt / 0.4);
          const k = easeOutBack(v.t);
          g.scale.set(1, 0.6 + 0.4 * k, 1);
          if (v.t >= 1) g.scale.set(1, 1, 1);
        }
      }
      if (v.m.flag && v.flagM) {
        const a = Math.sin(T * 3.2 + v.i) * 0.22 + Math.sin(T * 7.1 + v.i * 2) * 0.06;
        v.m.flag.matrix.copy(v.flagM).multiply(tm.makeRotationY(a));
      }
    }
    // the courtyard's light sweep
    if (this.sweep) {
      const I = this.sweep;
      I.begin();
      if (this.sweepT < 1.6 && this.sweepCells.length) {
        this.sweepT += dt;
        const s = this.island!;
        const c0 = this.sweepCells.reduce((a, i) => a + s.col(i), 0) / this.sweepCells.length, r0 = this.sweepCells.reduce((a, i) => a + s.row(i), 0) / this.sweepCells.length;
        for (const i of this.sweepCells) {
          const d = Math.hypot(s.col(i) - c0, s.row(i) - r0);
          const k = Math.max(0, 1 - Math.abs(this.sweepT * 3 - d) / 1.2);
          I.put(this.cx(s.col(i)), 0.03 + k * 0.05, this.cz(s.row(i)), 0, 0.6 + k * 0.5);
        }
        this.sweepMat.opacity = Math.max(0, 0.9 * (1 - this.sweepT / 1.6));
      }
      I.end();
    }
    // people
    if (this.mason) this.mason.update(dt);
    for (const v of this.villagers) { this.stroll(v); v.update(dt); }
    // birds circle and flap; clouds drift
    for (const b of this.birds) {
      b.a += dt * b.sp;
      b.obj.position.set(Math.cos(b.a) * b.r, b.h + Math.sin(T * 0.8 + b.ph) * 0.3, Math.sin(b.a) * b.r);
      b.obj.rotation.y = -b.a;
      const f = Math.sin(T * 9 + b.ph) * 0.7;
      b.wl.rotation.z = f; b.wr.rotation.z = -f;
      // a bird that comes close to the camera (the menu's low orbit) fades out instead of filling the screen
      const near = b.obj.position.distanceTo(this.world.camera.position);
      const k = Math.max(0, Math.min(1, (near - 6) / 5));
      b.obj.scale.setScalar(0.7 * k);
      b.obj.visible = k > 0.01;
    }
    // clouds drift; only those beyond the island show, so none ever passes between the camera and the board
    const ux = Math.sin(this.yaw), uz = Math.cos(this.yaw);
    for (const c of this.clouds) {
      c.x += dt * c.sp;
      if (c.x > 34) c.x = -34;
      c.obj.position.x = c.x;
      const far = c.x * ux + c.z * uz < -6 ? 1 : 0;
      const k = this.cloudSnap ? far : c.obj.scale.x + (far - c.obj.scale.x) * Math.min(1, dt * 2.5);
      c.obj.scale.setScalar(k);
      c.obj.visible = k > 0.02;
    }
    this.cloudSnap = false;
    this.fx.update(dt);
    // glows and the foam pulse
    this.glowMat.opacity = 0.2 + 0.12 * Math.sin(T * 4);
    this.foamMat.opacity = 0.45 + 0.2 * Math.sin(T * 1.6);
    this.cursor.scale.setScalar(1 + 0.03 * Math.sin(T * 6));
    if (this.ghost) this.ghost.g.position.y = 0.05 + 0.06 * Math.sin(T * 4);
  }

  /** The renderer's numbers this frame (test hooks: draw calls stay low). */
  stats(): { calls: number; triangles: number; geometries: number; textures: number } {
    const r = this.world.renderer.info;
    return { calls: r.render.calls, triangles: r.render.triangles, geometries: r.memory.geometries, textures: r.memory.textures };
  }

  /** Busy enough for the store art: anything moving. */
  get busy(): number { return this.fx.count + (this.sweepT < 1.6 ? 20 : 0); }
}

function mergeGeoms(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const P: number[] = [];
  for (const g of parts) { const a = g.getAttribute('position'); for (let i = 0; i < a.count; i++) P.push(a.getX(i), a.getY(i), a.getZ(i)); g.dispose(); }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  out.computeVertexNormals();
  return out;
}

function squareRing(size: number, w: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const h = size / 2;
  s.moveTo(-h, -h); s.lineTo(h, -h); s.lineTo(h, h); s.lineTo(-h, h); s.lineTo(-h, -h);
  const hole = new THREE.Path();
  const k = h - w;
  hole.moveTo(-k, -k); hole.lineTo(-k, k); hole.lineTo(k, k); hole.lineTo(k, -k); hole.lineTo(-k, -k);
  s.holes.push(hole);
  return new THREE.ShapeGeometry(s);
}

const easeOutBack = (t: number): number => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
function hash(n: number): number { const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
