// Purple Sector: the balance of Adaptive (no Phaser, no three.js). One bot plays a run of races, the
// rivals' pace following it, and the same races at the fixed middle pace beside them: a weak driver must
// come to the front half, a strong one must still be fought, and a better driver must score more.
// Run: npx tsx games/purple-sector/balance.ts <skill of the bot, .80 .. .99> [races]
import { learn, paceMark, tuneFor, worth } from './adapt';
import { botInput } from './bot';
import { CIRCUITS } from './circuits';
import { clamp } from './defs';
import { NO_INPUT, Session } from './race';
import { raceScore } from './score';
import { trackOf } from './track';

declare const process: { argv: string[] };
const bot = +(process.argv[2] ?? 0.94), races = +(process.argv[3] ?? 14);
function race(i: number, skill: number): { place: number; out: boolean; score: number; delta: number } {
  const track = trackOf(CIRCUITS[(i * 3) % CIRCUITS.length]), s = new Session({ track, kind: 'race', laps: 3, team: 'quince', tyre: 'soft', weather: 'dry', tune: tuneFor(skill), seed: 40 + i, brakeHelp: false, manual: false, playerName: '' });
  while (!s.me.done && !(s.me.out && s.me.outT > 1) && s.time < 900) s.update(1 / 60, s.phase === 'run' ? botInput(s, bot) : NO_INPUT);
  const all = s.classify(), place = all.findIndex((x) => x.car.human) + 1, out = s.me.out;
  return { place, out, score: out ? 0 : raceScore({ place, start: 8, laps: 3, clean: false, best: s.me.best, ideal: track.ideal, worth: worth(skill) }).total, delta: learn({ place, cars: all.length, out, best: s.me.best, rivals: all.filter((x) => !x.car.human).map((x) => x.car.best) }) };
}
let skill = 0, line = ''; const half = Math.floor(races / 2), sum = { place: 0, score: 0 }, flat = { place: 0, score: 0 };
for (let i = 0; i < races; i++) {
  const a = race(i, skill), f = race(i, 0); line += ` ${paceMark(skill)}:P${a.place}${a.out ? 'x' : ''}`; skill = clamp(skill + a.delta, -1, 1);
  if (i >= half) { sum.place += a.place; sum.score += a.score; flat.place += f.place; flat.score += f.score; }
}
const n = races - half; console.log(`bot ${bot.toFixed(2)}  second half: adaptive P${(sum.place / n).toFixed(1)} ${(sum.score / n).toFixed(0)} points, fixed P${(flat.place / n).toFixed(1)} ${(flat.score / n).toFixed(0)} points  skill ${skill.toFixed(2)} |${line}`);
