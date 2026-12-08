import Phaser from 'phaser';
import { ensurePixel } from '@core';
import { cometPath } from './comet';
import {
  type Planet, CAPTURE, SHIP_HIT, orbitSpeed, launchSpeed, makeTextures, makeStarfield, makePlanet, paintRing, swingPlanet, heading,
} from './space';
import { frameDemo } from './frame';
import { spaceSides, scrollSides } from './panels';

// The menu's live backdrop, an arcade cabinet's attract mode: a bot hops the real ship from planet to
// planet (space.ts: the Play scene's planets, orbits, red shrinking orbits, moving planets, stars,
// orbit and launch speeds, capture band and camera; comet.ts: its comets). In orbit it watches where
// the ship's tangent would carry it and launches when that line crosses the next planet's capture
// band, aiming for the dotted ring, now and then for the planet after it; once in a while it lets go
// early and drifts off into space, burns up on a red orbit or meets a comet, and a new run starts
// quietly further up the climb. Space scrolls in a container (the menu's camera stays still); the
// ship and its flame are placed on the screen each frame. It opens mid-climb, never touches the
// score, the best, the platform or the sound, sits at depth -220 to -180 (under the menu theme's
// vignette at -50) and stops with the menu. Space keeps its 720 x 1280 field: full screen on a phone,
// framed in the middle of a landscape screen on its own camera, deep space and its stars on both
// sides (frame.ts, panels.ts).

const D = -200;
// the caught planet sits lower than in play (CAM_OFFSET 860), in the open band between the menu's
// how-to card and its bottom row, so the ship circling it is not hidden behind the card
const VIEW_AT = 1040;
const int = (a: number, b: number): number => Phaser.Math.Between(a, b);

interface Rock { img: Phaser.GameObjects.Image; vx: number; vy: number }

export function attractOrbit(scene: Phaser.Scene): void {
  makeTextures(scene);
  const frame = frameDemo(scene, D - 25, D + 25, '#070614');
  const sides = frame.land ? spaceSides(scene, frame, D - 150) : null;
  const { far, near } = makeStarfield(scene, D);
  const world = scene.add.container(0, 0).setDepth(D);
  const flame = scene.add.particles(0, 0, ensurePixel(scene), {
    lifespan: 300, frequency: 30, speed: { min: 0, max: 15 }, scale: { start: 2.4, end: 0 },
    alpha: { start: 0.55, end: 0 }, tint: [0xffd23f, 0xff8a1f, 0xffffff], emitting: true,
  }).setDepth(D + 19);
  const ship = scene.add.image(0, 0, 'oh-ship').setScale(0.52).setDepth(D + 20);
  const sparks = scene.add.particles(0, 0, ensurePixel(scene), {
    speed: { min: 60, max: 300 }, angle: { min: 0, max: 360 }, scale: { start: 3, end: 0 }, lifespan: { min: 250, max: 600 },
    alpha: { start: 1, end: 0 }, emitting: false,
  }).setDepth(D + 21);

  let planets: Planet[] = [];
  let pickups: Phaser.GameObjects.Image[] = [];
  let rocks: Rock[] = [];
  let cur!: Planet;
  let left: Planet | null = null;
  let made = 0, ang = 0, rad = 0, dir = 1, vx = 0, vy = 0, x = 0, y = 0, clock = 0, flyTime = 0, onOrbit = 0;
  let camY = 0, view = { y: 0 }, cometT = 3, waitT = 0, sloppy = false;
  let mode: 'orbit' | 'fly' | 'dead' = 'orbit';

  const level = (): number => 1 + Math.floor(cur.idx / 6);
  const sx = (): number => x;
  const sy = (): number => y - view.y;

  const addPlanet = (fx?: number, fy?: number): void => {
    const idx = made++;
    const prev = planets[planets.length - 1];
    const p = makePlanet(scene, idx, prev, fx, fy, D, world);
    planets.push(p);
    paintRing(p, clock, false);
    // stars between the previous planet and this one, as in play
    if (prev && idx > 1 && Math.random() < 0.75) {
      const mx = (prev.x + p.x) / 2, my = (prev.y + p.y) / 2;
      for (let i = int(1, 3); i > 0; i--) {
        const img = scene.add.image(Phaser.Math.Clamp(mx + int(-140, 140), 50, 670), my + int(-60, 60), 'oh-star');
        world.add(img);
        scene.tweens.add({ targets: img, angle: 360, duration: 3000, repeat: -1 });
        pickups.push(img);
      }
    }
  };

  const clear = (): void => {
    for (const p of planets) { scene.tweens.killTweensOf(p.body); p.body.destroy(); p.ring.destroy(); }
    for (const s of pickups) { scene.tweens.killTweensOf(s); s.destroy(); }
    for (const r of rocks) r.img.destroy();
    planets = []; pickups = []; rocks = [];
  };

  const place = (): void => {
    x = cur.x + Math.cos(ang) * rad; y = cur.y + Math.sin(ang) * rad;
  };

  /** A new run some way up the climb: the ship circling the bottom planet, five more above it. */
  const start = (): void => {
    clear();
    made = int(2, 24);
    addPlanet(360, 900);
    while (planets.length < 6) addPlanet();
    cur = planets[0]; cur.visited = true; left = null;
    ang = -Math.PI / 2; rad = cur.orbit; dir = Math.random() < 0.5 ? 1 : -1;
    camY = cur.y - VIEW_AT; scene.tweens.killTweensOf(view); view.y = camY;
    mode = 'orbit'; onOrbit = 0; cometT = 3; sloppy = false;
    place();
    ship.setAlpha(1).setScale(0.52).setVisible(true).clearTint();
    flame.start();
    world.setAlpha(0);
    scene.tweens.add({ targets: world, alpha: 1, duration: 350 });
    paintRing(cur, clock, true);
  };

  /** Where the tangent line from the ship passes `q` (its centre `t` px ahead): the miss distance. */
  const aimAt = (q: Planet, h: number, speed: number): number => {
    const ux = Math.cos(h), uy = Math.sin(h);
    let qx = q.x;
    const t0 = ((q.x - x) * ux + (q.y - y) * uy) / speed;
    if (q.kind === 'moving' && t0 > 0) qx = q.baseX + Math.sin((clock + t0) * 1.1 + q.phase) * q.swing;
    const wx = qx - x, wy = q.y - y, t = wx * ux + wy * uy;
    if (t <= 0) return Infinity;
    return Math.hypot(wx - t * ux, wy - t * uy);
  };

  const launch = (): void => {
    const h = heading(ang, dir), speed = launchSpeed(level());
    vx = Math.cos(h) * speed; vy = Math.sin(h) * speed;
    left = cur; mode = 'fly'; flyTime = 0; ship.clearTint();
    flame.setConfig({
      lifespan: 380, frequency: 10, speed: { min: 0, max: 30 }, scale: { start: 4, end: 0 }, alpha: { start: 1, end: 0 }, tint: [0xffd23f, 0xff8a1f, 0xffffff],
    });
    scene.tweens.add({ targets: ship, scale: 0.62, duration: 80, yoyo: true });
    paintRing(cur, clock, false);
  };

  const capture = (q: Planet, d: number): void => {
    const rx = x - q.x, ry = y - q.y;
    dir = rx * vy - ry * vx >= 0 ? 1 : -1;
    ang = Math.atan2(ry, rx); rad = d;
    const was = cur;
    cur = q; mode = 'orbit'; onOrbit = 0;
    sloppy = Math.random() < 0.08;
    flame.setConfig({
      lifespan: 300, frequency: 30, speed: { min: 0, max: 15 }, scale: { start: 2.4, end: 0 }, alpha: { start: 0.55, end: 0 }, tint: [0xffd23f, 0xff8a1f, 0xffffff],
    });
    sparks.setParticleTint(q.col); sparks.explode(14, sx(), sy());
    scene.tweens.add({ targets: q.body, scale: 1.12, duration: 90, yoyo: true });
    q.visited = true;
    if (q.kind === 'shrink') q.orbit = q.orbit0;
    camY = Math.min(camY, q.y - VIEW_AT);
    scene.tweens.add({ targets: view, y: camY, duration: 700, ease: 'Sine.easeInOut' });
    paintRing(q, clock, true);
    if (was !== q) paintRing(was, clock, false);
    while (made - q.idx < 5) addPlanet();
    const bottom = camY + 2200;
    planets = planets.filter((p) => {
      if (p === q || p === left || p.y < bottom) return true;
      scene.tweens.killTweensOf(p.body); p.body.destroy(); p.ring.destroy();
      return false;
    });
  };

  const die = (lost: boolean): void => {
    mode = 'dead';
    flame.stop();
    if (lost) scene.tweens.add({ targets: ship, alpha: 0, scale: 0.2, duration: 900 });
    else { ship.setVisible(false); sparks.setParticleTint(0xffd23f); sparks.explode(30, sx(), sy()); sparks.setParticleTint(0xff8a1f); sparks.explode(20, sx(), sy()); }
    waitT = 1.4;
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    if (dt <= 0) return;
    clock += dt;
    world.y = -view.y;
    far.tilePositionY = view.y * 0.15;
    near.tilePositionY = view.y * 0.4;
    if (sides) scrollSides(sides, view.y);
    for (const p of planets) {
      swingPlanet(p, clock);
      if (p.kind === 'shrink') paintRing(p, clock, p === cur && mode !== 'dead');
    }

    if (mode === 'dead') {
      if (waitT > 0) {
        waitT -= dt;
        if (waitT <= 0) scene.tweens.add({ targets: world, alpha: 0, duration: 250, onComplete: () => { if (ship.active) start(); } });
      }
      if (ship.alpha > 0) { x += vx * dt; y += vy * dt; ship.setPosition(sx(), sy()); }
    } else if (mode === 'orbit') {
      onOrbit += dt;
      const p = cur;
      if (p.kind === 'shrink') {
        const lap = (2 * Math.PI * p.orbit0) / orbitSpeed(level());
        const laps = Math.max(1.6, 3.2 - level() * 0.2);
        p.orbit = Math.max(p.r - 4, p.orbit - ((p.orbit0 - p.r - 6) / (laps * lap)) * dt);
        if (p.orbit < p.r + 30 && Math.floor(clock * 6) % 2 === 0) ship.setTint(0xff6b5a); else ship.clearTint();
      }
      rad += (p.orbit - rad) * Math.min(1, dt * 4);
      ang += dir * (orbitSpeed(level()) / Math.max(40, rad)) * dt;
      place();
      const h = heading(ang, dir);
      ship.setPosition(sx(), sy()).setRotation(h + Math.PI / 2);
      flame.setPosition(sx() - Math.cos(h) * 20, sy() - Math.sin(h) * 20);
      if (rad <= p.r + 6) { die(false); return; }
      // the bot: launch when the tangent crosses the next planet's band (the dotted ring if it can);
      // a sloppy turn lets go at once, wherever the nose points
      if (onOrbit > 0.6) {
        const speed = launchSpeed(level());
        const ahead = planets.filter((q) => q.idx > p.idx && q.idx <= p.idx + 2);
        const fine = onOrbit < 3 && p.kind !== 'shrink' ? 10 : CAPTURE - 4;
        const go = sloppy || ahead.some((q) => {
          const d = aimAt(q, h, speed);
          return d < q.orbit + fine && d > q.r + 10;
        });
        if (go) launch();
      }
    } else {
      const h = Math.atan2(vy, vx);
      const n = Math.max(1, Math.ceil((Math.hypot(vx, vy) * dt) / 10));
      flight: for (let i = 0; i < n; i++) {
        flyTime += dt / n;
        x += (vx * dt) / n; y += (vy * dt) / n;
        for (const q of planets) {
          if (q === left && flyTime < 0.35) continue;
          const d = Math.hypot(x - q.x, y - q.y);
          if (d < q.orbit + CAPTURE) { capture(q, d); break flight; }
        }
      }
      ship.setPosition(sx(), sy()).setRotation(h + Math.PI / 2);
      flame.setPosition(sx() - Math.cos(h) * 22, sy() - Math.sin(h) * 22);
      if (mode === 'fly' && (x < -40 || x > 760 || y - Math.max(view.y, camY) > 1320 + VIEW_AT - 860 || y - Math.min(view.y, camY) < -160)) die(true);
    }

    // stars
    pickups = pickups.filter((s) => {
      if (mode !== 'dead' && Phaser.Math.Distance.Between(s.x, s.y, x, y) < 40) {
        sparks.setParticleTint(0xffd23f); sparks.explode(12, s.x, s.y - view.y);
        scene.tweens.killTweensOf(s); s.destroy();
        return false;
      }
      if (s.y > view.y + 2200) { scene.tweens.killTweensOf(s); s.destroy(); return false; }
      return true;
    });

    // comets from level 2, on paths clear of the orbit the ship is on
    if (mode !== 'dead' && level() >= 2) {
      cometT -= dt;
      if (cometT <= 0) {
        cometT = Math.max(1.6, 5.5 - level() * 0.45) * Phaser.Math.FloatBetween(0.8, 1.3);
        const path = cometPath(int, view.y, cur.y, cur.orbit0, level());
        if (path) {
          const fromLeft = Math.random() < 0.5;
          const img = scene.add.image(fromLeft ? -80 : 800, path.y, Math.random() < 0.5 ? 'oh-meteor1' : 'oh-meteor2').setScale(0.6);
          world.add(img);
          rocks.push({ img, vx: fromLeft ? path.speed : -path.speed, vy: path.vy });
        }
      }
    }
    rocks = rocks.filter((r) => {
      r.img.x += r.vx * dt; r.img.y += r.vy * dt; r.img.angle += dt * 120;
      if (mode !== 'dead' && Phaser.Math.Distance.Between(r.img.x, r.img.y, x, y) < SHIP_HIT + r.img.displayWidth * 0.32) die(false);
      if (r.img.x < -200 || r.img.x > 920) { r.img.destroy(); return false; }
      return true;
    });
  };

  start();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
