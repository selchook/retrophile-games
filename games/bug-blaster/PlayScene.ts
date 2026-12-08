import Phaser from 'phaser';
import { ArcadeScene, Controls, burst, shake, popup, t, txt, rng, isEasy, showKeyHelp, hudChip, HUD_MARGIN, HUD_ROW2_Y, type HudChip } from '@core';
import {
  W, H, CELL, COLS, ROW0, ZONE, MAXR, PALETTES, cx, cy, makeTextures, drawField, emptyGrid, stepChains, renderChains, moveWand,
  type Chain, type Grid, type Seg,
} from './field';
import { FieldFrame, fieldFlash, sidePanels } from './frame';
import { paintSides, panelLayout } from './sides';

/**
 * Normal and Easy (practice). Easy: two more lives, an extra life every 4000 points instead of
 * 6000, a centipede that steps 30% slower, slower spiders and fleas, and a ramp at half speed.
 * `ramp` scales how fast the waves get harder: wave w plays like wave 1 + (w - 1) * ramp.
 */
const TUNING = {
  normal: { lives: 3, extraLife: 6000, step: 1, speed: 1, ramp: 1 },
  easy: { lives: 5, extraLife: 4000, step: 1.3, speed: 0.75, ramp: 0.5 },
};

interface Spider { img: Phaser.GameObjects.Image; vx: number; vy: number; }
interface Flea { img: Phaser.GameObjects.Image; hp: number; vy: number; lastRow: number; }

export class PlayScene extends ArcadeScene {
  private controls!: Controls;
  private player!: Phaser.GameObjects.Image;
  private bolt!: Phaser.GameObjects.Image;
  private boltOn = false;
  private fireCd = 0;
  private grid: Grid = [];
  private chains: Chain[] = [];
  private spider: Spider | null = null;
  private flea: Flea | null = null;
  private wave = 1;
  private lives = 3;
  private nextLife = 6000;
  private stepT = 0.1;
  private acc = 0;
  private zoneT = 0;
  private spiderCd = 5;
  private dead = false;
  /** Landscape: the field framed in the middle, the HUD and the points table beside it (frame.ts). */
  private frame!: FieldFrame;
  private waveChip: HudChip | null = null;
  private tableIcons: Phaser.GameObjects.Image[] = [];
  tune = TUNING.normal;

  createGame(): void {
    makeTextures(this);
    // the field keeps its 720 × 1280 world in both orientations; landscape frames it (frame.ts)
    this.frame = new FieldFrame(this);
    this.waveChip = null; this.tableIcons = [];
    this.boltOn = false; this.fireCd = 0; this.chains = []; this.spider = null; this.flea = null;
    this.tune = isEasy() ? TUNING.easy : TUNING.normal;
    this.wave = 1; this.lives = this.tune.lives; this.nextLife = this.tune.extraLife; this.acc = 0; this.zoneT = 0; this.spiderCd = 6;
    this.dead = false;
    // the grid and the player zone (field.ts, shared with the menu's attract-mode demo)
    drawField(this, 0);

    this.grid = emptyGrid();
    for (let i = 0; i < 42; i++) this.addMush(rng.int(0, COLS - 1), rng.int(ROW0 + 1, ZONE - 1));
    for (let i = 0; i < 5; i++) {
      const c = rng.int(0, COLS - 1);
      if (Math.abs(c - COLS / 2) > 2) this.addMush(c, rng.int(ZONE, MAXR - 2));
    }

    this.player = this.add.image(W / 2, cy(MAXR - 1), 'shooter').setDepth(20).setScale(1.3);
    this.bolt = this.add.image(0, 0, 'bolt').setDepth(19).setVisible(false);
    // touch: floating stick anywhere on the screen (auto-fire, so no buttons)
    this.controls = new Controls(this, { joystick: true });
    if (this.frame.land) this.buildSides();
    this.startWave(true);
    const rp = this.frame.rightPanel;
    showKeyHelp(this, this.frame.land ? { x: rp.x + rp.w / 2, maxW: rp.w - 48, bottom: 30 } : {});
  }

  /**
   * Landscape: the garden beside the field (sides.ts), the wave chip and the points table (the
   * head, a body segment, the spider, the flea and a mushroom, in this wave's colours).
   */
  private buildSides(): void {
    const { width, height } = this.scale;
    sidePanels(this, 'bb-sides', this.frame.screen, -1000, (c, w, h, f) => paintSides(c, w, h, f, true));
    this.waveChip = hudChip(this, HUD_MARGIN, HUD_ROW2_Y, { label: t('wave'), text: '1' });
    const L = panelLayout(width, height, this.frame.screen);
    const rows: [string, number, string][] = [['head', 1.2, '100'], ['seg', 1.2, '10'], ['spider', 1, '300-900'], ['flea', 1.2, '200'], ['mush0', 1.1, '1']];
    rows.forEach(([key, sc, pts], i) => {
      const y = L.rows[i];
      this.tableIcons.push(this.add.image(L.iconX, y, key).setScale(sc).setScrollFactor(0).setDepth(-990));
      txt(this, L.textX, y, pts, { title: true, size: 22, color: '#ffd23f' }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(-990);
    });
  }

  /** Pans by where it happens on the screen (landscape: through the field's frame). */
  sfxAt(key: string, x: number, config?: Parameters<ArcadeScene['sfxAt']>[2]): void {
    super.sfxAt(key, this.frame ? this.frame.screenX(x) : x, config);
  }

  /** How hard the current wave plays (equals the wave number in Normal). */
  private lvl(): number {
    return 1 + (this.wave - 1) * this.tune.ramp;
  }

  private get pal() {
    return PALETTES[(this.wave - 1) % PALETTES.length];
  }

  private addMush(c: number, r: number): void {
    if (c < 0 || c >= COLS || r < ROW0 || r > MAXR || this.grid[r][c]) return;
    const img = this.add.image(cx(c), cy(r), 'mush0').setTint(this.pal.mush).setDepth(5);
    img.setScale(0.2);
    this.tweens.add({ targets: img, scale: 1, duration: 180, ease: 'Back.easeOut' });
    this.grid[r][c] = { hp: 4, img };
  }

  private hitMush(c: number, r: number, byPlayer: boolean): void {
    const m = this.grid[r]?.[c];
    if (!m) return;
    m.hp--;
    if (m.hp <= 0) {
      burst(this, m.img.x, m.img.y, [this.pal.mush, 0xffffff], 10, 160);
      m.img.destroy();
      this.grid[r][c] = null;
      if (byPlayer) this.gain(1);
    } else m.img.setTexture('mush' + (4 - m.hp));
    if (byPlayer) this.sfxAt(Math.random() < 0.5 ? 'mush1' : 'mush2', cx(c), { volume: m.hp <= 0 ? 0.35 : 0.25 });
  }

  private gain(n: number, x?: number, y?: number): void {
    this.addScore(n, x, y);
    if (this.score >= this.nextLife) {
      this.nextLife += this.tune.extraLife;
      this.lives++;
      this.updateHud();
      this.sfx('oneup', { volume: 0.7, exact: true });
      popup(this, this.player.x, this.player.y - 60, t('oneUp'), '#5dff7a', 26);
    }
  }

  private updateHud(): void {
    this.hud.setLives(this.lives);
    if (!this.waveChip) { this.hud.setCenter(`${t('wave')} ${this.wave}`); return; }
    this.waveChip.setText(this.wave);
    // the table's creatures wear this wave's colours
    const [head, seg, , , mush] = this.tableIcons;
    head?.setTint(this.pal.seg); seg?.setTint(this.pal.seg); mush?.setTint(this.pal.mush);
  }

  private startWave(first: boolean): void {
    this.updateHud();
    this.stepT = Math.max(0.05, 0.1 - (this.lvl() - 1) * 0.006) * this.tune.step;
    // recolour the field
    for (const row of this.grid) for (const m of row) if (m) m.img.setTint(this.pal.mush);
    const len = Math.min(16, 9 + Math.floor(this.lvl()));
    const fromLeft = rng.chance(0.5);
    this.spawnChain(len, fromLeft ? 0 : COLS - 1, fromLeft ? 1 : -1);
    // from wave 3 extra single heads join the main body
    for (let i = 0; i < Math.min(4, Math.floor((this.lvl() - 1) / 2)); i++) {
      this.spawnChain(1, rng.int(2, COLS - 3), rng.pick([-1, 1]));
    }
    const b = txt(this, W / 2, 560, t('waveN', { n: this.wave }), { title: true, size: 44, color: '#ffd23f' }).setDepth(9000).setScale(0.3);
    this.tweens.add({ targets: b, scale: 1, duration: 350, ease: 'Back.easeOut' });
    this.tweens.add({ targets: b, alpha: 0, delay: 1200, duration: 400, onComplete: () => b.destroy() });
  }

  private spawnChain(len: number, c: number, dx: number): void {
    const segs: Seg[] = [];
    for (let i = 0; i < len; i++) {
      const sc = c - dx * i;
      const img = this.add.image(cx(sc), cy(ROW0), i === 0 ? 'head' : 'seg').setTint(this.pal.seg).setDepth(10);
      segs.push({ c: sc, r: ROW0, pc: sc - dx, pr: ROW0, img });
    }
    this.chains.push({ segs, dx, dy: 1 });
  }

  private hitSegment(ch: Chain, idx: number): void {
    const s = ch.segs[idx];
    const isHead = idx === 0;
    this.gain(isHead ? 100 : 10, s.img.x, s.img.y);
    burst(this, s.img.x, s.img.y, [this.pal.seg, 0xffffff], isHead ? 20 : 12, isHead ? 300 : 220);
    this.sfxAt(isHead ? 'head' : rng.pick(['hit1', 'hit2', 'hit3']), s.img.x, { volume: isHead ? 0.5 : 0.4 });
    if (isHead) shake(this, 0.004, 80);
    s.img.destroy();
    // the hit segment becomes a mushroom
    if (s.c >= 0 && s.c < COLS) this.addMush(s.c, s.r);
    const tail = ch.segs.slice(idx + 1);
    ch.segs = ch.segs.slice(0, idx);
    if (tail.length) {
      const nh = tail[0];
      const dx = nh.c !== nh.pc ? Math.sign(nh.c - nh.pc) : ch.dx;
      this.chains.push({ segs: tail, dx, dy: ch.dy });
    }
    this.chains = this.chains.filter((c) => c.segs.length > 0);
    if (!this.chains.length) this.waveClear();
  }

  private waveClear(): void {
    this.gain(50 * this.wave, W / 2, 700);
    this.wave++;
    fieldFlash(this, this.pal.seg, 150);
    this.sfx('clear', { volume: 0.65, exact: true });
    this.time.delayedCall(600, () => { if (!this.isOver && !this.dead && !this.chains.length) this.startWave(false); });
  }

  private die(): void {
    if (this.dead || this.isOver) return;
    this.dead = true;
    this.lives--;
    this.updateHud();
    this.sfxAt(this.lives <= 0 ? 'death' : 'die', this.player.x, { volume: this.lives <= 0 ? 0.9 : 0.8 });
    shake(this, 0.025, 350);
    fieldFlash(this, 0xec3013, 180);
    burst(this, this.player.x, this.player.y, [0x3ee6ff, 0xffffff, 0xec3013], 50, 460);
    this.player.setVisible(false);
    this.boltOn = false; this.bolt.setVisible(false);
    if (this.lives <= 0) { this.endGame({ delay: 900 }); return; }
    // clear the creatures, then repair damaged mushrooms one by one (classic bonus)
    this.time.delayedCall(700, () => {
      if (this.isOver) return;
      for (const ch of this.chains) for (const s of ch.segs) { burst(this, s.img.x, s.img.y, this.pal.seg, 6, 120); s.img.destroy(); }
      this.chains = [];
      this.spider?.img.destroy(); this.spider = null;
      this.flea?.img.destroy(); this.flea = null;
      let k = 0;
      for (let r = ROW0; r <= MAXR; r++) for (let c = 0; c < COLS; c++) {
        const m = this.grid[r][c];
        if (m && m.hp < 4) {
          this.time.delayedCall(40 * k++, () => {
            if (!m.img.active) return;
            m.hp = 4; m.img.setTexture('mush0');
            this.tweens.add({ targets: m.img, scale: 1.3, duration: 80, yoyo: true });
            this.gain(5); this.sfxAt('repair', m.img.x, { volume: 0.25, exact: true, rate: Math.min(1.6, 1 + k * 0.025) });
          });
        }
      }
      this.time.delayedCall(40 * k + 500, () => {
        if (this.isOver) return;
        this.player.setPosition(W / 2, cy(MAXR - 1)).setVisible(true).setAlpha(0);
        this.tweens.add({ targets: this.player, alpha: 1, duration: 300 });
        if (this.lives === 1) this.sfx('low', { volume: 0.45 });
        // clear a landing spot
        for (let r = MAXR - 2; r <= MAXR; r++) for (let c = 8; c <= 9; c++) { const m = this.grid[r][c]; if (m) { m.img.destroy(); this.grid[r][c] = null; } }
        this.dead = false;
        this.spiderCd = 5;
        this.startWave(true);
      });
    });
  }

  private spawnSpider(): void {
    const fromLeft = rng.chance(0.5);
    const y = rng.int(cy(ZONE - 2), cy(MAXR));
    const img = this.add.image(fromLeft ? -40 : W + 40, y, 'spider').setDepth(15);
    const sp = (120 + Math.min(10, this.lvl()) * 12) * this.tune.speed;
    this.spider = { img, vx: fromLeft ? sp : -sp, vy: rng.pick([-1, 1]) * rng.int(180, 300) * this.tune.speed };
    this.sfxAt('spiderIn', fromLeft ? 0 : W, { volume: 0.35 });
  }

  private killSpider(): void {
    const s = this.spider!;
    const d = Phaser.Math.Distance.Between(s.img.x, s.img.y, this.player.x, this.player.y);
    const pts = d < 120 ? 900 : d < 240 ? 600 : 300;
    this.gain(pts, s.img.x, s.img.y);
    burst(this, s.img.x, s.img.y, [0x8b5cff, 0xffd23f, 0xffffff], 30, 360);
    shake(this, 0.01, 150);
    this.sfxAt('spider', s.img.x, { volume: 0.55 });
    s.img.destroy();
    this.spider = null;
  }

  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    // --- centipede steps on a fixed grid clock, rendered smoothly in between
    if (!this.dead) {
      this.acc += dt;
      while (this.acc >= this.stepT) { this.acc -= this.stepT; stepChains(this.chains, this.grid); }
    }
    renderChains(this.chains, this.acc / this.stepT, this.elapsed);
    if (this.dead) return;

    // --- player
    const c = this.controls;
    if (c.axisX || c.axisY) moveWand(this.grid, this.player, c.axisX * 560 * dt, c.axisY * 560 * dt);

    // --- auto fire, one bolt at a time (classic)
    this.fireCd -= dt;
    if (!this.boltOn && this.fireCd <= 0) {
      this.boltOn = true;
      this.bolt.setPosition(this.player.x, this.player.y - 24).setVisible(true);
      this.fireCd = 0.07;
      this.sfxAt(Math.random() < 0.5 ? 'shoot1' : 'shoot2', this.player.x, { volume: 0.12 });
    }
    if (this.boltOn) this.moveBolt(dt);

    // --- extra heads when the centipede lingers in the player zone
    const inZone = this.chains.some((ch) => ch.segs.some((s) => s.r >= ZONE));
    if (inZone) {
      this.zoneT += dt;
      if (this.zoneT > Math.max(3, 7 - this.lvl() * 0.4)) {
        this.zoneT = 0;
        const fromLeft = rng.chance(0.5);
        const img = this.add.image(fromLeft ? -20 : W + 20, cy(ZONE), 'head').setTint(this.pal.seg).setDepth(10);
        const c0 = fromLeft ? -1 : COLS;
        this.chains.push({ segs: [{ c: c0, r: ZONE, pc: c0, pr: ZONE, img }], dx: fromLeft ? 1 : -1, dy: 1 });
      }
    } else this.zoneT = 0;

    // --- spider
    this.spiderCd -= dt;
    if (!this.spider && this.spiderCd <= 0) this.spawnSpider();
    if (this.spider) {
      const s = this.spider;
      s.img.x += s.vx * dt; s.img.y += s.vy * dt;
      s.img.setAngle(Math.sin(this.elapsed * 20) * 8);
      const top = cy(ZONE - 3), bot = cy(MAXR);
      if (s.img.y < top) { s.img.y = top; s.vy = Math.abs(s.vy); }
      if (s.img.y > bot) { s.img.y = bot; s.vy = -Math.abs(s.vy); }
      if (rng.chance(dt * 0.8)) s.vy = rng.pick([-1, 1]) * rng.int(150, 320) * this.tune.speed;
      // eats mushrooms it passes over
      const mc = Math.floor(s.img.x / CELL), mr = Math.floor(s.img.y / CELL);
      const m = this.grid[mr]?.[mc];
      if (m && rng.chance(dt * 6)) { m.img.destroy(); this.grid[mr][mc] = null; }
      if (s.img.x < -80 || s.img.x > W + 80) {
        s.img.destroy(); this.spider = null; this.spiderCd = rng.int(30, 70) / 10;
      } else if (Phaser.Math.Distance.Between(s.img.x, s.img.y, this.player.x, this.player.y) < 34) { this.die(); return; }
    }

    // --- flea drops when the player zone is too clear
    if (this.wave >= 2 && !this.flea) {
      let n = 0;
      for (let r = ZONE; r <= MAXR; r++) for (let cc = 0; cc < COLS; cc++) if (this.grid[r][cc]) n++;
      if (n < 3 + this.lvl() && rng.chance(dt * 0.5)) {
        const col = rng.int(0, COLS - 1);
        const img = this.add.image(cx(col), 80, 'flea').setDepth(15);
        this.flea = { img, hp: 2, vy: (420 + this.lvl() * 20) * this.tune.speed, lastRow: 1 };
        this.sfxAt('flea', cx(col), { volume: 0.35 });
      }
    }
    if (this.flea) {
      const f = this.flea;
      f.img.y += f.vy * dt;
      const row = Math.floor(f.img.y / CELL);
      if (row !== f.lastRow) {
        f.lastRow = row;
        if (row >= ROW0 + 1 && row < MAXR && rng.chance(0.28)) this.addMush(Math.floor(f.img.x / CELL), row);
      }
      if (f.img.y > H + 30) { f.img.destroy(); this.flea = null; }
      else if (Phaser.Math.Distance.Between(f.img.x, f.img.y, this.player.x, this.player.y) < 30) { this.die(); return; }
    }

    // --- centipede touches player
    for (const ch of this.chains) for (const s of ch.segs) {
      if (s.r >= ZONE - 1 && Phaser.Math.Distance.Between(s.img.x, s.img.y, this.player.x, this.player.y) < 30) { this.die(); return; }
    }
  }

  private moveBolt(dt: number): void {
    const total = 1700 * dt;
    const steps = Math.ceil(total / 14);
    for (let i = 0; i < steps; i++) {
      this.bolt.y -= total / steps;
      const bx = this.bolt.x, by = this.bolt.y - 10;
      if (by < ROW0 * CELL) { this.boltOn = false; this.bolt.setVisible(false); return; }
      // segments
      for (const ch of this.chains) {
        for (let k = 0; k < ch.segs.length; k++) {
          const s = ch.segs[k];
          if (Math.abs(s.img.x - bx) < 20 && Math.abs(s.img.y - by) < 20) {
            this.boltOn = false; this.bolt.setVisible(false);
            this.hitSegment(ch, k);
            return;
          }
        }
      }
      if (this.spider && Math.abs(this.spider.img.x - bx) < 28 && Math.abs(this.spider.img.y - by) < 20) {
        this.boltOn = false; this.bolt.setVisible(false);
        this.killSpider();
        return;
      }
      if (this.flea && Math.abs(this.flea.img.x - bx) < 18 && Math.abs(this.flea.img.y - by) < 18) {
        this.boltOn = false; this.bolt.setVisible(false);
        const f = this.flea;
        f.hp--;
        if (f.hp <= 0) {
          this.gain(200, f.img.x, f.img.y);
          burst(this, f.img.x, f.img.y, [0xff4fa3, 0xffffff], 20, 280);
          this.sfxAt('fleaKill', f.img.x, { volume: 0.5 });
          f.img.destroy(); this.flea = null;
        } else { f.vy *= 1.8; f.img.setTintFill(0xffffff); this.time.delayedCall(60, () => f.img.active && f.img.clearTint()); this.sfxAt('hit1', f.img.x, { volume: 0.4 }); }
        return;
      }
      const c = Math.floor(bx / CELL), r = Math.floor(by / CELL);
      if (this.grid[r]?.[c]) {
        this.boltOn = false; this.bolt.setVisible(false);
        this.hitMush(c, r, true);
        return;
      }
    }
  }
}
