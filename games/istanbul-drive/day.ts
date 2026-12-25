// Istanbul Drive: a working day: the clock, the weather, who offers which job where, how well it is done, what it pays
// and what the driver is fined. Pure and seeded; the scene shows it and the checks play it with a test driver.
import type { CarId } from './cars';
import { Guide } from './guide';
import type { Breach } from './law';
import { spotOn, type Places, type Spot, type Step } from './places';
import type { Net, Way } from './route';
import type { Kind as House } from './venues';

export type Kind = 'ride' | 'parcel' | 'rally' | 'photo' | 'order' | 'errand' | 'guest';
export const KINDS: Kind[] = ['ride', 'parcel', 'rally', 'photo', 'order', 'errand', 'guest'];
/** Part of these is done on foot: fetched from a counter, met in a room, handed over at a door. */
export const WALKS: Kind[] = ['order', 'errand', 'guest'];
export interface Offer { id: number; kind: Kind; at: Spot; stops: Spot[]; /** For each stop where one goes on foot from there, or null: the car is enough. */ feet: (Step | null)[]; /** Metres and seconds at the limit, start to end. */ len: number; time: number; pay: number; /** Who asks: a number for a name and a voice. */ who: number; /** Rally: metres and seconds from the start to each gate. */ gates: { d: number; t: number }[]; born: number }
export interface Job extends Offer { /** Which stop comes next. */ i: number; t: number; /** 1 … 0: how calm the passenger is, how whole the parcel. */ care: number; /** Seconds the parcel may take. */ limit: number; /** Rally: seconds off at each gate passed. */ off: number[] }
export interface Me { x: number; z: number; yaw: number; kmh: number; ax: number; az: number; health: number; /** The hardest knock of this moment, m/s. */ knock: number; /** Street furniture felled, people who had to jump. */ felled: number; scared: number; onRoof: boolean; /** Standing at a red light. */ red: boolean; /** The driver out of the car: where, how fast; null at the wheel. */ foot: { x: number; z: number; v: number } | null; /** Whoever is to be driven sits in the car. */ aboard: boolean }
export type Ev =
  | { k: 'take'; job: Job } | { k: 'stop'; job: Job; last: boolean } | { k: 'foot'; job: Job; step: Step; last: boolean } | { k: 'gate'; job: Job; off: number } | { k: 'word'; job: Job; say: 'hard' | 'knock' | 'calm' | 'late' | 'broken' }
  | { k: 'done'; job: Job; stars: number; pay: number; tip: number; streak: number } | { k: 'fine'; why: 'red' | 'wrong' | 'fast' | 'street' | 'people' | 'crash'; sum: number; kmh?: number; limit?: number }
  | { k: 'fixed'; sum: number } | { k: 'whole' } | { k: 'tow'; sum: number; to: Spot } | { k: 'goal' } | { k: 'hour'; h: number } | { k: 'end'; win: boolean };

export const RANKS = [{ goal: 500 }, { goal: 850 }, { goal: 1250 }, { goal: 1750 }] as const;
/** Real seconds of an hour in the game: a day from eight to midnight takes fourteen minutes. */
export const HOUR = 52.5; export const DAWN = 8; export const DUSK = 24;
/** What each car is good for: a share of the pay. */
export const FIT: Record<CarId, Record<Kind, number>> = { leylak: { ride: 1, parcel: 1, rally: 1.5, photo: 1.3, order: 1, errand: 1.05, guest: 1.1 }, poyraz: { ride: 1.2, parcel: 1.15, rally: 1.1, photo: 1.2, order: 1.3, errand: 1.15, guest: 1.3 }, mehtap: { ride: 1.9, parcel: 1.1, rally: 1.25, photo: 1.7, order: 1.15, errand: 1.4, guest: 2 }, lodos: { ride: 1.35, parcel: 1.45, rally: 1.1, photo: 1.2, order: 1.2, errand: 1.4, guest: 1.4 }, kackar: { ride: 1.05, parcel: 1.3, rally: 1.2, photo: 1.6, order: 1.05, errand: 1.1, guest: 1 } };
export const FINE = { red: 60, wrong: 50, fast: 60, street: 25, people: 40, crash: 40, tow: 250 } as const;
export const fixPrice = (health: number): number => (health > 0.985 ? 0 : 10 * Math.max(2, Math.round((1 - health) * 26)));
const round5 = (v: number): number => Math.round(v / 5) * 5, clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v)), smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** How good the light is for a picture: best round sunset, good at dusk and in the morning. */
export function lightFor(h: number, rain: number): number { const sun = Math.exp(-(((h - 17.9) / 0.9) ** 2)), dusk = Math.exp(-(((h - 19) / 0.6) ** 2)), dawn = Math.exp(-(((h - 8.2) / 0.9) ** 2)); return clamp(0.42 + 0.58 * Math.max(sun, dusk * 0.8, dawn * 0.75) - rain * 0.25 + (h > 20 ? 0.08 : 0)); }

export class Day {
  hour = DAWN; earned = 0; income = 0; fines = 0; done = 0; best = 0; streak = 0; offers: Offer[] = []; job: Job | null = null; over = false; won = false; /** 0 … 1: how long the car has stood where it should. */ hold = 0; /** Places photographed today. */ shot = new Set<string>(); readonly guide: Guide; stars: number[] = [];
  private ids = 1; private rng: () => number; private wait = 0; private spells: { a: number; b: number; r: number }[] = []; private quiet = 0; private hurt = 0; private roof = 0; private hitCalm = 0; private ran = 0; private dry = 0; private left = false; private word = 0;
  constructor(readonly net: Net, readonly places: Places, readonly o: { seed: number; rank: number; car: CarId; free?: boolean }) {
    let a = (o.seed * 2654435761) >>> 0; this.rng = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; this.guide = new Guide(net);
    if (this.rng() < 0.45) { const from = 9 + this.rng() * 11; this.spells.push({ a: from, b: from + 1.8 + this.rng() * 3.5, r: 0.45 + this.rng() * 0.55 }); }
  }
  get goal(): number { return RANKS[Math.min(RANKS.length - 1, this.o.rank)].goal; }
  rainAt(h: number): number { let r = 0; for (const s of this.spells) r = Math.max(r, s.r * smooth(s.a, s.a + 0.6, h) * (1 - smooth(s.b, s.b + 0.8, h))); return r; }
  /** Where the car should stand now: the next stop, or the offer it is at. */
  get target(): Spot | null { return this.job ? this.job.stops[this.job.i] : null; }
  /** Where the driver should go on foot now, if the next stop asks for it. */
  get step(): Step | null { return this.job?.feet[this.job.i] ?? null; }

  // ---------------------------------------------------------------- offers

  /** An old or distant offer goes to someone else, but never one the player is heading for: it is the one on the map's way, or close by. */
  private stays(o: Offer, me: Me): boolean { const d = Math.hypot(o.at.x - me.x, o.at.z - me.z); return this.guide.to === o.at || d < 450 || (d < (o.kind === 'photo' ? 1500 : 800) && this.hour - o.born < 5); }
  private next(me: Me): void {
    const R = this.rng, have = (k: Kind): number => this.offers.filter((o) => o.kind === k).length; if (have('ride') && this.places.venues.length && this.offers.filter((o) => WALKS.includes(o.kind)).length < 2 && R() < 0.6) { this.onFoot(WALKS[Math.floor(R() * 3)], me, have); return; }
    let kind: Kind = !have('ride') ? 'ride' : !have('parcel') ? 'parcel' : R() < 0.4 ? 'rally' : R() < 0.45 ? 'photo' : R() < 0.5 ? 'ride' : 'parcel'; if (kind === 'rally' && have('rally')) kind = 'ride';
    const start = this.net.under(me.x, me.z, me.yaw, 80); if (!start) return; const dir = start.dir;
    let at: Spot | null = null; if (kind === 'photo') { const l = this.places.views.filter((v) => !this.shot.has(v.name.tr) && !this.offers.some((o) => o.at === v) && Math.hypot(v.x - me.x, v.z - me.z) > 60).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z)); at = l[0] ?? null; if (!at || Math.hypot(at.x - me.x, at.z - me.z) > 900) return; }
    else { const a = R() * 6.283, r = 80 + R() * (230 + this.dry * 40), hit = this.net.map.nearest(me.x + Math.sin(a) * r, me.z + Math.cos(a) * r, 90, (e) => e.net && e.len > 40 && e.cls < 7 && (!!this.net.easy[e.id * 2] || !!this.net.easy[e.id * 2 + 1])); if (!hit) return; const q = this.net.easy[hit.e.id * 2 + (R() < 0.5 ? 1 : 0)] && this.net.easy[hit.e.id * 2 + 1] && R() < 0.5 ? -1 : this.net.easy[hit.e.id * 2] ? 1 : -1; at = spotOn(this.net, hit.e, hit.s, q); if (!this.net.map.inside(at.x, at.z)) return; }
    if (this.offers.some((o) => Math.hypot(o.at.x - at!.x, o.at.z - at!.z) < 90) || (this.target && Math.hypot(this.target.x - at.x, this.target.z - at.z) < 60)) return;
    const near = this.net.way(start.e, start.s, dir, at.e, at.s); if (!near || near.len > (kind === 'photo' ? 1500 : 620 + this.dry * 60)) return;
    if (kind === 'photo') { this.offers.push({ id: this.ids++, kind, at, stops: [], feet: [], len: 0, time: 0, pay: round5(75 * FIT[this.o.car].photo), who: Math.floor(R() * 1e6), gates: [], born: this.hour }); return; }
    // where to: often a place everybody knows
    const n = kind === 'parcel' ? 1 + Math.floor(R() * (this.o.car === 'lodos' ? 3 : 2.4)) : 1, stops: Spot[] = []; let from = at, len = 0, time = 0, way: Way | null = null;
    for (let k = 0; k < n; k++) {
      let to: Spot | null = null; for (let i = 0; i < 14 && !to; i++) { const c = R() < (kind === 'parcel' ? 0.35 : 0.7) ? this.places.known[Math.floor(R() * this.places.known.length)] : this.places.street(R), d = Math.hypot(c.x - from.x, c.z - from.z), far = kind === 'rally', most = n > 1 ? 420 : far ? 1300 : 820, least = n > 1 ? 140 : far ? 550 : 300; if (d < least || d > most || c.e === from.e) continue; const w = this.net.way(from.e, from.s, from.dir, c.e, c.s); if (!w || w.len > most * 1.45) continue; to = c; way = w; }
      if (!to || !way) return; len += way.len; time += way.time; stops.push(to); from = to;
    }
    let gates: Offer['gates'] = []; if (kind === 'rally' && way) { const G = this.gates(way, stops[0]); stops.length = 0; stops.push(...G.spots); gates = G.at; time = gates[gates.length - 1].t; if (stops.length < 3 || gates[0].d / gates[0].t < 7.2) return; }
    const base = kind === 'ride' ? 70 + len * 0.14 : kind === 'parcel' ? 50 + len * 0.12 + 25 * n : 70 + len * 0.13; this.offers.push({ id: this.ids++, kind, at, stops, feet: [], len, time, pay: round5(base * FIT[this.o.car][kind]), who: Math.floor(R() * 1e6), gates, born: this.hour });
  }
  /** A job from one of the houses of taste: something to fetch and hand over, or somebody to meet. */
  private onFoot(kind: Kind, me: Me, have: (k: Kind) => number): void {
    const R = this.rng, P = this.places, h = this.hour, shops: House[] = ['butik', 'terzi', 'canta', 'mucevher'], eats: House[] = ['kafe', 'lokanta']; if (have(kind) || (kind === 'errand' && (h < 9.5 || h > 21))) return; const good = kind === 'order' ? eats : kind === 'errand' ? shops : [...eats, 'terzi', 'mucevher'] as House[], V = P.venues.filter((v) => { const d = Math.hypot(v.x - me.x, v.z - me.z); return good.includes(v.kind) && d > 70 && d < 520 + this.dry * 40; }); if (!V.length) return;
    const v = V[Math.floor(R() * V.length)], at = P.kerb(v), start = this.net.under(me.x, me.z, me.yaw, 80); if (!at || !start || this.offers.some((o) => Math.hypot(o.at.x - at.x, o.at.z - at.z) < 60)) return; const near = this.net.way(start.e, start.s, start.dir, at.e, at.s); if (!near || near.len > 760 + this.dry * 60) return;
    const stops: Spot[] = [at], feet: (Step | null)[] = [P.step(v, kind === 'guest' ? 'guest' : 'counter')]; let len = 0, time = 0, from = at; const add = (to: Spot, step: Step | null, most: number): boolean => { const w = this.net.way(from.e, from.s, from.dir, to.e, to.s); if (!w || w.len > most || w.len < 90) return false; len += w.len; time += w.time; stops.push(to); feet.push(step); from = to; return true; };
    const other = (kinds: House[], least: number, most: number, what: Step | null | 'counter', far: number): boolean => { const L = P.venues.filter((q) => { const d = Math.hypot(q.x - from.x, q.z - from.z); return q !== v && kinds.includes(q.kind) && d > least && d < most; }); for (let i = 0; i < 8 && L.length; i++) { const q = L[Math.floor(R() * L.length)], k = P.kerb(q); if (k && add(k, what === 'counter' ? P.step(q, 'counter') : what, far)) return true; } return false; };
    if (kind === 'errand' && !other(shops.filter((q) => q !== v.kind), 90, 460, 'counter', 900)) return;
    if (kind === 'guest') { let ok = false; if (R() < 0.45) ok = other(['lokanta', 'kafe'], 420, 1300, null, 2100); for (let i = 0; i < 12 && !ok; i++) { const c = P.known[Math.floor(R() * P.known.length)], d = Math.hypot(c.x - from.x, c.z - from.z); if (d > 380 && d < 1250 && c.e !== from.e) ok = add(c, null, 1900); } if (!ok) return; }
    else if (!(kind === 'order' && R() < 0.35 && other(shops, 260, 800, 'counter', 1300))) { let ok = false; for (let i = 0; i < 5 && !ok; i++) { const q = P.home(R, from, 180, 720); if (q) ok = add(q.spot, q.step, 1300); } if (!ok) return; }
    const base = kind === 'order' ? 105 + len * 0.13 : kind === 'errand' ? 165 + len * 0.13 : 125 + len * 0.15; this.offers.push({ id: this.ids++, kind, at, stops, feet, len, time, pay: round5(base * FIT[this.o.car][kind]), who: Math.floor(R() * 1e6), gates: [], born: this.hour });
  }
  /** Gates along a way for the regularity run: every three to four hundred metres, at a steady pace. */
  private gates(w: Way, end: Spot): { spots: Spot[]; at: { d: number; t: number }[] } {
    const net = this.net, n = Math.max(3, Math.min(5, Math.round(w.len / 380))), spots: Spot[] = [], at: { d: number; t: number }[] = [], pace = w.len / (w.time * 1.15 + 6); let k = 1, run = 0;
    w.legs.forEach((l, i) => { const e = net.edge(l), d = net.dir(l), a = i === 0 ? w.s0 : d > 0 ? 0 : e.len, b = i === w.legs.length - 1 ? w.s1 : d > 0 ? e.len : 0, L = Math.max(0, (b - a) * d); while (k < n && run + L >= (w.len * k) / n) { const s = spotOn(net, e, a + d * ((w.len * k) / n - run), d as 1 | -1), dd = run + (s.s - a) * d; spots.push(s); at.push({ d: dd, t: dd / pace }); k++; } run += L; });
    spots.push(end); at.push({ d: w.len, t: w.len / pace }); return { spots, at };
  }

  // ---------------------------------------------------------------- the day goes on

  private pay(n: number): void { this.earned = Math.max(0, this.earned + n); if (n > 0) this.income += n; else this.fines -= n; }
  private fine(why: 'red' | 'wrong' | 'fast' | 'street' | 'people' | 'crash', sum: number, out: Ev[], x: { kmh?: number; limit?: number } = {}): void { if (this.o.free) sum = 0; const before = this.earned; this.pay(-sum); out.push({ k: 'fine', why, sum, ...x }); if (before >= this.goal && this.earned < this.goal) this.ran = 0; }
  /** Takes the offer the car stands at. */
  take(o: Offer, me: Me): Job { this.offers = this.offers.filter((q) => q !== o); const j: Job = (this.job = { ...o, i: 0, t: 0, care: 1, limit: o.time * 1.9 + 24 * o.stops.length + 25 + 34 * o.feet.filter(Boolean).length, off: [] }); this.quiet = 4; this.lead(me); return j; }
  /** The way to the next stop; none when the car already stands where one goes on by foot. */
  private lead(me: Me): void { const j = this.job, s = j?.stops[j.i]; if (!j || !s) return; this.guide.set(j.feet[j.i] && Math.hypot(s.x - me.x, s.z - me.z) < 22 ? null : s, me.x, me.z, me.yaw); }
  /** Puts the running job down. */
  drop(): void { this.job = null; this.guide.set(null); this.streak = 0; }
  /** The nearest offer and how far it is. */
  near(x: number, z: number): { o: Offer; d: number } | null { let b: { o: Offer; d: number } | null = null; for (const o of this.offers) { const d = Math.hypot(o.at.x - x, o.at.z - z); if (!b || d < b.d) b = { o, d }; } return b; }
  private at(s: Spot, me: Me): boolean { const d = Math.hypot(s.x - me.x, s.z - me.z); if (d < 7.5) return true; if (d > 16) return false; const p = this.net.map.along(s.e, s.s), dx = me.x - p.x, dz = me.z - p.z; return Math.abs(dx * p.tx + dz * p.tz) < 7.5 && Math.abs(-dx * p.tz + dz * p.tx) < s.e.w / 2 + 2.5; }

  run(dt: number, me: Me, laws: Breach[]): Ev[] {
    const out: Ev[] = []; if (this.over) return out; const was = this.hour, j = this.job, free = !!this.o.free; if (!free) this.hour += dt / HOUR; if (Math.floor(this.hour) !== Math.floor(was)) out.push({ k: 'hour', h: Math.floor(this.hour) % 24 }); if (Math.abs(me.kmh) > 12) this.quiet -= dt; this.hitCalm -= dt; this.word -= dt; const goal = this.earned >= this.goal;
    for (const b of laws) this.fine(b.k, b.k === 'fast' ? FINE.fast + 20 * Math.floor((b.kmh - b.limit) / 15) : FINE[b.k], out, b.k === 'fast' ? { kmh: b.kmh, limit: b.limit } : {});
    if (me.felled) this.fine('street', FINE.street * me.felled, out); if (me.scared) this.fine('people', FINE.people, out); if (me.knock > 2.6 && this.hitCalm <= 0) { this.hitCalm = 2.5; this.fine('crash', FINE.crash, out); }
    this.guide.update(dt, me.x, me.z, me.yaw);
    // offers come and go
    if (!j && !free) { this.wait -= dt; if (this.wait <= 0) { this.wait = 0.25; this.offers = this.offers.filter((o) => this.stays(o, me)); if (this.offers.length < 5) { const n = this.offers.length; this.next(me); this.dry = this.offers.length > n ? 0 : Math.min(20, this.dry + 0.5); } } }
    const spot = j ? j.stops[j.i] ?? null : null, still = Math.abs(me.kmh) < 3.5 && !me.foot;
    if (!j) {
      const n = this.near(me.x, me.z), here = n && this.at(n.o.at, me) ? n.o : null; if (here) { this.hold = still ? Math.min(1, this.hold + dt / 0.8) : Math.max(0, this.hold - dt * 2); if (this.hold >= 1) { this.hold = 0; const job = this.take(here, me); out.push({ k: 'take', job }); if (here.kind === 'photo') this.finish(me, out); } }
      else { const w = this.places.shops.find((s) => this.at(s, me)); const cost = free ? 0 : fixPrice(me.health), need = fixPrice(me.health) > 0; if (w && (need || still)) { this.hold = still && !this.left ? Math.min(1, this.hold + dt / 1.4) : Math.max(0, this.hold - dt * 2); if (this.hold >= 1) { this.hold = 0; this.left = true; if (need) { if (cost) this.fixed(cost); out.push({ k: 'fixed', sum: cost }); } else out.push({ k: 'whole' }); } } else { this.left = false; this.hold = Math.max(0, this.hold - dt * 2); } }
    } else if (spot) {
      if (j.kind !== 'rally' || !me.red) j.t += dt; this.care(j, dt, me, out); const step = j.feet[j.i] ?? null, here = this.at(spot, me);
      if (j.kind === 'rally') { if (here) { const off = j.t - j.gates[j.i].t; j.off.push(off); j.i++; out.push({ k: 'gate', job: j, off }); if (j.i >= j.stops.length) this.finish(me, out); else this.guide.set(j.stops[j.i], me.x, me.z, me.yaw); } }
      else if (step) { // on foot
        const f = me.foot, there = !!f && f.v < 1.3 && Math.hypot(f.x - step.x, f.z - step.z) < (step.what === 'counter' ? 0.95 : 1.05); this.hold = there ? Math.min(1, this.hold + dt / 0.55) : Math.max(0, this.hold - dt * 2); if (this.hold >= 1) { this.hold = 0; j.i++; const last = j.i >= j.stops.length; out.push({ k: 'foot', job: j, step, last }); if (last) this.finish(me, out); else this.lead(me); }
        else if (!this.guide.to && !me.foot && Math.hypot(spot.x - me.x, spot.z - me.z) > 45) this.guide.set(spot, me.x, me.z, me.yaw); else if (this.guide.to === spot && here && still) this.guide.set(null);
      } else { const seated = me.aboard || (j.kind !== 'ride' && j.kind !== 'guest'); this.hold = here && still && seated ? Math.min(1, this.hold + dt / 0.8) : Math.max(0, this.hold - dt * 2); if (this.hold >= 1) { this.hold = 0; j.i++; const last = j.i >= j.stops.length; out.push({ k: 'stop', job: j, last }); if (last) this.finish(me, out); else this.lead(me); } }
    }
    // the car itself: beyond repair by the road, or on its roof
    this.hurt = me.health < 0.1 ? this.hurt + dt : 0; this.roof = me.onRoof ? this.roof + dt : 0; if (this.hurt > 1.5 || this.roof > 4) { this.hurt = this.roof = 0; const to = [...this.places.shops].sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; if (this.job) this.drop(); const sum = free ? 0 : FINE.tow; this.pay(-sum); if (!free) this.hour = Math.min(DUSK, this.hour + 0.75); this.offers = []; out.push({ k: 'tow', sum, to }); }
    if (!goal && this.earned >= this.goal && !this.ran) { this.ran = 1; out.push({ k: 'goal' }); }
    if (this.hour >= DUSK && (!this.job || this.hour >= DUSK + 1)) { this.over = true; this.won = this.earned >= this.goal; out.push({ k: 'end', win: this.won }); }
    return out;
  }
  private fixed(cost: number): void { this.pay(-cost); this.hour += 0.25; }
  private care(j: Job, dt: number, me: Me, out: Ev[]): void {
    const say = (s: 'hard' | 'knock' | 'calm' | 'late' | 'broken'): void => { if (this.word <= 0 || s === 'broken' || s === 'knock') { this.word = 9; out.push({ k: 'word', job: j, say: s }); } };
    if ((j.kind === 'ride' || j.kind === 'guest') && me.aboard) { const g = Math.hypot(me.ax * 0.9, me.az) - 4.4; if (g > 0) { this.quiet = 5; j.care = Math.max(0, j.care - g * dt * 0.04); if (g > 1 && this.word <= 0) say('hard'); } if (me.knock > 1) { j.care = Math.max(0, j.care - 0.05 - me.knock * 0.035); say('knock'); } if (this.quiet < -11 && this.word <= 0 && j.t > 14 && j.care > 0.8) { this.quiet = 6; say('calm'); } }
    if (j.kind === 'parcel' || ((j.kind === 'order' || j.kind === 'errand') && j.i > 0)) { const g = Math.hypot(me.ax, me.az) - 6; const old = j.care; if (g > 0) j.care = Math.max(0, j.care - g * dt * 0.05); if (me.knock > 1.2) { j.care = Math.max(0, j.care - 0.04 - me.knock * 0.05); if (old >= 0.4 && j.care < 0.4) say('broken'); else say('knock'); } if (j.t > j.limit && j.t - dt <= j.limit) say('late'); }
  }
  /** Rally: seconds behind (+) or ahead (-) of the steady pace, right now. */
  get drift(): number { const j = this.job; if (!j || j.kind !== 'rally' || !j.gates.length) return 0; const g = j.gates[Math.min(j.i, j.gates.length - 1)], from = j.i ? j.gates[j.i - 1].d : 0, run = Math.max(from, g.d - this.guide.left); return j.t - (run * g.t) / g.d; }
  /** Rally: the speed that keeps the pace, km/h. */
  get steady(): number { const g = this.job?.gates.at(-1); return g ? (g.d / g.t) * 3.6 : 0; }
  /** How well it went, 1 … 5, for the job as it stands. */
  grade(j: Job, me: Me): number {
    if (j.kind === 'ride' || j.kind === 'guest') return j.care > 0.9 ? 5 : j.care > 0.72 ? 4 : j.care > 0.5 ? 3 : j.care > 0.25 ? 2 : 1; if (j.kind === 'parcel' || j.kind === 'order' || j.kind === 'errand') { const late = clamp((j.t - j.limit) / Math.max(40, j.limit * 0.5)), q = Math.min(j.care, 1 - late * 0.8); return q > 0.88 ? 5 : q > 0.68 ? 4 : q > 0.45 ? 3 : q > 0.2 ? 2 : 1; }
    if (j.kind === 'rally') { const m = j.off.reduce((s, v) => s + Math.abs(v), 0) / Math.max(1, j.off.length); return m < 1.5 ? 5 : m < 3.5 ? 4 : m < 7 ? 3 : m < 13 ? 2 : 1; } const l = lightFor(this.hour, this.rainAt(this.hour)) * (0.45 + 0.55 * me.health); return l > 0.85 ? 5 : l > 0.62 ? 4 : l > 0.4 ? 3 : l > 0.22 ? 2 : 1;
  }
  private finish(me: Me, out: Ev[]): void {
    const j = this.job!, stars = this.grade(j, me), share = [0, 0.35, 0.65, 0.9, 1, 1][stars], tipShare = [0, 0, 0, 0.05, 0.22, 0.45][stars]; this.streak = stars >= 4 ? Math.min(6, this.streak + 1) : 0; const more = 1 + Math.max(0, this.streak - 1) * 0.1, pay = round5(j.pay * share), tip = round5(j.pay * tipShare * more + pay * (more - 1)); if (j.kind === 'photo') this.shot.add(j.at.name.tr); this.job = null; this.guide.set(null); this.done++; this.stars.push(stars); this.best = Math.max(this.best, pay + tip); this.wait = 0; this.pay(pay + tip); out.push({ k: 'done', job: j, stars, pay, tip, streak: this.streak });
  }
}
