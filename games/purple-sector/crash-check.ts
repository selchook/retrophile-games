// Purple Sector: the headless check of the crashes (no Phaser, no three.js). Staged hits of the player's
// car and a rival (into its side, into its rear wheel, up its tail, wheel to wheel, head on), at road and
// race speed: nothing may be won in a hit (momentum kept, energy never grown), the car that was hit must
// leave its line for real and come back by driving, without a jump of place or angle anywhere, or be out.
// Run: npx tsx games/purple-sector/crash-check.ts [circuit] [-v]
import { INERTIA, adrift, kin, part, type Kin, type Knock, type Meet } from './body';
import { circuit, type CircuitId } from './circuits';
import { TUNING, wrapPi } from './defs';
import { NO_INPUT, Session, type Car } from './race';
import { trackOf } from './track';

declare const process: { argv: string[]; exitCode?: number };
const args = process.argv.slice(2), loud = args.includes('-v'), id = (args.find((a) => !a.startsWith('-')) ?? 'pinewood') as CircuitId, track = trackOf(circuit(id));
let bad = 0; const fail = (m: string): void => { bad++; console.log('  FAIL', m); };

/** Random hits between two boxes: what goes in comes out, less what the carbon takes. */
function books(): void {
  let seed = 5; const rnd = (a: number, b: number): number => { seed = (seed * 16807) % 2147483647; return a + ((seed % 1e6) / 1e6) * (b - a); }, car = (): Car => ({ x: rnd(-2, 2), z: rnd(-2, 2), h: rnd(-3, 3) }) as Car; let most = -1, n = 0;
  for (let i = 0; i < 20000; i++) {
    const a = car(), b = car(), t = rnd(-3, 3), m: Meet = { x: rnd(-2, 2), z: rnd(-2, 2), nx: Math.cos(t), nz: Math.sin(t), deep: 0.1 }, k = (): Kin => ({ vx: rnd(-60, 60), vz: rnd(-60, 60), w: rnd(-4, 4) }), p = k(), q = k(), o: Knock = { hit: 0, push: 0, rub: 0 };
    const sum = (u: Kin, v: Kin): number[] => [u.vx + v.vx, u.vz + v.vz, u.vx * a.z - u.vz * a.x + u.w * INERTIA + v.vx * b.z - v.vz * b.x + v.w * INERTIA, (u.vx ** 2 + u.vz ** 2 + v.vx ** 2 + v.vz ** 2 + INERTIA * (u.w ** 2 + v.w ** 2)) / 2], was = sum(p, q); if (!part(a, b, m, p, q, o)) continue; n++; const now = sum(p, q);
    for (let j = 0; j < 3; j++) if (Math.abs(now[j] - was[j]) > 1e-6 * (1 + Math.abs(was[j]))) { fail(`momentum ${j}: ${was[j]} to ${now[j]}`); return; } most = Math.max(most, now[3] / was[3]);
  }
  if (most > 1 + 1e-9) fail(`energy grew ${most}`); console.log(`books     ${n} hits, momentum kept, energy at most ${most.toFixed(4)} of before`);
}

interface Case { name: string; /** The rival's speed, and the player's: ahead of it (m), beside it on the roomier side (m), speed, angle to the road (away from the rival). */ v: number; ds: number; dd: number; mv: number; e: number; at?: number }
const CASES: Case[] = [
  { name: 'into the side', v: 40, ds: -3.4, dd: 3.4, mv: 48, e: -0.55 }, { name: 'into the rear wheel', v: 55, ds: -4.4, dd: 1.7, mv: 61, e: -0.12 }, { name: 'up the tail', v: 45, ds: -5.6, dd: 0.1, mv: 64, e: 0 },
  { name: 'up the tail, off centre', v: 45, ds: -5.6, dd: 0.9, mv: 62, e: 0 }, { name: 'wheel to wheel', v: 60, ds: -0.6, dd: 2.35, mv: 61, e: -0.09 }, { name: 'a gentle rub', v: 60, ds: -0.4, dd: 1.98, mv: 60, e: -0.025 }, { name: 'into the nose', v: 30, ds: 3.6, dd: 2.9, mv: 34, e: -0.6 }, { name: 'square into the side, slow', v: 18, ds: -1.8, dd: 3.7, mv: 22, e: -1.0 },
];
function stage(q: Case, seed: number): string {
  const s = new Session({ track, kind: 'race', laps: 3, tune: { ...TUNING.normal, slips: 0 }, brakeHelp: false, team: 'quince', tyre: 'medium', weather: 'dry', seed, manual: false, playerName: '' }), me = s.me, o = s.cars[1 + (seed % 11)];
  while (s.phase !== 'run') s.update(1 / 60, NO_INPUT); for (const c of s.cars) { c.stuck = 0; if (c !== me && c !== o) c.gone = true; }
  // the straightest piece of road well away from the pits
  let at = 0, best = 1e9; for (let u = 500; u < track.len - 500; u += 20) { let k = 0; for (let d = -20; d < 160; d += 10) k = Math.max(k, Math.abs(track.read(track.k, u + d))); if (k < best) { best = k; at = u; } }
  const put = (c: Car, u: number, d: number, v: number, e: number): void => { c.s = track.wrap(u); c.dist = u; c.d = d; c.v = v; c.dv = 0; const p = track.point(u, d); c.x = p.x; c.z = p.z; c.y = p.y; c.h = c.dir = track.heading(u) + e; c.mode = c === me ? 'drive' : 'ai'; }; const lane = track.read(track.line, at), from = lane > 0 ? -1 : 1; put(o, at, lane, q.v, 0); put(me, at + q.ds, lane + q.dd * from, q.mv, q.e * from); s.time = 30;
  const k: Kin = { vx: 0, vz: 0, w: 0 }; let hit = 0, first = -1, turned = 0, off = 0, back = -1, slip = 0, jump = '', last = { x: o.x, z: o.z, h: o.h }, side = 0; const h0 = track.heading(at), broke: string[] = []; const trail: string[] = [];
  for (let i = 0; i < 60 * 40; i++) {
    // the player lets go after the hit and stops beside the road
    s.update(1 / 60, first < 0 ? { ...NO_INPUT, gas: 0.6 } : { ...NO_INPUT, brake: 1 }); for (const e of s.drain()) { if (e.t === 'bump') { hit = Math.max(hit, e.hit); if (first < 0) first = i; } if (e.t === 'broke') broke.push(`${e.car === me.id ? 'me' : 'rival'} ${e.what}`); }
    kin(o, track, k); const go = Math.hypot(o.x - last.x, o.z - last.z), may = Math.hypot(k.vx, k.vz) / 60 + 0.12 + (i - first < 30 ? 0.9 : 0), dh = Math.abs(wrapPi(o.h - last.h)); if (first >= 0 && !o.gone && (go > may || dh > 0.17)) jump ||= `${go.toFixed(2)} m, ${dh.toFixed(2)} rad at ${((i - first) / 60).toFixed(2)} s, v ${o.v.toFixed(1)}, d ${o.d.toFixed(1)}, ${o.mode} save ${o.save} loose ${o.loose.toFixed(2)}`;
    last = { x: o.x, z: o.z, h: o.h }; if (first < 0) continue; const t = (i - first) / 60; if (adrift(o)) { turned = Math.max(turned, Math.abs(wrapPi(o.h - track.heading(o.s)))); slip = Math.max(slip, Math.abs(wrapPi(o.h - o.dir)) * (o.v > 3 ? 1 : 0)); } if (t < 1.5) side = Math.max(side, Math.abs((o.x - track.point(at, 0).x) * Math.cos(h0) - (o.z - track.point(at, 0).z) * Math.sin(h0))); off = Math.max(off, Math.abs(o.d)); if (back < 0 && !adrift(o) && t > 0.1) back = t; if (loud && i % 20 === 0 && t < 14) trail.push(`${t.toFixed(1)}s d${o.d.toFixed(1)} v${o.v.toFixed(0)} h${wrapPi(o.h - track.heading(o.s)).toFixed(2)} s${o.save}`); if (o.out || (back >= 0 && t > back + 3)) break;
  }
  if (first < 0) fail(`${q.name}: they never met`); if (jump) fail(`${q.name}: a jump, ${jump}`); if (![o.x, o.z, o.v, o.h, me.x, me.v].every(Number.isFinite)) fail(`${q.name}: lost`); if (!o.out && back < 0) fail(`${q.name}: never came back (save ${o.save}, v ${o.v.toFixed(1)}, d ${o.d.toFixed(1)}, h ${wrapPi(o.h - track.heading(o.s)).toFixed(2)})`);
  if (loud) console.log('   ', trail.join(' | ')); return `hit ${hit.toFixed(0)} turned ${((turned * 180) / Math.PI).toFixed(0)}° slid ${((slip * 180) / Math.PI).toFixed(0)}° out to ${off.toFixed(1)} m ${o.out ? 'OUT' : `back ${back.toFixed(1)} s`}${broke.length ? ' [' + broke.join(', ') + ']' : ''}`;
}
console.log(`${id}  road ${(track.hw * 2).toFixed(1)} m, beside it ${track.def.trap}`); books();
for (const q of CASES) for (const seed of [1, 5, 10]) console.log(`${q.name.padEnd(28)} ${stage(q, seed)}`);
console.log(bad ? `${bad} problem(s)` : 'ok'); process.exitCode = bad ? 1 : 0;
