// Checks what happens when the player's car runs into things on the real map: walls hold, posts give way or stop the car,
// traffic is pushed, nothing sticks, sinks or flies. Run: npx tsx tools/istanbul-drive/check-crash.ts
import { fenced } from './fenced';
import { readFileSync } from 'node:fs';
import { CARS, CAR_IDS } from '../../games/istanbul-drive/cars';
import { Car, type Block } from '../../games/istanbul-drive/drive';
import { setCity } from '../../games/istanbul-drive/map';
import { Pilot } from '../../games/istanbul-drive/pilot';
import { Net } from '../../games/istanbul-drive/route';
import { Solids, Surface } from '../../games/istanbul-drive/surface';
import { Things } from '../../games/istanbul-drive/things';
import { Traffic } from '../../games/istanbul-drive/traffic';

const raw = readFileSync(new URL('../../public/assets/ayvago/istanbul-drive/map.bin', import.meta.url)), map = setCity(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer), surf = new Surface(map), solids = new Solids(map), things = new Things(map, surf, solids), net = new Net(map); fenced(map, surf, solids);
let bad = 0; const say = (n: string, ok: boolean, t: string): void => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', n, t); };
/** In a house: a line to the far side crosses an odd number of walls. */
const inside = (x: number, z: number): boolean => map.houses.some((h) => { if (Math.hypot(h.cx - x, h.cz - z) > h.r || h.roof === 3) return false; let c = false; for (let i = 0, j = h.x.length - 1; i < h.x.length; j = i++) if (h.z[i] > z !== h.z[j] > z && x < ((h.x[j] - h.x[i]) * (z - h.z[i])) / (h.z[j] - h.z[i]) + h.x[i]) c = !c; return c; });
for (const id of CAR_IDS) {
  // wild drives: full gas with a wandering wheel from forty places, off the road and into whatever comes
  let n = 0, walls = 0, posts = 0, fell = 0, inHouse = 0, high = 0, deep = 0, flips = 0, stuck = 0, worst = 1, nan = 0, top = 0; const t0 = performance.now();
  for (let k = 0; k < 40; k++) {
    const e = map.edges[net.spots[(k * 131 + 17) % net.spots.length]], p = map.along(e, e.len / 2), c = new Car(CARS[id], surf, solids); for (let j = 0; j < 9; j++) things.chunk(map.chunkAt(p.x + ((j % 3) - 1) * 150, p.z + (Math.floor(j / 3) - 1) * 150)); c.place(p.x, p.z, Math.atan2(p.tx, p.tz)); let still = 0;
    for (let i = 0; i < 12 * 60; i++) { const t = i / 60; const back = still > 1.2 && (still < 3 || still > 4.5); c.pedals.gas = back ? 0 : 1; c.pedals.brake = back ? 1 : 0; c.pedals.steer = 0.5 * Math.sin(t * 0.8 + k) + 0.3 * Math.sin(t * 2.3 + k * 2); c.pedals.hand = 0; c.run(1 / 60); n++; if (Math.abs(c.speed) < 0.4) still += 1 / 60; else if (still > 0 && Math.abs(c.speed) > 2.5) still = 0; if (still > 7) { stuck++; console.log('     stuck', id, k, c.p.map((v) => +v.toFixed(1)).join(' '), 'yaw', c.yaw.toFixed(2), 'gear', c.gear, 'health', c.health.toFixed(2), 'v', c.speed.toFixed(2), 'last', c.knocks.length, solids.wallsAt(c.p[0], c.p[2]).filter((w) => { const dx = w.bx - w.ax, dz = w.bz - w.az, q = Math.max(0, Math.min(1, ((c.p[0] - w.ax) * dx + (c.p[2] - w.az) * dz) / (dx * dx + dz * dz))); return Math.hypot(w.ax + dx * q - c.p[0], w.az + dz * q - c.p[2]) < 3; }).length, solids.postsNear(c.p[0], c.p[2], 4, []).filter((q) => !q.down).map((q) => `${q.kind}:${(q.x - c.p[0]).toFixed(1)},${(q.z - c.p[2]).toFixed(1)}`).join(' ')); break; } if (!Number.isFinite(c.p[0] + c.v[0])) { nan++; break; }
      const g = surf.height(c.p[0], c.p[2]); high = Math.max(high, c.p[1] - g); deep = Math.min(deep, c.p[1] - g); top = Math.max(top, c.kmh); if (c.U[1] < 0.2) { flips++; break; } if (i % 10 === 0 && inside(c.p[0], c.p[2])) inHouse++; for (const q of c.knocks.splice(0)) { if (q.what === 'wall' || q.what === 'fence') walls++; if (q.post) { posts++; if (q.post.down) fell++; } } }
    worst = Math.min(worst, c.health);
  }
  say(`${id} wild`, !nan && !inHouse && stuck < 3 && flips < 3 && high < 4 && deep > -0.2, `walls ${walls} posts ${posts} (${fell} down) in a house ${inHouse} stuck ${stuck} over ${flips} highest ${high.toFixed(1)} lowest ${deep.toFixed(2)} top ${Math.round(top)} worst health ${worst.toFixed(2)} ${((performance.now() - t0) / n).toFixed(3)} ms a frame`);
}
{ // through the traffic on the avenue
  const tr = new Traffic(net, solids, 5), hit = map.nearest(1286, 506, 60, (e) => e.net)!, a = map.along(hit.e, hit.s), yaw = Math.atan2(a.tx, a.tz), c = new Car(CARS.poyraz, surf, solids), eye = { x: a.x, z: a.z, yaw }, B: Block[] = [], to = map.nearest(-562, -811, 90, (e) => e.net)!, way = net.way(hit.e, hit.s, hit.e.lf ? 1 : -1, to.e, to.s), pilot = new Pilot(net, way!, 1); tr.want = 40; tr.fill(eye); pilot.start(c); pilot.pace = 1.7; let cars = 0, over = 0, honks = 0, moved = 0, away = 0; const s = c.spec;
  for (let i = 0; i < 40 * 60; i++) { const t = i / 60; pilot.drive(c, 1 / 60); c.pedals.steer += 0.10 * Math.sin(t * 1.4); eye.x = c.p[0]; eye.z = c.p[2]; eye.yaw = c.yaw; c.blocks = tr.blocks(c.p[0], c.p[2], 16, (x, z) => map.height(x, z), B); c.run(1 / 60); const m = c.ahead - s.len / 2; tr.run(1 / 60, eye, { x: c.p[0] + c.F[0] * m, z: c.p[2] + c.F[2] * m, yaw: c.yaw, vx: c.v[0], vz: c.v[2], hl: s.len / 2, hw: s.wide / 2 }); honks += tr.honks.splice(0).length; for (const k of c.knocks.splice(0)) if (k.what === 'car') cars++; for (const q of tr.cars) { if (q.loose) moved++; if (Math.hypot(q.x - c.p[0], q.z - c.p[2]) < 0.9) over++; } if (c.U[1] < 0.2) away++; }
  say('traffic', cars > 0 && over === 0 && !away, `knocks ${cars}, middle in middle ${over}, pushed ${moved > 0}, honks ${honks}, health ${c.health.toFixed(2)}, at ${Math.round(c.p[0])} ${Math.round(c.p[2])}`);
}
if (bad) process.exit(1);
