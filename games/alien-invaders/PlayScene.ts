import Phaser from 'phaser';
import { ArcadeScene, Controls, burst, shake, popup, txt, t, rng, isEasy, showKeyHelp, hudChip, HUD_MARGIN, HUD_ROW2_Y, type HudChip } from '@core';
import { BankedShip } from './BankedShip';
import {
  COLS, ROWS, SPX, SPY, ROW_KEYS, ROW_PTS, ROW_TINT, CELL, BW, BH, PLAYER_Y, BUNKER_Y, GROUND_Y, MARCH_RATES,
  SHIELD_CYAN, SHIELD_DEEP, type Bunker, addGround, addStarfield, buildBunkers, drawBunker, makeShip,
} from './field';
import { FW, FH, FieldFrame, fieldFlash, sidePanels } from './frame';
import { paintSides, panelLayout } from './sides';

type Img = Phaser.GameObjects.Image;

/** The bounty ship pays BOUNTY_MIN on its way out, up to BOUNTY_MAX as it enters (`bountyValue`). */
export const BOUNTY_MIN = 100, BOUNTY_MAX = 300;

interface Alien { img: Img; row: number; col: number; alive: boolean }
interface Bullet { img: Img; vy: number }
/**
 * Normal and Easy (practice). Easy: two more lives, a fleet that marches 25% slower, bombs 40%
 * rarer and 25% slower, a ramp at half speed and an extra life (up to 6) after every second level.
 * `ramp` scales how fast the levels get harder: level l plays like level 1 + (l - 1) * ramp.
 */
const TUNING = {
  normal: { lives: 3, march: 1, ramp: 1, bombs: 1, bombSpeed: 1, lifeEvery: 0 },
  easy: { lives: 5, march: 1.25, ramp: 0.5, bombs: 1.6, bombSpeed: 0.75, lifeEvery: 2 },
};

export class PlayScene extends ArcadeScene {
  private controls!: Controls;
  private player!: BankedShip;
  private aliens: Alien[] = [];
  private shots: Bullet[] = [];
  private bombs: Bullet[] = [];
  private bunkers: Bunker[] = [];
  private ufo: { img: Img; vx: number } | null = null;
  private fx = 0;
  private fy = 0;
  private dir = 1;
  private frame = 0;
  private stepCd = 0;
  private bombCd = 0;
  private ufoCd = 0;
  private fireCd = 0;
  private lives = 3;
  private level = 0;
  private frozen = 0;
  private invuln = 0;
  private note = 0;
  private dead = false;
  private clearing = false;
  /** Landscape: the field framed in the middle, the HUD and the score table beside it (frame.ts). */
  private view!: FieldFrame;
  private levelChip: HudChip | null = null;
  private tableTexts: Phaser.GameObjects.Text[] = [];
  tune = TUNING.normal;

  createGame(): void {
    // the field keeps its 720 × 1280 world in both orientations; landscape frames it (frame.ts)
    const width = FW;
    this.view = new FieldFrame(this);
    this.levelChip = null; this.tableTexts = [];
    this.aliens = []; this.shots = []; this.bombs = []; this.bunkers = []; this.ufo = null;
    this.tune = isEasy() ? TUNING.easy : TUNING.normal;
    this.lives = this.tune.lives; this.level = 0; this.frozen = 0; this.invuln = 0; this.note = 0; this.dead = false; this.clearing = false;
    this.fireCd = 0; this.ufoCd = rng.int(14, 20);
    this.ufoLoop = null;
    const onPause = () => this.ufoLoop?.pause();
    const onResume = () => { if (!this.isOver) this.ufoLoop?.resume(); };
    this.events.on(Phaser.Scenes.Events.PAUSE, onPause);
    this.events.on(Phaser.Scenes.Events.RESUME, onResume);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.stopUfoLoop();
      this.events.off(Phaser.Scenes.Events.PAUSE, onPause);
      this.events.off(Phaser.Scenes.Events.RESUME, onResume);
    });

    // the playfield (field.ts, shared with the menu's attract-mode demo): stars, ground, the ship
    addStarfield(this, 0);
    addGround(this, 0);
    this.player = makeShip(this, width / 2, 10);
    // Touch: floating stick on the left half, A (fire) on the right. Keyboard: arrows + Space.
    // (landscape: the fire button in the right panel, under the score table)
    const land = this.view.land, L = land ? panelLayout(this.scale.width, this.scale.height, this.view.screen) : null;
    this.controls = new Controls(this, { joystick: true, buttons: ['A'], buttonIcons: { A: 'fire' }, ...(L ? { buttonPos: { A: L.fire } } : {}) });
    if (L) this.buildSides(L);
    this.updateLives();
    this.nextLevel();
    const rp = this.view.rightPanel;
    showKeyHelp(this, land ? { x: rp.x + rp.w / 2, maxW: rp.w - 48, bottom: 30 } : {});
  }

  /**
   * Landscape: the cabinet beside the field (sides.ts), the level chip under the score and the
   * BOUNTY board: a tile for each fleet row (top, middle, bottom) at this level's worth, and the
   * bounty ship's range.
   */
  private buildSides(L: ReturnType<typeof panelLayout>): void {
    const touch = this.controls.touchUi;
    sidePanels(this, touch ? 'ai-sides-touch' : 'ai-sides-keys', this.view.screen, -1000, (c, w, h, f) => paintSides(c, w, h, f, touch ? 'touch' : 'keys'));
    this.levelChip = hudChip(this, HUD_MARGIN, HUD_ROW2_Y, { label: t('level'), text: '1' });
    txt(this, L.head[0], L.head[1], t('bounty'), { title: true, size: 18, color: '#ffd23f' }).setScrollFactor(0).setDepth(-990);
    const tiles: [string, number][] = [[ROW_KEYS[0][0], 0.46], [ROW_KEYS[1][0], 0.46], [ROW_KEYS[3][0], 0.46], ['mystery', 0.5]];
    tiles.forEach(([key, sc], i) => {
      const [x, y] = L.tiles[i];
      this.add.image(x, y - 18, key).setScale(sc).setScrollFactor(0).setDepth(-990);
      this.tableTexts.push(txt(this, x, y + 36, '', { title: true, size: i === 3 ? 15 : 20, color: i === 3 ? '#ff4fa3' : '#ffd23f' }).setScrollFactor(0).setDepth(-990));
    });
  }

  /** The level in the HUD (portrait: the core's flag chip; landscape: the chip and the BOUNTY board beside the field). */
  private showLevel(): void {
    if (!this.levelChip) { this.hud.setLevel(this.level); return; }
    this.levelChip.setText(this.level);
    const mult = 1 + Math.floor((this.level - 1) / 3);
    [ROW_PTS[0] * mult, ROW_PTS[1] * mult, ROW_PTS[3] * mult, `${BOUNTY_MIN}-${BOUNTY_MAX}`].forEach((v, i) => this.tableTexts[i]?.setText(String(v)));
  }

  /** Pans by where it happens on the screen (landscape: through the field's frame). */
  sfxAt(key: string, x: number, config?: Parameters<ArcadeScene['sfxAt']>[2]): void {
    super.sfxAt(key, this.view ? this.view.screenX(x) : x, config);
  }

  /** How hard the current level plays (equals the level number in Normal). */
  private lvl(): number {
    return 1 + (this.level - 1) * this.tune.ramp;
  }

  /**
   * Second stage of the ramp. The first-stage knobs all reach their caps by difficulty level 10;
   * past it this rises from 0 toward 1 (0.39 at lvl 16, 0.63 at lvl 22, 0.86 at lvl 34) and pushes
   * march speed, bomb rate, aimed fire and bomb speed toward a fixed ceiling, so long runs keep
   * getting harder without ever becoming unfair.
   */
  private late(): number {
    return 1 - Math.exp(-Math.max(0, this.lvl() - 10) / 12);
  }

  // ---------- setup ----------
  private nextLevel(): void {
    this.level++;
    this.clearing = false;
    this.showLevel();
    for (const a of this.aliens) a.img.destroy();
    for (const b of this.bombs) b.img.destroy();
    this.aliens = []; this.bombs = [];
    this.buildBunkers();
    this.fx = 80; this.fy = 220 + Math.min(6, this.lvl() - 1) * 28; this.dir = 1;
    this.stepCd = 1.2; this.bombCd = 2;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const img = this.add.image(this.fx + c * SPX, this.fy + r * SPY, ROW_KEYS[r][0]).setScale(0).setDepth(5);
      this.tweens.add({ targets: img, scale: 0.5, duration: 300, delay: (ROWS - r) * 90 + c * 30, ease: 'Back.easeOut' });
      this.aliens.push({ img, row: r, col: c, alive: true });
    }
    this.banner(`${t('level')} ${this.level}`, '#ffd23f');
  }

  private buildBunkers(): void {
    for (const b of this.bunkers) b.g.destroy();
    this.bunkers = buildBunkers(this, 4);
  }

  /** Erodes the bunker at (x, y) if a cell is there; returns true on a hit. */
  private hitBunker(x: number, y: number, radius: number): boolean {
    for (const b of this.bunkers) {
      const cx = Math.floor((x - b.x) / CELL), cy = Math.floor((y - b.y) / CELL);
      if (cx < 0 || cy < 0 || cx >= BW || cy >= BH || !b.cells[cy * BW + cx]) continue;
      for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= BW || ny >= BH) continue;
        if (dx * dx + dy * dy <= radius * radius + 1 && (dx === 0 && dy === 0 || rng.chance(0.7))) b.cells[ny * BW + nx] = 0;
      }
      drawBunker(b);
      burst(this, x, y, [SHIELD_CYAN, SHIELD_DEEP], 6, 120);
      this.sfxAt('chip', x, { volume: 0.3 });
      return true;
    }
    return false;
  }

  /** Sweeps a bullet's travel segment so fast shots can't tunnel through bunker cells. */
  private sweepBunker(x: number, y0: number, y1: number, radius: number): number | null {
    const steps = Math.max(1, Math.ceil(Math.abs(y1 - y0) / 5));
    for (let i = 1; i <= steps; i++) {
      const y = y0 + ((y1 - y0) * i) / steps;
      if (y < BUNKER_Y - 4 || y > BUNKER_Y + BH * CELL + 4) continue;
      if (this.hitBunker(x, y, radius)) return y;
    }
    return null;
  }

  // ---------- bounty ship warble (a quiet loop only while it crosses) ----------
  private ufoLoop: Phaser.Sound.BaseSound | null = null;

  private startUfoLoop(): void {
    this.stopUfoLoop();
    if (!this.cache.audio.exists('ufo')) return;
    try {
      this.ufoLoop = this.sound.add('ufo', { loop: true, volume: 0.14 });
      this.ufoLoop.play();
    } catch { this.ufoLoop = null; }
  }

  private stopUfoLoop(): void {
    this.ufoLoop?.stop();
    this.ufoLoop?.destroy();
    this.ufoLoop = null;
  }

  // ---------- helpers ----------
  private banner(s: string, color: string): void {
    const width = FW, height = FH;
    const b = txt(this, width / 2, height * 0.55, s, { title: true, size: 38, color }).setDepth(7000).setScale(0.3);
    this.tweens.add({ targets: b, scale: 1, duration: 350, ease: 'Back.easeOut' });
    this.tweens.add({ targets: b, alpha: 0, delay: 1200, duration: 400, onComplete: () => b.destroy() });
  }

  private updateLives(): void {
    this.hud.setLives(this.lives);
  }

  private living(): Alien[] {
    return this.aliens.filter((a) => a.alive);
  }

  // ---------- actions ----------
  private fire(): void {
    if (this.shots.length >= 1 || this.dead || this.fireCd > 0) return;
    this.fireCd = 0.12;
    const img = this.add.image(this.player.x, this.player.y - 40, 'shot').setDepth(9);
    this.shots.push({ img, vy: -1050 });
    this.sfxAt(rng.pick(['shoot1', 'shoot2']), this.player.x, { volume: 0.35 });
  }

  private killAlien(a: Alien): void {
    a.alive = false;
    this.addScore(ROW_PTS[a.row] * (1 + Math.floor((this.level - 1) / 3)), a.img.x, a.img.y);
    burst(this, a.img.x, a.img.y, [ROW_TINT[a.row], 0xffffff, 0xffd23f], 18, 260);
    this.sfxAt(rng.pick(['kill1', 'kill2', 'kill3']), a.img.x, { volume: 0.5 });
    const img = a.img;
    this.tweens.add({ targets: img, scale: 0.8, alpha: 0, duration: 160, onComplete: () => img.destroy() });
    if (this.living().length === 0) this.levelClear();
  }

  private levelClear(): void {
    this.clearing = true;
    const width = FW, height = FH;
    this.addScore(this.level * 250, width / 2, height * 0.45);
    this.banner(t('levelClear'), '#5dff7a');
    this.sfx('level', { volume: 0.75, exact: true });
    fieldFlash(this, 0x5dff7a, 120);
    if (this.tune.lifeEvery && this.level % this.tune.lifeEvery === 0 && this.lives < 6) {
      this.lives++;
      this.updateLives();
      popup(this, this.player.x, this.player.y - 60, t('oneUp'), '#5dff7a', 26);
    }
    for (const b of this.bombs) b.img.destroy();
    this.bombs = [];
    this.time.delayedCall(2200, () => { if (!this.isOver) this.nextLevel(); });
  }

  private playerHit(): void {
    if (this.dead || this.invuln > 0 || this.isOver) return;
    this.lives--;
    this.updateLives();
    burst(this, this.player.x, this.player.y, [0x5dff7a, 0xffd23f, 0xec3013, 0xffffff], 50, 380);
    shake(this, 0.02, 300);
    fieldFlash(this, 0xec3013, 160);
    this.sfxAt(this.lives <= 0 ? 'death' : 'hurt', this.player.x, { volume: this.lives <= 0 ? 0.9 : 0.8 });
    if (this.lives <= 0) { this.player.setVisible(false); this.stopUfoLoop(); this.endGame({ delay: 1200 }); return; }
    this.dead = true;
    this.player.setVisible(false);
    this.frozen = 1.4;
    for (const b of this.bombs) b.img.destroy();
    this.bombs = [];
    this.time.delayedCall(1300, () => {
      if (this.isOver) return;
      this.dead = false;
      this.invuln = 1.5;
      this.player.setPosition(FW / 2, PLAYER_Y).setVisible(true);
      if (this.lives === 1) this.sfx('low', { volume: 0.45 });
    });
  }

  private invaded(): void {
    if (this.isOver) return;
    this.lives = 0;
    this.updateLives();
    burst(this, this.player.x, this.player.y, [0xec3013, 0xffd23f], 60, 420);
    this.player.setVisible(false);
    shake(this, 0.03, 500);
    fieldFlash(this, 0xec3013, 250);
    this.stopUfoLoop();
    this.sfxAt('death', this.player.x, { volume: 0.9 });
    this.endGame({ title: t('invaded'), delay: 1200 });
  }

  private marchStep(): void {
    const alive = this.living();
    if (!alive.length) return;
    let minX = Infinity, maxX = -Infinity;
    for (const a of alive) { minX = Math.min(minX, a.col); maxX = Math.max(maxX, a.col); }
    const step = 12 + Math.min(6, this.lvl());
    const left = this.fx + minX * SPX - 26, right = this.fx + maxX * SPX + 26;
    if ((this.dir > 0 && right + step > FW - 10) || (this.dir < 0 && left - step < 10)) {
      this.fy += 28; this.dir *= -1;
    } else this.fx += this.dir * step;
    this.frame ^= 1;
    for (const a of alive) {
      a.img.setPosition(this.fx + a.col * SPX, this.fy + a.row * SPY).setTexture(ROW_KEYS[a.row][this.frame]);
      // aliens chew through bunkers they touch
      if (a.img.y + 22 > BUNKER_Y && a.img.y - 22 < BUNKER_Y + BH * CELL) {
        for (const b of this.bunkers) {
          let changed = false;
          for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
            const px = b.x + x * CELL + 4, py = b.y + y * CELL + 4;
            if (b.cells[y * BW + x] && Math.abs(px - a.img.x) < 26 && Math.abs(py - a.img.y) < 22) { b.cells[y * BW + x] = 0; changed = true; }
          }
          if (changed) drawBunker(b);
        }
      }
      if (a.img.y + 20 >= PLAYER_Y - 24) this.invaded();
    }
    this.sfx('march', { volume: 0.22, rate: MARCH_RATES[this.note++ % 4], exact: true });
  }

  private dropBomb(): void {
    const alive = this.living();
    if (!alive.length) return;
    // bottom-most alien of a column; later levels prefer the column above the player
    const cols = new Map<number, Alien>();
    for (const a of alive) { const cur = cols.get(a.col); if (!cur || a.row > cur.row) cols.set(a.col, a); }
    const shooters = [...cols.values()];
    let s = rng.pick(shooters);
    if (rng.chance(Math.min(0.6, 0.15 + this.lvl() * 0.07) + 0.15 * this.late())) {
      s = shooters.reduce((best, a) => (Math.abs(a.img.x - this.player.x) < Math.abs(best.img.x - this.player.x) ? a : best), s);
    }
    const img = this.add.image(s.img.x, s.img.y + 24, 'bomb').setScale(0.55).setDepth(8);
    this.bombs.push({ img, vy: (330 + Math.min(10, this.lvl()) * 25 + 80 * this.late()) * this.tune.bombSpeed });
    this.sfxAt('bomb', s.img.x, { volume: 0.18 });
  }

  /**
   * The bounty ship's worth when hit: 300 as it enters, falling in steps of 50 to 100 as it crosses
   * (the share of its path still ahead of it, rounded to quarters).
   */
  private bountyValue(): number {
    const u = this.ufo;
    if (!u) return BOUNTY_MIN;
    const path = FW + 140;
    const ahead = u.vx > 0 ? (FW + 70 - u.img.x) / path : (u.img.x + 70) / path;
    return BOUNTY_MIN + 50 * Math.round(4 * Phaser.Math.Clamp(ahead, 0, 1));
  }

  // ---------- loop ----------
  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    const width = FW;
    const c = this.controls;
    this.fireCd -= dt;
    this.invuln = Math.max(0, this.invuln - dt);

    // player: stick or arrows (speed scales with the push), A / Space fires
    if (!this.dead) {
      const move = c.axisX * 480 * dt;
      const wantFire = c.a;
      this.player.x = Phaser.Math.Clamp(this.player.x + move, 40, width - 40);
      if (wantFire) this.fire();
      this.player.setAlpha(this.invuln > 0 ? (Math.floor(this.elapsed * 12) % 2 ? 0.3 : 1) : 1);
    }
    this.player.update(dt);

    // formation march (speeds up as the fleet thins out)
    const alive = this.living().length;
    if (this.frozen > 0) this.frozen -= dt;
    else if (alive && !this.clearing) {
      this.stepCd -= dt;
      if (this.stepCd <= 0) {
        const speedUp = 1 - Math.min(0.45, (this.lvl() - 1) * 0.07) - 0.1 * this.late();
        this.stepCd = (0.035 + 0.6 * (alive / (ROWS * COLS))) * speedUp * this.tune.march;
        this.marchStep();
      }
      this.bombCd -= dt;
      if (this.bombCd <= 0) {
        this.bombCd = (Math.max(0.3, 1.25 - this.lvl() * 0.1) - 0.08 * this.late()) * (0.6 + Math.random() * 0.8) * this.tune.bombs;
        this.dropBomb();
      }
    }

    // player shots
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      const y0 = s.img.y;
      s.img.y += s.vy * dt;
      let hit = s.img.y < 60;
      if (!hit && this.sweepBunker(s.img.x, y0, s.img.y, 1) !== null) hit = true;
      if (!hit) for (const a of this.aliens) {
        if (a.alive && Math.abs(a.img.x - s.img.x) < 24 && s.img.y < a.img.y + 22 && y0 > a.img.y - 22) { this.killAlien(a); hit = true; break; }
      }
      if (!hit) for (let j = this.bombs.length - 1; j >= 0; j--) {
        const b = this.bombs[j];
        if (Math.abs(b.img.x - s.img.x) < 14 && Math.abs(b.img.y - s.img.y) < 30) {
          burst(this, b.img.x, b.img.y, [0xffffff, 0xec3013], 10, 160);
          this.addScore(5, b.img.x, b.img.y);
          this.sfxAt('clink', b.img.x, { volume: 0.45 });
          b.img.destroy(); this.bombs.splice(j, 1); hit = true; break;
        }
      }
      if (!hit && this.ufo && Math.abs(this.ufo.img.x - s.img.x) < 46 && Math.abs(this.ufo.img.y - s.img.y) < 30) {
        const pts = this.bountyValue();
        this.addScore(pts, this.ufo.img.x, this.ufo.img.y);
        popup(this, this.ufo.img.x, this.ufo.img.y + 50, t('mystery'), '#ff4fa3', 20);
        burst(this, this.ufo.img.x, this.ufo.img.y, [0xff4fa3, 0xffd23f, 0xffffff], 40, 380);
        shake(this, 0.012, 200);
        this.stopUfoLoop();
        this.sfxAt('ufo-kill', this.ufo.img.x, { volume: 0.8 });
        this.sfxAt('ufo-coins', this.ufo.img.x, { volume: 0.6, delay: 0.15 });
        this.ufo.img.destroy(); this.ufo = null; hit = true;
      }
      if (hit) { s.img.destroy(); this.shots.splice(i, 1); }
    }

    // alien bombs
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      const y0 = b.img.y;
      b.img.y += b.vy * dt;
      b.img.angle += 360 * dt;
      let hit = b.img.y > GROUND_Y;
      if (hit) burst(this, b.img.x, GROUND_Y, [SHIELD_CYAN, 0xec3013], 6, 100);
      if (!hit && this.sweepBunker(b.img.x, y0, b.img.y, 2) !== null) hit = true;
      if (!hit && !this.dead && Math.abs(b.img.x - this.player.x) < 30 && Math.abs(b.img.y - this.player.y) < 22) {
        if (this.invuln <= 0) {
          hit = true;
          this.playerHit();
          if (this.bombs[i] !== b) break;   // respawn cleared every bomb
        }
      }
      if (hit && this.bombs[i] === b) { b.img.destroy(); this.bombs.splice(i, 1); }
    }

    // the bounty ship
    if (this.ufo) {
      this.ufo.img.x += this.ufo.vx * dt;
      this.ufo.img.y = 135 + Math.sin(this.elapsed * 5) * 6;
      if (this.ufo.img.x < -90 || this.ufo.img.x > width + 90) { this.ufo.img.destroy(); this.ufo = null; this.stopUfoLoop(); }
    } else if (!this.clearing && alive >= 6) {
      this.ufoCd -= dt;
      if (this.ufoCd <= 0) {
        this.ufoCd = rng.int(15, 25);
        const fromLeft = rng.chance(0.5);
        const img = this.add.image(fromLeft ? -70 : width + 70, 135, 'mystery').setScale(0.7).setDepth(6);
        this.ufo = { img, vx: (fromLeft ? 1 : -1) * (170 + this.lvl() * 10) };
        this.startUfoLoop();
      }
    }
  }
}
