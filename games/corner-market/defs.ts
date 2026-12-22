// Corner Market: the numbers. The shop's floor plan (a grid of 1-unit cells, x 0..9 left to right,
// z 0..8 back to front), the seven goods and their displays, the ten days, the upgrades and the
// Easy / Normal tuning. The rules that use them are sim.ts.

export type Product = 'bread' | 'drinks' | 'snacks' | 'cans' | 'milk' | 'flowers' | 'clothes';
export const PRODUCTS: Product[] = ['bread', 'drinks', 'snacks', 'cans', 'milk', 'flowers', 'clothes'];

/** What one unit of each good sells for. */
export const PRICE: Record<Product, number> = { bread: 4, drinks: 5, snacks: 6, cans: 6, milk: 8, flowers: 12, clothes: 15 };

/** The kit model that shows each good (its goods are separate meshes, hidden as the stock runs down). */
export const DISPLAY_MODEL: Record<Product, string> = {
  bread: 'display-bread', drinks: 'shelf-end', snacks: 'shelf-bags', cans: 'display-cans',
  milk: 'shelf-boxes', flowers: 'display-flowers', clothes: 'clothing-table',
};

/** Each display's footprint on the floor (x, z; the model at 1.12 scale, a hair of room round it). */
export const DISPLAY_SIZE: Record<Product, [number, number]> = {
  bread: [0.82, 0.71], drinks: [0.94, 0.49], snacks: [0.94, 0.82], cans: [0.94, 0.94],
  milk: [0.94, 0.82], flowers: [0.94, 0.94], clothes: [1, 0.69],
};
/** How far a display stands towards the front of its cell (its spot), here and in the view. */
export const DISPLAY_SHIFT = 0.08;

/** A good's colour (its box label, its bubble ring, its map stamp). */
export const PRODUCT_COLOR: Record<Product, number> = {
  bread: 0xe8a04a, drinks: 0x8a5ae0, snacks: 0xf07a2a, cans: 0xd83a4a, milk: 0x4aa8f0, flowers: 0xe85aa8, clothes: 0x2ab89a,
};

// ------------------------------------------------------------------ the floor plan

/** The shop's inside in cells. */
export const GRID_W = 10;
export const GRID_D = 9;

export interface Cell { x: number; z: number }
/** A cell's centre in world units. */
export const cx = (c: Cell): number => c.x + 0.5;
export const cz = (c: Cell): number => c.z + 0.5;

/** The stockroom carts along the back wall (one per good) and where you stand to take boxes. */
export const STATION: Record<Product, Cell> = {
  bread: { x: 1, z: 0 }, drinks: { x: 2, z: 0 }, snacks: { x: 3, z: 0 }, cans: { x: 4, z: 0 },
  milk: { x: 5, z: 0 }, flowers: { x: 6, z: 0 }, clothes: { x: 7, z: 0 },
};
export const stationSpot = (p: Product): Cell => ({ x: STATION[p].x, z: 1 });

/** The displays (every one faces the front, so the camera sees its goods) and the cell in front of it. */
export const DISPLAY: Record<Product, Cell> = {
  bread: { x: 1, z: 2 }, drinks: { x: 3, z: 2 }, snacks: { x: 5, z: 2 }, cans: { x: 7, z: 2 },
  milk: { x: 2, z: 4 }, flowers: { x: 4, z: 4 }, clothes: { x: 6, z: 4 },
};
export const displaySpot = (p: Product): Cell => ({ x: DISPLAY[p].x, z: DISPLAY[p].z + 1 });

/** The till: the counter, where the cashier stands (its left) and the queue running right along row 7. */
export const REGISTER: Cell = { x: 1, z: 7 };
export const CASHIER: Cell = { x: 0, z: 7 };
export const REG_QUEUE: Cell[] = [{ x: 2, z: 7 }, { x: 3, z: 7 }, { x: 4, z: 7 }, { x: 5, z: 7 }, { x: 6, z: 7 }, { x: 7, z: 7 }];

/** The self-checkout (an upgrade) by the door, and its short queue. */
export const SELF: Cell = { x: 9, z: 6 };
export const SELF_QUEUE: Cell[] = [{ x: 8, z: 6 }, { x: 8, z: 5 }];

/** The door in the front wall, the cell inside it, and where shoppers appear and vanish outside. */
export const DOOR: Cell = { x: 8, z: 8 };
export const OUTSIDE = { x: 8.5, z: 10.6 };

/** The helper's corner when there is nothing to do. */
export const HELPER_HOME: Cell = { x: 9, z: 8 };

/** Decor that stands in the way (a fruit stand, a mannequin, a freezer chest, a bottle machine). */
/** `size`: the footprint on the floor (x, z, after turning), so the player walks up to the thing itself. */
export const DECOR: { cell: Cell; model: string; rot?: number; size: [number, number] }[] = [
  { cell: { x: 0, z: 2 }, model: 'display-fruit', size: [0.64, 0.64] },
  { cell: { x: 0, z: 4 }, model: 'mannequin', size: [0.62, 0.39] },
  { cell: { x: 9, z: 2 }, model: 'freezer', rot: Math.PI / 2, size: [0.64, 0.84] },
  { cell: { x: 9, z: 0 }, model: 'bottle-return', size: [0.49, 0.52] },
  { cell: { x: 8, z: 0 }, model: 'freezers-standing', size: [1, 0.52] },
  { cell: { x: 0, z: 0 }, model: 'display-small', size: [0.43, 0.32] },
];
/** The toy machine (the Cosy Corner upgrade) stands here. */
export const TOYS: Cell = { x: 9, z: 4 };

// ------------------------------------------------------------------ timing

/** The simulation's fixed step. */
export const STEP = 1 / 30;
/** Seconds per box taken from a cart, put on a display, and per spill wiped. */
export const PICK_TIME = 0.2;
export const PUT_TIME = 0.17;
export const SWAP_TIME = 0.55;
export const CLEAN_TIME = 0.75;
/** A shopper takes a unit off a display in this long. */
export const TAKE_TIME = 0.7;
/** How close (units) the player must be to a spot to work it. */
export const REACH = 0.62;
export const WALK = 2.7;
export const DASH = { speed: 2.1, time: 0.3, cool: 1.3 };
export const SHOPPER_SPEED = 1.45;
/** The stores' opening hours on the clock chip. */
export const OPEN_HOUR = 9;
export const CLOSE_HOUR = 18;

// ------------------------------------------------------------------ the days

export interface DayDef {
  /** The goods on sale (the first ones the shop opens with; later days add more). */
  products: Product[];
  /** Shoppers who come in during the day. */
  customers: number;
  /** Opening hours in seconds (the last shopper arrives by then). */
  length: number;
  /** How many goods a shopper wants, min and max. */
  items: [number, number];
  /** Busy hours: spans of the day (0..1) when shoppers come twice as often. */
  rush: [number, number][];
  /** The share of shoppers in a hurry who pay double (VIPs). */
  vip: number;
  /** Seconds between spills (0: none). */
  spills: number;
  /** The new idea this day brings (its hint the first time). */
  fresh?: 'tutorial' | 'snacks' | 'cans' | 'spills' | 'rush' | 'vip' | 'clothes' | 'busy' | 'payday' | 'sale';
}

const ALL = PRODUCTS;
export const DAYS: DayDef[] = [
  { products: ['bread', 'drinks'], customers: 7, length: 75, items: [1, 2], rush: [], vip: 0, spills: 0, fresh: 'tutorial' },
  { products: ['bread', 'drinks', 'snacks'], customers: 9, length: 85, items: [1, 2], rush: [], vip: 0, spills: 0, fresh: 'snacks' },
  { products: ['bread', 'drinks', 'snacks', 'cans'], customers: 11, length: 95, items: [1, 3], rush: [], vip: 0, spills: 0, fresh: 'cans' },
  { products: ['bread', 'drinks', 'snacks', 'cans'], customers: 12, length: 100, items: [1, 3], rush: [], vip: 0, spills: 26, fresh: 'spills' },
  { products: ['bread', 'drinks', 'snacks', 'cans', 'milk'], customers: 13, length: 105, items: [1, 3], rush: [[0.42, 0.6]], vip: 0, spills: 30, fresh: 'rush' },
  { products: ['bread', 'drinks', 'snacks', 'cans', 'milk', 'flowers'], customers: 14, length: 110, items: [1, 3], rush: [[0.5, 0.65]], vip: 0.14, spills: 30, fresh: 'vip' },
  { products: ALL, customers: 15, length: 115, items: [2, 3], rush: [[0.3, 0.42]], vip: 0.14, spills: 26, fresh: 'clothes' },
  { products: ALL, customers: 16, length: 120, items: [2, 3], rush: [[0.2, 0.32], [0.62, 0.74]], vip: 0.16, spills: 24, fresh: 'busy' },
  { products: ALL, customers: 17, length: 125, items: [2, 3], rush: [[0.35, 0.55]], vip: 0.2, spills: 22, fresh: 'payday' },
  { products: ALL, customers: 19, length: 135, items: [2, 3], rush: [[0.15, 0.27], [0.55, 0.7]], vip: 0.22, spills: 20, fresh: 'sale' },
];
export const DAY_COUNT = DAYS.length;

/** Stars: a cleared day is one; two and three need this share of the most the day could earn (three also no sad shopper). */
export const STAR2 = 0.74;
export const STAR3 = 0.9;
/** Score per star on top of the day's takings. */
export const STAR_SCORE = 30;
/** A shopper's tip: this share of the basket times the patience left. */
export const TIP = 0.5;

// ------------------------------------------------------------------ the upgrades (bought on the map with the savings)

export type UpgradeId = 'shoes' | 'cart' | 'scanner' | 'shelves' | 'selfcheck' | 'helper' | 'toys';
export const UPGRADES: UpgradeId[] = ['shoes', 'cart', 'scanner', 'shelves', 'selfcheck', 'helper', 'toys'];
export const UPGRADE_COST: Record<UpgradeId, number[]> = {
  shoes: [90, 200, 360],
  cart: [80, 180, 340],
  scanner: [110, 240, 420],
  shelves: [150, 330],
  selfcheck: [300, 520],
  helper: [380, 700],
  toys: [160, 360],
};
export type Upgrades = Record<UpgradeId, number>;
export const noUpgrades = (): Upgrades => ({ shoes: 0, cart: 0, scanner: 0, shelves: 0, selfcheck: 0, helper: 0, toys: 0 });

/** What each level of an upgrade does. */
export const SHOES = [1, 1.12, 1.24, 1.36];
export const CARRY = [3, 4, 5, 6];
export const SCAN = [0.5, 0.4, 0.32, 0.25];
export const SHELF_CAP = [6, 8, 10];
export const SELF_SCAN = [0, 1.15, 0.8];
export const HELPER = [null, { speed: 1.7, carry: 3 }, { speed: 2.15, carry: 5 }] as const;
export const TOYS_PATIENCE = [1, 1.15, 1.3];

// ------------------------------------------------------------------ Easy / Normal

export interface Tune {
  hearts: number;
  /** Seconds a shopper will wait (at an empty display or in a queue) before leaving sad. */
  patience: number;
  /** Arrivals are this much further apart. */
  gap: number;
}
export const TUNING: { normal: Tune; easy: Tune } = {
  normal: { hearts: 3, patience: 19, gap: 1 },
  easy: { hearts: 5, patience: 30, gap: 1.15 },
};
export const tune = (easy: boolean): Tune => (easy ? TUNING.easy : TUNING.normal);
