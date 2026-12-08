import Phaser from 'phaser';
import { rng } from '@core';
import { neonArc, neonBar } from './art';

// The course of gates, shared by the Play scene and the menu's attract mode (demo.ts): how gates,
// rings, bars, stars and colour switchers are generated, how they turn and slide, and which colour
// the ball meets where. The rules live here once, so the demo hops through the course a round builds.

/** Cyan, magenta, yellow, purple: the four gate colours. */
export const PALETTE = [0x3ee6ff, 0xff4fa3, 0xffd23f, 0x8b5cff];

export const GRAVITY = 1750;
export const HOP_V = -650;
export const BALL_R = 20;
export const RING_T = 28;
export const BAR_T = 28;
export const SEG_W = 180;          // bar segment width (4 segments = one 720px period)
export const LEVEL_EVERY = 5;      // gates per level

export interface Ring {
  g: Phaser.GameObjects.Graphics;
  r: number;
  cols: number[];
  speed: number;            // degrees per second (signed)
  wobble: number;           // 0 = steady, >0 = speed pulses
  mirrorOf?: Ring;          // inner ring of a double gate: mirror image of the outer ring
}
export interface Bar {
  g: Phaser.GameObjects.Graphics;
  y: number;
  cols: number[];
  phase: number;            // 0..720
  speed: number;            // px per second (signed)
}
export interface Gate {
  y: number;
  top: number;
  bottom: number;
  rings: Ring[];
  bars: Bar[];
  star?: Phaser.GameObjects.Image;
  starGlow?: Phaser.GameObjects.Image;
  sw?: Phaser.GameObjects.Image;
  swGlow?: Phaser.GameObjects.Image;
  passed: boolean;
}

/**
 * The gates of one run. In play every piece is added to the scene at the game's depths; the menu's
 * demo passes a `layer` (a container it scrolls, since the menu's camera stays put) and the pieces
 * go into it in the same order.
 */
export class Course {
  gates: Gate[] = [];
  /** Gates made so far (sets the level of the next one). */
  made = 0;
  /** Top edge of the highest gate. */
  lastY = 0;
  clock = 0;

  constructor(private scene: Phaser.Scene, private layer?: Phaser.GameObjects.Container) {}

  private put<T extends Phaser.GameObjects.GameObject & { setDepth(d: number): T }>(o: T, depth: number): T {
    if (this.layer) this.layer.add(o); else o.setDepth(depth);
    return o;
  }

  /** Builds gates up to 900 px above the top of the view. */
  fill(scrollY: number): void {
    while (this.lastY > scrollY - 900) this.makeGate();
  }

  private makeGate(): void {
    const width = 720;
    const lvl = 1 + Math.floor(this.made / LEVEL_EVERY);
    const kinds: string[] = ['ring'];
    if (lvl >= 2) kinds.push('bar', 'ring');
    if (lvl >= 3) kinds.push('double');
    if (lvl >= 4) kinds.push('bars', 'small');
    if (lvl >= 6) kinds.push('double', 'small');
    const kind = this.made === 0 ? 'ring' : rng.pick(kinds);
    const dir = rng.chance(0.5) ? 1 : -1;
    const rot = Math.min(220, 62 + lvl * 13) * dir;
    const slide = Math.min(430, 130 + lvl * 26) * dir;
    const wobble = lvl >= 5 && rng.chance(0.4) ? 0.7 : 0;
    // vertical extent of this gate around its centre
    const ext: Record<string, [number, number]> = {
      ring: [190, 190], small: [140, 140], double: [230, 230], bar: [16, 150], bars: [90, 90],
    };
    const [up, down] = ext[kind];
    const gap = this.made === 0 ? 250 : Math.max(250, 340 - lvl * 9);
    const y = this.lastY - gap - down;

    const gate: Gate = { y, top: y - up, bottom: y + down, rings: [], bars: [], passed: false };
    let starY = y;
    if (kind === 'ring' || kind === 'small') {
      const r = kind === 'small' ? 125 : 175;
      gate.rings.push(this.makeRing(width / 2, y, r, kind === 'small' ? rot * 1.35 : rot, wobble));
    } else if (kind === 'double') {
      // the inner ring mirrors the outer one (gear look) so the colours meet at the top and bottom
      const outer = this.makeRing(width / 2, y, 215, rot, wobble);
      gate.rings.push(outer, this.makeRing(width / 2, y, 158, 0, 0, outer));
    } else if (kind === 'bar') {
      gate.bars.push(this.makeBar(y, slide));
      starY = y + 115;
    } else {
      gate.bars.push(this.makeBar(y - 75, slide));
      gate.bars.push(this.makeBar(y + 75, -slide * 0.85));
    }
    const sc = this.scene;
    gate.starGlow = this.put(sc.add.image(width / 2, starY, 'cg-glow').setScale(0.6).setTint(0xffd23f).setAlpha(0.55).setBlendMode(Phaser.BlendModes.ADD), 9);
    gate.star = this.put(sc.add.image(width / 2, starY, 'cg-star').setScale(0.42), 10);
    sc.tweens.add({ targets: gate.star, scale: 0.5, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    sc.tweens.add({ targets: gate.starGlow, alpha: 0.25, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // colour switcher halfway between the previous gate and this one
    if (this.made > 0) {
      const swy = this.lastY - gap / 2;
      gate.swGlow = this.put(sc.add.image(width / 2, swy, 'cg-glow').setScale(0.8).setAlpha(0.45).setBlendMode(Phaser.BlendModes.ADD), 9);
      sc.tweens.add({ targets: gate.swGlow, scale: 1, alpha: 0.2, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const sw = this.put(sc.add.image(width / 2, swy, 'cg-orb'), 10);
      sc.tweens.add({ targets: sw, angle: 360, duration: 1800, repeat: -1 });
      gate.sw = sw;
    }

    // spawn tween: gates fade in
    for (const o of [...gate.rings.map((r) => r.g), ...gate.bars.map((b) => b.g)]) {
      o.setAlpha(0);
      sc.tweens.add({ targets: o, alpha: 1, duration: 400 });
    }

    this.gates.push(gate);
    this.lastY = gate.top;
    this.made++;
  }

  private makeRing(x: number, y: number, r: number, speed: number, wobble: number, mirrorOf?: Ring): Ring {
    const cols = mirrorOf ? mirrorOf.cols : rng.shuffle([...PALETTE]);
    const g = this.put(this.scene.add.graphics({ x, y }), 5);
    cols.forEach((c, i) => {
      const a0 = mirrorOf ? 180 - (i + 1) * 90 : i * 90;
      neonArc(g, r, a0 + 1.5, a0 + 90 - 1.5, RING_T, c);
    });
    g.angle = mirrorOf ? -mirrorOf.g.angle : rng.int(0, 3) * 90 + 45;
    return { g, r, cols, speed, wobble, mirrorOf };
  }

  private makeBar(y: number, speed: number): Bar {
    const cols = rng.shuffle([...PALETTE]);
    const g = this.put(this.scene.add.graphics({ x: 0, y }), 5);
    for (let i = 0; i < 8; i++) neonBar(g, i * SEG_W + 6, SEG_W - 12, BAR_T, cols[i % 4]);
    const phase = rng.int(0, 719);
    g.x = -phase;
    return { g, y, cols, phase, speed };
  }

  /** The angle a ring will be at `ahead` seconds from now (its wobble taken as it is now). */
  private angleIn(r: Ring, ahead: number): number {
    if (r.mirrorOf) return -this.angleIn(r.mirrorOf, ahead);
    const k = r.wobble ? 1 + r.wobble * Math.sin(this.clock * 2.4) : 1;
    return r.g.angle + r.speed * k * ahead;
  }

  /** Colour of a ring at world angle `ang` (degrees, y down), now or `ahead` seconds from now. */
  ringColour(r: Ring, ang: number, ahead = 0): number {
    const src = r.mirrorOf ?? r;
    const a = r.mirrorOf ? 180 - ang : ang;
    const srcAngle = ahead ? this.angleIn(src, ahead) : src.g.angle;
    const local = (((a - srcAngle) % 360) + 360) % 360;
    return src.cols[Math.floor(local / 90) % 4];
  }

  /** Colour of a bar under x, now or `ahead` seconds from now. */
  barColour(b: Bar, x: number, ahead = 0): number {
    const phase = (((b.phase + b.speed * ahead) % 720) + 720) % 720;
    const local = (x + phase) % 720;
    return b.cols[Math.floor(local / SEG_W) % 4];
  }

  /** Whether a ball of colour `col` at (x, y) touches another colour on this gate. */
  wrongAt(gate: Gate, x: number, y: number, col: number, ahead = 0): boolean {
    for (const r of gate.rings) {
      const dy = y - gate.y;
      if (Math.abs(Math.abs(dy) - r.r) < RING_T / 2 + BALL_R - 5) {
        if (this.ringColour(r, dy > 0 ? 90 : 270, ahead) !== col) return true;
      }
    }
    for (const b of gate.bars) {
      if (Math.abs(y - b.y) < BAR_T / 2 + BALL_R - 5) {
        if (this.barColour(b, x, ahead) !== col) return true;
      }
    }
    return false;
  }

  /** Turns the rings and slides the bars. */
  step(dt: number): void {
    this.clock += dt;
    for (const gate of this.gates) {
      for (const r of gate.rings) {
        if (r.mirrorOf) { r.g.angle = -r.mirrorOf.g.angle; continue; }
        const k = r.wobble ? 1 + r.wobble * Math.sin(this.clock * 2.4) : 1;
        r.g.angle += r.speed * k * dt;
      }
      for (const b of gate.bars) {
        b.phase = (((b.phase + b.speed * dt) % 720) + 720) % 720;
        b.g.x = -b.phase;
      }
    }
  }

  /** Frees the gates whose top is below `bottom`. */
  recycle(bottom: number): void {
    this.gates = this.gates.filter((g) => {
      if (g.top < bottom) return true;
      this.free(g);
      return false;
    });
  }

  destroy(): void {
    for (const g of this.gates) this.free(g);
    this.gates = [];
  }

  private free(g: Gate): void {
    // their pulses, spins, fades and fade-ins stop with them
    const parts = [...g.rings.map((r) => r.g), ...g.bars.map((b) => b.g), g.star, g.sw, g.starGlow, g.swGlow].filter((o) => o);
    this.scene.tweens.killTweensOf(parts);
    for (const r of g.rings) r.g.destroy();
    for (const b of g.bars) b.g.destroy();
    g.star?.destroy(); g.sw?.destroy(); g.starGlow?.destroy(); g.swGlow?.destroy();
  }
}
