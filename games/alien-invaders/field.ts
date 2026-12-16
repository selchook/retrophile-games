import Phaser from 'phaser';
import { rng } from '@core';
import { BankedShip } from './BankedShip';
import { FW } from './frame';
import { SH, SW, SHIELD_FACET, shieldCells, shieldShade } from './art';

// The playfield of Alien Invaders, shared by the Play scene and the menu's attract-mode demo
// (demo.ts): the fleet's grid and sprites, the energy shields' cells and drawing, the star field, the
// ground line and the player's ship. The rules live in PlayScene.ts; nothing here plays a sound
// or touches the score.

export const COLS = 8, ROWS = 5, SPX = 72, SPY = 62;
export const ROW_KEYS = [['alien-red1', 'alien-red5'], ['alien-blue3', 'alien-blue2'], ['alien-blue3', 'alien-blue2'], ['alien-green2', 'alien-green3'], ['alien-green2', 'alien-green3']];
/** Each row's bounty (times the level multiplier): 50 for the top row, 25 for the middle two, 15 for the bottom two. */
export const ROW_PTS = [50, 25, 25, 15, 15];
export const ROW_TINT = [0xec7a2c, 0x3e9ec4, 0x3e9ec4, 0x6fa35a, 0x6fa35a];
export const CELL = 8, BW = SW, BH = SH;
export const PLAYER_Y = 1110, BUNKER_Y = 950, GROUND_Y = 1165;
/** The march's four-step hop (low, high, middle, top): the fleet's own rhythm. */
export const MARCH_RATES = [0.5, 0.63, 0.56, 0.75];
/** The shields' energy cyan (the ground line, the chips knocked off them). */
export const SHIELD_CYAN = SHIELD_FACET, SHIELD_DEEP = 0x1a6fb0;

/** The playfield's shields (called bunkers in the code): hexagonal energy cells (art.ts). */
export interface Bunker { x: number; y: number; cells: Uint8Array; g: Phaser.GameObjects.Graphics }

/** A fresh shield's cells: a long hexagon of energy, pointed at both ends. */
export function bunkerCells(): Uint8Array {
  return shieldCells();
}

/** The four shields in their row, each drawn on its own graphics at `depth`. */
export function buildBunkers(scene: Phaser.Scene, depth: number): Bunker[] {
  const width = FW;   // the field's own width in both orientations (frame.ts)
  const out: Bunker[] = [];
  for (let i = 0; i < 4; i++) {
    const cx = width * (0.15 + i * 0.233);
    const b: Bunker = { x: cx - (BW * CELL) / 2, y: BUNKER_Y, cells: bunkerCells(), g: scene.add.graphics().setDepth(depth) };
    out.push(b);
    drawBunker(b);
  }
  return out;
}

export function drawBunker(b: Bunker): void {
  b.g.clear();
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
    if (!b.cells[y * BW + x]) continue;
    b.g.fillStyle(shieldShade(b.cells, x, y)).fillRect(b.x + x * CELL, b.y + y * CELL, CELL, CELL);
  }
}

/** Night sky: 70 stars, every fifth one twinkling, above the ground line. */
export function addStarfield(scene: Phaser.Scene, depth: number): void {
  const width = FW;
  for (let i = 0; i < 70; i++) {
    const s = scene.add.image(rng.int(0, width), rng.int(0, GROUND_Y), 'star').setScale(0.06 + Math.random() * 0.18).setAlpha(0.2 + Math.random() * 0.45).setDepth(depth);
    if (i % 5 === 0) scene.tweens.add({ targets: s, alpha: 0.05, duration: rng.int(500, 1500), yoyo: true, repeat: -1 });
  }
}

/** The cyan ground line under the ship. */
export function addGround(scene: Phaser.Scene, depth: number): void {
  scene.add.rectangle(0, GROUND_Y, FW, 4, SHIELD_CYAN).setOrigin(0).setAlpha(0.8).setDepth(depth);
}

/** The player's laser base: the green Kenney ship that banks as it slides, with its engine flames. */
export function makeShip(scene: Phaser.Scene, x: number, depth: number): BankedShip {
  return new BankedShip(scene, x, PLAYER_Y, 'player', {
    scale: 0.62, depth, fullSpeed: 380, trailLife: 150, flameKeys: ['flame1', 'flame2'], trailTints: [0x7fd8ff, 0x3ea8ff, 0xd8f6ff],
    flames: [{ x: 0, y: 35, s: 1.2 }, { x: -33, y: 26, s: 0.55 }, { x: 33, y: 26, s: 0.55 }],
  });
}
