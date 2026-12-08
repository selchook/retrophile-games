import Phaser from 'phaser';
import { rng } from '@core';
import { makeBackdrop, makeFx } from './art';

// The playfield of Brick Breaker, shared by the Play scene and the menu's attract-mode demo
// (demo.ts): the field's size and brick grid, the bricks (their tiles, shadows and cracks, and how
// they shatter), the paddle with its glow and the ball. The rules live in PlayScene.ts; nothing
// here plays a sound or touches the score. Every builder takes a depth offset `z`: the Play scene
// passes 0, the menu's demo a large negative one so all of it sits under the menu.

export const ADD = Phaser.BlendModes.ADD;
export const DANGER_Y = 1196;
export const FIELD_L = 16, FIELD_R = 704, FIELD_T = 146;   // the field starts below the second HUD row
/** The whole field in world units: the portrait screen; landscape frames it (frame.ts). */
export const FIELD_W = 720, FIELD_H = 1280;
/** The framed region in landscape: the whole field (its top band keeps the level badge). */
export const FIELD_REGION = { x: 0, y: 0, w: FIELD_W, h: FIELD_H };
export const COLS = 10, CELL_W = 68, CELL_H = 34, BRICK_W = 64, BRICK_H = 30, GRID_X = 360 - (COLS * CELL_W) / 2 + CELL_W / 2, GRID_Y = 236;
export const PADDLE_Y = 1150, PADDLE_H = 34, BALL_R = 13;
export type Power = 'wide' | 'multi' | 'slow' | 'life';
export const POWER_COLORS: Record<Power, number> = { wide: 0x2aa7e0, multi: 0xff4fa3, slow: 0x5dff7a, life: 0xec3013 };
export const POWER_LETTER: Record<Power, string> = { wide: 'W', multi: 'M', slow: 'S', life: '+' };

export interface Brick { x: number; y: number; hp: number; max: number; color: string; steel: boolean; img: Phaser.GameObjects.Image; sh: Phaser.GameObjects.Image; crack?: Phaser.GameObjects.Image; }

/**
 * The night arcade behind the field and a few twinkling stars. With `frame` (the Play scene) the
 * neon frame round the field and the dark band under the HUD are painted in; the menu's demo
 * leaves them out (the menu theme has its own border). With `land` (landscape, the field framed
 * at `land.zoom`): one night sky fills the whole screen behind the field and the neon frame is
 * drawn round the field in both scenes, without the HUD band.
 */
export function addBackdrop(scene: Phaser.Scene, z: number, frame: boolean, land?: { zoom: number }): void {
  makeFx(scene);
  if (land) {
    const { width, height } = scene.scale;
    makeBackdrop(scene, 'bk-land-bg', width, height);
    scene.add.image(FIELD_W / 2, FIELD_H / 2, 'bk-land-bg').setScale(1 / land.zoom).setDepth(z - 11);
    makeBackdrop(scene, 'bk-frame', FIELD_W, FIELD_H, { l: FIELD_L, r: FIELD_R, t: FIELD_T }, false);
    scene.add.image(0, 0, 'bk-frame').setOrigin(0).setDepth(z - 10);
  } else {
    const key = frame ? 'bk-bg' : 'bk-menu-bg';
    makeBackdrop(scene, key, FIELD_W, FIELD_H, frame ? { l: FIELD_L, r: FIELD_R, t: FIELD_T } : undefined);
    scene.add.image(0, 0, key).setOrigin(0).setDepth(z - 10);
  }
  for (let i = 0; i < 14; i++) {
    const st = scene.add.image(rng.int(30, FIELD_W - 30), rng.int(FIELD_T + 20, 860), 'spark').setScale(0.05).setBlendMode(ADD).setDepth(z - 9).setAlpha(0);
    scene.tweens.add({ targets: st, alpha: 0.8, scale: 0.09, duration: 700, delay: rng.int(0, 4000), yoyo: true, repeat: -1, repeatDelay: rng.int(1500, 5000) });
  }
}

/**
 * One brick of a level map at row `r`, column `c` (`.` none, a lower-case colour one hit, upper
 * case two, `K` three, `#` steel). With `drop` it falls into place with a bounce.
 */
export function placeBrick(scene: Phaser.Scene, ch: string, r: number, c: number, z: number, drop: boolean): Brick | null {
  if (ch === '.') return null;
  const x = GRID_X + c * CELL_W, y = GRID_Y + r * CELL_H;
  const steel = ch === '#';
  const color = steel ? 'k' : ch.toLowerCase();
  const hp = steel ? 99 : ch === 'K' ? 3 : ch === ch.toUpperCase() ? 2 : 1;
  const from = drop ? 400 : 0;
  const img = scene.add.image(x, y - from, steel ? 'steel' : 'brick-' + color).setDisplaySize(BRICK_W, BRICK_H).setDepth(z + 5);
  const sh = scene.add.image(x + 6, y - from + 7, 'bk-shadow').setDepth(z + 1);
  const brick: Brick = { x, y, hp, max: hp, color, steel, img, sh };
  styleBrick(scene, brick, z);
  if (drop) {
    scene.tweens.add({ targets: img, y, duration: 450, delay: r * 60 + c * 15, ease: 'Bounce.easeOut' });
    scene.tweens.add({ targets: sh, y: y + 7, duration: 450, delay: r * 60 + c * 15, ease: 'Bounce.easeOut' });
  }
  return brick;
}

/** A brick's look for its hits left: the framed tile while it has two or more, cracks once hit. */
export function styleBrick(scene: Phaser.Scene, b: Brick, z: number): void {
  if (b.steel) return;
  b.img.setTexture(b.hp >= 2 ? `brick-${b.color}2` : `brick-${b.color}`).setDisplaySize(BRICK_W, BRICK_H);
  b.img.setAlpha(b.color === 'k' && b.hp === 1 ? 0.75 : 1);
  const dmg = b.max - b.hp;
  if (dmg > 0) {
    if (!b.crack) b.crack = scene.add.image(b.x, b.y, 'bk-crack1').setDisplaySize(BRICK_W, BRICK_H).setDepth(z + 5.5);
    b.crack.setTexture(dmg >= 2 ? 'bk-crack2' : 'bk-crack1').setDisplaySize(BRICK_W, BRICK_H);
  }
}

/** The brick splits into four pieces that tumble away. */
export function shatterBrick(scene: Phaser.Scene, b: Brick, z: number): void {
  const key = b.img.texture.key, fw = b.img.width, fh = b.img.height;
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const p = scene.add.image(b.x, b.y, key).setDisplaySize(BRICK_W, BRICK_H).setCrop(i * fw / 2, j * fh / 2, fw / 2, fh / 2).setDepth(z + 6);
    const dir = i ? 1 : -1;
    scene.tweens.add({ targets: p, x: b.x + dir * rng.int(40, 120), duration: 620, ease: 'Quad.easeOut' });
    scene.tweens.add({ targets: p, y: b.y + rng.int(140, 280), angle: dir * rng.int(90, 260), duration: 620, ease: 'Back.easeIn' });
    scene.tweens.add({ targets: p, alpha: 0, delay: 300, duration: 320, onComplete: () => p.destroy() });
  }
}

/** The paddle on its line and the cyan glow under it. */
export function makePaddle(scene: Phaser.Scene, x: number, z: number): { paddle: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image } {
  const glow = scene.add.image(x, PADDLE_Y + 14, 'bk-glow').setBlendMode(ADD).setTint(0x3ee6ff).setAlpha(0.35).setDepth(z + 3);
  const paddle = scene.add.image(x, PADDLE_Y, 'paddle').setDepth(z + 10);
  return { paddle, glow };
}

/** A ball and its glow at (x, y). */
export function makeBall(scene: Phaser.Scene, x: number, y: number, z: number): { img: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image } {
  const img = scene.add.image(x, y, 'ball').setDisplaySize(BALL_R * 2, BALL_R * 2).setDepth(z + 8);
  const glow = scene.add.image(x, y, 'bk-glow').setBlendMode(ADD).setTint(0x3ee6ff).setScale(0.75).setAlpha(0.55).setDepth(z + 7);
  return { img, glow };
}

/** The ball's spark trail. */
export function makeTrail(scene: Phaser.Scene, z: number): Phaser.GameObjects.Particles.ParticleEmitter {
  return scene.add.particles(0, 0, 'spark', {
    lifespan: 300, scale: { start: 0.16, end: 0 }, alpha: { start: 0.7, end: 0 }, tint: 0x3ee6ff, frequency: -1, blendMode: 'ADD',
  }).setDepth(z + 4);
}
