// The highway as it plays: the grass verges, the road and its lane markings, the traffic, coins,
// fuel cans, cones, barrels, oil and trees, how they are spawned, how they move (signalled lane
// changes included) and the car's speed and handling numbers. Shared by the Play scene (which
// keeps the player's car, its steering, the collisions, the score and the HUD) and the menu's
// attract mode (demo.ts), so the backdrop is the real road.
import Phaser from 'phaser';
import { rng } from '@core';

export const ROAD_L = 120, ROAD_R = 600, LANE_W = 120, LANES = 4;
export const LANE_X = [180, 300, 420, 540];
/** Player car centre: high enough that the thumbs on the touch pad never cover it. */
export const PY = 960;
export const PW = 54, PH = 112;                 // player hitbox
export const MAX_SPEED = 1150;
/**
 * Sideways speed at full lock (px/s), and how quickly the car follows the steering. 640 and an
 * instant key response before v1.1: the shared car steering now eases keys and arrows in.
 */
export const STEER_V = 600;
export const STEER_FOLLOW = 9;
/** BOOST: faster, double points, thirstier. BRAKE: slows to a share of the cruising speed. */
export const BOOST_SPEED = 1.32;
export const BOOST_FUEL = 1.7;
export const BRAKE_SPEED = 0.55;
/** Near misses within this many px of the other car's side count. */
export const NEAR_GAP = 40;

/** Normal and Easy side by side (new-game skill §7c). Normal is the game as it always was. */
export const TUNING = {
  normal: {
    lives: 3,
    /** Fuel burnt per second at cruising speed. */
    fuelDrain: 2.6,
    /** Cruising speed added per level. */
    levelSpeed: 75,
    /** Seconds between cars: at level 1, less per level, at least. */
    carGap: 1.3, carGapStep: 0.12, carGapMin: 0.42,
    /** Cars that change lane: from this level, share at most. */
    changerFrom: 2, changerMax: 0.55,
    /** Cones and barrels from this level; oil from this level. */
    obstacleFrom: 3, oilFrom: 4,
    /** Seconds between fuel cans (random range), plus this per level. */
    fuelMin: 8.5, fuelMax: 12, fuelPerLevel: 0.4,
  },
  easy: {
    lives: 4,
    fuelDrain: 2.0,
    levelSpeed: 50,
    carGap: 1.5, carGapStep: 0.09, carGapMin: 0.6,
    changerFrom: 3, changerMax: 0.35,
    obstacleFrom: 4, oilFrom: 6,
    fuelMin: 7, fuelMax: 10, fuelPerLevel: 0.25,
  },
};
export type Tuning = typeof TUNING.normal;

/** The cruising speed at a level after `driveT` seconds of driving. */
export const cruiseSpeed = (level: number, tu: Tuning, driveT: number): number =>
  Math.min(MAX_SPEED, 480 + (level - 1) * tu.levelSpeed + Math.min(70, driveT * 2));

export const TRAFFIC = [
  'car_black_1', 'car_black_2', 'car_black_3', 'car_black_4', 'car_black_5',
  'car_blue_1', 'car_blue_2', 'car_blue_3', 'car_blue_4', 'car_blue_5',
  'car_green_1', 'car_green_2', 'car_green_3', 'car_green_4', 'car_green_5',
  'car_yellow_1', 'car_yellow_2', 'car_yellow_3', 'car_yellow_4', 'car_yellow_5',
  'motorcycle_blue', 'motorcycle_green', 'motorcycle_yellow',
];

export function makeRacerTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('tr-lines')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  // lane dashes + rumble strips, tiles vertically every 120 px
  g.fillStyle(0xffffff, 0.85);
  for (let i = 1; i < LANES; i++) g.fillRect(i * LANE_W - 4, 0, 8, 64);
  for (let y = 0; y < 120; y += 40) {
    g.fillStyle(y % 80 === 0 ? 0xd62828 : 0xffffff, 1).fillRect(0, y, 12, 40).fillRect(LANE_W * LANES - 12, y, 12, 40);
  }
  g.generateTexture('tr-lines', LANE_W * LANES, 120);
  g.clear();
  // jerry can
  g.fillStyle(0x000000, 0.3).fillRoundedRect(6, 10, 44, 54, 8);
  g.fillStyle(0xd62828, 1).fillRoundedRect(2, 6, 44, 54, 8);
  g.fillStyle(0x8f1020, 1).fillRect(10, 0, 18, 10);
  g.fillStyle(0x2a2a2a, 1).fillRect(32, 0, 10, 10);
  g.lineStyle(4, 0xffd23f, 1).lineBetween(10, 18, 38, 50).lineBetween(38, 18, 10, 50);
  g.generateTexture('tr-fuel', 52, 66);
  g.clear();
  // a soft round puff for smoke and the boost flame
  for (let r = 16; r > 0; r -= 2) g.fillStyle(0xffffff, 0.08 + (16 - r) * 0.05).fillCircle(16, 16, r);
  g.generateTexture('tr-puff', 32, 32);
  g.clear();
  // red screen edges for the fuel warning (stretched over the whole screen)
  for (let i = 0; i < 24; i++) {
    g.fillStyle(0xff2a2a, 0.05 * (1 - i / 24) ** 1.5);
    g.fillRect(i * 2, 0, 2, 64).fillRect(126 - i * 2, 0, 2, 64);
  }
  g.generateTexture('tr-edge', 128, 64);
  g.destroy();
}

export type Kind = 'car' | 'coin' | 'fuel' | 'cone' | 'barrel' | 'oil' | 'tree';
export interface Thing {
  kind: Kind; img: Phaser.GameObjects.Image; x: number; y: number; w: number; h: number; speed: number;
  passed: boolean; hit: boolean; changer: boolean; changeT: number; fromX: number; toX: number; lane: number;
}

export class Highway {
  things: Thing[] = [];
  readonly grassL: Phaser.GameObjects.TileSprite;
  readonly grassR: Phaser.GameObjects.TileSprite;
  readonly lines: Phaser.GameObjects.TileSprite;

  /** Lays the verges, the road and its markings; `depth` is added to every depth (the menu puts the road under its vignette). */
  constructor(private scene: Phaser.Scene, private depth = 0) {
    makeRacerTextures(scene);
    this.grassL = scene.add.tileSprite(0, 0, ROAD_L, 1280, 'grass').setOrigin(0).setDepth(depth);
    this.grassR = scene.add.tileSprite(ROAD_R, 0, 720 - ROAD_R, 1280, 'grass').setOrigin(0).setDepth(depth);
    scene.add.rectangle(ROAD_L, 0, ROAD_R - ROAD_L, 1280, 0x3a3d45).setOrigin(0).setDepth(depth);
    this.lines = scene.add.tileSprite(ROAD_L, 0, ROAD_R - ROAD_L, 1280, 'tr-lines').setOrigin(0).setDepth(depth + 1);
  }

  /** Scrolls the road and the verges by `px`. */
  scroll(px: number): void {
    this.lines.tilePositionY -= px;
    this.grassL.tilePositionY -= px;
    this.grassR.tilePositionY -= px;
  }

  // ---------------------------------------------------------------- spawning
  put(kind: Kind, key: string, x: number, y: number, speed: number, scale = 1): Thing {
    const img = this.scene.add.image(x, y, key).setScale(scale).setDepth(this.depth + (kind === 'tree' ? 7 : kind === 'oil' ? 2 : 3));
    const th: Thing = {
      kind, img, x, y, w: img.displayWidth, h: img.displayHeight, speed,
      passed: false, hit: false, changer: false, changeT: -1, fromX: x, toX: x, lane: LANE_X.indexOf(x),
    };
    this.things.push(th);
    return th;
  }

  spawnTree(y = -120): void {
    const left = rng.chance(0.5);
    const x = left ? rng.int(10, ROAD_L - 30) : rng.int(ROAD_R + 30, 710);
    this.put('tree', 'tree', x, y, 0, rng.int(45, 75) / 100);
  }

  laneFree(lane: number, band = 260): boolean {
    return !this.things.some((o) => (o.kind === 'car' || o.kind === 'cone' || o.kind === 'barrel') && Math.abs(o.x - LANE_X[lane]) < 70 && o.y < band);
  }

  spawnCar(level: number, tu: Tuning): void {
    // never wall off all four lanes near the top of the screen
    const busy = new Set<number>();
    for (const o of this.things) if ((o.kind === 'car' || o.kind === 'cone' || o.kind === 'barrel') && o.y < 360) busy.add(Math.round((o.x - 180) / 120));
    const free = [0, 1, 2, 3].filter((l) => this.laneFree(l, 220));
    if (!free.length || (busy.size >= 3 && free.every((l) => !busy.has(l)))) return;
    const lane = rng.pick(free);
    const key = rng.pick(TRAFFIC);
    const moto = key.startsWith('motorcycle');
    const th = this.put('car', key, LANE_X[lane], -100, rng.int(180, 330) + (moto ? 60 : 0));
    th.w = th.img.displayWidth * 0.82; th.h = th.img.displayHeight * 0.88;
    th.changer = level >= tu.changerFrom && rng.chance(Math.min(tu.changerMax, 0.15 + level * 0.07));
  }

  spawnCoins(): void {
    const lane = rng.int(0, 3);
    if (!this.laneFree(lane, 420)) return;
    const n = rng.int(3, 6);
    for (let i = 0; i < n; i++) {
      const c = this.put('coin', 'coin', LANE_X[lane], -60 - i * 90, 0, 0.42);
      this.scene.tweens.add({ targets: c.img, scaleX: 0.1, duration: 300, yoyo: true, repeat: -1, delay: i * 60 });
    }
  }

  spawnFuel(): void {
    const lane = rng.int(0, 3);
    const f = this.put('fuel', 'tr-fuel', LANE_X[lane], -80, 0, 1);
    this.scene.tweens.add({ targets: f.img, scale: 1.15, duration: 350, yoyo: true, repeat: -1 });
  }

  spawnObstacle(level: number, tu: Tuning): void {
    const lane = rng.int(0, 3);
    // cones and barrels stand still, so they would catch up with (and slide through) a car still
    // ahead of the player in their lane: only a lane without traffic down to the player gets one
    if (!this.laneFree(lane, PY - 60)) return;
    const r = Math.random();
    if (level >= tu.oilFrom && r < 0.35) this.put('oil', 'oil', LANE_X[lane] + rng.int(-20, 20), -100, 0, 0.9);
    else if (r < 0.7) {
      for (let i = 0; i < 3; i++) {
        const c = this.put('cone', 'cone', LANE_X[lane] - 36 + i * 36, -60 - i * 4, 0, 1);
        c.w = 40; c.h = 40;
      }
    } else {
      const b = this.put('barrel', 'barrel', LANE_X[lane], -70, 0, 1);
      b.w = 50; b.h = 50;
    }
  }

  // ---------------------------------------------------------------- moving
  /**
   * Moves one thing down the screen at the road's `speed` less its own; a car due to change lane
   * picks a free one, blinks its indicators on `g` (when `blink`) and slides across.
   */
  move(o: Thing, dt: number, speed: number, g: Phaser.GameObjects.Graphics, blink: boolean): void {
    o.y += (speed - o.speed) * dt;
    if (o.kind === 'car' && !o.hit) {
      // signalled lane change
      if (o.changer && o.changeT < 0 && o.y > 60 && o.y < 520) {
        const lane = Math.round((o.x - 180) / 120);
        const opts = [lane - 1, lane + 1].filter((l) => l >= 0 && l < LANES && !this.things.some((q) => q !== o && q.kind === 'car' && Math.abs(q.x - LANE_X[l]) < 80 && Math.abs(q.y - o.y) < 230));
        if (opts.length) { o.changeT = 0; o.fromX = o.x; o.toX = LANE_X[rng.pick(opts)]; } else o.changer = false;
      }
      if (o.changeT >= 0 && o.changeT < 1.5) {
        o.changeT += dt;
        if (o.changeT > 0.8) {
          const k = Math.min(1, (o.changeT - 0.8) / 0.7);
          o.x = Phaser.Math.Linear(o.fromX, o.toX, Phaser.Math.Easing.Sine.InOut(k));
          o.img.angle = Math.sin(k * Math.PI) * (o.toX > o.fromX ? 8 : -8);
        }
        if (o.changeT < 1.5 && blink) {
          const sx = o.toX > o.fromX ? 1 : -1;
          g.fillStyle(0xffa500, 1).fillRect(o.x + sx * (o.w / 2) - 5, o.y - o.h / 2 + 4, 10, 10).fillRect(o.x + sx * (o.w / 2) - 5, o.y + o.h / 2 - 14, 10, 10);
        }
      }
      o.img.x = o.x;
    }
    o.img.y = o.y;
  }

  /** Takes thing `i` off the road once it has left the screen; returns whether it did. */
  cull(i: number): boolean {
    const o = this.things[i];
    if (o.y <= 1400 && o.y >= -400) return false;
    o.img.destroy();
    this.things.splice(i, 1);
    return true;
  }

  /** Clears the road (the attract mode's quiet restart). */
  clear(): void {
    for (const o of this.things) { this.scene.tweens.killTweensOf(o.img); o.img.destroy(); }
    this.things = [];
  }
}
