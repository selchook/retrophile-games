// The board as the player sees it: the painted room, the board with its empty cells, the tiles
// and their slides and pops. The Play scene and the menu's live backdrop (main.ts) draw through
// the same class, so the menu shows the real game.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 has the undo button above the board and
// the goal and hint under it; landscape 1280 x 720 has the board on the left and a side panel on
// the right with the max tile, the goal, the undo button and the hint.
import Phaser from 'phaser';
import { burst, isLandscape, FONT_TITLE } from '@core';
import { N } from './logic';

export const GAP = 12;
export const PALETTE: Record<number, number> = {
  2: 0x5b6ee1, 4: 0x3ea6ff, 8: 0x2fc9b3, 16: 0x5dff7a, 32: 0xb6ff3e, 64: 0xffd23f, 128: 0xffa53a,
  256: 0xff6b3a, 512: 0xec3013, 1024: 0xff4fa3, 2048: 0x8b5cff,
};
const DARK_TEXT = new Set([16, 32, 64, 128]);

export interface Layout {
  land: boolean;
  /** Screen size. */
  sw: number;
  sh: number;
  /** A cell's side, the board's side and its top-left corner. */
  cell: number;
  size: number;
  x0: number;
  y0: number;
  /** The board's centre. */
  cx: number;
  cy: number;
  /** Centre x of the side panel (landscape) or the screen (portrait). */
  col: number;
  /** The max-tile chip, the goal chip, the undo button and the hint line. */
  maxY: number;
  goalY: number;
  undoY: number;
  /** The ladder of values reached (landscape: two rows of small tiles in the side panel). */
  ladderY: number;
  hintY: number;
  /** The side panel (landscape): top and bottom. */
  panelTop: number;
  panelBottom: number;
}

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) {
    const cell = 128, size = N * cell + (N + 1) * GAP, x0 = 150, y0 = 112;
    return {
      land: true, sw: 1280, sh: 720, cell, size, x0, y0, cx: x0 + size / 2, cy: y0 + size / 2, col: 1000,
      maxY: 168, goalY: 222, undoY: 312, ladderY: 462, hintY: 604, panelTop: 112, panelBottom: y0 + size,
    };
  }
  const cell = 150, size = N * cell + (N + 1) * GAP, x0 = (720 - size) / 2, y0 = 330;
  return {
    land: false, sw: 720, sh: 1280, cell, size, x0, y0, cx: 360, cy: y0 + size / 2, col: 360,
    maxY: 50, goalY: y0 + size + 62, undoY: 214, ladderY: 0, hintY: y0 + size + 150, panelTop: 0, panelBottom: 0,
  };
}

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/** The tile face (tinted per value): a white rounded square with a grey lip and a gloss band. */
function tileTexture(scene: Phaser.Scene, cell: number): string {
  const key = `m2-tile-${cell}`;
  if (scene.textures.exists(key)) return key;
  const k = cell / 150;
  const g = scene.make.graphics({}, false);
  g.fillStyle(0xb8b8b8).fillRoundedRect(0, 6 * k, cell, cell - 6 * k, 16 * k);
  g.fillStyle(0xffffff).fillRoundedRect(0, 0, cell, cell - 10 * k, 16 * k);
  g.fillStyle(0xffffff, 0.35).fillRoundedRect(10 * k, 8 * k, cell - 20 * k, 14 * k, 7 * k);
  g.generateTexture(key, cell, cell);
  g.destroy();
  return key;
}

/**
 * The room behind the board, painted once per orientation: a deep plum gradient with soft blooms
 * in the tiles' colours and a faint grid, the board's plum slab with its empty cells and a violet
 * rim, and in landscape the side panel (a dark glass card with a rainbow of tile colours on top)
 * unless `panel` is off (the menu's backdrop shows the board only).
 */
function room(scene: Phaser.Scene, L: Layout, panel: boolean): string {
  const key = `m2-room-${L.land ? 'l' : 'p'}${panel ? '' : '-bare'}`;
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, L.sw, L.sh)!;
  const c = tex.getContext();
  const bg = c.createLinearGradient(0, 0, 0, L.sh);
  bg.addColorStop(0, '#221a40'); bg.addColorStop(0.55, '#17132a'); bg.addColorStop(1, '#0d0a1a');
  c.fillStyle = bg; c.fillRect(0, 0, L.sw, L.sh);
  const blooms: Array<[number, number, number]> = L.land
    ? [[0.1, 0.15, 0x5b6ee1], [0.55, 0.85, 0xff4fa3], [0.85, 0.2, 0xffd23f], [0.35, 0.5, 0x8b5cff]]
    : [[0.15, 0.1, 0x5b6ee1], [0.85, 0.3, 0xff4fa3], [0.2, 0.9, 0xffd23f], [0.7, 0.75, 0x8b5cff]];
  for (const [fx, fy, col] of blooms) {
    const x = fx * L.sw, y = fy * L.sh, r = Math.max(L.sw, L.sh) * 0.32;
    const b = c.createRadialGradient(x, y, 0, x, y, r);
    b.addColorStop(0, rgba(col, 0.16)); b.addColorStop(1, rgba(col, 0));
    c.fillStyle = b; c.fillRect(0, 0, L.sw, L.sh);
  }
  c.strokeStyle = 'rgba(255,255,255,0.03)'; c.lineWidth = 2;
  for (let x = 0; x < L.sw; x += 48) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, L.sh); c.stroke(); }
  for (let y = 0; y < L.sh; y += 48) { c.beginPath(); c.moveTo(0, y); c.lineTo(L.sw, y); c.stroke(); }
  // the board: a shadow, the plum slab with a violet glow, the empty cells
  const { x0, y0, size } = L;
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 30; c.shadowOffsetY = 12;
  c.fillStyle = '#2b2540'; c.beginPath(); c.roundRect(x0, y0, size, size, 22); c.fill();
  c.restore();
  c.save();
  c.shadowColor = 'rgba(139,92,255,0.55)'; c.shadowBlur = 22;
  c.strokeStyle = 'rgba(170,140,255,0.75)'; c.lineWidth = 3;
  c.beginPath(); c.roundRect(x0 + 1.5, y0 + 1.5, size - 3, size - 3, 21); c.stroke();
  c.restore();
  const top = c.createLinearGradient(0, y0, 0, y0 + size);
  top.addColorStop(0, 'rgba(255,255,255,0.08)'); top.addColorStop(0.3, 'rgba(255,255,255,0)');
  c.fillStyle = top; c.beginPath(); c.roundRect(x0, y0, size, size, 22); c.fill();
  for (let r = 0; r < N; r++) for (let k = 0; k < N; k++) {
    const x = x0 + GAP + k * (L.cell + GAP), y = y0 + GAP + r * (L.cell + GAP);
    const cg = c.createLinearGradient(0, y, 0, y + L.cell);
    cg.addColorStop(0, '#332c4a'); cg.addColorStop(1, '#3f3860');
    c.fillStyle = cg; c.beginPath(); c.roundRect(x, y, L.cell, L.cell, 14); c.fill();
  }
  if (L.land && panel) sidePanel(c, L.col - 180, L.panelTop, 360, L.panelBottom - L.panelTop);
  tex.refresh();
  return key;
}

/** The side panel (landscape): a dark glass card with a rainbow of tile colours along its top. */
function sidePanel(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 20; c.shadowOffsetY = 8;
  c.fillStyle = 'rgba(28,22,50,0.92)'; c.beginPath(); c.roundRect(x, y, w, h, 24); c.fill();
  c.restore();
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(255,255,255,0.07)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.beginPath(); c.roundRect(x, y, w, h, 24); c.fill();
  c.strokeStyle = 'rgba(170,140,255,0.45)'; c.lineWidth = 2; c.beginPath(); c.roundRect(x + 1, y + 1, w - 2, h - 2, 23); c.stroke();
  const vals = [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048];
  const sw = (w - 60) / vals.length;
  vals.forEach((v, i) => { c.fillStyle = rgba(PALETTE[v]); c.beginPath(); c.roundRect(x + 30 + i * sw + 1, y + 12, sw - 2, 8, 4); c.fill(); });
}

export interface TileObj { v: number; r: number; c: number; obj: Phaser.GameObjects.Container; dead?: boolean; merged?: boolean }

const LADDER = [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048];

export class MergeView {
  readonly L = layout();
  readonly layer: Phaser.GameObjects.Container;
  private readonly tileKey: string;
  private rungs: Phaser.GameObjects.Container[] = [];

  /** `panel` false leaves out the landscape side panel (the menu's backdrop: the board only). */
  constructor(private scene: Phaser.Scene, depth = 0, panel = true) {
    scene.add.image(0, 0, room(scene, this.L, panel)).setOrigin(0).setDepth(depth - 1);
    this.tileKey = tileTexture(scene, this.L.cell);
    this.layer = scene.add.container(0, 0).setDepth(depth);
  }

  /**
   * Landscape: the ladder of values in the side panel, 2 to 2048 as small tiles in two rows; the
   * ones reached so far are lit (`setLadder`).
   */
  ladder(depth = 0): void {
    if (!this.L.land) return;
    const s = this.scene, size = 40, gap = 6;
    LADDER.forEach((v, i) => {
      const row = i < 6 ? 0 : 1, k = row ? i - 6 : i, n = row ? 5 : 6;
      const x = this.L.col + (k - (n - 1) / 2) * (size + gap), y = this.L.ladderY + row * (size + gap);
      const bg = s.add.image(0, 0, this.tileKey).setDisplaySize(size, size).setTint(PALETTE[v]);
      const dark = DARK_TEXT.has(v);
      const label = s.add.text(0, -1, String(v), { fontFamily: FONT_TITLE, fontSize: `${[0, 20, 18, 15, 11][String(v).length]}px`, color: dark ? '#201e1d' : '#ffffff' }).setOrigin(0.5);
      this.rungs.push(s.add.container(x, y, [bg, label]).setDepth(depth));
    });
    this.setLadder(2);
  }

  /** Lights the ladder's tiles up to the biggest value reached. */
  setLadder(max: number): void {
    LADDER.forEach((v, i) => this.rungs[i]?.setAlpha(v <= max ? 1 : 0.22));
  }

  cx(c: number): number { return this.L.x0 + GAP + c * (this.L.cell + GAP) + this.L.cell / 2; }
  cy(r: number): number { return this.L.y0 + GAP + r * (this.L.cell + GAP) + this.L.cell / 2; }

  /** A tile of value v at (r, c), in the tile layer. */
  makeTile(r: number, c: number, v: number): TileObj {
    const s = this.scene;
    const obj = s.add.container(this.cx(c), this.cy(r));
    const bg = s.add.image(0, 0, this.tileKey);
    const label = s.add.text(0, -2 * (this.L.cell / 150), '', { fontFamily: FONT_TITLE, fontSize: '40px', color: '#fff' }).setOrigin(0.5);
    obj.add([bg, label]);
    this.layer.add(obj);
    const tile: TileObj = { v, r, c, obj };
    this.paint(tile);
    return tile;
  }

  /** Colours and labels a tile for its value (pale grey with dark text past 2048). */
  paint(tile: TileObj): void {
    const [bg, label] = tile.obj.list as [Phaser.GameObjects.Image, Phaser.GameObjects.Text];
    bg.setTint(PALETTE[tile.v] ?? 0xf3f2f2);
    const digits = String(tile.v).length;
    const dark = DARK_TEXT.has(tile.v) || tile.v > 2048;
    label.setText(String(tile.v)).setFontSize(Math.round(([0, 54, 50, 42, 32, 26, 22][digits] ?? 20) * (this.L.cell / 150)))
      .setColor(dark ? '#201e1d' : '#ffffff')
      .setStroke(dark ? '#ffffff' : '#000000', 4);
  }

  /** A new tile pops in. */
  spawnPop(tile: TileObj): void {
    tile.obj.setScale(0);
    this.scene.tweens.add({ targets: tile.obj, scale: 1, duration: 140, ease: 'Back.easeOut' });
  }

  /** A tile slides to its (new) cell. */
  slideTo(tile: TileObj, ms = 100): void {
    this.scene.tweens.add({ targets: tile.obj, x: this.cx(tile.c), y: this.cy(tile.r), duration: ms, ease: 'Quad.easeOut' });
  }

  /** A merged tile shows its new value and pops (with a burst of its colour in play). */
  mergePop(tile: TileObj, fx = true): void {
    this.paint(tile);
    this.scene.tweens.add({ targets: tile.obj, scale: 1.18, duration: 80, yoyo: true });
    if (fx) burst(this.scene, tile.obj.x, tile.obj.y, PALETTE[tile.v] ?? 0xffffff, 10 + Math.min(30, Math.log2(tile.v) * 2), 200 + Math.log2(tile.v) * 15);
  }
}
