// Tiny Trek: a run is the island map plus the levels from the one it started on to the sixteenth.
// A level whose clock runs out with too few trekkers home costs a heart; the run is lost when the
// last heart goes (OUT OF HEARTS). The sixteenth level's clear card ends the run with COMPLETE: a
// win when the run started on level 1, otherwise banked (games/tiny-trek/GDD.md).

/** Starts level n of a run that started on `from`, through the game's own code, and waits for PLAN. */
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
  await t.until((p) => p.phase === 'intro', null, 30000);
  await t.key('Space');
  await t.until((p) => p.phase === 'plan', null, 20000);
  await t.wait(800);
}

/** Level 16 with its own solution laid down, GO and fast forward, then COMPLETE on the clear card. */
async function lastLevel(t, from, score) {
  await enter(t, 16, from, score);
  await t.play(() => window.__tt.solve());
  await t.wait(600);
  await t.key('KeyG');
  await t.wait(400);
  await t.key('KeyF');
  await t.until((p) => p.phase === 'summary' && p.panel, null, 120000);
  await t.wait(2500);
  for (let i = 0; i < 20 && !(await t.play((p) => p.isOver)); i++) { await t.key('Enter'); await t.wait(1500); }
}

export default {
  cases: [{
    id: 'lose-hearts',
    expect: 'lose',
    note: 'OUT OF HEARTS: level 3 on the last heart, GO with no helper placed, and the clock runs out with nobody home.',
    timeout: 90000,
    run: async (t) => {
      await enter(t, 3, 1, 640);
      await t.play((p) => { p.hearts = 1; p.hud.setLives(1, p.tune.hearts); });
      await t.key('KeyG');
      await t.until((p) => p.phase === 'run', null, 20000);
      // the edge: two seconds left on the clock
      await t.play((p) => { p.sim.tick = p.sim.limit - 4; });
      await t.until((p) => p.isOver, null, 60000);
    },
  }, {
    id: 'win',
    expect: 'win',
    note: 'THE GRAND TREK IS DONE: level 16 cleared in a run that started on level 1, then COMPLETE.',
    timeout: 180000,
    run: async (t) => lastLevel(t, 1, 14000),
  }, {
    id: 'banked',
    expect: 'banked',
    note: 'FINAL LEVEL DONE: level 16 cleared in a run that started on level 9 (no win), then COMPLETE.',
    timeout: 180000,
    run: async (t) => lastLevel(t, 9, 6500),
  }],
};
