import Phaser from 'phaser';
import { rng } from '@core';
import {
  W, GROUND, TOP, BOTTOM, drawFarm, ensurePlaneAnim, makeTrail, makeAnimal, beamHalf, drawBeam, stepAnimal, stepMissile,
  type Animal, type Missile, type Plane,
} from './field';
import { menuFrame, sidePanels } from './frame';
import { paintFarm } from './sides';

// The menu's live backdrop: an arcade cabinet's attract mode. The real farm (field.ts, where the
// Play scene puts it) at a level 2-4 already under way: animals of that level wander the grass,
// homing missiles rise from flashing warning markers and planes cross after their arrows, at the
// Play scene's pace and speeds. A simple bot flies the saucer: it hovers over the best animal
// within reach and holds the beam while the energy lasts (the animals lift, fall and score as in
// play), slips sideways from missiles and climbs or dives away from a plane's row. Levels go up
// on the quota as in play; after the third hit the saucer blows up and a new run starts quietly.
// No sound, no score, no platform calls; everything sits below the menu's vignette (depth -50)
// and stops with the menu. Landscape frames the farm in the middle as the Play scene does
// (frame.ts), with the night farm and the hull bands beside it.

const D = -100;
const HOVER = BOTTOM - 40;

interface Pending { t: number; x: number; y: number; fromLeft: boolean; sign: Phaser.GameObjects.Image }

export function ufoDemo(scene: Phaser.Scene): void {
  const frame = menuFrame(scene);
  if (frame.land) sidePanels(scene, 'ufo-sides-menu', frame.screen, -160, paintFarm(scene, false)).setData('screen', true);
  drawFarm(scene, D - 10);
  ensurePlaneAnim(scene);
  const beamG = scene.add.graphics().setDepth(D - 5);
  const trail = makeTrail(scene, D - 2);
  const ufo = scene.add.image(W / 2, HOVER, 'ufo0').setDepth(D + 3);
  const dot = 'ufo-demo-dot';
  if (!scene.textures.exists(dot)) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xffffff).fillCircle(8, 8, 8);
    g.generateTexture(dot, 16, 16);
    g.destroy();
  }

  let animals: Animal[] = [], missiles: Missile[] = [], planes: Plane[] = [];
  let warns: Pending[] = [], arrows: Pending[] = [];
  let level = 2, caught = 0, quota = 9, hp = 3, energy = 100, overheated = false, beaming = false;
  let vx = 0, vy = 0, invuln = 0, clock = 0, phase = 0, spawnCd = 0, missileCd = 3, planeCd = 6, dead = 0;
  let quiet = false;

  const quotaFor = (lv: number): number => 5 + lv * 2;

  const pop = (x: number, y: number, tint: number[], n: number, speed: number): void => {
    if (quiet) return;
    const em = scene.add.particles(x, y, dot, {
      speed: { min: speed * 0.3, max: speed }, angle: { min: 0, max: 360 }, scale: { start: 0.55, end: 0 },
      alpha: { start: 1, end: 0 }, blendMode: Phaser.BlendModes.ADD, lifespan: { min: 250, max: 650 }, tint, emitting: false,
    }).setDepth(D + 4);
    em.explode(n);
    scene.time.delayedCall(900, () => em.destroy());
  };
  const boomFx = (x: number, y: number, s: number): void => {
    if (quiet) return;
    const b = scene.add.image(x, y, 'boom').setDepth(D + 4).setScale(0.2 * s).setAngle(rng.int(0, 360));
    scene.tweens.add({ targets: b, scale: s, alpha: 0, angle: b.angle + 60, duration: 420, ease: 'Cubic.easeOut', onComplete: () => b.destroy() });
  };

  const clearAll = (): void => {
    for (const a of animals) a.img.destroy();
    for (const m of missiles) m.img.destroy();
    for (const p of planes) p.img.destroy();
    for (const w of [...warns, ...arrows]) w.sign.destroy();
    animals = []; missiles = []; planes = []; warns = []; arrows = [];
  };

  /** A fresh run already under way: level 2-4, part of the quota caught, animals on the grass. */
  const deal = (): void => {
    clearAll();
    level = rng.int(2, 4); quota = quotaFor(level); caught = rng.int(0, quota - 3);
    hp = 3; energy = 100; overheated = false; beaming = false; vx = 0; vy = 0; invuln = 0; dead = 0;
    missileCd = 2.5; planeCd = 4; spawnCd = 0;
    ufo.setPosition(rng.int(160, W - 160), HOVER).setTexture('ufo0').setVisible(true).setAlpha(1).setScale(1);
    for (let i = 0; i < 5; i++) animals.push(makeAnimal(scene, level, D - 3, rng.int(80, W - 80)));
    quiet = true;
    for (let k = 0; k < 75; k++) tick(1 / 30);
    quiet = false;
  };

  const hurt = (): void => {
    if (invuln > 0 || dead > 0) return;
    hp--;
    invuln = 1.8;
    pop(ufo.x, ufo.y, [0xff4fa3, 0xffd23f, 0xffffff], 30, 380);
    boomFx(ufo.x, ufo.y, 0.7);
    for (const a of animals) if (a.mode === 'lift') { a.mode = 'fall'; a.vy = 0; }
    if (hp <= 0) {
      boomFx(ufo.x, ufo.y, 1.4);
      pop(ufo.x, ufo.y, [0x6fe0b0, 0xff4fa3, 0xffd23f], 60, 520);
      ufo.setVisible(false);
      beaming = false;
      dead = 1.8;
    } else ufo.setTexture('ufo' + (3 - hp));
  };

  const abduct = (a: Animal): void => {
    a.mode = 'gone';
    if (a.golden) { energy = 100; overheated = false; }
    pop(ufo.x, ufo.y + 20, [0x7dffb0, 0xffffff], 18, 240);
    if (quiet) a.img.destroy();
    else scene.tweens.add({ targets: a.img, scale: 0, y: ufo.y, x: ufo.x, angle: 360, duration: 220, onComplete: () => a.img.destroy() });
    caught++;
    if (caught >= quota) {
      level = level >= 6 ? 2 : level + 1;
      caught = 0; quota = quotaFor(level);
      for (const m of missiles) { pop(m.img.x, m.img.y, [0xffd23f, 0xaaaaaa], 10, 200); m.img.destroy(); }
      missiles = [];
      missileCd = 2.5; planeCd = Math.max(planeCd, 4);
      if (hp < 3) { hp++; ufo.setTexture('ufo' + (3 - hp)); }
    }
  };

  /** The bot's stick and beam button for this tick. */
  const bot = (): { ax: number; ay: number; beam: boolean } => {
    const ux = ufo.x, uy = ufo.y;
    // a missile coming up close: slide away from it, beam off (the saucer flies faster)
    const m = missiles.filter((m) => m.img.y > uy && Phaser.Math.Distance.Between(m.img.x, m.img.y, ux, uy) < 330)
      .sort((a, b) => Phaser.Math.Distance.Between(a.img.x, a.img.y, ux, uy) - Phaser.Math.Distance.Between(b.img.x, b.img.y, ux, uy))[0];
    let ax = 0, ay = 0, threat = false;
    if (m) { ax = m.img.x < ux ? 1 : -1; if (ux > W - 140) ax = -1; if (ux < 140) ax = 1; threat = true; }
    // a plane's row (its arrow or the plane itself): climb or dive out of it
    for (const r of [...arrows.map((a) => a.y), ...planes.map((p) => p.img.y)]) {
      if (Math.abs(r - uy) < 110) { ay = r > uy || uy > BOTTOM - 60 ? -1 : 1; if (r > uy && uy < TOP + 60) ay = 1; threat = true; }
    }
    if (threat) return { ax, ay, beam: false };
    // otherwise: hover over the best animal in reach and beam it up
    let best: Animal | null = null, score = -Infinity;
    for (const a of animals) {
      if (a.mode === 'gone' || a.img.x < 40 || a.img.x > W - 40) continue;
      const s = (a.golden ? a.kind.pts * 3 : a.kind.pts) - Math.abs(a.img.x - ux) * 0.12 + (a.mode === 'lift' ? 200 : 0);
      if (s > score) { score = s; best = a; }
    }
    if (best) ax = Phaser.Math.Clamp((best.img.x - ux) / 90, -1, 1);
    ay = Phaser.Math.Clamp((HOVER - uy) / 80, -1, 1);
    const under = !!best && Math.abs(best.img.x - ux) < beamHalf(uy, GROUND) * 0.8;
    const beam = under && !overheated && (beaming || energy > 35);
    return { ax, ay, beam };
  };

  /** One tick of the Play scene's loop, the bot's hands on the stick and the beam. */
  function tick(dt: number): void {
    clock += dt;
    invuln = Math.max(0, invuln - dt);
    if (dead > 0) {
      dead -= dt;
      beamG.clear();
      if (dead <= 0) deal();
      return;
    }
    const c = bot();
    if (overheated && energy >= 30) overheated = false;
    beaming = c.beam && !overheated;
    if (beaming) {
      energy -= (15 + level) * dt;
      if (energy <= 0) { energy = 0; overheated = true; beaming = false; }
    } else energy = Math.min(100, energy + 22 * dt);

    const sp = beaming ? 250 : 470;
    vx = Phaser.Math.Linear(vx, c.ax * sp, Math.min(1, dt * 8));
    vy = Phaser.Math.Linear(vy, c.ay * sp * 0.8, Math.min(1, dt * 8));
    ufo.x = Phaser.Math.Clamp(ufo.x + vx * dt, 70, W - 70);
    ufo.y = Phaser.Math.Clamp(ufo.y + vy * dt, TOP, BOTTOM);
    ufo.setAngle(vx / 30);
    const ux = ufo.x, uy = ufo.y + Math.sin(clock * 3) * 4;
    ufo.setAlpha(invuln > 0 ? (Math.floor(clock * 14) % 2 ? 0.35 : 1) : 1);

    phase = (phase + dt * 2.2) % 1;
    beamG.clear();
    if (beaming && !quiet) drawBeam(beamG, ux, uy, phase);

    const target = Math.min(4 + level, 9);
    spawnCd -= dt;
    if (animals.filter((a) => a.mode !== 'gone').length < target && spawnCd <= 0) { animals.push(makeAnimal(scene, level, D - 3)); spawnCd = rng.int(6, 14) / 10; }
    for (const a of animals) {
      if (a.mode === 'gone') continue;
      const ev = stepAnimal(a, dt, ux, uy, beaming, clock);
      if (ev === 'abduct') abduct(a);
      else if (ev === 'bonk') pop(a.img.x, GROUND, [0x8b5a2b, 0x6fbf3f], 10, 160);
    }
    animals = animals.filter((a) => a.mode !== 'gone' || a.img.active);
    if (animals.length > 40) animals = animals.filter((a) => a.mode !== 'gone');

    // hazards, at the Play scene's rhythm: a warning marker, then the missile; an arrow, then the plane
    missileCd -= dt;
    if (missileCd <= 0) {
      const n = level >= 4 && rng.chance(0.3) ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const x = Phaser.Math.Clamp(ux + rng.int(-260, 260), 40, W - 40);
        warns.push({ t: 0.95 + i * 0.35, x, y: GROUND - 30, fromLeft: false, sign: scene.add.image(x, GROUND - 30, 'warn').setDepth(D + 2) });
      }
      missileCd = Math.max(0.9, 3.4 - level * 0.32) * (rng.int(70, 130) / 100);
    }
    planeCd -= dt;
    if (planeCd <= 0) {
      const y = Phaser.Math.Clamp(uy + rng.int(-110, 110), TOP, BOTTOM), fromLeft = rng.chance(0.5);
      arrows.push({ t: 1.25, x: 0, y, fromLeft, sign: scene.add.image(fromLeft ? 34 : W - 34, y, 'arrow').setDepth(D + 2).setFlipX(!fromLeft) });
      planeCd = Math.max(2.2, 8 - level * 0.7) * (rng.int(75, 125) / 100);
    }
    for (const w of warns) {
      w.t -= dt;
      w.sign.setAlpha(Math.floor(w.t * 8) % 2 ? 0.25 : 1);
      if (w.t <= 0) {
        w.sign.destroy();
        missiles.push({ img: scene.add.image(w.x, GROUND, 'missile').setDepth(D + 1).setScale(1.4), vx: 0, vy: -(330 + level * 22), life: 5 });
        pop(w.x, GROUND, [0xffaa55, 0xaaaaaa], 12, 180);
      }
    }
    warns = warns.filter((w) => w.t > 0);
    for (const a of arrows) {
      a.t -= dt;
      a.sign.setAlpha(Math.floor(a.t * 7) % 2 ? 0.25 : 1);
      if (a.t <= 0) {
        a.sign.destroy();
        const img = scene.add.sprite(a.fromLeft ? -80 : W + 80, a.y, 'plane1').setDepth(D + 1).setScale(1.25).setFlipX(!a.fromLeft);
        img.play('plane-fly');
        const speed = 520 + level * 35;
        planes.push({ img, vx: a.fromLeft ? speed : -speed });
      }
    }
    arrows = arrows.filter((a) => a.t > 0);

    const turn = 0.9 + level * 0.18;
    for (const m of missiles) {
      const ang = stepMissile(m, dt, ux, uy, turn);
      if (!quiet) trail.emitParticleAt(m.img.x - Math.cos(ang) * 30, m.img.y - Math.sin(ang) * 30, 1);
      if (Phaser.Math.Distance.Between(m.img.x, m.img.y, ux, uy) < 52) { m.life = -1; boomFx(m.img.x, m.img.y, 0.6); hurt(); }
      if (m.life <= 0 || m.img.y < -60) {
        if (m.img.y > 0) pop(m.img.x, m.img.y, [0xffd23f, 0xec3013], 14, 220);
        m.img.destroy();
      }
    }
    missiles = missiles.filter((m) => m.img.active);
    for (const p of planes) {
      p.img.x += p.vx * dt;
      p.img.y += Math.sin(clock * 4 + p.img.x * 0.01) * 20 * dt;
      if (!quiet && Math.random() < 0.5) trail.emitParticleAt(p.img.x - Math.sign(p.vx) * 60, p.img.y + 10, 1);
      if (ufo.visible && Math.abs(p.img.x - ux) < 95 && Math.abs(p.img.y - uy) < 55) {
        boomFx(p.img.x, p.img.y, 0.8);
        pop(p.img.x, p.img.y, [0xec3013, 0xffd23f, 0x333333], 26, 360);
        p.img.destroy();
        hurt();
        continue;
      }
      if (p.img.x < -160 || p.img.x > W + 160) p.img.destroy();
    }
    planes = planes.filter((p) => p.img.active);
  }

  const update = (_t: number, delta: number): void => tick(Math.min(0.05, delta / 1000));

  deal();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
