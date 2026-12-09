// The five events' physics, free of Phaser and three.js so the events, the autopilot and the
// headless tuning runs (tune.ts) share one model:
// - the 500 m oval (the path of a lane, the bends) and the skater's glide and stroke impulses,
// - the two ski-jump hills (K 90 and K 120: in-run, table, landing hill) and the flight,
// - the two bobsleigh chutes (centrelines of straights and banked curves, a braking run-out),
// - the two giant-slalom courses (gates, a winding piste, pitches of their own) and the carving,
// - the snowboard halfpipe (its cross-section, the ride from wall to wall, pumping, airs, spins).
// Distances in metres, speeds in m/s, angles in radians.

export const G = 9.81;
const D2R = Math.PI / 180;

// ================================================================== 500 m speed skating

/** Middle radius of the bends and half-length of the straights. */
export const OVAL_R = 29;
export const OVAL_HALF = 55;
/** Lane centres off the middle line: inner lane inside, outer lane outside. */
export const LANE_OFF = [-2, 2];
export const SKATE_LEN = 500;
/** Where the race starts on the home straight (x), and the bends along the race path. */
const START_X = -45;
const SEG_A = OVAL_HALF - START_X;
const BEND = Math.PI * OVAL_R;
export const BENDS: [number, number][] = [[SEG_A, SEG_A + BEND], [SEG_A + BEND + 2 * OVAL_HALF, SEG_A + 2 * BEND + 2 * OVAL_HALF]];
/** The finish line's x on the home straight. */
export const FINISH_X = -OVAL_HALF + (SKATE_LEN - BENDS[1][1]);
export const START_LINE_X = START_X;

/** One lap of the oval's middle line. */
export const OVAL_LAP = 4 * OVAL_HALF + 2 * Math.PI * OVAL_R;

export const inBend = (s: number): boolean => {
  if (s >= SKATE_LEN) s = SEG_A + ((s - SEG_A) % OVAL_LAP);
  return BENDS.some(([a, b]) => s > a && s < b);
};

/**
 * A point of the race path `s` metres from the start, `off` metres outward of the middle line:
 * its x, z, the heading (radians; travel direction (cos a, sin a) in x/z) and the outward normal.
 */
export function ovalAt(s: number, off = 0): { x: number; z: number; a: number; nx: number; nz: number } {
  const R = OVAL_R;
  // past the finish the skaters coast on round the oval in their lanes: the path wraps every lap
  // (the first lap starts at the start line, so the race path itself never wraps before 500 m)
  if (s >= SKATE_LEN) s = SEG_A + ((s - SEG_A) % OVAL_LAP);
  if (s < SEG_A) return { x: START_X + s, z: R + off, a: 0, nx: 0, nz: 1 };
  s -= SEG_A;
  if (s < BEND) {
    const phi = Math.PI / 2 - s / R;
    const nx = Math.cos(phi), nz = Math.sin(phi);
    return { x: OVAL_HALF + nx * (R + off), z: nz * (R + off), a: phi - Math.PI / 2, nx, nz };
  }
  s -= BEND;
  if (s < 2 * OVAL_HALF) return { x: OVAL_HALF - s, z: -R - off, a: -Math.PI, nx: 0, nz: -1 };
  s -= 2 * OVAL_HALF;
  if (s < BEND) {
    const phi = -Math.PI / 2 - s / R;
    const nx = Math.cos(phi), nz = Math.sin(phi);
    return { x: -OVAL_HALF + nx * (R + off), z: nz * (R + off), a: phi - Math.PI / 2, nx, nz };
  }
  s -= BEND;
  return { x: -OVAL_HALF + s, z: R + off, a: -2 * Math.PI, nx: 0, nz: 1 };
}

export interface SkateTune {
  /** Stroke impulse (m/s at a standstill), the speed it fades out at, glide drag and ice friction. */
  impulse: number;
  vTop: number;
  drag: number;
  friction: number;
  /** Beat (s) of the start steps, the straights and the crossovers in the bends. */
  beatStart: number;
  beatStraight: number;
  beatBend: number;
  /** Timing windows (s) either side of the beat: perfect, good, ok. */
  windows: [number, number, number];
}

export const SKATE_TUNE: { normal: SkateTune; easy: SkateTune } = {
  normal: { impulse: 5.2, vTop: 19, drag: 0.0105, friction: 0.12, beatStart: 0.34, beatStraight: 0.58, beatBend: 0.44, windows: [0.055, 0.11, 0.17] },
  easy: { impulse: 5.2, vTop: 19, drag: 0.0105, friction: 0.12, beatStart: 0.4, beatStraight: 0.62, beatBend: 0.5, windows: [0.085, 0.16, 0.24] },
};

/** Start steps before the long glide strokes. */
export const START_STEPS = 5;
/** Push quality per judgement. */
export const STROKE_Q = { perfect: 1, good: 0.8, ok: 0.55, early: 0.06 } as const;
export type Judge = 'perfect' | 'good' | 'ok' | 'miss' | 'early';

/** The speed a stroke adds: `q` its quality, `k` the phase (start steps and crossovers push less). */
export function strokeGain(tn: SkateTune, v: number, q: number, k: number): number {
  return q * tn.impulse * k * Math.max(0, 1 - v / tn.vTop);
}

/** Glide: the speed lost in `dt` (air and ice; leaning out of a bend costs more). */
export function glideLoss(tn: SkateTune, v: number, dt: number, wide: boolean): number {
  return (tn.drag * v * v + tn.friction + (wide ? 1.8 : 0)) * dt;
}

/** Judges a press `off` seconds from the beat (negative: early). */
export function judge(tn: SkateTune, off: number): Judge {
  const a = Math.abs(off), [p, g, o] = tn.windows;
  if (a <= p) return 'perfect';
  if (a <= g) return 'good';
  if (a <= o) return 'ok';
  return off < 0 ? 'early' : 'miss';
}

// ================================================================== ski jump

export interface HillSpec {
  /** In-run length from the gate to the curve into the table, its slope (deg); the table (m, deg). */
  inrunLen: number;
  inrunAngle: number;
  tableLen: number;
  tableAngle: number;
  /** K-point and hill size (m along the landing hill), metres a point (2 normal hill, 1.8 large). */
  K: number;
  HS: number;
  perMetre: number;
  /** The landing hill starts this far below the lip; its steepest slope (deg); where it reaches it,
   *  where it starts to ease off and where the outrun is flat. */
  knollDrop: number;
  maxAngle: number;
  rise: number;
  steepTo: number;
  end: number;
  /** In-run speed of the hill against the normal hill's (the tuning's vCrouch / vStand). */
  speedK: number;
}

const HILL_DX = 0.25;

/** One ski-jump hill: the in-run down to the lip (x = 0, y = 0) and the landing hill beyond it. */
export class Hill {
  readonly lip: number;
  readonly inrunAngle: number;
  readonly tableAngle: number;
  readonly K: number;
  readonly HS: number;
  readonly end: number;
  readonly perMetre: number;
  readonly speedK: number;
  private ys: Float32Array;
  private ss: Float32Array;
  private n: number;

  constructor(readonly spec: HillSpec) {
    this.inrunAngle = spec.inrunAngle * D2R;
    this.tableAngle = spec.tableAngle * D2R;
    this.lip = spec.inrunLen + spec.tableLen;
    this.K = spec.K;
    this.HS = spec.HS;
    this.end = spec.end;
    this.perMetre = spec.perMetre;
    this.speedK = spec.speedK;
    this.n = Math.ceil((spec.end + 20) / HILL_DX);
    this.ys = new Float32Array(this.n + 1);
    this.ss = new Float32Array(this.n + 1);
    for (let i = 1; i <= this.n; i++) {
      const a = this.alpha((i - 0.5) * HILL_DX);
      this.ys[i] = this.ys[i - 1] - Math.tan(a) * HILL_DX;
      this.ss[i] = this.ss[i - 1] + HILL_DX / Math.cos(a);
    }
  }

  /** Slope of the landing hill at x (radians, down positive). */
  alpha(x: number): number {
    const p = this.spec, m = p.maxAngle * D2R;
    if (x <= 0) return 0;
    if (x < p.rise) return m * Math.sin((x / p.rise) * (Math.PI / 2));
    if (x < p.steepTo) return m;
    if (x < p.end) return m * Math.cos(((x - p.steepTo) / (p.end - p.steepTo)) * (Math.PI / 2));
    return 0;
  }

  private lerp(arr: Float32Array, x: number): number {
    const f = Math.max(0, Math.min(this.n, x / HILL_DX));
    const i = Math.floor(f), k = f - i;
    return i >= this.n ? arr[this.n] : arr[i] * (1 - k) + arr[i + 1] * k;
  }

  /** Height of the landing hill under x (beyond the lip). */
  y(x: number): number {
    if (x <= 0) return -this.spec.knollDrop;
    if (x > this.end + 20) return this.ys[this.n] - this.spec.knollDrop;
    return this.lerp(this.ys, x) - this.spec.knollDrop;
  }

  /** Distance along the landing hill from the lip's foot to x: the jump's length. */
  s(x: number): number {
    return x <= 0 ? 0 : this.lerp(this.ss, Math.min(x, this.end + 20));
  }

  /** The x where the landing hill is d metres long. */
  xAt(d: number): number {
    let x = 0;
    while (this.s(x) < d && x < this.end) x += 0.25;
    return x;
  }

  /** A point of the in-run, `d` metres from the gate (the lip is at d = lip). */
  inrunAt(d: number): { x: number; y: number; a: number } {
    const p = this.spec, ta = this.tableAngle;
    if (d >= p.inrunLen) {
      const r = d - this.lip;
      return { x: r * Math.cos(ta), y: r * Math.sin(ta), a: ta };
    }
    const r = d - p.inrunLen;
    const tx = -p.tableLen * Math.cos(ta), ty = p.tableLen * Math.sin(-ta);
    return { x: tx + r * Math.cos(this.inrunAngle), y: ty - r * Math.sin(this.inrunAngle), a: -this.inrunAngle };
  }

  /** Distance points: 60 at the K-point, `perMetre` a metre either side. */
  distancePoints(d: number): number {
    return Math.max(0, 60 + (d - this.K) * this.perMetre);
  }
}

/** The normal hill (jump 1, the pine valley) and the large hill (jump 2, the lake valley). */
export const HILLS: Hill[] = [
  new Hill({ inrunLen: 88, inrunAngle: 35, tableLen: 7, tableAngle: -10.5, K: 90, HS: 104, perMetre: 2, knollDrop: 2.4, maxAngle: 36, rise: 40, steepTo: 100, end: 150, speedK: 1 }),
  new Hill({ inrunLen: 98, inrunAngle: 36, tableLen: 7, tableAngle: -11, K: 120, HS: 137, perMetre: 1.8, knollDrop: 3.0, maxAngle: 37, rise: 46, steepTo: 132, end: 190, speedK: 1.08 }),
];

export interface JumpTune {
  /** In-run speed limits (crouched, standing) on the normal hill in m/s. */
  vCrouch: number;
  vStand: number;
  /** Take-off windows (s from the lip, either side): perfect, good, ok. */
  takeoff: [number, number, number];
  /** Wind gusts on the balance and how fast the balance falls away on its own. */
  gust: number;
  drift: number;
  /** How fast the arrows correct the balance. */
  correct: number;
  /** Telemark windows (s before touch-down): perfect from / to, good to. */
  telemark: [number, number, number];
}

export const JUMP_TUNE: { normal: JumpTune; easy: JumpTune } = {
  normal: { vCrouch: 26.5, vStand: 24.8, takeoff: [0.05, 0.1, 0.18], gust: 1.25, drift: 1.35, correct: 2.4, telemark: [0.05, 0.4, 0.65] },
  easy: { vCrouch: 26.8, vStand: 25.6, takeoff: [0.08, 0.15, 0.26], gust: 0.75, drift: 0.9, correct: 2.8, telemark: [0.03, 0.55, 0.85] },
};

const KD = 0.0022, KL = 0.0035, PUSH = 3.2;

export interface Flight {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** The flight's start at the lip: speed, the take-off quality 0..1 (the push). */
export function takeOff(hill: Hill, v: number, q: number): Flight {
  return { x: 0, y: 0, vx: v * Math.cos(hill.tableAngle), vy: v * Math.sin(hill.tableAngle) + PUSH * q };
}

/** One step of the flight; `bal` −1..1 (0 = perfect), lift falls away as the balance goes. */
export function flyStep(f: Flight, bal: number, dt: number): void {
  const v = Math.hypot(f.vx, f.vy);
  const lift = Math.max(0, 1 - 0.7 * Math.abs(bal));
  const ax = -KD * v * f.vx - KL * lift * v * f.vy;
  const ay = -G - KD * v * f.vy + KL * lift * v * f.vx;
  f.vx += ax * dt;
  f.vy += ay * dt;
  f.x += f.vx * dt;
  f.y += f.vy * dt;
}

/**
 * Five judges: 20 each, less the flight's wobble and the landing's faults, a little spread
 * between judges; the highest and lowest are dropped, the other three count (max 60).
 */
export function stylePoints(wobble: number, landing: 'telemark' | 'good' | 'flat' | 'fall', rand: () => number): number[] {
  const land = landing === 'telemark' ? 0 : landing === 'good' ? 1 : landing === 'flat' ? 2.5 : 9;
  return [0, 1, 2, 3, 4].map(() => Math.max(0, Math.round((20 - wobble * 7 - land - rand() * 1.0) * 2) / 2));
}

export function styleSum(judges: number[]): number {
  const s = [...judges].sort((a, b) => a - b);
  return s[1] + s[2] + s[3];
}

// ================================================================== bobsleigh

export interface ChuteSeg {
  len: number;
  /** Total heading change over the segment (radians, + to the left). */
  turn: number;
  /** Descent in degrees (negative climbs: the braking run-out). */
  slope: number;
}

const C = (len: number, deg: number, slope: number): ChuteSeg => ({ len, turn: deg * D2R, slope });

export interface ChutePoint {
  x: number;
  y: number;
  z: number;
  /** Heading (direction (cos a, sin a) in x/z) and curvature (1/m, + left). */
  a: number;
  k: number;
  slope: number;
}

/** How far up the outer wall a curve throws the sled at speed v (−1..1 across, + left). */
const BANK = 0.065;
export function bankLine(k: number, v: number): number {
  return -Math.sign(k) * BANK * v * v * Math.abs(k);
}

/** Half the chute's floor width (m). */
export const CHUTE_HALF = 1.45;
/** The push zone: the sled must be boarded before this many metres. */
export const PUSH_ZONE = 42;
/** The drawn line stays a hand's width under the wall. */
const LINE_CAP = 1.05;

export interface BobTune {
  /** Lateral spring towards the bank line, damping, steering force. */
  stiff: number;
  damp: number;
  steer: number;
  /** Speed kept on a wall hit, the push's top speed and its useful tap rate. */
  hitKeep: number;
  pushTop: number;
  useful: number;
  /** Speed lost for being off the line (per m/s² per unit²). */
  offLine: number;
}

export const BOB_TUNE: { normal: BobTune; easy: BobTune } = {
  normal: { stiff: 3.2, damp: 1.3, steer: 5.0, hitKeep: 0.93, pushTop: 9.6, useful: 6.0, offLine: 0.55 },
  easy: { stiff: 3.2, damp: 1.7, steer: 5.4, hitKeep: 0.96, pushTop: 9.6, useful: 4.8, offLine: 0.3 },
};

export interface Sled {
  s: number;
  v: number;
  u: number;
  uv: number;
}

const BOB_DRAG = 0.0011, BOB_FRICTION = 0.12;
const CHUTE_STEP = 1;

/**
 * A bobsleigh chute: the centreline sampled every metre from the start, the finish (`len`) and the
 * braking run-out beyond it (`total`), the wall heights, the drawn line and the reference speed
 * (a good run's, measured once by a headless run so the line fits each chute).
 */
export class Track {
  readonly pts: ChutePoint[] = [];
  readonly len: number;
  readonly total: number;
  /** Where the braking stops the sled, metres from the start (in the run-out, well short of its end). */
  readonly stopAt: number;
  private wallL: Float32Array;
  private wallR: Float32Array;
  private ref: Float32Array;
  private lineU: Float32Array;

  constructor(readonly segs: ChuteSeg[], runOut: number) {
    let x = 0, y = 0, z = 0, a = 0;
    for (const seg of segs) {
      const kmax = (seg.turn * Math.PI) / (2 * seg.len);
      for (let s = 0; s < seg.len; s += CHUTE_STEP) {
        const k = kmax * Math.sin((Math.PI * (s + 0.5)) / seg.len);
        this.pts.push({ x, y, z, a, k, slope: seg.slope * D2R });
        // left turns decrease the heading (as on the oval: (cos a, sin a), z towards the camera)
        a -= k * CHUTE_STEP;
        x += Math.cos(a) * Math.cos(seg.slope * D2R) * CHUTE_STEP;
        z += Math.sin(a) * Math.cos(seg.slope * D2R) * CHUTE_STEP;
        y -= Math.sin(seg.slope * D2R) * CHUTE_STEP;
      }
    }
    this.pts.push({ x, y, z, a, k: 0, slope: 0 });
    this.total = segs.reduce((s, g) => s + g.len, 0);
    this.len = this.total - runOut;
    this.stopAt = this.total - 14;
    const N = this.pts.length;
    // the walls stand taller on a curve's outside, and they rise early and fall late (the tallest
    // wall within 25 m), so a curve never ends under a sled still high on its wall
    this.wallL = new Float32Array(N);
    this.wallR = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      let l = 1, r = 1;
      for (let j = Math.max(0, i - 25); j < Math.min(N, i + 26); j++) {
        const k = this.pts[j].k, extra = Math.min(0.75, Math.abs(k) * 20);
        if (k > 0) r = Math.max(r, 1 + extra);
        else if (k < 0) l = Math.max(l, 1 + extra);
      }
      this.wallL[i] = l;
      this.wallR[i] = r;
    }
    // the reference speed: first a rough guess, then twice a bot's run on the line it gives
    this.ref = new Float32Array(N);
    this.lineU = new Float32Array(N);
    for (let i = 0; i < N; i++) this.ref[i] = Math.min(26, 10 + Math.sqrt(Math.max(0, i - 40)) * 0.9);
    for (let pass = 0; pass < 2; pass++) {
      this.computeLine();
      const v = this.botRun();
      for (let i = 0; i < N; i++) this.ref[i] = v[i] || this.ref[i];
    }
    this.computeLine();
  }

  private computeLine(): void {
    for (let i = 0; i < this.pts.length; i++) {
      const l = 0.5 * bankLine(this.pts[i].k, this.ref[i]);
      this.lineU[i] = Math.max(-LINE_CAP, Math.min(LINE_CAP, l));
    }
  }

  /** The speed of a clean bot run at every metre (for the reference speed). */
  private botRun(): Float32Array {
    const tn = BOB_TUNE.normal, b: Sled = { s: 0, v: 0, u: 0, uv: 0 }, out = new Float32Array(this.pts.length);
    const dt = 1 / 60;
    let tt = 0;
    while (b.s < this.len && tt < 120) {
      const i = Math.min(out.length - 1, Math.round(b.s));
      if (b.s < PUSH_ZONE - 6) {
        b.v += (Math.max(0, tn.pushTop - b.v) * 1.7 + G * Math.sin(this.at(b.s).slope) - 0.3) * dt;
        b.s += b.v * dt;
      } else {
        const line = this.line(b.s + b.v * 0.25);
        const steer = Math.max(-1, Math.min(1, (line - b.u) * 2.2 - b.uv * 0.6));
        bobStep(b, this, tn, Math.abs(steer) > 0.25 ? Math.sign(steer) : 0, dt, 0);
      }
      out[i] = b.v;
      tt += dt;
    }
    for (let i = 1; i < out.length; i++) if (!out[i]) out[i] = out[i - 1];
    return out;
  }

  /** The centreline at s (interpolated). */
  at(s: number): ChutePoint {
    const f = Math.max(0, Math.min(this.pts.length - 1.001, s / CHUTE_STEP));
    const i = Math.floor(f), k = f - i;
    const p = this.pts[i], q = this.pts[i + 1];
    return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, z: p.z + (q.z - p.z) * k, a: p.a + (q.a - p.a) * k, k: p.k + (q.k - p.k) * k, slope: p.slope + (q.slope - p.slope) * k };
  }

  /** Highest the sled may ride on each side at s. */
  wallLimit(s: number): { left: number; right: number } {
    const i = Math.max(0, Math.min(this.pts.length - 1, Math.round(s / CHUTE_STEP)));
    return { left: this.wallL[i], right: this.wallR[i] };
  }

  /** The line the sled should hold at s (half the reference speed's bank line). */
  line(s: number): number {
    if (s >= this.len) return 0;
    const i = Math.max(0, Math.min(this.pts.length - 1, Math.round(s / CHUTE_STEP)));
    return this.lineU[i];
  }

  refSpeed(s: number): number {
    return this.ref[Math.max(0, Math.min(this.pts.length - 1, Math.round(s)))];
  }
}

/**
 * The two chutes. Run 1: 630 m through the pines, curves of 50–180° with straights between.
 * Run 2: 820 m down the lake side, steeper and twistier: an S-combination, a long banked
 * hairpin, a steep drop and a double S near the end. Both end in a climbing run-out.
 */
export const TRACKS: Track[] = [
  new Track([
    C(60, 0, 3), C(50, 90, 8), C(40, 0, 8.5), C(60, -120, 9), C(35, 60, 8), C(35, -60, 8.5), C(50, 0, 10),
    C(80, 180, 7), C(40, 0, 9), C(45, -90, 8), C(30, 50, 8), C(35, -70, 8.5), C(70, 0, 4), C(60, 0, -5), C(40, 0, -1),
  ], 100),
  new Track([
    C(60, 0, 3.5), C(40, -70, 9), C(34, 75, 9.5), C(34, -75, 9.5), C(45, 0, 11.5), C(55, 110, 8.5), C(35, 0, 10),
    C(95, -195, 6.5), C(30, 0, 12), C(40, 70, 10), C(38, -80, 9.5), C(30, 0, 9), C(50, 120, 8), C(34, -60, 9),
    C(34, 60, 9), C(30, -45, 8.5), C(70, 0, 4.5), C(60, 0, -5), C(40, 0, -1),
  ], 100),
];

/**
 * One step of the sled in the chute; `steer` −1..1 (+ left). Returns 'left' / 'right' when it
 * struck that wall this step.
 */
export function bobStep(b: Sled, tr: Track, tn: BobTune, steer: number, dt: number, bump: number): 'left' | 'right' | null {
  const p = tr.at(b.s);
  const eq = bankLine(p.k, b.v);
  const acc = tn.stiff * (eq - b.u) + steer * tn.steer - tn.damp * b.uv + bump;
  b.uv += acc * dt;
  b.u += b.uv * dt;
  const off = b.u - tr.line(b.s);
  const fr = BOB_FRICTION + tn.offLine * off * off;
  b.v += (G * Math.sin(p.slope) - BOB_DRAG * b.v * b.v - fr) * dt;
  if (b.v < 1) b.v = 1;
  b.s += b.v * dt;
  const lim = tr.wallLimit(b.s);
  if (b.u > lim.left) {
    b.u = lim.left;
    const hard = b.uv > 0.25;
    b.uv = -Math.abs(b.uv) * 0.35 - 0.3;
    if (!hard) return null;
    b.v *= tn.hitKeep;
    return 'left';
  }
  if (b.u < -lim.right) {
    b.u = -lim.right;
    const hard = b.uv < -0.25;
    b.uv = Math.abs(b.uv) * 0.35 + 0.3;
    if (!hard) return null;
    b.v *= tn.hitKeep;
    return 'right';
  }
  return null;
}

/**
 * Past the finish: the brakes go on and the sled slows evenly so it stops at `stopAt`, centred in
 * the chute (never beyond the run-out's end, never with a jolt).
 */
export function bobBrake(b: Sled, tr: Track, dt: number): void {
  const left = Math.max(0.5, tr.stopAt - b.s);
  const dec = Math.max(1.2, (b.v * b.v) / (2 * left));
  b.v = Math.max(0, b.v - dec * dt);
  if (tr.stopAt - b.s < 0.05) b.v = 0;
  b.s = Math.min(tr.stopAt, b.s + b.v * dt);
  b.uv += (-3 * b.u - 2.2 * b.uv) * dt;
  b.u += b.uv * dt;
}

// ================================================================== giant slalom

export interface Gate {
  x: number;
  z: number;
}

export interface CourseSpec {
  /** Gates as [gap from the previous gate (m down the hill), z of the gate's middle]. */
  gates: [number, number][];
  /** The slope's pitch: [x, degrees] knots, linear between them. */
  pitch: [number, number][];
  /** The first gate's x and the run from the last gate to the finish. */
  first: number;
  finishGap: number;
}

/** Half the piste's width between the safety nets, and a gate's half opening. */
export const COURSE_HALF = 15;
export const GATE_HALF = 2.6;

/**
 * A giant-slalom course: the gates, the pitch of the slope along the fall line (the height y(x)
 * integrated from it) and the piste's middle line, which follows the gates (a traverse moves the
 * whole piste across the hill), with the safety nets COURSE_HALF either side of it.
 */
export class Course {
  readonly gates: Gate[] = [];
  readonly len: number;
  private ys: Float32Array;
  private cz: Float32Array;
  private n: number;
  static readonly X0 = -60;

  constructor(readonly spec: CourseSpec) {
    let x = spec.first;
    spec.gates.forEach(([gap, z], i) => {
      if (i) x += gap;
      this.gates.push({ x, z });
    });
    this.len = x + spec.finishGap;
    this.n = Math.ceil((this.len + 160 - Course.X0) / 0.5);
    this.ys = new Float32Array(this.n + 1);
    this.cz = new Float32Array(this.n + 1);
    for (let i = 1; i <= this.n; i++) {
      const xx = Course.X0 + (i - 0.5) * 0.5;
      this.ys[i] = this.ys[i - 1] - Math.tan(this.angle(xx)) * 0.5;
    }
    // y = 0 at the start (x = 0)
    const y0 = this.yRaw(0);
    for (let i = 0; i <= this.n; i++) this.ys[i] -= y0;
    // the piste's middle: the gates' z smoothed along the hill, clamped so every gate fits
    for (let i = 0; i <= this.n; i++) {
      const xx = Course.X0 + i * 0.5;
      let sw = 0, sz = 0;
      for (const g of this.gates) {
        const w = Math.exp(-(((xx - g.x) / 55) ** 2));
        sw += w;
        sz += w * g.z;
      }
      this.cz[i] = sw > 1e-4 ? sz / sw : 0;
    }
  }

  /** The slope's pitch at x (radians; flat beyond the finish area). */
  angle(x: number): number {
    if (x > this.len + 12) return Math.max(0, this.pitchAt(this.len) * (1 - (x - this.len - 12) / 25));
    return this.pitchAt(x);
  }

  private pitchAt(x: number): number {
    const k = this.spec.pitch;
    if (x <= k[0][0]) return k[0][1] * D2R;
    for (let i = 1; i < k.length; i++) {
      if (x <= k[i][0]) {
        const f = (x - k[i - 1][0]) / (k[i][0] - k[i - 1][0]);
        return (k[i - 1][1] + (k[i][1] - k[i - 1][1]) * f) * D2R;
      }
    }
    return k[k.length - 1][1] * D2R;
  }

  private idx(x: number): number {
    return Math.max(0, Math.min(this.n, (x - Course.X0) / 0.5));
  }

  private yRaw(x: number): number {
    const f = this.idx(x), i = Math.floor(f), k = f - i;
    return i >= this.n ? this.ys[this.n] : this.ys[i] * (1 - k) + this.ys[i + 1] * k;
  }

  /** Height of the piste's surface at x. */
  y(x: number): number {
    return this.yRaw(x);
  }

  /** The piste's middle line (z) at x. */
  center(x: number): number {
    const f = this.idx(x), i = Math.floor(f), k = f - i;
    return i >= this.n ? this.cz[this.n] : this.cz[i] * (1 - k) + this.cz[i + 1] * k;
  }
}

/**
 * Course 1, the Pine Face (morning): an even rhythm, then a tight rhythm, a delayed gate, a traverse
 * across the hill, a steep pitch and a flatter run to the finish. Course 2, the Lake Run (the
 * other side of the valley, afternoon): a steep start, a long traverse the other way, a tight
 * triple, a gliding flat for the tuck, a delayed gate and a steep finish pitch.
 */
export const COURSES: Course[] = [
  new Course({
    first: 42, finishGap: 42,
    gates: [
      [0, -6], [27, 6], [27, -6.5], [28, 6], [27, -5.5],
      [20, 4.5], [19, -4.5], [19, 4.5], [20, -4.5],
      [34, 9], [30, -2],
      [27, 5], [27, 10], [27, 7], [27, 13],
      [31, 6], [30, 13.5], [31, 5],
      [29, 11], [28, 4], [30, 9],
    ],
    pitch: [[0, 15], [150, 16], [190, 17], [300, 15], [360, 15], [420, 22], [500, 22], [540, 14], [700, 13]],
  }),
  new Course({
    first: 46, finishGap: 44,
    gates: [
      [0, 5], [31, -5], [31, 4],
      [28, -3], [28, -9], [28, -6], [28, -13], [28, -9], [28, -16],
      [20, -11], [20, -16], [20, -11],
      [32, -15], [32, -9], [33, -15],
      [38, -5], [30, -12],
      [27, -6], [26, -13], [26, -7], [27, -12],
    ],
    pitch: [[0, 20], [110, 20], [160, 15], [260, 16], [320, 16], [360, 12], [470, 12], [520, 17], [570, 23], [700, 22]],
  }),
];

/** Seconds added for each missed gate (Easy: SLALOM_TUNE.easy.penalty). */
export const GATE_PENALTY = 3;

export interface SlalomTune {
  /** Turn rate standing and tucked (rad/s), drag standing and tucked. */
  turn: number;
  turnTuck: number;
  drag: number;
  dragTuck: number;
  /** Speed lost per second of hard carving. */
  carve: number;
  penalty: number;
}

export const SLALOM_TUNE: { normal: SlalomTune; easy: SlalomTune } = {
  normal: { turn: 1.9, turnTuck: 1.05, drag: 0.0046, dragTuck: 0.0024, carve: 1.25, penalty: 3 },
  easy: { turn: 2.15, turnTuck: 1.3, drag: 0.0046, dragTuck: 0.0026, carve: 1.0, penalty: 2 },
};

export interface Skier {
  x: number;
  z: number;
  /** Heading off the fall line (+ towards +z) and its rate. */
  h: number;
  hv: number;
  v: number;
}

/** One step of the skier: `steer` −1..1 (+ towards +z), `tuck` on or off. Returns true on a net hit. */
export function skiStep(k: Skier, course: Course, tn: SlalomTune, steer: number, tuck: boolean, dt: number): boolean {
  const rate = (tuck ? tn.turnTuck : tn.turn) * Math.min(1, 19 / Math.max(8, k.v));
  const target = steer * rate;
  k.hv += (target - k.hv) * Math.min(1, dt * 7);
  k.h = Math.max(-1.45, Math.min(1.45, k.h + k.hv * dt));
  const along = G * Math.sin(course.angle(k.x)) * Math.cos(k.h);
  const drag = (tuck ? tn.dragTuck : tn.drag) * k.v * k.v;
  const carve = tn.carve * Math.abs(k.hv) * (0.4 + k.v / 25) + 2.2 * Math.max(0, Math.abs(k.h) - 0.9);
  k.v = Math.max(2, k.v + (along - drag - carve - 0.06) * dt);
  k.x += Math.cos(k.h) * k.v * dt;
  k.z += Math.sin(k.h) * k.v * dt;
  const c = course.center(k.x);
  if (Math.abs(k.z - c) > COURSE_HALF) {
    k.z = c + Math.sign(k.z - c) * COURSE_HALF;
    k.h *= -0.3;
    k.v *= 0.7;
    return true;
  }
  return false;
}

/** The bot's steering towards the next gate (the autopilot, the solo ghost, the tuning runs). */
export function botSteer(k: Skier, course: Course, gate: number): { steer: number; tuck: boolean } {
  const gs = course.gates;
  const tx = gate < gs.length ? gs[gate].x : course.len, tz = gate < gs.length ? gs[gate].z : course.center(course.len);
  // aim a little to the inside of the gate's middle, towards the next one
  const nz = gate + 1 < gs.length ? gs[gate + 1].z : tz;
  const aimZ = tz + Math.max(-1.2, Math.min(1.2, (nz - tz) * 0.12));
  const want = Math.atan2(aimZ - k.z, Math.max(4, tx - k.x));
  const steer = Math.max(-1, Math.min(1, (want - k.h) * 3));
  return { steer, tuck: Math.abs(want - k.h) < 0.12 };
}

// ================================================================== snowboard halfpipe

/** The pipe: length down the hill, its pitch, the flat bottom's half width, the transition radius. */
export const PIPE_LEN = 190;
export const PIPE_PITCH = 17 * D2R;
export const PIPE_FLAT = 4.5;
export const PIPE_R = 6.7;
/** Half the profile's length (flat half plus the quarter circle), and the lip's distance from the middle. */
export const PIPE_P = PIPE_FLAT + (Math.PI / 2) * PIPE_R;
export const PIPE_LIP_Z = PIPE_FLAT + PIPE_R;
/** Gravity in the pipe's cross-section (the pipe is tilted down the hill). */
export const G_PIPE = G * Math.cos(PIPE_PITCH);
/** The deck's width beside each wall (the riders' path back up, the spectators). */
export const PIPE_DECK = 6;

/** A point of the cross-section at profile position p (−P…P, + towards the left wall at +z). */
export function pipeAt(p: number): { z: number; y: number; ang: number } {
  const ap = Math.abs(p), s = Math.sign(p) || 1;
  if (ap <= PIPE_FLAT) return { z: p, y: 0, ang: 0 };
  const phi = Math.min(Math.PI / 2, (ap - PIPE_FLAT) / PIPE_R);
  return { z: s * (PIPE_FLAT + PIPE_R * Math.sin(phi)), y: PIPE_R * (1 - Math.cos(phi)), ang: s * phi };
}

export interface PipeTune {
  /** Pumping: the push on a wall's way up while its side is held, the height it fades out at. */
  pump: number;
  hMax: number;
  /** Friction and drag on the walls. */
  mu: number;
  drag: number;
  /** Spin rate (turns per second) and the slack at landing (degrees short of a clean finish). */
  spin: number;
  slack: number;
}

export const PIPE_TUNE: { normal: PipeTune; easy: PipeTune } = {
  normal: { pump: 3.6, hMax: 8, mu: 0.025, drag: 0.0016, spin: 1.55, slack: 18 },
  easy: { pump: 4.0, hMax: 8.2, mu: 0.022, drag: 0.0014, spin: 1.35, slack: 32 },
};

export interface Rider {
  /** Down the pipe (m from the drop-in) and the speed down it. */
  x: number;
  vx: number;
  /** Across: the profile position and the speed along the profile. */
  p: number;
  w: number;
  /** In the air: height over the lip and its vertical speed. */
  air: boolean;
  h: number;
  vy: number;
}

/** The speed down the pipe a rider settles at. */
export const PIPE_VX = 8.4;

/** The height over the lip that the rider's current speed will carry them to. */
export function airHeight(r: Rider): number {
  if (r.air) return r.h + Math.max(0, r.vy) ** 2 / (2 * G_PIPE);
  const y = pipeAt(r.p).y;
  return (r.w * r.w) / (2 * G_PIPE) + y - PIPE_R;
}

/**
 * One step of the ride. `pumpSide` is the wall whose side is held (+1 left, −1 right, 0 none).
 * Returns 'lip' on the frame the rider leaves the wall and 'land' on the frame of the touch-down.
 */
export function rideStep(r: Rider, tn: PipeTune, pumpSide: number, dt: number): 'lip' | 'land' | null {
  r.vx += (PIPE_VX - r.vx) * Math.min(1, dt * 0.6);
  r.x += r.vx * dt;
  if (r.air) {
    r.vy -= G_PIPE * dt;
    r.h += r.vy * dt;
    if (r.h <= 0 && r.vy < 0) {
      r.air = false;
      r.h = 0;
      r.w = -Math.sign(r.p) * Math.abs(r.vy);
      return 'land';
    }
    return null;
  }
  const at = pipeAt(r.p), s = Math.sign(r.p) || 1;
  let acc = -G_PIPE * Math.sin(Math.abs(at.ang)) * s;
  // pumping: on a wall's way up with that wall's side held
  const up = Math.abs(r.p) > PIPE_FLAT && Math.sign(r.w) === s;
  if (up && pumpSide === s) acc += s * tn.pump * Math.max(0, 1 - Math.max(0, airHeight(r)) / tn.hMax);
  acc -= Math.sign(r.w) * (tn.mu * G_PIPE + tn.drag * r.w * r.w);
  r.w += acc * dt;
  r.p += r.w * dt;
  if (Math.abs(r.p) >= PIPE_P) {
    if (Math.sign(r.w) === Math.sign(r.p) && Math.abs(r.w) > 0.4) {
      r.p = Math.sign(r.p) * PIPE_P;
      r.air = true;
      r.h = 0;
      r.vy = Math.abs(r.w);
      r.w = 0;
      return 'lip';
    }
    r.p = Math.sign(r.p) * PIPE_P;
    r.w = -Math.sign(r.p) * 0.2;
  }
  return null;
}

/** Seconds until the touch-down from now (in the air). */
export function timeToLand(r: Rider): number {
  if (!r.air) return 0;
  // h + vy t − g t²/2 = 0
  const a = G_PIPE / 2, b = -r.vy, c = -r.h;
  return (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a);
}

/** Difficulty points of a spin (completed degrees). */
export function spinPoints(deg: number): number {
  return deg >= 1080 ? 11 : deg >= 900 ? 9.5 : deg >= 720 ? 8 : deg >= 540 ? 6 : deg >= 360 ? 4 : deg >= 180 ? 2 : 0;
}

export type Landing = 'clean' | 'sketchy' | 'fall';

export interface Hit {
  height: number;
  spin: number;
  grab: number;
  landing: Landing;
  /** The trick's key for the judges' variety (spin and grab). */
  key: string;
  score: number;
}

/**
 * A hit's value for the judges: amplitude (2 a metre over the lip, at most 11), the spin's and the
 * grab's difficulty, the landing (a sketchy one keeps 55 %, a fall nothing); a trick already shown
 * in the run is worth half.
 */
export function hitScore(h: { height: number; spin: number; grab: number; landing: Landing }, seen: Set<string>): Hit {
  const key = `${h.spin}${h.grab > 0.15 ? 'g' : ''}`;
  const amp = Math.min(11, Math.max(0, h.height) * 2);
  let trick = spinPoints(h.spin) + (h.grab > 0.15 ? 2 + 2 * Math.min(1, h.grab / 0.8) : 0);
  if (seen.has(key) && trick > 0) trick *= 0.5;
  const k = h.landing === 'clean' ? 1 : h.landing === 'sketchy' ? 0.55 : 0;
  return { ...h, key, score: Math.round((amp + trick) * k * 100) / 100 };
}

/**
 * The five judges' scores (0–100) for a run's hits: the sum scaled so a big clean varied run is in
 * the 90s, a fall caps the run, each judge a little apart. The run's score is their average.
 */
export function judgeRun(hits: Hit[], fell: boolean, rand: () => number): { judges: number[]; score: number } {
  const raw = hits.reduce((a, h) => a + h.score, 0);
  let base = Math.min(99, raw * 0.98);
  if (fell) base *= 0.5;
  const judges = [0, 1, 2, 3, 4].map(() => Math.max(0, Math.min(100, Math.round((base + (rand() - 0.5) * 3.2) * 4) / 4)));
  const score = Math.round((judges.reduce((a, b) => a + b, 0) / 5) * 100) / 100;
  return { judges, score };
}
