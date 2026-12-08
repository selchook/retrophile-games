import Phaser from 'phaser';
import { isLandscape } from '@core';

// The maze, shared by the Play scene and the menu's attract-mode demo (demo.ts): the layout, the
// layout on screen (the same 19 x 21 tiles in either shape: 36 px tiles in portrait, 30 px in
// landscape), the textures, the walls' drawing, the muncher's drawing, the grid movement and the
// ghosts' targets. Speeds are in tiles per second, so the tile size never changes the difficulty.

// '#' wall, 'X' void (wall, not drawn), '.' dot, 'o' power pellet, ' ' empty,
// '-' ghost-house door, 'B'/'P'/'I'/'C' ghost starts, 'M' muncher start, 'F' fruit spot.
export const MAZE = [
  '###################',
  '#........#........#',
  '#o##.###.#.###.##o#',
  '#.................#',
  '#.##.#.#####.#.##.#',
  '#....#...#...#....#',
  '####.### # ###.####',
  'XXX#.#   B   #.#XXX',
  '####.# ##-## #.####',
  '    .  #PIC#  .    ',
  '####.# ##### #.####',
  'XXX#.#   F   #.#XXX',
  '####.# ##### #.####',
  '#........#........#',
  '#.##.###.#.###.##.#',
  '#o.#.....M.....#.o#',
  '##.#.#.#####.#.#.##',
  '#....#...#...#....#',
  '#.######.#.######.#',
  '#.................#',
  '###################',
];
export const COLS = 19, ROWS = 21;
export const TUNNEL_ROW = 9;
export const DOOR = { x: 9, y: 8 }, OUTSIDE = { x: 9, y: 7 }, HOUSE_Y = 9;
export const FRUIT_CELL = { x: 9, y: 11 };
export const FRUITS = [897, 898, 994, 801, 802, 897, 898, 994];
export const GHOST_COLORS = [0xff3b3b, 0xff8ad8, 0x3ee6ff, 0xffa53b];
export const SCATTER = [{ x: 17, y: -2 }, { x: 1, y: -2 }, { x: 18, y: 22 }, { x: 0, y: 22 }];

export type Dir = { x: number; y: number };
export const DIRS: Dir[] = [{ x: 0, y: -1 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 0 }]; // classic tie order: up, left, down, right
export const NONE: Dir = { x: 0, y: 0 };
export interface Mover { x: number; y: number; dx: number; dy: number }

// ------------------------------------------------------------------ layout on screen

/** Tile size and the maze's top-left corner (set once by `setLayout`, read through these bindings). */
export let CELL = 36, OX = (720 - COLS * 36) / 2, OY = 92;

/**
 * Portrait: 36 px tiles under the HUD row, room below for the touch hint and the level fruit.
 * Landscape: 30 px tiles centred between the side panels.
 */
export function setLayout(): void {
  if (isLandscape()) { CELL = 30; OX = (1280 - COLS * 30) / 2; OY = 80; }
  else { CELL = 36; OX = (720 - COLS * 36) / 2; OY = 92; }
}

/** Screen centre of a tile column / row. */
export const cx = (x: number): number => OX + (x + 0.5) * CELL;
export const cy = (y: number): number => OY + (y + 0.5) * CELL;
/** Sizes drawn for 36 px tiles, scaled to the tile size. */
export const px = (v: number): number => (v * CELL) / 36;

// ------------------------------------------------------------------ textures and drawing

/** Procedural ghost / eye textures (shared with the menu). */
export function makeTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('mm-ghost0')) return;
  for (let f = 0; f < 2; f++) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xffffff).fillCircle(16, 15, 14).fillRect(2, 15, 28, 11);
    const off = f ? 3.5 : 0;
    for (let i = 0; i < 4; i++) {
      const x0 = 2 + i * 7 - off;
      g.fillTriangle(Math.max(2, x0), 25, Math.min(30, x0 + 7), 25, Phaser.Math.Clamp(x0 + 3.5, 2, 30), 31);
    }
    if (f) g.fillTriangle(26.5, 25, 30, 25, 30, 31);
    g.generateTexture(`mm-ghost${f}`, 32, 32);
    g.destroy();
  }
  DIRS.forEach((d, i) => {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    for (const ex of [10, 22]) {
      g.fillStyle(0xffffff).fillEllipse(ex + d.x * 1.5, 13 + d.y * 1.5, 9, 11);
      g.fillStyle(0x1d3cff).fillCircle(ex + d.x * 3.5, 13 + d.y * 3.5, 2.8);
    }
    g.generateTexture(`mm-eyes${i}`, 32, 32);
    g.destroy();
  });
  for (const [key, col] of [['mm-scared', 0xffd0a0], ['mm-scared2', 0xff3b3b]] as const) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(col).fillRect(9, 10, 5, 5).fillRect(18, 10, 5, 5);
    g.lineStyle(2, col);
    g.beginPath(); g.moveTo(6, 22);
    for (let i = 1; i <= 8; i++) g.lineTo(6 + i * 2.5, i % 2 ? 19 : 22);
    g.strokePath();
    g.generateTexture(key, 32, 32);
    g.destroy();
  }
}

function isWallCh(c: number, r: number): boolean {
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;
  return MAZE[r][c] === '#';
}

/** The black floor under the maze. */
export function drawFloor(scene: Phaser.Scene, depth = 0): Phaser.GameObjects.Rectangle {
  return scene.add.rectangle(OX - 6, OY - 6, COLS * CELL + 12, ROWS * CELL + 12, 0x000000).setOrigin(0).setDepth(depth);
}

/** The walls: an outer band and an inner fill (blue on navy; the cleared maze flashes white). */
export function drawWalls(g: Phaser.GameObjects.Graphics, outer: number, inner: number): void {
  g.clear();
  const layer = (inset: number, color: number) => {
    g.fillStyle(color);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (!isWallCh(c, r)) continue;
      const x = OX + c * CELL, y = OY + r * CELL;
      const L = isWallCh(c - 1, r) ? 0 : inset, R = isWallCh(c + 1, r) ? 0 : inset;
      const U = isWallCh(c, r - 1) ? 0 : inset, D = isWallCh(c, r + 1) ? 0 : inset;
      g.fillRect(x + L, y + U, CELL - L - R, CELL - U - D);
      // fill inner corners so diagonal joins look solid
      if (!L && !U && !isWallCh(c - 1, r - 1)) g.fillRect(x, y, inset, inset);
    }
  };
  layer(px(6), outer);
  layer(px(10), inner);
  // ghost-house door
  g.fillStyle(0xff8ad8).fillRect(OX + DOOR.x * CELL + 2, OY + DOOR.y * CELL + CELL / 2 - px(3), CELL - 4, px(6));
}

/** The dots and power pellets of a fresh maze, keyed "col,row". */
export function makeDots(scene: Phaser.Scene, depth: number): { dots: Map<string, Phaser.GameObjects.Arc>; pellets: Map<string, Phaser.GameObjects.Arc> } {
  const dots = new Map<string, Phaser.GameObjects.Arc>(), pellets = new Map<string, Phaser.GameObjects.Arc>();
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const ch = MAZE[r][c];
    if (ch === '.') dots.set(`${c},${r}`, scene.add.circle(cx(c), cy(r), px(4), 0xffe0b0).setDepth(depth));
    else if (ch === 'o') {
      const p = scene.add.circle(cx(c), cy(r), px(11), 0xffe0b0).setDepth(depth);
      scene.tweens.add({ targets: p, scale: 0.6, duration: 260, yoyo: true, repeat: -1 });
      pellets.set(`${c},${r}`, p);
    }
  }
  return { dots, pellets };
}

/** The muncher at tile (x, y), mouth `open` (radians) facing `facing`. */
export function drawMuncher(g: Phaser.GameObjects.Graphics, x: number, y: number, facing: Dir, open: number): void {
  const ang = Math.atan2(facing.y, facing.x);
  g.fillStyle(0xffd23f).slice(cx(x), cy(y), CELL * 0.48, ang + open, ang - open + Math.PI * 2, false).fillPath();
}

/** Index of a mover's direction in DIRS (down when standing). */
export function dirIndex(m: Mover): number {
  const i = DIRS.findIndex((d) => d.x === m.dx && d.y === m.dy);
  return i < 0 ? 2 : i;
}

// ------------------------------------------------------------------ grid movement

/** Whether a mover may enter tile (c, r); the tunnel row wraps; the door only with `door`. */
export function isOpen(c: number, r: number, door = false): boolean {
  if (r < 0 || r >= ROWS) return false;
  if (r === TUNNEL_ROW) c = (c + COLS) % COLS;
  if (c < 0 || c >= COLS) return false;
  const ch = MAZE[r][c];
  if (ch === '#' || ch === 'X') return false;
  if (ch === '-') return door;
  return true;
}

/** Moves along the grid; `choose` runs at every tile centre to pick the next direction. */
export function stepMover(m: Mover, dist: number, choose: (m: Mover) => void, door = false): void {
  for (let guard = 0; guard < 12 && dist > 1e-6; guard++) {
    const atCentre = m.x === Math.round(m.x) && m.y === Math.round(m.y);
    if (atCentre && (!(m.dx || m.dy) || !isOpen(m.x + m.dx, m.y + m.dy, door))) {
      choose(m);
      if (!(m.dx || m.dy) || !isOpen(m.x + m.dx, m.y + m.dy, door)) { m.dx = 0; m.dy = 0; return; }
    }
    let d: number;
    if (m.dx) {
      const nx = m.dx > 0 ? Math.floor(m.x) + 1 : Math.ceil(m.x) - 1;
      d = Math.abs(nx - m.x);
      if (dist < d) { m.x += m.dx * dist; return; }
      m.x = nx;
    } else {
      const ny = m.dy > 0 ? Math.floor(m.y) + 1 : Math.ceil(m.y) - 1;
      d = Math.abs(ny - m.y);
      if (dist < d) { m.y += m.dy * dist; return; }
      m.y = ny;
    }
    dist -= d;
    if (m.x < 0) m.x += COLS;
    if (m.x >= COLS) m.x -= COLS;
    choose(m);
    if (!(m.dx || m.dy)) return;
  }
}

/**
 * A ghost's target tile: home outside the door when eaten, its scatter corner in a scatter phase
 * (the red one keeps chasing near the end of the dots), else its own chase rule: red the muncher,
 * pink four tiles ahead of it, cyan the mirror of red through two tiles ahead, orange the muncher
 * when far and its corner when near.
 */
export function ghostTarget(id: number, eaten: boolean, gx: number, gy: number, me: Mover, facing: Dir, red: Mover, scatter: boolean, dotsLeft: number): Dir {
  if (eaten) return OUTSIDE;
  if (scatter && !(id === 0 && dotsLeft < 20)) return SCATTER[id];
  const p = { x: Math.round(me.x), y: Math.round(me.y) };
  const f = facing;
  switch (id) {
    case 0: return p;
    case 1: return { x: p.x + f.x * 4, y: p.y + f.y * 4 };
    case 2: {
      const ax = p.x + f.x * 2, ay = p.y + f.y * 2;
      return { x: ax * 2 - Math.round(red.x), y: ay * 2 - Math.round(red.y) };
    }
    default:
      return Math.hypot(gx - p.x, gy - p.y) > 6 ? p : SCATTER[3];
  }
}

/** The ghosts' choice at a tile centre: no turning back; the open direction nearest the target. */
export function towards(g: Mover, tg: Dir): Dir | null {
  const opts = DIRS.filter((d) => !(d.x === -g.dx && d.y === -g.dy && (g.dx || g.dy)) && isOpen(g.x + d.x, g.y + d.y));
  if (!opts.length) return null;
  let pick = opts[0], best = Infinity;
  for (const d of opts) {
    const dd = (g.x + d.x - tg.x) ** 2 + (g.y + d.y - tg.y) ** 2;
    if (dd < best - 1e-9) { best = dd; pick = d; }
  }
  return pick;
}
