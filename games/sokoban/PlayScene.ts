import Phaser from 'phaser';
import { ArcadeScene, Button, Controls, TouchFace, burst, shake, flash, loc, t, txt, rng, StickDir, hudChip, HudChip, showKeyHelp } from '@core';
import { LEVELS } from './levels';
import { DIRS, layout, parseLevel, fitRoom, drawRoom, drawWall, restartArt, type Dir, type Layout } from './board';

interface Step { pr: number; pc: number; box?: { from: string; to: string } }

export class PlayScene extends ArcadeScene {
  private level = 0;
  private walls = new Set<string>();
  private goals = new Set<string>();
  private boxes = new Map<string, Phaser.GameObjects.Image>();
  private pr = 0;
  private pc = 0;
  private player!: Phaser.GameObjects.Image;
  private moves = 0;
  /** Sound only: alternates the footstep sample; skips the level-start sting after a restart. */
  private stepFoot = 0;
  private quietStart = false;
  private history: Step[] = [];
  private board!: Phaser.GameObjects.Container;
  private tile = 64;
  private ox = 0;
  private oy = 0;
  private rows = 0;
  private cols = 0;
  private moving = false;
  private queue: Dir[] = [];
  private won = false;
  private gen = 0;
  private controls!: Controls;
  private stick!: StickDir;
  private movesTxt!: HudChip;
  /** END RUN: ends the run with the points of the levels cleared so far (from level 2 on). */
  private endBtn: Button | null = null;
  private endArmed = false;
  private endArmTimer?: Phaser.Time.TimerEvent;
  private L!: Layout;

  createGame(): void {
    this.gen++;
    this.level = 0; this.queue = []; this.moving = false; this.won = false;
    this.endBtn = null; this.endArmed = false; this.endArmTimer = undefined;
    this.hud.setCenter('');
    const L = (this.L = layout());
    drawWall(this, L, -10);
    // the level is the HUD's flag chip; moves and par sit in a chip (portrait: the second row; landscape: the side column)
    this.movesTxt = hudChip(this, L.movesX, L.movesY, { align: 'center' });
    // touch: the standard floating stick, anywhere on the screen. A push takes one step and
    // holding it keeps walking; UNDO and RESTART stay as buttons on the right.
    this.controls = new Controls(this, { joystick: true });
    this.stick = new StickDir(this.controls, 300, 170);
    this.buildControls();
    // desktop: the keys, once per browser (landscape: at the foot of the side column)
    showKeyHelp(this, L.land ? { x: L.col, maxW: 340, bottom: 24 } : { bottom: 150 });

    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => this.onKey(e));
    this.loadLevel();
  }

  // ---------- UI ----------
  private buildControls(): void {
    const L = this.L;
    // UNDO (the house's curved arrow) and RESTART (an arrow going round, drawn here: the house set
    // has no restart icon) as round touch faces; a press acts at once, as the old square buttons did
    const face = (x: number, y: number, o: { icon?: 'undo'; texture?: string; color?: number }, onDown: () => void) => {
      const f = new TouchFace(this, x, y, { ...o, radius: L.faceR, depth: 50 });
      f.disc.setInteractive({ useHandCursor: true });
      f.disc.on('pointerdown', () => { f.setHeld(true); onDown(); });
      f.disc.on('pointerup', () => f.setHeld(false));
      f.disc.on('pointerout', () => f.setHeld(false));
    };
    face(L.undoX, L.undoY, { icon: 'undo' }, () => this.undo());
    face(L.restartX, L.restartY, { texture: restartArt(this), color: 0xc8501c }, () => this.restartLevel());
    if (this.controls.touchUi) {
      txt(this, L.hintX, L.hintY, loc({ tr: 'Bas ve sürükle: yürü', en: 'Touch and drag: walk' }), { size: L.land ? 20 : 26, color: '#f3f2f2' }).setAlpha(0.6);
    }
  }

  /** Shows END RUN once the run has points to keep (bottom left, beside undo and restart). */
  private showEndButton(): void {
    if (this.endBtn || this.score <= 0) return;
    this.endBtn = new Button(this, this.L.endX, this.L.endY, t('endRun'), () => this.endRun(), { width: this.L.endW, height: 84, size: 16, color: 0x5a6378 }).setDepth(50);
    this.endBtn.setScale(0);
    this.tweens.add({ targets: this.endBtn, scale: 1, duration: 260, ease: 'Back.easeOut' });
  }

  /**
   * END RUN, pressed twice within 2.5 s (a slip must not end a long run): ends the round with the
   * points of the cleared levels, banked (not a win), so a run stopped at level 12 still scores.
   */
  private endRun(): void {
    if (!this.endBtn || this.won || this.isOver) return;
    if (!this.endArmed) {
      this.endArmed = true;
      this.endBtn.setText(t('endConfirm'));
      this.tweens.add({ targets: this.endBtn, scale: { from: 1.12, to: 1 }, duration: 220, ease: 'Back.easeOut' });
      this.sfx('undo', { volume: 0.45 });
      this.endArmTimer?.remove();
      this.endArmTimer = this.time.delayedCall(2500, () => { this.endArmed = false; this.endBtn?.setText(t('endRun')); });
      return;
    }
    this.endArmTimer?.remove();
    this.queue = [];
    this.sfx('start', { volume: 0.45 });
    this.endBtn.setVisible(false);
    this.endGame({ banked: true, title: t('runEnded'), delay: 300 });
  }

  private updateInfo(): void {
    const lv = LEVELS[this.level];
    this.hud.setLevel(`${this.level + 1}/${LEVELS.length}`);
    this.movesTxt.setText(`${t('moves')} ${this.moves} · ${t('par')} ${lv.par}`);
    this.movesTxt.setTextColor(this.moves > lv.par ? '#ffb38a' : '#f3f2f2');
  }

  // ---------- level ----------
  private k(r: number, c: number): string { return `${r},${c}`; }
  private x(c: number): number { return this.ox + c * this.tile + this.tile / 2; }
  private y(r: number): number { return this.oy + r * this.tile + this.tile / 2; }

  private loadLevel(): void {
    this.board?.destroy();
    this.history = []; this.moves = 0; this.queue = []; this.moving = false; this.won = false;
    this.stick.latch();   // a thumb still held from the last level must let go first
    const room = parseLevel(LEVELS[this.level].map);
    const fit = fitRoom(this.L, room.rows, room.cols);
    this.rows = room.rows; this.cols = room.cols;
    this.tile = fit.tile; this.ox = fit.ox; this.oy = fit.oy;
    this.walls = room.walls; this.goals = room.goals;
    this.pr = room.pr; this.pc = room.pc;
    const view = drawRoom(this, room, fit, this.level);
    this.board = view.container;
    this.boxes = view.boxes;
    this.player = view.player;
    // drop-in reveal
    this.board.setAlpha(0).setY(-30);
    this.tweens.add({ targets: this.board, alpha: 1, y: 0, duration: 350, ease: 'Back.easeOut' });
    this.updateInfo();
    this.showEndButton();
    if (!this.quietStart) this.sfx('start', { volume: 0.45 });
    this.quietStart = false;
  }

  private paintBox(b: Phaser.GameObjects.Image, key: string, fx: boolean): void {
    // a push tween can finish after a restart or a new level has destroyed its crate
    if (!b.active) return;
    const on = this.goals.has(key);
    const was = b.texture.key === 'sk-crate-on';
    b.setTexture(on ? 'sk-crate-on' : 'sk-crate');
    if (fx && on && !was) {
      burst(this, b.x, b.y, [0x5dff7a, 0xffd23f, 0xffffff], 14, 220);
      this.sfxAt('goal', b.x, { volume: 0.55 });
      this.tweens.add({ targets: b, scale: b.scale * 1.15, duration: 90, yoyo: true });
    }
  }

  private restartLevel(): void {
    if (this.won || this.isOver) return;
    this.sfx('restart', { volume: 0.5 });
    this.quietStart = true;
    this.loadLevel();
  }

  // ---------- movement ----------
  private onKey(e: KeyboardEvent): void {
    if (this.isOver) return;
    const map: Record<string, Dir> = {
      ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
    };
    if (map[e.code]) { if (this.queue.length > 1) this.queue = []; this.tryStep(map[e.code]); }
    else if (e.code === 'KeyZ' || e.code === 'KeyU' || e.code === 'Backspace') this.undo();
    else if (e.code === 'KeyR') this.restartLevel();
    else if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') this.endRun();
  }

  private faceTex(d: Dir): string { return `sk-${d}`; }

  private tryStep(d: Dir): boolean {
    if (this.won || this.isOver) return false;
    if (this.moving) { if (this.queue.length < 2) this.queue.push(d); return false; }
    const [dr, dc] = DIRS[d];
    const nr = this.pr + dr, nc = this.pc + dc, nk = this.k(nr, nc);
    this.player.setTexture(this.faceTex(d));
    if (this.walls.has(nk)) { this.bump(dr, dc); return false; }
    const step: Step = { pr: this.pr, pc: this.pc };
    const box = this.boxes.get(nk);
    if (box) {
      const bk = this.k(nr + dr, nc + dc);
      if (this.walls.has(bk) || this.boxes.has(bk)) { this.bump(dr, dc); return false; }
      this.boxes.delete(nk); this.boxes.set(bk, box);
      step.box = { from: nk, to: bk };
      this.tweens.add({ targets: box, x: this.x(nc + dc), y: this.y(nr + dr), duration: 110, onComplete: () => this.paintBox(box, bk, true) });
      this.sfxAt(rng.pick(['push1', 'push2']), box.x, { volume: 0.45 });
    } else this.sfxAt(++this.stepFoot % 2 ? 'step1' : 'step2', this.player.x, { volume: 0.4 });
    this.history.push(step);
    this.pr = nr; this.pc = nc; this.moves++;
    this.moving = true;
    this.tweens.add({
      targets: this.player, x: this.x(nc), y: this.y(nr), duration: 110,
      onComplete: () => {
        this.moving = false;
        if (step.box && this.checkWin()) return;
        const next = this.queue.shift();
        if (next) this.tryStep(next);
      },
    });
    this.updateInfo();
    return true;
  }

  private bump(dr: number, dc: number): void {
    this.queue = [];
    this.sfxAt('bump', this.player.x, { volume: 0.3 });
    const px = this.x(this.pc), py = this.y(this.pr);
    this.tweens.add({ targets: this.player, x: px + dc * 8, y: py + dr * 8, duration: 50, yoyo: true, onComplete: () => this.player.setPosition(px, py) });
  }

  private undo(): void {
    if (this.moving || this.won || this.isOver || !this.history.length) return;
    const s = this.history.pop()!;
    if (s.box) {
      const b = this.boxes.get(s.box.to)!;
      this.boxes.delete(s.box.to); this.boxes.set(s.box.from, b);
      const [r, c] = s.box.from.split(',').map(Number);
      b.setPosition(this.x(c), this.y(r));
      this.paintBox(b, s.box.from, false);
    }
    this.pr = s.pr; this.pc = s.pc;
    this.player.setPosition(this.x(s.pc), this.y(s.pr));
    this.moves = Math.max(0, this.moves - 1);
    this.sfx('undo', { volume: 0.45 });
    this.updateInfo();
  }

  private checkWin(): boolean {
    for (const key of this.boxes.keys()) if (!this.goals.has(key)) return false;
    this.won = true;
    this.queue = [];
    const par = LEVELS[this.level].par;
    const stars = this.moves <= par ? 3 : this.moves <= Math.ceil(par * 1.5) ? 2 : 1;
    const pts = 100 + 10 * (this.level + 1) + Math.round(400 * Math.min(1, par / this.moves));
    this.addScore(pts, this.player.x, this.player.y - 40);
    this.sfx('win', { volume: 0.7, exact: true });
    flash(this, 0x5dff7a, 150);
    shake(this, 0.006, 150);
    for (const b of this.boxes.values()) burst(this, b.x, b.y, [0xffd23f, 0x5dff7a, 0xff4fa3], 18, 300);
    const gen = this.gen;
    const L = this.L;
    const msg = txt(this, L.clearX, L.clearY, t('levelClear'), { title: true, size: 40, color: '#5dff7a' }).setDepth(60).setScale(0.3);
    this.tweens.add({ targets: msg, scale: 1, duration: 350, ease: 'Back.easeOut' });
    const starImgs: Phaser.GameObjects.Image[] = [];
    for (let i = 0; i < 3; i++) {
      const s = this.add.image(L.clearX + (i - 1) * 90, L.starsY, 'icon-star').setDisplaySize(72, 72).setDepth(60).setScale(0)
        .setTint(i < stars ? 0xffd23f : 0x444455);
      starImgs.push(s);
      this.tweens.add({ targets: s, scale: 72 / s.width, duration: 250, delay: 250 + i * 180, ease: 'Back.easeOut', onStart: () => i < stars && this.sfx('star', { volume: 0.5, rate: 1 + i * 0.12, exact: true }) });
    }
    this.time.delayedCall(1900, () => {
      if (gen !== this.gen) return;
      msg.destroy(); starImgs.forEach((s) => s.destroy());
      if (this.level >= LEVELS.length - 1) { this.endGame({ win: true, delay: 100 }); return; }
      this.level++;
      this.loadLevel();
    });
    return true;
  }

  updateGame(_time: number, delta: number): void {
    // stick: a fresh push steps at once (dropping older queued steps, like a key press);
    // a held repeat only steps when the last one has finished, so a push never overshoots
    this.stick.update(delta);
    const st = this.stick.step;
    if (st && !this.isOver) {
      if (this.stick.pressed) { this.queue = []; this.tryStep(st); }
      else if (!this.moving && !this.queue.length) this.tryStep(st);
    }
    // idle bob for the player
    if (!this.moving && this.player?.active) this.player.setScale(this.player.scaleX, this.player.scaleX * (1 + Math.sin(this.elapsed * 6) * 0.02));
  }
}

