// Firefly Isle: where everything stands, in cells: the flat places the terrain keeps for the camps and
// the lantern stones, the ponds, the rivers and the paths between them.
import { World, PEAK, type Pad, type Pool, type Tor } from './world';

type P = [number, number];
/** Each region's camp and lantern stone, in the order of REGIONS (the peak has a camp at its foot). */
export const CAMPS: P[] = [[53, 87], [33, 75], [31, 45], [62, 20], [89, 33], [82, 63], [54, 68]];
export const STONES: P[] = [[60, 77], [7, 80], [36, 34], [51, 29], [82, 50], [75, 77]];
export const FARM: P = [47, 80];
export const TREE: P = PEAK;

const PADS: Pad[] = [
  ...CAMPS.map(([i, j]) => ({ i, j, r: 2, soft: 2 })),
  ...STONES.map(([i, j], n) => ({ i, j, r: n === 1 ? 1 : 2, soft: n === 4 || n === 1 ? 0 : 2 })),
  { i: FARM[0], j: FARM[1], r: 3, soft: 2 },
  { i: TREE[0], j: TREE[1], r: 3 },
];
const POOLS: Pool[] = [{ i: 66, j: 85, r: 2.3 }, { i: 71, j: 73, r: 2.2 }, { i: 81, j: 77, r: 2.6 }, { i: 77, j: 69, r: 1.6 }, { i: 89, j: 70, r: 2.3 }, { i: 28, j: 27, r: 2.2 }, { i: 70, j: 25, r: 1.6 }];
/** Lookout rocks, one or more in every region; ledges lead up to each (World.hewSteps). */
export const TORS: Tor[] = [
  { i: 45, j: 74, r: 1.6, up: 3 }, { i: 60, j: 88, r: 1.2, up: 2 }, { i: 56, j: 81, r: 0.8, up: 3 }, { i: 70, j: 79, r: 1.2, up: 3 },
  { i: 37, j: 81, r: 1.8, up: 4 }, { i: 24, j: 60, r: 1.5, up: 3 }, { i: 37, j: 61, r: 1.3, up: 3 },
  { i: 25, j: 38, r: 1.6, up: 4 }, { i: 38, j: 25, r: 1.3, up: 4 }, { i: 42, j: 48, r: 1.2, up: 3 }, { i: 26, j: 48, r: 1, up: 2 },
  { i: 48, j: 23, r: 1.4, up: 4 }, { i: 66, j: 15, r: 1.6, up: 3 }, { i: 68, j: 33, r: 1.3, up: 4 },
  { i: 77, j: 39, r: 1.7, up: 6 }, { i: 97, j: 39, r: 3, up: 4 }, { i: 97, j: 39, r: 1.7, up: 4 }, { i: 86, j: 26, r: 1.3, up: 4 }, { i: 92, j: 55, r: 1.3, up: 4 }, { i: 73, j: 47, r: 1, up: 4 },
  { i: 86, j: 80, r: 1.2, up: 3 }, { i: 93, j: 66, r: 1.4, up: 3 }, { i: 70, j: 64, r: 1, up: 3 },
];
const RIVERS: P[][] = [
  [[61, 61], [63, 67], [65, 74], [66, 85], [67, 93]],
  [[49, 45], [46, 38], [45, 30], [42, 22], [41, 10]],
  [[68, 56], [72, 62], [77, 69], [81, 77], [88, 84], [92, 88]],
  [[45, 61], [38, 66], [30, 66], [24, 66], [18, 66]],
];
const ROUTES: P[][] = [
  [[53, 93], CAMPS[0], [50, 81], STONES[0], CAMPS[6]],
  [CAMPS[6], [42, 70], CAMPS[1], [27, 76]],
  [CAMPS[1], [33, 58], CAMPS[2], STONES[2]],
  [CAMPS[2], [34, 22], [48, 18], CAMPS[3]],
  [CAMPS[3], [57, 26], STONES[3]],
  [CAMPS[3], [74, 28], CAMPS[4], [84, 44]],
  [CAMPS[4], [94, 48], CAMPS[5], STONES[5]],
  [CAMPS[5], [70, 66], CAMPS[6]],
  [STONES[5], [70, 82], CAMPS[0]],
  [CAMPS[6], [68, 58], [62, 42], [48, 46], [47, 58], [58, 62], [63, 52], [56, 46], [51, 54], [56, 57], [56, 55]],
];

/** Where rocks come down (rocks.ts): the ledge cell they lie on, the way it faces, the line they follow in cells, and how hard they are pushed. */
export const SLIDES: { perch: P; to: P; way: P[]; push: number; r: P; gap: P }[] = [
  // the way down from the canyon camp: off the bluff, then along the path
  { perch: [89, 36], to: [1, 0], way: [[90, 36.4], [90, 38], [90, 40], [90, 42], [89.6, 43.4], [88.7, 44.8]], push: 1.1, r: [0.75, 1.2], gap: [6, 21] },
  // three sides of the peak: over the terraces and across both turns of the path
  { perch: [57, 59], to: [0, 1], way: [[57, 60], [57, 62], [57, 64], [57, 65.6]], push: 3.4, r: [0.7, 1.15], gap: [5, 19] },
  { perch: [53, 55], to: [-1, 0], way: [[52, 55], [50, 55], [48, 55], [46, 55], [44, 55]], push: 4.2, r: [0.7, 1.15], gap: [6, 20] },
  { perch: [57, 48], to: [0, -1], way: [[57, 47], [57, 45], [57, 43], [57, 41.6]], push: 4.2, r: [0.7, 1.1], gap: [6, 22] },
];
/** One more flight of ledges, from a path's end up to the mesa's lantern: a cell on the mesa, a cell at its foot. */
export const MESA_STEPS: [P, P] = [[84, 48], [85, 43]];

export function buildWorld(): World { return new World(7).build(PADS.map((p) => ({ ...p })), TORS, POOLS, RIVERS, ROUTES, [MESA_STEPS]); }
