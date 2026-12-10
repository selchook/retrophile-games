// Clover Farm: the goals (the task board's GOALS tab). Three goals at a time, each with a reward
// in coins and XP that the player claims once it is done. The first ones follow the farm's own
// growth (GOALS, in order, each from its level); after them, and whenever the next listed goal
// needs a higher level, goals are made up from what the farm can do now (`madeGoal`), so they never
// run out. A goal counts one of two ways:
// - a tally (`tally`): harvests, collections, products, orders, sales, shooed visitors, plantings,
//   counted from when the goal came (the farm keeps every tally in `FarmState.count`);
// - a holding (`have:`): what the farm has at the moment (buildings, land, animals, decor, upgrades).
// Pure data and small functions: sim.ts keeps the goals and pays them out.
import {
  ANIMALS, BUILDINGS, CROPS, VALUE, ITEM_XP, FOX_LEVEL, CROP_IDS, TREES,
  type AnimalKind, type BuildingKind, type ItemId, type UpgradeId,
} from './defs';

/** A goal on the board. `base` is the tally when it came (0 for a holding). */
export interface Goal { id: string; key: string; n: number; base: number; coins: number; xp: number }

/** The goals' part of the saved farm. */
export interface GoalsState {
  /** The next listed goal (an index into GOALS). */
  next: number;
  /** Goals made up so far (they are numbered and seeded by it). */
  made: number;
  /** Goals claimed so far. */
  claimed: number;
  active: Goal[];
}

export const GOAL_SLOTS = 3;

export function newGoals(): GoalsState {
  return { next: 0, made: 0, claimed: 0, active: [] };
}

interface Listed { id: string; key: string; n: number; level: number; coins: number; xp: number }

/** The listed goals, in the order a farm grows (each waits for its level). */
export const GOALS: Listed[] = [
  { id: 'plant1', key: 'plant', n: 4, level: 1, coins: 15, xp: 6 },
  { id: 'wheat1', key: 'h:wheat', n: 6, level: 1, coins: 20, xp: 8 },
  { id: 'egg1', key: 'c:egg', n: 3, level: 1, coins: 20, xp: 8 },
  { id: 'order1', key: 'order', n: 2, level: 1, coins: 30, xp: 10 },
  { id: 'milk1', key: 'c:milk', n: 3, level: 1, coins: 30, xp: 10 },
  { id: 'field1', key: 'have:up:plots', n: 1, level: 1, coins: 40, xp: 12 },
  { id: 'hens1', key: 'have:a:chicken', n: 4, level: 1, coins: 40, xp: 12 },
  { id: 'carrot1', key: 'h:carrot', n: 6, level: 2, coins: 35, xp: 12 },
  { id: 'decor1', key: 'have:decor', n: 1, level: 2, coins: 40, xp: 12 },
  { id: 'feedmill', key: 'have:b:feedmill', n: 1, level: 3, coins: 60, xp: 20 },
  { id: 'feed1', key: 'm:feed', n: 4, level: 3, coins: 50, xp: 16 },
  { id: 'corn1', key: 'h:corn', n: 6, level: 3, coins: 50, xp: 16 },
  { id: 'shoo1', key: 'shoo', n: 2, level: 3, coins: 40, xp: 14 },
  { id: 'land1', key: 'have:land', n: 1, level: 3, coins: 80, xp: 24 },
  { id: 'mill', key: 'have:b:mill', n: 1, level: 4, coins: 80, xp: 24 },
  { id: 'flour1', key: 'm:flour', n: 4, level: 4, coins: 70, xp: 20 },
  { id: 'sheep1', key: 'have:a:sheep', n: 1, level: 4, coins: 70, xp: 20 },
  { id: 'order2', key: 'order', n: 8, level: 4, coins: 90, xp: 26 },
  { id: 'bakery', key: 'have:b:bakery', n: 1, level: 5, coins: 120, xp: 30 },
  { id: 'bread1', key: 'm:bread', n: 3, level: 5, coins: 120, xp: 30 },
  { id: 'pumpkin1', key: 'h:pumpkin', n: 6, level: 5, coins: 100, xp: 28 },
  { id: 'barn1', key: 'have:up:barn', n: 1, level: 5, coins: 90, xp: 24 },
  { id: 'dairy', key: 'have:b:dairy', n: 1, level: 6, coins: 160, xp: 36 },
  { id: 'butter1', key: 'm:butter', n: 3, level: 6, coins: 140, xp: 34 },
  { id: 'land3', key: 'have:land', n: 3, level: 7, coins: 200, xp: 40 },
  { id: 'loom', key: 'have:b:loom', n: 1, level: 8, coins: 220, xp: 44 },
  { id: 'yarn1', key: 'm:yarn', n: 3, level: 8, coins: 200, xp: 40 },
  { id: 'press', key: 'have:b:press', n: 1, level: 10, coins: 300, xp: 60 },
  { id: 'apple1', key: 'h:apple', n: 6, level: 10, coins: 160, xp: 40 },
];

/** What the farm holds that a `have:` goal looks at. */
export interface Holdings {
  level: number;
  land: number;
  decor: number;
  animals: (k: AnimalKind) => number;
  buildings: (k: BuildingKind) => number;
  upgrade: (k: UpgradeId) => number;
}

/** How far a goal is (0 … n). */
export function goalProgress(g: Goal, count: Record<string, number>, h: Holdings): number {
  return Math.min(g.n, Math.max(0, g.key.startsWith('have:') ? holding(g.key, h) : (count[g.key] ?? 0) - g.base));
}

function holding(key: string, h: Holdings): number {
  const [, what, id] = key.split(':');
  if (what === 'land') return h.land;
  if (what === 'decor') return h.decor;
  if (what === 'level') return h.level;
  if (what === 'a') return h.animals(id as AnimalKind);
  if (what === 'b') return h.buildings(id as BuildingKind);
  if (what === 'up') return h.upgrade(id as UpgradeId);
  return 0;
}

/** What a farm can do now, for made-up goals. */
export interface Means {
  level: number;
  rand: () => number;
  /** Crops and fruit the farm can grow. */
  crops: ItemId[];
  /** Goods its animals give. */
  products: ItemId[];
  /** Goods its buildings can make at this level. */
  makes: ItemId[];
}

/**
 * The next goal for a farm, made up from what it can do: a harvest, a collection, something to
 * make, orders, sales or visitors to chase off (never one of `avoid`, the keys already on the
 * board). The amount and the reward grow with the level.
 */
export function madeGoal(m: Means, num: number, avoid: string[]): Goal {
  const lv = m.level, r = m.rand;
  const pick = <T,>(a: T[]): T => a[Math.floor(r() * a.length)];
  const kinds: (() => Goal | null)[] = [
    () => {
      const it = pick(m.crops);
      const n = Math.min(30, 6 + 2 * Math.floor(lv / 2));
      return mk('h:' + it, n, n * VALUE[it] + 10 + lv * 2, n * ITEM_XP[it] + 5 + lv);
    },
    () => {
      if (!m.products.length) return null;
      const it = pick(m.products), n = Math.min(20, 4 + Math.floor(lv / 2));
      return mk('c:' + it, n, n * VALUE[it] + 10 + lv * 2, n * ITEM_XP[it] + 5 + lv);
    },
    () => {
      if (!m.makes.length) return null;
      const it = pick(m.makes), n = Math.min(8, 2 + Math.floor(lv / 4));
      return mk('m:' + it, n, Math.round(n * VALUE[it] * 0.8) + 10 + lv * 3, n * ITEM_XP[it] + 8 + lv);
    },
    () => { const n = Math.min(10, 3 + Math.floor(lv / 3)); return mk('order', n, 40 + lv * 12 + n * 4, 15 + lv * 2); },
    () => { const n = Math.min(40, 10 + lv); return mk('sell', n, 20 + lv * 5, 10 + lv); },
    () => (lv >= FOX_LEVEL ? mk('shoo', 3, 30 + lv * 4, 12 + lv) : null),
  ];
  function mk(key: string, n: number, coins: number, xp: number): Goal {
    return { id: 'm' + num, key, n, base: 0, coins: Math.round(coins), xp: Math.round(xp) };
  }
  for (let tries = 0; tries < 24; tries++) {
    const g = kinds[Math.floor(r() * kinds.length)]();
    if (g && !avoid.includes(g.key)) return g;
  }
  // every kind is on the board already: a harvest of wheat never fails
  return mk('h:wheat', 10, 40 + lv * 3, 15 + lv);
}

/** A listed goal as it comes onto the board. */
export function listedGoal(l: Listed): Goal {
  return { id: l.id, key: l.key, n: l.n, base: 0, coins: l.coins, xp: l.xp };
}

/** What a goal is about, for its card: its kind and the item, animal, building or upgrade. */
export function goalSubject(key: string): { kind: string; id: string | null } {
  const [a, b, c] = key.split(':');
  if (a === 'h') return { kind: 'harvest', id: b };
  if (a === 'c') return { kind: 'collect', id: b };
  if (a === 'm') return { kind: 'make', id: b };
  if (a === 'have') {
    if (b === 'a') return { kind: 'animal', id: c };
    if (b === 'b') return { kind: 'build', id: c };
    if (b === 'up') return { kind: 'upgrade', id: c };
    return { kind: b, id: null };
  }
  return { kind: a, id: null };
}

/** The goods a farm can make at a level in the buildings it has. */
export function makesAt(level: number, built: BuildingKind[]): ItemId[] {
  const out = new Set<ItemId>();
  for (const k of built) for (const r of BUILDINGS[k].recipes) if (r.level <= level) out.add(r.out);
  return [...out];
}

/** Crops and fruit a farm can grow at a level (fruit only with a tree that bears). */
export function cropsAt(level: number, trees: ItemId[]): ItemId[] {
  return [...CROP_IDS.filter((c) => CROPS[c].level <= level), ...trees.filter((t) => TREES[t as 'apple'] && TREES[t as 'apple'].level <= level)];
}

/** Goods the farm's animals give. */
export function productsOf(kinds: AnimalKind[]): ItemId[] {
  return [...new Set(kinds.map((k) => ANIMALS[k].product))];
}
