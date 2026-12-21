// Castlewright: the rules of one island, pure (no Phaser, no three.js): the bot, the balance check
// and the play scene all drive this class.
//   - The island is a square grid of cells (7×7 to 10×10): grass, hills, trees (never built on),
//     rocks (cliffs: part of any ring) and water (bridges only).
//   - The player sees three pieces from the island's deck (the tray) and places any one of them on a
//     legal cell; the next piece of the deck fills the gap.
//   - Walls, towers, gates and bridges link to each other; with the rocks they make rings. Every
//     cell the sea can no longer reach (a flood from the island's edge through the eight cells round
//     each cell) is inside a courtyard and worth points; keeps, cottages and gates like courtyards.
//   - The castle score is the sum of every piece's value plus the courtyards (valueOf, total). It
//     is recomputed after every placement, so the preview is exact.
//   - Reaching the island's target clears it at once; pieces left over are a bonus.
//   - The island is lost when the pieces run out below the target. When no piece in the tray fits
//     anywhere, the first one is set aside (it counts as used) and the next is drawn; with the deck
//     empty that ends the island too.
//   - Undo: the last placement can be taken back a set number of times per island (TUNING.undos).
import { ISLANDS, RULE, LINK, TRAY_SIZE, targetOf, type PieceId, type Ground, type Tune } from './defs';

export const N4: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const N8: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export interface Cell {
  g: Ground;
  /** The map's letter (T / t: tall or small tree, for the view). */
  ch: string;
  /** What stands on it (banners ride on towers: `banner`). */
  piece: Exclude<PieceId, 'banner'> | null;
  /** A tower's height, 1..3 (0 for anything else). */
  level: number;
  banner: boolean;
  /** Order of placement (0 = never), for the view's drop-in and the bot. */
  built: number;
}

/** What the view and the scene react to (drained each play). */
export type IslandEvent =
  | { e: 'place'; i: number; piece: PieceId; raise: boolean }
  | { e: 'court'; cells: number[]; bonus: number; first: boolean }
  | { e: 'draw'; piece: PieceId; slot: number }
  | { e: 'discard'; piece: PieceId }
  | { e: 'undo'; i: number }
  | { e: 'clear' }
  | { e: 'lose'; why: 'deck' | 'stuck' };

export type IslandState = 'play' | 'clear' | 'lose';

/** A small seeded random generator (mulberry32) with its state in the open, so undo can rewind it. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GROUND: Record<string, Ground> = { '.': 'grass', h: 'hill', T: 'tree', t: 'tree', R: 'rock', '~': 'water' };

export interface Preview {
  /** The castle score after the placement. */
  total: number;
  /** The change. */
  gain: number;
  /** Every other cell whose value changes. */
  deltas: { i: number; d: number }[];
  /** The placed piece's own value (a banner: the banner's; a raised tower: what the raise adds to it). */
  own: number;
  /** Cells the placement closes into a courtyard, and what they bring. */
  court: number[];
  courtBonus: number;
}

interface Snapshot { cells: Cell[]; tray: PieceId[]; deck: PieceId[]; turn: number; points: number; built: number; courts: number; enc: boolean[] }

export class Island {
  readonly n: number;
  readonly size: number;
  cells: Cell[];
  readonly target: number;
  tray: PieceId[] = [];
  deck: PieceId[] = [];
  /** Pieces placed so far (set-aside ones included). */
  turn = 0;
  points = 0;
  state: IslandState = 'play';
  why: 'deck' | 'stuck' | null = null;
  /** Courtyards closed on this island. */
  courts = 0;
  /** Which cells are inside a courtyard now. */
  enc: boolean[];
  undosLeft: number;
  events: IslandEvent[] = [];
  private rnd: () => number;
  private builtCount = 0;
  private snap: Snapshot | null = null;

  constructor(n: number, readonly tune: Tune, seed = 1) {
    const def = ISLANDS[n - 1];
    this.n = n;
    this.size = def.map.length;
    this.rnd = seeded(seed);
    this.cells = [];
    def.map.forEach((row, r) => {
      if (row.length !== this.size) throw new Error(`island ${n}: row ${r} is ${row.length} long`);
      for (const ch of row) {
        const g = GROUND[ch];
        if (!g) throw new Error(`island ${n}: unknown cell "${ch}"`);
        this.cells.push({ g, ch, piece: null, level: 0, banner: false, built: 0 });
      }
    });
    this.target = targetOf(n, tune);
    this.undosLeft = tune.undos;
    // the deck: the island's pieces (Easy: a few more walls and towers), shuffled
    const cards: PieceId[] = [];
    for (const [c, k] of Object.entries(def.deck) as [PieceId, number][]) for (let i = 0; i < k; i++) cards.push(c);
    for (let i = 0; i < tune.extraPieces; i++) cards.push(i % 2 ? 'tower' : 'wall');
    this.deck = this.shuffle(cards);
    // a fair start: the first tray holds a wall, and no banner comes before the fourth piece
    const w = this.deck.indexOf('wall');
    if (w > 2) [this.deck[0], this.deck[w]] = [this.deck[w], this.deck[0]];
    for (let k = 0; k < 4 && k < this.deck.length; k++) {
      if (this.deck[k] !== 'banner') continue;
      const j = this.deck.findIndex((p, m) => m >= 4 && p !== 'banner');
      if (j > 0) [this.deck[k], this.deck[j]] = [this.deck[j], this.deck[k]];
    }
    for (let i = 0; i < TRAY_SIZE; i++) this.draw(i, false);
    this.enc = this.enclosed(this.cells);
    this.points = this.total(this.cells, this.enc);
  }

  // ---------------------------------------------------------------- the grid

  idx(c: number, r: number): number { return r * this.size + c; }
  col(i: number): number { return i % this.size; }
  row(i: number): number { return Math.floor(i / this.size); }
  inside(c: number, r: number): boolean { return c >= 0 && r >= 0 && c < this.size && r < this.size; }
  cell(c: number, r: number): Cell | null { return this.inside(c, r) ? this.cells[this.idx(c, r)] : null; }

  /** A ring piece or a cliff: the sea cannot pass. */
  barrier(k: Cell): boolean { return k.g === 'rock' || (k.piece !== null && LINK.has(k.piece)); }

  /** Cells the sea cannot reach (flood from the island's edge through the eight cells round each). */
  enclosed(cells: Cell[]): boolean[] {
    const n = this.size, seen = new Array<boolean>(cells.length).fill(false), q: number[] = [];
    for (let i = 0; i < cells.length; i++) {
      const c = i % n, r = Math.floor(i / n);
      if ((c === 0 || r === 0 || c === n - 1 || r === n - 1) && !this.barrier(cells[i])) { seen[i] = true; q.push(i); }
    }
    while (q.length) {
      const i = q.pop()!, c = i % n, r = Math.floor(i / n);
      for (const [dc, dr] of N8) {
        const cc = c + dc, rr = r + dr;
        if (cc < 0 || rr < 0 || cc >= n || rr >= n) continue;
        const j = rr * n + cc;
        if (seen[j] || this.barrier(cells[j])) continue;
        seen[j] = true;
        q.push(j);
      }
    }
    return cells.map((k, i) => !seen[i] && !this.barrier(k));
  }

  /** Can `piece` go on cell `i`? */
  legal(piece: PieceId, i: number): boolean {
    if (this.state !== 'play' || i < 0 || i >= this.cells.length) return false;
    const k = this.cells[i];
    switch (piece) {
      case 'banner': return k.piece === 'tower' && !k.banner;
      case 'tower': return (k.piece === null && (k.g === 'grass' || k.g === 'hill')) || (k.piece === 'tower' && k.level < RULE.maxLevel);
      case 'bridge': return k.piece === null && k.g === 'water';
      case 'keep': case 'cottage': return k.piece === null && (k.g === 'grass' || k.g === 'hill');
      case 'wall': return k.piece === null && k.g === 'grass';
      case 'gate': return k.piece === null && k.g === 'grass' && this.gateAxis(i) !== null;
    }
  }

  /** A gate's run: 'x' when the cells left and right are ring pieces or rocks, 'z' for above and below. */
  gateAxis(i: number, cells: Cell[] = this.cells): 'x' | 'z' | null {
    const c = this.col(i), r = this.row(i);
    const ok = (cc: number, rr: number) => { if (!this.inside(cc, rr)) return false; const k = cells[this.idx(cc, rr)]; return this.barrier(k); };
    if (ok(c - 1, r) && ok(c + 1, r)) return 'x';
    if (ok(c, r - 1) && ok(c, r + 1)) return 'z';
    return null;
  }

  legalCells(piece: PieceId): number[] {
    const out: number[] = [];
    for (let i = 0; i < this.cells.length; i++) if (this.legal(piece, i)) out.push(i);
    return out;
  }

  /** True while some piece in the tray fits somewhere. */
  canPlay(): boolean { return this.tray.some((c) => this.legalCells(c).length > 0); }

  // ---------------------------------------------------------------- values

  private count(i: number, cells: Cell[], test: (k: Cell) => boolean, nb: [number, number][] = N4): number {
    const c = this.col(i), r = this.row(i);
    let n = 0;
    for (const [dc, dr] of nb) { const cc = c + dc, rr = r + dr; if (this.inside(cc, rr) && test(cells[this.idx(cc, rr)])) n++; }
    return n;
  }

  /** What the piece on cell `i` is worth now (0 for an empty cell), its banner included. */
  valueOf(i: number, cells: Cell[] = this.cells, enc: boolean[] = this.enc): number {
    const k = cells[i];
    if (!k.piece) return 0;
    const link = (x: Cell) => x.piece !== null && LINK.has(x.piece);
    switch (k.piece) {
      case 'wall': return RULE.wall.link * this.count(i, cells, link);
      case 'bridge': return RULE.bridge.base + RULE.bridge.link * this.count(i, cells, link);
      case 'gate': {
        // a gate opens into a courtyard when a cell beside it is inside one
        const c = this.col(i), r = this.row(i);
        const court = N4.some(([dc, dr]) => this.inside(c + dc, r + dr) && enc[this.idx(c + dc, r + dr)]);
        return RULE.gate.base + (court ? RULE.gate.court : 0);
      }
      case 'tower': {
        const wl = (x: Cell) => x.piece === 'wall' || x.piece === 'gate' || x.piece === 'bridge';
        const c = this.col(i), r = this.row(i);
        const at = (cc: number, rr: number) => this.inside(cc, rr) && wl(cells[this.idx(cc, rr)]);
        const corner = (at(c - 1, r) || at(c + 1, r)) && (at(c, r - 1) || at(c, r + 1));
        let v = RULE.tower.link * this.count(i, cells, wl) + (corner ? RULE.tower.corner : 0) + RULE.tower.crowd * this.count(i, cells, (x) => x.piece === 'tower');
        v += RULE.tower.level * (k.level - 1) + (k.g === 'hill' ? RULE.tower.hill : 0);
        if (k.banner) v += this.bannerValue(i, cells);
        return v;
      }
      case 'keep': {
        let towers = 0, walls = 0;
        const c = this.col(i), r = this.row(i), R = RULE.keep.reach;
        for (let dr = -R; dr <= R; dr++) for (let dc = -R; dc <= R; dc++) {
          if (!dc && !dr) continue;
          const x = this.cell(c + dc, r + dr);
          if (!x || !x.piece) continue;
          if (x.piece === 'tower') towers++;
          else if (x.piece === 'wall' || x.piece === 'gate') walls++;
        }
        return RULE.keep.base + RULE.keep.tower * towers + RULE.keep.wall * walls + (enc[i] ? RULE.keep.court : 0) + (k.g === 'hill' ? RULE.keep.hill : 0);
      }
      case 'cottage':
        return RULE.cottage.base + RULE.cottage.cottage * this.count(i, cells, (x) => x.piece === 'cottage') + (this.count(i, cells, (x) => x.piece === 'keep') > 0 ? RULE.cottage.keep : 0) + (enc[i] ? RULE.cottage.court : 0);
    }
    return 0;
  }

  /** A banner's own value on the tower at `i`. */
  bannerValue(i: number, cells: Cell[] = this.cells): number {
    const towers = cells.reduce((s, k) => s + (k.piece === 'tower' ? 1 : 0), 0);
    return RULE.banner.base + RULE.banner.perTower * towers + RULE.banner.level * (cells[i].level - 1);
  }

  total(cells: Cell[] = this.cells, enc: boolean[] = this.enc): number {
    let s = 0;
    for (let i = 0; i < cells.length; i++) s += this.valueOf(i, cells, enc) + (enc[i] ? RULE.court : 0);
    return s + RULE.ring * this.regions(enc).length;
  }

  /** The separate courtyards: groups of enclosed cells (joined through the eight cells round each). */
  regions(enc: boolean[] = this.enc): number[][] {
    const n = this.size, seen = new Array<boolean>(enc.length).fill(false), out: number[][] = [];
    for (let i = 0; i < enc.length; i++) {
      if (!enc[i] || seen[i]) continue;
      const g: number[] = [], q = [i];
      seen[i] = true;
      while (q.length) {
        const j = q.pop()!;
        g.push(j);
        const c = j % n, r = Math.floor(j / n);
        for (const [dc, dr] of N8) {
          const cc = c + dc, rr = r + dr;
          if (cc < 0 || rr < 0 || cc >= n || rr >= n) continue;
          const k = rr * n + cc;
          if (enc[k] && !seen[k]) { seen[k] = true; q.push(k); }
        }
      }
      out.push(g);
    }
    return out;
  }

  /** The courtyard bonus of a cell (for the preview's numbers). */
  courtValue(i: number, enc: boolean[] = this.enc): number { return enc[i] ? RULE.court : 0; }

  private applyTo(cells: Cell[], piece: PieceId, i: number, built: number): void {
    const k = cells[i];
    if (piece === 'banner') { k.banner = true; return; }
    if (piece === 'tower' && k.piece === 'tower') { k.level++; return; }
    k.piece = piece;
    k.level = piece === 'tower' ? 1 : 0;
    k.built = built;
  }

  /** What placing `piece` on `i` would do to the castle score (nothing changes). */
  preview(piece: PieceId, i: number): Preview | null {
    if (!this.legal(piece, i)) return null;
    const cells = this.cells.map((k) => ({ ...k }));
    this.applyTo(cells, piece, i, this.builtCount + 1);
    const enc = this.enclosed(cells);
    const deltas: { i: number; d: number }[] = [];
    let total = 0, own = 0;
    const court: number[] = [];
    for (let j = 0; j < cells.length; j++) {
      const v = this.valueOf(j, cells, enc) + (enc[j] ? RULE.court : 0);
      total += v;
      const d = v - (this.valueOf(j) + (this.enc[j] ? RULE.court : 0));
      if (enc[j] && !this.enc[j]) court.push(j);
      if (j === i) own = d;
      else if (d !== 0) deltas.push({ i: j, d });
    }
    const after = this.regions(enc).length;
    total += RULE.ring * after;
    const courtBonus = court.length * RULE.court + (court.length ? RULE.ring * Math.max(1, after - this.regions().length) : 0);
    return { total, gain: total - this.points, deltas, own, court, courtBonus };
  }

  // ---------------------------------------------------------------- placing a piece

  /** Places the tray's piece `slot` on cell `i`. False (and nothing changes) when it is not legal. */
  play(slot: number, i: number): boolean {
    const piece = this.tray[slot];
    if (piece === undefined || !this.legal(piece, i)) return false;
    this.snap = this.snapshot();
    const k = this.cells[i];
    const raise = piece === 'tower' && k.piece === 'tower';
    this.applyTo(this.cells, piece, i, ++this.builtCount);
    this.events.push({ e: 'place', i, piece, raise });
    const before = this.enc;
    this.enc = this.enclosed(this.cells);
    const fresh = this.cells.map((_, j) => j).filter((j) => this.enc[j] && !before[j]);
    if (fresh.length) {
      this.courts++;
      this.events.push({ e: 'court', cells: fresh, bonus: fresh.length * RULE.court + RULE.ring, first: this.courts === 1 });
    }
    this.tray.splice(slot, 1);
    this.turn++;
    this.points = this.total();
    if (this.points >= this.target) {
      this.state = 'clear';
      this.snap = null;
      this.events.push({ e: 'clear' });
      return true;
    }
    this.draw(slot, true);
    this.settle();
    return true;
  }

  /** Sets aside pieces that fit nowhere; ends the island when nothing is left to place. */
  private settle(): void {
    let guard = 60;
    while (this.state === 'play' && this.tray.length && !this.canPlay() && guard-- > 0) {
      if (!this.deck.length) { this.lose('stuck'); return; }
      const p = this.tray.shift()!;
      this.turn++;
      this.events.push({ e: 'discard', piece: p });
      this.draw(0, true);
    }
    if (this.state === 'play' && !this.tray.length) this.lose('deck');
  }

  private draw(slot: number, announce: boolean): void {
    const c = this.deck.shift();
    if (c === undefined) return;
    const at = Math.min(slot, this.tray.length);
    this.tray.splice(at, 0, c);
    if (announce) this.events.push({ e: 'draw', piece: c, slot: at });
  }

  private lose(why: 'deck' | 'stuck'): void {
    this.state = 'lose';
    this.why = why;
    this.snap = null;
    this.events.push({ e: 'lose', why });
  }

  // ---------------------------------------------------------------- undo

  private snapshot(): Snapshot {
    return { cells: this.cells.map((k) => ({ ...k })), tray: [...this.tray], deck: [...this.deck], turn: this.turn, points: this.points, built: this.builtCount, courts: this.courts, enc: [...this.enc] };
  }

  /** True when the last placement can be taken back. */
  get canUndo(): boolean { return this.state === 'play' && this.snap !== null && this.undosLeft > 0; }

  /** The cell the last placement went on (for the view), or -1. */
  undo(): number {
    if (!this.canUndo || !this.snap) return -1;
    const s = this.snap;
    // the cell that changed: the newest built, or the one whose tower level or banner differs
    let at = -1;
    for (let j = 0; j < this.cells.length; j++) {
      const a = this.cells[j], b = s.cells[j];
      if (a.piece !== b.piece || a.level !== b.level || a.banner !== b.banner) { at = j; break; }
    }
    this.cells = s.cells;
    this.tray = s.tray;
    this.deck = s.deck;
    this.turn = s.turn;
    this.points = s.points;
    this.builtCount = s.built;
    this.courts = s.courts;
    this.enc = s.enc;
    this.snap = null;
    this.undosLeft--;
    this.events.push({ e: 'undo', i: at });
    return at;
  }

  private shuffle<T>(a: T[]): T[] {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /** Pieces not placed (tray and deck): the clear bonus. */
  get left(): number { return this.tray.length + this.deck.length; }

  /** Pieces of each kind still to come (tray and deck): the player sees the deck's make-up. */
  remaining(): Record<PieceId, number> {
    const out = { wall: 0, tower: 0, gate: 0, keep: 0, cottage: 0, bridge: 0, banner: 0 } as Record<PieceId, number>;
    for (const p of [...this.tray, ...this.deck]) out[p]++;
    return out;
  }

  /** Stars for a clear (1 to 3, by the pieces left over). */
  stars(): number {
    if (this.state !== 'clear') return 0;
    const [s2, s3] = ISLANDS[this.n - 1].stars;
    return this.left >= s3 ? 3 : this.left >= s2 ? 2 : 1;
  }
}
