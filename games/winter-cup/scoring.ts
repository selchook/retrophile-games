// Events, marks, points and the rivals' form. Lower is better for the timed events (skating, the
// two bobsleigh runs together, the two giant-slalom runs together, the biathlon's race time with
// its penalty loops), higher for the ski jump (both jumps' distance and style points). Points work
// like a combined-events table: a fixed curve per event (capped, so a cup has a finite top score),
// plus a medal bonus and a bonus for beating the cup record.
import { t } from '@core';
import { num, secs } from './strings';

export const EVENTS = ['skate', 'jump', 'bob', 'slalom', 'biathlon'] as const;
export type EventId = (typeof EVENTS)[number];

export const lowerIsBetter = (e: EventId): boolean => e !== 'jump';

/** Cup records: beating one is worth RECORD_BONUS. */
export const RECORDS: Record<EventId, number> = { skate: 35.2, jump: 265, bob: 69.0, slalom: 66.9, biathlon: 76.0 };
export const RECORD_BONUS = 150;
export const MEDAL_BONUS = [200, 120, 60, 0];
/** The most points one mark can earn (the curve is capped here). */
export const MAX_POINTS = 1200;

/** The cup's highest possible total: every event at the cap, gold and a record. */
export const MAX_TOTAL = EVENTS.length * (MAX_POINTS + MEDAL_BONUS[0] + RECORD_BONUS);

/** A missing mark (disqualified, a fall with no score, a peer who never finished). */
export const NO_MARK = NaN;

export function basePoints(e: EventId, v: number): number {
  if (Number.isNaN(v)) return 0;
  const p = e === 'skate' ? (60 - v) * 42
    : e === 'jump' ? v * 3.9
      : e === 'bob' ? (119 - v) * 19
        : e === 'slalom' ? (118 - v) * 18.5
          : (155 - v) * 13.4;
  return Math.max(0, Math.min(MAX_POINTS, Math.round(p)));
}

export function beatsRecord(e: EventId, v: number): boolean {
  if (Number.isNaN(v)) return false;
  return lowerIsBetter(e) ? v < RECORDS[e] : v > RECORDS[e];
}

/**
 * Places (0 = first) for the marks. `prio[i]` breaks ties (lower first): solo the player first;
 * online the seats in the same order on both screens.
 */
export function ranking(e: EventId, marks: number[], prio: number[]): number[] {
  const order = marks.map((_, i) => i).sort((a, b) => {
    const va = marks[a], vb = marks[b];
    const na = Number.isNaN(va), nb = Number.isNaN(vb);
    if (na !== nb) return na ? 1 : -1;
    if ((na && nb) || va === vb) return prio[a] - prio[b];
    return lowerIsBetter(e) ? va - vb : vb - va;
  });
  const place: number[] = [];
  order.forEach((idx, p) => (place[idx] = p));
  return place;
}

/**
 * Run 1's share of a two-run total for the timed two-run events (a clean bot run on each chute and
 * course, tune.ts): the rivals' totals are split into their two runs by it, with a small
 * difference per rival, so every screen shows the same run times.
 */
const RUN1_SHARE: Partial<Record<EventId, number>> = { bob: 0.475, slalom: 0.516 };

export function splitRuns(e: EventId, total: number, who: number): [number, number] {
  if (!Number.isFinite(total)) return [NaN, NaN];
  const share = (RUN1_SHARE[e] ?? 0.5) + (((who * 37) % 7) - 3) * 0.0015;
  const r1 = Math.round(total * share * 100) / 100;
  return [r1, Math.round((total - r1) * 100) / 100];
}

/** Rounds a mark the way it is shown and sent (both screens must hold the same number). */
export function roundMark(e: EventId, v: number): number {
  if (!Number.isFinite(v)) return NaN;
  return lowerIsBetter(e) ? Math.round(v * 100) / 100 : Math.round(v * 10) / 10;
}

export function markText(e: EventId, v: number): string {
  if (Number.isNaN(v)) return e === 'jump' ? t('fell') : t('dnf');
  if (lowerIsBetter(e)) return secs(v);
  return t('pts', { n: num(v, 1) });
}

/** The results board's small line under a mark (the biathlon: the hits out of ten), from its extra. */
export function noteOf(e: EventId, extra: number[] | undefined): string | undefined {
  if (e !== 'biathlon' || !extra) return undefined;
  return t('hitsN', { n: 10 - extra.reduce((a, b) => a + b, 0) });
}

/**
 * The rivals' misses in the biathlon (prone, standing), the same on every screen: the weaker the
 * rival, the more they miss (standing more than prone).
 */
export function rivalMisses(weakness: number, easy: boolean, rand: () => number): number[] {
  const w = Math.max(0, Math.min(1, weakness));
  const p = [0.06 + 0.12 * w, 0.12 + 0.18 * w].map((v) => v * (easy ? 1.3 : 1));
  return p.map((q) => [0, 1, 2, 3, 4].filter(() => rand() < q).length);
}

/**
 * The rivals' form: a mark between their best (strong = 0) and worst (1) day, per difficulty.
 * Normal is tuned so a good run wins gold and an average one a lower medal (bot.ts measures it).
 */
export const RIVAL_FORM: Record<EventId, { normal: [number, number]; easy: [number, number]; noise: number }> = {
  skate: { normal: [36.3, 39.8], easy: [39.0, 44.0], noise: 0.35 },
  jump: { normal: [250, 198], easy: [214, 162], noise: 6 },
  bob: { normal: [69.9, 75.0], easy: [72.5, 79.0], noise: 0.45 },
  slalom: { normal: [67.8, 75.4], easy: [70.6, 80.0], noise: 0.7 },
  biathlon: { normal: [79.5, 92], easy: [86, 101], noise: 1.2 },
};

export function rivalMark(e: EventId, weakness: number, easy: boolean, rand: () => number): number {
  const f = RIVAL_FORM[e];
  const [best, worst] = easy ? f.easy : f.normal;
  const v = best + (worst - best) * Math.max(0, Math.min(1, weakness)) + (rand() * 2 - 1) * f.noise;
  return roundMark(e, v);
}
