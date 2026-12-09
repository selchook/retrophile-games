// The laser biathlon's model, free of Phaser and three.js (the event, its autopilot, the venue and
// the headless tuning runs in tune.ts share it):
// - the course: a stadium with the shooting range (ten lanes, the mats, the target line), a lap
//   round it (a climb on the east side, a rolling crest behind the targets, a descent on the
//   west side), the penalty loop beside the range and the finish lane in front of the stands;
//   every way through it is a smooth path sampled every half metre, its heights from the terrain
//   (`rangeH`) the venue is built from;
// - the skating stride: LEFT and RIGHT in turn, each push best when the glide of the last one has
//   run its course (a shorter rhythm uphill); the tuck on the descents;
// - the heart rate: quick pushes and climbs raise it, the tuck and the range calm it; in the red
//   the pushes lose power, and at the range a high heart rate shakes the sight;
// - the sight: a slow sway (bigger standing than prone, bigger with the heart rate), a jolt on
//   every heartbeat, steadied for a few seconds by holding the breath.
// Distances in metres, speeds in m/s, the heart rate in beats per minute.
import { G } from './physics';

export type P2 = [number, number];

// ================================================================== the course

/** Ten lanes along x, the mats (their middle) and the target line (the plates' face) along z. */
export const LANES = 10;
export const LANE_GAP = 2.7;
export const laneX = (i: number): number => (i - (LANES - 1) / 2) * LANE_GAP;
export const MAT_Z = 6.2;
export const TARGET_Z = -20;
/** Height of the plates' middle above the snow. */
export const PLATE_Y = 0.85;
/** The corridor behind the mats: in at E (west), out at X (east); the start gate on it. */
export const CORRIDOR_Z = 12.5;
export const E: P2 = [-22, CORRIDOR_Z];
export const X: P2 = [22, CORRIDOR_Z];
export const START: P2 = [0, CORRIDOR_Z];
/** The finish line across the finish lane (x) and the lane's line (z). */
export const FINISH_X = -10;
export const FINISH_Z = 30.5;
/** The lane this screen's athlete shoots in: solo lane 5 (index 4); online the seats take 5 and 6. */
export const PLAYER_LANE = 4;

/** The lap from X round the stadium back to E (east side up, the crest behind the targets, west side down). */
const LAP: P2[] = [
  [29, 12.8], [37, 10.6], [42.5, 4.5], [44.5, -5], [44.8, -17], [43.5, -28.5], [38.5, -37.5], [29, -43], [15, -45], [0, -44],
  [-15, -45], [-29, -43], [-38.5, -37.5], [-43.5, -28.5], [-44.8, -17], [-44.5, -5], [-42.5, 4.5], [-37, 10.6], [-29, 12.8],
];
/** One penalty loop from X back to X's side (an oval east of the range). */
const PEN: P2[] = [[27.5, 11], [32.5, 7], [34.2, 0.5], [32.5, -5.5], [27.5, -8], [22.5, -5.5], [20.8, 0.5], [21.6, 6.5], [24.5, 10.8]];
/** The finish lane: from X up round the penalty loop and west in front of the stands, then the run-out. */
const FIN: P2[] = [[29, 13.6], [36, 17.5], [39, 23.5], [35, 28.8], [26, 30.5], [12, FINISH_Z], [-2, FINISH_Z], [-16, FINISH_Z], [-30, 30.2], [-40, 29.4], [-47, 27.2]];

/** Into lane i from E: along the corridor, a right turn, the skis stopping on the mat. */
function laneIn(i: number): P2[] {
  const lx = laneX(i);
  return [[lx - 4.6, CORRIDOR_Z], [lx - 1.7, 11.2], [lx - 0.25, 8.8], [lx, MAT_Z + 0.3]];
}

/** Out of lane i: a turn to the east, back onto the corridor, on to X. */
function laneOut(i: number): P2[] {
  const lx = laneX(i);
  const pts: P2[] = [[lx, MAT_Z + 0.3], [lx + 1.2, 8.4], [lx + 4.2, 11.6], [lx + 8.2, CORRIDOR_Z]];
  return pts.filter((p) => p[0] < X[0] - 2.5).concat([X]);
}

const sm = (e0: number, e1: number, v: number): number => {
  const k = Math.max(0, Math.min(1, (v - e0) / (e1 - e0)));
  return k * k * (3 - 2 * k);
};

/**
 * The natural ground (no trail cut into it): the flat stadium (the range, the corridor, the
 * finish lane, the stands), its slopes up to the lap on three sides, the crest behind the targets
 * rolling along x, and the valley's sides rising beyond.
 */
export function rangeH(x: number, z: number): number {
  const ax = Math.abs(x);
  const flat = (1 - sm(34, 41, ax)) * (1 - sm(-25, -33, z));
  const rise = 6.5 * sm(7, -30, z) + 1.4 * Math.sin(x / 11 + 0.7) * sm(-32, -42, z) + 2.5 * sm(-52, -75, z);
  const out = Math.max(0, ax - 52) * 0.2 + Math.max(0, -z - 56) * 0.22 + Math.max(0, z - 50) * 0.16;
  const far = (Math.sin(x / 37) * Math.cos(z / 29) + 1) * 1.5 * sm(60, 110, Math.hypot(x, z));
  return rise * (1 - flat) + out + far;
}

/** A path through the course: positions, headings and heights every STEP metres. */
export class Path {
  static readonly STEP = 0.5;
  readonly x: Float64Array;
  readonly z: Float64Array;
  readonly y: Float64Array;
  readonly a: Float64Array;
  readonly len: number;
  /** Arc length of the control points (where each one is reached), for marks along the way. */
  readonly marks: number[];

  constructor(pts: P2[], height: (x: number, z: number) => number = rangeH) {
    // a Catmull–Rom curve through the points (the ends doubled), sampled densely, then resampled
    const dense: P2[] = [];
    const markIdx: number[] = [];
    const q = [pts[0], ...pts, pts[pts.length - 1]];
    for (let i = 1; i < q.length - 2; i++) {
      const [p0, p1, p2, p3] = [q[i - 1], q[i], q[i + 1], q[i + 2]];
      markIdx.push(dense.length);
      const n = Math.max(4, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 0.25));
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        dense.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    markIdx.push(dense.length);
    dense.push(pts[pts.length - 1]);
    const cum = [0];
    for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
    this.len = cum[cum.length - 1];
    this.marks = markIdx.map((i) => cum[i]);
    const n = Math.max(2, Math.ceil(this.len / Path.STEP) + 1);
    this.x = new Float64Array(n);
    this.z = new Float64Array(n);
    this.y = new Float64Array(n);
    this.a = new Float64Array(n);
    let j = 0;
    for (let k = 0; k < n; k++) {
      const s = Math.min(this.len, k * Path.STEP);
      while (j < cum.length - 2 && cum[j + 1] < s) j++;
      const f = cum[j + 1] > cum[j] ? (s - cum[j]) / (cum[j + 1] - cum[j]) : 0;
      this.x[k] = dense[j][0] + (dense[j + 1][0] - dense[j][0]) * f;
      this.z[k] = dense[j][1] + (dense[j + 1][1] - dense[j][1]) * f;
      this.y[k] = height(this.x[k], this.z[k]);
    }
    for (let k = 0; k < n; k++) {
      const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1);
      this.a[k] = Math.atan2(this.z[b] - this.z[a], this.x[b] - this.x[a]);
    }
  }

  private idx(s: number): { i: number; f: number } {
    const v = Math.max(0, Math.min(this.x.length - 1.0001, s / Path.STEP));
    const i = Math.floor(v);
    return { i, f: v - i };
  }

  /** The point s metres along: x, z, the height, the heading (radians; travel (cos a, sin a) in x/z) and the slope (rise per metre). */
  at(s: number): { x: number; z: number; y: number; a: number; slope: number } {
    const { i, f } = this.idx(s);
    const j = Math.min(this.x.length - 1, i + 1);
    let da = this.a[j] - this.a[i];
    if (da > Math.PI) da -= Math.PI * 2;
    if (da < -Math.PI) da += Math.PI * 2;
    return {
      x: this.x[i] + (this.x[j] - this.x[i]) * f,
      z: this.z[i] + (this.z[j] - this.z[i]) * f,
      y: this.y[i] + (this.y[j] - this.y[i]) * f,
      a: this.a[i] + da * f,
      slope: this.slope(s),
    };
  }

  /** Rise per metre round s (over ±2 m, so the stride reads a climb and not the sampling). */
  slope(s: number): number {
    const a = Math.max(0, s - 2), b = Math.min(this.len, s + 2);
    if (b - a < 0.5) return 0;
    const ia = this.idx(a), ib = this.idx(b);
    const ya = this.y[ia.i] + (this.y[Math.min(this.y.length - 1, ia.i + 1)] - this.y[ia.i]) * ia.f;
    const yb = this.y[ib.i] + (this.y[Math.min(this.y.length - 1, ib.i + 1)] - this.y[ib.i]) * ib.f;
    return (yb - ya) / (b - a);
  }
}

/** Joins point lists, dropping a point that repeats the one before it. */
function join(...parts: P2[][]): P2[] {
  const out: P2[] = [];
  for (const p of parts.flat()) {
    const l = out[out.length - 1];
    if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > 1.2) out.push(p);
  }
  return out;
}

/** The lap itself (X round to E), for the venue's trail. */
export const lapPoints = (): P2[] => join([X], LAP, [E]);
export const penaltyPoints = (): P2[] => join([X], PEN, [[27.5, 11]]);
export const finishPoints = (): P2[] => join([X], FIN);

export type LegKind = 'start' | 'middle' | 'finish';

/** One leg of the race as a path, where its penalty loops lie along it and where the finish line is. */
export interface Leg {
  kind: LegKind;
  path: Path;
  /** Each penalty loop as [from, to] metres along the path. */
  pens: [number, number][];
  /** Metres to the finish line (the last leg; the others end on the mat at their length). */
  finish: number;
}

const PEN_LEN = new Path(PEN, () => 0).len;
/** The penalty loop's far point: the path passes it once in the middle of every loop. */
const PEN_MID: P2 = [27.5, -8];

/**
 * One leg of the race: from the start gate (or out of lane `lane` after a bout, then `pens`
 * penalty loops) round the lap into the lane's mat, or (the last leg) along the finish lane over
 * the line and on along the run-out. `height` is the snow as the venue draws it.
 */
export function legPath(kind: LegKind, lane: number, pens = 0, height: (x: number, z: number) => number = rangeH): Leg {
  const parts: P2[][] = [];
  if (kind === 'start') parts.push([START, X]);
  else parts.push(laneOut(lane));
  for (let k = 0; k < pens; k++) parts.push(PEN);
  if (kind === 'finish') parts.push(FIN);
  else parts.push(LAP, [E], laneIn(lane));
  const path = new Path(join(...parts), height);
  // the loops: centred on each pass of the far point
  const loops: [number, number][] = [];
  let near = false, best = Infinity, at = 0;
  for (let k = 0; k < path.x.length && loops.length < pens; k++) {
    const d = Math.hypot(path.x[k] - PEN_MID[0], path.z[k] - PEN_MID[1]);
    if (d < 3) { near = true; if (d < best) { best = d; at = k * Path.STEP; } }
    else if (near) {
      loops.push([Math.max(0, at - PEN_LEN / 2), at + PEN_LEN / 2]);
      near = false;
      best = Infinity;
    }
  }
  let finish = path.len;
  if (kind === 'finish') {
    for (let k = 1; k < path.x.length; k++) {
      if (path.z[k] > FINISH_Z - 4 && path.x[k - 1] > FINISH_X && path.x[k] <= FINISH_X) {
        const f = (path.x[k - 1] - FINISH_X) / (path.x[k - 1] - path.x[k]);
        finish = (k - 1 + f) * Path.STEP;
        break;
      }
    }
  }
  return { kind, path, pens: loops, finish };
}

// ================================================================== skiing

export interface XcTune {
  /** A push's speed gain at a standstill, the speed it fades to nothing at. */
  push: number;
  vTop: number;
  /** Snow friction (m/s²) and air drag (per m/s, squared), and the tuck's drag. */
  friction: number;
  drag: number;
  tuckDrag: number;
  /** The glide between pushes (s): on the flat and on a steep climb (a quicker rhythm). */
  glide: number;
  glideUp: number;
  /** The heart rate: resting, the red line, how fast it climbs and falls (per second, as a share of the gap). */
  hrRest: number;
  hrRed: number;
  hrUp: number;
  hrDown: number;
  /** The sight's sway (m) prone and standing, the discs' hit radius prone and standing. */
  sway: [number, number];
  hit: [number, number];
  /** How long the breath can be held (s). */
  breath: number;
}

export const XC_TUNE: { normal: XcTune; easy: XcTune } = {
  normal: {
    push: 3.6, vTop: 19, friction: 0.3, drag: 0.012, tuckDrag: 0.0055, glide: 0.5, glideUp: 0.38,
    hrRest: 72, hrRed: 184, hrUp: 0.24, hrDown: 0.16, sway: [0.032, 0.075], hit: [0.048, 0.079], breath: 3.5,
  },
  easy: {
    push: 3.8, vTop: 19.5, friction: 0.28, drag: 0.0115, tuckDrag: 0.0053, glide: 0.5, glideUp: 0.4,
    hrRest: 72, hrRed: 190, hrUp: 0.2, hrDown: 0.2, sway: [0.024, 0.056], hit: [0.056, 0.089], breath: 4.5,
  },
};

/** The discs on a plate: their x (m) from its middle. */
export const DISC_X = [-0.4, -0.2, 0, 0.2, 0.4];
/** The discs' drawn radius (prone: the smaller prone target; standing: the full disc). */
export const DISC_R: [number, number] = [0.045, 0.075];

export interface Xc {
  /** Metres along the leg's path, speed. */
  s: number;
  v: number;
  /** Heart rate. */
  hr: number;
  /** Seconds since the last push, and the side it was (−1 left, 1 right, 0 none yet). */
  since: number;
  side: number;
  /** Push times of the last seconds (the cadence the heart rate follows). */
  pushes: number[];
  clock: number;
}

export const newXc = (hr = 92): Xc => ({ s: 0, v: 0, hr, since: 9, side: 0, pushes: [], clock: 0 });

/** The glide a push is best timed to at this slope. */
export function glideFor(tn: XcTune, slope: number): number {
  const up = Math.max(0, Math.min(1, slope / 0.15));
  return tn.glide + (tn.glideUp - tn.glide) * up;
}

/**
 * A push with `side` (−1 / 1). Returns its quality: 1 on the rhythm, less early or late, a stab
 * when far too early, little when pushed with the same side again.
 */
export function xcPush(k: Xc, tn: XcTune, side: number, slope: number): number {
  const T = glideFor(tn, slope);
  const r = k.since / T;
  let q: number;
  // on the rhythm (±15 %) a full push; early ones lose fast (mashing gets nowhere), late ones less
  if (k.side === 0) q = 0.9;
  else if (r < 0.85) q = Math.max(0.15, 1 - (0.85 - r) * 2.2);
  else if (r > 1.15) q = Math.max(0.55, 1 - (r - 1.15) * 0.8);
  else q = 1;
  if (side === k.side) q *= 0.3;
  // a climb takes the push's power; the red zone takes more
  const climb = 1 - 2.6 * Math.max(0, Math.min(0.2, slope));
  const red = k.hr > tn.hrRed ? 0.7 : 1;
  k.v += tn.push * q * climb * red * Math.max(0, 1 - k.v / tn.vTop) + (k.v < 1 ? 0.6 * q : 0);
  k.side = side;
  k.since = 0;
  k.pushes.push(k.clock);
  return q;
}

/** One step: gravity on the slope, friction and drag (the tuck: less drag), the heart rate. */
export function xcStep(k: Xc, tn: XcTune, slope: number, tuck: boolean, dt: number, maxV = Infinity): void {
  k.clock += dt;
  k.since += dt;
  const th = Math.atan(slope);
  const a = -G * Math.sin(th) - Math.sign(k.v) * (tn.friction + (tuck ? tn.tuckDrag : tn.drag) * k.v * k.v);
  k.v = Math.max(0, Math.min(maxV, k.v + a * dt));
  k.s += k.v * dt;
  while (k.pushes.length && k.pushes[0] < k.clock - 2.5) k.pushes.shift();
  k.hr += (hrTarget(k, tn, slope, tuck) - k.hr) * Math.min(1, (hrTarget(k, tn, slope, tuck) > k.hr ? tn.hrUp : tn.hrDown) * dt);
}

/** Where the heart rate is heading: the cadence of the last seconds and the climb; the tuck rests. */
export function hrTarget(k: Xc, tn: XcTune, slope: number, tuck: boolean): number {
  const rate = k.pushes.length / 2.5;
  if (tuck && rate < 0.5) return tn.hrRest + 30;
  return Math.min(205, tn.hrRest + 42 * rate + 140 * Math.max(0, slope) + (k.v > 3 ? 10 : 0));
}

/** At the range: the heart rate settles towards rest. */
export function hrRest(k: Xc, tn: XcTune, dt: number): void {
  k.hr += (tn.hrRest + 18 - k.hr) * Math.min(1, 0.11 * dt);
}

// ================================================================== the sight

/**
 * The sight's offset from the aim (m on the plate, x right, y up) at time t: a slow sway whose size
 * grows with the heart rate (bigger standing), a little kick on every heartbeat, and the breath
 * (0..1, 1 held: a steadier sight; `strain` > 0 after holding too long: shakier).
 */
export function sway(tn: XcTune, standing: boolean, hr: number, t: number, held: number, strain: number, seed = 0): { x: number; y: number; amp: number } {
  const hrK = Math.max(0, Math.min(1.25, (hr - 80) / 100));
  const amp = tn.sway[standing ? 1 : 0] * (0.35 + 1.05 * hrK) * (1 - 0.58 * held) * (1 + 0.9 * strain);
  const x = Math.sin(1.25 * t + seed) * 0.72 + Math.sin(2.7 * t + 1.3 + seed * 2) * 0.28;
  const y = Math.sin(1.05 * t + 2.1 + seed) * 0.6 + Math.sin(2.3 * t + 0.4 + seed * 3) * 0.4;
  // the pulse: a small upward kick on every beat, fading fast
  const beat = 60 / Math.max(50, hr);
  const ph = (t % beat) / beat;
  const kick = Math.exp(-ph * 9) * amp * 0.45 * (1 - 0.5 * held);
  return { x: x * amp, y: y * amp * 0.8 + kick, amp };
}

/** Which disc a shot at (x, y) on the plate hits (index), or −1. */
export function discHit(x: number, y: number, radius: number): number {
  for (let k = 0; k < DISC_X.length; k++) if (Math.hypot(x - DISC_X[k], y) <= radius) return k;
  return -1;
}
