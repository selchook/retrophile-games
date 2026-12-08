import Phaser from 'phaser';
import { ArcadeScene, CHARACTER_FRAME, Controls, burst, shake, popup, txt, t, rng, hudChip, HudChip, HUD_MARGIN, HUD_ROW2_Y, showKeyHelp } from '@core';
import { FW, FH, FieldFrame, sidePanels } from './frame';
import { boardLayout, legendLayout, paintMeadow, progressLayout } from './sides';
import {
  type Kind, GROUND_Y, BASKET_W, HERO_SCALE, HERO_FEET, BASKET_UP, RUN_SPEED, GEM_COLORS, drawField, makeBasketTexture, itemSprite,
} from './view';

export { HERO_SCALE };
interface Item {
  img: Phaser.GameObjects.Image;
  kind: Kind;
  vy: number;
  vx: number;
  value: number;
  r: number;
  sway: number;
  t: number;
  done: boolean;
}

const MAX_LIVES = 3;
const CATCHES_PER_LEVEL = 15;

/**
 * Flash that never fully covers the view (the core camera flash starts opaque), over the field:
 * the whole screen in portrait, the framed field in landscape (frame.ts).
 */
function softFlash(scene: Phaser.Scene, color: number, ms = 120): void {
  const r = scene.add.rectangle(0, 0, FW, FH, color, 0.4).setOrigin(0).setDepth(8000);
  scene.tweens.add({ targets: r, alpha: 0, duration: ms * 2, onComplete: () => r.destroy() });
}

export class PlayScene extends ArcadeScene {
  private controls!: Controls;
  private player!: Phaser.GameObjects.Image;
  private basket!: Phaser.GameObjects.Image;
  private magnetFx!: Phaser.GameObjects.Arc;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private comboChip!: HudChip;
  private hint!: Phaser.GameObjects.Text;
  /** Landscape: the field framed in the middle, the HUD and two boards beside it (frame.ts, sides.ts). */
  private frame!: FieldFrame;
  private levelChip: HudChip | null = null;
  private progress: { g: Phaser.GameObjects.Graphics; count: Phaser.GameObjects.Text; x: number; y: number; w: number } | null = null;
  private items: Item[] = [];
  private lives = MAX_LIVES;
  private level = 1;
  private catches = 0;
  private combo = 0;
  private spawnCd = 0;
  private magnet = 0;
  private hurtT = 0;
  private walkT = 0;
  private rainT = 0;

  createGame(): void {
    // the field keeps its 720 × 1280 world in both orientations; landscape frames it (frame.ts)
    const width = FW, height = FH;
    this.frame = new FieldFrame(this);
    this.levelChip = null; this.progress = null;
    this.items = [];
    this.lives = MAX_LIVES; this.level = 1; this.catches = 0; this.combo = 0;
    this.spawnCd = 1; this.magnet = 0; this.hurtT = 0; this.walkT = 0; this.rainT = 0;

    drawField(this, -10);
    makeBasketTexture(this);

    this.player = this.add.image(width / 2, HERO_FEET, 'cc-hero-front').setOrigin(0.5, CHARACTER_FRAME.originY).setScale(HERO_SCALE).setDepth(10);
    this.basket = this.add.image(width / 2, 0, 'cc-basket').setDepth(11);
    this.magnetFx = this.add.circle(width / 2, 0, 120, 0xff4fa3, 0.12).setStrokeStyle(4, 0xff4fa3, 0.7).setDepth(9).setVisible(false);
    this.sparks = this.add.particles(0, 0, 'cc-spark', {
      speed: { min: 80, max: 260 }, angle: { min: 200, max: 340 }, scale: { start: 0.14, end: 0 }, lifespan: 500,
      tint: [0xffd23f, 0xffffff], blendMode: 'ADD', emitting: false,
    }).setDepth(20);

    // the score multiplier in a chip on the second HUD row, right
    this.comboChip = hudChip(this, this.scale.width - HUD_MARGIN, HUD_ROW2_Y, { align: 'right', label: t('combo'), text: '', color: '#ffd23f' }).setVisible(false);
    if (this.frame.land) this.buildSides();
    // touch: floating joystick anywhere on the screen, read as axisX
    this.controls = new Controls(this, { joystick: true });
    // touch: how to run, once at the start (landscape: screen-size, over the field); desktop: the
    // keys as key caps the first time (main.ts keyHelp), over the field above the hero
    const hintText = this.controls.touchUi ? t('stickHint') : '';
    this.hint = this.frame.land
      ? txt(this, this.frame.screenX(width / 2), this.frame.screenY(height * 0.62), hintText, { size: 30 }).setScrollFactor(0).setDepth(50)
      : txt(this, width / 2, height * 0.62, hintText, { size: 40 }).setDepth(50);
    this.tweens.add({ targets: this.hint, alpha: 0, delay: 1800, duration: 600 });
    if (!this.controls.touchUi) {
      const f = this.frame.screen;
      showKeyHelp(this, this.frame.land ? { x: f.x + f.w / 2, maxW: f.w - 24, bottom: 270 } : { bottom: 480 });
    }

    this.updateHud();
  }

  /**
   * Landscape: the meadow beside the field, the level chip under the score, the left board's
   * progress to the next level and the right board's legend of what each item is worth.
   */
  private buildSides(): void {
    const { width, height } = this.scale;
    sidePanels(this, 'cc-sides', this.frame.screen, -1000, paintMeadow(this, true));
    this.levelChip = hudChip(this, HUD_MARGIN, HUD_ROW2_Y, { label: t('level'), text: '1' });
    const B = boardLayout(width, height, this.frame.screen);
    const P = progressLayout(B.left);
    const D = -990, ink = '#3d200b';
    txt(this, B.left.x + B.left.w / 2, P.titleY, t('nextLevel'), { title: true, size: 26, color: '#c2410c', stroke: '#fff8e6', strokeThickness: 4, shadow: false }).setScrollFactor(0).setDepth(D);
    this.progress = {
      g: this.add.graphics().setScrollFactor(0).setDepth(D),
      count: txt(this, B.left.x + B.left.w / 2, P.countY, '', { size: 26, color: ink, strokeThickness: 0, shadow: false }).setScrollFactor(0).setDepth(D),
      x: P.barX, y: P.barY, w: P.barW,
    };
    const L = legendLayout(B.right);
    txt(this, B.right.x + B.right.w / 2, L.titleY, t('lgTitle'), { title: true, size: 26, color: '#c2410c', stroke: '#fff8e6', strokeThickness: 4, shadow: false }).setScrollFactor(0).setDepth(D);
    const rows: [string, number, string, string][] = [
      ['cc-coin-bronze', 0.42, '5', ink], ['cc-coin-silver', 0.42, '10', ink], ['cc-coin-gold', 0.42, '20', ink],
      ['cc-gem-blue', 0.4, '50', ink], ['cc-star', 0.4, t('lgMagnet'), '#d6247a'], ['cc-heart', 0.32, t('lgLife'), '#d6247a'], ['cc-bomb', 0.36, t('lgBomb'), '#c62828'],
    ];
    rows.forEach(([key, sc, label, color], i) => {
      const img = this.add.image(L.iconX, L.rows[i], key).setScale(sc).setScrollFactor(0).setDepth(D);
      if (key === 'cc-bomb') img.setTint(0x4a4a5a);
      txt(this, L.textX, L.rows[i], label, { title: true, size: 24, color, stroke: '#fff8e6', strokeThickness: 4, shadow: false }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(D);
    });
  }

  /** Landscape: the catches toward the next level as a bar on the left board. */
  private drawProgress(): void {
    const p = this.progress;
    if (!p) return;
    const n = this.catches % CATCHES_PER_LEVEL;
    p.g.clear();
    p.g.fillStyle(0x6b3e1f, 1).fillRoundedRect(p.x, p.y - 14, p.w, 28, 14);
    p.g.fillStyle(0x2a1606, 1).fillRoundedRect(p.x + 4, p.y - 10, p.w - 8, 20, 10);
    if (n > 0) p.g.fillStyle(0xf6c21c, 1).fillRoundedRect(p.x + 4, p.y - 10, Math.max(20, (p.w - 8) * n / CATCHES_PER_LEVEL), 20, 10);
    p.count.setText(`${n} / ${CATCHES_PER_LEVEL}`);
  }

  private get mult(): number {
    return Math.min(5, 1 + Math.floor(this.combo / 5));
  }

  private updateHud(): void {
    if (this.levelChip) this.levelChip.setText(this.level);
    else this.hud.setLevel(this.level);
    this.drawProgress();
    this.hud.setLives(this.lives, MAX_LIVES);
    this.comboChip.setText(`x${this.mult}`).setVisible(this.mult > 1);
  }

  /**
   * Second stage of the ramp: 0 up to level 13 (where the first-stage knobs have all hit their caps),
   * then rising toward 1 (0.63 at level 19, 0.86 at level 25). It pushes fall speed, bomb share,
   * swaying bombs and the bomb rain toward a fixed ceiling, so long runs keep getting harder.
   */
  private late(): number {
    return 1 - Math.exp(-Math.max(0, this.level - 13) / 6);
  }

  // ---------- spawning ----------
  private spawn(x?: number, forced?: Kind): void {
    const width = FW;
    const lvl = this.level;
    const bombChance = Math.min(0.4, 0.12 + 0.03 * (lvl - 1)) + 0.1 * this.late();
    let kind: Kind;
    if (forced) kind = forced;
    else if (rng.chance(bombChance)) kind = 'bomb';
    else if (this.lives < MAX_LIVES && rng.chance(0.015)) kind = 'heart';
    else if (rng.chance(0.025)) kind = 'star';
    else if (rng.chance(0.08 + lvl * 0.01)) kind = 'gem';
    else kind = rng.pick<Kind>(['bronze', 'bronze', 'silver', 'silver', 'gold']);

    const gem = kind === 'gem' ? rng.pick(GEM_COLORS) : undefined;
    const value = { bronze: 5, silver: 10, gold: 20, gem: 50, star: 25, heart: 0, bomb: 0 }[kind];
    const px = x ?? rng.int(50, width - 50);
    const img = itemSprite(this, kind, px, 8, gem);
    const speed = (Math.min(760, 250 + 42 * (lvl - 1)) + 120 * this.late()) * rng.int(88, 115) / 100;
    this.items.push({
      img, kind, value, vy: kind === 'star' || kind === 'heart' ? speed * 0.75 : speed, vx: 0, r: 30,
      sway: kind === 'gem' || kind === 'star' || (kind === 'bomb' && lvl >= 4 && rng.chance(0.4 + 0.2 * this.late())) ? rng.int(40, 90) : 0, t: rng.int(0, 100) / 10, done: false,
    });
  }

  private bombRain(): void {
    const width = FW, height = FH;
    const b = this.banner(width / 2, height * 0.35, t('bombs'), 34, '#ec3013').setScale(0.4);
    this.tweens.add({ targets: b, scale: 1, duration: 300, ease: 'Back.easeOut' });
    this.tweens.add({ targets: b, alpha: 0, delay: 1100, duration: 300, onComplete: () => b.destroy() });
    // a line of bombs with one safe gap holding gold
    const n = 6, gap = rng.int(0, n - 1);
    for (let i = 0; i < n; i++) {
      const x = 60 + i * ((width - 120) / (n - 1));
      this.time.delayedCall(700, () => { if (!this.isOver) this.spawn(x, i === gap ? 'gold' : 'bomb'); });
    }
  }

  // ---------- update ----------
  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    const width = FW;
    this.hurtT = Math.max(0, this.hurtT - dt);
    this.magnet = Math.max(0, this.magnet - dt);

    // movement: keyboard or joystick axis; a half push already runs fast, a full push sprints
    const ax = this.controls.axisX;
    const vx = Math.sign(ax) * Math.pow(Math.abs(ax), 0.7) * RUN_SPEED;
    this.player.x = Phaser.Math.Clamp(this.player.x + vx * dt, 70, width - 70);
    if (this.hurtT > 0) this.player.setTexture('cc-hero-hit');
    else if (Math.abs(vx) > 30) {
      this.walkT += dt;
      this.player.setTexture(Math.floor(this.walkT * 9) % 2 ? 'cc-hero-walk1' : 'cc-hero-walk2').setFlipX(vx < 0);
    } else this.player.setTexture('cc-hero-front').setFlipX(false);
    const by = HERO_FEET - BASKET_UP;
    this.basket.setPosition(this.player.x, by);
    this.basket.setAngle(Phaser.Math.Clamp(vx / 120, -6, 6));
    this.magnetFx.setVisible(this.magnet > 0).setPosition(this.basket.x, by);
    if (this.magnet > 0) this.magnetFx.setAlpha(this.magnet < 1.5 ? (Math.floor(this.magnet * 8) % 2 ? 0.3 : 1) : 1);

    // spawn pacing ramps with level
    this.spawnCd -= dt;
    if (this.spawnCd <= 0) {
      this.spawn();
      this.spawnCd = Math.max(0.3, 0.95 - 0.07 * (this.level - 1)) * rng.int(80, 120) / 100;
    }
    if (this.level >= 3) {
      this.rainT += dt;
      if (this.rainT > Math.max(9, 18 - this.level) - 2 * this.late()) { this.rainT = 0; this.bombRain(); }
    }

    const top = by - 30;
    for (const it of this.items) {
      it.t += dt;
      it.img.y += it.vy * dt;
      if (it.sway) it.img.x += Math.cos(it.t * 3) * it.sway * dt;
      if (this.magnet > 0 && it.kind !== 'bomb' && it.img.y < top + 10 && it.img.y > top - 520) {
        it.img.x += Phaser.Math.Clamp(this.basket.x - it.img.x, -1, 1) * Math.min(Math.abs(this.basket.x - it.img.x), 600 * dt);
      }
      it.img.x = Phaser.Math.Clamp(it.img.x, 30, width - 30);
      if (it.img.y + it.r > top && it.img.y - it.r < top + 34 && Math.abs(it.img.x - this.basket.x) < BASKET_W / 2 + 6) {
        this.catchItem(it);
      } else if (it.img.y > GROUND_Y - 16) {
        this.landItem(it);
      }
    }
    this.items = this.items.filter((it) => !it.done);
  }

  private finish(it: Item): void {
    it.done = true;
    this.tweens.killTweensOf(it.img);
  }

  private catchItem(it: Item): void {
    this.finish(it);
    const { x, y } = it.img;
    if (it.kind === 'bomb') {
      it.img.destroy();
      this.explode(x, y, true);
      return;
    }
    // squash the basket
    this.tweens.add({ targets: this.basket, scaleY: 0.8, scaleX: 1.1, duration: 70, yoyo: true });
    this.tweens.add({ targets: it.img, y: y + 20, scale: 0, alpha: 0, duration: 140, onComplete: () => it.img.destroy() });
    if (it.kind === 'heart') {
      this.lives = Math.min(MAX_LIVES, this.lives + 1);
      popup(this, x, y - 40, t('life'), '#ff4fa3');
      this.sfxAt('heart', x, { volume: 0.6 });
      burst(this, x, y, [0xff4fa3, 0xffffff], 20, 260);
      this.updateHud();
      return;
    }
    if (it.kind === 'star') {
      this.magnet = 7;
      popup(this, x, y - 70, t('magnet'), '#ff4fa3', 24);
      this.sfxAt('magnet', x, { volume: 0.55 });
      softFlash(this, 0xff4fa3, 90);
    }
    const prevMult = this.mult;
    this.combo++;
    this.catches++;
    this.addScore(it.value * this.mult, x, y - 40);
    this.sparks.explode(it.kind === 'gem' ? 14 : 8, x, y);
    if (it.kind === 'gem') { this.sfxAt('gem', x, { volume: 0.5 }); burst(this, x, y, [0x3ee6ff, 0xffffff, 0x5dff7a], 14, 240); }
    else this.sfxAt('coin', x, { volume: 0.35, detune: Math.min(this.combo, 20) * 30, exact: true });
    if (this.mult > prevMult) {
      this.sfx('combo', { volume: 0.55, delay: 0.06 });
      this.tweens.killTweensOf(this.comboChip);
      this.comboChip.setScale(1);
      this.tweens.add({ targets: this.comboChip, scale: 1.25, duration: 120, yoyo: true });
      popup(this, this.player.x, this.basket.y - 110, `${t('combo')} x${this.mult}`, '#3ee6ff', 26);
    }
    if (this.catches % CATCHES_PER_LEVEL === 0) this.levelUp();
    this.updateHud();
  }

  private landItem(it: Item): void {
    this.finish(it);
    const { x } = it.img;
    if (it.kind === 'bomb') {
      it.img.destroy();
      this.explode(x, GROUND_Y - 20, false);
      return;
    }
    // missed valuables break the combo
    if (it.kind !== 'heart' && it.kind !== 'star') {
      if (this.combo >= 5) { popup(this, x, GROUND_Y - 60, `${t('combo')} 0`, '#ec3013', 18); this.sfx('broken', { volume: 0.4 }); }
      this.combo = 0;
      this.updateHud();
    }
    this.sfxAt('thud', x, { volume: 0.3 });
    burst(this, x, GROUND_Y - 10, [0x8bc34a, 0xffffff], 6, 120);
    this.tweens.add({ targets: it.img, y: GROUND_Y - 4, alpha: 0, scale: 0.2, duration: 220, onComplete: () => it.img.destroy() });
  }

  private explode(x: number, y: number, caught: boolean): void {
    const smoke = this.add.particles(x, y, 'cc-smoke', {
      speed: { min: 40, max: 160 }, scale: { start: 0.25, end: 0.6 }, alpha: { start: 0.7, end: 0 }, lifespan: 700,
      tint: [0x555555, 0x333333], emitting: false,
    }).setDepth(19);
    smoke.explode(caught ? 10 : 5);
    this.time.delayedCall(900, () => smoke.destroy());
    burst(this, x, y, [0xffd23f, 0xec3013, 0xff8c00], caught ? 36 : 16, caught ? 420 : 240);
    this.sfxAt(caught ? 'boom' : 'boomFar', x, { volume: caught ? 0.8 : 0.4 });
    if (!caught) { shake(this, 0.004, 100); return; }
    this.lives--;
    this.combo = 0;
    this.hurtT = 0.6;
    popup(this, x, y - 50, t('boom'), '#ec3013', 30);
    this.sfxAt(this.lives <= 0 ? 'death' : 'hurt', x, { volume: this.lives <= 0 ? 0.7 : 0.5, delay: 0.08 });
    if (this.lives === 1) this.sfx('low', { volume: 0.45, delay: 0.7 });
    shake(this, 0.022, 320);
    softFlash(this, 0xec3013, 160);
    this.updateHud();
    if (this.lives <= 0) {
      this.player.setTexture('cc-hero-hit');
      this.tweens.add({ targets: this.basket, y: GROUND_Y, angle: 120, duration: 500, ease: 'Bounce.easeOut' });
      this.endGame({ delay: 1000 });
    }
  }

  /**
   * A banner at field (x, y): on the field in portrait; landscape: on the screen at the same spot
   * and at screen size, so it reads as well as on a phone (the field is shown at 0.5625 there).
   */
  private banner(x: number, y: number, s: string, size: number, color: string): Phaser.GameObjects.Text {
    if (!this.frame.land) return txt(this, x, y, s, { title: true, size, color }).setDepth(60);
    return txt(this, this.frame.screenX(x), this.frame.screenY(y), s, { title: true, size: Math.round(size * 0.8), color }).setScrollFactor(0).setDepth(60);
  }

  /** Pans by where it happens on the screen (landscape: through the field's frame). */
  sfxAt(key: string, x: number, config?: Parameters<ArcadeScene['sfxAt']>[2]): void {
    super.sfxAt(key, this.frame ? this.frame.screenX(x) : x, config);
  }

  private levelUp(): void {
    const width = FW, height = FH;
    this.level++;
    this.sfx('level', { volume: 0.65, exact: true });
    const b = this.banner(width / 2, height * 0.42, `${t('level')} ${this.level}`, 46, '#ffd23f').setScale(0.3);
    this.tweens.add({ targets: b, scale: 1, duration: 320, ease: 'Back.easeOut' });
    this.tweens.add({ targets: b, alpha: 0, delay: 900, duration: 400, onComplete: () => b.destroy() });
    burst(this, width / 2, height * 0.42, [0xffd23f, 0xffffff], 24, 380);
  }
}
