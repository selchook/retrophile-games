// Firefly Isle: everything that stands, hides or lives on the island: the camps and their campers, the
// lantern stones, fireflies, acorns, chests, animals, horses, canoes, bee hives, rockfalls, updrafts,
// giant mushrooms, the three courses, and the plants and rocks. Made once from the fixed seed, so
// every run plays the same island and what is learnt in one run helps in the next.
import { C, HL, N, REGION_ID, ci, cx, rand, type Region } from './defs';
import { CAMPS, FARM, SLIDES, STONES, TORS, TREE, buildWorld } from './layout';
import { PERCH, type Slide } from './rocks';
import { DIRS, ISLETS, type Prop, type World } from './world';

export interface Spot { x: number; y: number; z: number }
export interface Fly extends Spot { id: number; region: number; kind: 'trail' | 'high' | 'jump' | 'water' }
export interface Turned extends Spot { rot: number }
export type TaskId = 'farm' | 'row' | 'run' | 'dog' | 'glide' | 'soup';
export const TASKS: TaskId[] = ['farm', 'row', 'run', 'dog', 'glide', 'soup'];
/** A camper: who they are (the model), and the task they give (the keeper gives none). */
export interface Npc extends Turned { id: string; model: string; task: TaskId | null; region: number }
export type AnimalKind = 'sheep' | 'donkey' | 'fox' | 'deer' | 'alpaca' | 'cow';
export interface Friend extends Spot { id: number; kind: AnimalKind; region: number }
export interface Vent extends Spot { r: number; top: number }
export interface Course { gates: Turned[]; time: number }

export interface Isle {
  world: World;
  start: Turned;
  camps: Turned[];
  stones: Turned[];
  tree: Spot;
  npcs: Npc[];
  flies: Fly[];
  acorns: Spot[];
  chests: Turned[];
  friends: Friend[];
  horses: Turned[];
  canoes: Turned[];
  hives: Spot[];
  slides: Slide[];
  vents: Vent[];
  courses: Record<'row' | 'run' | 'glide', Course>;
  items: Record<'farm' | 'soup', Spot[]>;
  dog: Spot;
}

/** The farm's fence pieces round its middle (metres), each 2.4 long, open towards the farmer. */
export function farmFence(): { x: number; z: number; rot: number }[] {
  const out: { x: number; z: number; rot: number }[] = [], X = 7.2, Z = 7.2;
  for (let q = 0; q < 6; q++) { const o = -6 + q * 2.4; out.push({ x: o, z: -Z, rot: 0 }, { x: o, z: Z, rot: 0 }, { x: -X, z: o, rot: Math.PI / 2 }); if (q !== 3 && q !== 4) out.push({ x: X, z: o, rot: Math.PI / 2 }); }
  return out;
}

const CROWN = 4;
/** A camp's tent stands behind the fire. */
export const tentOf = (c: Turned): [number, number] => [c.x - Math.sin(c.rot) * 4.4, c.z - Math.cos(c.rot) * 4.4];

export function buildIsle(): Isle {
  const w = buildWorld(), rnd = rand(4711);
  const taken: { x: number; z: number; r: number }[] = [];
  const claim = (x: number, z: number, r: number): void => { taken.push({ x, z, r }); };
  const free = (x: number, z: number, r: number): boolean => taken.every((t) => Math.hypot(t.x - x, t.z - z) > t.r + r);
  const spot = (i: number, j: number, up = 0, dx = 0, dz = 0): Spot => { const x = cx(i) + dx, z = cx(j) + dz; return { x, z, y: w.ground(x, z) + up }; };
  const regionOf = (s: Spot): number => w.regionAt(s.x, s.z);

  // ---------------------------------------------------------------- the camps and the lantern stones
  const start: Turned = { ...spot(53, 91), rot: Math.PI };
  claim(start.x, start.z, 5);
  const camps: Turned[] = CAMPS.map(([i, j], n) => ({ ...spot(i, j, 0, 0, 0), rot: [0.3, 1.9, 0.6, 3.6, 4.2, 5.2, 0][n] }));
  for (const c of camps) claim(c.x, c.z, 6.5);
  const stones: Turned[] = STONES.map(([i, j], n) => ({ ...spot(i, j), rot: [0, 1.2, 0.4, 2.6, 4.4, 5.4][n] }));
  for (const s of stones) claim(s.x, s.z, 5);
  const tree = spot(TREE[0], TREE[1]);
  claim(tree.x, tree.z, 13);
  const farm = spot(FARM[0], FARM[1]);
  claim(farm.x, farm.z, 13);
  const npcAt = (id: string, model: string, task: TaskId | null, region: number, x: number, z: number, tx: number, tz: number): Npc => ({ id, model, task, region, x, z, y: w.ground(x, z), rot: Math.atan2(tx - x, tz - z) });
  const byCamp = (n: number, id: string, model: string, task: TaskId | null, a: number): Npc => {
    const c = camps[n];
    return npcAt(id, model, task, n, c.x + Math.sin(a) * 2.7, c.z + Math.cos(a) * 2.7, c.x + Math.sin(a) * 5, c.z + Math.cos(a) * 5);
  };
  const npcs: Npc[] = [
    byCamp(0, 'keeper', 'male-f', null, 0.2),
    npcAt('farmer', 'female-c', 'farm', 0, farm.x + 9.5, farm.z + 3, farm.x + 14, farm.z + 6),
    byCamp(1, 'fisher', 'male-a', 'row', 0.2),
    byCamp(2, 'runner', 'female-b', 'run', 5.4),
    byCamp(3, 'ranger', 'female-e', 'dog', 3.4),
    byCamp(4, 'pilot', 'male-b', 'glide', 2.6),
    byCamp(5, 'cook', 'female-f', 'soup', 1.2),
  ];

  // ---------------------------------------------------------------- the shore: canoes at their docks
  const canoes: Turned[] = [];
  const shoreFrom = (i: number, j: number, dx: number, dz: number): void => {
    let x = cx(i), z = cx(j);
    const l = Math.hypot(dx, dz);
    dx /= l; dz /= l;
    while (w.coastDist(x, z) > -4.2) { x += dx; z += dz; }
    canoes.push({ x, y: 0, z, rot: Math.atan2(dx, dz) + Math.PI / 2 });
    const x0 = x - dx * 5.6, z0 = z - dz * 5.6;
    // a jetty from the beach to the boat
    if (Math.abs(dx) > Math.abs(dz)) w.decks.push({ x: x0, z: z0, hw: 4.4, hd: 1.1, y: 0.75, thick: 0.4 }); else w.decks.push({ x: x0, z: z0, hw: 1.1, hd: 4.4, y: 0.75, thick: 0.4 });
    claim(x0, z0, 5);
  };
  shoreFrom(29, 76, -1, 0);
  shoreFrom(57, 90, 0, 1);
  shoreFrom(90, 70, 1, 0);
  shoreFrom(28, 40, -1, 0);

  // ---------------------------------------------------------------- bridges where a path meets a river
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (w.onPath[j * N + i] !== 2) continue;
    const alongX = w.onPath[j * N + i - 1] > 0 && w.onPath[j * N + i + 1] > 0;
    w.decks.push({ x: cx(i), z: cx(j), hw: alongX ? 2.2 : 1.25, hd: alongX ? 1.25 : 2.2, y: w.level(i, j) * HL + 0.12, thick: 0.5 });
  }

  // ---------------------------------------------------------------- giant mushrooms (they throw you up)
  const shrooms: [number, number, number, number][] = [[84, 81, 1.9, 2.4], [91, 67, 1.9, 2.6], [71.6, 65.4, 1.7, 2.2], [73, 78.5, 2.1, 2.9], [79, 73.4, 1.6, 2], [86.5, 67, 1.8, 2.4], [69, 76, 1.9, 2.6], [85, 74, 2.2, 3.2], [77.6, 81.4, 1.7, 2.1], [94.6, 73, 1.8, 2.3], [36, 26.6, 1.6, 2.1], [57.4, 82.2, 1.6, 2]];
  for (const [i, j, r, h] of shrooms) {
    const s = spot(i, j);
    if (w.waterAt(s.x, s.z) > -90 && w.waterAt(s.x, s.z) > s.y) s.y = w.waterAt(s.x, s.z) - 0.3;
    w.addPillar({ x: s.x, z: s.z, r, y0: s.y, y1: s.y + h, stand: true, bounce: true });
    w.props.push({ kind: 'bigshroom', x: s.x, y: s.y, z: s.z, rot: i, s: r, region: h * 10, big: true });
    claim(s.x, s.z, r + 0.6);
  }

  // ---------------------------------------------------------------- warm winds that carry the leaf up
  const vents: Vent[] = ([[90, 45], [75, 41], [79, 45], [43, 53], [54, 38], [38.6, 63], [70, 45], [46, 24.6]] as [number, number][]).map(([i, j]) => { const s = spot(i, j); return { ...s, r: 2.7, top: s.y + 24 }; });
  for (const v of vents) claim(v.x, v.z, 3.4);

  // ---------------------------------------------------------------- the courses
  const courseOf = (pts: Spot[], pace: number): Course => {
    let len = 0;
    const gates = pts.map((p, n) => {
      const a = pts[Math.max(0, n - 1)], b = pts[Math.min(pts.length - 1, n + 1)];
      if (n) len += Math.hypot(p.x - pts[n - 1].x, p.z - pts[n - 1].z);
      return { ...p, rot: Math.atan2(b.x - a.x, b.z - a.z) };
    });
    return { gates, time: Math.round(len / pace) };
  };
  const trail = w.paths[3], runPts: Spot[] = [];
  for (let q = 5; q < trail.length && runPts.length < 9; q += 4) { const [x, z] = trail[q]; if (w.regionAt(x, z) === REGION_ID.amber) runPts.push({ x, z, y: w.ground(x, z) + 1.3 }); }
  const rowPts: Spot[] = ([[21, 80], [17.5, 85], [19.5, 90], [18, 97], [11, 99], [8, 92], [10.5, 87], [15, 80], [13, 73], [19, 71]] as [number, number][]).map(([i, j]) => ({ x: cx(i), y: 0.9, z: cx(j) }));
  const top = spot(97, 39), mesa = spot(83, 49);
  const glidePts: Spot[] = [[95, 40.2, -0.2], [92.8, 41.9, -2.6], [90.6, 44, -5.5], [88.4, 45.6, 0.6], [86, 47, -1.6]].map(([i, j, dy]) => ({ x: cx(i), z: cx(j), y: top.y + 1.4 + dy }));
  glidePts.push({ x: mesa.x, z: mesa.z, y: mesa.y + 1.6 });
  const courses = { run: courseOf(runPts, 5.3), row: courseOf(rowPts, 7), glide: courseOf(glidePts, 3.6) };
  for (const g of runPts) claim(g.x, g.z, 2);

  // ---------------------------------------------------------------- the rockfalls: loose rock on a ledge, scree where they end
  const slides: Slide[] = SLIDES.map((o) => {
    const [dx, dz] = o.to, x = cx(o.perch[0]) + dx * C * 0.5, z = cx(o.perch[1]) + dz * C * 0.5, region = w.regionAt(x - dx, z - dz);
    const way = o.way.map(([i, j]) => [cx(i), cx(j)] as [number, number]), sort = region === REGION_ID.canyon ? 'rock' : 'stone';
    const lay = (kind: string, px: number, pz: number, s: number, big: boolean): void => {
      const y = w.ground(px, pz);
      w.props.push({ kind: sort + kind, x: px, y, z: pz, rot: rnd() * 6.283, s, region, big });
      if (big) w.addPillar({ x: px, z: pz, r: 0.42 * s, y0: y - 0.5, y1: y + 0.36 * s, stand: true });
    };
    const from = (a: number, b: number): [number, number] => [x + dx * a + dz * b, z + dz * a - dx * b];
    // a gap between two big rocks at the edge; more loose rock lies behind
    for (const b of [-1.65, 1.65]) lay('_largeb', ...from(-0.95, b), 1.5, true);
    lay('_larged', ...from(-PERCH - 1.1, 0.3), 1.9, false); lay('_smalld', ...from(-1.6, -0.9), 2.6, false); lay('_smallb', ...from(-0.5, 0.7), 2.4, false);
    claim(x - dx * PERCH, z - dz * PERCH, 2.6);
    const line: [number, number][] = [[x, z], ...way];
    for (let q = 1; q < line.length; q++) for (let k = 0; k < 4; k++) claim(line[q - 1][0] + ((line[q][0] - line[q - 1][0]) * k) / 4, line[q - 1][1] + ((line[q][1] - line[q - 1][1]) * k) / 4, 1.5);
    const e = way[way.length - 1], l = way[way.length - 2], a = Math.atan2(e[0] - l[0], e[1] - l[1]);
    for (let q = 0; q < 7; q++) { const f = -1 + q * 0.7, b = (q % 2 ? 1 : -1) * (1.2 + rnd() * 1.3); lay(q % 3 ? '_smalld' : '_smallb', e[0] + Math.sin(a) * f + Math.cos(a) * b, e[1] + Math.cos(a) * f - Math.sin(a) * b, 1.8 + rnd() * 1.4, false); }
    // two standing rocks catch most of them
    for (const b of [-1.05, 1.05]) lay('_largeb', e[0] + Math.sin(a) * 2.7 + Math.cos(a) * b, e[1] + Math.cos(a) * 2.7 - Math.sin(a) * b, 2.5, true);
    return { lip: { x, z, y: w.ground(x - dx, z - dz) }, dx, dz, way, r: o.r, gap: o.gap, push: o.push, region };
  });

  // ---------------------------------------------------------------- hidden things
  const acorns: Spot[] = [], chests: Turned[] = [], flies: Fly[] = [];
  const fly = (kind: Fly['kind'], s: Spot, region = regionOf(s)): void => { flies.push({ id: flies.length, kind, region, x: s.x, y: s.y, z: s.z }); claim(s.x, s.z, kind === 'jump' ? 0.4 : 1.2); };
  const seen: Record<number, number> = {};
  const tors = TORS.filter((t, n) => TORS.findIndex((o) => o.i === t.i && o.j === t.j) === n);
  for (const t of tors) {
    const s = spot(t.i, t.j), r = regionOf(s), n = (seen[r] = (seen[r] ?? 0) + 1);
    if (n === 1) acorns.push(s); else if (n === 2) chests.push({ ...s, rot: rnd() * 6.28 }); else fly('high', { ...s, y: s.y + 1.3 }, r);
    claim(s.x, s.z, 2.4);
  }
  ISLETS.forEach((s, n) => {
    if (n === 0) return;
    const y = w.ground(s.x, s.z);
    if (n % 2) chests.push({ x: s.x, y, z: s.z, rot: rnd() * 6.28 }); else acorns.push({ x: s.x, y, z: s.z });
    claim(s.x, s.z, 2.4);
  });
  // two more on the shoulders of the peak, one on the highest giant mushroom, a chest behind the summit
  for (const [i, j] of [[47, 44], [66, 60]] as [number, number][]) { const s = spot(i, j); acorns.push(s); claim(s.x, s.z, 1.5); }
  { const p = w.pillars[7]; acorns.push({ x: p.x, z: p.z, y: p.y1 + 6.2 }); }
  { const s = spot(60, 47); chests.push({ ...s, rot: 0 }); claim(s.x, s.z, 2); }

  // fireflies: along the paths, on high ground, over people's heads, over the water
  const spread = (list: Spot[], n: number, gap: number, kind: Fly['kind'], region: number): void => {
    let g = gap;
    const pool = list.slice();
    for (let k = pool.length - 1; k > 0; k--) { const q = Math.floor(rnd() * (k + 1)); [pool[k], pool[q]] = [pool[q], pool[k]]; }
    let left = n;
    while (left > 0 && g > 3) {
      for (const s of pool) {
        if (left <= 0) break;
        if (flies.some((f) => Math.hypot(f.x - s.x, f.z - s.z) < g) || !free(s.x, s.z, 0.3)) continue;
        fly(kind, s, region); left--;
      }
      g *= 0.75;
    }
  };
  for (let r = 0; r <= 6; r++) {
    const way: Spot[] = [], high: Spot[] = [], open: Spot[] = [], wet: Spot[] = [];
    for (const p of w.paths) for (const [x, z] of p) if (w.regionAt(x, z) === r && w.level(ci(x), ci(z)) > 0 && !w.riverCell[ci(z) * N + ci(x)]) way.push({ x, z, y: w.ground(x, z) + 1.15 });
    for (let j = 2; j < N - 2; j++) for (let i = 2; i < N - 2; i++) {
      const k = j * N + i, x = cx(i), z = cx(j), L = w.lv[k];
      if (w.region[k] !== r) continue;
      if (L === 0) { const d = w.coastDist(x, z); if (d < -4 && d > -11) wet.push({ x, z, y: 0.75 }); continue; }
      if (w.pool[k]) { if (w.pool[k + 1] && w.pool[k - 1] && w.pool[k + N] && w.pool[k - N]) wet.push({ x, z, y: w.water[k] + 0.75 }); continue; }
      if (w.onPath[k] || w.riverCell[k] || w.ramp[k] >= 0) continue;
      const drop = Math.max(...DIRS.map(([a, b]) => L - w.level(i + a, j + b)));
      if (drop >= 3 && drop <= 5) high.push({ x, z, y: L * HL + 1.2 });
      if (drop <= 0 && DIRS.every(([a, b]) => w.level(i + a, j + b) === L)) open.push({ x: x + (rnd() - 0.5) * 2, z: z + (rnd() - 0.5) * 2, y: L * HL + 2.95 });
    }
    const have = flies.filter((f) => f.region === r).length;
    spread(way, r === 6 ? 5 : 4, 26, 'trail', r);
    spread(wet, r === 6 ? 0 : 2, 34, 'water', r);
    spread(open, r === 6 ? 1 : 2, 30, 'jump', r);
    spread(high, r === 6 ? 6 : Math.max(0, 3 - have), 22, 'high', r);
  }

  // ---------------------------------------------------------------- the animals
  const near = (i: number, j: number, r: number): Spot => {
    for (let k = 0; k < 200; k++) {
      const s = spot(i, j, 0, (rnd() - 0.5) * k * 0.25, (rnd() - 0.5) * k * 0.25);
      const a = ci(s.x), b = ci(s.z), L = w.level(a, b);
      if (L > 0 && !w.pool[b * N + a] && !w.riverCell[b * N + a] && w.ramp[b * N + a] < 0 && free(s.x, s.z, r)) { claim(s.x, s.z, r); return s; }
    }
    return spot(i, j);
  };
  const friends: Friend[] = ([['sheep', 48, 73], ['donkey', 37, 73], ['fox', 33, 27], ['deer', 57, 15], ['alpaca', 82, 40], ['cow', 87, 77]] as [AnimalKind, number, number][]).map(([kind, i, j], id) => ({ id, kind, region: id, ...near(i, j, 2.4) }));
  const horses: Turned[] = ([[43.5, 78.5], [34, 48], [86, 37], [57, 70]] as [number, number][]).map(([i, j]) => ({ ...near(i, j, 2), rot: rnd() * 6.28 }));
  const dog = near(47, 27, 2);
  const items = {
    farm: ([[42, 83], [57, 90], [62, 84], [55, 74], [47, 69]] as [number, number][]).map(([i, j]) => near(i, j, 0.8)),
    soup: ([[86, 60], [89, 75], [80, 82], [71, 69], [73, 81]] as [number, number][]).map(([i, j]) => near(i, j, 0.8)),
  };
  const hives: Spot[] = ([[28, 34], [40, 41], [57, 85], [84, 71]] as [number, number][]).map(([i, j]) => near(i, j, 1.6));
  for (const h of hives) {
    w.addPillar({ x: h.x, z: h.z, r: 0.42, y0: h.y, y1: h.y + 5, stand: false });
    w.props.push({ kind: w.regionAt(h.x, h.z) === 2 ? 'tree_oak_fall' : 'tree_oak', x: h.x, y: h.y, z: h.z, rot: 0, s: 4.6, region: w.regionAt(h.x, h.z), big: true });
  }

  // tents, stones, chests and campers stand in the way
  for (const c of camps) { const [x, z] = tentOf(c); w.addPillar({ x, z, r: 1.5, y0: c.y - 0.5, y1: c.y + 2.2, stand: false }); w.addPillar({ x: c.x, z: c.z, r: 0.8, y0: c.y - 0.5, y1: c.y + 0.5, stand: false }); }
  for (const s of stones) w.addPillar({ x: s.x, z: s.z, r: 1.15, y0: s.y - 0.5, y1: s.y + 4, stand: false });
  for (const s of chests) w.addPillar({ x: s.x, z: s.z, r: 0.6, y0: s.y - 0.5, y1: s.y + 0.9, stand: true });
  for (const s of npcs) w.addPillar({ x: s.x, z: s.z, r: 0.45, y0: s.y - 0.5, y1: s.y + 1.7, stand: false });
  w.addPillar({ x: tree.x, z: tree.z, r: 2.6, y0: tree.y - 1, y1: tree.y + 18, stand: false });
  farmFence().forEach((f) => { const al = Math.abs(Math.sin(f.rot)) > 0.5; for (const o of [-0.8, 0, 0.8]) w.addPillar({ x: farm.x + f.x + (al ? 0 : o), z: farm.z + f.z + (al ? o : 0), r: 0.4, y0: farm.y - 0.5, y1: farm.y + 0.95, stand: false }); });
  stones.forEach((s) => { const a = Math.atan2(s.x - tree.x, s.z - tree.z), x = tree.x + Math.sin(a) * 9, z = tree.z + Math.cos(a) * 9; w.addPillar({ x, z, r: 0.7, y0: tree.y - 1, y1: tree.y + 3, stand: false }); });
  grow(w, rnd, free);
  return { world: w, start, camps, stones, tree, npcs, flies, acorns, chests, friends, horses, canoes, hives, slides, vents, courses, items, dog };
}

// ------------------------------------------------------------------ what grows

type Mix = [string, number][];
interface Flora { trees: Mix; tree: number; small: Mix; little: number; rocks: Mix; rock: number }
const FLORA: Record<Region, Flora> = {
  meadow: {
    trees: [['tree_default', 3], ['tree_oak', 3], ['tree_fat', 2], ['tree_detailed', 2], ['tree_simple', 1], ['tree_plateau', 1]], tree: 0.2,
    small: [['flower_reda', 2], ['flower_yellowa', 3], ['flower_purplea', 2], ['plant_bushtriangle', 2], ['plant_bush', 1], ['plant_flatshort', 4], ['grass_leafs', 6], ['mushroom_red', 0.5], ['plant_flattall', 3]], little: 1.6,
    rocks: [['stone_largea', 1], ['stone_largef', 1], ['stump_round', 1], ['log', 1], ['stone_smallb', 2], ['stone_smalld', 2]], rock: 0.09,
  },
  palms: {
    trees: [['tree_palm', 3], ['tree_palmbend', 3], ['tree_palmtall', 3], ['tree_palmshort', 2]], tree: 0.24,
    small: [['plant_flattall', 4], ['plant_bushsmall', 2], ['plant_bushtriangle', 2], ['grass_leafs', 5], ['flower_reda', 1], ['plant_flatshort', 3]], little: 1.1,
    rocks: [['rock_largeb', 1], ['rock_larged', 1], ['log', 1], ['rock_smallb', 2], ['rock_smalld', 2], ['stump_old', 0.6]], rock: 0.1,
  },
  amber: {
    trees: [['tree_default_fall', 3], ['tree_oak_fall', 3], ['tree_fat_fall', 3], ['tree_cone_fall', 2], ['tree_tall_fall', 2], ['tree_simple_fall', 2], ['tree_plateau_fall', 1]], tree: 0.46,
    small: [['mushroom_red', 2], ['mushroom_tan', 2], ['plant_bush', 1.5], ['plant_flatshort', 4], ['grass_leafs', 5], ['flower_yellowa', 1]], little: 1.1,
    rocks: [['log', 2], ['log_large', 1], ['stump_round', 1.5], ['stump_old', 1], ['rock_smalld', 1], ['rock_largea', 1]], rock: 0.12,
  },
  pines: {
    trees: [['tree_pinetalla_detailed', 3], ['tree_pinetallb_detailed', 3], ['tree_pinetallc', 2], ['tree_pinetalld', 2], ['tree_pinesmallc', 2], ['tree_pinerounde', 1], ['tree_pineroundd', 1]], tree: 0.48,
    small: [['plant_bushsmall', 1], ['plant_flatshort', 3], ['grass_leafs', 4], ['mushroom_tan', 1], ['flower_purplea', 1]], little: 0.7,
    rocks: [['stone_largeb', 1], ['stone_larged', 1], ['stone_tallf', 1], ['stump_square', 1], ['log', 1], ['stone_smallb', 2], ['stone_smalld', 2]], rock: 0.16,
  },
  canyon: {
    trees: [['cactus_tall', 4], ['cactus_short', 3], ['tree_thin_fall', 1]], tree: 0.13,
    small: [['plant_flatshort', 4], ['grass_leafs', 3], ['plant_bushtriangle', 0.7], ['rock_smalla', 2], ['rock_smallc', 2]], little: 0.55,
    rocks: [['rock_talla', 1.4], ['rock_tallb', 1.2], ['rock_tallc', 2], ['rock_tallh', 2], ['rock_talli', 2], ['rock_larged', 1.4], ['rock_largeb', 1], ['rock_smalld', 2]], rock: 0.22,
  },
  marsh: {
    trees: [['tree_default_dark', 3], ['tree_oak_dark', 3], ['tree_fat_darkh', 2], ['tree_simple_dark', 2], ['tree_tall_dark', 1.5], ['tree_plateau_dark', 1]], tree: 0.28,
    small: [['mushroom_red', 4], ['mushroom_tan', 3], ['mushroom_redtall', 2], ['mushroom_tantall', 2], ['plant_flattall', 4], ['grass_leafs', 4], ['plant_bush', 1]], little: 1.5,
    rocks: [['log_large', 1], ['stump_old', 2], ['stump_oldtall', 1], ['stone_largef', 1], ['stone_smalld', 2], ['log', 1]], rock: 0.12,
  },
  peak: {
    trees: [['tree_pinetalla', 3], ['tree_pinesmallc', 3], ['tree_pinesmallb', 1]], tree: 0.12,
    small: [['plant_flatshort', 3], ['grass_leafs', 3], ['flower_purplea', 1.5], ['flower_yellowa', 1]], little: 0.7,
    rocks: [['stone_talla', 0.6], ['stone_tallc', 1], ['stone_tallh', 1], ['stone_largeb', 1], ['stone_larged', 1], ['stone_smallb', 2], ['stone_smalld', 2]], rock: 0.16,
  },
};
/** Half-width and height of the things that stop a walker, per unit of scale; stand: its top can be stood on. */
const SOLID: Record<string, [number, number, boolean]> = {
  cactus: [0.13, 0.7, false], tree: [0.085, 1.1, false], rock_large: [0.42, 0.36, true], stone_large: [0.42, 0.36, true], rock_tall: [0.24, 0.72, true], stone_tall: [0.24, 0.6, true],
  stump: [0.16, 0.22, true], log_large: [0.32, 0.4, true],
};
const solidOf = (kind: string): [number, number, boolean] | null => { for (const k in SOLID) if (kind.startsWith(k)) return SOLID[k]; return null; };

function grow(w: World, rnd: () => number, free: (x: number, z: number, r: number) => boolean): void {
  const names = Object.keys(REGION_ID) as Region[];
  const pick = (m: Mix): string => { let t = 0; for (const x of m) t += x[1]; let v = rnd() * t; for (const x of m) { v -= x[1]; if (v <= 0) return x[0]; } return m[0][0]; };
  const placed: { x: number; z: number; r: number }[][] = Array.from({ length: N * N }, () => []);
  const crowd = (x: number, z: number, r: number): boolean => {
    const i = ci(x), j = ci(z);
    for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) for (const p of placed[b * N + a] ?? []) if (Math.hypot(p.x - x, p.z - z) < p.r + r) return true;
    return false;
  };
  /** Clear of the paths, the water, and the walls and drops round the cell. */
  const ok = (x: number, z: number, i: number, j: number, r: number, wall: number): boolean => {
    if (w.pathDist(x, z) < 1.9 + r || w.riverDist(x, z) < 2.3 + r * 0.5 || !free(x, z, r)) return false;
    const L = w.level(i, j);
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      if (!a && !b) continue;
      const n = w.level(i + a, j + b);
      if (n === L || (n === 0 && L <= 1) || (L === 0 && n === 1)) continue;
      const ex = Math.max(Math.abs(x - cx(i + a)) - C / 2, 0), ez = Math.max(Math.abs(z - cx(j + b)) - C / 2, 0), d = Math.hypot(ex, ez);
      if (d < (n > L ? wall : 0.25)) return false;
    }
    return true;
  };
  const put = (kind: string, x: number, z: number, s: number, region: number, big: boolean, y = w.ground(x, z)): void => {
    const p: Prop = { kind, x, y, z, rot: rnd() * 6.283, s, region, big };
    w.props.push(p);
    const so = solidOf(kind);
    if (so && big) w.addPillar({ x, z, r: so[0] * s, y0: y - 0.5, y1: y + so[1] * s, stand: so[2], prick: kind.startsWith('cactus') });
  };
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
    const k = j * N + i, L = w.lv[k];
    const spot = (): [number, number] => [cx(i) + (rnd() - 0.5) * C * 0.96, cx(j) + (rnd() - 0.5) * C * 0.96];
    if (w.pool[k]) {
      if (rnd() < 0.42) { const [x, z] = spot(); if (w.water[k] - w.ground(x, z) > 0.3 && free(x, z, 0.5)) put(rnd() < 0.5 ? 'lily_large' : 'lily_small', x, z, 3.4 + rnd() * 1.6, REGION_ID.marsh, false, w.water[k] - 0.04); }
      continue;
    }
    if (w.riverCell[k] || w.ramp[k] >= 0) continue;
    if (L === 0) {
      const [x, z] = spot(), d = w.coastDist(x, z);
      if (d < 1.4) { if (d < -2 && d > -14 && rnd() < 0.05 && free(x, z, 2)) put(rnd() < 0.5 ? 'rock_largeb' : 'rock_larged', x, z, 3.6 + rnd() * 2, w.region[k], true); continue; }
      const palm = w.region[k] === REGION_ID.palms || w.region[k] === REGION_ID.meadow;
      if (rnd() < (palm ? 0.13 : 0.04) && d > 3 && ok(x, z, i, j, 0.6, 1.8) && !crowd(x, z, 1)) { put(pick(FLORA.palms.trees), x, z, 4 + rnd() * 1.4, REGION_ID.palms, true); placed[k].push({ x, z, r: 1 }); } else if (rnd() < 0.16 && ok(x, z, i, j, 0.3, 1.6)) put(['rock_smalla', 'rock_smallb', 'rock_smalld', 'plant_flattall', 'grass_leafs'][Math.floor(rnd() * 5)], x, z, 3 + rnd() * 1.4, w.region[k], false);
      continue;
    }
    const f = FLORA[names[w.region[k]]];
    // clumps: some ground is a grove, some a clearing
    const clump = 0.35 + 1.5 * Math.max(0, Math.min(1, 0.5 + 0.9 * Math.sin(i * 0.61 + j * 0.23) * Math.cos(j * 0.47 - i * 0.17)));
    for (let q = 0; q < 2; q++) if (rnd() < f.tree * clump * 0.8) {
      const [x, z] = spot(), kind = pick(f.trees), cactus = kind.startsWith('cactus');
      if (ok(x, z, i, j, 0.5, 2) && !crowd(x, z, 1.15)) { put(kind, x, z, (cactus ? 3.4 : CROWN) * (0.85 + rnd() * 0.45), w.region[k], true); placed[k].push({ x, z, r: 1.15 }); }
    }
    if (rnd() < f.rock) {
      const [x, z] = spot(), kind = pick(f.rocks), big = !kind.includes('small') && kind !== 'log';
      if (ok(x, z, i, j, big ? 1.4 : 0.6, 2.6) && !crowd(x, z, big ? 1.8 : 0.6)) { put(kind, x, z, (kind.startsWith('stump') || kind.startsWith('log') ? 3 : 2.6) + rnd() * 1.4, w.region[k], big); placed[k].push({ x, z, r: big ? 1.8 : 0.6 }); }
    }
    for (let n = Math.floor(f.little * (0.6 + clump * 0.5) + rnd()); n > 0; n--) {
      const [x, z] = spot(), kind = pick(f.small);
      if (!ok(x, z, i, j, 0.15, 1.3) || crowd(x, z, 0.2)) continue;
      put(kind, x, z, (kind.startsWith('mushroom') ? 2.2 + rnd() * 3 : kind.startsWith('flower') ? 2 : 2.4) * (0.85 + rnd() * 0.4), w.region[k], false);
    }
  }
}
