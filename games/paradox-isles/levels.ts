// The forty islands in eight chapters (Meadow, Dunes, Frost, Lagoon, Ember, Canyon, Blossom,
// Starlight). Each is built with the helpers in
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
  { en: 'Canyon', tr: 'Kanyon' },
  { en: 'Blossom', tr: 'Bahar' },
  { en: 'Starlight', tr: 'Yıldız Işığı' },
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
  // 26 — a raft on rails: it sails when you step aboard, and the bell on the rim calls it back
  {
    name: { en: 'Canyon Ferry', tr: 'Kanyon Salı' }, chapter: 5, tip: 'tipRaft',
    par: 18, solution: 's8 s4 s0 s2 s10 s27 s29 s31 s29 s27 s10 s2 s10 s11 s23 s11 s15 s19',
    build(b) {
      // the low rim where the hero starts, with the bell
      for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      // the raft waits up the canyon wall: out along the rail, then up
      const raft = b.add(4, 0, 2, { tile: b.pal.moving });
      b.track({ blocks: [raft], stops: [[-2, 0, -2], [-1, 0, -2], [0, 0, -2], [0, 0, -1], [0, 0, 0]], start: 4, sail: raft, bells: [b.id(0, 2, 0)] });
      // the high mesa
      for (const [x, y] of [[5, 0], [5, 1], [6, 1], [5, -1]]) { b.add(x, y, 2, { tile: b.pal.alt }); b.column(x, y, 1, -1); }
      // a low ledge far behind: lifted, the raft lines up with it
      for (const [x, y] of [[0, -3], [0, -4], [-1, -4]]) { b.add(x, y, -1, { tile: b.pal.alt }); b.add(x, y, -2, { walk: false }); }
      b.setStart(b.id(0, 1, 0));
      b.setGoal(b.id(6, 1, 2));
      b.gem(b.id(-1, -4, -1));
      b.gem(b.id(5, -1, 2));
    },
  },
  // 27 — the totem walks a lane beside the raft: your steps aboard walk it onto the plate that sends the raft off
  {
    name: { en: 'Stone Pilot', tr: 'Taş Kılavuz' }, chapter: 5, tip: 'tipRaft2',
    par: 13, solution: 's6 s2 s4 s20 s21 s14 s21 s22 s26 s30 s38 s40 s42',
    build(b) {
      // the shore where the hero starts
      for (const [x, y] of [[0, 0], [0, 1], [1, 1], [-1, 1], [-1, 2]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      // the totem's lane behind the raft, a hold plate at its end
      const lane = [[0, -3], [1, -3], [2, -3], [3, -3]].map(([x, y]) => { const id = b.add(x, y, 0, { tile: b.pal.alt }); b.add(x, y, -1, { walk: false }); return id; });
      b.totem({ floor: lane, start: lane[0] });
      // the two-stone raft: while the plate is held it climbs the wall and runs out to the mesa
      const raft = [b.add(1, 0, 0, { tile: b.pal.moving }), b.add(2, 0, 0, { tile: b.pal.moving })];
      const t = b.track({ blocks: raft, stops: [[0, 0, 0], [0, 0, 1], [0, 0, 2], [1, 0, 2], [2, 0, 2]] });
      b.plate(lane[3], t, 'hold', 0, 4);
      // the mesa, and a ladder down its far side to a sunken ledge
      for (const [x, y] of [[5, 0], [6, 0], [6, 1], [6, -1]]) { b.add(x, y, 2, { tile: b.pal.alt }); b.column(x, y, 1, -1); }
      b.ladder(b.id(6, 1, 2), 0, 1, 2);
      for (const [x, y] of [[6, 2], [7, 2], [7, 3]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      b.setStart(b.id(-1, 2, 0));
      b.setGoal(b.id(7, 3, 0));
      b.gem(b.id(1, 1, 0));
      b.gem(lane[2]);
    },
  },
  // 28 — a wheel takes the raft round a loop standing on its edge; it carries a ladder to every stop
  {
    name: { en: 'Rail Wheel', tr: 'Ray Çarkı' }, chapter: 5, tip: 'tipRaft3',
    par: 21, solution: 's4 s0 s20 s33 s34 s33 s20 m0 m0 s35 s37 s39 s37 s35 s20 m0 m0 m0 s21 s25 s29',
    build(b) {
      // the west terrace where the hero starts, and the wheel
      for (const [x, y] of [[2, 0], [1, 0], [1, 1], [2, -1]]) { b.add(x, y, 2, { tile: b.pal.alt }); b.column(x, y, 1, -1); }
      const wheel = b.add(0, 1, 2);
      b.column(0, 1, 1, -1);
      // the raft goes round a square loop standing on its edge, its ladder on the near side
      const raft = b.add(3, 0, 2, { tile: b.pal.moving });
      b.track({ blocks: [raft], stops: [[0, 0, 0], [2, 0, 0], [2, 0, -2], [0, 0, -2]], loop: true, handle: wheel });
      b.ladder(raft, 0, 1, 2);
      // the east tower with the goal
      for (const [x, y] of [[6, 0], [6, -1], [7, -1]]) { b.add(x, y, 2, { tile: b.pal.alt }); b.column(x, y, 1, -1); }
      // a ledge floating near the viewer, and the cove deep in the canyon
      for (const [x, y] of [[5, 3], [4, 3]]) b.add(x, y, 2, { tile: b.pal.alt });
      for (const [x, y] of [[5, 1], [5, 2], [4, 2]]) { b.add(x, y, -2); b.add(x, y, -3, { walk: false }); }
      b.setStart(b.id(1, 1, 2));
      b.setGoal(b.id(7, -1, 2));
      b.gem(b.id(4, 3, 2));
      b.gem(b.id(4, 2, -2));
    },
  },
  // 29 — the raft runs a conveyor loop, out low and back high: each stop lines up another path
  {
    name: { en: 'Conveyor', tr: 'Taşıyıcı' }, chapter: 5, tip: 'tipRaft4',
    par: 24, solution: 's2 s35 s10 m0 m0 m0 m0 m0 s28 s31 s26 s24 m0 s10 m0 m0 m0 m0 m0 s11 s13 s15 s17 s19',
    build(b) {
      // the west shore and the wheel
      for (const [x, y] of [[0, 0], [0, 1], [-1, 0], [-1, 1]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      const wheel = b.add(0, 2, 0);
      b.add(0, 2, -1, { walk: false });
      // the raft: out along the rail at the shore's height, back a level higher
      const raft = b.add(1, 0, 0, { tile: b.pal.moving });
      b.track({ blocks: [raft], stops: [[0, 0, 0], [1, 0, 0], [2, 0, 0], [3, 0, 0], [3, 0, 1], [2, 0, 1], [1, 0, 1], [0, 0, 1]], loop: true, handle: wheel });
      // the east shore: the lock stands between it and the goal
      for (const [x, y] of [[5, 0], [6, 0], [6, 1], [6, 2], [7, 2]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      b.add(6, 2, 1, { lock: 'blue' });
      // the key on a ledge far behind the rail, the gems on the sunken ledge and a high perch
      for (const [x, y] of [[1, -3], [0, -3], [0, -4]]) { b.add(x, y, -1, { tile: b.pal.alt }); b.add(x, y, -2, { walk: false }); }
      b.key(b.id(0, -4, -1), 'blue');
      for (const [x, y] of [[3, -1], [3, -2]]) { b.add(x, y, 1, { tile: b.pal.alt }); b.column(x, y, 0, -1); }
      for (const [x, y] of [[4, 3], [3, 3]]) { b.add(x, y, 2, { tile: b.pal.alt }); }
      b.setStart(b.id(-1, 1, 0));
      b.setGoal(b.id(7, 2, 0));
      b.gem(b.id(3, -2, 1));
      b.gem(b.id(3, 3, 2));
    },
  },
  // 30 — everything in the canyon: the raft and its bell, the ladder it carries, a key and the crown's lock
  {
    name: { en: 'Canyon Crown', tr: 'Kanyon Tacı' }, chapter: 5, tip: 'tipRaft5',
    par: 24, solution: 's0 s8 s0 s2 s10 s36 s38 s40 s38 s36 s10 s42 s44 s46 s44 s42 s10 s11 s15 s31 s15 s19 s23 s27',
    build(b) {
      // the low rim with the bell
      for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1], [0, -1]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      // the raft waits at the top of the wall; a ladder hangs from its near side
      const raft = b.add(4, 0, 2, { tile: b.pal.moving });
      b.track({ blocks: [raft], stops: [[-2, 0, -2], [-1, 0, -2], [0, 0, -2], [0, 0, -1], [0, 0, 0]], start: 4, sail: raft, bells: [b.id(0, -1, 0)] });
      b.ladder(raft, 0, 1, 2);
      // the high mesa, the crown locked on it
      for (const [x, y] of [[5, 0], [6, 0], [6, 1], [6, 2], [7, 2], [6, -1]]) { b.add(x, y, 2, { tile: b.pal.alt }); b.column(x, y, 1, -1); }
      b.add(6, 2, 3, { lock: 'orange' });
      // the key ledge far behind the raft's high stop, the deep cove under its low one
      for (const [x, y] of [[2, -3], [2, -4], [1, -4]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      b.key(b.id(1, -4, 0), 'orange');
      for (const [x, y] of [[2, 1], [2, 2], [1, 2]]) { b.add(x, y, -2, { tile: b.pal.alt }); b.add(x, y, -3, { walk: false }); }
      b.setStart(b.id(0, 1, 0));
      b.setGoal(b.id(7, 2, 2));
      b.gem(b.id(1, 2, -2));
      b.gem(b.id(6, -1, 2));
    },
  },
  // 31 — sun and moon stones: the dial swaps the two layers, and every way they make
  {
    name: { en: 'Day and Night', tr: 'Gece ve Gündüz' }, chapter: 6, tip: 'tipPhase',
    par: 25, solution: 's2 s29 s30 s10 s14 s16 m0 s33 s26 s27 s28 s27 s26 s33 s16 s14 s10 s12 s31 s32 s18 s20 s18 s22 s24',
    build(b) {
      // the first terrace and the dial
      for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      const dial = b.add(0, 2, 0);
      b.add(0, 2, -1, { walk: false });
      // the middle terrace, the far terrace with the goal, a high garden
      for (const [x, y] of [[4, 0], [4, -1], [5, 0], [5, 1]]) { b.add(x, y, 0, { tile: b.pal.alt }); b.add(x, y, -1, { walk: false }); }
      for (const [x, y] of [[4, -4], [3, -4], [5, -4], [5, -5]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      for (const [x, y] of [[9, 3], [9, 4], [10, 4]]) b.add(x, y, 2, { tile: b.pal.alt });
      // by day a bridge to the middle terrace; by night one on to the far terrace and a stone
      // that lines up with the high garden
      const sun = [b.add(2, 0, 0), b.add(3, 0, 0)];
      const moon = [b.add(4, -2, 0), b.add(4, -3, 0), b.add(7, 2, 1)];
      b.phase({ sun, moon, handle: dial });
      b.setStart(b.id(0, 0, 0));
      b.setGoal(b.id(5, -5, 0));
      b.gem(b.id(10, 4, 2));
      b.gem(b.id(3, -4, 0));
    },
  },
  // 32 — a stone that looks the same in both layers, near by night and far by day: each joins other paths
  {
    name: { en: 'Two Depths', tr: 'İki Derinlik' }, chapter: 6, tip: 'tipPhase2',
    par: 14, solution: 's0 s3 m0 s13 s14 s17 s21 s22 s21 s19 s21 s24 s26 s28',
    build(b) {
      const col = (id: number, to = -1) => { const [x, y, z] = b.blocks[id].pos; if (z - 1 >= to) b.column(x, y, z - 1, to); return id; };
      // the west terrace (start) and the dial
      for (const [u, v] of [[0, 0], [1, 0], [0, 1]]) col(b.at(u, v, 1, { tile: b.pal.alt }));
      const dial = col(b.at(0, -1, 1));
      // pivot one: far and low by day, near and high by night (the same place on screen)
      const sun1 = b.at(2, 0, 0), moon1 = b.at(2, 0, 2);
      // the north ledge, a ladder down to the east walk; a perch near the viewer
      const north = b.at(2, -1, 2, { tile: b.pal.alt });
      b.ladder(north, 1, 0, 1);
      for (const [u, v] of [[3, 0], [4, 0]]) col(b.at(u, v, 0));
      const perch = b.at(5, 1, 2, { tile: b.pal.alt });
      // pivot two: high by day, low by night; a step stone beside it; the goal beyond
      const sun2 = b.at(5, 0, 2), moon2 = b.at(5, 0, 0);
      const stone = col(b.at(5, -1, 0, { tile: b.pal.alt }));
      for (const [u, v] of [[6, 0], [6, 1], [7, 1]]) col(b.at(u, v, 0));
      b.phase({ sun: [sun1, sun2], moon: [moon1, moon2], handle: dial });
      b.setStart(b.id(1, 2, 1));
      b.setGoal(b.id(7, 1, 0));
      b.gem(perch);
      b.gem(stone);
    },
  },
  // 33 — the moon bridge is there only while the totem holds its plate: cross where the totem cannot follow
  {
    name: { en: 'Night Watch', tr: 'Gece Nöbeti' }, chapter: 6, tip: 'tipPhase3',
    par: 22, solution: 's10 s0 s2 s4 s6 s23 s6 s22 s6 s4 s2 s0 s2 s4 s6 s23 s24 s25 s30 s38 s41 s44',
    build(b) {
      // the west garden where the hero starts
      for (const [x, y] of [[-2, 0], [-1, 0], [0, 0], [1, 0], [-1, 1], [-2, -1]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      // the totem's lane behind, its hold plate at the east end
      const lane = [[-1, -3], [0, -3], [1, -3], [2, -3]].map(([x, y]) => { const id = b.add(x, y, 0, { tile: b.pal.alt }); b.add(x, y, -1, { walk: false }); return id; });
      b.totem({ floor: lane, start: lane[0] });
      // by day: a stone in the garden's corner; by night: the bridge east and a stone lining up with the high terrace
      const sun = [b.add(1, 1, 0)];
      const moon = [b.add(2, 0, 0), b.add(3, 0, 0), b.add(4, 0, 0)];
      for (const id of [...sun, ...moon]) b.add(b.blocks[id].pos[0], b.blocks[id].pos[1], -1, { walk: false });
      const ph = b.phase({ sun, moon });
      b.plate(lane[3], ph, 'hold', 0, 1);
      // the east isle and the high terrace with the goal
      for (const [x, y] of [[5, 0], [5, 1], [6, 1], [5, -1]]) { b.add(x, y, 0, { tile: b.pal.alt }); b.add(x, y, -1, { walk: false }); }
      for (const [x, y] of [[8, 2], [8, 3], [9, 3]]) { b.add(x, y, 2); b.column(x, y, 1, 0); }
      b.setStart(b.id(-2, 0, 0));
      b.setGoal(b.id(9, 3, 2));
      b.gem(b.id(1, 1, 0));
      b.gem(b.id(-2, -1, 0));
    },
  },
  // 34 — by night the moon stones bar the raft's rail but bridge the gap; by day the raft sails
  {
    name: { en: 'Moon Ferry', tr: 'Ay Salı' }, chapter: 6, tip: 'tipPhase4',
    par: 28, solution: 's2 s42 s2 s0 s8 m1 s38 s39 s40 s32 s34 s36 s34 s32 s40 s39 s38 s8 s0 m1 s12 s13 s16 s28 s16 s19 s22 s25',
    build(b) {
      // the west shore, the dial, the bell
      for (const [x, y] of [[0, 0], [0, 1], [-1, 0], [-1, 1], [0, -1]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      const dial = b.add(-1, 2, 0);
      b.add(-1, 2, -1, { walk: false });
      // the raft: from the shore out east and up to the high garden
      const raft = b.add(1, 0, 0, { tile: b.pal.moving });
      b.track({ blocks: [raft], stops: [[0, 0, 0], [1, 0, 0], [2, 0, 0], [3, 0, 0], [3, 0, 1]], sail: raft, bells: [b.id(0, 1, 0)] });
      // the high garden with the lock before the goal
      for (const [x, y] of [[5, 0], [6, 0], [6, 1], [6, 2], [7, 2], [6, -1]]) { b.add(x, y, 1, { tile: b.pal.alt }); b.column(x, y, 0, -1); }
      b.add(6, 2, 2, { lock: 'green' });
      // the key island north, joined only by the moon stones (which stand across the rail)
      for (const [x, y] of [[2, -3], [3, -3], [3, -4]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      b.key(b.id(3, -4, 0), 'green');
      const moon = [b.add(1, -1, 0), b.add(2, -1, 0), b.add(2, -2, 0), b.add(3, 0, 0)];
      const sun = [b.add(0, 2, 0)];
      b.phase({ sun, moon, handle: dial });
      b.setStart(b.id(-1, 1, 0));
      b.setGoal(b.id(7, 2, 1));
      b.gem(b.id(0, 2, 0));
      b.gem(b.id(6, -1, 1));
    },
  },
  // 35 — climb by day (a moon stone caps the pillar at night), descend by night (a sun stone bars the ladder by day)
  {
    name: { en: 'Moon Tower', tr: 'Ay Kulesi' }, chapter: 6, tip: 'tipPhase5',
    par: 30, solution: 's2 s6 m1 s38 s39 s33 s35 s33 s31 s33 s39 s38 s6 s10 m0 m1 m0 m0 s13 m0- m1 s25 s27 s29 s27 s25 s13 s18 s20 s22',
    build(b) {
      // the west terrace and the dial
      for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      const dial = b.add(-1, 0, 0);
      b.add(-1, 0, -1, { walk: false });
      // the pillar beside the tower
      const pillar = b.line(2, 1, 0, 0, 0, -1, 3, { tile: b.pal.moving });
      b.slider({ blocks: pillar, axis: [0, 0, 1], min: 0, max: 3, handle: pillar[1] });
      // the tower: a ladder down its east side, the goal walk on top behind a lock
      const top = b.add(3, 1, 3, { tile: b.pal.alt });
      b.column(3, 1, 2, -1, { tile: b.pal.solid });
      b.ladder(top, 1, 0, 3);
      for (const [x, y] of [[3, 0], [3, -1], [4, -1]]) { b.add(x, y, 3, { tile: b.pal.alt }); b.column(x, y, 2, 2, { tile: b.pal.solid }); }
      b.add(3, 0, 4, { lock: 'yellow' });
      // the cove under the ladder
      for (const [x, y] of [[4, 1], [5, 1], [5, 0]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      // the south isle with the key
      for (const [x, y] of [[0, 4], [1, 4], [1, 5]]) { b.add(x, y, 0, { tile: b.pal.alt }); b.add(x, y, -1, { walk: false }); }
      b.key(b.id(0, 4, 0), 'yellow');
      // by day a sun stone bars the ladder; by night a bridge runs to the south isle and a moon
      // stone caps the pillar's top notch
      const sun = [b.add(4, 1, 1, { walk: false })];
      const moon = [b.add(1, 2, 0), b.add(1, 3, 0), b.add(2, 1, 3, { walk: false })];
      b.phase({ sun, moon, handle: dial });
      b.setStart(b.id(0, 0, 0));
      b.setGoal(b.id(4, -1, 3));
      b.gem(b.id(5, 0, 0));
      b.gem(b.id(1, 5, 0));
    },
  },
  // 36 — moon gates: step into one, out of its twin, but only while the screen shows both
  {
    name: { en: 'Moon Gates', tr: 'Ay Kapıları' }, chapter: 7, tip: 'tipGate',
    par: 19, solution: 's8 s33 s29 s25 s29 s33 s8 s6 s2 s0 m0 s16 s14 s12 s10 s12 s14 s16 s18',
    build(b) {
      // the first isle: the hero, a gate facing north-west
      for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1], [1, 2]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      // the far isle: its gate hides behind a tower the crank swings aside
      for (const [x, y] of [[6, -2], [7, -2], [7, -1], [7, 0], [8, 0]]) { b.add(x, y, 0, { tile: b.pal.alt }); b.add(x, y, -1, { walk: false }); }
      const crank = b.add(1, -1, 0);
      b.add(1, -1, -1, { walk: false });
      // the tower stands right in front of the far gate: tipped over, it lies towards the viewer
      const tower = b.line(9, 2, 1, 0, 0, 1, 2, { tile: b.pal.moving });
      b.add(9, 2, 0, { tile: b.pal.solid, walk: false });
      b.rotor({ blocks: tower, axis: 'x', pivot: [9, 2, 0], dir: -1, handle: crank });
      b.door(b.id(0, 0, 0), [0, -1], b.id(7, 0, 0), [1, 0]);
      // a high ledge behind the far isle, a second pair of gates on it and on the first isle
      for (const [x, y] of [[6, -4], [5, -4], [5, -5]]) { b.add(x, y, 2, { tile: b.pal.alt }); b.column(x, y, 1, -1); }
      b.door(b.id(1, 2, 0), [0, 1], b.id(5, -5, 2), [0, -1]);
      b.setStart(b.id(1, 1, 0));
      b.setGoal(b.id(8, 0, 0));
      b.gem(b.id(6, -2, 0));
      b.gem(b.id(6, -4, 2));
    },
  },
  // 37 — the island turns: a gate the tower hides in one view stands open in another
  {
    name: { en: 'Turning Gates', tr: 'Dönen Kapılar' }, chapter: 7, tip: 'tipGate2',
    par: 13, solution: 'm0 s0 s2 s4 s10 s12 s23 s24 s25 m0 s26 s28 s30',
    build(b) {
      // the courtyard round the tower, the compass stone
      for (const [x, y] of [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2], [2, 1], [2, 2], [1, 2]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      const stone = b.add(-1, 0, 0);
      b.add(-1, 0, -1, { walk: false });
      b.column(1, 1, 3, -1, { tile: b.pal.solid });
      // the tower top: a gate up there, its twin in the courtyard's corner
      const crown = b.add(1, 1, 4, { tile: b.pal.alt });
      b.door(b.id(2, 2, 0), [1, 0], crown, [0, -1]);
      // a ledge off the tower top, and a far isle joined by a second pair of gates
      for (const [x, y] of [[1, 0], [1, -1]]) b.add(x, y, 4, { tile: b.pal.alt });
      for (const [x, y] of [[5, -3], [6, -3], [6, -2]]) { b.add(x, y, 0, { tile: b.pal.alt }); b.add(x, y, -1, { walk: false }); }
      b.door(b.id(1, -1, 4), [-1, 0], b.id(5, -3, 0), [0, -1]);
      // two spires that stand between the viewer and the far gate in the first two views
      for (const [x, y] of [[7, -1], [7, -5]]) b.column(x, y, 2, -1, { tile: b.pal.solid });
      b.worldTurn({ pivot: [1, 1, 0], handle: stone });
      b.setStart(b.id(0, 1, 0));
      b.setGoal(b.id(6, -2, 0));
      b.gem(b.id(1, 0, 4));
      b.gem(b.id(0, 0, 0));
    },
  },
  // 38 — a gate on a moon stone: the totem holds the night for you; a dial on the far side gives the day back
  {
    name: { en: 'Night Gate', tr: 'Gece Kapısı' }, chapter: 7, tip: 'tipGate3',
    par: 16, solution: 's41 s0 s2 s4 s38 s22 s28 s22 s24 s26 m1 s39 s40 s32 s34 s36',
    build(b) {
      // the home isle, the totem's lane behind it with the plate that holds the night
      for (const [x, y] of [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [-1, 1]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      const lane = [[-1, -3], [0, -3], [1, -3], [2, -3]].map(([x, y]) => { const id = b.add(x, y, 0, { tile: b.pal.alt }); b.add(x, y, -1, { walk: false }); return id; });
      b.totem({ floor: lane, start: lane[0] });
      // the far isle with the dial, its gate, and the sun bridge to the goal isle
      for (const [x, y] of [[8, -2], [9, -2], [9, -1], [8, -3]]) { b.add(x, y, 0, { tile: b.pal.alt }); b.add(x, y, -1, { walk: false }); }
      const dial = b.add(9, -3, 0);
      b.add(9, -3, -1, { walk: false });
      for (const [x, y] of [[12, -1], [12, 0], [13, 0]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      const gateStone = b.add(2, 1, 0);
      const sun = [b.add(10, -1, 0), b.add(11, -1, 0), b.add(-1, 0, 0)];
      const moon = [gateStone];
      for (const id of [...sun, ...moon]) b.add(b.blocks[id].pos[0], b.blocks[id].pos[1], -1, { walk: false });
      const ph = b.phase({ sun, moon, handle: dial });
      b.plate(lane[3], ph, 'hold', 0, 1);
      b.door(gateStone, [0, 1], b.id(8, -2, 0), [-1, 0]);
      b.setStart(b.id(-1, 1, 0));
      b.setGoal(b.id(13, 0, 0));
      b.gem(b.id(-1, 0, 0));
      b.gem(b.id(8, -3, 0));
    },
  },
  // 39 — a gate rides the raft: step in at home and out wherever the raft is
  {
    name: { en: 'Gate Ferry', tr: 'Kapı Salı' }, chapter: 7, tip: 'tipGate4',
    par: 26, solution: 's2 s0 s12 m0 s13 s16 s19 s16 s13 s12 m0 m0 s35 s38 s41 s38 s35 s12 m0 m0 m0 s22 s31 s22 s25 s28',
    build(b) {
      // the home isle, its gate and the wheel
      for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      const wheel = b.add(1, 2, 0);
      b.add(1, 2, -1, { walk: false });
      // the raft circles the rock a level up, the twin gate on its deck
      const raft = b.add(3, 0, 1, { tile: b.pal.moving });
      b.track({ blocks: [raft], stops: [[0, 0, 0], [2, 0, 0], [2, -2, 0], [0, -2, 0]], loop: true, handle: wheel });
      b.door(b.id(0, 0, 0), [0, -1], raft, [-1, 0]);
      // the east isle with the key, the north walk with the lock and the goal
      for (const [x, y] of [[6, 0], [6, 1], [7, 1]]) { b.add(x, y, 1, { tile: b.pal.alt }); b.column(x, y, 0, -1); }
      b.key(b.id(7, 1, 1), 'blue');
      for (const [x, y] of [[6, -2], [7, -2], [8, -2], [6, -3]]) { b.add(x, y, 1, { tile: b.pal.alt }); b.column(x, y, 0, -1); }
      b.add(7, -2, 2, { lock: 'blue' });
      // the west nook, only the raft's last stop reaches it
      for (const [x, y] of [[2, -2], [1, -2], [1, -3]]) { b.add(x, y, 1); b.column(x, y, 0, -1); }
      b.setStart(b.id(1, 1, 0));
      b.setGoal(b.id(8, -2, 1));
      b.gem(b.id(1, -3, 1));
      b.gem(b.id(6, -3, 1));
    },
  },
  // 40 — the grand finale: the night bridge, the totem that sends the raft, the ladder, the key, a gate a sun stone hides
  {
    name: { en: 'Starlight Crown', tr: 'Yıldız Tacı' }, chapter: 7, tip: 'tipFinal3',
    par: 27, solution: 's0 s70 s0 s2 m2 s66 s67 s12 s32 s33 s34 s38 s42 m2 s50 s52 s54 s52 s50 s42 s38 s34 s46 m2 s56 s59 s62',
    build(b) {
      // the home isle and the dial
      for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]]) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
      const dial = b.add(-1, 1, 0);
      b.add(-1, 1, -1, { walk: false });
      // the totem court, the totem's lane behind it, the plate that sends the raft up
      for (const [x, y] of [[4, 0], [5, 0], [4, 1], [5, 1], [4, -1]]) { b.add(x, y, 0, { tile: b.pal.alt }); b.add(x, y, -1, { walk: false }); }
      const lane = [[3, -3], [4, -3], [5, -3], [6, -3]].map(([x, y]) => { const id = b.add(x, y, 0, { tile: b.pal.alt }); b.add(x, y, -1, { walk: false }); return id; });
      b.totem({ floor: lane, start: lane[0] });
      // the two-stone raft docked south of the court: it sails while the totem holds the plate
      const raft = [b.add(4, 2, 0, { tile: b.pal.moving }), b.add(5, 2, 0, { tile: b.pal.moving })];
      const t = b.track({ blocks: raft, stops: [[0, 0, 0], [1, 0, 0], [2, 0, 0], [3, 0, 0], [3, 0, 1], [3, 0, 2]] });
      b.plate(lane[3], t, 'hold', 0, 5);
      // the high mesa, its ladder down to the key cove
      for (const [x, y] of [[9, 2], [9, 3], [10, 3], [9, 1]]) { b.add(x, y, 2); b.column(x, y, 1, -1); }
      b.ladder(b.id(10, 3, 2), 0, 1, 2);
      for (const [x, y] of [[10, 4], [11, 4], [11, 5]]) { b.add(x, y, 0, { tile: b.pal.alt }); b.add(x, y, -1, { walk: false }); }
      b.key(b.id(11, 4, 0), 'yellow');
      // the crown ledge: its gate pairs with the mesa's, the lock before the goal
      for (const [x, y] of [[12, -3], [13, -3], [14, -3]]) { b.add(x, y, 1, { tile: b.pal.alt }); b.column(x, y, 0, -1); }
      b.add(13, -3, 2, { lock: 'yellow' });
      b.door(b.id(9, 1, 2), [0, -1], b.id(12, -3, 1), [-1, 0]);
      // by night: the bridge to the court, and a moon stone bars the ladder's foot; by day: a
      // sun stone hides the crown's gate
      const moon = [b.add(2, 0, 0), b.add(3, 0, 0), b.add(10, 4, 1, { walk: false })];
      const sun = [b.add(13, -2, 2, { walk: false }), b.add(-1, 0, 0)];
      b.add(-1, 0, -1, { walk: false });
      for (const id of moon.slice(0, 2)) b.add(b.blocks[id].pos[0], b.blocks[id].pos[1], -1, { walk: false });
      b.phase({ sun, moon, handle: dial });
      b.setStart(b.id(0, 1, 0));
      b.setGoal(b.id(14, -3, 1));
      b.gem(b.id(11, 5, 0));
      b.gem(b.id(-1, 0, 0));
    },
  },
];

export const LEVELS: Level[] = LEVEL_SPECS.map((spec, i) => {
  const b = new Builder(PALETTES[spec.chapter]);
  spec.build(b);
  return b.finish(i, spec);
});
