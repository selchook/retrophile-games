// Brick Builders: the headless balance check. Plays every level many times with the hero on its
// autopilot (the rivals' own mind at the hero's speed, a quick reaction and the odd dash, no
// power-ups used on purpose) against the level's rivals, on Normal and Easy, and prints the median
// finishing time, how often the hero wins and how far the rivals got. The par and gold times in
// levels.ts come from these numbers (a good human dashes and grabs better than the autopilot).
//
//   npx tsx games/brick-builders/balance.ts [runs]
import { LEVELS } from './levels';
import { TUNING, DT, noRanks } from './defs';
import { Sim, NO_INPUT } from './sim';

const proc = (globalThis as { process?: { argv: string[] } }).process;
const runs = Number(proc?.argv[2] ?? 30);
for (const diff of ['normal', 'easy'] as const) {
  console.log(`\n== ${diff}`);
  for (const L of LEVELS) {
    const times: number[] = [];
    let wins = 0, rivalBest = 0;
    for (let r = 0; r < runs; r++) {
      const sim = new Sim(L, TUNING[diff], noRanks(), 'abcd'.split(''), { seed: 1000 + r * 17 + L.n });
      sim.autoPlayer = true;
      let t = 0;
      while (sim.winner < 0 && t < 400) { sim.step(NO_INPUT); sim.events.length = 0; t += DT; }
      if (sim.winner === 0) { wins++; times.push(t); }
      rivalBest += Math.max(...sim.builders.slice(1).map((b) => sim.progress(b.i)));
    }
    times.sort((a, b) => a - b);
    const med = times.length ? times[Math.floor(times.length / 2)] : NaN;
    const fast = times.length ? times[Math.floor(times.length * 0.2)] : NaN;
    console.log(`L${L.n} ${L.bp.bricks.length}b r${L.rivals} win ${Math.round((wins / runs) * 100)}%  med ${med.toFixed(1)}s  p20 ${fast.toFixed(1)}s  rival best ${(rivalBest / runs * 100).toFixed(0)}%  par ${L.par}/${L.gold}`);
  }
}
