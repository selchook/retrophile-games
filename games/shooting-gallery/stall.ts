import Phaser from 'phaser';
import { rng } from '@core';

// The fairground stall of Shooting Gallery, shared by the Play scene and the menu's attract-mode
// demo (demo.ts): the scenery (sky, clouds, trees, the two grass rows, the water, the counter and
// the curtains), the three rows of ducks and targets, how they are picked, spawned, moved and hit
// (front rows first, nothing hit through the grass or water) and how a hit one flips and drops.
// The rules (ammo, scoring, rounds, the clock) live in PlayScene.ts; nothing here plays a sound or
// touches the score. Every depth is the Play scene's plus `d0`, so the menu can put the stall
// below its vignette.

export const W = 1280, H = 720;
export const COUNTER = 640;          // top of the wooden counter (tap = reload)
export const TOP_ROUND = 8;          // rows (and the bullseye share) stop speeding up here: x1.98

export type Kind = { key: string; pts: number; scale: number; gold?: boolean; duck: boolean };
export const DUCKS: Kind[] = [
  { key: 'duck_brown', pts: 10, scale: 0.95, duck: true },
  { key: 'duck_white', pts: 15, scale: 0.9, duck: true },
  { key: 'duck_yellow', pts: 20, scale: 0.85, duck: true },
  { key: 'duck_target_brown', pts: 30, scale: 0.85, duck: true },
  { key: 'duck_target_white', pts: 30, scale: 0.85, duck: true },
];
export const GOLD: Kind = { key: 'duck_target_yellow', pts: 25, scale: 0.85, gold: true, duck: true };
export const TARGETS: Kind[] = [
  { key: 'target_red1', pts: 20, scale: 0.7, duck: false },
  { key: 'target_red2', pts: 25, scale: 0.62, duck: false },
  { key: 'target_red3', pts: 30, scale: 0.55, duck: false },
];
export const BULLSEYE: Kind = { key: 'target_colored', pts: 60, scale: 0.42, duck: false };

export interface Row { top: number; dir: number; speed: number; gap: number; dist: number; water: boolean; targets: boolean; depth: number; }
export interface Item {
  c: Phaser.GameObjects.Container;
  img: Phaser.GameObjects.Image;
  kind: Kind;
  row: Row;
  hit: boolean;
  extra: number;    // extra speed factor (bullseye runs faster)
  hide: number;     // pop-down timer (later rounds)
  dip: number;      // current pop-down offset
  t: number;
}

/** The stall: its rows, its two water strips (scrolled by `stepStall`) and its items. */
export class Stall {
  readonly rows: Row[];
  readonly waters: Phaser.GameObjects.TileSprite[] = [];
  items: Item[] = [];
  /** The round the rows play at (speed, the bullseye share, metal sticks, pop-downs). */
  round = 1;

  constructor(private scene: Phaser.Scene, private d0 = 0) {
    const s = scene;
    // back to front
    s.add.tileSprite(0, 0, W, H, 'bg_blue').setOrigin(0).setTileScale(1).setDepth(d0);
    for (let i = 0; i < 5; i++) {
      const cl = s.add.image(rng.int(0, W), rng.int(110, 190), rng.pick(['cloud1', 'cloud2'])).setAlpha(0.95).setDepth(d0);
      s.tweens.add({ targets: cl, x: cl.x + 120, duration: rng.int(9000, 15000), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    for (const x of [150, 420, 880, 1130]) s.add.image(x, 340, rng.pick(['tree_oak', 'tree_pine'])).setOrigin(0.5, 1).setScale(0.8).setDepth(d0 + 1);
    this.rows = [
      { top: 300, dir: 1, speed: 110, gap: 250, dist: 9999, water: false, targets: true, depth: d0 + 10 },
      { top: 450, dir: -1, speed: 150, gap: 230, dist: 9999, water: false, targets: false, depth: d0 + 20 },
      { top: 590, dir: 1, speed: 190, gap: 220, dist: 9999, water: true, targets: false, depth: d0 + 30 },
    ];
    s.add.tileSprite(0, 300, W, 200, 'grass1').setOrigin(0).setDepth(d0 + 15);
    s.add.tileSprite(0, 450, W, 216, 'grass2').setOrigin(0).setDepth(d0 + 25);
    this.waters.push(s.add.tileSprite(0, 580, W, 224, 'water2').setOrigin(0).setDepth(d0 + 33).setTileScale(1));
    this.waters.push(s.add.tileSprite(0, 600, W, 224, 'water1').setOrigin(0).setDepth(d0 + 35));
    // counter, curtains
    s.add.tileSprite(0, COUNTER, W, H - COUNTER, 'bg_wood').setOrigin(0).setDepth(d0 + 40);
    s.add.rectangle(0, COUNTER, W, 8, 0x5a3418).setOrigin(0).setDepth(d0 + 41);
    s.add.image(0, 0, 'curtain').setOrigin(0.25, 0).setDepth(d0 + 45).setScale(1, 1.55);
    s.add.image(W, 0, 'curtain').setOrigin(0.25, 0).setFlipX(true).setDepth(d0 + 45).setScale(1, 1.55).setOrigin(0.75, 0);
    s.add.tileSprite(0, 0, W, 80, 'curtain_straight').setOrigin(0).setDepth(d0 + 46);
    for (let x = 160; x < W; x += 320) s.add.image(x, 70, 'curtain_top').setOrigin(0.5, 0).setScale(0.8).setDepth(d0 + 46);
  }

  /** Fills the rows from side to side, so the stall is never empty at the start. */
  prefill(): void {
    for (const r of this.rows) {
      for (let x = r.dir > 0 ? W - 100 : 100; x > -100 && x < W + 100; x -= r.dir * (r.gap + rng.int(-40, 60))) this.spawn(r, x);
      r.dist = 0;
    }
  }

  /** The kind for a new item of a row: targets (and from round 2 bullseyes) at the back, ducks (7% golden) in front. */
  pickKind(row: Row): Kind {
    if (row.targets) {
      if (this.round >= 2 && rng.chance(0.12 + Math.min(this.round, TOP_ROUND) * 0.02)) return BULLSEYE;
      return rng.pick(TARGETS);
    }
    if (rng.chance(0.07)) return GOLD;
    return rng.pick(DUCKS);
  }

  spawn(row: Row, x: number): void {
    const s = this.scene;
    const kind = this.pickKind(row);
    const c = s.add.container(x, row.top).setDepth(row.depth);
    const stickY = row.water ? -20 : -70;
    const stick = s.add.image(0, stickY, this.round >= 3 && rng.chance(0.4) ? 'stick_metal' : 'stick_wood').setOrigin(0.5, 0);
    const img = s.add.image(0, stickY - (kind.duck ? 40 : 46) * kind.scale, kind.key).setScale(kind.scale);
    if (kind.duck && row.dir < 0) img.setFlipX(true);
    if (row.water) stick.setVisible(false);
    c.add([stick, img]);
    this.items.push({ c, img, kind, row, hit: false, extra: kind === BULLSEYE ? 1.6 : 1, hide: rng.int(20, 60) / 10, dip: 0, t: rng.int(0, 100) / 10 });
  }

  /** The item a shot at (x, y) hits: front rows first, never one hidden behind the grass or water. */
  hitTest(x: number, y: number): Item | null {
    const order = [...this.items].filter((i) => !i.hit).sort((a, b) => b.row.depth - a.row.depth);
    for (const it of order) {
      const wx = it.c.x + it.img.x, wy = it.c.y + it.img.y;
      const r = it.img.displayWidth * 0.46;
      // targets hidden behind the grass/water can't be hit
      if (wy > it.row.top + 10) continue;
      if (Phaser.Math.Distance.Between(x, y, wx, wy) < r && y < (it.row.water ? it.row.top + 30 : it.row.top)) return it;
    }
    return null;
  }

  /** A hit item: a bullet hole at (x, y), it flips to its back side and drops behind the scenery. */
  knockDown(it: Item, x: number, y: number): void {
    it.hit = true;
    const hole = this.scene.add.image(x - it.c.x, y - it.c.y, 'shot_brown_small');
    it.c.add(hole);
    this.scene.tweens.add({
      targets: it.img, scaleX: 0, duration: 90, yoyo: true,
      onYoyo: () => { if (!it.img.active) return; it.img.setTexture(it.kind.duck ? 'duck_back' : 'target_back'); hole.setVisible(false); },
    });
    this.scene.tweens.add({ targets: it.c, y: it.c.y + 230, delay: 260, duration: 320, ease: 'Back.easeIn', onComplete: () => it.c.destroy() });
  }

  /** One tick: the water ripples, the rows move and spawn at the round's pace, later rounds pop targets down. */
  step(dt: number): void {
    this.waters[0].tilePositionX += 30 * dt;
    this.waters[1].tilePositionX -= 45 * dt;
    const mult = 1 + (Math.min(this.round, TOP_ROUND) - 1) * 0.14;
    for (const r of this.rows) {
      const step = r.speed * mult * dt;
      r.dist += step;
      if (r.dist >= r.gap) { r.dist = -rng.int(0, 80); this.spawn(r, r.dir > 0 ? -90 : W + 90); }
    }
    for (const it of this.items) {
      if (!it.c.active) continue;
      it.t += dt;
      if (!it.hit) it.c.x += it.row.dir * it.row.speed * mult * it.extra * dt;
      if (it.row.water) it.img.y = -38 * it.kind.scale + Math.sin(it.t * 4) * 6;
      if (it.kind.duck && !it.row.water && !it.hit) it.img.setAngle(Math.sin(it.t * 6) * 5);
      // later rounds: back-row targets pop down behind the grass
      if (this.round >= 3 && it.row.targets && !it.hit) {
        it.hide -= dt;
        if (it.hide <= 0) { it.hide = rng.int(25, 50) / 10; this.scene.tweens.add({ targets: it.c, y: it.row.top + 150, duration: 220, yoyo: true, hold: 700 }); }
      }
      if ((it.row.dir > 0 && it.c.x > W + 120) || (it.row.dir < 0 && it.c.x < -120)) it.c.destroy();
    }
    this.items = this.items.filter((i) => i.c.active);
  }
}
