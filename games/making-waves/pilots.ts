// The rivals at the wheel. They use the same boats and the same controls as the player: they look a
// little way ahead along the course and steer there, take the ramps that lie in their lane, tack up
// the wind when they sail and aim at the middle of the slalom gates. The same pilot, at full form, is
// the test bot that proves every regatta can be won.
import { SPIN_FROM } from './course';
import { clamp, seeded, wrapPi } from './defs';
import type { Craft, CraftInput } from './craft';

export class Pilot {
  private lane: number;
  private next = 0;
  private rnd: () => number;
  private tack = 1;
  private hold = 0;
  private spinWait = 0;
  readonly inp: CraftInput = { steer: 0, gas: true, boost: false, slide: false };

  constructor(readonly c: Craft, seed: number, /** 0..1: how clean the lines are. */ readonly skill = 0.8) {
    this.rnd = seeded(seed);
    this.lane = (this.rnd() - 0.5) * c.course.half;
  }

  think(dt: number, others: Craft[]): CraftInput {
    const c = this.c, co = c.course, inp = this.inp;
    const look = 7 + c.u * 0.55;
    let d: number;
    if (co.kind === 'slalom') {
      const s = co.wrap(c.prog);
      const g = co.gates.find((q) => q.s > s + 0.5) ?? co.gates[co.gates.length - 1];
      const past = s > g.s;
      const reach = past ? look : Math.min(Math.max(g.s - s, 5), look + 7);
      this.aim(s + reach, past ? 0 : g.d);
      inp.slide = Math.abs(inp.steer) > 0.95 && c.u > 17;
      return inp;
    }
    if (co.kind === 'sail') return this.sail(dt);
    // racing: a wandering lane, drawn to the inside of the bends, to boost arrows and to ramps
    this.next -= dt;
    if (this.next <= 0) { this.next = 2.5 + this.rnd() * 3; this.lane = (this.rnd() - 0.5) * co.half * 1.1; }
    d = this.lane * (1 - this.skill * 0.5) - Math.sign(co.at(c.spot.s + look + 8).k) * co.half * 0.5 * this.skill * clamp(Math.abs(co.at(c.spot.s + look + 8).k) * 60, 0, 1);
    for (const p of co.pads) { const a = co.delta(c.spot.s, p.s); if (a > 2 && a < 34 && this.rnd() < 0.9) { d = p.d; break; } }
    for (const r of co.ramps) {
      const a = co.delta(c.spot.s, r.s), w = r.wide ? 4 : 2;
      // over it or well clear of it, never into its side
      if (a > -4 && a < 34) d = Math.abs(d - r.d) < w + 2.4 ? r.d : d;
    }
    for (const o of others) {
      if (o === c) continue;
      const a = co.delta(c.spot.s, o.spot.s);
      if (a > 0 && a < 9 && Math.abs(o.spot.d - c.spot.d) < 2.6 && o.u < c.u + 1) d += o.spot.d > c.spot.d ? -3.4 : 3.4;
    }
    // through an arch well inside its legs
    const lim = co.half * (co.arches.some((s) => { const a = co.delta(c.spot.s, s); return a > -2 && a < 36; }) ? 0.68 : 0.85);
    this.aim(c.spot.s + look, clamp(d, -lim, lim));
    const straight = Math.abs(co.at(c.spot.s + 14).k) < 0.014;
    inp.boost = c.gauge > (c.boosting ? 0.02 : 0.55) && straight;
    inp.slide = Math.abs(inp.steer) > 0.9 && this.skill > 0.85;
    return inp;
  }

  private aim(s: number, d: number): void {
    const p = this.c.course.point(s, d), c = this.c;
    const want = Math.atan2(p.x - c.x, p.z - c.z);
    // steer against the slide as well as to the heading
    const slip = Math.atan2(c.w, Math.max(4, c.u));
    this.inp.steer = clamp(-(wrapPi(want - c.h) + slip * 0.55) * 2.6, -1, 1);
  }

  private sail(dt: number): CraftInput {
    const c = this.c, co = c.course, inp = this.inp;
    const p = co.at(c.spot.s + 12);
    const off = wrapPi(p.h - co.wind);
    this.hold -= dt;
    if (Math.abs(off) < 0.62 * this.skill) {
      // up the wind: zigzag at about 46 degrees, turning at the edge of the course
      const lim = co.half * 0.68;
      if (this.hold <= 0 && ((this.tack > 0 && c.spot.d < -lim) || (this.tack < 0 && c.spot.d > lim))) { this.tack = -this.tack; this.hold = 1.5; }
      const want = co.wind + this.tack * 0.8;
      inp.steer = clamp(-wrapPi(want - c.h) * 2.2, -1, 1);
    } else {
      this.tack = off > 0 ? 1 : -1;
      this.aim(c.spot.s + 13, this.lane * 0.95 - Math.sign(p.k) * co.half * 0.2);
    }
    const deg = (Math.abs(wrapPi(c.h - co.wind)) * 180) / Math.PI;
    const wantSpin = deg > SPIN_FROM + (c.spin ? -4 : 5);
    if (wantSpin !== c.spin) { this.spinWait += dt; if (this.spinWait > 1.6 - this.skill * 1.4) { c.spin = wantSpin; this.spinWait = 0; } }
    else this.spinWait = 0;
    return inp;
  }
}
