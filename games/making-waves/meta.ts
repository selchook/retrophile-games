// Making Waves: what lasts between regattas, in the core storage: the best place in each harbour, the
// medals won, the boat last chosen, the records and the hints already shown.
import { storage } from '@core';
import { BOATS, EVENTS, HARBOURS, boatDef, clamp, type BoatDef, type BoatId, type EventKind, type HarbourId } from './defs';

const KEY = 'makingwaves:meta';

export interface Meta {
  /** Best final place of a regatta per harbour (0: none yet). */
  place: Record<HarbourId, number>;
  medals: number;
  boat: BoatId;
  last: HarbourId;
  /** Best time (score for the wakeboard) per harbour and event (0: none). */
  rec: Record<HarbourId, Record<EventKind, number>>;
  hints: string[];
}

const num = (v: unknown, a: number, b: number): number => clamp(Number(v) || 0, a, b);

export function cleanMeta(m: Partial<Meta>): Meta {
  const place = {} as Meta['place'], rec = {} as Meta['rec'];
  for (const h of HARBOURS) {
    place[h.id] = Math.floor(num(m.place?.[h.id], 0, 6));
    rec[h.id] = {} as Record<EventKind, number>;
    for (const e of EVENTS) rec[h.id][e] = num(m.rec?.[h.id]?.[e], 0, 1e6);
  }
  const out: Meta = { place, rec, medals: Math.floor(num(m.medals, 0, 1e5)), boat: boatDef(String(m.boat)).id, last: 'sunny', hints: Array.isArray(m.hints) ? m.hints.filter((h) => typeof h === 'string').slice(0, 40) : [] };
  if (!hasBoat(out, boatDef(out.boat))) out.boat = BOATS[0].id;
  if (HARBOURS.some((h) => h.id === m.last) && isOpen(out, m.last!)) out.last = m.last!;
  return out;
}

export function loadMeta(): Meta { return cleanMeta(storage.get<Partial<Meta>>(KEY, {})); }
export function saveMeta(m: Meta): void { storage.set(KEY, m); }

/** A harbour is open once the one before it was finished on the podium. */
export function isOpen(m: Meta, id: HarbourId): boolean {
  const i = HARBOURS.findIndex((h) => h.id === id);
  if (i <= 0) return true;
  const p = m.place[HARBOURS[i - 1].id];
  return p > 0 && p <= 3;
}
export const hasBoat = (m: Meta, b: BoatDef): boolean => m.medals >= b.medals;
