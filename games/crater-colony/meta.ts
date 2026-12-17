// Crater Colony: what lasts between runs, in the core storage: how far the sectors are unlocked,
// each sector's best stars and score, the sector last picked on the map and the first-time hints
// already shown.
import { storage } from '@core';
import { SECTOR_COUNT } from './defs';

const KEY = 'crater-colony:meta';

export interface SectorBest { stars: number; score: number }

export interface Meta {
  /** The highest sector that can be played (1..8); 9 once every sector is built. */
  unlocked: number;
  best: SectorBest[];
  /** The sector last picked on the map. */
  last: number;
  hints: string[];
}

export function cleanMeta(m: Partial<Meta>): Meta {
  const best: SectorBest[] = [];
  for (let i = 0; i < SECTOR_COUNT; i++) {
    const b = m.best?.[i];
    best.push({ stars: Math.max(0, Math.min(3, Math.floor(Number(b?.stars) || 0))), score: Math.max(0, Math.floor(Number(b?.score) || 0)) });
  }
  const unlocked = Math.max(1, Math.min(SECTOR_COUNT + 1, Math.floor(Number(m.unlocked) || 1)));
  return {
    unlocked,
    best,
    last: Math.max(1, Math.min(Math.min(unlocked, SECTOR_COUNT), Math.floor(Number(m.last) || 1))),
    hints: Array.isArray(m.hints) ? m.hints.filter((h) => typeof h === 'string').slice(0, 30) : [],
  };
}

export function loadMeta(): Meta { return cleanMeta(storage.get<Partial<Meta>>(KEY, {})); }
export function saveMeta(m: Meta): void { storage.set(KEY, m); }

export const totalStars = (m: Meta): number => m.best.reduce((s, b) => s + b.stars, 0);
