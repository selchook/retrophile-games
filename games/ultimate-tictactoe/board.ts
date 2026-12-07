// The board as the player sees it: the violet room behind it, the big board with its nine small
// boards, the marks, the glowing frames round the boards that may be played, the cursor and ghost
// mark, a won board's dimmed cells and big mark, the winning line across the big board, and the
// legend card. The Play scene and the menu's live backdrop (main.ts) draw through the same classes,
// so the menu shows the real game.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 has the board under the HUD and the legend
// under the board; landscape 1280 x 720 has the board on the left and a side column with the turn
// chip, the legend card and the rival chips on the right.
import Phaser from 'phaser';
import { isLandscape, txt } from '@core';

export const X_COL = 0xff4fa3, O_COL = 0x3ee6ff;

export interface Layout {
  land: boolean;
  /** The big board's top-left corner. */
  bx: number;
  by: number;
  /** A small board's size, the gap between small boards, a cell and a mark. */
  sb: number;
  gap: number;
  cell: number;
  mark: number;
  /** Centre x of the column with the turn chip, the legend and the hint. */
  col: number;
  statusY: number;
  /** The round banner (portrait: the status slot over the board; landscape: the side column's). */
  bannerY: number;
  /** The legend card's centre, width and height. */
  legendY: number;
  legendW: number;
  legendH: number;
  /** The rival and streak chips (landscape: in the side column; portrait: on the HUD's second row). */
  chipsY: number;
  hintY: number;
  hintW: number;
}

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) {
    const sb = 186, gap = 10, W = sb * 3 + gap * 2;
    return {
      land: true, sb, gap, cell: sb / 3, mark: 46, bx: 380 - W / 2, by: 112,
      col: 990, statusY: 176, bannerY: 176, legendY: 352, legendW: 380, legendH: 196, chipsY: 500, hintY: 620, hintW: 400,
    };
  }
  const sb = 222, gap = 12, W = sb * 3 + gap * 2, by = 280;
  return {
    land: false, sb, gap, cell: sb / 3, mark: 54, bx: 15, by,
    col: 360, statusY: 200, bannerY: 140, legendY: by + W + 85, legendW: W, legendH: 100, chipsY: 0, hintY: by + W + 185, hintW: 660,
  };
}

/** The X and O mark textures (made once). */
export function makeMarkTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('ut-x')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  // X: two thick strokes with a dark outline
  g.lineStyle(26, 0x000000, 0.5).lineBetween(22, 22, 106, 106).lineBetween(106, 22, 22, 106);
  g.lineStyle(18, X_COL, 1).lineBetween(22, 22, 106, 106).lineBetween(106, 22, 22, 106);
  g.lineStyle(6, 0xffffff, 0.45).lineBetween(26, 24, 60, 58).lineBetween(100, 26, 82, 44);
  g.generateTexture('ut-x', 128, 128);
  g.clear();
  g.lineStyle(26, 0x000000, 0.5).strokeCircle(64, 64, 42);
  g.lineStyle(18, O_COL, 1).strokeCircle(64, 64, 42);
  g.lineStyle(6, 0xffffff, 0.45).beginPath().arc(64, 64, 44, Math.PI * 1.05, Math.PI * 1.45).strokePath();
  g.generateTexture('ut-o', 128, 128);
  g.destroy();
}

/**
 * The room and the big board, painted once per orientation: a deep violet gradient with faint X and
 * O marks scattered like a pattern, a violet glow behind the board, the board's shadow, its violet
 * frame with a purple rim, and the nine small boards with their grids.
 */
function room(scene: Phaser.Scene, L: Layout): string {
  const key = `ut-room-${L.land ? 'l' : 'p'}`;
  if (scene.textures.exists(key)) return key;
  const SW = L.land ? 1280 : 720, SH = L.land ? 720 : 1280;
  const tex = scene.textures.createCanvas(key, SW, SH)!;
  const c = tex.getContext();
  const bg = c.createLinearGradient(0, 0, 0, SH);
  bg.addColorStop(0, '#1a1640'); bg.addColorStop(1, '#0b0920');
  c.fillStyle = bg; c.fillRect(0, 0, SW, SH);
  // faint marks in a staggered pattern
  c.lineWidth = 3; c.lineCap = 'round';
  for (let y = 40, k = 0; y < SH; y += 80, k++) for (let x = (k % 2) * 40 + 40; x < SW; x += 80) {
    if (((x / 40) + k) % 2) {
      c.strokeStyle = 'rgba(255,79,163,0.06)';
      c.beginPath(); c.moveTo(x - 8, y - 8); c.lineTo(x + 8, y + 8); c.moveTo(x + 8, y - 8); c.lineTo(x - 8, y + 8); c.stroke();
    } else {
      c.strokeStyle = 'rgba(62,230,255,0.055)';
      c.beginPath(); c.arc(x, y, 9, 0, Math.PI * 2); c.stroke();
    }
  }
  const W = L.sb * 3 + L.gap * 2, cx = L.bx + W / 2, cy = L.by + W / 2;
  const glow = c.createRadialGradient(cx, cy, 20, cx, cy, W * 0.95);
  glow.addColorStop(0, 'rgba(139,92,255,0.25)'); glow.addColorStop(1, 'rgba(139,92,255,0)');
  c.fillStyle = glow; c.fillRect(0, 0, SW, SH);
  // the big board
  const f = new Path2D(); f.roundRect(L.bx - 10, L.by - 10, W + 20, W + 20, 18);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 24; c.shadowOffsetY = 10;
  c.fillStyle = '#221d44'; c.fill(f);
  c.restore();
  const fg = c.createLinearGradient(0, L.by, 0, L.by + W);
  fg.addColorStop(0, '#2a2454'); fg.addColorStop(1, '#1b1738');
  c.fillStyle = fg; c.fill(f);
  c.save();
  c.shadowColor = 'rgba(139,92,255,0.8)'; c.shadowBlur = 14;
  c.lineWidth = 4; c.strokeStyle = 'rgba(139,92,255,0.9)'; c.stroke(f);
  c.restore();
  const k = L.sb / 222;
  for (let b = 0; b < 9; b++) {
    const x0 = L.bx + (b % 3) * (L.sb + L.gap), y0 = L.by + Math.floor(b / 3) * (L.sb + L.gap);
    const p = new Path2D(); p.roundRect(x0, y0, L.sb, L.sb, 10 * k);
    const g = c.createLinearGradient(0, y0, 0, y0 + L.sb);
    g.addColorStop(0, '#332c6a'); g.addColorStop(1, '#2a2458');
    c.fillStyle = g; c.fill(p);
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,0.06)'; c.stroke(p);
    c.strokeStyle = 'rgba(108,100,184,0.85)'; c.lineWidth = 3 * k; c.lineCap = 'round';
    for (let q = 1; q < 3; q++) {
      c.beginPath(); c.moveTo(x0 + q * L.cell, y0 + 10 * k); c.lineTo(x0 + q * L.cell, y0 + L.sb - 10 * k); c.stroke();
      c.beginPath(); c.moveTo(x0 + 10 * k, y0 + q * L.cell); c.lineTo(x0 + L.sb - 10 * k, y0 + q * L.cell); c.stroke();
    }
  }
  tex.refresh();
  return key;
}

export class BoardView {
  readonly L: Layout;
  /** Each cell's mark (cell b * 9 + c). */
  readonly marks: Array<Phaser.GameObjects.Image | null> = new Array(81).fill(null);
  /** The glowing frames round the small boards that may be played. */
  readonly highlights: Phaser.GameObjects.Rectangle[] = [];
  readonly cursor: Phaser.GameObjects.Rectangle;
  readonly ghost: Phaser.GameObjects.Image;
  readonly lastMark: Phaser.GameObjects.Rectangle;
  /** A closed board's dim and big mark, and the winning line. */
  private bigMarks: Phaser.GameObjects.GameObject[] = [];

  /** `base` lifts every depth (the menu draws the board under its vignette, at -100). */
  constructor(private scene: Phaser.Scene, L = layout(), private base = 0) {
    this.L = L;
    makeMarkTextures(scene);
    scene.add.image(0, 0, room(scene, L)).setOrigin(0).setDepth(base - 1);
    for (let b = 0; b < 9; b++) {
      const x0 = this.boardX(b), y0 = this.boardY(b);
      this.highlights.push(scene.add.rectangle(x0 + L.sb / 2, y0 + L.sb / 2, L.sb + 10, L.sb + 10, 0xffd23f, 0.16)
        .setStrokeStyle(5, 0xffd23f, 0.95).setVisible(false).setDepth(base + 1));
    }
    scene.tweens.add({ targets: this.highlights, alpha: 0.45, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.cursor = scene.add.rectangle(0, 0, L.cell - 8, L.cell - 8).setStrokeStyle(4, 0xffd23f).setDepth(base + 15).setVisible(false);
    this.ghost = scene.add.image(0, 0, 'ut-x').setDisplaySize(L.mark, L.mark).setAlpha(0.35).setDepth(base + 14).setVisible(false);
    this.lastMark = scene.add.rectangle(0, 0, L.cell - 14, L.cell - 14).setStrokeStyle(3, 0xffffff, 0.7).setDepth(base + 12).setVisible(false);
  }

  boardX(b: number): number { return this.L.bx + (b % 3) * (this.L.sb + this.L.gap); }
  boardY(b: number): number { return this.L.by + Math.floor(b / 3) * (this.L.sb + this.L.gap); }
  cx(m: number): number { const b = (m / 9) | 0, c = m % 9; return this.boardX(b) + (c % 3) * this.L.cell + this.L.cell / 2; }
  cy(m: number): number { const b = (m / 9) | 0, c = m % 9; return this.boardY(b) + Math.floor(c / 3) * this.L.cell + this.L.cell / 2; }

  /** The cell under a screen point (snapped into the nearest small board), or -1 off the board. */
  cellAt(px: number, py: number): number {
    const { sb, gap, cell, bx, by } = this.L, span = sb + gap;
    const bxI = Math.floor((px - bx + gap / 2) / span), byI = Math.floor((py - by + gap / 2) / span);
    if (bxI < 0 || byI < 0 || bxI > 2 || byI > 2) return -1;
    const b = byI * 3 + bxI;
    const lx = Phaser.Math.Clamp(Math.floor((px - this.boardX(b)) / cell), 0, 2);
    const ly = Phaser.Math.Clamp(Math.floor((py - this.boardY(b)) / cell), 0, 2);
    return b * 9 + ly * 3 + lx;
  }

  /** Frames the small boards in `allowed` (true per board) in a colour. */
  showAllowed(allowed: boolean[], col: number): void {
    for (let b = 0; b < 9; b++) this.highlights[b].setVisible(allowed[b]).setFillStyle(col, 0.16).setStrokeStyle(5, col, 0.95);
  }

  /** Puts a side's mark (1 X, 2 O) in a cell; `land` (animated) pops it in and runs when it settles. */
  put(m: number, who: number, land?: () => void): Phaser.GameObjects.Image {
    const M = this.L.mark, x = this.cx(m), y = this.cy(m);
    const img = this.scene.add.image(x, y, who === 1 ? 'ut-x' : 'ut-o').setDisplaySize(M, M).setDepth(this.base + 10);
    this.marks[m] = img;
    if (!land) return img;
    img.setDisplaySize(M * 1.8, M * 1.8).setAlpha(0);
    this.scene.tweens.add({
      targets: img, displayWidth: M, displayHeight: M, alpha: 1, duration: 170, ease: 'Back.easeOut',
      onComplete: () => { this.lastMark.setPosition(x, y).setVisible(true); land(); },
    });
    return img;
  }

  /** A small board closed: its cells dim, and a won board (1/2) gets its winner's big mark. */
  close(b: number, how: number, animate = true): [number, number] {
    const { sb } = this.L, x = this.boardX(b) + sb / 2, y = this.boardY(b) + sb / 2;
    const dim = this.scene.add.rectangle(x, y, sb, sb, 0x0b0a1a, 0.55).setDepth(this.base + 16);
    this.bigMarks.push(dim);
    for (let c = 0; c < 9; c++) this.marks[b * 9 + c]?.setAlpha(0.45);
    if (animate) { dim.setAlpha(0); this.scene.tweens.add({ targets: dim, alpha: 1, duration: 250 }); }
    if (how === 1 || how === 2) {
      const big = this.scene.add.image(x, y, how === 1 ? 'ut-x' : 'ut-o').setDisplaySize(sb * 0.86, sb * 0.86).setDepth(this.base + 17);
      if (animate) {
        big.setDisplaySize(30, 30).setAlpha(0);
        this.scene.tweens.add({ targets: big, displayWidth: sb * 0.86, displayHeight: sb * 0.86, alpha: 1, angle: { from: -25, to: 0 }, duration: 380, ease: 'Back.easeOut' });
      }
      this.bigMarks.push(big);
    }
    return [x, y];
  }

  /** The centre of a small board. */
  centre(b: number): [number, number] {
    return [this.boardX(b) + this.L.sb / 2, this.boardY(b) + this.L.sb / 2];
  }

  /** A thick line across the three small boards of the winning line. */
  winLine(line: number[], col: number): void {
    const g = this.scene.add.graphics().setDepth(this.base + 20);
    const [x0, y0] = this.centre(line[0]), [x1, y1] = this.centre(line[2]);
    g.lineStyle(22 * this.L.sb / 222, col, 0.7).lineBetween(x0, y0, x1, y1);
    this.bigMarks.push(g);
  }

  /** Clears every mark, closed board and line; `fade` spins the marks away first. */
  clear(fade = true): void {
    this.lastMark.setVisible(false);
    for (const o of this.bigMarks) {
      if (!fade) { o.destroy(); continue; }
      this.scene.tweens.add({ targets: o, alpha: 0, duration: 250, onComplete: () => o.destroy() });
    }
    this.bigMarks = [];
    this.marks.forEach((s) => {
      if (!s) return;
      if (!fade) { s.destroy(); return; }
      this.scene.tweens.add({ targets: s, scale: 0, angle: 120, alpha: 0, duration: 260, delay: Phaser.Math.Between(0, 300), onComplete: () => s.destroy() });
    });
    this.marks.fill(null);
  }
}

/** The legend: who plays X and O and the small boards each has won (landscape: two rows; portrait: one). */
export class Legend {
  readonly nameX: Phaser.GameObjects.Text;
  readonly nameO: Phaser.GameObjects.Text;
  readonly countX: Phaser.GameObjects.Text;
  readonly countO: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, L: Layout, base = 0) {
    const { col, legendY: y, legendW: w, legendH: h } = L;
    const from = scene.children.list.length;
    scene.add.graphics()
      .fillStyle(0x0b0920, 0.8).fillRoundedRect(col - w / 2, y - h / 2, w, h, 16)
      .lineStyle(3, 0x8b5cff, 0.95).strokeRoundedRect(col - w / 2, y - h / 2, w, h, 16);
    if (L.land) {
      const x0 = col - w / 2 + 56;
      const row = (yy: number, key: string, color: string): [Phaser.GameObjects.Text, Phaser.GameObjects.Text] => {
        scene.add.image(x0, yy, key).setDisplaySize(58, 58);
        const name = txt(scene, x0 + 50, yy - 15, '', { title: true, size: 22 }).setOrigin(0, 0.5);
        const n = txt(scene, x0 + 50, yy + 18, '', { size: 22, color }).setOrigin(0, 0.5);
        return [name, n];
      };
      [this.nameX, this.countX] = row(y - 44, 'ut-x', '#ff9fd0');
      [this.nameO, this.countO] = row(y + 44, 'ut-o', '#9ff3ff');
      scene.add.rectangle(col, y, w - 60, 2, 0x8b5cff, 0.8);
    } else {
      const x0 = col - w / 2, x1 = col + w / 2;
      scene.add.image(x0 + 50, y, 'ut-x').setDisplaySize(56, 56);
      this.nameX = txt(scene, x0 + 90, y - 16, '', { title: true, size: 18 }).setOrigin(0, 0.5);
      this.countX = txt(scene, x0 + 90, y + 20, '', { size: 24, color: '#ff9fd0' }).setOrigin(0, 0.5);
      scene.add.image(x1 - 50, y, 'ut-o').setDisplaySize(56, 56);
      this.nameO = txt(scene, x1 - 90, y - 16, '', { title: true, size: 18 }).setOrigin(1, 0.5);
      this.countO = txt(scene, x1 - 90, y + 20, '', { size: 24, color: '#9ff3ff' }).setOrigin(1, 0.5);
    }
    if (base) for (const o of scene.children.list.slice(from)) (o as unknown as Phaser.GameObjects.Components.Depth).setDepth(base);
  }
}
