// Clover Farm 2.0: the game's data. Crops, fruit trees, animals, goods and their values, the
// production buildings and their recipes, decor, the farm's upgrades, the land's parcels, the level
// curve and what each level unlocks. Pure data and small formulas: the rules are in sim.ts.

export type CropId = 'wheat' | 'carrot' | 'corn' | 'pumpkin' | 'tomato' | 'cabbage' | 'melon';
export type TreeId = 'apple' | 'orange';
export type AnimalKind = 'chicken' | 'cow' | 'sheep' | 'alpaca' | 'llama' | 'donkey' | 'horse' | 'bull';
export type Good = 'egg' | 'milk' | 'wool' | 'fertiliser' | 'flour' | 'feed' | 'bread' | 'cake' | 'pie' | 'cheese' | 'butter' | 'yarn' | 'sweater' | 'juice' | 'jam';
export type ItemId = CropId | TreeId | Good;
export type VisitorKind = 'fox' | 'deer';
export type BuildingKind = 'feedmill' | 'mill' | 'bakery' | 'dairy' | 'loom' | 'press';
export type DecorKind = 'flowerBed' | 'flowerPots' | 'bench' | 'hayBales' | 'logPile' | 'lantern' | 'scarecrow' | 'birdhouse' | 'pumpkinPile' | 'fountain' | 'statue';
export type UpgradeId = 'plots' | 'barn' | 'coop' | 'boots';

export const CROP_IDS: CropId[] = ['wheat', 'carrot', 'corn', 'pumpkin', 'tomato', 'cabbage', 'melon'];
export const TREE_IDS: TreeId[] = ['apple', 'orange'];
export const ANIMAL_KINDS: AnimalKind[] = ['chicken', 'cow', 'sheep', 'alpaca', 'llama', 'donkey', 'horse', 'bull'];
export const BUILDING_KINDS: BuildingKind[] = ['feedmill', 'mill', 'bakery', 'dairy', 'loom', 'press'];
export const DECOR_KINDS: DecorKind[] = ['flowerBed', 'flowerPots', 'bench', 'hayBales', 'logPile', 'lantern', 'scarecrow', 'birdhouse', 'pumpkinPile', 'fountain', 'statue'];
export const UPGRADE_IDS: UpgradeId[] = ['plots', 'barn', 'coop', 'boots'];
export const ITEM_IDS: ItemId[] = [
  'wheat', 'carrot', 'corn', 'pumpkin', 'tomato', 'cabbage', 'melon', 'apple', 'orange',
  'egg', 'milk', 'wool', 'fertiliser', 'flour', 'feed', 'bread', 'cake', 'pie', 'cheese', 'butter', 'yarn', 'sweater', 'juice', 'jam',
];

export interface CropDef {
  /** Seconds from seed to ripe. */
  grow: number;
  /** Coins a plot's seeds cost (wheat is free, so the farm can always start again). */
  seed: number;
  /** Items one harvest gives. */
  yield: number;
  /** The level it unlocks at. */
  level: number;
  /** Growth stages drawn before ripe (the last model is the ripe one). */
  stages: number;
}

export const CROPS: Record<CropId, CropDef> = {
  wheat: { grow: 30, seed: 0, yield: 2, level: 1, stages: 2 },
  carrot: { grow: 45, seed: 2, yield: 2, level: 2, stages: 2 },
  corn: { grow: 70, seed: 4, yield: 2, level: 3, stages: 3 },
  pumpkin: { grow: 110, seed: 8, yield: 2, level: 5, stages: 2 },
  tomato: { grow: 90, seed: 6, yield: 2, level: 7, stages: 2 },
  cabbage: { grow: 140, seed: 10, yield: 2, level: 9, stages: 1 },
  melon: { grow: 220, seed: 16, yield: 2, level: 12, stages: 2 },
};

export interface TreeDef {
  /** Coins for the sapling. */
  sapling: number;
  /** Seconds until the young tree first bears fruit. */
  mature: number;
  /** Seconds between harvests after that. */
  period: number;
  yield: number;
  level: number;
}

export const TREES: Record<TreeId, TreeDef> = {
  apple: { sapling: 60, mature: 120, period: 90, yield: 3, level: 10 },
  orange: { sapling: 120, mature: 150, period: 120, yield: 3, level: 13 },
};

export interface AnimalDef {
  product: Good;
  /** Seconds for one product while fed. */
  period: number;
  /** Items each collection gives. */
  yield: number;
  price: number;
  level: number;
  /** Where it lives: the hen house or a pen. */
  home: 'coop' | 'pen';
}

export const ANIMALS: Record<AnimalKind, AnimalDef> = {
  chicken: { product: 'egg', period: 40, yield: 1, price: 40, level: 1, home: 'coop' },
  cow: { product: 'milk', period: 60, yield: 1, price: 150, level: 2, home: 'pen' },
  sheep: { product: 'wool', period: 80, yield: 1, price: 220, level: 4, home: 'pen' },
  alpaca: { product: 'wool', period: 75, yield: 2, price: 420, level: 7, home: 'pen' },
  llama: { product: 'wool', period: 95, yield: 2, price: 380, level: 9, home: 'pen' },
  donkey: { product: 'fertiliser', period: 100, yield: 1, price: 300, level: 11, home: 'pen' },
  horse: { product: 'fertiliser', period: 90, yield: 2, price: 520, level: 13, home: 'pen' },
  bull: { product: 'fertiliser', period: 80, yield: 2, price: 640, level: 14, home: 'pen' },
};

/** Coins an item is worth (order rewards are built on it; the stall buys extras at half). */
export const VALUE: Record<ItemId, number> = {
  wheat: 3, carrot: 6, corn: 9, pumpkin: 16, tomato: 13, cabbage: 20, melon: 32, apple: 8, orange: 12,
  egg: 5, milk: 9, wool: 14, fertiliser: 6, flour: 10, feed: 6, bread: 28, cake: 48, pie: 42, cheese: 42, butter: 26,
  yarn: 36, sweater: 95, juice: 36, jam: 52,
};

/** XP each item gives when harvested, collected or made. */
export const ITEM_XP: Record<ItemId, number> = {
  wheat: 1, carrot: 1, corn: 1, pumpkin: 2, tomato: 2, cabbage: 2, melon: 3, apple: 1, orange: 2,
  egg: 1, milk: 1, wool: 2, fertiliser: 1, flour: 2, feed: 1, bread: 3, cake: 5, pie: 5, cheese: 4, butter: 3,
  yarn: 4, sweater: 8, juice: 4, jam: 5,
};

/** Feed units: what a pen's or the hen house's feeder gains from one item (each product eats one unit). */
export const FEED_UNITS: Partial<Record<ItemId, number>> = { feed: 3, wheat: 1 };

export interface Recipe {
  id: string;
  out: Good;
  /** How many the batch makes. */
  n: number;
  in: [ItemId, number][];
  /** Seconds at building level 1. */
  time: number;
  level: number;
}

export interface BuildingDef {
  price: number;
  level: number;
  recipes: Recipe[];
  /** The farm-buildings model it is drawn with, and the colour its red walls are painted. */
  model: 'Windmill' | 'Silo_House' | 'SmallBarn' | 'BigBarn' | 'OpenBarn' | 'TowerWindmill';
  paint: number | null;
}

export const BUILDINGS: Record<BuildingKind, BuildingDef> = {
  feedmill: { price: 200, level: 3, model: 'Silo_House', paint: 0x3f8a4a, recipes: [
    { id: 'feed', out: 'feed', n: 2, in: [['corn', 1]], time: 25, level: 3 },
    { id: 'feed2', out: 'feed', n: 1, in: [['wheat', 2]], time: 20, level: 3 },
  ] },
  mill: { price: 260, level: 4, model: 'Windmill', paint: null, recipes: [
    { id: 'flour', out: 'flour', n: 1, in: [['wheat', 2]], time: 30, level: 4 },
  ] },
  bakery: { price: 600, level: 5, model: 'SmallBarn', paint: 0xd9862e, recipes: [
    { id: 'bread', out: 'bread', n: 1, in: [['flour', 2]], time: 55, level: 5 },
    { id: 'pie', out: 'pie', n: 1, in: [['pumpkin', 1], ['flour', 1]], time: 85, level: 6 },
    { id: 'cake', out: 'cake', n: 1, in: [['flour', 1], ['egg', 2], ['milk', 1]], time: 110, level: 7 },
  ] },
  dairy: { price: 900, level: 6, model: 'BigBarn', paint: 0x3a78c8, recipes: [
    { id: 'butter', out: 'butter', n: 1, in: [['milk', 2]], time: 50, level: 6 },
    { id: 'cheese', out: 'cheese', n: 1, in: [['milk', 3]], time: 90, level: 8 },
  ] },
  loom: { price: 1400, level: 8, model: 'OpenBarn', paint: 0x9a4ac0, recipes: [
    { id: 'yarn', out: 'yarn', n: 1, in: [['wool', 2]], time: 60, level: 8 },
    { id: 'sweater', out: 'sweater', n: 1, in: [['yarn', 2]], time: 150, level: 11 },
  ] },
  press: { price: 2200, level: 10, model: 'TowerWindmill', paint: null, recipes: [
    { id: 'juice', out: 'juice', n: 1, in: [['apple', 3]], time: 70, level: 10 },
    { id: 'jam', out: 'jam', n: 1, in: [['orange', 3]], time: 95, level: 13 },
  ] },
};

/** A building's level: production faster and a longer queue; the price of the next level. */
export const bSpeed = (lv: number): number => 1 + 0.2 * (lv - 1);
export const bQueue = (lv: number): number => Math.min(8, 2 + lv);
export const bUpgradeCost = (kind: BuildingKind, lv: number): number => Math.round(BUILDINGS[kind].price * 0.7 * Math.pow(1.65, lv - 1) / 10) * 10;

export interface DecorDef { price: number; charm: number; level: number }

export const DECOR: Record<DecorKind, DecorDef> = {
  flowerBed: { price: 40, charm: 1, level: 2 },
  flowerPots: { price: 50, charm: 1, level: 2 },
  bench: { price: 60, charm: 1, level: 2 },
  hayBales: { price: 70, charm: 1, level: 3 },
  logPile: { price: 60, charm: 1, level: 3 },
  lantern: { price: 90, charm: 2, level: 3 },
  scarecrow: { price: 120, charm: 2, level: 4 },
  birdhouse: { price: 110, charm: 2, level: 5 },
  pumpkinPile: { price: 150, charm: 2, level: 6 },
  fountain: { price: 400, charm: 5, level: 8 },
  statue: { price: 650, charm: 7, level: 10 },
};

/** Ducks for the home pond, bought one at a time in the shop's decor tab; each adds charm. */
export const DUCK = { price: 100, charm: 1, level: 3, max: 4 };

/** Order rewards grow with the farm's charm: +1% a point, at most +50%. */
export const charmBonus = (charm: number): number => Math.min(0.5, charm * 0.01);

export interface UpgradeDef {
  /** The price of level `lv` (0-based: the first purchase is lv 0); null past the last. */
  cost: (lv: number) => number | null;
  level: number;
}

export const UPGRADES: Record<UpgradeId, UpgradeDef> = {
  plots: { cost: (lv) => (lv < 3 ? [40, 110, 240][lv] : null), level: 1 },
  barn: { cost: (lv) => Math.round(100 * Math.pow(1.7, lv) / 10) * 10, level: 2 },
  coop: { cost: (lv) => (lv < 4 ? Math.round(120 * Math.pow(1.8, lv) / 10) * 10 : null), level: 2 },
  boots: { cost: (lv) => (lv < 5 ? Math.round(90 * Math.pow(2, lv) / 10) * 10 : null), level: 3 },
};

/** Sizes at the start and what each upgrade level adds. */
export const START = { coins: 50, plots: 6, plotStep: 2, barn: 40, barnStep: 30, coop: 4, coopStep: 2, speed: 5.4, speedStep: 0.1, hens: 2 };

/** A parcel's price grows with every parcel the farm already owns. */
export const parcelPrice = (owned: number): number => Math.round(300 * Math.pow(1.75, owned) / 10) * 10;

/** XP needed to go from level `lv` to the next (uncapped). */
export const xpNeed = (lv: number): number => Math.round(15 + 20 * Math.pow(lv - 1, 1.5));

/** How many orders the market board shows at a level. */
export const orderSlots = (lv: number): number => (lv < 4 ? 3 : lv < 9 ? 4 : lv < 16 ? 5 : 6);

/** Coins and XP for chasing a visitor off; an order's reward over its goods' value. */
export const SHOO_BONUS = 4;
export const ORDER_MARKUP = 1.6;
/** A big cart order (from level 6) pays this much more. */
export const CART_BONUS = 1.6;
export const CART_LEVEL = 6;
/** Leftovers sell at the stall for this share of their value. */
export const SELL_RATE = 0.5;
/** Coins a new path cell (half a metre square) costs to lay; digging one up is free and pays nothing back. */
export const PATH_PRICE = 1;
/** Seconds of production that happen while the farm is closed, at most (offline progress). */
export const OFFLINE_CAP = 2 * 60 * 60;
/** Visitors start at these levels. */
export const FOX_LEVEL = 3;
export const DEER_LEVEL = 5;

/** What becomes available at each level (announced on level up). */
export function unlocksAt(lv: number): { kind: 'crop' | 'tree' | 'animal' | 'building' | 'decor' | 'recipe'; id: string }[] {
  const out: { kind: 'crop' | 'tree' | 'animal' | 'building' | 'decor' | 'recipe'; id: string }[] = [];
  for (const c of CROP_IDS) if (CROPS[c].level === lv) out.push({ kind: 'crop', id: c });
  for (const t of TREE_IDS) if (TREES[t].level === lv) out.push({ kind: 'tree', id: t });
  for (const a of ANIMAL_KINDS) if (ANIMALS[a].level === lv) out.push({ kind: 'animal', id: a });
  for (const b of BUILDING_KINDS) if (BUILDINGS[b].level === lv) out.push({ kind: 'building', id: b });
  for (const b of BUILDING_KINDS) for (const r of BUILDINGS[b].recipes) if (r.level === lv && r.level !== BUILDINGS[b].level) out.push({ kind: 'recipe', id: r.out });
  for (const d of DECOR_KINDS) if (DECOR[d].level === lv) out.push({ kind: 'decor', id: d });
  if (DUCK.level === lv) out.push({ kind: 'decor', id: 'duck' });
  return out;
}

/** The building that makes a good, if any. */
export function makerOf(it: ItemId): BuildingKind | null {
  for (const b of BUILDING_KINDS) if (BUILDINGS[b].recipes.some((r) => r.out === it)) return b;
  return null;
}

export const isCrop = (it: string): it is CropId => (CROP_IDS as string[]).includes(it);
export const isTree = (it: string): it is TreeId => (TREE_IDS as string[]).includes(it);
