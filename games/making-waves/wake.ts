// The wakeboard run. A boat tows the rider round the course at a steady speed; the rider swings out
// across the wake, holds JUMP to crouch and lets go to pop, spins with the steering while in the air,
// grabs the board, flips with a second JUMP and has to come down with the board pointing along the
// water. Rings are worth points, buoys knock the rider over. Pure numbers; view.ts draws them.
import { Course, course, RAMP, type Pose, type WakeItem } from './course';
import { HARBOURS, PLACE_POINTS, RIVALS, WAKE_FULL, clamp, damp, seeded, trickMark, type HarbourId, type Tune } from './defs';
import { waveY } from './waves';
import type { Result } from './fleet';

export const TOW_SPEED = 18.5;
export const ROPE = 13.5;
/** Farthest the rider can swing out. */
export const SWING = 9.2;
/** Where the two crests of the boat's wake run, and how high they are. */
export const CREST = 2.5;
export const CREST_H = 0.62;
const G = 13.5;
export const SPIN_RATE = 6.4;
const FLIP_TIME = 0.72;

export type TrickPart = 'ollie' | 'spin' | 'flip' | 'grab' | 'pop' | 'ramp' | 'switch';
export interface Trick {
  /** Half turns. */
  half: number;
  flips: number;
  grab: number;
  pop: boolean;
  ramp: boolean;
  points: number;
  /** The run multiplier that was applied. */
  mult: number;
  clean: boolean;
}
export interface WakeInput { steer: number; jump: boolean; grab: boolean }
export interface WakeEvents { pop?: 'ollie' | 'pop' | 'ramp'; land?: Trick; fall?: 'spin' | 'flip' | 'buoy' | 'ramp'; ring?: number; up?: boolean; flip?: boolean }

export class WakeRun {
  readonly course: Course;
  /** The tow boat: distance run and speed. */
  boat = -4;
  v = 0;
  /** The rider: sideways place and speed, height over the sea. */
  d = 1.2; vd = 0;
  y = 0; vy = 0;
  air = false;
  airTime = 0;
  /** Crouch 0..1 while JUMP is held on the water. */
  charge = 0;
  yaw = 0; yawV = 0;
  /** 0..1 through a flip (-1: none). */
  flipT = -1;
  flips = 0;
  grabbing = false;
  grabTime = 0;
  /** Riding backwards (landed on a half turn). */
  fakie = false;
  /** Seconds left in the water after a fall. */
  down = 0;
  safe = 0;
  score = 0;
  /** Clean landings in a row; the multiplier grows with it. */
  streak = 0;
  tricks = 0; falls = 0; rings = 0;
  best: Trick | null = null;
  time = 0;
  started = false;
  done = false;
  pose: Pose = { x: 0, z: 0, h: 0, k: 0 };
  boatPose: Pose = { x: 0, z: 0, h: 0, k: 0 };
  steer = 0;
  ev: WakeEvents = {};
  readonly taken = new Set<WakeItem>();
  /** The rivals' final scores, best first. */
  readonly posted: { who: number; score: number }[];
  private popped = false; private ramped = false;
  private was = false; private jumpHeld = false;
  private lastKinds: string[] = [];
  private ringRun = 0;
  private onRamp: WakeItem | null = null;
  readonly waves: number;

  constructor(readonly harbour: HarbourId, readonly tune: Tune, seed: number, readonly t0 = 0) {
    this.course = course(harbour, 'wake');
    const hb = HARBOURS.find((h) => h.id === harbour)!, i = HARBOURS.indexOf(hb);
    this.waves = hb.waves * 0.55;
    const rnd = seeded(seed * 13 + 7);
    this.posted = RIVALS.map((r, who) => ({ who, score: Math.round(((RIVAL_WAKE[i] + r.form.wake * 26000 + (rnd() - 0.5) * 700) * tune.tricks) / 10) * 10 })).sort((a, b) => b.score - a.score);
    this.locate();
  }

  get mult(): number { return 1 + Math.min(this.streak, 5) * 0.2; }
  /** How far through the run, 0..1. */
  get k(): number { return clamp(this.boat / this.course.total, 0, 1); }
  get s(): number { return this.boat - Math.sqrt(ROPE * ROPE - Math.min(this.d * this.d, 100)); }
  /** What the scoreboard of the moment says a rival has (they ride along, trick by trick). */
  live(score: number, who: number): number { const n = 9 + who, k = this.k; return k >= 1 ? score : Math.round((score * Math.floor(k * n)) / n / 10) * 10; }
  place(): number { return 1 + this.posted.filter((p) => this.live(p.score, p.who) > this.score).length; }

  update(dt: number, inp: WakeInput): void {
    this.ev = {};
    const n = Math.max(1, Math.round(dt * 60)), h = Math.min(dt, 0.1) / n;
    for (let i = 0; i < n; i++) this.tick(h, inp);
    this.locate();
  }

  private locate(): void {
    this.course.point(this.s, this.d, this.pose);
    this.course.at(this.boat, this.boatPose);
  }

  private tick(dt: number, inp: WakeInput): void {
    if (this.started) this.time += dt;
    const go = this.started && !this.done;
    this.v = damp(this.v, go ? (this.down > 0 ? 5 : TOW_SPEED) : this.done ? 4 : 0, this.down > 0 ? 3 : 1.6, dt);
    const s0 = this.s;
    this.boat += this.v * dt;
    if (this.boat >= this.course.total && !this.done) {
      if (this.air) { /* the last trick may land */ } else this.done = true;
    }
    this.safe = Math.max(0, this.safe - dt);
    this.steer = damp(this.steer, inp.steer, 10, dt);
    if (this.down > 0) {
      this.down -= dt;
      this.d = damp(this.d, 0, 1.5, dt); this.vd = 0;
      this.y = damp(this.y, -0.55, 5, dt);
      if (this.down <= 0) { this.ev.up = true; this.safe = 1.6; this.yaw = 0; this.fakie = false; this.jumpHeld = inp.jump; }
      this.was = inp.jump;
      return;
    }
    const press = inp.jump && !this.was;
    this.was = inp.jump;
    const ground = this.ground(s0);
    if (!this.air) {
      // edging: the rider leans and the rope swings them out and back
      this.vd += (this.steer * 27 - this.vd * 2.1 - this.d * 0.62) * dt;
      const d0 = this.d;
      this.d = clamp(this.d + this.vd * dt * clamp(this.v / 12, 0, 1), -SWING, SWING);
      if (Math.abs(this.d) >= SWING) this.vd *= 0.8;
      this.yaw = damp(this.yaw, 0, 10, dt);
      const floor = this.ground(this.s);
      const drop = ground.ramp && !floor.ramp && ground.y > RAMP.h * 0.6;
      this.y = drop ? ground.y : floor.y;
      if (inp.jump && !this.jumpHeld && go) this.charge = Math.min(1, this.charge + dt / 0.62);
      if (!inp.jump) this.jumpHeld = false;
      const crossing = Math.abs(Math.abs(this.d) - CREST) < 1 || (Math.abs(d0) - CREST) * (Math.abs(this.d) - CREST) < 0;
      if (drop) this.leave('ramp', 7.6 + this.charge * 2.2);
      else if (!inp.jump && this.charge > 0 && !floor.ramp) {
        if (crossing) this.leave('pop', 6.4 + this.charge * 3);
        else this.leave('ollie', 4.2 + this.charge * 2.6);
      }
    } else {
      this.airTime += dt;
      this.vy -= G * dt;
      this.y += this.vy * dt;
      this.vd *= Math.exp(-0.35 * dt);
      this.d = clamp(this.d + this.vd * dt, -SWING - 1, SWING + 1);
      // the steering spins; let go and the board drifts to the nearest straight landing
      const want = -this.steer * SPIN_RATE;
      this.yawV = damp(this.yawV, want, Math.abs(this.steer) > 0.2 ? 7 : 4, dt);
      this.yaw += this.yawV * dt;
      if (Math.abs(this.steer) < 0.2) {
        const near = Math.round(this.yaw / Math.PI) * Math.PI;
        this.yaw = damp(this.yaw, near, Math.abs(this.yaw - near) < 1.05 ? 6 : 1.5, dt);
      }
      if (press && this.flipT < 0 && this.airTime > 0.08) { this.flipT = 0; this.ev.flip = true; }
      if (this.flipT >= 0) { this.flipT += dt / FLIP_TIME; if (this.flipT >= 1) { this.flipT = -1; this.flips++; } }
      this.grabbing = inp.grab && this.airTime > 0.06;
      if (this.grabbing) this.grabTime += dt;
      const floor = this.ground(this.s).y;
      if (this.y <= floor && this.vy < 0) this.land(floor);
    }
    this.things(s0);
  }

  /** The surface under the rider: the wake's crests, or a ramp. */
  private ground(s: number): { y: number; ramp: boolean } {
    const a = Math.abs(this.d) - CREST;
    let y = CREST_H * Math.exp(-(a * a) / 0.75), ramp = false;
    this.onRamp = null;
    for (const i of this.course.items) {
      if (i.k !== 'ramp') continue;
      const p = s - i.at + RAMP.l / 2;
      if (p < 0 || p > RAMP.l || Math.abs(this.d - i.d) > RAMP.w / 2) continue;
      y = (p / RAMP.l) * RAMP.h; ramp = true; this.onRamp = i;
    }
    return { y, ramp };
  }

  private leave(kind: 'ollie' | 'pop' | 'ramp', vy: number): void {
    this.air = true; this.airTime = 0; this.vy = vy;
    this.popped = kind === 'pop'; this.ramped = kind === 'ramp';
    this.charge = 0; this.flips = 0; this.flipT = -1; this.grabTime = 0; this.yaw = 0; this.yawV = 0;
    this.jumpHeld = true;
    this.ev.pop = kind;
  }

  private land(floor: number): void {
    this.air = false; this.y = floor; this.vy = 0; this.grabbing = false;
    const near = Math.round(this.yaw / Math.PI), off = Math.abs(this.yaw - near * Math.PI) * (180 / Math.PI);
    if (this.flipT > 0.16 && this.flipT < 0.86) return this.fall('flip');
    if (this.flipT >= 0.86) this.flips++;
    this.flipT = -1;
    if (off > this.tune.landing) return this.fall('spin');
    const half = Math.abs(near);
    if (half % 2) this.fakie = !this.fakie;
    this.yaw = 0; this.yawV = 0;
    if (!half && !this.flips && this.grabTime < 0.25 && !this.popped && !this.ramped) { this.ev.land = { half: 0, flips: 0, grab: 0, pop: false, ramp: false, points: 0, mult: 1, clean: true }; return; }
    const trick: Trick = { half, flips: this.flips, grab: this.grabTime >= 0.25 ? this.grabTime : 0, pop: this.popped, ramp: this.ramped, points: 0, mult: this.mult, clean: off < 18 };
    // the same trick again and again is worth less and less
    const kind = `${half}.${this.flips}.${trick.grab ? 1 : 0}`;
    const again = this.lastKinds.filter((x) => x === kind).length;
    let p = trickPoints(trick);
    p *= [1, 0.75, 0.55, 0.45][Math.min(3, again)] * trick.mult;
    trick.points = Math.max(10, Math.round(p / 10) * 10);
    this.lastKinds.push(kind); if (this.lastKinds.length > 5) this.lastKinds.shift();
    this.score += trick.points;
    this.tricks++;
    if (half || this.flips || trick.grab) this.streak++;
    if (!this.best || trick.points > this.best.points) this.best = trick;
    this.ev.land = trick;
  }

  private fall(why: 'spin' | 'flip' | 'buoy' | 'ramp'): void {
    this.air = false; this.vy = 0; this.vd = 0; this.charge = 0; this.flipT = -1; this.grabbing = false;
    this.down = this.tune.fall; this.streak = 0; this.falls++; this.ringRun = 0;
    this.ev.fall = why;
  }

  private things(s0: number): void {
    const s = this.s;
    for (const i of this.course.items) {
      if (i.at < s0 - 1.2 || i.at > s + 1.6) continue;
      if (i.k === 'ring') {
        if (this.taken.has(i) || Math.abs(this.d - i.d) > 1.55 || Math.abs(this.y + 0.75 - i.y) > 1.7 || Math.abs(i.at - s) > 1) continue;
        this.taken.add(i); this.rings++; this.ringRun = Math.min(6, this.ringRun + 1);
        const p = 20; this.score += p; this.ev.ring = this.ringRun;
      } else if (i.k === 'buoy' && !this.taken.has(i)) {
        if (Math.abs(this.d - i.d) > 0.95 || this.y > 1.5 || this.safe > 0 || Math.abs(i.at - s) > 0.8) continue;
        this.taken.add(i);
        this.fall('buoy');
        return;
      } else if (i.k === 'ramp' && !this.taken.has(i)) {
        // into the side of the ramp
        const p = s - i.at + RAMP.l / 2;
        if (this.onRamp === i || this.air || this.safe > 0 || p < 2.6 || p > RAMP.l || Math.abs(this.d - i.d) > RAMP.w / 2 + 0.4) continue;
        this.d += Math.sign(this.d - i.d) * 0.12; this.vd *= 0.6;
      }
    }
  }

  results(): Result[] {
    const rows = [{ who: -1, value: this.score }, ...this.posted.map((p) => ({ who: p.who, value: p.score }))].sort((a, b) => b.value - a.value || a.who - b.who);
    return rows.map((r, i) => ({ ...r, place: i + 1, points: PLACE_POINTS[i] + trickMark(r.value) }));
  }

  /** Height of the sea under the rider. */
  sea(t: number): number { return waveY(this.pose.x, this.pose.z, t, this.waves); }
}

export function trickPoints(t: Pick<Trick, 'half' | 'flips' | 'grab' | 'pop' | 'ramp' | 'clean'>): number {
  let p = 40 + [0, 90, 220, 380, 580, 800, 1050, 1300][Math.min(7, t.half)] + t.flips * 260 + (t.grab ? 70 + Math.min(1.4, t.grab) * 130 : 0);
  if ((t.half > 0 ? 1 : 0) + (t.flips > 0 ? 1 : 0) + (t.grab ? 1 : 0) > 1) p *= 1.25;
  if (t.pop) p *= 1.2;
  if (t.ramp) p *= 1.1;
  if (t.clean && t.half) p += 30;
  return p;
}
/** What an average rival scores in each harbour. */
export const RIVAL_WAKE = [3600, 4500, 5400];
export { WAKE_FULL };

/** The test bot: how a decent player rides. skill 0..1. */
export class WakeBot {
  private side = 1; private rnd: () => number; private plan = { half: 1, grab: false, flip: false }; private hold = 0;
  constructor(readonly r: WakeRun, readonly skill: number, seed: number) { this.rnd = seeded(seed); }
  think(dt: number): WakeInput {
    const r = this.r, inp: WakeInput = { steer: 0, jump: false, grab: false };
    if (r.air) {
      const left = (r.vy + Math.sqrt(Math.max(0, r.vy * r.vy + 2 * G * r.y))) / G;
      const need = this.plan.half * Math.PI - Math.abs(r.yaw);
      if (need > 0.35 && left > 0.22) inp.steer = this.side;
      if (this.plan.flip && r.airTime > 0.12 && left > 0.8 && r.flipT < 0 && !r.flips) inp.jump = true;
      inp.grab = this.plan.grab && left > 0.25;
      return inp;
    }
    const next = r.course.items.find((i) => i.at > r.s + 1 && i.at < r.s + 34 && (i.k !== 'ring' || !r.taken.has(i)));
    let goal = this.side * 6;
    if (next && this.rnd() < 0.98) goal = next.k === 'buoy' ? (Math.abs(next.d - r.d) < 3 && next.at - r.s < 22 ? next.d - Math.sign(next.d) * 4 : r.d) : next.d;
    else {
      // swing out, then cut back over the wake and pop on the crest
      if (Math.abs(r.d) > 5.2 && Math.sign(r.d) === this.side) this.side = -this.side;
      this.hold = Math.abs(r.d) < 5.6 && Math.abs(r.d) > CREST + 0.4 ? 1 : this.hold;
      inp.jump = this.hold > 0 && Math.abs(r.d) > CREST - 0.3;
      if (!inp.jump) this.hold = 0;
    }
    inp.steer = clamp((goal - r.d) * 0.5 - r.vd * 0.06, -1, 1);
    void dt;
    if (!inp.jump) { const x = this.rnd() * this.skill; this.plan = { half: x > 0.62 ? 3 : x > 0.28 ? 2 : 1, grab: this.rnd() < this.skill, flip: this.rnd() < this.skill * 0.25 }; }
    return inp;
  }
}
