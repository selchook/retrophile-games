// Drives the five cars over the real map with a plain driver at the wheel: do they stay on the road, does the ground
// carry them, do walls and trees hold, how long does a second of it take? npx tsx tools/istanbul-drive/check-city.ts
import { fenced } from './fenced';
import { readFileSync } from 'node:fs';
import { AVENUE, setCity } from '../../games/istanbul-drive/map';
import { Solids, Surface } from '../../games/istanbul-drive/surface';
import { CARS, CAR_IDS } from '../../games/istanbul-drive/cars';
import { Car } from '../../games/istanbul-drive/drive';
import { Net } from '../../games/istanbul-drive/route';
import { Pilot } from '../../games/istanbul-drive/pilot';

const raw = readFileSync('public/assets/ayvago/istanbul-drive/map.bin'); let t = performance.now(); const lap = (): number => { const n = performance.now(), d = n - t; t = n; return Math.round(d); };
const map = setCity(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer); console.log('map', lap(), 'ms'); const surf = new Surface(map), solids = new Solids(map); console.log('solids', lap(), 'ms'); console.log(fenced(map, surf, solids), 'fences', lap(), 'ms'); const net = new Net(map); const good = net.good.reduce((a, b) => a + b, 0), all = map.edges.reduce((a, e) => a + (e.net ? Number(e.lf > 0) + Number(e.lb > 0) : 0), 0); console.log('net', lap(), 'ms;', good, 'of', all, 'legs hang together');
let bad = 0; const at = (x: number, z: number): { e: (typeof map.edges)[number]; s: number } => { const n = map.nearest(x, z, 80, (e) => net.good[e.id * 2] === 1)!; return { e: n.e, s: n.s }; };
// along the avenue from the east to the west, back on the coast road
const east = at(2394, 1367), west = at(-1579, -1057), mid = at(1286, 506); const TRIPS: [string, ReturnType<typeof at>, ReturnType<typeof at>][] = [['avenue', east, west], ['coast', west, east], ['back streets', mid, at(560, -20)]];
for (const [n, a, b] of TRIPS) { const w = net.way(a.e, a.s, 0, b.e, b.s); if (!w) { console.log('NO WAY', n); bad++; continue; } const names = [...new Set(w.legs.map((l) => net.edge(l).name))]; console.log(n, (w.len / 1000).toFixed(1), 'km', Math.round(w.time / 60), 'min', names.slice(0, 9).join(' > '), names.includes(AVENUE)); } console.log('routes', lap(), 'ms');
for (const id of CAR_IDS) for (const [n, a, b] of TRIPS) {
  const w = net.way(a.e, a.s, 0, b.e, b.s); if (!w) continue; const c = new Car(CARS[id], surf, solids), p = new Pilot(net, w); p.start(c); t = performance.now(); let T = 0, worst = 0, hit = 0, dv = 0, up = 1, stuck = 0, top = 0, off = 0; const G: number[] = [];
  while (T < 150 && !p.done) { p.drive(c, 1 / 60); c.run(1 / 60); T += 1 / 60; worst = Math.max(worst, p.miss); up = Math.min(up, c.U[1]); top = Math.max(top, c.kmh); G.push(Math.hypot(c.ax, c.az)); if (c.wheels.every((q) => q.cls !== 1)) off += 1 / 60; for (const k of c.knocks) if (k.what !== 'ground') { hit++; if (k.dv > dv) { dv = k.dv; console.log('   hit', k.what, k.post?.kind ?? '', k.dv.toFixed(1), Math.round(k.wx), Math.round(k.wz), 'at', T.toFixed(0), 's'); } } c.knocks.length = 0; if (c.kmh < 1 && T > 3) stuck++; }
  G.sort((x, y) => x - y); const ms = performance.now() - t, ok = up > 0.8 && dv < 1.5 && off < 2 && Number.isFinite(c.p[0]); if (!ok) bad++; console.log(ok ? 'ok ' : 'BAD', id.padEnd(7), n.padEnd(13), `${(p.gone / 1000).toFixed(2)} km in ${T.toFixed(0)} s, top ${top.toFixed(0)}, off line ${worst.toFixed(1)} m, off road ${off.toFixed(1)} s, up ${up.toFixed(2)}, hits ${hit} (${dv.toFixed(1)}), g95 ${(G[Math.floor(G.length * 0.95)] / 9.81).toFixed(2)}, ${(ms / T / 60).toFixed(2)} ms a frame`);
}
console.log(bad ? `${bad} BAD` : 'all fine'); process.exitCode = bad ? 1 : 0;
