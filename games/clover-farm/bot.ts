// Clover Farm: the autopilot. It plays the farm through the same input a player gives (a direction,
// USE pressed or held, the dog) by simple priorities: fill what the orders want, keep the plots
// watered and the troughs full, chase visitors off, plant what is short. The balance check, the
// store art and the finale tests use it; `skill` slows its decisions down.
import { ANIMALS, CROPS, type CropId, type ItemId, type UpgradeId } from './defs';
import { FEED_TROUGH, WATER_TROUGH, WELL, SILO, MARKET, PASTURE, GATE, dist, inRect, type P2 } from './layout';
import { NO_INPUT, type Sim, type SimInput, type Target, type TargetKind } from './sim';

interface Goal { kind: TargetKind; i: number; x: number; z: number }

const GATE_OUT: P2 = { x: PASTURE.x0 - 1.4, z: (GATE.z0 + GATE.z1) / 2 };
const GATE_IN: P2 = { x: PASTURE.x0 + 1.4, z: (GATE.z0 + GATE.z1) / 2 };

export class Bot {
  private goal: Goal | null = null;
  private think = 0;
  private stuckT = 0;
  private last = { x: 0, z: 0 };
  private side = 0;

  constructor(private sim: Sim, private reaction = 0.35) {}

  update(dt: number): SimInput {
    const s = this.sim;
    if (s.phase !== 'day') return NO_INPUT;
    this.think -= dt;
    // a goal is kept until it is done or gone stale (a few seconds), so the farmer does not dither
    if (!this.goal || this.think <= -3 || !this.valid(this.goal)) {
      if (this.think <= 0 || !this.goal) { this.goal = this.plan(); this.think = this.reaction; }
    }
    const g = this.goal;
    const inp: SimInput = { ...NO_INPUT };
    // the dog goes for any visitor as soon as it can
    if (s.dogReady() && s.visitors.some((v) => v.state === 'in' || v.state === 'nibble')) inp.dog = true;
    if (!g) return inp;
    const p = s.player;
    const t = s.target();
    if (t && t.kind === g.kind && t.i === g.i && t.ok) {
      if (t.kind === 'plot' && t.act === 'plant') s.setSeed(this.bestSeed());
      if (t.act === 'collect') inp.use = true;
      else { inp.usePressed = true; this.goal = null; this.think = this.reaction; }
      return inp;
    }
    const to = this.waypoint(p, g);
    let mx = to.x - p.x, mz = to.z - p.z;
    const d = Math.hypot(mx, mz) || 1;
    mx /= d; mz /= d;
    // stuck on a corner: step sideways for a moment
    const moved = Math.hypot(p.x - this.last.x, p.z - this.last.z);
    this.last = { x: p.x, z: p.z };
    this.stuckT = moved < s.speed * dt * 0.2 && p.busy <= 0 ? this.stuckT + dt : 0;
    if (this.stuckT > 0.5) { this.side = 0.8; this.stuckT = 0; }
    if (this.side > 0) { this.side -= dt; [mx, mz] = [mx * 0.3 - mz, mz * 0.3 + mx]; }
    inp.mx = mx; inp.mz = mz;
    return inp;
  }

  /** Whether a goal still makes sense (the plot still wants work, the animal is still ready …). */
  private valid(g: Goal): boolean {
    const s = this.sim;
    if (g.kind === 'plot') { const pl = s.plots[g.i]; return pl.state === 'empty' || pl.state === 'wilted' || pl.state === 'ripe' || (pl.state === 'growing' && pl.water < 0.6 && s.water > 0); }
    if (g.kind === 'animal') { const a = s.animals[g.i]; if (!a?.ready) return false; g.x = a.x; g.z = a.z; return true; }
    if (g.i === -1) return s.visitors.some((v) => (v.state === 'in' || v.state === 'nibble') && Math.hypot(v.x - g.x, v.z - g.z) < 3);
    return true;
  }

  /** The next point on the way round the pasture's fence (through its gate or round a corner). */
  private waypoint(p: P2, g: P2): P2 {
    if (!blocked(p, g)) return g;
    // the shortest way over a few points round the fence (Dijkstra on a handful of nodes)
    const nodes: P2[] = [p, g, ...ROUTE];
    const n = nodes.length, best = new Array(n).fill(Infinity), prev = new Array(n).fill(-1), done = new Array(n).fill(false);
    best[0] = 0;
    for (;;) {
      let u = -1;
      for (let i = 0; i < n; i++) if (!done[i] && best[i] < Infinity && (u < 0 || best[i] < best[u])) u = i;
      if (u < 0 || u === 1) break;
      done[u] = true;
      for (let v = 0; v < n; v++) {
        if (done[v] || v === u || blocked(nodes[u], nodes[v])) continue;
        const d = best[u] + dist(nodes[u], nodes[v]);
        if (d < best[v]) { best[v] = d; prev[v] = u; }
      }
    }
    if (prev[1] < 0) return g;
    let k = 1;
    while (prev[k] !== 0) k = prev[k];
    return nodes[k];
  }

  /** What is short: order items not yet in the basket or growing. */
  private needs(): Map<ItemId, number> {
    const s = this.sim;
    const need = new Map<ItemId, number>();
    for (const o of s.orders) for (const l of o.lines) need.set(l.item, (need.get(l.item) ?? 0) + l.qty - l.got);
    for (const it of s.basket) need.set(it, (need.get(it) ?? 0) - 1);
    for (const pl of s.plots) if (pl.crop && (pl.state === 'growing' || pl.state === 'ripe')) need.set(pl.crop, (need.get(pl.crop) ?? 0) - 1);
    for (const a of s.animals) if (a.ready) need.set(ANIMALS[a.kind].product, (need.get(ANIMALS[a.kind].product) ?? 0) - 1);
    return need;
  }

  private bestSeed(): CropId {
    const s = this.sim, need = this.needs();
    const seeds = s.seeds();
    let best: CropId = seeds[Math.floor(s.rand() * Math.min(2, seeds.length))];
    let top = 0;
    for (const c of seeds) { const n = need.get(c) ?? 0; if (n > top || (n === top && n > 0 && CROPS[c].grow < CROPS[best].grow)) { top = n; best = c; } }
    return best;
  }

  /** Every useful job scored by its worth and urgency less the walk; the best wins. */
  private plan(): Goal | null {
    const s = this.sim, p = s.player;
    const room = s.basket.length < s.basketCap;
    const need = this.needs();
    const wantedNow = (it: ItemId) => s.orders.some((o) => o.lines.some((l) => l.item === it && l.got < l.qty));
    const jobs: { g: Goal; v: number }[] = [];
    const add = (kind: TargetKind, c: P2, v: number, i = 0) => jobs.push({ g: { kind, i, x: c.x, z: c.z }, v: v - dist(c, p) * 0.12 });
    const wanted = s.matches();
    const finishable = s.orders.some((o) => {
      const left = [...s.basket];
      return o.lines.every((l) => { let n = l.qty - l.got; for (let k = left.indexOf(l.item); n > 0 && k >= 0; k = left.indexOf(l.item)) { left.splice(k, 1); n--; } return n <= 0; });
    });
    if (wanted) add('market', MARKET, finishable ? 11 : s.orders.some((o) => o.time < 16) ? 9 : !room ? 8 : 2);
    else if (!room) add('market', MARKET, 6);
    for (const v of s.visitors) if ((v.state === 'in' || v.state === 'nibble') && !s.dogReady()) add('market', v, 7.5, -1);
    for (const q of s.plots) {
      if (q.state === 'ripe' && room) add('plot', q, wantedNow(q.crop!) ? 8 : 5, q.i);
      else if (q.state === 'growing' && q.water < 0.4) { if (s.water > 0) add('plot', q, 6.5 + (q.wait / s.tune.wiltDry) * 4, q.i); }
      else if (q.state === 'empty') add('plot', q, 4.5 + (s.seeds().some((c) => (need.get(c) ?? 0) > 0) ? 1 : 0), q.i);
      else if (q.state === 'wilted') add('plot', q, 3.5, q.i);
    }
    if (s.water <= 1 && s.plots.some((q) => q.state === 'growing')) add('well', WELL, 6.5);
    else if (s.water < s.canCap) add('well', WELL, 1.5);
    s.animals.forEach((a, i) => { if (a.ready && a.age > 3 && room) add('animal', a, wantedNow(ANIMALS[a.kind].product) ? 8.5 : (need.get(ANIMALS[a.kind].product) ?? 0) > -2 ? 5 : 2.5, i); });
    if (s.feed < 0.4) add(s.hay ? 'feed' : 'silo', s.hay ? FEED_TROUGH : SILO, 6.5 + (0.4 - s.feed) * 8);
    else if (s.hay) add('feed', FEED_TROUGH, s.feed < 0.9 ? 5 : -9);
    if (s.trough < 0.4 && s.water > 0) add('water', WATER_TROUGH, 6.5 + (0.4 - s.trough) * 8);
    jobs.sort((x, y) => y.v - x.v);
    return jobs[0]?.g ?? null;
  }

  /** Between days: buys what helps most, cheapest first, keeping a little for the next day. */
  shop(): UpgradeId[] {
    const s = this.sim;
    const order: UpgradeId[] = ['plots', 'can', 'sprinkler', 'basket', 'cow', 'boots', 'grow', 'sheep', 'pig', 'alpaca'];
    const bought: UpgradeId[] = [];
    for (let pass = 0; pass < 3; pass++) {
      for (const id of order) {
        if (!s.shopList().includes(id)) continue;
        const c = s.upgradeCost(id);
        if (c !== null && c <= s.coins && s.buy(id)) bought.push(id);
      }
    }
    return bought;
  }
}

/** The pasture's fence lines (the gate left open). */
const FENCE: [P2, P2][] = [
  [{ x: PASTURE.x0, z: PASTURE.z0 }, { x: PASTURE.x1, z: PASTURE.z0 }],
  [{ x: PASTURE.x0, z: PASTURE.z1 }, { x: PASTURE.x1, z: PASTURE.z1 }],
  [{ x: PASTURE.x1, z: PASTURE.z0 }, { x: PASTURE.x1, z: PASTURE.z1 }],
  [{ x: PASTURE.x0, z: PASTURE.z0 }, { x: PASTURE.x0, z: GATE.z0 + 0.4 }],
  [{ x: PASTURE.x0, z: GATE.z1 - 0.4 }, { x: PASTURE.x0, z: PASTURE.z1 }],
];
/** Points to walk round it: the gate's two sides and the four corners, a little outside. */
const ROUTE: P2[] = [GATE_OUT, GATE_IN,
  { x: PASTURE.x0 - 1.3, z: PASTURE.z0 - 1.3 }, { x: PASTURE.x0 - 1.3, z: PASTURE.z1 + 1.3 },
  { x: PASTURE.x1 + 1.3, z: PASTURE.z0 - 1.3 }, { x: PASTURE.x1 + 1.3, z: PASTURE.z1 + 1.3 }];

function cross(a: P2, b: P2, c: P2, d: P2): boolean {
  const o = (p: P2, q: P2, r: P2) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}

/** Whether walking straight from a to b runs into the fence (its posts given a farmer's width). */
function blocked(a: P2, b: P2): boolean {
  for (const [c, d] of FENCE) {
    // the line grown by the farmer's width at both ends
    const len = dist(c, d), ux = (d.x - c.x) / len, uz = (d.z - c.z) / len, m = 0.5;
    if (cross(a, b, { x: c.x - ux * m, z: c.z - uz * m }, { x: d.x + ux * m, z: d.z + uz * m })) return true;
  }
  return false;
}

/** Plays a whole season headless (balance check; tests): returns the run's numbers. */
export function playSeason(sim: Sim, reaction = 0.35, shop = true): { score: number; day: number; won: boolean; stars: number; hearts: number; days: string[] } {
  const bot = new Bot(sim, reaction);
  const days: string[] = [];
  while (sim.phase !== 'over') {
    sim.startDay();
    for (let k = 0; k < 20000 && sim.phase === 'day'; k++) sim.update(1 / 30, bot.update(1 / 30));
    sim.events.length = 0;
    const st = sim.stats;
    days.push(`d${sim.day} +${st.earned} filled ${st.filled} missed ${st.missed} shooed ${st.shooed} hearts ${sim.hearts} coins ${sim.coins}`);
    if (sim.phase === 'closed' && shop) days[days.length - 1] += ' bought ' + bot.shop().join(',');
  }
  return { score: sim.score, day: sim.day, won: sim.won, stars: sim.stars(), hearts: sim.hearts, days };
}

export type { Target };
