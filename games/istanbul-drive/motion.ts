// Istanbul Drive: recorded movement (clips.ts) turned into a pose at any moment: standing, walking, running and sitting people blended
// into each other, talk over whatever the legs do, and single movements (sitting down, picking something up, a jump) played once.
// In: a clip and a time. Out: how each joint is turned against its parent, where the hips and the ankles are. gait.ts puts the feet
// on the ground and the hands on things. Pure numbers, no view.
import { CLIP_BONES, CLIP_DATA, CLIP_FPS, CLIP_ROW, CLIPS, GAITS } from './clips';

export type ClipId = keyof typeof CLIPS;
export type GaitId = keyof typeof GAITS;
const N = CLIP_BONES.length, BODY = 9, FINGERS = 30;
/** q: x, y, z, w a joint; m: the middle of the hips (left, up, ahead) and both ankles above where they stand, in lengths of a leg; g: how far each joint of thumb, index ... is bent, degrees: left hand, right hand. */
export interface Pose { q: Float32Array; m: Float32Array; g: Float32Array }
export const pose = (): Pose => ({ q: new Float32Array(N * 4), m: new Float32Array(BODY), g: new Float32Array(FINGERS) });
const MIRROR = CLIP_BONES.map((n) => { const o = n !== 'head' && n.endsWith('L') ? n.slice(0, -1) + 'R' : n !== 'head' && n.endsWith('R') ? n.slice(0, -1) + 'L' : n; return (CLIP_BONES as readonly string[]).indexOf(o); });
/** Which joints a movement of the upper body takes over, and how much. */
const UPPER = CLIP_BONES.map((n) => (n === 'waist' ? 0.7 : ['chest', 'neck', 'head'].includes(n) || /^(cla|uar|far|han)/.test(n) ? 1 : 0)), ARMS = CLIP_BONES.map((n) => (/^(cla|uar|far|han)/.test(n) ? 1 : 0)), ALL = CLIP_BONES.map(() => 1);
export const PARTS = { all: ALL, upper: UPPER, arms: ARMS, left: CLIP_BONES.map((n, i) => (n.endsWith('L') ? ARMS[i] : 0)), right: CLIP_BONES.map((n, i) => (n.endsWith('R') ? ARMS[i] : 0)) } as const;

let Q: Float32Array | null = null, B: Float32Array, G: Float32Array;
function unpack(): void {
  const raw = atob(CLIP_DATA), n = raw.length / 2 / CLIP_ROW, at = (r: number, c: number): number => { const i = (r * CLIP_ROW + c) * 2, v = raw.charCodeAt(i) | (raw.charCodeAt(i + 1) << 8); return v; }, sign = (v: number): number => (v > 32767 ? v - 65536 : v); Q = new Float32Array(n * N * 4); B = new Float32Array(n * BODY); G = new Float32Array(n * FINGERS);
  for (let r = 0; r < n; r++) {
    for (let b = 0; b < N; b++) { const a = at(r, b * 3), c = at(r, b * 3 + 1), d = at(r, b * 3 + 2), big = (a >> 15) | ((c >> 15) << 1), v = [a, c, d].map((x) => ((x & 32767) - 16384) / 16383 / Math.SQRT2), o = (r * N + b) * 4; let k = 0; for (let i = 0; i < 4; i++) Q[o + i] = i === big ? Math.sqrt(Math.max(0, 1 - v[0] * v[0] - v[1] * v[1] - v[2] * v[2])) : v[k++]; }
    for (let i = 0; i < BODY; i++) B[r * BODY + i] = sign(at(r, N * 3 + i)) / 8192; for (let i = 0; i < FINGERS; i++) G[r * FINGERS + i] = sign(at(r, N * 3 + BODY + i));
  }
}
/** A clip at a time (seconds; one that loops goes round); flip: as a mirror shows it. */
export function sample(id: ClipId, t: number, o: Pose, flip = false): Pose {
  if (!Q) unpack(); const c = CLIPS[id], f = c.loop ? ((((t / c.secs) % 1) + 1) % 1) * c.n : Math.max(0, Math.min(c.n - 1, t * (c.n - 1) / c.secs)), i = Math.min(c.n - 1, Math.floor(f)), j = c.loop ? (i + 1) % c.n : Math.min(c.n - 1, i + 1), k = f - i, a = c.at + i, b = c.at + j, q = Q!;
  for (let n = 0; n < N; n++) { const x = (a * N + n) * 4, y = (b * N + n) * 4, p = (flip ? MIRROR[n] : n) * 4, s = q[x] * q[y] + q[x + 1] * q[y + 1] + q[x + 2] * q[y + 2] + q[x + 3] * q[y + 3] < 0 ? -k : k, l = 1 - k, e = flip ? -1 : 1; o.q[p] = q[x] * l + q[y] * s; o.q[p + 1] = e * (q[x + 1] * l + q[y + 1] * s); o.q[p + 2] = e * (q[x + 2] * l + q[y + 2] * s); o.q[p + 3] = q[x + 3] * l + q[y + 3] * s; }
  for (let n = 0; n < BODY; n++) { const v = B[a * BODY + n] + (B[b * BODY + n] - B[a * BODY + n]) * k, p = flip && n > 2 ? (n < 6 ? n + 3 : n - 3) : n; o.m[p] = flip && n % 3 === 0 ? -v : v; } for (let n = 0; n < FINGERS; n++) o.g[flip ? (n + 15) % 30 : n] = G[a * FINGERS + n] + (G[b * FINGERS + n] - G[a * FINGERS + n]) * k; return unit(o);
}
function unit(o: Pose): Pose { const q = o.q; for (let i = 0; i < N * 4; i += 4) { const l = 1 / (Math.hypot(q[i], q[i + 1], q[i + 2], q[i + 3]) || 1); q[i] *= l; q[i + 1] *= l; q[i + 2] *= l; q[i + 3] *= l; } return o; }
/** Takes o part of the way to b: every joint, or only some. */
export function blend(o: Pose, b: Pose, k: number, part: readonly number[] = ALL): Pose {
  if (k <= 0.001) return o; const p = o.q, r = b.q; for (let n = 0; n < N; n++) { const w = k * part[n]; if (!w) continue; const i = n * 4, l = 1 - w, s = p[i] * r[i] + p[i + 1] * r[i + 1] + p[i + 2] * r[i + 2] + p[i + 3] * r[i + 3] < 0 ? -w : w; p[i] = p[i] * l + r[i] * s; p[i + 1] = p[i + 1] * l + r[i + 1] * s; p[i + 2] = p[i + 2] * l + r[i + 2] * s; p[i + 3] = p[i + 3] * l + r[i + 3] * s; const u = 1 / (Math.hypot(p[i], p[i + 1], p[i + 2], p[i + 3]) || 1); p[i] *= u; p[i + 1] *= u; p[i + 2] *= u; p[i + 3] *= u; }
  if (part === ALL) for (let n = 0; n < BODY; n++) o.m[n] += (b.m[n] - o.m[n]) * k; for (let n = 0; n < FINGERS; n++) { const w = k * part[n < 15 ? HAND[0] : HAND[1]]; o.g[n] += (b.g[n] - o.g[n]) * w; } return o;
}
const HAND = [CLIP_BONES.indexOf('hanL'), CLIP_BONES.indexOf('hanR')];
export function copy(o: Pose, b: Pose): Pose { o.q.set(b.q); o.m.set(b.m); o.g.set(b.g); return o; }

/** A line of evenly spaced numbers. */
const along = (a: readonly number[], x: number): number => { const f = Math.max(0, Math.min(1, x)) * (a.length - 1), i = Math.min(a.length - 2, Math.floor(f)); return a[i] + (a[i + 1] - a[i]) * (f - i); };
/** A foot in the air (q: 0 lifted ... 1 down) or on the ground (q: 0 heel ... 1 toes), between a walk, a jog and a run. */
export function swung(what: 'go' | 'up' | 'pitch' | 'toe' | 'roll' | 'flat', q: number, run: number, fast: number): number { const w = along(GAITS.walk[what], q); if (run <= 0) return w; const j = along(GAITS.jog[what], q), r = fast > 0 ? j + (along(GAITS.sprint[what], q) - j) * fast : j; return w + (r - w) * run; }
/** Where in a clip of walking or running a body is that keeps its feet down for another share of the time than the clip does. */
export function phase(id: GaitId, ph: number, duty: number): number {
  const walk = id === 'walk', own = GAITS[id].off, d = walk ? Math.max(0.02, Math.min(0.9, 2 * duty - 1)) : Math.max(0.1, Math.min(0.98, 2 * duty)), c = walk ? 2 * own - 1 : 2 * own, half = Math.floor(ph * 2) / 2, s = (ph - half) * 2, n = s < d ? (s / d) * c : c + ((s - d) / (1 - d)) * (1 - c); return half + n / 2 + (walk ? 0 : id === 'jog' ? 0.065 : 0.07);
}

/** One movement: played once (or held at its end, or round and round) over whatever the body does. */
interface Shot { id: ClipId; t: number; rate: number; into: number; out: number; part: keyof typeof PARTS; hold: boolean; leaving: number; w: number; age: number; to: number; flip: boolean; most: number }
export interface How { /** How fast; less than 0: backwards. */ rate?: number; /** Seconds to get into it and out of it. */ into?: number; out?: number; part?: keyof typeof PARTS; /** Stays at the end (a loop: goes on) until stop(). */ hold?: boolean; /** Where in the clip it starts and ends, seconds. */ from?: number; to?: number; flip?: boolean; /** How much of it: 1 all, less = the body does it by halves. */ most?: number }
const S = pose(), S2 = pose();
export class Shots {
  private now: Shot | null = null; private readonly was = pose(); private wasW = 0; private wasPart: keyof typeof PARTS = 'all'; private seam = 0; private seamLen = 0.2; private readonly last = pose();
  get id(): ClipId | null { return this.now && this.now.leaving < 0 ? this.now.id : null; } get t(): number { return this.now?.t ?? 0; } get busy(): boolean { return !!this.now; }
  play(id: ClipId, how: How = {}): void { const c = CLIPS[id], rate = how.rate ?? 1, from = how.from ?? (rate < 0 ? c.secs : 0), to = how.to ?? (rate < 0 ? 0 : c.loop ? Infinity : c.secs), n = this.now; if (n && n.w > 0.02) { copy(this.was, this.last); this.wasW = n.w; this.wasPart = n.part; this.seam = this.seamLen = Math.max(0.05, how.into ?? 0.18); } this.now = { id, t: from, rate, into: n && n.w > 0.02 ? 0.001 : (how.into ?? 0.18), out: how.out ?? 0.28, part: how.part ?? 'all', hold: how.hold ?? c.loop === 1, leaving: -1, w: 0, age: 0, to, flip: how.flip ?? false, most: how.most ?? 1 }; }
  /** Another speed from now on; also where it ends. */ pace(rate: number, to?: number): void { const n = this.now; if (!n) return; n.rate = rate; if (to !== undefined) n.to = to; }
  stop(out?: number): void { const n = this.now; if (n && n.leaving < 0) { n.leaving = 0; if (out !== undefined) n.out = out; } }
  drop(): void { this.now = null; this.seam = 0; }
  /** Over the pose of the body; gives how much of hips and legs it has taken over (0 ... 1). */
  over(o: Pose, dt: number): number {
    const n = this.now; if (!n) return 0; const c = CLIPS[n.id]; n.age += dt; n.t += dt * n.rate; const end = n.rate < 0 ? n.t <= n.to : n.t >= n.to; if (end) { n.t = n.to; } const left = n.rate ? Math.abs((n.to - n.t) / n.rate) : Infinity; if (!n.hold && n.leaving < 0 && left <= n.out * 0.85) n.leaving = 0; if (n.leaving >= 0) n.leaving += dt;
    const s = (x: number): number => { const q = Math.max(0, Math.min(1, x)); return q * q * (3 - 2 * q); }, w = (n.w = n.most * s(n.age / n.into) * (n.leaving >= 0 ? 1 - s(n.leaving / n.out) : 1)); if (n.leaving >= n.out) { this.now = null; return 0; }
    sample(n.id, c.loop ? n.t : Math.max(0, Math.min(c.secs, n.t)), S, n.flip); if (this.seam > 0) { this.seam -= dt; const k = s(this.seam / this.seamLen); if (k > 0) { copy(S2, this.was); if (this.wasPart === n.part) blend(S, S2, k); else blend(o, S2, k * this.wasW, PARTS[this.wasPart]); } } copy(this.last, S); blend(o, S, w, PARTS[n.part]); return n.part === 'all' ? w : 0;
  }
}

/** How somebody carries themselves. formal: between a stroll and a straight walk; arms: how far they hang from the body (degrees more); hips: how much the hips go with the legs; lift: how high the feet go; stoop: how far the back bends (degrees); wide: how far apart the feet are; brisk: how lively the hands are when they talk. */
export interface Style { formal: number; arms: number; hips: number; lift: number; stoop: number; wide: number; brisk: number }
const EASY: Style = { formal: 0.35, arms: 0, hips: 1, lift: 1, stoop: 0, wide: 1, brisk: 1 };
export const STYLES: Record<string, Partial<Style>> = {
  deniz: { formal: 0.25, hips: 0.9 }, ada: { formal: 0.15, hips: 1.3, arms: -2, wide: 0.85 },
  hoodie: { formal: 0, hips: 1.1, stoop: 4, arms: 1, wide: 1.1 }, shirt: { formal: 0.4 }, suit: { formal: 0.55, hips: 0.7, brisk: 0.85 }, elder: { formal: 0.45, hips: 0.7, stoop: 13, lift: 0.8, wide: 1.12, brisk: 0.75 },
  jeans: { formal: 0.1, hips: 1.25, arms: -2, wide: 0.82, brisk: 1.1 }, dress: { formal: 0.1, hips: 1.45, arms: -3, wide: 0.7, brisk: 1.15 }, coat: { formal: 0.5, hips: 1.1, wide: 0.8 }, granny: { formal: 0.35, hips: 0.8, stoop: 15, lift: 0.78, wide: 1.06, brisk: 0.75 },
};
export const styleOf = (name: string): Style => ({ ...EASY, ...STYLES[name] });
