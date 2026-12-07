// The puzzle as the player sees it: the painted study room, the letter grid on its panel, the
// highlighter capsules, the selection, the keyboard cursor, the hint ring and the word list. The
// Play scene and the menu's live backdrop (main.ts) draw through the same class, so the menu shows
// the real game.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 has the grid under the HUD, the word
// list under the grid and the hint button at the foot; landscape 1280 x 720 has the grid on the
// left and a side column with the theme and clock chip, the word list and the hint button.
import Phaser from 'phaser';
import { burst, isLandscape, txt } from '@core';
import { line, type Cell } from './logic';

export interface Layout {
  land: boolean;
  /** Centre x of the grid and the top of its square. */
  gridCx: number;
  gridTop: number;
  /** Side of the square the tiles fill. */
  gridSize: number;
  /** The word list's panel and its columns. */
  list: { x: number; y: number; w: number; h: number; cols: number };
  /** The theme and clock chip (portrait: the HUD's second row, left edge; landscape: centred in the side column). */
  chipX: number;
  chipY: number;
  chipW: number;
  /** Centre x of the side column (landscape) or the screen (portrait). */
  col: number;
  /** The hint button. */
  hintY: number;
  hintR: number;
}

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) {
    return {
      land: true, gridCx: 340, gridTop: 124, gridSize: 576,
      list: { x: 690, y: 168, w: 560, h: 336, cols: 2 },
      chipX: 970, chipY: 124, chipW: 560, col: 970, hintY: 566, hintR: 50,
    };
  }
  return {
    land: false, gridCx: 360, gridTop: 176, gridSize: 664,
    list: { x: 20, y: 858, w: 680, h: 250, cols: 3 },
    chipX: 16, chipY: 114, chipW: 688, col: 360, hintY: 1190, hintR: 58,
  };
}

const PAD = 14;
/** The theme's display face, also used for the room's scattered letters. */
export const FACE = '"Grandstander", "Nunito", sans-serif';

/**
 * The study room behind the puzzle, painted once per orientation: a deep navy wall with faint
 * letters scattered over it like a puzzle page, a soft cyan haze behind the grid, the grid's dark
 * panel with a cyan rim and the word list's panel with a pink highlighter stroke along its top.
 */
function room(scene: Phaser.Scene, L: Layout, list = true): string {
  const key = `wh-room-${L.land ? 'l' : 'p'}${list ? '' : '-nolist'}`;
  if (scene.textures.exists(key)) return key;
  const SW = L.land ? 1280 : 720, SH = L.land ? 720 : 1280;
  const tex = scene.textures.createCanvas(key, SW, SH)!;
  const c = tex.getContext();
  const bg = c.createLinearGradient(0, 0, 0, SH);
  bg.addColorStop(0, '#182a4d'); bg.addColorStop(1, '#0b1428');
  c.fillStyle = bg; c.fillRect(0, 0, SW, SH);
  // faint letters, as on a puzzle page (a fixed pattern, the same every time)
  let s = 7;
  const rnd = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const abc = 'ABCDEFGHIJKLMNOPRSTUVYZ';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let y = 30; y < SH; y += 64) {
    for (let x = 30 + ((y / 64) % 2) * 32; x < SW; x += 64) {
      c.font = `800 ${Math.round(22 + rnd() * 14)}px ${FACE}`;
      c.fillStyle = `rgba(120,170,255,${0.04 + rnd() * 0.05})`;
      c.save(); c.translate(x, y); c.rotate((rnd() - 0.5) * 0.5);
      c.fillText(abc[Math.floor(rnd() * abc.length)], 0, 0);
      c.restore();
    }
  }
  const gx = L.gridCx - L.gridSize / 2 - PAD, gy = L.gridTop - PAD, gs = L.gridSize + PAD * 2;
  const haze = c.createRadialGradient(L.gridCx, L.gridTop + L.gridSize / 2, 40, L.gridCx, L.gridTop + L.gridSize / 2, L.gridSize);
  haze.addColorStop(0, 'rgba(62,180,255,0.16)'); haze.addColorStop(1, 'rgba(62,180,255,0)');
  c.fillStyle = haze; c.fillRect(0, 0, SW, SH);
  const panel = (x: number, y: number, w: number, h: number, r: number, rim: string, fill: string): void => {
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 18; c.shadowOffsetY = 8;
    c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill();
    c.restore();
    c.lineWidth = 4; c.strokeStyle = rim; c.beginPath(); c.roundRect(x + 2, y + 2, w - 4, h - 4, r - 2); c.stroke();
  };
  // portrait keeps the old full-width panel; landscape a square one round the grid
  if (L.land) panel(gx, gy, gs, gs, 22, 'rgba(62,230,255,0.55)', 'rgba(4,10,26,0.62)');
  else panel(20, gy, SW - 40, gs, 22, 'rgba(62,230,255,0.55)', 'rgba(4,10,26,0.62)');
  const li = L.list;
  if (list) {
    panel(li.x, li.y - 6, li.w, li.h, 18, 'rgba(255,79,163,0.35)', 'rgba(4,10,26,0.5)');
    // a highlighter stroke along the list's top edge
    c.save();
    c.globalAlpha = 0.85; c.strokeStyle = '#ff4fa3'; c.lineCap = 'round'; c.lineWidth = 6;
    c.beginPath(); c.moveTo(li.x + li.w * 0.3, li.y - 4); c.lineTo(li.x + li.w * 0.7, li.y - 4); c.stroke();
    c.restore();
  }
  tex.refresh();
  return key;
}

/** The grid of one level and its word list. */
export class GridView {
  readonly L: Layout;
  n = 8;
  cell = 80;
  x0 = 0;
  grid: string[][] = [];
  tiles: Phaser.GameObjects.Image[][] = [];
  letters: Phaser.GameObjects.Text[][] = [];
  labels: Phaser.GameObjects.Text[] = [];
  strikes: Phaser.GameObjects.Rectangle[] = [];
  capsules: Phaser.GameObjects.Graphics[] = [];
  readonly selG: Phaser.GameObjects.Graphics;
  readonly cursorBox: Phaser.GameObjects.Rectangle;
  readonly hintRing: Phaser.GameObjects.Arc;

  /**
   * `base` lifts every depth (the menu draws the puzzle under its vignette, at -100); `list: false`
   * leaves the word list and its panel out (the menu: its words would read as menu text beside the
   * logo and the buttons).
   */
  constructor(private scene: Phaser.Scene, L = layout(), private base = 0, private list = true) {
    this.L = L;
    scene.add.image(0, 0, room(scene, L, list)).setOrigin(0).setDepth(base - 1);
    this.selG = scene.add.graphics().setDepth(base + 3);
    this.cursorBox = scene.add.rectangle(0, 0, 10, 10).setStrokeStyle(5, 0xff4fa3).setDepth(base + 5).setVisible(false);
    this.hintRing = scene.add.circle(0, 0, 10).setStrokeStyle(6, 0x5dff7a).setDepth(base + 5).setVisible(false);
    scene.tweens.add({ targets: this.hintRing, scale: 1.2, duration: 300, yoyo: true, repeat: -1 });
  }

  get y0(): number { return this.L.gridTop; }

  /** Centre of the grid's square (the level-clear banner sits there). */
  get midY(): number { return this.L.gridTop + this.L.gridSize / 2; }

  /**
   * A new grid and its word list (`words` in the level's order; the list shows them shortest
   * first). Tiles pop in corner to corner, the list fades in. Returns each word's label.
   */
  build(grid: string[][], words: string[], lang: 'tr' | 'en'): Phaser.GameObjects.Text[] {
    this.clear();
    const n = this.n = grid.length;
    this.grid = grid;
    this.cell = Math.floor(this.L.gridSize / n);
    this.x0 = Math.round(this.L.gridCx - (this.cell * n) / 2);
    const fs = Math.round(this.cell * 0.58);
    for (let r = 0; r < n; r++) {
      this.tiles.push([]);
      this.letters.push([]);
      for (let c = 0; c < n; c++) {
        const [x, y] = this.center([r, c]);
        const tile = this.scene.add.image(x, y, 'tile').setDisplaySize(this.cell - 3, this.cell - 3).setDepth(this.base + 1);
        const letter = txt(this.scene, x, y + 1, grid[r][c], { size: fs, color: '#ffffff', strokeThickness: 5, shadow: false }).setDepth(this.base + 4);
        this.tiles[r].push(tile);
        this.letters[r].push(letter);
        const sx = tile.scaleX, sy = tile.scaleY;
        tile.setScale(0);
        letter.setScale(0);
        const delay = (r + c) * 22;
        this.scene.tweens.add({ targets: tile, scaleX: sx, scaleY: sy, duration: 260, delay, ease: 'Back.easeOut' });
        this.scene.tweens.add({ targets: letter, scale: 1, duration: 260, delay, ease: 'Back.easeOut' });
      }
    }
    const li = this.L.list, cols = li.cols, colW = (li.w - 20) / cols;
    const rows = Math.ceil(words.length / cols);
    const rowH = Math.min(56, (li.h - 14) / rows);
    const order = words.map((w, i) => ({ w, i })).sort((a, b) => a.w.length - b.w.length || a.w.localeCompare(b.w, lang));
    this.labels = new Array(words.length);
    order.forEach(({ w, i }, k) => {
      const col = k % cols, row = Math.floor(k / cols);
      const x = li.x + 10 + colW * col + colW / 2, y = li.y + 32 + row * rowH;
      const label = txt(this.scene, x, y, w, { size: w.length > 9 ? 26 : 30, color: '#f3f2f2' }).setAlpha(0).setDepth(this.base + 4).setVisible(this.list);
      if (this.list) this.scene.tweens.add({ targets: label, alpha: 1, duration: 300, delay: 300 + k * 40 });
      this.labels[i] = label;
    });
    return this.labels;
  }

  /** Removes the grid, the capsules and the list. */
  clear(): void {
    this.tiles.flat().forEach((o) => o.destroy());
    this.letters.flat().forEach((o) => o.destroy());
    this.capsules.forEach((o) => o.destroy());
    this.labels.forEach((o) => o?.destroy());
    this.strikes.forEach((o) => o.destroy());
    this.tiles = []; this.letters = []; this.capsules = []; this.labels = []; this.strikes = [];
    this.hintRing.setVisible(false);
    this.cursorBox.setVisible(false);
    this.selG.clear();
  }

  center([r, c]: Cell): [number, number] {
    return [this.x0 + c * this.cell + this.cell / 2, this.y0 + r * this.cell + this.cell / 2];
  }

  cellAt(x: number, y: number): Cell | null {
    const c = Math.floor((x - this.x0) / this.cell), r = Math.floor((y - this.y0) / this.cell);
    if (r < 0 || c < 0 || r >= this.n || c >= this.n) return null;
    return [r, c];
  }

  /** Snaps a drag from `start` toward world point (x, y) onto one of the 8 directions. */
  snapEnd(start: Cell, x: number, y: number): Cell {
    const [sx, sy] = this.center(start);
    const fx = (x - sx) / this.cell, fy = (y - sy) / this.cell;
    if (Math.hypot(fx, fy) < 0.5) return start;
    const k = Math.round(Math.atan2(fy, fx) / (Math.PI / 4));
    const dc = Math.round(Math.cos(k * Math.PI / 4)), dr = Math.round(Math.sin(k * Math.PI / 4));
    let len = Math.round(dr !== 0 && dc !== 0 ? (Math.abs(fx) + Math.abs(fy)) / 2 : Math.max(Math.abs(fx), Math.abs(fy)));
    while (len > 0) {
      const r = start[0] + dr * len, c = start[1] + dc * len;
      if (r >= 0 && r < this.n && c >= 0 && c < this.n) break;
      len--;
    }
    return [start[0] + dr * len, start[1] + dc * len];
  }

  /** The letters on the line from a to b. */
  read(a: Cell, b: Cell): string {
    return (line(a, b) ?? [a]).map(([r, c]) => this.grid[r][c]).join('');
  }

  /** A highlighter capsule from cell a to cell b on `g`. */
  capsule(g: Phaser.GameObjects.Graphics, a: Cell, b: Cell, color: number, alpha: number): void {
    const [ax, ay] = this.center(a), [bx, by] = this.center(b);
    const len = Math.hypot(bx - ax, by - ay), rad = this.cell * 0.4;
    g.setPosition(ax, ay).setRotation(Math.atan2(by - ay, bx - ax));
    g.fillStyle(color, alpha).fillRoundedRect(-rad, -rad, len + rad * 2, rad * 2, rad);
    g.lineStyle(3, 0xffffff, Math.min(1, alpha + 0.3)).strokeRoundedRect(-rad, -rad, len + rad * 2, rad * 2, rad);
  }

  /** The white selection capsule being dragged (null clears it). */
  select(a: Cell | null, b: Cell | null): void {
    this.selG.clear();
    if (a && b) this.capsule(this.selG, a, b, 0xffffff, 0.35);
  }

  /** The keyboard cursor on a cell. */
  cursor(at: Cell, show: boolean): void {
    const [x, y] = this.center(at);
    this.cursorBox.setPosition(x, y).setSize(this.cell - 2, this.cell - 2).setVisible(show);
  }

  /** A wrong line: a red capsule that fades. */
  wrong(a: Cell, b: Cell): void {
    const g = this.scene.add.graphics().setDepth(this.base + 3);
    this.capsule(g, a, b, 0xec3013, 0.45);
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 380, onComplete: () => g.destroy() });
  }

  /**
   * A found word: its capsule fades in, its letters pop one after another (with sparks in play,
   * `fx`), its label takes the colour and is struck through.
   */
  found(label: Phaser.GameObjects.Text, cells: Cell[], color: number, fx: boolean): void {
    const g = this.scene.add.graphics().setDepth(this.base + 2);
    this.capsule(g, cells[0], cells[cells.length - 1], color, 0.6);
    g.setAlpha(0);
    this.scene.tweens.add({ targets: g, alpha: 1, duration: 200 });
    this.capsules.push(g);
    cells.forEach(([r, c], i) => {
      const L = this.letters[r][c];
      this.scene.tweens.add({ targets: L, scale: 1.45, duration: 120, delay: i * 40, yoyo: true, ease: 'Quad.easeOut' });
      if (fx) {
        this.scene.time.delayedCall(i * 40, () => {
          const [x, y] = this.center([r, c]);
          burst(this.scene, x, y, [color, 0xffffff], 6, 160);
        });
      }
    });
    label.setColor('#' + color.toString(16).padStart(6, '0'));
    const strike = this.scene.add.rectangle(label.x - label.width / 2, label.y + 2, 0, 4, 0xffffff).setOrigin(0, 0.5).setDepth(this.base + 4).setVisible(this.list);
    this.strikes.push(strike);
    this.scene.tweens.add({ targets: strike, width: label.width, duration: 250 });
    this.scene.tweens.add({ targets: label, scale: 1.25, duration: 150, yoyo: true });
    label.setAlpha(0.75);
  }

  /** A missed word shown at the end: a red capsule. */
  miss(cells: Cell[]): void {
    const g = this.scene.add.graphics().setDepth(this.base + 2);
    this.capsule(g, cells[0], cells[cells.length - 1], 0xec3013, 0.45);
    this.capsules.push(g);
  }

  /** The hint ring on a cell, fading after 3.8 s. */
  hint(at: Cell): void {
    const [x, y] = this.center(at);
    this.scene.tweens.killTweensOf(this.hintRing);
    this.hintRing.setPosition(x, y).setRadius(this.cell * 0.46).setVisible(true).setAlpha(1).setScale(1);
    this.scene.tweens.add({ targets: this.hintRing, scale: 1.2, duration: 300, yoyo: true, repeat: -1 });
    this.scene.tweens.add({ targets: this.hintRing, alpha: 0.25, duration: 600, delay: 3200, onComplete: () => this.hintRing.setVisible(false) });
  }
}

/** The hint button's art: a white magnifying glass with a letter under the lens. */
export function makeHintTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists('wh-hint')) return;
  const tex = scene.textures.createCanvas('wh-hint', 96, 96)!;
  const c = tex.getContext();
  c.lineCap = 'round';
  c.strokeStyle = '#ffffff';
  c.lineWidth = 13; c.beginPath(); c.moveTo(60, 60); c.lineTo(84, 84); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); c.arc(40, 40, 26, 0, Math.PI * 2); c.fill();
  c.lineWidth = 9; c.beginPath(); c.arc(40, 40, 26, 0, Math.PI * 2); c.stroke();
  c.fillStyle = '#ffffff'; c.font = `800 30px ${FACE}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('A', 40, 42);
  tex.refresh();
}
