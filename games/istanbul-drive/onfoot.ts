// Istanbul Drive: the player on foot. They go where the stick points, as a body does: they gather speed and lose it, turn wider the
// faster they go, lean into it, climb kerbs and steps, go through doors and round tables, and nobody drives over them. The camera
// follows over the shoulder and never looks through a wall. Pure numbers, no view (gait.ts moves the limbs, town.ts draws).
import type { Block } from './drive';
import type { Floors } from './floors';
import type { Act, Walker } from './gait';
import { G } from './map';
import type { Venue } from './venues';

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v)), wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), near = (a: number, b: number, k: number): number => a + clamp(b - a, -k, k);
export const WALK = 1.55, JOG = 3.7, SPRINT = 5.6, R = 0.27;
/** What the player wants: which way in the world (0 ... 1 long), and whether in a hurry. */
export interface Want { x: number; z: number; run: boolean }

export class OnFoot {
  x = 0; z = 0; y = 0; yaw = 0; v = 0; /** Breath: a sprint uses it up. */ wind = 1; act: Act = 'none'; look = 0; /** In which venue. */ room: Venue | null = null; /** Metres gone. */ gone = 0; /** Something came too close: seconds left of the fright. */ fright = 0; /** Where to go by itself, and which way to stand there. */ goal: { via: { x: number; z: number }[]; yaw: number; t: number; then: () => void } | null = null; /** Which way to turn while standing, if anything calls for it. */ facing: number | null = null; /** Which foot has just come down, for the sound: 0 none. */ tread = 0; private down = [true, true]; private stuck = 0;
  constructor(readonly w: Walker, readonly floors: Floors) {}
  /** Puts the body somewhere, standing. */
  put(x: number, z: number, yaw: number, fresh = true): void { this.x = x; this.z = z; this.yaw = yaw; this.v = 0; this.y = this.floors.height(x, z); this.goal = null; this.wind = 1; this.w.aim = null; if (fresh) this.w.reset(); }
  /** Goes there by itself, by way of other places, and calls when it stands there. */
  to(via: { x: number; z: number }[], yaw: number, then: () => void): void { this.goal = { via, yaw, t: 0, then }; }
  step(dt: number, want: Want, cars: readonly Block[]): void {
    let wx = want.x, wz = want.z, k = Math.min(1, Math.hypot(wx, wz)), run = want.run, done: (() => void) | null = null; const g = this.goal;
    if (g) { g.t += dt; while (g.via.length > 1 && Math.hypot(g.via[0].x - this.x, g.via[0].z - this.z) < 0.45) g.via.shift(); const last = g.via.length < 2, dx = g.via[0].x - this.x, dz = g.via[0].z - this.z, d = Math.hypot(dx, dz); run = false; if (d > (last ? 0.05 : 0) && g.t < 9) { wx = dx / d; wz = dz / d; k = last ? clamp(d * 1.5, 0.35, 1) : 1; if (last && d < 0.5) { const s = Math.min(d, dt * 1.1); this.x += (dx / d) * s; this.z += (dz / d) * s; this.yaw = this.w.face(dt, this.yaw, g.yaw, 3.4); k = 0; this.v = near(this.v, 0.5, dt * 4); } } else { k = 0; this.v = near(this.v, 0, dt * 5); this.yaw = this.w.face(dt, this.yaw, g.yaw, 3.4); if (Math.abs(wrap(g.yaw - this.yaw)) < 0.05 || g.t > 10) { this.goal = null; done = g.then; } } }
    if (this.fright > 0) this.fright -= dt; this.wind = clamp(this.wind + dt * (this.v > JOG + 0.6 ? -0.09 : 0.07), 0, 1); const indoors = !!this.room, top = run ? (indoors ? 2.2 : JOG + (SPRINT - JOG) * clamp((this.wind - 0.1) * 4, 0, 1)) : WALK, to = k > 0.12 ? Math.atan2(wx, wz) : this.facing ?? this.yaw, off = wrap(to - this.yaw);
    // a body turns by its steps: about a right angle in two of them, wider the faster it goes; it slows where it has to turn far
    const goal = k > 0.12 ? top * (run ? k : 0.45 + 0.55 * k) * Math.max(0, Math.cos(Math.min(1.571, Math.abs(off) * 0.92))) ** 0.7 : 0; if (!(g && k === 0)) { this.v = near(this.v, goal, dt * (goal > this.v ? (this.v < WALK ? 3.4 : 3) : this.v > WALK ? 7 : 4.6)); this.yaw = this.w.face(dt, this.yaw, to, Math.min(3.9, 7.2 / Math.max(0.5, this.v))); }
    const x0 = this.x, z0 = this.z, y0 = this.floors.height(x0, z0), s = Math.sin(this.yaw) * this.v * dt, c = Math.cos(this.yaw) * this.v * dt; if (!(g && k === 0)) { this.x += s; this.z += c; }
    this.floors.push(this, R); for (const o of cars) this.car(o, dt);
    // no step higher than a leg, none into the sea
    const y1 = this.floors.height(this.x, this.z); if (Math.abs(y1 - y0) > 0.62 || !this.dry(this.x, this.z)) { const tx = this.x, tz = this.z; this.x = tx; this.z = z0; if (!this.open(y0)) { this.x = x0; this.z = tz; if (!this.open(y0)) { this.x = x0; this.z = z0; } } }
    const mv = Math.hypot(this.x - x0, this.z - z0); this.gone += mv; if (this.v > 0.4 && mv < this.v * dt * 0.35) { this.stuck += dt; this.v = Math.max(0, this.v - dt * 6); } else this.stuck = 0; if (g && this.stuck > 0.9 && !done) { this.goal = null; }
    this.room = this.floors.inside(this.x, this.z); this.w.update(dt, this.x, this.z, this.yaw, dt > 0 ? Math.min(this.v, mv / dt + 0.05) : 0, this.fright > 0 ? 'guard' : this.act, this.look, 1, (x, z) => this.floors.height(x, z)); this.y = this.w.y; this.tread = 0; this.w.feet.forEach((f, i) => { const on = f.air < 0; if (on && !this.down[i] && this.v > 0.3) this.tread = 1; this.down[i] = on; }); done?.();
  }
  private open(y0: number): boolean { return Math.abs(this.floors.height(this.x, this.z) - y0) <= 0.62 && this.dry(this.x, this.z); }
  private dry(x: number, z: number): boolean { return !!this.floors.inside(x, z, true) || this.floors.surf.at(x, z) !== G.none; }
  /** Always outside a car's outline; one that comes on makes them jump back. */
  private car(o: Block, dt: number): void {
    const fx = Math.sin(o.yaw), fz = Math.cos(o.yaw), dx = this.x - o.x, dz = this.z - o.z, a = dx * fx + dz * fz, b = dx * fz - dz * fx, hl = o.hl + R, hw = o.hw + R * 0.8, sp = o.vx * fx + o.vz * fz;
    if (sp > 2.5 && a > 0 && a < hl + sp * 0.55 && Math.abs(b) < hw + 0.25) { const k = b >= 0 ? 1 : -1; this.x += fz * k * dt * 3.4; this.z -= fx * k * dt * 3.4; this.fright = Math.max(this.fright, 0.6); }
    if (Math.abs(a) >= hl || Math.abs(b) >= hw) return; const pa = hl - Math.abs(a), pb = hw - Math.abs(b); if (pb < pa + (sp > 1 ? 2 : 0)) { const k = (b >= 0 ? 1 : -1) * pb; this.x += fz * k; this.z -= fx * k; } else { const k = (a >= 0 ? 1 : -1) * pa; this.x += fx * k; this.z += fz * k; } if (Math.abs(sp) > 1) this.fright = 0.9;
  }
}

/** The camera behind somebody on foot. */
export class Shoulder {
  yaw = 0; pitch = 0.16; /** Metres behind; what a wall leaves of them. */ far = 3.1; private clear = 1; private idle = 9; readonly eye = [0, 0, 0]; readonly aim = [0, 0, 0]; private y = 0; private lift = 0; private side = 0.36; private fresh = true; fov = 50;
  start(yaw: number): void { this.yaw = yaw; this.pitch = 0.16; this.idle = 9; this.fresh = true; this.clear = 1; }
  /** The player looks about: radians to the left, down. */
  turn(x: number, y: number): void { if (!x && !y) return; this.yaw = wrap(this.yaw + x); this.pitch = clamp(this.pitch + y, -0.62, 1.05); this.idle = 0; }
  update(dt: number, p: OnFoot, tall: number): void {
    const k = (r: number): number => (this.fresh ? 1 : 1 - Math.exp(-dt * r)), F = p.floors, inn = !!p.room; this.idle += dt; if (this.idle > 1.1 && p.v > 0.5) { const d = wrap(p.yaw - this.yaw); if (Math.abs(d) < 2.4) this.yaw = wrap(this.yaw + d * k(0.55 + 0.35 * Math.min(4, p.v)) * Math.min(1, (this.idle - 1.1) * 1.4)); this.pitch += (0.15 - this.pitch) * k(0.7); }
    this.y += (p.y - this.y) * k(9); this.lift += (p.v - this.lift) * k(3); this.far += ((inn ? 2.0 : 2.75 + 0.22 * this.lift) - this.far) * k(3); this.side += ((inn ? 0.30 : 0.40) - this.side) * k(3); this.fov += ((inn ? 58 : 50 + 1.6 * this.lift) - this.fov) * k(3);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), ax = p.x, ay = this.y + tall * 0.86, az = p.z, sx = -c * this.side, sz = s * this.side; let bx = ax + sx - s * cp * this.far, by = ay + 0.10 + sp * this.far, bz = az + sz - c * cp * this.far; const low = F.height(bx, bz) + 0.25; if (by < low) by = low;
    const free = Math.max(0.14, F.sight(ax, ay, az, bx, by, bz) - 0.04); this.clear = free < this.clear ? free : this.clear + (free - this.clear) * k(3.5); const q = this.clear; bx = ax + (bx - ax) * q; by = ay + (by - ay) * q; bz = az + (bz - az) * q; this.eye[0] = bx; this.eye[1] = by; this.eye[2] = bz; const m = 6; this.aim[0] = bx + s * cp * m; this.aim[1] = by - sp * m; this.aim[2] = bz + c * cp * m; this.fresh = false;
  }
  /** Too near to show the body: from its own eyes. */
  get tight(): boolean { return this.clear * this.far < 0.62; }
}
