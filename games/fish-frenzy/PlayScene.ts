import Phaser from 'phaser';
import { ArcadeScene, Controls, burst, shake, txt, t, rng, hudChip, showKeyHelp, HUD_ROW2_Y } from '@core';
import { Reef, buildSea, targetFor, PLAYER_W, SEA_TOP, SEA_BOTTOM, START_SIZE, MAX_LIVES, TOP_LEVEL, type Fish } from './reef';

const GROW_W = 260;   // growth bar in the HUD

/** Screen flash that never fully covers the view (the core camera flash starts opaque). */
function softFlash(scene: Phaser.Scene, color: number, ms = 120): void {
  const { width, height } = scene.scale;
  const r = scene.add.rectangle(0, 0, width, height, color, 0.4).setOrigin(0).setScrollFactor(0).setDepth(8000);
  scene.tweens.add({ targets: r, alpha: 0, duration: ms * 2, onComplete: () => r.destroy() });
}

export class PlayScene extends ArcadeScene {
  private controls!: Controls;
  private player!: Phaser.GameObjects.Image;
  private reef!: Reef;
  private barFill!: Phaser.GameObjects.Graphics;
  private bubbles!: Phaser.GameObjects.Particles.ParticleEmitter;
  private size = START_SIZE;
  private target = 140;
  private level = 1;
  private lives = MAX_LIVES;
  private vx = 0;
  private vy = 0;
  private invuln = 0;
  private spawnCd = 0;
  private sharkCd = 0;
  private eatenCount = 0;
  private transition = false;
  private biggerAt = -99;

  createGame(): void {
    const { width, height } = this.scale;
    this.size = START_SIZE; this.level = 1; this.lives = MAX_LIVES; this.vx = 0; this.vy = 0;
    this.invuln = 0; this.spawnCd = 0.5; this.sharkCd = 0; this.eatenCount = 0; this.transition = false; this.biggerAt = -99;
    this.target = targetFor(1);

    // the reef's scenery and fish (reef.ts, shared with the menu's attract-mode demo)
    this.bubbles = buildSea(this);
    this.reef = new Reef(this, { sfxAt: (k, x, o) => this.sfxAt(k, x, o), live: () => !this.isOver });

    this.player = this.add.image(width / 2, height / 2, 'ff-player').setDepth(20);
    this.applySize();

    // growth towards the next level: a caption and a bar in a chip on the second HUD row
    this.barFill = this.add.graphics().setData('chipWidth', GROW_W);
    hudChip(this, width / 2, HUD_ROW2_Y, { align: 'center', label: t('growth'), items: [this.barFill] });

    // touch: floating joystick anywhere on the screen; swim speed scales with the push
    this.controls = new Controls(this, { joystick: true });

    // a starting school of small fish so there's food right away
    for (let i = 0; i < 5; i++) this.reef.spawnFish(this.size, true, rng.int(100, width - 100));
    this.updateHud();
    this.banner(`${t('level')} 1`, '#ffd23f');
    showKeyHelp(this);
  }

  /** The finale recipe and tests spawn through the scene: a fish sized for the player. */
  private spawnFish(small = false, atX?: number): void {
    this.reef.spawnFish(this.size, small, atX);
  }

  private get fish(): Fish[] {
    return this.reef.fish;
  }

  private applySize(): void {
    this.player.setScale(this.size / PLAYER_W);
  }

  private updateHud(): void {
    this.hud.setLevel(this.level);
    this.hud.setLives(this.lives, MAX_LIVES);
    const f = Phaser.Math.Clamp((this.size - START_SIZE) / (this.target - START_SIZE), 0, 1);
    const w = GROW_W, h = 16;
    this.barFill.clear().fillStyle(0x000000, 0.3).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    if (f > 0) this.barFill.fillStyle(f >= 1 ? 0xffd23f : 0xffa31a, 1).fillRoundedRect(-w / 2, -h / 2, Math.max(h, w * f), h, h / 2);
  }

  private banner(s: string, color: string): void {
    const { width, height } = this.scale;
    const b = txt(this, width / 2, height * 0.4, s, { title: true, size: 46, color }).setDepth(60).setScale(0.3);
    this.tweens.add({ targets: b, scale: 1, duration: 320, ease: 'Back.easeOut' });
    this.tweens.add({ targets: b, alpha: 0, delay: 1000, duration: 400, onComplete: () => b.destroy() });
  }

  // ---------- update ----------
  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    const { width } = this.scale;
    this.invuln = Math.max(0, this.invuln - dt);

    // player movement
    const maxV = Math.max(260, 380 - (this.size - START_SIZE) * 0.6);
    const ax = this.controls.axisX, ay = this.controls.axisY;
    const acc = 9;
    this.vx += (ax * maxV - this.vx) * Math.min(1, acc * dt);
    this.vy += (ay * maxV - this.vy) * Math.min(1, acc * dt);
    const half = this.size / 2;
    this.player.x = Phaser.Math.Clamp(this.player.x + this.vx * dt, half, width - half);
    this.player.y = Phaser.Math.Clamp(this.player.y + this.vy * dt, SEA_TOP + half * 0.5, SEA_BOTTOM);
    if (Math.abs(this.vx) > 20) this.player.setFlipX(this.vx < 0);
    const tilt = Phaser.Math.Clamp(this.vy / maxV, -1, 1) * 20;
    this.player.setAngle(this.player.flipX ? -tilt : tilt);
    this.player.setAlpha(this.invuln > 0 ? (Math.floor(this.invuln * 10) % 2 ? 0.35 : 1) : 1);

    // spawning (paused while the level-clear transition runs)
    this.spawnCd -= dt;
    const maxFish = 8 + Math.min(this.level, TOP_LEVEL);
    if (!this.transition && this.spawnCd <= 0) {
      const n = this.reef.counts(this.size);
      // keep enough food around: if few edible fish exist, force a small one
      if (n.all < maxFish) this.spawnFish(n.edible < 3);
      this.spawnCd = Math.max(0.45, 1.3 - Math.min(this.level, TOP_LEVEL) * 0.08) * rng.int(70, 130) / 100;
    }
    if (this.level >= 2 && !this.transition) {
      this.sharkCd -= dt;
      if (this.sharkCd <= 0) {
        this.reef.spawnShark({ x: this.player.x, y: this.player.y, size: this.size });
        this.sharkCd = Math.max(5, 15 - this.level * 1.5) * rng.int(80, 120) / 100;
      }
    }

    // fish behaviour + collisions: eat what is clearly smaller, get bitten by what glows red
    this.reef.step(dt, { x: this.player.x, y: this.player.y, size: this.size }, this.transition, (f, eff, danger) => {
      if (eff < this.size * 0.92) this.eat(f);
      else if (danger) this.hurt(f);
    });
  }

  private eat(f: Fish): void {
    f.dead = true;
    const { x, y } = f.img;
    this.tweens.killTweensOf(f.img);
    this.tweens.add({ targets: f.img, x: this.player.x, y: this.player.y, scale: 0, duration: 120, onComplete: () => f.img.destroy() });
    const bone = this.add.image(x, y, `ff-bone${rng.pick([90, 92, 94])}`).setScale(f.size / 50).setDepth(12).setFlipX(f.vx < 0);
    this.tweens.add({ targets: bone, y: y - 60, alpha: 0, angle: rng.int(-30, 30), duration: 900, onComplete: () => bone.destroy() });
    this.bubbles.explode(6, x, y);
    this.eatenCount++;
    const pts = Math.max(5, Math.round(f.size / 4)) * this.level;
    this.addScore(pts, x, y - 30);
    const big = f.size > this.size * 0.6;
    if (big) { this.sfxAt('eatbig', x, { volume: 0.5 }); this.sfxAt('chomp', x, { volume: 0.4 }); }
    else this.sfxAt(rng.pick(['eat1', 'eat2', 'eat3']), x, { volume: 0.45, detune: Math.round((Math.random() - 0.5) * 300) });
    burst(this, x, y, [0xffffff, 0xbfefff], 8, 160);
    // grow
    this.size = Math.min(this.target, this.size + f.size * 0.11);
    this.applySize();
    this.tweens.add({ targets: this.player, scaleY: this.player.scaleY * 1.25, duration: 70, yoyo: true });
    this.updateHud();
    if (this.size >= this.target) this.levelClear();
    else this.outgrow();
  }

  /** "BIGGER!" when a fish that glowed red at you is now small enough to eat. */
  private outgrow(): void {
    const meals = this.fish.filter((f) => f.threat && !f.dead && f.kind === 'fish' && f.size < this.size * 0.92);
    if (!meals.length) return;
    for (const f of meals) {
      f.threat = false;
      burst(this, f.img.x, f.img.y, [0x5dff7a, 0xffffff], 12, 180);
    }
    if (this.elapsed - this.biggerAt < 2.5) return;
    this.biggerAt = this.elapsed;
    this.sfx('grow', { volume: 0.35 });
    const b = txt(this, this.player.x, this.player.y - this.size * 0.6 - 30, t('bigger'), { title: true, size: 30, color: '#5dff7a' })
      .setDepth(60).setScale(0.4);
    this.tweens.add({ targets: b, scale: 1, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: b, y: b.y - 50, alpha: 0, delay: 500, duration: 500, onComplete: () => b.destroy() });
  }

  private hurt(f: Fish): void {
    if (this.invuln > 0 || this.isOver) return;
    this.lives--;
    this.invuln = 2.2;
    this.sfxAt('bite', this.player.x, { volume: 0.65 });
    this.sfx(this.lives <= 0 ? 'sink' : 'hurt', { volume: this.lives <= 0 ? 0.6 : 0.45, delay: 0.06 });
    if (this.lives === 1) this.sfx('low', { volume: 0.45, delay: 0.6 });
    shake(this, 0.02, 300);
    softFlash(this, 0xec3013, 160);
    burst(this, this.player.x, this.player.y, [0xec3013, 0xffffff], 26, 340);
    // the attacker lunges
    this.tweens.add({ targets: f.img, scaleX: f.img.scaleX * 1.15, scaleY: f.img.scaleY * 1.15, duration: 90, yoyo: true });
    // knock the player away
    const a = Phaser.Math.Angle.Between(f.img.x, f.img.y, this.player.x, this.player.y);
    this.vx = Math.cos(a) * 700; this.vy = Math.sin(a) * 700;
    this.updateHud();
    if (this.lives <= 0) {
      this.player.setVisible(false);
      const bone = this.add.image(this.player.x, this.player.y, 'ff-bone90').setScale(this.size / 50).setDepth(21);
      this.tweens.add({ targets: bone, y: bone.y - 120, angle: 180, alpha: 0, duration: 1200 });
      this.endGame({ title: t('eaten'), delay: 1100 });
    }
  }

  private levelClear(): void {
    this.transition = true;
    const bonus = 150 * this.level + this.lives * 50;
    this.addScore(bonus, this.player.x, this.player.y - 60);
    this.sfx('level', { volume: 0.7, exact: true });
    softFlash(this, 0xffffff, 140);
    this.banner(t('levelClear'), '#5dff7a');
    burst(this, this.player.x, this.player.y, [0xffd23f, 0x5dff7a, 0xffffff], 40, 420);
    // the sea clears: everyone else swims away fast
    this.reef.scatter(this.player.x);
    this.time.delayedCall(1600, () => {
      if (this.isOver) return;
      this.level++;
      this.reef.level = this.level;
      this.target = targetFor(this.level);
      this.size = START_SIZE;
      this.tweens.add({ targets: this.player, scale: START_SIZE / PLAYER_W, duration: 400, ease: 'Back.easeOut' });
      this.sfx('grow', { volume: 0.45 });
      this.updateHud();
      this.banner(`${t('level')} ${this.level}`, '#ffd23f');
      this.sharkCd = 4;
      this.transition = false;
      for (let i = 0; i < 4; i++) this.spawnFish(true);
    });
  }
}
