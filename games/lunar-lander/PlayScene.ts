import Phaser from 'phaser';
import { ArcadeScene, Controls, burst, shake, flash, popup, txt, t, hudChip, showKeyHelp, HudChip, HUD_MARGIN, HUD_GAP, HUD_ROW2_Y, HUD_CHIP_H } from '@core';
import {
  BOTTOM_TERRAIN, FOOT_Y, FUEL_MAX, PERFECT_FUEL, W, contact, crashFuelFor, gravityFor, groundAt, judge, landingPoints, makeTerrain,
  refuelFor, safeNow, spawnCraft, stepCraft, windFor, type Craft, type Pad,
} from './sim';
import { FieldFrame } from './frame';
import { MoonView, WALL_REACH } from './view';

const GAUGE_W = 120;   // fuel gauge in its HUD chip
const H_WORLD = 1280;  // the field's world height (portrait's screen)

export class PlayScene extends ArcadeScene {
  private controls!: Controls;
  private view!: MoonView;
  private frame!: FieldFrame;
  private gauge!: Phaser.GameObjects.Graphics;
  private fuelChip!: HudChip;
  private hChip!: HudChip;
  private vChip!: HudChip;
  private windChip!: HudChip;
  private thrustSnd?: Phaser.Sound.BaseSound;
  private pts: number[] = [];      // terrain heights every STEP px
  private pads: Pad[] = [];
  private craft: Craft = { x: W / 2, y: 160, vx: 0, vy: 0, ang: 0, fuel: FUEL_MAX };
  private lives = 3;
  private level = 0;
  private flying = false;
  private gravity = 60;
  private wind = 0;
  private warnCd = 0;
  private upKeys: Phaser.Input.Keyboard.Key[] = [];

  createGame(): void {
    const { width, height } = this.scale;
    this.pts = []; this.pads = [];
    this.craft = { x: W / 2, y: 160, vx: 0, vy: 0, ang: 0, fuel: FUEL_MAX };
    this.lives = 3; this.level = 0; this.flying = false; this.warnCd = 0;

    // portrait shows the field 1:1; landscape frames it at the screen's height between the crater
    // walls, with the HUD on a second, unzoomed camera (frame.ts)
    this.frame = new FieldFrame(this);
    const land = this.frame.land;

    // the sky, the terrain and the module (view.ts, shared with the menu's attract mode)
    this.view = new MoonView(this, 0, land
      ? { stars: 220, top: -60, bottom: BOTTOM_TERRAIN, planetX: W * 0.8, planetY: 240, planetScale: 1.1, x0: -WALL_REACH, x1: W + WALL_REACH }
      : { stars: 110, top: 60, bottom: BOTTOM_TERRAIN, planetX: width * 0.8, planetY: 240, planetScale: 1.1 });

    // second HUD row: fuel (gauge and number) on the left, horizontal and vertical speed on the
    // right, green while safe to land. The wind (from level 3) sits in a chip on the ground.
    this.gauge = this.add.graphics().setData('chipWidth', GAUGE_W);
    this.fuelChip = hudChip(this, HUD_MARGIN, HUD_ROW2_Y, { label: t('fuel'), text: String(FUEL_MAX), items: [this.gauge] });
    this.vChip = hudChip(this, width - HUD_MARGIN, HUD_ROW2_Y, { align: 'right', label: t('vspeed'), text: '0', minWidth: 150 });
    this.hChip = hudChip(this, this.vChip.left - HUD_GAP, HUD_ROW2_Y, { align: 'right', label: t('hspeed'), text: '0', minWidth: 150 });
    // the wind: on the ground under the field in portrait, under the fuel on the left wall in landscape
    this.windChip = (land
      ? hudChip(this, HUD_MARGIN, HUD_ROW2_Y + HUD_CHIP_H + HUD_GAP, { label: t('wind'), text: '', color: '#3ee6ff' })
      : hudChip(this, width / 2, height - 52, { align: 'center', label: t('wind'), text: '', color: '#3ee6ff' })).setVisible(false);

    // touch: floating stick on the left half rotates (analog), the engine button (A, a bolt) on the right thrusts
    this.controls = new Controls(this, { joystick: true, buttons: ['A'], buttonIcons: { A: 'boost' } });
    const kb = this.input.keyboard!, K = Phaser.Input.Keyboard.KeyCodes;
    this.upKeys = [kb.addKey(K.UP, true, false), kb.addKey(K.W, true, false)];
    // the key caps: over the rock under the field in portrait, on the left crater wall in landscape
    showKeyHelp(this, land ? { x: 200, maxW: 340, bottom: 40 } : { bottom: 120 });

    this.thrustSnd = undefined;
    if (this.cache.audio.exists('thrust')) this.thrustSnd = this.sound.add('thrust', { loop: true, volume: 0.3, rate: 0.85 });
    const stop = () => this.thrustSnd?.stop();
    this.events.on(Phaser.Scenes.Events.PAUSE, stop);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PAUSE, stop);
      this.thrustSnd?.destroy(); this.thrustSnd = undefined;
    });

    this.nextLevel();
  }

  // ---------- level ----------
  private nextLevel(): void {
    this.level++;
    this.gravity = gravityFor(this.level);
    this.wind = windFor(this.level);
    this.hud.setLevel(this.level);
    this.updateLives();
    // terrain and pads (sim.ts makeTerrain): narrower pads pay more, every level shrinks them
    const { pts, pads } = makeTerrain(this.level);
    this.pts = pts; this.pads = pads;
    this.view.drawTerrain(pts, pads, this.level, this.frame.land ? H_WORLD + 200 : undefined);
    this.spawn();
    this.banner(`${t('level')} ${this.level}`, '#ffd23f');
  }

  private spawn(): void {
    spawnCraft(this.craft);
    this.view.spawn(this.craft);
    this.flying = true;
    this.sfxAt('ready', this.craft.x, { volume: 0.4 });
  }

  // ---------- helpers ----------
  private banner(s: string, color: string, sub?: string): void {
    const { width, height } = this.scale;
    // portrait: a third of the way down the field. Landscape: the same spot of the field, drawn on
    // the screen camera at full size (frame.ts)
    const land = this.frame.land, at = land ? this.frame.toScreen(W / 2, H_WORLD * 0.33) : { x: width / 2, y: height * 0.33 };
    const b = txt(this, at.x, at.y, s, { title: true, size: 36, color, wrap: (land ? 640 : width) - 60 }).setDepth(7000).setScale(0.3);
    if (land) b.setScrollFactor(0);
    this.tweens.add({ targets: b, scale: 1, duration: 350, ease: 'Back.easeOut' });
    this.tweens.add({ targets: b, alpha: 0, delay: 1400, duration: 400, onComplete: () => b.destroy() });
    if (sub) {
      const s2 = txt(this, at.x, at.y + 60, sub, { size: 30, color: '#f3f2f2' }).setDepth(7000).setAlpha(0);
      if (land) s2.setScrollFactor(0);
      this.tweens.add({ targets: s2, alpha: 1, duration: 200, delay: 200, hold: 1200, yoyo: true, onComplete: () => s2.destroy() });
    }
  }

  private updateLives(): void {
    this.hud.setLives(this.lives);
  }

  private drawGauges(): void {
    const g = this.gauge, c = this.craft;
    g.clear();
    const f = c.fuel / FUEL_MAX;
    const w = GAUGE_W, h = 14;
    g.fillStyle(0x000000, 0.6).fillRect(-w / 2, -h / 2, w, h);
    g.fillStyle(f > 0.3 ? 0x5dff7a : f > 0.12 ? 0xffd23f : 0xec3013).fillRect(-w / 2 + 2, -h / 2 + 2, (w - 4) * Phaser.Math.Clamp(f, 0, 1), h - 4);
    const hs = Math.round(c.vx / 2), vs = Math.round(c.vy / 2);
    const ok = safeNow(c);
    const col = (good: boolean) => (good ? '#5dff7a' : '#ff6a4f');
    this.vChip.setText(vs).setTextColor(col(ok.v));
    this.hChip.setText(hs).setTextColor(col(ok.h)).setAnchor(this.vChip.left - HUD_GAP, HUD_ROW2_Y);
    this.fuelChip.setText(Math.ceil(c.fuel)).setTextColor(f > 0.15 ? '#f3f2f2' : '#ff6a4f');
    // the module glows red while it is too fast or tilted to land (the only cue for the angle)
    this.view.lander.setTint(this.flying && !(ok.h && ok.v && ok.a) ? 0xff7a66 : 0xffffff);
    if (this.wind) this.windChip.setText(`${this.wind > 0 ? '>>' : '<<'} ${Math.abs(Math.round(this.wind))}`);
    this.windChip.setVisible(!!this.wind);
  }

  // ---------- outcomes ----------
  private touchdown(): void {
    const c = this.craft, { x, y } = c;
    // both feet on a pad, slow and upright (sim.ts judge)
    const { pad, reason, perfect } = judge(c, this.pads);
    if (reason || !pad) { this.crash(reason ? t(reason) : ''); return; }

    this.flying = false;
    c.y = pad.y - FOOT_Y - 3; c.ang = 0;
    this.view.lander.setY(c.y).setAngle(0);
    this.stopThrust();
    const pts = landingPoints(pad.mult, perfect, this.level);
    this.addScore(pts, x, y - 70);
    const refuel = refuelFor(this.gravity) + (perfect ? PERFECT_FUEL : 0);
    this.time.delayedCall(500, () => { popup(this, x, y - 120, `+${refuel} ${t('fuelBonus')}`, '#3ee6ff', 20); this.sfxAt('refuel', x, { volume: 0.45 }); });
    c.fuel = Math.min(FUEL_MAX, c.fuel + refuel);
    burst(this, x, pad.y, [0x5dff7a, 0xffd23f, 0xffffff, 0x3ee6ff], 40, 300);
    this.view.dust.explode(30, x, pad.y);
    this.sfxAt('touch', x, { volume: 0.9 });
    this.sfx(perfect ? 'perfect' : 'land', { volume: perfect ? 0.8 : 0.65, exact: perfect });
    flash(this, 0x5dff7a, 120);
    this.banner(perfect ? t('perfect') : t('landed'), '#5dff7a', `x${pad.mult}`);
    this.time.delayedCall(2300, () => { if (!this.isOver) this.nextLevel(); });
  }

  private crash(reason: string): void {
    this.flying = false;
    this.stopThrust();
    const { x, y } = this.craft;
    this.view.lander.setVisible(false);
    burst(this, x, y, [0xec3013, 0xffd23f, 0xd9a520, 0xffffff], 60, 420);
    burst(this, x, y, [0x9a9aa8, 0x55555f], 30, 200);
    shake(this, 0.025, 400);
    flash(this, 0xec3013, 180);
    this.sfxAt('boom', x, { volume: 0.85 });
    this.sfxAt('crash', x, { volume: 0.5 });
    this.lives--;
    this.updateLives();
    this.banner(t('crashed'), '#ec3013', reason);
    if (this.lives <= 0) { this.endGame({ delay: 1600 }); return; }
    this.craft.fuel = Math.max(this.craft.fuel, crashFuelFor(this.gravity));
    this.time.delayedCall(2100, () => { if (!this.isOver) this.spawn(); });
  }

  private stopThrust(): void {
    this.view.stopThrust();
    if (this.thrustSnd?.isPlaying) this.thrustSnd.stop();
  }

  // ---------- loop ----------
  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.drawGauges();
    if (!this.flying) return;
    const ctl = this.controls, c = this.craft;
    // keys give -1/0/1; the stick turns slower for a small push, so fine corrections are easy
    const rot = Math.abs(ctl.axisX) > 0.15 ? ctl.axisX : 0;
    // thrust: A (button / Space / Z / Enter) or the Up / W key. Stick-up does not thrust, so
    // steering with the stick never burns fuel by accident.
    const want = ctl.a || this.upKeys.some((k) => k.isDown);
    // turn, burn, gravity, wind, walls (sim.ts stepCraft)
    const { thrust, emptied } = stepCraft(c, rot, want, this.gravity, this.wind, dt);
    if (emptied) { this.banner(t('noFuel'), '#ec3013'); this.sfx('empty', { volume: 0.7 }); }

    // exhaust visuals + looped engine sound
    const alt = groundAt(this.pts, c.x) - (c.y + FOOT_Y);
    this.view.sync(c, thrust, this.pts, alt);
    if (thrust && this.thrustSnd && !this.thrustSnd.isPlaying) this.thrustSnd.play();
    if (!thrust && this.thrustSnd?.isPlaying) this.thrustSnd.stop();

    // low-fuel warning
    this.warnCd -= dt;
    if (c.fuel > 0 && c.fuel < 150 && this.warnCd <= 0) { this.warnCd = 1; this.sfx('warn', { volume: 0.35 }); popup(this, c.x, c.y - 60, t('lowFuel'), '#ec3013', 18); }

    // collision: both feet + body against the terrain polyline (sim.ts contact)
    const hit = contact(c, this.pts);
    if (hit === 'body') this.crash('');
    else if (hit === 'feet') this.touchdown();
  }
}
