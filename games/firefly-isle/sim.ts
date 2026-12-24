// Firefly Isle: the rules, with nothing drawn. The walker (on foot, in the air, on a wall, in the
// water, under the leaf, in a canoe, on a horse), everything found and lit, the campers' tasks, the
// animals, the bees and the boulders, the clock, the hearts and the score. Stepped at 60 Hz by the
// scene, by the menu's backdrop and by the headless checks; what happened is told through `events`.
import {
  C, DAY_SECONDS, HALF, MOVE, SCORE, STAMINA, START_TIME, STONE_COST, TREE_COST, ci, clamp, cx, hourAt, lerp, smooth, wrapPi, type Tune,
} from './defs';
import { TASKS, type Boulder, type Isle, type Npc, type TaskId } from './places';
import type { Pillar } from './world';

export const STEP = 1 / 60;
export type Mode = 'ground' | 'air' | 'climb' | 'swim' | 'glide' | 'canoe' | 'ride' | 'vault';

export interface Input {
  /** The way to go in the world, length 0..1. */
  x: number; z: number;
  jump: boolean; jumpHeld: boolean; sprint: boolean; use: boolean;
}
export const idle = (): Input => ({ x: 0, z: 0, jump: false, jumpHeld: false, sprint: false, use: false });

export type Prompt =
  | { kind: 'light'; n: number; ok: boolean } | { kind: 'tree'; ok: boolean } | { kind: 'open'; n: number } | { kind: 'talk'; n: number }
  | { kind: 'rest'; n: number } | { kind: 'ride'; n: number } | { kind: 'board'; n: number } | { kind: 'leave' };

export type SimEvent =
  | { e: 'jump' | 'land' | 'step' | 'splash' | 'leaf' | 'letgo' | 'tired' | 'bounce' | 'regrip' | 'mount' | 'dismount' | 'board' | 'ashore' }
  | { e: 'fly'; n: number } | { e: 'acorn'; n: number } | { e: 'chest'; n: number; heart: boolean } | { e: 'stone'; n: number; first: boolean } | { e: 'tree' }
  | { e: 'friend'; n: number } | { e: 'scared'; n: number } | { e: 'region'; r: number } | { e: 'talk'; npc: number; line: string } | { e: 'task'; id: TaskId }
  | { e: 'item'; id: TaskId; left: number } | { e: 'dog' } | { e: 'gate'; id: TaskId; n: number; of: number } | { e: 'courseLost'; id: TaskId }
  | { e: 'hurt'; why: 'fall' | 'bees' | 'boulder' | 'drown' } | { e: 'prick' } | { e: 'bees'; n: number } | { e: 'rest'; n: number } | { e: 'dawn'; day: number } | { e: 'dusk' }
  | { e: 'denied'; why: 'flies' | 'stones' } | { e: 'score'; n: number } | { e: 'lost'; why: 'hearts' | 'days' } | { e: 'edge' };

export interface Save {
  v: 1; easy: boolean; time: number; hearts: number; maxHearts: number; flies: number[]; bonus: number; spent: number; stones: number[]; acorns: number[]; chests: number[];
  friends: number[]; regions: number[]; tasks: number[]; items: number[]; camp: number; x: number; y: number; z: number; leaf: boolean; canoes: number[]; horses: number[]; said: string[]; falls: number;
}

interface Wall { i: number; j: number; top: number; nx: number; nz: number; d: number; px: number; pz: number }
export interface Beast { x: number; y: number; z: number; rot: number; vx: number; vz: number; home: { x: number; z: number }; wait: number; tx: number; tz: number; mood: 'idle' | 'come' | 'flee'; trust: number; speed: number }
export interface Boat { x: number; z: number; rot: number; v: number }

const beast = (x: number, y: number, z: number, rot = 0): Beast => ({ x, y, z, rot, vx: 0, vz: 0, home: { x, z }, wait: 1 + Math.abs(x % 3), tx: x, tz: z, mood: 'idle', trust: 0, speed: 0 });

export class Sim {
  // the walker
  x = 0; y = 0; z = 0; vx = 0; vy = 0; vz = 0; yaw = Math.PI;
  mode: Mode = 'ground';
  stamina = STAMINA.base; tired = false; sprinting = false;
  /** Seconds since the last thing that hurt, for the blinking and the safe spell after it. */
  safeT = 0;
  hurtT = 9;
  wall = { nx: 0, nz: 1, top: 0 };
  leap = 0;
  vault = { t: 0, dur: 0.3, fx: 0, fy: 0, fz: 0, tx: 0, ty: 0, tz: 0, back: 'ground' as Mode };
  climbMove = 0;
  onHorse = -1; inBoat = -1;
  // the run
  time = START_TIME;
  hearts: number; maxHearts: number;
  flies = new Set<number>(); bonus = 0; spent = 0;
  stones = new Set<number>(); acorns = new Set<number>(); chests = new Set<number>(); friends = new Set<number>(); regions = new Set<number>();
  /** 0 not asked, 1 asked, 2 to hand in, 3 done. */
  tasks: Record<TaskId, number> = { farm: 0, row: 0, run: 0, dog: 0, glide: 0, soup: 0 };
  items = new Set<string>();
  leaf = false; treeLit = false; over = false;
  score = 0; camp = 0; falls = 0;
  course: { id: 'row' | 'run' | 'glide'; next: number; left: number } | null = null;
  // the others
  beasts: Beast[]; horses: Beast[]; dog: Beast; boats: Boat[];
  swarms: { x: number; y: number; z: number; angry: number; calm: number }[];
  balls: { x: number; y: number; z: number; roll: number; on: boolean; rot: number }[];
  prompt: Prompt | null = null;
  events: SimEvent[] = [];
  /** What the talk with each camper was last (a camper says a new thing each time). */
  said = new Set<string>();
  private coyote = 0; private buffer = 0; private peak = 0; private pushT = 0; private waitT = 0; private stepT = 0;
  private safe = { x: 0, y: 0, z: 0 }; private safeAt = 0; private region = -1; private wasNight = false; private day0 = 0; private edgeT = 0; private regripT = 0;

  constructor(readonly isle: Isle, readonly tune: Tune, readonly easy = false, save: Save | null = null) {
    this.hearts = this.maxHearts = tune.hearts;
    this.beasts = isle.friends.map((f) => beast(f.x, f.y, f.z, f.id));
    this.horses = isle.horses.map((h) => beast(h.x, h.y, h.z, h.rot));
    this.dog = beast(isle.dog.x, isle.dog.y, isle.dog.z);
    this.boats = isle.canoes.map((c) => ({ x: c.x, z: c.z, rot: c.rot, v: 0 }));
    this.swarms = isle.hives.map((h) => ({ x: h.x, y: h.y + 3, z: h.z, angry: 0, calm: 0 }));
    this.balls = isle.boulders.map((b) => ({ ...b.pts[0], roll: 0, on: false, rot: 0 }));
    this.place(isle.start.x, isle.start.z, isle.start.rot);
    if (save) this.load(save);
    this.day0 = this.day;
    this.wasNight = this.night;
  }

  // ---------------------------------------------------------------- reading it

  get maxStamina(): number { return STAMINA.base + this.acorns.size * STAMINA.acorn + this.stones.size * STAMINA.stone; }
  get carried(): number { return this.flies.size + this.bonus - this.spent; }
  get found(): number { return this.flies.size + this.bonus; }
  get day(): number { return Math.floor(this.time / DAY_SECONDS) + 1; }
  get daysLeft(): number { return Math.max(0, this.tune.days - this.day); }
  get hour(): number { return hourAt(this.time); }
  get night(): boolean { const h = this.hour; return h >= 20 || h < 5.5; }
  get speed(): number { return Math.hypot(this.vx, this.vz); }
  get wet(): boolean { return this.mode === 'swim'; }

  toSave(): Save {
    return {
      v: 1, easy: this.easy, time: this.time, hearts: this.hearts, maxHearts: this.maxHearts, flies: [...this.flies], bonus: this.bonus, spent: this.spent, stones: [...this.stones], acorns: [...this.acorns], chests: [...this.chests],
      friends: [...this.friends], regions: [...this.regions], tasks: TASKS.map((t) => (this.tasks[t] === 2 && this.isCourse(t) ? 1 : this.tasks[t])), items: [...this.items].map((s) => (s.startsWith('farm') ? 0 : 10) + Number(s.slice(-1))),
      camp: this.camp, x: this.safe.x, y: this.safe.y, z: this.safe.z, leaf: this.leaf, canoes: this.boats.flatMap((b) => [b.x, b.z, b.rot]), horses: this.horses.flatMap((h) => [h.x, h.z]), said: [...this.said], falls: this.falls,
    };
  }

  private load(s: Save): void {
    this.time = s.time; this.hearts = s.hearts; this.maxHearts = s.maxHearts; this.bonus = s.bonus; this.spent = s.spent; this.leaf = s.leaf; this.camp = s.camp; this.falls = s.falls;
    s.flies.forEach((n) => this.flies.add(n)); s.stones.forEach((n) => this.stones.add(n)); s.acorns.forEach((n) => this.acorns.add(n)); s.chests.forEach((n) => this.chests.add(n));
    s.friends.forEach((n) => { this.friends.add(n); if (this.beasts[n]) this.beasts[n].trust = 1; }); s.regions.forEach((n) => this.regions.add(n)); s.said.forEach((k) => this.said.add(k));
    TASKS.forEach((t, n) => { this.tasks[t] = s.tasks[n] ?? 0; });
    s.items.forEach((n) => this.items.add((n < 10 ? 'farm' : 'soup') + (n % 10)));
    this.boats.forEach((b, n) => { if (s.canoes.length >= n * 3 + 3) { b.x = s.canoes[n * 3]; b.z = s.canoes[n * 3 + 1]; b.rot = s.canoes[n * 3 + 2]; } });
    this.horses.forEach((h, n) => { if (s.horses.length >= n * 2 + 2) { h.x = h.home.x = s.horses[n * 2]; h.z = h.home.z = s.horses[n * 2 + 1]; h.y = this.isle.world.ground(h.x, h.z); } });
    if (this.tasks.dog >= 2) { const ranger = this.isle.npcs.find((n) => n.task === 'dog')!; Object.assign(this.dog, { x: ranger.x + 1.6, y: ranger.y, z: ranger.z + 1, home: { x: ranger.x + 1.6, z: ranger.z + 1 } }); }
    this.place(s.x, s.z, this.yaw, s.y);
    this.stamina = this.maxStamina;
    this.score = this.count();
  }

  private isCourse(t: TaskId): t is 'row' | 'run' | 'glide' { return t === 'row' || t === 'run' || t === 'glide'; }

  /** The score of everything found and lit so far (the days and the hearts are counted at the tree). */
  count(): number {
    return this.flies.size * SCORE.firefly + this.acorns.size * SCORE.acorn + this.stones.size * SCORE.stone + this.friends.size * SCORE.friend + this.chests.size * SCORE.chest + this.regions.size * SCORE.region
      + TASKS.filter((t) => this.tasks[t] === 3).length * SCORE.task + (this.treeLit ? SCORE.tree : 0);
  }
  private points(n: number): void { this.score += n; this.events.push({ e: 'score', n }); }

  /** Stands the walker somewhere, at rest. */
  place(x: number, z: number, rot = this.yaw, y?: number): void {
    this.x = x; this.z = z; this.vx = this.vy = this.vz = 0; this.yaw = rot;
    this.y = this.support(x, z, y ?? this.isle.world.ground(x, z) + 0.3);
    this.peak = this.y; this.mode = 'ground'; this.onHorse = this.inBoat = -1; this.leap = 0;
    this.safe = { x, y: this.y, z };
  }

  // ---------------------------------------------------------------- the ground and the walls

  /** The highest thing to stand on at (x, z) that a walker at height y can step onto. */
  support(x: number, z: number, y: number): number {
    const w = this.isle.world, i0 = ci(x), j0 = ci(z);
    let h = w.cellGround(i0, j0, x, z);
    for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) {
      if (i === i0 && j === j0) continue;
      const px = clamp(x, cx(i) - C / 2, cx(i) + C / 2), pz = clamp(z, cx(j) - C / 2, cx(j) + C / 2);
      if (Math.hypot(x - px, z - pz) > MOVE.wall) continue;
      if (w.plane(i, j, px, pz) - w.plane(i0, j0, px, pz) < 0.3) continue;
      const g = w.cellGround(i, j, px, pz);
      if (g <= y + MOVE.step && g > h) h = g;
    }
    for (const d of w.decks) if (d.y > h && d.y <= y + MOVE.step && Math.abs(x - d.x) <= d.hw && Math.abs(z - d.z) <= d.hd) h = d.y;
    for (const n of w.near(x, z)) { const p = w.pillars[n]; if (p.stand && p.y1 > h && p.y1 <= y + MOVE.step && Math.hypot(x - p.x, z - p.z) < p.r) h = p.y1; }
    return h;
  }

  /** Steep ground next to (x, z), within `reach` of the walker's middle, higher than a step above y. */
  private walls(x: number, z: number, y: number, reach: number): Wall[] {
    const w = this.isle.world, i0 = ci(x), j0 = ci(z), out: Wall[] = [];
    for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) {
      if (i === i0 && j === j0) continue;
      const px = clamp(x, cx(i) - C / 2, cx(i) + C / 2), pz = clamp(z, cx(j) - C / 2, cx(j) + C / 2), d = Math.hypot(x - px, z - pz);
      if (d > reach) continue;
      const pl = w.plane(i, j, px, pz);
      if (pl - w.plane(i0, j0, px, pz) < 0.45) continue;
      const g = w.cellGround(i, j, px, pz);
      if (g - y <= MOVE.step) continue;
      // squeezed onto the edge itself: push straight out of that cell
      let nx = x - px, nz = z - pz;
      if (d < 1e-4) { nx = i < i0 ? 1 : i > i0 ? -1 : 0; nz = j < j0 ? 1 : j > j0 ? -1 : 0; }
      const l = Math.hypot(nx, nz) || 1;
      out.push({ i, j, top: g, nx: nx / l, nz: nz / l, d, px, pz });
    }
    return out;
  }

  /** Pushes the walker out of cliffs and solid things; returns what it leans on the most. */
  private collide(r: number, inx: number, inz: number): { wall: Wall | null; pillar: Pillar | null } {
    const w = this.isle.world;
    let wall: Wall | null = null, wp = 0.35, pillar: Pillar | null = null, pp = 0.35;
    for (let pass = 0; pass < 2; pass++) {
      for (const o of this.walls(this.x, this.z, this.y, MOVE.wall + r)) {
        const push = MOVE.wall + r - o.d;
        if (push <= 0) continue;
        this.x += o.nx * push; this.z += o.nz * push;
        const vn = this.vx * o.nx + this.vz * o.nz;
        if (vn < 0) { this.vx -= vn * o.nx; this.vz -= vn * o.nz; }
        const lean = -(inx * o.nx + inz * o.nz);
        if (lean > wp) { wp = lean; wall = o; }
      }
      for (const n of w.near(this.x, this.z)) {
        const p = w.pillars[n];
        if (this.y >= p.y1 - (p.stand ? MOVE.step : 0) || this.y + 1.6 < p.y0) continue;
        const dx = this.x - p.x, dz = this.z - p.z, d = Math.hypot(dx, dz), need = p.r + r;
        if (d >= need) continue;
        const nx = d > 1e-4 ? dx / d : 1, nz = d > 1e-4 ? dz / d : 0;
        this.x = p.x + nx * need; this.z = p.z + nz * need;
        const vn = this.vx * nx + this.vz * nz;
        if (p.prick && this.hurtT > 0.9 && this.mode !== 'ride') { this.hurtT = 0; this.stamina = Math.max(0, this.stamina - 28); this.vx = nx * 6; this.vz = nz * 6; this.vy = Math.max(this.vy, 3.5); if (this.mode === 'ground') this.toAir(); this.events.push({ e: 'prick' }); } else if (vn < 0) { this.vx -= vn * nx; this.vz -= vn * nz; }
        const lean = -(inx * nx + inz * nz);
        if (lean > pp) { pp = lean; pillar = p; }
      }
    }
    // the edge of the world: a current pushes back
    const lim = HALF - 7;
    if (Math.abs(this.x) > lim || Math.abs(this.z) > lim) { this.x = clamp(this.x, -lim, lim); this.z = clamp(this.z, -lim, lim); if (this.edgeT <= 0) { this.edgeT = 8; this.events.push({ e: 'edge' }); } }
    return { wall, pillar };
  }

  private startVault(tx: number, ty: number, tz: number, dur: number): void {
    this.vault = { t: 0, dur, fx: this.x, fy: this.y, fz: this.z, tx, ty, tz, back: this.mode === 'ride' ? 'ride' : 'ground' };
    this.mode = 'vault'; this.pushT = 0; this.vx = this.vy = this.vz = 0;
  }

  private toAir(): void { this.mode = 'air'; this.peak = this.y; }

  // ---------------------------------------------------------------- one step

  step(i: Input, dt = STEP): void {
    if (this.over) return;
    this.time += dt;
    this.hurtT += dt; this.safeT = Math.max(0, this.safeT - dt); this.edgeT -= dt; this.regripT -= dt;
    this.buffer = i.jump ? MOVE.buffer : this.buffer - dt;
    const len = Math.hypot(i.x, i.z), ix = len > 1 ? i.x / len : i.x, iz = len > 1 ? i.z / len : i.z, amt = Math.min(1, len);
    this.prompt = this.findPrompt();
    if (i.use) this.use();
    if (this.over) return;
    switch (this.mode) {
      case 'vault': this.stepVault(dt); break;
      case 'climb': this.stepClimb(ix, iz, amt, i, dt); break;
      case 'swim': this.stepSwim(ix, iz, amt, i, dt); break;
      case 'canoe': this.stepCanoe(ix, iz, amt, dt); break;
      default: this.stepWalk(ix, iz, amt, i, dt);
    }
    // the breath comes back on firm ground
    const using = this.mode === 'climb' || this.mode === 'swim' || (this.sprinting && this.mode === 'ground');
    if (using) this.waitT = STAMINA.wait; else if ((this.waitT -= dt) <= 0 && this.mode !== 'air' && this.mode !== 'glide') this.stamina = Math.min(this.maxStamina, this.stamina + STAMINA.regen * dt);
    if (this.tired && this.stamina > this.maxStamina * 0.3) this.tired = false;
    this.pickUp();
    this.around(dt);
    this.clock();
  }

  private tireOut(): void { this.stamina = 0; if (!this.tired) { this.tired = true; this.events.push({ e: 'tired' }); } }

  private stepVault(dt: number): void {
    const v = this.vault;
    v.t += dt / v.dur;
    const k = Math.min(1, v.t), up = smooth(0, 0.62, k), on = smooth(0.3, 1, k);
    this.x = lerp(v.fx, v.tx, on); this.z = lerp(v.fz, v.tz, on);
    this.y = lerp(v.fy, v.ty, up) + Math.sin(Math.PI * k) * 0.18;
    this.yaw += wrapPi(Math.atan2(v.tx - v.fx, v.tz - v.fz) - this.yaw) * Math.min(1, dt * 14);
    if (k < 1) return;
    this.mode = v.back; this.y = this.support(this.x, this.z, v.ty + 0.1); this.peak = this.y;
    if (this.onHorse >= 0) this.mode = 'ride';
  }

  /** On foot, on a horse, in the air and under the leaf. */
  private stepWalk(ix: number, iz: number, amt: number, i: Input, dt: number): void {
    const w = this.isle.world, ride = this.onHorse >= 0, ground = this.mode === 'ground' || this.mode === 'ride', glide = this.mode === 'glide';
    const r = ride ? 0.8 : MOVE.radius;
    this.sprinting = ground && i.sprint && amt > 0.4 && (ride || (!this.tired && this.stamina > 0));
    const water = w.waterAt(this.x, this.z), deep = water > -90 ? water - this.y : 0;
    let top = ride ? (this.sprinting ? MOVE.horseSprint : MOVE.horse) : this.sprinting ? MOVE.sprint : MOVE.run;
    if (amt < 0.55) top = ride ? MOVE.horse * 0.4 : MOVE.walk;
    if (ground && deep > 0.35) top *= 0.62;
    if (glide) {
      // the leaf turns towards where you lean and never stands still
      const want = amt > 0.15 ? Math.atan2(ix, iz) : this.yaw;
      this.yaw += clamp(wrapPi(want - this.yaw), -MOVE.glideTurn * dt, MOVE.glideTurn * dt);
      const sp = lerp(this.speed, amt > 0.15 ? MOVE.glideSpeed : MOVE.glideSpeed * 0.62, Math.min(1, dt * 1.8));
      this.vx = Math.sin(this.yaw) * sp; this.vz = Math.cos(this.yaw) * sp;
      let sink = -MOVE.glideSink;
      for (const v of this.isle.vents) { const d = Math.hypot(this.x - v.x, this.z - v.z); if (d < v.r + 0.8 && this.y < v.top) sink = MOVE.updraft * smooth(0, 4, v.top - this.y); }
      this.vy = lerp(this.vy, sink, Math.min(1, dt * (sink > 0 ? 3.4 : 2.6)));
      this.peak = this.y;
    } else {
      const acc = ground ? (amt > 0.05 ? MOVE.accel * (ride ? 0.55 : 1) : MOVE.friction * (ride ? 0.5 : 1)) : amt > 0.05 ? MOVE.airAccel : 1.5;
      const tx = ix * (amt > 0.05 ? top / Math.max(amt, 0.01) : 0) * (amt < 0.55 ? 1 : amt), tz = iz * (amt > 0.05 ? top / Math.max(amt, 0.01) : 0) * (amt < 0.55 ? 1 : amt);
      const dx = tx - this.vx, dz = tz - this.vz, d = Math.hypot(dx, dz), m = Math.min(d, acc * dt);
      if (d > 1e-5) { this.vx += (dx / d) * m; this.vz += (dz / d) * m; }
      if (amt > 0.05) {
        const want = Math.atan2(ix, iz), rate = ride ? MOVE.horseTurn : ground ? 13 : 6;
        this.yaw += clamp(wrapPi(want - this.yaw), -rate * dt, rate * dt);
      }
      if (!ground) this.vy = Math.max(-MOVE.maxFall, this.vy - MOVE.gravity * (this.vy > 0 && !i.jumpHeld && this.leap <= 0 ? 1.7 : 1) * dt);
      this.leap = Math.max(0, this.leap - dt);
    }
    if (this.sprinting && !ride) { this.stamina -= STAMINA.sprint * dt; if (this.stamina <= 0) this.tireOut(); }

    const steps = this.speed > 11 ? 2 : 1;
    let hit: { wall: Wall | null; pillar: Pillar | null } = { wall: null, pillar: null };
    for (let s = 0; s < steps; s++) { this.x += (this.vx * dt) / steps; this.z += (this.vz * dt) / steps; hit = this.collide(r, ix, iz); }
    if ((this.mode as Mode) === 'air' && ground) return; // knocked off its feet

    if (ground) {
      const h = this.support(this.x, this.z, this.y);
      if (h < this.y - 0.7) { this.coyote = MOVE.coyote; if (ride) this.y = Math.max(h, this.y); this.toAir(); this.vy = 0; } else { this.y = h; this.coyote = MOVE.coyote; this.peak = h; }
      this.footfall(dt);
      if ((this.safeAt += dt) > 0.4 && h > (water > -90 ? water - 0.6 : -99) && this.balls.every((b) => !b.on || Math.hypot(b.x - this.x, b.z - this.z) > 9)) { this.safeAt = 0; this.safe = { x: this.x, y: this.y, z: this.z }; }
      const b = this.bouncer();
      if (b) { this.vy = MOVE.bounce; this.leap = 0.5; this.toAir(); this.mode = 'air'; this.coyote = 0; this.events.push({ e: 'bounce' }); return; }
      // clambering and climbing: leaning on a wall for a moment is enough
      if (hit.wall) this.lean(hit.wall, ride, ground, dt);
      else if (hit.pillar && hit.pillar.stand && hit.pillar.r > 0.75 && hit.pillar.y1 - this.y <= MOVE.mantle) {
        if ((this.pushT += dt) > 0.09) { const p = hit.pillar, d = Math.hypot(this.x - p.x, this.z - p.z) || 1, k = Math.max(0, p.r - 0.6) / d; this.startVault(p.x + (this.x - p.x) * k, p.y1, p.z + (this.z - p.z) * k, 0.3); return; }
      } else this.pushT = 0;
    } else {
      this.y += this.vy * dt;
      this.coyote -= dt;
      this.peak = Math.max(this.peak, this.y);
      if (hit.wall && this.regripT <= 0 && !ride) this.lean(hit.wall, false, false, dt); else this.pushT = 0;
      if ((this.mode as Mode) === 'vault' || (this.mode as Mode) === 'climb') return;
      const h = this.support(this.x, this.z, this.vy > 0 ? this.y - MOVE.step : this.y);
      if (this.y <= h && this.vy <= 0) this.land(h, ride);
    }
    if ((this.mode as Mode) === 'vault' || (this.mode as Mode) === 'climb') return;

    // jump, then the leaf
    if (this.buffer > 0) {
      if ((this.mode === 'ground' || this.mode === 'ride' || this.coyote > 0) && this.vy <= 0.01) {
        this.buffer = 0; this.coyote = 0; this.vy = ride ? MOVE.horseJump : MOVE.jump; this.leap = 0; this.toAir(); this.events.push({ e: 'jump' });
      } else if (i.jump && !ride && this.leaf && (this.mode === 'air' || this.mode === 'glide')) {
        this.buffer = 0;
        if (this.mode === 'glide') { this.mode = 'air'; this.peak = this.y; } else { this.mode = 'glide'; this.vy = Math.max(this.vy, -3); this.events.push({ e: 'leaf' }); }
      }
    }
    this.checkWater(ride);
  }

  /** Leaning on a wall: a low one is clambered over, a high one is climbed. */
  private lean(o: Wall, ride: boolean, ground: boolean, dt: number): void {
    const rise = o.top - this.y;
    if (rise <= MOVE.mantle || (!ground && rise < 1.9)) {
      if ((this.pushT += dt) < (ground ? 0.07 : 0)) return;
      this.startVault(o.px - o.nx * 0.55, o.top, o.pz - o.nz * 0.55, 0.2 + rise * 0.07);
    } else if (!ride && !this.tired && this.stamina > 6) {
      if ((this.pushT += dt) < (ground ? 0.14 : 0.02)) return;
      this.mode = 'climb'; this.wall = { nx: o.nx, nz: o.nz, top: o.top }; this.vx = this.vy = this.vz = 0; this.pushT = 0; this.leap = 0;
      this.y += ground ? 0.25 : 0;
      this.events.push({ e: 'regrip' });
    }
  }

  private stepClimb(ix: number, iz: number, amt: number, i: Input, dt: number): void {
    const w0 = this.wall, up = -(ix * w0.nx + iz * w0.nz), tx = -w0.nz, tz = w0.nx, side = ix * tx + iz * tz;
    this.leap = Math.max(0, this.leap - dt);
    this.climbMove = amt > 0.15 || this.leap > 0 ? 1 : 0;
    this.stamina -= (this.climbMove ? STAMINA.climb : STAMINA.hang) * dt;
    const ox = this.x, oz = this.z, oy = this.y;
    this.y += (Math.abs(up) > 0.2 ? up : 0) * MOVE.climb * dt + (this.leap > 0 ? (MOVE.climbLeap / 0.24) * dt : 0);
    if (Math.abs(side) > 0.25) { this.x += tx * side * MOVE.climbSide * dt; this.z += tz * side * MOVE.climbSide * dt; }
    // the wall is still there?
    const near = this.walls(this.x, this.z, Math.min(this.y, oy), MOVE.wall + MOVE.radius + 0.4);
    let best: Wall | null = null, bs = 0.3;
    for (const o of near) { const s = o.nx * w0.nx + o.nz * w0.nz + (Math.abs(side) > 0.25 ? (o.top - this.y > 1 ? 0.1 : 0) : 0); if (s > bs) { bs = s; best = o; } }
    if (!best) { this.x = ox; this.z = oz; if (this.y >= w0.top - 0.4) { this.startVault(this.x - w0.nx * 1.6, w0.top, this.z - w0.nz * 1.6, 0.3); } return; }
    const k = Math.min(1, dt * 12);
    let nx = lerp(w0.nx, best.nx, k), nz = lerp(w0.nz, best.nz, k);
    const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    this.wall = { nx, nz, top: best.top };
    const off = MOVE.wall + MOVE.radius - best.d;
    this.x += best.nx * off; this.z += best.nz * off;
    // never through another wall or a rock
    const saveY = this.y;
    this.collide(MOVE.radius, 0, 0);
    if ((this.mode as Mode) !== 'climb') return;
    this.y = saveY;
    this.yaw += wrapPi(Math.atan2(-nx, -nz) - this.yaw) * Math.min(1, dt * 14);
    this.vx = this.vz = 0; this.peak = this.y;
    if (best.top - this.y < 1.25 && (up > 0.2 || this.leap > 0)) { this.startVault(best.px - best.nx * 0.55, best.top, best.pz - best.nz * 0.55, 0.34); return; }
    const h = this.support(this.x, this.z, this.y);
    if (this.y <= h) { this.y = h; if (up < -0.2) { this.mode = 'ground'; return; } }
    if (this.stamina <= 0) { this.tireOut(); this.fallOff(1.5); return; }
    if (i.jump) {
      this.buffer = 0;
      if (up < -0.35) { this.vx = nx * 6.5; this.vz = nz * 6.5; this.vy = 7; this.yaw = Math.atan2(nx, nz); this.toAir(); this.regripT = 0.35; this.events.push({ e: 'jump' }); } else if (this.leap <= 0) { this.leap = 0.24; this.stamina -= STAMINA.leap; this.events.push({ e: 'jump' }); }
    }
    this.checkWater(false);
  }

  /** Lets go of the wall. */
  private fallOff(v: number): void { this.vx = this.wall.nx * v; this.vz = this.wall.nz * v; this.vy = 0; this.toAir(); this.regripT = 0.6; }

  private bouncer(): Pillar | null {
    const w = this.isle.world;
    for (const n of w.near(this.x, this.z)) { const p = w.pillars[n]; if (p.bounce && Math.abs(this.y - p.y1) < 0.05 && Math.hypot(this.x - p.x, this.z - p.z) < p.r) return p; }
    return null;
  }

  private footfall(dt: number): void {
    if (this.speed < 1) { this.stepT = 0.1; return; }
    if ((this.stepT -= dt * this.speed) <= 0) { this.stepT = this.onHorse >= 0 ? 2.6 : 2.1; this.events.push({ e: 'step' }); }
  }

  private land(h: number, ride: boolean): void {
    const drop = this.peak - h, glide = this.mode === 'glide';
    this.y = h; this.mode = ride ? 'ride' : 'ground'; this.peak = h;
    const water = this.isle.world.waterAt(this.x, this.z), soft = water > h + 0.7;
    const b = this.bouncer();
    if (b) { this.vy = MOVE.bounce; this.leap = 0.5; this.toAir(); this.events.push({ e: 'bounce' }); return; }
    this.vy = 0;
    if (!soft && !glide && drop > this.tune.fall * (ride ? 1.3 : 1)) { this.falls++; this.hurt('fall', drop > this.tune.fall * 1.9 ? 2 : 1); } else if (drop > 0.8 || glide) this.events.push({ e: 'land' });
  }

  private checkWater(ride: boolean): void {
    if (this.mode === 'climb' || this.mode === 'vault') return;
    const w = this.isle.world, h = w.waterAt(this.x, this.z);
    if (h < -90) return;
    const bed = w.ground(this.x, this.z);
    if (h - bed <= MOVE.wade || this.y > h - (this.mode === 'ground' ? MOVE.wade : 0.75)) return;
    if (ride) { // a horse turns back from deep water
      const hs = this.horses[this.onHorse]; this.x = this.safe.x; this.z = this.safe.z; this.y = this.safe.y; hs.x = this.x; hs.z = this.z; this.vx *= -0.3; this.vz *= -0.3; this.mode = 'ride'; return;
    }
    const fast = this.vy < -4;
    this.mode = 'swim'; this.y = h - 0.95; this.vy = 0; this.vx *= 0.5; this.vz *= 0.5; this.peak = this.y;
    if (fast || this.speed > 3) this.events.push({ e: 'splash' });
  }

  private stepSwim(ix: number, iz: number, amt: number, i: Input, dt: number): void {
    const w = this.isle.world, h = w.waterAt(this.x, this.z), k = Math.min(1, dt * 5);
    const quick = i.sprint && this.stamina > 0 ? 1.4 : 1;
    this.vx = lerp(this.vx, ix * MOVE.swim * quick, k); this.vz = lerp(this.vz, iz * MOVE.swim * quick, k);
    if (amt > 0.05) this.yaw += clamp(wrapPi(Math.atan2(ix, iz) - this.yaw), -6 * dt, 6 * dt);
    this.stamina -= STAMINA.swim * (amt > 0.05 ? quick * quick : 0.25) * dt;
    this.x += this.vx * dt; this.z += this.vz * dt;
    const hit = this.collide(MOVE.radius, ix, iz);
    if (h > -90) this.y = lerp(this.y, h - 0.95, Math.min(1, dt * 10));
    this.peak = this.y;
    const now = w.waterAt(this.x, this.z), g = this.support(this.x, this.z, this.y);
    if (now < -90 || now - g < MOVE.wade - 0.1) { this.mode = 'ground'; this.y = Math.max(this.y, g); return; }
    if (hit.wall) {
      const rise = hit.wall.top - this.y;
      if (rise <= MOVE.mantle + 0.4) { if ((this.pushT += dt) > 0.1) this.startVault(hit.wall.px - hit.wall.nx * 0.55, hit.wall.top, hit.wall.pz - hit.wall.nz * 0.55, 0.4); return; }
      if (!this.tired && this.stamina > 10 && (this.pushT += dt) > 0.12) { this.mode = 'climb'; this.wall = { nx: hit.wall.nx, nz: hit.wall.nz, top: hit.wall.top }; this.y += 0.7; this.pushT = 0; this.vx = this.vz = 0; this.events.push({ e: 'regrip' }); return; }
    } else this.pushT = 0;
    if (this.buffer > 0) { // a little leap out of the water (onto a jetty, a rock, a bank)
      this.buffer = 0; this.vy = 7.4; this.y += 0.1; this.toAir(); this.stamina -= 6; this.events.push({ e: 'jump' }); return;
    }
    if (this.stamina <= 0) { this.tireOut(); this.hurt('drown', 1); if (!this.over) { const s = this.safe; this.place(s.x, s.z, this.yaw, s.y); this.stamina = this.maxStamina * 0.5; this.tired = false; } }
  }

  // ---------------------------------------------------------------- canoes and horses

  private afloat(x: number, z: number): boolean { return this.isle.world.coastDist(x, z) < -2.6 && Math.abs(x) < HALF - 7 && Math.abs(z) < HALF - 7; }

  private stepCanoe(ix: number, iz: number, amt: number, dt: number): void {
    const b = this.boats[this.inBoat];
    let thrust = 0;
    if (amt > 0.1) {
      const d = wrapPi(Math.atan2(ix, iz) - b.rot);
      b.rot += clamp(d, -MOVE.canoeTurn * dt, MOVE.canoeTurn * dt);
      thrust = Math.max(0, Math.cos(d)) * amt;
    }
    b.v = clamp(b.v + (thrust * MOVE.canoeAccel - b.v * 0.42 - (thrust ? 0 : Math.sign(b.v) * 0.4)) * dt, 0, MOVE.canoe);
    if (thrust > 0 && (this.stepT -= dt * (0.6 + b.v * 0.12)) <= 0) { this.stepT = 0.75; this.events.push({ e: 'splash' }); }
    const nx = b.x + Math.sin(b.rot) * b.v * dt, nz = b.z + Math.cos(b.rot) * b.v * dt, bx = Math.sin(b.rot) * 1.6, bz = Math.cos(b.rot) * 1.6;
    if (this.afloat(nx, nz) && this.afloat(nx + bx, nz + bz)) { b.x = nx; b.z = nz; } else {
      b.v *= Math.pow(0.02, dt);
      const w = this.isle.world, e = 1.5, gx = w.coastDist(nx + e, nz) - w.coastDist(nx - e, nz), gz = w.coastDist(nx, nz + e) - w.coastDist(nx, nz - e), l = Math.hypot(gx, gz) || 1;
      const sx = nx - (gx / l) * 1.6 * dt, sz = nz - (gz / l) * 1.6 * dt;
      if (Math.abs(sx) < HALF - 7 && Math.abs(sz) < HALF - 7 && w.coastDist(sx, sz) < -1.6) { b.x = sx; b.z = sz; }
      else if (this.edgeT <= 0 && Math.max(Math.abs(nx), Math.abs(nz)) > HALF - 8) { this.edgeT = 8; this.events.push({ e: 'edge' }); }
    }
    this.x = b.x; this.z = b.z; this.y = 0.05; this.yaw = b.rot; this.vx = Math.sin(b.rot) * b.v; this.vz = Math.cos(b.rot) * b.v; this.peak = this.y;
    if (this.buffer > 0) { this.buffer = 0; this.leaveBoat(); }
  }

  private leaveBoat(): void {
    const w = this.isle.world, b = this.boats[this.inBoat];
    let best = 99, tx = 0, tz = 0, ty = 0;
    for (let a = 0; a < 24; a++) for (let r = 2; r <= 9; r += 0.5) {
      const x = b.x + Math.sin(a * 0.2618) * r, z = b.z + Math.cos(a * 0.2618) * r, y = this.support(x, z, 1.4);
      if (y > -0.55 && y < 1.7 && r < best && w.level(ci(x), ci(z)) <= 1) { best = r; tx = x; tz = z; ty = y; }
    }
    this.inBoat = -1; b.v = 0;
    if (best < 9) { this.mode = 'ground'; this.startVault(tx, ty, tz, 0.35 + best * 0.05); this.events.push({ e: 'ashore' }); } else { this.x += Math.cos(b.rot) * 1.6; this.z -= Math.sin(b.rot) * 1.6; this.mode = 'swim'; this.y = -0.95; this.events.push({ e: 'splash' }); }
  }

  /** Off the horse or out of the canoe at once (before the walker is put somewhere else). */
  leaveAll(): void { if (this.onHorse >= 0) { const h = this.horses[this.onHorse]; h.x = h.home.x = h.tx = this.x; h.z = h.home.z = h.tz = this.z; h.y = this.y; h.speed = 0; this.onHorse = -1; } if (this.inBoat >= 0) { this.boats[this.inBoat].v = 0; this.inBoat = -1; } this.mode = 'ground'; }

  private dismount(): void {
    const h = this.horses[this.onHorse];
    h.x = h.home.x = h.tx = this.x; h.z = h.home.z = h.tz = this.z; h.y = this.y; h.rot = this.yaw; h.wait = 4; h.speed = 0;
    this.onHorse = -1; this.x += Math.cos(this.yaw) * 1.3; this.z -= Math.sin(this.yaw) * 1.3;
    this.y = this.support(this.x, this.z, this.y + 0.4); this.mode = 'ground'; this.collide(MOVE.radius, 0, 0); this.peak = this.y;
    this.events.push({ e: 'dismount' });
  }

  // ---------------------------------------------------------------- using things

  /** What the USE button would do here. */
  private findPrompt(): Prompt | null {
    const m = this.mode, is = this.isle;
    if (m === 'canoe' || m === 'ride') return { kind: 'leave' };
    if (m === 'climb' || m === 'glide' || m === 'vault') return null;
    let best: Prompt | null = null, bd = 99;
    const look = (x: number, y: number, z: number, r: number, p: () => Prompt | null, bias = 0): void => { const d = Math.hypot(x - this.x, z - this.z); if (d < r && Math.abs(y - this.y) < 2.4 && d + bias < bd) { const q = p(); if (q) { bd = d + bias; best = q; } } };
    this.boats.forEach((b, n) => look(b.x, 0, b.z, 3.6, () => ({ kind: 'board', n })));
    if (m === 'swim') return best;
    is.stones.forEach((s, n) => { if (!this.stones.has(n)) look(s.x, s.y, s.z, 3.4, () => ({ kind: 'light', n, ok: this.carried >= STONE_COST }), -1); });
    if (!this.treeLit) look(is.tree.x, is.tree.y, is.tree.z, 6, () => ({ kind: 'tree', ok: this.stones.size === 6 && this.carried >= TREE_COST }), -4);
    is.chests.forEach((s, n) => { if (!this.chests.has(n)) look(s.x, s.y, s.z, 2.4, () => ({ kind: 'open', n })); });
    is.npcs.forEach((s, n) => look(s.x, s.y, s.z, 2.9, () => ({ kind: 'talk', n }), -0.6));
    is.camps.forEach((s, n) => look(s.x, s.y, s.z, 2.6, () => ({ kind: 'rest', n })));
    this.horses.forEach((h, n) => look(h.x, h.y, h.z, 2.8, () => ({ kind: 'ride', n })));
    return best;
  }

  private use(): void {
    if (this.mode === 'climb') { this.fallOff(2); this.events.push({ e: 'letgo' }); return; }
    if (this.mode === 'glide') { this.mode = 'air'; this.peak = this.y; return; }
    const p = this.prompt;
    if (!p) return;
    switch (p.kind) {
      case 'light': this.light(p.n); break;
      case 'tree': this.lightTree(); break;
      case 'open': this.open(p.n); break;
      case 'talk': this.talk(p.n); break;
      case 'rest': this.rest(p.n); break;
      case 'ride': { const h = this.horses[p.n]; this.onHorse = p.n; this.mode = 'ride'; this.x = h.x; this.z = h.z; this.y = h.y; this.yaw = h.rot; this.vx = this.vz = 0; this.events.push({ e: 'mount' }); break; }
      case 'board': { const b = this.boats[p.n]; this.inBoat = p.n; this.mode = 'canoe'; b.v = 0; this.x = b.x; this.z = b.z; this.y = 0.05; this.stamina = Math.max(this.stamina, 1); this.events.push({ e: 'board' }); break; }
      case 'leave': if (this.mode === 'ride') this.dismount(); else this.leaveBoat(); break;
    }
  }

  private light(n: number): void {
    if (this.carried < STONE_COST) { this.events.push({ e: 'denied', why: 'flies' }); return; }
    this.spent += STONE_COST; this.stones.add(n);
    const first = !this.leaf;
    this.leaf = true; this.hearts = this.maxHearts; this.stamina = this.maxStamina;
    this.events.push({ e: 'stone', n, first });
    this.points(SCORE.stone);
  }

  private lightTree(): void {
    if (this.stones.size < 6) { this.events.push({ e: 'denied', why: 'stones' }); return; }
    if (this.carried < TREE_COST) { this.events.push({ e: 'denied', why: 'flies' }); return; }
    this.spent += TREE_COST; this.treeLit = true; this.over = true;
    this.points(SCORE.tree);
    this.events.push({ e: 'tree' });
  }

  private open(n: number): void {
    this.chests.add(n);
    const heart = n % 4 === 1;
    if (heart) { this.maxHearts++; this.hearts = this.maxHearts; } else this.bonus += 2;
    this.events.push({ e: 'chest', n, heart });
    this.points(SCORE.chest);
  }

  private rest(n: number): void {
    this.hearts = this.maxHearts; this.stamina = this.maxStamina; this.camp = n; this.tired = false;
    this.time += DAY_SECONDS * 0.05;
    this.events.push({ e: 'rest', n });
  }

  private reward(t: TaskId): void { this.tasks[t] = 3; this.bonus += 3; this.events.push({ e: 'task', id: t }); this.points(SCORE.task); }

  private talk(n: number): void {
    const p: Npc = this.isle.npcs[n], say = (line: string): void => { this.events.push({ e: 'talk', npc: n, line }); };
    if (!p.task) { say(this.stones.size === 6 ? 'keeper3' : this.stones.size > 0 ? 'keeper2' : this.said.has('keeper1') ? 'keeper1b' : 'keeper1'); this.said.add('keeper1'); return; }
    const t = p.task;
    if (this.tasks[t] === 0) { this.tasks[t] = 1; if (t === 'dog' && this.dogHome()) this.tasks[t] = 1; say(t + '1'); } else if (this.tasks[t] === 1) say(t + '2'); else if (this.tasks[t] === 2) { this.reward(t); say(t + '3'); } else if (this.isCourse(t) && !this.said.has(t + '3')) { this.said.add(t + '3'); say(t + '3'); } else say(t + '4');
  }
  private dogHome(): boolean { const r = this.isle.npcs.find((n) => n.task === 'dog')!; return Math.hypot(this.dog.x - r.x, this.dog.z - r.z) < 7; }

  // ---------------------------------------------------------------- finding things

  private pickUp(): void {
    const is = this.isle, near = (s: { x: number; y: number; z: number }, r: number): boolean => { const dx = s.x - this.x, dz = s.z - this.z; if (dx * dx + dz * dz > r * r) return false; const dy = s.y - (this.y + 0.9); return dx * dx + dz * dz + dy * dy < r * r; };
    const reach = this.mode === 'canoe' || this.mode === 'ride' || this.mode === 'glide' ? 2.3 : 1.5;
    for (const f of is.flies) if (!this.flies.has(f.id) && near(f, reach)) { this.flies.add(f.id); this.events.push({ e: 'fly', n: f.id }); this.points(SCORE.firefly); }
    is.acorns.forEach((a, n) => { if (!this.acorns.has(n) && near({ x: a.x, y: a.y + 0.8, z: a.z }, reach)) { this.acorns.add(n); this.stamina = this.maxStamina; this.events.push({ e: 'acorn', n }); this.points(SCORE.acorn); } });
    for (const t of ['farm', 'soup'] as const) if (this.tasks[t] === 1) is.items[t].forEach((s, n) => {
      if (this.items.has(t + n) || !near({ x: s.x, y: s.y + 0.6, z: s.z }, 1.7)) return;
      this.items.add(t + n);
      const left = is.items[t].filter((_s, q) => !this.items.has(t + q)).length;
      this.events.push({ e: 'item', id: t, left });
      if (!left) this.tasks[t] = 2;
    });
    // the courses: the first gate starts the clock
    for (const id of ['row', 'run', 'glide'] as const) {
      if (this.tasks[id] !== 1) continue;
      const c = is.courses[id], on = this.course?.id === id ? this.course : null, next = on ? on.next : 0, g = c.gates[next];
      const r = id === 'row' ? 3.6 : id === 'run' ? 2.6 : 3;
      if (id === 'row' && this.mode !== 'canoe') continue;
      if (Math.hypot(g.x - this.x, g.z - this.z) > r || Math.abs(g.y - (this.y + 0.9)) > (id === 'row' ? 9 : 3)) continue;
      if (id === 'glide' && next > 0 && this.mode !== 'glide' && next < c.gates.length - 1) continue;
      if (!on) this.course = { id, next: 1, left: c.time }; else on.next++;
      this.events.push({ e: 'gate', id, n: next + 1, of: c.gates.length });
      if (next + 1 >= c.gates.length) { this.course = null; this.reward(id); }
    }
    const r = is.world.regionAt(this.x, this.z);
    if (r !== this.region && this.mode !== 'canoe' && is.world.level(ci(this.x), ci(this.z)) > 0) { this.region = r; if (!this.regions.has(r)) { this.regions.add(r); this.events.push({ e: 'region', r }); this.points(SCORE.region); } }
  }

  // ---------------------------------------------------------------- the others

  private hurt(why: 'fall' | 'bees' | 'boulder' | 'drown', n: number): void {
    if (this.safeT > 0 && why !== 'fall' && why !== 'drown') return;
    this.hearts = Math.max(0, this.hearts - n); this.safeT = 1.8; this.hurtT = 0;
    this.events.push({ e: 'hurt', why });
    if (this.hearts <= 0) { this.over = true; this.events.push({ e: 'lost', why: 'hearts' }); }
  }

  /** The rewarded continue: back at the last camp with every heart. */
  revive(): void {
    const c = this.isle.camps[this.camp];
    this.over = false; this.hearts = this.maxHearts; this.safeT = 3; this.stamina = this.maxStamina; this.tired = false; this.course = null;
    if (this.inBoat >= 0) this.inBoat = -1;
    if (this.onHorse >= 0) this.onHorse = -1;
    // a night that was too long gets one more day
    if (this.day > this.tune.days) this.time = (this.tune.days - 1) * DAY_SECONDS + 1;
    this.place(c.x + Math.sin(c.rot + 0.9) * 3, c.z + Math.cos(c.rot + 0.9) * 3, c.rot + Math.PI);
    for (const s of this.swarms) s.angry = 0;
  }

  /** Walks a beast towards (tx, tz) over ground it can step on; it slides along what it cannot. */
  private walkBeast(b: Beast, speed: number, dt: number, hop = 1.2): void {
    const dx = b.tx - b.x, dz = b.tz - b.z, d = Math.hypot(dx, dz);
    b.speed = lerp(b.speed, d > 0.3 ? speed : 0, Math.min(1, dt * 6));
    if (d <= 0.3 || b.speed < 0.05) return;
    b.rot += clamp(wrapPi(Math.atan2(dx, dz) - b.rot), -5 * dt, 5 * dt);
    const w = this.isle.world, can = (x: number, z: number): boolean => { const g = w.ground(x, z), a = w.waterAt(x, z); return Math.abs(g - b.y) < hop && !(a > g + 0.5) && w.near(x, z).every((n) => { const p = w.pillars[n]; return p.y1 < b.y + 0.4 || Math.hypot(p.x - x, p.z - z) > p.r + 0.35; }); };
    const sx = Math.sin(b.rot) * b.speed * dt, sz = Math.cos(b.rot) * b.speed * dt;
    if (can(b.x + sx, b.z + sz)) { b.x += sx; b.z += sz; } else if (can(b.x + sx, b.z)) b.x += sx; else if (can(b.x, b.z + sz)) b.z += sz; else b.wait = Math.min(b.wait, 0.2);
    b.y = lerp(b.y, w.ground(b.x, b.z), Math.min(1, dt * 12));
  }

  private roam(b: Beast, dt: number, far: number, speed: number): void {
    if ((b.wait -= dt) <= 0) {
      const a = (b.x * 12.9898 + b.z * 78.233 + this.time * 3.7) % 6.283, r = far * (0.4 + 0.6 * Math.abs(Math.sin(this.time * 1.3 + b.home.x)));
      b.tx = b.home.x + Math.sin(a) * r; b.tz = b.home.z + Math.cos(a) * r; b.wait = 3 + Math.abs(Math.sin(this.time)) * 4;
    }
    this.walkBeast(b, speed, dt);
  }

  private around(dt: number): void {
    const px = this.x, pz = this.z, loud = this.speed > 4.4 && this.mode !== 'glide';
    this.beasts.forEach((b, n) => {
      const d = Math.hypot(px - b.x, pz - b.z);
      if (d > 90) return;
      if (this.friends.has(n)) { if (d < 7 && d > 2.2 && !loud) { b.tx = px; b.tz = pz; this.walkBeast(b, 1.8, dt); } else this.roam(b, dt, 5, 1.3); return; }
      const level = Math.abs(b.y - this.y) < 3.5;
      if (b.mood === 'flee') { this.walkBeast(b, 6.6, dt, 2.2); if ((b.wait -= dt) <= 0) { b.mood = 'idle'; b.wait = 2; } return; }
      if (d < 7.5 && loud && level) {
        b.mood = 'flee'; b.trust = 0; b.wait = 1.7;
        const l = d || 1; let ax = b.x + ((b.x - px) / l) * 11, az = b.z + ((b.z - pz) / l) * 11;
        if (Math.hypot(ax - b.home.x, az - b.home.z) > 16) { ax = b.home.x; az = b.home.z; }
        b.tx = ax; b.tz = az; this.events.push({ e: 'scared', n }); return;
      }
      if (d < 13 && level && !loud) {
        // it is curious: stand still and it comes to you
        b.mood = 'come'; b.tx = px; b.tz = pz;
        if (d > 2.1 && this.speed < 1.2) this.walkBeast(b, 2.1, dt); else { b.speed = 0; b.rot += clamp(wrapPi(Math.atan2(px - b.x, pz - b.z) - b.rot), -3 * dt, 3 * dt); }
        if (d < 3) { b.trust = Math.min(1, b.trust + dt / 1.6); if (b.trust >= 1) { this.friends.add(n); this.bonus += 1; b.home = { x: b.x, z: b.z }; this.events.push({ e: 'friend', n }); this.points(SCORE.friend); } }
        return;
      }
      b.mood = 'idle'; b.trust = Math.max(0, b.trust - dt * 0.5); this.roam(b, dt, 6, 1.2);
    });
    this.horses.forEach((h, n) => {
      if (n === this.onHorse) { h.x = px; h.z = pz; h.y = this.y; h.rot = this.yaw; h.speed = this.speed; return; }
      if (Math.hypot(px - h.x, pz - h.z) < 90) { if (Math.hypot(px - h.x, pz - h.z) < 5) h.speed = 0; else this.roam(h, dt, 4, 1.3); }
    });
    // the lost dog: found, it follows; near the ranger it is home
    const g = this.dog, dd = Math.hypot(px - g.x, pz - g.z);
    if (this.tasks.dog === 1) {
      if (g.mood !== 'come' && dd < 4.5 && Math.abs(g.y - this.y) < 3) { g.mood = 'come'; this.events.push({ e: 'dog' }); }
      if (g.mood === 'come') {
        if (dd > 26) { g.x = px - Math.sin(this.yaw) * 3; g.z = pz - Math.cos(this.yaw) * 3; g.y = this.isle.world.ground(g.x, g.z); }
        if (dd > 2.4) { g.tx = px; g.tz = pz; this.walkBeast(g, dd > 5 ? 9.5 : 5, dt, 2.4); } else g.speed = 0;
        if (this.dogHome()) { const r = this.isle.npcs.find((n) => n.task === 'dog')!; this.tasks.dog = 2; g.mood = 'idle'; g.home = { x: r.x + 1.8, z: r.z + 1.2 }; }
      } else if (dd < 60) this.roam(g, dt, 3, 1.5);
    } else if (dd < 60) this.roam(g, dt, 2.5, 1.8);
    // bees: they leave a calm walker alone
    this.swarms.forEach((s, n) => {
      const h = this.isle.hives[n], d = Math.hypot(px - h.x, pz - h.z), hy = h.y + 3;
      if (s.angry > 0) {
        s.angry -= dt;
        const dx = px - s.x, dy = this.y + 1 - s.y, dz = pz - s.z, l = Math.hypot(dx, dy, dz) || 1, v = 6.3 * this.tune.bees * dt;
        s.x += (dx / l) * v; s.y += (dy / l) * v; s.z += (dz / l) * v;
        if (this.mode === 'swim' || this.mode === 'canoe' || l > 24) s.angry = 0;
        else if (l < 0.8) { s.angry = 0; s.calm = 6; this.hurt('bees', 1); }
      } else {
        s.calm -= dt;
        s.x = lerp(s.x, h.x, Math.min(1, dt * 1.5)); s.y = lerp(s.y, hy, Math.min(1, dt * 1.5)); s.z = lerp(s.z, h.z, Math.min(1, dt * 1.5));
        if (s.calm <= 0 && Math.abs(this.y - h.y) < 3 && ((d < 5 && loud) || d < 1.2)) { s.angry = 6.5; this.events.push({ e: 'bees', n }); }
      }
    });
    this.isle.boulders.forEach((b, n) => this.rollBall(b, n, dt));
    if (this.course && (this.course.left -= dt) <= 0) { const id = this.course.id; this.course = null; this.events.push({ e: 'courseLost', id }); }
  }

  private rollBall(b: Boulder, n: number, dt: number): void {
    const o = this.balls[n], t = (this.time + b.phase) % b.every, s = t * b.speed;
    o.on = s < b.len;
    if (!o.on) return;
    const k = (s / b.len) * (b.pts.length - 1), q = Math.min(b.pts.length - 2, Math.floor(k)), u = k - q, p0 = b.pts[q], p1 = b.pts[q + 1];
    o.x = lerp(p0.x, p1.x, u); o.z = lerp(p0.z, p1.z, u); o.y = lerp(p0.y, p1.y, u) + b.r + Math.abs(Math.sin(s * 0.9)) * 0.35; o.rot = Math.atan2(p1.x - p0.x, p1.z - p0.z); o.roll = s / b.r;
    if (Math.hypot(o.x - this.x, o.z - this.z) < b.r + 0.45 && Math.abs(o.y - (this.y + 0.8)) < b.r + 0.7 && this.safeT <= 0 && this.mode !== 'vault') {
      this.hurt('boulder', 1);
      const a = o.rot + (Math.sin(o.rot) * (this.z - o.z) - Math.cos(o.rot) * (this.x - o.x) > 0 ? -1.1 : 1.1);
      if (this.mode === 'ride') this.dismount();
      this.vx = Math.sin(a) * 7; this.vz = Math.cos(a) * 7; this.vy = 5; this.toAir(); void dt;
    }
  }

  private clock(): void {
    if (this.night !== this.wasNight) { this.wasNight = this.night; if (this.night) this.events.push({ e: 'dusk' }); }
    if (this.day !== this.day0) {
      this.day0 = this.day;
      if (this.day > this.tune.days) { this.over = true; this.events.push({ e: 'lost', why: 'days' }); } else this.events.push({ e: 'dawn', day: this.day });
    }
  }
}
