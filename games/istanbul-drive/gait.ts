// Istanbul Drive: how a body moves. Feet are set down on the ground and stay there until they are lifted; hips, knees, trunk and
// arms follow from that. In: where somebody is, which way they face, how fast they go and what they are doing. Out: one 3 x 4
// matrix per bone (figures.ts), in the figure's own frame: +z ahead, +x to its left, y up, metres. No three.js, no screen.
import { BONES, FIGURES } from './figures';
import { HEROES } from './heroes';

/** What the upper body does while the legs stand or walk. */
/** chat, text: talking and reading a telephone on a chair. */
export type Act = 'none' | 'phone' | 'call' | 'talk' | 'wave' | 'hello' | 'guard' | 'sit' | 'chat' | 'text' | 'brolly' | 'drive';
const seated = (a: Act): boolean => a === 'sit' || a === 'drive' || a === 'chat' || a === 'text', speaks = (a: Act): boolean => a === 'talk' || a === 'chat', reads = (a: Act): boolean => a === 'phone' || a === 'text';
export const BONE_COUNT = BONES.length;
const at = (n: (typeof BONES)[number]): number => BONES.indexOf(n);
const PEL = at('pelvis'), WAI = at('waist'), CHE = at('chest'), NEC = at('neck'), HEA = at('head'), CLA = [at('claL'), at('claR')], UAR = [at('uarL'), at('uarR')], FAR = [at('farL'), at('farR')], HAN = [at('hanL'), at('hanR')], THI = [at('thiL'), at('thiR')], CAL = [at('calL'), at('calR')], FOO = [at('fooL'), at('fooR')], BAL = [at('balL'), at('balR')], SKF = at('sktF'), SKB = at('sktB');
const PARENT = BONES.map((n) => ({ pelvis: -1, waist: PEL, chest: WAI, neck: CHE, head: NEC, claL: CHE, claR: CHE, uarL: CLA[0], uarR: CLA[1], farL: UAR[0], farR: UAR[1], hanL: FAR[0], hanR: FAR[1], thiL: PEL, thiR: PEL, calL: THI[0], calR: THI[1], fooL: CAL[0], fooR: CAL[1], balL: FOO[0], balR: FOO[1], sktF: PEL, sktB: PEL })[n]);
const DEG = Math.PI / 180, TAU = Math.PI * 2;
const ease = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, t: number): number => a + (b - a) * t, wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), near = (a: number, b: number, k: number): number => a + Math.max(-k, Math.min(k, b - a));

type M3 = Float64Array; // rows of a rotation
const m3 = (): M3 => new Float64Array(9);
/** Turn y, then lean x, then tilt z: the rotation Ry Rx Rz. */
function euler(o: M3, x: number, y: number, z: number): M3 { const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z); o[0] = c * e + d * b * f; o[1] = -c * f + d * b * e; o[2] = d * a; o[3] = a * f; o[4] = a * e; o[5] = -b; o[6] = -d * e + c * b * f; o[7] = d * f + c * b * e; o[8] = c * a; return o; }
function times(o: M3, a: M3, b: M3): M3 { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) T[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; o.set(T); return o; }
const T = m3(), A3 = m3(), B3 = m3(), C3 = m3();
/** The rotation that takes direction d with pole p to direction e with pole q (poles need not be square to them). */
function carry(o: M3, d: number[], p: number[], e: number[], q: number[]): M3 { frame(A3, d, p); frame(B3, e, q); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = B3[i * 3] * A3[j * 3] + B3[i * 3 + 1] * A3[j * 3 + 1] + B3[i * 3 + 2] * A3[j * 3 + 2]; return o; }
function frame(o: M3, d: number[], p: number[]): void { const l = Math.hypot(d[0], d[1], d[2]) || 1, x = d[0] / l, y = d[1] / l, z = d[2] / l, k = p[0] * x + p[1] * y + p[2] * z; let a = p[0] - k * x, b = p[1] - k * y, c = p[2] - k * z; const n = Math.hypot(a, b, c) || 1; a /= n; b /= n; c /= n; o[0] = x; o[3] = y; o[6] = z; o[1] = a; o[4] = b; o[7] = c; o[2] = y * c - z * b; o[5] = z * a - x * c; o[8] = x * b - y * a; }

/** The sizes of a figure, read once. */
export interface Build { J: Float64Array; hip: number; half: number; thigh: number; shin: number; ankle: number; toe: number[][]; k: number; /** From the left wrist to the middle of what the closed hand holds. */ hold: number[] }
const builds = new Map<string, Build>();
export function build(name: string): Build { let b = builds.get(name); if (b) return b; const own = (HEROES as Record<string, { joints: number[]; hold: number[] } | undefined>)[name], J = new Float64Array((own ?? FIGURES[name]).joints), d = (a: number, c: number): number => Math.hypot(J[a * 3] - J[c * 3], J[a * 3 + 1] - J[c * 3 + 1], J[a * 3 + 2] - J[c * 3 + 2]); b = { J, hip: J[THI[0] * 3 + 1], half: J[FOO[0] * 3], thigh: d(THI[0], CAL[0]), shin: d(CAL[0], FOO[0]), ankle: J[FOO[0] * 3 + 1], toe: [0, 1].map((i) => [0, 1, 2].map((c) => J[BAL[i] * 3 + c] - J[FOO[i] * 3 + c])), k: J[THI[0] * 3 + 1] / 0.93, hold: own?.hold ?? [-0.012, -0.082, 0.016] }; builds.set(name, b); return b; }

/** A seat: the hips above its floor, how far ahead the feet rest, how far the back leans (degrees); the steering wheel from the hips (up, ahead) and its radius, for who holds one. */
export interface Chair { h: number; ahead: number; lean: number; wheel?: [number, number, number] }
/** Something for a hand to hold: how much it does (0 ... 1), where the middle of the fist goes, which way the thumb's side points along it, which
 *  way the fingers would like to point from the wrist, where the elbow hangs, how far the hand closes. All in the figure's own frame. */
export interface Grip { k: number; at: number[]; thumb: number[]; fingers: number[]; elbow: number[]; close: number }
const grip = (): Grip => ({ k: 0, at: [0, 0, 0], thumb: [0, 1, 0], fingers: [0, 0, 1], elbow: [0, -1, 0], close: 1 });
/** A body placed joint by joint (getting out of a car, working the pedals): the hips' height, how much it sits, how the trunk leans (radians, back is less than 0), the feet in the figure's own frame. */
export interface Placed { hip: number; sit: number; lean: number; feet: [Step, Step] }
export interface Step { x: number; y: number; z: number; yaw: number; pitch: number }
/** The rim of a steering wheel: a place on it, by the clock (radians from the top, clockwise for who sits at it), for a hand of the figure at the origin. up, ahead: the hub from the hips; tilt: how far its top leans ahead. */
export function onRim(g: Grip, side: number, clock: number, hub: number[], radius: number, tilt: number, off = 0): void {
  const c = Math.cos(clock), s = Math.sin(clock), ct = Math.cos(tilt), st = Math.sin(tilt), U = [0, ct, st], n = [0, -st, ct], e = side ? -1 : 1; for (let q = 0; q < 3; q++) { const x = q ? 0 : -1; g.at[q] = hub[q] + radius * (c * U[q] + s * x) - off * n[q]; g.thumb[q] = e * (-s * U[q] + c * x); g.fingers[q] = n[q] * 0.9 - (c * U[q] + s * x) * 0.45; } g.elbow[0] = e * 0.55; g.elbow[1] = -1; g.elbow[2] = -0.15;
}
export const BENCH: Chair = { h: 0.545, ahead: 0.40, lean: 7 };

interface Foot { x: number; z: number; h: number; yaw: number; /** Where it was lifted. */ fx: number; fz: number; fh: number; fy: number; /** -1 on the ground, else how far through the air, 0 ... 1. */ air: number; pitch: number }
interface Arm { up: number; out: number; twist: number; bend: number; sway: number }
/** What the arms do in each act: forward, outward, turned in, elbow (degrees); how much of the walk's swing is left. Left arm, right arm. */
const ARMS: Record<Act, [number, number, number, number, number][]> = {
  none: [[0, 0, 0, 0, 1], [0, 0, 0, 0, 1]], phone: [[0, 0, 0, 0, 0.9], [16, -4, 34, 86, 0.08]], call: [[0, 0, 0, 0, 0.8], [34, 34, 26, 138, 0.05]], talk: [[16, 2, 18, 58, 0.3], [22, 4, 22, 74, 0.3]], wave: [[2, 0, 0, 12, 0.4], [150, 28, -10, 34, 0]], hello: [[2, 0, 0, 12, 0.4], [58, 34, -30, 112, 0]], guard: [[44, 12, 14, 84, 0], [40, 12, 14, 92, 0]], sit: [[21, 1, 16, 47, 0], [24, 1, 18, 44, 0]], brolly: [[0, 0, 0, 0, 0.8], [34, 0, 16, 104, 0.1]], drive: [[52, 0, 6, 40, 0], [47, -2, 8, 50, 0]], chat: [[34, 2, 20, 62, 0], [40, 4, 18, 80, 0]], text: [[21, 1, 16, 47, 0], [22, -4, 34, 92, 0]],
};

/** Stride (two steps) and the share of it a foot spends on the ground, by speed, for legs of ordinary length. */
export function stride(v: number, k: number): { len: number; duty: number; run: number } { const run = ease(1.95, 2.6, v); return { len: 2 * k * mix(0.32 + 0.29 * v, 0.46 + 0.27 * v, run), duty: mix(0.655 - 0.045 * v, Math.max(0.26, 0.50 - 0.045 * v), run), run }; }

/** How far ahead of the hips a foot comes down. */
const landing = (g: { len: number; duty: number; run: number }): number => g.len * mix(0.212, 0.42 * g.duty, g.run);

export class Walker {
  readonly bones = new Float32Array(BONE_COUNT * 12); /** Where the ground under the figure is, smoothed over its steps. */ y = 0; readonly feet: [Foot, Foot] = [foot(), foot()]; ph = 0; /** Hips above the ground. */ hips = 0; /** What they sit on, when they sit. */ chair = BENCH;
  /** The telephone in the right hand: how far it is out; its long side, the way its screen faces, its middle. */ held = 0; readonly slab = new Float64Array(9); private ear = 0; private eye = 0;
  private x = 0; private z = 0; private yaw = 0; private fresh = true; private going = false; private lean = 0; private turn = 0; private v = 0; private arms: [Arm, Arm] = [arm(), arm()]; /** What the hands hold; how far each is closed. */ readonly grips: [Grip, Grip] = [grip(), grip()]; readonly fists = [0, 0]; /** The trunk pushed about from outside: to the side (left is less than 0), ahead, turned to the left (radians). */ readonly sway = [0, 0, 0]; /** Where the head looks, up or down (radians, down is more), instead of what the act would have it do. */ gaze: number | null = null; private placed: Placed | null = null; private fing: number[][] = [[0, 0, 0], [0, 0, 0]]; private look = 0; private nod = 0; private t: number; private low = 0; private sit = 0; private crouch = 0; private R: M3[] = BONES.map(m3); private P = new Float64Array(BONE_COUNT * 3);
  constructor(readonly b: Build, readonly seed: number, /** A bag on a shoulder: +1 left, -1 right. */ readonly bag = 0) { this.t = seed * 50; this.ph = (seed * 7.3) % 1; this.hips = b.hip; }
  /** Forget where the feet were. */
  reset(): void { this.fresh = true; }
  /** scale: how much larger than the figure this person is; look: which way the head turns, against the body (radians). */
  update(dt: number, x: number, z: number, yaw: number, v: number, act: Act, look: number, scale: number, ground: (x: number, z: number) => number): void {
    const b = this.b, F = this.feet, k = b.k * scale, sitting = seated(act); this.t += dt; v = Math.min(6, v); if (!this.fresh && Math.hypot(x - this.x, z - this.z) > 1.2 + v * dt * 2) this.fresh = true;
    const s = Math.sin(yaw), c = Math.cos(yaw), spin = this.fresh || dt <= 0 ? 0 : wrap(yaw - this.yaw) / dt, g = stride(v, k), walk = !sitting && v > (this.going ? 0.10 : 0.16); this.turn += (Math.max(-2.5, Math.min(2.5, spin)) - this.turn) * Math.min(1, dt * 6); const push = this.fresh || dt <= 0 ? 0 : (v - this.v) / dt; this.v = v;
    const half = b.half * scale * (walk ? mix(0.62, 0.30, g.run) : 1.05), rest = (i: number, o: Foot): void => { const e = i ? -1 : 1, ahead = sitting ? (this.chair.ahead + 0.05 * ((this.seed * 11 + i * 0.5) % 1)) * scale : (i ? 0.03 : -0.03) * scale * ((this.seed * 5) % 1 < 0.5 ? 1 : -1), side = half * (sitting ? 1.15 : 1) * e; o.x = x + s * ahead + c * side; o.z = z + c * ahead - s * side; o.yaw = yaw + e * 3 * DEG; };
    if (this.fresh) { // set down as if it had always been here
      F.forEach((f, i) => { rest(i, f); if (walk) { const p = (this.ph + i * 0.5) % 1, a = p < g.duty ? landing(g) - p * g.len : 0; f.x = x + s * a + c * half * (i ? -1 : 1); f.z = z + c * a - s * half * (i ? -1 : 1); f.yaw = yaw; } f.h = ground(f.x, f.z); f.fx = f.x; f.fz = f.z; f.fh = f.h; f.fy = f.yaw; f.air = -1; f.pitch = 0; }); this.y = (F[0].h + F[1].h) / 2; this.fresh = false; this.going = walk; this.low = 0; this.look = look; this.sit = sitting ? 1 : 0; }
    if (walk) {
      if (!this.going) { // the foot that is further back goes first
        const back = (f: Foot): number => (f.x - x) * s + (f.z - z) * c, i = F[0].air >= 0 ? 0 : F[1].air >= 0 ? 1 : back(F[0]) < back(F[1]) ? 0 : 1; this.ph = (g.duty + Math.max(0, F[i].air) * (1 - g.duty) + i * 0.5 + 1) % 1; this.going = true; }
      this.ph = (this.ph + (v * dt) / g.len) % 1;
      F.forEach((f, i) => {
        const p = (this.ph + i * 0.5) % 1, e = i ? -1 : 1, far = Math.hypot(f.x - x, f.z - z) > 0.8 * k + g.run * 0.5; if (p < g.duty && !(far && f.air < 0)) { if (f.air >= 0) { f.air = -1; f.h = ground(f.x, f.z); } return; } if (f.air < 0) { f.fx = f.x; f.fz = f.z; f.fh = f.h; f.fy = f.yaw; }
        const q = p < g.duty ? 0.5 : (p - g.duty) / (1 - g.duty), left = p < g.duty ? 0.1 : (1 - p) * g.len, bent = yaw + this.turn * Math.min(0.5, left / v) * 0.7, reach = left + landing(g), S = Math.sin(bent), C = Math.cos(bent); f.air = q; f.x = x + S * reach + C * half * e; f.z = z + C * reach - S * half * e; f.yaw = bent + e * 2 * DEG; if (q < 0.9) f.h = ground(f.x, f.z);
      });
    } else {
      this.going = false; const o = foot();
      for (const [i, f] of F.entries()) if (f.air >= 0) { rest(i, o); f.x = o.x; f.z = o.z; f.yaw = o.yaw; f.h = ground(f.x, f.z); f.air += dt / 0.34; if (f.air >= 1) f.air = -1; }
      if (F[0].air < 0 && F[1].air < 0) { let w = -1, d = sitting ? 0.12 : 0.085 * k; for (const [i, f] of F.entries()) { rest(i, o); const q = Math.hypot(o.x - f.x, o.z - f.z) + 0.16 * Math.abs(wrap(o.yaw - f.yaw)); if (q > d) { d = q; w = i; } } if (w >= 0) { const f = F[w]; f.fx = f.x; f.fz = f.z; f.fh = f.h; f.fy = f.yaw; f.air = 0; } }
    }
    this.x = x; this.z = z; this.yaw = yaw; const wantY = Math.min(F[0].h, F[1].h) * 0.6 + Math.max(F[0].h, F[1].h) * 0.4; this.y += (wantY - this.y) * Math.min(1, dt * 7);
    this.body(dt, x, z, s, c, yaw, v, g, act, look, scale, push);
  }

  /** As update, but every joint that carries weight is put where it is told. */
  place(dt: number, x: number, z: number, yaw: number, act: Act, look: number, o: Placed): void {
    const s = Math.sin(yaw), c = Math.cos(yaw); this.t += dt; this.fresh = false; this.going = false; this.x = x; this.z = z; this.yaw = yaw; this.v = 0; this.turn = 0; this.y = 0; this.placed = o; this.sit = o.sit; this.low = 0; this.feet.forEach((f, i) => { const q = o.feet[i]; f.x = f.fx = x + s * q.z + c * q.x; f.z = f.fz = z + c * q.z - s * q.x; f.h = f.fh = q.y; f.yaw = f.fy = yaw + q.yaw; f.air = -1; f.pitch = q.pitch; }); this.body(dt, x, z, s, c, yaw, 0, stride(0, this.b.k), act, look, 1, 0); this.placed = null;
  }

  /** Takes over a body as it stands: what its arms, hands and head are doing. */
  take(o: Walker): void { this.t = o.t; this.lean = o.lean; this.look = o.look; this.nod = o.nod; this.sit = o.sit; for (const i of [0, 1]) { Object.assign(this.arms[i], o.arms[i]); this.fists[i] = o.fists[i]; for (let q = 0; q < 3; q++) this.fing[i][q] = o.fing[i][q]; const a = this.grips[i], b = o.grips[i]; a.k = b.k; a.close = b.close; for (let q = 0; q < 3; q++) { a.at[q] = b.at[q]; a.thumb[q] = b.thumb[q]; a.fingers[q] = b.fingers[q]; a.elbow[q] = b.elbow[q]; } } }
  /** From a body placed joint by joint to one that walks by itself: its feet stay where they are, y = the height its origin had. */
  land(y: number): void { this.y = y; this.sit = 0; this.low = 0; this.gaze = null; this.sway[0] = this.sway[1] = this.sway[2] = 0; for (const f of this.feet) { f.h += y; f.fh = f.h; f.air = -1; } this.going = false; this.fresh = false; }

  private body(dt: number, x: number, z: number, s: number, c: number, yaw: number, v: number, g: { len: number; duty: number; run: number }, act: Act, look: number, scale: number, push: number): void {
    const { b, R, P, feet: F, ph, t, seed } = this, J = b.J, go = this.going ? Math.min(1, v / 1.1) : 0, run = g.run * go, calm = 1 - go, st = Math.cos(TAU * (ph - g.duty / 2)), rate = Math.min(1, dt * 7); const o = this.placed, W = this.sway; if (!o) this.sit += ((seated(act) ? 1 : 0) - this.sit) * Math.min(1, dt * 4); this.crouch += ((act === 'guard' ? 1 : 0) - this.crouch) * Math.min(1, dt * 9); const shift = calm * (1 - this.sit) * Math.sin(t * 0.23 + seed * 40);
    // the trunk
    this.lean += ((1.5 + 1.6 * go + 6 * run + Math.max(-7, Math.min(9, push * 2.6)) + (reads(act) ? 3 : 0) - this.sit * this.chair.lean - this.crouch * 9) * DEG - this.lean) * rate; if (o) this.lean = o.lean; const swing = Math.cos(TAU * (ph - 0.02)) * go, roll = (3.2 * go * (1 - run * 0.5) * st + 2.4 * shift) * DEG - this.turn * 0.02 * go, twist = -(5.5 + 2 * run) * swing * DEG;
    euler(R[PEL], this.lean * (o ? 0.8 : 0.45), twist, roll); euler(R[WAI], this.lean * 0.85 + W[1] * 0.45, -twist * 0.35 + W[2] * 0.35, -roll * 0.45 + W[0] * 0.5); euler(R[CHE], this.lean + W[1] + 0.6 * DEG * Math.sin(t * 1.55), -twist * 1.15 + W[2] + (speaks(act) ? 5 * DEG * Math.sin(t * 0.9 + seed * 9) : 0), -roll * 0.6 + W[0]);
    // the head keeps level and looks where it is told
    const down = (reads(act) ? 24 : 2 + 2 * go) + (speaks(act) ? 4 * Math.sin(t * 1.7 + seed * 5) : 0), idle = calm * (act === 'none' || act === 'sit' ? 26 * Math.sin(t * 0.31 + seed * 20) * ease(0.2, 0.7, Math.sin(t * 0.17 + seed * 9)) : 0); this.look += (Math.max(-72 * DEG, Math.min(72 * DEG, look + idle * DEG)) - this.look) * Math.min(1, dt * 5); this.nod += (down * DEG - this.nod) * rate; if (this.gaze !== null) this.nod += (this.gaze - this.nod) * Math.min(1, dt * 3); euler(R[NEC], (this.lean + W[1]) * 0.5 + this.nod * 0.4, W[2] * 0.6 + (this.look - W[2]) * 0.45, W[0] * 0.5); euler(R[HEA], this.nod, this.look, 7 * DEG * this.ear + W[0] * 0.15);
    // how high the hips are: lowest with both feet down, highest over the standing leg; a run turns that round
    const k = b.k, step = g.len / 2 / scale, L = b.thigh + b.shin, bob = mix(-(0.008 + 0.070 * step * step * (0.5 + 0.5 * Math.cos(2 * TAU * (ph - 0.055)))), -0.075 - 0.032 * Math.cos(2 * TAU * (ph - g.duty / 2)), run) * k; const off = J[THI[0] * 3 + 1] - J[PEL * 3 + 1]; let y = b.hip + mix(-0.006 - 0.004 * Math.abs(shift), bob, go) - 0.045 * this.crouch - 0.02 * this.sit; y = o ? o.hip : mix(y, this.chair.h / scale, this.sit); const px = (0.021 * go * (1 - run * 0.6) * st + 0.022 * shift) * k, pz = 0.010 * Math.sin(2 * TAU * ph) * go - this.sit * 0.02, base = this.y; const an: number[][] = [], fr: number[] = [], pit: number[] = [];
    // the feet, in the figure's own frame
    for (let i = 0; i < 2; i++) {
      const f = F[i], p = (ph + i * 0.5) % 1, u = f.air >= 0 ? f.air * f.air * (3 - 2 * f.air) : 1, wx = f.air >= 0 ? mix(f.fx, f.x, u) : f.x, wz = f.air >= 0 ? mix(f.fz, f.z, u) : f.z, dx = (wx - x) / scale, dz = (wz - z) / scale, h = ((f.air >= 0 ? mix(f.fh, f.h, f.h > f.fh ? ease(0, 0.42, f.air) : ease(0.55, 1, f.air)) : f.h) - base) / scale, fy = wrap((f.air >= 0 ? f.fy + wrap(f.yaw - f.fy) * u : f.yaw) - yaw), off2 = 62, on = 17 - 12 * run; let want = 0;
      if (this.going) { if (f.air < 0) { const q = p / g.duty; want = q < 0.16 ? -on * (1 - ease(0, 0.16, q)) : off2 * ease(0.40, 1.08, q) ** 1.15; } else want = f.air < 0.16 ? mix(off2, off2 + 12, f.air / 0.16) : f.air < 0.62 ? mix(off2 + 12, -4, ease(0.16, 0.62, f.air)) : mix(-4, -on, ease(0.62, 0.95, f.air)); } else if (f.air >= 0) want = 22 * Math.sin(Math.PI * Math.min(1, f.air * 1.3)) * (f.air < 0.77 ? 1 : 0);
      if (!o) f.pitch = near(f.pitch, want * DEG, dt * 18); const a = f.pitch, cy = Math.cos(fy), sy = Math.sin(fy), ca = Math.cos(a), sa = Math.sin(a), e = a > 0 ? [b.toe[i][0], b.toe[i][1], b.toe[i][2] + 0.055 * ease(0.5, 1.08, a)] : [0, -b.ankle, -0.045]; // over the ball of the foot and the toes, or on the heel
      const ry = e[1] * ca - e[2] * sa, rz = e[1] * sa + e[2] * ca, vx = 0, vz = e[2] - rz, vy = e[1] - ry, hop = f.air >= 0 ? Math.sin(Math.PI * Math.min(1, f.air * 1.04)) * (this.going ? mix(0.045, 0.20, run) : 0.045) * k + Math.max(0, f.h - f.fh) * 0.7 * Math.sin(Math.PI * Math.min(1, f.air * 1.5)) : 0;
      an.push([c * dx - s * dz + vx * cy + vz * sy, b.ankle + h + vy + hop, s * dx + c * dz - vx * sy + vz * cy]); fr.push(fy); pit.push(a);
    }
    // no leg is longer than it is
    const H = this.R[PEL], hx = (i: number, o: number): number => { const jx = J[THI[i] * 3] - J[PEL * 3], jy = J[THI[i] * 3 + 1] - J[PEL * 3 + 1], jz = J[THI[i] * 3 + 2] - J[PEL * 3 + 2]; return H[o * 3] * jx + H[o * 3 + 1] * jy + H[o * 3 + 2] * jz; }; let most = y;
    for (let i = 0; i < 2; i++) { const f = F[i], w = f.air < 0 ? 1 : ease(0.7, 1, f.air); if (w <= 0) continue; const d = Math.hypot(an[i][0] - px - hx(i, 0), an[i][2] - pz - J[PEL * 3 + 2] - hx(i, 2)), top = an[i][1] + Math.sqrt(Math.max(0.05, (L * 0.997) ** 2 - d * d)) - (hx(i, 1) - off); most = Math.min(most, mix(y, Math.min(y, top), w)); }
    const drop = o ? 0 : Math.min(0.22, y - most); this.low = drop > this.low ? near(this.low, drop, dt * 1.6) : this.low + (drop - this.low) * Math.min(1, dt * 9); y -= this.low; this.hips = y; P[PEL * 3] = px; P[PEL * 3 + 1] = y - off; P[PEL * 3 + 2] = J[PEL * 3 + 2] + pz;
    for (const i of [WAI, CHE, NEC, HEA, CLA[0], CLA[1], THI[0], THI[1], SKF, SKB]) this.hang(i); // joints whose parents are known
    // legs: from the hip to the ankle, the knee always ahead
    const lift = [0, 0]; for (let i = 0; i < 2; i++) {
      const h = [P[THI[i] * 3], P[THI[i] * 3 + 1], P[THI[i] * 3 + 2]], a = an[i], D = [a[0] - h[0], a[1] - h[1], a[2] - h[2]]; let d = Math.hypot(D[0], D[1], D[2]); const max = L * 0.9985; if (d > max) { for (let q = 0; q < 3; q++) { D[q] *= max / d; a[q] = h[q] + D[q]; } d = max; } d = Math.max(0.25, d); const e = i ? -1 : 1, f = fr[i] * 0.6 + twist * 0.4 + e * (2 + 5 * this.sit) * DEG, pole = [Math.sin(f), o ? 0.7 * this.sit : 0, Math.cos(f)], n = [D[0] / d, D[1] / d, D[2] / d], dot = pole[0] * n[0] + pole[1] * n[1] + pole[2] * n[2]; let q0 = pole[0] - dot * n[0], q1 = pole[1] - dot * n[1], q2 = pole[2] - dot * n[2]; const ql = Math.hypot(q0, q1, q2) || 1; q0 /= ql; q1 /= ql; q2 /= ql; const al = (b.thigh ** 2 - b.shin ** 2 + d * d) / (2 * d), up = Math.sqrt(Math.max(0, b.thigh ** 2 - al * al)), K = [h[0] + n[0] * al + q0 * up, h[1] + n[1] * al + q1 * up, h[2] + n[2] * al + q2 * up];
      const rest = (p: number, q: number): number[] => [J[q * 3] - J[p * 3], J[q * 3 + 1] - J[p * 3 + 1], J[q * 3 + 2] - J[p * 3 + 2]]; carry(R[THI[i]], rest(THI[i], CAL[i]), [0, 0, 1], [K[0] - h[0], K[1] - h[1], K[2] - h[2]], pole); carry(R[CAL[i]], rest(CAL[i], FOO[i]), [0, 0, 1], [a[0] - K[0], a[1] - K[1], a[2] - K[2]], pole); for (let q = 0; q < 3; q++) { P[CAL[i] * 3 + q] = K[q]; P[FOO[i] * 3 + q] = a[q]; } euler(R[FOO[i]], pit[i], fr[i], 0); euler(R[BAL[i]], F[i].air < 0 ? (pit[i] < 0 ? pit[i] : 0.5 * ease(0.5, 1.08, pit[i])) : pit[i] * 0.5, fr[i], 0); this.hang(BAL[i]); lift[i] = Math.atan2(K[2] - h[2], h[1] - K[1]); }
    // the cloth below the hips goes with the thighs
    const ahead = Math.max(lift[0], lift[1], 0) * 0.98, behind = Math.min(lift[0], lift[1], 0) * 0.92; euler(R[SKF], -Math.min(1.45, ahead + (this.sit > 0.5 ? 0 : 0.02 * go)), twist * 0.6, 0); euler(R[SKB], mix(-behind, -0.9, this.sit), twist * 0.6, 0);
    // arms: against the legs, or doing something
    for (let i = 0; i < 2; i++) {
      const e = i ? -1 : 1, w = ARMS[act][i], q = this.arms[i], r = Math.min(1, dt * (act === 'guard' ? 12 : 5.5)); q.up += (w[0] - q.up) * r; q.out += (w[1] - q.out) * r; q.twist += (w[2] - q.twist) * r; q.bend += (w[3] - q.bend) * r; q.sway += (w[4] - q.sway) * r; const back = -e * swing, A = (7 + 15 * Math.min(1.2, v / 1.35)) * (1 - run) + 34 * run, sw = back * A * q.sway * (i === (seed * 3 > 1.5 ? 1 : 0) ? 1 : 0.86), rel = q.sway;
      let up = q.up + rel * (3 * go + 6 * run) + sw + calm * 1.2 * Math.sin(t * 0.8 + i), out = q.out + rel * (1.5 + 4 * run) + (this.bag === e ? 9 : 0), tw = q.twist + rel * (6 + 14 * run), bend = q.bend + rel * (9 + 3 * go + 70 * run + Math.max(0, back) * 14 * go + Math.max(0, -back) * 2); if (speaks(act)) { up += 9 * Math.sin(t * 2.3 + i * 2 + seed * 8); bend += 16 * Math.sin(t * 3.1 + i * 1.3 + seed * 4); tw += 10 * Math.sin(t * 1.9 + i); } if (act === 'wave' && i) out += 13 * Math.sin(t * 8.5); if (act === 'hello' && i) tw += 20 * Math.sin(t * 8.5);
      euler(R[CLA[i]], this.lean, -twist * 1.15 - e * sw * 0.10 * DEG, -roll * 0.6 + e * Math.max(0, up - 60) * 0.18 * DEG); this.hang(UAR[i]);
      const G = this.grips[i], rim = act === 'drive' && G.k <= 0 ? this.chair.wheel : undefined; if (rim) { onRim(G, i, e * -92 * DEG, [0, (P[THI[0] * 3 + 1] + P[THI[1] * 3 + 1]) / 2 + rim[0], P[THI[i] * 3 + 2] + rim[1]], rim[2], 0.38); G.k = 1; }
      euler(A4, -up * DEG, -e * tw * DEG, 0); euler(C3, 0, 0, e * out * DEG); times(A4, C3, A4); times(R[UAR[i]], R[CLA[i]], A4); this.hang(FAR[i]); euler(C3, -bend * DEG, -e * tw * 0.5 * DEG, 0); times(R[FAR[i]], R[UAR[i]], C3); this.hang(HAN[i]); euler(C3, -(5 + (reads(act) && i ? 14 : 0)) * DEG, 0, 0); times(R[HAN[i]], R[FAR[i]], C3); this.fists[i] += ((G.k > 0.02 ? G.k * G.close : 0) - this.fists[i]) * Math.min(1, dt * 16); if (G.k > 0.004) this.hold(i, G); else this.fing[i][0] = this.fing[i][1] = this.fing[i][2] = 0; if (rim) G.k = 0; if (i) this.phone(act, dt);
    }
    const O = this.bones; for (let i = 0; i < BONE_COUNT; i++) { const r = R[i], jx = J[i * 3], jy = J[i * 3 + 1], jz = J[i * 3 + 2], o = i * 12; for (let q = 0; q < 3; q++) { const a = r[q * 3], e = r[q * 3 + 1], f = r[q * 3 + 2]; O[o + q * 4] = a; O[o + q * 4 + 1] = e; O[o + q * 4 + 2] = f; O[o + q * 4 + 3] = P[i * 3 + q] - a * jx - e * jy - f * jz; } }
  }
  /** An arm reaches for what its hand holds: the hand lies along it, the fingers as close to the line of the forearm as wrists allow. */
  private hold(i: number, g: Grip): void {
    const { R, P } = this, J = this.b.J, e = i ? -1 : 1, u = UAR[i] * 3, f = FAR[i] * 3, h = HAN[i] * 3, d3 = (a: number, b: number): number[] => [J[a] - J[b], J[a + 1] - J[b + 1], J[a + 2] - J[b + 2]], up = d3(f, u), fore = d3(h, f), la = Math.hypot(up[0], up[1], up[2]), lb = Math.hypot(fore[0], fore[1], fore[2]), H = [this.b.hold[0] * e, this.b.hold[1], this.b.hold[2]], F = this.fing[i]; if (!F[0] && !F[1] && !F[2]) for (let q = 0; q < 3; q++) F[q] = g.fingers[q];
    let S = [P[u], P[u + 1], P[u + 2]], K = [0, 0, 0], L = [0, 0, 0], W = [0, 0, 0];
    for (let n = 0; n < 3; n++) {
      carry(HR, [0, 0, 1], [0, -1, 0], g.thumb, F); for (let q = 0; q < 3; q++) W[q] = g.at[q] - HR[q * 3] * H[0] - HR[q * 3 + 1] * H[1] - HR[q * 3 + 2] * H[2]; const far = Math.hypot(W[0] - S[0], W[1] - S[1], W[2] - S[2]) / (la + lb);
      if (!n && far > 0.86) { const c = CLA[i] * 3, w = Math.min(1, (far - 0.86) / 0.16) * g.k, D = [W[0] - P[c], W[1] - P[c + 1], W[2] - P[c + 2]], b = d3(u, c), r = R[CLA[i]], now = [0, 1, 2].map((q) => r[q * 3] * b[0] + r[q * 3 + 1] * b[1] + r[q * 3 + 2] * b[2]), l = Math.hypot(D[0], D[1], D[2]) || 1, bl = Math.hypot(b[0], b[1], b[2]), to = now.map((q, j) => q / bl + (D[j] / l) * 0.42 * w); carry(T2, now, [0, 1, 0], to, [0, 1, 0]); times(r, T2, r); this.hang(UAR[i]); S = [P[u], P[u + 1], P[u + 2]]; } // the shoulder comes along
      const D = [W[0] - S[0], W[1] - S[1], W[2] - S[2]]; let d = Math.hypot(D[0], D[1], D[2]); const m = Math.min(1, ((la + lb) * 0.992) / d); for (let q = 0; q < 3; q++) D[q] *= m; d = Math.max(0.12, d * m); const v = D.map((q) => q / d), o = g.elbow, dot = o[0] * v[0] + o[1] * v[1] + o[2] * v[2], r3 = [o[0] - dot * v[0], o[1] - dot * v[1], o[2] - dot * v[2]], rl = Math.hypot(r3[0], r3[1], r3[2]) || 1, al = Math.max(-la, Math.min(la, (la * la - lb * lb + d * d) / (2 * d))), out = Math.sqrt(Math.max(0, la * la - al * al)); K = [0, 1, 2].map((q) => v[q] * al + (r3[q] / rl) * out); L = [0, 1, 2].map((q) => D[q] - K[q]);
      const t = Math.hypot(g.thumb[0], g.thumb[1], g.thumb[2]) || 1, k = (L[0] * g.thumb[0] + L[1] * g.thumb[1] + L[2] * g.thumb[2]) / (t * t), a = [0, 1, 2].map((q) => L[q] - k * g.thumb[q]), an = Math.hypot(a[0], a[1], a[2]) || 1, fn = Math.hypot(g.fingers[0], g.fingers[1], g.fingers[2]) || 1; for (let q = 0; q < 3; q++) F[q] = (g.fingers[q] / fn) * 0.42 + (a[q] / an) * 0.58;
    }
    const thumb = [HR[2], HR[5], HR[8]], back = [-K[0], -K[1], -K[2]], bn = Math.hypot(back[0], back[1], back[2]) || 1, ln = Math.hypot(L[0], L[1], L[2]) || 1, sq = (a: number[], n: number): number[] => { const k = (a[0] * L[0] + a[1] * L[1] + a[2] * L[2]) / (ln * ln), o = [0, 1, 2].map((q) => a[q] / n - (k * L[q]) / n), l = Math.hypot(o[0], o[1], o[2]) || 1; return o.map((q) => q / l); }, p0 = sq(back, bn), p1 = sq(thumb, 1), pole = p0.map((q, j) => q * 0.42 + p1[j] * 0.58);
    blend(R[UAR[i]], carry(T, up, [0, 0, 1], K, L), g.k); this.hang(FAR[i]); blend(R[FAR[i]], carry(T, fore, [0, 0, 1], L, pole), g.k); this.hang(HAN[i]); blend(R[HAN[i]], HR, g.k);
  }
  /** The right hand with a telephone: in front of the eyes, or at the ear; the arm's own pose leads into it. */
  private phone(act: Act, dt: number): void {
    const { R, P } = this, J = this.b.J, near = Math.min(1, dt * 5); this.ear += ((act === 'call' ? 1 : 0) - this.ear) * near; this.eye += ((reads(act) ? 1 : 0) - this.eye) * near; const k = Math.max(this.ear, this.eye); this.held = 0; if (k < 0.02) return;
    const u = UAR[1] * 3, f = FAR[1] * 3, h = HAN[1] * 3, H = R[HEA], hp = HEA * 3, at3 = (x: number, y: number, z: number, m: number): number[] => [0, 1, 2].map((q) => H[q * 3] * x + H[q * 3 + 1] * y + H[q * 3 + 2] * z + m * P[hp + q]), fore = [J[h] - J[f], J[h + 1] - J[f + 1], J[h + 2] - J[f + 2]], fist = [-0.005, -0.075, 0.02], E = this.slab;
    if (this.ear >= this.eye) {
      const c = at3(-0.098, 0.004, 0.024, 1), n = at3(-0.97, 0.06, -0.24, 0), a = at3(0.17, -0.68, 0.71, 0), dir = at3(0.06, 0.83, -0.55, 0), palm = at3(0.97, 0.1, 0.2, 0), S = [P[u], P[u + 1], P[u + 2]], D = [0, 1, 2].map((q) => c[q] + n[q] * 0.022 - dir[q] * 0.078 - S[q]), la = Math.hypot(J[f] - J[u], J[f + 1] - J[u + 1], J[f + 2] - J[u + 2]), lb = Math.hypot(fore[0], fore[1], fore[2]), l0 = Math.hypot(D[0], D[1], D[2]), d = Math.min(l0, (la + lb) * 0.985); for (let q = 0; q < 3; q++) D[q] *= d / l0;
      const o = [-0.55, -1, 0.35], dn = (o[0] * D[0] + o[1] * D[1] + o[2] * D[2]) / (d * d), r = o.map((q, j) => q - dn * D[j]), rl = Math.hypot(r[0], r[1], r[2]) || 1, al = (la * la - lb * lb + d * d) / (2 * d), out = Math.sqrt(Math.max(0, la * la - al * al)), K = [0, 1, 2].map((q) => (D[q] / d) * al + (r[q] / rl) * out), L = [0, 1, 2].map((q) => D[q] - K[q]);
      blend(R[UAR[1]], carry(T, [J[f] - J[u], J[f + 1] - J[u + 1], J[f + 2] - J[u + 2]], [0, 0, 1], K, L), this.ear); this.hang(FAR[1]); blend(R[FAR[1]], carry(T, fore, [1, 0, 0], L, palm), this.ear); this.hang(HAN[1]); blend(R[HAN[1]], carry(T, fist, [1, 0, 0], dir, palm), this.ear); for (let q = 0; q < 3; q++) { E[q] = a[q]; E[3 + q] = -n[q]; E[6 + q] = c[q]; }
    } else {
      const g = R[FAR[1]], way = [0, 1, 2].map((q) => g[q * 3] * fore[0] + g[q * 3 + 1] * fore[1] + g[q * 3 + 2] * fore[2]), l = Math.hypot(way[0], way[1], way[2]), palm = [0.25, 0.72, -0.64], up = [way[0] / l, way[1] / l + 0.25, way[2] / l]; blend(R[FAR[1]], carry(T, fore, [1, 0, 0], way, palm), this.eye); blend(R[HAN[1]], carry(T, fist, [1, 0, 0], up, palm), this.eye);
      const w = R[HAN[1]], c = [0, 1, 2].map((q) => P[h + q] + w[q * 3] * fist[0] + w[q * 3 + 1] * fist[1] + w[q * 3 + 2] * fist[2]), eye = at3(0, 0.06, 0.09, 1), n = [0, 1, 2].map((q) => eye[q] - c[q]), nl = Math.hypot(n[0], n[1], n[2]), un = Math.hypot(up[0], up[1], up[2]); for (let q = 0; q < 3; q++) { E[q] = up[q] / un; E[3 + q] = n[q] / nl; E[6 + q] = c[q] + (n[q] / nl) * 0.026 + (up[q] / un) * 0.03; }
    }
    this.held = k;
  }
  /** A joint hangs where its parent has carried it. */
  private hang(i: number): void { const p = PARENT[i], J = this.b.J, r = this.R[p], x = J[i * 3] - J[p * 3], y = J[i * 3 + 1] - J[p * 3 + 1], z = J[i * 3 + 2] - J[p * 3 + 2]; for (let q = 0; q < 3; q++) this.P[i * 3 + q] = this.P[p * 3 + q] + r[q * 3] * x + r[q * 3 + 1] * y + r[q * 3 + 2] * z; }
  /** A joint in the figure's own frame. */
  joint(name: (typeof BONES)[number]): [number, number, number] { const i = at(name) * 3; return [this.P[i], this.P[i + 1], this.P[i + 2]]; }
  /** Turns a point of the resting figure with a bone. */
  carried(name: (typeof BONES)[number], x: number, y: number, z: number): [number, number, number] { const o = at(name) * 12, m = this.bones; return [m[o] * x + m[o + 1] * y + m[o + 2] * z + m[o + 3], m[o + 4] * x + m[o + 5] * y + m[o + 6] * z + m[o + 7], m[o + 8] * x + m[o + 9] * y + m[o + 10] * z + m[o + 11]]; }
}
const A4 = m3(), HR = m3(), T2 = m3();
/** Turns o part of the way to b. */
function blend(o: M3, b: M3, k: number): void { if (k > 0.995) { o.set(b); return; } const q = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => o[i] + (b[i] - o[i]) * k); frame(o, [q[0], q[3], q[6]], [q[1], q[4], q[7]]); }
function foot(): Foot { return { x: 0, z: 0, h: 0, yaw: 0, fx: 0, fz: 0, fh: 0, fy: 0, air: -1, pitch: 0 }; }
function arm(): Arm { return { up: 0, out: 0, twist: 0, bend: 0, sway: 1 }; }
