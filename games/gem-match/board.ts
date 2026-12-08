// The board as the player sees it: the themed backdrop with drifting orbs, the frosted-glass
// board, the gems with their specials, and the light of every pop, beam, bomb and rainbow. The
// Play scene and the menu's live backdrop (main.ts) draw through the same class, so the menu shows
// the real game.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 has the target and moves chips and the
// progress bar above the board and the hint line under it; landscape 1280 x 720 has the board on
// the left and a glass side panel on the right with the chips, the bar and the hint.
import Phaser from 'phaser';
import { isLandscape, HUD_ROW2_Y } from '@core';
import { THEMES, makeBackdrop, makeBoard, makeFx } from './art';
import { COLS, ROWS, type Special } from './logic';

export const GEM_FILES = ['red_diamond', 'blue_polygon', 'green_square', 'yellow_polygon', 'purple_diamond', 'grey_square'];
export const GEM_TINTS = [0xff4a3a, 0x3eb4ff, 0x8be03a, 0xffd23f, 0xb07cff, 0xe0e0e0];
const GEM_SIZE = [70, 70, 58, 70, 70, 58];
export const PAD = 14;

export interface Layout {
  land: boolean;
  sw: number;
  sh: number;
  /** A cell's side, the gems' scale against the portrait cell (84 px), the board's top-left. */
  S: number;
  k: number;
  X0: number;
  Y0: number;
  /** The board's centre. */
  cx: number;
  cy: number;
  /** Centre x of the side panel (landscape) or the screen (portrait). */
  col: number;
  /** The side panel's glass card (landscape): centre y and size. */
  panelY: number;
  panelW: number;
  panelH: number;
  /** The TARGET and MOVES chips: their row and the inner edges they are aligned to. */
  chipY: number;
  targetX: number;
  movesX: number;
  /** The progress bar: its fill's left edge, width and centre line. */
  barX: number;
  barW: number;
  barY: number;
  /** The hint line's glass: centre, size, text size and wrap. */
  hintY: number;
  hintW: number;
  hintH: number;
  hintSize: number;
  /** Popups (double move, chains) and the combo popup above them. */
  popY: number;
  popY2: number;
  /** The specials legend's first row (landscape side panel). */
  legendY: number;
}

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) {
    const S = 72, X0 = 120, Y0 = 112, col = 1000;
    return {
      land: true, sw: 1280, sh: 720, S, k: S / 84, X0, Y0, cx: X0 + (COLS * S) / 2, cy: Y0 + (ROWS * S) / 2, col,
      panelY: 410, panelW: 420, panelH: 560,
      chipY: 176, targetX: col - 6, movesX: col + 6,
      barX: col - 180, barW: 360, barY: 230,
      hintY: 330, hintW: 360, hintH: 80, hintSize: 24,
      popY: 290, popY2: 262, legendY: 414,
    };
  }
  const S = 84, X0 = (720 - COLS * S) / 2, Y0 = 310;
  return {
    land: false, sw: 720, sh: 1280, S, k: 1, X0, Y0, cx: 360, cy: Y0 + (ROWS * S) / 2, col: 360,
    panelY: 0, panelW: 0, panelH: 0,
    chipY: HUD_ROW2_Y, targetX: 352, movesX: 368,
    barX: 36, barW: 648, barY: Y0 - 70,
    hintY: Y0 + ROWS * S + 70, hintW: 520, hintH: 64, hintSize: 28,
    popY: Y0 - 20, popY2: Y0 - 60, legendY: 0,
  };
}

export interface Gem { color: number; special: Special; img: Phaser.GameObjects.Image; ov?: Phaser.GameObjects.Image }

/**
 * The drawing of the board. `d` is the depth base: 0 in play; the menu's backdrop passes a
 * negative one so everything sits under the theme's vignette (-50).
 */
export class GemView {
  readonly L = layout();
  readonly layer: Phaser.GameObjects.Container;
  private bg: Phaser.GameObjects.Image;
  private board: Phaser.GameObjects.Image;
  private orbs: Phaser.GameObjects.Image[] = [];
  private theme = -1;

  constructor(private scene: Phaser.Scene, private d = 0, orbs = 7) {
    const L = this.L;
    makeFx(scene);
    // backdrop of the level's colour theme, drifting orbs of light, and the frosted-glass board
    this.bg = scene.add.image(0, 0, makeBackdrop(scene, 0)).setOrigin(0).setDepth(d - 10);
    for (let i = 0; i < orbs; i++) {
      const o = scene.add.image(Phaser.Math.Between(40, L.sw - 40), Phaser.Math.Between(60, L.sh - 60), 'gm-glow').setDepth(d - 9).setBlendMode(Phaser.BlendModes.ADD)
        .setScale(Phaser.Math.Between(60, 160) / 100).setAlpha(Phaser.Math.Between(12, 26) / 100);
      scene.tweens.add({ targets: o, x: o.x + Phaser.Math.Between(-90, 90), y: o.y + Phaser.Math.Between(-140, 140), duration: Phaser.Math.Between(7000, 12000), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.orbs.push(o);
    }
    this.board = scene.add.image(L.X0 - PAD - 20, L.Y0 - PAD - 20, makeBoard(scene, 0, L.X0, L.Y0, COLS, ROWS, L.S, PAD)).setOrigin(0).setDepth(d - 5);
    this.applyTheme(0, false);
    this.layer = scene.add.container(0, 0).setDepth(d);
    const mask = scene.make.graphics({}, false).fillRect(L.X0, L.Y0, COLS * L.S, ROWS * L.S).createGeometryMask();
    this.layer.setMask(mask);
  }

  px(c: number): number { return this.L.X0 + c * this.L.S + this.L.S / 2; }
  py(r: number): number { return this.L.Y0 + r * this.L.S + this.L.S / 2; }

  /** Switches backdrop and board to the colour theme of a level, cross-fading after the first. */
  applyTheme(i: number, fade = true): void {
    if (i === this.theme) return;
    this.theme = i;
    const L = this.L, s = this.scene;
    const bgKey = makeBackdrop(s, i);
    const boardKey = makeBoard(s, i, L.X0, L.Y0, COLS, ROWS, L.S, PAD);
    const th = THEMES[i];
    this.orbs.forEach((o, k) => o.setTint(Phaser.Display.Color.HexStringToColor(th.blobs[k % th.blobs.length]).color));
    if (!fade) { this.bg.setTexture(bgKey); this.board.setTexture(boardKey); return; }
    for (const [img, key, depth] of [[this.bg, bgKey, this.d - 10], [this.board, boardKey, this.d - 5]] as const) {
      const old = s.add.image(img.x, img.y, img.texture.key).setOrigin(0).setDepth(depth + 0.5);
      img.setTexture(key);
      s.tweens.add({ targets: old, alpha: 0, duration: 700, onComplete: () => old.destroy() });
    }
  }

  /** A gem of a colour in a cell, standing `startRow` (above the board to drop in). */
  makeGem(r: number, c: number, color: number, startRow = r): Gem {
    const sz = GEM_SIZE[color] * this.L.k;
    const img = this.scene.add.image(this.px(c), this.py(startRow), `gem${color}`).setDisplaySize(sz, sz);
    this.layer.add(img);
    return { color, special: '', img };
  }

  /** Gives a gem the colour's own texture at its size (after a reshuffle). */
  recolor(gem: Gem): void {
    const sz = GEM_SIZE[gem.color] * this.L.k;
    gem.img.setTexture(`gem${gem.color}`).setDisplaySize(sz, sz);
  }

  setSpecial(gem: Gem, sp: Special): void {
    const s = this.scene, k = this.L.k;
    gem.special = sp;
    gem.ov?.destroy();
    gem.ov = undefined;
    if (sp === 'rainbow') {
      gem.color = -1;
      gem.img.setTexture('gm-rainbow').setDisplaySize(70 * k, 70 * k);
      const halo = s.add.image(gem.img.x, gem.img.y, 'gm-glow').setDisplaySize(120 * k, 120 * k).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.5);
      this.layer.addAt(halo, this.layer.getIndex(gem.img));
      gem.ov = halo;
      s.tweens.add({ targets: halo, alpha: 0.2, duration: 500, yoyo: true, repeat: -1 });
      s.tweens.add({ targets: gem.img, angle: 360, duration: 3000, repeat: -1 });
      return;
    }
    const ov = s.add.image(gem.img.x, gem.img.y, sp === 'bomb' ? 'gm-bomb' : 'gm-line').setDisplaySize(52 * k, 52 * k);
    if (sp === 'v') ov.setAngle(90);
    this.layer.add(ov);
    gem.ov = ov;
    s.tweens.add({ targets: ov, alpha: 0.45, duration: 400, yoyo: true, repeat: -1 });
  }

  moveGem(gem: Gem, r: number, c: number, ms: number, ease = 'Quad.easeOut'): Promise<void> {
    const targets = gem.ov ? [gem.img, gem.ov] : [gem.img];
    return new Promise((res) => this.scene.tweens.add({ targets, x: this.px(c), y: this.py(r), duration: ms, ease, onComplete: () => res() }));
  }

  killGem(gem: Gem): void {
    this.scene.tweens.killTweensOf(gem.img);
    gem.img.destroy();
    if (gem.ov) { this.scene.tweens.killTweensOf(gem.ov); gem.ov.destroy(); }
  }

  /** Drops every gem that is not in its cell into it; resolves when all have landed (`moved`: any did). */
  async dropAll(g: (Gem | null)[][], onMove?: () => void): Promise<void> {
    const jobs: Promise<void>[] = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const gem = g[r][c];
      if (gem && gem.img.y !== this.py(r)) {
        const dist = Math.abs(this.py(r) - gem.img.y) / this.L.S;
        jobs.push(this.moveGem(gem, r, c, 160 + dist * 45, 'Bounce.easeOut'));
      }
    }
    if (jobs.length) onMove?.();
    await Promise.all(jobs);
  }

  /** A star of light twinkles on a gem. */
  glint(gem: Gem): void {
    const k = this.L.k;
    const st = this.scene.add.image(gem.img.x - 16 * k, gem.img.y - 18 * k, 'gm-star').setDepth(this.d + 22).setScale(0).setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({ targets: st, scale: 0.45 * k, angle: 90, duration: 260, yoyo: true, ease: 'Sine.easeOut', onComplete: () => st.destroy() });
  }

  // ---------- light ----------
  glowAt(x: number, y: number, tint: number, scale: number, ms: number, depth = 19): void {
    const g = this.scene.add.image(x, y, 'gm-glow').setDepth(this.d + depth).setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setScale(scale * 0.4).setAlpha(0.95);
    this.scene.tweens.add({ targets: g, scale, alpha: 0, duration: ms, ease: 'Quad.easeOut', onComplete: () => g.destroy() });
  }

  shockAt(x: number, y: number, tint: number, scale: number, ms: number): void {
    const r = this.scene.add.image(x, y, 'gm-shock').setDepth(this.d + 28).setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setScale(0.15);
    this.scene.tweens.add({ targets: r, scale, alpha: 0, duration: ms, ease: 'Cubic.easeOut', onComplete: () => r.destroy() });
  }

  /** Crystal shards that fly out of a popped gem and fall. */
  shards(x: number, y: number, tint: number, n: number, power = 1): void {
    const s = this.scene;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Phaser.Math.Between(-30, 30) / 100;
      const d = (50 + Phaser.Math.Between(0, 70)) * power;
      const p = s.add.image(x, y, 'gm-shard').setDepth(this.d + 26).setTint(tint).setScale(0.5 + Phaser.Math.Between(0, 50) / 100).setRotation(a);
      s.tweens.add({ targets: p, x: x + Math.cos(a) * d, duration: 520, ease: 'Quad.easeOut' });
      s.tweens.add({ targets: p, y: y + Math.sin(a) * d + 60 * power, angle: p.angle + Phaser.Math.Between(-300, 300), duration: 520, ease: 'Back.easeIn' });
      s.tweens.add({ targets: p, alpha: 0, scale: 0.1, delay: 260, duration: 260, onComplete: () => p.destroy() });
    }
  }

  /** A gem bursts: glow, shards, a star now and then, then it swells white and vanishes. */
  pop(gem: Gem, chain: number, many: boolean): void {
    const s = this.scene;
    const tint = gem.color >= 0 ? GEM_TINTS[gem.color] : 0xffffff;
    this.glowAt(gem.img.x, gem.img.y, tint, 1.6 + Math.min(0.8, chain * 0.15), 380);
    this.shards(gem.img.x, gem.img.y, tint, many ? 3 : 5, 1 + Math.min(0.6, chain * 0.12));
    if (Math.random() < 0.5) {
      const st = s.add.image(gem.img.x, gem.img.y, 'gm-star').setDepth(this.d + 27).setBlendMode(Phaser.BlendModes.ADD).setScale(0.2).setTint(tint);
      s.tweens.add({ targets: st, scale: 0.75, angle: 180, alpha: 0, duration: 420, ease: 'Quad.easeOut', onComplete: () => st.destroy() });
    }
    s.tweens.killTweensOf(gem.img);
    gem.img.setTintFill(0xffffff);
    s.tweens.add({ targets: gem.ov ? [gem.img, gem.ov] : gem.img, scale: gem.img.scale * 1.35, duration: 70, onComplete: () => {
      gem.img.clearTint();
      s.tweens.add({ targets: gem.ov ? [gem.img, gem.ov] : gem.img, scale: 0, alpha: 0, duration: 150, ease: 'Quad.easeIn', onComplete: () => this.killGem(gem) });
    } });
  }

  /** A line gem fires: a beam along its row (h) or column, a glow running out from it. */
  beam(r: number, c: number, horiz: boolean, tint: number): void {
    const s = this.scene, L = this.L;
    const len = (horiz ? COLS : ROWS) * L.S + 40;
    const b = s.add.image(horiz ? L.cx : this.px(c), horiz ? this.py(r) : L.cy, 'gm-beam')
      .setDisplaySize(len, 70 * L.k).setAngle(horiz ? 0 : 90).setDepth(this.d + 30).setBlendMode(Phaser.BlendModes.ADD).setTint(tint);
    const core = s.add.image(b.x, b.y, 'gm-beam').setDisplaySize(len, 22 * L.k).setAngle(horiz ? 0 : 90).setDepth(this.d + 31).setBlendMode(Phaser.BlendModes.ADD);
    s.tweens.add({ targets: [b, core], alpha: 0, scaleY: 0.05, duration: 380, ease: 'Quad.easeIn', onComplete: () => { b.destroy(); core.destroy(); } });
    for (let i = 0; i < (horiz ? COLS : ROWS); i++) {
      const x = horiz ? this.px(i) : this.px(c), y = horiz ? this.py(r) : this.py(i);
      s.time.delayedCall(Math.abs(i - (horiz ? c : r)) * 25, () => this.glowAt(x, y, tint, 1, 260, 29));
    }
  }

  /** A bomb goes off at (x, y): shock rings, shards, a white ring and an orange bloom. */
  bomb(x: number, y: number): void {
    const s = this.scene;
    this.shockAt(x, y, 0xffb347, 3.4, 520);
    this.shards(x, y, 0xffd23f, 12, 2);
    s.time.delayedCall(90, () => this.shockAt(x, y, 0xffffff, 2.4, 420));
    const ring = s.add.graphics().setDepth(this.d + 30).setPosition(x, y);
    ring.lineStyle(8, 0xffffff, 0.9).strokeCircle(0, 0, 30);
    s.tweens.add({ targets: ring, scale: 4, alpha: 0, duration: 420, ease: 'Quad.easeOut', onComplete: () => ring.destroy() });
    const glow = s.add.image(x, y, 'gm-glow').setDepth(this.d + 29).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffb347).setScale(1);
    s.tweens.add({ targets: glow, scale: 4.2, alpha: 0, duration: 520, onComplete: () => glow.destroy() });
  }

  /** A rainbow fires at (x, y): rays to every gem of the target colour and a white bloom. */
  rainbow(x: number, y: number, cells: Array<[number, number]>, tint: number): void {
    const s = this.scene;
    const rays = s.add.graphics().setDepth(this.d + 30).setBlendMode(Phaser.BlendModes.ADD);
    for (const [r, c] of cells) {
      const tx = this.px(c), ty = this.py(r);
      rays.lineStyle(10, tint, 0.45).lineBetween(x, y, tx, ty);
      rays.lineStyle(3, 0xffffff, 0.9).lineBetween(x, y, tx, ty);
      this.glowAt(tx, ty, tint, 1.4, 420, 29);
    }
    s.tweens.add({ targets: rays, alpha: 0, duration: 420, ease: 'Quad.easeIn', onComplete: () => rays.destroy() });
    this.shockAt(x, y, 0xffffff, 5, 620);
    this.glowAt(x, y, 0xffffff, 4, 560, 29);
  }
}
