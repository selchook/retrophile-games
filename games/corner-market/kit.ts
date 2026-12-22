// Corner Market: the 3D kit. Kenney's Mini Shop 2.1 (CC0, public/assets/kenney/mini-shop): the
// displays, the carts, the till, the walls, the floor and the employee; Kenney Mini Characters for
// the shoppers and for the player's own character.
//   - Every shop model shares one colour map, so the still things (walls, floor, carts, decor)
//     merge into one mesh drawn with one material.
//   - The displays are cloned whole: their goods are separate meshes the view hides as the stock
//     runs down.
// Geometries come from the loaded models and are shared for the page's life (World3D never frees a
// loaded model's resources); merged geometries belong to the shop that made them.
import Phaser from 'phaser';
import { THREE, model, loadModel, hasModel, loadCharacter3d, loadMiniCharacter, playerCharacter3d } from '@core/three';
import { kenney } from '@core';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const KIT = [
  'bottle-return', 'cash-register-self', 'cash-register', 'clothing-rack', 'clothing-table', 'column',
  'display-bread', 'display-cans', 'display-flowers', 'display-fruit', 'display-small',
  'fence-door-rotate', 'fence', 'floor-wood', 'floor', 'freezer', 'freezers-standing', 'gacha-machine',
  'hand-truck', 'mannequin', 'shelf-bags', 'shelf-boxes', 'shelf-end', 'shopping-basket', 'shopping-cart',
  'wall-corner', 'wall-door-rotate', 'wall-window', 'wall', 'character-employee',
] as const;
export type KitName = (typeof KIT)[number];

/** The shoppers' looks (Mini Characters; the player's own model is never one of them). */
export const LOOKS = [
  'character-female-a', 'character-male-a', 'character-female-b', 'character-male-c', 'character-female-c',
  'character-male-e', 'character-female-d', 'character-male-b', 'character-female-e', 'character-male-d',
] as const;

const key = (n: string): string => 'cm:' + n;
export const kitKey = (n: KitName): string => key(n);

export function loadKit(load: Phaser.Loader.LoaderPlugin): void {
  for (const n of KIT) loadModel(load, key(n), kenney(`mini-shop/models/gltf_format/${n}.glb`));
  for (const n of LOOKS) loadMiniCharacter(load, n);
  loadCharacter3d(load);
}

export const kitReady = (): boolean => KIT.every((n) => hasModel(key(n)));

/** The shoppers' model keys, without the player's own look. */
export function shopperKeys(): string[] {
  const mine = playerCharacter3d();
  return LOOKS.map((n) => 'mini:' + n).filter((k) => k !== mine && hasModel(k));
}

// ------------------------------------------------------------------ parts and the colour map

interface Part { geo: THREE.BufferGeometry; m: THREE.Matrix4; name: string; glass: boolean }
const partCache = new Map<string, Part[]>();
let colormap: THREE.Texture | null = null;
const box = new Map<string, THREE.Box3>();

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
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const mat = mats[0] as THREE.MeshStandardMaterial;
      if (mat?.map) { mat.map.colorSpace = THREE.SRGBColorSpace; colormap ??= mat.map; }
      p!.push({ geo: m.geometry, m: inv.clone().multiply(m.matrixWorld), name: m.name, glass: !mat?.map });
    });
    const b = new THREE.Box3();
    for (const q of p) { q.geo.computeBoundingBox(); b.union(q.geo.boundingBox!.clone().applyMatrix4(q.m)); }
    box.set(n, b);
  }
  partCache.set(n, p);
  return p;
}

/** A model's bounds in its own space. */
export function bounds(n: KitName): THREE.Box3 { parts(n); return box.get(n) ?? new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(1, 1, 1)); }

/** The kit's shared colour map. */
export function kitMap(): THREE.Texture | null { parts('wall'); return colormap; }

const tv = new THREE.Vector3(), tq = new THREE.Quaternion(), ts = new THREE.Vector3(), upV = new THREE.Vector3(0, 1, 0);

/**
 * A matrix that stands a model with the centre of its footprint at (x, z), on y, turned by `rot`
 * (models face +z), scaled by s.
 */
export function placeModel(n: KitName, x: number, y: number, z: number, rot = 0, s: number | [number, number, number] = 1): THREE.Matrix4 {
  const b = bounds(n);
  const c = new THREE.Vector3((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2);
  if (typeof s === 'number') ts.set(s, s, s); else ts.set(s[0], s[1], s[2]);
  const m = new THREE.Matrix4().compose(tv.set(x, y, z), tq.setFromAxisAngle(upV, rot), ts);
  return m.multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
}

/** Accumulates placed kit parts into one geometry (position, normal, uv); glass parts are left out. */
export class Merger {
  private geos: THREE.BufferGeometry[] = [];

  model(n: KitName, m: THREE.Matrix4, only?: (name: string) => boolean): void {
    for (const p of parts(n)) {
      if (p.glass || (only && !only(p.name))) continue;
      const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
      for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal' && a !== 'uv') g.deleteAttribute(a);
      g.applyMatrix4(m.clone().multiply(p.m));
      this.geos.push(g);
    }
  }

  build(): THREE.BufferGeometry {
    const out = this.geos.length ? mergeGeometries(this.geos, false) ?? new THREE.BufferGeometry() : new THREE.BufferGeometry();
    for (const g of this.geos) g.dispose();
    this.geos = [];
    out.computeBoundingSphere();
    return out;
  }
}

/** A kit model as a group of meshes (shared geometry; nothing of its own to free), placed by `m`. */
export function kitGroup(n: KitName, mat: THREE.Material, glassMat: THREE.Material, m: THREE.Matrix4, shadows = true): THREE.Group {
  const g = new THREE.Group();
  g.matrixAutoUpdate = false;
  g.matrix.copy(m);
  for (const p of parts(n)) {
    const mesh = new THREE.Mesh(p.geo, p.glass ? glassMat : mat);
    mesh.name = p.name;
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(p.m);
    mesh.castShadow = shadows && !p.glass;
    mesh.receiveShadow = shadows;
    g.add(mesh);
  }
  return g;
}
