// Crater Colony: the headless balance check. For every sector it deals many shuffled decks and
// plays each one with the greedy autopilot (bot.ts bestMove: "a decent strategy") and with random
// legal moves (randomMove: "no plan"), on Normal and Easy, and prints the clear rates, the cards
// left at the clear and the stars.
// Run: npx tsx games/crater-colony/balance.ts [runs]
import { Colony, seeded } from './rules';
import { bestMove, randomMove, playOut } from './bot';
import { SECTOR_COUNT, SECTORS, tune } from './defs';

export interface SectorRun { n: number; easy: boolean; who: 'greedy' | 'random'; clear: number; left: number; stars: number; rating: number; room: number }

export function runSector(n: number, easy: boolean, who: 'greedy' | 'random', runs: number): SectorRun {
  let clear = 0, left = 0, stars = 0, rating = 0, room = 0;
  for (let k = 0; k < runs; k++) {
    const s = new Colony(n, tune(easy), 1000 + k * 7919);
    const rnd = seeded(77 + k);
    playOut(s, who === 'greedy' ? bestMove : (c) => randomMove(c, rnd));
    if (s.state === 'clear') { clear++; left += s.left; stars += s.stars(); }
    if (s.why === 'room') room++;
    rating += s.rating / s.target;
  }
  return { n, easy, who, clear: clear / runs, left: clear ? left / clear : 0, stars: clear ? stars / clear : 0, rating: rating / runs, room: room / runs };
}

const proc = (globalThis as { process?: { argv: string[] } }).process;
if (proc && proc.argv[1]?.endsWith('balance.ts')) {
  const runs = Number(proc.argv[2]) || 300;
  console.log(`runs per row: ${runs}`);
  console.log('sector  mode    player  clear   left  stars  rating/target  no-room');
  for (let n = 1; n <= SECTOR_COUNT; n++) {
    for (const easy of [false, true]) for (const who of ['greedy', 'random'] as const) {
      const r = runSector(n, easy, who, runs);
      console.log(`${String(n).padStart(4)}    ${easy ? 'easy  ' : 'normal'}  ${who.padEnd(6)}  ${(r.clear * 100).toFixed(0).padStart(4)}%  ${r.left.toFixed(1).padStart(4)}  ${r.stars.toFixed(2)}   ${r.rating.toFixed(2).padStart(5)}          ${(r.room * 100).toFixed(0)}%`);
    }
  }
  void SECTORS;
}
