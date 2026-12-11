// Apex Cup: the 3D kit. Loads the Kenney Racing Kit 2.0 pieces (and a few Nature Kit trees and
// rocks), and merges static geometry: every placed piece's parts are transformed, their flat glTF
// colours baked into vertex colours, and the whole venue becomes a handful of meshes (one draw
// call for the ground pieces, one for the props, one for the bridges the camera can see through).
import Phaser from 'phaser';
import { THREE, model, loadKenney3d } from '@core/three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Every Racing Kit model the game uses (file names in racing-kit/models/gltf_format). */
export const RACING = [
  'roadstraight', 'roadstraightarrow', 'roadstraightlong', 'roadstartpositions', 'roadstart',
  'roadcornersmall', 'roadcornerlarge', 'roadcornerlarger', 'roadramp', 'roadramplongwall',
  'roadstraightbridge', 'roadstraightbridgemid', 'roadcrossing', 'roadsplit', 'roadstraightskew', 'roadcurved',
  'roadcornersmallsand', 'roadcornersmallwall', 'roadcornersmallborder',
  'roadcornerlargesand', 'roadcornerlargewall', 'roadcornerlargeborder', 'roadcornerlargeborderinner',
  'roadcornerlargersand', 'roadcornerlargerwall', 'roadcornerlargerborder', 'roadcornerlargerborderinner',
  'grandstand', 'grandstandcovered', 'grandstandawning', 'tent', 'tentlong', 'tentclosedlong', 'tentroofdouble',
  'flagcheckers', 'flagred', 'flaggreen', 'bannertowerred', 'bannertowergreen', 'billboard', 'billboardlow',
  'lightpostlarge', 'lightred', 'lightreddouble', 'pitsgarage', 'pitsgarageclosed', 'pitsoffice', 'pitsofficeroof',
  'treelarge', 'treesmall', 'pylon', 'radarequipment', 'camera_exclusive', 'overheadlights',
  'racecarred', 'racecargreen', 'racecarorange', 'racecarwhite',
] as const;

/** Nature Kit trees, rocks and bushes for the three looks (park, desert, autumn). */
export const NATURE = [
  'tree_default', 'tree_oak', 'tree_pineroundb', 'tree_default_fall', 'tree_oak_fall', 'tree_fat_fall',
  'cactus_tall', 'cactus_short', 'rock_largea', 'rock_larged', 'stone_tallc', 'plant_bush', 'plant_bushlarge', 'tree_palmtall',
] as const;

export const rk = (name: string): string => 'rk:' + name;
export const nk = (name: string): string => 'nk:' + name;

export function loadKit(load: Phaser.Loader.LoaderPlugin): void {
  for (const n of RACING) loadKenney3d(load, rk(n), 'racing-kit', n);
  for (const n of NATURE) loadKenney3d(load, nk(n), 'nature-kit', n);
}

// ------------------------------------------------------------------ model parts

/** How far the kit's colours are read as sRGB (0: as three.js loads them, 1: fully). */
const COLOR_DEPTH = 1;

interface Part { geo: THREE.BufferGeometry; color: THREE.Color; name: string }
const partsCache = new Map<string, Part[]>();

function flipWinding(g: THREE.BufferGeometry): THREE.BufferGeometry {
  for (const name of ['position', 'normal', 'color']) {
    const a = g.attributes[name];
    if (!a) continue;
    const n = a.itemSize, arr = a.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3 * n) for (let k = 0; k < n; k++) { const t = arr[i + n + k]; arr[i + n + k] = arr[i + 2 * n + k]; arr[i + 2 * n + k] = t; }
  }
  return g;
}

/** A model's meshes as non-indexed geometries in model space (position, normal), with their colour. */
export function partsOf(key: string): Part[] {
  let parts = partsCache.get(key);
  if (parts) return parts;
  const root = model(key, { shadows: false });
  root.updateMatrixWorld(true);
  parts = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    const add = (g: THREE.BufferGeometry, mat: THREE.Material) => {
      let ng = g.index ? g.toNonIndexed() : g.clone();
      for (const a of Object.keys(ng.attributes)) if (a !== 'position' && a !== 'normal') ng.deleteAttribute(a);
      if (!ng.attributes.normal) ng.computeVertexNormals();
      ng.applyMatrix4(m.matrixWorld);
      if (m.matrixWorld.determinant() < 0) ng = flipWinding(ng);
      // Kenney's colour factors were authored as sRGB values: read most of the way that way for
      // the kit's rich preview colours (read as linear they wash out to pastels)
      const base = ((mat as THREE.MeshStandardMaterial).color ?? new THREE.Color(1, 1, 1)).clone();
      const c = base.clone().lerp(base.clone().convertSRGBToLinear(), COLOR_DEPTH);
      parts!.push({ geo: ng, color: c, name: mat.name ?? '' });
    };
    if (mats.length === 1 || !m.geometry.groups.length) add(m.geometry, mats[0]);
    else for (const gr of m.geometry.groups) {
      const sub = m.geometry.clone();
      sub.clearGroups();
      if (sub.index) sub.setIndex(Array.from(sub.index.array).slice(gr.start, gr.start + gr.count));
      add(sub, mats[gr.materialIndex ?? 0]);
      sub.dispose();
    }
  });
  partsCache.set(key, parts);
  return parts;
}

/** Bounding box of a model's parts (model units). */
export function boxOf(key: string): THREE.Box3 {
  const b = new THREE.Box3();
  for (const p of partsOf(key)) { p.geo.computeBoundingBox(); b.union(p.geo.boundingBox!); }
  return b;
}

function bake(g: THREE.BufferGeometry, color: THREE.Color): THREE.BufferGeometry {
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = color.r; c[i * 3 + 1] = color.g; c[i * 3 + 2] = color.b; }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}

export const mat4 = (x: number, y: number, z: number, rotY = 0, s = 1): THREE.Matrix4 =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY), new THREE.Vector3(s, s, s));

/** Collects transformed model parts and builds one vertex-coloured mesh from them. */
export class Merger {
  private list: THREE.BufferGeometry[] = [];

  /** Adds a model; `tint` may recolour a part by its material name (null drops it). */
  add(key: string, m: THREE.Matrix4, tint?: (name: string, c: THREE.Color) => THREE.Color | null): void {
    const flip = m.determinant() < 0;
    for (const p of partsOf(key)) {
      const c = tint ? tint(p.name, p.color.clone()) : p.color;
      if (!c) continue;
      let g = p.geo.clone();
      g.applyMatrix4(m);
      if (flip) g = flipWinding(g);
      this.list.push(bake(g, c));
    }
  }

  /** Adds a plain geometry in one colour (or with its own colour attribute). */
  addGeo(g: THREE.BufferGeometry, color: number | null, m?: THREE.Matrix4): void {
    let ng = g.index ? g.toNonIndexed() : g.clone();
    for (const a of Object.keys(ng.attributes)) if (a !== 'position' && a !== 'normal' && a !== 'color') ng.deleteAttribute(a);
    if (!ng.attributes.normal) ng.computeVertexNormals();
    if (m) { ng.applyMatrix4(m); if (m.determinant() < 0) ng = flipWinding(ng); }
    if (color !== null || !ng.attributes.color) ng = bake(ng, new THREE.Color(color ?? 0xffffff));
    this.list.push(ng);
  }

  get empty(): boolean { return this.list.length === 0; }

  /** One mesh of everything added (the parts are freed). */
  build(mat: THREE.Material): THREE.Mesh | null {
    if (!this.list.length) return null;
    const merged = mergeGeometries(this.list, false);
    this.list.forEach((g) => g.dispose());
    this.list = [];
    if (!merged) return null;
    merged.computeBoundingSphere();
    return new THREE.Mesh(merged, mat);
  }
}

/** A race car as one geometry with vertex colours (wheels separately, so they can turn). */
export interface CarParts { body: THREE.BufferGeometry; wheels: Array<{ pos: THREE.Vector3; geo: THREE.BufferGeometry }> }
const carCache = new Map<string, CarParts>();

/**
 * The kit car centred on its wheelbase, standing on y = 0, facing +z: the body (the paint,
 * glass and trim) and one wheel geometry with the four wheel centres. Shared by every race (the
 * geometries live for the session; they are never in a world's freed set because each car mesh
 * is built from clones).
 */
export function carParts(key: string): CarParts {
  let cp = carCache.get(key);
  if (cp) return cp;
  const root = model(key, { shadows: false });
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2, y0 = box.min.y;
  const shift = new THREE.Matrix4().makeTranslation(-cx, -y0, -cz);
  const bodyGeos: THREE.BufferGeometry[] = [];
  const wheels: Array<{ pos: THREE.Vector3; geo: THREE.BufferGeometry }> = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const isWheel = /wheel/i.test(o.name) || /wheel/i.test(o.parent?.name ?? '');
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    const geos: THREE.BufferGeometry[] = [];
    const add = (g: THREE.BufferGeometry, mat: THREE.Material) => {
      const ng = g.index ? g.toNonIndexed() : g.clone();
      for (const a of Object.keys(ng.attributes)) if (a !== 'position' && a !== 'normal') ng.deleteAttribute(a);
      geos.push(bake(ng, ((mat as THREE.MeshStandardMaterial).color ?? new THREE.Color(1, 1, 1)).clone()));
    };
    if (mats.length === 1 || !m.geometry.groups.length) add(m.geometry, mats[0]);
    else for (const gr of m.geometry.groups) {
      const sub = m.geometry.clone();
      sub.clearGroups();
      if (sub.index) sub.setIndex(Array.from(sub.index.array).slice(gr.start, gr.start + gr.count));
      add(sub, mats[gr.materialIndex ?? 0]);
      sub.dispose();
    }
    const one = mergeGeometries(geos, false)!;
    geos.forEach((g) => g.dispose());
    if (isWheel) {
      const node = /wheel/i.test(o.name) ? o : o.parent!;
      const c = new THREE.Vector3();
      one.computeBoundingBox();
      one.boundingBox!.getCenter(c);
      // the wheel's centre in car space
      const wc = c.clone().applyMatrix4(m.matrixWorld).applyMatrix4(shift);
      // each wheel's own geometry centred on its axle (the left and right hubs face out)
      const g = one.clone();
      g.applyMatrix4(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
      g.applyMatrix4(new THREE.Matrix4().extractRotation(m.matrixWorld));
      wheels.push({ pos: wc, geo: g });
      one.dispose();
      void node;
    } else {
      one.applyMatrix4(m.matrixWorld);
      one.applyMatrix4(shift);
      bodyGeos.push(one);
    }
  });
  const body = mergeGeometries(bodyGeos, false)!;
  bodyGeos.forEach((g) => g.dispose());
  cp = { body, wheels };
  carCache.set(key, cp);
  return cp;
}
