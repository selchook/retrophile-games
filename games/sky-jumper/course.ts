import Phaser from 'phaser';
import { rng } from '@core';

// Sky Jumper's course, shared by the Play scene and the menu's attract mode (demo.ts): the bounce
// numbers, the sky colours by altitude, the platforms (solid, moving, breaking), springs, carrots,
// jetpacks and monsters generated above the view, the monsters' flight and the clean-up below it.
// Everything takes a depth base (0 in play, far below the menu's vignette in the demo) and an
// optional parent container (the demo scrolls a container instead of the camera).

export const BIOMES = ['grass', 'sand', 'stone', 'snow', 'cake'];

export type Kind = 'normal' | 'move' | 'break';
export interface Plat {
  img: Phaser.GameObjects.Image;
  kind: Kind;
  vx: number;
  spring?: Phaser.GameObjects.Image;
  dead: boolean;
}
export interface Enemy {
  img: Phaser.GameObjects.Image;
  kind: 'flyman' | 'spikeball' | 'wingman';
  x0: number;
  t: number;
  dead: boolean;
}
export interface Item {
  img: Phaser.GameObjects.Image;
  kind: 'carrot' | 'gold' | 'jet';
  plat?: Plat;
}

export const GRAVITY = 1850;
export const JUMP_V = -1060;
export const SPRING_V = -1750;
export const MOVE_SPEED = 620;
export const PLAT_W = 120;
export const FEET = 42;               // the hero's feet below its position
export const SKY = [0x7cc8ef, 0x5aa5e0, 0x3a62b8, 0x22246b, 0x0d0a26];

/** The sky colour at an altitude in metres. */
export function skyColor(alt: number): number {
  const k = Phaser.Math.Clamp(alt / 1000, 0, SKY.length - 1.001);
  const i = Math.floor(k);
  const c = Phaser.Display.Color.Interpolate.ColorWithColor(
    Phaser.Display.Color.ValueToColor(SKY[i]), Phaser.Display.Color.ValueToColor(SKY[i + 1]), 100, (k - i) * 100);
  return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
}

/** How strongly the stars show at an altitude in metres. */
export const starAlpha = (alt: number): number => Phaser.Math.Clamp((alt - 1500) / 1500, 0, 0.9);

/** The starfield that fades in with altitude. */
export function makeStarTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists('sj-stars')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  for (let i = 0; i < 70; i++) { g.fillStyle(0xffffff, rng.int(40, 100) / 100); g.fillRect(rng.int(0, 255), rng.int(0, 255), rng.chance(0.2) ? 4 : 2, rng.chance(0.2) ? 4 : 2); }
  g.generateTexture('sj-stars', 256, 256); g.destroy();
}

/** The three hill layers (scroll factors 0.08, 0.18, 0.35): their images and resting heights. */
export const HILLS: Array<[string, number]> = [['bg2', 0.08], ['bg3', 0.18], ['bg4', 0.35]];
export function makeHills(scene: Phaser.Scene, depth = 0): Phaser.GameObjects.Image[] {
  const { width, height } = scene.scale;
  return HILLS.map(([k], i) => {
    // only the hill band near the bottom of each 2048px layer is drawn (cheap on software renderers)
    const img = scene.add.image(width / 2, height + 260 + i * 60, k).setOrigin(0.5, 1).setScale(0.75).setDepth(depth - 5 + i);
    img.setCrop(544, 700, 960, 1348);
    return img;
  });
}

export class Course {
  plats: Plat[] = [];
  enemies: Enemy[] = [];
  items: Item[] = [];
  startY = 0;
  lastPlatY = 0;

  constructor(private scene: Phaser.Scene, private depth = 0, private parent?: Phaser.GameObjects.Container) {}

  private put<T extends Phaser.GameObjects.Image>(img: T, depth: number): T {
    img.setDepth(this.depth + depth);
    this.parent?.add(img);
    return img;
  }

  difficulty(): number {
    return Phaser.Math.Clamp((this.startY - this.lastPlatY) / 30000, 0, 1);   // 0..1 over 3000 m
  }

  biomeKey(): string {
    const alt = (this.startY - this.lastPlatY) / 10;
    return BIOMES[Math.min(BIOMES.length - 1, Math.floor(alt / 700))];
  }

  /** Builds platforms (and enemies/items) up to `limit` (a world y above the view). */
  generate(limit: number): void {
    const { width } = this.scene.scale;
    while (this.lastPlatY > limit) {
      const d = this.difficulty();
      const gap = rng.int(110 + d * 90, 160 + d * 110);
      this.lastPlatY -= gap;
      const y = this.lastPlatY;
      const r = Math.random();
      const kind: Kind = r < 0.12 + d * 0.38 ? 'move' : 'normal';
      const p = this.addPlat(rng.int(70, width - 70), y, kind);
      // springs, collectibles, power-ups on solid platforms
      if (rng.chance(0.08)) {
        p.spring = this.put(this.scene.add.image(p.img.x, y - 22, 'spring').setOrigin(0.5, 1).setScale(0.42), 9);
      } else if (rng.chance(0.012 + d * 0.02) && y < this.startY - 3000) {
        this.items.push({ img: this.put(this.scene.add.image(p.img.x, y - 60, 'pu-jet').setScale(0.75), 12), kind: 'jet', plat: p });
      } else if (rng.chance(0.22)) {
        const gold = rng.chance(0.15);
        const it = this.put(this.scene.add.image(p.img.x + rng.int(-30, 30), y - 70, gold ? 'carrot-gold' : 'carrot').setScale(0.55), 12);
        this.scene.tweens.add({ targets: it, y: it.y - 12, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.items.push({ img: it, kind: gold ? 'gold' : 'carrot', plat: p });
      }
      // decoy breaking platforms between steps
      if (rng.chance(0.15 + d * 0.3)) {
        let x = rng.int(70, width - 70);
        if (Math.abs(x - p.img.x) < 160) x = (x + width / 2) % (width - 140) + 70;
        this.addPlat(x, y + gap / 2, 'break');
      }
      // enemies after a calm start
      if (y < this.startY - 1500 && rng.chance(0.04 + d * 0.1)) this.addEnemy(y - gap / 2, p.img.x);
    }
  }

  addPlat(x: number, y: number, kind: Kind): Plat {
    const b = this.biomeKey();
    const key = kind === 'move' ? 'plat-wood' : kind === 'break' ? `plat-${b}-broken` : `plat-${b}`;
    const img = this.put(this.scene.add.image(x, y, key).setScale(0.6), 8);
    const p: Plat = { img, kind, vx: kind === 'move' ? rng.pick([-1, 1]) * rng.int(90, 120 + this.difficulty() * 160) : 0, dead: false };
    this.plats.push(p);
    return p;
  }

  addEnemy(y: number, avoidX: number): void {
    const { width } = this.scene.scale;
    const kind = rng.pick(['flyman', 'spikeball', 'wingman'] as const);
    let x = avoidX < width / 2 ? rng.int(width / 2 + 60, width - 80) : rng.int(80, width / 2 - 60);
    if (kind === 'wingman') x = width / 2;
    const img = this.put(this.scene.add.image(x, y, kind).setScale(kind === 'wingman' ? 0.45 : 0.5), 15);
    if (kind === 'spikeball') this.scene.tweens.add({ targets: img, angle: 360, duration: 3000, repeat: -1 });
    this.enemies.push({ img, kind, x0: x, t: rng.int(0, 100) / 10, dead: false });
  }

  /** Slides a moving platform (and its spring) for one frame, turning at the edges. */
  movePlat(p: Plat, dt: number): void {
    const { width } = this.scene.scale;
    if (!p.vx) return;
    p.img.x += p.vx * dt;
    if (p.img.x < 70 || p.img.x > width - 70) { p.vx *= -1; p.img.x = Phaser.Math.Clamp(p.img.x, 70, width - 70); }
    if (p.spring) p.spring.x = p.img.x;
  }

  /** A monster's flight for one frame: the flyman sways, the wingman crosses the screen. */
  flyEnemy(e: Enemy, dt: number): void {
    const { width } = this.scene.scale;
    e.t += dt;
    if (e.kind === 'flyman') { e.img.x = e.x0 + Math.sin(e.t * 2) * 110; e.img.setTexture(Math.floor(e.t * 8) % 2 ? 'flyman' : 'flyman2'); }
    if (e.kind === 'wingman') { e.img.x = width / 2 + Math.sin(e.t * 1.2) * (width / 2 - 80); e.img.setTexture(Math.floor(e.t * 6) % 2 ? 'wingman' : 'wingman2'); e.img.setFlipX(Math.cos(e.t * 1.2) < 0); }
  }

  /** Frees everything below the world y `bottom`. */
  cleanup(bottom: number): void {
    this.plats = this.plats.filter((p) => {
      if (p.img.y < bottom && !(p.dead && !p.img.active)) return true;
      if (p.img.active && !p.dead) p.img.destroy();
      p.spring?.destroy();
      return false;
    });
    this.enemies = this.enemies.filter((e) => {
      if (e.img.y < bottom && e.img.active) return true;
      if (!e.dead) e.img.destroy();
      return false;
    });
    this.items = this.items.filter((it) => {
      if (it.img.active && it.img.y < bottom) return true;
      it.img.destroy();
      return false;
    });
  }

  /** Frees the whole course (the demo's fresh start). */
  clear(): void {
    for (const p of this.plats) { this.scene.tweens.killTweensOf(p.img); p.img.destroy(); p.spring?.destroy(); }
    for (const e of this.enemies) { this.scene.tweens.killTweensOf(e.img); e.img.destroy(); }
    for (const it of this.items) { this.scene.tweens.killTweensOf(it.img); it.img.destroy(); }
    this.plats = []; this.enemies = []; this.items = [];
  }
}
