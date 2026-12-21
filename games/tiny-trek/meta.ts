// Tiny Trek: what lasts between runs, in the core storage: how far the levels are unlocked, each
// level's best stars and score, the level last picked on the map, whether the tutorial was seen and
// the first-time hints already shown.
import { storage } from '@core';
import { LEVELS } from './levels';

const KEY = 'tinytrek:meta';
export const LEVEL_COUNT = LEVELS.length;

export interface LevelBest { stars: number; score: number }

export interface Meta {
  /** The highest level a run may start on (1..16); 17 once every level is cleared. */
  unlocked: number;
  best: LevelBest[];
  /** The level last picked on the map. */
  last: number;
  /** The first level's tutorial was finished or skipped. */
  tutorial: boolean;
  hints: string[];
}

export function cleanMeta(m: Partial<Meta>): Meta {
  const best: LevelBest[] = [];
  for (let i = 0; i < LEVEL_COUNT; i++) {
    const b = m.best?.[i];
    best.push({ stars: Math.max(0, Math.min(3, Math.floor(Number(b?.stars) || 0))), score: Math.max(0, Math.floor(Number(b?.score) || 0)) });
  }
  const unlocked = Math.max(1, Math.min(LEVEL_COUNT + 1, Math.floor(Number(m.unlocked) || 1)));
  return {
    unlocked,
    best,
    last: Math.max(1, Math.min(Math.min(unlocked, LEVEL_COUNT), Math.floor(Number(m.last) || 1))),
    tutorial: m.tutorial === true,
    hints: Array.isArray(m.hints) ? m.hints.filter((h) => typeof h === 'string').slice(0, 40) : [],
  };
}

export function loadMeta(): Meta { return cleanMeta(storage.get<Partial<Meta>>(KEY, {})); }
export function saveMeta(m: Meta): void { storage.set(KEY, m); }

export const totalStars = (m: Meta): number => m.best.reduce((s, b) => s + b.stars, 0);
