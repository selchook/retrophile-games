import Phaser from 'phaser';
import { isLandscape, t } from '@core';
import { ftxt } from './fasttext';
import { BALL_LOOK, paintTextures } from './textures';
import {
  L, R, W, SLOTS, SLOT_W, DIV_TOP, FLOOR, DROP_Y, PEG_TOP, GHOST_Y, BUMP_R,
  type Ball, type BallKind, type BoardKind, type Peg, type Bar, type Spinner, type Round,
} from './sim';

// The board view: the painted backdrop, the glass panel, the pegs, bars and spinners, the
// pockets, the gate, the dropper and the balls with their trails, as the Play scene shows them.
// The Play scene and the menu's attract mode (demo.ts) both draw the board with this code, so the
// backdrop is the real board running the real physics (sim.ts). Scores, sounds, the HUD and the
// banners stay in the Play scene. Every depth is offset by `base` (0 in play, far below the
// menu's vignette in the demo).

export const PANEL_Y = 156, PANEL_H = 1036;
export const ACCENT: Record<BoardKind, number> = {
  classic: 0x8b5cff, diamonds: 0x3ee6ff, bumpers: 0xff4fa3, sliders: 0x5dff7a, spinner: 0xff9f1c, waves: 0x4f8bff, funnel: 0xffd23f,
};
export const SLOT_COLORS: Record<number, number> = { 5: 0x2b6cb0, 10: 0x2f855a, 20: 0x38a169, 25: 0xb7791f, 50: 0xdd6b20, 100: 0xe53e3e };

export const ballSize = (b: { r: number }): number => (b.r * 2 * 64) / 60;

interface BallView { img: Phaser.GameObjects.Image; trail: number[]; kind: BallKind }
interface SlotView { box: Phaser.GameObjects.Container; g: Phaser.GameObjects.Graphics; label: Phaser.GameObjects.Text }

export class BoardView {
  readonly dropper: Phaser.GameObjects.Image;
  readonly holder: Phaser.GameObjects.Image;
  private readonly scene: Phaser.Scene;
  private readonly base: number;
  private readonly glowBg: Phaser.GameObjects.Image;
  private readonly frameG: Phaser.GameObjects.Graphics;
  private readonly boardG: Phaser.GameObjects.Graphics;
  private readonly trailG: Phaser.GameObjects.Graphics;
  private readonly fxG: Phaser.GameObjects.Graphics;
  private readonly gateText: Phaser.GameObjects.Text;
  /** Landscape only: the marquee bulbs chasing down both sides of the glass (null in portrait). */
  private readonly bulbG: Phaser.GameObjects.Graphics | null = null;
  private bulbStep = -1;
  private boardObjs: Phaser.GameObjects.GameObject[] = [];
  private pegImgs = new Map<number, Phaser.GameObjects.Image>();
  private pegGlows = new Map<number, Phaser.GameObjects.Image>();
  private barImgs = new Map<number, Phaser.GameObjects.Image>();
  private spinImgs = new Map<number, Phaser.GameObjects.Image[]>();
  private ballViews = new Map<number, BallView>();
  private slotViews: SlotView[] = [];
  private slotFlash: number[] = [];
  private gateX = 0;
  private acc = ACCENT.classic;
  /** View clock (s): the dropper's bob, the guide's march, the ghosts' shimmer. */
  t = 0;

  constructor(scene: Phaser.Scene, base = 0) {
    this.scene = scene;
    this.base = base;
    const d = (z: number): number => base + z;
    paintTextures(scene);
    // painted backdrop, coloured glow per board, glass panel
    scene.add.image(0, 0, 'pk-bg').setOrigin(0).setDepth(d(-20));
    // landscape frames the board with room beside it (frame.ts): the night backdrop runs on,
    // mirrored so it meets the board's own seamlessly, and marquee bulbs chase down both sides of
    // the glass. Scenery only; the board is the same.
    if (isLandscape()) {
      scene.add.image(0, 0, 'pk-bg').setOrigin(1, 0).setFlipX(true).setDepth(d(-20));
      scene.add.image(720, 0, 'pk-bg').setOrigin(0).setFlipX(true).setDepth(d(-20));
      this.bulbG = scene.add.graphics().setDepth(d(-9));
    }
    this.glowBg = scene.add.image(360, 640, 'pk-glow').setDisplaySize(1300, 1300).setAlpha(0.22).setDepth(d(-19))
      .setBlendMode(Phaser.BlendModes.ADD);
    scene.tweens.add({ targets: this.glowBg, y: 600, scale: this.glowBg.scale * 1.08, duration: 4200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    scene.add.image(L - 14, PANEL_Y, 'pk-panel').setOrigin(0).setDepth(d(-10));
    this.frameG = scene.add.graphics().setDepth(d(-9));
    this.boardG = scene.add.graphics().setDepth(d(1));
    this.trailG = scene.add.graphics().setDepth(d(4)).setBlendMode(Phaser.BlendModes.ADD);
    this.fxG = scene.add.graphics().setDepth(d(7));

    // slots: a bucket container per pocket, anchored at the floor so it squashes when hit
    for (let i = 0; i < SLOTS; i++) {
      const g = scene.add.graphics();
      const label = ftxt(scene, 0, -46, '', { title: true, size: 24, strokeThickness: 5 });
      const box = scene.add.container(L + SLOT_W * (i + 0.5), FLOOR, [g, label]).setDepth(d(2));
      this.slotViews.push({ box, g, label });
      this.slotFlash.push(0);
    }
    this.gateText = ftxt(scene, 0, DIV_TOP + 12, 'x2', { title: true, size: 24, color: '#ff4fa3', strokeThickness: 6 }).setDepth(d(8)).setVisible(false);

    // dropper on its rail
    this.dropper = scene.add.image(360, DROP_Y - 30, 'pk-dropper').setDepth(d(6));
    this.holder = scene.add.image(360, DROP_Y, 'pk-ball-normal').setDepth(d(6));
  }

  get accent(): number { return this.acc; }

  /** Puts up a round's board: pegs, bars and spinners drop into place row by row, the pockets rise. */
  build(r: Round, animate = true): void {
    this.gateX = r.gateSlot >= 0 ? L + SLOT_W * (r.gateSlot + 0.5) : 0;
    this.acc = ACCENT[r.cfg.kind];
    const acc = this.acc, s = this.scene, d = (z: number): number => this.base + z;
    this.glowBg.setTint(acc);
    this.drawFrame(acc);

    for (const p of r.pegs) {
      const img = s.add.image(p.x, p.y, p.kind === 'bump' ? 'pk-bump' : p.kind === 'gold' ? 'pk-gold' : 'pk-peg').setDepth(d(3));
      const size = p.kind === 'bump' ? (80 * BUMP_R) / 30 : 32;
      img.setDisplaySize(size, size).setData('base', img.scale);
      const glow = s.add.image(p.x, p.y, 'pk-glow').setDepth(d(2)).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD)
        .setDisplaySize(p.kind === 'bump' ? 120 : 56, p.kind === 'bump' ? 120 : 56).setTint(p.kind === 'gold' ? 0xffd23f : acc);
      this.pegImgs.set(p.id, img);
      this.pegGlows.set(p.id, glow);
      this.boardObjs.push(img, glow);
      if (animate) this.dropIn(img, p.y, 80 + (p.y - PEG_TOP) * 0.7 + Math.random() * 120);
    }
    for (const bar of r.bars) {
      const img = s.add.image(bar.x, bar.y, 'pk-bar').setDisplaySize(bar.half * 2 + 20, 24).setDepth(d(3));
      this.barImgs.set(bar.id, img);
      this.boardObjs.push(img);
      if (animate) this.dropIn(img, bar.y, 300);
    }
    for (const sp of r.spinners) {
      const arms = [0, 1].map(() => s.add.image(sp.x, sp.y, 'pk-spin').setDisplaySize(sp.len * 2 + 18, 20).setDepth(d(3)));
      const hub = s.add.image(sp.x, sp.y, 'pk-hub').setDisplaySize(30, 30).setDepth(d(3));
      this.spinImgs.set(sp.id, [...arms, hub]);
      this.boardObjs.push(...arms, hub);
      if (animate) for (const o of [...arms, hub]) this.dropIn(o, sp.y, 350);
    }
    // pockets
    this.slotViews.forEach((v, i) => {
      this.drawSlot(r, i);
      s.tweens.killTweensOf(v.box);
      if (!animate) { v.box.setScale(1).setAlpha(1); return; }
      v.box.setScale(1, 0).setAlpha(1);
      s.tweens.add({ targets: v.box, scaleY: 1, duration: 380, delay: 350 + i * 45, ease: 'Back.easeOut' });
    });
  }

  private dropIn(o: Phaser.GameObjects.Image, y: number, delay: number): void {
    o.y = y - 50;
    o.setAlpha(0);
    this.scene.tweens.add({ targets: o, y, alpha: 1, duration: 360, delay, ease: 'Back.easeOut' });
  }

  /** Board exit: everything on the field drops away, then `then` runs. */
  clear(then: () => void): void {
    const s = this.scene;
    const objs = this.boardObjs;
    this.boardObjs = [];
    this.pegImgs.clear(); this.pegGlows.clear(); this.barImgs.clear(); this.spinImgs.clear();
    for (const v of this.ballViews.values()) v.img.destroy();
    this.ballViews.clear();
    for (const o of objs) {
      const img = o as Phaser.GameObjects.Image;
      s.tweens.killTweensOf(img);
      if (img.alpha === 0) { img.destroy(); continue; }
      s.tweens.add({
        targets: img, y: img.y + 70 + Math.random() * 40, alpha: 0, duration: 420, delay: Math.random() * 220,
        ease: 'Quad.easeIn', onComplete: () => img.destroy(),
      });
    }
    this.slotViews.forEach((v, i) => s.tweens.add({ targets: v.box, scaleY: 0, duration: 260, delay: i * 30, ease: 'Back.easeIn' }));
    s.time.delayedCall(720, then);
  }

  private drawFrame(acc: number): void {
    const g = this.frameG;
    g.clear();
    g.lineStyle(14, acc, 0.18).strokeRoundedRect(L - 14, PANEL_Y, W + 28, PANEL_H, 28);
    g.lineStyle(5, acc, 1).strokeRoundedRect(L - 14, PANEL_Y, W + 28, PANEL_H, 28);
    // dropper rail
    g.fillStyle(0x000000, 0.35).fillRoundedRect(L, DROP_Y - 52, W, 10, 5);
    g.fillStyle(acc, 0.7).fillRoundedRect(L, DROP_Y - 54, W, 6, 3);
    const b = this.boardG;
    b.clear();
    // slot dividers and floor
    for (let i = 1; i < SLOTS; i++) {
      b.fillStyle(0x000000, 0.35).fillRoundedRect(L + i * SLOT_W - 3, DIV_TOP + 4, 8, FLOOR - DIV_TOP, 4);
      b.fillStyle(0xe8e4ff, 1).fillRoundedRect(L + i * SLOT_W - 4, DIV_TOP, 8, FLOOR - DIV_TOP, 4);
    }
    b.fillStyle(acc, 1).fillRoundedRect(L - 6, FLOOR, W + 12, 10, 5);
  }

  /** Landscape: a column of bulbs either side of the glass, a lit wave chasing down them (4 steps a second). */
  private drawBulbs(): void {
    const g = this.bulbG;
    if (!g) return;
    const step = Math.floor(this.t * 4);
    if (step === this.bulbStep) return;
    this.bulbStep = step;
    g.clear();
    const cols = [0xff4fa3, 0xffd23f, 0xffffff];
    for (const x of [L - 32, R + 32]) {
      for (let k = 0, y = PANEL_Y + 18; y < PANEL_Y + PANEL_H - 10; y += 38, k++) {
        const lit = (k - step) % 3 === 0, c = cols[k % 3];
        g.fillStyle(c, lit ? 0.3 : 0.08).fillCircle(x, y, 11);
        g.fillStyle(lit ? c : 0x3a2f66, 1).fillCircle(x, y, 5.5);
        if (lit) g.fillStyle(0xffffff, 0.9).fillCircle(x - 1.5, y - 1.5, 2);
      }
    }
  }

  /** Paints pocket `i` for what it holds (points, +1 ball, zero). */
  drawSlot(r: Round, i: number): void {
    const s = r.slots[i];
    const v = this.slotViews[i];
    const h = FLOOR - DIV_TOP - 30, w = SLOT_W - 8;
    const col = s.kind === 'ball' ? 0x1f9a4a : s.kind === 'zero' ? 0x2a2440 : SLOT_COLORS[s.value] ?? 0x555555;
    const top = Phaser.Display.Color.IntegerToColor(col).lighten(18).color;
    v.g.clear();
    v.g.fillGradientStyle(top, top, col, col, 0.95).fillRect(-w / 2, -h, w, h);
    v.g.fillStyle(0xffffff, 0.22).fillRect(-w / 2, -h, w, 6);
    v.g.fillStyle(0x000000, 0.25).fillRect(-w / 2, -10, w, 10);
    v.label.setText(s.kind === 'ball' ? t('extraShort') : String(s.value));
    v.label.setColor(s.kind === 'ball' ? '#b6ffc4' : s.kind === 'zero' ? '#7d7799' : s.value >= 100 ? '#ffe066' : '#ffffff');
    v.label.setFontSize(s.value >= 100 ? 26 : 24);
  }

  /** The ball waiting in the dropper (none when the queue is empty). */
  showHolder(cur: BallKind | undefined): void {
    this.holder.setVisible(!!cur);
    if (!cur) return;
    this.holder.setTexture(`pk-ball-${cur}`);
    const sz = ballSize({ r: cur === 'heavy' ? 17 : 15 });
    if (!this.scene.tweens.isTweening(this.holder)) this.holder.setDisplaySize(sz, sz);
    this.holder.setData('size', sz);
  }

  /** The dropper lets a ball go: a squash, and the next ball grows into the holder. */
  dropped(b: Ball): void {
    this.addBall(b);
    this.scene.tweens.add({ targets: this.dropper, scaleY: 0.8, duration: 70, yoyo: true });
    this.holder.setScale(0);
  }

  regrowHolder(): void {
    const sz = this.holder.getData('size') as number;
    this.scene.tweens.add({ targets: this.holder, displayWidth: sz, displayHeight: sz, duration: 220, delay: 140, ease: 'Back.easeOut' });
  }

  addBall(b: Ball): void {
    const img = this.scene.add.image(b.x, b.y, `pk-ball-${b.kind}`).setDisplaySize(ballSize(b), ballSize(b)).setDepth(this.base + 5);
    this.ballViews.set(b.id, { img, trail: [], kind: b.kind });
  }

  /** A peg lights up and bumps (in `tint` for a gold one). */
  pegHit(p: Peg, tint?: number): void {
    const img = this.pegImgs.get(p.id);
    const glow = this.pegGlows.get(p.id);
    if (glow) {
      if (tint !== undefined) glow.setTint(tint);
      this.scene.tweens.killTweensOf(glow);
      glow.setAlpha(0.95);
      this.scene.tweens.add({ targets: glow, alpha: 0, duration: 420, ease: 'Quad.easeOut' });
    }
    if (img) {
      const base = img.getData('base') as number;
      this.scene.tweens.killTweensOf(img);
      img.setAlpha(1).setY(p.y).setScale(base * 1.4);
      this.scene.tweens.add({ targets: img, scale: base, duration: 240, ease: 'Quad.easeOut' });
    }
  }

  /** A gold peg is spent: it turns plain, its glow back to the board's colour. */
  goldSpent(p: Peg): void {
    this.pegHit(p, 0xffd23f);
    const img = this.pegImgs.get(p.id);
    if (img && p.alive) img.setTexture('pk-peg').setDisplaySize(32, 32).setData('base', img.scale);
    const glow = this.pegGlows.get(p.id);
    const acc = this.acc;
    this.scene.time.delayedCall(450, () => { if (glow?.active) glow.setTint(acc); });
  }

  /** A heavy ball smashes a peg: it spins away. */
  smash(p: Peg): void {
    const img = this.pegImgs.get(p.id);
    const glow = this.pegGlows.get(p.id);
    this.pegImgs.delete(p.id); this.pegGlows.delete(p.id);
    if (img) { this.scene.tweens.killTweensOf(img); this.scene.tweens.add({ targets: img, scale: img.scale * 2, alpha: 0, angle: 90, duration: 260, onComplete: () => img.destroy() }); }
    glow?.destroy();
  }

  barHit(bar: Bar): void {
    const img = this.barImgs.get(bar.id);
    if (img) { img.setTintFill(0xffffff); this.scene.time.delayedCall(70, () => img.active && img.clearTint()); }
  }

  spinHit(s: Spinner): void {
    const hub = this.spinImgs.get(s.id)?.[2];
    if (hub && !this.scene.tweens.isTweening(hub)) this.scene.tweens.add({ targets: hub, displayWidth: 40, displayHeight: 40, duration: 90, yoyo: true });
  }

  /** A split ball turns into a shard and two more shards join it. */
  split(b: Ball, kids: Ball[]): void {
    const v = this.ballViews.get(b.id);
    if (v) { v.kind = 'shard'; v.img.setTexture('pk-ball-shard').setDisplaySize(ballSize(b), ballSize(b)); }
    for (const k of kids) this.addBall(k);
  }

  /** A ball lands in pocket `i`: it goes, the pocket flashes and squashes. */
  land(b: Ball, i: number): void {
    const v = this.ballViews.get(b.id);
    if (v) { v.img.destroy(); this.ballViews.delete(b.id); }
    this.slotFlash[i] = 1;
    const box = this.slotViews[i].box;
    this.scene.tweens.killTweensOf(box);
    box.setScale(1.08, 0.82);
    this.scene.tweens.add({ targets: box, scaleX: 1, scaleY: 1, duration: 420, ease: 'Elastic.easeOut' });
  }

  /**
   * One frame of the board: the dropper at `dropX` (bobbing unless `still`), the moving parts,
   * the balls and trails, the aiming guide (when `guide`), the pocket flashes and the gate.
   */
  sync(r: Round, dt: number, dropX: number, still: boolean, guide: boolean): void {
    this.t += dt;
    this.drawBulbs();
    const bob = Math.sin(this.t * 4) * 3;
    this.dropper.setPosition(dropX, DROP_Y - 30);
    this.holder.setPosition(dropX, DROP_Y + (still ? 0 : bob));
    this.holder.rotation = Math.sin(this.t * 2) * 0.2;

    for (const p of r.pegs) {
      if (!p.amp) continue;
      this.pegImgs.get(p.id)?.setX(p.x);
      this.pegGlows.get(p.id)?.setX(p.x);
    }
    for (const bar of r.bars) this.barImgs.get(bar.id)?.setX(bar.x);
    for (const s of r.spinners) {
      const imgs = this.spinImgs.get(s.id);
      if (!imgs) continue;
      imgs[0].rotation = s.angle;
      imgs[1].rotation = s.angle + Math.PI / 2;
      imgs[2].rotation = -s.angle;
    }

    // balls and trails
    const tg = this.trailG;
    tg.clear();
    for (const b of r.balls) {
      const v = this.ballViews.get(b.id);
      if (!v) continue;
      v.img.setPosition(b.x, b.y);
      v.img.rotation += b.vx * dt * 0.02;
      v.img.setAlpha(b.ghost ? 0.55 + Math.sin(this.t * 14) * 0.15 : 1);
      v.trail.push(b.x, b.y);
      if (v.trail.length > 20) v.trail.splice(0, 2);
      const col = BALL_LOOK[b.kind].trail;
      const n = v.trail.length / 2;
      for (let k = 0; k < n - 1; k++) {
        const f = (k + 1) / n;
        tg.fillStyle(col, f * (b.ghost ? 0.2 : 0.32)).fillCircle(v.trail[k * 2], v.trail[k * 2 + 1], b.r * (0.3 + 0.6 * f));
      }
    }

    const g = this.fxG;
    g.clear();
    // aiming guide: only the start of the fall, never where the ball ends up
    const cur = r.queue[0];
    if (cur && guide) {
      const end = cur === 'ghost' ? GHOST_Y : PEG_TOP - 14;
      const col = BALL_LOOK[cur].trail;
      const y0 = DROP_Y + 20;
      g.fillStyle(col, 0.08).fillRect(dropX - 9, y0, 18, end - y0);
      for (let y = y0 + ((this.t * 36) % 14); y < end; y += 14) {
        const a = 0.85 * (1 - (y - y0) / (end - y0 + 20));
        g.fillStyle(col, a).fillCircle(dropX, y, 4);
      }
    }
    // pockets: flash on landing, hot pockets glow during a combo
    const h = FLOOR - DIV_TOP - 30;
    for (let i = 0; i < SLOTS; i++) {
      const x = L + i * SLOT_W + 4;
      if (this.slotFlash[i] > 0) {
        g.fillStyle(0xffffff, this.slotFlash[i] * 0.55).fillRect(x, FLOOR - h, SLOT_W - 8, h);
        this.slotFlash[i] = Math.max(0, this.slotFlash[i] - dt * 3);
      }
      const s = r.slots[i];
      if (s.kind === 'pts' && s.value >= 50 && r.streak >= 1) {
        const a = 0.45 + Math.sin(this.t * 9) * 0.3;
        g.lineStyle(4, 0xff9f1c, a).strokeRect(x - 1, FLOOR - h - 1, SLOT_W - 6, h + 2);
      }
    }
    // the moving multiplier gate
    if (r.gateSlot >= 0) {
      const tx = L + SLOT_W * (r.gateSlot + 0.5);
      this.gateX += (tx - this.gateX) * Math.min(1, dt * 14);
      const a = 0.6 + Math.sin(this.t * 10) * 0.25;
      g.fillStyle(0xff4fa3, 0.16).fillRect(this.gateX - SLOT_W / 2 + 4, DIV_TOP, SLOT_W - 8, FLOOR - DIV_TOP);
      g.lineStyle(4, 0xff4fa3, a).strokeRect(this.gateX - SLOT_W / 2 + 4, DIV_TOP, SLOT_W - 8, FLOOR - DIV_TOP);
      this.gateText.setVisible(true).setText(`x${r.cfg.gateMult}`).setPosition(this.gateX, DIV_TOP + 14);
    } else this.gateText.setVisible(false);
  }
}

