// The five events' physics, free of Phaser and three.js so the events, the autopilot and the
// headless tuning runs share one model:
// - the 500 m oval (the path of a lane, the bends) and the skater's glide and stroke impulses,
// - the ski jump's in-run, table and landing hill, and the flight with lift and balance,
// - the bobsleigh chute (a centreline of straights and banked curves) and the sled's line,
// - the giant slalom course (gates down the slope) and the skier's carving,
// - the curling sheet and the stones (friction, curl, sweeping, collisions, the score).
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

export const inBend = (s: number): boolean => BENDS.some(([a, b]) => s > a && s < b);

/**
 * A point of the race path `s` metres from the start, `off` metres outward of the middle line:
 * its x, z, the heading (radians; travel direction (cos a, sin a) in x/z) and the outward normal.
 */
export function ovalAt(s: number, off = 0): { x: number; z: number; a: number; nx: number; nz: number } {
  const R = OVAL_R;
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

/** The in-run: from the gate down to the table's lip (x = 0, y = 0), its slope and length. */
export const INRUN_LEN = 88;
export const INRUN_ANGLE = 35 * D2R;
export const TABLE_LEN = 7;
export const TABLE_ANGLE = -10.5 * D2R;
/** K-point and hill size (m along the landing hill). */
export const K_POINT = 90;
export const HILL_SIZE = 104;
/** The landing hill starts this far below the lip. */
const KNOLL_DROP = 2.4;

const hillAlpha = (x: number): number =>
  x <= 0 ? 0 : x < 40 ? 36 * D2R * Math.sin((x / 40) * (Math.PI / 2)) : x < 100 ? 36 * D2R : x < 150 ? 36 * D2R * Math.cos(((x - 100) / 50) * (Math.PI / 2)) : 0;

const HILL_DX = 0.25, HILL_N = 1000;
const HILL_Y = new Float32Array(HILL_N + 1);
const HILL_S = new Float32Array(HILL_N + 1);
for (let i = 1; i <= HILL_N; i++) {
  const a = hillAlpha((i - 0.5) * HILL_DX);
  HILL_Y[i] = HILL_Y[i - 1] - Math.tan(a) * HILL_DX;
  HILL_S[i] = HILL_S[i - 1] + HILL_DX / Math.cos(a);
}
const hillIdx = (x: number): number => Math.max(0, Math.min(HILL_N, x / HILL_DX));
const lerpArr = (arr: Float32Array, f: number): number => {
  const i = Math.floor(f), k = f - i;
  return i >= HILL_N ? arr[HILL_N] : arr[i] * (1 - k) + arr[i + 1] * k;
};

/** Height of the landing hill under x (beyond the lip). */
export const hillY = (x: number): number => (x <= 0 ? -KNOLL_DROP : lerpArr(HILL_Y, hillIdx(x)) - KNOLL_DROP);
/** Distance along the landing hill from the lip's foot to x: the jump's length. */
export const hillS = (x: number): number => (x <= 0 ? 0 : lerpArr(HILL_S, hillIdx(x)));
/** Slope of the landing hill at x (radians, down positive). */
export const hillSlope = (x: number): number => hillAlpha(x);
/** The end of the landing hill's slope (the outrun is flat beyond it). */
export const HILL_END = 150;

/** A point of the in-run, `d` metres from the gate (the lip is at d = INRUN_LEN + TABLE_LEN). */
export function inrunAt(d: number): { x: number; y: number; a: number } {
  const lip = INRUN_LEN + TABLE_LEN;
  if (d >= INRUN_LEN) {
    const r = d - lip;
    return { x: r * Math.cos(TABLE_ANGLE), y: r * Math.sin(TABLE_ANGLE), a: TABLE_ANGLE };
  }
  // the curve from the steep ramp into the table over the last 18 m
  const r = d - INRUN_LEN;
  const tx = -TABLE_LEN * Math.cos(TABLE_ANGLE), ty = TABLE_LEN * Math.sin(-TABLE_ANGLE);
  return { x: tx + r * Math.cos(INRUN_ANGLE), y: ty - r * Math.sin(INRUN_ANGLE), a: -INRUN_ANGLE };
}

export interface JumpTune {
  /** In-run speed limits (crouched, standing) in m/s, how quickly the speed builds. */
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
export function takeOff(v: number, q: number): Flight {
  return { x: 0, y: 0, vx: v * Math.cos(TABLE_ANGLE), vy: v * Math.sin(TABLE_ANGLE) + PUSH * q };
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

/** Points of a jump: distance points (60 at K, 2 per metre) and the judges' style points. */
export function distancePoints(d: number): number {
  return Math.max(0, 60 + (d - K_POINT) * 2);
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
  /** Descent in degrees (negative climbs: the braking run). */
  slope: number;
}

const C = (len: number, deg: number, slope: number): ChuteSeg => ({ len, turn: deg * D2R, slope });

export const CHUTE: ChuteSeg[] = [
  C(60, 0, 3), C(50, 90, 8), C(40, 0, 8.5), C(60, -120, 9), C(35, 60, 8), C(35, -60, 8.5), C(50, 0, 10),
  C(80, 180, 7), C(40, 0, 9), C(45, -90, 8), C(30, 50, 8), C(35, -70, 8.5), C(70, 0, 4), C(45, 0, -7),
];
/** The push zone: the sled must be boarded before this many metres. */
export const PUSH_ZONE = 42;
export const CHUTE_LEN = CHUTE.slice(0, -1).reduce((a, s) => a + s.len, 0);
export const CHUTE_TOTAL = CHUTE.reduce((a, s) => a + s.len, 0);
/** Half the chute's floor width (m) and the wall height on a straight. */
export const CHUTE_HALF = 1.45;

export interface ChutePoint {
  x: number;
  y: number;
  z: number;
  /** Heading (direction (cos a, sin a) in x/z) and curvature (1/m, + left). */
  a: number;
  k: number;
  slope: number;
}

const CHUTE_STEP = 1;
/** The centreline sampled every metre from the start. */
export const CHUTE_PTS: ChutePoint[] = (() => {
  const pts: ChutePoint[] = [];
  let x = 0, y = 0, z = 0, a = 0;
  for (const seg of CHUTE) {
    const kmax = (seg.turn * Math.PI) / (2 * seg.len);
    for (let s = 0; s < seg.len; s += CHUTE_STEP) {
      const k = kmax * Math.sin((Math.PI * (s + 0.5)) / seg.len);
      pts.push({ x, y, z, a, k, slope: seg.slope * D2R });
      // left turns decrease the heading (as on the oval: (cos a, sin a), z towards the camera)
      a -= k * CHUTE_STEP;
      x += Math.cos(a) * Math.cos(seg.slope * D2R) * CHUTE_STEP;
      z += Math.sin(a) * Math.cos(seg.slope * D2R) * CHUTE_STEP;
      y -= Math.sin(seg.slope * D2R) * CHUTE_STEP;
    }
  }
  pts.push({ x, y, z, a, k: 0, slope: 0 });
  return pts;
})();

/** The centreline at s (interpolated). */
export function chuteAt(s: number): ChutePoint {
  const f = Math.max(0, Math.min(CHUTE_PTS.length - 1.001, s / CHUTE_STEP));
  const i = Math.floor(f), k = f - i;
  const p = CHUTE_PTS[i], q = CHUTE_PTS[i + 1];
  return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, z: p.z + (q.z - p.z) * k, a: p.a + (q.a - p.a) * k, k: p.k + (q.k - p.k) * k, slope: p.slope + (q.slope - p.slope) * k };
}

/** How far up the outer wall a curve throws the sled at speed v (−1..1 across, + left). */
const BANK = 0.065;
export function bankLine(k: number, v: number): number {
  return -Math.sign(k) * BANK * v * v * Math.abs(k);
}

/** The reference speed along the chute (a good run), for the drawn line. */
export function refSpeed(s: number): number {
  return Math.min(26, 10 + Math.sqrt(Math.max(0, s - 40)) * 0.9);
}

/** The drawn line: the bank line at the reference speed, kept a hand's width under the wall. */
const LINE_CAP = 1.05;

/**
 * Highest the sled may ride on each side at s: the walls stand taller on a curve's outside, and
 * they rise early and fall late (the tallest wall within 25 m), so a curve never ends under a
 * sled still high on its wall.
 */
const WALL_L = new Float32Array(CHUTE_PTS.length), WALL_R = new Float32Array(CHUTE_PTS.length);
for (let i = 0; i < CHUTE_PTS.length; i++) {
  let l = 1, r = 1;
  for (let j = Math.max(0, i - 25); j < Math.min(CHUTE_PTS.length, i + 26); j++) {
    const k = CHUTE_PTS[j].k, extra = Math.min(0.75, Math.abs(k) * 20);
    if (k > 0) r = Math.max(r, 1 + extra);
    else if (k < 0) l = Math.max(l, 1 + extra);
  }
  WALL_L[i] = l;
  WALL_R[i] = r;
}
export function wallLimit(s: number): { left: number; right: number } {
  const i = Math.max(0, Math.min(CHUTE_PTS.length - 1, Math.round(s / CHUTE_STEP)));
  return { left: WALL_L[i], right: WALL_R[i] };
}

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

/**
 * One step of the sled in the chute; `steer` −1..1 (+ left). Returns 'left' / 'right' when it
 * struck that wall this step.
 */
export function bobStep(b: Sled, tn: BobTune, steer: number, dt: number, bump: number): 'left' | 'right' | null {
  const p = chuteAt(b.s);
  const eq = bankLine(p.k, b.v);
  const acc = tn.stiff * (eq - b.u) + steer * tn.steer - tn.damp * b.uv + bump;
  b.uv += acc * dt;
  b.u += b.uv * dt;
  const off = b.u - bobLine(b.s);
  const fr = BOB_FRICTION + tn.offLine * off * off;
  b.v += (G * Math.sin(p.slope) - BOB_DRAG * b.v * b.v - fr) * dt;
  if (b.v < 1) b.v = 1;
  b.s += b.v * dt;
  const lim = wallLimit(b.s);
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

/** The line the sled should hold at s (the reference speed's bank line). */
export function bobLine(s: number): number {
  const l = 0.5 * bankLine(chuteAt(s).k, refSpeed(s));
  return Math.max(-LINE_CAP, Math.min(LINE_CAP, l));
}

// ================================================================== giant slalom

export const SLOPE_ANGLE = 16 * D2R;
export const GATES = 18;
export const GATE_GAP = 28;
export const GATE_HALF = 2.6;
export const FIRST_GATE = 45;
export const COURSE_HALF = 15;
/** z of each gate's middle: a rhythm of wide and tight turns (the same course for everyone). */
export const GATE_Z: number[] = Array.from({ length: GATES }, (_, i) => {
  const side = i % 2 ? 1 : -1;
  const w = [5.5, 6.5, 7.5, 5, 8, 6.5, 4.5, 7][i % 8];
  return side * w + (i % 3 === 0 ? 0.8 : i % 3 === 1 ? -0.6 : 0);
});
export const gateX = (i: number): number => FIRST_GATE + i * GATE_GAP;
export const SLALOM_LEN = gateX(GATES - 1) + 40;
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
export function skiStep(k: Skier, tn: SlalomTune, steer: number, tuck: boolean, dt: number): boolean {
  const rate = (tuck ? tn.turnTuck : tn.turn) * Math.min(1, 19 / Math.max(8, k.v));
  const target = steer * rate;
  k.hv += (target - k.hv) * Math.min(1, dt * 7);
  k.h = Math.max(-1.45, Math.min(1.45, k.h + k.hv * dt));
  const along = G * Math.sin(SLOPE_ANGLE) * Math.cos(k.h);
  const drag = (tuck ? tn.dragTuck : tn.drag) * k.v * k.v;
  const carve = tn.carve * Math.abs(k.hv) * (0.4 + k.v / 25) + 2.2 * Math.max(0, Math.abs(k.h) - 0.9);
  k.v = Math.max(2, k.v + (along - drag - carve - 0.06) * dt);
  k.x += Math.cos(k.h) * k.v * dt;
  k.z += Math.sin(k.h) * k.v * dt;
  if (Math.abs(k.z) > COURSE_HALF) {
    k.z = Math.sign(k.z) * COURSE_HALF;
    k.h *= -0.3;
    k.v *= 0.7;
    return true;
  }
  return false;
}

// ================================================================== curling

/** The sheet along +x: release, hog lines, the tee (button), back line, half width (m). */
export const HACK_X = 0;
export const RELEASE_X = 3.5;
export const FAR_HOG = 31.6;
export const TEE_X = 38;
export const BACK_X = 39.85;
export const SHEET_HALF = 2.375;
export const HOUSE_R = 1.83;
export const STONE_R = 0.145;
/** Stones per athlete. */
export const STONES = 3;

export interface CurlTune {
  /** Friction (m/s²), how much full sweeping takes off it, the curl. */
  mu: number;
  sweep: number;
  curl: number;
  /** The throw's speed range for the weight bar 0..1 and the bar's period (s). */
  vMin: number;
  vMax: number;
  barPeriod: number;
  /** Sweep rate (taps per second) that gives the full effect. */
  useful: number;
}

export const CURL_TUNE: { normal: CurlTune; easy: CurlTune } = {
  normal: { mu: 1.2, sweep: 0.22, curl: 0.16, vMin: 6.2, vMax: 10.6, barPeriod: 1.5, useful: 5.5 },
  easy: { mu: 1.2, sweep: 0.26, curl: 0.12, vMin: 6.6, vMax: 10.2, barPeriod: 2.3, useful: 4.5 },
};

export interface Stone {
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Turn: +1 curls towards +z, −1 towards −z. */
  spin: number;
  moving: boolean;
  out: boolean;
  /** The stone has crossed the far hog line. */
  hog: boolean;
}

/** The speed for a weight bar value. */
export const weightSpeed = (tn: CurlTune, w: number): number => tn.vMin + (tn.vMax - tn.vMin) * Math.max(0, Math.min(1, w));

/**
 * One step of every stone on a sheet: friction (less where swept: `sweep` 0..1 on the moving
 * delivered stone `active`), curl, collisions between stones. Returns the hits (impact speeds).
 */
export function curlStep(stones: Stone[], tn: CurlTune, active: number, sweep: number, dt: number): number[] {
  const hits: number[] = [];
  stones.forEach((st, i) => {
    if (!st.moving || st.out) return;
    const v = Math.hypot(st.vx, st.vz);
    if (v < 0.02) {
      st.vx = st.vz = 0;
      st.moving = false;
      return;
    }
    const sw = i === active ? sweep : 0;
    const mu = tn.mu * (1 - tn.sweep * sw);
    const dv = Math.min(v, mu * dt);
    const ux = st.vx / v, uz = st.vz / v;
    st.vx -= ux * dv;
    st.vz -= uz * dv;
    // curl: sideways, stronger as the stone slows; sweeping straightens it a little
    const c = (tn.curl * st.spin * (1 - 0.5 * sw)) / Math.max(0.8, v * 0.55);
    st.vx += -uz * c * dt;
    st.vz += ux * c * dt;
    st.x += st.vx * dt;
    st.z += st.vz * dt;
    if (st.x > FAR_HOG) st.hog = true;
    if (st.x > BACK_X + STONE_R || Math.abs(st.z) > SHEET_HALF - STONE_R) {
      st.out = true;
      st.moving = false;
    }
  });
  // collisions: equal stones exchange the speed along the line of centres
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      if (d <= 0 || d >= STONE_R * 2) continue;
      const nx = dx / d, nz = dz / d;
      const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      const push = (STONE_R * 2 - d) / 2;
      a.x -= nx * push; a.z -= nz * push;
      b.x += nx * push; b.z += nz * push;
      if (rel <= 0) continue;
      const imp = rel * 0.92;
      a.vx -= imp * nx; a.vz -= imp * nz;
      b.vx += imp * nx; b.vz += imp * nz;
      a.moving = b.moving = true;
      hits.push(rel);
    }
  }
  return hits;
}

/** A stone's points by its distance to the button: 10 on it, nothing beyond the house. */
export function stonePoints(st: Stone): number {
  if (st.out || !st.hog) return 0;
  const d = Math.hypot(st.x - TEE_X, st.z);
  return Math.max(0, Math.round(10 * (1 - Math.max(0, d - 0.1) / (HOUSE_R + STONE_R - 0.1)) * 10) / 10);
}

/** The end's score: the closest stone counts three times, the next twice, the last once (max 60). */
export function curlScore(stones: Stone[]): number {
  const pts = stones.map(stonePoints).sort((a, b) => b - a);
  return Math.round(((pts[0] ?? 0) * 3 + (pts[1] ?? 0) * 2 + (pts[2] ?? 0)) * 10) / 10;
}
