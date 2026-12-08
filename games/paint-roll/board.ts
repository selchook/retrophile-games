// Paint Roll's board, shared by the Play scene and the menu's live backdrop (demo.ts): where the
// maze goes in each screen shape, and the view that draws a level (wall blocks, floor, the paint
// tiles, the ball and its trail). Rules live in logic.ts; this file only draws.
import Phaser from 'phaser';
import { ensurePixel, isLandscape } from '@core';
import { PALETTE } from './symbols';
import type { Level } from './logic';

/** The night-violet screen behind the maze. */
export const BG = 0x17122b;
/** The wall blocks: face, lit top edge, shaded foot, grout. */
export const WALL = 0x6c5fa8, WALL_HI = 0x8f82cf, WALL_LO = 0x4a3f80, WALL_LINE = 0x2e2752;
/** The unpainted floor and its centre stud. */
export const FLOOR = 0x2a2346, FLOOR_DOT = 0x3a3260;
/** Largest cell in px (the first, smallest levels). */
const CELL_MAX = 92;

export interface Area { x: number; y: number; w: number; h: number }

/**
 * Room for the maze. Portrait (720 x 1280): under the three HUD rows, over the button row.
 * Landscape (1280 x 720): under the two HUD rows, left of the button column on the right.
 */
export function boardArea(land = isLandscape()): Area {
  return land ? { x: 170, y: 150, w: 940, h: 552 } : { x: 30, y: 215, w: 660, h: 880 };
}

/** The cell size a level gets in an area. */
export function cellFor(lv: { w: number; h: number }, a: Area): number {
  return Math.floor(Math.min(CELL_MAX, a.w / lv.w, a.h / lv.h));
}

/** The level mirrored over its diagonal (rows become columns): the same puzzle, the same par. */
export function transpose(lv: Level): Level {
  const w = lv.h, h = lv.w;
  const floor = new Array<boolean>(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) floor[y * w + x] = lv.floor[x * lv.w + y];
  const sx = lv.start % lv.w, sy = Math.floor(lv.start / lv.w);
  // right <-> down, left <-> up (logic.ts DIRS: right, left, down, up)
  const walk = lv.walk.map((d) => [2, 3, 0, 1][d]);
  return { ...lv, w, h, floor, start: sx * w + sy, walk };
}

/**
 * The level as it is laid out in an area: a tall maze lies on its side in a wide area when that
 * gives it bigger cells (landscape), so it reads as large as it does in portrait.
 */
export function fitLevel(lv: Level, a: Area): Level {
  if (lv.h > lv.w && a.w > a.h) {
    const t = transpose(lv);
    if (cellFor(t, a) > cellFor(lv, a)) return t;
  }
  return lv;
}

/** Draws one level: floor and wall blocks, hidden paint tiles, the ball and its paint trail. */
export class MazeView {
  readonly board: Phaser.GameObjects.Container;
  readonly paintRects = new Map<number, Phaser.GameObjects.Container>();
  ball?: Phaser.GameObjects.Container;
  trail?: Phaser.GameObjects.Particles.ParticleEmitter;
  lv!: Level;
  colour = 0;
  cell = 60;
  ox = 0;
  oy = 0;

  /** `base` offsets every depth (the backdrop draws under the menu at a negative base). */
  constructor(private scene: Phaser.Scene, private base = 0) {
    this.board = scene.add.container(0, 0).setDepth(base + 5);
  }

  /** Builds a level centred in the area; `intro` fades the board in and pops the ball. */
  build(lv: Level, colour: number, a: Area, intro = true): void {
    const scene = this.scene;
    this.clear();
    this.lv = lv;
    this.colour = colour;
    const cs = this.cell = cellFor(lv, a);
    this.ox = Math.round(a.x + a.w / 2 - (lv.w * cs) / 2);
    this.oy = Math.round(a.y + (a.h - lv.h * cs) / 2);
    const g = scene.add.graphics();
    this.board.add(g);
    g.fillStyle(0x000000, 0.4).fillRoundedRect(this.ox - 6, this.oy + 4, lv.w * cs + 12, lv.h * cs + 12, 14);
    for (let y = 0; y < lv.h; y++) {
      for (let x = 0; x < lv.w; x++) {
        const i = y * lv.w + x, px = this.ox + x * cs, py = this.oy + y * cs;
        if (lv.floor[i]) {
          g.fillStyle(FLOOR, 1).fillRect(px, py, cs, cs);
          g.fillStyle(FLOOR_DOT, 1).fillCircle(px + cs / 2, py + cs / 2, Math.max(3, cs * 0.07));
        } else {
          g.fillStyle(WALL, 1).fillRect(px, py, cs, cs);
          g.fillStyle(WALL_HI, 1).fillRect(px, py, cs, cs * 0.18);
          g.fillStyle(WALL_LO, 1).fillRect(px, py + cs * 0.82, cs, cs * 0.18);
          g.lineStyle(2, WALL_LINE, 1).strokeRect(px, py, cs, cs);
        }
      }
    }
    // paint tiles, hidden until the ball rolls over them
    lv.floor.forEach((f, i) => {
      if (!f) return;
      const { x, y } = this.cellXY(i);
      const c = scene.add.container(x, y).setVisible(false);
      c.add([
        scene.add.rectangle(0, 0, cs - 4, cs - 4, PALETTE[colour]).setStrokeStyle(2, 0x000000, 0.25),
        scene.add.rectangle(0, -cs * 0.34, cs - 12, 4, 0xffffff, 0.3),
        scene.add.image(0, 0, `sym-${colour}`).setScale((cs / 64) * 0.42).setAlpha(0.55),
      ]);
      this.board.add(c);
      this.paintRects.set(i, c);
    });
    if (intro) {
      this.board.setAlpha(0).setY(40);
      scene.tweens.add({ targets: this.board, alpha: 1, y: 0, duration: 320, ease: 'Cubic.easeOut' });
    } else this.board.setAlpha(1).setY(0);

    // the ball: white, ringed in the level's colour, its symbol on top
    const { x, y } = this.cellXY(lv.start);
    const ball = this.ball = scene.add.container(x, y).setDepth(this.base + 20);
    const bg = scene.add.graphics();
    const r = cs * 0.36;
    bg.fillStyle(0x000000, 0.4).fillCircle(3, 5, r);
    bg.fillStyle(0xffffff, 1).fillCircle(0, 0, r);
    bg.lineStyle(Math.max(4, cs * 0.08), PALETTE[colour], 1).strokeCircle(0, 0, r);
    bg.lineStyle(2, 0x000000, 0.6).strokeCircle(0, 0, r + Math.max(2, cs * 0.04));
    ball.add([bg, scene.add.image(0, 0, `sym-${colour}`).setScale((cs / 64) * 0.5).setTint(PALETTE[colour])]);
    if (intro) {
      ball.setScale(0);
      scene.tweens.add({ targets: ball, scale: 1, duration: 300, delay: 200, ease: 'Back.easeOut' });
    }
    this.trail = scene.add.particles(0, 0, ensurePixel(scene), {
      follow: ball, lifespan: 260, frequency: 18, speed: { min: 0, max: 30 },
      scale: { start: cs / 16, end: 0 }, alpha: { start: 0.5, end: 0 }, tint: PALETTE[colour], emitting: false,
    }).setDepth(this.base + 19);
  }

  /** Centre of cell i in screen px. */
  cellXY(i: number): { x: number; y: number } {
    const w = this.lv.w;
    return { x: this.ox + (i % w) * this.cell + this.cell / 2, y: this.oy + Math.floor(i / w) * this.cell + this.cell / 2 };
  }

  /** Shows the paint tile of cell i; `pop` springs it in. */
  paintTile(i: number, pop = true): void {
    const r = this.paintRects.get(i);
    if (!r) return;
    r.setVisible(true);
    if (!pop) { r.setScale(1); return; }
    r.setScale(0.3);
    this.scene.tweens.add({ targets: r, scale: 1, duration: 160, ease: 'Back.easeOut' });
  }

  /** Shows exactly the painted cells (undo, restart). */
  showPainted(painted: Set<number>): void {
    this.paintRects.forEach((r, i) => r.setVisible(painted.has(i)).setScale(1));
  }

  /** The clear wave: every tile bulges in turn, outward from the ball. */
  wave(): void {
    if (!this.ball) return;
    const bx = this.ball.x, by = this.ball.y;
    this.paintRects.forEach((r, i) => {
      const { x, y } = this.cellXY(i);
      const d = Phaser.Math.Distance.Between(x, y, bx, by);
      this.scene.tweens.add({ targets: r, scale: 1.18, duration: 120, delay: d * 0.6, yoyo: true });
    });
  }

  clear(): void {
    if (this.ball) this.scene.tweens.killTweensOf(this.ball);
    this.scene.tweens.killTweensOf(this.board);
    this.paintRects.forEach((r) => this.scene.tweens.killTweensOf(r));
    this.board.removeAll(true);
    this.paintRects.clear();
    this.ball?.destroy();
    this.trail?.destroy();
    this.ball = undefined;
    this.trail = undefined;
  }
}
