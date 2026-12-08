import Phaser from 'phaser';
import { ArcadeScene, burst, shake, popup, txt, t, rng, hudChip, HUD_ROW2_Y, showKeyHelp } from '@core';
import { FW, FH, FieldFrame, sidePanels } from './frame';
import { legendLayout, paintGarden, roundLayout, signLayout } from './sides';
import {
  type Kind, ANIMALS, XS, YS, GRASS, POP_MS, buildScenery, makeHole, makeMalletTexture, raiseCritter, lowerCritter, swingMallet,
} from './view';

export { ANIMALS };
interface Hole {
  i: number;
  x: number;
  y: number;
  img: Phaser.GameObjects.Image;
  label?: Phaser.GameObjects.Text;
  kind: Kind | null;
  up: boolean;          // fully or partly out and hittable
  hit: boolean;
  timer?: Phaser.Time.TimerEvent;
  fuse?: Phaser.GameObjects.Particles.ParticleEmitter;
}

const ROUND_TIME = 30;
const MAX_LIVES = 3;
// The target rises by 4 a round up to round 8 (38), then by 2 a round up to QUOTA_CAP (round 14).
// From round 8 the spawn rate is at its floor and about 75 animals pop up in a round, so the cap
// leaves a third of them as room for misses and every round stays clearable.
const QUOTA_CAP = 50;
export const quotaFor = (round: number): number =>
  round <= 8 ? 10 + (round - 1) * 4 : Math.min(QUOTA_CAP, 38 + (round - 8) * 2);

// keyboard: three ways to reach each hole (index 0 = top-left)
const KEYS_LETTERS = ['Q', 'W', 'E', 'A', 'S', 'D', 'Z', 'X', 'C'];
const KEYS_NUMPAD = ['NUMPAD_SEVEN', 'NUMPAD_EIGHT', 'NUMPAD_NINE', 'NUMPAD_FOUR', 'NUMPAD_FIVE', 'NUMPAD_SIX', 'NUMPAD_ONE', 'NUMPAD_TWO', 'NUMPAD_THREE'];
const KEYS_DIGITS = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE'];


/**
 * Flash that never fully covers the view (the core camera flash starts opaque), over the field:
 * the whole screen in portrait, the framed field in landscape (frame.ts).
 */
function softFlash(scene: Phaser.Scene, color: number, ms = 120): void {
  const r = scene.add.rectangle(0, 0, FW, FH, color, 0.4).setOrigin(0).setDepth(8000);
  scene.tweens.add({ targets: r, alpha: 0, duration: ms * 2, onComplete: () => r.destroy() });
}

export class PlayScene extends ArcadeScene {
  private holes: Hole[] = [];
  private mallet!: Phaser.GameObjects.Image;
  private cursor!: Phaser.GameObjects.Ellipse;
  private barFill!: Phaser.GameObjects.Graphics;
  private barText!: Phaser.GameObjects.Text;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private leaves!: Phaser.GameObjects.Particles.ParticleEmitter;
  private round = 0;
  private quota = 0;
  private hits = 0;
  private timeLeft = 0;
  private lives = MAX_LIVES;
  private combo = 0;
  private spawnCd = 0;
  private playing = false;
  private cursorIdx = 4;
  private lastTick = 0;
  /** Landscape: the field framed in the middle, the HUD and two garden signs beside it (frame.ts, sides.ts). */
  private frame!: FieldFrame;
  private barW = 380;
  private roundText: Phaser.GameObjects.Text | null = null;

  createGame(): void {
    // the field keeps its 720 × 1280 world in both orientations; landscape frames it (frame.ts)
    const width = FW, height = FH;
    this.frame = new FieldFrame(this);
    const land = this.frame.land;
    this.roundText = null;
    this.holes = [];
    this.round = 0; this.quota = 0; this.hits = 0; this.timeLeft = ROUND_TIME; this.lives = MAX_LIVES;
    this.combo = 0; this.spawnCd = 0; this.playing = false; this.cursorIdx = 4; this.lastTick = 0;

    this.buildScenery(width, height);

    makeMalletTexture(this);

    const touch = this.sys.game.device.input.touch;
    for (let i = 0; i < 9; i++) {
      const x = XS[i % 3], y = YS[Math.floor(i / 3)];
      const img = makeHole(this, x, y);
      const hole: Hole = { i, x, y, img, kind: null, up: false, hit: false };
      if (!touch) {
        // landscape: on the screen at the hole's spot, at screen size, so it reads as on a phone
        hole.label = land
          ? txt(this, this.frame.screenX(x + 96), this.frame.screenY(y + 40), KEYS_LETTERS[i], { title: true, size: 16, color: '#ffffff' }).setAlpha(0.7).setScrollFactor(0).setDepth(3)
          : txt(this, x + 92, y + 40, KEYS_LETTERS[i], { title: true, size: 16, color: '#ffffff' }).setAlpha(0.55).setDepth(3);
      }
      this.holes.push(hole);
    }

    this.cursor = this.add.ellipse(XS[1], YS[1], 220, 96).setStrokeStyle(5, 0xffd23f, 0.9).setDepth(1.5).setVisible(false);
    this.mallet = this.add.image(0, 0, 'wm-mallet').setOrigin(0.5, 1).setDepth(30).setVisible(false);
    this.sparks = this.add.particles(0, 0, 'wm-spark', {
      speed: { min: 120, max: 320 }, scale: { start: 0.16, end: 0 }, lifespan: 450, blendMode: 'ADD',
      tint: [0xffd23f, 0xffffff], emitting: false,
    }).setDepth(25);
    this.leaves = this.add.particles(0, 0, 'wm-leaf', {
      speed: { min: 60, max: 200 }, angle: { min: 200, max: 340 }, gravityY: 500, rotate: { min: 0, max: 360 },
      scale: { start: 0.5, end: 0.2 }, lifespan: 700, emitting: false,
    }).setDepth(25);

    if (land) this.buildSides();
    else {
      // HUD: lives as the HUD's hearts; row 2: the round and the target bar in a chip
      hudChip(this, width / 2, HUD_ROW2_Y, { align: 'center', minWidth: 420, height: 44 });
      this.barW = 380;
      this.barFill = this.add.graphics({ x: width / 2 - 190, y: HUD_ROW2_Y - 11 }).setDepth(9001);
      this.barText = txt(this, width / 2, HUD_ROW2_Y + 1, '', { size: 20 }).setDepth(9002);
    }

    // input: tap a hole (the pointer in field units: landscape maps it through the field's zoom)
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.x > this.scale.width - 130 && p.y < 130) return;
      const q = this.frame.toField(p);
      for (const h of this.holes) {
        if (Math.abs(q.x - h.x) < 105 && q.y > h.y - 175 && q.y < h.y + 70) { this.whack(h); return; }
      }
    });
    const kb = this.input.keyboard;
    for (const keys of [KEYS_LETTERS, KEYS_NUMPAD, KEYS_DIGITS]) {
      keys.forEach((k, i) => kb?.on(`keydown-${k}`, (e: KeyboardEvent) => { if (!e.repeat) this.whack(this.holes[i]); }));
    }
    const move = (dx: number, dy: number) => {
      const c = this.cursorIdx % 3, r = Math.floor(this.cursorIdx / 3);
      this.cursorIdx = Phaser.Math.Clamp(r + dy, 0, 2) * 3 + Phaser.Math.Clamp(c + dx, 0, 2);
      const h = this.holes[this.cursorIdx];
      this.cursor.setVisible(true).setPosition(h.x, h.y);
    };
    kb?.on('keydown-LEFT', () => move(-1, 0));
    kb?.on('keydown-RIGHT', () => move(1, 0));
    kb?.on('keydown-UP', () => move(0, -1));
    kb?.on('keydown-DOWN', () => move(0, 1));
    for (const k of ['SPACE', 'ENTER']) kb?.on(`keydown-${k}`, (e: KeyboardEvent) => { if (!e.repeat) { this.cursor.setVisible(true); this.whack(this.holes[this.cursorIdx]); } });

    this.updateHud();
    // desktop: the keys once, along the bottom (main.ts keyHelp); landscape: under the right sign
    if (land) {
      const r = signLayout(this.scale.width, this.scale.height, this.frame.screen).right;
      showKeyHelp(this, { x: r.x + r.w / 2, maxW: r.w, bottom: 40 });
    } else showKeyHelp(this, { bottom: 24 });
    this.startRound();
  }

  /**
   * Landscape: the garden beside the field; the left sign carries the round, its target bar and
   * count (portrait's row-2 chip), the right sign what each critter is worth.
   */
  private buildSides(): void {
    const { width, height } = this.scale;
    sidePanels(this, 'wm-sides', this.frame.screen, -1000, paintGarden(this, true));
    const S = signLayout(width, height, this.frame.screen);
    const R = roundLayout(S.left), D = -990, ink = '#2a1606';
    const cx = S.left.x + S.left.w / 2;
    this.roundText = txt(this, cx, R.titleY, '', { title: true, size: 38, color: '#b03a1e', stroke: '#fff3d6', strokeThickness: 5, shadow: false }).setScrollFactor(0).setDepth(D);
    this.barW = R.barW;
    this.barFill = this.add.graphics({ x: R.barX, y: R.barY - 13 }).setScrollFactor(0).setDepth(D);
    this.barText = txt(this, cx, R.countY, '', { title: true, size: 26, color: ink, strokeThickness: 0, shadow: false }).setScrollFactor(0).setDepth(D);
    const L = legendLayout(S.right);
    const rows: [string, number, string, string][] = [
      ['wm-bear', 0, '10', ink], ['wm-pig', 0xffe27a, '50', '#a8650a'], ['wm-bomb', 0x4a4a5a, t('lgBomb'), '#b3261e'], ['', 0, t('lgCombo'), '#1f6fb0'],
    ];
    rows.forEach(([key, tint, label, color], i) => {
      const y = L.rows[i];
      if (key) {
        const img = this.add.image(L.iconX, y, key).setScrollFactor(0).setDepth(D);
        img.setScale(52 / img.width);
        if (tint) img.setTint(tint);
      }
      txt(this, key ? L.textX : S.right.x + S.right.w / 2, y, label, { title: true, size: 24, color, strokeThickness: 0, shadow: false })
        .setOrigin(key ? 0 : 0.5, 0.5).setScrollFactor(0).setDepth(D);
    });
  }

  private buildScenery(_width: number, _height: number): void {
    this.cameras.main.setBackgroundColor(GRASS);
    buildScenery(this);
  }

  private updateHud(): void {
    this.hud.setRight(`${t('time')} ${Math.max(0, Math.ceil(this.timeLeft))}`);
    this.hud.setLives(this.lives, MAX_LIVES);
    const f = this.quota ? Math.min(1, this.hits / this.quota) : 0;
    const W = this.barW;
    if (this.roundText) {
      // landscape: the left sign, a thicker bar in a wooden slot
      this.roundText.setText(`${t('round')} ${Math.max(1, this.round)}`);
      this.barFill.clear().fillStyle(0x7a4a22, 1).fillRoundedRect(-4, -4, W + 8, 34, 17).fillStyle(0x3a2210, 1).fillRoundedRect(0, 0, W, 26, 13);
      if (f > 0) this.barFill.fillStyle(f >= 1 ? 0xffd23f : 0x5dff7a, 1).fillRoundedRect(0, 0, Math.max(26, W * f), 26, 13);
      this.barText.setText(`${t('target')} ${Math.min(this.hits, this.quota)}/${this.quota}`);
      return;
    }
    this.barFill.clear().fillStyle(0x000000, 0.25).fillRoundedRect(0, 0, W, 22, 11);
    if (f > 0) this.barFill.fillStyle(f >= 1 ? 0xffd23f : 0x5dff7a, 0.95).fillRoundedRect(0, 0, Math.max(22, W * f), 22, 11);
    this.barText.setText(`${t('round')} ${Math.max(1, this.round)}  ·  ${t('target')} ${Math.min(this.hits, this.quota)}/${this.quota}`);
  }

  /**
   * A banner at field (x, y), `dy` lower: on the field in portrait; landscape: on the screen at the
   * same spot and at screen size (0.8 of portrait's, `dy` too), so it reads as well as on a phone
   * (the field is shown at 0.5625 there).
   */
  private banner(x: number, y: number, s: string, size: number, color: string, wrap?: number, dy = 0): Phaser.GameObjects.Text {
    if (!this.frame.land) return txt(this, x, y + dy, s, { title: true, size, color, wrap }).setDepth(60);
    return txt(this, this.frame.screenX(x), this.frame.screenY(y) + dy * 0.8, s, { title: true, size: Math.round(size * 0.8), color, wrap: wrap && 560 }).setScrollFactor(0).setDepth(60);
  }

  /** Pans by where it happens on the screen (landscape: through the field's frame). */
  sfxAt(key: string, x: number, config?: Parameters<ArcadeScene['sfxAt']>[2]): void {
    super.sfxAt(key, this.frame ? this.frame.screenX(x) : x, config);
  }

  // ---------- rounds ----------
  private startRound(): void {
    const width = FW, height = FH;
    this.round++;
    this.quota = quotaFor(this.round);
    this.hits = 0;
    this.timeLeft = ROUND_TIME;
    this.playing = false;
    this.updateHud();
    const banner = this.banner(width / 2, height * 0.32, `${t('round')} ${this.round}`, 50, '#ffd23f').setScale(0.3);
    const sub = this.banner(width / 2, height * 0.32, `${t('target')}: ${this.quota}`, 24, '#f3f2f2', undefined, 70).setAlpha(0);
    this.tweens.add({ targets: banner, scale: 1, duration: 350, ease: 'Back.easeOut' });
    this.tweens.add({ targets: sub, alpha: 1, duration: 300, delay: 200 });
    this.time.delayedCall(1300, () => {
      banner.setText(t('go')).setColor('#5dff7a');
      sub.destroy();
      this.sfx('go', { volume: 0.5 });
      this.tweens.add({ targets: banner, scale: 1.4, alpha: 0, duration: 450, delay: 250, onComplete: () => banner.destroy() });
      this.playing = true;
      this.spawnCd = 0.3;
    });
  }

  private endRound(): void {
    this.playing = false;
    for (const h of this.holes) this.hide(h, true);
    const width = FW, height = FH;
    if (this.hits >= this.quota) {
      const bonus = 50 * this.round + this.lives * 20;
      this.addScore(bonus);
      this.sfx('clear', { volume: 0.65, exact: true });
      softFlash(this, 0xffffff, 120);
      const b = this.banner(width / 2, height * 0.32, t('roundClear'), 40, '#5dff7a', width - 60).setScale(0.3);
      const s = this.banner(width / 2, height * 0.32, `${t('bonus')} +${bonus}`, 24, '#ffd23f', undefined, 70);
      this.tweens.add({ targets: b, scale: 1, duration: 350, ease: 'Back.easeOut' });
      burst(this, width / 2, height * 0.32, [0x5dff7a, 0xffd23f, 0xffffff], 40, 450);
      this.time.delayedCall(1700, () => {
        b.destroy(); s.destroy();
        if (!this.isOver) this.startRound();
      });
    } else {
      this.endGame({ title: t('timeUp'), delay: 700 });
    }
  }

  // ---------- moles ----------
  private pop(): void {
    const free = this.holes.filter((h) => h.kind === null);
    const r = this.round;
    const maxUp = Math.min(4, 1 + Math.ceil(r / 2));
    if (!free.length || 9 - free.length >= maxUp) return;
    const h = rng.pick(free);
    const bombChance = Math.min(0.3, 0.1 + 0.035 * (r - 1));
    const kind: Kind = rng.chance(bombChance) ? 'bomb' : rng.chance(0.08) ? 'gold' : 'animal';
    h.kind = kind; h.hit = false; h.up = true;
    h.fuse = raiseCritter(this, h.img, h.x, h.y, kind, kind === 'bomb' ? '' : rng.pick(ANIMALS), 3);
    if (kind === 'gold') this.sparks.explode(10, h.x, h.y - 60);
    this.sfxAt(rng.pick(['pop1', 'pop2']), h.x, { volume: 0.3, rate: kind === 'bomb' ? 0.8 : 0.9 + Math.random() * 0.2 });
    const upTime = Math.max(0.5, 1.25 - 0.1 * (r - 1)) * (kind === 'gold' ? 0.7 : kind === 'bomb' ? 1.4 : 1) * rng.int(85, 115) / 100;
    h.timer = this.time.delayedCall(POP_MS + upTime * 1000, () => this.hide(h, false));
  }

  private hide(h: Hole, silent: boolean): void {
    if (h.kind === null) return;
    const escaped = !h.hit && h.kind !== 'bomb' && !silent;
    h.timer?.remove();
    h.timer = undefined;
    h.fuse?.destroy();
    h.fuse = undefined;
    h.up = false;
    lowerCritter(this, h.img, h.y, () => { h.kind = null; });
    if (escaped) this.combo = 0;
  }

  private swing(h: Hole): void {
    swingMallet(this, this.mallet, h.x, h.y);
    this.sfxAt('swish', h.x, { volume: 0.25 });
  }

  private whack(h: Hole): void {
    if (this.isOver) return;
    this.swing(h);
    if (!this.playing || h.hit) return;
    if (!h.up || h.kind === null) {
      // whiffed: dirt puff, combo lost
      this.leaves.explode(4, h.x, h.y);
      this.combo = 0;
      return;
    }
    h.hit = true;
    h.timer?.remove();
    const img = h.img;
    if (h.kind === 'bomb') {
      this.explode(h);
      return;
    }
    this.combo++;
    this.hits++;
    const mult = Math.min(4, 1 + Math.floor(this.combo / 5));
    const pts = (h.kind === 'gold' ? 50 : 10) * mult;
    this.addScore(pts, h.x, h.y - 150);
    if (mult > 1 && this.combo % 5 === 0) {
      popup(this, h.x, h.y - 210, `${t('combo')} x${mult}`, '#3ee6ff', 22);
      this.sfx('combo', { volume: 0.5, rate: 1 + (mult - 2) * 0.12, exact: true });
    }
    this.sfxAt(rng.pick(['whack1', 'whack2', 'whack3']), h.x, { volume: 0.6 });
    if (h.kind === 'gold') { this.sfxAt('gold', h.x, { volume: 0.5 }); this.sparks.explode(18, h.x, h.y - 50); }
    this.sparks.explode(8, h.x, h.y - 60);
    this.leaves.explode(5, h.x, h.y);
    shake(this, 0.004, 80);
    // squash, flash, then retreat
    this.tweens.killTweensOf(img);
    const sx = img.scaleX;
    img.setTintFill(0xffffff);
    this.time.delayedCall(60, () => { if (h.kind && h.kind !== 'bomb') { img.clearTint(); if (h.kind === 'gold') img.setTint(0xffe27a); } });
    this.tweens.add({ targets: img, scaleY: sx * 0.65, scaleX: sx * 1.2, y: img.y + 18, duration: 80, yoyo: true });
    this.time.delayedCall(200, () => this.hide(h, true));
    this.updateHud();
    if (this.hits === this.quota) {
      this.sfx('quota', { volume: 0.45 });
      this.tweens.add({ targets: this.barText, scale: 1.4, duration: 120, yoyo: true });
    }
  }

  private explode(h: Hole): void {
    const { x, y } = h;
    h.fuse?.destroy(); h.fuse = undefined;
    this.tweens.killTweensOf(h.img);
    h.img.setVisible(false);
    h.kind = null; h.up = false;
    const smoke = this.add.particles(x, y - 50, 'wm-smoke', {
      speed: { min: 40, max: 170 }, scale: { start: 0.3, end: 0.7 }, alpha: { start: 0.7, end: 0 }, lifespan: 750, tint: 0x444444, emitting: false,
    }).setDepth(26);
    smoke.explode(10);
    this.time.delayedCall(900, () => smoke.destroy());
    burst(this, x, y - 50, [0xffd23f, 0xec3013, 0xff8c00], 40, 450);
    popup(this, x, y - 160, t('boom'), '#ec3013', 32);
    this.sfxAt('boom', x, { volume: 0.75 });
    this.sfxAt('hurt', x, { volume: 0.45 });
    shake(this, 0.025, 320);
    softFlash(this, 0xec3013, 160);
    this.lives--;
    this.combo = 0;
    this.addScore(-20);
    this.updateHud();
    if (this.lives <= 0) {
      this.playing = false;
      this.endGame({ delay: 900 });
    }
  }

  updateGame(_time: number, delta: number): void {
    if (!this.playing) return;
    const dt = delta / 1000;
    this.timeLeft -= dt;
    const sec = Math.ceil(this.timeLeft);
    if (sec !== this.lastTick) {
      this.lastTick = sec;
      this.updateHud();
      // the last five seconds tick a little higher each time
      if (sec <= 5 && sec > 0) this.sfx('tick', { volume: 0.4, rate: 1 + (5 - sec) * 0.06, exact: true });
    }
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.updateHud();
      this.endRound();
      return;
    }
    this.spawnCd -= dt;
    if (this.spawnCd <= 0) {
      this.pop();
      if (this.round >= 4 && rng.chance(0.25)) this.pop();
      this.spawnCd = Math.max(0.32, 0.95 - 0.09 * (this.round - 1)) * rng.int(80, 120) / 100;
    }
  }
}
