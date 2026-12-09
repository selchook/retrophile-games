// Shared look of the winter venues: matte Kenney props (their GLB materials come metallic and
// turn black without an environment), instanced copies of a prop for forests and crowds of
// props in one draw call per part, plain coloured boxes merged into one mesh, and meshes with
// their own materials (freed with the world).
import { THREE, model, grounded } from '@core/three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const done = new WeakSet<THREE.Material>();

/** Natural colours for the nature kit (its own greens turn teal under the cold light). */
const RECOLOR: Record<string, number> = {
  leafsGreen: 0x3f7f4c,
  leafsDark: 0x2c6440,
  woodBarkDark: 0x5a3a26,
  woodBark: 0x6d4a30,
  stone: 0x9aa3ad,
  dirt: 0x8a6a50,
};

/**
 * Kenney GLB materials come with metalness 1, which turns them nearly black without an
 * environment map: make them matte (in place, so every copy shares the fix).
 */
export function matte<T extends THREE.Object3D>(obj: T): T {
  obj.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (done.has(m)) continue;
      done.add(m);
      const s = m as THREE.MeshStandardMaterial;
      if (s.isMeshStandardMaterial) {
        if (RECOLOR[s.name] !== undefined) s.color.setHex(RECOLOR[s.name]);
        s.metalness = 0;
        s.roughness = Math.max(0.65, s.roughness);
        if (s.map) s.map.colorSpace = THREE.SRGBColorSpace;
      }
    }
  });
  return obj;
}

/** A grounded, matte copy of a kit model at a size and place. */
export function prop(key: string, scale: number, x: number, z: number, rotY = 0, shadows = true): THREE.Group {
  const g = grounded(matte(model(key, { shadows })));
  g.scale.setScalar(scale);
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  return g;
}

export interface Placement {
  x: number;
  y?: number;
  z: number;
  s: number;
  r?: number;
  /** A lean about the copy's own z after the turn (a fence piece following a slope along its length). */
  tilt?: number;
}

/**
 * Many copies of a kit model as instanced meshes (one per part of the model), grounded like
 * prop(): a forest of a hundred trees is two or three draw calls. The model's geometry and
 * material stay shared (the world never frees them); only the instance buffers are new.
 */
export function instanced(key: string, at: Placement[], shadows = true): THREE.Group {
  const g = new THREE.Group();
  if (!at.length) return g;
  const src = grounded(matte(model(key, { shadows: false })));
  src.updateMatrixWorld(true);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0), fwd = new THREE.Vector3(0, 0, 1), qt = new THREE.Quaternion();
  src.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const im = new THREE.InstancedMesh(mesh.geometry, mesh.material, at.length);
    im.castShadow = shadows;
    im.receiveShadow = true;
    const local = mesh.matrixWorld.clone();
    at.forEach((a, i) => {
      q.setFromAxisAngle(up, a.r ?? 0);
      if (a.tilt) q.multiply(qt.setFromAxisAngle(fwd, a.tilt));
      p.set(a.x, a.y ?? 0, a.z);
      s.setScalar(a.s);
      m.compose(p, q, s).multiply(local);
      im.setMatrixAt(i, m);
    });
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    g.add(im);
  });
  return g;
}

/** A mesh with its own material (freed when the world closes). */
export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, shadows: 'cast' | 'receive' | 'both' | 'none' = 'both'): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.userData.ownMaterial = true;
  m.castShadow = shadows === 'cast' || shadows === 'both';
  m.receiveShadow = shadows === 'receive' || shadows === 'both';
  return m;
}

export const lambert = (color: number, o: THREE.MeshLambertMaterialParameters = {}): THREE.MeshLambertMaterial => new THREE.MeshLambertMaterial({ color, ...o });

export function box(w: number, h: number, d: number, color: number, x: number, y: number, z: number, shadows: 'cast' | 'receive' | 'both' | 'none' = 'both'): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(w, h, d), lambert(color), shadows);
  m.position.set(x, y, z);
  m.userData.batch = true;
  return m;
}

/**
 * Merges the plain coloured boxes directly under a group into one mesh with vertex colours:
 * a stand of several hundred boxes becomes a single draw call.
 */
export function batchBoxes(group: THREE.Group): void {
  const parts: THREE.BufferGeometry[] = [];
  const gone: THREE.Mesh[] = [];
  for (const o of group.children) {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.userData.batch) continue;
    m.updateMatrix();
    const geo = (m.geometry as THREE.BufferGeometry).clone().applyMatrix4(m.matrix);
    const c = (m.material as THREE.MeshLambertMaterial).color;
    const n = geo.getAttribute('position').count;
    const cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(cols, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    parts.push(geo);
    gone.push(m);
  }
  if (!parts.length) return;
  const merged = mergeGeometries(parts, false);
  if (!merged) return;
  for (const m of gone) {
    group.remove(m);
    m.geometry.dispose();
    (m.material as THREE.Material).dispose();
  }
  parts.forEach((p) => p.dispose());
  group.add(mesh(merged, new THREE.MeshLambertMaterial({ vertexColors: true }), 'both'));
}

const textures = new Map<string, THREE.Texture>();

/** A canvas texture made once per page (markings, banners, snow, ice …). */
export function canvasTex(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]): THREE.Texture {
  let tx = textures.get(key);
  if (tx) return tx;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.anisotropy = 8;
  if (repeat) {
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(repeat[0], repeat[1]);
  }
  textures.set(key, tx);
  return tx;
}
