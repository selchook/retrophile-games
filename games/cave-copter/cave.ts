import Phaser from 'phaser';
import { rng } from '@core';

// Cave Copter's world, shared by the Play scene and the menu's attract mode (demo.ts): the cave's
// procedural walls (slices), the rock spikes and stars placed in it, the zone colours, the parallax
// back rocks, the helicopter and its collision outline. Every piece takes a depth base: 0 in play,
// far below the menu's vignette in the demo, so both draw the same cave in the same order.

export const W = 720, H = 1280;
export const SL = 24;                 // cave slice width
export const TOPMIN = 110;            // ceiling never goes above the HUD
export const HX = 180;                // helicopter screen x
export const ZONE_LEN = 4000;         // px per zone (400 m)
export const SPIKE_CLEAR = 230;       // free passage always left beside a spike
export const SPIKE_MIN = 60;          // a spike that would be shorter is not placed

export interface Slice { x: number; top: number; bot: number; }
export interface Spike { img: Phaser.GameObjects.Image; x: number; base: number; tip: number; w: number; fromTop: boolean; }
export interface Star { img: Phaser.GameObjects.Image; x: number; y: number; }

export const BIOMES = [
  { wall: 0x3b2618, edge: 0x8a5a3a, bg: 0x1a110c, up: 'rock', down: 'rockdown' },
  { wall: 0x23331c, edge: 0x6fbf3f, bg: 0x0f1a0e, up: 'rockgrass', down: 'rockgrassdown' },
  { wall: 0x1b3346, edge: 0x9fe8ff, bg: 0x0b1620, up: 'rockice', down: 'rockicedown' },
  { wall: 0x3a3440, edge: 0xf3f2f2, bg: 0x16131a, up: 'rocksnow', down: 'rocksnowdown' },
  { wall: 0x3a1410, edge: 0xff7a3d, bg: 0x1d0a08, up: 'rock', down: 'rockdown' },
];

/** Flight: climb and drop accelerations and the vertical speed limits (px/s², px/s). */
export const LIFT = -2100, SINK = 1500, VY_MIN = -620, VY_MAX = 720;
/** Scroll speed at a cave position. */
export const speedAt = (camX: number): number => Math.min(640, 300 + camX * 0.012);
/** The helicopter's outline, sampled against walls and spikes (helicopter space). */
const OUTLINE: Array<[number, number]> = [[50, 4], [-56, -10], [0, 26], [0, -26], [30, 18], [30, -16], [-30, 8]];

export function makeTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('heli')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  // helicopter body facing right, 120x70
  g.fillStyle(0x9a1d0b).fillRect(6, 32, 40, 10);
  g.fillStyle(0xec3013).fillRect(6, 30, 40, 8);
  g.fillStyle(0xec3013).fillTriangle(0, 14, 12, 14, 14, 36);
  g.fillStyle(0xcccccc).fillCircle(7, 22, 7);
  g.fillStyle(0x666666).fillCircle(7, 22, 3);
  g.fillStyle(0x9a1d0b).fillEllipse(72, 42, 74, 42);
  g.fillStyle(0xec3013).fillEllipse(72, 39, 72, 36);
  g.fillStyle(0x9fe8ff).fillEllipse(88, 36, 30, 22);
  g.fillStyle(0xffffff, 0.7).fillEllipse(92, 31, 10, 6);
  g.fillStyle(0xffd23f).fillRect(48, 40, 18, 4);
  g.fillStyle(0x333333).fillRect(68, 10, 8, 14);
  g.lineStyle(4, 0x333333).lineBetween(54, 58, 54, 66).lineBetween(88, 58, 88, 66);
  g.lineStyle(5, 0x333333).lineBetween(40, 66, 100, 66);
  g.generateTexture('heli', 120, 70);
  g.clear();
  g.fillStyle(0x444444).fillRoundedRect(0, 0, 130, 8, 4);
  g.fillStyle(0x888888).fillRect(4, 2, 122, 3);
  g.generateTexture('rotor', 130, 8);
  g.clear();
  // parallax back layer: soft rock silhouettes (tinted per zone)
  g.fillStyle(0xffffff, 1);
  for (let x = 0; x < 512; x += 64) {
    const h1 = 120 + ((x * 37) % 140), h2 = 100 + ((x * 53) % 160);
    g.fillTriangle(x, 0, x + 64, 0, x + 32, h1);
    g.fillTriangle(x + 10, 1280, x + 74, 1280, x + 40, 1280 - h2);
  }
  g.fillRect(0, 0, 512, 40).fillRect(0, 1240, 512, 40);
  g.generateTexture('backrocks', 512, 1280);
  g.destroy();
}

/** The helicopter: body and rotor in a container at (x, y). */
export function makeHeli(scene: Phaser.Scene, x: number, y: number, depth = 0): { heli: Phaser.GameObjects.Container; rotor: Phaser.GameObjects.Image } {
  const heli = scene.add.container(x, y).setDepth(depth + 20);
  const rotor = scene.add.image(4, -34, 'rotor');
  heli.add([scene.add.image(0, 0, 'heli'), rotor]);
  return { heli, rotor };
}

/** The rotor's blur for a clock in seconds. */
export const spinRotor = (rotor: Phaser.GameObjects.Image, t: number): void => { rotor.scaleX = 0.2 + Math.abs(Math.sin(t * 40)) * 0.8; };

/** The exhaust puffs. */
export function makePuffs(scene: Phaser.Scene, depth = 0): Phaser.GameObjects.Particles.ParticleEmitter {
  return scene.add.particles(0, 0, 'puffsmall', {
    lifespan: 700, speedX: { min: -260, max: -180 }, speedY: { min: -20, max: 20 },
    scale: { start: 0.9, end: 0.2 }, alpha: { start: 0.6, end: 0 }, emitting: false,
  }).setDepth(depth + 15);
}

/**
 * The cave: its slices, spikes and stars, generated ahead of the scroll (`camX`), the back rocks and
 * the wall drawing. `zone` picks the colours and the spike art of what is generated next.
 */
export class Cave {
  slices: Slice[] = [];
  spikes: Spike[] = [];
  stars: Star[] = [];
  camX = 0;
  zone = 0;
  private center = 690;
  private centerTarget = 690;
  private gap = 820;
  private sinceTurn = 0;
  nextSpike = 1500;
  nextStar = 900;
  readonly bgRect: Phaser.GameObjects.Rectangle;
  readonly back: Phaser.GameObjects.TileSprite;
  readonly wallG: Phaser.GameObjects.Graphics;

  constructor(private scene: Phaser.Scene, private depth = 0) {
    makeTextures(scene);
    this.bgRect = scene.add.rectangle(0, 0, W, H, BIOMES[0].bg).setOrigin(0).setDepth(depth);
    this.back = scene.add.tileSprite(0, 0, W, H, 'backrocks').setOrigin(0).setTint(BIOMES[0].wall).setAlpha(0.55).setDepth(depth);
    this.wallG = scene.add.graphics().setDepth(depth + 10);
  }

  get biome() {
    return BIOMES[this.zone % BIOMES.length];
  }

  /** The back layer and the bed in the current zone's colours. */
  paintZone(): void {
    this.bgRect.setFillStyle(this.biome.bg);
    this.back.setTint(this.biome.wall);
  }

  /** Fills the cave from `from` to just past the right edge of the view. */
  fill(from: number): void {
    for (let x = from; x < this.camX + W + SL * 2; x += SL) this.genSlice(x);
  }

  genSlice(x: number): void {
    const d = x;
    const minGap = Math.max(280, 340 - d * 0.001);
    const targetGap = Math.max(minGap, 820 - d * 0.035);
    this.gap = Phaser.Math.Linear(this.gap, targetGap, 0.2);
    this.sinceTurn--;
    if (this.sinceTurn <= 0) {
      this.sinceTurn = rng.int(8, 22);
      const lo = TOPMIN + this.gap / 2 + 20, hi = H - this.gap / 2 - 30;
      this.centerTarget = rng.int(Math.round(lo), Math.round(Math.max(lo, hi)));
    }
    const maxStep = Math.min(26, 9 + d * 0.0012);
    this.center += Phaser.Math.Clamp(this.centerTarget - this.center, -maxStep, maxStep);
    const jag = () => rng.int(-8, 8);
    const top = Math.max(TOPMIN - 30, this.center - this.gap / 2 + jag());
    const bot = Math.min(H + 30, this.center + this.gap / 2 + jag());
    this.slices.push({ x, top, bot });

    // obstacles: rock spikes from the ceiling or floor
    if (x >= this.nextSpike) {
      this.nextSpike = x + Math.max(380, 1000 - d * 0.02) + rng.int(0, 300);
      const fromTop = rng.chance(0.5);
      const room = bot - top;
      // 30–52% of the tunnel, at least 120 px, but never closer than SPIKE_CLEAR to the other wall:
      // narrow tunnels get shorter spikes, and none once a spike would be under SPIKE_MIN
      const h = Math.min(Math.max(room * (rng.int(30, 52) / 100), 120), room - SPIKE_CLEAR);
      if (h >= SPIKE_MIN) {
        const b = this.biome;
        const w = 86;
        const base = fromTop ? top - 30 : bot + 30;
        const tip = fromTop ? base + h + 30 : base - h - 30;
        const img = this.scene.add.image(x - this.camX, base, fromTop ? b.down : b.up).setOrigin(0.5, fromTop ? 0 : 1).setDepth(this.depth + 9);
        img.setDisplaySize(w, Math.abs(tip - base));
        this.spikes.push({ img, x, base, tip, w: w * 0.62, fromTop });
      }
    }
    if (x >= this.nextStar) {
      this.nextStar = x + rng.int(500, 900);
      const y = (top + bot) / 2 + rng.int(-60, 60);
      const clear = this.spikes.every((s) => Math.abs(s.x - x) > 120);
      if (clear) {
        const img = this.scene.add.image(x - this.camX, y, 'stargold').setDepth(this.depth + 14).setScale(1.2);
        this.scene.tweens.add({ targets: img, angle: 360, duration: 2000, repeat: -1 });
        this.stars.push({ img, x, y });
      }
    }
  }

  /** Scrolls on to `camX`: new slices ahead, old ones dropped, spikes and stars follow, gone ones freed. */
  scrollTo(camX: number): void {
    this.camX = camX;
    this.back.tilePositionX = camX * 0.3;
    while (this.slices[this.slices.length - 1].x < camX + W + SL) this.genSlice(this.slices[this.slices.length - 1].x + SL);
    while (this.slices.length > 2 && this.slices[1].x < camX - SL) this.slices.shift();
    for (const s of this.spikes) s.img.x = s.x - camX;
    this.spikes = this.spikes.filter((s) => { if (s.x - camX < -100) { s.img.destroy(); return false; } return true; });
    for (const s of this.stars) s.img.x = s.x - camX;
  }

  wallAt(x: number): { top: number; bot: number } {
    const i = Math.floor((x - this.slices[0].x) / SL);
    const a = this.slices[Phaser.Math.Clamp(i, 0, this.slices.length - 1)];
    const b = this.slices[Phaser.Math.Clamp(i + 1, 0, this.slices.length - 1)];
    const f = Phaser.Math.Clamp((x - a.x) / SL, 0, 1);
    return { top: Phaser.Math.Linear(a.top, b.top, f), bot: Phaser.Math.Linear(a.bot, b.bot, f) };
  }

  /**
   * Samples the helicopter's outline (at screen x `hx`, height `hy`, turned `angle` degrees) against
   * the walls and the spikes: what it touched (a ceiling-side hit or not), or null.
   */
  hitTest(hx: number, hy: number, angle: number): { fromTop: boolean } | null {
    const rot = Phaser.Math.DegToRad(angle);
    const cos = Math.cos(rot), sin = Math.sin(rot);
    for (const [px, py] of OUTLINE) {
      const x = hx + px * cos - py * sin, y = hy + px * sin + py * cos;
      const wall = this.wallAt(x + this.camX);
      if (y < wall.top || y > wall.bot) return { fromTop: y < wall.top };
      for (const s of this.spikes) {
        const sx = s.x - this.camX;
        if (Math.abs(sx - x) > s.w) continue;
        if (Phaser.Geom.Triangle.Contains(new Phaser.Geom.Triangle(sx - s.w / 2, s.base, sx + s.w / 2, s.base, sx, s.tip), x, y)) return { fromTop: s.fromTop };
      }
    }
    return null;
  }

  draw(): void {
    const g = this.wallG;
    const b = this.biome;
    g.clear();
    const top: Phaser.Geom.Point[] = [new Phaser.Geom.Point(-SL, 0)];
    const bot: Phaser.Geom.Point[] = [new Phaser.Geom.Point(-SL, H)];
    for (const s of this.slices) {
      const x = s.x - this.camX;
      top.push(new Phaser.Geom.Point(x, s.top));
      bot.push(new Phaser.Geom.Point(x, s.bot));
    }
    const lastX = this.slices[this.slices.length - 1].x - this.camX;
    top.push(new Phaser.Geom.Point(lastX, 0));
    bot.push(new Phaser.Geom.Point(lastX, H));
    g.fillStyle(b.wall, 1).fillPoints(top, true).fillPoints(bot, true);
    g.lineStyle(8, b.edge, 1).strokePoints(top.slice(1, -1), false).strokePoints(bot.slice(1, -1), false);
    g.lineStyle(14, 0x000000, 0.25);
    g.strokePoints(top.slice(1, -1).map((p) => new Phaser.Geom.Point(p.x, p.y - 14)), false);
    g.strokePoints(bot.slice(1, -1).map((p) => new Phaser.Geom.Point(p.x, p.y + 14)), false);
  }

  /** Frees every spike and star (the demo's fresh start). */
  clear(): void {
    for (const s of this.spikes) s.img.destroy();
    for (const s of this.stars) { this.scene.tweens.killTweensOf(s.img); s.img.destroy(); }
    this.slices = []; this.spikes = []; this.stars = [];
  }

  /** Starts over at cave position `camX` (the demo): fresh generator state, zone and colours. */
  restart(camX: number): void {
    this.clear();
    this.center = 690; this.centerTarget = 690; this.gap = Math.max(340, 820 - camX * 0.035); this.sinceTurn = 0;
    this.camX = camX;
    this.zone = Math.floor(camX / ZONE_LEN);
    this.nextSpike = camX + 700; this.nextStar = camX + 400;
    this.paintZone();
    this.fill(camX - SL * 2);
    this.scrollTo(camX);
  }
}
