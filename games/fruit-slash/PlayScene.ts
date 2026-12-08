import Phaser from 'phaser';
import { ArcadeScene, Controls, burst, shake, txt, t, rng, hudChip, hudRightEdge, HUD_ROW_Y, showKeyHelp } from '@core';
import {
  FRUITS, ICE, STAR, makeFruitTextures, type FruitKind, type Pt, type Piece, BOARD_W as W, BOARD_H as H, G,
  drawBoard, toss, itemSprite, fusePoint, splitFruit, paintTrail, distToSegment,
} from './art';
import { type FieldFrame, framePlay, toField } from './frame';
import { type SidePanels, buildPanels, panelWave, panelSliced } from './panels';

const MIN_SPEED = 260;          // px/s the blade must move to cut
const MAX_MISSES = 3;
const MARK_SCALE = 0.6;   // the X marks in the HUD chip
const KB_SLASH = 0.7;           // seconds one Space press keeps the keyboard blade cutting

interface Item {
  img: Phaser.GameObjects.Image;
  kind: FruitKind | null;       // null = bomb
  vx: number;
  vy: number;
  spin: number;
  r: number;
  glow?: Phaser.GameObjects.Image;
  fuse?: Phaser.GameObjects.Particles.ParticleEmitter;
}


export class PlayScene extends ArcadeScene {
  private controls!: Controls;
  private items: Item[] = [];
  private pieces: Piece[] = [];
  private trail: Pt[] = [];
  /** Last blade point for cutting; unlike the trail it is not aged out, so a slow frame or a
   *  sparse stream of move events cannot drop the segment that should cut. */
  private lastPt: Pt | null = null;
  private trailG!: Phaser.GameObjects.Graphics;
  private blade!: Phaser.GameObjects.Image;
  private bx = W / 2;
  private by = H * 0.6;
  private kbMode = false;
  private pointerDown = false;
  private kbSlash = false;
  private kbHeld = 0;
  private strokeHits = 0;
  private strokeX = 0;
  private strokeY = 0;
  private lastHit = 0;
  private misses = 0;
  private missMarks: Phaser.GameObjects.Image[] = [];
  private wave = 0;
  private waveTimer = 1.2;
  private sinceWave = 0;
  private waveDur = 2;
  private pending = 0;
  private freeze = 0;
  private freezeTint!: Phaser.GameObjects.Rectangle;
  private dead = false;
  private sliced = 0;
  private bestCombo = 0;
  private frame!: FieldFrame;
  private panels: SidePanels | null = null;

  createGame(): void {
    // the 720 x 1280 board: the whole screen on a phone, framed between side panels in landscape (frame.ts)
    this.frame = framePlay(this);
    this.panels = null;
    makeFruitTextures(this);
    this.items = []; this.pieces = []; this.trail = []; this.lastPt = null;
    this.bx = W / 2; this.by = H * 0.6; this.kbMode = false; this.pointerDown = false; this.kbSlash = false; this.kbHeld = 0;
    this.strokeHits = 0; this.lastHit = 0; this.misses = 0; this.wave = 0; this.waveTimer = 1.2; this.sinceWave = 0;
    this.waveDur = 2; this.pending = 0; this.freeze = 0; this.dead = false; this.sliced = 0; this.bestCombo = 0;

    this.drawBackground();
    this.freezeTint = this.add.rectangle(0, 0, W, H, 0x5ee8ff, 0).setOrigin(0).setDepth(40);
    this.trailG = this.add.graphics().setDepth(60);
    this.blade = this.add.image(this.bx, this.by, 'blade').setDepth(61).setVisible(false);

    this.missMarks = [];
    for (let i = 0; i < MAX_MISSES; i++) {
      const m = this.add.image(0, 0, 'xmark').setScale(MARK_SCALE).setTint(0x8a8a9a).setData('chipWidth', 52 * MARK_SCALE);
      this.missMarks.push(m);
    }
    // the misses left, as X marks in a chip in the right slot of the HUD
    hudChip(this, hudRightEdge(this), HUD_ROW_Y, { align: 'right', items: this.missMarks });

    this.controls = new Controls(this);
    // the blade follows the finger in board units (in landscape through the framed board's zoom)
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.dead) return;
      this.pointerDown = true;
      this.kbMode = false;
      this.blade.setVisible(false);
      this.endStroke();
      const q = toField(this.frame, p);
      this.trail = [{ x: q.x, y: q.y, t: this.time.now }];
      this.lastPt = this.trail[0];
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.pointerDown || !p.isDown || this.dead) return;
      const q = toField(this.frame, p);
      this.addPoint(q.x, q.y);
    });
    const up = () => { this.pointerDown = false; this.lastPt = null; this.endStroke(); };
    this.input.on('pointerup', up);
    this.input.on('pointerupoutside', up);

    if (this.frame.land) {
      this.panels = buildPanels(this, this.frame);
      panelWave(this.panels, 0);
      panelSliced(this.panels, 0, 0);
    }
    const hint = this.onScreen(txt(this, this.sx(W / 2), this.sy(H * 0.42), t('startHint'), { size: this.frame.land ? 30 : 32, color: '#ffffff', wrap: this.frame.land ? 520 : 620 }).setDepth(80));
    this.tweens.add({ targets: hint, alpha: 0, delay: 3200, duration: 600, onComplete: () => hint.destroy() });
    showKeyHelp(this);   // desktop: the keys once, along the bottom (main.ts keyHelp)
    this.hud.setCenter('');
    this.hud.setRight('');
  }

  private drawBackground(): void {
    drawBoard(this, 0);
  }

  // ---------------------------------------------------------------- spawning

  /**
   * Second stage of the ramp: 0 up to wave 23 (where the item count, bomb chance and simulation speed
   * have all hit their first caps), then rising toward 1 (0.63 at wave 31, 0.86 at wave 39). It pushes
   * the bomb chance and the simulation speed toward a fixed ceiling, so long runs keep getting harder.
   */
  private late(): number {
    return 1 - Math.exp(-Math.max(0, this.wave - 23) / 8);
  }

  private launchWave(): void {
    this.wave++;
    this.sinceWave = 0;
    const w = this.wave;
    const frenzy = w % 6 === 0;
    let n = frenzy ? Math.min(12, 5 + Math.floor(w / 3)) : Math.min(8, 1 + Math.floor(w * 0.55));
    const bombP = frenzy || w < 3 ? 0 : Math.min(0.3, 0.06 + w * 0.018) + 0.08 * this.late();
    const stream = !frenzy && w > 2 && rng.chance(0.4);
    const kinds: Array<FruitKind | null> = [];
    for (let i = 0; i < n; i++) kinds.push(rng.chance(bombP) ? null : rng.pick(FRUITS));
    if (!kinds.some((k) => k !== null)) kinds[0] = rng.pick(FRUITS);
    if (w >= 4 && rng.chance(0.1)) kinds.push(STAR);
    if (w >= 5 && this.freeze <= 0 && rng.chance(0.12)) kinds.push(ICE);
    n = kinds.length;
    if (frenzy) this.banner(t('frenzy'), '#ff4fa3');
    if (this.panels) panelWave(this.panels, w);
    const step = frenzy ? 0.12 : stream ? Math.max(0.16, 0.34 - w * 0.008) : 0.06;
    const fromLeft = rng.chance(0.5);
    kinds.forEach((k, i) => {
      this.pending++;
      this.time.delayedCall(i * step * 1000 + rng.int(0, 60), () => {
        this.pending--;
        if (this.dead) return;
        const x0 = stream ? 110 + (((fromLeft ? i : n - 1 - i) * 90) % 500) : rng.int(110, 610);
        this.spawn(k, x0, frenzy);
      });
    });
    this.waveDur = Math.max(1.0, 2.8 - w * 0.07) + n * step;
    this.waveTimer = Math.max(0.3, 1.0 - w * 0.03);
  }

  private spawn(kind: FruitKind | null, x0: number, frenzy: boolean): void {
    const r = kind ? kind.r : 46;
    const apex = rng.int(frenzy ? 240 : 200, frenzy ? 480 : 560);
    const target = Phaser.Math.Clamp(x0 + rng.int(-260, 260), 120, 600);
    const { y0, vx, vy } = toss(r, x0, apex, target);
    const { img, glow, fuse } = itemSprite(this, kind, x0, y0, 20);
    const it: Item = { img, kind, vx, vy, spin: rng.int(-200, 200), r, glow, fuse };
    if (!kind) this.sfxAt('fuse', x0, { volume: 0.35 });
    else this.sfxAt('toss', x0, { volume: 0.25 });
    this.items.push(it);
  }

  // ---------------------------------------------------------------- blade

  private addPoint(x: number, y: number): void {
    const now = this.time.now;
    const prev = this.lastPt;
    const pt = { x, y, t: now };
    this.trail.push(pt);
    this.lastPt = pt;
    if (!prev) return;
    const len = Math.hypot(x - prev.x, y - prev.y);
    const dt = Math.max(8, now - prev.t) / 1000;
    if (len < 2 || len / dt < MIN_SPEED) return;
    this.cutAlong(prev.x, prev.y, x, y);
  }

  private cutAlong(x1: number, y1: number, x2: number, y2: number): void {
    const pad = this.kbMode ? 34 : 8;
    const ang = Math.atan2(y2 - y1, x2 - x1);
    for (const it of [...this.items]) {
      if (!it.img.active) continue;
      const d = distToSegment(it.img.x, it.img.y, x1, y1, x2, y2);
      if (d > it.r * 0.9 + pad) continue;
      if (!it.kind) { this.hitBomb(it); return; }
      this.slice(it, ang);
    }
  }

  private endStroke(): void {
    if (this.strokeHits >= 3) {
      const n = this.strokeHits;
      const bonus = n * 10 * (n - 2);
      this.addScore(bonus);
      this.bestCombo = Math.max(this.bestCombo, n);
      const x = Phaser.Math.Clamp(this.strokeX, 160, W - 160), y = Phaser.Math.Clamp(this.strokeY - 60, 200, H - 200);
      const c = this.onScreen(txt(this, this.sx(x), this.sy(y), `${t('combo')} x${n}\n+${bonus}`, { title: true, size: 30, color: '#ffd23f', strokeThickness: 8 }).setDepth(90).setScale(0.3));
      this.tweens.add({ targets: c, scale: 1, duration: 260, ease: 'Back.easeOut' });
      this.tweens.add({ targets: c, y: c.y - 80, alpha: 0, delay: 650, duration: 450, onComplete: () => c.destroy() });
      if (this.panels) panelSliced(this.panels, this.sliced, this.bestCombo);
      this.sfx('combo', { volume: 0.7 });
      shake(this, 0.004 * Math.min(4, n - 1), 160);
    }
    this.strokeHits = 0;
  }

  // ---------------------------------------------------------------- hits

  private slice(it: Item, ang: number): void {
    const k = it.kind!;
    const { x, y } = it.img;
    this.removeItem(it);
    this.sliced++;
    // two halves fly apart across the cut line, a slash streak, a juice splat on the board
    this.pieces.push(...splitFruit(this, k, x, y, ang, it.vx, it.vy, 22, () => rng.int(120, 260)));
    burst(this, x, y, [k.juice, k.flesh, 0xffffff], 18, 300);

    const crit = k !== ICE && rng.chance(0.1);
    let pts = k.pts;
    if (crit) {
      pts += 40;
      const c = this.onScreen(txt(this, this.sx(x), this.sy(y - 70), t('critical'), { title: true, size: 26, color: '#ff4fa3', strokeThickness: 8 }).setDepth(90));
      this.tweens.add({ targets: c, y: c.y - 70, alpha: 0, duration: 900, ease: 'Cubic.easeOut', onComplete: () => c.destroy() });
      burst(this, x, y, [0xff4fa3, 0xffd23f, 0xffffff], 28, 480);
      this.boardFlash(80, 0.18);
      this.sfxAt('crit', x, { volume: 0.6 });
    }
    this.addScore(pts, x, y - 30);
    this.sfxAt(rng.pick(['slice1', 'slice2', 'slice3']), x, { volume: 0.55 });
    this.sfxAt('squish', x, { volume: 0.5 });

    if (k === ICE) {
      this.freeze = 4.5;
      this.freezeTint.setFillStyle(0x5ee8ff, 0.18);
      this.banner(t('freeze'), '#5ee8ff');
      this.sfx('freeze', { volume: 0.7 });
    }
    if (k === STAR) {
      burst(this, x, y, [0xffd23f, 0xffffff], 36, 520);
      this.sfx('star', { volume: 0.7 });
    }

    this.strokeHits++;
    this.strokeX = x; this.strokeY = y;
    if (this.panels) panelSliced(this.panels, this.sliced, this.bestCombo);
    this.lastHit = this.time.now;
  }

  private hitBomb(it: Item): void {
    const { x, y } = it.img;
    this.dead = true;
    this.removeItem(it);
    this.trail = [];
    this.trailG.clear();
    const scorch = this.add.image(x, y, 'scorch').setDepth(70).setScale(0.2).setTint(0xffd23f).setBlendMode('ADD');
    this.tweens.add({ targets: scorch, scale: 2.4, alpha: 0, duration: 900, ease: 'Cubic.easeOut', onComplete: () => scorch.destroy() });
    burst(this, x, y, [0xffd23f, 0xff7a1a, 0xffffff, 0x333333], 60, 700);
    this.boardFlash(400, 0.85);
    shake(this, 0.03, 600);
    this.sfxAt('boom', x, { volume: 0.9 });
    // everything else on screen pops harmlessly
    for (const o of [...this.items]) {
      burst(this, o.img.x, o.img.y, o.kind ? o.kind.juice : 0x888888, 10, 200);
      this.removeItem(o);
    }
    const b = this.onScreen(txt(this, this.sx(W / 2), this.sy(H * 0.42), t('boom'), { title: true, size: 56, color: '#ec3013', strokeThickness: 12 }).setDepth(95).setScale(0.2));
    this.tweens.add({ targets: b, scale: 1, duration: 400, ease: 'Back.easeOut' });
    // gone before the result screen, whose title says the same, so the two never overlap
    this.tweens.add({ targets: b, alpha: 0, delay: 1000, duration: 350 });
    this.endGame({ title: t('boom'), delay: 1500 });
  }

  private miss(fx: number): void {
    this.misses++;
    const x = Phaser.Math.Clamp(fx, 60, W - 60);
    const m = this.add.image(x, H - 70, 'xmark').setTint(0xff3b3b).setDepth(80).setScale(0.3);
    this.tweens.add({ targets: m, scale: 1.3, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: m, alpha: 0, y: H - 150, delay: 600, duration: 500, onComplete: () => m.destroy() });
    const mark = this.missMarks[this.misses - 1];
    if (mark) {
      mark.setTint(0xff3b3b);
      this.tweens.add({ targets: mark, scale: MARK_SCALE * 1.5, duration: 140, yoyo: true });
    }
    this.sfxAt('miss', x, { volume: 0.6 });
    shake(this, 0.006, 140);
    if (this.misses >= MAX_MISSES && !this.dead) {
      this.dead = true;
      this.endGame({ title: t('tooManyMiss'), delay: 900 });
    }
  }

  private removeItem(it: Item): void {
    it.img.destroy();
    it.glow?.destroy();
    if (it.fuse) { it.fuse.stop(); const f = it.fuse; this.time.delayedCall(300, () => f.destroy()); }
    const i = this.items.indexOf(it);
    if (i >= 0) this.items.splice(i, 1);
  }

  private banner(s: string, color: string): void {
    const b = this.onScreen(txt(this, this.sx(W / 2), this.sy(H * 0.3), s, { title: true, size: 38, color, strokeThickness: 10, wrap: this.frame.land ? 560 : 660 }).setDepth(90).setScale(0.3));
    this.tweens.add({ targets: b, scale: 1, duration: 300, ease: 'Back.easeOut' });
    this.tweens.add({ targets: b, alpha: 0, delay: 1100, duration: 400, onComplete: () => b.destroy() });
  }

  /**
   * A white flash over the board (the whole screen on a phone, the framed board in landscape), in
   * place of the core's screen flash, which would cover the side panels too.
   */
  private boardFlash(duration: number, alpha: number): void {
    const r = this.add.rectangle(0, 0, W, H, 0xffffff, alpha).setOrigin(0).setScrollFactor(0).setDepth(9000).setData('field', true);
    this.tweens.add({ targets: r, alpha: 0, duration: Math.max(duration, 80), onComplete: () => r.destroy() });
  }

  /** A board point's screen position (the same on a phone; through the framed board's zoom in landscape). */
  private sx(x: number): number { return this.frame.x + x * this.frame.zoom; }
  private sy(y: number): number { return this.frame.y + y * this.frame.zoom; }

  /** Landscape: text that must read goes on the screen camera at full size, over its place on the board. */
  private onScreen<T extends Phaser.GameObjects.Text>(o: T): T {
    if (this.frame.land) o.setScrollFactor(0);
    return o;
  }

  // ---------------------------------------------------------------- loop

  updateGame(_time: number, delta: number): void {
    const real = delta / 1000;
    const ramp = 1 + Math.min(0.4, this.wave * 0.018) + 0.15 * this.late();
    if (this.freeze > 0) {
      this.freeze -= real;
      if (this.freeze <= 0) this.tweens.add({ targets: this.freezeTint, fillAlpha: 0, duration: 400 });
    }
    const dt = real * ramp * (this.freeze > 0 ? 0.45 : 1);

    // keyboard blade
    const c = this.controls;
    if (c.axisX || c.axisY || c.a) {
      if (!this.kbMode) { this.kbMode = true; this.blade.setVisible(true); this.trail = []; }
    }
    if (this.kbMode && !this.dead) {
      const sp = 1300;
      this.bx = Phaser.Math.Clamp(this.bx + c.axisX * sp * real, 20, W - 20);
      this.by = Phaser.Math.Clamp(this.by + c.axisY * sp * real, 130, H - 20);
      this.blade.setPosition(this.bx, this.by);
      // A held Space slashes for a short burst (then it must be pressed again), so the blade
      // can cut fruit that flies into it as well as fruit it sweeps through.
      if (c.a && this.kbHeld < KB_SLASH) {
        if (!this.kbSlash) { this.kbSlash = true; this.endStroke(); this.trail = []; this.sfx('swish', { volume: 0.35 }); }
        this.kbHeld += real;
        const prev = this.trail[this.trail.length - 1];
        this.trail.push({ x: this.bx, y: this.by, t: this.time.now });
        if (prev) this.cutAlong(prev.x, prev.y, this.bx, this.by);
      } else if (this.kbSlash) { this.kbSlash = false; this.endStroke(); }
      if (!c.a) this.kbHeld = 0;
      this.blade.setScale(this.kbSlash ? 1.3 : 1).setAlpha(this.kbSlash ? 1 : 0.85);
    }

    // stroke combo window
    if (this.strokeHits > 0 && this.time.now - this.lastHit > 260) this.endStroke();

    // waves
    if (!this.dead) {
      this.sinceWave += dt;
      this.waveTimer -= dt;
      const alive = this.items.length + this.pending;
      if (this.waveTimer <= 0 && (alive === 0 || this.sinceWave > this.waveDur)) this.launchWave();
      if (this.waveTimer <= 0 && alive === 0 && this.sinceWave < this.waveDur) this.sinceWave = this.waveDur;
    }

    // items
    for (const it of [...this.items]) {
      it.vy += G * dt;
      it.img.x += it.vx * dt;
      it.img.y += it.vy * dt;
      it.img.angle += it.spin * dt;
      it.glow?.setPosition(it.img.x, it.img.y);
      if (it.fuse) { const f = fusePoint(it.img); it.fuse.setPosition(f.x, f.y); }
      if (it.vy > 0 && it.img.y > H + it.r + 30) {
        const counts = it.kind && it.kind !== ICE && it.kind !== STAR;
        const x = it.img.x;
        this.removeItem(it);
        if (counts && !this.dead) this.miss(x);
      }
    }
    for (const p of [...this.pieces]) {
      p.vy += G * dt;
      p.img.x += p.vx * dt;
      p.img.y += p.vy * dt;
      p.img.angle += p.spin * dt;
      if (p.img.y > H + 120) { p.img.destroy(); this.pieces.splice(this.pieces.indexOf(p), 1); }
    }

    this.drawTrail();
  }

  private drawTrail(): void {
    paintTrail(this.trailG, this.trail, this.time.now);
  }
}
