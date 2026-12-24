// Purple Sector: the eight circuits. Each is an original layout: the corners of a closed polygon in
// driving order, [x, z, radius] (x and z in steps of 10 m, x to the right, z down the page; the radius
// of the bend in metres). The first edge is the start straight. Height comes from the landscape's
// hills (hills()), which the road follows. track.ts turns this into a road, a racing line and speeds.
import type { TyreId } from './defs';

export type CircuitId = 'pinewood' | 'saltwind' | 'copper' | 'lantern' | 'highmoor' | 'tulip' | 'harbor' | 'crown';
export type SkyId = 'fair' | 'coast' | 'dusk' | 'night' | 'alpine' | 'spring' | 'grey' | 'autumn';
export interface CircuitDef {
  id: CircuitId;
  sky: SkyId;
  /** Road width (m). */
  width: number;
  /** The finish line: metres along the first edge. */
  start: number;
  /** Side of the pit lane: 1 left, -1 right of the road. */
  pit: 1 | -1;
  /** Height of the hills (m) and their size (m). */
  hills: number; roll: number; seed: number;
  /** Free road beside the track (m) before the barrier: wide in the country, almost none in a street. */
  runoff: number;
  /** What lies outside the bends. */
  trap: 'gravel' | 'grass' | 'tarmac';
  /** How likely rain is in a season round, 0..1. */
  rain: number;
  /** The tyre the engineer suggests for a dry race of normal length. */
  tyre: TyreId;
  p: [number, number, number][];
}

export const CIRCUITS: CircuitDef[] = [
  { id: 'pinewood', sky: 'fair', width: 14, start: 500, pit: 1, hills: 12, roll: 330, seed: 3, runoff: 15, trap: 'gravel', rain: 0.25, tyre: 'medium',
    p: [[56, 62, 70], [-46, 62, 38], [-45, 40, 48], [-27, 34, 40], [-35, 6, 130], [-16, -16, 110], [6, -10, 62], [11, 14, 26], [22, 14, 26], [26, -14, 95], [49, -22, 110], [60, 4, 75], [37, 19, 55], [39, 38, 34], [63, 39, 60]] },
  { id: 'saltwind', sky: 'coast', width: 14, start: 520, pit: -1, hills: 7, roll: 380, seed: 11, runoff: 14, trap: 'tarmac', rain: 0.15, tyre: 'medium',
    p: [[-66, 8, 55], [48, 8, 60], [55, 28, 30], [33, 30, 34], [31, 46, 60], [47, 57, 40], [35, 74, 85], [10, 68, 60], [4, 47, 40], [-12, 45, 60], [-20, 68, 70], [-42, 68, 60], [-45, 46, 30], [-30, 36, 26], [-46, 27, 90], [-64, 27, 60]] },
  { id: 'copper', sky: 'dusk', width: 13.5, start: 520, pit: -1, hills: 24, roll: 420, seed: 23, runoff: 14, trap: 'gravel', rain: 0, tyre: 'medium',
    p: [[0, -42, 34], [0, 62, 66], [23, 67, 62], [29, 44, 20], [13, 33, 22], [24, 17, 60], [48, 30, 120], [68, 45, 26], [76, 24, 36], [50, 12, 120], [33, -4, 75], [47, -18, 20], [70, -11, 46], [78, -33, 34], [48, -40, 160], [26, -26, 70], [14, -47, 34]] },
  { id: 'lantern', sky: 'night', width: 12.5, start: 440, pit: -1, hills: 3, roll: 420, seed: 31, runoff: 2.6, trap: 'tarmac', rain: 0.3, tyre: 'soft',
    p: [[-24, 0, 28], [62, 0, 17], [62, 22, 20], [46, 22, 18], [46, 38, 18], [68, 38, 24], [68, 61, 34], [30, 61, 16], [30, 45, 18], [14, 45, 18], [14, 65, 26], [-14, 65, 60], [-28, 44, 110], [-12, 32, 26], [-24, 18, 45]] },
  { id: 'highmoor', sky: 'alpine', width: 13.5, start: 500, pit: -1, hills: 30, roll: 460, seed: 44, runoff: 14, trap: 'gravel', rain: 0.35, tyre: 'medium',
    p: [[-60, 0, 90], [47, 0, 80], [52, -26, 60], [27, -36, 60], [24, -56, 75], [48, -68, 40], [40, -89, 60], [14, -86, 90], [5, -60, 62], [-12, -57, 60], [-21, -81, 70], [-46, -81, 55], [-50, -57, 24], [-29, -43, 19], [-42, -22, 100], [-68, -22, 70]] },
  { id: 'tulip', sky: 'spring', width: 14.5, start: 560, pit: 1, hills: 2, roll: 520, seed: 57, runoff: 15, trap: 'grass', rain: 0.4, tyre: 'hard',
    p: [[76, 0, 44], [-60, 0, 22], [-59, -14, 26], [-28, -18, 150], [-22, -38, 80], [-50, -47, 42], [-52, -68, 48], [-10, -69, 260], [16, -48, 210], [42, -58, 170], [68, -52, 70], [68, -33, 22], [56, -28, 22], [60, -15, 20], [79, -15, 34]] },
  { id: 'harbor', sky: 'grey', width: 13, start: 520, pit: 1, hills: 1, roll: 520, seed: 66, runoff: 7, trap: 'tarmac', rain: 0.5, tyre: 'medium',
    p: [[-58, 40, 40], [58, 40, 34], [63, 15, 30], [41, 14, 22], [38, -7, 34], [62, -11, 38], [60, -32, 38], [22, -33, 110], [5, -17, 95], [-15, -19, 60], [-20, -41, 34], [-45, -39, 40], [-44, -13, 70], [-14, -4, 80], [-14, 20, 34], [-36, 17, 30], [-58, 9, 32]] },
  { id: 'crown', sky: 'autumn', width: 14, start: 520, pit: 1, hills: 13, roll: 360, seed: 79, runoff: 15, trap: 'gravel', rain: 0.25, tyre: 'medium',
    p: [[0, 76, 60], [0, -30, 24], [15, -37, 28], [21, -15, 95], [38, -11, 70], [46, -38, 95], [71, -36, 70], [76, -6, 140], [51, 8, 80], [53, 29, 55], [77, 34, 44], [72, 58, 70], [45, 54, 95], [35, 36, 55], [19, 45, 60], [26, 71, 36], [13, 87, 30]] },
];
/** What the screens say about each circuit without building its road (check.ts compares them with the track). */
export const FACTS: Record<CircuitId, { len: number; bends: number; ideal: number }> = {
  pinewood: { len: 4096, bends: 11, ideal: 73.43 }, saltwind: { len: 3948, bends: 11, ideal: 74.65 }, copper: { len: 4544, bends: 11, ideal: 85.18 }, lantern: { len: 3656, bends: 13, ideal: 79.98 },
  highmoor: { len: 4484, bends: 13, ideal: 79.98 }, tulip: { len: 4404, bends: 7, ideal: 75.46 }, harbor: { len: 4936, bends: 16, ideal: 92.90 }, crown: { len: 4488, bends: 12, ideal: 79.73 },
};
/** The time to beat in the hot laps. */
export const purpleTime = (id: CircuitId): number => FACTS[id].ideal * PURPLE_SHARE;
export const PURPLE_SHARE = 1.045;
export const circuit = (id: string): CircuitDef => CIRCUITS.find((c) => c.id === id) ?? CIRCUITS[0];
export const SEASON_ROUNDS = CIRCUITS.length;

/** Height of the open landscape at a point: a few broad waves (the road and the ground both follow it). */
export function hills(c: CircuitDef, x: number, z: number): number {
  const k = (Math.PI * 2) / c.roll, a = c.seed * 1.7, b = c.seed * 0.9;
  const u = Math.sin(x * k * 0.62 + z * k * 0.21 + a) + 0.8 * Math.sin(z * k * 0.71 - x * k * 0.28 + b) + 0.42 * Math.sin(x * k * 1.27 + b * 2.3) * Math.cos(z * k * 1.13 + a * 1.9);
  return (u / 2.2) * c.hills;
}
