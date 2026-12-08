// Maze Muncher is endless: the only ending is being caught with no lives left (games/maze-muncher/GDD.md).
export default {
  cases: [{
    id: 'lose',
    expect: 'lose',
    note: 'Caught by a cave creature on the last life; the robot breaks down, then the round ends.',
    timeout: 20000,
    run: async (t) => {
      await t.until((p) => p.phase === 'play', null, 15000);
      await t.play((p) => {
        p.level = 4; p.lives = 1; p.setScore(12480); p.extraGiven = true;
        // most of the mine already dug out (the ore in the top two thirds)
        for (const [key, d] of [...p.chips]) if (Number(key.split(',')[1]) < 16) { d.destroy(); p.chips.delete(key); p.eatenOre++; }
        p.updateHud();
        // a creature out of the den, right on the robot's heels
        const g = p.creatures.find((o) => o.state === 'active') ?? p.creatures[0];
        g.state = 'active'; g.scared = false; p.panic = 0;
        g.x = p.me.x; g.y = p.me.y; g.dx = -p.me.dx || 1; g.dy = -p.me.dy;
      });
    },
  }],
};
