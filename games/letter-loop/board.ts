// The puzzle as the player sees it: the dusk backdrop with its floating lights, the crossword on
// its glass panel, the letter wheel, the swipe line and the word being spelled. The Play scene and
// the menu's live backdrop (main.ts) draw through the same class, so the menu shows the real game.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 stacks the crossword, the word being
// spelled, the wheel and the button row; landscape 1280 x 720 has the crossword on the left and
// the word, the wheel and the buttons in a column on the right.
import Phaser from 'phaser';
import { burst, isLandscape, txt, getLang, type Lang } from '@core';
import { buildDict, type Dict, type Puzzle } from './logic';
import { COMMON as TR_COMMON, EXTRA as TR_EXTRA } from '../../src/words/tr';
import { COMMON as EN_COMMON, EXTRA as EN_EXTRA } from '../../src/words/en';

export const INK = 0x24263a;
export const CREAM = 0xfff6e2;
export const ACCENT = 0xff8a3d;
export const GOOD = 0x3ddc84;
export const BAD = 0xff4d6d;
export const GOLD = 0xffd23f;

const dicts: Partial<Record<Lang, Dict>> = {};
/** The language's dictionary, built once per page. */
export function dictFor(lang: Lang = getLang()): Dict {
  return (dicts[lang] ??= lang === 'tr' ? buildDict(TR_COMMON, TR_EXTRA) : buildDict(EN_COMMON, EN_EXTRA));
}

export interface Layout {
  land: boolean;
  W: number;
  H: number;
  /** The crossword's area: centre x, top, width and height. */
  gridCx: number;
  gridTop: number;
  gridW: number;
  gridH: number;
  /** The word being spelled. */
  previewX: number;
  previewY: number;
  /** Popups (bonus word, already found) and banners (full word, praise). */
  msgY: number;
  bannerY: number;
  /** The wheel: centre, radius, the ring the letters sit on and a letter's radius. */
  wheelX: number;
  wheelY: number;
  wheelR: number;
  ring: number;
  letterR: number;
  /** The button row: shuffle, the bonus star and the hint. */
  btnY: number;
  shuffleX: number;
  bonusX: number;
  hintX: number;
  btnR: number;
}

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) {
    return {
      land: true, W: 1280, H: 720, gridCx: 360, gridTop: 104, gridW: 620, gridH: 576,
      previewX: 985, previewY: 140, msgY: 370, bannerY: 370,
      wheelX: 985, wheelY: 380, wheelR: 188, ring: 130, letterR: 50,
      btnY: 640, shuffleX: 790, bonusX: 985, hintX: 1180, btnR: 46,
    };
  }
  return {
    land: false, W: 720, H: 1280, gridCx: 360, gridTop: 136, gridW: 636, gridH: 500,
    previewX: 360, previewY: 690, msgY: 620, bannerY: 570,
    wheelX: 360, wheelY: 930, wheelR: 205, ring: 142, letterR: 52,
    btnY: 1196, shuffleX: 110, bonusX: 360, hintX: 610, btnR: 48,
  };
}

/** The procedural textures: a disc, a cell, a soft light, the bonus star and the two button glyphs. */
export function makeTextures(scene: Phaser.Scene): void {
  const gen = (key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void) => {
    if (scene.textures.exists(key)) return;
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    draw(g);
    g.generateTexture(key, w, h);
    g.destroy();
  };
  gen('ll-disc', 256, 256, (g) => g.fillStyle(0xffffff).fillCircle(128, 128, 127));
  gen('ll-cell', 128, 128, (g) => g.fillStyle(0xffffff).fillRoundedRect(2, 2, 124, 124, 24));
  gen('ll-dot', 64, 64, (g) => {
    for (let r = 32; r > 0; r -= 2) g.fillStyle(0xffffff, 0.05 + (1 - r / 32) * 0.12).fillCircle(32, 32, r);
  });
  gen('ll-star', 96, 96, (g) => {
    const pts: Phaser.Math.Vector2[] = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 19 : 44;
      pts.push(new Phaser.Math.Vector2(48 + Math.cos(a) * r, 50 + Math.sin(a) * r));
    }
    g.fillStyle(0xffffff).fillPoints(pts, true);
  });
  gen('ll-bulb', 96, 96, (g) => {
    g.fillStyle(0xffffff).fillCircle(48, 38, 26);
    g.fillTriangle(30, 50, 66, 50, 48, 70);
    g.fillRoundedRect(36, 64, 24, 10, 3).fillRoundedRect(38, 77, 20, 8, 3);
  });
  gen('ll-shuffle', 96, 96, (g) => {
    g.lineStyle(9, 0xffffff);
    g.beginPath();
    g.arc(48, 48, 28, Phaser.Math.DegToRad(200), Phaser.Math.DegToRad(340), false);
    g.strokePath();
    g.beginPath();
    g.arc(48, 48, 28, Phaser.Math.DegToRad(20), Phaser.Math.DegToRad(160), false);
    g.strokePath();
    g.fillStyle(0xffffff);
    g.fillTriangle(68, 22, 86, 38, 64, 44);
    g.fillTriangle(28, 74, 10, 58, 32, 52);
  });
}

export interface GridCell {
  ch: string;
  x: number;
  y: number;
  bg: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text | null;
  shown: boolean;
}

export interface WheelLetter {
  ch: string;
  slot: number;
  c: Phaser.GameObjects.Container;
  disc: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
}

/** One level's crossword and wheel. */
export class LoopView {
  readonly L: Layout;
  readonly cells = new Map<string, GridCell>();
  /** The cell keys of each word of the puzzle, in its order. */
  keys: string[][] = [];
  letters: WheelLetter[] = [];
  readonly gridLayer: Phaser.GameObjects.Container;
  readonly wheelLayer: Phaser.GameObjects.Container;
  readonly lineG: Phaser.GameObjects.Graphics;
  readonly preview: Phaser.GameObjects.Container;
  readonly previewText: Phaser.GameObjects.Text;
  private previewG: Phaser.GameObjects.Graphics;
  private n = 0;

  /** `base` lifts every depth (the menu draws the puzzle under its vignette, at -100). */
  constructor(private scene: Phaser.Scene, L = layout(), private base = 0) {
    this.L = L;
    makeTextures(scene);
    const g = scene.add.graphics().setDepth(base - 10);
    g.fillGradientStyle(0x1c3b6e, 0x1c3b6e, 0x5b2a86, 0x5b2a86, 1).fillRect(0, 0, L.W, L.H);
    // slow floating lights
    for (let i = 0; i < 14; i++) {
      const d = scene.add.image(Math.random() * L.W, Math.random() * L.H, 'll-dot').setDepth(base - 9)
        .setScale(1 + Math.random() * 3).setAlpha(0.25 + Math.random() * 0.35)
        .setTint(Phaser.Utils.Array.GetRandom([0xffffff, 0xffd6a5, 0xa0c4ff, 0xffadad]));
      scene.tweens.add({ targets: d, y: d.y - 60 - Math.random() * 80, x: d.x + (Math.random() - 0.5) * 60, duration: 6000 + Math.random() * 6000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    // the glass panel behind the crossword
    const px = L.gridCx - L.gridW / 2 - 24, pw = L.gridW + 48;
    g.fillStyle(0x000000, 0.18).fillRoundedRect(px, L.gridTop - 10, pw, L.gridH + 20, 28);
    g.lineStyle(2, 0xffffff, 0.12).strokeRoundedRect(px, L.gridTop - 10, pw, L.gridH + 20, 28);
    this.gridLayer = scene.add.container(0, 0).setDepth(base + 2);
    // the wheel's plate
    scene.add.image(L.wheelX, L.wheelY + 10, 'll-disc').setDisplaySize(L.wheelR * 2 + 10, L.wheelR * 2 + 10).setTint(0x000000).setAlpha(0.18).setDepth(base);
    scene.add.image(L.wheelX, L.wheelY, 'll-disc').setDisplaySize(L.wheelR * 2, L.wheelR * 2).setTint(0xffffff).setAlpha(0.14).setDepth(base);
    scene.add.circle(L.wheelX, L.wheelY, L.wheelR).setStrokeStyle(3, 0xffffff, 0.28).setDepth(base);
    this.lineG = scene.add.graphics().setDepth(base + 4);
    this.wheelLayer = scene.add.container(0, 0).setDepth(base + 5);
    // the word being spelled
    this.previewG = scene.add.graphics();
    this.previewText = txt(scene, 0, 0, '', { title: true, size: 46, color: '#ffffff' });
    this.preview = scene.add.container(L.previewX, L.previewY, [this.previewG, this.previewText]).setDepth(base + 6);
  }

  /** A new crossword: the cells pop in from the centre outwards (`pop`), or stand at once. */
  buildGrid(p: Puzzle, pop = true): void {
    const L = this.L;
    this.gridLayer.removeAll(true);
    this.cells.clear();
    const { rows, cols, words } = p;
    const size = Math.min(84, Math.floor(L.gridW / cols), Math.floor(L.gridH / rows));
    const gap = Math.max(4, Math.round(size * 0.08));
    const x0 = L.gridCx - (cols * size) / 2 + size / 2;
    const y0 = L.gridTop + (L.gridH - rows * size) / 2 + size / 2;
    this.keys = words.map((w) => {
      const keys: string[] = [];
      for (let i = 0; i < w.word.length; i++) {
        const r = w.r + (w.dir ? i : 0), c = w.c + (w.dir ? 0 : i);
        const k = `${r},${c}`;
        keys.push(k);
        if (!this.cells.has(k)) {
          const x = x0 + c * size, y = y0 + r * size;
          const bg = this.scene.add.image(x, y, 'll-cell').setDisplaySize(size - gap, size - gap).setTint(0xffffff).setAlpha(0.22);
          this.gridLayer.add(bg);
          this.cells.set(k, { ch: w.word[i], x, y, bg, label: null, shown: false });
        }
      }
      return keys;
    });
    let i = 0;
    if (pop) for (const cell of this.cells.values()) {
      const s = cell.bg.scale;
      cell.bg.setScale(0);
      this.scene.tweens.add({ targets: cell.bg, scale: s, duration: 260, delay: 80 + i++ * 18, ease: 'Back.easeOut' });
    }
  }

  /** A new wheel: the letters fly out from the centre to their slots. */
  buildWheel(letters: string[]): WheelLetter[] {
    const L = this.L;
    this.wheelLayer.removeAll(true);
    this.n = letters.length;
    this.letters = letters.map((ch, i) => {
      const disc = this.scene.add.image(0, 0, 'll-disc').setDisplaySize(L.letterR * 2, L.letterR * 2).setTint(CREAM);
      const label = txt(this.scene, 0, -2, ch, { title: true, size: Math.round(L.letterR * 1.04), color: '#24263a', strokeThickness: 0, shadow: false });
      const c = this.scene.add.container(0, 0, [disc, label]);
      this.wheelLayer.add(c);
      const [x, y] = this.slotPos(i);
      c.setPosition(L.wheelX, L.wheelY).setScale(0.2).setAlpha(0);
      this.scene.tweens.add({ targets: c, x, y, scale: 1, alpha: 1, duration: 380, delay: i * 50, ease: 'Back.easeOut' });
      return { ch, slot: i, c, disc, label };
    });
    return this.letters;
  }

  slotPos(slot: number): [number, number] {
    const a = -Math.PI / 2 + (slot / this.n) * Math.PI * 2;
    return [this.L.wheelX + Math.cos(a) * this.L.ring, this.L.wheelY + Math.sin(a) * this.L.ring];
  }

  letterAt(x: number, y: number, radius: number): WheelLetter | null {
    for (const l of this.letters) {
      const [lx, ly] = this.slotPos(l.slot);
      if (Phaser.Math.Distance.Between(x, y, lx, ly) <= radius) return l;
    }
    return null;
  }

  /** A letter taken into the chain: it grows and turns orange. */
  press(l: WheelLetter): void {
    this.scene.tweens.killTweensOf(l.c);
    this.scene.tweens.add({ targets: l.c, scale: 1.14, duration: 120, ease: 'Back.easeOut' });
    l.disc.setTint(ACCENT);
    l.label.setColor('#ffffff');
  }

  /** A letter let go. */
  release(l: WheelLetter): void {
    this.scene.tweens.killTweensOf(l.c);
    this.scene.tweens.add({ targets: l.c, scale: 1, duration: 140 });
    l.disc.setTint(CREAM);
    l.label.setColor('#24263a');
  }

  /** The swipe line through the chain, to the finger while dragging. */
  drawLine(chain: WheelLetter[], to: { x: number; y: number } | null): void {
    const g = this.lineG;
    g.clear();
    if (!chain.length) return;
    g.lineStyle(18, ACCENT, 0.85);
    g.beginPath();
    const pts = chain.map((l) => this.slotPos(l.slot));
    g.moveTo(pts[0][0], pts[0][1]);
    for (const [x, y] of pts.slice(1)) g.lineTo(x, y);
    if (to) g.lineTo(to.x, to.y);
    g.strokePath();
    for (const [x, y] of pts) g.fillStyle(ACCENT, 1).fillCircle(x, y, 9);
  }

  /** The word being spelled on its pill (empty hides it). */
  setPreview(word: string, color = ACCENT): void {
    this.previewText.setText(word);
    this.previewG.clear();
    if (!word) return;
    const w = Math.max(90, this.previewText.width + 48);
    this.previewG.fillStyle(0x000000, 0.25).fillRoundedRect(-w / 2, -32, w, 72, 36);
    this.previewG.fillStyle(color, 1).fillRoundedRect(-w / 2, -36, w, 72, 36);
  }

  /** The preview's letters fly into the word's cells, which then show them; `done` after the last. */
  flyWord(word: string, keys: string[], fx: boolean, done?: () => void): void {
    const startX = this.L.previewX - this.previewText.width / 2;
    const step = this.previewText.width / word.length;
    keys.forEach((k, i) => {
      const cell = this.cells.get(k)!;
      const fly = txt(this.scene, startX + step * (i + 0.5), this.L.previewY - 2, word[i], { title: true, size: 46, color: '#ffffff' }).setDepth(this.base + 20);
      this.scene.tweens.add({
        targets: fly, x: cell.x, y: cell.y, scale: 0.8, duration: 300, delay: i * 55, ease: 'Cubic.easeIn',
        onComplete: () => { fly.destroy(); this.reveal(k, GOOD, fx); if (i === keys.length - 1) done?.(); },
      });
    });
  }

  /** A cell shows its letter (a pop, and sparks in play); a shown cell just bumps. */
  reveal(k: string, tint: number, fx = true): void {
    const cell = this.cells.get(k)!;
    if (cell.shown) {
      this.scene.tweens.add({ targets: cell.bg, scale: cell.bg.scale * 1.12, duration: 90, yoyo: true });
      return;
    }
    cell.shown = true;
    const size = cell.bg.displayWidth;
    cell.bg.setTint(CREAM).setAlpha(1);
    const ink = tint === BAD ? '#d62839' : '#24263a';
    cell.label = txt(this.scene, cell.x, cell.y - 1, cell.ch, { title: true, size: Math.round(size * 0.58), color: ink, strokeThickness: 0, shadow: false });
    this.gridLayer.add(cell.label);
    const s = cell.bg.scale;
    cell.bg.setScale(s * 1.25);
    this.scene.tweens.add({ targets: cell.bg, scale: s, duration: 240, ease: 'Back.easeOut' });
    if (fx) burst(this.scene, cell.x, cell.y, [tint, 0xffffff], 6, 120);
  }

  /** A word's cells bump one after another. */
  pulse(keys: string[]): void {
    keys.forEach((k, i) => {
      const bg = this.cells.get(k)!.bg;
      this.scene.tweens.add({ targets: bg, scale: bg.scale * 1.15, duration: 110, delay: i * 40, yoyo: true });
    });
  }

  /** The letters swap slots: in to the centre, out to their new places. */
  shuffle(slots: number[]): void {
    this.letters.forEach((l, i) => {
      l.slot = slots[i];
      const [x, y] = this.slotPos(l.slot);
      this.scene.tweens.add({ targets: l.c, x: this.L.wheelX, y: this.L.wheelY, duration: 140, ease: 'Quad.easeIn', onComplete: () => {
        this.scene.tweens.add({ targets: l.c, x, y, duration: 260, ease: 'Back.easeOut' });
      } });
    });
  }

  /** The cleared grid's wave (with sparks in play). */
  wave(fx: boolean): void {
    let i = 0;
    for (const cell of this.cells.values()) {
      const targets = cell.label ? [cell.bg, cell.label] : [cell.bg];
      this.scene.tweens.add({ targets, y: '-=18', duration: 160, delay: i++ * 25, yoyo: true, ease: 'Sine.easeOut' });
      if (fx) this.scene.time.delayedCall(i * 25, () => burst(this.scene, cell.x, cell.y, [GOLD, GOOD, 0xffffff], 4, 140));
    }
  }
}
