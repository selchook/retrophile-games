import Phaser from 'phaser';
import { ensurePixel, rng } from '@core';
import { ENEMY_COLORS, SHIP_Y, SpaceView, makeShip } from './field';
import { FW, FH, menuFrame, sidePanels } from './frame';
import { paintSides } from './sides';

// The menu's live backdrop: an arcade cabinet's attract mode. Waves of the game's own enemies and
// meteors come down through the real scrolling space (field.ts, where the Play scene puts it) in
// the Play scene's three formations, firing aimed lasers, and a simple bot flies the red fighter:
// it lines up under a target (firing is automatic, as in play), slips away from lasers and
// rammers it sees coming and grabs the power-ups that drop. It opens mid-wave, sends the next wave
// when one is through, and after three lost ships starts over quietly. No sound, no score, no
// platform calls; everything sits below the menu's vignette (depth -50) and stops with the menu.

const D = -100;
const ADD = Phaser.BlendModes.ADD;
type Img = Phaser.GameObjects.Image;
interface Foe { img: Img; hp: number; meteor: boolean; t: number; pattern: number; x0: number; vx: number; vy: number; spin: number }
interface Bolt { img: Img; vx: number; vy: number }

export function blasterDemo(scene: Phaser.Scene): void {
  // the field's own size; landscape frames it in the middle as in the Play scene (frame.ts), with
  // the space and the hull rails beside it
  const width = FW, height = FH;
  const frame = menuFrame(scene);
  if (frame.land) sidePanels(scene, 'sb-sides-menu', frame.screen, -60, (c, w, h, f) => paintSides(c, w, h, f, false)).setData('screen', true);
  const space = new SpaceView(scene, D - 20, height * 0.32);
  const home = height * SHIP_Y;
  const ship = makeShip(scene, width / 2, home, D);
  const shieldFx = scene.add.image(0, 0, 'shield').setDepth(D + 1).setScale(0.9).setVisible(false);
  const px = ensurePixel(scene);

  let foes: Foe[] = [], lasers: Bolt[] = [], shots: Bolt[] = [], items: Bolt[] = [];
  let queue: { at: number; spawn: () => void }[] = [];
  let clock = 0, wave = 3, warp = 1, fireCd = 0, waveCd = 0;
  let dead = 0, invuln = 0, hits = 0, double = 0, shield = 0, rest = 0;

  const lvl = (): number => wave;

  const pop = (x: number, y: number, tint: number[], n: number, speed: number): void => {
    const em = scene.add.particles(x, y, px, {
      speed: { min: speed * 0.3, max: speed }, angle: { min: 0, max: 360 }, scale: { start: 2.2, end: 0 },
      lifespan: { min: 250, max: 650 }, tint, emitting: false,
    }).setDepth(D + 5);
    em.explode(n);
    scene.time.delayedCall(900, () => em.destroy());
  };
  const glow = (x: number, y: number, tint: number, scale: number, ms: number): void => {
    const g = scene.add.image(x, y, 'sb-glow').setBlendMode(ADD).setTint(tint).setScale(scale * 0.4).setDepth(D + 4);
    scene.tweens.add({ targets: g, scale, alpha: 0, duration: ms, ease: 'Quad.easeOut', onComplete: () => g.destroy() });
  };
  const ring = (x: number, y: number, tint: number, scale: number, ms: number): void => {
    const r = scene.add.image(x, y, 'sb-ring').setBlendMode(ADD).setTint(tint).setScale(0.1).setDepth(D + 4);
    scene.tweens.add({ targets: r, scale, alpha: 0, duration: ms, ease: 'Cubic.easeOut', onComplete: () => r.destroy() });
  };

  /** The Play scene's wave: its ship count, spawn rhythm, formation, tiers, speeds and meteors. */
  const nextWave = (): void => {
    const n = 4 + Math.min(10, Math.round(lvl() * 2));
    const pattern = wave % 3;
    for (let i = 0; i < n; i++) {
      queue.push({
        at: clock + (i * Math.max(180, 450 - lvl() * 20)) / 1000, spawn: () => {
          const tier = Math.min(3, 1 + Math.floor(rng.int(0, lvl()) / 3));
          const x = pattern === 0 ? rng.int(60, width - 60) : pattern === 1 ? 80 + ((i * 110) % (width - 160)) : width / 2 + Math.sin(i) * (width / 2 - 80);
          const img = scene.add.image(x, -60, `enemy-${rng.pick(ENEMY_COLORS)}${tier}`).setAngle(180).setScale(0.75).setDepth(D - 6);
          foes.push({ img, hp: tier, meteor: false, t: 0, pattern, x0: x, vx: 0, vy: 110 + lvl() * 12 + rng.int(0, 60), spin: 0 });
        },
      });
    }
    for (let i = 0; i < Math.min(6, lvl()); i++) {
      queue.push({
        at: clock + rng.int(0, 4000) / 1000, spawn: () => {
          const big = rng.chance(0.4);
          const img = scene.add.image(rng.int(40, width - 40), -80, big ? 'meteor-big' : 'meteor-med').setDepth(D - 6);
          foes.push({ img, hp: big ? 4 : 2, meteor: true, t: 0, pattern: -1, x0: 0, vx: rng.int(-60, 60), vy: rng.int(160, 260), spin: rng.int(-90, 90) });
        },
      });
    }
    queue.sort((a, b) => a.at - b.at);
    scene.tweens.addCounter({ from: 6, to: 1, duration: 1100, ease: 'Cubic.easeOut', onUpdate: (tw) => { warp = tw.getValue() ?? 1; } });
  };

  const clearAll = (): void => {
    for (const list of [foes, lasers, shots, items]) for (const o of list) o.img.destroy();
    foes = []; lasers = []; shots = []; items = []; queue = [];
  };

  /** A fresh run that is already under way: wave 2-4, its first ships on screen. */
  const deal = (): void => {
    clearAll();
    wave = rng.int(2, 4); hits = 0; dead = 0; invuln = 0; double = 0; shield = 0; waveCd = 0;
    ship.setPosition(width / 2, home).setVisible(true).setAlpha(1);
    nextWave();
    // run the wave's first seconds without the bot, so the first frame already has ships in it
    for (let k = 0; k < 75; k++) advance(1 / 30);
  };

  const kill = (f: Foe): void => {
    const { x, y } = f.img;
    if (f.meteor) {
      pop(x, y, [0xb5651d, 0x888888, 0xd9b38c], 18, 260);
      glow(x, y, 0xd9a066, 1.4, 300);
    } else {
      pop(x, y, [0xffd23f, 0xec3013, 0xffffff], 30, 380);
      glow(x, y, 0xffa040, 2, 380);
      glow(x, y, 0xffffff, 0.9, 160);
      ring(x, y, 0xffd2a0, 1.6, 360);
    }
    if (rng.chance(0.08)) {
      const bolt = rng.chance(0.5);
      items.push({ img: scene.add.image(x, y, bolt ? 'pu-bolt' : 'pu-shield').setDepth(D - 5), vx: 0, vy: 160 });
    }
    f.img.destroy();
    foes.splice(foes.indexOf(f), 1);
  };

  const shipDown = (): void => {
    pop(ship.x, ship.y, [0xec3013, 0xffd23f], 60, 500);
    glow(ship.x, ship.y, 0xffa040, 2.4, 420);
    ring(ship.x, ship.y, 0xffd2a0, 2, 400);
    ship.setVisible(false); shieldFx.setVisible(false);
    for (const s of shots) s.img.destroy();
    shots = [];
    double = 0; shield = 0;
    hits++;
    if (hits >= 3) rest = 1.8; else dead = 1.2;
  };

  const hurt = (): void => {
    if (invuln > 0 || !ship.visible) return;
    if (shield > 0) { shield = 0; invuln = 1; ring(ship.x, ship.y, 0x3ea8ff, 2.4, 420); return; }
    shipDown();
  };

  /** Moves everything one tick; the bot, the guns and the hits only when `live`. */
  function advance(dt: number, live = false): void {
    clock += dt;
    while (queue.length && queue[0].at <= clock) queue.shift()!.spawn();
    for (const f of foes.slice()) {
      f.t += dt;
      f.img.y += f.vy * dt;
      if (f.meteor) { f.img.x += f.vx * dt; f.img.angle += f.spin * dt; } else if (f.pattern === 2) f.img.x = f.x0 + Math.sin(f.t * 2.2) * 90;
      if (live && !f.meteor && ship.visible && f.img.y > 0 && f.img.y < height * 0.6 && rng.chance(dt * (0.15 + lvl() * 0.03))) {
        const a = Phaser.Math.Angle.Between(f.img.x, f.img.y, ship.x, ship.y);
        const img = scene.add.image(f.img.x, f.img.y + 30, 'elaser').setBlendMode(ADD).setRotation(a - Math.PI / 2).setDepth(D - 4);
        shots.push({ img, vx: Math.cos(a) * 320, vy: Math.sin(a) * 320 });
      }
      if (f.img.y > height + 100) { f.img.destroy(); foes.splice(foes.indexOf(f), 1); }
    }
  }

  /** The bot: steer away from what is coming, else line up under the lowest ship near it. */
  const bot = (dt: number): void => {
    let rx = 0, ry = 0;
    const threat = (x: number, y: number, vx: number, vy: number, reach: number): void => {
      // where it will be a moment from now, and how close that passes
      for (const ahead of [0, 0.25, 0.5]) {
        const dx = ship.x - (x + vx * ahead), dy = ship.y - (y + vy * ahead), d = Math.hypot(dx, dy);
        if (d < reach) { rx += (dx || rng.int(-1, 1)) / (d + 1) * (reach - d); ry += dy / (d + 1) * (reach - d) * 0.4; }
      }
    };
    for (const s of shots) threat(s.img.x, s.img.y, s.vx, s.vy, 90);
    for (const f of foes) threat(f.img.x, f.img.y, f.meteor ? f.vx : 0, f.vy, f.meteor ? 120 : 100);
    let tx: number, ty = home;
    if (Math.hypot(rx, ry) > 20) {
      tx = ship.x + Math.sign(rx || 1) * 160;
      ty = ship.y + Phaser.Math.Clamp(ry, -80, 80);
      if (tx < 60 || tx > width - 60) tx = ship.x - Math.sign(rx || 1) * 160;
    } else {
      const item = items.find((i) => i.img.y > height * 0.45 && Math.abs(i.img.x - ship.x) < 260);
      const targets = foes.filter((f) => f.img.y > 20 && f.img.y < ship.y - 160);
      const target = targets.sort((a, b) => (b.img.y - Math.abs(b.img.x - ship.x) * 0.8) - (a.img.y - Math.abs(a.img.x - ship.x) * 0.8))[0];
      tx = item ? item.img.x : target ? target.img.x : width / 2;
      if (item) ty = Math.max(home - 60, item.img.y);
    }
    const dx = Phaser.Math.Clamp(tx, 40, width - 40) - ship.x, dy = Phaser.Math.Clamp(ty, height * 0.6, height - 80) - ship.y;
    const len = Math.hypot(dx, dy), sp = Math.min(560, len * 6);
    if (len > 1) { ship.x += (dx / len) * sp * dt; ship.y += (dy / len) * sp * dt; }
    fireCd -= dt;
    if (fireCd <= 0) {
      fireCd = 0.18;
      for (const o of double > 0 ? [-22, 22] : [0]) {
        lasers.push({ img: scene.add.image(ship.x + o, ship.y - 50, 'laser').setBlendMode(ADD).setDepth(D - 3), vx: 0, vy: -950 });
        const m = scene.add.image(ship.x + o, ship.y - 46, 'sb-glow').setBlendMode(ADD).setTint(0xff6a4d).setScale(0.32).setDepth(D + 2);
        scene.tweens.add({ targets: m, scale: 0.12, alpha: 0, duration: 90, onComplete: () => m.destroy() });
      }
    }
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    space.scroll(dt, warp);
    if (rest > 0) {
      rest -= dt;
      advance(dt);
      ship.update(dt);
      if (rest <= 0) deal();
      return;
    }
    advance(dt, true);
    invuln = Math.max(0, invuln - dt);
    double = Math.max(0, double - dt);
    shield = Math.max(0, shield - dt);
    if (dead > 0) {
      dead -= dt;
      if (dead <= 0) { ship.setPosition(width / 2, home).setVisible(true); invuln = 2; ring(ship.x, ship.y, 0x3ea8ff, 3, 600); }
    } else if (ship.visible) bot(dt);
    ship.update(dt);
    ship.setAlpha(invuln > 0 && shield <= 0 ? (Math.floor(clock * 12) % 2 ? 0.3 : 1) : 1);
    shieldFx.setVisible(ship.visible && shield > 0).setPosition(ship.x, ship.y).setRotation(ship.root.rotation).setAlpha(0.75 + 0.25 * Math.sin(clock * 11));

    for (const l of lasers.slice()) {
      l.img.y += l.vy * dt;
      let hit = l.img.y < -60;
      if (!hit) for (const f of foes) {
        if (Math.abs(f.img.x - l.img.x) < f.img.displayWidth * 0.45 && Math.abs(f.img.y - l.img.y) < f.img.displayHeight * 0.5) {
          hit = true;
          const fx = scene.add.image(l.img.x, l.img.y - 10, 'impact').setBlendMode(ADD).setDepth(D + 3).setScale(0.6).setAngle(rng.int(0, 90));
          scene.tweens.add({ targets: fx, scale: 1.2, alpha: 0, duration: 140, onComplete: () => fx.destroy() });
          if (--f.hp <= 0) kill(f);
          else { f.img.setTintFill(0xffffff); scene.time.delayedCall(60, () => f.img.active && f.img.clearTint()); }
          break;
        }
      }
      if (hit) { l.img.destroy(); lasers.splice(lasers.indexOf(l), 1); }
    }
    for (const s of shots.slice()) {
      s.img.x += s.vx * dt; s.img.y += s.vy * dt;
      const out = s.img.y > height + 60 || s.img.y < -60 || s.img.x < -60 || s.img.x > width + 60;
      const hit = !out && ship.visible && Math.abs(s.img.x - ship.x) < 30 && Math.abs(s.img.y - ship.y) < 30;
      if (out || hit) { s.img.destroy(); shots.splice(shots.indexOf(s), 1); }
      if (hit) hurt();
    }
    for (const i of items.slice()) {
      i.img.y += i.vy * dt;
      i.img.angle = Math.sin(clock * 6) * 12;
      const got = ship.visible && Math.abs(i.img.x - ship.x) < 50 && Math.abs(i.img.y - ship.y) < 50;
      if (got) {
        const bolt = i.img.texture.key === 'pu-bolt';
        if (bolt) double = 10; else shield = 8;
        ring(i.img.x, i.img.y, bolt ? 0xff5a4d : 0x3ea8ff, 1.6, 360);
        glow(ship.x, ship.y, bolt ? 0xff5a4d : 0x3ea8ff, 2.2, 420);
      }
      if (got || i.img.y > height + 60) { i.img.destroy(); items.splice(items.indexOf(i), 1); }
    }
    if (ship.visible && invuln <= 0) {
      for (const f of foes) {
        if (Math.abs(f.img.x - ship.x) < f.img.displayWidth * 0.4 + 26 && Math.abs(f.img.y - ship.y) < f.img.displayHeight * 0.4 + 20) { kill(f); hurt(); break; }
      }
    }
    // the wave is through: a short break, then the next (it starts over after wave 8)
    if (!queue.length && !foes.length) {
      waveCd += dt;
      if (waveCd > 1.2) { waveCd = 0; wave = wave >= 8 ? 2 : wave + 1; nextWave(); }
    }
  };

  deal();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
