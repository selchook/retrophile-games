import Phaser from 'phaser';
import { rng, burst } from '@core';
import { PALETTE } from './symbols';

// The wheel and its waves, shared by the Play scene and the menu's attract mode (demo.ts): the
// ring and its colours, which segment faces a direction, how a wave's arrivals are planned (always
// solvable), how dots fly in, and how the ring, the dots, their guides and the turning rays are
// drawn. The rules live here once, so the demo plays the waves a round plays.

export const CX = 360;
export const CY = 720;
export const RING_R = 124;          // middle of the ring band
export const RING_T = 50;           // band thickness
export const DOT_R = 26;
export const HIT_R = RING_R + RING_T / 2 + DOT_R * 0.55;
export const RAINBOW = -1;
const MIN_GAP = 0.16;        // s between two arrivals that need the same ring rotation
const TURN_TIME = 0.15;      // extra s per ring step the player has to tap between two arrivals

export interface Dot {
  c: Phaser.GameObjects.Container;
  ang: number;               // degrees, Phaser convention (clockwise, 0 = right)
  dist: number;
  speed: number;
  col: number;               // palette index or RAINBOW
  arrive: number;            // wave time it reaches the ring
}

export interface Planned { arrive: number; ang: number; col: number }

/**
 * One run's wheel. `dep` shifts every layer (the menu's demo draws it under the menu, -120). The
 * Play scene's depths: rays -10, guides 4, dots 8, the core 9, the ring 10.
 */
export class Wheel {
  readonly ring: Phaser.GameObjects.Container;
  readonly core: Phaser.GameObjects.Arc;
  private ringG: Phaser.GameObjects.Graphics;
  private ringSyms: Phaser.GameObjects.Image[] = [];
  private guides: Phaser.GameObjects.Graphics;
  private bg: Phaser.GameObjects.Graphics;
  cols: number[] = [];
  segs = 4;
  rot = 0;            // logical rotation (degrees)
  shown = 0;          // drawn rotation, eases toward rot
  dots: Dot[] = [];
  plan: Planned[] = [];
  wave = 0;
  waveTime = 0;
  travel = 2;
  clock = 0;

  /**
   * `fx` bursts particles (the core's burst in play; the menu's demo passes its own emitter, which
   * stays under the menu).
   */
  constructor(
    private scene: Phaser.Scene, private dep = 0,
    private fx: (x: number, y: number, cols: number[], n: number, speed: number) => void = (x, y, cols, n, speed) => burst(scene, x, y, cols, n, speed),
  ) {
    this.bg = scene.add.graphics().setDepth(-10 + dep);
    this.guides = scene.add.graphics().setDepth(4 + dep);
    this.ring = scene.add.container(CX, CY).setDepth(10 + dep);
    this.ringG = scene.add.graphics();
    this.ring.add(this.ringG);
    this.core = scene.add.circle(CX, CY, RING_R - RING_T / 2 - 8, 0x1c1830).setStrokeStyle(4, 0xffffff, 0.25).setDepth(9 + dep);
  }

  get stepDeg(): number { return 360 / this.segs; }

  buildRing(first = false): void {
    this.cols = rng.shuffle([...Array(this.segs).keys()]);
    this.ringSyms.forEach((s) => s.destroy());
    this.ringSyms = [];
    this.drawRing();
    this.cols.forEach((c, i) => {
      const a = Phaser.Math.DegToRad((i + 0.5) * this.stepDeg);
      const img = this.scene.add.image(Math.cos(a) * RING_R, Math.sin(a) * RING_R, `sym-${c}`).setScale(0.56);
      this.ring.add(img);
      this.ringSyms.push(img);
    });
    this.rot = 0; this.shown = 0; this.ring.angle = 0;
    if (!first) {
      this.ring.setScale(0.3);
      this.scene.tweens.add({ targets: this.ring, scale: 1, duration: 450, ease: 'Back.easeOut' });
      this.fx(CX, CY, PALETTE.slice(0, this.segs), 40, 420);
    }
  }

  drawRing(flashSeg = -1): void {
    const g = this.ringG;
    if (!g.active) return;
    g.clear();
    g.fillStyle(0x000000, 0.45).fillCircle(0, 6, RING_R + RING_T / 2 + 6);
    for (let i = 0; i < this.segs; i++) {
      const a0 = Phaser.Math.DegToRad(i * this.stepDeg + 1.2), a1 = Phaser.Math.DegToRad((i + 1) * this.stepDeg - 1.2);
      g.lineStyle(RING_T, i === flashSeg ? 0xffffff : PALETTE[this.cols[i]], 1).beginPath().arc(0, 0, RING_R, a0, a1).strokePath();
      g.lineStyle(6, 0xffffff, 0.28).beginPath().arc(0, 0, RING_R + RING_T / 2 - 6, a0, a1).strokePath();
    }
    g.lineStyle(4, 0x000000, 0.6).strokeCircle(0, 0, RING_R + RING_T / 2).strokeCircle(0, 0, RING_R - RING_T / 2);
  }

  /** Palette index of the segment at world angle `ang` (degrees), at rotation `rot`. */
  segAt(ang: number, rot = this.rot): number {
    const local = (((ang - rot) % 360) + 360) % 360;
    return Math.floor(local / this.stepDeg) % this.segs;
  }

  /**
   * Starts the next wave: the ring gains a colour when due (rebuilt, true is returned) and the
   * wave's arrivals are planned on the wave clock.
   */
  planWave(): boolean {
    this.wave++;
    const w = this.wave;
    const want = w >= 7 ? 6 : w >= 4 ? 5 : 4;
    const grow = want !== this.segs;
    if (grow) {
      this.segs = want;
      this.buildRing();
    }
    // plan the wave: arrival times on the wave clock
    // stage two past wave 11, where the first-stage caps are all reached: `late` rises from 0
    // toward 1 (0.63 at wave 17) and eases travel, gap and pair chance toward a fixed ceiling
    const late = 1 - Math.exp(-Math.max(0, w - 11) / 6);
    this.travel = Math.max(1.05, 2.35 - 0.13 * (w - 1)) - 0.2 * late;
    const n = 8 + w * 3;
    const gapBase = Math.max(0.32, 0.85 - 0.06 * (w - 1)) - 0.06 * late;
    const doubleP = w >= 5 ? Math.min(0.3, 0.06 * (w - 4)) + 0.1 * late : 0;
    const rainbowP = w >= 3 ? 0.07 : 0;
    this.plan = [];
    let at = this.travel + (grow ? 1.6 : 1.0);
    let lastAng = -999;
    // Every dot needs the ring at one rotation (in steps). Two dots in a row that need rotations
    // far apart get enough time between them for the taps, so a wave can always be matched.
    const segs = this.segs;
    const turns = (a: number, b: number) => { const d = Math.abs(a - b) % segs; return Math.min(d, segs - d); };
    let prevAt = -1, prevR = -1;
    const fit = (r: number) => {
      if (prevR >= 0) at = Math.max(at, prevAt + MIN_GAP + TURN_TIME * turns(prevR, r));
      prevAt = at; prevR = r;
    };
    for (let i = 0; i < n; i++) {
      const stepDeg = this.stepDeg;
      if (rng.chance(doubleP) && i > 1) {
        // two dots at once: their colours fit one rotation of the ring, so it is always solvable
        const r = rng.int(0, segs - 1);
        const k1 = rng.int(0, segs - 1);
        let k2 = (k1 + rng.int(1, segs - 1)) % segs;
        if (k2 === k1) k2 = (k1 + 1) % segs;
        fit(r);
        for (const k of [k1, k2]) {
          const ang = (k + 0.5) * stepDeg;
          const seg = (((k - r) % segs) + segs) % segs;
          this.plan.push({ arrive: at, ang, col: this.cols[seg] });
        }
        at += gapBase * 1.9;
        continue;
      }
      let k = rng.int(0, segs - 1);
      if ((k + 0.5) * stepDeg === lastAng && rng.chance(0.5)) k = (k + 1) % segs;
      const ang = (k + 0.5) * stepDeg + Phaser.Math.FloatBetween(-stepDeg * 0.18, stepDeg * 0.18);
      lastAng = (k + 0.5) * stepDeg;
      const col = rng.chance(rainbowP) ? RAINBOW : this.cols[rng.int(0, segs - 1)];
      if (col !== RAINBOW) fit((((k - this.cols.indexOf(col)) % segs) + segs) % segs);
      this.plan.push({ arrive: at, ang, col });
      at += gapBase * Phaser.Math.FloatBetween(0.85, 1.45);
    }
    this.waveTime = 0;
    return grow;
  }

  spawn(pl: Planned): void {
    const a = Phaser.Math.DegToRad(pl.ang);
    const dx = Math.cos(a), dy = Math.sin(a);
    // start at the edge of the play area along this direction
    const lim = [dx > 0 ? (690 - CX) / dx : dx < 0 ? (30 - CX) / dx : 1e9, dy > 0 ? (1240 - CY) / dy : dy < 0 ? (170 - CY) / dy : 1e9];
    const dist = Math.min(...lim);
    const sc = this.scene;
    const c = sc.add.container(CX + dx * dist, CY + dy * dist).setDepth(8 + this.dep);
    const g = sc.add.graphics();
    g.fillStyle(0x000000, 0.5).fillCircle(0, 4, DOT_R + 4);
    if (pl.col === RAINBOW) {
      PALETTE.forEach((col, i) => {
        g.fillStyle(col, 1).slice(0, 0, DOT_R, Phaser.Math.DegToRad(i * 60), Phaser.Math.DegToRad((i + 1) * 60)).fillPath();
      });
      g.lineStyle(4, 0xffffff, 1).strokeCircle(0, 0, DOT_R);
      c.add(g);
    } else {
      g.fillStyle(PALETTE[pl.col], 1).fillCircle(0, 0, DOT_R);
      g.lineStyle(4, 0xffffff, 0.9).strokeCircle(0, 0, DOT_R);
      g.fillStyle(0xffffff, 0.35).fillCircle(-8, -9, 7);
      c.add([g, sc.add.image(0, 0, `sym-${pl.col}`).setScale(0.48)]);
    }
    c.setScale(0);
    sc.tweens.add({ targets: c, scale: 1, duration: 220, ease: 'Back.easeOut' });
    const speed = (dist - HIT_R) / this.travel;
    this.dots.push({ c, ang: pl.ang, dist, speed, col: pl.col, arrive: pl.arrive });
  }

  /** The clock, the turning rays and the ring easing to its logical angle (unless held by a drag). */
  turn(dt: number, held = false): void {
    this.clock += dt;
    this.drawBg();
    if (!held) this.shown += (this.rot - this.shown) * Math.min(1, dt * 22);
    this.ring.angle = this.shown;
    for (const s of this.ringSyms) s.angle = -this.shown;
  }

  /**
   * Runs the wave clock (when `playing`), spawns the dots that are due and flies every dot in,
   * drawing its guide line and the target mark on the ring's edge. A dot that reaches the ring goes
   * to `arrive`; when that returns false (the run ended) the rest wait.
   */
  flow(dt: number, playing: boolean, arrive: (d: Dot) => boolean): void {
    if (playing) {
      this.waveTime += dt;
      while (this.plan.length && this.waveTime >= this.plan[0].arrive - this.travel) this.spawn(this.plan.shift()!);
    }
    const gd = this.guides;
    gd.clear();
    for (const d of [...this.dots]) {
      d.dist -= d.speed * dt;
      const a = Phaser.Math.DegToRad(d.ang);
      d.c.setPosition(CX + Math.cos(a) * d.dist, CY + Math.sin(a) * d.dist);
      // faint guide line + target mark on the ring edge for the next dots
      const col = d.col === RAINBOW ? 0xffffff : PALETTE[d.col];
      const near = Phaser.Math.Clamp(1 - (d.dist - HIT_R) / 500, 0.15, 1);
      gd.lineStyle(3, col, 0.18 * near).lineBetween(CX + Math.cos(a) * (HIT_R + 4), CY + Math.sin(a) * (HIT_R + 4), d.c.x, d.c.y);
      const half = Phaser.Math.DegToRad(Math.min(12, this.stepDeg * 0.2));
      gd.lineStyle(8, col, 0.35 + 0.5 * near).beginPath().arc(CX, CY, RING_R + RING_T / 2 + 12, a - half, a + half).strokePath();
      if (d.dist <= HIT_R) {
        this.dots.splice(this.dots.indexOf(d), 1);
        if (!arrive(d)) return;
      }
    }
  }

  /** A matched dot: it pops, the ring kicks and its segment flashes white. */
  hit(d: Dot, seg: number, alive: () => boolean): void {
    const sc = this.scene;
    sc.tweens.add({ targets: d.c, scale: 1.8, alpha: 0, duration: 160, onComplete: () => d.c.destroy() });
    sc.tweens.killTweensOf(this.ring);
    this.ring.setScale(1);
    sc.tweens.add({ targets: this.ring, scale: 1.06, duration: 60, yoyo: true });
    this.drawRing(seg);
    sc.time.delayedCall(70, () => { if (alive()) this.drawRing(); });
  }

  private drawBg(): void {
    const g = this.bg;
    g.clear();
    g.fillStyle(0x15112a, 1).fillRect(0, 0, 720, 1280);
    // slowly turning rays in the ring colours
    for (let i = 0; i < 12; i++) {
      const a = Phaser.Math.DegToRad(i * 30 + this.clock * 6);
      g.fillStyle(PALETTE[this.cols[i % this.segs] ?? 0], 0.05);
      g.slice(CX, CY, 1100, a, a + Phaser.Math.DegToRad(12)).fillPath();
    }
    g.fillStyle(0xffffff, 0.04).fillCircle(CX, CY, HIT_R + 70 + Math.sin(this.clock * 3) * 6);
  }

  /** Clears the dots (a new run in the demo). */
  clearDots(): void {
    for (const d of this.dots) { this.scene.tweens.killTweensOf(d.c); d.c.destroy(); }
    this.dots = []; this.plan = [];
  }

  destroy(): void {
    this.clearDots();
    this.scene.tweens.killTweensOf(this.ring);
    for (const o of [this.bg, this.guides, this.ring, this.core]) o.destroy();
  }
}
