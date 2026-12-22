// Corner Market: what lasts between runs, in the core storage: how far the days are unlocked, each
// day's best stars and score, the day last picked on the calendar, the savings and the upgrades
// bought with them, whether the tutorial was seen and the first-time hints already shown.
import { storage } from '@core';
import { DAYS, UPGRADES, UPGRADE_COST, noUpgrades, type Upgrades } from './defs';

const KEY = 'cornermarket:meta';
export const DAY_COUNT = DAYS.length;

export interface DayBest { stars: number; score: number }

export interface Meta {
  /** The highest day a run may start on (1..10); 11 once every day is done. */
  unlocked: number;
  best: DayBest[];
  last: number;
  /** Coins saved from the days' takings, spent on upgrades. */
  savings: number;
  up: Upgrades;
  tutorial: boolean;
  hints: string[];
}

export function cleanMeta(m: Partial<Meta>): Meta {
  const best: DayBest[] = [];
  for (let i = 0; i < DAY_COUNT; i++) {
    const b = m.best?.[i];
    best.push({ stars: Math.max(0, Math.min(3, Math.floor(Number(b?.stars) || 0))), score: Math.max(0, Math.floor(Number(b?.score) || 0)) });
  }
  const unlocked = Math.max(1, Math.min(DAY_COUNT + 1, Math.floor(Number(m.unlocked) || 1)));
  const up = noUpgrades();
  for (const id of UPGRADES) up[id] = Math.max(0, Math.min(UPGRADE_COST[id].length, Math.floor(Number(m.up?.[id]) || 0)));
  return {
    unlocked,
    best,
    last: Math.max(1, Math.min(Math.min(unlocked, DAY_COUNT), Math.floor(Number(m.last) || 1))),
    savings: Math.max(0, Math.min(1e7, Math.floor(Number(m.savings) || 0))),
    up,
    tutorial: m.tutorial === true,
    hints: Array.isArray(m.hints) ? m.hints.filter((h) => typeof h === 'string').slice(0, 40) : [],
  };
}

export function loadMeta(): Meta { return cleanMeta(storage.get<Partial<Meta>>(KEY, {})); }
export function saveMeta(m: Meta): void { storage.set(KEY, m); }

export const totalStars = (m: Meta): number => m.best.reduce((s, b) => s + b.stars, 0);
