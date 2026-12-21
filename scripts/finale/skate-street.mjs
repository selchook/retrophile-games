// Skate Street: a tour run is the street map plus the courses from the one it started on to course 8;
// the endless street has no finish. A run ends lost when the last board goes in a bail (OUT OF
// BOARDS on the tour, END OF THE ROAD on the endless street); course 8's clear card ends a tour run
// with FINISH TOUR: a win when the run started on course 1, otherwise banked
// (games/skate-street/GDD.md).

/** Starts course n of a tour run that began on `from` (the courses before it ridden for `each` points). */
async function enter(t, n, from, each = 0) {
  await t.until((p) => p.phase === 'map' && p.panel, null, 60000);
  await t.play((p, a) => {
    p.meta.tutorial = true;
    p.meta.unlocked = Math.max(p.meta.unlocked, a.n);
    p.newRun(a.from);
    for (let k = a.from; k < a.n; k++) { p.runDone.push(k); p.runBest[k] = a.each; }
    p.runHigh = a.n - 1;
    p.startCourse(a.n);
  }, { n, from, each });
  await t.until((p) => p.phase === 'intro', null, 30000);
  await t.key('Space');
  await t.until((p) => p.phase === 'play', null, 30000);
  await t.wait(600);
}

/** The last board, no hands on the controls: the rider rolls into the next obstacle. */
async function lastBoard(t) {
  await t.play((p) => { p.sim.lives = 1; p.hud.setLives(1, p.tune.boards); p.testSpeed = 2.5; });
  await t.until((p) => p.isOver, null, 240000);
}

/** Course 8 near its finish arch with the autopilot riding; then FINISH TOUR on the clear card. */
async function lastCourse(t, from) {
  await enter(t, 8, from, 9000);
  await t.play(() => { window.__ss.auto(true); window.__ss.edge('finish'); });
  await t.until((p) => p.phase === 'clear' && p.panel, null, 180000);
  await t.wait(2500);
  for (let i = 0; i < 20 && !(await t.play((p) => p.isOver)); i++) { await t.key('Enter'); await t.wait(1500); }
}

export default {
  cases: [{
    id: 'lose-boards',
    expect: 'lose',
    note: 'OUT OF BOARDS: the last board goes in a bail on course 2 of a tour run.',
    timeout: 60000,
    run: async (t) => { await enter(t, 2, 1, 12000); await lastBoard(t); },
  }, {
    id: 'lose-endless',
    expect: 'lose',
    note: 'END OF THE ROAD: the last board goes in a bail on the endless street (it cannot be won).',
    timeout: 60000,
    run: async (t) => {
      await t.until((p) => p.phase === 'map' && p.panel, null, 60000);
      await t.play((p) => { p.meta.tutorial = true; p.startEndless(); });
      await t.until((p) => p.phase === 'intro', null, 30000);
      await t.key('Space');
      await t.until((p) => p.phase === 'play', null, 30000);
      await t.wait(600);
      await lastBoard(t);
    },
  }, {
    id: 'win',
    expect: 'win',
    note: 'THE STREETS ARE YOURS: course 8 cleared in a run that started on course 1, then FINISH TOUR.',
    timeout: 90000,
    run: async (t) => lastCourse(t, 1),
  }, {
    id: 'banked',
    expect: 'banked',
    note: 'TOUR COMPLETE: course 8 cleared in a run that started on course 5 (no win), then FINISH TOUR.',
    timeout: 90000,
    run: async (t) => lastCourse(t, 5),
  }],
};
