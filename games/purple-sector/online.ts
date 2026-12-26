// Purple Sector online: what the two screens tell each other during a race (no drawing, no Phaser).
// Two players and ten rivals. Every screen drives its own car itself, so steering never waits for the
// connection; the host's screen also drives the rivals. About 20 times a second each side sends its car
// ('s'), the host with every second message its ten rivals too. The other screen draws those cars where
// they should be by now (Session.hear / guess): ahead of the last message by its age. A car's damage is
// decided on the screen that drives it; between the two players only a front wing can break.
//   room   'hi' (car and tyre) · 'pick' (circuit, laps, weather) · 'go' (the race) · 'ping' / 'pong'
//   grid   'set' (the guest's circuit is built) · 'grid' (seconds to the lights, one way's delay)
//   race   's' (cars) · 'end' (the host's table: both close the round from it)
import { TAIL_GONE, packParts, unpackParts, flat, wingGone, type Broke } from './damage';
import { TYRES, clamp, wrapPi } from './defs';
import { adrift } from './body';
import type { Car, Session } from './race';

export const SEND_MS = 50;
/** One finished car: id, time (0: out of the race), best lap (0: none). */
export type EndRow = [number, number, number];
export interface CarsMsg { t: number; a: number[]; r?: number[]; p?: number[][] }

const r1 = (v: number): number => Math.round(v * 10) / 10, r2 = (v: number): number => Math.round(v * 100) / 100, r3 = (v: number): number => Math.round(v * 1000) / 1000;
const num = (v: unknown, lo: number, hi: number): number => { const n = Number(v); return Number.isFinite(n) ? clamp(n, lo, hi) : 0; };
/** Numbers a moving car takes: distance, offset, speed, sideways speed, acceleration, angle to the road and how fast it grows, steering, flags. */
const N = 9;
const F = { boost: 1, wing: 2, out: 4, gone: 8, pit: 16, brake: 32, gas: 64 } as const;

export class Link {
  /** One way's delay (s), and how the other clock differs from ours. */
  one = 0.05; private shift = 0; private late: number[] = [];
  private acc = 0; private n = 0;
  /** The other player crossed the line (by our clock), 0 not yet. */
  peerDone = 0;
  /** `since`: seconds since the race clock last moved (a message arrives between two frames). */
  constructor(readonly seat: 0 | 1, readonly ss: Session, private send: (type: string, d: unknown) => void, private since: () => number) {}
  get peer(): Car { return this.ss.cars[1 - this.seat]; }
  /** Seconds without a word from the other screen. */
  get silence(): number { return this.quiet; }
  private quiet = 0;

  /** Every frame, in real seconds. */
  update(dt: number): void {
    this.quiet += dt; if (this.ss.phase !== 'run') return;
    if ((this.acc += dt * 1000) < SEND_MS) return; this.acc = Math.min(SEND_MS, this.acc - SEND_MS);
    const s = this.ss, m: CarsMsg = { t: r3(s.time), a: this.mine() };
    if (this.seat === 0 && this.n++ % 2 === 0) { m.r = s.cars.slice(2).flatMap((c) => this.move(c)); const p = s.cars.slice(2).filter((c) => c.damage > 0).map((c) => [c.id, ...packParts(c.parts)]); if (p.length) m.p = p; }
    this.send('s', m);
  }

  private move(c: Car): number[] {
    const tr = this.ss.track, e = wrapPi(c.h - tr.heading(c.s)), lost = adrift(c), rail = c.mode === 'ai' && !lost, rel = wrapPi(c.dir - tr.heading(c.s)), dv = c.mode === 'pit' || rail ? c.dv : c.v * Math.sin(rel), v = lost ? c.v * Math.cos(rel) : c.v;
    const flags = (c.boosting ? F.boost : 0) | (c.wing ? F.wing : 0) | (c.out ? F.out : 0) | (c.gone ? F.gone : 0) | (c.mode === 'pit' ? F.pit : 0) | (c.brake > 0.1 ? F.brake : 0) | (c.gas > 0.3 ? F.gas : 0);
    return [r2(c.dist), r2(c.d), r2(v), r2(dv), lost ? 0 : r1(c.ax), r3(e), lost ? r2(c.spinV - tr.read(tr.k, c.s) * v) : 0, r2(c.steer), flags * 4 + TYRES.indexOf(c.tyre)];
  }
  private mine(): number[] { const c = this.ss.me; return [...this.move(c), r3(c.done), isFinite(c.best) ? r3(c.best) : 0, c.penalty, r2(c.wear), c.stops, ...packParts(c.parts)]; }

  /** A message about the other screen's cars. */
  take(m: CarsMsg): void {
    const s = this.ss; this.quiet = 0; if (!m || !Array.isArray(m.a) || s.phase !== 'run') return;
    const t = num(m.t, 0, 1e5);
    // the smallest delay of the last moments is the plain way here; the rest of a delay is a late message, not an old car
    this.late.push(s.time + clamp(this.since(), 0, 0.3) - t); if (this.late.length > 30) this.late.shift(); this.shift = Math.min(...this.late) - this.one; const at = t + this.shift;
    const c = this.peer, a = m.a; this.place(c, a, 0, at);
    const done = num(a[N], 0, 1e5), best = num(a[N + 1], 0, 1e4); if (best > 0) c.best = best; c.penalty = num(a[N + 2], 0, 600); c.wear = num(a[N + 3], 0, 1); c.stops = Math.round(num(a[N + 4], 0, 50)); this.parts(c, a.slice(N + 5));
    if (done > 0) this.peerDone = c.done = Math.max(0.001, done + this.shift);
    if (this.seat === 1 && Array.isArray(m.r)) for (let i = 0; i + 2 < s.cars.length; i++) this.place(s.cars[i + 2], m.r, i * N, at);
    if (this.seat === 1 && Array.isArray(m.p)) for (const q of m.p) { const o = Array.isArray(q) ? s.cars[q[0]] : undefined; if (o?.net && o.id > 1) this.parts(o, q.slice(1)); }
  }
  private place(c: Car, a: number[], o: number, t: number): void {
    if (!c?.net || a.length < o + N) return; const f = Math.round(num(a[o + 8], 0, 1023)), b = f >> 2, len = this.ss.track.len;
    this.ss.hear(c, { t, dist: num(a[o], -600, len * 12), d: num(a[o + 1], -40, 40), v: num(a[o + 2], -60, 110), dv: num(a[o + 3], -40, 40), ax: num(a[o + 4], -60, 25), yaw: num(a[o + 5], -Math.PI, Math.PI), w: num(a[o + 6], -9, 9) });
    c.steer = num(a[o + 7], -1, 1); c.tyre = TYRES[f & 3]; c.boosting = !!(b & F.boost); c.wing = !!(b & F.wing); c.mode = b & F.pit ? 'pit' : 'ai'; c.brake = b & F.brake ? 0.8 : 0; c.gas = b & F.gas ? 1 : 0; c.gone = !!(b & F.gone);
    if (b & F.out && !c.out) { c.out = true; this.ss.ev({ t: 'out', car: c.id }); }
  }
  /** New damage on a car driven elsewhere: the same noises and bits as here. */
  private parts(c: Car, a: number[]): void {
    const p = c.parts, wing = wingGone(p), tail = p.tail >= TAIL_GONE, air = p.air.slice(), bent = p.bent.slice(), lost = p.lost; unpackParts(a, p); c.damage = Math.max(p.wing * 0.4, p.tail * 0.4, flat(p) * 0.3, Math.max(...p.bent) * 0.45, p.lost >= 0 ? 1 : 0);
    const say = (what: Broke, corner: number): void => this.ss.ev({ t: 'broke', car: c.id, what, corner });
    if (wingGone(p) > wing) say('wing', p.side > 0 ? 0 : 1); if (!tail && p.tail >= TAIL_GONE) say('tail', 2); for (let i = 0; i < 4; i++) { if (!air[i] && p.air[i]) say('flat', i); if (bent[i] < 0.2 && p.bent[i] >= 0.2) say('bent', i); } if (lost < 0 && p.lost >= 0) say('wheel', p.lost);
  }

  /** Seconds since the race was settled for one of the two (retired, or both over the line), or since the first of them finished. */
  private over = 0; private both = 0;
  /** Seconds the second of the two has to finish once the first is home. */
  get grace(): number { return 40 + this.ss.o.laps * 8; }
  /**
   * Is it time to close the race? Both home: a moment later. One out of the race: the other has won.
   * One home: the other gets `grace` seconds. The host decides; the guest only when the host has been
   * silent for long (its page sleeps) and the guest's own race is over.
   */
  settled(dt: number): boolean {
    const me = this.ss.me, o = this.peer, mine = me.done > 0 || me.out, theirs = this.peerDone > 0 || o.out; if (!mine && !theirs) return false;
    this.over += dt; if (mine && theirs) this.both += dt; if (this.seat === 1) return mine && this.quiet > 25;
    return (mine && this.quiet > 20) || (me.out || o.out ? this.over > 5 : mine && theirs ? this.both > 3 : this.over > this.grace);
  }
  table(): EndRow[] { return this.ss.classify().map((r) => [r.car.id, isFinite(r.time) ? r3(r.time) : 0, isFinite(r.car.best) ? r3(r.car.best) : 0]); }
}

/** A table from the wire, or null when it is not one. */
export function readTable(d: unknown, cars: number): EndRow[] | null {
  const o = (d as { o?: unknown } | null)?.o; if (!Array.isArray(o) || o.length !== cars) return null;
  const rows = o.map((q): EndRow => [Math.round(num(q?.[0], 0, cars - 1)), num(q?.[1], 0, 1e5), num(q?.[2], 0, 1e4)]); return new Set(rows.map((r) => r[0])).size === cars ? rows : null;
}

/** Three letters for the timing tower from a player's name; '' when the name has none the tower can show. */
export const codeOf = (name: string): string => name.replace(/[ıİ]/g, 'I').normalize('NFD').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
