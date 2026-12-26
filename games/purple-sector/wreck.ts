// Purple Sector: what comes off a car: halves of the front wing, the rear wing, a wheel that rolls away until it falls
// over, and carbon splinters. Each piece flies, bounces on the road and off the barriers, comes to rest
// and is swept up after a while. cars.ts draws the wheels (each takes the place of the one it was among
// the instanced ones); the wing halves and the splinters are drawn here.
import { THREE, type World3D } from '@core/three';
import { clamp, damp } from './defs';
import type { Track } from './track';

/** Everything of the body ahead of this and further out than CUT is the front wing. */
const WING_Z = 2.08, CUT = 0.19;
/** The middle of a wing half, in the car's space (left). */
const HALF = { x: 0.58, y: 0.2, z: 2.48 };
/** The middle of the rear wing. */
export const REAR_WING = { x: 0, y: 0.62, z: -2.24 };
/** The triangles of `g` that pass `keep` (by their middle), as a geometry of its own; null when none do. */
function pick(g: THREE.BufferGeometry, keep: (x: number, z: number, tri: number) => boolean): THREE.BufferGeometry | null {
  const p = g.getAttribute('position'), ix = g.index!, map = new Map<number, number>(), out: number[] = [], from: number[] = [];
  for (let i = 0; i < ix.count; i += 3) {
    const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (!keep((p.getX(t[0]) + p.getX(t[1]) + p.getX(t[2])) / 3, (p.getZ(t[0]) + p.getZ(t[1]) + p.getZ(t[2])) / 3, i / 3)) continue;
    for (const v of t) { let n = map.get(v); if (n === undefined) { map.set(v, n = from.length); from.push(v); } out.push(n); }
  }
  if (!out.length) return null; const r = new THREE.BufferGeometry(); r.setIndex(out);
  for (const [name, a] of Object.entries(g.attributes) as [string, THREE.BufferAttribute][]) { const A = a.array.constructor as new (n: number) => THREE.TypedArray, d = new A(from.length * a.itemSize), q = new THREE.BufferAttribute(d, a.itemSize, a.normalized); from.forEach((v, i) => { for (let k = 0; k < a.itemSize; k++) q.setComponent(i, k, a.getComponent(v, k)); }); r.setAttribute(name, q); }
  return r;
}
const ofWing = (x: number, z: number, side: number): boolean => z > WING_Z && x * side > CUT;
/** The triangles of the rear wing: its planes and end plates, whole pieces of the model (so the engine cover keeps its
 *  edge), and the upper part of the two pillars that carry them: their stumps stay on the gearbox. */
const tails = new WeakMap<THREE.BufferGeometry, Uint8Array>();
function tailOf(g: THREE.BufferGeometry): Uint8Array {
  const had = tails.get(g); if (had) return had; const p = g.getAttribute('position'), ix = g.index!, at = new Map<number, number>(), up: number[] = [], id = new Int32Array(p.count).fill(-1), top = (a: number): number => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
  // corners at one place belong together; only the back of the car matters
  for (let i = 0; i < p.count; i++) { if (p.getZ(i) > -0.4) continue; const k = (Math.round((p.getX(i) + 4) * 2000) * 32768 + Math.round((p.getY(i) + 4) * 2000)) * 32768 + Math.round((p.getZ(i) + 4) * 2000); let q = at.get(k); if (q === undefined) { q = up.length; up.push(q); at.set(k, q); } id[i] = q; }
  const n = ix.count / 3, out = new Uint8Array(n); for (let i = 0; i < n; i++) { const a = id[ix.getX(i * 3)], b = id[ix.getX(i * 3 + 1)], c = id[ix.getX(i * 3 + 2)]; if (a < 0 || b < 0 || c < 0) continue; up[top(b)] = top(a); up[top(c)] = top(a); }
  const box = new Map<number, number[]>(); for (let i = 0; i < p.count; i++) { if (id[i] < 0) continue; const k = top(id[i]), v = [p.getX(i), p.getY(i), p.getZ(i)]; let e = box.get(k); if (!e) box.set(k, e = [9, 9, 9, -9, -9, -9]); for (let j = 0; j < 3; j++) { e[j] = Math.min(e[j], v[j]); e[j + 3] = Math.max(e[j + 3], v[j]); } }
  for (let i = 0; i < n; i++) {
    const v = ix.getX(i * 3); if (id[v] < 0) continue; const [x0, y0, z0, x1, y1, z1] = box.get(top(id[v]))!, wide = Math.max(-x0, x1) > 0.34;
    if (z0 < -1.92 && ((wide && y0 > 0.28) || y0 > 0.75)) out[i] = 1; else if (!wide && x1 - x0 < 0.05 && z1 - z0 < 0.4 && y1 > 0.85) out[i] = (p.getY(v) + p.getY(ix.getX(i * 3 + 1)) + p.getY(ix.getX(i * 3 + 2))) / 3 > 0.62 ? 1 : 0;
  }
  tails.set(g, out); return out;
}
/** The body without its wings: `gone` 1 the left half of the front one, 2 the right half, 4 the rear one. */
export const wingless = (g: THREE.BufferGeometry, gone: number): THREE.BufferGeometry => { const tail = gone & 4 ? tailOf(g) : null; return pick(g, (x, z, i) => !((gone & 1 && ofWing(x, z, 1)) || (gone & 2 && ofWing(x, z, -1)) || tail?.[i])) ?? g.clone(); };
export const rearWing = (g: THREE.BufferGeometry): THREE.BufferGeometry | null => { const tail = tailOf(g); return pick(g, (_x, _z, i) => !!tail[i]); };
export const wingHalf = (g: THREE.BufferGeometry, side: number): THREE.BufferGeometry | null => pick(g, (x, z) => ofWing(x, z, side));

/** A piece in flight: place, speed, and how it turns. */
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; s: number; age: number; rest: boolean; floor: number }
export interface Stray extends Bit { car: number; rear: boolean; r: number; yaw: number; spin: number; tilt: number; lean: number }
interface Half extends Bit { o: THREE.Object3D; ax: THREE.Vector3; w: number }
interface Chip extends Bit { q: THREE.Quaternion; ax: THREE.Vector3; w: number; size: number }

const Q = new THREE.Quaternion(), M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), NONE = 48;
const some = (a: number): number => (Math.random() - 0.5) * 2 * a;
const spinAxis = (): THREE.Vector3 => new THREE.Vector3(some(1), some(0.6), some(1)).normalize();

export class Wreck {
  readonly strays: Stray[] = []; private halves: Half[] = []; private chips: Chip[] = []; private mesh: THREE.InstancedMesh; private col = new THREE.Color(); private at = 0; private live = false;
  constructor(private w: World3D, private track: Track) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.35, 0.55, 0.05, -0.1, -0.1, 0, 0.6, 0.35, -0.06, 0.45], 3)); g.setIndex([0, 2, 1, 1, 2, 3]); g.computeVertexNormals();
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.1, side: THREE.DoubleSide }), NONE); this.mesh.frustumCulled = false; this.mesh.visible = false; for (let i = 0; i < NONE; i++) { this.mesh.setMatrixAt(i, ZERO); this.mesh.setColorAt(i, this.col.set(0x202126)); } w.scene.add(this.mesh);
  }

  /** Splinters from a hit. */
  burst(x: number, y: number, z: number, vx: number, vz: number, s: number, n: number, color: string): void {
    for (let i = 0; i < n; i++) {
      const k = this.at = (this.at + 1) % NONE, c: Chip = { x: x + some(0.5), y: y + 0.2 + Math.random() * 0.4, z: z + some(0.5), vx: vx * (0.25 + Math.random() * 0.6) + some(5), vy: 1.5 + Math.random() * 4.5, vz: vz * (0.25 + Math.random() * 0.6) + some(5), s, age: 0, rest: false, floor: y, q: new THREE.Quaternion().setFromAxisAngle(spinAxis(), some(3)), ax: spinAxis(), w: 6 + Math.random() * 16, size: 0.08 + Math.random() ** 2 * 0.26 };
      this.chips[k] = c; this.mesh.setColorAt(k, this.col.set(Math.random() < 0.4 ? color : Math.random() < 0.5 ? '#1c1d22' : '#33353c'));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; this.mesh.visible = this.live = true;
  }
  /** Half of a front wing (or, with `side` 0, the rear wing), from a car at (x, y, z) heading `h`; `parts` are its meshes in the car's space, `mid` is their middle. */
  half(parts: THREE.Mesh[], side: number, x: number, y: number, z: number, h: number, vx: number, vz: number, s: number, mid = HALF): void {
    const o = new THREE.Object3D(), cx = mid.x * side, sn = Math.sin(h), cs = Math.cos(h); for (const m of parts) { m.position.set(-cx, -mid.y, -mid.z); m.castShadow = true; o.add(m); }
    o.rotation.y = h; this.w.scene.add(o); this.halves.push({ o, x: x + sn * mid.z + cs * cx, y: y + mid.y, z: z + cs * mid.z - sn * cx, vx: vx * 0.72 + cs * side * 2.5 + some(2), vy: 2 + Math.random() * 2.5, vz: vz * 0.72 - sn * side * 2.5 + some(2), s, age: 0, rest: false, floor: y, ax: spinAxis(), w: 4 + Math.random() * 5 });
    if (this.halves.length > 6) this.drop(this.halves.shift()!);
  }
  /** A wheel leaves its axle. */
  wheel(car: number, rear: boolean, r: number, side: number, x: number, y: number, z: number, h: number, vx: number, vz: number, s: number): void {
    const sn = Math.sin(h), cs = Math.cos(h), out = 2.5 + Math.random() * 3; this.strays.push({ car, rear, r, x, y: y + r, z, vx: vx * 0.86 + cs * side * out, vy: 2.4 + Math.random() * 2, vz: vz * 0.86 - sn * side * out, s, age: 0, rest: false, floor: y, yaw: h, spin: 0, tilt: 0, lean: some(1) });
  }
  sweep(car: number): void { const i = this.strays.findIndex((q) => q.car === car); if (i >= 0) this.strays.splice(i, 1); }
  /** The halves share their geometries and materials with the cars: only the objects go. */
  private drop(h: Half): void { this.w.scene.remove(h.o); }

  private fly(b: Bit, dt: number, r: number, bounce: number, drag: number): void {
    b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    const t = this.track, p = t.project(b.x, b.z, b.s); b.s = p.s; const wall = t.read(p.d > 0 ? t.wallL : t.wallR, p.s) - r * 0.5;
    if (Math.abs(p.d) > wall && b.y < b.floor + 1.3) { const h = t.heading(p.s), sg = Math.sign(p.d), nx = Math.cos(h) * sg, nz = -Math.sin(h) * sg, into = b.vx * nx + b.vz * nz, off = Math.abs(p.d) - wall; b.x -= nx * off; b.z -= nz * off; if (into > 0) { b.vx -= nx * into * 1.5; b.vz -= nz * into * 1.5; } }
    b.floor = t.point(p.s, p.d).y;
    if (b.y < b.floor + r) { b.y = b.floor + r; if (b.vy < 0) b.vy = b.vy < -0.9 ? -b.vy * bounce : 0; const k = Math.exp(-drag * dt); b.vx *= k; b.vz *= k; }
  }

  update(dt: number): void {
    for (let i = this.strays.length - 1; i >= 0; i--) {
      const q = this.strays[i]; q.age += dt; if (q.age > 40) { this.strays.splice(i, 1); continue; } if (q.rest) continue;
      const v = Math.hypot(q.vx, q.vz); this.fly(q, dt, q.r + (0.17 - q.r) * Math.sin(Math.min(1.57, Math.abs(q.tilt))), 0.55, 0.22 + 3 * Math.abs(q.tilt));
      if (v > 0.5) q.yaw = Math.atan2(q.vx, q.vz); q.spin += (v / q.r) * dt; q.tilt = clamp(q.tilt + (v > 5 ? some(0.12) - q.tilt * 0.8 : Math.sign(q.lean) * (5.5 - v) * 0.5) * dt, -Math.PI / 2, Math.PI / 2); if (v < 0.25 && Math.abs(q.tilt) > 1.5 && q.vy === 0) q.rest = true;
    }
    for (let i = this.halves.length - 1; i >= 0; i--) {
      const q = this.halves[i]; q.age += dt; if (q.age > 26) { this.drop(q); this.halves.splice(i, 1); continue; } if (q.rest) continue;
      this.fly(q, dt, 0.14, 0.35, 2.2); const v = Math.hypot(q.vx, q.vz), low = q.y < q.floor + 0.2; if (low) { q.w = damp(q.w, 0, 4, dt); Q.setFromAxisAngle(P.set(0, 1, 0), Math.atan2(2 * (q.o.quaternion.w * q.o.quaternion.y), 1 - 2 * q.o.quaternion.y ** 2)); q.o.quaternion.slerp(Q, 1 - Math.exp(-7 * dt)); }
      q.o.quaternion.premultiply(Q.setFromAxisAngle(q.ax, q.w * dt)); q.o.position.set(q.x, q.y, q.z); if (low && v < 0.3 && q.w < 0.2) q.rest = true;
    }
    if (!this.live) return; let any = false;
    for (let i = 0; i < NONE; i++) {
      const q = this.chips[i]; if (!q || q.age > 9) { this.mesh.setMatrixAt(i, ZERO); continue; } any = true; q.age += dt;
      if (!q.rest) { this.fly(q, dt, 0.03, 0.4, 3); if (q.y < q.floor + 0.05) q.w = damp(q.w, 0, 5, dt); q.q.premultiply(Q.setFromAxisAngle(q.ax, q.w * dt)); if (Math.hypot(q.vx, q.vz) < 0.2 && q.vy === 0) q.rest = true; }
      const k = q.size * clamp((9 - q.age) * 2, 0, 1); this.mesh.setMatrixAt(i, M.compose(P.set(q.x, q.y, q.z), q.q, S.set(k, k, k)));
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.live = any; this.mesh.visible = any;
  }
}
