// npx tsx games/purple-sector/crew-check.ts: plays the crew of a pit stop without a screen. Hands must reach what they hold, feet that
// stand must not slide, nothing may jump, and the wheels must be on the car when it goes. `-v` lists the worst moments of everybody.
import { Crew, COME, LEAVE } from './crew';
import { GO, stopTime } from './stop';

declare const process: { argv: string[]; exit(code: number): never };
const verbose = process.argv.includes('-v'); let bad = 0; const say = (ok: boolean, what: string): void => { if (!ok) bad++; if (!ok || verbose) console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const DT = 1 / 60;
for (const side of [1, -1] as const) for (const [fix, gone] of [[0, 0], [2.5, 0], [1.9, 1], [3, 3]]) {
  const c = new Crew(side, 5 + side); c.gone = gone; const end = stopTime(fix), worst = c.people.map(() => ({ hand: 0, handT: 0, foot: 0, footT: 0, slide: 0, slideT: 0, jump: 0, jumpT: 0, bone: 0, low: 9 })), was: { p: number[][]; f: number[][] }[] = c.people.map(() => ({ p: [], f: [] })), things = [...c.guns, ...c.old, ...c.fresh, c.jacks[0], c.jacks[1], c.nozzle, c.sign, ...c.wings], before = things.map(() => [0, 0, 0, 0]); let fling = 0, flingT = 0, flingI = -1;
  for (let t = COME; t < LEAVE + (end - GO); t += DT) {
    const z = t < 0 ? -9 * t * t / 2 * (t > -2 ? 1 : 1) : t > end ? 9 * (t - end) ** 2 / 2 : 0; c.update(t, z, fix, t + 20);
    c.people.forEach((p, i) => {
      if (!p.shown) { was[i].p = []; return; } const w = worst[i], r = p.rig, q = p.pose;
      q.hands.forEach((h, e) => { const m = r.miss[p.mx !== p.mz ? 1 - e : e]; if (h.k > 0.95 && m > w.hand) { w.hand = m; w.handT = c.t; } }); for (const e of [0, 1]) if (r.miss[2 + e] > w.foot) { w.foot = r.miss[2 + e]; w.footT = c.t; }
      const now = r.P.map((v) => [...v]), feet = q.feet.map((f) => [f.x, f.y, f.z, f.pitch]); if (was[i].p.length) { now.forEach((v, b) => { const a = was[i].p[b], s = Math.hypot(v[0] - a[0], v[1] - a[1], v[2] - a[2]) / DT; const lim = b >= 15 && b <= 20 ? 1.6 : 1; if (s / lim > w.jump) { w.jump = s / lim; w.jumpT = c.t; w.bone = b; } }); feet.forEach((f, e) => { const a = was[i].f[e]; if (f[1] < 0.004 && a[1] < 0.004) { const s = Math.hypot(f[0] - a[0], f[2] - a[2]) / DT; if (s > w.slide) { w.slide = s; w.slideT = c.t; } } }); } was[i] = { p: now, f: feet }; w.low = Math.min(w.low, r.P[0][1]);
    });
    things.forEach((o, i) => { const b = before[i]; if (o.on && b[3]) { const s = Math.hypot(o.at[0] - b[0], o.at[1] - b[1], o.at[2] - b[2]) / DT; if (s > fling) { fling = s; flingT = c.t; flingI = i; } } before[i] = [...o.at, o.on ? 1 : 0]; });
  }
  c.people.forEach((p, i) => { const w = worst[i], n = `side ${side} fix ${fix} ${p.role}${p.corner >= 0 ? p.corner : ''}`; if (p.role === 'nose' && !fix) return; const T = (x: number): string => x.toFixed(2);
    say(w.hand < 0.07, `${n}: a hand misses by ${(w.hand * 100).toFixed(0)} cm at ${T(w.handT)}`); say(w.foot < 0.03, `${n}: a foot misses by ${(w.foot * 100).toFixed(0)} cm at ${T(w.footT)}`); say(w.slide < 0.15, `${n}: a foot slides at ${T(w.slide)} m/s at ${T(w.slideT)}`); say(w.jump < 10.5, `${n}: bone ${w.bone} at ${T(w.jump)} m/s at ${T(w.jumpT)}`); });
  say(fling < 10, `side ${side} fix ${fix}: thing ${flingI} moves at ${fling.toFixed(1)} m/s at ${flingT.toFixed(2)}`); c.update(end, 0, fix, 0); say(!c.car.bare.some(Boolean) && c.car.front < 0.001 && c.car.rear < 0.001, `side ${side} fix ${fix}: the car is whole and on the ground when it goes`);
}
console.log(bad ? `${bad} problems` : 'the crew is fine'); process.exit(bad ? 1 : 0);
