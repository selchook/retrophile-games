// Skate Street: the numbers and the content. The world, the tuning (Easy and Normal side by side),
// the tricks and their points, the five districts and the eight hand-made courses, written as rows
// of the street (sections.ts holds the rows). Everything here is plain data: the simulation
// (sim.ts), the bot (bot.ts) and the balance check (balance.ts) run without a browser.

/** Kit units to metres: one Mini Skate tile is one lane wide. */
export const K = 2.2;
/** The three lanes' x (m). */
export const LANES = [-K, 0, K];
/** A row of a section is this long (m). */
export const ROW = 4;
/** Gravity (m/s²). */
export const G = 26;
/** Ollie take-off speed (m/s): an apex of about 1.3 m. */
export const OLLIE_V = 8.2;
/** Fixed simulation step (s). */
export const STEP = 1 / 60;

export interface Tune {
  easy: boolean;
  /** Boards (lives) at the start of a run and the most a run can hold. */
  boards: number;
  /** Speed at the start of course 1 and how much each later course adds (m/s). */
  v0: number;
  vPerCourse: number;
  /** How much the speed rises from a course's start to its finish line (m/s). */
  vRise: number;
  /** Endless: start speed, top speed and the metres it takes to get there. */
  endlessV0: number;
  endlessVTop: number;
  endlessRampM: number;
  /** A flip still turning this many seconds before its end at touch-down still counts as landed. */
  landWin: number;
  /** Half the rider's width for hits (m): Easy forgives a clipped lane change. */
  hitHalf: number;
  /** How far off a rail's line the board may be and still lock on (m). */
  grindSnap: number;
  /** Seconds a manual holds before the board drops. */
  manualMax: number;
  /** Seconds rolling on the ground before a combo is banked. */
  comboGrace: number;
}

/** Easy and Normal side by side (Normal is the game as designed; Easy is genuinely gentler). */
export const TUNING: Record<'normal' | 'easy', Tune> = {
  normal: { easy: false, boards: 3, v0: 9.6, vPerCourse: 0.42, vRise: 2.8, endlessV0: 9.6, endlessVTop: 16.5, endlessRampM: 3200, landWin: 0.07, hitHalf: 0.34, grindSnap: 0.75, manualMax: 3.2, comboGrace: 0.5 },
  easy: { easy: true, boards: 5, v0: 8.4, vPerCourse: 0.3, vRise: 1.8, endlessV0: 8.4, endlessVTop: 13.5, endlessRampM: 4200, landWin: 0.17, hitHalf: 0.22, grindSnap: 1.0, manualMax: 4.6, comboGrace: 0.75 },
};
export const tune = (easy: boolean): Tune => (easy ? TUNING.easy : TUNING.normal);

// ------------------------------------------------------------------ tricks

export type TrickKind = 'flip' | 'grab' | 'grind' | 'manual' | 'air';

export interface TrickDef {
  id: string;
  kind: TrickKind;
  /** Base points. */
  pts: number;
  /** A flip's turning time (s). */
  dur?: number;
  /** A flip's turns of the board: roll (kickflip), yaw (shove-it). */
  roll?: number;
  yaw?: number;
}

/** The flips in the order the trick button cycles them through a combo. */
export const FLIPS: TrickDef[] = [
  { id: 'kickflip', kind: 'flip', pts: 100, dur: 0.4, roll: 1 },
  { id: 'heelflip', kind: 'flip', pts: 110, dur: 0.4, roll: -1 },
  { id: 'shoveit', kind: 'flip', pts: 80, dur: 0.34, yaw: 0.5 },
  { id: 'treflip', kind: 'flip', pts: 220, dur: 0.58, roll: 1, yaw: 1 },
];
/** The grabs, cycled the same way. */
export const GRABS: TrickDef[] = [
  { id: 'indy', kind: 'grab', pts: 60 },
  { id: 'melon', kind: 'grab', pts: 70 },
  { id: 'tailgrab', kind: 'grab', pts: 70 },
];
/** A grab earns this much more for every tenth of a second held past GRAB_MIN. */
export const GRAB_TICK = 14;
export const GRAB_MIN = 0.2;

export const GRINDS: Record<'rail' | 'high' | 'ledge' | 'bench', TrickDef> = {
  rail: { id: 'fiftyfifty', kind: 'grind', pts: 75 },
  high: { id: 'smith', kind: 'grind', pts: 110 },
  ledge: { id: 'boardslide', kind: 'grind', pts: 85 },
  bench: { id: 'benchgrind', kind: 'grind', pts: 80 },
};
/** Grind points per metre. */
export const GRIND_PER_M = 38;
export const MANUAL: TrickDef = { id: 'manual', kind: 'manual', pts: 50 };
export const MANUAL_PER_S = 70;
/** Big air off a ramp: base and per second in the air. */
export const BIG_AIR: TrickDef = { id: 'bigair', kind: 'air', pts: 60 };
export const AIR_PER_S = 110;
/** An ollie over something counts a little but adds nothing to the multiplier. */
export const OLLIE_PTS = 15;

export const TRICK_IDS = [...FLIPS, ...GRABS, ...Object.values(GRINDS), MANUAL, BIG_AIR].map((d) => d.id);

/** The combo multiplier: one step per different trick in it, at most this many. */
export const MULT_CAP = 10;
/** A repeated trick in one combo is worth this much of the last time (at least REPEAT_MIN). */
export const REPEAT_K = 0.6;
export const REPEAT_MIN = 0.2;

export const SCORE = {
  sticker: 100,
  finish: 1000,
  /** Per board still in hand at a course's finish line. */
  perBoard: 300,
  /** Endless: points per metre rolled. */
  perMetre: 1,
};

// ------------------------------------------------------------------ the districts

export type DistrictId = 'plaza' | 'boardwalk' | 'schoolyard' | 'yard' | 'night';

export interface District {
  id: DistrictId;
  sky: number;
  fog: number;
  fogNear: number;
  fogFar: number;
  hemiSky: number;
  hemiGround: number;
  ambient: number;
  sun: number;
  sunI: number;
  /** The street's surface texture and the sidewalk's. */
  ground: 'paving' | 'planks' | 'court' | 'concrete' | 'asphalt';
  /** The skate pieces in the kit's other palette (variation-a). */
  alt: boolean;
}

export const DISTRICTS: Record<DistrictId, District> = {
  plaza: { id: 'plaza', sky: 0x8fd0ff, fog: 0xcfe9ff, fogNear: 40, fogFar: 120, hemiSky: 0xeaf6ff, hemiGround: 0x8a7a64, ambient: 1.6, sun: 0xffffff, sunI: 2.3, ground: 'paving', alt: false },
  boardwalk: { id: 'boardwalk', sky: 0xffb27a, fog: 0xffd2a8, fogNear: 36, fogFar: 115, hemiSky: 0xffe2c8, hemiGround: 0x8a6a50, ambient: 1.55, sun: 0xffd2a0, sunI: 2.2, ground: 'planks', alt: false },
  schoolyard: { id: 'schoolyard', sky: 0x9fe0ff, fog: 0xd8f2ff, fogNear: 40, fogFar: 120, hemiSky: 0xf0fbff, hemiGround: 0x6a8a5a, ambient: 1.65, sun: 0xffffff, sunI: 2.2, ground: 'court', alt: true },
  yard: { id: 'yard', sky: 0xa9b4c4, fog: 0xc2c8d2, fogNear: 34, fogFar: 105, hemiSky: 0xe0e6f0, hemiGround: 0x6a6660, ambient: 1.55, sun: 0xfff2e0, sunI: 1.9, ground: 'concrete', alt: false },
  night: { id: 'night', sky: 0x1a1440, fog: 0x2a2050, fogNear: 30, fogFar: 100, hemiSky: 0x8a90ff, hemiGround: 0x30284a, ambient: 1.15, sun: 0xb8c4ff, sunI: 1.0, ground: 'asphalt', alt: true },
};
export const DISTRICT_ORDER: DistrictId[] = ['plaza', 'boardwalk', 'schoolyard', 'yard', 'night'];

// ------------------------------------------------------------------ the courses

export interface CourseDef {
  n: number;
  district: DistrictId;
  /** Section ids in order (sections.ts); every section is followed by GAP_ROWS empty rows. */
  sections: string[];
  /** Course scores for the second and third star (the first is the finish line). */
  stars: [number, number];
}

/** Empty rows after every section. */
export const GAP_ROWS = 2;
/** Empty rows before the first section (the run-up). */
export const LEAD_ROWS = 5;

export const COURSES: CourseDef[] = [
  {
    n: 1, district: 'plaza', stars: [15000, 30000],
    sections: ['tutLane', 'tutOllie', 'tutGrind', 'tutTrick', 'tutManual', 'warm', 'pallets', 'rail1', 'kicker', 'ledges', 'pads', 'cars1', 'rails3', 'benches', 'kicker', 'zigzag', 'combo1', 'warm2'],
  },
  {
    n: 2, district: 'boardwalk', stars: [16500, 34000],
    sections: ['warm', 'fences', 'rail1', 'benches', 'npc1', 'kicker', 'pallets', 'ledges', 'cars1', 'pads', 'rails3', 'mixed1', 'quarter', 'zigzag', 'benches', 'fenceRun', 'combo1', 'warm2'],
  },
  {
    n: 3, district: 'schoolyard', stars: [17000, 30000],
    sections: ['warm', 'steps', 'ledges', 'npc1', 'rails3', 'kickRail', 'cars2', 'benches', 'pads', 'quarter', 'mixed1', 'steps', 'combo1', 'zigzag', 'fences', 'rail1', 'scooters', 'warm2'],
  },
  {
    n: 4, district: 'plaza', stars: [20000, 32000],
    sections: ['warm', 'highRail', 'platform', 'cars2', 'combo2', 'npc1', 'fenceRun', 'kickRail', 'benches', 'mixed2', 'quarter', 'rails3', 'steps', 'zigzag', 'gauntlet', 'pads', 'combo1', 'warm2'],
  },
  {
    n: 5, district: 'yard', stars: [24500, 34000],
    sections: ['warm', 'mixed2', 'platform', 'scooters', 'highRail', 'cars2', 'kickRail', 'ledgeLine', 'fenceRun', 'quarter', 'gauntlet', 'combo2', 'steps', 'npc2', 'rails3', 'bigLine', 'combo1', 'warm2'],
  },
  {
    n: 6, district: 'boardwalk', stars: [17500, 34000],
    sections: ['warm', 'bigLine', 'npc2', 'combo2', 'cars2', 'highRail', 'fenceRun', 'platform', 'mixed2', 'ledgeLine', 'quarter', 'gauntlet', 'scooters', 'kickRail', 'zigzag', 'combo1', 'steps', 'warm2'],
  },
  {
    n: 7, district: 'yard', stars: [19500, 34000],
    sections: ['warm', 'gauntlet', 'platform', 'npc2', 'highRail', 'bigLine', 'cars3', 'combo2', 'fenceRun', 'kickRail', 'mixed2', 'scooters', 'quarter', 'ledgeLine', 'gauntlet', 'combo1', 'platform', 'warm2'],
  },
  {
    n: 8, district: 'night', stars: [19000, 34000],
    sections: ['warm', 'cars3', 'bigLine', 'npc2', 'highRail', 'gauntlet', 'platform', 'combo2', 'scooters', 'fenceRun', 'kickRail', 'cars3', 'quarter', 'mixed2', 'ledgeLine', 'gauntlet', 'combo1', 'bigLine', 'warm2'],
  },
];
export const COURSE_COUNT = COURSES.length;

/** The endless street's sections by tier (sections.ts); the tier rises with the distance. */
export const ENDLESS_TIERS: string[][] = [
  ['warm', 'pallets', 'rail1', 'kicker', 'ledges', 'pads', 'cars1', 'rails3', 'benches', 'zigzag', 'fences'],
  ['npc1', 'quarter', 'mixed1', 'steps', 'combo1', 'kickRail', 'cars2', 'fenceRun', 'scooters', 'highRail'],
  ['platform', 'combo2', 'mixed2', 'ledgeLine', 'gauntlet', 'bigLine', 'npc2', 'cars3'],
];
/** Endless: metres per district before the street moves on to the next. */
export const ENDLESS_DISTRICT_M = 520;

export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
