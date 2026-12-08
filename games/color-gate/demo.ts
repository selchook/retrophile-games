import Phaser from 'phaser';
import { rng } from '@core';
import { makeArt } from './art';
import { Course, PALETTE, GRAVITY, HOP_V, BALL_R, type Gate } from './gates';
import { frameDemo } from './frame';
import { nightSides, scrollNight } from './panels';

// The menu's live backdrop, an arcade cabinet's attract mode: a bot hops through the real course
// (gates.ts builds and turns it, art.ts paints the sky, stars, ball and glows, all where the Play
// scene puts them). Before each hop it plays the next half second forward against the turning
// rings and sliding bars and hops only when its colour will meet its colour; it grabs the stars
// and colour switchers on the way. When it misjudges, the ball shatters and a new course starts
// quietly. It never touches the score, lives, best, the platform or the sound. It opens a few
// levels in, already hopping, sits in a container at depth -100 (under the menu theme's vignette
// at -50) and stops with the menu.
// The run keeps the 720 x 1280 field: full screen on a phone, framed in the middle of a landscape
// screen on a camera of its own, with the dimmed night and the neon frame on both sides (frame.ts).

const D = -100;
const H = 1280;
const FOLLOW = H * 0.56;       // the camera keeps the ball this far down the screen (as in play)

export function attractCourse(scene: Phaser.Scene): void {
  makeArt(scene, PALETTE);
  const frame = frameDemo(scene, D - 12, D + 1, '#14111f');
  const sides = frame.land ? nightSides(scene, frame, D - 200) : null;
  scene.add.image(0, 0, 'cg-sky').setOrigin(0).setDepth(D - 12);
  const far = scene.add.tileSprite(0, 0, 720, H, 'cg-stars-far').setOrigin(0).setDepth(D - 11);
  const near = scene.add.tileSprite(0, 0, 720, H, 'cg-stars-near').setOrigin(0).setDepth(D - 10);
  const layer = scene.add.container(0, 0).setDepth(D);
  const top = scene.add.container(0, 0).setDepth(D + 1);
  let course = new Course(scene, layer);

  const ballGlow = scene.add.image(360, 0, 'cg-glow').setScale(0.75).setAlpha(0.6).setBlendMode(Phaser.BlendModes.ADD);
  const ball = scene.add.image(360, 0, 'cg-ball').setDisplaySize(BALL_R * 2 + 4, BALL_R * 2 + 4);
  const s0 = (BALL_R * 2 + 4) / 64;
  const trail = scene.add.particles(0, 0, 'cg-glow', {
    follow: ball, lifespan: 360, frequency: 18, speed: { min: 0, max: 20 },
    scale: { start: 0.32, end: 0 }, alpha: { start: 0.7, end: 0 }, blendMode: Phaser.BlendModes.ADD,
  });
  let sparkCols = [0xffffff];
  const sparks = scene.add.particles(0, 0, 'cg-glow', {
    speed: { min: 80, max: 420 }, angle: { min: 0, max: 360 }, scale: { start: 0.14, end: 0 },
    alpha: { start: 1, end: 0 }, lifespan: { min: 250, max: 650 }, blendMode: Phaser.BlendModes.ADD, emitting: false,
    tint: { onEmit: () => sparkCols[(Math.random() * sparkCols.length) | 0] },
  } as Phaser.Types.GameObjects.Particles.ParticleEmitterConfig);
  top.add([trail, ballGlow, ball, sparks]);

  let col = 0, vy = 0, scroll = 0, dead = 0, think = 0, clock = 0;

  const tint = (): void => {
    const c = PALETTE[col];
    ball.setTint(c); ballGlow.setTint(c); trail.particleTint = c;
  };
  const shock = (x: number, y: number, c: number, to: number): void => {
    const r = scene.add.image(x, y, 'cg-ring').setTint(c).setScale(to * 0.3).setAlpha(0.9).setBlendMode(Phaser.BlendModes.ADD);
    top.addAt(r, 0);
    scene.tweens.add({ targets: r, scale: to, alpha: 0, duration: 420, ease: 'Cubic.easeOut', onComplete: () => r.destroy() });
  };

  /**
   * Plays the ball forward for `secs` (no more hops), against where the rings and bars will be;
   * true when it meets no wrong colour and stays on the screen.
   */
  const clear = (hop: boolean, secs: number): boolean => {
    let y = ball.y, v = hop ? HOP_V : vy;
    const near = course.gates.filter((g) => g.top - y < 260 && y - g.bottom < 260);
    for (let t = 0; t < secs; t += 1 / 60) {
      v = Math.min(v + GRAVITY / 60, 1100);
      y += v / 60;
      if (y - scroll > H - 150) return false;
      for (const g of near) if (course.wrongAt(g, 360, y, PALETTE[col], t)) return false;
    }
    return true;
  };

  const hop = (): void => {
    vy = HOP_V;
    scene.tweens.add({ targets: ball, scaleX: s0 * 0.8, scaleY: s0 * 1.2, duration: 70, yoyo: true, onComplete: () => ball.setScale(s0) });
  };

  const reset = (): void => {
    course.destroy();
    course = new Course(scene, layer);
    // a few levels in: bars, double rings and small fast rings already in the mix
    course.made = rng.int(8, 22);
    scroll = 0;
    const y0 = H * 0.8;
    course.lastY = y0 - 60;
    course.fill(scroll);
    col = rng.int(0, 3);
    tint();
    ball.setPosition(360, y0).setVisible(true).setScale(s0);
    ballGlow.setVisible(true);
    vy = HOP_V;
    dead = 0;
    trail.start();
  };

  const die = (): void => {
    dead = 1.4;
    ball.setVisible(false); ballGlow.setVisible(false);
    trail.stop();
    sparkCols = PALETTE; sparks.explode(40, ball.x, ball.y);
    sparkCols = [PALETTE[col]]; sparks.explode(20, ball.x, ball.y);
    shock(ball.x, ball.y, 0xec3013, 1.2);
  };

  const touch = (gate: Gate): void => {
    const by = ball.y;
    if (gate.star && Math.abs(by - gate.star.y) < 42) {
      const s = gate.star;
      gate.star = undefined;
      gate.starGlow?.destroy(); gate.starGlow = undefined;
      shock(s.x, s.y, 0xffd23f, 0.6);
      sparkCols = [0xffd23f, 0xffffff]; sparks.explode(14, s.x, s.y);
      scene.tweens.killTweensOf(s);
      scene.tweens.add({ targets: s, scale: 0.9, alpha: 0, angle: 180, duration: 300, onComplete: () => s.destroy() });
    }
    if (gate.sw && Math.abs(by - gate.sw.y) < 40) {
      const sw = gate.sw;
      gate.sw = undefined;
      gate.swGlow?.destroy(); gate.swGlow = undefined;
      let n = rng.int(0, 3);
      if (n === col) n = (n + rng.int(1, 3)) % 4;
      col = n;
      tint();
      sparkCols = PALETTE; sparks.explode(18, sw.x, sw.y);
      shock(sw.x, sw.y, PALETTE[col], 0.8);
      scene.tweens.add({ targets: ball, scale: s0 * 1.5, duration: 90, yoyo: true, onComplete: () => ball.setScale(s0) });
      scene.tweens.killTweensOf(sw);
      scene.tweens.add({ targets: sw, scale: 2, alpha: 0, duration: 250, onComplete: () => sw.destroy() });
    }
    if (!gate.passed && by < gate.top - BALL_R) {
      gate.passed = true;
      for (const o of [...gate.rings.map((r) => r.g), ...gate.bars.map((b) => b.g)]) scene.tweens.add({ targets: o, alpha: 0.3, duration: 500 });
      shock(360, gate.rings.length ? gate.y : by, PALETTE[col], (gate.rings[0]?.r ?? 200) / 110);
    }
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    if (dt <= 0) return;
    clock += dt;
    course.step(dt);
    if (dead > 0) {
      dead -= dt;
      if (dead <= 0) reset();
    } else {
      // the bot's thumb: near the top of a hop it looks ahead and hops when the way is clear (or
      // when waiting would drop it into a wrong colour or off the screen)
      think -= dt;
      if (think <= 0 && vy > -60) {
        const go = clear(true, 0.5);
        if (go || !clear(false, 0.14)) { hop(); think = 0.16 + Math.random() * 0.06; } else think = 0.03;
      }
      vy = Math.min(vy + GRAVITY * dt, 1100);
      ball.y += vy * dt;
      const want = ball.y - FOLLOW;
      if (want < scroll) scroll += (want - scroll) * Math.min(1, dt * 10);
      if (ball.y - scroll > H + BALL_R) die();
      else {
        for (const g of course.gates) {
          if (!(ball.y - g.bottom > 120 || g.top - ball.y > 120) && course.wrongAt(g, 360, ball.y, PALETTE[col])) { die(); break; }
          touch(g);
        }
      }
      ballGlow.setPosition(ball.x, ball.y).setAlpha(0.5 + Math.sin(clock * 6) * 0.08);
      // a long climb starts over before the gates reach their fastest
      if (course.made > 60) dead = 0.01;
    }
    layer.y = -scroll; top.y = -scroll;
    far.tilePositionY = scroll * 0.18;
    near.tilePositionY = scroll * 0.4;
    if (sides) scrollNight(sides, scroll);
    course.recycle(scroll + H + 400);
    course.fill(scroll);
  };

  reset();
  layer.y = 0;
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, update);
    course.destroy();
  });
}
