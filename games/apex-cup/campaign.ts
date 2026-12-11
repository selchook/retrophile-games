// Apex Cup: the championship's rules in one place. The TUNING table holds Normal and Easy side by
// side (new-game skill §7c); the run state, the garage's prices and what each upgrade does, the
// prize money, the cup points and the score are all here, so the game, the headless checks and
// the GDD read the same numbers.
import { CUPS, RACES_PER_CUP, TRACKS } from './tracks';
import type { CarSpec, Persona } from './sim';

export const TUNING = {
  normal: {
    /** Retries: a 4th place costs one; none left ends the run. */
    entries: 3,
    /** Rival pace (share of the stock car's top speed) in race 1, its rise per race and its cap. */
    paceBase: 0.86, paceStep: 0.034, paceCap: 1.25,
    /** Rival grip in race 1 and its rise per race. */
    gripBase: 8.6, gripStep: 0.22,
    /** Rubber band: rival pace when far ahead of / far behind the player. */
    bandMin: 0.93, bandMax: 1.07,
    /** Rival corner speed margin (share of the safe speed through a bend). */
    corner: 1,
    /** Rival nitro at the start of a race (rises by one each cup). */
    rivalNitro: 1,
    /** Garage prices (share of the list price). */
    price: 1,
    /** Seconds a car spends in the water before it is put back. */
    splash: 1.2,
  },
  easy: {
    entries: 5,
    paceBase: 0.8, paceStep: 0.026, paceCap: 1.08,
    gripBase: 8.2, gripStep: 0.15,
    bandMin: 0.9, bandMax: 1.03,
    corner: 0.92,
    rivalNitro: 0,
    price: 0.7,
    splash: 0.8,
  },
};
export type Tuning = typeof TUNING.normal;

/** The stock car (every car online; the player's before upgrades). */
export const STOCK: CarSpec = { top: 13.5, accel: 11.5, grip: 9, turn: 1, mass: 1, nitroTop: 1.38, nitroAcc: 1.75 };

export const UPGRADES = ['engine', 'tyres', 'turbo', 'body'] as const;
export type Upgrade = (typeof UPGRADES)[number];
export const MAX_LEVEL = 4;
const LIST_PRICE: Record<Upgrade, number[]> = {
  engine: [900, 1800, 2900, 4200],
  tyres: [600, 1200, 1900, 2800],
  turbo: [700, 1400, 2200, 3200],
  body: [500, 1000, 1700, 2500],
};
/** Supplies bought one at a time in the garage. */
export const SUPPLIES = ['tyresNew', 'nitro', 'hop'] as const;
export type Supply = (typeof SUPPLIES)[number];
const SUPPLY_PRICE: Record<Supply, number> = { tyresNew: 250, nitro: 160, hop: 110 };
/** Nitro cans carried: the Turbo upgrade adds room. */
export const nitroCap = (turbo: number): number => 3 + turbo;
export const HOP_CAP = 4;

export const upgradePrice = (u: Upgrade, level: number, tu: Tuning): number => Math.round((LIST_PRICE[u][level] ?? 0) * tu.price / 10) * 10;
export const supplyPrice = (s: Supply, tu: Tuning): number => Math.round(SUPPLY_PRICE[s] * tu.price / 10) * 10;

/** The player's car from the garage levels and the tyres' wear. */
export function playerSpec(lv: Record<Upgrade, number>): CarSpec {
  return {
    top: STOCK.top * (1 + 0.065 * lv.engine),
    accel: STOCK.accel * (1 + 0.09 * lv.engine),
    grip: STOCK.grip * (1 + 0.09 * lv.tyres),
    turn: STOCK.turn * (1 + 0.035 * lv.tyres),
    mass: STOCK.mass * (1 + 0.2 * lv.body),
    nitroTop: STOCK.nitroTop + 0.05 * lv.turbo,
    nitroAcc: STOCK.nitroAcc + 0.18 * lv.turbo,
  };
}

/** Race index 0..11 over the whole championship. */
export const raceIndex = (cup: number, race: number): number => cup * RACES_PER_CUP + race;
export const trackOf = (cup: number, race: number) => TRACKS[raceIndex(cup, race)];

/** Rival pace (share of the stock top speed) for a race. */
export function rivalPace(tu: Tuning, idx: number): number {
  return Math.min(tu.paceCap, tu.paceBase + tu.paceStep * idx);
}

/** A rival's car for a race: the stock car, faster and grippier as the championship goes on. */
export function rivalSpec(tu: Tuning, idx: number, cup: number): CarSpec {
  return {
    ...STOCK,
    grip: tu.gripBase + tu.gripStep * idx,
    mass: 1 + 0.15 * cup,
    accel: STOCK.accel * (1 + 0.05 * cup),
  };
}

/** The three rivals: a name, a car and a way of driving. */
export const RIVALS: Array<{ name: string; model: 'racecargreen' | 'racecarorange' | 'racecarwhite'; color: number; persona: Persona; skill: number }> = [
  // Kaan leans on people: bumps rather than goes round, quick in a straight line
  { name: 'Kaan', model: 'racecargreen', color: 0x5fbf6a, skill: 1.0, persona: { lane: 0.25, corner: 0.96, nitroRate: 0.45, right: false, bully: 0.8, wobble: 0.08 } },
  // Mila loves her gadgets: fires nitro early and often, takes the bold route
  { name: 'Mila', model: 'racecarorange', color: 0xf0913a, skill: 0.985, persona: { lane: -0.25, corner: 0.93, nitroRate: 0.9, right: true, bully: 0.3, wobble: 0.12 } },
  // Viktor drives a clean line: late on the brakes, rarely wrong
  { name: 'Viktor', model: 'racecarwhite', color: 0xe9eef3, skill: 0.97, persona: { lane: 0, corner: 1.02, nitroRate: 0.3, right: false, bully: 0.1, wobble: 0.03 } },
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

export const prize = (place: number, cup: number): number => Math.round(PRIZE[place - 1] * PRIZE_FACTOR[cup] / 10) * 10;
export const placeScore = (place: number, cup: number): number => PLACE_SCORE[place - 1] * CUPS[cup].mult;
export const trophyScore = (rank: number, cup: number): number => TROPHY_SCORE[rank - 1] * CUPS[cup].mult;

export interface RunState {
  cup: number;
  race: number;
  entries: number;
  bank: number;
  levels: Record<Upgrade, number>;
  nitro: number;
  hop: number;
  wear: number;
  /** Cup points this cup: player then the three rivals. */
  points: number[];
  /** Trophies won (cup rank per cup, 1..4). */
  trophies: number[];
}

export function newRun(tu: Tuning): RunState {
  return {
    cup: 0, race: 0, entries: tu.entries, bank: 0,
    levels: { engine: 0, tyres: 0, turbo: 0, body: 0 },
    nitro: 2, hop: 1, wear: 0, points: [0, 0, 0, 0], trophies: [],
  };
}

/** The most a run can score (a finite maximum): every race won, every coin, every trophy. */
export function maxScore(coinsPerRace: number): number {
  let s = CHAMPION_SCORE;
  for (let c = 0; c < CUPS.length; c++) s += RACES_PER_CUP * (placeScore(1, c) + coinsPerRace * COIN_SCORE) + trophyScore(1, c);
  return s;
}
