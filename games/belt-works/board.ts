// Belt Works: a level's floor and the player's belts, and everything that follows from them. Pure
// logic (no Phaser, no three.js), shared by the play scene, the view, the menu's backdrop, the hint,
// the finale recipe and the level check (verify.ts).
//   - A belt is a floor cell with a direction; a part on it moves on that way. Several belts may
//     lead into one (they merge). Drawing a stroke over the floor lays belts along it; going back
//     over the stroke takes them up again; a tap on a belt removes it.
//   - trace(): where a hopper's parts go, cell by cell, with what each machine makes of them, and
//     how the trip ends (a loading door, or a spill, a jam, a loop).
//   - outcome(): the run as the parts would play it (every part's trip timed, the doors counting),
//     the first failure or the success. The run is decided before it is shown.
import {
  DX, DZ, DIR_OF, opposite, mixOf, paint, pack, sameItem, starsFor, HINT_BELTS, SPEED, GAP, STAGGER,
  type Cell, type Dir, type LevelDef, type Part,
} from './defs';

export const ARROW: Record<string, Dir> = { '^': 0, '>': 1, v: 2, '<': 3 };

export interface Source { id: number; x: number; z: number; d: Dir; part: Part; n: number }
export interface Dock { id: number; x: number; z: number; face: Dir; want: Part; n: number }

/** One step of a part's trip: the cell it is in and the part as it leaves that cell. */
export interface Step { x: number; z: number; part: Part; /** the cell is a machine that changed it */ changed: boolean }
export type TripEnd =
  | { k: 'dock'; dock: number; ok: boolean }
  | { k: 'spill'; x: number; z: number }
  | { k: 'jam'; x: number; z: number }
  | { k: 'loop' };
export interface Trip { src: number; steps: Step[]; end: TripEnd; /** the direction it moved last (for spills and jams) */ dir: Dir }

export type FailKind = 'spill' | 'jam' | 'loop' | 'wrong' | 'over' | 'short';
export interface Outcome {
  ok: boolean;
  /** When the last part arrives (success) or the failure happens, in seconds of the run. */
  time: number;
  fail?: { kind: FailKind; x: number; z: number; dock?: number };
}

export interface DockState { got: number; wrong: boolean; state: 'ok' | 'short' | 'over' | 'wrong' }

const key = (x: number, z: number, W: number): number => z * W + x;

export class Board {
  readonly W: number;
  readonly H: number;
  readonly cells: Cell[] = [];
  readonly sources: Source[] = [];
  readonly docks: Dock[] = [];
  readonly belts = new Map<number, Dir>();
  /** The solution's belts and its count (the par). */
  readonly sol = new Map<number, Dir>();
  readonly par: number;
  private undoStack: Map<number, Dir>[] = [];
  private stroke: { path: number[]; saved: Map<number, Dir | undefined>; before: Map<number, Dir>; moved: boolean } | null = null;
  /** Bumped on every change of the belts (the view and the preview redraw then). */
  version = 0;

  constructor(readonly def: LevelDef) {
    const rows = def.map;
    this.H = rows.length;
    this.W = Math.max(...rows.map((r) => r.length));
    for (let z = 0; z < this.H; z++) {
      for (let x = 0; x < this.W; x++) {
        const ch = rows[z][x] ?? ' ';
        this.cells.push(this.parse(ch, x, z));
      }
    }
    // a loading door opens to its one floor neighbour unless the legend says which side
    for (const d of this.docks) {
      const c = this.cells[key(d.x, d.z, this.W)] as Extract<Cell, { k: 'dock' }>;
      if (c.face >= 0) { d.face = c.face; continue; }
      for (let k = 0 as Dir; k < 4; k++) {
        const nx = d.x + DX[k], nz = d.z + DZ[k];
        if (this.inside(nx, nz) && this.walkable(this.cell(nx, nz))) { d.face = k as Dir; c.face = k as Dir; break; }
      }
    }
    for (let z = 0; z < def.sol.length; z++) {
      for (let x = 0; x < def.sol[z].length; x++) {
        const a = ARROW[def.sol[z][x]];
        if (a !== undefined && this.cell(x, z).k === 'floor') this.sol.set(key(x, z, this.W), a);
      }
    }
    this.par = this.sol.size;
  }

  private parse(ch: string, x: number, z: number): Cell {
    if (ch === '.') return { k: 'floor' };
    if (ch === '#') return { k: 'wall' };
    if (ch === ' ') return { k: 'void' };
    if (ch === '+') return { k: 'cross' };
    if (ARROW[ch] !== undefined) return { k: 'fixed', d: ARROW[ch] };
    const l = this.def.legend[ch];
    if (!l) throw new Error(`level ${this.def.id}: no legend for '${ch}'`);
    if ('src' in l) {
      const s: Source = { id: this.sources.length, x, z, d: DIR_OF[l.d], part: { mix: mixOf(l.src), boxed: !!l.boxed }, n: l.n };
      this.sources.push(s);
      return { k: 'src', d: s.d, part: s.part, n: s.n, id: s.id };
    }
    if ('dock' in l) {
      const face = (l.face ? DIR_OF[l.face] : -1) as Dir;
      const d: Dock = { id: this.docks.length, x, z, face, want: { mix: mixOf(l.dock), boxed: !!l.boxed }, n: l.n };
      this.docks.push(d);
      return { k: 'dock', face, want: d.want, n: d.n, id: d.id };
    }
    if ('paint' in l) return { k: 'paint', d: DIR_OF[l.d], c: mixOf(l.paint) };
    if ('pack' in l) return { k: 'pack', d: DIR_OF[l.d] };
    return { k: 'scan', d: DIR_OF[l.d], alt: DIR_OF[l.alt], c: mixOf(l.scan) };
  }

  inside(x: number, z: number): boolean { return x >= 0 && z >= 0 && x < this.W && z < this.H; }
  cell(x: number, z: number): Cell { return this.inside(x, z) ? this.cells[key(x, z, this.W)] : { k: 'void' }; }
  key(x: number, z: number): number { return key(x, z, this.W); }
  xz(k: number): [number, number] { return [k % this.W, Math.floor(k / this.W)]; }
  /** A cell a part can move into at all (the rest stop it or let it fall). */
  private walkable(c: Cell): boolean { return c.k === 'floor' || c.k === 'cross' || c.k === 'fixed' || c.k === 'paint' || c.k === 'pack' || c.k === 'scan'; }
  /** The floor where belts may be drawn. */
  buildable(x: number, z: number): boolean { return this.cell(x, z).k === 'floor'; }
  get beltCount(): number { return this.belts.size; }

  // ---------------------------------------------------------------- where parts go

  /** A hopper's parts' trip with the belts as they are (or the solution's). */
  trace(src: Source, belts: Map<number, Dir> = this.belts): Trip {
    let part: Part = src.part;
    let x = src.x, z = src.z, dir = src.d;
    const steps: Step[] = [{ x, z, part, changed: false }];
    const seen = new Set<string>();
    for (let guard = 0; guard < this.W * this.H * 6; guard++) {
      const nx = x + DX[dir], nz = z + DZ[dir];
      const c = this.cell(nx, nz);
      const k = key(nx, nz, this.W);
      // what the next cell does with a part moving `dir`
      if (c.k === 'dock') {
        if (c.face !== opposite(dir)) return { src: src.id, steps, end: { k: 'jam', x: nx, z: nz }, dir };
        steps.push({ x: nx, z: nz, part, changed: false });
        return { src: src.id, steps, end: { k: 'dock', dock: c.id, ok: sameItem(part, c.want) }, dir };
      }
      if (c.k === 'void' || c.k === 'wall') return { src: src.id, steps, end: { k: c.k === 'wall' && this.inside(nx, nz) ? 'jam' : 'spill', x: nx, z: nz }, dir };
      if (c.k === 'src') return { src: src.id, steps, end: { k: 'jam', x: nx, z: nz }, dir };
      let changed = false;
      if (c.k === 'floor') {
        const b = belts.get(k);
        if (b === undefined) return { src: src.id, steps, end: { k: 'spill', x: nx, z: nz }, dir };
        // a belt that points back the way the part came: the two meet head on
        if (b === opposite(dir)) return { src: src.id, steps, end: { k: 'jam', x: nx, z: nz }, dir };
        dir = b;
      } else if (c.k === 'fixed') {
        if (c.d === opposite(dir)) return { src: src.id, steps, end: { k: 'jam', x: nx, z: nz }, dir };
        dir = c.d;
      } else if (c.k === 'paint' || c.k === 'pack' || c.k === 'scan') {
        // machines take parts in at the back only
        if (c.d !== dir) return { src: src.id, steps, end: { k: 'jam', x: nx, z: nz }, dir };
        if (c.k === 'paint') { const p = paint(part, c.c); changed = p.mix !== part.mix; part = p; }
        else if (c.k === 'pack') { changed = !part.boxed; part = pack(part); }
        else dir = part.mix === c.c ? c.d : c.alt;
      }
      // a crossing lets a part straight through
      x = nx; z = nz;
      steps.push({ x, z, part, changed });
      const sig = `${k}:${dir}:${part.mix}:${part.boxed ? 1 : 0}`;
      if (seen.has(sig)) return { src: src.id, steps, end: { k: 'loop' }, dir };
      seen.add(sig);
    }
    return { src: src.id, steps, end: { k: 'loop' }, dir };
  }

  trips(belts: Map<number, Dir> = this.belts): Trip[] { return this.sources.map((s) => this.trace(s, belts)); }

  /** What each loading door would get with the belts as they are (the live preview). */
  dockStates(trips: Trip[] = this.trips()): DockState[] {
    const out: DockState[] = this.docks.map(() => ({ got: 0, wrong: false, state: 'short' as DockState['state'] }));
    for (const t of trips) {
      if (t.end.k !== 'dock') continue;
      const d = out[t.end.dock];
      if (t.end.ok) d.got += this.sources[t.src].n; else d.wrong = true;
    }
    out.forEach((d, i) => { d.state = d.wrong ? 'wrong' : d.got === this.docks[i].n ? 'ok' : d.got > this.docks[i].n ? 'over' : 'short'; });
    return out;
  }

  /** The run decided: every part timed along its trip, the doors counting, the first thing to go wrong. */
  outcome(belts: Map<number, Dir> = this.belts): Outcome {
    const trips = this.trips(belts);
    const ends: { t: number; trip: Trip }[] = [];
    trips.forEach((tr, i) => {
      const src = this.sources[tr.src];
      const len = tr.end.k === 'dock' ? tr.steps.length - 1 : tr.end.k === 'loop' ? Math.min(tr.steps.length, 40) : tr.steps.length - 0.5;
      for (let n = 0; n < src.n; n++) ends.push({ t: i * STAGGER + n * GAP + len / SPEED, trip: tr });
    });
    ends.sort((a, b) => a.t - b.t);
    const got = this.docks.map(() => 0);
    let last = 0;
    for (const e of ends) {
      const end = e.trip.end;
      last = e.t;
      if (end.k === 'spill' || end.k === 'jam') return { ok: false, time: e.t, fail: { kind: end.k, x: end.x, z: end.z } };
      if (end.k === 'loop') { const s = e.trip.steps[e.trip.steps.length - 1]; return { ok: false, time: e.t, fail: { kind: 'loop', x: s.x, z: s.z } }; }
      const d = this.docks[end.dock];
      if (!end.ok) return { ok: false, time: e.t, fail: { kind: 'wrong', x: d.x, z: d.z, dock: d.id } };
      got[end.dock]++;
      if (got[end.dock] > d.n) return { ok: false, time: e.t, fail: { kind: 'over', x: d.x, z: d.z, dock: d.id } };
    }
    const short = this.docks.find((d, i) => got[i] < d.n);
    if (short) return { ok: false, time: last + 0.6, fail: { kind: 'short', x: short.x, z: short.z, dock: short.id } };
    return { ok: true, time: last };
  }

  solved(): boolean { return this.outcome().ok; }
  stars(): number { return starsFor(this.belts.size, this.par); }

  // ---------------------------------------------------------------- drawing

  private snapshot(): void {
    this.undoStack.push(new Map(this.belts));
    if (this.undoStack.length > 60) this.undoStack.shift();
  }

  get canUndo(): boolean { return this.undoStack.length > 0; }

  undo(): boolean {
    const m = this.undoStack.pop();
    if (!m) return false;
    this.belts.clear();
    for (const [k, d] of m) this.belts.set(k, d);
    this.version++;
    return true;
  }

  clear(): boolean {
    if (!this.belts.size) return false;
    this.snapshot();
    this.belts.clear();
    this.version++;
    return true;
  }

  /** Belts as a plain list (saved with the level's progress, restored by setBelts). */
  beltList(): [number, Dir][] { return [...this.belts]; }

  setBelts(list: [number, Dir][]): void {
    this.belts.clear();
    for (const [k, d] of list) { const [x, z] = this.xz(k); if (this.buildable(x, z)) this.belts.set(k, d); }
    this.version++;
  }

  /** A stroke starts on a cell (any cell inside the floor; only the floor gets belts). */
  beginStroke(x: number, z: number): boolean {
    if (!this.inside(x, z)) return false;
    const c = this.cell(x, z);
    if (c.k === 'void' || c.k === 'wall') return false;
    this.stroke = { path: [key(x, z, this.W)], saved: new Map(), before: new Map(this.belts), moved: false };
    return true;
  }

  get drawing(): boolean { return this.stroke !== null; }
  /** The cell the stroke is on now (the cursor follows it). */
  strokeHead(): [number, number] | null { return this.stroke ? this.xz(this.stroke.path[this.stroke.path.length - 1]) : null; }

  /** Extends the stroke to (x, z), one neighbouring cell at a time; true when the belts changed. */
  strokeTo(x: number, z: number): boolean {
    const s = this.stroke;
    if (!s || !this.inside(x, z)) return false;
    let changed = false;
    for (let guard = 0; guard < 40; guard++) {
      const [cx, cz] = this.xz(s.path[s.path.length - 1]);
      if (cx === x && cz === z) break;
      // one step along the longer axis first
      const dx = x - cx, dz = z - cz;
      const d: Dir = Math.abs(dx) >= Math.abs(dz) ? (dx > 0 ? 1 : 3) : (dz > 0 ? 2 : 0);
      if (!this.step(d)) break;
      changed = true;
    }
    return changed;
  }

  /** One step of the stroke in direction d (also the keyboard's pen). */
  step(d: Dir): boolean {
    const s = this.stroke;
    if (!s) return false;
    const headK = s.path[s.path.length - 1];
    const [cx, cz] = this.xz(headK);
    const nx = cx + DX[d], nz = cz + DZ[d];
    if (!this.inside(nx, nz)) return false;
    const nc = this.cell(nx, nz);
    if (nc.k === 'void' || nc.k === 'wall') return false;
    const nk = key(nx, nz, this.W);
    // back over the stroke: take up its last step
    if (s.path.length >= 2 && s.path[s.path.length - 2] === nk) {
      const prev = s.saved.get(headK);
      if (prev === undefined) this.belts.delete(headK); else this.belts.set(headK, prev);
      s.path.pop();
      // the cell we are back on keeps pointing on (the next step overwrites it)
      this.version++;
      s.moved = true;
      return true;
    }
    if (!s.moved) this.snapshot();
    if (!s.saved.has(headK)) s.saved.set(headK, this.belts.get(headK));
    if (this.buildable(cx, cz)) this.belts.set(headK, d);
    if (this.buildable(nx, nz) && !this.belts.has(nk)) {
      if (!s.saved.has(nk)) s.saved.set(nk, undefined);
      this.belts.set(nk, d);
    }
    s.path.push(nk);
    s.moved = true;
    this.version++;
    return true;
  }

  /** The stroke ends; a tap with no movement on a belt removes that belt. True when it changed something. */
  endStroke(): boolean {
    const s = this.stroke;
    this.stroke = null;
    if (!s) return false;
    if (!s.moved) {
      const k = s.path[0];
      if (this.belts.has(k)) { this.snapshot(); this.belts.delete(k); this.version++; return true; }
      return false;
    }
    // nothing changed after all (drawn and taken back): drop the undo step
    const same = s.before.size === this.belts.size && [...s.before].every(([k, d]) => this.belts.get(k) === d);
    if (same) this.undoStack.pop();
    return !same;
  }

  /** Removes the belt on a cell (the keyboard's eraser). */
  erase(x: number, z: number): boolean {
    const k = key(x, z, this.W);
    if (!this.belts.has(k)) return false;
    this.snapshot();
    this.belts.delete(k);
    this.version++;
    return true;
  }

  // ---------------------------------------------------------------- the hint

  /** Lays the next few belts of the solution where the plan differs from it; the cells it laid. */
  hint(n = HINT_BELTS): number[] {
    const laid: number[] = [];
    const sol = this.sol;
    for (const src of this.sources) {
      const tr = this.trace(src, sol);
      for (const st of tr.steps) {
        const k = key(st.x, st.z, this.W);
        const want = sol.get(k);
        if (want === undefined || this.belts.get(k) === want) continue;
        if (!laid.length) this.snapshot();
        this.belts.set(k, want);
        laid.push(k);
        if (laid.length >= n) break;
      }
      if (laid.length >= n) break;
    }
    // the plan follows the solution but still has belts in the way (a stray one turning a part off it)
    if (!laid.length && !this.solved()) {
      for (const [k] of this.belts) if (!sol.has(k)) { if (!laid.length) this.snapshot(); this.belts.delete(k); laid.push(k); if (laid.length >= n) break; }
    }
    if (laid.length) this.version++;
    return laid;
  }

  /** Lays the whole solution (tests, the menu's backdrop, the store art). */
  solve(): void { this.belts.clear(); for (const [k, d] of this.sol) this.belts.set(k, d); this.version++; }
}
