// Brick Builders: the 3D parts.
//   - Kenney Brick Kit bricks and plates: every model is one mesh on the kit's colormap, drawn white
//     (its UVs sit in the palette's shaded white column). A brick takes another colour by shifting
//     its UVs to that colour's column: per instance (`uvOff`, an instanced attribute added to the
//     material's shader) for the plots, the loose bricks and the ground, or baked into a merged
//     geometry (BrickBatch) for still things (the hopper, the island's trim, the showcase).
//   - Kenney Blocky Characters: eighteen people, each eight nodes moved by node animations (no
//     skin), so one AnimationMixer per copy plays the clips. A carried brick sits in front of the
//     torso in the `holding-both` pose; walking with it plays the walk's legs under the held arms.
import Phaser from 'phaser';
import { kenney } from '@core';
import { THREE, model, modelClips, loadModel } from '@core/three';
import { SHAPES, SHAPE_IDS, GROUND_PLATE, DECOR_PLATES, LETTERS, BRICK_K, HERO_H, uvOffset, type Shape, type Col } from './defs';

const BRICK_URL = (f: string) => kenney(`brick-kit/models/gltf_format/${f}.glb`);
export const charKey = (letter: string) => 'blocky:' + letter;
export const portraitKey = (letter: string) => 'bb-face-' + letter;

export function loadKit(load: Phaser.Loader.LoaderPlugin): void {
  for (const s of SHAPE_IDS) loadModel(load, 'brick:' + s, BRICK_URL(SHAPES[s].file));
  loadModel(load, 'brick:ground', BRICK_URL(GROUND_PLATE));
  for (const f of DECOR_PLATES) loadModel(load, 'brick:' + f, BRICK_URL(f));
  for (const l of LETTERS) {
    loadModel(load, charKey(l), kenney(`blocky-characters/models/gltf_format/character-${l}.glb`));
    load.image(portraitKey(l), kenney(`blocky-characters/portraits/character-${l}.png`));
  }
}

// ------------------------------------------------------------------ brick geometry and materials

const geoCache = new Map<string, THREE.BufferGeometry>();
let colormap: THREE.Texture | null = null;

/** A kit model's geometry (position, normal, uv; indexed), shared and never freed. */
export function brickGeo(key: string): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (g) return g;
  const o = model(key, { shadows: false });
  let mesh: THREE.Mesh | null = null;
  o.traverse((c) => { if (!mesh && (c as THREE.Mesh).isMesh) mesh = c as THREE.Mesh; });
  const m = mesh as unknown as THREE.Mesh;
  const src = m.geometry;
  g = new THREE.BufferGeometry();
  g.setAttribute('position', src.getAttribute('position'));
  g.setAttribute('normal', src.getAttribute('normal'));
  g.setAttribute('uv', src.getAttribute('uv'));
  if (src.index) g.setIndex(src.index);
  g.computeBoundingSphere();
  colormap ??= ((m.material as THREE.MeshStandardMaterial).map ?? null);
  geoCache.set(key, g);
  return g;
}
export const shapeGeo = (s: Shape) => brickGeo('brick:' + s);

/** The kit's colormap (from the first brick model). */
export function brickMap(): THREE.Texture | null {
  if (!colormap) brickGeo('brick:2x2');
  return colormap;
}

/** Adds the per-instance palette shift to a material's shader (`uvOff`, zero when absent). */
function withUvOffset<M extends THREE.Material>(mat: M, key: string): M {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'attribute vec2 uvOff;\nvoid main() {')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n  vMapUv += uvOff;\n#endif');
  };
  mat.customProgramCacheKey = () => 'bb-uvoff-' + key;
  return mat;
}

/** The materials every brick shares (one set per world: the world frees them on shutdown). */
export interface BrickMats {
  solid: THREE.MeshLambertMaterial;
  /** The active layer's ghosts: translucent, their opacity pulses. */
  ghost: THREE.MeshBasicMaterial;
  /** Upper layers: faint. */
  faint: THREE.MeshBasicMaterial;
}

export function brickMats(): BrickMats {
  const map = brickMap();
  return {
    solid: withUvOffset(new THREE.MeshLambertMaterial({ map }), 'solid'),
    ghost: withUvOffset(new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.45, depthWrite: false, color: 0xdfe8ff }), 'ghost'),
    faint: withUvOffset(new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.12, depthWrite: false }), 'faint'),
  };
}

/**
 * An InstancedMesh of one shape with a palette shift per instance. Hidden instances are scaled to
 * zero; `set` places one.
 */
export class BrickInstances {
  readonly mesh: THREE.InstancedMesh;
  private uv: THREE.InstancedBufferAttribute;
  private static zero = new THREE.Matrix4().makeScale(0, 0, 0);
  constructor(key: string, mat: THREE.Material, readonly cap: number) {
    const g = brickGeo(key).clone();
    this.uv = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2);
    this.uv.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('uvOff', this.uv);
    this.mesh = new THREE.InstancedMesh(g, mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < cap; i++) this.mesh.setMatrixAt(i, BrickInstances.zero);
  }
  set(i: number, m: THREE.Matrix4 | null, c?: Col): void {
    this.mesh.setMatrixAt(i, m ?? BrickInstances.zero);
    if (c) { const [u, v] = uvOffset(c); this.uv.setXY(i, u, v); this.uv.needsUpdate = true; }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  hide(i: number): void { this.set(i, null); }
}

const q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const one = new THREE.Vector3();
const pos = new THREE.Vector3();
/** A brick's matrix: centred at (x, y, z) with its base at y, turned r quarter turns (plus `spin`), at scale k. */
export function brickMatrix(x: number, y: number, z: number, r: number, out: THREE.Matrix4, k = 1, spin = 0): THREE.Matrix4 {
  q.setFromAxisAngle(UP, r * Math.PI / 2 + spin);
  return out.compose(pos.set(x, y, z), q, one.setScalar(BRICK_K * k));
}

/**
 * Still bricks baked into one geometry (positions moved, UVs shifted to their colours) drawn with
 * the plain solid material: the hopper, the island's trim, decorations, the map's showcase.
 */
export class BrickBatch {
  private P: number[] = [];
  private N: number[] = [];
  private U: number[] = [];
  private I: number[] = [];
  private v = new THREE.Vector3();
  private nm = new THREE.Matrix3();
  add(key: string, c: Col, m: THREE.Matrix4): this {
    const g = brickGeo(key);
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = g.getAttribute('uv');
    const base = this.P.length / 3;
    const [du, dv] = uvOffset(c);
    this.nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      this.v.fromBufferAttribute(p, i).applyMatrix4(m); this.P.push(this.v.x, this.v.y, this.v.z);
      this.v.fromBufferAttribute(n, i).applyMatrix3(this.nm).normalize(); this.N.push(this.v.x, this.v.y, this.v.z);
      this.U.push(uv.getX(i) + du, uv.getY(i) + dv);
    }
    const idx = g.index;
    if (idx) for (let i = 0; i < idx.count; i++) this.I.push(base + idx.getX(i));
    else for (let i = 0; i < p.count; i++) this.I.push(base + i);
    return this;
  }
  /** A plain box with one palette colour (the island's soil). */
  box(w: number, h: number, d: number, x: number, y: number, z: number, c: Col): this {
    const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const p = g.getAttribute('position'), n = g.getAttribute('normal');
    const base = this.P.length / 3;
    const [du, dv] = uvOffset(c);
    for (let i = 0; i < p.count; i++) {
      this.P.push(p.getX(i), p.getY(i), p.getZ(i));
      this.N.push(n.getX(i), n.getY(i), n.getZ(i));
      // the white column's middle, shifted (the side of a soil block: one shade)
      this.U.push(0.59375 + du, 0.8 + dv + (n.getY(i) < 0.5 ? 0.14 : 0));
    }
    const idx = g.index!;
    for (let i = 0; i < idx.count; i++) this.I.push(base + idx.getX(i));
    g.dispose();
    return this;
  }
  get empty(): boolean { return this.I.length === 0; }
  build(mat: THREE.Material): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2));
    g.setIndex(this.I);
    g.computeBoundingSphere();
    this.P = []; this.N = []; this.U = []; this.I = [];
    return new THREE.Mesh(g, mat);
  }
}

// ------------------------------------------------------------------ figures

export type Clip = 'idle' | 'walk' | 'sprint' | 'pick-up' | 'sit' | 'emote-yes' | 'emote-no' | 'idle-carry' | 'walk-carry' | 'sprint-carry';
const ONCE: Clip[] = ['pick-up'];
const ARMS = ['arm-left', 'arm-right'];
const isArm = (track: THREE.KeyframeTrack) => ARMS.some((a) => track.name.startsWith(a + '.'));

const clipCache = new Map<string, Map<Clip, THREE.AnimationClip>>();
/** A model's clips, with the carrying ones made from the walk's (or idle's) body and the held arms. */
function clipsOf(key: string): Map<Clip, THREE.AnimationClip> {
  let m = clipCache.get(key);
  if (m) return m;
  m = new Map();
  const all = modelClips(key);
  const by = (n: string) => all.find((a) => a.name === n);
  for (const n of ['idle', 'walk', 'sprint', 'pick-up', 'sit', 'emote-yes', 'emote-no'] as Clip[]) { const c = by(n); if (c) m.set(n, c); }
  const hold = by('holding-both');
  if (hold) {
    const arms = hold.tracks.filter(isArm);
    for (const [n, base] of [['idle-carry', 'idle'], ['walk-carry', 'walk'], ['sprint-carry', 'sprint']] as [Clip, string][]) {
      const b = by(base);
      if (!b) continue;
      m.set(n, new THREE.AnimationClip(n, b.duration, [...b.tracks.filter((t) => !isArm(t)), ...arms.map((t) => t.clone())]));
    }
  }
  clipCache.set(key, m);
  return m;
}

const matCache = new Map<string, THREE.MeshLambertMaterial>();
const holdCache = new Map<string, THREE.Vector3>();
/** Model units → world units. */
export const FIG_K = HERO_H / 2.7;

/**
 * A blocky builder: the model with a matte copy of its texture, one AnimationMixer, crossfades and
 * a socket on the torso where a carried brick sits between the held hands.
 */
export class Figure {
  readonly root = new THREE.Group();
  readonly body: THREE.Object3D;
  readonly mixer: THREE.AnimationMixer;
  readonly torso: THREE.Object3D;
  /** In the torso's space: the point between the hands in the holding pose. */
  readonly hold: THREE.Vector3;
  private actions = new Map<Clip, THREE.AnimationAction>();
  private current: Clip | null = null;

  constructor(readonly letter: string) {
    const key = charKey(letter);
    this.body = model(key);
    let mat = matCache.get(letter);
    this.body.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if (!mat) {
        const src = m.material as THREE.MeshBasicMaterial;
        mat = new THREE.MeshLambertMaterial({ map: src.map });
        matCache.set(letter, mat);
      }
      m.material = mat;
      m.castShadow = true;
      m.receiveShadow = false;
    });
    this.body.scale.setScalar(FIG_K);
    this.root.add(this.body);
    this.torso = this.body.getObjectByName('torso') ?? this.body;
    this.mixer = new THREE.AnimationMixer(this.body);
    for (const [n, clip] of clipsOf(key)) {
      const a = this.mixer.clipAction(clip);
      if (ONCE.includes(n)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions.set(n, a);
    }
    this.hold = holdCache.get(key) ?? this.measureHold(key);
  }

  /** Finds the hands in the holding pose once per model: the front ends of the two arms, in torso space. */
  private measureHold(key: string): THREE.Vector3 {
    const hold = clipsOf(key).get('idle-carry');
    const out = new THREE.Vector3(0, 0.55, 0.75);
    if (hold) {
      const mixer = new THREE.AnimationMixer(this.body);
      mixer.clipAction(hold).play();
      mixer.update(0.01);
      this.body.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(this.torso.matrixWorld).invert();
      const ends: THREE.Vector3[] = [];
      for (const a of ARMS) {
        const arm = this.body.getObjectByName(a);
        if (!arm) continue;
        const box = new THREE.Box3().setFromObject(arm);
        // the arm points forward: its front face's centre, a little up from the bottom
        ends.push(new THREE.Vector3((box.min.x + box.max.x) / 2, box.min.y + (box.max.y - box.min.y) * 0.45, box.max.z - 0.05 * FIG_K).applyMatrix4(inv));
      }
      if (ends.length === 2) out.copy(ends[0]).add(ends[1]).multiplyScalar(0.5);
      mixer.stopAllAction();
      mixer.uncacheRoot(this.body);
    }
    holdCache.set(key, out);
    return out;
  }

  get clip(): Clip | null { return this.current; }

  play(c: Clip, fade = 0.15, restart = false): void {
    if (this.current === c && !restart) return;
    const next = this.actions.get(c);
    if (!next) return;
    const prev = this.current ? this.actions.get(this.current) : null;
    next.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play();
    if (prev && prev !== next) prev.crossFadeTo(next, fade, false);
    this.current = c;
  }

  setRate(r: number): void {
    const a = this.current ? this.actions.get(this.current) : null;
    if (a) a.timeScale = r;
  }

  /** The world matrix of a brick held in the hands. */
  holdMatrix(out: THREE.Matrix4, r = 0): THREE.Matrix4 {
    const m = new THREE.Matrix4().makeTranslation(this.hold.x, this.hold.y, this.hold.z);
    // the torso is in model units: undo the body's scale for the brick, then the brick's own
    const s = BRICK_K / FIG_K;
    m.multiply(new THREE.Matrix4().makeRotationY(r * Math.PI / 2)).multiply(new THREE.Matrix4().makeScale(s, s, s));
    // the brick's middle between the hands (its base is at y = 0, 0.11 kit units tall with studs)
    m.multiply(new THREE.Matrix4().makeTranslation(0, -0.05, 0));
    return out.multiplyMatrices(this.torso.matrixWorld, m);
  }

  update(dt: number): void { this.mixer.update(dt); }

  dispose(): void { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.body); }
}
