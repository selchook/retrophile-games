import Phaser from 'phaser';
import { CHARACTER_FRAME, characterRig, playerCharacter, rng } from '@core';
import { W, GROUND, RING_COLORS, ARCHER_SCALE, ARCHER_ORIGIN_Y, BACK_SHOULDER, makeArcheryTextures, makeDrawBody } from './art';

// The range: scenery, the target on its stand or rail, the archer with the bow, and the arrow's
// flight. The Play scene and the menu's attract mode (demo.ts) both draw it with this code, so
// the backdrop is the real range with the real physics. Every depth is offset by `base` (0 in
// play, far below the menu's vignette in the demo). The rules that use it (rounds, points, the
// early fail) stay in the Play scene.

export const BX = 214;            // bow hand
export const BY = GROUND - 74;
export const ARCHER_X = BX - 44;
export const GRAV = 900;
export const MIN_V = 600;
export const MAX_V = 1750;
export const ARROWS = 5;
export const PX_PER_M = 14;
export const MIN_ANGLE = Phaser.Math.DegToRad(-75);
export const MAX_ANGLE = Phaser.Math.DegToRad(25);

/** A round's target: x, radius, swing amplitude and speed, the rest height and the round's base wind. */
export interface RoundSetup { tx: number; tr: number; amp: number; tspeed: number; tyBase: number; windBase: number }

/** The round parameters (round r): the target moves farther, shrinks and from round 4 swings on a rail. */
export function roundSetup(r: number): RoundSetup {
  const tx = Math.min(1150, 600 + (r - 1) * 80);
  // the face shrinks 4 px a round to round 6, then 2 px a round to its smallest, 38 px, in round 9
  const tr = r <= 6 ? 64 - (r - 1) * 4 : Math.max(38, 44 - (r - 6) * 2);
  const amp = r >= 4 ? Math.min(130, (r - 3) * 34) : 0;
  // the swing speeds up 0.22 rad/s a round to round 6, then 0.11 to its fastest, 2.0, in round 12
  const tspeed = r < 4 ? 0 : r <= 6 ? 0.9 + (r - 4) * 0.22 : Math.min(2.0, 1.34 + (r - 6) * 0.11);
  const tyBase = amp ? Math.max(tr + 150 + amp, 430) : GROUND - 150;
  const windBase = r === 1 ? 0 : (rng.chance(0.5) ? 1 : -1) * Math.min(260, 30 + r * 28) * rng.int(60, 100) / 100;
  return { tx, tr, amp, tspeed, tyBase, windBase };
}

/** The points a round needs: +3 a round while still, +2 once it moves, then +1 every three rounds to 38. */
export function roundNeed(r: number): number {
  return r <= 4 ? 20 + r * 3 : r <= 6 ? 32 + (r - 4) * 2 : Math.min(38, 36 + Math.floor((r - 4) / 3));
}

/** Where an arrow ended: in the face (ring points, X), in the grass, or off the side. */
export type Landing =
  | { kind: 'target'; pts: number; x: number; y: number; X: boolean }
  | { kind: 'ground'; x: number; y: number }
  | { kind: 'off'; x: number; y: number };

interface Stuck { img: Phaser.GameObjects.Image; dy: number; onTarget: boolean }

export class Range {
  readonly scene: Phaser.Scene;
  private readonly base: number;
  // the target
  tx = 700; tyBase = 470; ty = 470; tr = 60; amp = 0; tspeed = 0; tt = 0;
  wind = 0;
  // the bow
  angle = Phaser.Math.DegToRad(-12);
  power = 0;
  gx = BX; gy = BY;               // bow hand in the world
  // the arrow in flight
  ax = 0; ay = 0; avx = 0; avy = 0;
  flying?: Phaser.GameObjects.Image;
  readonly face: Phaser.GameObjects.Image;
  readonly archer: Phaser.GameObjects.Image;
  readonly drawArm: Phaser.GameObjects.Image;
  readonly drawHand: Phaser.GameObjects.Image;
  readonly distText?: Phaser.GameObjects.Text;
  private stuck: Stuck[] = [];
  private readonly stand: Phaser.GameObjects.Graphics;
  private readonly bowG: Phaser.GameObjects.Graphics;
  private readonly trailG: Phaser.GameObjects.Graphics;
  private readonly arrowShadow: Phaser.GameObjects.Image;
  private readonly offMark: Phaser.GameObjects.Triangle;
  private readonly dots: Phaser.GameObjects.Image[] = [];
  private readonly clouds: Phaser.GameObjects.Image[] = [];
  // The archer stands side-on in the character's `hold1` pose, bow arm out in front. While the
  // bow is drawn the hanging back arm is left out (pc-hold1-draw) and the character's own `arm`
  // runs from that shoulder to the string; after the release it follows through past the ear.
  private drawBody = 'pc-hold1';
  private grip: [number, number] = [124, 106];   // bow hand on the pose frame
  private lean = 0;
  private releaseT = 0;
  private trail: { x: number; y: number }[] = [];
  private rig = characterRig(playerCharacter());
  clock = 0;

  /** The attract mode's layer: the range drawn inside it, lifted clear of the menu's how-to card. */
  private readonly layer?: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene, base = 0, layer?: Phaser.GameObjects.Container) {
    this.scene = scene;
    this.base = base;
    this.layer = layer;
    const d = (z: number): number => base + z;
    makeArcheryTextures(scene);
    this.put(scene.add.image(0, 0, 'ar-sky').setOrigin(0).setDepth(d(-20)));
    this.put(scene.add.image(0, 0, 'ar-hills-far').setOrigin(0).setDepth(d(-16)));
    this.put(scene.add.image(0, 0, 'ar-hills-near').setOrigin(0).setDepth(d(-12)));
    for (let i = 0; i < 4; i++) {
      const c = this.put(scene.add.image(rng.int(0, W), rng.int(150, 300), i % 2 ? 'cloud1' : 'cloud2').setDepth(d(-15)).setAlpha(0.9).setScale(rng.int(70, 110) / 100));
      this.clouds.push(c);
    }
    [[80, 'tree_pine', 0.9], [420, 'tree_oak', 0.8], [980, 'tree_pine', 0.75], [1180, 'tree_oak', 0.9], [760, 'tree_oak', 0.6]].forEach(([x, k, s]) => {
      this.put(scene.add.image(x as number, GROUND - 6, k as string).setOrigin(0.5, 1).setScale(s as number).setDepth(d(-10)).setTint(0xcfe8cf));
    });
    this.put(scene.add.tileSprite(0, GROUND - 12, W, 112, 'turf').setOrigin(0).setDepth(d(-5)));

    this.stand = this.put(scene.add.graphics().setDepth(d(1)));
    this.face = this.put(scene.add.image(this.tx, this.ty, 'face').setDepth(d(2)));
    const made = makeDrawBody(scene);
    this.drawBody = made.body; this.grip = made.grip;
    this.archer = this.put(scene.add.image(ARCHER_X, GROUND + 2, 'pc-hold1').setOrigin(0.5, ARCHER_ORIGIN_Y).setScale(ARCHER_SCALE).setDepth(d(5)));
    this.put(scene.add.image(ARCHER_X, GROUND + 4, 'ar-glow').setTint(0x000000).setAlpha(0.35).setDisplaySize(90, 18).setDepth(d(4)));
    this.rig = characterRig(playerCharacter());
    const shoulderY = 4 / this.rig.arm[1];   // pivot a few px below the top of the arm
    this.bowG = this.put(scene.add.graphics().setDepth(d(7)));
    this.drawArm = this.put(scene.add.image(0, 0, 'pc-arm').setOrigin(0.5, shoulderY).setDepth(d(8)).setVisible(false));
    this.drawHand = this.put(scene.add.image(0, 0, 'pc-hand').setScale(ARCHER_SCALE).setDepth(d(9)).setVisible(false));
    this.trailG = this.put(scene.add.graphics().setDepth(d(7)));
    this.arrowShadow = this.put(scene.add.image(0, GROUND + 4, 'ar-glow').setTint(0x000000).setAlpha(0).setDisplaySize(60, 8).setDepth(d(-4)));
    for (let i = 0; i < 9; i++) this.dots.push(this.put(scene.add.image(0, 0, 'dot').setDepth(d(7)).setVisible(false)));
    this.offMark = this.put(scene.add.triangle(0, 30, 0, 18, 12, 0, 24, 18, 0xec3013).setDepth(d(50)).setVisible(false));
  }

  /** Adds a piece of the range to the attract mode's layer (kept in depth order there). */
  private put<T extends Phaser.GameObjects.GameObject>(o: T): T {
    if (this.layer) { this.layer.add(o); this.layer.sort('depth'); }
    return o;
  }

  /** Puts up a round's target (the face pops in) and clears the arrows of the last one. */
  setTarget(s: RoundSetup, pop = true): void {
    for (const a of this.stuck) a.img.destroy();
    this.stuck = [];
    this.tx = s.tx; this.tr = s.tr; this.amp = s.amp; this.tspeed = s.tspeed; this.tyBase = s.tyBase;
    this.tt = 0; this.ty = s.tyBase;
    this.scene.tweens.killTweensOf(this.face);
    this.face.setScale(s.tr / 128).setPosition(this.tx, this.tyBase);
    this.drawStand();
    if (pop) {
      this.face.setScale(0);
      this.scene.tweens.add({ targets: this.face, scale: s.tr / 128, duration: 400, delay: 200, ease: 'Back.easeOut' });
    }
  }

  /** An arrow already in the face, `dy` from its centre (the attract mode opens with a round under way). */
  plant(dy: number, rot: number): void {
    const img = this.put(this.scene.add.image(this.tx + 14, this.ty + dy, 'arrow').setOrigin(1, 0.5).setDepth(this.base + 8).setRotation(rot));
    this.stuck.push({ img, dy, onTarget: true });
  }

  private drawStand(): void {
    const g = this.stand;
    g.clear();
    if (this.amp) {
      // a rail the moving target slides on
      const top = this.tyBase - this.amp - this.tr - 20;
      g.fillStyle(0x6b7398).fillRect(this.tx + this.tr * 0.2, top, 10, GROUND - top);
      g.fillStyle(0x9aa3c8).fillRect(this.tx + this.tr * 0.2 + 2, top, 3, GROUND - top);
      g.fillStyle(0x3b3f52).fillRect(this.tx + this.tr * 0.2 - 10, top - 8, 30, 10);
    } else {
      const y = this.tyBase;
      g.lineStyle(10, 0x8a5a2b).lineBetween(this.tx - this.tr * 0.5, GROUND, this.tx - 4, y);
      g.lineStyle(10, 0x8a5a2b).lineBetween(this.tx + this.tr * 0.5, GROUND, this.tx + 4, y);
      g.lineStyle(10, 0x6e4520).lineBetween(this.tx + 12, GROUND, this.tx + 22, y);
    }
  }

  /** Looses an arrow from the bow hand at the bow's angle with `power` (0-1). */
  shoot(power: number): void {
    const v = MIN_V + (MAX_V - MIN_V) * power;
    this.ax = this.gx + Math.cos(this.angle) * 30;
    this.ay = this.gy + Math.sin(this.angle) * 30;
    this.releaseT = 0.42;
    this.trail = [];
    this.avx = Math.cos(this.angle) * v;
    this.avy = Math.sin(this.angle) * v;
    this.flying = this.put(this.scene.add.image(this.ax, this.ay, 'arrow').setOrigin(1, 0.5).setDepth(this.base + 8).setRotation(this.angle));
    this.power = 0;
  }

  /** The target's swing, the arrows stuck in it and the clouds drifting with the wind. */
  update(dt: number): void {
    this.clock += dt;
    if (this.amp) {
      this.tt += dt * this.tspeed;
      this.ty = this.tyBase + Math.sin(this.tt) * this.amp;
    } else this.ty = this.tyBase;
    if (this.face.scale > 0) this.face.y = this.ty;
    for (const s of this.stuck) if (s.onTarget) s.img.y = this.ty + s.dy;
    for (const cl of this.clouds) {
      cl.x += (8 + this.wind * 0.15) * dt;
      if (cl.x > W + 120) cl.x = -120;
      if (cl.x < -120) cl.x = W + 120;
    }
    this.releaseT = Math.max(0, this.releaseT - dt);
  }

  /**
   * Moves the arrow in flight one frame (gravity and wind, three sub-steps). Returns where it
   * ended when it did (the arrow then stays stuck in the face or the grass), else null.
   */
  fly(dt: number): Landing | null {
    const a = this.flying;
    if (!a) return null;
    const steps = 3;
    for (let k = 0; k < steps; k++) {
      const h = dt / steps;
      const px = this.ax, py = this.ay;
      this.avy += GRAV * h;
      this.avx += this.wind * h;
      this.ax += this.avx * h;
      this.ay += this.avy * h;
      // crossing the target plane
      if (px < this.tx && this.ax >= this.tx) {
        const yc = py + (this.ay - py) * (this.tx - px) / (this.ax - px);
        const d = Math.abs(yc - this.ty);
        // the painted face is 124 of the texture's 128 px radius: score exactly what is drawn
        const faceR = this.tr * 124 / 128;
        if (d <= faceR) {
          const ringW = faceR / 10;
          const pts = Math.max(1, 10 - Math.floor(d / ringW));
          a.setPosition(this.tx + 14, yc).setRotation(Math.atan2(this.avy, this.avx));
          this.stuck.push({ img: a, dy: yc - this.ty, onTarget: true });
          this.scene.tweens.add({ targets: a, scaleX: { from: 1.08, to: 1 }, duration: 120, yoyo: true });
          this.scene.tweens.add({ targets: this.face, x: this.tx + 6, duration: 50, yoyo: true });
          const ring = this.put(this.scene.add.image(this.tx, yc, 'ar-ring').setScale(0.1).setDepth(this.base + 6).setTint(pts >= 9 ? 0xffd23f : 0xffffff));
          this.scene.tweens.add({ targets: ring, scale: this.tr / 40, alpha: 0, duration: 380, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
          this.endFlight();
          return { kind: 'target', pts, x: this.tx, y: yc, X: d < ringW / 2 };
        }
      }
      if (this.ay >= GROUND - 2) {
        a.setPosition(this.ax, GROUND + 6).setRotation(Math.atan2(this.avy, this.avx));
        this.stuck.push({ img: a, dy: 0, onTarget: false });
        this.endFlight();
        return { kind: 'ground', x: this.ax, y: GROUND };
      }
      if (this.ax > W + 80 || this.ax < -80) {
        a.destroy();
        this.endFlight();
        return { kind: 'off', x: Phaser.Math.Clamp(this.ax, 80, W - 80), y: 360 };
      }
    }
    a.setPosition(this.ax, this.ay).setRotation(Math.atan2(this.avy, this.avx));
    this.trail.push({ x: this.ax, y: this.ay });
    if (this.trail.length > 14) this.trail.shift();
    // off the top of the screen: a marker shows where the arrow is
    this.offMark.setVisible(this.ay < 0).setPosition(Phaser.Math.Clamp(this.ax, 20, W - 20), 26);
    return null;
  }

  private endFlight(): void {
    this.flying = undefined;
    this.trail = [];
    this.offMark.setVisible(false);
  }

  /** A point of the pose frame (px) in the world, with the archer's position, scale and lean. */
  private framePt(fx: number, fy: number): [number, number] {
    const lx = (fx - CHARACTER_FRAME.width / 2) * ARCHER_SCALE, ly = (fy - CHARACTER_FRAME.height * CHARACTER_FRAME.originY) * ARCHER_SCALE;
    const c = Math.cos(this.lean), s = Math.sin(this.lean);
    return [this.archer.x + lx * c - ly * s, this.archer.y + lx * s + ly * c];
  }

  /**
   * Draws the bow, the string, the drawing arm, the nocked arrow and the power gauge. `aiming`:
   * an arrow is on the string; `drawing`: the string is being pulled.
   */
  drawBow(dt: number, aiming: boolean, drawing: boolean): void {
    const g = this.bowG;
    g.clear();
    drawing = aiming && drawing;
    const follow = this.releaseT > 0;
    // the archer leans back a little to shoot high, and steps into it with the draw
    const target = aiming || follow ? Phaser.Math.Clamp(this.angle * 0.42, -0.36, 0.1) : 0;
    this.lean += (target - this.lean) * Math.min(1, dt * 10);
    this.archer.setRotation(this.lean).setTexture(drawing || follow ? this.drawBody : 'pc-hold1');
    const [gx, gy] = this.framePt(this.grip[0], this.grip[1]);
    this.gx = gx; this.gy = gy;
    const ang = this.angle;
    const cos = Math.cos(ang), sin = Math.sin(ang);
    const P = (lx: number, ly: number): [number, number] => [gx + lx * cos - ly * sin, gy + lx * sin + ly * cos];
    // the string comes back to the anchor by the jaw at once, then a little further with power
    const pull = drawing ? (30 + this.power * 12) * ARCHER_SCALE / 0.76 : follow ? 2 : 4;
    const shakeAmt = this.power > 0.95 ? Math.sin(this.clock * 60) * 1.2 : 0;
    // after the release the string thrums
    const thrum = follow ? Math.sin(this.releaseT * 90) * 6 * (this.releaseT / 0.42) : 0;
    // limbs bend more as the string comes back
    const bend = 26 + (drawing ? this.power * 8 : 0);
    const curve = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(...P(-6, -52)), new Phaser.Math.Vector2(...P(bend, 0)), new Phaser.Math.Vector2(...P(-6, 52)));
    g.lineStyle(9, 0x4a2608).strokePoints(curve.getPoints(16));
    g.lineStyle(4, 0xc08546).strokePoints(curve.getPoints(16));
    const [sx1, sy1] = P(-6, -52), [sx2, sy2] = P(-6, 52), [nx, ny] = P(-pull + thrum, shakeAmt);
    g.lineStyle(2, 0xffffff, 0.9).lineBetween(sx1, sy1, nx, ny).lineBetween(nx, ny, sx2, sy2);
    // grip wrap over the bow hand
    const [wx, wy] = P(4, 0);
    g.fillStyle(0x2a1405).fillCircle(wx, wy, 5);
    // the drawing arm: from the back shoulder to the string, or flung back after the release
    if (drawing || follow) {
      const shoulder = this.framePt(BACK_SHOULDER[0], BACK_SHOULDER[1]);
      let hx = nx, hy = ny;
      if (follow) {
        const k = 1 - this.releaseT / 0.42;
        const [ax, ay] = P(-34, 0);
        const back = Phaser.Math.Easing.Cubic.Out(Math.min(1, k * 2.5));
        hx = ax - back * 26 * ARCHER_SCALE / 0.76; hy = ay - back * 14 * ARCHER_SCALE / 0.76;
      }
      this.drawArm.setVisible(true); this.drawHand.setVisible(true);
      this.poseArm(shoulder, hx, hy);
    } else { this.drawArm.setVisible(false); this.drawHand.setVisible(false); }
    // nocked arrow
    if (aiming) {
      const [tx, ty] = P(-pull + 92, shakeAmt);
      g.lineStyle(4, 0x8a5a2b).lineBetween(nx, ny, tx, ty);
      g.fillStyle(0xc9cdd8).fillTriangle(tx + cos * 8, ty + sin * 8, tx - sin * 5, ty + cos * 5, tx + sin * 5, ty - cos * 5);
      const [fx1, fy1] = P(-pull + 4, -5), [fx2, fy2] = P(-pull + 4, 5), [fx3, fy3] = P(-pull + 16, 0);
      g.fillStyle(0xec3013).fillTriangle(fx1, fy1, fx2, fy2, fx3, fy3);
    }
    // power gauge
    if (aiming && this.power > 0) {
      g.fillStyle(0x000000, 0.5).fillRoundedRect(BX - 82, GROUND + 22, 164, 22, 8);
      const col = this.power > 0.85 ? 0xec3013 : this.power > 0.5 ? 0xffd23f : 0x5dff7a;
      g.fillStyle(col).fillRoundedRect(BX - 78, GROUND + 26, 156 * this.power, 14, 6);
      g.fillStyle(0xffffff, 0.35).fillRoundedRect(BX - 76, GROUND + 27, 152 * this.power, 4, 2);
    }
  }

  /** Points the drawing arm from a shoulder (world) to a hand position in the world. */
  private poseArm(shoulder: [number, number], hx: number, hy: number): void {
    const [sx, sy] = shoulder;
    const dist = Math.hypot(hx - sx, hy - sy);
    // the arm image hangs down from the shoulder; it shortens a little when the hand comes close
    const length = this.rig.arm[1] * ARCHER_SCALE;
    this.drawArm.setPosition(sx, sy).setRotation(Math.atan2(hy - sy, hx - sx) - Math.PI / 2)
      .setScale(ARCHER_SCALE, ARCHER_SCALE * Phaser.Math.Clamp(dist / length, 0.6, 1.25));
    this.drawHand.setPosition(hx, hy).setRotation(this.drawArm.rotation);
  }

  /** The dotted guide along the first `span` s of the flight (it ignores the wind). */
  drawPreview(show: boolean, span: number): void {
    const v = MIN_V + (MAX_V - MIN_V) * this.power;
    show = show && this.power > 0.05;
    this.dots.forEach((d, i) => {
      if (!show) { d.setVisible(false); return; }
      const tt = ((i + 1) / this.dots.length) * span;
      const x = this.gx + Math.cos(this.angle) * (30 + v * tt);
      const y = this.gy + Math.sin(this.angle) * 30 + Math.sin(this.angle) * v * tt + 0.5 * GRAV * tt * tt;
      d.setVisible(true).setPosition(x, y).setAlpha(1 - i / this.dots.length).setScale(0.9 - i * 0.06);
    });
  }

  /** A fading streak behind the arrow in flight and its shadow on the grass. */
  drawTrail(): void {
    const tg = this.trailG;
    tg.clear();
    if (this.flying) {
      for (let i = 1; i < this.trail.length; i++) {
        const a = this.trail[i - 1], b = this.trail[i], f = i / this.trail.length;
        tg.lineStyle(1 + f * 3, 0xffffff, 0.45 * f).lineBetween(a.x, a.y, b.x, b.y);
      }
      const h = Math.max(0, GROUND - this.ay);
      this.arrowShadow.setPosition(this.ax - 30, GROUND + 4).setAlpha(Math.max(0.08, 0.4 - h / 1200)).setDisplaySize(70 + h * 0.08, 8);
    } else this.arrowShadow.setAlpha(0);
  }

  /** Splinters and dust at a landing, at the range's own depth (the core's burst sits over the HUD). */
  chips(x: number, y: number, tint: number[], n: number, speed: number): void {
    const em = this.put(this.scene.add.particles(x, y, 'ar-glow', {
      speed: { min: speed * 0.3, max: speed }, angle: { min: 0, max: 360 }, scale: { start: 0.12, end: 0 },
      alpha: { start: 1, end: 0 }, lifespan: { min: 250, max: 600 }, tint, emitting: false,
    }).setDepth(this.base + 10));
    em.explode(n);
    this.scene.time.delayedCall(800, () => em.destroy());
  }
}

/**
 * Where an arrow loosed at `angle` with `power` crosses the target's x (no wind change mid-flight,
 * the Play scene's integration at 60 fps), or null when it lands first: the attract-mode bot's eye.
 */
export function crossingY(gx: number, gy: number, angle: number, power: number, wind: number, tx: number): { y: number; t: number } | null {
  const v = MIN_V + (MAX_V - MIN_V) * power;
  let x = gx + Math.cos(angle) * 30, y = gy + Math.sin(angle) * 30;
  let vx = Math.cos(angle) * v, vy = Math.sin(angle) * v;
  const h = 1 / 180;
  for (let t = 0; t < 4; t += h) {
    const px = x, py = y;
    vy += GRAV * h; vx += wind * h;
    x += vx * h; y += vy * h;
    if (px < tx && x >= tx) return { y: py + (y - py) * (tx - px) / (x - px), t };
    if (y >= GROUND - 2 || x < -80) return null;
  }
  return null;
}
