// Clover Farm's autopilot: walks the farmer to the next useful job and works it through the same
// input a player gives (USE pressed or held), and runs the farm's business the way a player would
// in the panels: it fills orders and sells extras at the stall, keeps the buildings' queues going,
// and spends its coins in the shop (hens and animals, buildings, land, decor, upgrades). The menu's
// backdrop, the store art, the finale and the tests drive the farm with it.
import { CROPS, TREES, ANIMALS, BUILDINGS, DECOR, ANIMAL_KINDS, BUILDING_KINDS, DECOR_KINDS, CROP_IDS, VALUE, type ItemId, type CropId, type UpgradeId } from './defs';
import { PLOTS, TREE_SLOTS, PENS, LOTS, MARKET, COOP_DOOR, COOP_TROUGH, PARCELS, lotFront, inRect, dist, type P2 } from './layout';
import { NO_INPUT, TROUGH_CAP, type Sim, type SimInput } from './sim';

interface Task { x: number; z: number; r: number; kind: 'use' | 'hold' | 'call'; key: string; fn?: () => void; via?: P2[] }

export class Bot {
  private task: Task | null = null;
  private thinkT = 0;
  private manageT = 2;
  private stuckT = 0;
  private last = { x: 0, z: 0 };
  private banned = new Map<string, number>();
  private useHeld = 0;
  private pressed = false;
  private time = 0;
  /** Off: the farmer only works; the shop and the stall are left to the player (tests). */
  business = true;

  constructor(private sim: Sim, private reaction = 0.3) {}

  update(dt: number): SimInput {
    this.time += dt;
    const sim = this.sim, p = sim.player;
    this.thinkT -= dt;
    this.manageT -= dt;
    if (this.business && this.manageT <= 0) { this.manageT = 3 + Math.random() * 2; this.manage(); }
    if (!this.task || this.thinkT <= 0) {
      this.thinkT = this.reaction + 0.4;
      if (!this.task) { this.task = this.pick(); this.stuckT = 0; }
    }
    const tk = this.task;
    if (!tk) return NO_INPUT;
    // waypoints first (a pen's gate)
    const goal = tk.via && tk.via.length ? tk.via[0] : tk;
    const d = dist(p, goal);
    if (tk.via && tk.via.length && d < 0.7) { tk.via.shift(); return NO_INPUT; }
    const reach = tk.via && tk.via.length ? 0.6 : tk.r;
    if (d > reach) {
      // stuck: nudge sideways, then give up on the job for a while
      const moved = Math.hypot(p.x - this.last.x, p.z - this.last.z);
      this.last = { x: p.x, z: p.z };
      this.stuckT = moved < dt * 0.6 ? this.stuckT + dt : Math.max(0, this.stuckT - dt);
      if (this.stuckT > 3.5) { this.banned.set(tk.key, this.time + 12); this.task = null; return NO_INPUT; }
      let mx = (goal.x - p.x) / d, mz = (goal.z - p.z) / d;
      if (this.stuckT > 0.8) { const s = Math.sin(this.time * 1.3) > 0 ? 1 : -1; const nx = -mz * s, nz = mx * s; mx = mx * 0.3 + nx; mz = mz * 0.3 + nz; }
      return { mx, mz, use: false, usePressed: false, swap: false, dog: this.dogWanted() };
    }
    // at the job
    if (tk.kind === 'call') { this.task = null; tk.fn?.(); return NO_INPUT; }
    if (tk.kind === 'hold') {
      this.useHeld += dt;
      if (this.useHeld > 1.2) { this.useHeld = 0; this.task = null; }
      return { mx: 0, mz: 0, use: true, usePressed: false, swap: false, dog: false };
    }
    // a press, once
    if (!this.pressed) { this.pressed = true; return { mx: 0, mz: 0, use: true, usePressed: true, swap: false, dog: false }; }
    this.pressed = false;
    this.task = null;
    return NO_INPUT;
  }

  private dogWanted(): boolean {
    return this.sim.visitors.some((v) => v.state === 'nibble') && this.sim.dogReady() && Math.random() < 0.05;
  }

  private ok(key: string): boolean { return (this.banned.get(key) ?? 0) < this.time; }

  /** A point inside a pen, through its gate when the farmer is outside. */
  private viaPen(pen: number, to: P2): P2[] | undefined {
    const P = PENS[pen];
    if (inRect(this.sim.player, P.rect)) return undefined;
    const g = P.gate, m = (g.a + g.b) / 2;
    const out = g.side === 'w' ? { x: P.rect.x0 - 1.4, z: m } : g.side === 'e' ? { x: P.rect.x1 + 1.4, z: m } : g.side === 'n' ? { x: m, z: P.rect.z0 - 1.4 } : { x: m, z: P.rect.z1 + 1.4 };
    const inn = g.side === 'w' ? { x: P.rect.x0 + 1.2, z: m } : g.side === 'e' ? { x: P.rect.x1 - 1.2, z: m } : g.side === 'n' ? { x: m, z: P.rect.z0 + 1.2 } : { x: m, z: P.rect.z1 - 1.2 };
    void to;
    return [out, inn];
  }

  /** The nearest worthwhile job. */
  private pick(): Task | null {
    const sim = this.sim, s = sim.s, p = sim.player;
    const cands: { t: Task; score: number }[] = [];
    const add = (t: Task, prio: number) => { if (this.ok(t.key)) cands.push({ t, score: dist(p, t.via?.[0] ?? t) / 6 - prio }); };
    const room = sim.storeRoom;
    // animals ready to collect (hold USE beside them)
    if (room > 1) for (const a of s.animals) {
      if (a.kind === 'chicken' || !a.ready) continue;
      const w = sim.walkers.get(a.id);
      if (!w || w.age < 3) continue;
      add({ x: w.x, z: w.z, r: 1.3, kind: 'hold', key: 'a' + a.id, via: this.viaPen(a.pen, w) }, 6);
    }
    const eggs = s.animals.filter((a) => a.kind === 'chicken' && a.ready).length;
    if (eggs >= 2 && room > 1) add({ x: COOP_DOOR.x, z: COOP_DOOR.z + 0.6, r: 1.2, kind: 'use', key: 'eggs' }, 5);
    // feeders running low
    const feedable = sim.has('feed') + sim.has('wheat');
    if (feedable > 0) {
      PENS.forEach((pen, i) => {
        if (!sim.owns(pen.parcel) || !sim.penCount(i) || s.penFood[i] > TROUGH_CAP * 0.35) return;
        add({ x: pen.feeder.x, z: pen.feeder.z, r: 1.1, kind: 'use', key: 'f' + i }, 7);
      });
      if (sim.hens() && s.coopFood < TROUGH_CAP * 0.35) add({ x: COOP_TROUGH.x, z: COOP_TROUGH.z + 1.3, r: 1.1, kind: 'use', key: 'coopf' }, 7);
    }
    // plots: harvest the ripe, plant the empty
    PLOTS.forEach((pl, i) => {
      if (!sim.plotOpen(i)) return;
      const st = s.plots[i];
      if (st.crop && st.grow >= 1 && room > 2) add({ x: pl.x, z: pl.z + 1.3, r: 0.5, kind: 'use', key: 'p' + i }, 4.5);
      else if (!st.crop) add({ x: pl.x, z: pl.z + 1.3, r: 0.5, kind: 'call', key: 'p' + i, fn: () => this.plant(i) }, 3.5);
    });
    // fruit trees
    TREE_SLOTS.forEach((ts, i) => {
      if (!sim.owns(ts.parcel)) return;
      const tr = s.trees[i];
      if (tr.kind && tr.grow >= 1 && tr.fruit >= 1 && room > 3) add({ x: ts.x, z: ts.z + 1.4, r: 0.6, kind: 'use', key: 't' + i }, 4);
      else if (!tr.kind && sim.treeKinds().length && s.coins > 300) add({ x: ts.x, z: ts.z + 1.4, r: 0.6, kind: 'call', key: 't' + i, fn: () => this.plantTree(i) }, 1);
    });
    if (this.business) {
      // the stall: an order the barn can fill, or a barn nearly full
      const fill = s.orders.find((o) => sim.canFill(o));
      if (fill) add({ x: MARKET.x, z: MARKET.z - 0.8, r: 1.6, kind: 'call', key: 'm', fn: () => this.market() }, 8);
      else if (sim.stored > sim.storeCap * 0.85) add({ x: MARKET.x, z: MARKET.z - 0.8, r: 1.6, kind: 'call', key: 'm', fn: () => this.market() }, 6);
      // buildings with goods to collect or room in their queue
      s.buildings.forEach((b, i) => {
        if (!b) return;
        const canQueue = sim.recipesOf(i).some((r) => sim.queueWhy(i, r) === null) && b.queue.length < 2;
        if ((b.done.length && room > 2) || canQueue) { const f = lotFront(LOTS[i]); add({ x: f.x, z: f.z, r: 1.4, kind: 'call', key: 'b' + i, fn: () => this.work(i) }, b.done.length ? 5 : 3); }
      });
    }
    cands.sort((a, b) => a.score - b.score);
    return cands[0]?.t ?? null;
  }

  /** Plants a plot with the best seed the coins allow (tomatoes and melons over wheat). */
  private plant(i: number): void {
    const sim = this.sim;
    const seeds = sim.seeds().filter((c) => CROPS[c].seed <= sim.coins);
    // what the orders and the buildings want, else the richest crop; wheat for feed and flour
    const wanted = new Set<ItemId>(sim.s.orders.flatMap((o) => o.lines.map((l) => l.item)));
    const needWheat = sim.has('wheat') < 6;
    const pick = (needWheat && seeds.includes('wheat') && Math.random() < 0.5 ? 'wheat'
      : seeds.find((c) => wanted.has(c) && sim.has(c) < 4)) ?? seeds.sort((a, b) => VALUE[b] / CROPS[b].grow - VALUE[a] / CROPS[a].grow)[Math.floor(Math.random() * Math.min(2, seeds.length))] ?? 'wheat';
    sim.setSeed(pick as CropId);
    this.task = { x: PLOTS[i].x, z: PLOTS[i].z + 1.3, r: 0.5, kind: 'use', key: 'p' + i };
  }

  private plantTree(i: number): void {
    const sim = this.sim;
    const kinds = sim.treeKinds().filter((k) => TREES[k].sapling <= sim.coins);
    if (!kinds.length) return;
    sim.s.tree = kinds[Math.floor(Math.random() * kinds.length)];
    this.task = { x: TREE_SLOTS[i].x, z: TREE_SLOTS[i].z + 1.4, r: 0.6, kind: 'use', key: 't' + i };
  }

  /** At the stall: deliver what it can, sell what no order wants when the barn is crowded. */
  market(): void {
    const sim = this.sim;
    for (const o of [...sim.s.orders]) if (sim.canFill(o)) sim.deliver(o.id);
    if (sim.stored > sim.storeCap * 0.7) {
      const wanted = new Set<ItemId>(sim.s.orders.flatMap((o) => o.lines.map((l) => l.item)));
      const keep = new Set<ItemId>(['wheat', 'corn', 'milk', 'flour', 'egg', 'wool', 'feed', 'apple', 'orange', 'yarn']);
      for (const it of Object.keys(sim.s.store) as ItemId[]) {
        const n = sim.has(it), k = wanted.has(it) ? 6 : keep.has(it) ? 4 : 0;
        if (n > k) sim.sell(it, n - k);
      }
    }
    // an order nobody can make soon goes
    const old = sim.s.orders.find((o) => o.time < o.max * 0.3 && !sim.canFill(o));
    if (old && Math.random() < 0.3) sim.skip(old.id);
  }

  /** At a building: collect, then fill its queue with what the barn allows. */
  work(lot: number): void {
    const sim = this.sim;
    sim.collectLot(lot);
    const wanted = new Set<ItemId>(sim.s.orders.flatMap((o) => o.lines.map((l) => l.item)));
    const rs = [...sim.recipesOf(lot)].sort((a, b) => (wanted.has(b.out) ? 1 : 0) - (wanted.has(a.out) ? 1 : 0) || b.level - a.level);
    for (let k = 0; k < 3; k++) for (const r of rs) if (sim.queueWhy(lot, r) === null) { sim.queue(lot, r.id); break; }
  }

  /** The shop: spends spare coins the way a steady player would. */
  manage(): void {
    const sim = this.sim, s = sim.s;
    const spare = (c: number) => s.coins >= c * 1.25 + 20;
    // a full barn first
    if (sim.stored > sim.storeCap * 0.8 && sim.upgradeWhy('barn') === null && spare(sim.upgradeCost('barn')!)) { sim.buyUpgrade('barn'); return; }
    // buildings as they unlock (the chain matters)
    for (const k of BUILDING_KINDS) {
      if (s.buildings.some((b) => b?.kind === k)) continue;
      const lot = sim.freeLot(PARCELS[0].c);
      if (lot !== null && sim.buildingWhy(k, lot) === null && spare(BUILDINGS[k].price)) { sim.buyBuilding(k, lot); return; }
    }
    // land when there is nowhere left to grow
    const next = PARCELS.findIndex((_, i) => sim.parcelWhy(i) === null);
    const crowded = sim.freeLot() === null || ANIMAL_KINDS.some((k) => sim.animalWhy(k) === 'room' && ANIMALS[k].home === 'pen');
    if (next >= 0 && (crowded || s.coins > sim.parcelPrice() * 2) && spare(sim.parcelPrice())) { sim.buyParcel(next); return; }
    // hens up to the coop's room, then the best animal there is room for
    if (sim.animalWhy('chicken') === null && sim.hens() < sim.coopCap && spare(ANIMALS.chicken.price)) { sim.buyAnimal('chicken'); return; }
    const beast = [...ANIMAL_KINDS].reverse().find((k) => k !== 'chicken' && sim.animalWhy(k) === null && spare(ANIMALS[k].price) && s.animals.filter((a) => a.kind === k).length < 3);
    if (beast) { sim.buyAnimal(beast); return; }
    for (const u of ['plots', 'coop', 'boots', 'barn'] as UpgradeId[]) if (sim.upgradeWhy(u) === null && spare(sim.upgradeCost(u)! * 1.5)) { sim.buyUpgrade(u); return; }
    // a second of the busiest buildings, upgrades of the first
    s.buildings.forEach((b, i) => { if (b && b.lv < 3 && spare(BUILDINGS[b.kind].price * 1.6)) sim.upgradeBuilding(i); });
    const decor = [...DECOR_KINDS].reverse().find((k) => DECOR[k].level <= sim.level && spare(DECOR[k].price * 2));
    const slot = sim.freeDecor();
    if (decor && slot !== null) sim.buyDecor(decor, slot);
    void CROP_IDS;
  }
}
