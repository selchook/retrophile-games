import Phaser from 'phaser';
import { CHARACTER_FRAME, isLandscape } from '@core';
import {
  GL, GR, GT, GB, BL, BR, BT, BB, SPOT_X, SPOT_Y, STAND_Y, BALL_R, KEEPER_S, KEEPER_OY, KICKER_S, STRIKE_X, STRIKE_Y,
  type NetHit, diveTarget, kickOutcome, makeBall, addStadium, drawGoalNet,
} from './view';
import { frameMenuField } from './frame';

// The menu's live backdrop, an arcade cabinet's attract mode: a shoot-out that never ends, on the
// real pitch (view.ts: the Play scene's stadium, goal, net and ball, at the Play scene's place).
// Your character and the rival's take turns: one runs up from behind and strikes in its own
// back-view poses, the other dives in goal with the Play scene's keeper rule (kickOutcome decides
// goal, save, post or miss). It never touches the score, the best, the platform or the sound; it
// opens with a run-up already under way, sits at depth -100 and below under the menu theme's
// vignette (-50) and stops with the menu.

const D = -100;

export function attractShootout(scene: Phaser.Scene): void {
  makeBall(scene);
  // landscape: framed like the Play scene, the stadium painted on to the screen's edges (frame.ts)
  frameMenuField(scene, '#060a16');
  addStadium(scene, D - 12, isLandscape());
  const crowd = scene.add.graphics().setDepth(D - 11);
  const netG = scene.add.graphics().setDepth(D - 10);
  const keeperShadow = scene.add.ellipse(SPOT_X, GB + 18, 110, 22, 0x000000, 0.3).setDepth(D - 8);
  const keeper = scene.add.image(SPOT_X, STAND_Y, 'op-cheer2').setOrigin(0.5, KEEPER_OY).setScale(KEEPER_S).setDepth(D - 7);
  const shadow = scene.add.ellipse(SPOT_X, SPOT_Y + BALL_R - 2, BALL_R * 2.2, 16, 0x000000, 0.35).setDepth(D - 6);
  const trail = scene.add.graphics().setDepth(D - 5);
  const ball = scene.add.image(SPOT_X, SPOT_Y, 'pk-ball').setDepth(D - 4);
  const kickerShadow = scene.add.ellipse(0, 0, 170, 34, 0x000000, 0.3).setDepth(D - 5);
  const kicker = scene.add.image(0, 0, 'me-back').setOrigin(0.5, CHARACTER_FRAME.originY).setScale(KICKER_S).setDepth(D - 3);
  const ballScale = (k: number) => ball.setScale((BALL_R * 2 / 72) * k);
  ballScale(1);

  let kickerP = 'me', keeperP = 'op';
  let kx = SPOT_X, ky = STAND_Y, gx = SPOT_X, gy = STAND_Y, kAngle = 0, speed = 200, delay = 0;
  let mood: 'ready' | 'dive' | 'happy' | 'beaten' = 'ready';
  let cheering = false;
  let shot: { tx: number; ty: number; T: number; curve: number; t: number; x0: number; y0: number } | null = null;
  let netHit: NetHit | null = null;
  let netShake = 0;
  let flashes: Array<{ x: number; y: number; life: number }> = [];
  let elapsed = 0;
  let turn = 0;

  const reset = (): void => {
    scene.tweens.killTweensOf(ball);
    ball.setPosition(SPOT_X, SPOT_Y).setAngle(0).setAlpha(1).setDepth(D - 4);
    ballScale(1);
    shadow.setPosition(SPOT_X, SPOT_Y + BALL_R - 2).setScale(1).setAlpha(1).setVisible(true);
    kx = gx = SPOT_X; ky = gy = STAND_Y; kAngle = 0; speed = 200; mood = 'ready'; cheering = false;
    netHit = null;
    trail.clear();
  };

  /** Run-up from behind in the character's own steps, then wind-up, strike and the shot. */
  const kick = (first: boolean): void => {
    reset();
    kickerP = turn % 2 === 0 ? 'me' : 'op';
    keeperP = turn % 2 === 0 ? 'op' : 'me';
    turn++;
    scene.tweens.killTweensOf(kicker);
    const fromX = first ? STRIKE_X - 50 : STRIKE_X - 95, fromY = first ? STRIKE_Y + 22 : STRIKE_Y + 50;
    const ms = first ? 380 : 760;
    kicker.setTexture(`${kickerP}-walkup1`).setVisible(true).setAngle(0).setPosition(fromX, fromY).setScale(KICKER_S * (1 + (fromY - STRIKE_Y) / 700));
    const step = 140;
    let last = -1;
    scene.tweens.add({
      targets: kicker, x: STRIKE_X, y: STRIKE_Y, scale: KICKER_S, duration: ms, delay: first ? 0 : 500, ease: 'Sine.easeIn',
      onUpdate: (tw) => {
        const el = tw.elapsed ?? 0, n = Math.floor(el / step);
        kicker.setAngle(Math.sin((el / step) * Math.PI) * 3);
        if (n !== last) { last = n; kicker.setTexture(`${kickerP}-${n % 2 ? 'walkup2' : 'walkup1'}`); }
      },
      onComplete: () => {
        kicker.setTexture(`${kickerP}-backkick1`).setAngle(4);
        scene.time.delayedCall(90, () => { kicker.setTexture(`${kickerP}-backkick2`).setAngle(-7); launch(); });
        scene.tweens.add({ targets: kicker, angle: -3, y: STRIKE_Y - 6, duration: 140, delay: 90, ease: 'Quad.easeOut' });
        scene.time.delayedCall(220, () => { if (!cheering) kicker.setTexture(`${kickerP}-backkick3`); });
      },
    });
  };

  const launch = (): void => {
    // the bot's shot: corners more often than not, now and then a miss
    const corner = Math.random() < 0.55;
    let tx = corner ? (Math.random() < 0.5 ? Phaser.Math.Between(GL + 15, GL + 80) : Phaser.Math.Between(GR - 80, GR - 15)) : Phaser.Math.Between(GL + 60, GR - 60);
    let ty = corner ? Phaser.Math.Between(GT + 15, GT + 90) : Phaser.Math.Between(GT + 40, GB - 20);
    if (Math.random() < 0.1) { tx = Math.random() < 0.5 ? GL - 50 : GR + 50; ty = Phaser.Math.Between(GT, GB); }
    const T = 0.62 + Math.random() * 0.14, curve = (Math.random() * 2 - 1) * 0.55;
    shot = { tx, ty, T, curve, t: 0, x0: ball.x, y0: ball.y };
    // the keeper bot guesses with some noise, sometimes the wrong way
    let guessX = tx + (Math.random() * 2 - 1) * 110;
    const guessY = ty + (Math.random() * 2 - 1) * 60;
    if (Math.random() < 0.25) guessX = SPOT_X * 2 - guessX;
    [gx, gy] = diveTarget(guessX, guessY);
    delay = 0.16 + Math.random() * 0.1; speed = 1150; mood = 'dive';
  };

  const outcome = (): void => {
    const s = shot!;
    shot = null;
    shadow.setVisible(false);
    const o = kickOutcome(s.tx, s.ty, kx, ky);
    if (o === 'goal') {
      const bx = BL + (s.tx - GL) / (GR - GL) * (BR - BL), by = BT + (s.ty - GT) / (GB - GT) * (BB - BT);
      netShake = 4;
      netHit = { x: bx, y: by, s: 1 };
      scene.tweens.add({ targets: netHit, s: 0, duration: 700, delay: 120, ease: 'Elastic.easeOut' });
      ball.setDepth(D - 9);
      const sc = ball.scale;
      scene.tweens.chain({
        targets: ball,
        tweens: [
          { x: bx, y: by, scale: sc * 0.85, duration: 150, ease: 'Quad.easeOut' },
          { y: BB - BALL_R * 0.35, x: bx + (bx - SPOT_X) * 0.05, duration: 380, ease: 'Bounce.easeOut' },
        ],
      });
      for (let i = 0; i < 40; i++) flashes.push({ x: Phaser.Math.Between(8, 712), y: Phaser.Math.Between(112, 288), life: 1 });
      mood = 'beaten';
      scene.tweens.add({ targets: { v: ky }, v: Math.min(STAND_Y + 30, ky + 40), duration: 300, onUpdate: (tw, tg: { v: number }) => { ky = tg.v; } });
      cheering = true;
      scene.tweens.killTweensOf(kicker);
      kicker.setAngle(0).setY(STRIKE_Y);
      scene.tweens.add({ targets: kicker, y: STRIKE_Y - 40, duration: 220, yoyo: true, repeat: 2, ease: 'Quad.easeOut' });
    } else {
      if (o === 'save') {
        mood = 'happy';
        scene.tweens.add({ targets: ball, x: s.tx + (s.tx < kx ? -160 : 160), y: s.ty + Phaser.Math.Between(150, 300), scale: ball.scale * 1.8, angle: 400, alpha: 0.2, duration: 600, ease: 'Quad.easeOut' });
      } else if (o === 'post') {
        scene.tweens.add({ targets: ball, x: s.tx + (s.tx < SPOT_X ? -200 : 200), y: s.ty + 300, scale: ball.scale * 1.6, angle: ball.angle - 300, alpha: 0.2, duration: 600 });
      } else {
        scene.tweens.add({ targets: ball, x: s.tx + (s.tx - SPOT_X) * 0.3, y: s.ty - 80, scale: ball.scale * 0.6, alpha: 0, duration: 500 });
      }
      scene.tweens.killTweensOf(kicker);
      kicker.setTexture(`${kickerP}-back`).setAngle(0).setY(STRIKE_Y);
      scene.tweens.add({ targets: kicker, scaleY: KICKER_S * 0.93, y: STRIKE_Y + 6, angle: Math.random() < 0.5 ? -4 : 4, duration: 380, ease: 'Sine.easeOut' });
    }
    scene.time.delayedCall(1900, () => kick(false));
  };

  const renderKeeper = (): void => {
    const lean = kAngle / 80;
    let pose: string, angle = kAngle, flip = false;
    if (mood === 'beaten') { pose = 'fall'; flip = lean < 0; angle = kAngle * 0.9; }
    else if (mood === 'happy' && Math.abs(lean) < 0.3) { pose = Math.floor(elapsed * 5) % 2 ? 'cheer1' : 'cheer2'; angle = 0; }
    else if (Math.abs(lean) >= 0.22) { pose = ky < STAND_Y - 40 || gy < STAND_Y - 40 ? 'hang' : 'jump'; flip = lean < 0; }
    else if (mood === 'dive' && gy < STAND_Y - 30) { pose = 'cheer1'; angle = 0; }
    else { pose = 'cheer2'; angle = 0; }
    const bob = pose === 'cheer2' ? Math.sin(elapsed * 7) * 3 : 0;
    keeper.setTexture(`${keeperP}-${pose}`).setFlipX(flip).setAngle(angle).setPosition(kx, ky + bob);
    const lift = Math.max(0, STAND_Y - ky);
    keeperShadow.setPosition(kx, GB + 18).setScale(Math.max(0.45, 1 - lift / 160) * (1 + Math.abs(lean) * 0.6), 1).setAlpha(0.3 * Math.max(0.4, 1 - lift / 120));
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    elapsed += dt;
    if (mood === 'ready') { gx = SPOT_X + Math.sin(elapsed * 2.2) * 40; gy = STAND_Y; speed = 200; }
    if (shot && delay > 0) delay -= dt;
    else if (mood !== 'beaten') {
      const dx = gx - kx, dy = gy - ky, d = Math.hypot(dx, dy), step = speed * dt;
      if (d > 0.5) { const f = Math.min(1, step / d); kx += dx * f; ky += dy * f; }
    }
    kAngle = Phaser.Math.Clamp((kx - SPOT_X) / 200, -1, 1) * 80;
    renderKeeper();
    if (cheering) kicker.setTexture(`${kickerP}-${Math.floor(elapsed / 0.22) % 2 ? 'cheer1' : 'cheer2'}`);
    const air = Math.max(0, STRIKE_Y - kicker.y - 8);
    kickerShadow.setPosition(kicker.x + 4, Math.max(kicker.y, STRIKE_Y) - 4).setScale(kicker.scaleX / KICKER_S * Math.max(0.6, 1 - air / 120));
    // the ball's flight, as in play: curling, rising and shrinking towards the goal
    trail.clear();
    if (shot) {
      const s = shot;
      s.t += dt;
      const p = Math.min(1, s.t / s.T);
      const bx = Phaser.Math.Linear(s.x0, s.tx, p) + s.curve * Math.sin(Math.PI * p) * 120;
      const by = Phaser.Math.Linear(s.y0, s.ty, p) - Math.sin(Math.PI * p) * 50;
      for (let i = 1; i <= 3; i++) trail.fillStyle(0xffffff, 0.12 * (4 - i)).fillCircle(ball.x + (ball.x - bx) * i * 0.5, ball.y + (ball.y - by) * i * 0.5, BALL_R * Phaser.Math.Linear(0.9, 0.35, p) * (1 - i * 0.15));
      ball.setPosition(bx, by).setAngle(ball.angle + 900 * dt * (s.curve >= 0 ? 1 : -1));
      ballScale(Phaser.Math.Linear(1, 0.42, p));
      shadow.setPosition(Phaser.Math.Linear(s.x0, s.tx, p), Phaser.Math.Linear(SPOT_Y + BALL_R - 2, GB + 6, p)).setScale(Phaser.Math.Linear(1, 0.4, p)).setAlpha(Phaser.Math.Linear(1, 0.5, p));
      if (p >= 1) outcome();
    }
    // camera flashes in the crowd
    if (Math.random() < dt * 3) flashes.push({ x: Phaser.Math.Between(8, 712), y: Phaser.Math.Between(112, 288), life: 1 });
    crowd.clear();
    for (const f of flashes) {
      f.life -= dt * 4;
      if (f.life <= 0) continue;
      crowd.fillStyle(0xffffff, 0.25 * f.life).fillCircle(f.x, f.y, 9 * f.life);
      crowd.fillStyle(0xffffff, f.life).fillCircle(f.x, f.y, 3);
    }
    flashes = flashes.filter((f) => f.life > 0);
    netShake = Math.max(0, netShake - dt * 8);
    if (netHit && netHit.s <= 0.001) netHit = null;
    drawGoalNet(netG, netShake, netHit, elapsed);
  };

  kick(true);
  update(0, 16);
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
