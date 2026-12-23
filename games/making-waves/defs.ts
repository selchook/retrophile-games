// Making Waves: the regatta's data. Three harbours, four water sports in each, five rivals, ten race
// boats, the points table and the tuning (Normal and Easy side by side). Units: Kenney's
// Watercraft Kit as it is (a speedboat is about 3.4 long); speeds are units per second.
import { isEasy } from '@core';

export type HarbourId = 'sunny' | 'port' | 'fjord';
export type EventKind = 'race' | 'wake' | 'sail' | 'slalom';
export const EVENTS: EventKind[] = ['race', 'wake', 'sail', 'slalom'];

export interface Harbour {
  id: HarbourId;
  /** Height of the waves. */
  waves: number;
  /** How strong the rivals are here (added to each rival's own form). */
  form: number;
}
/** In the order they open; the first is the default leaderboard. */
export const HARBOURS: Harbour[] = [
  { id: 'sunny', waves: 0.42, form: 0 },
  { id: 'port', waves: 0.5, form: 0.022 },
  { id: 'fjord', waves: 0.62, form: 0.044 },
];

// ------------------------------------------------------------------ the race boats

export type BoatId = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h' | 'i' | 'j';
export interface BoatDef {
  id: BoatId;
  /** Medals won over all regattas before it may be raced. */
  medals: number;
  /** 1..5 bars on the chart screen; the sim reads them through boatStats(). */
  speed: number;
  accel: number;
  turn: number;
}
export const BOATS: BoatDef[] = [
  { id: 'g', medals: 0, speed: 2, accel: 3, turn: 3 },
  { id: 'e', medals: 0, speed: 1, accel: 4, turn: 4 },
  { id: 'a', medals: 2, speed: 3, accel: 2, turn: 3 },
  { id: 'c', medals: 4, speed: 2, accel: 3, turn: 5 },
  { id: 'h', medals: 6, speed: 4, accel: 3, turn: 2 },
  { id: 'f', medals: 9, speed: 2, accel: 5, turn: 4 },
  { id: 'b', medals: 12, speed: 4, accel: 3, turn: 3 },
  { id: 'd', medals: 16, speed: 3, accel: 4, turn: 5 },
  { id: 'i', medals: 20, speed: 5, accel: 3, turn: 3 },
  { id: 'j', medals: 25, speed: 5, accel: 4, turn: 4 },
];
export const boatDef = (id: string): BoatDef => BOATS.find((b) => b.id === id) ?? BOATS[0];

export interface CraftStats {
  vmax: number;
  accel: number;
  /** Turn rate at full lock, radians per second. */
  turn: number;
  /** How fast a sideways slide dies out, per second (low: the airboat drifts). */
  grip: number;
  /** Speed kept while boosting, as a factor. */
  boost: number;
}
export function boatStats(b: BoatDef): CraftStats {
  return { vmax: 23.4 + (b.speed - 1) * 0.55, accel: 10.5 + (b.accel - 1) * 1.6, turn: 1.22 + (b.turn - 1) * 0.07, grip: 2.7, boost: 1.34 };
}
export const AIRBOAT: CraftStats = { vmax: 21.5, accel: 12.5, turn: 1.95, grip: 1.05, boost: 1 };
export const SAILBOAT: CraftStats = { vmax: 15.5, accel: 4.6, turn: 1.05, grip: 3.2, boost: 1 };

// ------------------------------------------------------------------ the rivals

export interface Rival {
  id: string;
  /** Written the same in both languages. */
  name: string;
  /** Mini Characters model. */
  model: string;
  boat: BoatId;
  color: number;
  /** Form per sport: 0 average, +0.03 strong, -0.03 weak. */
  form: Record<EventKind, number>;
}
export const RIVALS: Rival[] = [
  { id: 'mina', name: 'Mina', model: 'character-female-a', boat: 'e', color: 0xff6fb0, form: { race: 0.0, wake: 0.035, sail: -0.005, slalom: 0.02 } },
  { id: 'baran', name: 'Baran', model: 'character-male-c', boat: 'c', color: 0x57c84d, form: { race: 0.03, wake: -0.02, sail: 0.0, slalom: 0.01 } },
  { id: 'lola', name: 'Lola', model: 'character-female-d', boat: 'f', color: 0xb06bff, form: { race: -0.02, wake: 0.02, sail: 0.03, slalom: -0.01 } },
  { id: 'kaya', name: 'Kaya', model: 'character-male-d', boat: 'h', color: 0x3fb6ff, form: { race: 0.015, wake: 0.0, sail: -0.025, slalom: 0.03 } },
  { id: 'juno', name: 'Juno', model: 'character-female-b', boat: 'b', color: 0xffa63a, form: { race: -0.03, wake: -0.035, sail: 0.015, slalom: -0.03 } },
];
export const PLAYER_COLOR = 0xffd23a;

// ------------------------------------------------------------------ difficulty

export interface Tune {
  /** Factor on the rivals' speed. */
  pace: number;
  /** Factor on the rivals' wakeboard scores. */
  tricks: number;
  /** Seconds a missed slalom gate costs. */
  miss: number;
  /** Seconds lost after a fall from the wakeboard. */
  fall: number;
  /** Degrees off straight a wakeboard landing forgives. */
  landing: number;
  /** Boost gauge at the start of a race. */
  boost: number;
}
export const TUNING: Record<'normal' | 'easy', Tune> = {
  normal: { pace: 1, tricks: 1, miss: 3, fall: 2.4, landing: 42, boost: 0.35 },
  easy: { pace: 0.92, tricks: 0.7, miss: 2, fall: 1.7, landing: 62, boost: 0.6 },
};
export const tuning = (): Tune => TUNING[isEasy() ? 'easy' : 'normal'];

// ------------------------------------------------------------------ points

/** Points for a place, first to sixth. */
export const PLACE_POINTS = [600, 480, 390, 310, 240, 180];
/** The most an event's own result (time or tricks) can add to the place. */
export const MARK_POINTS = 400;
/** The highest total of one regatta (four events). */
export const MAX_TOTAL = (PLACE_POINTS[0] + MARK_POINTS) * EVENTS.length;

export const RACE_LAPS = 3;
export const SAIL_LAPS = 2;
/** Trick points that fill the wakeboard's mark. */
export const WAKE_FULL = 9000;

/** Mark points for a time: `par` and faster earns all of them, `slack` seconds more earns none. */
export function timeMark(time: number, par: number, slack: number): number {
  return Math.round(MARK_POINTS * Math.max(0, Math.min(1, 1 - (time - par) / slack)));
}
export const trickMark = (score: number): number => Math.round(MARK_POINTS * Math.max(0, Math.min(1, score / WAKE_FULL)));

export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
/** Turns an angle into -π..π. */
export const wrapPi = (a: number): number => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI; };
/** Eases a towards b, frame-rate independent. */
export const damp = (a: number, b: number, rate: number, dt: number): number => b + (a - b) * Math.exp(-rate * dt);

/** A small seeded random (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
