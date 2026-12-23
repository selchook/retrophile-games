// Making Waves: the 3D models. Kenney's Watercraft Kit 2.1 (CC0, public/assets/kenney/watercraft-kit)
// for everything afloat, with palms and rocks from the Pirate Kit, pines from the Nature Kit, sheds
// from the City Kit Industrial, houses from the Suburban kit, stands from the Racing Kit, and Mini
// Characters for the people. Still things are merged per colour map (Scenery), so a whole harbour is
// a handful of draws; boats keep their own parts (a sail and a fan that move).
import Phaser from 'phaser';
import { THREE, model, loadModel, hasModel, loadCharacter3d, loadMiniCharacter } from '@core/three';
import { kenney } from '@core';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BOATS, RIVALS } from './defs';

export const WATER = [
  ...BOATS.map((b) => `boat-speed-${b.id}`),
  'boat-fan', 'boat-sail-a', 'boat-sail-b', 'boat-tow-a', 'boat-tow-b', 'boat-fishing-small', 'boat-house-a', 'boat-house-b', 'boat-house-c', 'boat-house-d',
  'boat-row-large', 'boat-row-small', 'boat-tug-a', 'boat-tug-b', 'boat-tug-c', 'ship-cargo-a', 'ship-cargo-b', 'ship-cargo-c', 'ship-ocean-liner',
  'cargo-container-a', 'cargo-container-b', 'cargo-container-c', 'cargo-pile-a', 'cargo-pile-b',
  'buoy', 'buoy-flag', 'gate', 'gate-finish', 'ramp', 'ramp-wide', 'arrow', 'arrow-standing',
];
const OTHER: Record<string, string[]> = {
  'pirate-kit': ['palm-bend', 'palm-detailed-bend', 'palm-straight', 'rocks-sand-a', 'rocks-sand-b', 'rocks-a', 'rocks-b', 'structure-platform-dock'],
  'nature-kit': ['tree_pinetalla_detailed', 'tree_pinetallb_detailed', 'tree_pinerounda', 'plant_bushlarge'],
  'city-kit-industrial': ['building-a', 'building-g', 'building-s', 'chimney-medium'],
  'city-kit-suburban': ['building-type-a', 'building-type-c', 'building-type-k'],
  'racing-kit': ['grandstandawning', 'tentlong', 'flagred', 'flaggreen', 'flagcheckers'],
  'holiday-kit': ['lantern'],
};
const key = (n: string): string => 'mw:' + n;
export const kitNames = (): string[] => [...WATER, ...Object.entries(OTHER).flatMap(([k, l]) => l.map((n) => `${k}/${n}`))];

export function loadKit(load: Phaser.Loader.LoaderPlugin): void {
  for (const n of WATER) loadModel(load, key(n), kenney(`watercraft-kit/models/gltf_format/${n}.glb`));
  for (const [k, l] of Object.entries(OTHER)) for (const n of l) loadModel(load, key(`${k}/${n}`), kenney(`${k}/models/gltf_format/${n}.glb`));
  loadCharacter3d(load);
  for (const r of RIVALS) loadMiniCharacter(load, r.model);
}
export const kitReady = (): boolean => kitNames().every((n) => hasModel(key(n)));

export interface KitPart { geo: THREE.BufferGeometry; m: THREE.Matrix4; name: string; map: THREE.Texture | null; color: THREE.Color; pivot: THREE.Vector3 }
const cache = new Map<string, KitPart[]>();
const boxes = new Map<string, THREE.Box3>();

/** A model's meshes with their matrices in the model's space. */
export function parts(n: string): KitPart[] {
  let p = cache.get(n);
  if (p) return p;
  p = [];
  const b = new THREE.Box3();
  if (hasModel(key(n))) {
    const root = model(key(n), { shadows: false });
    root.updateMatrixWorld(true);
    const inv = root.matrixWorld.clone().invert();
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial;
      if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
      const mm = inv.clone().multiply(m.matrixWorld);
      m.geometry.computeBoundingBox();
      b.union(m.geometry.boundingBox!.clone().applyMatrix4(mm));
      let node: THREE.Object3D = m;
      while (!node.name && node.parent) node = node.parent;
      p!.push({ geo: m.geometry, m: mm, name: node.name, map: mat.map ?? null, color: mat.color.clone(), pivot: new THREE.Vector3().setFromMatrixPosition(mm) });
    });
  }
  cache.set(n, p);
  boxes.set(n, b);
  return p;
}
export function bounds(n: string): THREE.Box3 { parts(n); return boxes.get(n)!; }

/** The Watercraft Kit's own colour map. */
export const waterMap = (): THREE.Texture | null => parts('buoy')[0]?.map ?? null;

const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sc = new THREE.Vector3();
export function at(x: number, y: number, z: number, rot = 0, s: number | [number, number, number] = 1): THREE.Matrix4 {
  if (typeof s === 'number') sc.set(s, s, s); else sc.set(...s);
  return new THREE.Matrix4().compose(v.set(x, y, z), q.setFromAxisAngle(up, rot), sc);
}

/** Collects placed models and coloured shapes and builds one mesh per colour map. */
export class Scenery {
  private by = new Map<THREE.Texture | null, THREE.BufferGeometry[]>();

  /** Stands a model with the middle of its footprint at (x, z) on height y. */
  put(n: string, x: number, y: number, z: number, rot = 0, s: number | [number, number, number] = 1): this {
    const b = bounds(n);
    const m = at(x, y, z, rot, s).multiply(new THREE.Matrix4().makeTranslation(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2));
    return this.model(n, m);
  }

  model(n: string, m: THREE.Matrix4): this {
    for (const p of parts(n)) this.add(p.geo, m.clone().multiply(p.m), p.map, p.map ? null : p.color);
    return this;
  }

  add(geo: THREE.BufferGeometry, m: THREE.Matrix4, map: THREE.Texture | null, color: THREE.Color | null): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    const keep = map ? ['position', 'normal', 'uv'] : ['position', 'normal', 'color'];
    for (const a of Object.keys(g.attributes)) if (!keep.includes(a)) g.deleteAttribute(a);
    const n = g.attributes.position.count;
    if (map && !g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (!map && !g.attributes.color) {
      const c = new Float32Array(n * 3), k = color ?? new THREE.Color(1, 1, 1);
      for (let i = 0; i < n; i++) k.toArray(c, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    g.applyMatrix4(m);
    let l = this.by.get(map);
    if (!l) this.by.set(map, (l = []));
    l.push(g);
    return this;
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, rot = 0): this {
    const g = new THREE.BoxGeometry(w, h, d);
    this.add(g, at(x, y + h / 2, z, rot), null, new THREE.Color(color));
    g.dispose();
    return this;
  }

  build(parent: THREE.Object3D, o: { cast?: boolean; receive?: boolean; flat?: boolean } = {}): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    for (const [map, list] of this.by) {
      const g = mergeGeometries(list, false);
      for (const x of list) x.dispose();
      if (!g) continue;
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, map ? new THREE.MeshLambertMaterial({ map }) : new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: o.flat ?? false }));
      mesh.castShadow = o.cast ?? false;
      mesh.receiveShadow = o.receive ?? false;
      mesh.matrixAutoUpdate = false;
      parent.add(mesh);
      out.push(mesh);
    }
    this.by.clear();
    return out;
  }
}

/** One geometry for a whole one-map model, its middle over the origin (for instanced copies). */
export function whole(n: string): THREE.BufferGeometry {
  const list = parts(n).map((p) => {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
    return g.applyMatrix4(p.m);
  });
  const g = mergeGeometries(list, false) ?? new THREE.BufferGeometry();
  for (const x of list) x.dispose();
  return g;
}
