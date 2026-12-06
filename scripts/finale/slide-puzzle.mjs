// Slide Puzzle: a run ends by solving the 5x5 (solved() -> endGame at
// games/slide-puzzle/PlayScene.ts:352) or, after a solve, by END RUN pressed twice (endRun() ->
// endGame({ banked: true }) at :179). The run starts at 3x3 from the size menu; the game's own
// loader then builds the 5x5 (as after solving the 3x3 and the 4x4), its board is set one slide from
// solved (the 24 next to the gap) and the player pushes it home with an arrow key.
export default {
  cases: [{
    id: 'win',
    expect: 'win',
    note: 'All solved: the last tile of the 5x5 slides home.',
    run: async (t) => {
      await t.until((p) => p.phase === 'select', null, 10000);
      await t.key('Digit1', 50);
      await t.until((p) => p.phase === 'play', null, 10000);
      await t.play((p) => { p.n = 5; p.puzzle = 3; p.setScore(3240); p.buildPuzzle(); });
      await t.wait(900);
      await t.play((p) => {
        // 1..23 in place, the gap on 24's square and 24 one to the right of it
        p.grid = [...Array(25).keys()].map((i) => i + 1);
        p.grid[23] = 0; p.grid[24] = 24;
        p.grid.forEach((v, pos) => { if (!v) return; const { x, y } = p.posXY(pos); p.tiles.get(v).c.setPosition(x, y); });
        // the run so far: the 3x3 and the 4x4 solved, a long 5x5
        p.moves = 236; p.puzzleTime = 391;
        p.refreshCorrect(); p.updateHud();
      });
      await t.wait(300);
      await t.key('ArrowLeft', 60);
    },
  }, {
    id: 'banked',
    expect: 'banked',
    note: 'Run banked: after the 3x3 the player stops on the 4x4 with END RUN (E twice).',
    run: async (t) => {
      await t.until((p) => p.phase === 'select', null, 10000);
      await t.key('Digit1', 50);
      await t.until((p) => p.phase === 'play', null, 10000);
      // the 3x3 solved: the game's own loader builds the 4x4 with END RUN under it
      await t.play((p) => { p.phase = 'between'; p.n = 4; p.puzzle = 2; p.setScore(780); p.buildPuzzle(); });
      await t.until((p) => p.phase === 'play' && !!p.endBtn, null, 5000);
      await t.wait(900);
      await t.play((p) => { p.moves = 57; p.puzzleTime = 84; p.updateHud(); });
      await t.key('KeyE', 60);
      await t.wait(500);
      await t.key('KeyE', 60);
    },
  }],
};
