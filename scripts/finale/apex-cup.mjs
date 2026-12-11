// Apex Cup is a championship: the run ends when a 4th place takes the last entry, or when the Gold
// Cup's standings close after its fourth race (games/apex-cup/GDD.md). The recipe sets the run up
// on the edge of each, puts every car on its last lap a few car lengths from the line (the
// `lineUp` test hook) and lets the race, the results and the standings play out through the game's
// own code; the panels are closed with Enter like a player would.
const raceOn = (p) => p.phase === 'race' && p.race && p.race.time > 0.5;

export default {
  cases: [
    {
      id: 'lose',
      expect: 'lose',
      note: 'Last entry: the three rivals cross the line ahead of the player, 4th place costs the last entry.',
      timeout: 120000,
      run: async (t) => {
        await t.until(raceOn, null, 90000);
        await t.play((p) => {
          p.run.entries = 1; p.hud.setLives(1, 3);
          p.run.bank = 2400; p.setScore(415);
          // the player sits well behind the three rivals on the last lap and does not drive
          p.lineUp([22, 3, 5, 7]);
          p.player.vx = p.player.vz = 0;
          p.autopilot = false;
        });
        await t.until((p) => p.phase === 'results', null, 90000);
        await t.wait(900);
        await t.page.keyboard.press('Enter');
      },
    },
    {
      id: 'win',
      expect: 'win',
      note: 'Gold Cup, race 4: the player leads the cup and wins the Apex Grand Prix; the standings crown the champion.',
      timeout: 160000,
      run: async (t) => {
        await t.until(raceOn, null, 90000);
        // the last race of the championship: the Gold Cup's fourth circuit
        await t.play((p) => {
          p.run.cup = 2; p.run.race = 3; p.run.points = [26, 20, 18, 12];
          p.run.trophies = [1, 2]; p.run.bank = 5200; p.setScore(2650);
          p.startRace();
        });
        await t.until(raceOn, null, 120000);
        await t.play((p) => { p.autopilot = true; p.lineUp([3, 10, 13, 16]); });
        await t.until((p) => p.phase === 'results', null, 120000);
        await t.wait(900);
        await t.page.keyboard.press('Enter');
        await t.until((p) => p.phase === 'standings', null, 30000);
        await t.wait(1400);
        await t.page.keyboard.press('Enter');
      },
    },
  ],
};
