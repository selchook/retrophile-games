// Purple Sector: each mode ends at its natural finish with a title for the result, or a crash takes a
// wheel off and the race is over (games/purple-sector/GDD.md). The online endings need two pages:
// scripts/mp-harness.mjs. The autopilot drives the player's car through the game's own
// simulation to the last metres, then the flag, the results and ENTER do the rest.

/** Drives a plan to about 110 m before its last line; `fast` rivals keep their pace, the others are slowed. */
async function drive(t, { plan, mode, skill, fast = 11, season = null, spoil = false }) {
  await t.until((p) => window.__ps && p.panel && !p.panel.closed, null, 40000);
  await t.play((p, a) => {
    const ps = window.__ps;
    if (a.season) p.meta.season = { team: p.meta.team, seed: 11, round: 7, points: a.season, score: a.season[0] * 100, places: [2, 1, 3, 1, 4, 2, 1], grid: [3, 1, 0, 2, 4, 5, 6, 7, 8, 9, 10, 11] };
    ps.go({ seed: 11, ...a.plan, ...(a.season ? { grid: p.meta.season.grid } : {}) }, 0, a.skill, a.mode);
    p.ss.cars.forEach((c) => { if (c.id > a.fast) c.pace *= 0.9; });
    const end = a.plan.laps * p.ss.track.len - 110;
    for (let i = 0; i < 4000 && p.ss.me.dist < end; i++) ps.adv(0.25);
    if (a.spoil) { p.laps.forEach((l) => { l.valid = false; }); p.ss.me.valid = false; }
  }, { plan, mode, skill, fast, season, spoil });
  await t.until((p) => p.phase === 'after', null, 60000);
  await t.wait(600);
  for (let i = 0; i < 60 && !(await t.play((p) => p.isOver)); i++) { await t.key('Enter'); await t.wait(700); }
}

/** A car whose suspension is bent through meets the wall at speed: the game's own crash takes the wheel off. */
async function crash(t, { plan }) {
  await t.until((p) => window.__ps && p.panel && !p.panel.closed, null, 40000);
  await t.play((p, a) => {
    const ps = window.__ps; ps.go({ seed: 11, ...a.plan }, 0, 0.92, 'race');
    for (let i = 0; i < 400 && (p.ss.me.dist < 700 || p.ss.track.inPitZone(p.ss.me.s)); i++) ps.adv(0.25);
    p.ss.me.parts.bent.fill(0.97);
    // hands off the pilot and full lock towards the wall, again and again until a wheel is gone
    for (let i = 0; i < 200 && !p.ss.me.out; i++) { const m = p.ss.me; m.v = Math.max(m.v, 45); m.h = m.dir = p.ss.track.heading(m.s) + 0.7; ps.adv(0.2); }
  }, { plan });
  await t.until((p) => p.phase === 'after' || p.panel, null, 60000);
  await t.wait(600);
  for (let i = 0; i < 60 && !(await t.play((p) => p.isOver)); i++) { await t.key('Enter'); await t.wait(700); }
}

const race = { kind: 'race', id: 'pinewood', laps: 3, weather: 'dry', tyre: 'soft' };
const last = { kind: 'race', id: 'crown', laps: 3, weather: 'dry', tyre: 'soft' };
const hot = { kind: 'trial', id: 'saltwind', laps: 3, weather: 'dry', tyre: 'soft' };
const ending = (id, expect, note, o) => ({ id, expect, note, timeout: 60000, run: (t) => drive(t, o) });

export default {
  cases: [
    ending('champion', 'win', 'CHAMPION!: the most points after the eighth race of the season.', { plan: last, mode: 'season', skill: 0.96, fast: 1, season: [168, 121, 150, 98, 90, 77, 60, 52, 41, 30, 22, 14] }),
    ending('season', 'lose', 'SEASON OVER: a rival has more points after the eighth race.', { plan: last, mode: 'season', skill: 0.92, season: [96, 121, 190, 98, 90, 77, 60, 52, 41, 30, 22, 14] }),
    // from the front of the grid: in the pack a contact may cost the wing, and the race
    ending('race-win', 'win', 'RACE WON!: first at the flag of a quick race.', { plan: { ...race, grid: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] }, mode: 'race', skill: 0.97, fast: 0 }),
    ending('race-podium', 'lose', 'PODIUM!: second or third in a quick race.', { plan: race, mode: 'race', skill: 0.95, fast: 2 }),
    ending('race-rest', 'lose', 'RACE FINISHED: fourth or lower.', { plan: race, mode: 'race', skill: 0.88 }),
    { id: 'race-out', expect: 'lose', note: 'OUT OF THE RACE: a hard crash took a wheel off (Adaptive).', timeout: 60000, run: (t) => crash(t, { plan: race }) },
    ending('purple', 'win', 'PURPLE LAP!: a hot lap under the purple time.', { plan: hot, mode: 'trial', skill: 0.985 }),
    ending('trial', 'lose', 'LAPS DONE: three hot laps, none under the purple time.', { plan: hot, mode: 'trial', skill: 0.86 }),
    ending('trial-void', 'lose', 'LAPS DONE with no valid lap: score 0.', { plan: hot, mode: 'trial', skill: 0.9, spoil: true }),
  ],
};
