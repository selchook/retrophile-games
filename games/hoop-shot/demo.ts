import Phaser from 'phaser';
import { type V3, type Ball, v3, add, mul, norm, dot, launch, stepBall, SPOTS, BALL_R, RIM_Y, RIM_R } from './sim';
import { Cam, Arena, camFor, camBetween, drawHoop, placeBall, drawShadow, arenaTexture, BALL_KEY, type NetState, type BallLook } from './view';
import { frameMenuField } from './frame';
import { isLandscape } from '@core';
import { makeHoopTextures } from './fx';
import { LIGHTS, RACK, IDEAL, ANGLE, SPIN, PICKUP_S, MOVE_S, LIFT_S } from './PlayScene';

// The menu's live backdrop, an arcade cabinet's attract mode: a bot shoots the real rack on the real
// court (view.ts and sim.ts: the Play scene's arena, lights, hoop, net, ball sprite and ball physics,
// seen from the Play scene's camera at each spot). It shoots five balls from a spot with a steady
// hand (most go in, some rim out), then the camera glides to the next spot, round the arc and back.
// It never touches the score, the best, the platform or the sound; it opens with a shot already in
// the air, sits at depth -100 and below under the menu theme's vignette (-50) and stops with the menu.

interface Fly { b: Ball; g: Phaser.GameObjects.Graphics; img: Phaser.GameObjects.Image; shade: Phaser.GameObjects.Image; trail: { x: number; y: number; r: number }[]; look: BallLook; fade: number; done: boolean }

const DEPTH = (z: number): number => -300 + Math.max(0, 60 - z);

export function attractShootaround(scene: Phaser.Scene): void {
  makeHoopTextures(scene);
  const cam = new Cam();
  const arena = new Arena();
  const bg = scene.make.graphics({}, false);
  // landscape: framed like the Play scene, the arena drawn on to the screen's edges (frame.ts)
  frameMenuField(scene, '#1b1420');
  const { redraw } = arenaTexture(scene, -320, isLandscape());
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => bg.destroy());
  const shadows = scene.add.graphics().setDepth(-299);
  const gBoard = scene.add.graphics(), gBack = scene.add.graphics(), gFront = scene.add.graphics();
  const beams = LIGHTS.map(() => scene.add.image(0, 0, 'hs-beam').setOrigin(0.5, 0).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.2).setDepth(-298));
  const lamps = LIGHTS.map(() => scene.add.image(0, 0, 'hs-glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff2cc).setDepth(-298));
  const sheens = LIGHTS.map(() => scene.add.image(0, 0, 'hs-glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff2cc).setAlpha(0.38).setDepth(-298.5));
  const heldBall = scene.add.image(0, 0, BALL_KEY, 0).setDepth(-220).setVisible(false);
  const heldShade = scene.add.image(0, 0, 'hs-shade').setDepth(-219.5).setVisible(false);
  const net: NetState = { stretch: 0, sway: 0, swayZ: 0, bulge: null, t: 0 };
  let rimGlow = 0;
  let flying: Fly[] = [];

  // the spot order round the arc and back: top, right wing, right corner, right wing, top, left ...
  const ORDER = [2, 3, 4, 3, 2, 1, 0, 1];
  let step = 0, spot = ORDER[0], ball = 0;
  let moveFrom = spot, moveTo = spot, moveT = 1, camDirty = true;
  let holding = true, pickT = 1, liftT = 0, wait = 0.5;
  const c0 = camFor(SPOTS[spot]);
  cam.set(c0.pos, c0.look);

  const holdPos = (): V3 => {
    const s = SPOTS[spot];
    const h = norm(v3(-s.x, 0, -s.z));
    const lift = Phaser.Math.Easing.Sine.Out(Math.min(1, liftT / LIFT_S));
    return add(v3(s.x, 1.4 + lift * 0.85, s.z), mul(h, 0.32));
  };

  const placeLights = (): void => {
    LIGHTS.forEach(([L, T], i) => {
      const top = cam.project(L), bot = cam.project(T);
      if (top && bot) {
        const dx = bot.x - top.x, dy = bot.y - top.y;
        beams[i].setVisible(true).setPosition(top.x, top.y).setRotation(Math.atan2(dy, dx) - Math.PI / 2).setDisplaySize(Math.max(80, 6 * bot.s), Math.hypot(dx, dy));
      } else beams[i].setVisible(false);
      if (top) lamps[i].setVisible(true).setPosition(top.x, top.y).setScale(Math.max(0.25, Math.min(1.2, top.s / 120)));
      else lamps[i].setVisible(false);
      if (bot && bot.y > 0 && bot.y < 1280) sheens[i].setVisible(true).setPosition(bot.x, bot.y).setDisplaySize(Math.min(520, 4.5 * bot.s), Math.min(170, 1.3 * bot.s));
      else sheens[i].setVisible(false);
    });
  };

  const flashes = (n: number): void => {
    const seen = arena.seen;
    for (let i = 0; i < n && seen.length; i++) {
      const p = seen[Math.floor(Math.random() * seen.length)];
      const st = scene.add.image(p.x, p.y, 'hs-star').setBlendMode(Phaser.BlendModes.ADD).setDepth(-297).setScale(0).setAngle(Math.random() * 45);
      scene.tweens.add({ targets: st, scale: Math.min(0.7, 0.2 + p.s * 0.08), duration: 70, delay: i * 25, yoyo: true, hold: 40, onComplete: () => st.destroy() });
    }
  };

  /** The bot's release: near the green band, a little sway in the aim; the last of a rack is the money ball. */
  const shoot = (): void => {
    const money = ball === RACK - 1;
    const power = IDEAL + (Math.random() * 2 - 1) * 0.045;
    const b = launch(holdPos(), { power, ideal: IDEAL, spread: 0.12, aimDeg: (Math.random() * 2 - 1) * 0.5, angleDeg: ANGLE, spin: SPIN }, money);
    flying.push({
      b, g: scene.add.graphics(), img: scene.add.image(0, 0, BALL_KEY, 0), shade: scene.add.image(0, 0, 'hs-shade'),
      trail: [], look: { phase: 0, roll: 0, money }, fade: 1, done: false,
    });
    holding = false;
    ball++;
    if (ball < RACK) scene.time.delayedCall(PICKUP_S * 1000, () => { holding = true; pickT = 0; liftT = 0; wait = 0.55 + Math.random() * 0.35; });
    else scene.time.delayedCall(900, () => {
      step = (step + 1) % ORDER.length;
      moveFrom = spot; moveTo = ORDER[step]; moveT = 0;
    });
  };

  const made = (f: Fly): void => {
    f.done = true;
    const swish = !f.b.rim && !f.b.board;
    net.stretch = swish ? 1.25 : 0.9;
    const at = cam.project(v3(0, RIM_Y, 0));
    const ax = at?.x ?? 360, ay = at?.y ?? 400;
    const glow = scene.add.image(ax, ay + 20, 'hs-glow').setDepth(-150).setBlendMode(Phaser.BlendModes.ADD).setTint(swish ? 0xbfffd8 : 0xffd27a).setScale(0.8);
    scene.tweens.add({ targets: glow, scale: 3.2, alpha: 0, duration: 450, ease: 'Quad.easeOut', onComplete: () => glow.destroy() });
    if (swish) {
      const ring = scene.add.ellipse(ax, ay + 20, 60, 16).setStrokeStyle(4, 0xffffff, 0.9).setDepth(-150);
      scene.tweens.add({ targets: ring, scaleX: 3, scaleY: 2.2, alpha: 0, duration: 420, ease: 'Quad.easeOut', onComplete: () => ring.destroy() });
    }
    flashes(f.b.money ? 26 : swish ? 14 : 8);
  };

  let flashT = 0;
  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    if (moveT < 1) {
      moveT = Math.min(1, moveT + dt / MOVE_S);
      const c = camBetween(SPOTS[moveFrom], SPOTS[moveTo], Phaser.Math.Easing.Sine.InOut(moveT));
      cam.set(c.pos, c.look);
      camDirty = true;
      if (moveT >= 1) { spot = moveTo; moveFrom = moveTo; ball = 0; holding = true; pickT = 0; liftT = 0; wait = 0.7; }
    }
    if (camDirty) { redraw(arena, bg, cam); camDirty = false; placeLights(); }
    flashT -= dt;
    if (flashT <= 0) { flashT = 0.25 + Math.random() * 0.5; flashes(1); }

    // the ball in hand: up from the rack, lifted to the set point, released
    if (holding && moveT >= 1) {
      pickT = Math.min(1, pickT + dt / PICKUP_S);
      if (pickT >= 1) {
        wait -= dt;
        if (wait < LIFT_S) liftT += dt;
        if (wait <= 0) shoot();
      }
    }
    const hp = holding && moveT >= 1 ? cam.project(holdPos()) : null;
    if (hp) {
      const e = Phaser.Math.Easing.Quadratic.Out(pickT), r = BALL_R * hp.s;
      // up from below the screen (the Play scene's rack sits in its HUD, which the menu leaves out)
      const x = hp.x, y = Phaser.Math.Linear(1340, hp.y, e);
      const rr = Phaser.Math.Linear(r * 1.4, r, e);
      placeBall(heldBall, x, y, rr, { phase: 0.7, roll: -0.25, money: ball === RACK - 1 });
      heldShade.setVisible(true).setPosition(x, y).setDisplaySize(rr * 2.02, rr * 2.02);
    } else { heldBall.setVisible(false); heldShade.setVisible(false); }

    // the balls in flight, as in play
    shadows.clear();
    let bulge: V3 | null = null;
    for (const f of flying) {
      const ev = stepBall(f.b, dt);
      if (ev.rim > 0) {
        net.sway += (f.b.v.x > 0 ? 1 : -1) * Math.min(0.06, ev.rim * 0.012);
        net.swayZ += Math.min(0.05, ev.rim * 0.01);
        rimGlow = Math.min(1, rimGlow + ev.rim / 6);
      }
      if (ev.made && !f.done) made(f);
      if (f.b.made && f.b.p.y < RIM_Y + 0.1 && f.b.p.y > RIM_Y - 0.6 && Math.hypot(f.b.p.x, f.b.p.z) < RIM_R + 0.1) bulge = f.b.p;
      const w = f.b.w, ax = dot(w, cam.right), ay = dot(w, cam.up), wl = Math.hypot(ax, ay);
      if (wl > 0.01) { f.look.roll = Math.atan2(-ay, ax); f.look.phase += wl * dt; }
      if (f.b.made && f.b.floor >= 2 || f.b.t > 4.5 || (!f.b.made && f.b.floor >= 3)) f.fade -= dt * 3;
    }
    net.bulge = bulge ? { p: bulge } : null;
    for (const f of flying) if (f.fade <= 0) { f.g.destroy(); f.img.destroy(); f.shade.destroy(); }
    flying = flying.filter((f) => f.fade > 0);
    for (const f of flying) {
      const pr = cam.project(f.b.p);
      f.g.clear();
      if (!pr) { f.img.setVisible(false); f.shade.setVisible(false); continue; }
      drawShadow(shadows, cam, f.b.p, BALL_R);
      f.g.setDepth(DEPTH(pr.z));
      const r = BALL_R * pr.s, a = Math.max(0, Math.min(1, f.fade));
      if (!f.b.made && f.b.floor === 0) { f.trail.push({ x: pr.x, y: pr.y, r }); if (f.trail.length > 7) f.trail.shift(); } else if (f.trail.length) f.trail.shift();
      f.trail.forEach((p, i) => f.g.fillStyle(0xffe2c0, (0.22 * (i + 1)) / f.trail.length * a).fillCircle(p.x, p.y, p.r * (0.45 + 0.5 * (i / f.trail.length))));
      placeBall(f.img, pr.x, pr.y, r, f.look, a);
      f.img.setDepth(f.g.depth + 0.005);
      f.shade.setVisible(true).setPosition(pr.x, pr.y).setDisplaySize(r * 2.02, r * 2.02).setDepth(f.g.depth + 0.01).setAlpha(a);
    }

    // the hoop
    net.t += dt;
    net.stretch = Math.max(0, net.stretch - dt * 1.6);
    net.sway *= Math.pow(0.05, dt);
    net.swayZ *= Math.pow(0.05, dt);
    rimGlow = Math.max(0, rimGlow - dt * 2.5);
    drawHoop(gBoard, gBack, gFront, cam, net, rimGlow);
    const rz = cam.depth(v3(0, RIM_Y, 0));
    gBoard.setDepth(DEPTH(cam.depth(v3(0, 3.4, -0.4))));
    gBack.setDepth(DEPTH(rz + 0.1));
    gFront.setDepth(DEPTH(rz - 0.1));
  };

  // it opens with the first ball of the rack already on its way to the hoop
  liftT = LIFT_S; wait = 0;
  shoot();
  for (let i = 0; i < 18; i++) stepBall(flying[0].b, 1 / 60);
  update(0, 16);
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
