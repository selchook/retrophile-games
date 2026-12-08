import Phaser from 'phaser';
import { ensurePixel, rng } from '@core';
import { ROCK, SHIP_R, SpaceView, makeShipView, steerShipView, wrapAround } from './field';
import { FW, FH, menuFrame, sidePanels } from './frame';
import { paintSides } from './sides';

// The menu's live backdrop: an arcade cabinet's attract mode. The real field (field.ts: the Play
// scene's drifting space, rocks and ship, wrapping at the edges) with a simple bot at the stick:
// it turns toward the nearest rock with a little lead and fires, thrusts back toward the middle
// when it drifts out, and jumps through hyperspace when a rock is about to hit it. Rocks split as
// in play, the UFO crosses now and then and shoots back. It opens mid-wave, sends the next wave
// when the field is clear, and after three lost ships starts over quietly. No sound, no score, no
// platform calls; everything sits below the menu's vignette (depth -50) and stops with the menu.

const D = -100;
const ADD = Phaser.BlendModes.ADD;
type Img = Phaser.GameObjects.Image;
interface Rock { img: Img; vx: number; vy: number; r: number; size: number; spin: number }
interface Shot { img: Img; vx: number; vy: number; life: number }

export function stormDemo(scene: Phaser.Scene): void {
  // the field's own size; landscape frames it in the middle as in the Play scene (frame.ts), with
  // space and the drift of rocks beside it
  const width = FW, height = FH;
  const framing = menuFrame(scene);
  if (framing.land) sidePanels(scene, 'as-sides-menu', framing.screen, -60, (c, w, h, f) => paintSides(c, w, h, f, 'menu')).setData('screen', true);
  const space = new SpaceView(scene, D - 20);
  // the bot's home: the Play scene starts the ship in the middle, where the menu has PLAY; the demo
  // keeps it a little lower, in the open band between the switch and the how-to card
  const HX = width / 2, HY = height * 0.6;
  const view = makeShipView(scene, HX, HY, D);
  const { ship } = view;
  const shieldFx = scene.add.image(0, 0, 'shield').setScale(0.55).setDepth(D + 1).setAlpha(0.7).setVisible(false);
  const px = ensurePixel(scene);

  let rocks: Rock[] = [], shots: Shot[] = [], eshots: Shot[] = [];
  let ufo: { img: Img; halo: Img; vx: number; t: number; y0: number; fireCd: number } | null = null;
  let heading = -Math.PI / 2, vx = 0, vy = 0, alive = true;
  let wave = 2, deaths = 0, respawn = 0, invuln = 0, fireCd = 0, hyperCd = 0, waveCd = 0, ufoCd = 10, rest = 0, clock = 0;

  const pop = (x: number, y: number, tint: number[], n: number, speed: number): void => {
    const em = scene.add.particles(x, y, px, {
      speed: { min: speed * 0.3, max: speed }, angle: { min: 0, max: 360 }, scale: { start: 2.2, end: 0 },
      lifespan: { min: 250, max: 650 }, tint, emitting: false,
    }).setDepth(D + 5);
    em.explode(n);
    scene.time.delayedCall(900, () => em.destroy());
  };
  const glow = (x: number, y: number, tint: number, scale: number, ms: number): void => {
    const g = scene.add.image(x, y, 'as-glow').setBlendMode(ADD).setTint(tint).setScale(scale * 0.4).setDepth(D + 4);
    scene.tweens.add({ targets: g, scale, alpha: 0, duration: ms, ease: 'Quad.easeOut', onComplete: () => g.destroy() });
  };
  const ring = (x: number, y: number, tint: number, scale: number, ms: number): void => {
    const r = scene.add.image(x, y, 'as-ring').setBlendMode(ADD).setTint(tint).setScale(0.1).setDepth(D + 4);
    scene.tweens.add({ targets: r, scale, alpha: 0, duration: ms, ease: 'Cubic.easeOut', onComplete: () => r.destroy() });
  };

  /** The Play scene's rock: speed by size and wave, a random heading, part of its parent's drift. */
  const spawnRock = (x: number, y: number, size: number, baseVx = 0, baseVy = 0, grow = true): void => {
    const def = ROCK[size];
    const speed = (60 + size * 45 + wave * 9) * (0.7 + Math.random() * 0.6);
    const a = Math.random() * Math.PI * 2;
    const img = scene.add.image(x, y, rng.pick(def.keys)).setScale(grow ? 0 : def.scale).setAngle(rng.int(0, 360)).setDepth(D - 6);
    if (grow) scene.tweens.add({ targets: img, scale: def.scale, duration: 220, ease: 'Back.easeOut' });
    rocks.push({ img, vx: Math.cos(a) * speed + baseVx * 0.3, vy: Math.sin(a) * speed + baseVy * 0.3, r: def.r, size, spin: rng.int(-120, 120) });
  };

  const breakRock = (rock: Rock, fx = true): void => {
    rocks.splice(rocks.indexOf(rock), 1);
    const { img } = rock;
    if (fx) {
      const big = 2 - rock.size;
      pop(img.x, img.y, [0xb0b0b8, 0x7d7d88, 0xffd23f], 14 + big * 10, 200 + big * 90);
      glow(img.x, img.y, 0xffb36b, 0.9 + big * 0.6, 260 + big * 60);
      if (rock.size === 0) ring(img.x, img.y, 0xffd2a0, 2.2, 420);
    }
    if (rock.size < 2) for (let k = 0; k < 2; k++) spawnRock(img.x, img.y, rock.size + 1, rock.vx, rock.vy, fx);
    img.destroy();
  };

  const nextWave = (): void => {
    const n = Math.min(3 + wave, 11);
    for (let i = 0; i < n; i++) {
      let x = 0, y = 0;
      do {
        if (rng.chance(0.5)) { x = rng.chance(0.5) ? -40 : width + 40; y = rng.int(0, height); } else { x = rng.int(0, width); y = rng.chance(0.5) ? -40 : height + 40; }
      } while (Phaser.Math.Distance.Between(x, y, ship.x, ship.y) < 260);
      spawnRock(x, y, 0);
    }
    ring(ship.x, ship.y, 0x3ee6ff, 6, 900);
  };

  const killUfo = (): void => {
    if (!ufo) return;
    pop(ufo.img.x, ufo.img.y, [0xff4fa3, 0xffd23f, 0x3ee6ff], 40, 380);
    glow(ufo.img.x, ufo.img.y, 0xff8a3d, 2.4, 420);
    ufo.img.destroy(); ufo.halo.destroy(); ufo = null;
  };

  const clearAll = (): void => {
    for (const o of [...rocks, ...shots, ...eshots]) o.img.destroy();
    rocks = []; shots = []; eshots = [];
    if (ufo) { ufo.img.destroy(); ufo.halo.destroy(); ufo = null; }
  };

  /** A run already under way: wave 2-4, some of the big rocks already broken, spread over the field. */
  const deal = (): void => {
    clearAll();
    wave = rng.int(2, 4); deaths = 0; respawn = 0; invuln = 2; waveCd = 0; ufoCd = rng.int(6, 12);
    heading = -Math.PI / 2; vx = vy = 0; alive = true;
    ship.setPosition(HX, HY).setVisible(true).setScale(0.7);
    nextWave();
    for (const r of rocks.slice(0, 2)) breakRock(r, false);
    for (const r of rocks) {
      r.img.setScale(ROCK[r.size].scale);
      do { r.img.setPosition(rng.int(0, width), rng.int(0, height)); } while (Phaser.Math.Distance.Between(r.img.x, r.img.y, ship.x, ship.y) < 240);
    }
  };

  const shipDown = (): void => {
    alive = false;
    pop(ship.x, ship.y, [0x3ee6ff, 0xffd23f, 0xec3013, 0xffffff], 50, 420);
    glow(ship.x, ship.y, 0xffa040, 2.6, 420);
    ring(ship.x, ship.y, 0xffd2a0, 2.6, 460);
    ship.setVisible(false); shieldFx.setVisible(false);
    steerShipView(view, heading, false);
    deaths++;
    if (deaths >= 3) rest = 2; else respawn = 1.6;
  };

  const hyperspace = (): void => {
    hyperCd = 3;
    pop(ship.x, ship.y, [0x3ee6ff, 0xffffff], 24, 260);
    ring(ship.x, ship.y, 0x3ee6ff, 1.6, 320);
    // a spot clear of rocks
    let best = { x: HX, y: HY }, bestD = -1;
    for (let k = 0; k < 8; k++) {
      const p = { x: rng.int(60, width - 60), y: rng.int(140, height - 80) };
      const d = Math.min(...rocks.map((r) => Phaser.Math.Distance.Between(p.x, p.y, r.img.x, r.img.y) - r.r), 999);
      if (d > bestD) { bestD = d; best = p; }
    }
    ship.setPosition(best.x, best.y).setScale(0);
    scene.tweens.add({ targets: ship, scale: 0.7, duration: 220, ease: 'Back.easeOut' });
    vx = vy = 0;
    invuln = Math.max(invuln, 0.6);
    ring(ship.x, ship.y, 0x3ee6ff, 1.6, 320);
  };

  /** The bot: dodge what is about to hit, else turn on the nearest rock (with lead), fire, drift home. */
  const bot = (dt: number): boolean => {
    // a rock on a collision course within half a second: hyperspace (or turn away and burn)
    let danger: Rock | null = null;
    for (const r of rocks) {
      const rx = r.img.x - ship.x, ry = r.img.y - ship.y, rvx = r.vx - vx, rvy = r.vy - vy;
      const vv = rvx * rvx + rvy * rvy || 1;
      const tc = Phaser.Math.Clamp(-(rx * rvx + ry * rvy) / vv, 0, 0.5);
      if (Math.hypot(rx + rvx * tc, ry + rvy * tc) < r.r + SHIP_R + 12) { danger = r; break; }
    }
    if (danger && invuln <= 0) {
      if (hyperCd <= 0 && rng.chance(0.8)) { hyperspace(); return false; }
      const away = Math.atan2(ship.y - danger.img.y, ship.x - danger.img.x);
      heading += Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(away - heading), -4.6 * dt, 4.6 * dt);
      return Math.abs(Phaser.Math.Angle.Wrap(away - heading)) < 0.9;
    }
    let target: { x: number; y: number; vx: number; vy: number } | null = null, best = Infinity;
    for (const r of rocks) {
      const d = Phaser.Math.Distance.Between(ship.x, ship.y, r.img.x, r.img.y);
      if (d < best && r.img.x > -20 && r.img.x < width + 20 && r.img.y > -20 && r.img.y < height + 20) { best = d; target = { x: r.img.x, y: r.img.y, vx: r.vx, vy: r.vy }; }
    }
    if (ufo && Phaser.Math.Distance.Between(ship.x, ship.y, ufo.img.x, ufo.img.y) < best * 1.3) target = { x: ufo.img.x, y: ufo.img.y, vx: ufo.vx, vy: 0 };
    const home = Phaser.Math.Distance.Between(ship.x, ship.y, HX, HY);
    let aim = heading, thrust = false;
    if (home > 300 && (!target || best > 260)) {
      aim = Math.atan2(HY - ship.y, HX - ship.x);
      thrust = true;
    } else if (target) {
      const tt = best / 820;
      aim = Math.atan2(target.y + target.vy * tt - ship.y, target.x + target.vx * tt - ship.x);
      thrust = best > 420;
    }
    const diff = Phaser.Math.Angle.Wrap(aim - heading);
    heading += Phaser.Math.Clamp(diff, -4.6 * dt, 4.6 * dt);
    fireCd -= dt;
    if (target && Math.abs(diff) < 0.12 && fireCd <= 0 && shots.length < 6 && best < 560) {
      fireCd = 0.24;
      const c = Math.cos(heading), s = Math.sin(heading);
      const img = scene.add.image(ship.x + c * 30, ship.y + s * 30, 'shot').setRotation(heading + Math.PI / 2).setScale(0.75).setDepth(D - 3).setBlendMode(ADD);
      shots.push({ img, vx: c * 820 + vx, vy: s * 820 + vy, life: 0.85 });
    }
    return thrust && Math.abs(diff) < 0.9;
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    clock += dt;
    space.scroll(dt);
    for (const r of rocks) { r.img.x += r.vx * dt; r.img.y += r.vy * dt; r.img.angle += r.spin * dt; wrapAround(r.img, width, height); }
    if (rest > 0) {
      rest -= dt;
      if (rest <= 0) deal();
      return;
    }
    invuln = Math.max(0, invuln - dt); hyperCd -= dt;
    if (alive) {
      const thrust = bot(dt);
      if (thrust) { vx += Math.cos(heading) * 520 * dt; vy += Math.sin(heading) * 520 * dt; }
      const sp = Math.hypot(vx, vy);
      if (sp > 480) { vx *= 480 / sp; vy *= 480 / sp; }
      const drag = Math.pow(0.55, dt);
      vx *= drag; vy *= drag;
      ship.x += vx * dt; ship.y += vy * dt;
      wrapAround(ship, width, height);
      ship.setAlpha(invuln > 0 ? (Math.floor(clock * 12) % 2 ? 0.35 : 1) : 1);
      steerShipView(view, heading, thrust);
      shieldFx.setVisible(invuln > 0).setPosition(ship.x, ship.y);
    } else {
      respawn -= dt;
      if (respawn <= 0) {
        alive = true; heading = -Math.PI / 2; vx = vy = 0; invuln = 2.5;
        ship.setPosition(HX, HY).setVisible(true).setScale(0);
        scene.tweens.add({ targets: ship, scale: 0.7, duration: 300, ease: 'Back.easeOut' });
        ring(HX, HY, 0x3ee6ff, 2, 500);
      }
    }

    for (const s of shots.slice()) {
      s.life -= dt; s.img.x += s.vx * dt; s.img.y += s.vy * dt;
      wrapAround(s.img, width, height);
      let hit = s.life <= 0;
      if (!hit) for (const r of rocks) if (Phaser.Math.Distance.Between(s.img.x, s.img.y, r.img.x, r.img.y) < r.r + 6) { breakRock(r); hit = true; break; }
      if (!hit && ufo && Phaser.Math.Distance.Between(s.img.x, s.img.y, ufo.img.x, ufo.img.y) < 44) { killUfo(); hit = true; }
      if (hit) { s.img.destroy(); shots.splice(shots.indexOf(s), 1); }
    }
    for (const s of eshots.slice()) {
      s.life -= dt; s.img.x += s.vx * dt; s.img.y += s.vy * dt; s.img.angle += 400 * dt;
      wrapAround(s.img, width, height);
      let hit = s.life <= 0;
      if (!hit && alive && invuln <= 0 && Phaser.Math.Distance.Between(s.img.x, s.img.y, ship.x, ship.y) < SHIP_R + 8) { shipDown(); hit = true; }
      if (hit) { s.img.destroy(); eshots.splice(eshots.indexOf(s), 1); }
    }

    if (ufo) {
      const u = ufo;
      u.t += dt; u.img.x += u.vx * dt; u.img.y = u.y0 + Math.sin(u.t * 1.6) * 90;
      u.halo.setPosition(u.img.x, u.img.y);
      u.fireCd -= dt;
      if (u.fireCd <= 0 && alive && u.img.x > 0 && u.img.x < width) {
        u.fireCd = 1.4;
        const a = Math.random() * Math.PI * 2;
        eshots.push({ img: scene.add.image(u.img.x, u.img.y, 'eshot').setScale(0.6).setDepth(D - 3).setBlendMode(ADD), vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, life: 1.6 });
      }
      for (const r of rocks) if (Phaser.Math.Distance.Between(u.img.x, u.img.y, r.img.x, r.img.y) < r.r + 32) { breakRock(r); killUfo(); break; }
      if (ufo && (ufo.img.x < -80 || ufo.img.x > width + 80)) { ufo.img.destroy(); ufo.halo.destroy(); ufo = null; }
    } else if ((ufoCd -= dt) <= 0) {
      ufoCd = rng.int(14, 22);
      const fromLeft = rng.chance(0.5), y0 = rng.int(220, height - 220);
      const img = scene.add.image(fromLeft ? -50 : width + 50, y0, 'ufo-big').setScale(0.85).setDepth(D - 5);
      scene.tweens.add({ targets: img, angle: 360, duration: 1800, repeat: -1 });
      const halo = scene.add.image(img.x, img.y, 'as-glow').setBlendMode(ADD).setTint(0xff4f6a).setScale(1.3).setAlpha(0.45).setDepth(D - 6);
      ufo = { img, halo, vx: (fromLeft ? 1 : -1) * 140, t: 0, y0, fireCd: 1 };
    }

    if (alive && invuln <= 0) {
      for (const r of rocks) if (Phaser.Math.Distance.Between(ship.x, ship.y, r.img.x, r.img.y) < r.r + SHIP_R - 4) { breakRock(r); shipDown(); break; }
    }
    // the field is clear: a breath, then the next wave (it starts over after wave 7)
    if (!rocks.length && !ufo) {
      waveCd += dt;
      if (waveCd > 2.2) { waveCd = 0; wave = wave >= 7 ? 2 : wave + 1; nextWave(); }
    }
  };

  deal();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}

