// Purple Sector: the driver's arms: gloves that hold the steering wheel's grips however far it turns, with
// wrists, elbows and shoulders that follow. A skeleton of three bones an arm; the model carries the weights.
import { THREE } from '@core/three';

/** Places on the car, as in tools/purple-sector/car/crew.py (x = left, y = up, z = forward). */
export const WHEEL = new THREE.Vector3(0, 0.592, 0.352), TILT = 0.34;
const WRIST = new THREE.Vector3(0.149, -0.021, -0.090).applyAxisAngle(new THREE.Vector3(1, 0, 0), TILT).add(WHEEL);
const ELBOW = new THREE.Vector3(0.192, 0.452, -0.022), SHOULDER = new THREE.Vector3(0.192, 0.560, -0.300);

interface Arm { hand: THREE.Bone; fore: THREE.Bone; upper: THREE.Bone; w0: THREE.Vector3; e0: THREE.Vector3; s0: THREE.Vector3 }
const V = (): THREE.Vector3 => new THREE.Vector3(), w1 = V(), e1 = V(), d0 = V(), d1 = V(), pole = V(), axis = V(), T = new THREE.Matrix4(), S = new THREE.Matrix4(), R = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion();
/** out = the rigid move that takes `a` to `b` turned by `q`. */
const move = (out: THREE.Matrix4, a: THREE.Vector3, b: THREE.Vector3, q: THREE.Quaternion): void => { out.makeTranslation(b.x, b.y, b.z).multiply(R.makeRotationFromQuaternion(q)).multiply(T.makeTranslation(-a.x, -a.y, -a.z)); };

export class Arms {
  readonly mesh: THREE.SkinnedMesh; private arms: Arm[] = []; private at = 99;
  constructor(src: THREE.BufferGeometry, mat: THREE.Material) {
    // the model's colours are the weights of hand, forearm and upper arm; the side tells left from right
    const g = src.clone(), p = g.getAttribute('position'), c = g.getAttribute('color'), n = p.count, idx = new Uint16Array(n * 4), wt = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const o = p.getX(i) > 0 ? 0 : 3, a = c.getX(i), b = c.getY(i), d = c.getZ(i), s = a + b + d || 1; idx.set([o, o + 1, o + 2, 0], i * 4); wt.set([a / s, b / s, d / s, 0], i * 4); }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(wt, 4)); g.deleteAttribute('color');
    this.mesh = new THREE.SkinnedMesh(g, mat); this.mesh.frustumCulled = false; const bones: THREE.Bone[] = [];
    for (const s of [1, -1]) { const b = [0, 1, 2].map(() => { const q = new THREE.Bone(); q.matrixAutoUpdate = false; this.mesh.add(q); bones.push(q); return q; }), f = (v: THREE.Vector3): THREE.Vector3 => new THREE.Vector3(v.x * s, v.y, v.z); this.arms.push({ hand: b[0], fore: b[1], upper: b[2], w0: f(WRIST), e0: f(ELBOW), s0: f(SHOULDER) }); }
    this.mesh.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4()); this.pose(0);
  }
  /** The steering wheel turned by `a` (radians about its own axis). */
  pose(a: number): void {
    if (Math.abs(a - this.at) < 1e-4) return; this.at = a; axis.set(0, 0, 1).applyAxisAngle(d0.set(1, 0, 0), TILT); Q.setFromAxisAngle(axis, a);
    for (const k of this.arms) {
      move(k.hand.matrix, WHEEL, WHEEL, Q); w1.copy(k.w0).applyMatrix4(k.hand.matrix);
      // the elbow: where the two bones meet, bent the way it hangs at rest
      const L1 = k.e0.distanceTo(k.s0), L2 = k.w0.distanceTo(k.e0); d1.copy(w1).sub(k.s0); const D = Math.min(d1.length(), (L1 + L2) * 0.995); d1.normalize(); const m = (L1 * L1 - L2 * L2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, L1 * L1 - m * m));
      pole.copy(k.e0).sub(k.s0); pole.addScaledVector(d1, -pole.dot(d1)).normalize(); e1.copy(k.s0).addScaledVector(d1, m).addScaledVector(pole, h);
      d0.copy(k.w0).sub(k.e0).normalize(); d1.copy(w1).sub(e1).normalize(); Q2.setFromUnitVectors(d0, d1); S.makeRotationAxis(d1, a * d1.dot(axis) * 0.5); Q2.premultiply(new THREE.Quaternion().setFromRotationMatrix(S)); move(k.fore.matrix, k.w0, w1, Q2);
      d0.copy(k.e0).sub(k.s0).normalize(); d1.copy(e1).sub(k.s0).normalize(); Q2.setFromUnitVectors(d0, d1); move(k.upper.matrix, k.s0, k.s0, Q2);
      for (const b of [k.hand, k.fore, k.upper]) b.matrixWorldNeedsUpdate = true;
    }
  }
}
