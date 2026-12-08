import Phaser from 'phaser';
import { ArcadeScene, Controls, burst, shake, popup, txt, t, rng, isEasy, hudChip, showKeyHelp, HUD_MARGIN, HUD_ROW2_Y, type HudChip } from '@core';
import {
  GROUND_Y, BASE_X, buildWorld, firingBase, shotSpeed, drawTrails, stepBlast, newBlast,
  type Site, type Missile, type Interceptor, type Blast,
} from './field';
import { FW, FH, FieldFrame, fieldFlash, sidePanels } from './frame';
import { paintSides, panelLayout } from './sides';

/**
 * Normal and Easy (practice). Easy: 14 interceptors per base instead of 10, bigger blasts, enemy
 * missiles 30% slower, a ramp at half speed, a spare city waiting from the start and a bonus city
 * every 6000 points instead of 10000. `ramp` scales how fast the waves get harder: wave w plays
 * like wave 1 + (w - 1) * ramp.
 */
const TUNING = {
  normal: { ammo: 10, blast: 78, speed: 1, ramp: 1, bonusEvery: 10000, spareCities: 0 },
  easy: { ammo: 14, blast: 92, speed: 0.7, ramp: 0.5, bonusEvery: 6000, spareCities: 1 },
};
/** A base's interceptor count, in a HUD chip under it. */
const AMMO_Y = GROUND_Y + 40;

export class PlayScene extends ArcadeScene {
  private controls!: Controls;
  private gfx!: Phaser.GameObjects.Graphics;
  private cross!: Phaser.GameObjects.Image;
  private sites: Site[] = [];
  private ammoChips = new Map<Site, HudChip>();
  private missiles: Missile[] = [];
  private shots: Interceptor[] = [];
  private blasts: Blast[] = [];
  private wave = 0;
  private toSpawn = 0;
  private spawnCd = 0;
  private tallying = false;
  private nextBonus = 10000;
  private bonusCities = 0;
  /** Landscape: the field framed in the middle, the HUD and the console panels beside it (frame.ts). */
  private frame!: FieldFrame;
  private waveChip: HudChip | null = null;
  private cityLamps: Phaser.GameObjects.Image[] = [];
  tune = TUNING.normal;

  createGame(): void {
    // the field keeps its 720 × 1280 world in both orientations; landscape frames it (frame.ts)
    this.frame = new FieldFrame(this);
    this.waveChip = null; this.cityLamps = [];
    this.sites = []; this.missiles = []; this.shots = []; this.blasts = [];
    this.wave = 0; this.toSpawn = 0; this.spawnCd = 0; this.tallying = false;
    this.tune = isEasy() ? TUNING.easy : TUNING.normal;
    this.nextBonus = this.tune.bonusEvery; this.bonusCities = this.tune.spareCities;

    // the night sky, the ground, the three bases and six cities (field.ts, shared with the menu's
    // attract-mode demo); each base's interceptors in a chip under it
    this.sites = buildWorld(this, 0, this.tune.ammo);
    this.ammoChips = new Map();
    for (const s of this.sites) if (s.kind === 'base') {
      // screen-fixed chips: in landscape under the base's place on the framed field
      const fx = this.frame.screenX(s.x), fy = this.frame.screen.y + AMMO_Y * this.frame.zoom;
      this.ammoChips.set(s, hudChip(this, fx, fy, { align: 'center', text: String(s.ammo), color: '#3ee6ff', minWidth: 64, depth: 20 }));
    }

    this.gfx = this.add.graphics().setDepth(6);
    this.cross = this.add.image(FW / 2, FH * 0.45, 'crosshair').setDepth(50).setAlpha(0.9);
    this.controls = new Controls(this);
    // the pointer in field units (landscape: through the frame); the side panels are not the sky
    const aim = (p: Phaser.Input.Pointer): { x: number; y: number } | null => {
      const f = this.frame.toField(p);
      return f.x < 0 || f.x > FW ? null : f;
    };
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const f = aim(p);
      if (f) this.cross.setPosition(f.x, Math.min(f.y, GROUND_Y - 90));
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.x > this.scale.width - 130 && p.y < 130) return;   // pause button area (screen px)
      const f = aim(p);
      if (!f) return;
      this.cross.setPosition(f.x, Math.min(f.y, GROUND_Y - 90));
      this.launch(f.x, f.y);
    });
    if (this.frame.land) this.buildSides();
    this.nextWave();
    const rp = this.frame.rightPanel;
    showKeyHelp(this, this.frame.land ? { x: rp.x + rp.w / 2, maxW: rp.w - 48, bottom: 30 } : {});
  }

  /**
   * Landscape: the command console beside the field (sides.ts), the wave chip under the score, the
   * six city lamps (lit while the city stands) and the points table: a warhead 25, an interceptor
   * left at the wave's end 5, a city standing 100 (all times the multiplier), and the bonus city.
   */
  private buildSides(): void {
    const { width, height } = this.scale;
    sidePanels(this, 'cd-sides', this.frame.screen, -1000, (c, w, h, f) => paintSides(c, w, h, f, true));
    this.waveChip = hudChip(this, HUD_MARGIN, HUD_ROW2_Y, { label: t('wave'), text: '1' });
    const L = panelLayout(width, height, this.frame.screen);
    const fix = <T extends Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(o: T): T => { o.setScrollFactor(0); o.setDepth(-990); return o; };
    fix(txt(this, (L.cities.xs[0] + L.cities.xs[5]) / 2, L.cities.caption, t('cities'), { title: true, size: 16, color: '#ffb21f' }));
    this.cityLamps = L.cities.xs.map((x) => fix(this.add.image(x, L.cities.y, 'city').setScale(0.62)));
    const rows: [string, number, number, string][] = [['warhead', 0.6, 90, '25'], ['marker', 0.8, 0, '5'], ['city', 0.9, 0, '100']];
    rows.forEach(([key, sc, ang, pts], i) => {
      const y = L.table.rows[i];
      fix(this.add.image(L.table.iconX, y, key).setScale(sc).setAngle(ang));
      fix(txt(this, L.table.textX, y, pts, { title: true, size: 22, color: '#ffd23f' }).setOrigin(0, 0.5));
    });
    const b = L.table.bonus;
    fix(txt(this, b.x, b.caption, t('bonusCity'), { title: true, size: 14, color: '#ff4fa3' }));
    fix(txt(this, b.x, b.value, String(this.tune.bonusEvery), { title: true, size: 22, color: '#ffd23f' }));
  }

  /** Pans by where it happens on the screen (landscape: through the field's frame). */
  sfxAt(key: string, x: number, config?: Parameters<ArcadeScene['sfxAt']>[2]): void {
    super.sfxAt(key, this.frame ? this.frame.screenX(x) : x, config);
  }

  private get mult(): number { return Math.min(6, 1 + Math.floor((this.wave - 1) / 2)); }

  /** How hard the current wave plays (equals the wave number in Normal). */
  private lvl(): number {
    return 1 + (this.wave - 1) * this.tune.ramp;
  }

  private cityCount(): number { return this.sites.filter((s) => s.kind === 'city' && s.alive).length; }

  private updateHud(): void {
    if (this.waveChip) this.waveChip.setText(this.wave);
    else this.hud.setCenter(`${t('wave')} ${this.wave}`);
    this.hud.setRight(`x${this.mult}`);
    // landscape: a lamp per city, its skyline while it stands, its ruin once hit
    const cities = this.sites.filter((s) => s.kind === 'city');
    this.cityLamps.forEach((img, i) => {
      const up = cities[i]?.alive ?? false;
      img.setTexture(up ? 'city' : 'ruin').setAlpha(up ? 1 : 0.7);
    });
  }

  private banner(s: string, color: string, y = 0.4, hold = 1300): void {
    const b = txt(this, FW / 2, FH * y, s, { title: true, size: 36, color, wrap: FW - 60 }).setDepth(7000).setScale(0.3);
    this.tweens.add({ targets: b, scale: 1, duration: 350, ease: 'Back.easeOut' });
    this.tweens.add({ targets: b, alpha: 0, delay: hold, duration: 400, onComplete: () => b.destroy() });
  }

  private refreshAmmo(): void {
    for (const s of this.sites) if (s.kind === 'base') {
      const txtv = !s.alive || s.ammo === 0 ? t('out') : s.ammo <= 3 ? t('low') : String(s.ammo);
      this.ammoChips.get(s)?.setText(txtv).setTextColor(!s.alive || s.ammo === 0 ? '#ec3013' : s.ammo <= 3 ? '#ffd23f' : '#3ee6ff');
    }
  }

  private nextWave(): void {
    this.wave++;
    this.tallying = false;
    for (const s of this.sites) if (s.kind === 'base') {
      s.alive = true; s.ammo = this.tune.ammo;
      s.img.setVisible(true); s.gun!.setVisible(true);
    }
    this.refreshAmmo();
    this.updateHud();
    this.toSpawn = Math.min(34, 8 + Math.round(this.lvl() * 3));
    this.spawnCd = 1.6;
    this.banner(`${t('wave')} ${this.wave}`, '#ffd23f');
    if (this.mult > 1) popup(this, FW / 2, FH * 0.47, `x${this.mult}`, '#ff4fa3', 30);
    this.sfx('wave', { volume: 0.35 });
  }

  // ---------- player ----------
  private launch(tx: number, ty: number): void {
    if (this.tallying || this.isOver) return;
    ty = Math.min(ty, GROUND_Y - 90);
    const b = firingBase(this.sites, tx);
    if (!b) { this.sfxAt('empty', tx, { volume: 0.5 }); return; }
    b.ammo--;
    this.refreshAmmo();
    const x0 = b.x, y0 = GROUND_Y - 80;
    const a = Math.atan2(ty - y0, tx - x0);
    const speed = shotSpeed(b);
    b.gun!.setRotation(a + Math.PI / 2);
    const marker = this.add.image(tx, ty, 'marker').setScale(0.5).setDepth(7);
    this.tweens.add({ targets: marker, angle: 180, duration: 600, repeat: -1 });
    this.shots.push({ x0, y0, x: x0, y: y0, tx, ty, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, marker });
    this.sfxAt('launch', x0, { volume: 0.3 });
  }

  private blast(x: number, y: number, player: boolean, max = this.tune.blast, chain = 0): void {
    this.blasts.push(newBlast(x, y, player, max, chain));
    burst(this, x, y, player ? [0xffffff, 0xffd23f, 0x3ee6ff] : [0xec3013, 0xff7b00, 0xffd23f], player ? 14 : 22, 220);
    if (player) this.sfxAt(rng.pick(['boom1', 'boom2', 'boom3']), x, { volume: 0.45 });
    else this.sfxAt('impact', x, { volume: 0.55 });
  }

  // ---------- enemies ----------
  private pickTarget(): Site {
    const alive = this.sites.filter((s) => s.alive);
    const pool = alive.length ? alive : this.sites;
    // cities are the main target, bases get shelled too
    const cities = pool.filter((s) => s.kind === 'city');
    return cities.length && rng.chance(0.72) ? rng.pick(cities) : rng.pick(pool);
  }

  private spawnMissile(x0?: number, y0?: number, target?: Site): void {
    const tgt = target ?? this.pickTarget();
    const sx = x0 ?? rng.int(20, FW - 20), sy = y0 ?? 60;
    const tx = tgt.x + rng.int(-10, 10), ty = GROUND_Y - 10;
    const speed = Math.min(240, 66 + this.lvl() * 13) * (0.85 + Math.random() * 0.3) * this.tune.speed;
    const a = Math.atan2(ty - sy, tx - sx);
    const canSplit = x0 === undefined && this.lvl() >= 3 && rng.chance(Math.min(0.35, 0.08 + this.lvl() * 0.03));
    const head = this.add.image(sx, sy, 'warhead').setScale(0.35).setDepth(8);
    this.missiles.push({ x0: sx, y0: sy, x: sx, y: sy, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, ty, target: tgt, splitAt: canSplit ? rng.int(300, 650) : Infinity, head });
  }

  private removeMissile(i: number): void {
    this.missiles[i].head.destroy();
    this.missiles.splice(i, 1);
  }

  private impact(m: Missile): void {
    const s = m.target;
    this.blast(m.x, GROUND_Y - 14, false, 46);
    shake(this, 0.012, 200);
    if (!s.alive) return;
    s.alive = false;
    const left = this.cityCount();
    this.sfxAt(left === 0 ? 'fallen' : 'ruin', s.x, { volume: left === 0 ? 0.9 : 0.75 });
    if (left === 1 && s.kind === 'city') this.sfx('low', { volume: 0.45, delay: 0.6 });
    fieldFlash(this, 0xec3013, 140);
    burst(this, s.x, GROUND_Y - 24, [0xec3013, 0xffd23f, 0x5d8af0, 0x888888], 40, 360);
    if (s.kind === 'city') s.img.setTexture('ruin');
    else { s.ammo = 0; s.img.setVisible(false); s.gun!.setVisible(false); this.refreshAmmo(); }
    if (s.kind === 'city' && this.cityLamps.length) this.updateHud();
    if (this.cityCount() === 0) {
      for (const c of this.sites) if (c.kind === 'city') burst(this, c.x, GROUND_Y - 20, [0xec3013, 0xffd23f], 20, 300);
      shake(this, 0.03, 600);
      this.endGame({ title: t('fallen'), delay: 1500 });
    }
  }

  // ---------- wave end ----------
  private tally(): void {
    this.tallying = true;
    const ammo = this.sites.filter((s) => s.kind === 'base').reduce((n, s) => n + s.ammo, 0);
    const cities = this.sites.filter((s) => s.kind === 'city' && s.alive);
    this.banner(t('levelClear'), '#5dff7a', 0.3, 2400);
    this.sfx('clear', { volume: 0.65, exact: true });
    let delay = 600;
    for (const s of this.sites) if (s.kind === 'base' && s.ammo > 0) {
      for (let k = 0; k < s.ammo; k++) {
        this.time.delayedCall(delay, () => { this.addScore(5 * this.mult); this.sfx('tally', { volume: 0.25 }); });
        delay += 45;
      }
      const base = s;
      this.time.delayedCall(delay, () => { base.ammo = 0; this.refreshAmmo(); });
    }
    for (const c of cities) {
      delay += 200;
      this.time.delayedCall(delay, () => {
        this.addScore(100 * this.mult, c.x, GROUND_Y - 70);
        this.tweens.add({ targets: c.img, scaleY: 1.2, duration: 120, yoyo: true });
        this.sfxAt('tallyCity', c.x, { volume: 0.45 });
      });
    }
    popup(this, FW / 2, FH * 0.38, `${t('ammo')} ${ammo}  ${t('cities')} ${cities.length}`, '#3ee6ff', 22);
    this.time.delayedCall(delay + 500, () => {
      if (this.isOver) return;
      // bonus cities rebuild a ruin
      while (this.score >= this.nextBonus) { this.nextBonus += this.tune.bonusEvery; this.bonusCities++; }
      const ruin = this.sites.find((s) => s.kind === 'city' && !s.alive);
      if (this.bonusCities > 0 && ruin) {
        this.bonusCities--;
        ruin.alive = true; ruin.img.setTexture('city').setScale(0);
        this.tweens.add({ targets: ruin.img, scale: 1, duration: 400, ease: 'Back.easeOut' });
        if (this.cityLamps.length) this.updateHud();
        this.banner(t('bonusCity'), '#ff4fa3', 0.5);
        this.sfx('bonus', { volume: 0.7 });
      }
    });
    this.time.delayedCall(delay + 1800, () => { if (!this.isOver) this.nextWave(); });
  }

  // ---------- loop ----------
  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    const c = this.controls;

    // keyboard crosshair
    if (c.axisX || c.axisY) {
      this.cross.x = Phaser.Math.Clamp(this.cross.x + c.axisX * 720 * dt, 10, FW - 10);
      this.cross.y = Phaser.Math.Clamp(this.cross.y + c.axisY * 720 * dt, 80, GROUND_Y - 90);
    }
    if (c.justA() || c.justB()) this.launch(this.cross.x, this.cross.y);
    this.cross.setScale(1 + Math.sin(this.elapsed * 8) * 0.06);

    // spawn this wave's missiles in small salvos
    if (this.toSpawn > 0 && !this.tallying) {
      this.spawnCd -= dt;
      if (this.spawnCd <= 0) {
        const salvo = Math.min(this.toSpawn, rng.int(1, Math.min(4, 1 + Math.floor(this.lvl() / 2))));
        for (let i = 0; i < salvo; i++) this.spawnMissile();
        this.toSpawn -= salvo;
        this.spawnCd = Math.max(0.9, 3.2 - this.lvl() * 0.18) * (0.6 + Math.random() * 0.6);
      }
    }

    // interceptors
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      s.x += s.vx * dt; s.y += s.vy * dt;
      if ((s.vy < 0 && s.y <= s.ty) || (s.vy >= 0 && s.y >= s.ty) || Phaser.Math.Distance.Between(s.x, s.y, s.tx, s.ty) < 12) {
        s.marker.destroy();
        this.shots.splice(i, 1);
        this.blast(s.tx, s.ty, true);
      }
    }

    // enemy missiles
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      m.x += m.vx * dt; m.y += m.vy * dt;
      m.head.setPosition(m.x, m.y).angle += 300 * dt;
      if (m.y >= m.splitAt) {
        m.splitAt = Infinity;
        this.sfxAt('split', m.x, { volume: 0.3 });
        for (let k = 0; k < 2; k++) this.spawnMissile(m.x, m.y);
      }
      if (m.y >= m.ty) { this.impact(m); this.removeMissile(i); }
    }

    // blasts: grow, hold, fade; anything inside dies (chain reactions!)
    for (let i = this.blasts.length - 1; i >= 0; i--) {
      const b = this.blasts[i];
      const live = stepBlast(b, dt);
      if (b.player && b.r > 6) {
        for (let j = this.missiles.length - 1; j >= 0; j--) {
          const m = this.missiles[j];
          if (Phaser.Math.Distance.Between(b.x, b.y, m.x, m.y) > b.r) continue;
          b.kills++;
          const pts = 25 * this.mult * (1 + b.chain);
          this.addScore(pts, m.x, m.y - 20);
          this.sfxAt('pop', m.x, { volume: 0.35 });
          const mx = m.x, my = m.y;
          this.removeMissile(j);
          this.blast(mx, my, true, 44, b.chain + 1);
          if (b.kills === 3) { popup(this, b.x, b.y - 60, `${t('combo')}!`, '#ff4fa3', 24); this.sfx('combo', { volume: 0.55 }); }
        }
      }
      if (!live) this.blasts.splice(i, 1);
    }

    this.draw();

    // wave over?
    if (!this.tallying && !this.isOver && this.toSpawn === 0 && !this.missiles.length && !this.shots.length && !this.blasts.length) this.tally();
  }

  private draw(): void {
    drawTrails(this.gfx, this.missiles, this.shots, this.blasts, this.elapsed);
  }
}
