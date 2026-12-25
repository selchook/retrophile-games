// Starts the traffic round every known place again and again: nobody may stand where the player's car is put.
//   npx tsx tools/istanbul-drive/check-start.ts
import { fenced } from './fenced';
import { readFileSync } from 'node:fs';
import { setCity } from '../../games/istanbul-drive/map';
import { Solids, Surface } from '../../games/istanbul-drive/surface';
import { Net } from '../../games/istanbul-drive/route';
import { overlap } from '../../games/istanbul-drive/drive';
import { Places, spotAt } from '../../games/istanbul-drive/places';
import { Traffic } from '../../games/istanbul-drive/traffic';

/** The garage's door: HOME in PlayScene.ts. */
const HOME = { x: -169, z: -247 };
const raw = readFileSync('public/assets/ayvago/istanbul-drive/map.bin'), map = setCity(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer), net = new Net(map), solids = new Solids(map), P = new Places(net); let bad = 0, n = 0; fenced(map, new Surface(map), solids);
for (const sp of [spotAt(net, HOME.x, HOME.z, undefined, 200)!, ...P.known, ...P.views, ...P.shops]) for (let seed = 1; seed <= 4; seed++) {
  const T = new Traffic(net, solids, seed); T.want = 40; const eye = { x: sp.x, z: sp.z, yaw: sp.yaw }, me = { ...eye, vx: 0, vz: 0, hl: 2.8, hw: 1.05 }; T.fill(eye); let hit = '';
  for (let f = 0; f < 120 && !hit; f++) { for (const m of f ? T.cars : [...T.cars, ...T.parked.values()]) if (m && Math.abs(m.x - me.x) + Math.abs(m.z - me.z) < 16 && overlap(me.x, me.z, Math.sin(me.yaw), Math.cos(me.yaw), me.hl, me.hw, m)) hit = `${m.kind} after ${(f / 20).toFixed(1)} s`; T.run(1 / 20, eye, me); }
  n++; if (hit) { bad++; console.log('BAD', sp.name?.en ?? '', Math.round(sp.x), Math.round(sp.z), 'seed', seed, hit); }
}
console.log(bad ? `${bad} of ${n} starts are not clear` : `all ${n} starts clear`); process.exitCode = bad ? 1 : 0;
