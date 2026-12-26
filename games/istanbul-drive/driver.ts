// Istanbul Drive: whoever sits at the wheel of the player's car. The hands stay on the rim where they took hold of it and pass it from
// one to the other when it turns far; the body leans against the bends and nods with the brakes; the eyes go where a driver's eyes
// go: into the bend, to the mirrors, over the shoulder, out of the back. Pure numbers for gait.ts, no view.
import type { CarId } from './cars';
import { build, onRim, Walker, type Placed } from './gait';
import type { HeroId } from './heroes';

const DEG = Math.PI / 180, clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v)), ease = (t: number): number => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); }, mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Where things are for the driver, in the car's own frame: x to the left, y from the ground, z ahead of the middle of the axles. */
export interface Cockpit { /** The hip joints. */ hip: [number, number, number]; floor: number; /** How far the back leans (degrees). */ lean: number; /** The steering wheel: its hub, radius, how far its top leans ahead, how much nearer it is drawn than the car's plan has it. */ hub: [number, number, number]; radius: number; /** How thick the rim is from its middle. */ tube: number; tilt: number; pull: number; /** Where the hands rest, by the clock. */ clock: number; /** The knob of the gear lever. */ lever: [number, number, number] | null; /** Turns of the wheel to a turn of the front wheels. */ ratio: number; /** The top of the seat beside it. */ rest: [number, number, number]; /** How far ahead the pedals are (the balls of the feet). */ pedals: number }
export const COCKPITS: Record<CarId, Cockpit> = {
  leylak: { hip: [0.33, 0.505, -0.17], floor: 0.25, lean: 25, hub: [0.33, 0.795, 0.235], radius: 0.195, tube: 0.0112, tilt: 0.40, pull: 0, clock: 66, lever: [0.02, 0.63, 0.13], ratio: 11, rest: [-0.16, 0.99, -0.40], pedals: 0.72 },
  poyraz: { hip: [0.37, 0.498, -0.215], floor: 0.19, lean: 23, hub: [0.37, 0.755, 0.33], radius: 0.182, tube: 0.0158, tilt: 0.38, pull: 0.045, clock: 88, lever: null, ratio: 9, rest: [-0.22, 1.02, -0.46], pedals: 0.66 },
  mehtap: { hip: [0.41, 0.635, -0.13], floor: 0.23, lean: 19, hub: [0.41, 0.895, 0.44], radius: 0.19, tube: 0.0158, tilt: 0.36, pull: 0.05, clock: 84, lever: null, ratio: 9.5, rest: [-0.26, 1.13, -0.38], pedals: 0.695 },
  lodos: { hip: [0.40, 0.765, -0.17], floor: 0.30, lean: 18, hub: [0.40, 0.965, 0.40], radius: 0.188, tube: 0.0158, tilt: 0.40, pull: 0.05, clock: 86, lever: null, ratio: 9.5, rest: [-0.25, 1.26, -0.42], pedals: 0.629 },
  kackar: { hip: [0.36, 0.935, -0.22], floor: 0.50, lean: 15, hub: [0.36, 1.10, 0.30], radius: 0.205, tube: 0.0145, tilt: 0.48, pull: 0.02, clock: 70, lever: [0.02, 0.98, 0.10], ratio: 11, rest: [-0.17, 1.30, -0.42], pedals: 0.588 },
};

/** What the driver has to know of the car. */
export interface Drive { /** The front wheels' angle, + left. */ steer: number; kmh: number; /** m/s2: to the left, ahead. */ ax: number; az: number; gas: number; brake: number; hand: number; gear: number; /** -1 left, 1 right. */ ind: number; horn: boolean; /** Looks out of the back. */ back: boolean; /** Bumps of the road, m/s2 upwards. */ ay: number }

interface Hand { /** Where on the rim, by the clock, radians clockwise from the top. */ at: number; from: number; to: number; /** -1 holds, else how far through the air to the next hold. */ move: number; /** 0 on the wheel ... 1 at its errand. */ off: number }
/** Two hands on a wheel. */
export class Hands {
  readonly l: [Hand, Hand]; /** How the wheel stands, radians clockwise. */ turn = 0; /** 0 ... 1: the rim runs through the hands. */ slip = 0; private still = 0;
  constructor(readonly home: number) { this.l = [-1, 1].map((e) => ({ at: e * home, from: 0, to: 0, move: -1, off: 0 })) as [Hand, Hand]; }
  /** want: how the wheel should stand; free: which hands may hold it. */
  update(dt: number, want: number, free: [boolean, boolean]): void {
    const step = clamp((want - this.turn) * Math.min(1, dt * 14), -11 * dt, 11 * dt), before = this.turn; this.turn += step; const back = Math.abs(this.turn) < Math.abs(before) && Math.abs(before) > 0.35, w = dt > 0 ? step / dt : 0; this.slip += ((back && Math.abs(w) > 0.6 ? 1 : 0) - this.slip) * Math.min(1, dt * 9); this.still = Math.abs(w) < 0.5 ? this.still + dt : 0;
    this.l.forEach((h, i) => {
      const e = i ? 1 : -1, home = e * this.home; if (h.move >= 0) { h.move += dt / (Math.abs(w) > 5 ? 0.17 : 0.25); if (h.move >= 1) { h.move = -1; h.at = h.to; } else h.at = h.from + (h.to - h.from) * ease(h.move); return; }
      if (back) h.at += step * 0.35 + clamp((home + clamp(this.turn, -0.6, 0.6) - h.at) * Math.min(1, dt * 7), -7 * dt, 7 * dt); // the wheel runs back through the hands
      else h.at += step;
    });
    // a hand that has gone as far round as it can takes hold again further back
    for (const i of [0, 1]) {
      const h = this.l[i], o = this.l[1 - i], e = i ? 1 : -1, lo = i ? -58 * DEG : -138 * DEG, hi = i ? 138 * DEG : 58 * DEG; if (h.move >= 0 || (o.move >= 0 && free[1 - i])) continue; let to: number | null = null;
      if (w > 0.4 && h.at > hi) to = i ? -22 * DEG : -78 * DEG; else if (w < -0.4 && h.at < lo) to = i ? 78 * DEG : 22 * DEG; else if (this.still > 0.7 && Math.abs(h.at - e * this.home) > 1.15) to = e * this.home + clamp(this.turn, -0.5, 0.5);
      if (to !== null) { h.from = h.at; h.to = to; h.move = 0; } else h.at = clamp(h.at, lo - 0.25, hi + 0.25);
    }
  }
}

interface Aim { at: number[]; thumb: number[]; fingers: number[]; elbow: number[]; close: number }
const between = (a: Aim, b: Aim, k: number): Aim => { const v = (p: number[], q: number[]): number[] => p.map((x, i) => mix(x, q[i], k)); return { at: v(a.at, b.at), thumb: v(a.thumb, b.thumb), fingers: v(a.fingers, b.fingers), elbow: v(a.elbow, b.elbow), close: mix(a.close, b.close, k) }; };

export class Driver {
  readonly w: Walker; readonly hands: Hands; readonly c: Cockpit; /** How far this driver has drawn the wheel towards them. */ pull: number; /** The figure's origin in the car's frame. */ readonly at: [number, number, number] = [0, 0, 0]; /** How fast something happens to it while it sits: 0 ... 1 ready to drive. */ ready = 1; private roll = [0, 0]; private nod = [0, 0]; private bump = [0, 0]; private twist = 0; private look = 0; private gaze = 0.05; private t = 0; private glance = { left: 0, yaw: 0, down: 0, next: 4 }; private ind = 0; private gear = 1; private errand = 0; private errandFor = ''; private feet = [0, 0, 0]; private idle = 0; /** What the fingers are at: the indicator's stalk, a paddle behind the wheel (seconds left; which hand). */ private stalk = 0; private paddle = 0; private paddleHand = 1; /** Where the free hand is on its way from one errand to the next. */ private aim: Aim | null = null; private from: Aim | null = null; private shift = 1; private last = ''; readonly placed: Placed; private ax = 0; private az = 0;
  constructor(readonly who: HeroId, readonly car: CarId) {
    const c = (this.c = { ...COCKPITS[car] }), b = build(who); c.hip = [...c.hip]; this.pull = c.pull; this.w = new Walker(b, 0.37); this.hands = new Hands(c.clock * DEG); this.placed = { hip: c.hip[1] - c.floor, sit: 1, lean: -c.lean * DEG, feet: [{ x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }] };
    // everybody sets the wheel and the seat by the length of their arms
    const J = b.J, d3 = (p: number, q: number): number => Math.hypot(J[p * 3] - J[q * 3], J[p * 3 + 1] - J[q * 3 + 1], J[p * 3 + 2] - J[q * 3 + 2]), arm = d3(7, 9) + d3(9, 11), rest: Drive = { steer: 0, kmh: 30, ax: 0, az: 0, gas: 0.2, brake: 0, hand: 0, gear: 1, ind: 0, horn: false, back: false, ay: 0 };
    for (let i = 0; i < 4; i++) this.settle(); c.hip[2] += clamp(c.pedals - this.w.joint('balR')[2] - this.at[2], -0.05, 0.065);
    for (let n = 0; n < 24; n++) { this.settle(); for (let i = 0; i < 3; i++) this.update(1 / 30, rest); const s = this.w.joint('uarL'), h = this.w.joint('hanL'); if (Math.hypot(s[0] - h[0], s[1] - h[1], s[2] - h[2]) < arm * 0.945) break; if (this.pull < c.pull + 0.045) this.pull += 0.012; else c.lean -= 0.6; }
    for (let i = 0; i < 30; i++) this.update(1 / 30, rest);
  }
  /** Where the hips of the figure come to lie. */
  private settle(): void {
    const c = this.c; this.placed.lean = -c.lean * DEG; this.placed.hip = c.hip[1] - c.floor; this.pedals(); this.w.place(0.1, 0, 0, 0, 'drive', 0, this.placed); const a = this.w.joint('thiL'), d = this.w.joint('thiR'); this.at[0] = c.hip[0] - (a[0] + d[0]) / 2; this.at[1] = c.floor + this.placed.hip - (a[1] + d[1]) / 2; this.at[2] = c.hip[2] - (a[2] + d[2]) / 2;
  }
  /** Heels on the floor, soles on the pedals: 0 the left foot's rest or clutch, 1 gas, 2 brake (how far each is down). */
  private pedals(): void { const c = this.c, h = c.hip[1] - c.floor, b = this.w.b, far = Math.sqrt(Math.max(0.2, ((b.thigh + b.shin) * 0.945) ** 2 - h * h)), z = c.hip[2] - this.at[2] + far, [l, r] = this.placed.feet, side = this.feet[2], gas = this.feet[1]; l.x = 0.135; l.z = z - 0.01; l.pitch = (-34 + 6 * this.feet[0]) * DEG; l.yaw = 7 * DEG; r.x = mix(-0.15, -0.055, side); r.z = z + 0.03 * gas * (1 - side); r.pitch = (-40 + 20 * gas) * DEG; r.yaw = (-7 + 3 * side) * DEG; }
  update(dt: number, d: Drive): void {
    const c = this.c, w = this.w, H = this.hands, spring = (s: number[], want: number, f: number, z: number): number => { s[1] += ((want - s[0]) * f * f - 2 * z * f * s[1]) * Math.min(dt, 0.04); s[0] += s[1] * Math.min(dt, 0.04); return s[0]; }, go = d.kmh > 2; this.t += dt; const slow = Math.min(1, dt * 8); this.ax += (clamp(d.ax, -11, 11) - this.ax) * slow; this.az += (clamp(d.az, -11, 9) - this.az) * slow; this.idle = go ? 0 : this.idle + dt;
    // the trunk: thrown out of the bend, back by the engine, ahead by the brakes; holds against some of it
    w.sway[0] = spring(this.roll, clamp(this.ax * 0.013, -0.16, 0.16), 9, 0.45); w.sway[1] = spring(this.nod, clamp(-this.az * 0.0125, -0.06, 0.15), 8, 0.5) + spring(this.bump, clamp(d.ay * 0.004, -0.05, 0.05), 14, 0.35); const rear = d.back || (d.gear < 0 && d.kmh > 0.6 && Math.abs(d.steer) < 2); this.twist += ((rear ? -0.62 : clamp(d.steer * 0.12, -0.07, 0.07)) - this.twist) * Math.min(1, dt * 4.5); w.sway[2] = this.twist;
    // the eyes
    const g = this.glance; g.next -= dt; if (d.ind !== this.ind) { this.ind = d.ind; this.stalk = 0.42; if (d.ind && go) { g.left = 0.95; g.yaw = d.ind < 0 ? 66 * DEG : -64 * DEG; g.down = 0.10; } } if (g.left > 0) g.left -= dt; else if (g.next <= 0) { const k = Math.floor((Math.sin(this.t * 91.7) * 0.5 + 0.5) * 4); g.next = 4.5 + (Math.sin(this.t * 37.1) * 0.5 + 0.5) * 7; g.left = go ? 0.62 : 1.5; g.yaw = [44, -27, -52, k && !go ? -60 : 38][k] * DEG; g.down = k === 1 ? -0.12 : 0.10; }
    const bend = clamp(d.steer * 1.15, -0.62, 0.62), yaw = rear ? -128 * DEG : g.left > 0 ? g.yaw : bend + 0.05 * Math.sin(this.t * 0.7), down = rear ? 0.02 : g.left > 0 ? g.down : 0.045 + 0.03 * Math.sin(this.t * 0.43); this.look += (yaw - this.look) * Math.min(1, dt * (g.left > 0 || rear ? 11 : 5)); this.gaze += (down - this.gaze) * Math.min(1, dt * 7); w.gaze = this.gaze - w.sway[1] * 0.7;
    // feet
    const f = this.feet, rev = d.gear < 0, press = rev ? d.brake : d.gas, stop = rev ? d.gas : d.brake, on = stop > 0.04 || (!go && press < 0.05) ? 1 : 0, old = c.lever !== null; f[2] += (on - f[2]) * Math.min(1, dt * 13); f[1] += ((on ? Math.max(0.35, stop) : press) - f[1]) * Math.min(1, dt * 12); if (d.gear !== this.gear) { if (old) { this.errand = 0.52; this.errandFor = 'lever'; } else { this.paddle = 0.34; this.paddleHand = d.gear > this.gear ? 1 : 0; } this.gear = d.gear; } f[0] += ((old && (this.errand > 0.1 || !go) ? 3.4 : 0) - f[0]) * Math.min(1, dt * 13); this.pedals();
    // what the right hand has to do besides
    if (this.errand > 0) this.errand -= dt; let job = this.errand > 0 ? this.errandFor : ''; if (d.horn) job = 'horn'; else if (rear && Math.abs(H.turn) < 5) job = 'rest'; else if (!job && this.idle > 2.6 && Math.abs(H.turn) < 1.2) job = old ? 'lever' : 'lap'; if (job) this.errandFor = job; const h1 = H.l[1]; h1.off += clamp((job ? 1 : 0) - h1.off, -dt / 0.24, dt / (job === 'lap' ? 0.7 : 0.2));
    H.update(dt, -d.steer * c.ratio, [true, h1.off < 0.3]); if (job === 'rest' && Math.abs(H.turn) < 1.5 && H.l[0].move < 0 && Math.abs(H.l[0].at + 0.35) > 0.6 && Math.abs(H.l[0].at) > 0.9) { const q = H.l[0]; q.from = q.at; q.to = -0.35; q.move = 0; }
    const hub = [c.hub[0] - this.at[0], c.hub[1] - this.at[1] + this.pull * Math.sin(c.tilt), c.hub[2] - this.at[2] - this.pull * Math.cos(c.tilt)];
    for (const i of [0, 1]) {
      const h = H.l[i], q = w.grips[i], air = h.move >= 0 ? Math.sin(Math.PI * h.move) : 0; onRim(q, i, h.at, hub, c.radius, c.tilt, air * 0.055, c.tube); q.k = 1; q.close = (1 - 0.9 * air) * (1 - 0.24 * H.slip); if (i || !h.off) { if (!i || !h.off) continue; }
      const k = ease(h.off), job1 = this.errandFor, goal = this.place(job1); if (job1 !== this.last) { this.from = h.off > 0.12 && this.aim ? this.aim : null; this.shift = this.from ? 0 : 1; this.last = job1; } this.shift = Math.min(1, this.shift + dt / 0.28); const to = (this.aim = this.from && this.shift < 1 ? between(this.from, goal, ease(this.shift)) : goal), e = Math.sin(Math.PI * k) * 0.05; if (k > 0.45) { q.on = job1 === 'lever' ? 'ball' : 'flat'; q.r = job1 === 'lever' ? 0.023 : 0.015; } for (let a = 0; a < 3; a++) { q.at[a] = mix(q.at[a], to.at[a], k) + (a === 1 ? e : 0); q.thumb[a] = mix(q.thumb[a], to.thumb[a], k); q.fingers[a] = mix(q.fingers[a], to.fingers[a], k); q.elbow[a] = mix(q.elbow[a], to.elbow[a], k); } q.close = mix(q.close, to.close, k) * (1 - 0.6 * Math.sin(Math.PI * k));
    }
    this.play(dt); w.place(dt, 0, 0, 0, 'drive', this.look, this.placed);
  }
  /** What single fingers do: reach for the indicator's stalk, pull a paddle, drum on the rim at the lights. */
  private play(dt: number): void {
    const L = this.w.fingers?.lift; if (!L) return; this.stalk = Math.max(0, this.stalk - dt); this.paddle = Math.max(0, this.paddle - dt); const s = Math.sin(Math.PI * clamp(this.stalk / 0.42, 0, 1)), p = this.paddle / 0.34, beat = this.t % 9.5, drum = this.idle > 1.5 && beat > 6 && beat < 7.7 ? Math.sin((Math.PI * (beat - 6)) / 1.7) : 0;
    for (const i of [0, 1]) for (let f = 0; f < 5; f++) { let v = 0; if (!i) v = Math.max([0, 0.95, 0.7, 0.12, 0][f] * s, f ? 0.42 * drum * Math.max(0, Math.sin(this.t * 13 + f * 0.95)) : 0); if (i === this.paddleHand && p > 0) v = Math.max(v, [0, 0.85, 0.6, 0, 0][f] * Math.max(0, Math.sin(Math.PI * Math.min(1, 1.6 * p - 0.3)))); L[i][f] = v; }
  }
  /** Where the right hand goes when it leaves the wheel. */
  private place(job: string): Aim {
    const c = this.c, o = this.at, rel = (p: number[]): number[] => [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
    if (job === 'lever') { const p = rel(c.lever!); return { at: [p[0], p[1] + 0.012, p[2]], thumb: [0.55, 0.15, 0.85], fingers: [0.25, -0.8, 0.45], elbow: [-0.6, -1, -0.5], close: 0.8 }; }
    if (job === 'horn') return { at: [c.hub[0] - o[0] - 0.02, c.hub[1] - o[1] + 0.02, c.hub[2] - o[2] - this.pull - 0.075], thumb: [0.80, 0.55, 0.12], fingers: [0.30, 0.86, 0.30], elbow: [-0.6, -1, -0.2], close: 0.15 };
    if (job === 'rest') { const p = rel(c.rest); return { at: [p[0], p[1] + 0.02, p[2] + 0.02], thumb: [0.9, 0.1, 0.3], fingers: [-0.1, 0.15, -1], elbow: [-0.7, -0.9, 0.1], close: 0.45 }; }
    const t = this.w.joint('thiR'), k = this.w.joint('calR'); return { at: [mix(t[0], k[0], 0.62) + 0.02, mix(t[1], k[1], 0.62) + 0.085, mix(t[2], k[2], 0.62)], thumb: [1, 0.05, 0.25], fingers: [0.2, -0.12, 1], elbow: [-0.9, -0.7, -0.3], close: 0.18 };
  }
  /** Between the eyes, in the car's frame. */
  eye(out: number[]): number[] { const b = this.w.b, p = this.w.carried('head', 0, b.J[13] + 0.062, b.J[14] + 0.085); for (let q = 0; q < 3; q++) out[q] = p[q] + this.at[q]; return out; }
}
