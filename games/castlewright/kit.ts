// Castlewright: the 3D kit. Kenney's Castle Kit (CC0) for every piece of the castle, the island's
// trees, rocks and hills; Kenney's Fantasy Town Kit (CC0) for the cottages; Kenney Mini Characters
// for the mason (the player's own character) and the villagers. Every model is its own small GLB,
// loaded under the Ayvago boot screen.
//   - A model becomes its parts (geometry and where it sits in the model); every part of a kit is
//     drawn with one shared material on the kit's colour map, so a piece is a handful of meshes and
//     the island's still things (ground, cliffs, trees, rocks, hills) merge into one mesh.
//   - Pieces are built here (pieceModel) so the board, the ghost and the tray's thumbnails share them.
//     Walls tile themselves from their neighbours: straight, corner, junction and end pieces.
// Geometries come from the loaded models and are shared for the page's life (World3D never frees
// a loaded model's resources); merged geometries belong to the board that made them.
import Phaser from 'phaser';
import { THREE, model, loadModel, hasModel, loadCharacter3d, loadMiniCharacter } from '@core/three';
import { kenney } from '@core';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PieceId } from './defs';

/** Castle Kit models (public/assets/kenney/castle-kit/models/gltf_format). */
export const CASTLE = [
  'wall', 'wall-corner', 'wall-half', 'tower-square', 'tower-base', 'tower-top', 'tower-hexagon-roof',
  'tower-square-arch', 'tower-square-top', 'metal-gate', 'flag', 'flag-pennant', 'flag-banner-short', 'flag-banner-long',
  'tower-square-base-border', 'tower-square-mid-door', 'tower-square-mid-windows', 'tower-square-top-roof-high-windows',
  'bridge-straight', 'ground-hills', 'rocks-large', 'rocks-small', 'tree-large', 'tree-small', 'tree-log', 'tree-trunk',
] as const;
/** Fantasy Town Kit models (the cottages and a few props). */
export const TOWN = ['wall-wood-door', 'wall-wood-window-shutters', 'wall-wood', 'roof-high-gable', 'chimney'] as const;
/** The villagers who stroll in the courtyards. */
export const VILLAGERS = ['character-female-a', 'character-male-b', 'character-female-c'] as const;

const ck = (n: string): string => 'cw:' + n;
const tk = (n: string): string => 'cwt:' + n;

export function loadKit(load: Phaser.Loader.LoaderPlugin): void {
  for (const n of CASTLE) loadModel(load, ck(n), kenney(`castle-kit/models/gltf_format/${n}.glb`));
  for (const n of TOWN) loadModel(load, tk(n), kenney(`fantasy-town-kit/models/gltf_format/${n}.glb`));
  loadCharacter3d(load);
  for (const v of VILLAGERS) loadMiniCharacter(load, v);
}

export const kitReady = (): boolean => CASTLE.every((n) => hasModel(ck(n))) && TOWN.every((n) => hasModel(tk(n)));

// ------------------------------------------------------------------ parts and materials

interface Part { geo: THREE.BufferGeometry; m: THREE.Matrix4 }
const partCache = new Map<string, Part[]>();
const maps: { castle: THREE.Texture | null; town: THREE.Texture | null } = { castle: null, town: null };

/** A model's meshes: shared geometry and each one's matrix in the model's space. */
function parts(key: string): Part[] {
  let p = partCache.get(key);
  if (p) return p;
  p = [];
  if (hasModel(key)) {
    const root = model(key, { shadows: false });
    root.updateMatrixWorld(true);
    const inv = root.matrixWorld.clone().invert();
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      p!.push({ geo: m.geometry, m: inv.clone().multiply(m.matrixWorld) });
      const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial;
      if (mat?.map) {
        mat.map.colorSpace = THREE.SRGBColorSpace;
        if (key.startsWith('cw:')) maps.castle ??= mat.map; else maps.town ??= mat.map;
      }
    });
  }
  partCache.set(key, p);
  return p;
}

/** The materials one world uses (the world frees them when it shuts down). */
export interface KitMats {
  castle: THREE.MeshLambertMaterial;
  town: THREE.MeshLambertMaterial;
  ghost: THREE.MeshLambertMaterial;
  ghostTown: THREE.MeshLambertMaterial;
}

export function kitMats(): KitMats {
  parts(ck('wall'));
  parts(tk('roof-high-gable'));
  const ghost = { transparent: true, opacity: 0.55, depthWrite: false, emissive: 0x2a5a90, emissiveIntensity: 0.55 };
  return {
    castle: new THREE.MeshLambertMaterial({ map: maps.castle }),
    town: new THREE.MeshLambertMaterial({ map: maps.town }),
    ghost: new THREE.MeshLambertMaterial({ map: maps.castle, ...ghost }),
    ghostTown: new THREE.MeshLambertMaterial({ map: maps.town, ...ghost }),
  };
}

/** The castle kit's colour map (for the island's own quads, coloured by a swatch of it). */
export const castleMap = (): THREE.Texture | null => { parts(ck('wall')); return maps.castle; };

/** Swatches of the castle kit's colour map (u, v of a flat patch), for the island's own faces. */
export const SWATCH = {
  grass: [0.031, 0.58], grass2: [0.094, 0.53], grassDark: [0.094, 0.70], sand: [0.906, 0.80], sandDark: [0.844, 0.80],
  dirt: [0.656, 0.80], dirtDark: [0.719, 0.95], stone: [0.156, 0.80], court: [0.78, 0.78], water: [0.53, 0.58],
} as const;
export type Swatch = keyof typeof SWATCH;

const tv = new THREE.Vector3(), tq = new THREE.Quaternion(), ts = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

/** A matrix from a place, a turn about y and a scale (uniform, or [x, y, z]). */
export function place(x: number, y: number, z: number, rot = 0, s: number | [number, number, number] = 1): THREE.Matrix4 {
  if (typeof s === 'number') ts.set(s, s, s); else ts.set(s[0], s[1], s[2]);
  return new THREE.Matrix4().compose(tv.set(x, y, z), tq.setFromAxisAngle(up, rot), ts);
}

// ------------------------------------------------------------------ merging still things

/** Accumulates placed model parts and own quads into one geometry (position, normal, uv). */
export class Merger {
  private geos: THREE.BufferGeometry[] = [];
  private P: number[] = [];
  private N: number[] = [];
  private U: number[] = [];

  /** A kit model placed by `m` (castle kit: `key` without the prefix). */
  model(name: string, m: THREE.Matrix4, town = false): void {
    for (const p of parts(town ? tk(name) : ck(name))) {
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
    out.computeBoundingSphere();
    return out;
  }
}

// ------------------------------------------------------------------ the pieces

/** Which of a cell's four sides link on: east (+x), south (+z), west (−x), north (−z). */
export interface Sides { e: boolean; s: boolean; w: boolean; n: boolean }

/** A wall's look from its links: the kit piece and its turn. */
export function wallShape(l: Sides): { name: string; rot: number } {
  const n = +l.e + +l.s + +l.w + +l.n;
  if (n >= 3) return { name: 'tower-square', rot: 0 };
  if (n === 2 && !(l.e && l.w) && !(l.n && l.s)) {
    // the corner piece joins west and south; turn it onto the two sides that link
    const rot = l.w && l.s ? 0 : l.s && l.e ? Math.PI / 2 : l.e && l.n ? Math.PI : -Math.PI / 2;
    return { name: 'wall-corner', rot };
  }
  // the straight wall runs along z
  return { name: 'wall', rot: l.e || l.w ? Math.PI / 2 : 0 };
}

export interface PieceLook {
  piece: Exclude<PieceId, 'banner'>;
  sides: Sides;
  level: number;
  banner: boolean;
  /** A gate's run ('x': the wall runs left and right, the way through goes along z). */
  axis?: 'x' | 'z' | null;
  /** On a hill: lifted a little. */
  hill?: boolean;
}

export interface PieceModel {
  g: THREE.Group;
  /** The banner's cloth (it flutters). */
  flag?: THREE.Object3D;
  /** The tower's top, where a banner flies (local y). */
  top: number;
}

/** Builds a piece from its kit models, in `mats` (the board's own, or the ghost's see-through ones). */
export function pieceModel(look: PieceLook, castle: THREE.Material, town: THREE.Material): PieceModel {
  const g = new THREE.Group();
  const add = (name: string, m: THREE.Matrix4, isTown = false, parent: THREE.Object3D = g): THREE.Object3D => {
    const holder = new THREE.Group();
    holder.matrixAutoUpdate = false;
    holder.matrix.copy(m);
    for (const p of parts(isTown ? tk(name) : ck(name))) {
      const mesh = new THREE.Mesh(p.geo, isTown ? town : castle);
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(p.m);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      holder.add(mesh);
    }
    parent.add(holder);
    return holder;
  };
  let top = 1.31, flag: THREE.Object3D | undefined;
  const y0 = look.hill ? 0.08 : 0;
  switch (look.piece) {
    case 'wall': {
      const s = wallShape(look.sides);
      add(s.name, place(0, y0, 0, s.rot));
      break;
    }
    case 'bridge': {
      const along = look.sides.n || look.sides.s ? (look.sides.e || look.sides.w ? 0 : Math.PI / 2) : 0;
      add('bridge-straight', place(0, -0.2, 0, along, [1.07, 1, 1.07]));
      top = 0.98;
      break;
    }
    case 'tower': {
      const L = Math.max(1, look.level);
      let y = y0;
      for (let k = 0; k < L; k++) {
        const s = k === 0 ? 1 : 0.86 - (k - 1) * 0.08;
        add('tower-base', place(0, y, 0, k * 0.7, [s, k === 0 ? 1 : 0.78, s]));
        y += k === 0 ? 1.31 : 1.31 * 0.78;
      }
      const s = L === 1 ? 1 : 0.86 - (L - 2) * 0.08;
      if (L >= 3) { add('tower-hexagon-roof', place(0, y - 0.02, 0, 0, s * 1.06)); top = y + 0.8 * s; }
      else { add('tower-top', place(0, y, 0, 0, s)); top = y + 0.1; }
      break;
    }
    case 'gate': {
      const rot = look.axis === 'z' ? Math.PI / 2 : 0;
      add('tower-square-arch', place(0, 0, 0, rot, [1.07, 1.0, 1.07]));
      add('tower-square-top', place(0, 1.01, 0, rot));
      // the portcullis across the way through (it spans z: turned for a run along x)
      add('metal-gate', place(0, 0, 0, look.axis === 'z' ? 0 : Math.PI / 2, [1, 1.05, 1]));
      add('flag-banner-short', place(0, 0.48, look.axis === 'z' ? 0 : 0.52, look.axis === 'z' ? 0 : Math.PI / 2, 0.9));
      top = 1.31;
      break;
    }
    case 'keep': {
      add('tower-square-base-border', place(0, y0, 0));
      add('tower-square-mid-door', place(0, y0 + 0.45, 0, 0, [1.07, 1, 1.07]));
      add('tower-square-mid-windows', place(0, y0 + 1.46, 0, Math.PI / 2, [1.07, 1, 1.07]));
      add('tower-square-top-roof-high-windows', place(0, y0 + 2.47, 0));
      add('flag-banner-long', place(0.54, y0 + 0.35, 0, 0, 0.8));
      add('flag-banner-long', place(-0.54, y0 + 0.35, 0, Math.PI, 0.8));
      top = y0 + 3.5;
      break;
    }
    case 'cottage': {
      const s = 0.74;
      const c = new THREE.Group();
      c.position.y = y0;
      c.scale.setScalar(s);
      g.add(c);
      // the four wooden walls (each panel stands on its cell's +x edge in the kit), the roof and a chimney
      add('wall-wood-door', place(0, 0, 0, -Math.PI / 2), true, c);
      add('wall-wood-window-shutters', place(0, 0, 0, 0), true, c);
      add('wall-wood-window-shutters', place(0, 0, 0, Math.PI), true, c);
      add('wall-wood', place(0, 0, 0, Math.PI / 2), true, c);
      add('roof-high-gable', place(0, 1, 0, 0), true, c);
      add('chimney', place(-0.08, 0.72, -0.2, 0, 0.85), true, c);
      top = y0 + 2 * s;
      break;
    }
  }
  if (look.banner && look.piece === 'tower') {
    const f = add('flag', place(0, top, 0, -0.6, 1.1));
    flag = f;
  }
  return { g, flag, top };
}

/** Frees a piece's own objects (its geometries are the kit's, shared; materials belong to the world). */
export function dropPiece(m: PieceModel): void {
  m.g.removeFromParent();
}
