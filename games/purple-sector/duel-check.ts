// Purple Sector: the headless check of the online race (no browser). Two sessions, one per player, driven
// by bots and joined by a line with a delay and jitter; each screen runs at its own uneven frame rate.
// Checks: both screens show the same race (how far a car is drawn from where its own screen has it), the
// table is the same person's win on both, no car is lost, nobody retires through the other player.
// Run: npx tsx games/purple-sector/duel-check.ts <circuit> <laps> <delay ms> [stall]
import { botInput } from './bot';
import { circuit, type CircuitId } from './circuits';
import { TUNING, seeded } from './defs';
import { Link, readTable } from './online';
import { NO_INPUT, Session } from './race';
import { trackOf } from './track';

declare const process: { argv: string[]; exitCode?: number };
const id = (process.argv[2] ?? 'pinewood') as CircuitId, laps = Number(process.argv[3] ?? 1), wait = Number(process.argv[4] ?? 60) / 1000, stall = process.argv[5] === 'stall';
const rnd = seeded(77 + laps), track = trackOf(circuit(id)), skill = [0.93, 0.9];
const S = ([0, 1] as const).map((seat) => { const s = new Session({ track, kind: 'race', laps, team: seat ? 'coral' : 'violet', tyre: 'medium', weather: 'dry', tune: TUNING.online, seed: 9, brakeHelp: false, manual: false, playerName: '', duel: { seat, teams: ['violet', 'coral'], names: ['Host', 'Guest'], first: 0 } }); s.cars[1 - seat].tyre = 'medium'; return s; });
const wire: { at: number; to: number; m: unknown }[] = []; let now = 0, bytes = 0, sent = 0; const last = [0, 0], prev = [0, 0];
const links = ([0, 1] as const).map((seat) => { const l = new Link(seat, S[seat], (_t, d) => { const text = JSON.stringify(d); bytes += text.length; sent++; const at = Math.max(last[seat], now + wait * (0.85 + rnd() * 0.5) + (rnd() < 0.02 ? 0.15 : 0)); last[seat] = at; wire.push({ at, to: 1 - seat, m: JSON.parse(text) }); }, () => now - prev[seat]); l.one = wait * 0.87; return l; });
S[0].toGo = 7; S[1].toGo = 7.04;
// where every car really was, by its own screen, on a common clock
const gaps: number[][] = [[], [], []], sides: number[] = []; const next = [0, 0]; let bumps = 0, wings = 0, lost = 0, ended = 0, worst = '';
const frame = [1 / 60, 1 / 38], clock = [0, 0];
while (now < 900 && !ended) {
  now += 1 / 240;
  while (wire.length && wire[0].at <= now) { const w = wire.shift()!; links[w.to].take(w.m as never); } wire.sort((a, b) => a.at - b.at);
  for (const i of [0, 1]) {
    if (now < next[i]) continue; const freeze = stall && i === 1 && now > 40 && now < 42.5, dt = frame[i] * (0.8 + rnd() * 0.4); next[i] = now + dt; if (freeze) continue; prev[i] = now;
    const s = S[i], real = now - clock[i]; clock[i] = now; s.update(freeze ? 0 : Math.min(0.1, real), s.phase === 'run' && !s.me.out ? botInput(s, skill[i]) : NO_INPUT); links[i].update(dt);
    for (const e of s.drain()) { if (e.t === 'bump' && e.car < 2 && e.other < 2) bumps++; if (e.t === 'broke' && e.what === 'wing') wings++; if (e.t === 'broke' && e.what === 'wheel') lost++; }
    if (i === 0 && links[0].settled(dt)) ended = now;
  }
  if (S[0].phase === 'run' && S[1].phase === 'run' && S[0].time > 3 && Math.floor(now * 240) % 12 === 0) S[0].cars.forEach((a, k) => { const b = S[1].cars[k]; if (a.gone || b.gone) return; const d = Math.abs(a.dist - b.dist), w = k < 2 ? k : 2; gaps[w].push(d); if (k < 2) sides.push(Math.abs(a.d - b.d)); if (k < 2 && d > 12) worst = `car ${k} ${d.toFixed(1)} m at ${now.toFixed(1)}`; });
}
const pct = (a: number[], q: number): string => (a.sort((x, y) => x - y)[Math.floor(a.length * q)] ?? 0).toFixed(2);
const rows = readTable({ o: JSON.parse(JSON.stringify(links[0].table())) }, 12), own = S[1].classify().map((r) => r.car.id), at = (o: number[], k: number): number => o.indexOf(k) + 1, a = rows?.map((r) => r[0]) ?? [];
const ok = !!ended && !!rows && (at(a, 0) < at(a, 1)) === (at(own, 0) < at(own, 1)) && S.every((s) => s.cars.every((c) => [c.x, c.z, c.v, c.h, c.dist].every(Number.isFinite)));
console.log(`${ok ? 'ok  ' : 'FAIL'} ${id} ${laps} lap(s) ${wait * 1000} ms: end ${ended.toFixed(1)} s | off by (m) host's car ${pct(gaps[0], 0.5)}/${pct(gaps[0], 0.95)}, guest's ${pct(gaps[1], 0.5)}/${pct(gaps[1], 0.95)}, rivals ${pct(gaps[2], 0.5)}/${pct(gaps[2], 0.95)}, sideways ${pct(sides, 0.5)}/${pct(sides, 0.95)} | P${at(a, 0)}/P${at(a, 1)} (guest sees P${at(own, 0)}/P${at(own, 1)}) by ${Math.abs(S[0].cars[0].done - S[0].cars[1].done).toFixed(2)} s | contacts ${bumps}, wings ${wings}, wheels ${lost} | ${(bytes / now / 1024).toFixed(1)} KB/s, ${(sent / now).toFixed(0)} messages/s, ${(bytes / sent).toFixed(0)} B each ${worst}`);
if (!ok) process.exitCode = 1;
