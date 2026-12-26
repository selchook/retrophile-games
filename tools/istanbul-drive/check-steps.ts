// Istanbul Drive: how the player's figure takes a turn. Without a screen: the player walks, jogs and runs, turns to every side as a
// stick asks for it, goes round in circles, changes their mind; the check looks at the legs from the hips' own side: no leg far out to
// the side or across the other one, no foot turned out of the hip's reach, feet that stay where they stand, no limb that whips.
//   npx tsx tools/istanbul-drive/check-steps.ts [-v] [case ...]   (STEPS=file.json writes the joints of every frame, for pictures)
import { writeFileSync } from 'node:fs';
import type { Floors } from '../../games/istanbul-drive/floors';
import { build, Walker } from '../../games/istanbul-drive/gait';
import { G } from '../../games/istanbul-drive/map';
import { OnFoot, Shoulder } from '../../games/istanbul-drive/onfoot';

const DT = 1 / 60, R = Math.PI / 2, args = process.argv.slice(2), loud = args.includes('-v'), only = args.filter((a) => a !== '-v');
const flat = { height: () => 0, push: () => {}, inside: () => null, sight: () => 1, ground: () => 0, surf: { at: () => G.walk ?? 3 } } as unknown as Floors;
/** The stick, by the camera: radians to the left of straight ahead, or null; run. */
interface Case { name: string; secs: number; stick: (t: number) => [number, boolean] | null }
const CASES: Case[] = [
  { name: 'walk, right', secs: 3, stick: (t) => (t < 1.2 ? [0, false] : [-R, false]) }, { name: 'walk, left', secs: 3, stick: (t) => (t < 1.2 ? [0, false] : [R, false]) }, { name: 'walk, back', secs: 3.4, stick: (t) => (t < 1.2 ? [0, false] : [Math.PI * 0.98, false]) },
  { name: 'stand, right', secs: 2.6, stick: (t) => (t < 0.8 ? null : [-R, false]) }, { name: 'stand, left', secs: 2.6, stick: (t) => (t < 0.8 ? null : [R, false]) }, { name: 'stand, back', secs: 2.8, stick: (t) => (t < 0.8 ? null : [Math.PI * 0.97, false]) },
  { name: 'right for long', secs: 7, stick: () => [-R, false] }, { name: 'half left', secs: 5, stick: (t) => (t < 1 ? [0, false] : [0.8, false]) }, { name: 'to and fro', secs: 7, stick: (t) => (t < 1 ? [0, false] : [Math.floor(t / 0.7) % 2 ? R : -R, false]) }, { name: 'taps', secs: 6, stick: (t) => (t % 1 < 0.22 ? [Math.floor(t) % 2 ? R : -R, false] : null) },
  { name: 'jog, right', secs: 4, stick: (t) => (t < 1.8 ? [0, true] : [-R, true]) }, { name: 'run, back', secs: 5, stick: (t) => (t < 2.4 ? [0, true] : [Math.PI * 0.97, true]) }, { name: 'run, weave', secs: 7, stick: (t) => (t < 1.5 ? [0, true] : [Math.floor(t / 0.9) % 2 ? 0.9 : -0.9, true]) },
];
let bad = 0; const film: Record<string, unknown> = {};
for (const c of CASES) for (const fig of loud ? ['deniz', 'ada'] : ['deniz']) {
  if (only.length && !only.some((o) => c.name.includes(o))) continue;
  const b = build(fig), w = new Walker(b, 0.37), p = new OnFoot(w, flat), cam = new Shoulder(); p.put(0, 0, 0); cam.start(0); for (let i = 0; i < 30; i++) { p.step(DT, { x: 0, z: 0, run: false }, []); cam.update(DT, p, 1.75); }
  let side = 0, cross = 9, twist = 0, slip = 0, slips = 0, whip = 0, apart = 9, long = 0, reach = 0, t90 = 0; const was: ([number, number] | null)[] = [null, null], old: (number[] | null)[] = [null, null], frames: unknown[] = []; const y0 = p.yaw;
  for (let i = 0; i < c.secs / DT; i++) {
    const s = c.stick(i * DT), a = s ? cam.yaw + s[0] : 0; p.step(DT, s ? { x: Math.sin(a), z: Math.cos(a), run: s[1] } : { x: 0, z: 0, run: false }, []); cam.update(DT, p, 1.75); if (!t90 && Math.abs(Math.atan2(Math.sin(p.yaw - y0), Math.cos(p.yaw - y0))) > 1.3) t90 = i * DT;
    const sn = Math.sin(p.yaw), cs = Math.cos(p.yaw), J = (n: string): [number, number, number] => w.joint(n as 'head'), hip = [J('thiL'), J('thiR')], an = [J('fooL'), J('fooR')], up = J('neck'), low = J('pelvis'), mid = (hip[0][0] + hip[1][0]) / 2 - ((up[0] - low[0]) / (up[1] - low[1])) * 0.9 /* along the line of a body that leans */, midz = (hip[0][2] + hip[1][2]) / 2;
    for (const f of [0, 1]) {
      const e = f ? -1 : 1, x = e * (an[f][0] - mid), F = w.feet[f]; side = Math.max(side, x); if (Math.abs(an[0][2] - an[1][2]) < 0.24) apart = Math.min(apart, an[0][0] - an[1][0]); cross = Math.min(cross, x); const fy = F.air < 0 ? F.yaw : F.fy + Math.atan2(Math.sin(F.yaw - F.fy), Math.cos(F.yaw - F.fy)) * F.air; if (F.air < 0) twist = Math.max(twist, Math.abs(Math.atan2(Math.sin(fy - p.yaw), Math.cos(fy - p.yaw)))); reach = Math.max(reach, Math.hypot(an[f][0] - mid, an[f][2] - midz));
      const ball = J(f ? 'balR' : 'balL'), wx = p.x + cs * ball[0] + sn * ball[2], wz = p.z - sn * ball[0] + cs * ball[2]; if (F.air < 0) { if (was[f]) { const d = Math.hypot(wx - was[f]![0], wz - was[f]![1]); slip = Math.max(slip, d / DT); slips += d; } was[f] = [wx, wz]; } else was[f] = null;
      const K = J(f ? 'calR' : 'calL'), now = [p.x + cs * K[0] + sn * K[2], K[1], p.z - sn * K[0] + cs * K[2]]; if (old[f]) whip = Math.max(whip, Math.hypot(now[0] - old[f]![0], now[1] - old[f]![1], now[2] - old[f]![2]) / DT); old[f] = now; const L = Math.hypot(an[f][0] - hip[f][0], an[f][1] - hip[f][1], an[f][2] - hip[f][2]); if (L > (b.thigh + b.shin) * 0.999) long++;
    }
    if (process.env.STEPS) frames.push({ t: i * DT, x: p.x, z: p.z, y: p.y, yaw: p.yaw, v: p.v, air: w.feet.map((f) => f.air), j: ['head', 'neck', 'chest', 'pelvis', 'uarL', 'farL', 'hanL', 'uarR', 'farR', 'hanR', 'thiL', 'calL', 'fooL', 'balL', 'thiR', 'calR', 'fooR', 'balR'].map((n) => J(n).map((q) => Math.round(q * 1000) / 1000)) });
  }
  film[c.name] = frames; const run = c.stick(c.secs)?.[1] ?? false, faults: string[] = []; if (side > (run ? 0.48 : 0.36)) faults.push('leg out to the side'); if (apart < 0.045) faults.push('legs through each other'); if (cross < (run ? -0.32 : -0.12)) faults.push('legs crossed'); if (twist * 57.3 > 52) faults.push('foot twisted'); if (slip > 1.6) faults.push('foot slips'); if (whip > (run ? 15 : 6.5)) faults.push('leg whips');
  if (faults.length) bad++; if (faults.length || loud) console.log(`${c.name.padEnd(15)} ${fig.padEnd(6)} ${faults.length ? 'BAD ' + faults.join(', ') : 'ok'} | out ${(side * 100).toFixed(0)} cm, across ${(cross * 100).toFixed(0)} cm, side by side ${(apart * 100).toFixed(0)} cm, foot against hips ${(twist * 57.3).toFixed(0)} deg, slides ${slip.toFixed(2)} m/s at most, ${(slips * 100).toFixed(0)} cm in all, knee ${whip.toFixed(1)} m/s, reach ${(reach * 100).toFixed(0)} cm, turned by ${t90.toFixed(2)} s`);
}
if (process.env.STEPS) writeFileSync(process.env.STEPS, JSON.stringify(film));
console.log(bad ? `${bad} BAD` : 'steps: ok'); process.exit(bad ? 1 : 0);
