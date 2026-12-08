import Phaser from 'phaser';
import { rng } from '@core';
import { Stall, W, H, COUNTER, type Item } from './stall';

// The menu's live backdrop: an arcade cabinet's attract mode. The real stall (stall.ts, where the
// Play scene puts it) at a round 2-4 already under way: the three rows of ducks and targets move
// and spawn at that round's pace, with its bullseyes, metal sticks and pop-downs. A simple bot
// works the rifle: the crosshair glides to the best target in reach, leads it, fires, and reloads
// after its six shots; hits flip and drop as in play, misses leave a hole in the backdrop. Every
// 30 s the next round's pace takes over, and after round 6 it starts again at round 2. No sound,
// no score, no platform calls; everything sits below the menu's vignette (depth -50) and stops
// with the menu.

const D0 = -250;
const MAX_AMMO = 6;

export function galleryDemo(scene: Phaser.Scene): void {
  const stall = new Stall(scene, D0);
  const rifle = scene.add.image(W / 2, H + 130, 'rifle').setOrigin(0.5, 0.9).setDepth(D0 + 55).setScale(0.9);
  const cross = scene.add.image(W / 2, 360, 'crosshair_red_large').setDepth(D0 + 60).setScale(1.3);
  const dot = 'sg-demo-dot';
  if (!scene.textures.exists(dot)) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xffffff).fillCircle(8, 8, 8);
    g.generateTexture(dot, 16, 16);
    g.destroy();
  }

  let ammo = MAX_AMMO, reloading = 0, fireCd = 0, roundT = 0, quiet = false;
  let aim: Item | null = null, jitter = { x: 0, y: 0 };

  const pop = (x: number, y: number, tint: number[], n: number, speed: number): void => {
    if (quiet) return;
    const em = scene.add.particles(x, y, dot, {
      speed: { min: speed * 0.3, max: speed }, angle: { min: 0, max: 360 }, scale: { start: 0.55, end: 0 },
      alpha: { start: 1, end: 0 }, blendMode: Phaser.BlendModes.ADD, lifespan: { min: 250, max: 650 }, tint, emitting: false,
    }).setDepth(D0 + 70);
    em.explode(n);
    scene.time.delayedCall(900, () => em.destroy());
  };

  const fire = (): void => {
    ammo--;
    if (!quiet) {
      scene.tweens.add({ targets: rifle, y: rifle.y + 30, duration: 60, yoyo: true });
      scene.tweens.add({ targets: cross, scale: 1.7, duration: 60, yoyo: true });
    }
    const x = cross.x, y = cross.y;
    const it = stall.hitTest(x, y);
    if (it) {
      pop(x, y, it.kind.duck ? [0xffd23f, 0xffffff, 0x8b5a2b] : [0xec3013, 0xffffff], 18, 260);
      stall.knockDown(it, x, y);
    } else if (!quiet) {
      const hole = scene.add.image(x, y, 'shot_grey_large').setDepth(D0 + 36).setScale(0.6).setAlpha(0.8);
      scene.tweens.add({ targets: hole, alpha: 0, delay: 600, duration: 500, onComplete: () => hole.destroy() });
    }
    aim = null;
    if (ammo === 0) { reloading = 0.9 + 0.25; if (!quiet) scene.tweens.add({ targets: rifle, y: H + 220, duration: 200, yoyo: true, hold: 450 }); }
  };

  /** Where an item will be `t` s from now, and whether a shot there can hit it. */
  const ahead = (it: Item, t: number): { x: number; y: number } => {
    const mult = 1 + (Math.min(stall.round, 8) - 1) * 0.14;
    return { x: it.c.x + it.img.x + it.row.dir * it.row.speed * mult * it.extra * t, y: it.c.y + it.img.y };
  };

  /** The bot: pick the best target in reach (points, front rows, close to the crosshair) and lead it. */
  const bot = (dt: number): void => {
    fireCd -= dt;
    if (reloading > 0) {
      reloading -= dt;
      if (reloading <= 0) ammo = MAX_AMMO;
      return;
    }
    if (!aim || aim.hit || !aim.c.active) {
      let best = -Infinity;
      aim = null;
      for (const it of stall.items) {
        if (it.hit || it.c.y > it.row.top + 5) continue;
        const p = ahead(it, 0.4);
        if (p.x < 120 || p.x > W - 120) continue;
        const s = it.kind.pts + (it.kind.gold ? 40 : 0) + it.row.depth * 0.1 - Phaser.Math.Distance.Between(p.x, p.y, cross.x, cross.y) * 0.08;
        if (s > best) { best = s; aim = it; }
      }
      jitter = { x: rng.int(-14, 14), y: rng.int(-10, 10) };
    }
    if (!aim) return;
    const dist = Phaser.Math.Distance.Between(cross.x, cross.y, aim.c.x + aim.img.x, aim.c.y + aim.img.y);
    const p = ahead(aim, Math.min(0.6, dist / 1300));
    const tx = Phaser.Math.Clamp(p.x + jitter.x, 20, W - 20), ty = Phaser.Math.Clamp(p.y + jitter.y, 90, COUNTER - 10);
    const dx = tx - cross.x, dy = ty - cross.y, len = Math.hypot(dx, dy);
    const step = Math.min(len, 1300 * dt);
    if (len > 0.5) cross.setPosition(cross.x + (dx / len) * step, cross.y + (dy / len) * step);
    if (len < 10 && fireCd <= 0) { fire(); fireCd = rng.int(25, 45) / 100; }
  };

  const tick = (dt: number): void => {
    roundT += dt;
    if (roundT > 30) { roundT = 0; stall.round = stall.round >= 6 ? 2 : stall.round + 1; }
    bot(dt);
    rifle.x = Phaser.Math.Linear(rifle.x, cross.x * 0.6 + W * 0.2 + 160, Math.min(1, dt * 10));
    rifle.setAngle(Phaser.Math.RadToDeg(Math.atan2(cross.x - rifle.x, rifle.y - cross.y)) * 0.5);
    stall.step(dt);
  };

  // a round already under way: the rows full and moving, the rifle a few shots in
  stall.round = rng.int(2, 4);
  stall.prefill();
  quiet = true;
  for (let k = 0; k < 45; k++) tick(1 / 30);
  quiet = false;

  const update = (_t: number, delta: number): void => tick(Math.min(0.05, delta / 1000));
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
