import Phaser from 'phaser';
import { ensurePixel, isEasy, rng } from '@core';
import {
  Highway, LANE_X, LANES, ROAD_L, ROAD_R, PY, PW, PH, MAX_SPEED, STEER_V, STEER_FOLLOW, BOOST_SPEED, BRAKE_SPEED,
  TUNING, cruiseSpeed, type Thing,
} from './highway';
import { menuFrame, sidePanels } from './frame';
import { paintRoadside } from './sides';

// The menu's live backdrop, attract mode: a bot drives the real car down the real highway
// (highway.ts: the Play scene's road, traffic, spawn timing, signalled lane changes, coins, fuel
// cans, cones, barrels and oil). It steers as a player on the keys does: a steering input in -1..1
// turned into the same sideways speed (STEER_V, eased in by STEER_FOLLOW), the same cruising speed
// per level, the same boost and brake. Every moment it looks down each lane for the time until it
// would reach the next car or obstacle there (counting a car that is signalling into the lane),
// keeps to the lane with the most room, moves over one lane at a time when the side is clear,
// boosts on an open road and brakes when it is boxed in. Coins and fuel cans it drives through
// vanish with a sparkle; a crash knocks the other car away and the car blinks a while; after three
// crashes (or past level 9) the road clears and it starts again quietly at another level. It opens
// mid-run (traffic already on the road), never touches the score, the best, the platform or the
// sound, sits at depth -300 to -290 (under the menu theme's vignette at -50) and stops with the menu.
// Only the playfield is drawn: no fuel gauge or speed readout. Landscape (desktops, tablets): the
// road is framed in the middle of the screen as in play (frame.ts), with the roadside beside it.

const D = -300;
/**
 * The car's line on the screen: in portrait the Play scene's PY (960) would put it behind the
 * menu's how-to sign, so the demo drives 135 px lower, between that sign and the menu's bottom
 * row; the framed road of landscape shows it at PY. Every distance the bot and the hits measure is
 * from this line, as the Play scene's are from PY.
 */
let CY = PY + 135;

export function attractRoad(scene: Phaser.Scene): void {
  const frame = menuFrame(scene);
  CY = frame.land ? PY : PY + 135;
  if (frame.land) sidePanels(scene, 'tr-sides-menu', frame.screen, -400, paintRoadside(scene, frame.zoom, false)).setData('screen', true);
  const tu = isEasy() ? TUNING.easy : TUNING.normal;
  const road = new Highway(scene, D);
  const marksG = scene.add.graphics().setDepth(D + 0.5);
  const fxG = scene.add.graphics().setDepth(D + 6);
  const exhaust = scene.add.particles(0, 0, ensurePixel(scene), {
    speedY: { min: 120, max: 220 }, speedX: { min: -25, max: 25 }, scale: { start: 2, end: 5 }, alpha: { start: 0.4, end: 0 },
    lifespan: 380, frequency: 45, tint: 0xbbbbbb,
  }).setDepth(D + 4);
  const flame = scene.add.particles(0, 0, 'tr-puff', {
    speedY: { min: 260, max: 420 }, speedX: { min: -30, max: 30 }, scale: { start: 0.8, end: 0.1 }, alpha: { start: 0.9, end: 0 },
    lifespan: 220, frequency: 18, tint: [0xffd23f, 0xff7a1a, 0xff4a1a], blendMode: 'ADD', emitting: false,
  }).setDepth(D + 4);
  const sparks = scene.add.particles(0, 0, ensurePixel(scene), {
    speed: { min: 60, max: 320 }, angle: { min: 0, max: 360 }, scale: { start: 2.4, end: 0 }, lifespan: { min: 250, max: 600 }, emitting: false,
  }).setDepth(D + 8);
  const car = scene.add.image(360, CY, 'player').setDepth(D + 5);

  let px = 360, pvx = 0, speed = 0, level = 1, startLevel = 1, dist = 0, driveT = 0;
  let crashes = 0, invuln = 0, skid = 0, skidDir = 0, boosting = false, braking = false, boostHold = 0;
  let carT = 0, coinT = 0, fuelT = 0, obstT = 0, treeT = 0, thinkT = 0, target = 1, restartT = -1;
  const marks: { x: number; y: number; h: number; a: number }[] = [];
  const streaks: { x: number; y: number; len: number; a: number }[] = [];
  let clock = 0;

  const burst = (x: number, y: number, tints: number[], n: number): void => {
    tints.forEach((c) => { sparks.setParticleTint(c); sparks.explode(Math.ceil(n / tints.length), x, y); });
  };

  /** A fresh run: a clear road at a random level, then a few seconds of traffic driven in at once. */
  const start = (): void => {
    road.clear();
    marks.length = 0; streaks.length = 0;
    startLevel = Phaser.Math.Between(2, 5);
    level = startLevel; dist = 0; driveT = Phaser.Math.Between(10, 40);
    crashes = 0; invuln = 0; skid = 0; boosting = false; braking = false; boostHold = 0;
    target = Phaser.Math.Between(1, 2); px = LANE_X[target]; pvx = 0;
    speed = cruiseSpeed(level, tu, driveT);
    carT = 0.3; coinT = 1.5; fuelT = 6; obstT = 3; treeT = 0; thinkT = 0;
    car.setPosition(px, CY).setAngle(0).setAlpha(1).clearTint();
    for (let i = 0; i < 6; i++) road.spawnTree(Phaser.Math.Between(0, 1200));
    // drive the first stretch in fast-forward so the road is already busy, the player's lane clear
    for (let i = 0; i < 70; i++) { spawn(0.05); for (const o of road.things) road.move(o, 0.05, speed, fxG, false); }
    for (let i = road.things.length - 1; i >= 0; i--) {
      const o = road.things[i];
      if (o.kind !== 'tree' && Math.abs(o.x - px) < 90 && o.y > CY - 520) { o.img.destroy(); road.things.splice(i, 1); }
      else road.cull(i);
    }
  };

  const spawn = (dt: number): void => {
    const rate = speed / 500;
    carT -= dt * rate; coinT -= dt; fuelT -= dt; obstT -= dt; treeT -= dt * rate;
    if (carT <= 0) { carT = Math.max(tu.carGapMin, tu.carGap - (level - 1) * tu.carGapStep) * rng.int(80, 120) / 100; road.spawnCar(level, tu); }
    if (coinT <= 0) { coinT = rng.int(25, 40) / 10; road.spawnCoins(); }
    if (fuelT <= 0) { fuelT = rng.int(tu.fuelMin * 10, tu.fuelMax * 10) / 10 + level * tu.fuelPerLevel; road.spawnFuel(); }
    if (level >= tu.obstacleFrom && obstT <= 0) { obstT = Math.max(2, 6 - level * 0.4); road.spawnObstacle(level, tu); }
    if (treeT <= 0) { treeT = rng.int(4, 10) / 10; road.spawnTree(); }
  };

  const solid = (o: Thing): boolean => !o.hit && (o.kind === 'car' || o.kind === 'cone' || o.kind === 'barrel' || o.kind === 'oil');
  /** Whether thing `o` is (or is about to be) in lane `l`: a signalling car counts in both lanes. */
  const inLane = (o: Thing, l: number): boolean => {
    const half = (PW + o.w) / 2 + 8;
    if (Math.abs(o.x - LANE_X[l]) < half) return true;
    return o.kind === 'car' && o.changeT >= 0 && o.changeT < 1.5 && Math.abs(o.toX - LANE_X[l]) < half;
  };
  /** Seconds until the car would reach the next obstacle in lane `l` (5 = open road), plus a little for coins and fuel ahead. */
  const room = (l: number): number => {
    let ttc = 5, bonus = 0;
    for (const o of road.things) {
      if (o.kind === 'tree' || o.hit || !inLane(o, l)) continue;
      const gap = (CY - PH / 2) - (o.y + o.h / 2);
      if (o.kind === 'coin' || o.kind === 'fuel') { if (gap > 0 && gap < 700) bonus = 0.35; continue; }
      if (!solid(o) || gap < -PH - o.h) continue;
      const t = gap <= 0 ? 0 : gap / Math.max(1, speed - o.speed);
      ttc = Math.min(ttc, t);
    }
    return ttc + bonus;
  };
  /** Whether the side of lane `l` beside the car is clear enough to move into. */
  const sideClear = (l: number): boolean => !road.things.some((o) => solid(o) && o.kind !== 'oil' && inLane(o, l) && Math.abs(o.y - CY) < (PH + o.h) / 2 + 40);

  const think = (): void => {
    const cur = Phaser.Math.Clamp(Math.round((px - LANE_X[0]) / 120), 0, LANES - 1);
    const here = room(target);
    let best = target, bestScore = here + 0.5;
    for (const l of [cur - 1, cur, cur + 1]) {
      if (l < 0 || l >= LANES || l === target) continue;
      if (l !== cur && !sideClear(l)) continue;
      const s = room(l) - Math.abs(l - cur) * 0.15;
      if (s > bestScore) { best = l; bestScore = s; }
    }
    target = best;
    const ahead = room(target);
    braking = ahead < 0.75 && speed > 420;
    if (boostHold <= 0 && !braking && ahead >= 4.5 && Math.random() < 0.25) boostHold = Phaser.Math.FloatBetween(1, 2.5);
    boosting = !braking && boostHold > 0 && ahead > 2.5;
  };

  const crash = (o: Thing): void => {
    o.hit = true;
    crashes++;
    invuln = 2.2;
    speed = Math.max(380, speed * 0.55);
    const dir = o.x < px ? -1 : 1;
    burst((px + o.x) / 2, (CY + o.y) / 2, [0xffd23f, 0xec3013, 0x555555, 0xffffff], 40);
    const img = o.img;
    scene.tweens.add({ targets: img, angle: dir * rng.int(120, 260), x: o.x + dir * 160, alpha: 0, duration: 700, ease: 'Cubic.easeOut' });
    scene.tweens.killTweensOf(car);
    scene.tweens.add({ targets: car, angle: { from: -dir * 30, to: 0 }, duration: 500, ease: 'Back.easeOut' });
    pvx = -dir * 260;
    if (crashes >= 3) restartT = 1.4;
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    clock += dt;
    invuln = Math.max(0, invuln - dt);
    boostHold -= dt;
    if (restartT > 0) {
      restartT -= dt;
      speed = Math.max(0, speed - 500 * dt);
      car.setAlpha(Math.max(0, restartT / 1.4));
      if (restartT <= 0) { restartT = -1; scene.tweens.killTweensOf(car); start(); }
    } else {
      thinkT -= dt;
      if (thinkT <= 0) { thinkT = 0.12; think(); }
      driveT += dt;
      const cruise = cruiseSpeed(level, tu, driveT);
      const want = braking ? Math.max(300, cruise * BRAKE_SPEED) : boosting ? Math.min(MAX_SPEED * BOOST_SPEED, cruise * BOOST_SPEED) : cruise;
      speed += Phaser.Math.Clamp(want - speed, (braking ? -720 : -400) * dt, (boosting ? 320 : 160) * dt);
      spawn(dt);
    }
    flame.emitting = boosting && restartT < 0;

    // the same steering as the player's: an input in -1..1, eased into the sideways speed
    let steer = Phaser.Math.Clamp((LANE_X[target] - px) / 50, -1, 1);
    if (restartT > 0) steer = 0;
    if (skid > 0) { skid -= dt; steer = skidDir; }
    pvx += (steer * STEER_V - pvx) * Math.min(1, dt * STEER_FOLLOW);
    px = Phaser.Math.Clamp(px + pvx * dt, ROAD_L + 34, ROAD_R - 34);
    if (px <= ROAD_L + 34 || px >= ROAD_R - 34) pvx *= 0.5;
    car.x = px;
    if (skid <= 0) car.angle += (pvx * 0.02 - car.angle) * Math.min(1, dt * 14);
    else car.angle += skidDir * 600 * dt;
    if (restartT < 0) car.setAlpha(invuln > 0 ? (Math.floor(invuln * 12) % 2 ? 0.35 : 1) : 1);
    exhaust.setPosition(px, CY + 62);
    flame.setPosition(px, CY + 58);

    const scroll = speed * dt;
    road.scroll(scroll);
    dist += (speed * 0.2 * dt) / 3.6;
    level = startLevel + Math.floor(dist / 900);
    if (level > 9 && restartT < 0) restartT = 1.4;

    // tyre marks on braking, swerves and oil, as in play
    if (restartT < 0 && (skid > 0 || (braking && speed > 420) || (Math.abs(pvx) > STEER_V * 0.8 && speed > 700))) {
      const a = skid > 0 ? 0.5 : braking ? 0.4 : 0.22;
      for (const side of [-1, 1]) marks.push({ x: px + side * 20, y: CY + 40, h: scroll + 2, a });
    }
    marksG.clear();
    for (let i = marks.length - 1; i >= 0; i--) {
      const m = marks[i];
      m.y += scroll;
      if (m.y > 1320) { marks.splice(i, 1); continue; }
      marksG.fillStyle(0x15161a, m.a).fillRect(m.x - 4, m.y, 8, m.h);
    }

    fxG.clear();
    const blink = Math.floor(clock * 6) % 2 === 0;
    for (let i = road.things.length - 1; i >= 0; i--) {
      const o = road.things[i];
      road.move(o, dt, speed, fxG, blink);
      const dx = Math.abs(o.x - px), dy = Math.abs(o.y - CY);
      if (!o.hit && o.kind !== 'tree' && restartT < 0) {
        if ((o.kind === 'coin' && dx < 50 && dy < 70) || (o.kind === 'fuel' && dx < 60 && dy < 80)) {
          o.hit = true;
          burst(o.x, o.y, o.kind === 'coin' ? [0xffd23f, 0xffffff] : [0x5dff7a, 0xffffff], o.kind === 'coin' ? 10 : 16);
          scene.tweens.killTweensOf(o.img);
          scene.tweens.add({ targets: o.img, y: o.y - 60, alpha: 0, scale: 0.6, duration: 250 });
        } else if (o.kind === 'oil' && dx < 60 && dy < 70 && skid <= 0) {
          o.hit = true;
          skid = 0.6; skidDir = px < 360 ? 1 : -1;
        } else if ((o.kind === 'car' || o.kind === 'cone' || o.kind === 'barrel') && dx < (PW + o.w) / 2 && dy < (PH + o.h) / 2 && invuln <= 0) {
          if (o.kind === 'car') crash(o);
          else {
            o.hit = true;
            speed *= 0.75;
            burst(o.x, o.y, [0xff8c00, 0xffffff], 14);
            scene.tweens.add({ targets: o.img, x: o.x + rng.int(-120, 120), y: o.y - 200, angle: 360, alpha: 0, duration: 500 });
            o.speed = speed;
          }
        }
      }
      road.cull(i);
    }

    // boost: streaks of wind rush past
    if ((boosting || speed > 950) && Math.random() < (boosting ? 0.8 : 0.3)) streaks.push({ x: rng.int(20, 700), y: -80, len: rng.int(80, 200), a: rng.int(25, 55) / 100 });
    for (let i = streaks.length - 1; i >= 0; i--) {
      const s = streaks[i];
      s.y += (speed * 1.6 + 600) * dt;
      s.a -= dt * 0.9;
      if (s.y > 1300 || s.a <= 0) { streaks.splice(i, 1); continue; }
      fxG.fillStyle(0xffffff, s.a).fillRect(s.x - 1.5, s.y, 3, s.len);
    }
    if (braking && restartT < 0) {
      const r = Phaser.Math.DegToRad(car.angle);
      for (const side of [-1, 1]) {
        const lx = side * 17, ly = 52;
        const x = px + lx * Math.cos(r) - ly * Math.sin(r), y = CY + lx * Math.sin(r) + ly * Math.cos(r);
        fxG.fillStyle(0xff2a2a, 0.35).fillCircle(x, y, 14);
        fxG.fillStyle(0xff5050, 1).fillRect(x - 7, y - 3, 14, 6);
      }
    }
  };

  start();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
