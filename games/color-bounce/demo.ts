import Phaser from 'phaser';
import { rng, ensurePixel } from '@core';
import { PALETTE, makeSymbols } from './symbols';
import { Tower, Sky, drawBall, coloursFor, flightFor, BALL_R, ARC, type Bar } from './tower';
import { frameDemo } from './frame';
import { duskSides } from './panels';

// The menu's live backdrop, an arcade cabinet's attract mode: a bot climbs the real tower (the
// Play scene's bars, ball, trail and sky from tower.ts, at the Play scene's place on screen). It
// reads the colour under the landing marker, predicts where a strip or a swinging split will be
// when it lands, and steps the ball's colour like a player would. Now and then it misreads and the
// ball shatters; the tower then starts again quietly. It never touches the score, the best, the
// platform or the sound. It opens high up the tower (split and sliding bars already in play), sits
// at depth -95 and below, under the menu theme's vignette (-50), and stops with the menu.
// It keeps the 720 x 1280 field: full screen on a phone, framed in the middle of a landscape screen
// on a camera of its own, with the dusk sky going on at both sides (frame.ts).

const D = -100;
const FOLLOW = 820;          // the ball's height on screen while the view follows it (as in play)

export function attractTower(scene: Phaser.Scene): void {
  makeSymbols(scene);
  if (!scene.textures.exists('cb-dot')) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xffffff, 1).fillCircle(8, 8, 8);
    g.generateTexture('cb-dot', 16, 16);
    g.destroy();
  }
  const sky = new Sky(scene, D - 12);
  const frame = frameDemo(scene, D - 12, D + 5, '#1a1230');
  const sides = frame.land ? duskSides(scene, frame, D - 200) : null;
  const drawSky = (y: number): void => { sky.draw(y); sides?.draw(y); };
  let tower = new Tower(scene, D - 6);
  const ballG = scene.add.graphics();
  const ballSym = scene.add.image(0, 0, 'sym-0').setScale(0.5);
  const ball = scene.add.container(0, 0, [ballG, ballSym]).setDepth(D + 4);
  const trail = scene.add.particles(0, 0, ensurePixel(scene), {
    follow: ball, lifespan: 300, frequency: 20, speed: { min: 0, max: 20 },
    scale: { start: 4, end: 0 }, alpha: { start: 0.55, end: 0 }, tint: PALETTE[0],
  }).setDepth(D + 3);
  let sparkCols = [0xffffff], sparkSpeed = 260;
  const sparks = scene.add.particles(0, 0, 'cb-dot', {
    speed: { onEmit: () => sparkSpeed * (0.3 + Math.random() * 0.7) }, angle: { min: 0, max: 360 },
    scale: { start: 0.55, end: 0 }, alpha: { start: 1, end: 0 }, lifespan: { min: 250, max: 650 },
    blendMode: Phaser.BlendModes.ADD, emitting: false,
    tint: { onEmit: () => sparkCols[(Math.random() * sparkCols.length) | 0] },
  } as Phaser.Types.GameObjects.Particles.ParticleEmitterConfig).setDepth(D + 5);
  const spark = (x: number, y: number, cols: number[], n: number, speed: number): void => {
    sparkCols = cols; sparkSpeed = speed;
    sparks.explode(n, x, y);
  };

  let colour = 0, k = 3, scroll = 0, u = 0, flight = 0.9, dead = 0, jumps = 0;
  let from = { x: 0, y: 0 };
  let target = 0, nextPress = 0, slip = false;
  const bars = (): Bar[] => tower.bars;

  const paint = (): void => {
    drawBall(ballG, ballSym, colour);
    trail.particleTint = PALETTE[colour];
  };

  /** The colour the bot wants for the coming landing (or, on a slip, a wrong one). */
  const plan = (): void => {
    const to = bars()[tower.cur + 1];
    const left = Math.max(0, (1 - u) * flight);
    const right: number[] = [];
    for (let c = 0; c < k; c++) if (tower.landColour(to, to.lx, c, left) === c) right.push(c);
    target = right.length ? (right.includes(target) && !slip ? target : right[0]) : colour;
    if (slip) {
      const wrong = [...Array(k).keys()].filter((c) => !right.includes(c));
      if (wrong.length) target = wrong[0];
    }
  };

  const launch = (): void => {
    const b = bars()[tower.cur];
    from = { x: b.lx, y: b.y - BALL_R };
    u = 0;
    flight = flightFor(tower.cur);
    const next = bars()[tower.cur + 1];
    if (next.kind === 'fade') {
      const vanish = flight * (rng.chance(0.5) ? Phaser.Math.FloatBetween(0.45, 0.7) : Phaser.Math.FloatBetween(1.45, 1.9));
      next.capRate = next.w / vanish;
    }
    // a player reads the bar a moment after take-off; one jump in twenty-five goes wrong
    slip = jumps > 6 && rng.chance(0.04);
    nextPress = flight * Phaser.Math.FloatBetween(0.12, 0.4);
    plan();
    jumps++;
  };

  /** A fresh tower, opened high up: the ball stands on floor `start`, ready to jump. */
  const reset = (): void => {
    tower.destroy();
    tower = new Tower(scene, D - 6);
    const start = rng.int(9, 28);
    tower.addBar('pad', false);
    while (bars().length < start + 9) tower.addBar(undefined, false);
    for (let i = 0; i <= start; i++) bars()[i].done = true;
    tower.cur = start;
    k = Math.max(coloursFor(start), ...bars()[start + 1].cols.map((c) => c + 1));
    const b = bars()[start];
    colour = b.cols[0] >= 0 ? b.cols[0] : 0;
    ball.setPosition(b.lx, b.y - BALL_R).setVisible(true).setScale(1);
    scroll = b.y - BALL_R - FOLLOW;
    tower.oy = scroll;
    paint();
    trail.start();
    dead = 0; jumps = 0;
    tower.recycle(scroll);
    launch();
  };

  const die = (b: Bar, x: number, y: number): void => {
    dead = 1.5;
    ball.setVisible(false);
    trail.stop();
    spark(x, y - scroll, PALETTE.slice(0, k), 40, 520);
    spark(x, y - scroll, [PALETTE[colour]], 24, 300);
    scene.tweens.add({ targets: [b.g, ...b.syms], alpha: 0.2, duration: 300, yoyo: true, repeat: 2 });
  };

  const land = (b: Bar, x: number, y: number): void => {
    if (tower.landColour(b, x, colour) !== colour) { die(b, x, y); return; }
    b.done = true;
    tower.cur = b.idx;
    spark(x, b.y - scroll, [PALETTE[colour], 0xffffff], 16, 240);
    scene.tweens.add({ targets: ball, scaleX: 1.35, scaleY: 0.7, duration: 70, yoyo: true });
    const yb = b.y;
    scene.tweens.add({ targets: b, y: yb + 10, duration: 70, yoyo: true, onUpdate: () => tower.drawBar(b) });
    const want = bars()[b.idx + 1]?.cols.reduce((m, c) => Math.max(m, c + 1), k) ?? k;
    k = Math.max(k, want, coloursFor(b.idx + 1));
    // a long climb starts over before the bars thin out to their narrowest
    if (b.idx > 70) { dead = 0.6; trail.stop(); return; }
    launch();
  };

  let bx = 0, by = 0;
  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    if (dt <= 0) return;
    tower.oy = scroll;
    tower.step(dt, dead <= 0, scroll);
    // bars sinking towards the menu's bottom row (sound, logo, language) fade out before they reach it
    for (const b of bars()) {
      const sy = b.y - scroll;
      if (!b.g.active || sy < 1000) continue;
      const a = Phaser.Math.Clamp((1150 - sy) / 90, 0, 1);
      b.g.setAlpha(a);
      for (const s of b.syms) s.setAlpha(Math.min(s.alpha, a));
    }
    if (dead > 0) {
      dead -= dt;
      if (dead <= 0) reset();
      drawSky(scroll);
      return;
    }
    u = Math.min(1, u + dt / flight);
    const to = bars()[tower.cur + 1];
    bx = from.x + (to.lx - from.x) * u;
    by = from.y + (to.y - BALL_R - from.y) * u - ARC * Math.sin(Math.PI * u);
    // the bot's thumb: one colour step at a time, the shorter way round the cycle
    nextPress -= dt;
    if (nextPress <= 0 && u < 0.97) {
      plan();
      if (colour !== target) {
        const fwd = (target - colour + k) % k;
        colour = (colour + (fwd <= k - fwd ? 1 : -1) + k) % k;
        paint();
        scene.tweens.killTweensOf(ball);
        ball.setScale(1);
        scene.tweens.add({ targets: ball, scale: 1.25, duration: 60, yoyo: true });
      }
      nextPress = Phaser.Math.FloatBetween(0.09, 0.15);
    }
    if (u >= 1) land(to, bx, to.y - BALL_R);
    ball.setPosition(bx, by - scroll);
    const want = by - FOLLOW;
    if (want < scroll) scroll += (want - scroll) * Math.min(1, dt * 6);
    drawSky(scroll);
    while (bars().length - tower.cur < 8) tower.addBar();
    tower.recycle(scroll);
  };

  reset();
  drawSky(scroll);
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, update);
    tower.destroy();
  });
}
