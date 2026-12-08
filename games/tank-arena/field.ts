import Phaser from 'phaser';
import { rng } from '@core';

// The arena and its pieces as the Play scene draws them: the sand with its oil stains, the
// sandbag layouts, trees, crates and red barrels, the tanks (hull and turret, track marks, the
// barrel's recoil), shells, smoke puffs and wrecks. Shared by the Play scene and the menu's
// attract mode (demo.ts), which passes a depth offset `D` to sit under the menu (the Play scene
// uses 0). The Play scene gives its pieces physics bodies; the demo moves them itself.

export interface Kind { color: string; hp: number; speed: number; rate: number; bullet: number; pts: number; scale: number }
export const KINDS: Record<string, Kind> = {
  green: { color: 'green', hp: 1, speed: 85, rate: 2.8, bullet: 360, pts: 100, scale: 0.85 },
  beige: { color: 'beige', hp: 1, speed: 150, rate: 1.9, bullet: 400, pts: 150, scale: 0.8 },
  red: { color: 'red', hp: 2, speed: 110, rate: 1.4, bullet: 430, pts: 200, scale: 0.9 },
  black: { color: 'black', hp: 4, speed: 70, rate: 1.7, bullet: 460, pts: 350, scale: 1.05 },
};
/** The player's blue tank. */
export const PLAYER_KIND: Kind = { color: 'blue', hp: 99, speed: 230, rate: 0.4, bullet: 720, pts: 0, scale: 0.9 };

export const CELL = 80, COLS = 16, ROWS = 9;

/** The three symmetric sandbag layouts (indestructible), as [column, row] cells. */
export const LAYOUTS = [
  [[3, 2], [4, 2], [11, 2], [12, 2], [3, 6], [4, 6], [11, 6], [12, 6]],
  [[5, 2], [5, 3], [10, 2], [10, 3], [5, 5], [5, 6], [10, 5], [10, 6]],
  [[2, 3], [2, 5], [13, 3], [13, 5], [6, 1], [9, 1], [6, 7], [9, 7]],
];
/** Cells where a tree may stand. */
export const TREE_CELLS = [[1, 1], [14, 7], [1, 7]];

export type WallKind = 'sandbag' | 'tree' | 'crate' | 'barrel';

export const cellX = (c: number): number => c * CELL + CELL / 2;
export const cellY = (r: number): number => r * CELL + CELL / 2;

/** The sand and a few oil stains. */
export function addGround(scene: Phaser.Scene, width: number, height: number, D = 0): Phaser.GameObjects.GameObject[] {
  const out: Phaser.GameObjects.GameObject[] = [scene.add.tileSprite(0, 0, width, height, 'ground').setOrigin(0).setDepth(D)];
  for (let i = 0; i < 4; i++) out.push(scene.add.image(rng.int(100, width - 100), rng.int(100, height - 100), 'oil').setAlpha(0.35).setScale(rng.pick([0.8, 1.2])).setDepth(D));
  return out;
}

export const wallKey = (kind: WallKind): string => (kind === 'barrel' ? 'barrel-red' : kind);

/** A wall piece's look: depth, size and turn (a sandbag lies either way, a tree stands over the tanks). */
export function styleWall(w: Phaser.GameObjects.Image, kind: WallKind, D = 0): void {
  w.setDepth(D + 3);
  if (kind === 'sandbag') w.setScale(1.15).setRotation(rng.chance(0.5) ? 0 : Math.PI / 2);
  if (kind === 'crate') w.setScale(0.95);
  if (kind === 'tree') w.setScale(0.95).setDepth(D + 15);
}

/** A crate or barrel springing into place. */
export function popIn(scene: Phaser.Scene, w: Phaser.GameObjects.Image, kind: WallKind): void {
  w.setScale(0);
  scene.tweens.add({ targets: w, scale: kind === 'crate' ? 0.95 : 1, duration: 300, ease: 'Back.easeOut' });
}

/** A tank's hull look and its turret (barrel) image. */
export function styleTank(scene: Phaser.Scene, b: Phaser.GameObjects.Image, kind: Kind, D = 0): Phaser.GameObjects.Image {
  b.setDepth(D + 10).setScale(kind.scale);
  return scene.add.image(b.x, b.y, `barrel-${kind.color}`).setOrigin(0.5, 0.12).setDepth(D + 11).setScale(kind.scale);
}

/** Turns the hull to its heading and the turret to its aim, the barrel pulled back by its recoil. */
export function poseTank(b: Phaser.GameObjects.Image, barrel: Phaser.GameObjects.Image, heading: number, aim: number, dt: number): void {
  b.setRotation(heading - Math.PI / 2);
  const rec = (barrel.getData('recoil') as number) || 0;
  barrel.setData('recoil', Math.max(0, rec - 40 * dt));
  barrel.setPosition(b.x - Math.cos(aim) * rec, b.y - Math.sin(aim) * rec).setRotation(aim - Math.PI / 2);
}

/** A fading track mark under a moving tank. */
export function trackMark(scene: Phaser.Scene, x: number, y: number, heading: number, scale: number, D = 0): void {
  const tr = scene.add.image(x, y, 'tracks').setRotation(heading - Math.PI / 2).setScale(0.55 * scale).setAlpha(0.25).setDepth(D + 1);
  scene.tweens.add({ targets: tr, alpha: 0, duration: 2200, onComplete: () => tr.destroy() });
}

/** A smoke puff that swells and fades. */
export function puff(scene: Phaser.Scene, x: number, y: number, key: string, scale: number, D = 0): void {
  const s = scene.add.image(x, y, key).setDepth(D + 13).setScale(scale * 0.4).setAlpha(0.9).setRotation(rng.int(0, 6));
  scene.tweens.add({ targets: s, scale, alpha: 0, duration: 600, ease: 'Cubic.easeOut', onComplete: () => s.destroy() });
}

/** A shell's look: turned along its flight. */
export function styleShell(bl: Phaser.GameObjects.Image, angle: number, D = 0): void {
  bl.setRotation(angle + Math.PI / 2).setDepth(D + 9);
}

/** Where a tank's shell leaves the barrel. */
export function muzzle(x: number, y: number, kind: Kind, angle: number): { x: number; y: number } {
  const tip = 46 * kind.scale;
  return { x: x + Math.cos(angle) * tip, y: y + Math.sin(angle) * tip };
}

/** A burnt-out wreck that fades after a while. */
export function wreck(scene: Phaser.Scene, x: number, y: number, kind: Kind, rotation: number, D = 0): void {
  const w = scene.add.image(x, y, `tank-${kind.color}`).setTint(0x222222).setAlpha(0.6).setRotation(rotation).setScale(kind.scale).setDepth(D + 2);
  scene.tweens.add({ targets: w, alpha: 0, delay: 2500, duration: 800, onComplete: () => w.destroy() });
}
