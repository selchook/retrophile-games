import Phaser from 'phaser';
import {
  ArcadeScene, Controls, CarSteering, burst, shake, t, rng, ensurePixel, isEasy, TOUCH_COLORS, type CarPadButton,
  hudChip, HudChip, HUD_ROW_Y, HUD_ROW2_Y, HUD_MARGIN, HUD_GAP, showKeyHelp, type SfxConfig,
} from '@core';
import { ftxt, fpopup, freshTextCanvases, softFlash } from './fasttext';
import { FieldFrame, sidePanels } from './frame';
import { paintRoadside, signLayout, signParts, dialAngle, DIAL_MAX } from './sides';

import {
  ROAD_L, ROAD_R, PY, PW, PH, MAX_SPEED, STEER_V, STEER_FOLLOW, BOOST_SPEED, BOOST_FUEL, BRAKE_SPEED, NEAR_GAP,
  TUNING, cruiseSpeed, makeRacerTextures, Highway, type Tuning, type Kind, type Thing,
} from './highway';

export { TRAFFIC, makeRacerTextures } from './highway';

/** Width of the fuel gauge (can + bar) inside its HUD chip. */
const FUEL_W = 236;
/**
 * Seconds the touch arrows take to full lock (quicker than a racing game's: lane changes). The
 * keyboard has no ramp: ← → steer at full lock at once (owner request, as in Sky Road).
 */
const STEER_RAMP = 0.25;

/** Metres from one level to the next. */
const LEVEL_M = 900;

/** Speed streaks (boost) and tyre marks, in road pixels; both scroll with the road. */
interface Streak { x: number; y: number; len: number; a: number }
interface Mark { x: number; y: number; h: number; a: number }

export class PlayScene extends ArcadeScene {
  /** Landscape: the road framed in the middle, the HUD, a motorway sign and a speedometer beside it (frame.ts, sides.ts). */
  private frame!: FieldFrame;
  private levelChip: HudChip | null = null;
  /** Landscape: the sign's distance to the next level and its bar, the speedometer's needle. */
  private sign: { dist: Phaser.GameObjects.Text; g: Phaser.GameObjects.Graphics; bar: { x: number; y: number; w: number; h: number } } | null = null;
  private dial: { g: Phaser.GameObjects.Graphics; x: number; y: number; r: number; kmh: number } | null = null;
  private controls!: Controls;
  private steering!: CarSteering;
  /** Normal or Easy tuning for this run (exposed for tests). */
  tune: Tuning = TUNING.normal;
  /** Sideways speed at full lock and how fast the car follows the steering (exposed for tests). */
  steerV = STEER_V;
  steerFollow = STEER_FOLLOW;
  /** The road, its verges and everything on it (highway.ts). */
  private road!: Highway;
  private marksG!: Phaser.GameObjects.Graphics;
  private fxG!: Phaser.GameObjects.Graphics;
  private edge!: Phaser.GameObjects.Image;
  private car!: Phaser.GameObjects.Image;
  private speedText!: HudChip;
  private distText!: HudChip;
  private comboText!: HudChip;
  private fuelG!: Phaser.GameObjects.Graphics;
  private comboG!: Phaser.GameObjects.Graphics;
  private exhaust!: Phaser.GameObjects.Particles.ParticleEmitter;
  private flame!: Phaser.GameObjects.Particles.ParticleEmitter;
  private smoke!: Phaser.GameObjects.Particles.ParticleEmitter;
  private engine: Phaser.Sound.BaseSound | null = null;
  private streaks: Streak[] = [];
  private marks: Mark[] = [];
  private px = 360;
  private pvx = 0;
  private speed = 0;
  private lives = 3;
  private fuel = 100;
  private dist = 0;
  private distScore = 0;
  private level = 1;
  private invuln = 0;
  private skid = 0;
  private skidDir = 0;
  private combo = 0;
  private comboT = 0;
  private started = false;
  private outOfFuel = false;
  private boosting = false;
  private braking = false;
  private smokeT = 0;
  private carT = 0; private coinT = 0; private fuelT = 0; private obstT = 0; private treeT = 0;
  private lowT = 0;
  private driveT = 0;
  private streakT = 0;
  private screechCd = 0;

  createGame(): void {
    freshTextCanvases(this);
    makeRacerTextures(this);
    // the road keeps its 720 × 1280 world in both orientations; landscape frames it (frame.ts)
    this.frame = new FieldFrame(this);
    this.levelChip = null; this.sign = null; this.dial = null;
    this.tune = isEasy() ? TUNING.easy : TUNING.normal;
    this.steerV = STEER_V; this.steerFollow = STEER_FOLLOW;
    this.streaks = []; this.marks = [];
    this.px = 360; this.pvx = 0; this.speed = 0; this.lives = this.tune.lives; this.fuel = 100; this.dist = 0; this.distScore = 0;
    this.level = 1; this.invuln = 0; this.skid = 0; this.skidDir = 0; this.combo = 0; this.comboT = 0; this.started = false; this.outOfFuel = false;
    this.boosting = false; this.braking = false; this.smokeT = 0; this.streakT = 0; this.screechCd = 0;
    this.carT = 1.2; this.coinT = 2; this.fuelT = 9; this.obstT = 6; this.treeT = 0; this.lowT = 0; this.driveT = 0;

    this.road = new Highway(this);
    this.marksG = this.add.graphics().setDepth(0.5);
    this.fxG = this.add.graphics().setDepth(6);
    // the low-fuel glow: round the screen (landscape: the whole screen, sides included)
    const { width, height } = this.scale;
    this.edge = this.add.image(width / 2, height / 2, 'tr-edge').setDisplaySize(width, height).setDepth(19).setAlpha(0);
    if (this.frame.land) this.edge.setScrollFactor(0);
    for (let i = 0; i < 6; i++) this.road.spawnTree(rng.int(0, 1200));

    const pixel = ensurePixel(this);
    this.exhaust = this.add.particles(0, 0, pixel, {
      speedY: { min: 120, max: 220 }, speedX: { min: -25, max: 25 }, scale: { start: 2, end: 5 }, alpha: { start: 0.4, end: 0 },
      lifespan: 380, frequency: 45, tint: 0xbbbbbb,
    }).setDepth(4);
    // BOOST: a flame out of the exhaust
    this.flame = this.add.particles(0, 0, 'tr-puff', {
      speedY: { min: 260, max: 420 }, speedX: { min: -30, max: 30 }, scale: { start: 0.8, end: 0.1 }, alpha: { start: 0.9, end: 0 },
      lifespan: 220, frequency: 18, tint: [0xffd23f, 0xff7a1a, 0xff4a1a], blendMode: 'ADD', emitting: false,
    }).setDepth(4);
    // a damaged car smokes for a while after a crash
    this.smoke = this.add.particles(0, 0, 'tr-puff', {
      speedY: { min: 80, max: 160 }, speedX: { min: -40, max: 40 }, scale: { start: 0.6, end: 2.2 }, alpha: { start: 0.45, end: 0 },
      lifespan: 900, frequency: 70, tint: [0x555555, 0x777777, 0x333333], emitting: false,
    }).setDepth(7);
    this.car = this.add.image(this.px, PY + 400, 'player').setDepth(5);
    this.tweens.add({ targets: this.car, y: PY, duration: 700, ease: 'Cubic.easeOut' });

    // second HUD row: the fuel gauge left, distance and speed right; the combo (while it runs)
    // in a chip under the fuel gauge
    // (landscape: the level in its own chip under the fuel gauge, the combo under that, the HUD
    // beside the road as it sits over the road in portrait)
    const row3 = HUD_ROW2_Y + (HUD_ROW2_Y - HUD_ROW_Y);
    this.fuelG = this.add.graphics().setData('chipWidth', FUEL_W);
    hudChip(this, HUD_MARGIN, HUD_ROW2_Y, { items: [this.fuelG] });
    if (this.frame.land) this.buildSides();
    this.speedText = hudChip(this, width - HUD_MARGIN, HUD_ROW2_Y, { align: 'right', text: '0', color: '#3ee6ff', minWidth: 196 });
    this.distText = hudChip(this, this.speedText.left - HUD_GAP, HUD_ROW2_Y, { align: 'right', text: '0.00', size: 16, minWidth: 146 });
    this.comboG = this.add.graphics().setData('chipWidth', 70);
    const comboY = this.frame.land ? row3 + (HUD_ROW2_Y - HUD_ROW_Y) : row3;
    this.comboText = hudChip(this, HUD_MARGIN, comboY, { text: '', size: 16, color: '#3ee6ff', items: [this.comboG] }).setVisible(false);

    // keys from the core (arrows / WASD, Space / Z / Enter); on touch screens the shared car pad:
    // the steering chosen on the menu under the left thumb, the BOOST and BRAKE pedals (house icons) under the right one
    this.controls = new Controls(this, {});
    // (placed from the screen's bottom corners: portrait 720 × 1280 as always; landscape in the
    // grass beside the road, under the sign and the speedometer)
    const buttons: CarPadButton[] = [
      { id: 'boost', shape: 'pedal', x: width - 94, y: height - 134, w: 132, h: 200, color: TOUCH_COLORS.boost, icon: 'boost', hit: { left: 10, top: 24, right: Infinity, bottom: Infinity } },
      { id: 'brake', shape: 'pedal', x: width - 230, y: height - 94, w: 112, h: 124, color: TOUCH_COLORS.brake, icon: 'brake', hit: { left: 24, top: 20, right: 6, bottom: Infinity } },
    ];
    this.steering = new CarSteering(this, { touch: this.controls.touchUi, buttons, steer: { x: 191, y: height - 114 }, ramp: STEER_RAMP, keyRamp: false });
    this.steering.begin();

    if (this.cache.audio.exists('engine')) {
      this.engine = this.sound.add('engine', { loop: true, volume: 0 });
      try { this.engine.play(); } catch { /* audio locked */ }
    }
    const onPause = () => this.engine?.pause();
    const onResume = () => this.engine?.resume();
    this.events.on(Phaser.Scenes.Events.PAUSE, onPause);
    this.events.on(Phaser.Scenes.Events.RESUME, onResume);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PAUSE, onPause);
      this.events.off(Phaser.Scenes.Events.RESUME, onResume);
      this.engine?.stop();
      this.engine?.destroy();
      this.engine = null;
    });

    this.updateHud();
    // countdown
    const steps = ['3', '2', '1', t('go')];
    steps.forEach((s, i) => this.time.delayedCall(300 + i * 450, () => {
      if (this.isOver) return;
      this.banner(s, i === 3 ? '#5dff7a' : '#ffd23f', i === 3 ? 56 : 72, 380);
      this.sfx('beep', { volume: 0.5, rate: i === 3 ? 1.5 : 1, exact: true });
      if (i === 3) {
        this.started = true;
        this.speed = 480;
        this.steering.centre();
        // the keyboard controls fade in under the road for the first round (desktop only;
        // landscape: beside the road, under the speedometer)
        if (this.frame.land) {
          const r = this.frame.rightPanel;
          showKeyHelp(this, { x: r.x + r.w / 2, maxW: r.w - 40, bottom: 18 });
        } else showKeyHelp(this);
      }
    }));
  }

  /**
   * Landscape: the grass, trees and hazard stripes beside the road, the level chip, the motorway
   * sign with the distance to the next level and the speedometer.
   */
  private buildSides(): void {
    const { width, height } = this.scale;
    const f = this.frame.screen;
    sidePanels(this, 'tr-sides', f, -1000, paintRoadside(this, this.frame.zoom, true));
    this.levelChip = hudChip(this, HUD_MARGIN, HUD_ROW2_Y + (HUD_ROW2_Y - HUD_ROW_Y), { label: t('level'), text: '1' });
    const L = signLayout(width, height, f);
    const P = signParts(L.sign);
    const cx = L.sign.x + L.sign.w / 2, D = -990;
    ftxt(this, cx, P.titleY, t('nextLevel'), { title: true, size: 16, color: '#ffcf1f', strokeThickness: 4, shadow: false }).setScrollFactor(0).setDepth(D);
    this.sign = {
      dist: ftxt(this, cx, P.distY, '', { title: true, size: 26, color: '#ffffff', strokeThickness: 5, shadow: false }).setScrollFactor(0).setDepth(D),
      g: this.add.graphics().setScrollFactor(0).setDepth(D),
      bar: P.bar,
    };
    const d = L.dial;
    for (let v = 0; v <= DIAL_MAX; v += 50) {
      const a = dialAngle(v), rr = d.r - 44;
      ftxt(this, d.x + Math.cos(a) * rr, d.y + Math.sin(a) * rr, String(v), { title: true, size: 12, color: v >= 250 ? '#ff6a5a' : '#ffffff', strokeThickness: 3, shadow: false }).setScrollFactor(0).setDepth(D);
    }
    ftxt(this, d.x, d.y + d.r * 0.52, t('kmh'), { title: true, size: 12, color: '#ffcf1f', strokeThickness: 3, shadow: false }).setScrollFactor(0).setDepth(D);
    this.dial = { g: this.add.graphics().setScrollFactor(0).setDepth(D + 1), x: d.x, y: d.y, r: d.r, kmh: 0 };
  }

  private updateHud(): void {
    if (this.levelChip) this.levelChip.setText(this.level);
    else this.hud.setLevel(this.level);
    this.hud.setLives(this.lives, this.tune.lives);
  }

  /** A popup at road (x, y): on the road in portrait; landscape: on the screen at the same spot, at screen size. */
  private pop(x: number, y: number, s: string, color: string, size: number): void {
    if (!this.frame.land) { fpopup(this, x, y, s, color, size); return; }
    fpopup(this, this.frame.screenX(x), this.frame.screenY(y), s, color, Math.round(size * 0.8)).setScrollFactor(0);
  }

  /** The soft flash over the road (landscape: the framed road only). */
  private roadFlash(color: number, duration: number, alpha: number): void {
    softFlash(this, color, duration, alpha, this.frame.land ? this.frame.screen : undefined);
  }

  /** Pans by where it happens on the screen (landscape: through the road's frame). */
  sfxAt(key: string, x: number, config?: SfxConfig): void {
    super.sfxAt(key, this.frame ? this.frame.screenX(x) : x, config);
  }

  private banner(text: string, color: string, size = 44, hold = 900, y = 520): void {
    const land = this.frame.land;
    const a = (land
      ? ftxt(this, this.frame.screenX(360), this.frame.screenY(y), text, { title: true, size: Math.round(size * 0.8), color, strokeThickness: 8, wrap: this.frame.screen.w - 16 }).setScrollFactor(0)
      : ftxt(this, 360, y, text, { title: true, size, color, strokeThickness: 10, wrap: 660 })).setDepth(30).setScale(0.3);
    this.tweens.add({ targets: a, scale: 1, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: a, alpha: 0, delay: hold, duration: 250, onComplete: () => a.destroy() });
  }

  /** Stops the run: engine off, pad away. */
  private finish(title?: string, delay = 1100): void {
    this.steering.end();
    this.flame.emitting = false;
    if (this.engine) this.tweens.add({ targets: this.engine, volume: 0, duration: 500 });
    this.endGame({ title, delay });
  }

  // ---------------------------------------------------------------- the road
  /** Everything on the road (exposed for tests). */
  get things(): Thing[] { return this.road.things; }

  /** Puts a thing on the road (exposed for tests). */
  put(kind: Kind, key: string, x: number, y: number, speed: number, scale = 1): Thing {
    return this.road.put(kind, key, x, y, speed, scale);
  }

  // ---------------------------------------------------------------- events
  private crash(o: Thing): void {
    if (this.invuln > 0 || this.isOver) return;
    o.hit = true;
    this.lives--;
    this.invuln = 2.2;
    this.combo = 0;
    this.speed = Math.max(380, this.speed * 0.55);
    this.updateHud();
    this.sfxAt(this.lives > 0 ? 'crash' : 'wreck', this.px, { volume: this.lives > 0 ? 0.75 : 0.85 });
    this.sfxAt('skid', this.px, { volume: 0.5 });
    shake(this, 0.025, 380);
    this.roadFlash(0xec3013, 220, 0.4);
    const mx = (this.px + o.x) / 2, my = (PY + o.y) / 2;
    burst(this, mx, my, [0xffd23f, 0xec3013, 0x555555, 0xffffff], 40, 460);
    this.smoke.explode(10, mx, my);
    this.banner(t('crash'), '#ec3013', 48, 600, 420);
    // knock the other vehicle away
    const dir = o.x < this.px ? -1 : 1;
    this.tweens.add({ targets: o.img, angle: dir * rng.int(120, 260), x: o.x + dir * 160, alpha: 0, duration: 700, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: this.car, angle: { from: -dir * 30, to: 0 }, duration: 500, ease: 'Back.easeOut' });
    // the car smokes for a while, and a sideways kick leaves tyre marks
    this.smokeT = 2.4;
    this.pvx = -dir * 260;
    if (this.lives <= 0) {
      this.car.setTint(0x555555);
      burst(this, this.px, PY, [0xec3013, 0xffd23f], 60, 520);
      this.smoke.explode(24, this.px, PY);
      this.tweens.add({ targets: this.car, angle: -dir * 200, duration: 900, ease: 'Cubic.easeOut' });
      this.finish(undefined, 1100);
    }
  }

  private nearMiss(o: Thing): void {
    this.combo = Math.min(5, this.combo + 1);
    this.comboT = 3;
    const pts = 50 * this.combo * (this.boosting ? 2 : 1);
    this.addScore(pts);
    this.sfxAt('near', o.x, { volume: 0.5, rate: 1 + this.combo * 0.08 });
    const mx = (this.px + o.x) / 2;
    this.pop(mx, PY - 110, this.combo > 1 ? `${t('near')} x${this.combo}` : t('near'), '#3ee6ff', 22);
    this.pop(mx, PY - 60, `+${pts}`, this.boosting ? '#ff9a2a' : '#ffd23f', 22);
    burst(this, mx, PY - 20, [0x3ee6ff, 0xffffff], 12 + this.combo * 3, 240);
    // a rush of air between the two cars: white streaks along the gap
    for (let i = 0; i < 6; i++) this.streaks.push({ x: mx + rng.int(-10, 10), y: PY - 80 + i * 30, len: 70 + rng.int(0, 60), a: 0.8 });
    // the combo label pops
    this.comboText.setVisible(true).setAlpha(1).setText(`${t('combo')} x${this.combo}`);
    this.tweens.killTweensOf(this.comboText);
    this.comboText.setScale(1.25);
    this.tweens.add({ targets: this.comboText, scale: 1, duration: 260, ease: 'Back.easeOut' });
  }

  // ---------------------------------------------------------------- loop
  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    const tu = this.tune;
    this.steering.update(dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.screechCd -= dt;
    this.comboT -= dt;
    if (this.comboT <= 0 && this.combo > 0) {
      this.combo = 0;
      this.tweens.add({ targets: this.comboText, alpha: 0, duration: 250, onComplete: () => this.comboText.setVisible(false).setAlpha(1) });
    }

    // pedals: ↑ / W, Space, Z, Enter or BOOST; ↓ / S or BRAKE
    const c = this.controls;
    const live = this.started && !this.outOfFuel;
    const wantBrake = live && (c.axisY > 0.3 || this.steering.isDown('brake'));
    const wantBoost = live && !wantBrake && (c.axisY < -0.3 || c.a || this.steering.isDown('boost')) && this.fuel > 0;
    if (wantBoost && !this.boosting) {
      this.sfx('boost', { volume: 0.55 });
      shake(this, 0.004, 160);
    }
    if (wantBrake && !this.braking && this.speed > 520 && this.screechCd <= 0) {
      this.sfxAt('skid', this.px, { volume: 0.35 });
      this.screechCd = 0.8;
    }
    this.boosting = wantBoost;
    this.braking = wantBrake;
    this.flame.emitting = this.boosting;

    if (live) {
      this.driveT += dt;
      const cruise = cruiseSpeed(this.level, tu, this.driveT);
      const target = this.braking ? Math.max(300, cruise * BRAKE_SPEED) : this.boosting ? Math.min(MAX_SPEED * BOOST_SPEED, cruise * BOOST_SPEED) : cruise;
      this.speed += Phaser.Math.Clamp(target - this.speed, (this.braking ? -720 : -400) * dt, (this.boosting ? 320 : 160) * dt);
      this.fuel = Math.max(0, this.fuel - tu.fuelDrain * dt * (0.8 + this.speed / 2400) * (this.boosting ? BOOST_FUEL : 1));
      if (this.fuel <= 0) {
        this.outOfFuel = true;
        this.sfx('empty', { volume: 0.65 });
        this.banner(t('outOfFuel'), '#ec3013', 40, 1400);
        this.finish(t('outOfFuel'), 1600);
      }
      if (this.fuel < 25) {
        this.lowT -= dt;
        if (this.lowT <= 0) { this.lowT = 2; this.sfx('low', { volume: 0.35, exact: true }); fpopup(this, 170, 190, t('lowFuel'), '#ec3013', 18).setScrollFactor(this.frame.land ? 0 : 1); }
      }
    } else if (this.outOfFuel) this.speed = Math.max(0, this.speed - 500 * dt);

    // steering: the shared car steering (keys, arrows, wheel or tilt) sets the sideways speed
    let want = this.steering.steer(dt, c.axisX);
    if (this.skid > 0) { this.skid -= dt; want = this.skidDir; }
    this.pvx += (want * this.steerV - this.pvx) * Math.min(1, dt * this.steerFollow);
    if (!this.started) this.pvx = 0;
    this.px = Phaser.Math.Clamp(this.px + this.pvx * dt, ROAD_L + 34, ROAD_R - 34);
    if (this.px <= ROAD_L + 34 || this.px >= ROAD_R - 34) this.pvx *= 0.5;
    this.car.x = this.px;
    if (this.skid <= 0 && this.lives > 0) this.car.angle += (this.pvx * 0.02 - this.car.angle) * Math.min(1, dt * 14);
    else if (this.skid > 0) this.car.angle += this.skidDir * 600 * dt;
    this.car.setAlpha(this.invuln > 0 && this.lives > 0 ? (Math.floor(this.invuln * 12) % 2 ? 0.35 : 1) : 1);
    this.exhaust.setPosition(this.px, PY + 62);
    this.flame.setPosition(this.px, PY + 58);
    this.smokeT -= dt;
    this.smoke.emitting = this.smokeT > 0 || this.lives <= 0;
    this.smoke.setPosition(this.px, PY - 30);

    // scrolling world
    const scroll = this.speed * dt;
    this.road.scroll(scroll);
    const meters = (this.speed * 0.2 * dt) / 3.6;
    this.dist += meters;
    this.distScore += (meters / 10) * (this.boosting ? 2 : 1);
    if (this.distScore >= 1) { const n = Math.floor(this.distScore); this.distScore -= n; this.addScore(n); }
    const lvl = 1 + Math.floor(this.dist / LEVEL_M);
    if (lvl > this.level) {
      this.level = lvl;
      this.updateHud();
      this.sfx('level', { volume: 0.55, exact: true });
      this.banner(`${t('level')} ${lvl}`, '#5dff7a', 44, 900, 600);
      this.roadFlash(0x5dff7a, 200, 0.2);
      burst(this, 360, 600, [0x5dff7a, 0xffd23f, 0xffffff], 30, 380);
    }

    // spawners
    if (live) {
      const rate = this.speed / 500;
      this.carT -= dt * rate; this.coinT -= dt; this.fuelT -= dt; this.obstT -= dt; this.treeT -= dt * rate;
      if (this.carT <= 0) { this.carT = Math.max(tu.carGapMin, tu.carGap - (this.level - 1) * tu.carGapStep) * rng.int(80, 120) / 100; this.road.spawnCar(this.level, tu); }
      if (this.coinT <= 0) { this.coinT = rng.int(25, 40) / 10; this.road.spawnCoins(); }
      if (this.fuelT <= 0) { this.fuelT = rng.int(tu.fuelMin * 10, tu.fuelMax * 10) / 10 + this.level * tu.fuelPerLevel; this.road.spawnFuel(); }
      if (this.level >= tu.obstacleFrom && this.obstT <= 0) { this.obstT = Math.max(2, 6 - this.level * 0.4); this.road.spawnObstacle(this.level, tu); }
      if (this.treeT <= 0) { this.treeT = rng.int(4, 10) / 10; this.road.spawnTree(); }
    }

    this.updateMarks(dt, scroll);

    // move + interact
    const g = this.fxG;
    g.clear();
    const blink = Math.floor(this.elapsed * 6) % 2 === 0;
    for (let i = this.things.length - 1; i >= 0; i--) {
      const o = this.things[i];
      this.road.move(o, dt, this.speed, g, blink);

      const dx = Math.abs(o.x - this.px), dy = Math.abs(o.y - PY);
      if (!o.hit && o.kind !== 'tree' && this.lives > 0) {
        if (o.kind === 'coin' && dx < 50 && dy < 70) {
          o.hit = true;
          this.addScore(25);
          this.sfxAt(rng.pick(['coin1', 'coin2']), o.x, { volume: 0.4 });
          burst(this, o.x, o.y, [0xffd23f, 0xffffff], 10, 200);
          this.tweens.killTweensOf(o.img);
          this.tweens.add({ targets: o.img, y: o.y - 60, alpha: 0, scale: 0.6, duration: 250 });
        } else if (o.kind === 'fuel' && dx < 60 && dy < 80) {
          o.hit = true;
          this.fuel = Math.min(100, this.fuel + 45);
          this.addScore(20);
          this.sfxAt('fuel', o.x, { volume: 0.6 });
          this.roadFlash(0x5dff7a, 150, 0.2);
          burst(this, o.x, o.y, [0x5dff7a, 0xffffff], 16, 260);
          this.pop(o.x, o.y - 40, t('fuelUp'), '#5dff7a', 22);
          this.tweens.killTweensOf(o.img);
          this.tweens.add({ targets: o.img, alpha: 0, scale: 1.8, duration: 250 });
        } else if (o.kind === 'oil' && dx < 60 && dy < 70 && this.skid <= 0) {
          o.hit = true;
          this.skid = 0.6;
          this.skidDir = this.px < 360 ? 1 : -1;
          this.sfxAt('skid', this.px, { volume: 0.6 });
          this.pop(this.px, PY - 120, t('oil'), '#ffd23f', 22);
        } else if ((o.kind === 'car' || o.kind === 'cone' || o.kind === 'barrel') && dx < (PW + o.w) / 2 && dy < (PH + o.h) / 2) {
          if (o.kind === 'car') this.crash(o);
          else if (this.invuln <= 0) {
            o.hit = true;
            this.sfxAt('bump', o.x, { volume: 0.55 });
            this.speed *= 0.75;
            this.fuel = Math.max(0, this.fuel - 8);
            shake(this, 0.01, 160);
            burst(this, o.x, o.y, [0xff8c00, 0xffffff], 14, 260);
            this.pop(o.x, o.y - 50, `-8 ${t('fuel')}`, '#ff9a7a', 18);
            this.tweens.add({ targets: o.img, x: o.x + rng.int(-120, 120), y: o.y - 200, angle: 360, alpha: 0, duration: 500 });
            o.speed = this.speed;     // tumble along with the car
          }
        }
      }
      // passing a car closely is a near miss
      if (o.kind === 'car' && !o.passed && !o.hit && o.y - o.h / 2 > PY - PH / 2) {
        o.passed = true;
        const gap = dx - (PW + o.w) / 2;
        if (gap < NEAR_GAP && gap >= -2 && this.invuln <= 0 && this.lives > 0) this.nearMiss(o);
      }
      this.road.cull(i);
    }

    this.drawCarFx(g, dt);
    this.drawUi(blink, dt);
    this.updateEngine();
  }

  /** Tyre marks: laid on hard braking, sharp swerves and oil, then carried away with the road. */
  private updateMarks(dt: number, scroll: number): void {
    const swerve = Math.abs(this.pvx) > this.steerV * 0.8 && this.speed > 700;
    const lay = this.started && this.lives > 0 && (this.skid > 0 || (this.braking && this.speed > 420) || swerve);
    if (lay) {
      const a = this.skid > 0 ? 0.5 : this.braking ? 0.4 : 0.22;
      for (const side of [-1, 1]) this.marks.push({ x: this.px + side * 20, y: PY + 40, h: scroll + 2, a });
    }
    const mg = this.marksG;
    mg.clear();
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const m = this.marks[i];
      m.y += scroll;
      if (m.y > 1320) { this.marks.splice(i, 1); continue; }
      mg.fillStyle(0x15161a, m.a).fillRect(m.x - 4, m.y, 8, m.h);
    }
    if (this.marks.length > 600) this.marks.splice(0, this.marks.length - 600);
    // boost and top speed: streaks of wind rush past
    this.streakT -= dt;
    const fast = this.boosting || this.speed > 950;
    if (fast && this.streakT <= 0) {
      this.streakT = this.boosting ? 0.025 : 0.07;
      this.streaks.push({ x: rng.int(20, 700), y: -80, len: rng.int(80, 200), a: rng.int(25, 55) / 100 });
    }
  }

  private drawCarFx(g: Phaser.GameObjects.Graphics, dt: number): void {
    for (let i = this.streaks.length - 1; i >= 0; i--) {
      const s = this.streaks[i];
      s.y += (this.speed * 1.6 + 600) * dt;
      s.a -= dt * 0.9;
      if (s.y > 1300 || s.a <= 0) { this.streaks.splice(i, 1); continue; }
      g.fillStyle(0xffffff, s.a).fillRect(s.x - 1.5, s.y, 3, s.len);
    }
    if (this.lives <= 0) return;
    // brake lights glow at the back of the car
    if (this.braking) {
      const r = Phaser.Math.DegToRad(this.car.angle);
      for (const side of [-1, 1]) {
        const lx = side * 17, ly = 52;
        const x = this.px + lx * Math.cos(r) - ly * Math.sin(r), y = PY + lx * Math.sin(r) + ly * Math.cos(r);
        g.fillStyle(0xff2a2a, 0.35).fillCircle(x, y, 14);
        g.fillStyle(0xff5050, 1).fillRect(x - 7, y - 3, 14, 6);
      }
    }
  }

  private drawUi(blink: boolean, dt: number): void {
    // fuel gauge (in its chip): the can, then the bar
    const u = this.fuelG;
    u.clear();
    const low = this.fuel < 25;
    const x0 = -FUEL_W / 2, bx = x0 + 38, bw = FUEL_W - 38;
    u.fillStyle(0x000000, 0.55).fillRect(bx, -10, bw, 20);
    if (low) u.lineStyle(2, 0xec3013, blink ? 1 : 0.4).strokeRect(bx - 2, -12, bw + 4, 24);
    u.fillStyle(low ? (blink ? 0xec3013 : 0x8f1020) : this.fuel < 50 ? 0xffd23f : 0x5dff7a, 1).fillRect(bx + 2, -8, (bw - 4) * (this.fuel / 100), 16);
    const wob = low ? Math.sin(this.elapsed * 30) * 2 : 0;
    u.fillStyle(0xd62828, 1).fillRoundedRect(x0 + 2 + wob, -12, 26, 24, 4);
    u.fillStyle(0xffd23f, 1).fillRect(x0 + 8 + wob, -2, 14, 4);
    const cg = this.comboG;
    cg.clear();
    if (this.combo > 0) {
      const k = Math.max(0, this.comboT / 3);
      cg.fillStyle(0x000000, 0.55).fillRect(-35, -5, 70, 10);
      cg.fillStyle(0x3ee6ff, 0.9).fillRect(-35, -5, 70 * k, 10);
    }
    this.speedText.setText(`${Math.round(this.speed * 0.2)} ${t('kmh')}`).setTextColor(this.boosting ? '#ff9a2a' : this.braking ? '#ff6a6a' : '#3ee6ff');
    this.distText.setText(`${(this.dist / 1000).toFixed(2)} ${t('km')}`).setAnchor(this.speedText.left - HUD_GAP, HUD_ROW2_Y);
    if (this.sign) this.drawSign(blink);
    if (this.dial) this.drawDial(dt);
    // the screen edges pulse red while the tank runs low
    const want = low && this.started && !this.isOver ? 0.55 + Math.sin(this.elapsed * 7) * 0.35 : 0;
    this.edge.setAlpha(this.edge.alpha + (want - this.edge.alpha) * 0.2);
  }

  /** Landscape: the motorway sign's distance to the next level and its bar. */
  private drawSign(blink: boolean): void {
    const sg = this.sign!;
    const into = this.dist - (this.level - 1) * LEVEL_M;
    const left = Math.max(0, LEVEL_M - into);
    sg.dist.setText(`${(left / 1000).toFixed(2)} ${t('km')}`);
    const b = sg.bar, k = Phaser.Math.Clamp(into / LEVEL_M, 0, 1);
    sg.g.clear();
    if (k > 0) sg.g.fillStyle(left < 120 && blink ? 0xffffff : 0x5dff7a, 1).fillRect(b.x, b.y, Math.max(4, b.w * k), b.h);
    sg.g.fillStyle(0xffffff, 0.25).fillRect(b.x, b.y, Math.max(4, b.w * k), 4);
  }

  /** Landscape: the speedometer's needle, a little behind the speed (orange on boost, red on the brake). */
  private drawDial(dt: number): void {
    const d = this.dial!;
    d.kmh += (this.speed * 0.2 - d.kmh) * Math.min(1, dt * 8);
    const a = dialAngle(d.kmh) + (this.boosting ? Math.sin(this.elapsed * 60) * 0.015 : 0);
    const col = this.boosting ? 0xff9a2a : this.braking ? 0xff5050 : 0xffcf1f;
    const g = d.g;
    g.clear();
    const tip = d.r - 16, tail = 16;
    const ca = Math.cos(a), sa = Math.sin(a), nx = -sa * 5, ny = ca * 5;
    g.fillStyle(0x000000, 0.45).fillTriangle(d.x - ca * tail + nx + 3, d.y - sa * tail + ny + 4, d.x - ca * tail - nx + 3, d.y - sa * tail - ny + 4, d.x + ca * tip + 3, d.y + sa * tip + 4);
    g.fillStyle(col, 1).fillTriangle(d.x - ca * tail + nx, d.y - sa * tail + ny, d.x - ca * tail - nx, d.y - sa * tail - ny, d.x + ca * tip, d.y + sa * tip);
    g.fillStyle(0x0a0b0e, 1).fillCircle(d.x, d.y, 13);
    g.fillStyle(col, 1).fillCircle(d.x, d.y, 9);
  }

  private updateEngine(): void {
    const e = this.engine as Phaser.Sound.WebAudioSound | null;
    if (!e) return;
    const k = Phaser.Math.Clamp(this.speed / MAX_SPEED, 0, 1.4);
    try {
      e.setRate(0.7 + k * 0.75 + (this.boosting ? 0.2 : 0));
      e.setVolume(this.started ? 0.06 + k * 0.05 + (this.boosting ? 0.03 : 0) : 0.03);
    } catch { /* not started */ }
  }
}
