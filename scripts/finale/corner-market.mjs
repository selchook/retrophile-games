// Corner Market: a run is the calendar plus the days from the one it started on to the tenth. A
// shopper who runs out of patience leaves unhappy and costs a heart; the run is lost when the last
// heart goes (TOO MANY UNHAPPY SHOPPERS). The tenth day's card ends the run with CELEBRATE: a win
// when the run started on day 1, otherwise banked (games/corner-market/GDD.md).

const ALL_UP = { shoes: 3, cart: 3, scanner: 3, shelves: 2, selfcheck: 2, helper: 2, toys: 2 };

/** Starts day n of a run that started on `from`, through the game's own code, and waits for the doors to open. */
async function enter(t, n, from, score = 0, up = null) {
  await t.until((p) => p.phase === 'map' && p.panel, null, 30000);
  await t.play((p, a) => {
    p.meta.tutorial = true;
    p.meta.unlocked = Math.max(p.meta.unlocked, a.n);
    if (a.up) p.meta.up = { ...a.up };
    p.setScore(a.score);
    p.runStart = a.from;
    p.hearts = p.tune.hearts;
    p.startDay(a.n);
  }, { n, from, score, up });
  await t.until((p) => p.phase === 'play', null, 30000);
  await t.wait(600);
}

/** Day 10 played by the autopilot to closing time, the last shoppers served live, then CELEBRATE. */
async function lastDay(t, from, score) {
  await enter(t, 10, from, score, ALL_UP);
  await t.play(() => window.__cm.auto(true));
  // the edge: closing time, the last shoppers still in the shop
  await t.play((p) => window.__cm.ffwd(p.sim.day.length * p.sim.tune.gap - 0.5));
  await t.play(() => window.__cm.speed(3));
  await t.until((p) => p.phase === 'summary' && p.panel, null, 150000);
  await t.wait(2500);
  for (let i = 0; i < 20 && !(await t.play((p) => p.isOver)); i++) { await t.key('Enter'); await t.wait(1500); }
}

export default {
  cases: [{
    id: 'lose-hearts',
    expect: 'lose',
    note: 'TOO MANY UNHAPPY SHOPPERS: day 4 on the last heart, the shelves run empty and a waiting shopper runs out of patience.',
    timeout: 90000,
    run: async (t) => {
      await enter(t, 4, 1, 420);
      await t.play((p) => { p.hearts = 1; p.hud.setLives(1, p.tune.hearts); });
      // nobody minds the shop: step the day on (the player standing still) until a shopper waits or queues
      await t.play((p) => {
        for (let k = 0; k < 30 * 120 && !p.sim.shoppers.some((s) => s.state === 'wait' || s.state === 'queue'); k++) p.stepSim();
      });
      // the edge: that shopper's patience about to run out
      await t.play(() => window.__cm.impatient());
      await t.until((p) => p.isOver, null, 60000);
    },
  }, {
    id: 'win',
    expect: 'win',
    note: 'THE MARKET IS A HIT: day 10 done in a run that started on day 1, then CELEBRATE.',
    timeout: 240000,
    run: async (t) => lastDay(t, 1, 3600),
  }, {
    id: 'banked',
    expect: 'banked',
    note: 'FINAL DAY DONE: day 10 done in a run that started on day 7 (no win), then CELEBRATE.',
    timeout: 240000,
    run: async (t) => lastDay(t, 7, 1800),
  }],
};
