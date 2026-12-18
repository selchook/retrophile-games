// Couch Hop: a run is the home map plus the rooms in order. It ends when the hero touches the floor
// with no heart left (loss) or when room 12, the Villa's Grand Hall, is cleared and its card closed
// with CELEBRATE! (a win: room 12 opens only after rooms 1-11 in the same run) (games/couch-hop/GDD.md).

/** Starts room n through the game's own map action and skips the intro sweep. */
async function enter(t, n, score) {
  await t.play((p, a) => { window.__ch.runTo(a.n); p.setScore(a.score); p.startRoom(a.n); }, { n, score });
  await t.until((p) => p.phase === 'intro', null, 30000);
  await t.wait(500);
  await t.key('Space');
  await t.until((p) => p.phase === 'play', null, 20000);
  await t.wait(800);
}

export default {
  cases: [{
    id: 'lose',
    expect: 'lose',
    note: 'OUT OF HEARTS: on the last heart the hero steps off a perch onto the glowing floor.',
    run: async (t) => {
      await enter(t, 5, 3120);
      // one heart left, then the hero drops onto the floor where it stands: the sim's own hot feet
      await t.play(() => { window.__ch.hearts(1); window.__ch.floor(); });
      await t.until((p) => p.isOver, null, 30000);
      await t.page.waitForFunction(() => window.__ayvago.game.scene.isActive('GameOver'), null, { timeout: 80000 });
    },
  }, {
    id: 'win',
    expect: 'win',
    note: 'ALL HOMES CLEARED!: rooms 1-11 cleared earlier in this run, the hero lands on the Grand Hall\'s door landing and CELEBRATE! closes its card.',
    timeout: 40000,
    run: async (t) => {
      await enter(t, 12, 9480);
      // the last hop: the hero comes down onto the wooden landing at the door
      await t.play((p) => {
        const h = p.sim.hero, g = p.sim.level.goal;
        h.x = (g.x0 + g.x1) / 2; h.z = (g.z0 + g.z1) / 2; h.y = 1.2; h.vx = h.vz = 0; h.vy = -1; h.grounded = false; h.support = -1;
      });
      await t.until((p) => p.phase === 'card', null, 60000);
      await t.wait(1500);
      for (let i = 0; i < 20 && !(await t.play((p) => p.isOver)); i++) { await t.key('Enter'); await t.wait(1500); }
    },
  }],
};
