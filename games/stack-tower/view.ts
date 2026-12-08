import Phaser from 'phaser';
import { ensurePixel, rng } from '@core';

// The tower's view, shared by the Play scene and the menu's attract mode (demo.ts): the blocks,
// the rainbow colours, the sky that darkens with height, the star field and the ground. The rules
// (speeds, perfect drops, regrowth, lives) stay in PlayScene.ts.

export const BLOCK_H = 56;
export const START_W = 420;
/** The sliding block turns round this far either side of the screen's centre. */
export const SLIDE_LIM = 330;
/** The sky from the ground up: day blue, lilac, sunset pink, dusk purple, night, deep space. */
export const SKY = [0x7ec8f5, 0x9d92ee, 0xe98aa6, 0x6a3f9a, 0x251a52, 0x0b0820];
/** The base plinth's colour. */
export const BASE_COLOR = 0x4b4b5c;

/** Block colour for floor n: a slow hue walk so the tower looks like a rainbow. */
export function blockColor(n: number): number {
  const h = (0.02 + n * 0.031) % 1;
  return Phaser.Display.Color.HSVToRGB(h, 0.62, 0.96).color as number;
}

/** One block: a dark frame round its face, a light band on top and a dark band below. */
export function makeBlockView(scene: Phaser.Scene, x: number, y: number, w: number, color: number): Phaser.GameObjects.Container {
  const key = ensurePixel(scene);
  const col = Phaser.Display.Color.IntegerToColor(color);
  const light = col.clone().lighten(18).color;
  const dark = col.clone().darken(22).color;
  const frameCol = col.clone().darken(42).color;
  const c = scene.add.container(x, y);
  const frame = scene.add.image(0, 0, key).setDisplaySize(w, BLOCK_H).setTint(frameCol);
  const body = scene.add.image(0, 0, key).setDisplaySize(Math.max(1, w - 8), BLOCK_H - 8).setTint(color);
  const top = scene.add.image(0, -BLOCK_H / 2 + 8, key).setDisplaySize(Math.max(1, w - 8), 8).setTint(light);
  const bot = scene.add.image(0, BLOCK_H / 2 - 8, key).setDisplaySize(Math.max(1, w - 8), 8).setTint(dark);
  c.add([frame, body, top, bot]);
  return c;
}

/** The sky's colour at a tower of `floors` floors (it darkens every 14 floors, to space at 70). */
export function skyColor(floors: number): number {
  const h = Math.min(SKY.length - 1.001, floors / 14);
  const i = Math.floor(h), f = h - i;
  const a = Phaser.Display.Color.IntegerToColor(SKY[i]), b = Phaser.Display.Color.IntegerToColor(SKY[i + 1]);
  const mix = Phaser.Display.Color.Interpolate.ColorWithColor(a, b, 1, f);
  return Phaser.Display.Color.GetColor(mix.r, mix.g, mix.b);
}

/** How strongly the stars show at a tower of `floors` floors (from floor 20, full at 50). */
export const starAlpha = (floors: number): number => Math.min(1, Math.max(0, (floors - 20) / 30));

/** The star field texture (st-stars, drawn once). */
export function makeStarTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists('st-stars')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  for (let i = 0; i < 50; i++) {
    g.fillStyle(0xffffff, rng.int(40, 100) / 100);
    const s = rng.chance(0.2) ? 4 : 2;
    g.fillRect(rng.int(0, 254), rng.int(0, 254), s, s);
  }
  g.generateTexture('st-stars', 256, 256);
  g.destroy();
}

/** The ground and its grass lip under the plinth (across a view `width` x `height`); returned so a caller can move them. */
export function makeGround(scene: Phaser.Scene, depth: number, width = scene.scale.width, height = scene.scale.height): Phaser.GameObjects.Rectangle[] {
  return [
    scene.add.rectangle(width / 2, height - 40, width, 120, 0x2f6b3a).setDepth(depth),
    scene.add.rectangle(width / 2, height - 98, width, 10, 0x4caf50).setDepth(depth),
  ];
}

/** The y of the plinth's centre. */
export const baseY = (height: number): number => height - 100 - BLOCK_H / 2;
