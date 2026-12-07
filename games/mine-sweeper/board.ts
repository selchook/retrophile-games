// The field as the player sees it: the room, the field's frame, the covers, the opened squares and
// their numbers, the flags and mines, and the keyboard cursor. The Play scene and the menu's live
// backdrop (main.ts) draw through the same class, so the menu shows the real game; the rules (where
// the mines are, the clock, the score) stay in the Play scene.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 has the field under the HUD (8 columns,
// 80 px squares) with the hint and the DIG / FLAG button under it; landscape 1280 x 720 lays the
// same field on its side (the columns and rows swapped, the same squares and mines) on the left and
// a side column with the clock, the mines left, the hint and the mode button on the right.
import Phaser from 'phaser';
import { burst, isLandscape, txt } from '@core';
import { NUM_COLORS, mine } from './theme';

/** Frames in the onebit colored_transparent_packed sheet (16 px tiles, 48 per row). */
export const OB = { bomb: 477, flag: 401, heart: 519, hourglass: 615, spark: 564 };
/** The size the square textures are painted at. */
export const CELL = 80;
/** The scale of the 96 px flag and mine art on an 80 px square. */
const PIN = 0.72;

export interface Layout {
  land: boolean;
  /** The box the field is centred in. */
  ax: number;
  ay: number;
  aw: number;
  ah: number;
  /** Centre x of the side column (landscape) or the screen (portrait). */
  col: number;
  /** The clock and mines-left chips (landscape: in the side column; portrait: the HUD's second row). */
  chipsY: number;
  /** The first-tap hint and the mode button. */
  infoX: number;
  infoY: number;
  infoW: number;
  modeX: number;
  modeY: number;
  modeR: number;
}

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) {
    return { land: true, ax: 36, ay: 92, aw: 830, ah: 600, col: 1072, chipsY: 170, infoX: 1072, infoY: 440, infoW: 360, modeX: 1072, modeY: 300, modeR: 62 };
  }
  return { land: false, ax: 0, ay: 160, aw: 720, ah: 940, col: 360, chipsY: 0, infoX: 300, infoY: 1190, infoW: 440, modeX: 630, modeY: 1190, modeR: 58 };
}

/** Procedural square textures (raised cover, opened floor, exploded floor). */
export function makeMineTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('ms-cover')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const S = CELL;
  g.fillStyle(0x1b1e3d).fillRect(0, 0, S, S);
  g.fillStyle(0x6a73c4).fillRect(2, 2, S - 4, S - 4);
  g.fillStyle(0x3b4188).fillRect(8, 8, S - 10, S - 10);
  g.fillStyle(0x4c54a6).fillRect(8, 8, S - 16, S - 16);
  g.fillStyle(0x8c95e8).fillRect(8, 8, 10, 4);
  g.generateTexture('ms-cover', S, S);
  g.clear();
  g.fillStyle(0x0b0c1a).fillRect(0, 0, S, S);
  g.fillStyle(0x1a1c33).fillRect(2, 2, S - 4, S - 4);
  g.generateTexture('ms-open', S, S);
  g.clear();
  g.fillStyle(0x2a0505).fillRect(0, 0, S, S);
  g.fillStyle(0xb3261e).fillRect(2, 2, S - 4, S - 4);
  g.fillStyle(0xec3013).fillRect(10, 10, S - 20, S - 20);
  g.generateTexture('ms-boom', S, S);
  // the mode button's art: a pixel shovel (DIG) and a pixel flag (FLAG), white
  const px = (key: string, rows: string[]): void => {
    g.clear();
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') g.fillStyle(ch === 'r' ? 0xec3013 : 0xffffff).fillRect(i * 6, j * 6, 6, 6); }));
    g.generateTexture(key, 96, 96);
  };
  px('ms-dig', [
    '................',
    '...........ww...',
    '..........w..w..',
    '...........ww...',
    '..........w.....',
    '.........w......',
    '........w.......',
    '.......w........',
    '....www.........',
    '...wwwww........',
    '..wwwwww........',
    '..wwwwww........',
    '..wwwww.........',
    '...www..........',
  ]);
  px('ms-flag', [
    '................',
    '....wrrrr.......',
    '....wrrrrrr.....',
    '....wrrrrrrrr...',
    '....wrrrrrr.....',
    '....wrrrr.......',
    '....w...........',
    '....w...........',
    '....w...........',
    '....w...........',
    '..wwwww.........',
    '.wwwwwwww.......',
  ]);
  g.destroy();
  // the mine on the field: the same pixel mine as the logo's emblem
  const mt = scene.textures.createCanvas('ms-mine', 96, 96)!;
  mine(mt.getContext(), 0, 0, 6);
  mt.refresh();
  // the room: a navy gradient with a faint grid of squares
  for (const land of [false, true]) {
    const key = `ms-room-${land ? 'l' : 'p'}`;
    const W = land ? 1280 : 720, H = land ? 720 : 1280;
    const tex = scene.textures.createCanvas(key, W, H)!;
    const c = tex.getContext();
    const bg = c.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#12142a'); bg.addColorStop(1, '#07081a');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(106,115,196,0.06)';
    for (let x = 0; x < W; x += 40) c.fillRect(x, 0, 2, H);
    for (let y = 0; y < H; y += 40) c.fillRect(0, y, W, 2);
    tex.refresh();
  }
}

export class MineView {
  readonly L: Layout;
  cols = 8;
  rows = 10;
  /** Side of a square on screen, and its scale against the painted 80 px textures. */
  cell = CELL;
  k = 1;
  x0 = 0;
  y0 = 0;
  readonly layer: Phaser.GameObjects.Container;
  readonly cursorBox: Phaser.GameObjects.Rectangle;
  covers: Phaser.GameObjects.Image[] = [];
  icons: (Phaser.GameObjects.Image | null)[] = [];
  nums: (Phaser.GameObjects.Text | null)[] = [];

  /** `base` lifts every depth (the menu draws the field under its vignette, at -100). */
  constructor(private scene: Phaser.Scene, L = layout(), private base = 0) {
    this.L = L;
    makeMineTextures(scene);
    scene.textures.get('ob').setFilter(Phaser.Textures.FilterMode.NEAREST);
    scene.add.image(0, 0, `ms-room-${L.land ? 'l' : 'p'}`).setOrigin(0).setDepth(base - 3);
    this.layer = scene.add.container(0, 0).setDepth(base + 2);
    this.cursorBox = scene.add.rectangle(0, 0, CELL - 4, CELL - 4).setStrokeStyle(6, 0xffd23f).setDepth(base + 8).setVisible(false);
    scene.tweens.add({ targets: this.cursorBox, alpha: 0.4, duration: 400, yoyo: true, repeat: -1 });
  }

  /** A new covered field (`cols` x `rows` as the rules see it; landscape lays it on its side). */
  build(cols: number, rows: number): void {
    this.layer.removeAll(true);
    const L = this.L;
    // landscape: the field on its side, so it fits the wide screen; square i keeps its neighbours
    this.cols = L.land ? rows : cols; this.rows = L.land ? cols : rows;
    this.cell = Math.min(CELL, Math.floor(L.aw / this.cols), Math.floor(L.ah / this.rows));
    this.k = this.cell / CELL;
    const n = cols * rows;
    this.covers = []; this.icons = new Array(n).fill(null); this.nums = new Array(n).fill(null);
    this.x0 = Math.round(L.ax + L.aw / 2 - (this.cols * this.cell) / 2);
    this.y0 = Math.round(L.ay + L.ah / 2 - (this.rows * this.cell) / 2);
    const m = 14 * Math.max(0.7, this.k);
    const frame = this.scene.add.graphics();
    frame.fillStyle(0x000000, 0.5).fillRect(this.x0 - m, this.y0 - m, this.cols * this.cell + m * 2, this.rows * this.cell + m * 2);
    frame.lineStyle(6, 0x6a73c4, 1).strokeRect(this.x0 - m, this.y0 - m, this.cols * this.cell + m * 2, this.rows * this.cell + m * 2);
    this.layer.add(frame);
    for (let i = 0; i < n; i++) {
      const { x, y } = this.pos(i);
      const img = this.scene.add.image(x, y, 'ms-cover').setScale(0);
      const [r, c] = this.rc(i);
      this.scene.tweens.add({ targets: img, scale: this.k, duration: 260, delay: (r + c) * 22, ease: 'Back.easeOut' });
      this.layer.add(img);
      this.covers.push(img);
    }
    this.cursorBox.setSize(this.cell - 4, this.cell - 4).setOrigin(0.5);
  }

  /** Square i's screen row and column (landscape: the field turned). */
  rc(i: number): [number, number] {
    if (!this.L.land) return [Math.floor(i / this.cols), i % this.cols];
    // the rules' grid is rows x cols = this.cols x this.rows: its row becomes our column
    const rulesCols = this.rows;
    return [i % rulesCols, Math.floor(i / rulesCols)];
  }

  pos(i: number): { x: number; y: number } {
    const [r, c] = this.rc(i);
    return { x: this.x0 + c * this.cell + this.cell / 2, y: this.y0 + r * this.cell + this.cell / 2 };
  }

  /** The square at a screen row and column. */
  at(r: number, c: number): number {
    return this.L.land ? c * this.rows + r : r * this.cols + c;
  }

  /** The square under a point, or -1 off the field. */
  cellAt(px: number, py: number): number {
    const c = Math.floor((px - this.x0) / this.cell), r = Math.floor((py - this.y0) / this.cell);
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return -1;
    return this.at(r, c);
  }

  /** The field's centre and size on screen. */
  get box(): { x: number; y: number; w: number; h: number } {
    return { x: this.x0 + (this.cols * this.cell) / 2, y: this.y0 + (this.rows * this.cell) / 2, w: this.cols * this.cell, h: this.rows * this.cell };
  }

  /** A square opening `delay` ms from now: the floor pops in with its number, sparks on a big flood. */
  openSquare(i: number, adj: number, delay: number, spark: boolean): void {
    const cover = this.covers[i];
    const { x, y } = this.pos(i);
    this.scene.time.delayedCall(delay, () => {
      cover.setTexture('ms-open').clearTint().setScale(0.6 * this.k);
      this.scene.tweens.add({ targets: cover, scale: this.k, duration: 160, ease: 'Back.easeOut' });
      if (adj > 0) {
        const tx = this.scene.add.text(x, y + 2 * this.k, String(adj), {
          fontFamily: '"Press Start 2P", monospace', fontSize: `${Math.round(32 * this.k)}px`, color: NUM_COLORS[adj], stroke: '#000', strokeThickness: 5,
        }).setOrigin(0.5).setScale(0);
        this.layer.add(tx);
        this.nums[i] = tx;
        this.scene.tweens.add({ targets: tx, scale: 1, duration: 200, ease: 'Back.easeOut' });
      }
      if (spark) burst(this.scene, x, y, [0x6a73c4, 0x3ee6ff], 3, 90);
    });
  }

  /** A flag drops onto square i, or (off) is pulled up. */
  flag(i: number, on: boolean): void {
    const { x, y } = this.pos(i);
    if (on) {
      const f = this.scene.add.image(x, y - 30 * this.k, 'ms-flag').setScale(PIN * this.k).setAlpha(0);
      this.layer.add(f);
      this.icons[i] = f;
      this.scene.tweens.add({ targets: f, y, alpha: 1, duration: 200, ease: 'Bounce.easeOut' });
      burst(this.scene, x, y, [0xec3013, 0xffffff], 6, 120);
      return;
    }
    const f = this.icons[i];
    this.icons[i] = null;
    if (f) this.scene.tweens.add({ targets: f, scale: 0, duration: 150, onComplete: () => f.destroy() });
  }

  /** A mine going off on square i: a red floor, the mine growing in, a burst. */
  boom(i: number): void {
    const { x, y } = this.pos(i);
    this.covers[i].setTexture('ms-boom').clearTint();
    const b = this.scene.add.image(x, y, 'ms-mine').setScale(0);
    this.layer.add(b);
    this.icons[i] = b;
    this.scene.tweens.add({ targets: b, scale: PIN * this.k, duration: 300, ease: 'Back.easeOut' });
    burst(this.scene, x, y, [0xec3013, 0xffd23f, 0xffa53a, 0xffffff], 40, 420);
  }

  /** A cleared field's last mines get their flags, popping in. */
  flagRest(i: number, delay: number): void {
    const { x, y } = this.pos(i);
    const f = this.scene.add.image(x, y, 'ms-flag').setScale(0);
    this.layer.add(f);
    this.scene.tweens.add({ targets: f, scale: PIN * this.k, duration: 250, delay, ease: 'Back.easeOut' });
  }

  /** Time up: a mine under square i shows (a flagged one on a green, defused square; the others going off). */
  showMine(i: number, flagged: boolean): void {
    const { x, y } = this.pos(i);
    if (flagged) this.covers[i].setTexture('ms-cover').setTint(0x5dd27a);
    else this.covers[i].setTexture('ms-boom').clearTint();
    this.icons[i]?.destroy();
    const b = this.scene.add.image(x, y, 'ms-mine').setScale(PIN * this.k);
    this.layer.add(b);
    if (!flagged) burst(this.scene, x, y, [0xec3013, 0xffd23f], 8, 200);
  }

  /** The keyboard cursor on square i (hidden unless `show`). */
  cursor(i: number, show: boolean): void {
    const { x, y } = this.pos(i);
    this.cursorBox.setPosition(x, y).setVisible(show);
  }

  /** A banner across the field (FIELD CLEAR!, TIME'S UP!): a dark band and a title, returned for removal. */
  banner(title: string, color: string, sub?: { text: string; color: string }): Phaser.GameObjects.GameObject[] {
    const { scene, L } = this;
    const cx = L.land ? this.box.x : 360, cy = L.land ? this.box.y : 590, w = L.land ? this.box.w + 40 : 720;
    const band = scene.add.rectangle(cx, cy + (sub ? 0 : 10), w, sub ? 190 : 140, 0x000000, 0.75).setDepth(this.base + 29).setScale(1, 0);
    scene.tweens.add({ targets: band, scaleY: 1, duration: 200 });
    const msg = txt(scene, cx, sub ? cy - 30 : cy + 10, title, { title: true, size: 40, color }).setDepth(this.base + 30).setScale(0);
    scene.tweens.add({ targets: msg, scale: 1, duration: 380, ease: 'Back.easeOut' });
    const out: Phaser.GameObjects.GameObject[] = [band, msg];
    if (sub) out.push(txt(scene, cx, cy + 50, sub.text, { title: true, size: 22, color: sub.color }).setDepth(this.base + 30));
    return out;
  }
}
