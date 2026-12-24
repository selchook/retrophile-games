// Firefly Isle: a journey over one island. It is won by lighting the Great Lantern Tree (all six
// lantern stones lit, 12 fireflies in the lantern) and lost when the last heart goes or when the
// festival's last day is over (games/firefly-isle/GDD.md).

/** Past the story card, standing in the world. */
async function begin(t) {
  await t.until((p) => p.sim && p.phase === 'card' && p.panel, null, 60000);
  await t.play((p) => p.skip());
  await t.until((p) => p.phase === 'play', null, 20000);
  await t.wait(600);
}

export default {
  cases: [{
    id: 'win',
    expect: 'win',
    note: 'THE ISLE IS AGLOW: the six stones burn, 12 fireflies are given to the Great Tree on the peak with the use key, and the festival plays.',
    timeout: 240000,
    run: async (t) => {
      await begin(t);
      await t.play((p) => p.atTree());
      await t.until((p) => p.sim.prompt?.kind === 'tree', null, 20000);
      await t.wait(900);
      await t.key('KeyF', 260);
      await t.until((p) => p.phase === 'win', null, 20000);
    },
  }, {
    id: 'lose-hearts',
    expect: 'lose',
    note: 'OUT OF HEARTS: a fall from high up takes the last heart.',
    timeout: 90000,
    run: async (t) => {
      await begin(t);
      await t.play((p) => { p.give(3, 1); const s = p.sim; s.hearts = 1; s.y += 20; s.peak = s.y; s.vy = 0; s.mode = 'air'; p.view.snap(s); });
      await t.until((p) => p.phase === 'over', null, 40000);
    },
  }, {
    id: 'lose-days',
    expect: 'lose',
    note: 'FESTIVAL NIGHT HAS PASSED: the eighth night ends with the Great Tree still dark.',
    timeout: 90000,
    run: async (t) => {
      await begin(t);
      await t.play((p) => { p.give(4, 5); p.sim.time = p.sim.tune.days * 225 - 1.5; });
      await t.until((p) => p.phase === 'over', null, 60000);
    },
  }],
};
