// Istanbul Drive: getting out of the car and back in. One motion on one clock, from the hands on the wheel to standing beside the
// shut door: the door is pushed open, one leg goes over the sill, the body turns, leans out under the roof and rises over its feet,
// steps back past the edge of the door and swings it shut. Played backwards (with the handle outside) it gets in. Every hold is a
// real one: the hand goes where the door is. Pure numbers for gait.ts, no view.
import type { CarId } from './cars';
import { ajar, DOORS, type Door } from './doors';
import type { Driver } from './driver';
import { onRim, Walker, type Placed, type Step } from './gait';

const DEG = Math.PI / 180, clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v)), ease = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, t: number): number => a + (b - a) * t, wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
type V = [number, number, number];
/** Where the car's body is: its origin (on the ground, between the axles) and its axes to the left, up and ahead. */
export interface Frame { o: V; l: V; u: V; f: V }
export type Ground = (x: number, z: number) => number;
/** A smooth line through [time, value] pairs that never overshoots. */
export function line(k: readonly (readonly [number, number])[], x: number): number {
  const n = k.length; if (x <= k[0][0]) return k[0][1]; if (x >= k[n - 1][0]) return k[n - 1][1]; let i = 0; while (x > k[i + 1][0]) i++; const d = (j: number): number => (k[j + 1][1] - k[j][1]) / (k[j + 1][0] - k[j][0]), m = (j: number): number => { if (j <= 0 || j >= n - 1) return 0; const a = d(j - 1), b = d(j); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
  const h = k[i + 1][0] - k[i][0], t = (x - k[i][0]) / h, t2 = t * t, t3 = t2 * t; return k[i][1] * (2 * t3 - 3 * t2 + 1) + m(i) * h * (t3 - 2 * t2 + t) + k[i + 1][1] * (3 * t2 - 2 * t3) + m(i + 1) * h * (t3 - t2);
}
/** The moments: the hand at the door, the door open, over the sill, up, back, shut, done. */
export const END = 2.7, SEATED = 0;
/** A step of a foot: when, where to (car's frame; y = null: the ground), over which height on the way, which way it points. */
interface Stride { a: number; b: number; to: [number, number | null, number]; over: number; yaw: number; pitch: number }

export class Boarding {
  s = 0; /** 1 gets out, -1 gets in. */ way: 1 | -1 = 1; /** How far the door stands open: 0 ... 1. */ door = 0; /** The figure's origin and axes in the world. */ readonly at: V = [0, 0, 0]; readonly axes: [V, V, V] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; /** Which way the body faces in the world. */ yaw = 0; /** 1 = the door falls into its lock now, 2 = it opens; read once. */ sound = 0;
  private D: Door; private o: V = [0, 0.93, 0]; private placed: Placed = { hip: 0.5, sit: 1, lean: 0, feet: [{ x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }] }; private steps: [Stride[], Stride[]]; private hip: V; /** Where the figure stands beside the car, in its frame. */ readonly stand: { x: number; z: number; yaw: number };
  constructor(readonly d: Driver, readonly w: Walker, readonly car: CarId) {
    const D = (this.D = DOORS[car]), c = d.c, side = D.hinge[0], h = (this.hip = [...c.hip] as V), gz = Math.min(h[2] + 0.40, D.hinge[1] - 0.62), half = w.b.half, st = (this.stand = { x: side + 0.47, z: D.hole[1] - 0.27, yaw: -10 * DEG }), foot = (e: number): [number, null, number] => [st.x + Math.cos(st.yaw) * half * e * 1.05, null, st.z - Math.sin(st.yaw) * half * e * 1.05];
    this.steps = [[{ a: 0.42, b: 0.98, to: [side + 0.27, null, gz - 0.10], over: D.hole[2] + 0.13, yaw: 62 * DEG, pitch: 0 }, { a: 1.52, b: 1.86, to: [side + 0.52, null, mix(gz, st.z, 0.52)], over: 0.07, yaw: 58 * DEG, pitch: 0 }, { a: 2.12, b: 2.42, to: foot(1), over: 0.05, yaw: st.yaw + 5 * DEG, pitch: 0 }],
      [{ a: 0.92, b: 1.40, to: [side + 0.25, null, gz + 0.17], over: D.hole[2] + 0.13, yaw: 78 * DEG, pitch: 0 }, { a: 1.76, b: 2.14, to: foot(-1), over: 0.07, yaw: st.yaw - 3 * DEG, pitch: 0 }]];
  }
  /** Where one stands to get in, or comes to stand: a place in the world and the way one faces. */
  spot(F: Frame): { x: number; z: number; yaw: number } { return Boarding.beside(this.car, F); }
  static beside(car: CarId, F: Frame): { x: number; z: number; yaw: number } { const D = DOORS[car], s = { x: D.hinge[0] + 0.47, z: D.hole[1] - 0.27, yaw: -10 * DEG }; return { x: F.o[0] + F.l[0] * s.x + F.f[0] * s.z, z: F.o[2] + F.l[2] * s.x + F.f[2] * s.z, yaw: Math.atan2(F.f[0], F.f[2]) + s.yaw }; }
  /** Where the body stood when it began to get in, against where it should have: made up for in the first moments. */
  private slip = [0, 0]; private turned = 0;
  meet(x: number, z: number, yaw: number, F: Frame, ground: Ground): void { this.update(0, F, ground); this.slip = [x - this.at[0], z - this.at[2]]; this.turned = wrap(yaw - this.yaw); }
  start(way: 1 | -1): void { this.slip = [0, 0]; this.turned = 0; this.way = way; this.s = way > 0 ? 0 : END; this.door = 0; this.sound = 0; this.first = true; if (way > 0) this.w.take(this.d.w); }
  private first = true;
  get done(): boolean { return this.way > 0 ? this.s >= END : this.s <= 0; }
  /** The door by itself. */
  private swing(s: number): number { return this.way > 0 ? line([[0.26, 0], [0.36, 0.05], [0.74, 1], [1.98, 1], [2.10, 0.94], [2.46, 0]], s) : line([[0.22, 0], [0.62, 1], [2.02, 1], [2.40, 0.04], [2.46, 0]], s); }

  update(dt: number, F: Frame, ground: Ground): void {
    const w = this.w, b = w.b, D = this.D, c = this.d.c, was = this.door, way = this.way; this.s = clamp(this.s + dt * way * (way > 0 ? 1.06 : 1.12), 0, END); const s = this.s, S = D.hinge[0];
    const world = (p: readonly number[]): V => [0, 1, 2].map((q) => F.o[q] + F.l[q] * p[0] + F.u[q] * p[1] + F.f[q] * p[2]) as V, floor = (x: number, z: number): V => { const p = world([x, 0, z]); p[1] = ground(p[0], p[2]); return p; };
    this.door = this.swing(s); if (was > 0.001 && this.door <= 0.001) this.sound = 1; else if (was <= 0.001 && this.door > 0.001) this.sound = 2; const k = this.door, on = (p: readonly number[]): V => world(ajar(D, k, p));
    // which way the body faces, how upright its world is: in the car it leans with the car
    const up = ease(0.95, 1.55, s), carYaw = Math.atan2(F.f[0], F.f[2]), st = this.stand, [h0, h1, h2] = this.hip, turn = line([[0.30, 0], [0.62, 26 * DEG], [1.05, 72 * DEG], [1.45, 82 * DEG], [1.78, 60 * DEG], [2.12, 22 * DEG], [2.55, st.yaw]], s) + this.turned * (this.way < 0 ? ease(END - 0.55, END, s) : 0), yaw = (this.yaw = carYaw + turn), A = this.axes, ct = Math.cos(turn), sn = Math.sin(turn), plain: [V, V, V] = [[Math.cos(carYaw), 0, -Math.sin(carYaw)], [0, 1, 0], [Math.sin(carYaw), 0, Math.cos(carYaw)]], own: V[] = [F.l, F.u, F.f];
    const B = own.map((v, i) => { const m = v.map((q, j) => mix(q, plain[i][j], up)), l = Math.hypot(m[0], m[1], m[2]); return m.map((q) => q / l) as V; }); for (let q = 0; q < 3; q++) { A[0][q] = B[0][q] * ct - B[2][q] * sn; A[1][q] = B[1][q]; A[2][q] = B[2][q] * ct + B[0][q] * sn; }
    // the hips: along the seat, out under the roof, up over the feet, back past the edge of the door
    const gz = this.steps[0][0].to[2] + 0.10, tall = b.hip - 0.006, X = line([[0.40, h0], [0.85, h0 + 0.13], [1.12, mix(h0, S, 0.62)], [1.40, S + 0.13], [1.66, S + 0.29], [2.10, S + 0.44], [2.42, st.x]], s), Z = line([[0.40, h2], [0.85, h2 + 0.06], [1.12, mix(h2, gz, 0.62)], [1.42, gz + 0.03], [1.66, gz - 0.05], [2.10, mix(gz, st.z, 0.76)], [2.42, st.z]], s), feetY = floor(X, Z)[1], seat = world([X, h1, Z]), rise = line([[0.96, 0], [1.10, 0.05], [1.36, 0.62], [1.64, 1]], s), back = this.way < 0 ? ease(END - 0.55, END, s) : 0, H: V = [seat[0] + this.slip[0] * back, 0, seat[2] + this.slip[1] * back];
    const sag = 0.018 * Math.sin(Math.PI * clamp((s - 1.62) / 0.6)); H[1] = mix(seat[1] - 0.012 * Math.sin(Math.PI * clamp((s - 0.4) / 0.6)), feetY + tall - sag, rise);
    // the trunk leans out under the edge of the roof before it comes up
    const lean = line([[0.22, -c.lean], [0.55, -c.lean * 0.55], [0.86, 12], [1.10, 40], [1.24, 41], [1.50, 14], [1.80, 5], [2.60, 1.5]], s) * DEG + (this.way < 0 ? 9 * DEG * ease(2.05, 2.3, s) * (1 - ease(2.5, 2.7, s)) : 0); const P = this.placed; P.lean = lean; P.sit = 1 - ease(1.05, 1.5, s);
    // the origin of the figure lies under its hips
    const base = mix(world([X, this.d.at[1], Z])[1], feetY, ease(0.95, 1.4, s)), O = this.at; P.hip = H[1] - base; for (let i = this.first ? 5 : 1; i > 0; i--) { for (let q = 0; q < 3; q++) O[q] = H[q] - A[0][q] * this.o[0] - A[2][q] * this.o[2]; O[1] = base; this.limbs(s, F, k, on, world, floor, carYaw, yaw); w.place(i > 1 ? 0 : dt, O[0], O[2], yaw, 'none', wrap(line([[0, 0], [0.24, 58 * DEG], [0.9, 96 * DEG], [1.5, 80 * DEG], [1.9, 24 * DEG], [2.45, -34 * DEG], [2.7, st.yaw]], s) + carYaw - yaw), P); const l = w.joint('thiL'), r = w.joint('thiR'); for (let q = 0; q < 3; q++) this.o[q] = (l[q] + r[q]) / 2; this.first = false; }
    w.gaze = line([[0, 0.05], [0.4, 0.22], [1.0, 0.42], [1.4, 0.16], [2.0, 0.24], [2.6, 0.06]], s) - lean * 0.0;
  }
  /** Hands and feet for the moment, told in the figure's own frame. */
  private limbs(s: number, F: Frame, k: number, on: (p: readonly number[]) => V, world: (p: readonly number[]) => V, floor: (x: number, z: number) => V, carYaw: number, yaw: number): void {
    const w = this.w, O = this.at, A = this.axes, own = (p: V): V => { const d = [p[0] - O[0], p[1] - O[1], p[2] - O[2]]; return A.map((a) => a[0] * d[0] + a[1] * d[1] + a[2] * d[2]) as V; }, way = (v: readonly number[], shut = false): V => { const q = shut ? ajar(this.D, k, [v[0] + this.D.hinge[0], v[1], v[2] + this.D.hinge[1]]).map((x, i) => x - (i === 1 ? 0 : this.D.hinge[i ? 1 : 0])) : v, g = [0, 1, 2].map((i) => F.l[i] * q[0] + F.u[i] * q[1] + F.f[i] * q[2]); return A.map((a) => a[0] * g[0] + a[1] * g[1] + a[2] * g[2]) as V; };
    // the feet
    for (const i of [0, 1]) {
      const f0 = this.d.placed.feet[i], at = this.d.at; let from = world([at[0] + f0.x, at[1] + f0.y, at[2] + f0.z]), fy = carYaw + f0.yaw, pitch = f0.pitch, to = from, q = 0, over = 0, ty = fy, tp = pitch;
      for (const t of this.steps[i]) { if (s >= t.b) { from = t.to[1] === null ? floor(t.to[0], t.to[2]) : world(t.to as V); fy = carYaw + t.yaw; pitch = t.pitch; to = from; q = 0; ty = fy; tp = pitch; continue; } if (s > t.a) { to = t.to[1] === null ? floor(t.to[0], t.to[2]) : world(t.to as V); q = (s - t.a) / (t.b - t.a); ty = carYaw + t.yaw; tp = t.pitch; over = t.over; } break; }
      const e = q * q * (3 - 2 * q), o = this.placed.feet[i], air = 4 * q * (1 - q), top = over > 0.2 ? world([this.D.hinge[0], over, 0])[1] : Math.max(from[1], to[1]) + over, p: V = [mix(from[0], to[0], e), mix(from[1], to[1], q < 0.5 ? 0 : (q * 2 - 1) ** 1.6), mix(from[2], to[2], e)]; p[1] = Math.max(p[1], mix(p[1], top, Math.min(1, air * 1.15))); const l = own(p); o.x = l[0]; o.y = l[1]; o.z = l[2]; o.yaw = wrap(fy + wrap(ty - fy) * e - yaw); o.pitch = mix(pitch, tp, ease(0, 0.6, q)) + (q ? (over > 0.2 ? 14 : 26) * DEG * Math.sin(Math.PI * Math.min(1, q * 1.5)) * (q < 0.667 ? 1 : 0) - 9 * DEG * Math.sin(Math.PI * clamp(q * 2 - 1)) : 0);
    }
    // the hands
    const c = this.d.c, D = this.D, side = D.hinge[0], [L, R] = w.grips, H = this.d.hands.l, wheel = (i: number): void => { const g = w.grips[i], hub = own(world([c.hub[0], c.hub[1] + this.d.pull * Math.sin(c.tilt), c.hub[2] - this.d.pull * Math.cos(c.tilt)])), t = { ...g, at: [0, 0, 0], thumb: [0, 0, 0], fingers: [0, 0, 0], elbow: [0, 0, 0] }; onRim(t, i, H[i].at, [0, 0, 0], c.radius, c.tilt); const m = (v: number[]): V => way(v); const a = m(t.at); for (let q = 0; q < 3; q++) g.at[q] = hub[q] + a[q]; g.thumb = m(t.thumb); g.fingers = m(t.fingers); g.elbow = m(t.elbow); g.close = 1; };
    const hold = (g: typeof L, at: V, thumb: V, fingers: V, elbow: V, close: number, e: number): void => { for (let q = 0; q < 3; q++) { g.at[q] = mix(g.at[q], at[q], e); g.thumb[q] = mix(g.thumb[q], thumb[q], e); g.fingers[q] = mix(g.fingers[q], fingers[q], e); g.elbow[q] = mix(g.elbow[q], elbow[q], e); } g.close = mix(g.close, close, e) * (1 - 0.55 * Math.sin(Math.PI * e)); };
    // left: wheel, the handle inside, let go; then the edge of the door
    if (s < 1.5) { wheel(0); const e = ease(0.03, 0.25, s); hold(L, own(on([side - 0.085, D.handle[1] + 0.035, D.handle[0] + 0.20])), way([0.15, 0.55, 0.8], true), way([0.55, -0.25, 0.65], true), [0.5, -1, -0.35], 0.75, e); L.k = 1 - ease(0.98, 1.24, s); }
    else if (this.way > 0) { const z = D.hole[1] + 0.015; hold(L, own(on([D.edge + 0.006, 1.10, z])), [0.12, 0.95, 0.2], way([-0.75, 0.05, 0.55], true), [0.6, -1, -0.1], 0.45, 1); L.k = ease(1.72, 2.0, s) * (1 - ease(2.27, 2.52, s)); }
    else { hold(L, own(on([D.edge + 0.006, 1.10, D.hole[1] + 0.015])), [0.12, 0.95, 0.2], way([-0.75, 0.05, 0.55], true), [0.6, -1, -0.1], 0.45, 1); L.k = ease(1.62, 1.82, s) * (1 - ease(1.96, 2.14, s)); }
    // right: stays on the wheel while the body turns, then on the frame of the door while it rises; getting in it opens the door by the handle outside
    if (this.way < 0 && s > 1.92) { hold(R, own(on([D.handle[2] + 0.005, D.handle[1] - 0.03, D.handle[0] + 0.02])), way([-0.45, 0.1, -0.88], true), way([-0.86, 0.12, 0.5], true), [-0.5, -1, -0.5], 0.8, 1); R.k = ease(2.05, 2.24, s) * (1 - ease(2.48, 2.68, s)); return; }
    const grab = ease(1.02, 1.28, s); wheel(1); hold(R, own(on([D.rail[0], D.rail[1], D.hinge[1] - (D.hinge[1] - D.hole[1]) * 0.66])), way([0.05, 0.1, -1], true), way([0.75, 0.55, 0], true), [-0.5, -1, -0.2], 0.85, grab); R.k = 1 - ease(1.56, 1.82, s);
  }
}
