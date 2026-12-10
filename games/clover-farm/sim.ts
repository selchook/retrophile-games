// Clover Farm: the rules. A pure simulation (no Phaser, no three.js) of one season: the farmer's
// walk and context action, the plots, the animals and their troughs, the visitors and the dog, the
// market's orders, the day clock, the hearts and the shop. The Play scene feeds it input and draws
// its state; the autopilot (bot.ts) and the balance check drive it the same way.
import {
  CROPS, ANIMALS, ITEM_VALUE, DAYS, TUNING, UPGRADES, START, SHOO_BONUS, PERFECT_BONUS, QUICK_BONUS, CROP_IDS, dayPlan,
  type CropId, type AnimalKind, type ItemId, type VisitorKind, type Tune, type UpgradeId,
} from './defs';
import {
  PLOTS, WELL, SILO, FEED_TROUGH, WATER_TROUGH, MARKET, INNER, SPAWN, FOX_DENS, DEER_TRAILS, BOUNDS, PLOT_SIZE,
  collide, dist, inRect, type P2,
} from './layout';

export function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type PlotState = 'locked' | 'empty' | 'growing' | 'ripe' | 'wilted';

export interface Plot {
  i: number;
  x: number;
  z: number;
  state: PlotState;
  crop: CropId | null;
  /** Growth 0..1 (ripe at 1). */
  grow: number;
  /** Soil moisture 0..1. */
  water: number;
  /** Seconds dry while growing, or seconds ripe. */
  wait: number;
  /** A fox's nibbling so far (0..1). */
  nibble: number;
}

export type AnimalState = 'idle' | 'walk' | 'eat' | 'held';

export interface Animal {
  id: number;
  kind: AnimalKind;
  x: number;
  z: number;
  yaw: number;
  state: AnimalState;
  /** Walk target. */
  tx: number;
  tz: number;
  t: number;
  /** Product progress 0..1; ready at 1. */
  prod: number;
  ready: boolean;
  /** 0 hungry … 1 content … 2 happy (drawn as a mood). */
  mood: number;
  /** Seconds since it arrived (it walks in from the gate). */
  age: number;
}

export type VisitorState = 'in' | 'nibble' | 'out' | 'flee';

export interface Visitor {
  id: number;
  kind: VisitorKind;
  x: number;
  z: number;
  yaw: number;
  state: VisitorState;
  /** The plot a fox is after (or -1: the deer's trough). */
  plot: number;
  t: number;
  /** Where it leaves to. */
  ex: number;
  ez: number;
  speed: number;
}

export interface OrderLine { item: ItemId; qty: number; got: number }
export interface Order { id: number; lines: OrderLine[]; time: number; max: number; reward: number }

export type TargetKind = 'plot' | 'well' | 'silo' | 'feed' | 'water' | 'animal' | 'market';
/** What USE would do here; `ok` false when it cannot (a full basket, an empty can …). */
export type Act =
  | 'plant' | 'water' | 'harvest' | 'clear' | 'growing' | 'dry' | 'refill' | 'canFull' | 'hay' | 'haveHay'
  | 'feed' | 'needHay' | 'troughFull' | 'fillWater' | 'needWater' | 'collect' | 'notReady' | 'basketFull' | 'deliver' | 'sell' | 'noMatch';

export interface Target { kind: TargetKind; i: number; act: Act; ok: boolean; x: number; z: number }

export type SimEvent =
  | { type: 'plant'; plot: number; crop: CropId }
  | { type: 'water'; plot: number }
  | { type: 'harvest'; plot: number; item: ItemId; n: number }
  | { type: 'clear'; plot: number }
  | { type: 'wilt'; plot: number }
  | { type: 'ripe'; plot: number }
  | { type: 'sprinkle'; plots: number[] }
  | { type: 'refill' }
  | { type: 'hay' }
  | { type: 'feed' }
  | { type: 'troughWater' }
  | { type: 'collect'; animal: number; item: ItemId; n: number; happy: boolean }
  | { type: 'ready'; animal: number }
  | { type: 'deliver'; n: number }
  | { type: 'sell'; n: number; coins: number }
  | { type: 'orderDone'; id: number; reward: number; quick: boolean }
  | { type: 'orderNew'; id: number }
  | { type: 'orderMissed'; id: number }
  | { type: 'visitor'; id: number; kind: VisitorKind }
  | { type: 'shoo'; id: number; kind: VisitorKind; by: 'player' | 'dog'; x: number; z: number }
  | { type: 'eaten'; plot: number; id: number }
  | { type: 'dog'; go: boolean }
  | { type: 'deny'; act: Act }
  | { type: 'arrive'; animal: number; kind: AnimalKind }
  | { type: 'dayEnd' }
  | { type: 'lost' };

export interface SimInput {
  /** Move direction (x east, z south), length ≤ 1. */
  mx: number;
  mz: number;
  /** USE held, and pressed this frame. */
  use: boolean;
  usePressed: boolean;
  /** Next seed (pressed). */
  swap: boolean;
  /** Send the dog (pressed). */
  dog: boolean;
}

export const NO_INPUT: SimInput = { mx: 0, mz: 0, use: false, usePressed: false, swap: false, dog: false };

/** Seconds USE is held to milk, shear or dig with an animal. */
export const COLLECT_HOLD = 0.6;
/** Seconds the farmer stands still while working a plot or a station. */
const WORK = 0.32;
const PLAYER_R = 0.38;
const DOG_COOLDOWN = 10;
const SHOO_R = 2.6;
/** Leftovers sell at the stall for this share of their value. */
export const SELL_RATE = 0.5;

export interface DayStats { filled: number; missed: number; earned: number; shooed: number; perfect: boolean; bonus: number }

export class Sim {
  readonly tune: Tune;
  readonly rand: () => number;
  day = 0;
  clock = 0;
  /** 'day' while the clock runs; 'closed' between days; 'over' once the season or the hearts end. */
  phase: 'day' | 'closed' | 'over' = 'closed';
  coins = 0;
  score = 0;
  hearts: number;
  won = false;

  player = { x: SPAWN.x, z: SPAWN.z, yaw: Math.PI, speed: 0, busy: 0, work: '' as Act | '' };
  basket: ItemId[] = [];
  water = START.can;
  hay = false;
  seed: CropId = 'wheat';
  /** USE held on an animal: seconds so far. */
  collectT = 0;

  plots: Plot[] = PLOTS.map((p, i) => ({ i, x: p.x, z: p.z, state: i < START.plots ? 'empty' : 'locked', crop: null, grow: 0, water: 0, wait: 0, nibble: 0 }));
  animals: Animal[] = [];
  feed = 0.8;
  trough = 0.8;
  visitors: Visitor[] = [];
  dog = { x: SPAWN.x - 1.4, z: SPAWN.z + 1.2, yaw: Math.PI, speed: 0, state: 'follow' as 'follow' | 'chase' | 'return', target: -1, cooldown: 0 };
  orders: Order[] = [];
  levels: Record<UpgradeId, number> = { plots: 0, sprinkler: 0, can: 0, basket: 0, boots: 0, grow: 0, cow: 0, sheep: 0, pig: 0, alpaca: 0 };
  stats: DayStats = { filled: 0, missed: 0, earned: 0, shooed: 0, perfect: false, bonus: 0 };
  totals = { filled: 0, missed: 0, shooed: 0, harvested: 0, collected: 0 };
  events: SimEvent[] = [];

  private nextId = 1;
  private orderGap = 0;
  private foxT = 0;
  private deerT = 0;
  private sprinkleT = 0;

  constructor(readonly mode: 'easy' | 'normal', seed: number) {
    this.tune = TUNING[mode];
    this.rand = seeded(seed);
    this.hearts = this.tune.hearts;
    this.addAnimal('cow', true);
  }

  // ------------------------------------------------------------------ derived

  get basketCap(): number { return START.basket + this.levels.basket * START.basketStep; }
  get canCap(): number { return START.can + this.levels.can * START.canStep; }
  get speed(): number { return START.speed * (1 + this.levels.boots * START.speedStep); }
  get dayLeft(): number { return Math.max(0, this.tune.dayLen - this.clock); }
  /** The seeds unlocked so far. */
  seeds(): CropId[] { return CROP_IDS.filter((c) => CROPS[c].day <= Math.max(1, this.day)); }
  /** Items the market may ask for today. */
  available(): ItemId[] {
    const kinds = new Set(this.animals.map((a) => a.kind));
    const out: ItemId[] = [...this.seeds()];
    for (const k of kinds) if (!out.includes(ANIMALS[k].product)) out.push(ANIMALS[k].product);
    return out;
  }
  dogReady(): boolean { return this.dog.cooldown <= 0 && this.dog.state === 'follow'; }

  // ------------------------------------------------------------------ the day

  /** Opens the next day: arrivals, a fresh order board, visitors' clocks. */
  startDay(): void {
    if (this.phase === 'over') return;
    this.day++;
    this.clock = 0;
    this.phase = 'day';
    this.stats = { filled: 0, missed: 0, earned: 0, shooed: 0, perfect: false, bonus: 0 };
    this.orders = [];
    this.visitors = [];
    this.orderGap = this.day === 1 ? 0.5 : 2;
    const plan = dayPlan(this.day);
    this.foxT = plan.fox ? this.between(plan.fox) * 0.6 : Infinity;
    this.deerT = plan.deer ? this.between(plan.deer) * 0.7 : Infinity;
    for (const k of ['sheep', 'pig'] as AnimalKind[]) if (ANIMALS[k].day === this.day && !this.animals.some((a) => a.kind === k)) this.addAnimal(k, false);
    if (!this.seeds().includes(this.seed)) this.seed = 'wheat';
    this.player.busy = 0;
    this.dog.state = 'follow';
    this.dog.cooldown = 0;
  }

  /** Closes the day (the clock ran out): open orders go without a penalty; a perfect day pays. */
  private closeDay(): void {
    this.phase = 'closed';
    this.orders = [];
    for (const v of this.visitors) v.state = 'flee';
    this.visitors = [];
    const s = this.stats;
    s.perfect = s.missed === 0 && s.filled >= 2;
    if (s.perfect) {
      s.bonus = PERFECT_BONUS;
      this.earn(PERFECT_BONUS);
      this.hearts = Math.min(this.tune.hearts, this.hearts + 1);
    }
    if (this.day >= DAYS) { this.phase = 'over'; this.won = true; }
    this.events.push({ type: 'dayEnd' });
  }

  /** Stars for the season's score (0–3). */
  stars(): number { return this.tune.stars.filter((s) => this.score >= s).length; }

  private earn(n: number): void {
    this.coins += n;
    this.score += n;
    this.stats.earned += n;
  }

  private between([a, b]: [number, number]): number { return (a + this.rand() * (b - a)) * this.tune.visitorGap; }

  // ------------------------------------------------------------------ the shop

  upgradeCost(id: UpgradeId): number | null {
    const u = UPGRADES.find((q) => q.id === id)!;
    const lv = this.levels[id];
    return lv < u.cost.length ? u.cost[lv] : null;
  }

  /** The shop's rows after this day. */
  shopList(): UpgradeId[] {
    return UPGRADES.filter((u) => u.day <= this.day).map((u) => u.id);
  }

  buy(id: UpgradeId): boolean {
    const cost = this.upgradeCost(id);
    if (cost === null || cost > this.coins) return false;
    this.coins -= cost;
    this.levels[id]++;
    if (id === 'plots') for (let k = 0; k < START.plotStep; k++) { const p = this.plots.find((q) => q.state === 'locked'); if (p) p.state = 'empty'; }
    if (id === 'can') this.water = this.canCap;
    if (id === 'cow' || id === 'sheep' || id === 'pig' || id === 'alpaca') this.addAnimal(id, false);
    return true;
  }

  addAnimal(kind: AnimalKind, inside: boolean): Animal {
    const p = inside ? this.pasturePoint() : { x: INNER.x0 - 0.5, z: 2.1 };
    const a: Animal = { id: this.nextId++, kind, x: p.x, z: p.z, yaw: Math.PI / 2, state: inside ? 'idle' : 'walk', t: 1 + this.rand() * 2, prod: 0.3 * this.rand(), ready: false, mood: 1, age: inside ? 99 : 0, ...this.pasturePointT() };
    this.animals.push(a);
    this.events.push({ type: 'arrive', animal: a.id, kind });
    return a;
  }

  private pasturePoint(): P2 { return { x: INNER.x0 + this.rand() * (INNER.x1 - INNER.x0), z: INNER.z0 + this.rand() * (INNER.z1 - INNER.z0) }; }
  private pasturePointT(): { tx: number; tz: number } { const p = this.pasturePoint(); return { tx: p.x, tz: p.z }; }

  // ------------------------------------------------------------------ the farmer's context action

  /** The nearest thing within reach and what USE would do with it. */
  target(): Target | null {
    const p = this.player;
    let best: Target | null = null, bestD = Infinity;
    const offer = (t: Target, d: number) => { if (d < bestD) { best = t; bestD = d; } };
    for (const pl of this.plots) {
      if (pl.state === 'locked') continue;
      const d = Math.max(Math.abs(p.x - pl.x), Math.abs(p.z - pl.z));
      if (d > PLOT_SIZE / 2 + 0.45) continue;
      offer({ kind: 'plot', i: pl.i, ...this.plotAct(pl), x: pl.x, z: pl.z }, d * 0.9);
    }
    const station = (kind: TargetKind, c: { x: number; z: number; r: number }, a: { act: Act; ok: boolean }) => {
      const d = dist(p, c);
      if (d <= c.r) offer({ kind, i: 0, ...a, x: c.x, z: c.z }, d);
    };
    station('well', WELL, this.water < this.canCap ? { act: 'refill', ok: true } : { act: 'canFull', ok: false });
    station('silo', SILO, this.hay ? { act: 'haveHay', ok: false } : { act: 'hay', ok: true });
    station('feed', FEED_TROUGH, this.feed > 0.92 ? { act: 'troughFull', ok: false } : this.hay ? { act: 'feed', ok: true } : { act: 'needHay', ok: false });
    station('water', WATER_TROUGH, this.trough > 0.92 ? { act: 'troughFull', ok: false } : this.water > 0 ? { act: 'fillWater', ok: true } : { act: 'needWater', ok: false });
    station('market', MARKET, this.matches() > 0 ? { act: 'deliver', ok: true } : this.basket.length ? { act: 'sell', ok: true } : { act: 'noMatch', ok: false });
    for (const [i, a] of this.animals.entries()) {
      if (a.age < 3) continue;
      const d = dist(p, a);
      if (d > 1.9) continue;
      const act: Act = !a.ready ? 'notReady' : this.basket.length >= this.basketCap ? 'basketFull' : 'collect';
      // a ready animal wins over the troughs and plots round it
      offer({ kind: 'animal', i, act, ok: act === 'collect', x: a.x, z: a.z }, a.ready ? d * 0.5 : d + 0.6);
    }
    return best;
  }

  private plotAct(pl: Plot): { act: Act; ok: boolean } {
    switch (pl.state) {
      case 'empty': return { act: 'plant', ok: true };
      case 'wilted': return { act: 'clear', ok: true };
      case 'ripe': return this.basket.length < this.basketCap ? { act: 'harvest', ok: true } : { act: 'basketFull', ok: false };
      default:
        if (pl.water < 0.6) return this.water > 0 ? { act: 'water', ok: true } : { act: 'dry', ok: false };
        return { act: 'growing', ok: false };
    }
  }

  /** Items in the basket some open order still wants. */
  matches(): number {
    const want = new Map<ItemId, number>();
    for (const o of this.orders) for (const l of o.lines) want.set(l.item, (want.get(l.item) ?? 0) + l.qty - l.got);
    let n = 0;
    for (const it of this.basket) { const w = want.get(it) ?? 0; if (w > 0) { n++; want.set(it, w - 1); } }
    return n;
  }

  private use(t: Target): void {
    const p = this.player;
    if (!t.ok) { if (t.act !== 'growing' && t.act !== 'notReady') this.events.push({ type: 'deny', act: t.act }); return; }
    p.yaw = Math.atan2(t.x - p.x, t.z - p.z);
    p.busy = WORK;
    p.work = t.act;
    switch (t.kind) {
      case 'plot': {
        const pl = this.plots[t.i];
        if (t.act === 'plant') {
          pl.state = 'growing'; pl.crop = this.seed; pl.grow = 0; pl.water = 0; pl.wait = 0; pl.nibble = 0;
          this.events.push({ type: 'plant', plot: pl.i, crop: this.seed });
        } else if (t.act === 'water') {
          pl.water = 1; pl.wait = 0; this.water--;
          this.events.push({ type: 'water', plot: pl.i });
        } else if (t.act === 'harvest') {
          const item = pl.crop!;
          this.basket.push(item);
          this.totals.harvested++;
          pl.state = 'empty'; pl.crop = null; pl.grow = 0; pl.wait = 0; pl.nibble = 0;
          this.events.push({ type: 'harvest', plot: pl.i, item, n: 1 });
        } else if (t.act === 'clear') {
          pl.state = 'empty'; pl.crop = null; pl.grow = 0; pl.wait = 0; pl.nibble = 0;
          this.events.push({ type: 'clear', plot: pl.i });
        }
        break;
      }
      case 'well': this.water = this.canCap; this.events.push({ type: 'refill' }); break;
      case 'silo': this.hay = true; this.events.push({ type: 'hay' }); break;
      case 'feed': this.hay = false; this.feed = 1; this.events.push({ type: 'feed' }); break;
      case 'water': this.water--; this.trough = Math.min(1, this.trough + 0.5); this.events.push({ type: 'troughWater' }); break;
      case 'market': if (t.act === 'sell') this.sell(); else this.deliver(); break;
      default: break;
    }
  }

  /** Hands the basket's matching items to the orders, most urgent first; finished orders pay. */
  private deliver(): void {
    let n = 0;
    for (const o of [...this.orders].sort((a, b) => a.time - b.time)) {
      for (const l of o.lines) {
        while (l.got < l.qty) {
          const k = this.basket.indexOf(l.item);
          if (k < 0) break;
          this.basket.splice(k, 1);
          l.got++;
          n++;
        }
      }
    }
    if (n) this.events.push({ type: 'deliver', n });
    for (const o of [...this.orders]) {
      if (o.lines.every((l) => l.got >= l.qty)) {
        const quick = o.time > o.max / 2;
        const reward = Math.round(o.reward * (quick ? 1 + QUICK_BONUS : 1));
        this.earn(reward);
        this.stats.filled++;
        this.totals.filled++;
        this.orders.splice(this.orders.indexOf(o), 1);
        this.orderGap = 3 + this.rand() * 3;
        this.events.push({ type: 'orderDone', id: o.id, reward, quick });
      }
    }
  }

  /** No order wants what is in the basket: the stall buys it all at half its value. */
  private sell(): void {
    const n = this.basket.length;
    const coins = Math.max(1, Math.round(this.basket.reduce((s, it) => s + ITEM_VALUE[it], 0) * SELL_RATE));
    this.basket = [];
    this.earn(coins);
    this.events.push({ type: 'sell', n, coins });
  }

  private collect(a: Animal): void {
    const item = ANIMALS[a.kind].product;
    // a happy animal sometimes gives two
    const happy = a.mood >= 1.5;
    const n = happy && this.rand() < 0.35 && this.basket.length + 2 <= this.basketCap ? 2 : 1;
    for (let k = 0; k < n; k++) this.basket.push(item);
    this.totals.collected += n;
    a.ready = false;
    a.prod = 0;
    a.state = 'idle';
    a.t = 1.2;
    this.player.busy = 0.25;
    this.events.push({ type: 'collect', animal: a.id, item, n, happy });
  }

  /** Picks the next seed the farm has unlocked. */
  nextSeed(): void {
    const s = this.seeds();
    this.seed = s[(s.indexOf(this.seed) + 1) % s.length];
  }

  setSeed(c: CropId): boolean {
    if (!this.seeds().includes(c)) return false;
    this.seed = c;
    return true;
  }

  // ------------------------------------------------------------------ the update

  update(dt: number, inp: SimInput = NO_INPUT): void {
    if (this.phase !== 'day') return;
    this.clock += dt;
    this.updatePlayer(dt, inp);
    this.updatePlots(dt);
    this.updateAnimals(dt);
    this.updateVisitors(dt);
    this.updateDog(dt, inp.dog);
    this.updateOrders(dt);
    if (this.phase === 'day' && this.clock >= this.tune.dayLen) this.closeDay();
  }

  private updatePlayer(dt: number, inp: SimInput): void {
    const p = this.player;
    if (inp.swap) this.nextSeed();
    if (p.busy > 0) {
      p.busy -= dt;
      p.speed = 0;
      if (p.busy <= 0) p.work = '';
      return;
    }
    const t = this.target();
    // USE: one press does the action; holding it on a ready animal milks / shears / digs
    if (t && t.kind === 'animal' && t.act === 'collect' && inp.use) {
      const a = this.animals[t.i];
      a.state = 'held';
      a.t = 0.5;
      this.collectT += dt;
      p.speed = 0;
      p.yaw = Math.atan2(a.x - p.x, a.z - p.z);
      if (this.collectT >= COLLECT_HOLD) { this.collectT = 0; this.collect(a); }
      return;
    }
    this.collectT = 0;
    if (inp.usePressed && t) this.use(t);
    if (p.busy > 0) return;
    const len = Math.hypot(inp.mx, inp.mz);
    if (len > 0.08) {
      const k = Math.min(1, len) / len;
      const v = this.speed * Math.min(1, len);
      p.x += inp.mx * k * v * dt;
      p.z += inp.mz * k * v * dt;
      collide(p, PLAYER_R);
      const want = Math.atan2(inp.mx, inp.mz);
      p.yaw = turn(p.yaw, want, dt * 14);
      p.speed = v;
    } else p.speed = 0;
  }

  private updatePlots(dt: number): void {
    const T = this.tune;
    const growMul = T.growMul * (this.levels.grow ? 0.8 : 1);
    // sprinklers: each level waters a block of six plots every few seconds
    if (this.levels.sprinkler) {
      this.sprinkleT -= dt;
      if (this.sprinkleT <= 0) {
        this.sprinkleT = 10;
        const wet: number[] = [];
        for (const pl of this.plots) {
          if (pl.i >= this.levels.sprinkler * 6 || pl.state !== 'growing' || pl.water > 0.5) continue;
          pl.water = 1; pl.wait = 0; wet.push(pl.i);
        }
        if (wet.length) this.events.push({ type: 'sprinkle', plots: wet });
      }
    }
    for (const pl of this.plots) {
      if (pl.state === 'growing') {
        if (pl.water > 0) {
          pl.water = Math.max(0, pl.water - dt / T.waterLast);
          pl.grow += dt / (CROPS[pl.crop!].grow * growMul);
          pl.wait = 0;
          if (pl.grow >= 1) { pl.grow = 1; pl.state = 'ripe'; pl.wait = 0; this.events.push({ type: 'ripe', plot: pl.i }); }
        } else {
          pl.wait += dt;
          if (pl.wait >= T.wiltDry) { pl.state = 'wilted'; this.events.push({ type: 'wilt', plot: pl.i }); }
        }
      } else if (pl.state === 'ripe') {
        pl.water = Math.max(0, pl.water - dt / T.waterLast);
        pl.wait += dt;
        if (pl.wait >= T.ripeHold) { pl.state = 'wilted'; this.events.push({ type: 'wilt', plot: pl.i }); }
      }
    }
  }

  private updateAnimals(dt: number): void {
    const n = this.animals.length;
    this.feed = Math.max(0, this.feed - dt * this.tune.troughUse * n);
    this.trough = Math.max(0, this.trough - dt * this.tune.troughUse * n);
    const m = Math.min(this.feed, this.trough);
    const mood = m <= 0 ? 0 : m < 0.3 ? 0.7 : m > 0.6 ? 2 : 1;
    const rate = mood === 0 ? 0.25 : mood < 1 ? 0.6 : mood > 1 ? 1.3 : 1;
    for (const a of this.animals) {
      a.age += dt;
      a.mood = mood;
      if (!a.ready) {
        a.prod += (dt / ANIMALS[a.kind].period) * rate;
        if (a.prod >= 1) { a.prod = 1; a.ready = true; this.events.push({ type: 'ready', animal: a.id }); }
      }
      a.t -= dt;
      const sp = a.kind === 'cow' || a.kind === 'alpaca' ? 1.1 : 0.85;
      if (a.state === 'walk') {
        const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz);
        if (d < 0.2 || a.t < -12) { a.state = a.tx === FEED_TROUGH.x + 1.3 ? 'eat' : 'idle'; a.t = 2 + this.rand() * 4; }
        else { a.x += (dx / d) * sp * dt; a.z += (dz / d) * sp * dt; a.yaw = turn(a.yaw, Math.atan2(dx, dz), dt * 4); }
        // keep clear of the farmer (they walk round)
        const pd = dist(a, this.player);
        if (pd < 1 && a.age > 3) { a.x += ((a.x - this.player.x) / pd) * dt; a.z += ((a.z - this.player.z) / pd) * dt; }
      } else if (a.t <= 0 && a.state !== 'held') {
        const r = this.rand();
        if (r < 0.3 && this.feed > 0.05) {
          // to the trough for a bite
          a.tx = FEED_TROUGH.x + 1.3; a.tz = FEED_TROUGH.z + (this.rand() - 0.5) * 2.4;
        } else {
          const q = this.pasturePoint();
          a.tx = q.x; a.tz = q.z;
        }
        a.state = 'walk';
        a.t = 0;
      } else if (a.state === 'held' && a.t <= 0) a.state = 'idle';
      if (a.age > 3) { a.x = Math.max(INNER.x0, Math.min(INNER.x1, a.x)); a.z = Math.max(INNER.z0, Math.min(INNER.z1, a.z)); }
    }
  }

  private updateVisitors(dt: number): void {
    const plan = dayPlan(this.day);
    const late = this.clock > this.tune.dayLen - 8;
    this.foxT -= dt;
    this.deerT -= dt;
    const live = (k: VisitorKind) => this.visitors.filter((v) => v.kind === k && v.state !== 'flee' && v.state !== 'out').length;
    if (plan.fox && this.foxT <= 0) {
      this.foxT = this.between(plan.fox);
      const crops = this.plots.filter((p) => p.state === 'growing' || p.state === 'ripe');
      if (!late && crops.length && live('fox') < (this.day >= 5 ? 2 : 1)) {
        const pl = crops[Math.floor(this.rand() * crops.length)];
        const den = FOX_DENS[Math.floor(this.rand() * FOX_DENS.length)];
        this.spawn('fox', den, pl.i, 2.3);
      }
    }
    if (plan.deer && this.deerT <= 0) {
      this.deerT = this.between(plan.deer);
      if (!late && live('deer') < 1) this.spawn('deer', DEER_TRAILS[Math.floor(this.rand() * DEER_TRAILS.length)], -1, 2.0);
    }
    for (const v of this.visitors) {
      v.t += dt;
      const goal = v.state === 'in' || v.state === 'nibble' ? (v.plot >= 0 ? this.plots[v.plot] : { x: FEED_TROUGH.x + 0.9, z: FEED_TROUGH.z }) : { x: v.ex, z: v.ez };
      // the farmer comes close: it bolts
      if ((v.state === 'in' || v.state === 'nibble') && dist(v, this.player) < SHOO_R) this.shoo(v, 'player');
      if (v.state === 'in' || v.state === 'out' || v.state === 'flee') {
        const dx = goal.x - v.x, dz = goal.z - v.z, d = Math.hypot(dx, dz);
        const sp = v.state === 'flee' ? 7.5 : v.speed;
        const stop = v.state === 'in' ? (v.plot >= 0 ? 0.6 : 0.2) : 0.5;
        if (d > stop) { v.x += (dx / d) * sp * dt; v.z += (dz / d) * sp * dt; v.yaw = turn(v.yaw, Math.atan2(dx, dz), dt * 8); }
        else if (v.state === 'in') { v.state = 'nibble'; v.t = 0; }
        else v.state = v.state === 'flee' ? 'flee' : 'out';
      }
      if (v.state === 'nibble') {
        if (v.plot >= 0) {
          const pl = this.plots[v.plot];
          if (pl.state !== 'growing' && pl.state !== 'ripe') { this.leave(v); continue; }
          pl.nibble += dt / this.tune.nibble;
          if (pl.nibble >= 1) {
            pl.state = 'empty'; pl.crop = null; pl.grow = 0; pl.nibble = 0; pl.wait = 0;
            this.events.push({ type: 'eaten', plot: pl.i, id: v.id });
            this.leave(v);
          }
        } else {
          this.feed = Math.max(0, this.feed - dt * 0.07);
          if (v.t > 12 || this.feed <= 0) this.leave(v);
        }
      }
    }
    // gone once out of the map
    this.visitors = this.visitors.filter((v) => !((v.state === 'out' || v.state === 'flee') && Math.hypot(v.x - v.ex, v.z - v.ez) < 1));
  }

  private spawn(kind: VisitorKind, from: P2, plot: number, speed: number): void {
    const v: Visitor = { id: this.nextId++, kind, x: from.x, z: from.z, yaw: 0, state: 'in', plot, t: 0, ex: from.x, ez: from.z, speed };
    this.visitors.push(v);
    this.events.push({ type: 'visitor', id: v.id, kind });
  }

  private leave(v: Visitor): void {
    v.state = 'out';
    v.speed = 2.6;
  }

  private shoo(v: Visitor, by: 'player' | 'dog'): void {
    v.state = 'flee';
    // away from whoever chased it, to the nearest edge beyond the map
    const from = by === 'dog' ? this.dog : this.player;
    const ax = v.x - from.x, az = v.z - from.z;
    const edges: P2[] = [{ x: BOUNDS.x0 - 4, z: v.z }, { x: BOUNDS.x1 + 4, z: v.z }, { x: v.x, z: BOUNDS.z0 - 4 }, { x: v.x, z: BOUNDS.z1 + 4 }];
    const score = (e: P2) => Math.hypot(e.x - v.x, e.z - v.z) - ((e.x - v.x) * ax + (e.z - v.z) * az) / Math.max(0.1, Math.hypot(ax, az)) * 0.8;
    const e = edges.sort((a, b) => score(a) - score(b))[0];
    v.ex = e.x; v.ez = e.z;
    this.earn(SHOO_BONUS);
    this.stats.shooed++;
    this.totals.shooed++;
    this.events.push({ type: 'shoo', id: v.id, kind: v.kind, by, x: v.x, z: v.z });
  }

  private updateDog(dt: number, send: boolean): void {
    const d = this.dog, p = this.player;
    d.cooldown = Math.max(0, d.cooldown - dt);
    if (send && d.state === 'follow') {
      const prey = this.visitors.filter((v) => v.state === 'in' || v.state === 'nibble').sort((a, b) => dist(a, d) - dist(b, d))[0];
      if (prey && d.cooldown <= 0) { d.state = 'chase'; d.target = prey.id; d.cooldown = DOG_COOLDOWN; this.events.push({ type: 'dog', go: true }); }
      else this.events.push({ type: 'dog', go: false });
    }
    let gx = p.x - Math.sin(p.yaw) * 1.6 - Math.cos(p.yaw) * 0.8, gz = p.z - Math.cos(p.yaw) * 1.6 + Math.sin(p.yaw) * 0.8, top = 6.5, stop = 0.5;
    if (d.state === 'chase') {
      const v = this.visitors.find((q) => q.id === d.target);
      if (!v || v.state === 'flee' || v.state === 'out') d.state = 'return';
      else {
        gx = v.x; gz = v.z; top = 9; stop = 0;
        if (dist(d, v) < 1.8) { this.shoo(v, 'dog'); d.state = 'return'; }
      }
    } else if (d.state === 'return' && dist(d, p) < 2.6) d.state = 'follow';
    const dx = gx - d.x, dz = gz - d.z, dd = Math.hypot(dx, dz);
    if (dd > stop + 0.15) {
      const want = Math.min(top, d.state === 'follow' ? dd * 2.2 : top);
      d.speed += (want - d.speed) * Math.min(1, dt * 6);
      d.x += (dx / dd) * d.speed * dt;
      d.z += (dz / dd) * d.speed * dt;
      d.yaw = turn(d.yaw, Math.atan2(dx, dz), dt * 10);
    } else {
      d.speed *= Math.max(0, 1 - dt * 8);
      if (d.speed < 0.05) d.speed = 0;
    }
    if (d.state !== 'chase') collide(d, 0.3, false);
  }

  private updateOrders(dt: number): void {
    for (const o of [...this.orders]) {
      o.time -= dt;
      if (o.time <= 0) {
        this.orders.splice(this.orders.indexOf(o), 1);
        this.stats.missed++;
        this.totals.missed++;
        this.hearts--;
        this.orderGap = 3;
        this.events.push({ type: 'orderMissed', id: o.id });
        if (this.hearts <= 0) {
          this.phase = 'over';
          this.won = false;
          this.events.push({ type: 'lost' });
          return;
        }
      }
    }
    const plan = dayPlan(this.day);
    // no new order in the day's last stretch (it could not be filled in time)
    const open = this.clock < this.tune.dayLen - 22;
    if (this.orders.length < plan.maxOrders && open) {
      this.orderGap -= dt;
      if (this.orderGap <= 0) {
        this.newOrder(plan.maxItems, plan.maxLines);
        this.orderGap = this.orders.length < 2 ? 4 + this.rand() * 4 : 8 + this.rand() * 6;
      }
    }
  }

  /** How many animals make a product (the market asks no more of it at once than they can give). */
  producers(item: ItemId): number {
    return this.animals.filter((a) => ANIMALS[a.kind].product === item).length;
  }

  /** A new order: a few lines of what the farm can make today. */
  newOrder(maxItems: number, maxLines: number): Order {
    // what the open orders already ask of each animal product
    const asked = new Map<ItemId, number>();
    for (const o of this.orders) for (const l of o.lines) asked.set(l.item, (asked.get(l.item) ?? 0) + l.qty - l.got);
    const cap = (it: ItemId) => (CROP_IDS.includes(it as CropId) ? 3 : Math.max(0, this.producers(it) * 2 - (asked.get(it) ?? 0)));
    // crops twice as often as animal products
    const pool = this.available().filter((it) => cap(it) > 0).flatMap((it) => (CROP_IDS.includes(it as CropId) ? [it, it] : [it]));
    const lines: OrderLine[] = [];
    const nl = 1 + Math.floor(this.rand() * maxLines);
    let total = Math.max(nl, Math.min(maxItems, 2 + Math.floor(this.rand() * (maxItems - 1))));
    for (let k = 0; k < nl && pool.length; k++) {
      const item = pool[Math.floor(this.rand() * pool.length)];
      for (let j = pool.length - 1; j >= 0; j--) if (pool[j] === item) pool.splice(j, 1);
      const left = nl - k - 1;
      const q = Math.max(1, Math.min(cap(item), 3, k === nl - 1 ? total : 1 + Math.floor(this.rand() * Math.max(1, total - left))));
      total -= q;
      lines.push({ item, qty: q, got: 0 });
    }
    const items = lines.reduce((s, l) => s + l.qty, 0);
    const value = lines.reduce((s, l) => s + ITEM_VALUE[l.item] * l.qty, 0);
    // the first order of the season is the tutorial's: more time
    const first = this.day === 1 && this.totals.filled + this.totals.missed + this.orders.length === 0;
    const max = (this.tune.orderBase + this.tune.orderPerItem * items) * (first ? 1.6 : 1);
    const o: Order = { id: this.nextId++, lines, time: max, max, reward: Math.round(value * 1.4 + 6 * lines.length) };
    this.orders.push(o);
    this.events.push({ type: 'orderNew', id: o.id });
    return o;
  }
}

/** Turns an angle towards another by at most `k` of the way (shortest way round). */
export function turn(a: number, b: number, k: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * Math.min(1, k);
}

export { inRect };
