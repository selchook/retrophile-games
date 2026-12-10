// Clover Farm 2.0: the rules. A pure simulation (no Phaser, no three.js) of an endless farm: the
// farmer's walk and context action, the plots and fruit trees, the animals and their feeders, the
// production buildings and their queues, the market's rotating orders, the visitors and the dog,
// the land, the shop, XP and levels, and the Farm Value (the score: every coin ever earned plus
// what the farm's land, buildings, animals, trees and decor cost; it never goes down). The whole
// farm is one JSON-able `FarmState` (save.ts keeps it in the browser); the player, the dog and the
// visitors are only for this session. The Play scene feeds it input and draws it; the autopilot
// (bot.ts) drives it the same way.
import { brushCells, pathBlocked, pathLand, defaultPaths, decodePaths, encodePaths } from './paths';
import { GOALS, GOAL_SLOTS, newGoals, listedGoal, madeGoal, goalProgress, cropsAt, productsOf, makesAt, type Goal, type GoalsState, type Holdings } from './goals';
import {
  CROPS, TREES, ANIMALS, BUILDINGS, DECOR, DUCK, UPGRADES, VALUE, ITEM_XP, FEED_UNITS, START, CROP_IDS, TREE_IDS, ANIMAL_KINDS,
  BUILDING_KINDS, ITEM_IDS, PATH_PRICE, SHOO_BONUS, ORDER_MARKUP, CART_BONUS, CART_LEVEL, SELL_RATE, FOX_LEVEL, DEER_LEVEL,
  bSpeed, bQueue, bUpgradeCost, charmBonus, parcelPrice, xpNeed, orderSlots, isCrop,
  type CropId, type TreeId, type AnimalKind, type ItemId, type Good, type VisitorKind, type BuildingKind, type DecorKind,
  type UpgradeId, type Recipe,
} from './defs';
import {
  PLOTS, TREE_SLOTS, LOTS, DECOR_SLOTS, PENS, PARCELS, MARKET, POND, SPAWN, COOP_DOOR, HEN_YARD, COOP_TROUGH, HOME_PLOTS, PLOT_SIZE,
  LOT_HALF, LAND_GATES, lotFront, collide, dist, inRect, onOwned, neighbours, parcelAt, type P2, type Circle, type Rect,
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

// ------------------------------------------------------------------ the saved farm

export interface PlotS { crop: CropId | null; grow: number; fert: boolean; nibble: number }
export interface TreeS { kind: TreeId | null; grow: number; fruit: number }
export interface AnimalS { id: number; kind: AnimalKind; pen: number; prod: number; ready: boolean; coat: number }
export interface BuildingS { kind: BuildingKind; lv: number; queue: { r: string; t: number }[]; done: Good[] }
export interface OrderLine { item: ItemId; qty: number }
export interface Order { id: number; lines: OrderLine[]; reward: number; xp: number; time: number; max: number; cart: boolean }

export interface FarmState {
  v: 2;
  /** Days ended (END THE DAY) so far. */
  day: number;
  coins: number;
  /** Every coin ever earned (orders, sales, shooed visitors). */
  earned: number;
  /** What the land, buildings and their upgrades, animals, trees and decor cost. */
  assets: number;
  level: number;
  xp: number;
  owned: boolean[];
  plotsOpen: number;
  plots: PlotS[];
  trees: TreeS[];
  animals: AnimalS[];
  /** Feed units in each pen's trough, and the hen house's. */
  penFood: number[];
  coopFood: number;
  buildings: (BuildingS | null)[];
  decor: (DecorKind | null)[];
  /** Ducks on the home pond. */
  ducks: number;
  /** The paths' cells (paths.ts bitset); null while the farm keeps its first paths. */
  paths: string | null;
  store: Partial<Record<ItemId, number>>;
  orders: Order[];
  up: Record<UpgradeId, number>;
  seed: CropId;
  tree: TreeId;
  nextId: number;
  orderGap: number;
  cartT: number;
  /** Seconds played (all sessions). */
  played: number;
  totals: { orders: number; harvested: number; collected: number; made: number; shooed: number; sold: number };
  /** Tallies the goals count (goals.ts): `h:<item>`, `c:<item>`, `m:<item>`, order, sell, shoo, plant. */
  count: Record<string, number>;
  /** The task board's goals. */
  goals: GoalsState;
}

export function newFarm(): FarmState {
  return {
    v: 2, day: 1, coins: START.coins, earned: 0, assets: 0, level: 1, xp: 0,
    owned: PARCELS.map(() => false), plotsOpen: START.plots,
    plots: PLOTS.map(() => ({ crop: null, grow: 0, fert: false, nibble: 0 })),
    trees: TREE_SLOTS.map(() => ({ kind: null, grow: 0, fruit: 0 })),
    animals: [], penFood: PENS.map((_, i) => (i === 0 ? 6 : 0)), coopFood: 6,
    buildings: LOTS.map(() => null), decor: DECOR_SLOTS.map(() => null), ducks: 0, paths: null, store: {}, orders: [],
    up: { plots: 0, barn: 0, coop: 0, boots: 0 }, seed: 'wheat', tree: 'apple', nextId: 1, orderGap: 1, cartT: 240, played: 0,
    totals: { orders: 0, harvested: 0, collected: 0, made: 0, shooed: 0, sold: 0 },
    count: {}, goals: newGoals(),
  };
}

// ------------------------------------------------------------------ this session

export type AnimalState = 'idle' | 'walk' | 'eat' | 'held';
/** An animal's walk (not saved: it starts somewhere in its pen each session). */
export interface Walker { x: number; z: number; yaw: number; state: AnimalState; tx: number; tz: number; t: number; age: number }

export type VisitorState = 'in' | 'nibble' | 'out' | 'flee';
export interface Visitor {
  id: number; kind: VisitorKind; x: number; z: number; yaw: number; state: VisitorState;
  /** The plot a fox is after, or the pen whose trough a deer raids. */
  target: number; t: number; ex: number; ez: number; speed: number;
}

export type TargetKind = 'plot' | 'tree' | 'animal' | 'feeder' | 'coop' | 'coopFeed' | 'market' | 'lot' | 'decor' | 'pond' | 'land';
/** What USE would do here; `ok` false when it cannot. */
export type Act =
  | 'plant' | 'poorSeed' | 'growing' | 'harvest' | 'barnFull' | 'plantTree' | 'poorTree' | 'pick'
  | 'collect' | 'notReady' | 'hungry' | 'feed' | 'needFeed' | 'troughFull' | 'eggs' | 'noEggs'
  | 'market' | 'build' | 'work' | 'decorate' | 'ducks' | 'buyLand';

export interface Target { kind: TargetKind; i: number; act: Act; ok: boolean; x: number; z: number }

export type SimEvent =
  | { type: 'plant'; plot: number; crop: CropId; fert: boolean }
  | { type: 'harvest'; plot: number; item: ItemId; n: number }
  | { type: 'ripe'; plot: number }
  | { type: 'plantTree'; tree: number }
  | { type: 'pick'; tree: number; item: ItemId; n: number }
  | { type: 'collect'; animal: number; item: ItemId; n: number }
  | { type: 'eggs'; n: number }
  | { type: 'ready'; animal: number }
  | { type: 'feed'; pen: number; units: number }
  | { type: 'made'; lot: number; item: Good; n: number }
  | { type: 'collected'; lot: number; n: number }
  | { type: 'open'; what: 'market' | 'lot' | 'decor' | 'pond' | 'land'; i: number }
  | { type: 'orderDone'; id: number; reward: number; xp: number; cart: boolean }
  | { type: 'orderNew'; id: number; cart: boolean }
  | { type: 'orderGone'; id: number }
  | { type: 'sold'; item: ItemId; coins: number }
  | { type: 'visitor'; id: number; kind: VisitorKind }
  | { type: 'shoo'; id: number; kind: VisitorKind; by: 'player' | 'dog'; x: number; z: number }
  | { type: 'eaten'; plot: number }
  | { type: 'dog'; go: boolean }
  | { type: 'deny'; act: Act }
  | { type: 'bought'; what: 'animal' | 'building' | 'decor' | 'duck' | 'upgrade' | 'parcel' | 'tree' | 'buildingUp'; id: string; i: number; cost: number }
  | { type: 'levelUp'; level: number }
  /** A goal on the board is done (once a session), or was claimed. */
  | { type: 'goalReady'; id: string }
  | { type: 'goalClaim'; id: string; coins: number; xp: number }
  | { type: 'xp'; n: number };

export interface SimInput {
  /** Move direction (x east, z south), length ≤ 1. */
  mx: number;
  mz: number;
  /** USE held, and pressed this frame. */
  use: boolean;
  usePressed: boolean;
  /** Next seed (or tree) (pressed). */
  swap: boolean;
  /** Send the dog (pressed). */
  dog: boolean;
}

export const NO_INPUT: SimInput = { mx: 0, mz: 0, use: false, usePressed: false, swap: false, dog: false };

/** Seconds USE is held to milk, shear or brush an animal. */
export const COLLECT_HOLD = 0.45;
/** Seconds the farmer stands still while working a plot or a station. */
const WORK = 0.28;
const PLAYER_R = 0.38;
const DOG_COOLDOWN = 9;
const SHOO_R = 2.6;
/** A trough holds this many feed units. */
export const TROUGH_CAP = 12;

export type Why = 'poor' | 'level' | 'room' | 'max' | 'lot' | 'far' | 'owned' | null;

export class Sim {
  s: FarmState;
  rand: () => number;
  player = { x: SPAWN.x, z: SPAWN.z, yaw: Math.PI, speed: 0, busy: 0, work: '' as Act | '' };
  walkers = new Map<number, Walker>();
  visitors: Visitor[] = [];
  dog = { x: SPAWN.x - 1.4, z: SPAWN.z + 1.2, yaw: Math.PI, speed: 0, state: 'follow' as 'follow' | 'chase' | 'return', target: -1, cooldown: 0 };
  events: SimEvent[] = [];
  /** USE held on an animal: seconds so far. */
  collectT = 0;
  /** Coins and XP earned this session (the day's summary). */
  session = { earned: 0, xp: 0, orders: 0, levels: 0, value0: 0 };
  /** Solid circles and boxes of the buildings and decor (rebuilt when they change). */
  extra: { circles: Circle[]; rects: Rect[] } = { circles: [], rects: [] };
  /** The paths, one byte a cell (paths.ts); kept in the save as a bitset once they change. */
  readonly paths: Uint8Array;
  private foxT = 50;
  private deerT = 70;
  private visitorId = 1;

  constructor(state: FarmState | null, seed = 1) {
    this.s = state ?? newFarm();
    this.rand = seeded(seed);
    this.paths = decodePaths(this.s.paths) ?? defaultPaths();
    if (!state) {
      // the farm's first animals: two hens and a cow, a little fed
      this.addAnimal('chicken'); this.addAnimal('chicken'); this.addAnimal('cow');
      this.s.orderGap = 0.5;
    }
    for (const a of this.s.animals) this.walker(a, true);
    this.rebuildSolids();
    this.session.value0 = this.value;
  }

  // ------------------------------------------------------------------ derived

  get value(): number { return Math.round(this.s.earned + this.s.assets); }
  get coins(): number { return this.s.coins; }
  get level(): number { return this.s.level; }
  get storeCap(): number { return START.barn + this.s.up.barn * START.barnStep; }
  get stored(): number { let n = 0; for (const k in this.s.store) n += this.s.store[k as ItemId] ?? 0; return n; }
  get storeRoom(): number { return Math.max(0, this.storeCap - this.stored); }
  get coopCap(): number { return START.coop + this.s.up.coop * START.coopStep; }
  get speed(): number { return START.speed * (1 + this.s.up.boots * START.speedStep); }
  get charm(): number { let c = this.s.ducks * DUCK.charm; for (const d of this.s.decor) if (d) c += DECOR[d].charm; return c; }
  get ownedCount(): number { return this.s.owned.filter(Boolean).length; }
  has(it: ItemId): number { return this.s.store[it] ?? 0; }

  /** Whether a slot of a parcel (-1: home) is on the farm's land. */
  owns(parcel: number): boolean { return parcel === -1 || !!this.s.owned[parcel]; }
  plotOpen(i: number): boolean { const p = PLOTS[i]; return p.parcel === -1 ? i < this.s.plotsOpen : this.owns(p.parcel); }

  seeds(): CropId[] { return CROP_IDS.filter((c) => CROPS[c].level <= this.s.level); }
  treeKinds(): TreeId[] { return TREE_IDS.filter((c) => TREES[c].level <= this.s.level); }
  dogReady(): boolean { return this.dog.cooldown <= 0 && this.dog.state === 'follow'; }

  penCount(pen: number): number { return this.s.animals.filter((a) => a.pen === pen).length; }
  hens(): number { return this.s.animals.filter((a) => a.kind === 'chicken').length; }

  // ------------------------------------------------------------------ money, XP, levels

  earn(n: number): void {
    n = Math.round(n);
    this.s.coins += n;
    this.s.earned += n;
    this.session.earned += n;
  }

  addXp(n: number): void {
    if (n <= 0) return;
    this.s.xp += n;
    this.session.xp += n;
    this.events.push({ type: 'xp', n });
    while (this.s.xp >= xpNeed(this.s.level)) {
      this.s.xp -= xpNeed(this.s.level);
      this.s.level++;
      this.session.levels++;
      this.events.push({ type: 'levelUp', level: this.s.level });
    }
  }

  private spend(cost: number, asset: boolean): boolean {
    if (cost > this.s.coins) return false;
    this.s.coins -= cost;
    if (asset) this.s.assets += cost;
    return true;
  }

  /** Adds goods to the barn as far as there is room; returns how many went in. */
  store(it: ItemId, n: number): number {
    const k = Math.min(n, this.storeRoom);
    if (k > 0) this.s.store[it] = (this.s.store[it] ?? 0) + k;
    return k;
  }

  take(it: ItemId, n: number): boolean {
    if (this.has(it) < n) return false;
    this.s.store[it] = this.has(it) - n;
    if (!this.s.store[it]) delete this.s.store[it];
    return true;
  }

  // ------------------------------------------------------------------ the shop

  /** Why a purchase cannot happen now (null: it can). */
  animalWhy(kind: AnimalKind): Why {
    const d = ANIMALS[kind];
    if (d.level > this.s.level) return 'level';
    if (this.homeFor(kind) === null) return 'room';
    return d.price > this.s.coins ? 'poor' : null;
  }

  /** Where a new animal would live: -1 the hen house, a pen index, or null when full. */
  homeFor(kind: AnimalKind): number | null {
    if (ANIMALS[kind].home === 'coop') return this.hens() < this.coopCap ? -1 : null;
    for (let i = 0; i < PENS.length; i++) if (this.owns(PENS[i].parcel) && this.penCount(i) < PENS[i].cap) return i;
    return null;
  }

  buyAnimal(kind: AnimalKind): boolean {
    if (this.animalWhy(kind)) return false;
    const cost = ANIMALS[kind].price;
    this.spend(cost, true);
    const a = this.addAnimal(kind);
    this.addXp(Math.round(cost / 40));
    this.events.push({ type: 'bought', what: 'animal', id: kind, i: a.id, cost });
    return true;
  }

  addAnimal(kind: AnimalKind): AnimalS {
    const home = this.homeFor(kind) ?? (ANIMALS[kind].home === 'coop' ? -1 : 0);
    const a: AnimalS = { id: this.s.nextId++, kind, pen: home, prod: 0.3 * this.rand(), ready: false, coat: this.rand() < 0.5 ? 0 : 1 };
    this.s.animals.push(a);
    this.walker(a, false);
    return a;
  }

  private walker(a: AnimalS, inside: boolean): Walker {
    const area = this.areaOf(a);
    const p = this.pointIn(area);
    const gate = a.pen >= 0 ? this.gatePoint(a.pen) : { x: COOP_DOOR.x, z: COOP_DOOR.z };
    const w: Walker = { x: inside ? p.x : gate.x, z: inside ? p.z : gate.z, yaw: Math.PI, state: inside ? 'idle' : 'walk', tx: p.x, tz: p.z, t: 1 + this.rand() * 2, age: inside ? 99 : 0 };
    this.walkers.set(a.id, w);
    return w;
  }

  /** Where an animal roams. */
  areaOf(a: AnimalS): Rect { return a.pen >= 0 ? PENS[a.pen].inner : HEN_YARD; }
  private pointIn(r: Rect): P2 { return { x: r.x0 + this.rand() * (r.x1 - r.x0), z: r.z0 + this.rand() * (r.z1 - r.z0) }; }
  /** Just inside a pen's gate (new animals walk in from there). */
  gatePoint(pen: number): P2 {
    const p = PENS[pen], g = p.gate, m = (g.a + g.b) / 2;
    if (g.side === 'w') return { x: p.rect.x0 + 0.6, z: m };
    if (g.side === 'e') return { x: p.rect.x1 - 0.6, z: m };
    if (g.side === 'n') return { x: m, z: p.rect.z0 + 0.6 };
    return { x: m, z: p.rect.z1 - 0.6 };
  }

  buildingWhy(kind: BuildingKind, lot: number): Why {
    const d = BUILDINGS[kind];
    if (d.level > this.s.level) return 'level';
    if (lot < 0 || this.s.buildings[lot] || !this.owns(LOTS[lot].parcel)) return 'lot';
    return d.price > this.s.coins ? 'poor' : null;
  }

  /** The free building lot nearest to a point (null: none on the farm's land). */
  freeLot(near: P2 = this.player): number | null {
    let best: number | null = null, bd = Infinity;
    LOTS.forEach((l, i) => { if (!this.s.buildings[i] && this.owns(l.parcel)) { const d = dist(l, near); if (d < bd) { bd = d; best = i; } } });
    return best;
  }

  buyBuilding(kind: BuildingKind, lot: number): boolean {
    if (this.buildingWhy(kind, lot)) return false;
    const cost = BUILDINGS[kind].price;
    this.spend(cost, true);
    this.s.buildings[lot] = { kind, lv: 1, queue: [], done: [] };
    this.rebuildSolids();
    this.addXp(Math.round(cost / 30));
    this.events.push({ type: 'bought', what: 'building', id: kind, i: lot, cost });
    return true;
  }

  upgradeBuilding(lot: number): boolean {
    const b = this.s.buildings[lot];
    if (!b) return false;
    const cost = bUpgradeCost(b.kind, b.lv);
    if (!this.spend(cost, true)) return false;
    b.lv++;
    this.addXp(Math.round(cost / 40));
    this.events.push({ type: 'bought', what: 'buildingUp', id: b.kind, i: lot, cost });
    return true;
  }

  decorWhy(kind: DecorKind, slot: number): Why {
    const d = DECOR[kind];
    if (d.level > this.s.level) return 'level';
    if (slot < 0 || this.s.decor[slot] || !this.owns(DECOR_SLOTS[slot].parcel)) return 'lot';
    return d.price > this.s.coins ? 'poor' : null;
  }

  freeDecor(near: P2 = this.player): number | null {
    let best: number | null = null, bd = Infinity;
    DECOR_SLOTS.forEach((l, i) => { if (!this.s.decor[i] && this.owns(l.parcel)) { const d = dist(l, near); if (d < bd) { bd = d; best = i; } } });
    return best;
  }

  buyDecor(kind: DecorKind, slot: number): boolean {
    if (this.decorWhy(kind, slot)) return false;
    const cost = DECOR[kind].price;
    this.spend(cost, true);
    this.s.decor[slot] = kind;
    this.rebuildSolids();
    this.addXp(Math.round(cost / 25));
    this.events.push({ type: 'bought', what: 'decor', id: kind, i: slot, cost });
    return true;
  }

  duckWhy(): Why {
    if (DUCK.level > this.s.level) return 'level';
    if (this.s.ducks >= DUCK.max) return 'max';
    return DUCK.price > this.s.coins ? 'poor' : null;
  }

  /** One more duck on the home pond. */
  buyDuck(): boolean {
    if (this.duckWhy()) return false;
    this.spend(DUCK.price, true);
    this.s.ducks++;
    this.addXp(Math.round(DUCK.price / 25));
    this.events.push({ type: 'bought', what: 'duck', id: 'duck', i: this.s.ducks - 1, cost: DUCK.price });
    return true;
  }

  /**
   * Lays a path (on) or digs it up (off) under the brush at (x, z): the cells that changed, the
   * coins they cost, and whether a cell had to be left as it was: `blocked` (not the farm's land,
   * or something there) or `poor` (no coins for it). Each new cell costs PATH_PRICE (not an asset:
   * the Farm Value does not change); digging up is free and pays nothing back.
   */
  paintPath(x: number, z: number, on: boolean): { changed: number[]; blocked: boolean; poor: boolean; cost: number } {
    const changed: number[] = [];
    let blocked = false, poor = false, cost = 0;
    for (const i of brushCells(x, z)) {
      if (!!this.paths[i] === on) continue;
      if (on && (!pathLand(i, this.s.owned) || pathBlocked(i))) { blocked = true; continue; }
      if (on && !this.spend(PATH_PRICE, false)) { poor = true; continue; }
      if (on) cost += PATH_PRICE;
      this.paths[i] = on ? 1 : 0;
      changed.push(i);
    }
    if (changed.length) this.s.paths = encodePaths(this.paths);
    return { changed, blocked, poor, cost };
  }

  upgradeCost(id: UpgradeId): number | null {
    if (id === 'plots' && this.s.plotsOpen >= HOME_PLOTS) return null;
    return UPGRADES[id].cost(this.s.up[id]);
  }

  upgradeWhy(id: UpgradeId): Why {
    const c = this.upgradeCost(id);
    if (c === null) return 'max';
    if (UPGRADES[id].level > this.s.level) return 'level';
    return c > this.s.coins ? 'poor' : null;
  }

  buyUpgrade(id: UpgradeId): boolean {
    if (this.upgradeWhy(id)) return false;
    const cost = this.upgradeCost(id)!;
    this.spend(cost, true);
    this.s.up[id]++;
    if (id === 'plots') this.s.plotsOpen = Math.min(HOME_PLOTS, this.s.plotsOpen + START.plotStep);
    this.addXp(Math.round(cost / 30));
    this.events.push({ type: 'bought', what: 'upgrade', id, i: this.s.up[id], cost });
    return true;
  }

  /** A parcel can be bought when it borders land the farm owns. */
  parcelWhy(i: number): Why {
    if (this.s.owned[i]) return 'owned';
    if (!neighbours(i).some((k) => this.owns(k))) return 'far';
    return this.parcelPrice() > this.s.coins ? 'poor' : null;
  }

  parcelPrice(): number { return parcelPrice(this.ownedCount); }

  /** A "for sale" sign stands on this edge: the parcel is for sale and the land it faces is the farm's. */
  landOpen(parcel: number, from: number): boolean { return !this.s.owned[parcel] && this.owns(from); }

  buyParcel(i: number): boolean {
    if (this.parcelWhy(i)) return false;
    const cost = this.parcelPrice();
    this.spend(cost, true);
    this.s.owned[i] = true;
    this.addXp(Math.round(cost / 30));
    this.events.push({ type: 'bought', what: 'parcel', id: PARCELS[i].theme, i, cost });
    return true;
  }

  // ------------------------------------------------------------------ the market

  /** Whether the barn holds everything an order asks for. */
  canFill(o: Order): boolean { return o.lines.every((l) => this.has(l.item) >= l.qty); }

  deliver(id: number): boolean {
    const o = this.s.orders.find((q) => q.id === id);
    if (!o || !this.canFill(o)) return false;
    for (const l of o.lines) this.take(l.item, l.qty);
    this.s.orders.splice(this.s.orders.indexOf(o), 1);
    this.earn(o.reward);
    this.addXp(o.xp);
    this.s.totals.orders++;
    this.tally('order', 1);
    this.session.orders++;
    this.s.orderGap = 4 + this.rand() * 4;
    this.events.push({ type: 'orderDone', id: o.id, reward: o.reward, xp: o.xp, cart: o.cart });
    return true;
  }

  /** Sends an order away; another comes a little later. */
  skip(id: number): boolean {
    const o = this.s.orders.find((q) => q.id === id);
    if (!o) return false;
    this.s.orders.splice(this.s.orders.indexOf(o), 1);
    this.s.orderGap = Math.max(this.s.orderGap, 12);
    this.events.push({ type: 'orderGone', id });
    return true;
  }

  sellPrice(it: ItemId): number { return Math.max(1, Math.round(VALUE[it] * SELL_RATE)); }

  sell(it: ItemId, n = 1): boolean {
    n = Math.min(n, this.has(it));
    if (n <= 0) return false;
    this.take(it, n);
    const coins = this.sellPrice(it) * n;
    this.earn(coins);
    this.s.totals.sold += n;
    this.tally('sell', n);
    this.events.push({ type: 'sold', item: it, coins });
    return true;
  }

  // ------------------------------------------------------------------ the buildings

  recipesOf(lot: number): Recipe[] {
    const b = this.s.buildings[lot];
    return b ? BUILDINGS[b.kind].recipes : [];
  }

  queueWhy(lot: number, r: Recipe): Why {
    const b = this.s.buildings[lot];
    if (!b) return 'lot';
    if (r.level > this.s.level) return 'level';
    if (b.queue.length >= bQueue(b.lv)) return 'room';
    return r.in.every(([it, n]) => this.has(it) >= n) ? null : 'poor';
  }

  /** Puts a batch in a building's queue, its ingredients taken from the barn. */
  queue(lot: number, recipe: string): boolean {
    const r = this.recipesOf(lot).find((q) => q.id === recipe);
    if (!r || this.queueWhy(lot, r)) return false;
    for (const [it, n] of r.in) this.take(it, n);
    const b = this.s.buildings[lot]!;
    b.queue.push({ r: r.id, t: r.time / bSpeed(b.lv) });
    return true;
  }

  /** Moves a building's finished goods into the barn (as far as there is room). */
  collectLot(lot: number): number {
    const b = this.s.buildings[lot];
    if (!b || !b.done.length) return 0;
    let n = 0;
    while (b.done.length && this.storeRoom > 0) { this.store(b.done.shift()!, 1); n++; }
    if (n) this.events.push({ type: 'collected', lot, n });
    return n;
  }

  // ------------------------------------------------------------------ the farmer's context action

  /** The nearest thing within reach and what USE would do with it. */
  target(): Target | null {
    const p = this.player;
    let best: Target | null = null, bestD = Infinity;
    const offer = (t: Target, d: number) => { if (d < bestD) { best = t; bestD = d; } };
    for (let i = 0; i < PLOTS.length; i++) {
      const pl = PLOTS[i];
      const d = Math.max(Math.abs(p.x - pl.x), Math.abs(p.z - pl.z));
      if (d > PLOT_SIZE / 2 + 0.45 || !this.plotOpen(i)) continue;
      offer({ kind: 'plot', i, ...this.plotAct(i), x: pl.x, z: pl.z }, d * 0.9);
    }
    for (let i = 0; i < TREE_SLOTS.length; i++) {
      const tr = TREE_SLOTS[i];
      const d = dist(p, tr);
      if (d > 1.7 || !this.owns(tr.parcel)) continue;
      offer({ kind: 'tree', i, ...this.treeAct(i), x: tr.x, z: tr.z }, d * 0.9);
    }
    const station = (kind: TargetKind, i: number, c: Circle, a: { act: Act; ok: boolean }, at?: P2) => {
      const d = dist(p, c);
      if (d <= c.r) offer({ kind, i, ...a, x: at?.x ?? c.x, z: at?.z ?? c.z }, d);
    };
    station('market', 0, MARKET, { act: 'market', ok: true });
    PENS.forEach((pen, i) => { if (this.owns(pen.parcel)) station('feeder', i, pen.feeder, this.feedAct(this.s.penFood[i]), pen.trough); });
    station('coopFeed', 0, { x: COOP_TROUGH.x, z: COOP_TROUGH.z + 1.2, r: 1.6 }, this.feedAct(this.s.coopFood), COOP_TROUGH);
    const eggs = this.s.animals.filter((a) => a.kind === 'chicken' && a.ready).length;
    station('coop', 0, COOP_DOOR, eggs ? (this.storeRoom > 0 ? { act: 'eggs', ok: true } : { act: 'barnFull', ok: false }) : { act: 'noEggs', ok: false });
    LOTS.forEach((l, i) => {
      if (!this.owns(l.parcel)) return;
      station('lot', i, lotFront(l), this.s.buildings[i] ? { act: 'work', ok: true } : { act: 'build', ok: true }, l);
    });
    DECOR_SLOTS.forEach((d, i) => { if (this.owns(d.parcel) && !this.s.decor[i]) station('decor', i, { x: d.x, z: d.z, r: 1.3 }, { act: 'decorate', ok: true }); });
    // the pond's edge: ducks for it, once they are on sale and while it has room
    if (DUCK.level <= this.s.level && this.s.ducks < DUCK.max) station('pond', 0, { x: POND.x, z: POND.z, r: POND.r + 1.7 }, { act: 'ducks', ok: true });
    for (const g of LAND_GATES) if (this.landOpen(g.parcel, g.from)) station('land', g.parcel, { x: g.x, z: g.z, r: 2.4 }, { act: 'buyLand', ok: true });
    for (const [i, a] of this.s.animals.entries()) {
      if (a.kind === 'chicken') continue;
      const w = this.walkers.get(a.id);
      if (!w || w.age < 3) continue;
      const d = dist(p, w);
      if (d > 1.9) continue;
      const act: Act = !a.ready ? (this.s.penFood[a.pen] > 0 ? 'notReady' : 'hungry') : this.storeRoom <= 0 ? 'barnFull' : 'collect';
      // a ready animal wins over the plots and troughs round it
      offer({ kind: 'animal', i, act, ok: act === 'collect', x: w.x, z: w.z }, a.ready ? d * 0.5 : d + 0.6);
    }
    return best;
  }

  private feedAct(food: number): { act: Act; ok: boolean } {
    if (food > TROUGH_CAP - 1) return { act: 'troughFull', ok: false };
    return this.has('feed') || this.has('wheat') ? { act: 'feed', ok: true } : { act: 'needFeed', ok: false };
  }

  plotAct(i: number): { act: Act; ok: boolean } {
    const pl = this.s.plots[i];
    if (!pl.crop) return this.s.coins >= CROPS[this.s.seed].seed ? { act: 'plant', ok: true } : { act: 'poorSeed', ok: false };
    if (pl.grow < 1) return { act: 'growing', ok: false };
    return this.storeRoom > 0 ? { act: 'harvest', ok: true } : { act: 'barnFull', ok: false };
  }

  treeAct(i: number): { act: Act; ok: boolean } {
    const tr = this.s.trees[i];
    if (!tr.kind) {
      if (!this.treeKinds().length) return { act: 'growing', ok: false };
      return this.s.coins >= TREES[this.s.tree].sapling ? { act: 'plantTree', ok: true } : { act: 'poorTree', ok: false };
    }
    if (tr.grow < 1 || tr.fruit < 1) return { act: 'growing', ok: false };
    return this.storeRoom > 0 ? { act: 'pick', ok: true } : { act: 'barnFull', ok: false };
  }

  private use(t: Target): void {
    const p = this.player;
    if (!t.ok) { if (t.act !== 'growing' && t.act !== 'notReady') this.events.push({ type: 'deny', act: t.act }); return; }
    p.yaw = Math.atan2(t.x - p.x, t.z - p.z);
    p.busy = WORK;
    p.work = t.act;
    switch (t.kind) {
      case 'plot': {
        const pl = this.s.plots[t.i];
        if (t.act === 'plant') {
          const c = this.s.seed;
          this.s.coins -= CROPS[c].seed;
          pl.crop = c; pl.grow = 0; pl.nibble = 0;
          pl.fert = this.take('fertiliser', 1);
          this.tally('plant', 1);
          this.events.push({ type: 'plant', plot: t.i, crop: c, fert: pl.fert });
        } else if (t.act === 'harvest') {
          const item = pl.crop!;
          const n = this.store(item, CROPS[item].yield * (pl.fert ? 2 : 1));
          this.s.totals.harvested += n;
          this.tally('h:' + item, n);
          this.addXp(ITEM_XP[item] * n);
          pl.crop = null; pl.grow = 0; pl.nibble = 0; pl.fert = false;
          this.events.push({ type: 'harvest', plot: t.i, item, n });
        }
        break;
      }
      case 'tree': {
        const tr = this.s.trees[t.i];
        if (t.act === 'plantTree') {
          const k = this.s.tree;
          this.spend(TREES[k].sapling, true);
          tr.kind = k; tr.grow = 0; tr.fruit = 0;
          this.addXp(3);
          this.events.push({ type: 'plantTree', tree: t.i });
        } else {
          const item = tr.kind!;
          const n = this.store(item, TREES[item].yield);
          tr.fruit = 0;
          this.s.totals.harvested += n;
          this.tally('h:' + item, n);
          this.addXp(ITEM_XP[item] * n);
          this.events.push({ type: 'pick', tree: t.i, item, n });
        }
        break;
      }
      case 'feeder': this.feed(t.i); break;
      case 'coopFeed': this.feed(-1); break;
      case 'coop': {
        let n = 0;
        for (const a of this.s.animals) {
          if (a.kind !== 'chicken' || !a.ready || this.storeRoom <= 0) continue;
          n += this.store('egg', ANIMALS.chicken.yield);
          a.ready = false; a.prod = 0;
        }
        this.s.totals.collected += n;
        this.tally('c:egg', n);
        this.addXp(ITEM_XP.egg * n);
        this.events.push({ type: 'eggs', n });
        break;
      }
      case 'market': p.busy = 0; this.events.push({ type: 'open', what: 'market', i: 0 }); break;
      case 'lot':
        p.busy = 0;
        this.collectLot(t.i);
        this.events.push({ type: 'open', what: 'lot', i: t.i });
        break;
      case 'decor': p.busy = 0; this.events.push({ type: 'open', what: 'decor', i: t.i }); break;
      case 'pond': p.busy = 0; this.events.push({ type: 'open', what: 'pond', i: 0 }); break;
      case 'land': p.busy = 0; this.events.push({ type: 'open', what: 'land', i: t.i }); break;
      default: break;
    }
  }

  /** Fills a trough (-1: the hen house's) from the barn: animal feed first, then wheat. */
  feed(pen: number): number {
    let food = pen < 0 ? this.s.coopFood : this.s.penFood[pen];
    let units = 0;
    for (const it of ['feed', 'wheat'] as ItemId[]) {
      const per = FEED_UNITS[it]!;
      while (food + per <= TROUGH_CAP + 0.01 && this.take(it, 1)) { food += per; units += per; }
    }
    // a last item to top it up
    if (!units) for (const it of ['wheat', 'feed'] as ItemId[]) if (food < TROUGH_CAP && this.take(it, 1)) { food = Math.min(TROUGH_CAP, food + FEED_UNITS[it]!); units = 1; break; }
    if (pen < 0) this.s.coopFood = food; else this.s.penFood[pen] = food;
    if (units) this.events.push({ type: 'feed', pen, units });
    return units;
  }

  private collect(a: AnimalS): void {
    const d = ANIMALS[a.kind];
    const n = this.store(d.product, d.yield);
    a.ready = false;
    a.prod = 0;
    const w = this.walkers.get(a.id);
    if (w) { w.state = 'idle'; w.t = 1.2; }
    this.s.totals.collected += n;
    this.tally('c:' + d.product, n);
    this.addXp(ITEM_XP[d.product] * n);
    this.player.busy = 0.2;
    this.events.push({ type: 'collect', animal: a.id, item: d.product, n });
  }

  /** The next seed the farm has unlocked (or, beside an empty tree spot, the next sapling). */
  nextSeed(near?: Target | null): void {
    if (near?.kind === 'tree' && this.treeKinds().length > 1) {
      const k = this.treeKinds();
      this.s.tree = k[(k.indexOf(this.s.tree) + 1) % k.length];
      return;
    }
    const s = this.seeds();
    this.s.seed = s[(s.indexOf(this.s.seed) + 1) % s.length];
  }

  setSeed(c: CropId): boolean {
    if (!this.seeds().includes(c)) return false;
    this.s.seed = c;
    return true;
  }

  /** The sapling the farmer plants at an empty tree spot. */
  setTree(k: TreeId): boolean {
    if (!this.treeKinds().includes(k)) return false;
    this.s.tree = k;
    return true;
  }

  // ------------------------------------------------------------------ the update

  update(dt: number, inp: SimInput = NO_INPUT): void {
    this.s.played += dt;
    this.updatePlayer(dt, inp);
    this.grow(dt);
    this.updateWalkers(dt);
    this.updateVisitors(dt);
    this.updateDog(dt, inp.dog);
    this.updateOrders(dt);
    this.updateGoals();
  }

  // ------------------------------------------------------------------ the goals

  private tally(key: string, n: number): void {
    if (n > 0) this.s.count[key] = (this.s.count[key] ?? 0) + n;
  }

  /** What the farm holds, for the goals that look at it. */
  holdings(): Holdings {
    const s = this.s;
    return {
      level: s.level, land: this.ownedCount, decor: s.decor.filter(Boolean).length + s.ducks,
      animals: (k) => s.animals.filter((a) => a.kind === k).length,
      buildings: (k) => s.buildings.filter((b) => b?.kind === k).length,
      upgrade: (k) => s.up[k],
    };
  }

  goalProgress(g: Goal): number { return goalProgress(g, this.s.count, this.holdings()); }
  goalDone(g: Goal): boolean { return this.goalProgress(g) >= g.n; }
  /** Goals done and waiting to be claimed. */
  get goalsReady(): number { return this.s.goals.active.filter((g) => this.goalDone(g)).length; }

  /** Pays a done goal out (coins and XP) and brings the next one. */
  claimGoal(id: string): boolean {
    const gs = this.s.goals, g = gs.active.find((q) => q.id === id);
    if (!g || !this.goalDone(g)) return false;
    gs.active.splice(gs.active.indexOf(g), 1);
    gs.claimed++;
    this.earn(g.coins);
    this.addXp(g.xp);
    this.events.push({ type: 'goalClaim', id, coins: g.coins, xp: g.xp });
    this.fillGoals();
    return true;
  }

  /** Fills the board: the next listed goal the level allows, else one made up from the farm. */
  fillGoals(): void {
    const gs = this.s.goals, h = this.holdings();
    while (gs.active.length < GOAL_SLOTS) {
      let g: Goal | null = null;
      while (!g && gs.next < GOALS.length && GOALS[gs.next].level <= this.s.level) {
        const q = listedGoal(GOALS[gs.next++]);
        q.base = this.s.count[q.key] ?? 0;
        // a holding the farm already has is no goal
        if (q.key.startsWith('have:') && goalProgress(q, this.s.count, h) >= q.n) g = null;
        else g = q;
      }
      if (!g) {
        const lv = this.s.level;
        g = madeGoal({
          level: lv, rand: seeded(gs.made * 7919 + 101),
          crops: cropsAt(lv, this.s.trees.filter((t) => t.kind).map((t) => t.kind!)),
          products: productsOf([...new Set(this.s.animals.map((a) => a.kind))]),
          makes: makesAt(lv, this.s.buildings.flatMap((b) => (b ? [b.kind] : []))),
        }, gs.made++, gs.active.map((q) => q.key));
        g.base = this.s.count[g.key] ?? 0;
      }
      gs.active.push(g);
    }
  }

  /** Goals announced this session (a done goal pops once). */
  private goalsSaid = new Set<string>();

  private updateGoals(): void {
    if (this.s.goals.active.length < GOAL_SLOTS) this.fillGoals();
    for (const g of this.s.goals.active) {
      if (this.goalsSaid.has(g.id) || !this.goalDone(g)) continue;
      this.goalsSaid.add(g.id);
      this.events.push({ type: 'goalReady', id: g.id });
    }
  }

  /**
   * The farm's work that goes on by itself: crops and trees grow, fed animals produce, buildings
   * work their queues. Also used for the time the farm was closed (offline progress).
   */
  grow(dt: number, quiet = false): void {
    const s = this.s;
    for (let i = 0; i < s.plots.length; i++) {
      const pl = s.plots[i];
      if (!pl.crop || pl.grow >= 1) continue;
      pl.grow += (dt / CROPS[pl.crop].grow) * (pl.fert ? 2 : 1);
      if (pl.grow >= 1) { pl.grow = 1; if (!quiet) this.events.push({ type: 'ripe', plot: i }); }
    }
    for (const tr of s.trees) {
      if (!tr.kind) continue;
      const d = TREES[tr.kind];
      if (tr.grow < 1) tr.grow = Math.min(1, tr.grow + dt / d.mature);
      else if (tr.fruit < 1) tr.fruit = Math.min(1, tr.fruit + dt / d.period);
    }
    for (const a of s.animals) {
      if (a.ready) continue;
      const fed = a.pen < 0 ? s.coopFood > 0 : s.penFood[a.pen] > 0;
      if (!fed) continue;
      a.prod += dt / ANIMALS[a.kind].period;
      if (a.prod >= 1) {
        a.prod = 1;
        a.ready = true;
        if (a.pen < 0) s.coopFood = Math.max(0, s.coopFood - 1); else s.penFood[a.pen] = Math.max(0, s.penFood[a.pen] - 1);
        if (!quiet) this.events.push({ type: 'ready', animal: a.id });
      }
    }
    s.buildings.forEach((b, lot) => {
      if (!b || !b.queue.length) return;
      const q = b.queue[0];
      q.t -= dt;
      if (q.t <= 0) {
        const r = BUILDINGS[b.kind].recipes.find((x) => x.id === q.r)!;
        b.queue.shift();
        if (b.queue.length) b.queue[0].t += q.t;
        for (let k = 0; k < r.n; k++) b.done.push(r.out);
        s.totals.made += r.n;
        this.tally('m:' + r.out, r.n);
        this.addXp(ITEM_XP[r.out] * r.n);
        if (!quiet) this.events.push({ type: 'made', lot, item: r.out, n: r.n });
      }
    });
  }

  /** Production that would have finished while the farm was closed (capped by the caller). */
  catchUp(seconds: number): { made: number; ripe: number; eggs: number } {
    const before = { made: this.s.totals.made };
    const ripe0 = this.s.plots.filter((p) => p.crop && p.grow >= 1).length;
    const ready0 = this.s.animals.filter((a) => a.ready).length;
    const step = 2;
    for (let t = 0; t < seconds; t += step) this.grow(Math.min(step, seconds - t), true);
    this.events = this.events.filter((e) => e.type === 'levelUp' || e.type === 'xp');
    return {
      made: this.s.totals.made - before.made,
      ripe: this.s.plots.filter((p) => p.crop && p.grow >= 1).length - ripe0,
      eggs: this.s.animals.filter((a) => a.ready).length - ready0,
    };
  }

  private updatePlayer(dt: number, inp: SimInput): void {
    const p = this.player;
    const t0 = this.target();
    if (inp.swap) this.nextSeed(t0);
    if (p.busy > 0) {
      p.busy -= dt;
      p.speed = 0;
      if (p.busy <= 0) p.work = '';
      return;
    }
    const t = this.target();
    // USE: one press does the action; holding it collects from a ready animal, and sweeps along
    // the plots and trees (planting or harvesting each one the farmer passes)
    if (t && t.kind === 'animal' && t.act === 'collect' && inp.use) {
      const a = this.s.animals[t.i];
      const w = this.walkers.get(a.id)!;
      w.state = 'held';
      w.t = 0.5;
      this.collectT += dt;
      p.speed = 0;
      p.yaw = Math.atan2(w.x - p.x, w.z - p.z);
      if (this.collectT >= COLLECT_HOLD) { this.collectT = 0; this.collect(a); }
      return;
    }
    this.collectT = 0;
    const sweep = inp.use && !inp.usePressed && t && t.ok && (t.act === 'plant' || t.act === 'harvest' || t.act === 'pick');
    if ((inp.usePressed || sweep) && t) this.use(t);
    if (p.busy > 0) return;
    const len = Math.hypot(inp.mx, inp.mz);
    if (len > 0.08) {
      const k = Math.min(1, len) / len;
      const v = this.speed * Math.min(1, len);
      const from = { x: p.x, z: p.z };
      p.x += inp.mx * k * v * dt;
      p.z += inp.mz * k * v * dt;
      collide(p, PLAYER_R, this.s.owned, this.extra, true, from);
      const want = Math.atan2(inp.mx, inp.mz);
      p.yaw = turn(p.yaw, want, dt * 14);
      p.speed = Math.hypot(p.x - from.x, p.z - from.z) / dt;
    } else p.speed = 0;
  }

  /** The buildings and decor as solids (after a purchase or a load). */
  rebuildSolids(): void {
    const circles: Circle[] = [], rects: Rect[] = [];
    this.s.buildings.forEach((b, i) => {
      if (!b) return;
      const l = LOTS[i];
      rects.push({ x0: l.x - LOT_HALF + 0.4, x1: l.x + LOT_HALF - 0.4, z0: l.z - LOT_HALF + 0.4, z1: l.z + LOT_HALF - 0.6 });
    });
    this.s.decor.forEach((d, i) => {
      if (!d) return;
      const r = d === 'fountain' ? 1.3 : d === 'statue' ? 0.9 : d === 'flowerBed' || d === 'flowerPots' ? 0 : 0.5;
      if (r > 0) circles.push({ x: DECOR_SLOTS[i].x, z: DECOR_SLOTS[i].z, r });
    });
    this.extra = { circles, rects };
  }

  private updateWalkers(dt: number): void {
    const s = this.s;
    for (const a of s.animals) {
      const w = this.walkers.get(a.id) ?? this.walker(a, true);
      w.age += dt;
      w.t -= dt;
      const area = this.areaOf(a);
      const hen = a.kind === 'chicken';
      const sp = hen ? 0.7 : a.kind === 'horse' ? 1.3 : 1.0;
      if (w.state === 'walk') {
        const dx = w.tx - w.x, dz = w.tz - w.z, d = Math.hypot(dx, dz);
        if (d < 0.2 || w.t < -12) {
          const trough = hen ? COOP_TROUGH : a.pen >= 0 ? PENS[a.pen].trough : null;
          w.state = trough && Math.hypot(w.x - trough.x, w.z - trough.z) < 1.8 ? 'eat' : (hen && this.rand() < 0.4 ? 'eat' : 'idle');
          w.t = 2 + this.rand() * 4;
        } else { w.x += (dx / d) * sp * dt; w.z += (dz / d) * sp * dt; w.yaw = turn(w.yaw, Math.atan2(dx, dz), dt * 4); }
        const pd = dist(w, this.player);
        if (pd < 0.9 && w.age > 3 && pd > 1e-3) { w.x += ((w.x - this.player.x) / pd) * dt; w.z += ((w.z - this.player.z) / pd) * dt; }
      } else if (w.t <= 0 && w.state !== 'held') {
        const food = a.pen < 0 ? s.coopFood : s.penFood[a.pen];
        const trough = hen ? COOP_TROUGH : a.pen >= 0 ? PENS[a.pen].trough : null;
        if (trough && food > 0 && this.rand() < 0.3) { w.tx = trough.x + (hen ? (this.rand() - 0.5) * 1.6 : 1.2); w.tz = trough.z + (this.rand() - 0.5) * (hen ? 1 : 2.4); }
        else { const q = this.pointIn(area); w.tx = q.x; w.tz = q.z; }
        w.state = 'walk';
        w.t = 0;
      } else if (w.state === 'held' && w.t <= 0) w.state = 'idle';
      if (w.age > 3) { w.x = Math.max(area.x0, Math.min(area.x1, w.x)); w.z = Math.max(area.z0, Math.min(area.z1, w.z)); }
    }
  }

  // ------------------------------------------------------------------ visitors and the dog

  /** A point beyond the owned land on the way out from the farm's middle through `p`. */
  private edgeBeyond(p: P2): P2 {
    let dx = p.x - 0, dz = p.z - 0;
    const d = Math.hypot(dx, dz) || 1;
    dx /= d; dz /= d;
    let x = p.x, z = p.z;
    for (let k = 0; k < 120 && onOwned(x, z, this.s.owned); k++) { x += dx; z += dz; }
    return { x: x + dx * 5, z: z + dz * 5 };
  }

  private updateVisitors(dt: number): void {
    const s = this.s;
    this.foxT -= dt;
    this.deerT -= dt;
    const live = (k: VisitorKind) => this.visitors.filter((v) => v.kind === k && (v.state === 'in' || v.state === 'nibble')).length;
    if (s.level >= FOX_LEVEL && this.foxT <= 0) {
      this.foxT = 45 + this.rand() * 35;
      const crops: number[] = [];
      s.plots.forEach((p, i) => { if (p.crop && this.plotOpen(i)) crops.push(i); });
      if (crops.length && live('fox') < (s.level >= 8 ? 2 : 1)) {
        const i = crops[Math.floor(this.rand() * crops.length)];
        this.spawn('fox', this.edgeBeyond(PLOTS[i]), i, 2.4);
      }
    }
    if (s.level >= DEER_LEVEL && this.deerT <= 0) {
      this.deerT = 60 + this.rand() * 40;
      const pens: number[] = [];
      PENS.forEach((p, i) => { if (this.owns(p.parcel) && s.penFood[i] > 0) pens.push(i); });
      if (pens.length && live('deer') < 1) {
        const i = pens[Math.floor(this.rand() * pens.length)];
        this.spawn('deer', this.edgeBeyond(PENS[i].feeder), i, 2.0);
      }
    }
    for (const v of this.visitors) {
      v.t += dt;
      const goal = v.state === 'in' || v.state === 'nibble'
        ? (v.kind === 'fox' ? PLOTS[v.target] : { x: PENS[v.target].feeder.x - 0.6, z: PENS[v.target].feeder.z })
        : { x: v.ex, z: v.ez };
      if ((v.state === 'in' || v.state === 'nibble') && dist(v, this.player) < SHOO_R) this.shoo(v, 'player');
      if (v.state === 'in' || v.state === 'out' || v.state === 'flee') {
        const dx = goal.x - v.x, dz = goal.z - v.z, d = Math.hypot(dx, dz);
        const sp = v.state === 'flee' ? 7.5 : v.speed;
        const stop = v.state === 'in' ? 0.5 : 0.5;
        if (d > stop) { v.x += (dx / d) * sp * dt; v.z += (dz / d) * sp * dt; v.yaw = turn(v.yaw, Math.atan2(dx, dz), dt * 8); }
        else if (v.state === 'in') { v.state = 'nibble'; v.t = 0; }
        else v.state = v.state === 'flee' ? 'flee' : 'out';
      }
      if (v.state === 'nibble') {
        if (v.kind === 'fox') {
          const pl = s.plots[v.target];
          if (!pl.crop) { this.leave(v); continue; }
          pl.nibble += dt / 8;
          if (pl.nibble >= 1) {
            pl.crop = null; pl.grow = 0; pl.nibble = 0; pl.fert = false;
            this.events.push({ type: 'eaten', plot: v.target });
            this.leave(v);
          }
        } else {
          s.penFood[v.target] = Math.max(0, s.penFood[v.target] - dt * 0.35);
          if (v.t > 12 || s.penFood[v.target] <= 0) this.leave(v);
        }
      }
    }
    this.visitors = this.visitors.filter((v) => !((v.state === 'out' || v.state === 'flee') && Math.hypot(v.x - v.ex, v.z - v.ez) < 1));
  }

  private spawn(kind: VisitorKind, from: P2, target: number, speed: number): void {
    const v: Visitor = { id: this.visitorId++, kind, x: from.x, z: from.z, yaw: 0, state: 'in', target, t: 0, ex: from.x, ez: from.z, speed };
    this.visitors.push(v);
    this.events.push({ type: 'visitor', id: v.id, kind });
  }

  private leave(v: Visitor): void { v.state = 'out'; v.speed = 2.6; }

  private shoo(v: Visitor, by: 'player' | 'dog'): void {
    v.state = 'flee';
    const e = this.edgeBeyond(v);
    v.ex = e.x; v.ez = e.z;
    this.earn(SHOO_BONUS);
    this.addXp(2);
    this.s.totals.shooed++;
    this.tally('shoo', 1);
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
    let gx = p.x - Math.sin(p.yaw) * 1.6 - Math.cos(p.yaw) * 0.8, gz = p.z - Math.cos(p.yaw) * 1.6 + Math.sin(p.yaw) * 0.8, top = 7, stop = 0.5;
    if (d.state === 'chase') {
      const v = this.visitors.find((q) => q.id === d.target);
      if (!v || v.state === 'flee' || v.state === 'out') d.state = 'return';
      else {
        gx = v.x; gz = v.z; top = 9.5; stop = 0;
        if (dist(d, v) < 1.8) { this.shoo(v, 'dog'); d.state = 'return'; }
      }
    } else if (d.state === 'return' && dist(d, p) < 2.6) d.state = 'follow';
    // far behind (a parcel away): it catches up at once
    if (d.state !== 'chase' && dist(d, p) > 22) { d.x = p.x - 1.2; d.z = p.z + 1.2; }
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
    if (d.state !== 'chase') { const from = { x: d.x, z: d.z }; collide(d, 0.3, this.s.owned, this.extra, false, from); }
  }

  // ------------------------------------------------------------------ orders

  private updateOrders(dt: number): void {
    const s = this.s;
    for (const o of [...s.orders]) {
      o.time -= dt;
      if (o.time <= 0) {
        s.orders.splice(s.orders.indexOf(o), 1);
        s.orderGap = Math.min(s.orderGap, 3);
        this.events.push({ type: 'orderGone', id: o.id });
      }
    }
    s.cartT -= dt;
    if (s.orders.length < orderSlots(s.level)) {
      s.orderGap -= dt;
      if (s.orderGap <= 0) {
        const cart = s.level >= CART_LEVEL && s.cartT <= 0 && !s.orders.some((o) => o.cart);
        this.newOrder(cart);
        if (cart) s.cartT = 300 + this.rand() * 180;
        s.orderGap = s.orders.length < 2 ? 3 + this.rand() * 3 : 10 + this.rand() * 10;
      }
    }
  }

  /** What the farm can make now: unlocked crops, fruit of planted trees, its animals' goods, its buildings' recipes. */
  makeable(): ItemId[] {
    const s = this.s;
    const out = new Set<ItemId>(this.seeds());
    for (const t of s.trees) if (t.kind) out.add(t.kind);
    for (const a of s.animals) out.add(ANIMALS[a.kind].product);
    out.delete('fertiliser');
    for (const b of s.buildings) if (b) for (const r of BUILDINGS[b.kind].recipes) if (r.level <= s.level) out.add(r.out);
    return ITEM_IDS.filter((it) => out.has(it));
  }

  /** A new order: a few lines of what the farm can make; bigger and richer with the level. */
  newOrder(cart = false): Order {
    const s = this.s, L = s.level;
    const pool = this.makeable();
    // raw goods come up more often than made ones early on; later the made goods lead
    const weight = (it: ItemId) => (isCrop(it) ? (L < 6 ? 3 : 1.6) : it === 'egg' || it === 'milk' || it === 'wool' ? 2 : 1.4 + L / 12);
    const lines: OrderLine[] = [];
    const nl = Math.min(pool.length, cart ? 3 + Math.floor(this.rand() * 2) : 1 + Math.floor(this.rand() * Math.min(3, 1 + L / 4)));
    const left = [...pool];
    for (let k = 0; k < nl && left.length; k++) {
      const tot = left.reduce((a, it) => a + weight(it), 0);
      let r = this.rand() * tot, pick = left[0];
      for (const it of left) { r -= weight(it); if (r <= 0) { pick = it; break; } }
      left.splice(left.indexOf(pick), 1);
      const made = !isCrop(pick) && !['egg', 'milk', 'wool', 'apple', 'orange'].includes(pick);
      const top = made ? 1 + Math.floor(L / 6) : 2 + Math.floor(L / 3);
      const qty = Math.max(1, Math.min(made ? 6 : 12, Math.round((1 + this.rand() * top) * (cart ? 1.8 : 1))));
      lines.push({ item: pick, qty });
    }
    const value = lines.reduce((a, l) => a + VALUE[l.item] * l.qty, 0);
    const reward = Math.round(value * ORDER_MARKUP * (1 + charmBonus(this.charm)) * (cart ? CART_BONUS : 1) + 4 * lines.length);
    const xp = Math.round(lines.reduce((a, l) => a + ITEM_XP[l.item] * l.qty, 0) * (cart ? 2.5 : 1.5) + 3 * lines.length);
    const max = cart ? 600 : 240 + this.rand() * 180;
    const o: Order = { id: s.nextId++, lines, reward, xp, time: max, max, cart };
    s.orders.push(o);
    this.events.push({ type: 'orderNew', id: o.id, cart });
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

export { inRect, parcelAt, ANIMAL_KINDS, BUILDING_KINDS };
