import Phaser from 'phaser';
import { rng } from '@core';

// The arena's look, shared by the Play scene and the menu's attract-mode backdrop (demo.ts): the
// zombie table, the grass and dirt, the crates and rocks, the bushes, the generated bullet and
// medkit textures, a zombie's size and tint, the blood pools and the hero's gun sprite. Every
// helper takes a depth offset `D` (0 in Play; the backdrop draws far below the menu).

export interface ZType { hp: number; speed: number; scale: number; tint: number; pts: number }
export const Z: Record<string, ZType> = {
  walker: { hp: 2, speed: 62, scale: 1.25, tint: 0xffffff, pts: 10 },
  runner: { hp: 1, speed: 125, scale: 1.1, tint: 0xff9a8a, pts: 15 },
  brute: { hp: 9, speed: 42, scale: 1.8, tint: 0x9fc29a, pts: 50 },
  boss: { hp: 60, speed: 48, scale: 3, tint: 0xc77dff, pts: 500 },
};

/** Where the solid props may stand (five of the eight are used, each nudged a little). */
export const PROP_SPOTS = [[260, 200], [1020, 200], [260, 520], [1020, 520], [640, 150], [640, 590], [430, 360], [850, 360]];

/** The grass and five faded dirt patches. */
export function addGround(scene: Phaser.Scene, width: number, height: number, D = 0): Phaser.GameObjects.GameObject[] {
  const objs: Phaser.GameObjects.GameObject[] = [scene.add.tileSprite(0, 0, width, height, 'grass').setOrigin(0).setDepth(D)];
  for (let i = 0; i < 5; i++) {
    objs.push(scene.add.image(rng.int(80, width - 80), rng.int(120, height - 80), 'dirt').setAlpha(0.35).setScale(rng.pick([1, 1.5])).setAngle(rng.int(0, 3) * 90).setDepth(D));
  }
  return objs;
}

/** A prop's size: rocks a little larger than crates. */
export function styleProp(img: Phaser.GameObjects.Image, D = 0): void {
  img.setScale(img.texture.key === 'crate' ? 1 : 1.3).setDepth(D);
}

/** Six bushes drawn over everything on the ground. */
export function addBushes(scene: Phaser.Scene, width: number, height: number, D = 0): Phaser.GameObjects.Image[] {
  const out: Phaser.GameObjects.Image[] = [];
  for (let i = 0; i < 6; i++) out.push(scene.add.image(rng.int(40, width - 200), rng.int(140, height - 40), rng.pick(['bush', 'bush2'])).setDepth(D + 20).setAlpha(0.92).setScale(rng.pick([0.9, 1.2])));
  return out;
}

/** The bullet and the medkit, drawn once. */
export function makeTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('zs-bullet')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(0xfff3a0).fillRect(0, 0, 14, 5).fillStyle(0xffffff).fillRect(8, 1, 6, 3);
  g.generateTexture('zs-bullet', 14, 5);
  g.clear().fillStyle(0xffffff).fillRoundedRect(0, 0, 40, 40, 8).fillStyle(0xec3013).fillRect(15, 6, 10, 28).fillRect(6, 15, 28, 10);
  g.generateTexture('zs-medkit', 40, 40);
  g.destroy();
}

/** A zombie's size, tint and layer by kind (the giant walks over the rest). */
export function styleZombie(z: Phaser.GameObjects.Image, kind: string, D = 0): void {
  const zt = Z[kind];
  z.setScale(zt.scale).setTint(zt.tint).setDepth(D + (kind === 'boss' ? 12 : 9));
}

/** The pool a dead zombie leaves; it fades after 3 s. */
export function bloodPool(scene: Phaser.Scene, x: number, y: number, scale: number, D = 0): Phaser.GameObjects.Arc {
  const blood = scene.add.circle(x, y, 14 * scale, 0x5a0f0f, 0.55).setDepth(D + 1).setScale(1, 0.7);
  scene.tweens.add({ targets: blood, alpha: 0, delay: 3000, duration: 1500, onComplete: () => blood.destroy() });
  return blood;
}

/** The hero's sprite for the gun built so far: a machine gun at 3 bullets, a silencer at 3 damage. */
export function heroKey(multi: number, dmg: number): string {
  return multi >= 3 ? 'hero-machine' : dmg >= 3 ? 'hero-silencer' : 'hero-gun';
}

/** Where a bullet leaves the gun (the barrel is to the hero's right). */
export function muzzle(x: number, y: number, aim: number): { x: number; y: number } {
  return { x: x + Math.cos(aim) * 30 - Math.sin(aim) * 12, y: y + Math.sin(aim) * 30 + Math.cos(aim) * 12 };
}
