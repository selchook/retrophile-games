import Phaser from 'phaser';
import { CHARACTER_FRAME } from '@core';
import {
  type Kind, GROUND_Y, BASKET_W, HERO_SCALE, HERO_FEET, BASKET_UP, RUN_SPEED, GEM_COLORS, drawField, makeBasketTexture, itemSprite,
} from './view';
import { FW, menuFrame, sidePanels } from './frame';
import { paintMeadow } from './sides';

// The menu's live backdrop, an arcade cabinet's attract mode: a bot runs the player's character
// under the real rain of coins, gems and bombs on the real meadow (the Play scene's field, basket,
// item sprites and hero poses, at the Play scene's places). It plays a level-5 rain (the Play
// scene's level-5 odds, fall speed and spawn pace) with the same catch and landing checks. It never
// touches the score, the best, the platform or the sound; after a third caught bomb the rain clears
// and starts again. It opens mid-rain, sits at depth -100 and below, under the menu theme's
// vignette (-50), and stops with the menu. Landscape frames the field in the middle as the Play
// scene does (frame.ts), with the meadow and the wicker edges beside it.

interface Drop { img: Phaser.GameObjects.Image; kind: Kind; vy: number; sway: number; t: number; done: boolean }

const D = -100;
const LEVEL = 5;
/** The Play scene's level-5 rain (PlayScene.spawn / updateGame at level 5). */
const BOMB_CHANCE = 0.12 + 0.03 * (LEVEL - 1);
const FALL = 250 + 42 * (LEVEL - 1);
const PACE = 0.95 - 0.07 * (LEVEL - 1);

export function attractMeadow(scene: Phaser.Scene): void {
  const width = FW;
  const frame = menuFrame(scene);
  if (frame.land) sidePanels(scene, 'cc-sides-menu', frame.screen, -160, paintMeadow(scene, false)).setData('screen', true);
  drawField(scene, D - 30);
  makeBasketTexture(scene);
  const by = HERO_FEET - BASKET_UP, top = by - 30;
  const hero = scene.add.image(width * 0.42, HERO_FEET, 'cc-hero-front').setOrigin(0.5, CHARACTER_FRAME.originY).setScale(HERO_SCALE).setDepth(D - 9);
  const basket = scene.add.image(hero.x, by, 'cc-basket').setDepth(D - 8);
  const magnetFx = scene.add.circle(hero.x, by, 120, 0xff4fa3, 0.12).setStrokeStyle(4, 0xff4fa3, 0.7).setDepth(D - 10).setVisible(false);
  const sparks = scene.add.particles(0, 0, 'cc-spark', {
    speed: { min: 80, max: 260 }, angle: { min: 200, max: 340 }, scale: { start: 0.14, end: 0 }, lifespan: 500,
    tint: [0xffd23f, 0xffffff], blendMode: 'ADD', emitting: false,
  }).setDepth(D - 4);
  const boom = scene.add.particles(0, 0, 'cc-spark', {
    speed: { min: 80, max: 380 }, angle: { min: 0, max: 360 }, scale: { start: 0.2, end: 0 }, lifespan: { min: 250, max: 600 },
    tint: [0xffd23f, 0xec3013, 0xff8c00], blendMode: 'ADD', emitting: false,
  }).setDepth(D - 4);
  const smoke = scene.add.particles(0, 0, 'cc-smoke', {
    speed: { min: 40, max: 160 }, scale: { start: 0.25, end: 0.6 }, alpha: { start: 0.7, end: 0 }, lifespan: 700,
    tint: [0x555555, 0x333333], emitting: false,
  }).setDepth(D - 5);

  let drops: Drop[] = [];
  let x = hero.x, vx = 0, tx = x, think = 0, walkT = 0, hurtT = 0, magnet = 0, spawnCd = 0.3, lives = 3, resetT = 0;

  const spawn = (px?: number, y = -60, forced?: Kind): void => {
    let kind: Kind;
    if (forced) kind = forced;
    else if (Math.random() < BOMB_CHANCE) kind = 'bomb';
    else if (lives < 3 && Math.random() < 0.015) kind = 'heart';
    else if (Math.random() < 0.025) kind = 'star';
    else if (Math.random() < 0.08 + LEVEL * 0.01) kind = 'gem';
    else kind = Phaser.Utils.Array.GetRandom(['bronze', 'bronze', 'silver', 'silver', 'gold'] as Kind[]);
    const gem = Phaser.Utils.Array.GetRandom([...GEM_COLORS]);
    const img = itemSprite(scene, kind, px ?? Phaser.Math.Between(50, width - 50), D - 12, gem);
    img.y = y;
    const speed = FALL * Phaser.Math.Between(88, 115) / 100;
    drops.push({
      img, kind, vy: kind === 'star' || kind === 'heart' ? speed * 0.75 : speed, t: Math.random() * 10, done: false,
      sway: kind === 'gem' || kind === 'star' || (kind === 'bomb' && Math.random() < 0.4) ? Phaser.Math.Between(40, 90) : 0,
    });
  };

  const finish = (d: Drop): void => { d.done = true; scene.tweens.killTweensOf(d.img); };

  /** Where to stand: the soonest valuable the hero can still reach, away from any bomb about to land. */
  const plan = (): void => {
    const eta = (d: Drop) => (top - d.img.y) / d.vy;
    let best: Drop | null = null, bestT = Infinity;
    for (const d of drops) {
      if (d.done || d.kind === 'bomb' || d.img.y > top) continue;
      const t = eta(d);
      if (t < bestT && Math.abs(d.img.x - x) <= RUN_SPEED * t * 0.85 + 30) { best = d; bestT = t; }
    }
    if (best) tx = best.img.x + Phaser.Math.Between(-28, 28);
    for (const d of drops) {
      if (d.done || d.kind !== 'bomb' || d.img.y > top) continue;
      const t = eta(d);
      if (t > 0.6) continue;
      if (Math.abs(d.img.x - tx) < BASKET_W / 2 + 40) {
        const side = x >= d.img.x ? 1 : -1;
        let away = d.img.x + side * (BASKET_W + 40);
        if (away < 70 || away > width - 70) away = d.img.x - side * (BASKET_W + 40);
        tx = away;
      }
    }
    tx = Phaser.Math.Clamp(tx, 70, width - 70);
  };

  const catchIt = (d: Drop): void => {
    finish(d);
    const { x: ix, y: iy } = d.img;
    if (d.kind === 'bomb') {
      d.img.destroy();
      smoke.explode(10, ix, iy);
      boom.explode(30, ix, iy);
      hurtT = 0.6;
      if (--lives <= 0) {
        resetT = 1.4;
        scene.tweens.add({ targets: basket, y: GROUND_Y, angle: 120, duration: 500, ease: 'Bounce.easeOut' });
      }
      return;
    }
    scene.tweens.add({ targets: basket, scaleY: 0.8, scaleX: 1.1, duration: 70, yoyo: true });
    scene.tweens.add({ targets: d.img, y: iy + 20, scale: 0, alpha: 0, duration: 140, onComplete: () => d.img.destroy() });
    if (d.kind === 'heart') lives = Math.min(3, lives + 1);
    if (d.kind === 'star') magnet = 7;
    sparks.explode(d.kind === 'gem' ? 14 : 8, ix, iy);
  };

  const land = (d: Drop): void => {
    finish(d);
    if (d.kind === 'bomb') {
      smoke.explode(5, d.img.x, GROUND_Y - 20);
      boom.explode(14, d.img.x, GROUND_Y - 20);
      d.img.destroy();
      return;
    }
    scene.tweens.add({ targets: d.img, y: GROUND_Y - 4, alpha: 0, scale: 0.2, duration: 220, onComplete: () => d.img.destroy() });
  };

  /** A quiet restart after the third bomb: the rain clears and the hero stands up again. */
  const reset = (): void => {
    for (const d of drops) { finish(d); scene.tweens.add({ targets: d.img, alpha: 0, duration: 300, onComplete: () => d.img.destroy() }); }
    drops = [];
    lives = 3; magnet = 0; hurtT = 0; spawnCd = 0.8;
    basket.setAngle(0);
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    if (dt <= 0) return;
    hurtT = Math.max(0, hurtT - dt);
    magnet = Math.max(0, magnet - dt);
    if (resetT > 0) {
      resetT -= dt;
      hero.setTexture('cc-hero-hit');
      if (resetT <= 0) reset();
    } else {
      think -= dt;
      if (think <= 0) { think = 0.12 + Math.random() * 0.1; plan(); }
      const want = Phaser.Math.Clamp((tx - x) * 9, -RUN_SPEED, RUN_SPEED);
      vx += Phaser.Math.Clamp(want - vx, -6000 * dt, 6000 * dt);
      x = Phaser.Math.Clamp(x + vx * dt, 70, width - 70);
      hero.x = x;
      if (hurtT > 0) hero.setTexture('cc-hero-hit');
      else if (Math.abs(vx) > 30) {
        walkT += dt;
        hero.setTexture(Math.floor(walkT * 9) % 2 ? 'cc-hero-walk1' : 'cc-hero-walk2').setFlipX(vx < 0);
      } else hero.setTexture('cc-hero-front').setFlipX(false);
      basket.setPosition(x, by).setAngle(Phaser.Math.Clamp(vx / 120, -6, 6));
      spawnCd -= dt;
      if (spawnCd <= 0) { spawn(); spawnCd = PACE * Phaser.Math.Between(80, 120) / 100; }
    }
    magnetFx.setVisible(magnet > 0).setPosition(basket.x, by);
    if (magnet > 0) magnetFx.setAlpha(magnet < 1.5 ? (Math.floor(magnet * 8) % 2 ? 0.3 : 1) : 1);

    for (const d of drops) {
      d.t += dt;
      d.img.y += d.vy * dt;
      if (d.sway) d.img.x += Math.cos(d.t * 3) * d.sway * dt;
      if (magnet > 0 && d.kind !== 'bomb' && d.img.y < top + 10 && d.img.y > top - 520) {
        d.img.x += Phaser.Math.Clamp(basket.x - d.img.x, -1, 1) * Math.min(Math.abs(basket.x - d.img.x), 600 * dt);
      }
      d.img.x = Phaser.Math.Clamp(d.img.x, 30, width - 30);
      if (resetT <= 0 && d.img.y + 30 > top && d.img.y - 30 < top + 34 && Math.abs(d.img.x - basket.x) < BASKET_W / 2 + 6) catchIt(d);
      else if (d.img.y > GROUND_Y - 16) land(d);
    }
    drops = drops.filter((d) => !d.done);
  };

  // it opens mid-rain: items already on their way down at every height
  const open: Array<[number, number, Kind]> = [
    [140, 120, 'gold'], [560, 260, 'bomb'], [300, 420, 'gem'], [620, 560, 'silver'], [180, 700, 'bronze'], [460, 840, 'gold'],
  ];
  for (const [ox, oy, k] of open) spawn(ox, oy, k);
  plan();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
