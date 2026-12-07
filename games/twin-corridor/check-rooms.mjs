// Room checker (a dev tool, not bundled): solves every room with the game's own rules (sim.ts),
// prints its par (the fewest actions) and a shortest solution, and fails when a room cannot be
// solved or when its stored par or solution is stale.
// Run: npx tsx games/twin-corridor/check-rooms.mjs [--write] [room numbers]
//   --write  writes the found par and solution back into rooms.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOMS } from './rooms.ts';
import { applyToken, cloneState, derive, parseRoom, solve } from './sim.ts';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const write = args.includes('--write');
const only = args.filter((a) => /^\d+$/.test(a)).map(Number);
let failed = 0;
let src = readFileSync(join(here, 'rooms.ts'), 'utf8');

ROOMS.forEach((def, i) => {
  if (only.length && !only.includes(i + 1)) return;
  const room = parseRoom(def);
  const t0 = Date.now();
  const sol = solve(room);
  const ms = Date.now() - t0;
  if (!sol) {
    console.log(`FAIL room ${i + 1} ${def.name.en}: no solution`);
    failed++;
    return;
  }
  // replay the solution: what it uses
  const s = cloneState(room.start);
  const used = new Set();
  let a = 0, b = 0;
  for (const tok of sol) {
    used.add(applyToken(room, s, tok));
    tok[0] === 'a' ? a++ : b++;
    const d = derive(room, s);
    if (d.pressed.size) used.add('plate');
    if (d.lit.size) used.add('crystal');
    if (d.open.size) used.add('open');
  }
  const solved = derive(room, s).solved;
  const solStr = sol.join(' ');
  const stale = def.par !== sol.length || def.sol !== solStr;
  console.log(`${solved ? 'ok  ' : 'FAIL'} ${String(i + 1).padStart(2)} ${def.name.en.padEnd(22)} par ${String(sol.length).padStart(3)} A${a}/B${b} ${String(ms).padStart(6)} ms [${[...used].join(' ')}]${stale ? '  (stale)' : ''}`);
  if (args.includes('--sol')) console.log('     ' + solStr);
  // what the room cannot be solved without: walled in, it must have no solution
  for (const need of def.needs ?? []) {
    const ch = need === 'lever' ? 'L' : 'o';
    const walled = parseRoom({ grid: def.grid.map((r) => r.split(ch).join('#')) });
    if (solve(walled)) {
      console.log(`FAIL room ${i + 1} ${def.name.en}: solvable without its ${need}`);
      failed++;
    }
  }
  if (!solved) failed++;
  if (stale && write) {
    let n = -1;
    src = src.replace(/par: \d+, sol: '[^']*'/g, (m) => (++n === i ? `par: ${sol.length}, sol: '${solStr}'` : m));
  } else if (stale) failed++;
});
if (write) writeFileSync(join(here, 'rooms.ts'), src);
console.log(failed ? `\n${failed} problem(s)` : '\nall rooms ok');
process.exit(failed ? 1 : 0);
