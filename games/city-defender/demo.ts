import Phaser from 'phaser';
import { ensurePixel, rng } from '@core';
import {
  GROUND_Y, buildWorld, firingBase, shotSpeed, drawTrails, stepBlast, newBlast,
  type Site, type Missile, type Interceptor, type Blast,
} from './field';
import { FW as width, FH as height, menuFrame, sidePanels } from './frame';
import { paintSides } from './sides';

// The menu's live backdrop: an arcade cabinet's attract mode. The real battlefield (field.ts,
// where the Play scene puts it) under the Play scene's waves: salvos of warheads at its pace and
// speed, some splitting in two from wave 3, aimed at the cities and the bases. A simple bot moves
// the crosshair: it picks the warhead closest to impact that no blast covers yet, leads it by the
// interceptor's flight time and fires from the nearest base with interceptors left, so its blasts
// catch warheads and set off chain reactions. A cleared wave reloads the bases and the next comes
// in; once every city is ruined it starts over quietly with all six standing. It opens mid-wave.
// No sound, no score, no platform calls; everything sits below the menu's vignette (depth -50)
// and stops with the menu.

const D = -100;
const AMMO = 10, BLAST = 78;

export function defenderDemo(scene: Phaser.Scene): void {
  // landscape frames the field in the middle as in the Play scene (frame.ts), the bunker wall beside it
  const framing = menuFrame(scene);
  if (framing.land) sidePanels(scene, 'cd-sides-menu', framing.screen, -60, (c, w, h, f) => paintSides(c, w, h, f, false)).setData('screen', true);
  const sites: Site[] = buildWorld(scene, D - 10, AMMO);
  const gfx = scene.add.graphics().setDepth(D);
  const cross = scene.add.image(width / 2, height * 0.45, 'crosshair').setDepth(D + 2).setAlpha(0.9);
  const px = ensurePixel(scene);

  let missiles: Missile[] = [], shots: Interceptor[] = [], blasts: Blast[] = [];
  let wave = 1, toSpawn = 0, spawnCd = 0, clock = 0, fireCd = 0, pause = 0, quiet = false;

  const lvl = (): number => wave;

  const pop = (x: number, y: number, tint: number[], n: number, speed: number): void => {
    if (quiet) return;
    const em = scene.add.particles(x, y, px, {
      speed: { min: speed * 0.3, max: speed }, angle: { min: 0, max: 360 }, scale: { start: 2.2, end: 0 },
      lifespan: { min: 250, max: 650 }, tint, emitting: false,
    }).setDepth(D + 3);
    em.explode(n);
    scene.time.delayedCall(900, () => em.destroy());
  };

  const blast = (x: number, y: number, player: boolean, max = BLAST, chain = 0): void => {
    blasts.push(newBlast(x, y, player, max, chain));
    pop(x, y, player ? [0xffffff, 0xffd23f, 0x3ee6ff] : [0xec3013, 0xff7b00, 0xffd23f], player ? 14 : 22, 220);
  };

  /** The Play scene's warhead: its target choice, speed and split chance. */
  const spawnMissile = (x0?: number, y0?: number): void => {
    const alive = sites.filter((s) => s.alive);
    const pool = alive.length ? alive : sites;
    const cities = pool.filter((s) => s.kind === 'city');
    const tgt = cities.length && rng.chance(0.72) ? rng.pick(cities) : rng.pick(pool);
    const sx = x0 ?? rng.int(20, width - 20), sy = y0 ?? 60;
    const tx = tgt.x + rng.int(-10, 10), ty = GROUND_Y - 10;
    const speed = Math.min(240, 66 + lvl() * 13) * (0.85 + Math.random() * 0.3);
    const a = Math.atan2(ty - sy, tx - sx);
    const canSplit = x0 === undefined && lvl() >= 3 && rng.chance(Math.min(0.35, 0.08 + lvl() * 0.03));
    const head = scene.add.image(sx, sy, 'warhead').setScale(0.35).setDepth(D + 1);
    missiles.push({ x0: sx, y0: sy, x: sx, y: sy, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, ty, target: tgt, splitAt: canSplit ? rng.int(300, 650) : Infinity, head });
  };

  const startWave = (): void => {
    for (const s of sites) if (s.kind === 'base') { s.alive = true; s.ammo = AMMO; s.img.setVisible(true); s.gun!.setVisible(true); }
    toSpawn = Math.min(34, 8 + Math.round(lvl() * 3));
    spawnCd = 1.2;
  };

  const clearAll = (): void => {
    for (const m of missiles) m.head.destroy();
    for (const s of shots) s.marker.destroy();
    missiles = []; shots = []; blasts = [];
  };

  /** A fresh run already under way: wave 4-7, all six cities standing, the first salvos falling. */
  const deal = (): void => {
    clearAll();
    for (const s of sites) if (s.kind === 'city') { s.alive = true; s.img.setTexture('city').setScale(1); }
    wave = rng.int(4, 7); pause = 0; fireCd = 0;
    startWave();
    quiet = true;
    for (let k = 0; k < 150; k++) tick(1 / 30);
    quiet = false;
  };

  const impact = (m: Missile): void => {
    const s = m.target;
    blast(m.x, GROUND_Y - 14, false, 46);
    if (!s.alive) return;
    s.alive = false;
    pop(s.x, GROUND_Y - 24, [0xec3013, 0xffd23f, 0x5d8af0, 0x888888], 40, 360);
    if (s.kind === 'city') s.img.setTexture('ruin');
    else { s.ammo = 0; s.img.setVisible(false); s.gun!.setVisible(false); }
  };

  /** Where an interceptor from the firing base meets the warhead, or null when it is too low. */
  const lead = (m: Missile): { x: number; y: number } | null => {
    const base = firingBase(sites, m.x);
    if (!base) return null;
    const sp = shotSpeed(base);
    let t = 0.3, x = m.x, y = m.y;
    for (let k = 0; k < 4; k++) {
      x = m.x + m.vx * t; y = m.y + m.vy * t;
      t = Phaser.Math.Distance.Between(base.x, GROUND_Y - 80, x, y) / sp + 0.12;
    }
    return y < GROUND_Y - 90 ? { x, y } : null;
  };

  /** The bot: the crosshair glides to the most urgent uncovered warhead's meeting point and fires. */
  const bot = (dt: number): void => {
    fireCd -= dt;
    const covered = (x: number, y: number): boolean =>
      shots.some((s) => Phaser.Math.Distance.Between(s.tx, s.ty, x, y) < BLAST * 0.9) ||
      blasts.some((b) => b.player && b.t < b.grow + b.hold && Phaser.Math.Distance.Between(b.x, b.y, x, y) < b.max * 0.9);
    let aim: { x: number; y: number } | null = null, best = -Infinity;
    for (const m of missiles) {
      // it lets them come down into view first, so the trails cross the screen
      if (m.y < 430) continue;
      const p = lead(m);
      if (!p || covered(p.x, p.y)) continue;
      if (m.y > best) { best = m.y; aim = p; }
    }
    const tx = aim ? aim.x : width / 2, ty = aim ? aim.y : height * 0.45;
    const dx = tx - cross.x, dy = ty - cross.y, len = Math.hypot(dx, dy);
    const step = Math.min(len, 1500 * dt);
    if (len > 0.5) cross.setPosition(cross.x + (dx / len) * step, cross.y + (dy / len) * step);
    if (aim && len < 16 && fireCd <= 0) { launch(cross.x, cross.y); fireCd = 0.35; }
  };

  const launch = (tx: number, ty: number): void => {
    ty = Math.min(ty, GROUND_Y - 90);
    const b = firingBase(sites, tx);
    if (!b) return;
    b.ammo--;
    const x0 = b.x, y0 = GROUND_Y - 80;
    const a = Math.atan2(ty - y0, tx - x0), speed = shotSpeed(b);
    b.gun!.setRotation(a + Math.PI / 2);
    const marker = scene.add.image(tx, ty, 'marker').setScale(0.5).setDepth(D + 1);
    shots.push({ x0, y0, x: x0, y: y0, tx, ty, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, marker });
  };

  /** One tick of the Play scene's loop, the bot's hand on the crosshair. */
  function tick(dt: number): void {
    clock += dt;
    if (pause > 0) {
      pause -= dt;
      if (pause <= 0) { if (sites.some((s) => s.kind === 'city' && s.alive)) { wave = wave >= 10 ? 4 : wave + 1; startWave(); } else deal(); }
    } else bot(dt);
    cross.setScale(1 + Math.sin(clock * 8) * 0.06);

    if (toSpawn > 0 && pause <= 0) {
      spawnCd -= dt;
      if (spawnCd <= 0) {
        const salvo = Math.min(toSpawn, rng.int(1, Math.min(4, 1 + Math.floor(lvl() / 2))));
        for (let i = 0; i < salvo; i++) spawnMissile();
        toSpawn -= salvo;
        spawnCd = Math.max(0.9, 3.2 - lvl() * 0.18) * (0.6 + Math.random() * 0.6);
      }
    }
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.x += s.vx * dt; s.y += s.vy * dt;
      s.marker.angle += 300 * dt;
      if ((s.vy < 0 && s.y <= s.ty) || (s.vy >= 0 && s.y >= s.ty) || Phaser.Math.Distance.Between(s.x, s.y, s.tx, s.ty) < 12) {
        s.marker.destroy();
        shots.splice(i, 1);
        blast(s.tx, s.ty, true);
      }
    }
    for (let i = missiles.length - 1; i >= 0; i--) {
      const m = missiles[i];
      m.x += m.vx * dt; m.y += m.vy * dt;
      m.head.setPosition(m.x, m.y).angle += 300 * dt;
      if (m.y >= m.splitAt) { m.splitAt = Infinity; for (let k = 0; k < 2; k++) spawnMissile(m.x, m.y); }
      if (m.y >= m.ty) { impact(m); m.head.destroy(); missiles.splice(i, 1); }
    }
    for (let i = blasts.length - 1; i >= 0; i--) {
      const b = blasts[i];
      const live = stepBlast(b, dt);
      if (b.player && b.r > 6) {
        for (let j = missiles.length - 1; j >= 0; j--) {
          const m = missiles[j];
          if (Phaser.Math.Distance.Between(b.x, b.y, m.x, m.y) > b.r) continue;
          b.kills++;
          const mx = m.x, my = m.y;
          m.head.destroy(); missiles.splice(j, 1);
          blast(mx, my, true, 44, b.chain + 1);
        }
      }
      if (!live) blasts.splice(i, 1);
    }
    if (!quiet) drawTrails(gfx, missiles, shots, blasts, clock);
    // the wave is over (or every city is gone): a short break, then the next wave or a new run
    if (pause <= 0 && ((toSpawn === 0 && !missiles.length && !shots.length && !blasts.length) || !sites.some((s) => s.kind === 'city' && s.alive))) pause = 1.6;
  }

  const update = (_t: number, delta: number): void => tick(Math.min(0.05, delta / 1000));

  deal();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
