// Penalty Kick solo: a cup of three shoot-outs. Losing a shoot-out knocks the player out; winning the
// final (match 3) makes them champions (games/penalty-kick/PlayScene.ts:684/691, GDD.md).

/** The final's shoot-out under way: the kicks so far, the player to shoot next. */
const shootout = (you, them, score) => async (t) => {
  await t.until((p) => p.phase === 'aim', null, 30000);
  await t.play((p, a) => {
    p.match = 3; p.hud.setRight('3/3');
    p.you = a.you; p.them = a.them; p.drawBoard();
    p.setScore(a.score);
  }, { you, them, score });
  await t.wait(500);
};

/** Taps a point of the pitch: through the Play camera's framing (1:1 in portrait, zoomed in landscape). */
const pitchTap = async (t, x, y) => {
  const [sx, sy] = await t.play((p, [wx, wy]) => {
    const c = p.cameras.main;
    return [(wx - c.worldView.x) * c.zoom + c.x, (wy - c.worldView.y) * c.zoom + c.y];
  }, [x, y]);
  await t.tap(sx, sy);
};

export default {
  cases: [{
    id: 'win',
    expect: 'win',
    note: 'CHAMPIONS!: the player wins the final shoot-out (match 3 of 3).',
    timeout: 30000,
    run: async (t) => {
      // 3-1 after three kicks each: one more goal (or one more miss by the rival) wins the cup
      await shootout([true, true, true], [false, false, true], 2350)(t);
      // play the shoot-out out: tap at the top corners; in goal, dive where the rival's shot is going
      // (a tap on the goal maps onto the goal mouth), once per kick
      const corners = [[150, 372], [570, 372], [160, 520], [560, 520]];
      let kick = 0, dived = null;
      for (let i = 0; i < 200 && !(await t.play((p) => p.isOver)); i++) {
        const s = await t.play((p) => ({ phase: p.phase, shot: p.shot && !p.shot.byYou ? [p.shot.tx, p.shot.ty, p.them.length] : null }));
        if (s.phase === 'aim') {
          const [x, y] = corners[kick++ % corners.length];
          await pitchTap(t, x, y);
          await t.wait(600);
        } else if (s.phase === 'defend' && s.shot && dived !== s.shot[2]) {
          dived = s.shot[2];
          await pitchTap(t, s.shot[0], s.shot[1]);
        }
        await t.wait(100);
      }
    },
  }, {
    id: 'lose',
    expect: 'lose',
    note: 'KNOCKED OUT!: the player blazes the last kick of the shoot-out over the bar.',
    run: async (t) => {
      // 2-3 after four kicks each: the fifth kick must go in
      await shootout([true, false, false, true], [true, true, false, true], 2050)(t);
      await pitchTap(t, 360, 240);
    },
  }],
};
