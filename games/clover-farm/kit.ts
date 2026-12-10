// Clover Farm: the 3D models and how they are drawn. Loads the Quaternius farm buildings, animals and
// nature pack, the hens, the Kenney crop stages, food, a truck and the Hexagon Kit tiles of the far
// country, and the player's Mini Character; gives every flat-coloured model one shared matte
// material (textured Kenney models are baked to vertex colours from their colour map); merges the
// static scenery into a few meshes; and wraps the rigged animals and the farmer in an
// AnimationMixer that plays their own clips (never an attack, hit or death clip).
import Phaser from 'phaser';
import { asset } from '@core';
import { THREE, model, modelClips, loadModel, loadCharacter3d, loadKenney3d, playerCharacter3d } from '@core/three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AnimalKind, CropId, VisitorKind } from './defs';

export const NATURE = 'cf-nature';
export const BUILD = 'cf-build';

/** The rigged animals: model key, file, height in metres. */
export type Beast = AnimalKind | VisitorKind | 'dog' | 'donkeyStall' | 'horseWhite';
export const BEASTS: Record<Beast, { key: string; url: string; h: number; textured?: boolean }> = {
  chicken: { key: 'cf-chicken', url: 'oga/mess110-chicken/chicken.glb', h: 0.95, textured: true },
  cow: { key: 'cf-cow', url: 'quaternius/animated-animals/cow.glb', h: 1.55 },
  sheep: { key: 'cf-sheep', url: 'quaternius/farm-animals/sheep.glb', h: 1.05 },
  alpaca: { key: 'cf-alpaca', url: 'quaternius/animated-animals/alpaca.glb', h: 1.75 },
  llama: { key: 'cf-llama', url: 'quaternius/farm-animals/llama.glb', h: 1.85 },
  donkey: { key: 'cf-donkey', url: 'quaternius/animated-animals/donkey.glb', h: 1.45 },
  donkeyStall: { key: 'cf-donkey', url: 'quaternius/animated-animals/donkey.glb', h: 1.45 },
  horse: { key: 'cf-horse', url: 'quaternius/animated-animals/horse.glb', h: 1.9 },
  horseWhite: { key: 'cf-horse-white', url: 'quaternius/animated-animals/horse-white.glb', h: 1.9 },
  bull: { key: 'cf-bull', url: 'quaternius/animated-animals/bull.glb', h: 1.7 },
  dog: { key: 'cf-shiba', url: 'quaternius/animated-animals/shiba.glb', h: 0.72 },
  fox: { key: 'cf-fox', url: 'quaternius/animated-animals/fox.glb', h: 0.62 },
  deer: { key: 'cf-deer', url: 'quaternius/animated-animals/deer.glb', h: 1.65 },
};

/** Crop stages: Kenney Nature Kit names, 'nt:' the nature pack, 'fk:' the Kenney Food Kit (the last is the ripe look). */
export const CROP_MODELS: Record<CropId, string[]> = {
  wheat: ['crops_wheatstagea', 'crops_wheatstageb', 'nt:Wheat'],
  carrot: ['crops_leafsstagea', 'crops_leafsstageb', 'crop_carrot'],
  corn: ['crops_cornstagea', 'crops_cornstageb', 'crops_cornstagec', 'crops_cornstaged'],
  pumpkin: ['crops_leafsstagea', 'crops_leafsstageb', 'crop_pumpkin'],
  tomato: ['crops_leafsstagea', 'crops_leafsstageb', 'fk:tomato'],
  cabbage: ['crops_leafsstagea', 'fk:cabbage'],
  melon: ['crops_leafsstagea', 'crops_leafsstageb', 'crop_melon'],
};
/** Each crop model's scale on the plot (Kenney units are small). */
export const CROP_SCALE: Record<string, number> = {
  crops_wheatstagea: 2.3, crops_wheatstageb: 2.3, 'nt:Wheat': 1.1, crops_leafsstagea: 2.3, crops_leafsstageb: 2.3,
  crop_carrot: 2.1, crops_cornstagea: 2.1, crops_cornstageb: 2.1, crops_cornstagec: 2.1, crops_cornstaged: 1.9, crop_pumpkin: 2.2,
  'fk:tomato': 1.5, 'fk:cabbage': 1.5, crop_melon: 2.1,
};
const KENNEY_CROPS = [...new Set(Object.values(CROP_MODELS).flat().filter((m) => !m.includes(':')))];
/** Kenney models from other kits: food (crops and the pictures), the farm's vehicles, decor pieces. */
const FOOD = ['tomato', 'cabbage', 'bread', 'cupcake', 'soda'];
const CARS = ['truckflat', 'tractor'];
const NATURE_KIT = ['fence_simple', 'flower_reda', 'flower_yellowa', 'flower_purplea', 'flower_redb', 'flower_yellowb', 'pot_large', 'pot_small', 'statue_column', 'log_stack', 'log_stacklarge', 'sign', 'bridge_wood'];
/** Hexagon Kit tiles of the far country round the farm. */
export const HEX_TILES = ['grass', 'grass-forest', 'grass-hill', 'stone-hill', 'stone-mountain', 'stone-rocks', 'water', 'water-rocks', 'water-island', 'sand', 'river-straight', 'dirt'] as const;

export function loadKit(l: Phaser.Loader.LoaderPlugin): void {
  loadModel(l, NATURE, asset('quaternius/nature-pack/nature.glb'));
  loadModel(l, BUILD, asset('quaternius/farm-buildings/farm-buildings.glb'));
  const seen = new Set<string>();
  for (const b of Object.values(BEASTS)) if (!seen.has(b.key)) { seen.add(b.key); loadModel(l, b.key, asset(b.url)); }
  for (const m of [...KENNEY_CROPS, ...NATURE_KIT]) loadKenney3d(l, 'cf-' + m, 'nature-kit', m);
  for (const m of FOOD) loadKenney3d(l, 'cf-fk-' + m, 'food-kit', m);
  for (const m of CARS) loadKenney3d(l, 'cf-ck-' + m, 'car-kit', m);
  for (const m of HEX_TILES) loadKenney3d(l, 'cf-hx-' + m, 'hexagon-kit', m);
  loadCharacter3d(l);
}

// ------------------------------------------------------------------ materials

let flatMat: THREE.MeshLambertMaterial | null = null;
/** One matte, flat-shaded vertex-colour material for every merged model (they have no normals). */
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

// ------------------------------------------------------------------ geometry from the models

const _m = new THREE.Matrix4();
const _c = new THREE.Color();

/** Reads a texture's pixels once, to bake its colours into vertex colours. */
const pixels = new Map<unknown, { w: number; h: number; d: Uint8ClampedArray }>();
function texSampler(tex: THREE.Texture): ((u: number, v: number, out: THREE.Color) => void) | null {
  const img = tex.image as (CanvasImageSource & { width: number; height: number }) | undefined;
  if (!img || !img.width) return null;
  let p = pixels.get(img);
  if (!p) {
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0);
    p = { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data };
    pixels.set(img, p);
  }
  const P = p;
  return (u, v, out) => {
    const x = Math.max(0, Math.min(P.w - 1, Math.floor((u - Math.floor(u)) * P.w)));
    const y = Math.max(0, Math.min(P.h - 1, Math.floor((v - Math.floor(v)) * P.h)));
    const k = (y * P.w + x) * 4;
    out.setRGB(P.d[k] / 255, P.d[k + 1] / 255, P.d[k + 2] / 255, THREE.SRGBColorSpace);
  };
}

/** A model's meshes as one geometry with float positions and vertex colours, in the model's own space. */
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
    const P = src.attributes.position, C = src.attributes.color, N = src.attributes.normal, UV = src.attributes.uv;
    for (let i = 0; i < n; i++) { pos[i * 3] = P.getX(i); pos[i * 3 + 1] = P.getY(i); pos[i * 3 + 2] = P.getZ(i); }
    if (C) for (let i = 0; i < n; i++) { col[i * 3] = C.getX(i); col[i * 3 + 1] = C.getY(i); col[i * 3 + 2] = C.getZ(i); }
    else {
      // material colours per group, or the colour map's swatch under each vertex (Kenney colormap kits)
      const groups = src.groups.length ? src.groups : [{ start: 0, count: src.index ? src.index.count : n, materialIndex: 0 }];
      for (const gr of groups) {
        const mat = mats[gr.materialIndex ?? 0] as THREE.MeshStandardMaterial;
        const sample = mat.map && UV ? texSampler(mat.map) : null;
        if (!sample) _c.copy(mat.color ?? _c.set(0xffffff));
        for (let k = gr.start; k < gr.start + gr.count; k++) {
          const v = src.index ? src.index.getX(k) : k;
          if (sample) { sample(UV.getX(v), UV.getY(v), _c); if (mat.color) _c.multiply(mat.color); }
          col[v * 3] = _c.r; col[v * 3 + 1] = _c.g; col[v * 3 + 2] = _c.b;
        }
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
    parts.push(g.index ? g.toNonIndexed() : g);
  });
  if (!keepNormals) for (const p of parts) if (p.attributes.normal) p.deleteAttribute('normal');
  const same = parts.every((p) => !!p.attributes.normal === !!parts[0].attributes.normal);
  if (!same) for (const p of parts) if (p.attributes.normal) p.deleteAttribute('normal');
  const out = parts.length === 1 ? parts[0] : mergeGeometries(parts, false)!;
  for (const p of parts) if (p !== out) p.dispose();
  return out;
}

/** A direct child by name, allowing the loader's uniqueness suffix ('blades_1'). */
function kid(obj: THREE.Object3D, name: string): THREE.Object3D | undefined {
  return obj.children.find((c) => c.name === name || c.name.replace(/_\d+$/, '') === name);
}

const geoCache = new Map<string, THREE.BufferGeometry>();
const KEY_OF: Record<string, string> = { 'fk:': 'cf-fk-', 'ck:': 'cf-ck-', 'hx:': 'cf-hx-', 'nk:': 'cf-' };

/**
 * A named part as a plain geometry in its own space: 'nt:CommonTree_1' (a node of the nature pack),
 * 'fb:Barn' (a farm building; 'fb:Windmill/blades' a child), 'fk:tomato' (food kit), 'ck:tractor'
 * (car kit), 'hx:grass' (hexagon kit), 'nk:bench' or a bare Kenney crop name (nature kit).
 * Kenney parts are centred on their footprint, standing on y = 0. Cached for the session.
 */
export function partGeometry(name: string): THREE.BufferGeometry {
  let g = geoCache.get(name);
  if (g) return g;
  if (name.startsWith('nt:') || name.startsWith('fb:')) {
    const root = model(name.startsWith('nt:') ? NATURE : BUILD, { shadows: false });
    const [node, child] = name.slice(3).split('/');
    const obj = root.getObjectByName(node)!;
    if (!obj) throw new Error('[clover-farm] no model ' + name);
    const sub = child ? kid(obj, child) : obj;
    if (!sub) throw new Error('[clover-farm] no part ' + name);
    obj.position.set(0, 0, 0);
    obj.rotation.set(0, 0, 0);
    if (child) sub.position.set(0, 0, 0);
    if (!child) { const bl = kid(obj, 'blades'); if (bl) bl.removeFromParent(); }
    const holder = new THREE.Group();
    holder.add(sub);
    g = bakeGeometry(holder, false);
  } else {
    const pre = Object.keys(KEY_OF).find((k) => name.startsWith(k));
    const key = pre ? KEY_OF[pre] + name.slice(3) : 'cf-' + name;
    const crop = !pre;
    g = bakeGeometry(model(key, { shadows: false }), crop || pre === 'fk:');
    if (crop) {
      // the kit's leaves are a cool teal: warmer, grassier greens next to the Quaternius farm
      const col = g.attributes.color, c = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 };
      for (let i = 0; i < col.count; i++) {
        c.setRGB(col.getX(i), col.getY(i), col.getZ(i)).getHSL(hsl);
        if (hsl.h > 0.36 && hsl.h < 0.58 && hsl.s > 0.15) { c.setHSL(0.27, Math.min(1, hsl.s * 1.05), hsl.l * 0.95); col.setXYZ(i, c.r, c.g, c.b); }
        else if (hsl.h > 0.02 && hsl.h < 0.13 && hsl.s > 0.3) { c.setHSL(0.065, Math.min(1, hsl.s * 1.5), hsl.l * 0.72); col.setXYZ(i, c.r, c.g, c.b); }
      }
    }
    if (pre === 'hx:') {
      // the hexagon kit's grass is a cool teal too: the far country in the farm's own greens
      const col = g.attributes.color, c = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 };
      for (let i = 0; i < col.count; i++) {
        c.setRGB(col.getX(i), col.getY(i), col.getZ(i)).getHSL(hsl);
        if (hsl.h > 0.3 && hsl.h < 0.49 && hsl.s > 0.15) { c.setHSL(0.26 + (hsl.h - 0.4) * 0.2, Math.min(1, hsl.s * 0.8), hsl.l * 0.82); col.setXYZ(i, c.r, c.g, c.b); }
      }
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

/** Copies a geometry and repaints its strongly red vertices in another colour (a building's walls). */
export function repaint(g: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const out = g.clone();
  const col = out.attributes.color, c = new THREE.Color(), to = new THREE.Color(color), hsl = { h: 0, s: 0, l: 0 }, th = { h: 0, s: 0, l: 0 };
  to.getHSL(th);
  for (let i = 0; i < col.count; i++) {
    c.setRGB(col.getX(i), col.getY(i), col.getZ(i)).getHSL(hsl);
    if ((hsl.h < 0.04 || hsl.h > 0.95) && hsl.s > 0.35) { c.setHSL(th.h, th.s * Math.min(1.1, hsl.s + 0.2), hsl.l * (0.85 + th.l * 0.6)); col.setXYZ(i, c.r, c.g, c.b); }
  }
  return out;
}

/**
 * Collects copies of parts placed in the world and merges them into one mesh (one draw call) on
 * `build()`: the static scenery. The merged geometry belongs to the world (freed with it).
 */
export class StaticBatch {
  private parts: THREE.BufferGeometry[] = [];
  /** Parts too low to throw a shadow worth its cost (tufts, flowers, lily pads): kept out of the shadow pass. */
  private low = new Set<THREE.BufferGeometry>();
  get size(): number { return this.parts.length; }
  add(name: string, x: number, y: number, z: number, rotY = 0, scale: number | [number, number, number] = 1, tint?: number): this {
    const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
    _m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0)), new THREE.Vector3(s[0], s[1], s[2]));
    const g = partGeometry(name).clone();
    if (g.attributes.normal) g.deleteAttribute('normal');
    g.applyMatrix4(_m);
    if (tint !== undefined) { const col = g.attributes.color, t = new THREE.Color(tint); for (let i = 0; i < col.count; i++) col.setXYZ(i, col.getX(i) * t.r, col.getY(i) * t.g, col.getZ(i) * t.b); }
    this.parts.push(g);
    if (LOW_PARTS.test(name)) this.low.add(g);
    return this;
  }
  /** Any geometry already in world space (with a colour attribute). */
  addGeometry(g: THREE.BufferGeometry): this {
    if (g.attributes.normal) g.deleteAttribute('normal');
    if (g.attributes.uv) g.deleteAttribute('uv');
    this.parts.push(g.index ? g.toNonIndexed() : g);
    return this;
  }
  /** The merged geometry (the caller owns it), or null when empty. */
  merge(): THREE.BufferGeometry | null {
    if (!this.parts.length) return null;
    const merged = mergeGeometries(this.parts, false)!;
    for (const p of this.parts) p.dispose();
    this.parts = [];
    this.low.clear();
    return merged;
  }
  /**
   * Like build, but one mesh per `cell` × `cell` square of the ground (by each part's centre), so
   * the renderer culls what the camera cannot see: one mesh for the whole map drew every tree and
   * hex tile of the map in every frame and in the shadow pass. A square's low parts get a mesh of
   * their own that casts no shadow.
   */
  buildChunks(parent: THREE.Object3D, cell: number, o: { shadows?: boolean } = {}): THREE.Mesh[] {
    const groups = new Map<string, THREE.BufferGeometry[]>();
    const c = new THREE.Vector3();
    const low = this.low;
    this.low = new Set();
    for (const g of this.parts) {
      g.computeBoundingBox();
      g.boundingBox!.getCenter(c);
      const k = Math.floor(c.x / cell) + ',' + Math.floor(c.z / cell) + (low.has(g) ? ',low' : '');
      (groups.get(k) ?? groups.set(k, []).get(k)!).push(g);
    }
    this.parts = [];
    const out: THREE.Mesh[] = [];
    for (const [k, list] of groups) {
      this.parts = list;
      const m = this.build(parent, k.endsWith(',low') ? { shadows: false } : o);
      if (m) out.push(m);
    }
    return out;
  }
  build(parent: THREE.Object3D, o: { shadows?: boolean } = {}): THREE.Mesh | null {
    const merged = this.merge();
    if (!merged) return null;
    const mesh = new THREE.Mesh(merged, flat());
    mesh.castShadow = o.shadows ?? true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
}

const LOW_PARTS = /^nt:(Grass|Flowers|Plant|Lilypad|Clover|Mushroom)/;

/** A primitive with one colour in every vertex, placed (for StaticBatch and the props). */
export function colored(geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, rotY = 0, rotX = 0, rotZ = 0): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  if (g.attributes.normal) g.deleteAttribute('normal');
  if (g.attributes.uv) g.deleteAttribute('uv');
  const c = new THREE.Color(color);
  const col = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < col.length; i += 3) { col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.applyMatrix4(_m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, rotY, rotZ)), new THREE.Vector3(1, 1, 1)));
  return g;
}

/** A box with one colour in every vertex. */
export function colorBox(w: number, h: number, d: number, color: number, x: number, y: number, z: number, rotY = 0): THREE.BufferGeometry {
  return colored(new THREE.BoxGeometry(w, h, d), color, x, y, z, rotY);
}
export function colorCyl(rt: number, rb: number, h: number, color: number, x: number, y: number, z: number, seg = 10): THREE.BufferGeometry {
  return colored(new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y, z);
}
export function colorBall(r: number, color: number, x: number, y: number, z: number, sy = 1): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(r, 1);
  g.scale(1, sy, 1);
  return colored(g, color, x, y, z);
}

/** A part placed in a local frame (for the props' merged geometries). */
export function placed(name: string, x: number, y: number, z: number, rotY = 0, s: number | [number, number, number] = 1): THREE.BufferGeometry {
  const sc = typeof s === 'number' ? [s, s, s] : s;
  const g = partGeometry(name).clone();
  if (g.attributes.normal) g.deleteAttribute('normal');
  g.applyMatrix4(_m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0)), new THREE.Vector3(sc[0], sc[1], sc[2])));
  return g;
}

/** Joins colour-only geometries into one (the props). */
export function join(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const parts = list.map((g) => { if (g.attributes.normal) g.deleteAttribute('normal'); if (g.attributes.uv) g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; });
  const out = mergeGeometries(parts, false)!;
  for (const p of parts) p.dispose();
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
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
/** The hens' clips under the animals' names. */
const CLIP_NAMES: Record<string, AnimalClip> = { idle: 'Idle', walk: 'Walk', eat: 'Eating', jump: 'Jump' };

let henMat: THREE.MeshLambertMaterial | null = null;
function henMaterial(src: THREE.MeshStandardMaterial): THREE.MeshLambertMaterial {
  if (!henMat || henMat.map !== (src.map ?? null)) {
    if (src.map) { src.map.colorSpace = THREE.SRGBColorSpace; src.map.magFilter = THREE.NearestFilter; }
    henMat = new THREE.MeshLambertMaterial({ map: src.map ?? null, side: THREE.DoubleSide });
  }
  return henMat;
}

/**
 * A rigged animal with its own clips. Clip speed follows the real walking speed. The sheep and the
 * llama (whose pack has only Idle and Jump) waddle procedurally when they walk.
 */
export class Rig {
  readonly root = new THREE.Group();
  private body: THREE.Object3D;
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private current: THREE.AnimationAction | null = null;
  clip = '';
  private phase = 0;
  readonly waddles: boolean;
  readonly scale: number;

  constructor(parent: THREE.Object3D, readonly beast: Beast) {
    const def = BEASTS[beast];
    const obj = model(def.key, { shadows: true });
    obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.material = def.textured ? henMaterial(m.material as THREE.MeshStandardMaterial) : flat();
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
      const name = CLIP_NAMES[c.name] ?? c.name;
      const a = this.mixer.clipAction(c);
      if (name === 'Jump') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = false; }
      this.actions.set(name, a);
    }
    this.waddles = !this.actions.has('Walk');
    this.play('Idle', 0);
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
  update(dt: number, x: number, z: number, yaw: number, speed: number, busy?: AnimalClip, y = 0): void {
    this.root.position.set(x, y, z);
    this.root.rotation.y = yaw;
    if (busy) this.play(busy);
    else if (speed > 3.2 && this.has('Gallop')) this.play('Gallop', 0.18, Math.min(1.6, speed / 6));
    else if (speed > 0.15) this.play(this.has('Walk') ? 'Walk' : 'Idle', 0.2, this.has('Walk') ? Math.max(0.5, Math.min(1.8, speed / (this.beast === 'chicken' ? 0.5 : 1.2))) : 1);
    else if (this.clip === 'Walk' || this.clip === 'Gallop' || !this.clip) this.play('Idle', 0.3);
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
    else this.body.position.y = 0.35;
  }

  /** Takes it out of the world (its skeleton and own materials are freed with the world later). */
  remove(): void { this.root.removeFromParent(); this.mixer.stopAllAction(); }
}

export type FarmerClip = 'idle' | 'walk' | 'sprint' | 'interact-right' | 'pick-up' | 'emote-yes' | 'emote-no' | 'holding-both' | 'crouch';
const FARMER_ONCE = new Set<FarmerClip>(['interact-right', 'pick-up', 'emote-yes', 'emote-no']);

/** Height of a Mini Character in metres (they are 0.67 units tall). */
export const FARMER_SCALE = 1.75 / 0.671;

/** The farmer: the player's own platform character. */
/** The footstep sounds (step0 … step4): one per footfall, never the same twice running. */
export const STEP_SOUNDS = 5;

export class Farmer {
  readonly root = new THREE.Group();
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private current: THREE.AnimationAction | null = null;
  clip: FarmerClip | '' = '';
  private onceT = 0;
  /** How far through the walk or run cycle the feet are, 0 … 1 (-1: standing). */
  private stride = -1;
  /** Called on each footfall while walking or running (`run`: running), in time with the feet. */
  onStep: ((run: boolean) => void) | null = null;

  constructor(parent: THREE.Object3D, key = playerCharacter3d()) {
    const obj = model(key, { shadows: true });
    const meshes: THREE.Mesh[] = [];
    obj.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
    // the farmer's silhouette where a building or a tree hides them (the camera turns): a copy
    // of every part drawn only behind what is already there, before the farmer themself
    for (const m of meshes) {
      m.frustumCulled = false;
      const src = m.material as THREE.MeshStandardMaterial;
      if (src.map) src.map.colorSpace = THREE.SRGBColorSpace;
      m.material = farmerSkin(src);
      const ghost = farmerGhost(m.material as THREE.MeshLambertMaterial);
      m.renderOrder = 2;
      const sk = m as THREE.SkinnedMesh;
      let g: THREE.Mesh;
      if (sk.isSkinnedMesh) {
        const gs = new THREE.SkinnedMesh(m.geometry, ghost);
        gs.bindMode = sk.bindMode;
        gs.bind(sk.skeleton, sk.bindMatrix);
        g = gs;
      } else g = new THREE.Mesh(m.geometry, ghost);
      g.position.copy(m.position); g.quaternion.copy(m.quaternion); g.scale.copy(m.scale);
      g.frustumCulled = false;
      g.renderOrder = 1;
      m.parent!.add(g);
    }
    obj.scale.setScalar(FARMER_SCALE);
    this.root.add(obj);
    parent.add(this.root);
    this.mixer = new THREE.AnimationMixer(obj);
    for (const c of modelClips(key)) {
      const a = this.mixer.clipAction(c);
      if (FARMER_ONCE.has(c.name as FarmerClip)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions.set(c.name, a);
    }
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

  /** A one-off move (planting, picking up, a cheer) that the walk does not cut short. */
  act(clip: FarmerClip, speed = 1.5): void { this.play(clip, 0.1, speed); }

  update(dt: number, x: number, z: number, yaw: number, speed: number): void {
    this.root.position.set(x, 0, z);
    let d = yaw - this.root.rotation.y;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.root.rotation.y += d * Math.min(1, dt * 18);
    this.onceT -= dt;
    if (speed > 0.2) {
      if (speed > 3.4) this.play('sprint', 0.12, speed / 5.2);
      else this.play('walk', 0.15, Math.max(0.6, speed / 1.9));
    } else {
      this.stride = -1;
      if (this.onceT <= 0) this.play('idle', 0.2);
    }
    // a footfall where the clip has a foot down: the body is lowest at the start and the middle of
    // both the walk and the run cycle (a step every so many metres went out of time with the feet).
    // Counted on the cycle's own clock, so a slow frame that skips past a footfall still has it.
    const c = this.current;
    if (speed > 0.2 && (this.clip === 'walk' || this.clip === 'sprint') && c) {
      const len = c.getClip().duration;
      if (this.stride < 0) this.stride = c.time / len;
      const next = this.stride + (dt * c.timeScale) / len;
      if (Math.floor(next * 2) > Math.floor(this.stride * 2)) this.onStep?.(this.clip === 'sprint');
      this.stride = next % 1;
    }
    this.mixer.update(dt);
  }
}

let skinMat: THREE.MeshLambertMaterial | null = null;
function farmerSkin(src: THREE.MeshStandardMaterial): THREE.MeshLambertMaterial {
  if (!skinMat || skinMat.map !== (src.map ?? null)) skinMat = new THREE.MeshLambertMaterial({ map: src.map ?? null, side: THREE.DoubleSide });
  return skinMat;
}

/**
 * The farmer's silhouette: flat blue, drawn only where something nearer already is. It is the
 * skin's own kind of material with the same texture and sides (black, lit only by its emissive
 * colour), so three.js draws it with the skin's shader and compiles nothing more at start.
 */
let ghostMat: THREE.MeshLambertMaterial | null = null;
function farmerGhost(skin: THREE.MeshLambertMaterial): THREE.MeshLambertMaterial {
  if (!ghostMat || ghostMat.map !== skin.map) {
    ghostMat = new THREE.MeshLambertMaterial({
      map: skin.map, side: skin.side, color: 0x000000, emissive: 0x3a5a8c,
      depthFunc: THREE.GreaterDepth, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -12,
    });
  }
  return ghostMat;
}
