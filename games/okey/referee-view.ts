// What the platform's Okey referee sends (protocol 2.10, GHA_REFEREE_STATE): the public view of
// the table and this player's own rack. The shapes mirror `OkeyPublicView` / `OkeyRackView` in
// the platform's packages/shared/src/okey/referee.ts; everything is checked before the game uses
// it, so a malformed state reads as none.
import type { WinKind } from './logic';

export type RefPhase = 'draw' | 'discard' | 'over' | 'done';

/** One move in the hand's public log; a draw from the centre pile has no tile. `auto`: the referee played it. */
export interface RefEntry { s: number; a: 'draw' | 'take' | 'discard' | 'finish'; id?: number; auto?: 1 }

export interface RefWin { seat: number; kind: WinKind; withOkey: boolean; last: number; rack: number[]; points: number }

export interface RefView {
  hand: number;
  handsPerMatch: number;
  dealer: number;
  turn: number;
  phase: RefPhase;
  indicator: number;
  okey: { color: number; num: number };
  discards: number[][];
  /** Tiles left in the centre pile. */
  pile: number;
  /** Tiles in each rack. */
  racks: number[];
  scores: number[];
  log: RefEntry[];
  /** When the current turn began (the server's clock, ms). */
  turnStartedAt: number;
  turnMs: number;
  away: boolean[];
  win: RefWin | null;
}

export interface RefRack { hand: number; rack: number[] }

const PHASES: readonly RefPhase[] = ['draw', 'discard', 'over', 'done'];
const ACTS: readonly RefEntry['a'][] = ['draw', 'take', 'discard', 'finish'];
const int = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);
const seat = (x: unknown): x is number => int(x) && x >= 0 && x < 4;
const tile = (x: unknown): x is number => int(x) && x >= 0 && x <= 105;
const tiles = (x: unknown): x is number[] => Array.isArray(x) && x.every(tile);
const four = <T>(x: unknown, ok: (y: unknown) => y is T): x is T[] => Array.isArray(x) && x.length === 4 && x.every(ok);

function readEntry(raw: unknown): RefEntry | null {
  const e = raw as Partial<RefEntry> | null;
  if (!e || typeof e !== 'object' || !seat(e.s) || !ACTS.includes(e.a as RefEntry['a'])) return null;
  const out: RefEntry = { s: e.s, a: e.a as RefEntry['a'] };
  if (e.a === 'draw') {
    if (e.id !== undefined) return null;
  } else if (!tile(e.id)) return null;
  else out.id = e.id;
  if (e.auto === 1) out.auto = 1;
  return out;
}

function readWin(raw: unknown): RefWin | null | undefined {
  if (raw === null) return null;
  const w = raw as Partial<RefWin> | undefined;
  if (!w || typeof w !== 'object' || !seat(w.seat) || (w.kind !== 'normal' && w.kind !== 'pairs')) return undefined;
  if (typeof w.withOkey !== 'boolean' || !tile(w.last) || !tiles(w.rack) || !int(w.points)) return undefined;
  return { seat: w.seat, kind: w.kind, withOkey: w.withOkey, last: w.last, rack: [...w.rack], points: w.points };
}

/** The referee's public view, or null when there is no match yet or the view is malformed. */
export function readView(raw: unknown): RefView | null {
  if (!raw || typeof raw !== 'object') return null;
  const v = raw as Record<string, unknown>;
  const okey = v.okey as { color?: unknown; num?: unknown } | null;
  if (v.v !== 1 || !int(v.hand) || v.hand < 0 || !int(v.handsPerMatch) || v.handsPerMatch < 1 || !seat(v.dealer) || !seat(v.turn)) return null;
  if (!PHASES.includes(v.phase as RefPhase) || !tile(v.indicator) || !okey || !int(okey.color) || !int(okey.num)) return null;
  if (!four(v.discards, tiles) || !int(v.pile) || v.pile < 0 || !four(v.racks, int) || !four(v.scores, int) || !Array.isArray(v.log)) return null;
  if (typeof v.turnStartedAt !== 'number' || !Number.isFinite(v.turnStartedAt) || !int(v.turnMs) || v.turnMs <= 0) return null;
  const log = v.log.map(readEntry);
  if (log.some((e) => !e)) return null;
  const win = readWin(v.win);
  if (win === undefined) return null;
  const away = four(v.away, (x): x is boolean => typeof x === 'boolean') ? [...v.away] : [false, false, false, false];
  return {
    hand: v.hand, handsPerMatch: v.handsPerMatch, dealer: v.dealer, turn: v.turn, phase: v.phase as RefPhase,
    indicator: v.indicator, okey: { color: okey.color as number, num: okey.num as number },
    discards: v.discards.map((d) => [...d]), pile: v.pile, racks: [...v.racks], scores: [...v.scores],
    log: log as RefEntry[], turnStartedAt: v.turnStartedAt, turnMs: v.turnMs, away, win,
  };
}

/** This player's rack, or null. */
export function readRack(raw: unknown): RefRack | null {
  const r = raw as Partial<RefRack> | null;
  if (!r || typeof r !== 'object' || !int(r.hand) || !tiles(r.rack)) return null;
  return { hand: r.hand, rack: [...r.rack] };
}

/** The same move in the log (who, what, which tile). */
export function sameEntry(a: { s: number; a: string; id?: number }, b: RefEntry): boolean {
  return a.s === b.s && a.a === b.a && (a.id ?? -1) === (b.id ?? -1);
}

/** Refusals that mean the connection or the platform failed (worth telling the player). */
export const NETWORK_REASONS = new Set([
  'no-answer', 'unavailable', 'deadline-exceeded', 'internal', 'failed', 'unknown', 'resource-exhausted', 'rate-limited', 'cancelled',
]);
