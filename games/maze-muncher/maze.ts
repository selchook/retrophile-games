import Phaser from 'phaser';
import { isLandscape } from '@core';
import {
  paintGrid, ROBOT, ROBOT_PAL, CREATURES, CREATURE_COLORS, creaturePal, CURL, curlPal, PEBBLE, PEBBLE_PAL,
  CHIP, CHIP_PAL, GLOW, GLOW_PAL, FINDS, FINDS_PAL,
} from './art';

// The mine, shared by the Play scene and the menu's attract-mode demo (demo.ts): the layout, the
// layout on screen (the same 19 x 21 tiles in either shape: 36 px tiles in portrait, 30 px in
// landscape), the textures (art.ts), the rock-and-timber tunnels, the digger robot's and the
// creatures' drawing, the grid movement and the creatures' targets. Speeds are in tiles per second,
// so the tile size never changes the difficulty.

// '#' rock, 'X' bedrock (rock, outside the tunnels), '.' ore chip, 'o' glow crystal, ' ' empty,
// '=' rails (an empty tunnel tile where the creatures crawl; a row with rails at both edges wraps
// round to the other side), '-' den gate, 'B'/'P'/'I'/'C' creature starts, 'M' robot start,
// 'F' bonus find spot.
//
// The mine is no mirror image: it turns on its centre (a half turn maps every tunnel onto another).
// The den is the lift cage on the left, off centre; its twin bottom right is a solid rock pillar with
// the robot's start under it. Three timbered shafts drop through the middle (columns 7, 9, 11),
// crossed by short drifts, with the bonus find where the middle shaft meets the centre drift. Two
// short rail tunnels wrap round on rows 4 and 16.
export const MAZE = [
  '###################',
  '#....o....##......#',
  '#.###.###.##.####.#',
  '#.###.###......##.#',
  '====....###.##.====',
  '####.##.###.##.##.#',
  '####.##.###......o#',
  '#...B.....#.#######',
  '#.##-##.#.#.#######',
  '#.#PIC#.#.#.......#',
  '#.#####..F..#####.#',
  '#.......#.#.#####.#',
  '#######.#.#.#####.#',
  '#######.#.....M...#',
  '#o......###.##.####',
  '#.##.##.###.##.####',
  '====.##.###....====',
  '#.##......###.###.#',
  '#.####.##.###.###.#',
  '#......##....o....#',
  '###################',
];
export const COLS = 19, ROWS = 21;
/** The rows whose rails wrap round from one edge to the other. */
export const TUNNEL_ROWS = [4, 16];
/** The den: its gate, the tile outside it, the row inside and the three creatures' places in it. */
export const DOOR = { x: 4, y: 8 }, OUTSIDE = { x: 4, y: 7 }, HOUSE_Y = 9;
export const HOMES = [4, 3, 4, 5];
/** The robot's start, under the rock pillar opposite the den. */
export const START = { x: 14, y: 13 };
export const FIND_CELL = { x: 9, y: 10 };
export { CREATURE_COLORS };
export const SCATTER = [{ x: 17, y: -2 }, { x: 1, y: -2 }, { x: 18, y: 22 }, { x: 0, y: 22 }];

export type Dir = { x: number; y: number };
export const DIRS: Dir[] = [{ x: 0, y: -1 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 0 }]; // tie order: up, left, down, right
export const NONE: Dir = { x: 0, y: 0 };
export interface Mover { x: number; y: number; dx: number; dy: number }

// ------------------------------------------------------------------ layout on screen

/** Tile size and the maze's top-left corner (set once by `setLayout`, read through these bindings). */
export let CELL = 36, OX = (720 - COLS * 36) / 2, OY = 92;

/**
 * Portrait: 36 px tiles under the HUD row, room below for the touch hint and the level finds.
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

// ------------------------------------------------------------------ textures

/** Texture key for the current tile size (the art is painted at the size it is shown). */
export const tex = (name: string): string => `mm-${name}@${CELL}`;
/** Size of a sprite on screen: a little more than a tile, like the old figures. */
const spriteSize = (): number => Math.round(CELL * 1.1);

function canvasTex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): void {
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, w, h);
  if (!t) return;
  draw(t.getContext());
  t.refresh();
}

function glowGradient(c: CanvasRenderingContext2D, s: number, stops: Array<[number, string]>): void {
  const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  for (const [o, col] of stops) g.addColorStop(o, col);
  c.fillStyle = g; c.fillRect(0, 0, s, s);
}

/** The robot, creatures, curled stones, pebble, ore, glow crystal, finds and the lamp light (shared with the menu). */
export function makeTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists(tex('robot0'))) return;
  const S = spriteSize(), pad = 2, T = S + pad * 2;
  const sprite = (key: string, rows: string[], pal: Record<string, string>) =>
    canvasTex(scene, tex(key), T, T, (c) => paintGrid(c, rows, pad, pad, S, pal));
  ROBOT.forEach((g, i) => sprite(`robot${i}`, g, ROBOT_PAL));
  CREATURES.forEach((frames, id) => {
    frames.forEach((g, f) => sprite(`cr${id}_${f}`, g, creaturePal(CREATURE_COLORS[id])));
    CURL.forEach((g, f) => sprite(`curl${id}_${f}`, g, curlPal(CREATURE_COLORS[id])));
  });
  sprite('pebble', PEBBLE, PEBBLE_PAL);
  FINDS.forEach((g, i) => sprite(`find${i}`, g, FINDS_PAL));
  const cs = Math.round(px(13));
  canvasTex(scene, tex('chip'), cs + 4, cs + 4, (c) => paintGrid(c, CHIP, 2, 2, cs, CHIP_PAL));
  // the glow crystal on its own soft light
  const G = Math.round(CELL * 1.5), gs = Math.round(CELL * 1.0);
  canvasTex(scene, tex('glow'), G, G, (c) => {
    glowGradient(c, G, [[0, 'rgba(160,255,240,0.55)'], [0.45, 'rgba(63,224,200,0.22)'], [1, 'rgba(63,224,200,0)']]);
    paintGrid(c, GLOW, (G - gs) / 2, (G - gs) / 2 + px(2), gs, GLOW_PAL);
  });
  // the robot's head lamp: a warm pool of light (drawn additive)
  const L = Math.round(CELL * 2.4);
  canvasTex(scene, tex('lamp'), L, L, (c) => glowGradient(c, L, [[0, 'rgba(255,226,140,0.9)'], [0.35, 'rgba(255,190,90,0.35)'], [1, 'rgba(255,170,60,0)']]));
}

// ------------------------------------------------------------------ the mine

const isRock = (c: number, r: number): boolean => {
  if (r < 0 || r >= ROWS) return true;
  if (c < 0 || c >= COLS) return !TUNNEL_ROWS.includes(r);
  const ch = MAZE[r][c];
  return ch === '#' || ch === 'X';
};

/** A seeded random stream, so the rock looks the same in play and on the menu. */
function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

const FLOOR = '#1b130d', BEDROCK = '#2b2019', ROCK = [0x5d4a3b, 0x67523f, 0x54443a, 0x6c5848];
const WOOD = '#8f5d2e', WOOD_LIT = '#c98d4e', WOOD_DARK = '#4a2d15';
const rgb = (c: number, k = 0): string => {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))));
  return `rgb(${f((c >> 16) & 255)},${f((c >> 8) & 255)},${f(c & 255)})`;
};

/**
 * Paints the mine: bedrock round it, the rock between the tunnels in blocky stones with ore veins,
 * timber shoring along every tunnel face with posts at the corners, gravel on the tunnel floor,
 * rails through the two wrap-round tunnels and the striped gate of the creatures' den. `lit`: the veins blaze
 * and the timber glows (the flash of a cleared mine).
 */
function paintMine(c: CanvasRenderingContext2D, M: number, lit: boolean): void {
  const W = COLS * CELL + M * 2, H = ROWS * CELL + M * 2, p = Math.max(2, Math.round(CELL / 12));
  const rnd = seeded(7);
  const X = (col: number) => M + col * CELL, Y = (row: number) => M + row * CELL;
  c.fillStyle = BEDROCK; c.fillRect(0, 0, W, H);
  for (let i = 0; i < (W * H) / 180; i++) {
    c.fillStyle = rnd() < 0.5 ? '#231a14' : '#362920';
    c.fillRect(Math.floor(rnd() * W / p) * p, Math.floor(rnd() * H / p) * p, p, p);
  }
  // tunnel floor (the rail tunnels run on into the bedrock)
  const floorCell = (x: number, y: number, w = CELL) => {
    c.fillStyle = FLOOR; c.fillRect(x, y, w, CELL);
    for (let i = 0; i < 3; i++) {
      c.fillStyle = rnd() < 0.5 ? '#271c14' : '#2f2318';
      c.fillRect(x + Math.floor(rnd() * (w / p - 1)) * p, y + Math.floor(rnd() * (CELL / p - 1)) * p, p, p);
    }
  };
  for (let r = 0; r < ROWS; r++) for (let col = 0; col < COLS; col++) if (!isRock(col, r)) floorCell(X(col), Y(r));
  for (const r of TUNNEL_ROWS) { floorCell(0, Y(r), M); floorCell(W - M, Y(r), M); }
  // the rock: one mass of rounded boulders over every rock tile, a few ore veins in it
  const rockTiles: Array<[number, number]> = [];
  const rockPath = new Path2D();
  for (let r = 0; r < ROWS; r++) for (let col = 0; col < COLS; col++) {
    if (MAZE[r][col] !== '#') continue;
    rockTiles.push([X(col), Y(r)]); rockPath.rect(X(col), Y(r), CELL, CELL);
  }
  const blob = (x: number, y: number, w: number, h: number) => {
    c.fillRect(x + p, y, w - p * 2, h); c.fillRect(x, y + p, w, h - p * 2);
  };
  c.save();
  c.clip(rockPath);
  c.fillStyle = rgb(0x463729); c.fillRect(0, 0, W, H);
  for (let i = 0; i < rockTiles.length * 2.2; i++) {
    const [tx, ty] = rockTiles[Math.floor(rnd() * rockTiles.length)];
    const w = Math.round(CELL * (0.45 + rnd() * 0.4)), h = Math.round(w * (0.6 + rnd() * 0.25));
    const x = Math.round(tx + rnd() * CELL - w / 2), y = Math.round(ty + rnd() * CELL - h / 2);
    const base = ROCK[Math.floor(rnd() * ROCK.length)];
    c.fillStyle = rgb(base, -0.45); blob(x - 1, y - 1, w + 2, h + 2);
    c.fillStyle = rgb(base); blob(x, y, w, h);
    c.fillStyle = rgb(base, 0.22); c.fillRect(x + p, y, w - p * 3, p);
    c.fillStyle = rgb(base, -0.22); c.fillRect(x + p * 2, y + h - p, w - p * 3, p);
  }
  c.restore();
  for (const [x, y] of rockTiles) {
    if (rnd() < 0.22) {
      const vx = x + Math.floor(rnd() * (CELL / p - 4) + 2) * p, vy = y + Math.floor(rnd() * (CELL / p - 4) + 2) * p;
      if (lit) { c.fillStyle = 'rgba(160,255,240,0.45)'; c.fillRect(vx - p * 2, vy - p * 2, p * 5, p * 5); }
      c.fillStyle = lit ? '#ffffff' : '#3fe0c8'; c.fillRect(vx, vy, p, p); c.fillRect(vx + p, vy + p, p, p);
      c.fillStyle = lit ? '#b8fff4' : '#1d9a8e'; c.fillRect(vx + p, vy, p, p); c.fillRect(vx - p, vy + p, p, p);
    }
  }
  // timber shoring on every tunnel face, inside the rock tile
  const tb = Math.max(5, Math.round(px(8)));
  const wood = lit ? WOOD_LIT : WOOD;
  const beam = (x: number, y: number, w: number, h: number, horiz: boolean) => {
    c.fillStyle = WOOD_DARK; c.fillRect(x, y, w, h);
    c.fillStyle = wood; c.fillRect(x + 1, y + 1, w - 2, h - 2);
    c.fillStyle = lit ? '#ffd9a0' : WOOD_LIT;
    if (horiz) c.fillRect(x + 1, y + 1, w - 2, 1); else c.fillRect(x + 1, y + 1, 1, h - 2);
    c.fillStyle = WOOD_DARK;   // a plank seam
    if (horiz) c.fillRect(x + Math.round(w * (0.3 + rnd() * 0.4)), y + 1, 1, h - 2);
    else c.fillRect(x + 1, y + Math.round(h * (0.3 + rnd() * 0.4)), w - 2, 1);
  };
  for (let r = 0; r < ROWS; r++) for (let col = 0; col < COLS; col++) {
    if (isRock(col, r)) continue;
    // faces of this open tile that meet rock
    const x = X(col), y = Y(r);
    if (isRock(col, r - 1)) beam(x, y - tb, CELL, tb, true);
    if (isRock(col, r + 1)) beam(x, y + CELL, CELL, tb, true);
    if (isRock(col - 1, r)) beam(x - tb, y, tb, CELL, false);
    if (isRock(col + 1, r)) beam(x + CELL, y, tb, CELL, false);
  }
  // posts where two faces of a tile meet, with a nail
  for (let r = 0; r < ROWS; r++) for (let col = 0; col < COLS; col++) {
    if (isRock(col, r)) continue;
    const x = X(col), y = Y(r);
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      if (!(isRock(col + dx, r) && isRock(col, r + dy))) continue;
      const px0 = dx < 0 ? x - tb : x + CELL, py0 = dy < 0 ? y - tb : y + CELL;
      c.fillStyle = WOOD_DARK; c.fillRect(px0, py0, tb, tb);
      c.fillStyle = lit ? '#e8b070' : '#6e4520'; c.fillRect(px0 + 1, py0 + 1, tb - 2, tb - 2);
      c.fillStyle = '#c8ced8'; c.fillRect(px0 + Math.floor(tb / 2) - 1, py0 + Math.floor(tb / 2) - 1, 2, 2);
    }
  }
  // rails along every run of rail tiles, on into the bedrock at the edge and across the open tile
  // where a run meets a tunnel
  const sleepers = Math.max(3, Math.round(CELL / 6)), step = Math.round(CELL / 2);
  for (let r = 0; r < ROWS; r++) for (let a = 0; a < COLS; a++) {
    if (MAZE[r][a] !== '=' || (a > 0 && MAZE[r][a - 1] === '=')) continue;
    let b = a;
    while (b + 1 < COLS && MAZE[r][b + 1] === '=') b++;
    const x0 = a === 0 ? 0 : X(isRock(a - 1, r) ? a : a - 1);
    const x1 = b === COLS - 1 ? W : X(isRock(b + 1, r) ? b + 1 : b + 2);
    const ry = Y(r);
    for (let x = x0; x + sleepers + 2 <= x1; x += step) {
      c.fillStyle = '#4a2d15'; c.fillRect(x + 2, ry + CELL * 0.2, sleepers, CELL * 0.6);
    }
    for (const f of [0.3, 0.7]) {
      c.fillStyle = '#5c6270'; c.fillRect(x0, Math.round(ry + CELL * f) - 1, x1 - x0, 3);
      c.fillStyle = '#b8c0cc'; c.fillRect(x0, Math.round(ry + CELL * f) - 1, x1 - x0, 1);
    }
  }
  // the den: straw on its floor, a striped gate across its door
  for (let col = Math.min(...HOMES); col <= Math.max(...HOMES); col++) for (let i = 0; i < 4; i++) {
    c.fillStyle = rnd() < 0.5 ? '#7a6230' : '#5e4a24';
    c.fillRect(X(col) + Math.floor(rnd() * (CELL - 8)) + 2, Y(HOUSE_Y) + CELL * 0.55 + Math.floor(rnd() * CELL * 0.3), Math.round(CELL * 0.3), 2);
  }
  const gx = X(DOOR.x), gy = Y(DOOR.y) + CELL / 2 - Math.round(px(5)), gh = Math.round(px(10));
  c.fillStyle = '#1a1208'; c.fillRect(gx, gy - 1, CELL, gh + 2);
  for (let i = 0; i < CELL; i += Math.round(px(8))) {
    c.fillStyle = (i / Math.round(px(8))) % 2 ? '#1a1208' : '#ffc83a';
    c.fillRect(gx + i, gy, Math.round(px(8)), gh);
  }
}

/** Space of rock round the mine. */
const margin = (): number => Math.round(CELL * 0.4);

/** The mine as one image (bedrock, rock, timber, floor, rails, the den gate). */
export function drawMine(scene: Phaser.Scene, depth = 0): Phaser.GameObjects.Image {
  const M = margin(), W = COLS * CELL + M * 2, H = ROWS * CELL + M * 2;
  canvasTex(scene, tex('mine'), W, H, (c) => paintMine(c, M, false));
  canvasTex(scene, tex('mine-lit'), W, H, (c) => paintMine(c, M, true));
  return scene.add.image(OX - M, OY - M, tex('mine')).setOrigin(0).setDepth(depth);
}

/** The cleared mine's flash: its ore veins blaze and the timber glows. */
export function setMineLit(img: Phaser.GameObjects.Image, lit: boolean): void {
  if (img.active) img.setTexture(tex(lit ? 'mine-lit' : 'mine'));
}

/** An ore chip on tile (c, r). */
export function makeChip(scene: Phaser.Scene, c: number, r: number, depth: number): Phaser.GameObjects.Image {
  return scene.add.image(cx(c), cy(r), tex('chip')).setDepth(depth);
}

/** A glow crystal on tile (c, r), pulsing. */
export function makeGlow(scene: Phaser.Scene, c: number, r: number, depth: number): Phaser.GameObjects.Image {
  const g = scene.add.image(cx(c), cy(r), tex('glow')).setDepth(depth);
  scene.tweens.add({ targets: g, scale: 0.78, duration: 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  return g;
}

/** The ore and glow crystals of a fresh mine, keyed "col,row". */
export function makeOre(scene: Phaser.Scene, depth: number): { chips: Map<string, Phaser.GameObjects.Image>; glows: Map<string, Phaser.GameObjects.Image> } {
  const chips = new Map<string, Phaser.GameObjects.Image>(), glows = new Map<string, Phaser.GameObjects.Image>();
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const ch = MAZE[r][c];
    if (ch === '.') chips.set(`${c},${r}`, makeChip(scene, c, r, depth));
    else if (ch === 'o') glows.set(`${c},${r}`, makeGlow(scene, c, r, depth));
  }
  return { chips, glows };
}

// ------------------------------------------------------------------ the robot and the creatures

/** The robot's sprite and its head lamp. */
export interface RobotView { body: Phaser.GameObjects.Image; lamp: Phaser.GameObjects.Image }

export function makeRobot(scene: Phaser.Scene, depth: number): RobotView {
  const lamp = scene.add.image(0, 0, tex('lamp')).setDepth(depth - 1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.32);
  const body = scene.add.image(0, 0, tex('robot0')).setDepth(depth);
  return { body, lamp };
}

/**
 * The robot at tile (x, y) facing `facing`, its drill turning with `spin`. `dying` (0 to 1) spins
 * it, shrinks it and makes it flicker grey as it breaks down.
 */
export function drawRobot(v: RobotView, x: number, y: number, facing: Dir, spin: number, dying = 0): void {
  const ang = Math.atan2(facing.y, facing.x);
  const X = cx(x), Y = cy(y);
  v.body.setTexture(tex(`robot${Math.floor(spin * 0.6) % 2}`)).setPosition(X, Y);
  if (dying > 0) {
    v.body.setRotation(ang + dying * dying * Math.PI * 4).setScale(1 - dying * 0.55);
    if (Math.floor(dying * 14) % 2) v.body.setTint(0x777a80); else v.body.clearTint();
    v.lamp.setVisible(false);
  } else {
    v.body.setRotation(ang).setScale(1).clearTint();
    v.lamp.setVisible(v.body.visible).setPosition(X + Math.cos(ang) * CELL * 0.75, Y + Math.sin(ang) * CELL * 0.75);
  }
}

/**
 * A creature's look: its own frames while hunting, curled into a stone ball while a glow crystal
 * scares it (waking in its own colour in the last 2 s), a stunned pebble on its way back to the den.
 */
export function drawCreature(img: Phaser.GameObjects.Image, id: number, x: number, y: number, dx: number, clock: number, look: 'hunt' | 'scared' | 'waking' | 'stunned'): void {
  const f = Math.floor(clock * 8 + id) % 2;
  img.setPosition(cx(x), cy(y));
  if (look === 'stunned') {
    img.setTexture(tex('pebble')).setFlipX(false).setY(cy(y) - Math.abs(Math.sin(clock * 14)) * px(4));
  } else if (look === 'scared' || (look === 'waking' && Math.floor(clock * 6) % 2 === 0)) {
    img.setTexture(tex(`curl${id}_${f}`)).setFlipX(false);
  } else {
    img.setTexture(tex(`cr${id}_${f}`));
    if (dx) img.setFlipX(dx < 0);
  }
}

// ------------------------------------------------------------------ grid movement

/** Whether a mover may enter tile (c, r); the tunnel rows wrap; the door only with `door`. */
export function isOpen(c: number, r: number, door = false): boolean {
  if (r < 0 || r >= ROWS) return false;
  if (TUNNEL_ROWS.includes(r)) c = (c + COLS) % COLS;
  if (c < 0 || c >= COLS) return false;
  const ch = MAZE[r][c];
  if (ch === '#' || ch === 'X') return false;
  if (ch === '-') return door;
  return true;
}

/** Whether a mover runs along the rails (where the creatures crawl): on a rail tile, moving along its row. */
export function onRails(m: Mover): boolean {
  if (m.y !== Math.round(m.y)) return false;
  return MAZE[m.y]?.[((Math.round(m.x) % COLS) + COLS) % COLS] === '=';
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
 * A creature's target tile: outside the den gate when stunned, its corner in a scatter phase (the
 * bat keeps chasing near the end of the ore), else its own chase rule: the bat the robot, the
 * spider four tiles ahead of it, the beetle the mirror of the bat through two tiles ahead, the
 * worm the robot when far and its corner when near.
 */
export function creatureTarget(id: number, stunned: boolean, gx: number, gy: number, me: Mover, facing: Dir, bat: Mover, scatter: boolean, oreLeft: number): Dir {
  if (stunned) return OUTSIDE;
  if (scatter && !(id === 0 && oreLeft < 20)) return SCATTER[id];
  const p = { x: Math.round(me.x), y: Math.round(me.y) };
  const f = facing;
  switch (id) {
    case 0: return p;
    case 1: return { x: p.x + f.x * 4, y: p.y + f.y * 4 };
    case 2: {
      const ax = p.x + f.x * 2, ay = p.y + f.y * 2;
      return { x: ax * 2 - Math.round(bat.x), y: ay * 2 - Math.round(bat.y) };
    }
    default:
      return Math.hypot(gx - p.x, gy - p.y) > 6 ? p : SCATTER[3];
  }
}

/** The creatures' choice at a tile centre: no turning back; the open direction nearest the target. */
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
