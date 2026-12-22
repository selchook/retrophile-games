// Corner Market: the autopilot. It plays a day the way a steady player would: serve the till when
// shoppers are queuing (sooner when one runs out of patience), otherwise restock what is needed most
// (shoppers waiting at an empty display first), and wipe spills when nothing is pressing. It drives
// the menu's backdrop, the store art and the balance check (balance.ts), only through SimInput.
import { type Product, CASHIER, cx, cz, stationSpot, displaySpot, type Cell } from './defs';
import type { Sim, SimInput } from './sim';

export class Bot {
  private goal: { c: Cell; why: string; p?: Product } | null = null;
  private path: { x: number; z: number }[] = [];
  private repath = 0;
  private hold = 0;
  /** How eagerly it serves the till (the menu's backdrop uses a calmer bot). */
  constructor(private skill = 1) {}

  drive(sim: Sim, dt: number): SimInput {
    const me = sim.player;
    this.repath -= dt;
    // a slower player (skill < 1) sticks to a decision for a while and walks a little slower
    this.hold -= dt;
    const want = this.skill < 1 && this.goal && this.hold > 0 ? this.goal : this.choose(sim);
    if (want !== this.goal) this.hold = this.skill < 1 ? 1.4 - this.skill : 0;
    if (!this.goal || want.why !== this.goal.why || want.c.x !== this.goal.c.x || want.c.z !== this.goal.c.z || this.repath <= 0) {
      this.goal = want;
      this.path = sim.route(me.x, me.z, want.c, { dx: 0, dz: 0 });
      this.repath = 0.6;
    }
    while (this.path.length && Math.hypot(this.path[0].x - me.x, this.path[0].z - me.z) < (this.path.length > 1 ? 0.3 : 0.12)) this.path.shift();
    if (!this.path.length) return { mx: 0, mz: 0, dash: false };
    const w = this.path[0];
    const dx = w.x - me.x, dz = w.z - me.z, d = Math.hypot(dx, dz);
    const far = this.path.length > 1 || d > 2.4;
    const slow = !far && d < 0.4 ? Math.max(0.35, d / 0.4) : 1;
    const k = this.skill < 1 ? 0.8 + this.skill * 0.2 : 1;
    return { mx: (dx / d) * slow * k, mz: (dz / d) * slow * k, dash: far && this.skill >= 1 && me.dashCd <= 0 && d > 1.2 };
  }

  private choose(sim: Sim): { c: Cell; why: string; p?: Product } {
    const me = sim.player;
    const queue = sim.regQ.map((id) => sim.shoppers.find((s) => s.id === id)!).filter(Boolean);
    const ready = queue.filter((s) => s.state === 'queue' || s.state === 'scan' || s.state === 'toQueue');
    const waiting = sim.shoppers.filter((s) => s.state === 'wait');
    const worstWait = waiting.reduce((m, s) => Math.min(m, s.patience), 1);
    const worstQueue = ready.reduce((m, s) => Math.min(m, s.patience), 1);
    const atTill = sim.atTill;
    const till = { c: CASHIER, why: 'till' };
    // stay at the till while someone is there, unless a shopper at a display is about to give up
    if (atTill && ready.length && !(worstWait < 0.28 && worstQueue > 0.4)) return till;
    if (ready.length && (worstQueue < 0.6 * this.skill + 0.05 || ready.length >= 3 || (ready.length >= 1 && waiting.length === 0 && this.calm(sim)))) return till;
    // carrying boxes: fill the cart's load first (unless that display is in a hurry), then deliver them
    if (me.carry && me.n > 0 && sim.stock.get(me.carry)! < sim.cap) {
      const c = me.carry, z = sim.zoneOf(me.x, me.z);
      const urgent = sim.stock.get(c)! <= 0 || waiting.some((s) => s.list[s.got.length] === c && s.patience < 0.45);
      const room = sim.cap - sim.stock.get(c)!;
      if (z.kind === 'cart' && z.p === c && me.n < Math.min(sim.carryCapacity, room) && !urgent) return { c: stationSpot(c), why: 'fetch' + c, p: c };
      return { c: displaySpot(c), why: 'fill' + c, p: c };
    }
    const p = sim.neediest(me.carry);
    if (p) return { c: stationSpot(p), why: 'fetch' + p, p };
    // nothing to restock: wipe a spill, else wait by the till
    if (sim.spills.length) {
      const s = sim.spills.reduce((a, b) => (Math.hypot(a.x - me.x, a.z - me.z) < Math.hypot(b.x - me.x, b.z - me.z) ? a : b));
      return { c: { x: Math.floor(s.x), z: Math.floor(s.z) }, why: 'spill' + s.id };
    }
    if (ready.length) return till;
    return { c: { x: CASHIER.x + 1, z: CASHIER.z - 1 }, why: 'idle' };
  }

  /** No display is close to running out. */
  private calm(sim: Sim): boolean {
    return sim.products.every((p) => sim.stock.get(p)! >= 2);
  }
}

/** Where the bot is heading, for the view's debug and the store art's camera. */
export const spotPoint = (c: Cell): { x: number; z: number } => ({ x: cx(c), z: cz(c) });
