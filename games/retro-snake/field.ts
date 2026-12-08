import Phaser from 'phaser';
import { isLandscape } from '@core';

// The snake's field, shared by the Play scene and the menu's attract-mode demo (demo.ts): the
// layout (the same 442 cells in either shape: 17 x 26 standing in portrait, 26 x 17 lying in
// landscape), the checkerboard floor, the border, the rocks and the snake itself.

/** onebit frames: apple, pear, carrot, meat, cheese */
export const FOODS = [897, 898, 994, 801, 802];
/** The golden crown (bonus). */
export const BONUS_FRAME = 140;

export interface Cell { x: number; y: number }
export interface Dir { x: number; y: number }
export const UP: Dir = { x: 0, y: -1 }, DOWN: Dir = { x: 0, y: 1 }, LEFT: Dir = { x: -1, y: 0 }, RIGHT: Dir = { x: 1, y: 0 };

export interface FieldLayout {
  cols: number;
  rows: number;
  cell: number;
  /** Top-left corner of the field. */
  ox: number;
  oy: number;
  /** Centre line of the mode chip under the field. */
  chipY: number;
  /** The row the snake starts on (the middle one). */
  startRow: number;
}

/**
 * Portrait: 17 x 26 cells of 40 px under the HUD row. Landscape: the same field on its side,
 * 26 x 17 cells of 32 px, centred between the side panels.
 */
export function fieldLayout(): FieldLayout {
  if (isLandscape()) return { cols: 26, rows: 17, cell: 32, ox: 224, oy: 96, chipY: 684, startRow: 8 };
  return { cols: 17, rows: 26, cell: 40, ox: 20, oy: 150, chipY: 1236, startRow: 13 };
}

/** Centre of a cell in world coordinates. */
export function cellPos(L: FieldLayout, c: Cell): { x: number; y: number } {
  return { x: L.ox + c.x * L.cell + L.cell / 2, y: L.oy + c.y * L.cell + L.cell / 2 };
}

/** The dark green checkerboard. */
export function drawFloor(g: Phaser.GameObjects.Graphics, L: FieldLayout): void {
  for (let y = 0; y < L.rows; y++) for (let x = 0; x < L.cols; x++) {
    g.fillStyle((x + y) % 2 ? 0x16261a : 0x1b2e1f).fillRect(L.ox + x * L.cell, L.oy + y * L.cell, L.cell, L.cell);
  }
}

/** The border: a soft green line in CLASSIC (it wraps), a thick red wall in WALLS (it kills). */
export function drawBorder(g: Phaser.GameObjects.Graphics, L: FieldLayout, walls: boolean): void {
  g.clear();
  g.lineStyle(walls ? 10 : 4, walls ? 0xec3013 : 0x3fbf3f, walls ? 1 : 0.5);
  g.strokeRect(L.ox - 5, L.oy - 5, L.cols * L.cell + 10, L.rows * L.cell + 10);
}

/** Rocks: brown stone blocks with a lit top edge. */
export function drawRocks(g: Phaser.GameObjects.Graphics, L: FieldLayout, rocks: Cell[]): void {
  g.clear();
  const C = L.cell, k = C / 40;
  for (const r of rocks) {
    const x = L.ox + r.x * C, y = L.oy + r.y * C;
    g.fillStyle(0x5a4636).fillRect(x + 2, y + 2, C - 4, C - 4);
    g.fillStyle(0x8c6e52).fillRect(x + 2, y + 2, C - 4, 8 * k).fillRect(x + 2, y + 18 * k, 16 * k, 6 * k).fillRect(x + 22 * k, y + 18 * k, 16 * k, 6 * k);
    g.lineStyle(2, 0x2a1f17).strokeRect(x + 2, y + 2, C - 4, C - 4);
  }
}

const HEAD = Phaser.Display.Color.ValueToColor(0x9dff6a);
const TAIL = Phaser.Display.Color.ValueToColor(0x1f7a2e);

/** The snake: rounded segments from a bright head to a dark tail, with eyes looking along `d`. */
export function drawSnake(g: Phaser.GameObjects.Graphics, L: FieldLayout, snake: Cell[], d: Dir): void {
  g.clear();
  if (!snake.length) return;
  const C = L.cell, k = C / 40;
  const n = snake.length;
  snake.forEach((s, i) => {
    const x = L.ox + s.x * C, y = L.oy + s.y * C;
    const f = i / Math.max(1, n - 1);
    const col = Phaser.Display.Color.Interpolate.ColorWithColor(HEAD, TAIL, 100, Math.round(f * 100));
    const inset = (i === 0 ? 1 : 3 + Math.round(f * 4)) * k;
    g.fillStyle(0x000000, 0.35).fillRoundedRect(x + inset + 3 * k, y + inset + 4 * k, C - inset * 2, C - inset * 2, 10 * k);
    g.fillStyle(Phaser.Display.Color.GetColor(col.r, col.g, col.b)).fillRoundedRect(x + inset, y + inset, C - inset * 2, C - inset * 2, (i === 0 ? 12 : 9) * k);
  });
  // eyes
  const h = snake[0];
  const cx = L.ox + h.x * C + C / 2, cy = L.oy + h.y * C + C / 2;
  const px = -d.y, py = d.x;
  for (const s of [-1, 1]) {
    const ex = cx + (d.x * 7 + px * 9 * s) * k, ey = cy + (d.y * 7 + py * 9 * s) * k;
    g.fillStyle(0xffffff).fillCircle(ex, ey, 6 * k);
    g.fillStyle(0x000000).fillCircle(ex + d.x * 2 * k, ey + d.y * 2 * k, 3 * k);
  }
}
