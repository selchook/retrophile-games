import Phaser from 'phaser';
import { rng, CHARACTER_FRAME } from '@core';
import { WORLD_W, tankPose, type TreeSpec } from './world';
import { BODY } from './art';

// The world as the Play scene draws it: the sky of each round (sun or moon, two mountain ranges,
// clouds, evening light), the patterned ground with its grass and scorched craters, the trees, the
// tanks with their commanders, smoke puffs, blasts with flying clods, falling trees and a wreck's
// barrel flying off. Shared by the Play scene and the menu's attract mode (demo.ts), which passes a
// depth offset `D` to sit under the menu (the Play scene uses 0) and draws its round lower on the
// screen (`dy`) so the tanks stand clear of the menu's buttons.

const W = 1280, H = 720;
export const CREW_S = 0.34;                // commander scale in the hatch

/** The sky of each round: morning, afternoon, sunset, dusk, night (then again). */
export const SKIES = [
  { top: 0x6fb7ff, bottom: 0xffe2b8, far: 0x9cbde0, near: 0x77a0c2, sun: [980, 140], sunGlow: 0xfff1b0, sunCore: 0xffffff, cloud: 0xffffff, cloudA: 1, stars: false, shade: [0x000000, 0] },
  { top: 0x3f8fe0, bottom: 0xbfe3ff, far: 0x86acd6, near: 0x5f8db8, sun: [700, 90], sunGlow: 0xfff6d0, sunCore: 0xffffff, cloud: 0xffffff, cloudA: 1, stars: false, shade: [0x000000, 0] },
  { top: 0x3b4a8f, bottom: 0xff9a62, far: 0x8a6f9e, near: 0x5f4f7f, sun: [300, 300], sunGlow: 0xffb070, sunCore: 0xfff0c0, cloud: 0xffc9b0, cloudA: 0.9, stars: false, shade: [0x7a2a10, 0.14] },
  { top: 0x1f2a5a, bottom: 0xd9707a, far: 0x5a4f7a, near: 0x3d3a62, sun: [1040, 330], sunGlow: 0xff8a7a, sunCore: 0xffd0b0, cloud: 0xd8a0b0, cloudA: 0.7, stars: true, shade: [0x2a1440, 0.26] },
  { top: 0x070d24, bottom: 0x2b3a6e, far: 0x26305a, near: 0x1b2347, sun: [900, 110], sunGlow: 0x9fb4ff, sunCore: 0xf2f4ff, cloud: 0x8090c0, cloudA: 0.45, stars: true, shade: [0x050a2a, 0.42] },
] as const;

export interface SkyParts { objs: Phaser.GameObjects.GameObject[]; clouds: Phaser.GameObjects.Image[]; top: number }

/**
 * Sky, sun or moon, mountains and clouds for a round's time of day (morning to night). `key`
 * prefixes the mountain textures (the menu keeps its own), `dy` lowers the sun, the mountains and
 * the clouds with the ground.
 */
export function drawSky(scene: Phaser.Scene, round: number, o: { D?: number; dy?: number; key?: string } = {}): SkyParts {
  const D = o.D ?? 0, dy = o.dy ?? 0, key = o.key ?? 'tt-mtn';
  const th = SKIES[round % SKIES.length];
  const objs: Phaser.GameObjects.GameObject[] = [];
  const clouds: Phaser.GameObjects.Image[] = [];
  const keep = <T extends Phaser.GameObjects.GameObject>(g: T): T => { objs.push(g); return g; };
  // sky (screen-fixed but drawn by the world camera, behind everything)
  const sky = keep(scene.add.graphics().setScrollFactor(0).setDepth(D).setData('world', true));
  sky.fillGradientStyle(th.top, th.top, th.bottom, th.bottom, 1).fillRect(-800, -700, W + 1600, H + 1400);
  if (th.stars) {
    if (!scene.textures.exists('tt-stars')) {
      const tex = scene.textures.createCanvas('tt-stars', 1340, 450);
      if (tex) {
        const c = tex.getContext(), r = rng.seeded(5);
        for (let i = 0; i < 140; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; c.beginPath(); c.arc(r() * 1340, r() * 450, 0.4 + r() * 0.8, 0, Math.PI * 2); c.fill(); }
        tex.refresh();
      }
    }
    keep(scene.add.image(-600, -500, 'tt-stars').setOrigin(0).setScale(2).setScrollFactor(0.05, 0).setDepth(D + 0.2).setData('world', true));
  }
  keep(scene.add.image(th.sun[0], th.sun[1] + dy * 0.6, 'tt-glow').setScrollFactor(0).setDepth(D + 0.5).setScale(3.2).setTint(th.sunGlow).setAlpha(0.75).setData('world', true));
  keep(scene.add.image(th.sun[0], th.sun[1] + dy * 0.6, 'tt-glow').setScrollFactor(0).setDepth(D + 0.6).setScale(0.9).setTint(th.sunCore).setData('world', true));
  // two mountain ranges in parallax
  const ranges: Array<[number, number, number, number]> = [[0.2, th.far, 330 + dy, 120], [0.45, th.near, 400 + dy, 90]];
  ranges.forEach(([f, col, base, amp], i) => {
    // painted at half resolution into a canvas (a Graphics polygon would be re-triangulated every frame)
    const k = `${key}${i}`;
    if (scene.textures.exists(k)) scene.textures.remove(k);
    const x0 = -1300, x1 = WORLD_W * f + W * 2.2, top = base - amp - 20, bottom = 900 + dy;
    const tex = scene.textures.createCanvas(k, Math.ceil((x1 - x0) / 2), Math.ceil((bottom - top) / 2));
    if (!tex) return;
    const c = tex.getContext();
    const r = rng.seeded(11 + i);
    c.fillStyle = '#' + col.toString(16).padStart(6, '0');
    c.beginPath(); c.moveTo(0, (bottom - top) / 2);
    let x = x0, y = base;
    while (x < x1) { c.lineTo((x - x0) / 2, (y - top) / 2); x += 60 + r() * 90; y = base - r() * amp; }
    c.lineTo((x1 - x0) / 2, (bottom - top) / 2); c.closePath(); c.fill();
    tex.refresh();
    keep(scene.add.image(x0, top, k).setOrigin(0).setScale(2).setScrollFactor(f, 1).setDepth(D + 1 + i));
  });
  for (let i = 0; i < 9; i++) {
    const c = keep(scene.add.image(rng.int(-200, WORLD_W), rng.int(-60, 170) + dy * 0.6, 'tt-cloud').setScrollFactor(0.6, 1).setDepth(D + 3)
      .setScale(rng.int(50, 110) / 100).setAlpha((rng.int(55, 90) / 100) * th.cloudA).setTint(th.cloud));
    clouds.push(c);
  }
  // evening and night light over the land and the tanks (the blasts stay bright above it)
  if (th.shade[1] > 0) keep(scene.add.rectangle(-800, -700, W + 1600, H + 1400, th.shade[0], th.shade[1]).setOrigin(0).setScrollFactor(0).setDepth(D + 35).setData('world', true));
  return { objs, clouds, top: th.top };
}

/** Paints the ground canvas from the heights: patterned soil, grass on the untouched surface, scorch in craters. */
export function paintGroundCanvas(c: CanvasRenderingContext2D, h: Float32Array, grass: Uint8Array, dirt: HTMLImageElement, width = WORLD_W): void {
  c.clearRect(0, 0, width, H);
  c.save();
  c.beginPath(); c.moveTo(0, H);
  for (let x = 0; x <= width; x += 2) c.lineTo(x, h[x]);
  c.lineTo(width, H); c.closePath();
  c.clip();
  const pat = c.createPattern(dirt, 'repeat');
  if (pat) { c.fillStyle = pat; c.fillRect(0, 0, width, H); }
  const shade = c.createLinearGradient(0, 230, 0, H);
  shade.addColorStop(0, 'rgba(120,70,30,0.15)'); shade.addColorStop(1, 'rgba(30,15,5,0.55)');
  c.fillStyle = shade; c.fillRect(0, 0, width, H);
  c.restore();
  // grass band and scorched crater edges along the surface
  const run = (on: number, style: string, lw: number, dy: number) => {
    c.strokeStyle = style; c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round';
    let open = false;
    c.beginPath();
    for (let x = 0; x <= width; x += 2) {
      if (grass[x] === on) { if (!open) { c.moveTo(x, h[x] + dy); open = true; } else c.lineTo(x, h[x] + dy); } else open = false;
    }
    c.stroke();
  };
  run(1, '#3f9a3c', 12, 4);
  run(1, '#69c45a', 5, 0);
  run(0, 'rgba(70,42,22,0.55)', 9, 3);
  run(0, 'rgba(35,20,10,0.6)', 3, 0);
}

/** A tank's pieces: the container (moved and tilted with the ground), hull, barrel and commander. */
export interface TankView {
  seat: 0 | 1;
  prefix: string;
  c: Phaser.GameObjects.Container;
  body: Phaser.GameObjects.Image;
  barrel: Phaser.GameObjects.Image;
  crew: Phaser.GameObjects.Image;
}

/** A tank in its team's colours with its commander (texture prefix `prefix`) in the hatch. */
export function tankView(scene: Phaser.Scene, seat: 0 | 1, prefix: string, D = 0): TankView {
  const c = scene.add.container(0, 0).setDepth(D + 20);
  const barrel = scene.add.image(0, -(BODY.groundY - BODY.pivotY), 'tt-barrel').setOrigin(0.06, 0.5);
  const crew = scene.add.image(0, 0, `${prefix}-stand`).setOrigin(0.5, 0).setScale(CREW_S).setFlipX(seat === 1);
  crew.setCrop(0, 0, CHARACTER_FRAME.width, 100);
  crew.setY(-(BODY.groundY - 14) - 100 * CREW_S);
  const body = scene.add.image(0, 0, `tt-tank${seat}`).setOrigin(0.5, BODY.groundY / BODY.h);
  c.add([barrel, crew, body]);
  return { seat, prefix, c, body, barrel, crew };
}

/** The commander's pose (cropped at the hatch). */
export function crewPose(tk: TankView, pose: string): void {
  tk.crew.setTexture(`${tk.prefix}-${pose}`).setFlipX(tk.seat === 1 && pose !== 'front');
  tk.crew.setCrop(0, 0, CHARACTER_FRAME.width, 100);
}

/** Sets a tank on the ground at x, tilted with it, its barrel at `deg` (0 = right, 90 = up). */
export function placeTankView(tk: TankView, h: Float32Array, x: number, deg: number): { y: number; rot: number } {
  const p = tankPose(h, x);
  tk.c.setPosition(x, p.y).setRotation(p.rot);
  tk.barrel.setRotation(-(deg * Math.PI) / 180 - p.rot);
  return p;
}

/** A tree standing on the ground. */
export function treeImage(scene: Phaser.Scene, spec: TreeSpec, groundY: number, D = 0): Phaser.GameObjects.Image {
  return scene.add.image(spec.x, groundY + 4, `tt-tree${spec.kind}`).setOrigin(0.5, 1).setDepth(D + 9).setScale(spec.size * 0.75);
}

/** A tree knocked over by a blast (`dir` the way it falls); the image is destroyed at the end. */
export function fellTree(scene: Phaser.Scene, img: Phaser.GameObjects.Image, dir: number): void {
  scene.tweens.add({ targets: img, angle: 95 * dir, alpha: 0, y: img.y + 10, duration: 650, ease: 'Quad.easeIn', onComplete: () => img.destroy() });
}

/** A smoke puff that rises and drifts with the wind. */
export function puff(scene: Phaser.Scene, x: number, y: number, kind: string, scale: number, ms: number, wind: number, D = 0): void {
  const img = scene.add.image(x, y, `${kind}${rng.int(0, 5)}`).setDepth(D + 41).setScale(scale * 0.6).setAlpha(0.9).setAngle(rng.int(0, 360));
  scene.tweens.add({
    targets: img, scale: scale * 1.6, alpha: 0, y: y - 30 - rng.int(0, 30), x: x + wind * 900, angle: img.angle + rng.int(-40, 40),
    duration: ms, ease: 'Sine.easeOut', onComplete: () => img.destroy(),
  });
}

/** A muzzle flash at (x, y). */
export function muzzleFlash(scene: Phaser.Scene, x: number, y: number, D = 0): void {
  const fl = scene.add.image(x, y, 'tt-glow').setDepth(D + 40).setTint(0xffd27a).setBlendMode(Phaser.BlendModes.ADD).setScale(0.9);
  scene.tweens.add({ targets: fl, scale: 0.2, alpha: 0, duration: 160, onComplete: () => fl.destroy() });
}

/**
 * A blast of strength k at (x, y): a flash, a shock ring, fire and smoke, and clods of earth that
 * land on the ground (`ground(x)`, read when they come down). No sound or shake: the caller's.
 */
export function blast(scene: Phaser.Scene, x: number, y: number, k: number, wind: number, ground: (x: number) => number, D = 0): void {
  const fl = scene.add.image(x, y, 'tt-glow').setDepth(D + 42).setTint(0xffe08a).setBlendMode(Phaser.BlendModes.ADD).setScale(0.4);
  scene.tweens.add({ targets: fl, scale: 2.4 * k, alpha: 0, duration: 380, ease: 'Quad.easeOut', onComplete: () => fl.destroy() });
  const ring = scene.add.graphics().setDepth(D + 42).setPosition(x, y);
  ring.lineStyle(6, 0xffffff, 0.8).strokeCircle(0, 0, 20);
  scene.tweens.add({ targets: ring, scale: 3.4 * k, alpha: 0, duration: 420, ease: 'Quad.easeOut', onComplete: () => ring.destroy() });
  for (let i = 0; i < 5; i++) puff(scene, x + rng.int(-20, 20), y - rng.int(0, 25), 'smokeorange', 0.45 * k, 500 + i * 60, wind, D);
  for (let i = 0; i < 6; i++) scene.time.delayedCall(80 + i * 50, () => puff(scene, x + rng.int(-30, 30), y - rng.int(10, 40), 'smokegrey', 0.5 * k, 1300, wind, D));
  // clods of earth flying out
  for (let i = 0; i < 16 * k; i++) {
    const a = -Math.PI * (0.1 + Math.random() * 0.8), v = 180 + Math.random() * 320;
    const p = scene.add.rectangle(x, y - 4, rng.int(4, 9), rng.int(4, 8), rng.pick([0x6b4a2b, 0x8a5f37, 0x3f9a3c, 0x4b3220])).setDepth(D + 43);
    const tx = x + Math.cos(a) * v * 0.7, ty = y + Math.sin(a) * v * 0.5;
    scene.tweens.add({ targets: p, x: tx, duration: 650, ease: 'Linear' });
    scene.tweens.add({ targets: p, y: { from: y - 4, to: ty }, duration: 280, ease: 'Quad.easeOut', yoyo: false,
      onComplete: () => scene.tweens.add({ targets: p, y: ground(p.x) + 2, angle: rng.int(-180, 180), duration: 380, ease: 'Quad.easeIn', onComplete: () => scene.tweens.add({ targets: p, alpha: 0, duration: 600, onComplete: () => p.destroy() }) }) });
  }
}

/**
 * A destroyed tank's barrel flying off, spinning, landing on the ground (`ground(x)`, then
 * `onLand(x, y)`) and fading. Hides the tank's own barrel and commander and darkens its hull.
 */
export function wreckTank(scene: Phaser.Scene, tk: TankView, x: number, y: number, rot: number, deg: number, ground: (x: number) => number, onLand: (x: number, y: number) => void, D = 0): void {
  tk.body.setTint(0x3b3b3b);
  tk.crew.setVisible(false);
  const a = (deg * Math.PI) / 180;
  const bx = x + 38 * Math.sin(rot), by = y - 38 * Math.cos(rot);
  tk.barrel.setVisible(false);
  const flying = scene.add.image(bx, by, 'tt-barrel').setOrigin(0.5).setRotation(-a).setDepth(D + 44).setTint(0x555555);
  const dir = tk.seat === 0 ? -1 : 1;
  scene.tweens.add({ targets: flying, x: bx + dir * rng.int(120, 220), duration: 1100, ease: 'Linear' });
  scene.tweens.add({ targets: flying, y: by - 180, duration: 480, ease: 'Quad.easeOut',
    onComplete: () => scene.tweens.add({ targets: flying, y: ground(flying.x) - 4, duration: 560, ease: 'Quad.easeIn', onComplete: () => onLand(flying.x, flying.y) }) });
  scene.tweens.add({ targets: flying, angle: 720 * dir, duration: 1040 });
  scene.tweens.add({ targets: flying, alpha: 0, delay: 2600, duration: 500, onComplete: () => flying.destroy() });
}

/** The shell's fading smoke trail up to step i of a flight path. */
export function drawTrail(g: Phaser.GameObjects.Graphics, path: Float32Array, i: number): void {
  g.clear();
  const from = Math.max(0, i - 70);
  for (let k = from; k < i; k += 2) {
    const f = (k - from) / Math.max(1, i - from);
    g.fillStyle(0xffffff, 0.08 + f * 0.35).fillCircle(path[k * 2], path[k * 2 + 1], 2 + f * 3);
  }
}
