// Firefly Isle: the autopilot. It finds its way over the cells (walking, hopping up steps, climbing,
// dropping down, swimming) and drives the walker with the same input a player gives. The menu's
// backdrop, the headless check (check.ts) and the store art use it.
import { C, MOVE, N, STONE_COST, TREE_COST, ci, clamp, cx, wrapPi } from './defs';
import { DIRS, type World } from './world';
import { idle, type Input, type Sim } from './sim';

/** The way between cells: seconds to walk, hop, climb, drop or swim from one to the next. */
export class Nav {
  /** How high a wall the walker can climb in one go. */
  climb = 8.2;
  constructor(readonly w: World) {}

  cost(a: number, b: number, dir: number): number {
    const w = this.w, ai = a % N, aj = (a / N) | 0, bi = b % N, bj = (b / N) | 0, [dx, dz] = DIRS[dir];
    const ex = cx(ai) + dx * C * 0.5, ez = cx(aj) + dz * C * 0.5;
    const pa = w.plane(ai, aj, ex, ez), pb = w.plane(bi, bj, ex, ez), rise = pb - pa;
    let c = C / MOVE.run;
    if (w.lv[b] === 0) { const d = w.coastDist(cx(bi), cx(bj)); if (d < -34) return Infinity; if (d < -4) c = C / 3; }
    if (w.pool[b]) c = C / 2.4;
    if (rise > MOVE.step) { if (rise <= MOVE.mantle) c += 0.45; else if (rise <= this.climb) c += rise / 2 + 1.5; else return Infinity; } else if (rise < -12) return Infinity; else if (rise < -2) c += 0.4 + Math.sqrt(-rise) * 0.25;
    if (!w.onPath[b]) c += 0.12;
    return c;
  }

  /** Seconds from a cell to every other, and the way back. */
  flood(from: number, stop = -1): { t: Float32Array; prev: Int32Array } {
    const t = new Float32Array(N * N).fill(Infinity), prev = new Int32Array(N * N).fill(-1), heap: [number, number][] = [];
    const push = (f: number, s: number): void => { let c = heap.push([f, s]) - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
    const pop = (): [number, number] => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = c * 2 + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
    t[from] = 0; push(0, from);
    while (heap.length) {
      const [f, s] = pop();
      if (f > t[s] + 1e-5) continue;
      if (s === stop) break;
      const i = s % N, j = (s / N) | 0;
      for (let d = 0; d < 4; d++) {
        const ni = i + DIRS[d][0], nj = j + DIRS[d][1];
        if (ni < 1 || nj < 1 || ni >= N - 1 || nj >= N - 1) continue;
        const n = nj * N + ni, c = f + this.cost(s, n, d);
        if (c < t[n]) { t[n] = c; prev[n] = s; push(c, n); }
      }
    }
    return { t, prev };
  }

  way(from: number, to: number): number[] {
    const { prev } = this.flood(from, to), out: number[] = [];
    for (let s = to; s >= 0; s = prev[s]) { out.push(s); if (s === from) return out.reverse(); }
    return [];
  }
}

export const cellOf = (x: number, z: number): number => clamp(ci(z), 0, N - 1) * N + clamp(ci(x), 0, N - 1);

/** Walks the walker to places, one after another. */
export class Bot {
  path: number[] = [];
  private goal: { x: number; y: number; z: number } | null = null;
  private stuck = 0; private lastX = 0; private lastZ = 0; private lastY = 0; private side = 0; private sideT = 0; private wait = 0; private tries = 0;
  constructor(readonly sim: Sim, readonly nav: Nav) {}

  go(x: number, y: number, z: number): void {
    this.goal = { x, y, z };
    this.path = this.nav.way(cellOf(this.sim.x, this.sim.z), cellOf(x, z));
    this.stuck = 0; this.tries = 0;
  }
  get lost(): boolean { return this.tries > 14; }
  get arrived(): boolean { const g = this.goal, s = this.sim; return !g || Math.hypot(g.x - s.x, g.z - s.z) < 1.2; }

  /** The input that takes the walker along; `reach`: how near the goal is near enough. */
  drive(dt: number, sprint = false): Input {
    const s = this.sim, out = idle(), g = this.goal;
    if (!g) return out;
    if (s.mode === 'vault') return out;
    const here = cellOf(s.x, s.z), at = this.path.indexOf(here);
    if (at >= 0) this.path.splice(0, at + 1);
    let tx = g.x, tz = g.z;
    if (this.path.length > 1 || (this.path.length === 1 && Math.hypot(g.x - s.x, g.z - s.z) > 5)) {
      const n = this.path[0], n2 = this.path[1];
      tx = cx(n % N); tz = cx((n / N) | 0);
      // cut corners a little on level ground
      if (n2 !== undefined && s.mode === 'ground') { const mx = cx(n2 % N), mz = cx((n2 / N) | 0), w = this.nav.w; if (w.lv[n2] === w.lv[here] && w.lv[n] === w.lv[here] && w.lv[cellOf(mx, s.z)] === w.lv[here] && w.lv[cellOf(s.x, mz)] === w.lv[here]) { tx = (tx + mx) / 2; tz = (tz + mz) / 2; } }
    }
    let dx = tx - s.x, dz = tz - s.z;
    const d = Math.hypot(dx, dz) || 1;
    dx /= d; dz /= d;
    if (s.mode === 'climb') { out.x = -s.wall.nx; out.z = -s.wall.nz; this.stuck = 0; this.lastY = s.y; return out; }
    // get the breath back at the foot of a climb
    if (this.wait > 0) { this.wait -= dt; if (s.stamina >= s.maxStamina - 1) this.wait = 0; else return out; }
    const moved = Math.hypot(s.x - this.lastX, s.z - this.lastZ) + Math.abs(s.y - this.lastY);
    if (moved > 0.9) { this.lastX = s.x; this.lastZ = s.z; this.lastY = s.y; this.stuck = 0; } else this.stuck += dt;
    if (this.stuck > 0.9 && this.sideT <= 0) { this.side = this.side > 0 ? -1 : 1; this.sideT = 0.35 + (this.tries % 4) * 0.25; this.tries++; this.stuck = 0.3; if (s.stamina < 70) this.wait = 2; if (this.tries % 5 === 4) this.path = this.nav.way(here, cellOf(g.x, g.z)); }
    if (this.sideT > 0) { this.sideT -= dt; const a = Math.atan2(dx, dz) + this.side * 1.35; out.x = Math.sin(a); out.z = Math.cos(a); if (this.tries % 3 === 2 && s.mode === 'ground') out.jump = out.jumpHeld = true; return out; }
    // round the trees
    const w = this.nav.w;
    for (const [ax, az] of [[s.x, s.z], [s.x + dx * 1.6, s.z + dz * 1.6]]) for (const n of w.near(ax, az)) {
      const p = w.pillars[n];
      if (p.y1 < s.y + 0.6 || Math.hypot(p.x - g.x, p.z - g.z) < p.r + 1.2) continue;
      const qx = p.x - s.x, qz = p.z - s.z, f = qx * dx + qz * dz, l = qx * dz - qz * dx;
      if (f > 0 && f < 2.6 && Math.abs(l) < p.r + 0.75) { const a = Math.atan2(dx, dz) + (l > 0 ? -1 : 1) * 0.85; dx = Math.sin(a); dz = Math.cos(a); break; }
    }
    out.x = dx; out.z = dz;
    out.sprint = sprint && s.stamina > 45;
    if (s.mode === 'air' && s.leaf && s.vy < -9 && s.y - w.ground(s.x, s.z) > 4) out.jump = true;
    if (s.mode === 'glide') { const a = Math.atan2(dx, dz); if (Math.abs(wrapPi(a - s.yaw)) > 1.6 && d < 4) out.use = true; }
    return out;
  }
}

/** Plays the whole island: fireflies to the nearest dark lantern until all six burn, then the Great Tree. */
export class Player {
  readonly bot: Bot; readonly nav: Nav;
  target = ''; log: string[] = [];
  private skip = new Set<string>(); private t = 0; private act: (() => boolean) | null = null; private jumpT = 0; private boat = 0;
  constructor(readonly sim: Sim) { this.nav = new Nav(sim.isle.world); this.bot = new Bot(sim, this.nav); }

  private choose(): void {
    const s = this.sim, is = s.isle, { t } = this.nav.flood(cellOf(s.x, s.z));
    const time = (p: { x: number; z: number }): number => t[cellOf(p.x, p.z)];
    const flies = is.flies.filter((f) => !s.flies.has(f.id) && !this.skip.has('f' + f.id)).map((f) => ({ f, c: time(f) })).filter((o) => o.c < 400).sort((a, b) => a.c - b.c);
    const stones = is.stones.map((p, n) => ({ p, n, c: n === 1 ? time(is.canoes[0]) + 20 : time(p) })).filter((o) => !s.stones.has(o.n) && !this.skip.has('s' + o.n)).sort((a, b) => a.c - b.c);
    const need = stones.length ? STONE_COST : TREE_COST;
    const st = stones[0], fl = flies[0];
    if (s.carried >= need && (st ? s.carried >= Math.min(9, need + 3) || !fl || st.c < fl.c * 2.5 : true)) {
      if (!st) { this.goTo('tree', { x: is.tree.x + 3, y: is.tree.y, z: is.tree.z + 3 }, () => this.press()); return; }
      if (st.n === 1) { this.row(); return; }
      this.goTo('s' + st.n, { x: st.p.x + 1.5, y: st.p.y, z: st.p.z + 1.5 }, () => this.press()); return;
    }
    if (!fl) { this.target = ''; return; }
    this.goTo('f' + fl.f.id, fl.f, () => { if (!s.flies.has(fl.f.id)) { this.jumpT = 0.5; } return s.flies.has(fl.f.id); });
  }
  private pressed = 0;
  private press(): boolean { this.pressed = 1; return true; }
  private goTo(id: string, p: { x: number; y: number; z: number }, act: () => boolean): void { this.target = id; this.t = 0; this.act = act; this.bot.go(p.x, p.y, p.z); }
  private row(): void { const b = this.sim.boats[0]; this.boat = 1; this.goTo('boat', { x: b.x + 1, y: 0, z: b.z }, () => this.press()); }

  step(dt: number): Input {
    const s = this.sim;
    this.t += dt;
    if (this.pressed > 0) { this.pressed = 0; this.target = ''; const i = idle(); i.use = true; return i; }
    if (this.boat > 0 && s.mode === 'canoe') {
      const q = this.boat === 1 ? s.isle.stones[1] : s.isle.canoes[0], i = idle(), dx = q.x - s.x, dz = q.z - s.z, l = Math.hypot(dx, dz) || 1;
      i.x = dx / l; i.z = dz / l;
      if ((this.boat === 1 && s.speed < 1.7 && l < 30 && this.t > 4) || (this.boat === 2 && l < 5)) { i.x = i.z = 0; i.use = true; if (this.boat === 1) this.boat = 2; else this.boat = 0; this.target = ''; this.t = 0; }
      return i;
    }
    if (this.boat === 2 && s.mode === 'vault') return idle();
    if (this.boat === 2 && s.stones.has(1)) { if (this.target !== 'back') { const b = s.boats[0]; this.goTo('back', { x: b.x, y: 0, z: b.z }, () => this.press()); } if (s.prompt?.kind === 'board') { const i = idle(); i.use = true; return i; } } else if (this.boat === 2) {
      if (this.target !== 'isle') { const p = s.isle.stones[1]; this.goTo('isle', { x: p.x + 1.5, y: p.y, z: p.z }, () => this.press()); }
      if (s.prompt?.kind === 'light') { const i = idle(); i.use = true; return i; }
    } else if (!this.target) this.choose();
    if (this.boat === 1 && s.prompt?.kind === 'board') { const i = idle(); i.use = true; this.t = 0; return i; }
    if (this.target.startsWith('f') && s.flies.has(Number(this.target.slice(1)))) { this.target = ''; return idle(); }
    if (this.t > 75 || this.bot.lost) { this.log.push(`${this.target} given up at ${ci(s.x)},${ci(s.z)} ${s.mode} after ${this.t.toFixed(0)}`); this.skip.add(this.target); this.target = ''; return idle(); }
    if (this.bot.arrived && this.act) { if (this.act()) { this.target = ''; } }
    const i = this.bot.drive(dt, true);
    if (this.jumpT > 0) { this.jumpT -= dt; if (s.mode === 'ground') i.jump = true; i.jumpHeld = true; }
    return i;
  }
}
