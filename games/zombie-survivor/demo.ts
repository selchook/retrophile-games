import Phaser from 'phaser';
import { ensurePixel, rng } from '@core';
import { Z, PROP_SPOTS, addGround, styleProp, addBushes, makeTextures, styleZombie, bloodPool, heroKey, muzzle } from './field';

// The menu's live backdrop: an arcade cabinet's attract mode. A bot plays the survivor in the
// real arena (field.ts: the Play scene's grass, dirt, crates, rocks, bushes, zombies, bullets,
// medkits and blood, where it puts them) against waves that walk and grow as Play's do at wave
// level LVL. The bot kites the horde round the arena, circling away from the nearest zombies and
// round the props, its gun locked on the nearest one (the AUTO-AIM rule); it grabs a medkit when
// hurt and builds the gun up after each wave, and every fifth wave brings the giant. It opens
// mid-wave; when the survivor falls a new arena is dealt quietly. No sound, score or platform
// calls; it moves its pieces itself (no physics world), sits below the menu's vignette (depth
// -50) and stops with the menu.

const D = -200;
const LVL = 4;
const HERO_R = 16;
const HERO_SPEED = 240;

type Img = Phaser.GameObjects.Image;
interface Zed { img: Img; kind: string; hp: number; speed: number; wob: number; r: number }
interface Shot { img: Img; vx: number; vy: number; pierce: number; hits: Zed[] }
interface Kit { img: Img; life: number }
interface Box { x: number; y: number; hw: number; hh: number }

export function hordeDemo(scene: Phaser.Scene): void {
  const { width, height } = scene.scale;
  const px = ensurePixel(scene);
  makeTextures(scene);
  let objs: Phaser.GameObjects.GameObject[] = [];
  let props: Box[] = [];
  let zeds: Zed[] = [];
  let shots: Shot[] = [];
  let kits: Kit[] = [];
  let hero!: Img;
  let gen = 0, clock = 0, hp = 5, invuln = 0, aim = 0, fireCd = 0, rest = 0;
  let wave = 0, toSpawn = 0, spawnCd = 0, nextWave = 0;
  let multi = 1, dmg = 1, rate = 0.32, pierce = 0;
  let homeX = 0, homeY = 0, homeCd = 0, spin = 1;

  /** Pixel sparks under the menu (the core's burst sits on top of everything). */
  const pop = (x: number, y: number, tint: number[], n: number, speed: number): void => {
    const em = scene.add.particles(x, y, px, {
      speed: { min: speed * 0.3, max: speed }, angle: { min: 0, max: 360 }, scale: { start: 2.4, end: 0 },
      lifespan: { min: 200, max: 520 }, tint, emitting: false,
    }).setDepth(D + 15);
    em.explode(n);
    scene.time.delayedCall(700, () => { if (em.active) em.destroy(); });
  };

  /** Pushes a circle at (x, y) of radius r out of the props. */
  const clearProps = (x: number, y: number, r: number): [number, number] => {
    for (const b of props) {
      const nx = Phaser.Math.Clamp(x, b.x - b.hw, b.x + b.hw), ny = Phaser.Math.Clamp(y, b.y - b.hh, b.y + b.hh);
      const d = Math.hypot(x - nx, y - ny);
      if (d < r) {
        if (d > 0.001) { x = nx + ((x - nx) / d) * r; y = ny + ((y - ny) / d) * r; }
        else y = b.y + (y < b.y ? -1 : 1) * (b.hh + r);
      }
    }
    return [x, y];
  };

  const spawnZed = (kind?: string, at?: [number, number]): Zed => {
    if (!kind) {
      const pool = ['walker', 'walker', 'walker', 'runner', 'runner', 'brute'];
      kind = rng.pick(pool);
    }
    const zt = Z[kind];
    let x: number, y: number;
    if (at) [x, y] = at;
    else {
      const side = rng.int(0, 3);
      x = side === 0 ? -40 : side === 1 ? width + 40 : rng.int(0, width);
      y = side === 2 ? -40 : side === 3 ? height + 40 : rng.int(0, height);
    }
    const img = scene.add.image(x, y, 'zombie');
    styleZombie(img, kind, D);
    img.setRotation(Phaser.Math.Angle.Between(x, y, hero.x, hero.y));
    objs.push(img);
    const z: Zed = {
      img, kind, hp: Math.ceil(zt.hp * (1 + (LVL - 1) * 0.12)),
      speed: zt.speed * (1 + Math.min(0.6, LVL * 0.04)) * rng.int(90, 110) / 100, wob: rng.int(0, 100), r: 14 * zt.scale,
    };
    zeds.push(z);
    return z;
  };

  const startWave = (): void => {
    wave++;
    toSpawn = 8 + Math.round(LVL * 4);
    spawnCd = 0.5;
    objs = objs.filter((o) => o.active);
    if (wave % 5 === 0) {
      const at = gen;
      scene.time.delayedCall(1500, () => { if (at === gen && rest <= 0) spawnZed('boss'); });
    }
  };

  /** A new arena, mid-wave: zombies already closing in, the gun built up a little. */
  const build = (): void => {
    gen++;
    for (const o of objs) { scene.tweens.killTweensOf(o); o.destroy(); }
    for (const s of shots) s.img.destroy();
    objs = []; props = []; zeds = []; shots = []; kits = [];
    objs.push(...addGround(scene, width, height, D));
    for (const [sx, sy] of rng.shuffle([...PROP_SPOTS]).slice(0, 5)) {
      const img = scene.add.image(sx + rng.int(-30, 30), sy + rng.int(-20, 20), rng.pick(['crate', 'rock']));
      styleProp(img, D);
      objs.push(img);
      props.push({ x: img.x, y: img.y, hw: img.displayWidth * 0.425, hh: img.displayHeight * 0.425 });
    }
    objs.push(...addBushes(scene, width, height, D));
    homeX = rng.pick([0.17, 0.83]) * width; homeY = height * 0.5; homeCd = rng.int(8, 12); spin = rng.pick([1, -1]);
    hero = scene.add.image(homeX, homeY, 'hero-gun').setDepth(D + 10).setScale(1.3);
    objs.push(hero);
    hp = 5; invuln = 0; fireCd = 0; rest = 0; clock = 0;
    wave = rng.int(2, 4); multi = wave >= 3 ? 2 : 1; dmg = 1 + (wave >= 4 ? 1 : 0); rate = 0.26; pierce = 0;
    hero.setTexture(heroKey(multi, dmg));
    // the wave is under way: a ring of zombies walking in, a few still to come
    for (let i = 0; i < 9; i++) {
      const a = rng.int(0, 628) / 100, r = rng.int(330, 620);
      const x = Phaser.Math.Clamp(homeX + Math.cos(a) * r, -30, width + 30), y = Phaser.Math.Clamp(homeY + Math.sin(a) * r, -30, height + 30);
      spawnZed(undefined, clearProps(x, y, 30));
    }
    aim = Phaser.Math.Angle.Between(hero.x, hero.y, zeds[0].img.x, zeds[0].img.y);
    toSpawn = 8; spawnCd = 1; nextWave = 0;
    for (let i = 0; i < 4; i++) objs.push(bloodPool(scene, rng.int(120, width - 120), rng.int(120, height - 120), 1.25, D));
  };

  const dropKit = (x: number, y: number): void => {
    const img = scene.add.image(x, y, 'zs-medkit').setDepth(D + 7).setScale(0);
    scene.tweens.add({ targets: img, scale: 0.9, duration: 300, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: img, angle: 10, yoyo: true, repeat: -1, duration: 400 });
    objs.push(img);
    kits.push({ img, life: 9 });
  };

  const killZed = (z: Zed): void => {
    const boss = z.kind === 'boss';
    pop(z.img.x, z.img.y, [0x8a1c1c, 0x5a0f0f, 0x6b8e4e], boss ? 50 : 14, boss ? 420 : 240);
    objs.push(bloodPool(scene, z.img.x, z.img.y, Z[z.kind].scale, D));
    if (boss || rng.chance(0.05)) dropKit(z.img.x, z.img.y);
    scene.tweens.killTweensOf(z.img);
    z.img.destroy();
    zeds = zeds.filter((o) => o !== z);
  };

  const hitZed = (s: Shot, z: Zed): void => {
    s.hits.push(z);
    const a = Phaser.Math.Angle.Between(hero.x, hero.y, z.img.x, z.img.y), kb = z.kind === 'boss' ? 4 : 14;
    z.img.x += Math.cos(a) * kb; z.img.y += Math.sin(a) * kb;
    z.hp -= dmg;
    pop(z.img.x, z.img.y, [0x8a1c1c, 0x5a0f0f], 5, 160);
    if (z.hp <= 0) { killZed(z); return; }
    z.img.setTintFill(0xffffff);
    const at = gen;
    scene.time.delayedCall(50, () => { if (at === gen && z.img.active) z.img.setTint(Z[z.kind].tint); });
  };

  const fire = (): void => {
    for (let i = 0; i < multi; i++) {
      const a = aim + (i - (multi - 1) / 2) * 0.13;
      const tip = muzzle(hero.x, hero.y, aim);
      const img = scene.add.image(tip.x, tip.y, 'zs-bullet').setRotation(a).setDepth(D + 8);
      shots.push({ img, vx: Math.cos(a) * 900, vy: Math.sin(a) * 900, pierce, hits: [] });
    }
    pop(hero.x + Math.cos(aim) * 38, hero.y + Math.sin(aim) * 38, [0xffd23f, 0xffffff], 3, 120);
  };

  const bitten = (z: Zed): void => {
    hp -= z.kind === 'boss' ? 2 : 1;
    invuln = 1;
    const a = Phaser.Math.Angle.Between(z.img.x, z.img.y, hero.x, hero.y);
    hero.x += Math.cos(a) * 30; hero.y += Math.sin(a) * 30;
    pop(hero.x, hero.y, [0xec3013], 10, 200);
    if (hp > 0) return;
    // the survivor falls; a new arena in a moment
    hero.setTint(0x555555).setAlpha(1);
    scene.tweens.add({ targets: hero, angle: hero.angle + 90, alpha: 0.4, duration: 600 });
    rest = 2.6;
  };

  /** A built-up gun after each cleared wave, as the upgrade cards would. */
  const upgrade = (): void => {
    const pick = rng.pick(['multi', 'dmg', 'rate', 'pierce']);
    if (pick === 'multi' && multi < 4) multi++;
    else if (pick === 'dmg' && dmg < 4) dmg++;
    else if (pick === 'pierce' && pierce < 2) pierce++;
    else rate = Math.max(0.12, rate * 0.8);
    hero.setTexture(heroKey(multi, dmg));
    pop(hero.x, hero.y, [0x5dff7a, 0xffd23f], 24, 280);
  };

  /** The bot: away from the nearest zombies, circling, round the props, towards its side and medkits. */
  const steer = (dt: number): void => {
    let fx = 0, fy = 0;
    for (const z of zeds) {
      const dx = hero.x - z.img.x, dy = hero.y - z.img.y, d = Math.hypot(dx, dy);
      const reach = 300 + z.r * 2;
      if (d > reach || d < 0.001) continue;
      const w = ((reach - d) / reach) ** 2 * (z.kind === 'boss' ? 3 : 1);
      fx += (dx / d) * w; fy += (dy / d) * w;
    }
    const threat = Math.hypot(fx, fy);
    // circle round the horde rather than straight away from it
    let vx = fx - spin * fy * 0.9, vy = fy + spin * fx * 0.9;
    // home side, or a medkit when hurt
    let gx = homeX, gy = homeY;
    if (hp < 5) {
      let best: Kit | null = null, bd = 380;
      for (const k of kits) { const d = Phaser.Math.Distance.Between(hero.x, hero.y, k.img.x, k.img.y); if (d < bd) { bd = d; best = k; } }
      if (best) { gx = best.img.x; gy = best.img.y; }
    }
    const gd = Phaser.Math.Distance.Between(hero.x, hero.y, gx, gy);
    if (gd > 30) { const k = Math.min(1, gd / 200) * (threat > 0.4 ? 0.35 : 0.8); vx += ((gx - hero.x) / gd) * k; vy += ((gy - hero.y) / gd) * k; }
    // the edges push back
    const m = 110;
    if (hero.x < m) vx += ((m - hero.x) / m) * 1.6;
    if (hero.x > width - m) vx -= ((hero.x - width + m) / m) * 1.6;
    if (hero.y < m) vy += ((m - hero.y) / m) * 1.6;
    if (hero.y > height - m) vy -= ((hero.y - height + m) / m) * 1.6;
    const len = Math.hypot(vx, vy);
    if (len > 0.12) {
      const sp = HERO_SPEED * Math.min(1, len * 1.4);
      let x = hero.x + (vx / len) * sp * dt, y = hero.y + (vy / len) * sp * dt;
      [x, y] = clearProps(x, y, HERO_R + 4);
      hero.setPosition(Phaser.Math.Clamp(x, 24, width - 24), Phaser.Math.Clamp(y, 24, height - 24));
    }
    // AUTO-AIM: the nearest on-screen zombie within 520 px
    let target: Zed | null = null, bd = 520;
    for (const z of zeds) {
      if (z.img.x < -10 || z.img.x > width + 10 || z.img.y < -10 || z.img.y > height + 10) continue;
      const d = Phaser.Math.Distance.Between(z.img.x, z.img.y, hero.x, hero.y);
      if (d < bd) { bd = d; target = z; }
    }
    if (target) aim = Phaser.Math.Angle.RotateTo(aim, Phaser.Math.Angle.Between(hero.x, hero.y, target.img.x, target.img.y), 14 * dt);
    hero.setRotation(aim);
    fireCd -= dt;
    if (target && fireCd <= 0) { fire(); fireCd = rate; }
    // medkits
    for (const k of [...kits]) {
      k.life -= dt;
      const got = Phaser.Math.Distance.Between(hero.x, hero.y, k.img.x, k.img.y) < 34;
      if (!got && k.life > 0) continue;
      if (got) { hp = Math.min(5, hp + 1); pop(k.img.x, k.img.y, [0x5dff7a, 0xffffff], 14, 200); }
      scene.tweens.killTweensOf(k.img);
      k.img.destroy();
      kits = kits.filter((o) => o !== k);
    }
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    if (rest > 0) {
      rest -= dt;
      if (rest <= 0) build();
      return;
    }
    clock += dt;
    invuln = Math.max(0, invuln - dt);
    homeCd -= dt;
    if (homeCd <= 0) { homeCd = rng.int(8, 13); homeX = homeX < width / 2 ? width * 0.83 : width * 0.17; homeY = height * rng.int(35, 65) / 100; spin = -spin; }
    steer(dt);
    hero.setAlpha(invuln > 0 && Math.floor(clock * 14) % 2 ? 0.4 : 1);

    // the horde shambles at the survivor, round the props and each other
    for (const z of zeds) {
      const a = Phaser.Math.Angle.Between(z.img.x, z.img.y, hero.x, hero.y);
      const wob = Math.sin(clock * 3 + z.wob) * 0.35;
      let x = z.img.x + Math.cos(a + wob) * z.speed * dt, y = z.img.y + Math.sin(a + wob) * z.speed * dt;
      for (const o of zeds) {
        if (o === z) continue;
        const d = Phaser.Math.Distance.Between(x, y, o.img.x, o.img.y), min = (z.r + o.r) * 0.9;
        if (d < min && d > 0.001) { x += ((x - o.img.x) / d) * (min - d) * 0.5; y += ((y - o.img.y) / d) * (min - d) * 0.5; }
      }
      [x, y] = clearProps(x, y, z.r);
      z.img.setPosition(x, y).setRotation(a);
      if (invuln <= 0 && Phaser.Math.Distance.Between(x, y, hero.x, hero.y) < z.r + HERO_R) { bitten(z); if (rest > 0) return; }
    }

    // bullets: props, zombies, the edge
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.img.x += s.vx * dt; s.img.y += s.vy * dt;
      const { x, y } = s.img;
      let gone = x < -30 || x > width + 30 || y < -30 || y > height + 30;
      if (!gone && props.some((b) => Math.abs(x - b.x) < b.hw && Math.abs(y - b.y) < b.hh)) { pop(x, y, [0xd9a066], 4, 120); gone = true; }
      if (!gone) for (const z of [...zeds]) {
        if (s.hits.includes(z) || Phaser.Math.Distance.Between(x, y, z.img.x, z.img.y) > z.r + 6) continue;
        hitZed(s, z);
        if (s.pierce <= 0) { gone = true; break; }
        s.pierce--;
      }
      if (gone) { s.img.destroy(); shots.splice(i, 1); }
    }

    // waves
    if (toSpawn > 0) {
      spawnCd -= dt;
      if (spawnCd <= 0) { toSpawn--; spawnZed(); spawnCd = Math.max(0.18, 1.0 - LVL * 0.07) * rng.int(60, 140) / 100; }
    } else if (!zeds.length) {
      if (nextWave === 0) upgrade();
      nextWave += dt;
      if (nextWave > 2.2) { nextWave = 0; startWave(); }
    }
  };

  build();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
