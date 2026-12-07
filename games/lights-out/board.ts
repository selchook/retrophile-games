// The board as the player sees it: the switchboard panel, the bulbs and their glows, the keyboard
// cursor and the hint ring. The Play scene and the menu's live backdrop (main.ts) draw through the
// same class, so the menu shows the real game.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 has the board in the middle and the hint
// button under it; landscape 1280 x 720 has the board on the left and a side column with the
// moves and par chips, the round's message and the hint button on the right.
import Phaser from 'phaser';
import { burst, isLandscape, rng } from '@core';

export const TEX = 120;

export interface Layout {
  land: boolean;
  /** Side of the square the bulbs fill. */
  area: number;
  /** The board's centre. */
  cx: number;
  cy: number;
  /** Centre x of the side column (landscape) or the screen (portrait). */
  col: number;
  /** The round's message (LIGHTS OUT!, OUT OF MOVES!). */
  msgY: number;
  /** The moves and par chips (landscape: in the side column; portrait: the HUD's second row). */
  chipsY: number;
  /** The hint button. */
  hintY: number;
}

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) return { land: true, area: 552, cx: 450, cy: 396, col: 1010, msgY: 130, chipsY: 262, hintY: 436 };
  return { land: false, area: 600, cx: 360, cy: 640, col: 360, msgY: 180, chipsY: 0, hintY: 1110 };
}

/** Procedural bulb textures (on / off), the glow and the hint bulb, created once per game. */
export function makeLightTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('lo-on')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  // lit: glowing amber tile
  g.fillStyle(0x7a4a00, 1).fillRoundedRect(4, 8, TEX - 8, TEX - 8, 22);
  g.fillStyle(0xffb000, 1).fillRoundedRect(4, 4, TEX - 8, TEX - 12, 22);
  g.fillStyle(0xffd23f, 1).fillRoundedRect(12, 10, TEX - 24, TEX - 28, 18);
  g.fillStyle(0xfff3b0, 1).fillCircle(TEX / 2, TEX / 2 - 4, 26);
  g.fillStyle(0xffffff, 0.9).fillCircle(TEX / 2 - 8, TEX / 2 - 12, 9);
  g.generateTexture('lo-on', TEX, TEX);
  g.clear();
  // unlit: dark glass tile
  g.fillStyle(0x05060f, 1).fillRoundedRect(4, 8, TEX - 8, TEX - 8, 22);
  g.fillStyle(0x23264a, 1).fillRoundedRect(4, 4, TEX - 8, TEX - 12, 22);
  g.fillStyle(0x161833, 1).fillRoundedRect(12, 10, TEX - 24, TEX - 28, 18);
  g.fillStyle(0x2c2f5a, 1).fillCircle(TEX / 2, TEX / 2 - 4, 26);
  g.fillStyle(0x4a4f8a, 0.6).fillCircle(TEX / 2 - 8, TEX / 2 - 12, 7);
  g.generateTexture('lo-off', TEX, TEX);
  g.clear();
  // soft glow
  for (let i = 10; i > 0; i--) g.fillStyle(0xffd23f, 0.035).fillCircle(80, 80, 8 * i);
  g.generateTexture('lo-glow', 160, 160);
  g.clear();
  // the hint button's art: a white light bulb with three rays
  g.fillStyle(0xffffff, 1).fillCircle(48, 40, 22);
  g.fillRect(36, 52, 24, 16);
  g.fillStyle(0xffffff, 0.85).fillRect(38, 70, 20, 5).fillRect(40, 77, 16, 5);
  g.fillStyle(0xb9a8ff, 1).fillCircle(40, 33, 6);
  g.lineStyle(6, 0xffffff, 1).lineBetween(48, 2, 48, 10).lineBetween(14, 16, 20, 22).lineBetween(82, 16, 76, 22);
  g.generateTexture('lo-hint', 96, 96);
  g.destroy();
}

/**
 * The switchboard behind the bulbs, painted once per orientation: a deep navy room with a faint
 * pixel grid and an amber haze, the board's dark panel with a cyan rim, rivets at its corners and
 * a row of small indicator lamps along its top edge.
 */
function room(scene: Phaser.Scene, L: Layout): string {
  const key = `lo-room-${L.land ? 'l' : 'p'}`;
  if (scene.textures.exists(key)) return key;
  const SW = L.land ? 1280 : 720, SH = L.land ? 720 : 1280;
  const tex = scene.textures.createCanvas(key, SW, SH)!;
  const c = tex.getContext();
  const bg = c.createLinearGradient(0, 0, 0, SH);
  bg.addColorStop(0, '#11132e'); bg.addColorStop(1, '#07081a');
  c.fillStyle = bg; c.fillRect(0, 0, SW, SH);
  // a pixel grid, as on an old monitor
  c.fillStyle = 'rgba(62,230,255,0.05)';
  for (let x = 0; x < SW; x += 24) c.fillRect(x, 0, 2, SH);
  for (let y = 0; y < SH; y += 24) c.fillRect(0, y, SW, 2);
  const haze = c.createRadialGradient(L.cx, L.cy, 40, L.cx, L.cy, L.area * 1.1);
  haze.addColorStop(0, 'rgba(255,176,0,0.12)'); haze.addColorStop(1, 'rgba(255,176,0,0)');
  c.fillStyle = haze; c.fillRect(0, 0, SW, SH);
  // the panel: chamfered corners, a dark face, a cyan rim (pixel steps, no blur)
  const m = 26, x0 = L.cx - L.area / 2 - m, y0 = L.cy - L.area / 2 - m, s = L.area + m * 2, k = 18;
  const panel = (i: number): Path2D => {
    const p = new Path2D();
    p.moveTo(x0 + k + i, y0 + i); p.lineTo(x0 + s - k - i, y0 + i); p.lineTo(x0 + s - i, y0 + k + i);
    p.lineTo(x0 + s - i, y0 + s - k - i); p.lineTo(x0 + s - k - i, y0 + s - i); p.lineTo(x0 + k + i, y0 + s - i);
    p.lineTo(x0 + i, y0 + s - k - i); p.lineTo(x0 + i, y0 + k + i); p.closePath();
    return p;
  };
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.save(); c.translate(0, 10); c.fill(panel(0)); c.restore();
  c.fillStyle = '#0a0b1e'; c.fill(panel(0));
  c.fillStyle = '#14163a'; c.fill(panel(8));
  c.lineWidth = 6; c.strokeStyle = '#3ee6ff'; c.stroke(panel(3));
  c.lineWidth = 2; c.strokeStyle = 'rgba(62,230,255,0.35)'; c.stroke(panel(12));
  // landscape: the console beside the board that holds the moves, the par and the hint button
  if (L.land) consolePanel(c, L.col - 180, 190, 360, 360);
  // rivets
  for (const [x, y] of [[x0 + 16, y0 + 16], [x0 + s - 16, y0 + 16], [x0 + 16, y0 + s - 16], [x0 + s - 16, y0 + s - 16]]) {
    c.fillStyle = '#05060f'; c.fillRect(x - 5, y - 4, 10, 10);
    c.fillStyle = '#7a80c8'; c.fillRect(x - 5, y - 5, 8, 8);
    c.fillStyle = '#c8ccff'; c.fillRect(x - 5, y - 5, 3, 3);
  }
  tex.refresh();
  return key;
}

/** A side console: a chamfered dark panel with a cyan rim, rivets and a row of indicator lamps. */
function consolePanel(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const k = 16;
  const p = (i: number): Path2D => {
    const q = new Path2D();
    q.moveTo(x + k + i, y + i); q.lineTo(x + w - k - i, y + i); q.lineTo(x + w - i, y + k + i); q.lineTo(x + w - i, y + h - k - i);
    q.lineTo(x + w - k - i, y + h - i); q.lineTo(x + k + i, y + h - i); q.lineTo(x + i, y + h - k - i); q.lineTo(x + i, y + k + i); q.closePath();
    return q;
  };
  c.fillStyle = 'rgba(0,0,0,0.5)'; c.save(); c.translate(0, 8); c.fill(p(0)); c.restore();
  c.fillStyle = '#0a0b1e'; c.fill(p(0));
  c.fillStyle = '#121434'; c.fill(p(7));
  c.lineWidth = 4; c.strokeStyle = 'rgba(62,230,255,0.75)'; c.stroke(p(2));
  // a divider between the readouts and the hint button
  c.fillStyle = 'rgba(62,230,255,0.25)'; c.fillRect(x + 30, y + 132, w - 60, 2);
  for (let i = 0; i < 7; i++) {
    const lx = x + w / 2 + (i - 3) * 24, lit = i % 3 !== 1;
    c.fillStyle = '#05060f'; c.fillRect(lx - 6, y + 20, 12, 12);
    c.fillStyle = lit ? '#ffd23f' : '#2c2f5a'; c.fillRect(lx - 4, y + 22, 8, 8);
  }
}

/** The bulbs of one board: their images, glows, the cursor and the hint ring. */
export class LightsView {
  readonly L: Layout;
  n = 3;
  size = 100;
  x0 = 0;
  y0 = 0;
  readonly cells: Phaser.GameObjects.Image[] = [];
  readonly glows: Phaser.GameObjects.Image[] = [];
  readonly cursorBox: Phaser.GameObjects.Rectangle;
  readonly hintRing: Phaser.GameObjects.Arc;

  /** `base` lifts every depth (the menu draws the board under its vignette, at -100). */
  constructor(private scene: Phaser.Scene, L = layout(), private base = 0) {
    this.L = L;
    makeLightTextures(scene);
    scene.add.image(0, 0, room(scene, L)).setOrigin(0).setDepth(base - 1);
    this.cursorBox = scene.add.rectangle(0, 0, 10, 10).setStrokeStyle(6, 0xff4fa3).setDepth(base + 6).setVisible(false);
    this.hintRing = scene.add.circle(0, 0, 10).setStrokeStyle(8, 0x5dff7a).setDepth(base + 7).setVisible(false);
    scene.tweens.add({ targets: this.hintRing, scale: 1.15, duration: 380, yoyo: true, repeat: -1 });
  }

  /** Scale of a bulb image for the current board. */
  get bulb(): number {
    return (this.size - 8) / TEX;
  }

  cellX(i: number): number { return this.x0 + (i % this.n) * this.size + this.size / 2; }
  cellY(i: number): number { return this.y0 + Math.floor(i / this.n) * this.size + this.size / 2; }

  /** The cell under a point, or -1 off the board. */
  cellAt(x: number, y: number): number {
    const c = Math.floor((x - this.x0) / this.size), r = Math.floor((y - this.y0) / this.size);
    if (c < 0 || r < 0 || c >= this.n || r >= this.n) return -1;
    return r * this.n + c;
  }

  /** A new n x n board with these lights on; the bulbs pop in corner to corner. */
  build(n: number, on: boolean[]): void {
    this.cells.forEach((c) => c.destroy());
    this.glows.forEach((c) => c.destroy());
    this.cells.length = 0; this.glows.length = 0;
    this.hintRing.setVisible(false);
    this.n = n;
    this.size = Math.floor(this.L.area / n);
    this.x0 = this.L.cx - (this.size * n) / 2;
    this.y0 = this.L.cy - (this.size * n) / 2;
    for (let i = 0; i < n * n; i++) {
      const x = this.cellX(i), y = this.cellY(i);
      const glow = this.scene.add.image(x, y, 'lo-glow').setDisplaySize(this.size * 1.5, this.size * 1.5).setAlpha(on[i] ? 0.9 : 0).setDepth(this.base + 1);
      const img = this.scene.add.image(x, y, on[i] ? 'lo-on' : 'lo-off').setDepth(this.base + 2);
      img.setScale(0);
      this.scene.tweens.add({ targets: img, scale: this.bulb, duration: 300, delay: (i % n + Math.floor(i / n)) * 40, ease: 'Back.easeOut' });
      this.cells.push(img);
      this.glows.push(glow);
    }
    this.hintRing.setRadius(this.size * 0.42);
  }

  /** Flips the bulbs of a press (the pressed one first), each with a pop; a light going out sparks. */
  flip(list: number[], on: boolean[]): void {
    const s = this.bulb;
    list.forEach((j, k) => {
      const img = this.cells[j];
      this.scene.time.delayedCall(k === 0 ? 0 : 50, () => {
        img.setTexture(on[j] ? 'lo-on' : 'lo-off');
        this.scene.tweens.killTweensOf(img);
        img.setScale(s * (k === 0 ? 0.8 : 0.9));
        this.scene.tweens.add({ targets: img, scale: s, duration: 220, ease: 'Back.easeOut' });
        this.scene.tweens.add({ targets: this.glows[j], alpha: on[j] ? 0.9 : 0, duration: 160 });
        if (!on[j]) burst(this.scene, img.x, img.y, [0xffd23f, 0xfff3b0], 5, 120);
      });
    });
  }

  /** The keyboard cursor on a cell (hidden unless `show`). */
  cursor(i: number, show: boolean): void {
    this.cursorBox.setSize(this.size - 4, this.size - 4).setOrigin(0.5).setPosition(this.cellX(i), this.cellY(i));
    this.cursorBox.setVisible(show);
  }

  /** The solved board's victory spin. */
  spin(): void {
    this.cells.forEach((c, k) => this.scene.tweens.add({ targets: c, angle: 360, duration: 500, delay: k * 15 }));
  }
}

/** The cells a press on i toggles on an n x n board: i and its four neighbours. */
export function cross(n: number, i: number): number[] {
  const r = Math.floor(i / n), c = i % n;
  const list = [i];
  if (r > 0) list.push(i - n);
  if (r < n - 1) list.push(i + n);
  if (c > 0) list.push(i - 1);
  if (c < n - 1) list.push(i + 1);
  return list;
}

/** The board size of a level: 3 x 3 for levels 1-2, 4 x 4 for 3-4, 5 x 5 for 5-8, then 6 x 6. */
export const sizeOf = (level: number): number => (level <= 2 ? 3 : level <= 4 ? 4 : level <= 8 ? 5 : 6);

/**
 * A level's puzzle, scrambled from the solved state by pressing random cells, so it is always
 * solvable: `on` the lights, `need` the cells that still have to be pressed (the solution).
 */
export function scramble(n: number, level: number): { on: boolean[]; need: boolean[] } {
  const on = new Array(n * n).fill(false), need = new Array(n * n).fill(false);
  const toggle = (i: number) => { for (const j of cross(n, i)) on[j] = !on[j]; };
  const k = Math.min(n * n - 2, 2 + Math.ceil(level * 0.9));
  const picks = rng.shuffle([...Array(n * n).keys()]).slice(0, k);
  for (const i of picks) { need[i] = true; toggle(i); }
  if (on.every((v) => !v)) { toggle(picks[0]); need[picks[0]] = !need[picks[0]]; }
  return { on, need };
}
