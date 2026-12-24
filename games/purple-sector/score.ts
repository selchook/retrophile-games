// Purple Sector: the points of each mode (pure; the result screens list them line by line).
import { FACTS, purpleTime, type CircuitId } from './circuits';
import { FIELD, POINTS, clamp } from './defs';

/** Longer races are worth more. */
export const LAP_FACTOR: Record<number, number> = { 3: 1, 5: 1.3, 8: 1.6 };
export interface RaceScore { place: number; gain: number; clean: number; pace: number; total: number }
/** The most a race against the fastest rivals is worth (adapt.ts `worth`). */
export const WORTH_MAX = 1.35;
/** A quick race: the place (times what these rivals are worth), the places gained from the grid, a clean race and the best lap's pace. */
export function raceScore(o: { place: number; start: number; laps: number; clean: boolean; best: number; ideal: number; worth?: number; /** Out of the race: only the pace counts. */ out?: boolean }): RaceScore {
  const place = o.out ? 0 : Math.round(POINTS[o.place - 1] * 10 * (LAP_FACTOR[o.laps] ?? 1) * (o.worth ?? 1)) * 10, gain = o.out ? 0 : Math.max(0, o.start - o.place) * 50, clean = o.clean && !o.out ? 300 : 0;
  const pace = isFinite(o.best) && o.best > 0 ? Math.round((1000 * clamp((1.2 - o.best / o.ideal) / 0.2, 0, 1)) / 10) * 10 : 0;
  return { place, gain, clean, pace, total: place + gain + clean + pace };
}
export const RACE_MAX = POINTS[0] * 100 * LAP_FACTOR[8] * WORTH_MAX + (FIELD - 1) * 50 + 300 + 1000;
/** Hot laps: 10 000 for the ideal lap, fewer for a slower one. */
export const trialScore = (id: CircuitId, best: number): number => (best > 0 && isFinite(best) ? Math.round((10000 * FACTS[id].ideal) / Math.max(best, FACTS[id].ideal * 0.97)) : 0);
export const beatPurple = (id: CircuitId, best: number): boolean => best > 0 && best < purpleTime(id);
