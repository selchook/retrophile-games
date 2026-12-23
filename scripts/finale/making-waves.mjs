// Making Waves: a regatta of four events always ends in the ceremony. The highest total wins
// (REGATTA CHAMPION!); every other place is a loss with its own title (games/making-waves/GDD.md).

/** The fourth event (the slalom) with the first three events' points in, a few metres from its line. */
async function lastEvent(t, me, best) {
  await t.until((p) => p.phase === 'harbour' && p.panel && !p.panel.closed, null, 40000);
  await t.play((p, a) => {
    p.seed = 7; // the rivals' slalom times come from it
    window.__mw.event('sunny', 3, 1);
    window.__mw.points(a.me, a.best);
    window.__mw.near(14);
  }, { me, best });
  // over the line, then the results board: ENTER goes to the ceremony
  await t.until((p) => p.phase === 'board' && p.panel && !p.panel.closed, null, 40000);
  await t.wait(900);
  for (let i = 0; i < 20 && (await t.play((p) => p.phase === 'board')); i++) { await t.key('Enter'); await t.wait(600); }
  await t.until((p) => p.phase === 'podium', null, 30000);
}

const ending = (id, expect, note, me, best) => ({ id, expect, note, timeout: 45000, run: (t) => lastEvent(t, me, best) });

export default {
  cases: [
    ending('win', 'win', 'REGATTA CHAMPION!: the highest total after the fourth event.', 2700, 2500),
    ending('second', 'lose', 'SECOND PLACE!: one rival is ahead on points.', 1805, 2060),
    ending('third', 'lose', 'THIRD PLACE!: two rivals are ahead on points.', 1735, 2060),
    ending('rest', 'lose', 'REGATTA OVER: off the podium, in front of it.', 700, 2500),
  ],
};
