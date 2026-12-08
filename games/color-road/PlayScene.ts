import Phaser from 'phaser';
import { ArcadeScene, Controls, burst, shake, popup, txt, t, rng, ensurePixel, hudChip, HudChip, HUD_ROW2_Y, HUD_MARGIN, HUD_GAP, showKeyHelp } from '@core';
import { type FieldFrame, framePlay } from './frame';
import { type SidePanels, buildPanels, panelColour, panelCombo } from './panels';
import { PALETTE, makeSymbols, softFlash, banner } from './symbols';
import { Road, drawBall, shade, laneOf, sx, sy, CX, GROUND, LW, BALL_R, BLOCK_H, ROWS_PER_LEVEL, EMPTY, GEM, type Row, type Gate } from './road';

export class PlayScene extends ArcadeScene {
  private controls!: Controls;
  private road!: Road;
  private ball!: Phaser.GameObjects.Container;
  private ballG!: Phaser.GameObjects.Graphics;
  private ballSym!: Phaser.GameObjects.Image;
  private shadow!: Phaser.GameObjects.Ellipse;
  private trail!: Phaser.GameObjects.Particles.ParticleEmitter;
  private hint!: Phaser.GameObjects.Text;
  private multChip!: HudChip;
  private bx = 0;
  private colour = 0;
  private combo = 0;
  private mult = 1;
  private dead = false;
  private frame!: FieldFrame;
  private panels: SidePanels | null = null;
  private levelChip: HudChip | null = null;

  // the road's state, read and set by the finale recipe and the store-art stage
  get rows(): Row[] { return this.road.rows; }
  get gates(): Gate[] { return this.road.gates; }
  get level(): number { return this.road.level; }
  set level(v: number) { this.road.level = v; }
  get speed(): number { return this.road.speed; }
  set speed(v: number) { this.road.speed = v; }
  get passedRows(): number { return this.road.passedRows; }
  set passedRows(v: number) { this.road.passedRows = v; }

  createGame(): void {
    // the 720 x 1280 field: the whole screen on a phone, framed between side panels in landscape (frame.ts)
    this.frame = framePlay(this);
    this.panels = null; this.levelChip = null;
    makeSymbols(this);
    this.bx = 0; this.combo = 0; this.mult = 1; this.dead = false;
    this.colour = rng.int(0, 2);
    // touch: floating joystick anywhere on the screen, read as axisX (analog)
    this.controls = new Controls(this, { joystick: true });
    this.road = new Road(this);
    this.road.genCols = [this.colour];

    this.shadow = this.add.ellipse(CX, GROUND + 4, BALL_R * 2.1, 22, 0x000000, 0.45).setDepth(19);
    this.ball = this.add.container(CX, GROUND - BALL_R).setDepth(20);
    this.ballG = this.add.graphics();
    this.ballSym = this.add.image(0, 0, `sym-${this.colour}`).setScale(0.78);
    this.ball.add([this.ballG, this.ballSym]);
    this.trail = this.add.particles(0, 0, ensurePixel(this), {
      x: { min: -20, max: 20 }, lifespan: 380, frequency: 26, speedY: { min: 120, max: 220 }, speedX: { min: -40, max: 40 },
      scale: { start: 4, end: 0 }, alpha: { start: 0.6, end: 0 }, tint: PALETTE[this.colour],
    }).setDepth(18);
    this.trail.startFollow(this.ball, 0, BALL_R - 6);
    this.drawBall();

    // the score multiplier in a chip on the second HUD row, shown from x2
    this.multChip = hudChip(this, CX, HUD_ROW2_Y, { align: 'center', text: '', color: '#5dff7a' }).setVisible(false);
    if (this.frame.land) {
      // landscape: the level and the multiplier under the score in the left panel (the core's centre
      // slot and the chip at x 360 would sit over the road), the colour and combo cards beside the road
      this.panels = buildPanels(this, this.frame);
      this.levelChip = hudChip(this, HUD_MARGIN, HUD_ROW2_Y, { icon: this.hud.levelChip.icon?.texture.key, iconSize: 26, text: '1' });
      this.multChip.setAnchor(this.levelChip.right + HUD_GAP, HUD_ROW2_Y, 'left');
    }
    // desktops get the key caps once (showKeyHelp) instead of the touch hint
    const keys = showKeyHelp(this, { bottom: 40 });
    const touch = this.sys.game.device.input.touch;
    this.hint = (this.frame.land
      // landscape: on the screen camera at full size, along the foot of the screen
      ? txt(this, this.scale.width / 2, this.scale.height - 40, t(touch ? 'hint' : 'hintKeys'), { size: 26, wrap: 1100 }).setScrollFactor(0)
      : txt(this, CX, 1200, t(touch ? 'hint' : 'hintKeys'), { size: 30, wrap: 640 })).setDepth(9000).setVisible(!keys);
    this.tweens.add({ targets: this.hint, alpha: 0.4, duration: 650, yoyo: true, repeat: -1 });
    this.time.delayedCall(4500, () => { this.tweens.killTweensOf(this.hint); this.tweens.add({ targets: this.hint, alpha: 0, duration: 400 }); });

    this.road.fill();
    this.updateHud();
  }

  private updateHud(): void {
    if (this.levelChip) this.levelChip.setText(this.level);
    else this.hud.setLevel(this.level);
    if (this.panels) panelCombo(this.panels, this.combo, this.mult);
    this.multChip.setText(`x${this.mult}`).setVisible(this.mult > 1);
  }

  // ---------- update ----------
  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    if (!this.dead) {
      this.bx += this.controls.axisX * 1150 * dt;
      this.bx = Phaser.Math.Clamp(this.bx, -LW + BALL_R * 0.6, LW - BALL_R * 0.6);
      this.road.advance(dt, (r) => { this.passRow(r); return !this.dead; }, (g) => this.passGate(g));
    }
    this.ball.x = CX + this.bx;
    this.shadow.x = this.ball.x;
    this.drawBall();
    this.road.drawRoad();
    this.road.drawThings();
    if (this.panels) {
      this.panels.sides.scroll(this.road.dist);
      panelColour(this.panels, this.colour, this.road.roll);
    }
  }

  private passRow(r: Row): void {
    r.done = true;
    const slot = laneOf(this.bx, r.n);
    const c = r.cells[slot];
    const x0 = -LW + (slot * 2 * LW) / r.n, x1 = x0 + (2 * LW) / r.n;
    const px = sx((x0 + x1) / 2, 1), py = sy(1, BLOCK_H / 2);
    if (c === EMPTY) {
      if (r.cells.includes(this.colour)) this.breakCombo();
    } else if (c === GEM) {
      this.road.take(r, slot);
      this.addScore(25 * this.mult, px, py - 60);
      burst(this, px, py, [0xffffff, 0x45dcf2, 0xffd83a], 22, 320);
      this.sfxAt('gem', px, { volume: 0.5 });
      if (r.cells.includes(this.colour)) this.breakCombo();
    } else if (c === this.colour) {
      this.road.take(r, slot);
      this.combo++;
      const m = Math.min(5, 1 + Math.floor(this.combo / 8));
      if (m > this.mult) {
        this.sfx('combo', { volume: 0.5 });
        popup(this, CX, 300, `${t('combo')} x${m}`, '#5dff7a', 28);
      }
      this.mult = m;
      this.addScore(10 * this.mult, px, py - 70);
      burst(this, px, py, [PALETTE[c], shade(PALETTE[c], 0.5), 0xffffff], 34, 460);
      this.sfxAt('smash', px, { volume: 0.55, exact: true, rate: 1 + Math.min(10, this.combo % 11) * 0.04 });
      shake(this, 0.004, 80);
      this.tweens.add({ targets: this.ball, scaleX: 1.2, scaleY: 0.85, duration: 60, yoyo: true });
      this.updateHud();
    } else {
      this.die(px, py);
      return;
    }
    this.passedRows++;
    if (this.passedRows % ROWS_PER_LEVEL === 0) this.levelUp();
  }

  private breakCombo(): void {
    if (this.combo >= 8) popup(this, CX + this.bx, GROUND - 140, t('comboLost'), '#ff8a1f', 20);
    this.combo = 0;
    this.mult = 1;
    this.updateHud();
  }

  private passGate(g: Gate): void {
    g.done = true;
    const c = g.cols.length === 1 ? g.cols[0] : this.bx < 0 ? g.cols[0] : g.cols[1];
    if (c !== this.colour) {
      this.colour = c;
      this.trail.particleTint = PALETTE[c];
      this.ballSym.setTexture(`sym-${c}`);
      this.sfx('switch', { volume: 0.55 });
      burst(this, this.ball.x, this.ball.y, [PALETTE[c], 0xffffff], 40, 420);
      softFlash(this, PALETTE[c], 90, 0.25);
      this.tweens.add({ targets: this.ball, scale: 1.35, duration: 90, yoyo: true });
    } else {
      this.sfx('pass', { volume: 0.4 });
    }
    this.addScore(5);
  }

  private levelUp(): void {
    this.road.levelUp();
    const bonus = 50 * this.level;
    this.addScore(bonus);
    banner(this, 300, `${t('level')} ${this.level}`);
    popup(this, CX, 380, `+${bonus}`, '#5dff7a');
    this.sfx('level', { volume: 0.6, exact: true });
    softFlash(this, 0xffffff, 90, 0.2);
    this.updateHud();
  }

  private die(px: number, py: number): void {
    this.dead = true;
    this.ball.setVisible(false);
    this.shadow.setVisible(false);
    this.trail.stop();
    burst(this, this.ball.x, this.ball.y, [PALETTE[this.colour], 0xffffff], 50, 560);
    burst(this, px, py, PALETTE.slice(0, 5), 40, 480);
    this.sfx('shatter', { volume: 0.6 });
    this.sfx('wrong', { volume: 0.5 });
    shake(this, 0.028, 380);
    softFlash(this, 0xec3013, 170);
    popup(this, this.ball.x, GROUND - 160, t('wrong'), '#ec3013', 24);
    this.endGame({ title: t('wrong'), delay: 1100 });
  }

  private drawBall(): void {
    drawBall(this.ballG, this.colour, this.road.roll);
  }
}
