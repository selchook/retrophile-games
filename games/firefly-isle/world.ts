// Firefly Isle: the island itself, made once from a fixed seed (every run plays the same island).
// Pure data, no three.js: levels, ramps, the river and the paths, the water and what grows where.
//   - Six regions lie round Lantern Peak in the middle: Sunny Meadow (south), Palm Coast (south-west),
//     Amber Wood (north-west), Pine Heights (north), Red Canyon (north-east), Mushroom Marsh (south-east).
//   - Every cell stands on a half-level (2 m each). Level 0 is the beach and the sea bed, whose height
//     follows the distance to the shore. A ramp cell rises one half-level along its direction.
//   - Paths are found over the terrain between the places (places.ts) and then graded: the level changes
//     by one half-level at a time and always on a straight ramp, so every path can simply be walked.
//   - A wall one half-level high is hopped up; a higher one stops the walker. High ground no path leads to
//     gets a flight of ledges, each one hop above the last (hewSteps), and a pit gets a way out.
//   - The check (check.ts) walks, hops, swims and glides over it to prove every place can be reached.
import { C, HALF, HL, MOVE, N, V, REGION_ID, ci, clamp, cx, lerp, rand, smooth, wrapPi, type Region } from './defs';

const idx = (i: number, j: number): number => j * N + i;
const inside = (i: number, j: number): boolean => i >= 0 && j >= 0 && i < N && j < N;
const vid = (a: number, b: number): number => b * V + a;
/** The paths' taste (see route). */
let wander: (x: number, y: number) => number = () => 0.5;
/** Ramp directions: rising towards +x, +z, -x, -z. */
export const DIRS: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/** Smooth value noise in 0..1. */
function noise2(seed: number): (x: number, y: number) => number {
  const h = (x: number, y: number): number => {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  return (x, y) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return lerp(lerp(h(x0, y0), h(x0 + 1, y0), u), lerp(h(x0, y0 + 1), h(x0 + 1, y0 + 1), u), v);
  };
}

/** The peak's middle, in cells. */
export const PEAK: [number, number] = [56, 53];
/** Middle bearing of each region round the peak, degrees (0 east, 90 south). */
const BEARING: [Region, number][] = [['meadow', 92], ['palms', 152], ['amber', 213], ['pines', 272], ['canyon', 332], ['marsh', 30]];

export interface Islet { x: number; z: number; r: number }
/** Little islands off the coast (metres). */
export const ISLETS: Islet[] = [
  { x: -196, z: 96, r: 17 }, { x: -168, z: 150, r: 11 }, { x: -206, z: 40, r: 10 },
  { x: 60, z: 206, r: 10 }, { x: 196, z: 122, r: 13 }, { x: 204, z: -96, r: 9 }, { x: -120, z: -196, r: 9 },
];

/** A flat place set into the terrain before the paths are laid: cells (i, j), radius in cells, level. */
export interface Pad { i: number; j: number; r: number; lv?: number; soft?: number }
/** A rock that stands up out of the land: cells across, half-levels above the ground at its middle. */
export interface Tor { i: number; j: number; r: number; up: number }
/** A round pond, r cells wide each way, at its lowest cell's level. */
export interface Pool { i: number; j: number; r: number }

export interface Prop { kind: string; x: number; y: number; z: number; rot: number; s: number; region: number; big: boolean }
/** Something solid: a round pillar from y0 to y1 (its top can be stood on when `stand`). */
export interface Pillar { x: number; z: number; r: number; y0: number; y1: number; stand: boolean; bounce?: boolean; prick?: boolean }
/** A flat deck (a bridge, a jetty): stood on from above, walked under when there is room. */
export interface Deck { x: number; z: number; hw: number; hd: number; y: number; thick: number }

export class World {
  readonly lv = new Int8Array(N * N);
  readonly region = new Uint8Array(N * N);
  readonly ramp = new Int8Array(N * N).fill(-1);
  /** The water's height over a cell, or -99. */
  readonly water = new Float32Array(N * N).fill(-99);
  /** Metres below the level's plane carved at each vertex (paths, rivers, pools) and little bumps. */
  readonly carve = new Float32Array(V * V);
  /** Metres to the shore at each vertex: positive on land. */
  readonly coast = new Float32Array(V * V);
  /** Metres to the middle of the nearest path / river, capped at 20. */
  readonly path = new Float32Array(V * V).fill(20);
  readonly river = new Float32Array(V * V).fill(20);
  /** Cells a path runs through. */
  readonly onPath = new Uint8Array(N * N);
  readonly riverCell = new Uint8Array(N * N);
  readonly pool = new Uint8Array(N * N);
  readonly props: Prop[] = [];
  readonly pillars: Pillar[] = [];
  readonly decks: Deck[] = [];
  /** Waterfalls: the lip's middle, the direction the water falls, the heights. */
  readonly falls: { x: number; z: number; dir: number; y1: number; y0: number }[] = [];
  /** The river's run, in world metres, spring first. */
  readonly runs: [number, number][][] = [];
  readonly paths: [number, number][][] = [];
  /** Flights of ledges up to high ground, from the foot to the top. */
  readonly stairs: [number, number][][] = [];
  private buckets = new Map<number, number[]>();

  constructor(readonly seed = 7) {}

  // ---------------------------------------------------------------- reading the ground

  level(i: number, j: number): number { return inside(i, j) ? this.lv[idx(i, j)] : 0; }
  regionAt(x: number, z: number): number { const i = ci(x), j = ci(z); return inside(i, j) ? this.region[idx(i, j)] : 0; }

  private bil(f: Float32Array, x: number, z: number): number {
    const gx = clamp(x + HALF, 0, V - 1.001), gz = clamp(z + HALF, 0, V - 1.001), a = Math.floor(gx), b = Math.floor(gz), u = gx - a, v = gz - b;
    return lerp(lerp(f[vid(a, b)], f[vid(a + 1, b)], u), lerp(f[vid(a, b + 1)], f[vid(a + 1, b + 1)], u), v);
  }

  /** The height of cell (i, j)'s plane (its level, beach or ramp, nothing carved) at (x, z), which may lie on its edge. */
  plane(i: number, j: number, x: number, z: number): number {
    if (!inside(i, j)) return -5;
    const k = idx(i, j), L = this.lv[k];
    let y = L * HL;
    if (L === 0) y += shoreProfile(this.bil(this.coast, x, z));
    const r = this.ramp[k];
    if (r >= 0) {
      const [dx, dz] = DIRS[r];
      y += HL * clamp(((x - cx(i)) * dx + (z - cx(j)) * dz) / C + 0.5, 0, 1);
    }
    return y;
  }
  /** The ground's height as cell (i, j) has it. */
  cellGround(i: number, j: number, x: number, z: number): number { return this.plane(i, j, x, z) + this.bil(this.carve, x, z); }
  ground(x: number, z: number): number { return this.cellGround(ci(x), ci(z), x, z); }
  /** The water's height at a point, or -99: the sea is at 0. */
  waterAt(x: number, z: number): number {
    const i = ci(x), j = ci(z);
    if (!inside(i, j)) return 0;
    const k = idx(i, j);
    if (this.water[k] > -90) return this.water[k];
    return this.lv[k] === 0 ? 0 : -99;
  }
  pathDist(x: number, z: number): number { return this.bil(this.path, x, z); }
  riverDist(x: number, z: number): number { return this.bil(this.river, x, z); }
  coastDist(x: number, z: number): number { return this.bil(this.coast, x, z); }

  // ---------------------------------------------------------------- solid things

  addPillar(p: Pillar): void {
    const n = this.pillars.push(p) - 1;
    const i0 = ci(p.x - p.r - 0.5), i1 = ci(p.x + p.r + 0.5), j0 = ci(p.z - p.r - 0.5), j1 = ci(p.z + p.r + 0.5);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * 1000 + i; let b = this.buckets.get(k); if (!b) this.buckets.set(k, (b = [])); b.push(n); }
  }
  /** Pillars in the cell of a point. */
  near(x: number, z: number): number[] { return this.buckets.get(ci(z) * 1000 + ci(x)) ?? NONE; }

  // ---------------------------------------------------------------- making it

  /** The terrain: shape, regions, levels; then pads, rivers, paths; then the carving. */
  build(pads: Pad[], tors: Tor[], pools: Pool[], rivers: [number, number][][], routes: [number, number][][], flights: [[number, number], [number, number]][] = []): this {
    const n1 = noise2(this.seed), n2 = noise2(this.seed + 11), n3 = noise2(this.seed + 23), n4 = noise2(this.seed + 37);
    wander = noise2(this.seed + 53);
    // the shore
    const shore = (x: number, z: number): number => {
      const dx = x - cx(PEAK[0]), dz = z - cx(PEAK[1]), r = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
      const ca = Math.cos(a), sa = Math.sin(a);
      let R = 168 + (n1(ca * 2.1 + 9, sa * 2.1 + 5) - 0.5) * 44 + (n1(ca * 6 + 30, sa * 6 + 31) - 0.5) * 18;
      // a wide bay in the palms, a cape in the canyon
      R -= 26 * Math.exp(-((wrapPi(a - 2.72) / 0.2) ** 2));
      R += 12 * Math.exp(-((wrapPi(a + 0.35) / 0.25) ** 2));
      let d = R - r + (n2(x * 0.06, z * 0.06) - 0.5) * 7;
      for (const s of ISLETS) d = Math.max(d, s.r - Math.hypot(x - s.x, z - s.z) + (n2(x * 0.13, z * 0.13) - 0.5) * 4);
      return d;
    };
    for (let b = 0; b < V; b++) for (let a = 0; a < V; a++) this.coast[vid(a, b)] = shore(a - HALF, b - HALF);

    const E: Record<Region, (dc: number, i: number, j: number) => number> = {
      meadow: (d, i, j) => 0.75 + d * 0.1 + (n3(i * 0.1, j * 0.1) - 0.45) * 2.4,
      palms: (d, i, j) => 0.5 + d * 0.085 + (n3(i * 0.12, j * 0.12) - 0.5) * 2.2,
      amber: (d, i, j) => 1.6 + d * 0.13 + (n3(i * 0.11, j * 0.11) - 0.5) * 3.6,
      pines: (d, i, j) => 3.2 + d * 0.24 + (n3(i * 0.1, j * 0.1) - 0.5) * 5.4,
      canyon: (d, i, j) => 1.7 + d * 0.06 + (n3(i * 0.09, j * 0.09) - 0.5) * 1.2 + (n4(i * 0.15, j * 0.15) > 0.66 ? 4.2 : 0),
      marsh: (d, i, j) => 1.1 + d * 0.03 + (n3(i * 0.12, j * 0.12) - 0.5) * 1.1,
      peak: () => 0,
    };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = idx(i, j), x = cx(i), z = cx(j), dc = shore(x, z) / C;
      const dx = i - PEAK[0], dz = j - PEAK[1], rp = Math.hypot(dx, dz) + (n2(i * 0.14 + 50, j * 0.14) - 0.5) * 4;
      const a = Math.atan2(dz, dx) + (n1(i * 0.07 + 70, j * 0.07) - 0.5) * 0.5;
      // the two nearest regions, blended over a narrow border
      let best = 0, bd = 9, sd = 9, second = 0;
      BEARING.forEach(([, deg], q) => { const d = Math.abs(wrapPi(a - (deg * Math.PI) / 180)); if (d < bd) { sd = bd; second = best; bd = d; best = q; } else if (d < sd) { sd = d; second = q; } });
      const w = smooth(-0.16, 0.16, sd - bd) , ra = BEARING[best][0], rb = BEARING[second][0];
      const e = E[ra](dc, i, j) * w + E[rb](dc, i, j) * (1 - w);
      const mix = w > 0.5 ? e : (E[ra](dc, i, j) + E[rb](dc, i, j)) / 2;
      // the peak: broad terraces of two half-levels
      const pk = rp < 15.5 ? 19 - Math.floor(rp / 2.6) * 2.4 : -9;
      let L = Math.round(Math.max(mix, pk));
      this.region[k] = pk > mix - 0.5 && rp < 14 ? REGION_ID.peak : REGION_ID[ra];
      const islet = ISLETS.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + 14);
      const wild = ra === 'pines' || ra === 'canyon' ? 0.55 : ra === 'amber' ? 1.2 : 2.2;
      if (islet) { L = dc > 1.6 ? 1 : 0; this.region[k] = REGION_ID[ra]; } else if (dc < wild) L = 0;
      else L = Math.max(1, L);
      this.lv[k] = clamp(L, 0, 40);
    }
    this.tidy();
    for (const t of tors) {
      const L = Math.max(1, this.level(t.i, t.j)) + t.up;
      for (let j = t.j - 4; j <= t.j + 4; j++) for (let i = t.i - 4; i <= t.i + 4; i++) if (Math.hypot(i - t.i, j - t.j) + (n2(i * 0.5, j * 0.5) - 0.5) * 1.2 <= t.r && this.level(i, j) > 0) this.lv[idx(i, j)] = L;
    }
    for (const p of pads) { p.lv ??= Math.max(1, this.level(p.i, p.j)); this.pad(p); }
    for (const p of pools) this.layPool(p);
    for (const r of rivers) this.layRiver(r);
    for (const r of routes) this.layPath(r);
    for (const p of pads) if (!p.soft) this.pad(p, true);
    this.hewSteps(pads, idx(...routes[0][0]), flights);
    this.carveAll(n2);
    return this;
  }

  /** Takes lone cells and one-cell notches out of the terraces. */
  private tidy(): void {
    for (let pass = 0; pass < 3; pass++) {
      const src = this.lv.slice();
      for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
        const k = idx(i, j), L = src[k];
        if (L === 0) continue;
        const nb = [src[k - 1], src[k + 1], src[k - N], src[k + N]].filter((v) => v > 0), same = nb.filter((v) => v === L).length;
        if (same >= 2 || nb.length < 3) continue;
        nb.sort((p, q) => p - q);
        this.lv[k] = nb[nb.length >> 1];
      }
    }
  }

  /** A flat round place. With `soft` cells round it, the ground steps down to it. */
  private pad(p: Pad, keep = false): void {
    const R = Math.ceil(p.r + (p.soft ?? 0));
    for (let j = p.j - R; j <= p.j + R; j++) for (let i = p.i - R; i <= p.i + R; i++) {
      if (!inside(i, j)) continue;
      const d = Math.hypot(i - p.i, j - p.j), k = idx(i, j);
      if (d <= p.r + 0.2) { if (keep && (this.onPath[k] || this.riverCell[k])) continue; this.lv[k] = p.lv!; if (!keep) this.ramp[k] = -1; } else if (p.soft && d <= p.r + p.soft && this.lv[k] > 0) this.lv[k] = Math.round(lerp(p.lv!, this.lv[k], (d - p.r) / p.soft));
    }
  }

  private layPool(p: Pool): void {
    const cells: number[] = [], R = Math.ceil(p.r);
    let L = 99;
    for (let j = p.j - R; j <= p.j + R; j++) for (let i = p.i - R; i <= p.i + R; i++) {
      const k = idx(i, j);
      if (!inside(i, j) || Math.hypot(i - p.i, j - p.j) > p.r || this.lv[k] === 0) continue;
      cells.push(k);
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const v = this.level(i + a, j + b); if (v > 0) L = Math.min(L, v); }
    }
    for (const k of cells) { this.lv[k] = L; this.ramp[k] = -1; this.pool[k] = 1; this.water[k] = L * HL - 0.55; }
    // a flat shore round it, so nobody has to climb out
    for (const k of cells) for (const d of [-1, 1, -N, N, -N - 1, -N + 1, N - 1, N + 1]) if (!this.pool[k + d] && this.lv[k + d] > 0) this.lv[k + d] = L;
  }

  /** Cells along a polyline of cell points, 4-connected. */
  private trace(pts: [number, number][]): [number, number][] {
    const out: [number, number][] = [];
    const push = (i: number, j: number): void => { const l = out[out.length - 1]; if (!l || l[0] !== i || l[1] !== j) out.push([i, j]); };
    for (let q = 0; q < pts.length - 1; q++) {
      const [ax, ay] = pts[q], [bx, by] = pts[q + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 4));
      for (let s = 0; s <= n; s++) {
        const i = Math.round(lerp(ax, bx, s / n)), j = Math.round(lerp(ay, by, s / n)), l = out[out.length - 1];
        if (l && l[0] !== i && l[1] !== j) push(i, l[1]);
        push(i, j);
      }
    }
    return out;
  }

  /** A river from its spring to the sea: its bed never rises, and drops over falls. */
  private layRiver(pts: [number, number][]): void {
    const cells = this.trace(pts);
    let L = 99;
    const run: [number, number][] = [];
    for (const [i, j] of cells) {
      if (!inside(i, j)) continue;
      const k = idx(i, j);
      if (this.lv[k] === 0) { run.push([cx(i), cx(j)]); if (this.coast[vid(i * C + 2, j * C + 2)] < -3) break; L = 0; continue; }
      if (L === 0) L = 1;
      let low = this.lv[k];
      for (const [dx, dz] of DIRS) if (inside(i + dx, j + dz) && this.lv[idx(i + dx, j + dz)] > 0) low = Math.min(low, this.lv[idx(i + dx, j + dz)]);
      L = Math.min(L, low);
      this.lv[k] = L; this.ramp[k] = -1; this.riverCell[k] = 1;
      this.water[k] = L * HL - 0.55;
      run.push([cx(i), cx(j)]);
    }
    this.runs.push(run);
  }

  /** A path between two or more places, found over the terrain and graded into ramps. */
  private layPath(pts: [number, number][]): void {
    let whole: [number, number][] = [];
    for (let q = 0; q < pts.length - 1; q++) {
      const leg = this.route(pts[q], pts[q + 1]);
      whole = whole.concat(whole.length ? leg.slice(1) : leg);
    }
    if (whole.length < 2) return;
    // grade it: levels change by one at a time, only on straight dry cells no other path has shaped
    const want = whole.map(([i, j]) => this.lv[idx(i, j)]);
    const end = want[want.length - 1];
    let cur = want[0];
    for (let q = 0; q < whole.length; q++) {
      const [i, j] = whole[q], k = idx(i, j), prev = whole[q - 1], next = whole[q + 1];
      const left = whole.length - 1 - q;
      if (this.ramp[k] >= 0 && this.onPath[k]) { // an old ramp of a path we joined: follow it
        const [dx, dz] = DIRS[this.ramp[k]];
        if (next && next[0] - i === dx && next[1] - j === dz) cur = this.lv[k] + 1; else if (next && next[0] - i === -dx && next[1] - j === -dz) cur = this.lv[k];
        continue;
      }
      if (this.onPath[k] || this.riverCell[k]) { if (!this.riverCell[k] || this.lv[k] === cur) cur = this.lv[k]; if (this.riverCell[k]) this.onPath[k] = 2; continue; }
      // the level to head for: what lies a little ahead, and the end when it draws near
      let goal = want[Math.min(whole.length - 1, q + 2)];
      if (Math.abs(end - cur) >= left - 3) goal = end;
      for (let a = 1; a < 9 && q + a < whole.length; a++) { const kk = idx(...whole[q + a]); if (this.onPath[kk] || this.riverCell[kk]) { if (Math.abs(this.lv[kk] - cur) >= a - 2) goal = this.lv[kk]; break; } }
      const straight = prev && next && next[0] - i === i - prev[0] && next[1] - j === j - prev[1];
      const nextFree = next && !this.onPath[idx(...next)] && !this.riverCell[idx(...next)];
      const nextFits = next && !nextFree && Math.abs(this.lv[idx(...next)] - cur) === 1 && this.ramp[idx(...next)] < 0;
      if (goal !== cur && straight && (nextFree || nextFits)) {
        const dx = next[0] - i, dz = next[1] - j;
        if (goal > cur) { this.lv[k] = cur; this.ramp[k] = DIRS.findIndex((d) => d[0] === dx && d[1] === dz); cur++; } else { cur--; this.lv[k] = cur; this.ramp[k] = DIRS.findIndex((d) => d[0] === -dx && d[1] === -dz); }
      } else { this.lv[k] = cur; this.ramp[k] = -1; }
      if (this.lv[k] === 0 && this.ramp[k] < 0) cur = 0;
      this.onPath[k] = 1;
    }
    this.paths.push(whole.map(([i, j]) => [cx(i), cx(j)]));
  }

  /** A* over the cells: short, gentle, straight, along old paths, over the river only where it must. */
  private route(a: [number, number], b: [number, number]): [number, number][] {
    const S = N * N * 4, g = new Float32Array(S).fill(1e9), from = new Int32Array(S).fill(-1), open: [number, number][] = [];
    const push = (f: number, s: number): void => { let c = open.push([f, s]) - 1; while (c > 0) { const p = (c - 1) >> 1; if (open[p][0] <= open[c][0]) break; [open[p], open[c]] = [open[c], open[p]]; c = p; } };
    const pop = (): [number, number] => { const top = open[0], last = open.pop()!; if (open.length) { open[0] = last; let c = 0; for (;;) { const l = c * 2 + 1, r = l + 1; let m = c; if (l < open.length && open[l][0] < open[m][0]) m = l; if (r < open.length && open[r][0] < open[m][0]) m = r; if (m === c) break; [open[m], open[c]] = [open[c], open[m]]; c = m; } } return top; };
    const h = (i: number, j: number): number => (Math.abs(i - b[0]) + Math.abs(j - b[1])) * 0.6;
    for (let d = 0; d < 4; d++) { g[idx(a[0], a[1]) * 4 + d] = 0; push(h(a[0], a[1]), idx(a[0], a[1]) * 4 + d); }
    let endS = -1;
    while (open.length) {
      const [f, s] = pop(), k = s >> 2, d = s & 3, i = k % N, j = (k / N) | 0;
      if (f > g[s] + h(i, j) + 1e-4) continue;
      if (i === b[0] && j === b[1]) { endS = s; break; }
      for (let e = 0; e < 4; e++) {
        if (((e + 2) & 3) === d) continue;
        const ni = i + DIRS[e][0], nj = j + DIRS[e][1];
        if (!inside(ni, nj)) continue;
        const nk = idx(ni, nj);
        // no turning on an old ramp, and none beside it
        if ((this.ramp[nk] >= 0 && (this.ramp[nk] & 1) !== (e & 1)) || (this.ramp[k] >= 0 && (this.ramp[k] & 1) !== (e & 1))) continue;
        const wet = this.riverCell[nk] || this.pool[nk];
        if (wet && e !== d) continue;
        if (this.riverCell[k] && e !== d) continue;
        if (this.lv[nk] === 0 && this.coast[vid(ni * C + 2, nj * C + 2)] < 3) continue;
        const dl = Math.abs(this.lv[nk] - this.lv[k]);
        // a wandering way: some ground is more inviting than other ground
        const c = (this.onPath[nk] ? 0.6 : 0.6 + wander(ni * 0.23, nj * 0.23) * 2.6) + dl * dl * 1.1 + dl * 1.2 + (e !== d ? 0.35 : 0) + (wet ? 7 : 0);
        const ns = nk * 4 + e, ng = g[s] + c;
        if (ng < g[ns]) { g[ns] = ng; from[ns] = s; push(ng + h(ni, nj), ns); }
      }
    }
    const out: [number, number][] = [];
    for (let s = endS; s >= 0; s = from[s]) { const k = s >> 2; out.push([k % N, (k / N) | 0]); }
    return out.reverse().filter((p, q, l) => !q || p[0] !== l[q - 1][0] || p[1] !== l[q - 1][1]);
  }

  /** How much higher cell b's ground is than cell a's on the edge they share (b lies towards DIRS[dir]). */
  rise(a: number, b: number, dir: number): number {
    const ai = a % N, aj = (a / N) | 0, ex = cx(ai) + DIRS[dir][0] * C * 0.5, ez = cx(aj) + DIRS[dir][1] * C * 0.5;
    return this.plane(b % N, (b / N) | 0, ex, ez) - this.plane(ai, aj, ex, ez);
  }
  /** Can a walker get from cell a to the next one: a step, a hop up one half-level, a jump down or a swim near the shore? */
  passes(a: number, b: number, dir: number): boolean {
    const r = this.rise(a, b, dir);
    return r <= HOP && r > -12 && !(this.lv[b] === 0 && this.coast[vid((b % N) * C + 2, ((b / N) | 0) * C + 2)] < -34);
  }
  /** Every cell a walker gets to from `from`, or (`back`) from which it gets there. */
  spread(from: number, back = false): Uint8Array {
    const seen = new Uint8Array(N * N), q = [from];
    seen[from] = 1;
    while (q.length) {
      const k = q.pop()!, i = k % N, j = (k / N) | 0;
      DIRS.forEach(([dx, dz], d) => {
        const ni = back ? i - dx : i + dx, nj = back ? j - dz : j + dz, n = idx(ni, nj);
        if (ni < 1 || nj < 1 || ni >= N - 1 || nj >= N - 1 || seen[n]) return;
        if (back ? this.passes(n, k, d) : this.passes(k, n, d)) { seen[n] = 1; q.push(n); }
      });
    }
    return seen;
  }

  /** Nobody climbs a high wall: ledges, one hop apart, are hewn up to all high ground the paths do not reach. */
  private hewSteps(pads: Pad[], from: number, flights: [[number, number], [number, number]][]): void {
    const taken = new Uint8Array(N * N), trail = this.paths.flat().map(([x, z]) => [ci(x), ci(z)]);
    for (const p of pads) for (let j = p.j - 5; j <= p.j + 5; j++) for (let i = p.i - 5; i <= p.i + 5; i++) if (Math.hypot(i - p.i, j - p.j) <= p.r + 0.6) taken[idx(i, j)] = 1;
    const may = (k: number): boolean => !taken[k] && this.lv[k] > 0 && !this.onPath[k] && !this.riverCell[k] && !this.pool[k] && this.ramp[k] < 0;
    const hew = (way: [number, number][]): void => {
      way.forEach(([k, L]) => { if (L >= 0) { this.lv[k] = L; taken[k] = 1; } });
      this.stairs.push(way.map(([k]) => [cx(k % N), cx((k / N) | 0)] as [number, number]).reverse());
    };
    for (const [[ti, tj], [fi, fj]] of flights) {
      // from anywhere on the top's own terrace down to the ground near the foot
      const part = [idx(ti, tj)], mine = new Uint8Array(N * N), ok = new Uint8Array(N * N); mine[part[0]] = 1;
      for (let h = 0; h < part.length; h++) for (const [dx, dz] of DIRS) { const n = part[h] + dz * N + dx; if (!mine[n] && this.lv[n] === this.lv[part[0]]) { mine[n] = 1; part.push(n); } }
      for (let j = fj - 1; j <= fj + 1; j++) for (let i = fi - 1; i <= fi + 1; i++) ok[idx(i, j)] = 1;
      const way = this.flight(part, ok, may, trail);
      if (way) hew(way);
    }
    for (let round = 0; round < 60; round++) {
      const ok = this.spread(from);
      // the lowest part still out of reach
      let top = -1;
      for (let k = 0; k < N * N; k++) if (this.lv[k] > 0 && !ok[k] && (top < 0 || this.lv[k] < this.lv[top])) top = k;
      if (top < 0) break;
      const part = [top], mine = new Uint8Array(N * N); mine[top] = 1;
      for (let h = 0; h < part.length; h++) DIRS.forEach(([dx, dz], d) => { const n = part[h] + dz * N + dx; if (!mine[n] && !ok[n] && this.lv[n] > 0 && this.passes(part[h], n, d) && this.passes(n, part[h], (d + 2) & 3)) { mine[n] = 1; part.push(n); } });
      const way = this.flight(part, ok, may, trail);
      if (!way) { for (const k of part) { let low = 99; for (const [dx, dz] of DIRS) if (ok[k + dz * N + dx]) low = Math.min(low, this.level((k % N) + dx, ((k / N) | 0) + dz)); if (low < 99 && may(k)) this.lv[k] = low + 1; } continue; }
      hew(way);
    }
    // and nobody is caught in a pit
    for (let round = 0; round < 6; round++) {
      const ok = this.spread(from), back = this.spread(from, true);
      let any = false;
      for (let k = 0; k < N * N; k++) if (ok[k] && !back[k] && this.lv[k] > 0 && may(k)) { this.lv[k] = Math.max(this.lv[k] + 1, 1); any = true; }
      if (!any) break;
    }
  }

  /** The cheapest flight of ledges from a part of the land down to ground that can be walked: [cell, level], the top first (its ends keep their level: -1). */
  private flight(part: number[], ok: Uint8Array, may: (k: number) => boolean, trail: number[][]): [number, number][] | null {
    interface Node { k: number; L: number; c: number; up: Node | null }
    const open: Node[] = part.map((k) => ({ k, L: this.lv[k], c: 0, up: null })), best = new Map<number, number>();
    while (open.length) {
      let m = 0;
      for (let q = 1; q < open.length; q++) if (open[q].c < open[m].c) m = q;
      const o = open[m]; open[m] = open[open.length - 1]; open.pop();
      if (o.L < 0) { const out: [number, number][] = []; for (let q: Node | null = o; q; q = q.up) out.push([q.k, q.up && q !== o ? q.L : -1]); return out.reverse(); }
      const key = o.k * 64 + o.L;
      if ((best.get(key) ?? 1e9) <= o.c && o.up) continue;
      best.set(key, o.c);
      for (const [dx, dz] of DIRS) {
        const n = o.k + dz * N + dx, i = n % N, j = (n / N) | 0;
        if (i < 2 || j < 2 || i > N - 3 || j > N - 3) continue;
        let used = false;
        for (let q: Node | null = o; q; q = q.up) if (q.k === n) used = true;
        if (used) continue;
        if (ok[n] && this.ramp[n] < 0 && !this.pool[n] && !this.riverCell[n] && this.lv[n] > 0 && this.lv[n] >= o.L - 1 && this.lv[n] <= o.L) {
          let near = 99; for (const [a, b] of trail) near = Math.min(near, Math.hypot(a - i, b - j));
          open.push({ k: n, L: -1, c: o.c + 0.5 + near * 0.18, up: o });
        }
        if (may(n) && o.L > 1) open.push({ k: n, L: o.L - 1, c: o.c + 1 + Math.abs(this.lv[n] - o.L + 1) * 0.25, up: o });
      }
    }
    return null;
  }

  /** Marks the distance to a smooth line through points, out to `reach` metres. */
  private stroke(f: Float32Array, pts: [number, number][], reach: number): void {
    const line = smoothLine(pts);
    for (let q = 0; q < line.length - 1; q++) {
      const [ax, az] = line[q], [bx, bz] = line[q + 1], dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz || 1;
      const a0 = Math.max(0, Math.floor(Math.min(ax, bx) - reach + HALF)), a1 = Math.min(V - 1, Math.ceil(Math.max(ax, bx) + reach + HALF));
      const b0 = Math.max(0, Math.floor(Math.min(az, bz) - reach + HALF)), b1 = Math.min(V - 1, Math.ceil(Math.max(az, bz) + reach + HALF));
      for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
        const x = a - HALF, z = b - HALF, u = clamp(((x - ax) * dx + (z - az) * dz) / len2, 0, 1), d = Math.hypot(x - ax - dx * u, z - az - dz * u), k = vid(a, b);
        if (d < f[k]) f[k] = d;
      }
    }
  }

  private carveAll(n2: (x: number, y: number) => number): void {
    for (const p of this.paths) this.stroke(this.path, p, 6);
    for (const p of this.stairs) this.stroke(this.path, p, 6);
    for (const r of this.runs) this.stroke(this.river, r, 7);
    for (let b = 0; b < V; b++) for (let a = 0; a < V; a++) {
      const k = vid(a, b), x = a - HALF, z = b - HALF;
      let c = 0;
      const rv = this.river[k];
      if (rv < 7) c -= 1.45 * (1 - smooth(0.6, 2.0, rv));
      const p = this.path[k] + (n2(x * 0.35, z * 0.35) - 0.5) * 0.9;
      if (p < 2.4 && rv > 2.6) c -= 0.1 * (1 - smooth(1.2, 1.9, p));
      this.carve[k] = c;
    }
    // pools: round hollows over runs of pool cells
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      if (!this.pool[idx(i, j)]) continue;
      for (let b = j * C; b <= (j + 1) * C; b++) for (let a = i * C; a <= (i + 1) * C; a++) {
        let edge = 9;
        for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
          if (inside(i + p, j + q) && this.pool[idx(i + p, j + q)]) continue;
          const ex = clamp(a, (i + p) * C, (i + p + 1) * C), ez = clamp(b, (j + q) * C, (j + q + 1) * C);
          edge = Math.min(edge, Math.hypot(a - ex, b - ez));
        }
        const v = vid(a, b);
        this.carve[v] = Math.min(this.carve[v], -1.7 * smooth(0, 2.6, edge + (n2(a * 0.4, b * 0.4) - 0.5) * 1.2));
      }
    }
    // where a river's bend cuts the corner of a dry cell, the water does too
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
      const k = idx(i, j);
      if (this.water[k] > -90 || this.lv[k] === 0 || this.ramp[k] >= 0) continue;
      let low = 0;
      for (let b = 0; b <= C; b++) for (let a = 0; a <= C; a++) low = Math.min(low, this.carve[vid(i * C + a, j * C + b)]);
      if (low < -0.6 && DIRS.some(([dx, dz]) => this.riverCell[k + dz * N + dx] && this.lv[k + dz * N + dx] === this.lv[k])) this.water[k] = this.lv[k] * HL - 0.55;
    }
    for (const run of this.runs) {
      for (let q = 0; q < run.length - 1; q++) {
        const [ax, az] = run[q], [bx, bz] = run[q + 1], La = this.level(ci(ax), ci(az)), Lb = this.level(ci(bx), ci(bz));
        if (La <= Lb) continue;
        const dir = DIRS.findIndex((d) => d[0] === Math.sign(bx - ax) && d[1] === Math.sign(bz - az));
        this.falls.push({ x: (ax + bx) / 2, z: (az + bz) / 2, dir, y1: La * HL - 0.55, y0: Lb > 0 ? Lb * HL - 0.55 : 0 });
      }
    }
  }
}

const NONE: number[] = [];
/** The highest wall that is hopped up: one half-level and what the ground is carved. */
const HOP = MOVE.mantle;

/** The beach and the sea bed over the distance to the shore. */
export const shoreProfile = (d: number): number => (d >= 0 ? Math.min(1.95, d * 0.21) : Math.max(-5, d * 0.26));

/** Rounds the corners of a line of points (quadratic curves through the middles). */
export function smoothLine(p: [number, number][], steps = 4): [number, number][] {
  if (p.length < 3) return p;
  const out: [number, number][] = [p[0]];
  for (let q = 1; q < p.length - 1; q++) {
    const ax = q === 1 ? p[0][0] : (p[q - 1][0] + p[q][0]) / 2, az = q === 1 ? p[0][1] : (p[q - 1][1] + p[q][1]) / 2;
    const bx = q === p.length - 2 ? p[q + 1][0] : (p[q][0] + p[q + 1][0]) / 2, bz = q === p.length - 2 ? p[q + 1][1] : (p[q][1] + p[q + 1][1]) / 2;
    for (let s = 1; s <= steps; s++) {
      const u = s / steps, v = 1 - u;
      out.push([v * v * ax + 2 * u * v * p[q][0] + u * u * bx, v * v * az + 2 * u * v * p[q][1] + u * u * bz]);
    }
  }
  return out;
}
