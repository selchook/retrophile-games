// The fifteen islands in three chapters (Meadow, Dunes, Frost). Each is built with the helpers in
// builder.ts; `par` and `solution` are written by check-levels.ts (--write) from a breadth-first
// search of the game's own rules, so every level is proven solvable with every gem collected.
import { Builder, PALETTES, type LevelSpec } from './builder';
import type { Level } from './model';

export const CHAPTERS = [
  { en: 'Meadow', tr: 'Çayır' },
  { en: 'Dunes', tr: 'Kumullar' },
  { en: 'Frost', tr: 'Ayaz' },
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
];

export const LEVELS: Level[] = LEVEL_SPECS.map((spec, i) => {
  const b = new Builder(PALETTES[spec.chapter]);
  spec.build(b);
  return b.finish(i, spec);
});
