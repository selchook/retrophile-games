import Phaser from 'phaser';
import { ensurePixel, isLandscape, rng } from '@core';
import {
  BOTTOM_TERRAIN, FOOT_Y, FUEL_MAX, PERFECT_FUEL, W, contact, crashFuelFor, gravityFor, groundAt, judge, makeTerrain, refuelFor,
  safeNow, spawnCraft, stepCraft, windFor, type Craft, type Pad,
} from './sim';
import { choosePad, fly, type PilotState } from './pilot';
import { WORLD_VIEW } from './frame';
import { MoonView, WALL_REACH } from './view';

// The menu's live backdrop, an arcade cabinet's attract mode: the real moon (view.ts and sim.ts:
// the Play scene's terrain, pads, gravity, wind, fuel and landing rules) with an autopilot at the
// controls (pilot.ts). It picks a pad, crosses the ridges, leans into the wind and sets the module
// down; a landing refuels it and brings the next level, a crash costs one of three lives, and after
// the third, or past level 9, it starts over quietly a few levels in. It opens mid-descent. No
// sound, score, best or platform calls; everything sits in one layer far below the menu's vignette
// (depth -50), lifted so the surface shows between PLAY and the how-to card, and stops with the
// menu.

const BASE = -200;
const LIFT = 120;
/**
 * Whether a pad shows on the portrait menu (screen px): in the open band between PLAY and the how-to
 * card, or beside PLAY. The attract mode deals levels with such a pad and the bot lands there.
 */
const shownPortrait = (p: Pad): boolean => {
  const y = p.y - LIFT;
  return (y > 705 && y < 795) || (y > 480 && y < 795 && (p.x1 < 150 || p.x0 > 570));
};
/** Landscape frames the field as the Play scene does (frame.ts): WORLD_VIEW at the screen's height, centred. */
const ZOOM_L = 720 / WORLD_VIEW.h;
const OFF_L = { x: 640 - (WORLD_VIEW.x + WORLD_VIEW.w / 2) * ZOOM_L, y: 360 - (WORLD_VIEW.y + WORLD_VIEW.h / 2) * ZOOM_L };
/** Whether a pad shows on the landscape menu: in the band between the how-to card and the bottom row, clear of the logo. */
const shownLandscape = (p: Pad): boolean => {
  const y = OFF_L.y + p.y * ZOOM_L, x0 = OFF_L.x + p.x0 * ZOOM_L, x1 = OFF_L.x + p.x1 * ZOOM_L;
  return y > 574 && y < 620 && (x1 < 520 || x0 > 760);
};
const SUB = 1 / 60;

export function lunarDemo(scene: Phaser.Scene): void {
  const { height } = scene.scale;
  // portrait: the field 1:1, lifted so the surface shows between PLAY and the how-to card;
  // landscape: the field framed as in play, the crater walls beside it
  const wide = isLandscape(), shown = wide ? shownLandscape : shownPortrait;
  const layer = wide
    ? scene.add.container(OFF_L.x, OFF_L.y).setScale(ZOOM_L).setDepth(-100)
    : scene.add.container(0, -LIFT).setDepth(-100);
  const view = new MoonView(scene, BASE, wide
    ? { stars: 200, top: -60, bottom: BOTTOM_TERRAIN, planetX: W * 0.84, planetY: LIFT + 120, planetScale: 1, x0: -WALL_REACH, x1: W + WALL_REACH }
    : { stars: 80, top: LIFT, bottom: BOTTOM_TERRAIN, planetX: W * 0.84, planetY: LIFT + 120, planetScale: 1 }, layer);
  const px = ensurePixel(scene);
  const spark = view.put(scene.add.particles(0, 0, px, {
    speed: { min: 60, max: 300 }, angle: { min: 200, max: 340 }, lifespan: { min: 300, max: 700 }, scale: { start: 2.2, end: 0 },
    tint: [0x5dff7a, 0xffd23f, 0xffffff, 0x3ee6ff], gravityY: 300, emitting: false,
  }).setDepth(BASE + 12));
  const fire = view.put(scene.add.particles(0, 0, px, {
    speed: { min: 80, max: 420 }, lifespan: { min: 300, max: 800 }, scale: { start: 2.6, end: 0 },
    tint: [0xec3013, 0xffd23f, 0xd9a520, 0xffffff, 0x9a9aa8], gravityY: 200, emitting: false,
  }).setDepth(BASE + 12));
  // the ground fades into space above the menu's bottom row
  const fade = view.put(scene.add.graphics().setDepth(BASE + 4));
  const fx0 = wide ? -WALL_REACH - 40 : 0, fw = wide ? W + 2 * (WALL_REACH + 40) : W;
  fade.fillGradientStyle(0x05050c, 0x05050c, 0x05050c, 0x05050c, 0, 0, 1, 1).fillRect(fx0, BOTTOM_TERRAIN, fw, 110);
  fade.fillStyle(0x05050c).fillRect(fx0, BOTTOM_TERRAIN + 110, fw, 600);
  const glow = view.put(scene.add.rectangle(0, 0, 10, 10, 0x5dff7a, 0.35).setDepth(BASE + 1).setVisible(false));

  const craft: Craft = { x: W / 2, y: 196, vx: 0, vy: 0, ang: 0, fuel: FUEL_MAX };
  const st: PilotState = { acc: 0 };
  let pts: number[] = [], pads: Pad[] = [], pad: Pad | null = null;
  let level = 1, lives = 3, gravity = 60, wind = 0, err = 0;
  let flying = false, wait = 0, then: (() => void) | null = null, acc = 0;

  const launchCraft = (): void => {
    spawnCraft(craft);
    pad = choosePad(pads, shown);
    err = (Math.random() - 0.5) * (pad.x1 - pad.x0) * 0.12;
    st.acc = 0;
    flying = true;
  };

  const buildLevel = (): void => {
    gravity = gravityFor(level);
    wind = windFor(level);
    // a real level of this number, dealt again (up to 30 times) until one of its pads shows
    for (let k = 0; k < 30; k++) {
      ({ pts, pads } = makeTerrain(level));
      if (pads.some(shown)) break;
    }
    view.drawTerrain(pts, pads, level, wide ? BOTTOM_TERRAIN + 400 : height);
    glow.setVisible(false);
  };

  /** A run already under way: a few levels in, the module part-way down. */
  const deal = (): void => {
    level = rng.int(2, 5); lives = 3; craft.fuel = rng.int(600, 900);
    buildLevel();
    launchCraft();
    for (let t = rng.int(2, 4); t > 0 && flying; t -= SUB) step(SUB, true);
    view.lander.setVisible(flying).setScale(1.3);
    if (!flying) deal();
  };

  const nextLevel = (): void => {
    level++;
    if (level > 9) { deal(); return; }
    // the old surface fades out and the next one in, as the attract mode moves on
    scene.tweens.add({
      targets: layer, alpha: 0, duration: 260,
      onComplete: () => {
        if (!layer.active) return;
        buildLevel(); launchCraft(); view.spawn(craft);
        scene.tweens.add({ targets: layer, alpha: 1, duration: 260 });
      },
    });
  };

  const land = (p: Pad, perfect: boolean): void => {
    flying = false;
    craft.y = p.y - FOOT_Y - 3; craft.ang = 0;
    view.lander.setPosition(craft.x, craft.y).setAngle(0).setTint(0xffffff);
    view.stopThrust();
    craft.fuel = Math.min(FUEL_MAX, craft.fuel + refuelFor(gravity) + (perfect ? PERFECT_FUEL : 0));
    spark.explode(perfect ? 40 : 26, craft.x, p.y);
    view.dust.explode(30, craft.x, p.y);
    glow.setPosition((p.x0 + p.x1) / 2, p.y - 14).setSize(p.x1 - p.x0 + 16, 28).setVisible(true).setAlpha(1);
    scene.tweens.add({ targets: glow, alpha: 0, duration: 900, delay: 300 });
    wait = 1.8; then = nextLevel;
  };

  const crash = (): void => {
    flying = false;
    view.stopThrust();
    view.lander.setVisible(false);
    fire.explode(60, craft.x, craft.y);
    view.dust.explode(20, craft.x, groundAt(pts, craft.x));
    lives--;
    craft.fuel = Math.max(craft.fuel, crashFuelFor(gravity));
    wait = 1.8;
    then = lives > 0 ? () => { launchCraft(); view.spawn(craft); } : deal;
  };

  /** One physics step of the real rules, with the autopilot at the controls. */
  function step(dt: number, quiet = false): boolean {
    if (!flying || !pad) return false;
    const d = fly(craft, pts, pad, gravity, wind, err, st, dt);
    const { thrust } = stepCraft(craft, d.rot, d.thrust, gravity, wind, dt);
    const hit = contact(craft, pts);
    if (hit === 'body') { if (quiet) flying = false; else crash(); }
    else if (hit === 'feet') {
      const j = judge(craft, pads);
      if (quiet) flying = false;
      else if (j.reason || !j.pad) crash();
      else land(j.pad, j.perfect);
    }
    return thrust;
  }

  const tick = (_t: number, delta: number): void => {
    const dt = Math.min(delta / 1000, 0.1);
    if (wait > 0) {
      wait -= dt;
      if (wait <= 0 && then) { const f = then; then = null; f(); }
      return;
    }
    if (!flying) return;
    acc += dt;
    let thrust = false;
    while (acc >= SUB && flying) { thrust = step(SUB); acc -= SUB; }
    if (!flying) return;
    view.sync(craft, thrust, pts, groundAt(pts, craft.x) - (craft.y + FOOT_Y));
    const ok = safeNow(craft);
    view.lander.setTint(ok.h && ok.v && ok.a ? 0xffffff : 0xff7a66);
  };

  deal();
  if (flying) view.sync(craft, false, pts, 999);
  scene.events.on(Phaser.Scenes.Events.UPDATE, tick);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, tick));
}
