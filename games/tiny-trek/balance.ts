// Tiny Trek: the headless balance check. For every level, on Normal and Easy:
//   - the level's own solution (the autopilot's) must clear it with every trekker home and the star;
//   - the solver searches the tray's helpers for the fewest that clear it, get every trekker home,
//     and get everyone home with the star (a level with no search result in the budget prints "-");
//   - random placement ("no plan at all"): every helper dropped on a random legal tile, clear rate.
// It prints the time the solution leaves and how full the clock is.
// Run: npx tsx games/tiny-trek/balance.ts [randomRuns] [--solve] [level]
import { LEVELS } from './levels';
import { tune, STEP } from './defs';
import { Sim } from './sim';
import { placeSolution, solve, randomPlay, seeded, met } from './bot';

export interface LevelReport { n: number; easy: boolean; ok: boolean; stars: number; left: number; used: number; random: number }

export function checkLevel(n: number, easy: boolean, randomRuns = 300): LevelReport {
  const def = LEVELS[n - 1];
  const s = new Sim(def, tune(easy));
  s.quiet = true;
  const placed = placeSolution(s);
  s.runOut();
  let wins = 0;
  const rnd = seeded(1234 + n);
  for (let k = 0; k < randomRuns; k++) if (randomPlay(def, tune(easy), rnd).state === 'clear') wins++;
  return { n, easy, ok: placed && met(s, 'best'), stars: s.stars(), left: s.secondsLeft, used: s.tick * STEP, random: randomRuns ? wins / randomRuns : 0 };
}

const proc = (globalThis as { process?: { argv: string[] } }).process;
if (proc && proc.argv[1]?.endsWith('balance.ts')) {
  const args = proc.argv.slice(2);
  const runs = Number(args.find((a) => /^\d+$/.test(a) && Number(a) > 16)) || 300;
  const only = Number(args.find((a) => /^\d+$/.test(a) && Number(a) <= 16)) || 0;
  const doSolve = args.includes('--solve');
  console.log(`random runs per row: ${runs}`);
  console.log('lvl  mode    solution  stars  used  left  clock   random  | solver: clear  all  best');
  let bad = 0;
  for (let n = 1; n <= LEVELS.length; n++) {
    if (only && n !== only) continue;
    for (const easy of [false, true]) {
      const r = checkLevel(n, easy, runs);
      if (!r.ok) bad++;
      let sv = '';
      if (doSolve && !easy) {
        const f = (g: 'clear' | 'all' | 'best') => { const x = solve(LEVELS[n - 1], tune(easy), g, 40000); return x ? String(x.moves.length).padStart(4) : '   -'; };
        sv = `|        ${f('clear')} ${f('all')} ${f('best')}`;
      }
      const clock = (LEVELS[n - 1].time * tune(easy).timeMul).toFixed(0);
      console.log(`${String(n).padStart(3)}  ${easy ? 'easy  ' : 'normal'}  ${r.ok ? '  ok    ' : '  FAIL  '}  ${r.stars}      ${r.used.toFixed(0).padStart(3)}s  ${r.left.toFixed(0).padStart(3)}s  ${clock.padStart(4)}s  ${(r.random * 100).toFixed(0).padStart(4)}%   ${sv}`);
    }
  }
  console.log(bad ? `${bad} level runs FAIL` : 'every level: the solution clears it with every trekker home and the star, on Normal and Easy');
}
