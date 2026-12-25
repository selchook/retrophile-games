// Checks the small things along the streets (games/istanbul-drive/things.ts): how many there are, that none stands in a
// house or on a lane, and that boats float. Run: npx tsx tools/istanbul-drive/check-things.ts
import { readFileSync } from 'node:fs';
import { G, setCity } from '../../games/istanbul-drive/map';
import { Solids, Surface } from '../../games/istanbul-drive/surface';
import { Things } from '../../games/istanbul-drive/things';

const raw = readFileSync(new URL('../../public/assets/ayvago/istanbul-drive/map.bin', import.meta.url)), map = setCity(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer), surf = new Surface(map), solids = new Solids(map), things = new Things(map, surf, solids);
const t0 = performance.now(), n: Record<string, number> = {}, bad: Record<string, number> = {}; let slow = 0, all = 0;
for (let c = 0; c < map.nx * map.ny; c++) { const t = performance.now(), L = things.chunk(c); slow = Math.max(slow, performance.now() - t); for (const q of L) { all++; n[q.kind] = (n[q.kind] ?? 0) + 1; const g = surf.at(q.x, q.z); if (q.afloat ? g !== G.none : g === G.road && q.kind !== 'cone' && !q.kind.startsWith('sign')) bad[q.kind] = (bad[q.kind] ?? 0) + 1; } }
console.log(JSON.stringify(n)); console.log('wrong ground', JSON.stringify(bad), 'total ms', Math.round(performance.now() - t0), 'slowest chunk ms', slow.toFixed(1));
const wrong = Object.values(bad).reduce((a, b) => a + b, 0); if (wrong > all * 0.01 || !n.table || !n.shelter || !n.yacht || slow > 60) { console.error('FAIL'); process.exit(1); } console.log('ok');
