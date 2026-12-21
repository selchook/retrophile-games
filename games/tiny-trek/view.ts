// Tiny Trek: the 3D view of an island. It reads the rules (sim.ts) and draws:
//   - the island floating in the sky: grass (or snow) blocks stacked to each tile's height, an earthy
//     underside, water basins, trees, pines, flowers and rocks, all merged into one mesh on the
//     kit's shared colour map; clouds drifting under and round it, snow falling in the Snowy Peaks;
//   - the level's things: the pipe, the home door (it swings open for every trekker), arrows,
//     conveyors, coins, the star and the key (spinning), locks, spikes, saws, buttons, gates (wooden
//     poles that sink when opened), levers and blocks that slide or rise, with a coloured ring
//     under each button, lever, gate and block of the same channel;
//   - the helpers the player places (arrow signs with an arrow painted on the ground, springs,
//     planks, ladders, stop crates), each popping in with a puff;
//   - the trekkers: the kit's five little aliens with their own clips (walk, jump, fall, idle,
//     emote-yes), stepping from tile to tile in time with the rules, leaping on springs, riding
//     belts and blocks, floating back to the pipe in a bubble when something pops them;
//   - the guide: the player's own Mini Character by the home door, waving them in and cheering;
//   - the preview: the cursor, the tiles the chosen helper fits on, the helper's see-through ghost
//     and the footprints of the next trekker's walk with a marker where it ends (home, a bubble, or
//     going round in circles);
//   - the camera: tilted over the island, dragged round or turned in quarter steps (Q / E), zoomed by
//     pinch, wheel or keys, and fitted into a rectangle of the screen (landscape: left of the tray;
//     portrait: above it).
import Phaser from 'phaser';
import { isLandscape } from '@core';
import { THREE, World3D, model, modelClips, playerCharacter3d } from '@core/three';
import { kitMap, kitGroup, animated, Merger, place, parts, alienKey, type KitName } from './kit';
import { Sim, type Footstep, type Fate, type SimEvent, type Walker } from './sim';
import { BUBBLE_STEPS, DX, DZ, type Dir, type PieceKind, type World } from './defs';

const tm = new THREE.Matrix4(), tq = new THREE.Quaternion(), tv = new THREE.Vector3(), ts = new THREE.Vector3(), te = new THREE.Euler(), tc = new THREE.Color();

interface Look { bg: number; fog: number; sun: number; sunI: number; sky: number; ground: number; amb: number; cloud: number }
const LOOKS: Record<World, Look> = {
  meadow: { bg: 0x9fd6ff, fog: 0xbfe6ff, sun: 0xfff2dc, sunI: 2.5, sky: 0xe6f6ff, ground: 0x6a7a5a, amb: 1.6, cloud: 0xffffff },
  snow: { bg: 0xb8d4f0, fog: 0xd4e4f6, sun: 0xfff4ec, sunI: 2.3, sky: 0xf0f6ff, ground: 0x6a7080, amb: 1.75, cloud: 0xf4f8ff },
};

/** Channel colours: the rings under buttons, levers, gates and blocks of channel a and b. */
export const CHAN_COLOR = [0xff7a3c, 0x4aa8ff];

/** The camera's tilt (radians down from the horizon) and field of view. */
const CAM = { pitch: 0.82, fov: 34, yaw0: -0.5 };
const WALKER_SCALE = 0.96;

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

/** Puffs, confetti and sparkles: one instanced mesh of small bits, moved on the CPU. */
class Fx {
  private inst: Inst;
  private ps: { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; s: number; c: number; g: number; spin: number }[] = [];
  constructor(parent: THREE.Object3D) {
    this.inst = new Inst(parent, new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, depthWrite: false }), 360, true);
  }
  burst(x: number, y: number, z: number, n: number, colors: number[], speed = 2, size = 0.07, up = 1.5, gravity = 4): void {
    for (let i = 0; i < n && this.ps.length < 360; i++) {
      const a = Math.random() * Math.PI * 2, sp = speed * (0.3 + Math.random() * 0.7);
      this.ps.push({ x, y, z, vx: Math.cos(a) * sp, vy: up * (0.4 + Math.random()), vz: Math.sin(a) * sp, life: 0, max: 0.5 + Math.random() * 0.7, s: size * (0.6 + Math.random() * 0.8), c: colors[i % colors.length], g: gravity, spin: Math.random() * 8 });
    }
  }
  update(dt: number): void {
    const I = this.inst;
    I.begin();
    this.ps = this.ps.filter((p) => (p.life += dt) < p.max);
    for (const p of this.ps) {
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vx *= 1 - dt * 1.8; p.vz *= 1 - dt * 1.8;
      const k = 1 - p.life / p.max;
      I.color(I.put(p.x, p.y, p.z, p.life * p.spin, p.s * (0.4 + 0.6 * k)), p.c);
    }
    I.end();
  }
  get count(): number { return this.ps.length; }
}

type Clip = 'idle' | 'walk' | 'sprint' | 'jump' | 'fall' | 'emote-yes' | 'emote-no' | 'interact-right' | 'sit';
const ONCE = new Set<string>(['emote-yes', 'emote-no', 'interact-right']);

/** A rigged figure (a trekker or the guide) with its own clips and one mixer. */
class Figure {
  readonly root = new THREE.Group();
  readonly body: THREE.Object3D;
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private current: THREE.AnimationAction | null = null;
  clip = '';
  private onceT = 0;
  private queue: Clip[] = [];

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
    this.body = obj;
    this.root.add(obj);
    parent.add(this.root);
    this.mixer = new THREE.AnimationMixer(obj);
    for (const c of modelClips(key)) {
      const a = this.mixer.clipAction(c);
      if (ONCE.has(c.name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions.set(c.name, a);
    }
    this.play('idle', 0);
  }

  play(clip: Clip, fade = 0.15, speed = 1): void {
    const next = this.actions.get(clip);
    if (!next) return;
    next.timeScale = speed;
    if (this.current === next && !ONCE.has(clip)) return;
    next.reset().play();
    if (this.current && this.current !== next) this.current.crossFadeTo(next, fade, false);
    this.current = next;
    this.clip = clip;
    if (ONCE.has(clip)) this.onceT = (next.getClip().duration / speed) * 0.92;
  }

  /** One-off moves played in turn (the guide). */
  act(...clips: Clip[]): void { this.queue.push(...clips); }

  get busy(): boolean { return this.onceT > 0 || this.queue.length > 0; }

  update(dt: number, idle: Clip = 'idle'): void {
    if (this.onceT > 0) this.onceT -= dt;
    if (this.onceT <= 0) {
      const n = this.queue.shift();
      if (n) this.play(n, 0.12); else if (ONCE.has(this.clip) || this.clip !== idle) this.play(idle, 0.2);
    }
    this.mixer.update(dt);
  }

  stop(): void { this.mixer.stopAllAction(); }
}

interface WalkerView { fig: Figure; bubble: THREE.Mesh; popped: boolean; homeShown: boolean; lastMv: string; lastTick: number }
interface PieceView { kind: PieceKind; dir: Dir; g: THREE.Group; t: number }
interface Thing { i: number; obj: THREE.Object3D; kind: string; spin?: boolean; baseY: number; mixer?: THREE.AnimationMixer; clips?: Map<string, THREE.AnimationAction>; gone?: boolean; t?: number }
interface MoverView { obj: THREE.Object3D; x: number; y: number; z: number; tx: number; ty: number; tz: number; shown: boolean }
interface Cloud { obj: THREE.Mesh; a: number; r: number; y: number; sp: number }

export class View {
  /** The camera's home turn: landscape from the south-west; portrait from the west, so the island's
   *  long side runs up the tall screen (the pipe near, the home far). */
  static get YAW0(): number { return isLandscape() ? CAM.yaw0 : CAM.yaw0 - 0.62; }
  static readonly PITCH = CAM.pitch;
  readonly world: World3D;
  readonly fx: Fx;
  sim: Sim | null = null;
  worldKind: World = 'meadow';
  private mat: THREE.MeshLambertMaterial;
  private ghostMat: THREE.MeshLambertMaterial;
  private waterMat: THREE.MeshLambertMaterial;
  private bubbleMat: THREE.MeshLambertMaterial;
  private glowMat: THREE.MeshBasicMaterial;
  private cursorMat: THREE.MeshBasicMaterial;
  private stepMat: THREE.MeshBasicMaterial;
  private decalMat: THREE.MeshBasicMaterial;
  private fixedDecalMat: THREE.MeshBasicMaterial;
  private ringMats: THREE.MeshBasicMaterial[];
  private markerMats: Record<'home' | 'bubble' | 'loop', THREE.SpriteMaterial>;
  private cloudMat: THREE.MeshLambertMaterial;
  private snowMat: THREE.MeshBasicMaterial;
  private hemi: THREE.HemisphereLight | null = null;
  private board: THREE.Group | null = null;
  private legal: Inst | null = null;
  private steps: Inst | null = null;
  private snow: Inst | null = null;
  private snowPs: { x: number; y: number; z: number; s: number; ph: number }[] = [];
  private marker: THREE.Sprite;
  private cursor: THREE.Mesh;
  private ghost: THREE.Group | null = null;
  private ghostSig = '';
  private ghostDecal: THREE.Mesh | null = null;
  private pieces = new Map<number, PieceView>();
  private things: Thing[] = [];
  private movers: MoverView[] = [];
  private walkers: WalkerView[] = [];
  private guide: Figure | null = null;
  private guideFace = new THREE.Vector3();
  private door: Thing | null = null;
  private clouds: Cloud[] = [];
  private shakeT = 0;
  private shakeK = 0;
  private time = 0;
  private decalGeo: THREE.PlaneGeometry;
  /** The camera's turn (radians); it eases to `yawGoal`. */
  yaw = View.YAW0;
  yawGoal = View.YAW0;
  /** Menu decor: the camera turns slowly round the island. */
  orbit = 0;
  pitch = CAM.pitch;
  /** The player's zoom (pinch, wheel, keys) times the store art's. */
  zoom = 1;
  /** The screen area the island fills (game pixels). */
  rect: [number, number, number, number] | null = null;
  private fitKey = '';
  private fitDist = 20;
  /** Called when a trekker's bubble forms (the scene plays the pop). */
  onPop: ((id: number) => void) | null = null;

  constructor(private scene: Phaser.Scene, o: { quality?: number; decor?: boolean } = {}) {
    this.world = new World3D(scene, { fov: CAM.fov, background: 0x9fd6ff, quality: o.quality ?? 1, far: 300, fog: { color: 0xbfe6ff, near: 40, far: 120 } });
    this.world.addLights({ sky: 0xe6f6ff, ground: 0x6a7a5a, ambient: 1.6, sun: 0xfff2dc, intensity: 2.5, dir: [-0.5, 1, 0.45], extent: 9 });
    this.hemi = this.world.scene.children.find((c) => (c as THREE.HemisphereLight).isHemisphereLight) as THREE.HemisphereLight ?? null;
    if (this.world.sun) this.world.sun.shadow.mapSize.set(o.decor ? 1024 : 2048, o.decor ? 1024 : 2048);
    const map = kitMap();
    this.mat = new THREE.MeshLambertMaterial({ map });
    this.ghostMat = new THREE.MeshLambertMaterial({ map, transparent: true, opacity: 0.55, depthWrite: false, emissive: 0x2a5a90, emissiveIntensity: 0.6 });
    this.waterMat = new THREE.MeshLambertMaterial({ color: 0x4ab8ee, transparent: true, opacity: 0.85 });
    this.bubbleMat = new THREE.MeshLambertMaterial({ color: 0xbfe8ff, emissive: 0x3a6a9a, transparent: true, opacity: 0.38, depthWrite: false });
    this.glowMat = new THREE.MeshBasicMaterial({ color: 0xfff6b0, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending });
    this.cursorMat = new THREE.MeshBasicMaterial({ color: 0x5aff8a, transparent: true, opacity: 0.95, depthWrite: false });
    this.stepMat = new THREE.MeshBasicMaterial({ map: canvasTex(footTexture), transparent: true, depthWrite: false });
    this.decalMat = new THREE.MeshBasicMaterial({ map: canvasTex((c, s) => arrowDecal(c, s, '#ffb43c')), transparent: true, depthWrite: false });
    this.fixedDecalMat = new THREE.MeshBasicMaterial({ map: canvasTex((c, s) => arrowDecal(c, s, '#e8ecf4')), transparent: true, depthWrite: false });
    this.ringMats = CHAN_COLOR.map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, depthWrite: false }));
    this.markerMats = {
      home: new THREE.SpriteMaterial({ map: canvasTex((c, s) => markerTexture(c, s, 'home')), depthTest: false, transparent: true }),
      bubble: new THREE.SpriteMaterial({ map: canvasTex((c, s) => markerTexture(c, s, 'bubble')), depthTest: false, transparent: true }),
      loop: new THREE.SpriteMaterial({ map: canvasTex((c, s) => markerTexture(c, s, 'loop')), depthTest: false, transparent: true }),
    };
    this.cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x9aa8c8, flatShading: true, transparent: true, opacity: 0.94 });
    this.snowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false });
    this.decalGeo = new THREE.PlaneGeometry(0.62, 0.62).rotateX(-Math.PI / 2);
    this.cursor = new THREE.Mesh(squareRing(0.96, 0.08), this.cursorMat);
    this.cursor.rotation.x = -Math.PI / 2;
    this.cursor.visible = false;
    this.cursor.renderOrder = 6;
    this.world.scene.add(this.cursor);
    this.marker = new THREE.Sprite(this.markerMats.home);
    this.marker.scale.set(0.8, 0.8, 1);
    this.marker.visible = false;
    this.marker.renderOrder = 9;
    this.world.scene.add(this.marker);
    this.fx = new Fx(this.world.scene);
    this.makeClouds();
  }

  // ---------------------------------------------------------------- the sky

  private makeClouds(): void {
    for (let k = 0; k < 9; k++) {
      const geos: THREE.BufferGeometry[] = [];
      const n = 3 + (k % 3);
      for (let j = 0; j < n; j++) {
        const s = 0.8 + Math.random() * 0.9;
        const g = new THREE.IcosahedronGeometry(s, 0);
        g.scale(1, 0.6, 1);
        g.translate((j - n / 2) * 1.1 + Math.random() * 0.4, Math.random() * 0.3, Math.random() * 0.8 - 0.4);
        geos.push(g);
      }
      const geo = mergeGeoms(geos);
      const m = new THREE.Mesh(geo, this.cloudMat);
      const c: Cloud = { obj: m, a: (k / 9) * Math.PI * 2, r: k % 2 ? 10 + (k % 4) * 2 : 17 + (k % 4) * 2.5, y: k % 2 ? -3.4 - (k % 3) : 4.5 + (k % 3), sp: 0.03 + (k % 3) * 0.012 };
      this.world.scene.add(m);
      this.clouds.push(c);
    }
  }

  private applyLook(w: World): void {
    const L = LOOKS[w];
    (this.world.scene.background as THREE.Color).setHex(L.bg);
    const fog = this.world.scene.fog as THREE.Fog | null;
    if (fog) fog.color.setHex(L.fog);
    if (this.hemi) { this.hemi.color.setHex(L.sky); this.hemi.groundColor.setHex(L.ground); this.hemi.intensity = L.amb; }
    if (this.world.sun) { this.world.sun.color.setHex(L.sun); this.world.sun.intensity = L.sunI; }
    this.cloudMat.color.setHex(L.cloud);
  }

  // ---------------------------------------------------------------- the island

  cx(c: number): number { return c - ((this.sim?.b.cols ?? 7) - 1) / 2; }
  cz(r: number): number { return r - ((this.sim?.b.rows ?? 5) - 1) / 2; }
  posOf(i: number, y = 0): THREE.Vector3 { const b = this.sim!.b; return new THREE.Vector3(this.cx(b.col(i)), y, this.cz(b.row(i))); }

  /** The height things stand at on tile i (the ground, a plank, a block, the water's bed). */
  groundY(i: number): number {
    const s = this.sim!;
    const h = s.top(i);
    if (h !== -99) return h;
    return s.b.cells[i].water ? 0.62 : 0;
  }

  /** Builds the whole island for a level (a new one, or a restart). */
  build(sim: Sim): void {
    this.clear();
    this.sim = sim;
    const b = sim.b;
    this.worldKind = b.def.world;
    this.applyLook(this.worldKind);
    const g = new THREE.Group();
    this.board = g;
    this.world.scene.add(g);
    if (this.world.sun) {
      const e = Math.max(b.cols, b.rows) * 0.72;
      Object.assign(this.world.sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e });
      this.world.sun.shadow.camera.updateProjectionMatrix();
    }
    this.terrain();
    this.makeThings();
    const quad = new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2);
    this.legal = new Inst(g, quad, this.glowMat, b.cells.length);
    this.steps = new Inst(g, new THREE.PlaneGeometry(0.46, 0.46).rotateX(-Math.PI / 2), this.stepMat, 400, true);
    this.steps.mesh.renderOrder = 4;
    if (this.worldKind === 'snow') {
      this.snow = new Inst(g, new THREE.PlaneGeometry(0.06, 0.06), this.snowMat, 140);
      this.snowPs = Array.from({ length: 140 }, () => ({ x: (Math.random() - 0.5) * (b.cols + 6), y: Math.random() * 9 - 2, z: (Math.random() - 0.5) * (b.rows + 6), s: 0.4 + Math.random() * 0.5, ph: Math.random() * 6 }));
    }
    for (let k = 0; k < sim.total; k++) {
      const fig = new Figure(g, alienKey(k), WALKER_SCALE);
      fig.root.visible = false;
      const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), this.bubbleMat);
      bubble.visible = false;
      g.add(bubble);
      this.walkers.push({ fig, bubble, popped: false, homeShown: false, lastMv: '', lastTick: -1 });
    }
    this.placeGuide();
    this.refreshPieces(-1);
    this.setPreview(null, -1, 0, false, [], 'time', []);
  }

  /** Frees what the last island put on the GPU (the kit's shared geometries stay). */
  private clear(): void {
    if (!this.board) return;
    for (const w of this.walkers) w.fig.stop();
    this.guide?.stop();
    for (const t of this.things) t.mixer?.stopAllAction();
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    this.board.traverse((o) => {
      if ((o as THREE.InstancedMesh).isInstancedMesh) { geos.add((o as THREE.InstancedMesh).geometry); (o as THREE.InstancedMesh).dispose(); }
      const m = o as THREE.Mesh;
      if (m.userData.own && m.geometry) geos.add(m.geometry);
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) { (o as THREE.SkinnedMesh).skeleton.dispose(); mats.add(m.material as THREE.Material); }
      if (m.userData.ownMat) mats.add(m.material as THREE.Material);
    });
    for (const w of this.walkers) geos.add(w.bubble.geometry);
    geos.forEach((x) => x.dispose());
    mats.forEach((x) => x.dispose());
    this.world.scene.remove(this.board);
    this.board = null;
    this.pieces.clear();
    this.things = [];
    this.movers = [];
    this.walkers = [];
    this.guide = null;
    this.door = null;
    this.snow = null;
    if (this.ghost) { this.ghost.removeFromParent(); this.ghost = null; this.ghostSig = ''; }
    if (this.ghostDecal) { this.ghostDecal.removeFromParent(); this.ghostDecal = null; }
  }

  private own<T extends THREE.Mesh>(m: T): T { m.userData.own = true; return m; }

  /** The blocks, the underside, the water and the still things: one merged mesh. */
  private terrain(): void {
    const s = this.sim!, b = s.b, M = new Merger(), snow = this.worldKind === 'snow';
    const water: number[] = [];
    const block: KitName = snow ? 'block-snow' : 'block-grass';
    const land = (i: number) => i >= 0 && (b.cells[i].h >= 0 || b.cells[i].water);
    b.cells.forEach((k, i) => {
      const x = this.cx(b.col(i)), z = this.cz(b.row(i)), rr = hash(i * 7 + b.cols * 31);
      if (k.h < 0 && !k.water) return;
      const h = k.water ? 0.5 : k.h;
      // the block on top and a stretched one under it
      if (k.water) M.model(snow ? 'block-snow-low' : 'block-grass-low', place(x, 0, z, 0, [0.96, 0.9, 0.96]));
      else {
        M.model(block, place(x, h - 1, z, Math.floor(rr * 4) * (Math.PI / 2)));
        // the column under it: earthy sides, one band per block, where a lower neighbour shows them
        if (h > 1) for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
          const ni = b.inside(b.col(i) + dx, b.row(i) + dz) ? b.idx(b.col(i) + dx, b.row(i) + dz) : -1;
          const nh = ni >= 0 && b.cells[ni].h >= 0 ? b.cells[ni].h : ni >= 0 && b.cells[ni].water ? 0.5 : 0;
          const e = 0.5, rx = dz, rz = -dx;
          for (let y0 = Math.max(0, Math.floor(nh)); y0 < h - 1; y0++) {
            const y1 = y0 + 1;
            M.quad([x + dx * e - rx * e, y1, z + dz * e - rz * e], [x + dx * e - rx * e, y0, z + dz * e - rz * e], [x + dx * e + rx * e, y0, z + dz * e + rz * e], [x + dx * e + rx * e, y1, z + dz * e + rz * e], (y0 + (h & 1)) % 2 ? 'dirtDark' : 'dirt');
          }
        }
      }
      if (k.water) water.push(x, z);
      // the underside: a tapered earthy root under every tile
      const d = 0.7 + rr * 1.1;
      const e = 0.5, f = 0.18 + hash(i * 3) * 0.12;
      const sides: [number, number][] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
      for (const [dx, dz] of sides) {
        const ni = b.inside(b.col(i) + dx, b.row(i) + dz) ? b.idx(b.col(i) + dx, b.row(i) + dz) : -1;
        if (land(ni)) continue;
        // the outer face of this tile's root: top edge at the tile's side, narrowing to depth d
        const rx = dz, rz = -dx, k2 = f * 2;
        const tl = [x + dx * e - rx * e, 0.02, z + dz * e - rz * e], tr = [x + dx * e + rx * e, 0.02, z + dz * e + rz * e];
        const bl = [x + (dx * e - rx * e) * k2, -d, z + (dz * e - rz * e) * k2], br = [x + (dx * e + rx * e) * k2, -d, z + (dz * e + rz * e) * k2];
        M.quad(tl, bl, br, tr, rr < 0.5 ? 'dirt' : 'dirtDark');
      }
      // what stands on the tile
      const y = h;
      const rot = Math.floor(rr * 4) * (Math.PI / 2) + (rr - 0.5) * 0.5;
      switch (k.obj) {
        case 'tree': M.model(snow ? (rr < 0.5 ? 'tree-pine-snow' : 'tree-snow') : rr < 0.5 ? 'tree' : 'tree-pine', place(x, y, z, rot, 0.62)); break;
        case 'rock': M.model('rocks', place(x, y, z, rot, [1.2, 1.6, 1.2])); break;
        case 'flowers': M.model(snow ? 'stones' : rr < 0.5 ? 'flowers' : 'flowers-tall', place(x, y, z, rot, 0.8)); break;
        case 'pipe': M.model('pipe', place(x, y, z, 0, 0.82)); break;
        case 'arrow': M.model('sign', place(x - 0.34, y, z - 0.34, -0.6, 0.55)); break;
        case 'conv': M.model('conveyor-belt', place(x, y - 0.02, z, dirRot(k.dir), [1, 0.6, 1])); break;
        case 'spring': M.model('spring', place(x, y, z, 0, 0.9)); break;
        default: break;
      }
      // a little decoration on bare tiles off the beaten track
      if (!k.obj && !k.water && rr > 0.84) M.model(snow ? 'stones' : rr > 0.93 ? 'mushrooms' : 'grass', place(x + (rr - 0.9) * 2, y, z - (rr - 0.88) * 2, rot, 0.6));
      if (!k.obj && !k.water && snow && rr < 0.08) M.model('tree-pine-snow-small', place(x + 0.3, y, z + 0.3, rot, 0.4));
    });
    // a few small islets drifting round the big one
    for (let k = 0; k < 3; k++) {
      const a = hash(k * 11 + b.cols) * Math.PI * 2, r = Math.max(b.cols, b.rows) / 2 + 2 + k;
      const x = Math.cos(a) * r, z = Math.sin(a) * r, y = -1.5 - k * 0.8;
      M.model(snow ? 'block-snow' : 'block-grass', place(x, y, z, a, 0.7));
      M.model(snow ? 'tree-pine-snow-small' : 'tree-pine-small', place(x, y + 0.7, z, a, 0.5));
    }
    const ground = this.own(new THREE.Mesh(M.build(), this.mat));
    ground.receiveShadow = true;
    ground.castShadow = true;
    this.board!.add(ground);
    if (water.length) {
      const P: number[] = [];
      for (let k = 0; k < water.length; k += 2) {
        const x = water[k], z = water[k + 1], y = 0.62, e = 0.47;
        P.push(x - e, y, z + e, x + e, y, z + e, x + e, y, z - e, x - e, y, z + e, x + e, y, z - e, x - e, y, z - e);
      }
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      wg.computeVertexNormals();
      const wm = this.own(new THREE.Mesh(wg, this.waterMat));
      wm.receiveShadow = true;
      this.board!.add(wm);
    }
  }

  /** The level's own things that move or change: pickups, doors, locks, buttons, levers, gates, spikes, saws, blocks. */
  private makeThings(): void {
    const s = this.sim!, b = s.b, g = this.board!;
    const add = (t: Thing) => { this.things.push(t); g.add(t.obj); return t; };
    const ring = (i: number, ch: number, y: number) => {
      const m = this.own(new THREE.Mesh(new THREE.RingGeometry(0.34, 0.44, 24).rotateX(-Math.PI / 2), this.ringMats[ch]));
      m.position.copy(this.posOf(i, y + 0.015));
      m.renderOrder = 3;
      g.add(m);
    };
    b.cells.forEach((k, i) => {
      const y = k.h;
      const p = this.posOf(i, y);
      switch (k.obj) {
        case 'home': {
          const a = animated('door-rotate-large', this.mat);
          a.obj.position.copy(p);
          a.obj.rotation.y = this.homeFacing(i);
          a.obj.scale.setScalar(0.9);
          this.door = add({ i, obj: a.obj, kind: 'home', baseY: y, mixer: a.mixer, clips: a.clips });
          // a flag beside the door
          const f = kitGroup('flag', this.mat);
          f.position.copy(p).add(new THREE.Vector3(0.42, 0, 0.3));
          f.scale.setScalar(0.7);
          add({ i, obj: f, kind: 'flag', baseY: y });
          break;
        }
        case 'coin': case 'star': case 'key': {
          const n: KitName = k.obj === 'coin' ? 'coin-gold' : k.obj;
          const o = kitGroup(n, this.mat);
          const holder = new THREE.Group();
          o.position.set(0, 0, 0);
          holder.add(o);
          holder.position.copy(p).setY(y + 0.18);
          holder.scale.setScalar(k.obj === 'star' ? 1.2 : k.obj === 'key' ? 1.3 : 0.9);
          add({ i, obj: holder, kind: k.obj, spin: true, baseY: y + 0.18 });
          break;
        }
        case 'lock': {
          const arch = kitGroup('door-large-open', this.mat);
          arch.position.copy(p);
          arch.rotation.y = this.passRot(i);
          arch.scale.set(0.9, 0.8, 0.9);
          add({ i, obj: arch, kind: 'arch', baseY: y });
          const l = kitGroup('lock', this.mat);
          l.position.copy(p).setY(y + 0.22);
          l.rotation.y = this.passRot(i);
          l.scale.setScalar(1.25);
          add({ i, obj: l, kind: 'lock', baseY: y + 0.22 });
          break;
        }
        case 'spikes': {
          // spikes that stay up: the trap's own model, its clip held at the end of 'show'
          const a = animated('trap-spikes', this.mat);
          a.obj.position.copy(p);
          a.obj.scale.setScalar(1.25);
          const t = add({ i, obj: a.obj, kind: 'spikes', baseY: y, mixer: a.mixer, clips: a.clips });
          this.playThing(t, 'show', true);
          t.mixer = undefined;
          break;
        }
        case 'tspikes': {
          const a = animated('trap-spikes', this.mat);
          a.obj.position.copy(p);
          a.obj.scale.setScalar(1.25);
          const t = add({ i, obj: a.obj, kind: 'tspikes', baseY: y, mixer: a.mixer, clips: a.clips });
          this.playThing(t, s.chan[k.ch] ? 'hide' : 'show', true);
          ring(i, k.ch, y);
          break;
        }
        case 'saw': {
          const o = kitGroup('saw', this.mat);
          const holder = new THREE.Group();
          holder.add(o);
          holder.position.copy(p).setY(y + 0.16);
          holder.rotation.y = this.passRot(i) + Math.PI / 2;
          holder.scale.setScalar(0.95);
          add({ i, obj: holder, kind: 'saw', baseY: y + 0.16 });
          break;
        }
        case 'button': {
          const a = animated('button-round', this.mat);
          a.obj.position.copy(p);
          a.obj.scale.setScalar(1.1);
          add({ i, obj: a.obj, kind: 'button', baseY: y, mixer: a.mixer, clips: a.clips });
          ring(i, k.ch, y);
          break;
        }
        case 'lever': {
          const a = animated('lever', this.mat);
          a.obj.position.copy(p);
          a.obj.rotation.y = this.passRot(i) + Math.PI / 2;
          const t = add({ i, obj: a.obj, kind: 'lever', baseY: y, mixer: a.mixer, clips: a.clips });
          if (s.chan[k.ch]) this.playThing(t, 'toggle-on', true);
          ring(i, k.ch, y);
          break;
        }
        case 'gate': {
          const o = kitGroup('poles', this.mat);
          const holder = new THREE.Group();
          holder.add(o);
          holder.position.copy(p);
          holder.rotation.y = this.passRot(i) + Math.PI / 2;
          holder.scale.set(0.9, 0.9, 1.4);
          const t = add({ i, obj: holder, kind: 'gate', baseY: y });
          if (s.chan[k.ch]) { t.gone = true; holder.position.y = y - 1.05; }
          ring(i, k.ch, y);
          break;
        }
        case 'ladder': {
          this.addLadder(g, i, k.dir, this.mat, true);
          break;
        }
        default: break;
      }
      // a fixed arrow is painted on the ground
      if (k.obj === 'arrow') {
        const d = this.own(new THREE.Mesh(this.decalGeo.clone(), this.fixedDecalMat));
        d.position.copy(p).setY(y + 0.012);
        d.rotation.y = dirRot(k.dir);
        d.renderOrder = 3;
        g.add(d);
      }
    });
    b.movers.forEach((m) => {
      const o = kitGroup('block-moving-blue', this.mat);
      g.add(o);
      const at = s.moverAt(m);
      const v: MoverView = { obj: o, x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, shown: at >= 0 };
      this.moverGoal(v, m.ch, s.b.movers.indexOf(m), true);
      this.movers.push(v);
      const r = this.own(new THREE.Mesh(new THREE.RingGeometry(0.3, 0.4, 24).rotateX(-Math.PI / 2), this.ringMats[m.ch]));
      r.position.set(0, 0.52, 0);
      r.renderOrder = 3;
      o.add(r);
    });
  }

  /** The way along which trekkers pass tile i (for gates, locks, levers): across its open neighbours. */
  private passRot(i: number): number {
    const b = this.sim!.b, open = (d: number) => b.isLand(b.nb(i, d));
    return open(1) || open(3) ? 0 : Math.PI / 2;
  }

  /** The home door faces its open neighbour. */
  private homeFacing(i: number): number {
    const b = this.sim!.b;
    for (const d of [2, 3, 1, 0]) { const j = b.nb(i, d); if (j >= 0 && b.isLand(j)) return dirRot(d as Dir) + Math.PI / 2; }
    return 0;
  }

  private moverGoal(v: MoverView, _ch: number, mi: number, snap = false): void {
    const s = this.sim!, m = s.b.movers[mi], at = s.moverAt(m);
    if (at >= 0) { const p = this.posOf(at, m.h - 0.5); v.tx = p.x; v.ty = p.y; v.tz = p.z; v.shown = true; }
    else {
      const p0 = m.from ?? m.to;
      const p = this.posOf(s.b.idx(p0[0], p0[1]), m.h - 2.2);
      v.tx = p.x; v.ty = p.y; v.tz = p.z;
    }
    if (snap) { v.x = v.tx; v.y = v.ty; v.z = v.tz; v.obj.position.set(v.x, v.y, v.z); v.obj.visible = at >= 0; }
  }

  private playThing(t: Thing, clip: string, snap = false): void {
    const a = t.clips?.get(clip);
    if (!a || !t.mixer) return;
    t.mixer.stopAllAction();
    a.reset().play();
    if (snap) t.mixer.update(10);
  }

  /** The guide stands on a free tile beside the home door. */
  private placeGuide(): void {
    const s = this.sim!, b = s.b, h = b.homeAt;
    if (h < 0) return;
    let spot: THREE.Vector3 | null = null;
    const route = new Set(b.def.solution.map(([, c, r]) => b.idx(c, r)));
    for (const d of [1, 3, 0, 2]) {
      const j = b.nb(h, d);
      if (j < 0 || b.cells[j].h < 0 || b.cells[j].obj !== '' || route.has(j)) continue;
      const k = b.cells[j];
      spot = this.posOf(j, k.h).add(new THREE.Vector3(-DX[d] * 0.18, 0, -DZ[d] * 0.18));
      break;
    }
    if (!spot) { const p = this.posOf(h, b.cells[h].h); spot = p.add(new THREE.Vector3(0.62, 0, 0.42)); }
    this.guide = new Figure(this.board!, playerCharacter3d(), 1.05);
    this.guide.root.position.copy(spot);
    this.guideFace.copy(this.posOf(h, b.cells[h].h));
    this.guide.root.rotation.y = Math.atan2(this.guideFace.x - spot.x, this.guideFace.z - spot.z) + 0.6;
  }

  // ---------------------------------------------------------------- the helpers

  private addLadder(parent: THREE.Object3D, i: number, d: Dir, mat: THREE.Material, own = false): THREE.Group {
    const s = this.sim!, b = s.b, y = b.cells[i].h, j = b.nb(i, d), tall = j >= 0 ? b.cells[j].h - y : 1;
    const g = kitGroup(tall >= 2 ? 'ladder-long' : 'ladder', mat, !own || true);
    const holder = new THREE.Group();
    holder.add(g);
    holder.position.copy(this.posOf(i, y)).add(new THREE.Vector3(DX[d] * 0.44, 0, DZ[d] * 0.44));
    holder.rotation.y = d === 1 || d === 3 ? Math.PI / 2 : 0;
    holder.rotation.z = 0;
    holder.scale.set(1.2, tall >= 2 ? 1.02 : 1.02, 1);
    // lean it a little onto the wall
    const lean = 0.12;
    if (d === 0) holder.rotation.x = lean; else if (d === 2) holder.rotation.x = -lean; else if (d === 1) holder.rotation.z = lean; else holder.rotation.z = -lean;
    parent.add(holder);
    return holder;
  }

  /** A helper's model (on the island or as the ghost). */
  private pieceModel(kind: PieceKind, i: number, dir: Dir, mat: THREE.Material): THREE.Group {
    const s = this.sim!, g = new THREE.Group();
    const y = this.groundY(i);
    const p = this.posOf(i, y);
    switch (kind) {
      case 'arrow': {
        const sign = kitGroup('arrow', mat);
        sign.position.set(-0.3, 0, -0.3);
        sign.rotation.y = dirRot(dir);
        sign.scale.setScalar(0.62);
        g.add(sign);
        break;
      }
      case 'spring': { const o = kitGroup('spring', mat); o.scale.setScalar(0.95); g.add(o); break; }
      case 'plank': {
        const o = kitGroup('platform', mat);
        o.position.y = -0.2;
        o.scale.set(1.04, 1, 1.04);
        g.add(o);
        break;
      }
      case 'stop': { const o = kitGroup('crate-strong', mat); o.scale.setScalar(1.25); g.add(o); break; }
      case 'ladder': {
        const holder = this.addLadder(g, i, dir, mat);
        holder.position.sub(this.posOf(i, s.b.cells[i].h));
        break;
      }
    }
    g.position.copy(p);
    return g;
  }

  /** Brings the helpers on the island in line with the rules; `popAt`: the tile just placed (it pops in). */
  refreshPieces(popAt: number): void {
    const s = this.sim!;
    for (let i = 0; i < s.placed.length; i++) {
      const p = s.placed[i], old = this.pieces.get(i);
      if (old && (!p || p.kind !== old.kind || p.dir !== old.dir)) { old.g.removeFromParent(); this.pieces.delete(i); }
      if (!p || this.pieces.has(i)) continue;
      const g = this.pieceModel(p.kind, i, p.dir, this.mat);
      this.board!.add(g);
      if (p.kind === 'arrow') {
        const d = this.own(new THREE.Mesh(this.decalGeo.clone(), this.decalMat));
        d.position.set(0, 0.014, 0);
        d.rotation.y = dirRot(p.dir);
        d.renderOrder = 3;
        g.add(d);
      }
      const v: PieceView = { kind: p.kind, dir: p.dir, g, t: i === popAt ? 0 : 1 };
      if (v.t === 0) { g.scale.setScalar(0.01); const q = this.posOf(i, this.groundY(i)); this.fx.burst(q.x, q.y + 0.1, q.z, 16, [0xffffff, 0xfff0c0, 0xd8f0ff], 1.6, 0.06, 1.4); }
      this.pieces.set(i, v);
    }
    // flowers and decor hide under a helper (the merged mesh keeps them; the helper covers them)
  }

  /** A helper lifted from tile i: a puff. */
  liftFx(i: number): void { const q = this.posOf(i, this.groundY(i)); this.fx.burst(q.x, q.y + 0.2, q.z, 14, [0xffffff, 0xe8f4ff], 1.3, 0.06, 1.6); }

  // ---------------------------------------------------------------- what happens

  /** Reacts to a step of the rules (the scene plays the sounds). */
  apply(evs: SimEvent[]): void {
    const s = this.sim!;
    for (const e of evs) {
      switch (e.e) {
        case 'coin': case 'star': case 'key': {
          const t = this.things.find((x) => x.i === e.i && x.kind === e.e);
          if (t) { t.gone = true; t.t = 0; }
          const p = this.posOf(e.i, this.groundY(e.i) + 0.4);
          this.fx.burst(p.x, p.y, p.z, e.e === 'star' ? 30 : 16, e.e === 'star' ? [0xffe060, 0xffffff, 0xffb02a] : [0xffd84a, 0xffffff], 2, 0.06, 2.2, 3);
          break;
        }
        case 'keyLost': {
          const t = this.things.find((x) => x.i === e.i && x.kind === 'key');
          if (t) { t.gone = false; t.obj.visible = true; t.obj.scale.setScalar(1.3); t.obj.position.y = t.baseY; }
          break;
        }
        case 'unlock': {
          const t = this.things.find((x) => x.i === e.i && x.kind === 'lock');
          if (t) { t.gone = true; t.t = 0; }
          const p = this.posOf(e.i, this.groundY(e.i) + 0.5);
          this.fx.burst(p.x, p.y, p.z, 22, [0xffd84a, 0xffffff, 0xc8d0e0], 2, 0.06, 2);
          break;
        }
        case 'button': { const t = this.things.find((x) => x.i === e.i && x.kind === 'button'); if (t) this.playThing(t, 'toggle-on'); break; }
        case 'lever': { const t = this.things.find((x) => x.i === e.i && x.kind === 'lever'); if (t) this.playThing(t, e.on ? 'toggle-on' : 'toggle-off'); break; }
        case 'chan': {
          for (const t of this.things) {
            const k = s.b.cells[t.i];
            if (k.ch !== e.ch) continue;
            if (t.kind === 'gate') { t.gone = e.on; t.t = 0; const p = this.posOf(t.i, k.h + 0.5); this.fx.burst(p.x, p.y, p.z, 14, [0xd8a070, 0xffffff], 1.4, 0.06, 1.2); }
            if (t.kind === 'tspikes') this.playThing(t, e.on ? 'hide' : 'show');
          }
          s.b.movers.forEach((m, mi) => { if (m.ch === e.ch) this.moverGoal(this.movers[mi], m.ch, mi); });
          this.shake(0.06);
          break;
        }
        case 'home': {
          if (this.door) this.playThing(this.door, 'open-and-close');
          this.guide?.act('emote-yes');
          break;
        }
        case 'spawn': {
          const w = this.walkers[e.id];
          if (w) { w.popped = false; w.homeShown = false; }
          const p = this.posOf(s.b.pipeAt, s.b.cells[s.b.pipeAt].h + 0.5);
          this.fx.burst(p.x, p.y, p.z, 10, [0xffffff, 0xd8f4ff], 1.2, 0.05, 2);
          break;
        }
        case 'back': {
          const p = this.posOf(s.b.pipeAt, s.b.cells[s.b.pipeAt].h + 0.6);
          this.fx.burst(p.x, p.y, p.z, 16, [0xbfe8ff, 0xffffff], 1.6, 0.05, 2);
          break;
        }
        case 'clear': this.celebrate(); break;
        case 'fail': this.guide?.act('emote-no'); break;
        default: break;
      }
    }
  }

  /** The level is clear: the guide cheers, confetti over the home. */
  celebrate(): void {
    this.guide?.act('interact-right', 'emote-yes', 'emote-yes');
    const s = this.sim!, h = s.b.homeAt;
    if (h < 0) return;
    const p = this.posOf(h, s.b.cells[h].h + 1.2);
    for (let k = 0; k < 3; k++) this.fx.burst(p.x + (Math.random() - 0.5), p.y, p.z + (Math.random() - 0.5), 30, [0xffd25a, 0xff6aa8, 0x5ad8ff, 0x9aff6a, 0xffffff], 2.6, 0.07, 3, 3);
  }

  // ---------------------------------------------------------------- the trekkers

  /** Where a trekker is drawn `k` (0..1) of the way through this step, and which way it faces. */
  private walkerPose(w: Walker, k: number): { p: THREE.Vector3; yaw: number; clip: Clip; speed: number } {
    const s = this.sim!, b = s.b;
    const a = this.posOf(w.fi, w.fy), c = this.posOf(w.i, w.y);
    const yaw = dirRot(w.dir) + Math.PI / 2;
    const ease = (x: number) => x * x * (3 - 2 * x);
    switch (w.mv) {
      case 'walk': return { p: a.lerp(c, k), yaw, clip: 'walk', speed: 1.5 };
      case 'down': { const p = a.clone().lerp(c, k); p.y = w.fy + (w.y - w.fy) * ease(Math.max(0, (k - 0.35) / 0.65)) + 0.18 * Math.sin(Math.PI * k); return { p, yaw, clip: k < 0.4 ? 'walk' : 'jump', speed: 1.5 }; }
      case 'climb': {
        const edge = a.clone().lerp(c, 0.42);
        if (k < 0.7) { const u = k / 0.7, p = a.clone().lerp(edge, Math.min(1, u * 2.5)); p.y = w.fy + (w.y - w.fy + 0.05) * ease(u); return { p, yaw, clip: 'walk', speed: 2.4 }; }
        const u = (k - 0.7) / 0.3, p = edge.lerp(c, u); p.y = w.y; return { p, yaw, clip: 'walk', speed: 1.5 };
      }
      case 'spring': case 'long': case 'hop': {
        const H = (w.mv === 'long' ? 1.6 : w.mv === 'hop' ? 1.1 : 1.3) + Math.max(0, w.y - w.fy);
        const p = a.lerp(c, k);
        p.y = w.fy + (w.y - w.fy) * k + H * 4 * k * (1 - k);
        if (w.st === 3) p.y = w.fy + 1.2 * 4 * k * (1 - k) - (k > 0.5 ? (k - 0.5) * 3 : 0);
        return { p, yaw, clip: 'jump', speed: 1 };
      }
      case 'spawn': {
        const pipeY = b.cells[b.pipeAt].h + 0.45;
        const p = a.clone().setY(pipeY).lerp(c, k);
        p.y = pipeY + (w.y - pipeY) * k + 0.9 * 4 * k * (1 - k);
        return { p, yaw, clip: 'jump', speed: 1 };
      }
      case 'conv': case 'ride': return { p: a.lerp(c, ease(k)), yaw, clip: 'idle', speed: 1 };
      case 'turn': case 'bonk': {
        const from = dirRot(((w.dir + 2) % 4) as Dir) + Math.PI / 2;
        const p = c.clone();
        if (w.mv === 'bonk') p.y += 0.5 * 4 * k * (1 - k);
        return { p, yaw: from + Math.PI * ease(k), clip: w.mv === 'bonk' ? 'jump' : 'idle', speed: 1 };
      }
      default: return { p: c, yaw, clip: 'idle', speed: 1 };
    }
  }

  private syncWalkers(dt: number, k: number, fast: number): void {
    const s = this.sim!, b = s.b;
    s.walkers.forEach((w, n) => {
      const v = this.walkers[n];
      if (!v) return;
      const f = v.fig;
      if (w.st === 0) { f.root.visible = false; v.bubble.visible = false; return; }
      if (w.st === 2) {
        // into the door, then gone
        if (w.fi === w.i) { f.root.visible = false; v.bubble.visible = false; return; }
        const pose = this.walkerPose(w, Math.min(1, k * 1.25));
        f.root.visible = true;
        f.root.position.copy(pose.p);
        f.root.rotation.y = pose.yaw;
        const sh = k > 0.6 ? Math.max(0.01, 1 - (k - 0.6) / 0.4) : 1;
        f.root.scale.setScalar(sh);
        f.play('walk', 0.1, 1.5 * fast);
        f.update(dt);
        return;
      }
      f.root.scale.setScalar(1);
      if (w.st === 3) {
        // the bubble: the step onto the hazard, then up and back to the pipe
        const e = BUBBLE_STEPS - w.bt + k;
        if (e < 0.5 && w.bt === BUBBLE_STEPS) {
          const pose = this.walkerPose(w, Math.min(1, k * 2));
          f.root.visible = true; v.bubble.visible = false;
          f.root.position.copy(pose.p);
          f.root.rotation.y = pose.yaw;
          f.play(pose.clip, 0.1, pose.speed * fast);
          f.update(dt);
          return;
        }
        if (!v.popped) {
          v.popped = true;
          const p = this.posOf(w.i, w.y + 0.4);
          this.fx.burst(p.x, p.y, p.z, 18, [0xbfe8ff, 0xffffff, 0x9ad8ff], 1.8, 0.06, 1.6);
          this.onPop?.(w.id);
        }
        const u = Math.min(1, Math.max(0, (e - 0.5) / (BUBBLE_STEPS - 0.5)));
        const p0 = this.posOf(w.i, Math.max(w.y, 0) + 0.45), p2 = this.posOf(b.pipeAt, b.cells[b.pipeAt].h + 0.9);
        const p1 = p0.clone().lerp(p2, 0.5); p1.y = Math.max(p0.y, p2.y) + 2.2;
        const q = new THREE.Vector3().copy(p0).multiplyScalar((1 - u) * (1 - u)).add(p1.clone().multiplyScalar(2 * u * (1 - u))).add(p2.clone().multiplyScalar(u * u));
        q.y += Math.sin(this.time * 3 + n) * 0.06;
        f.root.visible = true;
        f.root.position.copy(q).add(new THREE.Vector3(0, -0.28, 0));
        f.root.rotation.y += dt * 1.6;
        f.root.scale.setScalar(0.8);
        v.bubble.visible = true;
        v.bubble.position.copy(q);
        const wob = 1 + Math.sin(this.time * 7 + n) * 0.05;
        v.bubble.scale.set(wob, 2 - wob, wob);
        f.play('fall', 0.2, 0.7);
        f.update(dt);
        return;
      }
      v.bubble.visible = false;
      f.root.visible = true;
      const pose = this.walkerPose(w, k);
      f.root.position.copy(pose.p);
      f.root.rotation.y = pose.yaw;
      f.play(pose.clip, 0.12, pose.speed * fast);
      f.update(dt);
    });
  }

  // ---------------------------------------------------------------- the preview

  /**
   * The cursor and the ghost: helper `kind` (null: none) on tile `at` (-1: none) facing `dir`;
   * `ok`: it fits there; `steps` / `fate`: the next trekker's footprints and how they end;
   * `cells`: the tiles the helper fits on (glowing).
   */
  setPreview(kind: PieceKind | null, at: number, dir: Dir, ok: boolean, steps: Footstep[], fate: Fate, cells: number[], lift = false): void {
    const s = this.sim;
    if (!s || !this.legal || !this.steps) return;
    const I = this.legal;
    I.begin();
    for (const i of cells) { const p = this.posOf(i, this.groundY(i) + 0.02); I.put(p.x, p.y, p.z, 0, 1); }
    I.end();
    this.cursor.visible = at >= 0;
    if (at >= 0) {
      this.cursor.position.copy(this.posOf(at, this.groundY(at) + 0.04));
      this.cursorMat.color.setHex(lift ? 0xffd25a : !kind ? 0xffffff : ok ? 0x5aff8a : 0xff5a5a);
    }
    // the ghost
    const sig = kind && at >= 0 && ok ? `${kind}|${at}|${dir}` : '';
    if (sig !== this.ghostSig) {
      if (this.ghost) { this.ghost.removeFromParent(); this.ghost = null; }
      this.ghostSig = sig;
      if (sig && kind) {
        this.ghost = this.pieceModel(kind, at, kind === 'ladder' ? s.ladderDir(at, dir) : dir, this.ghostMat);
        this.ghost.traverse((o) => { o.castShadow = false; o.receiveShadow = false; o.renderOrder = 5; });
        if (kind === 'arrow') {
          const d = new THREE.Mesh(this.decalGeo, this.decalMat);
          d.position.set(0, 0.016, 0);
          d.rotation.y = dirRot(dir);
          d.renderOrder = 5;
          this.ghost.add(d);
        }
        this.world.scene.add(this.ghost);
      }
    }
    // the footprints
    const F = this.steps;
    F.begin();
    const snow = this.worldKind === 'snow';
    const col = fate === 'home' ? (snow ? 0x7a5ad8 : 0xffffff) : fate === 'bubble' ? 0xff9a4a : (snow ? 0x4a8ad8 : 0xbfe0ff);
    let prev: THREE.Vector3 | null = null;
    steps.forEach((st, n) => {
      const p = this.posOf(st.i, this.groundY(st.i) + 0.03);
      const yaw = dirRot(st.dir) + Math.PI / 2;
      if (prev && (st.kind === 'walk' || st.kind === 'down' || st.kind === 'conv')) {
        // a step half-way between tiles too
        const m = prev.clone().lerp(p, 0.5);
        const side = n % 2 ? 0.09 : -0.09;
        F.color(F.put(m.x + Math.cos(yaw) * side, Math.max(m.y, p.y), m.z - Math.sin(yaw) * side, yaw, 1), col);
      }
      const side = n % 2 ? -0.09 : 0.09;
      F.color(F.put(p.x + Math.cos(yaw) * side, p.y, p.z - Math.sin(yaw) * side, yaw, st.kind === 'spring' || st.kind === 'long' || st.kind === 'hop' ? 1.3 : 1), col);
      prev = p;
    });
    F.end();
    const last = steps[steps.length - 1];
    this.marker.visible = !!last && (fate === 'home' || fate === 'bubble' || fate === 'loop');
    if (last && this.marker.visible) {
      this.marker.material = this.markerMats[fate as 'home' | 'bubble' | 'loop'];
      this.marker.position.copy(this.posOf(last.i, this.groundY(last.i) + 0.75));
    }
  }

  /** The ghost's arrow on the ground for a lifted piece's tile (none). */
  hideGhost(): void { if (this.ghost) { this.ghost.removeFromParent(); this.ghost = null; this.ghostSig = ''; } }

  // ---------------------------------------------------------------- the camera

  /** Turns the view a quarter (-1 left, 1 right). */
  rotate(d: number): void { const y0 = View.YAW0; this.yawGoal = Math.round((this.yawGoal - y0) / (Math.PI / 2) + d) * (Math.PI / 2) + y0; }

  /** A drag turns the view freely. */
  drag(dx: number): void { this.yawGoal -= dx * 0.009; this.yaw = this.yawGoal; }

  zoomBy(f: number): void { this.zoom = Math.max(0.75, Math.min(1.9, this.zoom * f)); }

  /** The grid step for a screen direction (arrow keys follow the turned view). */
  gridDir(dx: number, dy: number): [number, number] {
    const yaw = this.yaw;
    const ux = -Math.sin(yaw), uz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const vx = rx * dx - ux * dy, vz = rz * dx - uz * dy;
    return Math.abs(vx) >= Math.abs(vz) ? [Math.sign(vx), 0] : [0, Math.sign(vz)];
  }

  /** The screen direction that a grid way points to (for the turned view): the nearest of N E S W on screen. */
  screenDir(sx: number, sy: number): Dir {
    const [dc, dr] = this.gridDir(sx, sy);
    return (dr < 0 ? 0 : dc > 0 ? 1 : dr > 0 ? 2 : 3) as Dir;
  }

  private camera(dt: number): void {
    const cam = this.world.camera;
    const W = this.scene.scale.width, H = this.scene.scale.height;
    if (this.orbit) this.yawGoal += this.orbit * dt;
    let d = this.yawGoal - this.yaw;
    this.yaw += d * Math.min(1, dt * 7);
    if (this.orbit) this.yaw = this.yawGoal;
    d = 0;
    const r = this.rect ?? [0, 0, W, H];
    const ox = W / 2 - (r[0] + r[2]) / 2, oy = H / 2 - (r[1] + r[3]) / 2;
    const key = `${this.yaw.toFixed(3)}|${this.pitch}|${r.join(',')}|${this.sim?.b.cols}x${this.sim?.b.rows}|${W}x${H}`;
    if (key !== this.fitKey) { this.fitKey = key; this.fitDist = this.fit(r, ox, oy); }
    const dist = this.fitDist / this.zoom;
    const sx = Math.sin(this.yaw) * Math.cos(this.pitch), sy = Math.sin(this.pitch), sz = Math.cos(this.yaw) * Math.cos(this.pitch);
    let jx = 0, jy = 0;
    if (this.shakeT > 0) { this.shakeT -= dt; const kk = this.shakeK * Math.max(0, this.shakeT) * 2.4; jx = (Math.random() - 0.5) * kk; jy = (Math.random() - 0.5) * kk; }
    const ly = 0.8;
    cam.position.set(sx * dist + jx, ly + sy * dist + jy, sz * dist);
    cam.lookAt(jx * 0.5, ly, 0);
    cam.setViewOffset(W, H, ox, oy, W, H);
    cam.updateProjectionMatrix();
    const fog = this.world.scene.fog as THREE.Fog | null;
    if (fog) { fog.near = dist * 1.3; fog.far = dist * 3.4; }
  }

  /** The camera distance at which the island (and a little above it) just fills `r`. */
  private fit(r: number[], ox: number, oy: number): number {
    const cam = this.world.camera, W = this.scene.scale.width, H = this.scene.scale.height;
    const b = this.sim?.b;
    const hx = (b?.cols ?? 7) / 2 + 0.1, hz = (b?.rows ?? 5) / 2 + 0.1, top = 1.5, ly = 0.8;
    const pts: THREE.Vector3[] = [];
    for (const x of [-hx, hx]) for (const z of [-hz, hz]) for (const y of [-0.3, top]) pts.push(new THREE.Vector3(x, y, z));
    const sx = Math.sin(this.yaw) * Math.cos(this.pitch), sy = Math.sin(this.pitch), sz = Math.cos(this.yaw) * Math.cos(this.pitch);
    cam.setViewOffset(W, H, ox, oy, W, H);
    cam.updateProjectionMatrix();
    let lo = 2, hi = 200;
    for (let k = 0; k < 16; k++) {
      const d = (lo + hi) / 2;
      cam.position.set(sx * d, ly + sy * d, sz * d);
      cam.lookAt(0, ly, 0);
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

  /** The tile under a point of the screen (game pixels), or -1: the nearest tile top the ray meets. */
  pick(px: number, py: number): number {
    const s = this.sim;
    if (!s) return -1;
    const W = this.scene.scale.width, H = this.scene.scale.height;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((px / W) * 2 - 1, -(py / H) * 2 + 1), this.world.camera);
    const o = ray.ray.origin, d = ray.ray.direction;
    let best = -1, bt = Infinity;
    const b = s.b;
    for (let i = 0; i < b.cells.length; i++) {
      const k = b.cells[i];
      let y = k.h;
      if (y < 0) { const ph = b.plankHeight(i); if (ph < 0) continue; y = s.top(i) !== -99 ? s.top(i) : ph; }
      if (Math.abs(d.y) < 1e-6) continue;
      const t = (y - o.y) / d.y;
      if (t <= 0 || t >= bt) continue;
      const x = o.x + d.x * t, z = o.z + d.z * t;
      if (Math.abs(x - this.cx(b.col(i))) <= 0.5 && Math.abs(z - this.cz(b.row(i))) <= 0.5) { bt = t; best = i; }
    }
    return best;
  }

  /** Game pixels of a point above tile `i`. */
  screen(i: number, y = 0): { x: number; y: number } {
    const o = this.world.toScreen(this.posOf(i, this.groundY(i) + y));
    return { x: o.x, y: o.y };
  }

  /** Game pixels of trekker `id` right now (for popups). */
  walkerScreen(id: number): { x: number; y: number } | null {
    const v = this.walkers[id];
    if (!v || !v.fig.root.visible) return null;
    const p = v.fig.root.position.clone();
    p.y += 0.8;
    const o = this.world.toScreen(p);
    return { x: o.x, y: o.y };
  }

  // ---------------------------------------------------------------- per frame

  /** `k`: how far through the current step the rules are (0..1); `fast`: the speed (1 or FAST). */
  sync(dt: number, k = 1, fast = 1): void {
    this.time += dt;
    const T = this.time;
    this.camera(dt);
    if (!this.sim) return;
    this.syncWalkers(dt, k, fast);
    // helpers pop in
    for (const v of this.pieces.values()) {
      if (v.t < 1) { v.t = Math.min(1, v.t + dt / 0.32); v.g.scale.setScalar(Math.max(0.01, easeOutBack(v.t))); }
    }
    // the level's things
    for (const t of this.things) {
      t.mixer?.update(dt);
      if (t.spin && !t.gone) { t.obj.rotation.y = T * 2.2 + t.i; t.obj.position.y = t.baseY + 0.08 + Math.sin(T * 3 + t.i) * 0.06; }
      if (t.kind === 'saw') t.obj.children[0].rotation.z = -T * 8;
      if (t.gone && (t.spin || t.kind === 'lock') && t.t !== undefined && t.t < 1) {
        t.t = Math.min(1, t.t + dt / 0.45);
        t.obj.position.y = t.baseY + t.t * 1.1;
        t.obj.scale.setScalar(Math.max(0.01, (t.kind === 'star' ? 1.2 : 1) * (1 - t.t) * 1.3));
        if (t.t >= 1) t.obj.visible = false;
      }
      if (t.kind === 'gate') {
        const goal = t.gone ? t.baseY - 1.05 : t.baseY;
        t.obj.position.y += (goal - t.obj.position.y) * Math.min(1, dt * 6);
      }
    }
    for (const v of this.movers) {
      v.x += (v.tx - v.x) * Math.min(1, dt * 5); v.y += (v.ty - v.y) * Math.min(1, dt * 5); v.z += (v.tz - v.z) * Math.min(1, dt * 5);
      v.obj.position.set(v.x, v.y, v.z);
      v.obj.visible = v.shown || Math.abs(v.ty - v.y) > 0.05;
    }
    // the guide
    if (this.guide) {
      if (!this.guide.busy && Math.random() < dt * 0.05) this.guide.act('interact-right');
      this.guide.update(dt);
    }
    // clouds circle slowly, snow falls
    for (const c of this.clouds) {
      c.a += dt * c.sp;
      c.obj.position.set(Math.cos(c.a) * c.r, c.y + Math.sin(T * 0.4 + c.r) * 0.2, Math.sin(c.a) * c.r);
    }
    if (this.snow) {
      const I = this.snow;
      I.begin();
      const b = this.sim.b;
      for (const p of this.snowPs) {
        p.y -= dt * p.s;
        if (p.y < -3) { p.y = 7; p.x = (Math.random() - 0.5) * (b.cols + 6); p.z = (Math.random() - 0.5) * (b.rows + 6); }
        I.put(p.x + Math.sin(T + p.ph) * 0.3, p.y, p.z, this.yaw, 1);
      }
      I.end();
    }
    this.fx.update(dt);
    this.glowMat.opacity = 0.18 + 0.1 * Math.sin(T * 4);
    this.cursor.scale.setScalar(1 + 0.03 * Math.sin(T * 6));
    if (this.ghost) this.ghost.position.y = this.groundY(this.ghostAt()) + 0.04 + 0.05 * Math.sin(T * 4);
    if (this.marker.visible) this.marker.scale.setScalar(0.78 + 0.06 * Math.sin(T * 5));
  }

  private ghostAt(): number { return Number(this.ghostSig.split('|')[1] ?? 0); }

  /** The renderer's numbers this frame (test hooks). */
  stats(): { calls: number; triangles: number; geometries: number; textures: number } {
    const r = this.world.renderer.info;
    return { calls: r.render.calls, triangles: r.render.triangles, geometries: r.memory.geometries, textures: r.memory.textures };
  }

  /** Busy enough for the store art: anything moving. */
  get busy(): number { return this.fx.count + this.walkers.filter((w) => w.fig.root.visible).length * 10; }
}

/** The way a grid direction faces as a turn about y (east = 0). */
export function dirRot(d: Dir): number { return [Math.PI / 2, 0, -Math.PI / 2, Math.PI][d]; }

function canvasTex(draw: (c: CanvasRenderingContext2D, s: number) => void, s = 128): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  draw(cv.getContext('2d')!, s);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Two little footprints (pointing +x after the decal's turn). */
function footTexture(c: CanvasRenderingContext2D, s: number): void {
  const u = s / 100;
  c.fillStyle = 'rgba(255,255,255,0.92)';
  c.strokeStyle = 'rgba(40,26,80,0.9)';
  c.lineWidth = 5 * u;
  const foot = (x: number, y: number) => {
    c.beginPath(); c.ellipse(x, y, 22 * u, 13 * u, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(x + 25 * u, y - 9 * u + k * 9 * u, 5 * u, 0, Math.PI * 2); c.fill(); c.stroke(); }
  };
  foot(38 * u, 50 * u);
}

/** An arrow painted on the ground (points +x after the decal's turn). */
function arrowDecal(c: CanvasRenderingContext2D, s: number, color: string): void {
  const u = s / 100;
  c.beginPath();
  c.moveTo(14 * u, 40 * u); c.lineTo(56 * u, 40 * u); c.lineTo(56 * u, 22 * u); c.lineTo(90 * u, 50 * u);
  c.lineTo(56 * u, 78 * u); c.lineTo(56 * u, 60 * u); c.lineTo(14 * u, 60 * u); c.closePath();
  c.fillStyle = color; c.fill();
  c.lineWidth = 6 * u; c.strokeStyle = 'rgba(42,26,74,0.85)'; c.lineJoin = 'round'; c.stroke();
}

/** The marker at the end of the footprints: a heart (home), a bubble, a loop. */
function markerTexture(c: CanvasRenderingContext2D, s: number, kind: 'home' | 'bubble' | 'loop'): void {
  const u = s / 100;
  c.save();
  c.shadowColor = 'rgba(30,10,60,0.5)'; c.shadowBlur = 8 * u;
  c.fillStyle = kind === 'home' ? '#5ad86a' : kind === 'bubble' ? '#ff9a4a' : '#6aa8ff';
  c.beginPath(); c.arc(50 * u, 50 * u, 40 * u, 0, Math.PI * 2); c.fill();
  c.restore();
  c.lineWidth = 6 * u; c.strokeStyle = '#2a1a4a'; c.beginPath(); c.arc(50 * u, 50 * u, 40 * u, 0, Math.PI * 2); c.stroke();
  c.fillStyle = '#ffffff'; c.strokeStyle = '#ffffff'; c.lineCap = 'round'; c.lineJoin = 'round';
  if (kind === 'home') {
    // a little house
    c.beginPath(); c.moveTo(28 * u, 50 * u); c.lineTo(50 * u, 28 * u); c.lineTo(72 * u, 50 * u); c.lineTo(66 * u, 50 * u); c.lineTo(66 * u, 72 * u); c.lineTo(34 * u, 72 * u); c.lineTo(34 * u, 50 * u); c.closePath(); c.fill();
    c.fillStyle = '#5ad86a'; c.fillRect(45 * u, 56 * u, 10 * u, 16 * u);
  } else if (kind === 'bubble') {
    c.lineWidth = 6 * u; c.beginPath(); c.arc(50 * u, 50 * u, 20 * u, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(43 * u, 43 * u, 5 * u, 0, Math.PI * 2); c.fill();
  } else {
    c.lineWidth = 7 * u; c.beginPath(); c.arc(50 * u, 50 * u, 20 * u, -0.3, Math.PI * 1.55); c.stroke();
    c.beginPath(); c.moveTo(66 * u, 30 * u); c.lineTo(72 * u, 46 * u); c.lineTo(56 * u, 44 * u); c.closePath(); c.fill();
  }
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
  const sh = new THREE.Shape();
  const h = size / 2;
  sh.moveTo(-h, -h); sh.lineTo(h, -h); sh.lineTo(h, h); sh.lineTo(-h, h); sh.lineTo(-h, -h);
  const hole = new THREE.Path();
  const k = h - w;
  hole.moveTo(-k, -k); hole.lineTo(-k, k); hole.lineTo(k, k); hole.lineTo(k, -k); hole.lineTo(-k, -k);
  sh.holes.push(hole);
  return new THREE.ShapeGeometry(sh);
}

const easeOutBack = (t: number): number => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
function hash(n: number): number { const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
void parts;
