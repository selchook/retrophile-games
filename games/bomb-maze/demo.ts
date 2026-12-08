import Phaser from 'phaser';
import { rng } from '@core';
import { BOT_PREFIXES } from './cast';
import { makeMazeTextures } from './art';
import { menuFieldCamera } from './frame';
import {
  MAZE_REGION, paintArena,
  COLS, ROWS, FUSE, FLAME, WALL, CRATE, DIRS, idx, cx, cy, type PowerKind,
  floorTile, wallTile, crateTile, breakCrateTile, bombSprite, bombBlink, flameTile, powerTile, actorSprites, placeActor, actorDeath,
} from './view';
import { INF, blastCells, danger, search, inLine, type BoardState } from './brain';

// The menu's live backdrop: an attract mode. Four bombers (your character and three bots) fight it
// out in a real maze, drawn by the Play scene's own pieces (view.ts) where it puts them, and steered
// by the bots' own brain (brain.ts): flee blasts, bomb a rival in line or a crate when an escape
// exists, hunt, else open the way. It opens mid-round (half the crates already gone, power-ups
// lying about), and when one bomber is left standing a new maze is dealt quietly. No sound, score or
// platform calls; everything sits below the menu's vignette (depth -50) and stops with the menu.

const D = -200;

interface Bomber {
  img: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  skin: string;
  cx: number; cy: number; tx: number; ty: number; p: number; moving: boolean; bob: number;
  speed: number; range: number; maxBombs: number; placed: number; alive: boolean; think: number;
}
interface Bomb { c: number; t: number; range: number; owner: Bomber; img: Phaser.GameObjects.Image; spark: Phaser.GameObjects.Particles.ParticleEmitter }

export function mazeDemo(scene: Phaser.Scene): void {
  makeMazeTextures(scene);
  // landscape: the maze framed as in the Play scene, by a camera of its own (frame.ts), the arena
  // painted round it
  const view = menuFieldCamera(scene, MAZE_REGION, -50);
  if (view.land) {
    const { width, height } = scene.scale;
    if (!scene.textures.exists('bm-arena')) {
      const tex = scene.textures.createCanvas('bm-arena', width, height);
      if (tex) { paintArena(tex.getContext(), width, height, view.screen); tex.refresh(); }
    }
    scene.add.image(MAZE_REGION.x + MAZE_REGION.w / 2, MAZE_REGION.y + MAZE_REGION.h / 2, 'bm-arena').setScale(1 / view.zoom).setDepth(D - 50);
  }
  const S: BoardState & { bombs: Bomb[]; bombAt: Array<Bomb | null> } = {
    grid: new Uint8Array(COLS * ROWS), bombAt: [], bombs: [], flameUntil: new Float32Array(COLS * ROWS), now: 0,
  };
  let tiles: Array<Phaser.GameObjects.Image | null> = [];
  let powers: Array<Phaser.GameObjects.Image | null> = [];
  let actors: Bomber[] = [];
  let objs: Phaser.GameObjects.GameObject[] = [];
  let deal = 0, rest = 0, clock = 0;
  const marker = scene.add.triangle(0, 0, 0, 0, 22, 0, 11, 14, 0xffd23f).setDepth(D + 120).setStrokeStyle(3, 0x000000);
  scene.tweens.add({ targets: marker, scaleY: 0.7, duration: 300, yoyo: true, repeat: -1 });

  /** Sparks under the menu (the core's burst sits on top of everything). */
  const pop = (x: number, y: number, tint: number[], n: number, speed: number): void => {
    const em = scene.add.particles(x, y, 'spark', {
      speed: { min: speed * 0.3, max: speed }, angle: { min: 0, max: 360 }, scale: { start: 0.9, end: 0 },
      lifespan: { min: 250, max: 600 }, tint, blendMode: 'ADD', emitting: false,
    }).setDepth(D + 110);
    em.explode(n);
    scene.time.delayedCall(800, () => em.destroy());
  };

  const keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => { objs.push(o); return o; };
  const cellOf = (a: Bomber): number => (a.moving && a.p >= 0.5 ? idx(a.tx, a.ty) : idx(a.cx, a.cy));
  const canEnter = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false;
    const i = idx(x, y);
    return S.grid[i] === 0 && !S.bombAt[i];
  };

  /** A new maze, some way into its round: half the crates gone, power-ups about, bombers spread out. */
  const build = (): void => {
    deal++;
    for (const o of objs) { scene.tweens.killTweensOf(o); o.destroy(); }
    for (const b of S.bombs) b.spark.destroy();
    objs = []; actors = []; S.bombs = [];
    S.grid = new Uint8Array(COLS * ROWS);
    S.bombAt = new Array(COLS * ROWS).fill(null);
    S.flameUntil = new Float32Array(COLS * ROWS);
    S.now = 0; clock = 0; rest = 0;
    tiles = new Array(COLS * ROWS).fill(null);
    powers = new Array(COLS * ROWS).fill(null);
    const starts: Array<[number, number]> = rng.shuffle([[1, 1], [11, 13], [11, 1], [1, 13], [5, 7], [7, 5], [3, 9], [9, 9]] as Array<[number, number]>).slice(0, 4);
    const safe = new Set<number>();
    for (const [x, y] of starts) { safe.add(idx(x, y)); for (const [dx, dy] of DIRS) safe.add(idx(x + dx, y + dy)); }
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const i = idx(x, y);
      const border = x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1;
      keep(floorTile(scene, x, y, D));
      if (border || (x % 2 === 0 && y % 2 === 0)) {
        S.grid[i] = WALL;
        keep(wallTile(scene, x, y, border, D));
      } else if (!safe.has(i) && Math.random() < 0.7 * 0.55) {
        S.grid[i] = CRATE;
        tiles[i] = keep(crateTile(scene, x, y, D, false));
      } else if (!safe.has(i) && Math.random() < 0.07) {
        const kind = rng.pick(['range', 'range', 'bomb', 'bomb', 'speed'] as PowerKind[]);
        powers[i] = keep(powerTile(scene, x, y, kind, D));
      }
    }
    const skins = ['pc', ...BOT_PREFIXES.slice(0, 3)];
    starts.forEach(([x, y], k) => {
      const { img, shadow } = actorSprites(scene, x, y, skins[k], D);
      keep(img); keep(shadow);
      const a: Bomber = {
        img, shadow, skin: skins[k], cx: x, cy: y, tx: x, ty: y, p: 0, moving: false, bob: Math.random() * 6,
        speed: 3.2 + Math.random() * 0.6, range: rng.int(2, 3), maxBombs: 2, placed: 0, alive: true, think: 0.3 + k * 0.15,
      };
      actors.push(a);
      placeActor(a, D);
    });
  };

  const dropBomb = (a: Bomber): boolean => {
    if (a.placed >= a.maxBombs || !a.alive) return false;
    const i = cellOf(a);
    if (S.bombAt[i] || S.grid[i] !== 0) return false;
    const { img, spark } = bombSprite(scene, i % COLS, Math.floor(i / COLS), D);
    keep(img); keep(spark);
    const b: Bomb = { c: i, t: FUSE, range: a.range, owner: a, img, spark };
    S.bombAt[i] = b;
    S.bombs.push(b);
    a.placed++;
    return true;
  };

  const explode = (b: Bomb): void => {
    if (S.bombAt[b.c] !== b) return;
    S.bombAt[b.c] = null;
    S.bombs.splice(S.bombs.indexOf(b), 1);
    b.owner.placed = Math.max(0, b.owner.placed - 1);
    scene.tweens.killTweensOf(b.img);
    b.img.destroy(); b.spark.destroy();
    const chain: Bomb[] = [];
    for (const i of blastCells(S, b.c, b.range)) {
      S.flameUntil[i] = S.now + FLAME;
      keep(flameTile(scene, i, b.c, D));
      if (S.grid[i] === CRATE) {
        S.grid[i] = 0;
        const img = tiles[i];
        tiles[i] = null;
        if (img) breakCrateTile(scene, img, rng.int(-40, 40));
        pop(cx(i % COLS), cy(Math.floor(i / COLS)), [0xb5793c, 0x7a4a1f, 0xe2b77a], 10, 220);
        if (Math.random() < 0.32) {
          const kind = rng.pick(['range', 'range', 'bomb', 'bomb', 'speed'] as PowerKind[]);
          const at = deal;
          scene.time.delayedCall(FLAME * 1000 + 30, () => {
            if (at !== deal || S.grid[i] !== 0 || powers[i]) return;
            powers[i] = keep(powerTile(scene, i % COLS, Math.floor(i / COLS), kind, D));
          });
        }
      }
      const pw = powers[i];
      if (pw) { powers[i] = null; scene.tweens.killTweensOf(pw); pw.destroy(); }
      const other = S.bombAt[i];
      if (other && other !== b) chain.push(other);
    }
    pop(cx(b.c % COLS), cy(Math.floor(b.c / COLS)), [0xffd23f, 0xff7a1a, 0xffffff], 18, 320);
    for (const o of chain) explode(o);
  };

  /** The bots' own brain, with the nearest rival in place of the player. */
  const think = (b: Bomber, dt: number): [number, number] | null => {
    if (b.moving) return null;
    b.think -= dt;
    if (b.think > 0) return null;
    b.think = 0.26 * (0.6 + Math.random() * 0.8);
    const here = idx(b.cx, b.cy);
    const d = danger(S);
    if (d[here] < INF) { b.think = 0; return search(S, b.speed, here, d, (i) => d[i] >= INF, false); }
    let foe: Bomber | null = null, best = Infinity;
    for (const o of actors) {
      if (o === b || !o.alive) continue;
      const dist = Math.abs(o.cx - b.cx) + Math.abs(o.cy - b.cy);
      if (dist < best) { best = dist; foe = o; }
    }
    const pc = foe ? cellOf(foe) : -1;
    if (b.placed < b.maxBombs) {
      const hits = pc >= 0 && inLine(S, here, b.range, pc) && Math.random() < 0.7;
      const nearCrate = DIRS.some(([dx, dy]) => S.grid[idx(b.cx + dx, b.cy + dy)] === CRATE);
      if (hits || (nearCrate && Math.random() < 0.45)) {
        const d2 = danger(S, { c: here, range: b.range });
        const esc = search(S, b.speed, here, d2, (i) => d2[i] >= INF, false);
        if (esc && dropBomb(b)) { b.think = 0; return esc; }
      }
    }
    if (pc >= 0 && Math.random() < 0.6) {
      const step = search(S, b.speed, here, d, (i) => i === pc || (inLine(S, i, b.range, pc) && Math.random() < 0.15), true);
      if (step) return step;
    }
    if (Math.random() < 0.7) {
      const step = search(S, b.speed, here, d, (i) => !!powers[i] || DIRS.some(([dx, dy]) => S.grid[i + dx + dy * COLS] === CRATE), true);
      if (step) return step;
    }
    const opts = DIRS.filter(([dx, dy]) => canEnter(b.cx + dx, b.cy + dy) && d[idx(b.cx + dx, b.cy + dy)] >= INF);
    return opts.length ? rng.pick(opts) : null;
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    S.now += dt; clock += dt;
    if (rest > 0) {
      rest -= dt;
      if (rest <= 0) build();
      marker.setVisible(false);
      return;
    }
    for (const a of actors) {
      if (!a.alive) continue;
      const dir = think(a, dt);
      if (dir && !a.moving && canEnter(a.cx + dir[0], a.cy + dir[1])) {
        a.tx = a.cx + dir[0]; a.ty = a.cy + dir[1]; a.p = 0; a.moving = true;
        if (dir[0]) a.img.setFlipX(dir[0] < 0);
      }
      if (a.moving) {
        a.p += a.speed * dt;
        a.bob += dt * a.speed * 3;
        if (a.p >= 1) {
          a.cx = a.tx; a.cy = a.ty; a.p = 0; a.moving = false; a.think = 0;
          const i = idx(a.cx, a.cy), pw = powers[i];
          if (pw) {
            powers[i] = null;
            a.range = Math.min(4, a.range + 1);
            pop(pw.x, pw.y, [0xffd23f, 0xffffff, 0x3ee6ff], 12, 220);
            scene.tweens.killTweensOf(pw);
            scene.tweens.add({ targets: pw, scale: 1.4, alpha: 0, duration: 200, onComplete: () => pw.destroy() });
          }
        }
      }
      placeActor(a, D);
    }
    for (const b of [...S.bombs]) {
      b.t -= dt;
      bombBlink(b.img, b.t);
      if (b.t <= 0) explode(b);
    }
    for (const a of actors) {
      if (!a.alive) continue;
      if (S.flameUntil[cellOf(a)] > S.now) {
        a.alive = false;
        pop(a.img.x, a.img.y - 20, a.skin === 'pc' ? [0x5dff7a, 0xffffff] : [0xff8ac0, 0xffffff, 0x3ee6ff], 18, 300);
        actorDeath(scene, a);
      }
    }
    const pc = actors.find((a) => a.skin === 'pc');
    if (pc?.alive) marker.setVisible(true).setPosition(pc.img.x, pc.img.y - 74);
    else marker.setVisible(false);
    if (actors.filter((a) => a.alive).length <= 1 || clock > 70) rest = 2.2;
  };

  build();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
