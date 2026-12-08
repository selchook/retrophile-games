import Phaser from 'phaser';
import { CHARACTER_FRAME } from '@core';
import { FW } from './frame';

// The meadow's view, shared by the Play scene and the menu's attract mode (demo.ts): the field
// (sky, grass strip, dirt), the wicker basket texture and the falling items' sprites. The rules
// (spawning odds, speeds, scoring) stay in PlayScene.ts.

export type Kind = 'bronze' | 'silver' | 'gold' | 'gem' | 'star' | 'heart' | 'bomb';

export const GROUND_Y = 1168;
export const BASKET_W = 150;
/** The hero (the player's character, cc-hero-* textures) stands 135 px tall, like the old sprite. */
export const HERO_SCALE = 135 / CHARACTER_FRAME.standHeight;
export const HERO_FEET = GROUND_Y + 4;
/** The basket rides on the head, this far above the feet, whatever the pose. */
export const BASKET_UP = 135 + 30;
/** The hero's top running speed in px/s (a full push of the stick or a held key). */
export const RUN_SPEED = 820;

export const GEM_COLORS = ['blue', 'green', 'red', 'yellow'] as const;

/** The field behind the round: the meadow sky, the grass strip on the ground and the dirt below it. */
export function drawField(scene: Phaser.Scene, depth: number): void {
  // the field's own width in both orientations (frame.ts frames it in landscape)
  const width = FW;
  scene.add.image(width / 2, GROUND_Y + 30 - 640, 'cc-bg').setDisplaySize(1280, 1280).setDepth(depth);
  for (let x = 48; x < width + 96; x += 96) scene.add.image(x, GROUND_Y + 48, 'cc-grass').setScale(0.75).setDepth(depth + 5);
  scene.add.rectangle(width / 2, GROUND_Y + 110, width, 120, 0xb07c4f).setDepth(depth + 4);
}

/** The wicker basket the hero carries on the head (cc-basket, drawn once). */
export function makeBasketTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists('cc-basket')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(0x6b3e1f).fillRoundedRect(0, 4, 160, 16, 6);                 // rim
  g.fillStyle(0xa8642e);
  g.beginPath(); g.moveTo(8, 18); g.lineTo(152, 18); g.lineTo(134, 70); g.lineTo(26, 70); g.closePath(); g.fillPath();
  g.lineStyle(4, 0x7a4520);
  for (let i = 0; i < 5; i++) { g.lineBetween(30 + i * 25, 20, 36 + i * 22, 68); }
  g.lineBetween(14, 36, 146, 36); g.lineBetween(20, 53, 140, 53);
  g.fillStyle(0xc98a4a).fillRoundedRect(0, 0, 160, 10, 5);
  g.generateTexture('cc-basket', 160, 74);
  g.destroy();
}

/** The texture of an item; a gem takes its colour. */
export function itemKey(kind: Kind, gem: string = GEM_COLORS[0]): string {
  return kind === 'gem' ? `cc-gem-${gem}`
    : kind === 'bomb' ? 'cc-bomb' : kind === 'star' ? 'cc-star' : kind === 'heart' ? 'cc-heart' : `cc-coin-${kind}`;
}

/** The scale an item falls at. */
export function itemScale(kind: Kind): number {
  return kind === 'bomb' ? 0.7 : kind === 'heart' ? 0.55 : kind === 'gem' ? 0.8 : 0.85;
}

/**
 * One falling item's sprite at (x, -60): it pops in, bombs are tinted dark and coins spin.
 * Returns the image; the caller moves it.
 */
export function itemSprite(scene: Phaser.Scene, kind: Kind, x: number, depth: number, gem?: string): Phaser.GameObjects.Image {
  const img = scene.add.image(x, -60, itemKey(kind, gem)).setDepth(depth);
  const scale = itemScale(kind);
  img.setScale(0);
  scene.tweens.add({ targets: img, scale, duration: 200, ease: 'Back.easeOut' });
  if (kind === 'bomb') img.setTint(0x4a4a5a);
  if (kind === 'bronze' || kind === 'silver' || kind === 'gold') {
    // coins spin
    scene.tweens.add({ targets: img, scaleX: { from: scale, to: 0.1 }, duration: 260, yoyo: true, repeat: -1, delay: 200 });
  }
  return img;
}
