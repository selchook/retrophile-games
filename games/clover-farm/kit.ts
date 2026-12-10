// Clover Farm: the 3D models and how they are drawn. Loads the Quaternius farm buildings, animals and
// nature pack, the Kenney crop stages and the player's Mini Character; gives every flat-coloured model
// one shared matte material; merges the static scenery into a few meshes; and wraps the rigged
// animals and the farmer in an AnimationMixer that plays their own clips.
import Phaser from 'phaser';
import { asset } from '@core';
import { THREE, model, modelClips, loadModel, loadCharacter3d, loadKenney3d, playerCharacter3d } from '@core/three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AnimalKind, CropId, VisitorKind } from './defs';

export const NATURE = 'cf-nature';
export const BUILD = 'cf-build';

/** The rigged animals: model key, file, height in metres. */
export type Beast = AnimalKind | VisitorKind | 'dog' | 'donkey';
export const BEASTS: Record<Beast, { key: string; url: string; h: number }> = {
  cow: { key: 'cf-cow', url: 'quaternius/animated-animals/cow.glb', h: 1.55 },
  alpaca: { key: 'cf-alpaca', url: 'quaternius/animated-animals/alpaca.glb', h: 1.75 },
  dog: { key: 'cf-shiba', url: 'quaternius/animated-animals/shiba.glb', h: 0.72 },
  fox: { key: 'cf-fox', url: 'quaternius/animated-animals/fox.glb', h: 0.62 },
  deer: { key: 'cf-deer', url: 'quaternius/animated-animals/deer.glb', h: 1.65 },
  donkey: { key: 'cf-donkey', url: 'quaternius/animated-animals/donkey.glb', h: 1.45 },
  pig: { key: 'cf-pig', url: 'quaternius/farm-animals/pig.glb', h: 0.9 },
  sheep: { key: 'cf-sheep', url: 'quaternius/farm-animals/sheep.glb', h: 1.05 },
};

/** Kenney Nature Kit crop stages (the last of each crop is the ripe look). */
export const CROP_MODELS: Record<CropId, string[]> = {
  wheat: ['crops_wheatstagea', 'crops_wheatstageb', 'nt:Wheat'],
  carrot: ['crops_leafsstagea', 'crops_leafsstageb', 'crop_carrot'],
  corn: ['crops_cornstagea', 'crops_cornstageb', 'crops_cornstagec', 'crops_cornstaged'],
  pumpkin: ['crops_leafsstagea', 'crops_leafsstageb', 'crop_pumpkin'],
};
/** Each crop model's scale on the plot (Kenney units are small). */
export const CROP_SCALE: Record<string, number> = {
  crops_wheatstagea: 2.3, crops_wheatstageb: 2.3, 'nt:Wheat': 1.1, crops_leafsstagea: 2.3, crops_leafsstageb: 2.3,
  crop_carrot: 2.1, crops_cornstagea: 2.1, crops_cornstageb: 2.1, crops_cornstagec: 2.1, crops_cornstaged: 1.9, crop_pumpkin: 2.2,
};
const KENNEY_CROPS = [...new Set(Object.values(CROP_MODELS).flat().filter((m) => !m.startsWith('nt:')))];

export function loadKit(l: Phaser.Loader.LoaderPlugin): void {
  loadModel(l, NATURE, asset('quaternius/nature-pack/nature.glb'));
  loadModel(l, BUILD, asset('quaternius/farm-buildings/farm-buildings.glb'));
  for (const b of Object.values(BEASTS)) loadModel(l, b.key, asset(b.url));
  for (const m of KENNEY_CROPS) loadKenney3d(l, 'cf-' + m, 'nature-kit', m);
  loadCharacter3d(l);
}

// ------------------------------------------------------------------ materials

let flatMat: THREE.MeshLambertMaterial | null = null;
/** One matte, flat-shaded vertex-colour material for every Quaternius model (they have no normals). */
export function flat(): THREE.MeshLambertMaterial {
  if (!flatMat) flatMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  return flatMat;
}

/** Plain-coloured matte materials for the game's own little props, shared by colour. */
const plain = new Map<string, THREE.MeshLambertMaterial>();
export function matte(color: number, o: { flat?: boolean; emissive?: number; transparent?: boolean; opacity?: number } = {}): THREE.MeshLambertMaterial {
  const key = `${color}:${o.flat ? 1 : 0}:${o.emissive ?? 0}:${o.opacity ?? 1}`;
  let m = plain.get(key);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color, flatShading: !!o.flat, emissive: o.emissive ?? 0, transparent: !!o.transparent || (o.opacity ?? 1) < 1, opacity: o.opacity ?? 1 });
    plain.set(key, m);
  }
  return m;
}

/**
 * The world's materials are freed when the Play scene shuts down (World3D); the caches here only
 * hand the same objects out again, and three.js uploads them anew on their next render.
 */

// ------------------------------------------------------------------ geometry from the models

const _m = new THREE.Matrix4();

/** A model's meshes as one non-indexed-safe geometry with float positions and vertex colours, in the model's own space. */
function bakeGeometry(root: THREE.Object3D, keepNormals: boolean): THREE.BufferGeometry {
  root.updateMatrixWorld(true);
  const parts: THREE.BufferGeometry[] = [];
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const src = mesh.geometry;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const n = src.attributes.position.count;
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const P = src.attributes.position, C = src.attributes.color, N = src.attributes.normal;
    for (let i = 0; i < n; i++) { pos[i * 3] = P.getX(i); pos[i * 3 + 1] = P.getY(i); pos[i * 3 + 2] = P.getZ(i); }
    if (C) for (let i = 0; i < n; i++) { col[i * 3] = C.getX(i); col[i * 3 + 1] = C.getY(i); col[i * 3 + 2] = C.getZ(i); }
    else {
      // material colours (Kenney kits): per group
      const groups = src.groups.length ? src.groups : [{ start: 0, count: src.index ? src.index.count : n, materialIndex: 0 }];
      const c = new THREE.Color();
      for (const gr of groups) {
        c.copy((mats[gr.materialIndex ?? 0] as THREE.MeshStandardMaterial).color ?? c.set(0xffffff));
        for (let k = gr.start; k < gr.start + gr.count; k++) { const v = src.index ? src.index.getX(k) : k; col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b; }
      }
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (keepNormals && N) {
      const nor = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { nor[i * 3] = N.getX(i); nor[i * 3 + 1] = N.getY(i); nor[i * 3 + 2] = N.getZ(i); }
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    }
    if (src.index) g.setIndex(Array.from(src.index.array as ArrayLike<number>));
    g.applyMatrix4(mesh.matrixWorld);
    parts.push(g.index ? g : g);
  });
  const out = parts.length === 1 ? parts[0] : mergeGeometries(parts.map((p) => (p.index ? p : p)), false)!;
  for (const p of parts) if (p !== out) p.dispose();
  return out;
}

/** A direct child by name, allowing the loader's uniqueness suffix ('blades_1'). */
function kid(obj: THREE.Object3D, name: string): THREE.Object3D | undefined {
  return obj.children.find((c) => c.name === name || c.name.replace(/_\d+$/, '') === name);
}

const geoCache = new Map<string, THREE.BufferGeometry>();

/**
 * A named part as a plain geometry in its own space: 'nt:CommonTree_1' (a node of the nature pack),
 * 'fb:Barn' (a farm building; 'fb:Windmill/blades' a child), or a Kenney crop by file name.
 * Cached for the session (the loaded models' data never changes); copies are cheap.
 */
export function partGeometry(name: string): THREE.BufferGeometry {
  let g = geoCache.get(name);
  if (g) return g;
  if (name.startsWith('nt:') || name.startsWith('fb:')) {
    const root = model(name.startsWith('nt:') ? NATURE : BUILD, { shadows: false });
    const [node, child] = name.slice(3).split('/');
    const obj = root.getObjectByName(node)!;
    if (!obj) throw new Error('[clover-farm] no model ' + name);
    // (the loader makes repeated node names unique: the second windmill's 'blades' is 'blades_1')
    const sub = child ? kid(obj, child) : obj;
    if (!sub) throw new Error('[clover-farm] no part ' + name);
    // in its own space: undo the parents' transforms
    obj.position.set(0, 0, 0);
    obj.rotation.set(0, 0, 0);
    if (child) sub.position.set(0, 0, 0);
    if (!child) { const bl = kid(obj, 'blades'); if (bl) bl.removeFromParent(); }
    const holder = new THREE.Group();
    holder.add(sub);
    g = bakeGeometry(holder, false);
  } else {
    // Kenney crops: centred on their footprint, standing on y = 0
    g = bakeGeometry(model('cf-' + name, { shadows: false }), true);
    // the kit's leaves are a cool teal: warmer, grassier greens next to the Quaternius farm
    const col = g.attributes.color, c = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 };
    for (let i = 0; i < col.count; i++) {
      c.setRGB(col.getX(i), col.getY(i), col.getZ(i)).getHSL(hsl);
      if (hsl.h > 0.36 && hsl.h < 0.58 && hsl.s > 0.15) { c.setHSL(0.27, Math.min(1, hsl.s * 1.05), hsl.l * 0.95); col.setXYZ(i, c.r, c.g, c.b); }
      // and a riper orange for the pumpkin and the carrot
      else if (hsl.h > 0.02 && hsl.h < 0.13 && hsl.s > 0.3) { c.setHSL(0.065, Math.min(1, hsl.s * 1.5), hsl.l * 0.72); col.setXYZ(i, c.r, c.g, c.b); }
    }
    g.computeBoundingBox();
    const b = g.boundingBox!;
    g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  }
  g.computeBoundingBox();
  geoCache.set(name, g);
  return g;
}

/** The hub and turning axis of a windmill's sails (from the importer's node and extras). */
export function bladesPivot(name: string): { pos: THREE.Vector3; axis: 'x' | 'y' | 'z' } {
  const root = model(BUILD, { shadows: false });
  const bl = kid(root.getObjectByName(name)!, 'blades')!;
  return { pos: bl.position.clone(), axis: ((bl.userData as { axis?: 'x' | 'y' | 'z' }).axis ?? 'z') };
}

/**
 * Collects copies of parts placed in the world and merges them into one mesh (one draw call) on
 * `build()`: the static scenery. The merged geometry belongs to the world (freed with it).
 */
export class StaticBatch {
  private parts: THREE.BufferGeometry[] = [];
  add(name: string, x: number, y: number, z: number, rotY = 0, scale: number | [number, number, number] = 1): this {
    const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
    _m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0)), new THREE.Vector3(s[0], s[1], s[2]));
    const g = partGeometry(name).clone();
    if (g.attributes.normal) g.deleteAttribute('normal');
    g.applyMatrix4(_m);
    this.parts.push(g);
    return this;
  }
  /** Any geometry already in world space (with a colour attribute). */
  addGeometry(g: THREE.BufferGeometry): this { this.parts.push(g); return this; }
  build(parent: THREE.Object3D, o: { shadows?: boolean } = {}): THREE.Mesh | null {
    if (!this.parts.length) return null;
    const merged = mergeGeometries(this.parts.map((p) => (p.index ? p.toNonIndexed() : p)), false)!;
    for (const p of this.parts) p.dispose();
    this.parts = [];
    const mesh = new THREE.Mesh(merged, flat());
    mesh.castShadow = o.shadows ?? true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
}

/** A box with one colour in every vertex (for StaticBatch). */
export function colorBox(w: number, h: number, d: number, color: number, x: number, y: number, z: number, rotY = 0): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  const c = new THREE.Color(color);
  const col = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < col.length; i += 3) { col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.applyMatrix4(_m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0)), new THREE.Vector3(1, 1, 1)));
  return g;
}

// ------------------------------------------------------------------ rigged figures

/**
 * The box a model really fills as drawn: skinned meshes measured through their bones (the FBX
 * animals carry a scale of 100 in their armature that their raw geometry's box does not show).
 */
export function posedBox(obj: THREE.Object3D): THREE.Box3 {
  const parent = obj.parent;
  if (!parent) obj.updateMatrixWorld(true);
  else obj.updateWorldMatrix(true, true);
  const box = new THREE.Box3();
  obj.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isMesh) return;
    if (m.isSkinnedMesh) { m.skeleton.update(); m.computeBoundingBox(); box.union(m.boundingBox!.clone().applyMatrix4(m.matrixWorld)); }
    else { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld)); }
  });
  return box;
}

export type AnimalClip = 'Idle' | 'Idle_HeadLow' | 'Eating' | 'Walk' | 'Gallop' | 'Jump';

/**
 * A rigged animal with its own clips. Clip speed follows the real walking speed. The pig and the
 * sheep (whose pack has only Idle and Jump) waddle procedurally when they walk.
 */
export class Rig {
  readonly root = new THREE.Group();
  private body: THREE.Object3D;
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private current: THREE.AnimationAction | null = null;
  clip = '';
  /** Walk-cycle phase of a waddling animal. */
  private phase = 0;
  readonly waddles: boolean;
  readonly scale: number;

  constructor(parent: THREE.Object3D, readonly beast: Beast) {
    const def = BEASTS[beast];
    const obj = model(def.key, { shadows: true });
    obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.material = flat();
      m.frustumCulled = false;
    });
    const box = posedBox(obj);
    const h = box.max.y - box.min.y || 1;
    this.scale = def.h / h;
    obj.scale.multiplyScalar(this.scale);
    obj.position.y = -box.min.y * this.scale;
    this.body = new THREE.Group();
    this.body.add(obj);
    this.root.add(this.body);
    parent.add(this.root);
    this.mixer = new THREE.AnimationMixer(obj);
    for (const c of modelClips(def.key)) {
      const a = this.mixer.clipAction(c);
      if (c.name === 'Jump') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = false; }
      this.actions.set(c.name, a);
    }
    this.waddles = !this.actions.has('Walk');
    this.play('Idle', 0);
    // a random start in the loop, so a herd does not move in step
    this.mixer.update(Math.random() * 3);
  }

  has(clip: AnimalClip): boolean { return this.actions.has(clip); }

  play(clip: AnimalClip, fade = 0.25, speed = 1): void {
    const next = this.actions.get(clip) ?? this.actions.get('Idle');
    if (!next) return;
    next.timeScale = speed;
    if (this.current === next && clip !== 'Jump') return;
    next.reset().play();
    if (this.current && this.current !== next) this.current.crossFadeTo(next, fade, false);
    this.current = next;
    this.clip = clip;
  }

  /** Moves the figure and picks its clip from its speed (m/s); `busy` keeps a chosen clip. */
  update(dt: number, x: number, z: number, yaw: number, speed: number, busy?: AnimalClip): void {
    this.root.position.set(x, 0, z);
    this.root.rotation.y = yaw;
    if (busy) this.play(busy);
    else if (speed > 3.2 && this.has('Gallop')) this.play('Gallop', 0.18, Math.min(1.6, speed / 6));
    else if (speed > 0.15) this.play(this.has('Walk') ? 'Walk' : 'Idle', 0.2, this.has('Walk') ? Math.max(0.5, Math.min(1.8, speed / 1.2)) : 1);
    else if (this.clip === 'Walk' || this.clip === 'Gallop' || !this.clip) this.play('Idle', 0.3);
    // the pack's pig and sheep have no walk: a waddle and a bob
    if (this.waddles) {
      if (speed > 0.15) {
        this.phase += dt * (6 + speed * 3);
        this.body.position.y = Math.abs(Math.sin(this.phase)) * 0.07;
        this.body.rotation.z = Math.sin(this.phase) * 0.09;
      } else {
        this.body.position.y *= 1 - Math.min(1, dt * 8);
        this.body.rotation.z *= 1 - Math.min(1, dt * 8);
      }
    }
    this.mixer.update(dt);
  }

  /** A happy hop (the pack's Jump clip, or a bounce). */
  hop(): void {
    if (this.has('Jump')) this.play('Jump', 0.1);
    else { this.body.position.y = 0.35; }
  }
}

export type FarmerClip = 'idle' | 'walk' | 'sprint' | 'interact-right' | 'pick-up' | 'emote-yes' | 'emote-no' | 'holding-both' | 'crouch';
const FARMER_ONCE = new Set<FarmerClip>(['interact-right', 'pick-up', 'emote-yes', 'emote-no']);

/** Height of a Mini Character in metres (they are 0.67 units tall). */
export const FARMER_SCALE = 1.75 / 0.671;

/** The farmer: the player's own platform character, with a watering can in the right hand and a bale on the back. */
export class Farmer {
  readonly root = new THREE.Group();
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private current: THREE.AnimationAction | null = null;
  clip: FarmerClip | '' = '';
  private onceT = 0;
  readonly can: THREE.Group;
  readonly bale: THREE.Mesh;
  private stepT = 0;
  /** Called on each footfall while walking. */
  onStep: (() => void) | null = null;

  constructor(parent: THREE.Object3D, key = playerCharacter3d()) {
    const obj = model(key, { shadows: true });
    obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.frustumCulled = false;
      const src = m.material as THREE.MeshStandardMaterial;
      if (src.map) src.map.colorSpace = THREE.SRGBColorSpace;
      m.material = farmerSkin(src);
    });
    obj.scale.setScalar(FARMER_SCALE);
    this.root.add(obj);
    parent.add(this.root);
    this.mixer = new THREE.AnimationMixer(obj);
    for (const c of modelClips(key)) {
      const a = this.mixer.clipAction(c);
      if (FARMER_ONCE.has(c.name as FarmerClip)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions.set(c.name, a);
    }
    // the watering can in the right hand (it swings with the arm)
    this.can = wateringCan();
    const hand = obj.getObjectByName('arm-right');
    if (hand) { this.can.position.set(-0.03, -0.12, 0.03); this.can.scale.setScalar(1 / FARMER_SCALE); hand.add(this.can); }
    // a hay bale carried on the back
    this.bale = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.42), matte(0xe6c35a, { flat: true }));
    this.bale.castShadow = true;
    const torso = obj.getObjectByName('torso');
    this.bale.scale.setScalar(1 / FARMER_SCALE);
    this.bale.position.set(0, 0.2, -0.1);
    torso?.add(this.bale);
    this.bale.visible = false;
    this.play('idle', 0);
  }

  play(clip: FarmerClip, fade = 0.15, speed = 1): void {
    const next = this.actions.get(clip);
    if (!next) return;
    next.timeScale = speed;
    if (this.current === next && !FARMER_ONCE.has(clip)) return;
    next.reset().play();
    if (this.current && this.current !== next) this.current.crossFadeTo(next, fade, false);
    this.current = next;
    this.clip = clip;
    if (FARMER_ONCE.has(clip)) this.onceT = (next.getClip().duration / speed) * 0.85;
  }

  /** A one-off move (watering, picking up, a cheer) that the walk does not cut short. */
  act(clip: FarmerClip, speed = 1.5): void { this.play(clip, 0.1, speed); }

  update(dt: number, x: number, z: number, yaw: number, speed: number, holding: boolean): void {
    this.root.position.set(x, 0, z);
    let d = yaw - this.root.rotation.y;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.root.rotation.y += d * Math.min(1, dt * 18);
    this.onceT -= dt;
    if (speed > 0.2) {
      // the walk and sprint clips cover about 1.7 and 2.7 m a loop: feet keep pace with the ground
      if (speed > 3.4) this.play('sprint', 0.12, speed / 5.2);
      else this.play('walk', 0.15, Math.max(0.6, speed / 1.9));
      this.stepT -= dt * speed;
      if (this.stepT <= 0) { this.stepT = 1.05; this.onStep?.(); }
    } else if (this.onceT <= 0) this.play(holding ? 'holding-both' : 'idle', 0.2);
    this.mixer.update(dt);
  }
}

let skinMat: THREE.MeshLambertMaterial | null = null;
function farmerSkin(src: THREE.MeshStandardMaterial): THREE.MeshLambertMaterial {
  if (!skinMat || skinMat.map !== (src.map ?? null)) skinMat = new THREE.MeshLambertMaterial({ map: src.map ?? null, side: THREE.DoubleSide });
  return skinMat;
}

/** A little green watering can (body, spout, handle), in metres. */
export function wateringCan(): THREE.Group {
  const g = new THREE.Group();
  const green = matte(0x3f9a5a), dark = matte(0x2b6b40);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.2, 10), green);
  body.position.y = -0.1;
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.03, 0.26, 6), dark);
  spout.position.set(0, -0.06, 0.17);
  spout.rotation.x = 1.0;
  const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.02, 0.04, 8), dark);
  rose.position.set(0, 0.04, 0.28);
  rose.rotation.x = 1.0;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 5, 10, Math.PI), dark);
  handle.position.set(0, 0.0, -0.02);
  for (const m of [body, spout, rose, handle]) { m.castShadow = true; g.add(m); }
  return g;
}
