// Firefly Isle: the headless check. First the island itself: every camp, stone, firefly, acorn and
// chest can be got to from the beach on foot (hopping up ledges, never up a high wall), by swimming or by canoe, and every path can
// be walked. Then the autopilot plays a whole run on Normal through the real rules and prints when each
// lantern was lit, so the days of a run can be set by it.
//   npx tsx games/firefly-isle/check.ts [run]
import { DAY_SECONDS, N, TUNING, ci, cx } from './defs';
import { buildIsle, type Spot } from './places';
import { Sim, STEP } from './sim';
import { Nav, Player, cellOf } from './bot';

const argv = (globalThis as { process?: { argv: string[]; exitCode?: number } }).process!;
const isle = buildIsle(), w = isle.world, nav = new Nav(w);
const bad: string[] = [];
const { t } = nav.flood(cellOf(isle.start.x, isle.start.z));
const at = (s: Spot): string => `${ci(s.x)},${ci(s.z)}@${s.y.toFixed(1)}`;
// a canoe goes anywhere on the sea: from it, every beach
const shore = new Float32Array(N * N).fill(Infinity);
for (const s of isle.world.lv.keys()) if (w.lv[s] === 0 && t[s] === Infinity) { const x = cx(s % N), z = cx((s / N) | 0), d = w.coastDist(x, z); if (d > -3) { const f = nav.flood(s).t; for (let k = 0; k < f.length; k++) shore[k] = Math.min(shore[k], f[k] + 60); } }
const reach = (name: string, s: Spot, up = 3.4): void => {
  let best = Infinity, y = -99;
  const near = [s.x, s.x + 2, s.x - 2].flatMap((x) => [s.z, s.z + 2, s.z - 2].map((z) => [x, z]));
  for (const [x, z] of near) { const k = cellOf(x, z), c = Math.min(t[k], shore[k]); if (c < Infinity) { best = Math.min(best, c); y = Math.max(y, w.ground(x, z)); } }
  // the leaf and a warm wind carry the walker up where no ledges lead; a giant mushroom throws 7 m high
  if (isle.vents.some((v) => Math.hypot(v.x - s.x, v.z - s.z) < 14 && v.top > s.y + 2)) return;
  if (w.pillars.some((p) => p.bounce && Math.hypot(p.x - s.x, p.z - s.z) < 2 && s.y - p.y1 < 6.8)) return;
  if (best === Infinity) bad.push(`${name} ${at(s)} cannot be reached`); else if (s.y - Math.max(y, w.waterAt(s.x, s.z) - 0.9) > up) bad.push(`${name} ${at(s)} hangs too high (${(s.y - y).toFixed(1)} m)`);
};
isle.camps.forEach((s, n) => reach('camp ' + n, s)); isle.stones.forEach((s, n) => reach('stone ' + n, s)); isle.flies.forEach((s) => reach(`firefly ${s.id} ${s.kind}`, s));
isle.acorns.forEach((s, n) => reach('acorn ' + n, s, 2)); isle.chests.forEach((s, n) => reach('chest ' + n, s)); isle.friends.forEach((s) => reach(s.kind, s)); isle.horses.forEach((s, n) => reach('horse ' + n, s));
isle.items.farm.forEach((s, n) => reach('pumpkin ' + n, s)); isle.items.soup.forEach((s, n) => reach('mushroom ' + n, s)); reach('dog', isle.dog); isle.npcs.forEach((s) => reach(s.id, s)); reach('tree', isle.tree);
for (const p of w.paths) for (let q = 1; q < p.length; q++) {
  const [ax, az] = p[q - 1], [bx, bz] = p[q], ex = (ax + bx) / 2, ez = (az + bz) / 2;
  if (Math.abs(w.plane(ci(ax), ci(az), ex, ez) - w.plane(ci(bx), ci(bz), ex, ez)) > 0.6) bad.push(`path step at ${ci(ax)},${ci(az)}`);
}
console.log(bad.length ? bad.join('\n') : 'every place can be reached');
if (bad.length) argv.exitCode = 1;

if (argv.argv[2]) {
  const sim = new Sim(isle, { ...TUNING.normal, days: 99 }, false), me = new Player(sim);
  const clock = Date.now();
  let steps = 0;
  while (!sim.over && steps < 60 * 60 * 40 && Date.now() - clock < 55000) {
    sim.step(me.step(STEP)); steps++;
    for (const e of sim.events) if (['stone', 'hurt', 'tree', 'lost'].includes(e.e)) console.log(`${(sim.time / 60).toFixed(1)} min, day ${sim.day}: ${JSON.stringify(e)} at ${ci(sim.x)},${ci(sim.z)} flies ${sim.flies.size}`);
    sim.events.length = 0;
  }
  console.log(me.log.join('\n'));
  console.log(`${sim.treeLit ? 'WON' : 'not won'} after ${(sim.time / DAY_SECONDS).toFixed(2)} days, ${sim.score} points, ${sim.flies.size} fireflies, ${sim.hearts} hearts, target ${me.target} at ${ci(sim.x)},${ci(sim.z)} ${sim.mode}`);
}
