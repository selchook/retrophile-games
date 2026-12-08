// The warehouse as the Play scene and the menu's live backdrop both draw it: the screen layout for
// either orientation, a level map read into walls, goals and crates, the room drawn from the Kenney
// Sokoban tiles (four wall / floor looks, one per five levels), the brick wall behind it and the
// restart glyph. Pure drawing; the rules (walking, pushing, undo, scoring) stay in PlayScene.ts.
import Phaser from 'phaser';
import { isLandscape, HUD_ROW2_Y } from '@core';

export type Dir = 'up' | 'down' | 'left' | 'right';
export const DIRS: Record<Dir, [number, number]> = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
/** A solution's letters (u d l r) as directions. */
export const LETTER: Record<string, Dir> = { u: 'up', d: 'down', l: 'left', r: 'right' };
export const THEMES = [
  { wall: 'block_05', floor: 'ground_01' },
  { wall: 'block_06', floor: 'ground_06' },
  { wall: 'block_07', floor: 'ground_05' },
  { wall: 'block_08', floor: 'ground_03' },
];
/** The wall and floor look of a level (0-based): it changes every five levels. */
export const themeOf = (level: number): { wall: string; floor: string } => THEMES[Math.floor(level / 5) % THEMES.length];

export interface Layout {
  land: boolean; sw: number; sh: number;
  /** The board's centre and the box it must fit in (tiles at most maxTile). */
  cx: number; cy: number; maxW: number; maxH: number; maxTile: number;
  /** The MOVES · PAR chip. */
  movesX: number; movesY: number;
  /** UNDO and RESTART faces, their radius; END RUN's centre and width; the walking hint. */
  undoX: number; undoY: number; restartX: number; restartY: number; faceR: number;
  endX: number; endY: number; endW: number;
  hintX: number; hintY: number;
  /** LEVEL CLEAR! and its stars. */
  clearX: number; clearY: number; starsY: number;
  /** The landscape side column (key help sits at its foot). */
  col: number;
}

/**
 * Portrait (phones, 720 x 1280): the room in the middle, MOVES on the HUD's second row, END RUN,
 * UNDO and RESTART along the bottom. Landscape (1280 x 720): the room on the left, a side column
 * with MOVES, UNDO and RESTART side by side, END RUN under them and the walking hint.
 */
export function layout(): Layout {
  if (isLandscape()) {
    const col = 1090;
    return {
      land: true, sw: 1280, sh: 720, cx: 500, cy: 400, maxW: 780, maxH: 580, maxTile: 92,
      movesX: col, movesY: 160, undoX: col - 66, undoY: 280, restartX: col + 66, restartY: 280, faceR: 54,
      endX: col, endY: 400, endW: 300, hintX: col, hintY: 470,
      clearX: 500, clearY: 360, starsY: 450, col,
    };
  }
  return {
    land: false, sw: 720, sh: 1280, cx: 360, cy: 600, maxW: 680, maxH: 800, maxTile: 92,
    movesX: 360, movesY: HUD_ROW2_Y, undoX: 500, undoY: 1150, restartX: 632, restartY: 1150, faceR: 54,
    endX: 200, endY: 1150, endW: 320, hintX: 200, hintY: 1060,
    clearX: 360, clearY: 560, starsY: 650, col: 360,
  };
}

export const key = (r: number, c: number): string => `${r},${c}`;

export interface Room {
  rows: number; cols: number;
  walls: Set<string>; goals: Set<string>;
  boxStarts: Array<[number, number]>;
  pr: number; pc: number;
  /** The floor: every square the worker could reach with the crates gone (flood fill from the player). */
  inside: Set<string>;
}

/** Reads a map (# wall, . goal, $ crate, * crate on goal, @ worker, + worker on goal). */
export function parseLevel(map: string[]): Room {
  const walls = new Set<string>(), goals = new Set<string>();
  const boxStarts: Array<[number, number]> = [];
  let pr = 0, pc = 0;
  const rows = map.length, cols = Math.max(...map.map((r) => r.length));
  map.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch === '#') walls.add(key(r, c));
    if ('.*+'.includes(ch)) goals.add(key(r, c));
    if ('$*'.includes(ch)) boxStarts.push([r, c]);
    if ('@+'.includes(ch)) { pr = r; pc = c; }
  }));
  const inside = new Set<string>([key(pr, pc)]);
  const stack: Array<[number, number]> = [[pr, pc]];
  while (stack.length) {
    const [r, c] = stack.pop()!;
    for (const [dr, dc] of Object.values(DIRS)) {
      const nk = key(r + dr, c + dc);
      if (!inside.has(nk) && !walls.has(nk) && r + dr >= 0 && r + dr < rows && c + dc >= 0 && c + dc < cols) {
        inside.add(nk); stack.push([r + dr, c + dc]);
      }
    }
  }
  return { rows, cols, walls, goals, boxStarts, pr, pc, inside };
}

export interface Fit { tile: number; ox: number; oy: number }

/** Tile size and top-left of a rows x cols room in the layout's box. */
export function fitRoom(L: Layout, rows: number, cols: number): Fit {
  const tile = Math.min(L.maxTile, Math.floor(L.maxW / cols), Math.floor(L.maxH / rows));
  return { tile, ox: L.cx - (cols * tile) / 2, oy: L.cy - (rows * tile) / 2 };
}

export interface RoomView {
  container: Phaser.GameObjects.Container;
  boxes: Map<string, Phaser.GameObjects.Image>;
  player: Phaser.GameObjects.Image;
}

/** Draws the room into a new container: floor and goals, walls, crates (green on a goal), the worker facing down. */
export function drawRoom(scene: Phaser.Scene, room: Room, f: Fit, level: number): RoomView {
  const theme = themeOf(level), ts = f.tile;
  const X = (c: number): number => f.ox + c * ts + ts / 2, Y = (r: number): number => f.oy + r * ts + ts / 2;
  const container = scene.add.container(0, 0);
  for (const k of room.inside) {
    const [r, c] = k.split(',').map(Number);
    container.add(scene.add.image(X(c), Y(r), theme.floor).setDisplaySize(ts, ts));
    if (room.goals.has(k)) container.add(scene.add.image(X(c), Y(r), 'sk-goal').setDisplaySize(ts * 0.9, ts * 0.9));
  }
  for (const k of room.walls) {
    const [r, c] = k.split(',').map(Number);
    container.add(scene.add.image(X(c), Y(r), theme.wall).setDisplaySize(ts, ts));
  }
  const boxes = new Map<string, Phaser.GameObjects.Image>();
  for (const [r, c] of room.boxStarts) {
    const b = scene.add.image(X(c), Y(r), room.goals.has(key(r, c)) ? 'sk-crate-on' : 'sk-crate').setDisplaySize(ts * 0.92, ts * 0.92);
    container.add(b);
    boxes.set(key(r, c), b);
  }
  const player = scene.add.image(X(room.pc), Y(room.pr), 'sk-down').setDisplaySize(ts, ts);
  container.add(player);
  return { container, boxes, player };
}

/**
 * The warehouse wall behind every room, painted once per orientation in hard pixels: dark plum
 * bricks with darker mortar, a band of floor planks at the foot and a darker rim.
 */
export function drawWall(scene: Phaser.Scene, L: Layout, depth: number): Phaser.GameObjects.Image {
  const k = `sk-wall-${L.land ? 'l' : 'p'}`;
  if (!scene.textures.exists(k)) {
    const tex = scene.textures.createCanvas(k, L.sw, L.sh)!;
    const c = tex.getContext();
    c.fillStyle = '#17121f'; c.fillRect(0, 0, L.sw, L.sh);
    const bw = 64, bh = 32;
    for (let y = 0, row = 0; y < L.sh; y += bh, row++) {
      for (let x = row % 2 ? -bw / 2 : 0, n = 0; x < L.sw; x += bw, n++) {
        const v = ((row * 7 + n * 13) % 5);
        c.fillStyle = ['#2a2036', '#271d33', '#2d2239', '#251b30', '#2a1f35'][v];
        c.fillRect(x + 2, y + 2, bw - 4, bh - 4);
        // a light pixel edge on top, a dark one below: hard-edged bricks
        c.fillStyle = 'rgba(255,255,255,0.05)'; c.fillRect(x + 2, y + 2, bw - 4, 2);
        c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x + 2, y + bh - 4, bw - 4, 2);
      }
    }
    // darker towards the edges, in steps (no soft gradient in the pixel look)
    c.fillStyle = 'rgba(8,5,12,0.1)';
    for (let i = 1; i <= 5; i++) {
      const m = i * 14;
      c.fillRect(0, 0, L.sw, m); c.fillRect(0, L.sh - m, L.sw, m);
      c.fillRect(0, m, m, L.sh - 2 * m); c.fillRect(L.sw - m, m, m, L.sh - 2 * m);
    }
    tex.refresh();
  }
  return scene.add.image(0, 0, k).setOrigin(0).setDepth(depth);
}

/** RESTART's glyph: a white arrow going round, on a transparent 128 px canvas. */
export function restartArt(scene: Phaser.Scene): string {
  const k = 'sk-restart-glyph';
  if (scene.textures.exists(k)) return k;
  const tex = scene.textures.createCanvas(k, 128, 128)!;
  const c = tex.getContext();
  const cx = 64, cy = 68, R = 38;
  c.strokeStyle = '#ffffff'; c.fillStyle = '#ffffff'; c.lineWidth = 16; c.lineCap = 'butt';
  const a0 = -Math.PI * 0.32, a1 = a0 - Math.PI * 1.55;
  c.beginPath(); c.arc(cx, cy, R, a0, a1, true); c.stroke();
  // the arrowhead at the open end, pointing along the turn
  const ex = cx + Math.cos(a0) * R, ey = cy + Math.sin(a0) * R;
  const t = a0 + Math.PI / 2;          // tangent, clockwise
  const nx = Math.cos(a0), ny = Math.sin(a0);
  c.beginPath();
  c.moveTo(ex + nx * 22, ey + ny * 22);
  c.lineTo(ex - nx * 22, ey - ny * 22);
  c.lineTo(ex + Math.cos(t) * 26, ey + Math.sin(t) * 26);
  c.closePath(); c.fill();
  tex.refresh();
  return k;
}
