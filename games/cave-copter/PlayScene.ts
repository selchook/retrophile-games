import Phaser from 'phaser';
import { ArcadeScene, Controls, burst, shake, flash, popup, t, txt, rng, showKeyHelp } from '@core';
import { type FieldFrame, framePlay } from './frame';
import { type SidePanels, buildPanels, panelUpdate, panelStar, scrollPanels } from './panels';
import { Cave, W, H, HX, ZONE_LEN, LIFT, SINK, VY_MIN, VY_MAX, speedAt, makeHeli, makePuffs, spinRotor } from './cave';

export class PlayScene extends ArcadeScene {
  private controls!: Controls;
  private cave!: Cave;
  private heli!: Phaser.GameObjects.Container;
  private rotor!: Phaser.GameObjects.Image;
  private puffs!: Phaser.GameObjects.Particles.ParticleEmitter;
  private hint!: Phaser.GameObjects.Text;
  private hy = 640;
  private vy = 0;
  private speed = 300;
  private started = false;
  private dead = false;
  private touching = false;
  private zone = 0;
  private bonus = 0;
  private lastMeters = 0;
  private hp = 3;
  private invuln = 0;
  private frame!: FieldFrame;
  private panels: SidePanels | null = null;

  /** How far the cave has scrolled (px); 10 px make a metre. */
  get camX(): number {
    return this.cave.camX;
  }

  set camX(v: number) {
    this.cave.camX = v;
  }

  createGame(): void {
    // the 720 x 1280 cave: the whole screen on a phone, framed between side panels in landscape (frame.ts)
    this.frame = framePlay(this);
    this.hy = 640; this.vy = 0; this.speed = 300; this.started = false; this.dead = false; this.touching = false;
    this.zone = 0; this.bonus = 0; this.lastMeters = 0; this.hp = 3; this.invuln = 0;
    this.rotorSound = null;
    const onPause = () => this.rotorSound?.pause();
    const onResume = () => { if (!this.isOver) this.rotorSound?.resume(); };
    this.events.on(Phaser.Scenes.Events.PAUSE, onPause);
    this.events.on(Phaser.Scenes.Events.RESUME, onResume);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.stopRotor();
      this.events.off(Phaser.Scenes.Events.PAUSE, onPause);
      this.events.off(Phaser.Scenes.Events.RESUME, onResume);
    });

    this.cave = new Cave(this);
    this.puffs = makePuffs(this);
    ({ heli: this.heli, rotor: this.rotor } = makeHeli(this, HX, this.hy));
    this.cave.fill(0);
    this.panels = this.frame.land ? buildPanels(this, this.frame) : null;

    this.controls = new Controls(this);
    // hold anywhere (the side panels too) but the pause button, in the screen's top-right corner
    const sw = this.scale.width;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { if (!(p.x > sw - 130 && p.y < 130)) this.touching = true; });
    const release = () => { this.touching = this.input.manager.pointers.some((p) => p.isDown && !(p.x > sw - 130 && p.y < 130)); };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);

    this.hint = txt(this, W / 2, 900, t('hold'), { title: true, size: 24, color: '#ffd23f', wrap: 640 }).setDepth(50);
    this.tweens.add({ targets: this.hint, alpha: 0.3, duration: 500, yoyo: true, repeat: -1 });
    this.updateHud();
    // desktop: the keys along the bottom, the first time a round starts on this browser
    showKeyHelp(this);
  }

  // A quiet rotor hum while flying; it pitches up under thrust (sound only).
  private rotorSound: Phaser.Sound.WebAudioSound | null = null;

  private startRotor(): void {
    this.stopRotor();
    if (!this.cache.audio.exists('rotor')) return;
    try {
      this.rotorSound = this.sound.add('rotor', { loop: true, volume: 0.09 }) as Phaser.Sound.WebAudioSound;
      this.rotorSound.play();
    } catch { this.rotorSound = null; }
  }

  private stopRotor(): void {
    this.rotorSound?.stop();
    this.rotorSound?.destroy();
    this.rotorSound = null;
  }

  private updateHud(): void {
    const m = Math.floor(this.camX / 10);
    // landscape: the distance sits in the left panel's chip instead of over the cave
    if (this.panels) panelUpdate(this.panels, this.camX, this.bonus);
    else this.hud.setCenter(`${m} m`);
    this.hud.setLives(this.hp);
  }

  /** A flash over the cave (the core's flash covers the main camera's screen, unframed). */
  private flashField(color: number, ms: number): void {
    if (!this.frame.land) { flash(this, color, ms); return; }
    const r = this.add.rectangle(0, 0, W, H, color, 0.45).setOrigin(0).setDepth(9000).setData('field', true);
    this.tweens.add({ targets: r, alpha: 0, duration: Math.max(ms, 80), onComplete: () => r.destroy() });
  }

  private get biome() {
    return this.cave.biome;
  }

  private hit(fromCeiling: boolean): void {
    this.hp--;
    this.updateHud();
    if (this.hp <= 0) { this.crash(); return; }
    this.invuln = 2.2;
    this.vy = fromCeiling ? 260 : -420;
    this.sfx('hit', { volume: 0.75 });
    if (this.hp === 1) this.sfx('low', { volume: 0.45, delay: 0.4 });
    shake(this, 0.018, 260);
    this.flashField(0xec3013, 140);
    burst(this, this.heli.x, this.heli.y, [0xec3013, 0xffd23f, 0x333333], 26, 340);
  }

  private crash(): void {
    if (this.dead) return;
    this.dead = true;
    this.stopRotor();
    this.sfx('crash', { volume: 0.9 });
    shake(this, 0.03, 400);
    this.flashField(0xec3013, 180);
    burst(this, this.heli.x, this.heli.y, [0xec3013, 0xffd23f, 0xffffff, 0x333333], 60, 520);
    for (let i = 0; i < 6; i++) this.puffs.emitParticleAt(this.heli.x + rng.int(-30, 30), this.heli.y + rng.int(-20, 20), 1);
    this.tweens.add({ targets: this.heli, angle: 160, y: this.heli.y + 120, alpha: 0, duration: 700, ease: 'Quad.easeIn' });
    this.endGame({ delay: 1000 });
  }

  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    const hold = this.touching || this.controls.a || this.controls.up;
    spinRotor(this.rotor, this.elapsed);
    if (this.dead) return;

    if (!this.started) {
      this.heli.y = this.hy + Math.sin(this.elapsed * 3) * 10;
      if (hold) {
        this.started = true;
        this.sfx('start', { volume: 0.45 });
        this.startRotor();
        this.tweens.add({ targets: this.hint, alpha: 0, duration: 200, onComplete: () => this.hint.destroy() });
      }
      this.cave.draw();
      return;
    }

    // flight
    this.vy += (hold ? LIFT : SINK) * dt;
    this.vy = Phaser.Math.Clamp(this.vy, VY_MIN, VY_MAX);
    this.hy += this.vy * dt;
    this.invuln = Math.max(0, this.invuln - dt);
    if (this.invuln > 0) {
      // while recovering, the walls push the helicopter back instead of hurting it
      const w = this.cave.wallAt(HX + this.camX);
      if (this.hy < w.top + 40) { this.hy = w.top + 40; this.vy = Math.max(this.vy, 120); }
      if (this.hy > w.bot - 40) { this.hy = w.bot - 40; this.vy = Math.min(this.vy, -200); }
    }
    this.heli.setPosition(HX, this.hy).setAngle(this.vy * 0.025);
    this.heli.setAlpha(this.invuln > 0 ? (Math.floor(this.elapsed * 14) % 2 ? 0.35 : 1) : 1);
    if (hold && Math.random() < 0.7) this.puffs.emitParticleAt(HX - 60, this.hy + 2, 1);
    const rate = hold ? 1.12 : 0.94;
    if (this.rotorSound && this.rotorSound.rate !== rate) this.rotorSound.setRate(rate);

    // scroll + difficulty
    this.speed = speedAt(this.camX);
    this.cave.scrollTo(this.camX + this.speed * dt);
    if (this.panels) scrollPanels(this.panels, this.camX);

    // zones
    const z = Math.floor(this.camX / ZONE_LEN);
    if (z !== this.zone) {
      this.zone = z;
      this.cave.zone = z;
      this.sfx('zone', { volume: 0.65, exact: true });
      this.bonus += 100;
      this.setScore(Math.floor(this.camX / 10) + this.bonus);
      popup(this, W / 2, 560, '+100', '#5dff7a', 34);
      const b = txt(this, W / 2, 480, t('zoneN', { n: z + 1 }), { title: true, size: 44, color: '#ffd23f' }).setDepth(60).setScale(0.3);
      this.tweens.add({ targets: b, scale: 1, duration: 350, ease: 'Back.easeOut' });
      this.tweens.add({ targets: b, alpha: 0, delay: 1100, duration: 400, onComplete: () => b.destroy() });
      this.cave.paintZone();
      this.flashField(this.biome.edge, 120);
      this.updateHud();
    }

    // score = metres + bonus
    const meters = Math.floor(this.camX / 10);
    if (meters !== this.lastMeters) {
      this.lastMeters = meters;
      this.setScore(meters + this.bonus);
      this.updateHud();
      if (meters % 100 === 0) this.sfx('blip', { volume: 0.35 });
    }

    // stars (spikes and stars follow the scroll in cave.scrollTo)
    this.cave.stars = this.cave.stars.filter((s) => {
      if (!s.img.active) return false;
      if (s.x - this.camX < -60) { s.img.destroy(); return false; }
      if (Phaser.Math.Distance.Between(s.img.x, s.y, HX, this.hy) < 52) {
        this.bonus += 25;
        this.setScore(meters + this.bonus);
        popup(this, s.img.x, s.y - 30, '+25');
        burst(this, s.img.x, s.y, [0xffd23f, 0xffffff], 18, 260);
        this.sfx(Math.random() < 0.5 ? 'star1' : 'star2', { volume: 0.5 });
        if (this.panels) { panelStar(this.panels); this.updateHud(); }
        s.img.destroy();
        return false;
      }
      return true;
    });

    this.cave.draw();

    // collisions: sample the helicopter outline against walls and spikes
    if (this.invuln > 0) return;
    const hit = this.cave.hitTest(HX, this.hy, this.heli.angle);
    if (hit) this.hit(hit.fromTop);
  }
}
