import Phaser from 'phaser';
import { ensurePixel, rng, txt } from '@core';
import { BRICK_COLORS, LEVELS } from './levels';
import { makeCapsule } from './art';
import { menuFieldCamera } from './frame';
import {
  ADD, BALL_R, BRICK_H, BRICK_W, FIELD_L, FIELD_R, FIELD_T, FIELD_W, FIELD_H, FIELD_REGION, PADDLE_H, PADDLE_Y, POWER_COLORS, POWER_LETTER,
  type Brick, type Power, addBackdrop, makeBall, makePaddle, makeTrail, placeBrick, shatterBrick, styleBrick,
} from './field';

// The menu's live backdrop: an arcade cabinet's attract mode. One of the game's ten levels on the
// real field (field.ts: the Play scene's bricks, paddle, ball and night arcade, where it puts them),
// already partly broken, and a simple bot at the paddle: it reads where the ball will come down
// (off the side walls), meets it a little off centre to send it at the bricks that are left and now
// and then misjudges one. Bricks crack and shatter, WIDE and MULTIBALL capsules drop as in play.
// When the bricks are gone or the bot has missed three balls, another level is dealt quietly. No
// sound, no score, no platform calls; everything sits below the menu's vignette (depth -50) and
// stops with the menu.

const Z = -120;
interface Ball { x: number; y: number; vx: number; vy: number; img: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image }
interface Drop { kind: Power; obj: Phaser.GameObjects.Container }

export function breakerDemo(scene: Phaser.Scene): void {
  const width = FIELD_W, height = FIELD_H;
  // landscape: the field framed as in the Play scene, by a camera of its own (frame.ts)
  const view = menuFieldCamera(scene, FIELD_REGION, -50);
  addBackdrop(scene, Z, false, view.land ? { zoom: view.zoom } : undefined);
  for (const k of ['wide', 'multi'] as Power[]) makeCapsule(scene, 'bk-cap-' + k, '#' + POWER_COLORS[k].toString(16).padStart(6, '0'));
  const trail = makeTrail(scene, Z);
  const { paddle, glow: padGlow } = makePaddle(scene, width / 2, Z);
  const px = ensurePixel(scene);

  let bricks: Brick[] = [], balls: Ball[] = [], drops: Drop[] = [];
  let speed = 600, paddleW = 150, wideT = 0, misses = 0, relaunch = 0, rest = 0, aim = width / 2, slip = 0;

  const setWidth = (w: number): void => {
    paddleW = w;
    scene.tweens.add({ targets: paddle, displayWidth: w, duration: 200, ease: 'Back.easeOut' });
    paddle.displayHeight = PADDLE_H;
  };
  setWidth(150);

  const pop = (x: number, y: number, tint: number[], n: number, sp: number): void => {
    const em = scene.add.particles(x, y, px, {
      speed: { min: sp * 0.3, max: sp }, angle: { min: 0, max: 360 }, scale: { start: 2.2, end: 0 },
      lifespan: { min: 250, max: 650 }, tint, emitting: false,
    }).setDepth(Z + 12);
    em.explode(n);
    scene.time.delayedCall(900, () => em.destroy());
  };
  const glowAt = (x: number, y: number, tint: number, scale: number, ms: number): void => {
    const g = scene.add.image(x, y, 'bk-glow').setBlendMode(ADD).setTint(tint).setScale(scale * 0.4).setDepth(Z + 7);
    scene.tweens.add({ targets: g, scale, alpha: 0, duration: ms, ease: 'Quad.easeOut', onComplete: () => g.destroy() });
  };

  const addBall = (x: number, y: number, angle: number): void => {
    const { img, glow } = makeBall(scene, x, y, Z);
    balls.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, img, glow });
  };

  const clearAll = (): void => {
    for (const b of bricks) { b.img.destroy(); b.sh.destroy(); b.crack?.destroy(); }
    for (const b of balls) { b.img.destroy(); b.glow.destroy(); }
    for (const d of drops) d.obj.destroy();
    bricks = []; balls = []; drops = [];
  };

  /** A level in progress: its lower rows thinned out, some tough bricks cracked, a ball in flight. */
  const deal = (): void => {
    clearAll();
    const level = rng.int(0, LEVELS.length - 1), map = LEVELS[level];
    speed = Math.min(900, 560 + level * 30);
    map.forEach((row, r) => [...row].forEach((ch, c) => {
      const b = placeBrick(scene, ch, r, c, Z, false);
      if (!b) return;
      if (!b.steel && rng.chance(0.06 + (r / map.length) * 0.24)) { b.img.destroy(); b.sh.destroy(); return; }
      if (!b.steel && b.hp > 1 && rng.chance(0.4)) { b.hp--; styleBrick(scene, b, Z); }
      bricks.push(b);
    }));
    misses = 0; wideT = 0; rest = 0; relaunch = 0; setWidth(150);
    paddle.x = rng.int(200, width - 200);
    addBall(rng.int(180, width - 180), 860, Phaser.Math.DegToRad(-90 + rng.int(-40, 40)));
  };

  const breakable = (): boolean => bricks.some((b) => !b.steel);

  const brickAt = (x: number, y: number): Brick | undefined =>
    bricks.find((b) => Math.abs(x - b.x) < BRICK_W / 2 + BALL_R && Math.abs(y - b.y) < BRICK_H / 2 + BALL_R);

  const hitBrick = (b: Brick): void => {
    if (b.steel) { glowAt(b.x, b.y, 0xcfd8ff, 0.6, 160); return; }
    b.hp--;
    const tint = BRICK_COLORS[b.color].tint;
    if (b.hp > 0) {
      styleBrick(scene, b, Z);
      b.img.setTintFill(0xffffff);
      scene.time.delayedCall(50, () => b.img.active && b.img.clearTint());
      pop(b.x, b.y, [tint], 6, 160);
      return;
    }
    pop(b.x, b.y, [tint, 0xffffff], 14, 300);
    glowAt(b.x, b.y, tint, 1.1, 260);
    bricks.splice(bricks.indexOf(b), 1);
    shatterBrick(scene, b, Z);
    b.img.destroy(); b.sh.destroy(); b.crack?.destroy();
    if (rng.chance(0.12) && drops.length < 2) {
      const kind: Power = rng.pick(['wide', 'multi'] as Power[]);
      const obj = scene.add.container(b.x, b.y).setDepth(Z + 9);
      const g = scene.add.image(0, 0, 'bk-glow').setBlendMode(ADD).setTint(POWER_COLORS[kind]).setScale(0.9).setAlpha(0.6);
      const pill = scene.add.image(0, 0, 'bk-cap-' + kind).setDisplaySize(68, 34);
      obj.add([g, pill, txt(scene, 0, -1, POWER_LETTER[kind], { title: true, size: 18, strokeThickness: 4, shadow: false })]);
      drops.push({ kind, obj });
    }
    if (!breakable()) { rest = 1.8; for (const ball of balls) { ball.img.destroy(); ball.glow.destroy(); } balls = []; }
  };

  /** The Play scene's ball step: walls, bricks (axis by axis) and the paddle's angled bounce. */
  const stepBall = (b: Ball, dt: number): void => {
    b.x += b.vx * dt;
    if (b.x < FIELD_L + BALL_R) { b.x = FIELD_L + BALL_R; b.vx = Math.abs(b.vx); }
    if (b.x > FIELD_R - BALL_R) { b.x = FIELD_R - BALL_R; b.vx = -Math.abs(b.vx); }
    let hit = brickAt(b.x, b.y);
    if (hit) { b.x -= b.vx * dt; b.vx = -b.vx; hitBrick(hit); }
    b.y += b.vy * dt;
    if (b.y < FIELD_T + BALL_R) { b.y = FIELD_T + BALL_R; b.vy = Math.abs(b.vy); }
    hit = brickAt(b.x, b.y);
    if (hit) { b.y -= b.vy * dt; b.vy = -b.vy; hitBrick(hit); }
    const top = PADDLE_Y - PADDLE_H / 2;
    if (b.vy > 0 && b.y + BALL_R >= top && b.y < PADDLE_Y && Math.abs(b.x - paddle.x) < paddleW / 2 + BALL_R * 0.6) {
      const off = Phaser.Math.Clamp((b.x - paddle.x) / (paddleW / 2), -1, 1);
      const a = Phaser.Math.DegToRad(-90 + off * 62);
      b.vx = Math.cos(a) * speed; b.vy = Math.sin(a) * speed; b.y = top - BALL_R;
      pop(b.x, top, [0x3ee6ff], 8, 160);
      glowAt(b.x, top, 0x3ee6ff, 0.8, 180);
      scene.tweens.add({ targets: paddle, displayHeight: PADDLE_H * 0.7, duration: 60, yoyo: true });
      // the next return: now and then the bot misjudges it
      slip = rng.chance(0.1) ? rng.pick([-1, 1]) * (paddleW / 2 + 40) : 0;
    }
    const sp = Math.hypot(b.vx, b.vy);
    if (Math.abs(b.vy) < sp * 0.22) { b.vy = Math.sign(b.vy || -1) * sp * 0.22; b.vx = Math.sign(b.vx) * Math.sqrt(sp * sp - b.vy * b.vy); }
  };

  /** Where a falling ball meets the paddle's line, off the side walls (bricks left out). */
  const landing = (b: Ball): number => {
    const t = (PADDLE_Y - PADDLE_H / 2 - BALL_R - b.y) / b.vy;
    const lo = FIELD_L + BALL_R, span = FIELD_R - BALL_R - lo;
    let x = (b.x + b.vx * t - lo) % (2 * span);
    if (x < 0) x += 2 * span;
    return lo + (x > span ? 2 * span - x : x);
  };

  /** The bot: under the lowest falling ball, a little off centre toward the bricks that are left. */
  const bot = (dt: number): void => {
    const falling = balls.filter((b) => b.vy > 0).sort((a, b) => b.y - a.y)[0];
    if (falling) {
      const land = landing(falling);
      // meet it on the side away from the nearest bricks' middle, so it flies back toward them
      const left = bricks.filter((b) => !b.steel);
      const mid = left.length ? left.reduce((s, b) => s + b.x, 0) / left.length : width / 2;
      const off = Phaser.Math.Clamp((land - mid) / 300, -0.6, 0.6) * (paddleW / 2);
      aim = land + off + slip;
    } else {
      const top = drops[0];
      aim = top ? top.obj.x : balls[0]?.x ?? width / 2;
    }
    const half = paddleW / 2;
    const to = Phaser.Math.Clamp(aim, FIELD_L + half, FIELD_R - half);
    paddle.x += Phaser.Math.Clamp(to - paddle.x, -900 * dt, 900 * dt);
    padGlow.setPosition(paddle.x, PADDLE_Y + 14).setDisplaySize(paddleW * 1.6, 70);
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    if (rest > 0) {
      rest -= dt;
      if (rest <= 0) deal();
      return;
    }
    bot(dt);
    if (wideT > 0 && (wideT -= dt) <= 0) setWidth(150);
    if (relaunch > 0 && (relaunch -= dt) <= 0) {
      addBall(paddle.x, PADDLE_Y - PADDLE_H / 2 - BALL_R, Phaser.Math.DegToRad(-90 + rng.int(-24, 24)));
      glowAt(paddle.x, PADDLE_Y - PADDLE_H, 0x3ee6ff, 0.7, 300);
    }
    for (const b of balls.slice()) {
      const steps = Math.ceil((Math.hypot(b.vx, b.vy) * dt) / 6);
      for (let i = 0; i < steps && balls.includes(b) && rest <= 0; i++) stepBall(b, dt / steps);
      if (!balls.includes(b)) continue;
      b.img.setPosition(b.x, b.y).rotation += dt * 6;
      b.glow.setPosition(b.x, b.y);
      trail.emitParticleAt(b.x, b.y);
      if (b.y > height + 30) {
        b.img.destroy(); b.glow.destroy();
        balls.splice(balls.indexOf(b), 1);
        if (!balls.length) {
          misses++;
          pop(paddle.x, PADDLE_Y, [0xec3013, 0xffffff], 30, 380);
          if (misses >= 3) rest = 1.6; else { relaunch = 1; setWidth(150); wideT = 0; }
        }
      }
    }
    for (const d of drops.slice()) {
      d.obj.y += 230 * dt;
      const got = Math.abs(d.obj.y - PADDLE_Y) < 30 && Math.abs(d.obj.x - paddle.x) < paddleW / 2 + 30;
      if (got) {
        glowAt(paddle.x, PADDLE_Y, POWER_COLORS[d.kind], 2.2, 420);
        if (d.kind === 'wide') { wideT = 12; setWidth(225); }
        else {
          const src = balls[0];
          if (src && balls.length < 6) for (const da of [0.45, -0.45]) addBall(src.x, src.y, Math.atan2(src.vy, src.vx) + da);
        }
      }
      if (got || d.obj.y > 1300) { d.obj.destroy(); drops.splice(drops.indexOf(d), 1); }
    }
  };

  deal();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
