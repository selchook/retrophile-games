// Purple Sector: Adaptive. The rivals' pace follows the player from race to race, never during one, and
// nothing else changes: the car, the damage and the lap times are the same for everybody. The core keeps
// one number, the player's skill -1..1 (0: the designed pace); this file turns it into a pace, learns
// from a finished race and says what the race is worth. Pure: balance.ts plays it with bots.
import { TUNING, clamp, lerp, type Tune } from './defs';

const LOW = { best: 0.7, tail: 0.53, slips: 0.4 }, HIGH = { best: 0.968, tail: 0.858, slips: 0.12 };
/** The rivals for a player of this skill. */
export function tuneFor(skill: number): Tune {
  const n = TUNING.normal, far = skill < 0 ? LOW : HIGH, k = Math.abs(clamp(skill, -1, 1));
  return { ...n, best: lerp(n.best, far.best, k), tail: lerp(n.tail, far.tail, k), slips: lerp(n.slips, far.slips, k) };
}
/** Faster rivals: more points for the same place (0.7 to 1.35 times). */
export const worth = (skill: number): number => { const s = clamp(skill, -1, 1); return Math.round((1 + s * (s < 0 ? 0.3 : 0.35)) * 100) / 100; };
/** An online race: its rivals keep one pace (TUNING.online), a little under the designed one. */
export const DUEL_WORTH = 0.95;
/** The pace as the screens show it, 1..10. */
export const paceMark = (skill: number): number => Math.round(lerp(1, 10, (clamp(skill, -1, 1) + 1) / 2));

export interface RaceRead { /** 1..12. */ place: number; cars: number; /** Went out (or was stopped by) a crash: the place says little. */ out: boolean; /** The player's best lap, and the rivals' best laps. */ best: number; rivals: number[] }
/** How a race moves the skill: a place near the front keeps it, and the pace of the best lap counts beside the place. */
export function learn(r: RaceRead): number {
  const laps = r.rivals.filter((t) => isFinite(t) && t > 0).sort((a, b) => a - b), mine = isFinite(r.best) && r.best > 0;
  // where the best lap stands among theirs: 1 faster than all, -1 slower than all, and how far off
  let pace = 0; if (mine && laps.length) { const beaten = laps.filter((t) => t > r.best).length / laps.length, mid = laps[Math.floor(laps.length / 2)]; pace = clamp((beaten - 0.62) * 1.1 + clamp((mid / r.best - 1) * 6, -0.6, 0.6), -1, 1); }
  if (r.out) return clamp(pace * 0.08, -0.06, 0.06);
  const at = (r.place - 1) / (r.cars - 1), place = at < 0.27 ? (0.27 - at) / 0.27 : (0.27 - at) / 0.73;
  return clamp(place * 0.17 + pace * 0.12, -0.26, 0.24);
}
