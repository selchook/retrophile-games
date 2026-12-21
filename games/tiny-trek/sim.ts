// Tiny Trek: the rules, as a deterministic step simulation. Pure (no Phaser, no three.js): the play
// scene, the footprint preview, the solver and the headless balance check all run this same code.
//
// The island is a grid of columns (a height in blocks, or none: a gap, or water). Trekkers come out
// of the pipe one by one and walk on their own, one tile per step:
//   - a tile at the same height or one lower: they walk on (a step down is safe);
//   - a wall (one or more blocks higher), a gap, the island's edge, a tree, a rock, a stop block, a
//     closed gate or a lock they have no key for: they turn round (that takes the step);
//   - a ladder on their tile facing the wall they meet (one or two blocks high): they climb it;
//   - a spring on their tile: they leap two tiles forward (over a gap or onto a block one higher),
//     or one tile onto a step up to two higher; a leap into nothing is a long fall;
//   - a conveyor under them carries them one tile along it (they keep their own facing);
//   - on arriving: an arrow turns them its way, a button opens its gates for good, a lever flips
//     them, coins, the star and the key are picked up, the home door takes them in, and spikes, a
//     saw or a long fall pop them into a bubble that floats back to the pipe (it costs time).
// A level is clear once every trekker is home, or when the clock runs out with enough of them home;
// with too few home at the end of the clock it is failed.
import { DX, DZ, STEP, SPAWN_GAP, BUBBLE_STEPS, type Dir, type PieceKind, type Tune, type World } from './defs';

export type Obj =
  | '' | 'pipe' | 'home' | 'arrow' | 'conv' | 'coin' | 'star' | 'key' | 'lock' | 'spikes' | 'saw' | 'tree' | 'rock'
  | 'button' | 'lever' | 'gate' | 'tspikes' | 'spring' | 'ladder' | 'flowers';

export interface MoverDef { ch: number; from: [number, number] | null; to: [number, number]; h: number }

export interface LevelDef {
  world: World;
  /**
   * One string per row (row 0 is the far side), two characters per tile: the height (`0`–`5` blocks,
   * `.` a gap, `~` water) and what stands there: `.` nothing, `P` the pipe, `H` the home door,
   * `^ > v <` a fixed arrow (north, east, south, west), `N E S W` a conveyor, `c` a coin, `*` the
   * star, `k` the key, `L` a lock, `x` spikes, `X` a saw, `T` a tree, `R` a rock, `f` flowers,
   * `a b` a button of channel a / b, `A B` a gate of channel a / b, `1 2` a lever of channel a / b,
   * `y z` spikes that sink while channel a / b is on, `j` a fixed spring, `l` a fixed ladder.
   */
  map: string[];
  /** Trekkers in the pipe, and how many must get home. */
  walkers: number;
  need: number;
  /** Seconds on the clock (Normal). */
  time: number;
  /** The way the pipe faces (trekkers jump out onto the tile in front of it). */
  pipe: Dir;
  /** The helpers in the tray (Normal). */
  pieces: Partial<Record<PieceKind, number>>;
  /** Blocks that slide (or rise) when their channel turns on: at `from` while off (null: sunk), at `to` while on. */
  movers?: MoverDef[];
  /** A placement that clears the level with every trekker home and the star (the balance check proves it). */
  solution: [PieceKind, number, number, Dir?][];
  /** The idea the level brings (the map's NEW line, the first-time hint): a guide key. */
  fresh?: string;
}

export interface Cell { h: number; water: boolean; obj: Obj; dir: Dir; ch: number }

/** A parsed level: the static tiles. */
export class Board {
  readonly cols: number;
  readonly rows: number;
  readonly cells: Cell[] = [];
  pipeAt = -1;
  pipeFront = -1;
  homeAt = -1;
  starAt = -1;
  coins: number[] = [];
  readonly movers: MoverDef[];

  constructor(readonly def: LevelDef) {
    this.rows = def.map.length;
    this.cols = Math.max(...def.map.map((r) => r.length >> 1));
    this.movers = def.movers ?? [];
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
      const hc = def.map[r][c * 2] ?? '.', oc = def.map[r][c * 2 + 1] ?? '.';
      const cell: Cell = { h: hc >= '0' && hc <= '9' ? Number(hc) : -1, water: hc === '~', obj: '', dir: 0, ch: -1 };
      const i = this.cells.length;
      switch (oc) {
        case 'P': cell.obj = 'pipe'; cell.dir = def.pipe; this.pipeAt = i; break;
        case 'H': cell.obj = 'home'; this.homeAt = i; break;
        case '^': case '>': case 'v': case '<': cell.obj = 'arrow'; cell.dir = '^>v<'.indexOf(oc) as Dir; break;
        case 'N': case 'E': case 'S': case 'W': cell.obj = 'conv'; cell.dir = 'NESW'.indexOf(oc) as Dir; break;
        case 'c': cell.obj = 'coin'; this.coins.push(i); break;
        case '*': cell.obj = 'star'; this.starAt = i; break;
        case 'k': cell.obj = 'key'; break;
        case 'L': cell.obj = 'lock'; break;
        case 'x': cell.obj = 'spikes'; break;
        case 'X': cell.obj = 'saw'; break;
        case 'T': cell.obj = 'tree'; break;
        case 'R': cell.obj = 'rock'; break;
        case 'f': cell.obj = 'flowers'; break;
        case 'a': case 'b': cell.obj = 'button'; cell.ch = oc === 'a' ? 0 : 1; break;
        case 'A': case 'B': cell.obj = 'gate'; cell.ch = oc === 'A' ? 0 : 1; break;
        case '1': case '2': cell.obj = 'lever'; cell.ch = oc === '1' ? 0 : 1; break;
        case 'y': case 'z': cell.obj = 'tspikes'; cell.ch = oc === 'y' ? 0 : 1; break;
        case 'j': cell.obj = 'spring'; break;
        case 'l': cell.obj = 'ladder'; break;
        default: break;
      }
      this.cells.push(cell);
    }
    if (this.pipeAt >= 0) this.pipeFront = this.nb(this.pipeAt, def.pipe);
    // a fixed ladder faces its first wall
    this.cells.forEach((k, i) => { if (k.obj === 'ladder') k.dir = this.wallDirs(i)[0] ?? 0; });
  }

  idx(c: number, r: number): number { return r * this.cols + c; }
  col(i: number): number { return i % this.cols; }
  row(i: number): number { return Math.floor(i / this.cols); }
  inside(c: number, r: number): boolean { return c >= 0 && r >= 0 && c < this.cols && r < this.rows; }
  /** The neighbour of tile i towards d, or -1 off the board. */
  nb(i: number, d: number): number {
    const c = this.col(i) + DX[d], r = this.row(i) + DZ[d];
    return this.inside(c, r) ? this.idx(c, r) : -1;
  }
  isLand(i: number): boolean { return i >= 0 && this.cells[i].h >= 0; }
  /** The ways from tile i towards a column one or two blocks higher (where a ladder can lean). */
  wallDirs(i: number): Dir[] {
    const h = this.cells[i].h, out: Dir[] = [];
    if (h < 0) return out;
    for (let d = 0; d < 4; d++) {
      const j = this.nb(i, d);
      if (j < 0) continue;
      const k = this.cells[j];
      if (k.h === h + 1 || k.h === h + 2) if (k.obj !== 'tree' && k.obj !== 'rock' && k.obj !== 'pipe') out.push(d as Dir);
    }
    return out;
  }
  /** The height a plank laid across gap i stands at (the lowest bank beside it), or -1. */
  plankHeight(i: number): number {
    let h = 99;
    for (let d = 0; d < 4; d++) { const j = this.nb(i, d); if (j >= 0 && this.cells[j].h >= 0) h = Math.min(h, this.cells[j].h); }
    return h === 99 ? -1 : h;
  }
}

export type MoveKind = 'spawn' | 'walk' | 'down' | 'climb' | 'spring' | 'long' | 'hop' | 'conv' | 'ride' | 'turn' | 'bonk' | 'still';
export type BubbleWhy = 'spikes' | 'saw' | 'fall';

export interface Walker {
  id: number;
  /** 0 in the pipe, 1 walking, 2 home, 3 in a bubble. */
  st: 0 | 1 | 2 | 3;
  i: number;
  y: number;
  dir: Dir;
  key: boolean;
  /** Steps left in the bubble. */
  bt: number;
  /** This step's move: from where, how. */
  fi: number;
  fy: number;
  mv: MoveKind;
}

export type SimEvent =
  | { e: 'spawn'; id: number }
  | { e: 'move'; id: number; kind: MoveKind }
  | { e: 'home'; id: number; n: number }
  | { e: 'bubble'; id: number; why: BubbleWhy; i: number }
  | { e: 'back'; id: number }
  | { e: 'coin'; i: number; id: number }
  | { e: 'star'; i: number; id: number }
  | { e: 'key'; i: number; id: number }
  | { e: 'keyLost'; i: number }
  | { e: 'unlock'; i: number; id: number }
  | { e: 'button'; i: number; ch: number }
  | { e: 'lever'; i: number; ch: number; on: boolean }
  | { e: 'chan'; ch: number; on: boolean }
  | { e: 'arrow'; i: number; id: number }
  | { e: 'clear' }
  | { e: 'fail' };

/** A placed helper. */
export interface Placed { kind: PieceKind; dir: Dir }

export type Why = 'ok' | 'taken' | 'notLand' | 'notGap' | 'noWall' | 'pipe' | 'empty' | 'occupied';

export class Sim {
  readonly b: Board;
  readonly total: number;
  readonly need: number;
  /** The clock in steps. */
  readonly limit: number;
  /** The helpers left in the tray. */
  readonly left: Record<PieceKind, number>;
  /** The helpers on the island, by tile. */
  readonly placed: (Placed | null)[];
  /** Pickups taken (coins, the star, the key) and locks opened, by tile. */
  readonly taken: Uint8Array;
  readonly opened: Uint8Array;
  chan = [false, false];
  walkers: Walker[] = [];
  queue: number[] = [];
  spawnCd = 0;
  tick = 0;
  home = 0;
  coins = 0;
  star = false;
  state: 'plan' | 'run' | 'clear' | 'fail' = 'plan';
  events: SimEvent[] = [];
  /** Off for the preview and the solver (no events, no garbage). */
  quiet = false;

  constructor(def: LevelDef | Board, readonly tune: Tune, clone?: Sim) {
    this.b = def instanceof Board ? def : new Board(def);
    const d = this.b.def;
    this.total = d.walkers;
    this.need = d.need;
    this.limit = Math.round((d.time * tune.timeMul) / STEP);
    const n = this.b.cells.length;
    if (clone) {
      this.left = { ...clone.left };
      this.placed = clone.placed.slice();
      this.taken = clone.taken.slice();
      this.opened = clone.opened.slice();
      this.chan = clone.chan.slice();
      this.walkers = clone.walkers.map((w) => ({ ...w }));
      this.queue = clone.queue.slice();
      this.spawnCd = clone.spawnCd;
      this.tick = clone.tick;
      this.home = clone.home;
      this.coins = clone.coins;
      this.star = clone.star;
      this.state = clone.state;
      return;
    }
    this.left = { arrow: 0, spring: 0, plank: 0, ladder: 0, stop: 0 };
    for (const [k, v] of Object.entries(d.pieces)) if (v) this.left[k as PieceKind] = v + tune.extra;
    this.placed = new Array(n).fill(null);
    this.taken = new Uint8Array(n);
    this.opened = new Uint8Array(n);
    for (let k = 0; k < this.total; k++) {
      this.walkers.push({ id: k, st: 0, i: this.b.pipeAt, y: 0, dir: d.pipe, key: false, bt: 0, fi: this.b.pipeAt, fy: 0, mv: 'still' });
      this.queue.push(k);
    }
  }

  copy(): Sim { const s = new Sim(this.b, this.tune, this); s.quiet = true; return s; }

  private ev(e: SimEvent): void { if (!this.quiet) this.events.push(e); }

  get secondsLeft(): number { return Math.max(0, (this.limit - this.tick) * STEP); }
  get piecesLeft(): number { return Object.values(this.left).reduce((a, b) => a + b, 0); }

  // ---------------------------------------------------------------- the ground

  /** Where mover m stands now (-1: sunk). */
  moverAt(m: MoverDef): number {
    const p = this.chan[m.ch] ? m.to : m.from;
    return p ? this.b.idx(p[0], p[1]) : -1;
  }

  /** The height a trekker stands at on tile i, or -99 where there is nothing to stand on. */
  top(i: number): number {
    if (i < 0) return -99;
    const k = this.b.cells[i];
    if (k.h >= 0) return k.h;
    const p = this.placed[i];
    if (p?.kind === 'plank') return this.b.plankHeight(i);
    for (const m of this.b.movers) if (this.moverAt(m) === i) return m.h;
    return -99;
  }

  /** A tall thing on tile i (trees, rocks, the pipe): it blocks walking, leaping over and landing. */
  private tall(i: number): boolean { const o = this.b.cells[i].obj; return o === 'tree' || o === 'rock' || o === 'pipe'; }

  /** Something knee-high in the way on tile i (a stop block, a closed gate, a shut lock): blocks walking and landing, not a leap over it. */
  private low(i: number, w: Walker | null): boolean {
    const k = this.b.cells[i];
    if (this.placed[i]?.kind === 'stop') return true;
    if (k.obj === 'gate' && !this.chan[k.ch]) return true;
    if (k.obj === 'lock' && !this.opened[i] && !(w && w.key)) return true;
    return false;
  }

  /** The helper or fixed piece of a kind on tile i (arrow, spring, ladder): its way, or -1. */
  private feature(i: number, kind: 'arrow' | 'spring' | 'ladder'): number {
    const p = this.placed[i];
    if (p && p.kind === kind) return p.dir;
    const k = this.b.cells[i];
    return k.obj === kind ? k.dir : -1;
  }

  // ---------------------------------------------------------------- placing

  /** Whether a helper may go on tile i (and why not). */
  canPlace(kind: PieceKind, i: number): Why {
    if (i < 0) return 'notLand';
    if (this.left[kind] <= 0) return 'empty';
    if (this.placed[i]) return 'taken';
    const k = this.b.cells[i];
    if (kind === 'plank') {
      if (k.h >= 0) return 'notGap';
      if (this.b.plankHeight(i) < 0) return 'notGap';
      for (const m of this.b.movers) if ((m.from && this.b.idx(m.from[0], m.from[1]) === i) || this.b.idx(m.to[0], m.to[1]) === i) return 'taken';
      return 'ok';
    }
    if (k.h < 0) return 'notLand';
    if (i === this.b.pipeAt) return 'pipe';
    const free = k.obj === '' || k.obj === 'flowers' || ((k.obj === 'coin' || k.obj === 'star' || k.obj === 'key') && this.taken[i]);
    if (!free) return 'taken';
    if (kind === 'stop' && i === this.b.pipeFront) return 'pipe';
    if (kind === 'ladder' && this.b.wallDirs(i).length === 0) return 'noWall';
    return 'ok';
  }

  /** A ladder's way on tile i: `want` when it leans on a wall there, else the first wall. */
  ladderDir(i: number, want: Dir): Dir {
    const ds = this.b.wallDirs(i);
    return ds.includes(want) ? want : (ds[0] ?? want);
  }

  place(kind: PieceKind, i: number, dir: Dir = 0): boolean {
    if (this.canPlace(kind, i) !== 'ok') return false;
    this.placed[i] = { kind, dir: kind === 'ladder' ? this.ladderDir(i, dir) : dir };
    this.left[kind]--;
    return true;
  }

  /** Whether the helper on tile i may be picked up (not a plank someone stands on). */
  canLift(i: number): Why {
    const p = this.placed[i];
    if (!p) return 'empty';
    if (p.kind === 'plank' && this.walkers.some((w) => w.st === 1 && w.i === i)) return 'occupied';
    return 'ok';
  }

  lift(i: number): Placed | null {
    if (this.canLift(i) !== 'ok') return null;
    const p = this.placed[i]!;
    this.placed[i] = null;
    this.left[p.kind]++;
    return p;
  }

  /** Turns a placed arrow or ladder on tile i to its next way (a ladder only to walls it can lean on). */
  turnPlaced(i: number): boolean {
    const p = this.placed[i];
    if (!p || (p.kind !== 'arrow' && p.kind !== 'ladder')) return false;
    if (p.kind === 'arrow') { p.dir = ((p.dir + 1) % 4) as Dir; this.placed[i] = { ...p }; return true; }
    const ds = this.b.wallDirs(i);
    if (ds.length < 2) return false;
    this.placed[i] = { kind: 'ladder', dir: ds[(ds.indexOf(p.dir) + 1) % ds.length] };
    return true;
  }

  // ---------------------------------------------------------------- the clock

  /** One step of every trekker. */
  step(): void {
    if (this.state === 'clear' || this.state === 'fail') return;
    this.state = 'run';
    this.tick++;
    for (const w of this.walkers) { w.fi = w.i; w.fy = w.y; if (w.st === 1) w.mv = 'still'; }
    // bubbles float home to the pipe
    for (const w of this.walkers) {
      if (w.st !== 3) continue;
      if (--w.bt <= 0) { w.st = 0; w.i = this.b.pipeAt; this.queue.push(w.id); this.ev({ e: 'back', id: w.id }); }
    }
    // the pipe lets the next one out
    let fresh = -1;
    if (--this.spawnCd <= 0 && this.queue.length) {
      const w = this.walkers[this.queue.shift()!];
      w.st = 1;
      w.fi = this.b.pipeAt;
      w.fy = this.b.cells[this.b.pipeAt].h;
      w.i = this.b.pipeFront;
      w.y = this.top(w.i);
      w.dir = this.b.def.pipe;
      w.key = false;
      w.mv = 'spawn';
      fresh = w.id;
      this.spawnCd = SPAWN_GAP;
      this.ev({ e: 'spawn', id: w.id });
      this.arrive(w);
    }
    for (const w of this.walkers) if (w.st === 1 && w.id !== fresh) this.move(w);
    // the end
    if (this.home >= this.total) { this.state = 'clear'; this.ev({ e: 'clear' }); }
    else if (this.tick >= this.limit) { this.state = this.home >= this.need ? 'clear' : 'fail'; this.ev({ e: this.state === 'clear' ? 'clear' : 'fail' }); }
  }

  /** Where a trekker at height y may step onto tile t: 'walk', 'down', 'up' (one or two higher: a ladder's job) or null. */
  private enter(w: Walker, t: number): 'walk' | 'down' | 'up' | null {
    if (t < 0) return null;
    const h = this.top(t);
    if (h === -99 || this.tall(t) || this.low(t, w)) return null;
    if (h === w.y) return 'walk';
    if (h === w.y - 1) return 'down';
    if (h === w.y + 1 || h === w.y + 2) return 'up';
    return null;
  }

  private go(w: Walker, t: number, kind: MoveKind): void {
    w.i = t;
    w.y = this.top(t);
    w.mv = kind;
    this.ev({ e: 'move', id: w.id, kind });
    // a lock opens to the key
    const k = this.b.cells[t];
    if (k.obj === 'lock' && !this.opened[t] && w.key) { this.opened[t] = 1; w.key = false; this.ev({ e: 'unlock', i: t, id: w.id }); }
    this.arrive(w);
  }

  private turn(w: Walker, kind: MoveKind = 'turn'): void {
    w.dir = ((w.dir + 2) % 4) as Dir;
    w.mv = kind;
    this.ev({ e: 'move', id: w.id, kind });
  }

  private move(w: Walker): void {
    const i = w.i;
    // a conveyor carries the trekker along it
    const k = this.b.cells[i];
    if (k.obj === 'conv') {
      const t = this.b.nb(i, k.dir), e = this.enter(w, t);
      if (e === 'walk' || e === 'down') { this.go(w, t, 'conv'); return; }
    }
    // a spring leaps
    if (this.feature(i, 'spring') >= 0) { this.leap(w); return; }
    const t = this.b.nb(i, w.dir), e = this.enter(w, t);
    if (e === 'walk' || e === 'down') { this.go(w, t, e); return; }
    if (e === 'up' && this.feature(i, 'ladder') === w.dir) { this.go(w, t, 'climb'); return; }
    this.turn(w);
  }

  /**
   * The spring's leap: two tiles on (over a one-tile gap, or onto a block one higher), else three
   * tiles over a two-tile gap (no higher), else one tile onto a step up to two higher.
   */
  private leap(w: Walker): void {
    const y = w.y, t1 = this.b.nb(w.i, w.dir), t2 = t1 >= 0 ? this.b.nb(t1, w.dir) : -1, t3 = t2 >= 0 ? this.b.nb(t2, w.dir) : -1;
    const h1 = this.top(t1), h2 = this.top(t2), h3 = this.top(t3);
    const clear = (t: number, h: number) => t < 0 || h === -99 || (!this.tall(t) && h <= y + 2);
    const over = clear(t1, h1);
    const lands = (t: number, h: number, hi: number) => t >= 0 && h !== -99 && h <= hi && !this.tall(t) && !this.low(t, w);
    let to = -1;
    if (over && lands(t2, h2, y + 1)) to = t2;
    else if (over && t2 >= 0 && h2 === -99 && lands(t3, h3, y)) to = t3;
    else if (lands(t1, h1, y + 2)) to = t1;
    if (to >= 0) {
      if (this.top(to) < y - 2) { w.i = to; w.y = this.top(to); w.mv = 'spring'; this.bubble(w, 'fall'); return; }
      this.go(w, to, to === t1 ? 'hop' : to === t3 ? 'long' : 'spring');
      return;
    }
    // nothing to land on: a gap or the island's edge ahead is a long fall; a wall bounces them back
    if (t1 < 0 || h1 === -99) {
      const fallAt = t2 >= 0 && h2 === -99 ? t2 : t1;
      w.i = fallAt >= 0 ? fallAt : w.i;
      w.mv = 'spring';
      this.bubble(w, 'fall');
      return;
    }
    this.turn(w, 'bonk');
  }

  private bubble(w: Walker, why: BubbleWhy): void {
    w.st = 3;
    w.bt = BUBBLE_STEPS;
    if (w.key) {
      // the key goes back where it lay
      w.key = false;
      const ki = this.b.cells.findIndex((k) => k.obj === 'key');
      if (ki >= 0) { this.taken[ki] = 0; this.ev({ e: 'keyLost', i: ki }); }
    }
    this.ev({ e: 'bubble', id: w.id, why, i: w.i });
  }

  private setChan(ch: number, on: boolean): void {
    if (this.chan[ch] === on) return;
    // trekkers riding a mover go with it
    const riders: [Walker, number][] = [];
    for (const m of this.b.movers) {
      if (m.ch !== ch) continue;
      const at = this.moverAt(m);
      for (const w of this.walkers) if (w.st === 1 && at >= 0 && w.i === at && this.b.cells[at].h < 0) riders.push([w, this.b.movers.indexOf(m)]);
    }
    this.chan[ch] = on;
    this.ev({ e: 'chan', ch, on });
    for (const [w, mi] of riders) {
      const to = this.moverAt(this.b.movers[mi]);
      if (to < 0) { this.bubble(w, 'fall'); continue; }
      w.i = to;
      w.y = this.top(to);
      if (w.mv === 'still' || w.mv === 'turn') w.mv = 'ride';
    }
  }

  /** What a tile does to a trekker who arrives on it. */
  private arrive(w: Walker): void {
    const i = w.i, k = this.b.cells[i];
    if (k.obj === 'home') { w.st = 2; this.home++; this.ev({ e: 'home', id: w.id, n: this.home }); return; }
    if (k.obj === 'spikes' || (k.obj === 'tspikes' && !this.chan[k.ch])) { this.bubble(w, 'spikes'); return; }
    if (k.obj === 'saw') { this.bubble(w, 'saw'); return; }
    if (this.top(i) === -99) { this.bubble(w, 'fall'); return; }
    if (!this.taken[i]) {
      if (k.obj === 'coin') { this.taken[i] = 1; this.coins++; this.ev({ e: 'coin', i, id: w.id }); }
      else if (k.obj === 'star') { this.taken[i] = 1; this.star = true; this.ev({ e: 'star', i, id: w.id }); }
      else if (k.obj === 'key' && !w.key) { this.taken[i] = 1; w.key = true; this.ev({ e: 'key', i, id: w.id }); }
    }
    const a = this.feature(i, 'arrow');
    if (a >= 0) { w.dir = a as Dir; this.ev({ e: 'arrow', i, id: w.id }); }
    if (k.obj === 'button' && !this.chan[k.ch]) { this.ev({ e: 'button', i, ch: k.ch }); this.setChan(k.ch, true); }
    if (k.obj === 'lever') { const on = !this.chan[k.ch]; this.ev({ e: 'lever', i, ch: k.ch, on }); this.setChan(k.ch, on); }
  }

  // ---------------------------------------------------------------- outcomes

  /** Enough are home: the player may end the level now (the ones still out stay out). */
  get canFinish(): boolean { return this.state === 'run' && this.home >= this.need && this.home < this.total; }

  finish(): boolean {
    if (!this.canFinish) return false;
    this.state = 'clear';
    this.ev({ e: 'clear' });
    return true;
  }

  /** Runs to the end of the clock (the solver, the balance check). */
  runOut(): this { while (this.state === 'plan' || this.state === 'run') this.step(); return this; }

  /** Stars: enough home (1), every trekker home (2), the star picked up (3). */
  stars(): number {
    if (this.state !== 'clear') return 0;
    return 1 + (this.home >= this.total ? 1 : 0) + (this.star ? 1 : 0);
  }

  /** The trekker the footprints follow: the next out of the pipe, else the first one still walking or floating. */
  trackId(): number {
    if (this.queue.length) return this.queue[0];
    const w = this.walkers.find((v) => v.st === 1) ?? this.walkers.find((v) => v.st === 3);
    return w ? w.id : -1;
  }
}

export type Fate = 'home' | 'bubble' | 'loop' | 'time';
export interface Footstep { i: number; y: number; dir: Dir; kind: MoveKind }

/**
 * The footprints: where trekker `id` (default: the next one) will go from here, run on a copy of the
 * whole island (the others press buttons and carry keys too), and how its walk ends.
 */
export function predict(sim: Sim, id = sim.trackId(), maxSteps = 140): { steps: Footstep[]; fate: Fate; id: number } {
  const s = sim.copy();
  const steps: Footstep[] = [];
  if (id < 0) return { steps, fate: 'time', id };
  const seen = new Set<string>();
  const w0 = s.walkers[id];
  if (w0.st === 1) steps.push({ i: w0.i, y: w0.y, dir: w0.dir, kind: 'still' });
  for (let k = 0; k < maxSteps && (s.state === 'plan' || s.state === 'run'); k++) {
    s.step();
    const w = s.walkers[id];
    if (w.st === 2) { steps.push({ i: w.i, y: w.y, dir: w.dir, kind: w.mv }); return { steps, fate: 'home', id }; }
    if (w.st === 3) { if (w.bt === BUBBLE_STEPS) steps.push({ i: w.i, y: w.y, dir: w.dir, kind: w.mv }); return { steps, fate: 'bubble', id }; }
    if (w.st !== 1) continue;
    if (w.mv !== 'still' && w.mv !== 'turn' && w.mv !== 'bonk') steps.push({ i: w.i, y: w.y, dir: w.dir, kind: w.mv });
    const key = `${w.i}|${w.dir}|${w.y}|${+s.chan[0]}${+s.chan[1]}|${+w.key}`;
    if (w.mv !== 'still') { if (seen.has(key)) return { steps, fate: 'loop', id }; seen.add(key); }
  }
  return { steps, fate: 'time', id };
}
