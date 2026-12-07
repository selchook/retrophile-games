// The tray as the player sees it: the neon-rimmed tray, its slots, the rainbow tiles and their
// numbers, and (landscape) the GOAL card showing the solved order. The Play scene and the menu's
// live backdrop (main.ts) draw through the same class, so the menu shows the real game; the rules
// (the shuffle, the moves, the score) stay in the Play scene.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 has the 640 px tray in the middle of the
// screen with the puzzle chip and END RUN under it; landscape 1280 x 720 has a 560 px tray on the
// left and a side column with the puzzle chip, the goal card and END RUN on the right.
import Phaser from 'phaser';
import { burst, isLandscape, txt, t } from '@core';
import { rainbow } from './theme';

const TEX = 128;

export interface Layout {
  land: boolean;
  /** The tray's centre and side. */
  cx: number;
  cy: number;
  board: number;
  /** Centre x of the side column (landscape) or the screen (portrait). */
  col: number;
  /** The puzzle chip, the goal card (landscape only, `goalS` 0 in portrait) and END RUN. */
  infoY: number;
  goalY: number;
  goalS: number;
  endY: number;
}

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) return { land: true, cx: 390, cy: 400, board: 560, col: 990, infoY: 150, goalY: 340, goalS: 200, endY: 540 };
  return { land: false, cx: 360, cy: 660, board: 640, col: 360, infoY: 1060, goalY: 0, goalS: 0, endY: 1160 };
}

/** The tile texture (white, tinted per tile) and the room's backdrop. */
export function makeTileTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists('sp-tile')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(0x000000, 0.55).fillRoundedRect(2, 8, TEX - 4, TEX - 8, 16);
  g.fillStyle(0xffffff).fillRoundedRect(0, 0, TEX - 4, TEX - 10, 16);
  g.fillStyle(0xd8d8d8).fillRoundedRect(8, 8, TEX - 20, TEX - 26, 12);
  g.fillStyle(0xffffff, 0.9).fillRect(14, 12, TEX - 32, 6);
  g.generateTexture('sp-tile', TEX, TEX);
  g.destroy();
  // the room: night navy with a faint diagonal glow
  for (const land of [false, true]) {
    const W = land ? 1280 : 720, H = land ? 720 : 1280;
    const tex = scene.textures.createCanvas(`sp-room-${land ? 'l' : 'p'}`, W, H)!;
    const c = tex.getContext();
    const bg = c.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#18223d'); bg.addColorStop(1, '#0a0f1e');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(62,230,255,0.035)';
    for (let x = -H; x < W; x += 56) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 18, 0); c.lineTo(x + 18 + H, H); c.lineTo(x + H, H); c.fill(); }
    tex.refresh();
  }
}

/** Rainbow colour of a tile by its solved position, so rows are easy to read. */
export function tileColor(index: number, n: number): number {
  return rainbow(index, n);
}

export interface Tile { c: Phaser.GameObjects.Container; img: Phaser.GameObjects.Image; value: number }

export class SlideView {
  readonly L: Layout;
  n = 3;
  cell = 100;
  x0 = 0;
  y0 = 0;
  readonly tiles = new Map<number, Tile>();
  private frame: Phaser.GameObjects.Graphics;
  private goal: Phaser.GameObjects.GameObject[] = [];

  /** `base` lifts every depth (the menu draws the tray under its vignette, at -100). */
  constructor(private scene: Phaser.Scene, L = layout(), private base = 0) {
    this.L = L;
    makeTileTexture(scene);
    scene.add.image(0, 0, `sp-room-${L.land ? 'l' : 'p'}`).setOrigin(0).setDepth(base - 3);
    this.frame = scene.add.graphics().setDepth(base);
  }

  /** A new tray of side n holding `grid` (grid[pos] = value, 0 the gap); tiles pop in. */
  build(n: number, grid: number[]): void {
    this.tiles.forEach((tl) => tl.c.destroy());
    this.tiles.clear();
    const { L } = this;
    this.n = n;
    this.cell = L.board / n;
    this.x0 = L.cx - L.board / 2;
    this.y0 = L.cy - L.board / 2;
    const B = L.board, f = this.frame;
    f.clear();
    f.fillStyle(0x000000, 0.55).fillRoundedRect(this.x0 - 18, this.y0 - 18, B + 36, B + 36, 20);
    f.lineStyle(6, 0x3ee6ff, 0.9).strokeRoundedRect(this.x0 - 18, this.y0 - 18, B + 36, B + 36, 20);
    f.fillStyle(0xffffff, 0.04);
    for (let p = 0; p < n * n; p++) f.fillRoundedRect(this.x0 + (p % n) * this.cell + 4, this.y0 + Math.floor(p / n) * this.cell + 4, this.cell - 8, this.cell - 8, 10);
    grid.forEach((v, pos) => {
      if (!v) return;
      const { x, y } = this.posXY(pos);
      const tl = this.makeTile(v, x, y);
      tl.c.setScale(0);
      this.scene.tweens.add({ targets: tl.c, scale: 1, duration: 260, delay: pos * 18, ease: 'Back.easeOut' });
      this.tiles.set(v, tl);
    });
    if (L.goalS) this.drawGoal();
  }

  /** A tile with its number at (x, y). */
  makeTile(v: number, x: number, y: number): Tile {
    const c = this.scene.add.container(x, y).setDepth(this.base + 5);
    const img = this.scene.add.image(0, 0, 'sp-tile').setDisplaySize(this.cell - 6, this.cell - 6).setTint(tileColor(v - 1, this.n));
    const label = this.scene.add.text(0, 2, String(v), {
      fontFamily: '"Press Start 2P", monospace', fontSize: `${Math.round(this.cell * 0.32)}px`, color: '#ffffff', stroke: '#000000', strokeThickness: 7,
    }).setOrigin(0.5);
    c.add([img, label]);
    return { c, img, value: v };
  }

  /** Landscape: the goal card in the side column, the solved tray of this size in miniature. */
  private drawGoal(): void {
    this.goal.forEach((o) => o.destroy());
    const { L, n, scene } = this;
    const S = L.goalS, x0 = L.col - S / 2, y0 = L.goalY - S / 2, s = S / n;
    const g = scene.add.graphics().setDepth(this.base + 1);
    g.fillStyle(0x000000, 0.55).fillRoundedRect(x0 - 12, y0 - 12, S + 24, S + 24, 14);
    g.lineStyle(4, 0x3ee6ff, 0.7).strokeRoundedRect(x0 - 12, y0 - 12, S + 24, S + 24, 14);
    for (let i = 0; i < n * n - 1; i++) {
      g.fillStyle(tileColor(i, n), 0.85).fillRoundedRect(x0 + (i % n) * s + 2, y0 + Math.floor(i / n) * s + 2, s - 4, s - 4, 6);
    }
    this.goal = [g, txt(scene, L.col, y0 - 38, t('goal'), { size: 26, color: '#3ee6ff' }).setDepth(this.base + 1)];
    for (let i = 0; i < n * n - 1; i++) {
      this.goal.push(scene.add.text(x0 + (i % n) * s + s / 2, y0 + Math.floor(i / n) * s + s / 2 + 1, String(i + 1), {
        fontFamily: '"Press Start 2P", monospace', fontSize: `${Math.round(s * 0.34)}px`, color: '#ffffff', stroke: '#000000', strokeThickness: 4,
      }).setOrigin(0.5).setDepth(this.base + 2));
    }
  }

  /** The goal card's GOAL heading (the menu hides it under its logo). */
  get goalLabel(): Phaser.GameObjects.Text | undefined {
    return this.goal[1] as Phaser.GameObjects.Text | undefined;
  }

  posXY(pos: number): { x: number; y: number } {
    return { x: this.x0 + (pos % this.n) * this.cell + this.cell / 2, y: this.y0 + Math.floor(pos / this.n) * this.cell + this.cell / 2 };
  }

  /** The square under a point, or -1 off the tray. */
  posAt(px: number, py: number): number {
    const c = Math.floor((px - this.x0) / this.cell), r = Math.floor((py - this.y0) / this.cell);
    if (c < 0 || r < 0 || c >= this.n || r >= this.n) return -1;
    return r * this.n + c;
  }

  /** Tile v glides onto square `pos`. */
  slideTo(v: number, pos: number, ms = 110): void {
    const tl = this.tiles.get(v)!;
    const { x, y } = this.posXY(pos);
    this.scene.tweens.killTweensOf(tl.c);
    tl.c.setScale(1);
    this.scene.tweens.add({ targets: tl.c, x, y, duration: ms, ease: 'Cubic.easeOut' });
  }

  /**
   * Tiles on their own square are solid, the others dimmed; returns whether one has just arrived
   * home (with a small burst there) when `sparks`.
   */
  markCorrect(grid: number[], sparks: boolean): boolean {
    let gained = false;
    grid.forEach((v, pos) => {
      if (!v) return;
      const tl = this.tiles.get(v)!;
      const ok = v === pos + 1;
      if (ok && !tl.c.getData('ok') && sparks) {
        const { x, y } = this.posXY(pos);
        this.scene.time.delayedCall(110, () => burst(this.scene, x, y, [tileColor(v - 1, this.n), 0xffffff], 6, 120));
        gained = true;
      }
      tl.c.setData('ok', ok);
      tl.img.setAlpha(ok ? 1 : 0.72);
    });
    return gained;
  }

  /** The solved tray: the last tile drops into the gap and every tile bounces with a burst. */
  celebrate(onLanded?: () => void): void {
    const last = this.n * this.n;
    const { x, y } = this.posXY(last - 1);
    const tl = this.makeTile(last, x, y - 200);
    tl.c.setDepth(this.base + 6).setAlpha(0);
    this.tiles.set(last, tl);
    this.scene.tweens.add({ targets: tl.c, y, alpha: 1, duration: 380, delay: 150, ease: 'Bounce.easeOut', onComplete: () => onLanded?.() });
    this.scene.time.delayedCall(600, () => {
      let k = 0;
      this.tiles.forEach((o) => {
        const d = k++ * 25;
        this.scene.tweens.add({ targets: o.c, scale: 1.12, duration: 140, yoyo: true, delay: d });
        this.scene.time.delayedCall(d, () => burst(this.scene, o.c.x, o.c.y, [0xffd23f, 0xffffff, 0x3ee6ff], 4, 160));
      });
    });
  }

  /** A banner across the tray (SOLVED!, ALL SOLVED!): a dark band, a title and a line, returned for removal. */
  banner(title: string, sub: string, subColor: string): Phaser.GameObjects.GameObject[] {
    const { scene, L } = this;
    const w = L.land ? L.board + 120 : 720;
    const band = scene.add.rectangle(L.cx, L.cy, w, 220, 0x000000, 0.75).setDepth(this.base + 29);
    const msg = txt(scene, L.cx, L.cy - 40, title, { title: true, size: 40, color: '#5dff7a' }).setDepth(this.base + 30).setScale(0);
    scene.tweens.add({ targets: msg, scale: 1, duration: 360, ease: 'Back.easeOut' });
    const line = txt(scene, L.cx, L.cy + 40, sub, { size: 28, color: subColor, wrap: w - 40 }).setDepth(this.base + 30);
    return [band, msg, line];
  }
}
