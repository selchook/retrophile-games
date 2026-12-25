// Checks that one can walk there: from the car at the kerb to the counter, the waiting guest and the front doors of the jobs done
// on foot, round trees, railings, planters and parapets, with the real ground and the real obstacles.
// Run: npx tsx tools/istanbul-drive/check-walk.ts [front doors]
import { readFileSync } from 'node:fs';
import { Floors } from '../../games/istanbul-drive/floors';
import { setCity } from '../../games/istanbul-drive/map';
import { Places, type Spot, type Step } from '../../games/istanbul-drive/places';
import { Net } from '../../games/istanbul-drive/route';
import { Surface } from '../../games/istanbul-drive/surface';
import { Things } from '../../games/istanbul-drive/things';
import { toVenue } from '../../games/istanbul-drive/venues';
import { doorsOf } from './doors';
import { fenced } from './fenced';

const raw = readFileSync(new URL('../../public/assets/ayvago/istanbul-drive/map.bin', import.meta.url)), map = setCity(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer), surf = new Surface(map), net = new Net(map), D = doorsOf(map, surf), V = D.venues, S = D.solids;
const things = new Things(map, surf, S, (x, z) => V.some((v) => { if (Math.abs(v.x - x) > 14 || Math.abs(v.z - z) > 14) return false; const [a, b] = toVenue(v, x, z); return Math.abs(a) < v.plan.w / 2 + 0.7 && b > -1 && b < Math.max(v.plan.t, 1.6) + 1; })); for (let c = 0; c < map.nx * map.ny; c++) things.chunk(c); fenced(map, surf, S);
const places = new Places(net, D), floors = new Floors(surf, S, V), CELL = 0.16, R = 0.25;
/** Metres on foot, or -1. Steps higher than a stair's do not go. */
function walk(from: Spot, to: Step): number {
  const ox = Math.min(from.x, to.x) - 14, oz = Math.min(from.z, to.z) - 14, nx = Math.ceil((Math.abs(from.x - to.x) + 28) / CELL), nz = Math.ceil((Math.abs(from.z - to.z) + 28) / CELL), ok = new Int8Array(nx * nz), far = new Float32Array(nx * nz).fill(-1), at = (i: number): [number, number] => [ox + ((i % nx) + 0.5) * CELL, oz + (Math.floor(i / nx) + 0.5) * CELL], cell = (x: number, z: number): number => Math.floor((z - oz) / CELL) * nx + Math.floor((x - ox) / CELL);
  const free = (i: number): boolean => { if (!ok[i]) { const [x, z] = at(i), p = { x, z }; floors.push(p, R); ok[i] = Math.hypot(p.x - x, p.z - z) < 0.06 ? 1 : 2; } return ok[i] === 1; };
  const list: number[] = []; for (const [a, b] of [[1.45, 0.3], [-1.45, 0.3], [1.45, -1], [-1.45, -1]]) { const x = from.x + Math.cos(from.yaw) * a + Math.sin(from.yaw) * b, z = from.z - Math.sin(from.yaw) * a + Math.cos(from.yaw) * b, i = cell(x, z); if (free(i) && far[i] < 0) { far[i] = 0; list.push(i); } }
  for (let k = 0; k < list.length; k++) { const i = list[k], [x, z] = at(i); if (Math.hypot(x - to.x, z - to.z) < 0.5) return far[i]; const h = floors.height(x, z), c = i % nx, r = Math.floor(i / nx); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const cx = c + dx, rz = r + dz; if (cx < 0 || rz < 0 || cx >= nx || rz >= nz) continue; const j = rz * nx + cx; if (far[j] >= 0 || !free(j)) continue; const [u, w] = at(j); if (Math.abs(floors.height(u, w) - h) > 0.36) continue; far[j] = far[i] + CELL; list.push(j); } }
  return -1;
}
let bad = 0, n = 0, most = 0, sum = 0; const t0 = performance.now(), where: string[] = [];
const one = (from: Spot, to: Step, name: string): void => { n++; const m = walk(from, to); if (m < 0) { bad++; where.push(`${name} ${to.what} ${to.x.toFixed(0)} ${to.z.toFixed(0)}`); } else { sum += m; most = Math.max(most, m); } };
V.forEach((v) => { const k = places.kerb(v); if (!k) return; one(k, places.step(v, 'counter'), v.name); if (v.kind === 'kafe' || v.kind === 'lokanta') one(k, places.step(v, 'guest'), v.name); }); const inside = n;
let s = 5; const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; }; for (let i = 0; i < Number(process.argv[2] ?? 60); i++) { const h = places.home(r, places.known[i % places.known.length], 100, 2500); if (h) one(h.spot, h.step, h.spot.name.tr); }
console.log('ways', n, '(in venues', inside + ', front doors', n - inside + ')', 'no way', bad, 'mean', (sum / (n - bad)).toFixed(0), 'm, longest', most.toFixed(0), 'm, in', ((performance.now() - t0) / 1000).toFixed(1), 's'); for (const w of where) console.log('  no way:', w); if (bad) process.exit(1);
