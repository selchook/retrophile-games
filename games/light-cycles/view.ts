import Phaser from 'phaser';
import { COLS, ROWS } from './arena';

// The arena's look, shared by the Play scene and the menu's attract-mode demo (demo.ts): the neon
// floor where the Play scene puts it, the pink obstacle blocks, the light trails painted into a
// render texture, and a rider (glowing head, its glow and the live segment from its last cell).

export const CELL = 20;
export const X0 = (720 - COLS * CELL) / 2;
export const Y0 = 148;   // below the second HUD row (the match score)
export const FW = COLS * CELL, FH = ROWS * CELL;
export const ME = 0x3ee6ff;
export const OPP = 0xff8a2a;
export const RIVAL_COLORS = [0xff8a2a, 0xffd23f, 0xff4fa3, 0xec3013, 0xb48cff];

/** The bike head texture (white, tinted per rider). */
export function makeTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('bike')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(0xffffff).fillRoundedRect(2, 6, 18, 30, 6);
  g.fillStyle(0x000000, 0.45).fillRect(8, 12, 6, 14);
  g.fillStyle(0xffffff).fillCircle(11, 6, 5);
  g.generateTexture('bike', 22, 40);
  g.destroy();
}

/** The neon floor: a dark grid, brighter every fifth line, inside a violet glowing rim. */
export function drawFloor(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(0x090720).fillRect(X0, Y0, FW, FH);
  g.lineStyle(1, 0x1d1850, 1);
  for (let x = 0; x <= COLS; x++) g.lineBetween(X0 + x * CELL, Y0, X0 + x * CELL, Y0 + FH);
  for (let y = 0; y <= ROWS; y++) g.lineBetween(X0, Y0 + y * CELL, X0 + FW, Y0 + y * CELL);
  g.lineStyle(1, 0x2f2780, 1);
  for (let x = 0; x <= COLS; x += 5) g.lineBetween(X0 + x * CELL, Y0, X0 + x * CELL, Y0 + FH);
  for (let y = 0; y <= ROWS; y += 5) g.lineBetween(X0, Y0 + y * CELL, X0 + FW, Y0 + y * CELL);
  g.lineStyle(12, 0x8b5cff, 0.18).strokeRect(X0 - 4, Y0 - 4, FW + 8, FH + 8);
  g.lineStyle(4, 0xb48cff, 0.9).strokeRect(X0 - 2, Y0 - 2, FW + 4, FH + 4);
}

/** Obstacle blocks (cell indices, already in view coordinates). */
export function drawWalls(g: Phaser.GameObjects.Graphics, cells: Array<[number, number]>): void {
  g.clear();
  for (const [x, y] of cells) {
    g.fillStyle(0xff4fa3, 0.25).fillRect(X0 + x * CELL - 2, Y0 + y * CELL - 2, CELL + 4, CELL + 4);
    g.fillStyle(0xff4fa3, 0.9).fillRect(X0 + x * CELL + 2, Y0 + y * CELL + 2, CELL - 4, CELL - 4);
  }
}

/** One finished trail segment (cells a to b) painted into a rider's trail texture. */
export function paintSegment(tr: Phaser.GameObjects.RenderTexture, color: number, a: [number, number], b: [number, number]): void {
  const x1 = Math.min(a[0], b[0]) * CELL + CELL / 2, x2 = Math.max(a[0], b[0]) * CELL + CELL / 2;
  const y1 = Math.min(a[1], b[1]) * CELL + CELL / 2, y2 = Math.max(a[1], b[1]) * CELL + CELL / 2;
  tr.fill(color, 0.18, x1 - 9, y1 - 9, x2 - x1 + 18, y2 - y1 + 18);
  tr.fill(color, 1, x1 - 4, y1 - 4, x2 - x1 + 8, y2 - y1 + 8);
  tr.fill(0xffffff, 0.8, x1 - 1, y1 - 1, x2 - x1 + 2, y2 - y1 + 2);
}

/** A rider's display: its trail texture, the live segment, the glow and the head. */
export interface RiderView {
  trail: Phaser.GameObjects.RenderTexture;
  live: Phaser.GameObjects.Rectangle;
  glow: Phaser.GameObjects.Image;
  head: Phaser.GameObjects.Image;
}

/** Makes a rider's display objects, the trail at `depth` and the rest just above it. */
export function makeRider(scene: Phaser.Scene, depth: number): RiderView {
  return {
    trail: scene.add.renderTexture(X0, Y0, FW, FH).setOrigin(0).setDepth(depth),
    live: scene.add.rectangle(0, 0, 1, 1, 0xffffff).setOrigin(0).setDepth(depth + 1),
    glow: scene.add.image(0, 0, 'glow').setDisplaySize(70, 70).setBlendMode('ADD').setDepth(depth + 2).setAlpha(0.6),
    head: scene.add.image(0, 0, 'bike').setDepth(depth + 3),
  };
}

/** Places a rider's head `p` (0 to 1) of the way from its last cell to its current one. */
export function placeRider(v: RiderView, from: [number, number], to: [number, number], d: number, p: number): void {
  const fx = X0 + from[0] * CELL + CELL / 2, fy = Y0 + from[1] * CELL + CELL / 2;
  const tx = X0 + to[0] * CELL + CELL / 2, ty = Y0 + to[1] * CELL + CELL / 2;
  const hx = fx + (tx - fx) * p, hy = fy + (ty - fy) * p;
  v.head.setPosition(hx, hy).setAngle(d * 90);
  v.glow.setPosition(hx, hy);
  const lx = Math.min(fx, hx), ly = Math.min(fy, hy);
  v.live.setPosition(lx - 4, ly - 4).setScale(Math.abs(hx - fx) + 8, Math.abs(hy - fy) + 8);
}
