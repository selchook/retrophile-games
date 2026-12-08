import Phaser from 'phaser';
import { rng } from '@core';

// The field: the forest backdrop, the spinning log (or a boss target) with the axes and apples in
// it, the axe in the hand and the stage set-up. The Play scene and the menu's attract mode
// (demo.ts) both use it, so the backdrop is the real stage with the real spin patterns. Scoring,
// lives, sounds and the screen effects stay in the Play scene.

export const W = 720, H = 1280;
export const CX = 360, CY = 440, R = 150;
export const THROW_Y = 1090;
export const AXE_LEN = 190;
export const EMBED = 34;              // how deep the blade sinks into the log
export const MIN_GAP = 0.24;          // radians between two axes before they clash
export const AXE_SPEED = 3000;        // px/s up the screen
/** Where a thrown axe stops: its blade 34 px into the bottom of the log. */
export const LAND_Y = CY + R - EMBED + AXE_LEN / 2;
/** The time an axe takes from the hand to the log. */
export const FLIGHT_S = (THROW_Y - LAND_Y) / AXE_SPEED;
const BOSSES = ['target_colored', 'target_red1', 'target_red3', 'target_red2'];

export function makeTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('log')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  // forest backdrop
  g.fillGradientStyle(0x0d1a24, 0x0d1a24, 0x1f3a2a, 0x1f3a2a, 1).fillRect(0, 0, W, H);
  g.fillStyle(0xffffff, 0.04).fillCircle(360, 440, 330);
  g.fillStyle(0xffffff, 0.04).fillCircle(360, 440, 250);
  g.fillStyle(0x2c4a2e).fillRect(0, 1180, W, 100);
  g.fillStyle(0x3d6b3a).fillRect(0, 1180, W, 10);
  g.generateTexture('forest', W, H);
  g.clear();
  // log face (320x320)
  g.fillStyle(0x4a2a12).fillCircle(160, 160, 160);
  g.fillStyle(0x6b3d1c).fillCircle(160, 160, 152);
  g.fillStyle(0xd9a066).fillCircle(160, 160, 140);
  g.lineStyle(5, 0xb57d45, 1);
  for (const r of [118, 94, 70, 46, 24]) g.strokeCircle(160 + (140 - r) * 0.04, 160, r);
  g.fillStyle(0x8b5a2b).fillCircle(162, 160, 8);
  g.lineStyle(4, 0x8b5a2b, 0.8).lineBetween(160, 30, 168, 80).lineBetween(270, 190, 220, 175).lineBetween(90, 250, 120, 215);
  g.generateTexture('log', 320, 320);
  g.clear();
  // axe (blade up), 80x190
  g.fillStyle(0x5a3418).fillRoundedRect(33, 40, 14, 150, 6);
  g.fillStyle(0x8b5a2b).fillRoundedRect(35, 40, 8, 148, 4);
  g.fillStyle(0x2b1a10).fillRect(32, 150, 16, 6).fillRect(32, 162, 16, 6).fillRect(32, 174, 16, 6);
  g.fillStyle(0x6c7380).fillPoints([
    new Phaser.Geom.Point(4, 6), new Phaser.Geom.Point(76, 6), new Phaser.Geom.Point(54, 58), new Phaser.Geom.Point(26, 58),
  ], true);
  g.fillStyle(0xc8ccd6).fillPoints([
    new Phaser.Geom.Point(6, 4), new Phaser.Geom.Point(74, 4), new Phaser.Geom.Point(56, 46), new Phaser.Geom.Point(24, 46),
  ], true);
  g.fillStyle(0xffffff).fillRect(6, 2, 68, 6);
  g.fillStyle(0x3a3f48).fillRect(32, 34, 16, 18);
  g.generateTexture('axe', 80, 190);
  g.clear();
  // small axe icon for the ammo chip
  g.fillStyle(0xffffff).fillRect(13, 10, 6, 34).fillTriangle(2, 2, 30, 2, 16, 16);
  g.generateTexture('axeIcon', 32, 46);
  g.clear();
  // apple
  g.fillStyle(0x7a1010).fillCircle(24, 28, 19);
  g.fillStyle(0xd62828).fillCircle(22, 27, 18);
  g.fillStyle(0xff8a80).fillCircle(15, 21, 5);
  g.fillStyle(0x5a3418).fillRect(23, 2, 4, 12);
  g.fillStyle(0x4caf50).fillEllipse(33, 9, 16, 8);
  g.generateTexture('apple', 48, 48);
  g.destroy();
}

/** The forest behind the log and the trees along the ground, at depth `d`. */
export function forest(scene: Phaser.Scene, d: number): void {
  makeTextures(scene);
  scene.add.image(W / 2, H / 2, 'forest').setDepth(d);
  for (const [x, k, s] of [[60, 'pine', 1.3], [660, 'pine', 1.2], [130, 'oak', 0.9], [600, 'oak', 1]] as const) {
    scene.add.image(x, 1190, k, undefined).setOrigin(0.5, 1).setScale(s).setTint(0x2a4a35).setAlpha(0.9).setDepth(d);
  }
}

/**
 * Landscape only: the forest running on beside the field (frame.ts), scenery where nothing is
 * played. The same night sky (the camera's background, as in the field) and ground as the field's
 * backdrop, out to `reach` px each side, with fireflies and far and near rows of trees.
 */
export function forestWings(scene: Phaser.Scene, d: number, reach = 760): void {
  const g = scene.add.graphics().setDepth(d - 1);
  for (const x0 of [-reach, W]) {
    g.fillStyle(0x2c4a2e).fillRect(x0, 1180, reach, 300);
    g.fillStyle(0x3d6b3a).fillRect(x0, 1180, reach, 10);
  }
  // fireflies in the dark between the trees
  for (let i = 0; i < 40; i++) {
    const side = i % 2 ? 1 : -1, x = side < 0 ? -rng.int(30, reach - 20) : W + rng.int(30, reach - 20);
    g.fillStyle(0xfff2a0, 0.15 + Math.random() * 0.35).fillCircle(x, rng.int(500, 1150), 2 + Math.random() * 2);
  }
  const r = rng.seeded(91);
  for (const [row, tint, s0] of [[0, 0x183026, 0.9], [1, 0x2a4a35, 1.25]] as const) {
    for (let x = 40 + row * 70; x < reach; x += 120 + r() * 60) {
      for (const side of [-1, 1]) {
        const tx = side < 0 ? -x : W + x;
        scene.add.image(tx, 1190 + row * 30, r() < 0.65 ? 'pine' : 'oak').setOrigin(0.5, 1)
          .setScale(s0 * (0.8 + r() * 0.5)).setTint(tint).setAlpha(0.95).setDepth(d);
      }
    }
  }
}

export interface Stuck { img: Phaser.GameObjects.Image; phi: number }
export interface AppleObj { img: Phaser.GameObjects.Image; phi: number }
export type Pattern = 'steady' | 'wobble' | 'reverse' | 'jerk';

/** The log (a boss target every fifth stage) spinning in its pattern, with what is stuck in it. */
export class Log {
  readonly c: Phaser.GameObjects.Container;
  readonly img: Phaser.GameObjects.Image;
  stuck: Stuck[] = [];
  apples: AppleObj[] = [];
  boss = false;
  pattern: Pattern = 'steady';
  baseSpeed = 1.6;
  speed = 1.6;
  patT = 0;
  dirSign = 1;
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene, depth: number) {
    this.scene = scene;
    this.c = scene.add.container(CX, CY).setDepth(depth);
    this.img = scene.add.image(0, 0, 'log');
    this.c.add(this.img);
  }

  /**
   * Sets up a stage: the log or the boss target, its speed and pattern, the grey axes already in
   * it and the apples on its rim. Returns how many axes the stage gives.
   */
  setup(stage: number): number {
    this.boss = stage % 5 === 0;
    for (const s of this.stuck) s.img.destroy();
    for (const a of this.apples) a.img.destroy();
    this.stuck = []; this.apples = [];
    this.scene.tweens.killTweensOf(this.c);
    this.c.setRotation(0).setScale(0).setAlpha(1).setY(CY);
    if (this.boss) {
      const key = BOSSES[(stage / 5 - 1) % BOSSES.length];
      this.img.setTexture(key).setScale((R * 2 + 16) / 128);
    } else this.img.setTexture('log').setScale(1);

    const toThrow = this.boss ? Math.min(12, 8 + stage / 5) : Math.min(11, 5 + Math.floor(stage / 2));
    this.baseSpeed = Math.min(3.4, 1.5 + stage * 0.09) * (this.boss ? 1.15 : 1);
    const pats: Pattern[] = stage < 3 ? ['steady'] : stage < 6 ? ['steady', 'wobble', 'reverse'] : ['wobble', 'reverse', 'jerk'];
    this.pattern = this.boss ? rng.pick(['reverse', 'jerk'] as Pattern[]) : rng.pick(pats);
    this.dirSign = rng.pick([-1, 1]);
    this.patT = 0;
    this.speed = this.baseSpeed;

    // obstacles already in the log
    const pre = this.boss ? Math.min(5, 2 + Math.floor(stage / 10)) : Math.min(5, Math.floor((stage - 1) * 0.7));
    const taken: number[] = [];
    for (let i = 0; i < pre; i++) {
      let phi = 0, ok = false;
      for (let k = 0; k < 30 && !ok; k++) {
        phi = rng.int(0, 628) / 100;
        ok = taken.every((p) => Math.abs(Phaser.Math.Angle.Wrap(p - phi)) > 0.6);
      }
      if (!ok) continue;
      taken.push(phi);
      this.addStuck(phi, false);
    }
    const nApples = rng.chance(this.boss ? 0.9 : 0.55) ? rng.int(1, this.boss ? 3 : 2) : 0;
    for (let i = 0; i < nApples; i++) {
      let phi = 0, ok = false;
      for (let k = 0; k < 30 && !ok; k++) {
        phi = rng.int(0, 628) / 100;
        ok = taken.every((p) => Math.abs(Phaser.Math.Angle.Wrap(p - phi)) > 0.5);
      }
      if (!ok) continue;
      taken.push(phi);
      const img = this.scene.add.image(Math.cos(phi) * (R + 20), Math.sin(phi) * (R + 20), 'apple').setRotation(phi + Math.PI / 2).setScale(1.1);
      this.c.add(img);
      this.apples.push({ img, phi });
    }
    return toThrow;
  }

  /** An axe in the log at angle `phi` (log space); grey when it was there before the stage. */
  addStuck(phi: number, fresh: boolean): void {
    const dist = R - EMBED + AXE_LEN / 2;
    const img = this.scene.add.image(Math.cos(phi) * dist, Math.sin(phi) * dist, 'axe').setRotation(phi - Math.PI / 2);
    if (!fresh) img.setTint(0xb0b0b0);
    this.c.addAt(img, 0);
    this.stuck.push({ img, phi });
  }

  /** The log's angle (log space) at the bottom point, where a thrown axe lands. */
  bottomPhi(rotation = this.c.rotation): number {
    return Phaser.Math.Angle.Wrap(Math.PI / 2 - rotation);
  }

  /** Whether an axe landing at `phi` hits one already there. */
  clashes(phi: number): boolean {
    return this.stuck.some((s) => Math.abs(Phaser.Math.Angle.Wrap(s.phi - phi)) < MIN_GAP);
  }

  /** The apples an axe landing at `phi` slices. */
  applesAt(phi: number): AppleObj[] {
    return this.apples.filter((a) => a.img.active && Math.abs(Phaser.Math.Angle.Wrap(a.phi - phi)) < 0.28);
  }

  /** One frame of the stage's spin pattern; the log stands still when `frozen`. */
  spin(dt: number, frozen: boolean): void {
    this.patT += dt;
    let sp = this.baseSpeed;
    switch (this.pattern) {
      case 'wobble': sp = this.baseSpeed * (1 + 0.75 * Math.sin(this.patT * 1.6)); break;
      case 'reverse':
        if (this.patT > 2.2) { this.patT = 0; this.dirSign = -this.dirSign; }
        sp = this.baseSpeed * Math.min(1, this.patT * 1.6) * 1.15;
        break;
      case 'jerk': {
        const ph = this.patT % 2.4;
        sp = ph < 0.7 ? this.baseSpeed * 2.1 : ph < 1.4 ? this.baseSpeed * 0.25 : this.baseSpeed;
        if (this.patT > 7.2) { this.patT = 0; this.dirSign = -this.dirSign; }
        break;
      }
    }
    this.speed = Phaser.Math.Linear(this.speed, sp * this.dirSign, Math.min(1, dt * 5));
    if (!frozen) this.c.rotation += this.speed * dt;
  }

  /**
   * The log bursts at a stage clear: wood chunks and every stuck axe fly off, the apples go and
   * the log shrinks away. Pieces are added at depth `d`.
   */
  burst(d: number): void {
    const s = this.scene;
    for (let i = 0; i < 9; i++) {
      const a = rng.int(0, 628) / 100;
      const deb = s.add.image(CX + Math.cos(a) * 60, CY + Math.sin(a) * 60, 'debris' + rng.int(1, 3)).setDepth(d).setScale(rng.int(9, 15) / 10);
      if (this.boss) deb.setTint(0xff9b6b);
      s.tweens.add({
        targets: deb, x: deb.x + Math.cos(a) * rng.int(200, 400), y: deb.y + Math.sin(a) * 200 + 900, angle: rng.int(-400, 400),
        duration: rng.int(900, 1300), ease: 'Quad.easeIn', onComplete: () => deb.destroy(),
      });
    }
    for (const st of this.stuck) {
      const m = st.img.getWorldTransformMatrix();
      const fly = s.add.image(m.tx, m.ty, 'axe').setRotation(st.phi + this.c.rotation - Math.PI / 2).setDepth(d + 1);
      const ang = st.phi + this.c.rotation;
      s.tweens.add({
        targets: fly, x: fly.x + Math.cos(ang) * 300, y: fly.y + Math.sin(ang) * 150 + 1000, angle: fly.angle + rng.int(-540, 540),
        duration: 1100, ease: 'Quad.easeIn', onComplete: () => fly.destroy(),
      });
      st.img.destroy();
    }
    this.stuck = [];
    for (const a of this.apples) a.img.destroy();
    this.apples = [];
    this.c.setScale(0);
  }

  /** A sliced apple: its two halves tumble away (from world point x, y), at depth `d`. */
  slice(a: AppleObj, d: number): { x: number; y: number } {
    const m = a.img.getWorldTransformMatrix();
    const x = m.tx, y = m.ty;
    a.img.destroy();
    for (const dir of [-1, 1]) {
      const half = this.scene.add.image(x, y, 'apple').setDepth(d).setCrop(dir < 0 ? 0 : 24, 0, 24, 48);
      this.scene.tweens.add({ targets: half, x: x + dir * 160, y: y + 500, angle: dir * 200, alpha: 0, duration: 900, ease: 'Quad.easeIn', onComplete: () => half.destroy() });
    }
    return { x, y };
  }

  /** A clashing axe spins away and falls off the screen. */
  bounce(axe: Phaser.GameObjects.Image): void {
    const dir = rng.pick([-1, 1]);
    this.scene.tweens.add({ targets: axe, x: axe.x + dir * 260, y: H + 200, angle: dir * 720, duration: 900, ease: 'Quad.easeIn', onComplete: () => axe.destroy() });
  }
}
