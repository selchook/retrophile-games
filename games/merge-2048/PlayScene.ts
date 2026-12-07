import Phaser from 'phaser';
import {
  ArcadeScene, SkinButton, TouchFace, burst, shake, flash, t, txt, rng, hudChip, HudChip, HUD_ROW_Y, showKeyHelp, themeCard,
} from '@core';
import { N, slide, canMove, type Dir } from './logic';
import { MergeView, PALETTE, type TileObj } from './board';
import { RED, VIOLET, winCard } from './theme';

type Tile = TileObj;
const UNDOS = 3;

export class PlayScene extends ArcadeScene {
  private grid: (Tile | null)[][] = [];
  private busy = false;
  private queued: Dir | null = null;
  private undoLeft = UNDOS;
  private snapshot: { vals: number[][]; score: number } | null = null;
  private reached = false;
  private overlayOpen = false;
  private maxTile = 2;
  private swipe: { x: number; y: number } | null = null;
  /** The board's drawing (board.ts): room, cells, tiles; the menu's backdrop uses it too. */
  view!: MergeView;
  private undoBtn!: TouchFace;
  private undoChip!: HudChip;
  private maxTxt!: HudChip;
  private overlay?: Phaser.GameObjects.Container;
  /** The buttons of the 2048 screen (CONTINUE, FINISH) while it is open. */
  winButtons: SkinButton[] = [];
  private gen = 0;

  createGame(): void {
    this.gen++;
    this.grid = Array.from({ length: N }, () => new Array<Tile | null>(N).fill(null));
    this.busy = false; this.queued = null; this.undoLeft = UNDOS; this.snapshot = null;
    this.reached = false; this.overlayOpen = false; this.maxTile = 2; this.swipe = null; this.overlay = undefined;
    this.winButtons = [];

    const view = this.view = new MergeView(this);
    const L = view.L;

    // the max tile and the goal in chips: portrait the max on the HUD's top row and the goal under
    // the board; landscape both at the top of the side panel
    this.maxTxt = hudChip(this, L.col, L.land ? L.maxY : HUD_ROW_Y, { align: 'center', label: t('maxTile'), text: '2', color: '#ffd23f', minWidth: 150 });
    hudChip(this, L.col, L.goalY, { align: 'center', label: t('goal'), text: '2048', color: '#c9a8ff', minWidth: 150 });

    // undo: a round touch face with the game's own arrow, the undos left in a chip beside it
    const ux = L.land ? L.col : L.col - 70;
    this.undoBtn = new TouchFace(this, ux, L.undoY, { texture: undoArrow(this), color: VIOLET, radius: L.land ? 56 : 58, depth: 20 });
    this.undoBtn.disc.setInteractive({ useHandCursor: true });
    this.undoBtn.disc.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.swipe = null;
      this.undoBtn.setHeld(true);
    });
    this.undoBtn.disc.on('pointerout', () => this.undoBtn.setHeld(false));
    this.undoBtn.disc.on('pointerup', () => { this.undoBtn.setHeld(false); this.undo(); });
    this.undoChip = L.land
      ? hudChip(this, L.col, L.undoY + 84, { align: 'center', label: t('undo'), text: '3', color: '#ffffff', minWidth: 130 })
      : hudChip(this, ux + 80, L.undoY, { label: t('undo'), text: '3', color: '#ffffff', minWidth: 120 });
    this.updateUndo();
    view.ladder();
    // the how-to line: portrait always; landscape on touch screens (desktops get the key caps)
    if (!L.land || this.sys.game.device.input.touch) txt(this, L.col, L.hintY, t('hint'), L.land ? { size: 20, color: '#d8c8ff', wrap: 320 } : { size: 30, color: '#d8c8ff', wrap: 640 });
    // desktop: the keys, once per browser (landscape: at the foot of the side panel)
    showKeyHelp(this, L.land ? { x: L.col, maxW: 340, bottom: 16 } : { bottom: 40 });

    // input
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { this.swipe = { x: p.x, y: p.y }; });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.checkSwipe(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => { this.checkSwipe(p); this.swipe = null; });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      const m: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
      if (m[e.code]) this.move(m[e.code]);
      else if (e.code === 'KeyZ' || e.code === 'KeyU' || e.code === 'Backspace') this.undo();
    });

    this.spawn(); this.spawn();
  }

  private makeTile(r: number, c: number, v: number): Tile {
    return this.view.makeTile(r, c, v);
  }

  private spawn(): void {
    const empty: Array<[number, number]> = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!this.grid[r][c]) empty.push([r, c]);
    if (!empty.length) return;
    const [r, c] = rng.pick(empty);
    const tile = this.makeTile(r, c, rng.chance(0.9) ? 2 : 4);
    this.grid[r][c] = tile;
    this.view.spawnPop(tile);
  }

  private checkSwipe(p: Phaser.Input.Pointer): void {
    if (!this.swipe) return;
    const dx = p.x - this.swipe.x, dy = p.y - this.swipe.y;
    if (Math.hypot(dx, dy) < 50) return;
    this.swipe = null;
    this.move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  }

  // ---------- moves ----------
  private values(): number[][] {
    return this.grid.map((row) => row.map((tl) => tl?.v ?? 0));
  }

  private move(d: Dir): void {
    if (this.isOver || this.overlayOpen) return;
    if (this.busy) { this.queued = d; return; }
    const before = { vals: this.values(), score: this.score };
    const { next, moving, moved, gained } = slide(this.grid, d);
    if (!moved) {
      this.sfx('bump', { volume: 0.35 });
      return;
    }
    this.snapshot = before;
    this.grid = next;
    this.busy = true;
    this.sfx(rng.pick(['slide', 'slide2']), { volume: 0.3 });
    const gen = this.gen;
    for (const m of moving) this.view.slideTo(m);
    this.time.delayedCall(110, () => {
      if (gen !== this.gen) return;
      let biggest = 0, merges = 0;
      for (const m of moving) {
        if (m.dead) { m.obj.destroy(); continue; }
        if (m.merged) {
          m.merged = false;
          merges++;
          biggest = Math.max(biggest, m.v);
          this.view.mergePop(m);
        }
      }
      if (gained) {
        this.addScore(gained, this.view.L.cx, this.view.L.y0 - 30);
        // The pop rises a step with every doubling of the biggest tile.
        this.sfx('merge', { volume: 0.5, detune: Math.min(1400, (Math.log2(biggest) - 2) * 120), exact: true });
        if (merges >= 3) this.time.delayedCall(70, () => this.sfx('combo', { volume: 0.45 }));
        if (biggest >= 256) shake(this, 0.004 + Math.log2(biggest) * 0.0006, 140);
        if (biggest > this.maxTile) {
          this.maxTile = biggest;
          this.maxTxt.setText(String(biggest));
          this.view.setLadder(biggest);
          this.tweens.add({ targets: this.maxTxt, scale: 1.2, duration: 120, yoyo: true });
          if (biggest >= 128) { this.sfx('level', { volume: 0.55 }); flash(this, PALETTE[biggest] ?? 0xffffff, 90); }
        }
      }
      this.spawn();
      this.busy = false;
      if (biggest >= 2048 && !this.reached) { this.reached = true; this.showWin(); return; }
      if (!canMove(this.values())) { this.noMoves(); return; }
      const q = this.queued;
      this.queued = null;
      if (q) this.move(q);
    });
  }

  private noMoves(): void {
    const L = this.view.L;
    if (this.undoLeft > 0 && this.snapshot) {
      const m = txt(this, L.cx, L.cy, t('stuckUndo'), { title: true, size: 26, color: '#ffd23f', wrap: L.size - 60 }).setDepth(40);
      this.tweens.add({ targets: m, alpha: 0, delay: 1600, duration: 400, onComplete: () => m.destroy() });
      this.tweens.add({ targets: [this.undoBtn.root, this.undoChip], scale: 1.25, duration: 200, yoyo: true, repeat: 3 });
      this.sfx('stuck', { volume: 0.55 });
      this.time.delayedCall(2600, () => { if (!canMove(this.values()) && !this.isOver) this.finishNoMoves(); });
      return;
    }
    this.finishNoMoves();
  }

  private finishNoMoves(): void {
    const L = this.view.L;
    const m = txt(this, L.cx, L.cy, t('noMoves'), { title: true, size: 40, color: '#ec3013' }).setDepth(40).setScale(0.3);
    this.tweens.add({ targets: m, scale: 1, duration: 300, ease: 'Back.easeOut' });
    shake(this, 0.012, 250);
    this.sfx('over', { volume: 0.65 });
    this.endGame({ win: this.reached, delay: 1300 });
  }

  private undo(): void {
    if (this.busy || this.isOver || this.overlayOpen || !this.snapshot || this.undoLeft <= 0) {
      if (!this.busy) this.sfx('nope', { volume: 0.35 });
      return;
    }
    this.undoLeft--;
    for (const row of this.grid) for (const tl of row) tl?.obj.destroy();
    const vals = this.snapshot.vals;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) this.grid[r][c] = vals[r][c] ? this.makeTile(r, c, vals[r][c]) : null;
    this.setScore(this.snapshot.score);
    this.snapshot = null;
    this.updateUndo();
    this.sfx('undo', { volume: 0.5 });
    this.view.layer.setAlpha(0.4);
    this.tweens.add({ targets: this.view.layer, alpha: 1, duration: 200 });
  }

  private updateUndo(): void {
    this.undoChip.setText(String(this.undoLeft)).setTextColor(this.undoLeft > 0 ? '#ffffff' : '#8a84a8');
    this.undoBtn.setAvailable(this.undoLeft > 0);
  }

  // ---------- 2048 reached ----------
  private showWin(): void {
    this.overlayOpen = true;
    this.sfx('win', { volume: 0.8, exact: true });
    this.time.delayedCall(450, () => this.sfx('win2', { volume: 0.6 }));
    flash(this, 0x8b5cff, 250);
    const { width: W, height: H } = this.scale;
    const L = this.view.L;
    for (let i = 0; i < 8; i++) this.time.delayedCall(i * 100, () => burst(this, rng.int(L.x0, L.x0 + L.size), rng.int(L.y0, L.y0 + L.size), [0xffd23f, 0x8b5cff, 0xff4fa3], 30, 420));
    // the theme's card over the board: the heading, the choice and two themed buttons
    const card = winCard(L.land);
    // over the board (landscape: clear of the side panel's chips)
    const cx = L.land ? L.cx : W / 2, cy = L.land ? L.cy : H / 2 + 20;
    const o = this.add.container(0, 0).setDepth(80);
    const dim = this.add.rectangle(0, 0, W, H, 0x0e0d12, 0.7).setOrigin(0).setInteractive();
    const panel = themeCard(this, cx, cy, card.w, card.h);
    const top = cy - card.h / 2;
    const h = txt(this, cx, top + 80, t('made2048'), { title: true, size: 44, color: '#ffd23f', wrap: card.w - 60 });
    const s = txt(this, cx, top + 170, t('keepGoing'), { size: 28, color: '#e8e2ff', wrap: card.w - 80 });
    const cont = new SkinButton(this, cx, top + card.h - 200, t('continue'), () => this.closeWin(true), { width: 400, height: 96, variant: 'primary', size: 32 });
    const fin = new SkinButton(this, cx, top + card.h - 84, t('finish'), () => this.closeWin(false), { width: 400, height: 96, color: RED, size: 32 });
    this.winButtons = [cont, fin];
    o.add([dim, panel, h, s, cont, fin]);
    o.setAlpha(0);
    this.tweens.add({ targets: o, alpha: 1, duration: 220 });
    this.overlay = o;
    this.input.keyboard?.once('keydown-ENTER', () => this.closeWin(true));
  }

  private closeWin(keepPlaying: boolean): void {
    if (!this.overlayOpen) return;
    this.overlayOpen = false;
    this.overlay?.destroy();
    this.overlay = undefined;
    this.winButtons = [];
    if (!keepPlaying) { this.endGame({ win: true, delay: 200 }); return; }
    if (!canMove(this.values())) this.noMoves();
  }

  updateGame(): void { /* turn-based */ }
}

/** The undo button's art: a white arrow curling back to the left. */
function undoArrow(scene: Phaser.Scene): string {
  const key = 'm2-undo';
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, 96, 96)!;
  const c = tex.getContext();
  c.strokeStyle = '#ffffff'; c.fillStyle = '#ffffff'; c.lineWidth = 12; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(42, 28); c.lineTo(54, 28); c.arc(54, 54, 26, -Math.PI / 2, Math.PI * 0.72, false); c.stroke();
  c.beginPath(); c.moveTo(12, 28); c.lineTo(42, 8); c.lineTo(42, 48); c.closePath(); c.fill();
  tex.refresh();
  return key;
}
