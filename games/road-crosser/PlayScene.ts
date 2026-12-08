import Phaser from 'phaser';
import { ArcadeScene, Controls, burst, shake, popup, loc, t, txt, rng, StickDir, showKeyHelp, hudChip, HUD_MARGIN, HUD_ROW2_Y, type Dir4, type HudChip } from '@core';
import { W, COL, ROW, TOP, HOME_ROW, START, BAYS, rowY, colX, makeRoadTextures, drawField, Traffic, type Lane, type Obj } from './road';
import { FieldFrame, fieldFlash as flash, sidePanels } from './frame';
import { homesLayout, paintRoadside, slabLayout } from './sides';

type Dir = { x: number; y: number };
const STICK_DIR: Record<Dir4, Dir> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

export class PlayScene extends ArcadeScene {
  private traffic!: Traffic;
  private frog!: Phaser.GameObjects.Image;
  private fx = 0;
  private fr = START;
  private hopping = false;
  private alive = true;
  private lives = 3;
  private level = 1;
  private homes: boolean[] = [];
  private homeImgs: Phaser.GameObjects.Image[] = [];
  private chick: Phaser.GameObjects.Image | null = null;
  private chickBay = -1;
  private chickT = 0;
  private furthest = START;
  private timeLeft = 0;
  private timeMax = 40;
  private timerBar!: Phaser.GameObjects.Rectangle;
  private water!: Phaser.GameObjects.TileSprite;
  private controls!: Controls;
  private stick!: StickDir;
  private queued: Dir | null = null;
  private lastTick = 0;
  /** Landscape: the field framed in the middle, the HUD, the homes slab and the emblem beside it (frame.ts, sides.ts). */
  private frame!: FieldFrame;
  private levelChip: HudChip | null = null;
  private slabFrogs: Phaser.GameObjects.Image[] = [];

  createGame(): void {
    this.homes = [false, false, false, false, false]; this.homeImgs = [];
    this.lives = 3; this.level = 1; this.alive = true; this.hopping = false; this.chick = null; this.chickBay = -1; this.chickT = 6;
    this.queued = null; this.lastTick = 0;
    // the field keeps its 720 × 1280 world in both orientations; landscape frames it (frame.ts)
    this.frame = new FieldFrame(this);
    this.levelChip = null; this.slabFrogs = [];
    if (this.frame.land) this.buildSides();
    makeRoadTextures(this);
    this.drawBoard();
    this.traffic = new Traffic(this);
    this.frog = this.add.image(0, 0, 'frog').setScale(0.42).setDepth(20);
    this.bindInput();
    this.traffic.setup(this.level, true);
    this.respawn();
    this.updateHud();
    // desktop: the keys once along the bottom; landscape: under the emblem on the right
    if (this.frame.land) {
      const r = slabLayout(this.scale.width, this.scale.height, this.frame.screen).right;
      showKeyHelp(this, { x: r.x + r.w / 2, maxW: r.w, bottom: 40 });
    } else showKeyHelp(this);
  }

  /**
   * Landscape: the roadside beside the field, the level chip under the score, the five homes on
   * the left slab (a frog on each one reached) and the chick's bonus under them.
   */
  private buildSides(): void {
    const { width, height } = this.scale;
    sidePanels(this, 'rc-sides', this.frame.screen, -1000, paintRoadside(true));
    this.levelChip = hudChip(this, HUD_MARGIN, HUD_ROW2_Y, { label: t('level'), text: '1' });
    const S = slabLayout(width, height, this.frame.screen), L = homesLayout(S.left), D = -990;
    txt(this, S.left.x + S.left.w / 2, L.titleY, t('homes'), { title: true, size: 18, color: '#ffd23f' }).setScrollFactor(0).setDepth(D);
    this.slabFrogs = L.homes.map(([x, y]) => this.add.image(x, y, 'frog').setScale(0.3).setScrollFactor(0).setDepth(D).setVisible(false));
    const cx = S.left.x + S.left.w / 2;
    this.add.image(cx - 70, L.chickY, 'chick').setScale(0.3).setScrollFactor(0).setDepth(D);
    txt(this, cx - 36, L.chickY, '+200', { title: true, size: 20, color: '#ffffff' }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(D);
  }

  /** Pans by where it happens on the screen (landscape: through the field's frame). */
  sfxAt(key: string, x: number, config?: Parameters<ArcadeScene['sfxAt']>[2]): void {
    super.sfxAt(key, this.frame ? this.frame.screenX(x) : x, config);
  }

  /** The level's lanes (road.ts). */
  get lanes(): Lane[] {
    return this.traffic.lanes;
  }

  placeObj(l: Lane, o: Obj): void {
    this.traffic.placeObj(l, o);
  }

  // ---------- art ----------

  private drawBoard(): void {
    // the field (road.ts): grass, road, river, the hedge and its homes
    const f = drawField(this);
    this.water = f.water;
    this.homeImgs = f.homeImgs;
    // timer bar
    this.add.rectangle(20, TOP + 13 * ROW + 16, W - 40, 16, 0x000000, 0.5).setOrigin(0, 0.5).setDepth(30);
    this.timerBar = this.add.rectangle(22, TOP + 13 * ROW + 16, W - 44, 12, 0x5dff7a).setOrigin(0, 0.5).setDepth(31);
  }

  private bindInput(): void {
    const kb = this.input.keyboard;
    const map: Record<string, Dir> = {
      UP: { x: 0, y: -1 }, DOWN: { x: 0, y: 1 }, LEFT: { x: -1, y: 0 }, RIGHT: { x: 1, y: 0 },
      W: { x: 0, y: -1 }, S: { x: 0, y: 1 }, A: { x: -1, y: 0 }, D: { x: 1, y: 0 }, SPACE: { x: 0, y: -1 },
    };
    for (const [k, d] of Object.entries(map)) kb?.on(`keydown-${k}`, () => this.tryHop(d));
    // touch: the standard floating stick, anywhere on the screen. A push hops one cell and
    // holding it keeps hopping at a steady pace (a hop still in the air queues the next one).
    this.controls = new Controls(this, { joystick: true });
    this.stick = new StickDir(this.controls, 250, 190);
    if (this.controls.touchUi) {
      const hint = loc({ tr: 'Ekrana bas ve sürükle: zıpla', en: 'Touch and drag to hop' });
      if (this.frame.land) {
        // landscape: under the emblem on the right (the field's band under the timer is not shown)
        const r = slabLayout(this.scale.width, this.scale.height, this.frame.screen).right;
        txt(this, r.x + r.w / 2, r.y + r.h + 60, hint, { size: 26, color: '#d8f5c9', wrap: r.w })
          .setAlpha(0.85).setScrollFactor(0).setDepth(30);
      } else txt(this, W / 2, 1175, hint, { size: 28, color: '#d8f5c9' }).setAlpha(0.75).setDepth(30);
    }
  }

  // ---------- frog ----------

  private respawn(): void {
    this.fx = colX(5); this.fr = START; this.furthest = START;
    this.alive = true; this.hopping = false; this.queued = null;
    this.stick.latch();   // a thumb still held from the last life must let go before hopping again
    this.timeMax = Math.max(24, 40 - (this.level - 1) * 2);
    this.timeLeft = this.timeMax;
    this.frog.setPosition(this.fx, rowY(this.fr)).setAngle(0).setAlpha(1).setVisible(true).setScale(0);
    this.tweens.add({ targets: this.frog, scale: 0.42, duration: 250, ease: 'Back.easeOut' });
  }

  private tryHop(d: Dir): void {
    if (this.isOver || !this.alive) return;
    if (this.hopping) { this.queued = d; return; }
    const nr = this.fr + d.y;
    if (nr > START || nr < HOME_ROW) return;
    const nx = Phaser.Math.Clamp(this.fx + d.x * COL, COL / 2, W - COL / 2);
    if (d.x && Math.abs(nx - this.fx) < 2) return;
    this.hopping = true;
    this.sfxAt(rng.pick(['hop', 'hop2']), this.fx, { volume: 0.35 });
    const fromX = this.fx, fromY = rowY(this.fr), fromRow = this.fr;
    this.fr = nr;
    this.tweens.addCounter({
      from: 0, to: 1, duration: 120,
      onUpdate: (tw) => {
        const k = tw.getValue() ?? 0;
        this.fx = fromX + (nx - fromX) * k;
        this.frog.setPosition(this.fx, fromY + (rowY(nr) - fromY) * k).setScale(0.42 + Math.sin(k * Math.PI) * 0.12);
      },
      onComplete: () => {
        this.fx = nx;
        this.frog.setScale(0.42);
        this.hopping = false;
        this.land();
        if (this.alive) this.nearMiss(fromRow, fromX);
        if (this.queued && this.alive) { const q = this.queued; this.queued = null; this.tryHop(q); }
      },
    });
    if (d.x) this.frog.setFlipX(d.x < 0);
  }

  private land(): void {
    if (this.fr < this.furthest) {
      this.furthest = this.fr;
      this.addScore(10);
    }
    if (this.fr === HOME_ROW) {
      const bay = BAYS.findIndex((c) => Math.abs(colX(c) - this.fx) < COL * 0.55);
      if (bay < 0 || this.homes[bay]) { this.die('hedge'); return; }
      this.reachHome(bay);
      return;
    }
    this.checkHazards();
    if (this.alive && this.fr >= 1 && this.fr <= 5) this.sfxAt('log', this.fx, { volume: 0.8 });
  }

  /** A car sweeping through the spot the frog just left gets a whoosh. */
  private nearMiss(row: number, x: number): void {
    if (row < 7 || row > 11) return;
    const lane = this.lanes.find((l) => l.row === row);
    const car = lane?.objs.find((o) => Math.abs(o.x - x) < o.w / 2 + 70);
    if (car) this.sfxAt('whoosh', car.x, { volume: 0.45 });
  }

  private platformUnder(): Obj | null {
    const lane = this.lanes.find((l) => l.row === this.fr);
    if (!lane) return null;
    return lane.objs.find((o) => !o.under && Math.abs(o.x - this.fx) < o.w / 2 + 4) ?? null;
  }

  private checkHazards(): void {
    if (!this.alive || this.hopping) return;
    const r = this.fr;
    if (r >= 1 && r <= 5) {
      if (!this.platformUnder()) this.die('water');
    } else if (r >= 7 && r <= 11) {
      const lane = this.lanes.find((l) => l.row === r);
      if (lane?.objs.some((o) => Math.abs(o.x - this.fx) < o.w / 2 + 18)) this.die('car');
    }
  }

  private reachHome(bay: number): void {
    this.homes[bay] = true;
    this.updateHud();
    const img = this.homeImgs[bay];
    img.setVisible(true).setScale(0);
    this.tweens.add({ targets: img, scale: 0.4, duration: 300, ease: 'Back.easeOut' });
    this.frog.setVisible(false);
    const pts = 50 + Math.ceil(this.timeLeft) * 10;
    this.addScore(pts, colX(BAYS[bay]), rowY(HOME_ROW) + 50);
    this.sfxAt('home', colX(BAYS[bay]), { volume: 0.6 });
    burst(this, colX(BAYS[bay]), rowY(HOME_ROW), [0x5dff7a, 0xffffff, 0xffd23f], 20, 240);
    if (this.chickBay === bay && this.chick) {
      this.addScore(200, colX(BAYS[bay]), rowY(HOME_ROW) + 100);
      popup(this, W / 2, 420, t('rescue'), '#ffd23f', 26);
      this.sfxAt('bonus', colX(BAYS[bay]), { volume: 0.6 });
      this.chick.destroy(); this.chick = null; this.chickBay = -1;
    }
    if (this.homes.every(Boolean)) { this.levelClear(); return; }
    popup(this, W / 2, 470, t('home'), '#5dff7a', 30);
    this.alive = false;
    this.time.delayedCall(350, () => this.respawn());
  }

  private levelClear(): void {
    this.alive = false;
    this.addScore(500 + this.level * 250, W / 2, 560);
    this.sfx('level', { volume: 0.55, exact: true });
    flash(this, 0x5dff7a, 200);
    const msg = this.banner(520, 0, t('levelClear'), 40, '#5dff7a').setScale(0.2);
    const sub = this.banner(520, 70, t('fastTraffic'), 20, '#ffd23f').setAlpha(0);
    this.tweens.add({ targets: msg, scale: 1, duration: 350, ease: 'Back.easeOut' });
    this.tweens.add({ targets: sub, alpha: 1, delay: 300, duration: 300 });
    this.time.delayedCall(1800, () => {
      msg.destroy(); sub.destroy();
      this.level++;
      this.homes = this.homes.map(() => false);
      this.homeImgs.forEach((h) => h.setVisible(false));
      if (this.chick) { this.chick.destroy(); this.chick = null; this.chickBay = -1; }
      this.traffic.setup(this.level, false);
      this.respawn();
      this.updateHud();
    });
  }

  private die(why: 'car' | 'water' | 'hedge' | 'time'): void {
    if (!this.alive) return;
    this.alive = false;
    this.lives--;
    this.updateHud();
    const x = this.frog.x, y = this.frog.y;
    if (why === 'water') {
      this.sfxAt('splash', x, { volume: 0.6 });
      burst(this, x, y, [0x5fb2ff, 0xffffff, 0x2a7fd4], 26, 260);
      this.tweens.add({ targets: this.frog, scale: 0, alpha: 0, angle: 180, duration: 400 });
    } else {
      this.sfxAt(why === 'car' ? 'splat' : why === 'hedge' ? 'bonk' : 'timeout', x, { volume: why === 'car' ? 0.75 : 0.6 });
      if (why === 'car') this.time.delayedCall(120, () => this.sfxAt('honk', x, { volume: 0.35, rate: 0.75 }));
      burst(this, x, y, [0x5dff7a, 0xec3013, 0xffffff], 26, 300);
      this.frog.setScale(0.5, 0.18);
      this.tweens.add({ targets: this.frog, alpha: 0, delay: 300, duration: 400 });
    }
    if (why === 'time') popup(this, W / 2, 520, t('timeUp'), '#ec3013', 30);
    shake(this, 0.016, 260);
    flash(this, 0xec3013, 140);
    this.time.delayedCall(900, () => {
      if (this.lives <= 0) this.endGame({ delay: 0 });
      else this.respawn();
    });
  }

  /**
   * A banner at field y (`dy` lower): on the field in portrait; landscape: on the screen at the same
   * spot and at screen size (0.85 of portrait's, `dy` too), so it reads as on a phone.
   */
  private banner(y: number, dy: number, s: string, size: number, color: string): Phaser.GameObjects.Text {
    if (!this.frame.land) return txt(this, W / 2, y + dy, s, { title: true, size, color }).setDepth(50);
    const k = 0.85;
    return txt(this, this.frame.screenX(W / 2), this.frame.screenY(y) + dy * k, s, { title: true, size: Math.round(size * k), color }).setScrollFactor(0).setDepth(50);
  }

  private updateHud(): void {
    if (this.levelChip) this.levelChip.setText(this.level);
    else this.hud.setLevel(this.level);
    this.slabFrogs.forEach((f, i) => f.setVisible(this.homes[i]));
    this.hud.setLives(this.lives, 3);
  }

  updateGame(_time: number, delta: number): void {
    this.stick.update(delta);
    if (this.stick.step) this.tryHop(STICK_DIR[this.stick.step]);
    const dt = delta / 1000;
    this.water.tilePositionX -= dt * 20;
    this.water.tilePositionY = Math.sin(this.elapsed * 1.5) * 4;
    this.traffic.update(dt);

    // bonus chick visits an empty home now and then
    this.chickT -= dt;
    if (this.chickT <= 0) {
      if (this.chick) { const c = this.chick; this.chick = null; this.chickBay = -1; this.tweens.add({ targets: c, scale: 0, duration: 200, onComplete: () => c.destroy() }); this.chickT = rng.int(5, 9); }
      else {
        const free = this.homes.map((h, i) => (h ? -1 : i)).filter((i) => i >= 0);
        if (free.length > 1) {
          this.chickBay = rng.pick(free);
          this.chick = this.add.image(colX(BAYS[this.chickBay]), rowY(HOME_ROW), 'chick').setScale(0).setDepth(6);
          this.tweens.add({ targets: this.chick, scale: 0.34, duration: 250, ease: 'Back.easeOut' });
          this.sfxAt('chick', this.chick.x, { volume: 0.4 });
        }
        this.chickT = rng.int(4, 6);
      }
    }

    if (!this.alive) return;
    // timer
    this.timeLeft -= dt;
    const k = Math.max(0, this.timeLeft / this.timeMax);
    this.timerBar.width = (W - 44) * k;
    this.timerBar.setFillStyle(k > 0.5 ? 0x5dff7a : k > 0.25 ? 0xffd23f : 0xec3013);
    if (k < 0.25 && Math.floor(this.timeLeft) !== this.lastTick) { this.lastTick = Math.floor(this.timeLeft); this.sfx('tick', { volume: 0.4 }); }
    if (this.timeLeft <= 0) { this.die('time'); return; }

    // riding logs / hippos
    if (!this.hopping && this.fr >= 1 && this.fr <= 5) {
      const lane = this.lanes.find((l) => l.row === this.fr)!;
      const p = this.platformUnder();
      if (!p) { this.die('water'); return; }
      this.fx += lane.speed * dt;
      this.frog.setPosition(this.fx, rowY(this.fr));
      if (this.fx < 10 || this.fx > W - 10) { this.die('water'); return; }
    }
    this.checkHazards();
  }
}
