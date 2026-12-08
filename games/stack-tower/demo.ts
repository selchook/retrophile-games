import Phaser from 'phaser';
import {
  BLOCK_H, START_W, SLIDE_LIM, BASE_COLOR, blockColor, makeBlockView, skyColor, starAlpha, makeStarTexture, makeGround, baseY,
} from './view';

// The menu's live backdrop, an arcade cabinet's attract mode: a bot stacks the real tower (the Play
// scene's blocks, rainbow colours, sky, stars, clouds and ground, with the Play scene's slide speed,
// 9 px perfect window, overhang slicing and camera climb; the climb keeps the top floor between the
// best line and PLAY, where the menu leaves the sky open). The bot lets go a little early or late
// most of the time, so blocks get trimmed and slices fall; now and then it lands a perfect drop or
// misses outright. After a miss, or at 34 floors, the tower sinks away and a new one starts. It never
// touches the score, the best, the platform or the sound. It opens on a tower already 9 floors high,
// sits at depth -100 and below, under the menu theme's vignette (-50), and stops with the menu.

interface Blk { x: number; y: number; w: number; c: Phaser.GameObjects.Container }

const D = -100;
const PERFECT = 9;
const OPEN_FLOORS = 9;
const TOP_FLOORS = 34;

export function attractTower(scene: Phaser.Scene): void {
  const { width, height } = scene.scale;
  makeStarTexture(scene);
  const sky = scene.add.rectangle(0, 0, width, height, skyColor(OPEN_FLOORS)).setOrigin(0).setDepth(D - 30);
  const stars = scene.add.tileSprite(0, 0, width, height, 'st-stars').setOrigin(0).setDepth(D - 29).setAlpha(0);
  // the world scrolls like the Play scene's camera: everything on the tower lives in this container
  const world = scene.add.container(0, 0).setDepth(D - 20);
  const clouds: Phaser.GameObjects.Ellipse[] = [];
  for (let i = 0; i < 7; i++) {
    const cl = scene.add.ellipse(Phaser.Math.Between(0, width), height - 300 - i * 420, Phaser.Math.Between(160, 260), Phaser.Math.Between(44, 70), 0xffffff, 0.35);
    clouds.push(cl);
  }
  world.add(clouds);
  world.add(makeGround(scene, 0));
  const dust = scene.add.particles(0, 0, '__WHITE', {
    speed: { min: 40, max: 160 }, angle: { min: 0, max: 360 }, scale: { start: 3, end: 0 }, lifespan: { min: 250, max: 600 },
    alpha: { start: 0.9, end: 0 }, emitting: false,
  });
  world.add(dust);

  let stack: Blk[] = [];
  let cur: Blk | null = null;
  let floors = 0, dir = 1, speed = 300, armT = 0, aim = 0, scroll = 0, waitT = 0, streak = 0;

  const block = (x: number, y: number, w: number, color: number): Blk => {
    const c = makeBlockView(scene, x, y, w, color);
    world.add(c);
    return { x, y, w, c };
  };

  /** The bot's plan for the next drop: mostly a few px off (a trim), a perfect now and then, rarely a miss. */
  const plan = (): void => {
    const r = Math.random();
    const top = stack[stack.length - 1];
    const side = Math.random() < 0.5 ? -1 : 1;
    const fits = (o: number) => Math.abs(top.x + o - width / 2) < SLIDE_LIM - 4;
    if (r < 0.04 && floors > OPEN_FLOORS + 2 && (fits(side * (top.w + 30)) || fits(-side * (top.w + 30)))) {
      aim = fits(side * (top.w + 30)) ? side * (top.w + 30) : -side * (top.w + 30);
    } else if (r < 0.35) aim = Phaser.Math.Between(-5, 5);
    else aim = side * Phaser.Math.Between(10, 34);
  };

  const spawnNext = (): void => {
    const top = stack[stack.length - 1];
    dir = floors % 2 === 0 ? 1 : -1;
    const x = Phaser.Math.Clamp(top.x - dir * (top.w + 30), width / 2 - SLIDE_LIM, width / 2 + SLIDE_LIM);
    cur = block(x, top.y - BLOCK_H, top.w, blockColor(floors + 1));
    cur.c.setAlpha(0);
    scene.tweens.add({ targets: cur.c, alpha: 1, duration: 150 });
    armT = 0.35;
    speed = Math.min(860, 300 + floors * 11) * Phaser.Math.Between(85, 118) / 100;
    plan();
  };

  const climb = (y: number, ms: number): void => {
    scene.tweens.add({ targets: world, y: -Math.min(0, y - height * 0.42), duration: ms, ease: 'Sine.easeOut' });
  };

  /** Places a block as PlayScene.drop does: a perfect keeps the width (and regrows after 3), else the overhang falls. */
  const place = (b: Blk, quiet = false): void => {
    const top = stack[stack.length - 1];
    const dx = b.x - top.x;
    let nx: number, nw: number;
    if (Math.abs(dx) <= PERFECT) {
      streak++;
      nx = top.x; nw = streak >= 3 ? Math.min(START_W, top.w + 18) : top.w;
      if (!quiet) {
        const ring = scene.add.rectangle(nx, b.y, nw + 8, BLOCK_H + 8).setStrokeStyle(6, 0xffffff, 1);
        world.add(ring);
        scene.tweens.add({ targets: ring, scaleX: 1.25, scaleY: 1.8, alpha: 0, duration: 380, onComplete: () => ring.destroy() });
      }
    } else {
      streak = 0;
      nx = top.x + dx / 2; nw = top.w - Math.abs(dx);
      const cw = Math.abs(dx);
      const cx = dx > 0 ? nx + nw / 2 + cw / 2 : nx - nw / 2 - cw / 2;
      if (!quiet) {
        const slice = block(cx, b.y, cw, blockColor(floors + 1));
        scene.tweens.add({
          targets: slice.c, y: b.y + 900, x: cx + Math.sign(dx) * 140, angle: Math.sign(dx) * Phaser.Math.Between(60, 140), alpha: 0,
          duration: 1100, ease: 'Quad.easeIn', onComplete: () => slice.c.destroy(),
        });
      }
    }
    b.c.destroy();
    const placed = block(nx, b.y, nw, blockColor(floors + 1));
    stack.push(placed);
    floors++;
    if (!quiet) {
      placed.c.setScale(1.04, 0.8);
      scene.tweens.add({ targets: placed.c, scaleX: 1, scaleY: 1, duration: 180, ease: 'Back.easeOut' });
      dust.setParticleTint(blockColor(floors)); dust.explode(8, nx - nw / 2, b.y + BLOCK_H / 2);
      dust.setParticleTint(0xffffff); dust.explode(8, nx + nw / 2, b.y + BLOCK_H / 2);
    }
    climb(placed.y, quiet ? 0 : 350);
  };

  /** A new tower: the old one sinks away, the plinth and a few floors rise in its place. */
  const build = (): void => {
    for (const b of stack) b.c.destroy();
    stack = [block(width / 2, baseY(height), START_W, BASE_COLOR)];
    floors = 0; streak = 0;
    for (let k = 0; k < OPEN_FLOORS; k++) {
      const top = stack[stack.length - 1];
      const b = block(top.x + (k % 3 === 0 ? 2 : (k % 2 ? 12 : -10)), top.y - BLOCK_H, top.w, blockColor(floors + 1));
      place(b, true);
    }
    spawnNext();
  };

  const miss = (b: Blk): void => {
    cur = null;
    scene.tweens.add({ targets: b.c, y: b.y + 1100, angle: dir * 160, duration: 1100, ease: 'Quad.easeIn', onComplete: () => b.c.destroy() });
    stack.slice(-6).forEach((s, i) => scene.tweens.add({ targets: s.c, angle: i % 2 ? 2 : -2, duration: 90, yoyo: true, repeat: 3 }));
    waitT = 1.6;
  };

  const restart = (): void => {
    // the finished tower slides down out of sight, then a fresh one starts at the ground
    cur?.c.destroy(); cur = null;
    waitT = 99;
    scene.tweens.add({
      targets: world, alpha: 0, duration: 500,
      onComplete: () => { world.y = 0; build(); scene.tweens.add({ targets: world, alpha: 1, duration: 400 }); waitT = 0; },
    });
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    if (dt <= 0) return;
    scroll = -world.y;
    sky.fillColor = skyColor(floors);
    stars.setAlpha(starAlpha(floors));
    stars.tilePositionY = scroll * 0.2;
    for (const cl of clouds) {
      cl.x += 20 * dt * (cl.width > 210 ? 1 : 0.6);
      if (cl.x > width + 150) cl.x = -150;
      if (cl.y - scroll > height + 100) cl.y -= 7 * 420;
    }
    if (waitT > 0) {
      waitT -= dt;
      if (waitT <= 0) restart();
      return;
    }
    if (!cur) return;
    armT = Math.max(0, armT - dt);
    const prev = cur.x;
    cur.x += dir * speed * dt;
    if (cur.x > width / 2 + SLIDE_LIM) { cur.x = width / 2 + SLIDE_LIM; dir = -1; }
    if (cur.x < width / 2 - SLIDE_LIM) { cur.x = width / 2 - SLIDE_LIM; dir = 1; }
    cur.c.x = cur.x;
    if (armT > 0) return;
    // let go when the block passes the aimed spot over the tower
    const top = stack[stack.length - 1];
    const goal = top.x + aim;
    if ((prev - goal) * (cur.x - goal) <= 0 || Math.abs(cur.x - goal) < 2) {
      const b = cur;
      b.x = Math.abs(aim) < top.w ? goal : b.x;
      b.c.x = b.x;
      if (top.w - Math.abs(b.x - top.x) <= 0) { miss(b); return; }
      cur = null;
      place(b);
      if (floors >= TOP_FLOORS) { waitT = 1.4; return; }
      spawnNext();
    }
  };

  build();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
