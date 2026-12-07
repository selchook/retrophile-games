// The table as the player sees it: the felt, the empty slots and the 52 cards, laid out from the
// piles (squared stock, waste and foundations, fanned columns that squeeze to fit) and moved there
// with flights and flips. The Play scene and the menu's live backdrop (main.ts) draw through the
// same class, so the menu shows the real game.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 is the classic Klondike table (stock,
// waste and foundations in a row over the columns, the buttons in a tray at the bottom); landscape
// 1280 x 720 has the columns in the middle at full height, the stock and the waste on the left
// over the undo button, and the foundations in a 2 x 2 block on the right over the hint and give-up
// buttons.
import Phaser from 'phaser';
import { isLandscape } from '@core';
import { CW, CH, BACK, SHADOW, faceKey, makeArt, makeFelt } from './art';

export const STOCK = 0, WASTE = 1, F0 = 2, T0 = 6;   // pile indices: 0 stock, 1 waste, 2-5 foundations (by suit), 6-12 tableau
export const MAX_PASSES = 3;
const DOWN_OFF = 22, UP_OFF = 46;
export const SH_Y = 4;                                // resting shadow offset under a card

export const suitOf = (id: number): number => Math.floor(id / 13);
export const rankOf = (id: number): number => (id % 13) + 1;
export const isRed = (id: number): boolean => suitOf(id) === 1 || suitOf(id) === 2;
export const isFound = (p: number): boolean => p >= F0 && p < T0;

export interface Geometry {
  land: boolean;
  W: number;
  H: number;
  /** Where the stock, the waste and each foundation (by suit) sit. */
  stock: [number, number];
  waste: [number, number];
  found: Array<[number, number]>;
  /** Column c's x, the columns' first card's y and the lowest a column's last card may reach. */
  tabX: (c: number) => number;
  tabY: number;
  tabBottom: number;
  /** The stock-count and deck-pass chips. */
  stockChip: [number, number];
  passChip: [number, number];
  /** The buttons (the auto-finish button takes the hint's place) and their size. */
  undo: [number, number];
  hint: [number, number];
  give: [number, number];
  btnW: number;
  btnH: number;
  /** The felt's button tray (portrait; landscape: none, H). */
  trayY: number;
  /** The middle of the play area (banners, the give-up sweep). */
  cx: number;
  cy: number;
}

/** The geometry for the orientation this run was given. */
export function geometry(): Geometry {
  if (isLandscape()) {
    return {
      land: true, W: 1280, H: 720,
      stock: [150, 182], waste: [150, 338],
      found: [[1061, 200], [1169, 200], [1061, 350], [1169, 350]],
      tabX: (c) => 620 + (c - 3) * 102, tabY: 172, tabBottom: 706,
      stockChip: [150, 450], passChip: [150, 500],
      undo: [150, 616], hint: [1115, 520], give: [1115, 616], btnW: 212, btnH: 80,
      trayY: 720, cx: 620, cy: 400,
    };
  }
  const colX = (c: number): number => 54 + c * 102;
  const TOP_Y = 206, BTN_Y = 1210;
  return {
    land: false, W: 720, H: 1280,
    stock: [colX(0), TOP_Y], waste: [colX(1), TOP_Y],
    found: [0, 1, 2, 3].map((s) => [colX(3 + s), TOP_Y] as [number, number]),
    tabX: colX, tabY: 368, tabBottom: 1114,
    stockChip: [colX(2), TOP_Y - 30], passChip: [colX(2), TOP_Y + 30],
    undo: [128, BTN_Y], hint: [360, BTN_Y], give: [592, BTN_Y], btnW: 212, btnH: 88,
    trayY: 1140, cx: 360, cy: 600,
  };
}

export interface Card { box: Phaser.GameObjects.Container; face: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image; shown: boolean }

/** What the table reads: the piles, which cards are face up and the deck pass. */
export interface TableState { piles: number[][]; up: boolean[]; passes: number }

export class Table {
  readonly G: Geometry;
  readonly cards: Card[] = [];
  readonly stockSlot: Phaser.GameObjects.Image;

  /**
   * `state` is read on every layout. `layer` (the menu's backdrop) holds every object of the table,
   * so their depths order them inside it and the whole table sits at the layer's depth.
   */
  constructor(private scene: Phaser.Scene, private state: () => TableState, private layer?: Phaser.GameObjects.Layer) {
    const G = this.G = geometry();
    makeArt(scene);
    const put = <T extends Phaser.GameObjects.GameObject>(o: T): T => { layer?.add(o); return o; };
    put(scene.add.image(0, 0, makeFelt(scene, G.W, G.H, G.trayY, G.land ? [G.cx, G.cy] : undefined)).setOrigin(0).setDepth(-10));
    // empty slots: the stock (recycle mark), the waste, a faint suit on each foundation, a K outline on each column
    this.stockSlot = put(scene.add.image(G.stock[0], G.stock[1], 'sol-slot-re').setDepth(5));
    put(scene.add.image(G.waste[0], G.waste[1], 'sol-slot').setDepth(5));
    for (let s = 0; s < 4; s++) put(scene.add.image(G.found[s][0], G.found[s][1], `sol-slot-f${s}`).setDepth(5));
    for (let c = 0; c < 7; c++) put(scene.add.image(G.tabX(c), G.tabY, 'sol-slot-k').setDepth(5));
    // the deck: every card is a container with its soft shadow and its face
    for (let id = 0; id < 52; id++) {
      const shadow = scene.add.image(0, SH_Y, SHADOW).setAlpha(0.42);
      const face = scene.add.image(0, 0, BACK);
      const box = put(scene.add.container(G.stock[0], G.stock[1], [shadow, face]).setDepth(100 + id));
      this.cards.push({ box, face, shadow, shown: false });
    }
  }

  private tabOffsets(c: number): number[] {
    const { piles, up } = this.state();
    const pile = piles[T0 + c];
    let downs = 0, ups = 0;
    pile.forEach((id, i) => { if (i < pile.length - 1) { if (up[id]) ups++; else downs++; } });
    const room = this.G.tabBottom - CH / 2 - this.G.tabY;
    let d = DOWN_OFF, u = UP_OFF;
    if (downs * d + ups * u > room) {
      // squeeze the hidden cards first, then the face-up ones
      d = downs ? Math.max(10, Math.min(DOWN_OFF, (room - ups * u) / downs)) : d;
      if (downs * d + ups * u > room) u = (room - downs * d) / Math.max(1, ups);
    }
    return pile.map((id) => (up[id] ? u : d));
  }

  posOf(pile: number, index: number): [number, number] {
    const G = this.G;
    if (pile === STOCK || pile === WASTE) {
      const k = Math.floor(Math.max(0, index) / 6);
      const [x, y] = pile === STOCK ? G.stock : G.waste;
      return [x - k, y - k];
    }
    if (isFound(pile)) {
      const k = Math.floor(Math.max(0, index) / 4);
      const [x, y] = G.found[pile - F0];
      return [x - k, y - k];
    }
    const offs = this.tabOffsets(pile - T0);
    let y = G.tabY;
    for (let i = 0; i < index; i++) y += offs[i];
    return [G.tabX(pile - T0), y];
  }

  /** Where the next card of a pile would go (the slot itself when it is empty). */
  landing(pile: number): [number, number] {
    const p = this.state().piles[pile];
    return p.length ? this.posOf(pile, p.length - 1) : this.posOf(pile, 0);
  }

  private baseDepth(pile: number): number {
    return pile === STOCK ? 100 : pile === WASTE ? 200 : isFound(pile) ? 300 : 500;
  }

  /** Moves every card to its place (flying over the rest), turning those whose side changed. */
  layout(o: { deal?: boolean; dur?: number } = {}): void {
    const { piles, up, passes } = this.state();
    let n = 0;
    piles.forEach((pile, pi) => pile.forEach((id, i) => {
      const card = this.cards[id];
      const b = card.box;
      const faceUp = pi !== STOCK && up[id];
      const [x, y] = this.posOf(pi, i);
      const depth = this.baseDepth(pi) + i;
      // squared piles (stock, waste, foundations) would stack 24 shadows into a black halo
      card.shadow.setVisible(pi >= T0 || i === 0 || i === pile.length - 1);
      this.scene.tweens.killTweensOf(b);
      this.scene.tweens.killTweensOf(card.shadow);
      const dur = o.deal ? 320 : o.dur ?? 210;
      const delay = o.deal ? n * 28 : 0;
      if (Math.abs(b.x - x) > 0.5 || Math.abs(b.y - y) > 0.5) {
        n++;
        if (dur <= 0) { b.setPosition(x, y).setDepth(depth); }
        else {
          // a moving card flies over everything and keeps its pile order
          b.setDepth(1500 + depth);
          this.scene.tweens.add({ targets: b, x, y, duration: dur, delay, ease: 'Cubic.easeOut', onComplete: () => b.setDepth(depth) });
        }
      } else b.setDepth(depth);
      if (card.shown !== faceUp) this.flip(card, id, faceUp, o.deal ? delay + dur * 0.7 : 0, dur <= 0);
      else if (b.scaleX !== 1 || b.scaleY !== 1) this.scene.tweens.add({ targets: b, scaleX: 1, scaleY: 1, duration: 170, ease: 'Back.easeOut' });
      if (card.shadow.x !== 0 || card.shadow.y !== SH_Y) this.scene.tweens.add({ targets: card.shadow, x: 0, y: SH_Y, alpha: 0.42, duration: 170 });
    }));
    const noStock = !piles[STOCK].length;
    this.stockSlot.setTexture(noStock && passes >= MAX_PASSES ? 'sol-slot-x' : 'sol-slot-re');
  }

  /** Turns a card over: it narrows to an edge, swaps its face and widens again (`now`: at once). */
  flip(card: Card, id: number, up: boolean, delay: number, now = false): void {
    const b = card.box;
    if (now) {
      card.shown = up;
      card.face.setTexture(up ? faceKey(suitOf(id), rankOf(id)) : BACK);
      b.setScale(1);
      return;
    }
    this.scene.tweens.add({
      targets: b, scaleX: 0, scaleY: 1.07, duration: 95, delay, ease: 'Quad.easeIn',
      onComplete: () => {
        card.shown = up;
        card.face.setTexture(up ? faceKey(suitOf(id), rankOf(id)) : BACK);
        this.scene.tweens.add({ targets: b, scaleX: 1, scaleY: 1, duration: 115, ease: 'Quad.easeOut' });
      },
    });
  }
}

/** A new shuffled deal: seven columns with their top card up, the rest in the stock. */
export function deal(shuffled: number[]): TableState {
  const piles: number[][] = Array.from({ length: 13 }, () => []);
  const up = new Array(52).fill(false);
  const deck = shuffled.slice();
  for (let c = 0; c < 7; c++) for (let k = 0; k <= c; k++) piles[T0 + c].push(deck.pop()!);
  for (let c = 0; c < 7; c++) up[piles[T0 + c][c]] = true;
  piles[STOCK] = deck;
  return { piles, up, passes: 1 };
}
