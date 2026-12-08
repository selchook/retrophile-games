import Phaser from 'phaser';
import { rng } from '@core';

// The battlefield of City Defender, shared by the Play scene and the menu's attract-mode demo
// (demo.ts): the night sky and the ground, the three launch bases and six cities, the drawn
// textures, and the trails and blasts drawn each frame. The rules live in PlayScene.ts; nothing
// here plays a sound or touches the score.

export const GROUND_Y = 1150;
export const BASE_X = [70, 360, 650];
export const CITY_X = [150, 220, 290, 430, 500, 570];
export const BLAST_COLORS = [0xffffff, 0xffd23f, 0xff7b00, 0xec3013, 0xff4fa3, 0x3ee6ff];

export interface Site {
  kind: 'city' | 'base'; x: number; alive: boolean; img: Phaser.GameObjects.Image; ammo: number;
  gun?: Phaser.GameObjects.Image;
}
export interface Missile { x0: number; y0: number; x: number; y: number; vx: number; vy: number; ty: number; target: Site; splitAt: number; head: Phaser.GameObjects.Image }
export interface Interceptor { x0: number; y0: number; x: number; y: number; tx: number; ty: number; vx: number; vy: number; marker: Phaser.GameObjects.Image }
export interface Blast { x: number; y: number; r: number; max: number; t: number; grow: number; hold: number; fade: number; player: boolean; kills: number; chain: number }

/** City/ruin/hill textures drawn once with Graphics (no matching Kenney art). */
export function makeTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('city')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const blds = [[0, 22, 26], [10, 14, 40], [22, 12, 30], [32, 16, 46], [46, 18, 34]];
  const cols = [0x3e6fd8, 0x5d8af0, 0x4a5fc1, 0x6aa2ff, 0x3e6fd8];
  blds.forEach(([x, w, h], i) => {
    g.fillStyle(cols[i]).fillRect(x, 48 - h, w, h);
    g.fillStyle(0xffe27a);
    for (let wy = 48 - h + 4; wy < 44; wy += 7) for (let wx = x + 3; wx < x + w - 3; wx += 5) if ((wx * 7 + wy * 3 + i) % 4) g.fillRect(wx, wy, 2, 3);
  });
  g.generateTexture('city', 64, 48);
  g.clear();
  g.fillStyle(0x4a4038).fillRect(0, 10, 64, 6);
  g.fillStyle(0x6a5a4a).fillTriangle(4, 10, 14, 2, 22, 10).fillTriangle(26, 10, 36, 4, 46, 10).fillTriangle(44, 10, 54, 0, 62, 10);
  g.generateTexture('ruin', 64, 16);
  g.clear();
  g.fillStyle(0x6b4a2a).fillTriangle(0, 60, 50, 0, 100, 60);
  g.fillStyle(0x8a6238).fillTriangle(20, 60, 50, 14, 80, 60);
  g.generateTexture('hill', 100, 60);
  g.destroy();
}

/**
 * The night sky (a gradient with twinkling stars), the ground with its hills, and the bases and
 * cities on it; `depth` is the sky's, the sites sit 2-3 above it. Returns the sites, bases first,
 * each base with `ammo` interceptors.
 */
export function buildWorld(scene: Phaser.Scene, depth: number, ammo: number): Site[] {
  const { width, height } = scene.scale;
  makeTextures(scene);
  const sky = scene.add.graphics().setDepth(depth);
  for (let i = 0; i < 16; i++) sky.fillStyle(Phaser.Display.Color.GetColor(10 + i * 2, 7 + i, 24 + i * 3)).fillRect(0, (GROUND_Y / 16) * i, width, GROUND_Y / 16 + 1);
  for (let i = 0; i < 80; i++) {
    const s = scene.add.image(rng.int(0, width), rng.int(70, GROUND_Y - 150), 'star').setScale(0.06 + Math.random() * 0.16).setAlpha(0.2 + Math.random() * 0.5).setDepth(depth);
    if (i % 5 === 0) scene.tweens.add({ targets: s, alpha: 0.05, duration: rng.int(500, 1500), yoyo: true, repeat: -1 });
  }
  scene.add.rectangle(0, GROUND_Y, width, height - GROUND_Y, 0x2b1d0e).setOrigin(0).setDepth(depth);
  scene.add.rectangle(0, GROUND_Y, width, 6, 0x8a6238).setOrigin(0).setDepth(depth);
  const sites: Site[] = [];
  for (const x of BASE_X) {
    scene.add.image(x, GROUND_Y + 2, 'hill').setOrigin(0.5, 1).setDepth(depth);
    const img = scene.add.image(x, GROUND_Y - 52, 'turret').setDepth(depth + 3);
    const gun = scene.add.image(x, GROUND_Y - 52, 'gun').setOrigin(0.5, 0.85).setDepth(depth + 2);
    sites.push({ kind: 'base', x, alive: true, img, ammo, gun });
  }
  for (const x of CITY_X) {
    const img = scene.add.image(x, GROUND_Y + 2, 'city').setOrigin(0.5, 1).setDepth(depth + 3);
    sites.push({ kind: 'city', x, alive: true, img, ammo: 0 });
  }
  return sites;
}

/** The base that fires at x: the nearest one still standing with interceptors left, or null. */
export function firingBase(sites: Site[], tx: number): Site | null {
  const bases = sites.filter((s) => s.kind === 'base' && s.alive && s.ammo > 0);
  if (!bases.length) return null;
  return bases.reduce((best, s) => (Math.abs(s.x - tx) < Math.abs(best.x - tx) ? s : best));
}

/** Interceptor speed from a base: the centre base fires faster ones. */
export const shotSpeed = (base: Site): number => (base.x === BASE_X[1] ? 1150 : 820);

/** One frame of the trails and blasts: red warhead trails, cyan interceptor trails, flickering fireballs. */
export function drawTrails(g: Phaser.GameObjects.Graphics, missiles: Missile[], shots: Interceptor[], blasts: Blast[], elapsed: number): void {
  g.clear();
  for (const m of missiles) {
    g.lineStyle(3, 0xec3013, 0.85).lineBetween(m.x0, m.y0, m.x, m.y);
    g.lineStyle(1, 0xffd23f, 0.6).lineBetween(m.x0, m.y0, m.x, m.y);
  }
  for (const s of shots) {
    g.lineStyle(3, 0x3ee6ff, 0.9).lineBetween(s.x0, s.y0, s.x, s.y);
    g.fillStyle(0xffffff).fillCircle(s.x, s.y, 4);
  }
  const flick = Math.floor(elapsed * 20);
  for (const b of blasts) {
    const col = BLAST_COLORS[(flick + Math.floor(b.x)) % BLAST_COLORS.length];
    g.fillStyle(b.player ? col : 0xec3013, b.player ? 0.85 : 0.7).fillCircle(b.x, b.y, b.r);
    g.fillStyle(0xffffff, 0.6).fillCircle(b.x, b.y, b.r * 0.45);
  }
}

/** Grows, holds and fades a blast's radius by `dt`; returns false once it has burnt out. */
export function stepBlast(b: Blast, dt: number): boolean {
  b.t += dt;
  if (b.t < b.grow) b.r = b.max * (b.t / b.grow);
  else if (b.t < b.grow + b.hold) b.r = b.max;
  else b.r = b.max * Math.max(0, 1 - (b.t - b.grow - b.hold) / b.fade);
  return b.t < b.grow + b.hold + b.fade;
}

/** A new blast at (x, y): the player's interceptors and chain pops, or a warhead's impact. */
export function newBlast(x: number, y: number, player: boolean, max: number, chain = 0): Blast {
  return { x, y, r: 4, max, t: 0, grow: 0.32, hold: 0.25, fade: 0.45, player, kills: 0, chain };
}
