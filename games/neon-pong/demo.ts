import Phaser from 'phaser';
import { ensurePixel, rng } from '@core';
import { L, R, TOP_GOAL, BOT_GOAL, ME_Y, AI_Y, PW, PH, BALL_R, drawTable, makePieces, predictX } from './table';
import { AI } from './PlayScene';
import { menuField, adoptInto } from './frame';
import { FIELD_REGION, paintSides } from './sides';

// The menu's live backdrop: an arcade cabinet's attract mode. Two CPU paddles rally on the real
// table (table.ts: the Play scene's grid, walls, paddles, ball, glows and trail, where it puts
// them), each driven by a tier of the game's own CPU table (speed, aim error, reaction, vision),
// with the game's ball flight: wall bounces, paddle angles, speed-up per hit and spin that curves
// it. It opens mid-rally; after a miss the ball pops back to the centre and serves again. No sound,
// no score, no platform calls; everything sits below the menu's vignette (depth -50) and stops
// with the menu.

const D = -100, MID = 640;

interface Side { pad: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image; y: number; dir: number; tier: number; target: number; think: number; err: number; vel: number }

export function pongDemo(scene: Phaser.Scene): void {
  const px = ensurePixel(scene);
  // landscape: the table framed as in the Play scene (frame.ts), on the same cabinet floor
  const field = menuField(scene, FIELD_REGION, D - 10);
  if (field.land) {
    const key = 'np-sides-menu';
    if (!scene.textures.exists(key)) {
      const tex = scene.textures.createCanvas(key, scene.scale.width, scene.scale.height);
      if (tex) { paintSides(tex.getContext(), tex.width, tex.height, field.screen, MID); tex.refresh(); }
    }
    scene.add.image(0, 0, key).setOrigin(0).setDepth(D - 12);
  }
  const mark = scene.children.list.length;
  drawTable(scene.add.graphics().setDepth(D - 10), MID, 1280);
  const v = makePieces(scene, MID, D - 8);
  // top = the pink CPU (hits down), bottom = the cyan paddle (hits up)
  const sides: Side[] = [
    { pad: v.ai, glow: v.aiGlow, y: AI_Y, dir: 1, tier: 2, target: 360, think: 0, err: 0, vel: 0 },
    { pad: v.me, glow: v.meGlow, y: ME_Y, dir: -1, tier: 3, target: 360, think: 0, err: 0, vel: 0 },
  ];
  const ball = v.ball;
  let vx = 0, vy = 0, spin = 0, speed = 0, live = false, wait = 0;

  /** Pixel sparks under the menu (the core's burst sits on top of everything). */
  const pop = (x: number, y: number, tint: number[], n: number, sp: number): void => {
    const em = scene.add.particles(x, y, px, {
      speed: { min: sp * 0.3, max: sp }, angle: { min: 0, max: 360 }, scale: { start: 2.2, end: 0 },
      lifespan: { min: 200, max: 550 }, tint, emitting: false,
    }).setDepth(D + 5);
    field.root.add(em);
    em.explode(n);
    scene.time.delayedCall(700, () => em.destroy());
  };

  const newErr = (s: Side): void => { const e = AI[s.tier].err; s.err = rng.int(-e, e); };

  const serve = (dir: number, at = MID): void => {
    speed = 580;
    const a = Phaser.Math.DegToRad(rng.int(-28, 28));
    vx = Math.sin(a) * speed; vy = Math.cos(a) * speed * dir; spin = 0;
    ball.setPosition(360, at).setDisplaySize(BALL_R * 2, BALL_R * 2);
    sides.forEach(newErr);
    live = true;
  };

  const hit = (s: Side): void => {
    const off = Phaser.Math.Clamp((ball.x - s.pad.x) / (PW / 2), -1, 1);
    speed = Math.min(850 + 3 * 80, speed * 1.045);
    const a = Phaser.Math.DegToRad(off * 52);
    vx = Math.sin(a) * speed; vy = Math.cos(a) * speed * s.dir;
    spin = Phaser.Math.Clamp(s.vel / 1400, -1, 1);
    ball.y = s.y + s.dir * (PH / 2 + BALL_R + 1);
    newErr(sides[s === sides[0] ? 1 : 0]);
    pop(ball.x, s.y, s === sides[0] ? [0xff4fa3, 0xffffff] : [0x3ee6ff, 0xffffff], 12, 240);
    scene.tweens.add({ targets: s.glow, alpha: 0.95, duration: 70, yoyo: true });
  };

  const over = (s: Side): boolean => Math.abs(ball.y - s.y) < PH / 2 + BALL_R && Math.abs(ball.x - s.pad.x) < PW / 2 + BALL_R * 0.7;

  const stepBall = (dt: number): void => {
    vx += spin * 1100 * dt;
    ball.x += vx * dt; ball.y += vy * dt;
    if (ball.x < L + BALL_R) { ball.x = L + BALL_R; vx = Math.abs(vx); spin *= -0.5; pop(ball.x, ball.y, [0x3ee6ff], 5, 120); }
    if (ball.x > R - BALL_R) { ball.x = R - BALL_R; vx = -Math.abs(vx); spin *= -0.5; pop(ball.x, ball.y, [0x3ee6ff], 5, 120); }
    if (vy > 0 && over(sides[1])) hit(sides[1]);
    else if (vy < 0 && over(sides[0])) hit(sides[0]);
    if (ball.y < TOP_GOAL || ball.y > BOT_GOAL) {
      live = false;
      pop(ball.x, ball.y, ball.y < TOP_GOAL ? [0x3ee6ff, 0xffd23f, 0xffffff] : [0xff4fa3, 0xec3013], 30, 380);
      ball.setScale(0);
      wait = 1.1;
      // the next serve goes towards the side that missed, as in the Play scene
      vy = ball.y < TOP_GOAL ? -1 : 1;
    }
  };

  /** A CPU paddle: re-aims every reaction time, tracks the predicted crossing once the ball is in view. */
  const drive = (s: Side, dt: number): void => {
    const a = AI[s.tier];
    s.think -= dt;
    if (s.think <= 0) {
      s.think = a.react;
      const coming = live && Math.sign(vy) === -s.dir && Math.abs(ball.y - s.y) < a.vision;
      s.target = coming ? predictX(ball.x, ball.y, vx, vy, s.y - s.dir * (PH / 2)) + s.err : 360 + (ball.x - 360) * 0.3;
    }
    const prev = s.pad.x;
    s.pad.x += Phaser.Math.Clamp((s.target - s.pad.x) * 6 * dt, -a.speed * dt, a.speed * dt);
    s.pad.x = Phaser.Math.Clamp(s.pad.x, L + PW / 2, R - PW / 2);
    s.vel = (s.pad.x - prev) / Math.max(dt, 0.001);
    s.glow.x = s.pad.x;
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    for (const s of sides) drive(s, dt);
    v.ballGlow.setVisible(ball.scaleX > 0.05).setPosition(ball.x, ball.y);
    if (!live) {
      wait -= dt;
      if (wait <= 0) serve(vy < 0 ? -1 : 1);
      return;
    }
    const steps = Math.ceil((Math.hypot(vx, vy) * dt) / 8);
    for (let i = 0; i < steps && live; i++) stepBall(dt / steps);
    spin *= Math.exp(-1.8 * dt);
    ball.rotation += spin * dt * 20 + dt * 2;
    v.ballGlow.setPosition(ball.x, ball.y);
    v.trail.setParticleTint(Math.abs(spin) > 0.25 ? 0xff4fa3 : 0xffd23f);
    v.trail.emitParticleAt(ball.x, ball.y);
  };

  adoptInto(scene, field.root, mark);
  // mid-rally: the ball already flying up the table at rally speed
  serve(rng.chance(0.5) ? -1 : 1, rng.int(480, 800));
  speed = 720; vx *= 720 / 580; vy *= 720 / 580;
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
