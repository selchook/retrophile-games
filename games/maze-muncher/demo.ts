import Phaser from 'phaser';
import { ensurePixel, rng } from '@core';
import {
  COLS, ROWS, TUNNEL_ROW, OUTSIDE, HOUSE_Y, FRUIT_CELL, FRUITS, GHOST_COLORS, DIRS, type Dir, type Mover,
  CELL, setLayout, cx, cy, makeTextures, drawFloor, drawWalls, makeDots, drawMuncher, dirIndex, isOpen, stepMover, ghostTarget, towards,
} from './maze';

// The menu's live backdrop: an arcade cabinet's attract mode. The real maze (maze.ts: the Play
// scene's walls, dots, pellets, ghosts and muncher, where it puts them, with its grid movement and
// the ghosts' own targets) is played by a bot: the muncher heads for the nearest dot by a path that
// keeps clear of the ghosts, runs when one closes in and hunts them after a power pellet. It opens
// mid-level (half the dots gone, the ghosts out); when the muncher loses its three lives or clears
// the maze, a new maze is dealt quietly. No sound, no score, no platform calls; everything sits
// below the menu's vignette (depth -50) and stops with the menu.

const D = -100;
const PAC_SPEED = 6.6, GHOST_SPEED = 6.26, SCARED = 3.5, EYES = 13, SLOW = 3;
const SCHEDULE = [7, 20, 7, 20, 5, 40, 1];

type GState = 'house' | 'leaving' | 'active' | 'eaten';
interface Ghost extends Mover { id: number; state: GState; scared: boolean; wait: number; body: Phaser.GameObjects.Image; eyes: Phaser.GameObjects.Image }

export function muncherDemo(scene: Phaser.Scene): void {
  setLayout();
  makeTextures(scene);
  scene.textures.get('onebit').setFilter(Phaser.Textures.FilterMode.NEAREST);
  const pxKey = ensurePixel(scene);
  drawFloor(scene, D - 10);
  const walls = scene.add.graphics().setDepth(D - 9);
  drawWalls(walls, 0x3a5bff, 0x0b0b40);
  const pac = scene.add.graphics().setDepth(D - 5);
  const fruit = scene.add.image(cx(FRUIT_CELL.x), cy(FRUIT_CELL.y), 'onebit', FRUITS[0]).setDepth(D - 7).setScale((2.3 * CELL) / 36).setVisible(false);
  const ghosts: Ghost[] = GHOST_COLORS.map((_, id) => ({
    id, x: 0, y: 0, dx: 0, dy: 0, state: 'active', scared: false, wait: 0,
    body: scene.add.image(0, 0, 'mm-ghost0').setDepth(D - 4).setScale((CELL / 32) * 1.05),
    eyes: scene.add.image(0, 0, 'mm-eyes1').setDepth(D - 3).setScale((CELL / 32) * 1.05),
  }));
  let dots = new Map<string, Phaser.GameObjects.Arc>(), pellets = new Map<string, Phaser.GameObjects.Arc>();
  const me: Mover = { x: 9, y: 15, dx: -1, dy: 0 };
  let facing: Dir = { x: -1, y: 0 };
  let mouth = 0, fright = 0, modeIdx = 0, modeT = 0, clock = 0, lives = 3, fruitT = 0;
  let dying = 0, freeze = 0, rest = 0;

  /** Pixel sparks under the menu (the core's burst sits on top of everything). */
  const pop = (x: number, y: number, tint: number[], n: number, speed: number): void => {
    const em = scene.add.particles(x, y, pxKey, {
      speed: { min: speed * 0.3, max: speed }, angle: { min: 0, max: 360 }, scale: { start: 2.2, end: 0 },
      lifespan: { min: 250, max: 600 }, tint, emitting: false,
    }).setDepth(D + 5);
    em.explode(n);
    scene.time.delayedCall(800, () => em.destroy());
  };

  const tile = (m: Mover) => ({ x: ((Math.round(m.x) % COLS) + COLS) % COLS, y: Math.round(m.y) });
  const danger = (g: Ghost) => g.state === 'active' && !g.scared;

  /** Places the actors as after a life is lost: muncher at its start, ghosts back out. */
  const resetActors = (): void => {
    me.x = 9; me.y = 15; me.dx = -1; me.dy = 0; facing = { x: -1, y: 0 };
    fright = 0; modeIdx = 0; modeT = 0;
    ghosts.forEach((g, i) => {
      g.scared = false;
      if (i === 0) { g.state = 'active'; g.x = OUTSIDE.x; g.y = OUTSIDE.y; g.dx = -1; g.dy = 0; }
      else { g.state = 'house'; g.x = [9, 8, 9, 10][i]; g.y = HOUSE_Y; g.dx = 0; g.dy = 0; g.wait = i * 1.5; }
      g.body.setVisible(true); g.eyes.setVisible(true);
    });
    freeze = 1;
  };

  /** A new maze, already well under way: about half the dots eaten, the ghosts out hunting. */
  const deal = (): void => {
    for (const d of dots.values()) d.destroy();
    for (const p of pellets.values()) { scene.tweens.killTweensOf(p); p.destroy(); }
    ({ dots, pellets } = makeDots(scene, D - 8));
    // the muncher has cleared one or two regions of the maze already
    const holes = [rng.int(0, 18), rng.int(0, 20), rng.int(0, 18), rng.int(0, 20)];
    for (const [key, d] of [...dots]) {
      const [c, r] = key.split(',').map(Number);
      const near = Math.abs(c - holes[0]) + Math.abs(r - holes[1]) < 9 || Math.abs(c - holes[2]) + Math.abs(r - holes[3]) < 6;
      if (near || rng.chance(0.15)) { d.destroy(); dots.delete(key); }
    }
    for (const [key, p] of [...pellets]) if (rng.chance(0.35)) { scene.tweens.killTweensOf(p); p.destroy(); pellets.delete(key); }
    lives = 3;
    resetActors();
    // the ghosts are already out and about
    const spots = [[1, 1], [17, 1], [1, 19], [17, 19], [4, 5], [14, 13], [6, 17], [12, 3]];
    rng.shuffle(spots);
    ghosts.forEach((g, i) => {
      if (i === 3 && rng.chance(0.5)) return;   // the shy one sometimes still waits in the house
      g.state = 'active'; [g.x, g.y] = spots[i]; g.dx = 0; g.dy = 0;
    });
    const spot = spots[4];
    me.x = spot[0]; me.y = spot[1]; me.dx = 0; me.dy = 0;
    fruit.setFrame(rng.pick(FRUITS)).setVisible(rng.chance(0.6)).setScale((2.3 * CELL) / 36);
    fruitT = 9;
    freeze = 0.4;
  };

  /** The bot's path: BFS over open tiles, ghost tiles (and the tiles next to them) blocked. */
  const choosePac = (m: Mover): void => {
    const start = tile(m);
    const blocked = new Uint8Array(COLS * ROWS);
    for (const g of ghosts) if (danger(g)) {
      const t = tile(g);
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        if (Math.abs(dx) + Math.abs(dy) > 2) continue;
        const x = (t.x + dx + COLS) % COLS, y = t.y + dy;
        if (y >= 0 && y < ROWS) blocked[y * COLS + x] = 1;
      }
    }
    const hunting = fright > 1.2;
    const goal = (x: number, y: number) => {
      if (hunting && ghosts.some((g) => g.state === 'active' && g.scared && tile(g).x === x && tile(g).y === y)) return true;
      if (fruit.visible && x === FRUIT_CELL.x && y === FRUIT_CELL.y) return true;
      return dots.has(`${x},${y}`) || pellets.has(`${x},${y}`);
    };
    const first = new Int8Array(COLS * ROWS).fill(-1);
    const q: Array<[number, number]> = [];
    DIRS.forEach((d, i) => {
      if (!isOpen(start.x + d.x, start.y + d.y)) return;
      const x = (start.x + d.x + COLS) % COLS, y = start.y + d.y;
      if (blocked[y * COLS + x] || first[y * COLS + x] >= 0) return;
      first[y * COLS + x] = i; q.push([x, y]);
    });
    let pick = -1;
    for (let k = 0; k < q.length; k++) {
      const [x, y] = q[k];
      if (goal(x, y)) { pick = first[y * COLS + x]; break; }
      for (const d of DIRS) {
        if (!isOpen(x + d.x, y + d.y)) continue;
        const nx = (x + d.x + COLS) % COLS, ny = y + d.y;
        if (blocked[ny * COLS + nx] || first[ny * COLS + nx] >= 0) continue;
        first[ny * COLS + nx] = first[y * COLS + x]; q.push([nx, ny]);
      }
    }
    if (pick < 0) {
      // cornered: the open way that leads furthest from the nearest ghost
      let best = -1;
      DIRS.forEach((d, i) => {
        if (!isOpen(start.x + d.x, start.y + d.y)) return;
        const near = Math.min(...ghosts.filter(danger).map((g) => Math.hypot(g.x - start.x - d.x, g.y - start.y - d.y)), 99);
        if (near > best) { best = near; pick = i; }
      });
    }
    if (pick >= 0) { m.dx = DIRS[pick].x; m.dy = DIRS[pick].y; }
    if (m.dx || m.dy) facing = { x: m.dx, y: m.dy };
  };

  const chooseGhost = (m: Mover): void => {
    const g = m as Ghost;
    if (g.state === 'eaten' && g.x === OUTSIDE.x && g.y === OUTSIDE.y) {
      g.state = 'house'; g.x = 9; g.y = HOUSE_Y; g.dx = 0; g.dy = 0; g.wait = 0.6; g.scared = false; return;
    }
    let pick: Dir | null;
    if (g.scared && g.state === 'active') {
      const opts = DIRS.filter((d) => !(d.x === -g.dx && d.y === -g.dy && (g.dx || g.dy)) && isOpen(g.x + d.x, g.y + d.y));
      pick = opts.length ? rng.pick(opts) : null;
    } else {
      const scatter = modeIdx % 2 === 0 && modeIdx < 7;
      pick = towards(g, ghostTarget(g.id, g.state === 'eaten', g.x, g.y, me, facing, ghosts[0], scatter, dots.size + pellets.size));
    }
    if (!pick) { g.dx = -g.dx; g.dy = -g.dy; return; }
    g.dx = pick.x; g.dy = pick.y;
  };

  const eatAt = (c: number, r: number): void => {
    const key = `${c},${r}`;
    const d = dots.get(key);
    if (d) { d.destroy(); dots.delete(key); }
    const p = pellets.get(key);
    if (p) {
      scene.tweens.killTweensOf(p); p.destroy(); pellets.delete(key);
      pop(cx(c), cy(r), [0xffe0b0, 0x3a5bff], 14, 200);
      fright = 6;
      for (const g of ghosts) if (g.state === 'active') { g.scared = true; g.dx = -g.dx; g.dy = -g.dy; }
    }
    if (fruit.visible && c === FRUIT_CELL.x && r === FRUIT_CELL.y) {
      pop(fruit.x, fruit.y, [0xff3b3b, 0x5dff7a, 0xffd23f], 16, 220);
      fruit.setVisible(false);
    }
    if (!dots.size && !pellets.size) {
      // the maze is clear: its walls flash, then a new one is dealt
      rest = 2;
      for (const g of ghosts) { g.body.setVisible(false); g.eyes.setVisible(false); }
      let n = 0;
      scene.time.addEvent({ delay: 220, repeat: 7, callback: () => drawWalls(walls, n++ % 2 ? 0x3a5bff : 0xffffff, 0x0b0b40) });
    }
  };

  const draw = (): void => {
    pac.clear();
    if (dying <= 0 || dying > 0.05) {
      const open = dying > 0 ? Phaser.Math.Clamp(Math.PI * (1 - dying / 1.4), 0.1, Math.PI) : 0.08 + Math.abs(Math.sin(mouth)) * 0.62;
      drawMuncher(pac, me.x, me.y, facing, open);
    }
    const flashing = fright > 0 && fright < 2 && Math.floor(fright * 6) % 2 === 0;
    const show = dying <= 0 && rest <= 0;
    for (const g of ghosts) {
      const x = cx(g.x), y = cy(g.y);
      g.body.setPosition(x, y).setTexture(`mm-ghost${Math.floor(clock * 8 + g.id) % 2}`).setVisible(show && g.state !== 'eaten');
      g.eyes.setPosition(x, y).setVisible(show);
      if (g.state === 'eaten') g.eyes.setTexture(`mm-eyes${dirIndex(g)}`);
      else if (g.scared) { g.body.setTint(flashing ? 0xffffff : 0x2a3bff); g.eyes.setTexture(flashing ? 'mm-scared2' : 'mm-scared'); }
      else { g.body.setTint(GHOST_COLORS[g.id]); g.eyes.setTexture(`mm-eyes${dirIndex(g)}`); }
    }
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    clock += dt;
    if (rest > 0) {
      rest -= dt;
      if (rest <= 0) { drawWalls(walls, 0x3a5bff, 0x0b0b40); deal(); }
      draw();
      return;
    }
    if (dying > 0) {
      dying -= dt;
      if (dying <= 0) {
        pop(cx(me.x), cy(me.y), [0xffd23f, 0xffffff], 24, 260);
        lives--;
        if (lives <= 0) { rest = 1.2; pac.clear(); return; }
        resetActors();
      }
      draw();
      return;
    }
    if (freeze > 0) { freeze -= dt; draw(); return; }

    if (fright > 0) {
      fright -= dt;
      if (fright <= 0) { fright = 0; for (const g of ghosts) g.scared = false; }
    } else if (modeIdx < SCHEDULE.length) {
      modeT += dt;
      if (modeT >= SCHEDULE[modeIdx]) { modeT = 0; modeIdx++; for (const g of ghosts) if (g.state === 'active') { g.dx = -g.dx; g.dy = -g.dy; } }
    }
    if (fruit.visible) { fruitT -= dt; if (fruitT <= 0) fruit.setVisible(false); }

    stepMover(me, (PAC_SPEED + (fright > 0 ? 0.4 : 0)) * dt, choosePac);
    if (me.dx || me.dy) mouth += dt * 16;
    const t = tile(me);
    eatAt(t.x, t.y);
    if (rest > 0) { draw(); return; }

    for (const g of ghosts) {
      if (g.state === 'house') {
        g.y = HOUSE_Y + Math.sin(clock * 6 + g.id) * 0.25;
        g.wait -= dt;
        if (g.wait <= 0) { g.state = 'leaving'; g.x = 9; }
      } else if (g.state === 'leaving') {
        g.y -= SLOW * dt; g.dx = 0; g.dy = -1;
        if (g.y <= OUTSIDE.y) { g.y = OUTSIDE.y; g.state = 'active'; g.dx = rng.chance(0.5) ? -1 : 1; g.dy = 0; }
      } else {
        const sp = g.state === 'eaten' ? EYES : g.y === TUNNEL_ROW && (g.x < 4 || g.x > 14) ? SLOW : g.scared ? SCARED : GHOST_SPEED;
        stepMover(g, sp * dt, chooseGhost);
      }
      const same = tile(g).x === t.x && tile(g).y === t.y;
      if (g.state === 'active' && (same || Math.hypot(g.x - me.x, g.y - me.y) < 0.65)) {
        if (g.scared) {
          pop(cx(g.x), cy(g.y), [0x2a3bff, 0xffffff, GHOST_COLORS[g.id]], 20, 280);
          g.scared = false; g.state = 'eaten';
          g.x = Math.round(g.x) % COLS; g.y = Math.round(g.y); g.dx = 0; g.dy = 0;
          freeze = 0.4;
        } else {
          dying = 1.4;
          for (const o of ghosts) { o.body.setVisible(false); o.eyes.setVisible(false); }
          break;
        }
      }
    }
    draw();
  };

  deal();
  draw();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
