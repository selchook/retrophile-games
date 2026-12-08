import Phaser from 'phaser';
import { rng } from '@core';
import { FW, FH } from './frame';

// Tappy Plane's world, shared by the Play scene and the menu's attract mode (demo.ts): the flight's
// numbers, the sky, ground and ceiling strips, the propeller plane, its smoke puffs and the rock
// pairs with their stars, all in the 720 x 1280 field (frame.ts). Every piece takes a depth base: 0 in play, far below the menu's vignette
// in the demo, so both draw the same world in the same order.

export interface Obstacle {
  x: number;
  gapY: number;
  baseGapY: number;
  gap: number;
  amp: number;
  phase: number;
  top: Phaser.GameObjects.Image;
  bot: Phaser.GameObjects.Image;
  passed: boolean;
}

export const BIOMES = [
  { ground: 'ground-grass', rock: 'rockgrass', tint: 0xffffff },
  { ground: 'ground-dirt', rock: 'rock', tint: 0xffe2c4 },
  { ground: 'ground-snow', rock: 'rocksnow', tint: 0xf4f8ff },
  { ground: 'ground-ice', rock: 'rockice', tint: 0xc9e6ff },
];
export const MEDALS: Array<[number, string, number]> = [[10, 'bronze', 50], [25, 'silver', 100], [50, 'gold', 250]];

export const ROCK_W = 150;
export const GROUND_H = 110;
export const EDGE = 74;           // solid part of ground / ceiling
export const GRAVITY = 2050;
export const FLAP_V = -700;
export const SPACING = 470;
export const SKY = '#d5ecf5';
export const PLANE_X = 0.3;       // the plane's x, as a share of the width
export const PLANE_Y = 0.45;      // its height in "get ready"
export const BODY_R = 27;         // the plane's collision circle

/** Scroll speed after `gaps` passed. */
export const speedAt = (gaps: number): number => Math.min(470, 280 + gaps * 4.5);
/** Gap height of a new pair after `gaps` passed. */
export const gapAt = (gaps: number): number => Math.max(265, 400 - gaps * 4);

export interface Sky {
  bg: Phaser.GameObjects.TileSprite;
  ground: Phaser.GameObjects.TileSprite;
  ceiling: Phaser.GameObjects.TileSprite;
}

/** The scrolling sky, the ground strip and the mirrored ceiling strip. */
export function makeSky(scene: Phaser.Scene, depth = 0): Sky {
  const width = FW, height = FH;
  const bg = scene.add.tileSprite(0, 0, width, height, 'bg').setOrigin(0).setDepth(depth);
  bg.tileScaleX = bg.tileScaleY = height / 480;
  const gs = GROUND_H / 71;
  const ground = scene.add.tileSprite(0, height - GROUND_H, width, GROUND_H, BIOMES[0].ground).setOrigin(0).setDepth(depth + 20);
  ground.tileScaleX = ground.tileScaleY = gs;
  const ceiling = scene.add.tileSprite(0, 0, width, GROUND_H, BIOMES[0].ground).setOrigin(0).setDepth(depth + 20).setFlipY(true);
  ceiling.tileScaleX = ceiling.tileScaleY = gs;
  return { bg, ground, ceiling };
}

/** Scrolls the sky (slow parallax) and both strips by `dx` px. */
export function scrollSky(s: Sky, dx: number): void {
  s.bg.tilePositionX += dx * 0.15 / s.bg.tileScaleX;
  s.ground.tilePositionX += dx / s.ground.tileScaleX;
  s.ceiling.tilePositionX += dx / s.ceiling.tileScaleX;
}

/** The strips and the sky tint of biome `i`. */
export function paintBiome(s: Sky, i: number): void {
  const b = BIOMES[i];
  s.ground.setTexture(b.ground);
  s.ceiling.setTexture(b.ground);
  s.bg.setTint(b.tint);
}

/** The red propeller plane, its propeller turning. */
export function makePlane(scene: Phaser.Scene, x: number, y: number, depth = 0): Phaser.GameObjects.Sprite {
  if (!scene.anims.exists('prop')) {
    scene.anims.create({ key: 'prop', frames: [{ key: 'plane1' }, { key: 'plane2' }, { key: 'plane3' }, { key: 'plane2' }], frameRate: 18, repeat: -1 });
  }
  return scene.add.sprite(x, y, 'plane1').setDepth(depth + 30).play('prop');
}

/** The smoke puffs the plane leaves behind. */
export function makePuffs(scene: Phaser.Scene, depth = 0): Phaser.GameObjects.Particles.ParticleEmitter {
  return scene.add.particles(0, 0, 'puff-s', {
    speedX: { min: -260, max: -160 }, speedY: { min: -30, max: 30 },
    scale: { start: 1.1, end: 0.2 }, alpha: { start: 0.9, end: 0 }, lifespan: 650, emitting: false,
  }).setDepth(depth + 25);
}

/**
 * A new rock pair at `x` after `gaps` passed, in biome `biome`, and (45% of the time) the bonus star
 * that floats halfway to the next pair.
 */
export function spawnPair(scene: Phaser.Scene, x: number, gaps: number, biome: number, depth = 0): { o: Obstacle; star: Phaser.GameObjects.Image | null } {
  const height = FH;
  const gap = gapAt(gaps);
  const minY = EDGE + gap / 2 + 70, maxY = height - EDGE - gap / 2 - 70;
  const gapY = rng.int(minY, maxY);
  const amp = gaps >= 18 && rng.chance(Math.min(0.7, 0.25 + (gaps - 18) * 0.02))
    ? Math.min(Math.min(gapY - minY, maxY - gapY) + 40, 60 + (gaps - 18) * 2.5) : 0;
  const key = BIOMES[biome].rock;
  const top = scene.add.image(x, 0, key + 'down').setOrigin(0.5, 0).setDepth(depth + 10);
  const bot = scene.add.image(x, 0, key).setOrigin(0.5, 1).setDepth(depth + 10);
  const o: Obstacle = { x, gapY, baseGapY: gapY, gap, amp, phase: rng.int(0, 628) / 100, top, bot, passed: false };
  layoutPair(o, height);
  let star: Phaser.GameObjects.Image | null = null;
  if (rng.chance(0.45)) {
    star = scene.add.image(x + SPACING / 2, rng.int(EDGE + 150, height - EDGE - 150), 'star').setDepth(depth + 15).setScale(1.3);
    scene.tweens.add({ targets: star, angle: 360, duration: 2400, repeat: -1 });
  }
  return { o, star };
}

/** Stretches a pair's spires to its gap. */
export function layoutPair(o: Obstacle, height: number): void {
  const topH = o.gapY - o.gap / 2 - 20, botH = height - 20 - (o.gapY + o.gap / 2);
  o.top.setPosition(o.x, 20).setDisplaySize(ROCK_W, topH);
  o.bot.setPosition(o.x, height - 20).setDisplaySize(ROCK_W, botH);
}

/** Moves a pair `dx` px to the left and swings a moving gap (clock `t` in seconds). */
export function movePair(o: Obstacle, dx: number, t: number, height: number): void {
  o.x -= dx;
  if (o.amp) o.gapY = o.baseGapY + Math.sin(t * 1.8 + o.phase) * o.amp;
  layoutPair(o, height);
}

/** Whether the circle touches either spire (two triangles that match the art). */
export function hitsRock(o: Obstacle, c: Phaser.Geom.Circle, height: number): boolean {
  const hw = ROCK_W / 2 * 0.86;
  const botBase = height - 20, botTip = o.gapY + o.gap / 2;
  const topBase = 20, topTip = o.gapY - o.gap / 2;
  const triB = new Phaser.Geom.Triangle(o.x - hw, botBase, o.x + hw, botBase, o.x - ROCK_W / 2 + ROCK_W * 0.63, botTip + 8);
  const triT = new Phaser.Geom.Triangle(o.x - hw, topBase, o.x + hw, topBase, o.x - ROCK_W / 2 + ROCK_W * 0.57, topTip - 8);
  return Phaser.Geom.Intersects.TriangleToCircle(triB, c) || Phaser.Geom.Intersects.TriangleToCircle(triT, c);
}

/** The plane's collision circle. */
export const planeBody = (p: Phaser.GameObjects.Sprite): Phaser.Geom.Circle => new Phaser.Geom.Circle(p.x + 4, p.y + 4, BODY_R);

/** Whether the plane touches the ground or the ceiling band. */
export const hitsBand = (y: number, height: number): boolean => y + 24 > height - EDGE || y - 24 < EDGE;

/** Gravity and the nose tilt for one frame (dt in s); returns the new vertical speed. */
export function fall(p: Phaser.GameObjects.Sprite, vy: number, dt: number): number {
  vy = Math.min(950, vy + GRAVITY * dt);
  p.y += vy * dt;
  const target = Phaser.Math.Clamp(vy * 0.06, -28, 75);
  p.angle += (target - p.angle) * Math.min(1, dt * 10);
  return vy;
}
