// Skate Street: the hand-made pieces of street the courses are built from. Each section is a list of
// rows in riding order, one row = ROW (4 m) of street, three characters = the left, middle and right
// lane. The same letter in the same lane on consecutive rows is one long piece (a rail, a ledge, a
// platform deck). A row "!key" is a coach marker (the first-run tutorial), not street.
//
//   .  empty                    R rail (low)       H rail (high)      L ledge (grind box)
//   N  bench (grindable seat)   P pallet (ollie)   F fence (ollie)    X stairs (ollie up)
//   B  manual pad (ride over)   K kicker ramp      Q quarter ramp     U wooden deck (from a quarter)
//   C  parked car (wall)        T skater (slow)    V scooter (slow)
//   s  sticker on the ground    a  sticker at ollie height            u  sticker high (ramp air)
//   r l h n: the rail / ledge / high rail / bench with a sticker riding on it
//
// Rules the sections keep: every row leaves at least one lane free of walls (cars, riders, the
// deck's front), a ramp has open landing after it, and a slow rider's lane is clear for the four
// rows before it (it rolls up from behind its row: sim.ts).

export const SECTIONS: Record<string, string[]> = {
  // ---------------------------------------------------------------- the first-run coach (course 1)
  tutLane: ['!lane', '...', '.s.', 's..', 's..', '..s', '..s', '...'],
  tutOllie: ['!ollie', '...', '...', 'PPP', '...', '.a.', '...'],
  tutGrind: ['!grind', '...', '...', 'RRR', 'rrr', 'RRR', '...'],
  tutTrick: ['!trick', '...', 'KKK', '.u.', '.a.', '...', '...'],
  tutManual: ['!manual', '...', 'BBB', '...', '...', 'BBB', '...'],

  // ---------------------------------------------------------------- warm-ups
  warm: ['...', '.s.', '.s.', '.s.', '...', 's..', 's..', '...', '..s', '..s'],
  warm2: ['...', 's.s', '...', '.s.', '.s.', '...', 's.s', '...'],

  // ---------------------------------------------------------------- tier 1
  pallets: ['...', 'P..', '...', '.P.', '.a.', '..P', '...', 'P.P', '.s.'],
  rail1: ['...', '.R.', '.r.', '.R.', '.r.', '...', 's.s'],
  kicker: ['...', '.K.', '.u.', '.a.', '...', '...'],
  ledges: ['...', '.L.', '.l.', '...', 'L..', 'l.s', '...', '..L', '..l'],
  pads: ['...', '.B.', '...', 'B.B', '...', '.B.', '.s.'],
  cars1: ['...', 'C..', '...', '..C', '.s.', 'C.C', '.s.'],
  rails3: ['...', 'R.R', 'r.r', 'R.R', '.s.', '.R.', '.r.'],
  benches: ['...', '.N.', '.n.', '...', 'N.N', 'n.n', '...'],
  zigzag: ['s..', 's..', 'C.s', '..s', '.sC', '.s.', 'C.s', '..s'],
  fences: ['...', 'F.F', '...', '.a.', '.F.', '...', 'F..'],

  // ---------------------------------------------------------------- tier 2
  npc1: ['...', '...', '.T.', '...', '...', '...', 'V..', '...', '...'],
  quarter: ['...', '.Q.', '.u.', '.u.', '.a.', '...', '...'],
  mixed1: ['...', 'P.R', '..r', 's.R', '...', '.F.', '...'],
  steps: ['...', '.X.', '...', 'X.X', '.s.', '...'],
  combo1: ['...', '.L.', '.L.', '...', '.B.', '...', '.R.', '.r.', '.R.'],
  kickRail: ['...', '.K.', '...', '.R.', '.R.', '.r.', '.R.'],
  cars2: ['...', 'C.C', '.s.', '...', '.C.', 's.s', '...', 'C.C', '.s.', '...'],
  fenceRun: ['...', '.F.', '...', '...', '.F.', '.a.', '...', '.F.', '...'],
  scooters: ['...', '...', 'V.T', '...', '.s.', '...', '...', '...', 'T..', '...', '...'],
  highRail: ['...', '.H.', '.h.', '.H.', '.h.', '...', 's.s'],

  // ---------------------------------------------------------------- tier 3
  platform: ['...', '.Q.', '...', '.U.', '.U.', '.U.', '...', '...'],
  combo2: ['...', 'L.R', 'l.r', '...', 'B.B', '...', 'N.H', 'n.h', '...'],
  mixed2: ['...', 'C.R', '..r', 'C.R', '..R', '.s.', 'C.C', '...'],
  ledgeLine: ['...', 'LLL', 'lll', '...', '.P.', '...', 'RRR', 'rrr'],
  gauntlet: ['...', 'C.F', '...', '...', '.CP', '.s.', '...', 'P.C', '...', '.F.', '...'],
  bigLine: ['...', '.Q.', '...', '.U.', '.U.', '...', 'K.K', '...', 'R.R', 'r.r'],
  npc2: ['...', '...', 'T.V', '...', '...', '...', '.T.', '...', '...', '...', 'V.T', '...'],
  cars3: ['...', 'C.C', '...', '...', '.C.', '.s.', '...', 'C.C', '...', '...', '.C.', '...'],
};
