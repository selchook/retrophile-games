// Purple Sector: the headless check (no Phaser, no three.js). For every circuit: the facts the screens
// show, a quick and a careful driver on hot laps, a keyboard player with brake help (keys only, slow
// reactions), races on Normal and Easy, a pit stop when the rain comes, and longer races on every tyre.
// Run: npx tsx games/purple-sector/check.ts [circuit ...]   (one process per circuit is fastest)
import { botInput } from './bot';
import { CIRCUITS, FACTS, purpleTime } from './circuits';
import { CAR, TUNING, clamp, lapText, latLimit, tyreGrip, wrapPi, type Tune, type TyreId } from './defs';
import { NO_INPUT, Session, type Input, type SessionOpts, type Weather } from './race';
import { SETUPS, setupAdvice, setupFacts, trimFor, type SetupId } from './setup';
import { trackOf, type Track } from './track';

declare const process: { argv: string[]; exitCode?: number };
let bad = 0;
const fail = (m: string): void => { bad++; console.log('  FAIL', m); };
const base = { team: 'quince' as const, tyre: 'medium' as TyreId, weather: 'dry' as Weather, seed: 7, manual: false, playerName: 'You' };
type Hands = (s: Session) => Input;

/** Keys only: the wheel is tapped towards where the road goes, seen 0.15 s late; the gas held down, the brake help on. */
function keyboard(): Hands {
  let wheel = 0; const seen: number[] = [];
  return (s) => {
    const c = s.me, t = s.track, v = Math.max(8, c.v), far = 6 + v * 0.45, look = c.s + far, p = t.point(look, t.read(t.line, look)), e = wrapPi(Math.atan2(p.x - c.x, p.z - c.z) - c.dir);
    const full = Math.min(CAR.lock * 1.15, (latLimit(v, tyreGrip(c.tyre, c.wear, s.wet)) * 1.1) / (v * v)); seen.push(clamp((-2 * Math.sin(e)) / far / full, -1, 1)); const want = seen.length > 9 ? seen.shift()! : 0, d = want - wheel, key = d > 0.18 ? 1 : d < -0.18 ? -1 : 0;
    const step = 1 / (0.16 * 60); wheel = key ? clamp(wheel + key * step, -1, 1) : Math.sign(wheel) * Math.max(0, Math.abs(wheel) - step); return { steer: wheel, gas: 1, brake: 0, boost: false };
  };
}
interface Run { s: Session; wall: number; off: number; limits: number; bumps: number; stops: number; passes: number; nan: number; ms: number }
function drive(track: Track, tune: Tune, hands: Hands, o: Partial<SessionOpts>, each?: (s: Session, e: { t: string }) => void): Run {
  const s = new Session({ track, kind: 'race', laps: 3, tune, brakeHelp: false, ...base, ...o }), r: Run = { s, wall: 0, off: 0, limits: 0, bumps: 0, stops: 0, passes: 0, nan: 0, ms: 0 }, t0 = performance.now(); let last = '';
  while (!s.me.done && !(s.me.out && s.me.outT > 1) && s.time < 1200) {
    s.update(1 / 60, s.phase === 'run' ? hands(s) : NO_INPUT);
    for (const e of s.drain()) { if (e.t === 'wall') r.wall++; if (e.t === 'off') r.off++; if (e.t === 'limits' || e.t === 'void') r.limits++; if (e.t === 'bump') r.bumps++; if (e.t === 'pitStop') r.stops++; each?.(s, e); }
    const k = s.order.map((c) => c.id).join(); if (k !== last) { r.passes++; last = k; } for (const c of s.cars) if (!isFinite(c.x + c.v + c.d)) r.nan++;
  }
  r.ms = (performance.now() - t0) / Math.max(1, s.time); if (r.nan) fail('a car left the numbers'); if (!s.me.done && !s.me.out) fail('the race never ended'); return r;
}
const place = (r: Run): number => r.s.classify().findIndex((x) => x.car.human) + 1;
const spread = (r: Run): string => { const c = r.s.classify(); return (c[c.length - 1].time - c[0].time).toFixed(0); };

/** Backwards with the wheel turned: the tail goes to the side the wheel is turned to, the nose swings the other way. */
function reverse(track: Track): void {
  for (const steer of [1, -1]) {
    const s = new Session({ track, kind: 'trial', laps: 1, tune: TUNING.normal, brakeHelp: false, ...base }), c = s.me; for (let i = 0; i < 900 && c.v > -1; i++) s.update(1 / 60, { ...NO_INPUT, brake: 1 }); const h = c.h, x = c.x, z = c.z;
    for (let i = 0; i < 50; i++) s.update(1 / 60, { ...NO_INPUT, brake: 1, steer }); const left = (c.x - x) * Math.cos(h) - (c.z - z) * Math.sin(h), turn = wrapPi(c.h - h);
    if (!(c.v < -1) || Math.sign(-left) !== steer || Math.sign(turn) !== steer) fail(`reverse, wheel ${steer > 0 ? 'right' : 'left'}: v ${c.v.toFixed(1)}, moved left ${left.toFixed(2)}, nose turned left ${turn.toFixed(2)}`);
  }
}

const ids = process.argv.slice(2);
for (const c of CIRCUITS) {
  if (ids.length && !ids.includes(c.id)) continue;
  const track = trackOf(c), f = FACTS[c.id], N = TUNING.normal, E = TUNING.easy, pct = (q: number): string => `${((q / track.ideal - 1) * 100).toFixed(1)}%`; console.log(`${c.id}  ${track.len.toFixed(0)} m  ideal ${lapText(track.ideal)}  purple ${lapText(purpleTime(c.id))}`);
  if (Math.abs(f.len - track.len) > 3 || Math.abs(f.ideal - track.ideal) > 0.05) fail(`FACTS: ${track.len.toFixed(0)} m, ideal ${track.ideal.toFixed(2)}`);
  for (const [name, hands, help] of [['pilot .99', (s: Session) => botInput(s, 0.99), false], ['pilot .94', (s: Session) => botInput(s, 0.94), false], ['keyboard', keyboard(), true]] as [string, Hands, boolean][]) {
    const r = drive(track, N, hands, { kind: 'trial', laps: 3, tyre: 'soft', brakeHelp: help });
    console.log(`  hot laps ${name}  best ${lapText(r.s.me.best)} (${pct(r.s.me.best)})  walls ${r.wall}  off ${r.off}  limits ${r.limits}  ${r.s.me.best < purpleTime(c.id) ? 'PURPLE' : ''}`);
    if (name !== 'keyboard' && r.wall) fail('the pilot hit a wall'); if (!isFinite(r.s.me.best)) fail(name + ' has no valid lap');
  }
  // the set-ups: what the engineer's sheet says is what the circuit gives, and the advice is the quickest one
  const lap = (q: SetupId): { time: number; top: number; wall: number } => { let time = 0, top = 0, wall = 0; for (const k of [0.96, 0.97, 0.98]) { const r = drive(track, N, (s) => { top = Math.max(top, s.me.v * 3.6); return botInput(s, k, false); }, { kind: 'trial', laps: 2, trim: trimFor(c.id, q) }); time += r.s.me.best / 3; wall += r.wall; } return { time, top, wall }; };
  const base3 = lap('hybrid'), sheet = SETUPS.map((q) => { const w = lap(q), say = setupFacts(c.id, q), by = w.time - base3.time; if (Math.abs(by - say.lap) > 0.03 || Math.abs(w.top - say.top) > 2) fail(`setup ${q}: lap ${by.toFixed(2)}, top ${w.top.toFixed(0)}`); if (w.wall) fail(`the pilot hits a wall with ${q}`); return { q, by, wet: track.lapWith(trimFor(c.id, q), 0.8 * trimFor(c.id, q).rain).time - track.lapWith(trimFor(c.id, 'hybrid'), 0.8).time }; });
  console.log(`  set-ups   ${sheet.map((q) => `${q.q} ${q.by.toFixed(2)} (wet ${q.wet.toFixed(2)})`).join('  ')}  advice ${setupAdvice(c.id, 'dry')}`);
  if (sheet.find((q) => q.q === setupAdvice(c.id, 'dry'))!.by > Math.min(...sheet.map((q) => q.by)) + 0.02) fail('the advice is not the quickest set-up');
  if (sheet[0].wet > -0.05) fail('Cornering is not the car for the rain');
  reverse(track);
  const out: string[] = [];
  for (const [n, tune, hands, help] of [['N .98', N, (s: Session) => botInput(s, 0.98), false], ['N .95', N, (s: Session) => botInput(s, 0.95), false], ['N .90', N, (s: Session) => botInput(s, 0.9), false], ['N keys', N, keyboard(), true], ['E keys', E, keyboard(), true]] as [string, Tune, Hands, boolean][]) { const r = drive(track, tune, hands, { brakeHelp: help }); out.push(`${n} P${place(r)} (${r.passes} passes, ${spread(r)} s, walls ${r.wall}, bumps ${r.bumps}, limits ${r.limits}, ${r.ms.toFixed(1)} ms/s)`); }
  console.log('  race 3   ' + out.join('\n           '));
  // the rain comes: the pilot calls the rain tyre when the road is wet
  const wet = drive(track, N, (s) => { if (s.wet > 0.35 && s.me.tyre !== 'rain' && !s.me.pitCall && s.me.laps < 4) s.callPit('rain'); return botInput(s, 0.93); }, { laps: 5, weather: 'rainLater', tyre: 'medium' }), stopped = wet.s.cars.filter((q) => q.stops).length;
  console.log(`  rain 5    P${place(wet)}  my stops ${wet.stops}  cars that stopped ${stopped}  rain ${wet.s.wet.toFixed(2)}  walls ${wet.wall}`); if (wet.stops !== 1) fail('the pit stop in the rain'); if (stopped < 8) fail('the rivals stay out in the rain');
  // eight laps: which tyre, one stop or none
  const long: string[] = [];
  for (const [tyre, next] of [['soft', 'soft'], ['medium', 'soft'], ['hard', null], ['medium', null]] as [TyreId, TyreId | null][]) { const r = drive(track, N, (s) => { if (next && s.me.stops === 0 && !s.me.pitCall && s.me.wear > 0.62 && s.me.laps < 7) s.callPit(next); return botInput(s, 0.94); }, { laps: 8, tyre }); long.push(`${tyre}${next ? '>' + next : ''} ${lapText(r.s.classify().find((x) => x.car.human)!.time, 1)} P${place(r)} wear ${r.s.me.wear.toFixed(2)}`); }
  console.log('  race 8    ' + long.join(' | '));
  const q = Session.quali(track, 'quince', N, 0, 4), qe = Session.quali(track, 'quince', E, 0, 4); console.log(`  qualifying  Normal ${lapText(q[0].time)} … ${lapText(q[10].time)}   Easy ${lapText(qe[0].time)} … ${lapText(qe[10].time)}`);
}
console.log(bad ? `${bad} problem(s)` : 'ok'); process.exitCode = bad ? 1 : 0;
