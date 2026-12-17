// Crater Colony: the game's data. Pure (no Phaser, no three.js), so the rules, the bot and the
// headless balance check (balance.ts) run in Node as well as in the game.
//   - the modules and their adjacency rules (what each one scores, MODULES / valueOf in rules.ts);
//   - the eight sectors: hand-drawn crater maps, their supply decks, targets, star thresholds and
//     meteor showers (SECTORS);
//   - Easy and Normal side by side (TUNING) and the score constants (SCORE).

/** A module the player builds (the HQ is pre-placed and never in a deck). */
export type ModId = 'hab' | 'green' | 'power' | 'drill' | 'lab' | 'dish' | 'pad' | 'rail';
/** A card in a supply deck: a module, or the rover that clears a boulder. */
export type CardId = ModId | 'rover';
/** What a cell of the crater floor is. Rocks and craters are blocked; crystals and ice are bonus ground. */
export type Ground = 'flat' | 'rock' | 'crater' | 'crystal' | 'ice';

export const MOD_IDS: ModId[] = ['hab', 'green', 'power', 'drill', 'lab', 'dish', 'pad', 'rail'];
export const CARD_IDS: CardId[] = [...MOD_IDS, 'rover'];

/** Each card's colour (card faces, ghost ring, codex tiles, popups). */
export const CARD_COLOR: Record<CardId | 'hq', number> = {
  hq: 0xe8eef4, hab: 0x4fa8ff, green: 0x5fd068, power: 0xffc23a, drill: 0xff8a3a, lab: 0xb07cff, dish: 0x46e0e0, pad: 0xff5f7a, rail: 0xd8d0c0, rover: 0xa8b4c4,
};

/**
 * The adjacency rules as numbers (rules.ts valueOf reads them; the codex text says the same).
 * "Next to" is the four cells sharing a side; the Comm Dish looks at all eight cells round it.
 */
export const RULE = {
  hq: 2,
  hab: { base: 2, green: 2, hab: 1, drill: -2 },
  green: { base: 1, hab: 2, onIce: 3, iceNear: 1 },
  power: { base: 1, perNeighbour: 1 },
  drill: { base: 1, onCrystal: 4, crystalNear: 1 },
  lab: { base: 1, hab: 2, dish: 3 },
  dish: { perType: 1 },
  pad: { base: 2, drill: 1, cards: 2 },
  rail: { base: 1, linked: 2, reach: 4 },
} as const;

export interface MeteorShower {
  /** The warning comes after this many cards have been played. */
  turn: number;
  /** Empty cells marked; they turn into craters `fuse` cards later. */
  cells: number;
}

export interface SectorDef {
  /** Region index (0 Calm Basin, 1 Boulder Highlands, 2 Frost Pole). */
  region: number;
  /**
   * The crater floor, one string per row (top = far side at the start): `.` flat, `#` boulder,
   * `o` crater, `*` crystal deposit, `~` ice, `H` the HQ (a flat cell).
   */
  map: string[];
  /** The supply deck (Normal). */
  deck: Partial<Record<CardId, number>>;
  /** The colony rating to reach (Normal). */
  target: number;
  /** Cards left at the clear for the second and third star. */
  stars: [number, number];
  /** The module this sector introduces (the map's "NEW" line, the first-time hint). */
  fresh?: CardId;
  meteors?: MeteorShower[];
}

export const REGIONS = ['basin', 'highlands', 'pole'] as const;

export const SECTORS: SectorDef[] = [
  { // 1 Landing Flats: habitats, greenhouses and generators
    region: 0, fresh: 'hab', target: 40, stars: [2, 4],
    deck: { hab: 5, green: 4, power: 3 },
    map: [
      '..#..~~',
      '......~',
      '#......',
      '...H..o',
      '.o.....',
      '~....#.',
      '~~.....',
    ],
  },
  { // 2 Dusty Rim: drills on the crystal deposits
    region: 0, fresh: 'drill', target: 49, stars: [2, 4],
    deck: { hab: 4, green: 3, power: 3, drill: 4 },
    map: [
      '**..#..',
      '*.....~',
      '..o..~~',
      '#..H...',
      '.....o.',
      '.~...**',
      '..#...*',
    ],
  },
  { // 3 Crystal Field: labs beside habitats
    region: 0, fresh: 'lab', target: 60, stars: [2, 4],
    deck: { hab: 4, green: 3, power: 2, drill: 3, lab: 3 },
    map: [
      '..**..#.',
      '...*....',
      '~....o..',
      '~~..H..*',
      '......**',
      '.o......',
      '...#.~~.',
      '*.....~.',
    ],
  },
  { // 4 Boulder Ridge: comm dishes, and the rover clears boulders
    region: 1, fresh: 'dish', target: 66, stars: [2, 4],
    deck: { hab: 4, green: 3, power: 2, drill: 3, lab: 2, dish: 2, rover: 3 },
    map: [
      '##..#**.',
      '#....#*.',
      '..#...#.',
      '~..H...#',
      '~~#..#..',
      '.#..#..~',
      '...#..~~',
      '*#...#..',
    ],
  },
  { // 5 Echo Valley: landing pads bring more supplies; the first meteor showers
    region: 1, fresh: 'pad', target: 89, stars: [3, 5],
    deck: { hab: 4, green: 3, power: 2, drill: 3, lab: 2, dish: 2, pad: 2, rover: 1 },
    meteors: [{ turn: 4, cells: 2 }, { turn: 10, cells: 2 }],
    map: [
      '...o..**',
      '.~.....*',
      '.~~.#...',
      '....H.o.',
      '#.......',
      '..o..#.~',
      '*.....~~',
      '**..#...',
    ],
  },
  { // 6 Frost Hollow: a crevasse splits the floor; the monorail reaches across
    region: 2, fresh: 'rail', target: 90, stars: [3, 5],
    deck: { hab: 4, green: 4, power: 2, drill: 3, lab: 2, dish: 2, pad: 1, rail: 3, rover: 1 },
    map: [
      '~~..o..**',
      '~...o...*',
      '..H.o....',
      '....o.#..',
      '#...oo..~',
      '.....o.~~',
      '.~...o...',
      '.~~..o.#.',
      '...#.o...',
    ],
  },
  { // 7 Shadow Crater: everything at once, and more meteors
    region: 2, target: 98, stars: [3, 5],
    deck: { hab: 5, green: 4, power: 2, drill: 3, lab: 2, dish: 2, pad: 2, rail: 2, rover: 1 },
    meteors: [{ turn: 4, cells: 2 }, { turn: 9, cells: 2 }, { turn: 14, cells: 3 }],
    map: [
      '..#...~~~',
      '.H..o..~.',
      '....o....',
      '#.....#.*',
      '..oo...**',
      '...o..#..',
      '~....o...',
      '~~.#.o..#',
      '*......~.',
    ],
  },
  { // 8 Polar Summit: the last and largest colony
    region: 2, target: 108, stars: [3, 5],
    deck: { hab: 5, green: 4, power: 3, drill: 3, lab: 3, dish: 2, pad: 2, rail: 2, rover: 1 },
    meteors: [{ turn: 3, cells: 2 }, { turn: 8, cells: 3 }, { turn: 13, cells: 3 }],
    map: [
      '~~~..#.**',
      '~...o...*',
      '..#.o..#.',
      '.........',
      'oo..H..oo',
      '.........',
      '.#..o.#..',
      '*...o...~',
      '**.#..~~~',
    ],
  },
];

export const SECTOR_COUNT = SECTORS.length;

/** Cards in a sector's deck (Normal). */
export const deckSize = (n: number): number => Object.values(SECTORS[n - 1].deck).reduce((s, v) => s + (v ?? 0), 0);

/** The modules a sector's deck holds (for the codex: unlocked by the furthest sector reached). */
export function cardsOf(n: number): CardId[] { return CARD_IDS.filter((c) => (SECTORS[n - 1].deck[c] ?? 0) > 0); }

/** The first sector whose deck holds a card. */
export function firstSectorOf(c: CardId): number { return SECTORS.findIndex((s) => (s.deck[c] ?? 0) > 0) + 1; }

/** Easy and Normal side by side (Normal is the game as designed; Easy only makes it gentler). */
export const TUNING = {
  //                     normal  easy
  targetMul: /*      */ [1, 0.85],
  extraCards: /*     */ [0, 2],
  meteorCells: /*    */ [0, -1],
  /** Cards played between a meteor warning and the strike. */
  fuse: /*           */ [2, 3],
} as const;

export interface Tune { targetMul: number; extraCards: number; meteorCells: number; fuse: number }

export function tune(easy: boolean): Tune {
  const i = easy ? 1 : 0;
  return { targetMul: TUNING.targetMul[i], extraCards: TUNING.extraCards[i], meteorCells: TUNING.meteorCells[i], fuse: TUNING.fuse[i] };
}

/** A sector's target with the tuning applied. */
export const targetOf = (n: number, t: Tune): number => Math.round(SECTORS[n - 1].target * t.targetMul);

export const HAND_SIZE = 3;

export const SCORE = {
  /** Points per rating point at the clear. */
  perRating: 10,
  /** Points per card left over (hand and deck) at the clear. */
  perCardLeft: 25,
  /** Per star. */
  perStar: 50,
};
