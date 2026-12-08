// Road Crosser's field and traffic, shared by the Play scene and the menu's attract mode (demo.ts):
// the layout constants, the drawn textures (logs, water), the field (grass, road, river, hedge and
// its five homes) and the lanes of logs, hippos and vehicles with the Play scene's speeds, gaps,
// diving hippos and recycling. Every depth is `d` plus the Play scene's own depth, so the demo can
// draw the same field below the menu (d = -300).
import Phaser from 'phaser';
import { rng } from '@core';

export const W = 720, COLS = 11, COL = W / COLS, ROW = 72, TOP = 104;
export const HOME_ROW = 0, MEDIAN = 6, START = 12;
export const BAYS = [1, 3, 5, 7, 9];
export const rowY = (r: number): number => TOP + r * ROW + ROW / 2;
export const colX = (c: number): number => (c + 0.5) * COL;

export type Kind = 'log' | 'hippo' | 'car' | 'car2' | 'truck' | 'moto';
export interface Lane { row: number; kind: Kind; speed: number; size: number; gapMin: number; gapMax: number; objs: Obj[]; nextGap: number }
export interface Obj { x: number; w: number; view: Phaser.GameObjects.Container; dive: number; under: boolean }

const COLORS_CAR = ['black', 'blue', 'green', 'red', 'yellow'];

/** The drawn textures: logs of 2 to 5 cells and the water tile. Made once per game. */
export function makeRoadTextures(scene: Phaser.Scene): void {
  for (const n of [2, 3, 4, 5]) {
    const key = `log${n}`;
    if (scene.textures.exists(key)) continue;
    const w = Math.round(n * COL), h = 50;
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0x5a3416).fillRoundedRect(0, 2, w, h, 22);
    g.fillStyle(0x8b5a2b).fillRoundedRect(2, 0, w - 4, h - 4, 20);
    g.fillStyle(0xa8743d).fillRect(16, 8, w - 32, 6);
    g.fillStyle(0x6d4220);
    for (let x = 30; x < w - 30; x += 46) g.fillRect(x, 20, 24, 4);
    g.fillStyle(0xd9b07a).fillEllipse(w - 14, h / 2 - 2, 18, h - 12);
    g.lineStyle(2, 0x8b5a2b).strokeEllipse(w - 14, h / 2 - 2, 9, (h - 12) / 2);
    g.generateTexture(key, w, h + 4);
    g.destroy();
  }
  if (!scene.textures.exists('wave')) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0x2a7fd4).fillRect(0, 0, 96, 72);
    g.lineStyle(3, 0x5fb2ff, 0.7);
    for (const [x, y] of [[10, 18], [58, 44], [30, 62]]) { g.beginPath(); g.arc(x, y, 9, Math.PI * 1.1, Math.PI * 1.9); g.strokePath(); }
    g.generateTexture('wave', 96, 72);
    g.destroy();
  }
}

/** The field: grass verges, the road with its lines, the river, the hedge with its five homes. */
export function drawField(scene: Phaser.Scene, d = 0): { water: Phaser.GameObjects.TileSprite; homeImgs: Phaser.GameObjects.Image[] } {
  const g = scene.add.graphics().setDepth(d);
  // grass verges
  for (const r of [MEDIAN, START]) {
    g.fillStyle(0x4caf50).fillRect(0, TOP + r * ROW, W, ROW);
    g.fillStyle(0x3d9142);
    for (let x = 6; x < W; x += 36) g.fillRect(x + (r % 2) * 12, TOP + r * ROW + 14 + (x % 3) * 14, 6, 6);
  }
  // road
  g.fillStyle(0x3b3b44).fillRect(0, TOP + 7 * ROW, W, ROW * 5);
  g.fillStyle(0xffffff, 0.5);
  for (let r = 8; r <= 11; r++) for (let x = 10; x < W; x += 72) g.fillRect(x, TOP + r * ROW - 2, 36, 4);
  g.fillStyle(0xffd23f).fillRect(0, TOP + 7 * ROW, W, 4).fillRect(0, TOP + 12 * ROW - 4, W, 4);
  // river
  const water = scene.add.tileSprite(0, TOP + ROW, W, ROW * 5, 'wave').setOrigin(0).setDepth(d);
  // home row: hedge with bays
  g.fillStyle(0x1f6b2a).fillRect(0, TOP, W, ROW);
  for (let c = 0; c < COLS; c++) {
    if (BAYS.includes(c)) continue;
    scene.add.image(colX(c), rowY(HOME_ROW) - 4, 'tree').setDisplaySize(COL + 6, COL + 6).setDepth(d + 1);
  }
  const homeImgs: Phaser.GameObjects.Image[] = [];
  BAYS.forEach((c) => {
    g.fillStyle(0x2a7fd4).fillRect(colX(c) - COL / 2, TOP + 6, COL, ROW - 6);
    g.fillStyle(0x3fae4a).fillCircle(colX(c), rowY(HOME_ROW) + 4, 24);
    g.fillStyle(0x2a7fd4).fillTriangle(colX(c), rowY(HOME_ROW) + 4, colX(c) + 26, rowY(HOME_ROW) - 8, colX(c) + 26, rowY(HOME_ROW) + 14);
    homeImgs.push(scene.add.image(colX(c), rowY(HOME_ROW), 'frog').setScale(0.4).setDepth(d + 5).setVisible(false));
  });
  return { water, homeImgs };
}

/** The lanes of one level: logs and hippos on the river, trucks, cars and motorbikes on the road. */
export class Traffic {
  lanes: Lane[] = [];
  level = 1;

  constructor(private scene: Phaser.Scene, private d = 0) {}

  setup(level: number, first: boolean): void {
    this.level = level;
    for (const l of this.lanes) for (const o of l.objs) { this.scene.tweens.killTweensOf(o.view); o.view.destroy(); }
    const k = Math.min(2.3, 1 + (level - 1) * 0.14);
    const lg = Math.max(2, 4 - Math.floor((level - 1) / 3));          // logs shrink with levels
    const roadGap = Math.max(0.55, 1 - (level - 1) * 0.06);
    this.lanes = [
      { row: 1, kind: 'log', speed: 75 * k, size: Math.min(4, lg + 1), gapMin: 130, gapMax: 230 },
      { row: 2, kind: 'hippo', speed: -95 * k, size: 3, gapMin: 110, gapMax: 190 },
      { row: 3, kind: 'log', speed: 120 * k, size: Math.min(5, lg + 2), gapMin: 160, gapMax: 260 },
      { row: 4, kind: 'hippo', speed: -70 * k, size: 2, gapMin: 120, gapMax: 200 },
      { row: 5, kind: 'log', speed: 90 * k, size: lg, gapMin: 120, gapMax: 220 },
      { row: 7, kind: 'truck', speed: -70 * k, size: 1, gapMin: 220 * roadGap, gapMax: 380 * roadGap },
      { row: 8, kind: 'car', speed: 125 * k, size: 1, gapMin: 190 * roadGap, gapMax: 330 * roadGap },
      { row: 9, kind: 'moto', speed: -190 * k, size: 1, gapMin: 300 * roadGap, gapMax: 520 * roadGap },
      { row: 10, kind: 'car2', speed: 90 * k, size: 1, gapMin: 170 * roadGap, gapMax: 300 * roadGap },
      { row: 11, kind: 'car', speed: -75 * k, size: 1, gapMin: 160 * roadGap, gapMax: 280 * roadGap },
    ].map((l) => ({ ...l, kind: l.kind as Kind, objs: [], nextGap: 0 }));
    // pre-fill each lane across the screen
    for (const l of this.lanes) {
      let x = rng.int(-60, 40);
      while (x < W + 100) {
        const o = this.makeObj(l, 0);
        o.x = x + o.w / 2;
        this.placeObj(l, o);
        l.objs.push(o);
        x += o.w + rng.int(l.gapMin, l.gapMax);
      }
      l.nextGap = rng.int(l.gapMin, l.gapMax);
    }
    if (!first) {
      for (const l of this.lanes) for (const o of l.objs) { o.view.setAlpha(0); this.scene.tweens.add({ targets: o.view, alpha: 1, duration: 400 }); }
    }
  }

  lane(row: number): Lane | undefined {
    return this.lanes.find((l) => l.row === row);
  }

  makeObj(l: Lane, x: number): Obj {
    const s = this.scene;
    const view = s.add.container(x, rowY(l.row)).setDepth(this.d + (l.row <= 5 ? 5 : 15));
    let w = 0;
    const dirAng = l.speed > 0 ? 90 : -90;
    switch (l.kind) {
      case 'log': {
        const im = s.add.image(0, 0, `log${l.size}`);
        if (l.speed < 0) im.setFlipX(true);
        view.add(im); w = im.width - 6;
        break;
      }
      case 'hippo': {
        for (let i = 0; i < l.size; i++) {
          const hx = (i - (l.size - 1) / 2) * COL;
          view.add(s.add.ellipse(hx, 14, COL + 8, 36, 0xd6efff, 0.75));
          view.add(s.add.image(hx, 0, 'hippo').setScale(0.44));
        }
        w = l.size * COL - 6;
        break;
      }
      case 'truck': view.add(s.add.image(0, 0, `truck-${rng.pick(COLORS_CAR)}`).setAngle(dirAng).setScale(0.9)); w = 104; break;
      case 'car': view.add(s.add.image(0, 0, `car-${rng.pick(COLORS_CAR)}`).setAngle(dirAng).setScale(1.05)); w = 68; break;
      case 'car2': view.add(s.add.image(0, 0, `car2-${rng.pick(COLORS_CAR)}`).setAngle(dirAng).setScale(1.05)); w = 68; break;
      case 'moto': view.add(s.add.image(0, 0, `moto-${rng.pick(['blue', 'yellow', 'red'])}`).setAngle(dirAng).setScale(0.72)); w = 66; break;
    }
    // hippos dive from level 2 onwards; staggered so groups don't all vanish together
    const dive = l.kind === 'hippo' && this.level >= 2 && rng.chance(0.5) ? rng.int(0, 400) / 100 : -1;
    return { x, w, view, dive, under: false };
  }

  placeObj(l: Lane, o: Obj): void {
    o.view.setPosition(o.x, rowY(l.row) + (l.kind === 'log' ? 2 : 0));
  }

  update(dt: number): void {
    for (const l of this.lanes) {
      for (const o of l.objs) {
        o.x += l.speed * dt;
        this.placeObj(l, o);
        if (o.dive >= 0) {
          o.dive = (o.dive + dt) % 6;
          // 0-3.6 up, 3.6-4.3 sinking, 4.3-5.3 under, 5.3-6 rising
          const d = o.dive;
          const a = d < 3.6 ? 1 : d < 4.3 ? 1 - (d - 3.6) / 0.7 * 0.8 : d < 5.3 ? 0.2 : 0.2 + (d - 5.3) / 0.7 * 0.8;
          o.view.setAlpha(a).setScale(0.85 + a * 0.15);
          o.under = a < 0.45;
        }
      }
      // recycle
      l.objs = l.objs.filter((o) => {
        const gone = l.speed > 0 ? o.x - o.w / 2 > W + 40 : o.x + o.w / 2 < -40;
        if (gone) o.view.destroy();
        return !gone;
      });
      // spawn a new one when the trailing gap is open
      const edge = l.speed > 0
        ? Math.min(...l.objs.map((o) => o.x - o.w / 2), W)
        : Math.max(...l.objs.map((o) => o.x + o.w / 2), 0);
      const open = l.speed > 0 ? edge > l.nextGap - 40 : W - edge > l.nextGap - 40;
      if (open) {
        const o = this.makeObj(l, 0);
        o.x = l.speed > 0 ? edge - l.nextGap - o.w / 2 : edge + l.nextGap + o.w / 2;
        this.placeObj(l, o);
        l.objs.push(o);
        l.nextGap = rng.int(l.gapMin, l.gapMax);
      }
    }
  }
}
