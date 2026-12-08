import Phaser from 'phaser';
import { ensurePixel, rng } from '@core';
import {
  COLS, ROWS, DOOR, OUTSIDE, HOUSE_Y, HOMES, START, FIND_CELL, CREATURE_COLORS, DIRS, type Dir, type Mover,
  setLayout, cx, cy, tex, makeTextures, drawMine, setMineLit, makeOre, makeRobot, drawRobot, drawCreature,
  isOpen, onRails, stepMover, creatureTarget, towards,
} from './maze';

// The menu's live backdrop: an arcade cabinet's attract mode. The real mine (maze.ts: the Play
// scene's rock and timber, ore, glow crystals, creatures and digger robot, where it puts them, with
// its grid movement and the creatures' own targets) is played by a bot: the robot heads for the
// nearest ore by a path that keeps clear of the creatures, runs when one closes in and hunts them
// after a glow crystal. It opens mid-level (half the ore gone, the creatures out); when the robot
// loses its three lives or clears the mine, a new mine is dealt quietly. No sound, no score, no
// platform calls; everything sits below the menu's vignette (depth -50) and stops with the menu.

const D = -100;
const BOT_SPEED = 6.6, CREATURE_SPEED = 6.26, SCARED = 3.5, STUNNED = 13, SLOW = 3;
const SCHEDULE = [7, 20, 7, 20, 5, 40, 1];

type CState = 'house' | 'leaving' | 'active' | 'stunned';
interface Creature extends Mover { id: number; state: CState; scared: boolean; wait: number; sprite: Phaser.GameObjects.Image }

export function muncherDemo(scene: Phaser.Scene): void {
  setLayout();
  makeTextures(scene);
  const pxKey = ensurePixel(scene);
  const mine = drawMine(scene, D - 10);
  const bot = makeRobot(scene, D - 5);
  const find = scene.add.image(cx(FIND_CELL.x), cy(FIND_CELL.y), tex('find0')).setDepth(D - 7).setVisible(false);
  const creatures: Creature[] = CREATURE_COLORS.map((_, id) => ({
    id, x: 0, y: 0, dx: 0, dy: 0, state: 'active', scared: false, wait: 0,
    sprite: scene.add.image(0, 0, tex(`cr${id}_0`)).setDepth(D - 4),
  }));
  let chips = new Map<string, Phaser.GameObjects.Image>(), glows = new Map<string, Phaser.GameObjects.Image>();
  const me: Mover = { x: START.x, y: START.y, dx: -1, dy: 0 };
  let facing: Dir = { x: -1, y: 0 };
  let spin = 0, panic = 0, modeIdx = 0, modeT = 0, clock = 0, lives = 3, findT = 0;
  let dying = 0, freeze = 0, rest = 0;

  /** Pixel sparks under the menu (the core's burst sits on top of everything). */
  const pop = (x: number, y: number, tint: number[], n: number, speed: number): void => {
    const em = scene.add.particles(x, y, pxKey, {
      speed: { min: speed * 0.3, max: speed }, angle: { min: 0, max: 360 }, scale: { start: 2.2, end: 0 },
      lifespan: { min: 250, max: 600 }, tint, emitting: false,
    }).setDepth(D + 5);
    em.explode(n);
    scene.time.delayedCall(800, () => { if (em.active) em.destroy(); });
  };

  const tile = (m: Mover) => ({ x: ((Math.round(m.x) % COLS) + COLS) % COLS, y: Math.round(m.y) });
  const danger = (g: Creature) => g.state === 'active' && !g.scared;

  /** Places the actors as after a life is lost: robot at its start, creatures back out. */
  const resetActors = (): void => {
    me.x = START.x; me.y = START.y; me.dx = -1; me.dy = 0; facing = { x: -1, y: 0 };
    panic = 0; modeIdx = 0; modeT = 0;
    creatures.forEach((g, i) => {
      g.scared = false;
      if (i === 0) { g.state = 'active'; g.x = OUTSIDE.x; g.y = OUTSIDE.y; g.dx = -1; g.dy = 0; }
      else { g.state = 'house'; g.x = HOMES[i]; g.y = HOUSE_Y; g.dx = 0; g.dy = 0; g.wait = i * 1.5; }
      g.sprite.setVisible(true);
    });
    freeze = 1;
  };

  /** A new mine, already well under way: about half the ore dug, the creatures out hunting. */
  const deal = (): void => {
    for (const d of chips.values()) d.destroy();
    for (const p of glows.values()) { scene.tweens.killTweensOf(p); p.destroy(); }
    ({ chips, glows } = makeOre(scene, D - 8));
    // the robot has cleared one or two stretches of the mine already
    const holes = [rng.int(0, 18), rng.int(0, 20), rng.int(0, 18), rng.int(0, 20)];
    for (const [key, d] of [...chips]) {
      const [c, r] = key.split(',').map(Number);
      const near = Math.abs(c - holes[0]) + Math.abs(r - holes[1]) < 9 || Math.abs(c - holes[2]) + Math.abs(r - holes[3]) < 6;
      if (near || rng.chance(0.15)) { d.destroy(); chips.delete(key); }
    }
    for (const [key, p] of [...glows]) if (rng.chance(0.35)) { scene.tweens.killTweensOf(p); p.destroy(); glows.delete(key); }
    lives = 3;
    resetActors();
    // the creatures are already out and about
    const spots = [[1, 1], [17, 1], [1, 19], [17, 19], [4, 5], [14, 13], [6, 17], [12, 3]];
    rng.shuffle(spots);
    creatures.forEach((g, i) => {
      if (i === 3 && rng.chance(0.5)) return;   // the shy worm sometimes still waits in the den
      g.state = 'active'; [g.x, g.y] = spots[i]; g.dx = 0; g.dy = 0;
    });
    const spot = spots[4];
    me.x = spot[0]; me.y = spot[1]; me.dx = 0; me.dy = 0;
    find.setTexture(tex(`find${rng.int(0, 7)}`)).setVisible(rng.chance(0.6));
    findT = 9;
    freeze = 0.4;
  };

  /** The bot's path: BFS over open tiles, creature tiles (and the tiles next to them) blocked. */
  const chooseBot = (m: Mover): void => {
    const start = tile(m);
    const blocked = new Uint8Array(COLS * ROWS);
    for (const g of creatures) if (danger(g)) {
      const t = tile(g);
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        if (Math.abs(dx) + Math.abs(dy) > 2) continue;
        const x = (t.x + dx + COLS) % COLS, y = t.y + dy;
        if (y >= 0 && y < ROWS) blocked[y * COLS + x] = 1;
      }
    }
    const hunting = panic > 1.2;
    const goal = (x: number, y: number) => {
      if (hunting && creatures.some((g) => g.state === 'active' && g.scared && tile(g).x === x && tile(g).y === y)) return true;
      if (find.visible && x === FIND_CELL.x && y === FIND_CELL.y) return true;
      return chips.has(`${x},${y}`) || glows.has(`${x},${y}`);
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
      // cornered: the open way that leads furthest from the nearest creature
      let best = -1;
      DIRS.forEach((d, i) => {
        if (!isOpen(start.x + d.x, start.y + d.y)) return;
        const near = Math.min(...creatures.filter(danger).map((g) => Math.hypot(g.x - start.x - d.x, g.y - start.y - d.y)), 99);
        if (near > best) { best = near; pick = i; }
      });
    }
    if (pick >= 0) { m.dx = DIRS[pick].x; m.dy = DIRS[pick].y; }
    if (m.dx || m.dy) facing = { x: m.dx, y: m.dy };
  };

  const chooseCreature = (m: Mover): void => {
    const g = m as Creature;
    if (g.state === 'stunned' && g.x === OUTSIDE.x && g.y === OUTSIDE.y) {
      g.state = 'house'; g.x = DOOR.x; g.y = HOUSE_Y; g.dx = 0; g.dy = 0; g.wait = 0.6; g.scared = false; return;
    }
    let pick: Dir | null;
    if (g.scared && g.state === 'active') {
      const opts = DIRS.filter((d) => !(d.x === -g.dx && d.y === -g.dy && (g.dx || g.dy)) && isOpen(g.x + d.x, g.y + d.y));
      pick = opts.length ? rng.pick(opts) : null;
    } else {
      const scatter = modeIdx % 2 === 0 && modeIdx < 7;
      pick = towards(g, creatureTarget(g.id, g.state === 'stunned', g.x, g.y, me, facing, creatures[0], scatter, chips.size + glows.size));
    }
    if (!pick) { g.dx = -g.dx; g.dy = -g.dy; return; }
    g.dx = pick.x; g.dy = pick.y;
  };

  const collectAt = (c: number, r: number): void => {
    const key = `${c},${r}`;
    const d = chips.get(key);
    if (d) { d.destroy(); chips.delete(key); }
    const p = glows.get(key);
    if (p) {
      scene.tweens.killTweensOf(p); p.destroy(); glows.delete(key);
      pop(cx(c), cy(r), [0xffffff, 0xb8fff4, 0x3fe0c8], 16, 220);
      panic = 6;
      for (const g of creatures) if (g.state === 'active') { g.scared = true; g.dx = -g.dx; g.dy = -g.dy; }
    }
    if (find.visible && c === FIND_CELL.x && r === FIND_CELL.y) {
      pop(find.x, find.y, [0xffc83a, 0xff3d5e, 0xbdf6ff], 16, 220);
      find.setVisible(false);
    }
    if (!chips.size && !glows.size) {
      // the mine is clear: its ore veins blaze, then a new one is dealt
      rest = 2;
      for (const g of creatures) g.sprite.setVisible(false);
      let n = 0;
      scene.time.addEvent({ delay: 220, repeat: 7, callback: () => setMineLit(mine, n++ % 2 === 0) });
    }
  };

  const draw = (): void => {
    bot.body.setVisible(rest <= 0 || lives > 0);
    drawRobot(bot, me.x, me.y, facing, spin, dying > 0 ? Phaser.Math.Clamp(1 - dying / 1.4, 0, 1) : 0);
    const show = dying <= 0 && rest <= 0;
    for (const g of creatures) {
      g.sprite.setVisible(show);
      const look = g.state === 'stunned' ? 'stunned' : g.scared ? (panic < 2 ? 'waking' : 'scared') : 'hunt';
      drawCreature(g.sprite, g.id, g.x, g.y, g.dx, clock, look);
    }
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    clock += dt;
    if (rest > 0) {
      rest -= dt;
      if (rest <= 0) { setMineLit(mine, false); deal(); }
      draw();
      return;
    }
    if (dying > 0) {
      dying -= dt;
      if (dying <= 0) {
        pop(cx(me.x), cy(me.y), [0xf2762e, 0xe4e9f0, 0xffe27a], 24, 260);
        lives--;
        if (lives <= 0) { rest = 1.2; bot.body.setVisible(false); bot.lamp.setVisible(false); return; }
        resetActors();
      }
      draw();
      return;
    }
    if (freeze > 0) { freeze -= dt; draw(); return; }

    if (panic > 0) {
      panic -= dt;
      if (panic <= 0) { panic = 0; for (const g of creatures) g.scared = false; }
    } else if (modeIdx < SCHEDULE.length) {
      modeT += dt;
      if (modeT >= SCHEDULE[modeIdx]) { modeT = 0; modeIdx++; for (const g of creatures) if (g.state === 'active') { g.dx = -g.dx; g.dy = -g.dy; } }
    }
    if (find.visible) { findT -= dt; if (findT <= 0) find.setVisible(false); }

    stepMover(me, (BOT_SPEED + (panic > 0 ? 0.4 : 0)) * dt, chooseBot);
    if (me.dx || me.dy) spin += dt * 16;
    const t = tile(me);
    collectAt(t.x, t.y);
    if (rest > 0) { draw(); return; }

    for (const g of creatures) {
      if (g.state === 'house') {
        g.y = HOUSE_Y + Math.sin(clock * 6 + g.id) * 0.25;
        g.wait -= dt;
        if (g.wait <= 0) { g.state = 'leaving'; g.x = DOOR.x; }
      } else if (g.state === 'leaving') {
        g.y -= SLOW * dt; g.dx = 0; g.dy = -1;
        if (g.y <= OUTSIDE.y) { g.y = OUTSIDE.y; g.state = 'active'; g.dx = rng.chance(0.5) ? -1 : 1; g.dy = 0; }
      } else {
        const sp = g.state === 'stunned' ? STUNNED : onRails(g) ? SLOW : g.scared ? SCARED : CREATURE_SPEED;
        stepMover(g, sp * dt, chooseCreature);
      }
      const same = tile(g).x === t.x && tile(g).y === t.y;
      if (g.state === 'active' && (same || Math.hypot(g.x - me.x, g.y - me.y) < 0.65)) {
        if (g.scared) {
          pop(cx(g.x), cy(g.y), [0x8d8f94, 0xffe27a, CREATURE_COLORS[g.id]], 20, 280);
          g.scared = false; g.state = 'stunned';
          g.x = Math.round(g.x) % COLS; g.y = Math.round(g.y); g.dx = 0; g.dy = 0;
          freeze = 0.4;
        } else {
          dying = 1.4;
          for (const o of creatures) o.sprite.setVisible(false);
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
