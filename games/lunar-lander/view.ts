import Phaser from 'phaser';
import { ensurePixel, rng, txt } from '@core';
import { LS, STEP, W, groundAt, type Craft, type Pad } from './sim';

// The moon on screen, shared by the Play scene and the menu's attract mode (demo.ts): the starry
// sky and the planet, the terrain with its pads and their multipliers, and the module with its
// flame, exhaust and the dust it kicks up near the ground. Depths are offset by `base`, so the
// demo can sit far below the menu; the demo also passes a container (`layer`), lifted clear of the
// menu's how-to card.

/** Retro lunar module drawn once with Graphics (64x64, feet at y=59). */
export function makeLanderTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists('lander')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.lineStyle(3, 0xb0b4c0);
  g.lineBetween(16, 38, 5, 58).lineBetween(48, 38, 59, 58).lineBetween(22, 42, 12, 58).lineBetween(42, 42, 52, 58);
  g.fillStyle(0xb0b4c0).fillRect(0, 57, 12, 4).fillRect(52, 57, 12, 4);
  g.fillStyle(0x55555f).fillTriangle(26, 44, 38, 44, 42, 54).fillTriangle(26, 44, 22, 54, 42, 54);
  g.fillStyle(0xd9a520).fillRect(12, 30, 40, 15);
  g.fillStyle(0xf2c94c).fillRect(12, 30, 40, 4);
  g.fillStyle(0xa77a12).fillRect(20, 36, 3, 9).fillRect(41, 36, 3, 9);
  g.fillStyle(0xd7dbe6).fillPoints([{ x: 20, y: 30 }, { x: 18, y: 18 }, { x: 25, y: 7 }, { x: 39, y: 7 }, { x: 46, y: 18 }, { x: 44, y: 30 }], true);
  g.fillStyle(0x9aa0b0).fillRect(18, 22, 28, 3);
  g.fillStyle(0x1e3a7a).fillCircle(32, 17, 6);
  g.fillStyle(0x7fb2ff).fillCircle(30, 15, 2);
  g.fillStyle(0xd7dbe6).fillRect(31, 0, 2, 7);
  g.generateTexture('lander', 64, 64);
  g.destroy();
}

/**
 * The sky: `stars` scattered from x0 to x1 (default the field's 0..W) and top to bottom, and the planet.
 * Landscape scatters them over the crater walls beside the field too.
 */
export interface SkyOptions { stars: number; top: number; bottom: number; planetX: number; planetY: number; planetScale: number; x0?: number; x1?: number }

/** How far the crater walls reach beyond the field on each side (landscape shows them; portrait does not). */
export const WALL_REACH = 620;

export class MoonView {
  readonly lander: Phaser.GameObjects.Image;
  readonly flame: Phaser.GameObjects.Image;
  readonly exhaust: Phaser.GameObjects.Particles.ParticleEmitter;
  readonly dust: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly terrainG: Phaser.GameObjects.Graphics;
  private padLabels: Phaser.GameObjects.Text[] = [];

  constructor(private readonly scene: Phaser.Scene, private readonly base = 0, sky: SkyOptions, private readonly layer?: Phaser.GameObjects.Container) {
    makeLanderTexture(scene);
    const d = (n: number) => base + n;
    for (let i = 0; i < sky.stars; i++) {
      this.put(scene.add.image(rng.int(sky.x0 ?? 0, sky.x1 ?? W), rng.int(sky.top, sky.bottom), 'star').setScale(0.05 + Math.random() * 0.16).setAlpha(0.2 + Math.random() * 0.5).setDepth(d(0)));
    }
    this.put(scene.add.image(sky.planetX, sky.planetY, 'planet').setScale(sky.planetScale).setTint(0x8fb4ff).setAlpha(0.8).setDepth(d(0)));
    this.terrainG = this.put(scene.add.graphics().setDepth(d(2)));
    this.exhaust = this.put(scene.add.particles(0, 0, ensurePixel(scene), {
      speed: { min: 60, max: 160 }, lifespan: 420, scale: { start: 1.8, end: 0 }, tint: [0xffd23f, 0xff7b00, 0xffffff], frequency: 16, emitting: false,
    }).setDepth(d(8)));
    this.dust = this.put(scene.add.particles(0, 0, ensurePixel(scene), {
      speedX: { min: -220, max: 220 }, speedY: { min: -60, max: -10 }, lifespan: 500, scale: { start: 1.6, end: 0 }, tint: 0x9a9aa8, frequency: 25, emitting: false,
    }).setDepth(d(8)));
    this.flame = this.put(scene.add.image(0, 0, 'flame').setOrigin(0.5, 0).setDepth(d(9)).setVisible(false));
    this.lander = this.put(scene.add.image(W / 2, 160, 'lander').setDepth(d(10)));
  }

  /** Adds a piece to the attract mode's layer (kept in depth order there). */
  put<T extends Phaser.GameObjects.GameObject>(o: T): T {
    if (this.layer) { this.layer.add(o); this.layer.sort('depth'); }
    return o;
  }

  /** The surface down to `bottom`: dark rock, a lighter rim, a few craters, green pads with flags and their multipliers. */
  drawTerrain(pts: number[], pads: Pad[], level: number, bottom = this.scene.scale.height): void {
    const g = this.terrainG;
    g.clear();
    g.fillStyle(0x2c2c36).beginPath().moveTo(0, bottom);
    pts.forEach((y, i) => g.lineTo(i * STEP, y));
    g.lineTo(W, bottom).closePath().fillPath();
    // a lighter rim + some craters
    g.lineStyle(4, 0x9a9aa8).beginPath();
    pts.forEach((y, i) => (i ? g.lineTo(i * STEP, y) : g.moveTo(0, y)));
    g.strokePath();
    const r = rng.seeded(level * 977);
    for (let k = 0; k < 18; k++) {
      const x = r() * W, i = Math.min(pts.length - 1, Math.floor(x / STEP));
      const cy = pts[i] + 40 + r() * 140, cw = 20 + r() * 40, ch = 8 + r() * 12;
      if (cy + ch / 2 < bottom) g.fillStyle(0x23232c).fillEllipse(x, cy, cw, ch);
    }
    this.drawWalls(pts, level, bottom);
    for (const l of this.padLabels) l.destroy();
    this.padLabels = [];
    for (const p of pads) {
      g.fillStyle(0x5dff7a).fillRect(p.x0, p.y - 3, p.x1 - p.x0, 6);
      g.fillStyle(0xffd23f).fillRect(p.x0, p.y - 10, 4, 10).fillRect(p.x1 - 4, p.y - 10, 4, 10);
      const lbl = this.put(txt(this.scene, (p.x0 + p.x1) / 2, p.y + 26, `x${p.mult}`, { title: true, size: 18, color: '#5dff7a' }).setDepth(this.base + 3));
      this.padLabels.push(lbl);
    }
  }

  /**
   * The crater walls beyond the field's edges, where the module bounces off: a cliff rising from the
   * terrain's last height at x = 0 and x = W out of the top of the view, then a jagged rim falling
   * away outwards. Pure scenery outside the playfield (nothing collides with it); landscape shows it
   * beside the field, portrait's view ends at the field's edges.
   */
  private drawWalls(pts: number[], level: number, bottom: number): void {
    const g = this.terrainG, r = rng.seeded(level * 1543 + 7);
    /** A rim line outwards from the edge: `base(d)` plus jagged noise, every STEP px. */
    const line = (edge: number, side: number, base: (d: number) => number, jag: number): Array<{ x: number; y: number }> => {
      const out: Array<{ x: number; y: number }> = [];
      for (let d = 0; d <= WALL_REACH + 40; d += STEP) out.push({ x: edge + side * d, y: base(d) + (d < 24 ? 0 : (r() - 0.5) * jag) });
      return out;
    };
    const poly = (edge: number, side: number, rim: Array<{ x: number; y: number }>, foot: number, col: number): void => {
      g.fillStyle(col).beginPath().moveTo(edge, bottom).lineTo(edge, foot);
      for (const p of rim) g.lineTo(p.x, p.y);
      g.lineTo(rim[rim.length - 1].x, bottom).closePath().fillPath();
    };
    for (const side of [-1, 1] as const) {
      const edge = side < 0 ? 0 : W, foot = side < 0 ? pts[0] : pts[pts.length - 1];
      // a far range behind, then the crater's own rim: a sheer cliff at the field's edge, out of the
      // top of the view, falling away in jagged terraces
      const far = line(edge, side, (d) => 150 + 260 * (1 - Math.exp(-d / 260)), 70);
      poly(edge, side, far, -60, 0x1b1b23);
      const rim = line(edge, side, (d) => (d < 30 ? -80 : 70 + 520 * (1 - Math.exp(-(d - 30) / 240))), 46);
      poly(edge, side, rim, foot, 0x2c2c36);
      // strata: lighter bands following the rim lower down, and craters
      for (const [dy, col] of [[110, 0x313140], [260, 0x282832], [430, 0x313140]] as const) {
        g.lineStyle(6, col).beginPath();
        rim.slice(3).forEach((p, i) => (i ? g.lineTo(p.x, p.y + dy) : g.moveTo(p.x, p.y + dy)));
        g.strokePath();
      }
      for (let k = 0; k < 16; k++) {
        const d = 50 + r() * (WALL_REACH - 60), i = Math.round(d / STEP);
        const top = rim[Math.min(rim.length - 1, i)].y, cy = top + 60 + r() * 700;
        g.fillStyle(0x23232c).fillEllipse(edge + side * d, cy, 22 + r() * 44, 8 + r() * 14);
      }
      // the lit rim and the cliff's face
      g.lineStyle(4, 0x9a9aa8).beginPath().moveTo(edge, foot);
      for (const p of rim) g.lineTo(p.x, p.y);
      g.strokePath();
      g.fillStyle(0x3a3a46).fillRect(side < 0 ? edge - 8 : edge, -80, 8, foot + 80);
    }
  }

  /** The module pops in at its spawn point. */
  spawn(c: Craft): void {
    this.lander.setPosition(c.x, c.y).setAngle(0).setVisible(true).setScale(0);
    this.scene.tweens.add({ targets: this.lander, scale: LS, duration: 400, ease: 'Back.easeOut' });
  }

  /** The module, its flame and exhaust where the craft is; dust under it while it burns low over the ground. */
  sync(c: Craft, thrust: boolean, pts: number[], altitude: number): void {
    const L = this.lander, rad = Phaser.Math.DegToRad(c.ang);
    L.setPosition(c.x, c.y).setAngle(c.ang);
    const nx = c.x - Math.sin(rad) * 26 * LS, ny = c.y + Math.cos(rad) * 26 * LS;
    this.flame.setVisible(thrust).setPosition(nx, ny).setAngle(c.ang).setScale(1.6, 1.2 + Math.random() * 0.9);
    this.exhaust.setPosition(nx, ny);
    this.exhaust.emitting = thrust;
    this.dust.setPosition(c.x, groundAt(pts, c.x));
    this.dust.emitting = thrust && altitude < 120;
  }

  stopThrust(): void {
    this.flame.setVisible(false);
    this.exhaust.emitting = false;
    this.dust.emitting = false;
  }
}
