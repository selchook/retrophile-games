// Couch Hop: the numbers. Units are metres in the room (x to the right, y up, z towards the camera;
// the back wall stands at z = 0, the open side at z = depth). Furniture Kit models are drawn at
// K × their kit size (one floor tile is 2 m), the hero is a child of 1.2 m. Pure data, no Phaser.

/** Metres per Furniture Kit unit (a floor tile is one kit unit). */
export const K = 2;
/** Fixed simulation step (s). */
export const DT = 1 / 60;

/** The hero's body: a cylinder this wide and tall. */
export const HERO_R = 0.28;
export const HERO_H = 1.2;
/** How far the feet reach in from an edge and still stand (m). */
export const FOOT_R = 0.14;
/** Highest lip the hero walks up without a jump (m). */
export const STEP = 0.16;

/** Movement and jump tuning, Normal and Easy side by side (Easy only softens the room, never the jump). */
export interface Tune {
  hearts: number;
  /** Movers run at this share of their speed. */
  moverSpeed: number;
  /** Seconds a box holds after it is stepped on. */
  crumble: number;
  /** Par time is multiplied by this. */
  par: number;
}
export const TUNING: { normal: Tune; easy: Tune } = {
  normal: { hearts: 3, moverSpeed: 1, crumble: 0.6, par: 1 },
  easy: { hearts: 5, moverSpeed: 0.75, crumble: 0.95, par: 1.35 },
};

export const PHYS = {
  gravity: 28,
  run: 5.2,
  accelGround: 42,
  accelAir: 20,
  friction: 36,
  jump: 8.6,
  /** Released early while rising: the rise is cut to this. */
  jumpCut: 3.6,
  coyote: 0.1,
  buffer: 0.13,
  /** A bed throws the hero this high (m/s), more when JUMP is held as it lands. */
  bed: 10.6,
  bedHeld: 13.4,
  /** A cushion gives back this share of the fall, up to `softMax`; JUMP on it jumps a little higher. */
  soft: 0.5,
  softMax: 6,
  softJump: 1.12,
  maxFall: 22,
} as const;

/** Points. */
export const SCORE = {
  cookie: 10,
  teddy: 100,
  clear: 200,
  /** Per second under par. */
  perSecond: 10,
  /** No hot feet in the room. */
  cool: 300,
  /** At the end of a won run, per heart left. */
  heart: 250,
} as const;

/** How a piece behaves. */
export type Kind = 'static' | 'bed' | 'soft' | 'rug' | 'crumble' | 'goal' | 'decor';

/**
 * A Furniture Kit model's walkable shape: `parts` are boxes in fractions of the model's own
 * footprint (x from its left, z from its back: 0 is the back, 1 the front) with the top in kit units.
 * `flat`: a pillow laid on its back (the model stands upright).
 */
export interface Shape {
  kind: Kind;
  parts: [x0: number, x1: number, z0: number, z1: number, top: number][];
  flat?: boolean;
}

const box = (top: number): Shape['parts'] => [[0, 1, 0, 1, top]];
/** A seat with a backrest along its back edge. */
const seat = (top: number, back: number, depth = 0.22): Shape['parts'] => [[0, 1, 0, 1, top], [0, 1, 0, depth, back]];

export const SHAPES: Record<string, Shape> = {
  bedSingle: { kind: 'bed', parts: box(0.29) },
  bedDouble: { kind: 'bed', parts: box(0.29) },
  bedBunk: { kind: 'bed', parts: box(0.85) },
  loungeSofa: { kind: 'soft', parts: seat(0.23, 0.46) },
  loungeSofaLong: { kind: 'soft', parts: seat(0.23, 0.46, 0.11) },
  loungeDesignSofa: { kind: 'soft', parts: seat(0.2, 0.4) },
  loungeChair: { kind: 'soft', parts: seat(0.23, 0.46) },
  loungeDesignChair: { kind: 'soft', parts: seat(0.2, 0.4) },
  loungeSofaOttoman: { kind: 'soft', parts: box(0.23) },
  pillow: { kind: 'soft', parts: box(0.09), flat: true },
  pillowLong: { kind: 'soft', parts: box(0.09), flat: true },
  pillowBlue: { kind: 'soft', parts: box(0.06), flat: true },
  pillowBlueLong: { kind: 'soft', parts: box(0.09), flat: true },
  table: { kind: 'static', parts: box(0.33) },
  tableCross: { kind: 'static', parts: box(0.35) },
  tableCoffee: { kind: 'static', parts: box(0.23) },
  desk: { kind: 'static', parts: box(0.38) },
  sideTable: { kind: 'static', parts: box(0.38) },
  cabinetTelevision: { kind: 'static', parts: box(0.31) },
  bookcaseOpenLow: { kind: 'static', parts: box(0.4) },
  bookcaseClosedWide: { kind: 'static', parts: box(0.79) },
  bookcaseOpen: { kind: 'static', parts: box(0.88) },
  kitchenCabinet: { kind: 'static', parts: box(0.45) },
  kitchenSink: { kind: 'static', parts: box(0.45) },
  kitchenStove: { kind: 'static', parts: box(0.45) },
  kitchenFridge: { kind: 'static', parts: box(0.92) },
  stoolBar: { kind: 'static', parts: box(0.44) },
  washer: { kind: 'static', parts: box(0.47) },
  dryer: { kind: 'static', parts: box(0.47) },
  bathtub: { kind: 'static', parts: box(0.35) },
  chair: { kind: 'static', parts: seat(0.24, 0.47, 0.2) },
  chairDesk: { kind: 'static', parts: [[0, 1, 0.2, 1, 0.23], [0.1, 0.9, 0, 0.2, 0.61]] },
  cardboardBoxClosed: { kind: 'crumble', parts: box(0.28) },
  cardboardBoxOpen: { kind: 'static', parts: box(0.28) },
  rugRound: { kind: 'rug', parts: box(0.008) },
  rugSquare: { kind: 'rug', parts: box(0.008) },
  rugRectangle: { kind: 'rug', parts: box(0.008) },
  rugRounded: { kind: 'rug', parts: box(0.008) },
  rugDoormat: { kind: 'goal', parts: box(0.01) },
  floorFull: { kind: 'goal', parts: box(0.05) },
};

/**
 * Each model's bounding box in kit units: [minX, minY, minZ, sizeX, sizeY, sizeZ] (measured from the
 * GLBs, docs/assets/furniture-kit.txt). The sim works from these; the view centres the meshes the same way.
 */
export const BOX: Record<string, [number, number, number, number, number, number]> = {
  bear: [0, 0, -0.25, 0.39, 0.45, 0.25],
  bedSingle: [-0.02, 0, -1.74, 0.97, 0.37, 1.74],
  bedDouble: [-0.02, 0, -1.74, 0.97, 0.38, 1.74],
  bedBunk: [-0.4, 0, -1.77, 0.97, 0.85, 1.77],
  bookcaseClosedWide: [0, 0, -0.25, 0.8, 0.79, 0.25],
  bookcaseOpen: [0, 0, -0.25, 0.4, 0.88, 0.25],
  bookcaseOpenLow: [0, 0, -0.25, 0.4, 0.4, 0.25],
  books: [0, 0, -0.09, 0.15, 0.1, 0.09],
  cabinetTelevision: [0, 0, -0.25, 0.8, 0.31, 0.25],
  cardboardBoxClosed: [0, 0, -0.21, 0.21, 0.28, 0.21],
  cardboardBoxOpen: [-0.08, 0, -0.21, 0.37, 0.28, 0.21],
  chair: [0, 0, -0.2, 0.2, 0.47, 0.2],
  chairDesk: [0, 0, -0.31, 0.33, 0.61, 0.31],
  coatRackStanding: [-0.14, 0, -0.14, 0.27, 0.77, 0.27],
  computerScreen: [0, 0, -0.1, 0.39, 0.29, 0.1],
  desk: [-0.01, 0, -0.38, 0.73, 0.38, 0.39],
  doorway: [0, 0, -0.1, 0.49, 1.01, 0.11],
  doorwayFront: [0, 0, -0.1, 0.49, 1.01, 0.11],
  dryer: [0, 0, -0.35, 0.39, 0.47, 0.38],
  floorFull: [0, 0, -1, 1, 0.05, 1],
  kitchenCabinet: [0, 0, -0.45, 0.43, 0.45, 0.45],
  kitchenFridge: [0, 0, -0.28, 0.43, 0.92, 0.29],
  kitchenFridgeLarge: [0, 0, -0.34, 0.52, 0.92, 0.41],
  kitchenSink: [0, 0, -0.45, 0.43, 0.49, 0.45],
  kitchenStove: [0, 0, -0.45, 0.43, 0.45, 0.45],
  kitchenMicrowave: [0, 0, -0.22, 0.29, 0.18, 0.23],
  kitchenCoffeeMachine: [0, 0, -0.24, 0.19, 0.18, 0.24],
  lampRoundFloor: [-0.02, 0, -0.15, 0.15, 0.86, 0.18],
  lampRoundTable: [-0.02, 0, -0.15, 0.15, 0.31, 0.18],
  lampSquareFloor: [0, 0, -0.12, 0.12, 0.86, 0.12],
  laptop: [0, 0, -0.24, 0.26, 0.16, 0.24],
  loungeChair: [0, 0, -0.41, 0.49, 0.46, 0.41],
  loungeDesignChair: [0, 0, -0.41, 0.73, 0.4, 0.41],
  loungeDesignSofa: [0, 0, -0.41, 1.12, 0.4, 0.41],
  loungeSofa: [0, 0, -0.41, 0.98, 0.46, 0.41],
  loungeSofaLong: [0, 0, -0.41, 0.98, 0.46, 0.82],
  loungeSofaOttoman: [0.47, 0, -0.04, 0.44, 0.23, 0.45],
  paneling: [0, 0, 0, 0.5, 0.59, 0.03],
  pillow: [0, 0, -0.09, 0.23, 0.22, 0.09],
  pillowBlue: [0, 0, -0.06, 0.23, 0.13, 0.06],
  pillowBlueLong: [-0.13, 0, -0.09, 0.52, 0.22, 0.09],
  pillowLong: [0, 0, -0.09, 0.39, 0.22, 0.09],
  plantSmall1: [-0.05, 0, -0.05, 0.09, 0.14, 0.09],
  plantSmall2: [-0.05, 0, -0.05, 0.09, 0.14, 0.09],
  plantSmall3: [-0.04, 0, -0.05, 0.08, 0.14, 0.1],
  pottedPlant: [-0.11, 0, -0.12, 0.21, 0.65, 0.24],
  radio: [0, 0, -0.1, 0.32, 0.23, 0.1],
  rugDoormat: [0, 0, -0.24, 0.43, 0.01, 0.24],
  rugRectangle: [0, 0, -0.92, 1.57, 0.01, 0.92],
  rugRound: [0, 0, -0.92, 0.92, 0.01, 0.92],
  rugRounded: [0, 0, -0.92, 1.57, 0.01, 0.92],
  rugSquare: [0, 0, -0.92, 0.9, 0.01, 0.92],
  sideTable: [-0.01, 0, -0.21, 0.53, 0.38, 0.22],
  speaker: [0, 0, -0.15, 0.15, 0.64, 0.15],
  stoolBar: [0, 0, -0.23, 0.27, 0.43, 0.23],
  table: [0, 0, -0.45, 0.84, 0.33, 0.45],
  tableCoffee: [-0.46, 0, -0.3, 0.66, 0.23, 0.4],
  tableCross: [0, 0, -0.45, 0.85, 0.35, 0.45],
  televisionModern: [-0.34, 0, -0.06, 0.68, 0.45, 0.13],
  trashcan: [-0.12, 0, -0.1, 0.23, 0.43, 0.21],
  wall: [0, 0, -0.05, 1, 1.29, 0.05],
  wallDoorway: [0, 0, -0.07, 1, 1.29, 0.09],
  wallWindow: [0, 0, -0.07, 1, 1.29, 0.09],
  wallWindowSlide: [0, 0, -0.07, 1, 1.29, 0.09],
  washer: [0, 0, -0.35, 0.39, 0.47, 0.49],
  bathtub: [0, 0, -0.56, 1.19, 0.42, 0.56],
  tableRound: [0, -0.27, -0.8, 0.69, 0.37, 0.8],
};

/** The model's footprint in metres at scale `s` (x along its width, z along its depth), before turning. */
export function footprint(name: string, s = 1): { w: number; d: number; h: number } {
  const b = BOX[name] ?? [0, 0, -1, 1, 1, 1];
  const sh = SHAPES[name];
  // a flat pillow lies on its back: its height becomes the depth
  if (sh?.flat) return { w: b[3] * K * s, d: b[4] * K * s, h: b[5] * K * s };
  return { w: b[3] * K * s, d: b[5] * K * s, h: b[4] * K * s };
}

/** Rotates the local offset (x, z) by `r` quarter turns the way three.js turns about +y. */
export function turn(x: number, z: number, r: number): [number, number] {
  switch (((r % 4) + 4) % 4) {
    case 1: return [z, -x];
    case 2: return [-x, -z];
    case 3: return [-z, x];
    default: return [x, z];
  }
}
