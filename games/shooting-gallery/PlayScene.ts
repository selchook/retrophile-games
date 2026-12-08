import Phaser from 'phaser';
import { ArcadeScene, Controls, burst, shake, flash, popup, t, txt, rng, hudChip, showKeyHelp, type HudChip } from '@core';
import { Stall, W, H, COUNTER, type Item } from './stall';

const MAX_AMMO = 6;
const ROUND_TIME = 30;

export class PlayScene extends ArcadeScene {
  private controls!: Controls;
  private stall!: Stall;
  private cross!: Phaser.GameObjects.Image;
  private rifle!: Phaser.GameObjects.Image;
  private ammoIcons: Phaser.GameObjects.Image[] = [];
  private ammoChip!: HudChip;
  private ammo = MAX_AMMO;
  private reloading = 0;
  private round = 1;
  private roundScore = 0;
  private quota = 200;
  private timeLeft = ROUND_TIME;
  private running = false;
  private streak = 0;
  private shots = 0;
  private hits = 0;
  private lastTick = 0;
  private keyR?: Phaser.Input.Keyboard.Key;

  createGame(): void {
    this.ammoIcons = [];
    this.ammo = MAX_AMMO; this.reloading = 0; this.round = 1; this.roundScore = 0;
    this.quota = this.quotaFor(1); this.timeLeft = ROUND_TIME; this.running = false;
    this.streak = 0; this.shots = 0; this.hits = 0; this.lastTick = 0;

    // --- the stall and its three rows (stall.ts, shared with the menu's attract-mode demo),
    // pre-filled so it isn't empty at the start
    this.stall = new Stall(this);
    this.stall.round = this.round;
    this.stall.prefill();

    // --- HUD on the counter
    // the magazine in a chip on the counter: RELOAD and a gold or empty shell per round
    for (let i = 0; i < MAX_AMMO; i++) this.ammoIcons.push(this.add.image(0, 0, 'icon_bullet_gold_long').setScale(0.72));
    this.ammoChip = hudChip(this, 24, 680, { text: t('reload'), color: '#ffd23f', items: this.ammoIcons, depth: 50 });
    this.rifle = this.add.image(W / 2, H + 130, 'rifle').setOrigin(0.5, 0.9).setDepth(55).setScale(0.9);
    this.cross = this.add.image(W / 2, 360, 'crosshair_red_large').setDepth(60).setScale(1.3);

    // --- input
    this.controls = new Controls(this);
    this.keyR = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.R);
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.y < COUNTER) this.cross.setPosition(p.x, p.y);
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.x > W - 130 && p.y < 130) return;          // pause button
      if (p.y >= COUNTER) { this.startReload(); return; }
      this.cross.setPosition(p.x, p.y);
      this.fire();
    });

    this.updateHud();
    this.countdown();
    showKeyHelp(this);
  }

  private quotaFor(r: number): number {
    return 180 + (r - 1) * 110;
  }

  private countdown(): void {
    this.running = false;
    const a = txt(this, W / 2, 300, t('roundN', { n: this.round }), { title: true, size: 52, color: '#ffd23f' }).setDepth(80).setScale(0.3);
    const b = txt(this, W / 2, 380, t('goal', { n: this.quota }), { size: 38 }).setDepth(80);
    this.tweens.add({ targets: a, scale: 1, duration: 400, ease: 'Back.easeOut' });
    this.time.delayedCall(1500, () => {
      a.setText(t('go'));
      this.sfx('go', { volume: 0.6 });
      this.tweens.add({ targets: [a, b], alpha: 0, delay: 400, duration: 300, onComplete: () => { a.destroy(); b.destroy(); } });
      this.running = true;
    });
  }

  private updateHud(): void {
    const s = Math.ceil(this.timeLeft);
    this.hud.setCenter(`${t('round')} ${this.round}  ${t('time')} ${s}`);
    this.hud.setRight(`${this.roundScore}/${this.quota}`);
    this.ammoIcons.forEach((ic, i) => ic.setTexture(i < this.ammo ? 'icon_bullet_gold_long' : 'icon_bullet_empty_long'));
    this.ammoChip.setTextColor(this.ammo === 0 ? '#ec3013' : '#ffd23f');
  }

  private startReload(): void {
    if (this.reloading > 0 || this.ammo === MAX_AMMO || !this.running) return;
    this.reloading = 0.9;
    this.sfx('shell', { volume: 0.55 });
    this.tweens.add({ targets: this.rifle, y: H + 220, duration: 200, yoyo: true, hold: 450 });
  }

  private fire(): void {
    if (!this.running || this.isOver) return;
    if (this.reloading > 0) return;
    if (this.ammo <= 0) {
      this.sfxAt('dry', this.cross.x, { volume: 0.6 });
      popup(this, this.cross.x, this.cross.y - 40, t('empty'), '#ec3013', 24);
      this.startReload();
      return;
    }
    this.ammo--;
    this.shots++;
    this.sfxAt(rng.pick(['shot', 'shot2', 'shot3']), this.cross.x, { volume: 0.55 });
    this.tweens.add({ targets: this.rifle, y: this.rifle.y + 30, duration: 60, yoyo: true });
    this.tweens.add({ targets: this.cross, scale: 1.7, duration: 60, yoyo: true });
    shake(this, 0.003, 60);
    const x = this.cross.x, y = this.cross.y;
    // front rows first (water > middle > back); nothing is hit through the grass or water
    const target = this.stall.hitTest(x, y);
    if (target) this.hitItem(target, x, y);
    else {
      this.streak = 0;
      this.sfxAt(rng.pick(['miss', 'miss2']), x, { volume: 0.4 });
      const hole = this.add.image(x, y, 'shot_grey_large').setDepth(y > COUNTER ? 42 : 36).setScale(0.6).setAlpha(0.8);
      this.tweens.add({ targets: hole, alpha: 0, delay: 600, duration: 500, onComplete: () => hole.destroy() });
      burst(this, x, y, [0x8b5a2b, 0xd2a36c], 6, 120);
    }
    if (this.ammo === 0) this.time.delayedCall(250, () => this.startReload());
    this.updateHud();
  }

  private hitItem(it: Item, x: number, y: number): void {
    this.hits++;
    this.streak++;
    const mult = Math.min(4, 1 + Math.floor(this.streak / 4));
    const multUp = mult > 1 && this.streak % 4 === 0 && this.streak <= 12;
    const pts = it.kind.pts * mult;
    this.roundScore += pts;
    this.addScore(pts, x, y - 40);
    if (mult > 1) popup(this, x + 60, y - 10, `x${mult}`, '#ff4fa3', 22);
    this.sfxAt(it.kind.duck ? rng.pick(['quack', 'quack2']) : rng.pick(['ding', 'ding2']), x, { volume: it.kind.duck ? 0.5 : 0.35 });
    if (multUp) this.time.delayedCall(90, () => this.sfx('combo', { volume: 0.5, rate: 0.9 + mult * 0.08 }));
    burst(this, x, y, it.kind.duck ? [0xffd23f, 0xffffff, 0x8b5a2b] : [0xec3013, 0xffffff], 18, 260);
    if (it.kind.gold) {
      this.timeLeft += 3;
      this.sfxAt('bonus', x, { volume: 0.6 });
      flash(this, 0xffd23f, 120);
      popup(this, x, y - 90, '+3s', '#5dff7a', 30);
    }
    // a bullet hole, then it flips to the back side and drops behind the scenery
    this.stall.knockDown(it, x, y);
    if (this.roundScore >= this.quota && this.roundScore - pts < this.quota) {
      popup(this, W / 2, 250, t('roundClear'), '#5dff7a', 30);
      this.sfx('quota', { volume: 0.55 });
    }
  }

  private endRound(): void {
    this.running = false;
    if (this.roundScore >= this.quota) {
      const acc = this.shots ? this.hits / this.shots : 0;
      const bonus = Math.round(acc * 100) * this.round;
      this.addScore(bonus);
      this.sfx('round', { volume: 0.55, exact: true });
      const a = txt(this, W / 2, 290, t('roundClear'), { title: true, size: 48, color: '#5dff7a' }).setDepth(80).setScale(0.3);
      const b = txt(this, W / 2, 370, t('accuracy', { n: bonus }), { size: 36 }).setDepth(80);
      this.tweens.add({ targets: a, scale: 1, duration: 400, ease: 'Back.easeOut' });
      burst(this, W / 2, 290, [0xffd23f, 0x5dff7a, 0xff4fa3], 50, 500);
      this.time.delayedCall(2000, () => {
        a.destroy(); b.destroy();
        if (this.isOver) return;
        this.round++;
        this.roundScore = 0; this.shots = 0; this.hits = 0;
        this.quota = this.quotaFor(this.round);
        this.timeLeft = ROUND_TIME;
        this.ammo = MAX_AMMO; this.reloading = 0;
        this.updateHud();
        this.countdown();
      });
    } else {
      shake(this, 0.01, 200);
      this.endGame({ title: t('timeUp'), delay: 900 });
    }
  }

  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    const c = this.controls;
    // keyboard aim
    if (c.axisX || c.axisY) {
      this.cross.x = Phaser.Math.Clamp(this.cross.x + c.axisX * 900 * dt, 20, W - 20);
      this.cross.y = Phaser.Math.Clamp(this.cross.y + c.axisY * 900 * dt, 90, COUNTER - 10);
    }
    if (c.justA()) this.fire();
    if (c.justB() || (this.keyR && Phaser.Input.Keyboard.JustDown(this.keyR))) this.startReload();
    this.rifle.x = Phaser.Math.Linear(this.rifle.x, this.cross.x * 0.6 + W * 0.2 + 160, Math.min(1, dt * 10));
    this.rifle.setAngle(Phaser.Math.RadToDeg(Math.atan2(this.cross.x - this.rifle.x, this.rifle.y - this.cross.y)) * 0.5);

    // reload
    if (this.reloading > 0) {
      this.reloading -= dt;
      const want = Math.min(MAX_AMMO, Math.floor((0.9 - this.reloading) / 0.9 * MAX_AMMO) + 1);
      if (want > this.ammo && this.reloading > 0) { this.ammo = want; this.updateHud(); }
      if (this.reloading <= 0) { this.reloading = 0; this.ammo = MAX_AMMO; this.sfx('reloaded', { volume: 0.5 }); this.updateHud(); }
    }

    // the water and the rows at this round's pace (stall.ts)
    this.stall.round = this.round;
    this.stall.step(dt);

    // round clock
    if (this.running) {
      this.timeLeft -= dt;
      const s = Math.ceil(this.timeLeft);
      if (s !== this.lastTick) {
        this.lastTick = s;
        if (s <= 5 && s > 0) this.sfx('tick', { volume: s <= 2 ? 0.6 : 0.45, rate: s <= 2 ? 1.15 : 1 });
        this.updateHud();
      }
      if (this.timeLeft <= 0) { this.timeLeft = 0; this.updateHud(); this.endRound(); }
    }
  }
}
