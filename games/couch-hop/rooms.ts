// Couch Hop: the twelve rooms in three homes, hand laid out. Positions are metres from the room's
// back-left corner (x to the right, z towards the open side). A room is w × d floor tiles of 2 m.
//   - `pieces`: the furniture (defs.ts SHAPES says how each model behaves); `r` turns it by
//     quarter turns, `s` scales it, `move` sends it to and fro along a track, `decor` makes it
//     scenery only, `y: n` stands it on something n metres up.
//   - `start` is on the first bed; the exit is a door with a wooden landing and a doormat.
//   - `teddies` (three per room, the room's stars) and `cookies` sit on the top under them
//     (or at an explicit height over a gap).
//   - `learn`: the pieces this room shows for the first time (a toast says what they do).
import type { Kind } from './defs';

export interface PieceDef {
  m: string;
  x: number;
  z: number;
  r?: number;
  s?: number;
  y?: number;
  kind?: Kind;
  decor?: boolean;
  move?: { to: [number, number]; speed: number; wait?: number; phase?: number };
}

export interface RoomDef {
  /** Its number, 1..12 (set below). */
  n?: number;
  /** Floor tiles across and deep. */
  w: number;
  d: number;
  /** Seconds for the time bonus. */
  par: number;
  start: [number, number];
  exit: { side: 'right' | 'back'; at: number };
  /** Back-wall segments (2 m each, from the left) with a window. */
  windows: number[];
  pieces: PieceDef[];
  teddies: [number, number, number?][];
  /** The way through (waypoints on the pieces, the teddies on the way), for the bot and the room check. */
  route: [number, number][];
  cookies: [number, number, number?][];
  learn?: string[];
}

export const HOMES = ['flat', 'house', 'villa'] as const;
export type HomeId = (typeof HOMES)[number];
export const homeOf = (n: number): HomeId => HOMES[Math.floor((n - 1) / 4)];
export const inHomeOf = (n: number): number => ((n - 1) % 4) + 1;

/** Each home's wall paint, cushion colour and lava glow. */
export const HOME_LOOK: Record<HomeId, { wall: number; trim: number; cushion: number; rug: number; sky: number }> = {
  flat: { wall: 0xf4dcb8, trim: 0xe9c590, cushion: 0xe8604a, rug: 0x5aa0d8, sky: 0x2a2346 },
  house: { wall: 0xcfe6d4, trim: 0xb2d4ba, cushion: 0x4a8ad8, rug: 0xe8a23c, sky: 0x1f2c44 },
  villa: { wall: 0xf1d8e6, trim: 0xe0bcd0, cushion: 0x8a5ad0, rug: 0x48b890, sky: 0x2c2038 },
};

const P = (m: string, x: number, z: number, r = 0, o: Partial<PieceDef> = {}): PieceDef => ({ m, x, z, r, ...o });
const D = (m: string, x: number, z: number, r = 0, o: Partial<PieceDef> = {}): PieceDef => ({ m, x, z, r, decor: true, ...o });

export const ROOMS: RoomDef[] = [
  // ------------------------------------------------------------------ the flat
  // 1 · bedroom: jump, a bed throws you high, a sofa is soft
  {
    w: 6, d: 4, par: 15, start: [1.4, 3.2], exit: { side: 'right', at: 5 }, windows: [1, 4],
    learn: ['bed', 'soft'],
    pieces: [
      P('bedSingle', 2.2, 3.2, 1),
      P('bookcaseClosedWide', 3.0, 0.6),
      P('sideTable', 5.0, 3.2),
      P('loungeSofa', 7.2, 3.0),
      P('rugRound', 6.0, 6.2),
      P('table', 9.0, 4.6),
      D('lampRoundFloor', 0.5, 0.6),
      D('pottedPlant', 11.3, 0.6),
      D('lampRoundTable', 4.7, 3.2, 0, { y: 0.76 }),
      D('books', 9.4, 4.4, 1, { y: 0.66 }),
      D('plantSmall2', 2.6, 0.6, 0, { y: 1.58 }),
    ],
    teddies: [[3.4, 0.6], [6.0, 6.2], [7.9, 2.68]],
    cookies: [[4.3, 3.2, 1.6], [5.0, 3.2], [6.2, 3.1, 1.5], [7.0, 3.15], [6.6, 4.8, 1.2], [8.2, 5.2, 1.3], [10.3, 4.9, 1.1]],
    route: [[3.4, 0.6], [5.0, 3.2], [7.0, 3.15], [7.9, 2.68], [7.0, 3.15], [6.0, 6.2], [9.0, 4.6], [11.0, 5.0]],
  },
  // 2 · living room: rugs are islands, the floor is still lava
  {
    w: 7, d: 4, par: 25, start: [1.4, 6.0], exit: { side: 'right', at: 3 }, windows: [1, 3, 5],
    learn: ['rug'],
    pieces: [
      P('bedDouble', 2.0, 6.0, 1),
      P('rugRectangle', 5.8, 5.9),
      P('tableCoffee', 5.8, 5.9),
      P('loungeSofa', 5.8, 3.0),
      P('cabinetTelevision', 5.8, 0.5),
      P('rugRound', 9.4, 4.6),
      P('loungeDesignSofa', 11.2, 6.3),
      P('loungeSofaOttoman', 11.0, 3.0),
      P('sideTable', 9.4, 1.0),
      D('televisionModern', 5.8, 0.45, 0, { y: 0.62 }),
      D('speaker', 7.0, 0.4),
      D('pottedPlant', 0.5, 0.6),
      D('lampSquareFloor', 13.5, 6.6),
      D('radio', 9.6, 1.0, 0, { y: 0.76 }),
    ],
    teddies: [[5.3, 0.5], [9.2, 1.0], [11.6, 6.4]],
    cookies: [[4.6, 5.9], [5.8, 5.9], [5.8, 4.4, 1.6], [7.6, 3.6, 1.2], [9.4, 4.6], [10.6, 5.8, 1.1], [12.4, 3.0, 1.0]],
    route: [[5.8, 5.9], [5.6, 3.15], [5.3, 0.5], [5.6, 3.15], [9.4, 4.6], [11.6, 6.4], [9.4, 4.6], [11.0, 3.0], [9.2, 1.0], [11.0, 3.0], [13.0, 3.0]],
  },
  // 3 · kitchen: cardboard boxes give way a moment after you land
  {
    w: 6, d: 4, par: 20, start: [1.4, 6.4], exit: { side: 'back', at: 11 }, windows: [1, 2],
    learn: ['crumble'],
    pieces: [
      P('bedSingle', 2.2, 6.4, 1),
      P('kitchenCabinet', 1.43, 2.0, 2), P('kitchenSink', 2.29, 2.0, 2), P('kitchenStove', 3.15, 2.0, 2), P('kitchenCabinet', 4.01, 2.0, 2),
      P('kitchenFridge', 5.8, 0.3),
      P('cardboardBoxClosed', 4.7, 6.2, 0, { s: 1.6 }),
      P('table', 6.2, 4.6),
      P('cardboardBoxClosed', 8.0, 4.0, 0, { s: 1.6 }),
      P('cardboardBoxClosed', 9.4, 2.7, 0, { s: 1.6 }),
      P('stoolBar', 8.6, 6.4),
      D('kitchenMicrowave', 1.4, 2.0, 2, { y: 0.9 }),
      D('kitchenCoffeeMachine', 4.0, 2.0, 2, { y: 0.9 }),
      D('pottedPlant', 0.5, 0.5),
      D('trashcan', 7.4, 0.4),
    ],
    teddies: [[1.5, 2.0], [5.8, 0.3], [8.6, 6.4]],
    cookies: [[3.6, 4.0, 2.2], [4.7, 6.2, 1.5], [5.6, 5.4, 1.4], [7.1, 4.3, 1.4], [8.0, 4.0, 1.5], [8.7, 3.3, 1.7], [9.4, 2.7, 1.5], [10.4, 1.4, 1.2]],
    route: [[1.5, 2.0], [3.0, 2.0], [5.8, 0.3], [4.0, 2.0], [6.2, 4.6], [8.6, 6.4], [6.6, 4.6], [8.0, 4.0], [9.4, 2.7], [11.0, 1.0]],
  },
  // 4 · hallway: a sliding ottoman carries you along
  {
    w: 9, d: 3, par: 28, start: [1.4, 3.0], exit: { side: 'right', at: 3 }, windows: [2, 6],
    learn: ['mover'],
    pieces: [
      P('bedSingle', 2.0, 3.0, 1),
      P('bookcaseOpenLow', 4.8, 0.6),
      P('rugSquare', 4.8, 4.4),
      P('loungeSofaOttoman', 6.6, 3.2, 0, { move: { to: [9.6, 3.2], speed: 1.6, wait: 0.6 } }),
      P('bookcaseOpenLow', 11.0, 1.4),
      P('bookcaseClosedWide', 12.6, 0.5),
      P('cardboardBoxClosed', 11.4, 3.6, 0, { s: 1.6 }),
      P('cardboardBoxClosed', 12.8, 4.2, 0, { s: 1.6 }),
      P('loungeSofaOttoman', 14.4, 1.8, 0, { move: { to: [14.4, 4.4], speed: 1.4, wait: 0.6, phase: 0.3 } }),
      P('sideTable', 15.2, 5.8),
      D('coatRackStanding', 0.5, 0.5),
      D('lampSquareFloor', 8.6, 0.4),
      D('pottedPlant', 17.4, 0.5),
      D('plantSmall1', 4.6, 0.6, 0, { y: 0.8 }),
    ],
    teddies: [[5.0, 0.6], [12.8, 0.5], [15.4, 5.8]],
    cookies: [[4.8, 4.4], [6.6, 3.2], [8.0, 3.2], [9.6, 3.2], [10.6, 2.2, 1.5], [11.4, 3.6, 1.5], [12.8, 4.2, 1.5], [13.6, 3.2, 1.5], [16.0, 3.4, 1.3]],
    route: [[5.0, 0.6], [4.8, 4.4], [6.6, 3.2], [11.0, 1.4], [12.8, 0.5], [11.0, 1.4], [11.4, 3.6], [12.8, 4.2], [14.4, 1.8], [15.4, 5.8], [17.0, 3.0]],
  },
  // ------------------------------------------------------------------ the family house
  // 5 · kids' room: a bunk bed, pillows on the floor
  {
    w: 7, d: 4, par: 30, start: [1.4, 5.6], exit: { side: 'back', at: 13 }, windows: [1, 3],
    learn: ['pillow'],
    pieces: [
      P('bedBunk', 2.0, 5.6, 1),
      P('pillow', 5.0, 6.2, 0, { s: 1.6 }),
      P('pillowLong', 6.8, 4.6, 0, { s: 1.6 }),
      P('bedSingle', 9.0, 4.0),
      P('bookcaseOpen', 6.0, 0.4),
      P('cardboardBoxClosed', 11.2, 3.8, 0, { s: 1.6 }),
      P('desk', 12.6, 6.4),
      P('pillowBlueLong', 3.6, 2.2, 0, { s: 1.4 }),
      D('lampRoundFloor', 0.5, 0.5),
      D('laptop', 12.9, 6.4, 0, { y: 0.76 }),
      D('books', 5.9, 0.4, 0, { y: 1.76 }),
      D('speaker', 8.0, 0.4),
    ],
    teddies: [[6.0, 0.4], [9.0, 4.0, 3.6], [12.6, 6.4]],
    cookies: [[3.6, 5.9, 2.4], [5.0, 6.2], [6.8, 4.6], [7.9, 4.3, 1.4], [9.0, 4.0, 2.6], [10.2, 3.9, 1.6], [11.6, 2.6, 1.8]],
    route: [[5.0, 6.2], [6.8, 4.6], [9.0, 4.4], [8.4, 2.6], [6.0, 0.4], [9.0, 3.4], [9.0, 4.0], [11.2, 3.8], [12.6, 6.4], [11.2, 3.8], [13.0, 1.0]],
  },
  // 6 · study: rolling desk chairs
  {
    w: 8, d: 4, par: 18, start: [1.4, 5.4], exit: { side: 'right', at: 5 }, windows: [2, 5],
    learn: ['chair'],
    pieces: [
      P('bedSingle', 2.0, 5.4, 1),
      P('bookcaseOpenLow', 4.6, 2.4),
      P('desk', 7.0, 1.0),
      P('bookcaseClosedWide', 9.6, 0.5),
      P('chairDesk', 5.4, 5.2, 2, { s: 1.3, move: { to: [8.6, 5.2], speed: 1.4, wait: 0.7 } }),
      P('chairDesk', 10.2, 3.0, 2, { s: 1.3, move: { to: [10.2, 6.2], speed: 1.2, wait: 0.7, phase: 0.5 } }),
      P('bookcaseOpenLow', 11.8, 0.5),
      P('sideTable', 12.4, 4.4),
      D('computerScreen', 7.2, 0.9, 0, { y: 0.76 }),
      D('lampRoundTable', 6.4, 0.8, 0, { y: 0.76 }),
      D('pottedPlant', 15.4, 0.5),
      D('lampSquareFloor', 0.5, 0.5),
      D('books', 11.7, 0.5, 0, { y: 0.8 }),
    ],
    teddies: [[7.2, 1.0], [9.8, 0.5], [11.8, 0.5]],
    cookies: [[4.6, 2.4], [5.8, 1.6, 1.6], [8.3, 0.8, 2.2], [5.4, 5.2, 1.3], [7.0, 5.2, 1.3], [9.4, 4.2, 1.6], [11.3, 4.2, 1.5], [13.4, 4.8, 1.1]],
    route: [[4.6, 2.4], [7.2, 1.0], [9.8, 0.5], [10.2, 3.2], [11.8, 0.5], [10.2, 3.2], [12.4, 4.4], [15.0, 5.0]],
  },
  // 7 · laundry room: baskets slide across
  {
    w: 7, d: 4, par: 26, start: [1.4, 6.2], exit: { side: 'back', at: 13 }, windows: [2],
    learn: ['basket'],
    pieces: [
      P('bedSingle', 2.0, 6.2, 1),
      P('washer', 2.4, 0.55),
      P('dryer', 3.3, 0.45),
      P('cardboardBoxOpen', 4.6, 5.6, 0, { s: 1.6, move: { to: [4.6, 2.4], speed: 1.5, wait: 0.6 } }),
      P('cardboardBoxOpen', 7.0, 2.4, 0, { s: 1.6, move: { to: [10.2, 2.4], speed: 1.7, wait: 0.6, phase: 0.5 } }),
      P('cardboardBoxClosed', 6.4, 6.4, 0, { s: 1.6 }),
      P('cardboardBoxClosed', 8.0, 5.6, 0, { s: 1.6 }),
      P('cardboardBoxClosed', 9.6, 6.4, 0, { s: 1.6 }),
      P('sideTable', 11.4, 5.0),
      D('pottedPlant', 0.5, 0.5),
      D('lampSquareFloor', 13.5, 6.8),
      D('plantSmall3', 2.4, 0.5, 0, { y: 0.94 }),
    ],
    teddies: [[2.4, 0.55], [8.0, 5.6, 1.9], [11.4, 5.0]],
    cookies: [[4.6, 4.0, 1.5], [5.8, 2.4, 1.6], [8.6, 2.4, 1.5], [10.4, 2.4, 1.5], [6.4, 6.4, 1.5], [9.6, 6.4, 1.5], [12.2, 2.0, 1.2]],
    route: [[4.6, 5.6], [2.4, 0.55], [4.6, 5.6], [6.4, 6.4], [8.0, 5.6], [9.6, 6.4], [11.4, 5.0], [7.0, 2.4], [13.0, 1.0]],
  },
  // 8 · family room: everything so far, a longer way
  {
    w: 9, d: 4, par: 30, start: [1.4, 2.4], exit: { side: 'right', at: 3 }, windows: [1, 4, 7],
    pieces: [
      P('bedDouble', 2.0, 2.4, 1),
      P('loungeSofaLong', 5.2, 3.6),
      P('rugRound', 8.0, 6.6),
      P('cardboardBoxClosed', 9.8, 5.2, 0, { s: 1.6 }),
      P('tableCross', 9.8, 2.0),
      P('loungeSofaOttoman', 11.8, 3.4, 0, { move: { to: [13.8, 6.0], speed: 1.6, wait: 0.5 } }),
      P('bookcaseOpenLow', 13.0, 1.2),
      P('bookcaseClosedWide', 14.6, 0.5),
      P('chairDesk', 15.8, 5.8, 2, { s: 1.3, move: { to: [15.8, 2.6], speed: 1.5, wait: 0.6, phase: 0.25 } }),
      P('cabinetTelevision', 6.0, 0.5),
      D('televisionModern', 6.0, 0.45, 0, { y: 0.62 }),
      D('lampRoundFloor', 0.5, 0.5),
      D('pottedPlant', 17.4, 7.4),
    ],
    teddies: [[6.4, 0.5], [8.0, 6.6], [14.8, 0.5]],
    cookies: [[3.8, 3.2, 1.8], [5.2, 3.8], [6.0, 2.2, 1.6], [7.2, 5.8, 1.0], [9.0, 5.8, 1.4], [9.8, 3.4, 1.6], [11.0, 2.6, 1.4], [13.0, 4.8, 1.1], [15.0, 4.2, 1.6], [16.6, 3.2, 1.3]],
    route: [[5.2, 3.8], [6.4, 0.5], [5.2, 3.8], [8.0, 6.6], [9.8, 5.2], [9.8, 2.0], [11.8, 3.4], [13.0, 1.2], [14.8, 0.5], [15.8, 5.8], [17.0, 3.0]],
  },
  // ------------------------------------------------------------------ the villa
  // 9 · guest suite: bed to bed over wide lava
  {
    w: 8, d: 4, par: 24, start: [1.4, 5.6], exit: { side: 'back', at: 15 }, windows: [1, 3, 5],
    pieces: [
      P('bedDouble', 2.0, 5.6, 1),
      P('bedDouble', 6.4, 2.4, 1),
      P('bathtub', 10.2, 6.6),
      P('bedDouble', 11.0, 2.6),
      P('pillowLong', 13.2, 5.8, 1, { s: 1.6 }),
      P('loungeDesignChair', 14.4, 3.4),
      P('bookcaseOpen', 3.2, 0.4),
      D('lampRoundFloor', 0.5, 0.5),
      D('pottedPlant', 8.6, 0.5),
      D('plantSmall2', 3.2, 0.4, 0, { y: 1.76 }),
    ],
    teddies: [[3.2, 0.4], [10.2, 6.6], [7.6, 2.4, 3.7]],
    cookies: [[4.2, 4.0, 2.6], [6.4, 2.4, 2.0], [8.6, 3.0, 3.0], [11.0, 2.6, 2.2], [12.2, 5.0, 1.6], [13.2, 5.8], [14.4, 3.4], [15.0, 2.2, 1.3]],
    route: [[6.4, 2.4], [5.0, 1.8], [3.2, 0.4], [7.6, 2.4], [10.2, 6.6], [11.0, 3.0], [13.2, 5.8], [14.4, 3.4], [15.0, 1.0]],
  },
  // 10 · library: tall bookcases, chairs to ride
  {
    w: 8, d: 5, par: 30, start: [1.4, 7.0], exit: { side: 'right', at: 3 }, windows: [1, 6],
    pieces: [
      P('bedSingle', 2.0, 7.0, 1),
      P('bookcaseOpenLow', 4.6, 5.0),
      P('bookcaseClosedWide', 5.6, 2.8, 1),
      P('bookcaseOpen', 3.4, 0.5),
      P('chairDesk', 7.6, 4.6, 2, { s: 1.3, move: { to: [10.6, 4.6], speed: 1.6, wait: 0.6 } }),
      P('bookcaseOpen', 9.0, 2.6),
      P('sideTable', 11.0, 7.4),
      P('bookcaseClosedWide', 12.4, 6.6),
      P('cardboardBoxClosed', 12.4, 3.6, 0, { s: 1.6 }),
      P('desk', 14.6, 6.0),
      P('rugRound', 9.4, 8.4),
      D('lampSquareFloor', 0.5, 0.5),
      D('books', 9.2, 2.6, 0, { y: 1.76 }),
      D('books', 12.0, 6.6, 1, { y: 1.58 }),
      D('lampRoundTable', 14.2, 6.0, 0, { y: 0.76 }),
      D('pottedPlant', 15.4, 9.4),
    ],
    teddies: [[3.4, 0.5], [8.8, 2.6], [9.4, 8.4]],
    cookies: [[3.4, 6.0, 1.8], [4.6, 5.0], [5.6, 3.4, 2.2], [6.8, 4.4, 1.8], [9.0, 4.6, 1.5], [11.4, 4.4, 1.6], [12.4, 5.4, 2.4], [13.6, 4.6, 1.8], [15.0, 4.0, 1.4]],
    route: [[4.6, 5.0], [5.6, 3.0], [3.4, 0.5], [5.6, 3.0], [7.6, 4.6], [8.8, 2.6], [7.6, 4.6], [9.4, 8.4], [11.0, 7.4], [12.4, 6.6], [12.4, 3.6], [15.0, 3.0]],
  },
  // 11 · grand salon: long jumps, quick ottomans
  {
    w: 10, d: 5, par: 32, start: [1.4, 3.0], exit: { side: 'back', at: 19 }, windows: [1, 3, 5, 7],
    pieces: [
      P('bedDouble', 2.0, 3.0, 1),
      P('loungeDesignSofa', 5.6, 4.6),
      P('loungeSofaOttoman', 7.6, 7.6, 0, { move: { to: [11.4, 7.6], speed: 2.2, wait: 0.4 } }),
      P('tableCross', 6.8, 2.2),
      P('cardboardBoxClosed', 9.6, 4.2, 0, { s: 1.6 }),
      P('cardboardBoxClosed', 11.2, 3.2, 0, { s: 1.6 }),
      P('loungeDesignChair', 13.4, 7.6),
      P('loungeSofaOttoman', 13.0, 1.2, 0, { move: { to: [16.0, 1.2], speed: 2.0, wait: 0.5, phase: 0.5 } }),
      P('bedDouble', 16.0, 4.8, 1),
      P('bookcaseClosedWide', 16.0, 0.5),
      P('rugRounded', 10.0, 9.0),
      D('lampRoundFloor', 0.5, 0.5),
      D('pottedPlant', 3.6, 0.5),
      D('speaker', 19.5, 9.5),
    ],
    teddies: [[6.8, 2.2], [10.0, 9.0], [16.0, 0.5]],
    cookies: [[3.9, 3.8, 1.6], [5.6, 4.7], [8.0, 4.4, 1.4], [9.6, 4.2, 1.5], [11.2, 3.2, 1.5], [9.6, 7.6], [11.4, 7.6], [12.8, 6.4, 1.4], [14.6, 6.4, 1.6], [16.0, 4.8, 2.6], [17.6, 2.6, 1.6]],
    route: [[5.6, 4.7], [6.8, 2.2], [5.6, 4.7], [9.6, 4.2], [11.2, 3.2], [13.0, 1.2], [16.0, 0.5], [16.0, 4.8], [13.4, 7.6], [10.0, 9.0], [13.4, 7.6], [16.0, 4.8], [19.0, 1.0]],
  },
  // 12 · grand hall: the last run to the front door
  {
    w: 10, d: 5, par: 22, start: [1.4, 2.6], exit: { side: 'right', at: 7 }, windows: [2, 4, 7],
    pieces: [
      P('bedDouble', 2.0, 2.6, 1),
      P('cardboardBoxClosed', 4.6, 4.2, 0, { s: 1.6 }),
      P('cardboardBoxClosed', 5.8, 5.6, 0, { s: 1.6 }),
      P('loungeSofaOttoman', 7.4, 7.6, 0, { move: { to: [7.4, 4.0], speed: 1.8, wait: 0.5 } }),
      P('bedBunk', 10.0, 2.0, 1),
      P('bookcaseClosedWide', 13.2, 0.5),
      P('chairDesk', 13.0, 3.2, 2, { s: 1.3, move: { to: [16.2, 3.2], speed: 2.0, wait: 0.5, phase: 0.5 } }),
      P('sideTable', 17.4, 2.2),
      P('loungeDesignSofa', 17.6, 5.0),
      P('cardboardBoxClosed', 9.8, 7.4, 0, { s: 1.6 }),
      P('pillowLong', 11.8, 8.4, 0, { s: 1.6 }),
      P('loungeDesignSofa', 14.6, 8.6),
      D('coatRackStanding', 0.5, 0.5),
      D('lampSquareFloor', 7.0, 0.4),
      D('pottedPlant', 19.4, 0.5),
      D('pottedPlant', 19.4, 9.4),
      D('radio', 17.6, 2.2, 0, { y: 0.76 }),
    ],
    teddies: [[13.2, 0.5], [10.0, 2.0, 4.4], [17.2, 2.2]],
    cookies: [[3.4, 3.6, 1.8], [4.6, 4.2, 1.5], [5.8, 5.6, 1.5], [7.4, 6.4, 1.3], [8.8, 3.4, 2.0], [11.8, 1.6, 2.6], [13.0, 3.2, 1.4], [15.0, 3.2, 1.4], [16.4, 4.6, 1.5], [9.8, 7.4, 1.5], [11.8, 8.4], [13.4, 8.6, 1.2], [17.0, 7.4, 1.2]],
    route: [[4.6, 4.2], [5.8, 5.6], [7.4, 7.6], [10.0, 2.0], [11.0, 2.0], [13.2, 0.5], [13.0, 3.2], [17.2, 2.2], [17.6, 5.2], [19.0, 7.0]],
  },
];

ROOMS.forEach((r, i) => { r.n = i + 1; });
export const ROOM_COUNT = ROOMS.length;

/** The first room where a kind of piece turns up (taught there with a toast). */
export const LEARN_KEYS = ['bed', 'soft', 'rug', 'crumble', 'mover', 'bunk', 'chair', 'basket', 'pillow'] as const;
