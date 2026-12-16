// The fifteen islands in three chapters (Meadow, Dunes, Frost). Each is built with the helpers in
// builder.ts; `par` and `solution` are written by check-levels.ts (--write) from a breadth-first
// search of the game's own rules, so every level is proven solvable with every gem collected.
import { Builder, PALETTES, type LevelSpec } from './builder';
import type { Level } from './model';

export const CHAPTERS = [
  { en: 'Meadow', tr: 'Çayır' },
  { en: 'Dunes', tr: 'Kumullar' },
  { en: 'Frost', tr: 'Ayaz' },
  { en: 'Lagoon', tr: 'Lagün' },
  { en: 'Ember', tr: 'Kor' },
];

export const LEVEL_SPECS: LevelSpec[] = [
  // 1 — walking, and gems that need a small detour
  {
    name: { en: 'First Steps', tr: 'İlk Adımlar' }, chapter: 0, tip: 'tipWalk',
    par: 17, solution: 's1 s8 s9 s10 s9 s8 s1 s2 s3 s11 s12 s11 s3 s4 s5 s6 s7',
    build(b) {
      const path = [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [4, 2], [5, 2], [1, 1], [1, 2], [1, 3], [3, -1], [4, -1]];
      for (const [x, y] of path) b.add(x, y, 0);
      for (const [x, y] of path) b.add(x, y, -1, { walk: false });
      for (const [x, y] of [[1, 0], [2, 0], [3, 0], [3, 1], [1, 1]]) b.add(x, y, -2, { walk: false });
      b.setStart(b.id(0, 0, 0));
      b.setGoal(b.id(5, 2, 0));
      b.gem(b.id(1, 3, 0));
      b.gem(b.id(4, -1, 0));
    },
  },
  // 2 — the first visual join: a low path lines up with a high one and the hero walks across
  {
    name: { en: 'Line of Sight', tr: 'Göz Yanılması' }, chapter: 0, tip: 'tipJoin',
    par: 12, solution: 's6 s8 s6 s0 s2 s4 s10 s14 s18 s14 s22 s26',
    build(b) {
      const low = [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]];
      for (const [u, v] of low) { b.at(u, v, 0); b.add(u, v, -1, { walk: false }); }
      const high = [[3, 0], [4, 0], [5, 0], [4, 1], [4, 2]];
      for (const [u, v] of high) {
        const id = b.at(u, v, 2, { tile: b.pal.alt });
        const [x, y] = b.blocks[id].pos;
        b.column(x, y, 1, -1);
      }
      b.setStart(b.id(0, 0, 0));
      b.setGoal(b.id(6, 4, 2));
      b.gem(b.id(0, 2, 0));
      b.gem(b.id(7, 2, 2));
    },
  },
  // 3 — a crank turns a bridge about its pivot; the hero may ride it
  {
    name: { en: 'Turning Bridge', tr: 'Dönen Köprü' }, chapter: 0, tip: 'tipCrank',
    par: 17, solution: 's0 s2 s4 s10 s11 s12 s15 s17 s15 s12 m0 s19 s21 s27 s21 s23 s25',
    build(b) {
      const left = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1]];
      for (const [x, y] of left) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      const bridge = b.line(3, 0, 0, 0, 1, 0, 3, { tile: b.pal.moving });
      const crank = b.add(3, -1, 0);
      b.add(3, -1, -1, { walk: false });
      b.rotor({ blocks: bridge, axis: 'z', pivot: [3, 0, 0], dir: -1, handle: crank });
      for (const [x, y] of [[3, 3], [3, 4]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      for (const [x, y] of [[6, 0], [7, 0], [7, 1], [7, 2]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      const ledge = b.at(8, 0, 1, { tile: b.pal.alt });
      b.column(9, 1, 0, -1);
      b.setStart(b.id(0, 1, 0));
      b.setGoal(b.id(7, 2, 0));
      b.gem(b.id(3, 4, 0));
      b.gem(ledge);
    },
  },
  // 4 — a tower topples into a bridge one level up: the low path lines up with it
  {
    name: { en: 'Toppling Tower', tr: 'Devrilen Kule' }, chapter: 0, tip: 'tipTumble',
    par: 17, solution: 's6 s8 s6 s0 s2 s4 m0 s10 s13 s14 s15 s18 s20 s22 s20 s24 s26',
    build(b) {
      for (const [x, y] of [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      const pivot = b.add(4, 1, 1, { tile: b.pal.moving });
      b.column(4, 1, 0, -1);
      const tower = b.line(4, 1, 2, 0, 0, 1, 3, { tile: b.pal.moving });
      const crank = b.add(1, -1, 0);
      b.add(1, -1, -1, { walk: false });
      b.rotor({ blocks: [pivot, ...tower], axis: 'y', pivot: [4, 1, 1], dir: 1, handle: crank });
      for (const [x, y] of [[8, 1], [9, 1], [9, 2], [9, 0], [9, -1]]) { b.add(x, y, 1); b.column(x, y, 0, 0); }
      b.setStart(b.id(0, 0, 0));
      b.setGoal(b.id(9, -1, 1));
      b.gem(b.id(0, 2, 0));
      b.gem(b.id(9, 2, 1));
    },
  },
  // 5 — two cranks, two heights: ride one bridge to the other
  {
    name: { en: 'Twin Cranks', tr: 'İkiz Kollar' }, chapter: 0, tip: 'tipRide',
    par: 16, solution: 's2 s8 s9 s10 s6 s10 m0 s13 s14 s15 s21 s15 m1 s22 s25 s28',
    build(b) {
      for (const [x, y] of [[0, 0], [1, 0], [0, 1], [2, 3]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      const r1 = b.line(2, 0, 0, 0, 1, 0, 3, { tile: b.pal.moving });
      b.add(2, 0, -1, { walk: false });
      const c1 = b.add(2, -1, 0);
      b.rotor({ blocks: r1, axis: 'z', pivot: [2, 0, 0], dir: -1, handle: c1 });
      const r2 = b.line(6, 1, 1, 0, -1, 0, 3, { tile: b.pal.moving });
      b.column(6, 1, 0, -1);
      const c2 = b.add(6, 2, 1);
      b.column(6, 2, 0, -1);
      b.rotor({ blocks: r2, axis: 'z', pivot: [6, 1, 1], dir: 1, handle: c2 });
      const gem2 = b.add(6, -2, 1, { tile: b.pal.alt });
      for (const [x, y] of [[9, 1], [10, 1], [10, 2]]) { b.add(x, y, 1, { tile: b.pal.alt }); b.column(x, y, 0, -1); }
      b.setStart(b.id(0, 0, 0));
      b.setGoal(b.id(10, 2, 1));
      b.gem(b.id(2, 3, 0));
      b.gem(gem2);
    },
  },
  // 6 — a pillar lifts the hero to the high walk
  {
    name: { en: 'Rising Pillar', tr: 'Yükselen Sütun' }, chapter: 1, tip: 'tipPillar',
    par: 12, solution: 's8 s2 s4 s10 m0 s13 s10 m0 s16 s20 s24 s28',
    build(b) {
      for (const [x, y] of [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      const pillar = b.line(3, 0, 0, 0, 0, -1, 3, { tile: b.pal.moving });
      b.slider({ blocks: pillar, axis: [0, 0, 1], min: 0, max: 2, handle: pillar[1] });
      const gem1 = b.add(4, 0, 1, { tile: b.pal.alt });
      b.column(4, 0, 0, -1);
      for (const [x, y] of [[3, -1], [3, -2], [4, -2], [5, -2]]) { b.add(x, y, 2, { tile: b.pal.alt }); b.column(x, y, 1, -1); }
      b.setStart(b.id(0, 1, 0));
      b.setGoal(b.id(5, -2, 2));
      b.gem(gem1);
      b.gem(b.id(1, 1, 0));
    },
  },
  // 7 — raised high, the pillar's top lines up with a path far behind it
  {
    name: { en: 'Sand Lift', tr: 'Kum Asansörü' }, chapter: 1, tip: 'tipLift',
    par: 12, solution: 's2 s6 s2 s4 s8 m0 m0 s11 s13 s15 s17 s19',
    build(b) {
      for (const [x, y] of [[0, 2], [1, 2], [2, 2], [1, 3]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      const pillar = b.line(3, 2, 0, 0, 0, -1, 3, { tile: b.pal.moving });
      b.slider({ blocks: pillar, axis: [0, 0, 1], min: 0, max: 2, handle: pillar[1] });
      for (const [x, y] of [[0, 0], [-1, 0], [-1, -1], [-1, -2], [0, -2]]) { b.add(x, y, 0, { tile: b.pal.alt }); b.add(x, y, -1, { walk: false }); }
      b.setStart(b.id(0, 2, 0));
      b.setGoal(b.id(0, -2, 0));
      b.gem(b.id(1, 3, 0));
      b.gem(b.id(-1, 0, 0));
    },
  },
  // 8 — a pressure plate raises a hidden stair that lines up with the low path
  {
    name: { en: 'Hidden Stair', tr: 'Gizli Merdiven' }, chapter: 1, tip: 'tipPlate',
    par: 15, solution: 's8 s10 s8 s6 s2 s4 s12 s13 s14 s17 s23 s26 s23 s17 s20',
    build(b) {
      for (const [x, y] of [[0, 0], [1, 0], [2, 0], [1, 1], [0, 1], [0, 2]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      const stair = [b.add(4, 1, 1, { tile: b.pal.moving }), b.add(5, 1, 1, { tile: b.pal.moving })];
      const lift = b.slider({ blocks: stair, axis: [0, 0, 1], min: -3, max: 0, start: -3 });
      b.plate(b.id(1, 1, 0), lift, 'toggle', -3, 0);
      for (const [x, y] of [[6, 1], [7, 1], [7, 2], [7, 0], [7, -1]]) { b.add(x, y, 1, { tile: b.pal.alt }); b.column(x, y, 0, -1); }
      b.setStart(b.id(0, 0, 0));
      b.setGoal(b.id(7, 2, 1));
      b.gem(b.id(0, 2, 0));
      b.gem(b.id(7, -1, 1));
    },
  },
  // 9 — a plate that only holds while you stand on it: step onto the arm and let it swing you over
  {
    name: { en: 'Hold Fast', tr: 'Sıkı Bas' }, chapter: 1, tip: 'tipHold',
    par: 14, solution: 's6 s8 s6 s0 s2 s4 s13 s10 s23 s10 s13 s14 s17 s20',
    build(b) {
      for (const [x, y] of [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      const pivot = b.add(5, 1, 1, { tile: b.pal.moving });
      b.column(5, 1, 0, -1);
      const arm = b.add(5, 2, 1, { tile: b.pal.moving });
      const swing = b.rotor({ blocks: [pivot, arm], axis: 'z', pivot: [5, 1, 1], dir: 1, steps: 2 });
      b.plate(b.id(2, 0, 0), swing, 'hold', 0, 1);
      for (const [x, y] of [[5, 3], [5, 4], [6, 4], [6, 1]]) { b.add(x, y, 1, { tile: b.pal.alt }); b.column(x, y, 0, -1); }
      b.setStart(b.id(0, 0, 0));
      b.setGoal(b.id(6, 4, 1));
      b.gem(b.id(0, 2, 0));
      b.gem(b.id(6, 1, 1));
    },
  },
  // 10 — pillar, plate and crank: up to the plate, down to the risen bridge, round with the arm
  {
    name: { en: 'Dune Gate', tr: 'Kumul Kapısı' }, chapter: 1, tip: 'tipDunes',
    par: 23, solution: 's0 s2 s8 m0 m0 s11 s15 s19 s15 s11 s8 m0- m2 m2 m2 s27 m2 m2 s33 s27 m2 s36 s39',
    build(b) {
      for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      const pillar = b.line(2, 0, 0, 0, 0, -1, 3, { tile: b.pal.moving });
      b.slider({ blocks: pillar, axis: [0, 0, 1], min: 0, max: 2, handle: pillar[1] });
      for (const [x, y] of [[2, -1], [2, -2], [1, -2]]) { b.add(x, y, 2, { tile: b.pal.alt }); b.column(x, y, 1, -1); }
      const bridge = [b.add(3, 0, 1, { tile: b.pal.moving }), b.add(4, 0, 1, { tile: b.pal.moving })];
      const rise = b.slider({ blocks: bridge, axis: [0, 0, 1], min: -3, max: 0, start: -3 });
      b.plate(b.id(2, -2, 2), rise, 'toggle', -3, 0);
      const arm = [b.add(5, 0, 1, { tile: b.pal.moving }), b.add(5, -1, 1, { tile: b.pal.moving }), b.add(5, -2, 1, { tile: b.pal.moving })];
      b.column(5, 0, 0, -1);
      const crank = b.add(4, -1, 1);
      b.column(4, -1, 0, -1);
      b.rotor({ blocks: arm, axis: 'z', pivot: [5, 0, 1], dir: 1, steps: 4, handle: crank });
      for (const [x, y] of [[8, 0], [5, 3], [6, 3]]) { b.add(x, y, 1, { tile: b.pal.alt }); b.column(x, y, 0, -1); }
      b.setStart(b.id(0, 1, 0));
      b.setGoal(b.id(6, 3, 1));
      b.gem(b.id(8, 0, 1));
      b.gem(b.id(1, -2, 2));
    },
  },
  // 11 — a keyhole block hides a seam: bring the key and the way lines up
  {
    name: { en: 'First Key', tr: 'İlk Anahtar' }, chapter: 2, tip: 'tipKey',
    par: 16, solution: 's2 s8 s10 s13 s16 s13 s10 s8 s2 s4 s6 s19 s22 s28 s22 s25',
    build(b) {
      for (const [x, y] of [[0, 0], [1, 0], [2, 0], [3, 0], [1, 1], [1, 2]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      b.add(4, 0, 1, { lock: 'blue' });
      const keyTile = b.add(2, 4, 1, { tile: b.pal.alt });
      b.column(2, 4, 0, -1);
      const gem1 = b.add(3, 4, 1, { tile: b.pal.alt });
      b.column(3, 4, 0, -1);
      b.key(keyTile, 'blue');
      for (const [x, y] of [[5, 1], [6, 1], [6, 2], [7, 1]]) { b.add(x, y, 1, { tile: b.pal.alt }); b.column(x, y, 0, -1); }
      b.setStart(b.id(0, 0, 0));
      b.setGoal(b.id(6, 2, 1));
      b.gem(gem1);
      b.gem(b.id(7, 1, 1));
    },
  },
  // 12 — ride the pillar up for the key; the lock sits on the path below
  {
    name: { en: 'Frozen Lock', tr: 'Donmuş Kilit' }, chapter: 2, tip: 'tipKey2',
    par: 20, solution: 's6 s8 s6 s0 s2 s4 s10 m0 m0 s13 s10 m0- m0- s17 s19 s22 s25 s31 s25 s28',
    build(b) {
      for (const [x, y] of [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      const pillar = b.line(3, 0, 0, 0, 0, -1, 3, { tile: b.pal.moving });
      b.slider({ blocks: pillar, axis: [0, 0, 1], min: 0, max: 2, handle: pillar[1] });
      const keyTile = b.add(3, -1, 2, { tile: b.pal.alt });
      b.column(3, -1, 1, -1);
      b.key(keyTile, 'yellow');
      for (const [x, y] of [[4, 0], [5, 0]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      b.add(4, 0, 1, { lock: 'yellow' });
      for (const [x, y] of [[7, 1], [8, 1], [8, 2], [8, 0]]) { b.add(x, y, 1, { tile: b.pal.alt }); b.column(x, y, 0, -1); }
      b.setStart(b.id(0, 0, 0));
      b.setGoal(b.id(8, 2, 1));
      b.gem(b.id(0, 2, 0));
      b.gem(b.id(8, 0, 1));
    },
  },
  // 13 — the compass stone turns the whole island: each view lines up other paths
  {
    name: { en: 'Turning Isle', tr: 'Dönen Ada' }, chapter: 2, tip: 'tipTurn',
    par: 12, solution: 's4 s6 m0 m0 s19 s0 m0 m0 m0 s10 s13 s16',
    build(b) {
      for (const [x, y] of [[0, 0], [-1, 0], [0, 1], [-1, 1]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      const stone = b.add(1, 1, 0);
      b.add(1, 1, -1, { walk: false });
      for (const [x, y] of [[1, -2], [2, -2], [2, -3]]) { b.add(x, y, 1, { tile: b.pal.alt }); b.column(x, y, 0, -1); }
      const gemLedge = b.add(-2, -1, 1, { tile: b.pal.alt });
      b.column(-2, -1, 0, -1);
      b.worldTurn({ pivot: [0, -1, 0], handle: stone });
      b.setStart(b.id(0, 0, 0));
      b.setGoal(b.id(2, -3, 1));
      b.gem(gemLedge);
      b.gem(b.id(-1, 1, 0));
    },
  },
  // 14 — turn the island and set the pillar: only one view and one height line up the high ledge
  {
    name: { en: 'North Wind', tr: 'Poyraz' }, chapter: 2, tip: 'tipTurn2',
    par: 17, solution: 's6 m1 m1 s23 s6 m1 m1 s0 s4 s8 m0 m0 m1 m1 m1 s13 s18',
    build(b) {
      for (const [x, y] of [[0, 0], [1, 0], [0, 1], [-1, 0]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      const pillar = b.line(1, 1, 0, 0, 0, -1, 3, { tile: b.pal.moving });
      b.slider({ blocks: pillar, axis: [0, 0, 1], min: 0, max: 3, handle: pillar[1] });
      const stone = b.add(-1, 1, 0);
      b.add(-1, 1, -1, { walk: false });
      for (const [x, y] of [[2, -1], [2, -2]]) { b.add(x, y, 3, { tile: b.pal.alt }); b.column(x, y, 2, -1); }
      const gem = b.add(2, 2, 2, { tile: b.pal.alt });
      b.column(2, 2, 1, -1);
      // the island opens turned half way round: the hero's start in plain view
      b.worldTurn({ pivot: [0, 0, 0], handle: stone, start: 2 });
      b.setStart(b.id(0, 0, 0));
      b.setGoal(b.id(2, -2, 3));
      b.gem(gem);
      b.gem(b.id(-1, 0, 0));
    },
  },
  // 15 — everything at once: the key in one view, the pillar at the lock, the peak beyond
  {
    name: { en: 'Paradox Peak', tr: 'Paradoks Zirvesi' }, chapter: 2, tip: 'tipFinal',
    par: 22, solution: 's6 m1 m1 s26 s6 m1 s0 s4 s8 m0 m0 m0 m1 m1 s23 s8 m0- m0- s13 m1 s16 s19',
    build(b) {
      for (const [x, y] of [[0, 0], [1, 0], [0, 1], [-1, 0]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      const pillar = b.line(1, 1, 0, 0, 0, -1, 3, { tile: b.pal.moving });
      b.slider({ blocks: pillar, axis: [0, 0, 1], min: 0, max: 3, handle: pillar[1] });
      const stone = b.add(-1, 1, 0);
      b.add(-1, 1, -1, { walk: false });
      for (const [x, y] of [[2, 1], [3, 1], [3, 2]]) { b.add(x, y, 1, { tile: b.pal.alt }); b.column(x, y, 0, -1); }
      b.add(2, 1, 2, { lock: 'green' });
      const keyTile = b.add(3, -2, 1, { tile: b.pal.alt });
      b.column(3, -2, 0, -1);
      b.key(keyTile, 'green');
      const gem = b.add(2, 2, 2, { tile: b.pal.alt });
      b.column(2, 2, 1, -1);
      // the island opens turned half way round: the hero's start in plain view
      b.worldTurn({ pivot: [1, 1, 0], handle: stone, start: 2 });
      b.setStart(b.id(0, 0, 0));
      b.setGoal(b.id(3, 2, 1));
      b.gem(gem);
      b.gem(b.id(0, 1, 0));
    },
  },
  // 16 — a ladder on the cliff's near side joins the shore below with the high walk
  {
    name: { en: 'Sea Ladder', tr: 'Deniz Merdiveni' }, chapter: 3, tip: 'tipLadder',
    par: 16, solution: 's4 s2 s10 s2 s0 s32 s28 s24 s12 s16 s20 s36 s40 s44 s46 s48',
    build(b) {
      // the shore at height 0
      for (const [x, y] of [[3, 1], [3, 2], [4, 2], [5, 2], [4, 1], [3, 3]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      // the cliff top at height 2
      for (const [x, y] of [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [2, -1], [2, -2]]) { b.add(x, y, 2, { tile: b.pal.alt }); b.column(x, y, 1, -1); }
      b.ladder(b.id(2, 1, 2), 1, 0, 2);
      // the far cove: a second ladder down to the goal
      for (const [x, y] of [[3, -2], [4, -2], [4, -3]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      b.ladder(b.id(2, -2, 2), 1, 0, 2);
      b.setStart(b.id(5, 2, 0));
      b.setGoal(b.id(4, -3, 0));
      b.gem(b.id(3, 3, 0));
      b.gem(b.id(0, 1, 2));
    },
  },
  // 17 — a ladder hangs from a ledge into thin air; its foot lands on the path it lines up with
  {
    name: { en: 'Hanging Ladder', tr: 'Asılı Merdiven' }, chapter: 3, tip: 'tipLadder2',
    par: 18, solution: 's4 s12 s20 s25 s27 s29 s27 s25 s20 s12 s4 s24 s31 s33 s39 s33 s35 s37',
    build(b) {
      for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]]) { b.add(x, y, 3, { tile: b.pal.alt }); b.column(x, y, 2, 0); }
      // the ledge sticks out over the sea: nothing holds it up, nothing stands under its ladder
      const ledge = b.add(2, 0, 3, { tile: b.pal.alt });
      b.ladder(ledge, 1, 0, 2);
      // a real ladder down the cliff to a little beach
      b.ladder(b.id(1, 2, 3), 0, 1, 3);
      for (const [x, y] of [[1, 3], [2, 3], [2, 4]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      // the low path far behind, where the hanging ladder seems to land
      for (const [x, y] of [[2, -1], [2, -2], [3, -2], [4, -2], [1, -2]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      b.setStart(b.id(0, 0, 3));
      b.setGoal(b.id(4, -2, 0));
      b.gem(b.id(2, 4, 0));
      b.gem(b.id(1, -2, 0));
    },
  },
  // 18 — a crank turns the lighthouse tower on its own axis: its ladder and its arm swing round
  {
    name: { en: 'Turning Ladder', tr: 'Dönen Merdiven' }, chapter: 3, tip: 'tipLadder3',
    par: 22, solution: 's39 s37 m0 s2 m0 m0 m0 s31 s33 s35 s33 s31 s2 s4 s7 s11 s7 s4 m0 s19 s23 s27',
    build(b) {
      const tower = b.line(3, 0, 0, 0, 0, 1, 3, { tile: b.pal.moving });
      b.add(3, 0, -1, { walk: false });
      const arm = b.add(2, 0, 2, { tile: b.pal.moving });
      const crank = b.add(5, 2, 0);
      b.add(5, 2, -1, { walk: false });
      b.rotor({ blocks: [...tower, arm], axis: 'z', pivot: [3, 0, 0], dir: 1, steps: 4, handle: crank });
      b.ladder(tower[2], 1, 0, 2);
      // the west terrace, and the north terrace with the goal
      for (const [x, y] of [[1, 0], [0, 0], [1, 1]]) { b.add(x, y, 2, { tile: b.pal.alt }); b.column(x, y, 1, -1); }
      for (const [x, y] of [[3, -2], [3, -3], [4, -3]]) { b.add(x, y, 2, { tile: b.pal.alt }); b.column(x, y, 1, -1); }
      // two shores: the ladder reaches one when it faces x, the other when it faces y
      for (const [x, y] of [[4, 0], [5, 0], [5, 1]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      for (const [x, y] of [[3, 1], [3, 2], [2, 2]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      b.setStart(b.id(2, 2, 0));
      b.setGoal(b.id(4, -3, 2));
      b.gem(b.id(0, 0, 2));
      b.gem(b.id(5, 1, 0));
    },
  },
  // 19 — the ladder rides a pillar: at every height its foot lands on another path
  {
    name: { en: 'Tide Pillar', tr: 'Gelgit Sütunu' }, chapter: 3, tip: 'tipLadder4',
    par: 22, solution: 's7 s3 s0 m0 m0 s25 s26 s25 s0 m0- m0- m0- s15 s17 s19 s17 s15 s0 s21 s22 s23 s24',
    build(b) {
      const pillar = b.line(2, 0, 2, 0, 0, -1, 3, { tile: b.pal.moving });
      b.slider({ blocks: pillar, axis: [0, 0, 1], min: -1, max: 2, handle: pillar[1] });
      b.ladder(pillar[0], 1, 0, 2);
      // the west terrace where the hero starts
      for (const [x, y] of [[1, 0], [0, 0], [0, 1]]) { b.add(x, y, 2, { tile: b.pal.alt }); b.column(x, y, 1, -1); }
      // the low shore (the ladder's real foot at the lowest notch)
      for (const [x, y] of [[3, 0], [3, 1], [4, 1]]) { b.add(x, y, -1); b.add(x, y, -2, { walk: false }); }
      // a floating ledge near the viewer, where the half-raised ladder seems to land
      for (const [x, y] of [[4, 1], [4, 2], [4, 3], [3, 3]]) b.add(x, y, 2, { tile: b.pal.alt });
      // a high walk the fully raised pillar lines up with
      for (const [x, y] of [[1, -2], [0, -2]]) b.add(x, y, 3, { tile: b.pal.alt });
      b.setStart(b.id(0, 1, 2));
      b.setGoal(b.id(3, 3, 2));
      b.gem(b.id(4, 1, -1));
      b.gem(b.id(0, -2, 3));
    },
  },
  // 20 — the island turns: a ladder on a far side comes round to face you; a lock bars the lighthouse
  {
    name: { en: 'Lighthouse', tr: 'Deniz Feneri' }, chapter: 3, tip: 'tipLadder5',
    par: 18, solution: 's6 s2 m0 s0 m0 s10 s18 s22 m0 m0 s32 s34 s36 s34 s32 s22 s14 s26',
    build(b) {
      // the shore and the compass stone
      for (const [x, y] of [[2, 0], [3, 0], [2, 1], [3, -1]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      const stone = b.add(3, 1, 0);
      b.add(3, 1, -1, { walk: false });
      // the cliff, a ladder down its near side and one down its far side
      for (const [x, y] of [[1, 0], [0, 0], [1, -1], [0, -1]]) { b.add(x, y, 2, { tile: b.pal.alt }); b.column(x, y, 1, -1); }
      b.ladder(b.id(1, 0, 2), 1, 0, 2);
      b.ladder(b.id(0, -1, 2), -1, 0, 2);
      // the lighthouse: its ladder hangs on the side facing the cliff, behind a lock
      const top = b.add(0, 1, 3, { tile: b.pal.moving });
      b.column(0, 1, 2, -1, { tile: b.pal.solid });
      b.ladder(top, 0, -1, 1);
      b.add(0, 0, 3, { lock: 'yellow' });
      // the islet behind the cliff with the key
      for (const [x, y] of [[-1, -1], [-1, -2], [-2, -2]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      b.key(b.id(-2, -2, 0), 'yellow');
      // the island opens turned half way round: the near ladder faces away
      b.worldTurn({ pivot: [0, 0, 0], handle: stone, start: 2 });
      b.setStart(b.id(3, 0, 0));
      b.setGoal(top);
      b.gem(b.id(-1, -2, 0));
      b.gem(b.id(3, -1, 0));
    },
  },
  // 21 — the totem copies your steps on its own lane: walk it onto the plate that holds the bridge up
  {
    name: { en: 'Stone Friend', tr: 'Taş Dost' }, chapter: 4, tip: 'tipTotem',
    par: 11, solution: 's10 s0 s2 s4 s6 s8 s20 s21 s25 s21 s23',
    build(b) {
      // the hero's lane
      for (const [x, y] of [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [0, 1]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      // the totem's lane behind it, a hold plate at its end
      const lane = [[1, -2], [2, -2], [3, -2]].map(([x, y]) => { const id = b.add(x, y, 0, { tile: b.pal.alt }); b.add(x, y, -1, { walk: false }); return id; });
      b.totem({ floor: lane, start: lane[0] });
      // the bridge rises while the plate is held
      const bridge = [b.add(5, 0, 0, { tile: b.pal.moving })];
      const rise = b.slider({ blocks: bridge, axis: [0, 0, 1], min: -3, max: 0, start: -3 });
      b.plate(lane[2], rise, 'hold', -3, 0);
      for (const [x, y] of [[6, 0], [6, 1], [6, -1]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      b.setStart(b.id(0, 0, 0));
      b.setGoal(b.id(6, 1, 0));
      b.gem(b.id(0, 1, 0));
      b.gem(b.id(6, -1, 0));
    },
  },
  // 22 — walk the totem under the gap: its head becomes the missing stone of the high walk
  {
    name: { en: 'Totem Bridge', tr: 'Totem Köprüsü' }, chapter: 4, tip: 'tipTotem2',
    par: 13, solution: 's38 s36 s44 s36 s34 s16 s12 s33 s8 s4 s20 s4 s0',
    build(b) {
      // the high walk with a one-stone gap at (3, 0)
      for (const [x, y] of [[0, 0], [1, 0], [2, 0], [4, 0], [5, 0], [1, -1]]) { b.add(x, y, 2, { tile: b.pal.alt }); b.column(x, y, 1, -1); }
      // the totem's lane runs under the gap
      const lane = [[3, 0], [3, 1], [3, 2], [3, 3]].map(([x, y]) => { const id = b.add(x, y, 0, { tile: b.pal.alt }); b.add(x, y, -1, { walk: false }); return id; });
      b.totem({ floor: lane, start: lane[3] });
      // the hero's ground, a ladder up to the high walk
      for (const [x, y] of [[5, 1], [5, 2], [5, 3], [5, 4], [6, 4], [6, 2]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      b.ladder(b.id(5, 0, 2), 0, 1, 2);
      b.setStart(b.id(5, 4, 0));
      b.setGoal(b.id(0, 0, 2));
      b.gem(b.id(6, 2, 0));
      b.gem(b.id(1, -1, 2));
    },
  },
  // 23 — two totems copy every step: one must hold the bridge plate, the other fill the gap
  {
    name: { en: 'Twin Totems', tr: 'İkiz Totemler' }, chapter: 4, tip: 'tipTotem3',
    par: 20, solution: 's73 s71 s69 s71 s73 s75 s67 s61 s59 s55 s53 s51 s20 s16 s50 s12 s8 s28 s0 s4',
    build(b) {
      // the high walk: a gap at (4, 0) and a sunken bridge stone at (1, 0)
      for (const [x, y] of [[0, 0], [0, 1], [2, 0], [3, 0], [5, 0], [6, 0], [7, 0]]) { b.add(x, y, 2, { tile: b.pal.alt }); b.column(x, y, 1, -1); }
      const bridge = [b.add(1, 0, 2, { tile: b.pal.moving })];
      const rise = b.slider({ blocks: bridge, axis: [0, 0, 1], min: -3, max: 0, start: -3 });
      // totem one walks the back lane to the plate; totem two walks under the gap
      const back = [[3, -4], [3, -3], [2, -3], [1, -3], [0, -3]].map(([x, y]) => { const id = b.add(x, y, 0, { tile: b.pal.alt }); b.add(x, y, -1, { walk: false }); return id; });
      b.totem({ floor: back, start: back[0] });
      b.plate(back[4], rise, 'hold', -3, 0);
      const under = [[4, 0], [4, 1], [4, 2], [4, 3]].map(([x, y]) => { const id = b.add(x, y, 0, { tile: b.pal.alt }); b.add(x, y, -1, { walk: false }); return id; });
      b.totem({ floor: under, start: under[3] });
      // the hero's ground and the ladder up
      for (let x = 6; x <= 9; x++) for (let y = 1; y <= 4; y++) {
        if ((x === 7 && y === 2) || (x === 8 && y === 3) || (x === 6 && y === 4)) continue;
        b.add(x, y, 0); b.add(x, y, -1, { walk: false });
      }
      b.ladder(b.id(6, 0, 2), 0, 1, 2);
      b.setStart(b.id(9, 4, 0));
      b.setGoal(b.id(0, 1, 2));
      b.gem(b.id(9, 1, 0));
      b.gem(b.id(6, 3, 0));
    },
  },
  // 24 — the totem carries a ladder: line it up with the ledges, climb it, bring the key to the lock
  {
    name: { en: 'Climbing Totem', tr: 'Tırmanan Totem' }, chapter: 4, tip: 'tipTotem4',
    par: 17, solution: 's28 s26 s24 s18 s12 s6 s31 s32 s31 s6 s12 s18 s24 s31 s36 s40 s44',
    build(b) {
      // the square the totem shares with the hero
      const floor: number[] = [];
      for (let x = 0; x <= 3; x++) for (let y = 0; y <= 2; y++) { floor.push(b.add(x, y, 0)); b.add(x, y, -1, { walk: false }); }
      // a strip only the hero can take, beside the square
      for (const y of [0, 1, 2]) { b.add(4, y, 0); b.add(4, y, -1, { walk: false }); }
      const t = b.totem({ floor, start: b.id(1, 2, 0) });
      b.ladder(b.mechBlocks(t)[1], 1, 0, 2);
      // the key ledge and the locked goal ledge, both behind the square
      const keyLedge = b.add(0, -1, 2, { tile: b.pal.alt });
      b.column(0, -1, 1, -1);
      b.key(keyLedge, 'orange');
      for (const [x, y] of [[3, -1], [3, -2], [4, -2]]) { b.add(x, y, 2, { tile: b.pal.alt }); b.column(x, y, 1, -1); }
      b.add(3, -1, 3, { lock: 'orange' });
      b.setStart(b.id(3, 2, 0));
      b.setGoal(b.id(4, -2, 2));
      b.gem(b.id(4, 2, 0));
      b.gem(b.id(3, -2, 2));
    },
  },
  // 25 — everything at once: the climbing totem, the key, the lock, a far cove, the island turn
  {
    name: { en: 'Ember Crown', tr: 'Kor Tacı' }, chapter: 4, tip: 'tipFinal2',
    par: 25, solution: 's16 m1 m1 m1 s34 s20 s22 s20 s34 s16 m1 s10 s4 s10 s16 s22 s33 s51 s33 s55 s53 s33 s38 s42 s46',
    build(b) {
      const floor: number[] = [];
      for (let x = 0; x <= 3; x++) for (let y = 0; y <= 2; y++) { floor.push(b.add(x, y, 0)); b.add(x, y, -1, { walk: false }); }
      for (const y of [0, 1, 2]) { b.add(4, y, 0); b.add(4, y, -1, { walk: false }); }
      const stone = b.add(4, 3, 0);
      b.add(4, 3, -1, { walk: false });
      const t = b.totem({ floor, start: b.id(1, 2, 0) });
      b.ladder(b.mechBlocks(t)[1], 0, 1, 2);
      // the key ledge
      const keyLedge = b.add(0, -1, 2, { tile: b.pal.alt });
      b.column(0, -1, 1, -1);
      b.key(keyLedge, 'green');
      // the crown, locked, with a ladder down to a far cove
      for (const [x, y] of [[3, -1], [3, -2], [4, -2]]) { b.add(x, y, 2, { tile: b.pal.alt }); b.column(x, y, 1, -1); }
      b.add(3, -1, 3, { lock: 'green' });
      b.ladder(b.id(4, -2, 2), 1, 0, 2);
      for (const [x, y] of [[5, -2], [6, -2], [6, -1]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      // the island opens three quarters round
      b.worldTurn({ pivot: [2, 0, 0], handle: stone, start: 3 });
      b.setStart(b.id(3, 2, 0));
      b.setGoal(b.id(4, -2, 2));
      b.gem(b.id(5, -2, 0));
      b.gem(b.id(3, -2, 2));
    },
  },
];

export const LEVELS: Level[] = LEVEL_SPECS.map((spec, i) => {
  const b = new Builder(PALETTES[spec.chapter]);
  spec.build(b);
  return b.finish(i, spec);
});
