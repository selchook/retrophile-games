import Phaser from 'phaser';
import { ACTOR_SCALE, ACTOR_ORIGIN_Y } from './cast';
import { CELL } from './art';

// The maze's layout and its pieces as the Play scene draws them: floor, pillars, crates, bombs with
// their fuse sparks, flames, power-up plates and the actors (character and shadow). Shared by the
// Play scene and the menu's attract mode (demo.ts), which passes a depth offset `D` to sit under
// the menu (the Play scene uses 0).

export const COLS = 13;
export const ROWS = 15;
export const X0 = (720 - COLS * CELL) / 2;
export const Y0 = 150;   // below the second HUD row
/** The whole field in world units: the portrait screen; landscape frames the maze (frame.ts). */
export const FIELD_W = 720, FIELD_H = 1280;
/**
 * The region landscape frames: the maze with its dark rim and a band above it for the HUD's top
 * row (score, level, hearts); 898 high, so the maze shows at 0.8 of its size.
 */
export const MAZE_REGION = { x: 10, y: 40, w: 700, h: 898 };

/**
 * Landscape only: the arena round the framed maze, painted once on a screen-sized canvas: the
 * Play scene's dark slab, a faint grid of big floor tiles and a warm glow under the maze, darker
 * towards the screen's edges.
 */
export function paintArena(c: CanvasRenderingContext2D, w: number, h: number, field: { x: number; y: number; w: number; h: number }): void {
  c.fillStyle = '#1a1626'; c.fillRect(0, 0, w, h);
  const t = 64;
  for (let y = 0; y < h; y += t) for (let x = 0; x < w; x += t) {
    c.fillStyle = ((x + y) / t) % 2 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.12)';
    c.fillRect(x, y, t, t);
  }
  const cxm = field.x + field.w / 2, cym = field.y + field.h * 0.6;
  const glow = c.createRadialGradient(cxm, cym, field.w * 0.2, cxm, cym, w * 0.6);
  glow.addColorStop(0, 'rgba(240,102,28,0.14)'); glow.addColorStop(1, 'rgba(240,102,28,0)');
  c.fillStyle = glow; c.fillRect(0, 0, w, h);
  const vig = c.createRadialGradient(w / 2, h / 2, h * 0.4, w / 2, h / 2, w * 0.7);
  vig.addColorStop(0, 'rgba(10,8,18,0)'); vig.addColorStop(1, 'rgba(10,8,18,0.6)');
  c.fillStyle = vig; c.fillRect(0, 0, w, h);
}
export const FUSE = 2.3;
export const FLAME = 0.5;
export const WALL = 1;
export const CRATE = 2;
export const DIRS: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const BOT_SPAWNS: Array<[number, number]> = [[11, 13], [11, 1], [1, 13], [6, 7], [11, 7], [1, 7]];

export type PowerKind = 'range' | 'bomb' | 'speed';

export const idx = (x: number, y: number): number => y * COLS + x;
export const cx = (x: number): number => X0 + x * CELL + CELL / 2;
export const cy = (y: number): number => Y0 + y * CELL + CELL / 2;

/** The checkered floor tile of cell (x, y). */
export function floorTile(scene: Phaser.Scene, x: number, y: number, D = 0): Phaser.GameObjects.Image {
  return scene.add.image(cx(x), cy(y), (x + y) % 2 ? 'floor-a' : 'floor-b').setDepth(D);
}

/** A stone pillar; the border ring is tinted darker. */
export function wallTile(scene: Phaser.Scene, x: number, y: number, border: boolean, D = 0): Phaser.GameObjects.Image {
  const w = scene.add.image(cx(x), cy(y), 'brick').setDisplaySize(CELL, CELL).setDepth(D + 1 + y * 0.01);
  if (border) w.setTint(0x8a8fa8);
  return w;
}

/** A crate; `pop` lets it spring in with the level's diagonal wave. */
export function crateTile(scene: Phaser.Scene, x: number, y: number, D = 0, pop = true): Phaser.GameObjects.Image {
  const c = scene.add.image(cx(x), cy(y), 'crate').setDisplaySize(CELL - 2, CELL - 2).setDepth(D + 1 + y * 0.01);
  if (pop) {
    c.setScale(0);
    scene.tweens.add({ targets: c, scaleX: (CELL - 2) / 128, scaleY: (CELL - 2) / 128, duration: 250, delay: (x + y) * 18, ease: 'Back.easeOut' });
  }
  return c;
}

/** A crate breaking apart (the image is destroyed at the end). */
export function breakCrateTile(scene: Phaser.Scene, img: Phaser.GameObjects.Image, angle: number): void {
  scene.tweens.add({ targets: img, alpha: 0, angle, scaleX: img.scaleX * 0.4, scaleY: img.scaleY * 0.4, duration: 260, onComplete: () => img.destroy() });
}

/** A dropped bomb on cell (x, y): it pops in and pulses, with sparks off its fuse. */
export function bombSprite(scene: Phaser.Scene, x: number, y: number, D = 0): { img: Phaser.GameObjects.Image; spark: Phaser.GameObjects.Particles.ParticleEmitter } {
  const img = scene.add.image(cx(x), cy(y) + 2, 'bomb').setDisplaySize(46, 46).setTint(0x2c2c38).setDepth(D + 5 + y * 0.01);
  const sx = img.scaleX;
  img.setScale(0);
  scene.tweens.add({ targets: img, scaleX: sx, scaleY: sx, duration: 160, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: img, scaleX: sx * 1.12, scaleY: sx * 0.92, duration: 260, delay: 160, yoyo: true, repeat: -1 });
  const spark = scene.add.particles(cx(x) + 12, cy(y) - 18, 'spark', {
    speed: { min: 30, max: 90 }, scale: { start: 0.9, end: 0 }, lifespan: 220, frequency: 40,
    tint: [0xffd23f, 0xff7a1a, 0xffffff], blendMode: 'ADD',
  }).setDepth(D + 6);
  return { img, spark };
}

/** The bomb's last 0.7 s: it flashes red. */
export function bombBlink(img: Phaser.GameObjects.Image, t: number): void {
  if (t < 0.7) img.setTint(Math.floor(t * 12) % 2 ? 0xff3b3b : 0x2c2c38);
}

/**
 * One flame cell of a blast centred on cell `center`: it lights up in a wave from the centre and
 * shrinks away after FLAME seconds (the image is destroyed at the end).
 */
export function flameTile(scene: Phaser.Scene, i: number, center: number, D = 0): Phaser.GameObjects.Image {
  const x = i % COLS, y = Math.floor(i / COLS);
  const f = scene.add.image(cx(x), cy(y), 'fire').setDepth(D + 8).setBlendMode('ADD');
  const dist = Math.abs(x - center % COLS) + Math.abs(y - Math.floor(center / COLS));
  const horiz = y === Math.floor(center / COLS) && i !== center;
  f.setScale(horiz ? 1.05 : i === center ? 1.15 : 0.75, horiz ? 0.75 : i === center ? 1.15 : 1.05);
  f.setAlpha(0);
  scene.tweens.add({ targets: f, alpha: 1, duration: 40, delay: dist * 25 });
  scene.tweens.add({ targets: f, alpha: 0, scaleX: f.scaleX * 0.5, scaleY: f.scaleY * 0.5, delay: FLAME * 1000 - 120, duration: 160, onComplete: () => f.destroy() });
  return f;
}

/** A power-up plate springing up on cell (x, y) and bobbing. */
export function powerTile(scene: Phaser.Scene, x: number, y: number, kind: PowerKind, D = 0): Phaser.GameObjects.Image {
  const pimg = scene.add.image(cx(x), cy(y), `pu-${kind}`).setDepth(D + 4).setScale(0);
  scene.tweens.add({ targets: pimg, scale: 1, duration: 260, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: pimg, y: pimg.y - 4, duration: 500, yoyo: true, repeat: -1, delay: 260, ease: 'Sine.easeInOut' });
  return pimg;
}

/** What the view needs of an actor to draw it. */
export interface ActorView {
  img: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  skin: string;              // texture prefix of its character: 'pc' or 'bot<k>'
  cx: number; cy: number;    // cell we come from
  tx: number; ty: number;    // cell we go to
  p: number;                 // progress 0..1
  moving: boolean;
  bob: number;
}

/** An actor's character and its shadow on cell (x, y). */
export function actorSprites(scene: Phaser.Scene, x: number, y: number, skin: string, D = 0): { img: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Ellipse } {
  const shadow = scene.add.ellipse(cx(x), cy(y) + 20, 38, 14, 0x000000, 0.3).setDepth(D + 2);
  const img = scene.add.image(cx(x), cy(y), `${skin}-front`).setOrigin(0.5, ACTOR_ORIGIN_Y).setScale(ACTOR_SCALE);
  return { img, shadow };
}

/** Puts an actor where its step has brought it, in the walking or standing pose. */
export function placeActor(a: ActorView, D = 0): void {
  const f = a.moving ? a.p : 0;
  const x = Phaser.Math.Linear(cx(a.cx), cx(a.tx), f);
  const y = Phaser.Math.Linear(cy(a.cy), cy(a.ty), f);
  const hop = a.moving ? Math.abs(Math.sin(a.bob * 2)) * 5 : 0;
  a.img.setPosition(x, y + CELL * 0.32 - hop).setDepth(D + 10 + y / 10);
  // side steps walk (flipX faces left), up/down steps and standing face the camera
  const side = a.moving && a.tx !== a.cx;
  a.img.setTexture(`${a.skin}-${side ? (Math.floor(a.bob) % 2 ? 'walk2' : 'walk1') : 'front'}`);
  a.shadow.setPosition(x, y + CELL * 0.32);
}

/** An actor caught in a blast: the hit pose, spinning away. */
export function actorDeath(scene: Phaser.Scene, a: ActorView): void {
  a.img.setTexture(`${a.skin}-hit`);
  scene.tweens.add({ targets: a.img, angle: 540, scaleX: 0, scaleY: 0, alpha: 0, duration: 600, ease: 'Cubic.easeIn' });
  a.shadow.setVisible(false);
}
