import Phaser from 'phaser';
import { ArcadeScene, burst, shake, popup, txt, t, rng, ensurePixel, showKeyHelp } from '@core';
import { cometPath } from './comet';
import {
  type Planet, CAPTURE, SHIP_HIT, CAM_OFFSET, orbitSpeed, launchSpeed, makeTextures, makeStarfield, makePlanet, paintRing, swingPlanet, heading,
} from './space';
import { type FieldFrame, framePlay } from './frame';
import { type SidePanels, buildPanels, panelUpdate, panelCatch, scrollSides } from './panels';

interface Comet {
  img: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  trail: Phaser.GameObjects.Particles.ParticleEmitter;
  warn?: Phaser.GameObjects.Container;
  delay: number;
}

interface Pickup { img: Phaser.GameObjects.Image; taken: boolean }

export class PlayScene extends ArcadeScene {
  private planets: Planet[] = [];
  private comets: Comet[] = [];
  private pickups: Pickup[] = [];
  private ship!: Phaser.GameObjects.Image;
  private flame!: Phaser.GameObjects.Particles.ParticleEmitter;
  private hint!: Phaser.GameObjects.Text;
  private far!: Phaser.GameObjects.TileSprite;
  private near!: Phaser.GameObjects.TileSprite;
  private mode: 'orbit' | 'fly' | 'dead' = 'orbit';
  private cur!: Planet;
  private left: Planet | null = null;
  private ang = 0;
  private rad = 0;
  private dir = 1;
  private vx = 0;
  private vy = 0;
  private reached = 0;
  private stars = 0;
  private level = 1;
  private started = false;
  private cometTimer = 0;
  private flyTime = 0;
  private clock = 0;
  private warnRing = 0;
  private made = 0;
  private camY = 0;             // where the camera is heading (it eases there after a catch)
  private frame!: FieldFrame;
  private panels: SidePanels | null = null;

  createGame(): void {
    // the 720 x 1280 sky: the whole screen on a phone, framed between side panels in landscape
    // (frame.ts); the pieces fixed to the field's view (stars, hint, level banner, red flash) are
    // tagged `field` so the field's camera draws them
    this.frame = framePlay(this);
    this.planets = []; this.comets = []; this.pickups = [];
    this.mode = 'orbit'; this.left = null; this.ang = -Math.PI / 2; this.dir = 1; this.vx = 0; this.vy = 0;
    this.reached = 0; this.stars = 0; this.level = 1; this.started = false; this.cometTimer = 4; this.flyTime = 0;
    this.clock = 0; this.warnRing = 0; this.made = 0; this.camY = 0;
    this.cameras.main.setScroll(0, 0);
    makeTextures(this);
    ({ far: this.far, near: this.near } = makeStarfield(this));
    this.far.setData('field', true);
    this.near.setData('field', true);
    this.panels = this.frame.land ? buildPanels(this, this.frame) : null;

    this.addPlanet(360, 900);
    while (this.planets.length < 6) this.addPlanet();
    this.cur = this.planets[0];
    this.cur.visited = true;
    this.rad = this.cur.orbit;

    this.flame = this.add.particles(0, 0, ensurePixel(this), {
      lifespan: 300, frequency: 30, speed: { min: 0, max: 15 }, scale: { start: 2.4, end: 0 },
      alpha: { start: 0.55, end: 0 }, tint: [0xffd23f, 0xff8a1f, 0xffffff], emitting: true,
    }).setDepth(19);
    this.ship = this.add.image(0, 0, 'oh-ship').setScale(0.52).setDepth(20);
    this.placeOnOrbit();

    this.hint = txt(this, 360, 1150, t('hint'), { size: 30, wrap: 640 }).setScrollFactor(0).setDepth(50).setData('field', true);
    this.tweens.add({ targets: this.hint, alpha: 0.4, duration: 650, yoyo: true, repeat: -1 });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.x > this.scale.width - 120 && p.y < 130) return;   // the pause button (screen corner)
      this.launch();
    });
    for (const k of ['SPACE', 'UP', 'W', 'Z']) {
      this.input.keyboard?.on(`keydown-${k}`, (e: KeyboardEvent) => { if (!e.repeat) this.launch(); });
    }
    this.updateHud();
    // desktop: the keys along the bottom, the first time a round starts on this browser
    showKeyHelp(this);
  }

  private updateHud(): void {
    this.hud.setRight(`${t('planets')} ${this.reached}`);
    if (this.panels) panelUpdate(this.panels, this.level, this.reached, this.stars);
  }

  // ---------- planets ----------
  private addPlanet(fx?: number, fy?: number): void {
    const idx = this.made++;
    const prev = this.planets[this.planets.length - 1];
    const p = makePlanet(this, idx, prev, fx, fy);
    const { x, y } = p;
    this.planets.push(p);
    this.drawRing(p);

    // pickups between the previous planet and this one
    if (prev && idx > 1 && rng.chance(0.75)) {
      const n = rng.int(1, 3);
      const mx = (prev.x + x) / 2, my = (prev.y + y) / 2;
      for (let i = 0; i < n; i++) {
        const sx = Phaser.Math.Clamp(mx + rng.int(-140, 140), 50, 670), sy = my + rng.int(-60, 60);
        const img = this.add.image(sx, sy, 'oh-star').setDepth(12);
        this.tweens.add({ targets: img, angle: 360, duration: 3000, repeat: -1 });
        this.tweens.add({ targets: img, scale: 1.2, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.pickups.push({ img, taken: false });
      }
    }
  }

  private drawRing(p: Planet): void {
    paintRing(p, this.clock, p === this.cur);
  }

  // ---------- ship ----------
  private placeOnOrbit(): void {
    const p = this.cur;
    this.ship.setPosition(p.x + Math.cos(this.ang) * this.rad, p.y + Math.sin(this.ang) * this.rad);
    const h = heading(this.ang, this.dir);
    this.ship.rotation = h + Math.PI / 2;      // the sprite points up
    this.flame.setPosition(this.ship.x - Math.cos(h) * 20, this.ship.y - Math.sin(h) * 20);
  }

  private launch(): void {
    if (this.mode !== 'orbit' || this.isOver) return;
    if (!this.started) {
      this.started = true;
      this.tweens.killTweensOf(this.hint);
      this.tweens.add({ targets: this.hint, alpha: 0, duration: 250 });
    }
    const h = heading(this.ang, this.dir);
    const speed = launchSpeed(this.level);
    this.vx = Math.cos(h) * speed;
    this.vy = Math.sin(h) * speed;
    this.left = this.cur;
    this.ship.clearTint();
    this.mode = 'fly';
    this.flyTime = 0;
    this.flame.setConfig({
      lifespan: 380, frequency: 10, speed: { min: 0, max: 30 }, scale: { start: 4, end: 0 },
      alpha: { start: 1, end: 0 }, tint: [0xffd23f, 0xff8a1f, 0xffffff],
    });
    this.sfx('launch', { volume: 0.5 });
    this.tweens.add({ targets: this.ship, scale: 0.62, duration: 80, yoyo: true });
    this.drawRing(this.cur);
  }

  private capture(p: Planet, d: number): void {
    const rx = this.ship.x - p.x, ry = this.ship.y - p.y;
    this.dir = rx * this.vy - ry * this.vx >= 0 ? 1 : -1;
    this.ang = Math.atan2(ry, rx);
    this.rad = d;
    this.cur = p;
    this.mode = 'orbit';
    this.flame.setConfig({
      lifespan: 300, frequency: 30, speed: { min: 0, max: 15 }, scale: { start: 2.4, end: 0 },
      alpha: { start: 0.55, end: 0 }, tint: [0xffd23f, 0xff8a1f, 0xffffff],
    });
    burst(this, this.ship.x, this.ship.y, [p.col, 0xffffff], 18, 240);
    this.tweens.add({ targets: p.body, scale: 1.12, duration: 90, yoyo: true });
    if (!p.visited) {
      p.visited = true;
      const jumped = p.idx - (this.left?.idx ?? 0);
      this.reached++;
      const perfect = Math.abs(d - p.orbit) < 12;
      const pts = 10 * Math.max(1, jumped) + (perfect ? 5 : 0);
      this.addScore(pts, p.x, p.y - p.orbit - 40);
      if (perfect) popup(this, p.x, p.y - p.orbit - 90, t('perfect'), '#5dff7a', 20);
      // the label names the hop: 2 planets on DOUBLE, 3 TRIPLE, more MEGA with the count
      if (this.panels) panelCatch(this.panels, perfect, jumped);
      if (jumped > 1) popup(this, p.x, p.y + p.orbit + 30, jumped === 2 ? t('skip') : jumped === 3 ? t('skip3') : t('skipN', { n: jumped }), '#ff4fa3', 20);
      this.sfxAt('catch', p.x, { volume: 0.55, exact: true, rate: 1 + Math.min(8, this.reached % 9) * 0.04 });
      const lvl = 1 + Math.floor(this.reached / 6);
      if (lvl > this.level) {
        this.level = lvl;
        this.sfx('level', { volume: 0.55, exact: true });
        const b = txt(this, 360, 330, `${t('level')} ${lvl}`, { title: true, size: 44, color: '#ffd23f' }).setScrollFactor(0).setDepth(60).setScale(0.3).setData('field', true);
        this.tweens.add({ targets: b, scale: 1, duration: 350, ease: 'Back.easeOut' });
        this.tweens.add({ targets: b, alpha: 0, delay: 1000, duration: 400, onComplete: () => b.destroy() });
      }
      this.updateHud();
    } else {
      this.sfx('catch', { volume: 0.35, rate: 0.8, exact: true });
    }
    if (p.kind === 'shrink') {
      p.orbit = p.orbit0;
      this.sfx('alarm', { volume: 0.35 });
    }
    // camera brings the new planet down
    this.camY = Math.min(this.camY, p.y - CAM_OFFSET);
    this.tweens.add({ targets: this.cameras.main, scrollY: this.camY, duration: 700, ease: 'Sine.easeInOut' });
    this.drawRing(p);
    if (this.left && this.left !== p) this.drawRing(this.left);
    while (this.made - p.idx < 5) this.addPlanet();
    // forget planets far below the view
    const bottom = this.cameras.main.scrollY + 2200;
    this.planets = this.planets.filter((q) => {
      if (q === p || q === this.left || q.y < bottom) return true;
      q.body.destroy();
      q.ring.destroy();
      return false;
    });
    this.pickups = this.pickups.filter((s) => {
      if (s.taken) return false;
      if (s.img.y < bottom + 400) return true;
      this.tweens.killTweensOf(s.img);
      s.img.destroy();
      return false;
    });
  }

  // ---------- update ----------
  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.clock += dt;
    const cam = this.cameras.main;
    this.far.tilePositionY = cam.scrollY * 0.15;
    this.near.tilePositionY = cam.scrollY * 0.4;
    if (this.panels) scrollSides(this.panels.sides, cam.scrollY);

    for (const p of this.planets) {
      swingPlanet(p, this.clock);
      if (p.kind === 'shrink') this.drawRing(p);
    }
    for (const s of this.pickups) if (!s.taken && s.img.y > cam.scrollY + 1400) s.img.setVisible(false);

    if (this.mode === 'dead') { this.updateComets(dt); return; }

    if (this.mode === 'orbit') {
      const p = this.cur;
      if (p.kind === 'shrink' && this.started) {
        // the orbit closes in a set number of laps (fewer as the levels go up), so the ship always
        // passes every launch direction before it burns up
        const lap = (2 * Math.PI * p.orbit0) / orbitSpeed(this.level);
        const laps = Math.max(1.6, 3.2 - this.level * 0.2);
        p.orbit = Math.max(p.r - 4, p.orbit - ((p.orbit0 - p.r - 6) / (laps * lap)) * dt);
        this.warnRing += dt;
        if (p.orbit < p.r + 30 && Math.floor(this.warnRing * 6) % 2 === 0) this.ship.setTint(0xff6b5a); else this.ship.clearTint();
      }
      this.rad += (p.orbit - this.rad) * Math.min(1, dt * 4);
      const linear = orbitSpeed(this.level);
      this.ang += this.dir * (linear / Math.max(40, this.rad)) * dt;
      this.placeOnOrbit();
      if (this.rad <= p.r + 6) { this.die(t('burned')); return; }
    } else {
      const heading = Math.atan2(this.vy, this.vx);
      this.ship.rotation = heading + Math.PI / 2;
      // small steps, so a slow frame never carries the ship across a capture band
      const n = Math.max(1, Math.ceil((Math.hypot(this.vx, this.vy) * dt) / 10));
      flight: for (let i = 0; i < n; i++) {
        this.flyTime += dt / n;
        this.ship.x += (this.vx * dt) / n;
        this.ship.y += (this.vy * dt) / n;
        for (const p of this.planets) {
          const d = Math.hypot(this.ship.x - p.x, this.ship.y - p.y);
          if (p === this.left && this.flyTime < 0.35) continue;
          if (d < p.orbit + CAPTURE) { this.capture(p, d); break flight; }
        }
      }
      if (this.mode === 'fly') {
        this.flame.setPosition(this.ship.x - Math.cos(heading) * 22, this.ship.y - Math.sin(heading) * 22);
        // drifting away (measured from where the camera is heading: it may still be catching up)
        const sx = this.ship.x;
        const top = this.ship.y - Math.min(cam.scrollY, this.camY), bottom = this.ship.y - Math.max(cam.scrollY, this.camY);
        if (sx < -40 || sx > 760 || bottom > 1320 || top < -160) { this.lost(); return; }
      }
    }

    // pickups
    for (const s of this.pickups) {
      if (s.taken || !s.img.visible) continue;
      if (Phaser.Math.Distance.Between(s.img.x, s.img.y, this.ship.x, this.ship.y) < 40) {
        s.taken = true;
        this.stars++;
        this.addScore(5, s.img.x, s.img.y - 30);
        this.updateHud();
        this.sfxAt('star', s.img.x, { volume: 0.5 });
        burst(this, s.img.x, s.img.y, [0xffd23f, 0xffffff], 16, 260);
        this.tweens.killTweensOf(s.img);
        this.tweens.add({ targets: s.img, scale: 2, alpha: 0, duration: 250, onComplete: () => s.img.destroy() });
      }
    }

    this.updateComets(dt);
  }

  private updateComets(dt: number): void {
    const cam = this.cameras.main;
    if (this.started && this.mode !== 'dead' && this.level >= 2) {
      this.cometTimer -= dt;
      if (this.cometTimer <= 0) {
        this.spawnComet();
        this.cometTimer = Math.max(1.6, 5.5 - this.level * 0.45) * Phaser.Math.FloatBetween(0.8, 1.3);
      }
    }
    for (const c of [...this.comets]) {
      if (c.delay > 0) {
        c.delay -= dt;
        if (c.delay <= 0) {
          if (c.warn) { this.tweens.killTweensOf(c.warn); c.warn.destroy(); c.warn = undefined; }
          c.img.setVisible(true);
          c.trail.start();
        }
        continue;
      }
      c.img.x += c.vx * dt;
      c.img.y += c.vy * dt;
      c.img.angle += dt * 120;
      if (this.mode !== 'dead' && Phaser.Math.Distance.Between(c.img.x, c.img.y, this.ship.x, this.ship.y) < SHIP_HIT + c.img.displayWidth * 0.32) {
        this.die(t('comet'));
      }
      if (c.img.x < -200 || c.img.x > 920 || c.img.y > cam.scrollY + 1500) {
        c.trail.destroy();
        c.img.destroy();
        this.comets.splice(this.comets.indexOf(c), 1);
      }
    }
  }

  private spawnComet(): void {
    const cam = this.cameras.main;
    const fromLeft = rng.chance(0.5);
    // comets threaten the flights, never the orbit the ship is on (it can't dodge there): the whole
    // path, start height plus drift over the crossing, stays clear of that orbit's band
    const path = cometPath(rng.int, cam.scrollY, this.cur.y, this.cur.orbit0, this.level);
    if (!path) return;
    const { y, vy, speed } = path;
    const x = fromLeft ? -80 : 800;
    const img = this.add.image(x, y, rng.pick(['oh-meteor1', 'oh-meteor2'])).setScale(rng.pick([0.6, 0.75])).setDepth(15).setVisible(false);
    const trail = this.add.particles(0, 0, ensurePixel(this), {
      follow: img, lifespan: 500, frequency: 14, speed: { min: 10, max: 40 }, scale: { start: 5, end: 0 },
      alpha: { start: 0.6, end: 0 }, tint: [0xff8a1f, 0xffd23f, 0x9a8f88], emitting: false,
    }).setDepth(14);
    // warning sign at the screen edge
    const warn = this.add.container(fromLeft ? 44 : 676, y).setDepth(60);
    const wg = this.add.graphics();
    wg.fillStyle(0xec3013, 1).fillTriangle(0, -26, 26, 20, -26, 20).lineStyle(3, 0xffffff, 1).strokeTriangle(0, -26, 26, 20, -26, 20);
    warn.add([wg, txt(this, 0, 4, '!', { title: true, size: 20, strokeThickness: 0, shadow: false })]);
    this.tweens.add({ targets: warn, alpha: 0.3, duration: 150, yoyo: true, repeat: -1 });
    this.sfx('warn', { volume: 0.35 });
    this.comets.push({ img, vx: fromLeft ? speed : -speed, vy, trail, warn, delay: 1.1 });
  }

  private die(reason: string): void {
    if (this.mode === 'dead') return;
    this.mode = 'dead';
    const { x, y } = this.ship;
    this.ship.setVisible(false);
    this.flame.stop();
    burst(this, x, y, [0xffd23f, 0xff8a1f, 0xffffff, 0x3b6fe0], 60, 520);
    this.sfxAt('boom', x, { volume: 0.6 });
    shake(this, 0.03, 400);
    this.flashRed();
    popup(this, x, y - 50, reason, '#ec3013', 22);
    this.endGame({ title: reason, delay: 1200 });
  }

  private lost(): void {
    if (this.mode === 'dead') return;
    this.mode = 'dead';
    this.flame.stop();
    this.sfx('lost', { volume: 0.5 });
    // keep drifting and fade out
    this.tweens.add({ targets: this.ship, x: this.ship.x + this.vx * 0.6, y: this.ship.y + this.vy * 0.6, alpha: 0, scale: 0.2, angle: this.ship.angle + 360, duration: 900 });
    shake(this, 0.01, 200);
    this.endGame({ title: t('lost'), delay: 1200 });
  }

  private flashRed(): void {
    const r = this.add.rectangle(0, 0, 720, 1280, 0xec3013, 0.35).setOrigin(0).setScrollFactor(0).setDepth(8000).setData('field', true);
    this.tweens.add({ targets: r, alpha: 0, duration: 320, onComplete: () => r.destroy() });
  }
}
