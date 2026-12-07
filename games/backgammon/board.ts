// The board as the player sees it: its geometry in both shapes, the painted board, where a checker
// stands, and a small table that plays real turns for the menu's live backdrop (main.ts). The
// Play scene draws through the same geometry, so the menu shows the real game.
//
// Two layouts (game.json "adaptive"): landscape 1280 x 720 has the board on the left and a panel
// on the right (pips, score, undo and done); portrait 720 x 1280 fits the same board, 24 points
// across, to the phone's width, with the scoreboard pill above it and the panel and the buttons
// under it.
import Phaser from 'phaser';
import { isLandscape } from '@core';
import { makeArt, makeBoard, CK_FILL, DIE_FILL, type BoardGeometry } from './art';
import { BAR, OFF, initial, apply, rollDice, diceList, chooseTurn, result, other, type Pos, type Side } from './rules';

export interface Geometry extends BoardGeometry {
  /** Scale of the sizes drawn round the board (dice, bar spacing, tray slabs) against landscape. */
  S: number;
  /** A borne-off checker's slab in the tray: its size and the spacing of the stack. */
  SLABW: number; SLABH: number; SLAB: number;
}

const LAND: Geometry = {
  FX0: 30, FX1: 1050, FY0: 96, FY1: 704,
  IX0: 48, IX1: 1032, IY0: 114, IY1: 686,
  BAR0: 510, BAR1: 570, BARX: 540,
  TRAY0: 1058, TRAY1: 1132, TRAYX: 1095,
  PW: 77, TRI: 250, CK: 64, MIDY: 400,
  S: 1, SLABW: 58, SLABH: 14, SLAB: 17,
};

// 12 points of 48 px, a 36 px bar and a 48 px tray across 720 px; the halves are as tall as in
// landscape (250 px points), so stacks of five stand as they do there.
const PORT: Geometry = {
  FX0: 6, FX1: 642, FY0: 186, FY1: 862,
  IX0: 18, IX1: 630, IY0: 204, IY1: 844,
  BAR0: 306, BAR1: 342, BARX: 324,
  TRAY0: 648, TRAY1: 696, TRAYX: 672,
  PW: 48, TRI: 250, CK: 42, MIDY: 524,
  S: 42 / 64, SLABW: 40, SLABH: 10, SLAB: 15,
};

/** The board geometry of this run (the orientation is chosen once at boot). */
export const G: Geometry = { ...LAND };

/** Sets G for the orientation of this run; called before the board is drawn. */
export function setGeometry(): void {
  Object.assign(G, isLandscape() ? LAND : PORT);
}

/**
 * Points are drawn in the local player's own numbering: 1..6 bottom right (home), 7..12 bottom
 * left, 13..18 top left, 19..24 top right; the local player moves counter-clockwise towards the
 * bottom right and bears off into the tray on the right.
 */
export function pointX(v: number): number {
  if (v <= 6) return G.IX1 - (v - 0.5) * G.PW;
  if (v <= 12) return G.BAR0 - (v - 6.5) * G.PW;
  if (v <= 18) return G.IX0 + (v - 12.5) * G.PW;
  return G.BAR1 + (v - 18.5) * G.PW;
}
export const isTop = (v: number): boolean => v >= 13;

/** The painted board (walnut box, felt, inlaid points, bar with hinges, trays, numbers). */
export function drawBoard(scene: Phaser.Scene, numbers = true): Phaser.GameObjects.Image {
  setGeometry();
  makeArt(scene);
  return scene.add.image(0, 0, makeBoard(scene, G, pointX, numbers)).setOrigin(0).setDepth(0);
}

/** Size a checker sprite (its texture has room for a shadow). */
export function checkerSize(img: Phaser.GameObjects.Image): Phaser.GameObjects.Image {
  return img.setDisplaySize(G.CK / CK_FILL, G.CK / CK_FILL);
}

/** A die's display size (its texture has room for a shadow). */
export const dieSize = (): number => (58 * G.S) / DIE_FILL;

/** Where checker k of n on `loc` stands, for `side`, seen by `mine` (whose home is bottom right). */
export function slotAt(mine: Side, side: Side, loc: number, k: number, n: number): { x: number; y: number } {
  const me = side === mine;
  if (loc === BAR) {
    const sp = n <= 1 ? 0 : Math.min(40 * G.S, (200 * G.S) / (n - 1));
    const o = 56 * G.S;
    return { x: G.BARX, y: me ? G.MIDY + o + k * sp : G.MIDY - o - k * sp };
  }
  if (loc === OFF) return { x: G.TRAYX, y: me ? G.IY1 - 10 - k * G.SLAB : G.IY0 + 10 + k * G.SLAB };
  const v = me ? loc : 25 - loc;
  // stacks stay inside their half of the board: five checkers already close up a little
  const sp = n <= 1 ? 0 : Math.min(G.CK, (G.MIDY - G.IY0 - 14 - G.CK) / (n - 1));
  const y = isTop(v) ? G.IY0 + G.CK / 2 + k * sp : G.IY1 - G.CK / 2 - k * sp;
  return { x: pointX(v), y };
}

/**
 * The menu's live backdrop: two computer players on the real board, inside a layer under the
 * menu (depth -100). It opens mid-game (a few turns played at once), then rolls the real dice and
 * plays each turn checker by checker with the game's own AI; a finished game starts over.
 */
export class DemoTable {
  private pos: Pos = initial();
  private sprites: Phaser.GameObjects.Image[][][] = [[], []];
  private dice: Phaser.GameObjects.Image[] = [];
  private turn: Side = 0;

  constructor(private scene: Phaser.Scene, private layer: Phaser.GameObjects.Layer) {
    layer.add(drawBoard(scene, false));
    this.fastForward(10 + Math.floor(Math.random() * 8));
    this.place();
    scene.time.delayedCall(700, () => this.next());
  }

  private add<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.layer.add(o);
    return o;
  }

  /** Plays `turns` turns at once (no animation): the backdrop opens on a game under way. */
  private fastForward(turns: number): void {
    for (let i = 0; i < turns; i++) {
      for (const m of chooseTurn(this.pos, this.turn, rollDice(), 4)) this.pos = apply(this.pos, this.turn, m);
      if (result(this.pos, this.turn)) { this.pos = initial(); this.turn = 0; return; }
      this.turn = other(this.turn);
    }
  }

  /** Moves every checker sprite to its place (tweened when `ms` > 0). */
  private place(ms = 0): void {
    for (const side of [0, 1] as Side[]) {
      const want = this.pos.p[side];
      const st = (this.sprites[side] ??= []);
      const spare: Phaser.GameObjects.Image[] = [];
      for (let loc = 0; loc <= 25; loc++) {
        st[loc] ??= [];
        while (st[loc].length > want[loc]) spare.push(st[loc].pop()!);
      }
      for (let loc = 0; loc <= 25; loc++) {
        while (st[loc].length < want[loc]) {
          st[loc].push(spare.pop() ?? checkerSize(this.add(this.scene.add.image(G.BARX, G.MIDY, side ? 'bg-b' : 'bg-w'))));
        }
      }
      spare.forEach((s) => s.destroy());
      for (let loc = 0; loc <= 25; loc++) {
        const n = st[loc].length;
        st[loc].forEach((s, k) => {
          const p = slotAt(0, side, loc, k, n);
          const off = loc === OFF;
          if (Math.abs(s.x - p.x) < 0.5 && Math.abs(s.y - p.y) < 0.5) return;
          s.setDepth(off ? 1 : 2 + k * 0.01);
          const land = () => {
            if (off) s.setTexture(`bg-slab-${side ? 'b' : 'w'}`).setDisplaySize(G.SLABW, G.SLABH);
            else checkerSize(s.setTexture(side ? 'bg-b' : 'bg-w'));
          };
          if (ms <= 0) { s.setPosition(p.x, p.y); land(); return; }
          s.setDepth(5);
          this.scene.tweens.add({ targets: s, x: p.x, y: p.y, duration: ms, ease: 'Cubic.easeInOut', onComplete: () => { s.setDepth(off ? 1 : 2 + k * 0.01); land(); } });
        });
      }
    }
  }

  /** One turn: the dice tumble onto the mover's half, then the AI's steps play one by one. */
  private next(): void {
    if (!this.scene.sys.isActive()) return;
    const side = this.turn, roll = rollDice();
    this.dice.forEach((d) => d.destroy());
    const vals = diceList(roll);
    const cx = side === 0 ? (G.BAR1 + G.IX1) / 2 : (G.IX0 + G.BAR0) / 2;
    const gap = (vals.length === 4 ? 66 : 80) * G.S;
    this.dice = vals.map((v, i) => {
      const x = cx + (i - (vals.length - 1) / 2) * gap;
      const d = this.add(this.scene.add.image(x + (side === 0 ? 120 : -120) * G.S, G.MIDY, `die-${side ? 'red' : 'white'}-${v}`))
        .setDisplaySize(dieSize(), dieSize()).setDepth(6).setAngle(Phaser.Math.Between(-12, 12));
      this.scene.tweens.add({ targets: d, x, angle: (side === 0 ? -1 : 1) * 360 + d.angle, duration: 420, ease: 'Cubic.easeOut' });
      return d;
    });
    const steps = chooseTurn(this.pos, side, roll, 3);
    const left = vals.slice();
    steps.forEach((m, i) => {
      this.scene.time.delayedCall(700 + i * 420, () => {
        this.pos = apply(this.pos, side, m);
        const k = left.indexOf(m.die);
        if (k >= 0) left.splice(k, 1);
        // the dice used this turn grey out, from the right as in play
        const rest = left.slice();
        for (let j = vals.length - 1; j >= 0; j--) {
          const u = rest.indexOf(vals[j]);
          if (u >= 0) { rest.splice(u, 1); this.dice[j]?.setAlpha(1).clearTint(); } else this.dice[j]?.setAlpha(0.35).setTint(0x888888);
        }
        this.place(300);
      });
    });
    this.scene.time.delayedCall(700 + steps.length * 420 + 500, () => {
      if (!this.scene.sys.isActive()) return;
      if (result(this.pos, side)) {
        // a finished game: a breath, then the checkers go back and a new one begins
        this.scene.time.delayedCall(1600, () => {
          this.pos = initial();
          this.turn = 0;
          this.fastForward(4);
          this.place(500);
          this.scene.time.delayedCall(900, () => this.next());
        });
        return;
      }
      this.turn = other(side);
      this.next();
    });
  }
}
