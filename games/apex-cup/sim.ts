// Apex Cup: the race simulation. Pure TypeScript (no three.js, no Phaser) so it runs in the game,
// on the online host for every car, and headless in node for the autopilot and balance checks.
//
// Cars are arcade cars: forward speed with throttle, brake and reverse, a yaw rate from the
// steering, and sideways speed that the tyres' grip bleeds away (less grip: longer slides). Each
// car is tracked on its path (track.ts): its distance along the centre line and its offset from it.
// The walls are offsets either side of the centre line, so a car is clamped back inside every
// substep (no tunnelling at any speed); the road surface gives the height (ramps, bridges) and the
// kind of ground (road, kerb, grass, sand, water). Cars bump each other (two circles each, masses
// from the Body upgrade); a car under a bridge never meets one on it.
//
// The drift: held at speed while steering into a bend, the rear steps out. The travel direction
// turns tighter than the tyres alone allow while the body points further into the bend (the slip
// angle), the speed bleeds a little, and the time spent sliding the right way charges a short
// boost (two tiers) that fires on release. Steering the wrong way, sliding into a wall or holding
// it far too long throws the charge away.
import { TILE, locate, locateAll, nodeAt, pointAt, forkToMain, type BuiltTrack, type Path, type Node, type PickupKind } from './track';

export const LAPS = 3;
export const GRAVITY = 17;
/** Car shape: half width, half length (world units; the kit car scaled 1:1). */
export const CAR_HALF_W = 0.37;
export const CAR_HALF_L = 0.66;
const BODY_R = 0.39;
const BODY_OFF = 0.3;
const REV_TOP = 4.5;
const BRAKE = 24;
const COAST = 2.2;
/** Yaw rate at full lock (rad/s) before the speed factor. */
const TURN = 2.9;
/** Ramps throw the car up: the lip's climb rate is multiplied by this (a little more than the ramp's own slope, for airtime). */
const RAMP_KICK = 1.45;
export const NITRO_TIME = 1.5;
/** The drift (see the header): the tuning in one place, so the headless checks read the same numbers. */
export const DRIFT = {
  /** Slowest speed a drift starts at, and the speed it ends under. */
  minSpeed: 7, endSpeed: 4.6,
  /** Steering needed to start (share of full lock). */
  minSteer: 0.3,
  /** Path turn rate against full-lock grip steering: with the wheel straight (the slide carries the car round) and at full lock into the bend; counter-steering straightens it. */
  turnMin: 0.45, turnIn: 1.08,
  /** Slip angle (rad): the body turned past the travel direction. */
  slip: 0.52,
  /** Speed bled per second while sliding, and the throttle's share (the tyres spin). */
  drag: 0.55, power: 0.6,
  /** Seconds of a good slide for boost tier 1 and 2; past `over` the charge is lost (held far too long). */
  tier1: 0.6, tier2: 1.3, over: 3.4,
  /** Boost on release per tier: seconds, top speed and acceleration factors. */
  boostTime: [0, 0.5, 0.85], boostTop: 1.1, boostAcc: 1.55,
  /** Counter-steering this hard for this long spins the car (a bad drift). */
  spinSteer: 0.7, spinTime: 0.5,
  /** Tyre wear per second of sliding at 12 units/s. */
  wear: 0.03,
} as const;
const ROAD_HALF = 0.345 * TILE;
const KERB_HALF = 0.418 * TILE;
/** Seconds stuck (crawling while trying to drive) before a car is put back on the track. */
const STUCK_TIME = 2.6;
const WRONG_TIME = 4;
const GHOST_TIME = 1.6;

export type Surface = 'road' | 'kerb' | 'grass' | 'sand' | 'water';
const SURF: Record<Surface, { top: number; acc: number; drag: number; grip: number }> = {
  road: { top: 1, acc: 1, drag: 0, grip: 1 },
  kerb: { top: 0.97, acc: 1, drag: 0, grip: 0.95 },
  grass: { top: 0.62, acc: 0.72, drag: 0.9, grip: 0.7 },
  sand: { top: 0.42, acc: 0.55, drag: 2.4, grip: 0.55 },
  water: { top: 0.2, acc: 0.2, drag: 4, grip: 0.3 },
};

export interface CarSpec {
  top: number;
  accel: number;
  grip: number;
  turn: number;
  mass: number;
  /** Nitro: top speed and acceleration factors while it burns. */
  nitroTop: number;
  nitroAcc: number;
}

export interface Input {
  steer: number;
  throttle: number;
  nitro: boolean;
  /** The drift control is held. */
  drift: boolean;
}

export const NO_INPUT: Input = { steer: 0, throttle: 0, nitro: false, drift: false };

/** drift: a slide starts (k = direction); tier: the charge reached tier k; boost: released with tier k; spoil: the charge was lost. */
export type EventType = 'bump' | 'wall' | 'land' | 'jump' | 'pick' | 'splash' | 'respawn' | 'lap' | 'finish' | 'nitro' | 'drift' | 'tier' | 'boost' | 'spoil' | 'wobble';
export interface RaceEvent { type: EventType; car: Car; x: number; z: number; y: number; k: number; kind?: PickupKind }

export class Car {
  x = 0; z = 0; y = 0; vy = 0;
  /** Heading: forward is (sin h, cos h). */
  h = 0;
  vx = 0; vz = 0;
  onGround = true;
  airT = 0;
  /** 0: the main path; k: fork k - 1. */
  pathNo = 0;
  hint = 0;
  d = 0;
  sMain = 0;
  /** Distance covered along the lap, unwrapped (laps × length + position); negative on the grid. */
  dist = 0;
  lap = 0;
  finished = false;
  finishTime = 0;
  place = 1;
  nitro = 0;
  nitroT = 0;
  /** Drifting: the slide's direction (+1 / -1, the sign of the steering that started it), 0 when gripping. */
  drift = 0;
  /** Seconds of good sliding in this drift (the charge), and the tier it reached (0..2). */
  driftT = 0;
  tier = 0;
  /** Seconds the slide has lasted, and of counter-steering. */
  driftAge = 0;
  private counterT = 0;
  /** The travel direction while drifting (the body points `slipNow` further into the bend). */
  driftDir = 0;
  slipNow = 0;
  /** Drift boost left (seconds) and its tier. */
  boostT = 0;
  boostTier = 0;
  /** The drift control was held on the last step (a slide starts on a fresh press or a held one). */
  driftHeld = false;
  wobble = 0;
  ghost = 0;
  /** Seconds left in the water before the car is put back (0: racing). */
  out = 0;
  stuckT = 0;
  wrongT = 0;
  surface: Surface = 'road';
  /** Sideways speed (for skids and smoke). */
  slip = 0;
  /** Steering as shown on the front wheels. */
  steerVis = 0;
  speed = 0;
  /** Tyre wear 0..1 (worn tyres grip less). */
  wear = 0;
  coins = 0;
  /** Seconds since the car last hit a wall or a rival (the AI's patience). */
  bumpT = 9;
  throttle = 0;
  /** Over-the-air yaw spin from a bad landing (visual wobble). */
  spin = 0;
  /** The road's climb rate under the car (a ramp's lip throws it up by this). */
  climb = 0;
  constructor(public id: number, public spec: CarSpec) {}
  /** Counter-steer time (the sim's own bookkeeping). */
  get counter(): number { return this.counterT; }
  set counter(v: number) { this.counterT = v; }
  get fx(): number { return Math.sin(this.h); }
  get fz(): number { return Math.cos(this.h); }
}

export interface Pickup { kind: PickupKind; x: number; z: number; y: number; s: number; alive: boolean; back: number }

const wrapPi = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

export class Race {
  readonly cars: Car[] = [];
  readonly pickups: Pickup[];
  time = 0;
  /** Seconds since the start signal (cars are held before it). */
  started = false;
  events: RaceEvent[] = [];
  finishOrder: Car[] = [];
  readonly L: number;
  /** Coins add this much money. */
  coinValue = 25;
  /** Easy mode: a softer water gap (the car is put back sooner). */
  splashTime = 1.1;
  /** The car whose tyres wear (the solo player's; -1 online, where every car stays equal). */
  wearId = 0;

  constructor(readonly track: BuiltTrack) {
    this.L = track.main.length;
    this.pickups = track.pickups.map((p) => ({ ...p, alive: true, back: 0 }));
  }

  pathOf(c: Car): Path {
    return c.pathNo === 0 ? this.track.main : this.track.forks[c.pathNo - 1].path;
  }

  /** Places a car on the grid: `slot` 0..3, two by two behind the line. */
  grid(c: Car, slot: number): void {
    const back = 1.4 + slot * 1.9;
    const side = (slot % 2 ? -1 : 1) * 0.62;
    const p = pointAt(this.track.main, this.track.startS - back, side);
    this.put(c, p.x, p.z, p.y, Math.atan2(p.tx, p.tz));
    c.dist = -back;
    c.lap = 0;
    c.finished = false;
    c.finishTime = 0;
  }

  private put(c: Car, x: number, z: number, y: number, h: number): void {
    c.x = x; c.z = z; c.y = y; c.vy = 0; c.h = h;
    c.vx = c.vz = 0;
    c.onGround = true;
    c.pathNo = 0;
    const w = locateAll(this.track.main, x, z);
    c.hint = w.i;
    c.d = w.d;
    c.sMain = w.s;
    c.nitroT = 0;
    c.boostT = 0;
    endDrift(c);
    c.wobble = 0;
    c.spin = 0;
    c.stuckT = 0;
    c.wrongT = 0;
  }

  add(c: Car): Car {
    this.cars.push(c);
    return c;
  }

  /** One frame: inputs per car (index by car), substeps for the walls and contacts. */
  step(dt: number, inputs: Map<Car, Input>): void {
    this.events = [];
    this.time += dt;
    const SUB = Math.max(2, Math.ceil(dt / (1 / 120)));
    const h = dt / SUB;
    for (const c of this.cars) {
      const inp = inputs.get(c) ?? NO_INPUT;
      this.gadgets(c, inp);
    }
    for (let k = 0; k < SUB; k++) {
      for (const c of this.cars) {
        if (c.out > 0) continue;
        const inp = inputs.get(c) ?? NO_INPUT;
        this.drive(c, inp, h);
      }
      this.contacts();
    }
    for (const c of this.cars) this.after(c, dt);
    this.updatePickups(dt);
    this.rank();
  }

  private gadgets(c: Car, inp: Input): void {
    if (!this.started || c.finished && c.id < 0) return;
    if (c.out > 0) return;
    if (inp.nitro && c.nitro > 0 && c.nitroT <= 0) {
      c.nitro--;
      c.nitroT = NITRO_TIME;
      this.ev('nitro', c, 1);
    }
  }

  /**
   * The drift's start and end, once per substep before the car moves. Returns true while the car
   * slides. A slide starts with the control held at speed on the ground while steering; it ends
   * when the control is let go (the charge fires as a boost), when the car slows right down, leaves
   * the ground, or spins from counter-steering.
   */
  private driftState(c: Car, inp: Input, steer: number, vf: number, h: number): boolean {
    const held = inp.drift && this.started && !c.finished;
    if (c.drift === 0) {
      if (held && c.onGround && c.wobble <= 0 && vf > DRIFT.minSpeed && Math.abs(steer) > DRIFT.minSteer && c.surface !== 'water') {
        c.drift = Math.sign(steer);
        c.driftT = 0; c.tier = 0; c.driftAge = 0; c.counter = 0;
        c.driftDir = Math.atan2(c.vx, c.vz);
        c.slipNow = 0;
        this.ev('drift', c, c.drift);
      }
      c.driftHeld = held;
      return c.drift !== 0;
    }
    c.driftAge += h;
    const sp = Math.hypot(c.vx, c.vz);
    const into = steer * c.drift;
    if (into < -DRIFT.spinSteer) c.counter += h; else c.counter = Math.max(0, c.counter - h * 2);
    if (!held || sp < DRIFT.endSpeed || !c.onGround || c.counter > DRIFT.spinTime || c.driftAge > DRIFT.over) {
      if (c.counter > DRIFT.spinTime) {
        // steered hard against the slide: the car snaps round and wobbles, the charge is gone
        c.wobble = 0.6;
        this.ev('spoil', c, 1);
      } else if (c.driftAge > DRIFT.over) this.ev('spoil', c, 2);
      else if (!held && c.tier > 0 && c.onGround) {
        c.boostTier = c.tier;
        c.boostT = DRIFT.boostTime[c.tier];
        this.ev('boost', c, c.tier);
      }
      endDrift(c);
      c.driftHeld = held;
      return false;
    }
    // the charge: only a slide steered the right way, on the road, at a racing speed counts
    if (into > 0.2 && sp > DRIFT.endSpeed + 1 && (c.surface === 'road' || c.surface === 'kerb')) {
      c.driftT += h;
      const tier = c.driftT >= DRIFT.tier2 ? 2 : c.driftT >= DRIFT.tier1 ? 1 : 0;
      if (tier > c.tier) { c.tier = tier; this.ev('tier', c, tier); }
    }
    c.driftHeld = held;
    void vf;
    return true;
  }

  private surfaceAt(n: Node, d: number): Surface {
    if (n.water) return 'water';
    const a = Math.abs(d);
    if (a <= ROAD_HALF) return 'road';
    if (a <= KERB_HALF) return 'kerb';
    const sand = d > 0 ? n.sandL : n.sandR;
    if (a >= sand) return 'sand';
    return 'grass';
  }

  private drive(c: Car, inp: Input, h: number): void {
    const held = !this.started;
    const fx = Math.sin(c.h), fz = Math.cos(c.h);
    const rx = -fz, rz = fx;
    let vf = c.vx * fx + c.vz * fz;
    let vr = c.vx * rx + c.vz * rz;
    const steer = held ? 0 : Math.max(-1, Math.min(1, inp.steer));
    const thr = held ? 0 : Math.max(-1, Math.min(1, inp.throttle));
    c.throttle = thr;
    c.steerVis += (steer - c.steerVis) * Math.min(1, h * 12);
    const sp = c.spec;
    const sliding = !held && this.driftState(c, inp, steer, vf, h);
    if (c.onGround && sliding) {
      this.slide(c, steer, thr, h);
    } else if (c.onGround) {
      const sf = SURF[c.surface];
      const boost = c.nitroT > 0;
      const dboost = c.boostT > 0 && !boost;
      const top = sp.top * sf.top * (boost ? sp.nitroTop : dboost ? DRIFT.boostTop : 1);
      const acc = sp.accel * sf.acc * (boost ? sp.nitroAcc : dboost ? DRIFT.boostAcc : 1);
      if ((boost || dboost) && thr >= 0) {
        // nitro drives the car on its own (a thumb on NITRO keeps the gas on)
        vf += acc * (1 - vf / top) * h;
      } else if (thr > 0) {
        if (vf < 0) vf += BRAKE * thr * h;
        else if (vf < top) vf += acc * thr * (1 - (vf / top) ** 2 * 0.6) * h;
        else vf -= (vf - top) * 1.8 * h;
      } else if (thr < 0) {
        if (vf > 0.4) vf = Math.max(0, vf + BRAKE * thr * h);
        else vf = Math.max(-REV_TOP, vf + sp.accel * 0.6 * thr * h);
      } else {
        const co = COAST * h;
        vf = Math.abs(vf) <= co ? 0 : vf - Math.sign(vf) * co;
      }
      if (vf > top && !boost && !dboost) vf -= (vf - top) * 1.5 * h;
      vf -= vf * sf.drag * h;
      // steering: full effect from a walking pace, a little calmer at top speed
      const speedK = Math.max(-1, Math.min(1, vf / 3.5)) / (1 + 0.028 * Math.abs(vf));
      const wob = c.wobble > 0 ? Math.sin(this.time * 26 + c.id) * 0.8 * Math.min(1, c.wobble) : 0;
      c.h -= (steer * TURN * sp.turn * speedK + wob * 1.6) * h;
      // tyres bleed the sideways speed away; worn tyres and wobbles grip less
      const grip = sp.grip * sf.grip * (1 - 0.38 * c.wear) * (c.wobble > 0 ? 0.45 : 1);
      vr *= Math.exp(-grip * h);
      c.slip = vr;
      if (!held && c.id === this.wearId) c.wear = Math.min(1, c.wear + (Math.abs(vr) * 0.0011 + Math.abs(vf) * 0.00002) * h * 60);
    } else {
      c.h -= steer * 0.6 * h;
      vf -= vf * 0.04 * h;
      c.vy -= GRAVITY * h;
    }
    if (!(c.onGround && sliding)) {
      const nfx = Math.sin(c.h), nfz = Math.cos(c.h);
      const nrx = -nfz, nrz = nfx;
      c.vx = nfx * vf + nrx * vr;
      c.vz = nfz * vf + nrz * vr;
    }
    const ox = c.x, oz = c.z;
    c.x += c.vx * h;
    c.z += c.vz * h;
    const prevY = c.y;
    if (!c.onGround) c.y += c.vy * h;

    // where on the track: the car's own path, or the other route of a fork it is in
    this.track_(c);
    const path = this.pathOf(c);
    const w = locate(path, c.x, c.z, c.hint, 3, 6);
    const n = path.nodes[w.i];
    // walls: the offsets either side, narrower for a car running straight than for one sideways
    const ang = Math.abs(Math.sin(c.h - Math.atan2(n.tx, n.tz)));
    const half = CAR_HALF_W + (CAR_HALF_L - CAR_HALF_W) * ang;
    const wall = (w.d > 0 ? n.wl : n.wr) - half;
    if (Math.abs(w.d) > wall) {
      const sgn = Math.sign(w.d);
      const push = Math.abs(w.d) - wall;
      // the left normal of the path at this point
      const lx = n.tz, lz = -n.tx;
      c.x -= lx * sgn * push;
      c.z -= lz * sgn * push;
      const vn = (c.vx * lx + c.vz * lz) * sgn;
      if (vn > 0) {
        c.vx -= lx * sgn * vn * 1.35;
        c.vz -= lz * sgn * vn * 1.35;
        // scraping along the wall slows the car
        c.vx *= 1 - Math.min(0.5, vn * 0.04);
        c.vz *= 1 - Math.min(0.5, vn * 0.04);
        if (vn > 1.6) this.ev('wall', c, vn);
        // sliding into the wall: the slide and its charge are gone, and the scrape costs speed
        if (c.drift !== 0 && vn > 1) {
          endDrift(c);
          c.vx *= 0.86; c.vz *= 0.86;
          this.ev('spoil', c, 3);
        }
        c.bumpT = 0;
      }
      w.d = sgn * wall;
    }
    c.hint = w.i;
    c.d = w.d;
    c.surface = this.surfaceAt(n, w.d);
    // height: the road surface (ramps, bridges), or flight
    const ys = w.y;
    if (c.onGround) {
      const climb = (ys - prevY) / h;
      // the ground falls away faster than the car would drop: it flies (a ramp's lip, a crest)
      if (ys < prevY - 0.05) {
        c.onGround = false;
        c.airT = 0;
        // the take-off follows the lip: the road's own slope just behind the drop, times the speed along it
        c.vy = Math.max(0, lipSlope(path, w.i) * (c.vx * n.tx + c.vz * n.tz)) * RAMP_KICK;
        c.y = prevY;
        if (c.vy > 1.5) this.ev('jump', c, c.vy);
      } else {
        c.y = ys;
        c.climb = climb;
      }
    } else {
      c.airT += h;
      if (c.y <= ys) {
        // landed: a hard landing or one at an angle wobbles the car for a moment; coming down on
        // a slope falling away (the far ramp of a river jump) is softer
        const ahead = path.nodes[path.closed ? (w.i + 1) % path.nodes.length : Math.min(path.nodes.length - 1, w.i + 1)];
        const segL = Math.hypot(ahead.x - n.x, ahead.z - n.z);
        const fall = segL > 1e-3 ? Math.min(0, (ahead.y - n.y) / segL) : 0;
        const impact = Math.max(0, -c.vy + fall * Math.max(0, c.vx * n.tx + c.vz * n.tz));
        const vdir = Math.atan2(c.vx, c.vz);
        const off = Math.abs(wrapPi(vdir - c.h));
        c.y = ys;
        c.vy = 0;
        c.onGround = true;
        c.climb = 0;
        if (n.water) { this.splash(c); return; }
        if (ys - prevY > 0.6) {
          // came down short of a raised road (the far ramp's face): into the water
          this.splash(c);
          return;
        }
        if (impact > 3) this.ev('land', c, impact);
        if ((impact > 9.5 || (off > 0.55 && Math.hypot(c.vx, c.vz) > 4)) && c.airT > 0.25) {
          c.wobble = 0.7;
          this.ev('wobble', c, impact);
        }
      }
    }
    if (c.onGround && n.water) this.splash(c);
    c.speed = Math.hypot(c.vx, c.vz);
    void ox; void oz;
  }

  /**
   * One substep of a slide. The travel direction turns at the drift's rate (tighter than grip when
   * steered into the bend, wider when counter-steered), the body leads it by the slip angle, the
   * speed bleeds a little and the throttle pushes at reduced power.
   */
  private slide(c: Car, steer: number, thr: number, h: number): void {
    const sp = c.spec, sf = SURF[c.surface];
    let v = Math.hypot(c.vx, c.vz);
    // a wall or a rival may have pushed the car: the slide carries on from where it really goes
    if (v > 0.5) c.driftDir = Math.atan2(c.vx, c.vz);
    const into = Math.max(-1, Math.min(1, steer * c.drift));
    // how hard the slide turns: full lock into the bend closes it, counter-steer straightens it
    const k = into >= 0 ? DRIFT.turnMin + (DRIFT.turnIn - DRIFT.turnMin) * into : DRIFT.turnMin * (1 + into);
    const speedK = Math.min(1, v / 3.5) / (1 + 0.028 * v);
    const grip = (1 - 0.3 * c.wear);
    c.driftDir -= c.drift * TURN * sp.turn * speedK * k * grip * h;
    const want = c.drift * DRIFT.slip * (0.75 + 0.25 * Math.max(0, into));
    c.slipNow += (want - c.slipNow) * Math.min(1, h * 7);
    // the body: further into the bend than the travel direction (the rear steps out)
    c.h = c.driftDir - c.slipNow;
    const top = sp.top * sf.top;
    if (thr > 0 && v < top) v += sp.accel * sf.acc * DRIFT.power * thr * Math.cos(c.slipNow) * (1 - (v / top) ** 2 * 0.6) * h;
    else if (thr < 0) v = Math.max(0, v + BRAKE * 0.6 * thr * h);
    v -= v * (DRIFT.drag + sf.drag) * h;
    c.vx = Math.sin(c.driftDir) * v;
    c.vz = Math.cos(c.driftDir) * v;
    c.slip = Math.sin(c.slipNow) * v * 1.6;
    if (c.id === this.wearId) c.wear = Math.min(1, c.wear + DRIFT.wear * (v / 12) * h);
  }

  /** Keeps a car on the right path: inside a fork it takes whichever route's corridor it is in. */
  private track_(c: Car): void {
    const forks = this.track.forks;
    if (!forks.length) return;
    const s = c.sMain;
    // the end of a route: back on the main path
    if (c.pathNo !== 0) {
      const fp = this.track.forks[c.pathNo - 1].path;
      if (fp.nodes[c.hint].s > fp.length - 0.6) {
        c.pathNo = 0;
        c.hint = locateAll(this.track.main, c.x, c.z).i;
        return;
      }
    }
    for (let k = 0; k < forks.length; k++) {
      const f = forks[k];
      const inside = s >= f.from - 1 && s <= f.to + 1;
      if (!inside) continue;
      const here = locate(this.pathOf(c), c.x, c.z, c.hint, 4, 8);
      const otherNo = c.pathNo === 0 ? k + 1 : 0;
      if (c.pathNo !== 0 && c.pathNo !== k + 1) continue;
      const other = otherNo === 0 ? this.track.main : f.path;
      const hint = otherNo === 0 ? nodeAt(this.track.main, s).i : nodeAt(f.path, ((s - f.from) / (f.to - f.from)) * f.path.length).i;
      const there = locate(other, c.x, c.z, hint, 10, 10);
      const dh = (here.x - c.x) ** 2 + (here.z - c.z) ** 2;
      const dt = (there.x - c.x) ** 2 + (there.z - c.z) ** 2;
      if (dt + 0.01 < dh) {
        c.pathNo = otherNo;
        c.hint = there.i;
      }
      return;
    }
  }

  private splash(c: Car): void {
    if (c.out > 0) return;
    c.out = this.splashTime;
    c.vx = c.vz = c.vy = 0;
    endDrift(c);
    this.ev('splash', c, 1);
  }

  /** After the substeps: progress, laps, timers, being stuck. */
  private after(c: Car, dt: number): void {
    c.nitroT = Math.max(0, c.nitroT - dt);
    c.boostT = Math.max(0, c.boostT - dt);
    c.wobble = Math.max(0, c.wobble - dt);
    c.ghost = Math.max(0, c.ghost - dt);
    c.bumpT += dt;
    if (c.out > 0) {
      c.out -= dt;
      if (c.out <= 0) this.respawn(c, 6);
      return;
    }
    const path = this.pathOf(c);
    const s = path.nodes[c.hint].s;
    const w = locate(path, c.x, c.z, c.hint, 2, 3);
    const sm = c.pathNo === 0 ? w.s : forkToMain(this.track.forks[c.pathNo - 1], w.s);
    let ds = sm - c.sMain;
    if (ds > this.L / 2) ds -= this.L;
    if (ds < -this.L / 2) ds += this.L;
    c.sMain = sm;
    void s;
    if (this.started) {
      c.dist += ds;
      // the line is at startS: distance is counted from it (the grid starts just behind it), and
      // only real progress along the track adds to it, so driving backwards over the line or
      // short-cutting never counts a lap
      if (!c.finished && c.dist >= (c.lap + 1) * this.L) {
        c.lap++;
        if (c.lap >= LAPS) {
          c.finished = true;
          c.finishTime = this.time;
          this.finishOrder.push(c);
          this.ev('finish', c, this.finishOrder.length);
        } else this.ev('lap', c, c.lap);
      }
      // stuck: crawling while trying to drive, or facing the wrong way for long
      const n = path.nodes[c.hint];
      const along = c.fx * n.tx + c.fz * n.tz;
      const trying = Math.abs(c.throttle) > 0.3;
      if (c.onGround && c.speed < 1.2 && trying) c.stuckT += dt; else c.stuckT = Math.max(0, c.stuckT - dt * 2);
      if (along < -0.5 && c.speed > 1) c.wrongT += dt; else c.wrongT = Math.max(0, c.wrongT - dt * 2);
      if (!c.finished && (c.stuckT > STUCK_TIME || (c.id !== 0 && c.wrongT > WRONG_TIME))) this.respawn(c, 2);
    }
  }

  /** Puts a car back on the centre of its track, `back` units behind where it is, briefly a ghost. */
  respawn(c: Car, back: number): void {
    const main = this.track.main;
    // never back over the start line on the grid: keep its progress consistent
    const s = c.sMain - back;
    let pos = pointAt(main, s, 0);
    // past a water gap or ramp, step forward onto flat ground
    for (let k = 0; k < 40; k++) {
      const nn = nodeAt(main, s + k * 0.5);
      const node = main.nodes[nn.i];
      if (!node.water && node.kind !== 'rampUp' && node.kind !== 'rampDown' && node.kind !== 'ramp') {
        pos = pointAt(main, s + k * 0.5, 0);
        const moved = k * 0.5;
        c.dist += moved - back;
        c.sMain = ((s + moved) % this.L + this.L) % this.L;
        break;
      }
    }
    const dist = c.dist;
    this.put(c, pos.x, pos.z, pos.y, Math.atan2(pos.tx, pos.tz));
    c.dist = dist;
    c.sMain = locateAll(main, pos.x, pos.z).s;
    c.out = 0;
    c.ghost = GHOST_TIME;
    this.ev('respawn', c, 1);
  }

  /** Car against car: two circles each; mass from the Body upgrade. Ghosts and different levels pass. */
  private contacts(): void {
    const cs = this.cars;
    for (let i = 0; i < cs.length; i++) {
      const a = cs[i];
      if (a.out > 0 || a.ghost > 0) continue;
      for (let j = i + 1; j < cs.length; j++) {
        const b = cs[j];
        if (b.out > 0 || b.ghost > 0) continue;
        if (Math.abs(a.y - b.y) > 0.75) continue;
        const dx0 = b.x - a.x, dz0 = b.z - a.z;
        if (dx0 * dx0 + dz0 * dz0 > 4) continue;
        for (const sa of [-1, 1]) for (const sb of [-1, 1]) {
          const ax = a.x + Math.sin(a.h) * BODY_OFF * sa, az = a.z + Math.cos(a.h) * BODY_OFF * sa;
          const bx = b.x + Math.sin(b.h) * BODY_OFF * sb, bz = b.z + Math.cos(b.h) * BODY_OFF * sb;
          const dx = bx - ax, dz = bz - az;
          const dd = Math.hypot(dx, dz);
          if (dd >= BODY_R * 2 || dd < 1e-5) continue;
          const nx = dx / dd, nz = dz / dd;
          const pen = BODY_R * 2 - dd;
          const ma = a.spec.mass, mb = b.spec.mass, tot = ma + mb;
          a.x -= nx * pen * (mb / tot); a.z -= nz * pen * (mb / tot);
          b.x += nx * pen * (ma / tot); b.z += nz * pen * (ma / tot);
          const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
          if (rv < 0) {
            const e = 0.35;
            const j2 = (-(1 + e) * rv) / (1 / ma + 1 / mb);
            a.vx -= (j2 / ma) * nx; a.vz -= (j2 / ma) * nz;
            b.vx += (j2 / mb) * nx; b.vz += (j2 / mb) * nz;
            if (-rv > 1.2) this.ev('bump', a, -rv, (ax + bx) / 2, (az + bz) / 2);
            a.bumpT = b.bumpT = 0;
          }
        }
      }
    }
  }

  private updatePickups(dt: number): void {
    for (const p of this.pickups) {
      if (!p.alive) {
        p.back -= dt;
        if (p.back <= 0) p.alive = true;
        continue;
      }
      for (const c of this.cars) {
        if (c.out > 0 || !this.started) continue;
        if ((c.x - p.x) ** 2 + (c.z - p.z) ** 2 > 0.9 || Math.abs(c.y - p.y) > 1.4) continue;
        p.alive = false;
        p.back = p.kind === 'coin' ? 9 : 12;
        if (p.kind === 'coin') c.coins++;
        else c.nitro = Math.min(9, c.nitro + 1);
        this.ev('pick', c, 1, p.x, p.z, p.kind);
        break;
      }
    }
  }

  /** Places: finished cars by order, the rest by distance covered. */
  private rank(): void {
    const order = [...this.cars].sort((a, b) => {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.finished) return this.finishOrder.indexOf(a) - this.finishOrder.indexOf(b);
      return b.dist - a.dist;
    });
    order.forEach((c, i) => (c.place = i + 1));
  }

  private ev(type: EventType, c: Car, k: number, x = c.x, z = c.z, kind?: PickupKind): void {
    this.events.push({ type, car: c, x, z, y: c.y, k, kind });
  }
}

// ---------------------------------------------------------------- AI

export interface Persona {
  /** Preferred lateral offset (share of the road's half width, + left). */
  lane: number;
  /** Corner speed margin (share of the safe speed). */
  corner: number;
  /** Chance per second to fire nitro on a straight with stock. */
  nitroRate: number;
  /** Takes the right-hand route at forks. */
  right: boolean;
  /** Pushes into rivals instead of going round. */
  bully: number;
  /** Steering noise. */
  wobble: number;
  /** Chance to drift a hairpin (0: never). */
  drift?: number;
}

/** A driver: picks a point ahead on its path, steers at it, lifts and brakes for the bends. */
export class Driver {
  private wander: number;
  private nitroCd = 2;
  private laneNow = 0;
  /** Drifting the current bend, and whether this bend was already decided. */
  private drifting = false;
  private bendSeen = false;
  /** Over the top-speed share: the rubber band and the cup set this. */
  pace = 1;
  constructor(private race: Race, readonly car: Car, readonly p: Persona, private rnd: () => number) {
    this.wander = rnd() * 10;
    this.laneNow = p.lane;
  }

  think(dt: number): Input {
    const r = this.race, c = this.car;
    const tr = r.track;
    const path = r.pathOf(c);
    const sp = Math.max(0, c.speed);
    this.wander += dt;
    // at a fork, aim for the chosen route before the split
    let s = path.nodes[c.hint].s;
    // the lane: the persona's line, a little drift, and room round the car ahead
    let lane = this.p.lane + Math.sin(this.wander * 0.37) * 0.18;
    for (const o of r.cars) {
      if (o === c || o.out > 0) continue;
      let ahead = o.dist - c.dist;
      if (ahead > 0 && ahead < 7 && Math.abs(o.y - c.y) < 0.8) {
        const side = o.d - c.d;
        if (Math.abs(side) < 1.1 && this.p.bully < 0.5) lane += side > 0 ? -0.45 : 0.45;
      }
      void ahead;
    }
    lane = Math.max(-0.62, Math.min(0.62, lane));
    this.laneNow += (lane - this.laneNow) * Math.min(1, dt * 1.6);
    const look = 2.4 + sp * 0.3;
    let target: { x: number; z: number };
    // choose the fork route: stay on the persona's side before a split
    for (const f of tr.forks) {
      if (c.pathNo === 0 && c.sMain > f.from - 14 && c.sMain < f.from + 2) {
        this.laneNow = this.p.right ? -0.9 : 0.9;
      }
    }
    const half = 0.5 * TILE;
    if (path.closed || s + look < path.length) {
      target = pointAt(path, s + look, this.laneNow * half * 0.69);
    } else {
      target = pointAt(tr.main, forkEnd(r, c) + (s + look - path.length), this.laneNow * half * 0.69);
    }
    const want = Math.atan2(target.x - c.x, target.z - c.z);
    const err = wrapPi(c.h - want);
    let steer = Math.max(-1, Math.min(1, err * 2.6 + (this.rnd() - 0.5) * this.p.wobble));
    // speed for the bends ahead: the sharpest turn in the next stretch
    const span = 5 + sp * 1.15;
    let maxK = 0, bend = 0;
    let water = false, ramp = false;
    for (let dS = 1; dS < span; dS += 1.2) {
      const a = pointAt(path.closed || s + dS + 1 < path.length ? path : tr.main, s + dS, 0);
      const b = pointAt(path.closed || s + dS + 2 < path.length ? path : tr.main, s + dS + 1, 0);
      const dk = wrapPi(Math.atan2(b.tx, b.tz) - Math.atan2(a.tx, a.tz));
      const k = Math.abs(dk);
      // a bend further away matters less (there is room to brake)
      const fade = 1 - Math.max(0, dS - 4) / (span * 1.6);
      if (k * fade > maxK) { maxK = k * fade; bend = -Math.sign(dk); }
      const node = path.nodes[nodeAt(path.closed || s + dS < path.length ? path : tr.main, s + dS).i];
      if (node?.water) water = true;
      if (node?.kind === 'rampUp') ramp = true;
    }
    // κ ≈ heading change per unit; safe speed v = sqrt(a / κ)
    const latA = 21 * c.spec.grip / 9 * this.p.corner;
    const vSafe = maxK > 0.002 ? Math.sqrt(latA / maxK) : 99;
    const vTop = c.spec.top * this.pace;
    const vWant = Math.min(vTop, vSafe);
    // the drift: in a hairpin, some drivers slide it (decided once per bend), and let go as the
    // road straightens (the charge fires as a boost)
    const hairpin = maxK > 0.15 && sp > DRIFT.minSpeed + 0.5 && !water && !ramp && c.onGround;
    if (hairpin && !this.bendSeen) {
      this.bendSeen = true;
      this.drifting = this.rnd() < (this.p.drift ?? 0);
    }
    if (maxK < 0.07) { this.bendSeen = false; this.drifting = false; }
    const slide = this.drifting && c.drift !== 0;
    const vCorner = slide ? vSafe * 1.15 : this.drifting ? vSafe * 1.06 : vSafe;
    const vWant2 = Math.min(vTop, vCorner);
    let throttle = sp < vWant2 ? 1 : sp > vWant2 * 1.12 ? -1 : 0.2;
    if (slide) throttle = sp < vWant2 ? 1 : 0.3;
    if (water || ramp) throttle = 1;
    let nitro = false;
    this.nitroCd -= dt;
    if (c.nitro > 0 && this.nitroCd <= 0 && maxK < 0.02 && sp > 4 && r.started) {
      if (this.rnd() < this.p.nitroRate * dt * 3 || (water && sp < c.spec.top * 0.85)) {
        nitro = true;
        this.nitroCd = 3 + this.rnd() * 3;
      }
    }
    // reversing out of a wall: when slow and facing far off the line
    if (c.stuckT > 0.8 || (Math.abs(err) > 1.6 && sp < 2)) {
      throttle = -1;
      steer = -steer;
      this.drifting = false;
    }
    // a slide is steered by its travel direction (the body points further in)
    if (slide) {
      // aim the travel direction at a point further along the bend; never fight the slide hard
      const far = path.closed || s + look * 1.5 < path.length ? pointAt(path, s + look * 1.5, this.laneNow * half * 0.69) : target;
      const errV = wrapPi(c.driftDir - Math.atan2(far.x - c.x, far.z - c.z));
      steer = Math.max(-1, Math.min(1, errV * 3));
      if (steer * c.drift < -0.4) steer = -0.4 * c.drift;
    }
    // start a slide only inside the corner piece, steering the bend's way
    const kind = path.nodes[c.hint].kind;
    const inCorner = kind === 'small' || kind === 'large' || kind === 'larger';
    const drift = this.drifting && inCorner && (c.drift !== 0 || Math.sign(steer) === bend);
    return { steer, throttle, nitro, drift };
  }
}

/** The steepest climb (rise per unit) of the few segments behind node i: the slope of a ramp's lip. */
function lipSlope(path: Path, i: number): number {
  const ns = path.nodes, N = ns.length;
  const at = (k: number) => ns[path.closed ? ((k % N) + N) % N : Math.max(0, Math.min(N - 1, k))];
  let slope = 0;
  for (let k = 0; k < 5; k++) {
    const a = at(i - k - 1), b = at(i - k);
    const ds = Math.hypot(b.x - a.x, b.z - a.z);
    if (ds > 1e-3) slope = Math.max(slope, (b.y - a.y) / ds);
  }
  return Math.min(0.6, slope);
}

/** Ends a slide (no boost). */
function endDrift(c: Car): void {
  c.drift = 0;
  c.driftT = 0;
  c.tier = 0;
  c.driftAge = 0;
  c.counter = 0;
  c.slipNow = 0;
}

function forkEnd(r: Race, c: Car): number {
  return c.pathNo > 0 ? r.track.forks[c.pathNo - 1].to : 0;
}

/** A tiny seeded random generator (the online host and the headless checks agree with themselves). */
export function seeded(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
