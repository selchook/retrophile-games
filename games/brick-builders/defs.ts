// Brick Builders: every number the game is tuned by, in one place. No Phaser and no three.js, so the
// headless balance check (balance.ts) runs the same rules.
//   - The world's units: a stud is 0.3 units, a brick 0.36 units tall; a builder about 1.75.
//   - The brick shapes (Kenney Brick Kit files and their footprints in studs) and the sixteen colours
//     of the kit's palette (its colormap's two rows of shaded columns).
//   - TUNING: Normal and Easy side by side (rival speed and reaction, hearts, the hopper's bias).
//   - The hero's moves, the power-ups, the upgrades (WORKSHOP) and the crew's prices (CREW).
//   - SCORE: what a race is worth.

export const DT = 1 / 60;

/** One stud in world units; the kit's stud is 0.08, so bricks are drawn at BRICK_K. */
export const STUD = 0.3;
export const BRICK_K = STUD / 0.08;
/** A brick's body height (the studs stand 0.0675 above it). */
export const BRICK_H = 0.096 * BRICK_K;
/** A plate's body height. */
export const PLATE_H = 0.032 * BRICK_K;
/** A builder's height in world units. */
export const HERO_H = 1.75;

// ------------------------------------------------------------------ shapes

export type Shape = '1x1' | '1x2' | '1x4' | '1x6' | '2x2' | '2x4' | '2x6' | 'r1' | 's12' | 's22' | 's24' | 's32' | 'sco' | 'si22';

/**
 * Each shape's kit file and footprint in studs at rotation 0 (x across, z deep). Slopes have their
 * high side towards +x at rotation 0 (a quarter turn moves it to -z, two to -x, three to +z).
 */
export const SHAPES: Record<Shape, { file: string; x: number; z: number; slope?: boolean }> = {
  '1x1': { file: 'bevel-hq-brick-1x1', x: 1, z: 1 },
  '1x2': { file: 'bevel-hq-brick-1x2', x: 2, z: 1 },
  '1x4': { file: 'bevel-hq-brick-1x4', x: 4, z: 1 },
  '1x6': { file: 'bevel-hq-brick-1x6', x: 6, z: 1 },
  '2x2': { file: 'bevel-hq-brick-2x2', x: 2, z: 2 },
  '2x4': { file: 'bevel-hq-brick-2x4', x: 4, z: 2 },
  '2x6': { file: 'bevel-hq-brick-2x6', x: 6, z: 2 },
  'r1': { file: 'bevel-hq-brick-1x1-round', x: 1, z: 1 },
  's12': { file: 'bevel-hq-brick-slope-1x2', x: 2, z: 1, slope: true },
  's22': { file: 'bevel-hq-brick-slope-2x2', x: 2, z: 2, slope: true },
  's24': { file: 'bevel-hq-brick-slope-2x4', x: 2, z: 4, slope: true },
  's32': { file: 'bevel-hq-brick-slope-3x2', x: 3, z: 2, slope: true },
  'sco': { file: 'bevel-hq-brick-slope-corner-outside-2x2', x: 2, z: 2, slope: true },
  'si22': { file: 'bevel-hq-brick-slope-inverted-2x2', x: 2, z: 2, slope: true },
};
export const SHAPE_IDS = Object.keys(SHAPES) as Shape[];
/** The ground and the plots: low-detail 4×4 plates. */
export const GROUND_PLATE = 'bevel-lq-plate-4x4';
/** Small decorations (flowers, the hopper's trim). */
export const DECOR_PLATES = ['bevel-hq-plate-2x2', 'bevel-hq-plate-1x2', 'bevel-hq-plate-2x4'] as const;

// ------------------------------------------------------------------ colours

export type Col =
  | 'cream' | 'green' | 'yellow' | 'orange' | 'red' | 'blue' | 'sky' | 'purple'
  | 'black' | 'grey' | 'slate' | 'lilac' | 'white' | 'tan' | 'brown' | 'sand';

/**
 * The kit palette: its colormap's lower half holds two rows of sixteen 32 px columns, a flat one
 * then a shaded one per colour. `row` 0 is the upper row (v 0.5–0.75), 1 the lower; `col` the
 * shaded column. `hex` is the colour as the 2D screens draw it.
 */
export const COLS: Record<Col, { row: 0 | 1; col: number; hex: number }> = {
  cream: { row: 0, col: 1, hex: 0xfbe0bd },
  green: { row: 0, col: 3, hex: 0x46b47e },
  yellow: { row: 0, col: 5, hex: 0xffbe3c },
  orange: { row: 0, col: 7, hex: 0xff8240 },
  red: { row: 0, col: 9, hex: 0xe2583f },
  blue: { row: 0, col: 11, hex: 0x5a7fd2 },
  sky: { row: 0, col: 13, hex: 0xa8c8f0 },
  purple: { row: 0, col: 15, hex: 0x8e62d8 },
  black: { row: 1, col: 1, hex: 0x3a3a42 },
  grey: { row: 1, col: 3, hex: 0x7a7f98 },
  slate: { row: 1, col: 5, hex: 0x4a4d5c },
  lilac: { row: 1, col: 7, hex: 0xa2aaca },
  white: { row: 1, col: 9, hex: 0xeeeef6 },
  tan: { row: 1, col: 11, hex: 0xe38a62 },
  brown: { row: 1, col: 13, hex: 0xa45c42 },
  sand: { row: 1, col: 15, hex: 0xebb48c },
};
export const COL_IDS = Object.keys(COLS) as Col[];

/** UV offset that moves a kit brick (drawn in the shaded white column) to colour `c`. */
export function uvOffset(c: Col): [number, number] {
  const p = COLS[c];
  return [(p.col + 0.5) / 16 - 0.59375, p.row === 0 ? -0.25 : 0];
}

/** A brick type: shape and colour ("2x4:red"). */
export type BrickType = string;
export const typeOf = (s: Shape, c: Col): BrickType => s + ':' + c;
export const splitType = (t: BrickType): [Shape, Col] => t.split(':') as [Shape, Col];

// ------------------------------------------------------------------ builders

/** Each builder's colour (plot, HUD chip): you, then the rivals. */
export const BUILDER_COLORS = [0x3d8ff0, 0xe8503a, 0xf2a81c, 0x8e5ad8];
/** The plots' base plates. */
export const PLOT_COLS: Col[] = ['sky', 'tan', 'yellow', 'lilac'];

// ------------------------------------------------------------------ tuning

export interface Tune {
  hearts: number;
  /** Rival walking speed as a share of the hero's base speed, on level 1 and on level 15. */
  rivalSpeed: [number, number];
  /** Seconds a rival takes to notice a new brick, on level 1 and on level 15. */
  rivalReact: [number, number];
  /** Weight of the hero among the builders the hopper serves (rivals weigh 1). */
  playerBias: number;
  /** Par times' factor (stars). */
  par: number;
  /** Seconds a fumbling builder staggers. */
  fumble: number;
}

export const TUNING: { normal: Tune; easy: Tune } = {
  normal: { hearts: 3, rivalSpeed: [0.6, 0.88], rivalReact: [0.9, 0.4], playerBias: 1.15, par: 1, fumble: 0.6 },
  easy: { hearts: 5, rivalSpeed: [0.5, 0.72], rivalReact: [1.15, 0.65], playerBias: 1.7, par: 1.2, fumble: 0.45 },
};

/** The rivals' tuning on level n (1..15). */
export function rivalAt(tune: Tune, n: number): { speed: number; react: number } {
  const k = (n - 1) / 14;
  return { speed: tune.rivalSpeed[0] + (tune.rivalSpeed[1] - tune.rivalSpeed[0]) * k, react: tune.rivalReact[0] + (tune.rivalReact[1] - tune.rivalReact[0]) * k };
}

/** The hero's moves. */
export const HERO = {
  speed: 3.9,
  /** Walking with a brick in both hands. */
  carry: 0.92,
  accel: 22,
  dashK: 2.15,
  dashTime: 0.32,
  dashCd: 2.6,
  /** Reach for picking a brick up off the ground. */
  reach: 0.62,
  /** Reach from the plot's edge for delivering. */
  deliver: 0.5,
  radius: 0.42,
  pickTime: 0.3,
};

/** Power-ups (the hopper tosses them out now and then). */
export const POWER = {
  sneakers: { time: 8, k: 1.35 },
  magnet: { time: 8, radius: 3.2, pull: 3.2 },
  tea: { time: 4.5 },
};
export type PowerKind = 'sneakers' | 'magnet' | 'tea';
export const POWERS: PowerKind[] = ['sneakers', 'magnet', 'tea'];

// ------------------------------------------------------------------ the workshop and the crew

export type UpgradeId = 'speed' | 'dash' | 'luck' | 'magnet';
export const UPGRADE_IDS: UpgradeId[] = ['speed', 'dash', 'luck', 'magnet'];
export const UPGRADE_PRICES = [60, 140, 260];
export const UP = {
  /** Walking speed per rank. */
  speed: 0.06,
  /** Dash cooldown per rank (s). */
  dash: 0.45,
  /** The hero's weight at the hopper per rank. */
  luck: 0.22,
  /** Magnet time (s) and reach per rank. */
  magnetTime: 2,
  magnetReach: 0.7,
};
export type Ranks = Record<UpgradeId, number>;
export const noRanks = (): Ranks => ({ speed: 0, dash: 0, luck: 0, magnet: 0 });

/** The eighteen builders (Kenney Blocky Characters a…r). */
export const LETTERS = 'abcdefghijklmnopqr'.split('');
/** Studs to hire each one; the player's starter (from the platform character) is free. */
export const CREW_PRICE: Record<string, number> = {
  a: 80, b: 80, c: 80, d: 150, e: 80, f: 80, g: 220, h: 220, i: 120,
  j: 120, k: 80, l: 150, m: 80, n: 120, o: 180, p: 180, q: 150, r: 300,
};

// ------------------------------------------------------------------ score

export const SCORE = {
  brick: 10,
  layer: 25,
  winBase: 150,
  winPerLevel: 15,
  perSecond: 5,
  silver: 5,
  gold: 20,
};
/** Studs: silver 1, gold 5; a won race pays a bonus by its stars. */
export const PURSE = { silver: 1, gold: 5, winBase: 6, perStar: 4 };
