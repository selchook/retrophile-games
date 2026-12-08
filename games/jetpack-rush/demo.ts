import Phaser from 'phaser';
import {
  W, CEIL, FLOOR, HERO_SCALE, HERO_ORIGIN_Y, HERO_X, GRAVITY, THRUST, MAX_UP, MAX_DOWN, PX_PER_M, COIN_GAP, PATTERNS,
  makeLabTextures, addCorridor, beamKinks, drawBeam, segDist,
} from './art';

// The menu's live backdrop, an arcade cabinet's attract mode: a bot flies the player's character
// down the real lab corridor (the Play scene's wall, floor, orbs, beams, coins, missiles, warning
// icons and shield gem, at the Play scene's places). It flies the Play scene's rules: the same
// gravity, thrust and speed formula, the same chunks (coin patterns, single, paired and spinning
// zappers) and missile salvos from about 700 m on, with the same hit tests. The bot looks one
// second ahead: it tries a few hold-and-release patterns on a copy of the flight and keeps the one
// that stays furthest from the beams and missiles. It never touches the score, the best, the
// platform or the sound; after a crash the corridor clears and the run starts again at 700 m. It
// opens mid-run, sits at depth -100 and below (under the menu theme's vignette at -50) and stops
// with the menu.

interface Zap { x: number; y: number; len: number; ang: number; spin: number; a: Phaser.GameObjects.Image; b: Phaser.GameObjects.Image; offs: number[] }
interface Coin { img: Phaser.GameObjects.Image; got: boolean }
interface Missile { img: Phaser.GameObjects.Image; trail: Phaser.GameObjects.Particles.ParticleEmitter; vx: number }
interface Warning { icon: Phaser.GameObjects.Image; y: number; t: number; lock: number }
interface Pickup { img: Phaser.GameObjects.Image; t: number; y0: number }

const D = -100;
const START_M = 700;
const FOOT_Y = FLOOR - 48;
const TOP_Y = CEIL + 46;
const HORIZON = 1.05, STEP = 1 / 40;
/** The bot's hold patterns: [hold first?, seconds before switching]. */
const PLANS: Array<[boolean, number]> = [];
for (const s of [0, 0.08, 0.16, 0.26, 0.4, 0.6, 0.85, 2]) { PLANS.push([true, s]); PLANS.push([false, s]); }

const rint = (a: number, b: number): number => Math.floor(Math.random() * (b - a + 1)) + a;
const chance = (p: number): boolean => Math.random() < p;
const pick = <T>(a: T[]): T => a[Math.floor(Math.random() * a.length)];

export function attractCorridor(scene: Phaser.Scene): void {
  makeLabTextures(scene);
  const { wall, ceil, floor } = addCorridor(scene);
  wall.setDepth(D - 90); ceil.setDepth(D - 80); floor.setDepth(D - 80);
  const zapG = scene.add.graphics().setDepth(D - 40);
  const flame = scene.add.particles(0, 0, 'dot', {
    speedY: { min: 280, max: 420 }, speedX: { min: -140, max: -60 }, scale: { start: 0.9, end: 0 },
    lifespan: { min: 160, max: 320 }, tint: [0xffd23f, 0xff7a1a, 0xff3b1a], blendMode: 'ADD', frequency: 16, emitting: false,
  }).setDepth(D - 12);
  const sparks = scene.add.particles(0, 0, 'dot', {
    speed: { min: 60, max: 260 }, scale: { start: 0.6, end: 0 }, lifespan: 420, tint: [0xffd23f, 0xffffff, 0x3ee6ff], blendMode: 'ADD', emitting: false,
  }).setDepth(D - 5);
  const pack = scene.add.image(0, 0, 'jetpack').setDepth(D - 11).setScale(0.9);
  const hero = scene.add.image(HERO_X, FOOT_Y, 'pc-jump').setScale(HERO_SCALE).setOrigin(0.5, HERO_ORIGIN_Y).setDepth(D - 10);
  const bubble = scene.add.image(HERO_X, FOOT_Y, 'bubble').setDepth(D - 9).setScale(0.85).setVisible(false);

  let zaps: Zap[] = [], coins: Coin[] = [], missiles: Missile[] = [], warnings: Warning[] = [], pickups: Pickup[] = [];
  let hy = (CEIL + FLOOR) / 2, vy = 0, dist = START_M * PX_PER_M, speed = 0, toNext = 0, missileCd = 3;
  let held = false, grounded = false, runT = 0, flicker = 0, think = 0, shield = false, invuln = 0;
  let dying = false, dieT = 0, spin = 0;
  const meters = (): number => dist / PX_PER_M;

  // ---------------------------------------------------------------- the Play scene's chunks

  const coin = (x: number, y: number): void => {
    coins.push({ img: scene.add.image(x, y, 'coin').setScale(0.32).setDepth(D - 50), got: false });
  };
  const addZap = (x: number, y: number, len: number, ang: number, sp = 0): void => {
    const z: Zap = { x, y, len, ang, spin: sp, a: scene.add.image(0, 0, 'orb').setDepth(D - 38), b: scene.add.image(0, 0, 'orb').setDepth(D - 38), offs: [] };
    placeOrbs(z);
    zaps.push(z);
  };
  const placeOrbs = (z: Zap): void => {
    const dx = Math.cos(z.ang) * z.len / 2, dy = Math.sin(z.ang) * z.len / 2;
    z.a.setPosition(z.x - dx, z.y - dy);
    z.b.setPosition(z.x + dx, z.y + dy);
  };
  const spawnCoins = (x: number, y: number): number => {
    const p = pick(PATTERNS);
    const top = Phaser.Math.Clamp(y, CEIL + 40, FLOOR - 30 - (p.length - 1) * COIN_GAP);
    p.forEach((row, r) => { for (let c = 0; c < row.length; c++) if (row[c] === 'o') coin(x + c * COIN_GAP, top + r * COIN_GAP); });
    return p[0].length * COIN_GAP;
  };
  const spawnZapper = (x: number): number => {
    const len = Math.min(380, 170 + meters() * 0.09) * rint(85, 115) / 100;
    const ang = [Math.PI / 2, 0, Math.PI / 4, -Math.PI / 4][rint(0, 3)];
    const half = Math.abs(Math.sin(ang)) * len / 2 + 30;
    const y = rint(CEIL + half, FLOOR - half);
    addZap(x + len / 2, y, len, ang);
    if (chance(0.55)) {
      const cy = y < (CEIL + FLOOR) / 2 ? Math.min(FLOOR - 40, y + half + 70) : Math.max(CEIL + 40, y - half - 70);
      for (let k = 0; k < 6; k++) coin(x + k * COIN_GAP, cy);
    }
    return Math.max(len * Math.abs(Math.cos(ang)), 60) + 80;
  };
  const spawnPair = (x: number): number => {
    const gapH = Math.max(170, 260 - meters() * 0.03);
    const gapY = rint(CEIL + 40 + gapH / 2, FLOOR - 40 - gapH / 2);
    const topLen = gapY - gapH / 2 - CEIL - 10, botLen = FLOOR - (gapY + gapH / 2) - 10;
    if (topLen > 60) addZap(x + 40, CEIL + 10 + topLen / 2, topLen, Math.PI / 2);
    if (botLen > 60) addZap(x + 40, gapY + gapH / 2 + botLen / 2, botLen, Math.PI / 2);
    for (let k = 0; k < 3; k++) coin(x + 40 + (k - 1) * COIN_GAP, gapY);
    return 160;
  };
  const spawnRotating = (x: number): number => {
    const len = Math.min(340, 200 + meters() * 0.05);
    const y = rint(CEIL + len / 2 + 10, FLOOR - len / 2 - 10);
    const sp = (chance(0.5) ? 1 : -1) * Phaser.Math.DegToRad(Math.min(150, 60 + meters() * 0.03));
    addZap(x + len / 2, y, len, rint(0, 180) * Math.PI / 180, sp);
    return len + 60;
  };
  /** One chunk at x (PlayScene.spawnChunk's odds); returns the distance to the next one. */
  const spawnChunk = (x: number): number => {
    const m = meters(), roll = Math.random();
    let width: number;
    if (roll < 0.28) width = spawnCoins(x, rint(CEIL + 60, FLOOR - 180));
    else if (m > 450 && roll < 0.45) width = spawnRotating(x);
    else if (m > 250 && roll < 0.6) width = spawnPair(x);
    else width = spawnZapper(x);
    if (!shield && chance(0.06)) {
      const img = scene.add.image(x + width + 140, rint(CEIL + 80, FLOOR - 80), 'gem').setScale(0.65).setDepth(D - 48);
      pickups.push({ img, t: 0, y0: img.y });
    }
    return width + Math.max(260, 560 - m * 0.18) * rint(80, 120) / 100;
  };
  const queueMissiles = (): void => {
    const m = meters();
    const n = m > 1600 ? rint(1, 3) : m > 800 ? rint(1, 2) : 1;
    for (let i = 0; i < n; i++) {
      const icon = scene.add.image(W - 50, hy, 'warn').setDepth(D - 2).setScale(0.8);
      warnings.push({ icon, y: hy + (i - (n - 1) / 2) * 120, t: 0, lock: 1.1 + i * 0.35 });
    }
    missileCd = Math.max(2.4, 8 - m * 0.003) * rint(80, 125) / 100;
  };
  const launchMissile = (y: number): void => {
    const img = scene.add.image(W + 60, y, 'missile').setDepth(D - 30);
    const trail = scene.add.particles(0, 0, 'dot', {
      speedX: { min: 40, max: 160 }, speedY: { min: -40, max: 40 }, scale: { start: 0.8, end: 0 },
      lifespan: 300, tint: [0xffd23f, 0xff7a1a, 0x999999], blendMode: 'ADD', frequency: 14, follow: img, followOffset: { x: 44, y: 0 },
    }).setDepth(D - 31);
    missiles.push({ img, trail, vx: -(speed + 760) });
  };

  // ---------------------------------------------------------------- the bot

  /** How a hold pattern fares over the next second: -1000 + time for a crash, else the closest call. */
  const rate = ([holdFirst, sw]: [boolean, number]): number => {
    let y = hy, v = vy, worst = 80;
    for (let t = STEP; t <= HORIZON; t += STEP) {
      const h = t <= sw ? holdFirst : !holdFirst;
      v = Phaser.Math.Clamp(v + (h ? -THRUST : 0) * STEP + GRAVITY * STEP, MAX_UP, MAX_DOWN);
      y += v * STEP;
      if (y >= FOOT_Y) { y = FOOT_Y; v = 0; }
      if (y < TOP_Y) { y = TOP_Y; v = Math.max(0, v); }
      const shift = speed * t;
      for (const z of zaps) {
        const zx = z.x - shift;
        if (zx + z.len < HERO_X - 60 || zx - z.len > HERO_X + 60) continue;
        const ang = z.ang + z.spin * t, dx = Math.cos(ang) * z.len / 2, dy = Math.sin(ang) * z.len / 2;
        const d = segDist(HERO_X, y, zx - dx, z.y - dy, zx + dx, z.y + dy) - 34;
        if (d < 0) return -1000 + t;
        worst = Math.min(worst, d);
      }
      for (const ms of missiles) {
        const mx = ms.img.x + ms.vx * t;
        if (Math.abs(mx - HERO_X) < 50) {
          const d = Math.abs(ms.img.y - y) - 34;
          if (d < 0) return -1000 + t;
          worst = Math.min(worst, d);
        }
      }
      for (const w of warnings) {
        // a locked warning fires along its line about (lock + 0.45 - t) s from now
        const fly = t - Math.max(0, w.lock + 0.45 - w.t);
        if (fly < 0) continue;
        const mx = W + 60 - (speed + 760) * fly;
        if (Math.abs(mx - HERO_X) < 50) {
          const d = Math.abs(w.y - y) - 34;
          if (d < 0) return -1000 + t;
          worst = Math.min(worst, d);
        }
      }
    }
    // a little pull towards the middle of the corridor, where every gap is in reach
    return worst - Math.abs(y - (CEIL + FLOOR) / 2) * 0.04;
  };
  const decide = (): void => {
    let best = -Infinity, choice = held;
    for (const p of PLANS) {
      const r = rate(p);
      if (r > best) { best = r; choice = p[1] > 0 ? p[0] : !p[0]; }
    }
    held = choice;
  };

  // ---------------------------------------------------------------- crash and restart

  const crash = (x: number, y: number): void => {
    if (invuln > 0 || dying) return;
    if (shield) {
      shield = false; invuln = 1.4;
      sparks.explode(24, HERO_X, hy);
      return;
    }
    dying = true; dieT = 0; vy = -520; spin = 0;
    hero.setTexture('pc-hit');
    flame.emitting = false;
    sparks.explode(30, x, y);
  };
  const clear = (): void => {
    for (const z of zaps) { z.a.destroy(); z.b.destroy(); }
    for (const c of coins) { scene.tweens.killTweensOf(c.img); c.img.destroy(); }
    for (const ms of missiles) { ms.trail.destroy(); ms.img.destroy(); }
    for (const w of warnings) w.icon.destroy();
    for (const p of pickups) p.img.destroy();
    zaps = []; coins = []; missiles = []; warnings = []; pickups = [];
    zapG.clear();
  };
  /** A fresh run at 700 m: the corridor ahead already filled with chunks, the hero in mid-air. */
  const reset = (opening: boolean): void => {
    clear();
    dist = START_M * PX_PER_M; speed = Math.min(1050, 430 + meters() * 0.26);
    hy = (CEIL + FLOOR) / 2 - 40; vy = 0; dying = false; shield = false; invuln = 0;
    hero.setTexture('pc-jump').setAngle(0).setAlpha(1);
    let x = HERO_X + (opening ? 300 : 700);
    while (x < W + 200) x += spawnChunk(x);
    toNext = x - (W + 120);
    missileCd = opening ? 1.5 : 4;
  };

  // ---------------------------------------------------------------- the frame

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    if (dt <= 0) return;
    if (dying) {
      dieT += dt;
      speed *= Math.pow(0.35, dt);
      spin += (grounded ? 0 : -260) * dt;
      if (dieT > 1.8) reset(false);
    } else {
      speed = Math.min(1050, 430 + meters() * 0.26);
      think -= dt;
      if (think <= 0) { think = 0.07; decide(); }
    }
    const thrust = held && !dying;
    const move = speed * dt;
    dist += move;

    vy = Phaser.Math.Clamp(vy + (thrust ? -THRUST : 0) * dt + GRAVITY * dt, MAX_UP, MAX_DOWN);
    hy += vy * dt;
    if (hy >= FOOT_Y) {
      if (dying && !grounded && vy > 300) { vy = -vy * 0.35; hy = FOOT_Y; if (Math.abs(vy) < 120) vy = 0; }
      if (!dying || vy >= 0) { hy = FOOT_Y; vy = 0; grounded = true; }
    } else grounded = false;
    if (hy < TOP_Y) { hy = TOP_Y; vy = Math.max(0, vy); }

    if (!dying) {
      if (grounded && !thrust) {
        runT += dt * (speed / 60);
        hero.setTexture(Math.floor(runT) % 2 ? 'pc-walk1' : 'pc-walk2').setAngle(0);
      } else hero.setTexture(thrust || vy < 0 ? 'pc-jump' : 'pc-fall').setAngle(Phaser.Math.Clamp(vy / 90, -6, 8));
      flame.emitting = thrust;
    } else hero.setAngle(spin);
    hero.y = hy;
    pack.setPosition(HERO_X - 30, hy + 2).setAngle(hero.angle);
    flame.setPosition(HERO_X - 30, hy + 32);
    bubble.setPosition(HERO_X, hy).setVisible(shield);
    if (invuln > 0) { invuln -= dt; hero.setAlpha(Math.floor(invuln * 12) % 2 ? 0.4 : 1); } else hero.setAlpha(1);

    wall.tilePositionX += move * 0.5;
    floor.tilePositionX += move;
    ceil.tilePositionX += move;

    if (!dying) {
      toNext -= move;
      if (toNext <= 0) toNext = spawnChunk(W + 120);
      missileCd -= dt;
      if (missileCd <= 0) queueMissiles();
    }

    flicker -= dt;
    const jitter = flicker <= 0;
    if (jitter) flicker = 0.05;
    zapG.clear();
    for (const z of [...zaps]) {
      z.x -= move;
      z.ang += z.spin * dt;
      placeOrbs(z);
      if (z.x + z.len < -100) { z.a.destroy(); z.b.destroy(); zaps.splice(zaps.indexOf(z), 1); continue; }
      if (jitter || !z.offs.length) z.offs = beamKinks(z.len, rint);
      drawBeam(zapG, z.a.x, z.a.y, z.b.x, z.b.y, z.len, z.offs);
      if (!dying && segDist(HERO_X, hy, z.a.x, z.a.y, z.b.x, z.b.y) < 34) crash(HERO_X, hy);
    }
    for (const c of [...coins]) {
      if (c.got) continue;
      c.img.x -= move;
      if (c.img.x < -40) { c.img.destroy(); coins.splice(coins.indexOf(c), 1); continue; }
      if (!dying && Math.abs(c.img.x - HERO_X) < 40 && Math.abs(c.img.y - hy) < 52) {
        c.got = true;
        coins.splice(coins.indexOf(c), 1);
        const img = c.img;
        scene.tweens.add({ targets: img, scale: 0.55, alpha: 0, y: img.y - 30, duration: 180, onComplete: () => img.destroy() });
      }
    }
    for (const p of [...pickups]) {
      p.t += dt;
      p.img.x -= move;
      p.img.y = p.y0 + Math.sin(p.t * 4) * 14;
      if (p.img.x < -60) { p.img.destroy(); pickups.splice(pickups.indexOf(p), 1); continue; }
      if (!dying && Math.abs(p.img.x - HERO_X) < 50 && Math.abs(p.img.y - hy) < 60) {
        shield = true;
        sparks.explode(16, p.img.x, p.img.y);
        p.img.destroy();
        pickups.splice(pickups.indexOf(p), 1);
      }
    }
    for (const w of [...warnings]) {
      w.t += dt;
      if (w.t < w.lock) w.y += (hy - w.y) * Math.min(1, dt * 5);
      w.icon.y = Phaser.Math.Clamp(w.y, CEIL + 40, FLOOR - 30);
      const fast = w.t > w.lock;
      w.icon.setAlpha(Math.floor(w.t * (fast ? 16 : 7)) % 2 ? 0.35 : 1).setScale(fast ? 1 : 0.8);
      if (w.t > w.lock + 0.45 || dying) {
        if (!dying) launchMissile(w.icon.y);
        w.icon.destroy();
        warnings.splice(warnings.indexOf(w), 1);
      }
    }
    for (const ms of [...missiles]) {
      ms.img.x += ms.vx * dt;
      if (ms.img.x < -120) {
        ms.trail.destroy(); ms.img.destroy();
        missiles.splice(missiles.indexOf(ms), 1);
        continue;
      }
      if (!dying && Math.abs(ms.img.x - HERO_X) < 50 && Math.abs(ms.img.y - hy) < 34) {
        crash(ms.img.x, ms.img.y);
        ms.trail.destroy(); ms.img.destroy();
        missiles.splice(missiles.indexOf(ms), 1);
      }
    }
  };

  reset(true);
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, update);
    for (const c of coins) scene.tweens.killTweensOf(c.img);
  });
}
