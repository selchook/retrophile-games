import Phaser from 'phaser';
import {
  type Plat, Course, HILLS, GRAVITY, JUMP_V, SPRING_V, MOVE_SPEED, PLAT_W, FEET, skyColor, starAlpha, makeStarTexture, makeHills,
} from './course';
import { HERO_SCALE, HERO_ORIGIN_Y } from './hero';
import { FW, FH, frameDemo } from './frame';
import { skySides, paintSides } from './panels';

// The menu's live backdrop, an arcade cabinet's attract mode: a bot climbs the real course with the
// player's character (course.ts: the Play scene's platforms, springs, carrots, jetpacks, monsters,
// sky colours and hills, with its gravity, bounce, steering speed and landing rule). After every
// bounce it picks the best solid platform it can reach above it and steers for it, so it rides the
// springs, grabs carrots and now and then misses a step or meets a monster; then a new climb starts
// quietly at another altitude. The course scrolls in a container (the menu's camera stays still),
// the hero and its jetpack flame are placed on the screen each frame. It opens mid-climb, never
// touches the score, the best, the platform or the sound, sits at depth -240 to -180 (under the menu
// theme's vignette at -50) and stops with the menu. The climb keeps the 720 x 1280 field: full screen
// on a phone, framed in the middle of a landscape screen on its own camera, the same sky (deeper,
// with its stars and clouds) on both sides (frame.ts, panels.ts).

const D = -200;

export function attractClimb(scene: Phaser.Scene): void {
  const width = FW, height = FH;
  const frame = frameDemo(scene, D - 45, D + 25, '#7cc8ef');
  makeStarTexture(scene);
  const sides = frame.land ? skySides(scene, frame, D - 150) : null;
  const sky = scene.add.rectangle(0, 0, width, height, skyColor(0)).setOrigin(0).setDepth(D - 40);
  makeStarTexture(scene);
  const stars = scene.add.tileSprite(0, 0, width, height, 'sj-stars').setOrigin(0).setAlpha(0).setDepth(D - 30);
  const hills = makeHills(scene, D - 20);
  const hillY = hills.map((h) => h.y);
  const world = scene.add.container(0, 0).setDepth(D);
  const course = new Course(scene, D, world);
  const flames = scene.add.particles(0, 0, 'flame', {
    speedY: { min: 300, max: 500 }, speedX: { min: -40, max: 40 }, scale: { start: 0.6, end: 0 }, lifespan: 300, emitting: false,
  }).setDepth(D + 18);
  const jetpack = scene.add.image(0, 0, 'jetpack').setScale(0.4).setDepth(D + 19).setVisible(false);
  const hero = scene.add.image(0, 0, 'pc-jump').setOrigin(0.5, HERO_ORIGIN_Y).setScale(HERO_SCALE).setDepth(D + 20);
  const sparks = scene.add.particles(0, 0, 'piece', {
    speed: { min: 60, max: 220 }, angle: { min: 0, max: 360 }, scale: { start: 0.7, end: 0 }, lifespan: { min: 250, max: 550 }, emitting: false,
  }).setDepth(D + 21);

  let x = 0, y = 0, vx = 0, vy = 0, topY = 0, scroll = 0, jet = 0, waitT = 0;
  let dying = false, from = 0;
  let target: Plat | null = null;

  const alt = (): number => Math.max(0, Math.floor((course.startY - topY) / 10));

  /** The best solid platform within reach above the feet: high, but not too far sideways. */
  const pick = (reach: number): void => {
    const feet = y + FEET;
    let best: Plat | null = null, bestScore = -Infinity;
    for (const p of course.plats) {
      if (p.dead || p.kind === 'break' || !p.img.active) continue;
      const top = p.img.y - 24;
      if (top > feet - 30 || top < feet - reach * 0.82) continue;
      const score = (feet - top) - Math.abs(p.img.x - x) * 0.45 + (p.spring ? 120 : 0);
      if (score > bestScore) { bestScore = score; best = p; }
    }
    target = best;
  };

  /** A new climb at 100–1,700 m: the course built round the hero, who bounces off a solid platform. */
  const start = (): void => {
    course.clear();
    scroll = 0; world.y = 0; jet = 0; vx = 0; dying = false;
    course.startY = height - 140 + Phaser.Math.Between(100, 1700) * 10;
    course.lastPlatY = height + 60;
    course.generate(-500);
    const solid = course.plats.filter((p) => p.kind !== 'break' && p.img.y > height * 0.5 && p.img.y < height * 0.8);
    const base = solid[0] ?? course.addPlat(width / 2, height * 0.66, 'normal');
    x = base.img.x; y = base.img.y - 24 - FEET; vy = JUMP_V;
    topY = y;
    target = null;
    hero.setTexture('pc-jump').setAngle(0).setAlpha(1).setFlipX(false);
    jetpack.setVisible(false);
    from = alt();
    world.setAlpha(0);
    scene.tweens.add({ targets: world, alpha: 1, duration: 350 });
  };

  const bounce = (v: number): void => {
    vy = v;
    hero.setTexture('pc-jump');
    scene.tweens.add({ targets: hero, scaleX: HERO_SCALE * 1.16, scaleY: HERO_SCALE * 0.84, duration: 70, yoyo: true });
    pick(v === SPRING_V ? 820 : 300);
  };

  const die = (caught: boolean): void => {
    dying = true;
    hero.setTexture('pc-hit');
    if (caught) vy = -400;
    waitT = 1.3;
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    if (dt <= 0) return;
    if (dying) {
      waitT -= dt;
      if (waitT <= 0) {
        waitT = 99;
        scene.tweens.add({ targets: [world, hero], alpha: 0, duration: 250, onComplete: () => { if (hero.active) start(); } });
      }
    }

    // the bot steers for its platform (a moving one is tracked as it slides)
    let dir = 0;
    if (!dying && target && target.img.active && !target.dead) dir = Phaser.Math.Clamp((target.img.x - x) / 50, -1, 1);
    else if (!dying && vy > 0) pick(300);
    vx += (dir * MOVE_SPEED - vx) * Math.min(1, dt * 10);
    x += vx * dt;
    if (x < -30) x = width + 30;
    if (x > width + 30) x = -30;
    if (Math.abs(vx) > 40) hero.setFlipX(vx < 0);

    const prevFeet = y + FEET;
    if (jet > 0) {
      jet -= dt;
      vy = -1500;
      flames.emitParticleAt(x + (hero.flipX ? 14 : -14), y - scroll + 40, 2);
      if (jet <= 0) { vy = -700; pick(300); }
    } else vy = Math.min(1300, vy + GRAVITY * dt);
    y += vy * dt;
    const feet = y + FEET;
    if (!dying) {
      if (jet > 0) hero.setTexture('pc-jump');
      else if (vy > 150) hero.setTexture('pc-fall');
    }

    for (const p of course.plats) {
      if (p.dead) continue;
      course.movePlat(p, dt);
      if (dying || vy <= 0 || jet > 0) continue;
      const top = p.img.y - 24;
      if (prevFeet <= top + 4 && feet >= top && Math.abs(x - p.img.x) < PLAT_W / 2 + 22) {
        if (p.kind === 'break') {
          p.dead = true;
          sparks.emitParticleAt(p.img.x, p.img.y - scroll, 8);
          scene.tweens.add({
            targets: p.img, y: p.img.y + 300, angle: Phaser.Math.Between(-40, 40), alpha: 0, duration: 600,
            onComplete: () => p.img.destroy(),
          });
          continue;
        }
        y = top - FEET;
        if (p.spring && Math.abs(x - p.spring.x) < 46) {
          const sp = p.spring;
          sp.setTexture('spring-out');
          scene.time.delayedCall(250, () => { if (sp.active) sp.setTexture('spring'); });
          bounce(SPRING_V);
          scene.tweens.add({ targets: hero, angle: hero.flipX ? -360 : 360, duration: 700, onComplete: () => { if (hero.active) hero.setAngle(0); } });
        } else bounce(JUMP_V);
      }
    }

    for (const e of course.enemies) {
      if (e.dead) continue;
      course.flyEnemy(e, dt);
      if (dying) continue;
      const dx = x - e.img.x, dy = y - e.img.y;
      if (Math.abs(dx) < 50 && Math.abs(dy) < 60) {
        if (jet > 0 || (vy > 0 && dy < -15 && e.kind !== 'spikeball')) {
          e.dead = true;
          sparks.emitParticleAt(e.img.x, e.img.y - scroll, 10);
          scene.tweens.add({ targets: e.img, y: e.img.y + (jet > 0 ? -200 : 600), angle: 180, alpha: 0, duration: 700, onComplete: () => e.img.destroy() });
          if (jet <= 0) bounce(JUMP_V * 1.1);
        } else die(true);
      }
    }

    for (const it of course.items) {
      if (!it.img.active) continue;
      if (it.plat && it.plat.vx) it.img.x = it.plat.img.x;
      if (dying || Phaser.Math.Distance.Between(it.img.x, it.img.y, x, y) > 65) continue;
      if (it.kind === 'jet') jet = 2.6;
      sparks.emitParticleAt(it.img.x, it.img.y - scroll, 8);
      scene.tweens.killTweensOf(it.img);
      it.img.destroy();
    }

    // the view climbs with the hero, never back down
    if (!dying) scroll = Math.min(scroll, y - height * 0.45);
    world.y = -scroll;
    if (y < topY) topY = y;
    const a = alt();
    sky.fillColor = skyColor(a);
    stars.setAlpha(starAlpha(a));
    stars.tilePositionY = scroll * 0.05;
    if (sides) paintSides(sides, a, scroll);
    hills.forEach((h, i) => {
      h.y = hillY[i] - scroll * HILLS[i][1];
      h.setVisible(h.y - 1011 < height);
    });

    hero.setPosition(x, y - scroll);
    jetpack.setVisible(jet > 0).setPosition(x + (hero.flipX ? 16 : -16), y - scroll + 6).setFlipX(hero.flipX);

    course.generate(scroll - 500);
    course.cleanup(scroll + height + 200);
    if (!dying && y > scroll + height + 60) die(false);
    // after a long climb the sky would stay night-dark: a new climb starts lower down
    if (!dying && a - from > 900) { dying = true; waitT = 0.4; }
  };

  start();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
