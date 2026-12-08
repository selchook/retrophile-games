import Phaser from 'phaser';
import { LEVELS } from './levels';

// The level's view and its fixed rules, shared by the Play scene and the menu's attract mode
// (demo.ts): the tile size and layout, the run and jump numbers, the enemies' textures and
// speeds, and the drawing of a level's ground, platforms, spikes, lava, springs, gems and flag
// (with their hazard and spring boxes). The physics bodies and the rules stay in PlayScene.ts.

export const TS = 64, OY = 720 - 11 * TS, SC = 0.5;
export const RUN = 300, ACCEL = 2400, JUMP = -800, SPRING = -1290, CUT = -320;
export const GRAVITY = 1800;
export const BGS = ['bg-grass', 'bg-land', 'bg-shroom', 'bg-desert'];
export const GEMS = ['gem-blue', 'gem-green', 'gem-red', 'gem-yellow'];

export type Kind = 's' | 'n' | 'w' | 'f' | 'b';
export interface Rect { x: number; y: number; w: number; h: number }

/** Each enemy's texture, its stomped texture and its speed in px/s. */
export const ENEMY_KEY: Record<Kind, string> = { s: 'e-slime', n: 'e-snail', w: 'e-saw', f: 'e-fly', b: 'e-bee' };
export const ENEMY_DEAD: Record<Kind, string> = { s: 'e-slime-dead', n: 'e-snail-shell', w: 'e-saw', f: 'e-fly-dead', b: 'e-bee-dead' };
export const ENEMY_SPEED: Record<Kind, number> = { s: 70, n: 40, w: 140, f: 120, b: 0 };

/** The background of a level (one per three levels). */
export const levelBg = (level: number): string => BGS[Math.floor(level / 3) % BGS.length];

export function cell(level: number, c: number, r: number): string {
  const rows = LEVELS[level];
  if (r < 0 || r >= rows.length || c < 0 || c >= 20) return '.';
  return rows[r][c];
}

export function solidAt(level: number, c: number, r: number): boolean {
  const ch = cell(level, c, r);
  return ch === '#' || ch === '=';
}

export interface LevelArt {
  objs: Phaser.GameObjects.GameObject[];
  gems: Phaser.GameObjects.Image[];
  flag: Phaser.GameObjects.Image;
  springs: Array<{ r: Rect; img: Phaser.GameObjects.Image }>;
  hazards: Rect[];
  start: { x: number; y: number };
  /** The left cells of moving platforms and the enemies' spawn points (cell centres). */
  movers: Array<{ c: number; x: number; y: number }>;
  enemies: Array<{ kind: Kind; x: number; y: number }>;
}

/**
 * Draws one level: ground tiles (grass on top, dirt under ground), one-way platforms, spikes, lava
 * (bobbing), springs, gems (bobbing) and the lowered flag, at their depths shifted by `depth`
 * (the Play scene's are 4 to 8), drawn `dy` px lower (the boxes and spawn points stay in the
 * level's own coordinates). Returns the pieces, the hazard and spring boxes and the start.
 */
export function drawLevel(scene: Phaser.Scene, level: number, depth = 0, dy = 0): LevelArt {
  const rows = LEVELS[level];
  const art: LevelArt = { objs: [], gems: [], flag: null as unknown as Phaser.GameObjects.Image, springs: [], hazards: [], start: { x: 100, y: 500 }, movers: [], enemies: [] };
  const img = (x: number, y: number, key: string, d = 5): Phaser.GameObjects.Image => {
    const im = scene.add.image(x, y + dy, key).setScale(SC).setDepth(d + depth);
    art.objs.push(im);
    return im;
  };
  let gemN = 0;
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < 20; c++) {
      const ch = rows[r][c];
      const x = c * TS + TS / 2, y = OY + r * TS + TS / 2;
      switch (ch) {
        case '#': {
          const above = cell(level, c, r - 1);
          const open = (!solidAt(level, c, r - 1) || above === '=') && above !== '~' && above !== '^';
          if (!open) { img(x, y, 'g-center'); break; }
          const l = cell(level, c - 1, r) === '#', rr = cell(level, c + 1, r) === '#';
          img(x, y, l && rr ? 'g-mid' : l ? 'g-right' : rr ? 'g-left' : 'g-single');
          break;
        }
        case '=': {
          const l = cell(level, c - 1, r) === '=', rr = cell(level, c + 1, r) === '=';
          img(x, y, l && rr ? 'h-mid' : l ? 'h-right' : rr ? 'h-left' : 'h-single');
          break;
        }
        case '^':
          img(x, y, 'spikes');
          art.hazards.push({ x: c * TS + 6, y: OY + r * TS + 40, w: TS - 12, h: 24 });
          break;
        case '~': {
          const lv = img(x, y, 'lava-top', 4);
          scene.tweens.add({ targets: lv, y: y + dy - 4, duration: 600 + (c % 3) * 120, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
          art.hazards.push({ x: c * TS, y: OY + r * TS + 28, w: TS, h: 36 });
          break;
        }
        case 'S': {
          const im = img(x, y, 'spring', 6);
          art.springs.push({ r: { x: c * TS + 8, y: OY + r * TS + 32, w: TS - 16, h: 32 }, img: im });
          break;
        }
        case 'G': {
          const g = img(x, y - 4, GEMS[gemN % GEMS.length], 8);
          scene.tweens.add({ targets: g, y: y + dy - 14, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
          art.gems.push(g);
          gemN++;
          break;
        }
        case 'F':
          art.flag = img(x, y, 'flag-down', 6);
          break;
        case 'P':
          art.start = { x, y: OY + (r + 1) * TS - 64 };
          break;
        case 'm':
          art.movers.push({ c, x, y });
          break;
        case 's': case 'n': case 'w': case 'f': case 'b':
          art.enemies.push({ kind: ch, x, y });
          break;
      }
    }
  }
  return art;
}

/** A moving platform's sprite (three half-grass tiles) with its left edge at cell `c`, row centre y. */
export function moverSprite(scene: Phaser.Scene, c: number, y: number): Phaser.GameObjects.TileSprite {
  return scene.add.tileSprite(c * TS + TS * 1.5, y, TS * 3, TS, 'h-mid').setTileScale(SC);
}
