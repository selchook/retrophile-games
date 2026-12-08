import Phaser from 'phaser';
import { rng } from '@core';
import { PALETTE, makeSymbols } from './symbols';
import { Wheel, CX, CY, RING_R, RING_T, HIT_R, RAINBOW, type Dot } from './wheel';
import { frameDemo } from './frame';
import { wheelSides } from './panels';

// The menu's live backdrop, an arcade cabinet's attract mode: a bot plays the real waves (wheel.ts
// plans them, flies the dots in and draws the ring, the dots, their guides and the turning rays
// where the Play scene puts them). It watches the dot that lands first and taps the ring round,
// one step at a time, until that dot's colour faces it; matched dots pop and the ring kicks. Now
// and then it turns the wrong way at the last moment, the ring shatters and a new run starts
// quietly. It never touches the score, the best, the platform or the sound. It opens a few waves
// in with dots already flying, sits at depth -110 and below, under the menu theme's vignette
// (-50), and stops with the menu. It keeps the 720 x 1280 field: full screen on a phone, framed in
// the middle of a landscape screen on a camera of its own, the night and its turning rays carried
// on at both sides (frame.ts).

const D = -120;

export function attractWheel(scene: Phaser.Scene): void {
  makeSymbols(scene);
  const frame = frameDemo(scene, D - 10, D + 12, '#15112a');
  const sides = frame.land ? wheelSides(scene, frame, D - 200) : null;
  let sparkCols = [0xffffff], sparkSpeed = 300;
  if (!scene.textures.exists('cw-dot')) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xffffff, 1).fillCircle(8, 8, 8);
    g.generateTexture('cw-dot', 16, 16);
    g.destroy();
  }
  const sparks = scene.add.particles(0, 0, 'cw-dot', {
    speed: { onEmit: () => sparkSpeed * (0.3 + Math.random() * 0.7) }, angle: { min: 0, max: 360 },
    scale: { start: 0.55, end: 0 }, alpha: { start: 1, end: 0 }, lifespan: { min: 250, max: 650 },
    blendMode: Phaser.BlendModes.ADD, emitting: false,
    tint: { onEmit: () => sparkCols[(Math.random() * sparkCols.length) | 0] },
  } as Phaser.Types.GameObjects.Particles.ParticleEmitterConfig).setDepth(D + 12);
  const fx = (x: number, y: number, cols: number[], n: number, speed: number): void => {
    sparkCols = cols; sparkSpeed = speed;
    sparks.explode(n, x, y);
  };
  const wheel = new Wheel(scene, D, fx);

  let state: 'play' | 'clear' | 'dead' = 'play', wait = 0, tap = 0, slipOn: Dot | null = null, judged: Dot | null = null;

  /** The rotation (in degrees, nearest the current one) at which dot `d` meets its colour. */
  const wantFor = (d: Dot): number => {
    const step = wheel.stepDeg;
    const k = wheel.cols.indexOf(d.col);
    let r = Math.round((d.ang - (k + 0.5) * step) / step) * step;
    while (r - wheel.rot > 180) r -= 360;
    while (wheel.rot - r > 180) r += 360;
    return r;
  };

  const arrive = (d: Dot): boolean => {
    const seg = wheel.segAt(d.ang);
    const a = Phaser.Math.DegToRad(d.ang);
    const hx = CX + Math.cos(a) * (RING_R + RING_T / 2), hy = CY + Math.sin(a) * (RING_R + RING_T / 2);
    if (d.col !== RAINBOW && d.col !== wheel.cols[seg]) {
      // the miss: the ring reels and fades, the dots vanish
      state = 'dead'; wait = 1.8;
      d.c.destroy();
      fx(hx, hy, [PALETTE[d.col], 0xffffff], 34, 520);
      fx(CX, CY, PALETTE.slice(0, wheel.segs), 40, 600);
      scene.tweens.add({ targets: wheel.ring, angle: wheel.ring.angle + 40, scale: 0.85, alpha: 0.4, duration: 600, ease: 'Cubic.easeOut' });
      for (const o of wheel.dots) scene.tweens.add({ targets: o.c, alpha: 0, scale: 0.3, duration: 400 });
      return false;
    }
    fx(hx, hy, d.col === RAINBOW ? PALETTE : [PALETTE[wheel.cols[seg]], 0xffffff], 16, 300);
    wheel.hit(d, seg, () => state !== 'dead');
    return true;
  };

  /** Seconds until a dot reaches the ring. */
  const eta = (d: Dot): number => (d.dist - HIT_R) / d.speed;

  /** The bot's thumb: a tap every ~0.1 s towards the rotation the next dot needs. */
  const think = (dt: number): void => {
    tap -= dt;
    if (tap > 0) return;
    const next = wheel.dots.filter((d) => d.col !== RAINBOW).sort((a, b) => eta(a) - eta(b))[0];
    if (!next) return;
    if (next !== judged) {
      judged = next;
      // one dot in forty is misjudged: the bot turns one step too far just before it lands
      slipOn = wheel.wave > 2 && rng.chance(0.025) ? next : null;
    }
    let want = wantFor(next);
    if (next === slipOn && eta(next) < 0.3) want += wheel.stepDeg;
    if (Math.abs(want - wheel.rot) < 1) return;
    wheel.rot += Math.sign(want - wheel.rot) * wheel.stepDeg;
    tap = Phaser.Math.FloatBetween(0.09, 0.14);
  };

  const step = (dt: number): void => {
    wheel.turn(dt);
    sides?.turn(wheel.clock, wheel.cols);
    if (state === 'dead') {
      wait -= dt;
      if (wait <= 0) reset();
      return;
    }
    if (state === 'clear') {
      wait -= dt;
      if (wait <= 0) {
        // past wave 9 the run starts over (the ring has all six colours by then)
        if (wheel.wave >= 9) { reset(); return; }
        wheel.planWave();
        state = 'play';
      }
    }
    think(dt);
    wheel.flow(dt, state === 'play', arrive);
    if (state === 'play' && !wheel.plan.length && !wheel.dots.length) { state = 'clear'; wait = 1.3; }
  };

  const reset = (): void => {
    wheel.clearDots();
    scene.tweens.killTweensOf(wheel.ring);
    wheel.ring.setScale(1).setAlpha(1);
    // a few waves in: five or six colours, faster dots, pairs and rainbows
    const w0 = rng.int(4, 7);
    wheel.wave = w0 - 1;
    wheel.segs = w0 >= 7 ? 6 : w0 >= 4 ? 5 : 4;
    wheel.buildRing(true);
    wheel.planWave();
    state = 'play'; judged = null; slipOn = null; tap = 0;
    // open with the wave already running: dots in flight on every side
    wheel.waveTime = Math.max(0, wheel.plan[0].arrive - wheel.travel);
    for (let i = 0; i < 70; i++) step(1 / 60);
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    if (dt > 0) step(dt);
  };

  reset();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, update);
    wheel.destroy();
  });
}
