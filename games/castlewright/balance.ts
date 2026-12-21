// Castlewright: the headless balance check. For every island it deals many shuffled decks and plays
// each one with the ring-planning autopilot (bot.ts bestMove: "a decent builder"), the greedy player
// (greedyMove: best score now, no plan) and random legal moves (randomMove: "no plan at all"), on
// Normal and Easy, and prints the clear rates, the pieces left at the clear and the stars. `--free`
// plays every deck to its end without a target and prints the castle score reached (to set targets).
// Run: npx tsx games/castlewright/balance.ts [runs] [--free]
import { Island, seeded } from './rules';
import { bestMove, greedyMove, randomMove, playOut } from './bot';
import { ISLAND_COUNT, tune, type Tune } from './defs';

export type Who = 'planner' | 'greedy' | 'random';
export interface IslandRun { n: number; easy: boolean; who: Who; clear: number; left: number; stars: number; ratio: number; courts: number }

const pickOf = (who: Who, k: number) => {
  const rnd = seeded(77 + k);
  return who === 'planner' ? (s: Island) => bestMove(s) : who === 'greedy' ? greedyMove : (s: Island) => randomMove(s, rnd);
};

export function runIsland(n: number, easy: boolean, who: Who, runs: number): IslandRun {
  let clear = 0, left = 0, stars = 0, ratio = 0, courts = 0;
  for (let k = 0; k < runs; k++) {
    const s = new Island(n, tune(easy), 1000 + k * 7919);
    playOut(s, pickOf(who, k));
    if (s.state === 'clear') { clear++; left += s.left; stars += s.stars(); }
    ratio += s.points / s.target;
    courts += s.courts;
  }
  return { n, easy, who, clear: clear / runs, left: clear ? left / clear : 0, stars: clear ? stars / clear : 0, ratio: ratio / runs, courts: courts / runs };
}

/** The castle score each player reaches with the whole deck (no target). */
export function freeScores(n: number, who: Who, runs: number): { v: number[]; courts: number } {
  const free: Tune = { ...tune(false), targetMul: 1000 };
  const out: number[] = [];
  let courts = 0;
  for (let k = 0; k < runs; k++) {
    const s = new Island(n, free, 1000 + k * 7919);
    playOut(s, pickOf(who, k));
    out.push(s.points);
    courts += s.regions().length;
  }
  return { v: out.sort((a, b) => a - b), courts: courts / runs };
}

const proc = (globalThis as { process?: { argv: string[] } }).process;
if (proc && proc.argv[1]?.endsWith('balance.ts')) {
  const runs = Number(proc.argv[2]) || 200;
  if (proc.argv.includes('--free')) {
    console.log('island  player   p10   p25   p50   p90   courtyards at the end');
    for (let n = 1; n <= ISLAND_COUNT; n++) for (const who of ['planner', 'greedy', 'random'] as Who[]) {
      const { v, courts } = freeScores(n, who, runs), q = (f: number) => v[Math.floor(f * (v.length - 1))];
      console.log(`${String(n).padStart(4)}    ${who.padEnd(7)} ${[q(0.1), q(0.25), q(0.5), q(0.9)].map((x) => String(x).padStart(5)).join(' ')}   courts ${courts.toFixed(2)}`);
    }
  } else {
    console.log(`runs per row: ${runs}`);
    console.log('island  mode    player   clear  left  stars  score/target  courts');
    let all = 1;
    for (let n = 1; n <= ISLAND_COUNT; n++) {
      for (const easy of [false, true]) for (const who of ['planner', 'greedy', 'random'] as Who[]) {
        const r = runIsland(n, easy, who, runs);
        if (!easy && who === 'planner') all *= r.clear;
        console.log(`${String(n).padStart(4)}    ${easy ? 'easy  ' : 'normal'}  ${who.padEnd(7)} ${(r.clear * 100).toFixed(0).padStart(4)}%  ${r.left.toFixed(1).padStart(4)}  ${r.stars.toFixed(2)}   ${r.ratio.toFixed(2).padStart(5)}        ${r.courts.toFixed(2)}`);
      }
    }
    console.log(`planner clears all ${ISLAND_COUNT} in one run (Normal): ${(all * 100).toFixed(1)}%`);
  }
}
