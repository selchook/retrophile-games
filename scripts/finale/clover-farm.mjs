// Clover Farm ends in two ways (games/clover-farm/GDD.md): the season is won when the seventh day
// closes (sim.ts closeDay → PlayScene showSeason → endGame win), and lost early when the market's
// last heart goes to a missed order (sim.ts updateOrders → PlayScene lose → endGame).
export default {
  cases: [
    {
      id: 'win',
      expect: 'win',
      note: 'Season complete: the autopilot works day 7 until its last seconds, then the market closes and the stars are counted.',
      timeout: 180000,
      run: async (t) => {
        await t.play((p) => p.testDay(7, 330));                // the days before close at once, the bot shops
        await t.until((p) => p.phase === 'intro', null, 10000);
        await t.wait(500);
        await t.key('Enter');                                  // start the day
        await t.until((p) => p.phase === 'play', null, 30000);
        await t.play((p) => p.auto(true));                     // the autopilot farms for a while
        await t.wait(6000);
        // the clock to the day's last seconds; open orders close with the day (no penalty)
        await t.play((p) => { p.sim.hearts = p.sim.tune.hearts; p.sim.clock = p.sim.tune.dayLen - 2; });
      },
    },
    {
      id: 'lose',
      expect: 'lose',
      note: 'Market lost trust: on day 3 the last heart rides on an order whose time runs out.',
      timeout: 150000,
      run: async (t) => {
        await t.play((p) => p.testDay(3));
        await t.until((p) => p.phase === 'intro', null, 10000);
        await t.wait(500);
        await t.key('Enter');
        await t.until((p) => p.phase === 'play', null, 30000);
        await t.until((p) => p.sim.orders.length > 0, null, 60000);
        await t.play((p) => {
          const s = p.sim;
          s.hearts = 1; p.hud.setLives(1, s.tune.hearts);
          const o = s.orders[0];
          o.time = Math.min(o.time, 0.5);
        });
      },
    },
  ],
};
