// Couch Hop: what lasts in the browser (the core storage).
//   - Each room's best: its score and which teddies were ever found (shown on the home map).
//   - The first-time toasts already shown (each piece is taught once).
//   - The saved run: after every cleared room the run (its score, hearts, each room's best in the
//     run, the cleared rooms and the teddies found) is saved, so the next PLAY can pick it up
//     (CONTINUE) or start again (NEW RUN). Cleared when the run ends, won or lost.
import { storage } from '@core';
import { ROOM_COUNT } from './rooms';

const KEY = 'couch-hop:meta';
const RUN = 'couch-hop:run';

export interface RoomBest { score: number; teddies: number }
export interface Meta { best: RoomBest[]; learnt: string[]; runs: number }

export function loadMeta(): Meta {
  const m = storage.get<Partial<Meta>>(KEY, {});
  const best: RoomBest[] = [];
  for (let i = 0; i < ROOM_COUNT; i++) {
    const b = m.best?.[i];
    best.push({ score: Math.max(0, Math.floor(Number(b?.score) || 0)), teddies: Math.max(0, Math.min(7, Math.floor(Number(b?.teddies) || 0))) });
  }
  return {
    best,
    learnt: Array.isArray(m.learnt) ? m.learnt.filter((s) => typeof s === 'string').slice(0, 20) : [],
    runs: Math.max(0, Math.floor(Number(m.runs) || 0)),
  };
}
export function saveMeta(m: Meta): void { storage.set(KEY, m); }

/** Teddies found, from the bits (1, 2, 4). */
export const teddyBits = (b: number): number => (b & 1) + ((b >> 1) & 1) + ((b >> 2) & 1);

export interface RunSave {
  /** The room to play next (2..12). */
  next: number;
  score: number;
  hearts: number;
  /** Teddy bits found in this run, per room. */
  teddies: number[];
  /** RunScore's state. */
  best: [number, number][];
  done: number[];
}

/** The saved run, or null when there is none. */
export function loadRun(): RunSave | null {
  const s = storage.get<RunSave | null>(RUN, null);
  if (!s || !Number.isInteger(s.next) || s.next < 2 || s.next > ROOM_COUNT || !(s.score >= 0) || !(s.hearts >= 1)) return null;
  if (!Array.isArray(s.teddies) || !Array.isArray(s.best) || !Array.isArray(s.done)) return null;
  return s;
}
export function saveRun(s: RunSave): void { storage.set(RUN, s); }
export function clearRun(): void { storage.set(RUN, null); }
