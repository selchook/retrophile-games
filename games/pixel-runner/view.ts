import Phaser from 'phaser';
import { CHARACTER_FRAME, rng } from '@core';

// The run's view and its fixed rules, shared by the Play scene and the menu's attract mode
// (demo.ts): the sky, clouds and hills, the ground and floating-platform tiles with their tufts,
// the coins, gems and enemy sprites, and the runner's physics constants. The rules themselves
// (generation odds, scoring, lives) stay in PlayScene.ts.

/** pixel-platformer tilemap_packed frames (21 px tiles, 30 per row). */
export const F = {
  run: [19, 20], jump: 21, hurt: 22,
  topL: 121, top: 122, top2: 123, topR: 124, fill: 152,
  platL: 158, platR: 159,
  coin: 78, bigCoin: 179,
  slime: [230, 231], slimeFlat: 229,
  bee: [354, 355], beeDead: 356,
  spike: 70,
  heart: 373, heartEmpty: 375,
  tuft: 46, rock: 48, shroom: 108, star: 106,
  flag: [311, 341],
  gems: [285, 286, 376, 377, 378],
};
export const S = 3, T = 21 * S;                     // scale and tile size in world px
export const PX = 300;                              // runner's screen x
export const GRAV = 2700, JUMP = -1000, JUMP2 = -900, CUT = -380;
export const HW = 18, HH = 26;                      // runner half extents (hitbox)
// The runner is the player's chosen character (pc-* textures, see main.ts), drawn as tall as the
// old 21 px tile at scale 3 and centred on its frame, so its feet land on the hitbox bottom.
export const HERO_SCALE = 62 / CHARACTER_FRAME.standHeight;
export const HERO_FEET = (CHARACTER_FRAME.originY - 0.5) * CHARACTER_FRAME.height * HERO_SCALE;
export const SLIME_HW = 26;
export const TOPS = [720 - 2 * T, 720 - 3 * T, 720 - 4 * T];

export type EnemyKind = 'slime' | 'bee' | 'spike';

/** A banded pixel sky with a sun (drawn small, shown 8x for chunky pixels), pixel clouds and a ground shadow. */
export function makeSky(scene: Phaser.Scene): void {
  const tex = (key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
    if (scene.textures.exists(key)) return;
    const ct = scene.textures.createCanvas(key, w, h);
    if (!ct) return;
    draw(ct.getContext());
    ct.refresh();
  };
  tex('pr-sky', 160, 90, (c) => {
    const bands = ['#4a8fd6', '#5a9ddd', '#6aabe3', '#7cb9e8', '#8fc6ec', '#a3d2ef', '#b7ddf1', '#c9e7f3', '#d6eef4'];
    bands.forEach((col, i) => { c.fillStyle = col; c.fillRect(0, i * 7, 160, 7); });
    c.fillStyle = '#d6eef4'; c.fillRect(0, 63, 160, 27);
    // the sun with a ring of light
    c.fillStyle = 'rgba(255,240,180,0.35)'; c.fillRect(118, 6, 20, 20); c.fillRect(114, 10, 28, 12); c.fillRect(122, 2, 12, 28);
    c.fillStyle = '#fff3b0'; c.fillRect(121, 9, 14, 14); c.fillRect(119, 11, 18, 10); c.fillRect(123, 7, 10, 18);
    c.fillStyle = '#ffffff'; c.fillRect(124, 11, 4, 3);
  });
  tex('pr-clouds', 80, 25, (c) => {
    const cloud = (x: number, y: number, w: number) => {
      c.fillStyle = '#ffffff';
      c.fillRect(x, y + 3, w, 4); c.fillRect(x + 2, y + 1, w - 6, 3); c.fillRect(x + 4, y, w - 12, 2);
      c.fillStyle = '#dceef6'; c.fillRect(x + 1, y + 6, w - 2, 1);
    };
    cloud(4, 4, 22); cloud(40, 12, 16); cloud(60, 2, 14);
  });
  tex('pr-shadow', 16, 4, (c) => {
    c.fillStyle = 'rgba(0,0,0,1)'; c.fillRect(2, 0, 12, 4); c.fillRect(0, 1, 16, 2);
  });
}

export interface Scenery {
  sky: Phaser.GameObjects.Image;
  clouds: Phaser.GameObjects.TileSprite;
  bgFar: Phaser.GameObjects.TileSprite;
  bgNear: Phaser.GameObjects.TileSprite;
  pit: Phaser.GameObjects.Graphics;
}

/**
 * The backdrop, fixed to the screen: the banded sky with its sun, drifting clouds, the two hill
 * layers and the dark pit below the horizon (so gaps read as holes). `dy` moves it all down.
 */
export function addScenery(scene: Phaser.Scene, dy = 0): Scenery {
  const { width } = scene.scale;
  makeSky(scene);
  const pit = scene.add.graphics();
  pit.fillGradientStyle(0x3d5a1a, 0x3d5a1a, 0x0b1206, 0x0b1206, 1).fillRect(0, 560 + dy, width, 160);
  return {
    sky: scene.add.image(0, 0, 'pr-sky').setOrigin(0).setScale(8),
    clouds: scene.add.tileSprite(0, 40, width, 200, 'pr-clouds').setOrigin(0).setTileScale(8),
    bgFar: scene.add.tileSprite(0, 230 + dy, width, 189, 'ppbg', 0).setOrigin(0).setTileScale(3),
    bgNear: scene.add.tileSprite(0, 395 + dy, width, 189, 'ppbg', 1).setOrigin(0).setTileScale(3).setAlpha(0.85),
    pit,
  };
}

/**
 * One stretch of ground (its top tiles and the dirt fill down to `bottom`) or a floating platform,
 * `tiles` tiles from x; ground gets grass tufts, rocks and mushrooms on its top tiles. Returns the
 * tiles and the standing decorations (drawn just behind the tiles).
 */
export function segmentPieces(scene: Phaser.Scene, x: number, tiles: number, top: number, float: boolean, bottom = 720): { tiles: Phaser.GameObjects.GameObject[]; deco: Phaser.GameObjects.GameObject[] } {
  const out: Phaser.GameObjects.GameObject[] = [], deco: Phaser.GameObjects.GameObject[] = [];
  if (float) {
    for (let i = 0; i < tiles; i++) {
      const f = i === 0 ? F.platL : i === tiles - 1 ? F.platR : (i % 2 ? F.platR : F.platL);
      out.push(scene.add.image(x + i * T, top, 'pp', f).setOrigin(0).setScale(S));
    }
    return { tiles: out, deco };
  }
  for (let i = 0; i < tiles; i++) {
    const f = i === 0 ? F.topL : i === tiles - 1 ? F.topR : (i % 3 === 1 ? F.top2 : F.top);
    out.push(scene.add.image(x + i * T, top, 'pp', f).setOrigin(0).setScale(S));
  }
  out.push(scene.add.tileSprite(x, top + T, tiles * T, bottom - top, 'pp', F.fill).setOrigin(0).setTileScale(S));
  for (let i = 1; i < tiles - 1; i++) {
    if (!rng.chance(0.28)) continue;
    const f = rng.pick([F.tuft, F.tuft, F.tuft, F.rock, F.shroom]);
    deco.push(scene.add.image(x + i * T + rng.int(4, T - 4), top + 6, 'pp', f).setOrigin(0.5, 1).setScale(S * (f === F.tuft ? 1 : 0.8)));
  }
  return { tiles: out, deco };
}

/** A spinning coin, or a rare gem bobbing at the top of an arc (worth five coins). */
export function coinSprite(scene: Phaser.Scene, x: number, y: number, gem = false): Phaser.GameObjects.Image {
  if (gem) {
    const img = scene.add.image(x, y, 'pp', rng.pick(F.gems)).setScale(S);
    scene.tweens.add({ targets: img, y: y - 8, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    return img;
  }
  const img = scene.add.image(x, y, 'pp', F.coin).setScale(S);
  scene.tweens.add({ targets: img, scaleX: 0.6, duration: 260, yoyo: true, repeat: -1, delay: (x % 500) });
  return img;
}

/** An enemy's sprite standing (or, a bee, hovering) at its base point. */
export function enemySprite(scene: Phaser.Scene, kind: EnemyKind, x: number, y: number): Phaser.GameObjects.Sprite {
  const frame = kind === 'slime' ? F.slime[0] : kind === 'bee' ? F.bee[0] : F.spike;
  return scene.add.sprite(x, kind === 'bee' ? y + 30 : y + 3, 'pp', frame).setScale(S).setOrigin(0.5, 1);
}
