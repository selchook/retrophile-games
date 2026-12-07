// The board as the player sees it: the night-violet room, the frosted-glass board, the tray and
// its three slots, the blocks, and the beam that sweeps a cleared line. The Play scene and the
// menu's live backdrop (main.ts) draw through the same code, so the menu shows the real game.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 has the board at the top and the tray of
// three slots in a row under it; landscape 1280 x 720 has the board on the left and the tray as a
// column of three slots on the right.
import Phaser from 'phaser';
import { burst, isLandscape } from '@core';
import { makeBackdrop, makeBoard, makeFx, glass } from './art';
import { N, TINTS, type Shape } from './logic';

export interface Layout {
  land: boolean;
  sw: number;
  sh: number;
  /** A cell's side and the board's top-left corner. */
  cell: number;
  left: number;
  top: number;
  /** The tray's glass (centre and size) and its three slots (centres, glass size). */
  trayX: number;
  trayY: number;
  trayW: number;
  trayH: number;
  slots: Array<{ x: number; y: number }>;
  slotW: number;
  slotH: number;
  /** Half the width and height of a slot's touch area. */
  hitW: number;
  hitH: number;
  /** The combo badge. */
  pillX: number;
  pillY: number;
}

/** Scale of a piece resting in the tray. */
export const TRAY_SCALE = 0.48;

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) {
    const cell = 70, left = 130, top = 124;
    return {
      land: true, sw: 1280, sh: 720, cell, left, top, trayX: 1000, trayY: 404, trayW: 300, trayH: 580,
      slots: [{ x: 1000, y: 222 }, { x: 1000, y: 404 }, { x: 1000, y: 586 }], slotW: 210, slotH: 170, hitW: 140, hitH: 88,
      pillX: left + (N * cell) / 2, pillY: top - 52,
    };
  }
  const cell = 78, left = (720 - N * cell) / 2, top = 176;
  return {
    land: false, sw: 720, sh: 1280, cell, left, top, trayX: 360, trayY: 1010, trayW: 680, trayH: 250,
    slots: [{ x: 130, y: 1010 }, { x: 360, y: 1010 }, { x: 590, y: 1010 }], slotW: 200, slotH: 200, hitW: 115, hitH: 140,
    pillX: 360, pillY: top - 52,
  };
}

export class BlastView {
  readonly L = layout();

  /** `panel` false leaves out the tray and its slots (the menu's backdrop shows the board only). */
  constructor(private scene: Phaser.Scene, private depth = 0, panel = true) {
    const L = this.L;
    makeFx(scene);
    scene.add.image(0, 0, makeBackdrop(scene, L.sw, L.sh)).setOrigin(0).setDepth(depth - 10);
    scene.add.image(L.left - 38, L.top - 38, makeBoard(scene, N, L.cell)).setOrigin(0).setDepth(depth - 1);
    if (!panel) return;
    scene.add.image(L.trayX, L.trayY, glass(scene, L.trayW, L.trayH, 28)).setDepth(depth - 1);
    for (const s of L.slots) scene.add.image(s.x, s.y, glass(scene, L.slotW, L.slotH, 22)).setDepth(depth - 1).setAlpha(0.55);
  }

  /** Centre of cell (r, c). */
  cx(c: number): number { return this.L.left + c * this.L.cell + this.L.cell / 2; }
  cy(r: number): number { return this.L.top + r * this.L.cell + this.L.cell / 2; }

  /** A block of colour `color` on cell (r, c), popping in when `pop`. */
  block(r: number, c: number, color: number, pop = true): Phaser.GameObjects.Image {
    const img = this.scene.add.image(this.cx(c), this.cy(r), `blk${color}`).setDepth(this.depth + 4);
    img.setDisplaySize(this.L.cell - 4, this.L.cell - 4);
    if (pop) {
      const s = img.scale;
      img.setScale(s * 1.25);
      this.scene.tweens.add({ targets: img, scale: s, duration: 160, ease: 'Back.easeOut' });
    }
    return img;
  }

  /** A piece as a container of blocks (top-left at its origin), resting in tray slot `slot`. */
  piece(shape: Shape, color: number, slot: number): Phaser.GameObjects.Container {
    const L = this.L;
    const box = this.scene.add.container(0, 0).setDepth(this.depth + 10);
    for (const [x, y] of shape) box.add(this.scene.add.image(x * L.cell + L.cell / 2, y * L.cell + L.cell / 2, `blk${color}`).setDisplaySize(L.cell - 4, L.cell - 4));
    const p = this.trayPos(shape, slot);
    box.setPosition(p.x, p.y).setScale(TRAY_SCALE);
    return box;
  }

  /** Where a piece's top-left sits when it rests in a slot. */
  trayPos(shape: Shape, slot: number): { x: number; y: number } {
    const w = Math.max(...shape.map((p) => p[0])) + 1, h = Math.max(...shape.map((p) => p[1])) + 1;
    const s = this.L.slots[slot];
    return { x: s.x - (w * this.L.cell * TRAY_SCALE) / 2, y: s.y - (h * this.L.cell * TRAY_SCALE) / 2 };
  }

  /** The placement ring: a glow in the piece's colour spreading from where it landed. */
  ring(x: number, y: number, color: number, span: number): void {
    const ring = this.scene.add.image(x, y, 'bb-ring').setTint(TINTS[color]).setScale(0.3).setBlendMode(Phaser.BlendModes.ADD).setDepth(this.depth + 6);
    this.scene.tweens.add({ targets: ring, scale: 0.6 + span * 0.35, alpha: 0, duration: 340, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
  }

  /**
   * Clears the given rows and columns: every block shrinks and spins away (with a burst in play) and
   * a beam of light in the placed piece's colour sweeps along each line.
   */
  clearLines(rows: number[], cols: number[], color: number, board: number[][], tiles: (Phaser.GameObjects.Image | null)[][], fx = true): void {
    const s = this.scene, L = this.L;
    const cells = new Set<string>();
    rows.forEach((r) => { for (let c = 0; c < N; c++) cells.add(`${r},${c}`); });
    cols.forEach((c) => { for (let r = 0; r < N; r++) cells.add(`${r},${c}`); });
    let i = 0;
    for (const k of cells) {
      const [r, c] = k.split(',').map(Number);
      const img = tiles[r][c];
      const col = board[r][c];
      board[r][c] = -1;
      tiles[r][c] = null;
      if (!img) continue;
      const delay = (i++ % N) * 30;
      s.tweens.add({
        targets: img, scale: 0, angle: 90, delay, duration: 220, ease: 'Back.easeIn',
        onStart: () => { if (fx) burst(s, img.x, img.y, [TINTS[col], TINTS[color], 0xffffff], 8, 260); },
        onComplete: () => img.destroy(),
      });
    }
    const beam = (x: number, y: number, horiz: boolean) => {
      const b = s.add.image(x, y, 'bb-beam').setDisplaySize(N * L.cell + 40, L.cell * 1.3).setAngle(horiz ? 0 : 90).setTint(TINTS[color]).setBlendMode(Phaser.BlendModes.ADD).setDepth(this.depth + 25);
      const core = s.add.image(x, y, 'bb-beam').setDisplaySize(N * L.cell + 40, L.cell * 0.4).setAngle(horiz ? 0 : 90).setBlendMode(Phaser.BlendModes.ADD).setDepth(this.depth + 26);
      s.tweens.add({ targets: [b, core], alpha: 0, scaleY: 0.05, duration: 420, ease: 'Quad.easeIn', onComplete: () => { b.destroy(); core.destroy(); } });
    };
    rows.forEach((r) => beam(L.left + (N * L.cell) / 2, this.cy(r), true));
    cols.forEach((c) => beam(this.cx(c), L.top + (N * L.cell) / 2, false));
  }
}
