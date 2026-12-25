// Checks the named places, the photo spots, the workshops and the cameras: each has a kerb, and there is a way between them.
import { readFileSync } from 'node:fs';
import { setCity } from '../../games/istanbul-drive/map';
import { Places, PLACES, VIEWS } from '../../games/istanbul-drive/places';
import { Net } from '../../games/istanbul-drive/route';
const raw = readFileSync(new URL('../../public/assets/ayvago/istanbul-drive/map.bin', import.meta.url)), map = setCity(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer), net = new Net(map), t0 = performance.now(), pl = new Places(net); let bad = 0;
console.log('places', pl.known.length, 'of', PLACES.length, 'views', pl.views.length, 'of', VIEWS.length, 'shops', pl.shops.length, 'cameras', pl.cams.length, 'in', (performance.now() - t0).toFixed(1), 'ms');
for (const s of [...pl.known, ...pl.views, ...pl.shops]) { const o = [...PLACES, ...VIEWS].find((p) => p[2].tr === s.name.tr); console.log(`  ${s.name.tr.padEnd(34)} ${String(Math.round(s.x)).padStart(6)} ${String(Math.round(s.z)).padStart(6)}  ${o ? 'off by ' + Math.round(Math.hypot(o[0] - s.x, o[1] - s.z)) + ' m' : ''}  ${s.e.name}`); }
for (const c of pl.cams) console.log('  camera', Math.round(c.x), Math.round(c.z), c.limit, c.spot.e.name);
const all = [...pl.known, ...pl.views, ...pl.shops, ...pl.cams.map((c) => c.spot)]; let slow = 0; for (let i = 0; i < all.length; i++) { const a = all[i], b = all[(i * 7 + 3) % all.length]; if (a.e === b.e) continue; const q = performance.now(), w = net.way(a.e, a.s, 0, b.e, b.s); slow = Math.max(slow, performance.now() - q); if (!w) { bad++; console.log('no way', a.name.tr, '→', b.name.tr); } } console.log('slowest way', slow.toFixed(1), 'ms'); if (bad || pl.known.length < PLACES.length - 1 || pl.shops.length < 4 || pl.cams.length < 5) process.exit(1);
