// What lasts between sessions (stars per island, in the core storage) and the run's score rules.
import { storage } from '@core';

const KEY = 'paradox-isles:progress';

export interface Progress {
  /** Best stars (0 = not cleared) per island. */
  stars: number[];
}

export function loadProgress(count: number): Progress {
  const p = storage.get<Progress>(KEY, { stars: [] });
  const stars = Array.from({ length: count }, (_, i) => Math.max(0, Math.min(3, Math.floor(Number(p.stars?.[i]) || 0))));
  return { stars };
}

export function saveProgress(p: Progress): void {
  storage.set(KEY, p);
}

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

/**
 * A run's score is earned once: within one run each island counts once, at the player's best
 * result for it, so a replay adds only what beats that best.
 */
export class RunScore {
  private best = new Map<number, number>();
  reset(): void { this.best.clear(); }
  /** Records a clear; returns how much the run's score grows. */
  add(level: number, points: number): number {
    const prev = this.best.get(level) ?? 0;
    if (points <= prev) return 0;
    this.best.set(level, points);
    return points - prev;
  }
  had(level: number): boolean { return this.best.has(level); }
  get total(): number { let s = 0; for (const v of this.best.values()) s += v; return s; }
}
