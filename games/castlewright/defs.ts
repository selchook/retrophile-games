// Castlewright: the game's data. Pure (no Phaser, no three.js), so the rules, the bot and the
// headless balance check (balance.ts) run in Node as well as in the game.
//   - the seven pieces and their scoring numbers (RULE; rules.ts valueOf reads them);
//   - the ten islands: hand-drawn plots, their decks, targets, star thresholds and sky (ISLANDS);
//   - Easy and Normal side by side (TUNING) and the run score constants (SCORE).

/** A piece the player places. Banners go on top of a tower; every other piece takes a cell. */
export type PieceId = 'wall' | 'tower' | 'gate' | 'keep' | 'cottage' | 'bridge' | 'banner';
/** What a cell of the island is: grass and hills take pieces, trees never, rocks are cliffs, water takes bridges. */
export type Ground = 'grass' | 'hill' | 'tree' | 'rock' | 'water';

export const PIECE_IDS: PieceId[] = ['wall', 'tower', 'gate', 'keep', 'cottage', 'bridge', 'banner'];

/** Each piece's colour (tray tiles, ghost ring, guide tiles, popups). */
export const PIECE_COLOR: Record<PieceId, number> = {
  wall: 0xe8b48a, tower: 0xf0c890, gate: 0xb07a52, keep: 0x5a74e0, cottage: 0xe0584a, bridge: 0x4aa8d8, banner: 0x7a8cff,
};

/** Pieces that make a ring (with the rocks): they link to each other and close courtyards. */
export const LINK: ReadonlySet<PieceId> = new Set<PieceId>(['wall', 'tower', 'gate', 'bridge']);

/**
 * The scoring as numbers (rules.ts valueOf reads them; the piece guide says the same). "Next to" is
 * the four cells sharing a side; "near" the keep is the 5 × 5 square round it.
 */
export const RULE = {
  /** A wall: per wall, tower, gate or bridge next to it. */
  wall: { link: 1 },
  /** A tower: per wall, gate or bridge next to it; a corner (links on two sides at a right angle); per tower next to it; per level above the first; on a hill. */
  tower: { link: 3, corner: 2, crowd: -3, level: 4, hill: 2 },
  /** A gate (placed in a straight run): its own value, and more when it opens into a courtyard. */
  gate: { base: 8, court: 4 },
  /** The keep: base, per tower near, per wall or gate near, inside a courtyard, on a hill. */
  keep: { base: 3, tower: 2, wall: 1, court: 6, hill: 2, reach: 2 },
  /** A cottage: base, per cottage next to it, next to the keep, inside a courtyard. */
  cottage: { base: 1, cottage: 2, keep: 2, court: 3 },
  /** A bridge (on water): base, per link next to it. */
  bridge: { base: 2, link: 2 },
  /** A banner on a tower: base, per tower on the island, per level of its tower above the first. */
  banner: { base: 4, perTower: 1, level: 1 },
  /** Every cell inside a closed ring (a courtyard). */
  court: 6,
  /** Every separate courtyard (closing a ring). */
  ring: 8,
  /** The tallest a tower grows. */
  maxLevel: 3,
} as const;

export type Sky = 'dawn' | 'morning' | 'noon' | 'afternoon' | 'golden' | 'sunset' | 'dusk';
export const SKIES: Sky[] = ['dawn', 'morning', 'noon', 'afternoon', 'golden', 'sunset', 'dusk'];

export interface IslandDef {
  /**
   * The plot, one string per row (top = the far side at the start): `.` grass, `h` hill, `T` tall
   * tree, `t` small tree, `R` rocks (a cliff: part of a ring), `~` water (bridges only).
   */
  map: string[];
  /** The deck (Normal). */
  deck: Partial<Record<PieceId, number>>;
  /** The castle score to reach (Normal). */
  target: number;
  /** Pieces left at the clear for the second and third star. */
  stars: [number, number];
  /** The piece this island introduces (the chart's NEW line, the first-time hint). */
  fresh?: PieceId;
  sky: Sky;
}

export const ISLANDS: IslandDef[] = [
  { // 1 Meadow Landing: walls and towers, close the first ring
    fresh: 'wall', sky: 'dawn', target: 56, stars: [1, 2],
    deck: { wall: 9, tower: 4 },
    map: [
      '~~.....',
      '~......',
      '..RR...',
      '..R....',
      '.....t.',
      '......~',
      'T....~~',
    ],
  },
  { // 2 Willow Shore: cottages like a courtyard and each other
    fresh: 'cottage', sky: 'morning', target: 78, stars: [2, 4],
    deck: { wall: 9, tower: 4, cottage: 4 },
    map: [
      '.....~~',
      '.t....~',
      '...R...',
      '..RR...',
      '.......',
      '~....t.',
      '~~.T...',
    ],
  },
  { // 3 Gate Hill: a gate in a straight run; hills take towers
    fresh: 'gate', sky: 'morning', target: 100, stars: [1, 3],
    deck: { wall: 10, tower: 4, cottage: 3, gate: 2 },
    map: [
      '~~....T.',
      '~..h....',
      '...h..R.',
      '.......R',
      '..t.....',
      'R.......',
      'RR...h.~',
      'T.....~~',
    ],
  },
  { // 4 Keep Rock: the keep scores what stands round it
    fresh: 'keep', sky: 'noon', target: 135, stars: [2, 4],
    deck: { wall: 11, tower: 4, gate: 2, cottage: 3, keep: 1 },
    map: [
      '..~~~...',
      '...~...t',
      '.R......',
      '.R..h...',
      '.RR.....',
      '......t.',
      'T.....~~',
      '~~.....~',
    ],
  },
  { // 5 River Fork: bridges carry a ring over the water
    fresh: 'bridge', sky: 'noon', target: 165, stars: [3, 5],
    deck: { wall: 12, tower: 5, gate: 2, cottage: 3, keep: 1, bridge: 3 },
    map: [
      '....~....',
      '.t..~..R.',
      '....~..R.',
      '.h..~....',
      '~~~~~~...',
      '....~~~~~',
      '..R.~..h.',
      '..R.~...t',
      'T...~....',
    ],
  },
  { // 6 Banner Bay: banners fly from the towers
    fresh: 'banner', sky: 'afternoon', target: 200, stars: [3, 5],
    deck: { wall: 12, tower: 5, gate: 2, cottage: 4, keep: 1, bridge: 2, banner: 3 },
    map: [
      '~~.......',
      '~...T....',
      '..R...h..',
      '..R......',
      '.....~~..',
      '..t..~~..',
      '.........',
      'h...R..t.',
      '....RR..~',
    ],
  },
  { // 7 Pine Ridge: a forest crowds the plot
    sky: 'afternoon', target: 215, stars: [3, 5],
    deck: { wall: 13, tower: 5, gate: 2, cottage: 4, keep: 1, bridge: 1, banner: 3 },
    map: [
      'TT.......',
      'T...t..h.',
      '......t..',
      '.R.......',
      '.R..TT...',
      '.R...T..~',
      '.....t..~',
      '..h.....~',
      't......~~',
    ],
  },
  { // 8 Twin Lakes: two ponds in the middle of the plot
    sky: 'golden', target: 240, stars: [3, 5],
    deck: { wall: 14, tower: 6, gate: 2, cottage: 4, keep: 1, bridge: 2, banner: 3 },
    map: [
      '~~........',
      '~..t......',
      '...~~...R.',
      '...~~...R.',
      '.h......R.',
      '......~~..',
      '..T...~~..',
      '.R........',
      '.R...h..t.',
      '......~~~~',
    ],
  },
  { // 9 Stone Crown: a crown of rocks waits for four corner towers
    sky: 'sunset', target: 250, stars: [3, 5],
    deck: { wall: 14, tower: 6, gate: 2, cottage: 5, keep: 1, bridge: 2, banner: 3 },
    map: [
      '....RR....',
      '.t.R..R...',
      '...R..R.h.',
      '....RR....',
      '..........',
      '~~....t...',
      '~~~.......',
      '......h..T',
      '.T......TT',
      '.....~~~~~',
    ],
  },
  { // 10 King's Isle: the last and largest castle
    sky: 'dusk', target: 275, stars: [3, 5],
    deck: { wall: 15, tower: 6, gate: 3, cottage: 5, keep: 1, bridge: 2, banner: 3 },
    map: [
      'T........T',
      '..~~..R...',
      '..~~..R.h.',
      '..........',
      '.R..h.....',
      '.R......t.',
      '....~~....',
      '.t..~~..R.',
      '........R.',
      'T..h.....T',
    ],
  },
];

export const ISLAND_COUNT = ISLANDS.length;

/** Pieces in an island's deck (Normal). */
export const deckSize = (n: number): number => Object.values(ISLANDS[n - 1].deck).reduce((s, v) => s + (v ?? 0), 0);

/** The pieces an island's deck holds. */
export function piecesOf(n: number): PieceId[] { return PIECE_IDS.filter((c) => (ISLANDS[n - 1].deck[c] ?? 0) > 0); }

/** The first island whose deck holds a piece. */
export function firstIslandOf(c: PieceId): number { return ISLANDS.findIndex((s) => (s.deck[c] ?? 0) > 0) + 1; }

/** Easy and Normal side by side (Normal is the game as designed; Easy only makes it gentler). */
export const TUNING = {
  //                     normal  easy
  targetMul: /*      */ [1, 0.85],
  /** Extra pieces in each deck (walls and towers, the ring pieces). */
  extraPieces: /*    */ [0, 2],
  /** Undos per island. */
  undos: /*          */ [1, 3],
} as const;

export interface Tune { targetMul: number; extraPieces: number; undos: number }

export function tune(easy: boolean): Tune {
  const i = easy ? 1 : 0;
  return { targetMul: TUNING.targetMul[i], extraPieces: TUNING.extraPieces[i], undos: TUNING.undos[i] };
}

/** An island's target with the tuning applied. */
export const targetOf = (n: number, t: Tune): number => Math.round(ISLANDS[n - 1].target * t.targetMul);

/** Pieces shown in the tray. */
export const TRAY_SIZE = 3;

export const SCORE = {
  /** Points per castle point at the clear. */
  perPoint: 10,
  /** Points per piece left over (tray and deck) at the clear. */
  perPieceLeft: 25,
  /** Per star. */
  perStar: 50,
};
