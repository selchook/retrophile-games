// The board as the player sees it: the toy room behind it, the blue frame with its holes and feet,
// the chips that drop into it, the hovering chip over the chosen column and the legend card. The
// Play scene and the menu's live backdrop (main.ts) draw through the same class, so the menu shows
// the real game.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 has the board under the HUD and the
// legend under the board; landscape 1280 x 720 has the board on the left and a side column with the
// turn chip, the legend card and the rival chips on the right.
import Phaser from 'phaser';
import { isLandscape, txt, burst } from '@core';
import { COLS, ROWS } from './ai';

export const RED = 0xec3013, YELLOW = 0xffd23f, BLUE = 0x2456d6;
export const RED_S = '#ff5a4a', YELLOW_S = '#ffd23f';

export interface Layout {
  land: boolean;
  /** Distance between neighbouring holes. */
  cell: number;
  /** A chip's size. */
  chip: number;
  /** The board's top-left corner (the first hole's cell). */
  bx: number;
  by: number;
  /** The hovering chip's resting height over the board. */
  hoverY: number;
  /** Centre x of the column with the turn chip, the legend and the hint. */
  col: number;
  statusY: number;
  /** The legend card's centre, width and height. */
  legendY: number;
  legendW: number;
  legendH: number;
  /** The rival and streak chips (landscape: in the side column; portrait: on the HUD's second row). */
  chipsY: number;
  /** The touch hint. */
  hintY: number;
  hintW: number;
}

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) {
    const cell = 80, by = 184;
    return {
      land: true, cell, chip: 70, bx: 80, by, hoverY: by - 54,
      col: 990, statusY: 184, legendY: 356, legendW: 380, legendH: 196, chipsY: 500, hintY: 628, hintW: 400,
    };
  }
  const cell = 96, by = 360;
  return {
    land: false, cell, chip: 84, bx: (720 - COLS * cell) / 2, by, hoverY: by - 62,
    col: 360, statusY: 190, legendY: by + ROWS * cell + 112, legendW: 600, legendH: 92, chipsY: 0, hintY: by + ROWS * cell + 214, hintW: 660,
  };
}

const W = (L: Layout): number => COLS * L.cell;
const H = (L: Layout): number => ROWS * L.cell;

/**
 * The room behind the board, painted once per orientation: a deep blue toy-shop gradient with
 * faint four-in-a-row dot rows, a warm glow behind the board, a table top under it and the
 * board's two feet.
 */
function room(scene: Phaser.Scene, L: Layout): string {
  const key = `c4-room-${L.land ? 'l' : 'p'}`;
  if (scene.textures.exists(key)) return key;
  const SW = L.land ? 1280 : 720, SH = L.land ? 720 : 1280;
  const tex = scene.textures.createCanvas(key, SW, SH)!;
  const c = tex.getContext();
  const bg = c.createLinearGradient(0, 0, 0, SH);
  bg.addColorStop(0, '#16245a'); bg.addColorStop(1, '#0a1230');
  c.fillStyle = bg; c.fillRect(0, 0, SW, SH);
  // faint chip rows: a red and a yellow four laid diagonally across the wallpaper
  for (let y = 30, k = 0; y < SH; y += 64, k++) {
    for (let x = (k % 2) * 32 + 16; x < SW; x += 64) {
      c.fillStyle = (x / 64 + k) % 4 < 2 ? 'rgba(236,48,19,0.06)' : 'rgba(255,210,63,0.05)';
      c.beginPath(); c.arc(x, y, 9, 0, Math.PI * 2); c.fill();
    }
  }
  const cx = L.bx + W(L) / 2, cy = L.by + H(L) / 2;
  const gl = c.createRadialGradient(cx, cy, 20, cx, cy, Math.max(W(L), H(L)) * 0.95);
  gl.addColorStop(0, 'rgba(80,130,255,0.22)'); gl.addColorStop(1, 'rgba(80,130,255,0)');
  c.fillStyle = gl; c.fillRect(0, 0, SW, SH);
  // the table top the board stands on
  const ty = L.by + H(L) + (L.land ? 22 : 40);
  const tg = c.createLinearGradient(0, ty, 0, SH);
  tg.addColorStop(0, 'rgba(6,10,34,0.0)'); tg.addColorStop(0.08, 'rgba(6,10,34,0.55)'); tg.addColorStop(1, 'rgba(6,10,34,0.75)');
  c.fillStyle = tg; c.fillRect(0, ty, SW, SH - ty);
  // the shadow under the board
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.filter = 'blur(8px)';
  c.beginPath(); c.ellipse(cx, ty + 4, W(L) * 0.58, 14, 0, 0, Math.PI * 2); c.fill();
  c.restore();
  // the feet: a blue stand on each side of the frame
  const pad = L.cell * 0.13, fh = H(L) * 0.42, fw = L.cell * 0.34;
  for (const x of [L.bx - pad - fw * 0.55, L.bx + W(L) + pad - fw * 0.45]) {
    const top = L.by + H(L) - fh + pad;
    const g = c.createLinearGradient(x, 0, x + fw, 0);
    g.addColorStop(0, '#1d47b8'); g.addColorStop(0.5, '#3b6cf0'); g.addColorStop(1, '#1638a0');
    c.fillStyle = g;
    c.beginPath(); c.roundRect(x, top, fw, fh, 10); c.fill();
    c.fillStyle = '#163aa6';
    c.beginPath(); c.roundRect(x - fw * 0.9, L.by + H(L) + pad - 4, fw * 2.8, L.cell * 0.22, 8); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.18)';
    c.fillRect(x - fw * 0.9 + 6, L.by + H(L) + pad - 2, fw * 2.8 - 12, 3);
  }
  tex.refresh();
  return key;
}

/** The blue frame with its holes cut out, glossy plastic (one texture per cell size). */
function frame(scene: Phaser.Scene, L: Layout): string {
  const key = `c4-board-${L.cell}`;
  if (scene.textures.exists(key)) return key;
  const pad = Math.round(L.cell * 0.125), w = W(L) + pad * 2, h = H(L) + pad * 2, k = L.cell / 96;
  const tex = scene.textures.createCanvas(key, w, h)!;
  const ctx = tex.getContext();
  const body = ctx.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, '#3166e8'); body.addColorStop(0.5, '#2456d6'); body.addColorStop(1, '#1b45b8');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.roundRect(0, 0, w, h, 26 * k); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.roundRect(10 * k, 6 * k, w - 20 * k, 7 * k, 4); ctx.fill();
  const r = L.chip / 2;
  ctx.fillStyle = '#000';
  for (let c = 0; c < COLS; c++) for (let rr = 0; rr < ROWS; rr++) {
    const x = pad + c * L.cell + L.cell / 2, y = pad + rr * L.cell + L.cell / 2;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath(); ctx.arc(x, y, r - 1, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    // a moulded lip round each hole: dark below, light above
    ctx.lineWidth = 5 * k;
    ctx.strokeStyle = '#0b2b8a';
    ctx.beginPath(); ctx.arc(x, y, r + 1, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2.5 * k;
    ctx.strokeStyle = 'rgba(140,175,255,0.55)';
    ctx.beginPath(); ctx.arc(x, y, r + 3.5 * k, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  }
  ctx.lineWidth = 6 * k; ctx.strokeStyle = '#0b1f66';
  ctx.beginPath(); ctx.roundRect(3 * k, 3 * k, w - 6 * k, h - 6 * k, 24 * k); ctx.stroke();
  tex.refresh();
  return key;
}

export class BoardView {
  readonly L: Layout;
  /** Each hole's chip, by cell index (c * ROWS + r, r = 0 the bottom row). */
  readonly chips: Array<Phaser.GameObjects.Image | null> = new Array(COLS * ROWS).fill(null);
  readonly hover: Phaser.GameObjects.Image;
  readonly colGlow: Phaser.GameObjects.Rectangle;

  /** `base` lifts every depth (the menu draws the board under its vignette, at -100). */
  constructor(private scene: Phaser.Scene, L = layout(), private base = 0) {
    this.L = L;
    const cx = L.bx + W(L) / 2, cy = L.by + H(L) / 2;
    scene.add.image(0, 0, room(scene, L)).setOrigin(0).setDepth(base - 1);
    // the dark slot behind the holes and the column highlight sit behind the chips; the holed
    // frame sits in front of them
    scene.add.rectangle(cx, cy, W(L) + 6, H(L) + 6, 0x0a1230).setDepth(base);
    this.colGlow = scene.add.rectangle(0, cy, L.cell - 8, H(L), 0xffffff, 0.08).setDepth(base + 1).setVisible(false);
    scene.add.image(cx, cy, frame(scene, L)).setDepth(base + 20);
    this.hover = scene.add.image(0, L.hoverY, 'chip-p').setDisplaySize(L.chip, L.chip).setDepth(base + 25).setVisible(false);
    scene.tweens.add({ targets: this.hover, y: L.hoverY - 10 * (L.cell / 96), duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  cellX(c: number): number { return this.L.bx + c * this.L.cell + this.L.cell / 2; }
  cellY(r: number): number { return this.L.by + (ROWS - 1 - r) * this.L.cell + this.L.cell / 2; }

  /** The column under a screen x, or -1. */
  colAt(x: number): number {
    const c = Math.floor((x - this.L.bx) / this.L.cell);
    return c >= 0 && c < COLS ? c : -1;
  }

  /** Moves the hovering chip and the column highlight over a column, in a side's colour. */
  setHover(col: number, who: number): void {
    this.hover.setTexture(who === 1 ? 'chip-p' : 'chip-ai').setDisplaySize(this.L.chip, this.L.chip);
    if (who === 2) this.hover.setTint(YELLOW); else this.hover.clearTint();
    this.hover.x = this.cellX(col);
    this.colGlow.x = this.hover.x;
  }

  showHover(on: boolean): void {
    this.hover.setVisible(on);
    this.colGlow.setVisible(on);
  }

  /** A side's chip image at a screen point (red for 1, yellow for 2). */
  private chipAt(x: number, y: number, who: number): Phaser.GameObjects.Image {
    const chip = this.scene.add.image(x, y, who === 1 ? 'chip-p' : 'chip-ai').setDisplaySize(this.L.chip, this.L.chip).setDepth(this.base + 10);
    if (who === 2) chip.setTint(YELLOW);
    return chip;
  }

  /** Puts a chip straight into its hole (no drop). */
  put(col: number, row: number, who: number): Phaser.GameObjects.Image {
    const chip = this.chipAt(this.cellX(col), this.cellY(row), who);
    this.chips[col * ROWS + row] = chip;
    return chip;
  }

  /** Drops a chip from over the board into its hole, bouncing; `land` runs when it settles. */
  drop(col: number, row: number, who: number, land: () => void, dust = true): Phaser.GameObjects.Image {
    const chip = this.chipAt(this.cellX(col), this.L.hoverY, who);
    this.chips[col * ROWS + row] = chip;
    const ty = this.cellY(row);
    this.scene.tweens.add({
      targets: chip, y: ty, duration: 180 + (ROWS - row) * 55, ease: 'Bounce.easeOut',
      onComplete: () => {
        if (dust) burst(this.scene, chip.x, ty + this.L.chip / 2 - 6, who === 1 ? RED : YELLOW, 6, 120);
        land();
      },
    });
    return chip;
  }

  /** The winning line pulses over the frame. */
  highlight(line: number[]): void {
    for (const i of line) {
      const c = this.chips[i];
      if (!c) continue;
      c.setDepth(this.base + 30);
      this.scene.tweens.add({ targets: c, scale: c.scale * 1.18, duration: 220, yoyo: true, repeat: 3 });
    }
  }

  /** Empties the board; `tumble` lets the chips fall off the bottom of the screen first. */
  clear(tumble = true): void {
    const below = this.scene.scale.height + 160;
    this.chips.forEach((c, i) => {
      if (!c) return;
      if (!tumble) { c.destroy(); return; }
      this.scene.tweens.add({
        targets: c, y: below + Phaser.Math.Between(0, 200), angle: Phaser.Math.Between(-90, 90), delay: (i % ROWS) * 30 + Phaser.Math.Between(0, 80),
        duration: 550, ease: 'Quad.easeIn', onComplete: () => c.destroy(),
      });
    });
    this.chips.fill(null);
  }
}

/** The legend: each side's chip and name, on a dark blue card (landscape: two rows; portrait: one). */
export class Legend {
  constructor(scene: Phaser.Scene, L: Layout, redName: string, yellowName: string, base = 0) {
    const { col, legendY: y, legendW: w, legendH: h } = L;
    const from = scene.children.list.length;
    scene.add.graphics()
      .fillStyle(0x07102e, 0.82).fillRoundedRect(col - w / 2, y - h / 2, w, h, 20)
      .lineStyle(4, BLUE, 0.95).strokeRoundedRect(col - w / 2, y - h / 2, w, h, 20)
      .fillStyle(0xffffff, 0.08).fillRoundedRect(col - w / 2 + 10, y - h / 2 + 6, w - 20, 5, 2);
    const row = (x: number, yy: number, who: number, name: string, size: number, room: number): void => {
      const img = scene.add.image(x, yy, who === 1 ? 'chip-p' : 'chip-ai').setDisplaySize(size, size);
      if (who === 2) img.setTint(YELLOW);
      const tx = txt(scene, x + size / 2 + 16, yy, name, { title: true, size: L.land ? 26 : 22, color: who === 1 ? RED_S : YELLOW_S }).setOrigin(0, 0.5);
      if (tx.width > room) tx.setScale(room / tx.width);
    };
    if (L.land) {
      row(col - w / 2 + 56, y - 44, 1, redName, 60, w - 140);
      row(col - w / 2 + 56, y + 44, 2, yellowName, 60, w - 140);
      scene.add.rectangle(col, y, w - 60, 2, BLUE, 0.9);
    } else {
      // you on the left, the rival mirrored on the right, "vs" between them
      row(col - w / 2 + 48, y, 1, redName, 56, w / 2 - 110);
      const img = scene.add.image(col + w / 2 - 48, y, 'chip-ai').setDisplaySize(56, 56).setTint(YELLOW);
      const tx = txt(scene, img.x - 44, y, yellowName, { title: true, size: 22, color: YELLOW_S }).setOrigin(1, 0.5);
      if (tx.width > w / 2 - 110) tx.setScale((w / 2 - 110) / tx.width);
      txt(scene, col, y, 'vs', { title: true, size: 18, color: '#5a6fb8' });
    }
    if (base) for (const o of scene.children.list.slice(from)) (o as unknown as Phaser.GameObjects.Components.Depth).setDepth(base);
  }
}
