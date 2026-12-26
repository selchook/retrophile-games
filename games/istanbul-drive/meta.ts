// Istanbul Drive: what lasts between days, in the core storage: the cars owned and their colours, the purse, the rank,
// the garage's choices and what the driver has already been told.
import { storage } from '@core';
import { CARS, CAR_IDS, type CarId } from './cars';
import type { Paint } from './carview';
import { RANKS } from './day';
import { GLOVES } from './hero';
import type { HeroId } from './heroes';
import { CAMS, type Cam } from './ride';

export const PAINTS: Record<CarId, Paint[]> = {
  leylak: [{ color: 0xcfc6ae, flake: 0 }, { color: 0x9a86b8, flake: 0 }, { color: 0x7fa3a0, flake: 0 }, { color: 0xb9502c, flake: 0 }, { color: 0x3f5b45, flake: 0 }],
  poyraz: [{ color: 0x7a1218, flake: 1 }, { color: 0x1c3f7c, flake: 1 }, { color: 0xb8bcc0, flake: 1 }, { color: 0x15161a, flake: 1 }, { color: 0xc8871c, flake: 1 }],
  mehtap: [{ color: 0x10131c, flake: 1 }, { color: 0x4a1420, flake: 1 }, { color: 0x9c9a94, flake: 1 }, { color: 0x1f3b3a, flake: 1 }, { color: 0xc9c2b2, flake: 1 }],
  lodos: [{ color: 0x2c4e3e, flake: 1 }, { color: 0xd9dad8, flake: 0 }, { color: 0x24344e, flake: 1 }, { color: 0x5b534b, flake: 1 }, { color: 0x8c2a20, flake: 1 }],
  kackar: [{ color: 0x8a5a2b, flake: 0 }, { color: 0x4f5b3a, flake: 0 }, { color: 0xc9b88a, flake: 0 }, { color: 0x3c5f78, flake: 0 }, { color: 0xa83324, flake: 0 }],
};
export const HOURS = [8.6, 13, 17.7, 21.5] as const;
export interface Meta { car: CarId; /** Who drives. */ who: HeroId; /** Which gloves (hero.ts). */ gloves: number; owned: CarId[]; paint: Record<CarId, number>; wallet: number; /** 0 … 3: which goal a day has. */ rank: number; days: number; won: number; jobs: number; km: number; best: number; cam: Cam; manual: boolean; /** Free drive: which hour, which sky. */ hour: number; rain: boolean; hints: string[] }

const KEY = 'istanbuldrive:meta', num = (v: unknown, a: number, b: number): number => Math.max(a, Math.min(b, Number(v) || 0)), whole = (v: unknown, a: number, b: number): number => Math.floor(num(v, a, b));
export function cleanMeta(m: Partial<Meta> | null): Meta {
  const q = m && typeof m === 'object' ? m : {}, owned = CAR_IDS.filter((id) => !CARS[id].price || (Array.isArray(q.owned) && q.owned.includes(id))), paint = {} as Record<CarId, number>; for (const id of CAR_IDS) paint[id] = whole((q.paint as Record<string, unknown> | undefined)?.[id], 0, PAINTS[id].length - 1);
  return { car: CAR_IDS.includes(q.car as CarId) ? (q.car as CarId) : 'leylak', who: q.who === 'ada' ? 'ada' : 'deniz', gloves: whole(q.gloves, 0, GLOVES.length - 1), owned, paint, wallet: whole(q.wallet, 0, 1e7), rank: whole(q.rank, 0, RANKS.length - 1), days: whole(q.days, 0, 1e5), won: whole(q.won, 0, 1e5), jobs: whole(q.jobs, 0, 1e6), km: num(q.km, 0, 1e7), best: whole(q.best, 0, 1e6), cam: CAMS.includes(q.cam as Cam) ? (q.cam as Cam) : 'chase', manual: !!q.manual, hour: whole(q.hour, 0, HOURS.length - 1), rain: !!q.rain, hints: Array.isArray(q.hints) ? q.hints.filter((h) => typeof h === 'string').slice(0, 40) : [] };
}
export const loadMeta = (): Meta => cleanMeta(storage.get<Partial<Meta>>(KEY, {}));
export const saveMeta = (m: Meta): void => storage.set(KEY, m);
export const paintOf = (m: Meta, id: CarId = m.car): Paint => PAINTS[id][m.paint[id]];
