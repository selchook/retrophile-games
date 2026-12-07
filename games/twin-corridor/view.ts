// The 3D look of Twin Corridor: soft pastel rooms of rounded tiles under a warm sky light, a
// pair of rigged Kenney Mini Characters (their own clips: idle, walk, holding-both to push,
// interact-right to work a lever or mirror, emote-yes to cheer), Kenney crates, levers and jewels,
// and glowing doors, gates, plates, mirrors and light beams drawn from simple shapes.
//
// Everything a room draws comes from one `Kit` per scene: shared geometries, materials and
// textures that are freed with the scene (World3D frees what is still in its scene; the kit frees
// the rest), so restarts leave nothing behind on the GPU. A room taken out mid-round only frees its
// own instance buffers.
import { THREE, model, modelClips } from '@core/three';
import { K, derive, next, type Dir, type Room, type State, type Derived } from './sim';

export const PEACH = 0xffa77a;
export const MINT = 0x5fd6b0;
export const TWIN_COLORS = [PEACH, MINT] as const;
export const SKY = 0xc9d3ef;
const FLOOR_A = 0xf3eadb, FLOOR_B = 0xe9dfcc, BASE = 0xb9a9cf;
const WALL = 0xb4a6d8, WALL_TOP = 0xe0d8f5;
const CHAN = [0xf4b66a, 0x8ea6ff];
const ROSE = 0xf49ab8, TEAL = 0x5fcfc2;
const CRYSTAL = 0xc7a6ff, XDOOR = 0xb99cf0, BEAM = 0xfff1a8, EXIT = 0x8fe6c4;

/** Height of the back wall, inner walls and the near (bottom) wall. */
const WALL_H = 0.9, INNER_H = 0.6, NEAR_H = 0.28;
const DOOR_H = 0.78;
const BEAM_Y = 0.42;
/** Seconds for one step (and for a pushed crate's slide). */
export const STEP_TIME = 0.17;

// ------------------------------------------------------------------ shared resources

/** Shared geometries, materials and textures for one scene; freed with it. */
export class Kit {
  private owned: { dispose(): void }[] = [];
  readonly box: THREE.BoxGeometry;
  readonly tile: THREE.BoxGeometry;
  readonly panel: THREE.BoxGeometry;
  readonly disc: THREE.CylinderGeometry;
  readonly pillar: THREE.CylinderGeometry;
  readonly sphere: THREE.SphereGeometry;
  readonly beam: THREE.CylinderGeometry;
  readonly ring: THREE.RingGeometry;
  readonly glass: THREE.BoxGeometry;
  readonly plane: THREE.PlaneGeometry;
  readonly octa: THREE.OctahedronGeometry;
  readonly glowTex: THREE.Texture;
  readonly m: Record<string, THREE.Material> = {};
  readonly sprite: Record<string, THREE.SpriteMaterial> = {};
  /** One matte material for the characters (they share the kit's colour map). */
  private skin: THREE.MeshLambertMaterial | null = null;

  constructor() {
    const own = <T extends { dispose(): void }>(x: T): T => { this.owned.push(x); return x; };
    this.box = own(new THREE.BoxGeometry(1, 1, 1));
    this.tile = own(new THREE.BoxGeometry(0.94, 0.12, 0.94));
    this.panel = own(new THREE.BoxGeometry(0.9, DOOR_H, 0.14));
    this.disc = own(new THREE.CylinderGeometry(0.33, 0.36, 0.06, 28));
    this.pillar = own(new THREE.CylinderGeometry(0.2, 0.24, 1, 16));
    this.sphere = own(new THREE.SphereGeometry(0.5, 18, 12));
    this.beam = own(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true));
    this.ring = own(new THREE.RingGeometry(0.3, 0.42, 36));
    this.glass = own(new THREE.BoxGeometry(0.78, 0.56, 0.06));
    this.plane = own(new THREE.PlaneGeometry(0.7, 0.7));
    this.octa = own(new THREE.OctahedronGeometry(0.09, 0));
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    this.glowTex = own(new THREE.CanvasTexture(c));
    this.glowTex.colorSpace = THREE.SRGBColorSpace;
    const lam = (color: number, o: THREE.MeshLambertMaterialParameters = {}) => own(new THREE.MeshLambertMaterial({ color, ...o }));
    Object.assign(this.m, {
      floor: lam(0xffffff),
      base: lam(BASE),
      wall: lam(WALL),
      wallTop: lam(WALL_TOP),
      exit: lam(EXIT, { emissive: EXIT, emissiveIntensity: 0.45 }),
      arch: lam(0xf6f0ff),
      plate0: lam(CHAN[0], { emissive: CHAN[0], emissiveIntensity: 0.05 }),
      plate1: lam(CHAN[1], { emissive: CHAN[1], emissiveIntensity: 0.05 }),
      door0: lam(CHAN[0], { transparent: true, opacity: 0.88, emissive: CHAN[0], emissiveIntensity: 0.18 }),
      door1: lam(CHAN[1], { transparent: true, opacity: 0.88, emissive: CHAN[1], emissiveIntensity: 0.18 }),
      rose: lam(ROSE, { transparent: true, opacity: 0.82, emissive: ROSE, emissiveIntensity: 0.25 }),
      teal: lam(TEAL, { transparent: true, opacity: 0.82, emissive: TEAL, emissiveIntensity: 0.25 }),
      xdoor: lam(XDOOR, { transparent: true, opacity: 0.85, emissive: XDOOR, emissiveIntensity: 0.3 }),
      frame: lam(0xfaf6ff),
      emitter: lam(0x8a7bb8),
      lens: own(new THREE.MeshBasicMaterial({ color: BEAM })),
      mirrorBase: lam(0x9d92c4),
      glass: own(new THREE.MeshPhongMaterial({ color: 0xdff4ff, emissive: 0x6c8fb8, emissiveIntensity: 0.35, specular: 0xffffff, shininess: 90 })),
      crystal: own(new THREE.MeshPhongMaterial({ color: CRYSTAL, emissive: CRYSTAL, emissiveIntensity: 0.15, specular: 0xffffff, shininess: 70, flatShading: true })),
      crystalLit: own(new THREE.MeshPhongMaterial({ color: 0xfff6d0, emissive: 0xffd86b, emissiveIntensity: 0.9, specular: 0xffffff, shininess: 70, flatShading: true })),
      pedestal: lam(0xe7defa),
      beamCore: own(new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.95, depthWrite: false })),
      beamGlow: own(new THREE.MeshBasicMaterial({ color: BEAM, transparent: true, opacity: 0.3, depthWrite: false })),
      lampRose: lam(ROSE, { emissive: ROSE, emissiveIntensity: 0.7 }),
      lampTeal: lam(TEAL, { emissive: TEAL, emissiveIntensity: 0.7 }),
      ring0: own(new THREE.MeshBasicMaterial({ color: PEACH, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide })),
      ring1: own(new THREE.MeshBasicMaterial({ color: MINT, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide })),
      marker0: lam(PEACH, { emissive: PEACH, emissiveIntensity: 0.6 }),
      marker1: lam(MINT, { emissive: MINT, emissiveIntensity: 0.6 }),
      shadow: own(new THREE.MeshBasicMaterial({ map: this.blob(), transparent: true, depthWrite: false })),
    });
    const spr = (color: number, additive = true) => own(new THREE.SpriteMaterial({
      map: this.glowTex, color, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    }));
    Object.assign(this.sprite, {
      gold: spr(0xffe7a0), white: spr(0xffffff), mint: spr(EXIT), lilac: spr(CRYSTAL), dust: spr(0xd8c8ae, false),
      peach: spr(PEACH), rose: spr(ROSE), teal: spr(TEAL),
    });
  }

  private blob(): THREE.Texture {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(40,30,70,0.45)');
    gr.addColorStop(1, 'rgba(40,30,70,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    this.owned.push(t);
    return t;
  }

  skinOf(src: THREE.Material): THREE.MeshLambertMaterial {
    if (!this.skin) {
      const map = (src as THREE.MeshStandardMaterial).map ?? null;
      if (map) map.colorSpace = THREE.SRGBColorSpace;
      this.skin = new THREE.MeshLambertMaterial({ map, color: 0xffffff });
      this.owned.push(this.skin);
    }
    return this.skin;
  }

  /** A kit model whose materials are swapped for matte copies kept here (they render flat otherwise). */
  kitModel(key: string, tint?: Record<string, number>): THREE.Object3D {
    const obj = model(key);
    obj.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const swap = (mat: THREE.Material) => {
        const name = `${key}:${mat.name}`;
        let m = this.m[name];
        if (!m) {
          const src = mat as THREE.MeshStandardMaterial;
          m = new THREE.MeshLambertMaterial({ color: tint?.[mat.name] ?? src.color?.getHex() ?? 0xffffff, map: src.map ?? null });
          this.owned.push(m);
          this.m[name] = m;
        }
        return m;
      };
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
    });
    return obj;
  }

  dispose(): void {
    for (const o of this.owned) o.dispose();
    this.owned = [];
  }
}

// ------------------------------------------------------------------ effects

interface Particle { s: THREE.Sprite; v: THREE.Vector3; life: number; max: number; size: number; grow: number; gravity: number }

/** Pooled glow sprites: sparkles, chime bursts, dust puffs. */
export class Fx {
  private pool: THREE.Sprite[] = [];
  private live: Particle[] = [];
  constructor(private kit: Kit, private parent: THREE.Object3D) {}

  private take(mat: THREE.SpriteMaterial): THREE.Sprite {
    const s = this.pool.pop() ?? new THREE.Sprite(mat);
    s.material = mat;
    s.visible = true;
    this.parent.add(s);
    return s;
  }

  burst(at: THREE.Vector3, kind: string, n: number, o: { speed?: number; up?: number; size?: number; life?: number; gravity?: number; grow?: number; spread?: number } = {}): void {
    const mat = this.kit.sprite[kind] ?? this.kit.sprite.gold;
    for (let i = 0; i < n; i++) {
      const s = this.take(mat);
      const a = Math.random() * Math.PI * 2, sp = (o.speed ?? 1.2) * (0.4 + Math.random() * 0.8);
      const spread = o.spread ?? 0.15;
      s.position.set(at.x + (Math.random() - 0.5) * spread, at.y + (Math.random() - 0.5) * spread, at.z + (Math.random() - 0.5) * spread);
      const size = (o.size ?? 0.22) * (0.6 + Math.random() * 0.7);
      s.scale.setScalar(size);
      const life = (o.life ?? 0.9) * (0.7 + Math.random() * 0.6);
      this.live.push({ s, v: new THREE.Vector3(Math.cos(a) * sp, (o.up ?? 1.4) * (0.5 + Math.random()), Math.sin(a) * sp), life, max: life, size, grow: o.grow ?? 0, gravity: o.gravity ?? 1.2 });
    }
  }

  update(dt: number): void {
    this.live = this.live.filter((p) => {
      p.life -= dt;
      if (p.life <= 0) {
        p.s.visible = false;
        this.parent.remove(p.s);
        this.pool.push(p.s);
        return false;
      }
      p.v.y -= p.gravity * dt;
      p.v.multiplyScalar(1 - dt * 1.6);
      p.s.position.addScaledVector(p.v, dt);
      const k = p.life / p.max;
      p.s.scale.setScalar(p.size * (1 + p.grow * (1 - k)));
      p.s.material.opacity = Math.min(1, k * 1.6);
      return true;
    });
  }
}

// ------------------------------------------------------------------ twins

type Clip = 'idle' | 'walk' | 'holding-both' | 'interact-right' | 'emote-yes' | 'jump';
const ONCE = new Set<Clip>(['interact-right', 'emote-yes', 'jump']);
const YAW: Record<Dir, number> = { 0: Math.PI, 1: Math.PI / 2, 2: 0, 3: -Math.PI / 2 };

/** One twin: a Mini Character with its own clips, a soft shadow and a ring in its colour. */
export class Twin {
  readonly root = new THREE.Group();
  private body = new THREE.Group();
  private mixer: THREE.AnimationMixer;
  private actions = new Map<Clip, THREE.AnimationAction>();
  private current: THREE.AnimationAction | null = null;
  private clip: Clip | '' = '';
  private ring: THREE.Mesh;
  private marker: THREE.Mesh;
  private from = new THREE.Vector3();
  private to = new THREE.Vector3();
  private t = 1;
  private dur = STEP_TIME;
  private pushing = false;
  private yaw = 0;
  private yawTarget = 0;
  private hop = 0;
  private drop = 0;
  private busyFor = 0;
  /** Seconds of the walk clip per step, so one step is half a walk loop. */
  private walkScale = 1;
  active = false;
  private pulse = 0;

  constructor(private kit: Kit, key: string, readonly index: 0 | 1) {
    const obj = model(key, { shadows: true });
    obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.material = kit.skinOf(m.material as THREE.Material);
        m.frustumCulled = false;
      }
    });
    obj.scale.setScalar(1.28);
    this.body.add(obj);
    this.mixer = new THREE.AnimationMixer(obj);
    for (const c of modelClips(key)) {
      const a = this.mixer.clipAction(c);
      if (ONCE.has(c.name as Clip)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions.set(c.name as Clip, a);
    }
    const walk = this.actions.get('walk');
    if (walk) this.walkScale = walk.getClip().duration / (STEP_TIME * 2.2);
    const shadow = new THREE.Mesh(kit.plane, kit.m.shadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.012;
    this.ring = new THREE.Mesh(kit.ring, kit.m[`ring${index}`]);
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.02;
    this.marker = new THREE.Mesh(kit.octa, kit.m[`marker${index}`]);
    this.marker.position.y = 1.12;
    this.marker.castShadow = false;
    this.root.add(shadow, this.ring, this.body, this.marker);
    this.play('idle', 0);
  }

  private play(clip: Clip, fade = 0.15, speed = 1): void {
    const a = this.actions.get(clip);
    if (!a) return;
    a.timeScale = speed;
    if (this.clip === clip && !ONCE.has(clip)) return;
    a.reset().play();
    if (this.current && this.current !== a) this.current.crossFadeTo(a, fade, false);
    this.current = a;
    this.clip = clip;
  }

  place(p: THREE.Vector3, face: Dir): void {
    this.root.position.copy(p);
    this.from.copy(p);
    this.to.copy(p);
    this.t = 1;
    this.yaw = this.yawTarget = YAW[face];
    this.body.rotation.y = this.yaw;
  }

  /** Steps (or pushes) to `p`, facing `face`. */
  walk(p: THREE.Vector3, face: Dir, push: boolean): void {
    this.from.copy(this.root.position);
    this.to.copy(p);
    this.t = 0;
    this.dur = STEP_TIME;
    this.pushing = push;
    this.turn(face);
    this.play(push ? 'holding-both' : 'walk', 0.08, push ? 1.2 : this.walkScale);
  }

  /** Slides back to `p` (undo, reset) without walking. */
  slide(p: THREE.Vector3, face: Dir): void {
    this.from.copy(this.root.position);
    this.to.copy(p);
    this.t = 0;
    this.dur = 0.22;
    this.pushing = false;
    this.turn(face);
  }

  turn(face: Dir): void {
    this.yawTarget = YAW[face];
  }

  /** A little lean towards a wall: the twin cannot go there. */
  bump(face: Dir): void {
    this.turn(face);
    this.hop = 0.001;
  }

  interact(): void {
    this.play('interact-right', 0.08, 1.6);
    this.busyFor = 0.45;
  }

  cheer(): void {
    this.play('emote-yes', 0.15);
    this.busyFor = 1.4;
  }

  /** Drops in from above (a new room). */
  dropIn(p: THREE.Vector3, face: Dir, delay = 0): void {
    this.place(p, face);
    this.drop = 1.1 + delay * 3;
    this.root.visible = true;
  }

  get moving(): boolean { return this.t < 1; }

  update(dt: number): void {
    if (this.t < 1) {
      this.t = Math.min(1, this.t + dt / this.dur);
      const e = this.t < 0.5 ? 2 * this.t * this.t : 1 - Math.pow(-2 * this.t + 2, 2) / 2;
      this.root.position.lerpVectors(this.from, this.to, e);
      this.body.position.y = this.pushing ? 0 : Math.sin(this.t * Math.PI) * 0.05;
      if (this.t >= 1) {
        this.body.position.y = 0;
        if (this.busyFor <= 0) this.play('idle', 0.2);
      }
    }
    if (this.drop > 0) {
      this.drop = Math.max(0, this.drop - dt * 3.2);
      this.body.position.y = Math.min(1.2, this.drop * this.drop);
    }
    if (this.busyFor > 0) {
      this.busyFor -= dt;
      if (this.busyFor <= 0 && this.t >= 1) this.play('idle', 0.25);
    }
    // turn the short way round
    let d = this.yawTarget - this.yaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.yaw += d * Math.min(1, dt * 16);
    this.body.rotation.y = this.yaw;
    if (this.hop > 0) {
      this.hop += dt;
      const k = Math.sin(Math.min(1, this.hop / 0.18) * Math.PI);
      this.body.position.z = Math.cos(this.yaw) * k * 0.07;
      this.body.position.x = Math.sin(this.yaw) * k * 0.07;
      if (this.hop > 0.18) { this.hop = 0; this.body.position.x = this.body.position.z = 0; }
    }
    this.pulse += dt;
    const ringK = this.active ? 1 + Math.sin(this.pulse * 4) * 0.08 : 0.85;
    this.ring.scale.setScalar(ringK);
    (this.ring.material as THREE.MeshBasicMaterial).opacity = 0.85;
    this.marker.visible = this.active;
    this.marker.position.y = 1.12 + Math.sin(this.pulse * 3) * 0.04;
    this.marker.rotation.y += dt * 1.5;
    this.mixer.update(dt);
  }

}

// ------------------------------------------------------------------ a room

interface Anim { obj: THREE.Object3D; target: number; speed: number; prop: 'y' | 'ry' | 'rx' }

/** One room of the corridor, built from its grid at an origin in the world. */
export class RoomView {
  readonly group = new THREE.Group();
  private moving: { obj: THREE.Object3D; from: THREE.Vector3; to: THREE.Vector3; t: number }[] = [];
  private anims = new Map<number, Anim>();
  private plates = new Map<number, THREE.Mesh>();
  private exits = new Map<number, THREE.Mesh>();
  private crystals = new Map<number, { mesh: THREE.Object3D; glow: THREE.Sprite }>();
  private lamps: THREE.Mesh[] = [];
  private blockObjs: THREE.Object3D[] = [];
  private beamMeshes: THREE.Mesh[] = [];
  private instanced: THREE.InstancedMesh[] = [];
  private lastBeams = '';
  private clock = 0;
  readonly fx: Fx;
  private lit = new Set<number>();
  private mirShown = new Map<number, number>();

  constructor(private kit: Kit, readonly room: Room, readonly index: number, readonly origin: THREE.Vector3, state: State) {
    this.group.position.copy(origin);
    this.fx = new Fx(kit, this.group);
    this.build(state);
    this.apply(state, derive(room, state), true);
  }

  /** Local position of a cell's floor centre. */
  local(i: number, y = 0): THREE.Vector3 {
    const r = Math.floor(i / this.room.w), c = i % this.room.w;
    return new THREE.Vector3(c - (this.room.w - 1) / 2, y, r - (this.room.h - 1) / 2);
  }

  /** World position of a cell's floor centre. */
  world(i: number, y = 0): THREE.Vector3 {
    return this.local(i, y).add(this.origin);
  }

  private isWallLike(i: number): boolean {
    if (i < 0) return true;
    const k = this.room.kind[i];
    return k === K.Wall || k === K.Void;
  }

  private build(state: State): void {
    const { room, kit } = this;
    const n = room.w * room.h;
    // the slab under the room, then floor tiles and walls as two instanced meshes each
    const slab = new THREE.Mesh(kit.box, kit.m.base);
    slab.scale.set(room.w + 0.2, 0.5, room.h + 0.2);
    slab.position.y = -0.37;
    slab.receiveShadow = true;
    this.group.add(slab);
    const floorCells: number[] = [], wallCells: number[] = [];
    for (let i = 0; i < n; i++) {
      const k = room.kind[i];
      if (k === K.Void) continue;
      if (k === K.Wall) wallCells.push(i); else floorCells.push(i);
    }
    const m4 = new THREE.Matrix4();
    const floors = new THREE.InstancedMesh(kit.tile, kit.m.floor, floorCells.length);
    const col = new THREE.Color();
    floorCells.forEach((i, k) => {
      const p = this.local(i, -0.06);
      m4.makeTranslation(p.x, p.y, p.z);
      floors.setMatrixAt(k, m4);
      const r = Math.floor(i / room.w), c = i % room.w;
      floors.setColorAt(k, col.setHex((r + c) % 2 ? FLOOR_B : FLOOR_A));
    });
    floors.receiveShadow = true;
    this.addInstanced(floors);
    const walls = new THREE.InstancedMesh(kit.box, kit.m.wall, wallCells.length);
    const caps = new THREE.InstancedMesh(kit.box, kit.m.wallTop, wallCells.length);
    const s = new THREE.Matrix4();
    wallCells.forEach((i, k) => {
      const r = Math.floor(i / room.w);
      const hgt = r === room.h - 1 ? NEAR_H : r === 0 ? WALL_H : INNER_H;
      const p = this.local(i, hgt / 2);
      m4.makeTranslation(p.x, p.y, p.z).multiply(s.makeScale(1, hgt, 1));
      walls.setMatrixAt(k, m4);
      m4.makeTranslation(p.x, hgt + 0.025, p.z).multiply(s.makeScale(1.0, 0.05, 1.0));
      caps.setMatrixAt(k, m4);
    });
    walls.castShadow = walls.receiveShadow = true;
    caps.receiveShadow = true;
    this.addInstanced(walls);
    this.addInstanced(caps);

    for (let i = 0; i < n; i++) {
      const k = room.kind[i];
      const p = this.local(i);
      if (k === K.Exit) {
        const pad = new THREE.Mesh(kit.tile, kit.m.exit);
        pad.position.set(p.x, 0.005, p.z);
        pad.scale.set(0.92, 0.2, 0.92);
        this.group.add(pad);
        this.exits.set(i, pad);
      } else if (k === K.Plate) {
        const plate = new THREE.Mesh(kit.disc, kit.m[`plate${room.chan[i]}`]);
        plate.position.set(p.x, 0.03, p.z);
        plate.receiveShadow = true;
        this.group.add(plate);
        this.plates.set(i, plate);
      } else if (k === K.Door || k === K.Rose || k === K.Teal || k === K.XDoor) {
        const mat = k === K.Door ? kit.m[`door${room.chan[i]}`] : k === K.Rose ? kit.m.rose : k === K.Teal ? kit.m.teal : kit.m.xdoor;
        const panel = new THREE.Mesh(kit.panel, mat);
        const across = this.isWallLike(next(room, i, 1)) || this.isWallLike(next(room, i, 3));
        panel.rotation.y = across ? 0 : Math.PI / 2;
        panel.position.set(p.x, DOOR_H / 2, p.z);
        panel.castShadow = true;
        this.group.add(panel);
        this.anims.set(i, { obj: panel, target: DOOR_H / 2, speed: 7, prop: 'y' });
        // a slot in the floor the panel sinks into
        const slot = new THREE.Mesh(kit.box, kit.m.frame);
        slot.scale.set(across ? 0.98 : 0.2, 0.03, across ? 0.2 : 0.98);
        slot.position.set(p.x, 0.005, p.z);
        this.group.add(slot);
      } else if (k === K.Lever) {
        const lever = kit.kitModel('lever');
        lever.scale.setScalar(1.25);
        lever.position.set(p.x, 0, p.z);
        lever.rotation.y = Math.PI / 2;
        this.group.add(lever);
        const handle = lever.getObjectByName('handle');
        if (handle) this.anims.set(i, { obj: handle, target: 0, speed: 10, prop: 'rx' });
        const lamp = new THREE.Mesh(kit.sphere, kit.m.lampRose);
        lamp.scale.setScalar(0.16);
        lamp.position.set(p.x, 0.92, p.z);
        this.group.add(lamp);
        this.lamps.push(lamp);
      } else if (k === K.Emitter) {
        const base = new THREE.Mesh(kit.box, kit.m.emitter);
        base.scale.set(0.56, 0.6, 0.56);
        base.position.set(p.x, 0.3, p.z);
        base.castShadow = true;
        const lens = new THREE.Mesh(kit.sphere, kit.m.lens);
        const d = room.emitDir.get(i)!;
        lens.scale.setScalar(0.24);
        lens.position.set(p.x + [0, 1, 0, -1][d] * 0.28, BEAM_Y, p.z + [-1, 0, 1, 0][d] * 0.28);
        const glow = new THREE.Sprite(kit.sprite.gold);
        glow.scale.setScalar(0.9);
        glow.position.copy(lens.position);
        this.group.add(base, lens, glow);
      } else if (k === K.Mirror) {
        const g = new THREE.Group();
        g.position.set(p.x, 0, p.z);
        const base = new THREE.Mesh(kit.pillar, kit.m.mirrorBase);
        base.scale.set(1.3, 0.14, 1.3);
        base.position.y = 0.07;
        const glass = new THREE.Mesh(kit.glass, kit.m.glass);
        glass.position.y = 0.44;
        glass.castShadow = true;
        const rim = new THREE.Mesh(kit.box, kit.m.frame);
        rim.scale.set(0.84, 0.05, 0.08);
        rim.position.y = 0.74;
        const turn = new THREE.Group();
        turn.add(glass, rim);
        g.add(base, turn);
        this.group.add(g);
        const slot = room.mirrorSlot.get(i)!;
        turn.rotation.y = state.mir[slot] ? -Math.PI / 4 : Math.PI / 4;
        this.mirShown.set(i, state.mir[slot]);
        this.anims.set(i, { obj: turn, target: turn.rotation.y, speed: 10, prop: 'ry' });
      } else if (k === K.Crystal) {
        const ped = new THREE.Mesh(kit.pillar, kit.m.pedestal);
        ped.scale.set(1.1, 0.3, 1.1);
        ped.position.set(p.x, 0.15, p.z);
        ped.castShadow = true;
        const gem = kit.kitModel('jewel');
        gem.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = kit.m.crystal; });
        const holder = new THREE.Group();
        holder.add(gem);
        // centre the jewel over the pedestal (its model's origin is off to one side)
        const box = new THREE.Box3().setFromObject(gem);
        gem.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
        holder.scale.setScalar(1.8);
        holder.position.set(p.x, 0.34, p.z);
        const glow = new THREE.Sprite(kit.sprite.lilac);
        glow.scale.setScalar(0.9);
        glow.position.set(p.x, 0.66, p.z);
        glow.material = kit.sprite.lilac;
        this.group.add(ped, holder, glow);
        this.crystals.set(i, { mesh: holder, glow });
      }
    }
    // the arch over the exit
    if (room.exits.length) {
      const xs = room.exits.map((i) => this.local(i));
      const minX = Math.min(...xs.map((v) => v.x)), maxX = Math.max(...xs.map((v) => v.x));
      const z = xs[0].z;
      for (const x of [minX - 0.62, maxX + 0.62]) {
        const pil = new THREE.Mesh(kit.pillar, kit.m.arch);
        pil.scale.set(0.7, 1.35, 0.7);
        pil.position.set(x, 0.67, z);
        pil.castShadow = true;
        this.group.add(pil);
      }
      const top = new THREE.Mesh(kit.box, kit.m.arch);
      top.scale.set(maxX - minX + 1.7, 0.16, 0.42);
      top.position.set((minX + maxX) / 2, 1.42, z);
      top.castShadow = true;
      this.group.add(top);
      // the walkway on to the next room
      const walk = new THREE.Mesh(kit.box, kit.m.base);
      walk.scale.set(maxX - minX + 1.2, 0.3, 2.6);
      walk.position.set((minX + maxX) / 2, -0.21, z - 1.8);
      walk.receiveShadow = true;
      this.group.add(walk);
    }
    // crates
    state.blocks.forEach((b) => {
      const crate = kit.kitModel('crate');
      const holder = new THREE.Group();
      crate.position.set(-0.25, 0, -0.25);
      holder.add(crate);
      holder.scale.setScalar(1.56);
      holder.position.copy(this.local(b));
      this.group.add(holder);
      this.blockObjs.push(holder);
    });
    this.decorate();
  }

  /** A few plants and flowers on the wall tops, the same for a room every time. */
  private decorate(): void {
    const { room } = this;
    let seed = (this.index + 1) * 7919;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const spots: number[] = [];
    for (let i = 0; i < room.kind.length; i++) {
      const r = Math.floor(i / room.w), c = i % room.w;
      if (room.kind[i] !== K.Wall) continue;
      if (r === room.h - 1) continue;
      const edge = r === 0 || c === 0 || c === room.w - 1;
      if (!edge) continue;
      spots.push(i);
    }
    const picks = ['plant', 'flowerA', 'flowerB', 'bush', 'pot'];
    const count = Math.min(spots.length, 4 + Math.floor(rnd() * 3));
    for (let k = 0; k < count; k++) {
      const i = spots.splice(Math.floor(rnd() * spots.length), 1)[0];
      const r = Math.floor(i / room.w);
      const key = picks[Math.floor(rnd() * picks.length)];
      const deco = this.kit.kitModel(key);
      const holder = new THREE.Group();
      const box = new THREE.Box3().setFromObject(deco);
      const c = box.getCenter(new THREE.Vector3());
      deco.position.set(-c.x, -box.min.y, -c.z);
      holder.add(deco);
      holder.scale.setScalar(key === 'pot' ? 1.2 : 1.6);
      holder.rotation.y = rnd() * Math.PI * 2;
      const p = this.local(i, (r === 0 ? WALL_H : INNER_H) + 0.05);
      holder.position.copy(p);
      this.group.add(holder);
    }
  }

  private addInstanced(m: THREE.InstancedMesh): void {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    this.group.add(m);
    this.instanced.push(m);
  }

  /** Sets every moving part towards a state; `instant` jumps there (a new room, undo, reset). */
  apply(s: State, d: Derived, instant = false): void {
    const { room } = this;
    for (const [i, a] of this.anims) {
      const k = room.kind[i];
      if (k === K.Door || k === K.Rose || k === K.Teal || k === K.XDoor) a.target = d.open.has(i) ? -DOOR_H / 2 - 0.02 : DOOR_H / 2;
      else if (k === K.Mirror) {
        // each turn spins the glass on by a quarter (the mirror is the same either way round)
        const v = s.mir[room.mirrorSlot.get(i)!];
        if (this.mirShown.get(i) !== v) {
          this.mirShown.set(i, v);
          a.target += Math.PI / 2;
        }
      } else if (k === K.Lever) a.target = s.col ? 0.6 : -0.6;
      if (instant) this.setProp(a, a.target);
    }
    for (const lamp of this.lamps) lamp.material = s.col ? this.kit.m.lampTeal : this.kit.m.lampRose;
    for (const [i, plate] of this.plates) {
      const on = d.pressed.has(i);
      plate.position.y = on ? 0.0 : 0.03;
      (plate.material as THREE.MeshLambertMaterial).emissiveIntensity = d.chanOn[room.chan[i]] ? 0.55 : 0.05;
    }
    for (const [i, c] of this.crystals) {
      const on = d.lit.has(i);
      c.mesh.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = on ? this.kit.m.crystalLit : this.kit.m.crystal; });
      c.glow.material = on ? this.kit.sprite.gold : this.kit.sprite.lilac;
      c.glow.scale.setScalar(on ? 1.6 : 0.9);
    }
    s.blocks.forEach((b, k) => {
      const obj = this.blockObjs[k];
      if (!obj) return;
      const to = this.local(b);
      if (instant || obj.position.distanceTo(to) > 1.5) {
        obj.position.copy(to);
      } else if (obj.position.distanceTo(to) > 0.01) {
        this.moving = this.moving.filter((m) => m.obj !== obj);
        this.moving.push({ obj, from: obj.position.clone(), to, t: 0 });
      }
    });
    this.drawBeams(d);
    this.lit = new Set(d.lit);
  }

  /** Cells of crystals newly lit (for the chime), compared with the last apply. */
  litNow(d: Derived): number[] {
    return [...d.lit].filter((c) => !this.lit.has(c));
  }

  private setProp(a: Anim, v: number): void {
    if (a.prop === 'y') a.obj.position.y = v;
    else if (a.prop === 'rx') a.obj.rotation.x = v;
    else a.obj.rotation.y = v;
  }

  private drawBeams(d: Derived): void {
    const key = d.beams.map((b) => b.cells.join(',') + ':' + b.end).join('|');
    if (key === this.lastBeams) return;
    this.lastBeams = key;
    for (const m of this.beamMeshes) m.visible = false;
    let used = 0;
    const seg = (a: THREE.Vector3, b: THREE.Vector3) => {
      for (const [mat, r] of [[this.kit.m.beamCore, 0.05], [this.kit.m.beamGlow, 0.13]] as const) {
        let m = this.beamMeshes[used];
        if (!m) {
          m = new THREE.Mesh(this.kit.beam, mat);
          m.renderOrder = 5;
          this.beamMeshes.push(m);
          this.group.add(m);
        }
        m.material = mat;
        used++;
        const len = a.distanceTo(b);
        m.visible = len > 0.01;
        m.position.copy(a).add(b).multiplyScalar(0.5);
        m.scale.set(r, len, r);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      }
    };
    let k = 0;
    for (const [e, d0] of this.room.emitDir) {
      const beam = d.beams[k++];
      if (!beam) continue;
      let from = this.local(e, BEAM_Y);
      from.x += [0, 1, 0, -1][d0] * 0.3;
      from.z += [-1, 0, 1, 0][d0] * 0.3;
      for (const c of beam.cells) {
        if (this.room.kind[c] === K.Mirror) {
          const at = this.local(c, BEAM_Y);
          seg(from, at);
          from = at;
        }
      }
      let end: THREE.Vector3;
      if (this.room.kind[beam.end] === K.Crystal) end = this.local(beam.end, BEAM_Y + 0.1);
      else {
        end = this.local(beam.end, BEAM_Y);
        end.x += [0, 1, 0, -1][beam.endDir] * 0.47;
        end.z += [-1, 0, 1, 0][beam.endDir] * 0.47;
      }
      seg(from, end);
    }
  }

  update(dt: number): void {
    this.clock += dt;
    for (const a of this.anims.values()) {
      const cur = a.prop === 'y' ? a.obj.position.y : a.prop === 'rx' ? a.obj.rotation.x : a.obj.rotation.y;
      const v = cur + (a.target - cur) * Math.min(1, dt * a.speed);
      this.setProp(a, Math.abs(a.target - v) < 0.002 ? a.target : v);
    }
    this.moving = this.moving.filter((m) => {
      m.t = Math.min(1, m.t + dt / STEP_TIME);
      const e = m.t < 0.5 ? 2 * m.t * m.t : 1 - Math.pow(-2 * m.t + 2, 2) / 2;
      m.obj.position.lerpVectors(m.from, m.to, e);
      return m.t < 1;
    });
    const pulse = 0.5 + Math.sin(this.clock * 2.4) * 0.5;
    (this.kit.m.exit as THREE.MeshLambertMaterial).emissiveIntensity = 0.3 + pulse * 0.3;
    (this.kit.m.beamGlow as THREE.MeshBasicMaterial).opacity = 0.22 + pulse * 0.16;
    for (const c of this.crystals.values()) c.mesh.rotation.y += dt * 0.6;
    this.fx.update(dt);
  }

  /** Takes the room out of the world and frees its own buffers (the kit keeps the shared ones). */
  destroy(): void {
    this.group.removeFromParent();
    for (const m of this.instanced) m.dispose();
    this.instanced = [];
  }
}

/** The colour of a twin as a CSS string. */
export const twinCss = (i: 0 | 1): string => '#' + TWIN_COLORS[i].toString(16).padStart(6, '0');
