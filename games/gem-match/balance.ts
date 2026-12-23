// Balance bench for the adaptive levels: bots of four strengths play many runs in a row on the
// game's own match rules (logic.ts) and level numbers (adapt.ts), with the designed levels and with
// the adaptive ones. npx tsx games/gem-match/balance.ts [players] [bot]
// Not modelled: the double move and (except for the expert) the combo move, so real players do
// a little better than their bot.
import { COLS, ROWS, findGroups, findMoves, type Special, type Cell } from './logic';
import { CONTINUE_MOVES, LEVELS, levelTarget, needsGift, givesMoves, skillDelta, TUNE } from './adapt';

declare const process: { argv: string[] };

interface G { c: number; s: Special }
type Board = (G | null)[][];
let seed = 1;
const rnd = (): number => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
const int = (n: number): number => Math.floor(rnd() * n);
const at = (b: Board) => (r: number, c: number): number => b[r]?.[c]?.c ?? -9;
const colours = (b: Board): number[][] => b.map((row) => row.map((g) => g?.c ?? -9));

function fresh(colors: number, old: Board | null): Board {
  let b: Board;
  do {
    b = [];
    for (let r = 0; r < ROWS; r++) {
      b.push([]);
      for (let c = 0; c < COLS; c++) {
        let k: number;
        do k = int(colors);
        while ((c >= 2 && b[r][c - 1]!.c === k && b[r][c - 2]!.c === k) || (r >= 2 && b[r - 1][c]!.c === k && b[r - 2][c]!.c === k));
        b[r].push({ c: k, s: '' });
      }
    }
  } while (!findMoves(colours(b), 1).length);
  old?.forEach((row, r) => row.forEach((g, c) => { if (g?.s) b[r][c] = { c: g.s === 'rainbow' ? -1 : b[r][c]!.c, s: g.s }; }));
  return b;
}

/** The clear set with every special in it fired, as PlayScene.expandSpecials. */
function expand(b: Board, clear: Set<string>, colors: number, aim: Map<string, number>): void {
  const fired = new Set<string>();
  for (let more = true; more;) {
    more = false;
    for (const k of [...clear]) {
      if (fired.has(k)) continue;
      const [r, c] = k.split(',').map(Number), g = b[r][c];
      if (!g?.s) continue;
      fired.add(k); more = true;
      if (g.s === 'h') for (let i = 0; i < COLS; i++) clear.add(`${r},${i}`);
      else if (g.s === 'v') for (let i = 0; i < ROWS; i++) clear.add(`${i},${c}`);
      else if (g.s === 'bomb') { for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (b[r + y]?.[c + x]) clear.add(`${r + y},${c + x}`); }
      else {
        const n = new Array(colors).fill(0);
        b.forEach((row) => row.forEach((x) => { if (x && x.c >= 0) n[x.c]++; }));
        const t = aim.get(k) ?? n.indexOf(Math.max(...n));
        b.forEach((row, y) => row.forEach((x, z) => { if (x?.c === t) clear.add(`${y},${z}`); }));
      }
    }
  }
}

/** Swaps and resolves; `drop` false stops after the first burst (a bot looking ahead). Returns the points. */
function play(b: Board, a: Cell, z: Cell, colors: number, drop = true): number {
  const ga = b[a.r][a.c]!, gz = b[z.r][z.c]!;
  b[a.r][a.c] = gz; b[z.r][z.c] = ga;
  let forced: Set<string> | null = null, focus: Cell = z, pts = 0;
  let aim = new Map<string, number>();
  if (ga.s === 'rainbow' || gz.s === 'rainbow') {
    forced = new Set();
    if (ga.s === gz.s) b.forEach((row, r) => row.forEach((_, c) => forced!.add(`${r},${c}`)));
    else {
      const other = ga.s === 'rainbow' ? gz : ga;
      b.forEach((row, r) => row.forEach((x, c) => { if (x?.c === other.c) forced!.add(`${r},${c}`); }));
      const rk = ga.s === 'rainbow' ? `${z.r},${z.c}` : `${a.r},${a.c}`;
      forced.add(rk); aim.set(rk, other.c);
    }
  }
  for (let chain = 1; chain < 40; chain++) {
    const groups = forced ? [] : findGroups(at(b));
    if (!forced && !groups.length) break;
    const clear = new Set<string>(forced ?? []);
    const made: Array<{ k: string; s: Special }> = [];
    for (const g of groups) {
      g.cells.forEach((k) => clear.add(k));
      if (g.special) made.push({ k: g.cells.includes(`${focus.r},${focus.c}`) ? `${focus.r},${focus.c}` : g.anchor.join(','), s: g.special });
    }
    forced = null; focus = { r: -1, c: -1 };
    expand(b, clear, colors, aim); aim = new Map();
    pts += clear.size * 10 * chain + made.length * 50;
    for (const k of clear) {
      const [r, c] = k.split(',').map(Number), m = made.find((x) => x.k === k);
      if (m) b[r][c] = { c: m.s === 'rainbow' ? -1 : b[r][c]!.c, s: m.s };
      else b[r][c] = null;
    }
    if (!drop) break;
    for (let c = 0; c < COLS; c++) {
      const col = b.map((row) => row[c]).filter(Boolean) as G[];
      for (let r = ROWS - 1; r >= 0; r--) b[r][c] = col.pop() ?? { c: int(colors), s: '' };
    }
  }
  return pts;
}

/** A bot looks at `look` of the possible moves and takes the one that bursts most at once. */
interface Bot { name: string; look: number; combo: number }
const BOTS: Bot[] = [{ name: 'beginner', look: 1, combo: 0 }, { name: 'casual', look: 3, combo: 0 }, { name: 'good', look: 99, combo: 0 }, { name: 'expert', look: 99, combo: 0.6 }];

const RATE: Record<number, [number, number]> = { 5: [0, 0], 6: [0, 0] };
const SAVED = [0, 0];
interface Run { level: number; win: boolean; score: number; moves: number; helps: number }
function run(bot: Bot, skill: { v: number } | null, tune = TUNE): Run {
  let b: Board | null = null, score = 0, played = 0, extraRun = 0, helps = 0;
  for (let l = 0; l < LEVELS.length; l++) {
    const [base, total, colors] = LEVELS[l];
    const target = skill ? levelTarget(l, skill.v, 'adaptive', tune) : base;
    b = fresh(colors, b);
    let pts = 0, used = 0, moves = total, gifts = 0, extra = false;
    const learn = (lost: boolean): void => { if (skill) skill.v = Math.max(-1, Math.min(1, skill.v + skillDelta(skill.v, { score: pts, used, colors, lost }, tune))); };
    while (pts < target) {
      const all = findMoves(colours(b));
      if (!all.length) { b = fresh(colors, b); continue; }
      let best = all[int(all.length)], top = -1;
      for (let i = 0; i < Math.min(bot.look, all.length); i++) {
        const m = bot.look >= all.length ? all[i] : all[int(all.length)];
        const v = bot.look === 1 ? 0 : play(b.map((r) => r.slice()), m[0], m[1], colors, false);
        if (v > top) { top = v; best = m; }
      }
      const got = play(b, best[0], best[1], colors) + (rnd() < bot.combo ? 130 : 0);
      pts += got; score += got; RATE[colors][0] += got; RATE[colors][1]++; moves--; used++; played++;
      if (pts >= target) break;
      if (moves <= 0) {
        if (skill && givesMoves({ target, score: pts, usedHere: extra, usedRun: extraRun }, tune)) { moves += tune.extraMoves; extra = true; extraRun++; helps++; continue; }
        // how often a rewarded continue would clear the level (a random move each time)
        let extraPts = pts;
        const copy = b.map((r) => r.slice());
        for (let i = 0; i < CONTINUE_MOVES && extraPts < target; i++) {
          const ms = findMoves(colours(copy));
          if (!ms.length) break;
          const m = ms[int(ms.length)];
          extraPts += play(copy, m[0], m[1], colors);
        }
        if (skill) { SAVED[1]++; if (extraPts >= target) SAVED[0]++; }
        learn(true);
        return { level: l + 1, win: false, score, moves: played, helps };
      }
      if (skill && needsGift({ target, score: pts, moves, total, gifts, skill: skill.v }, tune)) {
        const r = int(ROWS), c = int(COLS);
        if (!b[r][c]!.s) b[r][c]!.s = (['h', 'v', 'bomb'] as Special[])[int(3)];
        gifts++; helps++;
      }
    }
    score += moves * 60;
    learn(false);
  }
  return { level: LEVELS.length, win: true, score, moves: played, helps };
}

const players = Number(process.argv[2] ?? 40), RUNS = 12;
const pct = (n: number): string => `${Math.round(n * 100)}%`;
console.log(`${players} players × ${RUNS} runs in a row\n`);
console.log('player     levels    reach  out by 3  win   moves/run  score   helps  skill');
for (const bot of BOTS.filter((b) => !process.argv[3] || b.name === process.argv[3])) for (const adaptive of [false, true]) {
  const all: Run[] = [], ends: number[] = [];
  for (let p = 0; p < players; p++) {
    const skill = adaptive ? { v: 0 } : null;
    for (let i = 0; i < RUNS; i++) all.push(run(bot, skill));
    if (skill) ends.push(skill.v);
  }
  const avg = (f: (r: Run) => number): number => all.reduce((s, r) => s + f(r), 0) / all.length;
  console.log(`${bot.name.padEnd(10)} ${(adaptive ? 'adaptive' : 'designed').padEnd(9)} ${avg((r) => r.level).toFixed(1).padStart(4)}   ${pct(avg((r) => +(!r.win && r.level <= 3))).padStart(5)}   ${pct(avg((r) => +r.win)).padStart(5)}   ${avg((r) => r.moves).toFixed(0).padStart(5)}   ${avg((r) => r.score).toFixed(0).padStart(6)}  ${avg((r) => r.helps).toFixed(1).padStart(4)}  ${ends.length ? (ends.reduce((a, b) => a + b, 0) / ends.length).toFixed(2) : ''}`);
  if (process.argv[3] && adaptive) console.log(`  points per move: ${[5, 6].map((c) => `${c} colours ${(RATE[c][0] / Math.max(1, RATE[c][1])).toFixed(0)}`).join(', ')}; ${pct(SAVED[0] / Math.max(1, SAVED[1]))} of the losses are cleared with ${CONTINUE_MOVES} more moves`);
}
