// Getting in and out of the five cars, for both drivers and for guests of every build: do the hands reach what they hold, do the
// feet stay where they came down, does the head go under the roof and not through it, does nothing jump. No browser, no view.
//   npx tsx tools/istanbul-drive/check-board.ts [-v]
import { Beside, Boarding, END, ENTRY, type Frame, type Seated } from '../../games/istanbul-drive/boarding';
import type { CarId } from '../../games/istanbul-drive/cars';
import { DOORS } from '../../games/istanbul-drive/doors';
import { Driver } from '../../games/istanbul-drive/driver';
import { build, Walker } from '../../games/istanbul-drive/gait';
import { FIGURES } from '../../games/istanbul-drive/figures';

/** The line of the opening over the window, from the windscreen backwards: ahead, up. */
const TOPS: Record<CarId, [number, number][]> = { leylak: [[.690, .972], [.575, 1.150], [.500, 1.255], [.440, 1.312], [.340, 1.342], [-.168, 1.345]], poyraz: [[.975, .972], [.800, 1.070], [.550, 1.210], [.300, 1.298], [-.132, 1.340]], mehtap: [[.930, 1.130], [.700, 1.300], [.470, 1.430], [.250, 1.485], [-.243, 1.515]], lodos: [[.900, 1.145], [.660, 1.370], [.420, 1.555], [.220, 1.625], [-.155, 1.645]], kackar: [[.770, 1.175], [.600, 1.520], [.500, 1.735], [.420, 1.765], [-.195, 1.765]] };
const top = (car: CarId, z: number): number => { const t = TOPS[car]; if (z >= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (z >= t[i][0]) { const [a, b] = [t[i], t[i - 1]]; return a[1] + ((b[1] - a[1]) * (z - a[0])) / (b[0] - a[0]); } return t[t.length - 1][1]; };
const loud = process.argv.includes('-v'), F: Frame = { o: [0, 0, 0], l: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1] }, flat = (): number => 0, dt = 1 / 60; let bad = 0, worst = '';
type P = [number, number, number]; const far = (a: P, b: P): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const run = (who: string, car: CarId, d: Seated, w: Walker, way: 1 | -1): void => {
  const g = new Boarding(d, w, car), D = DOORS[car], b = w.b; g.start(way); if (way < 0) { const s = Boarding.beside(car, F); for (let i = 0; i < 30; i++) w.update(dt, s.x, s.z, s.yaw, 0, 'none', 0, 1, flat); g.meet(s.x, s.z, s.yaw, w.prints(), F, flat); }
  const out = (p: number[]): P => [0, 1, 2].map((q) => g.at[q] + g.axes[0][q] * p[0] + g.axes[1][q] * p[1] + g.axes[2][q] * p[2]) as P, miss = [0, 0], at = [0, 0], last: P[] = []; let slip = 0, roof = 9, roofAt = 0, jump = 0, jumpAt = 0, what = '', tall = 0, prev: P[] | null = null, n = 0, hand = 0, handAt = 0;
  while (!g.done && n++ < 600) {
    g.update(dt, F, flat); const u = way > 0 ? g.s : ENTRY * (1 - g.s / END);
    for (const i of [0, 1]) { const G = w.grips[i], e = i ? -1 : 1, h = w.carried(i ? 'hanR' : 'hanL', b.J[(i ? 12 : 11) * 3] + b.hold[0] * e, b.J[(i ? 12 : 11) * 3 + 1] + b.hold[1], b.J[(i ? 12 : 11) * 3 + 2] + b.hold[2]); if (G.k > 0.98 && G.close > 0.55) { const m = far(h, G.at as P); if (m > miss[i]) { miss[i] = m; at[i] = u; } } }
    const J = ['balL', 'balR', 'pelvis', 'head', 'calL', 'calR', 'hanL', 'hanR'].map((k) => out(w.joint(k as 'head'))); if (prev) J.forEach((p, i) => { const v = far(p, prev![i]) / dt; if (i < 2) { if (!(g as unknown as { leaves: { a: number; b: number }[][]; enters: { a: number; b: number }[][] })[way > 0 ? 'leaves' : 'enters'][i].some((t) => u > t.a - 0.03 && u < t.b + 0.03)) slip = Math.max(slip, Math.hypot(p[0] - prev![i][0], p[2] - prev![i][2]) / dt); } else if (i < 6 ? v > jump : v > hand) { if (i < 6) { jump = v; jumpAt = u; what = ['', '', 'hips', 'head', 'left knee', 'right knee'][i]; } else { hand = v; handAt = u; } } }); prev = J;
    const crown = out(w.carried('head', 0, b.J[13] + 0.17, b.J[14])), x = Math.abs(crown[0]); tall = Math.max(tall, crown[1]); if (x < D.rail[0] + 0.08 && x > D.rail[0] - 0.09) { const m = top(car, crown[2]) - crown[1]; if (m < roof) { roof = m; roofAt = u; } } last[0] = crown;
  }
  const why: string[] = []; if (miss[0] > 0.08) why.push('left hand misses'); if (miss[1] > 0.08) why.push('right hand misses'); if (slip > 0.55) why.push('a foot slides'); if (roof < -0.015) why.push('head through the roof'); if (jump > (car === 'kackar' ? 8 : 6.5)) why.push('jumps'); if (hand > 7) why.push('a hand whips'); if (why.length) bad++; const say = `${car.padEnd(7)} ${who.padEnd(7)} ${way > 0 ? 'out' : 'in '} ${why.length ? 'BAD ' + why.join(', ') : 'ok'} | left ${(miss[0] * 100).toFixed(0)} cm (${at[0].toFixed(2)}), right ${(miss[1] * 100).toFixed(0)} cm (${at[1].toFixed(2)}), foot ${slip.toFixed(2)} m/s, under the roof ${(roof * 100).toFixed(0)} cm (${roofAt.toFixed(2)}), body ${jump.toFixed(1)} m/s (${jumpAt.toFixed(2)} ${what}), hands ${hand.toFixed(1)} m/s (${handAt.toFixed(2)}), ${(n * dt).toFixed(1)} s`; if (loud || why.length) console.log(say); worst = say;
};
for (const car of Object.keys(DOORS) as CarId[]) {
  for (const who of ['deniz', 'ada'] as const) { const d = new Driver(who, car); for (const way of [1, -1] as const) run(who, car, d, new Walker(build(who), 0.37), way); }
  for (const kind of Object.keys(FIGURES)) for (const way of [1, -1] as const) { const o = new Beside(build(kind as never), 0.4, car); run(kind, car, o, o.w, way); }
}
console.log(bad ? `${bad} BAD` : 'board: ok'); void worst; process.exit(bad ? 1 : 0);
