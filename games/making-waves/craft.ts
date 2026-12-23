// How a boat moves. One body for the speedboat, the airboat and the sailing boat, the player's and the
// rivals' alike: it is pushed along its nose, slides sideways until the hull grips, rides the ramps,
// flies, lands and is held inside the marked water. No drawing here; view.ts reads the numbers.
import { Course, RAMP, RAMP_WIDE_W, polar, type Spot } from './course';
import { clamp, damp, wrapPi, type CraftStats } from './defs';
import { waveY } from './waves';

export const GRAVITY = 15;
/** The hull for collisions: half the keel's length and half the beam. */
const KEEL = 0.95, BEAM = 0.85;
/** Speed when a motor boat backs off. */
const REVERSE = 3.4;
/** Height of the ramp's lip over its foot, as a slope. */
const SLOPE = RAMP.h / RAMP.l;

export interface CraftInput {
  /** -1 left .. 1 right. */
  steer: number;
  /** The throttle (in the sailing race: the sail held in the wind). Without it the boat runs out of way. */
  gas: boolean;
  boost: boolean;
  /** The second button: power slide (speedboat), brake (airboat); at rest it backs a motor boat off. */
  slide: boolean;
}
export const IDLE: CraftInput = { steer: 0, gas: false, boost: false, slide: false };

/** What happened in a step, for sounds, sparks and the coach. */
export interface CraftEvents {
  launched?: boolean;
  landed?: number;
  pad?: boolean;
  bump?: number;
  edge?: boolean;
  /** Ran into something hard: its index in `course.solids`, and how hard. */
  hit?: number;
  hitV?: number;
  boostOn?: boolean;
}

export class Craft {
  x = 0; z = 0; y = 0;
  /** Heading: forward is (sin h, cos h). */
  h = 0;
  /** Speed along the nose and to the right. */
  u = 0; w = 0;
  vy = 0;
  air = false;
  airTime = 0;
  /** Eased steering, for the lean. */
  steer = 0;
  spot: Spot = { i: -1, s: 0, d: 0 };
  /** Distance sailed along the course since the start line (negative before it). */
  prog = 0;
  finished = false;
  time = 0;
  /** Boost gauge 0..1 and whether it burns now. */
  gauge = 0;
  boosting = false;
  /** Seconds of free push left after a boost arrow. */
  push = 0;
  sliding = false;
  /** Sail boats: the spinnaker is up; its eased shape 0..1. */
  spin = false;
  spinK = 0;
  /** The speed the sail gives now, 0..1.6 (for the dial). */
  drive = 0;
  gust = 0;
  /** Seconds spent pointing the wrong way or far off the water. */
  lost = 0;
  /** Factor on the top speed (the rivals' form and the difficulty). */
  pace = 1;
  /** Which ramp it is on (-1: none). */
  ramp = -1;
  private lastPad = -1;
  /** The float or buoy just knocked away, and how long it stays out of the way. */
  private knocked = -1; private knockT = 0;
  /** The sail is held in (sailing boats): 0 loose .. 1. */
  sheet = 0;
  readonly ev: CraftEvents = {};

  constructor(readonly course: Course, public stats: CraftStats, readonly waves: number) {}

  /** Puts the boat at s metres from the start line (negative: before it), d to the right. */
  place(s: number, d: number): void {
    const p = this.course.point(s, d);
    this.x = p.x; this.z = p.z; this.h = p.h;
    this.u = this.w = this.vy = 0;
    this.air = false;
    this.spot = this.course.project(p.x, p.z);
    this.prog = s;
    this.lost = 0;
    this.ramp = -1;
    this.y = 0;
  }

  /** Back onto the centre line where it is, slowly (after getting lost). */
  reset(): void {
    const s = this.prog;
    this.place(s, 0);
    this.prog = s;
    this.u = 6;
  }

  get speed(): number { return Math.hypot(this.u, this.w); }
  get lap(): number { return clamp(Math.floor(this.prog / this.course.len) + 1, 1, this.course.laps); }

  /** Forgets the events of the last frame (a frame may run several steps). */
  fresh(): void { const ev = this.ev; ev.launched = ev.pad = ev.edge = ev.boostOn = undefined; ev.hit = ev.hitV = undefined; ev.landed = ev.bump = undefined; }

  step(dt: number, t: number, inp: CraftInput, go: boolean): void {
    const c = this.course, st = this.stats, ev = this.ev;
    this.steer = damp(this.steer, inp.steer, 9, dt);
    const sail = c.kind === 'sail', fan = c.kind === 'slalom';

    // ---- power
    this.sliding = inp.slide && !this.air && !sail && this.u > 6;
    this.push = Math.max(0, this.push - dt);
    const burn = go && !sail && !fan && inp.boost && (this.gauge > (this.boosting ? 0 : 0.06));
    if (burn && !this.boosting) ev.boostOn = true;
    this.boosting = burn;
    if (burn) this.gauge = Math.max(0, this.gauge - 0.36 * dt);
    let top = st.vmax * this.pace, acc = st.accel;
    if (burn || this.push > 0) { top *= st.boost; acc *= 2.1; }
    if (sail) {
      this.spinK = damp(this.spinK, this.spin ? 1 : 0, 2.2, dt);
      const off = Math.abs(wrapPi(this.h - c.wind));
      let p = polar(off, false) + (polar(off, true) - polar(off, false)) * this.spinK;
      const g = this.gustAt(t);
      this.gust = damp(this.gust, g, 3, dt);
      p *= 1 + 0.26 * this.gust;
      this.drive = p;
      top *= p;
      acc *= 0.35 + p;
    }
    if (this.sliding) top *= fan ? 0.55 : 0.9;
    // off the marked water: the shallows hold the boat back
    const over = Math.abs(this.spot.d) - c.half;
    if (over > 0 && !this.air) top *= Math.max(0.42, 0.82 - over * 0.08);
    // no throttle, no way on: a boost arrow still pushes for its second
    const gas = inp.gas || burn || this.push > 0;
    if (sail) this.sheet = damp(this.sheet, gas ? 1 : 0, 5, dt);
    const idle = !go || !gas;
    if (idle) top = go && !sail && inp.slide && this.u < 6 ? -REVERSE : 0;
    if (!this.air) {
      if (idle) this.u = damp(this.u, top, over > 0 ? 2 : inp.slide && !sail ? 1.9 : sail ? 0.55 : 0.8, dt);
      else if (this.u < top) this.u = Math.min(top, this.u + acc * (1 - clamp(this.u / Math.max(top, 0.1), 0, 1) ** 2 * 0.86) * dt);
      else this.u = damp(this.u, top, over > 0 ? 2 : this.sliding && fan ? 1.6 : 0.95, dt);
    }

    // ---- turning: the nose turns, the way it was going carries on until the hull grips
    const bite = clamp(this.speed / 7, 0, 1) * (this.air ? 0.35 : 1);
    const turn = st.turn * (this.sliding ? 1.5 : 1) * (1 - 0.16 * clamp(this.u / st.vmax, 0, 1.4)) * bite;
    const dh = -this.steer * turn * dt * (this.u < -0.4 ? -1 : 1);
    this.h = wrapPi(this.h + dh);
    if (!this.air || dh) {
      // keep the velocity in the world while the nose turns under it
      const cs = Math.cos(dh), sn = Math.sin(dh), u = this.u, w = this.w;
      this.u = u * cs - w * sn;
      this.w = w * cs + u * sn;
    }
    if (!this.air) {
      const grip = st.grip * (this.sliding && !fan ? 0.42 : 1);
      const w0 = this.w;
      this.w *= Math.exp(-grip * dt);
      // most of the slide's energy goes back into the run
      this.u += (Math.abs(w0) - Math.abs(this.w)) * 0.34;
      if (!sail && !fan && go) {
        if (this.sliding && Math.abs(this.w) > 2.4) this.gauge = Math.min(1, this.gauge + (0.1 + Math.abs(this.w) * 0.018) * dt);
        else if (!burn) this.gauge = Math.min(1, this.gauge + 0.012 * dt);
      }
    }

    // ---- moving
    const fx = Math.sin(this.h), fz = Math.cos(this.h);
    this.x += (fx * this.u - fz * this.w) * dt;
    this.z += (fz * this.u + fx * this.w) * dt;
    const was = this.spot;
    this.spot = c.project(this.x, this.z, was.i);
    this.prog += c.delta(was.s, this.spot.s);
    this.crash(dt);
    this.hold(dt);
    this.ride(dt, t);
    if (c.kind === 'race' && !this.air) this.pads();

    // ---- lost: wrong way or far away
    const off = Math.abs(wrapPi(this.h - c.at(this.spot.s).h));
    if (go && !this.finished && ((off > 2.1 && this.u > 2) || Math.abs(this.spot.d) > c.half + 16)) this.lost += dt;
    else this.lost = Math.max(0, this.lost - dt * 2);
  }

  /**
   * Floats, buoys and the arches' legs. The boat is a short capsule along its keel. A float is
   * light: it is knocked aside and costs some way; a slalom buoy and the inflated arches throw the
   * boat back and turn its nose along them.
   */
  private crash(dt: number): void {
    this.knockT = Math.max(0, this.knockT - dt);
    const fx = Math.sin(this.h), fz = Math.cos(this.h), S = this.course.solids;
    for (let i = 0; i < S.length; i++) {
      const o = S[i], dx = this.x - o.x, dz = this.z - o.z;
      if (dx > 4 || dx < -4 || dz > 4 || dz < -4) continue;
      if (o.k !== 'leg' && (this.y > 1.3 || (this.knocked === i && this.knockT > 0))) continue;
      const a = clamp(-(dx * fx + dz * fz), -KEEL, KEEL), px = dx + fx * a, pz = dz + fz * a;
      const d = Math.hypot(px, pz) || 0.01, over = o.r + BEAM - d;
      if (over <= 0) continue;
      const nx = px / d, nz = pz / d, light = o.k === 'float';
      let vx = fx * this.u - fz * this.w, vz = fz * this.u + fx * this.w;
      const vn = vx * nx + vz * nz;
      if (!light) { this.x += nx * over; this.z += nz * over; }
      if (vn >= 0) continue;
      const j = -vn * (light ? 0.34 : o.k === 'buoy' ? 1.15 : 1.3), keep = light ? 0.9 : 0.82;
      vx = (vx + nx * j) * keep; vz = (vz + nz * j) * keep;
      if (!light) {
        // the nose slides off along whatever it met
        // (past an arch's leg always on the side of the open water, so nobody is caught behind one)
        const p = this.course.at(this.spot.s), inX = -Math.sign(this.spot.d) * -Math.cos(p.h), inZ = -Math.sign(this.spot.d) * Math.sin(p.h), legs = o.k === 'leg';
        const side = Math.sign(legs ? inX * -nz + inZ * nx : fx * -nz + fz * nx) || 1;
        this.h = wrapPi(this.h + wrapPi(Math.atan2(-nz * side, nx * side) - this.h) * clamp(-vn / 40, legs ? 0.12 : 0.05, 0.4));
        if (legs) { this.x += inX * dt * 9; this.z += inZ * dt * 9; }
      }
      const hx = Math.sin(this.h), hz = Math.cos(this.h);
      this.u = vx * hx + vz * hz;
      this.w = -vx * hz + vz * hx;
      if (o.k !== 'leg') { this.knocked = i; this.knockT = 0.7; }
      if (-vn > (this.ev.hitV ?? 0.8)) { this.ev.hit = i; this.ev.hitV = -vn; }
    }
  }

  /** The rope of buoys: past it the water pushes back, harder and harder. */
  private hold(dt: number): void {
    const c = this.course, over = Math.abs(this.spot.d) - (c.half + 3.5);
    if (over <= 0) return;
    const side = Math.sign(this.spot.d), p = c.at(this.spot.s);
    const k = Math.min(over, 6) * 3.2 * dt;
    this.x += Math.cos(p.h) * side * k;
    this.z -= Math.sin(p.h) * side * k;
    // turn the nose gently back along the course
    this.h = wrapPi(this.h + wrapPi(p.h + side * 0.35 - this.h) * Math.min(1, 1.6 * dt));
    this.ev.edge = true;
  }

  private ride(dt: number, t: number): void {
    const c = this.course;
    const sea = waveY(this.x, this.z, t, this.waves);
    let floor = sea, on = -1;
    if (c.kind === 'race' && !this.finished) {
      for (let i = 0; i < c.ramps.length; i++) {
        const r = c.ramps[i], a = c.delta(r.s, this.spot.s) + RAMP.l / 2;
        const hw = (r.wide ? RAMP_WIDE_W : RAMP.w) / 2;
        if (a < -0.4 || a > RAMP.l || Math.abs(this.spot.d - r.d) > hw + 0.7) continue;
        const top = (a / RAMP.l) * RAMP.h;
        if (this.ramp !== i && !this.air && a > 2.4) {
          // came at it from the side: shouldered off
          const side = Math.sign(this.spot.d - r.d) || 1, p = c.at(this.spot.s);
          this.x -= Math.cos(p.h) * side * 6 * dt; this.z += Math.sin(p.h) * side * 6 * dt;
          this.u = damp(this.u, this.stats.vmax * 0.55, 3, dt);
          if (!this.ev.bump) this.ev.bump = 0.4;
          continue;
        }
        if (this.air && this.y < top - 0.3) continue;
        on = i; floor = Math.max(sea, top);
      }
    }
    if (this.air) {
      this.airTime += dt;
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      if (c.kind === 'race') this.gauge = Math.min(1, this.gauge + 0.2 * dt);
      if (this.y <= floor && this.vy < 0) {
        this.air = false;
        this.ev.landed = -this.vy;
        this.y = floor;
        this.vy = 0;
        this.ramp = on;
      }
      return;
    }
    if (this.ramp >= 0 && on < 0 && this.y > sea + 0.9) {
      // off the lip
      this.air = true;
      this.airTime = 0;
      this.vy = clamp(this.u, 0, 34) * SLOPE * 0.92;
      this.ev.launched = true;
      this.ramp = -1;
      return;
    }
    this.ramp = on;
    this.y = on >= 0 ? floor : damp(this.y, sea, 14, dt);
  }

  private pads(): void {
    const c = this.course;
    for (let i = 0; i < c.pads.length; i++) {
      const p = c.pads[i], a = c.delta(p.s, this.spot.s);
      if (Math.abs(a) > 2.2 || Math.abs(this.spot.d - p.d) > 2.6) { if (this.lastPad === i && Math.abs(a) > 8) this.lastPad = -1; continue; }
      if (this.lastPad === i) continue;
      this.lastPad = i;
      this.push = 1;
      this.gauge = Math.min(1, this.gauge + 0.14);
      this.ev.pad = true;
    }
  }

  gustAt(t: number): number {
    let v = 0;
    for (const g of this.course.gusts) {
      const p = gustPos(this.course, g, t), r = Math.hypot(this.x - p.x, this.z - p.z);
      v = Math.max(v, clamp((g.r - r) / 3 + 0.35, 0, 1));
    }
    return v;
  }
}

/** Gusts wander a little round their place. */
export function gustPos(c: Course, g: { x: number; z: number; r: number }, t: number): { x: number; z: number } {
  const a = t * 0.21 + g.r * 7;
  return { x: g.x - Math.sin(c.wind) * Math.sin(a) * 9, z: g.z - Math.cos(c.wind) * Math.sin(a) * 9 };
}

/** Two boats that touch shove each other apart; returns how hard (0: they did not). */
export function collide(a: Craft, b: Craft, r = 1.75): number {
  const dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz, m = r * 1.15;
  if (d2 > m * m || Math.abs(a.y - b.y) > 1.6) return 0;
  const d = Math.sqrt(d2) || 0.01, nx = dx / d, nz = dz / d, over = (m - d) / 2;
  a.x -= nx * over; a.z -= nz * over; b.x += nx * over; b.z += nz * over;
  const va = [Math.sin(a.h) * a.u - Math.cos(a.h) * a.w, Math.cos(a.h) * a.u + Math.sin(a.h) * a.w];
  const vb = [Math.sin(b.h) * b.u - Math.cos(b.h) * b.w, Math.cos(b.h) * b.u + Math.sin(b.h) * b.w];
  const rel = (va[0] - vb[0]) * nx + (va[1] - vb[1]) * nz;
  if (rel <= 0) return 0.01;
  const j = rel * 0.7;
  for (const [q, v, s] of [[a, va, -1], [b, vb, 1]] as [Craft, number[], number][]) {
    const x = v[0] + nx * j * s, z = v[1] + nz * j * s;
    q.u = x * Math.sin(q.h) + z * Math.cos(q.h);
    q.w = -x * Math.cos(q.h) + z * Math.sin(q.h);
  }
  return rel;
}
