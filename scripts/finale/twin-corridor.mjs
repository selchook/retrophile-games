// Twin Corridor: a run is the corridor of 22 rooms (games/twin-corridor/GDD.md). Solving the last
// room ends it with a win; a solo player may also bank the run with END RUN (pressed twice).
// The third ending, the online partner leaving, is covered by scripts/mp-harness.mjs.
const KEYS = { U: 'ArrowUp', R: 'ArrowRight', D: 'ArrowDown', L: 'ArrowLeft' };

export default {
  cases: [{
    id: 'win',
    expect: 'win',
    note: 'Room 22 (Last Light) solved: both twins reach the exit and the corridor is done.',
    timeout: 120000,
    run: async (t) => {
      // the last room with the points of 21 rooms behind it
      await t.play((p) => p.startRoom(21, 5150));
      await t.until((p) => p.phase === 'play', null, 30000);
      // every move of the stored solution but the last, as the twins' own presses
      const toks = await t.play((p) => p.solution());
      for (const tok of toks.slice(0, -1)) {
        await t.play((p, k) => p.playToken(k), tok);
        await t.wait(60);
      }
      // the last step from the keyboard: the twin it belongs to takes it
      const last = toks[toks.length - 1];
      await t.play((p, who) => { if (p.active !== who) p.swap(); }, last[0] === 'a' ? 0 : 1);
      await t.until((p) => !p.twins.some((tw) => tw.moving), null, 60000);
      await t.wait(300);
      await t.key(KEYS[last[1]]);
    },
  }, {
    id: 'banked',
    expect: 'banked',
    note: 'END RUN pressed twice in room 4: the run ends with the points of the rooms solved so far.',
    timeout: 30000,
    run: async (t) => {
      await t.play((p) => p.startRoom(3, 650));
      await t.until((p) => p.phase === 'play' && p.endBtn && p.endBtn.visible, null, 30000);
      const at = await t.play((p) => ({ x: p.endBtn.x, y: p.endBtn.y }));
      await t.tap(at.x, at.y);
      await t.wait(500);
      await t.tap(at.x, at.y);
    },
  }],
};
