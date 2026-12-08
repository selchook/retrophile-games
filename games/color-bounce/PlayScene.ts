import Phaser from 'phaser';
import { ArcadeScene, burst, shake, popup, txt, t, rng, ensurePixel, showKeyHelp } from '@core';
import { PALETTE, makeSymbols, softFlash, banner } from './symbols';
import { Tower, Sky, drawBall, coloursFor, flightFor, BALL_R, ARC, type Bar } from './tower';
import { type FieldFrame, framePlay, toField } from './frame';
import { type SidePanels, buildPanels, panelClimb } from './panels';

export class PlayScene extends ArcadeScene {
  private tower!: Tower;
  private sky!: Sky;
  private ball!: Phaser.GameObjects.Container;
  private ballG!: Phaser.GameObjects.Graphics;
  private ballSym!: Phaser.GameObjects.Image;
  private trail!: Phaser.GameObjects.Particles.ParticleEmitter;
  private hint!: Phaser.GameObjects.Text;
  private strip: Phaser.GameObjects.Container[] = [];
  private colour = 0;
  private k = 3;               // colours in play
  private flying = false;
  private started = false;
  private dead = false;
  private u = 0;
  private flight = 0.95;
  private from = { x: 0, y: 0 };
  private height = 0;
  private frame!: FieldFrame;
  private panels: SidePanels | null = null;

  /** The tower's bars (read by the finale recipe and the store-art stage). */
  get bars(): Bar[] { return this.tower.bars; }
  /** Index of the bar the ball is leaving / standing on. */
  get cur(): number { return this.tower.cur; }
  set cur(v: number) { this.tower.cur = v; }

  createGame(): void {
    // the 720 x 1280 field: the whole screen on a phone, framed between side panels in landscape (frame.ts)
    this.frame = framePlay(this);
    this.panels = null;
    makeSymbols(this);
    ensurePixel(this);
    this.strip = [];
    this.k = 3; this.flying = false; this.started = false; this.dead = false;
    this.u = 0; this.flight = 0.95; this.height = 0;
    this.cameras.main.setScroll(0, 0);

    this.sky = new Sky(this, -20);
    this.tower = new Tower(this, 10);

    // first bars
    this.tower.addBar('pad');
    while (this.bars.length < 8) this.tower.addBar();
    this.colour = this.bars[1].cols[0];

    const p = this.bars[0];
    this.ball = this.add.container(p.lx, p.y - BALL_R).setDepth(20);
    this.ballG = this.add.graphics();
    this.ballSym = this.add.image(0, 0, `sym-${this.colour}`).setScale(0.5);
    this.ball.add([this.ballG, this.ballSym]);
    this.drawBall();
    this.trail = this.add.particles(0, 0, ensurePixel(this), {
      follow: this.ball, lifespan: 300, frequency: 20, speed: { min: 0, max: 20 },
      scale: { start: 4, end: 0 }, alpha: { start: 0.55, end: 0 }, tint: PALETTE[this.colour],
    }).setDepth(19);

    // colour order strip (bottom; in landscape in the right panel): shows the cycle and the current colour
    if (this.frame.land) {
      this.panels = buildPanels(this, this.frame);
      panelClimb(this.panels, 0);
    }
    this.buildStrip();

    // the touch hint, two short lines between the start pad and the colour strip (desktops get
    // the key caps instead, once: showKeyHelp)
    const land = this.frame.land;
    const keys = showKeyHelp(this, land ? {} : { bottom: 112 });
    const touch = this.sys.game.device.input.touch;
    this.hint = (land
      // landscape: on the screen camera at full size, along the foot of the screen
      ? txt(this, this.scale.width / 2, this.scale.height - 40, t(touch ? 'hint' : 'hintKeys'), { size: 24, wrap: 1180 })
      : txt(this, 360, 1136, t(touch ? 'hint' : 'hintKeys'), { size: 23, wrap: 660 })).setScrollFactor(0).setDepth(50).setVisible(!keys);
    this.tweens.add({ targets: this.hint, alpha: 0.4, duration: 650, yoyo: true, repeat: -1 });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.x > this.scale.width - 120 && p.y < 130) return;     // pause button (screen corner)
      // the half is read in field units (in landscape a side panel counts as its half)
      this.press(toField(this.frame, p).x < 360 ? -1 : 1);
    });
    const kb = this.input.keyboard;
    for (const key of ['LEFT', 'A', 'DOWN', 'S']) kb?.on(`keydown-${key}`, () => this.press(-1));
    for (const key of ['RIGHT', 'D', 'UP', 'W', 'SPACE', 'Z']) kb?.on(`keydown-${key}`, () => this.press(1));
    this.hud.setRight(`${t('height')} 0`);
  }

  // ---------- ball ----------
  private drawBall(): void {
    drawBall(this.ballG, this.ballSym, this.colour);
  }

  private buildStrip(): void {
    this.strip.forEach((c) => c.destroy());
    this.strip = [];
    const n = this.k, at = this.panels?.strip;
    const gap = at ? 62 : 96, sx = at ? at.x : 360, sy = at ? at.y : 1205;
    for (let i = 0; i < n; i++) {
      const c = this.add.container(sx + (i - (n - 1) / 2) * gap, sy).setScrollFactor(0).setDepth(60);
      const g = this.add.graphics();
      g.fillStyle(PALETTE[i], 1).fillCircle(0, 0, 26).lineStyle(4, 0x000000, 0.8).strokeCircle(0, 0, 26);
      c.add([g, this.add.image(0, 0, `sym-${i}`).setScale(0.4)]);
      this.strip.push(c);
    }
    // arrows on both sides: left half = previous, right half = next (in landscape under the strip)
    for (const s of [-1, 1]) {
      const g = this.add.graphics(at ? { x: sx + s * 70, y: at.arrowsY } : { x: 360 + s * ((n - 1) / 2 * gap + 80), y: 1205 }).setScrollFactor(0).setDepth(60);
      g.fillStyle(0xffffff, 0.6).fillTriangle(s * 18, 0, -s * 10, -18, -s * 10, 18);
      this.strip.push(g as unknown as Phaser.GameObjects.Container);
    }
    this.markStrip();
  }

  private markStrip(): void {
    for (let i = 0; i < this.k; i++) {
      const c = this.strip[i];
      const on = i === this.colour;
      c.setScale(on ? 1.25 : 0.85).setAlpha(on ? 1 : 0.55);
    }
  }

  private press(dir: number): void {
    if (this.dead || this.isOver) return;
    if (!this.started) {
      this.started = true;
      this.tweens.killTweensOf(this.hint);
      this.tweens.add({ targets: this.hint, alpha: 0, duration: 250 });
      this.launch();
      return;
    }
    this.colour = (this.colour + dir + this.k) % this.k;
    this.drawBall();
    this.trail.particleTint = PALETTE[this.colour];
    this.markStrip();
    this.sfx('switch', { volume: 0.4, exact: true, rate: 0.9 + this.colour * 0.08 });
    this.tweens.killTweensOf(this.ball);
    this.ball.setScale(1);
    this.tweens.add({ targets: this.ball, scale: 1.25, duration: 60, yoyo: true });
  }

  private launch(): void {
    const b = this.bars[this.cur];
    this.from = { x: b.lx, y: b.y - BALL_R };
    this.u = 0;
    this.flying = true;
    this.flight = flightFor(this.cur);
    const next = this.bars[this.cur + 1];
    if (next.kind === 'fade') {
      // the cap either vanishes mid-flight or lasts past the landing: watch it shrink
      const vanish = this.flight * (rng.chance(0.5) ? Phaser.Math.FloatBetween(0.45, 0.7) : Phaser.Math.FloatBetween(1.45, 1.9));
      next.capRate = next.w / vanish;
    }
    this.sfx(rng.pick(['jump1', 'jump2']), { volume: 0.3 });
  }

  // ---------- update ----------
  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    const cam = this.cameras.main;
    this.tower.step(dt, this.flying, cam.scrollY);
    this.panels?.sides.draw(cam.scrollY);

    if (this.dead) return;
    if (!this.started) {
      this.ball.y = this.bars[0].y - BALL_R - Math.abs(Math.sin(this.tower.clock * 4)) * 26;
    } else if (this.flying) {
      this.u = Math.min(1, this.u + dt / this.flight);
      const to = this.bars[this.cur + 1];
      const tx = to.lx, ty = to.y - BALL_R;
      const u = this.u;
      this.ball.x = this.from.x + (tx - this.from.x) * u;
      this.ball.y = this.from.y + (ty - this.from.y) * u - ARC * Math.sin(Math.PI * u);
      if (this.u >= 1) this.land(to);
    }

    const target = this.ball.y - 820;
    if (target < cam.scrollY) cam.scrollY += (target - cam.scrollY) * Math.min(1, dt * 6);
    // the sky darkens and shifts hue as the tower grows
    this.sky.draw(cam.scrollY);

    // recycle bars below the screen, build above
    while (this.bars.length - this.cur < 8) this.tower.addBar();
    this.tower.recycle(cam.scrollY);
  }

  private land(b: Bar): void {
    this.flying = false;
    this.ball.angle = 0;
    // Forgiving landing: the ball counts as matched when its own colour is anywhere under its
    // footprint, so a strip edge sliding past the marker at the very moment of landing is not a
    // coin flip.
    const x = this.ball.x;
    const col = this.tower.landColour(b, x, this.colour);
    if (col !== this.colour) {
      this.die(b);
      return;
    }
    b.done = true;
    this.cur = b.idx;
    this.height = b.idx;
    this.addScore(10);
    this.hud.setRight(`${t('height')} ${this.height}`);
    if (this.panels) panelClimb(this.panels, this.height);
    burst(this, this.ball.x, b.y, [PALETTE[col], 0xffffff], 16, 240);
    this.sfxAt('bounce', this.ball.x, { volume: 0.45, exact: true, rate: 1 + (this.height % 10) * 0.04 });
    this.tweens.add({ targets: this.ball, scaleX: 1.35, scaleY: 0.7, duration: 70, yoyo: true });
    const yb = b.y;
    this.tweens.add({ targets: b, y: yb + 10, duration: 70, yoyo: true, onUpdate: () => this.tower.drawBar(b) });

    // colours join in as the tower grows
    const want = this.bars[b.idx + 1]?.cols.reduce((m, c) => Math.max(m, c + 1), this.k) ?? this.k;
    const nk = coloursFor(b.idx + 1);
    if (Math.max(want, nk) > this.k) {
      this.k = Math.max(want, nk);
      this.buildStrip();
      banner(this, this.bannerY(360), t('newColour'), '#5dff7a', 30);
      this.sfx('newcol', { volume: 0.6 });
    }
    if (this.height > 0 && this.height % 10 === 0) {
      this.addScore(50);
      popup(this, this.ball.x, this.ball.y - 70, `+50`, '#5dff7a');
      banner(this, this.bannerY(300), `${this.height * 10} ${t('metres')}`);
      this.sfx('milestone', { volume: 0.55, exact: true });
      softFlash(this, 0xffffff, 80, 0.2);
    }
    this.launch();
  }

  /** A banner's screen height: where it sits over the field, the text at full size (landscape). */
  private bannerY(y: number): number {
    return this.frame.y + y * this.frame.zoom;
  }

  private die(b: Bar): void {
    this.dead = true;
    const { x, y } = this.ball;
    this.ball.setVisible(false);
    this.trail.stop();
    burst(this, x, y, PALETTE.slice(0, this.k), 50, 520);
    burst(this, x, y, PALETTE[this.colour], 30, 300);
    this.sfxAt('shatter', x, { volume: 0.6 });
    this.sfx('wrong', { volume: 0.5 });
    shake(this, 0.025, 340);
    softFlash(this, 0xec3013, 160);
    this.tweens.add({ targets: [b.g, ...b.syms], alpha: 0.2, duration: 300, yoyo: true, repeat: 2 });
    popup(this, x, y - 50, t('wrong'), '#ec3013', 24);
    this.endGame({ title: t('wrong'), delay: 1100 });
  }
}
