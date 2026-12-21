// Skate Street: the headless balance check. Every course is ridden many times by the autopilot at
// three skills (bot.ts: pro, good, casual) and by random button presses, on Normal and Easy, from a
// full stack of boards; it prints how often each finishes, the boards lost, the course score and
// the stars it earns. `--endless` rides the endless street and prints the distance and score.
// Run: npx tsx games/skate-street/balance.ts [runs] [--endless]
import { Sim } from './sim';
import { Bot, RandomBot, SKILL, type Skill } from './bot';
import { COURSES, COURSE_COUNT, STEP, tune } from './defs';

export type Who = 'pro' | 'good' | 'casual' | 'random';
export interface CourseRun { n: number; easy: boolean; who: Who; finish: number; bails: number; score: number; p25: number; stars: number; time: number; stickers: number; total: number }

export function ride(n: number, easy: boolean, who: Who, seed: number, maxT = 400): Sim {
  const sim = new Sim(n, tune(easy), seed);
  const bot = who === 'random' ? new RandomBot(seed * 31 + 7) : new Bot(sim, SKILL[who as keyof typeof SKILL] as Skill, seed * 17 + 3);
  while (!sim.over && !sim.finished && sim.time < maxT) {
    sim.step(STEP, bot.input(STEP));
    sim.events.length = 0;
  }
  return sim;
}

export function starsOf(n: number, score: number): number {
  const [s2, s3] = COURSES[n - 1].stars;
  return score >= s3 ? 3 : score >= s2 ? 2 : 1;
}

export function runCourse(n: number, easy: boolean, who: Who, runs: number): CourseRun {
  let finish = 0, bails = 0, time = 0, stars = 0, stickers = 0, total = 0;
  const scores: number[] = [];
  for (let k = 0; k < runs; k++) {
    const s = ride(n, easy, who, 100 + k * 7919);
    bails += s.bails;
    total = s.course.stickerCount;
    if (s.finished) { finish++; scores.push(s.points); time += s.time; stars += starsOf(n, s.points); stickers += s.stickers; }
  }
  scores.sort((a, b) => a - b);
  const q = (f: number) => (scores.length ? scores[Math.floor(f * (scores.length - 1))] : 0);
  return {
    n, easy, who, finish: finish / runs, bails: bails / runs, score: q(0.5), p25: q(0.25), stars: finish ? stars / finish : 0,
    time: finish ? time / finish : 0, stickers: finish ? stickers / finish : 0, total,
  };
}

const proc = (globalThis as { process?: { argv: string[] } }).process;
if (proc && proc.argv[1]?.endsWith('balance.ts')) {
  const runs = Number(proc.argv[2]) || 40;
  if (proc.argv.includes('--endless')) {
    console.log('endless  mode    player   metres p25 / p50 / p90   score p50');
    for (const easy of [false, true]) for (const who of ['pro', 'good', 'casual', 'random'] as Who[]) {
      const m: number[] = [], sc: number[] = [];
      for (let k = 0; k < runs; k++) { const s = ride(0, easy, who, 50 + k * 131, 900); m.push(Math.round(s.d)); sc.push(s.points); }
      m.sort((a, b) => a - b); sc.sort((a, b) => a - b);
      const q = (v: number[], f: number) => v[Math.floor(f * (v.length - 1))];
      console.log(`         ${easy ? 'easy  ' : 'normal'}  ${who.padEnd(7)}  ${[q(m, 0.25), q(m, 0.5), q(m, 0.9)].map((x) => String(x).padStart(6)).join(' /')}   ${q(sc, 0.5)}`);
    }
  } else {
    console.log(`runs per row: ${runs}`);
    console.log('course  mode    player   finish  bails  score p25/p50   stars  time   stickers');
    for (let n = 1; n <= COURSE_COUNT; n++) {
      for (const easy of [false, true]) for (const who of ['pro', 'good', 'casual', 'random'] as Who[]) {
        if (easy && who === 'pro') continue;
        const r = runCourse(n, easy, who, who === 'random' ? Math.max(10, runs >> 1) : runs);
        console.log(`${String(n).padStart(4)}    ${easy ? 'easy  ' : 'normal'}  ${who.padEnd(7)} ${(r.finish * 100).toFixed(0).padStart(4)}%  ${r.bails.toFixed(2).padStart(5)}  ${String(r.p25).padStart(6)}/${String(r.score).padStart(6)}  ${r.stars.toFixed(2)}  ${r.time.toFixed(0).padStart(4)}s  ${r.stickers.toFixed(0)}/${r.total}`);
      }
    }
  }
}
