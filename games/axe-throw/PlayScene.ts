import Phaser from 'phaser';
import { ArcadeScene, burst, shake, flash, popup, t, txt, rng, hudChip, HudChip, HUD_MARGIN, HUD_ROW2_Y, hudRightEdge, showKeyHelp } from '@core';
import { W, CX, CY, R, THROW_Y, AXE_SPEED, LAND_Y, Log, forest, forestWings, type AppleObj } from './field';
import { FieldFrame } from './frame';

export class PlayScene extends ArcadeScene {
  /** The log, its pattern and what is stuck in it (field.ts, shared with the menu's demo). */
  private log!: Log;
  private hand!: Phaser.GameObjects.Image;
  private flying: Phaser.GameObjects.Image | null = null;
  private icons: Phaser.GameObjects.Image[] = [];
  private ammo!: HudChip;
  /** Landscape: the stage in its own chip under the lives (portrait keeps the HUD's centre slot). */
  private stageChip: HudChip | null = null;
  private frame!: FieldFrame;
  private stage = 1;
  private toThrow = 0;
  private thrown = 0;
  private busy = true;
  private failed = false;
  private lives = 3;

  createGame(): void {
    this.flying = null; this.icons = [];
    this.stage = 1; this.busy = true; this.failed = false; this.lives = 3;
    // portrait shows the field 1:1; landscape frames it at the screen's height with the forest on
    // either side, the HUD on a second, unzoomed camera (frame.ts)
    this.frame = new FieldFrame(this);
    const land = this.frame.land;
    forest(this, 0);
    if (land) forestWings(this, 0);
    this.log = new Log(this, 10);
    this.hand = this.add.image(CX, THROW_Y, 'axe').setDepth(20);
    // the axes left in the stage, in a chip under the score
    this.ammo = hudChip(this, HUD_MARGIN, HUD_ROW2_Y, { items: [] });
    // landscape: the HUD's top centre would sit over the axes on top of the log, so the stage goes
    // under the lives on the right
    this.stageChip = land ? hudChip(this, hudRightEdge(this), HUD_ROW2_Y, { align: 'right', text: '' }) : null;

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.x > this.scale.width - 130 && p.y < 130) return;
      this.throwAxe();
    });
    this.input.keyboard?.on('keydown-SPACE', () => this.throwAxe());
    this.input.keyboard?.on('keydown-UP', () => this.throwAxe());
    this.input.keyboard?.on('keydown-Z', () => this.throwAxe());
    // desktop: the keys once (main.ts keyHelp), along the bottom; in landscape on the forest left of the field
    showKeyHelp(this, land ? { x: 210, maxW: 380 } : {});
    this.setupStage();
  }

  private setupStage(): void {
    for (const i of this.icons) i.destroy();
    this.toThrow = this.log.setup(this.stage);
    this.thrown = 0;

    // the ammo chip: one gold axe per throw of the stage
    this.icons = [];
    for (let i = 0; i < this.toThrow; i++) {
      this.icons.push(this.add.image(0, 0, 'axeIcon').setScale(0.62).setTint(0xffd23f).setData('chipWidth', 16));
    }
    this.ammo.setItems(this.icons);
    if (this.stageChip) this.stageChip.setText(`${t('stage')} ${this.stage}`).setAnchor(hudRightEdge(this), HUD_ROW2_Y, 'right');
    else this.hud.setCenter(`${t('stage')} ${this.stage}`);
    this.hud.setLives(this.lives);
    this.hand.setPosition(CX, THROW_Y + 200).setAlpha(1).setAngle(0);
    this.tweens.add({ targets: this.hand, y: THROW_Y, duration: 220, ease: 'Back.easeOut' });

    const boss = this.log.boss;
    const title = boss ? t('boss') : t('stageN', { n: this.stage });
    // the banner under the log; in landscape drawn full size on the screen camera over the same spot
    const at = this.frame.toScreen(W / 2, 760);
    const b = txt(this, at.x, at.y, title, { title: true, size: boss ? 46 : 40, color: boss ? '#ec3013' : '#ffd23f' }).setDepth(50).setScale(0.3);
    if (this.frame.land) b.setScrollFactor(0);
    this.tweens.add({ targets: b, scale: 1, duration: 350, ease: 'Back.easeOut' });
    this.tweens.add({ targets: b, alpha: 0, delay: 1000, duration: 350, onComplete: () => b.destroy() });
    if (boss) { this.sfx('boss', { volume: 0.6, exact: true }); shake(this, 0.01, 300); }
    this.tweens.add({
      targets: this.log.c, scale: 1, duration: 420, ease: 'Back.easeOut',
      onComplete: () => { this.busy = false; },
    });
  }

  private throwAxe(): void {
    if (this.busy || this.flying || this.failed || this.isOver || !this.scene.isActive()) return;
    if (this.thrown >= this.toThrow) return;
    this.thrown++;
    const icon = this.icons[this.thrown - 1];
    if (icon) { icon.setTint(0x333333).setAlpha(0.45); this.tweens.add({ targets: icon, scale: 0.8, duration: 80, yoyo: true }); }
    this.flying = this.add.image(CX, THROW_Y, 'axe').setDepth(20);
    this.hand.setAlpha(0);
    this.sfx(rng.pick(['throw1', 'throw2', 'throw3']), { volume: 0.45 });
  }

  private land(): void {
    const axe = this.flying!;
    this.flying = null;
    const phi = this.log.bottomPhi();
    if (this.log.clashes(phi)) { this.fail(axe); return; }

    axe.destroy();
    this.log.addStuck(phi, true);
    this.sfx('thunk' + Math.floor(Math.random() * 3), { volume: 0.65 });
    if (this.log.boss) this.sfx('plate', { volume: 0.25 });
    this.addScore(10);
    burst(this, CX, CY + R, this.log.boss ? [0xffffff, 0xec3013] : [0xd9a066, 0x8b5a2b, 0xffe0b0], 14, 260);
    const img = this.log.img;
    img.setTintFill(0xffffff);
    this.time.delayedCall(50, () => { if (img.active) img.clearTint(); });
    this.tweens.add({ targets: this.log.c, y: CY - 14, duration: 50, yoyo: true });
    shake(this, 0.004, 60);

    // apples near the impact are sliced
    for (const a of this.log.applesAt(phi)) this.sliceApple(a);

    if (this.thrown >= this.toThrow) this.clearStage();
    else {
      this.hand.setPosition(CX, THROW_Y + 60).setAlpha(1);
      this.tweens.add({ targets: this.hand, y: THROW_Y, duration: 90 });
    }
  }

  private sliceApple(a: AppleObj): void {
    const { x, y } = this.log.slice(a, 40);
    this.addScore(50, x, y - 30);
    popup(this, x, y - 80, t('apple'), '#ff4fa3', 22);
    this.sfxAt('apple', x, { volume: 0.6 });
    this.sfxAt('bonus', x, { volume: 0.5, delay: 0.05 });
    burst(this, x, y, [0xd62828, 0xfff2b3, 0x4caf50], 22, 300);
  }

  private fail(axe: Phaser.GameObjects.Image): void {
    this.lives--;
    this.hud.setLives(this.lives);
    this.sfx('clang', { volume: 0.75 });
    this.sfx('hurt', { volume: 0.45, delay: 0.08 });
    if (this.lives === 1) this.sfx('low', { volume: 0.4, delay: 0.5 });
    shake(this, 0.02, 300);
    flash(this, 0xec3013, 160);
    burst(this, axe.x, axe.y - 80, [0xffffff, 0xffd23f], 24, 340);
    this.log.bounce(axe);
    if (this.lives <= 0) {
      this.failed = true;
      this.endGame({ delay: 1100 });
      return;
    }
    // the bounced axe is lost; a short pause before the next one
    this.busy = true;
    this.time.delayedCall(450, () => {
      if (this.isOver) return;
      if (this.thrown >= this.toThrow) { this.clearStage(); return; }
      this.busy = false;
      this.hand.setPosition(CX, THROW_Y + 80).setAlpha(1);
      this.tweens.add({ targets: this.hand, y: THROW_Y, duration: 120 });
    });
  }

  private clearStage(): void {
    this.busy = true;
    const bossWas = this.log.boss;
    this.time.delayedCall(180, () => {
      if (this.isOver) return;
      this.sfx('shatter', { volume: 0.75 });
      this.sfx('crunch', { volume: 0.55 });
      this.sfx('clear', { volume: 0.6, exact: true, delay: 0.3 });
      shake(this, 0.018, 280);
      flash(this, 0xffffff, 120);
      const bonus = bossWas ? 150 + this.stage * 20 : 20 * this.stage;
      this.addScore(bonus, CX, CY);
      popup(this, CX, CY - 90, bossWas ? t('bossDown') : t('clear'), '#5dff7a', bossWas ? 26 : 30);
      burst(this, CX, CY, [0xd9a066, 0x8b5a2b, 0xffd23f], 50, 520);
      // wood chunks and the stuck axes fly off
      this.log.burst(40);
      this.time.delayedCall(950, () => {
        if (this.isOver) return;
        this.stage++;
        if (this.stage % 5 !== 0) this.sfx('stage', { volume: 0.45 });
        this.setupStage();
      });
    });
  }

  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    // rotation patterns
    this.log.spin(dt, this.failed);

    if (this.flying) {
      this.flying.y -= AXE_SPEED * dt;
      if (this.flying.y <= LAND_Y) {
        this.flying.y = LAND_Y;
        this.land();
      }
    }
  }
}

