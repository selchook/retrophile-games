// Paradox Isles: the puzzle model (pure, no Phaser). The scene, the solver, the hint and the
// level checker all run on it, so what the game draws, what the hero may walk and what the
// checker proves solvable are the same rules.
//
// World: a 3D grid of unit cubes (x, y, z), z up, drawn in one fixed isometric projection:
//   screen x = (x - y) * HW,   screen y = (x + y) * HH - z * VH,   VH = 2 * HH
// so the view axis is (1, 1, 1): a cube at (x+k, y+k, z+k) lands exactly on the cube at (x, y, z).
// A cube's top face is the diamond at its SCREEN CELL (u, v) = (x - z, y - z); every cube in a
// view-axis line shares that cell, and the nearest one (largest x + y + z, its "depth") hides it.
//
// The impossible-geometry rule (the heart of the game):
// - Each screen cell is split into a left and a right half. A cube covers six half-cells: both
//   halves of its own cell (its top face), and its two side faces (cells (u, v+1).R and
//   (u+1, v+1).L on the left, (u+1, v).L and (u+1, v+1).R on the right). The nearest cube wins
//   a half-cell (cubes of equal depth never overlap, so there is never a tie).
// - A top is STANDABLE when its block is walkable and at least one half of its cell shows that
//   top (a block on it would hide it, so nothing stands on a standable top).
// - Two standable tops are JOINED when their cells are side by side on screen (one step in u or
//   v) and the halves on both sides of the shared edge show those two tops. Same-height
//   neighbours are joined this way like any floor; tops that only LINE UP ON SCREEN join too,
//   even when their real heights and depths differ (a VISUAL join: the hero walks across it).
// - Nothing else connects: a real step up or down shows a side face at the seam, so it never joins.
//
// Mechanisms move groups of blocks: rotors (a crank turns a group 90° about an axis), sliders
// (a pillar or bar moved notch by notch by a handle, or by a pressure plate), the whole
// island's turn (a rotor about z holding every block) and the totem (a stone friend that copies
// the hero's steps on its own floor). Keys open keyhole blocks of their colour.
//
// Ladders hang on a block's side and join its top with the top shown at the ladder's foot. The
// same rule as everywhere: the foot joins whatever top the screen shows there, so a ladder that
// hangs over the void can land on a path far below it. Only a ladder on a face turned towards
// the viewer is there to climb; one turned away (by a crank or the island turn) is not.
//
// Chapters 6-8 add three more mechanisms:
// - Rafts on rails (tracks): a group carried along a list of stops, round a loop by a wheel or
//   from one end to the other by a sail plate on the raft (it sails as soon as the hero steps
//   aboard) or a bell plate on the shore (it calls the raft over).
// - Sun and moon stones (phase): two layers of blocks of which only one is there at a time; a
//   dial or a plate swaps them, and with them every join they make or break.
// - Moon gates (doors): two arches joined to each other, open only while the screen shows both
//   of their tops (a gate the view hides, or a layer takes away, is shut).

export type Vec = [number, number, number];
export type Axis = 'x' | 'y' | 'z';
export const KEY_COLORS = ['yellow', 'green', 'blue', 'orange'] as const;
export type KeyColor = (typeof KEY_COLORS)[number];

/** Projection in px of the Kenney isometric cubes (111×128: top diamond 111×64, sides 64 high). */
export const HW = 55.5;
export const HH = 32;
export const VH = 64;

export type Item =
  | { kind: 'gem' }
  | { kind: 'key'; color: KeyColor }
  | { kind: 'goal' }
  | { kind: 'plate'; plate: number };

export interface BlockDef {
  id: number;
  /** A sun (0) or moon (1) stone: there only while its phase mechanism (its group) shows that layer. */
  phase?: 0 | 1;
  pos: Vec;
  /** Atlas frame (e.g. 'voxelTile_55.png' in the 'iso-voxel' atlas): `${atlas}:${frame}`. */
  tile: string;
  walk: boolean;
  lock?: KeyColor;
  item?: Item;
  /** Index of the mechanism whose group this block belongs to (the island turn is not listed here). */
  group?: number;
}

export interface RotorDef {
  kind: 'rotor';
  blocks: number[];
  axis: Axis;
  pivot: Vec;
  /** +1 or -1: which way one turn goes (right hand about +axis for +1). */
  dir: 1 | -1;
  /** 4: a full turn in four clicks; 2: turns there and back. */
  steps: 2 | 4;
  /** The crank block (operated by a tap or Space); none when a plate drives it. */
  handle?: number;
  start: number;
  /** The whole island turns (every block, the hero carried). */
  world?: boolean;
}

export interface SliderDef {
  kind: 'slider';
  blocks: number[];
  /** Unit step per notch. */
  axis: Vec;
  min: number;
  max: number;
  start: number;
  /** The block carrying the drag handle; none when a plate drives it. */
  handle?: number;
}

/**
 * The totem: a column of blocks that copies every real step the hero takes on the totem's floor
 * plane (same height, a neighbouring top) when the matching floor top is free, presses plates
 * and lends its top as a stepping stone. Its value is the index of the floor top it stands on.
 */
export interface TotemDef {
  kind: 'totem';
  blocks: number[];
  /** The floor blocks it may stand on (static blocks, never in a group). */
  floor: number[];
  /** The voxel its base takes above each floor block (floor pos + z 1). */
  cells: Vec[];
  start: number;
  handle?: undefined;
}

/**
 * A raft on rails: its blocks carried along `stops` (offsets from where they were built; the
 * value is the stop index, fractional while it moves). A loop goes round with its wheel (`handle`);
 * an open track is moved by plates (a sail on the raft, a bell on the shore).
 */
export interface TrackDef {
  kind: 'track';
  blocks: number[];
  stops: Vec[];
  loop: boolean;
  start: number;
  handle?: number;
}

/** Sun and moon stones: its blocks with `phase` 0 are there at value 0, those with 1 at value 1. */
export interface PhaseDef {
  kind: 'phase';
  blocks: number[];
  start: number;
  handle?: number;
}

export type MechDef = RotorDef | SliderDef | TotemDef | TrackDef | PhaseDef;

/** Mechanisms worked by a tap (one click each): cranks, the island turn, a loop raft's wheel, the sun-and-moon dial. */
export const tapMech = (m: MechDef): boolean => m.kind === 'rotor' || m.kind === 'track' || m.kind === 'phase';

/** A pair of moon gates: arches on two tops, each facing `dirA` / `dirB` (x or y, before any turn). */
export interface DoorDef {
  a: number;
  b: number;
  dirA: Vec;
  dirB: Vec;
}

/** A ladder on one side of a block: from its top down `len` blocks, the side facing `dir` (x or y, before any turn). */
export interface LadderDef {
  block: number;
  dir: Vec;
  len: number;
}

export interface PlateDef {
  block: number;
  /** Index of the mechanism it drives (a rotor or slider with no handle). */
  target: number;
  /** 'toggle': flips each time the hero steps on; 'hold': on only while the hero stands on it. */
  mode: 'toggle' | 'hold';
  off: number;
  on: number;
  /** How it is drawn: a stone plate, a sail on a raft or a bell on the shore. */
  look?: 'plate' | 'sail' | 'bell';
}

export interface Level {
  index: number;
  chapter: number;
  name: { en: string; tr: string };
  blocks: BlockDef[];
  mechs: MechDef[];
  plates: PlateDef[];
  ladders: LadderDef[];
  doors: DoorDef[];
  start: number;
  goal: number;
  gems: number[];
  /** Fewest actions (steps + mechanism clicks) that collect every gem and reach the goal. */
  par: number;
  /** A shortest such solution (checked by check-levels.ts and used by the tests and the finale). */
  solution: Action[];
  /** A one-line tip shown when the level opens (string key) */
  tip?: string;
}

/** One player action: a step onto a neighbouring top, or one click of a mechanism. */
export type Action = { t: 'step'; to: number } | { t: 'mech'; m: number; d: 1 | -1 };

export interface State {
  hero: number;
  /** Value per mechanism: a rotor's turn count (0..steps-1), a slider's offset. */
  mech: number[];
  /** Toggle plates that are on (bit per plate index). */
  plates: number;
  /** Key colours picked up (bit per KEY_COLORS index). */
  taken: number;
  /** Lock colours opened (keys used). */
  opened: number;
  /** Gems collected (bit per index in level.gems). */
  gems: number;
  won: boolean;
}

export const colorBit = (c: KeyColor): number => 1 << KEY_COLORS.indexOf(c);

export function initialState(level: Level): State {
  const s: State = { hero: level.start, mech: level.mechs.map((m) => m.start), plates: 0, taken: 0, opened: 0, gems: 0, won: false };
  applyPlates(level, s);
  return s;
}

export function cloneState(s: State): State {
  return { ...s, mech: s.mech.slice() };
}

export function stateKey(s: State): string {
  return `${s.hero}|${s.mech.join(',')}|${s.plates}|${s.taken}|${s.opened}|${s.gems}`;
}

/** The key of the geometry a state builds (everything that moves or removes blocks). */
export function configKey(s: State): string {
  return `${s.mech.join(',')}|${s.opened}`;
}

// ---------- geometry ----------

export const cellOf = (p: Vec): [number, number] => [p[0] - p[2], p[1] - p[2]];
export const depthOf = (p: Vec): number => p[0] + p[1] + p[2];
export const project = (p: Vec): { x: number; y: number } => ({ x: (p[0] - p[1]) * HW, y: (p[0] + p[1]) * HH - p[2] * VH });

/** Rotates v about `axis` by `quarter` quarter turns (any real number: animation uses fractions). */
export function rotate(v: Vec, axis: Axis, angle: number): Vec {
  const c = Math.cos(angle), s = Math.sin(angle);
  const [x, y, z] = v;
  if (axis === 'z') return [x * c - y * s, x * s + y * c, z];
  if (axis === 'x') return [x, y * c - z * s, y * s + z * c];
  return [x * c + z * s, y, -x * s + z * c];
}

const roundVec = (v: Vec): Vec => [Math.round(v[0]), Math.round(v[1]), Math.round(v[2])];

/** A rotor's angle in radians for a turn value (fractional while animating). */
export function rotorAngle(r: RotorDef, k: number): number {
  return (r.dir * k * Math.PI) / 2;
}

/**
 * Where every present block is for a state's mechanism values (`mech` may be fractional while
 * a move animates: `exact` false then keeps the fractions). Opened locks are left out.
 */
export function layout(level: Level, mech: number[], opened: number, exact = true): Map<number, Vec> {
  const out = new Map<number, Vec>();
  const world = worldIndex(level);
  for (const b of level.blocks) {
    if (b.lock && opened & colorBit(b.lock)) continue;
    if (b.phase !== undefined && Math.round(mech[b.group!]) !== b.phase) continue;
    let p: Vec = [b.pos[0], b.pos[1], b.pos[2]];
    if (b.group !== undefined) p = mechMove(level.mechs[b.group], p, mech[b.group]);
    if (world >= 0) p = mechMove(level.mechs[world], p, mech[world]);
    out.set(b.id, exact ? roundVec(p) : p);
  }
  return out;
}

/** A track's offset at a (fractional) stop value: between two stops in a straight line. */
export function trackOffset(m: TrackDef, value: number): Vec {
  const n = m.stops.length;
  let v = m.loop ? ((value % n) + n) % n : Math.max(0, Math.min(n - 1, value));
  const i = Math.floor(v + 1e-9);
  const f = v - i;
  const a = m.stops[i % n], b = m.stops[m.loop ? (i + 1) % n : Math.min(i + 1, n - 1)];
  v = f;
  return [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v, a[2] + (b[2] - a[2]) * v];
}

function mechMove(m: MechDef, p: Vec, value: number): Vec {
  if (m.kind === 'slider') return [p[0] + m.axis[0] * value, p[1] + m.axis[1] * value, p[2] + m.axis[2] * value];
  if (m.kind === 'phase') return p;
  if (m.kind === 'track') {
    const o = trackOffset(m, value), h = m.stops[m.start];
    return [p[0] + o[0] - h[0], p[1] + o[1] - h[1], p[2] + o[2] - h[2]];
  }
  if (m.kind === 'totem') {
    const c = m.cells[Math.round(value)] ?? m.cells[m.start], h = m.cells[m.start];
    return [p[0] + c[0] - h[0], p[1] + c[1] - h[1], p[2] + c[2] - h[2]];
  }
  const rel: Vec = [p[0] - m.pivot[0], p[1] - m.pivot[1], p[2] - m.pivot[2]];
  const r = rotate(rel, m.axis, rotorAngle(m, value));
  return [r[0] + m.pivot[0], r[1] + m.pivot[1], r[2] + m.pivot[2]];
}

const worldIndex = (level: Level): number => level.mechs.findIndex((m) => m.kind === 'rotor' && m.world);

/** Where a point fixed to a block goes for mechanism values (its group, then the island turn). */
function placePoint(level: Level, block: number, p: Vec, mech: number[]): Vec {
  const b = level.blocks[block];
  let q: Vec = [p[0], p[1], p[2]];
  if (b.group !== undefined) q = mechMove(level.mechs[b.group], q, mech[b.group]);
  const w = worldIndex(level);
  if (w >= 0) q = mechMove(level.mechs[w], q, mech[w]);
  return q;
}

/** Where a block is for mechanism values, present or not (a moon stone by day: its ghost). */
export function blockPos(level: Level, block: number, mech: number[]): Vec {
  return placePoint(level, block, level.blocks[block].pos, mech);
}

/** The direction a side of a block faces now (after its group and the island turn), rounded. */
export function facing(level: Level, block: number, dir: Vec, mech: number[]): Vec {
  const p = level.blocks[block].pos;
  const a = placePoint(level, block, p, mech);
  const b = placePoint(level, block, [p[0] + dir[0], p[1] + dir[1], p[2] + dir[2]], mech);
  return roundVec([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
}

/** The direction a ladder faces now (after its group and the island turn), rounded. */
export function ladderDir(level: Level, l: LadderDef, mech: number[]): Vec {
  return facing(level, l.block, l.dir, mech);
}

/** The screen direction (DIRS index) of a level direction: +x down-right, +y down-left, -x up-left, -y up-right. */
export const screenDir = (d: Vec): number => (d[0] === 1 ? 1 : d[0] === -1 ? 3 : d[1] === 1 ? 2 : d[1] === -1 ? 0 : -1);

/** The screen face a ladder direction shows on: 1 the right face (+x), 2 the left face (+y), -1 hidden. */
export const ladderFace = (d: Vec): number => (d[2] === 0 && d[0] === 1 && d[1] === 0 ? 1 : d[2] === 0 && d[0] === 0 && d[1] === 1 ? 2 : -1);

/** The floor blocks the totems stand on in a state. */
export function totemFloors(level: Level, s: { mech: number[] }): number[] {
  const out: number[] = [];
  level.mechs.forEach((m, i) => { if (m.kind === 'totem') out.push(m.floor[s.mech[i]]); });
  return out;
}

/** Whether plate i is pressed in a state (toggle: its bit; hold: the hero or a totem on it). */
export function plateOn(level: Level, s: State, i: number): boolean {
  const p = level.plates[i];
  if (p.mode === 'toggle') return !!(s.plates & (1 << i));
  return s.hero === p.block || totemFloors(level, s).includes(p.block);
}

/** One half of a screen cell: 0 = left, 1 = right. */
type HalfKey = string;
const half = (u: number, v: number, h: 0 | 1): HalfKey => `${u},${v},${h}`;

export interface Tile {
  id: number;
  pos: Vec;
  cell: [number, number];
  /** Which halves of its cell show this top: [left, right]. */
  shows: [boolean, boolean];
}

export interface Join {
  a: number;
  b: number;
  /** A visual join: the two tops only line up on screen (different heights or depths). */
  visual: boolean;
}

/** A ladder that joins two tops now: `a` its block (the top), `b` the top at its foot. */
export interface LadderJoin {
  a: number;
  b: number;
  /** The foot only lines up on screen (not the real block under the ladder). */
  visual: boolean;
  /** 1: on the right face (+x), 2: on the left face (+y). */
  face: number;
  len: number;
}

/** An open pair of moon gates and the screen direction each arch faces (DIRS index). */
export interface DoorJoin {
  a: number;
  b: number;
  faceA: number;
  faceB: number;
}

export interface Geometry {
  pos: Map<number, Vec>;
  /** Voxel → block id. */
  occ: Map<string, number>;
  /** Standable tops by block id. */
  tiles: Map<number, Tile>;
  /** Neighbours of each standable top (block ids). */
  adj: Map<number, number[]>;
  joins: Join[];
  ladders: LadderJoin[];
  /** Open moon gates (both tops on screen). */
  doors: DoorJoin[];
  /** Screen direction (DIRS index) of a ladder or gate move, keyed `${from}>${to}`. */
  ladderDirs: Map<string, number>;
  /** Half-cell → [block id, is top]. */
  halves: Map<HalfKey, [number, boolean]>;
  /** False when two blocks share a voxel. */
  valid: boolean;
}

export const vkey = (p: Vec): string => `${p[0]},${p[1]},${p[2]}`;

/** Screen-cell steps in the order up-right, down-right, down-left, up-left (keyboard ↑ → ↓ ←). */
export const DIRS: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
/** The half of a cell that borders its neighbour in each DIRS direction. */
const MY_HALF: (0 | 1)[] = [1, 1, 0, 0];

export function geometry(level: Level, mech: number[], opened: number): Geometry {
  const pos = layout(level, mech, opened);
  const occ = new Map<string, number>();
  let valid = true;
  for (const [id, p] of pos) {
    const k = vkey(p);
    if (occ.has(k)) valid = false;
    occ.set(k, id);
  }
  // nearest cube wins each half-cell
  const halves = new Map<HalfKey, [number, boolean]>();
  const depth = new Map<HalfKey, number>();
  const cover = (k: HalfKey, id: number, d: number, top: boolean) => {
    const cur = depth.get(k);
    if (cur === undefined || d > cur) { depth.set(k, d); halves.set(k, [id, top]); }
  };
  for (const [id, p] of pos) {
    const [u, v] = cellOf(p), d = depthOf(p);
    cover(half(u, v, 0), id, d, true);
    cover(half(u, v, 1), id, d, true);
    cover(half(u, v + 1, 1), id, d, false);
    cover(half(u + 1, v + 1, 0), id, d, false);
    cover(half(u + 1, v, 0), id, d, false);
    cover(half(u + 1, v + 1, 1), id, d, false);
  }
  const byId = new Map(level.blocks.map((b) => [b.id, b]));
  const tiles = new Map<number, Tile>();
  const cellTop = new Map<string, number>();
  for (const [id, p] of pos) {
    const b = byId.get(id)!;
    if (!b.walk) continue;
    const [u, v] = cellOf(p);
    const l = halves.get(half(u, v, 0)), r = halves.get(half(u, v, 1));
    const shows: [boolean, boolean] = [!!l && l[0] === id && l[1], !!r && r[0] === id && r[1]];
    if (!shows[0] && !shows[1]) continue;
    // nothing may sit on it (a block there would hide it anyway, but be explicit)
    if (occ.has(vkey([p[0], p[1], p[2] + 1]))) continue;
    tiles.set(id, { id, pos: p, cell: [u, v], shows });
    cellTop.set(`${u},${v}`, id);
  }
  const adj = new Map<number, number[]>();
  const joins: Join[] = [];
  for (const t of tiles.values()) adj.set(t.id, []);
  for (const t of tiles.values()) {
    DIRS.forEach(([du, dv], i) => {
      if (!t.shows[MY_HALF[i]]) return;
      const nb = cellTop.get(`${t.cell[0] + du},${t.cell[1] + dv}`);
      if (nb === undefined) return;
      const o = tiles.get(nb)!;
      if (!o.shows[1 - MY_HALF[i]]) return;
      adj.get(t.id)!.push(nb);
      if (t.id < nb) {
        const real = t.pos[2] === o.pos[2] && Math.abs(t.pos[0] - o.pos[0]) + Math.abs(t.pos[1] - o.pos[1]) === 1;
        joins.push({ a: t.id, b: nb, visual: !real });
      }
    });
  }
  // ladders: from a standable top down its side to whatever top shows at the foot
  const ladders: LadderJoin[] = [];
  const ladderDirs = new Map<string, number>();
  for (const l of level.ladders) {
    const p = pos.get(l.block), t = tiles.get(l.block);
    if (!p || !t) continue;
    const d = ladderDir(level, l, mech);
    const face = ladderFace(d);
    if (face < 0 || !t.shows[MY_HALF[face]]) continue;
    let clear = true;
    for (let k = 0; k < l.len; k++) if (occ.has(vkey([p[0] + d[0], p[1] + d[1], p[2] - k]))) clear = false;
    if (!clear) continue;
    const foot: Vec = [p[0] + d[0], p[1] + d[1], p[2] - l.len];
    const [fu, fv] = cellOf(foot);
    const fb = cellTop.get(`${fu},${fv}`);
    if (fb === undefined || fb === l.block) continue;
    const back = (face + 2) % 4;
    const ft = tiles.get(fb)!;
    if (!ft.shows[MY_HALF[back]]) continue;
    if (adj.get(l.block)!.includes(fb)) continue;
    adj.get(l.block)!.push(fb);
    adj.get(fb)!.push(l.block);
    ladderDirs.set(`${l.block}>${fb}`, face);
    ladderDirs.set(`${fb}>${l.block}`, back);
    ladders.push({ a: l.block, b: fb, visual: vkey(ft.pos) !== vkey(foot), face, len: l.len });
  }
  // moon gates: open while both tops are on screen
  const doors: DoorJoin[] = [];
  for (const d of level.doors) {
    if (!tiles.has(d.a) || !tiles.has(d.b)) continue;
    const faceA = screenDir(facing(level, d.a, d.dirA, mech)), faceB = screenDir(facing(level, d.b, d.dirB, mech));
    if (!adj.get(d.a)!.includes(d.b)) { adj.get(d.a)!.push(d.b); adj.get(d.b)!.push(d.a); }
    ladderDirs.set(`${d.a}>${d.b}`, faceA);
    ladderDirs.set(`${d.b}>${d.a}`, faceB);
    doors.push({ a: d.a, b: d.b, faceA, faceB });
  }
  return { pos, occ, tiles, adj, joins, ladders, doors, ladderDirs, halves, valid };
}

/** The ladder join between two tops, if their link is a ladder. */
export function ladderBetween(g: Geometry, a: number, b: number): LadderJoin | undefined {
  return g.ladders.find((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a));
}

/** The open gate pair between two tops, if their link is a moon gate. */
export function doorBetween(g: Geometry, a: number, b: number): DoorJoin | undefined {
  return g.doors.find((d) => (d.a === a && d.b === b) || (d.a === b && d.b === a));
}

/** The joined top one step from `from` in a screen direction (DIRS index), or undefined. */
export function neighbourInDir(g: Geometry, from: number, dir: number): number | undefined {
  return (g.adj.get(from) ?? []).find((n) => dirBetween(g, from, n) === dir);
}

/** The screen direction (index in DIRS) from one standable top to a joined one, or -1. */
export function dirBetween(g: Geometry, a: number, b: number): number {
  const ld = g.ladderDirs.get(`${a}>${b}`);
  if (ld !== undefined) return ld;
  const ta = g.tiles.get(a), tb = g.tiles.get(b);
  if (!ta || !tb) return -1;
  const du = tb.cell[0] - ta.cell[0], dv = tb.cell[1] - ta.cell[1];
  return DIRS.findIndex(([x, y]) => x === du && y === dv);
}

/** Geometry cache per level (a configuration repeats often in the solver and in play). */
export class GeoCache {
  private map = new Map<string, Geometry>();
  constructor(readonly level: Level) {}
  of(s: State): Geometry {
    const k = configKey(s);
    let g = this.map.get(k);
    if (!g) {
      g = geometry(this.level, s.mech, s.opened);
      if (this.map.size > 4000) this.map.clear();
      this.map.set(k, g);
    }
    return g;
  }
}

// ---------- rules ----------

/** Why an action was refused (for the game's feedback). */
export type Refusal = 'blocked' | 'carried' | 'limit' | 'nojoin' | 'over';

export interface Outcome {
  state: State;
  /** What happened on arrival, for sounds and effects. */
  events: Array<
    | { e: 'gem'; block: number }
    | { e: 'key'; color: KeyColor; block: number }
    | { e: 'unlock'; color: KeyColor }
    | { e: 'plate'; plate: number; on: boolean }
    | { e: 'totem'; m: number; from: number; to: number }
    | { e: 'goal' }
  >;
  /** The geometry changed (a plate moved something, a lock opened). */
  moved: boolean;
}

/**
 * Sets every plate-driven mechanism from its plates (hold plates follow the hero). Several plates
 * may drive one mechanism (a raft's sail and the bell on the shore): each toggle plate flips it,
 * and a held hold plate flips it once more.
 */
function applyPlates(level: Level, s: State): void {
  const on = new Map<number, boolean>(), held = new Map<number, boolean>();
  level.plates.forEach((p, i) => {
    if (p.mode === 'toggle') on.set(p.target, (on.get(p.target) ?? false) !== plateOn(level, s, i));
    else held.set(p.target, (held.get(p.target) ?? false) || plateOn(level, s, i));
  });
  level.plates.forEach((p) => {
    const flip = !!(s.plates & handleBit(level, p.target));
    s.mech[p.target] = ((on.get(p.target) ?? false) !== (held.get(p.target) ?? false)) !== flip ? p.on : p.off;
  });
}

/** A handle on a plate-driven mechanism (a dial beside the totem's plate) flips it like one more toggle plate: its bit in `plates`. */
const handleBit = (level: Level, m: number): number => 1 << (level.plates.length + m);
const plateDriven = (level: Level, m: number): boolean => level.plates.some((p) => p.target === m);

/** True when the hero's voxel is free and no two blocks overlap. */
export function validConfig(g: Geometry, hero: number): boolean {
  if (!g.valid) return false;
  const p = g.pos.get(hero);
  if (!p) return false;
  return !g.occ.has(vkey([p[0], p[1], p[2] + 1]));
}

/**
 * A raft sailing from one end of its rail to the other passes every stop between them: each must
 * be clear (no block in its way, the hero's head free), or it cannot go.
 */
function sweepClear(level: Level, cache: GeoCache, before: number[], n: State): boolean {
  for (let i = 0; i < level.mechs.length; i++) {
    const m = level.mechs[i];
    if (m.kind !== 'track' || before[i] === n.mech[i]) continue;
    const a = before[i], b = n.mech[i], d = b > a ? 1 : -1;
    for (let k = a + d; k !== b; k += d) {
      const t = cloneState(n);
      t.mech[i] = k;
      if (!validConfig(cache.of(t), n.hero)) return false;
    }
  }
  return true;
}

/** The hero steps onto a joined top. */
export function step(level: Level, cache: GeoCache, s: State, to: number): Outcome | Refusal {
  if (s.won) return 'over';
  const g = cache.of(s);
  if (!g.adj.get(s.hero)?.includes(to)) return 'nojoin';
  const n = cloneState(s);
  n.hero = to;
  const events: Outcome['events'] = [];
  const before = configKey(n);
  // a totem copies a real step taken on its own floor's plane, when its next floor top is free
  const moved = new Set<number>();
  const ta = g.tiles.get(s.hero)!, tb = g.tiles.get(to)!;
  const real = ta.pos[2] === tb.pos[2] && Math.abs(ta.pos[0] - tb.pos[0]) + Math.abs(ta.pos[1] - tb.pos[1]) === 1;
  if (real) {
    level.mechs.forEach((m, i) => {
      if (m.kind !== 'totem' || tb.pos[2] !== m.cells[0][2] - 1) return;
      let d: Vec = [tb.pos[0] - ta.pos[0], tb.pos[1] - ta.pos[1], 0];
      const w = worldIndex(level);
      if (w >= 0) d = roundVec(rotate(d, 'z', -rotorAngle(level.mechs[w] as RotorDef, n.mech[w])));
      const c = m.cells[n.mech[i]];
      const j = m.cells.findIndex((q) => q[0] === c[0] + d[0] && q[1] === c[1] + d[1] && q[2] === c[2]);
      if (j < 0) return;
      const t = cloneState(n);
      t.mech[i] = j;
      if (!validConfig(cache.of(t), n.hero)) return;
      events.push({ e: 'totem', m: i, from: n.mech[i], to: j });
      n.mech[i] = j;
      moved.add(m.floor[j]);
    });
  }
  // plates: a toggle flips when the hero or a totem arrives on it; a hold plate follows them
  level.plates.forEach((p, i) => {
    if (p.mode === 'toggle') {
      if (p.block === to || moved.has(p.block)) {
        n.plates ^= 1 << i;
        events.push({ e: 'plate', plate: i, on: !!(n.plates & (1 << i)) });
      }
    } else if (plateOn(level, s, i) !== plateOn(level, n, i)) {
      events.push({ e: 'plate', plate: i, on: plateOn(level, n, i) });
    }
  });
  applyPlates(level, n);
  const g2 = cache.of(n);
  if (!validConfig(g2, n.hero) || !sweepClear(level, cache, s.mech, n)) return 'blocked';
  // pickups
  const b = level.blocks.find((x) => x.id === to)!;
  const gi = level.gems.indexOf(to);
  if (gi >= 0 && !(n.gems & (1 << gi))) { n.gems |= 1 << gi; events.push({ e: 'gem', block: to }); }
  if (b.item?.kind === 'key' && !(n.taken & colorBit(b.item.color))) {
    n.taken |= colorBit(b.item.color);
    events.push({ e: 'key', color: b.item.color, block: to });
  }
  openLocks(level, cache, n, events);
  if (b.item?.kind === 'goal') { n.won = true; events.push({ e: 'goal' }); }
  return { state: n, events, moved: configKey(n) !== before };
}

/** Locks next to the hero (beside his top or at head height) open with a held key of their colour. */
function openLocks(level: Level, cache: GeoCache, n: State, events: Outcome['events']): void {
  const held = n.taken & ~n.opened;
  if (!held) return;
  const g = cache.of(n);
  const hp = g.pos.get(n.hero)!;
  for (const lb of level.blocks) {
    if (!lb.lock || !(held & colorBit(lb.lock)) || n.opened & colorBit(lb.lock)) continue;
    const lp = g.pos.get(lb.id);
    if (!lp) continue;
    if (Math.abs(lp[0] - hp[0]) + Math.abs(lp[1] - hp[1]) === 1 && (lp[2] === hp[2] || lp[2] === hp[2] + 1)) {
      n.opened |= colorBit(lb.lock);
      events.push({ e: 'unlock', color: lb.lock });
    }
  }
}

/** One click of a mechanism with a handle (d: +1 / -1; rotors turn their own way). */
export function operate(level: Level, cache: GeoCache, s: State, m: number, d: 1 | -1): Outcome | Refusal {
  if (s.won) return 'over';
  const def = level.mechs[m];
  if (def.handle === undefined) return 'limit';
  const n = cloneState(s);
  if (def.kind === 'rotor') {
    n.mech[m] = def.steps === 4 ? (s.mech[m] + 1) % 4 : 1 - s.mech[m];
    // a group tumbling about a level axis would throw the hero off: it waits until he steps off
    if (def.axis !== 'z' && !def.world && def.blocks.includes(s.hero)) return 'carried';
  } else if ((def.kind === 'phase' || (def.kind === 'track' && !def.loop)) && plateDriven(level, m)) {
    // a dial or wheel beside plates: one more flip on top of theirs
    n.plates ^= handleBit(level, m);
    applyPlates(level, n);
  } else if (def.kind === 'track') {
    // the wheel takes a loop raft on to its next stop (an open track's wheel goes back and forth)
    n.mech[m] = def.loop ? (s.mech[m] + 1) % def.stops.length : s.mech[m] === 0 ? def.stops.length - 1 : 0;
  } else if (def.kind === 'phase') {
    n.mech[m] = 1 - s.mech[m];
  } else if (def.kind === 'slider') {
    // a bar moving sideways carries the hero like a pillar does
    const v = s.mech[m] + d;
    if (v < def.min || v > def.max) return 'limit';
    n.mech[m] = v;
  } else return 'limit';
  const g = cache.of(n);
  if (!validConfig(g, n.hero) || !sweepClear(level, cache, s.mech, n)) return 'blocked';
  const events: Outcome['events'] = [];
  openLocks(level, cache, n, events);
  return { state: n, events, moved: true };
}

/** Every action available in a state (for the solver and the hint). */
export function actions(level: Level, cache: GeoCache, s: State): Action[] {
  const out: Action[] = [];
  for (const to of cache.of(s).adj.get(s.hero) ?? []) out.push({ t: 'step', to });
  level.mechs.forEach((m, i) => {
    if (m.handle === undefined) return;
    if (tapMech(m)) out.push({ t: 'mech', m: i, d: 1 });
    else { out.push({ t: 'mech', m: i, d: 1 }); out.push({ t: 'mech', m: i, d: -1 }); }
  });
  return out;
}

export function apply(level: Level, cache: GeoCache, s: State, a: Action): Outcome | Refusal {
  return a.t === 'step' ? step(level, cache, s, a.to) : operate(level, cache, s, a.m, a.d);
}

// ---------- solver ----------

export interface Solved {
  actions: Action[];
  states: number;
}

/**
 * Breadth-first search for the fewest actions from `from` to the goal, with every gem in `needGems`
 * collected on the way (a bitmask over level.gems). Returns null when there is none (or the search
 * passes `limit` states).
 */
export function solve(level: Level, from: State, needGems = 0, limit = 400000, cache = new GeoCache(level)): Solved | null {
  const startKey = stateKey(from);
  const prev = new Map<string, [string, Action] | null>([[startKey, null]]);
  const states = new Map<string, State>([[startKey, from]]);
  let frontier = [startKey];
  while (frontier.length) {
    const next: string[] = [];
    for (const k of frontier) {
      const s = states.get(k)!;
      for (const a of actions(level, cache, s)) {
        const r = apply(level, cache, s, a);
        if (typeof r === 'string') continue;
        const n = r.state;
        if (n.won && (n.gems & needGems) !== needGems) continue;
        const nk = stateKey(n) + (n.won ? '|W' : '');
        if (prev.has(nk)) continue;
        prev.set(nk, [k, a]);
        if (n.won) {
          const path: Action[] = [];
          let cur: string = nk;
          while (prev.get(cur)) { const [p, act] = prev.get(cur)!; path.unshift(act); cur = p; }
          return { actions: path, states: prev.size };
        }
        states.set(nk, n);
        next.push(nk);
        if (prev.size > limit) return null;
      }
    }
    frontier = next;
  }
  return null;
}

/** Replays actions from the level's start; returns the final state or the index that failed. */
export function replay(level: Level, acts: Action[], cache = new GeoCache(level)): { state: State; failedAt: number } {
  let s = initialState(level);
  for (let i = 0; i < acts.length; i++) {
    const r = apply(level, cache, s, acts[i]);
    if (typeof r === 'string') return { state: s, failedAt: i };
    s = r.state;
  }
  return { state: s, failedAt: -1 };
}

export const allGems = (level: Level): number => (1 << level.gems.length) - 1;

/** Breadth-first path between two standable tops in one geometry (tap to walk). */
export function pathTo(g: Geometry, from: number, to: number): number[] | null {
  if (from === to) return [];
  const prev = new Map<number, number>([[from, from]]);
  const q = [from];
  while (q.length) {
    const c = q.shift()!;
    for (const n of g.adj.get(c) ?? []) {
      if (prev.has(n)) continue;
      prev.set(n, c);
      if (n === to) {
        const out = [n];
        let x = c;
        while (x !== from) { out.unshift(x); x = prev.get(x)!; }
        return out;
      }
      q.push(n);
    }
  }
  return null;
}
