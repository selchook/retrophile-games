import Phaser from 'phaser';
import { ArcadeScene, shake, flash, txt, t, rng, showKeyHelp } from '@core';
import { glass } from './art';
import { N, TINTS, BLOCK_TILES, fitsOn, fullLinesOn, randomShape, type Shape } from './logic';
import { BlastView, TRAY_SCALE, type Layout } from './board';

/** How far a dragged piece floats above a finger, and the strip at the screen's foot a finger can still reach. */
const TOUCH_LIFT = 70, TOUCH_EDGE = 12;

export { BLOCK_TILES } from './logic';

interface Piece { shape: Shape; color: number; w: number; h: number; box: Phaser.GameObjects.Container; slot: number }

export class PlayScene extends ArcadeScene {
  private board: number[][] = [];
  private tiles: (Phaser.GameObjects.Image | null)[][] = [];
  private tray: (Piece | null)[] = [];
  private drag: Piece | null = null;
  private sel = -1;
  private cur = { r: 0, c: 0 };
  private ghost: Phaser.GameObjects.Image[] = [];
  private hilite!: Phaser.GameObjects.Graphics;
  private selMark!: Phaser.GameObjects.Rectangle;
  private combo = 0;
  private sinceClear = 0;
  private level = 1;
  private locked = false;
  private shades: Phaser.GameObjects.Image[] = [];
  private comboPill!: Phaser.GameObjects.Container;
  private comboText!: Phaser.GameObjects.Text;
  /** The board's drawing (board.ts): room, board, tray, blocks, beams; the menu's backdrop uses it too. */
  view!: BlastView;
  /** The layout for this run's orientation. */
  L!: Layout;

  createGame(): void {
    this.board = []; this.tiles = []; this.tray = [null, null, null]; this.drag = null; this.sel = -1;
    this.combo = 0; this.sinceClear = 0; this.level = 1; this.locked = false; this.ghost = [];

    const view = this.view = new BlastView(this);
    const L = this.L = view.L;
    const CELL = L.cell;
    // a few big blocks drift slowly in the background
    for (let i = 0; i < 6; i++) {
      const b = this.add.image(rng.int(40, L.sw - 40), rng.int(80, L.sh - 40), `blk${i % 6}`).setDisplaySize(90, 90).setAlpha(0.07).setAngle(rng.int(-30, 30)).setDepth(-9);
      this.tweens.add({ targets: b, y: b.y - rng.int(60, 140), angle: b.angle + rng.int(-20, 20), duration: rng.int(8000, 14000), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    for (let r = 0; r < N; r++) {
      this.board.push(new Array(N).fill(-1));
      this.tiles.push(new Array(N).fill(null));
    }
    this.shades = [];
    for (let i = 0; i < 25; i++) this.shades.push(this.add.image(0, 0, 'bb-shade').setDisplaySize(CELL - 4, CELL - 4).setDepth(9).setVisible(false));
    // combo badge above the board
    const pillBg = this.add.image(0, 0, glass(this, 240, 54, 27));
    this.comboText = txt(this, 0, 0, '', { title: true, size: 26, color: '#ffd23f' });
    this.comboPill = this.add.container(L.pillX, L.pillY, [pillBg, this.comboText]).setDepth(30).setAlpha(0);
    this.hilite = this.add.graphics().setDepth(3);
    for (let i = 0; i < 25; i++) this.ghost.push(this.add.image(0, 0, 'blk0').setDisplaySize(CELL - 4, CELL - 4).setAlpha(0.4).setVisible(false).setDepth(5));
    this.selMark = this.add.rectangle(0, 0, L.slotW + 10, L.slotH + 10).setStrokeStyle(4, 0xffd23f).setVisible(false);
    this.tweens.add({ targets: this.selMark, alpha: 0.5, duration: 400, yoyo: true, repeat: -1 });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onMove(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.onUp(p));
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => this.onKey(e));

    // desktop: the keys, once per browser (landscape: over the board's foot, the tray is on the right)
    showKeyHelp(this, L.land ? { x: L.left + (N * CELL) / 2, maxW: N * CELL, bottom: 16 } : { bottom: 12 });

    this.updateHud();
    this.refill();
  }

  updateGame(): void { /* event driven */ }

  private updateHud(): void {
    this.hud.setCenter('');
    this.hud.setLevel(this.level);
  }

  // ---------- pieces ----------
  private randomShape(): Shape {
    return randomShape(this.level);
  }

  private makePiece(shape: Shape, slot: number): Piece {
    const color = rng.int(0, BLOCK_TILES.length - 1);
    const w = Math.max(...shape.map((p) => p[0])) + 1, h = Math.max(...shape.map((p) => p[1])) + 1;
    const box = this.view.piece(shape, color, slot);
    const pc: Piece = { shape, color, w, h, box, slot };
    this.toTray(pc, false);
    return pc;
  }

  private toTray(pc: Piece, animate: boolean): void {
    const { x, y } = this.view.trayPos(pc.shape, pc.slot);
    if (animate) this.tweens.add({ targets: pc.box, x, y, scale: TRAY_SCALE, duration: 180, ease: 'Quad.easeOut' });
    else pc.box.setPosition(x, y).setScale(TRAY_SCALE);
  }

  private refill(): void {
    // make sure at least one of the new pieces fits (fairness), unless the board is hopeless
    let shapes: Shape[] = [];
    for (let tries = 0; tries < 12; tries++) {
      shapes = [this.randomShape(), this.randomShape(), this.randomShape()];
      if (shapes.some((s) => this.fitsAnywhere(s))) break;
    }
    shapes.forEach((s, i) => {
      const pc = this.makePiece(s, i);
      this.tray[i] = pc;
      const ty = pc.box.y;
      pc.box.y += 300;
      this.tweens.add({ targets: pc.box, y: ty, duration: 320, delay: i * 70, ease: 'Back.easeOut' });
    });
    this.sfx('refill', { volume: 0.4 });
  }

  private fits(s: Shape, r: number, c: number): boolean {
    return fitsOn(this.board, s, r, c);
  }

  private fitsAnywhere(s: Shape): boolean {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (this.fits(s, r, c)) return true;
    return false;
  }

  // ---------- pointer ----------
  private onDown(p: Phaser.Input.Pointer): void {
    if (this.isOver || this.locked || this.drag) return;
    const L = this.L;
    const i = L.slots.findIndex((sl) => Math.abs(p.x - sl.x) < L.hitW && Math.abs(p.y - sl.y) < L.hitH);
    const pc = i >= 0 ? this.tray[i] : null;
    if (!pc) return;
    this.drag = pc;
    this.setSel(-1);
    this.tweens.killTweensOf(pc.box);
    pc.box.setScale(1).setDepth(20);
    this.follow(p);
    this.sfxAt('pick', p.x, { volume: 0.5 });
  }

  private onMove(p: Phaser.Input.Pointer): void {
    if (!this.drag) return;
    this.follow(p);
  }

  private follow(p: Phaser.Input.Pointer): void {
    const pc = this.drag!;
    const { left: LEFT, top: TOP, cell: CELL, sh } = this.L;
    // A mouse holds the piece by its middle, under the cursor. A finger would hide it, so on touch the
    // piece floats above the finger, but only as far as still lets it reach the bottom row from the
    // screen's lower edge (landscape: the board ends 36 px above it).
    const lift = p.wasTouch ? Phaser.Math.Clamp(sh - TOUCH_EDGE - (TOP + N * CELL), 0, TOUCH_LIFT) : -(pc.h * CELL) / 2;
    pc.box.setPosition(p.x - (pc.w * CELL) / 2, p.y - pc.h * CELL - lift);
    // the lifted piece casts a soft shadow just below it
    pc.shape.forEach(([x, y], i) => this.shades[i].setVisible(true).setPosition(pc.box.x + x * CELL + CELL / 2 + 8, pc.box.y + y * CELL + CELL / 2 + 12).setAlpha(0.45));
    const c = Math.round((pc.box.x - LEFT) / CELL), r = Math.round((pc.box.y - TOP) / CELL);
    this.cur = { r, c };
    this.showGhost(pc, r, c);
  }

  private onUp(_p: Phaser.Input.Pointer): void {
    const pc = this.drag;
    if (!pc) return;
    this.drag = null;
    this.shades.forEach((s) => s.setVisible(false));
    pc.box.setDepth(10);
    if (!this.isOver && this.fits(pc.shape, this.cur.r, this.cur.c)) this.place(pc, this.cur.r, this.cur.c);
    else { this.toTray(pc, true); this.clearGhost(); this.sfx('back', { volume: 0.35 }); }
  }

  // ---------- keyboard ----------
  private onKey(e: KeyboardEvent): void {
    if (this.isOver || this.locked || this.drag) return;
    const k = e.code;
    if (k === 'KeyX' || k === 'ShiftLeft' || k === 'ShiftRight' || k === 'Tab') { this.cycle(); return; }
    if (this.sel < 0) {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyZ', 'Enter'].includes(k)) this.cycle();
      return;
    }
    const pc = this.tray[this.sel]!;
    const mv: Record<string, [number, number]> = {
      ArrowLeft: [0, -1], KeyA: [0, -1], ArrowRight: [0, 1], KeyD: [0, 1], ArrowUp: [-1, 0], KeyW: [-1, 0], ArrowDown: [1, 0], KeyS: [1, 0],
    };
    if (mv[k]) {
      this.cur.r = Phaser.Math.Clamp(this.cur.r + mv[k][0], 0, N - pc.h);
      this.cur.c = Phaser.Math.Clamp(this.cur.c + mv[k][1], 0, N - pc.w);
      this.showGhost(pc, this.cur.r, this.cur.c, true);
      this.sfx('nudge', { volume: 0.3 });
    } else if (k === 'Space' || k === 'KeyZ' || k === 'Enter') {
      if (this.fits(pc.shape, this.cur.r, this.cur.c)) this.place(pc, this.cur.r, this.cur.c);
      else { this.sfx('bad', { volume: 0.45 }); shake(this, 0.004, 100); }
    }
  }

  private cycle(): void {
    const avail = [0, 1, 2].filter((i) => this.tray[i]);
    if (!avail.length) return;
    const next = avail.find((i) => i > this.sel) ?? avail[0];
    this.setSel(next);
    const pc = this.tray[next]!;
    this.cur = { r: Math.floor((N - pc.h) / 2), c: Math.floor((N - pc.w) / 2) };
    this.showGhost(pc, this.cur.r, this.cur.c, true);
    this.sfxAt('pick', this.L.slots[next].x, { volume: 0.4 });
  }

  private setSel(i: number): void {
    this.sel = i;
    this.selMark.setVisible(i >= 0);
    if (i >= 0) this.selMark.setPosition(this.L.slots[i].x, this.L.slots[i].y);
  }

  // ---------- ghost ----------
  private showGhost(pc: Piece, r: number, c: number, always = false): void {
    this.clearGhost();
    const { left: LEFT, top: TOP, cell: CELL } = this.L;
    const ok = this.fits(pc.shape, r, c);
    if (!ok && !always) return;
    pc.shape.forEach(([x, y], i) => {
      const rr = r + y, cc = c + x;
      if (rr < 0 || rr >= N || cc < 0 || cc >= N) return;
      this.ghost[i].setTexture(`blk${pc.color}`).setDisplaySize(CELL - 4, CELL - 4).setVisible(true)
        .setPosition(LEFT + cc * CELL + CELL / 2, TOP + rr * CELL + CELL / 2).setAlpha(ok ? 0.45 : 0.2).setTint(ok ? 0xffffff : 0xff3030);
    });
    if (!ok) return;
    const { rows, cols } = this.fullLines(pc.shape, r, c);
    const tint = TINTS[pc.color];
    rows.forEach((rr) => { this.hilite.fillStyle(tint, 0.22).fillRoundedRect(LEFT, TOP + rr * CELL, N * CELL, CELL, 10); this.hilite.lineStyle(3, tint, 0.9).strokeRoundedRect(LEFT, TOP + rr * CELL, N * CELL, CELL, 10); });
    cols.forEach((cc) => { this.hilite.fillStyle(tint, 0.22).fillRoundedRect(LEFT + cc * CELL, TOP, CELL, N * CELL, 10); this.hilite.lineStyle(3, tint, 0.9).strokeRoundedRect(LEFT + cc * CELL, TOP, CELL, N * CELL, 10); });
  }

  private clearGhost(): void {
    this.ghost.forEach((g) => g.setVisible(false));
    this.hilite.clear();
  }

  private fullLines(extra: Shape | null, r: number, c: number): { rows: number[]; cols: number[] } {
    return fullLinesOn(this.board, extra, r, c);
  }

  // ---------- placing ----------
  private place(pc: Piece, r: number, c: number): void {
    this.clearGhost();
    this.tray[pc.slot] = null;
    this.setSel(-1);
    pc.box.destroy();
    const { left: LEFT, top: TOP, cell: CELL } = this.L;
    for (const [x, y] of pc.shape) {
      this.board[r + y][c + x] = pc.color;
      this.tiles[r + y][c + x] = this.view.block(r + y, c + x, pc.color);
    }
    this.sfxAt(rng.pick(['place1', 'place2', 'place3']), LEFT + (c + pc.w / 2) * CELL, { volume: 0.6 });
    this.view.ring(LEFT + (c + pc.w / 2) * CELL, TOP + (r + pc.h / 2) * CELL, pc.color, Math.max(pc.w, pc.h));
    this.addScore(pc.shape.length);

    const { rows, cols } = this.fullLines(null, 0, 0);
    const lines = rows.length + cols.length;
    if (lines > 0) {
      this.combo++;
      this.sinceClear = 0;
      this.clearLines(rows, cols, pc.color);
      const pts = (100 * lines + 50 * lines * (lines - 1)) * this.combo;
      const cx = LEFT + (c + pc.w / 2) * CELL, cy = TOP + (r + pc.h / 2) * CELL;
      this.addScore(pts, cx, cy);
      const word = lines >= 3 ? t('amazing') : lines === 2 ? t('great') : t('good');
      this.banner(word, lines >= 3 ? '#ff79c6' : lines === 2 ? '#3ea8ff' : '#5dff7a');
      if (this.combo > 1) {
        this.comboText.setText(`${t('combo')} x${this.combo}`);
        this.tweens.killTweensOf(this.comboPill);
        this.comboPill.setAlpha(1).setScale(0.6);
        this.tweens.add({ targets: this.comboPill, scale: 1, duration: 260, ease: 'Back.easeOut' });
        this.tweens.add({ targets: this.comboPill, alpha: 0, delay: 1400, duration: 400 });
        this.hud.setCenter(`${t('combo')} x${this.combo}`);
        this.sfx('combo', { volume: 0.6, exact: true, rate: Math.min(1.4, 1 + (this.combo - 2) * 0.07), delay: 0.12 });
        this.time.delayedCall(1200, () => !this.isOver && this.updateHud());
      }
    } else if (++this.sinceClear >= 3) this.combo = 0;

    const lvl = 1 + Math.floor(this.score / 1500);
    if (lvl !== this.level) { this.level = lvl; this.updateHud(); this.sfx('level', { volume: 0.6, delay: 0.3 }); }

    if (this.tray.every((x) => !x)) this.refill();
    this.time.delayedCall(lines ? 420 : 50, () => this.checkStuck());
  }

  /** A glass pill with a word that pops up over the board and fades. */
  private banner(word: string, color: string): void {
    const tx = txt(this, 0, 0, word, { title: true, size: 40, color });
    const bg = this.add.image(0, 0, glass(this, Math.ceil((tx.width + 70) / 10) * 10, 80, 40));
    const box = this.add.container(this.L.left + (N * this.L.cell) / 2, this.L.top + (N * this.L.cell) / 2, [bg, tx]).setDepth(40).setScale(0.3);
    this.tweens.add({ targets: box, scale: 1, duration: 260, ease: 'Back.easeOut' });
    this.tweens.add({ targets: box, alpha: 0, y: box.y - 40, delay: 700, duration: 350, onComplete: () => box.destroy() });
  }

  private clearLines(rows: number[], cols: number[], color: number): void {
    this.view.clearLines(rows, cols, color, this.board, this.tiles);
    const n = rows.length + cols.length;
    this.sfx(n >= 3 ? 'clear3' : n === 2 ? 'clear2' : 'clear1', { volume: n >= 3 ? 0.75 : n === 2 ? 0.65 : 0.55 });
    shake(this, 0.004 + 0.003 * (rows.length + cols.length), 180);
    if (this.board.every((row) => row.every((v) => v < 0))) {
      this.time.delayedCall(300, () => { flash(this, 0x5dff7a, 200); this.addScore(1000, this.L.left + (N * this.L.cell) / 2, this.L.top + 300); this.sfx('wipe', { volume: 0.8, exact: true }); });
    }
  }

  private checkStuck(): void {
    if (this.isOver) return;
    const left = this.tray.filter((x): x is Piece => !!x);
    if (!left.length || left.some((pc) => this.fitsAnywhere(pc.shape))) {
      left.forEach((pc) => pc.box.setAlpha(this.fitsAnywhere(pc.shape) ? 1 : 0.35));
      return;
    }
    this.locked = true;
    this.sfx('stuck', { volume: 0.7 });
    shake(this, 0.015, 300);
    left.forEach((pc) => pc.box.setAlpha(0.35));
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const img = this.tiles[r][c];
      if (img) this.tweens.add({ targets: img, alpha: 0.4, delay: (r + c) * 25, duration: 200 });
    }
    const msg = txt(this, this.L.left + (N * this.L.cell) / 2, this.L.top + (N * this.L.cell) / 2, t('noFit'), { title: true, size: 34, color: '#ec3013' }).setDepth(50).setScale(0);
    this.tweens.add({ targets: msg, scale: 1, duration: 400, ease: 'Back.easeOut' });
    this.endGame({ delay: 1400 });
  }
}
