import Phaser from 'phaser';
import { ensurePixel, rng } from '@core';
import { Arena, COLS, DX, DY, aiDir, makeObstacles } from './arena';
import { menuFieldCamera } from './frame';
import { FIELD_REGION, paintSides } from './sides';
import { CELL, X0, Y0, ME, RIVAL_COLORS, type RiderView, makeTextures, drawFloor, drawWalls, paintSegment, makeRider, placeRider } from './view';

// The menu's live backdrop: an arcade cabinet's attract mode. Two light cycles duel on the real
// arena (arena.ts: the Play scene's grid, spawns, obstacles and the rivals' own brains; view.ts:
// its floor, trails and heads, where the Play scene puts them). Both ride on the Play scene's
// rival brains (Hunter and Cutter). A round opens well under way (both trails already long), and
// when one crashes, the trails de-rez and a new round starts quietly. No sound, no score, no
// platform calls; everything sits below the menu's vignette (depth -50) and stops with the menu.

const D = -100;
const SPEED = 12;          // cells per second, a middle round of the solo ladder
const HEAD_START = 70;     // ticks simulated at once when a round opens

export function cyclesDemo(scene: Phaser.Scene): void {
  makeTextures(scene);
  const px = ensurePixel(scene);
  // landscape: the arena framed as in the Play scene, by a camera of its own, on the same grid
  const view = menuFieldCamera(scene, FIELD_REGION, -50);
  if (view.land) {
    const key = 'lc-sides-menu';
    if (!scene.textures.exists(key)) {
      const tex = scene.textures.createCanvas(key, scene.scale.width, scene.scale.height);
      if (tex) { paintSides(tex.getContext(), tex.width, tex.height, view.screen, RIVAL_COLORS[0], false); tex.refresh(); }
    }
    scene.add.image(FIELD_REGION.w / 2, FIELD_REGION.h / 2, key).setScale(1 / view.zoom).setDepth(D - 10);
  }
  drawFloor(scene.add.graphics().setDepth(D - 6));
  const walls = scene.add.graphics().setDepth(D - 5);
  const views: RiderView[] = [makeRider(scene, D - 4), makeRider(scene, D - 4)];
  const arena = new Arena();
  const colors = [ME, RIVAL_COLORS[0]];
  const brains = [2, 3];
  let from: Array<[number, number]> = [[0, 0], [0, 0]];
  let to: Array<[number, number]> = [[0, 0], [0, 0]];
  let acc = 0, rest = 0, last = 0, clock = 0;
  const interval = 1 / SPEED;

  /** Pixel sparks under the menu (the core's burst sits on top of everything). */
  const pop = (x: number, y: number, tint: number[], n: number, speed: number): void => {
    const em = scene.add.particles(x, y, px, {
      speed: { min: speed * 0.3, max: speed }, angle: { min: 0, max: 360 }, scale: { start: 2.4, end: 0 },
      lifespan: { min: 250, max: 700 }, tint, emitting: false,
    }).setDepth(D + 5);
    em.explode(n);
    scene.time.delayedCall(900, () => em.destroy());
  };

  /** One tick: both brains steer, both cycles move; the finished segments go into the trails. */
  const tick = (): boolean[] => {
    for (let k = 0; k < 2; k++) if (arena.cycles[k].alive) arena.turn(k, aiDir(arena, k, brains[k]));
    const crashed = arena.step();
    arena.cycles.forEach((c, k) => {
      if (crashed[k] || !c.alive) return;
      paintSegment(views[k].trail, colors[k], from[k], to[k]);
      from[k] = [to[k][0], to[k][1]];
      to[k] = [c.x, c.y];
    });
    return crashed;
  };

  const crash = (k: number): void => {
    const c = arena.cycles[k], v = views[k];
    const x = X0 + to[k][0] * CELL + CELL / 2 + DX[c.d] * CELL * 0.5, y = Y0 + to[k][1] * CELL + CELL / 2 + DY[c.d] * CELL * 0.5;
    pop(x, y, [colors[k], 0xffffff, 0xffd23f], 40, 380);
    v.head.setVisible(false); v.glow.setVisible(false); v.live.setVisible(false);
    scene.tweens.add({ targets: v.trail, alpha: { from: 0.25, to: 1 }, duration: 70, yoyo: true, repeat: 5,
      onComplete: () => scene.tweens.add({ targets: v.trail, alpha: 0.12, duration: 600 }) });
  };

  /** A new round, opened well under way: obstacles, then the first ticks run at once. */
  const deal = (): void => {
    colors[1] = rng.pick(RIVAL_COLORS);
    const rand = rng.seeded(rng.int(1, 1e9));
    const count = rng.chance(0.7) ? 2 + Math.floor(rand() * 3) : 0;
    const blocks = count ? makeObstacles(rand, count) : [];
    arena.reset(blocks);
    drawWalls(walls, blocks.map((w) => [w % COLS, Math.floor(w / COLS)]));
    views.forEach((v, k) => {
      scene.tweens.killTweensOf(v.trail);
      v.trail.clear().setAlpha(1);
      v.head.setTint(colors[k]).setVisible(true);
      v.glow.setTint(colors[k]).setVisible(true);
      v.live.setFillStyle(colors[k]).setVisible(true);
    });
    from = arena.cycles.map((c) => [c.x, c.y] as [number, number]);
    to = arena.cycles.map((c) => [c.x, c.y] as [number, number]);
    for (let i = 0; i < HEAD_START; i++) {
      const crashed = tick();
      // a round that ended before the curtain went up is dealt again
      if (crashed[0] || crashed[1]) { deal(); return; }
    }
    acc = 0;
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    clock += dt;
    if (rest > 0) {
      rest -= dt;
      if (rest <= 0) deal();
      return;
    }
    acc += dt;
    while (acc >= interval && rest <= 0) {
      acc -= interval;
      last = clock;
      const crashed = tick();
      if (crashed[0] || crashed[1]) {
        crashed.forEach((c, k) => { if (c) crash(k); });
        rest = 1.8;
      }
    }
    const p = rest > 0 ? 1 : Phaser.Math.Clamp((clock - last) / interval, 0, 1);
    arena.cycles.forEach((c, k) => { if (c.alive) placeRider(views[k], from[k], to[k], c.d, p); });
  };

  deal();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
