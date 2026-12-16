// Alien Invaders' own pixel art, drawn by the menu theme (theme.ts), the cabinet beside the field
// (sides.ts) and the playfield's shield cells (field.ts). Every design here is the game's own:
// - the WATCHER, a round one-eyed drone with side fins and three thruster jets; its pupil darts
//   from side to side and its fins flick up and down;
// - the MOTH, a faceted crystal body whose wings beat (up, then folded down);
// - the BOUNTY SHIP, a ringed orb with a lit core, tilted as it flies;
// - the SHIELD, a hexagonal energy cell with a bright rim and a lattice of lit facets inside.
// Rows of 'k' (body colour) and 'e' (eye / core: light) cells; '.' is empty.

export const WATCHER = [
  ['....kkkkk....', '..kkkkkkkkk..', '.kkkeeeeekkk.', 'kkkeeeeeeekkk', 'k.keee..eek.k', 'k.keee..eek.k', '..kkeeeeekk..', '...kkkkkkk...', '....k.k.k....', '...k..k..k...'],
  ['....kkkkk....', '..kkkkkkkkk..', 'kkkkeeeeekkkk', 'k.keeeeeeek.k', '..ke..eeeek..', '..ke..eeeek..', '..kkeeeeekk..', '...kkkkkkk...', '...k..k..k...', '....k.k.k....'],
];
export const MOTH = [
  ['k....k....k', 'kk..kek..kk', 'kkkkkeekkkk', '.kkkeeekkk.', '..kkkekkk..', '....kkk....', '...k.k.k...', '..k.....k..'],
  ['.....k.....', '....kek....', '...kkeek...', 'kkkkeeekkkk', 'kkkkkekkkkk', 'kk..kkk..kk', '..k..k..k..', '...k...k...'],
];
export const BOUNTY = ['...........kk....', '.......kkkkk.....', '.....kkeeeekk....', '...kkkekkkeek....', '.kkk.kkkkkkk.kk..', 'kk...kkkkkkk..kk.', '.kkkkkkkkkkkkkk..', '.....kk...kk.....'];

/**
 * Draws a pixel sprite with `p` px cells, its top-left at (x, y): 'k' cells in `color`, 'e' cells
 * in `eye` (the body colour when none is given, e.g. for an ink outline pass).
 */
export function sprite(c: CanvasRenderingContext2D, rows: string[], x: number, y: number, p: number, color: string, eye?: string): void {
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = ch === 'e' && eye ? eye : color;
    c.fillRect(x + i * p, y + j * p, p, p);
  }));
}

// ------------------------------------------------------------------ the shield cells

/** The shield's grid: 15 × 10 cells. */
export const SW = 15, SH = 10;
/** Each row's inset from both sides: a long hexagon, pointed left and right, flat on top and below. */
const INSET = [4, 3, 2, 1, 0, 0, 1, 2, 3, 4];

/** A fresh shield's cells (1 = energy). */
export function shieldCells(): Uint8Array {
  const cells = new Uint8Array(SW * SH);
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) cells[y * SW + x] = x >= INSET[y] && x <= SW - 1 - INSET[y] ? 1 : 0;
  return cells;
}

export const SHIELD_RIM = 0xbff6ff, SHIELD_FACET = 0x6fe0ff, SHIELD_BODY = 0x269ce0;

/**
 * A live cell's colour: the rim (any cell with an empty neighbour, so a bite glows along its edge
 * too), a lit facet on a diagonal lattice, or the body.
 */
export function shieldShade(cells: Uint8Array, x: number, y: number): number {
  const at = (i: number, j: number): boolean => i >= 0 && j >= 0 && i < SW && j < SH && cells[j * SW + i] === 1;
  if (!(at(x - 1, y) && at(x + 1, y) && at(x, y - 1) && at(x, y + 1))) return SHIELD_RIM;
  return (x + y * 2) % 4 === 0 || (x - y * 2 + 40) % 4 === 0 ? SHIELD_FACET : SHIELD_BODY;
}

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/**
 * Paints a shield with `p` px cells at (x, y); `bite` takes a chunk out of its upper right, `flat`
 * paints every cell in that one colour (an outline pass).
 */
export function paintShield(c: CanvasRenderingContext2D, x: number, y: number, p: number, bite = false, flat?: string): void {
  const cells = shieldCells();
  if (bite) for (const [i, j] of [[9, 0], [10, 0], [9, 1], [10, 1], [11, 1], [10, 2]]) cells[j * SW + i] = 0;
  for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) {
    if (!cells[j * SW + i]) continue;
    c.fillStyle = flat ?? hex(shieldShade(cells, i, j));
    c.fillRect(x + i * p, y + j * p, p, p);
  }
}
