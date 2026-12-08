import Phaser from 'phaser';
import { ArcadeScene, Controls, burst, shake, popup, t, txt, rng, hudChip, HudChip, HUD_ROW2_Y, HUD_MARGIN, showKeyHelp } from '@core';
import {
  ANIMALS, W, GROUND, TOP, BOTTOM, drawFarm, ensurePlaneAnim, makeTrail, makeAnimal, drawBeam, stepAnimal, stepMissile,
  type Animal, type Missile, type Plane,
} from './field';
import { FieldFrame, fieldFlash as flash, sidePanels } from './frame';
import { animalGrid, paintFarm, paneLayout } from './sides';

/** Width of the beam's energy bar in its HUD chip. */
const BAR_W = 220;

export class PlayScene extends ArcadeScene {
  private controls!: Controls;
  private ufo!: Phaser.GameObjects.Image;
  private beamG!: Phaser.GameObjects.Graphics;
  private barG!: Phaser.GameObjects.Graphics;
  private infoText!: HudChip;
  private trail!: Phaser.GameObjects.Particles.ParticleEmitter;
  private animals: Animal[] = [];
  private missiles: Missile[] = [];
  private planes: Plane[] = [];
  private vx = 0;
  private vy = 0;
  private hp = 3;
  private level = 1;
  private caught = 0;
  private quota = 6;
  private energy = 100;
  private overheated = false;
  private beaming = false;
  private invuln = 0;
  private combo = 0;
  private lastCatch = -10;
  private missileCd = 3;
  private planeCd = 8;
  private spawnCd = 0;
  private beamPhase = 0;
  private dead = false;
  /** Landscape: the field framed in the middle, the HUD and two panes beside it (frame.ts, sides.ts). */
  private frame!: FieldFrame;
  private levelChip: HudChip | null = null;
  private gridIcons: Array<{ img: Phaser.GameObjects.Image; pts: Phaser.GameObjects.Text; lv: number }> = [];

  createGame(): void {
    this.animals = []; this.missiles = []; this.planes = [];
    this.vx = 0; this.vy = 0; this.hp = 3; this.level = 1; this.caught = 0; this.quota = this.quotaFor(1);
    this.energy = 100; this.overheated = false; this.beaming = false; this.invuln = 0;
    this.combo = 0; this.lastCatch = -10; this.missileCd = 3.5; this.planeCd = 9; this.spawnCd = 0;
    this.beamPhase = 0; this.dead = false;
    // the field keeps its 720 × 1280 world in both orientations; landscape frames it (frame.ts)
    this.frame = new FieldFrame(this);
    this.levelChip = null; this.gridIcons = [];

    // the farm at night (field.ts, shared with the menu's attract-mode demo)
    drawFarm(this, 0);
    this.beamG = this.add.graphics().setDepth(5);
    this.barG = this.add.graphics().setData('chipWidth', BAR_W);
    this.ufo = this.add.image(W / 2, 470, 'ufo0').setDepth(20);
    this.trail = makeTrail(this, 8);
    ensurePlaneAnim(this);

    this.controls = new Controls(this, { joystick: true, buttons: ['A'], buttonIcons: { A: 'collect' } });
    // second HUD row: animals caught (the level is the HUD's flag) and the beam's energy;
    // landscape: the level under the score, the animals caught under it, all in the left side
    const land = this.frame.land;
    if (land) {
      this.buildSides();
      this.levelChip = hudChip(this, HUD_MARGIN, HUD_ROW2_Y, { label: t('level'), text: '1', color: '#ffd23f' });
    }
    this.infoText = hudChip(this, HUD_MARGIN, land ? HUD_ROW2_Y + 64 : HUD_ROW2_Y, { label: t('caught'), text: '0/0', color: '#7dffb0', minWidth: 210 });
    hudChip(this, this.scale.width - HUD_MARGIN, HUD_ROW2_Y, { align: 'right', label: t('energy'), items: [this.barG] });
    for (let i = 0; i < 4; i++) this.spawnAnimal(rng.int(80, W - 80));
    this.updateHud();
    this.banner(t('levelUp', { n: 1 }), t('goal', { n: this.quota }));
    // desktop: the keys once along the bottom; landscape: under the right pane
    if (land) {
      const r = paneLayout(this.scale.width, this.scale.height, this.frame.screen).right;
      showKeyHelp(this, { x: r.x + r.w / 2, maxW: r.w, bottom: 40 });
    } else showKeyHelp(this);
  }

  /**
   * Landscape: the farm beside the field; the left pane shows what each animal is worth (the ones
   * not out yet at this level dimmed) and the golden ×3, the right one the saucer emblem.
   */
  private buildSides(): void {
    const { width, height } = this.scale;
    sidePanels(this, 'ufo-sides', this.frame.screen, -1000, paintFarm(this, true));
    const L = animalGrid(paneLayout(width, height, this.frame.screen).left), D = -990;
    txt(this, L.titleX, L.titleY, t('points'), { title: true, size: 30, color: '#fff0b8' }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(D);
    const byPts = [...ANIMALS].sort((a, b) => a.pts - b.pts);
    byPts.forEach((a, i) => {
      const [x, y] = L.cells[i];
      const img = this.add.image(x, y, 'an-' + a.k).setScrollFactor(0).setDepth(D);
      img.setScale(50 / img.width);
      const pts = txt(this, x, y + 42, String(a.pts), { title: true, size: 22, color: '#7dffb0' }).setScrollFactor(0).setDepth(D);
      this.gridIcons.push({ img, pts, lv: a.lv });
    });
    const gx = L.titleX + 30;
    const cow = this.add.image(gx, L.goldY, 'an-cow').setTint(0xffe066).setScrollFactor(0).setDepth(D);
    cow.setScale(44 / cow.width);
    txt(this, gx + 40, L.goldY, t('golden'), { size: 24, color: '#ffe066' }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(D);
  }

  /** Pans by where it happens on the screen (landscape: through the field's frame). */
  sfxAt(key: string, x: number, config?: Parameters<ArcadeScene['sfxAt']>[2]): void {
    super.sfxAt(key, this.frame ? this.frame.screenX(x) : x, config);
  }

  private quotaFor(lv: number): number {
    return 5 + lv * 2;
  }

  private updateHud(): void {
    this.hud.setLives(this.hp);
    if (this.levelChip) this.levelChip.setText(this.level);
    else this.hud.setLevel(this.level);
    for (const g of this.gridIcons) { const on = g.lv <= this.level; g.img.setAlpha(on ? 1 : 0.3); g.pts.setAlpha(on ? 1 : 0.3); }
    this.infoText.setText(`${this.caught}/${this.quota}`);
  }

  /**
   * The level banner over the field; landscape: on the screen at the same spot and at screen size
   * (0.8 of portrait's), so it reads as well as on a phone (the field is shown at 0.5625 there).
   */
  private banner(title: string, sub?: string): void {
    const f = this.frame, k = f.land ? 0.8 : 1;
    const ax = f.screenX(W / 2), ay = f.screenY(560), by = ay + 70 * k;
    const a = txt(this, ax, ay, title, { title: true, size: Math.round(44 * k), color: '#ffd23f' }).setDepth(9100).setScale(0.3);
    const b = sub ? txt(this, ax, by, sub, { size: Math.round(34 * k) }).setDepth(9100).setAlpha(0) : null;
    if (f.land) { a.setScrollFactor(0); b?.setScrollFactor(0); }
    this.tweens.add({ targets: a, scale: 1, duration: 400, ease: 'Back.easeOut' });
    if (b) this.tweens.add({ targets: b, alpha: 1, duration: 300, delay: 200 });
    this.tweens.add({ targets: b ? [a, b] : [a], alpha: 0, delay: 1700, duration: 400, onComplete: () => { a.destroy(); b?.destroy(); } });
  }

  private spawnAnimal(x?: number): void {
    this.animals.push(makeAnimal(this, this.level, 10, x));
  }

  private hurt(): void {
    if (this.invuln > 0 || this.dead) return;
    this.hp--;
    this.invuln = 1.8;
    this.sfxAt('hurt', this.ufo.x, { volume: 0.6 });
    if (this.hp > 0) this.sfxAt('boom', this.ufo.x, { volume: 0.55 });
    shake(this, 0.02, 300);
    flash(this, 0xec3013, 160);
    burst(this, this.ufo.x, this.ufo.y, [0xff4fa3, 0xffd23f, 0xffffff], 30, 380);
    this.boomFx(this.ufo.x, this.ufo.y, 0.7);
    for (const a of this.animals) if (a.mode === 'lift') { a.mode = 'fall'; a.vy = 0; }
    this.updateHud();
    if (this.hp <= 0) {
      this.dead = true;
      this.sfxAt('die', this.ufo.x, { volume: 0.85 });
      this.boomFx(this.ufo.x, this.ufo.y, 1.4);
      burst(this, this.ufo.x, this.ufo.y, [0x6fe0b0, 0xff4fa3, 0xffd23f], 70, 560);
      shake(this, 0.035, 500);
      this.ufo.setVisible(false);
      this.beamG.clear();
      this.endGame({ delay: 1200 });
    } else {
      this.ufo.setTexture('ufo' + (3 - this.hp));
    }
  }

  private boomFx(x: number, y: number, s: number): void {
    const b = this.add.image(x, y, 'boom').setDepth(40).setScale(0.2 * s).setAngle(rng.int(0, 360));
    this.tweens.add({ targets: b, scale: s, alpha: 0, angle: b.angle + 60, duration: 420, ease: 'Cubic.easeOut', onComplete: () => b.destroy() });
  }

  private abduct(a: Animal): void {
    a.mode = 'gone';
    const since = this.elapsed - this.lastCatch;
    this.combo = since < 2.5 ? Math.min(5, this.combo + 1) : 1;
    this.lastCatch = this.elapsed;
    const pts = (a.golden ? a.kind.pts * 3 : a.kind.pts) * this.combo;
    this.addScore(pts, this.ufo.x, this.ufo.y - 70);
    if (this.combo > 1) {
      popup(this, this.ufo.x + 90, this.ufo.y - 20, `x${this.combo}`, '#ff4fa3', 30);
      this.sfxAt('combo', this.ufo.x, { volume: 0.5, rate: 1 + (this.combo - 2) * 0.08, exact: true });
    } else this.sfxAt(a.golden ? 'golden' : 'grab', this.ufo.x, { volume: a.golden ? 0.55 : 0.45 });
    if (a.golden) { this.energy = 100; this.overheated = false; flash(this, 0xffe066, 120); }
    burst(this, this.ufo.x, this.ufo.y + 20, [0x7dffb0, 0xffffff], 18, 240);
    this.tweens.add({ targets: a.img, scale: 0, y: this.ufo.y, x: this.ufo.x, angle: 360, duration: 220, onComplete: () => a.img.destroy() });
    this.tweens.add({ targets: this.ufo, scaleX: 1.12, scaleY: 0.9, duration: 90, yoyo: true });
    this.caught++;
    if (this.caught >= this.quota) this.levelUp();
    this.updateHud();
  }

  private levelUp(): void {
    this.addScore(this.level * 100, W / 2, 700);
    this.level++;
    this.caught = 0;
    this.quota = this.quotaFor(this.level);
    this.sfx('level', { volume: 0.55, exact: true });
    flash(this, 0x7dffb0, 200);
    // clear the sky of hazards for a short breather
    for (const m of this.missiles) { burst(this, m.img.x, m.img.y, [0xffd23f, 0xaaaaaa], 10, 200); m.img.destroy(); }
    this.missiles = [];
    this.missileCd = 2.5; this.planeCd = Math.max(this.planeCd, 4);
    let sub = t('goal', { n: this.quota });
    if (this.hp < 3) {
      this.hp++;
      this.ufo.setTexture('ufo' + (3 - this.hp));
      sub = t('repaired');
    }
    this.banner(t('levelUp', { n: this.level }), sub);
  }

  private launchMissile(): void {
    const x = Phaser.Math.Clamp(this.ufo.x + rng.int(-260, 260), 40, W - 40);
    const warn = this.add.image(x, GROUND - 30, 'warn').setDepth(30);
    this.sfxAt('warn', x, { volume: 0.35 });
    this.tweens.add({ targets: warn, alpha: 0.2, duration: 120, yoyo: true, repeat: 3 });
    this.time.delayedCall(950, () => {
      warn.destroy();
      if (this.isOver) return;
      const img = this.add.image(x, GROUND, 'missile').setDepth(25).setScale(1.4);
      const speed = 330 + this.level * 22;
      this.missiles.push({ img, vx: 0, vy: -speed, life: 5 });
      const fx = this.add.image(x, GROUND + 6, 'gburst').setOrigin(0.5, 1).setDepth(9).setScale(0.4).setTint(0xffaa55);
      this.tweens.add({ targets: fx, scale: 0.8, alpha: 0, duration: 450, onComplete: () => fx.destroy() });
      this.sfxAt('launch', x, { volume: 0.4 });
      burst(this, x, GROUND, [0xffaa55, 0xaaaaaa], 12, 180);
    });
  }

  private launchPlane(): void {
    const y = Phaser.Math.Clamp(this.ufo.y + rng.int(-110, 110), TOP, BOTTOM);
    const fromLeft = rng.chance(0.5);
    const arrow = this.add.image(fromLeft ? 34 : W - 34, y, 'arrow').setDepth(30).setFlipX(!fromLeft);
    this.sfxAt('warnplane', fromLeft ? 0 : W, { volume: 0.4 });
    this.tweens.add({ targets: arrow, alpha: 0.2, duration: 140, yoyo: true, repeat: 4 });
    this.time.delayedCall(1250, () => {
      arrow.destroy();
      if (this.isOver) return;
      const img = this.add.sprite(fromLeft ? -80 : W + 80, y, 'plane1').setDepth(26).setScale(1.25).setFlipX(!fromLeft);
      img.play('plane-fly');
      const speed = 520 + this.level * 35;
      this.planes.push({ img, vx: fromLeft ? speed : -speed });
      this.sfxAt('jet', fromLeft ? 0 : W, { volume: 0.35 });
    });
  }

  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.invuln = Math.max(0, this.invuln - dt);
    if (this.dead) return;
    const c = this.controls;

    // --- beam / energy
    const wantBeam = c.a;
    if (this.overheated && this.energy >= 30) { this.overheated = false; this.sfx('ready', { volume: 0.35 }); }
    const canBeam = wantBeam && !this.overheated;
    if (canBeam && !this.beaming) this.sfxAt('beam', this.ufo.x, { volume: 0.3 });
    this.beaming = canBeam;
    if (this.beaming) {
      this.energy -= (15 + this.level) * dt;
      if (this.energy <= 0) {
        this.energy = 0; this.overheated = true; this.beaming = false;
        popup(this, this.ufo.x, this.ufo.y - 80, t('overheat'), '#ec3013', 24);
        this.sfxAt('overheat', this.ufo.x, { volume: 0.45 });
      }
    } else this.energy = Math.min(100, this.energy + 22 * dt);

    // --- movement (slower while beaming)
    const sp = this.beaming ? 250 : 470;
    this.vx = Phaser.Math.Linear(this.vx, c.axisX * sp, Math.min(1, dt * 8));
    this.vy = Phaser.Math.Linear(this.vy, c.axisY * sp * 0.8, Math.min(1, dt * 8));
    this.ufo.x = Phaser.Math.Clamp(this.ufo.x + this.vx * dt, 70, W - 70);
    this.ufo.y = Phaser.Math.Clamp(this.ufo.y + this.vy * dt, TOP, BOTTOM);
    this.ufo.setAngle(this.vx / 30);
    const bob = Math.sin(this.elapsed * 3) * 4;
    const ux = this.ufo.x, uy = this.ufo.y + bob;
    this.ufo.setAlpha(this.invuln > 0 ? (Math.floor(this.elapsed * 14) % 2 ? 0.35 : 1) : 1);

    // --- beam drawing
    this.beamPhase = (this.beamPhase + dt * 2.2) % 1;
    const g = this.beamG;
    g.clear();
    if (this.beaming) drawBeam(g, ux, uy, this.beamPhase);

    // --- energy bar
    const bg = this.barG;
    bg.clear();
    const x0 = -BAR_W / 2, h = 18;
    bg.fillStyle(0x000000, 0.35).fillRoundedRect(x0, -h / 2, BAR_W, h, h / 2);
    const col = this.overheated ? (Math.floor(this.elapsed * 8) % 2 ? 0xec3013 : 0x661111) : this.energy < 30 ? 0xffd23f : 0x7dffb0;
    const fw = BAR_W * (this.energy / 100);
    if (fw > 1) bg.fillStyle(col, 1).fillRoundedRect(x0, -h / 2, Math.max(h, fw), h, h / 2);

    // --- animals
    const target = Math.min(4 + this.level, 9);
    this.spawnCd -= dt;
    const alive = this.animals.filter((a) => a.mode !== 'gone').length;
    if (alive < target && this.spawnCd <= 0) { this.spawnAnimal(); this.spawnCd = rng.int(6, 14) / 10; }
    for (const a of this.animals) {
      if (a.mode === 'gone') continue;
      const ev = stepAnimal(a, dt, ux, uy, this.beaming, this.elapsed);
      if (ev === 'abduct') this.abduct(a);
      else if (ev === 'bonk') {
        const img = a.img;
        this.sfxAt('bonk', img.x, { volume: 0.5 });
        burst(this, img.x, GROUND, [0x8b5a2b, 0x6fbf3f], 10, 160);
        this.tweens.add({ targets: img, scaleY: img.scaleY * 0.7, duration: 80, yoyo: true });
      }
    }
    this.animals = this.animals.filter((a) => a.mode !== 'gone' || a.img.active);
    if (this.animals.length > 40) this.animals = this.animals.filter((a) => a.mode !== 'gone');

    // --- hazards
    this.missileCd -= dt;
    if (this.missileCd <= 0) {
      this.launchMissile();
      if (this.level >= 4 && rng.chance(0.3)) this.time.delayedCall(350, () => !this.isOver && this.launchMissile());
      this.missileCd = Math.max(0.9, 3.4 - this.level * 0.32) * (rng.int(70, 130) / 100);
    }
    if (this.level >= 2) {
      this.planeCd -= dt;
      if (this.planeCd <= 0) { this.launchPlane(); this.planeCd = Math.max(2.2, 8 - this.level * 0.7) * (rng.int(75, 125) / 100); }
    }
    const turn = 0.9 + this.level * 0.18;
    for (const m of this.missiles) {
      const ang = stepMissile(m, dt, ux, uy, turn);
      this.trail.emitParticleAt(m.img.x - Math.cos(ang) * 30, m.img.y - Math.sin(ang) * 30, 1);
      if (Phaser.Math.Distance.Between(m.img.x, m.img.y, ux, uy) < 52) {
        m.life = -1;
        this.boomFx(m.img.x, m.img.y, 0.6);
        this.hurt();
      }
      if (m.life <= 0 || m.img.y < -60) {
        if (m.img.y > 0) { burst(this, m.img.x, m.img.y, [0xffd23f, 0xec3013], 14, 220); this.sfxAt('fizzle', m.img.x, { volume: 0.25 }); }
        m.img.destroy();
      }
    }
    this.missiles = this.missiles.filter((m) => m.img.active);
    for (const p of this.planes) {
      p.img.x += p.vx * dt;
      p.img.y += Math.sin(this.elapsed * 4 + p.img.x * 0.01) * 20 * dt;
      if (Math.random() < 0.5) this.trail.emitParticleAt(p.img.x - Math.sign(p.vx) * 60, p.img.y + 10, 1);
      if (Math.abs(p.img.x - ux) < 95 && Math.abs(p.img.y - uy) < 55) {
        this.boomFx(p.img.x, p.img.y, 0.8);
        burst(this, p.img.x, p.img.y, [0xec3013, 0xffd23f, 0x333333], 26, 360);
        p.img.destroy();
        this.hurt();
        continue;
      }
      if (p.img.x < -160 || p.img.x > W + 160) p.img.destroy();
    }
    this.planes = this.planes.filter((p) => p.img.active);
  }
}
