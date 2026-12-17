// Crater Colony: the rules of one sector, pure (no Phaser, no three.js): the bot, the balance
// check and the play scene all drive this class.
//   - The crater floor is a square grid of cells (7×7 to 9×9): flat ground, boulders and craters
//     (blocked), crystal deposits and ice (bonus ground), the HQ pre-placed.
//   - The player holds three cards from the sector's supply deck. Playing a card builds its module on
//     an empty, buildable cell next to the base (one of the four cells sharing a side with any
//     module), or, for the rover, clears a boulder next to the base.
//   - A monorail station lets the NEXT module go up to four cells away in a straight line from it
//     (over boulders and craters, not over modules); the cells in between carry the track.
//   - A landing pad brings two more cards: a supply rocket lands and they go into the deck.
//   - The colony rating is the sum of every module's value (valueOf: each module scores by its
//     neighbours). Reaching the sector's target clears it at once; cards left over are a bonus.
//   - The sector is lost when the cards run out below the target, or when no card in the hand can
//     be played anywhere (no room to build).
//   - Meteor showers: after a set number of cards, empty cells near the base are marked; after
//     `fuse` more cards they become craters (only empty ground: nothing built is ever hit).
import { SECTORS, RULE, HAND_SIZE, targetOf, type CardId, type ModId, type Ground, type Tune } from './defs';

export const N4: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const N8: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export interface Cell {
  g: Ground;
  /** What stands on it. */
  mod: ModId | 'hq' | null;
  /** Monorail track runs over it (no building here). */
  rail: boolean;
  /** Meteor warning: cards left before the strike (0 = none). */
  warn: number;
  /** A monorail station whose link was built. */
  linked: boolean;
  /** Order of building (0 = HQ), for the view's pop-in and the bot. */
  built: number;
}

/** What the view and the scene react to (drained each play). */
export type ColonyEvent =
  | { e: 'build'; i: number; mod: ModId; via: number | null }
  | { e: 'rail'; from: number; to: number; cells: number[] }
  | { e: 'rover'; i: number }
  | { e: 'rocket'; i: number; cards: CardId[] }
  | { e: 'draw'; card: CardId; slot: number }
  | { e: 'warn'; cells: number[]; fuse: number }
  | { e: 'strike'; cells: number[] }
  | { e: 'clear' }
  | { e: 'lose'; why: 'deck' | 'room' };

export type ColonyState = 'play' | 'clear' | 'lose';

/** A small seeded random generator (mulberry32), so a run's deck can be replayed in tests. */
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

const GROUND: Record<string, Ground> = { '.': 'flat', H: 'flat', '#': 'rock', o: 'crater', '*': 'crystal', '~': 'ice' };

export interface Preview {
  /** The rating after the play. */
  total: number;
  /** The rating change. */
  gain: number;
  /** Every cell whose value changes (the new module's own value included, `own`). */
  deltas: { i: number; d: number }[];
  own: number;
  /** Cards the play adds to the deck (a landing pad). */
  cards: number;
}

export class Colony {
  readonly n: number;
  readonly size: number;
  readonly cells: Cell[];
  readonly hq: number;
  readonly target: number;
  hand: CardId[] = [];
  deck: CardId[] = [];
  /** Cards played so far. */
  turn = 0;
  rating = 0;
  state: ColonyState = 'play';
  why: 'deck' | 'room' | null = null;
  /** A monorail station waiting to reach out (the next module may go up to 4 cells away from it). */
  reach: number | null = null;
  /** Built monorail links: station, far module, the track cells between. */
  links: { from: number; to: number; cells: number[] }[] = [];
  events: ColonyEvent[] = [];
  private rnd: () => number;
  private builtCount = 0;

  constructor(n: number, readonly tune: Tune, seed = 1) {
    const def = SECTORS[n - 1];
    this.n = n;
    this.size = def.map.length;
    this.rnd = seeded(seed);
    this.cells = [];
    let hq = 0;
    def.map.forEach((row, r) => {
      if (row.length !== this.size) throw new Error(`sector ${n}: row ${r} is ${row.length} long`);
      [...row].forEach((ch, c) => {
        const g = GROUND[ch];
        if (!g) throw new Error(`sector ${n}: unknown cell "${ch}"`);
        if (ch === 'H') hq = r * this.size + c;
        this.cells.push({ g, mod: ch === 'H' ? 'hq' : null, rail: false, warn: 0, linked: false, built: 0 });
      });
    });
    this.hq = hq;
    this.target = targetOf(n, tune);
    // the deck: the sector's cards (Easy: a few more, spread like the deck) shuffled
    const cards: CardId[] = [];
    for (const [c, k] of Object.entries(def.deck) as [CardId, number][]) for (let i = 0; i < k; i++) cards.push(c);
    const extra = [...cards].sort((a, b) => a.localeCompare(b)).filter((c) => c !== 'rover');
    for (let i = 0; i < tune.extraCards; i++) cards.push(extra[Math.floor(this.rnd() * extra.length)]);
    this.deck = this.shuffle(cards);
    for (let i = 0; i < HAND_SIZE; i++) this.draw(i, false);
    this.rating = this.total();
  }

  // ---------------------------------------------------------------- the grid

  idx(c: number, r: number): number { return r * this.size + c; }
  col(i: number): number { return i % this.size; }
  row(i: number): number { return Math.floor(i / this.size); }
  inside(c: number, r: number): boolean { return c >= 0 && r >= 0 && c < this.size && r < this.size; }
  cell(c: number, r: number): Cell | null { return this.inside(c, r) ? this.cells[this.idx(c, r)] : null; }

  /** Empty ground a module can stand on. */
  buildable(i: number): boolean {
    const k = this.cells[i];
    return !k.mod && !k.rail && k.warn === 0 && (k.g === 'flat' || k.g === 'crystal' || k.g === 'ice');
  }

  /** Next to the base: a module on one of the four cells sharing a side. */
  touchesBase(i: number): boolean {
    const c = this.col(i), r = this.row(i);
    return N4.some(([dc, dr]) => !!this.cell(c + dc, r + dr)?.mod);
  }

  /** The cells of a monorail link from the waiting station to cell `i`, or null (not in reach). */
  railPath(i: number): number[] | null {
    if (this.reach === null) return null;
    const sc = this.col(this.reach), sr = this.row(this.reach), c = this.col(i), r = this.row(i);
    if (sc !== c && sr !== r) return null;
    const d = Math.abs(c - sc) + Math.abs(r - sr);
    if (d < 2 || d > RULE.rail.reach) return null;
    const dc = Math.sign(c - sc), dr = Math.sign(r - sr), path: number[] = [];
    for (let k = 1; k < d; k++) {
      const m = this.cells[this.idx(sc + dc * k, sr + dr * k)];
      if (m.mod || m.rail) return null;
      path.push(this.idx(sc + dc * k, sr + dr * k));
    }
    return path;
  }

  /** Can `card` be played on cell `i`? */
  legal(card: CardId, i: number): boolean {
    if (this.state !== 'play' || i < 0 || i >= this.cells.length) return false;
    const k = this.cells[i];
    if (card === 'rover') return k.g === 'rock' && !k.mod && !k.rail && this.touchesBase(i);
    if (!this.buildable(i)) return false;
    return this.touchesBase(i) || this.railPath(i) !== null;
  }

  legalCells(card: CardId): number[] {
    const out: number[] = [];
    for (let i = 0; i < this.cells.length; i++) if (this.legal(card, i)) out.push(i);
    return out;
  }

  /** True while some card in the hand can be played somewhere. */
  canPlay(): boolean { return this.hand.some((c) => this.legalCells(c).length > 0); }

  // ---------------------------------------------------------------- values

  /** What the module on cell `i` is worth now (0 for an empty cell). */
  valueOf(i: number, cells: Cell[] = this.cells): number {
    const k = cells[i];
    if (!k.mod) return 0;
    const c = this.col(i), r = this.row(i);
    const near = (m: ModId | 'hq') => N4.reduce((s, [dc, dr]) => s + (this.inside(c + dc, r + dr) && cells[this.idx(c + dc, r + dr)].mod === m ? 1 : 0), 0);
    const ground = (g: Ground) => N4.reduce((s, [dc, dr]) => s + (this.inside(c + dc, r + dr) && cells[this.idx(c + dc, r + dr)].g === g && !cells[this.idx(c + dc, r + dr)].mod ? 1 : 0), 0);
    switch (k.mod) {
      case 'hq': return RULE.hq;
      case 'hab': return RULE.hab.base + RULE.hab.green * near('green') + RULE.hab.hab * near('hab') + RULE.hab.drill * near('drill');
      case 'green': return RULE.green.base + RULE.green.hab * near('hab') + (k.g === 'ice' ? RULE.green.onIce : 0) + RULE.green.iceNear * ground('ice');
      case 'power': return RULE.power.base + RULE.power.perNeighbour * N4.reduce((s, [dc, dr]) => {
        const m = this.inside(c + dc, r + dr) ? cells[this.idx(c + dc, r + dr)].mod : null;
        return s + (m && m !== 'power' ? 1 : 0);
      }, 0);
      case 'drill': return RULE.drill.base + (k.g === 'crystal' ? RULE.drill.onCrystal : 0) + RULE.drill.crystalNear * ground('crystal');
      case 'lab': return RULE.lab.base + RULE.lab.hab * near('hab') + RULE.lab.dish * near('dish');
      case 'dish': {
        const kinds = new Set<string>();
        for (const [dc, dr] of N8) { const m = this.inside(c + dc, r + dr) ? cells[this.idx(c + dc, r + dr)].mod : null; if (m) kinds.add(m); }
        return RULE.dish.perType * kinds.size;
      }
      case 'pad': return RULE.pad.base + RULE.pad.drill * near('drill');
      case 'rail': return RULE.rail.base + (k.linked ? RULE.rail.linked : 0);
    }
    return 0;
  }

  total(cells: Cell[] = this.cells): number {
    let s = 0;
    for (let i = 0; i < cells.length; i++) s += this.valueOf(i, cells);
    return s;
  }

  /** What playing `card` on `i` would do to the rating (nothing changes). */
  preview(card: CardId, i: number): Preview | null {
    if (!this.legal(card, i)) return null;
    if (card === 'rover') return { total: this.rating, gain: 0, deltas: [], own: 0, cards: 0 };
    const cells = this.cells.map((k) => ({ ...k }));
    cells[i].mod = card;
    const path = this.railPath(i);
    if (path && this.reach !== null) { cells[this.reach].linked = true; for (const p of path) cells[p].rail = true; }
    const deltas: { i: number; d: number }[] = [];
    let total = 0, own = 0;
    for (let j = 0; j < cells.length; j++) {
      const v = this.valueOf(j, cells);
      total += v;
      const d = v - this.valueOf(j);
      if (j === i) own = v;
      else if (d !== 0) deltas.push({ i: j, d });
    }
    return { total, gain: total - this.rating, deltas, own, cards: card === 'pad' ? RULE.pad.cards : 0 };
  }

  // ---------------------------------------------------------------- playing a card

  /** Plays the hand's card `slot` on cell `i`. False (and nothing changes) when it is not legal. */
  play(slot: number, i: number): boolean {
    const card = this.hand[slot];
    if (card === undefined || !this.legal(card, i)) return false;
    const k = this.cells[i];
    if (card === 'rover') {
      k.g = 'flat';
      this.events.push({ e: 'rover', i });
    } else {
      // a placement in the waiting station's line, two or more cells out, builds the monorail link
      const path = this.railPath(i);
      const via = path ? this.reach : null;
      k.mod = card;
      k.built = ++this.builtCount;
      this.events.push({ e: 'build', i, mod: card, via });
      if (path && via !== null) {
        this.cells[via].linked = true;
        for (const p of path) this.cells[p].rail = true;
        this.links.push({ from: via, to: i, cells: path });
        this.events.push({ e: 'rail', from: via, to: i, cells: path });
      }
      this.reach = card === 'rail' ? i : null;
      if (card === 'pad') {
        const add: CardId[] = [];
        const pool = this.padPool();
        for (let n = 0; n < RULE.pad.cards; n++) add.push(pool[Math.floor(this.rnd() * pool.length)]);
        for (const a of add) this.deck.splice(Math.floor(this.rnd() * (this.deck.length + 1)), 0, a);
        this.events.push({ e: 'rocket', i, cards: add });
      }
    }
    this.hand.splice(slot, 1);
    this.turn++;
    this.rating = this.total();
    if (this.rating >= this.target) {
      this.state = 'clear';
      this.events.push({ e: 'clear' });
      return true;
    }
    this.draw(slot, true);
    this.meteors();
    if (!this.hand.length) this.lose('deck');
    else if (!this.canPlay()) this.lose('room');
    return true;
  }

  /** Cards a supply rocket brings: the sector's modules (no rover, no pad), weighted like its deck. */
  private padPool(): CardId[] {
    const out: CardId[] = [];
    for (const [c, k] of Object.entries(SECTORS[this.n - 1].deck) as [CardId, number][]) if (c !== 'rover' && c !== 'pad') for (let i = 0; i < k; i++) out.push(c);
    return out;
  }

  private draw(slot: number, announce: boolean): void {
    const c = this.deck.shift();
    if (c === undefined) return;
    this.hand.splice(Math.min(slot, this.hand.length), 0, c);
    if (announce) this.events.push({ e: 'draw', card: c, slot: Math.min(slot, this.hand.length - 1) });
  }

  private lose(why: 'deck' | 'room'): void {
    this.state = 'lose';
    this.why = why;
    this.events.push({ e: 'lose', why });
  }

  /** After each card: the fuses burn down, then a new shower may be announced. */
  private meteors(): void {
    const hit: number[] = [];
    this.cells.forEach((k, i) => {
      if (k.warn <= 0) return;
      k.warn--;
      if (k.warn === 0) { if (!k.mod && !k.rail) { k.g = 'crater'; hit.push(i); } }
    });
    if (hit.length) this.events.push({ e: 'strike', cells: hit });
    const shower = SECTORS[this.n - 1].meteors?.find((m) => m.turn === this.turn);
    if (!shower) return;
    const n = Math.max(1, shower.cells + this.tune.meteorCells);
    // empty ground within two cells of the base, never a cell already marked
    const near = (i: number) => {
      const c = this.col(i), r = this.row(i);
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) if (this.cell(c + dc, r + dr)?.mod) return true;
      return false;
    };
    let pool = this.cells.map((_, i) => i).filter((i) => this.buildable(i) && near(i) && !this.touchesBase(i));
    if (pool.length < n) pool = this.cells.map((_, i) => i).filter((i) => this.buildable(i) && near(i));
    const cells: number[] = [];
    pool = this.shuffle(pool);
    for (const i of pool.slice(0, n)) { this.cells[i].warn = this.tune.fuse; cells.push(i); }
    if (cells.length) this.events.push({ e: 'warn', cells, fuse: this.tune.fuse });
  }

  private shuffle<T>(a: T[]): T[] {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /** Cards not played (hand and deck): the clear bonus. */
  get left(): number { return this.hand.length + this.deck.length; }

  /** Stars for a clear (1 to 3, by the cards left over). */
  stars(): number {
    if (this.state !== 'clear') return 0;
    const [s2, s3] = SECTORS[this.n - 1].stars;
    return this.left >= s3 ? 3 : this.left >= s2 ? 2 : 1;
  }
}
