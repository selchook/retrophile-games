import Phaser from 'phaser';
import { ensurePixel, rng } from '@core';
import { makeFx, makeNebula, makePlanet, makeStars } from './art';
import { FW, FH } from './frame';

// The playfield of Asteroid Storm, shared by the Play scene and the menu's attract-mode demo
// (demo.ts): the rock sizes, the wrap-around edge, the drifting space and the player's ship with
// its flame, engine glow and exhaust trail. The rules live in PlayScene.ts; nothing here plays a
// sound or touches the score.

type Img = Phaser.GameObjects.Image;

// per size: radius, score, display scale, texture keys
export const ROCK = [
  { r: 52, pts: 20, scale: 1.15, keys: ['rock0-1', 'rock0-2', 'rock0-3', 'rock0-4'] },
  { r: 28, pts: 50, scale: 1.35, keys: ['rock1-1', 'rock1-2'] },
  { r: 17, pts: 100, scale: 1.3, keys: ['rock2-1', 'rock2-2'] },
];
export const SHIP_R = 22;
export const PAD = 60;            // wrap margin outside the screen
export const ROCK_TINT = [0xb0b0b8, 0x9a9aa6, 0x8a8a96];

/** Sends an object that left the screen (by more than PAD) round to the other side. */
export function wrapAround(o: { x: number; y: number }, width: number, height: number): void {
  if (o.x < -PAD) o.x += width + PAD * 2; else if (o.x > width + PAD) o.x -= width + PAD * 2;
  if (o.y < -PAD) o.y += height + PAD * 2; else if (o.y > height + PAD) o.y -= height + PAD * 2;
}

/** Deep space: a drifting nebula, two star layers, a far planet and a few twinkling stars. */
export class SpaceView {
  readonly layers: { ts: Phaser.GameObjects.TileSprite; speed: number }[];
  readonly planet: Img;

  /** `depth` is the nebula's; the planet, the stars and the twinkles sit just above it. */
  constructor(scene: Phaser.Scene, depth: number) {
    // the field's own size in both orientations (frame.ts frames it in landscape)
    const width = FW, height = FH;
    makeFx(scene); makeNebula(scene, width, height); makePlanet(scene);
    makeStars(scene, 'as-stars-far', width, height, 240, false, 5);
    makeStars(scene, 'as-stars-near', width, height, 70, true, 13);
    this.layers = [
      { ts: scene.add.tileSprite(0, 0, width, height, 'as-nebula').setOrigin(0).setDepth(depth), speed: 6 },
      { ts: scene.add.tileSprite(0, 0, width, height, 'as-stars-far').setOrigin(0).setDepth(depth + 2), speed: 12 },
      { ts: scene.add.tileSprite(0, 0, width, height, 'as-stars-near').setOrigin(0).setDepth(depth + 3), speed: 26 },
    ];
    this.planet = scene.add.image(width * 0.2, height * 0.3, 'as-planet').setDepth(depth + 1).setAlpha(0.7).setScale(0.75);
    for (let i = 0; i < 10; i++) {
      const s = scene.add.image(rng.int(0, width), rng.int(0, height), 'star').setScale(0.12 + Math.random() * 0.2).setAlpha(0).setDepth(depth + 4);
      scene.tweens.add({ targets: s, alpha: 0.9, duration: rng.int(500, 1200), yoyo: true, repeat: -1, delay: rng.int(0, 3000), repeatDelay: rng.int(800, 4000) });
    }
  }

  /** Drifts the layers and the planet (it comes round again from the top). */
  scroll(dt: number): void {
    const width = FW, height = FH;
    for (const l of this.layers) { l.ts.tilePositionY -= l.speed * dt; l.ts.tilePositionX += l.speed * 0.4 * dt; }
    this.planet.y += 3 * dt; this.planet.x += 1.2 * dt;
    if (this.planet.y > height + 160) this.planet.setPosition(rng.int(80, width - 80), -160);
  }
}

/** The blue ship and its exhaust: the flame and engine glow behind it and a trail of sparks. */
export interface ShipView {
  ship: Img;
  flame: Img;
  engine: Img;
  trail: Phaser.GameObjects.Particles.ParticleEmitter;
}

/** The ship at (x, y); its exhaust one step below `depth`, the trail two. */
export function makeShipView(scene: Phaser.Scene, x: number, y: number, depth: number): ShipView {
  const trail = scene.add.particles(0, 0, ensurePixel(scene), {
    speed: { min: 40, max: 120 }, lifespan: 380, scale: { start: 1.6, end: 0 }, tint: [0xffd23f, 0xff7b00, 0xec3013],
    frequency: 22, emitting: false,
  }).setDepth(depth - 2);
  const flame = scene.add.image(0, 0, 'flame').setDepth(depth - 1).setVisible(false);
  const engine = scene.add.image(0, 0, 'as-glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xff9a3d).setScale(0.5).setDepth(depth - 2).setVisible(false);
  const ship = scene.add.image(x, y, 'ship').setScale(0.7).setDepth(depth);
  return { ship, flame, engine, trail };
}

/** Turns the ship to `heading` and lights (or hides) its flame, glow and trail. */
export function steerShipView(v: ShipView, heading: number, thrust: boolean): void {
  v.ship.setRotation(heading + Math.PI / 2);
  const bx = v.ship.x - Math.cos(heading) * 32, by = v.ship.y - Math.sin(heading) * 32;
  v.flame.setVisible(thrust).setPosition(bx, by).setRotation(heading + Math.PI / 2).setScale(1, 0.8 + Math.random() * 0.6);
  v.engine.setVisible(thrust).setPosition(bx, by).setScale(0.45 + Math.random() * 0.15);
  v.trail.setPosition(bx, by);
  v.trail.emitting = thrust;
}
