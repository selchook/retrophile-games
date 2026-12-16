// What lasts between sessions (stars and best points per island, in the core storage) and the
// score rules. The score is the campaign total: the sum of the best points of every island, so
// it only rises, a replay raises only that island's best, and it is finite (CAMPAIGN_MAX).
import { storage } from '@core';

const KEY = 'paradox-isles:progress';

export interface Progress {
  /** Best stars (0 = not cleared) per island. */
  stars: number[];
  /** Best points per island (0 = not cleared). */
  points: number[];
}

/** The most one island can give: a clear, every gem, par without a hint. */
export const levelMax = (index: number, gems = 2): number => 400 + 50 * index + 150 * gems + 400;

/**
 * A fair floor for an island cleared before points were saved (saves from 1.0): what its stars
 * prove. 1 star: the clear; 2 stars: the clear and both gems; 3 stars: full marks (both gems,
 * par and no hint). A replay that beats it raises it as usual.
 */
export function pointsFromStars(index: number, stars: number, gems = 2): number {
  if (stars <= 0) return 0;
  if (stars >= 3) return levelMax(index, gems);
  return 400 + 50 * index + (stars >= 2 ? 150 * gems : 0);
}

export function loadProgress(count: number, gemsOf: (i: number) => number = () => 2): Progress {
  const p = storage.get<Partial<Progress>>(KEY, { stars: [], points: [] });
  const stars = Array.from({ length: count }, (_, i) => Math.max(0, Math.min(3, Math.floor(Number(p.stars?.[i]) || 0))));
  const points = Array.from({ length: count }, (_, i) => {
    const saved = Math.max(0, Math.min(levelMax(i, gemsOf(i)), Math.floor(Number(p.points?.[i]) || 0)));
    return stars[i] > 0 ? Math.max(saved, pointsFromStars(i, stars[i], gemsOf(i))) : saved;
  });
  return { stars, points };
}

export function saveProgress(p: Progress): void {
  storage.set(KEY, p);
}

/** The campaign total: every island at its best. */
export const campaignTotal = (p: Progress): number => p.points.reduce((a, b) => a + b, 0);

/** An island is open when it is the first or the one before it was cleared. */
export const unlocked = (p: Progress, i: number): boolean => i === 0 || p.stars[i - 1] > 0;

/** Points for one clear (see GDD "Scoring"): finite, at most levelMax(index). */
export function levelPoints(index: number, gems: number, moves: number, par: number, hinted: boolean): { clear: number; gems: number; moves: number; total: number } {
  const clear = 400 + 50 * index;
  const g = 150 * gems;
  let m = Math.round(400 * Math.min(1, par / Math.max(1, moves)));
  if (hinted) m = Math.round(m / 2);
  return { clear, gems: g, moves: m, total: clear + g + m };
}

/** Stars: 1 for the clear, 2 with every gem, 3 with every gem within par and no hint. */
export function levelStars(allGems: boolean, moves: number, par: number, hinted: boolean): number {
  return 1 + (allGems ? 1 : 0) + (allGems && moves <= par && !hinted ? 1 : 0);
}

/** Records a clear: raises the island's best; returns how much the campaign total grows. */
export function recordClear(p: Progress, index: number, points: number, stars: number): number {
  p.stars[index] = Math.max(p.stars[index], stars);
  const gain = Math.max(0, points - p.points[index]);
  p.points[index] += gain;
  return gain;
}
