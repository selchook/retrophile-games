import Phaser from 'phaser';
import { rng } from '@core';
import { W, COL, HOME_ROW, START, BAYS, rowY, colX, makeRoadTextures, drawField, Traffic, type Lane } from './road';
import { menuFrame, sidePanels } from './frame';
import { paintRoadside } from './sides';

// The menu's live backdrop, an arcade cabinet's attract mode: the real field and traffic (road.ts:
// the Play scene's grass, road, river, hedge and homes, and its lanes with their speeds, gaps and
// diving hippos) and a bot in the frog. The bot hops like a player: it looks a moment ahead down
// each lane, hops up when the next row is clear (a gap in the traffic, a log or a surfaced hippo
// that will still be under it), sidesteps or backs off when its own spot is about to be hit or its
// hippo is diving, walks along its log towards an empty home and jumps in when it is lined up. It
// sometimes misjudges a lane and gets splatted or falls in; five homes clear the level (the traffic
// speeds up), and after its third loss a fresh round starts at level 1 to 3. A chick visits empty
// homes as in play. It opens mid-level with homes already filled, never touches the score, the
// best, the platform or the sound, sits at depth -300 and up (under the menu theme's vignette at
// -50) and stops with the menu. Landscape frames the field as the Play scene does (frame.ts), with
// the roadside and the zebra crossings beside it.

const D = -300;
const HOP = 0.12;
const ON_LOG = (r: number): boolean => r >= 1 && r <= 5;
const ON_ROAD = (r: number): boolean => r >= 7 && r <= 11;

export function attractRoad(scene: Phaser.Scene): void {
  const frame = menuFrame(scene);
  if (frame.land) sidePanels(scene, 'rc-sides-menu', frame.screen, -400, paintRoadside(false)).setData('screen', true);
  makeRoadTextures(scene);
  if (!scene.textures.exists('rc-px')) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xffffff).fillRect(0, 0, 6, 6);
    g.generateTexture('rc-px', 6, 6);
    g.destroy();
  }
  const { water, homeImgs } = drawField(scene, D);
  const traffic = new Traffic(scene, D);
  const frog = scene.add.image(0, 0, 'frog').setScale(0.42).setDepth(D + 20);
  let chick: Phaser.GameObjects.Image | null = null;
  let chickBay = -1, chickT = 3;

  let level = 2, lives = 3, homes = [false, false, false, false, false];
  let fx = colX(5), fr = START, hopping = false, alive = false, think = 0.4, waited = 0, clock = 0;
  let running = true;

  const pixels = (x: number, y: number, tint: number[], n: number): void => {
    const em = scene.add.particles(x, y, 'rc-px', {
      speed: { min: 80, max: 280 }, angle: { min: 0, max: 360 }, scale: { start: 1, end: 0 },
      lifespan: { min: 250, max: 600 }, tint, emitting: false,
    }).setDepth(D + 30);
    em.explode(n);
    scene.time.delayedCall(800, () => { if (em.active) em.destroy(); });
  };

  const showHomes = (): void => homeImgs.forEach((h, i) => h.setVisible(homes[i]).setScale(0.4));

  const respawn = (): void => {
    if (!running) return;
    fx = colX(rng.pick([4, 5, 6])); fr = START; hopping = false; alive = true; waited = 0; clock = 0; think = 0.3;
    scene.tweens.killTweensOf(frog);
    frog.setPosition(fx, rowY(fr)).setAngle(0).setAlpha(1).setVisible(true).setScale(0);
    scene.tweens.add({ targets: frog, scale: 0.42, duration: 250, ease: 'Back.easeOut' });
  };

  /** A fresh round: level 1 to 3, a few homes already filled, the frog part way up. */
  const round = (first: boolean): void => {
    level = rng.int(1, 3); lives = 3;
    homes = [false, false, false, false, false];
    for (const i of rng.shuffle([0, 1, 2, 3, 4]).slice(0, rng.int(1, 3))) homes[i] = true;
    showHomes();
    traffic.setup(level, first);
    respawn();
    if (first) { fr = rng.pick([START, 6]); frog.setScale(0.42).setPosition(fx, rowY(fr)); }
  };

  // ------------------------------------------------------------ what the bot sees

  /** Whether a vehicle in `l` covers x within `t` seconds from now (sampled), with a margin. */
  const carNear = (l: Lane, x: number, t0: number, t1: number, margin = 22): boolean => {
    for (let t = t0; t <= t1 + 1e-6; t += 0.06) {
      for (const o of l.objs) if (Math.abs(o.x + l.speed * t - x) < o.w / 2 + 18 + margin) return true;
    }
    return false;
  };

  /** The platform that will carry a frog landing at x after `t` seconds and keep it a while. */
  const rideAt = (l: Lane, x: number, t: number): boolean => {
    for (const o of l.objs) {
      if (Math.abs(o.x + l.speed * t - x) > o.w / 2 - 12) continue;
      if (o.dive >= 0) {
        // no hippo that is diving now or within the next 1.4 s
        const d = (o.dive + t) % 6;
        if (o.under || d > 3.0) continue;
      }
      // not one about to carry the frog off the screen
      const edge = x + l.speed * 0.9;
      if (edge < 30 || edge > W - 30) continue;
      return true;
    }
    return false;
  };

  /** Is (row, x) a good place to be after a hop, and for a little while after? */
  const safe = (row: number, x: number): boolean => {
    if (row === HOME_ROW) return BAYS.some((c, i) => !homes[i] && Math.abs(colX(c) - x) < COL * 0.4);
    const l = traffic.lane(row);
    if (!l) return true;
    if (ON_ROAD(row)) return !carNear(l, x, HOP, HOP + 0.45);
    return rideAt(l, x, HOP);
  };

  /** Is the frog's own spot about to turn deadly? */
  const danger = (): boolean => {
    const l = traffic.lane(fr);
    if (!l) return false;
    if (ON_ROAD(fr)) return carNear(l, fx, 0, 0.35, 10);
    return !rideAt(l, fx, 0) && !rideAt(l, fx, 0.2);
  };

  // ------------------------------------------------------------ moving

  const hop = (dx: number, dy: number): void => {
    const nr = fr + dy;
    if (nr > START || nr < HOME_ROW) return;
    const nx = Phaser.Math.Clamp(fx + dx * COL, COL / 2, W - COL / 2);
    if (dx && Math.abs(nx - fx) < 2) return;
    hopping = true;
    const fromX = fx, fromY = rowY(fr);
    fr = nr;
    if (dx) frog.setFlipX(dx < 0);
    scene.tweens.addCounter({
      from: 0, to: 1, duration: HOP * 1000,
      onUpdate: (tw) => {
        if (!frog.active) return;
        const k = tw.getValue() ?? 0;
        fx = fromX + (nx - fromX) * k;
        frog.setPosition(fx, fromY + (rowY(nr) - fromY) * k).setScale(0.42 + Math.sin(k * Math.PI) * 0.12);
      },
      onComplete: () => {
        if (!running || !frog.active || !alive) return;
        fx = nx;
        frog.setScale(0.42);
        hopping = false;
        land();
      },
    });
  };

  const land = (): void => {
    if (fr === HOME_ROW) {
      const bay = BAYS.findIndex((c) => Math.abs(colX(c) - fx) < COL * 0.55);
      if (bay < 0 || homes[bay]) { die(false); return; }
      homes[bay] = true;
      const img = homeImgs[bay];
      img.setVisible(true).setScale(0);
      scene.tweens.add({ targets: img, scale: 0.4, duration: 300, ease: 'Back.easeOut' });
      frog.setVisible(false);
      pixels(colX(BAYS[bay]), rowY(HOME_ROW), [0x5dff7a, 0xffffff, 0xffd23f], 18);
      if (chickBay === bay && chick) { chick.destroy(); chick = null; chickBay = -1; }
      alive = false;
      if (homes.every(Boolean)) {
        // level clear: the homes empty, the traffic speeds up
        scene.time.delayedCall(1400, () => {
          if (!running) return;
          level = level >= 5 ? 2 : level + 1;
          homes = homes.map(() => false);
          showHomes();
          if (chick) { chick.destroy(); chick = null; chickBay = -1; }
          traffic.setup(level, false);
          respawn();
        });
      } else scene.time.delayedCall(350, respawn);
    }
  };

  const die = (water: boolean): void => {
    if (!alive) return;
    alive = false;
    lives--;
    const x = frog.x, y = frog.y;
    scene.tweens.killTweensOf(frog);
    if (water) {
      pixels(x, y, [0x5fb2ff, 0xffffff, 0x2a7fd4], 20);
      scene.tweens.add({ targets: frog, scale: 0, alpha: 0, angle: 180, duration: 400 });
    } else {
      pixels(x, y, [0x5dff7a, 0xec3013, 0xffffff], 20);
      frog.setScale(0.5, 0.18);
      scene.tweens.add({ targets: frog, alpha: 0, delay: 300, duration: 400 });
    }
    scene.time.delayedCall(900, () => {
      if (!running) return;
      if (lives <= 0) round(false); else respawn();
    });
  };

  /** One decision: up when it is safe, else get out of the way, else wait (or line up on a log). */
  const decide = (): void => {
    const up = fr - 1;
    const sloppy = rng.chance(0.02);
    const leftX = fx - COL, rightX = fx + COL;
    if (up === HOME_ROW) {
      // on the top log: in when lined up with an empty home, else walk towards the nearest one
      if (safe(HOME_ROW, fx)) { hop(0, -1); return; }
      const free = BAYS.filter((_, i) => !homes[i]).map(colX);
      const target = free.reduce((a, b) => (Math.abs(b - fx) < Math.abs(a - fx) ? b : a), free[0] ?? W / 2);
      const dx = Math.sign(target - fx);
      if (Math.abs(target - fx) > COL * 0.5 && safe(fr, fx + dx * COL)) { hop(dx, 0); return; }
      if (danger()) { if (safe(fr + 1, fx)) hop(0, 1); return; }
      return;
    }
    if (sloppy || safe(up, fx)) { hop(0, -1); return; }
    // the row ahead is closed: a sidestep that opens it, if this one is safe
    const sides = rng.shuffle([-1, 1]);
    if (waited > 0.8 || danger()) {
      for (const dx of sides) {
        const x = dx < 0 ? leftX : rightX;
        if (x < COL / 2 || x > W - COL / 2) continue;
        if (safe(fr, x) && (safe(up, x) || danger())) { hop(dx, 0); return; }
      }
    }
    if (danger()) {
      if (fr < START && safe(fr + 1, fx)) { hop(0, 1); return; }
      for (const dx of sides) if (safe(fr, fx + dx * COL)) { hop(dx, 0); return; }
    }
  };

  const update = (_t: number, delta: number): void => {
    if (!running) return;
    const dt = Math.min(0.05, delta / 1000);
    water.tilePositionX -= dt * 20;
    traffic.update(dt);

    // a chick visits an empty home now and then
    chickT -= dt;
    if (chickT <= 0) {
      if (chick) {
        const c = chick; chick = null; chickBay = -1;
        scene.tweens.add({ targets: c, scale: 0, duration: 200, onComplete: () => c.destroy() });
        chickT = rng.int(5, 9);
      } else {
        const free = homes.map((h, i) => (h ? -1 : i)).filter((i) => i >= 0);
        if (free.length > 1) {
          chickBay = rng.pick(free);
          chick = scene.add.image(colX(BAYS[chickBay]), rowY(HOME_ROW), 'chick').setScale(0).setDepth(D + 6);
          scene.tweens.add({ targets: chick, scale: 0.34, duration: 250, ease: 'Back.easeOut' });
        }
        chickT = rng.int(4, 6);
      }
    }

    if (!alive) return;
    clock += dt;
    if (clock > 40) { die(false); return; }
    // riding logs and hippos, as in play
    if (!hopping && ON_LOG(fr)) {
      const l = traffic.lane(fr)!;
      if (!l.objs.some((o) => !o.under && Math.abs(o.x - fx) < o.w / 2 + 4)) { die(true); return; }
      fx += l.speed * dt;
      frog.setPosition(fx, rowY(fr));
      if (fx < 10 || fx > W - 10) { die(true); return; }
    }
    if (!hopping && ON_ROAD(fr)) {
      const l = traffic.lane(fr)!;
      if (l.objs.some((o) => Math.abs(o.x - fx) < o.w / 2 + 18)) { die(false); return; }
    }
    if (hopping) return;
    // a thumb's reaction time between hops
    think -= dt;
    waited += dt;
    if (think > 0 && !danger()) return;
    const before = fr;
    decide();
    if (hopping) { waited = before !== fr ? 0 : waited; think = rng.int(4, 16) / 100; } else think = 0.08;
  };

  round(true);
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    running = false;
    scene.events.off(Phaser.Scenes.Events.UPDATE, update);
  });
}
