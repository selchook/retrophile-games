// Skate Street: what lasts between runs, in the core storage: how far the tour is unlocked, each
// course's best stars and score, the endless street's best score and longest ride, the course and
// mode last picked on the map and whether the first-run coach was seen.
import { storage } from '@core';
import { COURSE_COUNT } from './defs';

const KEY = 'skate-street:meta';

export interface CourseBest { stars: number; score: number }

export interface Meta {
  /** The highest course a run may start on (1..8); 9 once every course is cleared. */
  unlocked: number;
  best: CourseBest[];
  last: number;
  mode: 'tour' | 'endless';
  endlessBest: number;
  endlessFar: number;
  tutorial: boolean;
}

const int = (v: unknown, lo: number, hi: number, d: number): number => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d;
};

export function cleanMeta(m: Partial<Meta>): Meta {
  const best: CourseBest[] = [];
  for (let i = 0; i < COURSE_COUNT; i++) {
    const b = m.best?.[i];
    best.push({ stars: int(b?.stars, 0, 3, 0), score: int(b?.score, 0, 1e9, 0) });
  }
  const unlocked = int(m.unlocked, 1, COURSE_COUNT + 1, 1);
  return {
    unlocked, best,
    last: int(m.last, 1, Math.min(unlocked, COURSE_COUNT), 1),
    mode: m.mode === 'endless' ? 'endless' : 'tour',
    endlessBest: int(m.endlessBest, 0, 1e9, 0),
    endlessFar: int(m.endlessFar, 0, 1e9, 0),
    tutorial: m.tutorial === true,
  };
}

export function loadMeta(): Meta { return cleanMeta(storage.get<Partial<Meta>>(KEY, {})); }
export function saveMeta(m: Meta): void { storage.set(KEY, m); }
export const totalStars = (m: Meta): number => m.best.reduce((s, b) => s + b.stars, 0);
