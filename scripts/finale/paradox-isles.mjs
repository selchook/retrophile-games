// Paradox Isles: 40 islands in 8 chapters and no fail state. The last island of chapters 1-7 opens
// the in-game chapter-complete panel (REPLAY / CONTINUE), which is not an ending: the session goes
// on. Clearing island 40 shows the clear card with one button (FINISH), and that button or its
// timer calls finishChapter(): endGame({ win: true }) at games/paradox-isles/PlayScene.ts:624.
// There is no loss (games/paradox-isles/GDD.md).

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
    note: 'Island 40 (Starlight Crown) cleared: the hero steps onto the last pad and FINISH ends the campaign.',
    timeout: 30000,
    run: async (t) => {
      await openIsland(t, 39);
      await lastMove(t);
      // the clear card's FINISH ends the session by itself after a moment
    },
  }],
};
