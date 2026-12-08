import Phaser from 'phaser';
import { ArcadeScene, burst, shake, popup, txt, t, showKeyHelp } from '@core';
import { BUNGEE } from '@core/fonts/bungee';
import { PALETTE, makeSymbols, softFlash, banner } from './symbols';
import { Wheel, CX, CY, RING_R, RING_T, RAINBOW, type Dot, type Planned } from './wheel';
import { type FieldFrame, framePlay, toField } from './frame';
import { type SidePanels, buildPanels, panelStreak, panelColours } from './panels';

export class PlayScene extends ArcadeScene {
  private wheel!: Wheel;
  private multText!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private state: 'intro' | 'play' | 'clear' | 'dead' = 'intro';
  private streak = 0;
  private mult = 1;
  private best = 0;
  private hits = 0;
  private drag = { on: false, moved: false, id: -1, lastAng: 0, startX: 0, startY: 0, stepped: 0 };
  private frame!: FieldFrame;
  private panels: SidePanels | null = null;

  // the wheel's state, read and set by the finale recipe
  get wave(): number { return this.wheel.wave; }
  get cols(): number[] { return this.wheel.cols; }
  get segs(): number { return this.wheel.segs; }
  get travel(): number { return this.wheel.travel; }
  get dots(): Dot[] { return this.wheel.dots; }
  set dots(v: Dot[]) { this.wheel.dots = v; }
  get plan(): Planned[] { return this.wheel.plan; }
  set plan(v: Planned[]) { this.wheel.plan = v; }
  get waveTime(): number { return this.wheel.waveTime; }
  set waveTime(v: number) { this.wheel.waveTime = v; }
  private get ring(): Phaser.GameObjects.Container { return this.wheel.ring; }
  private get rot(): number { return this.wheel.rot; }
  private set rot(v: number) { this.wheel.rot = v; }
  private set shown(v: number) { this.wheel.shown = v; }
  get stepDeg(): number { return this.wheel.stepDeg; }
  segAt(ang: number): number { return this.wheel.segAt(ang); }
  spawn(pl: Planned): void { this.wheel.spawn(pl); }

  createGame(): void {
    // the 720 x 1280 field: the whole screen on a phone, framed between side panels in landscape (frame.ts)
    this.frame = framePlay(this);
    this.panels = null;
    makeSymbols(this);
    this.state = 'intro'; this.streak = 0; this.mult = 1; this.best = 0; this.hits = 0;
    this.drag = { on: false, moved: false, id: -1, lastAng: 0, startX: 0, startY: 0, stepped: 0 };

    this.wheel = new Wheel(this);
    this.multText = txt(this, CX, CY, 'x1', { title: true, size: 34, color: '#ffd23f' }).setFontFamily(`"${BUNGEE}", sans-serif`).setDepth(11);
    // desktops get the key caps once (showKeyHelp) and the keyboard wording of the hint
    const land = this.frame.land;
    const keys = showKeyHelp(this, land ? {} : { bottom: 150 });
    const touch = this.sys.game.device.input.touch;
    this.hint = (land
      // landscape: on the screen camera at full size, along the foot of the screen
      ? txt(this, this.scale.width / 2, this.scale.height - 40, t(touch ? 'hint' : 'hintKeys'), { size: 26, color: '#f3f2f2', wrap: 1100 }).setScrollFactor(0)
      : txt(this, CX, 1080, t(touch ? 'hint' : 'hintKeys'), { size: 30, color: '#f3f2f2', wrap: 640 })).setDepth(20).setVisible(!keys);
    this.tweens.add({ targets: this.hint, alpha: 0.4, duration: 700, yoyo: true, repeat: -1 });

    // side tap markers (touch): curved arrows showing which way each half turns the ring (in
    // landscape they sit in the side panels, panels.ts)
    if (land) this.panels = buildPanels(this, this.frame);
    else for (const s of [-1, 1]) {
      const g = this.add.graphics({ x: CX + s * 270, y: 1185 }).setDepth(20).setAlpha(0.45);
      const a0 = Phaser.Math.DegToRad(200), a1 = Phaser.Math.DegToRad(340);
      g.lineStyle(10, 0xffffff, 1).beginPath().arc(0, 14, 34, a0, a1).strokePath();
      const tip = s > 0 ? a1 : a0;
      const tx = Math.cos(tip) * 34, ty = 14 + Math.sin(tip) * 34;
      g.fillStyle(0xffffff, 1).fillTriangle(tx + s * 16, ty + 6, tx - s * 8, ty - 14, tx - s * 6, ty + 18);
      this.tweens.add({ targets: g, scale: 1.12, duration: 800, yoyo: true, repeat: -1 });
    }

    this.wheel.buildRing(true);
    this.updateMult(false);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onMove(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.onUp(p));
    const kb = this.input.keyboard;
    for (const k of ['LEFT', 'A']) kb?.on(`keydown-${k}`, () => this.step(-1));
    for (const k of ['RIGHT', 'D']) kb?.on(`keydown-${k}`, () => this.step(1));

    this.time.delayedCall(400, () => this.nextWave());
  }

  // ---------- ring ----------
  private step(dir: number): void {
    if (this.state === 'dead' || this.isOver) return;
    this.rot += dir * this.stepDeg;
    this.sfx('turn', { volume: 0.35 });
    this.fadeHint();
  }

  private fadeHint(): void {
    if (!this.hint.visible) return;
    this.tweens.killTweensOf(this.hint);
    this.tweens.add({ targets: this.hint, alpha: 0, duration: 300, onComplete: () => this.hint.setVisible(false) });
  }

  // ---------- input ----------
  private onDown(p: Phaser.Input.Pointer): void {
    if (p.x > this.scale.width - 120 && p.y < 130) return;          // pause button (screen corner)
    if (this.state === 'dead' || this.isOver) return;
    // the side and the angle are read in field units (a side panel counts as its half)
    const q = toField(this.frame, p);
    const dir = q.x < CX ? -1 : 1;
    this.step(dir);                               // instant response; cancelled if this becomes a drag
    this.drag = { on: true, moved: false, id: p.id, lastAng: Math.atan2(q.y - CY, q.x - CX), startX: p.x, startY: p.y, stepped: dir };
  }

  private onMove(p: Phaser.Input.Pointer): void {
    const d = this.drag;
    if (!d.on || p.id !== d.id || !p.isDown) return;
    if (!d.moved && Math.hypot(p.x - d.startX, p.y - d.startY) > 26) {
      d.moved = true;
      this.rot -= d.stepped * this.stepDeg;       // undo the tap step: this is a drag
    }
    if (!d.moved) return;
    const q = toField(this.frame, p);
    const a = Math.atan2(q.y - CY, q.x - CX);
    let da = a - d.lastAng;
    if (da > Math.PI) da -= Math.PI * 2;
    if (da < -Math.PI) da += Math.PI * 2;
    d.lastAng = a;
    // close to the centre the angle jumps around: weight it down there
    const k = Phaser.Math.Clamp(Math.hypot(q.x - CX, q.y - CY) / 160, 0.3, 1);
    this.rot += Phaser.Math.RadToDeg(da) * k;
    this.shown = this.rot;
  }

  private onUp(p: Phaser.Input.Pointer): void {
    const d = this.drag;
    if (!d.on || p.id !== d.id) return;
    d.on = false;
    if (d.moved) {
      const snapped = Math.round(this.rot / this.stepDeg) * this.stepDeg;
      this.rot = snapped;
      this.sfx('turn', { volume: 0.3 });
    }
  }

  // ---------- waves ----------
  nextWave(): void {
    if (this.isOver) return;
    const grow = this.wheel.planWave();
    const w = this.wheel.wave;
    if (grow) {
      this.sfx('newcol', { volume: 0.6 });
      this.time.delayedCall(700, () => banner(this, this.bannerY(420), t('newColour'), '#5dff7a', 30));
    }
    this.hud.setRight(`${t('wave')} ${w}`);
    banner(this, this.bannerY(330), `${t('wave')} ${w}`);
    if (this.panels) panelColours(this.panels, this.cols);
    this.sfx('wave', { volume: 0.5, exact: true });
    this.state = 'play';
  }

  /** A banner's screen height: where it sits over the field, the text at full size (landscape). */
  private bannerY(y: number): number {
    return this.frame.y + y * this.frame.zoom;
  }

  // ---------- update ----------
  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    // ring eases to its logical angle (a drag holds it)
    this.wheel.turn(dt, this.drag.moved && this.drag.on);
    this.panels?.sides.turn(this.wheel.clock, this.cols);

    if (this.state === 'dead') return;
    this.wheel.flow(dt, this.state === 'play', (d) => { this.resolve(d); return this.state !== 'dead'; });
    if ((this.state as string) === 'dead') return;

    if (this.state === 'play' && !this.plan.length && !this.dots.length) this.waveClear();
  }

  private resolve(d: Dot): void {
    const seg = this.segAt(d.ang);
    const segCol = this.cols[seg];
    const a = Phaser.Math.DegToRad(d.ang);
    const hx = CX + Math.cos(a) * (RING_R + RING_T / 2), hy = CY + Math.sin(a) * (RING_R + RING_T / 2);
    if (d.col !== RAINBOW && d.col !== segCol) {
      this.lose(d, hx, hy);
      return;
    }
    this.streak++;
    this.hits++;
    this.best = Math.max(this.best, this.streak);
    const prevMult = this.mult;
    this.updateMult(true);
    const pts = (d.col === RAINBOW ? 30 : 10) * this.mult;
    this.addScore(pts, hx + Math.cos(a) * 60, hy + Math.sin(a) * 60);
    burst(this, hx, hy, d.col === RAINBOW ? PALETTE : [PALETTE[segCol], 0xffffff], 18, 300);
    this.sfxAt(d.col === RAINBOW ? 'rainbow' : 'hit', hx, { volume: 0.5, exact: true, rate: 1 + Math.min(12, this.streak % 13) * 0.045 });
    // the dot pops, the ring kicks and the segment flashes
    this.wheel.hit(d, seg, () => this.state !== 'dead');
    if (this.mult > prevMult) {
      this.sfx('combo', { volume: 0.5 });
      popup(this, CX, CY - 200, `${t('combo')} x${this.mult}`, '#5dff7a', 30);
      burst(this, CX, CY, [0xffd23f, 0xffffff], 24, 260);
    }
  }

  private updateMult(pop: boolean): void {
    this.mult = Math.min(8, 1 + Math.floor(this.streak / 5));
    this.multText.setText(`x${this.mult}`);
    if (this.panels) panelStreak(this.panels, this.streak, this.mult, this.best);
    this.multText.setColor(this.mult >= 5 ? '#ff4fa3' : this.mult >= 3 ? '#5dff7a' : '#ffd23f');
    if (pop) {
      this.tweens.killTweensOf(this.multText);
      this.multText.setScale(1);
      this.tweens.add({ targets: this.multText, scale: 1.25, duration: 70, yoyo: true });
    }
  }

  private waveClear(): void {
    this.state = 'clear';
    const bonus = 50 * this.wave;
    this.addScore(bonus);
    popup(this, CX, CY - 220, `${t('waveClear')} +${bonus}`, '#5dff7a', 26);
    this.sfx('clear', { volume: 0.55, exact: true });
    softFlash(this, 0xffffff, 90, 0.2);
    burst(this, CX, CY, PALETTE.slice(0, this.segs), 36, 480);
    this.time.delayedCall(1300, () => this.nextWave());
  }

  private lose(d: Dot, hx: number, hy: number): void {
    this.state = 'dead';
    d.c.destroy();
    burst(this, hx, hy, [PALETTE[d.col], 0xffffff], 40, 520);
    burst(this, CX, CY, PALETTE.slice(0, this.segs), 50, 600);
    this.sfxAt('wrong', hx, { volume: 0.6 });
    this.sfx('shatter', { volume: 0.55 });
    shake(this, 0.025, 360);
    softFlash(this, 0xec3013, 180);
    this.tweens.add({ targets: this.ring, angle: this.ring.angle + 40, scale: 0.85, alpha: 0.4, duration: 600, ease: 'Cubic.easeOut' });
    for (const o of this.dots) this.tweens.add({ targets: o.c, alpha: 0, scale: 0.3, duration: 400 });
    popup(this, hx, hy - 40, t('wrong'), '#ec3013', 24);
    this.endGame({ title: t('wrong'), delay: 1100 });
  }
}
