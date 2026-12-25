// Istanbul Drive: the cars against the stopwatch. npx tsx tools/istanbul-drive/check-drive.ts
// 0-100, top speed, 100-0 dry and wet, cornering on a circle, a car left on a hill, a wall, a kerb.
import { CARS, CAR_IDS } from '../../games/istanbul-drive/cars';
import { Car, type Ground } from '../../games/istanbul-drive/drive';

const flat: Ground = { height: () => 0, at: () => 1 }, dt = 1 / 60, bad: string[] = []; const want = (ok: boolean, what: string): void => { if (!ok) bad.push(what); };
// what cars of this kind do: 0-100 s, top km/h, 100-0 m, lateral g
const AIM: Record<string, [number, number, number, number, number, number, number, number]> = { leylak: [13, 19, 138, 165, 42, 58, 0.68, 0.84], poyraz: [5, 7.2, 235, 255, 33, 40, 0.9, 1.05], mehtap: [4.4, 6.5, 235, 255, 35, 43, 0.82, 0.98], lodos: [5.6, 8, 215, 235, 36, 44, 0.78, 0.96], kackar: [9, 13.5, 155, 182, 41, 60, 0.66, 0.86] };
for (const id of CAR_IDS) {
  const s = CARS[id], fresh = (g: Ground = flat): Car => { const c = new Car(s, g, null); c.place(0, 0, 0); return c; }, A = AIM[id]; let c = fresh(), t = 0; const go = (c2: Car, secs: number, f: (t: number) => void): void => { for (let k = 0; k < secs * 60; k++) { f(k * dt); c2.run(dt); } };
  go(c, 1, () => 0); const sit = c.p[1], sag = Math.abs(c.v[1]); want(sag < 0.02 && Math.abs(sit - s.cg) < 0.03, `${id} sits at ${sit.toFixed(3)}`);
  c.pedals.gas = 1; while (c.kmh < 100 && t < 40) { c.run(dt); t += dt; } const z100 = t; let q = t; const z0 = c.p[2]; while (c.p[2] < 400 && q < 60) { c.run(dt); q += dt; } void z0; const q400 = q; go(c, 70, () => 0); const top = c.kmh, drift = Math.abs(c.p[0]);
  const brake = (wet: number): [number, number] => { const b = fresh(); b.wet = wet; b.pedals.gas = 1; while (b.kmh < 100) b.run(dt); b.pedals.gas = 0; b.pedals.brake = 1; const a = b.p[2]; let n = 0; while (b.speed > 0.3 && n++ < 900) b.run(dt); return [b.p[2] - a, Math.abs(b.yaw)]; }; const [dry, sy] = brake(0), [wet] = brake(1);
  // a circle of 40 m driven faster and faster
  let best = 0; { const b = fresh(); go(b, 60, (tt) => { const v = Math.min(26, 4 + tt * 0.4), R = 40, cx = R, ang = Math.atan2(b.p[2], b.p[0] - cx), r = Math.hypot(b.p[0] - cx, b.p[2]); void ang; const curve = s.base / R, head = b.yaw, tang = Math.atan2(b.p[2], -(b.p[0] - cx)), e = r - R, he = Math.atan2(Math.sin(tang - head), Math.cos(tang - head)); const lockNow = Math.min(s.steer, Math.atan((s.base * s.mu * 9.81 * 1.02) / Math.max(1, b.speed ** 2)) + s.peakA * 0.95); b.pedals.steer = -Math.max(-1, Math.min(1, (curve + he * 1.4 + e * 0.12) / lockNow)); b.pedals.gas = Math.max(0, Math.min(1, (v - b.speed) * 0.6)); if (r < R * 1.08) best = Math.max(best, (b.speed ** 2) / r / 9.81); }); }
  // left standing on a slope of one in eight
  const hill = fresh({ height: (_x, z) => z / 8, at: () => 1 }); go(hill, 2, () => 0); const h0 = hill.p[2]; go(hill, 8, () => 0); const slid = Math.abs(hill.p[2] - h0);
  // a full-lock flick at 90 with the helpers it has
  const f = fresh(); f.pedals.gas = 1; while (f.kmh < 90) f.run(dt); f.pedals.gas = 0.3; go(f, 0.7, () => (f.pedals.steer = 1)); go(f, 0.9, () => (f.pedals.steer = -1)); go(f, 2.5, () => (f.pedals.steer = 0)); const up = f.U[1];
  // over a kerb at 40 at an angle
  const kerb: Ground = { height: (x) => Math.max(0, Math.min(1, (x - 3) / 0.5)) * 0.13, at: () => 1 }, k = fresh(kerb); k.place(0, 0, 0.35); k.pedals.gas = 0.5; let jump = 0; go(k, 6, () => (jump = Math.max(jump, k.p[1]))); 
  console.log(id.padEnd(7), `0-100 ${z100.toFixed(1)} s  400 m ${q400.toFixed(1)} s  top ${top.toFixed(0)}  100-0 ${dry.toFixed(1)} m (yaw ${sy.toFixed(2)}) wet ${wet.toFixed(1)}  corner ${best.toFixed(2)} g  hill ${slid.toFixed(3)} m  flick up ${up.toFixed(2)} yaw ${f.yaw.toFixed(2)} at ${f.kmh.toFixed(0)}  kerb ${jump.toFixed(2)}`);
  want(z100 > A[0] && z100 < A[1], `${id} 0-100`); want(top > A[2] && top < A[3], `${id} top`); want(dry > A[4] && dry < A[5], `${id} braking`); want(best > A[6] && best < A[7], `${id} corner`); want(slid < 0.05, `${id} slides on the hill`); want(up > 0.9, `${id} falls over`); want(wet > dry * 1.12, `${id} wet`); want(drift < 14, `${id} runs straight (${drift.toFixed(1)})`); want(jump < s.cg + 0.45, `${id} kerb`);
}
if (bad.length) { console.log('OFF:', bad.join(' | ')); process.exit(1); } console.log('all as they should be');
