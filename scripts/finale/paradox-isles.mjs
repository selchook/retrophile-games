// Paradox Isles: 25 islands in 5 chapters and no fail state. Clearing a chapter's last island
// shows the clear card with one button, and that button (or its timer) calls finishChapter():
// island 25 is the win (endGame({ win: true }), games/paradox-isles/PlayScene.ts:577), the last
// island of chapters 1-4 banks the campaign total under the chapter's heading
// (endGame({ banked: true }), games/paradox-isles/PlayScene.ts:578); there is no loss
// (games/paradox-isles/GDD.md).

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
    note: 'Island 25 (Ember Crown) cleared: the hero steps onto the last pad and FINISH ends the campaign.',
    timeout: 30000,
    run: async (t) => {
      await openIsland(t, 24);
      await lastMove(t);
      // the clear card's FINISH ends the session by itself after a moment
    },
  }, {
    id: 'chapter',
    expect: 'banked',
    note: 'Chapter complete: island 20 (Lighthouse, the Lagoon\'s last) cleared, CONTINUE banks the campaign total.',
    timeout: 30000,
    run: async (t) => {
      await openIsland(t, 19);
      await lastMove(t);
      await t.until((p) => p.mode === 'clear' && !p.busy, null, 15000);
      await t.wait(900);
      // the card's one button: CONTINUE (Enter)
      await t.key('Enter', 60);
    },
  }],
};
