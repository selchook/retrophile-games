import Phaser from 'phaser';
import { ArcadeScene, Controls, burst, shake, flash, popup, txt, t, rng, showKeyHelp } from '@core';
import {
  type Plat, type Enemy, type Item, Course, HILLS, GRAVITY, JUMP_V, SPRING_V, MOVE_SPEED, PLAT_W, SKY, skyColor, starAlpha, makeStarTexture, makeHills,
} from './course';
import { HERO_SCALE, HERO_ORIGIN_Y } from './hero';
import { type FieldFrame, FW, FH, framePlay } from './frame';
import { type SidePanels, buildPanels, panelUpdate } from './panels';

export class PlayScene extends ArcadeScene {
  private controls!: Controls;
  private player!: Phaser.GameObjects.Image;
  private jetpack!: Phaser.GameObjects.Image;
  private flames!: Phaser.GameObjects.Particles.ParticleEmitter;
  private stars!: Phaser.GameObjects.TileSprite;
  private hills: Phaser.GameObjects.Image[] = [];
  private course!: Course;
  private vx = 0;
  private vy = 0;
  private topY = 0;          // highest y reached (smallest)
  private bonus = 0;
  private jet = 0;
  private milestone = 0;
  private dying = false;
  private frame!: FieldFrame;
  private panels: SidePanels | null = null;

  // the course's lists and heights (the finale recipe reads and sets them here)
  get plats(): Plat[] { return this.course.plats; }
  get enemies(): Enemy[] { return this.course.enemies; }
  get items(): Item[] { return this.course.items; }
  get startY(): number { return this.course.startY; }
  set startY(v: number) { this.course.startY = v; }
  get lastPlatY(): number { return this.course.lastPlatY; }
  set lastPlatY(v: number) { this.course.lastPlatY = v; }

  createGame(): void {
    // the 720 x 1280 sky: the whole screen on a phone, framed between side panels in landscape (frame.ts)
    const width = FW, height = FH;
    this.frame = framePlay(this);
    this.course = new Course(this);
    this.hills = [];
    this.vx = 0; this.vy = JUMP_V; this.bonus = 0; this.jet = 0; this.milestone = 0; this.dying = false;
    this.cameras.main.setScroll(0, 0).setBackgroundColor(SKY[0]);

    // starfield that fades in with altitude
    makeStarTexture(this);
    this.stars = this.add.tileSprite(0, 0, width, height, 'sj-stars').setOrigin(0).setScrollFactor(0).setAlpha(0).setDepth(-10).setData('field', true);
    this.hills = makeHills(this);
    this.hills.forEach((img, i) => img.setScrollFactor(1, HILLS[i][1]));

    // starting ground
    for (const x of [width * 0.25, width * 0.75]) this.add.image(x, height - 40, 'ground').setScale(0.95, 0.9);
    this.startY = height - 140;
    this.player = this.add.image(width / 2, this.startY, 'pc-jump').setOrigin(0.5, HERO_ORIGIN_Y).setScale(HERO_SCALE).setDepth(20);
    this.jetpack = this.add.image(0, 0, 'jetpack').setScale(0.4).setDepth(19).setVisible(false);
    this.flames = this.add.particles(0, 0, 'flame', {
      speedY: { min: 300, max: 500 }, speedX: { min: -40, max: 40 }, scale: { start: 0.6, end: 0 }, lifespan: 300, emitting: false,
    }).setDepth(18);
    this.topY = this.startY;
    this.lastPlatY = height - 130;
    this.generate();
    this.panels = this.frame.land ? buildPanels(this, this.frame) : null;

    // touch: floating joystick anywhere on the screen, read as analog axisX
    this.controls = new Controls(this, { joystick: true });
    const hint = txt(this, this.scale.width / 2, this.scale.height * 0.6, t(this.controls.touchUi ? 'steer' : 'steerKeys'), { size: 40, color: '#ffffff' }).setScrollFactor(0).setDepth(50);
    this.tweens.add({ targets: hint, alpha: 0, delay: 2200, duration: 600, onComplete: () => hint.destroy() });
    this.updateHud();
    // desktop: the keys along the bottom, the first time a round starts on this browser
    showKeyHelp(this);
  }

  /** Builds platforms (and enemies/items) up to a bit above the camera. */
  private generate(): void {
    this.course.generate(this.cameras.main.scrollY - 500);
  }

  addEnemy(y: number, avoidX: number): void {
    this.course.addEnemy(y, avoidX);
  }

  private altitude(): number {
    return Math.max(0, Math.floor((this.startY - this.topY) / 10));
  }

  private updateHud(): void {
    // landscape: the altitude sits in the left panel's chip instead of over the sky
    if (this.panels) panelUpdate(this.panels, this.altitude(), this.jet, this.cameras.main.scrollY);
    else this.hud.setCenter(`${this.altitude()} ${t('meters')}`);
    this.setScore(this.altitude() + this.bonus);
  }

  /** A flash over the sky (the core's flash covers the main camera's screen, unframed). */
  private flashField(color: number, ms: number): void {
    if (!this.frame.land) { flash(this, color, ms); return; }
    const r = this.add.rectangle(0, 0, FW, FH, color, 0.45).setOrigin(0).setScrollFactor(0).setDepth(9000).setData('field', true);
    this.tweens.add({ targets: r, alpha: 0, duration: Math.max(ms, 80), onComplete: () => r.destroy() });
  }

  private bounce(v: number, x: number, y: number): void {
    this.vy = v;
    this.player.setTexture('pc-jump');
    this.tweens.add({ targets: this.player, scaleX: HERO_SCALE * 1.16, scaleY: HERO_SCALE * 0.84, duration: 70, yoyo: true });
    burst(this, x, y, [0xffffff, 0xc8f0ff], 6, 120);
  }

  private die(reason: 'fell' | 'ouch'): void {
    if (this.dying) return;
    this.dying = true;
    if (reason === 'fell') this.sfx('fall', { volume: 0.65 });
    else this.sfxAt('ouch', this.player.x, { volume: 0.75 });
    shake(this, 0.02, 300);
    this.flashField(0xec3013, 150);
    this.player.setTexture('pc-hit');
    if (reason === 'ouch') { this.vy = -400; burst(this, this.player.x, this.player.y, [0xec3013, 0xffd23f], 30, 380); }
    this.endGame({ delay: 1200, title: t(reason) });
  }

  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    const width = FW, height = FH;
    const cam = this.cameras.main;

    // steering: keys or the joystick (speed scales with the push)
    let dir = this.controls.axisX;
    if (this.dying) dir = 0;
    this.vx += (dir * MOVE_SPEED - this.vx) * Math.min(1, dt * 10);
    this.player.x += this.vx * dt;
    if (this.player.x < -30) this.player.x = width + 30;
    if (this.player.x > width + 30) this.player.x = -30;
    if (Math.abs(this.vx) > 40) this.player.setFlipX(this.vx < 0);

    // vertical
    const prevFeet = this.player.y + 42;
    if (this.jet > 0) {
      this.jet -= dt;
      this.vy = -1500;
      this.flames.emitParticleAt(this.player.x + (this.player.flipX ? 14 : -14), this.player.y + 40, 2);
      if (this.jet <= 0) { this.jetpack.setVisible(false); this.vy = -700; }
    } else this.vy = Math.min(1300, this.vy + GRAVITY * dt);
    this.player.y += this.vy * dt;
    const feet = this.player.y + 42;
    this.jetpack.setVisible(this.jet > 0).setPosition(this.player.x + (this.player.flipX ? 16 : -16), this.player.y + 6).setFlipX(this.player.flipX);
    // rising (a bounce or the jetpack): fist up; dropping: the fall pose
    if (this.jet > 0 && !this.dying) this.player.setTexture('pc-jump');
    else if (this.vy > 150 && !this.dying) this.player.setTexture('pc-fall');

    // ground at the very start
    if (!this.dying && this.vy > 0 && feet >= height - 70 && this.topY > this.startY - 600) {
      this.player.y = height - 70 - 42;
      this.bounce(JUMP_V, this.player.x, height - 70);
      this.sfxAt(rng.pick(['jump1', 'jump2']), this.player.x, { volume: 0.35 });
    }

    // platforms
    for (const p of this.plats) {
      if (p.dead) continue;
      this.course.movePlat(p, dt);
      if (this.dying || this.vy <= 0 || this.jet > 0) continue;
      const top = p.img.y - 24;
      if (prevFeet <= top + 4 && feet >= top && Math.abs(this.player.x - p.img.x) < PLAT_W / 2 + 22) {
        if (p.kind === 'break') {
          p.dead = true;
          this.sfxAt('break', p.img.x, { volume: 0.55 });
          burst(this, p.img.x, p.img.y, [0x8b5a2b, 0xc8955c], 14, 220);
          this.tweens.add({ targets: p.img, y: p.img.y + 300, angle: rng.int(-40, 40), alpha: 0, duration: 600, onComplete: () => p.img.destroy() });
          continue;
        }
        this.player.y = top - 42;
        if (p.spring && Math.abs(this.player.x - p.spring.x) < 46) {
          p.spring.setTexture('spring-out');
          this.time.delayedCall(250, () => p.spring?.active && p.spring.setTexture('spring'));
          this.bounce(SPRING_V, this.player.x, top);
          this.sfxAt('spring', this.player.x, { volume: 0.6 });
          this.tweens.add({ targets: this.player, angle: this.player.flipX ? -360 : 360, duration: 700, onComplete: () => this.player.setAngle(0) });
        } else {
          this.bounce(JUMP_V, this.player.x, top);
          this.sfxAt(rng.pick(['jump1', 'jump2']), this.player.x, { volume: 0.35 });
        }
      }
    }

    // enemies
    for (const e of this.enemies) {
      if (e.dead) continue;
      this.course.flyEnemy(e, dt);
      if (this.dying) continue;
      const dx = this.player.x - e.img.x, dy = this.player.y - e.img.y;
      if (Math.abs(dx) < 50 && Math.abs(dy) < 60) {
        if (this.jet > 0) this.killEnemy(e, false);
        else if (this.vy > 0 && dy < -15 && e.kind !== 'spikeball') {
          this.killEnemy(e, true);
          this.bounce(JUMP_V * 1.1, this.player.x, this.player.y + 40);
        } else this.die('ouch');
      }
    }

    // items
    for (const it of this.items) {
      if (!it.img.active) continue;
      if (it.plat && it.plat.vx) it.img.x = it.plat.img.x;
      if (this.dying || Phaser.Math.Distance.Between(it.img.x, it.img.y, this.player.x, this.player.y) > 65) continue;
      if (it.kind === 'jet') {
        this.jet = 2.6;
        this.sfxAt('jet', it.img.x, { volume: 0.6 });
        this.flashField(0xffd23f, 120);
      } else {
        const pts = it.kind === 'gold' ? 100 : 20;
        this.bonus += pts;
        popup(this, it.img.x, it.img.y - 30, '+' + pts);
        this.sfxAt(it.kind === 'gold' ? 'gold' : 'carrot', it.img.x, { volume: it.kind === 'gold' ? 0.6 : 0.4 });
      }
      burst(this, it.img.x, it.img.y, [0xff9a2e, 0x5dff7a, 0xffd23f], 14, 240);
      it.img.destroy();
    }

    // camera follows upward only
    if (!this.dying) cam.scrollY = Math.min(cam.scrollY, this.player.y - height * 0.45);
    if (this.player.y < this.topY) {
      this.topY = this.player.y;
      const m = Math.floor(this.altitude() / 500);
      if (m > this.milestone) {
        this.milestone = m;
        this.bonus += 50;
        popup(this, width / 2, cam.scrollY + height * 0.3, `${m * 500} ${t('meters')}!`, '#5dff7a', 40);
        this.sfx('milestone', { volume: 0.6, exact: true });
      }
    }
    this.updateHud();

    // sky colour + stars by altitude
    cam.setBackgroundColor(skyColor(this.altitude()));
    this.stars.setAlpha(starAlpha(this.altitude()));
    this.stars.tilePositionY = cam.scrollY * 0.05;
    for (const h of this.hills) if (h.visible && h.y - cam.scrollY * h.scrollFactorY - 1011 > height) h.setVisible(false);

    this.generate();
    this.cleanup();

    if (!this.dying && this.player.y > cam.scrollY + height + 60) this.die('fell');
  }

  private killEnemy(e: Enemy, stomp: boolean): void {
    e.dead = true;
    this.bonus += 50;
    popup(this, e.img.x, e.img.y - 40, '+50');
    this.sfxAt('stomp', e.img.x, { volume: 0.6 });
    shake(this, 0.008, 120);
    burst(this, e.img.x, e.img.y, [0xffd23f, 0xffffff, 0xff9a2e], 22, 320);
    this.tweens.add({ targets: e.img, y: e.img.y + (stomp ? 600 : -200), angle: 180, alpha: 0, duration: 700, onComplete: () => e.img.destroy() });
  }

  private cleanup(): void {
    this.course.cleanup(this.cameras.main.scrollY + FH + 200);
  }
}
