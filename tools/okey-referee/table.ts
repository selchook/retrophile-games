// A stand-in for the platform's Okey referee callable (`tableAct` in selchook/retrophile
// firebase/functions/src/table-referee.ts) for the studio's referee bench
// (scripts/referee-harness.mjs). Never shipped: esbuild bundles it into the bench's host page.
//
// `refereeStep` and `botRand` follow the callable line by line (the pure part it runs inside its
// database transaction); the engine is referee.ts, a verbatim copy of the platform's. What the
// database did is kept in memory: the stored state, `rev` (one more on every change, the same for
// the view and every rack) and the views as JSON round trips. Table checks (seated, host, a
// playing Okey table) are the bench's: it only lets seated pages act and only the host start.
import {
  OKEY_SEATS,
  applyOkeyMove,
  newOkeyMatch,
  nextOkeyHand,
  okeyPublicView,
  okeyRackView,
  playOkeyBots,
  setOkeyAway,
  timeoutOkeyTurn,
  type OkeyMove,
  type OkeyResult,
  type OkeyState,
} from './referee';
import { rng } from './rules';

export type TableActInput =
  | { act: 'start' }
  | { act: 'move'; move: OkeyMove }
  | { act: 'timeout' }
  | { act: 'next'; hand: number };

export type RefereeSeat = { present: boolean; bot: boolean };

const MAX_TILE_ID = 105;
const MAX_HANDS = 11;

/** The callable's input check (`readTableActInput`), without the table code. */
export function readInput(v: Record<string, unknown>): TableActInput | string {
  switch (v.act) {
    case 'start':
    case 'timeout':
      return { act: v.act };
    case 'move': {
      const m = (typeof v.move === 'object' && v.move !== null ? v.move : {}) as Record<string, unknown>;
      if (m.a === 'draw' || m.a === 'take') return { act: 'move', move: { a: m.a } };
      if ((m.a === 'discard' || m.a === 'finish') && Number.isInteger(m.id) && (m.id as number) >= 0 && (m.id as number) <= MAX_TILE_ID) {
        return { act: 'move', move: { a: m.a, id: m.id as number } };
      }
      return 'invalid-argument';
    }
    case 'next':
      if (!Number.isInteger(v.hand) || (v.hand as number) < 0 || (v.hand as number) >= MAX_HANDS) return 'invalid-argument';
      return { act: 'next', hand: v.hand as number };
    default:
      return 'invalid-argument';
  }
}

function botRand(s: OkeyState): () => number {
  return rng((s.seed ^ Math.imul(s.log.length + 1, 0x9e3779b1) ^ Math.imul(s.hand + 1, 0x85ebca6b)) >>> 0);
}

const playBots = (s: OkeyState, now: number) => playOkeyBots(s, now, botRand(s));

function syncAway(s: OkeyState, seats: RefereeSeat[], callerSeat: number) {
  for (let seat = 0; seat < OKEY_SEATS; seat++) {
    if (s.bots[seat]) continue;
    setOkeyAway(s, seat, !(seat === callerSeat || seats[seat]!.present));
  }
}

export type Ctx = { callerSeat: number; seats: RefereeSeat[]; hands: number; turnSeconds: number; seed: number; now: number };

/** The callable's `refereeStep`: one act against the stored match. */
export function refereeStep(current: OkeyState | null, input: TableActInput, ctx: Ctx) {
  if (!current || (input.act === 'start' && current.phase === 'done')) {
    if (input.act !== 'start') return { state: null, changed: false, refusal: 'no-match' as string | null };
    const s = newOkeyMatch({ seed: ctx.seed, bots: ctx.seats.map((x) => x.bot), handsPerMatch: ctx.hands, turnSeconds: ctx.turnSeconds, now: ctx.now });
    syncAway(s, ctx.seats, ctx.callerSeat);
    playBots(s, ctx.now);
    return { state: s, changed: true, refusal: null as string | null };
  }
  const before = JSON.stringify(current);
  let s = JSON.parse(before) as OkeyState;
  syncAway(s, ctx.seats, ctx.callerSeat);
  const turnBefore = `${s.hand}/${s.log.length}/${s.phase}`;
  playBots(s, ctx.now);
  const synced = JSON.stringify(s);
  const progressed = `${s.hand}/${s.log.length}/${s.phase}` !== turnBefore;
  let result: OkeyResult = { ok: true };
  switch (input.act) {
    case 'start':
      break;
    case 'move':
      result = applyOkeyMove(s, ctx.callerSeat, input.move, ctx.now);
      if (result.ok) playBots(s, ctx.now);
      break;
    case 'timeout':
      if (!progressed) result = timeoutOkeyTurn(s, ctx.now, botRand(s));
      break;
    case 'next':
      if (input.hand > s.hand) result = { ok: false, reason: 'hand-not-over' };
      else if (input.hand === s.hand && s.phase !== 'done') {
        result = nextOkeyHand(s, ctx.now);
        if (result.ok) playBots(s, ctx.now);
      }
      break;
  }
  if (!result.ok) s = JSON.parse(synced) as OkeyState;
  const after = JSON.stringify(s);
  return { state: s, changed: after !== before, refusal: result.ok ? null : (result.reason as string) };
}

/** One table's referee node in memory: the state, its revision and the views. */
export function createTable(o: { bots: boolean[]; hands: number; turnSeconds: number; hostSeat: number }) {
  let state: OkeyState | null = null;
  let rev = 0;
  return {
    get rev() { return rev; },
    get state() { return state; },
    /** An act from `seat`; `present[i]`: seat i's page is at the table. */
    act(seat: number, raw: Record<string, unknown>, present: boolean[], now: number): { ok: boolean; reason?: string; rev: number; changed: boolean } {
      const input = readInput(raw);
      if (typeof input === 'string') return { ok: false, reason: input, rev, changed: false };
      if (input.act === 'start' && seat !== o.hostSeat) return { ok: false, reason: 'not-host', rev, changed: false };
      const ctx: Ctx = {
        callerSeat: seat,
        seats: o.bots.map((bot, i) => ({ bot, present: !!present[i] })),
        hands: o.hands,
        turnSeconds: o.turnSeconds,
        seed: Math.floor(Math.random() * 0x1_0000_0000),
        now,
      };
      const step = refereeStep(state, input, ctx);
      if (step.changed && step.state) {
        state = step.state;
        rev++;
      }
      return step.refusal ? { ok: false, reason: step.refusal, rev, changed: step.changed } : { ok: true, rev, changed: step.changed };
    },
    setHost(seat: number) { o.hostSeat = seat; },
    /** The public view as the database hands it out (JSON round trip), or null. */
    view() { return state ? JSON.parse(JSON.stringify(okeyPublicView(state))) : null; },
    rack(seat: number) { return state ? JSON.parse(JSON.stringify(okeyRackView(state, seat))) : null; },
  };
}
