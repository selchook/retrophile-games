// Clover Farm: the farm's own small props as merged vertex-colour geometries (one mesh each): the
// decor the shop sells, the production buildings (farm-building models with their walls painted
// in the building's colour), the fruit trees, the "for sale" sign, troughs and lot pegs. Built once
// per kind and cached for the session; the view and the shop's pictures share them.
import { THREE } from '@core/three';
import { partGeometry, repaint, colorBox, colorCyl, colorBall, colored, placed, join } from './kit';
import { BUILDINGS, type BuildingKind, type DecorKind, type TreeId } from './defs';

const cache = new Map<string, THREE.BufferGeometry>();
function cached(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = cache.get(key);
  if (!g) { g = make(); g.computeBoundingBox(); g.computeBoundingSphere(); cache.set(key, g); }
  return g;
}

const WOOD = 0x8a5a30, WOOD_D = 0x6a4024, WOOD_L = 0xb07a44, STONE = 0xb8b4aa, STONE_D = 0x8e8a80, GOLD = 0xe8b83a;

/** The widest a building may stand on its 7 m lot. */
const LOT_FIT = 6.3;

/** A production building's model, its walls painted, scaled to its lot; standing on y = 0, facing south. */
export function buildingGeometry(kind: BuildingKind): THREE.BufferGeometry {
  return cached('b:' + kind, () => {
    const d = BUILDINGS[kind];
    const src = partGeometry('fb:' + d.model);
    const g = d.paint !== null ? repaint(src, d.paint) : src.clone();
    const b = src.boundingBox!;
    const s = Math.min(1, LOT_FIT / Math.max(b.max.x - b.min.x, b.max.z - b.min.z));
    g.scale(s, s, s);
    return g;
  });
}

/** The scale a building's model is drawn at (its sails use it too). */
export function buildingScale(kind: BuildingKind): number {
  const b = partGeometry('fb:' + BUILDINGS[kind].model).boundingBox!;
  return Math.min(1, LOT_FIT / Math.max(b.max.x - b.min.x, b.max.z - b.min.z));
}

/** Whether a building has sails that turn while it works. */
export const hasSails = (kind: BuildingKind): boolean => BUILDINGS[kind].model === 'Windmill' || BUILDINGS[kind].model === 'TowerWindmill';

/** A four-leaf clover of stone leaves on a stem (the statue's figure). */
function cloverFigure(y: number, r: number, color: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    const leaf = new THREE.IcosahedronGeometry(r, 1);
    leaf.scale(1, 1, 0.34);
    out.push(colored(leaf, color, Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82, 0));
  }
  out.push(colorBall(r * 0.32, color, 0, y, 0.12));
  const stem = new THREE.CylinderGeometry(r * 0.12, r * 0.16, y, 6);
  out.push(colored(stem, color, 0, y / 2, 0, 0, 0, 0.12));
  return out;
}

/** A decor piece on its spot: centred on x/z, standing on y = 0. */
export function decorGeometry(kind: DecorKind): THREE.BufferGeometry {
  return cached('d:' + kind, () => {
    const p: THREE.BufferGeometry[] = [];
    switch (kind) {
      case 'flowerBed': {
        p.push(colorBox(2.2, 0.3, 1.2, WOOD, 0, 0.15, 0), colorBox(2.0, 0.06, 1.0, 0x5a3a22, 0, 0.31, 0));
        const fl = ['nk:flower_reda', 'nk:flower_yellowa', 'nk:flower_purplea', 'nk:flower_redb', 'nk:flower_yellowb'];
        let k = 0;
        for (const x of [-0.7, -0.25, 0.2, 0.65]) for (const z of [-0.22, 0.24]) p.push(placed(fl[k++ % fl.length], x + (z > 0 ? 0.12 : 0), 0.32, z, k * 1.3, 2.4));
        break;
      }
      case 'flowerPots':
        p.push(placed('nk:pot_large', -0.4, 0, 0, 0, 2.6), placed('nk:pot_small', 0.55, 0, 0.25, 0.4, 2.6));
        p.push(placed('nk:flower_purplea', -0.4, 0.62, 0, 0, 2.6), placed('nk:flower_yellowa', 0.55, 0.42, 0.25, 1, 2.4));
        break;
      case 'bench':
        p.push(colorBox(2.0, 0.1, 0.6, WOOD_L, 0, 0.5, 0), colorBox(2.0, 0.5, 0.08, WOOD_L, 0, 0.85, -0.3));
        for (const x of [-0.85, 0.85]) p.push(colorBox(0.12, 0.5, 0.56, 0x3a3a3a, x, 0.25, 0), colorBox(0.1, 0.9, 0.1, 0x3a3a3a, x, 0.65, -0.32));
        break;
      case 'hayBales':
        for (const [x, z, y, r] of [[-0.6, 0, 0, 0.2], [0.6, 0.1, 0, -0.1], [0, 0.05, 0.6, 0.05]] as const) {
          p.push(colored(new THREE.BoxGeometry(1.1, 0.6, 0.75), 0xe2bf55, x, 0.3 + y, z, r));
          p.push(colored(new THREE.BoxGeometry(1.12, 0.08, 0.77), 0xb08a32, x, 0.18 + y, z, r));
        }
        break;
      case 'logPile':
        p.push(placed('nk:log_stacklarge', 0, 0, 0, 0, 2.4));
        break;
      case 'lantern':
        p.push(colorBox(0.5, 0.12, 0.5, 0x3a3a3a, 0, 0.06, 0), colorCyl(0.07, 0.09, 2.2, 0x2e2e2e, 0, 1.1, 0));
        p.push(colorBox(0.4, 0.46, 0.4, 0xffe08a, 0, 2.4, 0), colorBox(0.5, 0.08, 0.5, 0x2e2e2e, 0, 2.66, 0), colorBox(0.46, 0.06, 0.46, 0x2e2e2e, 0, 2.16, 0));
        p.push(colored(new THREE.ConeGeometry(0.34, 0.3, 4), 0x2e2e2e, 0, 2.84, 0, Math.PI / 4));
        break;
      case 'scarecrow':
        p.push(colorCyl(0.06, 0.07, 2.4, WOOD_D, 0, 1.2, 0), colorBox(1.6, 0.1, 0.1, WOOD_D, 0, 1.75, 0));
        p.push(colorBox(0.7, 0.8, 0.36, 0x4a78c8, 0, 1.55, 0), colorBox(1.5, 0.22, 0.3, 0x4a78c8, 0, 1.78, 0));
        p.push(colorBox(0.6, 0.2, 0.38, 0xc8402e, 0, 1.2, 0));
        p.push(colorBall(0.3, 0xe8c890, 0, 2.3, 0), colorCyl(0.5, 0.5, 0.05, 0xd8b04a, 0, 2.5, 0), colorCyl(0.2, 0.28, 0.3, 0xd8b04a, 0, 2.66, 0));
        for (const s of [-1, 1]) p.push(colored(new THREE.ConeGeometry(0.08, 0.3, 5), 0xe6c35a, s * 0.86, 1.72, 0, 0, 0, s * Math.PI / 2));
        break;
      case 'birdhouse':
        p.push(colorCyl(0.06, 0.07, 2.0, WOOD_D, 0, 1.0, 0), colorBox(0.6, 0.6, 0.55, 0xd94a3a, 0, 2.2, 0));
        p.push(colored(new THREE.ConeGeometry(0.56, 0.4, 4), 0x5a3a2a, 0, 2.7, 0, Math.PI / 4), colorCyl(0.1, 0.1, 0.04, 0x1a1a1a, 0, 2.25, 0.29));
        break;
      case 'pumpkinPile':
        p.push(placed('crop_pumpkin', -0.5, 0, 0, 0.3, 3.2), placed('crop_pumpkin', 0.55, 0, 0.2, 1.2, 2.6), placed('crop_pumpkin', 0.05, 0, -0.5, 2.1, 2.4));
        p.push(colored(new THREE.BoxGeometry(1.0, 0.5, 0.7), 0xe2bf55, 0.2, 0.25, 0.75, 0.2));
        break;
      case 'fountain': {
        const ring = new THREE.CylinderGeometry(1.4, 1.5, 0.5, 18);
        p.push(colored(ring, STONE, 0, 0.25, 0), colored(new THREE.CylinderGeometry(1.15, 1.15, 0.06, 18), 0x5ab0e0, 0, 0.46, 0));
        p.push(colorCyl(0.22, 0.3, 1.2, STONE_D, 0, 0.9, 0), colorCyl(0.6, 0.3, 0.2, STONE, 0, 1.55, 0), colorCyl(0.5, 0.5, 0.05, 0x7ac8f0, 0, 1.66, 0));
        p.push(colorCyl(0.1, 0.14, 0.5, STONE_D, 0, 1.9, 0), colorBall(0.16, 0x9adcff, 0, 2.2, 0));
        break;
      }
      case 'statue':
        p.push(colorBox(1.6, 0.4, 1.6, STONE_D, 0, 0.2, 0), colorBox(1.2, 1.0, 1.2, STONE, 0, 0.9, 0), colorBox(1.4, 0.16, 1.4, STONE_D, 0, 1.48, 0));
        p.push(colorBox(0.9, 0.18, 0.04, GOLD, 0, 0.95, 0.61));
        for (const g of cloverFigure(1.0, 0.5, 0x6fbf58)) { g.translate(0, 1.56, 0); p.push(g); }
        break;
    }
    return join(p);
  });
}

/** How tall a decor piece stands (bubbles and prompts float over it). */
export function decorHeight(kind: DecorKind): number { return decorGeometry(kind).boundingBox!.max.y; }

/** The fruit tree models: a young sapling grows to this tree. */
export const TREE_MODEL: Record<TreeId, string> = { apple: 'nt:CommonTree_4', orange: 'nt:CommonTree_5' };
export const TREE_SCALE = 1.35;
export const FRUIT_COLOR: Record<TreeId, number> = { apple: 0xe0302a, orange: 0xff9a1c };

/** Spots on a grown tree's crown where its fruit hang (tree space, before TREE_SCALE). */
export function fruitSpots(kind: TreeId): THREE.Vector3[] {
  const b = partGeometry(TREE_MODEL[kind]).boundingBox!;
  const cy = b.min.y + (b.max.y - b.min.y) * 0.62, rx = (b.max.x - b.min.x) * 0.42, rz = (b.max.z - b.min.z) * 0.42, ry = (b.max.y - b.min.y) * 0.22;
  const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
  const out: THREE.Vector3[] = [];
  for (let k = 0; k < 7; k++) {
    const a = -Math.PI / 2 + (k / 7) * Math.PI * 2 + 0.4;
    const up = ((k * 37) % 10) / 10 - 0.45;
    out.push(new THREE.Vector3(cx + Math.cos(a) * rx, cy + up * ry, cz + Math.sin(a) * rz + 0.08));
  }
  return out;
}

/** The "for sale" sign at the edge of land the farm can buy. */
export function saleSignGeometry(): THREE.BufferGeometry {
  return cached('sale', () => join([
    colorCyl(0.07, 0.08, 1.7, WOOD_D, -0.55, 0.85, 0), colorCyl(0.07, 0.08, 1.7, WOOD_D, 0.55, 0.85, 0),
    colorBox(1.5, 0.75, 0.08, 0xfff4dc, 0, 1.35, 0.04), colorBox(1.62, 0.1, 0.12, 0xc8402e, 0, 1.76, 0.04), colorBox(1.62, 0.1, 0.12, 0xc8402e, 0, 0.94, 0.04),
    colorBox(0.5, 0.18, 0.03, 0x4f9a3a, -0.25, 1.42, 0.1), colorBox(0.3, 0.18, 0.03, 0xffc531, 0.35, 1.42, 0.1), colorBox(0.9, 0.07, 0.03, 0x8a6a40, 0, 1.2, 0.1),
  ]));
}

/** A wooden feed trough, 2 m long along z, its inside 0.66 m wide (the fill is a mesh of its own). */
export function troughGeometry(): THREE.BufferGeometry {
  return cached('trough', () => join([
    colorBox(0.9, 0.12, 2.0, 0x7a4f2a, 0, 0.06, 0), colorBox(0.1, 0.5, 2.0, WOOD, -0.4, 0.25, 0), colorBox(0.1, 0.5, 2.0, WOOD, 0.4, 0.25, 0),
    colorBox(0.9, 0.5, 0.1, WOOD, 0, 0.25, -1.0), colorBox(0.9, 0.5, 0.1, WOOD, 0, 0.25, 1.0),
  ]));
}

/** The corner pegs with ribbons that mark an empty building lot. */
export function lotPegsGeometry(half: number): THREE.BufferGeometry {
  return cached('pegs:' + half, () => {
    const p: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      p.push(colorBox(0.12, 0.8, 0.12, WOOD_L, sx * half, 0.4, sz * half), colorBox(0.14, 0.14, 0.14, 0xffc531, sx * half, 0.84, sz * half));
      p.push(colorBox(0.5, 0.05, 0.05, 0xffc531, sx * (half - 0.25), 0.7, sz * half), colorBox(0.05, 0.05, 0.5, 0xffc531, sx * half, 0.7, sz * (half - 0.25)));
    }
    return join(p);
  });
}

/** The empty spot where a tree can be planted: a ring of dug earth with a stake. */
export function treeSpotGeometry(): THREE.BufferGeometry {
  return cached('treeSpot', () => join([
    colored(new THREE.CylinderGeometry(0.9, 1.0, 0.1, 12), 0x6a4426, 0, 0.05, 0),
    colorCyl(0.04, 0.05, 1.0, WOOD_L, 0.2, 0.5, 0.1), colorBall(0.14, 0x6fbf3a, 0.05, 0.3, 0.05, 1.4),
  ]));
}

/** The place where decor can go: a small square of paving. */
export function decorSpotGeometry(): THREE.BufferGeometry {
  return cached('decorSpot', () => join([colorBox(1.5, 0.05, 1.5, 0xcab894, 0, 0.025, 0), colorBox(1.2, 0.06, 1.2, 0xd8c8a4, 0, 0.03, 0)]));
}

/**
 * A duck afloat, about 0.6 m long: its waterline at y = 0, facing +z. `mallard`: a brown drake
 * with a green head; otherwise a white farm duck.
 */
export function duckGeometry(mallard: boolean): THREE.BufferGeometry {
  return cached('duck:' + mallard, () => {
    const body = mallard ? 0x9a7a5a : 0xf6f2e8, wing = mallard ? 0x6e5440 : 0xe2dccd;
    const head = mallard ? 0x2f7a3e : 0xfbf8f0, bill = 0xf2a12e;
    const egg = (r: number, c: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0) => {
      const g = new THREE.IcosahedronGeometry(r, 1);
      g.scale(sx, sy, sz);
      return colored(g, c, x, y, z, 0, rx);
    };
    const parts = [
      egg(0.2, body, 0, 0.06, 0, 0.82, 0.6, 1.3),
      egg(0.14, wing, -0.13, 0.1, -0.03, 0.35, 0.45, 1.25, -0.12),
      egg(0.14, wing, 0.13, 0.1, -0.03, 0.35, 0.45, 1.25, -0.12),
      // the tail, tipped up
      egg(0.09, wing, 0, 0.14, -0.27, 0.8, 0.45, 1.2, 0.55),
      // the neck and the head
      egg(0.08, mallard ? 0xf4f0e4 : body, 0, 0.18, 0.17, 0.9, 1.2, 0.9),
      egg(0.105, head, 0, 0.3, 0.2, 0.92, 1, 1.05),
      // the bill
      egg(0.06, bill, 0, 0.28, 0.32, 0.85, 0.38, 1.45),
    ];
    // the eyes
    for (const s of [-1, 1]) parts.push(colorBox(0.025, 0.03, 0.025, 0x1a1a1a, s * 0.085, 0.32, 0.26));
    return join(parts);
  });
}
