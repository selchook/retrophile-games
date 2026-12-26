// Istanbul Drive: the fingers of the player's own figure. Every joint bends by itself: a hand closes round a thing until each part of each
// finger lies on it, opens finger by finger and hangs half closed when it holds nothing. Worked out for the left hand; the right one is
// its mirror image. In: heroes.ts and what is held. Out: a 3 x 4 matrix for each joint, in the figure's own frame. Pure numbers, no view.
import { HEROES, type HeroId } from './heroes';

/** thumb, index, middle, ring, little; three joints each. */
export const DIGITS = 5, JOINTS = 15;
const DEG = Math.PI / 180, clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v)), mix = (a: number, b: number, t: number): number => a + (b - a) * t;
type V = number[];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: V): V => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const turn = (n: V, a: number, v: V): V => { const c = Math.cos(a), s = Math.sin(a), k = dot(n, v) * (1 - c), q = cross(n, v); return [v[0] * c + q[0] * s + n[0] * k, v[1] * c + q[1] * s + n[1] * k, v[2] * c + q[2] * s + n[2] * k]; };

/** What a hand can lie on, from the wrist of a resting left hand: how far a point is from its surface. */
export type Thing = (p: V) => number;
/** Which way each finger's joints are turned from how they rest: sideways (for the thumb: away from the palm), then the three joints. */
export type Pose = Float32Array;
const pose = (): Pose => new Float32Array(DIGITS * 4);

/** One hand's bones, read once a figure. */
export class Hand {
  readonly p: V[][] = []; readonly bend: V[] = []; readonly pad: number[][] = []; readonly palm: V; readonly normal: V; readonly along: V; /** The way a bar lies in the hand: over the palm at a slant, from under the little finger to the root of the first. */ readonly bar: V; /** What the thumb turns about to come away from the palm. */ readonly away_: V;
  /** Hanging; spread to take hold; flat on something; round a thin handle. */ readonly rest = pose(); readonly open = pose(); readonly flat = pose(); readonly thin: Pose; readonly fist: Pose; /** Against a man's hand. */ private readonly size: number; private readonly rims = new Map<string, Pose>(); private readonly balls = new Map<number, Pose>();
  constructor(id: HeroId) {
    const F = HEROES[id].fingers, v = (a: readonly number[], i: number): V => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]]; for (let f = 0; f < DIGITS; f++) { this.p.push([0, 1, 2, 3].map((k) => v(F.joints, f * 4 + k))); this.bend.push(v(F.bend, f)); this.pad.push([0, 1, 2].map((k) => F.pad[f * 3 + k] * [0.62, 0.8, 0.86][k] /* flesh gives */)); } this.palm = v(F.palm, 0); this.normal = v(F.normal, 0); this.along = v(F.along, 0); this.size = Math.abs(F.joints[13] - F.joints[1]) / 0.071;
    const over = unit(sub(this.p[1][0], this.p[4][0])); this.bar = unit(add(over, this.along, 0.24)); this.away_ = unit(add(over, this.along, 0.5));
    this.set(this.rest, [[4, 6, 10, 8], [2, -12, -10, -8], [0, -8, -6, -4], [0, -5, -4, -3], [-2, -4, -4, -4]]); this.set(this.open, [[20, -12, -14, -10], [6, -26, -30, -14], [1, -26, -32, -16], [-3, -28, -32, -18], [-8, -30, -32, -18]]); this.set(this.flat, [[2, -6, -10, -8], [3, -30, -34, -18], [0, -33, -38, -20], [-3, -36, -40, -22], [-6, -38, -40, -22]]);
    this.thin = this.round(0.006, 9); this.fist = this.round(0.015, 9);
  }
  private set(o: Pose, a: number[][]): void { a.forEach((q, f) => q.forEach((x, k) => (o[f * 4 + k] = x * DEG))); }
  /** Where a bar of that thickness has its middle when it lies in the palm. */
  middle(r: number): V { return add(add(this.palm, this.normal, r), this.along, -0.017 * this.size); }
  /** The joints and the tip of a finger in a pose, and the line it bends about there. */
  chain(o: Pose, f: number): { p: V[]; ax: V } {
    const q = this.p[f], s = o[f * 4], side = f ? this.normal : this.away_, a = o[f * 4 + 1], ax = this.bend[f], B: V[] = [q[0]]; let acc = 0; // all three joints bend about the same line of the finger, so their angles add up
    for (let k = 0; k < 3; k++) { acc += k ? o[f * 4 + 1 + k] : a; const d = turn(side, f ? s : -s, turn(ax, acc, sub(q[k + 1], q[k]))); B.push(add(B[k], d)); } return { p: B, ax: turn(side, f ? s : -s, ax) };
  }
  /** How far part k of a finger is from the thing (less than 0: in it). */
  private gap(p: V[], f: number, k: number, on: Thing): number { let m = 9; for (const t of k === 2 ? [0.3, 0.6, 0.85] : [0.4, 0.6, 0.8]) m = Math.min(m, on([0, 1, 2].map((q) => mix(p[k][q], p[k + 1][q], t)))); return m - this.pad[f][k]; }
  /** Closes the four fingers until every part lies on the thing or can bend no further. */
  close(on: Thing, bar: V | null, o = pose()): Pose {
    for (let f = 1; f < DIGITS; f++) {
      const ax = this.bend[f], to = bar ?? cross(this.normal, this.along).map((x) => x * Math.sign(dot(cross(this.normal, this.along), ax)) * -1), line = dot(to, ax) > 0 ? ax : ax.map((x) => -x), c = cross(line, to); o[f * 4] = clamp(Math.atan2(dot(c, this.normal), dot(line, to)) * 0.75, -16 * DEG, 16 * DEG);
      const low = [-24, -38, -18].map((x) => x * DEG), top = [62, 74, 44].map((x) => x * DEG), way = [1.35, 1.1, 0.62], done = [false, false, false]; for (let k = 0; k < 3; k++) o[f * 4 + 1 + k] = low[k];
      for (let n = 0; n < 150 && !done[2]; n++) {
        for (let k = 0; k < 3; k++) if (!done[k]) { o[f * 4 + 1 + k] += way[k] * DEG; if (o[f * 4 + 1 + k] >= top[k]) { o[f * 4 + 1 + k] = top[k]; done[k] = true; } }
        const p = this.chain(o, f).p; for (let k = 2; k >= 0; k--) if (this.gap(p, f, k, on) <= 0) { for (let j = 0; j <= k; j++) done[j] = true; break; }
      }
    }
    return o;
  }
  /** Lays the thumb on the thing: its last two parts on the surface, pointing the way wanted. */
  thumb(on: Thing, way: V, o: Pose, /** Where its pad would like to be. */ near: V | null = null): Pose {
    const low = [-16, -26, -20, -14].map((x) => x * DEG), top = [34, 40, 46, 56].map((x) => x * DEG), cost = (): number => { const { p, ax } = this.chain(o, 0), d2 = this.gap(p, 0, 2, on), d1 = this.gap(p, 0, 1, on), dir = unit(sub(p[3], p[2])), pad = cross(ax, dir); let c = (1 - dot(dir, way)) * 2.5; c += (d2 * 160) ** 2 + (Math.min(0, d1) * 320) ** 2 + (Math.max(0, d1) * 50) ** 2; const tip = [0, 1, 2].map((q) => mix(p[2][q], p[3][q], 0.6)), h = 0.002, g = unit([on(add(tip, [h, 0, 0])) - on(add(tip, [-h, 0, 0])), on(add(tip, [0, h, 0])) - on(add(tip, [0, -h, 0])), on(add(tip, [0, 0, h])) - on(add(tip, [0, 0, -h]))]); c += (1 + dot(pad, g)) * 0.35; if (near) c += (Math.hypot(...sub(tip, near)) * 42) ** 2; for (let k = 0; k < 4; k++) c += (o[k] / 1.4) ** 2 * 0.25; return c; };
    let best = 1e9; const keep = [0, 0, 0, 0]; for (const a of [-0.1, 0.25, 0.5]) for (const b of [-0.3, 0.1, 0.45]) { o[0] = a; o[1] = b; o[2] = 0.1; o[3] = 0.1; let c = cost(); for (let s = 0.2; s > 0.004; s *= 0.72) for (let k = 0; k < 4; k++) for (const e of [s, -s]) { const was = o[k]; o[k] = clamp(was + e, low[k], top[k]); const n = cost(); if (n < c) c = n; else o[k] = was; } if (c < best) { best = c; for (let k = 0; k < 4; k++) keep[k] = o[k]; } }
    for (let k = 0; k < 4; k++) o[k] = keep[k]; return o;
  }
  /** Round a straight bar; to: how far over the first finger the thumb closes. */
  private round(r: number, _: number): Pose { const c = this.middle(r), t = this.bar, on: Thing = (p) => { const d = sub(p, c), k = dot(d, t); return Math.hypot(...add(d, t, -k)) - r; }, o = this.close(on, t), wrap = unit(add(add([0, 0, 0], this.along, 0.8), t, 0.55)); return this.thumb((p) => Math.min(on(p) , 9), wrap, o, add(add(c, t, 0.052), this.normal, r + 0.004)); }
  /** Round the rim of a steering wheel, the thumb along it on the driver's side. */
  rim(R: number, r: number): Pose {
    const key = `${Math.round(R * 1000)}:${Math.round(r * 1000)}`, had = this.rims.get(key); if (had) return had; const c = this.middle(r), t = this.bar, inward = unit(add(this.normal, this.along, 0.27)), into = unit(add(inward, t, -dot(inward, t))), hub = add(c, into, R), ax = cross(t, into);
    const on: Thing = (p) => { const d = sub(p, hub), h = dot(d, ax), q = add(d, ax, -h); return Math.hypot(Math.hypot(q[0], q[1], q[2]) - R, h) - r; }, o = this.close(on, t), back = unit(add(this.along.map((x) => -x), into, 0.12)), spot = add(add(c, t, 0.064 * this.size), back, r + 0.007); this.thumb(on, unit(add(t, into, 0.35)), o, spot); this.rims.set(key, o); return o;
  }
  /** Over a ball: the knob of a gear lever. */
  ball(r: number): Pose { const had = this.balls.get(r); if (had) return had; const c = add(this.middle(r), this.along, 0.004), on: Thing = (p) => { const d = sub(p, c); return Math.hypot(...add(d, this.bar, -clamp(dot(d, this.bar), -0.03, 0.03))) - r; } /* the outer fingers close as far as the others */, o = this.close(on, null); this.thumb(on, unit(add(this.along, this.normal, 0.5)), o, add(c, unit(add(this.bar, this.normal, 0.5)), r)); this.balls.set(r, o); return o; }
}
const hands = new Map<HeroId, Hand>();
export const handOf = (id: HeroId): Hand => { let h = hands.get(id); if (!h) hands.set(id, (h = new Hand(id))); return h; };

/** The ten fingers of somebody, as they are now. */
export class Fingers {
  readonly now: [Pose, Pose]; /** What each hand closes round. */ readonly round: [Pose, Pose]; /** What it looks like open. */ readonly wide: [Pose, Pose]; /** How far each finger is closed. */ readonly shut = [new Float32Array(DIGITS), new Float32Array(DIGITS)]; /** Each finger lifted off (1) or pressed on (less than 0) besides. */ readonly lift = [new Float32Array(DIGITS), new Float32Array(DIGITS)]; private raised = [new Float32Array(DIGITS), new Float32Array(DIGITS)]; private t = 0;
  constructor(readonly hand: Hand, private seed = 0.4) { this.now = [hand.rest.slice(), hand.rest.slice()]; this.round = [hand.fist, hand.fist]; this.wide = [hand.open, hand.open]; }
  /** want: how far each hand closes (0 ... 1); busy: whether it is at something at all, or hangs (0 ... 1); swing: how hard they are walking. */
  step(dt: number, want: readonly number[], busy: readonly number[], swing: number): void {
    this.t += dt; const H = this.hand; for (const i of [0, 1]) {
      const s = this.shut[i], o = this.now[i]; for (let f = 0; f < DIGITS; f++) {
        // the little finger closes first and lets go last
        const w = want[i], rate = w > s[f] ? [11, 10, 13, 16, 18][f] : [24, 20, 16, 14, 12][f]; s[f] += (w - s[f]) * Math.min(1, dt * rate); this.raised[i][f] += (this.lift[i][f] - this.raised[i][f]) * Math.min(1, dt * 15); const up = this.raised[i][f], b = busy[i], c = clamp(s[f] - Math.max(0, up), 0, 1), e = c * c * (3 - 2 * c), breath = Math.sin(this.t * (0.55 + f * 0.07) + f * 1.3 + i * 2 + this.seed * 9) * (1 - 0.75 * b);
        for (let k = 0; k < 4; k++) { const hang = H.rest[f * 4 + k] + (k ? (0.05 * breath + 0.16 * swing) * (f ? 1 : 0.4) : 0), held = mix(this.wide[i][f * 4 + k], this.round[i][f * 4 + k], e) - (k === 1 && up < 0 ? up * 0.1 : 0) + (k ? 0.012 * breath : 0), to = mix(hang, held, b); o[f * 4 + k] += clamp(to - o[f * 4 + k], -11 * dt, 11 * dt); }
      }
    }
  }
  /** Takes over the fingers of another body as they are. */
  take(o: Fingers): void { for (const i of [0, 1]) { this.now[i].set(o.now[i]); this.shut[i].set(o.shut[i]); this.round[i] = o.round[i]; this.wide[i] = o.wide[i]; this.raised[i].set(o.raised[i]); } }
  /** Writes the fifteen joints of a hand. bone: the hand's own matrix (3 x 4, for points of the resting figure); wrist: the left wrist of the resting figure. */
  write(i: number, bone: ArrayLike<number>, at: number, wrist: ArrayLike<number>, w0: number, out: Float32Array, to: number): void {
    const H = this.hand, o = this.now[i], m = i ? -1 : 1, W = [wrist[w0] * (i ? -1 : 1), wrist[w0 + 1], wrist[w0 + 2]]; // W: the wrist of a left hand, whichever hand it is
    for (let f = 0; f < DIGITS; f++) {
      const side = f ? H.normal : H.away_, s = (f ? 1 : -1) * o[f * 4], { p } = H.chain(o, f); let acc = 0; for (let k = 0; k < 3; k++) {
        acc += o[f * 4 + 1 + k]; const ex = turn(side, s, turn(H.bend[f], acc, [1, 0, 0])), ey = turn(side, s, turn(H.bend[f], acc, [0, 1, 0])), ez = turn(side, s, turn(H.bend[f], acc, [0, 0, 1])), j = H.p[f][k], a = [W[0] + j[0], W[1] + j[1], W[2] + j[2]], b = [W[0] + p[k][0], W[1] + p[k][1], W[2] + p[k][2]];
        // a point x of the resting hand goes to b + R (x - a); for the right hand the whole thing is seen in a mirror
        const R = [ex[0], ey[0] * m, ez[0] * m, ex[1] * m, ey[1], ez[1], ex[2] * m, ey[2], ez[2]], A = [a[0] * m, a[1], a[2]], T = [b[0] * m, b[1], b[2]]; for (let q = 0; q < 3; q++) T[q] -= R[q * 3] * A[0] + R[q * 3 + 1] * A[1] + R[q * 3 + 2] * A[2];
        const c = to + (f * 3 + k) * 12; for (let r = 0; r < 3; r++) { const x = bone[at + r * 4], y = bone[at + r * 4 + 1], z = bone[at + r * 4 + 2]; for (let q = 0; q < 3; q++) out[c + r * 4 + q] = x * R[q] + y * R[3 + q] + z * R[6 + q]; out[c + r * 4 + 3] = x * T[0] + y * T[1] + z * T[2] + bone[at + r * 4 + 3]; }
      }
    }
  }
}
