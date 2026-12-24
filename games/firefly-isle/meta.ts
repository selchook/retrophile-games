// Firefly Isle: what lasts in the browser (the core storage): the journey in progress, one per
// difficulty (saved at every camp, stone, task, chest and dawn and every few steps on firm ground;
// PLAY offers CONTINUE or NEW RUN; cleared when the journey ends, won or lost), and the
// first-time messages already read.
import { storage } from '@core';
import type { Save } from './sim';

const KEY = 'firefly-isle:meta';
const RUN = 'firefly-isle:run';
const slot = (easy: boolean): string => (easy ? RUN + ':easy' : RUN);

export interface Meta { learnt: string[]; story: boolean }
export function loadMeta(): Meta {
  const m = storage.get<Partial<Meta>>(KEY, {});
  return { learnt: Array.isArray(m.learnt) ? m.learnt.filter((s) => typeof s === 'string').slice(0, 40) : [], story: m.story === true };
}
export const saveMeta = (m: Meta): void => { storage.set(KEY, m); };

const nums = (a: unknown): boolean => Array.isArray(a) && a.every((n) => typeof n === 'number' && Number.isFinite(n));
export function loadRun(easy: boolean): Save | null {
  const s = storage.get<Save | null>(slot(easy), null);
  if (!s || s.v !== 1 || s.easy !== easy) return null;
  if (![s.time, s.hearts, s.maxHearts, s.bonus, s.spent, s.camp, s.x, s.y, s.z].every((n) => Number.isFinite(n)) || s.hearts < 1) return null;
  if (![s.flies, s.stones, s.acorns, s.chests, s.friends, s.regions, s.tasks, s.items, s.canoes, s.horses].every(nums) || !Array.isArray(s.said)) return null;
  return s;
}
export const saveRun = (s: Save): void => { storage.set(slot(s.easy), s); };
export const clearRun = (easy: boolean): void => { storage.set(slot(easy), null); };
