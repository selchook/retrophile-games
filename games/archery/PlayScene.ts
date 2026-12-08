import Phaser from 'phaser';
import {
  ArcadeScene, Controls, burst, shake, flash, popup, txt, t, rng,
  hudChip, HudChip, HUD_ROW2_Y, HUD_MARGIN, showKeyHelp,
} from '@core';
import { W, H, GROUND, RING_COLORS } from './art';
import { Range, roundSetup, roundNeed, type Landing, BX, ARROWS, PX_PER_M, MIN_ANGLE, MAX_ANGLE } from './range';

/** Width of the wind chip (its flag flies under its middle). */
const WIND_W = 300;

type Phase = 'aim' | 'flight' | 'result' | 'between';

export class PlayScene extends ArcadeScene {
  private controls!: Controls;
  private phase: Phase = 'between';
  private round = 0;
  private arrowsLeft = ARROWS;
  private roundScore = 0;
  private need = 0;
  private dragFrom: { x: number; y: number } | null = null;
  private kbDraw = false;
  private windBase = 0;
  /** The range: scenery, target, archer and bow, the arrow's flight (range.ts, shared with the menu's demo). */
  private range!: Range;
  private flagG!: Phaser.GameObjects.Graphics;
  private windText!: HudChip;
  private distText!: Phaser.GameObjects.Text;
  private needText!: HudChip;
  private quiver: Phaser.GameObjects.Image[] = [];
  private wave = 0;

  createGame(): void {
    this.phase = 'between'; this.round = 0; this.arrowsLeft = ARROWS; this.roundScore = 0; this.need = 0;
    this.dragFrom = null; this.kbDraw = false;
    this.windBase = 0; this.quiver = []; this.wave = 0;

    this.range = new Range(this, 0);
    this.range.angle = Phaser.Math.DegToRad(-12);
    this.flagG = this.add.graphics().setDepth(3);

    this.distText = txt(this, 0, GROUND + 40, '', { title: true, size: 18, color: '#ffffff' }).setDepth(40);
    // HUD row 2: the quiver left, the round's points needed in the middle, the wind right (its
    // flag flies under the wind chip)
    for (let i = 0; i < ARROWS; i++) {
      this.quiver.push(this.add.image(0, 0, 'arrow').setAngle(-90).setScale(0.42).setData('chipWidth', 14));
    }
    hudChip(this, HUD_MARGIN, HUD_ROW2_Y, { items: this.quiver });
    this.needText = hudChip(this, W / 2, HUD_ROW2_Y, { align: 'center', text: '', size: 24, color: '#ffd23f' });
    this.windText = hudChip(this, W - HUD_MARGIN, HUD_ROW2_Y, { align: 'right', text: '', size: 22, minWidth: WIND_W });

    this.controls = new Controls(this);
    const R = this.range;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.phase !== 'aim') return;
      if (p.x > W - 140 && p.y < 140) return;   // pause button
      this.dragFrom = { x: p.x, y: p.y };
      R.power = 0;
      this.sfx('creak', { volume: 0.4 });
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.dragFrom || !p.isDown || this.phase !== 'aim') return;
      const dx = this.dragFrom.x - p.x, dy = this.dragFrom.y - p.y;
      const len = Math.hypot(dx, dy);
      if (len > 12) R.angle = Phaser.Math.Clamp(Math.atan2(dy, Math.max(1, dx)), MIN_ANGLE, MAX_ANGLE);
      R.power = Phaser.Math.Clamp(len / 260, 0, 1);
    });
    const release = () => {
      if (!this.dragFrom) return;
      this.dragFrom = null;
      if (this.phase === 'aim' && R.power > 0.12) this.shoot();
      else R.power = 0;
    };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);

    showKeyHelp(this);   // desktop: the keys once, along the bottom (main.ts keyHelp)
    this.nextRound();
  }

  // ---------------------------------------------------------------- rounds

  private nextRound(): void {
    this.round++;
    const r = this.round;
    this.arrowsLeft = ARROWS;
    this.roundScore = 0;
    // +3 a round while the target is still, +2 once it moves; from round 7 it creeps up one point
    // every three rounds to a cap of 38 of 50 (a 7.6 average), so a good archer can keep clearing
    this.need = roundNeed(r);
    // farther, smaller, from round 4 swinging on a rail; wind from round 2 (range.ts roundSetup)
    const setup = roundSetup(r);
    this.windBase = setup.windBase;
    // the flag and the read-out show this round's wind during the banner, not the last arrow's
    this.range.wind = this.windBase;
    this.showWind();
    this.range.setTarget(setup);
    this.distText.setText(`${Math.round((this.range.tx - BX) / PX_PER_M)} m`).setPosition(this.range.tx, GROUND + 44);
    this.hud.setCenter(`${t('round')} ${r}`);
    this.updatePanel();

    this.phase = 'between';
    const b = txt(this, W / 2, H * 0.4, `${t('round')} ${r}`, { title: true, size: 54, color: '#ffd23f', strokeThickness: 12 }).setDepth(80).setScale(0.3);
    const s = txt(this, W / 2, H * 0.4 + 70, t('needPts', { n: this.need }) + (this.range.amp ? `  ·  ${t('moving')}` : ''), { size: 32, color: '#ffffff' }).setDepth(80).setAlpha(0);
    this.tweens.add({ targets: b, scale: 1, duration: 360, ease: 'Back.easeOut' });
    this.tweens.add({ targets: s, alpha: 1, duration: 300, delay: 200 });
    this.tweens.add({ targets: [b, s], alpha: 0, delay: 1500, duration: 350, onComplete: () => { b.destroy(); s.destroy(); } });
    this.sfx('round', { volume: 0.6 });
    this.time.delayedCall(1300, () => this.readyArrow());
  }

  private readyArrow(): void {
    if (this.isOver) return;
    this.range.wind = this.windBase * rng.int(80, 120) / 100;
    if (this.round === 1) this.range.wind = 0;
    this.showWind();
    this.phase = 'aim';
    this.range.power = 0;
    this.sfx('nock', { volume: 0.4 });
  }

  private showWind(): void {
    const wind = this.range.wind;
    const ms = Math.abs(wind) / 40;
    this.windText.setText(ms < 0.05 ? t('noWind') : `${t('wind')} ${ms.toFixed(1)} m/s ${wind > 0 ? '→' : '←'}`);
  }

  private updatePanel(): void {
    this.needText.setText(`${t('roundPts')} ${this.roundScore} / ${this.need}`);
    this.needText.setTextColor(this.roundScore >= this.need ? '#5dff7a' : '#ffd23f');
    this.quiver.forEach((q, i) => q.setAlpha(i < this.arrowsLeft ? 1 : 0.2));
    this.hud.setRight(`${t('arrows')} ${this.arrowsLeft}`);
  }

  // ---------------------------------------------------------------- shooting

  private shoot(): void {
    this.range.shoot(this.range.power);
    this.phase = 'flight';
    this.arrowsLeft--;
    this.updatePanel();
    this.sfx('release', { volume: 0.6 });
    this.sfx('whoosh', { volume: 0.35 });
    this.cameras.main.shake(60, 0.002);
  }

  /** The arrow has landed (range.ts fly): the juice of the hit, then the points. */
  private landed(l: Landing): void {
    if (l.kind === 'target') {
      burst(this, l.x, l.y, [0xc9a26b, 0xffffff, RING_COLORS[l.pts - 1]], 14, 220);
      this.sfx('thunk', { volume: 0.7 });
      shake(this, 0.004, 120);
      this.resolve(l.pts, l.x, l.y, l.X ? 'X' : undefined);
    } else if (l.kind === 'ground') {
      burst(this, l.x, GROUND, [0x6b4a2b, 0x58b947], 12, 200);
      this.sfx('ground', { volume: 0.6 });
      this.resolve(0, l.x, GROUND);
    } else this.resolve(0, l.x, H * 0.5);
  }

  private resolve(points: number, x: number, y: number, label?: string): void {
    this.phase = 'result';
    if (points > 0) {
      this.roundScore += points;
      const bonus = label === 'X' ? 5 : 0;
      this.addScore(points + bonus);
      const rc = RING_COLORS[points - 1];
      const col = '#' + (rc === 0x262626 ? 0xaaaaaa : rc).toString(16).padStart(6, '0');
      popup(this, x, y - 50, label ?? String(points), col, points >= 9 ? 44 : 32);
      if (points === 10) {
        flash(this, 0xffd23f, 140, 0.25);
        shake(this, 0.008, 200);
        burst(this, x, y, [0xffd23f, 0xffffff, 0xff4fa3], 36, 420);
        this.sfx('bull', { volume: 0.7 });
        if (label === 'X') popup(this, x, y - 110, '+5', '#ff4fa3', 24);
      }
    } else {
      popup(this, x, Math.min(y, GROUND) - 40, t('miss'), '#ff5a5a', 30);
      this.sfx('miss', { volume: 0.5 });
    }
    this.updatePanel();
    this.time.delayedCall(points === 10 ? 1000 : 750, () => this.afterArrow());
  }

  private afterArrow(): void {
    if (this.isOver) return;
    const canReach = this.roundScore + this.arrowsLeft * 10 >= this.need;
    if (!canReach) { this.failRound(); return; }
    if (this.arrowsLeft > 0) { this.readyArrow(); return; }
    if (this.roundScore >= this.need) this.passRound();
    else this.failRound();
  }

  private passRound(): void {
    this.phase = 'between';
    const bonus = 20 * this.round + Math.max(0, this.roundScore - this.need) * 5;
    this.addScore(bonus);
    this.sfx('pass', { volume: 0.7, exact: true });
    // a happy hop, bow in hand (the arms follow the archer every frame)
    const archer = this.range.archer;
    this.tweens.add({
      targets: archer, y: GROUND - 22, duration: 220, yoyo: true, repeat: 1, ease: 'Sine.easeOut',
      onComplete: () => { if (archer.active) archer.y = GROUND + 2; },
    });
    const b = txt(this, W / 2, H * 0.36, t('roundClear'), { title: true, size: 46, color: '#5dff7a', strokeThickness: 12 }).setDepth(80).setScale(0.3);
    const s = txt(this, W / 2, H * 0.36 + 64, `${this.roundScore} / ${this.need}   +${bonus}`, { title: true, size: 24, color: '#ffd23f' }).setDepth(80);
    this.tweens.add({ targets: b, scale: 1, duration: 360, ease: 'Back.easeOut' });
    burst(this, W / 2, H * 0.36, [0xffd23f, 0x5dff7a, 0xff4fa3, 0x3ee6ff], 50, 520);
    this.time.delayedCall(1800, () => { b.destroy(); s.destroy(); if (!this.isOver) this.nextRound(); });
  }

  private failRound(): void {
    this.phase = 'between';
    this.sfx('fail', { volume: 0.7 });
    for (const o of [this.range.archer, this.range.drawArm, this.range.drawHand]) o.setTint(0xff9a9a);
    shake(this, 0.01, 250);
    this.endGame({ title: t('roundFail'), delay: 900 });
  }

  // ---------------------------------------------------------------- loop

  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    const c = this.controls;
    const R = this.range;
    this.wave += dt;

    // the moving target, the arrows in it, the clouds
    R.update(dt);

    // keyboard aim
    if (this.phase === 'aim') {
      const turn = Phaser.Math.DegToRad(55) * dt;
      if (c.up || c.left) R.angle = Math.max(MIN_ANGLE, R.angle - turn);
      if (c.down || c.right) R.angle = Math.min(MAX_ANGLE, R.angle + turn);
      if (c.a && !this.dragFrom) {
        if (!this.kbDraw) { this.kbDraw = true; R.power = 0; this.sfx('creak', { volume: 0.4 }); }
        R.power = Math.min(1, R.power + dt / 1.1);
      } else if (this.kbDraw) {
        this.kbDraw = false;
        if (R.power > 0.12) this.shoot(); else R.power = 0;
      }
    } else this.kbDraw = false;

    // arrow flight
    if (this.phase === 'flight' && R.flying) {
      const l = R.fly(dt);
      if (l) this.landed(l);
    }

    const aiming = this.phase === 'aim';
    R.drawBow(dt, aiming, R.power > 0 || !!this.dragFrom || this.kbDraw);
    this.drawFlag();
    // the guide shortens every round until round 7 and then keeps that length
    R.drawPreview(aiming, Math.max(0.22, 0.5 - this.round * 0.04));
    R.drawTrail();
  }

  private drawFlag(): void {
    const g = this.flagG;
    g.clear();
    const wind = this.range.wind;
    const px = W - HUD_MARGIN - WIND_W / 2, top = HUD_ROW2_Y + 40, bottom = top + 60;
    g.fillStyle(0x6b7398).fillRect(px - 3, top, 6, bottom - top);
    g.fillStyle(0xffd23f).fillCircle(px, top, 5);
    const strength = Math.min(1, Math.abs(wind) / 260);
    const dir = wind >= 0 ? 1 : -1;
    const len = 26 + strength * 90;
    const droop = (1 - strength) * 26;
    const pts: Phaser.Math.Vector2[] = [];
    const n = 8;
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      const wave = Math.sin(this.wave * (4 + strength * 8) - f * 5) * (3 + strength * 5) * f;
      pts.push(new Phaser.Math.Vector2(px + dir * f * len, top + 2 + f * droop + wave));
    }
    for (let i = n; i >= 0; i--) {
      const f = i / n;
      const wave = Math.sin(this.wave * (4 + strength * 8) - f * 5) * (3 + strength * 5) * f;
      pts.push(new Phaser.Math.Vector2(px + dir * f * len, top + 30 - f * (12 - droop * 0.6) + wave + f * droop));
    }
    g.fillStyle(0xec3013).fillPoints(pts, true);
    g.lineStyle(2, 0x000000, 0.4).strokePoints(pts, true);
  }
}
