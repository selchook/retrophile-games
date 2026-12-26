// Purple Sector: a body posed from what it touches. In: where the hips are, how the trunk leans, where the feet stand, what the hands
// hold and what the eyes look at. Out: one 3 x 4 matrix per bone (figures.ts) that takes a corner of the resting figure to its place.
// Everything is in the frame of whoever asks (crew.ts: the car's box): x to the left, y up, z ahead, metres. No three.js, no screen.
import { BONES, FIGURES } from './figures';

export const BONE_COUNT = BONES.length;
export type V3 = [number, number, number];
const at = (n: (typeof BONES)[number]): number => BONES.indexOf(n);
const PEL = at('pelvis'), WAI = at('waist'), CHE = at('chest'), NEC = at('neck'), HEA = at('head'), CLA = [at('claL'), at('claR')], UAR = [at('uarL'), at('uarR')], FAR = [at('farL'), at('farR')], HAN = [at('hanL'), at('hanR')], THI = [at('thiL'), at('thiR')], CAL = [at('calL'), at('calR')], FOO = [at('fooL'), at('fooR')], BAL = [at('balL'), at('balR')];
const PARENT = BONES.map((n) => ({ pelvis: -1, waist: PEL, chest: WAI, neck: CHE, head: NEC, claL: CHE, claR: CHE, uarL: CLA[0], uarR: CLA[1], farL: UAR[0], farR: UAR[1], hanL: FAR[0], hanR: FAR[1], thiL: PEL, thiR: PEL, calL: THI[0], calR: THI[1], fooL: CAL[0], fooR: CAL[1], balL: FOO[0], balR: FOO[1], sktF: PEL, sktB: PEL })[n]);

export const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x)), mix = (a: number, b: number, k: number): number => a + (b - a) * k, ease = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a || 1e-9), 0, 1); return t * t * (3 - 2 * t); };
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], len = (a: V3): number => Math.hypot(a[0], a[1], a[2]), unit = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], lerp3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

type M3 = number[];
const mul = (a: M3, b: M3): M3 => { const o = new Array<number>(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o; };
export const turn = (r: M3, v: V3): V3 => [r[0] * v[0] + r[1] * v[1] + r[2] * v[2], r[3] * v[0] + r[4] * v[1] + r[5] * v[2], r[6] * v[0] + r[7] * v[1] + r[8] * v[2]];
const back = (r: M3, v: V3): V3 => [r[0] * v[0] + r[3] * v[1] + r[6] * v[2], r[1] * v[0] + r[4] * v[1] + r[7] * v[2], r[2] * v[0] + r[5] * v[1] + r[8] * v[2]];
/** Turn (y, to the left), then lean (x, ahead), then tilt (z). */
export function euler(x: number, y: number, z: number): M3 { const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z); return [c * e + d * b * f, -c * f + d * b * e, d * a, a * f, a * e, -b, -d * e + c * b * f, d * f + c * b * e, c * a]; }
/** An upright frame whose first axis is d and whose second leans to p. */
const frame = (d: V3, p: V3): M3 => { const x = unit(d); let y = add(p, x, -dot(p, x)); if (len(y) < 1e-5) y = add([x[1], x[2], x[0]], x, -(x[1] * x[0] + x[2] * x[1] + x[0] * x[2])); y = unit(y); const z = cross(x, y); return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]; };
const flip = (a: M3): M3 => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]];
/** The rotation that takes direction d with pole p to direction e with pole q. */
const carry = (d: V3, p: V3, e: V3, q: V3): M3 => mul(frame(e, q), flip(frame(d, p)));

/** A foot: the ball of it stands at (x, z), y above the ground; pitch lifts the heel (less than 0: the toes); kneel: 0..1, the knee points along `knee` instead of the way the foot does. */
export interface Foot { x: number; y: number; z: number; yaw: number; pitch: number; knee: V3; kneel: number }
/** A hand. k: 1 holds something, 0 hangs from the shoulder by `rest` (forward, outward, elbow in radians).
 *  at: the middle of what the closed hand holds; thumb: the way its length points on the thumb's side; fingers: the way from the wrist to the knuckles; elbow: where the elbow hangs; close: 0 open, 1 a fist. */
export interface Hand { k: number; at: V3; thumb: V3; fingers: V3; elbow: V3; close: number; rest: V3 }
export interface Pose { hip: V3; yaw: number; lean: number; tilt: number; /** The trunk against the hips: bent ahead, turned to the left, bent to the side. */ bend: number; twist: number; side: number; look: V3 | null; feet: [Foot, Foot]; hands: [Hand, Hand] }
export const foot = (): Foot => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, knee: [0, -1, 0.5], kneel: 0 }), hand = (): Hand => ({ k: 0, at: [0, 0, 0], thumb: [0, 0, 1], fingers: [0, -1, 0], elbow: [0, -1, 0], close: 0.35, rest: [0, 0.06, 0.25] });
export const pose = (): Pose => ({ hip: [0, 0.93, 0], yaw: 0, lean: 0, tilt: 0, bend: 0, twist: 0, side: 0, look: null, feet: [foot(), foot()], hands: [hand(), hand()] });

/** From the left wrist to the middle of what the closed hand holds; the right one is its mirror. */
const HOLD: V3 = [-0.0256, -0.085, 0.018];

export class Rig {
  readonly bones = new Float32Array(BONE_COUNT * 12); readonly P: V3[] = BONES.map(() => [0, 0, 0]); private R: M3[] = BONES.map(() => [1, 0, 0, 0, 1, 0, 0, 0, 1]); private J: V3[];
  /** How far a hand or a foot is from where it should be (0 when it gets there): left hand, right hand, left foot, right foot. */ readonly miss = [0, 0, 0, 0];
  /** The hips of the standing figure above the ground. */ readonly stand: number; readonly half: number;
  constructor(name: keyof typeof FIGURES, readonly size = 1) { const j = FIGURES[name].joints as readonly number[]; this.J = BONES.map((_, i) => [j[i * 3], j[i * 3 + 1], j[i * 3 + 2]]); this.stand = this.J[THI[0]][1] * size; this.half = this.J[FOO[0]][0] * size; }
  private rest(a: number, b: number): V3 { return sub(this.J[b], this.J[a]); }
  /** Hangs a joint where its parent has carried it, turned by r. */
  private set(i: number, r: M3): void { const p = PARENT[i]; this.R[i] = r; if (p >= 0) this.P[i] = add(this.P[p], turn(this.R[p], this.rest(p, i)), this.size); }

  solve(q: Pose): Float32Array {
    const { J, P, size } = this, hips = euler(q.lean, q.yaw, q.tilt), mid: V3 = [(J[THI[0]][0] + J[THI[1]][0]) / 2, J[THI[0]][1], J[THI[0]][2]], lift = this.stride(q, hips, mid); let chest = hips, bend = q.bend, side = q.side, drop = 0; const K = Math.max(q.hands[0].k, q.hands[1].k); this.R[PEL] = hips;
    // the trunk goes along with an arm that is too short, and in the end the knees
    for (let i = 0; ; i++) {
      P[PEL] = add([q.hip[0], q.hip[1] - lift[2] - drop, q.hip[2]], turn(hips, sub(J[PEL], mid)), size);
      this.set(WAI, mul(hips, euler(bend * 0.5, q.twist * 0.4, side * 0.5))); chest = mul(this.R[WAI], euler(bend * 0.5, q.twist * 0.6, side * 0.5)); this.set(CHE, chest); if (i === 7) break; if (i === 6) { bend = mix(q.bend, bend, K); side = mix(q.side, side, K); drop *= K; continue; }
      let v: V3 = [0, 0, 0]; for (const e of [0, 1]) { const h = q.hands[e]; if (h.k < 0.002) continue; const g = carry([0, 0, 1], [0, -1, 0], h.thumb, h.fingers), w = sub(h.at, turn(g, [HOLD[0] * (e ? -1 : 1) * size, HOLD[1] * size, HOLD[2] * size])), sh = add(add(P[CHE], turn(chest, this.rest(CHE, CLA[e])), size), turn(chest, this.rest(CLA[e], UAR[e])), size), d = sub(w, sh), over = len(d) - 0.95 * size * (len(this.rest(UAR[e], FAR[e])) + len(this.rest(FAR[e], HAN[e]))); if (over > 0) v = add(v, unit(d), (over * h.k) / K); }
      if (len(v) < 1e-4) { i = 5; continue; } const l = back(hips, v), b0 = bend, s0 = side, d0 = drop; bend = clamp(bend + (l[2] - Math.min(0, l[1]) * 0.6) / 0.62, q.bend - 0.35, q.bend + 0.75); side = clamp(side - l[0] / 0.75, q.side - 0.4, q.side + 0.4); drop = clamp(drop + Math.max(0, -v[1]) * 0.45, 0, 0.24 * size); if (bend === b0 && side === s0 && drop === d0) i = 5;
    }
    // the head: as far towards what it looks at as a neck allows
    let hx = -(q.lean + bend) * 0.45, hy = 0; if (q.look) { const eye = add(P[CHE], turn(chest, add(this.rest(CHE, HEA), [0, 0.07, 0.05])), size), d = back(chest, sub(q.look, eye)), flat = Math.hypot(d[0], d[2]); hy = clamp(Math.atan2(d[0], d[2]), -1.25, 1.25); hx = clamp(Math.atan2(-d[1], flat), -0.85, 0.75); }
    this.set(NEC, mul(chest, euler(hx * 0.4, hy * 0.4, 0))); this.set(HEA, mul(chest, euler(hx, hy, 0)));
    for (const e of [0, 1]) this.arm(e, q.hands[e], chest); for (const e of [0, 1]) this.leg(e, q.feet[e], hips, lift[e]);
    for (const i of [at('sktF'), at('sktB')]) this.set(i, hips);
    const o = this.bones; for (let i = 0; i < BONE_COUNT; i++) { const r = this.R[i], p = P[i], j = J[i], a = i * 12; for (let k = 0; k < 3; k++) { const x = r[k * 3] * size, y = r[k * 3 + 1] * size, z = r[k * 3 + 2] * size; o[a + k * 4] = x; o[a + k * 4 + 1] = y; o[a + k * 4 + 2] = z; o[a + k * 4 + 3] = p[k] - x * j[0] - y * j[1] - z * j[2]; } } return o;
  }
  /** Two bones from a to c, the joint between them towards pole; stretched if it is too far. */
  private bendTo(a: V3, c: V3, u: number, l: number, pole: V3): { mid: V3; end: V3; dir: V3; off: number } {
    const d = sub(c, a), far = len(d), reach = clamp(far, Math.abs(u - l) + 0.02, (u + l) * 0.9985), n = unit(d), x = (u * u - l * l + reach * reach) / (2 * reach), h = Math.sqrt(Math.max(0, u * u - x * x)); let p = add(pole, n, -dot(pole, n)); p = len(p) < 1e-4 ? unit(cross(n, [n[2], n[0], n[1]])) : unit(p); return { mid: add(add(a, n, x), p, h), end: add(a, n, reach), dir: p, off: Math.max(0, far - reach) };
  }
  private arm(e: number, h: Hand, chest: M3): void {
    const { P, size } = this, s = e ? -1 : 1, cla = CLA[e], uar = UAR[e], far = FAR[e], han = HAN[e]; let hr: M3, wrist: V3, elbow: V3;
    this.set(cla, chest); const sh0 = add(P[cla], turn(chest, this.rest(cla, uar)), size), u = len(this.rest(uar, far)) * size, l = len(this.rest(far, han)) * size, hold: V3 = [HOLD[0] * s * size, HOLD[1] * size, HOLD[2] * size];
    // hanging: from the shoulder, by three angles
    const [fwd, out, el] = h.rest, r0 = mul(chest, euler(-fwd, 0, s * out)), e0 = add(sh0, turn(r0, this.rest(uar, far)), size), r1 = mul(r0, euler(-el, 0, 0)), w0 = add(e0, turn(r1, this.rest(far, han)), size);
    if (h.k < 0.002) { this.set(uar, r0); this.set(far, r1); this.set(han, r1); this.miss[e] = 0; return; }
    const g = carry([0, 0, 1], [0, -1, 0], h.thumb, h.fingers), w1 = sub(h.at, turn(g, hold)); wrist = lerp3(w0, w1, h.k); elbow = h.k > 0.998 ? h.elbow : lerp3(sub(e0, lerp3(sh0, w0, 0.5)), h.elbow, h.k);
    hr = h.k > 0.998 ? g : carry([0, 0, 1], [0, -1, 0], lerp3(turn(r1, [0, 0, 1]), unit(h.thumb), h.k), lerp3(turn(r1, [0, -1, 0]), unit(h.fingers), h.k));
    // the shoulder gives a little towards what is far away
    const d = sub(wrist, sh0), over = clamp((len(d) - (u + l) * 0.86) / (u + l), 0, 0.2); if (over > 0) { const t = back(chest, unit(d)); this.set(cla, mul(chest, euler(-over * 1.1 * clamp(t[1], -0.2, 1) * 0, -s * over * 1.6 * t[2], s * over * 1.6 * Math.max(0, t[1])))); }
    const sh = add(P[cla], turn(this.R[cla], this.rest(cla, uar)), size), b = this.bendTo(sh, wrist, u, l, elbow), bent: V3 = [-b.dir[0], -b.dir[1], -b.dir[2]];
    this.set(uar, carry(this.rest(uar, far), [0, 0, 1], sub(b.mid, sh), bent)); const straight = carry(this.rest(far, han), [0, 0, 1], sub(b.end, b.mid), bent), t0 = turn(straight, [0, 0, 1]), t1 = turn(hr, [0, 0, 1]), ax = unit(sub(b.end, b.mid)), flat = (v: V3): V3 => unit(add(v, ax, -dot(v, ax)));
    // half of the hand's turn is in the forearm
    this.set(far, carry(this.rest(far, han), [0, 0, 1], sub(b.end, b.mid), add(flat(t0), flat(t1), dot(flat(t0), flat(t1)) < -0.95 ? 0.6 : 1))); this.set(han, hr); this.miss[e] = b.off * h.k;
  }
  /** Where the ankle of a foot is; the heel stands when the toes come up: the ball rises about it. */
  private ankle(e: number, f: Foot, pitch: number): V3 { const { J, size } = this, foo = FOO[e], bal = BAL[e]; return add([f.x, f.y + J[bal][1] * size + (pitch < 0 ? -Math.sin(pitch) * 0.13 * size : 0), f.z], turn(euler(pitch, f.yaw, 0), this.rest(bal, foo)), size); }
  /** How far each heel has to come up so that its leg reaches, and how far the hips have to come down when that is not enough. */
  private stride(q: Pose, hips: M3, mid: V3): V3 {
    const { J, size } = this, out: V3 = [0, 0, 0]; for (const e of [0, 1]) {
      const f = q.feet[e], hip = add(q.hip, turn(hips, sub(J[THI[e]], mid)), size), L = (len(this.rest(THI[e], CAL[e])) + len(this.rest(CAL[e], FOO[e]))) * size * 0.992, need = (p: number): number => { const a = this.ankle(e, f, p), h = Math.hypot(a[0] - hip[0], a[2] - hip[2]); return hip[1] - a[1] - Math.sqrt(Math.max(0, L * L - h * h)); };
      let n = need(f.pitch); if (n <= 0) continue; const room = clamp(1.05 - Math.max(0, f.pitch), 0, 1.05), full = need(f.pitch + room); if (f.pitch > -0.02 && full < n) { if (full <= 0) { let a = 0, b = room; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (need(f.pitch + m) > 0) a = m; else b = m; } out[e] = b; n = 0; } else { out[e] = room; n = full; } } out[2] = Math.max(out[2], n);
    } return out;
  }
  private leg(e: number, f0: Foot, hips: M3, lift: number): void {
    const f = lift ? { ...f0, pitch: f0.pitch + lift } : f0, { P, size } = this, thi = THI[e], cal = CAL[e], foo = FOO[e], bal = BAL[e], toe = euler(0, f.yaw, 0), fr = euler(f.pitch, f.yaw, 0), a = this.ankle(e, f, f.pitch);
    this.set(thi, hips); const hip = P[thi], b = this.bendTo(hip, a, len(this.rest(thi, cal)) * size, len(this.rest(cal, foo)) * size, lerp3(unit(add(turn(toe, [0, 0, 1]), turn(hips, [0, 0, 1]), 0.8)), f.knee, f.kneel));
    this.set(thi, carry(this.rest(thi, cal), [0, 0, 1], sub(b.mid, hip), b.dir)); this.set(cal, carry(this.rest(cal, foo), [0, 0, 1], sub(b.end, b.mid), b.dir)); this.set(foo, fr); this.set(bal, f.pitch > 0 ? toe : fr); this.miss[2 + e] = b.off;
  }
}
