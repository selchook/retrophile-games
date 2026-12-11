// Apex Cup online: the messages between the two screens (new-game skill §7a, real-time pattern).
// The host simulates the whole race (both players' cars and the two bots); the guest sends its
// controls about 20 times a second ('in': steering, throttle, its nitro presses as a counter and
// whether the drift is held) and the host sends compact snapshots about 20 times a
// second ('s'): every car's state as a flat list of numbers, the pickups that are gone, and the
// race events since the last one (for the guest's sounds, shouts and dust). At the end the host
// sends the finishing order ('end'); both screens close the round from it.
import type { Car, Race, RaceEvent, EventType } from './sim';
import type { PickupKind } from './track';

/** How often each side sends (ms). */
export const SEND_MS = 50;
/** The guest draws the other cars this far in the past, between two snapshots (ms). */
export const INTERP_MS = 110;

/** Steering, throttle, nitro presses so far, the drift held (1) or not (0). */
export interface InputMsg { s: number; t: number; n: number; d: number }

export type Phase = 'intro' | 'count' | 'race' | 'finish' | 'results' | 'garage' | 'standings';
export const PHASES: Phase[] = ['intro', 'count', 'race', 'finish', 'results', 'garage', 'standings'];

const EVENTS: EventType[] = ['bump', 'wall', 'land', 'jump', 'pick', 'splash', 'respawn', 'lap', 'finish', 'nitro', 'drift', 'tier', 'boost', 'spoil', 'wobble'];
const KINDS: PickupKind[] = ['coin', 'nitro'];
/** Numbers per car in a snapshot. */
export const CAR_N = 17;

export interface Snapshot {
  /** Phase index, seconds in it, race clock. */
  ph: number; pt: number; tm: number;
  /** Cars: CAR_N numbers each (see packCar). */
  c: number[];
  /** Indices of the pickups that are gone. */
  p: number[];
  /** Events: [type, car, k, x, z, kind] each. */
  e: number[][];
}

const r2 = (v: number) => Math.round(v * 100) / 100;
const r3 = (v: number) => Math.round(v * 1000) / 1000;

function packCar(c: Car, out: number[]): void {
  const f = (c.onGround ? 1 : 0) | (c.nitroT > 0 ? 2 : 0) | (c.out > 0 ? 4 : 0) | (c.ghost > 0 ? 8 : 0) | (c.finished ? 16 : 0) | (c.wobble > 0 ? 32 : 0) | (c.boostT > 0 ? 64 : 0);
  // the drift in one number: the boost's tier × 100 + (the slide's direction + 1) × 10 + the charge's tier
  out.push(r2(c.x), r2(c.z), r2(c.y), r3(c.h), r2(c.vx), r2(c.vz), r2(c.vy), r2(c.steerVis), f,
    c.lap, r2(c.dist), c.nitro, c.boostTier * 100 + (c.drift + 1) * 10 + c.tier, c.place, c.coins, r2(c.finishTime), r2(c.nitroT));
}

export function packSnapshot(race: Race, phase: Phase, phaseT: number, events: RaceEvent[]): Snapshot {
  const c: number[] = [];
  for (const car of race.cars) packCar(car, c);
  const p: number[] = [];
  race.pickups.forEach((pk, i) => { if (!pk.alive) p.push(i); });
  const e = events.map((ev) => [EVENTS.indexOf(ev.type), ev.car.id, r2(ev.k), r2(ev.x), r2(ev.z), ev.kind ? KINDS.indexOf(ev.kind) : -1]);
  return { ph: PHASES.indexOf(phase), pt: r2(phaseT), tm: r2(race.time), c, p, e };
}

/** One car's state from a snapshot (for the guest's interpolation and corrections). */
export interface CarState {
  x: number; z: number; y: number; h: number; vx: number; vz: number; vy: number; sv: number;
  onGround: boolean; boost: boolean; out: boolean; ghost: boolean; finished: boolean; wobble: boolean; driftBoost: boolean;
  lap: number; dist: number; nitro: number; drift: number; tier: number; boostTier: number; place: number; coins: number; finishTime: number; nitroT: number;
}

export function carState(s: Snapshot, id: number): CarState | null {
  const o = id * CAR_N;
  const a = s.c;
  if (a.length < o + CAR_N) return null;
  const f = a[o + 8];
  const dc = a[o + 12];
  const boostTier = Math.floor(dc / 100), rest = dc % 100;
  const drift = Math.floor(rest / 10) - 1, tier = rest % 10;
  return {
    x: a[o], z: a[o + 1], y: a[o + 2], h: a[o + 3], vx: a[o + 4], vz: a[o + 5], vy: a[o + 6], sv: a[o + 7],
    onGround: !!(f & 1), boost: !!(f & 2), out: !!(f & 4), ghost: !!(f & 8), finished: !!(f & 16), wobble: !!(f & 32), driftBoost: !!(f & 64),
    lap: a[o + 9], dist: a[o + 10], nitro: a[o + 11], drift, tier, boostTier, place: a[o + 13], coins: a[o + 14], finishTime: a[o + 15], nitroT: a[o + 16],
  };
}

/** The events of a snapshot as race events of the guest's own cars. */
export function unpackEvents(s: Snapshot, cars: Car[]): RaceEvent[] {
  const out: RaceEvent[] = [];
  for (const e of s.e ?? []) {
    const car = cars[e[1]];
    const type = EVENTS[e[0]];
    if (!car || !type) continue;
    out.push({ type, car, k: e[2], x: e[3], z: e[4], y: car.y, kind: e[5] >= 0 ? KINDS[e[5]] : undefined });
  }
  return out;
}

const wrapPi = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

/** Puts a car between two states (k 0..1): positions and heading blended, the rest from the newer. */
export function applyLerp(c: Car, a: CarState, b: CarState, k: number): void {
  const far = Math.hypot(b.x - a.x, b.z - a.z) > 6;   // put back on the track: no sweep across the field
  const u = far ? 1 : k;
  c.x = a.x + (b.x - a.x) * u;
  c.z = a.z + (b.z - a.z) * u;
  c.y = a.y + (b.y - a.y) * u;
  c.h = a.h + wrapPi(b.h - a.h) * u;
  c.vx = b.vx; c.vz = b.vz; c.vy = b.vy;
  c.steerVis = b.sv;
  copyDiscrete(c, b);
}

/**
 * The counters and flags that are only ever taken from the host. The guest's own car (`own`)
 * keeps its locally predicted drift, so a slide is not cut by a snapshot that lags behind it.
 */
export function copyDiscrete(c: Car, s: CarState, own = false): void {
  c.onGround = s.onGround;
  c.nitroT = s.boost ? Math.max(c.nitroT, 0.05) : 0;
  c.out = s.out ? 1 : 0;
  c.ghost = s.ghost ? 0.5 : 0;
  c.wobble = s.wobble ? Math.max(c.wobble, 0.2) : 0;
  c.finished = s.finished;
  c.lap = s.lap;
  c.dist = s.dist;
  c.nitro = s.nitro;
  if (!own) {
    c.drift = s.drift;
    c.tier = s.tier;
    c.boostTier = s.boostTier;
    c.boostT = s.driftBoost ? Math.max(c.boostT, 0.05) : 0;
    // the body leads the travel direction in a slide (the view turns the front wheels by it)
    c.slipNow = s.drift !== 0 ? s.drift * 0.4 : 0;
  }
  c.place = s.place;
  c.coins = s.coins;
  c.finishTime = s.finishTime;
  c.speed = Math.hypot(s.vx, s.vz);
}
