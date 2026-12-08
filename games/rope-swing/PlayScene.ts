import Phaser from 'phaser';
import { ArcadeScene, burst, shake, flash, popup, ensurePixel, showKeyHelp, t, txt, COLORS, playerCharacter } from '@core';
import {
  W, H, TOPS, HAND, SCREEN_X, FULL_M, HERO_SCALE, HERO_ORIGIN_Y, ROPE_DX, ROPE_DY, hangGrip, extendCourse, hookRope, letGo,
  stepBody, heroPose, addScenery, groundArt, ceilArt, coinArt, drawRope, fistAt, S, T,
} from './view';

// The course, the rope and the physics are shared with the menu's attract mode (view.ts).

interface Ground { x: number; w: number; top: number; spikeA: number; spikeB: number; objs: Phaser.GameObjects.GameObject[] }
interface Ceil { x: number; w: number; bottom: number; spikeA: number; spikeB: number; objs: Phaser.GameObjects.GameObject[] }
interface Coin { img: Phaser.GameObjects.Image; x: number; y: number }

export class PlayScene extends ArcadeScene {
  private hero!: Phaser.GameObjects.Sprite;
  private rope!: Phaser.GameObjects.Graphics;
  private bgFar!: Phaser.GameObjects.TileSprite;
  private bgNear!: Phaser.GameObjects.TileSprite;
  private dust!: Phaser.GameObjects.Particles.ParticleEmitter;
  private grounds: Ground[] = [];
  private ceils: Ceil[] = [];
  private coins: Coin[] = [];
  private keys: Phaser.Input.Keyboard.Key[] = [];
  // the hero's Body (view.ts): public, so the shared rules move it in place
  px = 0; py = 0; vx = 0; vy = 0;
  grounded = true;
  attached = false;
  ax = 0; ay = 0; ropeLen = 0; ropeTarget = 0;
  private startX = 0;
  private ropeShow = 0;                 // rope tip travel (0..1) for the firing animation
  private missRope: { x: number; y: number; t: number } | null = null;
  private held = false;
  private retry = 0;
  private started = false;
  private startT = 0;
  private dead = false;
  private genX = 0;
  private ceilX = 0;
  private coinCount = 0;
  private meters = 0;
  private nextMilestone = 250;
  private animT = 0;
  private lean = 0;
  private runSpeed = 340;
  private grip = hangGrip(playerCharacter());

  createGame(): void {
    this.grounds = []; this.ceils = []; this.coins = []; this.keys = [];
    this.vx = 0; this.vy = 0; this.grounded = true; this.attached = false; this.ropeShow = 0; this.missRope = null;
    this.held = false; this.retry = 0; this.started = false; this.startT = 0; this.dead = false;
    this.coinCount = 0; this.meters = 0; this.nextMilestone = 250; this.animT = 0; this.lean = 0; this.runSpeed = 340;
    this.cameras.main.setScroll(0, 0);
    this.grip = hangGrip(playerCharacter());

    ({ bgFar: this.bgFar, bgNear: this.bgNear } = addScenery(this));

    // opening stretch: flat ground, solid ceiling, nothing to fear
    this.addGround(0, 26, TOPS[0], 0, 0);
    this.genX = 26 * T;
    this.ceilX = 0;
    this.generate();

    this.startX = 5 * T;
    this.px = this.startX; this.py = TOPS[0] - HAND;
    this.rope = this.add.graphics().setDepth(19);
    this.hero = this.add.sprite(this.px, this.py, 'pc-stand').setScale(HERO_SCALE).setOrigin(0.5, HERO_ORIGIN_Y).setDepth(20);
    this.dust = this.add.particles(0, 0, ensurePixel(this), {
      speedX: { min: -120, max: -30 }, speedY: { min: -80, max: -10 }, lifespan: 380,
      scale: { start: 2.2, end: 0 }, tint: [0xc8a26a, 0x8b6a3e], emitting: false,
    }).setDepth(18);

    this.hud.setCenter(t('meters', { n: 0 }));
    this.hud.setRight(`${t('coins')} 0`);

    const go = txt(this, W / 2, H * 0.36, t('go'), { title: true, size: 64, color: '#ffd23f' }).setScrollFactor(0).setDepth(9000).setScale(0.2);
    this.tweens.add({ targets: go, scale: 1, duration: 300, ease: 'Back.easeOut', delay: 300 });
    this.tweens.add({ targets: go, alpha: 0, delay: 1300, duration: 300, onComplete: () => go.destroy() });
    const tip = txt(this, W / 2, H * 0.5, t('tutorial'), { size: 34, color: '#ffffff', strokeThickness: 6 }).setScrollFactor(0).setDepth(9000);
    this.tweens.add({ targets: tip, alpha: 0, delay: 4200, duration: 500, onComplete: () => tip.destroy() });

    const kb = this.input.keyboard;
    if (kb) for (const k of ['SPACE', 'UP', 'W', 'Z', 'ENTER']) this.keys.push(kb.addKey(k, true));
    showKeyHelp(this);
  }

  // ---------- world generation ----------

  private difficulty(): number {
    return Phaser.Math.Clamp(this.meters / FULL_M, 0, 1);
  }

  private addGround(x: number, tiles: number, top: number, spikeA: number, spikeB: number): Ground {
    const g: Ground = { x, w: tiles * T, top, spikeA, spikeB, objs: groundArt(this, x, tiles, top, spikeA, spikeB) };
    this.grounds.push(g);
    return g;
  }

  private addCeil(x: number, tiles: number, bottom: number, spikeA: number, spikeB: number): void {
    this.ceils.push({ x, w: tiles * T, bottom, spikeA, spikeB, objs: ceilArt(this, x, tiles, bottom, spikeA, spikeB) });
  }

  private addCoin(x: number, y: number): void {
    this.coins.push({ img: coinArt(this, x, y), x, y });
  }

  private generate(): void {
    const gen = { genX: this.genX, ceilX: this.ceilX };
    extendCourse(gen, this.cameras.main.scrollX + W + 1800, this.difficulty(), {
      grounds: this.grounds,
      ground: (x, tiles, top, a, b) => this.addGround(x, tiles, top, a, b),
      ceil: (x, tiles, bottom, a, b) => this.addCeil(x, tiles, bottom, a, b),
      coin: (x, y) => this.addCoin(x, y),
    });
    this.genX = gen.genX; this.ceilX = gen.ceilX;
  }

  private cleanup(): void {
    const left = this.cameras.main.scrollX - 300;
    const keepG: Ground[] = [];
    for (const g of this.grounds) {
      if (g.x + g.w < left) g.objs.forEach((o) => o.destroy());
      else keepG.push(g);
    }
    this.grounds = keepG;
    const keepC: Ceil[] = [];
    for (const c of this.ceils) {
      if (c.x + c.w < left) c.objs.forEach((o) => o.destroy());
      else keepC.push(c);
    }
    this.ceils = keepC;
    this.coins = this.coins.filter((c) => {
      // the spin tween repeats forever: stop it with the coin, or it keeps running on a dead image
      if (c.x < left) { this.tweens.killTweensOf(c.img); c.img.destroy(); return false; }
      return true;
    });
  }

  // ---------- rope ----------

  private fireRope(): void {
    if (hookRope(this, this.ceils, this.runSpeed)) {
      this.ropeShow = 0;
      this.sfxAt('fire', this.px - this.cameras.main.scrollX, { volume: 0.4 });
      this.time.delayedCall(70, () => {
        if (this.attached) {
          this.sfxAt('attach', this.ax - this.cameras.main.scrollX, { volume: 0.45 });
          burst(this, this.ax, this.ay, [0xb0b8c0, 0xffffff], 6, 120);
        }
      });
      return;
    }
    // nothing to hook on: the rope flies out and drops
    this.missRope = { x: this.px + ROPE_DX * 260, y: this.py + ROPE_DY * 260, t: 0.25 };
    this.sfx('miss', { volume: 0.35 });
    popup(this, this.px + 60, this.py - 80, t('miss'), '#ff4fa3', 18);
  }

  private releaseRope(): void {
    if (letGo(this)) this.sfxAt('release', SCREEN_X, { volume: 0.4 });
  }

  // ---------- death ----------

  private die(spiked: boolean): void {
    if (this.dead) return;
    this.dead = true;
    this.attached = false;
    this.rope.clear();
    this.hero.setTexture('pc-hit');
    shake(this, 0.015, 300);
    flash(this, COLORS.red, 160, 0.3);
    if (spiked) {
      this.sfx('spike', { volume: 0.8 });
      burst(this, this.px, this.py, [COLORS.red, 0xffffff], 30, 380);
      // knocked up, then down out of the screen
      this.tweens.add({ targets: this.hero, y: this.py - 140, duration: 280, ease: 'Quad.easeOut' });
      this.tweens.add({ targets: this.hero, y: H + 200, x: this.px - 60, delay: 280, duration: 800, ease: 'Quad.easeIn' });
    } else {
      this.sfx('fall', { volume: 0.7 });
      this.tweens.add({ targets: this.hero, y: H + 200, duration: 600, ease: 'Quad.easeIn' });
    }
    this.tweens.add({ targets: this.hero, angle: spiked ? -540 : 200, duration: 1100 });
    this.endGame({ title: spiked ? t('spiked') : t('fell'), delay: 1300 });
  }

  // ---------- frame ----------

  private inputHeld(): boolean {
    if (this.keys.some((k) => k.isDown)) return true;
    for (const p of this.input.manager.pointers) {
      if (p && p.isDown && !(p.x > W - 130 && p.y < 130)) return true;
    }
    return false;
  }

  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.startT += dt;
    if (!this.started) {
      if (this.startT > 0.9) { this.started = true; this.hero.setTexture('pc-walk1'); }
      else { this.render(dt); return; }
    }
    if (this.isOver) return;

    // input: hold fires the rope (retrying while held), release lets go
    const held = this.inputHeld() && !this.dead;
    this.retry -= dt;
    if (held && !this.attached && (!this.held || this.retry <= 0)) {
      this.retry = 0.3;
      this.fireRope();
    }
    if (!held && this.held) this.releaseRope();
    this.held = held;

    this.runSpeed = 340 + 300 * this.difficulty();
    const n = Math.max(1, Math.ceil(dt / 0.006));
    for (let i = 0; i < n && !this.isOverOrDead(); i++) this.physics1(dt / n);

    // coins
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      if (Math.abs(c.x - this.px) < 44 && Math.abs(c.y - (this.py + 10)) < 56 && !this.dead) {
        this.coinCount++;
        this.sfxAt('coin', c.x - this.cameras.main.scrollX, { volume: 0.5 });
        burst(this, c.x, c.y, [0xffd23f, 0xffffff], 8, 160);
        this.tweens.killTweensOf(c.img);
        this.tweens.add({ targets: c.img, y: c.y - 50, alpha: 0, scale: 4, duration: 220, onComplete: () => c.img.destroy() });
        this.coins.splice(i, 1);
        this.hud.setRight(`${t('coins')} ${this.coinCount}`);
      }
    }

    // distance and score
    const m = Math.max(0, Math.floor((this.px - this.startX) / 50));
    if (m > this.meters) this.meters = m;
    this.setScore(this.meters + this.coinCount * 10);
    this.hud.setCenter(t('meters', { n: this.meters }));
    if (this.meters >= this.nextMilestone && !this.dead) {
      const label = `${this.nextMilestone} m!`;
      // SPEEDING UP! while the speed still rises, TOP SPEED! at the first sign past FULL_M, then the distance alone
      const note = this.nextMilestone < FULL_M ? t('faster') : this.nextMilestone - 250 < FULL_M ? t('topSpeed') : '';
      this.nextMilestone += 250;
      this.sfx('milestone', { volume: 0.6 });
      const b = txt(this, W / 2, H * 0.3, note ? `${label}\n${note}` : label, { title: true, size: 34, color: '#5dff7a', strokeThickness: 8 })
        .setScrollFactor(0).setDepth(9000).setScale(0.3);
      this.tweens.add({ targets: b, scale: 1, duration: 260, ease: 'Back.easeOut' });
      this.tweens.add({ targets: b, alpha: 0, delay: 1200, duration: 300, onComplete: () => b.destroy() });
    }

    this.generate();
    this.cleanup();
    this.render(dt);
  }

  private isOverOrDead(): boolean {
    return this.dead || this.isOver;
  }

  private physics1(dt: number): void {
    const end = stepBody(this, this.grounds, this.ceils, this.runSpeed, this.difficulty(), dt, (e) => {
      if (e === 'land') this.land();
      else this.sfx('bonk', { volume: e === 'wall' ? 0.4 : 0.3 });
    });
    if (end) this.die(end === 'spiked');
  }

  private land(): void {
    this.sfxAt('land', SCREEN_X, { volume: 0.45 });
    this.dust.explode(8, this.px, this.py + HAND);
    if (this.vy > 900) shake(this, 0.004, 100);
  }

  private render(dt: number): void {
    const cam = this.cameras.main;
    const target = this.px - SCREEN_X;
    cam.scrollX += (target - cam.scrollX) * Math.min(1, 7 * dt);
    if (cam.scrollX < 0) cam.scrollX = 0;
    this.bgFar.tilePositionX = cam.scrollX * 0.15 / S;
    this.bgNear.tilePositionX = cam.scrollX * 0.4 / S;

    this.hero.setPosition(this.px, this.py);
    this.animT += dt;
    if (!this.dead) {
      let lean = 0;
      if (!this.started) this.hero.setTexture('pc-stand');
      else {
        const pose = heroPose(this, this.animT, this.runSpeed, this.grip.tilt);
        this.hero.setTexture(pose.key);
        lean = pose.lean;
        if (this.grounded && !this.attached && Math.floor(this.animT * 12) % 3 === 0) this.dust.emitParticleAt(this.px - 8, this.py + HAND, 1);
      }
      this.lean += (lean - this.lean) * Math.min(1, 12 * dt);
      this.hero.setRotation(this.lean);
    }

    const r = this.rope;
    r.clear();
    if (this.attached && !this.dead) {
      this.ropeShow = Math.min(1, this.ropeShow + dt / 0.07);
      // tied to the fist of the hang pose, wherever the lean has turned it
      const [hx, hy] = fistAt(this.px, this.py, this.lean, this.grip);
      drawRope(r, hx, hy, hx + (this.ax - hx) * this.ropeShow, hy + (this.ay - hy) * this.ropeShow, this.ropeShow >= 1 ? { x: this.ax, y: this.ay } : null);
    } else if (this.missRope) {
      this.missRope.t -= dt;
      const k = Math.max(0, this.missRope.t / 0.25);
      r.lineStyle(3, 0xc8925a, k).lineBetween(this.px, this.py - 4, this.missRope.x, this.missRope.y + (1 - k) * 120);
      if (this.missRope.t <= 0) this.missRope = null;
    }
  }
}
