// Istanbul Drive: what the player carries: a boutique's bag, a warm bag from a kitchen, a box of pastries on both hands. It hangs from
// the hand and swings, goes from hand to hand, stands on a counter, rides on the seat beside the driver.
import { THREE } from '@core/three';
import type { Walker } from './gait';
import { tame } from './stuff';

export type Goods = 'bag' | 'food' | 'box';
const V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), Y = new THREE.Vector3(0, 1, 0), mix = (a: number, b: number, k: number): number => a + (b - a) * k;
/** How far its middle top (where it is held) lies above its bottom. */
const HIGH: Record<Goods, number> = { bag: 0.47, food: 0.43, box: 0 };
/** Paper with folds: a bag that is open at the top, a little creased, its sides tucked in. */
function sack(w: number, h: number, d: number, fold: boolean): THREE.BufferGeometry {
  const v: number[] = [], u: number[] = [], f: number[] = [], N = 6, ring = (y: number, k: number, tuck: number): void => { const a = w / 2 * k, b = d / 2 * k, P = [[-a, b], [0, b * 1.03], [a, b], [a - tuck, 0], [a, -b], [0, -b * 1.03], [-a, -b], [-a + tuck, 0]]; P.push(P[0]); let l = 0; P.forEach(([x, z], i) => { if (i) l += Math.hypot(x - P[i - 1][0], z - P[i - 1][1]); v.push(x, y, z); u.push(l / (2 * (w + d)), y / h); }); };
  for (let i = 0; i <= N; i++) { const t = i / N; ring(h * t, 1 - 0.012 * Math.sin(t * 3.1), d * 0.16 * t * t); } if (fold) { ring(h * 1.0, 0.97, d * 0.4); ring(h * 1.0 - 0.05, 0.985, d * 0.38); } const R = N + (fold ? 2 : 0); for (let i = 0; i < R; i++) for (let j = 0; j < 8; j++) { const a = i * 9 + j; f.push(a, a + 1, a + 9, a + 1, a + 10, a + 9); } const b = v.length / 3; for (const [x, z] of [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]]) { v.push(x, 0, z); u.push(0.02, 0.02); } f.push(b, b + 2, b + 1, b, b + 3, b + 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(f); const o = g.toNonIndexed(); o.computeVertexNormals(); g.dispose(); return o;
}
function paper(draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, w = 512, h = 256): THREE.CanvasTexture { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
/** Two cords (or twisted paper) from side to side, up to the hand. */
function cords(w: number, y: number, d: number, high: number, r: number): THREE.BufferGeometry[] { return [-1, 1].map((k) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-w, y - 0.05, d * k], [-w, y, d * k * 1.02], [-w * 0.72, y + high * 0.62, d * k * 0.7], [-w * 0.24, y + high, d * k * 0.1], [w * 0.24, y + high, d * k * 0.1], [w * 0.72, y + high * 0.62, d * k * 0.7], [w, y, d * k * 1.02], [w, y - 0.05, d * k]].map((p) => new THREE.Vector3(...(p as [number, number, number])))), 22, r, 5)); }

/** One piece, with the name and the colour of the house it comes from. */
export class Cargo {
  readonly root = new THREE.Group(); private swing = [0, 0]; private rate = [0, 0]; private last = [0, 0]; private vel = [0, 0]; private junk: { dispose(): void }[] = []; /** 0 … 1: how far it lies in the hand yet. */ grip = 0;
  constructor(readonly kind: Goods, name: string, cloth: string, metal: string) {
    const add = (g: THREE.BufferGeometry, m: THREE.Material): void => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; this.root.add(o); this.junk.push(g, m); }, std = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => tame(new THREE.MeshStandardMaterial(o), { key: 'cargo' });
    const words = (c: CanvasRenderingContext2D, x: number, y: number, room: number, size: number, col: string): void => { c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 ${size}px Georgia, "Times New Roman", serif`; const l = c.measureText(name).width; c.save(); c.translate(x, y); if (l > room) c.scale(room / l, room / l); c.fillText(name, 0, 0); c.restore(); };
    if (kind === 'box') {
      const top = paper((c, w, h) => { c.fillStyle = '#f7f1e6'; c.fillRect(0, 0, w, h); c.strokeStyle = metal; c.lineWidth = 3; c.strokeRect(14, 14, w - 28, h - 28); words(c, w / 2, h * 0.68, w * 0.7, 40, cloth); }, 256, 256), m = std({ map: top, roughness: 0.62 }), side = std({ color: 0xf2ebdd, roughness: 0.7 }); const g = new THREE.BoxGeometry(0.26, 0.12, 0.26); this.junk.push(g, top, side, m); const b = new THREE.Mesh(g, [side, side, m, side, side, side]); b.castShadow = b.receiveShadow = true; b.position.y = 0.06; this.root.add(b); const lid = new THREE.BoxGeometry(0.268, 0.028, 0.268).translate(0, 0.108, 0); const l = new THREE.Mesh(lid, [side, side, m, side, side, side]); l.castShadow = true; this.junk.push(lid); this.root.add(l);
      const silk = std({ color: new THREE.Color(cloth), roughness: 0.35 }); for (const r of [0, Math.PI / 2]) add(new THREE.BoxGeometry(0.018, 0.1265, 0.2715).translate(0, 0.0625, 0).rotateY(r), silk); for (const k of [-1, 1]) add(new THREE.TorusGeometry(0.032, 0.0055, 5, 14).scale(1, 0.62, 1).rotateX(-0.9).rotateY(k * 0.7).translate(k * 0.03, 0.142, 0), silk);
    } else {
      const food = kind === 'food', w = food ? 0.27 : 0.34, h = food ? 0.31 : 0.33, d = food ? 0.17 : 0.13, map = paper((c, W0, H0) => { c.fillStyle = food ? '#b98a56' : cloth; c.fillRect(0, 0, W0, H0); if (food) { c.globalAlpha = 0.05; for (let i = 0; i < 90; i++) { c.fillStyle = i % 2 ? '#5b3b1c' : '#fff'; c.fillRect((i * 71) % W0, 0, 1 + (i % 3), H0); } c.globalAlpha = 1; } const f = w / (2 * (w + d)); for (const x of [f / 2, f / 2 + 0.5]) { if (food) { c.fillStyle = 'rgba(248,240,224,.95)'; c.beginPath(); c.ellipse(W0 * x, H0 * 0.52, W0 * f * 0.40, H0 * 0.24, 0, 0, 7); c.fill(); } words(c, W0 * x, H0 * (food ? 0.53 : 0.5), W0 * f * 0.74, 42, food ? cloth : metal); if (!food) { c.strokeStyle = metal; c.lineWidth = 2; c.strokeRect(W0 * (x - f / 2) + 8, 9, W0 * f - 16, H0 - 18); } } });
      this.junk.push(map); map.wrapS = THREE.RepeatWrapping; const p = std({ map, roughness: food ? 0.85 : 0.42, side: THREE.DoubleSide }); add(sack(w, h, d, false), p); const cord = std({ color: food ? 0xa77b48 : new THREE.Color(metal), roughness: food ? 0.9 : 0.4 }); for (const g of cords(w * 0.24, h - 0.012, d / 2, HIGH[kind] - h, food ? 0.0042 : 0.0036)) add(g, cord);
      if (!food) { const tissue = std({ color: 0xf6efe4, roughness: 0.8, side: THREE.DoubleSide }), g = new THREE.ConeGeometry(0.055, 0.10, 7, 1, true); for (const [x, r] of [[-0.08, 0.3], [0.02, -0.2], [0.09, 0.5]]) add(g.clone().rotateZ(r).translate(x, h + 0.005, 0), tissue); g.dispose(); }
    }
    this.root.rotation.order = 'YXZ';
  }
  /** Tells the hands where to be: before the body is worked out for the moment. k: how far it is taken hold of; reach: the hand goes out to a place (in the figure's frame) instead. */
  hold(w: Walker, k: number, v: number, reach: readonly number[] | null = null, e = 0, left = false): void {
    const R = w.grips[left ? 0 : 1], m = left ? -1 : 1, h = w.b.hip, bob = Math.sin(w.ph * Math.PI * 2); this.grip = k;
    if (this.kind === 'box') { const y = h + 0.13, z = 0.33, c = reach ?? [0, 0, 0], at = [mix(0, c[0], e), mix(y, c[1] - 0.01, e) + 0.006 * bob * Math.min(1, v), mix(z, c[2], e)]; w.grips.forEach((g, i) => { const s = i ? -1 : 1; g.k = k; g.at = [at[0] + s * 0.105, at[1], at[2] - 0.02]; g.thumb = [s, 0.15, 0.25]; g.fingers = [-s * 0.15, -0.05, 1]; g.elbow = [s * 0.35, -1, -0.35]; g.close = 0.35; g.on = 'flat'; }); return; }
    const x = -0.285 * w.b.k * m, at = [x, h - 0.135 + 0.008 * bob * Math.min(1, v), 0.035 + 0.05 * bob * m * Math.min(1, v)]; R.k = k; for (let q = 0; q < 3; q++) R.at[q] = reach ? mix(at[q], reach[q], e) : at[q]; R.thumb = [mix(0.1, 0.25, e) * m, mix(0, 0.1, e), 1]; R.fingers = [mix(0.12, -0.2, e) * m, -1, mix(0.05, 0.3, e)]; R.elbow = [-0.35 * m, mix(-0.4, -1, e), mix(-1, -0.3, e)]; R.close = 0.95; R.on = 'thin';
  }
  /** Hangs from a place in the world, turned that way. */
  hang(dt: number, x: number, y: number, z: number, yaw: number): void {
    const o = this.last, S = this.swing, T = this.rate; if (dt > 0) { const vx = (x - o[0]) / dt, vz = (z - o[1]) / dt, near = Math.hypot(vx, vz) < 9, ax = near ? (vx - this.vel[0]) / dt : 0, az = near ? (vz - this.vel[1]) / dt : 0; this.vel = near ? [vx, vz] : [0, 0]; const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) [ax, az].forEach((a, q) => { T[q] += (-Math.max(-14, Math.min(14, a)) * 2.0 - S[q] * 26 - T[q] * 4.2) * h; S[q] = Math.max(-0.5, Math.min(0.5, S[q] + T[q] * h)); }); } this.last = [x, z];
    const k = this.kind === 'box' ? 0 : 1; E.set(-S[1] * k, 0, S[0] * k); Q.setFromEuler(E); this.root.quaternion.setFromAxisAngle(Y, yaw + (k ? Math.PI / 2 : 0)).premultiply(Q); this.root.position.set(x, y, z).sub(V.set(0, HIGH[this.kind], 0).applyQuaternion(Q));
  }
  /** Stands somewhere: on a counter, on a seat. */
  stand(x: number, y: number, z: number, yaw: number): void { this.swing = [0, 0]; this.rate = [0, 0]; this.vel = [0, 0]; this.last = [x, z]; this.root.position.set(x, y, z); this.root.quaternion.setFromAxisAngle(Y, yaw); }
  /** Where a hand takes it, for how it stands now. */
  top(): [number, number, number] { const p = this.root.position; W.set(0, HIGH[this.kind], 0).applyQuaternion(this.root.quaternion).add(p); return [W.x, W.y, W.z]; }
  free(): void { this.root.removeFromParent(); for (const o of this.junk) o.dispose(); }
}
