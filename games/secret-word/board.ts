// The puzzle as the player sees it: the calm backdrop, the six-row board of letter tiles and the
// on-screen keyboard with its letter colours. The Play scene and the menu's live backdrop (main.ts)
// draw through the same class, so the menu shows the real game.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 stacks the clock chip, the board, the
// jokers and the keyboard; landscape 1280 x 720 has the board on the left and a side column with
// the clock chip, the jokers and the keyboard on the right.
import Phaser from 'phaser';
import { isLandscape, txt, getLang, type Lang } from '@core';
import { KEY_ROWS, TRIES, buildDict, chars, type Dict, type Mark } from './logic';
import { CREAM, INK, backdrop, makeTextures, markColor } from './art';
import { COMMON as TR_COMMON, EXTRA as TR_EXTRA } from '../../src/words/tr';
import { COMMON as EN_COMMON, EXTRA as EN_EXTRA } from '../../src/words/en';

const dicts: Partial<Record<Lang, Dict>> = {};
/** The language's dictionary, built once per page. */
export function dictFor(lang: Lang = getLang()): Dict {
  return (dicts[lang] ??= lang === 'tr' ? buildDict('tr', TR_COMMON, TR_EXTRA) : buildDict('en', EN_COMMON, EN_EXTRA));
}

export interface Layout {
  land: boolean;
  W: number;
  /** The board: centre x, top, the tile size and gap, the widest a long word may be. */
  boardCx: number;
  boardTop: number;
  tile: number;
  gap: number;
  boardMaxW: number;
  /** The keyboard: centre x, the first row's centre y, the row pitch, key height and width. */
  kbCx: number;
  kbY0: number;
  kbPitchY: number;
  keyH: number;
  kbW: number;
  /** The jokers: their row, the two buttons and the stars between them. */
  jokerY: number;
  revealX: number;
  removeX: number;
  pipsX: number;
  jokerR: number;
  /** The clock chip (its left edge) and its bar's width; the multiplier chip (its right edge). */
  timerX: number;
  timerY: number;
  timerW: number;
  multX: number;
}

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) {
    return {
      land: true, W: 1280, boardCx: 330, boardTop: 104, tile: 90, gap: 8, boardMaxW: 600,
      kbCx: 955, kbY0: 384, kbPitchY: 100, keyH: 92, kbW: 620,
      jokerY: 250, revealX: 850, removeX: 1060, pipsX: 955, jokerR: 46,
      timerX: 650, timerY: 132, timerW: 452, multX: 1264,
    };
  }
  return {
    land: false, W: 720, boardCx: 360, boardTop: 156, tile: 96, gap: 10, boardMaxW: 660,
    kbCx: 360, kbY0: 944, kbPitchY: 106, keyH: 98, kbW: 708,
    jokerY: 842, revealX: 236, removeX: 484, pipsX: 360, jokerR: 46,
    timerX: 16, timerY: 114, timerW: 532, multX: 704,
  };
}

export interface Tile {
  c: Phaser.GameObjects.Container;
  img: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
}

export interface Key {
  ch: string;
  c: Phaser.GameObjects.Container;
  img: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
}

/** The board of one word and the keyboard. */
export class WordBoard {
  readonly L: Layout;
  readonly boardLayer: Phaser.GameObjects.Container;
  rows: Phaser.GameObjects.Container[] = [];
  tiles: Tile[][] = [];
  tileSize: number;
  len = 4;
  readonly keys = new Map<string, Key>();
  enterKey?: Phaser.GameObjects.Container;
  backKey?: Phaser.GameObjects.Container;

  /**
   * `base` lifts every depth (the menu draws the board under its vignette, at -100); `keyboard`
   * false leaves the keyboard out (the portrait menu, where it would sit behind the bottom row).
   */
  constructor(private scene: Phaser.Scene, L = layout(), private base = 0, keyboard = true) {
    this.L = L;
    this.tileSize = L.tile;
    makeTextures(scene);
    backdrop(scene, base ? 12 : 16, base);
    this.boardLayer = scene.add.container(0, 0).setDepth(base + 2);
    if (keyboard) this.buildKeyboard(getLang());
  }

  get boardH(): number { return TRIES * this.L.tile + (TRIES - 1) * this.L.gap; }
  get boardMid(): number { return this.L.boardTop + this.boardH / 2; }

  private buildKeyboard(lang: Lang): void {
    const L = this.L;
    const rows = KEY_ROWS[lang];
    // the bottom row also holds Enter and Backspace, 1.5 keys wide each
    const units = Math.max(...rows.map((r, i) => chars(r).length + (i === rows.length - 1 ? 3 : 0)));
    const pitch = L.kbW / units;
    const kw = pitch - 6;
    rows.forEach((r, ri) => {
      const letters = chars(r);
      const last = ri === rows.length - 1;
      const rowUnits = letters.length + (last ? 3 : 0);
      let x = L.kbCx - (rowUnits * pitch) / 2;
      const y = L.kbY0 + ri * L.kbPitchY;
      if (last) {
        this.enterKey = this.specialKey(x + pitch * 0.75, y, pitch * 1.5 - 6, 'sw-enter');
        x += pitch * 1.5;
      }
      for (const ch of letters) {
        const img = this.scene.add.image(0, 0, 'sw-key').setDisplaySize(kw, L.keyH).setTint(0xe8ebf7);
        const label = txt(this.scene, 0, -4, ch, { title: true, size: Math.round(L.keyH * 0.37), color: INK, strokeThickness: 0, shadow: false });
        const c = this.scene.add.container(x + pitch / 2, y, [img, label]).setDepth(this.base + 4).setSize(kw + 6, L.keyH + 8);
        this.keys.set(ch, { ch, c, img, label });
        x += pitch;
      }
      if (last) this.backKey = this.specialKey(x + pitch * 0.75, y, pitch * 1.5 - 6, 'sw-back');
    });
  }

  private specialKey(x: number, y: number, w: number, icon: string): Phaser.GameObjects.Container {
    const img = this.scene.add.image(0, 0, 'sw-wide').setDisplaySize(w, this.L.keyH).setTint(0x7c86b8);
    const ic = this.scene.add.image(0, -4, icon).setDisplaySize(44, 44);
    return this.scene.add.container(x, y, [img, ic]).setDepth(this.base + 4).setSize(w + 6, this.L.keyH + 8);
  }

  /** A fresh board of empty slots for a word of `len` letters; the slots pop in. */
  build(len: number, pop = true): void {
    const L = this.L;
    this.len = len;
    this.boardLayer.removeAll(true);
    this.rows = [];
    this.tiles = [];
    this.tileSize = len >= 6 ? Math.min(L.tile, Math.floor((L.boardMaxW - (len - 1) * L.gap) / len)) : L.tile;
    const s = this.tileSize;
    const x0 = -((len - 1) * (s + L.gap)) / 2;
    for (let r = 0; r < TRIES; r++) {
      const y = L.boardTop + s / 2 + r * (L.tile + L.gap);
      const rc = this.scene.add.container(L.boardCx, y);
      const rowTiles: Tile[] = [];
      for (let i = 0; i < len; i++) {
        const img = this.scene.add.image(0, 3, 'sw-slot').setDisplaySize(s, s * 136 / 128);
        const label = txt(this.scene, 0, -1, '', { title: true, size: Math.round(s * 0.56), color: INK, strokeThickness: 0, shadow: false });
        const c = this.scene.add.container(x0 + i * (s + L.gap), 0, [img, label]);
        rc.add(c);
        rowTiles.push({ c, img, label });
        if (pop) {
          c.setScale(0);
          this.scene.tweens.add({ targets: c, scale: 1, duration: 260, delay: 60 + (r * len + i) * 14, ease: 'Back.easeOut' });
        }
      }
      this.boardLayer.add(rc);
      this.rows.push(rc);
      this.tiles.push(rowTiles);
    }
  }

  /** Paints one tile: an empty slot, a typed letter (mark -1) or a marked letter. */
  paintTile(r: number, i: number, ch: string | null, mark: number): void {
    const tl = this.tiles[r][i];
    const s = this.tileSize;
    if (!ch) {
      tl.img.setTexture('sw-slot').clearTint().setDisplaySize(s, s * 136 / 128);
      tl.label.setText('');
      return;
    }
    tl.img.setTexture('sw-tile').setDisplaySize(s, s * 136 / 128).setTint(mark < 0 ? CREAM : markColor(mark));
    tl.label.setText(ch).setColor(mark < 0 ? INK : '#ffffff');
  }

  /** A typed letter pops into its tile. */
  typed(r: number, i: number, ch: string): void {
    this.paintTile(r, i, ch, -1);
    const tl = this.tiles[r][i];
    this.scene.tweens.killTweensOf(tl.c);
    tl.c.setScale(1.18);
    this.scene.tweens.add({ targets: tl.c, scale: 1, duration: 160, ease: 'Back.easeOut' });
  }

  /**
   * The row's tiles flip one after another and show their marks at mid-flip; `onFlip(i)` as each
   * starts (the click), `done` after the last.
   */
  flip(r: number, guess: string[], marks: Mark[], onFlip: (i: number) => void, done: () => void): void {
    const step = 190;
    guess.forEach((ch, i) => {
      const tl = this.tiles[r][i];
      this.scene.tweens.killTweensOf(tl.c);
      tl.c.setScale(1);
      this.scene.tweens.add({
        targets: tl.c, scaleY: 0, duration: 120, delay: i * step, ease: 'Quad.easeIn',
        onStart: () => onFlip(i),
        onComplete: () => {
          this.paintTile(r, i, ch, marks[i]);
          this.scene.tweens.add({
            targets: tl.c, scaleY: 1, duration: 140, ease: 'Quad.easeOut',
            onComplete: () => { if (i === guess.length - 1) done(); },
          });
        },
      });
    });
  }

  /** A solved row bounces in a wave; `each(i, x, y)` as each tile jumps (the sparks in play). */
  bounce(r: number, each?: (i: number, x: number, y: number) => void): void {
    const rc = this.rows[r], s = this.tileSize;
    this.tiles[r].forEach((tl, i) => {
      this.scene.tweens.add({ targets: tl.c, y: -s * 0.32, duration: 170, delay: i * 80, yoyo: true, ease: 'Sine.easeOut' });
      if (each) this.scene.time.delayedCall(i * 80 + 120, () => each(i, rc.x + tl.c.x, rc.y - s * 0.3));
    });
  }

  /** A key in the colour of the best mark its letter has had (none: plain). */
  paintKey(k: Key, m: Mark | undefined): void {
    if (m === undefined) {
      k.img.setTint(0xe8ebf7);
      k.label.setColor(INK).setAlpha(1);
    } else {
      k.img.setTint(m === 0 ? 0x3f4560 : markColor(m));
      k.label.setColor('#ffffff').setAlpha(m === 0 ? 0.55 : 1);
    }
  }

  /** Every key from the letters' marks; `pop` bumps the keys that changed. */
  refreshKeys(state: Map<string, Mark>, pop = false): void {
    for (const k of this.keys.values()) {
      const before = k.img.tintTopLeft;
      this.paintKey(k, state.get(k.ch));
      if (pop && before !== k.img.tintTopLeft) this.scene.tweens.add({ targets: k.c, scale: 1.12, duration: 90, yoyo: true });
    }
  }

  /** The board slides up and fades, then comes back empty for `then`. */
  leave(then: () => void, alive: () => boolean = () => true): void {
    this.scene.tweens.add({
      targets: this.boardLayer, alpha: 0, y: -30, duration: 240, ease: 'Quad.easeIn',
      onComplete: () => {
        if (!alive()) return;
        this.boardLayer.setAlpha(1).setY(0);
        then();
      },
    });
  }
}
