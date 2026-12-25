// Istanbul Drive: a working day ends at midnight with its account (games/istanbul-drive/GDD.md). The
// recipe starts a real day, puts the clock a quarter of an hour before midnight and the money where the
// case needs it; the game's own clock, account and OK do the rest.

async function day(t, { rank, earned, foot }) {
  await t.until((p) => p.phase === 'garage' && p.panel, null, 60000);
  await t.play((p, a) => { p.meta.rank = a.rank; p.begin(false); }, { rank });
  await t.until((p) => p.phase === 'drive' && p.town.outing.stage === 'seat', null, 60000);
  if (foot) { await t.key('KeyF'); await t.until((p) => p.town.outing.stage === 'foot', null, 60000); }
  await t.play((p, a) => { p.keyHint?.close(); p.day.earned = p.day.income = a.earned; p.day.hour = 23.97; }, { earned });
  await t.until((p) => p.phase === 'end' && p.panel, null, 90000);
  await t.wait(2200);
  for (let i = 0; i < 40 && !(await t.play((p) => p.isOver)); i++) { await t.key('Enter'); await t.wait(600); }
}
const ending = (id, expect, note, o) => ({ id, expect, note, timeout: 60000, run: (t) => day(t, o) });

export default {
  cases: [
    ending('rank', 'win', 'RANK UP: the goal of the rank is reached at midnight, the next rank opens.', { rank: 0, earned: 760 }),
    ending('goal', 'win', 'GOAL REACHED: the highest rank reaches its goal.', { rank: 3, earned: 1910 }),
    ending('short', 'lose', 'DAY OVER: the day ends under the goal.', { rank: 1, earned: 410 }),
    ending('foot', 'win', 'RANK UP while the driver is out of the car: midnight ends the day there too.', { rank: 1, earned: 930, foot: true }),
  ],
};
