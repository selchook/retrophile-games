// Istanbul Drive: the player on foot. They go where the stick points, as a body does: they gather speed and lose it, turn wider the
// faster they go, lean into it, climb kerbs and steps, go through doors and round tables, and nobody drives over them. The camera
// follows over the shoulder and never looks through a wall. Pure numbers, no view (gait.ts moves the limbs, town.ts draws).
import type { Block } from './drive';
import { CLIPS, WAYS } from './clips';
import type { Floors } from './floors';
import type { Act, Walker } from './gait';
import { G } from './map';
import type { ClipId } from './motion';
import type { Venue } from './venues';

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v)), wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), near = (a: number, b: number, k: number): number => a + clamp(b - a, -k, k);
/** How fast a jump leaves the ground (metres a second), from a stand and at a run; what a body takes before it is thrown off balance. */
const HOP = [2.75, 3.05], GRAV = 9.81, STAGGER = 1.9, TUMBLE = 4.3;
/** How far a roll or a fall has got after a time (metres). */
export const way = (id: keyof typeof WAYS, t: number): number => { const w = WAYS[id], q = Math.max(0, Math.min(1, t / CLIPS[id].secs)) * (w.length - 1), i = Math.min(w.length - 2, Math.floor(q)); return w[i] + (w[i + 1] - w[i]) * (q - i); };
/** What the body is about: its own way, before a jump, off the ground, thrown over, getting up again, rolling out of the way, on a bench. */
export type State = 'free' | 'dip' | 'air' | 'down' | 'rise' | 'roll' | 'bench' | 'leave';
/** How far before the middle of a bench's back legs one stands to sit down on it (build-props.py: the seat reaches 0.44 m). */
export const PERCH = 0.45;
/** Where one can sit: the middle of a bench and the way it looks. */
export interface Bench { x: number; z: number; yaw: number; y: number }
export const WALK = 1.55, JOG = 3.7, SPRINT = 5.6, R = 0.27;
/** What the player wants: which way in the world (0 ... 1 long), and whether in a hurry. */
export interface Want { x: number; z: number; run: boolean }

export class OnFoot {
  x = 0; z = 0; y = 0; yaw = 0; v = 0; /** Breath: a sprint uses it up. */ wind = 1; act: Act = 'none'; look = 0; /** In which venue. */ room: Venue | null = null; /** Metres gone. */ gone = 0; /** Something came too close: seconds left of the fright. */ fright = 0; /** Where to go by itself, and which way to stand there. */ goal: { via: { x: number; z: number }[]; yaw: number; t: number; then: () => void } | null = null; /** Which way to turn while standing, if anything calls for it. */ facing: number | null = null; /** Which foot has just come down, for the sound: 0 none. */ tread = 0; private down = [true, true]; private stuck = 0; state: State = 'free'; private clock = 0; private vy = 0; private ax = 0; private az = 0; private hurt = 0; /** Where a roll goes. */ private dir = 0; private rolled = 0; bench: Bench | null = null; /** Asked to get up while still sitting down. */ private bored = false; /** Hands full: no dives. */ laden = false; /** What there was to hear, read by outing.ts: a jump, a landing, something run into (how hard). */ readonly noise: ['jump' | 'land' | 'thud' | 'sit', number][] = [];
  constructor(readonly w: Walker, readonly floors: Floors) {}
  /** Puts the body somewhere, standing. */
  put(x: number, z: number, yaw: number, fresh = true): void { this.x = x; this.z = z; this.yaw = yaw; this.v = 0; this.y = this.floors.height(x, z); this.goal = null; this.wind = 1; this.w.aim = null; this.state = 'free'; this.bench = null; this.hurt = 0; if (fresh) this.w.reset(); }
  /** Whether the body goes where it is told just now. */
  get able(): boolean { return this.state === 'free' || this.state === 'air'; }
  /** Jumps, if it stands on something and has its hands free of other business. */
  jump(): boolean { if (this.state === 'bench') { this.rise(); return true; } if (this.state !== 'free' || this.goal || this.fright > 0 || this.clock > 0) return false; const S = this.w.shots; if (this.v > 1.2) { this.off(); if (this.v > 2.6) this.w.leap((2 * this.vy) / GRAV); else S.play('jump', { into: 0.13, from: 0.05, rate: 0.9, out: 0.2, to: 0.9, hold: true }); } else { S.play('jump', { into: 0.12, rate: 0, out: 0.2, hold: true }); this.state = 'dip'; this.clock = 0.13; } return true; }
  private off(): void { this.state = 'air'; this.vy = (this.room ? 0.8 : 1) * (HOP[0] + (HOP[1] - HOP[0]) * clamp(this.v / JOG, 0, 1)); this.ax = Math.sin(this.yaw) * this.v; this.az = Math.cos(this.yaw) * this.v; this.y = this.w.y; this.noise.push(['jump', this.v]); this.wind = Math.max(0, this.wind - 0.05); }
  /** Sits down on a bench: it stands before it, its back to it. */
  sit(b: Bench): void { const s = Math.sin(b.yaw), c = Math.cos(b.yaw), ahead = (this.x - b.x) * s + (this.z - b.z) * c, seat = { x: b.x + s * PERCH, z: b.z + c * PERCH }; this.bench = b; this.w.perch = b.y; const beside = (this.x - b.x) * c - (this.z - b.z) * s, end = (beside < 0 ? -1 : 1) * 1.35, spot = (side: number, on: number): { x: number; z: number } => ({ x: b.x + c * side + s * on, z: b.z - s * side + c * on }); this.to(ahead > 0.7 ? [seat] : ahead > 0.3 || Math.abs(beside) > 1.2 ? [spot(0, 1.1), seat] : [spot(end, Math.min(0, ahead)), spot(end * 0.8, 0.85), seat] /* round its end, not through its back */, b.yaw, () => { if (this.bench !== b) return; this.state = 'bench'; this.v = 0; this.clock = CLIPS.sitdown.secs; this.w.shots.play('sitdown', { into: 0.25, hold: true }); this.noise.push(['sit', 1]); }); }
  /** Gets up from it. */
  rise(): void { if (this.goal && this.bench && this.state === 'free') { this.goal = null; this.bench = null; return; } if (this.state !== 'bench') return; if (this.clock > 0) { this.bored = true; return; } this.bored = false; this.state = 'leave'; this.clock = CLIPS.standup.secs - 0.16; this.w.shots.play('standup', { into: 0.16, out: 0.3 }); }
  /** Dives out of the way: which way, in the world. */
  dive(to: number): void { this.state = 'roll'; this.dir = to; this.rolled = 0; this.clock = CLIPS.roll.secs * 0.86; this.w.shots.play('roll', { into: 0.09, from: 0.05, out: 0.3 }); this.noise.push(['jump', 3]); }
  /** Somebody in the way, met at so much: a shoulder gives, some speed is gone. nx, nz: away from them. */
  brush(dv: number, nx: number, nz: number): void { const w = this.w; w.shove(nx * dv * 0.6, nz * dv * 0.6, 1); this.v *= Math.max(0.35, 1 - dv * 0.16); if (dv > 2.2) w.shots.play('bump', { part: 'upper', into: 0.07, out: 0.3, most: Math.min(0.9, dv / 5) }); }
  /** Something stops it: dv metres a second lost, along nx, nz (away from what it met). */
  private struck(dv: number, nx: number, nz: number): void {
    if (this.hurt > 0) return; this.hurt = 0.7; const w = this.w; this.noise.push(['thud', dv]); if (this.state !== 'air') this.v = Math.sqrt(Math.max(0, this.v * this.v - dv * dv)); if (dv > TUMBLE && this.state === 'free' && !this.goal) { this.yaw = near(this.yaw, this.yaw + wrap(Math.atan2(-nx, -nz) - this.yaw), 0.6); this.state = 'down'; this.clock = 0.86; this.rolled = 0; this.v = 0; w.shots.play('sitfall', { into: 0.1, from: 0.28, to: 0.93, hold: true }); return; }
    w.shove(nx * dv * 0.75, nz * dv * 0.75, 1); if (dv > STAGGER) w.shots.play('bump', { part: 'upper', into: 0.07, out: 0.32, most: clamp(dv / 4, 0.4, 1) }); w.sink(dv * 0.22);
  }
  /** Goes there by itself, by way of other places, and calls when it stands there. */
  to(via: { x: number; z: number }[], yaw: number, then: () => void): void { this.goal = { via, yaw, t: 0, then }; }
  step(dt: number, want: Want, cars: readonly Block[]): void {
    let wx = want.x, wz = want.z, k = Math.min(1, Math.hypot(wx, wz)), run = want.run, done: (() => void) | null = null; const g = this.goal;
    if (g) { g.t += dt; while (g.via.length > 1 && Math.hypot(g.via[0].x - this.x, g.via[0].z - this.z) < 0.45) g.via.shift(); const last = g.via.length < 2, dx = g.via[0].x - this.x, dz = g.via[0].z - this.z, d = Math.hypot(dx, dz); run = false; if (d > (last ? 0.05 : 0) && g.t < 9) { wx = dx / d; wz = dz / d; k = last ? clamp(d * 1.5, 0.35, 1) : 1; if (last && d < 0.5) { const s = Math.min(d, dt * 1.1); this.x += (dx / d) * s; this.z += (dz / d) * s; this.yaw = this.w.face(dt, this.yaw, g.yaw, 3.4); k = 0; this.v = near(this.v, 0.5, dt * 4); } } else { k = 0; this.v = near(this.v, 0, dt * 5); this.yaw = this.w.face(dt, this.yaw, g.yaw, 3.4); if (Math.abs(wrap(g.yaw - this.yaw)) < 0.05 || g.t > 10) { this.goal = null; done = g.then; } } }
    if (this.hurt > 0) this.hurt -= dt; if (this.clock > 0) this.clock -= dt; if (!this.able) { k = 0; run = false; }
    const S = this.state, W = this.w.shots; if (S === 'dip' && this.clock <= 0) { W.pace(1); this.off(); } else if (S === 'down' && this.clock <= 0) { this.state = 'rise'; this.clock = 1.45; W.play('kneel', { into: 0.42, from: 3.95, rate: 0.9, out: 0.3 }); } else if ((S === 'rise' || S === 'leave' || S === 'roll') && this.clock <= 0) { if (S === 'roll') this.v = Math.min(1.2, this.v); const b = this.bench; this.state = 'free'; this.w.perch = 0; if (S === 'leave' && b) this.to([{ x: b.x + Math.sin(b.yaw) * 0.86, z: b.z + Math.cos(b.yaw) * 0.86 }], b.yaw, () => { this.bench = null; }); } else if (S === 'bench' && this.clock <= 0) { if (W.id === 'sitdown') W.play('sit', { into: 0.4, hold: true }); if (this.bored || Math.hypot(want.x, want.z) > 0.4) this.rise(); }
    if (this.fright > 0) this.fright -= dt; this.wind = clamp(this.wind + dt * (this.v > JOG + 0.6 ? -0.09 : 0.07), 0, 1); const indoors = !!this.room, top = run ? (indoors ? 2.2 : JOG + (SPRINT - JOG) * clamp((this.wind - 0.1) * 4, 0, 1)) : WALK, to = k > 0.12 ? Math.atan2(wx, wz) : this.facing ?? this.yaw, off = wrap(to - this.yaw);
    // a body turns by its steps: about a right angle in two of them, wider the faster it goes; it slows where it has to turn far
    const goal = k > 0.12 ? top * (run ? k : 0.45 + 0.55 * k) * Math.max(0, Math.cos(Math.min(1.571, Math.abs(off) * 0.92))) ** 0.7 : 0; if (this.state === 'air' || !this.able) this.fling(dt, k > 0.12 ? to : null, k); else if (!(g && k === 0)) { this.v = near(this.v, goal, dt * (goal > this.v ? (this.v < WALK ? 3.4 : 3) : this.v > WALK ? 7 : 4.6)); this.yaw = this.w.face(dt, this.yaw, to, Math.min(3.9, 7.2 / Math.max(0.5, this.v))); }
    const x0 = this.x, z0 = this.z, y0 = this.floors.height(x0, z0), s = Math.sin(this.yaw) * this.v * dt, c = Math.cos(this.yaw) * this.v * dt; if (this.able && this.state !== 'air' && !(g && k === 0)) { this.x += s; this.z += c; }
    const wx1 = this.x - x0, wz1 = this.z - z0; if (!this.bench) this.floors.push(this, R); for (const o of cars) this.car(o, dt); this.meet(dt, x0, z0, wx1, wz1);
    // no step higher than a leg, none into the sea
    const y1 = this.floors.height(this.x, this.z); if (Math.abs(y1 - y0) > 0.62 || !this.dry(this.x, this.z)) { const tx = this.x, tz = this.z; this.x = tx; this.z = z0; if (!this.open(y0)) { this.x = x0; this.z = tz; if (!this.open(y0)) { this.x = x0; this.z = z0; } } }
    const mv = Math.hypot(this.x - x0, this.z - z0); this.gone += mv; if (this.v > 0.4 && mv < this.v * dt * 0.35) { this.stuck += dt; this.v = Math.max(0, this.v - dt * 6); } else this.stuck = 0; if (g && this.stuck > 0.9 && !done) { this.goal = null; this.bench = null; }
    this.room = this.floors.inside(this.x, this.z); this.w.pant += ((this.wind < 0.55 ? (0.55 - this.wind) * 1.8 : 0) - this.w.pant) * Math.min(1, dt * 1.5); this.w.update(dt, this.x, this.z, this.yaw, dt > 0 ? Math.min(this.v, mv / dt + 0.05) : 0, this.fright > 0 ? 'guard' : this.act, this.look, 1, (x, z) => this.floors.height(x, z)); if (this.state === 'air') this.hang(dt); else this.y = this.w.y; this.tread = 0; this.w.feet.forEach((f, i) => { const on = f.air < 0; if (on && !this.down[i] && this.v > 0.3 && this.state === 'free') this.tread = 1; this.down[i] = on; }); done?.();
  }
  /** The way a body goes that no feet carry: off the ground by what it had, in a roll or a fall as recorded. */
  private fling(dt: number, to: number | null, k: number): void {
    const s = this.state; if (s === 'air') { if (to !== null) { const g = Math.min(1, dt * 1.4) * k, v = Math.max(1.1, Math.hypot(this.ax, this.az)); this.ax += (Math.sin(to) * v - this.ax) * g; this.az += (Math.cos(to) * v - this.az) * g; } this.v = Math.hypot(this.ax, this.az); if (this.v > 0.5) this.yaw += clamp(wrap(Math.atan2(this.ax, this.az) - this.yaw), -dt * 2.2, dt * 2.2); this.x += this.ax * dt; this.z += this.az * dt; return; }
    if (s === 'roll' || s === 'down') { const id = s === 'roll' ? 'roll' : 'sitfall', at = way(id, this.w.shots.id === id ? this.w.shots.t : s === 'roll' ? 9 : 9), d = (at - this.rolled) * (s === 'roll' ? 0.62 : 0.9); this.rolled = at; if (s === 'roll') this.yaw += clamp(wrap(this.dir - this.yaw), -dt * 11, dt * 11); const a = s === 'roll' ? this.dir : this.yaw; this.x += Math.sin(a) * d; this.z += Math.cos(a) * d; this.v = 0; return; } this.v = near(this.v, 0, dt * 9);
  }
  /** Off the ground: how high, and down again. */
  private hang(dt: number): void {
    this.vy -= GRAV * dt; this.y += this.vy * dt; const h = this.floors.height(this.x, this.z); if (this.y > h || this.vy > 0) return; const hit = -this.vy, W = this.w; this.y = h; W.settle(h); this.state = 'free'; this.clock = 0.12; this.noise.push(['land', hit]);
    if (this.v < 0.9) { W.shots.play('land', { into: 0.09, from: 0.06, rate: 1.15, out: 0.4, most: clamp(hit / 5.2, 0.45, 1), to: 1.05 }); this.v = 0; } else { if (W.shots.id === 'sprint') W.touch(this.x, this.z, this.yaw, this.v, h); else W.shots.stop(0.2); W.sink(hit * 0.62); this.v *= 0.94; }
  }
  /** What stood in the way took some of the speed: that much goes through the body. */
  private meet(dt: number, x0: number, z0: number, wx: number, wz: number): void { const l = Math.hypot(wx, wz); if (dt <= 0 || l < 0.6 * dt) return; const rx = this.x - x0 - wx, rz = this.z - z0 - wz, r = Math.hypot(rx, rz); if (r < 1e-4) return; const nx = rx / r, nz = rz / r, dv = -(wx * nx + wz * nz) / dt; if (dv < 0.9) return; if (this.state === 'air') { const d = this.ax * nx + this.az * nz; if (d < 0) { this.ax -= d * nx * 1.15; this.az -= d * nz * 1.15; } } this.struck(dv, nx, nz); }
  private open(y0: number): boolean { return Math.abs(this.floors.height(this.x, this.z) - y0) <= 0.62 && this.dry(this.x, this.z); }
  private dry(x: number, z: number): boolean { return !!this.floors.inside(x, z, true) || this.floors.surf.at(x, z) !== G.none; }
  /** Always outside a car's outline; one that comes on makes them jump back. */
  private car(o: Block, dt: number): void {
    const fx = Math.sin(o.yaw), fz = Math.cos(o.yaw), dx = this.x - o.x, dz = this.z - o.z, a = dx * fx + dz * fz, b = dx * fz - dz * fx, hl = o.hl + R, hw = o.hw + R * 0.8, sp = o.vx * fx + o.vz * fz;
    if (sp > 8 && a > 0 && a < hl + sp * 0.62 && Math.abs(b) < hw + 0.35 && this.state === 'free' && !this.goal && !this.laden) { const k = b >= 0 ? 1 : -1; this.dive(Math.atan2(fz * k, -fx * k)); return; }
    if (sp > 2.5 && a > 0 && a < hl + sp * 0.55 && Math.abs(b) < hw + 0.25) { const k = b >= 0 ? 1 : -1; this.x += fz * k * dt * 3.4; this.z -= fx * k * dt * 3.4; this.fright = Math.max(this.fright, 0.6); }
    if (Math.abs(a) >= hl || Math.abs(b) >= hw) return; const pa = hl - Math.abs(a), pb = hw - Math.abs(b); if (pb < pa + (sp > 1 ? 2 : 0)) { const k = (b >= 0 ? 1 : -1) * pb; this.x += fz * k; this.z -= fx * k; } else { const k = (a >= 0 ? 1 : -1) * pa; this.x += fx * k; this.z += fz * k; } if (Math.abs(sp) > 1) this.fright = 0.9;
  }
}

/** The camera behind somebody on foot. */
export class Shoulder {
  yaw = 0; pitch = 0.16; /** Metres behind; what a wall leaves of them. */ far = 3.1; private clear = 1; private idle = 9; readonly eye = [0, 0, 0]; readonly aim = [0, 0, 0]; private y = 0; private lift = 0; private down = 0; private side = 0.36; private fresh = true; fov = 50; /** While they sit: from where it looks at them (null: the player has turned it). */ private rest: number | null = null; private sat = 0;
  start(yaw: number): void { this.yaw = yaw; this.pitch = 0.16; this.idle = 9; this.fresh = true; this.clear = 1; this.rest = null; this.sat = 0; }
  /** The player looks about: radians to the left, down. */
  turn(x: number, y: number): void { if (!x && !y) return; this.yaw = wrap(this.yaw + x); this.pitch = clamp(this.pitch + y, -0.62, 1.05); this.idle = 0; }
  update(dt: number, p: OnFoot, tall: number): void {
    const k = (r: number): number => (this.fresh ? 1 : 1 - Math.exp(-dt * r)), F = p.floors, inn = !!p.room; this.idle += dt; if (this.idle > 1.1 && p.v > 0.5) { const d = wrap(p.yaw - this.yaw); if (Math.abs(d) < 2.4) this.yaw = wrap(this.yaw + d * k(0.55 + 0.35 * Math.min(4, p.v)) * Math.min(1, (this.idle - 1.1) * 1.4)); this.pitch += (0.15 - this.pitch) * k(0.7); }
    if (p.state !== 'bench') { this.sat = 0; this.rest = null; } else { // it comes round to their face, on the side where nothing stands between
      if (!this.sat) { let most = 0; for (const o of [0.55, -0.55, 0.95, -0.95, 1.4, -1.4, 0.15, 2, -2]) { const a = p.yaw + o, x = p.x + Math.sin(a) * 3.4, z = p.z + Math.cos(a) * 3.4, q = F.sight(p.x, p.y + 1.1, p.z, x, p.y + 1.5, z) - Math.abs(o) * 0.05; if (q > most + 0.02) { most = q; this.rest = wrap(a + Math.PI); } } this.idle = 9; }
      this.sat += dt; if (this.idle < dt * 1.5) this.rest = null; if (this.rest !== null) this.yaw = wrap(this.yaw + clamp(wrap(this.rest - this.yaw), -1.2, 1.2) * k(1.5)); }
    this.y += (p.y - this.y) * k(9); this.down += ((p.state === 'bench' ? 0.5 : p.state === 'down' ? 0.85 : p.state === 'roll' ? 0.7 : 0) - this.down) * k(3.5); this.lift += (p.v - this.lift) * k(3); this.far += ((inn ? 2.0 : 2.75 + 0.22 * this.lift) - this.far) * k(3); this.side += ((inn ? 0.30 : 0.40) - this.side) * k(3); this.fov += ((inn ? 58 : 50 + 1.6 * this.lift) - this.fov) * k(3);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), ax = p.x, ay = this.y + tall * 0.86 - this.down, az = p.z, sx = -c * this.side, sz = s * this.side; let bx = ax + sx - s * cp * this.far, by = ay + 0.10 + sp * this.far, bz = az + sz - c * cp * this.far; const low = F.height(bx, bz) + 0.25; if (by < low) by = low;
    const free = Math.max(0.14, F.sight(ax, ay, az, bx, by, bz) - 0.04); this.clear = free < this.clear ? free : this.clear + (free - this.clear) * k(3.5); const near2 = clamp((0.66 - this.clear * this.far) / 0.2, 0, 1), eyes = near2 * near2 * (3 - 2 * near2) /* no room behind them: it goes on into their own eyes */, q = this.clear * (1 - eyes); bx = ax + (bx - ax) * q + s * 0.17 * eyes; by = ay + (by - ay) * q + 0.13 * eyes; bz = az + (bz - az) * q + c * 0.17 * eyes; this.eye[0] = bx; this.eye[1] = by; this.eye[2] = bz; const m = 6; this.aim[0] = bx + s * cp * m; this.aim[1] = by - sp * m; this.aim[2] = bz + c * cp * m; this.fresh = false;
  }
  /** Too near to show the body: from its own eyes. */
  get tight(): boolean { return this.clear * this.far < 0.62; }
}
