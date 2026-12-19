// Brick Builders: the race, simulated at a fixed 60 Hz with no Phaser and no three.js (the view draws
// it, balance.ts runs it headless). The island is a studded baseplate in the shape of a rounded
// cross: the brick hopper in the middle, a plot on each arm (yours nearest the camera, +z).
//   - The hopper pops bricks out in arcs, only bricks some builder's active layer still lacks (the
//     builder picked by weight: Easy and the Hopper Luck upgrade favour you), each roughly towards
//     the side of the builder it was meant for. Now and then it tosses studs and power-ups.
//   - Builders walk over a brick to pick it up (one at a time), carry it to their plot and deliver
//     it from the plot's edge: a matching ghost of the active layer takes it (it flies in and
//     snaps). A brick that fits nowhere stays in your hands; DROP tosses it away and anyone may
//     take it. Layers complete bottom-up; the first builder to finish the blueprint wins the race.
//   - Rivals are AI builders: they go for the nearest brick their layer needs, carry it home,
//     keep apart softly and never take a brick from anyone's hands. Their speed and reactions
//     grow with the level (TUNING).
//   - Hazards (non-violent): puddles slow you, a sprinkler's jet, a beach ball or a wind-up toy car
//     makes a carrier fumble (the brick drops nearby), conveyor strips carry everyone along.
//   - Power-ups (yours only): Sneakers (faster), Magnet (bricks you need drift to you), Tea Break
//     (the rivals sit down for a few seconds).
import {
  DT, STUD, BRICK_H, HERO, POWER, UP, SHAPES, typeOf, rivalAt,
  type Tune, type Ranks, type PowerKind, type BrickType, type Shape, type Col,
} from './defs';
import { footprint, type LevelDef, type Hazard } from './levels';

// ------------------------------------------------------------------ the island

/** Plot centres: yours (front), west, east, north. */
export const PLOT_AT: [number, number][] = [[0, 4.8], [-4.8, 0], [4.8, 0], [0, -4.8]];
/** Half a plot's side (6 studs). */
export const PLOT_HALF = 6 * STUD;
/** Which plots the rivals take, by how many there are. */
export const RIVAL_PLOTS: number[][] = [[], [3], [1, 2], [1, 2, 3]];
export const HOPPER_R = 1.0;
/** The hopper's mouth, where bricks leave it. */
export const HOPPER_MOUTH = 2.3;
const G = 13;

/** The island in studs: a rounded cross 52 studs across (4-stud cells from -26). */
export function islandCell(sx: number, sz: number): boolean {
  const ax = Math.abs(sx), az = Math.abs(sz);
  if (ax > 26 || az > 26) return false;
  return ax <= 10 || az <= 10 || (ax <= 18 && az <= 18);
}
export const onIsland = (x: number, z: number, m = 0): boolean =>
  islandCell((x - m) / STUD, (z - m) / STUD) && islandCell((x + m) / STUD, (z - m) / STUD) &&
  islandCell((x - m) / STUD, (z + m) / STUD) && islandCell((x + m) / STUD, (z + m) / STUD);

// ------------------------------------------------------------------ state

export interface Input { x: number; z: number; dash: boolean; drop: boolean }
export const NO_INPUT: Input = { x: 0, z: 0, dash: false, drop: false };

export type BState = 'go' | 'pick' | 'fumble' | 'sit' | 'cheer' | 'sad';

export interface Builder {
  i: number;
  letter: string;
  player: boolean;
  plot: number;
  x: number; z: number; vx: number; vz: number;
  face: number;
  /** The carried loose brick's id, or -1. */
  carry: number;
  state: BState;
  st: number;
  dash: number;
  cd: number;
  cdMax: number;
  sneakers: number;
  magnet: number;
  invuln: number;
  /** The speed factor under foot this step (a puddle). */
  slow: number;
  wet: boolean;
  nofit: number;
  // rivals
  speedK: number;
  react: number;
  think: number;
  target: number;
  idleX: number; idleZ: number;
  stuck: number;
  detour: number;
  lastD: number;
}

export type LooseState = 'fly' | 'rest' | 'held' | 'place' | 'gone';
export interface Loose {
  id: number;
  type: BrickType;
  s: Shape;
  c: Col;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  state: LooseState;
  /** Its turn (quarter turns) and a spin while it flies. */
  r: number;
  spin: number;
  holder: number;
  t: number;
  /** A placement's flight: from (x0, y0, z0) to the slot. */
  x0: number; y0: number; z0: number; f0: number;
  plot: number; slot: number;
  /** Who may not take it again right away (the builder who dropped it) and for how long. */
  noB: number; noT: number;
  /** Meant for this builder (the hopper's aim). */
  aim: number;
}

export interface Slot {
  type: BrickType; s: Shape; c: Col; l: number; r: number;
  x: number; y: number; z: number;
}
export interface Plot {
  i: number;
  cx: number; cz: number;
  slots: Slot[];
  placed: boolean[];
  incoming: boolean[];
  /** The lowest layer not finished yet (= layers when the build is done). */
  layer: number;
  layers: number;
  count: number;
  owner: number;
}

export type PickKind = 'silver' | 'gold' | PowerKind;
export interface Pickup {
  id: number;
  kind: PickKind;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  state: 'fly' | 'rest' | 'gone';
  t: number;
  life: number;
}

export interface HazState {
  h: Hazard;
  x: number; z: number; y: number;
  vx: number; vz: number;
  a: number;
  t: number;
}

export type SimEvent =
  | { e: 'hop'; kind: 'brick' | 'stud' | 'power' }
  | { e: 'land'; id: number }
  | { e: 'grab'; b: number; id: number }
  | { e: 'drop'; b: number; id: number }
  | { e: 'fumble'; b: number; id: number; by: 'water' | 'ball' | 'car' }
  | { e: 'bump'; b: number; by: 'ball' | 'car' }
  | { e: 'snap'; b: number; id: number; plot: number; slot: number }
  | { e: 'layer'; b: number; layer: number }
  | { e: 'finish'; b: number }
  | { e: 'nofit'; b: number }
  | { e: 'dash'; b: number }
  | { e: 'pick'; kind: PickKind; x: number; z: number }
  | { e: 'expire'; kind: PickKind }
  | { e: 'splash'; b: number }
  | { e: 'boing'; h: number }
  | { e: 'tea' };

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

const dist = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/** Distance from a point to a plot's square (0 inside). */
export function plotDist(p: Plot, x: number, z: number): number {
  const dx = Math.max(Math.abs(x - p.cx) - PLOT_HALF, 0), dz = Math.max(Math.abs(z - p.cz) - PLOT_HALF, 0);
  return Math.hypot(dx, dz);
}

/** A blueprint's slots on a plot centred at (cx, cz), in world units. */
export function plotSlots(level: LevelDef, cx: number, cz: number): Slot[] {
  return level.bp.bricks.map((b) => {
    const [fx, fz] = footprint(b.s, b.r);
    return {
      type: typeOf(b.s, b.c), s: b.s, c: b.c, l: b.l, r: b.r,
      x: cx + (b.x + fx / 2 - 6) * STUD, z: cz + (b.z + fz / 2 - 6) * STUD, y: b.l * BRICK_H,
    };
  });
}

export interface SimOptions {
  /** The menu's diorama: every builder plays itself and the race never ends. */
  demo?: boolean;
  seed?: number;
}

export class Sim {
  builders: Builder[] = [];
  plots: Plot[] = [];
  loose: Loose[] = [];
  pickups: Pickup[] = [];
  hazards: HazState[] = [];
  events: SimEvent[] = [];
  clock = 0;
  /** The first builder to finish (-1 while the race is on). */
  winner = -1;
  /** The hero plays itself (tests, store art). */
  autoPlayer = false;
  /** Nothing ends the race (the menu's diorama, the map preview). */
  god = false;
  /** The hopper's beat: it shakes a little when it fires (the view reads it). */
  hopKick = 0;
  /** Bricks the race may have on the ground and in the air at once. */
  private cap: number;
  private spawnT = 0.4;
  private studT = 2.5;
  private powerT = 9;
  private nextId = 1;
  readonly rnd: () => number;
  private demo: boolean;
  private playerW: number;
  private rv: { speed: number; react: number };

  constructor(readonly level: LevelDef, readonly tune: Tune, readonly ranks: Ranks, letters: string[], o: SimOptions = {}) {
    this.rnd = mulberry(o.seed ?? ((Date.now() ^ (level.n * 7919)) >>> 0));
    this.demo = !!o.demo;
    this.god = this.demo;
    this.rv = rivalAt(tune, level.n);
    this.playerW = tune.playerBias + ranks.luck * UP.luck;
    const plots = [0, ...RIVAL_PLOTS[level.rivals]];
    plots.forEach((pi, i) => {
      const [cx, cz] = PLOT_AT[pi];
      const slots = plotSlots(level, cx, cz);
      this.plots.push({ i, cx, cz, slots, placed: slots.map(() => false), incoming: slots.map(() => false), layer: 0, layers: level.bp.layers, count: 0, owner: i });
      const player = i === 0;
      // start at the plot's inner edge, facing the hopper
      const tx = cx - Math.sign(cx) * (PLOT_HALF + 0.7), tz = cz - Math.sign(cz) * (PLOT_HALF + 0.7);
      this.builders.push({
        i, letter: letters[i] ?? 'a', player, plot: i,
        x: tx, z: tz, vx: 0, vz: 0, face: Math.atan2(-tx, -tz),
        carry: -1, state: 'go', st: 0, dash: 0, cd: 0, cdMax: HERO.dashCd - ranks.dash * UP.dash,
        sneakers: 0, magnet: 0, invuln: 0, slow: 1, wet: false, nofit: 0,
        speedK: player ? 1 + ranks.speed * UP.speed : this.rv.speed, react: player ? 0.22 : this.rv.react,
        think: 0.2 + this.rnd() * 0.4, target: -1, idleX: tx * 0.45, idleZ: tz * 0.45, stuck: 0, detour: 0, lastD: 99,
      });
    });
    this.cap = 3 + 2 * this.builders.length;
    this.buildWaypoints();
    for (const h of level.hazards) {
      this.hazards.push({ h, x: h.x, z: h.z, y: 0, vx: h.k === 'ball' ? h.vx : 0, vz: h.k === 'ball' ? h.vz : 0, a: h.k === 'sprinkler' || h.k === 'car' ? h.a0 : 0, t: 0 });
    }
    this.placeHazards();
    // a few silver studs round the hopper to start with
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
      this.addPickup('silver', Math.cos(a) * 2.3, 0, Math.sin(a) * 2.3, 0, 0, 0, 'rest');
    }
  }

  get hero(): Builder { return this.builders[0]; }
  get playerPlot(): Plot { return this.plots[0]; }

  // ---------------------------------------------------------------- queries

  /** What a builder's active layer still lacks (not placed, not on its way), by type. */
  needOf(b: Builder): Map<BrickType, number> {
    const p = this.plots[b.plot], m = new Map<BrickType, number>();
    if (p.layer >= p.layers) return m;
    p.slots.forEach((s, k) => {
      if (s.l !== p.layer || p.placed[k] || p.incoming[k]) return;
      m.set(s.type, (m.get(s.type) ?? 0) + 1);
    });
    return m;
  }

  /** Builder b's build, 0..1. */
  progress(b: number): number { const p = this.plots[this.builders[b].plot]; return p.count / p.slots.length; }

  /** The slot a carried brick would go to (nearest matching ghost of the active layer), or -1. */
  slotFor(b: Builder, type: BrickType): number {
    const p = this.plots[b.plot];
    let best = -1, bd = Infinity;
    p.slots.forEach((s, k) => {
      if (s.l !== p.layer || p.placed[k] || p.incoming[k] || s.type !== type) return;
      const d = dist(b.x, b.z, s.x, s.z);
      if (d < bd) { bd = d; best = k; }
    });
    return best;
  }

  /** Does the brick builder b holds fit its active layer? */
  carryFits(b: Builder): boolean {
    if (b.carry < 0) return false;
    const L = this.byId(b.carry);
    return !!L && this.slotFor(b, L.type) >= 0;
  }

  byId(id: number): Loose | undefined { return this.loose.find((l) => l.id === id); }

  // ---------------------------------------------------------------- the step

  step(inp: Input): void {
    this.clock += DT;
    this.hopKick = Math.max(0, this.hopKick - DT * 3);
    this.updateHazards();
    for (const b of this.builders) this.moveBuilder(b, b.player && !this.autoPlayer && !this.demo ? inp : null);
    this.separate();
    this.updateLoose();
    this.updatePickups();
    if (this.winner < 0 || this.god) this.hopper();
  }

  // ---------------------------------------------------------------- builders

  private speedOf(b: Builder): number {
    let v = HERO.speed * b.speedK;
    if (b.carry >= 0) v *= HERO.carry;
    if (b.sneakers > 0) v *= POWER.sneakers.k;
    if (b.dash > 0) v *= HERO.dashK;
    return v * b.slow;
  }

  private moveBuilder(b: Builder, inp: Input | null): void {
    b.invuln = Math.max(0, b.invuln - DT);
    b.cd = Math.max(0, b.cd - DT);
    b.dash = Math.max(0, b.dash - DT);
    b.sneakers = Math.max(0, b.sneakers - DT);
    b.magnet = Math.max(0, b.magnet - DT);
    b.nofit = Math.max(0, b.nofit - DT);
    b.slow = 1;
    let wet = false;
    for (const hz of this.hazards) if (hz.h.k === 'puddle' && dist(b.x, b.z, hz.x, hz.z) < hz.h.r) { b.slow = 0.55; wet = true; }
    if (wet && !b.wet && b.player) this.events.push({ e: 'splash', b: b.i });
    b.wet = wet;
    // timed states
    if (b.state !== 'go') {
      b.st -= DT;
      b.vx *= 0.82; b.vz *= 0.82;
      if (b.st <= 0 && (b.state === 'pick' || b.state === 'fumble' || b.state === 'sit')) b.state = 'go';
    }
    let wx = 0, wz = 0, dashNow = false, drop = false;
    if (b.state === 'go') {
      if (inp) { wx = inp.x; wz = inp.z; dashNow = inp.dash; drop = inp.drop; }
      else [wx, wz, dashNow] = this.ai(b);
      const len = Math.hypot(wx, wz);
      if (len > 1) { wx /= len; wz /= len; }
      if (dashNow && b.cd <= 0) {
        b.dash = HERO.dashTime; b.cd = b.cdMax;
        if (len < 0.2) { wx = Math.sin(b.face); wz = Math.cos(b.face); }
        this.events.push({ e: 'dash', b: b.i });
      }
      if (b.dash > 0 && Math.hypot(wx, wz) < 0.2) { wx = Math.sin(b.face); wz = Math.cos(b.face); }
      const v = this.speedOf(b);
      const k = 1 - Math.exp(-HERO.accel * DT);
      b.vx += (wx * v - b.vx) * k;
      b.vz += (wz * v - b.vz) * k;
      if (drop && b.carry >= 0) this.dropCarry(b, 'drop');
    }
    // conveyor strips
    for (const hz of this.hazards) {
      const h = hz.h;
      if (h.k === 'belt' && Math.abs(b.x - h.x) < h.w / 2 && Math.abs(b.z - h.z) < h.d / 2) { b.x += h.dx * DT; b.z += h.dz * DT; }
    }
    // move, then stay on the island and out of the hopper and the plots
    const nx = b.x + b.vx * DT, nz = b.z + b.vz * DT;
    if (onIsland(nx, nz, HERO.radius)) { b.x = nx; b.z = nz; }
    else if (onIsland(nx, b.z, HERO.radius)) { b.x = nx; b.vz *= 0.5; }
    else if (onIsland(b.x, nz, HERO.radius)) { b.z = nz; b.vx *= 0.5; }
    else { b.vx = 0; b.vz = 0; }
    this.pushOut(b);
    const sp = Math.hypot(b.vx, b.vz);
    if (sp > 0.3 && b.state === 'go') {
      const want = Math.atan2(b.vx, b.vz);
      let d = want - b.face;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      b.face += d * Math.min(1, DT * 14);
    }
    if (b.state === 'go') { this.tryGrab(b); this.tryDeliver(b); }
    if (b.player && !this.demo) this.pickupsFor(b);
  }

  private pushOut(b: { x: number; z: number; vx: number; vz: number }, r = HERO.radius): void {
    const dh = Math.hypot(b.x, b.z), minH = HOPPER_R + r;
    if (dh < minH) {
      const nx = dh > 1e-4 ? b.x / dh : 1, nz = dh > 1e-4 ? b.z / dh : 0;
      b.x = nx * minH; b.z = nz * minH;
      const vn = b.vx * nx + b.vz * nz;
      if (vn < 0) { b.vx -= vn * nx; b.vz -= vn * nz; }
    }
    for (const p of this.plots) {
      const qx = clamp(b.x, p.cx - PLOT_HALF, p.cx + PLOT_HALF), qz = clamp(b.z, p.cz - PLOT_HALF, p.cz + PLOT_HALF);
      let dx = b.x - qx, dz = b.z - qz;
      let d = Math.hypot(dx, dz);
      if (d >= r) continue;
      if (d < 1e-4) {
        // inside: out through the nearest side
        const ex = PLOT_HALF - Math.abs(b.x - p.cx), ez = PLOT_HALF - Math.abs(b.z - p.cz);
        if (ex < ez) { dx = Math.sign(b.x - p.cx) || 1; dz = 0; } else { dz = Math.sign(b.z - p.cz) || 1; dx = 0; }
        d = 0;
        b.x = dx ? p.cx + dx * (PLOT_HALF + r) : b.x;
        b.z = dz ? p.cz + dz * (PLOT_HALF + r) : b.z;
        continue;
      }
      const nx = dx / d, nz = dz / d;
      b.x = qx + nx * r; b.z = qz + nz * r;
      const vn = b.vx * nx + b.vz * nz;
      if (vn < 0) { b.vx -= vn * nx; b.vz -= vn * nz; }
    }
  }

  /** Builders keep a little apart. */
  private separate(): void {
    const B = this.builders;
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
      const a = B[i], b = B[j];
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = HERO.radius * 2;
      if (d >= min || d < 1e-5) continue;
      const push = (min - d) / 2, nx = dx / d, nz = dz / d;
      a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
    }
  }

  private tryGrab(b: Builder): void {
    if (b.carry >= 0) return;
    const need = b.player && !this.autoPlayer ? null : this.needOf(b);
    let best: Loose | null = null, bd = HERO.reach + (b.player ? 0.08 : 0);
    // the hero takes any brick in reach, a needed one first; a rival only what its layer needs
    const needHero = b.player ? this.needOf(b) : null;
    for (const L of this.loose) {
      if (L.state !== 'rest' || (L.noB === b.i && L.noT > 0)) continue;
      if (need && !need.has(L.type)) continue;
      let d = dist(b.x, b.z, L.x, L.z);
      if (d > bd + 0.3) continue;
      if (needHero && !needHero.has(L.type)) d += 0.3;
      if (d < bd) { bd = d; best = L; }
    }
    if (!best) return;
    best.state = 'held'; best.holder = b.i;
    b.carry = best.id;
    b.state = 'pick'; b.st = HERO.pickTime;
    b.target = -1;
    this.events.push({ e: 'grab', b: b.i, id: best.id });
  }

  private tryDeliver(b: Builder): void {
    if (b.carry < 0) return;
    const p = this.plots[b.plot];
    if (plotDist(p, b.x, b.z) > HERO.radius + HERO.deliver) return;
    const L = this.byId(b.carry);
    if (!L) { b.carry = -1; return; }
    const k = this.slotFor(b, L.type);
    if (k < 0) {
      if (b.nofit <= 0 && b.player) this.events.push({ e: 'nofit', b: b.i });
      b.nofit = 1.6;
      return;
    }
    const s = p.slots[k];
    p.incoming[k] = true;
    L.state = 'place'; L.plot = p.i; L.slot = k; L.t = 0;
    L.x0 = b.x + Math.sin(b.face) * 0.45; L.z0 = b.z + Math.cos(b.face) * 0.45; L.y0 = 0.95; L.f0 = b.face;
    L.x = L.x0; L.y = L.y0; L.z = L.z0;
    void s;
    b.carry = -1;
  }

  /** The carried brick leaves the hands: tossed ahead (DROP) or knocked loose (a fumble). */
  dropCarry(b: Builder, why: 'drop' | 'water' | 'ball' | 'car'): void {
    const L = this.byId(b.carry);
    b.carry = -1;
    if (!L) return;
    L.state = 'fly'; L.holder = -1;
    L.x = b.x + Math.sin(b.face) * 0.5; L.z = b.z + Math.cos(b.face) * 0.5; L.y = 1.0;
    const a = why === 'drop' ? b.face + (this.rnd() - 0.5) * 0.5 : this.rnd() * Math.PI * 2;
    const sp = why === 'drop' ? 2.2 : 1.6 + this.rnd() * 1.2;
    L.vx = Math.sin(a) * sp; L.vz = Math.cos(a) * sp; L.vy = why === 'drop' ? 3.2 : 4.2;
    L.spin = (this.rnd() - 0.5) * 10;
    L.noB = b.i; L.noT = why === 'drop' ? 1.4 : 0.9;
    L.aim = -1;
    if (why === 'drop') this.events.push({ e: 'drop', b: b.i, id: L.id });
    else {
      b.state = 'fumble'; b.st = this.tune.fumble; b.invuln = 1.3;
      this.events.push({ e: 'fumble', b: b.i, id: L.id, by: why });
    }
  }

  // ---------------------------------------------------------------- the rivals' minds

  /** Where an AI builder wants to go (a direction) and whether it dashes. */
  private ai(b: Builder): [number, number, boolean] {
    b.think -= DT;
    const p = this.plots[b.plot];
    let tx: number, tz: number;
    let dash = false;
    if (p.layer >= p.layers) return [0, 0, false];
    // a brick that fits nowhere (its slot taken meanwhile): put it down and go for another
    if (b.carry >= 0 && !this.carryFits(b)) this.dropCarry(b, 'drop');
    if (b.carry >= 0) {
      // home: the point of the plot's edge nearest to where we are
      tx = clamp(b.x, p.cx - PLOT_HALF, p.cx + PLOT_HALF);
      tz = clamp(b.z, p.cz - PLOT_HALF, p.cz + PLOT_HALF);
      if (plotDist(p, b.x, b.z) < HERO.radius + HERO.deliver * 0.8) return [0, 0, false];
    } else {
      if (b.think <= 0) {
        b.think = b.react * (0.7 + this.rnd() * 0.6);
        b.target = this.pickTarget(b);
      }
      const L = b.target >= 0 ? this.byId(b.target) : undefined;
      if (!L || (L.state !== 'rest' && L.state !== 'fly')) {
        if (L) b.target = -1;
        tx = b.idleX; tz = b.idleZ;
        if (dist(b.x, b.z, tx, tz) < 0.3) return [0, 0, false];
      } else if (L.state === 'fly') {
        // where it will land
        const tl = this.landTime(L);
        tx = L.x + L.vx * tl; tz = L.z + L.vz * tl;
      } else { tx = L.x; tz = L.z; }
    }
    const d = Math.hypot(tx - b.x, tz - b.z);
    if (d < 1e-3) return [0, 0, false];
    // round the hopper and the plots by the nearest free corner
    const [wx, wz] = this.route(b, tx, tz);
    let dx = wx - b.x, dz = wz - b.z;
    const dl = Math.hypot(dx, dz) || 1;
    dx /= dl; dz /= dl;
    // stuck against something: a sideways step for a moment
    if (d > b.lastD - 0.003) b.stuck += DT; else b.stuck = Math.max(0, b.stuck - DT * 2);
    b.lastD = d;
    if (b.stuck > 1.0) { b.detour = 0.5; b.stuck = 0; }
    if (b.detour > 0) { b.detour -= DT; const t = dx; dx = -dz; dz = t; }
    // the hero's autopilot dashes on long runs; late rivals now and then
    if ((b.player || this.level.n >= 9) && d > 2.4 && b.cd <= 0 && this.rnd() < (b.player ? 0.05 : 0.004)) dash = true;
    return [dx, dz, dash];
  }

  /** Way points round the obstacles: a ring round the hopper and the plots' corners. */
  private waypoints: [number, number][] = [];

  private buildWaypoints(): void {
    const r = HOPPER_R + HERO.radius + 0.35;
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + Math.PI / 8; this.waypoints.push([Math.cos(a) * r, Math.sin(a) * r]); }
    const o = PLOT_HALF + HERO.radius + 0.3;
    for (const p of this.plots) for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x = p.cx + sx * o, z = p.cz + sz * o;
      if (onIsland(x, z, HERO.radius)) this.waypoints.push([x, z]);
    }
  }

  /** Does the walk from a to b cross the hopper or a plot (other than `skip`)? Obstacles round b are ignored. */
  private clearPath(ax: number, az: number, bx: number, bz: number, skip: number): boolean {
    const e = HERO.radius * 0.85;
    const hr = HOPPER_R + e;
    if (Math.hypot(bx, bz) > hr && segDist(0, 0, ax, az, bx, bz) < hr) return false;
    for (const p of this.plots) {
      if (p.i === skip) continue;
      const x0 = p.cx - PLOT_HALF - e, x1 = p.cx + PLOT_HALF + e, z0 = p.cz - PLOT_HALF - e, z1 = p.cz + PLOT_HALF + e;
      if (bx > x0 && bx < x1 && bz > z0 && bz < z1) continue;
      if (segBox(ax, az, bx, bz, x0, z0, x1, z1)) return false;
    }
    return true;
  }

  private route(b: Builder, tx: number, tz: number): [number, number] {
    const skip = b.carry >= 0 ? b.plot : -1;
    if (this.clearPath(b.x, b.z, tx, tz, skip)) return [tx, tz];
    let best: [number, number] = [tx, tz], bc = Infinity;
    for (const w of this.waypoints) {
      const dw = Math.hypot(w[0] - b.x, w[1] - b.z);
      if (dw < 0.2 || !this.clearPath(b.x, b.z, w[0], w[1], skip)) continue;
      const c = dw + Math.hypot(tx - w[0], tz - w[1]) + (this.clearPath(w[0], w[1], tx, tz, skip) ? 0 : 1.5);
      if (c < bc) { bc = c; best = w; }
    }
    return best;
  }

  private landTime(L: Loose): number {
    // y + vy t - g t²/2 = 0
    const disc = L.vy * L.vy + 2 * G * Math.max(0, L.y);
    return Math.max(0, (L.vy + Math.sqrt(disc)) / G);
  }

  /** The brick an AI builder goes for: the nearest its layer needs, others' targets less welcome. */
  private pickTarget(b: Builder): number {
    const need = this.needOf(b);
    if (!need.size) return -1;
    let best = -1, bs = Infinity;
    for (const L of this.loose) {
      if ((L.state !== 'rest' && L.state !== 'fly') || !need.has(L.type)) continue;
      if (L.noB === b.i && L.noT > 0) continue;
      let x = L.x, z = L.z;
      if (L.state === 'fly') { const tl = this.landTime(L); x += L.vx * tl; z += L.vz * tl; }
      let s = dist(b.x, b.z, x, z);
      for (const o of this.builders) if (o !== b && !o.player && o.target === L.id) s += 1.6;
      // the hero takes what lies close to it: a rival does not race it to its feet
      const h = this.hero;
      if (dist(h.x, h.z, x, z) < 0.9 && h.carry < 0) s += 1.2;
      if (L.aim === b.i) s -= 0.5;
      if (s < bs) { bs = s; best = L.id; }
    }
    return best;
  }

  // ---------------------------------------------------------------- loose bricks

  private updateLoose(): void {
    for (const L of this.loose) {
      L.noT = Math.max(0, L.noT - DT);
      if (L.state === 'fly') {
        L.vy -= G * DT;
        L.x += L.vx * DT; L.y += L.vy * DT; L.z += L.vz * DT;
        L.r += L.spin * DT / (Math.PI / 2);
        if (L.y <= 0 && L.vy < 0) {
          L.y = 0;
          L.state = 'rest';
          L.r = Math.round(L.r);
          L.spin = 0;
          this.settle(L);
          this.events.push({ e: 'land', id: L.id });
        }
      } else if (L.state === 'rest') {
        // conveyor strips carry bricks; the hero's magnet pulls the ones it needs
        for (const hz of this.hazards) {
          const h = hz.h;
          if (h.k === 'belt' && Math.abs(L.x - h.x) < h.w / 2 && Math.abs(L.z - h.z) < h.d / 2) { L.x += h.dx * DT; L.z += h.dz * DT; this.settle(L); }
        }
        const H = this.hero;
        if (H.magnet > 0 && H.carry < 0) {
          const reach = POWER.magnet.radius + this.ranks.magnet * UP.magnetReach;
          const d = dist(L.x, L.z, H.x, H.z);
          if (d < reach && d > 0.05 && this.needOf(H).has(L.type)) {
            const k = Math.min(d, POWER.magnet.pull * DT) / d;
            L.x += (H.x - L.x) * k; L.z += (H.z - L.z) * k;
          }
        }
      } else if (L.state === 'place') {
        L.t += DT / 0.42;
        const p = this.plots[L.plot], s = p.slots[L.slot];
        const k = Math.min(1, L.t), e = k * k * (3 - 2 * k);
        L.x = L.x0 + (s.x - L.x0) * e; L.z = L.z0 + (s.z - L.z0) * e;
        L.y = L.y0 + (s.y - L.y0) * e + Math.sin(Math.PI * k) * 0.9;
        if (L.t >= 1) this.snap(L, p, L.slot);
      }
    }
    this.loose = this.loose.filter((L) => L.state !== 'gone');
  }

  /** A landed brick stays on the island, out of the hopper and the plots. */
  private settle(L: Loose): void {
    const o = { x: L.x, z: L.z, vx: 0, vz: 0 };
    this.pushOut(o, 0.3);
    if (!onIsland(o.x, o.z, 0.3)) {
      // back towards the middle until it is on the island
      for (let i = 0; i < 40 && !onIsland(o.x, o.z, 0.3); i++) { o.x *= 0.95; o.z *= 0.95; }
      this.pushOut(o, 0.3);
    }
    L.x = o.x; L.z = o.z;
  }

  private snap(L: Loose, p: Plot, k: number): void {
    L.state = 'gone';
    p.incoming[k] = false;
    p.placed[k] = true;
    p.count++;
    const b = p.owner;
    this.events.push({ e: 'snap', b, id: L.id, plot: p.i, slot: k });
    // the layer done: the next one opens (bottom-up)
    while (p.layer < p.layers && p.slots.every((s, j) => s.l !== p.layer || p.placed[j])) {
      p.layer++;
      if (p.layer < p.layers) this.events.push({ e: 'layer', b, layer: p.layer - 1 });
    }
    if (p.layer >= p.layers) {
      this.events.push({ e: 'finish', b });
      if (this.winner < 0) this.winner = b;
    }
  }

  // ---------------------------------------------------------------- the hopper

  private hopper(): void {
    this.spawnT -= DT;
    if (this.spawnT <= 0) {
      this.spawnT = this.level.spawn * (0.85 + this.rnd() * 0.3);
      this.spawnBrick();
    }
    this.studT -= DT;
    if (this.studT <= 0) {
      this.studT = 3 + this.rnd() * 2;
      if (this.pickups.filter((p) => p.kind === 'silver' || p.kind === 'gold').length < 7) {
        this.toss(this.rnd() < 0.2 ? 'gold' : 'silver');
      }
    }
    if (this.level.n >= 2 && !this.demo) {
      this.powerT -= DT;
      if (this.powerT <= 0) {
        this.powerT = 11 + this.rnd() * 5;
        if (!this.pickups.some((p) => p.kind !== 'silver' && p.kind !== 'gold' && p.state !== 'gone')) {
          const kinds: PowerKind[] = this.level.n >= 4 ? ['sneakers', 'magnet', 'tea'] : ['sneakers', 'magnet'];
          this.toss(kinds[Math.floor(this.rnd() * kinds.length)]);
        }
      }
    }
  }

  /** The hopper's choice: a builder by weight among those still short of something, then a type it lacks. */
  private spawnBrick(): void {
    const onField = this.loose.filter((L) => L.state === 'fly' || L.state === 'rest');
    if (onField.length >= this.cap) return;
    const avail = new Map<BrickType, number>();
    for (const L of onField) avail.set(L.type, (avail.get(L.type) ?? 0) + 1);
    const deficits = this.builders.map((b) => {
      const need = this.needOf(b);
      if (b.carry >= 0) { const L = this.byId(b.carry); if (L && need.has(L.type)) need.set(L.type, need.get(L.type)! - 1); }
      return need;
    });
    const total = new Map<BrickType, number>();
    for (const m of deficits) for (const [t, n] of m) if (n > 0) total.set(t, (total.get(t) ?? 0) + n);
    const short = (t: BrickType) => (avail.get(t) ?? 0) < (total.get(t) ?? 0);
    const cands = this.builders.filter((b, i) => [...deficits[i]].some(([t, n]) => n > 0 && short(t)));
    if (!cands.length) return;
    const w = (b: Builder) => (b.player && !this.demo ? this.playerW : 1);
    let r = this.rnd() * cands.reduce((s, b) => s + w(b), 0);
    let pick = cands[0];
    for (const b of cands) { r -= w(b); if (r <= 0) { pick = b; break; } }
    const types = [...deficits[pick.i]].filter(([t, n]) => n > 0 && short(t));
    let rt = this.rnd() * types.reduce((s, [, n]) => s + n, 0);
    let type = types[0][0];
    for (const [t, n] of types) { rt -= n; if (rt <= 0) { type = t; break; } }
    const [s, c] = type.split(':') as [Shape, Col];
    const [x, z] = this.landingFor(pick);
    const L: Loose = {
      id: this.nextId++, type, s, c, x: 0, y: HOPPER_MOUTH, z: 0, vx: 0, vy: 0, vz: 0, state: 'fly',
      r: Math.floor(this.rnd() * 4), spin: (this.rnd() - 0.5) * 8, holder: -1, t: 0,
      x0: 0, y0: 0, z0: 0, f0: 0, plot: -1, slot: -1, noB: -1, noT: 0, aim: pick.i,
    };
    this.launch(L, x, z);
    this.loose.push(L);
    this.hopKick = 1;
    this.events.push({ e: 'hop', kind: 'brick' });
  }

  /** Sets a flight from the hopper's mouth to (x, z). */
  private launch(o: { x: number; y: number; z: number; vx: number; vy: number; vz: number }, x: number, z: number): void {
    const T = 0.9 + Math.hypot(x, z) * 0.06;
    o.x = 0; o.z = 0; o.y = HOPPER_MOUTH;
    o.vx = x / T; o.vz = z / T;
    o.vy = (-HOPPER_MOUTH + 0.5 * G * T * T) / T;
  }

  /** A free spot on the builder's side of the hopper. */
  private landingFor(b: Builder | null): [number, number] {
    const p = b ? this.plots[b.plot] : null;
    const base = p ? Math.atan2(p.cz, p.cx) : this.rnd() * Math.PI * 2;
    for (let tries = 0; tries < 40; tries++) {
      const a = base + (this.rnd() - 0.5) * (tries < 20 ? 2.6 : 6.2);
      const r = 1.6 + this.rnd() * 3.4;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (!onIsland(x, z, 0.45)) continue;
      if (this.plots.some((q) => plotDist(q, x, z) < 0.5)) continue;
      if (this.loose.some((L) => L.state === 'rest' && dist(L.x, L.z, x, z) < 0.55)) continue;
      if (this.hazards.some((h) => h.h.k === 'puddle' && dist(h.x, h.z, x, z) < h.h.r)) continue;
      return [x, z];
    }
    const a = base;
    return [Math.cos(a) * 2, Math.sin(a) * 2];
  }

  // ---------------------------------------------------------------- studs and power-ups

  private addPickup(kind: PickKind, x: number, y: number, z: number, vx: number, vy: number, vz: number, state: 'fly' | 'rest'): Pickup {
    const p: Pickup = { id: this.nextId++, kind, x, y, z, vx, vy, vz, state, t: 0, life: kind === 'silver' || kind === 'gold' ? Infinity : 13 };
    this.pickups.push(p);
    return p;
  }

  private toss(kind: PickKind): void {
    const [x, z] = this.landingFor(kind === 'silver' || kind === 'gold' ? null : this.hero);
    const p = this.addPickup(kind, 0, HOPPER_MOUTH, 0, 0, 0, 0, 'fly');
    this.launch(p, x, z);
    this.hopKick = 0.7;
    this.events.push({ e: 'hop', kind: kind === 'silver' || kind === 'gold' ? 'stud' : 'power' });
  }

  private updatePickups(): void {
    for (const p of this.pickups) {
      p.t += DT;
      if (p.state === 'fly') {
        p.vy -= G * DT;
        p.x += p.vx * DT; p.y += p.vy * DT; p.z += p.vz * DT;
        if (p.y <= 0 && p.vy < 0) { p.y = 0; p.state = 'rest'; const o = { x: p.x, z: p.z, vx: 0, vz: 0 }; this.pushOut(o, 0.25); p.x = o.x; p.z = o.z; }
      } else if (p.state === 'rest') {
        for (const hz of this.hazards) {
          const h = hz.h;
          if (h.k === 'belt' && Math.abs(p.x - h.x) < h.w / 2 && Math.abs(p.z - h.z) < h.d / 2) { p.x += h.dx * DT; p.z += h.dz * DT; }
        }
        if (p.t > p.life) { p.state = 'gone'; this.events.push({ e: 'expire', kind: p.kind }); }
      }
    }
    this.pickups = this.pickups.filter((p) => p.state !== 'gone');
  }

  private pickupsFor(b: Builder): void {
    for (const p of this.pickups) {
      if (p.state !== 'rest' || dist(b.x, b.z, p.x, p.z) > HERO.reach) continue;
      p.state = 'gone';
      this.events.push({ e: 'pick', kind: p.kind, x: p.x, z: p.z });
      if (p.kind === 'sneakers') b.sneakers = POWER.sneakers.time;
      else if (p.kind === 'magnet') b.magnet = POWER.magnet.time + this.ranks.magnet * UP.magnetTime;
      else if (p.kind === 'tea') {
        for (const o of this.builders) if (!o.player) { o.state = 'sit'; o.st = POWER.tea.time; o.vx = o.vz = 0; }
        this.events.push({ e: 'tea' });
      }
    }
  }

  // ---------------------------------------------------------------- hazards

  /** Moves the balls off any plot they start on. */
  private placeHazards(): void {
    for (const hz of this.hazards) if (hz.h.k === 'car') { hz.x = hz.h.x + Math.cos(hz.a) * hz.h.rx; hz.z = hz.h.z + Math.sin(hz.a) * hz.h.rz; }
  }

  private updateHazards(): void {
    this.hazards.forEach((hz, hi) => {
      const h = hz.h;
      hz.t += DT;
      if (h.k === 'sprinkler') {
        hz.a += h.speed * DT;
        const ex = hz.x + Math.cos(hz.a) * h.len, ez = hz.z + Math.sin(hz.a) * h.len;
        for (const b of this.builders) {
          if (b.carry < 0 || b.invuln > 0 || b.state !== 'go') continue;
          if (segDist(b.x, b.z, hz.x, hz.z, ex, ez) < 0.32) this.dropCarry(b, 'water');
        }
      } else if (h.k === 'ball') {
        const R = 0.42;
        let nx = hz.x + hz.vx * DT, nz = hz.z + hz.vz * DT;
        if (!onIsland(nx, hz.z, R)) { hz.vx = -hz.vx; nx = hz.x; }
        if (!onIsland(hz.x, nz, R)) { hz.vz = -hz.vz; nz = hz.z; }
        hz.x = nx; hz.z = nz;
        const o = { x: hz.x, z: hz.z, vx: hz.vx, vz: hz.vz };
        const bx = o.x, bz = o.z;
        this.pushOut(o, R);
        if (o.x !== bx || o.z !== bz) {
          // bounced off something: reflect along the push
          const px = o.x - bx, pz = o.z - bz, pl = Math.hypot(px, pz) || 1;
          const vn = (hz.vx * px + hz.vz * pz) / pl;
          if (vn < 0) { hz.vx -= 2 * vn * px / pl; hz.vz -= 2 * vn * pz / pl; }
          hz.x = o.x; hz.z = o.z;
        }
        // a bouncy hop
        const ph = (hz.t * 1.35) % 1;
        hz.y = 4 * ph * (1 - ph) * 0.95;
        if (ph < DT * 1.35) this.events.push({ e: 'boing', h: hi });
        for (const b of this.builders) {
          if (b.invuln > 0 || hz.y > 1.1) continue;
          const d = dist(b.x, b.z, hz.x, hz.z);
          if (d > R + HERO.radius) continue;
          this.knock(b, hz.x, hz.z, 'ball');
          const ax = (hz.x - b.x) / (d || 1), az = (hz.z - b.z) / (d || 1);
          const sp = Math.hypot(hz.vx, hz.vz);
          hz.vx = ax * sp; hz.vz = az * sp;
        }
      } else if (h.k === 'car') {
        hz.a += (h.speed / Math.max(h.rx, h.rz)) * DT * 2.2;
        hz.x = h.x + Math.cos(hz.a) * h.rx; hz.z = h.z + Math.sin(hz.a) * h.rz;
        for (const b of this.builders) {
          if (b.invuln > 0) continue;
          if (dist(b.x, b.z, hz.x, hz.z) > 0.42 + HERO.radius) continue;
          this.knock(b, hz.x, hz.z, 'car');
        }
      }
    });
  }

  /** A ball or a toy car bumps a builder: a carrier fumbles, anyone is nudged aside. */
  private knock(b: Builder, fx: number, fz: number, by: 'ball' | 'car'): void {
    const dx = b.x - fx, dz = b.z - fz, d = Math.hypot(dx, dz) || 1;
    b.vx += (dx / d) * 3.2; b.vz += (dz / d) * 3.2;
    if (b.carry >= 0 && b.state === 'go') this.dropCarry(b, by);
    else { b.invuln = 0.6; this.events.push({ e: 'bump', b: b.i, by }); }
  }
}

/** Does the segment a→b cross the box [x0, x1] × [z0, z1]? (slabs) */
function segBox(ax: number, az: number, bx: number, bz: number, x0: number, z0: number, x1: number, z1: number): boolean {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dz = bz - az;
  for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dz, az - z0], [dz, z1 - az]] as [number, number][]) {
    if (Math.abs(p) < 1e-9) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
    else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return t0 <= t1;
}

function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz;
  const t = l2 > 0 ? clamp(((px - ax) * vx + (pz - az) * vz) / l2, 0, 1) : 0;
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

/** A shape's footprint in world units (for the view's rings). */
export const shapeSize = (s: Shape): [number, number] => [SHAPES[s].x * STUD, SHAPES[s].z * STUD];
