// Does any house stand in the road, or hang over it? For every wall of every house: how much of it stands on asphalt between the
// kerbs, and how far from the wall the asphalt begins (balconies, bays, eaves and awnings must end before it).
//   npx tsx tools/istanbul-drive/check-houses.ts [-v]
import { readFileSync } from 'node:fs';
import { G, inRing, setCity, type Edge } from '../../games/istanbul-drive/map';
import { Builder, Mesh, type Built } from '../../games/istanbul-drive/build';
import { Surface } from '../../games/istanbul-drive/surface';
const loud = process.argv.includes('-v'), raw = readFileSync('public/assets/ayvago/istanbul-drive/map.bin'), map = setCity(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer), surf = new Surface(map);
let walls = 0, inRoad = 0; const list: [number, string][] = [];
for (const h of map.houses) {
  if (h.roof === 3) continue; const n = h.x.length; let deep = 0, on = 0, at = [0, 0];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = h.x[i], az = h.z[i], bx = h.x[j], bz = h.z[j], l = Math.hypot(bx - ax, bz - az); if (l < 0.3) continue; walls++; for (let s = 0.25; s < l; s += 0.5) { const x = ax + ((bx - ax) * s) / l, z = az + ((bz - az) * s) / l; let e: { e: Edge; off: number; d: number } | null = null; if (surf.at(x, z) === G.road) { on += 0.5; e = map.nearest(x, z, 30, (q) => q.cls < 8); if (e) { const d = e.e.w / 2 - Math.abs(e.off); if (d > deep) { deep = d; at = [x, z]; } } } } }
  // the middle of a road running through the house
  if (on > 0.9) { inRoad++; const q = map.nearest(at[0] || h.cx, at[1] || h.cz, 40); list.push([deep, `${h.id} floors ${h.floors} use ${h.use} at ${h.cx.toFixed(0)},${h.cz.toFixed(0)}: ${on.toFixed(1)} m of wall on asphalt, ${deep.toFixed(2)} m deep at ${at.map((v) => v.toFixed(0))}, ${q?.e.name || '-'} (${q?.e.cls}, w ${q?.e.w.toFixed(1)}, walk ${q?.e.walk.toFixed(1)}, net ${q?.e.net})`]); }
}
list.sort((a, b) => b[0] - a[0]); console.log(`houses ${map.houses.length}, walls ${walls}, houses with walls on asphalt ${inRoad}`); for (const [, s] of list.slice(0, loud ? 999 : 25)) console.log('  ' + s);
// what the houses' own drawing puts over a road: every corner of walls, trim, signs and rails above a man's height
const inside = (x: number, z: number): boolean => [[0, 0], [0.15, 0], [-0.15, 0], [0, 0.15], [0, -0.15]].every(([a, b]) => surf.at(x + a, z + b) === G.road);   // more than a hand's breadth past the kerb
const build = new Builder(map, surf), over: [number, string][] = []; let seen = 0;
for (const h of map.houses) {
  if (!h.inner || h.roof === 3) continue; const M = (): Mesh => new Mesh(0, 0), b = { ground: M(), paint: M(), wear: M(), walls: M(), rails: M(), signs: M(), trim: M(), things: [] } as Built; (build as unknown as { house(b: Built, h: typeof h, near: boolean): void }).house(b, h, true); let bad = 0, at = '';
  for (const [k, m] of Object.entries(b)) if (m instanceof Mesh) for (let i = 0; i < m.p.length; i += 3) { seen++; const x = m.p[i], z = m.p[i + 2]; if (m.p[i + 1] > map.height(x, z) + 0.3 && inside(x, z) && !inRing(h.x, h.z, x, z)) { bad++; at ||= `${k} ${x.toFixed(1)},${(m.p[i + 1] - map.height(x, z)).toFixed(1)} up,${z.toFixed(1)}`; } }
  if (bad) over.push([bad, `${h.id} floors ${h.floors} use ${h.use} roof ${h.roof}: ${bad} corners over the road, ${at}`]);
}
over.sort((a, b) => b[0] - a[0]); console.log(`corners looked at ${seen}, houses that hang over a road ${over.length}`); for (const [, s] of over.slice(0, loud ? 999 : 15)) console.log('  ' + s);
if (inRoad > 8 || (list[0]?.[0] ?? 0) > 0.1 || over.length > 12) { console.error('FAIL'); process.exit(1); } console.log('ok');
