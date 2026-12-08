import Phaser from 'phaser';
import { ensurePixel, playerCharacter } from '@core';
import {
  W, H, T, S, TOPS, HAND, FULL_M, HERO_SCALE, HERO_ORIGIN_Y, ROPE_DX, ROPE_DY, hangGrip, groundAt, extendCourse, hookRope, letGo,
  stepBody, heroPose, addScenery, groundArt, ceilArt, coinArt, drawRope, fistAt, type Body, type GroundSeg, type CeilSeg,
} from './view';

// The menu's live backdrop, an arcade cabinet's attract mode: a bot plays a real run with the
// player's character. The course is laid out by the Play scene's own builder and the hero moves
// by its own rules (view.ts: extendCourse, hookRope, letGo, stepBody in 6 ms sub-steps), so the
// pits, ledges, spikes, ceilings and coins are those of a run some 400 m in. The bot has one
// button, like the player: every 0.1 s it tries up to some 130 hold-and-release timings (fire now or
// later, let go after this long, fire again after that) on a copy of the hero over the next 1.6 s,
// and holds or lets go by the one that gets furthest alive. It never touches the score, the best,
// the platform or the sound; after a fall it quietly starts a new run. The world sits LIFT px
// higher than in play (two of the three ceiling heights go off the top), so the swings and ledges
// show above the menu's how-to card, and the hero runs a little further left than in play
// (DEMO_X), clear of PLAY. Everything is at depth -100 and below (under the menu theme's vignette
// at -50) and stops with the menu.

const D = -100;
const LIFT = 110;
const DEMO_X = 200;                 // the hero's place on screen (the Play scene's camera keeps it at 420)
const START_M = 400;                // the difficulty a fresh demo run starts at
const SUB = 0.006;                  // the Play scene's physics sub-step
const FRAME = 1 / 60;
const HORIZON = 1.6, PLAN_SUB = 2;  // the bot's look-ahead, in 60 Hz frames of 2 sub-steps
const DECIDE = 0.1;

/** A hold pattern from now: held from `on` to `off`, then again from `again` on. */
interface Plan { on: number; off: number; again: number }
const heldAt = (p: Plan, t: number): boolean => (t >= p.on && t < p.off) || t >= p.again;

const NEVER = 99;
const FIRE_AT = [0, 0.15, 0.3, 0.5, 0.75, NEVER];
const HOLD_FOR = [0.08, 0.16, 0.24, 0.34, 0.46, 0.6, 0.8, 1.05, NEVER];
const REFIRE = [0.3, 0.6, NEVER];

interface Seg extends GroundSeg { objs: Phaser.GameObjects.GameObject[] }
interface Ceil extends CeilSeg { objs: Phaser.GameObjects.GameObject[] }
interface Coin { img: Phaser.GameObjects.Image; x: number; y: number }
/** The hero's input state between frames, as in PlayScene.updateGame. */
interface Pad { held: boolean; retry: number }

export function attractCave(scene: Phaser.Scene): void {
  const { bgFar, bgNear } = addScenery(scene, D - 60, -LIFT);
  const world = scene.add.container(0, -LIFT).setDepth(D - 40);
  const rope = scene.add.graphics();
  const grip = hangGrip(playerCharacter());
  const hero = scene.add.image(0, 0, 'pc-stand').setScale(HERO_SCALE).setOrigin(0.5, HERO_ORIGIN_Y);
  const fx = scene.add.particles(0, 0, ensurePixel(scene), {
    speed: { min: 40, max: 200 }, lifespan: 420, scale: { start: 2.4, end: 0 }, tint: [0xffd23f, 0xffffff], emitting: false,
  }).setDepth(D - 20);
  const dust = scene.add.particles(0, 0, ensurePixel(scene), {
    speedX: { min: -120, max: -30 }, speedY: { min: -80, max: -10 }, lifespan: 380,
    scale: { start: 2.2, end: 0 }, tint: [0xc8a26a, 0x8b6a3e], emitting: false,
  }).setDepth(D - 21);

  let grounds: Seg[] = [], ceils: Ceil[] = [], coins: Coin[] = [];
  let gen = { genX: 0, ceilX: 0 };
  const b: Body = { px: 0, py: 0, vx: 0, vy: 0, grounded: true, attached: false, ax: 0, ay: 0, ropeLen: 0, ropeTarget: 0 };
  const pad: Pad = { held: false, retry: 0 };
  let scroll = 0, startX = 0, meters = 0, runSpeed = 340;
  let dead = false, deadT = 0, animT = 0, lean = 0, ropeShow = 0, decideT = 0, planT = 0;
  let missRope: { x: number; y: number; t: number } | null = null;
  let plan: Plan = { on: NEVER, off: NEVER, again: NEVER };

  const diff = (): number => Phaser.Math.Clamp((START_M + meters) / FULL_M, 0, 1);

  // ---------------------------------------------------------------- the course

  const generate = (): void => {
    extendCourse(gen, scroll + W + 1800, diff(), {
      grounds,
      ground: (x, tiles, top, a, c) => {
        const objs = groundArt(scene, x, tiles, top, a, c, H + LIFT);
        world.add(objs);
        grounds.push({ x, w: tiles * T, top, spikeA: a, spikeB: c, objs });
      },
      ceil: (x, tiles, bottom, a, c) => {
        const objs = ceilArt(scene, x, tiles, bottom, a, c);
        world.add(objs);
        ceils.push({ x, w: tiles * T, bottom, spikeA: a, spikeB: c, objs });
      },
      coin: (x, y) => {
        const img = coinArt(scene, x, y);
        world.add(img);
        coins.push({ img, x, y });
      },
    });
    world.bringToTop(rope); world.bringToTop(hero);
  };

  const cleanup = (all = false): void => {
    const left = scroll - 300;
    grounds = grounds.filter((g) => { const gone = all || g.x + g.w < left; if (gone) g.objs.forEach((o) => o.destroy()); return !gone; });
    ceils = ceils.filter((c) => { const gone = all || c.x + c.w < left; if (gone) c.objs.forEach((o) => o.destroy()); return !gone; });
    coins = coins.filter((c) => {
      const gone = all || c.x < left;
      if (gone) { scene.tweens.killTweensOf(c.img); c.img.destroy(); }
      return !gone;
    });
  };

  /** A fresh run: the Play scene's opening stretch, then the course; fast-forwarded onto it. */
  const newRun = (): void => {
    cleanup(true);
    scene.tweens.killTweensOf(hero);
    gen = { genX: 26 * T, ceilX: 0 };
    meters = 0; scroll = 0; dead = false; deadT = 0; lean = 0; ropeShow = 1; missRope = null;
    const objs = groundArt(scene, 0, 26, TOPS[0], 0, 0, H + LIFT);
    world.add(objs);
    grounds.push({ x: 0, w: 26 * T, top: TOPS[0], spikeA: 0, spikeB: 0, objs });
    generate();
    startX = 5 * T;
    Object.assign(b, { px: startX, py: TOPS[0] - HAND, vx: 340, vy: 0, grounded: true, attached: false });
    pad.held = false; pad.retry = 0;
    plan = { on: NEVER, off: NEVER, again: NEVER }; decideT = 0; planT = 0;
    hero.setAngle(0).setAlpha(1);
    // open mid-run: the bot has already set off along the opening stretch
    for (let i = 0; i < 70 && !dead; i++) tick(FRAME, false);
    scroll = Math.max(0, b.px - DEMO_X);
  };

  // ---------------------------------------------------------------- one frame of the Play scene's rules

  /** PlayScene.updateGame's input step on a body: hold fires (retrying every 0.3 s), release lets go. */
  const input = (body: Body, p: Pad, held: boolean, dt: number, ceilsNow: CeilSeg[], speed: number): 'hook' | 'miss' | null => {
    let shot: 'hook' | 'miss' | null = null;
    p.retry -= dt;
    if (held && !body.attached && (!p.held || p.retry <= 0)) {
      p.retry = 0.3;
      shot = hookRope(body, ceilsNow, speed) ? 'hook' : 'miss';
    }
    if (!held && p.held) letGo(body);
    p.held = held;
    return shot;
  };

  /** How far a hold pattern gets: alive and far ahead is good, a fall or spikes is worst. */
  const rate = (p: Plan): number => {
    const body: Body = { ...b };
    const pd: Pad = { ...pad };
    const d = diff();
    const left = coins.map((c) => c.x);
    let got = 0;
    for (let f = 0, t = 0; t < HORIZON; f++, t = f * FRAME) {
      input(body, pd, heldAt(p, t), FRAME, ceils, runSpeed);
      for (let i = 0; i < PLAN_SUB; i++) {
        if (stepBody(body, grounds, ceils, runSpeed, d, FRAME / PLAN_SUB)) return -100000 + t * 1000;
      }
      for (let i = 0; i < left.length; i++) {
        const c = coins[i];
        if (left[i] > -1 && Math.abs(c.x - body.px) < 44 && Math.abs(c.y - (body.py + 10)) < 56) { left[i] = -1; got++; }
      }
    }
    let score = body.px + got * 40;
    if (!body.grounded && !body.attached) {
      // still in the air at the end: better high and over ground than low over a pit
      if (!groundAt(grounds, body.px + Math.max(0, body.vx) * 0.25)) score -= 150;
      score -= Math.max(0, body.py - 380) * 0.6;
    }
    // a rope hooked right over spikes or a pit is fine; a hero running into a spike bed is not
    if (body.grounded) {
      const g = groundAt(grounds, body.px);
      if (g && g.spikeB > g.spikeA && g.spikeA > body.px && g.spikeA - body.px < 120) score -= 120;
    }
    return score;
  };

  const decide = (): void => {
    const cands: Plan[] = [];
    // the current plan, carried on
    cands.push({ on: plan.on - planT, off: plan.off - planT, again: plan.again - planT });
    const fires = pad.held ? [0] : FIRE_AT;
    for (const on of fires) {
      if (on === NEVER) { cands.push({ on: NEVER, off: NEVER, again: NEVER }); continue; }
      for (const hold of HOLD_FOR) {
        const off = hold === NEVER ? NEVER : on + hold;
        if (off === NEVER) { cands.push({ on, off, again: NEVER }); continue; }
        for (const g of REFIRE) cands.push({ on, off, again: g === NEVER ? NEVER : off + g });
      }
    }
    if (pad.held) cands.push({ on: NEVER, off: NEVER, again: NEVER }, { on: NEVER, off: NEVER, again: 0.3 }, { on: NEVER, off: NEVER, again: 0.55 });
    let best = cands[0], bestS = rate(best) + 8;
    for (let i = 1; i < cands.length; i++) {
      const s = rate(cands[i]);
      if (s > bestS) { bestS = s; best = cands[i]; }
    }
    plan = best; planT = 0;
  };

  const die = (spiked: boolean): void => {
    dead = true; deadT = 0;
    b.attached = false;
    rope.clear();
    hero.setTexture('pc-hit');
    const sx = b.px, sy = b.py;
    if (spiked) {
      fx.explode(18, sx - scroll, sy - LIFT);
      scene.tweens.add({ targets: hero, y: sy - 140, duration: 280, ease: 'Quad.easeOut' });
      scene.tweens.add({ targets: hero, y: H + LIFT + 200, x: sx - 60, delay: 280, duration: 800, ease: 'Quad.easeIn' });
    } else {
      scene.tweens.add({ targets: hero, y: H + LIFT + 200, duration: 600, ease: 'Quad.easeIn' });
    }
    scene.tweens.add({ targets: hero, angle: spiked ? -540 : 200, duration: 1100 });
  };

  /** One frame: the bot's input, the physics, coins and distance, the course ahead. */
  function tick(dt: number, show: boolean): void {
    if (dead) return;
    decideT -= dt; planT += dt;
    if (decideT <= 0) { decideT = DECIDE; decide(); }
    runSpeed = 340 + 300 * diff();
    const shot = input(b, pad, heldAt(plan, planT), dt, ceils, runSpeed);
    if (shot === 'hook') { ropeShow = 0; if (show) fx.explode(6, b.ax - scroll, b.ay - LIFT); }
    else if (shot === 'miss') missRope = { x: b.px + ROPE_DX * 260, y: b.py + ROPE_DY * 260, t: 0.25 };
    const n = Math.max(1, Math.ceil(dt / SUB));
    for (let i = 0; i < n; i++) {
      const wasAir = !b.grounded;
      const end = stepBody(b, grounds, ceils, runSpeed, diff(), dt / n, (e) => {
        if (e === 'land' && wasAir && show) dust.explode(8, b.px - scroll, b.py + HAND - LIFT);
      });
      if (end) { if (show) die(end === 'spiked'); else dead = true; return; }
    }
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      if (Math.abs(c.x - b.px) < 44 && Math.abs(c.y - (b.py + 10)) < 56) {
        coins.splice(i, 1);
        scene.tweens.killTweensOf(c.img);
        if (!show) { c.img.destroy(); continue; }
        fx.explode(8, c.x - scroll, c.y - LIFT);
        scene.tweens.add({
          targets: c.img, y: c.y - 50, alpha: 0, scale: 4, duration: 220,
          onComplete: () => { if (c.img.active) c.img.destroy(); },
        });
      }
    }
    meters = Math.max(meters, Math.floor((b.px - startX) / 50));
    generate();
  }

  const render = (dt: number): void => {
    if (!dead) scroll += (b.px - DEMO_X - scroll) * Math.min(1, 7 * dt);
    if (scroll < 0) scroll = 0;
    world.x = -scroll;
    bgFar.tilePositionX = scroll * 0.15 / S;
    bgNear.tilePositionX = scroll * 0.4 / S;
    animT += dt;
    rope.clear();
    if (dead) return;
    hero.setPosition(b.px, b.py);
    const pose = heroPose(b, animT, runSpeed, grip.tilt);
    hero.setTexture(pose.key);
    if (b.grounded && !b.attached && Math.floor(animT * 12) % 3 === 0) dust.emitParticleAt(b.px - 8 - scroll, b.py + HAND - LIFT, 1);
    lean += (pose.lean - lean) * Math.min(1, 12 * dt);
    hero.setRotation(lean);
    if (b.attached) {
      ropeShow = Math.min(1, ropeShow + dt / 0.07);
      const [hx, hy] = fistAt(b.px, b.py, lean, grip);
      drawRope(rope, hx, hy, hx + (b.ax - hx) * ropeShow, hy + (b.ay - hy) * ropeShow, ropeShow >= 1 ? { x: b.ax, y: b.ay } : null);
    } else if (missRope) {
      missRope.t -= dt;
      const k = Math.max(0, missRope.t / 0.25);
      rope.lineStyle(3, 0xc8925a, k).lineBetween(b.px, b.py - 4, missRope.x, missRope.y + (1 - k) * 120);
      if (missRope.t <= 0) missRope = null;
    }
  };

  world.add([rope, hero]);
  newRun();
  render(1);

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(delta, 50) / 1000;
    if (dead) {
      deadT += dt;
      render(dt);
      if (deadT > 1.6) newRun();
      return;
    }
    tick(dt, true);
    if (!dead) cleanup();
    render(dt);
  };
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, update);
    for (const c of coins) scene.tweens.killTweensOf(c.img);
    scene.tweens.killTweensOf(hero);
  });
}
