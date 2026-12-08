import Phaser from 'phaser';
import { ArcadeScene, burst, shake, flash, txt, t, rng, showKeyHelp } from '@core';
import { type FieldFrame, FW, FH, framePlay } from './frame';
import { type SidePanels, buildPanels, scrollPanels, panelGaps, panelMedal } from './panels';
import {
  type Obstacle, type Sky, BIOMES, MEDALS, ROCK_W, EDGE, FLAP_V, SPACING, SKY, PLANE_X, PLANE_Y, speedAt, makeSky, scrollSky, paintBiome,
  makePlane, makePuffs, spawnPair, movePair, hitsRock, planeBody, hitsBand, fall,
} from './world';

export class PlayScene extends ArcadeScene {
  private sky!: Sky;
  private plane!: Phaser.GameObjects.Sprite;
  private puffs!: Phaser.GameObjects.Particles.ParticleEmitter;
  private readyGroup: Phaser.GameObjects.GameObject[] = [];
  private obstacles: Obstacle[] = [];
  private stars: Phaser.GameObjects.Image[] = [];
  private state: 'ready' | 'fly' | 'dead' = 'ready';
  private vy = 0;
  private gaps = 0;
  private biome = 0;
  private nextSpawnX = 0;
  private puffCd = 0;
  private frame!: FieldFrame;
  private panels: SidePanels | null = null;

  createGame(): void {
    // the 720 x 1280 field: the whole screen on a phone, framed between side panels in landscape (frame.ts)
    const width = FW, height = FH;
    this.frame = framePlay(this);
    this.obstacles = []; this.stars = []; this.readyGroup = [];
    this.state = 'ready'; this.vy = 0; this.gaps = 0; this.biome = 0; this.puffCd = 0;

    this.cameras.main.setBackgroundColor(SKY);
    this.sky = makeSky(this);
    this.plane = makePlane(this, width * PLANE_X, height * PLANE_Y);
    this.puffs = makePuffs(this);
    this.panels = this.frame.land ? buildPanels(this, this.frame) : null;

    // "get ready" overlay
    const title = txt(this, width / 2, height * 0.26, t('getReady'), { title: true, size: 46, color: '#ffd23f', strokeThickness: 10 });
    const sub = txt(this, width / 2, height * 0.34, t('tapFly'), { size: 34 });
    const tap = this.add.image(width * 0.3, height * 0.58, 'tap').setScale(1.6).setDepth(40);
    this.tweens.add({ targets: tap, y: tap.y + 18, duration: 420, yoyo: true, repeat: -1 });
    this.tweens.add({ targets: title, scale: 1.08, duration: 500, yoyo: true, repeat: -1 });
    for (const o of [title, sub]) o.setDepth(40);
    this.readyGroup = [title, sub, tap];

    this.nextSpawnX = width + 120;
    this.updateHud();

    // a tap anywhere flaps (the side panels too), but not on the pause button (screen corner)
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.x > this.scale.width - 130 && p.y < 130) return;   // pause button
      this.tapInput();
    });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (['Space', 'ArrowUp', 'KeyW', 'KeyZ', 'Enter'].includes(e.code)) this.tapInput();
    });
    // desktop: the keys along the bottom, the first time a round starts on this browser
    showKeyHelp(this);
  }

  private updateHud(): void {
    // landscape: the gaps sit in the left panel's chip instead of over the field
    if (this.panels) panelGaps(this.panels, this.gaps);
    else this.hud.setCenter(`${t('gaps')} ${this.gaps}`);
  }

  /** A flash over the field (the core's flash covers the main camera's screen, unframed). */
  private flashField(color: number, ms: number): void {
    if (!this.frame.land) { flash(this, color, ms); return; }
    const r = this.add.rectangle(0, 0, FW, FH, color, 0.45).setOrigin(0).setDepth(9000).setData('field', true);
    this.tweens.add({ targets: r, alpha: 0, duration: Math.max(ms, 80), onComplete: () => r.destroy() });
  }

  private tapInput(): void {
    if (this.isOver || this.state === 'dead') return;
    if (this.state === 'ready') {
      this.state = 'fly';
      for (const o of this.readyGroup) this.tweens.add({ targets: o, alpha: 0, duration: 250, onComplete: () => o.destroy() });
    }
    this.vy = FLAP_V;
    this.sfx(rng.pick(['flap1', 'flap2']), { volume: 0.32 });
    this.puffs.emitParticleAt(this.plane.x - 40, this.plane.y + 6, 3);
    this.tweens.add({ targets: this.plane, scaleX: 1.12, scaleY: 0.9, duration: 70, yoyo: true });
  }

  private speed(): number {
    return speedAt(this.gaps);
  }

  private spawnObstacle(x: number): void {
    const { o, star } = spawnPair(this, x, this.gaps, this.biome);
    this.obstacles.push(o);
    // a bonus star floats between this gap and the next one
    if (star) this.stars.push(star);
  }

  private passGap(o: Obstacle): void {
    o.passed = true;
    this.gaps++;
    this.addScore(10, this.plane.x + 40, this.plane.y - 60);
    this.sfx('pass', { volume: 0.4 });
    this.updateHud();
    for (const [n, m, bonus] of MEDALS) if (this.gaps === n) this.medal(m, bonus);
    if (this.gaps % 12 === 0) this.nextBiome();
  }

  private medal(kind: string, bonus: number): void {
    const width = FW, height = FH;
    if (this.panels) panelMedal(this.panels, kind);
    const img = this.add.image(width / 2, height * 0.3, 'medal-' + kind).setDepth(60).setScale(0);
    const label = txt(this, width / 2, height * 0.3 + 100, t(kind), { title: true, size: 28, color: '#ffd23f' }).setDepth(60).setAlpha(0);
    this.tweens.add({ targets: img, scale: 1.3, duration: 450, ease: 'Back.easeOut' });
    this.tweens.add({ targets: label, alpha: 1, duration: 300 });
    this.tweens.add({ targets: [img, label], alpha: 0, delay: 1600, duration: 400, onComplete: () => { img.destroy(); label.destroy(); } });
    burst(this, width / 2, height * 0.3, [0xffd23f, 0xffffff, 0xff4fa3], 50, 420);
    this.addScore(bonus, width / 2, height * 0.3 - 80);
    this.sfx('medal', { volume: 0.6, exact: true });
  }

  private nextBiome(): void {
    this.biome = (this.biome + 1) % BIOMES.length;
    paintBiome(this.sky, this.biome);
    this.flashField(0xffffff, 200);
    this.sfx('biome', { volume: 0.45 });
  }

  private crash(): void {
    if (this.state === 'dead') return;
    this.state = 'dead';
    const height = FH;
    this.sfx('crash', { volume: 0.7 });
    this.time.delayedCall(120, () => this.sfx('fall', { volume: 0.45 }));
    shake(this, 0.025, 320);
    this.flashField(0xec3013, 160);
    burst(this, this.plane.x, this.plane.y, [0xec3013, 0xffd23f, 0x444444], 40, 420);
    this.plane.anims.stop();
    this.plane.setTint(0x999999);
    this.tweens.add({ targets: this.plane, y: height - EDGE - 20, angle: 90, duration: 600, ease: 'Quad.easeIn' });
    this.endGame({ delay: 1100, title: t('crashed') });
  }

  /**
   * Rewarded continue (core ads): the plane is back in the air, the rocks right in front of it are
   * cleared and the world waits in "get ready" until the next tap.
   */
  revive(): void {
    const width = FW, height = FH;
    this.tweens.killTweensOf(this.plane);
    this.plane.clearTint().setAngle(0).setScale(1).setY(height * PLANE_Y).play('prop');
    this.vy = 0;
    this.obstacles = this.obstacles.filter((o) => {
      if (o.x < this.plane.x - ROCK_W || o.x > this.plane.x + 360) return true;
      burst(this, o.x, o.gapY, [0xffffff, 0xd5ecf5], 18, 260);
      this.tweens.add({ targets: [o.top, o.bot], alpha: 0, duration: 250, onComplete: () => { o.top.destroy(); o.bot.destroy(); } });
      return false;
    });
    const sub = txt(this, width / 2, height * 0.36, t('tapFly'), { size: 34 }).setDepth(40);
    const tap = this.add.image(width * 0.3, height * 0.58, 'tap').setScale(1.6).setDepth(40);
    this.tweens.add({ targets: tap, y: tap.y + 18, duration: 420, yoyo: true, repeat: -1 });
    this.readyGroup = [sub, tap];
    this.state = 'ready';
  }

  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    const width = FW, height = FH;
    const flying = this.state === 'fly';
    const sp = this.state === 'ready' ? 140 : this.speed();

    scrollSky(this.sky, sp * dt);
    if (this.panels && this.state !== 'dead') scrollPanels(this.panels, sp * dt, this.gaps);

    if (this.state === 'ready') {
      this.plane.y = height * PLANE_Y + Math.sin(this.elapsed * 4) * 16;
      return;
    }
    if (!flying) return;

    // plane physics
    this.vy = fall(this.plane, this.vy, dt);
    this.puffCd -= dt;
    if (this.puffCd <= 0) { this.puffCd = 0.12; this.puffs.emitParticleAt(this.plane.x - 44, this.plane.y + 4, 1); }

    // world scroll + spawning
    const dx = sp * dt;
    this.nextSpawnX -= dx;
    if (this.nextSpawnX <= width + 120) { this.spawnObstacle(this.nextSpawnX); this.nextSpawnX += SPACING; }

    const body = planeBody(this.plane);
    for (const o of this.obstacles) {
      movePair(o, dx, this.elapsed, height);
      if (!o.passed && o.x < this.plane.x - ROCK_W / 2) this.passGap(o);
      if (Math.abs(o.x - this.plane.x) < ROCK_W && hitsRock(o, body, height)) { this.crash(); return; }
    }
    this.obstacles = this.obstacles.filter((o) => {
      if (o.x > -ROCK_W) return true;
      o.top.destroy(); o.bot.destroy();
      return false;
    });

    this.stars = this.stars.filter((s) => {
      s.x -= dx;
      if (Phaser.Math.Distance.Between(s.x, s.y, this.plane.x, this.plane.y) < 55) {
        burst(this, s.x, s.y, [0xffd23f, 0xffffff], 18, 260);
        this.addScore(25, s.x, s.y - 30);
        this.sfx('star', { volume: 0.55 });
        s.destroy();
        return false;
      }
      if (s.x < -60) { s.destroy(); return false; }
      return true;
    });

    if (hitsBand(this.plane.y, height)) this.crash();
  }
}
