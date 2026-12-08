// The well as the player sees it, and the rules every piece obeys: the seven pieces, their SRS
// rotations and wall kicks, the fit test, and the view that draws the night room, the glass well,
// the stacked cells, the falling piece with its ghost, light lanes and glow. The Play scene and the
// menu's live backdrop (demo.ts) both play through this file, so the menu shows the real game.
import Phaser from 'phaser';
import { THEMES, makeBackdrop, makeFx, makeRim, makeWell } from './art';

export const W = 10, H = 22, HIDDEN = 2;            // 20 visible rows + 2 spawn rows
export const CELL = 46, BX = 24, BY = 100 - HIDDEN * CELL;
export const TOP = BY + HIDDEN * CELL;               // top edge of the visible well
export const ADD = Phaser.BlendModes.ADD;
/** The whole field in world units: the portrait screen; landscape frames the well (frame.ts). */
export const FIELD_W = 720, FIELD_H = 1280;
/**
 * The region landscape frames: the well with its glowing rim (`bx` is its left edge) and a band
 * above it for the HUD's level badge; 1080 high, so the well shows at 2/3 of its size.
 */
export function wellRegion(bx: number): { x: number; y: number; w: number; h: number } {
  return { x: bx + (W * CELL) / 2 - 260, y: -30, w: 520, h: 1080 };
}

export interface PieceDef { name: string; tex: string; tint?: number; box: number; cells: Array<[number, number]> }
export const PIECES: PieceDef[] = [
  { name: 'I', tex: 'sq-blue', box: 4, cells: [[0, 1], [1, 1], [2, 1], [3, 1]] },
  { name: 'J', tex: 'sq-grey', tint: 0x4f6bff, box: 3, cells: [[0, 0], [0, 1], [1, 1], [2, 1]] },
  { name: 'L', tex: 'sq-grey', tint: 0xff9a2e, box: 3, cells: [[2, 0], [0, 1], [1, 1], [2, 1]] },
  { name: 'O', tex: 'sq-yellow', box: 4, cells: [[1, 0], [2, 0], [1, 1], [2, 1]] },
  { name: 'S', tex: 'sq-green', box: 3, cells: [[1, 0], [2, 0], [0, 1], [1, 1]] },
  { name: 'T', tex: 'sq-purple', box: 3, cells: [[1, 0], [0, 1], [1, 1], [2, 1]] },
  { name: 'Z', tex: 'sq-red', box: 3, cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },
];
export const COLORS_FX = [0x3ec8ff, 0x4f6bff, 0xff9a2e, 0xffd23f, 0x5dff7a, 0xb36bff, 0xff4040];

/** SHAPES[piece][rotation] = cell list, rotated clockwise inside the piece box. */
export const SHAPES: Array<Array<Array<[number, number]>>> = PIECES.map((p) => {
  const rots: Array<Array<[number, number]>> = [p.cells];
  for (let r = 1; r < 4; r++) {
    rots.push(p.name === 'O' ? p.cells : rots[r - 1].map(([x, y]) => [p.box - 1 - y, x] as [number, number]));
  }
  return rots;
});

// SRS wall kicks (x right, y up) — converted to y-down when applied.
export const KICKS: Record<string, Array<[number, number]>> = {
  '01': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]], '10': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  '12': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]], '21': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '23': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]], '32': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '30': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]], '03': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
};
export const KICKS_I: Record<string, Array<[number, number]>> = {
  '01': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]], '10': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
  '12': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]], '21': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
  '23': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]], '32': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
  '30': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]], '03': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]],
};

export interface Active { p: number; rot: number; x: number; y: number }
/** grid[y][x]: -1 empty, else the piece index. */
export type Grid = number[][];

export function emptyGrid(): Grid {
  const g: Grid = [];
  for (let y = 0; y < H; y++) g.push(new Array(W).fill(-1));
  return g;
}

export function fits(grid: Grid, p: number, rot: number, x: number, y: number): boolean {
  for (const [cx, cy] of SHAPES[p][rot]) {
    const gx = x + cx, gy = y + cy;
    if (gx < 0 || gx >= W || gy >= H) return false;
    if (gy >= 0 && grid[gy][gx] >= 0) return false;
  }
  return true;
}

/**
 * Turns the piece one step (`dir` 1 clockwise, -1 anticlockwise) through the SRS kick table; true
 * when it turned. The O piece never turns.
 */
export function srsRotate(grid: Grid, a: Active, dir: 1 | -1): boolean {
  if (PIECES[a.p].name === 'O') return false;
  const to = (a.rot + dir + 4) % 4;
  const table = PIECES[a.p].name === 'I' ? KICKS_I : KICKS;
  for (const [kx, ky] of table[`${a.rot}${to}`]) {
    if (fits(grid, a.p, to, a.x + kx, a.y - ky)) {
      a.x += kx; a.y -= ky; a.rot = to;
      return true;
    }
  }
  return false;
}

/** The row the piece would land on. */
export function landingY(grid: Grid, a: Active): number {
  let y = a.y;
  while (fits(grid, a.p, a.rot, a.x, y + 1)) y++;
  return y;
}

/** Indexes of the full rows, top to bottom. */
export function fullRows(grid: Grid): number[] {
  const full: number[] = [];
  for (let y = 0; y < H; y++) if (grid[y].every((c) => c >= 0)) full.push(y);
  return full;
}

/**
 * Draws a round: the night room of the current colour theme, the glass well with its glowing rim,
 * the stacked cells, and the falling piece with its ghost, outline, light lanes and glow. `bx` is
 * the well's left edge (play: BX, beside the side panel; the menu centres it), `base` lifts every
 * depth (the menu draws the well under its vignette).
 */
export class WellView {
  readonly cells: Phaser.GameObjects.Image[][] = [];
  readonly pieceImgs: Phaser.GameObjects.Image[] = [];
  readonly ghostImgs: Phaser.GameObjects.Image[] = [];
  readonly lanes: Phaser.GameObjects.Image[] = [];
  readonly glows: Phaser.GameObjects.Image[] = [];
  readonly ghostLine: Phaser.GameObjects.Graphics;
  readonly dangerGlow: Phaser.GameObjects.Image;
  readonly bg: Phaser.GameObjects.Image;
  readonly rim: Phaser.GameObjects.Image;
  theme = 0;

  constructor(private scene: Phaser.Scene, readonly bx = BX, private base = 0) {
    makeFx(scene);
    this.bg = scene.add.image(0, 0, makeBackdrop(scene, 0)).setOrigin(0).setDepth(this.d(-10));
    const w = W * CELL + 20, h = (H - HIDDEN) * CELL + 20;
    scene.add.image(bx - 10, TOP - 10, makeWell(scene, W, H - HIDDEN, CELL)).setOrigin(0).setDepth(this.d(-1));
    this.rim = scene.add.image(bx - 32, TOP - 32, makeRim(scene, 'bd-rim', w, h)).setOrigin(0).setDepth(this.d(4)).setTint(THEMES[0].rim);
    for (let y = 0; y < H; y++) {
      const row: Phaser.GameObjects.Image[] = [];
      for (let x = 0; x < W; x++) row.push(scene.add.image(this.px(x), this.py(y), 'sq-red').setDisplaySize(CELL - 2, CELL - 2).setVisible(false).setDepth(this.d(2)));
      this.cells.push(row);
    }
    for (let i = 0; i < 4; i++) {
      this.lanes.push(scene.add.image(0, 0, 'bd-lane').setOrigin(0.5, 0).setBlendMode(ADD).setAlpha(0.1).setDepth(this.d(0.5)).setVisible(false));
      this.ghostImgs.push(scene.add.image(0, 0, 'sq-grey').setDisplaySize(CELL - 2, CELL - 2).setAlpha(0.14).setDepth(this.d(1)));
      this.glows.push(scene.add.image(0, 0, 'bd-glow').setBlendMode(ADD).setDisplaySize(CELL * 2.1, CELL * 2.1).setAlpha(0.3).setDepth(this.d(2.5)).setVisible(false));
      this.pieceImgs.push(scene.add.image(0, 0, 'sq-grey').setDisplaySize(CELL - 2, CELL - 2).setDepth(this.d(3)));
    }
    this.ghostLine = scene.add.graphics().setDepth(this.d(1.5));
    this.dangerGlow = scene.add.image(bx + (W * CELL) / 2, TOP, 'bd-danger').setOrigin(0.5, 0).setDisplaySize(W * CELL, 240)
      .setBlendMode(ADD).setAlpha(0).setDepth(this.d(0.6));
  }

  /** A play depth lifted by the view's base. */
  d(z: number): number { return this.base + z; }
  px(x: number): number { return this.bx + x * CELL + CELL / 2; }
  py(y: number): number { return BY + y * CELL + CELL / 2; }
  /** Centre x of the well. */
  get cx(): number { return this.bx + (W * CELL) / 2; }

  styleCell(im: Phaser.GameObjects.Image, p: number): void {
    const d = PIECES[p];
    im.setTexture(d.tex).setDisplaySize(CELL - 2, CELL - 2);
    if (d.tint) im.setTint(d.tint); else im.clearTint();
  }

  /** The locked stack. */
  renderBoard(grid: Grid): void {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const p = grid[y][x], im = this.cells[y][x];
      if (p < 0 || y < HIDDEN) { im.setVisible(false); continue; }
      im.setVisible(true);
      this.styleCell(im, p);
    }
  }

  /** The falling piece, its ghost where it will land, and a lane of light between them. */
  render(grid: Grid, a: Active | null): void {
    this.ghostLine.clear();
    if (!a) {
      for (const im of [...this.pieceImgs, ...this.ghostImgs, ...this.lanes, ...this.glows]) im.setVisible(false);
      return;
    }
    const gy = landingY(grid, a);
    const col = COLORS_FX[a.p];
    const cols = new Map<number, [number, number]>();
    for (const [cx, cy] of SHAPES[a.p][a.rot]) {
      const x = a.x + cx, prev = cols.get(x);
      cols.set(x, [Math.min(prev?.[0] ?? 99, a.y + cy), Math.max(prev?.[1] ?? -1, gy + cy)]);
    }
    let li = 0;
    for (const [x, [y0, y1]] of cols) {
      const top = Math.max(TOP, this.py(y0) - CELL / 2);
      const h = this.py(y1) + CELL / 2 - top;
      const lane = this.lanes[li++];
      lane.setPosition(this.px(x), top).setDisplaySize(CELL - 4, Math.max(1, h)).setTint(col).setVisible(h > 0);
    }
    for (; li < this.lanes.length; li++) this.lanes[li].setVisible(false);
    this.ghostLine.lineStyle(3, col, 0.85);
    SHAPES[a.p][a.rot].forEach(([cx, cy], i) => {
      const im = this.pieceImgs[i];
      this.styleCell(im, a.p);
      im.setPosition(this.px(a.x + cx), this.py(a.y + cy)).setVisible(a.y + cy >= HIDDEN);
      this.glows[i].setPosition(im.x, im.y).setTint(col).setVisible(im.visible);
      const gh = this.ghostImgs[i];
      this.styleCell(gh, a.p);
      const showGhost = gy + cy >= HIDDEN && gy !== a.y;
      gh.setPosition(this.px(a.x + cx), this.py(gy + cy)).setVisible(showGhost);
      if (showGhost) this.ghostLine.strokeRoundedRect(gh.x - CELL / 2 + 4, gh.y - CELL / 2 + 4, CELL - 8, CELL - 8, 7);
    });
  }

  /**
   * Landscape: the backdrop fills the whole screen instead of the field, painted at the screen's
   * size and drawn by the zoomed field camera behind the framed well (`zoom`, centred on cx, cy).
   */
  private land: { w: number; h: number } | null = null;
  frameBackdrop(zoom: number, cx: number, cy: number): void {
    const { width, height } = this.scene.scale;
    this.land = { w: width, h: height };
    this.bg.setTexture(makeBackdrop(this.scene, this.theme, width, height)).setOrigin(0.5).setPosition(cx, cy).setScale(1 / zoom);
  }

  /** Moves the backdrop and the rim to colour theme `i` (every level does in play). */
  applyTheme(i: number): void {
    const k = i % THEMES.length;
    if (k === this.theme) return;
    this.theme = k;
    const bg = this.bg;
    const old = this.scene.add.image(bg.x, bg.y, bg.texture.key).setOrigin(bg.originX, bg.originY).setScale(bg.scaleX, bg.scaleY).setDepth(this.d(-9.5));
    this.bg.setTexture(this.land ? makeBackdrop(this.scene, k, this.land.w, this.land.h) : makeBackdrop(this.scene, k));
    this.scene.tweens.add({ targets: old, alpha: 0, duration: 900, onComplete: () => old.destroy() });
    this.rim.setTint(THEMES[k].rim);
    this.scene.tweens.add({ targets: this.rim, alpha: { from: 0.2, to: 1 }, duration: 500, ease: 'Quad.easeOut' });
  }

  /** The beam and the shrinking, shard-shedding cells of a cleared row (play's line-clear look). */
  clearRowFx(y: number, grid: Grid, gold: boolean, shards = true): void {
    const s = this.scene;
    const beam = s.add.image(this.cx, this.py(y), 'bd-beam').setBlendMode(ADD).setTint(gold ? 0xffd23f : 0xffffff)
      .setDisplaySize(W * CELL + 60, CELL * 1.6).setDepth(this.d(6)).setScale(0.2, 1);
    const sx = (W * CELL + 60) / 256;
    s.tweens.add({ targets: beam, scaleX: sx, duration: 120, ease: 'Quad.easeOut' });
    s.tweens.add({ targets: beam, alpha: 0, scaleY: 0.05, delay: 140, duration: 220, onComplete: () => beam.destroy() });
    for (let x = 0; x < W; x++) {
      const im = this.cells[y][x];
      const p = grid[y][x];
      im.setTintFill(0xffffff);
      s.tweens.add({ targets: im, scaleX: 0, duration: 260, delay: Math.abs(x - 4.5) * 14, ease: 'Back.easeIn' });
      if (!shards) continue;
      // a shard of the block tumbles away
      const sh = s.add.image(this.px(x), this.py(y), 'bd-shard').setTint(COLORS_FX[p] ?? 0xffffff).setDepth(this.d(7)).setScale(1.2);
      const dir = x < 4.5 ? -1 : 1;
      s.tweens.add({ targets: sh, x: sh.x + dir * Phaser.Math.Between(20, 90), duration: 600, ease: 'Quad.easeOut' });
      s.tweens.add({ targets: sh, y: sh.y + Phaser.Math.Between(120, 260), angle: dir * Phaser.Math.Between(90, 360), duration: 600, ease: 'Back.easeIn' });
      s.tweens.add({ targets: sh, alpha: 0, delay: 320, duration: 280, onComplete: () => sh.destroy() });
    }
  }

  /** After a clear: the grid has already collapsed; the stack above the cleared rows drops into place. */
  collapseFx(grid: Grid, cleared: number[]): void {
    const rows = new Set(cleared);
    this.cells.forEach((row, y) => row.forEach((im) => { this.scene.tweens.killTweensOf(im); im.setScale((CELL - 2) / 32).setY(this.py(y)); }));
    this.renderBoard(grid);
    for (let old = 0; old < H; old++) {
      if (rows.has(old)) continue;
      const k = cleared.filter((r) => r > old).length;
      if (!k) continue;
      for (const im of this.cells[old + k]) {
        if (!im.visible) continue;
        im.setY(this.py(old));
        this.scene.tweens.add({ targets: im, y: this.py(old + k), duration: 110 + k * 35, ease: 'Bounce.easeOut' });
      }
    }
  }
}
