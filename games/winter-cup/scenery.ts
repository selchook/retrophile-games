// The venues' winter dressing from two Kenney kits: the Holiday Kit (log cabins built from its
// wall, window, door, corner and snowy roof modules, benches, lanterns, rocks, snow piles, sleds,
// a snowman, reindeer) and the Mini Forest (pines, tall trees, rocks, tents, flags, fences, a
// bridge, wooden platforms). The Mini Forest is a summer kit: every face of it that looks up gets
// snow and the rest is cooled towards a winter blue.
//
// Nothing here is drawn piece by piece: `Bake` samples each model's colour (its Kenney colour-map
// swatch) into vertex colours once, and a venue's whole dressing is merged into ONE mesh with one
// material: a village, its benches and the rocks round it cost a single draw call. The merged
// geometry is the venue's own (World3D frees it); the kit models stay shared and untouched.
import Phaser from 'phaser';
import { THREE, model, loadKenney3d } from '@core/three';
import { mesh, box } from './look';
import { footOf, rectPts, ringPts, type Foot, type Placer } from './ground';

/** The kit models the venues use: key → [kit, file]. */
export const SCENERY: Record<string, [string, string]> = {
  wall: ['holiday-kit', 'cabin-wall'],
  winA: ['holiday-kit', 'cabin-window-a'],
  winB: ['holiday-kit', 'cabin-window-b'],
  winL: ['holiday-kit', 'cabin-window-large'],
  door: ['holiday-kit', 'cabin-doorway'],
  corner: ['holiday-kit', 'cabin-corner-logs'],
  gable: ['holiday-kit', 'cabin-wall-roof-center'],
  roofPoint: ['holiday-kit', 'cabin-roof-snow-point'],
  roofChimney: ['holiday-kit', 'cabin-roof-snow-chimney'],
  bench: ['holiday-kit', 'bench'],
  lamp: ['holiday-kit', 'lantern'],
  lampHang: ['holiday-kit', 'lantern-hanging'],
  rockL: ['holiday-kit', 'rocks-large'],
  rockM: ['holiday-kit', 'rocks-medium'],
  rockS: ['holiday-kit', 'rocks-small'],
  pileS: ['holiday-kit', 'snow-pile'],
  bunker: ['holiday-kit', 'snow-bunker'],
  snowFlat: ['holiday-kit', 'snow-flat-large'],
  snowmanH: ['holiday-kit', 'snowman'],
  deer: ['holiday-kit', 'reindeer'],
  sledL: ['holiday-kit', 'sled-long'],
  bare: ['holiday-kit', 'tree'],
  deck: ['holiday-kit', 'floor-wood-snow'],
  cfence: ['holiday-kit', 'cabin-fence'],
  fPine: ['mini-forest', 'tree'],
  fTall: ['mini-forest', 'tree-high'],
  fRockH: ['mini-forest', 'rocks-high'],
  fRockL: ['mini-forest', 'rocks-low'],
  fStones: ['mini-forest', 'stones'],
  fTent: ['mini-forest', 'tent'],
  fFlag: ['mini-forest', 'flag'],
  fFence: ['mini-forest', 'fence'],
  fBridge: ['mini-forest', 'bridge'],
  fPlatform: ['mini-forest', 'building-platform'],
  fLadder: ['mini-forest', 'ladder'],
};

/** Queues the scenery models (under the intro). */
export function loadScenery(load: Phaser.Loader.LoaderPlugin): void {
  for (const [key, [kit, name]] of Object.entries(SCENERY)) loadKenney3d(load, 'sc:' + key, kit, name);
}

interface Baked {
  pos: Float32Array;
  nrm: Float32Array;
  col: Float32Array;
}

const baked = new Map<string, Baked>();
const pixels = new Map<unknown, { w: number; h: number; d: Uint8ClampedArray } | null>();

function imageData(tex: THREE.Texture | null): { w: number; h: number; d: Uint8ClampedArray } | null {
  const img = tex?.image as CanvasImageSource & { width: number; height: number } | undefined;
  if (!img || !img.width) return null;
  if (pixels.has(img)) return pixels.get(img)!;
  let out: { w: number; h: number; d: Uint8ClampedArray } | null = null;
  try {
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0);
    out = { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data };
  } catch {
    out = null;
  }
  pixels.set(img, out);
  return out;
}

const TMP = new THREE.Color();

/** A model's triangles in its own space with a colour per vertex (sampled once, cached). */
function bake(key: string): Baked {
  let b = baked.get(key);
  if (b) return b;
  const root = model('sc:' + key, { shadows: false });
  root.updateMatrixWorld(true);
  const pos: number[] = [], nrm: number[] = [], col: number[] = [];
  const nm = new THREE.Matrix3();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial;
    const img = imageData(mat.map ?? null);
    const base = mat.color ?? new THREE.Color(1, 1, 1);
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(m.matrixWorld);
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    nm.getNormalMatrix(m.matrixWorld);
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = g.getAttribute('uv');
    const flip = m.matrixWorld.determinant() < 0;
    for (let i = 0; i < p.count; i += 3) {
      const order = flip ? [0, 2, 1] : [0, 1, 2];
      for (const k of order) {
        const v = i + k;
        pos.push(p.getX(v), p.getY(v), p.getZ(v));
        nrm.push(n.getX(v), n.getY(v), n.getZ(v));
        let r = base.r, gg = base.g, bb = base.b;
        if (img && uv) {
          const x = Math.min(img.w - 1, Math.max(0, Math.floor((uv.getX(v) % 1 + 1) % 1 * img.w)));
          const y = Math.min(img.h - 1, Math.max(0, Math.floor((uv.getY(v) % 1 + 1) % 1 * img.h)));
          const o4 = (y * img.w + x) * 4;
          TMP.setRGB(img.d[o4] / 255, img.d[o4 + 1] / 255, img.d[o4 + 2] / 255, THREE.SRGBColorSpace);
          r *= TMP.r; gg *= TMP.g; bb *= TMP.b;
        }
        col.push(r, gg, bb);
      }
    }
    g.dispose();
  });
  b = { pos: new Float32Array(pos), nrm: new Float32Array(nrm), col: new Float32Array(col) };
  baked.set(key, b);
  return b;
}

/** How a placed model is dressed for winter. */
export interface Dress {
  /** Snow on faces looking up more than this (the normal's y), with a soft edge; off when absent. */
  snow?: number;
  /** Cools the colours towards a winter blue (0..1). */
  cool?: number;
  /** Multiplies the colours (a darker wood, a tinted tent). */
  tint?: number;
}

const SNOW = new THREE.Color().setHex(0xf4f8ff);
const COLD = new THREE.Color().setHex(0x9fb6d6);
const M = new THREE.Matrix4(), NM = new THREE.Matrix3(), V = new THREE.Vector3(), N = new THREE.Vector3();

const feet = new Map<string, Foot>();

/** A kit model's footprint (its feet: the bottom slice of its vertices), in its own units. */
export function sceneryFoot(key: string): Foot {
  let f = feet.get(key);
  if (!f) {
    f = footOf(bake(key).pos);
    feet.set(key, f);
  }
  return f;
}

/** How deep each kind of dressing goes into the snow (m): posts and trunks a little, rocks more. */
const SINK: Record<string, number> = {
  lamp: 0.06, lampHang: 0.06, bench: 0.03, fTent: 0.08, fFlag: 0.08, snowmanH: 0.06, deer: 0.04, sledL: 0.02,
  pileS: 0.06, cfence: 0.05, fFence: 0.05, fBridge: 0.05, bare: 0.25, fPine: 0.25, fTall: 0.25, deck: 0.02,
};

/** Collects placed kit models and merges them into one vertex-coloured mesh. */
export class Bake {
  private pos: number[] = [];
  private nrm: number[] = [];
  private col: number[] = [];
  /** Plain boxes that go with the dressing (a cabin's plinth on a slope), merged by the venue. */
  private boxes: THREE.Mesh[] = [];

  /** `placer`: the venue's ground; `put` stands models on it and records them. */
  constructor(readonly placer: Placer) {}

  /**
   * Stands a kit model on the ground at (x, z): its feet on the lowest ground under them, sunk a
   * little (`sink`, by kind), so no foot floats on a slope; the placement is recorded for the check.
   */
  put(key: string, x: number, z: number, rotY = 0, scale: number | [number, number, number] = 1, dress: Dress = {}, o: { sink?: number; kind?: string } = {}): this {
    const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
    const f = sceneryFoot(key);
    // the feet's box turned and scaled like the model, centred where it lands
    const c = Math.cos(rotY), sn = Math.sin(rotY);
    const mx = ((f.x0 + f.x1) / 2) * s[0], mz = ((f.z0 + f.z1) / 2) * s[2];
    const fx = x + mx * c + mz * sn, fz = z - mx * sn + mz * c;
    const w = Math.max(0.05, (f.x1 - f.x0) * s[0]), d = Math.max(0.05, (f.z1 - f.z0) * s[2]);
    const pts = w < 0.6 && d < 0.6 ? ringPts(fx, fz, Math.max(w, d) / 2) : rectPts(fx, fz, w, d, rotY);
    const sink = o.sink ?? SINK[key] ?? 0.05;
    const lo = this.placer.low(pts), hi = this.placer.high(pts);
    const y = lo - sink - f.y0 * s[1];
    this.add(key, x, y, z, rotY, scale, dress);
    this.placer.rec(o.kind ?? key, lo - sink, f.h * s[1], pts, sink + (hi - lo) + 0.02);
    return this;
  }

  /** A plain box to go with the dressing (merged with the venue's boxes). */
  addBox(m: THREE.Mesh): void {
    this.boxes.push(m);
  }

  /** Places a model: position, turn about y, a uniform scale (or [x, y, z]), and its dress. */
  add(key: string, x: number, y: number, z: number, rotY = 0, scale: number | [number, number, number] = 1, dress: Dress = {}): this {
    const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
    M.compose(V.set(x, y, z), new THREE.Quaternion().setFromAxisAngle(N.set(0, 1, 0), rotY), new THREE.Vector3(s[0], s[1], s[2]));
    return this.addMatrix(key, M, dress);
  }

  addMatrix(key: string, m: THREE.Matrix4, dress: Dress = {}): this {
    const b = bake(key);
    NM.getNormalMatrix(m);
    const flip = m.determinant() < 0;
    const tint = dress.tint !== undefined ? new THREE.Color().setHex(dress.tint) : null;
    for (let i = 0; i < b.pos.length; i += 9) {
      // one triangle: its face normal decides the snow
      const tri = flip ? [0, 6, 3] : [0, 3, 6];
      N.set(b.nrm[i] + b.nrm[i + 3] + b.nrm[i + 6], b.nrm[i + 1] + b.nrm[i + 4] + b.nrm[i + 7], b.nrm[i + 2] + b.nrm[i + 5] + b.nrm[i + 8]).applyMatrix3(NM).normalize();
      const snow = dress.snow === undefined ? 0 : Math.min(1, Math.max(0, (N.y - dress.snow) / 0.18));
      for (const k of tri) {
        V.set(b.pos[i + k], b.pos[i + k + 1], b.pos[i + k + 2]).applyMatrix4(m);
        this.pos.push(V.x, V.y, V.z);
        const vn = new THREE.Vector3(b.nrm[i + k], b.nrm[i + k + 1], b.nrm[i + k + 2]).applyMatrix3(NM).normalize();
        this.nrm.push(vn.x, vn.y, vn.z);
        TMP.setRGB(b.col[i + k], b.col[i + k + 1], b.col[i + k + 2]);
        if (tint) TMP.multiply(tint);
        if (dress.cool) TMP.lerp(COLD, dress.cool * 0.35).multiplyScalar(1 - dress.cool * 0.12);
        if (snow > 0) TMP.lerp(SNOW, snow);
        this.col.push(TMP.r, TMP.g, TMP.b);
      }
    }
    return this;
  }

  get empty(): boolean {
    return !this.pos.length;
  }

  /**
   * The merged mesh (its geometry and material belong to the venue; the world frees them). The
   * boxes go into `parent` as they are, for the venue's `batchBoxes`.
   */
  build(parent: THREE.Object3D, shadows: 'cast' | 'receive' | 'both' | 'none' = 'both'): THREE.Mesh | null {
    for (const m of this.boxes) parent.add(m);
    this.boxes = [];
    if (!this.pos.length) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    geo.computeBoundingSphere();
    const m = mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }), shadows);
    parent.add(m);
    this.pos = [];
    this.nrm = [];
    this.col = [];
    return m;
  }
}

// ------------------------------------------------------------------ building blocks

/**
 * A log cabin from the Holiday Kit's modules, `w` × `d` cells of `size` metres, its door on the
 * front (−z before the turn `rot`), windows round the sides, corner logs, gables and a snowy roof
 * (with a chimney on the bigger ones), standing at (x, z) on the venue's ground. On level ground
 * its floor sits on the lowest snow under it; on a slope it stands level with the uphill side on a
 * stone plinth that reaches into the snow on the downhill side, so no corner hangs in the air.
 */
export function cabin(b: Bake, x: number, z: number, rot: number, size = 3.2, w = 2, d = 1, seed = 1): void {
  const pts = rectPts(x, z, (w + 0.12) * size, (d + 0.12) * size, rot);
  const lo = b.placer.low(pts), hi = b.placer.high(pts);
  const drop = hi - lo;
  const y = drop < 0.3 ? lo - 0.06 : hi - 0.12;
  if (drop >= 0.3) {
    // the plinth: from below the lowest snow up to the floor
    const ph = y - (lo - 0.35) + 0.04;
    const pl = box((w + 0.16) * size, ph, (d + 0.16) * size, 0xb9c4d2, x, lo - 0.35 + ph / 2, z, 'both');
    pl.rotation.y = rot;
    b.addBox(pl);
    b.placer.rec('cabin', lo - 0.35, 2.1 * size + (y - lo), pts, 0.4 + drop);
  } else b.placer.rec('cabin', y, 2.1 * size, pts, 0.1 + drop);
  const base = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(size, size, size));
  const put = (key: string, cx: number, cy: number, cz: number, r: number) => {
    const local = new THREE.Matrix4().compose(new THREE.Vector3(cx, cy, cz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r), new THREE.Vector3(1, 1, 1));
    b.addMatrix(key, base.clone().multiply(local));
  };
  const P = Math.PI / 2;
  let r = seed;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  // cell centres: x from −(w−1)/2, z from −(d−1)/2
  for (let i = 0; i < w; i++) {
    for (let j = 0; j < d; j++) {
      const cx = i - (w - 1) / 2, cz = j - (d - 1) / 2;
      // the module's wall sits on the cell's +z edge at rotation 0 (as Snow Express builds them)
      if (j === d - 1) put(i === Math.floor(w / 2) ? 'door' : rnd() < 0.5 ? 'winA' : 'winL', cx, 0, cz, 0);
      if (j === 0) put(rnd() < 0.5 ? 'winB' : 'wall', cx, 0, cz, Math.PI);
      if (i === 0) put(rnd() < 0.6 ? 'winA' : 'wall', cx, 0, cz, -P);
      if (i === w - 1) put(rnd() < 0.6 ? 'winA' : 'wall', cx, 0, cz, P);
    }
  }
  for (const [cx, cz, rr] of [[-(w - 1) / 2, (d - 1) / 2, 0], [(w - 1) / 2, (d - 1) / 2, P], [(w - 1) / 2, -(d - 1) / 2, Math.PI], [-(w - 1) / 2, -(d - 1) / 2, -P]] as const) put('corner', cx, 0, cz, rr);
  // the roof runs along x: gables at both ends, roof pieces over every cell
  for (let i = 0; i < w; i++) {
    for (let j = 0; j < d; j++) {
      const cx = i - (w - 1) / 2, cz = j - (d - 1) / 2;
      put(w > 1 && i === w - 1 && j === 0 ? 'roofChimney' : 'roofPoint', cx, 1, cz, P);
    }
  }
  for (let j = 0; j < d; j++) {
    const cz = j - (d - 1) / 2;
    put('gable', -(w - 1) / 2, 1, cz, -P);
    put('gable', (w - 1) / 2, 1, cz, P);
  }
}

/**
 * A row of `n` benches along a line from (x, z) heading `rot`, `gap` apart, lanterns between: each
 * one stands on the ground under it.
 */
export function benchRow(b: Bake, x: number, z: number, rot: number, n: number, gap = 4, lamps = true, scale = 1.6): void {
  const dx = Math.cos(rot), dz = -Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const px = x + dx * i * gap, pz = z + dz * i * gap;
    b.put('bench', px, pz, rot, scale);
    if (lamps && i % 2 === 1) b.put('lamp', px + dx * gap / 2, pz + dz * gap / 2, rot, scale * 1.3);
  }
}

/** A small scatter of rocks and snow piles round (x, z), half sunk into the ground. */
export function rockPile(b: Bake, x: number, z: number, scale: number, seed: number, forest = false): void {
  let r = seed;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const keys = forest ? ['fRockH', 'fRockL', 'fStones'] : ['rockL', 'rockM', 'rockS'];
  const n = 2 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, d = rnd() * scale * 1.4;
    const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    const k = keys[Math.floor(rnd() * keys.length)];
    const s = scale * (0.5 + rnd() * 0.7) * (forest ? 1.8 : 1);
    b.put(k, px, pz, rnd() * 6.28, s, forest ? { snow: 0.45, cool: 0.6 } : { snow: 0.7 }, { sink: 0.2 * s, kind: 'rock' });
  }
  b.put('pileS', x + scale, z, rnd() * 6.28, scale * 2.2);
}

/** A Mini Forest pine (snow on its boughs) or tall tree; Holiday Kit bare trees mixed in. */
export function pine(b: Bake, x: number, z: number, s: number, kind: number): void {
  const key = kind % 5 === 4 ? 'bare' : kind % 2 ? 'fTall' : 'fPine';
  b.put(key, x, z, kind * 1.7, s, key === 'bare' ? { snow: 0.5 } : { snow: 0.42, cool: 0.55 }, { kind: 'pine' });
}
