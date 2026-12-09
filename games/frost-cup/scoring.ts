// Events, marks, points and the rivals' form. Lower is better for the timed events (skating,
// bobsleigh, giant slalom), higher for the ski jump (distance and style points) and curling
// (stone points). Points work like a combined-events table: a fixed curve per event (capped, so a
// cup has a finite top score), plus a medal bonus and a bonus for beating the cup record.
import { t } from '@core';
import { num, secs } from './strings';

export const EVENTS = ['skate', 'jump', 'bob', 'slalom', 'curling'] as const;
export type EventId = (typeof EVENTS)[number];

export const lowerIsBetter = (e: EventId): boolean => e === 'skate' || e === 'bob' || e === 'slalom';

/** Cup records: beating one is worth RECORD_BONUS. */
export const RECORDS: Record<EventId, number> = { skate: 35.2, jump: 262, bob: 32.9, slalom: 36.4, curling: 51 };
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
      : e === 'bob' ? (58 - v) * 38
        : e === 'slalom' ? (62 - v) * 37
          : v * 20;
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

/**
 * The rivals' form: a mark between their best (strong = 0) and worst (1) day, per difficulty.
 * Normal is tuned so a good run wins gold and an average one a lower medal (bot.ts measures it).
 */
export const RIVAL_FORM: Record<EventId, { normal: [number, number]; easy: [number, number]; noise: number }> = {
  skate: { normal: [36.3, 39.8], easy: [39.0, 44.0], noise: 0.35 },
  jump: { normal: [248, 196], easy: [212, 160], noise: 6 },
  bob: { normal: [33.2, 35.8], easy: [34.6, 38.0], noise: 0.25 },
  slalom: { normal: [36.8, 40.6], easy: [38.8, 43.5], noise: 0.4 },
  curling: { normal: [46, 31], easy: [37, 22], noise: 2.5 },
};

export function rivalMark(e: EventId, weakness: number, easy: boolean, rand: () => number): number {
  const f = RIVAL_FORM[e];
  const [best, worst] = easy ? f.easy : f.normal;
  const v = best + (worst - best) * Math.max(0, Math.min(1, weakness)) + (rand() * 2 - 1) * f.noise;
  return roundMark(e, e === 'curling' ? Math.max(0, Math.min(60, v)) : v);
}
