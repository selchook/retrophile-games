// Tiny Trek: the 3D kit. Kenney's Platformer Kit 4.1 (CC0, public/assets/kenney/platformer-kit-4):
// grass and snow blocks, trees, pines, flowers, the pipe, the door, springs, ladders, planks,
// crates, conveyors, buttons, levers, keys, locks, spikes, saws, coins, the star and the five little
// aliens (the trekkers). Kenney Mini Characters for the guide (the player's own character).
//   - Every kit model shares one colour map, so a model becomes its parts (shared geometry and where
//     it sits in the model) drawn with one shared material; the island's still things (blocks,
//     trees, flowers, the home, the pipe) merge into one mesh.
//   - Models with their own clips (the trekkers, the door, the lever, the button, the spikes) are
//     cloned whole with their skeleton or animation.
// Geometries come from the loaded models and are shared for the page's life (World3D never frees a
// loaded model's resources); merged geometries belong to the island that made them.
import Phaser from 'phaser';
import { THREE, model, loadModel, hasModel, loadCharacter3d, modelClips } from '@core/three';
import { kenney } from '@core';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const KIT = [
  'block-grass', 'block-snow', 'block-grass-low', 'block-snow-low',
  'tree', 'tree-pine', 'tree-pine-small', 'tree-snow', 'tree-pine-snow', 'tree-pine-snow-small',
  'flowers', 'flowers-tall', 'mushrooms', 'plant', 'grass', 'rocks', 'stones', 'fence-low-straight',
  'pipe', 'door-rotate-large', 'arrow', 'sign', 'conveyor-belt', 'coin-gold', 'star', 'key', 'lock', 'door-large-open',
  'trap-spikes', 'saw', 'button-round', 'poles', 'lever', 'spring', 'ladder', 'ladder-long', 'platform', 'crate-strong',
  'block-moving-blue', 'flag', 'heart',
] as const;
export type KitName = (typeof KIT)[number];

/** The five little aliens (each trekker wears one, in turn). */
export const ALIENS = ['character-oobi', 'character-oodi', 'character-ooli', 'character-oopi', 'character-oozi'] as const;

const key = (n: string): string => 'tt:' + n;

export function loadKit(load: Phaser.Loader.LoaderPlugin): void {
  for (const n of KIT) loadModel(load, key(n), kenney(`platformer-kit-4/models/gltf_format/${n}.glb`));
  for (const n of ALIENS) loadModel(load, key(n), kenney(`platformer-kit-4/models/gltf_format/${n}.glb`));
  loadCharacter3d(load);
}

export const kitReady = (): boolean => KIT.every((n) => hasModel(key(n)));
export const alienKey = (k: number): string => key(ALIENS[k % ALIENS.length]);
export const kitKey = (n: KitName): string => key(n);

// ------------------------------------------------------------------ parts and the colour map

interface Part { geo: THREE.BufferGeometry; m: THREE.Matrix4 }
const partCache = new Map<string, Part[]>();
let colormap: THREE.Texture | null = null;

/** A model's meshes: shared geometry and each one's matrix in the model's space. */
export function parts(n: KitName): Part[] {
  let p = partCache.get(n);
  if (p) return p;
  p = [];
  if (hasModel(key(n))) {
    const root = model(key(n), { shadows: false });
    root.updateMatrixWorld(true);
    const inv = root.matrixWorld.clone().invert();
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      p!.push({ geo: m.geometry, m: inv.clone().multiply(m.matrixWorld) });
      const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial;
      if (mat?.map) { mat.map.colorSpace = THREE.SRGBColorSpace; colormap ??= mat.map; }
    });
  }
  partCache.set(n, p);
  return p;
}

/** The kit's shared colour map (every model's texture). */
export function kitMap(): THREE.Texture | null { parts('block-grass'); return colormap; }

/** A flat patch of the colour map (u, v as glTF reads them: v from the top), for the island's own faces. */
export const SWATCH = {
  dirt: [0.56, 0.62], dirtDark: [0.58, 0.73], rock: [0.06, 0.70], rockDark: [0.07, 0.95], white: [0.27, 0.55], grass: [0.94, 0.53],
} as const;
export type Swatch = keyof typeof SWATCH;

const tv = new THREE.Vector3(), tq = new THREE.Quaternion(), ts = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

/** A matrix from a place, a turn about y and a scale (uniform, or [x, y, z]). */
export function place(x: number, y: number, z: number, rot = 0, s: number | [number, number, number] = 1): THREE.Matrix4 {
  if (typeof s === 'number') ts.set(s, s, s); else ts.set(s[0], s[1], s[2]);
  return new THREE.Matrix4().compose(tv.set(x, y, z), tq.setFromAxisAngle(up, rot), ts);
}

/** Accumulates placed kit parts and own quads into one geometry (position, normal, uv). */
export class Merger {
  private geos: THREE.BufferGeometry[] = [];
  private P: number[] = [];
  private N: number[] = [];
  private U: number[] = [];

  model(n: KitName, m: THREE.Matrix4): void {
    for (const p of parts(n)) {
      const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
      for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal' && a !== 'uv') g.deleteAttribute(a);
      g.applyMatrix4(m.clone().multiply(p.m));
      this.geos.push(g);
    }
  }

  /** A quad (a b c d counter-clockwise seen from its front) coloured by a swatch. */
  quad(a: number[], b: number[], c: number[], d: number[], sw: Swatch): void {
    const [u, v] = SWATCH[sw];
    const n = new THREE.Vector3().crossVectors(new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize();
    for (const p of [a, b, c, a, c, d]) { this.P.push(p[0], p[1], p[2]); this.N.push(n.x, n.y, n.z); this.U.push(u, v); }
  }

  /** A triangle coloured by a swatch. */
  tri(a: number[], b: number[], c: number[], sw: Swatch): void {
    const [u, v] = SWATCH[sw];
    const n = new THREE.Vector3().crossVectors(new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize();
    for (const p of [a, b, c]) { this.P.push(p[0], p[1], p[2]); this.N.push(n.x, n.y, n.z); this.U.push(u, v); }
  }

  build(): THREE.BufferGeometry {
    if (this.P.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2));
      this.geos.push(g);
    }
    const out = this.geos.length ? mergeGeometries(this.geos, false) ?? new THREE.BufferGeometry() : new THREE.BufferGeometry();
    for (const g of this.geos) g.dispose();
    this.geos = [];
    this.P = []; this.N = []; this.U = [];
    out.computeBoundingSphere();
    return out;
  }
}

/** A kit model as a group of meshes on `mat` (shared geometry; nothing of its own to free). */
export function kitGroup(n: KitName, mat: THREE.Material, shadows = true): THREE.Group {
  const g = new THREE.Group();
  for (const p of parts(n)) {
    const mesh = new THREE.Mesh(p.geo, mat);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(p.m);
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    g.add(mesh);
  }
  return g;
}

/** A kit model with its own animation clips (door, lever, button, spikes): a full copy and a mixer. */
export function animated(n: KitName, mat: THREE.Material): { obj: THREE.Object3D; mixer: THREE.AnimationMixer; clips: Map<string, THREE.AnimationAction> } {
  const obj = model(key(n), { shadows: true });
  obj.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = mat; m.castShadow = true; m.receiveShadow = true; } });
  const mixer = new THREE.AnimationMixer(obj);
  const clips = new Map<string, THREE.AnimationAction>();
  for (const c of modelClipsOf(n)) { const a = mixer.clipAction(c); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; clips.set(c.name, a); }
  return { obj, mixer, clips };
}

export const modelClipsOf = (n: KitName | (typeof ALIENS)[number]): THREE.AnimationClip[] => modelClips(key(n));
