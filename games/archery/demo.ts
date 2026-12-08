import Phaser from 'phaser';
import { rng, txt } from '@core';
import { GROUND, RING_COLORS } from './art';
import { Range, roundSetup, crossingY, ARROWS, MIN_ANGLE, type Landing, type RoundSetup } from './range';

// The menu's live backdrop, an arcade cabinet's attract mode: the real range (range.ts: the Play
// scene's scenery, target, archer, bow and arrow flight) with a bot at the bow. For each arrow it
// raises the bow, draws for about a second, reads the wind and the target's swing (the same flight
// integration as the arrow) and lets go with a steady but human hand: most arrows land in the
// gold and red, a few stray, now and then one misses. Five arrows a round, then the next target
// pops up farther and smaller; after round 9 it starts over at round 5 (from there the target stands clear of the logo). It opens with a moving
// round under way, arrows already in the face and the bow half drawn. No sound, score, best or
// platform calls; everything sits in one layer far below the menu's vignette (depth -50) and stops
// with the menu. The layer is the Play scene's range lifted 200 px, so the archer and the target
// stand clear of the how-to card along the bottom of the menu (the grass runs on below).

const BASE = -200;
const LIFT = 200;
const DRAW_S = 1.05;     // raising and drawing the bow
const WAIT_S = 0.8;      // after a landing

export function archeryDemo(scene: Phaser.Scene): void {
  const layer = scene.add.container(0, -LIFT).setDepth(-100);
  const R = new Range(scene, BASE, layer);
  // the grass below the turf strip, down to the lifted range's new bottom edge
  layer.add(scene.add.rectangle(0, GROUND + 98, 1280, LIFT + 30, 0x3f9a37).setOrigin(0).setDepth(BASE - 5.5));
  layer.sort('depth');
  let round = 0, arrows = ARROWS, windBase = 0;
  let phase: 'draw' | 'flight' | 'wait' = 'draw', timer = 0;
  let aimAngle = 0, estPower = 0.6;

  /** The power that puts the arrow through `y` at the target's x with the bow at `angle`. */
  const solve = (angle: number, y: number): { power: number; t: number } => {
    let lo = 0.05, hi = 1, t = 0.6;
    for (let i = 0; i < 16; i++) {
      const mid = (lo + hi) / 2;
      const c = crossingY(R.gx, R.gy, angle, mid, R.wind, R.tx);
      if (!c || c.y > y) lo = mid; else { hi = mid; t = c.t; }
    }
    return { power: (lo + hi) / 2, t };
  };
  /** Where the face's middle will be `t` s from now. */
  const tyAt = (t: number): number => (R.amp ? R.tyBase + Math.sin(R.tt + R.tspeed * t) * R.amp : R.tyBase);

  const startRound = (setup: RoundSetup, pop: boolean): void => {
    arrows = ARROWS;
    windBase = setup.windBase;
    R.setTarget(setup, pop);
  };

  const nextArrow = (): void => {
    if (arrows <= 0) {
      round = round >= 9 ? 5 : round + 1;
      startRound(roundSetup(round), true);
      timer = -0.6;   // a breath while the new target pops up
    } else timer = 0;
    R.wind = round === 1 ? 0 : windBase * rng.int(80, 120) / 100;
    // a higher bow for a farther target, a few degrees of the archer's own taste
    aimAngle = Math.max(MIN_ANGLE, Phaser.Math.DegToRad(-6 - (R.tx - 600) / 55 - rng.int(0, 5)));
    estPower = solve(aimAngle, R.tyBase).power;
    R.power = 0;
    phase = 'draw';
  };

  const release = (): void => {
    // the swing over the flight: two passes so the flight time matches the height aimed at
    let s = solve(R.angle, tyAt(0.7));
    s = solve(R.angle, tyAt(s.t));
    // a steady but human hand
    const sway = rng.chance(0.12) ? 0.03 : 0.009;
    R.shoot(Phaser.Math.Clamp(s.power + (Math.random() * 2 - 1) * sway, 0.05, 1));
    arrows--;
    phase = 'flight';
  };

  const landed = (l: Landing): void => {
    phase = 'wait'; timer = 0;
    if (l.kind === 'target') {
      R.chips(l.x, l.y, [0xc9a26b, 0xffffff, RING_COLORS[l.pts - 1]], 14, 220);
      const rc = RING_COLORS[l.pts - 1];
      const col = '#' + (rc === 0x262626 ? 0xaaaaaa : rc).toString(16).padStart(6, '0');
      const p = txt(scene, l.x, l.y - 50, l.X ? 'X' : String(l.pts), { title: true, size: l.pts >= 9 ? 40 : 30, color: col, strokeThickness: 6 }).setDepth(BASE + 40);
      layer.add(p);
      scene.tweens.add({ targets: p, y: p.y - 60, alpha: 0, duration: 800, ease: 'Cubic.easeOut', onComplete: () => p.destroy() });
      if (l.pts === 10) R.chips(l.x, l.y, [0xffd23f, 0xffffff, 0xff4fa3], 30, 380);
    } else if (l.kind === 'ground') R.chips(l.x, GROUND, [0x6b4a2b, 0x58b947], 12, 200);
  };

  // open mid-run: a swinging target, two arrows already in it, the bow coming up
  round = rng.int(5, 7);
  startRound(roundSetup(round), false);
  R.tt = Math.random() * Math.PI * 2;
  R.plant(-R.tr * 0.18, 0.12);
  R.plant(R.tr * 0.42, 0.2);
  arrows = 3;
  nextArrow();
  R.angle = aimAngle * 0.7;
  timer = DRAW_S * 0.45;

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    R.update(dt);
    timer += dt;
    if (phase === 'draw' && timer > 0) {
      // the bow comes up to the angle, then the string comes back
      R.angle += (aimAngle - R.angle) * Math.min(1, dt * 6);
      const k = Math.min(1, timer / DRAW_S);
      R.power = estPower * Phaser.Math.Easing.Sine.Out(Math.max(0, (k - 0.25) / 0.75));
      if (k >= 1) release();
    } else if (phase === 'flight') {
      const l = R.fly(dt);
      if (l) landed(l);
    } else if (phase === 'wait' && timer > WAIT_S) nextArrow();
    const aiming = phase === 'draw';
    R.drawBow(dt, aiming, aiming && R.power > 0);
    R.drawPreview(aiming, Math.max(0.22, 0.5 - round * 0.04));
    R.drawTrail();
  };

  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
