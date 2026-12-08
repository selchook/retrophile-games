import Phaser from 'phaser';
import { rng } from '@core';
import { Reef, buildSea, targetFor, PLAYER_W, SEA_TOP, SEA_BOTTOM, START_SIZE, MAX_LIVES, TOP_LEVEL, type Fish } from './reef';

// The menu's live backdrop, an arcade cabinet's attract mode: the real reef (reef.ts: the Play
// scene's water, sand, coral, bubbles, fish, puffers, sharks and their warnings and red glows, with
// the Play scene's spawn rates, sizes and speeds) and a bot in the orange fish. The bot steers like a
// thumb on the stick: it swims for the nearest fish it can eat, leading it, and turns away from
// anything glowing red, a puffer about to puff and a shark's row. It grows, clears levels (the reef
// scatters and it shrinks back), and sometimes gets bitten; after its third bite, or past level 5,
// a fresh round starts at level 2-4. It opens mid-level with fish already about, never touches the
// score, the best, the platform or the sound, sits at depth -300 and up (under the menu theme's
// vignette at -50) and stops with the menu.

const D = -300;

export function attractReef(scene: Phaser.Scene): void {
  const { width, height } = scene.scale;
  const bubbles = buildSea(scene, D);
  let alive = true;
  const reef = new Reef(scene, { live: () => alive && player.active }, D);
  const player = scene.add.image(width * 0.42, height * 0.45, 'ff-player').setDepth(D + 20);

  let size = START_SIZE, target = targetFor(1), lives = MAX_LIVES;
  let vx = 0, vy = 0, ax = 0, ay = 0, invuln = 0, spawnCd = 0, sharkCd = 0, transition = false, waitT = 0;
  let aim: Fish | null = null, wander = { x: width / 2, y: height / 2 }, wanderT = 0;

  const applySize = (): void => { player.setScale(size / PLAYER_W); };

  /** A round under way: a level of 2-4, the fish part grown, the reef stocked. */
  const start = (lvl: number): void => {
    for (const f of reef.fish) { f.img.destroy(); f.glow?.destroy(); }
    reef.fish = [];
    reef.level = lvl;
    target = targetFor(lvl);
    size = START_SIZE + (target - START_SIZE) * rng.int(25, 55) / 100;
    lives = MAX_LIVES; invuln = 0; vx = 0; vy = 0; transition = false; waitT = 0; aim = null;
    spawnCd = 0.4; sharkCd = rng.int(25, 60) / 10;
    player.setPosition(width * rng.int(35, 65) / 100, height * rng.int(35, 60) / 100).setVisible(true).setAlpha(1).setAngle(0);
    applySize();
    for (let i = 0; i < 9; i++) {
      reef.spawnFish(size, i < 5, rng.int(60, width - 60));
      const f = reef.fish[reef.fish.length - 1];
      scene.tweens.killTweensOf(f.img);
      f.img.setAlpha(1);
      // keep the opening school off the bot
      if (Math.hypot(f.img.x - player.x, f.img.y - player.y) < 160) f.img.x = (f.img.x + width / 2) % width;
    }
    alive = true;
  };

  const eat = (f: Fish): void => {
    f.dead = true;
    const { x, y } = f.img;
    scene.tweens.killTweensOf(f.img);
    scene.tweens.add({ targets: f.img, x: player.x, y: player.y, scale: 0, duration: 120, onComplete: () => f.img.destroy() });
    const bone = scene.add.image(x, y, `ff-bone${rng.pick([90, 92, 94])}`).setScale(f.size / 50).setDepth(D + 12).setFlipX(f.vx < 0);
    scene.tweens.add({ targets: bone, y: y - 60, alpha: 0, angle: rng.int(-30, 30), duration: 900, onComplete: () => bone.destroy() });
    bubbles.explode(6, x, y);
    aim = null;
    size = Math.min(target, size + f.size * 0.11);
    applySize();
    scene.tweens.add({ targets: player, scaleY: player.scaleY * 1.25, duration: 70, yoyo: true });
    if (size >= target) levelClear();
  };

  const levelClear = (): void => {
    transition = true;
    bubbles.explode(16, player.x, player.y);
    reef.scatter(player.x);
    scene.time.delayedCall(1600, () => {
      if (!player.active || !alive) return;
      reef.level = reef.level >= 5 ? 2 : reef.level + 1;
      target = targetFor(reef.level);
      size = START_SIZE;
      scene.tweens.add({ targets: player, scale: START_SIZE / PLAYER_W, duration: 400, ease: 'Back.easeOut' });
      sharkCd = 4;
      transition = false;
      for (let i = 0; i < 4; i++) reef.spawnFish(size, true);
    });
  };

  const hurt = (f: Fish): void => {
    if (invuln > 0 || !alive) return;
    lives--;
    invuln = 2.2;
    scene.tweens.add({ targets: f.img, scaleX: f.img.scaleX * 1.15, scaleY: f.img.scaleY * 1.15, duration: 90, yoyo: true });
    const a = Phaser.Math.Angle.Between(f.img.x, f.img.y, player.x, player.y);
    vx = Math.cos(a) * 700; vy = Math.sin(a) * 700;
    bubbles.explode(10, player.x, player.y);
    if (lives > 0) return;
    // the third bite: a skeleton floats up, the reef clears and a new round starts
    alive = false;
    player.setVisible(false);
    const bone = scene.add.image(player.x, player.y, 'ff-bone90').setScale(size / 50).setDepth(D + 21);
    scene.tweens.add({ targets: bone, y: bone.y - 120, angle: 180, alpha: 0, duration: 1200, onComplete: () => bone.destroy() });
    reef.scatter(player.x);
    waitT = 2.2;
  };

  /** The bot's stick: towards food (leading it), away from anything bigger, off the walls. */
  const steer = (dt: number): void => {
    let fx = 0, fy = 0;
    const px = player.x, py = player.y;
    for (const f of reef.fish) {
      if (f.dead) continue;
      const big = f.kind === 'puffer' ? f.size * 1.7 : Reef.eff(f);
      if (big < size * 1.0) continue;
      const dx = px - f.img.x, dy = py - f.img.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      if (f.kind === 'shark') {
        // a shark: get out of its row, ahead of it more urgently than behind
        const ahead = Math.sign(dx) === Math.sign(f.vx);
        const range = ahead ? 520 : 200;
        if (Math.abs(dx) < range && Math.abs(dy) < f.size * 0.5 + 90) {
          const w = (1 - Math.abs(dx) / range) * 3;
          fy += (dy === 0 ? (py < height / 2 ? 1 : -1) : Math.sign(dy)) * w;
          fx += Math.sign(dx) * w * 0.3;
        }
        continue;
      }
      const range = 120 + big * 0.9;
      if (d < range) {
        const w = (1 - d / range) * 2.6;
        fx += (dx / d) * w; fy += (dy / d) * w;
      }
    }
    // food: keep the current meal unless it got away, else the closest one in the sea
    if (!aim || aim.dead || !aim.img.active || aim.img.x < 20 || aim.img.x > width - 20 || Reef.eff(aim) >= size * 0.9) {
      aim = null;
      let best = Infinity;
      for (const f of reef.fish) {
        if (f.dead || f.kind !== 'fish' || f.size >= size * 0.9 || f.img.x < 40 || f.img.x > width - 40) continue;
        const d = Math.hypot(f.img.x - px, f.img.y - py) - f.size * 0.5;
        if (d < best) { best = d; aim = f; }
      }
    }
    let sx = 0, sy = 0;
    if (aim && !transition) {
      const tx = aim.img.x + aim.vx * 0.25, ty = aim.img.y + aim.vy * 0.25;
      const d = Math.max(1, Math.hypot(tx - px, ty - py));
      sx = (tx - px) / d; sy = (ty - py) / d;
    } else {
      wanderT -= dt;
      if (wanderT <= 0) { wander = { x: rng.int(200, width - 200), y: rng.int(SEA_TOP + 120, SEA_BOTTOM - 80) }; wanderT = rng.int(15, 30) / 10; }
      const d = Math.max(1, Math.hypot(wander.x - px, wander.y - py));
      sx = ((wander.x - px) / d) * Math.min(1, d / 120); sy = ((wander.y - py) / d) * Math.min(1, d / 120);
    }
    // the walls push back
    if (px < 90) fx += (90 - px) / 60; else if (px > width - 90) fx -= (px - width + 90) / 60;
    if (py < SEA_TOP + 50) fy += 1; else if (py > SEA_BOTTOM - 30) fy -= 1;
    let gx = sx + fx * 1.6, gy = sy + fy * 1.6;
    const len = Math.hypot(gx, gy);
    if (len > 1) { gx /= len; gy /= len; }
    // a thumb's reaction: the stick follows the plan with a little lag
    ax += (gx - ax) * Math.min(1, dt * 7);
    ay += (gy - ay) * Math.min(1, dt * 7);
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    if (dt <= 0 || !player.active) return;
    if (waitT > 0) {
      waitT -= dt;
      reef.step(dt, { x: player.x, y: player.y, size }, true, () => undefined);
      if (waitT <= 0) start(rng.int(2, 4));
      return;
    }
    invuln = Math.max(0, invuln - dt);
    steer(dt);
    // the Play scene's swimming: eased towards the stick, slower when big, tilted with the climb
    const maxV = Math.max(260, 380 - (size - START_SIZE) * 0.6);
    vx += (ax * maxV - vx) * Math.min(1, 9 * dt);
    vy += (ay * maxV - vy) * Math.min(1, 9 * dt);
    const half = size / 2;
    player.x = Phaser.Math.Clamp(player.x + vx * dt, half, width - half);
    player.y = Phaser.Math.Clamp(player.y + vy * dt, SEA_TOP + half * 0.5, SEA_BOTTOM);
    if (Math.abs(vx) > 20) player.setFlipX(vx < 0);
    const tilt = Phaser.Math.Clamp(vy / maxV, -1, 1) * 20;
    player.setAngle(player.flipX ? -tilt : tilt);
    player.setAlpha(invuln > 0 ? (Math.floor(invuln * 10) % 2 ? 0.35 : 1) : 1);

    // the Play scene's spawning
    spawnCd -= dt;
    const maxFish = 8 + Math.min(reef.level, TOP_LEVEL);
    if (!transition && spawnCd <= 0) {
      const n = reef.counts(size);
      if (n.all < maxFish) reef.spawnFish(size, n.edible < 3);
      spawnCd = Math.max(0.45, 1.3 - Math.min(reef.level, TOP_LEVEL) * 0.08) * rng.int(70, 130) / 100;
    }
    if (reef.level >= 2 && !transition) {
      sharkCd -= dt;
      if (sharkCd <= 0) {
        reef.spawnShark({ x: player.x, y: player.y, size });
        sharkCd = Math.max(5, 15 - reef.level * 1.5) * rng.int(80, 120) / 100;
      }
    }
    reef.step(dt, { x: player.x, y: player.y, size }, transition, (f, eff, danger) => {
      if (eff < size * 0.92) eat(f);
      else if (danger) hurt(f);
    });
  };

  start(rng.int(2, 4));
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    alive = false;
    scene.events.off(Phaser.Scenes.Events.UPDATE, update);
  });
}
