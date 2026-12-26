// Istanbul Drive: the people on foot, without a screen. A car that nothing stops ploughs along pavements and over crossings while two minutes
// of people walk about (it stands for the first 45 s): nobody may ever stand inside its outline or in a house, streets must really be crossed, and who walks
// or stands does so on a pavement, not on the asphalt (the divided part of the avenue has none along its island; on a narrow one people step off to pass),
// and goes as fast as the legs say.
//   npx tsx tools/istanbul-drive/check-folk.ts [avenue shops coast divided]
import { fenced } from './fenced';
import { readFileSync } from 'node:fs';
import { CARS } from '../../games/istanbul-drive/cars';
import { Car } from '../../games/istanbul-drive/drive';
import { Folk } from '../../games/istanbul-drive/folk';
import { G, setCity } from '../../games/istanbul-drive/map';
import { Net } from '../../games/istanbul-drive/route';
import { Solids, Surface } from '../../games/istanbul-drive/surface';
import { Things } from '../../games/istanbul-drive/things';
import { Traffic } from '../../games/istanbul-drive/traffic';

const raw = readFileSync(new URL('../../public/assets/ayvago/istanbul-drive/map.bin', import.meta.url)), map = setCity(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer), surf = new Surface(map), solids = new Solids(map), net = new Net(map); let bad = 0; fenced(map, surf, solids); const things = new Things(map, surf, solids); for (let c = 0; c < map.nx * map.ny; c++) things.chunk(c); // benches to sit on, bins and signs to walk round
for (const [name, x, z] of [['avenue', 1262, 512], ['shops', 620, 14], ['coast', 1113, 938], ['divided', -2032, -1935]] as [string, number, number][]) { if (process.argv.length > 2 && !process.argv.includes(name)) continue;
  let inside = 0, walls = 0, crossed = 0, leaps = 0, ms = 0, seen = 0, jump = 0, road = 0, km = 0, strides = 0, treads = 0; const modes = new Map<string, number>(), lost = new Map<string, number>();
  const quiet = name === 'coast' || name === 'divided', seeds = quiet ? [9, 21, 33, 41, 52, 63] : [9, 21, 33]; // few cross there: twice as long a look
  for (const seed of seeds) {
  const tr = new Traffic(net, solids, 5), folk = new Folk(net, solids, tr, surf, seed), car = new Car(CARS.poyraz, surf, null); tr.want = 24; folk.want = 44; const at = map.nearest(x, z, 60, (e) => e.net && e.walk > 1.5)!; let e = at.e, dir = e.lf ? 1 : -1; const st = map.along(e, at.s); car.place(st.x, st.z, Math.atan2(st.tx * dir, st.tz * dir)); const eye = { x: st.x, z: st.z, yaw: car.yaw }; tr.fill(eye); folk.fill(eye);
  let s = at.s, still = 0; const was = new Map<number, [number, number, string]>(), sec = new Map<number, [number, number, number]>(), R = CARS.poyraz;
  for (let i = 0; i < 120 * 60; i++) { // the car weaves over the kerb: half its time on the pavement
    const t = i / 60, q = map.nearest(car.p[0], car.p[2], 40, (f) => f === e); if (q) s = q.s; if (dir > 0 ? s > e.len - 12 : s < 12) { const l = net.next(e.id * 2 + (dir > 0 ? 0 : 1)); if (l.length) { const n = l[(i * 7) % l.length]; e = net.edge(n); dir = net.dir(n); s = dir > 0 ? 6 : e.len - 6; } }
    const p = map.along(e, Math.max(0, Math.min(e.len, s + dir * 14))), off = Math.sin(t * 0.5) > 0 ? e.w / 2 + 1.4 : e.w / 4, gx = p.x - p.tz * off * dir, gz = p.z + p.tx * off * dir, dx = gx - car.p[0], dz = gz - car.p[2], al = dx * car.L[0] + dz * car.L[2], af = dx * car.F[0] + dz * car.F[2]; car.pedals = { steer: Math.max(-1, Math.min(1, -Math.atan2(al, Math.max(1, af)) * 2.4)), gas: t < 45 ? 0 : car.kmh < 38 ? 0.6 : 0, brake: car.kmh > 46 ? 0.4 : 0, hand: 0 }; car.run(1 / 60); if (car.kmh > 5 || t < 45) still = 0; else if (++still > 90) { still = 0; s = Math.max(8, Math.min(e.len - 8, s + dir * 12)); const o = map.along(e, s); car.place(o.x, o.z, Math.atan2(o.tx * dir, o.tz * dir)); }
    const me = { x: car.p[0] + car.F[0] * (car.ahead - R.len / 2), z: car.p[2] + car.F[2] * (car.ahead - R.len / 2), yaw: car.yaw, vx: car.v[0], vz: car.v[2], hl: R.len / 2, hw: R.wide / 2 }, ey = { x: car.p[0], z: car.p[2], yaw: car.yaw }; const t0 = performance.now(); tr.run(1 / 60, ey, me); const t1 = performance.now(); folk.run(1 / 60, ey, me); ms += performance.now() - t1; void t0;
    for (const f of folk.souls) { seen++; const ax = f.x - me.x, az = f.z - me.z, u = ax * Math.sin(me.yaw) + az * Math.cos(me.yaw), v = ax * Math.cos(me.yaw) - az * Math.sin(me.yaw); if (Math.abs(u) < me.hl + 0.2 && Math.abs(v) < me.hw + 0.2) inside++; if (i % 10 === 0 && !solids.clear(f.x, f.z, 0.12)) walls++; const o = was.get(f.id); if (o) { if (Math.hypot(f.x - o[0], f.z - o[1]) > 0.5) jump++; if (o[2] === 'cross' && (f.mode === 'walk' || f.mode === 'back')) crossed++; if (f.mode === 'leap' && o[2] !== 'leap') leaps++; } was.set(f.id, [f.x, f.z, f.mode]); if (i % 60 === 0) modes.set(f.mode, (modes.get(f.mode) ?? 0) + 1); { const w = sec.get(f.id) ?? [f.x, f.z, 0]; w[2] += f.v / 60; sec.set(f.id, w); if (i % 60 === 59) { if (w[2] > 0.5) { strides++; if (Math.hypot(f.x - w[0], f.z - w[1]) < w[2] * 0.75) treads++; } sec.set(f.id, [f.x, f.z, 0]); } } if (i % 15 === 0 && (f.mode === 'walk' || f.mode === 'stand' || f.mode === 'sit') && surf.at(f.x, f.z) === G.road) { road++; lost.set(f.mode, (lost.get(f.mode) ?? 0) + 1); } }
  } km += car.odo / 1000;
  }
  const off = (road / (seen / 15)) * 100, ok = inside === 0 && crossed >= (quiet ? 1 : 6) && leaps > 6 && walls / (seen / 10) < 0.01 && off < 3 && treads / strides < 0.04; if (!ok) bad++; console.log(`${name.padEnd(8)} ${ok ? 'ok ' : 'BAD'} people ${(seen / (seeds.length * 7200)).toFixed(0)}, inside the car ${inside}, in a wall ${((walls / (seen / 10)) * 100).toFixed(2)} %, on the asphalt ${off.toFixed(2)} %, treading on the spot ${((treads / strides) * 100).toFixed(1)} %, crossed ${crossed}, leaps ${leaps}, moved at once ${jump}, ${(ms / (seeds.length * 7200)).toFixed(3)} ms a step`, JSON.stringify(Object.fromEntries(modes)), JSON.stringify(Object.fromEntries(lost)), `car ${km.toFixed(1)} km`);
}
process.exit(bad ? 1 : 0);
