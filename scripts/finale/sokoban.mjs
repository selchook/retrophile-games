// Sokoban: 20 levels and no fail state. Solving level 20 wins; after a cleared level END RUN,
// pressed twice, banks the run (endRun() -> endGame({ banked: true }), games/sokoban/PlayScene.ts:107);
// there is no loss (games/sokoban/GDD.md).
export default {
  cases: [{
    id: 'win',
    expect: 'win',
    note: 'Level 20 solved: the last crate is pushed onto the last goal.',
    timeout: 30000,
    run: async (t) => {
      // the last level through the game's own loader
      await t.play((p) => { p.level = 19; p.setScore(9120); p.loadLevel(); });
      await t.wait(800);
      await t.play((p) => {
        // three crates already on their goals, the fourth one square from the top-left goal
        const imgs = [...p.boxes.values()];
        p.boxes.clear();
        ['1,7', '5,1', '5,7', '1,2'].forEach((key, i) => {
          const [r, c] = key.split(',').map(Number);
          const b = imgs[i];
          b.setPosition(p.x(c), p.y(r));
          p.boxes.set(key, b);
          p.paintBox(b, key, false);
        });
        p.pr = 1; p.pc = 3; p.player.setPosition(p.x(3), p.y(1)).setTexture('sk-left');
        p.moves = 42; p.history = []; p.updateInfo();
      });
      await t.wait(500);
      // the final push
      await t.key('ArrowLeft');
    },
  }, {
    id: 'banked',
    expect: 'banked',
    note: 'Run banked: the player stops on level 12 with END RUN (E twice) and keeps the points.',
    run: async (t) => {
      // eleven levels cleared: the game's own loader opens level 12 with END RUN beside undo and restart
      await t.play((p) => { p.level = 11; p.setScore(5320); p.loadLevel(); });
      await t.until((p) => !!p.endBtn, null, 5000);
      await t.wait(800);
      await t.key('ArrowRight');
      await t.wait(300);
      await t.key('KeyE', 60);
      await t.wait(500);
      await t.key('KeyE', 60);
    },
  }],
};
