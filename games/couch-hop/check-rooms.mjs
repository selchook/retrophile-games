// Room checker (a dev tool, not bundled): the bot (bot.ts) hops every room along its route with the
// game's own sim, on Normal, and the room fails unless it reaches the door with all three teddies
// and no hot feet. Prints the bot's time against the room's par and what it picked up.
// Run: npx tsx games/couch-hop/check-rooms.mjs [room numbers]
import { ROOMS } from './rooms.ts';
import { Sim, buildLevel } from './sim.ts';
import { Bot } from './bot.ts';
import { TUNING } from './defs.ts';

const only = process.argv.slice(2).filter((a) => /^\d+$/.test(a)).map(Number);
let failed = 0;
ROOMS.forEach((room, i) => {
  const n = i + 1;
  if (only.length && !only.includes(n)) return;
  for (const [name, tune] of [['normal', TUNING.normal], ['easy', TUNING.easy]]) {
    const sim = new Sim(buildLevel(room), tune, 3);
    const bot = new Bot(sim);
    let steps = 0, hot = 0;
    while (steps < 60 * 150 && sim.hero.state !== 'clear' && !bot.stuck) {
      sim.step(bot.input());
      for (const e of sim.events) if (e.e === 'hot') hot++;
      sim.events.length = 0;
      steps++;
    }
    const ok = sim.hero.state === 'clear' && sim.teddyCount === 3 && hot === 0;
    if (!ok) failed++;
    const h = sim.hero;
    console.log(`${ok ? 'ok  ' : 'FAIL'} room ${n} ${name}: ${sim.hero.state} t=${sim.s.clock.toFixed(1)}s par=${room.par} teddies=${sim.teddyCount}/3 cookies=${sim.cookieCount}/${sim.level.cookies.length} hot=${hot} wp=${bot.i}/${room.route.length}${bot.stuck ? ' STUCK' : ''} at ${h.x.toFixed(1)},${h.y.toFixed(2)},${h.z.toFixed(1)}`);
  }
});
process.exit(failed ? 1 : 0);
