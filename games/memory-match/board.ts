// Memory Match's table: the layout of both screen shapes, the card textures, the play mat and the
// CardTable view that deals, flips and celebrates the cards. The Play scene and the menu's live
// backdrop (main.ts) draw through it, so the backdrop is the real game. The view makes no sound;
// the Play scene plays its own.
import Phaser from 'phaser';
import { isLandscape, HUD_MARGIN, HUD_ROW2_Y, rng, type HudChipAlign } from '@core';

export const ANIMALS = [
  'bear', 'buffalo', 'chick', 'chicken', 'cow', 'crocodile', 'dog', 'duck', 'elephant', 'frog',
  'giraffe', 'goat', 'gorilla', 'hippo', 'horse', 'monkey', 'moose', 'narwhal', 'owl', 'panda',
  'parrot', 'penguin', 'pig', 'rabbit', 'rhino', 'sloth', 'snake', 'walrus', 'whale', 'zebra',
] as const;

/** Columns × rows of each level's board in portrait (landscape turns them on their side). */
export const GRIDS: Array<[number, number]> = [[3, 4], [4, 4], [4, 5], [4, 6], [5, 6], [6, 6]];
/** Online match board: 4×6 = 12 pairs, the same deck on both screens (seeded). */
export const ONLINE_GRID: [number, number] = [4, 6];

/** The card texture's size (the cards are drawn at the board's size). */
export const TW = 120;
export const TH = 156;
/** Card width over height. */
const ASPECT = 0.77;

/** Brand colours of the cards: the back's red and its darker diamonds, the gold medallion. */
export const RED = 0xec3013;
export const RED_DARK = 0xb3261e;
export const GOLD = 0xffd23f;
export const MATCH = 0x5dff7a;
export const NAVY = 0x14243a;

/**
 * A level's board: portrait is taller than wide, so a landscape screen turns the board on its
 * side (4×3, 4×4, 5×4, 6×4, 6×5, 6×6), the same pairs either way.
 */
export function gridFor(level: number, online: boolean, land = isLandscape()): [number, number] {
  const [c, r] = online ? ONLINE_GRID : GRIDS[Math.min(level - 1, GRIDS.length - 1)];
  return land ? [r, c] : [c, r];
}

export interface Pos { x: number; y: number }

export interface Layout {
  land: boolean;
  /** Centre line of the board. */
  cx: number;
  /** The board area the cards are dealt into. */
  left: number; right: number; top: number; bottom: number;
  /** Where dealt cards fly in from. */
  deckFrom: Pos;
  /** The clock chip, the pairs-and-moves chip (anchor and alignment) and the clock bar's width. */
  clock: Pos & { align: HudChipAlign };
  info: Pos & { align: HudChipAlign };
  barW: number;
  /** The MEMORIZE! call, the COMBO popup and the centre of the level-clear card. */
  msg: Pos;
  combo: Pos;
  panel: Pos;
}

/**
 * Portrait (720×1280): the board fills the middle, the clock on the second HUD row and the pairs
 * and moves under the board, as before. Landscape (1280×720): the board in the middle of the
 * screen, the clock in the left column under the score and the pairs and moves in the right one
 * under the pause button; the MEMORIZE! call and combos in the left column.
 */
export function layout(): Layout {
  if (isLandscape()) {
    return {
      land: true, cx: 640, left: 340, right: 940, top: 88, bottom: 708,
      deckFrom: { x: 640, y: 820 },
      clock: { x: HUD_MARGIN, y: HUD_ROW2_Y, align: 'left' },
      info: { x: 1280 - HUD_MARGIN, y: HUD_ROW2_Y, align: 'right' },
      barW: 220,
      msg: { x: 170, y: 380 }, combo: { x: 170, y: 250 }, panel: { x: 640, y: 398 },
    };
  }
  return {
    land: false, cx: 360, left: 20, right: 700, top: 170, bottom: 1170,
    deckFrom: { x: 360, y: 1400 },
    clock: { x: 360, y: HUD_ROW2_Y, align: 'center' },
    info: { x: 360, y: 1215, align: 'center' },
    barW: 380,
    msg: { x: 360, y: 1215 }, combo: { x: 360, y: 150 }, panel: { x: 360, y: 650 },
  };
}

/** Card back, card face and the play mat, drawn once. */
export function makeCardTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('mm-back')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  // back: brand red with a retro diamond pattern and a gold medallion
  g.fillStyle(0x000000, 0.5).fillRoundedRect(2, 6, TW - 4, TH - 6, 14);
  g.fillStyle(0xffffff).fillRoundedRect(0, 0, TW - 4, TH - 6, 14);
  g.fillStyle(RED).fillRoundedRect(6, 6, TW - 16, TH - 18, 10);
  g.fillStyle(RED_DARK);
  for (let y = 14; y < TH - 18; y += 22) for (let x = 14 + ((y / 22) % 2) * 11; x < TW - 14; x += 22) {
    g.fillTriangle(x, y - 7, x + 7, y, x - 7, y);
    g.fillTriangle(x - 7, y, x + 7, y, x, y + 7);
  }
  g.fillStyle(GOLD).fillCircle(TW / 2 - 2, TH / 2 - 3, 20);
  g.fillStyle(RED).fillCircle(TW / 2 - 2, TH / 2 - 3, 12);
  g.fillStyle(0xffffff).fillCircle(TW / 2 - 2, TH / 2 - 3, 5);
  g.generateTexture('mm-back', TW, TH);
  g.clear();
  // face: paper card
  g.fillStyle(0x000000, 0.5).fillRoundedRect(2, 6, TW - 4, TH - 6, 14);
  g.fillStyle(0xffffff).fillRoundedRect(0, 0, TW - 4, TH - 6, 14);
  g.fillStyle(0xf3f2f2).fillRoundedRect(6, 6, TW - 16, TH - 18, 10);
  g.fillStyle(0xdfe6f2).fillRoundedRect(6, TH / 2, TW - 16, TH / 2 - 12, 10);
  g.generateTexture('mm-face', TW, TH);
  g.clear();
  // a sparkle for the backdrop's matches (the core's burst sits over the menu)
  g.fillStyle(0xffffff).fillCircle(6, 6, 6);
  g.generateTexture('mm-dot', 12, 12);
  g.destroy();
}

/** The felt play mat under the board area: a deep blue cloth, faint diamonds, a stitched gold edge. */
function drawMat(scene: Phaser.Scene, L: Layout, depth: number): Phaser.GameObjects.Graphics {
  const pad = L.land ? 18 : 6;
  const x = L.left - pad, y = L.top - pad, w = L.right - L.left + pad * 2, h = L.bottom - L.top + pad * 2;
  const g = scene.add.graphics().setDepth(depth);
  g.fillStyle(0x000000, 0.35).fillRoundedRect(x + 2, y + 8, w, h, 28);
  g.fillStyle(0x1a3152, 1).fillRoundedRect(x, y, w, h, 28);
  g.fillStyle(0x203a60, 1).fillRoundedRect(x + 10, y + 10, w - 20, h - 20, 22);
  g.fillStyle(0x284774, 0.55);
  for (let yy = y + 40, k = 0; yy < y + h - 30; yy += 56, k++) {
    for (let xx = x + 40 + (k % 2) * 28; xx < x + w - 30; xx += 56) {
      g.fillTriangle(xx, yy - 9, xx + 9, yy, xx - 9, yy);
      g.fillTriangle(xx - 9, yy, xx + 9, yy, xx, yy + 9);
    }
  }
  // the stitching: short gold dashes round the cloth
  g.lineStyle(3, GOLD, 0.45);
  const r = 18, ix = x + 16, iy = y + 16, iw = w - 32, ih = h - 32;
  for (let s = ix + r; s < ix + iw - r; s += 18) g.lineBetween(s, iy, Math.min(s + 9, ix + iw - r), iy).lineBetween(s, iy + ih, Math.min(s + 9, ix + iw - r), iy + ih);
  for (let s = iy + r; s < iy + ih - r; s += 18) g.lineBetween(ix, s, ix, Math.min(s + 9, iy + ih - r)).lineBetween(ix + iw, s, ix + iw, Math.min(s + 9, iy + ih - r));
  return g;
}

export interface Card {
  c: Phaser.GameObjects.Container;
  back: Phaser.GameObjects.Image;
  face: Phaser.GameObjects.Image;
  pic: Phaser.GameObjects.Image;
  animal: string;
  up: boolean;
  done: boolean;
  busy: boolean;
}

/**
 * The cards on the table. `base` is added to every depth (the menu's backdrop sits at -100).
 * Cards are containers at base + 5; their home slot is in data 'home'.
 */
export class CardTable {
  readonly L: Layout;
  cards: Card[] = [];
  cols = 3;
  rows = 4;
  cw = 100;
  ch = 130;

  constructor(private scene: Phaser.Scene, private base = 0) {
    makeCardTextures(scene);
    this.L = layout();
    drawMat(scene, this.L, base + 1);
  }

  /**
   * Deals a deck face down into a cols × rows board (the old cards go). `animate` flies the cards
   * in from the deck with a spin; otherwise they sit in place. `onTap` is called on a pointer down.
   */
  deal(deck: string[], cols: number, rows: number, animate = true, onTap?: (card: Card, i: number) => void): Card[] {
    this.clear();
    const L = this.L;
    this.cols = cols; this.rows = rows;
    const cellW = (L.right - L.left) / cols, cellH = (L.bottom - L.top) / rows;
    this.cw = Math.min(cellW - 12, (cellH - 12) * ASPECT);
    this.ch = this.cw / ASPECT;
    const x0 = L.cx - (cellW * cols) / 2 + cellW / 2;
    const y0 = (L.top + L.bottom) / 2 - (cellH * rows) / 2 + cellH / 2;
    deck.forEach((a, i) => {
      const x = x0 + (i % cols) * cellW, y = y0 + Math.floor(i / cols) * cellH;
      const s = this.scene;
      const c = s.add.container(animate ? L.deckFrom.x : x, animate ? L.deckFrom.y : y).setDepth(this.base + 5);
      const back = s.add.image(0, 0, 'mm-back').setDisplaySize(this.cw, this.ch);
      const face = s.add.image(0, 0, 'mm-face').setDisplaySize(this.cw, this.ch).setVisible(false);
      const pic = s.add.image(0, -this.ch * 0.02, 'an-' + a).setVisible(false);
      pic.setScale(Math.min((this.cw * 0.8) / pic.width, (this.ch * 0.72) / pic.height));
      c.add([back, face, pic]);
      const card: Card = { c, back, face, pic, animal: a, up: false, done: false, busy: false };
      if (onTap) {
        c.setSize(this.cw, this.ch).setInteractive({ useHandCursor: true });
        c.on('pointerdown', () => onTap(card, i));
      }
      c.setData('home', { x, y });
      this.cards.push(card);
      if (animate) s.tweens.add({ targets: c, x, y, angle: { from: rng.int(-40, 40), to: 0 }, duration: 380, delay: i * 25, ease: 'Cubic.easeOut' });
    });
    return this.cards;
  }

  /** Removes every card. */
  clear(): void {
    this.cards.forEach((c) => c.c.destroy());
    this.cards = [];
  }

  home(card: Card): Pos {
    return card.c.getData('home') as Pos;
  }

  /** Turns a card over with a squash; `instant` shows the side at once (an opening board). */
  flip(card: Card, up: boolean, instant = false): void {
    if (!card.c.scene) return;   // a card of a board that was dealt away
    if (card.up === up && !card.busy) return;
    card.up = up;
    const s = this.scene;
    s.tweens.killTweensOf(card.c);
    const home = this.home(card);
    card.c.setPosition(home.x, home.y).setAngle(0);
    if (instant) {
      card.busy = false;
      card.c.setScale(1);
      this.show(card);
      return;
    }
    card.busy = true;
    s.tweens.add({
      targets: card.c, scaleX: 0, scaleY: 1.06, duration: 90, ease: 'Sine.easeIn',
      onComplete: () => {
        this.show(card);
        s.tweens.add({ targets: card.c, scaleX: 1, scaleY: 1, duration: 110, ease: 'Back.easeOut', onComplete: () => { card.busy = false; } });
      },
    });
  }

  private show(card: Card): void {
    card.back.setVisible(!card.up);
    card.face.setVisible(card.up);
    card.pic.setVisible(card.up);
  }

  /** A found pair: a hop and the green tint (`sparkle` adds the backdrop's own sparkles). */
  pair(a: Card, b: Card, sparkle = false): void {
    for (const c of [a, b]) {
      this.scene.tweens.add({ targets: c.c, scale: 1.18, duration: 140, yoyo: true, ease: 'Quad.easeOut', onComplete: () => c.face.setTint(0xc8ffd0) });
      if (sparkle) this.sparkle(c.c.x, c.c.y);
    }
  }

  /** A missed pair: a red tint and a shake (`settle` clears the tint before they turn back). */
  miss(a: Card, b: Card): void {
    for (const c of [a, b]) {
      c.face.setTint(0xffc8c8);
      const home = this.home(c);
      this.scene.tweens.add({ targets: c.c, x: home.x + 8, duration: 50, yoyo: true, repeat: 2 });
    }
  }

  /** Every card spins once (a cleared board). */
  spin(): void {
    this.cards.forEach((c, k) => this.scene.tweens.add({ targets: c.c, angle: 360, duration: 500, delay: k * 18, ease: 'Cubic.easeOut' }));
  }

  /** The cards fly back to the deck (the backdrop's next board). */
  sweep(then: () => void): void {
    const L = this.L, n = this.cards.length;
    this.cards.forEach((c, k) => this.scene.tweens.add({
      targets: c.c, x: L.deckFrom.x, y: L.deckFrom.y, angle: rng.int(-60, 60), duration: 360, delay: k * 14, ease: 'Cubic.easeIn',
    }));
    this.scene.time.delayedCall(n * 14 + 420, then);
  }

  /** A ring of little gold and green sparkles (cheap: a dozen images, gone in half a second). */
  sparkle(x: number, y: number): void {
    const s = this.scene;
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + Math.random() * 0.4, d = 50 + Math.random() * 40;
      const dot = s.add.image(x, y, 'mm-dot').setDepth(this.base + 8).setTint(k % 2 ? GOLD : MATCH).setScale(0.6 + Math.random() * 0.5);
      s.tweens.add({ targets: dot, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, alpha: 0, scale: 0.2, duration: 520, ease: 'Cubic.easeOut', onComplete: () => dot.destroy() });
    }
  }
}
