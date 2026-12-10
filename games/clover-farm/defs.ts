// Clover Farm: the game's data. Crops, animals, the produce they give, the season's days, the shop's
// upgrades and the Easy / Normal tuning, side by side. Pure data: the rules are in sim.ts.

export type CropId = 'wheat' | 'carrot' | 'corn' | 'pumpkin';
export type AnimalKind = 'cow' | 'sheep' | 'pig' | 'alpaca';
export type Product = 'milk' | 'wool' | 'truffle';
export type ItemId = CropId | Product;
export type VisitorKind = 'fox' | 'deer';

export const CROP_IDS: CropId[] = ['wheat', 'carrot', 'corn', 'pumpkin'];
export const ITEM_IDS: ItemId[] = ['wheat', 'carrot', 'corn', 'pumpkin', 'milk', 'wool', 'truffle'];

export interface CropDef {
  /** Seconds of watered growth from seed to ripe (Normal). */
  grow: number;
  /** The first day it can be planted. */
  day: number;
  /** Growth stages drawn before ripe (the last model is the ripe one). */
  stages: number;
}

export const CROPS: Record<CropId, CropDef> = {
  wheat: { grow: 20, day: 1, stages: 2 },
  carrot: { grow: 26, day: 1, stages: 2 },
  corn: { grow: 32, day: 3, stages: 3 },
  pumpkin: { grow: 40, day: 5, stages: 2 },
};

export interface AnimalDef {
  product: Product;
  /** Seconds for one product when content (fed and watered). */
  period: number;
  /** The day it first arrives on the farm (one comes free). */
  day: number;
}

export const ANIMALS: Record<AnimalKind, AnimalDef> = {
  cow: { product: 'milk', period: 22, day: 1 },
  sheep: { product: 'wool', period: 28, day: 2 },
  pig: { product: 'truffle', period: 32, day: 3 },
  alpaca: { product: 'wool', period: 22, day: 99 },
};

/** Coins an item is worth in an order (before the order's own bonus). */
export const ITEM_VALUE: Record<ItemId, number> = {
  wheat: 6, carrot: 8, corn: 11, pumpkin: 16, milk: 10, wool: 12, truffle: 18,
};

/** The season: this many days, then the run ends with a star rating. */
export const DAYS = 7;

/** Normal and Easy side by side (§7c). Easy: longer days and order timers, slower drying, fewer visitors. */
export interface Tune {
  /** Seconds in a day. */
  dayLen: number;
  /** Market trust: a missed order costs one; the run is lost at zero. */
  hearts: number;
  /** An order's time: base + per item. */
  orderBase: number;
  orderPerItem: number;
  /** Crops' growth time × this. */
  growMul: number;
  /** Seconds a full watering lasts. */
  waterLast: number;
  /** Seconds a growing crop survives dry before it wilts. */
  wiltDry: number;
  /** Seconds a ripe crop waits before it spoils. */
  ripeHold: number;
  /** Trough level each animal eats / drinks per second. */
  troughUse: number;
  /** Visitor gaps × this. */
  visitorGap: number;
  /** Seconds a fox nibbles before the crop is gone. */
  nibble: number;
  /** Season targets for one, two and three stars (coins earned). */
  stars: [number, number, number];
}

export const TUNING: Record<'normal' | 'easy', Tune> = {
  normal: { dayLen: 100, hearts: 5, orderBase: 42, orderPerItem: 12, growMul: 1, waterLast: 20, wiltDry: 22, ripeHold: 40, troughUse: 0.0065, visitorGap: 1, nibble: 7, stars: [1000, 1700, 2400] },
  easy: { dayLen: 115, hearts: 8, orderBase: 56, orderPerItem: 17, growMul: 0.85, waterLast: 28, wiltDry: 32, ripeHold: 60, troughUse: 0.0045, visitorGap: 1.6, nibble: 10, stars: [1000, 1800, 2600] },
};

/** Per day: how many orders may be open at once, items per order at most, and visitors' gaps (s). */
export function dayPlan(day: number): { maxOrders: number; maxItems: number; maxLines: number; fox: [number, number] | null; deer: [number, number] | null } {
  return {
    maxOrders: day <= 2 ? 2 : 3,
    maxItems: Math.min(6, 2 + Math.floor(day / 2)),
    maxLines: day <= 1 ? 1 : day <= 3 ? 2 : 3,
    fox: day >= 2 ? (day >= 5 ? [24, 34] : [32, 44]) : null,
    deer: day >= 4 ? (day >= 6 ? [30, 42] : [40, 52]) : null,
  };
}

export type UpgradeId = 'plots' | 'sprinkler' | 'can' | 'basket' | 'boots' | 'grow' | 'cow' | 'sheep' | 'pig' | 'alpaca';

export interface UpgradeDef {
  id: UpgradeId;
  /** Price of each level. */
  cost: number[];
  /** Offered in the shop after this day. */
  day: number;
}

export const UPGRADES: UpgradeDef[] = [
  { id: 'plots', cost: [45, 75, 110], day: 1 },
  { id: 'can', cost: [40, 85], day: 1 },
  { id: 'basket', cost: [50, 100], day: 1 },
  { id: 'boots', cost: [60, 120], day: 1 },
  { id: 'sprinkler', cost: [130, 180], day: 2 },
  { id: 'grow', cost: [110], day: 2 },
  { id: 'cow', cost: [90], day: 1 },
  { id: 'sheep', cost: [90], day: 2 },
  { id: 'alpaca', cost: [150], day: 2 },
  { id: 'pig', cost: [110], day: 3 },
];

/** Base sizes; each upgrade level adds its step. */
export const START = { plots: 6, plotStep: 2, can: 4, canStep: 2, basket: 6, basketStep: 3, speed: 5.2, speedStep: 0.12 };

/** Coins (and score) for chasing a visitor off, a perfect day (no order missed), and its heart back. */
export const SHOO_BONUS = 5;
export const PERFECT_BONUS = 40;
/** A quick delivery (over half its time left) earns this much more. */
export const QUICK_BONUS = 0.2;
