// Couch Hop: the 3D parts. Kenney Furniture Kit models (untextured: each part's own colour is baked
// into the vertices, so a whole room's still furniture is one merged mesh with one material) and the
// Animated Characters Protagonists: four rigged bodies, a skin each (a 1024 px texture set as the
// body's map) and the idle, walk, run, jump and crouch clips, one GLB per clip on the same skeleton.
// The clips bind by bone name, so one AnimationMixer per figure plays any of them.
import Phaser from 'phaser';
import { kenney, playerCharacter, type CharacterId } from '@core';
import { THREE, model, modelClips, loadModel, loadKenney3d } from '@core/three';
import { K, BOX, SHAPES } from './defs';

export const FURNITURE_KIT = 'furniture-kit';

/** Every Furniture Kit model the game loads (tools/import-kenney.py FURNITURE_KIT). */
export const FURNITURE = [
  'bear', 'bedSingle', 'bedDouble', 'bedBunk', 'loungeSofa', 'loungeSofaLong', 'loungeDesignSofa',
  'loungeDesignChair', 'loungeSofaOttoman', 'table', 'tableCoffee', 'tableCross', 'desk', 'sideTable', 'cabinetTelevision',
  'bookcaseOpenLow', 'bookcaseClosedWide', 'bookcaseOpen', 'chairDesk', 'cardboardBoxClosed', 'cardboardBoxOpen', 'books',
  'pillow', 'pillowLong', 'pillowBlueLong', 'rugRound', 'rugSquare', 'rugRectangle', 'rugRounded', 'rugDoormat',
  'wall', 'wallWindow', 'wallDoorway', 'doorwayFront', 'lampRoundFloor', 'lampSquareFloor', 'lampRoundTable',
  'pottedPlant', 'plantSmall1', 'plantSmall2', 'plantSmall3', 'speaker', 'coatRackStanding', 'floorFull', 'laptop',
  'computerScreen', 'washer', 'dryer', 'bathtub', 'kitchenSink', 'kitchenFridge', 'kitchenCabinet',
  'kitchenStove', 'kitchenMicrowave', 'kitchenCoffeeMachine', 'televisionModern', 'radio', 'stoolBar', 'chair', 'trashcan',
] as const;

// ------------------------------------------------------------------ the protagonists

export type Body = 'character-medium' | 'character-large' | 'character-feminine';
export type SkinId = 'adventurer' | 'skater-masculine' | 'skater-feminine' | 'cyborg-feminine';
export const BODIES: Body[] = ['character-medium', 'character-large', 'character-feminine'];
export const SKINS: SkinId[] = ['adventurer', 'skater-masculine', 'skater-feminine', 'cyborg-feminine'];
export const CLIPS = ['idle', 'walk', 'run', 'jump', 'crouch'] as const;
export type Clip = (typeof CLIPS)[number];

/** The platform's five characters as a protagonist body and skin. */
export const HERO_LOOK: Record<CharacterId, { body: Body; skin: SkinId; h: number }> = {
  adventurer: { body: 'character-medium', skin: 'adventurer', h: 1.2 },
  explorer: { body: 'character-feminine', skin: 'skater-feminine', h: 1.18 },
  rookie: { body: 'character-medium', skin: 'skater-masculine', h: 1.2 },
  soldier: { body: 'character-large', skin: 'adventurer', h: 1.24 },
  zombie: { body: 'character-feminine', skin: 'cyborg-feminine', h: 1.18 },
};

/** Who waits at the door: two of the others. */
export function familyLooks(): { body: Body; skin: SkinId; h: number }[] {
  const me = playerCharacter();
  const order: CharacterId[] = ['explorer', 'soldier', 'rookie', 'adventurer', 'zombie'];
  return order.filter((c) => c !== me && HERO_LOOK[c].skin !== HERO_LOOK[me].skin).slice(0, 2).map((c) => HERO_LOOK[c]);
}

export function loadKit(load: Phaser.Loader.LoaderPlugin): void {
  for (const n of FURNITURE) loadKenney3d(load, 'furn:' + n, FURNITURE_KIT, n);
  for (const b of BODIES) loadModel(load, 'pc:' + b, kenney(`protagonists/models/gltf_format/${b}.glb`));
  for (const c of CLIPS) loadModel(load, 'clip:' + c, kenney(`protagonists/animations/${c}.glb`));
  for (const s of SKINS) load.image('skin:' + s, kenney(`protagonists/skins/${s}.png`));
}

// ------------------------------------------------------------------ materials

let furnMatShared: THREE.MeshLambertMaterial | null = null;
/** The Furniture Kit's one material: colours live in the vertices. */
export function furnMat(): THREE.MeshLambertMaterial {
  furnMatShared ??= new THREE.MeshLambertMaterial({ vertexColors: true });
  return furnMatShared;
}

const skinMats = new Map<string, THREE.MeshLambertMaterial>();
/** A protagonist skin as a matte material (one per skin, shared by every scene). */
export function skinMat(scene: Phaser.Scene, skin: SkinId): THREE.MeshLambertMaterial {
  let m = skinMats.get(skin);
  if (m) return m;
  const img = scene.textures.get('skin:' + skin).getSourceImage() as HTMLImageElement;
  const tex = new THREE.Texture(img);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  m = new THREE.MeshLambertMaterial({ map: tex });
  skinMats.set(skin, m);
  return m;
}

// ------------------------------------------------------------------ furniture geometry

const geoCache = new Map<string, THREE.BufferGeometry>();

/**
 * One non-indexed geometry for a whole model with its colours in the vertices, centred on its
 * footprint and standing on y = 0, in kit units. `paint` swaps a material's colour (walls, cushions).
 * A flat pillow is laid on its back.
 */
export function furnGeo(name: string, paint?: Record<string, number>): THREE.BufferGeometry {
  const key = name + (paint ? JSON.stringify(paint) : '');
  let g = geoCache.get(key);
  if (g) return g;
  const o = model('furn:' + name, { shadows: false });
  if (SHAPES[name]?.flat) o.rotation.x = -Math.PI / 2;
  o.updateMatrixWorld(true);
  const P: number[] = [], N: number[] = [], C: number[] = [];
  const nm = new THREE.Matrix3();
  const v = new THREE.Vector3();
  const col = new THREE.Color();
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (!m.isMesh) return;
    const src = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
    const pos = src.getAttribute('position'), nor = src.getAttribute('normal');
    nm.getNormalMatrix(m.matrixWorld);
    const mat = m.material as THREE.MeshStandardMaterial;
    const over = paint?.[mat.name];
    if (over !== undefined) col.setHex(over); else col.copy(mat.color ?? new THREE.Color(1, 1, 1));
    // glass reads as a pale sky blue
    if (mat.name === 'glass' && over === undefined) col.setHex(0xbfe6f6);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      P.push(v.x, v.y, v.z);
      v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
      N.push(v.x, v.y, v.z);
      C.push(col.r, col.g, col.b);
    }
    if (src !== m.geometry) src.dispose();
  });
  g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.computeBoundingBox();
  const b = g.boundingBox!;
  g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  geoCache.set(key, g);
  void BOX;
  return g;
}

/** Concatenates non-indexed geometries with the same attributes. */
export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  if (!parts.length) return out;
  for (const name of Object.keys(parts[0].attributes)) {
    const size = parts[0].getAttribute(name).itemSize;
    let n = 0;
    for (const p of parts) n += p.getAttribute(name).count;
    const arr = new Float32Array(n * size);
    let o = 0;
    for (const p of parts) {
      const a = p.getAttribute(name) as THREE.BufferAttribute;
      arr.set(a.array as Float32Array, o);
      o += a.count * size;
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  out.computeBoundingSphere();
  return out;
}

/** A piece's matrix: centred at (x, y, z), turned by r quarter turns, at K × s. */
export function pieceMatrix(x: number, y: number, z: number, r: number, s: number, out = new THREE.Matrix4()): THREE.Matrix4 {
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r * Math.PI / 2);
  return out.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(K * s, K * s, K * s));
}

/** Collects furniture at transforms and builds one merged mesh. */
export class StaticBatch {
  private parts: THREE.BufferGeometry[] = [];
  add(name: string, m: THREE.Matrix4, paint?: Record<string, number>): void {
    this.parts.push(furnGeo(name, paint).clone().applyMatrix4(m));
  }
  /** Any geometry with one colour (the floor edge, skirting). */
  painted(g: THREE.BufferGeometry, color: number): void {
    const src = g.index ? g.toNonIndexed() : g;
    const n = src.getAttribute('position').count;
    const c = new THREE.Color(color);
    const C = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) C.set([c.r, c.g, c.b], i * 3);
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', src.getAttribute('position'));
    out.setAttribute('normal', src.getAttribute('normal'));
    out.setAttribute('color', new THREE.BufferAttribute(C, 3));
    this.parts.push(out);
    if (src !== g) g.dispose();
  }
  build(parent: THREE.Object3D, shadows = true): THREE.Mesh {
    const mesh = new THREE.Mesh(merge(this.parts), furnMat());
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    parent.add(mesh);
    for (const p of this.parts) p.dispose();
    this.parts = [];
    return mesh;
  }
}

// ------------------------------------------------------------------ figures

const bodyHeights = new Map<string, number>();

/**
 * A protagonist: the body with its skin, one AnimationMixer, a crossfade between the clips and
 * the clip speed tied to the real speed (`setRate`). Its root stands on the feet, facing +z.
 */
export class Figure {
  readonly root = new THREE.Group();
  readonly mixer: THREE.AnimationMixer;
  private actions = new Map<Clip, THREE.AnimationAction>();
  private current: Clip | null = null;
  readonly body: THREE.Object3D;

  constructor(scene: Phaser.Scene, look: { body: Body; skin: SkinId; h: number }) {
    this.body = model('pc:' + look.body);
    const mat = skinMat(scene, look.skin);
    this.body.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (m.isMesh) { m.material = mat; m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; }
    });
    let bh = bodyHeights.get(look.body);
    if (!bh) {
      bh = new THREE.Box3().setFromObject(this.body).getSize(new THREE.Vector3()).y || 3.7;
      bodyHeights.set(look.body, bh);
    }
    this.body.scale.setScalar(look.h / bh);
    this.root.add(this.body);
    this.mixer = new THREE.AnimationMixer(this.body);
    for (const c of CLIPS) {
      const clip = modelClips('clip:' + c).find((a) => !a.name.startsWith('0.')) ?? modelClips('clip:' + c)[0];
      if (!clip) continue;
      const act = this.mixer.clipAction(clip);
      if (c === 'jump' || c === 'crouch') { act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; }
      this.actions.set(c, act);
    }
  }

  get clip(): Clip | null { return this.current; }

  /** Crossfades to a clip (`restart` plays a one-shot clip again). */
  play(c: Clip, fade = 0.15, restart = false): void {
    if (this.current === c && !restart) return;
    const next = this.actions.get(c);
    if (!next) return;
    const prev = this.current ? this.actions.get(this.current) : null;
    next.reset().setEffectiveWeight(1).play();
    if (prev && prev !== next) prev.crossFadeTo(next, fade, false);
    this.current = c;
  }

  setRate(r: number): void {
    const a = this.current ? this.actions.get(this.current) : null;
    if (a) a.timeScale = r;
  }

  /** Duration of a clip in seconds. */
  duration(c: Clip): number { return this.actions.get(c)?.getClip().duration ?? 1; }

  update(dt: number): void { this.mixer.update(dt); }

  dispose(): void { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.body); }
}
