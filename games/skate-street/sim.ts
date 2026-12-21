// Skate Street: the ride, as plain numbers at fixed steps (STEP), with no browser: the play scene,
// the bot and the balance check all run this. The rider rolls forward by itself along the street
// (d grows), changes between three lanes, ollies, flips and grabs in the air, locks onto rails,
// ledges and benches it comes down on, manuals on the ground, launches off ramps, rolls over pads,
// pallets, stairs and decks, and bails on anything it runs into or lands still flipping.
// Tricks gather in a combo (sum × the number of different tricks); a combo is banked after a short
// roll on the ground and lost in a bail. A bail costs a board; the last board ends the run.
import {
  G, OLLIE_V, LANES, FLIPS, GRABS, GRINDS, MANUAL, BIG_AIR, GRAB_TICK, GRAB_MIN, GRIND_PER_M, MANUAL_PER_S, AIR_PER_S, OLLIE_PTS,
  MULT_CAP, REPEAT_K, REPEAT_MIN, SCORE, COURSES, clamp, type Tune, type TrickDef,
} from './defs';
import { Course, profile, launchV, npcD, type Feature, type Sticker } from './course';

export interface Input {
  /** Pressed this step. */
  left: boolean;
  right: boolean;
  ollie: boolean;
  trick: boolean;
  /** Held. */
  grab: boolean;
  manual: boolean;
}
export const NO_INPUT: Input = { left: false, right: false, ollie: false, trick: false, grab: false, manual: false };

export type State = 'ground' | 'manual' | 'air' | 'grind' | 'bail' | 'finish' | 'over';
export type Surface = 'ground' | 'wood' | 'metal' | 'concrete';

export type SimEvent =
  | { e: 'lane'; dir: number }
  | { e: 'ollie'; from: State }
  | { e: 'pop' }
  | { e: 'launch'; kind: string; vy: number }
  | { e: 'trick'; id: string; kind: string }
  | { e: 'trickDone'; id: string; pts: number }
  | { e: 'grind'; id: string; f: Feature }
  | { e: 'grindEnd'; id: string; pts: number }
  | { e: 'manual' }
  | { e: 'manualEnd'; pts: number }
  | { e: 'land'; surface: Surface; air: number; big: boolean; sketchy: boolean }
  | { e: 'bail'; why: 'hit' | 'flip' | 'wall'; f: Feature | null }
  | { e: 'respawn'; cleared: number[] }
  | { e: 'sticker'; s: Sticker }
  | { e: 'bank'; pts: number; base: number; mult: number; tricks: string[] }
  | { e: 'dropped'; base: number }
  | { e: 'hint'; key: string }
  | { e: 'pass'; f: Feature }
  | { e: 'finish'; bonus: number }
  | { e: 'over' };

interface Flip { def: TrickDef; t: number }
interface Grab { def: TrickDef; t: number }

export interface Air {
  t: number;
  flip: Flip | null;
  grab: Grab | null;
  /** The ramp that launched it, if any. */
  ramp: string | null;
  /** The highest the feet got (m). */
  peak: number;
}

export interface ComboItem { id: string; pts: number }

/** How long a bail tumbles before the rider is back on a board (s). */
export const BAIL_T = 1.3;
/** Invulnerable after a respawn (s). */
export const INVULN_T = 1.9;
/** A step up the board rolls onto (m). */
const STEP_UP = 0.15;
/** Half the rider's length along the street (m). */
const HALF_L = 0.55;
/** Sideways speed of a lane change (m/s). */
const LANE_V = 13;

export class Sim {
  readonly course: Course;
  d = 0;
  x = 0;
  lane = 1;
  y = 0;
  vy = 0;
  speed: number;
  state: State = 'ground';
  stateT = 0;
  time = 0;
  lives: number;
  invuln = 0;
  /** The course's points so far (banked combos, stickers, the finish). */
  points = 0;
  stickers = 0;
  air: Air | null = null;
  grind: { f: Feature; dist: number; id: string } | null = null;
  manualT = 0;
  /** The ramp being ridden up (launch at its lip). */
  rampF: Feature | null = null;
  /** Ollie pressed on a ramp: a stronger launch. */
  popArmed = false;
  combo: ComboItem[] = [];
  comboBase = 0;
  private counts = new Map<string, number>();
  private flipIdx = 0;
  private grabIdx = 0;
  /** Seconds rolling on the ground since the last trick (the combo banks after tune.comboGrace). */
  groundT = 0;
  /** The best combo banked this course. */
  bestCombo = 0;
  bails = 0;
  over = false;
  finished = false;
  events: SimEvent[] = [];
  /** Endless: metres already paid out. */
  private paidM = 0;
  /** The highest lane change direction this step (for the view's lean). */
  laneDir = 0;
  private passed = new Set<number>();
  private lo = 0;

  constructor(readonly n: number, readonly tune: Tune, seed = 1, lives?: number) {
    this.course = new Course(n, seed);
    this.lives = lives ?? tune.boards;
    this.speed = this.targetSpeed();
    this.x = LANES[1];
  }

  get length(): number { return this.course.length; }
  get mult(): number {
    let n = 0;
    for (const id of this.counts.keys()) if (id !== 'ollie') n++;
    return clamp(n, 1, MULT_CAP);
  }
  /** The combo's live value (base × multiplier). */
  get comboValue(): number { return Math.round(this.comboBase * this.mult); }
  get progress(): number { return Number.isFinite(this.length) ? clamp(this.d / this.length, 0, 1) : 0; }
  get airborne(): boolean { return this.state === 'air'; }
  /** The flip the trick button gives next (it cycles through FLIPS within a combo). */
  get nextFlip(): TrickDef { return FLIPS[this.flipIdx % FLIPS.length]; }

  /** The speed the street wants here (m/s). */
  targetSpeed(): number {
    const T = this.tune;
    if (this.n > 0) return T.v0 + T.vPerCourse * (this.n - 1) + T.vRise * this.progress;
    return T.endlessV0 + (T.endlessVTop - T.endlessV0) * clamp(this.d / T.endlessRampM, 0, 1);
  }

  // ---------------------------------------------------------------- the step

  step(dt: number, inp: Input): void {
    if (this.over || this.finished) return;
    this.time += dt;
    this.stateT += dt;
    this.invuln = Math.max(0, this.invuln - dt);
    this.laneDir = 0;
    const target = this.targetSpeed();
    if (this.state === 'bail') this.speed = Math.max(2.5, this.speed - 9 * dt);
    else this.speed += clamp(target - this.speed, -5 * dt, 3.5 * dt);
    // lanes (any time but a bail; off a grind it is a hop to the side)
    if (this.state !== 'bail') {
      const dir = inp.left && !inp.right ? -1 : inp.right && !inp.left ? 1 : 0;
      if (dir && this.lane + dir >= 0 && this.lane + dir <= 2) {
        this.lane += dir;
        this.laneDir = dir;
        this.events.push({ e: 'lane', dir });
        if (this.state === 'grind') this.leaveGrind(4.2);
      }
    }
    const tx = LANES[this.lane];
    this.x += clamp(tx - this.x, -LANE_V * dt, LANE_V * dt);
    this.d += this.speed * dt;
    this.updateNpcs();
    if (this.n === 0) {
      this.course.extend(this.d + 220);
      if (this.course.trim(this.d)) this.lo = 0;
      const m = Math.floor(this.d);
      if (m > this.paidM) { this.points += (m - this.paidM) * SCORE.perMetre; this.paidM = m; }
    }
    for (const h of this.course.hints) if (!h.done && this.d >= h.d) { h.done = true; this.events.push({ e: 'hint', key: h.key }); }

    switch (this.state) {
      case 'ground': case 'manual': this.stepGround(dt, inp); break;
      case 'air': this.stepAir(dt, inp); break;
      case 'grind': this.stepGrind(dt, inp); break;
      case 'bail': this.stepBail(dt); break;
      default: break;
    }
    if (this.state !== 'bail') this.pickStickers();
    this.checkPasses();
    if (!this.over && Number.isFinite(this.length) && this.d >= this.length && this.state !== 'bail') this.finish();
  }

  private finish(): void {
    if (this.air?.flip) this.doneFlip();
    if (this.air?.grab) this.endGrab();
    if (this.grind) this.endGrindTrick();
    if (this.state === 'manual') this.endManualTrick();
    this.bank();
    const bonus = SCORE.finish + SCORE.perBoard * this.lives;
    this.points += bonus;
    this.finished = true;
    this.setState('finish');
    this.events.push({ e: 'finish', bonus });
  }

  private setState(s: State): void { this.state = s; this.stateT = 0; }

  // ---------------------------------------------------------------- the street around the rider

  /** The features near metre d (a moving window over the sorted list). */
  private near(back: number, ahead: number): Feature[] {
    const fs = this.course.features;
    while (this.lo < fs.length && fs[this.lo].d1 + 60 < this.d) this.lo++;
    const out: Feature[] = [];
    for (let i = Math.max(0, this.lo - 4); i < fs.length; i++) {
      const f = fs[i];
      if ((f.npc ? f.npc.at : f.d0) > this.d + ahead + 40) break;
      if (f.cleared) continue;
      if (f.d1 < this.d - back || f.d0 > this.d + ahead) continue;
      out.push(f);
    }
    return out;
  }

  /** Every feature (for the view and the bot): near the rider. */
  nearby(back: number, ahead: number): Feature[] { return this.near(back, ahead); }

  private updateNpcs(): void {
    for (const f of this.course.features) {
      if (!f.npc) continue;
      if (f.npc.at > this.d + 120 || f.d1 < this.d - 80) continue;
      const v = Math.max(this.speed, 6);
      const len = f.d1 - f.d0;
      f.d0 = npcD(f, this.d + HALF_L, v);
      f.d1 = f.d0 + len;
    }
  }

  private overlapsX(f: Feature, x = this.x): boolean { return Math.abs(x - f.x) < this.tune.hitHalf + f.halfW; }
  private overlapsD(f: Feature, d = this.d): boolean { return d + HALF_L > f.d0 && d - HALF_L < f.d1; }

  /** The highest rolling surface under the board not above `maxY` (m), and what it is. */
  support(maxY: number, d = this.d, x = this.x): { h: number; f: Feature | null } { return this.supportAt(maxY, d, x); }

  private supportAt(maxY: number, d = this.d, x = this.x): { h: number; f: Feature | null } {
    let h = 0, best: Feature | null = null;
    for (const f of this.near(2, 2)) {
      if (!f.land || Math.abs(x - f.x) > f.halfW + 0.05) continue;
      if (d < f.d0 || d > f.d1) continue;
      const p = profile(f, d);
      // a ramp is ridden up however steep its curve gets
      if (p <= maxY + (f.ride ? 0.6 : 1e-6) && p > h) { h = p; best = f; }
    }
    return { h, f: best };
  }

  /** What the rider runs into at feet height y (null: nothing). */
  private blocker(y: number): Feature | null {
    if (this.invuln > 0) return null;
    for (const f of this.near(2, 2)) {
      if (!this.overlapsX(f) || f.ride) continue;
      // a piece's far end is no wall: a board coming down behind it lands
      if (f.wall ? !this.overlapsD(f) : !(this.d + HALF_L > f.d0 && this.d < f.d1 + 0.1)) continue;
      if (f.wall) { if (y < f.top - 0.05) return f; continue; }
      // the part of a landable piece under the rider's front edge
      const top = f.land ? profile(f, clamp(this.d + HALF_L, f.d0, f.d1)) : f.top;
      if (y < top - (f.land ? STEP_UP : 0.12)) return f;
    }
    return null;
  }

  // ---------------------------------------------------------------- on the ground

  private stepGround(dt: number, inp: Input): void {
    const hit = this.blocker(this.y);
    if (hit) { this.bail(hit.wall ? 'wall' : 'hit', hit); return; }
    const sup = this.supportAt(this.y + STEP_UP);
    // a ramp under the board: ride up it, launch at its lip
    if (this.rampF && this.d >= this.rampF.d1) { this.launch(this.rampF); return; }
    if (sup.f && (sup.f.kind === 'kicker' || sup.f.kind === 'quarter')) this.rampF = sup.f;
    else if (this.rampF && this.d > this.rampF.d1 + 0.5) this.rampF = null;
    if (sup.h < this.y - 0.03) {
      // rolled off the end of something: falling
      this.toAir(0, null);
      return;
    }
    this.y = sup.h;
    if (inp.ollie) {
      if (this.rampF) { if (!this.popArmed) { this.popArmed = true; this.events.push({ e: 'pop' }); } }
      else { this.ollie(OLLIE_V); return; }
    }
    if (this.state === 'manual') {
      this.manualT += dt;
      if (!inp.manual || this.manualT >= this.tune.manualMax) { this.endManualTrick(); this.setState('ground'); this.groundT = 0; }
    } else if (inp.manual && !this.rampF) {
      this.setState('manual');
      this.manualT = 0;
      this.events.push({ e: 'manual' });
    }
    if (this.state === 'ground' && this.comboBase > 0) {
      this.groundT += dt;
      if (this.groundT >= this.tune.comboGrace) this.bank();
    }
  }

  private ollie(vy: number): void {
    if (this.state === 'manual') this.endManualTrick();
    const from = this.state;
    this.toAir(vy, null);
    this.events.push({ e: 'ollie', from });
  }

  private launch(f: Feature): void {
    const vy = launchV(f.kind, this.speed) + (this.popArmed ? 1.8 : 0);
    this.y = f.top;
    this.rampF = null;
    this.toAir(vy, f.kind);
    this.events.push({ e: 'launch', kind: f.kind, vy });
  }

  private toAir(vy: number, ramp: string | null): void {
    this.vy = vy;
    this.popArmed = false;
    this.air = { t: 0, flip: null, grab: null, ramp, peak: this.y };
    this.setState('air');
  }

  private endManualTrick(): void {
    if (this.manualT >= 0.25) {
      const pts = Math.round(MANUAL.pts + MANUAL_PER_S * this.manualT);
      this.add(MANUAL.id, pts);
      this.events.push({ e: 'manualEnd', pts });
    } else this.events.push({ e: 'manualEnd', pts: 0 });
    this.manualT = 0;
  }

  // ---------------------------------------------------------------- in the air

  private stepAir(dt: number, inp: Input): void {
    const a = this.air!;
    const prevY = this.y;
    this.vy -= G * dt;
    this.y += this.vy * dt;
    a.t += dt;
    a.peak = Math.max(a.peak, this.y);
    // tricks
    if (inp.trick && !a.flip && !a.grab) {
      const def = FLIPS[this.flipIdx % FLIPS.length];
      this.flipIdx++;
      a.flip = { def, t: 0 };
      this.events.push({ e: 'trick', id: def.id, kind: 'flip' });
    }
    if (a.flip) { a.flip.t += dt; if (a.flip.t >= a.flip.def.dur!) this.doneFlip(); }
    if (inp.grab && !a.flip && !a.grab) {
      const def = GRABS[this.grabIdx % GRABS.length];
      this.grabIdx++;
      a.grab = { def, t: 0 };
      this.events.push({ e: 'trick', id: def.id, kind: 'grab' });
    }
    if (a.grab) { a.grab.t += dt; if (!inp.grab) this.endGrab(); }
    // a rail, ledge or bench under the board: lock on
    for (const f of this.near(2, 2)) {
      if (!f.grind || this.d < f.d0 || this.d > f.d1 - 0.3) continue;
      if (Math.abs(this.x - f.x) > this.tune.grindSnap + (f.halfW > 0.3 ? f.halfW * 0.5 : 0)) continue;
      const down = this.vy <= 0 && prevY >= f.top - 0.06 && this.y <= f.top + 0.02;
      const popOn = this.vy > 0 && this.y >= f.top - 0.45 && this.y < f.top && this.d - f.d0 < 1.4;
      if (down || popOn) { this.lockGrind(f); return; }
    }
    const hit = this.blocker(this.y);
    if (hit) {
      // coming down just short of a piece's edge, a hair under its top: the board catches it
      if (!hit.wall && this.vy <= 0 && (hit.grind || hit.land)) {
        const top = hit.grind ? hit.top : profile(hit, clamp(this.d + HALF_L, hit.d0, hit.d1));
        if (top - this.y < 0.3 && this.d < hit.d0 + 0.2) {
          this.d = hit.d0 + 0.02;
          if (hit.grind) { this.lockGrind(hit); return; }
          this.land(top, hit, inp);
          return;
        }
      }
      this.bail(hit.wall ? 'wall' : 'hit', hit);
      return;
    }
    if (this.vy <= 0) {
      const sup = this.supportAt(prevY + 0.05);
      if (this.y <= sup.h) { this.land(sup.h, sup.f, inp); return; }
    }
  }

  /** The flip's remaining turn is within the landing window: it counts; otherwise false. */
  private flipOk(): boolean {
    const f = this.air?.flip;
    return !f || f.def.dur! - f.t <= this.tune.landWin;
  }

  private doneFlip(): void {
    const f = this.air!.flip!;
    this.air!.flip = null;
    this.add(f.def.id, f.def.pts);
    this.events.push({ e: 'trickDone', id: f.def.id, pts: f.def.pts });
  }

  private endGrab(): void {
    const g = this.air!.grab!;
    this.air!.grab = null;
    if (g.t < 0.12) return;
    const pts = Math.round(g.def.pts + GRAB_TICK * Math.max(0, (g.t - GRAB_MIN) * 10));
    this.add(g.def.id, pts);
    this.events.push({ e: 'trickDone', id: g.def.id, pts });
  }

  private land(h: number, on: Feature | null, inp: Input): void {
    const a = this.air!;
    if (!this.flipOk()) { this.y = h; this.bail('flip', null); return; }
    const sketchy = !!a.flip;
    if (a.flip) this.doneFlip();
    if (a.grab) this.endGrab();
    if (a.ramp && a.t > 0.45) {
      const pts = Math.round(BIG_AIR.pts + AIR_PER_S * a.t);
      this.add(BIG_AIR.id, pts);
      this.events.push({ e: 'trickDone', id: BIG_AIR.id, pts });
    } else if (a.t > 0.35 && !a.ramp) this.add('ollie', OLLIE_PTS);
    this.y = h;
    this.vy = 0;
    const surface: Surface = !on ? 'ground' : on.kind === 'deck' || on.kind === 'pallet' || on.kind === 'kicker' || on.kind === 'quarter' ? 'wood' : 'concrete';
    this.events.push({ e: 'land', surface, air: a.t, big: a.t > 0.75 || this.mult >= 3, sketchy });
    this.air = null;
    this.rampF = on && (on.kind === 'kicker' || on.kind === 'quarter') ? on : null;
    this.groundT = 0;
    if (inp.manual && !this.rampF) { this.setState('manual'); this.manualT = 0; this.events.push({ e: 'manual' }); }
    else this.setState('ground');
  }

  // ---------------------------------------------------------------- grinds

  private lockGrind(f: Feature): void {
    const a = this.air!;
    if (!this.flipOk()) { this.y = f.top; this.bail('flip', null); return; }
    if (a.flip) this.doneFlip();
    if (a.grab) this.endGrab();
    if (a.ramp && a.t > 0.45) this.add(BIG_AIR.id, Math.round(BIG_AIR.pts + AIR_PER_S * a.t));
    this.air = null;
    this.y = f.top;
    this.vy = 0;
    const def = GRINDS[f.grind!];
    this.grind = { f, dist: 0, id: def.id };
    this.setState('grind');
    this.events.push({ e: 'grind', id: def.id, f });
  }

  private stepGrind(dt: number, inp: Input): void {
    const g = this.grind!;
    g.dist += this.speed * dt;
    this.y = g.f.top;
    if (inp.ollie) { this.leaveGrind(OLLIE_V * 0.95); this.events.push({ e: 'ollie', from: 'grind' }); return; }
    if (this.d > g.f.d1) { this.leaveGrind(1.2); return; }
    const hit = this.blocker(this.y);
    if (hit && hit !== g.f) { this.bail(hit.wall ? 'wall' : 'hit', hit); }
  }

  private endGrindTrick(): void {
    const g = this.grind!;
    const def = GRINDS[g.f.grind!];
    const pts = Math.round(def.pts + GRIND_PER_M * g.dist);
    this.add(def.id, pts);
    this.events.push({ e: 'grindEnd', id: def.id, pts });
    this.grind = null;
  }

  private leaveGrind(vy: number): void {
    this.endGrindTrick();
    this.toAir(vy, null);
  }

  // ---------------------------------------------------------------- bails and respawns

  private bail(why: 'hit' | 'flip' | 'wall', f: Feature | null): void {
    if (this.state === 'manual') this.manualT = 0;
    this.grind = null;
    this.air = null;
    this.rampF = null;
    this.popArmed = false;
    if (this.comboBase > 0) this.events.push({ e: 'dropped', base: this.comboBase });
    this.resetCombo();
    this.lives--;
    this.bails++;
    this.setState('bail');
    this.events.push({ e: 'bail', why, f });
  }

  private stepBail(dt: number): void {
    // the tumble: down to whatever is under the rider
    const sup = this.supportAt(this.y + 0.05);
    if (this.y > sup.h) { this.vy -= G * dt; this.y = Math.max(sup.h, this.y + this.vy * dt); } else { this.y = sup.h; this.vy = 0; }
    if (this.stateT < BAIL_T) return;
    if (this.lives <= 0) { this.over = true; this.setState('over'); this.events.push({ e: 'over' }); return; }
    this.respawn();
  }

  /** Back on a board: the way ahead cleared, a short invulnerability. */
  respawn(): void {
    const cleared: number[] = [];
    for (const f of this.course.features) {
      if (f.cleared) continue;
      const d0 = f.d0, d1 = f.d1;
      if (d1 > this.d - 3 && d0 < this.d + 26) { f.cleared = true; cleared.push(f.id); }
    }
    this.y = 0;
    this.vy = 0;
    this.air = null;
    this.grind = null;
    this.rampF = null;
    this.invuln = INVULN_T;
    this.speed = Math.max(this.speed, this.targetSpeed() * 0.65);
    this.groundT = 0;
    this.setState('ground');
    this.events.push({ e: 'respawn', cleared });
  }

  /** The rewarded continue: one board back, then a respawn. */
  revive(): void {
    this.over = false;
    this.lives = Math.max(1, this.lives + 1);
    this.respawn();
  }

  // ---------------------------------------------------------------- the combo

  private add(id: string, pts: number): void {
    const n = this.counts.get(id) ?? 0;
    const v = Math.round(pts * Math.max(REPEAT_MIN, Math.pow(REPEAT_K, n)));
    this.counts.set(id, n + 1);
    this.comboBase += v;
    this.combo.push({ id, pts: v });
    this.groundT = 0;
  }

  private bank(): void {
    if (this.comboBase <= 0) { this.resetCombo(); return; }
    const mult = this.mult, total = Math.round(this.comboBase * mult);
    this.points += total;
    this.bestCombo = Math.max(this.bestCombo, total);
    this.events.push({ e: 'bank', pts: total, base: this.comboBase, mult, tricks: this.combo.map((c) => c.id) });
    this.resetCombo();
  }

  private resetCombo(): void {
    this.combo = [];
    this.comboBase = 0;
    this.counts.clear();
    this.flipIdx = 0;
    this.grabIdx = 0;
    this.groundT = 0;
  }

  // ---------------------------------------------------------------- stickers and passing

  private pickStickers(): void {
    const body = this.y + 0.8;
    for (const s of this.course.stickers) {
      if (s.taken || s.d < this.d - 1.2) continue;
      if (s.d > this.d + 1.2) break;
      if (Math.abs(s.d - this.d) < 0.95 && Math.abs(s.x - this.x) < 0.95 && Math.abs(s.y - body) < 1.05) {
        s.taken = true;
        this.stickers++;
        this.points += SCORE.sticker;
        this.events.push({ e: 'sticker', s });
      }
    }
  }

  private checkPasses(): void {
    for (const f of this.near(3, 1)) {
      if (!f.npc || this.passed.has(f.id) || f.d1 > this.d - HALF_L) continue;
      this.passed.add(f.id);
      if (Math.abs(f.x - this.x) < 2.6) this.events.push({ e: 'pass', f });
    }
  }
}

/** Sanity: a course's id exists. */
export const courseExists = (n: number): boolean => n === 0 || (n >= 1 && n <= COURSES.length);
