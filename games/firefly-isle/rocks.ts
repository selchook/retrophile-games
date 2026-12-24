// Firefly Isle: the rockfalls. High over a few stretches of path lies loose rock. Now and then, never
// on the beat, a boulder shakes itself free: pebbles trickle over the edge, it rolls to the lip, tips
// over and falls; then it bounces, gathers speed on the slopes, loses it on the flat, drops from
// terrace to terrace, and in the end bursts against something hard or comes to rest and crumbles.
// Pure rules (no three.js) in steps of 1/60 s, from a seeded stream, so a run can be checked headless.
import { C, HL, MOVE, N, clamp, ci, rand, wrapPi } from './defs';
import type { SimEvent } from './sim';
import { DIRS, type World } from './world';

/** Where rocks come down: the edge they tip over, which way it faces, and the line they tend to follow. */
export interface Slide {
  lip: { x: number; y: number; z: number };
  /** The way out over the edge (a unit vector). */
  dx: number; dz: number;
  way: [number, number][];
  /** Radius of the rocks, seconds between two of them (mostly nearer the first number), and how hard they are pushed. */
  r: [number, number]; gap: [number, number]; push: number;
  region: number;
}

export interface Rock {
  lane: number;
  /** off: not there; loose: shaking on the ledge; roll: on its way; still: come to rest. */
  st: 'off' | 'loose' | 'roll' | 'still';
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  r: number; air: boolean;
  /** Seconds in this state, and how long it lasts. */
  t: number; span: number;
  /** Only a trickle of pebbles this time. */
  dud: boolean;
  /** The next point of the line it follows. */
  q: number;
  phase: number;
}

const EACH = 3, NEAR = 72, FAR = 96;
/** How far behind the edge a loose rock lies. */
export const PERCH = 2.4;

export class Rocks {
  readonly list: Rock[] = [];
  private next: number[]; private pair: boolean[]; private live: boolean[];
  private rnd: () => number;

  constructor(private w: World, readonly slides: Slide[], seed: number) {
    this.rnd = rand(seed * 7919 + 13);
    slides.forEach((_s, lane) => { for (let q = 0; q < EACH; q++) this.list.push({ lane, st: 'off', x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, r: 1, air: false, t: 0, span: 0, dud: false, q: 0, phase: 0 }); });
    this.next = slides.map(() => 0); this.pair = slides.map(() => false); this.live = slides.map(() => false);
  }

  /** No rock on the move within d metres. */
  quiet(x: number, z: number, d: number): boolean { return this.list.every((o) => (o.st !== 'roll' && o.st !== 'loose') || Math.hypot(o.x - x, o.z - z) > d); }
  /** The nearest rock, loose or on its way, whose line still leads past the walker (for the warning sign). */
  threat(x: number, y: number, z: number): Rock | null {
    let best: Rock | null = null, near = 42;
    for (const o of this.list) {
      if ((o.st !== 'loose' || o.dud) && o.st !== 'roll') continue;
      const d = Math.hypot(o.x - x, o.z - z), way = this.slides[o.lane].way;
      if (d >= near || o.y < y - 2) continue;
      let ax = o.x, az = o.z, off = 99;
      for (let q = o.q; q < way.length; q++) {
        const [bx, bz] = way[q], l = (bx - ax) ** 2 + (bz - az) ** 2 || 1, k = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l, 0, 1);
        off = Math.min(off, Math.hypot(ax + (bx - ax) * k - x, az + (bz - az) * k - z)); ax = bx; az = bz;
      }
      if (off < 7) { best = o; near = d; }
    }
    return best;
  }
  /** Metres from a point to a slide's line. */
  private off(s: Slide, x: number, z: number): number { let d = Math.hypot(s.lip.x - x, s.lip.z - z); for (const p of s.way) d = Math.min(d, Math.hypot(p[0] - x, p[1] - z)); return d; }

  step(dt: number, x: number, z: number, ev: SimEvent[]): void {
    this.slides.forEach((s, lane) => {
      const d = this.off(s, x, z);
      if (d > FAR) { if (this.live[lane]) { this.live[lane] = false; for (const o of this.list) if (o.lane === lane) o.st = 'off'; } return; }
      if (!this.live[lane]) { if (d > NEAR) return; this.live[lane] = true; this.next[lane] = 0.8 + this.rnd() * 7; }
      if ((this.next[lane] -= dt) > 0) return;
      const o = this.list.find((k) => k.lane === lane && k.st === 'off');
      if (!o) { this.next[lane] = 1; return; }
      this.loosen(o, s, ev);
      // mostly a short wait, sometimes a long one, and now and then a second rock right behind the first
      this.pair[lane] = !this.pair[lane] && !o.dud && this.rnd() < 0.24;
      this.next[lane] = this.pair[lane] ? 1.1 + this.rnd() * 1.7 : s.gap[0] + (s.gap[1] - s.gap[0]) * this.rnd() ** 1.7;
    });
    this.list.forEach((o, n) => {
      o.t += dt;
      if (o.st === 'loose' && o.t >= o.span) {
        if (o.dud) { o.st = 'off'; return; }
        const s = this.slides[o.lane];
        o.st = 'roll'; o.t = 0; o.air = false; o.vx = s.dx * 0.8; o.vz = s.dz * 0.8; o.vy = 0;
        ev.push({ e: 'rock', what: 'drop', n, k: 0 });
      } else if (o.st === 'roll') this.roll(o, n, dt, ev);
      else if (o.st === 'still' && o.t >= o.span) this.burst(o, n, 0, ev);
    });
  }

  private loosen(o: Rock, s: Slide, ev: SimEvent[]): void {
    const u = this.rnd(), side = (this.rnd() - 0.5) * 1.5;
    o.st = 'loose'; o.t = 0; o.dud = this.rnd() < 0.16; o.span = (o.dud ? 0.9 : 1.25) + this.rnd() * 0.8;
    // more small ones than large ones
    o.r = s.r[0] + (s.r[1] - s.r[0]) * u ** 1.4; o.phase = this.rnd() * 6.283; o.q = 0; o.air = false;
    o.x = s.lip.x - s.dx * PERCH + s.dz * side; o.z = s.lip.z - s.dz * PERCH - s.dx * side; o.y = this.w.ground(o.x, o.z) + o.r; o.vx = o.vy = o.vz = 0;
    ev.push({ e: 'rock', what: o.dud ? 'pebbles' : 'loose', n: this.list.indexOf(o), k: 0 });
  }

  private burst(o: Rock, n: number, k: number, ev: SimEvent[]): void { o.st = 'off'; ev.push({ e: 'rock', what: 'break', n, k }); }

  /** What the rock lies on: past a cliff's edge the overhanging lip still carries it a little. */
  private bed(x: number, z: number, ux: number, uz: number): number {
    const g = this.w.ground(x, z), b = this.w.ground(x - ux * MOVE.wall, z - uz * MOVE.wall);
    return b - g > 1.2 ? b : g;
  }

  private roll(o: Rock, n: number, dt: number, ev: SimEvent[]): void {
    const s = this.slides[o.lane], w = this.w, g = MOVE.gravity;
    let v = Math.hypot(o.vx, o.vz);
    // it follows the gully: the next point of the line pulls its heading round
    while (o.q < s.way.length && (Math.hypot(s.way[o.q][0] - o.x, s.way[o.q][1] - o.z) < 2.6 || (o.q + 1 < s.way.length && this.past(s.way, o)))) o.q++;
    const done = o.q >= s.way.length, over = (o.x - s.lip.x) * s.dx + (o.z - s.lip.z) * s.dz > 0.2;
    let want = Math.atan2(o.vx, o.vz);
    if (!over) want = Math.atan2(s.dx, s.dz); else if (!done) want = Math.atan2(s.way[o.q][0] - o.x, s.way[o.q][1] - o.z) + Math.sin(o.t * 1.9 + o.phase) * 0.3;
    if (!o.air) {
      const ramp = w.ramp[ci(o.z) * N + ci(o.x)];
      if (!over) v += s.push * dt;
      else {
        // the slope pulls, the ground holds back; loose scree at the end stops it
        if (ramp >= 0) { const a = g * 0.5714 * (HL / C); o.vx -= DIRS[ramp][0] * a * dt; o.vz -= DIRS[ramp][1] * a * dt; v = Math.hypot(o.vx, o.vz); }
        v = Math.max(0, v - (done ? 2.6 : 0.4 + 0.034 * v * v) * dt);
      }
      let a = Math.atan2(o.vx, o.vz);
      a += clamp(wrapPi(want - a), -2.6 * dt, 2.6 * dt);
      o.vx = Math.sin(a) * v; o.vz = Math.cos(a) * v;
      // a stone in the way throws it up a little
      if (v > 3.5 && this.rnd() < dt * 1.7) { o.vy = 1.4 + this.rnd() * 0.24 * v; o.air = true; ev.push({ e: 'rock', what: 'thud', n, k: 0.25 }); }
      if (over && v < 0.6) { o.st = 'still'; o.t = 0; o.span = 5 + this.rnd() * 5; return; }
    }
    const ux = v > 0.01 ? o.vx / v : s.dx, uz = v > 0.01 ? o.vz / v : s.dz;
    // something hard in the way: a cliff, a tree, a standing rock
    if (over) {
      const ahead = w.ground(o.x + ux * o.r * 0.85, o.z + uz * o.r * 0.85) - (o.y - o.r);
      const solid = w.near(o.x, o.z).some((k) => { const p = w.pillars[k], px = p.x - o.x, pz = p.z - o.z; return o.y - o.r < p.y1 - 0.2 && o.y > p.y0 && Math.hypot(px, pz) < p.r + o.r * 0.8 && px * ux + pz * uz > 0; });
      const lying = this.list.find((k) => k !== o && k.st === 'still' && Math.hypot(k.x - o.x, k.z - o.z) < k.r + o.r * 0.8 && Math.abs(k.y - o.y) < k.r + o.r);
      if (lying) this.burst(lying, this.list.indexOf(lying), v * 0.5, ev);
      if (ahead > 0.9 || solid || lying) { if (v > 2.4) { this.burst(o, n, v, ev); return; } o.vx = o.vz = 0; if (!o.air) { o.st = 'still'; o.t = 0; o.span = 4 + this.rnd() * 4; return; } }
    }
    o.x += o.vx * dt; o.z += o.vz * dt;
    const h = this.bed(o.x, o.z, ux, uz) + o.r, wet = w.waterAt(o.x, o.z);
    if (wet > -90 && wet > h - o.r + 0.8 && o.y < wet) { o.st = 'off'; ev.push({ e: 'rock', what: 'splash', n, k: v }); return; }
    if (!o.air) { if (h < o.y - 0.45) { o.air = true; o.vy = 0; } else o.y = h; return; }
    o.vy -= g * dt; o.y += o.vy * dt;
    if (o.y > h) return;
    // it strikes the ground: some of the fall goes into a bounce, some into the way it is heading
    const hit = -o.vy, fx = Math.sin(want), fz = Math.cos(want), along = Math.max(0, o.vx * fx + o.vz * fz), side = o.vx * fz - o.vz * fx;
    o.y = h;
    if (hit > 3) { const f = Math.min(9, along * 0.9 + hit * 0.18), l = side * 0.3; o.vx = fx * f + fz * l; o.vz = fz * f - fx * l; }
    if (hit > 2.4) { o.vy = hit * (0.2 + this.rnd() * 0.14); ev.push({ e: 'rock', what: 'thud', n, k: clamp(hit / 14, 0.2, 1) }); } else { o.vy = 0; o.air = false; }
  }

  /** Is the rock already beyond the next point of its line? */
  private past(way: [number, number][], o: Rock): boolean { const a = way[o.q], b = way[o.q + 1]; return (o.x - a[0]) * (b[0] - a[0]) + (o.z - a[1]) * (b[1] - a[1]) > 0; }
}
