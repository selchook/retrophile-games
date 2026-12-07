// Foosball: first to 5 goals wins (games/foosball/GDD.md; scored() calls finish(), which ends the
// round itself, games/foosball/PlayScene.ts). Both cases set a 4-4 match-point score in solo play,
// wait for the ball to go live and roll a hard shot past the last rod into one goal mouth; the
// table's own physics registers the goal (sim.ts walls()) and the scene finishes the match.
const matchPoint = async (t, mine) => {
  await t.until((p) => p.phase === 'live' && p.sim.live, null, 120000);
  await t.play((p, mine) => {
    p.goals = [4, 4];
    p.level = 5;
    const b = p.sim.ball;
    // team 0 (you) attacks the goal at z = -6, the CPU the one at z = +6
    const f = mine ? -1 : 1;
    b.x = 0; b.z = f * 5.75; b.vx = 0; b.vz = f * 14;
  }, mine);
};
export default {
  cases: [{
    id: 'lose',
    expect: 'lose',
    note: 'The CPU scores its fifth goal first: a hard shot into your goal at 4-4.',
    timeout: 120000,
    run: (t) => matchPoint(t, false),
  }, {
    id: 'win',
    expect: 'win',
    note: 'Your fifth goal at 4-4 match point: the ball rolls into the CPU goal.',
    timeout: 120000,
    run: (t) => matchPoint(t, true),
  }],
};
