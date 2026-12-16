// Level checker (a dev tool, not bundled): solves every level with the game's own rules
// (model.ts), prints its par (the fewest steps and clicks that collect every gem and reach the
// goal) and a shortest solution, and fails when a level cannot be solved, a gem cannot be
// reached, or the stored par or solution in levels.ts is stale or does not replay.
// Run: npx tsx games/paradox-isles/check-levels.mjs [--write] [--map] [level numbers]
//   --write  writes the found par and solution back into levels.ts
//   --map    prints each level's screen cells (rows v, columns u): the height of every standable
//            top, S start, G goal, * gem, K key, o plate, T a totem's head, H a ladder's top,
//            R a raft, D a moon gate, s / m a sun / moon stone, and the visual joins, ladders and
//            open gates
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEVELS, LEVEL_SPECS } from './levels.ts';
import { allGems, GeoCache, initialState, replay, solve } from './model.ts';
import { encodeSolution } from './builder.ts';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const write = args.includes('--write');
const showMap = args.includes('--map');
const showIds = args.includes('--ids');
const only = args.filter((a) => /^\d+$/.test(a)).map(Number);
let failed = 0;
let src = readFileSync(join(here, 'levels.ts'), 'utf8');

function map(level, s) {
  const g = new GeoCache(level).of(s);
  const cells = new Map();
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const t of g.tiles.values()) {
    const b = level.blocks[t.id];
    let c = String(t.pos[2] < 0 ? '-' : t.pos[2]);
    if (t.id === s.hero) c = 'S';
    else if (b.item?.kind === 'goal') c = 'G';
    else if (level.gems.includes(t.id)) c = '*';
    else if (b.item?.kind === 'key') c = 'K';
    else if (b.item?.kind === 'plate') c = 'o';
    else if (level.mechs.some((m) => m.kind === 'totem' && m.blocks.includes(t.id))) c = 'T';
    else if (level.ladders.some((l) => l.block === t.id)) c = 'H';
    else if (level.doors.some((d) => d.a === t.id || d.b === t.id)) c = 'D';
    else if (b.group !== undefined && level.mechs[b.group].kind === 'track') c = 'R';
    else if (b.phase !== undefined) c = b.phase ? 'm' : 's';
    cells.set(`${t.cell[0]},${t.cell[1]}`, showIds ? String(t.id).padStart(2) : c + (t.shows[0] && t.shows[1] ? ' ' : t.shows[0] ? '<' : '>'));
    u0 = Math.min(u0, t.cell[0]); u1 = Math.max(u1, t.cell[0]); v0 = Math.min(v0, t.cell[1]); v1 = Math.max(v1, t.cell[1]);
  }
  const lines = [];
  lines.push('      ' + Array.from({ length: u1 - u0 + 1 }, (_, i) => String(u0 + i).padStart(3)).join(''));
  for (let v = v0; v <= v1; v++) {
    let row = String(v).padStart(4) + '  ';
    for (let u = u0; u <= u1; u++) row += ' ' + (cells.get(`${u},${v}`) ?? ' .');
    lines.push(row);
  }
  const vis = g.joins.filter((j) => j.visual).map((j) => `${j.a}~${j.b}`);
  lines.push(`      visual joins: ${vis.join(' ') || 'none'}`);
  if (level.ladders.length) lines.push(`      ladders: ${g.ladders.map((l) => `${l.a}${l.visual ? '~' : '-'}${l.b}`).join(' ') || 'none'}`);
  if (level.doors.length) lines.push(`      gates: ${g.doors.map((d) => `${d.a}=${d.b}`).join(' ') || 'none'}`);
  return lines.join('\n');
}

LEVELS.forEach((level, i) => {
  if (only.length && !only.includes(i + 1)) return;
  const t0 = Date.now();
  const start = initialState(level);
  if (showMap) console.log(`\nlevel ${i + 1} ${level.name.en}\n${map(level, start)}`);
  const goalOnly = solve(level, start, 0);
  const full = solve(level, start, allGems(level));
  const ms = Date.now() - t0;
  if (!goalOnly || !full) {
    console.log(`FAIL level ${i + 1} ${level.name.en}: ${!goalOnly ? 'goal unreachable' : 'not every gem can be collected on the way'}`);
    failed++;
    return;
  }
  // every gem on its own must be reachable too (each counts)
  level.gems.forEach((_, gi) => {
    if (!solve(level, start, 1 << gi)) { console.log(`FAIL level ${i + 1}: gem ${gi} unreachable`); failed++; }
  });
  const used = new Set(full.actions.filter((a) => a.t === 'mech').map((a) => (a.t === 'mech' ? a.m : -1)));
  const sol = encodeSolution(full.actions);
  const stale = level.par !== full.actions.length || encodeSolution(level.solution) !== sol;
  const rep = replay(level, level.solution);
  const replayOk = rep.failedAt < 0 && rep.state.won && rep.state.gems === allGems(level);
  console.log(`${stale || !replayOk ? 'STALE' : 'ok   '} level ${String(i + 1).padStart(2)} ${level.name.en.padEnd(22)} par ${String(full.actions.length).padStart(3)} (goal only ${goalOnly.actions.length}), gems ${level.gems.length}, mechanisms used ${[...used].join(',') || '-'} of ${level.mechs.length}, ${full.states} states, ${ms} ms`);
  if (showMap) console.log(`      solution: ${sol}`);
  if (write) {
    const spec = LEVEL_SPECS[i];
    const marker = `name: { en: '${spec.name.en}'`;
    const at = src.indexOf(marker);
    if (at < 0) { console.log(`  cannot find level ${i + 1} in levels.ts`); failed++; return; }
    const end = src.indexOf('build:', at);
    const head = src.slice(at, end)
      .replace(/par: \d+/, `par: ${full.actions.length}`)
      .replace(/solution: '[^']*'/, `solution: '${sol}'`);
    src = src.slice(0, at) + head + src.slice(end);
  } else if (stale || !replayOk) failed++;
});
if (write) writeFileSync(join(here, 'levels.ts'), src);
console.log(failed ? `\n${failed} problem(s)` : '\nall levels solvable, stored solutions current');
process.exit(failed ? 1 : 0);
