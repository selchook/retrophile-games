import Phaser from 'phaser';
import { ArcadeScene, burst, shake, popup, txt, t, rng, ensurePixel, hudChip, HudChip, HUD_ROW2_Y, showKeyHelp } from '@core';
import {
  BLOCK_H, START_W, SLIDE_LIM, SKY, BASE_COLOR, blockColor, makeBlockView, skyColor, starAlpha, makeStarTexture, makeGround, baseY as plinthY,
} from './view';
import { framePlay, FW, type FieldFrame } from './frame';
import { buildPanels, panelUpdate, panelSpeed, panelSky, type SidePanels } from './panels';

export { blockColor };

const MAX_W = 420;
const PERFECT = 9;          // px tolerance for a perfect drop
const GROW = 18;            // px regained per perfect drop once the streak is 3+
const FLOORS_PER_LEVEL = 10;
const MAX_LIVES = 3;
const MERCY_W = 160;       // after a miss the top block is rebuilt to at least this width
const ARM_TIME = 0.35;      // a fresh block can't be dropped instantly (stops accidental double taps)

interface Block {
  x: number;
  y: number;
  w: number;
  c: Phaser.GameObjects.Container;
}


export class PlayScene extends ArcadeScene {
  private stack: Block[] = [];
  private cur!: Block;
  private dir = 1;
  private speed = 300;
  private floors = 0;
  private level = 1;
  private streak = 0;
  private dead = false;
  private lives = MAX_LIVES;
  private armT = 0;
  private started = false;
  private bigNum!: HudChip;
  private hint!: Phaser.GameObjects.Text;
  private stars!: Phaser.GameObjects.TileSprite;
  private clouds: Phaser.GameObjects.Ellipse[] = [];
  /** The field's frame (frame.ts): the whole screen on a phone, a 720 px column in landscape. */
  private frame!: FieldFrame;
  /** The landscape side panels (panels.ts); null in portrait. */
  private panels: SidePanels | null = null;

  createGame(): void {
    // the field: 720 px wide in both shapes; its view is the screen's height (1280 on a phone, 720 in landscape)
    this.frame = framePlay(this);
    const width = FW, height = this.frame.h;
    this.stack = []; this.clouds = [];
    this.dir = 1; this.speed = 300; this.floors = 0; this.level = 1; this.streak = 0;
    this.dead = false; this.started = false;
    this.lives = MAX_LIVES; this.armT = 0;
    const cam = this.cameras.main;
    cam.setScroll(0, 0).setBackgroundColor(SKY[0]);
    ensurePixel(this);

    makeStarTexture(this);
    this.stars = this.add.tileSprite(0, 0, width, height, 'st-stars').setOrigin(0).setScrollFactor(0).setDepth(-20).setAlpha(0)
      .setData('field', true);
    for (let i = 0; i < 7; i++) {
      const cl = this.add.ellipse(rng.int(0, width), height - 300 - i * 420, rng.int(160, 260), rng.int(44, 70), 0xffffff, 0.35)
        .setDepth(-15);
      this.clouds.push(cl);
    }

    // ground + plinth
    makeGround(this, -5, width, height);
    const base = this.makeBlock(width / 2, plinthY(height), START_W, BASE_COLOR);
    this.stack.push(base);

    // the floor count: a big HUD chip under the top row
    this.bigNum = hudChip(this, this.scale.width / 2, HUD_ROW2_Y + 14, { align: 'center', label: t('floor'), text: '0', size: 40, height: 64, minWidth: 150 });
    this.hint = txt(this, width / 2, 330, t('tapDrop'), { size: 34 }).setScrollFactor(0).setDepth(50).setData('field', true);
    this.tweens.add({ targets: this.hint, alpha: 0.3, duration: 600, yoyo: true, repeat: -1 });
    showKeyHelp(this);   // desktop: the keys once, along the bottom (main.ts keyHelp)
    this.panels = this.frame.land ? buildPanels(this, this.frame, height - 98) : null;


    this.spawnNext();

    const sw = this.scale.width;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.x > sw - 130 && p.y < 130) return;     // pause button
      this.drop();
    });
    for (const k of ['SPACE', 'ENTER']) {
      this.input.keyboard?.on(`keydown-${k}`, (e: KeyboardEvent) => { if (!e.repeat) this.drop(); });
    }
    this.updateHud();
  }

  private updateHud(): void {
    this.hud.setLevel(this.level);
    this.bigNum.setText(String(this.floors));
    this.hud.setLives(this.lives, MAX_LIVES);
    if (this.panels) panelUpdate(this.panels, this.level, this.floors, this.streak, this.stack[this.stack.length - 1]?.w ?? START_W);
  }

  /** A flash over the field that never fully covers the view (the core camera flash starts opaque). */
  private softFlash(color: number, ms = 120): void {
    const r = this.add.rectangle(0, 0, FW, this.frame.h, color, 0.4).setOrigin(0).setScrollFactor(0).setDepth(8000).setData('field', true);
    this.tweens.add({ targets: r, alpha: 0, duration: ms * 2, onComplete: () => r.destroy() });
  }

  private makeBlock(x: number, y: number, w: number, color: number): Block {
    const c = makeBlockView(this, x, y, w, color);
    return { x, y, w, c };
  }

  private spawnNext(): void {
    const width = FW;
    const top = this.stack[this.stack.length - 1];
    const y = top.y - BLOCK_H;
    this.dir = this.floors % 2 === 0 ? 1 : -1;
    // the new block appears just clear of the tower and slides across it
    const x = Phaser.Math.Clamp(top.x - this.dir * (top.w + 30), width / 2 - 330, width / 2 + 330);
    this.cur = this.makeBlock(x, y, top.w, blockColor(this.floors + 1));
    this.cur.c.setAlpha(0);
    this.tweens.add({ targets: this.cur.c, alpha: 1, duration: 150 });
    this.armT = ARM_TIME;
    // speed ramps per floor; later levels add a random wobble so the rhythm can't be memorised.
    // Past floor 51 a second, slower stage adds up to 120 px/s more (+76 by floor 76, +104 by floor
    // 101), so the slider keeps speeding up every floor but never past 980 px/s.
    const late = 1 - Math.exp(-Math.max(0, this.floors - 51) / 25);
    const base = Math.min(860, 300 + this.floors * 11) + 120 * late;
    this.speed = this.level >= 3 ? base * rng.int(85, 118) / 100 : base;
    if (this.panels) panelSpeed(this.panels, this.speed);
  }

  private drop(): void {
    if (this.dead || this.isOver || this.armT > 0) return;
    if (!this.started) {
      this.started = true;
      this.tweens.killTweensOf(this.hint);
      this.tweens.add({ targets: this.hint, alpha: 0, duration: 200 });
    }
    const top = this.stack[this.stack.length - 1];
    const cur = this.cur;
    const dx = cur.x - top.x;
    const overlap = top.w - Math.abs(dx);

    if (overlap <= 0) {
      this.miss(cur);
      return;
    }

    let nx: number, nw: number;
    let perfect = false;
    if (Math.abs(dx) <= PERFECT) {
      perfect = true;
      this.streak++;
      nx = top.x;
      nw = top.w;
      if (this.streak >= 3) nw = Math.min(MAX_W, nw + GROW);
    } else {
      this.streak = 0;
      nx = top.x + dx / 2;
      nw = overlap;
      // the overhang becomes a falling slice
      const cw = Math.abs(dx);
      const cx = dx > 0 ? nx + nw / 2 + cw / 2 : nx - nw / 2 - cw / 2;
      const slice = this.makeBlock(cx, cur.y, cw, blockColor(this.floors + 1));
      this.tweens.add({
        targets: slice.c, y: cur.y + 900, x: cx + Math.sign(dx) * 140, angle: Math.sign(dx) * rng.int(60, 140), alpha: 0,
        duration: 1100, ease: 'Quad.easeIn', onComplete: () => slice.c.destroy(),
      });
      this.sfxAt('cut', cx, { volume: 0.5 });
      shake(this, 0.004, 100);
    }

    cur.c.destroy();
    const placed = this.makeBlock(nx, cur.y, nw, blockColor(this.floors + 1));
    this.stack.push(placed);
    this.floors++;

    // juice: squash + dust
    placed.c.setScale(1.04, 0.8);
    this.tweens.add({ targets: placed.c, scaleX: 1, scaleY: 1, duration: 180, ease: 'Back.easeOut' });
    burst(this, nx - nw / 2, cur.y + BLOCK_H / 2, [0xffffff, blockColor(this.floors)], 8, 160);
    burst(this, nx + nw / 2, cur.y + BLOCK_H / 2, [0xffffff, blockColor(this.floors)], 8, 160);
    this.sfxAt(rng.pick(['place1', 'place2', 'place3']), nx, { volume: 0.55 });

    if (perfect) {
      const bonus = 10 * Math.min(this.streak, 10);
      this.addScore(10 + bonus);
      // one step up the scale per perfect in a row
      this.sfxAt('perfect', nx, { volume: 0.5, rate: 2 ** (Math.min(this.streak - 1, 8) * 1.5 / 12), exact: true });
      const ring = this.add.rectangle(nx, cur.y, nw + 8, BLOCK_H + 8).setStrokeStyle(6, 0xffffff, 1);
      this.tweens.add({ targets: ring, scaleX: 1.25, scaleY: 1.8, alpha: 0, duration: 380, onComplete: () => ring.destroy() });
      popup(this, nx, cur.y - 60, `${t('perfect')} x${this.streak}`, '#ffffff', 26);
      if (this.streak >= 3 && nw > top.w) {
        this.sfxAt('grow', nx, { volume: 0.45 });
        popup(this, nx, cur.y - 110, t('grow'), '#5dff7a', 22);
        burst(this, nx, cur.y, [0x5dff7a, 0xffffff], 20, 300);
      }
    } else {
      this.addScore(10);
    }

    if (this.floors % FLOORS_PER_LEVEL === 0) this.levelUp();
    this.updateHud();
    this.tweens.add({ targets: this.bigNum, scale: 1.15, duration: 80, yoyo: true });

    // camera climbs so the top of the tower sits in the upper middle
    const height = this.frame.h;
    const targetScroll = Math.min(0, placed.y - height * 0.58);
    this.tweens.add({ targets: this.cameras.main, scrollY: targetScroll, duration: 350, ease: 'Sine.easeOut' });
    this.spawnNext();
  }

  private levelUp(): void {
    const width = FW, height = this.frame.h;
    this.level++;
    this.addScore(50 * this.level);
    this.sfx('level', { volume: 0.6, exact: true });
    this.softFlash(0xffffff, 100);
    const b = txt(this, width / 2, height * 0.42, `${t('level')} ${this.level}`, { title: true, size: 46, color: '#ffd23f' })
      .setScrollFactor(0).setDepth(60).setScale(0.3).setData('field', true);
    this.tweens.add({ targets: b, scale: 1, duration: 320, ease: 'Back.easeOut' });
    this.tweens.add({ targets: b, alpha: 0, delay: 900, duration: 400, onComplete: () => b.destroy() });
  }

  private miss(cur: Block): void {
    this.dead = true;
    this.streak = 0;
    this.lives--;
    this.sfxAt('miss', cur.c.x, { volume: 0.55 });
    this.tweens.add({
      targets: cur.c, y: cur.y + 1100, angle: this.dir * 160, duration: 1100, ease: 'Quad.easeIn',
      onComplete: () => { this.sfxAt('crash', cur.c.x, { volume: 0.6 }); cur.c.destroy(); },
    });
    shake(this, 0.02, 350);
    this.softFlash(0xec3013, 150);
    // the tower wobbles
    this.stack.slice(-6).forEach((b, i) => {
      this.tweens.add({ targets: b.c, angle: (i % 2 ? 2 : -2), duration: 90, yoyo: true, repeat: 3 });
    });
    this.updateHud();
    if (this.lives <= 0) {
      this.endGame({ title: t('down'), delay: 1300 });
      return;
    }
    this.retryFloor();
  }

  /** Try again on the same floor; a too-thin top block is patched up so the retry is fair. */
  private retryFloor(): void {
    this.time.delayedCall(700, () => {
      if (this.isOver) return;
      const top = this.stack[this.stack.length - 1];
      if (top.w < MERCY_W && this.stack.length > 1) {
        const width = FW;
        const nx = Phaser.Math.Clamp(top.x, MERCY_W / 2 + 20, width - MERCY_W / 2 - 20);
        const fixed = this.makeBlock(nx, top.y, MERCY_W, blockColor(this.stack.length - 1));
        fixed.c.setScale(top.w / MERCY_W, 1);
        top.c.destroy();
        this.stack[this.stack.length - 1] = fixed;
        this.tweens.add({ targets: fixed.c, scaleX: 1, duration: 300, ease: 'Back.easeOut' });
        if (this.panels) this.updateHud();
        burst(this, nx, top.y, [0x5dff7a, 0xffffff], 16, 240);
        this.sfxAt('grow', nx, { volume: 0.45 });
      }
    });
    this.time.delayedCall(1200, () => {
      if (this.isOver) return;
      this.dead = false;
      this.spawnNext();
    });
  }

  /** Rewarded continue (core ads): one more life, then the same floor again as after any miss. */
  revive(): void {
    this.lives = 1;
    this.streak = 0;
    this.updateHud();
    this.retryFloor();
  }

  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    const width = FW, height = this.frame.h;
    const cam = this.cameras.main;

    // sky darkens as the tower climbs
    cam.setBackgroundColor(skyColor(this.floors));
    this.stars.setAlpha(starAlpha(this.floors));
    this.stars.tilePositionY = cam.scrollY * 0.2;
    for (const cl of this.clouds) {
      cl.x += 20 * dt * (cl.width > 210 ? 1 : 0.6);
      if (cl.x > width + 150) cl.x = -150;
      if (cl.y - cam.scrollY > height + 100) cl.y -= 7 * 420;
    }
    if (this.panels) panelSky(this.panels, this.floors, cam.scrollY);

    if (this.dead) return;
    this.armT = Math.max(0, this.armT - dt);
    const cur = this.cur;
    cur.x += this.dir * this.speed * dt;
    const lim = SLIDE_LIM;
    if (cur.x > width / 2 + lim) { cur.x = width / 2 + lim; this.dir = -1; }
    if (cur.x < width / 2 - lim) { cur.x = width / 2 - lim; this.dir = 1; }
    cur.c.x = cur.x;
  }
}
