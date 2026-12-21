// Tiny Trek: the sixteen levels, in two worlds: Meadow (1–8, grass blocks) and Snowy Peaks (9–16,
// snow blocks). Map legend: sim.ts LevelDef. Every level's `solution` clears it with every trekker
// home and the star; balance.ts proves it on Normal and Easy.
import type { LevelDef } from './sim';

export const LEVELS: LevelDef[] = [
  { // 1 First Steps: one arrow turns them home
    world: 'meadow', walkers: 3, need: 2, time: 45, pipe: 1, fresh: 'arrow',
    pieces: { arrow: 1 },
    map: [
      '1T1T1.1.1.1T1T',
      '1P1.1.1.1.1.1T',
      '1.1f1.1T1.1*1R',
      '1T1.1.1.1.1c1.',
      '..1T1.1.1.1H1T',
    ],
    solution: [['arrow', 5, 1, 2]],
  },
  { // 2 Two Turns
    world: 'meadow', walkers: 3, need: 2, time: 50, pipe: 1,
    pieces: { arrow: 2 },
    map: [
      '2P2.2.2.2.2T....',
      '1T1R1f1T1.1.1.1T',
      '..1.1c1.1.1.1*1H',
      '..1T1.1.1.1R1.1.',
      '....1.1R1.1T1.  ',
    ],
    solution: [['arrow', 4, 0, 2], ['arrow', 4, 2, 1]],
  },
  { // 3 Stop Here: a stop block turns them round
    world: 'meadow', walkers: 3, need: 2, time: 50, pipe: 2, fresh: 'stop',
    pieces: { stop: 1 },
    map: [
      '1T1R1.2P1.1T....',
      '1.1f1.1.1T1.1.1.',
      '1H1*1.1>1.1.1.1x',
      '1T1.1c1.1.1R1T..',
    ],
    solution: [['stop', 4, 2]],
  },
  { // 4 Little Bridge: a plank over the gap
    world: 'meadow', walkers: 3, need: 2, time: 50, pipe: 1, fresh: 'plank',
    pieces: { plank: 1, arrow: 1 },
    map: [
      '1P1.1.1...1.1.1T',
      '1T1.1T1f..1.1*1.',
      '..1.1c1.~~1c1.1R',
      '..1R1.1.~~1.1H1.',
    ],
    solution: [['plank', 4, 0], ['arrow', 6, 0, 2]],
  },
  { // 5 Boing!: a spring over a wide gap and up a step
    world: 'meadow', walkers: 4, need: 3, time: 55, pipe: 1, fresh: 'spring',
    pieces: { spring: 1, arrow: 1 },
    map: [
      '1P1.1.1.....1.1.1T',
      '1T1.1f1.....1.1*1.',
      '..1R1.1c....1.1.1T',
      '....1.1.....1T1H1R',
    ],
    solution: [['spring', 3, 0], ['arrow', 7, 0, 2]],
  },
  { // 6 Up We Go: a ladder up the cliff
    world: 'meadow', walkers: 4, need: 3, time: 60, pipe: 1, fresh: 'ladder',
    pieces: { ladder: 1, arrow: 1 },
    map: [
      '1P1.1.1.1.3.3.3.',
      '1T1f1.1R1.3.3T3*',
      '..1.1.1.1.3.3.3H',
      '..1c1T1.1.1.1.3.',
    ],
    solution: [['ladder', 4, 0, 1], ['arrow', 7, 0, 2]],
  },
  { // 7 Sharp Spots: spikes and a saw to walk round
    world: 'meadow', walkers: 5, need: 4, time: 60, pipe: 1, fresh: 'hazard',
    pieces: { arrow: 3 },
    map: [
      '2P2.2.2.2x2.2.2T',
      '2T2.2f2R2.2.2T2.',
      '..1.1.1X1.1T1H1.',
      '..1.1c1.1.1*1.1x',
    ],
    solution: [['arrow', 1, 0, 2], ['arrow', 1, 3, 1], ['arrow', 6, 3, 0]],
  },
  { // 8 Button Gate: press the button on the way and the gate opens
    world: 'meadow', walkers: 4, need: 3, time: 65, pipe: 1, fresh: 'button',
    pieces: { arrow: 3 },
    map: [
      '1P1.1.1.1.1R1H1T',
      '1T1.1R1.1T1.1A1.',
      '..1.1a1.1.1*1.1.',
      '..1T1.1c1R1.1...',
    ],
    solution: [['arrow', 1, 0, 2], ['arrow', 1, 2, 1], ['arrow', 6, 2, 0]],
  },
  // ---------------------------------------------------------------- Snowy Peaks
  { // 9 Conveyor Lane: belts carry them along; a spring hops the wrong-way belt
    world: 'snow', walkers: 4, need: 3, time: 60, pipe: 1, fresh: 'conveyor',
    pieces: { spring: 1, arrow: 1 },
    map: [
      '1P1.1.1W1.1.1T..',
      '1T1.1R1.1T1.1.1T',
      '..1.1.1.1R1*1T1H',
      '..1T1c1E1E1E1E1.',
    ],
    solution: [['spring', 2, 0], ['arrow', 5, 0, 2]],
  },
  { // 10 Rising Block: a button lifts a block into the gap
    world: 'snow', walkers: 4, need: 3, time: 60, pipe: 1, fresh: 'mover',
    pieces: { arrow: 2 },
    map: [
      '1P1.1.1.1T..1.1.',
      '1T1.1f1a1...1*1H',
      '..1R1.1.1.....1T',
      '..1.1c1.1T..1.1.',
    ],
    movers: [{ ch: 0, from: null, to: [5, 1], h: 1 }],
    solution: [['arrow', 1, 0, 2], ['arrow', 1, 1, 1]],
  },
  { // 11 Key to the Door: fetch the key, the lock opens
    world: 'snow', walkers: 4, need: 3, time: 65, pipe: 1, fresh: 'key',
    pieces: { arrow: 3 },
    map: [
      '1P1.1.1.1R1H1T..',
      '1T1.1R1.1.1L1.1.',
      '..1.1k1*1.1.1.1.',
      '..1T1.1c1R....1T',
    ],
    solution: [['arrow', 1, 0, 2], ['arrow', 1, 2, 1], ['arrow', 5, 2, 0]],
  },
  { // 12 Flip the Lever: the first lever sinks the spikes, the second raises them again
    world: 'snow', walkers: 4, need: 3, time: 65, pipe: 1, fresh: 'lever',
    pieces: { arrow: 2 },
    map: [
      '1P1.1.1x1.1.1T..',
      '1T1.1R1.1T1.1.1T',
      '..1.111y111.1*1H',
      '..1T1c1.1R1.1.1.',
    ],
    solution: [['arrow', 1, 0, 2], ['arrow', 1, 2, 1]],
  },
  { // 13 Belts and Springs
    world: 'snow', walkers: 5, need: 4, time: 70, pipe: 1,
    pieces: { spring: 1, arrow: 2 },
    map: [
      '1P1.1E1E1...2.2.2T',
      '1T1.1.1R1...2.2*2.',
      '..1c1.1.1...2T2.2H',
      '..1.1T1.1.1.1.1.1.',
    ],
    solution: [['spring', 4, 0], ['arrow', 7, 0, 2], ['arrow', 7, 2, 1]],
  },
  { // 14 Mountain Pass: a plank, a ladder and the key
    world: 'snow', walkers: 5, need: 4, time: 75, pipe: 1,
    pieces: { plank: 1, ladder: 1, arrow: 1 },
    map: [
      '1P1.1k1...1.1.3.3T',
      '1T1f1R1...1R1.3*3.',
      '..1.1.1c..1.1.3L3.',
      '..1T1.1.~~1.1T3H3T',
    ],
    solution: [['plank', 4, 0], ['ladder', 6, 0, 1], ['arrow', 7, 0, 2]],
  },
  { // 15 Frost Works: a key, a button and two sliding blocks
    world: 'snow', walkers: 5, need: 4, time: 80, pipe: 1,
    pieces: { arrow: 3, stop: 1 },
    map: [
      '2P2.2.2.2.2.2T......',
      '2T2.2R2k2T2.2.....2.',
      '..2.2c2.2*2a....2L2H',
      '..2T2.2.2R2.....2.2T',
    ],
    movers: [{ ch: 0, from: [6, 3], to: [6, 2], h: 2 }, { ch: 0, from: [7, 3], to: [7, 2], h: 2 }],
    solution: [['arrow', 3, 0, 2], ['arrow', 3, 2, 1]],
  },
  { // 16 Summit Home: everything at once
    world: 'snow', walkers: 5, need: 4, time: 90, pipe: 1,
    pieces: { arrow: 2, spring: 1, plank: 1, ladder: 1 },
    map: [
      '1P1.1a1...1.1.3.3.3.3T',
      '1T1R1.1f..1R1T3T3.3.3.',
      '..1.1c1.~~1.1.3.2A2T2.',
      '..1T1.1.~~1*1.3.2.2.2H',
    ],
    solution: [['arrow', 3, 0, 2], ['arrow', 3, 3, 1], ['plank', 4, 3], ['spring', 6, 3]],
  },
];
