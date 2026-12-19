// Brick Builders: the fifteen races in three worlds (Garden, Beach, Toy Town), each with its
// blueprint: a named build made of kit bricks, laid out on a 12 × 12 stud plot (x left to right,
// z back to front: +z faces the camera) in layers that complete bottom-up. No Phaser, no three.js.
//   Garden: bench, flower bed, doghouse, apple tree, cottage (puddles and sprinklers from 3 on).
//   Beach: sandcastle, beach hut, lifeguard tower, sailboat, lighthouse (bouncing beach balls).
//   Toy Town: toy shop, fire station, windmill, bridge, and the castle finale (wind-up toy cars on
//   loops, conveyor strips).
// The builds grow with the level (11 bricks on the first, the castle the biggest), the rivals go
// from one to three.
import { SHAPES, typeOf, type Shape, type Col, type BrickType } from './defs';

export interface Brick {
  s: Shape;
  c: Col;
  /** The footprint's back-left corner in studs (0..12), after the turn. */
  x: number;
  z: number;
  /** Layer (0 = on the plate). */
  l: number;
  /** Quarter turns about the vertical axis. */
  r: number;
}

export interface Blueprint { bricks: Brick[]; layers: number }

export type World = 'garden' | 'beach' | 'toy';
export const WORLDS: World[] = ['garden', 'beach', 'toy'];

export type Hazard =
  | { k: 'puddle'; x: number; z: number; r: number }
  | { k: 'sprinkler'; x: number; z: number; len: number; speed: number; a0: number }
  | { k: 'ball'; x: number; z: number; vx: number; vz: number }
  | { k: 'car'; x: number; z: number; rx: number; rz: number; speed: number; a0: number }
  | { k: 'belt'; x: number; z: number; w: number; d: number; dx: number; dz: number };

export interface LevelDef {
  n: number;
  world: World;
  /** The blueprint's name key (strings.ts bp<n>). */
  bp: Blueprint;
  rivals: number;
  /** Seconds between the hopper's bricks. */
  spawn: number;
  hazards: Hazard[];
  /** Par and gold par in seconds (2 and 3 stars). */
  par: number;
  gold: number;
  /** What this level teaches first (a toast, once). */
  learn?: string;
}

// ------------------------------------------------------------------ the builder's helpers

/** Footprint of a shape turned by r quarter turns. */
export function footprint(s: Shape, r: number): [number, number] {
  const d = SHAPES[s];
  return r % 2 ? [d.z, d.x] : [d.x, d.z];
}

class Plan {
  bricks: Brick[] = [];
  put(s: Shape, c: Col, x: number, z: number, l: number, r = 0): this { this.bricks.push({ s, c, x, z, l, r }); return this; }

  /** A run of 1-wide bricks along x (r 0) or z (r 1), longest first. */
  run(x: number, z: number, n: number, l: number, c: Col | ((x: number, z: number) => Col), alongZ = false, sizes = [4, 2, 1]): this {
    let i = 0;
    const at = (k: number): Col => (typeof c === 'function' ? (alongZ ? c(x, z + k) : c(x + k, z)) : c);
    while (i < n) {
      const left = n - i;
      // the longest size that fits and keeps one colour (a window splits a run)
      const len = sizes.find((k) => k <= left && Array.from({ length: k }, (_, j) => at(i + j)).every((q) => q === at(i))) ?? 1;
      const s: Shape = len === 6 ? '1x6' : len === 4 ? '1x4' : len === 2 ? '1x2' : '1x1';
      const bx = alongZ ? x : x + i, bz = alongZ ? z + i : z;
      this.put(s, at(i), bx, bz, l, alongZ ? 1 : 0);
      i += len;
    }
    return this;
  }

  /**
   * A one-stud wall round the rectangle at layer l, in running bond (even layers let the front
   * and back rows own the corners, odd layers the sides). `skip` leaves holes (doors), `col` picks
   * a cell's colour (windows, stripes).
   */
  ring(x0: number, z0: number, w: number, d: number, l: number, c: Col | ((x: number, z: number) => Col), skip: (x: number, z: number) => boolean = () => false, sizes = [4, 2, 1]): this {
    const rowsOwn = l % 2 === 0;
    const segs: { x: number; z: number; n: number; z_: boolean }[] = [];
    if (rowsOwn) {
      segs.push({ x: x0, z: z0, n: w, z_: false }, { x: x0, z: z0 + d - 1, n: w, z_: false });
      segs.push({ x: x0, z: z0 + 1, n: d - 2, z_: true }, { x: x0 + w - 1, z: z0 + 1, n: d - 2, z_: true });
    } else {
      segs.push({ x: x0 + 1, z: z0, n: w - 2, z_: false }, { x: x0 + 1, z: z0 + d - 1, n: w - 2, z_: false });
      segs.push({ x: x0, z: z0, n: d, z_: true }, { x: x0 + w - 1, z: z0, n: d, z_: true });
    }
    for (const sg of segs) {
      // split the segment at the holes
      let start = -1;
      for (let i = 0; i <= sg.n; i++) {
        const cx = sg.z_ ? sg.x : sg.x + i, cz = sg.z_ ? sg.z + i : sg.z;
        const hole = i === sg.n || skip(cx, cz);
        if (!hole && start < 0) start = i;
        if (hole && start >= 0) {
          this.run(sg.z_ ? sg.x : sg.x + start, sg.z_ ? sg.z + start : sg.z, i - start, l, c, sg.z_, sizes);
          start = -1;
        }
      }
    }
    return this;
  }

  /** Fills a rectangle at layer l with 2-deep bricks along x (rows of 2×6 / 2×4 / 2×2). */
  fill(x0: number, z0: number, w: number, d: number, l: number, c: Col | ((x: number, z: number) => Col), crosswise = false): this {
    if (!crosswise) {
      for (let z = z0; z < z0 + d; z += 2) {
        let x = x0;
        while (x < x0 + w) {
          const left = x0 + w - x;
          const len = left >= 6 && left !== 8 ? 6 : left >= 4 ? 4 : 2;
          const s: Shape = len === 6 ? '2x6' : len === 4 ? '2x4' : '2x2';
          this.put(s, typeof c === 'function' ? c(x, z) : c, x, z, l, 0);
          x += len;
        }
      }
    } else {
      for (let x = x0; x < x0 + w; x += 2) {
        let z = z0;
        while (z < z0 + d) {
          const left = z0 + d - z;
          const len = left >= 6 && left !== 8 ? 6 : left >= 4 ? 4 : 2;
          const s: Shape = len === 6 ? '2x6' : len === 4 ? '2x4' : '2x2';
          this.put(s, typeof c === 'function' ? c(x, z) : c, x, z, l, 1);
          z += len;
        }
      }
    }
    return this;
  }

  /** A row of 2-deep slopes along x over [x0, x0 + w) at z, their high side to the back (r 1) or the front (r 3). */
  slopeRow(x0: number, z: number, w: number, l: number, c: Col, r: 1 | 3): this {
    let x = x0;
    while (x < x0 + w) {
      const left = x0 + w - x;
      if (left >= 4) { this.put('s24', c, x, z, l, r); x += 4; }
      else if (left >= 2) { this.put('s22', c, x, z, l, r); x += 2; }
      else { this.put('1x2', c, x, z, l, 1); x += 1; }
    }
    return this;
  }

  /**
   * A gable roof over [x0, x0 + w) × [z0, z0 + d) from layer l: slope rows front and back (stepping
   * in a stud a layer while the gap between them is wide), the gable ends filled in `wall`, a flat
   * ridge on top. Returns the top layer.
   */
  gable(x0: number, z0: number, w: number, d: number, l: number, c: Col, wall: Col, ridge: Col = c): number {
    let k = 0;
    for (;;) {
      const back = z0 + k, front = z0 + d - 2 - k;
      const gap = front - (back + 2);
      if (gap < 0) break;
      this.slopeRow(x0, front, w, l + k, c, 1);
      this.slopeRow(x0, back, w, l + k, c, 3);
      if (gap > 0) {
        this.run(x0, back + 2, gap, l + k, wall, true, [2, 1]);
        this.run(x0 + w - 1, back + 2, gap, l + k, wall, true, [2, 1]);
      }
      k++;
      if (gap <= 2) break;
    }
    // the ridge over what is left between the last rows
    const back = z0 + k + 1, front = z0 + d - 1 - k;
    const left = front - back;
    if (left >= 2) this.fill(x0, back, w, 2, l + k, ridge);
    else if (left === 1) this.run(x0, back, w, l + k, ridge, false, [6, 4, 2, 1]);
    else k--;
    return l + k;
  }

  done(): Blueprint {
    const layers = Math.max(...this.bricks.map((b) => b.l)) + 1;
    // bottom-up, then back to front, so the slots read in a natural order
    const bricks = [...this.bricks].sort((a, b) => a.l - b.l || a.z - b.z || a.x - b.x);
    return { bricks, layers };
  }
}

const P = () => new Plan();

// ------------------------------------------------------------------ the blueprints

/** 1. Garden bench: two legs, a long seat, armrests and a backrest slat with a gap under it. */
function bench(): Blueprint {
  const p = P();
  for (const l of [0, 1]) { p.put('2x2', 'brown', 2, 5, l); p.put('2x2', 'brown', 8, 5, l); }
  p.put('2x6', 'tan', 1, 5, 2).put('2x4', 'tan', 7, 5, 2);
  p.put('1x2', 'brown', 1, 5, 3, 1).put('1x2', 'brown', 10, 5, 3, 1);
  p.put('1x6', 'tan', 1, 5, 4).put('1x4', 'tan', 7, 5, 4);
  return p.done();
}

/** 2. Flower bed: a brown border, two round bushes and three flowers on green stems. */
function flowerBed(): Blueprint {
  const p = P();
  p.ring(2, 3, 8, 6, 0, 'brown');
  p.put('2x2', 'green', 3, 4, 0).put('2x2', 'green', 7, 6, 0);
  const flowers: [number, number, Col][] = [[6, 4, 'red'], [4, 7, 'yellow'], [8, 4, 'purple']];
  for (const [x, z] of flowers) { p.put('1x1', 'green', x, z, 0); p.put('1x1', 'green', x, z, 1); }
  for (const [x, z, c] of flowers) p.put('r1', c, x, z, 2);
  p.put('r1', 'orange', 3, 4, 1).put('r1', 'red', 8, 7, 1);
  return p.done();
}

/** 3. Doghouse: red walls with a round-topped door, a blue gable roof. */
function doghouse(): Blueprint {
  const p = P();
  const door = (x: number, z: number) => z === 8 && x >= 5 && x <= 6;
  p.ring(3, 3, 6, 6, 0, 'red', door);
  p.ring(3, 3, 6, 6, 1, 'red', door);
  p.ring(3, 3, 6, 6, 2, 'white');
  p.gable(3, 3, 6, 6, 3, 'blue', 'red', 'blue');
  return p.done();
}

/** 4. Apple tree: a brown trunk, a round green crown in four steps, red apples. */
function appleTree(): Blueprint {
  const p = P();
  for (const l of [0, 1, 2]) p.put('2x2', 'brown', 5, 5, l);
  p.fill(3, 3, 6, 6, 3, 'green');
  p.fill(2, 2, 8, 8, 4, 'green');
  p.fill(3, 3, 6, 6, 5, 'green', true);
  p.fill(4, 4, 4, 4, 6, 'green');
  p.put('2x2', 'green', 5, 5, 7);
  for (const [x, z] of [[2, 4], [9, 7], [6, 9], [5, 2]] as [number, number][]) p.put('r1', 'red', x, z, 5);
  p.put('r1', 'yellow', 3, 9, 0).put('r1', 'purple', 9, 2, 0);
  return p.done();
}

/** 5. Cottage: cream walls with sky-blue windows and a door, a red roof, a chimney. */
function cottage(): Blueprint {
  const p = P();
  const door = (x: number, z: number) => z === 8 && x >= 5 && x <= 6;
  const wall = (x: number, z: number): Col => (z === 8 && (x === 3 || x === 4 || x === 7 || x === 8) ? 'sky' : 'cream');
  p.ring(2, 3, 8, 6, 0, 'cream', door);
  p.ring(2, 3, 8, 6, 1, (x, z) => wall(x, z), door);
  p.ring(2, 3, 8, 6, 2, 'cream');
  const top = p.gable(2, 3, 8, 6, 3, 'red', 'cream', 'brown');
  p.put('1x1', 'slate', 8, 5, top + 1).put('1x1', 'slate', 8, 5, top + 2);
  p.put('r1', 'red', 1, 9, 0).put('r1', 'yellow', 10, 10, 0);
  return p.done();
}

/** 6. Sandcastle: a sand wall with crenels, four turrets with round caps, the keep and its flag. */
function sandcastle(): Blueprint {
  const p = P();
  p.ring(2, 2, 8, 8, 0, 'sand');
  for (const [x, z] of [[2, 2], [8, 2], [2, 8], [8, 8]] as [number, number][]) { p.put('2x2', 'yellow', x, z, 1); p.put('2x2', 'yellow', x, z, 2); }
  for (const [x, z] of [[2, 2], [9, 2], [2, 9], [9, 9]] as [number, number][]) p.put('r1', 'orange', x, z, 3);
  for (const x of [4, 7]) { p.put('1x1', 'sand', x, 2, 1); p.put('1x1', 'sand', x, 9, 1); }
  for (const z of [4, 7]) { p.put('1x1', 'sand', 2, z, 1); p.put('1x1', 'sand', 9, z, 1); }
  for (const l of [0, 1, 2]) p.put('2x2', 'sand', 5, 5, l);
  p.put('1x1', 'white', 5, 5, 3).put('1x2', 'red', 5, 5, 4);
  return p.done();
}

/** 7. Beach hut: blue and white striped walls, a door, an orange roof, a towel rail. */
function beachHut(): Blueprint {
  const p = P();
  const door = (x: number, z: number) => z === 8 && x >= 5 && x <= 6;
  for (const l of [0, 1, 2, 3]) p.ring(3, 3, 6, 6, l, l % 2 ? 'white' : 'blue', l < 3 ? door : () => false);
  p.gable(3, 3, 6, 6, 4, 'orange', 'white', 'yellow');
  p.put('1x1', 'white', 1, 9, 0).put('1x1', 'white', 1, 9, 1).put('1x2', 'yellow', 1, 9, 2);
  return p.done();
}

/** 8. Lifeguard tower: four white legs, a red platform, a cabin with a window, a roof and a flag. */
function lifeguardTower(): Blueprint {
  const p = P();
  for (const l of [0, 1, 2]) for (const [x, z] of [[3, 3], [8, 3], [3, 8], [8, 8]] as [number, number][]) p.put('1x1', 'white', x, z, l);
  p.fill(3, 3, 6, 6, 3, 'red');
  p.ring(3, 3, 6, 6, 4, (x, z) => (z === 8 && x > 3 && x < 8 ? 'sky' : 'white'));
  p.ring(3, 3, 6, 6, 5, 'red', (x, z) => z === 8 && x > 3 && x < 8);
  p.fill(3, 3, 6, 6, 6, 'yellow', true);
  p.put('1x1', 'white', 8, 3, 7).put('1x1', 'white', 8, 3, 8).put('1x2', 'red', 8, 3, 9, 0);
  return p.done();
}

/** 9. Sailboat: a blue hull with a pointed bow, a white stripe, a mast, a white mainsail and a red jib. */
function sailboat(): Blueprint {
  const p = P();
  p.put('2x6', 'blue', 3, 5, 0);
  p.ring(2, 4, 8, 4, 1, 'blue');
  p.put('s22', 'blue', 10, 4, 1, 2).put('s22', 'blue', 10, 6, 1, 2);
  p.put('s22', 'blue', 0, 4, 1, 0).put('s22', 'blue', 0, 6, 1, 0);
  p.ring(2, 4, 8, 4, 2, 'white');
  for (let l = 2; l <= 7; l++) p.put('1x1', l === 7 ? 'red' : 'brown', 6, 5, l);
  // the mainsail aft of the mast, narrowing as it rises
  p.put('1x4', 'white', 2, 5, 3).put('1x2', 'white', 4, 5, 4).put('1x1', 'white', 3, 5, 4).put('1x2', 'white', 4, 5, 5).put('1x1', 'white', 5, 5, 6);
  // the jib before it
  p.put('1x2', 'red', 7, 5, 3).put('1x1', 'red', 9, 5, 3).put('1x2', 'red', 7, 5, 4).put('1x1', 'red', 7, 5, 5);
  return p.done();
}

/** 10. Lighthouse: a grey rocky base, a red and white striped tower, the lantern room and a red cap. */
function lighthouse(): Blueprint {
  const p = P();
  p.ring(3, 3, 6, 6, 0, 'grey');
  for (let l = 1; l <= 6; l++) p.ring(4, 4, 4, 4, l, l % 2 ? 'red' : 'white');
  p.fill(3, 3, 6, 6, 7, 'slate');
  for (const [x, z] of [[4, 4], [7, 4], [4, 7], [7, 7]] as [number, number][]) p.put('r1', 'white', x, z, 8);
  p.put('1x2', 'yellow', 5, 4, 8).put('1x2', 'yellow', 5, 7, 8).put('1x2', 'yellow', 4, 5, 8, 1).put('1x2', 'yellow', 7, 5, 8, 1);
  p.fill(4, 4, 4, 4, 9, 'red');
  p.put('sco', 'red', 4, 4, 10, 3).put('sco', 'red', 6, 4, 10, 2).put('sco', 'red', 4, 6, 10, 0).put('sco', 'red', 6, 6, 10, 1);
  return p.done();
}

/** 11. Toy shop: blue walls, a big shop window and door, a striped awning, a yellow sign band, toys on the roof. */
function toyShop(): Blueprint {
  const p = P();
  const door = (x: number, z: number) => z === 8 && x >= 7 && x <= 8;
  p.ring(2, 3, 8, 6, 0, 'blue', door);
  p.ring(2, 3, 8, 6, 1, (x, z) => (z === 8 && x >= 3 && x <= 5 ? 'sky' : 'blue'), door);
  p.ring(2, 3, 8, 6, 2, 'blue');
  p.put('s24', 'red', 2, 9, 2, 1).put('s24', 'white', 6, 9, 2, 1);
  p.ring(2, 3, 8, 6, 3, (x, z) => (z === 8 ? 'yellow' : 'blue'));
  p.fill(2, 3, 8, 6, 4, 'purple');
  p.put('r1', 'red', 3, 4, 5).put('2x2', 'green', 6, 5, 5).put('1x1', 'yellow', 6, 5, 6).put('r1', 'orange', 8, 7, 5);
  return p.done();
}

/** 12. Fire station: red walls, a white-framed garage door, a flat roof, a lookout tower with a bell. */
function fireStation(): Blueprint {
  const p = P();
  const garage = (x: number, z: number) => z === 8 && x >= 3 && x <= 6;
  p.ring(1, 3, 10, 6, 0, 'red', garage);
  p.ring(1, 3, 10, 6, 1, (x, z) => (z === 8 && x === 8 ? 'sky' : 'red'), garage);
  p.ring(1, 3, 10, 6, 2, (x, z) => (z === 8 && x >= 2 && x <= 7 ? 'white' : 'red'));
  p.fill(1, 3, 10, 6, 3, 'slate');
  for (let l = 4; l <= 6; l++) p.put('2x2', l === 5 ? 'white' : 'red', 8, 3, l);
  p.put('s22', 'red', 8, 3, 7, 0).put('r1', 'yellow', 10, 3, 4);
  p.put('r1', 'blue', 2, 4, 4).put('r1', 'blue', 5, 4, 4);
  return p.done();
}

/** 13. Windmill: a cream tower on a green base, a red pointed cap, four white sails in a cross. */
function windmill(): Blueprint {
  const p = P();
  p.ring(3, 3, 6, 6, 0, 'green');
  const door = (x: number, z: number) => z === 7 && x === 5;
  for (let l = 1; l <= 6; l++) p.ring(4, 4, 4, 4, l, 'cream', l <= 2 ? door : () => false);
  p.put('sco', 'red', 4, 4, 7, 3).put('sco', 'red', 6, 4, 7, 2).put('sco', 'red', 4, 6, 7, 0).put('sco', 'red', 6, 6, 7, 1);
  // the sails: a cross in front of the tower, the hub in the middle
  for (const l of [1, 2, 3, 5, 6, 7]) p.put('1x1', l === 1 || l === 7 ? 'red' : 'white', 6, 8, l);
  p.put('1x2', 'red', 2, 8, 4).put('1x2', 'white', 4, 8, 4).put('r1', 'brown', 6, 8, 4).put('1x2', 'white', 7, 8, 4).put('1x2', 'red', 9, 8, 4);
  return p.done();
}

/** 14. Bridge: two pillars over the water, an arch between them, a deck, railings with lamps. */
function bridge(): Blueprint {
  const p = P();
  p.put('2x6', 'blue', 3, 4, 0).put('2x6', 'blue', 3, 6, 0);
  for (let l = 0; l <= 3; l++) { p.put('2x4', 'grey', 1, 4, l, 1); p.put('2x4', 'grey', 9, 4, l, 1); }
  p.put('si22', 'grey', 3, 4, 3, 2).put('si22', 'grey', 3, 6, 3, 2).put('si22', 'grey', 7, 4, 3, 0).put('si22', 'grey', 7, 6, 3, 0);
  p.fill(0, 4, 12, 4, 4, 'tan');
  for (const z of [4, 7]) {
    for (const x of [0, 4, 7, 11]) p.put('1x1', 'brown', x, z, 5);
    p.run(0, z, 12, 6, 'brown', false, [4]);
  }
  for (const [x, z] of [[0, 4], [11, 4], [0, 7], [11, 7]] as [number, number][]) p.put('r1', 'yellow', x, z, 7);
  return p.done();
}

/** 15. Castle: grey walls with a gate, crenels, four corner towers with red caps, the keep and its flag. */
function castle(): Blueprint {
  const p = P();
  const gate = (x: number, z: number) => z === 10 && x >= 5 && x <= 6;
  p.ring(1, 1, 10, 10, 0, 'grey', gate);
  p.ring(1, 1, 10, 10, 1, (x, z) => (z === 10 && x >= 4 && x <= 7 ? 'slate' : 'grey'));
  for (let l = 2; l <= 4; l++) for (const [x, z] of [[1, 1], [9, 1], [1, 9], [9, 9]] as [number, number][]) p.put('2x2', l === 4 ? 'lilac' : 'grey', x, z, l);
  for (const [x, z, r] of [[1, 1, 3], [9, 1, 2], [1, 9, 0], [9, 9, 1]] as [number, number, number][]) p.put('sco', 'red', x, z, 5, r);
  for (const x of [4, 7]) { p.put('1x1', 'grey', x, 1, 2); p.put('1x1', 'grey', x, 10, 2); }
  for (const z of [4, 7]) { p.put('1x1', 'grey', 1, z, 2); p.put('1x1', 'grey', 10, z, 2); }
  for (let l = 0; l <= 3; l++) p.put('2x2', l === 3 ? 'lilac' : 'slate', 5, 5, l);
  p.put('1x1', 'white', 5, 5, 4).put('1x1', 'white', 5, 5, 5).put('1x2', 'red', 5, 5, 6);
  p.put('r1', 'yellow', 3, 3, 0).put('r1', 'yellow', 8, 8, 0);
  return p.done();
}

// ------------------------------------------------------------------ the levels

// island coordinates in world units: the hopper at the centre, the plots on the four arms
const ISL = 6.6;

const garden = (n: number): Hazard[] => {
  if (n <= 2) return [];
  const h: Hazard[] = [{ k: 'puddle', x: -3.3, z: 3.2, r: 0.85 }, { k: 'puddle', x: 3.1, z: -3.3, r: 0.75 }];
  if (n >= 4) h.push({ k: 'sprinkler', x: 3.6, z: 3.6, len: 2.2, speed: 0.9, a0: 0 });
  if (n >= 5) h.push({ k: 'sprinkler', x: -3.6, z: -3.6, len: 2.2, speed: -0.8, a0: 2 }, { k: 'puddle', x: -3.0, z: -1.9, r: 0.6 });
  return h;
};
const beach = (n: number): Hazard[] => {
  const h: Hazard[] = [{ k: 'ball', x: -2.6, z: 2.4, vx: 1.6, vz: 1.1 }];
  if (n >= 8) h.push({ k: 'ball', x: 2.6, z: -2.4, vx: -1.3, vz: 1.5 });
  if (n >= 10) h.push({ k: 'ball', x: 2.4, z: 2.6, vx: -1.7, vz: -1.0 });
  return h;
};
const toy = (n: number): Hazard[] => {
  const h: Hazard[] = [{ k: 'car', x: 0, z: 0, rx: 2.15, rz: 2.15, speed: 0.75, a0: 0 }];
  if (n >= 12) h.push({ k: 'belt', x: -4.4, z: 3.2, w: 2.2, d: 0.9, dx: 1.3, dz: 0 });
  if (n >= 13) h.push({ k: 'belt', x: 4.4, z: -3.2, w: 2.2, d: 0.9, dx: -1.3, dz: 0 });
  if (n >= 14) h.push({ k: 'car', x: 0, z: 0, rx: 2.6, rz: 2.6, speed: -0.6, a0: Math.PI });
  if (n >= 15) h.push({ k: 'belt', x: -3.2, z: -4.4, w: 0.9, d: 2.2, dx: 0, dz: 1.3 });
  return h;
};

const BUILDS = [bench, flowerBed, doghouse, appleTree, cottage, sandcastle, beachHut, lifeguardTower, sailboat, lighthouse, toyShop, fireStation, windmill, bridge, castle];
const RIVALS = [1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3];
/** Par and gold in seconds (balance.ts measures a good player). */
const PARS: [number, number][] = [
  [28, 22], [42, 32], [54, 41], [58, 45], [74, 57],
  [68, 52], [75, 57], [73, 56], [75, 57], [99, 76],
  [91, 70], [90, 69], [98, 75], [77, 59], [114, 88],
];
const LEARN: Record<number, string> = { 1: 'goal', 2: 'dash', 3: 'puddle', 4: 'sprinkler', 6: 'ball', 11: 'car', 12: 'belt' };

export const LEVELS: LevelDef[] = BUILDS.map((f, i) => {
  const n = i + 1;
  const world: World = n <= 5 ? 'garden' : n <= 10 ? 'beach' : 'toy';
  const bp = f();
  const rivals = RIVALS[i];
  return {
    n, world, bp, rivals,
    spawn: 1.25 / (rivals + 1) + 0.06,
    hazards: world === 'garden' ? garden(n) : world === 'beach' ? beach(n) : toy(n),
    par: PARS[i][0], gold: PARS[i][1],
    learn: LEARN[n],
  };
});
export const LEVEL_COUNT = LEVELS.length;
export const worldOf = (n: number): World => LEVELS[n - 1].world;
export const ISLAND_HALF = ISL;

/** The distinct brick types of a blueprint with their counts. */
export function bpTypes(bp: Blueprint): Map<BrickType, number> {
  const m = new Map<BrickType, number>();
  for (const b of bp.bricks) { const t = typeOf(b.s, b.c); m.set(t, (m.get(t) ?? 0) + 1); }
  return m;
}
