// Firefly Isle: the numbers of the game. Units are metres and seconds; the island is a grid of
// 4 m cells whose ground stands on half-levels of 2 m (the Nature Kit's cliff module is one cell wide
// and two half-levels high).

/** Cells along one side of the world, a cell's size, a half-level's height. */
export const N = 112;
export const C = 4;
export const HL = 2;
/** Ground vertices along one side (1 m apart). */
export const V = N * C + 1;
export const HALF = (N * C) / 2;

export const REGIONS = ['meadow', 'palms', 'amber', 'pines', 'canyon', 'marsh', 'peak'] as const;
export type Region = (typeof REGIONS)[number];
export const REGION_ID: Record<Region, number> = { meadow: 0, palms: 1, amber: 2, pines: 3, canyon: 4, marsh: 5, peak: 6 };

export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
export const smooth = (a: number, b: number, v: number): number => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
export const wrapPi = (a: number): number => { let r = (a + Math.PI) % (Math.PI * 2); if (r < 0) r += Math.PI * 2; return r - Math.PI; };

/** The middle of a cell in world metres, and back. */
export const cx = (i: number): number => (i + 0.5) * C - HALF;
export const ci = (x: number): number => Math.floor((x + HALF) / C);

/** A small deterministic random stream. */
export function rand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------ how the player moves

export const MOVE = {
  radius: 0.42,
  walk: 3.2, run: 7, sprint: 10.2, accel: 34, airAccel: 14, friction: 30,
  gravity: 21, jump: 9.7, maxFall: 34,
  /** Seconds after leaving an edge in which a jump still counts, and a press kept before landing. */
  coyote: 0.12, buffer: 0.14,
  /** Ground this much higher is walked up; walls up to one half-level are clambered over for free. */
  step: 0.62, mantle: 2.35,
  /** How far a cliff's top reaches out over the edge of its cell (it can be stood on that far). */
  wall: 0.7,
  climb: 2.6, climbSide: 2, climbLeap: 1.7,
  swim: 3.9, wade: 1.05,
  glideSpeed: 9.6, glideSink: 2.1, glideTurn: 2.3, updraft: 7.5, updraftTop: 34,
  bounce: 17.5,
  canoe: 9.5, canoeAccel: 5.5, canoeTurn: 1.9,
  horse: 12.6, horseSprint: 15.5, horseTurn: 3.4, horseJump: 9.2,
};

export const STAMINA = { base: 100, acorn: 10, stone: 10, climb: 25, hang: 4, leap: 16, swim: 7.5, sprint: 9, regen: 42, wait: 0.5 };
/** A fall from higher than this hurts (unless into water, onto a giant mushroom or under the leaf). */
export const FALL_HURT = 12.5;

// ------------------------------------------------------------------ the run

export interface Tune { days: number; hearts: number; fall: number; bees: number }
export const TUNING: Record<'normal' | 'easy', Tune> = {
  normal: { days: 8, hearts: 3, fall: FALL_HURT, bees: 1 },
  easy: { days: 14, hearts: 5, fall: 18, bees: 0.82 },
};
/** Seconds from one 6:00 to the next; the clock's night runs from 20:00 to 6:00 and passes faster. */
export const DAY_SECONDS = 225;
export const NIGHT_SECONDS = 60;
/** The hour of the day (0..24) at a time of the run, whose first day dawns at 0. */
export function hourAt(t: number): number {
  const s = ((t % DAY_SECONDS) + DAY_SECONDS) % DAY_SECONDS, day = DAY_SECONDS - NIGHT_SECONDS;
  return s < day ? 6 + (s / day) * 14 : (20 + ((s - day) / NIGHT_SECONDS) * 10) % 24;
}
export const START_TIME = 30;

/** Fireflies a lantern stone needs, and the Great Tree. */
export const STONE_COST = 5;
export const TREE_COST = 12;

export const SCORE = { firefly: 50, acorn: 150, stone: 800, friend: 200, task: 500, chest: 200, region: 100, tree: 3000, day: 400, heart: 150 };
