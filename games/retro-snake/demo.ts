import Phaser from 'phaser';
import { ensurePixel, rng } from '@core';
import {
  FOODS, BONUS_FRAME, UP, DOWN, LEFT, RIGHT, type Cell, type Dir, fieldLayout, cellPos, drawFloor, drawBorder, drawRocks, drawSnake,
} from './field';

// The menu's live backdrop: an arcade cabinet's attract mode. A real snake runs on the real field
// (field.ts: the Play scene's checkerboard, border, rocks, snake and onebit food, where it puts
// them), steered by a simple bot that heads for the fruit by the shortest safe path and, when no
// path is safe, takes the move with the most room. It opens mid-round (a long snake, a few rocks,
// level 3 speed); when it crashes, or grows past 70 segments, a new round is dealt quietly. Fruit,
// the golden crown, rocks and speed-ups follow the Play scene's rules. No sound, no score, no
// platform calls; everything sits below the menu's vignette (depth -50) and stops with the menu.

const D = -100;
const DIRS = [UP, RIGHT, DOWN, LEFT];

export function snakeDemo(scene: Phaser.Scene): void {
  scene.textures.get('onebit').setFilter(Phaser.Textures.FilterMode.NEAREST);
  const L = fieldLayout();
  const { cols: COLS, rows: ROWS } = L;
  const px = ensurePixel(scene);
  drawFloor(scene.add.graphics().setDepth(D - 4), L);
  const border = scene.add.graphics().setDepth(D - 3);
  const rockG = scene.add.graphics().setDepth(D - 2);
  const snakeG = scene.add.graphics().setDepth(D);
  const food = scene.add.image(0, 0, 'onebit', FOODS[0]).setDepth(D - 1).setScale((L.cell / 16) * 1.15);
  const crown = scene.add.image(0, 0, 'onebit', BONUS_FRAME).setDepth(D - 1).setScale((L.cell / 16) * 1.05).setVisible(false);
  scene.tweens.add({ targets: crown, angle: { from: -12, to: 12 }, duration: 300, yoyo: true, repeat: -1 });

  let snake: Cell[] = [];
  let rocks: Cell[] = [];
  let dir: Dir = RIGHT;
  let grow = 0, eaten = 0, level = 3, interval = 0.136, acc = 0, rest = 0, walls = false;
  let foodCell: Cell = { x: 0, y: 0 };
  let crownCell: Cell | null = null, crownT = 0;

  const key = (x: number, y: number) => y * COLS + x;
  const wrap = (x: number, y: number): Cell | null => {
    if (!walls) return { x: (x + COLS) % COLS, y: (y + ROWS) % ROWS };
    return x < 0 || y < 0 || x >= COLS || y >= ROWS ? null : { x, y };
  };

  /** Pixel sparks under the menu (the core's burst sits on top of everything). */
  const pop = (c: Cell, tint: number[], n: number, speed: number): void => {
    const p = cellPos(L, c);
    const em = scene.add.particles(p.x, p.y, px, {
      speed: { min: speed * 0.3, max: speed }, angle: { min: 0, max: 360 }, scale: { start: 2.4, end: 0 },
      lifespan: { min: 250, max: 600 }, tint, emitting: false,
    }).setDepth(D + 5);
    em.explode(n);
    scene.time.delayedCall(800, () => em.destroy());
  };

  /** Cells the head may not enter next step: the body (the tail leaves unless growing) and rocks. */
  const blocked = (): Uint8Array => {
    const b = new Uint8Array(COLS * ROWS);
    const body = grow > 0 ? snake : snake.slice(0, -1);
    for (const s of body) b[key(s.x, s.y)] = 1;
    for (const r of rocks) b[key(r.x, r.y)] = 1;
    return b;
  };

  const occupied = (x: number, y: number): boolean =>
    snake.some((s) => s.x === x && s.y === y) || rocks.some((r) => r.x === x && r.y === y)
    || (foodCell.x === x && foodCell.y === y) || (!!crownCell && crownCell.x === x && crownCell.y === y);

  const freeCell = (margin = 0): Cell => {
    const h = snake[0];
    for (let i = 0; i < 500; i++) {
      const x = rng.int(margin, COLS - 1 - margin), y = rng.int(margin, ROWS - 1 - margin);
      if (!occupied(x, y) && Math.abs(x - h.x) + Math.abs(y - h.y) > 3) return { x, y };
    }
    return { x: 0, y: 0 };
  };

  const placeFood = (): void => {
    foodCell = { x: -9, y: -9 };
    foodCell = freeCell();
    const p = cellPos(L, foodCell);
    food.setFrame(rng.pick(FOODS)).setPosition(p.x, p.y).setScale(0);
    scene.tweens.add({ targets: food, scale: (L.cell / 16) * 1.15, duration: 300, ease: 'Back.easeOut' });
  };

  /** Free cells reachable from c (a cap keeps it cheap). */
  const room = (b: Uint8Array, c: Cell, cap: number): number => {
    const seen = new Uint8Array(COLS * ROWS);
    const q = [c];
    seen[key(c.x, c.y)] = 1;
    let n = 0;
    while (q.length && n < cap) {
      const cur = q.shift()!;
      n++;
      for (const d of DIRS) {
        const nx = wrap(cur.x + d.x, cur.y + d.y);
        if (!nx || b[key(nx.x, nx.y)] || seen[key(nx.x, nx.y)]) continue;
        seen[key(nx.x, nx.y)] = 1;
        q.push(nx);
      }
    }
    return n;
  };

  /** The bot: the first step of the shortest path to the crown or the fruit, if it leaves room. */
  const think = (): void => {
    const b = blocked();
    const h = snake[0];
    const goal = crownCell ?? foodCell;
    const first = new Int16Array(COLS * ROWS).fill(-1);
    const q: Cell[] = [];
    DIRS.forEach((d, i) => {
      if (d.x === -dir.x && d.y === -dir.y) return;
      const c = wrap(h.x + d.x, h.y + d.y);
      if (!c || b[key(c.x, c.y)] || first[key(c.x, c.y)] >= 0) return;
      first[key(c.x, c.y)] = i;
      q.push(c);
    });
    let pick = -1;
    for (let qi = 0; qi < q.length; qi++) {
      const c = q[qi];
      if (c.x === goal.x && c.y === goal.y) { pick = first[key(c.x, c.y)]; break; }
      for (const d of DIRS) {
        const n = wrap(c.x + d.x, c.y + d.y);
        if (!n || b[key(n.x, n.y)] || first[key(n.x, n.y)] >= 0) continue;
        first[key(n.x, n.y)] = first[key(c.x, c.y)];
        q.push(n);
      }
    }
    const need = Math.min(snake.length + 4, 120);
    if (pick >= 0) {
      const c = wrap(h.x + DIRS[pick].x, h.y + DIRS[pick].y)!;
      if (room(b, c, need) >= need) { dir = DIRS[pick]; return; }
    }
    // no safe path: the move with the most room (straight on breaks ties)
    let best = -1, bestRoom = -1;
    DIRS.forEach((d, i) => {
      if (d.x === -dir.x && d.y === -dir.y) return;
      const c = wrap(h.x + d.x, h.y + d.y);
      if (!c || b[key(c.x, c.y)]) return;
      const r = room(b, c, 300) + (d === dir ? 0.5 : 0);
      if (r > bestRoom) { bestRoom = r; best = i; }
    });
    if (best >= 0) dir = DIRS[best];
  };

  const addRocks = (n: number): void => {
    for (let i = 0; i < n; i++) {
      const c = freeCell(1);
      const h = snake[0];
      // never straight in front of the head
      let ahead = false;
      for (let k = 1; k <= 6; k++) if (wrap(h.x + dir.x * k, h.y + dir.y * k)?.x === c.x && wrap(h.x + dir.x * k, h.y + dir.y * k)?.y === c.y) ahead = true;
      if (ahead || occupied(c.x, c.y)) continue;
      rocks.push(c);
      pop(c, [0x8a8a8a, 0xc9b28a], 8, 140);
    }
    drawRocks(rockG, L, rocks);
  };

  const crash = (): void => {
    snake.forEach((s, i) => { if (i % 2 === 0) pop(s, [0x9dff6a, 0x1f7a2e], 4, 180); });
    snake = [];
    snakeG.clear();
    crown.setVisible(false);
    crownCell = null;
    rest = 1.4;
  };

  /** A new round, already well under way: a long snake coiled on the field, rocks, level 3-5. */
  const deal = (): void => {
    walls = rng.chance(0.3);
    level = rng.int(3, 5);
    interval = Math.max(0.06, 0.16 - (level - 1) * 0.012);
    eaten = (level - 1) * 6 + rng.int(0, 3);
    rocks = [];
    crownCell = null; crown.setVisible(false);
    // a snake of 14-22 segments in a zig-zag, its head heading into open field
    const len = rng.int(14, 22);
    const row0 = rng.int(2, ROWS - 4), col0 = rng.int(3, COLS - 10);
    snake = [];
    let x = col0, y = row0, dx = 1;
    const span = 7;
    for (let i = 0; i < len; i++) {
      snake.push({ x, y });
      if ((i + 1) % span === 0) y++;
      else x += dx;
      if ((i + 1) % span === 0) dx = -dx;
    }
    snake.reverse();
    const h = snake[0], n = snake[1];
    dir = { x: h.x - n.x, y: h.y - n.y };
    if (Math.abs(dir.x) + Math.abs(dir.y) !== 1) dir = RIGHT;
    grow = 0; acc = 0;
    drawBorder(border, L, walls);
    placeFood();
    addRocks((level - 2) * 2);
    drawSnake(snakeG, L, snake, dir);
  };

  const step = (): void => {
    think();
    const h = snake[0];
    const c = wrap(h.x + dir.x, h.y + dir.y);
    const body = grow > 0 ? snake : snake.slice(0, -1);
    if (!c || body.some((s) => s.x === c.x && s.y === c.y) || rocks.some((r) => r.x === c.x && r.y === c.y)) { crash(); return; }
    snake.unshift(c);
    if (grow > 0) grow--; else snake.pop();
    if (c.x === foodCell.x && c.y === foodCell.y) {
      grow += 2;
      eaten++;
      pop(c, [0xec3013, 0xffd23f, 0x9dff6a], 12, 220);
      placeFood();
      if (eaten % 5 === 0 && !crownCell) {
        crownCell = freeCell(1);
        const p = cellPos(L, crownCell);
        crown.setPosition(p.x, p.y).setVisible(true).setAlpha(1);
        crownT = 7;
      }
      if (eaten % 6 === 0) {
        level++;
        interval = Math.max(0.06, 0.16 - (level - 1) * 0.012);
        addRocks(level >= 6 ? 3 : 2);
      }
    } else if (crownCell && c.x === crownCell.x && c.y === crownCell.y) {
      grow += 3;
      pop(c, [0xffd23f, 0xffffff], 24, 300);
      crownCell = null;
      crown.setVisible(false);
    }
    drawSnake(snakeG, L, snake, dir);
    if (snake.length > 70) crash();
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    if (rest > 0) {
      rest -= dt;
      if (rest <= 0) deal();
      return;
    }
    if (crownCell) {
      crownT -= dt;
      crown.setAlpha(crownT < 2 ? (Math.floor(crownT * 8) % 2 ? 0.4 : 1) : 1);
      if (crownT <= 0) { crownCell = null; crown.setVisible(false); }
    }
    acc += dt;
    while (acc >= interval && snake.length) { acc -= interval; step(); }
  };

  deal();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
