// Belt Works: checks every level (npx tsx scripts/check-belt-works.ts): the maps parse, the
// solution ships every order, an empty floor fails, the hint lays a solved floor in the end, and
// drawing, taking back and undoing a stroke behave.
import { Board } from '../games/belt-works/board';
import { LEVELS } from '../games/belt-works/levels';

let bad = 0;
const fail = (msg: string): void => { bad++; console.log('FAIL ' + msg); };

for (const def of LEVELS) {
  let b: Board;
  try { b = new Board(def); } catch (e) { fail(String(e)); continue; }
  if (def.sol.length !== def.map.length) fail(`L${def.id}: solution has ${def.sol.length} rows, map ${def.map.length}`);
  def.sol.forEach((row, z) => { if (row.length !== def.map[z].length) fail(`L${def.id}: solution row ${z} length`); });
  for (const d of b.docks) if (d.face < 0) fail(`L${def.id}: door ${d.id} has no open side`);
  const empty = b.outcome();
  if (empty.ok) fail(`L${def.id}: solved with no belts`);
  const out = b.outcome(b.sol);
  if (!out.ok) {
    fail(`L${def.id}: solution fails: ${JSON.stringify(out.fail)}`);
    for (const tr of b.trips(b.sol)) console.log('  trip', tr.src, JSON.stringify(tr.end), tr.steps.map((s) => `${s.x},${s.z}`).join(' '));
    continue;
  }
  // the hint alone gets there
  let guard = 0;
  while (!b.solved() && guard++ < 40) if (!b.hint().length) break;
  if (!b.solved()) fail(`L${def.id}: hints do not solve it`);
  // the run's length stays short enough to watch
  console.log(`L${String(def.id).padStart(2)} ${b.W}x${b.H} par ${String(b.par).padStart(2)} sources ${b.sources.length} doors ${b.docks.length} run ${out.time.toFixed(1)}s hints ${guard}`);
}

// drawing
{
  const b = new Board(LEVELS[0]);
  b.beginStroke(0, 2);
  b.strokeTo(6, 2);
  b.endStroke();
  if (!b.solved()) fail('stroke from the hopper to the door does not solve level 1');
  b.beginStroke(5, 2); b.endStroke();
  if (b.beltCount !== 4) fail(`tap did not erase (${b.beltCount})`);
  b.undo();
  if (b.beltCount !== 5) fail(`undo after erase (${b.beltCount})`);
  b.clear();
  b.beginStroke(0, 2); b.strokeTo(4, 2); b.strokeTo(2, 2); b.endStroke();
  if (b.beltCount !== 2) fail(`taking back a stroke (${b.beltCount})`);
  b.undo();
  if (b.beltCount !== 0) fail(`undo of a stroke (${b.beltCount})`);
}

console.log(bad ? `${bad} problem(s)` : 'all levels ok');
process.exit(bad ? 1 : 0);
