// Skull Isle: everything that makes the pirate stronger (pure, read by the simulation, the bot and
// the balance run).
//   - the dock shop between islands: the island's loot buys levels of seven upgrades and a patch-up;
//   - the boons: a free pick of one of three (common, rare, epic, legendary; one reroll) after
//     every island raided, better odds after a boss; each boon once a run;
//   - the meta board: Doubloons earned by every run buy ten lasting nodes, plus Barbarossa;
//   - the armoury: Doubloons and Black Pearls (a rare haul from bosses, elites, hidden islets and
//     the ghost ship) buy three ranks of each finisher and skill; ranks II and III change what the
//     move does (new-game skill §7g).
import { HERO, PLAYER, SEA, type HeroId, type Tuning } from './defs';

// ------------------------------------------------------------------ the dock shop

export type ShopId = 'hp' | 'dmg' | 'combo' | 'dodge' | 'charge' | 'magnet' | 'crit';
export const SHOP_IDS: ShopId[] = ['hp', 'dmg', 'combo', 'dodge', 'charge', 'magnet', 'crit'];
/** Gold for each level of each upgrade (its length is the max level). */
export const SHOP_COST: Record<ShopId, number[]> = {
  hp: [20, 35, 55, 80, 110],
  dmg: [25, 40, 60, 85, 115],
  combo: [45, 90],
  dodge: [20, 35, 55],
  charge: [25, 45, 70],
  magnet: [12, 22, 35],
  crit: [30, 50, 75],
};
/** The patch-up: heals this share of max HP, once per shop, for 12 + 4 × island gold. */
export const PATCH = 0.4;
export const patchCost = (island: number): number => 12 + island * 4;

// ------------------------------------------------------------------ the ship (the dock shop's SHIP tab)

export type ShipId = 'hull' | 'cannon' | 'sails' | 'net' | 'figurehead' | 'swim';
export const SHIP_IDS: ShipId[] = ['hull', 'cannon', 'sails', 'net', 'figurehead', 'swim'];
export const SHIP_COST: Record<ShipId, number[]> = {
  hull: [20, 35, 55, 80],
  cannon: [25, 40, 60, 85],
  sails: [18, 30, 48],
  net: [12, 22, 35],
  figurehead: [25, 45, 70],
  swim: [12, 22, 35],
};
/** The shipwright: mends this share of the hull, once per shop, for 10 + 3 × island gold. */
export const REPAIR = 0.5;
export const repairCost = (island: number): number => 10 + island * 3;

export interface ShipStats {
  maxHull: number;
  /** Units a second forward, and the sideways handling factor. */
  speed: number;
  agility: number;
  /** Damage of one cannonball, and seconds to reload a side. */
  dmg: number;
  reload: number;
  /** Salvage reach round the ship (units). */
  net: number;
  /** Figurehead: more loot from the sea (share), and a better chance of bottles. */
  luck: number;
  /** In deep water (Strong Swimmer): the swimming speed factor, and how much longer the sharks take to notice a swimmer and how soon they give up. */
  swim: number;
  wary: number;
}

/** The ship's (and the swimmer's) numbers for shop levels `lv`. */
export function shipStats(lv: Partial<Record<ShipId, number>>, tune: Pick<Tuning, 'hull'>): ShipStats {
  const l = (id: ShipId) => lv[id] ?? 0;
  return {
    maxHull: Math.round((100 + 25 * l('hull')) * tune.hull),
    speed: SEA.speed * (1 + 0.07 * l('sails')),
    agility: 1 + 0.14 * l('sails'),
    dmg: 24 * (1 + 0.2 * l('cannon')),
    reload: 1.15 * (1 - 0.1 * l('cannon')),
    net: 2.4 + 1.1 * l('net'),
    luck: 0.2 * l('figurehead'),
    swim: 1 + 0.15 * l('swim'),
    wary: 1 + 0.35 * l('swim'),
  };
}

// ------------------------------------------------------------------ boons (the draft after every island)

export type BoonId =
  | 'vampire' | 'thunder' | 'ironclad' | 'cursedGold' | 'powder' | 'ernest' | 'rumRunner' | 'quickdraw' | 'whirlwind' | 'secondWind'
  | 'ironWill' | 'heartyStew' | 'sharpEye' | 'brineBlade' | 'plunder' | 'keelhaul' | 'boarding' | 'deadeye' | 'kegChain'
  | 'grogShield' | 'treasureNose' | 'maelstrom' | 'grapeshot' | 'bigBarrage' | 'bloodRage' | 'stormFury';
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export const RARITIES: Rarity[] = ['common', 'rare', 'epic', 'legendary'];
/** Every boon and its rarity, grouped by what it helps: offence, defence, the combos, the skills, the purse. */
export const BOON_RARITY: Record<BoonId, Rarity> = {
  ironclad: 'common', cursedGold: 'common', ernest: 'common', rumRunner: 'common', quickdraw: 'common',
  ironWill: 'common', heartyStew: 'common', sharpEye: 'common', brineBlade: 'common', plunder: 'common',
  vampire: 'rare', powder: 'rare', whirlwind: 'rare', keelhaul: 'rare', boarding: 'rare',
  deadeye: 'rare', kegChain: 'rare', grogShield: 'rare', treasureNose: 'rare',
  thunder: 'epic', maelstrom: 'epic', grapeshot: 'epic', bigBarrage: 'epic', bloodRage: 'epic',
  secondWind: 'legendary', stormFury: 'legendary',
};
export const BOON_IDS = Object.keys(BOON_RARITY) as BoonId[];
/** The draft's rarity odds after an island, and after a boss island. */
export const DRAFT_ODDS: Record<'island' | 'boss', Record<Rarity, number>> = {
  island: { common: 60, rare: 30, epic: 9, legendary: 1 },
  boss: { common: 15, rare: 40, epic: 33, legendary: 12 },
};
/** Rerolls per draft. */
export const REROLLS = 1;

// ------------------------------------------------------------------ the armoury (lasting ranks)

/** The finishers of the three combos and the three skills, each with three ranks. */
export type TrackId = 'cyclone' | 'cleave' | 'lunge' | 'pistol' | 'barrage' | 'keg';
export const TRACK_IDS: TrackId[] = ['cyclone', 'cleave', 'lunge', 'pistol', 'barrage', 'keg'];
export const MAX_RANK = 3;
/** Rank n's price (index n − 1): Doubloons and Black Pearls. */
export const RANK_COST: { doubloons: number; pearls: number }[] = [{ doubloons: 12, pearls: 0 }, { doubloons: 20, pearls: 2 }, { doubloons: 30, pearls: 4 }];
/** Rank I of every move: this much more damage. */
export const RANK_DMG = 1.25;
export type Ranks = Partial<Record<TrackId, number>>;

// ------------------------------------------------------------------ the meta board

export type NodeId = 'hardy' | 'whetstone' | 'seaLegs' | 'luckyCoin' | 'nimble' | 'powderMonkey' | 'gunpowder' | 'lootHook' | 'cannonDrill' | 'secondWind';
export interface NodeDef { id: NodeId; cost: number; req?: NodeId; col: number; row: number }
/** Two trails of five (`col` the trail, `row` the step along it); a node needs the one before it. */
export const NODES: NodeDef[] = [
  { id: 'hardy', cost: 8, col: 0, row: 0 },
  { id: 'whetstone', cost: 10, req: 'hardy', col: 0, row: 1 },
  { id: 'nimble', cost: 12, req: 'whetstone', col: 0, row: 2 },
  { id: 'gunpowder', cost: 16, req: 'nimble', col: 0, row: 3 },
  { id: 'secondWind', cost: 26, req: 'gunpowder', col: 0, row: 4 },
  { id: 'seaLegs', cost: 8, col: 1, row: 0 },
  { id: 'luckyCoin', cost: 10, req: 'seaLegs', col: 1, row: 1 },
  { id: 'lootHook', cost: 12, req: 'luckyCoin', col: 1, row: 2 },
  { id: 'powderMonkey', cost: 16, req: 'lootHook', col: 1, row: 3 },
  { id: 'cannonDrill', cost: 22, req: 'powderMonkey', col: 1, row: 4 },
];
export const NODE: Record<NodeId, NodeDef> = Object.fromEntries(NODES.map((n) => [n.id, n])) as Record<NodeId, NodeDef>;
export const ALL_NODES: NodeId[] = NODES.map((n) => n.id);
/** Barbarossa: free once the Kraken falls, or bought on the board. */
export const BARBAROSSA_COST = 40;

/** What a run starts with: the hero, the meta nodes and (in the run) shop levels and boons. */
export interface Loadout {
  hero: HeroId;
  nodes: NodeId[];
  /** The armoury's ranks (missing: none). */
  ranks?: Ranks;
}

/** The player's numbers for a run at a moment: hero × meta × shop levels × boons. */
export interface Stats {
  maxHp: number;
  speed: number;
  dmg: number;
  atkSpeed: number;
  crit: number;
  dodgeCd: number;
  combo: number;
  charge: number;
  magnet: number;
  gold: number;
  hurt: number;
  /** Special pips: 1 (pistol) or 2 (the cannon barrage unlocked). */
  pips: number;
  kegsStart: number;
  /** Kegs given at the start of every wave (boon). */
  kegsPerWave: number;
  parrotStart: number;
  lifesteal: number;
  thunder: boolean;
  rumK: number;
  whirlwind: boolean;
  secondWinds: number;
  /** Boons of the combos and skills (1.4). */
  chargeK: number;
  laneK: number;
  lungeK: number;
  lungeSafe: boolean;
  pistolK: number;
  pistolStun: number;
  pistolShots: number;
  barrageShells: number;
  kegBomblets: boolean;
  waveShield: boolean;
  plunder: number;
  powerK: number;
  cycloneK: number;
  cycloneBurn: boolean;
  bloodRage: boolean;
  stormFury: boolean;
}

/**
 * The run's stats. `island` (0-based) unlocks the cannon barrage at the third island (from the
 * start with Cannon Drill).
 */
export function stats(load: Loadout, shop: Partial<Record<ShopId, number>>, boons: readonly BoonId[], island: number, hpK: number, magnetK: number): Stats {
  const h = HERO[load.hero];
  const has = (n: NodeId) => load.nodes.includes(n);
  const lv = (s: ShopId) => shop[s] ?? 0;
  const b = (id: BoonId) => boons.filter((x) => x === id).length;
  return {
    maxHp: Math.round((h.hp + (has('hardy') ? 15 : 0) + lv('hp') * 20 + b('heartyStew') * 25) * hpK),
    speed: PLAYER.speed * h.speed * (has('seaLegs') ? 1.08 : 1),
    dmg: PLAYER.dmg * h.dmg * (has('whetstone') ? 1.1 : 1) * (1 + lv('dmg') * 0.12) * (1 + b('brineBlade') * 0.12),
    atkSpeed: h.atkSpeed * (1 + b('quickdraw') * 0.15),
    crit: PLAYER.crit + lv('crit') * 0.06 + b('sharpEye') * 0.08,
    dodgeCd: PLAYER.dodgeCd * h.dodgeCd * (has('nimble') ? 0.85 : 1) * (1 - lv('dodge') * 0.14),
    combo: PLAYER.combo + lv('combo'),
    charge: h.special * (has('gunpowder') ? 1.25 : 1) * (1 + lv('charge') * 0.22),
    magnet: (PLAYER.magnet + (has('lootHook') ? 1 : 0) + lv('magnet') * 1) * magnetK,
    gold: h.gold * (has('luckyCoin') ? 1.15 : 1) * (1 + b('cursedGold') * 0.5),
    hurt: Math.pow(0.85, b('ironclad')),
    pips: has('cannonDrill') || island >= 2 ? 2 : 1,
    kegsStart: has('powderMonkey') ? 2 : 0,
    kegsPerWave: b('powder'),
    parrotStart: h.parrot + b('ernest') * 8,
    lifesteal: b('vampire') * 1.2,
    thunder: b('thunder') > 0,
    rumK: 1 + b('rumRunner'),
    whirlwind: b('whirlwind') > 0,
    secondWinds: (has('secondWind') ? 1 : 0) + b('secondWind'),
    chargeK: 1 + b('ironWill') * 0.4,
    laneK: 1 + b('keelhaul') * 0.5,
    lungeK: 1 + b('boarding') * 0.5,
    lungeSafe: b('boarding') > 0,
    pistolK: 1 + b('deadeye') * 0.6,
    pistolStun: b('deadeye') ? 1 : 0,
    pistolShots: b('grapeshot') * 2,
    barrageShells: b('bigBarrage') * 4,
    kegBomblets: b('kegChain') > 0,
    waveShield: b('grogShield') > 0,
    plunder: b('plunder'),
    powerK: 1 + b('treasureNose'),
    cycloneK: 1 + b('maelstrom') * 0.5,
    cycloneBurn: b('maelstrom') > 0,
    bloodRage: b('bloodRage') > 0,
    stormFury: b('stormFury') > 0,
  };
}

/** What a move's rank does: rank I more damage; II and III change the move (see strings rk_<move>_<n>). */
export function rankOf(ranks: Ranks | undefined, id: TrackId): number { return Math.max(0, Math.min(MAX_RANK, ranks?.[id] ?? 0)); }
export const rankDmg = (ranks: Ranks | undefined, id: TrackId): number => (rankOf(ranks, id) >= 1 ? RANK_DMG : 1);

/** Doubloons for a run: gold / 40, a foe in 15, 3 per island cleared, 8 per boss, plus hidden treasure (Easy: half, rounded up). */
export function doubloonsFor(goldEarned: number, islands: number, bosses: number, k: number, kills = 0, bonus = 0): number {
  const base = Math.floor(goldEarned / 40) + Math.floor(kills / 15) + 3 * islands + 8 * bosses + bonus;
  return Math.ceil(base * k);
}
