// Castlewright: a run is the island chart plus the islands from the one it set sail from to the
// tenth. An island ends lost when every piece is placed below its target (OUT OF PIECES) or the
// pieces left fit nowhere with the deck empty (NO PLACE LEFT); the tenth island's clear card ends
// the run with COMPLETE: a win when the run started on island 1, otherwise banked
// (games/castlewright/GDD.md).

/** Starts island n of a run that set sail from `from`, through the game's own loader, and waits for play. */
async function enter(t, n, from, score = 0) {
  await t.until((p) => p.phase === 'chart' && p.panel, null, 30000);
  await t.play((p, a) => {
    p.meta.tutorial = true;
    p.meta.unlocked = Math.max(p.meta.unlocked, a.n);
    p.setScore(a.score);
    p.runStart = a.from;
    p.startIsland(a.n);
  }, { n, from, score });
  await t.until((p) => p.phase === 'intro', null, 30000);
  await t.key('Space');
  await t.until((p) => p.phase === 'play', null, 20000);
  await t.wait(800);
}

/** Selects tray slot `slot` and puts the cursor on its weakest legal cell (no chance to reach the target). */
async function aimLow(t, slot) {
  return t.play((p, a) => {
    const s = p.island, piece = s.tray[a];
    p.sel = a;
    const cells = s.legalCells(piece);
    p.cursor = cells.sort((x, y) => s.preview(piece, x).gain - s.preview(piece, y).gain)[0];
    p.refresh();
    return cells.length;
  }, slot);
}

/** Island 10: the autopilot builds (a few spare ring pieces at the bottom of the deck) until the
 *  target is reached, then COMPLETE on the island-built card. */
async function lastIsland(t, from, score) {
  await enter(t, 10, from, score);
  await t.play((p) => { p.island.deck.push('wall', 'tower', 'wall', 'wall'); });
  for (let i = 0; i < 60 && (await t.play((p) => p.phase === 'play' && p.island.state === 'play')); i++) {
    await t.play(() => window.__cw.step(1));
    await t.wait(250);
  }
  await t.until((p) => p.phase === 'summary' && p.panel, null, 60000);
  await t.wait(2500);
  for (let i = 0; i < 20 && !(await t.play((p) => p.isOver)); i++) { await t.key('Enter'); await t.wait(1500); }
}

export default {
  cases: [{
    id: 'lose-deck',
    expect: 'lose',
    note: 'OUT OF PIECES: the last piece of island 2 is placed below the target with the deck empty.',
    run: async (t) => {
      await enter(t, 2, 1, 780);
      await t.play(() => window.__cw.step(3));
      await t.wait(1500);
      await t.play((p) => { p.island.deck.length = 0; p.island.tray.splice(1); p.refresh(); });
      await aimLow(t, 0);
      await t.wait(600);
      await t.key('Space');
      await t.until((p) => p.isOver, null, 30000);
    },
  }, {
    id: 'lose-stuck',
    expect: 'lose',
    note: 'NO PLACE LEFT: a wall goes down on island 1 and the only piece left, a banner, has no tower to fly from.',
    run: async (t) => {
      await enter(t, 1, 1);
      await t.play((p) => { p.island.deck.length = 0; p.island.tray.splice(0, p.island.tray.length, 'wall', 'banner'); p.refresh(); });
      await aimLow(t, 0);
      await t.wait(600);
      await t.key('Space');
      await t.until((p) => p.isOver, null, 30000);
    },
  }, {
    id: 'win',
    expect: 'win',
    note: 'THE KINGDOM STANDS: island 10 built in a run that set sail from island 1, then COMPLETE.',
    timeout: 90000,
    run: async (t) => lastIsland(t, 1, 21000),
  }, {
    id: 'banked',
    expect: 'banked',
    note: 'FINAL ISLAND BUILT: island 10 built in a run that set sail from island 4 (no win), then COMPLETE.',
    timeout: 90000,
    run: async (t) => lastIsland(t, 4, 14000),
  }],
};
