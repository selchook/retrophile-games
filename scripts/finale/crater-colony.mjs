// Crater Colony: a run is the sector map plus any number of sectors. It ends when a sector's
// supplies run out below its target or nothing in the hand can be built anywhere (losses), with
// END RUN on the map (the run's score banked, not a win) or by going on (FINISH) from sector 8's
// sector-secured card (a win only when sectors 1-7 were secured in the same run, otherwise banked)
// (games/crater-colony/GDD.md).

/** Starts sector n through the game's own loader and waits for play. */
async function enter(t, n, score) {
  await t.until((p) => p.phase === 'map' && p.panel, null, 30000);
  await t.play((p, a) => { p.meta.unlocked = Math.max(p.meta.unlocked, a.n); p.setScore(a.score); p.startSector(a.n); }, { n, score });
  await t.until((p) => p.phase === 'intro', null, 30000);
  await t.key('Space');
  await t.until((p) => p.phase === 'play', null, 20000);
  await t.wait(800);
}

/** Selects hand slot `slot` and puts the cursor on its best legal cell, as the keys do. */
async function aim(t, slot) {
  return t.play((p, a) => {
    p.sel = a;
    const cells = p.colony.legalCells(p.colony.hand[a]);
    p.cursor = cells.sort((x, y) => p.colony.preview(p.colony.hand[a], y).gain - p.colony.preview(p.colony.hand[a], x).gain)[0];
    p.refresh();
    return cells.length;
  }, slot);
}

/** Sector 8: the autopilot builds (with a deep supply deck, so it cannot run dry) until the target
 *  is reached, then FINISH on the sector-secured card. */
async function lastSector(t, score) {
  await enter(t, 8, score);
  await t.play((p) => { p.colony.deck.push('hab', 'green', 'hab', 'green', 'power', 'lab', 'dish', 'hab', 'green', 'hab', 'green', 'power'); });
  for (let i = 0; i < 40 && (await t.play((p) => p.phase === 'play' && p.colony.state === 'play')); i++) {
    await t.play(() => window.__cc.step(1));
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
    note: 'OUT OF SUPPLIES: the last card in hand is built below the target with the deck empty.',
    run: async (t) => {
      await enter(t, 3, 1640);
      // a few builds in, then the supplies down to one card in hand
      await t.play(() => window.__cc.step(4));
      await t.wait(1200);
      await t.play((p) => { p.colony.deck.length = 0; p.colony.hand.splice(1); p.refresh(); });
      await aim(t, 0);
      await t.wait(600);
      await t.key('Space');
      await t.until((p) => p.isOver, null, 30000);
    },
  }, {
    id: 'lose-room',
    expect: 'lose',
    note: 'NO ROOM TO BUILD: meteor craters leave one free cell beside the base; building there leaves nowhere for the next cards.',
    run: async (t) => {
      await enter(t, 7, 4210);
      await t.play(() => window.__cc.step(3));
      await t.wait(1200);
      // every free cell but the best one beside the base has been cratered by the showers
      await t.play((p) => {
        const s = p.colony, card = s.hand[0];
        const keep = s.legalCells(card).sort((x, y) => s.preview(card, y).gain - s.preview(card, x).gain)[0];
        s.cells.forEach((k, i) => { if (i !== keep && !k.mod && !k.rail && k.g !== 'rock') k.g = 'crater'; });
        s.cells.forEach((k) => { if (k.g === 'rock') k.g = 'crater'; });
        s.reach = null;
        p.view.build(s);
        p.sel = 0; p.cursor = keep; p.refresh();
      });
      await t.wait(800);
      await t.key('Space');
      await t.until((p) => p.isOver, null, 30000);
    },
  }, {
    id: 'win',
    expect: 'win',
    note: 'THE MOON IS HOME!: sectors 1-7 secured earlier in this run, then sector 8 reaches its target and FINISH is pressed.',
    timeout: 30000,
    run: async (t) => {
      // the run so far: every sector before the last secured once (the run's own record of them)
      await t.until((p) => p.phase === 'map' && p.panel, null, 30000);
      await t.play((p) => { for (let n = 1; n < 8; n++) { p.runScore.begin(n); p.runScore.add(700 + n * 90); p.runScore.clear(); } });
      await lastSector(t, 8540);
    },
  }, {
    id: 'final',
    expect: 'banked',
    note: 'FINAL SECTOR BUILT!: a fresh run goes straight to the unlocked sector 8 and secures it; only a full-campaign run is a win.',
    timeout: 30000,
    run: async (t) => {
      await lastSector(t, 0);
    },
  }, {
    id: 'endrun',
    expect: 'banked',
    note: 'RUN OVER: the player presses END RUN on the sector map after securing some sectors.',
    run: async (t) => {
      await t.until((p) => p.phase === 'map' && p.panel, null, 30000);
      await t.play((p) => { p.meta.unlocked = Math.max(p.meta.unlocked, 5); p.setScore(3120); p.levelN = 5; p.openMap(); });
      await t.wait(1500);
      // tap END RUN: the map's lowest, right-most button
      const at = await t.play((p) => {
        const f = p.panel.focus.map((x) => x.btn.getBounds());
        const b = f.sort((a, b) => b.centerY - a.centerY || b.centerX - a.centerX)[0];
        return [b.centerX, b.centerY];
      });
      await t.tap(at[0], at[1]);
    },
  }],
};
