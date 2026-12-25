// Lets the traffic run round six places and looks for what must not happen: cars inside each other, a red light run (more than 0.8 s after it came on),
// jams that never clear. npx tsx tools/istanbul-drive/check-traffic.ts [place] [seed] (LOG=1 names every case)
import { fenced } from './fenced';
import { readFileSync } from 'node:fs';
import { setCity } from '../../games/istanbul-drive/map';
import { Solids, Surface } from '../../games/istanbul-drive/surface';
import { Net } from '../../games/istanbul-drive/route';
import { overlap } from '../../games/istanbul-drive/drive';
import { Traffic } from '../../games/istanbul-drive/traffic';

const raw = readFileSync('public/assets/ayvago/istanbul-drive/map.bin'), map = setCity(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer), net = new Net(map), solids = new Solids(map); let bad = 0; fenced(map, new Surface(map), solids);
const PLACES: [string, number, number][] = [['avenue', 1286, 506], ['shops', 620, 14], ['west', -562, -811], ['coast', 1113, 938], ['kalamis', -1579, -1057], ['east', 2394, 1367]];
for (const [n, x, z] of PLACES.filter((p) => !process.argv[2] || p[0] === process.argv[2])) {
  const T = new Traffic(net, solids, Number(process.argv[3] ?? 7)); T.want = 40; const eye = { x, z, yaw: 0.6 }; T.fill(eye); let v = 0, k = 0, hits = 0, red = 0, worst = 0, ms = 0; const was = new Map<number, [number, number]>(), open = new Map<number, number>(), pairs = new Set<string>(); let example = '';
  for (let f = 0; f < 30 * 150; f++) { const t = performance.now(); T.run(1 / 30, eye, null); ms += performance.now() - t; if (f % 6) continue;
    for (const m of T.cars) if (T.light(m.leg) !== 0) open.set(m.leg, f);
    for (const m of T.cars) { v += m.v; k++; worst = Math.max(worst, m.wait); const w = was.get(m.id); if (w && !m.turn && w[0] === m.leg) { const line = T.stopS(m.leg) - m.hl; if (w[1] < line && m.s >= line + 0.4 && T.light(m.leg) === 0 && f - (open.get(m.leg) ?? -99) > 24) { red++; if (process.env.LOG) console.log('red', (f / 30).toFixed(0) + ' s', m.kind, net.edge(m.leg).name, m.leg, 'v', m.v.toFixed(1), 'at', m.x.toFixed(0), m.z.toFixed(0), 'line', (T.stopS(m.leg)).toFixed(1), 's', w[1].toFixed(1), '->', m.s.toFixed(1), 'len', net.edge(m.leg).len.toFixed(0)); } } was.set(m.id, [m.turn ? -1 : m.leg, m.s]); }
    for (let i = 0; i < T.cars.length; i++) for (let j = 0; j < i; j++) { const a = T.cars[i], b = T.cars[j]; if (Math.abs(a.x - b.x) + Math.abs(a.z - b.z) > 16) continue; const c = overlap(a.x, a.z, Math.sin(a.yaw), Math.cos(a.yaw), a.hl - 0.15, a.hw - 0.1, b); if (c && c.dep > 0.25) { const q = a.id + ' ' + b.id; if (!pairs.has(q)) { pairs.add(q); hits++; if (process.env.LOG) console.log('touch', (f / 30).toFixed(0) + ' s', a.kind, a.turn ? 'turn' : 'on ' + a.leg, a.v.toFixed(1), 'l' + a.lane, '/', b.kind, b.turn ? 'turn' : 'on ' + b.leg, b.v.toFixed(1), 'l' + b.lane, 'dep', c.dep.toFixed(2), 'at', a.x.toFixed(0), a.z.toFixed(0)); example ||= `${a.kind} ${a.turn ? 'turning' : 'on ' + net.edge(a.leg).name} v${a.v.toFixed(1)} / ${b.kind} ${b.turn ? 'turning' : 'on ' + net.edge(b.leg).name} v${b.v.toFixed(1)} at ${Math.round(a.x)},${Math.round(a.z)}`; } } } }
  const parked = [...T.parked.values()].filter(Boolean).length, still = T.cars.filter((m) => m.wait > 45).length, ok = hits <= 4 && red === 0 && still < 4; if (!ok) bad++; console.log(ok ? 'ok ' : 'BAD', n.padEnd(8), `cars ${T.cars.length}, parked ${parked}, lights ${T.heads.length}, mean ${(v / k * 3.6).toFixed(0)} km/h, longest wait ${worst.toFixed(0)} s, waiting > 45 s: ${still}, touching pairs ${hits}, red ${red}, ${(ms / 4500).toFixed(2)} ms a step`, example);
}
process.exitCode = bad ? 1 : 0;
