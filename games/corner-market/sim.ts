// Corner Market: the rules, a fixed-step simulation with no drawing in it, shared by the play
// scene, the autopilot (bot.ts), the menu's backdrop and the balance check (balance.ts).
//   - The shop is a grid of cells (defs.ts). The player walks freely and bumps into the displays,
//     the carts, the till and the walls; shoppers and the helper follow grid paths.
//   - Work happens by standing in the right spot: at a cart you take boxes of its good (up to what
//     you can carry; boxes of another good go back first), at a display of the same good you put
//     them on it, behind the till you scan the first shopper's basket, on a spill you wipe it.
//   - Shoppers come in through the door at set times, take each good on their list from its
//     display (waiting at an empty one), queue at the till (or the self-checkout) and pay, with a
//     tip for the patience they have left. Waiting drains patience; at zero they leave sad.
//   - The day is done when the last shopper of the day has left.
import {
  type Product, type DayDef, type Tune, type Upgrades, type Cell,
  GRID_W, GRID_D, STATION, DISPLAY, DISPLAY_SIZE, DISPLAY_SHIFT, DECOR, REGISTER, CASHIER, REG_QUEUE, SELF, SELF_QUEUE, DOOR, OUTSIDE, HELPER_HOME, TOYS,
  PRICE, PRODUCTS, STEP, PICK_TIME, PUT_TIME, SWAP_TIME, CLEAN_TIME, TAKE_TIME, REACH, WALK, DASH, SHOPPER_SPEED,
  SHOES, CARRY, SCAN, SHELF_CAP, SELF_SCAN, HELPER, TOYS_PATIENCE, TIP, STAR2, STAR3,
  stationSpot, displaySpot, cx, cz,
} from './defs';

export type SimEvent =
  | { k: 'arrive'; id: number }
  | { k: 'take'; id: number; p: Product }
  | { k: 'want'; id: number; p: Product }
  | { k: 'queue'; id: number }
  | { k: 'scan'; id: number; left: number; self: boolean }
  | { k: 'pay'; id: number; amount: number; tip: number; vip: boolean; self: boolean }
  | { k: 'sad'; id: number }
  | { k: 'impatient'; id: number }
  | { k: 'gone'; id: number }
  | { k: 'pick'; p: Product; who: 'player' | 'helper' }
  | { k: 'swap'; p: Product }
  | { k: 'stock'; p: Product; who: 'player' | 'helper' }
  | { k: 'full' }
  | { k: 'dash' }
  | { k: 'spill'; id: number }
  | { k: 'slip'; id: number }
  | { k: 'clean'; id: number; bonus: number }
  | { k: 'closing' }
  | { k: 'done' };

export type ShopperState = 'enter' | 'walk' | 'take' | 'wait' | 'toQueue' | 'queue' | 'scan' | 'happy' | 'slip' | 'sad' | 'leave' | 'out' | 'gone';

export interface Shopper {
  id: number;
  /** Which of the shopper looks (view.ts) this one wears. */
  look: number;
  vip: boolean;
  list: Product[];
  /** Goods in the basket so far (and how many of them the till has scanned). */
  got: Product[];
  scanned: number;
  state: ShopperState;
  /** The state to go back to after a slip. */
  resume: ShopperState;
  x: number;
  z: number;
  face: number;
  path: { x: number; z: number }[];
  patience: number;
  /** Seconds in the current state. */
  t: number;
  queue: 'reg' | 'self' | null;
  warned: boolean;
  /** Moving this step (for the walk clip). */
  moving: boolean;
  /** A small sideways offset so shoppers at one spot don't stand inside each other. */
  side: number;
  slipped: Set<number>;
}

export interface Worker {
  x: number;
  z: number;
  face: number;
  carry: Product | null;
  n: number;
  /** What it is doing this step, for the view. */
  act: 'idle' | 'walk' | 'pick' | 'stock' | 'scan' | 'clean';
  moving: boolean;
}

export interface Helper extends Worker {
  path: { x: number; z: number }[];
  task: { kind: 'fetch' | 'fill'; p: Product } | null;
  timer: number;
  speed: number;
  cap: number;
}

export interface Spill { id: number; x: number; z: number; clean: number }

export interface SimInput { mx: number; mz: number; dash: boolean }

/** A seeded random source (the day's arrivals and lists are the same for a given seed). */
export function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const key = (x: number, z: number): number => z * GRID_W + x;

export class Sim {
  readonly products: Product[];
  readonly stock = new Map<Product, number>();
  readonly cap: number;
  readonly blocked = new Set<number>();
  /** The real footprint of a blocked cell's thing when it is smaller than the cell (x0, z0, x1, z1). */
  private readonly boxes = new Map<number, [number, number, number, number]>();
  readonly player: Worker & { dashT: number; dashCd: number; timer: number; zone: string; fullSaid: boolean };
  helper: Helper | null = null;
  shoppers: Shopper[] = [];
  spills: Spill[] = [];
  regQ: number[] = [];
  selfQ: number[] = [];
  events: SimEvent[] = [];
  input: SimInput = { mx: 0, mz: 0, dash: false };
  time = 0;
  state: 'open' | 'closing' | 'done' = 'open';
  /** The day's takings, the most it could have taken, and who was served / left sad. */
  money = 0;
  potential = 0;
  served = 0;
  sad = 0;
  tips = 0;
  readonly total: number;
  readonly hasSelf: boolean;
  readonly hasToys: boolean;
  private arrivals: { t: number; list: Product[]; vip: boolean; look: number }[] = [];
  private next = 0;
  private nextId = 1;
  private spillT: number;
  private rnd: () => number;
  private regScan = 0;
  private selfScan = 0;
  private dashHeld = false;
  private readonly speed: number;
  private readonly carryCap: number;
  private readonly scanTime: number;
  private readonly selfTime: number;
  private readonly patienceBudget: number;

  constructor(readonly day: DayDef, readonly tune: Tune, readonly up: Upgrades, seed = 1) {
    this.rnd = mulberry(seed * 7919 + 17);
    this.products = day.products.slice();
    this.cap = SHELF_CAP[up.shelves];
    this.speed = WALK * SHOES[up.shoes];
    this.carryCap = CARRY[up.cart];
    this.scanTime = SCAN[up.scanner];
    this.selfTime = SELF_SCAN[up.selfcheck];
    this.hasSelf = up.selfcheck > 0;
    this.hasToys = up.toys > 0;
    this.patienceBudget = tune.patience * TOYS_PATIENCE[up.toys];
    for (const p of PRODUCTS) this.stock.set(p, this.products.includes(p) ? Math.ceil(this.cap * 0.5) : 0);
    // what stands in the way
    // every cart stands on the back wall; only the goods on sale today have a display on the floor
    // (a display or a piece of decor smaller than its cell stops the player at its own edge)
    for (const p of PRODUCTS) this.block(STATION[p]);
    for (const p of this.products) this.block(DISPLAY[p], DISPLAY_SIZE[p], DISPLAY_SHIFT);
    for (const d of DECOR) this.block(d.cell, d.size);
    this.block(REGISTER);
    if (this.hasSelf) this.block(SELF, [0.59, 0.94]);
    if (this.hasToys) this.block(TOYS, [0.49, 0.47]);
    this.player = { x: cx(CASHIER) + 0.6, z: cz(CASHIER) - 1.2, face: Math.PI, carry: null, n: 0, act: 'idle', moving: false, dashT: 0, dashCd: 0, timer: 0, zone: '', fullSaid: false };
    const h = HELPER[up.helper];
    if (h) this.helper = { x: cx(HELPER_HOME), z: cz(HELPER_HOME), face: Math.PI, carry: null, n: 0, act: 'idle', moving: false, path: [], task: null, timer: 0, speed: h.speed, cap: h.carry };
    this.spillT = day.spills ? day.spills * 0.6 : Infinity;
    this.total = day.customers;
    this.plan();
  }

  /** A blocked cell; with `size` only that box in its middle stops the player (shoppers keep to whole cells). */
  private block(c: Cell, size?: [number, number], dz = 0): void {
    const k = key(c.x, c.z);
    this.blocked.add(k);
    if (size) this.boxes.set(k, [cx(c) - size[0] / 2, cz(c) + dz - size[1] / 2, cx(c) + size[0] / 2, cz(c) + dz + size[1] / 2]);
  }
  isBlocked(x: number, z: number): boolean { return x < 0 || z < 0 || x >= GRID_W || z >= GRID_D || this.blocked.has(key(x, z)); }

  /** The day's arrivals: spread over the opening hours, twice as thick in the busy spans. */
  private plan(): void {
    const d = this.day, n = d.customers;
    // weight each moment of the day: 1 normally, 2 in a rush; place arrivals at even steps of the weight
    const weight = (f: number) => (d.rush.some(([a, b]) => f >= a && f < b) ? 2 : 1);
    const N = 400, cum: number[] = [0];
    for (let i = 0; i < N; i++) cum.push(cum[i] + weight((i + 0.5) / N));
    const tot = cum[N];
    const start = 2.5, span = Math.max(10, d.length * this.tune.gap - start - 4);
    for (let k = 0; k < n; k++) {
      const target = ((k + 0.2 + this.rnd() * 0.6) / n) * tot;
      let i = 0;
      while (i < N && cum[i + 1] < target) i++;
      const f = (i + (target - cum[i]) / Math.max(1e-6, cum[i + 1] - cum[i])) / N;
      const count = d.items[0] + Math.floor(this.rnd() * (d.items[1] - d.items[0] + 1));
      const pool = this.products.slice();
      const list: Product[] = [];
      // the first shoppers of the first day want only what is on the shelves already
      for (let j = 0; j < count && pool.length; j++) list.push(pool.splice(Math.floor(this.rnd() * pool.length), 1)[0]);
      // visit the displays in a sensible order: back row first, then the front row
      list.sort((a, b) => DISPLAY[a].z - DISPLAY[b].z || DISPLAY[a].x - DISPLAY[b].x);
      const vip = this.rnd() < d.vip;
      const look = Math.floor(this.rnd() * 1000);
      this.arrivals.push({ t: start + f * span, list, vip, look });
      this.potential += list.reduce((s, p) => s + PRICE[p], 0) * (vip ? 2 : 1) * (1 + TIP);
    }
    this.arrivals.sort((a, b) => a.t - b.t);
  }

  /** Opening hours as a share of the day (for the clock chip). */
  get dayShare(): number { return Math.min(1, this.time / (this.day.length * this.tune.gap)); }
  get carryCapacity(): number { return this.carryCap; }
  get remaining(): number { return this.total - this.served - this.sad; }
  /** Stars for the day so far (a finished day). */
  stars(): number {
    const r = this.potential > 0 ? this.money / this.potential : 1;
    if (r >= STAR3 && this.sad === 0) return 3;
    if (r >= STAR2) return 2;
    return 1;
  }

  /** The first day's guided tasks: the shop clock stands still (no arrivals, no spills, no closing). */
  hold = false;
  /** Shoppers keep all their patience (the guided first shopper). */
  calm = false;

  /** Ends the hold: the clock runs again and the next shopper comes in about a second from now. */
  release(): void {
    if (!this.hold) return;
    this.hold = false;
    const next = this.arrivals[this.next];
    if (next && next.t > this.time + 1) {
      const d = next.t - (this.time + 1);
      for (let i = this.next; i < this.arrivals.length; i++) this.arrivals[i].t -= d;
    }
  }

  step(): void {
    const dt = STEP;
    if (!this.hold) this.time += dt;
    if (this.state === 'done') return;
    // arrivals
    while (!this.hold && this.next < this.arrivals.length && this.arrivals[this.next].t <= this.time) this.spawn(this.arrivals[this.next++]);
    if (this.state === 'open' && this.next >= this.arrivals.length && this.time >= this.day.length * this.tune.gap) {
      this.state = 'closing';
      this.events.push({ k: 'closing' });
    }
    // spills
    if (this.day.spills && !this.hold) {
      this.spillT -= dt;
      if (this.spillT <= 0) { this.spillT = this.day.spills * (0.8 + this.rnd() * 0.4); this.makeSpill(); }
    }
    this.movePlayer(dt);
    this.work(dt);
    if (this.helper) this.runHelper(this.helper, dt);
    for (const s of this.shoppers) this.runShopper(s, dt);
    this.tills(dt);
    this.shoppers = this.shoppers.filter((s) => s.state !== 'gone');
    if (this.next >= this.arrivals.length && this.shoppers.length === 0 && this.state !== 'open') {
      this.state = 'done';
      this.events.push({ k: 'done' });
    }
  }

  // ---------------------------------------------------------------- the player

  private movePlayer(dt: number): void {
    const p = this.player;
    let mx = this.input.mx, mz = this.input.mz;
    const m = Math.hypot(mx, mz);
    if (m > 1) { mx /= m; mz /= m; }
    if (this.input.dash && !this.dashHeld && p.dashCd <= 0 && m > 0.2) {
      p.dashT = DASH.time; p.dashCd = DASH.cool;
      this.events.push({ k: 'dash' });
    }
    this.dashHeld = this.input.dash;
    p.dashT = Math.max(0, p.dashT - dt);
    p.dashCd = Math.max(0, p.dashCd - dt);
    const sp = this.speed * (p.dashT > 0 ? DASH.speed : 1) * (p.n > 0 ? 0.94 : 1);
    p.moving = m > 0.12;
    if (p.moving) {
      p.face = Math.atan2(mx, mz);
      this.slide(p, mx * sp * dt, mz * sp * dt, 0.24);
    }
  }

  /** Moves a body by (dx, dz), sliding along walls and anything that stands in the way. */
  private slide(b: { x: number; z: number }, dx: number, dz: number, r: number): void {
    const free = (x: number, z: number) => {
      if (x < r || x > GRID_W - r) return false;
      if (z < r) return false;
      if (z > GRID_D - r) {
        // the door's opening in the front wall
        if (!(x > DOOR.x + r && x < DOOR.x + 1 - r) || z > GRID_D + 0.6) return false;
      }
      for (const [ox, oz] of [[-r, -r], [r, -r], [-r, r], [r, r], [0, -r], [0, r], [-r, 0], [r, 0]]) {
        const gx = Math.floor(x + ox * 0.95), gz = Math.floor(z + oz * 0.95);
        if (gz >= GRID_D) continue;
        const k = key(gx, gz);
        if (!this.blocked.has(k)) continue;
        const b = this.boxes.get(k);
        if (!b) return false;
        // the body (a circle of radius r) against the thing's box
        const nx = Math.max(b[0], Math.min(x, b[2])), nz = Math.max(b[1], Math.min(z, b[3]));
        if ((x - nx) ** 2 + (z - nz) ** 2 < r * r * 0.9) return false;
      }
      return true;
    };
    if (free(b.x + dx, b.z + dz)) { b.x += dx; b.z += dz; return; }
    if (free(b.x + dx, b.z)) { b.x += dx; return; }
    if (free(b.x, b.z + dz)) { b.z += dz; }
  }

  /** What the player is standing on: a cart, a display, the till or a spill. */
  zoneOf(x: number, z: number): { kind: 'cart' | 'shelf' | 'till' | 'spill' | ''; p?: Product; spill?: Spill } {
    const near = (c: Cell, d = REACH) => Math.hypot(x - cx(c), z - cz(c)) < d;
    for (const s of this.spills) if (Math.hypot(x - s.x, z - s.z) < 0.42) return { kind: 'spill', spill: s };
    if (near(CASHIER, 0.7)) return { kind: 'till' };
    for (const p of this.products) {
      if (near(stationSpot(p))) return { kind: 'cart', p };
      if (near(displaySpot(p))) return { kind: 'shelf', p };
    }
    return { kind: '' };
  }

  private work(dt: number): void {
    const p = this.player;
    const z = this.zoneOf(p.x, p.z);
    const zone = z.kind + (z.p ?? '') + (z.spill?.id ?? '');
    if (zone !== p.zone) { p.zone = zone; p.timer = 0; p.fullSaid = false; }
    p.act = p.moving ? 'walk' : 'idle';
    if (z.kind === 'cart' && z.p) {
      if (p.carry && p.carry !== z.p && p.n > 0) {
        // boxes of another good are swapped only when the player stops here (walking past keeps them)
        if (p.moving) { p.timer = 0; return; }
        p.timer += dt; p.act = 'pick';
        if (p.timer >= SWAP_TIME) { p.timer = 0; p.carry = z.p; p.n = 0; this.events.push({ k: 'swap', p: z.p }); }
      } else if (p.n < this.carryCap) {
        p.timer += dt; p.act = 'pick';
        if (p.timer >= PICK_TIME) { p.timer -= PICK_TIME; p.carry = z.p; p.n++; this.events.push({ k: 'pick', p: z.p, who: 'player' }); }
      } else if (!p.fullSaid) { p.fullSaid = true; this.events.push({ k: 'full' }); }
    } else if (z.kind === 'shelf' && z.p && p.carry === z.p && p.n > 0 && this.stock.get(z.p)! < this.cap) {
      p.timer += dt; p.act = 'stock';
      if (p.timer >= PUT_TIME) {
        p.timer -= PUT_TIME; p.n--; this.stock.set(z.p, this.stock.get(z.p)! + 1);
        this.events.push({ k: 'stock', p: z.p, who: 'player' });
        if (p.n === 0) p.carry = null;
      }
    } else if (z.kind === 'till') {
      if (this.frontReady('reg')) p.act = 'scan';
    } else if (z.kind === 'spill' && z.spill) {
      p.timer += dt; p.act = 'clean';
      z.spill.clean = Math.min(1, p.timer / CLEAN_TIME);
      if (p.timer >= CLEAN_TIME) {
        this.spills = this.spills.filter((s) => s !== z.spill);
        this.money += 3;
        this.events.push({ k: 'clean', id: z.spill.id, bonus: 3 });
        p.timer = 0;
      }
    }
    if (z.kind !== 'spill') for (const s of this.spills) s.clean = 0;
  }

  /** The player is behind the till. */
  get atTill(): boolean { return Math.hypot(this.player.x - cx(CASHIER), this.player.z - cz(CASHIER)) < 0.7; }

  // ---------------------------------------------------------------- the tills

  private frontReady(q: 'reg' | 'self'): Shopper | null {
    const id = (q === 'reg' ? this.regQ : this.selfQ)[0];
    const s = this.shoppers.find((o) => o.id === id);
    return s && (s.state === 'queue' || s.state === 'scan') && s.path.length === 0 ? s : null;
  }

  private tills(dt: number): void {
    const f = this.frontReady('reg');
    if (f && this.atTill) {
      f.state = 'scan';
      this.regScan += dt;
      if (this.regScan >= this.scanTime) { this.regScan -= this.scanTime; this.scanOne(f, false); }
    } else {
      this.regScan = 0;
      if (f && f.state === 'scan') f.state = 'queue';
    }
    const g = this.hasSelf ? this.frontReady('self') : null;
    if (g) {
      g.state = 'scan';
      this.selfScan += dt;
      if (this.selfScan >= this.selfTime) { this.selfScan -= this.selfTime; this.scanOne(g, true); }
    } else this.selfScan = 0;
  }

  private scanOne(s: Shopper, self: boolean): void {
    s.scanned++;
    this.events.push({ k: 'scan', id: s.id, left: s.got.length - s.scanned, self });
    if (s.scanned < s.got.length) return;
    const base = s.got.reduce((a, p) => a + PRICE[p], 0) * (s.vip ? 2 : 1);
    const tip = Math.round(base * TIP * Math.max(0, s.patience));
    this.money += base + tip;
    this.tips += tip;
    this.served++;
    this.events.push({ k: 'pay', id: s.id, amount: base, tip, vip: s.vip, self });
    this.unqueue(s);
    s.state = 'happy';
    s.t = 0;
  }

  private unqueue(s: Shopper): void {
    if (s.queue === 'reg') this.regQ = this.regQ.filter((i) => i !== s.id);
    if (s.queue === 'self') this.selfQ = this.selfQ.filter((i) => i !== s.id);
    s.queue = null;
    // everyone behind steps up
    this.regQ.forEach((id, k) => this.toSlot(id, REG_QUEUE[Math.min(k, REG_QUEUE.length - 1)], k));
    this.selfQ.forEach((id, k) => this.toSlot(id, SELF_QUEUE[Math.min(k, SELF_QUEUE.length - 1)], k));
  }

  private toSlot(id: number, c: Cell, k: number): void {
    const s = this.shoppers.find((o) => o.id === id);
    if (!s || (s.state !== 'queue' && s.state !== 'toQueue' && s.state !== 'scan')) return;
    const over = Math.max(0, k - (s.queue === 'reg' ? REG_QUEUE.length : SELF_QUEUE.length) + 1);
    s.path = this.route(s.x, s.z, c, s.queue === 'reg' ? { dx: over * 0.4, dz: 0 } : { dx: 0, dz: -over * 0.4 });
    if (s.path.length === 1 && Math.hypot(s.path[0].x - s.x, s.path[0].z - s.z) < 0.05) s.path = [];
    if (s.path.length && s.state === 'queue') s.state = 'toQueue';
  }

  // ---------------------------------------------------------------- shoppers

  private spawn(a: { list: Product[]; vip: boolean; look: number }): void {
    const id = this.nextId++;
    const s: Shopper = {
      id, look: a.look, vip: a.vip, list: a.list, got: [], scanned: 0, state: 'enter', resume: 'walk',
      x: id % 2 ? OUTSIDE.x + 5 : OUTSIDE.x - 6, z: OUTSIDE.z + 0.3, face: id % 2 ? -Math.PI / 2 : Math.PI / 2,
      path: [{ x: OUTSIDE.x, z: OUTSIDE.z }, { x: cx(DOOR), z: cz(DOOR) }], patience: 1, t: 0, queue: null,
      warned: false, moving: false, side: ((id % 3) - 1) * 0.2, slipped: new Set(),
    };
    this.shoppers.push(s);
    this.events.push({ k: 'arrive', id });
  }

  private runShopper(s: Shopper, dt: number): void {
    s.t += dt;
    const budget = this.patienceBudget * (s.vip ? 0.72 : 1);
    const before = s.patience;
    if (this.calm) { /* the guided first shopper waits as long as it takes */ }
    else if (s.state === 'wait') s.patience -= dt / budget;
    else if (s.state === 'queue' || s.state === 'toQueue') s.patience -= (dt / budget) * 0.75;
    if (s.patience < 0.35 && before >= 0.35 && !s.warned) { s.warned = true; this.events.push({ k: 'impatient', id: s.id }); }
    if (s.patience <= 0 && s.state !== 'sad' && s.state !== 'leave' && s.state !== 'out' && s.state !== 'scan' && s.state !== 'happy') {
      s.patience = 0;
      s.state = 'sad';
      s.t = 0;
      s.path = [];
      this.sad++;
      this.unqueue(s);
      this.events.push({ k: 'sad', id: s.id });
      return;
    }
    s.moving = false;
    switch (s.state) {
      case 'enter':
        if (this.follow(s, dt)) this.nextGood(s);
        break;
      case 'walk':
        this.slipCheck(s);
        if (this.follow(s, dt)) { s.state = 'take'; s.t = 0; s.face = Math.PI; }
        break;
      case 'take': {
        const p = s.list[s.got.length];
        if (this.stock.get(p)! <= 0) { s.state = 'wait'; s.t = 0; this.events.push({ k: 'want', id: s.id, p }); break; }
        if (s.t >= TAKE_TIME) {
          this.stock.set(p, this.stock.get(p)! - 1);
          s.got.push(p);
          this.events.push({ k: 'take', id: s.id, p });
          this.nextGood(s);
        }
        break;
      }
      case 'wait': {
        const p = s.list[s.got.length];
        if (this.stock.get(p)! > 0) { s.state = 'take'; s.t = TAKE_TIME * 0.4; }
        break;
      }
      case 'toQueue':
        this.slipCheck(s);
        if (this.follow(s, dt)) { s.state = 'queue'; s.face = s.queue === 'reg' ? -Math.PI / 2 : -Math.PI / 2; if (s.queue === 'self' && this.selfQ[0] === s.id) s.face = Math.PI / 2; }
        break;
      case 'queue':
        if (s.path.length) s.state = 'toQueue';
        break;
      case 'scan':
        if (s.path.length) this.follow(s, dt);
        break;
      case 'happy':
        if (s.t >= 0.75) this.leave(s);
        break;
      case 'slip':
        if (s.t >= 1.0) { s.state = s.resume; s.t = 0; }
        break;
      case 'sad':
        if (s.t >= 1.1) this.leave(s);
        break;
      case 'leave':
        this.slipCheck(s);
        if (this.follow(s, dt)) { s.state = 'out'; s.path = [{ x: OUTSIDE.x, z: OUTSIDE.z }, { x: s.id % 2 ? OUTSIDE.x - 6 : OUTSIDE.x + 5, z: OUTSIDE.z + 0.3 }]; }
        break;
      case 'out':
        if (this.follow(s, dt)) { s.state = 'gone'; this.events.push({ k: 'gone', id: s.id }); }
        break;
    }
  }

  private nextGood(s: Shopper): void {
    s.t = 0;
    if (s.got.length < s.list.length) {
      const c = displaySpot(s.list[s.got.length]);
      s.path = this.route(s.x, s.z, c, { dx: s.side, dz: 0 });
      s.state = 'walk';
      return;
    }
    // to the checkout: the self-checkout when it has room and the till's queue is longer
    let q: 'reg' | 'self' = 'reg';
    if (this.hasSelf && this.selfQ.length < SELF_QUEUE.length && this.selfQ.length < this.regQ.length) q = 'self';
    s.queue = q;
    const arr = q === 'reg' ? this.regQ : this.selfQ;
    arr.push(s.id);
    const k = arr.length - 1;
    s.state = 'toQueue';
    this.events.push({ k: 'queue', id: s.id });
    this.toSlot(s.id, (q === 'reg' ? REG_QUEUE : SELF_QUEUE)[Math.min(k, (q === 'reg' ? REG_QUEUE : SELF_QUEUE).length - 1)], k);
  }

  private leave(s: Shopper): void {
    s.state = 'leave';
    s.t = 0;
    s.path = this.route(s.x, s.z, DOOR, { dx: 0, dz: 0 });
  }

  private slipCheck(s: Shopper): void {
    for (const sp of this.spills) {
      if (s.slipped.has(sp.id) || Math.hypot(s.x - sp.x, s.z - sp.z) > 0.33) continue;
      s.slipped.add(sp.id);
      s.resume = s.state;
      s.state = 'slip';
      s.t = 0;
      s.patience = Math.max(0.02, s.patience - 0.14);
      this.events.push({ k: 'slip', id: s.id });
      return;
    }
  }

  /** Walks along the path; true once at its end. */
  private follow(b: { x: number; z: number; face: number; path: { x: number; z: number }[]; moving: boolean }, dt: number, speed = SHOPPER_SPEED): boolean {
    let left = speed * dt;
    while (b.path.length && left > 0) {
      const w = b.path[0];
      const dx = w.x - b.x, dz = w.z - b.z, d = Math.hypot(dx, dz);
      if (d < 1e-4) { b.path.shift(); continue; }
      b.face = Math.atan2(dx, dz);
      b.moving = true;
      if (d <= left) { b.x = w.x; b.z = w.z; left -= d; b.path.shift(); }
      else { b.x += (dx / d) * left; b.z += (dz / d) * left; left = 0; }
    }
    return b.path.length === 0;
  }

  // ---------------------------------------------------------------- the helper (an upgrade): restocks on its own

  private runHelper(h: Helper, dt: number): void {
    h.moving = false;
    h.act = 'idle';
    if (!h.task) {
      const p = this.neediest(h.carry);
      if (p) {
        h.task = h.carry === p && h.n > 0 ? { kind: 'fill', p } : { kind: 'fetch', p };
        h.path = this.route(h.x, h.z, h.task.kind === 'fill' ? displaySpot(p) : stationSpot(p), { dx: 0.18, dz: 0 });
        h.timer = 0;
      } else if (Math.hypot(h.x - cx(HELPER_HOME), h.z - cz(HELPER_HOME)) > 0.1 && !h.path.length) {
        h.path = this.route(h.x, h.z, HELPER_HOME, { dx: 0, dz: 0 });
      }
    }
    if (h.path.length) { this.follow(h, dt, h.speed); h.act = 'walk'; return; }
    if (!h.task) return;
    const p = h.task.p;
    h.timer += dt;
    if (h.task.kind === 'fetch') {
      h.act = 'pick'; h.face = Math.PI;
      if (h.carry !== p) { h.carry = p; h.n = 0; }
      if (h.timer >= PICK_TIME * 1.3) {
        h.timer = 0; h.n++;
        this.events.push({ k: 'pick', p, who: 'helper' });
        if (h.n >= h.cap) { h.task = { kind: 'fill', p }; h.path = this.route(h.x, h.z, displaySpot(p), { dx: 0.18, dz: 0 }); }
      }
    } else {
      h.act = 'stock'; h.face = Math.PI;
      if (h.n <= 0 || this.stock.get(p)! >= this.cap) { h.task = null; if (h.n <= 0) h.carry = null; return; }
      if (h.timer >= PUT_TIME * 1.3) {
        h.timer = 0; h.n--; this.stock.set(p, this.stock.get(p)! + 1);
        this.events.push({ k: 'stock', p, who: 'helper' });
        if (h.n <= 0) { h.carry = null; h.task = null; }
      }
    }
  }

  /** The good that most needs restocking (shoppers waiting for it first, then the emptiest), or null. */
  neediest(carry: Product | null = null, skip: Product | null = null): Product | null {
    let best: Product | null = null, score = -1;
    for (const p of this.products) {
      if (p === skip) continue;
      const st = this.stock.get(p)!;
      const waiting = this.shoppers.filter((s) => s.state === 'wait' && s.list[s.got.length] === p).length;
      const wanted = this.shoppers.filter((s) => (s.state === 'walk' || s.state === 'enter' || s.state === 'take') && s.list.slice(s.got.length).includes(p)).length;
      if (st >= this.cap) continue;
      const v = waiting * 10 + Math.max(0, wanted - st) * 4 + (1 - st / this.cap) * 3 + (carry === p ? 1.5 : 0);
      if (st > this.cap * 0.6 && waiting === 0 && wanted <= st) continue;
      if (v > score) { score = v; best = p; }
    }
    return best;
  }

  // ---------------------------------------------------------------- spills

  private makeSpill(): void {
    if (this.spills.length >= 2) return;
    // a lane cell nobody works in: not a spot, not a queue cell, not under the player
    const spots = new Set<number>();
    for (const p of PRODUCTS) { const a = stationSpot(p), b = displaySpot(p); spots.add(key(a.x, a.z)); spots.add(key(b.x, b.z)); }
    for (const c of [...REG_QUEUE, ...SELF_QUEUE, CASHIER, DOOR, HELPER_HOME]) spots.add(key(c.x, c.z));
    const cells: Cell[] = [];
    for (let z = 1; z < GRID_D - 1; z++) for (let x = 0; x < GRID_W; x++) {
      if (this.isBlocked(x, z) || spots.has(key(x, z))) continue;
      if (Math.hypot(x + 0.5 - this.player.x, z + 0.5 - this.player.z) < 1.5) continue;
      if (this.spills.some((s) => Math.floor(s.x) === x && Math.floor(s.z) === z)) continue;
      cells.push({ x, z });
    }
    if (!cells.length) return;
    const c = cells[Math.floor(this.rnd() * cells.length)];
    const sp: Spill = { id: this.nextId++, x: c.x + 0.5, z: c.z + 0.5, clean: 0 };
    this.spills.push(sp);
    this.events.push({ k: 'spill', id: sp.id });
  }

  // ---------------------------------------------------------------- paths (A* over the cells, then straightened)

  route(x: number, z: number, to: Cell, off: { dx: number; dz: number }): { x: number; z: number }[] {
    const sx = Math.max(0, Math.min(GRID_W - 1, Math.floor(x))), sz = Math.max(0, Math.min(GRID_D - 1, Math.floor(z)));
    const goal = key(to.x, to.z);
    const start = key(sx, sz);
    const end = { x: cx(to) + off.dx, z: cz(to) + off.dz };
    if (start === goal) return [end];
    const g = new Map<number, number>([[start, 0]]);
    const from = new Map<number, number>();
    const open: number[] = [start];
    const h = (k: number) => Math.hypot((k % GRID_W) - to.x, Math.floor(k / GRID_W) - to.z);
    const f = new Map<number, number>([[start, h(start)]]);
    const done = new Set<number>();
    while (open.length) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (f.get(open[i])! < f.get(open[bi])!) bi = i;
      const cur = open.splice(bi, 1)[0];
      if (cur === goal) break;
      done.add(cur);
      const ux = cur % GRID_W, uz = Math.floor(cur / GRID_W);
      for (const [ddx, ddz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = ux + ddx, nz = uz + ddz, nk = key(nx, nz);
        if (nx < 0 || nz < 0 || nx >= GRID_W || nz >= GRID_D || done.has(nk)) continue;
        if (nk !== goal && this.blocked.has(nk)) continue;
        if (ddx && ddz && (this.blocked.has(key(ux + ddx, uz)) || this.blocked.has(key(ux, uz + ddz)))) continue;
        const ng = g.get(cur)! + (ddx && ddz ? 1.414 : 1);
        if (ng < (g.get(nk) ?? Infinity)) {
          g.set(nk, ng); from.set(nk, cur); f.set(nk, ng + h(nk));
          if (!open.includes(nk)) open.push(nk);
        }
      }
    }
    const cells: { x: number; z: number }[] = [];
    let k: number | undefined = goal;
    if (!from.has(goal)) return [end];
    while (k !== undefined && k !== start) { cells.unshift({ x: (k % GRID_W) + 0.5, z: Math.floor(k / GRID_W) + 0.5 }); k = from.get(k); }
    cells[cells.length - 1] = end;
    // straighten: skip waypoints the walker can see past
    const out: { x: number; z: number }[] = [];
    let ax = x, az = z, i = 0;
    while (i < cells.length) {
      let j = cells.length - 1;
      while (j > i && !this.clear(ax, az, cells[j].x, cells[j].z)) j--;
      out.push(cells[j]);
      ax = cells[j].x; az = cells[j].z;
      i = j + 1;
    }
    return out;
  }

  private clear(ax: number, az: number, bx: number, bz: number): boolean {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.12);
    for (let i = 1; i < n; i++) {
      const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      for (const [ox, oz] of [[0.2, 0.2], [-0.2, 0.2], [0.2, -0.2], [-0.2, -0.2]]) {
        const gx = Math.floor(x + ox), gz = Math.floor(z + oz);
        if (gz >= GRID_D || gz < 0 || gx < 0 || gx >= GRID_W) continue;
        if (this.blocked.has(key(gx, gz))) return false;
      }
    }
    return true;
  }
}
