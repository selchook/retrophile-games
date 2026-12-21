// Skate Street: the autopilot (menu backdrop, store art, tests, the balance check) and a random
// player. The autopilot reads the street ahead like a decent skater: it keeps to a lane free of
// cars and riders, picks lanes with rails, ramps and stickers, times its ollies onto rails and over
// pallets and fences from the parabola, flips and grabs when the air time allows, manuals between
// pieces to keep a combo and pops off the end of rails. `noise` blurs its timing (seconds).
import { G, OLLIE_V, LANES, type TrickDef } from './defs';
import { profile, type Feature } from './course';
import { NO_INPUT, type Input, type Sim } from './sim';

export interface Skill {
  /** Timing blur of ollies (s, one standard deviation). */
  noise: number;
  /** Chance to try a flip when there is time for one. */
  tricks: number;
  /** Chance to grab in long air. */
  grab: number;
  /** Manuals between pieces. */
  manual: boolean;
  /** Pops off ramps and rail ends. */
  pop: boolean;
  /** How long a flip's safety margin is (s). */
  margin: number;
}

export const SKILL: Record<'pro' | 'good' | 'casual', Skill> = {
  pro: { noise: 0.012, tricks: 1, grab: 0.6, manual: true, pop: true, margin: 0.06 },
  good: { noise: 0.025, tricks: 0.85, grab: 0.45, manual: true, pop: true, margin: 0.1 },
  casual: { noise: 0.05, tricks: 0.5, grab: 0.3, manual: false, pop: false, margin: 0.16 },
};

const tDown = (h: number, v = OLLIE_V): number => { const d = v * v - 2 * G * h; return d < 0 ? -1 : (v + Math.sqrt(d)) / G; };

export class Bot {
  private seed: number;
  private laneCd = 0;
  private decideT = 0;
  private grabbing = false;
  private manualOn = false;
  private jitter = 0;
  private lastTarget = -1;

  constructor(private sim: Sim, private skill: Skill = SKILL.good, seed = 7) {
    this.seed = (seed >>> 0) || 7;
  }

  private rnd(): number { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  private gauss(): number { return (this.rnd() + this.rnd() + this.rnd() - 1.5) * 1.15; }

  input(dt: number): Input {
    const s = this.sim;
    if (s.state === 'bail' || s.state === 'finish' || s.state === 'over') { this.grabbing = false; this.manualOn = false; return NO_INPUT; }
    const inp: Input = { ...NO_INPUT };
    this.laneCd -= dt;
    this.decideT -= dt;
    const feats = s.nearby(2, s.speed * 2.2 + 14);
    this.planLane(feats, inp);
    if (s.state === 'ground' || s.state === 'manual') this.onGround(feats, inp);
    else if (s.state === 'air') this.inAir(feats, inp);
    else if (s.state === 'grind') this.onGrind(feats, inp);
    return inp;
  }

  // ---------------------------------------------------------------- lanes

  private inLane(f: Feature, lane: number): boolean { return Math.abs(f.x - LANES[lane]) < 0.9; }

  private quarterBefore(feats: Feature[], l: number, deck: Feature): boolean {
    const s = this.sim;
    return feats.some((f) => f.kind === 'quarter' && this.inLane(f, l) && f.d1 <= deck.d0 && f.d0 > s.d - 1 && deck.d0 - f.d1 < 10);
  }

  private value(feats: Feature[], l: number): number {
    const s = this.sim;
    let v = 0;
    for (const f of feats) {
      if (!this.inLane(f, l) || f.d0 < s.d + 3) continue;
      if (f.grind) v += 3;
      else if (f.kind === 'kicker' || f.kind === 'quarter') v += 2.5;
      else if (f.kind === 'pad') v += 0.5;
    }
    for (const st of s.course.stickers) {
      if (st.taken || st.d < s.d + 2) continue;
      if (st.d > s.d + s.speed * 2) break;
      if (st.lane === l) v += st.y > 2.5 ? 0.5 : 1;
    }
    return v;
  }

  /** Metres of lane `l` free of walls ahead of the rider (capped at `cap`). */
  private freeRun(feats: Feature[], l: number, cap: number): number {
    const s = this.sim;
    let run = cap;
    for (const f of feats) {
      if (Math.abs(f.x - LANES[l]) > f.halfW + 0.5) continue;
      const d0 = f.d0, d1 = f.d1 + (f.npc ? 1 : 0);
      if (d1 < s.d - 0.65) continue;
      const wall = f.wall || (f.kind === 'deck' && s.y < f.top - 0.15 && !this.quarterBefore(feats, l, f));
      if (!wall) continue;
      // a slow rider rolls on ahead: the rider meets it later than its place now says
      const gap = Math.max(0, d0 - s.d);
      run = Math.min(run, f.npc ? gap * s.speed / Math.max(1, s.speed - f.npc.v) : gap);
    }
    return run;
  }

  private planLane(feats: Feature[], inp: Input): void {
    const s = this.sim;
    if (this.laneCd > 0) return;
    const cap = s.speed * 2 + 10;
    const safe = s.speed * 0.6 + 3;
    const cur = s.lane;
    const runs = [0, 1, 2].map((l) => this.freeRun(feats, l, cap));
    const curOk = runs[cur] >= safe;
    if (s.state === 'grind' && curOk) return;
    let best = cur, bestV = curOk ? this.value(feats, cur) + 1.5 : runs[cur] - 1000;
    for (const l of [cur - 1, cur + 1, cur - 2, cur + 2]) {
      if (l < 0 || l > 2) continue;
      const step = l > cur ? 1 : -1;
      let ok = true;
      for (let k = cur + step; k !== l + step; k += step) {
        if (this.freeRun(feats, k, cap) < (k === l ? 2.5 : s.speed * 0.4 + 1) || this.sideHit(feats, k)) { ok = false; break; }
      }
      if (!ok) continue;
      const v = runs[l] >= safe ? this.value(feats, l) - Math.abs(l - cur) * 0.6 : runs[l] - 1000;
      if (v > bestV + (curOk ? 1.2 : 0)) { bestV = v; best = l; }
    }
    if (best !== cur) {
      if (best < cur) inp.left = true; else inp.right = true;
      this.laneCd = 0.13;
    }
  }

  /** Something low in lane k right beside the rider that a sideways move would run into. */
  private sideHit(feats: Feature[], k: number): boolean {
    const s = this.sim;
    for (const f of feats) {
      if (!this.inLane(f, k) || f.ride) continue;
      if (f.d1 < s.d - 0.65 || f.d0 > s.d + 2) continue;
      const top = f.land ? profile(f, Math.min(f.d1, Math.max(f.d0, s.d))) : f.top;
      if (s.y < top + 0.05) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- the ground

  /** The next piece in the rider's lane that needs an ollie (or the ramp it is on). */
  private nextObstacle(feats: Feature[]): Feature | null {
    const s = this.sim;
    let best: Feature | null = null;
    for (const f of feats) {
      if (!this.inLane(f, s.lane) || f.wall || f.ride) continue;
      if (f.d1 < s.d) continue;
      const top = f.land ? profile(f, Math.max(f.d0, Math.min(f.d1, s.d + 0.6))) : f.top;
      if (top <= s.y + 0.14 && f.d0 < s.d + 0.6) continue;
      if (f.kind === 'deck' && s.y < f.top - 0.2) continue;
      if (!best || f.d0 < best.d0) best = f;
    }
    return best;
  }

  private onGround(feats: Feature[], inp: Input): void {
    const s = this.sim;
    if (s.rampF) {
      if (this.skill.pop && s.rampF.d1 - s.d < 1.2) inp.ollie = true;
      this.manualOn = false;
      return;
    }
    const f = this.nextObstacle(feats);
    const v = s.speed;
    if (this.lastTarget !== (f?.id ?? -1)) { this.lastTarget = f?.id ?? -1; this.jitter = this.gauss() * this.skill.noise * v; }
    let ollieNow = false;
    if (f) {
      const dist = f.d0 - s.d;
      const rel = f.top - s.y;
      let at: number;
      if (f.grind) at = v * tDown(rel) - 1.0;
      else if (f.kind === 'steps') at = v * tDown(f.top - s.y) - 1.5;
      else if (f.kind === 'deck') at = v * tDown(rel) - 1.0;
      else at = v * (OLLIE_V / G) - (f.d1 - f.d0) / 2 - 0.1;
      if (dist <= at + this.jitter && dist > -0.3) ollieNow = true;
    }
    if (ollieNow) { inp.ollie = true; this.manualOn = false; return; }
    // a manual to carry the combo to the next piece
    if (this.skill.manual && s.comboBase > 0) {
      const next = this.nextComboPiece(feats);
      const reach = v * (s.tune.manualMax - 0.35);
      if (s.state === 'manual' || (next && next.d0 - s.d < reach + 2)) this.manualOn = s.state !== 'manual' || s.manualT < s.tune.manualMax - 0.1;
      else this.manualOn = false;
      if (s.state === 'ground' && next && next.d0 - s.d > reach + 2) this.manualOn = false;
    } else this.manualOn = false;
    inp.manual = this.manualOn;
  }

  private nextComboPiece(feats: Feature[]): Feature | null {
    const s = this.sim;
    let best: Feature | null = null;
    for (const f of feats) {
      if (!this.inLane(f, s.lane) || f.d0 < s.d) continue;
      if (!(f.grind || f.kind === 'kicker' || f.kind === 'quarter' || f.kind === 'pallet' || f.kind === 'fence')) continue;
      if (!best || f.d0 < best.d0) best = f;
    }
    return best;
  }

  // ---------------------------------------------------------------- the air

  /** Seconds until the board comes down (on a rail it will lock onto, a deck, or the ground). */
  private timeToLand(feats: Feature[]): number {
    const s = this.sim;
    let h = 0;
    // a rough first guess at the ground, then what lies there
    const t0 = (s.vy + Math.sqrt(Math.max(0, s.vy * s.vy + 2 * G * s.y))) / G;
    const at = s.d + s.speed * t0;
    for (const f of feats) {
      if (!this.inLane(f, s.lane)) continue;
      if (f.grind || f.land) if (at > f.d0 - 1 && at < f.d1 + 0.5 && f.top < s.y + 0.1) h = Math.max(h, f.top);
    }
    const d = s.vy * s.vy + 2 * G * (s.y - h);
    return d < 0 ? 0 : (s.vy + Math.sqrt(d)) / G;
  }

  private inAir(feats: Feature[], inp: Input): void {
    const s = this.sim, a = s.air!;
    const tl = this.timeToLand(feats);
    inp.manual = this.skill.manual && s.comboBase > 0;
    if (this.grabbing) {
      if (!a.grab || tl < 0.18) this.grabbing = false;
      inp.grab = this.grabbing;
      return;
    }
    if (a.flip || this.decideT > 0) return;
    this.decideT = 0.08;
    const fl: TrickDef = s.nextFlip;
    if (tl > fl.dur! + this.skill.margin + 0.04 && this.rnd() < this.skill.tricks) { inp.trick = true; return; }
    if (tl > 0.6 && this.rnd() < this.skill.grab) { this.grabbing = true; inp.grab = true; }
  }

  private onGrind(feats: Feature[], inp: Input): void {
    const s = this.sim, g = s.grind!;
    // pop off the end for a flip, if nothing waits right after it
    if (this.skill.pop && g.f.d1 - s.d < 0.9 && g.dist > 2) {
      const after = feats.some((f) => this.inLane(f, s.lane) && f !== g.f && f.d0 > g.f.d1 - 0.5 && f.d0 < g.f.d1 + 3 && !f.ride);
      if (!after) inp.ollie = true;
    }
  }
}

/** Presses buttons at random (the balance check's "no plan at all"). */
export class RandomBot {
  private seed: number;
  private grab = false;
  private manual = false;
  constructor(seed = 3) { this.seed = (seed >>> 0) || 3; }
  private rnd(): number { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  input(): Input {
    if (this.rnd() < 0.02) this.grab = !this.grab;
    if (this.rnd() < 0.02) this.manual = !this.manual;
    return {
      left: this.rnd() < 0.012, right: this.rnd() < 0.012, ollie: this.rnd() < 0.03, trick: this.rnd() < 0.03,
      grab: this.grab, manual: this.manual,
    };
  }
}
