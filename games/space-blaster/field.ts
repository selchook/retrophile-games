import Phaser from 'phaser';
import { rng } from '@core';
import { BankedShip } from './BankedShip';
import { makeFx, makeNebula, makePlanet, makeStars } from './art';
import { FW, FH } from './frame';

// The playfield of Space Blaster, shared by the Play scene and the menu's attract-mode demo
// (demo.ts): the scrolling space (nebula, two star layers, a far planet) and the player's banking
// ship. The rules live in PlayScene.ts; nothing here plays a sound or touches the score.

/** The ship's home row, as a fraction of the screen height. */
export const SHIP_Y = 0.82;
export const ENEMY_COLORS = ['black', 'blue', 'green'] as const;

/** Parallax space: a nebula, a far planet and two star layers, scrolled by `scroll()`. */
export class SpaceView {
  readonly layers: { ts: Phaser.GameObjects.TileSprite; speed: number }[];
  readonly planet: Phaser.GameObjects.Image;

  /** `depth` is the nebula's; the planet and the stars sit just above it. */
  constructor(scene: Phaser.Scene, depth: number, planetY = -200) {
    // the field's own size in both orientations (frame.ts frames it in landscape)
    const width = FW, height = FH;
    makeFx(scene); makeNebula(scene, width, height); makePlanet(scene);
    makeStars(scene, 'sb-stars-far', width, height, 260, false, 3);
    makeStars(scene, 'sb-stars-near', width, height, 90, true, 9);
    this.layers = [
      { ts: scene.add.tileSprite(0, 0, width, height, 'sb-nebula').setOrigin(0).setDepth(depth), speed: 14 },
      { ts: scene.add.tileSprite(0, 0, width, height, 'sb-stars-far').setOrigin(0).setDepth(depth + 2), speed: 60 },
      { ts: scene.add.tileSprite(0, 0, width, height, 'sb-stars-near').setOrigin(0).setDepth(depth + 3), speed: 190 },
    ];
    this.planet = scene.add.image(width * 0.75, planetY, 'sb-planet').setDepth(depth + 1).setAlpha(0.85);
  }

  /** Scrolls the layers (`warp` speeds them up at a wave start) and sends the planet round again. */
  scroll(dt: number, warp = 1): void {
    const width = FW, height = FH;
    for (const l of this.layers) l.ts.tilePositionY -= l.speed * warp * dt;
    this.planet.y += 9 * warp * dt;
    if (this.planet.y > height + 160) this.planet.setPosition(rng.int(80, width - 80), -900 - rng.int(0, 1200)).setScale(rng.int(50, 110) / 100).setFlipX(rng.chance(0.5));
  }
}

/** The player's red fighter: it banks as it slides, with three engine flames and a warm trail. */
export function makeShip(scene: Phaser.Scene, x: number, y: number, depth: number): BankedShip {
  return new BankedShip(scene, x, y, 'ship', {
    depth, flameKeys: ['flame1', 'flame2'], trailTints: [0xffb347, 0xff6a3d, 0xffe08a],
    flames: [{ x: 0, y: 34, s: 1.15 }, { x: -25, y: 24, s: 0.6 }, { x: 25, y: 24, s: 0.6 }],
  });
}
