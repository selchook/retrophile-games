// Belt Works: the rules' numbers and types. A level is a small factory floor of square cells
// (x to the right, z towards the camera); hoppers send out parts, the player draws conveyor belts
// on the free floor, machines change the parts on the way and every loading door wants its order.
//   Colours are three bits: red 1, blue 2, yellow 4. A painter adds its colour (grey + red = red,
//   red + blue = purple ...); a part that ends up with all three is brown, which no order wants.
//   A packer puts a part in a box; painters leave boxed parts as they are, so paint comes first.

export type Dir = 0 | 1 | 2 | 3; // north (away from the camera), east, south, west
export const DX = [0, 1, 0, -1] as const;
export const DZ = [-1, 0, 1, 0] as const;
export const opposite = (d: Dir): Dir => ((d + 2) % 4) as Dir;
export const DIR_OF: Record<string, Dir> = { N: 0, E: 1, S: 2, W: 3 };
/** The yaw that turns a model facing +z (south) to face d. */
export const yawOf = (d: Dir): number => [Math.PI, Math.PI / 2, 0, -Math.PI / 2][d];

// ------------------------------------------------------------------ colours and parts

export const RED = 1, BLUE = 2, YELLOW = 4;
/** 0 grey, 1 red, 2 blue, 3 purple, 4 yellow, 5 orange, 6 green, 7 brown. */
export type Mix = number;
export const MIX_NAMES = ['grey', 'red', 'blue', 'purple', 'yellow', 'orange', 'green', 'brown'] as const;
export type ColorName = (typeof MIX_NAMES)[number];
export const mixOf = (n: ColorName): Mix => MIX_NAMES.indexOf(n);
/** The colour a part shows (and the paint and the light of a machine). */
export const MIX_COLOR = [0xb4bccb, 0xe8463c, 0x3a7ae8, 0x9a4ae0, 0xf5c430, 0xf08a28, 0x3ab85a, 0x8a5a34];

export interface Part { mix: Mix; boxed: boolean }
export const sameItem = (a: Part, b: Part): boolean => a.mix === b.mix && a.boxed === b.boxed;
export const paint = (p: Part, c: Mix): Part => (p.boxed ? p : { mix: p.mix | c, boxed: false });
export const pack = (p: Part): Part => ({ mix: p.mix, boxed: true });

// ------------------------------------------------------------------ cells

export type Cell =
  | { k: 'floor' }
  | { k: 'wall' }
  | { k: 'void' }
  | { k: 'src'; d: Dir; part: Part; n: number; id: number }
  | { k: 'dock'; face: Dir; want: Part; n: number; id: number }
  | { k: 'paint'; d: Dir; c: Mix }
  | { k: 'pack'; d: Dir }
  | { k: 'scan'; d: Dir; alt: Dir; c: Mix }
  | { k: 'cross' }
  | { k: 'fixed'; d: Dir };

/** What a level file says a character is. */
export type Legend =
  | { src: ColorName; n: number; d: keyof typeof DIR_OF; boxed?: boolean }
  | { dock: ColorName; n: number; boxed?: boolean; face?: keyof typeof DIR_OF }
  | { paint: 'red' | 'blue' | 'yellow'; d: keyof typeof DIR_OF }
  | { pack: true; d: keyof typeof DIR_OF }
  | { scan: ColorName; d: keyof typeof DIR_OF; alt: keyof typeof DIR_OF };

export interface LevelDef {
  /** The level's name: strings key `l<n>`. */
  id: number;
  /** Rows from the back wall to the front; '.' floor, '#' wall or crates, ' ' nothing, '+' a crossing,
   *  '>' '<' '^' 'v' a fixed belt, any other character from the legend. */
  map: string[];
  legend: Record<string, Legend>;
  /** A solution: belts drawn on the floor as > < ^ v (everything else ignored). Its belt count is the par. */
  sol: string[];
  /** The first-time hint shown when the level opens: strings key `f_<fresh>`. */
  fresh?: string;
}

// ------------------------------------------------------------------ run timing and scoring

/** Cells a part travels per second; parts leave a hopper this many seconds apart; hoppers start this far apart. */
export const SPEED = 2.4;
export const GAP = 0.85;
export const STAGGER = 0.42;
/** Fast forward during a run. */
export const FAST = 3;

/** Score for a cleared level: a base, per star, for clearing it on the first run, less per hint used. */
export const SCORE_BASE = 400;
export const SCORE_STAR = 200;
export const SCORE_FIRST = 200;
export const SCORE_HINT = 100;
/** Two stars for a plan this many belts over the par; three at par or better. */
export const STAR2_OVER = 3;
/** Hints a level gives; each lays the next few belts of the solution. */
export const HINTS = 3;
export const HINT_BELTS = 3;

export interface Tune { hearts: number; hintCost: boolean }
const TUNING: { normal: Tune; easy: Tune } = {
  normal: { hearts: 3, hintCost: true },
  easy: { hearts: 5, hintCost: false },
};
export const tune = (easy: boolean): Tune => (easy ? TUNING.easy : TUNING.normal);

export const starsFor = (belts: number, par: number): number => (belts <= par ? 3 : belts <= par + STAR2_OVER ? 2 : 1);
