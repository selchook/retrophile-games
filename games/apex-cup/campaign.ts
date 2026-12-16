// Apex Cup: the championship's rules in one place. The TUNING table holds Normal and Easy side by
// side (new-game skill §7c); the run state, the garage's prices and what each upgrade does, the
// prize money, the cup points and the score are all here, so the game, the headless checks and
// the GDD read the same numbers. Since 1.3 the wallet, the upgrade levels and the vehicles bought
// are the player's for good (progress.ts keeps them in the browser): a championship run only
// tracks its entries, cup points, trophies, nitro cans and tyre wear.
import { CUPS, RACES_PER_CUP, TRACKS } from './tracks';
import type { CarSpec, Persona } from './sim';
import type { CarModel } from './vehicles';

export const TUNING = {
  normal: {
    /** Retries: a 4th place costs one; none left ends the run. */
    entries: 3,
    /**
     * Rival pace (share of the stock car's top speed) in race 1, its rise per race and its cap.
     * The curve is the same in every run: a new player's stock car can win the first Bronze
     * races, and the upgrades bought over several championships make the Gold Cup winnable.
     */
    paceBase: 0.9, paceStep: 0.016, paceCap: 1.12,
    /** Rival acceleration: its rise per race (share of the stock car's). */
    accelStep: 0.012,
    /** Rival grip in race 1 and its rise per race. */
    gripBase: 8.8, gripStep: 0.1,
    /** Rubber band: rival pace when far ahead of / far behind the player. */
    bandMin: 0.93, bandMax: 1.07,
    /** Rival corner speed margin (share of the safe speed through a bend). */
    corner: 1,
    /** Rival nitro at the start of a race (rises by one each cup). */
    rivalNitro: 1,
    /** Share of the prize money and the coin cash a run earns (the wallet is the same in both modes). */
    earn: 1,
    /** Supply prices (share of the list price): new tyres and nitro cans last one run only. */
    supply: 1,
    /** Seconds a car spends in the water before it is put back. */
    splash: 1.2,
  },
  easy: {
    entries: 5,
    paceBase: 0.85, paceStep: 0.014, paceCap: 1.0,
    accelStep: 0.008,
    gripBase: 8.4, gripStep: 0.07,
    bandMin: 0.9, bandMax: 1.03,
    corner: 0.92,
    rivalNitro: 0,
    earn: 0.6,
    supply: 0.7,
    splash: 0.8,
  },
};
export type Tuning = typeof TUNING.normal;

/** The stock car (every car online; the player's before upgrades). */
export const STOCK: CarSpec = { top: 13.5, accel: 11.5, grip: 9, turn: 1, mass: 1, nitroTop: 1.38, nitroAcc: 1.75 };

export const UPGRADES = ['engine', 'tyres', 'turbo', 'body'] as const;
export type Upgrade = (typeof UPGRADES)[number];
export const MAX_LEVEL = 6;
/**
 * The price of each level (the same in Easy and Normal: the levels are kept for good). Cheap first
 * levels get a new player through the Bronze Cup; the top levels are the long goal: all four
 * maxed cost 124,500, about five good championships (a won one pays about 22,000 in prizes plus
 * 2,000–4,000 in coins).
 */
export const LIST_PRICE: Record<Upgrade, number[]> = {
  engine: [600, 1500, 3200, 6200, 11000, 17500],
  tyres: [400, 1000, 2300, 4500, 7800, 12500],
  turbo: [500, 1200, 2700, 5200, 9000, 14000],
  body: [300, 800, 1900, 3600, 6400, 10400],
};
/** Supplies bought one at a time in the garage. */
export const SUPPLIES = ['tyresNew', 'nitro'] as const;
export type Supply = (typeof SUPPLIES)[number];
const SUPPLY_PRICE: Record<Supply, number> = { tyresNew: 250, nitro: 160 };
/** Nitro cans carried: the Turbo upgrade adds room, 3 cans stock and 7 at level 6. */
export const nitroCap = (turbo: number): number => 3 + Math.ceil((turbo * 2) / 3);

export const upgradePrice = (u: Upgrade, level: number): number => LIST_PRICE[u][level] ?? 0;
export const supplyPrice = (s: Supply, tu: Tuning): number => Math.round(SUPPLY_PRICE[s] * tu.supply / 10) * 10;

/**
 * What one garage level adds (shares of the stock car's value; the turbo's are added). Six levels
 * since 1.3, each 4/6 of the 1.2 step, so a maxed car is exactly the 1.2 car at level 4 and the
 * rivals' curves still fit.
 */
export const PER_LEVEL = {
  engineTop: 0.04 * 4 / 6, engineAccel: 0.045 * 4 / 6, tyresGrip: 0.06 * 4 / 6, tyresTurn: 0.02 * 4 / 6,
  body: 0.15 * 4 / 6, turboTop: 0.04 * 4 / 6, turboAcc: 0.15 * 4 / 6,
} as const;

/** The player's car from the garage levels. */
export function playerSpec(lv: Record<Upgrade, number>): CarSpec {
  const k = PER_LEVEL;
  return {
    top: STOCK.top * (1 + k.engineTop * lv.engine),
    accel: STOCK.accel * (1 + k.engineAccel * lv.engine),
    grip: STOCK.grip * (1 + k.tyresGrip * lv.tyres),
    turn: STOCK.turn * (1 + k.tyresTurn * lv.tyres),
    mass: STOCK.mass * (1 + k.body * lv.body),
    nitroTop: STOCK.nitroTop + k.turboTop * lv.turbo,
    nitroAcc: STOCK.nitroAcc + k.turboAcc * lv.turbo,
  };
}

/** Race index 0..11 over the whole championship. */
export const raceIndex = (cup: number, race: number): number => cup * RACES_PER_CUP + race;
export const trackOf = (cup: number, race: number) => TRACKS[raceIndex(cup, race)];

/** Rival pace (share of the stock top speed) for a race. */
export function rivalPace(tu: Tuning, idx: number): number {
  return Math.min(tu.paceCap, tu.paceBase + tu.paceStep * idx);
}

/**
 * A rival's car for a race: the stock car, faster, quicker off the line and grippier as the
 * championship goes on. Its top speed leaves room for the rubber band (bandMax), and its driver
 * holds it to the race's pace (rivalDriverPace).
 */
export function rivalSpec(tu: Tuning, idx: number, cup: number): CarSpec {
  return {
    ...STOCK,
    top: STOCK.top * rivalPace(tu, idx) * tu.bandMax,
    grip: tu.gripBase + tu.gripStep * idx,
    mass: 1 + 0.15 * cup,
    accel: STOCK.accel * (1 + tu.accelStep * idx),
  };
}

/** The pace a rival's driver aims at (a share of its car's top speed): the race's pace × its skill. */
export const rivalDriverPace = (tu: Tuning, skill: number): number => skill / tu.bandMax;

/**
 * The three rivals: a name, a vehicle (Car Kit 3.1, a look only: every car shares the physics
 * and the collision box), its paint for the HUD and the tables, and a way of driving.
 */
export const RIVALS: Array<{ name: string; model: CarModel; color: number; persona: Persona; skill: number }> = [
  // Kaan leans on people: bumps rather than goes round, quick in a straight line (green hatchback)
  { name: 'Kaan', model: 'hatchback-sports', color: 0x5fbf6a, skill: 1.0, persona: { lane: 0.25, corner: 0.96, nitroRate: 0.45, right: false, bully: 0.8, wobble: 0.08, drift: 0.35 } },
  // Mila loves her gadgets: fires nitro early and often, takes the bold route, drifts most hairpins (orange luxury SUV)
  { name: 'Mila', model: 'suv-luxury', color: 0xf5b32e, skill: 0.985, persona: { lane: -0.25, corner: 0.93, nitroRate: 0.9, right: true, bully: 0.3, wobble: 0.12, drift: 0.75 } },
  // Viktor drives a clean line: late on the brakes, rarely wrong, seldom drifts (white police car)
  { name: 'Viktor', model: 'police', color: 0xe9eef3, skill: 0.97, persona: { lane: 0, corner: 1.02, nitroRate: 0.3, right: false, bully: 0.1, wobble: 0.03, drift: 0.15 } },
];
export const PLAYER_COLOR = 0xe8554f;

/** Prize money per place (× the cup's factor) and the cup points per place. */
export const PRIZE = [1200, 800, 500, 200];
export const PRIZE_FACTOR = [1, 1.5, 2.1];
export const CUP_POINTS = [10, 6, 4, 1];
export const COIN_CASH = 25;

/** Score: place points × the cup's multiplier, coins, the cup trophies and the title. Every race counts once. */
export const PLACE_SCORE = [100, 60, 35, 0];
export const COIN_SCORE = 2;
export const TROPHY_SCORE = [300, 150, 75, 0];
export const CHAMPION_SCORE = 500;

/** The prize money for a place in a cup (× the mode's `earn`: Easy pays 60%). */
export const prize = (place: number, cup: number, tu: Tuning = TUNING.normal): number => Math.round(PRIZE[place - 1] * PRIZE_FACTOR[cup] * tu.earn / 10) * 10;
/** The cash for the coins of a race (× the mode's `earn`). */
export const coinCash = (coins: number, tu: Tuning): number => Math.round(coins * COIN_CASH * tu.earn);
export const placeScore = (place: number, cup: number): number => PLACE_SCORE[place - 1] * CUPS[cup].mult;
export const trophyScore = (rank: number, cup: number): number => TROPHY_SCORE[rank - 1] * CUPS[cup].mult;

/** One championship run (the wallet and the upgrades are not in it: progress.ts keeps them). */
export interface RunState {
  cup: number;
  race: number;
  entries: number;
  /** Nitro cans and tyre wear carried from race to race (bought in the garage, this run only). */
  nitro: number;
  wear: number;
  /** Cup points this cup: player then the three rivals. */
  points: number[];
  /** Trophies won (cup rank per cup, 1..4). */
  trophies: number[];
}

export function newRun(tu: Tuning): RunState {
  return {
    cup: 0, race: 0, entries: tu.entries,
    nitro: 2, wear: 0, points: [0, 0, 0, 0], trophies: [],
  };
}

/** The most a run can score (a finite maximum): every race won, every coin, every trophy. */
export function maxScore(coinsPerRace: number): number {
  let s = CHAMPION_SCORE;
  for (let c = 0; c < CUPS.length; c++) s += RACES_PER_CUP * (placeScore(1, c) + coinsPerRace * COIN_SCORE) + trophyScore(1, c);
  return s;
}
