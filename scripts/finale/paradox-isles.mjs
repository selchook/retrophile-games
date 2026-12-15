// Paradox Isles: 15 islands and no fail state. Clearing island 15 wins (the clear panel's FINISH,
// or its timer, calls finishRun() -> endGame({ win: true }), games/paradox-isles/PlayScene.ts:577);
// END RUN on the island map, pressed twice, banks the run (bankRun() -> endGame({ banked: true }),
// games/paradox-isles/PlayScene.ts:144); there is no loss (games/paradox-isles/GDD.md).

/** Opens island i through the game's own loader (earlier islands marked cleared) and waits for it. */
async function openIsland(t, i) {
  await t.play((p, i) => { for (let k = 0; k < i; k++) p.progress.stars[k] = Math.max(1, p.progress.stars[k]); p.openLevel(i); }, i);
  await t.until((p, i) => p.mode === 'level' && p.level?.index === i && !p.busy, i, 15000);
  await t.wait(400);
}

/** Puts the hero one move from the pad (the stored solution, all but its last move). */
async function lastMove(t) {
  await t.play((p) => p.jumpTo(p.level.solution.length - 1));
  await t.until((p) => !p.busy, null, 5000);
  await t.wait(500);
  // the final step onto the glowing pad: a tap on its top, as a player does
  const to = await t.play((p) => p.level.solution[p.level.solution.length - 1].to);
  const pt = await t.play((p, id) => p.tilePoint(id), to);
  await t.tap(pt.x, pt.y);
}

export default {
  cases: [{
    id: 'win',
    expect: 'win',
    note: 'Island 15 (Paradox Peak) cleared: the hero steps onto the last pad and the run finishes.',
    timeout: 30000,
    run: async (t) => {
      await openIsland(t, 14);
      await lastMove(t);
      // the clear panel's FINISH ends the run by itself after a moment
    },
  }, {
    id: 'banked',
    expect: 'banked',
    note: 'Run banked: island 1 cleared, then END RUN on the island map (E twice) keeps the points.',
    timeout: 30000,
    run: async (t) => {
      await openIsland(t, 0);
      await lastMove(t);
      await t.until((p) => p.mode === 'clear' && !p.busy, null, 15000);
      await t.wait(600);
      // back to the island map, then END RUN twice
      await t.key('KeyM');
      await t.until((p) => p.mode === 'map', null, 5000);
      await t.wait(600);
      await t.key('KeyE', 60);
      await t.wait(500);
      await t.key('KeyE', 60);
    },
  }],
};
