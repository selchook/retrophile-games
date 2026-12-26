// Istanbul Drive: do the hands of who drives really hold what they hold? Both heroes at the wheel of every car: each finger lies round the
// rim and touches it, none goes through it, the thumb lies on the driver's side, and no finger jumps while the wheel is worked, the gears
// change, the horn sounds and the indicator goes on. npx tsx tools/istanbul-drive/check-grip.ts
import { COCKPITS, Driver, type Drive } from '../../games/istanbul-drive/driver';
import { handOf } from '../../games/istanbul-drive/fingers';
import type { CarId } from '../../games/istanbul-drive/cars';
import type { Walker } from '../../games/istanbul-drive/gait';
import type { HeroId } from '../../games/istanbul-drive/heroes';

/** The joints and tips of a hand: finger, joint, place (in the figure's frame). */
function joints(w: Walker, i: number, id: HeroId): number[][][] {
  const H = handOf(id), m = i ? -1 : 1, J = w.b.J, h = (11 + i) * 3; return H.p.map((q, f) => q.map((p, k) => { const x = [J[h] + p[0] * m, J[h + 1] + p[1], J[h + 2] + p[2]], M = w.digits!, o = (i * 15 + f * 3 + Math.min(k, 2)) * 12; return [0, 1, 2].map((a) => M[o + a * 4] * x[0] + M[o + a * 4 + 1] * x[1] + M[o + a * 4 + 2] * x[2] + M[o + a * 4 + 3]); }));
}
let bad = 0; const say = (ok: boolean, s: string): void => { if (!ok) { bad++; console.log('  BAD', s); } };
const rest: Drive = { steer: 0, kmh: 40, ax: 0, az: 0, gas: 0.3, brake: 0, hand: 0, gear: 1, ind: 0, horn: false, back: false, ay: 0 };
for (const id of ['deniz', 'ada'] as HeroId[]) for (const car of Object.keys(COCKPITS) as CarId[]) {
  const d = new Driver(id, car), c = d.c, H = handOf(id), go = (o: Partial<Drive>, t: number, each?: () => void): void => { for (let n = 0; n < t * 60; n++) { d.update(1 / 60, { ...rest, ...o }); each?.(); } };
  const n = [0, -Math.sin(c.tilt), Math.cos(c.tilt)], up = [0, Math.cos(c.tilt), Math.sin(c.tilt)], hub = (): number[] => [c.hub[0] - d.at[0], c.hub[1] - d.at[1] + d.pull * Math.sin(c.tilt), c.hub[2] - d.at[2] - d.pull * Math.cos(c.tilt)];
  /** From the rim's middle line: how far, and on which side (degrees: 0 outside, 90 the driver's, 180 inside, -90 behind). */
  const rim = (p: number[]): [number, number] => { const v = p.map((x, a) => x - hub()[a]), ax = v[0] * n[0] + v[1] * n[1] + v[2] * n[2], R = Math.hypot(v[0], v[1] * up[1] + v[2] * up[2]) - c.radius; return [Math.hypot(ax, R), (Math.atan2(-ax, R) * 180) / Math.PI]; };
  /** How deep the flesh of a hand is in the rim and how near each finger comes, mm. */
  const touch = (i: number): { deep: number; near: number[]; side: number[] } => { let deep = 0; const near: number[] = [], side: number[] = []; joints(d.w, i, id).forEach((q, f) => { let m = 99; for (let k = 0; k < 3; k++) for (const t of [0.35, 0.6, 0.85]) { const g = (rim(q[k].map((x, a) => x + (q[k + 1][a] - x) * t))[0] - c.tube - H.pad[f][k] * (k === 2 && t > 0.8 ? 0.75 : 1)) * 1000 /* a finger is thinner at its tip */; if (k || t > 0.5) m = Math.min(m, g); deep = Math.min(deep, g); } near.push(m); side.push(rim(q[3])[1]); }); return { deep, near, side }; };
  go({}, 1.5); let worst = 0, far = 0; for (const i of [0, 1]) { const g = touch(i); worst = Math.min(worst, g.deep); far = Math.max(far, ...g.near); say(g.deep > -4.5, `${id} ${car} hand ${i}: ${g.deep.toFixed(1)} mm in the rim`); g.near.forEach((m, f) => say(m < 6, `${id} ${car} hand ${i} finger ${f}: ${m.toFixed(1)} mm off the rim`)); say(g.side[0] > 50 && g.side[0] < 150, `${id} ${car} hand ${i}: the thumb at ${g.side[0].toFixed(0)} deg`); for (let f = 1; f < 5; f++) say(g.side[f] < -100 || g.side[f] > 120, `${id} ${car} hand ${i} finger ${f}: its tip at ${g.side[f].toFixed(0)} deg`); }
  // worked: how fast the tips move against their own hand
  const local = (i: number): number[][] => joints(d.w, i, id).map((q) => { const M = d.w.bones, o = (11 + i) * 12, J = d.w.b.J, h = (11 + i) * 3, t = [0, 1, 2].map((a) => q[3][a] - (M[o + a * 4] * J[h] + M[o + a * 4 + 1] * J[h + 1] + M[o + a * 4 + 2] * J[h + 2] + M[o + a * 4 + 3])); return [0, 1, 2].map((a) => M[o + a] * t[0] + M[o + 4 + a] * t[1] + M[o + 8 + a] * t[2]); });
  let was = [local(0), local(1)], quick = 0, open = 0; const each = (): void => { const now = [local(0), local(1)]; for (const i of [0, 1]) for (let f = 0; f < 5; f++) quick = Math.max(quick, Math.hypot(...now[i][f].map((x, a) => x - was[i][f][a])) * 60); was = now; for (const i of [0, 1]) if (d.hands.l[i].move < 0 && !d.hands.l[i].off) open = Math.max(open, Math.max(...touch(i).near)); };
  go({ steer: 0.5, ax: 4 }, 0.8, each); go({ steer: -0.5, ax: -4 }, 1.2, each); go({}, 1, each); go({ gear: 2 }, 0.8, each); go({ gear: 2, ind: 1 }, 1, each); go({ gear: 2, horn: true }, 0.6, each); go({ gear: 1, brake: 0.8, gas: 0, az: -6 }, 1, each); go({ kmh: 0, gas: 0 }, 12, each); go({}, 1.5, each);
  say(quick < 1.9, `${id} ${car}: a finger tip moves at ${quick.toFixed(2)} m/s against its hand`); const g = touch(0); say(g.near.every((m) => m < 6), `${id} ${car}: the left hand did not close again`); console.log(`${id} ${car}: ${worst.toFixed(1)} mm in, ${far.toFixed(1)} mm off at most; tips up to ${quick.toFixed(2)} m/s; open up to ${open.toFixed(0)} mm while holding`);
}
console.log(bad ? `${bad} BAD` : 'ok'); if (bad) process.exitCode = 1;
