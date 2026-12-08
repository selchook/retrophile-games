// The menu's live backdrop: an attract-mode round of the real game, drawn by the Play scene's own
// board, cannon and grid (board.ts) and played by a simple bot. For each shot it traces a fan of
// angles through the real wall bounces, picks the one that pops the biggest group of the loaded
// colour (or at least lands next to its colour), swings the cannon there with the dotted guide
// showing, and fires; groups of three pop, cut-off bubbles fall, misses bring a new row down as in
// play, and a cleared board deals the next level's backdrop. It opens on a level-3 board a few shots
// in. No HUD, no score, no sound, no particles, no platform calls; every depth sits under the
// menu's vignette (-50). Landscape frames the board as the Play scene does, by a camera of its own
// (frame.ts), with the same booth painted behind it.
import Phaser from 'phaser';
import {
  D, MAXR, SHOOT_X, SHOOT_Y, SPEED, LEFT, RIGHT, TOP, R, AIM_MIN, AIM_MAX, FIELD_REGION, FIELD_W, FIELD_H,
  Field, BoardFrame, Launcher, paintBooth, type Cell,
} from './board';
import { menuFieldCamera } from './frame';

const BASE = -150;
/** Level 3's rules: five colours, five misses before a new row, seven starting rows. */
const COLORS = 5, SHOTS_PER_ROW = 5, ROWS = 7;

export function bubblePopDemo(scene: Phaser.Scene): void {
  const view = menuFieldCamera(scene, FIELD_REGION, -50);
  if (view.land) {
    const { width, height } = scene.scale;
    if (!scene.textures.exists('bp-booth')) {
      const tex = scene.textures.createCanvas('bp-booth', width, height);
      if (tex) { paintBooth(tex.getContext(), width, height, view.screen); tex.refresh(); }
    }
    scene.add.image(FIELD_W / 2, FIELD_H / 2, 'bp-booth').setScale(1 / view.zoom).setDepth(BASE - 20);
  }
  const frame = new BoardFrame(scene, BASE);
  const field = new Field(scene, BASE);
  const launcher = new Launcher(scene, BASE);
  let level = 3, aim = -Math.PI / 2, cur = 0, next = 0, misses = 0;
  let ball: { img: Phaser.GameObjects.Image; color: number; vx: number; vy: number } | null = null;
  let busy = false;

  const pick = (): number => {
    const p = field.presentColors();
    return p.length ? p[Math.floor(Math.random() * p.length)] : Math.floor(Math.random() * COLORS);
  };

  /** The best angle for the loaded colour: the biggest group it completes, else a spot beside its colour. */
  const plan = (): number => {
    let best = -Math.PI / 2, bestScore = -Infinity, second = best;
    for (let k = 0; k <= 56; k++) {
      const a = AIM_MIN + ((AIM_MAX - AIM_MIN) * k) / 56;
      const tr = field.trace(a, 8);
      if (!tr.end) continue;
      const at = field.snapCell(tr.x, tr.y);
      if (!at) continue;
      const [r, c] = at;
      field.grid[r][c] = { color: cur } as Cell;
      const group = field.flood(r, c, (n) => n.color === cur).length;
      field.grid[r][c] = null;
      const same = field.neighbors(r, c).filter(([a2, b2]) => field.grid[a2][b2]?.color === cur).length;
      const score = (group >= 3 ? 10 + group * 3 : same) - r * 0.08 + Math.random() * 0.3;
      if (score > bestScore) { second = best; best = a; bestScore = score; }
    }
    return Math.random() < 0.15 ? second : best;
  };

  const deal = (instant: boolean): void => {
    field.reset();
    misses = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < field.rowLen(r); c++) {
        const cell = field.place(r, c, field.startColor(r, c, COLORS, Math.random), instant ? undefined : field.cy(r) - 500);
        if (!instant) {
          cell.img.setScale(0);
          scene.tweens.add({ targets: cell.img, y: field.cy(r), scale: D / 149, duration: 450, delay: r * 50 + c * 15, ease: 'Back.easeOut' });
        }
      }
    }
    frame.setStage(level);
    cur = pick(); next = pick();
    launcher.show(cur, next);
  };

  /** Pops the group at (r, c) if it is three or more, then drops what hangs free; true when it popped. */
  const resolve = (r: number, c: number, color: number, instant: boolean): boolean => {
    const group = field.flood(r, c, (n) => n.color === color);
    if (group.length < 3) return false;
    group.forEach(([gr, gc], i) => {
      const cell = field.grid[gr][gc]!;
      field.grid[gr][gc] = null;
      if (instant) { cell.img.destroy(); return; }
      scene.tweens.add({ targets: cell.img, scale: cell.img.scale * 1.5, alpha: 0, delay: i * 40, duration: 160, onComplete: () => cell.img.destroy() });
    });
    for (const cell of field.takeFloating()) {
      if (instant) { cell.img.destroy(); continue; }
      scene.tweens.add({
        targets: cell.img, y: 1400, x: cell.img.x + Phaser.Math.Between(-60, 60), angle: Phaser.Math.Between(-180, 180),
        duration: 700 + Phaser.Math.Between(0, 250), ease: 'Quad.easeIn', onComplete: () => cell.img.destroy(),
      });
    }
    return true;
  };

  /** Bubbles fade, the board empties and the next one is dealt. */
  const restart = (cleared: boolean): void => {
    busy = true;
    if (!cleared) for (const row of field.grid) for (const cell of row) if (cell) scene.tweens.add({ targets: cell.img, alpha: 0.35, duration: 400 });
    scene.time.delayedCall(cleared ? 900 : 1600, () => {
      level = cleared ? level + 1 : 3;
      deal(false);
      scene.time.delayedCall(900, () => { busy = false; aimNext(); });
    });
  };

  const addRow = (): void => {
    const last = field.grid.pop()!;
    last.forEach((cell) => cell?.img.destroy());
    field.parity ^= 1;
    field.grid.unshift(field.emptyRow());
    const present = field.presentColors();
    for (let c = 0; c < field.rowLen(0); c++) {
      const color = present.length && Math.random() < 0.8 ? present[Math.floor(Math.random() * present.length)] : Math.floor(Math.random() * COLORS);
      const cell = field.place(0, c, color, TOP - R);
      cell.img.setScale(0);
      scene.tweens.add({ targets: cell.img, y: field.cy(0), scale: D / 149, duration: 250, ease: 'Back.easeOut' });
    }
    for (let r = 1; r < field.grid.length; r++) {
      for (let c = 0; c < field.rowLen(r); c++) {
        const cell = field.grid[r][c];
        if (cell) scene.tweens.add({ targets: cell.img, x: field.cx(r, c), y: field.cy(r), duration: 250, ease: 'Quad.easeOut' });
      }
    }
  };

  /** Where the shot stopped: it sticks, pops or counts as a miss, as in play. */
  const land = (): void => {
    const b = ball!;
    ball = null;
    const at = field.snapCell(b.img.x, b.img.y);
    const { x, y } = b.img;
    b.img.destroy();
    if (at) {
      const [r, c] = at;
      const cell = field.place(r, c, b.color);
      cell.img.setPosition(x, y);
      scene.tweens.add({ targets: cell.img, x: field.cx(r, c), y: field.cy(r), duration: 60 });
      if (!resolve(r, c, b.color, false)) {
        if (r >= MAXR) { restart(false); return; }
        if (++misses >= SHOTS_PER_ROW) {
          misses = 0;
          addRow();
          if (field.grid.slice(MAXR).some((row) => row.some(Boolean))) { restart(false); return; }
        }
      }
    }
    if (!field.presentColors().length) { restart(true); return; }
    if (!field.presentColors().includes(cur)) cur = pick();
    if (!field.presentColors().includes(next)) next = pick();
    launcher.show(cur, next);
    scene.time.delayedCall(450, aimNext);
  };

  const fire = (): void => {
    launcher.guide.clear();
    const img = scene.add.image(SHOOT_X, SHOOT_Y, `b${cur}`).setDisplaySize(D * 0.82, D * 0.82).setDepth(BASE + 3);
    scene.tweens.add({ targets: img, scale: D / 149, duration: 90 });
    ball = { img, color: cur, vx: Math.cos(aim) * SPEED, vy: Math.sin(aim) * SPEED };
    launcher.kick(aim);
    cur = next; next = pick();
    launcher.show(cur, next);
    launcher.feed();
  };

  /** Swings the cannon to the planned angle with the guide showing, holds a moment, fires. */
  const aimNext = (): void => {
    if (busy) return;
    const to = plan();
    scene.tweens.addCounter({
      from: aim, to, duration: 380 + Math.abs(to - aim) * 380, ease: 'Sine.easeInOut',
      onUpdate: (tw) => { aim = tw.getValue() ?? aim; launcher.aimAt(aim); launcher.drawGuide(field, aim, cur); },
      onComplete: () => { scene.time.delayedCall(260, fire); },
    });
  };

  const step = (_t: number, delta: number): void => {
    if (!ball) return;
    const dt = Math.min(delta, 50) / 1000;
    const b = ball;
    const steps = Math.ceil((SPEED * dt) / 8);
    for (let i = 0; i < steps; i++) {
      b.img.x += (b.vx * dt) / steps;
      b.img.y += (b.vy * dt) / steps;
      if (b.img.x < LEFT + R) { b.img.x = LEFT + R; b.vx = Math.abs(b.vx); }
      if (b.img.x > RIGHT - R) { b.img.x = RIGHT - R; b.vx = -Math.abs(b.vx); }
      if (b.img.y <= TOP + R || field.hits(b.img.x, b.img.y)) { land(); return; }
    }
  };
  scene.events.on(Phaser.Scenes.Events.UPDATE, step);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, step));

  // open mid-game: a level-3 board a few shots in
  deal(true);
  for (let k = 0; k < 4; k++) {
    const a = plan();
    const tr = field.trace(a, 8);
    const at = tr.end ? field.snapCell(tr.x, tr.y) : null;
    if (!at) continue;
    field.place(at[0], at[1], cur);
    resolve(at[0], at[1], cur, true);
    cur = pick();
  }
  next = pick();
  aim = -Math.PI / 2 + 0.3;
  launcher.show(cur, next);
  launcher.aimAt(aim);
  launcher.drawGuide(field, aim, cur);
  scene.time.delayedCall(500, aimNext);
}
