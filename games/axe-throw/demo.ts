import Phaser from 'phaser';
import { isLandscape, rng } from '@core';
import { CX, CY, R, THROW_Y, AXE_SPEED, LAND_Y, FLIGHT_S, MIN_GAP, Log, forest, forestWings } from './field';
import { frameMenuField } from './frame';

// The menu's live backdrop, an arcade cabinet's attract mode: the real stage (field.ts: the Play
// scene's forest, the log or boss target in its spin pattern, the grey axes, the apples) with a
// bot at the throw. It watches the gap coming round to the bottom of the log, allowing for the
// axe's flight, throws when the landing spot is clear (an apple coming round is worth a throw)
// and now and then misjudges it: the axe clangs off and spins away. A cleared log bursts and the
// next stage pops in; after three clashes, or past stage 12, it starts over at a random stage.
// No sound, score, best or platform calls; everything sits below the menu's vignette (depth -50)
// and stops with the menu.

const D = -200;

export function axeDemo(scene: Phaser.Scene): void {
  // landscape: framed like the Play scene, the forest on either side (frame.ts)
  if (isLandscape()) { frameMenuField(scene, '#15201a'); forestWings(scene, D - 10); }
  forest(scene, D - 10);
  const log = new Log(scene, D);
  const hand = scene.add.image(CX, THROW_Y, 'axe').setDepth(D + 10);
  let stage = 1, toThrow = 0, thrown = 0, clashes = 0;
  let flying: Phaser.GameObjects.Image | null = null;
  let busy = true, wait = 0;

  const chips = (x: number, y: number, tint: number[], n: number, speed: number): void => {
    const em = scene.add.particles(x, y, 'debris1', {
      speed: { min: speed * 0.3, max: speed }, angle: { min: 0, max: 360 }, scale: { start: 0.35, end: 0 },
      rotate: { min: 0, max: 360 }, lifespan: { min: 250, max: 600 }, tint, emitting: false,
    }).setDepth(D + 20);
    em.explode(n);
    scene.time.delayedCall(800, () => em.destroy());
  };

  const startStage = (s: number, pop = true): void => {
    stage = s;
    toThrow = log.setup(stage);
    thrown = 0;
    hand.setPosition(CX, THROW_Y).setAlpha(1);
    busy = true;
    if (pop) {
      scene.tweens.add({ targets: log.c, scale: 1, duration: 420, ease: 'Back.easeOut', onComplete: () => { busy = false; wait = 0.4; } });
    } else { log.c.setScale(1); busy = false; }
  };

  const clearStage = (): void => {
    busy = true;
    scene.time.delayedCall(180, () => {
      chips(CX, CY, [0xd9a066, 0x8b5a2b, 0xffd23f], 24, 420);
      log.burst(D + 20);
      scene.time.delayedCall(950, () => {
        if (clashes >= 3 || stage >= 12) { clashes = 0; startStage(rng.int(3, 8)); } else startStage(stage + 1);
      });
    });
  };

  const land = (): void => {
    const axe = flying!;
    flying = null;
    const phi = log.bottomPhi();
    if (log.clashes(phi)) {
      clashes++;
      log.bounce(axe);
      busy = true;
      scene.time.delayedCall(450, () => {
        if (clashes >= 3) { clashes = 0; log.burst(D + 20); scene.time.delayedCall(950, () => startStage(rng.int(3, 8))); return; }
        if (thrown >= toThrow) { clearStage(); return; }
        busy = false; wait = 0.3;
        hand.setPosition(CX, THROW_Y + 80).setAlpha(1);
        scene.tweens.add({ targets: hand, y: THROW_Y, duration: 120 });
      });
      return;
    }
    axe.destroy();
    log.addStuck(phi, true);
    chips(CX, CY + R, log.boss ? [0xffffff, 0xec3013] : [0xd9a066, 0x8b5a2b, 0xffe0b0], 8, 260);
    scene.tweens.add({ targets: log.c, y: CY - 14, duration: 50, yoyo: true });
    for (const a of log.applesAt(phi)) {
      const p = log.slice(a, D + 20);
      chips(p.x, p.y, [0xd62828, 0xfff2b3, 0x4caf50], 10, 300);
    }
    if (thrown >= toThrow) clearStage();
    else {
      hand.setPosition(CX, THROW_Y + 60).setAlpha(1);
      scene.tweens.add({ targets: hand, y: THROW_Y, duration: 90 });
      wait = 0.15 + Math.random() * 0.5;
    }
  };

  /** The bot: throw when the spot the axe will reach is clear, or an apple is coming round to it. */
  const decide = (): boolean => {
    const phi = log.bottomPhi(log.c.rotation + log.speed * FLIGHT_S);
    const gap = Math.min(...log.stuck.map((s) => Math.abs(Phaser.Math.Angle.Wrap(s.phi - phi))), 9);
    // a sure margin, or (rarely) a misjudged one
    if (gap > MIN_GAP + 0.16) return log.applesAt(phi).length > 0 || rng.chance(0.08);
    return gap < MIN_GAP && rng.chance(0.004);
  };

  // open mid-run: a stage already turning with a few axes in it
  startStage(rng.int(4, 9), false);
  for (let i = 0; i < Math.min(3, toThrow - 2); i++) {
    let phi = 0;
    for (let k = 0; k < 20; k++) { phi = rng.int(0, 628) / 100; if (!log.clashes(phi) && log.stuck.every((s) => Math.abs(Phaser.Math.Angle.Wrap(s.phi - phi)) > 0.5)) break; }
    log.addStuck(phi, true);
    thrown++;
  }
  log.c.rotation = Math.random() * Math.PI * 2;

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    log.spin(dt, false);
    if (flying) {
      flying.y -= AXE_SPEED * dt;
      if (flying.y <= LAND_Y) { flying.y = LAND_Y; land(); }
    } else if (!busy && thrown < toThrow) {
      wait -= dt;
      if (wait <= 0 && decide()) {
        thrown++;
        flying = scene.add.image(CX, THROW_Y, 'axe').setDepth(D + 10);
        hand.setAlpha(0);
      }
    }
  };

  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
