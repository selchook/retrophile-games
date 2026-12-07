import Phaser from 'phaser';
import { ArcadeScene, TouchFace, burst, shake, flash, popup, txt, t, rng, hudChip, HudChip, HUD_MARGIN, HUD_ROW2_Y, HUD_GAP, showKeyHelp } from '@core';
import { LightsView, cross, scramble, sizeOf } from './board';

export { makeLightTextures } from './board';

export class PlayScene extends ArcadeScene {
  private n = 3;
  private on: boolean[] = [];
  private need: boolean[] = [];   // cells that still have to be pressed (solution parity)
  /** The board's drawing (board.ts): panel, bulbs, cursor, hint ring; the menu's backdrop uses it too. */
  view!: LightsView;
  private level = 1;
  private lives = 3;
  private moves = 0;
  private maxMoves = 0;
  private par = 0;
  private cursor = 0;
  private parChip!: HudChip;
  private movesChip!: HudChip;
  private hintBtn!: TouchFace;
  private locked = false;
  private hintsUsed = 0;
  /** Hint cost not paid yet: a hint taken with under 25 points is paid from the next board's points. */
  private hintDebt = 0;
  private showCursor = false;

  createGame(): void {
    this.level = 1; this.lives = 3; this.hintDebt = 0; this.locked = false; this.cursor = 0; this.showCursor = false;

    const view = this.view = new LightsView(this);
    const L = view.L;
    // the moves left and the par (fewest moves): portrait on the HUD's second row, moves left and
    // par right; landscape side by side in the side column
    this.movesChip = hudChip(this, HUD_MARGIN, HUD_ROW2_Y, { label: t('moves'), text: '0', color: '#ffd23f', minWidth: 120 });
    this.parChip = hudChip(this, 720 - HUD_MARGIN, HUD_ROW2_Y, { align: 'right', label: t('par'), text: '0', color: '#3ee6ff', minWidth: 120 });
    if (L.land) {
      this.movesChip.setAnchor(L.col - HUD_GAP / 2, L.chipsY, 'right');
      this.parChip.setAnchor(L.col + HUD_GAP / 2, L.chipsY, 'left');
    }

    // the hint: a round button with a light bulb (house touch face, the game's own art); X on keys
    this.hintBtn = new TouchFace(this, L.col, L.hintY, { texture: 'lo-hint', color: 0x8a5cf0, radius: L.land ? 60 : 62, depth: 20 });
    this.hintBtn.disc.setInteractive({ useHandCursor: true }).on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.hintBtn.setHeld(true);
      this.hint();
    });
    this.input.on('pointerup', () => this.hintBtn.setHeld(false));
    // desktop: the keys, once per browser (landscape: at the foot of the side column)
    showKeyHelp(this, L.land ? { x: L.col, maxW: 440, bottom: 24 } : { bottom: 30 });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const i = this.view.cellAt(p.x, p.y);
      if (i < 0) return;
      this.showCursor = false;
      this.view.cursorBox.setVisible(false);
      this.press(i);
    });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => this.onKey(e));

    this.buildLevel();
  }

  updateGame(): void { /* event driven */ }

  private onKey(e: KeyboardEvent): void {
    if (this.isOver || this.locked) return;
    const n = this.n;
    let r = Math.floor(this.cursor / n), c = this.cursor % n;
    const k = e.code;
    if (k === 'ArrowLeft' || k === 'KeyA') c = (c + n - 1) % n;
    else if (k === 'ArrowRight' || k === 'KeyD') c = (c + 1) % n;
    else if (k === 'ArrowUp' || k === 'KeyW') r = (r + n - 1) % n;
    else if (k === 'ArrowDown' || k === 'KeyS') r = (r + 1) % n;
    else if (k === 'Space' || k === 'KeyZ' || k === 'Enter') { this.showCursor = true; this.moveCursor(); this.press(this.cursor); return; }
    else if (k === 'KeyX' || k === 'KeyH') { this.hint(); return; }
    else return;
    this.cursor = r * n + c;
    this.showCursor = true;
    this.moveCursor();
    this.sfx('move', { volume: 0.35 });
  }

  private moveCursor(): void {
    this.view.cursor(this.cursor, this.showCursor);
  }

  private buildLevel(): void {
    this.locked = false;
    this.hintsUsed = 0;
    // scramble from the solved state: guaranteed solvable, `need` holds the solution (board.ts)
    const n = this.n = sizeOf(this.level);
    ({ on: this.on, need: this.need } = scramble(n, this.level));
    this.par = this.need.filter(Boolean).length;
    this.maxMoves = this.par * 2 + 2;
    this.moves = 0;
    this.cursor = Math.floor((n * n) / 2);
    this.view.build(n, this.on);
    this.moveCursor();
    this.parChip.setText(this.par);
    this.updateHud();
  }

  private updateHud(): void {
    this.hud.setLevel(this.level);
    const left = this.maxMoves - this.moves;
    this.movesChip.setText(left).setTextColor(left <= 2 ? '#ec3013' : '#ffd23f');
    this.parChip.setText(this.par);
    this.hud.setLives(this.lives);
  }

  private toggleCross(i: number, arr: boolean[]): number[] {
    const list = cross(this.n, i);
    for (const j of list) arr[j] = !arr[j];
    return list;
  }

  private press(i: number): void {
    if (this.isOver || this.locked) return;
    this.moves++;
    this.need[i] = !this.need[i];
    this.view.hintRing.setVisible(false);
    const list = this.toggleCross(i, this.on);
    this.view.flip(list, this.on);
    // The click climbs as the board goes dark.
    const lit = this.on.filter(Boolean).length / this.on.length;
    this.sfxAt('toggle', this.view.cellX(i), { volume: 0.5, rate: 0.9 + (1 - lit) * 0.35 + (Math.random() - 0.5) * 0.04 });
    this.updateHud();
    const left = this.maxMoves - this.moves;
    if (left > 0 && left <= 2 && this.on.some((v) => v)) this.sfx('warn', { volume: 0.35 });

    if (this.on.every((v) => !v)) this.solved();
    else if (this.moves >= this.maxMoves) this.outOfMoves();
  }

  private hint(): void {
    if (this.isOver || this.locked) return;
    const opts = this.need.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
    if (!opts.length) return;
    const i = this.need[this.cursor] ? this.cursor : rng.pick(opts);
    const x = this.view.cellX(i), y = this.view.cellY(i);
    this.view.hintRing.setPosition(x, y).setVisible(true);
    this.hintsUsed++;
    // a hint always costs 25: what the score cannot pay now comes off the next solved board
    const pay = Math.min(25, this.score);
    this.hintDebt += 25 - pay;
    this.addScore(-25, x, y - 40);
    this.sfxAt('hint', x, { volume: 0.5 });
    burst(this, this.hintBtn.x, this.hintBtn.y, [0xb9a8ff, 0xffffff], 6, 120);
  }

  /** The round's message: over the board in portrait, in the side column in landscape. */
  private message(s: string, color: string, size: number): Phaser.GameObjects.Text {
    const L = this.view.L;
    return txt(this, L.col, L.msgY, s, { title: true, size: L.land ? size - 6 : size, color, wrap: L.land ? 420 : 680 }).setDepth(30);
  }

  private solved(): void {
    this.locked = true;
    const perfect = this.moves <= this.par;
    const earned = 100 * this.level + Math.max(0, this.maxMoves - this.moves) * 20 + (perfect ? 250 : 0);
    const pts = earned - Math.min(earned, this.hintDebt);
    this.hintDebt -= earned - pts;
    const { cx, cy } = this.view.L;
    this.time.delayedCall(250, () => {
      this.sfx('solved', { volume: 0.7 });
      if (perfect && this.hintsUsed === 0) this.time.delayedCall(260, () => this.sfx('perfect', { volume: 0.6 }));
      flash(this, 0x3ee6ff, 150);
      this.addScore(pts, cx, cy);
      if (perfect && this.hintsUsed === 0) popup(this, cx, cy - 90, t('perfect'), '#5dff7a', 30);
      const msg = this.message(t('solved'), '#ffd23f', 34).setScale(0);
      this.tweens.add({ targets: msg, scale: 1, duration: 350, ease: 'Back.easeOut' });
      this.view.spin();
      this.time.delayedCall(1500, () => {
        msg.destroy();
        if (this.isOver) return;
        this.level++;
        this.buildLevel();
      });
    });
  }

  private outOfMoves(): void {
    this.locked = true;
    this.lives--;
    this.sfx('fail', { volume: 0.7 });
    shake(this, 0.015, 280);
    flash(this, 0xec3013, 150);
    this.updateHud();
    const msg = this.message(t('outOfMoves'), '#ec3013', 30);
    if (this.lives <= 0) { this.endGame({ delay: 1200 }); return; }
    this.time.delayedCall(1400, () => {
      msg.destroy();
      if (!this.isOver) this.buildLevel();
    });
  }
}
