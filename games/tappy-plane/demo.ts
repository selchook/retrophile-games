import Phaser from 'phaser';
import { ensurePixel } from '@core';
import { FW, FH, frameDemo, sidePanels } from './frame';
import {
  type Obstacle, BIOMES, ROCK_W, EDGE, FLAP_V, SPACING, PLANE_X, SKY, speedAt, makeSky, scrollSky, paintBiome, makePlane, makePuffs,
  spawnPair, movePair, hitsRock, planeBody, hitsBand, fall,
} from './world';

// The menu's live backdrop, an arcade cabinet's attract mode: a bot flies the real plane through the
// real rock pairs (world.ts: the Play scene's sky, strips, spires, stars, gravity, flap, speed ramp,
// gap sizes, moving gaps and collision). The bot flaps whenever the plane would sink below its aim
// in the next gap, so it threads most gaps and now and then clips a spire; then the plane tumbles,
// and a new flight starts quietly a little further along the course. It opens mid-flight with a pair
// already behind the plane, never touches the score, the best, the platform or the sound, sits at
// depth -200 and above it to -160 (under the menu theme's vignette at -50) and stops with the menu.
// The flight keeps the 720 x 1280 field: full screen on a phone, framed in the middle of a landscape
// screen on its own camera, with the dimmed sky drifting on both sides (frame.ts).

const D = -200;
const MAX_GAPS = 40;

export function attractFlight(scene: Phaser.Scene): void {
  const width = FW, height = FH;
  const frame = frameDemo(scene, D, D + 40, SKY);
  const side = frame.land ? sidePanels(scene, frame, D - 100, 0x9fbfd2) : [];
  const sky = makeSky(scene, D);
  const plane = makePlane(scene, width * PLANE_X, height * 0.5, D);
  const puffs = makePuffs(scene, D);
  const sparks = scene.add.particles(0, 0, ensurePixel(scene), {
    speed: { min: 60, max: 260 }, angle: { min: 0, max: 360 }, scale: { start: 2.2, end: 0 }, lifespan: { min: 250, max: 600 },
    emitting: false,
  }).setDepth(D + 40);

  let pairs: Obstacle[] = [];
  let stars: Phaser.GameObjects.Image[] = [];
  let gaps = 0, biome = 0, vy = 0, nextX = 0, clock = 0, puffCd = 0, waitT = 0, aim = 40;
  let dead = false;

  const clear = (): void => {
    for (const o of pairs) { o.top.destroy(); o.bot.destroy(); }
    for (const s of stars) { scene.tweens.killTweensOf(s); s.destroy(); }
    pairs = []; stars = [];
  };

  const spawn = (x: number): void => {
    const { o, star } = spawnPair(scene, x, gaps, biome, D);
    pairs.push(o);
    if (star) stars.push(star);
  };

  /** A new flight a few gaps into the course: a pair already behind the plane, the next one ahead. */
  const start = (): void => {
    clear();
    gaps = Phaser.Math.Between(4, 16);
    biome = Math.floor(gaps / 12) % BIOMES.length;
    paintBiome(sky, biome);
    spawn(plane.x - 170);
    pairs[0].passed = true;
    for (nextX = plane.x + 300; nextX <= width + 120; nextX += SPACING) spawn(nextX);
    scene.tweens.killTweensOf(plane);
    plane.clearTint().setAngle(0).setAlpha(1).play('prop');
    plane.y = Phaser.Math.Clamp(pairs[1].gapY, EDGE + 140, height - EDGE - 140);
    vy = FLAP_V;
    dead = false;
    aim = Phaser.Math.Between(30, 55);
  };

  const flap = (): void => {
    vy = FLAP_V;
    puffs.emitParticleAt(plane.x - 40, plane.y + 6, 3);
    scene.tweens.add({ targets: plane, scaleX: 1.12, scaleY: 0.9, duration: 70, yoyo: true });
  };

  const crash = (): void => {
    dead = true;
    sparks.setParticleTint(0xec3013); sparks.explode(18, plane.x, plane.y);
    sparks.setParticleTint(0xffd23f); sparks.explode(14, plane.x, plane.y);
    plane.anims.stop();
    plane.setTint(0x999999);
    scene.tweens.add({ targets: plane, y: height - EDGE - 20, angle: 90, duration: 600, ease: 'Quad.easeIn' });
    waitT = 1.5;
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    if (dt <= 0) return;
    clock += dt;
    if (dead) {
      waitT -= dt;
      if (waitT <= 0) {
        // the wreck fades, a new plane flies in
        waitT = 99;
        scene.tweens.add({
          targets: plane, alpha: 0, duration: 250,
          onComplete: () => { if (plane.active) start(); },
        });
      }
      return;
    }
    const sp = speedAt(gaps);
    const dx = sp * dt;
    scrollSky(sky, dx);
    for (const s of side) s.tilePositionX += dx * 0.15 / s.tileScaleX;

    // the bot: aim a little under the next gap's centre and flap whenever the plane would sink past it
    const next = pairs.find((o) => !o.passed && o.x + ROCK_W / 2 + 20 > plane.x);
    const target = next && next.x - plane.x < 560 ? next.gapY + aim : height * 0.5;
    if (plane.y + vy * 0.07 > target && vy > -150) flap();

    vy = fall(plane, vy, dt);
    puffCd -= dt;
    if (puffCd <= 0) { puffCd = 0.12; puffs.emitParticleAt(plane.x - 44, plane.y + 4, 1); }

    nextX -= dx;
    if (nextX <= width + 120) { spawn(nextX); nextX += SPACING; }
    const body = planeBody(plane);
    for (const o of pairs) {
      movePair(o, dx, clock, height);
      if (!o.passed && o.x < plane.x - ROCK_W / 2) {
        o.passed = true;
        gaps = gaps >= MAX_GAPS ? 8 : gaps + 1;
        // now and then the bot misjudges a gap and clips a spire
        aim = Math.random() < 0.07 ? Phaser.Math.RND.pick([-120, 150]) : Phaser.Math.Between(30, 55);
        if (gaps % 12 === 0) { biome = (biome + 1) % BIOMES.length; paintBiome(sky, biome); }
      }
      if (Math.abs(o.x - plane.x) < ROCK_W && hitsRock(o, body, height)) { crash(); return; }
    }
    pairs = pairs.filter((o) => {
      if (o.x > -ROCK_W) return true;
      o.top.destroy(); o.bot.destroy();
      return false;
    });
    stars = stars.filter((s) => {
      s.x -= dx;
      if (Phaser.Math.Distance.Between(s.x, s.y, plane.x, plane.y) < 55) {
        sparks.setParticleTint(0xffd23f); sparks.explode(14, s.x, s.y);
        scene.tweens.killTweensOf(s);
        s.destroy();
        return false;
      }
      if (s.x < -60) { scene.tweens.killTweensOf(s); s.destroy(); return false; }
      return true;
    });
    if (hitsBand(plane.y, height)) crash();
  };

  start();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
