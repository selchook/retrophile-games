// The courses: closed loops round a middle island, described by a radius and a few harmonics, so a
// loop never crosses itself. Everything on the water is placed in course coordinates: `s` metres along
// the centre line and `d` metres to the right of it. Each sport puts its own things on its loop:
//   - race: arches about every quarter, ramps on the straightest stretches, boost arrows between them;
//   - wake: life rings, ramps and buoys met along the run (laid over the whole run's length);
//   - sail: a rounded triangle with the wind chosen so that every leg can be sailed;
//   - slalom: pairs of buoys, alternately right and left of the line.
import { EVENTS, HARBOURS, RACE_LAPS, SAIL_LAPS, clamp, lerp, seeded, wrapPi, type EventKind, type HarbourId } from './defs';

export interface CourseDef {
  /** Mean radius. */
  r: number;
  /** Stretch along x and z. */
  sx: number;
  sz: number;
  /** [waves round the loop, depth, phase]. */
  h: [number, number, number][];
  /** Half the width of the marked water. */
  half: number;
  laps: number;
  seed: number;
  ramps?: number;
}

export const COURSES: Record<HarbourId, Record<EventKind, CourseDef>> = {
  sunny: {
    race: { r: 84, sx: 1.12, sz: 0.9, h: [[2, 0.2, 0.4], [3, 0.15, 1.1]], half: 11.5, laps: RACE_LAPS, seed: 11, ramps: 3 },
    wake: { r: 104, sx: 1.1, sz: 0.95, h: [[2, 0.12, 0.2], [3, 0.1, 0.8]], half: 13, laps: 2, seed: 21 },
    sail: { r: 74, sx: 1, sz: 1, h: [[3, 0.13, 0.3]], half: 17, laps: SAIL_LAPS, seed: 31 },
    slalom: { r: 124, sx: 1.1, sz: 0.92, h: [[2, 0.14, 1.2], [3, 0.12, 0.2]], half: 14, laps: 1, seed: 41 },
  },
  port: {
    race: { r: 86, sx: 1.05, sz: 0.98, h: [[2, 0.1, 1.9], [3, 0.2, 0.2], [4, 0.05, 1]], half: 11, laps: RACE_LAPS, seed: 12, ramps: 4 },
    wake: { r: 104, sx: 1, sz: 1, h: [[3, 0.14, 1.9], [2, 0.06, 1]], half: 13, laps: 2, seed: 22 },
    sail: { r: 76, sx: 1, sz: 1, h: [[3, 0.135, 1.7]], half: 16, laps: SAIL_LAPS, seed: 32 },
    slalom: { r: 126, sx: 0.95, sz: 1.08, h: [[3, 0.13, 1.2], [4, 0.06, 0.4]], half: 14, laps: 1, seed: 42 },
  },
  fjord: {
    race: { r: 90, sx: 1.18, sz: 0.88, h: [[2, 0.12, 1], [3, 0.1, 2.4], [4, 0.1, 0.5]], half: 10.5, laps: RACE_LAPS, seed: 13, ramps: 4 },
    wake: { r: 104, sx: 1.12, sz: 0.94, h: [[2, 0.12, 2.6], [4, 0.06, 0]], half: 13, laps: 2, seed: 23 },
    sail: { r: 78, sx: 1, sz: 1, h: [[3, 0.13, 3.1], [2, 0.05, 0]], half: 15, laps: SAIL_LAPS, seed: 33 },
    slalom: { r: 128, sx: 1.1, sz: 0.92, h: [[2, 0.1, 0.3], [4, 0.09, 1.9]], half: 14, laps: 1, seed: 43 },
  },
};

export interface Ramp { s: number; d: number; wide: boolean }
export interface Pad { s: number; d: number }
export interface SlalomGate { s: number; d: number; gap: number }
export type WakeItem =
  | { k: 'ring'; at: number; d: number; y: number }
  | { k: 'ramp'; at: number; d: number }
  | { k: 'buoy'; at: number; d: number };
export interface Gust { x: number; z: number; r: number }
export interface Spot { i: number; s: number; d: number }
/** Something hard on the water, as a circle: an edge float, a slalom buoy or part of an arch's leg. `id` counts within its kind. */
export interface Solid { x: number; z: number; r: number; k: 'float' | 'buoy' | 'leg'; id: number }
export interface Pose { x: number; z: number; h: number; k: number }

const STEP = 2;
/** The floats of the marked edge: one of each side every so many metres, this far past the edge. */
export const FLOAT = { step: 8.5, out: 1, r: 0.55 };
/** An arch's legs at the waterline: where they begin and end in the model, and half their depth as drawn. */
const LEG = { a: 1.94, b: 2.79, z: 1.44 };
/** How wide an arch is drawn: its legs stand just outside the marked water. */
export const archScale = (half: number): number => (half + 0.9) / LEG.a;
export const BUOY_OUT = 0.5;
/** The ramp as it stands on the water (the kit's ramp, scaled). */
export const RAMP = { w: 6, l: 7.2, h: 2.1 };
export const RAMP_WIDE_W = 10.2;

export class Course {
  readonly len: number;
  readonly n: number;
  readonly half: number;
  readonly laps: number;
  readonly total: number;
  readonly ramps: Ramp[] = [];
  readonly pads: Pad[] = [];
  readonly gates: SlalomGate[] = [];
  readonly items: WakeItem[] = [];
  readonly arches: number[] = [];
  /** What a boat can run into (craft.ts). The wakeboard's buoys are the rider's own business (wake.ts). */
  readonly solids: Solid[] = [];
  /** Sailing: where the wind blows from, as a heading. */
  wind = 0;
  readonly gusts: Gust[] = [];
  private px: Float32Array;
  private pz: Float32Array;
  private hd: Float32Array;
  private kk: Float32Array;
  private step: number;

  constructor(readonly harbour: HarbourId, readonly kind: EventKind) {
    const def = COURSES[harbour][kind];
    this.half = def.half;
    this.laps = def.laps;
    // the loop, finely sampled, then walked at even steps
    const M = 1440, fx: number[] = [], fz: number[] = [], acc = [0];
    for (let i = 0; i <= M; i++) {
      const a = (i / M) * Math.PI * 2;
      let r = def.r;
      for (const [k, d, p] of def.h) r += def.r * d * Math.cos(k * a + p);
      fx.push(Math.sin(a) * r * def.sx);
      fz.push(Math.cos(a) * r * def.sz);
      if (i) acc.push(acc[i - 1] + Math.hypot(fx[i] - fx[i - 1], fz[i] - fz[i - 1]));
    }
    this.len = acc[M];
    this.total = this.len * this.laps;
    this.n = Math.round(this.len / STEP);
    this.step = this.len / this.n;
    this.px = new Float32Array(this.n); this.pz = new Float32Array(this.n);
    this.hd = new Float32Array(this.n); this.kk = new Float32Array(this.n);
    for (let i = 0, j = 0; i < this.n; i++) {
      const s = i * this.step;
      while (acc[j + 1] < s) j++;
      const k = (s - acc[j]) / (acc[j + 1] - acc[j]);
      this.px[i] = lerp(fx[j], fx[j + 1], k);
      this.pz[i] = lerp(fz[j], fz[j + 1], k);
    }
    // the start line goes on the straightest stretch
    this.roll(this.straightest());
    for (let i = 0; i < this.n; i++) {
      const a = (i + 1) % this.n, b = (i - 1 + this.n) % this.n;
      this.hd[i] = Math.atan2(this.px[a] - this.px[b], this.pz[a] - this.pz[b]);
    }
    for (let i = 0; i < this.n; i++) {
      const a = (i + 2) % this.n, b = (i - 2 + this.n) % this.n;
      this.kk[i] = wrapPi(this.hd[a] - this.hd[b]) / (4 * this.step);
    }
    const rnd = seeded(def.seed * 7919);
    if (kind === 'race') this.layRace(def, rnd);
    else if (kind === 'slalom') this.laySlalom(rnd);
    else if (kind === 'sail') this.laySail(rnd);
    else this.layWake(rnd, HARBOURS.findIndex((x) => x.id === harbour));
    this.laySolids();
  }

  private straightest(): number {
    const turn = (i: number): number => {
      const q = (k: number): number => ((i + k) % this.n + this.n) % this.n;
      const h = (k: number): number => Math.atan2(this.px[q(k + 1)] - this.px[q(k)], this.pz[q(k + 1)] - this.pz[q(k)]);
      let sum = 0;
      for (let k = -8; k < 16; k += 4) sum += Math.abs(wrapPi(h(k + 4) - h(k)));
      return sum;
    };
    let best = 0, bv = Infinity;
    for (let i = 0; i < this.n; i++) { const v = turn(i); if (v < bv) { bv = v; best = i; } }
    return best;
  }

  private roll(by: number): void {
    const x = this.px.slice(), z = this.pz.slice();
    for (let i = 0; i < this.n; i++) { this.px[i] = x[(i + by) % this.n]; this.pz[i] = z[(i + by) % this.n]; }
  }

  // ---------------------------------------------------------------- reading the line

  wrap(s: number): number { return ((s % this.len) + this.len) % this.len; }

  /** The shortest way from a to b along the loop (signed). */
  delta(a: number, b: number): number {
    let v = this.wrap(b - a);
    if (v > this.len / 2) v -= this.len;
    return v;
  }

  /** The centre line at s: position, heading and curvature (positive turns left). */
  at(s: number, out: Pose = { x: 0, z: 0, h: 0, k: 0 }): Pose {
    const f = this.wrap(s) / this.step, i = Math.floor(f) % this.n, j = (i + 1) % this.n, k = f - Math.floor(f);
    out.x = lerp(this.px[i], this.px[j], k);
    out.z = lerp(this.pz[i], this.pz[j], k);
    out.h = this.hd[i] + wrapPi(this.hd[j] - this.hd[i]) * k;
    out.k = lerp(this.kk[i], this.kk[j], k);
    return out;
  }

  /** A point beside the line: d metres to the right of s. */
  point(s: number, d: number, out: Pose = { x: 0, z: 0, h: 0, k: 0 }): Pose {
    this.at(s, out);
    out.x -= Math.cos(out.h) * d;
    out.z += Math.sin(out.h) * d;
    return out;
  }

  /** Where (x, z) is on the course. `hint` is the last sample index (-1 searches the whole loop). */
  project(x: number, z: number, hint = -1): Spot {
    let best = 0, bd = Infinity;
    const n = this.n;
    const from = hint < 0 ? 0 : hint - 14, to = hint < 0 ? n - 1 : hint + 14;
    for (let q = from; q <= to; q++) {
      const i = (q + n) % n, dx = x - this.px[i], dz = z - this.pz[i], v = dx * dx + dz * dz;
      if (v < bd) { bd = v; best = i; }
    }
    const h = this.hd[best], dx = x - this.px[best], dz = z - this.pz[best];
    const along = dx * Math.sin(h) + dz * Math.cos(h);
    return { i: best, s: this.wrap(best * this.step + along), d: -dx * Math.cos(h) + dz * Math.sin(h) };
  }

  /** Distance from a point to the centre line. */
  dist(x: number, z: number): number {
    let v = Infinity;
    for (let i = 0; i < this.n; i += 2) v = Math.min(v, (x - this.px[i]) ** 2 + (z - this.pz[i]) ** 2);
    return Math.sqrt(v);
  }

  /** The loop's outline, for the map. */
  outline(every = 4): { x: number; z: number }[] {
    const out = [];
    for (let i = 0; i < this.n; i += every) out.push({ x: this.px[i], z: this.pz[i] });
    return out;
  }

  /** The tightest turn, as a radius. */
  get minRadius(): number { return 1 / Math.max(...Array.from(this.kk, Math.abs)); }

  /** Floats per side of the marked edge. */
  get floats(): number { return Math.floor(this.len / FLOAT.step); }

  private laySolids(): void {
    const put = (s: number, d: number, r: number, k: Solid['k'], id: number): void => { const p = this.point(s, d); this.solids.push({ x: p.x, z: p.z, r, k, id }); };
    const n = this.floats, w = archScale(this.half);
    for (let i = 0; i < n; i++) for (const side of [-1, 1]) put((i / n) * this.len, side * (this.half + FLOAT.out), FLOAT.r, 'float', i * 2 + (side > 0 ? 1 : 0));
    this.gates.forEach((q, i) => { for (const side of [-1, 1]) put(q.s, q.d + side * (q.gap + BUOY_OUT), 0.62, 'buoy', i * 2 + (side > 0 ? 1 : 0)); });
    const from = LEG.a * w + LEG.z, to = LEG.b * w - LEG.z;
    this.arches.forEach((s, i) => { for (const side of [-1, 1]) for (const k of [0, 0.5, 1]) put(s, side * lerp(from, to, k), LEG.z, 'leg', i); });
  }

  private bend(s: number, before: number, after: number): number {
    let v = 0;
    for (let k = -before; k <= after; k += 4) v += Math.abs(this.at(s + k).k);
    return v;
  }

  // ---------------------------------------------------------------- what each sport lays on it

  private layRace(def: CourseDef, rnd: () => number): void {
    // the start arch, and one near every quarter where the water before it is straightest (their legs are solid)
    this.arches.push(0);
    for (let i = 1; i < 4; i++) {
      let best = 0, bv = Infinity;
      for (let o = -36; o <= 36; o += 4) { const s = (i / 4) * this.len + o, v = this.bend(s, 44, 4) + Math.abs(o) * 0.0004; if (v < bv) { bv = v; best = s; } }
      this.arches.push(best);
    }
    // ramps: the straightest places, well apart from each other, the arches and the start
    const spots: { s: number; v: number }[] = [];
    for (let s = 50; s < this.len - 40; s += 6) {
      if (this.arches.some((a) => Math.abs(this.delta(a, s)) < 24)) continue;
      spots.push({ s, v: this.bend(s, 20, 36) });
    }
    spots.sort((a, b) => a.v - b.v);
    for (const p of spots) {
      if (this.ramps.length >= (def.ramps ?? 3)) break;
      if (this.ramps.some((r) => Math.abs(this.delta(r.s, p.s)) < 74)) continue;
      const i = this.ramps.length;
      this.ramps.push({ s: p.s, d: i === 0 ? 0 : (i % 2 ? -1 : 1) * this.half * 0.42, wide: i === 0 });
    }
    // boost arrows, on the side away from the nearest ramp
    for (let s = 34; s < this.len - 20; s += 44 + rnd() * 16) {
      if (this.ramps.some((r) => { const v = this.delta(r.s, s); return v > -14 && v < 34; })) continue;
      if (this.arches.some((a) => Math.abs(this.delta(a, s)) < 9)) continue;
      const k = this.at(s).k;
      const side = Math.abs(k) > 0.006 ? Math.sign(k) * (rnd() < 0.6 ? -1 : 1) : rnd() < 0.5 ? -1 : 1;
      this.pads.push({ s, d: side * this.half * (0.3 + rnd() * 0.38) });
    }
  }

  private laySlalom(rnd: () => number): void {
    this.arches.push(0);
    let side = rnd() < 0.5 ? 1 : -1;
    const hard = HARBOURS.findIndex((x) => x.id === this.harbour);
    for (let s = 46; s < this.len - 34; s += 27 + rnd() * 6) {
      this.gates.push({ s, d: side * (4.2 + rnd() * 2.6 + hard * 0.5), gap: 4.4 - hard * 0.25 });
      side = -side;
    }
  }

  private laySail(rnd: () => number): void {
    this.arches.push(0);
    // the wind that sails the loop fastest: no leg points into it
    let best = Infinity;
    for (let a = 0; a < 72; a++) {
      const w = (a / 72) * Math.PI * 2 - Math.PI;
      let time = 0;
      for (let i = 0; i < this.n; i += 3) { const o = Math.abs(wrapPi(this.hd[i] - w)); time += 1 / polar(o, (o * 180) / Math.PI > SPIN_FROM); }
      if (time < best) { best = time; this.wind = w; }
    }
    for (let i = 0; i < 6; i++) {
      const p = this.point(((i + 0.5) / 6) * this.len + rnd() * 20, (rnd() - 0.5) * this.half * 1.2);
      this.gusts.push({ x: p.x, z: p.z, r: 9 + rnd() * 5 });
    }
  }

  private layWake(rnd: () => number, hard: number): void {
    this.arches.push(0);
    let at = 78, last = '';
    while (at < this.total - 70) {
      const roll = rnd();
      let kind = roll < 0.36 ? 'ring' : roll < 0.68 ? 'ramp' : 'buoy';
      if (kind === last && kind !== 'ring') kind = 'ring';
      last = kind;
      const side = rnd() < 0.5 ? -1 : 1;
      if (kind === 'ring') {
        const d0 = side * (3 + rnd() * 4), d1 = -side * (2 + rnd() * 5);
        for (let i = 0; i < 6; i++) this.items.push({ k: 'ring', at: at + i * 5, d: lerp(d0, d1, i / 5), y: 0.75 });
        at += 58;
      } else if (kind === 'ramp') {
        const d = side * (5 + rnd() * 1.8);
        this.items.push({ k: 'ramp', at, d });
        for (let i = 0; i < 4; i++) this.items.push({ k: 'ring', at: at + 9 + i * 4.6, d, y: [3.4, 4.2, 4.1, 3.1][i] });
        at += 62;
      } else {
        const m = 2 + Math.min(2, hard) + (rnd() < 0.4 ? 1 : 0);
        for (let i = 0; i < m; i++) this.items.push({ k: 'buoy', at: at + i * 15, d: (i % 2 ? -side : side) * (3.4 + rnd() * 3) });
        at += m * 15 + 34;
      }
    }
    this.items.sort((a, b) => a.at - b.at);
  }
}

/**
 * A sail's push for an angle off the wind (0: straight into it, PI: straight downwind). Across the
 * wind is quickest. Straight into it a boat only creeps, so zigzagging at 45 degrees beats the
 * straight line there; the big spinnaker adds a lot downwind and drags once the wind comes from
 * ahead of the beam.
 */
export function polar(a: number, spin: boolean): number {
  const deg = (a * 180) / Math.PI;
  const main = deg < 20 ? 0.42 : deg < 46 ? lerp(0.42, 0.84, (deg - 20) / 26) : deg < 90 ? lerp(0.84, 1, (deg - 46) / 44) : deg < 125 ? 1 : lerp(1, 0.78, clamp((deg - 125) / 55, 0, 1));
  if (!spin) return main;
  const lift = deg < 80 ? -0.34 : deg < SPIN_FROM ? lerp(-0.34, 0.1, (deg - 80) / (SPIN_FROM - 80)) : deg < 140 ? lerp(0.1, 0.36, (deg - SPIN_FROM) / (140 - SPIN_FROM)) : 0.36;
  return Math.max(0.12, main + lift);
}
/** The spinnaker helps from this many degrees off the wind. */
export const SPIN_FROM = 102;

const cache = new Map<string, Course>();
export function course(h: HarbourId, k: EventKind): Course {
  const key = h + k;
  let c = cache.get(key);
  if (!c) { c = new Course(h, k); cache.set(key, c); }
  return c;
}
export const allCourses = (): Course[] => HARBOURS.flatMap((h) => EVENTS.map((e) => course(h.id, e)));
