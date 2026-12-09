// Ayvago Winter Cup: a five-event winter cup that always ends in the podium ceremony. The player
// tops the standings (CHAMPION!, win) or finishes 2nd-4th (loss) (games/winter-cup/GDD.md). The
// game's own autopilot (?autoplay) plays the last event, the laser biathlon (a mass start, two laps,
// a prone and a standing bout, the home stretch), and presses READY / NEXT; ?speed=4 runs the cup
// four times faster on a slow software-WebGL machine.

/** Jumps to the fifth event with the player's marks in the first four, then lets the cup finish. */
async function lastEvent(t, mine) {
  await t.until((p) => p.phase === 'card' && p.panel, null, 30000);
  // the game's test hook: the earlier events as if they had been run with these marks
  await t.play((p, m) => p.skipTo(4, m.map((v) => (v === null ? NaN : v))), mine);
  await t.until((p) => p.event?.id === 'biathlon', null, 20000);
  // the autopilot skis the race and shoots both bouts; wait for the ceremony
  await t.until((p) => p.phase === 'podium' || p.phase === 'end', null, 230000);
}

export default {
  query: '&autoplay&speed=4',
  cases: [{
    id: 'win',
    expect: 'win',
    note: 'CHAMPION!: after the laser biathlon, the fifth event, the player tops the cup standings.',
    timeout: 60000,
    run: async (t) => {
      // cup-record marks in skating, the ski jump and the two-run totals of bobsleigh and slalom
      await lastEvent(t, [31.5, 300, 64.0, 62.0]);
    },
  }, {
    id: 'lose',
    expect: 'lose',
    note: 'YOU FINISHED 4th: no mark in the first four events, so the player ends off the top of the standings.',
    timeout: 60000,
    run: async (t) => {
      await lastEvent(t, [null, null, null, null]);
    },
  }],
};
