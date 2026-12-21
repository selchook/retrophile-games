// Tiny Trek: the game's data. Pure (no Phaser, no three.js), so the rules (sim.ts), the solver
// (bot.ts) and the headless balance check (balance.ts) run in Node as well as in the game.
//   - the helper pieces the player places (PIECES) and the grid directions;
//   - Easy and Normal side by side (TUNING), the clock and the score constants (STEP, SCORE);
//   - the sixteen levels are levels.ts.

/** North (−z, away from the camera at the start), east (+x), south (+z), west (−x). */
export type Dir = 0 | 1 | 2 | 3;
export const DX = [0, 1, 0, -1] as const;
export const DZ = [-1, 0, 1, 0] as const;
export const DIR_CHARS = 'NESW';

/** The helper pieces, in tray order (keys 1–5 pick the visible ones in this order). */
export type PieceKind = 'arrow' | 'spring' | 'plank' | 'ladder' | 'stop';
export const PIECES: PieceKind[] = ['arrow', 'spring', 'plank', 'ladder', 'stop'];
/** Pieces that face a way (R turns them before they go down). */
export const TURNS: ReadonlySet<PieceKind> = new Set<PieceKind>(['arrow', 'ladder']);

/** Each piece's colour (tray tiles, the ghost ring, the guide). */
export const PIECE_COLOR: Record<PieceKind, number> = {
  arrow: 0xf08a3c, spring: 0xe8503c, plank: 0xc8844a, ladder: 0xd8a040, stop: 0x7a6ae0,
};

export type World = 'meadow' | 'snow';

/** Seconds per step of the walkers at normal speed (every walker moves one tile per step). */
export const STEP = 0.5;
/** Fast forward: steps run this many times quicker. */
export const FAST = 3;
/** Steps between two trekkers coming out of the pipe. */
export const SPAWN_GAP = 3;
/** Steps a bubble takes to float back to the pipe. */
export const BUBBLE_STEPS = 7;

export interface Tune {
  easy: boolean;
  /** Level time × this. */
  timeMul: number;
  /** Extra pieces of every kind the level gives. */
  extra: number;
  /** Hearts at the start of a run. */
  hearts: number;
}

/** Normal and Easy side by side (Easy: more time, one more of every helper the level gives, 5 hearts). */
export const TUNING: Record<'normal' | 'easy', Tune> = {
  normal: { easy: false, timeMul: 1, extra: 0, hearts: 3 },
  easy: { easy: true, timeMul: 1.5, extra: 1, hearts: 5 },
};
export const tune = (easy: boolean): Tune => (easy ? TUNING.easy : TUNING.normal);

/** A level's score: walkers home, coins, the star, every whole second left and every star won. */
export const SCORE = { home: 100, coin: 25, star: 150, second: 4, perStar: 60 } as const;
