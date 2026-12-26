// Purple Sector: a circuit's road. The plan's corners become straights and
// eased arcs sampled every STEP metres, with its height, width, curvature, kerbs, run-off and barriers, a racing line (the path
// of least bending), the speeds a car can carry along it, the wing zones, the grid and the pit lane.
// Pure maths: the sim, the view, the maps and the headless checks all read it.
import { CAR, brakeLimit, clamp, cornerSpeed, latLimit, lerp, smooth, tractLimit, wrapPi } from './defs';
import { hills, type CircuitDef } from './circuits';

export const STEP = 4;
const LEVELS = 9;
export const PIT_IN = 330, PIT_OUT = 250;   // metres before and after the line
export const PIT_SPEED = 80 / 3.6;
export interface Bend { from: number; to: number; apex: number; /** 1 left, -1 right. */ side: number; k: number; speed: number; n: number }
export interface Zone { from: number; to: number }

export class Track {
  readonly n: number;
  readonly len: number;
  readonly x: Float32Array; readonly y: Float32Array; readonly z: Float32Array;
  /** Heading, curvature (positive: left) and half width. */
  readonly h: Float32Array; readonly k: Float32Array; readonly hw: number;
  /** The racing line's offset from the middle (left positive), its curvature and its speeds in the dry. */
  readonly line: Float32Array; readonly lk: Float32Array; readonly v: Float32Array;
  /** Distance of the barrier from the middle on the left and on the right. */
  readonly wallL: Float32Array; readonly wallR: Float32Array;
  /** Free ground behind the barrier on each side, up to half way to another part of the lap (m from the middle). */
  readonly roomL: Float32Array; readonly roomR: Float32Array;
  /** Kerb on the left / right edge (0..1). */
  readonly kerbL: Float32Array; readonly kerbR: Float32Array;
  readonly bends: Bend[] = [];
  readonly wings: Zone[] = [];
  /** Ends of the first and second sector (m). */
  readonly sectors: [number, number];
  /** The pit lane's distance from the middle of the road, and where each team's box is (m from the line). */
  readonly pitD: number;
  /** The ideal lap of the car on new medium tyres (s). */
  readonly ideal: number;

  constructor(readonly def: CircuitDef) {
    const raw = sampleCurve(def), n = raw.length;
    this.n = n; this.hw = def.width / 2;
    this.x = new Float32Array(n); this.y = new Float32Array(n); this.z = new Float32Array(n); this.h = new Float32Array(n); this.k = new Float32Array(n);
    this.line = new Float32Array(n); this.lk = new Float32Array(n); this.v = new Float32Array(n);
    this.wallL = new Float32Array(n); this.wallR = new Float32Array(n); this.roomL = new Float32Array(n).fill(120); this.roomR = new Float32Array(n).fill(120); this.kerbL = new Float32Array(n); this.kerbR = new Float32Array(n);
    raw.forEach(([x, z], i) => { this.x[i] = x; this.z[i] = z; });
    this.len = n * STEP;
    for (let i = 0; i < n; i++) { const a = this.at(i - 1), b = this.at(i + 1); this.h[i] = Math.atan2(this.x[b] - this.x[a], this.z[b] - this.z[a]); }
    for (let i = 0; i < n; i++) this.k[i] = wrapPi(this.h[this.at(i + 1)] - this.h[this.at(i - 1)]) / (2 * STEP);
    blur(this.k, 2, 2);
    for (let i = 0; i < n; i++) this.y[i] = hills(def, this.x[i], this.z[i]);
    blur(this.y, 9, 3);
    this.pitD = def.pit * (this.hw + 9.5);
    this.walls();
    this.racingLine();
    this.speeds();
    this.findBends();
    this.kerbs();
    this.findWings();
    this.ideal = this.lapOf(this.v);
    this.sectors = [this.sectorEnd(1 / 3), this.sectorEnd(2 / 3)];
  }

  at(i: number): number { const n = this.n; return ((i % n) + n) % n; }
  wrap(s: number): number { const l = this.len; return ((s % l) + l) % l; }
  /** Signed way from a to b along the lap, -len/2..len/2. */
  diff(a: number, b: number): number { let d = (b - a) % this.len; if (d > this.len / 2) d -= this.len; if (d < -this.len / 2) d += this.len; return d; }
  /** A sampled quantity at distance s. */
  read(a: Float32Array, s: number): number { const f = this.wrap(s) / STEP, i = Math.floor(f) % this.n, j = (i + 1) % this.n; return a[i] + (a[j] - a[i]) * (f - Math.floor(f)); }
  heading(s: number): number { const f = this.wrap(s) / STEP, i = Math.floor(f) % this.n, j = (i + 1) % this.n; return this.h[i] + wrapPi(this.h[j] - this.h[i]) * (f - Math.floor(f)); }
  /** World position at distance s, offset d to the left. */
  point(s: number, d: number, out: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 }): { x: number; y: number; z: number } {
    const f = this.wrap(s) / STEP, i = Math.floor(f) % this.n, j = (i + 1) % this.n, u = f - Math.floor(f), h = this.h[i] + wrapPi(this.h[j] - this.h[i]) * u;
    out.x = this.x[i] + (this.x[j] - this.x[i]) * u + Math.cos(h) * d;
    out.z = this.z[i] + (this.z[j] - this.z[i]) * u - Math.sin(h) * d;
    out.y = this.y[i] + (this.y[j] - this.y[i]) * u;
    return out;
  }
  /** Where a world point is on the lap: the nearest place to the hint. */
  project(x: number, z: number, hint: number): { s: number; d: number } {
    let i = Math.round(this.wrap(hint) / STEP) % this.n, best = Infinity, bi = i;
    for (let k = -6; k <= 6; k++) { const j = this.at(i + k), e = (this.x[j] - x) ** 2 + (this.z[j] - z) ** 2; if (e < best) { best = e; bi = j; } }
    if (best > 90 * 90) for (let j = 0; j < this.n; j++) { const e = (this.x[j] - x) ** 2 + (this.z[j] - z) ** 2; if (e < best) { best = e; bi = j; } }
    i = bi;
    let s = i * STEP;
    for (let it = 0; it < 2; it++) { const p = this.point(s, 0), h = this.heading(s), k = this.read(this.k, s), dx = x - p.x, dz = z - p.z, d = dx * Math.cos(h) - dz * Math.sin(h); s += clamp((dx * Math.sin(h) + dz * Math.cos(h)) / Math.max(0.3, 1 - k * d), -STEP, STEP); }
    const p = this.point(s, 0), h = this.heading(s);
    return { s: this.wrap(s), d: (x - p.x) * Math.cos(h) - (z - p.z) * Math.sin(h) };
  }
  /** Slope of the road (rise per metre). */
  slope(s: number): number { return (this.read(this.y, s + 4) - this.read(this.y, s - 4)) / 8; }

  /** Is s inside the pit lane's stretch? */
  inPitZone(s: number): boolean { const d = this.diff(0, s); return d > -PIT_IN && d < PIT_OUT; }
  /** The pit path's offset at distance s from the line (-PIT_IN .. PIT_OUT): off the road, along the boxes, back on. */
  pitOffset(ds: number, from: number): number {
    const edge = Math.sign(this.pitD) * (this.hw - 1.6);
    if (ds < -PIT_IN + 90) return lerp(from, this.pitD, smooth(-PIT_IN, -PIT_IN + 90, ds));
    if (ds > PIT_OUT - 90) return lerp(this.pitD, edge, smooth(PIT_OUT - 90, PIT_OUT, ds));
    return this.pitD;
  }
  /** A team's box, metres from the line. */
  box(teamIndex: number): number { return -112 + teamIndex * 24; }
  /** Grid slot 0..11: distance before the line and side. */
  grid(i: number): { s: number; d: number } { return { s: -7 - i * 8.2, d: (i % 2 === 0 ? 1 : -1) * this.def.pit * -1 * 3.1 }; }

  // ---------------------------------------------------------------- building

  /** The barriers: the run-off, less where another part of the lap is close, more outside fast bends. */
  private walls(): void {
    const { n, hw } = this, base = this.def.runoff;
    for (const side of [1, -1]) {
      const w = side > 0 ? this.wallL : this.wallR;
      for (let i = 0; i < n; i++) {
        let kk = 0; for (let j = -8; j <= 8; j++) kk = Math.max(kk, -side * this.k[this.at(i + j * 2)]);
        let r = base * (0.62 + 0.9 * smooth(0.002, 0.012, kk));
        const ds = this.diff(0, i * STEP);
        if (ds > -PIT_IN - 60 && ds < PIT_OUT + 60) {
          r = side === this.def.pit ? 3.4 : Math.min(r, 5.5);
          // the mouths of the pit lane are open
          if (side === this.def.pit && ds > -PIT_IN + 8 && ds < -PIT_IN + 100) r = Math.abs(this.pitOffset(ds, side * (hw - 2))) + 4.2 - hw;
          if (side === this.def.pit && ds > PIT_OUT - 95 && ds < PIT_OUT) r = Math.abs(this.pitOffset(ds, 0)) + 4.2 - hw;
        }
        w[i] = hw + Math.max(2.2, r);
      }
      // never into another part of the circuit
      for (let i = 0; i < n; i++) {
        const nx = Math.cos(this.h[i]) * side, nz = -Math.sin(this.h[i]) * side;
        for (let j = 0; j < n; j += 2) {
          let q = Math.abs(i - j); q = Math.min(q, n - q); if (q * STEP < 90) continue;
          const dx = this.x[j] - this.x[i], dz = this.z[j] - this.z[i], a = dx * nx + dz * nz; if (a < 0 || a > 240) continue;
          if (dx * dx + dz * dz - a * a < 100) { w[i] = Math.min(w[i], Math.max(hw + 1.8, a / 2 - 1.2)); const f = side > 0 ? this.roomL : this.roomR; f[i] = Math.min(f[i], a / 2); }
        }
      }
      for (let p = 0; p < 2; p++) { const c = w.slice(); for (let i = 0; i < n; i++) { let m = Infinity; for (let j = -3; j <= 3; j++) m = Math.min(m, c[this.at(i + j)]); w[i] = m; } blur(w, 4, 1); }
      const f = side > 0 ? this.roomL : this.roomR, c = f.slice(); for (let i = 0; i < n; i++) for (let j = -4; j <= 4; j++) f[i] = Math.min(f[i], c[this.at(i + j)]);
    }
  }

  /** The path of least bending between the edges: a quadratic programme over the offsets, solved by projected Newton steps. */
  private racingLine(): void {
    const { n, line } = this, lim = this.hw - 1.3, short = 0.004, nx = new Float64Array(n), nz = new Float64Array(n), off = new Float64Array(n), g0 = new Float64Array(n);
    for (let i = 0; i < n; i++) { nx[i] = Math.cos(this.h[i]); nz[i] = -Math.sin(this.h[i]); }
    // energy: squared second differences of the path (bending) and a little of its length
    const C = [6 + 2 * short, -4 - short, 1], dot = (i: number, j: number): number => nx[i] * nx[j] + nz[i] * nz[j];
    for (let i = 0; i < n; i++) { let gx = 0, gz = 0; for (let k = -2; k <= 2; k++) { const j = this.at(i + k), c = C[Math.abs(k)]; gx += c * this.x[j]; gz += c * this.z[j]; } g0[i] = gx * nx[i] + gz * nz[i]; }
    const grad = (a: Float64Array): Float64Array => { const g = new Float64Array(n); for (let i = 0; i < n; i++) { let q = g0[i]; for (let k = -2; k <= 2; k++) { const j = this.at(i + k); q += C[Math.abs(k)] * dot(i, j) * a[j]; } g[i] = q; } return g; };
    const cost = (a: Float64Array): number => { const g = grad(a); let e = 0; for (let i = 0; i < n; i++) e += a[i] * (g[i] + g0[i]); return e / 2; };
    // folded order (0, n-1, 1, n-2, ...) turns the ring into a band of half width 5
    const order = new Int32Array(n), place = new Int32Array(n); for (let i = 0; i < n; i++) { order[i] = i % 2 ? n - (i + 1) / 2 : i / 2; place[order[i]] = i; }
    const W = 5, L = new Float64Array(n * (W + 1));
    let e = cost(off);
    for (let it = 0; it < 60; it++) {
      const g = grad(off), fixed = new Uint8Array(n); for (let i = 0; i < n; i++) if ((off[i] >= lim - 1e-9 && g[i] < 0) || (off[i] <= -lim + 1e-9 && g[i] > 0)) fixed[i] = 1;
      L.fill(0);
      for (let i = 0; i < n; i++) { const p = place[i]; if (fixed[i]) { L[p * (W + 1)] = 1; continue; } for (let k = -2; k <= 2; k++) { const j = this.at(i + k), q = place[j]; if (q <= p && !fixed[j]) L[p * (W + 1) + p - q] += C[Math.abs(k)] * dot(i, j) + (k === 0 ? 1e-6 : 0); } }
      for (let i = 0; i < n; i++) for (let w = Math.min(W, i); w >= 0; w--) { const j = i - w; let q = L[i * (W + 1) + w]; for (let k = Math.max(0, i - W, j - W); k < j; k++) q -= L[i * (W + 1) + i - k] * L[j * (W + 1) + j - k]; L[i * (W + 1) + w] = w === 0 ? Math.sqrt(Math.max(1e-12, q)) : q / L[j * (W + 1)]; }
      const y = new Float64Array(n); for (let i = 0; i < n; i++) { let q = fixed[order[i]] ? 0 : -g[order[i]]; for (let k = Math.max(0, i - W); k < i; k++) q -= L[i * (W + 1) + i - k] * y[k]; y[i] = q / L[i * (W + 1)]; }
      for (let i = n - 1; i >= 0; i--) { let q = y[i]; for (let k = i + 1; k <= Math.min(n - 1, i + W); k++) q -= L[k * (W + 1) + k - i] * y[k]; y[i] = q / L[i * (W + 1)]; }
      let step = 1, done = true;
      for (let t = 0; t < 12; t++, step /= 2) { const c = off.map((v, i) => clamp(v + step * y[place[i]], -lim, lim)), ec = cost(c); if (ec < e - 1e-7) { off.set(c); done = e - ec < 1e-5; e = ec; break; } }
      if (done) break;
    }
    for (let i = 0; i < n; i++) line[i] = off[i];
    blur(line, 1, 1);
    const px = new Float32Array(n), pz = new Float32Array(n), hh = new Float32Array(n);
    for (let i = 0; i < n; i++) { px[i] = this.x[i] + nx[i] * line[i]; pz[i] = this.z[i] + nz[i] * line[i]; }
    for (let i = 0; i < n; i++) { const a = this.at(i - 1), b = this.at(i + 1); hh[i] = Math.atan2(px[b] - px[a], pz[b] - pz[a]); }
    for (let i = 0; i < n; i++) { const a = this.at(i - 2), b = this.at(i + 2); this.lk[i] = wrapPi(hh[b] - hh[a]) / Math.max(1, Math.hypot(px[i] - px[a], pz[i] - pz[a]) + Math.hypot(px[b] - px[i], pz[b] - pz[i])); }
    blur(this.lk, 1, 1);
  }

  /** The speeds along the line for a given grip: what the bends and the brakes before them allow. */
  profile(grip: number, down = 1, drag = 1): Float32Array {
    const { n } = this, out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = Math.min(100, cornerSpeed(this.lk[i], grip, down));
    for (let r = 0; r < 2; r++) for (let i = n - 1; i >= 0; i--) { const b = out[this.at(i + 1)], a = brakeLimit(b, grip, down) * 0.9 * this.share(i, b, grip, down) + CAR.drag * drag * b * b; out[i] = Math.min(out[i], Math.sqrt(b * b + 2 * a * STEP)); }
    return out;
  }
  /** What is left of the tyres for braking or pulling at speed v on the line. */
  private share(i: number, v: number, grip: number, down: number): number { const q = clamp((Math.abs(this.lk[i]) * v * v) / latLimit(v, grip, down), 0, 1); return Math.sqrt(Math.max(0.05, 1 - q * q * 0.95)); }
  /** The same with the engine's part: the speeds of a perfect lap. */
  private perfect(grip: number, down = 1, drag = 1): Float32Array {
    const { n } = this, out = this.profile(grip, down, drag);
    for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const b = out[this.at(i - 1)], a = Math.min(CAR.power / Math.max(8, b), tractLimit(b, grip, down) * this.share(i, b, grip, down)) - CAR.drag * drag * b * b - CAR.roll; out[i] = Math.min(out[i], Math.sqrt(Math.max(9, b * b + 2 * a * STEP))); }
    return out;
  }
  private speeds(): void { this.v.set(this.perfect(1)); for (let g = 0; g < LEVELS; g++) this.limits.push(this.profile(0.5 + g * 0.08)); }
  private limits: Float32Array[] = [];
  /** The highest speed the line allows at s for a given grip. */
  limit(s: number, grip: number): number { const f = clamp((grip - 0.5) / 0.08, 0, LEVELS - 1.001), i = Math.floor(f); return lerp(this.read(this.limits[i], s), this.read(this.limits[i + 1], s), f - i); }
  /** Lap time of a perfect lap with a given grip. */
  lapAt(grip: number): number { return this.lapOf(this.perfect(grip)); }
  /** The same with a set-up: lap time and top speed (m/s). */
  lapWith(t: { down: number; drag: number }, grip = 1): { time: number; top: number } { const v = this.perfect(grip, t.down, t.drag); return { time: this.lapOf(v), top: Math.max(...v) }; }
  private lapOf(v: Float32Array): number { let t = 0; for (let i = 0; i < this.n; i++) t += STEP * (1 - this.k[i] * this.line[i]) / v[i]; return t; }
  private sectorEnd(share: number): number { let t = 0; const all = this.ideal; for (let i = 0; i < this.n; i++) { t += STEP * (1 - this.k[i] * this.line[i]) / this.v[i]; if (t >= all * share) return i * STEP; } return this.len * share; }

  private findBends(): void {
    const { n } = this; let i = 0; while (i < n && Math.abs(this.lk[i]) > 0.0028) i++;
    const first = i; let cur: { a: number; side: number } | null = null;
    for (let q = 0; q <= n; q++) {
      const j = this.at(first + q), k = this.lk[j], side = Math.abs(k) > 0.0034 ? Math.sign(k) : 0;
      if (cur && side !== cur.side) {
        let ap = cur.a, kk = 0; for (let r = cur.a; r < first + q; r++) { const e = Math.abs(this.lk[this.at(r)]); if (e > kk) { kk = e; ap = r; } }
        const mid = this.at(ap); if (kk > 0.0046 && first + q - cur.a >= 5) this.bends.push({ from: this.at(cur.a) * STEP, to: this.at(first + q) * STEP, apex: mid * STEP, side: cur.side, k: kk, speed: this.v[mid], n: 0 });
        cur = null;
      }
      if (!cur && side) cur = { a: first + q, side };
    }
    this.bends.sort((a, b) => a.apex - b.apex).forEach((b, k) => { b.n = k + 1; });
  }

  /** Kerbs: inside every bend round the apex, outside where cars run wide at the exit and before it. */
  private kerbs(): void {
    for (const b of this.bends) {
      const inn = b.side > 0 ? this.kerbL : this.kerbR, out = b.side > 0 ? this.kerbR : this.kerbL, span = this.wrap(b.to - b.from), ds = this.wrap(b.apex - b.from);
      for (let s = -20; s <= span + 60; s += STEP) {
        const i = this.at(Math.round((b.from + s) / STEP)), e = Math.max(16, span * 0.32);
        inn[i] = Math.max(inn[i], smooth(e + 14, e, Math.abs(s - ds)));
        const near = (this.hw - Math.abs(this.line[i])) < 3.2 && Math.sign(this.line[i]) === -b.side;
        if (s > ds && near) out[i] = Math.max(out[i], smooth(span + 60, span + 20, s));
      }
    }
    for (const a of [this.kerbL, this.kerbR]) { blur(a, 2, 1); for (let i = 0; i < this.n; i++) { const ds = this.diff(0, i * STEP); if (ds > -PIT_IN && ds < PIT_OUT - 60) a[i] = 0; } }
  }

  /** Wing zones: the two longest full-throttle runs. */
  private findWings(): void {
    const { n } = this, runs: Zone[] = []; let a = -1;
    const flat = (i: number): boolean => { const j = this.at(i), q = this.at(i + 1); return Math.abs(this.lk[j]) < 0.0026 && this.v[q] >= this.v[j] - 0.02; };
    let o = 0; while (o < n && flat(o)) o++;
    for (let q = 0; q <= n; q++) { const i = o + q; if (flat(i)) { if (a < 0) a = i; } else if (a >= 0) { if ((i - a) * STEP > 260) runs.push({ from: a * STEP, to: i * STEP }); a = -1; } }
    runs.sort((x, y) => (y.to - y.from) - (x.to - x.from));
    for (const r of runs.slice(0, 2)) this.wings.push({ from: this.wrap(r.from + 70), to: this.wrap(r.to - 30) });
  }
  wingZone(s: number): number { return this.wings.findIndex((z) => this.wrap(s - z.from) < this.wrap(z.to - z.from)); }
  /** The bend the driver meets next. */
  nextBend(s: number): Bend | null { let best: Bend | null = null, d = Infinity; for (const b of this.bends) { const q = this.wrap(b.apex - s); if (q < d) { d = q; best = b; } } return best; }
}

function blur(a: Float32Array, r: number, times: number): void {
  const n = a.length; let b = new Float32Array(n);
  for (let t = 0; t < times; t++) { let s = 0; for (let j = -r; j <= r; j++) s += a[((j % n) + n) % n]; for (let i = 0; i < n; i++) { b[i] = s / (2 * r + 1); s += a[(i + r + 1) % n] - a[(i - r + n) % n]; } a.set(b); }
}

/** The polygon with its corners rounded off, eased a little (so the steering winds on), walked in even steps from the line. */
function sampleCurve(def: CircuitDef): [number, number][] {
  const p = def.p.map(([x, z, r]) => ({ x: x * 10, z: z * 10, r })), m = p.length, pts: [number, number][] = [];
  for (let i = 0; i < m; i++) {
    const a = p[(i + m - 1) % m], b = p[i], c = p[(i + 1) % m], la = Math.hypot(b.x - a.x, b.z - a.z), lc = Math.hypot(c.x - b.x, c.z - b.z);
    const ux = (b.x - a.x) / la, uz = (b.z - a.z) / la, wx = (c.x - b.x) / lc, wz = (c.z - b.z) / lc, cr = ux * wz - uz * wx, turn = Math.atan2(cr, ux * wx + uz * wz), T = Math.min(b.r * Math.tan(Math.abs(turn) / 2), la * 0.48, lc * 0.48), r = T / Math.tan(Math.abs(turn) / 2);
    const sx = b.x - ux * T, sz = b.z - uz * T, sg = Math.sign(turn), ox = sx - uz * r * sg, oz = sz + ux * r * sg, k = Math.max(4, Math.ceil(Math.abs(turn) * r / 1.5));
    for (let j = 0; j <= k; j++) { const q = (turn * j) / k, dx = sx - ox, dz = sz - oz; pts.push([ox + dx * Math.cos(q) - dz * Math.sin(q), oz + dx * Math.sin(q) + dz * Math.cos(q)]); }
  }
  // the line: metres along the first edge; pts of corner 0 come first, so walk back to the start of the list
  const even = (src: [number, number][], n: number, from: number): [number, number][] => {
    const cum = [0], q = [...src, src[0]]; for (let i = 1; i < q.length; i++) cum.push(cum[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
    const len = cum[cum.length - 1], out: [number, number][] = [];
    for (let i = 0; i < n; i++) { const w = (((from + (i / n) * len) % len) + len) % len; let lo = 0, hi = cum.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] <= w) lo = mid; else hi = mid; } const u = (w - cum[lo]) / Math.max(1e-6, cum[hi] - cum[lo]); out.push([lerp(q[lo][0], q[hi][0], u), lerp(q[lo][1], q[hi][1], u)]); }
    return out;
  };
  const total = (q: [number, number][]): number => q.reduce((s, c, i) => { const d = q[(i + 1) % q.length]; return s + Math.hypot(d[0] - c[0], d[1] - c[1]); }, 0);
  const fine = even(pts, Math.round(total(pts) / 2), 0), n2 = fine.length;
  for (let r = 0; r < 3; r++) { const c = fine.map((q) => [...q]); for (let i = 0; i < n2; i++) { let x = 0, z = 0; for (let j = -4; j <= 4; j++) { const q = c[(i + j + n2) % n2]; x += q[0]; z += q[1]; } fine[i] = [x / 9, z / 9]; } }
  const e = p[0], f = p[1], le = Math.hypot(f.x - e.x, f.z - e.z), lx = e.x + ((f.x - e.x) / le) * def.start, lz = e.z + ((f.z - e.z) / le) * def.start;
  let at = 0, best = Infinity, run = 0; for (let i = 0; i < n2; i++) { const q = fine[i], w = fine[(i + 1) % n2], d = Math.hypot(q[0] - lx, q[1] - lz); if (d < best) { best = d; at = run; } run += Math.hypot(w[0] - q[0], w[1] - q[1]); }
  return even(fine, Math.round(run / STEP), at);
}

const cache = new Map<string, Track>();
export function trackOf(def: CircuitDef): Track { let t = cache.get(def.id); if (!t) cache.set(def.id, t = new Track(def)); return t; }
