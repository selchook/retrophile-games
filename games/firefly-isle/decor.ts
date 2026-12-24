// Firefly Isle: what people have put on the island: tents and fires, the rings of the lantern stones,
// bridges, jetties, the farm, and the six old columns round the Great Lantern Tree.
import { cx, rand } from './defs';
import { farmFence, tentOf, type Isle } from './places';
import { FARM } from './layout';
import type { Fixed } from './terrain';

/** Where the column of each lantern stone stands round the Great Tree. */
export const columnOf = (isle: Isle, n: number): { x: number; z: number; rot: number } => {
  const s = isle.stones[n], a = Math.atan2(s.x - isle.tree.x, s.z - isle.tree.z);
  return { x: isle.tree.x + Math.sin(a) * 9, z: isle.tree.z + Math.cos(a) * 9, rot: a };
};

export function decor(isle: Isle): Fixed[] {
  const out: Fixed[] = [], w = isle.world, rnd = rand(99);
  const add = (kind: string, x: number, z: number, rot: number, s: Fixed['s'], region: number, y = w.ground(x, z), tilt = 0): void => { out.push({ kind, x, y, z, rot, s, region, tilt }); };
  isle.camps.forEach((c, n) => {
    const [tx, tz] = tentOf(c), side = (a: number, r: number): [number, number] => [c.x + Math.sin(c.rot + a) * r, c.z + Math.cos(c.rot + a) * r];
    add(n % 2 ? 'tent_smallopen' : 'tent_detailedopen', tx, tz, c.rot, n % 2 ? 5 : 4.4, n, c.y);
    add('campfire_stones', c.x, c.z, 0, 4.4, 0, c.y); add('campfire_logs', c.x, c.z, 0.5, 4.2, 0, c.y + 0.04);
    { const [x, z] = side(1.5, 2.5); add('log', x, z, c.rot + 0.1, 3.4, n); }
    { const [x, z] = side(2.6, 5); add('sign', x, z, c.rot, 3.6, n); }
    { const [x, z] = side(-2.2, 4.3); add('pot_large', x, z, rnd() * 6, 3.2, n); }
    { const [x, z] = side(-2.45, 4.9); add('log_stack', x, z, c.rot + 0.4, 3, n); }
  });
  isle.stones.forEach((s) => { add('path_stonecircle', s.x, s.z, s.rot, [4.8, 3, 4.8], 0, s.y + 0.01); add('statue_ring', s.x, s.z, s.rot, 5, 0, s.y + 0.05); });
  isle.stones.forEach((_s, n) => { const c = columnOf(isle, n), y = w.ground(c.x, c.z); add('statue_columndamaged', c.x, c.z, c.rot, 3.6, 6, y); });
  for (const d of w.decks) {
    const long = d.hw > d.hd, len = Math.max(d.hw, d.hd) * 2, wide = Math.min(d.hw, d.hd) * 2, jetty = d.y > 0.7 && d.y < 0.8 && len > 6, parts = jetty ? 2 : 1;
    for (let q = 0; q < parts; q++) {
      const o = parts === 1 ? 0 : (q - 0.5) * (len / 2);
      out.push({ kind: 'bridge_center_wood', x: d.x + (long ? o : 0), y: d.y - 0.9, z: d.z + (long ? 0 : o), rot: long ? Math.PI / 2 : 0, s: [wide, 3, len / parts], region: 0 });
    }
  }
  // the farm: rows of crops inside a fence that is open towards the farmer
  const fx = cx(FARM[0]), fz = cx(FARM[1]), fy = w.ground(fx, fz), rows: [string, number][] = [['crops_cornstaged', 4], ['crops_leafsstageb', 3.4], ['crops_wheatstageb', 3.6], ['crop_carrot', 3.4], ['crop_pumpkin', 3.2]];
  rows.forEach(([kind, s], q) => {
    const z = fz - 5 + q * 2.5;
    for (let p = 0; p < 4; p++) out.push({ kind: 'crops_dirtrow', x: fx - 4.8 + p * 3.2, y: fy - 0.03, z, rot: 0, s: [3.2, 3, 2.6], region: 0 });
    for (let p = 0; p < (kind === 'crop_pumpkin' ? 6 : 9); p++) out.push({ kind, x: fx - 5.7 + p * (kind === 'crop_pumpkin' ? 2.2 : 1.42) + (rnd() - 0.5) * 0.3, y: fy + 0.05, z: z + (rnd() - 0.5) * 0.25, rot: rnd() * 6.28, s: s * (0.85 + rnd() * 0.3), region: 0 });
  });
  for (const f of farmFence()) out.push({ kind: 'fence_simple', x: fx + f.x, y: fy, z: fz + f.z, rot: f.rot, s: [2.4, 2.7, 2.7], region: 0 });
  // a few old columns, half sunk, in odd places
  for (const [i, j, r] of [[44, 34, 2], [70, 52, 4], [39, 55, 2], [66, 66, 5], [72, 32, 3]] as [number, number, number][]) { const x = cx(i) + rnd(), z = cx(j) + rnd(); if (w.pathDist(x, z) > 3) add('statue_columndamaged', x, z, rnd() * 6, 3 + rnd(), r, w.ground(x, z) - 0.3, (rnd() - 0.5) * 0.3); }
  return out;
}

