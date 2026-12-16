// Level builder: levels.ts describes each island with these helpers (pure, no Phaser).
// Blocks are placed either by their real grid position (x, y, z) or, for the illusions, by the
// SCREEN cell their top should show in and a height: at(u, v, z) = (u + z, v + z, z).
import type { Axis, BlockDef, DoorDef, Item, KeyColor, LadderDef, Level, MechDef, PlateDef, Vec } from './model';

export interface Palette {
  /** Walkable tops with nothing on them. */
  top: string;
  /** Blocks under another block (only their sides show). */
  fill: string;
  /** A second walkable top for variety (stone paths, upper walkways). */
  alt: string;
  /** Moving pieces (rotors, sliders). */
  moving: string;
  /** Crank and handle blocks. */
  crank: string;
  /** The goal's block (its top glows). */
  goal: string;
  /** Decorative solid blocks (columns, walls). */
  solid: string;
  /** The totem's base and its walkable head (Ember). */
  totem?: [string, string];
  /** Sun and moon stones (Blossom on). */
  phase?: [string, string];
}

const V = (n: number): string => `voxelTile_${String(n).padStart(2, '0')}.png`;
const P = (n: number): string => `platformerTile_${String(n).padStart(2, '0')}.png`;
const A = (n: number): string => `abstractTile_${String(n).padStart(2, '0')}.png`;

/**
 * One look per chapter: Meadow (grass and dirt), Dunes (sand and sandstone), Frost (snow, ice,
 * glass), Lagoon (sea-green stone, lime ledges, a sunny sand goal) and Ember (warm red stone on
 * dark rock, carved puzzle blocks, a carved totem).
 */
export const PALETTES: Palette[] = [
  { top: V(55), fill: V(53), alt: V(10), moving: V(26), crank: V(14), goal: V(16), solid: V(9) },
  { top: V(1), fill: P(7), alt: P(3), moving: P(29), crank: P(22), goal: P(28), solid: P(11) },
  { top: V(13), fill: V(9), alt: P(15), moving: P(20), crank: A(20), goal: A(21), solid: V(48) },
  { top: A(5), fill: A(27), alt: A(13), moving: A(7), crank: A(23), goal: A(4), solid: A(26) },
  { top: A(30), fill: A(31), alt: A(22), moving: A(24), crank: A(19), goal: A(8), solid: A(9), totem: [A(28), A(29)] },
  // Canyon: terracotta mesas on banded red rock, sandstone ledges, wooden rafts on the rails
  { top: V(22), fill: V(38), alt: P(1), moving: P(23), crank: P(45), goal: A(32), solid: V(27), totem: [A(28), A(29)] },
  // Blossom: pink-frosted cream terraces, lilac ledges, birch cranks; gold-flecked sun stones and
  // blue-flecked moon stones
  { top: P(2), fill: P(11), alt: P(10), moving: P(18), crank: V(15), goal: A(15), solid: V(25), totem: [A(28), A(29)], phase: [V(35), V(36)] },
  // Starlight: grey stone bricks on dark rock, slate walks, dark triangle-carved moving stones
  { top: V(30), fill: V(50), alt: P(35), moving: A(11), crank: A(10), goal: A(12), solid: V(49), totem: [A(28), A(29)], phase: [V(35), V(36)] },
];

export const LOCK_TILES: Record<KeyColor, string> = { yellow: P(40), green: P(41), blue: P(47), orange: P(46) };

export interface BlockOpts {
  tile?: string;
  walk?: boolean;
  item?: Item;
  lock?: KeyColor;
  /** A sun (0) or moon (1) stone may share its place with one of the other layer. */
  layer?: 0 | 1;
}

export interface LevelSpec {
  name: { en: string; tr: string };
  chapter: number;
  tip?: string;
  par: number;
  solution: string;
  build: (b: Builder) => void;
}

export class Builder {
  blocks: BlockDef[] = [];
  mechs: MechDef[] = [];
  plates: PlateDef[] = [];
  ladders: LadderDef[] = [];
  doors: DoorDef[] = [];
  start = -1;
  goal = -1;
  gems: number[] = [];
  private explicitTile = new Set<number>();
  private byPos = new Map<string, number>();

  constructor(readonly pal: Palette) {}

  /** A block at a real grid position; returns its id. */
  add(x: number, y: number, z: number, o: BlockOpts = {}): number {
    const k = `${x},${y},${z}${o.layer !== undefined ? `#${o.layer}` : ''}`;
    if (this.byPos.has(k)) throw new Error(`two blocks at ${k}`);
    const id = this.blocks.length;
    this.blocks.push({ id, pos: [x, y, z], tile: o.tile ?? this.pal.top, walk: o.walk ?? true, item: o.item, lock: o.lock });
    if (o.tile) this.explicitTile.add(id);
    if (o.lock) { this.blocks[id].tile = LOCK_TILES[o.lock]; this.blocks[id].walk = false; this.explicitTile.add(id); }
    this.byPos.set(k, id);
    return id;
  }

  /** The block whose top shows in screen cell (u, v) at height z. */
  at(u: number, v: number, z: number, o: BlockOpts = {}): number {
    return this.add(u + z, v + z, z, o);
  }

  id(x: number, y: number, z: number, layer?: 0 | 1): number {
    const id = this.byPos.get(`${x},${y},${z}${layer !== undefined ? `#${layer}` : ''}`);
    if (id === undefined) throw new Error(`no block at ${x},${y},${z}`);
    return id;
  }

  /** A straight run of n blocks from (x, y, z) along (dx, dy, dz); returns their ids. */
  line(x: number, y: number, z: number, dx: number, dy: number, dz: number, n: number, o: BlockOpts = {}): number[] {
    const out: number[] = [];
    for (let i = 0; i < n; i++) out.push(this.add(x + dx * i, y + dy * i, z + dz * i, o));
    return out;
  }

  /** A filled rectangle of blocks at height z (inclusive corners). */
  rect(x0: number, y0: number, x1: number, y1: number, z: number, o: BlockOpts = {}): number[] {
    const out: number[] = [];
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) out.push(this.add(x, y, z, o));
    return out;
  }

  /** Solid blocks under (x, y) from z0 down to z1 (a column holding a walkway up). */
  column(x: number, y: number, zTop: number, zBottom: number, o: BlockOpts = {}): number[] {
    const out: number[] = [];
    for (let z = zTop; z >= zBottom; z--) out.push(this.add(x, y, z, { walk: false, tile: o.tile ?? this.pal.fill, ...o }));
    return out;
  }

  gem(id: number): void { this.gems.push(id); this.blocks[id].item = { kind: 'gem' }; }
  key(id: number, color: KeyColor): void { this.blocks[id].item = { kind: 'key', color }; }
  setStart(id: number): void { this.start = id; }
  setGoal(id: number): void {
    this.goal = id;
    this.blocks[id].item = { kind: 'goal' };
    this.blocks[id].tile = this.pal.goal;
    this.explicitTile.add(id);
  }

  /** A group turned 90° per click about an axis through `pivot` by a crank (`handle`), or by a plate. */
  rotor(o: { blocks: number[]; axis: Axis; pivot: Vec; dir?: 1 | -1; steps?: 2 | 4; handle?: number; start?: number; world?: boolean }): number {
    const i = this.mechs.length;
    this.mechs.push({ kind: 'rotor', blocks: o.blocks, axis: o.axis, pivot: o.pivot, dir: o.dir ?? 1, steps: o.steps ?? 2, handle: o.handle, start: o.start ?? 0, world: o.world });
    if (!o.world) for (const b of o.blocks) this.group(b, i);
    if (o.handle !== undefined) this.crankBlock(o.handle);
    return i;
  }

  /** The whole island turns about a vertical axis through `pivot` (the compass stone `handle`). */
  worldTurn(o: { pivot: Vec; handle: number; dir?: 1 | -1; start?: number }): number {
    return this.rotor({ blocks: this.blocks.map((b) => b.id), axis: 'z', pivot: o.pivot, dir: o.dir ?? 1, steps: 4, handle: o.handle, start: o.start, world: true });
  }

  /** A group moved notch by notch along `axis` between min and max (by a handle, or a plate). */
  slider(o: { blocks: number[]; axis: Vec; min: number; max: number; start?: number; handle?: number }): number {
    const i = this.mechs.length;
    this.mechs.push({ kind: 'slider', blocks: o.blocks, axis: o.axis, min: o.min, max: o.max, start: o.start ?? 0, handle: o.handle });
    for (const b of o.blocks) this.group(b, i);
    return i;
  }

  /** A pressure plate on a walkable top driving mechanism `target` between `off` and `on`. */
  plate(block: number, target: number, mode: 'toggle' | 'hold', off: number, on: number, look?: 'plate' | 'sail' | 'bell'): void {
    const i = this.plates.length;
    this.plates.push({ block, target, mode, off, on, look });
    this.blocks[block].item = { kind: 'plate', plate: i };
  }

  /**
   * A raft on rails: `blocks` carried along `stops` (offsets from where they were built, the
   * raft starting at stop `start`). A loop goes round with its wheel (`handle`); an open track
   * gets a sail on its raft top (`sail`: it sails to its other end when the hero steps aboard)
   * and bells on the shore (`bells`: they call it over).
   */
  track(o: { blocks: number[]; stops: Vec[]; loop?: boolean; start?: number; handle?: number; sail?: number; bells?: number[] }): number {
    const i = this.mechs.length;
    const start = o.start ?? 0;
    this.mechs.push({ kind: 'track', blocks: o.blocks, stops: o.stops, loop: !!o.loop, start, handle: o.handle });
    for (const b of o.blocks) this.group(b, i);
    if (o.handle !== undefined) this.crankBlock(o.handle);
    const end = o.stops.length - 1;
    if (o.sail !== undefined) this.plate(o.sail, i, 'toggle', start, start === 0 ? end : 0, 'sail');
    for (const bell of o.bells ?? []) this.plate(bell, i, 'toggle', start, start === 0 ? end : 0, 'bell');
    return i;
  }

  /**
   * Sun and moon stones: `sun` blocks are there at value 0, `moon` blocks at value 1; a dial
   * (`handle`) or plates swap them.
   */
  phase(o: { sun: number[]; moon: number[]; start?: 0 | 1; handle?: number }): number {
    const i = this.mechs.length;
    this.mechs.push({ kind: 'phase', blocks: [...o.sun, ...o.moon], start: o.start ?? 0, handle: o.handle });
    const [sunTile, moonTile] = this.pal.phase ?? [this.pal.moving, this.pal.moving];
    for (const b of o.sun) { this.group(b, i); this.blocks[b].phase = 0; if (!this.explicitTile.has(b)) { this.blocks[b].tile = sunTile; this.explicitTile.add(b); } }
    for (const b of o.moon) { this.group(b, i); this.blocks[b].phase = 1; if (!this.explicitTile.has(b)) { this.blocks[b].tile = moonTile; this.explicitTile.add(b); } }
    if (o.handle !== undefined) this.crankBlock(o.handle);
    return i;
  }

  /** A pair of moon gates on the tops of `a` and `b`, their arches facing (dx, dy) each. */
  door(a: number, dirA: [number, number], b: number, dirB: [number, number]): void {
    this.doors.push({ a, b, dirA: [dirA[0], dirA[1], 0], dirB: [dirB[0], dirB[1], 0] });
  }

  /**
   * A ladder on the side of block `id` facing (dx, dy), from its top down `len` blocks: it joins
   * the block's top with the top shown at its foot.
   */
  ladder(id: number, dx: number, dy: number, len: number): void {
    if (Math.abs(dx) + Math.abs(dy) !== 1) throw new Error('a ladder faces x or y');
    this.ladders.push({ block: id, dir: [dx, dy, 0], len });
  }

  /**
   * The totem: a column `height` blocks tall standing on `start`, free to walk over the `floor`
   * blocks (static tops at one height). It copies the hero's steps on that plane.
   */
  totem(o: { floor: number[]; start: number; height?: number }): number {
    const h = o.height ?? 2;
    const z0 = this.blocks[o.floor[0]].pos[2];
    for (const f of o.floor) {
      const b = this.blocks[f];
      if (b.pos[2] !== z0) throw new Error('a totem floor is flat');
      if (b.group !== undefined) throw new Error('a totem floor does not move');
    }
    const base = this.blocks[o.start].pos;
    const [lo, hi] = this.pal.totem ?? [this.pal.moving, this.pal.moving];
    const col: number[] = [];
    for (let k = 1; k <= h; k++) col.push(this.add(base[0], base[1], base[2] + k, { tile: k === h ? hi : lo, walk: k === h }));
    const i = this.mechs.length;
    this.mechs.push({
      kind: 'totem', blocks: col, floor: o.floor.slice(),
      cells: o.floor.map((f) => { const p = this.blocks[f].pos; return [p[0], p[1], p[2] + 1] as Vec; }),
      start: o.floor.indexOf(o.start),
    });
    if (o.floor.indexOf(o.start) < 0) throw new Error('the totem starts on its floor');
    for (const b of col) this.group(b, i);
    return i;
  }

  /** The blocks a mechanism moves (a totem's column: base first, its head last). */
  mechBlocks(m: number): number[] { return this.mechs[m].blocks; }

  private group(id: number, m: number): void {
    const b = this.blocks[id];
    if (b.group !== undefined && b.group !== m) throw new Error(`block ${id} in two groups`);
    b.group = m;
  }

  private crankBlock(id: number): void {
    const b = this.blocks[id];
    b.walk = false;
    if (!this.explicitTile.has(id)) { b.tile = this.pal.crank; this.explicitTile.add(id); }
  }

  /** Mark blocks as moving pieces (their own look). */
  moving(ids: number[]): void {
    for (const id of ids) if (!this.explicitTile.has(id)) { this.blocks[id].tile = this.pal.moving; this.explicitTile.add(id); }
  }

  finish(index: number, spec: LevelSpec): Level {
    // a block covered by another one at the start shows its sides only: the fill look
    for (const b of this.blocks) {
      if (this.explicitTile.has(b.id)) continue;
      const above = this.byPos.get(`${b.pos[0]},${b.pos[1]},${b.pos[2] + 1}`);
      if (above !== undefined && this.blocks[above].group === b.group) b.tile = this.pal.fill;
    }
    if (this.start < 0 || this.goal < 0) throw new Error(`level ${index + 1}: start and goal needed`);
    return {
      index, chapter: spec.chapter, name: spec.name, blocks: this.blocks, mechs: this.mechs, plates: this.plates, ladders: this.ladders, doors: this.doors,
      start: this.start, goal: this.goal, gems: this.gems, par: spec.par, solution: decodeSolution(spec.solution), tip: spec.tip,
    };
  }
}

/**
 * Stored solutions as compact strings: `s12` steps onto block 12, `m0` clicks mechanism 0 (a
 * slider forwards), `m0-` moves a slider back. Space separated.
 */
export function decodeSolution(s: string): Level['solution'] {
  return s.trim() ? s.trim().split(/\s+/).map((tok) => {
    if (tok[0] === 's') return { t: 'step' as const, to: Number(tok.slice(1)) };
    const neg = tok.endsWith('-');
    return { t: 'mech' as const, m: Number(tok.slice(1, neg ? -1 : undefined)), d: neg ? -1 as const : 1 as const };
  }) : [];
}

export function encodeSolution(acts: Level['solution']): string {
  return acts.map((a) => (a.t === 'step' ? `s${a.to}` : `m${a.m}${a.d < 0 ? '-' : ''}`)).join(' ');
}
