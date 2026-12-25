// Istanbul Drive: what a job done on foot shows: goods that stand ready on a counter, whoever opens their front door for them, the guest
// who is met in a room and comes along to the car, the passenger who gets in at the kerb. The rules are in day.ts; this is who and what
// is where (outing.ts holds what is carried, escort.ts whoever comes along). What people say is left for the scene to read.
import type { Day, Job } from './day';
import { Escort, friend, type Friend } from './escort';
import type { Soul } from './folk';
import type { Places, Step } from './places';
import type { Town } from './town';
import type { Kind as House, Venue } from './venues';

/** What is fetched where. */
const GOODS: Record<House, 'bag' | 'food' | 'box'> = { kafe: 'box', lokanta: 'food', butik: 'bag', terzi: 'bag', canta: 'bag', mucevher: 'bag' };
/** Figures who may sit in a car and take a bag: nobody with a pack on their back or in running clothes. */
const FOLK = [1, 2, 3, 5, 6, 1, 2, 7], SMART = [2, 5, 6, 1, 2, 5];
const frac = (n: number, k: number): number => { const v = (n * 0.000977 + 0.13) * k; return v - Math.floor(v); };

export class Errands {
  /** Lines to say: a key of the strings. */ readonly said: string[] = []; private host: { q: Friend; step: Step } | null = null; private laid: Step | null = null; private gone: Friend[] = []; private job = 0; private greeted = new Map<number, number>(); private t = 0; private room: Venue | null = null;
  constructor(readonly town: Town, readonly places: Places) {}
  get escort(): Escort | null { return this.town.escort; }
  /** Whoever is to be driven is on the way to their seat, or out of it: the car waits. */
  get holds(): boolean { const e = this.escort; return !!e && (e.holds || e.leg === 'follow') && this.town.outing.stage === 'seat'; }
  /** The last stop, and there is something to hand over. */
  private last(j: Job): boolean { return j.i === j.stops.length - 1; }

  run(dt: number, day: Day): void {
    const T = this.town, O = T.outing, j = day.job, step = day.step, near = step ? Math.hypot(step.x - O.x, step.z - O.z) : 1e9, V = this.places.venues; this.t += dt; if ((j?.id ?? 0) !== this.job) { this.job = j?.id ?? 0; this.laid = null; if (!j && this.host) { this.gone.push(this.host.q); this.host = null; } }
    O.bring = !!j && !!step && step.what !== 'guest' && this.last(j); if (!j && !O.busy && (O.hand.length || O.car.length || O.ready)) O.drop(true);
    if (j && step) {
      if (step.what === 'counter' && !this.last(j) && near < 45 && this.laid !== step) { this.laid = step; const v = V[step.v], m = T.city.venues.kit.marks[v.mark]; O.lay(GOODS[v.kind], v.name, m.colours[0], m.colours[2], step.to, step.yaw + Math.PI); }
      if (step.what === 'door' && near < 60 && this.host?.step !== step) { if (this.host) this.gone.push(this.host.q); this.host = { q: friend(T, step.to[0], step.to[2], step.yaw + Math.PI, frac(j.who + j.i, 1), FOLK[Math.floor(frac(j.who, 7.3) * FOLK.length)], step.to[1]), step }; this.host.q.inn.mood = 'clasp'; }
      if (step.what === 'guest' && near < 60 && !T.escort) T.escort = new Escort(T, friend(T, step.to[0], step.to[2], step.yaw + Math.PI, frac(j.who, 1), SMART[Math.floor(frac(j.who, 5.1) * SMART.length)], step.to[1]));
    }
    // at the door: a look at whoever comes, a wave
    if (this.host) this.meet(dt, this.host.q);
    this.gone = this.gone.filter((q) => Math.hypot(q.x - O.x, q.z - O.z) < 48); for (const q of this.gone) { q.inn.t += dt; const off = this.toward(q); q.look = Math.max(-1.1, Math.min(1.1, off)) * (O.foot ? 1 : 0.6); }
    const e = T.escort; if (e) { if (!j && e.leg === 'ride') T.escort = null; else if (e.leg === 'off' || (!j && (e.leg === 'wait' || e.leg === 'follow' || e.leg === 'come'))) { if (e.leg !== 'off') this.free(e.q); T.escort = null; } }
    const L = T.others; L.length = 0; if (T.escort && !T.escort.aboard) L.push(T.escort.q); if (this.host) L.push(this.host.q); L.push(...this.gone);
    // somebody says hello inside
    const r = O.foot?.room ?? null; if (r !== this.room) { this.room = r; if (r && !step && this.t - (this.greeted.get(r.id) ?? -1e9) > 90) { this.greeted.set(r.id, this.t); this.said.push('w_in_' + (r.kind === 'kafe' || r.kind === 'lokanta' ? r.kind : 'shop')); } }
  }
  private toward(q: Soul): number { const O = this.town.outing, a = Math.atan2(O.x - q.x, O.z - q.z) - q.yaw; return Math.atan2(Math.sin(a), Math.cos(a)); }
  private meet(dt: number, q: Friend): void { const O = this.town.outing, d = Math.hypot(O.x - q.x, O.z - q.z), off = this.toward(q), i = q.inn; i.t += dt; q.look = d < 20 ? Math.max(-1.15, Math.min(1.15, off)) : 0; if (d < 14 && i.mood === 'clasp' && i.t > 4 && O.foot) { i.mood = 'greet'; i.t = 0; } else if (i.mood === 'greet' && i.t > 1.8) i.mood = 'clasp'; if (d < 3.5 && O.foot) q.yaw += Math.max(-dt * 2, Math.min(dt * 2, off)); }
  private free(q: Friend): void { (q as Soul).inn = undefined; this.town.folk.part(q, true); }

  /** Somebody at the kerb gets in. */
  board(q: Soul): void { const T = this.town, f = friend(T, q.x, q.z, q.yaw, q.seed, q.kind, T.city.surf.height(q.x, q.z)); T.escort = new Escort(T, f); T.escort.come(); }
  /** The figures a passenger may have. */
  readonly riders = FOLK;
  /** They are there: out they get. */
  alight(): void { const e = this.escort; if (e) e.leave(() => this.free(e.q)); }
  /** A stop on foot is reached. */
  reached(j: Job, step: Step, last: boolean): void {
    const O = this.town.outing, V = this.places.venues; if (step.what === 'guest') { this.escort?.follow(); this.said.push('w_meet'); return; }
    if (!last) { const k = V[step.v].kind; O.fetch(() => { /* in hand */ }); this.said.push('w_fetch_' + (k === 'kafe' || k === 'lokanta' ? k : 'shop')); return; }
    const late = j.t > j.limit; if (step.what === 'counter') { O.give(null, step.to, () => { /* on the counter */ }); this.said.push('w_give_desk'); return; }
    const q = this.host?.q; if (!q) return; const n = O.hand.length, box = O.hand[0]?.kind === 'box'; q.yaw = step.yaw + Math.PI; q.inn.mood = !n ? 'greet' : box ? 'box' : n > 1 ? 'bags' : 'bag'; q.inn.t = 0; q.inn.len = 1e9; O.give(q, [q.x + Math.sin(q.yaw) * 0.46, q.inn.floor + 1.08, q.z + Math.cos(q.yaw) * 0.46], () => { /* theirs now */ }); this.said.push(late ? 'w_give_late' : 'w_give_good');
  }
  /** The car is carried elsewhere: whoever is half in is in, whoever is half out is out. */
  settle(): void { this.escort?.settle(); }
  /** Another day: nobody waits any more. */
  clear(): void { this.town.outing.drop(); this.town.escort = null; this.town.others.length = 0; this.host = null; this.laid = null; this.gone.length = 0; this.job = 0; this.said.length = 0; }
}
