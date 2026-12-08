import Phaser from 'phaser';
import { rng } from '@core';

// Orbit Hop's space, shared by the Play scene and the menu's attract mode (demo.ts): the flight
// numbers, the starfield and star textures, the planets (where the next one goes, its orbit, kind and
// look) and their dotted orbit rings. Every piece takes a depth base (0 in play, far below the menu's
// vignette in the demo) and an optional parent container (the demo scrolls a container instead of
// the camera).

export const LAUNCH_V = 640;          // px/s along the tangent
export const CAPTURE = 26;            // capture band outside an orbit ring
export const SHIP_HIT = 26;
export const PLANET_COLS = [0xe8433a, 0x3b6fe0, 0xffd83a, 0x35b85a, 0x9b4fd8, 0x45dcf2, 0xff8a1f, 0xff6fc8];
export const CAM_OFFSET = 860;        // the caught planet sits this far below the top of the view

export type Kind = 'normal' | 'shrink' | 'moving';

export interface Planet {
  idx: number;
  x: number;
  y: number;
  baseX: number;
  r: number;
  orbit: number;
  orbit0: number;
  kind: Kind;
  swing: number;              // moving planets: horizontal amplitude
  phase: number;
  dir: number;                // orbit direction a ship would get by default (for the ring arrows)
  col: number;
  body: Phaser.GameObjects.Container;
  ring: Phaser.GameObjects.Graphics;
  visited: boolean;
}

/** Speed along the orbit and launch speed at a level. */
export const orbitSpeed = (level: number): number => 250 + Math.min(150, level * 14);
export const launchSpeed = (level: number): number => LAUNCH_V + Math.min(160, level * 14);

export function makeTextures(scene: Phaser.Scene): void {
  for (const [key, n, a] of [['oh-stars-far', 90, 0.35], ['oh-stars-near', 40, 0.7]] as const) {
    if (scene.textures.exists(key)) continue;
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    for (let i = 0; i < n; i++) {
      g.fillStyle(rng.pick([0xffffff, 0xbdd8ff, 0xffe6b0]), Phaser.Math.FloatBetween(a * 0.4, a));
      const s = key === 'oh-stars-near' && rng.chance(0.3) ? 3 : 2;
      g.fillRect(rng.int(0, 254), rng.int(0, 254), s, s);
    }
    g.generateTexture(key, 256, 256);
    g.destroy();
  }
  if (!scene.textures.exists('oh-star')) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    const pts: Phaser.Math.Vector2[] = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? 9 : 21;
      pts.push(new Phaser.Math.Vector2(24 + Math.cos(a) * rr, 24 + Math.sin(a) * rr));
    }
    g.fillStyle(0xffd23f, 0.25).fillCircle(24, 24, 23);
    g.fillStyle(0xffd23f, 1).fillPoints(pts, true);
    g.lineStyle(3, 0x000000, 0.7).strokePoints(pts, true);
    g.fillStyle(0xffffff, 0.7).fillCircle(20, 19, 4);
    g.generateTexture('oh-star', 48, 48);
    g.destroy();
  }
}

/** The two parallax star layers (fixed to the screen; scroll them with `tilePositionY`). */
export function makeStarfield(scene: Phaser.Scene, depth = 0): { far: Phaser.GameObjects.TileSprite; near: Phaser.GameObjects.TileSprite } {
  const far = scene.add.tileSprite(0, 0, 720, 1280, 'oh-stars-far').setOrigin(0).setScrollFactor(0).setDepth(depth - 20);
  const near = scene.add.tileSprite(0, 0, 720, 1280, 'oh-stars-near').setOrigin(0).setScrollFactor(0).setDepth(depth - 19);
  return { far, near };
}

/**
 * Planet number `idx` above `prev` (or at (fx, fy) for the first): its orbit, size, place, kind,
 * colour and look, popping in. The rules are the Play scene's; the pickups between it and `prev` are
 * the caller's (they roll after it).
 */
export function makePlanet(
  scene: Phaser.Scene, idx: number, prev: Planet | undefined, fx?: number, fy?: number, depth = 0, parent?: Phaser.GameObjects.Container,
): Planet {
  const lvl = 1 + Math.floor(idx / 6);
  const orbit = fx !== undefined ? 120 : Math.max(62, rng.int(88, 125) - lvl * 5);
  const r = Math.max(24, Math.min(orbit - 26, rng.int(30, 50)));
  let x = fx ?? 360, y = fy ?? 0;
  if (prev) {
    const dy = rng.int(310, 390) + Math.min(110, lvl * 12);
    y = prev.y - dy;
    for (let tries = 0; tries < 12; tries++) {
      x = rng.int(70 + orbit, 650 - orbit);
      if (Math.abs(x - prev.x) > 90 || tries > 8) break;
    }
    // keep the two orbits apart
    const d = Math.hypot(x - prev.x, y - prev.y);
    if (d < orbit + prev.orbit0 + 70) y -= orbit + prev.orbit0 + 70 - d;
  }
  let kind: Kind = 'normal';
  if (idx >= 7 && rng.chance(Math.min(0.4, 0.15 + idx * 0.008))) kind = 'shrink';
  else if (idx >= 12 && rng.chance(Math.min(0.45, 0.2 + idx * 0.008))) kind = 'moving';
  const col = PLANET_COLS[idx % PLANET_COLS.length];
  const body = scene.add.container(x, y).setDepth(depth + 10);
  const g = scene.add.graphics();
  g.fillStyle(col, 0.18).fillCircle(0, 0, r + 14);
  g.fillStyle(col, 1).fillCircle(0, 0, r);
  g.fillStyle(0x000000, 0.22).fillCircle(r * 0.32, r * 0.3, r * 0.82);
  g.fillStyle(col, 1).fillCircle(-r * 0.12, -r * 0.12, r * 0.74);
  for (let i = 0; i < 3; i++) {
    g.fillStyle(0x000000, 0.16).fillCircle(rng.int(-r * 0.5, r * 0.4), rng.int(-r * 0.5, r * 0.4), rng.int(4, Math.max(5, r * 0.22)));
  }
  g.fillStyle(0xffffff, 0.35).fillCircle(-r * 0.4, -r * 0.42, r * 0.18);
  body.add(g);
  if (rng.chance(0.35)) {
    const ringG = scene.add.graphics();
    ringG.lineStyle(5, 0xffffff, 0.45).strokeEllipse(0, 0, r * 2.9, r * 0.8);
    ringG.angle = rng.int(-25, 25);
    body.add(ringG);
  }
  const ring = scene.add.graphics({ x, y }).setDepth(depth + 9);
  // in a container the ring goes under the body (a container draws in list order, not by depth)
  parent?.add([ring, body]);
  const p: Planet = {
    idx, x, y, baseX: x, r, orbit, orbit0: orbit, kind, swing: kind === 'moving' ? rng.int(50, 90) : 0,
    phase: rng.int(0, 628) / 100, dir: rng.chance(0.5) ? 1 : -1, col, body, ring, visited: false,
  };
  if (p.kind === 'moving') {
    p.swing = Math.min(p.swing, 650 - orbit - x, x - 70 - orbit, 90);
    if (p.swing < 30) p.kind = 'normal';
  }
  body.setScale(0);
  scene.tweens.add({ targets: body, scale: 1, duration: 400, ease: 'Back.easeOut' });
  return p;
}

/**
 * A planet's orbit ring: a faint band where the ship gets caught and a dotted line on the orbit; a
 * red (shrinking) orbit turns its dots and has inward chevrons. `current`: the ship is on it.
 */
export function paintRing(p: Planet, clock: number, current: boolean): void {
  const g = p.ring;
  g.clear();
  const shrink = p.kind === 'shrink';
  const col = shrink ? 0xff5a4a : 0xffffff;
  const a = p.visited && !current ? 0.2 : shrink ? 0.9 : 0.75;
  g.lineStyle(CAPTURE, col, a * 0.1).strokeCircle(0, 0, p.orbit + CAPTURE / 2);
  const n = Math.max(24, Math.floor(p.orbit / 3.4));
  for (let i = 0; i < n; i++) {
    if (shrink && i % 2) continue;
    const t0 = (i / n) * Math.PI * 2 + (shrink ? clock * 0.6 : 0);
    g.fillStyle(col, a).fillCircle(Math.cos(t0) * p.orbit, Math.sin(t0) * p.orbit, shrink ? 4 : 3);
  }
  if (shrink) {
    // inward chevrons: this orbit closes in
    for (let i = 0; i < 4; i++) {
      const t0 = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const ox = Math.cos(t0) * (p.orbit + 14), oy = Math.sin(t0) * (p.orbit + 14);
      const ix = Math.cos(t0) * (p.orbit + 2), iy = Math.sin(t0) * (p.orbit + 2);
      const px = -Math.sin(t0) * 8, py = Math.cos(t0) * 8;
      g.lineStyle(4, col, a).beginPath().moveTo(ox + px, oy + py).lineTo(ix, iy).lineTo(ox - px, oy - py).strokePath();
    }
  }
}

/** A moving planet's sideways slide for a clock in seconds. */
export function swingPlanet(p: Planet, clock: number): void {
  if (p.kind !== 'moving') return;
  p.x = p.baseX + Math.sin(clock * 1.1 + p.phase) * p.swing;
  p.body.x = p.x;
  p.ring.x = p.x;
}

/** The ship's heading on its orbit (radians): the tangent in its direction of travel. */
export const heading = (ang: number, dir: number): number => ang + (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
