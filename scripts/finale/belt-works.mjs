// Belt Works: a run goes from the level it started on to the eighteenth. A failed run of the line
// costs a heart; the run is lost when the last one goes (THE LINE STOPPED). The eighteenth level
// shipped ends the run from its order-shipped card: a win when the run started at level 1
// (FACTORY OF THE YEAR!), otherwise banked (LAST ORDER SHIPPED!) (games/belt-works/GDD.md).

/** Starts level n of a run that started at `from`, through the game's own code, and waits for drawing. */
async function enter(t, n, from, score = 0) {
  await t.until((p) => p.phase === 'map' && p.panel, null, 30000);
  await t.play((p, a) => {
    p.meta.tutorial = true;
    p.meta.unlocked = Math.max(p.meta.unlocked, a.n);
    p.setScore(a.score);
    p.runStart = a.from;
    p.hearts = p.tune.hearts;
    p.startLevel(a.n);
  }, { n, from, score });
  await t.until((p) => p.phase === 'edit', null, 30000);
  await t.wait(400);
}

/** Level 18 drawn to its solution, the line run and shipped, then FINISH on the order-shipped card. */
async function lastLevel(t, from, score) {
  await enter(t, 18, from, score);
  await t.play(() => window.__bw.solve());
  await t.play(() => window.__bw.run());
  await t.play(() => window.__bw.speed(3));
  await t.until((p) => p.phase === 'summary' && p.panel, null, 120000);
  await t.wait(2500);
  for (let i = 0; i < 10 && !(await t.play((p) => p.isOver)); i++) { await t.key('Enter'); await t.wait(1500); }
}

export default {
  cases: [{
    id: 'lose-hearts',
    expect: 'lose',
    note: 'THE LINE STOPPED: level 5 on the last heart, a plan two belts short, RUN: a part falls off the belt.',
    timeout: 90000,
    run: async (t) => {
      await enter(t, 5, 1, 3600);
      await t.play((p) => { p.hearts = 1; p.hud.setLives(1, p.tune.hearts); });
      await t.play(() => window.__bw.solve(2));
      await t.play(() => window.__bw.run());
      await t.until((p) => p.isOver, null, 60000);
    },
  }, {
    id: 'win',
    expect: 'win',
    note: 'FACTORY OF THE YEAR!: level 18 shipped in a run that started at level 1, then FINISH.',
    timeout: 180000,
    run: async (t) => lastLevel(t, 1, 17000),
  }, {
    id: 'banked',
    expect: 'banked',
    note: 'LAST ORDER SHIPPED!: level 18 shipped in a run that started at level 13 (no win), then FINISH.',
    timeout: 180000,
    run: async (t) => lastLevel(t, 13, 5000),
  }],
};
