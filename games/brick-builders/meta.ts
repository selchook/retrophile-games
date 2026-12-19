// Brick Builders: what lasts in the browser (the core storage).
//   - The races unlocked (winning race n opens race n + 1), each race's best stars and score.
//   - The purse of studs, the crew hired and the hero chosen, the workshop's ranks.
//   - The first-time hints already shown (each is taught once).
// The player's platform character is a free starter (adventurer → Scout Max, explorer → Jack,
// rookie → Kerem, soldier → Officer Ray, zombie → Mr. Green) and is the hero until another is chosen.
import { storage, playerCharacter, type CharacterId } from '@core';
import { LETTERS, UPGRADE_IDS, noRanks, type Ranks } from './defs';
import { LEVEL_COUNT } from './levels';

const KEY = 'brick-builders:meta';

/** The platform's five characters as their blocky builder. */
export const STARTER: Record<CharacterId, string> = { adventurer: 'm', explorer: 'k', rookie: 'c', soldier: 'j', zombie: 'l' };
export const starter = (): string => STARTER[playerCharacter()] ?? 'm';

export interface Meta {
  unlocked: number;
  stars: number[];
  best: number[];
  purse: number;
  owned: string[];
  hero: string;
  ranks: Ranks;
  learnt: string[];
  runs: number;
}

const int = (v: unknown, lo: number, hi: number): number => Math.max(lo, Math.min(hi, Math.floor(Number(v) || 0)));

export function loadMeta(): Meta {
  const m = storage.get<Partial<Meta>>(KEY, {});
  const st = starter();
  const owned = Array.isArray(m.owned) ? m.owned.filter((l) => LETTERS.includes(l)) : [];
  if (!owned.includes(st)) owned.push(st);
  const ranks = noRanks();
  for (const id of UPGRADE_IDS) ranks[id] = int(m.ranks?.[id], 0, 3);
  const hero = typeof m.hero === 'string' && owned.includes(m.hero) ? m.hero : st;
  return {
    unlocked: int(m.unlocked ?? 1, 1, LEVEL_COUNT),
    stars: Array.from({ length: LEVEL_COUNT }, (_, i) => int(m.stars?.[i], 0, 3)),
    best: Array.from({ length: LEVEL_COUNT }, (_, i) => int(m.best?.[i], 0, 1e7)),
    purse: int(m.purse, 0, 1e7),
    owned,
    hero,
    ranks,
    learnt: Array.isArray(m.learnt) ? m.learnt.filter((s) => typeof s === 'string').slice(0, 40) : [],
    runs: int(m.runs, 0, 1e7),
  };
}
export function saveMeta(m: Meta): void { storage.set(KEY, m); }

/** The rivals for a race: three of the others, the same ones for a level each time (the hero's pick aside). */
export function rivalsFor(level: number, hero: string, count: number): string[] {
  const pool = LETTERS.filter((l) => l !== hero);
  const out: string[] = [];
  let s = level * 7 + 3;
  while (out.length < count) {
    s = (s * 1103515245 + 12345) % 2147483648;
    const l = pool[s % pool.length];
    if (!out.includes(l)) out.push(l);
  }
  return out;
}
