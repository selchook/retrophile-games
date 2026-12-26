// Purple Sector: the crew of a pit stop. Three people to a wheel (one on the gun, one takes the old wheel off, one puts the new one
// on), a jack at either end, two on the fuel hose, one with the sign, one with the extinguisher, two more when the nose is broken.
// Everybody runs out as the car comes, works by the timeline of stop.ts and goes back in. Pure: poses (rig.ts) and things in the frame
// of the box (x to the left, y up, z ahead, the car's middle at 0) as functions of time; crewview.ts draws them, check.ts watches the hands.
import { Rig, add, clamp, cross, ease, hand, lerp3, mix, pose, unit, type Foot, type Hand, type Pose, type V3 } from './rig';
import { DOWN, FITTED, FUEL_OFF, FUEL_ON, GO, JACKED, LOOSE, NOSE_ON, OFF, TIGHT, beat, mending } from './stop';

/** Axles as in cars.ts: how far ahead, how far out, the tyre's radius, half its width. */
export const AXLE = [{ z: 1.72, x: 0.812, r: 0.358, half: 0.152 }, { z: -1.62, x: 0.772, r: 0.360, half: 0.200 }] as const;
/** Where the hose goes into the car, on the garage's side. */
export const FILL: V3 = [0.30, 0.66, -0.62];
/** The garages' doors, from the middle of the car. */
export const DOOR = 6.9; const LIFT = 0.075, H = Math.PI / 2;
/** When people come out and when the last of them are back in. */
export const COME = -8, LEAVE = GO + 8.5;

/** Smooth steps through (time, value) pairs. */
const key = (t: number, ...k: [number, number][]): number => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t < k[i][0]) return mix(k[i - 1][1], k[i][1], ease(k[i - 1][0], k[i][0], t)); return k[k.length - 1][1]; };
const keys = (t: number, ...k: [number, V3][]): V3 => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t < k[i][0]) return lerp3(k[i - 1][1], k[i][1], ease(k[i - 1][0], k[i][0], t)); return k[k.length - 1][1]; };

// ------------------------------------------------------------------ standing, stepping, running

/** A way to stand. w, a: half the distance between the feet and how far the left one is ahead; h: the hips' height as a share of standing; knee: which one is on the ground (0 left, 1 right). */
interface Stance { x: number; z: number; yaw: number; w: number; a: number; h: number; knee?: 0 | 1 }
/** From the stance before to this one, between two moments, past some points. */
interface Leg { from: number; to: number; st: Stance; via?: [number, number][]; /** Stepping aside: the face stays where it was. */ aside?: boolean }
const stand = (x: number, z: number, yaw: number, o: Partial<Stance> = {}): Stance => ({ x, z, yaw, w: 0.13, a: 0.03, h: 0.985, ...o });
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

function plant(s: Stance, e: number, half: number): Foot {
  const side = e ? -1 : 1, sn = Math.sin(s.yaw), cs = Math.cos(s.yaw), put = (l: number, f: number, y: number, yaw: number, pitch: number, kneel = 0): Foot => ({ x: s.x + cs * l + sn * f, y, z: s.z - sn * l + cs * f, yaw: s.yaw + yaw, pitch, knee: [sn * 0.55 + cs * side * 0.1, -1, cs * 0.55 - sn * side * 0.1], kneel });
  if (s.knee === e) return put(side * 0.10, -0.30, 0, side * 0.05, 1.12, 1);
  if (s.knee !== undefined) return put(side * 0.17, 0.42, 0, side * 0.16, 0); return put(side * Math.max(s.w, half * 0.8), 0.10 + (e ? -s.a : s.a), 0, side * 0.14, 0);
}
/** Where somebody is on their way through a list of legs. */
interface Going { x: number; z: number; yaw: number; h: number; feet: [Foot, Foot]; /** 0 standing, 1 running. */ run: number; /** Steps made, for the arms. */ beat: number; moving: number; bob: number; slow: number }
class Way {
  private legs: { from: number; to: number; a: Stance; b: Stance; pts: [number, number][]; far: number; steps: number; first: number; run: number; long: boolean; aside: boolean; /** The way's direction near its start, how far the body turns into it, and out of it at the end. */ y0: number; d0: number; d1: number; /** The share of the way each turn takes. */ t0: number; t1: number }[] = [];
  constructor(private start: Stance, legs: Leg[], private half: number) {
    let a = start; for (const l of legs) { const pts: [number, number][] = [[a.x, a.z], ...(l.via ?? []), [l.st.x, l.st.z]]; let far = 0; for (let i = 1; i < pts.length; i++) far += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); const v = far / (l.to - l.from), long = far > 1.15 && !l.aside, step = long ? clamp(0.42 + 0.24 * v, 0.5, 1.15) : 0.46, steps = Math.max(2, Math.round(far / step + (long ? 0.6 : 0)) + 1), dx = pts[1][0] - a.x, dz = pts[1][1] - a.z, first = dx * Math.cos(a.yaw) - dz * Math.sin(a.yaw) > 0 ? 0 : 1; const o = { from: l.from, to: l.to, a, b: l.st, pts, far, steps, first, run: long ? ease(1.7, 2.8, v) : 0, long, aside: !!l.aside, y0: 0, d0: 0, d1: 0, t0: 0.2, t1: 0.2 }; this.legs.push(o);
      o.y0 = this.along(o, 0.12).yaw; o.d0 = wrap(o.y0 - a.yaw); if (Math.abs(o.d0) > 2.7) o.d0 = Math.abs(o.d0) * (l.st.x > a.x ? 1 : -1); const y1 = a.yaw + o.d0 + wrap(this.along(o, 0.9).yaw - o.y0); o.d1 = wrap(l.st.yaw - y1) + y1; const turns = (d: number): number => clamp((0.4 + Math.abs(d) * 0.62) / steps, 0.12, 0.45); o.t0 = turns(o.d0); o.t1 = turns(o.d1 - y1); a = l.st; }
  }
  private line(l: Way['legs'][number], d: number): [number, number] { for (let i = 1; i < l.pts.length; i++) { const [x0, z0] = l.pts[i - 1], [x1, z1] = l.pts[i], n = Math.hypot(x1 - x0, z1 - z0) || 1e-6; if (d <= n || i === l.pts.length - 1) { const q = clamp(d / n, 0, 1); return [mix(x0, x1, q), mix(z0, z1, q)]; } d -= n; } return l.pts[0]; }
  /** The way with its corners rounded. */
  private along(l: Way['legs'][number], k: number): { x: number; z: number; yaw: number } { const d = clamp(k, 0, 1) * l.far, r = Math.min(1.1, d, l.far - d), p = this.line(l, d - r), q = this.line(l, d), n = this.line(l, d + r), e = Math.max(r, 0.06), a = this.line(l, Math.max(0, d - e)), b = this.line(l, Math.min(l.far, d + e)); return { x: (p[0] + 2 * q[0] + n[0]) / 4, z: (p[1] + 2 * q[1] + n[1]) / 4, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) }; }
  at(t: number): Going {
    let st = this.start; for (const l of this.legs) { if (t < l.from) break; if (t >= l.to) { st = l.b; continue; }
      const { a, b, steps: N, run, long } = l, dur = l.to - l.from, q = (t - l.from) / dur, v = l.far / dur, soft = long ? Math.min(0.32, 0.55 / dur) : 0.42, m0 = 1 - soft, u = N * (q < soft ? (q * q) / (2 * soft * m0) : q > m0 ? 1 - ((1 - q) * (1 - q)) / (2 * soft * m0) : (q - soft / 2) / m0);
      // a foot lands `lead` steps before the body; the last step is made on the spot
      const lead = mix(0.45, 0.27, run), c0 = long ? 0.5 + 0.35 * clamp(Math.abs(l.d0) / Math.PI, 0, 1) : 0, end = N - 1 + lead - c0, w0 = 1 - lead, body = (u0: number): number => { const x = u0 < 2 * c0 ? (u0 * u0) / (4 * c0) : u0 - c0; return (x < end - w0 ? x : x > end + w0 ? end : x - ((x - end + w0) * (x - end + w0)) / (4 * w0)) / end; }, k = body(u), p = this.along(l, k), into = long ? ease(0, 0.16, k) * (1 - ease(0.84, 1, k)) : 0, facing = (kk: number, y: number): number => mix(mix(a.yaw, a.yaw + l.d0 + wrap(y - l.y0), ease(0, l.t0, kk)), l.d1, ease(1 - l.t1, 1, kk)), yaw = long ? facing(k, p.yaw) : a.yaw + wrap(b.yaw - a.yaw) * ease(0.1, 0.9, k);
      const feet = [0, 1].map((e) => { const fa = plant(a, e, this.half), fb = plant(b, e, this.half), side = e ? -1 : 1, early = 0.36 * run, spot = (i: number): Foot => { if (i <= 0) return fa; if (i >= N - 1) return fb; const s = Math.min(1, body(i) + lead / end); if (!long) return { x: mix(fa.x, fb.x, s), y: 0, z: mix(fa.z, fb.z, s), yaw: fa.yaw + wrap(fb.yaw - fa.yaw) * s, pitch: 0, knee: fb.knee, kneel: 0 }; const w = this.along(l, s), y = facing(s, w.yaw); return { x: w.x + Math.cos(y) * side * 0.09, y: 0, z: w.z - Math.sin(y) * side * 0.09, yaw: y, pitch: 0, knee: fb.knee, kneel: 0 }; };
        // steps 1 .. N: odd ones with the first foot; a foot is in the air from a little before the other lands to its own landing
        let last = l.first === e ? -1 : 0, n = last + 2; while (n <= N && u >= n) { last = n; n += 2; } if (last < 0) last = 0; const f0 = spot(last), f1 = spot(Math.min(n, N)), w = n > N && last >= N - 1 ? 0 : clamp((u - Math.max(0, n - 1 - early)) / (n - Math.max(0, n - 1 - early)), 0, 1); if (w <= 0) return f0;
        const m = ease(0.04, 0.94, w), up = Math.sin(Math.PI * w) * (long ? 0.06 + 0.14 * run : 0.075); return { x: mix(f0.x, f1.x, m), y: up, z: mix(f0.z, f1.z, m), yaw: f0.yaw + wrap(f1.yaw - f0.yaw) * m, pitch: mix(f0.pitch, f1.pitch, m) + (long ? (0.55 + 0.5 * run) * Math.sin(Math.PI * Math.min(1, w * 1.7)) * (w < 0.59 ? 1 : 0) - 0.22 * ease(0.6, 0.86, w) * (1 - ease(0.9, 1, w)) : 0.25 * Math.sin(Math.PI * w)), knee: f0.kneel > f1.kneel ? f0.knee : f1.knee, kneel: mix(f0.kneel, f1.kneel, m) }; }) as [Foot, Foot];
      return { x: p.x, z: p.z, yaw, h: mix(a.h, b.h, ease(0, 1, k)) - (long ? (0.028 + 0.035 * run) * into : 0), feet, run: run * into, beat: u + (l.first ? 1 : 0), moving: long ? into : 0, bob: long ? Math.cos(u * Math.PI * 2) * (0.012 + 0.018 * run) * into : 0, slow: v };
    }
    return { x: st.x, z: st.z, yaw: st.yaw, h: st.h, feet: [plant(st, 0, this.half), plant(st, 1, this.half)], run: 0, beat: 0, moving: 0, bob: 0, slow: 0 };
  }
}

// ------------------------------------------------------------------ people

/** Mirrors a pose left to right (x) or front to back (z): the other hand and the other foot do the work. */
export function mirror(q: Pose, axis: 0 | 2): Pose {
  const m = (v: V3): V3 => (axis ? [v[0], v[1], -v[2]] : [-v[0], v[1], v[2]]), y = (a: number): number => (axis ? Math.PI - a : -a), f = (g: Foot): Foot => ({ x: axis ? g.x : -g.x, y: g.y, z: axis ? -g.z : g.z, yaw: y(g.yaw), pitch: g.pitch, knee: m(g.knee), kneel: g.kneel }), h = (g: Hand): Hand => ({ k: g.k, at: m(g.at), thumb: m(g.thumb), fingers: m(g.fingers), elbow: m(g.elbow), close: g.close, rest: g.rest });
  return { hip: m(q.hip), yaw: y(q.yaw), lean: q.lean, tilt: -q.tilt, bend: q.bend, twist: -q.twist, side: -q.side, look: q.look && m(q.look), feet: [f(q.feet[1]), f(q.feet[0])], hands: [h(q.hands[1]), h(q.hands[0])] };
}
/** A thing as drawn: its place and two directions of it. */
export interface Thing { at: V3; ahead: V3; up: V3; on: boolean }
export interface Wheel extends Thing { /** Ahead is the axle, outwards. */ corner: number; fresh: boolean; spin: number }
export type Role = 'gun' | 'off' | 'on' | 'jackF' | 'jackR' | 'fuel' | 'hose' | 'sign' | 'watch' | 'nose';
export interface Person { role: Role; rig: Rig; way: Way; pose: Pose; corner: number; /** Mirrored for the car's right side, or for the far side of a wheel. */ mx: boolean; mz: boolean; seed: number; shown: boolean; on: boolean; /** What the hands close to, for the view. */ grip: [number, number] }
/** What the car should look like while its crew works: hidden wheels, how far each end is up. */
export interface CarState { bare: [boolean, boolean, boolean, boolean]; front: number; rear: number }

/** The middle of the left half of the front wing on the car; the right half's is across. */
export const WING_AT: V3 = [0.60, 0.16, 2.45];
const thing = (): Thing => ({ at: [0, -9, 0], ahead: [0, 0, 1], up: [0, 1, 0], on: false });
/** A place in the frame of a body: left, up, ahead of its hips on the ground. */
const from = (g: Going, l: number, y: number, f: number): V3 => { const s = Math.sin(g.yaw), c = Math.cos(g.yaw); return [g.x + c * l + s * f, y, g.z - s * l + c * f]; }, way = (g: Going, l: number, y: number, f: number): V3 => { const s = Math.sin(g.yaw), c = Math.cos(g.yaw); return [c * l + s * f, y, -s * l + c * f]; };

export class Crew {
  readonly people: Person[] = []; readonly guns: Thing[] = [0, 1, 2, 3].map(thing); readonly old: Wheel[]; readonly fresh: Wheel[]; readonly hubs: Thing[] = [0, 1, 2, 3].map(thing); readonly jacks: [Thing & { arm: number }, Thing & { arm: number }] = [{ ...thing(), arm: 1 }, { ...thing(), arm: 1 }]; readonly nozzle = thing(); /** Points along the fuel hose. */ readonly hose: V3[] = []; readonly sign: Thing & { go: number } = { ...thing(), go: 0 }; readonly bottle = thing(); /** Which halves of the front wing are missing (1 left, 2 right) as the car comes in, and the new ones in their fitters' hands: where WING_AT of the half is. */ gone = 0; readonly wings: [Thing, Thing] = [thing(), thing()];
  readonly car: CarState = { bare: [false, false, false, false], front: 0, rear: 0 }; /** How far each gun is into its work, 0..1, for the sound. */ readonly hum = [0, 0, 0, 0]; private late: number[]; private real = -99; private fix = 0; private now = 0; private z = -99; /** The timeline's time. */ t = -99;
  /** side: 1 when the garages are on the car's left. */
  constructor(readonly side: 1 | -1, seed = 1, sizes = 0.045) {
    let n = seed * 7919; const rnd = (): number => { n = (n * 16807) % 2147483647; return n / 2147483647; }; rnd(); this.late = [0, 1, 2, 3].map(() => rnd() * 0.13); const mk = (corner: number, fresh: boolean): Wheel => ({ ...thing(), corner, fresh, spin: rnd() * 6 }); this.old = [0, 1, 2, 3].map((i) => mk(i, false)); this.fresh = [0, 1, 2, 3].map((i) => mk(i, true));
    const join = (role: Role, corner: number, mx: boolean, mz: boolean, start: Stance, legs: Leg[]): void => { const rig = new Rig('mech', 1 + (rnd() - 0.45) * 2 * sizes); this.people.push({ role, rig, way: new Way(start, legs, rig.half), pose: pose(), corner, mx, mz, seed: rnd(), shown: false, on: false, grip: [0.35, 0.35] }); };
    // everybody's ways, on the left side of the car: the mirror makes the other three
    for (let i = 0; i < 4; i++) {
      const ax = AXLE[i >> 1], left = i % 2 === 0, mx = !left, near = left === side > 0, rear = i > 1, d = this.late[i], out = DOOR + 1.0, j = rnd() * 0.5;
      /** Out of the garage and back: for the wheels at the lane round the end of the car. */ const door = (z: number): { x: number; z: number } => (near ? { x: out, z } : { x: -out, z: rear ? -4.6 - Math.abs(z) * 0.2 : 4.8 + Math.abs(z) * 0.2 }), round: [number, number][] = near ? [] : [[-1.2, rear ? -4.5 : 4.9], [1.6, rear ? -4.0 : 4.4]], back = [...round].reverse(), t0 = (near ? -6.6 : -7.8) + j, t1 = (near ? -4.0 : -3.7) + j * 0.6, t2 = GO + 1.5 + j, t3 = t2 + (near ? 3.4 : 5.2);
      const run = (w: Stance, gone: Stance, more: Leg[], z: number, up: Stance): [Stance, Leg[]] => { const g = door(z), inn = near ? -H : H; return [stand(g.x, g.z, inn), [{ from: t0, to: t1, st: w, via: round }, ...more, { from: GO + 0.35 + j, to: GO + 1.0 + j, st: up }, { from: t2, to: t3, st: { ...gone, x: g.x, z: g.z, yaw: -inn }, via: back }]]; };
      // the gun: kneels facing the wheel
      const kx = ax.x + ax.half + 0.86, G = stand(kx, ax.z - 0.03, -H, { h: 0.535, knee: 1 }); join('gun', i, mx, false, ...run(stand(kx + 0.35, ax.z - 0.05, -H - 0.3), stand(0, 0, 0), [{ from: -2.6 + j * 0.4, to: -1.7 + j * 0.4, st: G }], ax.z, stand(kx + 0.25, ax.z, -H + 0.5)));
      // off and on: beside the wheel, one at either end of it; drawn for the one ahead of it
      for (const role of ['off', 'on'] as const) {
        const ahead = (role === 'off') !== rear, zz = ax.z * (ahead ? 1 : -1), by = (x: number, z: number, o: Partial<Stance> = {}): Stance => { const px = ax.x + x, pz = zz + z; return stand(px, pz, Math.atan2(-x * 0.8, -z), { w: 0.19, a: 0.06, h: 0.86, ...o }); }, L = LOOSE + d, wait = role === 'off' ? by(1.02, 0.86, { h: 0.93 }) : by(1.25, 1.12, { h: 0.84 }), work = by(0.42, 0.64, { h: 0.76 }), done = role === 'off' ? by(1.26, 1.24, { h: 0.94 }) : by(1.30, 1.10, { h: 0.97 }), g = door(ax.z), inn = near ? -H : H, face = (q: Stance): Stance => (ahead ? q : { ...q, z: -q.z, yaw: Math.PI - q.yaw }), V = (v: [number, number][]): [number, number][] => (ahead ? v : v.map(([x, z]) => [x, -z]));
        const legs: Leg[] = role === 'off' ? [{ from: -0.5, to: 0.28, st: work }, { from: L + 0.24, to: L + 0.98, st: done }] : [{ from: OFF + d * 0.5 - 0.02, to: OFF + d * 0.5 + 0.55, st: work }, { from: FITTED + 0.24, to: FITTED + 0.92, st: done }], z0 = g.z + (role === 'off' ? 0.9 : -0.9) * (rear ? -1 : 1);
        join(role, i, mx, !ahead, face(stand(g.x, z0, inn)), [{ from: t0 + 0.2, to: t1 + 0.35, st: wait, via: V(round) }, ...legs, { from: t2 + 0.3, to: t3 + 0.5, st: face(stand(g.x, z0, -inn)), via: V(back) }]);
      }
    }
    const S = side, out = S * (DOOR + 1.0), j = rnd() * 0.4, by = S * -H;
    join('jackF', -1, false, false, stand(out, 4.6, by), [{ from: -7.2 + j, to: -4.2, st: stand(0, 4.02, Math.PI, { w: 0.18, a: 0.10 }) }, { from: -0.05, to: 0.32, st: stand(0, 3.72, Math.PI, { w: 0.17, a: 0.16, h: 0.93 }) }, { from: DOWN + 0.08, to: GO + 0.18, st: stand(S * 1.62, 4.00, Math.PI + S * 0.45, { w: 0.18, a: 0.05 }), aside: true }, { from: GO + 2, to: GO + 4.8, st: stand(out, 4.6, -by) }]);
    join('jackR', -1, false, false, stand(out, -4.4, by), [{ from: -6.8 + j, to: -4.0, st: stand(S * 2.05, -4.25, -S * 0.5, { w: 0.18, a: 0.06 }) }, { from: -0.62, to: 0.26, st: stand(0, -3.60, 0, { w: 0.17, a: 0.16, h: 0.93 }) }, { from: DOWN + 0.05, to: DOWN + 0.55, st: stand(0, -4.00, 0, { w: 0.18, a: 0.08 }) }, { from: GO + 1.6, to: GO + 5, st: stand(out, -4.4, -by) }]);
    join('fuel', -1, S < 0, false, stand(DOOR + 1.0, -0.4, -H), [{ from: -6.2 + j, to: -4.0, st: stand(2.05, -0.46, -H, { a: 0.10, w: 0.17 }) }, { from: -0.05, to: 0.34, st: stand(1.12, -0.50, -H - 0.12, { a: -0.17, w: 0.17, h: 0.95 }) }, { from: FUEL_OFF + 0.16, to: FUEL_OFF + 0.72, st: stand(1.85, -0.44, -H, { a: 0.10, w: 0.17 }) }, { from: GO + 1.7, to: GO + 4.6, st: stand(DOOR + 1.0, -0.4, H) }]);
    join('hose', -1, S < 0, false, stand(DOOR + 1.0, -1.2, -H), [{ from: -6.0 + j, to: -4.2, st: stand(3.35, -0.75, -H, { a: 0.12, w: 0.17 }) }, { from: 0.0, to: 0.5, st: stand(2.75, -0.72, -H, { a: 0.12, w: 0.17 }) }, { from: FUEL_OFF + 0.2, to: FUEL_OFF + 0.8, st: stand(3.45, -0.75, -H, { a: 0.12, w: 0.17 }) }, { from: GO + 2.0, to: GO + 4.4, st: stand(DOOR + 1.0, -1.2, H) }]);
    join('sign', -1, S < 0, false, stand(DOOR + 1.0, 3.2, -H), [{ from: -7.4 + j, to: -4.8, st: stand(1.72, 3.08, -H - 0.06, { a: 0.09, w: 0.17 }) }, { from: GO + 0.25, to: GO + 0.95, st: stand(2.35, 3.05, -H + 0.3, { a: 0.05 }) }, { from: GO + 2.4, to: GO + 5, st: stand(DOOR + 1.0, 3.2, H) }]);
    join('watch', -1, S < 0, false, stand(DOOR + 1.0, 0.9, -H), [{ from: -6.4 + j, to: -4.2, st: stand(3.5, 0.75, -H, { w: 0.18 }) }, { from: GO + 2.6, to: GO + 5.2, st: stand(DOOR + 1.0, 0.9, H) }]);
    for (const mx of [false, true]) { const near = !mx === S > 0, k = near ? 1 : -1; join('nose', -1, mx, false, stand(k * (DOOR + 1.0), 5.4, k * -H), [{ from: -7 + j, to: -3.0, st: stand(2.15, 3.75, -2.2), via: near ? [] : [[-1.5, 5.4], [1.5, 5.0]] }, { from: 0.55, to: 1.35, st: stand(1.46, 2.50, -H, { h: 0.535, knee: 0 }) }, { from: NOSE_ON + 0.12, to: NOSE_ON + 1.0, st: stand(2.5, 3.3, -H, {}) }, { from: GO + 2.2, to: GO + 5.4, st: stand(k * (DOOR + 1.0), 5.4, k * H), via: near ? [] : [[1.5, 5.0], [-1.5, 5.4]] }]); }
  }

  private readonly play: Record<Role, (p: Person, g: Going, q: Pose) => void> = { gun: (p, g, q) => this.gun(p, g, q), off: (p, g, q) => this.off(p, g, q), on: (p, g, q) => this.on(p, g, q), jackF: (p, g, q) => this.jack(p, g, q, 0, 0.16, 0.78), jackR: (p, g, q) => this.jack(p, g, q, 1, 0.18, 0.78), fuel: (p, g, q) => this.fuel(p, g, q), hose: (p, g, q) => this.pay(p, g, q), sign: (p, g, q) => this.wave(p, g, q), watch: (p, g, q) => this.watch(p, g, q), nose: (p, g, q) => this.nose(p, g, q) };

  /** t: seconds on the clock of the stop (less than 0: until the car stands; past the end: since); z: where the car's middle is, from the box; fix: how long the repair takes. */
  update(t: number, z: number, fix: number, now: number): void {
    this.real = t; this.fix = fix; this.now = now; this.z = z; this.t = beat(t, fix); const T = this.t, w = this.car, up = (a: number): number => LIFT * ease(a, JACKED, T) * (1 - ease(DOWN, DOWN + 0.14, T)); w.front = up(0.2); w.rear = up(0.22); for (let i = 0; i < 4; i++) { w.bare[i] = T > LOOSE + this.late[i] + 0.03 && T < FITTED; const h = this.hubs[i], ax = AXLE[i >> 1], s = i % 2 ? -1 : 1; h.on = w.bare[i]; h.at = [s * ax.x, ax.r + (i > 1 ? w.rear : w.front), ax.z]; h.ahead = [s, 0, 0]; }
    for (const q of this.wings) q.on = false;
    for (const p of this.people) { p.shown = T > COME && T < LEAVE && (p.role !== 'nose' || fix > 0); if (p.shown) this.act(p); }
    this.lay();
  }
  private act(p: Person): void {
    const T = this.t, g = p.way.at(T), q = p.pose, up = p.rig.stand, breath = Math.sin(this.now * 1.9 + p.seed * 9), sway = Math.sin(this.now * 0.7 + p.seed * 17); q.hip = [g.x, up * g.h + g.bob + 0.002 * breath, g.z]; q.yaw = g.yaw; q.lean = 0.05 + g.moving * (0.05 + 0.13 * g.run); q.tilt = 0.02 * sway * (1 - g.moving); q.bend = 0.06 + 0.014 * breath + g.moving * 0.05; q.twist = Math.sin(g.beat * Math.PI) * 0.16 * g.moving; q.side = 0; q.feet = g.feet;
    // arms hang, or swing against the legs
    for (const e of [0, 1]) { const h = q.hands[e], s = (e ? -1 : 1) * Math.cos(g.beat * Math.PI); h.k = 0; h.close = 0.35 + 0.4 * g.run; h.rest = [0.10 + g.moving * s * (0.30 + 0.42 * g.run), 0.09 + 0.03 * g.run, 0.28 + g.moving * (0.22 + 1.05 * g.run)]; }
    const car: V3 = [0, 0.6, clamp(this.z, -60, 60) + (this.z < 0 ? 1.5 : 0)], mx = p.mx ? -1 : 1, mz = p.mz ? -1 : 1, look: V3 = [car[0] * mx, car[1], car[2] * mz]; q.look = T < -6 || T > GO + 2.6 ? null : look;
    this.play[p.role](p, g, q); let r = q; if (p.mx) r = mirror(r, 0); if (p.mz) r = mirror(r, 2); p.rig.solve(r); p.grip = [r.hands[0].close, r.hands[1].close]; p.on = true;
  }
  /** Hands on: from hanging to holding between two moments, and off again. */
  private hold(h: Hand, k: number, at: V3, thumb: V3, fingers: V3, elbow: V3, close = 1): void { h.k = clamp(k, 0, 1); h.at = at; h.thumb = thumb; h.fingers = fingers; h.elbow = elbow; h.close = mix(h.close, close, h.k); }
  /** From one hold to another without letting go. */
  private shift(h: Hand, b: Hand, k: number): void { if (k <= 0) return; h.k = mix(h.k, b.k, k); h.at = lerp3(h.at, b.at, k); h.thumb = unit(lerp3(h.thumb, b.thumb, k)); h.fingers = unit(lerp3(h.fingers, b.fingers, k)); h.elbow = lerp3(h.elbow, b.elbow, k); h.close = mix(h.close, b.close, k); }
  private out(t: Thing, p: Person, at: V3, ahead: V3, up: V3): void { const m = (v: V3): V3 => [p.mx ? -v[0] : v[0], v[1], p.mz ? -v[2] : v[2]]; t.at = m(at); t.ahead = m(unit(ahead)); t.up = m(unit(up)); t.on = true; }

  private gun(p: Person, g: Going, q: Pose): void {
    const T = this.t, i = p.corner, ax = AXLE[i >> 1], d = this.late[i], L = LOOSE + d, y = ax.r + (i > 1 ? this.car.rear : this.car.front), nut: V3 = [ax.x + 0.055, y, ax.z], down = key(T, [-2.5, 0], [-1.8, 1], [GO + 0.4, 1], [GO + 1, 0]);
    const on = ease(0.10, 0.34, T) * (1 - ease(L, L + 0.20, T)) + ease(FITTED - 0.10, FITTED + 0.10, T) * (1 - ease(TIGHT + d * 0.4, TIGHT + d * 0.4 + 0.22, T)), work = T > 0.36 && T < L ? 1 : T > FITTED + 0.12 && T < TIGHT + d * 0.4 ? 1 : 0, hit = work * Math.sin(this.now * 95 + i) * 0.0035; this.hum[i] = work;
    // the gun in both hands before the chest; held out to the nut; carried in one hand on the way
    const pull = 0.40, held: V3 = from(g, 0.02, mix(0.98, y + 0.10, down), 0.42), tip: V3 = lerp3(add(held, way(g, 0, 0, 0.22)), lerp3([nut[0] + pull, y + 0.05 - 0.05 * ease(0, 0.2, T), nut[2] - 0.04], [nut[0] + hit, nut[1] + hit * 0.6, nut[2]], clamp(on, 0, 1)), down), dir: V3 = unit(lerp3(way(g, 0.18, -0.35, -1), lerp3([1, -0.16, 0.14], [1, 0, 0], clamp(on, 0, 1)), down)), U: V3 = unit(add([0, 1, 0], dir, -dir[1])), side: V3 = cross(U, dir), at = (a: number, b: number, c: number): V3 => add(add(add(tip, dir, a), U, b), side, c), thanks = ease(TIGHT + 0.22 + d, TIGHT + 0.42 + d, T) * (1 - ease(GO + 0.1, GO + 0.5, T));
    q.lean += 0.10 * down; q.bend += (0.20 + 0.10 * on) * down; q.look = T > -1.2 && T < TIGHT + 0.2 ? nut : q.look; q.hip[0] -= 0.05 * on; q.twist -= 0.10 * on;
    this.hold(q.hands[1], 1, at(0.255, -0.085, 0), U, [-dir[0], -dir[1] - 0.12, -dir[2]], way(g, -0.35, -1, -0.35));
    const free = Math.max(1 - down, 0) * g.moving; this.hold(q.hands[0], (1 - free) * (1 - thanks), at(0.125, -0.026, 0.012), [-dir[0], -dir[1], -dir[2]], unit(add(add([0, 0, 0], side, -1), U, 0.55)), way(g, 0.55, -1, -0.15), 0.75); if (thanks > 0) q.hands[0].rest = lerp3(q.hands[0].rest, [2.75, 0.22, 0.30], thanks);
    this.out(this.guns[i], p, tip, dir, U);
  }
  /** Where a wheel is that somebody carries, and how it is turned. */
  private tyre(w: Wheel, p: Person, at: V3, axle: V3): void { this.out(w, p, at, axle, [0, 1, 0]); }
  /** Both palms on the tread at the angles l and r: 0 the side away from who stands ahead of the wheel, a quarter turn the top, half a turn the near side; the fingers across it. */
  private grab(q: Pose, g: Going, at: V3, axle: V3, r: number, k: number, l: number, rr: number): void {
    const a = unit(axle), b = unit(cross([0, 1, 0], a)); for (const e of [0, 1]) { const th = e ? rr : l, n: V3 = [b[0] * Math.cos(th), Math.sin(th), b[2] * Math.cos(th)], m: V3 = [-n[0], -n[1], -n[2]], f = unit(add([-a[0], -a[1], -a[2]], n, -0.08)); this.hold(q.hands[e], k, add(add(at, n, r + 0.012), a, 0.02), e ? cross(f, m) : cross(m, f), f, way(g, e ? -0.8 : 0.8, -0.55, -0.35), 0.22); }
  }
  private off(p: Person, g: Going, q: Pose): void {
    const T = this.t, i = p.corner, ax = AXLE[i >> 1], L = LOOSE + this.late[i], zz = ax.z * (p.mz ? -1 : 1), y = ax.r + (i > 1 ? this.car.rear : this.car.front), hub: V3 = [ax.x, y, zz], w = this.old[i], on = T > L + 0.03;
    const path = keys(T, [L + 0.03, hub], [L + 0.24, [ax.x + 0.33, y + 0.01, zz + 0.02]], [L + 0.62, [ax.x + 0.66, y + 0.06, zz + 0.46]], [L + 1.02, [ax.x + 0.88, ax.r, zz + 0.78]]), axle: V3 = keys(T, [L + 0.24, [1, 0, 0]], [L + 1.02, [0.86, 0, 0.5]]), take = ease(0.18, 0.46, T), go = ease(GO + 1.55, GO + 2.1, T), roll = from(g, 0.36, ax.r, 0.22), at = lerp3(path, roll, go), ax2 = lerp3(axle, way(g, 1, 0, 0), go), bow = take * (1 - ease(L + 0.95, L + 1.35, T)), ready = ease(-1.6, -0.9, T) * (1 - take);
    q.lean += 0.16 * bow + 0.05 * ready; q.bend += 0.52 * bow + 0.22 * ready; q.hip[1] -= 0.05 * bow; q.look = T > 0 && T < L + 0.9 ? at : q.look; const pull = ease(L, L + 0.14, T) * (1 - ease(L + 0.2, L + 0.5, T)); q.hip[0] += 0.07 * pull; q.lean -= 0.10 * pull;
    for (const h of q.hands) h.rest = lerp3(h.rest, [0.75, 0.10, 0.85], ready); this.grab(q, g, at, ax2, ax.r, take, 2.95, 1.2); q.hands[1].k *= 1 - ease(L + 0.95, L + 1.35, T);
    // then one hand on the top of it
    const rests = ease(L + 0.95, L + 1.45, T); if (rests > 0) { const a = unit(ax2), f = unit([-a[0], -0.1, -a[2]]), h = hand(); this.hold(h, 1, [at[0], at[1] + ax.r + 0.012, at[2]], cross([0, -1, 0], f), f, [0.6, -0.5, 0.6], 0.2); this.shift(q.hands[0], h, rests); q.bend += 0.08 * rests; }
    if (on) { this.tyre(w, p, at, ax2); w.spin = go > 0 ? -(p.mx !== p.mz ? -1 : 1) * Math.hypot(g.x - ax.x, g.z - zz) / ax.r : w.spin; } else w.on = false;
  }
  private on(p: Person, g: Going, q: Pose): void {
    const T = this.t, i = p.corner, ax = AXLE[i >> 1], d = this.late[i], O = OFF + d * 0.5, zz = ax.z * (p.mz ? -1 : 1), y = ax.r + (i > 1 ? this.car.rear : this.car.front), w = this.fresh[i], hub: V3 = [ax.x, y, zz];
    // carried before the body, then held ready low beside the car, in front of the hub, and home
    const carry = from(g, 0, 0.80, 0.44), wait: V3 = [ax.x + 0.86, ax.r + 0.05, zz + 0.76], path = T < O ? lerp3(carry, wait, ease(-3.2, -2.5, T)) : keys(T, [O, wait], [O + 0.50, [ax.x + 0.31, y + 0.012, zz + 0.03]], [FITTED - 0.22, [ax.x + 0.27, y, zz]], [FITTED, hub]), axle: V3 = T < O ? lerp3(way(g, 0, 0, -1), [0.80, 0, 0.6], ease(-3.2, -2.5, T)) : keys(T, [O, [0.80, 0, 0.6]], [O + 0.48, [1, 0, 0]]), k = 1 - ease(FITTED + 0.16, FITTED + 0.42, T), run = 1 - ease(-3.4, -2.6, T);
    q.lean += k * (1 - run) * 0.16 - run * 0.03; q.bend += k * (1 - run) * (0.50 + 0.06 * ease(O, O + 0.4, T)); q.hip[1] -= 0.05 * k * (1 - run); q.look = T > O - 0.4 && T < FITTED + 0.3 ? [ax.x + 0.2, y, zz] : q.look; q.hip[0] -= 0.06 * ease(FITTED - 0.25, FITTED, T) * k;
    // on the way it is held by both sides before the body; at the car one hand is over the top
    const high = ease(O - 0.1, O + 0.45, T); this.grab(q, g, path, axle, ax.r, k, mix(Math.PI + 0.1, 2.95, high), mix(-0.1, 1.2, high));
    if (T < FITTED) this.tyre(w, p, path, axle); else w.on = false;
  }
  private jack(p: Person, g: Going, q: Pose, n: 0 | 1, inn: number, reach: number): void {
    // the jack in the frame of who holds it: wheels on the ground, a tongue under the car, a long arm up to the bar
    const T = this.t, j = this.jacks[n], down = ease(inn, JACKED, T) * (1 - ease(DOWN, DOWN + 0.16, T)), walk = g.moving, arm = mix(mix(1.02, 0.60, down), 1.12, walk), foot = from(g, 0, 0.09, reach), L = 0.92, bar = from(g, 0, 0.09 + Math.sin(arm) * L, reach - Math.cos(arm) * L); this.out(j, p, foot, way(g, 0, 0, 1), [0, 1, 0]); j.arm = arm; const far = Math.hypot(bar[0] - g.x, bar[2] - g.z);
    q.lean += 0.10 + 0.20 * down; q.bend += 0.16 + 0.42 * down; q.hip[1] -= 0.10 * down; const press = ease(inn, inn + 0.08, T) * (1 - ease(inn + 0.1, JACKED + 0.1, T)); q.hip[1] -= 0.03 * press; q.look = T > -0.3 && T < DOWN + 0.2 ? from(g, 0, 0.2, reach + 0.4) : q.look; void far;
    for (const e of [0, 1]) { const s = e ? -1 : 1; this.hold(q.hands[e], 1, add(bar, way(g, s * 0.17, 0, 0)), way(g, -s, 0, 0), way(g, 0, -0.75, 0.75), way(g, s * 0.7, -1, -0.5)); }
  }
  private fuel(p: Person, g: Going, q: Pose): void {
    const T = this.t, inn = ease(0.12, FUEL_ON, T) * (1 - ease(FUEL_OFF, FUEL_OFF + 0.24, T)), dir: V3 = unit(lerp3(way(g, 0.10, 0.22, -1), [0.92, 0.42, -0.02], inn)), tip = lerp3(from(g, 0.02, 1.02, 0.62), FILL, inn), U = unit(add([0, 1, 0], dir, -dir[1])), side = cross(U, dir), at = (a: number, b: number, c: number): V3 => add(add(add(tip, dir, a), U, b), side, c); this.out(this.nozzle, p, tip, dir, U);
    q.lean += 0.04 + 0.12 * inn; q.bend += 0.12 + 0.30 * inn; q.look = T > -0.4 && T < FUEL_OFF + 0.2 ? add(tip, dir, 0.1) : q.look; const flow = T > FUEL_ON && T < FUEL_OFF ? Math.sin(this.now * 23) * 0.0015 : 0; q.hip[1] += flow; const elbow = way(g, 0, -1, -0.25);
    this.hold(q.hands[1], 1, at(0.44, 0.105, 0), [-dir[0], -dir[1], -dir[2]], unit(add(side, U, -0.6)), add(elbow, way(g, -0.8, 0, 0))); this.hold(q.hands[0], 1, at(0.20, 0.02, -0.115), add(U, dir, -0.2), unit(add(side, dir, -0.35)), add(elbow, way(g, 0.8, 0, 0)));
  }
  private hoseEnd(e: number, g: Going): V3 { return e ? from(g, -0.16, 1.00, 0.18) : from(g, 0.12, 0.98, 0.52); }
  private pay(p: Person, g: Going, q: Pose): void { q.lean -= 0.02; q.bend += 0.10; const T = this.t; for (const e of [0, 1]) this.hold(q.hands[e], 1, this.hoseEnd(e, g), way(g, e ? 0.5 : -0.25, 0.05, 1), way(g, e ? 0.75 : -0.8, 0.35, 0.3), way(g, e ? -1 : 1, -0.8, -0.3), 0.7); if (T > -0.3 && T < GO) q.look = this.nozzle.on ? [this.nozzle.at[0] * (p.mx ? -1 : 1), this.nozzle.at[1], this.nozzle.at[2]] : q.look; }
  private wave(p: Person, g: Going, q: Pose): void {
    // the sign before the driver's eyes; turned over and swept up when everybody is done
    const T = this.t, s = this.sign, out = ease(-4.9, -4.2, T) * (1 - ease(GO - 0.06, GO + 0.24, T)), a = mix(mix(1.22, 1.50, ease(GO + 1.2, GO + 2.4, T)), 0.03, out), piv = from(g, -0.02, 1.16, 0.36), d = unit(add([0, Math.sin(a), 0], way(g, 0, 0, 1), Math.cos(a))), along = (k: number): V3 => add(piv, d, k); s.go = ease(GO - 0.42, GO - 0.2, T); this.out(s, p, along(1.42), d, way(g, -1, 0, 0)); q.look = T > -3 && T < GO + 0.1 ? [0, 0.75, 0.2 + clamp(this.z, -40, 0)] : q.look; q.lean -= 0.02; q.twist += 0.16;
    this.hold(q.hands[0], 1, along(0.20), d, way(g, -0.75, 0.55, 0.25), way(g, 0.8, -1, 0)); this.hold(q.hands[1], 1, along(-0.22), d, way(g, 0.85, 0.25, 0.3), way(g, -0.8, -0.9, -0.5));
  }
  private watch(p: Person, g: Going, q: Pose): void { const at = from(g, -0.33, 0.76 + g.bob, 0.06 + 0.10 * Math.sin(g.beat * Math.PI) * g.moving); this.hold(q.hands[1], 1, at, way(g, 0, 0, 1), [0, -1, 0], way(g, -0.4, 0, -1)); q.side -= 0.04; this.out(this.bottle, p, at, way(g, 0, 0, 1), [0, 1, 0]); }
  /** Fits a new half of the front wing, brought from the garage in both hands; with the wing whole, works at the suspension. */
  private nose(p: Person, g: Going, q: Pose): void {
    if (this.gone & (p.mx ? 2 : 1)) { this.fit(p, g, q); return; }
    const T = this.t, m = mending(this.real, this.fix), at = ease(0.95, 1.35, T) * (1 - ease(NOSE_ON + 0.02, NOSE_ON + 0.22, T)), a = this.now * 2.3 + p.seed * 7, busy = m > 0 && m < 1 ? 1 : 0, k = (e: number): V3 => [0.74 + 0.10 * Math.sin(a + e * 2.1) * busy, 0.27 + 0.06 * Math.sin(a * 1.7 + e) * busy, 2.52 + (e ? -0.17 : 0.14) + 0.07 * Math.cos(a * 0.8 + e) * busy]; q.lean += 0.20 * at; q.bend += 0.42 * at; q.look = at > 0.4 ? [0.7, 0.2, 2.5] : q.look;
    for (const e of [0, 1]) this.hold(q.hands[e], at, k(e), [0, 0.9, e ? 0.4 : -0.4], [-1, -0.35, 0], [0.3, -0.7, e ? -0.8 : 0.8], 0.6);
  }
  private fit(p: Person, g: Going, q: Pose): void {
    const T = this.t, m = mending(this.real, this.fix), low = ease(0.7, 1.45, T), s = ease(0.70, 0.93, m), at = 1 - ease(NOSE_ON + 0.02, NOSE_ON + 0.24, T), turn = wrap(g.yaw) * (1 - low), sn = Math.sin(turn), cs = Math.cos(turn), jig = Math.sin(this.now * 9 + p.seed * 7) * 0.006 * ease(0.6, 0.7, m) * (1 - ease(0.93, 0.98, m));
    const c = lerp3(from(g, 0, 0.97 + g.bob, 0.47), [WING_AT[0] + 0.36 * (1 - s) + jig, WING_AT[1] + 0.13 * (1 - s) + this.car.front, WING_AT[2]], low), grab = (e: number): V3 => { const l = mix(e ? -0.37 : 0.37, 0.37, low), y = mix(e ? -0.05 : -0.02, e ? 0.10 : 0.06, low), f = mix(e ? 0.13 : -0.10, e ? -0.25 : 0.05, low); return [c[0] + cs * l + sn * f, c[1] + y, c[2] - sn * l + cs * f]; };
    q.lean += 0.17 * low * at; q.bend += (0.05 + 0.36 * low) * at; if (T > COME + 1 && at > 0.5) q.look = low > 0.3 ? c : q.look;
    for (const e of [0, 1]) { const o = e ? -1 : 1; this.hold(q.hands[e], at, grab(e), lerp3(way(g, o, 0.15, 0), [0, 0.9, e ? 0.4 : -0.4], low), lerp3(way(g, 0, 0.1, 1), [-1, -0.2, 0], low), way(g, 0.35 * o, -0.8, -0.35), 0.7); }
    if (m < 1) this.out(this.wings[p.mx ? 1 : 0], p, c, [sn, 0, cs], [0, 1, 0]);
  }
  /** The fuel hose: from the nozzle over the ground to the hands of the second man and into the garage. */
  private lay(): void {
    const h = this.hose; h.length = 0; const f = this.people.find((p) => p.role === 'hose'); if (!f?.shown || !this.nozzle.on) return; const s = this.side, g = f.way.at(this.t), n = this.nozzle, end = add(n.at, n.ahead, 0.60), m = (v: V3): V3 => [v[0] * s, v[1], v[2]], a = m(this.hoseEnd(0, g)), b = m(this.hoseEnd(1, g)), slack = clamp((a[0] - end[0]) * s, 0.3, 2.2); h.push(end, add(end, n.ahead, 0.22), [mix(end[0], a[0], 0.55), 0.62 - 0.22 * (1 - slack / 2.2), mix(end[2], a[2], 0.5)], a, b, [b[0] + s * 0.55, 0.40, b[2] - 0.15], [b[0] + s * 1.15, 0.045, b[2] - 0.5], [mix(b[0], s * DOOR, 0.7), 0.045, b[2] - 0.9], [s * (DOOR + 0.6), 0.045, -1.5]);
  }
}
