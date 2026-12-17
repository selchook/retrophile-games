// Crater Colony: the autopilot. A greedy planner over the hand: every card on every legal cell,
// scored by the rating it gains now plus a little for what it brings later (a landing pad's
// cards, a monorail's reach, a rover opening rich ground, keeping room to build). The menu's
// backdrop, the store art and the balance check (balance.ts) use it; `random` plays a random
// card on a random legal cell (the "no plan" player of the balance check).
import { Colony, N4 } from './rules';
import type { CardId } from './defs';

export interface Move { slot: number; i: number; card: CardId; value: number }

export function bestMove(s: Colony): Move | null {
  let best: Move | null = null;
  const seen = new Set<CardId>();
  s.hand.forEach((card, slot) => {
    if (seen.has(card)) return;
    seen.add(card);
    for (const i of s.legalCells(card)) {
      const p = s.preview(card, i);
      if (!p) continue;
      let v = p.gain;
      if (card === 'pad') v += p.cards * 2.2;
      if (card === 'rail') v += reachValue(s, i);
      if (card === 'rover') v += roverValue(s, i);
      // keep some bonus ground for the modules that want it
      const g = s.cells[i].g;
      if (g === 'crystal' && card !== 'drill') v -= 1.5;
      if (g === 'ice' && card !== 'green') v -= 1;
      // a small pull towards open ground (room to keep building)
      v += 0.08 * openAround(s, i);
      if (!best || v > best.value + 1e-9) best = { slot, i, card, value: v };
    }
  });
  return best;
}

export function randomMove(s: Colony, rnd: () => number = Math.random): Move | null {
  const opts: Move[] = [];
  s.hand.forEach((card, slot) => { for (const i of s.legalCells(card)) opts.push({ slot, i, card, value: 0 }); });
  return opts.length ? opts[Math.floor(rnd() * opts.length)] : null;
}

function openAround(s: Colony, i: number): number {
  const c = s.col(i), r = s.row(i);
  let n = 0;
  for (const [dc, dr] of N4) { const k = s.inside(c + dc, r + dr) ? s.idx(c + dc, r + dr) : -1; if (k >= 0 && s.buildable(k)) n++; }
  return n;
}

/** A station is worth more when its reach opens cells the base could not touch otherwise. */
function reachValue(s: Colony, i: number): number {
  const c = s.col(i), r = s.row(i);
  let far = 0;
  for (const [dc, dr] of N4) {
    for (let k = 2; k <= 4; k++) {
      const cc = c + dc * k, rr = r + dr * k;
      if (!s.inside(cc, rr)) break;
      const j = s.idx(cc, rr);
      if (s.cells[s.idx(c + dc * (k - 1), r + dr * (k - 1))].mod) break;
      if (s.buildable(j) && !s.touchesBase(j)) { far++; if (s.cells[j].g !== 'flat') far++; }
    }
  }
  return Math.min(4, far * 0.5);
}

/** A cleared boulder is worth what it opens: room, and crystal or ice next to it. */
function roverValue(s: Colony, i: number): number {
  const c = s.col(i), r = s.row(i);
  let v = 0.6;
  for (const [dc, dr] of N4) {
    const k = s.cell(c + dc, r + dr);
    if (!k || k.mod) continue;
    if (k.g === 'crystal' || k.g === 'ice') v += 1;
    else if (k.g === 'flat') v += 0.3;
  }
  return v;
}

/** Plays a whole sector; returns the colony at its end. */
export function playOut(s: Colony, pick: (s: Colony) => Move | null = bestMove): Colony {
  let guard = 200;
  while (s.state === 'play' && guard-- > 0) {
    const m = pick(s);
    if (!m) break;
    s.play(m.slot, m.i);
    s.events.length = 0;
  }
  return s;
}
