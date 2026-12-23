// The three events that are won on the water by being quick: the speedboat race, the sailing race and
// the airboat slalom. Holds the player's boat and the rivals', runs them, ranks them and keeps the
// clock. In the slalom everybody goes alone against the clock: the rivals' runs are worked out before
// the start and the quickest one is sailed again beside the player as a see-through ghost.
import { Course, course } from './course';
import { Craft, collide, type CraftInput } from './craft';
import { Pilot } from './pilots';
import { AIRBOAT, HARBOURS, PLACE_POINTS, RIVALS, SAILBOAT, boatDef, boatStats, clamp, seeded, timeMark, type EventKind, type HarbourId, type Tune } from './defs';

export interface Entry {
  /** -1: the player, else the index in RIVALS. */
  who: number;
  craft: Craft;
  pilot: Pilot | null;
  /** Finish time in seconds, penalties included (0: still sailing). */
  time: number;
}
export interface Result { who: number; value: number; place: number; points: number }

const STEP = 1 / 60;
/** The time that earns every mark point, and the seconds after it until none are left. */
export const PAR: Record<HarbourId, Record<'race' | 'sail' | 'slalom', [number, number]>> = {
  sunny: { race: [59, 22], sail: [66, 26], slalom: [73, 24] },
  port: { race: [62, 22], sail: [67, 26], slalom: [74, 24] },
  fjord: { race: [64, 22], sail: [68, 26], slalom: [74, 24] },
};

export interface GhostPath { x: Float32Array; z: Float32Array; h: Float32Array; w: Float32Array; prog: Float32Array; n: number; step: number }

export class Fleet {
  readonly course: Course;
  readonly entries: Entry[] = [];
  readonly me: Craft;
  time = 0;
  /** Running since the start signal. */
  started = false;
  /** Slalom: the next gate, the gates missed so far and the seconds they cost. */
  gate = 0;
  missed = 0;
  gateHit: 'clean' | 'miss' | null = null;
  /** Slalom: the rivals' finished times, and the quickest run to sail beside. */
  readonly posted: { who: number; time: number }[] = [];
  ghost: GhostPath | null = null;
  ghostWho = 0;
  bumped = 0;
  /** The sea's time: runs from the moment the boats are on the water. */
  clock: number;
  /** The event closed before the player reached the line. */
  timedOut = false;

  constructor(readonly harbour: HarbourId, readonly kind: Exclude<EventKind, 'wake'>, boat: string, readonly tune: Tune, seed: number, readonly t0 = 0) {
    this.course = course(harbour, kind);
    this.clock = t0;
    const hb = HARBOURS.find((h) => h.id === harbour)!;
    const stats = kind === 'race' ? boatStats(boatDef(boat)) : kind === 'sail' ? SAILBOAT : AIRBOAT;
    this.me = new Craft(this.course, stats, hb.waves);
    this.entries.push({ who: -1, craft: this.me, pilot: null, time: 0 });
    if (kind === 'slalom') {
      this.me.place(-9, 0);
      this.runRivals(hb.form, hb.waves, seed);
      return;
    }
    // two by two behind the line, the player in the back row
    RIVALS.forEach((r, i) => {
      const st = kind === 'race' ? { ...boatStats(boatDef('g')), turn: 1.4 } : SAILBOAT;
      const c = new Craft(this.course, st, hb.waves);
      c.pace = this.pace(r.form[kind], hb.form);
      this.entries.push({ who: i, craft: c, pilot: new Pilot(c, seed * 31 + i * 977 + 5, 0.72 + i * 0.03), time: 0 });
    });
    const gap = kind === 'sail' ? 5.4 : 4.6, side = kind === 'sail' ? 5 : 3.1;
    this.entries.slice(1).forEach((e, i) => e.craft.place(-6 - Math.floor(i / 2) * gap, (i % 2 ? 1 : -1) * side));
    this.me.place(-6 - 2 * gap, side);
    if (kind === 'race') for (const e of this.entries) e.craft.gauge = e.who < 0 ? tune.boost : 0.3;
  }

  private pace(form: number, harbour: number): number { return (BASE_PACE[this.kind as 'race' | 'sail'] + form + harbour) * this.tune.pace; }

  /**
   * The slalom against the clock: one clean run is sailed through now, and each rival's is that run
   * at their own pace. The quickest rival's is the ghost beside the player.
   */
  private runRivals(form: number, waves: number, seed: number): void {
    const c = new Craft(this.course, AIRBOAT, waves), p = new Pilot(c, seed * 17, 0.95);
    c.place(-9, 0);
    const every = 3, n = Math.ceil((60 * 120) / every);
    const g: GhostPath = { x: new Float32Array(n), z: new Float32Array(n), h: new Float32Array(n), w: new Float32Array(n), prog: new Float32Array(n), n: 0, step: STEP * every };
    let k = 0;
    for (; k < 60 * 120 && c.prog < this.course.total; k++) {
      c.step(STEP, k * STEP, p.think(STEP, []), true);
      if (k % every === 0) { const j = g.n++; g.x[j] = c.x; g.z[j] = c.z; g.h[j] = c.h; g.w[j] = c.steer; g.prog[j] = c.prog; }
    }
    const rnd = seeded(seed * 41 + 3);
    RIVALS.forEach((r, who) => this.posted.push({ who, time: (k * STEP * (SLALOM_PACE - r.form.slalom * 1.5 - form + (rnd() - 0.5) * 0.012)) / this.tune.pace }));
    this.posted.sort((a, b) => a.time - b.time);
    this.ghostWho = this.posted[0].who;
    g.step *= this.posted[0].time / (k * STEP);
    this.ghost = g;
  }

  /** Runs dt seconds with the player's input (fixed steps inside). */
  update(dt: number, inp: CraftInput): void {
    this.bumped = 0;
    this.gateHit = null;
    for (const e of this.entries) e.craft.fresh();
    const n = Math.max(1, Math.round(dt * 60)), h = Math.min(dt, 0.1) / n;
    for (let i = 0; i < n; i++) this.tick(h, inp);
  }

  /** The race boat the player takes (chosen on the harbour screen, before the start). */
  setBoat(id: string): void { if (this.kind === 'race') this.me.stats = boatStats(boatDef(id)); }

  private tick(dt: number, inp: CraftInput): void {
    this.clock += dt;
    if (this.started) this.time += dt;
    const t = this.clock, crafts = this.entries.map((e) => e.craft);
    for (const e of this.entries) {
      const c = e.craft;
      const done = c.finished;
      const i = e.pilot ? e.pilot.think(dt, crafts) : done ? this.coast(dt) : inp;
      if (e.pilot && this.kind === 'race' && !done) this.rubber(e);
      const before = c.prog;
      c.step(dt, t, i, this.started && (!done || c.prog < this.course.total + 60));
      if (e.who < 0) {
        if (this.kind === 'slalom' && this.started) this.gates(before);
        if (c.lost > 2.6) c.reset();
      } else if (c.lost > 4) c.reset();
      if (!done && c.prog >= this.course.total) {
        c.finished = true;
        e.time = this.time - (c.prog - this.course.total) / Math.max(4, c.u) + (e.who < 0 ? this.penalty : 0);
        c.boosting = false;
      }
    }
    if (this.started && !this.me.finished && this.time > this.limit()) {
      this.timedOut = this.me.finished = true;
      this.entries[0].time = this.time + (1 - clamp(this.me.prog / this.course.total, 0, 1)) * 60 + this.penalty;
    }
    for (let i = 0; i < crafts.length; i++) for (let j = i + 1; j < crafts.length; j++) {
      const v = collide(crafts[i], crafts[j], this.kind === 'sail' ? 2.3 : 1.75);
      if (v > 1 && i === 0) this.bumped = Math.max(this.bumped, v);
    }
  }

  private auto: Pilot | null = null;
  /** After the line the boat looks after itself. */
  private coast(dt: number): CraftInput { this.auto ??= new Pilot(this.me, 3, 0.8); const i = this.auto.think(dt, []); i.boost = i.slide = false; return i; }

  /** Rivals far ahead ease off a little, rivals far behind push on: the race stays a race. */
  private rubber(e: Entry): void {
    const gap = e.craft.prog - this.me.prog, r = RIVALS[e.who], hb = HARBOURS.find((h) => h.id === this.harbour)!;
    e.craft.pace = this.pace(r.form.race, hb.form) * (1 - clamp((gap - 14) / 900, -0.03, 0.05));
  }

  private gates(before: number): void {
    const q = this.course.gates[this.gate];
    if (!q || before >= q.s || this.me.prog < q.s) return;
    const ok = Math.abs(this.me.spot.d - q.d) <= q.gap;
    if (!ok) this.missed++;
    this.gateHit = ok ? 'clean' : 'miss';
    this.gate++;
  }

  /** The finish closes: 25 seconds after the last rival, 35 after the slowest slalom time. */
  private limit(): number {
    if (this.kind === 'slalom') return this.posted[this.posted.length - 1].time + 35 - this.penalty;
    let last = 0;
    for (const e of this.entries) if (e.who >= 0) { if (!e.time) return Infinity; last = Math.max(last, e.time); }
    return last + 25;
  }

  get penalty(): number { return this.missed * this.tune.miss; }
  get done(): boolean { return this.me.finished; }

  /** The player's place now (1 first). */
  place(): number {
    if (this.kind === 'slalom') {
      const t = this.me.finished ? this.entries[0].time : 0;
      return t ? 1 + this.posted.filter((p) => p.time < t).length : this.ghostGap() > 0 ? 2 : 1;
    }
    const me = this.entries[0];
    return 1 + this.entries.filter((e) => e !== me && ahead(e, me)).length;
  }

  /** Seconds to the ghost: positive means the player is behind it. */
  ghostGap(): number {
    const g = this.ghost;
    if (!g) return 0;
    let i = clamp(Math.floor(this.time / g.step), 0, g.n - 1);
    const p = this.me.prog;
    while (i > 0 && g.prog[i] > p) i--;
    while (i < g.n - 1 && g.prog[i] < p) i++;
    return this.time + this.penalty - i * g.step;
  }

  /** The final table. Boats still out there are given the time their speed promises. */
  results(): Result[] {
    let rows: { who: number; value: number }[];
    if (this.kind === 'slalom') rows = [{ who: -1, value: this.entries[0].time }, ...this.posted.map((p) => ({ who: p.who, value: p.time }))];
    else rows = this.entries.map((e) => ({ who: e.who, value: e.time || this.time + Math.max(0.2, (this.course.total - e.craft.prog) / Math.max(6, this.course.total / Math.max(20, this.time))) }));
    rows.sort((a, b) => a.value - b.value);
    const [par, slack] = PAR[this.harbour][this.kind];
    return rows.map((r, i) => ({ ...r, place: i + 1, points: PLACE_POINTS[i] + timeMark(r.value, par, slack) }));
  }
}

const ahead = (a: Entry, b: Entry): boolean => (a.time && b.time ? a.time < b.time : a.time ? true : b.time ? false : a.craft.prog > b.craft.prog);
/** The rivals' speed against the player's boats, before form and harbour. */
/** An average rival's slalom time, against one clean run. */
export const SLALOM_PACE = 1.1;
export const BASE_PACE = { race: 0.935, sail: 0.945 };
