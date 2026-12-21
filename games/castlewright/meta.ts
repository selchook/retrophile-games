// Castlewright: what lasts between runs, in the core storage: how far the islands are unlocked, each
// island's best stars and score, the island last picked on the chart, whether the tutorial was seen
// and the first-time hints already shown.
import { storage } from '@core';
import { ISLAND_COUNT } from './defs';

const KEY = 'castlewright:meta';

export interface IslandBest { stars: number; score: number }

export interface Meta {
  /** The highest island a run may start on (1..10); 11 once every island is built. */
  unlocked: number;
  best: IslandBest[];
  /** The island last picked on the chart. */
  last: number;
  /** The first island's tutorial was finished or skipped. */
  tutorial: boolean;
  hints: string[];
}

export function cleanMeta(m: Partial<Meta>): Meta {
  const best: IslandBest[] = [];
  for (let i = 0; i < ISLAND_COUNT; i++) {
    const b = m.best?.[i];
    best.push({ stars: Math.max(0, Math.min(3, Math.floor(Number(b?.stars) || 0))), score: Math.max(0, Math.floor(Number(b?.score) || 0)) });
  }
  const unlocked = Math.max(1, Math.min(ISLAND_COUNT + 1, Math.floor(Number(m.unlocked) || 1)));
  return {
    unlocked,
    best,
    last: Math.max(1, Math.min(Math.min(unlocked, ISLAND_COUNT), Math.floor(Number(m.last) || 1))),
    tutorial: m.tutorial === true,
    hints: Array.isArray(m.hints) ? m.hints.filter((h) => typeof h === 'string').slice(0, 30) : [],
  };
}

export function loadMeta(): Meta { return cleanMeta(storage.get<Partial<Meta>>(KEY, {})); }
export function saveMeta(m: Meta): void { storage.set(KEY, m); }

export const totalStars = (m: Meta): number => m.best.reduce((s, b) => s + b.stars, 0);
