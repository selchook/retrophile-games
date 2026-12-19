// Brick Builders: a run is the build map plus build races. It ends when a rival finishes first while
// the player is on the last heart (loss), or when race 15, the Castle, is won and its summary closed
// with CELEBRATE! (a win when all fifteen races were won in this run, else the run is banked)
// (games/brick-builders/GDD.md).

/** Starts race n straight from the map (no card, no countdown). */
async function enter(t, n) {
  await t.until(() => !!window.__bb, null, 30000);
  await t.play((p, a) => { window.__bb.start(a.n); }, { n });
  await t.until((p) => p.phase === 'race', null, 30000);
  await t.wait(600);
}

/** The hero brings the last brick home on autopilot, then CELEBRATE! on the summary. */
async function lastBrick(t) {
  // software WebGL draws a few frames a second: the race clock runs four times faster
  await t.play(() => { window.__bb.edge(0, 1); window.__bb.auto(true); window.__bb.speed(4); });
  await t.until((p) => p.phase === 'summary', null, 150000);
  await t.play(() => window.__bb.speed(1));
  await t.wait(2500);
  for (let i = 0; i < 20 && !(await t.play((p) => p.isOver)); i++) { await t.key('Enter'); await t.wait(1500); }
}

export default {
  cases: [{
    id: 'lose',
    expect: 'lose',
    note: 'OUT OF HEARTS: on the last heart a rival snaps the last brick of its build first.',
    timeout: 60000,
    run: async (t) => {
      await enter(t, 3);
      // one heart left; the rival's doghouse lacks only its last brick and the hero stands still
      await t.play(() => { window.__bb.hearts(1); window.__bb.edge(1, 1); window.__bb.speed(4); });
      await t.until((p) => p.isOver, null, 150000);
    },
  }, {
    id: 'win',
    expect: 'win',
    note: 'EVERYTHING BUILT!: races 1-14 won earlier in this run, the hero snaps the Castle\'s last brick and CELEBRATE! closes the summary.',
    timeout: 60000,
    run: async (t) => {
      await t.until(() => !!window.__bb, null, 30000);
      await t.play(() => { window.__bb.unlock(15); window.__bb.runTo(15); });
      await enter(t, 15);
      await lastBrick(t);
    },
  }, {
    id: 'banked',
    expect: 'banked',
    note: 'CASTLE COMPLETE!: the Castle won in a run that skipped earlier races (unlocked in an earlier run): the run is banked.',
    timeout: 60000,
    run: async (t) => {
      await t.until(() => !!window.__bb, null, 30000);
      await t.play(() => { window.__bb.unlock(15); });
      await enter(t, 15);
      await lastBrick(t);
    },
  }],
};
