// Corner Market: the balance check. The autopilot (bot.ts) plays every day headless, on Normal and
// Easy, with no upgrades and with the upgrades a player could have bought by then, and prints each
// day's takings against the most it could take, the stars, the sad shoppers and how long it ran.
//   npx tsx games/corner-market/balance.ts [seeds]
import { DAYS, STEP, tune, noUpgrades, type Upgrades } from './defs';
import { Sim } from './sim';
import { Bot } from './bot';

const argv = (globalThis as { process?: { argv: string[] } }).process?.argv ?? [];
const SEEDS = Number(argv[2] ?? 6);

/** Upgrades a player might own by a day (bought with what the days before earned). */
function upgradesBy(day: number): Upgrades {
  const u = noUpgrades();
  if (day >= 3) u.cart = 1;
  if (day >= 4) u.shoes = 1;
  if (day >= 5) u.scanner = 1;
  if (day >= 6) { u.shelves = 1; u.cart = 2; }
  if (day >= 7) u.selfcheck = 1;
  if (day >= 8) { u.helper = 1; u.shoes = 2; }
  if (day >= 9) { u.scanner = 2; u.toys = 1; }
  return u;
}

function play(d: number, easy: boolean, up: Upgrades, seed: number, skill = 1) {
  const sim = new Sim(DAYS[d], tune(easy), up, seed);
  const bot = new Bot(skill);
  let n = 0;
  while (sim.state !== 'done' && n < 30 * 600) { sim.input = bot.drive(sim, STEP); sim.step(); sim.events.length = 0; n++; }
  return { r: sim.money / sim.potential, money: sim.money, pot: sim.potential, sad: sim.sad, stars: sim.stars(), t: sim.time };
}

const SKILL = Number(argv[3] ?? 1);
for (const easy of [false, true]) {
  for (const ups of ['none', 'bought'] as const) {
    console.log(`\n${easy ? 'EASY' : 'NORMAL'} · upgrades ${ups} · skill ${SKILL}`);
    let wallet = 0;
    for (let d = 0; d < DAYS.length; d++) {
      const up = ups === 'none' ? noUpgrades() : upgradesBy(d + 1);
      const rs = Array.from({ length: SEEDS }, (_, s) => play(d, easy, up, s + 1, SKILL));
      const avg = (f: (x: (typeof rs)[number]) => number) => rs.reduce((a, x) => a + f(x), 0) / rs.length;
      wallet += avg((x) => x.money);
      console.log(
        `day ${String(d + 1).padStart(2)}: take ${avg((x) => x.money).toFixed(0).padStart(4)} / ${avg((x) => x.pot).toFixed(0).padStart(4)}` +
        `  r ${avg((x) => x.r).toFixed(2)}  sad ${avg((x) => x.sad).toFixed(2)} (max ${Math.max(...rs.map((x) => x.sad))})` +
        `  stars ${rs.map((x) => x.stars).join('')}  ${avg((x) => x.t).toFixed(0)} s  wallet ${wallet.toFixed(0)}`,
      );
    }
  }
}
