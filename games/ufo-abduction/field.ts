import Phaser from 'phaser';
import { rng } from '@core';

// The farm of UFO Abduction, shared by the Play scene and the menu's attract-mode demo (demo.ts):
// the night sky and the grass, the drawn textures, the animals and how they walk, lift in the beam
// and fall, the tractor beam's shape and drawing, and the homing missiles' flight. The rules
// (scoring, energy, levels, hits) live in PlayScene.ts; nothing here plays a sound or touches the
// score.

/** Animal kinds: key, points, weight (heavier = slower lift), level they appear from. */
export const ANIMALS = [
  { k: 'chick', pts: 10, w: 0.8, lv: 1 },
  { k: 'pig', pts: 25, w: 1.1, lv: 1 },
  { k: 'cow', pts: 40, w: 1.4, lv: 1 },
  { k: 'chicken', pts: 15, w: 0.9, lv: 1 },
  { k: 'rabbit', pts: 20, w: 0.95, lv: 2 },
  { k: 'duck', pts: 15, w: 0.9, lv: 2 },
  { k: 'goat', pts: 30, w: 1.25, lv: 3 },
  { k: 'horse', pts: 45, w: 1.5, lv: 3 },
  { k: 'elephant', pts: 90, w: 2.1, lv: 4 },
];

export const W = 720, H = 1280;
export const GROUND = 1150;
/** The saucer's flight band. */
export const TOP = 190, BOTTOM = 700;

export type Mode = 'walk' | 'lift' | 'fall' | 'gone';
export interface Animal {
  img: Phaser.GameObjects.Image;
  kind: (typeof ANIMALS)[number];
  mode: Mode;
  vx: number;
  vy: number;
  hop: number;
  baseY: number;
  golden: boolean;
}
export interface Missile { img: Phaser.GameObjects.Image; vx: number; vy: number; life: number; }
export interface Plane { img: Phaser.GameObjects.Sprite; vx: number; }

/** Generated textures shared by the menu and the play scene. */
export function makeTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('sky')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  // night sky with a soft horizon glow
  g.fillGradientStyle(0x0b0920, 0x0b0920, 0x2a1f5c, 0x2a1f5c, 1).fillRect(0, 0, W, H);
  g.fillGradientStyle(0x2a1f5c, 0x2a1f5c, 0x51407e, 0x51407e, 1).fillRect(0, 900, W, 380);
  for (let i = 0; i < 90; i++) {
    g.fillStyle(0xffffff, rng.pick([0.3, 0.5, 0.8])).fillRect(rng.int(0, W), rng.int(0, 880), rng.pick([2, 2, 3, 4]), rng.pick([2, 2, 3, 4]));
  }
  g.fillStyle(0xfff6c8, 0.15).fillCircle(570, 330, 92);
  g.fillStyle(0xfff6c8, 1).fillCircle(570, 330, 62);
  g.fillStyle(0xe8dca0, 1).fillCircle(548, 314, 12).fillCircle(590, 350, 9).fillCircle(582, 300, 6);
  // far hills + barn silhouette
  g.fillStyle(0x1d3a3a, 1);
  g.fillEllipse(140, 1120, 520, 260).fillEllipse(560, 1130, 600, 230);
  g.fillStyle(0x15292b, 1);
  g.fillRect(470, 990, 120, 100).fillTriangle(458, 992, 602, 992, 530, 930);
  g.fillStyle(0xffd27a, 0.9).fillRect(518, 1030, 24, 30);
  g.fillStyle(0x15292b, 1).fillRect(610, 960, 26, 130).fillEllipse(623, 960, 26, 20);
  g.generateTexture('sky', W, H);
  g.clear();
  // missile 16x48
  g.fillStyle(0x555b66).fillTriangle(0, 46, 6, 34, 6, 46).fillTriangle(16, 46, 10, 34, 10, 46);
  g.fillStyle(0xd9dde4).fillRect(4, 12, 8, 34);
  g.fillStyle(0xec3013).fillTriangle(4, 12, 12, 12, 8, 0);
  g.fillStyle(0xec3013).fillRect(4, 26, 8, 4);
  g.generateTexture('missile', 16, 48);
  g.clear();
  // ground warning marker
  g.fillStyle(0xec3013).fillTriangle(0, 40, 48, 40, 24, 0);
  g.fillStyle(0xffffff).fillRect(21, 12, 6, 16).fillRect(21, 31, 6, 5);
  g.generateTexture('warn', 48, 42);
  g.clear();
  // side arrow (points right)
  g.fillStyle(0xffd23f).fillTriangle(0, 0, 44, 26, 0, 52);
  g.fillStyle(0xec3013).fillRect(8, 20, 14, 12);
  g.generateTexture('arrow', 44, 52);
  g.destroy();
}

/** The night sky with the moon, the hills and the barn, and the grass; `depth` is the sky's. */
export function drawFarm(scene: Phaser.Scene, depth: number): void {
  makeTextures(scene);
  scene.add.image(0, 0, 'sky').setOrigin(0).setDepth(depth);
  scene.add.tileSprite(0, GROUND, W, H - GROUND, 'grass').setOrigin(0).setTileScale(0.8).setDepth(depth);
}

/** The planes' propeller animation. */
export function ensurePlaneAnim(scene: Phaser.Scene): void {
  if (!scene.anims.exists('plane-fly')) {
    scene.anims.create({ key: 'plane-fly', frames: [{ key: 'plane1' }, { key: 'plane2' }, { key: 'plane3' }, { key: 'plane2' }], frameRate: 20, repeat: -1 });
  }
}

/** The smoke trail behind missiles and planes. */
export function makeTrail(scene: Phaser.Scene, depth: number): Phaser.GameObjects.Particles.ParticleEmitter {
  return scene.add.particles(0, 0, 'puff', {
    lifespan: 600, speed: { min: 5, max: 30 }, scale: { start: 0.9, end: 0.2 }, alpha: { start: 0.7, end: 0 },
    tint: [0xcccccc, 0xffaa55], emitting: false,
  }).setDepth(depth);
}

/** A new animal of a kind open at `level`, walking in from a side (or popping up at x). */
export function makeAnimal(scene: Phaser.Scene, level: number, depth: number, x?: number): Animal {
  const pool = ANIMALS.filter((a) => a.lv <= level);
  const kind = rng.pick(pool);
  const fromLeft = rng.chance(0.5);
  const img = scene.add.image(x ?? (fromLeft ? -60 : W + 60), 0, 'an-' + kind.k).setDepth(depth);
  img.setScale(0.36 + kind.w * 0.12);
  const golden = level >= 2 && rng.chance(0.08);
  if (golden) img.setTint(0xffe066);
  const baseY = GROUND + 8 - img.displayHeight / 2;
  img.y = baseY;
  const speed = rng.int(45, 85) + level * 7;
  const vx = x !== undefined ? rng.pick([-1, 1]) * speed : (fromLeft ? speed : -speed);
  img.setScale(0);
  scene.tweens.add({ targets: img, scale: 0.36 + kind.w * 0.12, duration: 250, ease: 'Back.easeOut' });
  return { img, kind, mode: 'walk', vx, vy: 0, hop: rng.int(0, 100) / 10, baseY, golden };
}

/** The beam's top edge under a saucer at y `uy`, and its half width at height y. */
export const beamTop = (uy: number): number => uy + 26;
export const beamHalf = (uy: number, y: number): number => 26 + (y - beamTop(uy)) * 0.11;

/** Draws the tractor beam from the saucer at (ux, uy) to the grass; `phase` (0..1) scrolls its rings. */
export function drawBeam(g: Phaser.GameObjects.Graphics, ux: number, uy: number, phase: number): void {
  const top = beamTop(uy);
  const halfAt = (y: number) => beamHalf(uy, y);
  const pts = [
    new Phaser.Geom.Point(ux - 26, top), new Phaser.Geom.Point(ux + 26, top),
    new Phaser.Geom.Point(ux + halfAt(GROUND), GROUND + 10), new Phaser.Geom.Point(ux - halfAt(GROUND), GROUND + 10),
  ];
  g.fillStyle(0x7dffb0, 0.22).fillPoints(pts, true);
  g.lineStyle(3, 0xb8ffd6, 0.5).strokePoints(pts, true);
  for (let i = 0; i < 6; i++) {
    const f = (i / 6 + 1 - phase) % 1;
    const y = top + (GROUND - top) * f;
    g.lineStyle(4, 0xe6fff0, 0.35 * (1 - f) + 0.1).lineBetween(ux - halfAt(y), y, ux + halfAt(y), y);
  }
  g.fillStyle(0x7dffb0, 0.3).fillEllipse(ux, GROUND + 6, halfAt(GROUND) * 2.2, 26);
}

/**
 * One tick of an animal: it walks and hops, wanders off the sides, lifts towards the saucer while
 * it is in the beam and falls back when it leaves it. Returns 'abduct' when it reaches the saucer,
 * 'bonk' when it lands hard, else null.
 */
export function stepAnimal(a: Animal, dt: number, ux: number, uy: number, beaming: boolean, elapsed: number): 'abduct' | 'bonk' | null {
  const img = a.img;
  const inBeam = beaming && Math.abs(img.x - ux) < beamHalf(uy, img.y) + 10 && img.y > beamTop(uy);
  if (inBeam && a.mode !== 'lift') { a.mode = 'lift'; a.vy = 0; }
  if (!inBeam && a.mode === 'lift') { a.mode = 'fall'; a.vy = 0; }
  if (a.mode === 'walk') {
    a.hop += dt * 9;
    img.x += a.vx * dt;
    img.y = a.baseY - Math.abs(Math.sin(a.hop)) * 10;
    img.setAngle(Math.sin(a.hop) * 6);
    if (rng.chance(dt * 0.12)) a.vx = -a.vx;
    if (img.x < -110 || img.x > W + 110) { a.mode = 'gone'; img.destroy(); }
  } else if (a.mode === 'lift') {
    const lift = 470 / a.kind.w;
    img.y -= lift * dt;
    img.x += (ux - img.x) * Math.min(1, dt * 4);
    img.setAngle(Math.sin(elapsed * 10 + a.hop) * 18);
    if (img.y <= uy + 40) return 'abduct';
  } else if (a.mode === 'fall') {
    a.vy += 1600 * dt;
    img.y += a.vy * dt;
    img.angle += 200 * dt;
    if (img.y >= a.baseY) {
      img.y = a.baseY;
      img.setAngle(0);
      const hard = a.vy > 700;
      a.mode = 'walk'; a.vy = 0;
      if (hard) return 'bonk';
    }
  }
  return null;
}

/** Steers a homing missile towards the saucer while it is below it (`turn` rad/s) and moves it. */
export function stepMissile(m: Missile, dt: number, ux: number, uy: number, turn: number): number {
  m.life -= dt;
  const speed = Math.hypot(m.vx, m.vy);
  let ang = Math.atan2(m.vy, m.vx);
  if (m.img.y > uy + 40) {
    const want = Math.atan2(uy - m.img.y, ux - m.img.x);
    const diff = Phaser.Math.Angle.Wrap(want - ang);
    ang += Phaser.Math.Clamp(diff, -turn * dt, turn * dt);
  }
  m.vx = Math.cos(ang) * speed; m.vy = Math.sin(ang) * speed;
  m.img.x += m.vx * dt; m.img.y += m.vy * dt;
  m.img.setRotation(ang + Math.PI / 2);
  return ang;
}
