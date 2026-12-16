import Phaser from 'phaser';
import { ensurePixel, rng } from '@core';
import {
  COLS, ROWS, SPX, SPY, ROW_KEYS, ROW_TINT, CELL, BW, BH, PLAYER_Y, BUNKER_Y, GROUND_Y,
  SHIELD_CYAN, SHIELD_DEEP, type Bunker, addGround, addStarfield, buildBunkers, drawBunker, makeShip,
} from './field';
import { FW, menuFrame, sidePanels } from './frame';
import { paintSides } from './sides';

// The menu's live backdrop: an arcade cabinet's attract mode. A real fleet marches on the real
// playfield (field.ts: the Play scene's sprites, bunkers, stars and ship, where it puts them), and
// a simple bot slides the laser base under the fleet, dodges the bombs it sees coming and fires.
// It opens mid-game (a thinned fleet a few steps down, chipped bunkers), and when the bot clears
// the fleet, is invaded or loses its three ships, a new fleet is dealt quietly. No sound, no score,
// no platform calls; everything sits below the menu's vignette (depth -50) and stops with the menu.

const D = -100;
type Img = Phaser.GameObjects.Image;
interface Alien { img: Img; row: number; col: number; alive: boolean }
interface Bolt { img: Img; vy: number; seen?: boolean }

export function invadersDemo(scene: Phaser.Scene): void {
  // the field's own width; landscape frames it in the middle as in the Play scene (frame.ts), with
  // the sky and the alien marquee beside it
  const width = FW;
  const view = menuFrame(scene);
  if (view.land) sidePanels(scene, 'ai-sides-menu', view.screen, -60, (c, w, h, f) => paintSides(c, w, h, f, 'menu')).setData('screen', true);
  addStarfield(scene, D - 10);
  addGround(scene, D - 9);
  const ship = makeShip(scene, width / 2, D);
  const px = ensurePixel(scene);

  let aliens: Alien[] = [];
  let bunkers: Bunker[] = [];
  let bombs: Bolt[] = [];
  let shot: Bolt | null = null;
  let ufo: { img: Img; vx: number } | null = null;
  let fx = 80, fy = 220, dir = 1, frame = 0, lvl = 2;
  let stepCd = 0, bombCd = 0, ufoCd = 8, fireCd = 0;
  let dead = 0, invuln = 0, frozen = 0, deaths = 0, rest = 0, clock = 0;
  let aim = width / 2, think = 0, target: Alien | null = null;

  /** Pixel sparks under the menu (the core's burst sits on top of everything). */
  const pop = (x: number, y: number, tint: number[], n: number, speed: number): void => {
    const em = scene.add.particles(x, y, px, {
      speed: { min: speed * 0.3, max: speed }, angle: { min: 0, max: 360 }, scale: { start: 2.2, end: 0 },
      lifespan: { min: 250, max: 650 }, tint, emitting: false,
    }).setDepth(D + 5);
    em.explode(n);
    scene.time.delayedCall(900, () => em.destroy());
  };

  const living = (): Alien[] => aliens.filter((a) => a.alive);

  const erode = (b: Bunker, cx: number, cy: number, radius: number): void => {
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= BW || ny >= BH) continue;
      if (dx * dx + dy * dy <= radius * radius + 1 && ((dx === 0 && dy === 0) || rng.chance(0.7))) b.cells[ny * BW + nx] = 0;
    }
    drawBunker(b);
  };

  /** The Play scene's bunker sweep: the first live cell on the bolt's way, chipped. */
  const sweep = (x: number, y0: number, y1: number, radius: number): boolean => {
    const steps = Math.max(1, Math.ceil(Math.abs(y1 - y0) / 5));
    for (let i = 1; i <= steps; i++) {
      const y = y0 + ((y1 - y0) * i) / steps;
      if (y < BUNKER_Y - 4 || y > BUNKER_Y + BH * CELL + 4) continue;
      for (const b of bunkers) {
        const cx = Math.floor((x - b.x) / CELL), cy = Math.floor((y - b.y) / CELL);
        if (cx < 0 || cy < 0 || cx >= BW || cy >= BH || !b.cells[cy * BW + cx]) continue;
        erode(b, cx, cy, radius);
        pop(x, y, [SHIELD_CYAN, SHIELD_DEEP], 6, 120);
        return true;
      }
    }
    return false;
  };

  const clearBolts = (): void => {
    for (const b of bombs) b.img.destroy();
    bombs = [];
    shot?.img.destroy();
    shot = null;
  };

  /** A new fleet, already some way into its level: thinned out, a few steps down, bunkers chipped. */
  const deal = (): void => {
    for (const a of aliens) a.img.destroy();
    for (const b of bunkers) b.g.destroy();
    ufo?.img.destroy();
    ufo = null;
    clearBolts();
    lvl = rng.int(2, 4);
    bunkers = buildBunkers(scene, D - 4);
    for (let k = 0; k < 9; k++) {
      const b = rng.pick(bunkers);
      erode(b, rng.int(1, BW - 2), rng.chance(0.6) ? rng.int(0, 2) : rng.int(6, BH - 1), rng.int(1, 2));
    }
    fx = rng.int(70, width - 70 - (COLS - 1) * SPX);
    fy = 220 + Math.min(6, lvl - 1) * 28 + rng.int(0, 3) * 28;
    dir = rng.chance(0.5) ? 1 : -1;
    aliens = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      // the lower rows go first, as they do when a player works up from the bottom
      const gone = rng.chance(0.08 + r * 0.07);
      const img = scene.add.image(fx + c * SPX, fy + r * SPY, ROW_KEYS[r][0]).setScale(0.5).setDepth(D - 3).setVisible(!gone);
      aliens.push({ img, row: r, col: c, alive: !gone });
    }
    stepCd = 0.4; bombCd = 1.2; frozen = 0; deaths = 0; target = null;
    ship.setPosition(rng.int(120, width - 120)).setVisible(true);
    aim = ship.x; dead = 0; invuln = 0;
  };

  const shipDown = (): void => {
    pop(ship.x, ship.y, [0x5dff7a, 0xffd23f, 0xec3013, 0xffffff], 50, 380);
    ship.setVisible(false);
    clearBolts();
    deaths++;
    frozen = 1.4;
    if (deaths >= 3) { rest = 1.6; return; }
    dead = 1.3;
  };

  const marchStep = (): void => {
    const alive = living();
    if (!alive.length) return;
    let minX = Infinity, maxX = -Infinity;
    for (const a of alive) { minX = Math.min(minX, a.col); maxX = Math.max(maxX, a.col); }
    const step = 12 + Math.min(6, lvl);
    const left = fx + minX * SPX - 26, right = fx + maxX * SPX + 26;
    if ((dir > 0 && right + step > width - 10) || (dir < 0 && left - step < 10)) { fy += 28; dir *= -1; } else fx += dir * step;
    frame ^= 1;
    let landed = false;
    for (const a of alive) {
      a.img.setPosition(fx + a.col * SPX, fy + a.row * SPY).setTexture(ROW_KEYS[a.row][frame]);
      if (a.img.y + 22 > BUNKER_Y && a.img.y - 22 < BUNKER_Y + BH * CELL) {
        for (const b of bunkers) {
          let changed = false;
          for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
            const cx = b.x + x * CELL + 4, cy = b.y + y * CELL + 4;
            if (b.cells[y * BW + x] && Math.abs(cx - a.img.x) < 26 && Math.abs(cy - a.img.y) < 22) { b.cells[y * BW + x] = 0; changed = true; }
          }
          if (changed) drawBunker(b);
        }
      }
      if (a.img.y + 20 >= PLAYER_Y - 24) landed = true;
    }
    if (landed) {
      if (ship.visible) pop(ship.x, ship.y, [0xec3013, 0xffd23f], 60, 420);
      ship.setVisible(false);
      rest = 1.8;
    }
  };

  const dropBomb = (): void => {
    const cols = new Map<number, Alien>();
    for (const a of living()) { const cur = cols.get(a.col); if (!cur || a.row > cur.row) cols.set(a.col, a); }
    const shooters = [...cols.values()];
    if (!shooters.length) return;
    let s = rng.pick(shooters);
    if (rng.chance(Math.min(0.6, 0.15 + lvl * 0.07))) s = shooters.reduce((best, a) => (Math.abs(a.img.x - ship.x) < Math.abs(best.img.x - ship.x) ? a : best), s);
    const img = scene.add.image(s.img.x, s.img.y + 24, 'bomb').setScale(0.55).setDepth(D - 2);
    bombs.push({ img, vy: 330 + Math.min(10, lvl) * 25, seen: rng.chance(0.9) });
  };

  /** The bot: pick the bottom alien nearest the base, slide under it and fire; sidestep bombs it sees. */
  const bot = (dt: number): void => {
    think -= dt;
    if (think <= 0 || !target?.alive) {
      think = 0.3 + Math.random() * 0.4;
      const cols = new Map<number, Alien>();
      for (const a of living()) { const cur = cols.get(a.col); if (!cur || a.row > cur.row) cols.set(a.col, a); }
      let best: Alien | null = null;
      for (const a of cols.values()) if (!best || Math.abs(a.img.x - ship.x) + rng.int(0, 60) < Math.abs(best.img.x - ship.x)) best = a;
      target = best;
    }
    let tx = target ? target.img.x : width / 2;
    if (ufo && Math.abs(ufo.img.x - width / 2) < width * 0.4) tx = ufo.img.x + ufo.vx * 0.85;
    let danger = false;
    for (const b of bombs) {
      if (!b.seen || b.img.y > PLAYER_Y || b.img.y < PLAYER_Y - 430) continue;
      if (Math.abs(b.img.x - ship.x) < 50) {
        danger = true;
        const away = b.img.x < ship.x ? 1 : -1;
        const room = away > 0 ? width - 40 - ship.x : ship.x - 40;
        tx = ship.x + (room > 100 ? away : -away) * 110;
        break;
      }
    }
    aim = Phaser.Math.Clamp(tx, 40, width - 40);
    const v = Phaser.Math.Clamp((aim - ship.x) * 7, -440, 440);
    ship.x = Phaser.Math.Clamp(ship.x + v * dt, 40, width - 40);
    fireCd -= dt;
    const lined = target && Math.abs(target.img.x - ship.x) < 18 || (ufo && Math.abs(ufo.img.x + ufo.vx * 0.85 - ship.x) < 30);
    if (!danger && lined && !shot && fireCd <= 0) {
      fireCd = 0.12;
      shot = { img: scene.add.image(ship.x, ship.y - 40, 'shot').setDepth(D - 1), vy: -1050 };
    }
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    clock += dt;
    if (rest > 0) {
      rest -= dt;
      ship.update(dt);
      if (rest <= 0) deal();
      return;
    }
    invuln = Math.max(0, invuln - dt);
    if (dead > 0) {
      dead -= dt;
      if (dead <= 0) { ship.setPosition(width / 2).setVisible(true); aim = ship.x; invuln = 1.5; }
    } else if (ship.visible) {
      bot(dt);
      ship.setAlpha(invuln > 0 ? (Math.floor(clock * 12) % 2 ? 0.3 : 1) : 1);
    }
    ship.update(dt);

    const alive = living().length;
    if (frozen > 0) frozen -= dt;
    else if (alive) {
      stepCd -= dt;
      if (stepCd <= 0) {
        stepCd = (0.035 + 0.6 * (alive / (ROWS * COLS))) * (1 - Math.min(0.45, (lvl - 1) * 0.07));
        marchStep();
      }
      bombCd -= dt;
      if (bombCd <= 0) { bombCd = Math.max(0.3, 1.25 - lvl * 0.1) * (0.6 + Math.random() * 0.8); dropBomb(); }
    }

    if (shot) {
      const s = shot;
      const y0 = s.img.y;
      s.img.y += s.vy * dt;
      let hit = s.img.y < 60 || sweep(s.img.x, y0, s.img.y, 1);
      if (!hit) for (const a of aliens) {
        if (a.alive && Math.abs(a.img.x - s.img.x) < 24 && s.img.y < a.img.y + 22 && y0 > a.img.y - 22) {
          a.alive = false;
          pop(a.img.x, a.img.y, [ROW_TINT[a.row], 0xffffff, 0xffd23f], 18, 260);
          const img = a.img;
          scene.tweens.add({ targets: img, scale: 0.8, alpha: 0, duration: 160, onComplete: () => img.setVisible(false) });
          hit = true;
          if (!living().length) rest = 1.8;
          break;
        }
      }
      if (!hit) for (let j = bombs.length - 1; j >= 0; j--) {
        const b = bombs[j];
        if (Math.abs(b.img.x - s.img.x) < 14 && Math.abs(b.img.y - s.img.y) < 30) {
          pop(b.img.x, b.img.y, [0xffffff, 0xec3013], 10, 160);
          b.img.destroy(); bombs.splice(j, 1); hit = true; break;
        }
      }
      if (!hit && ufo && Math.abs(ufo.img.x - s.img.x) < 46 && Math.abs(ufo.img.y - s.img.y) < 30) {
        pop(ufo.img.x, ufo.img.y, [0xff4fa3, 0xffd23f, 0xffffff], 40, 380);
        ufo.img.destroy(); ufo = null; hit = true;
      }
      if (hit) { s.img.destroy(); shot = null; }
    }

    for (let i = bombs.length - 1; i >= 0; i--) {
      const b = bombs[i];
      const y0 = b.img.y;
      b.img.y += b.vy * dt;
      b.img.angle += 360 * dt;
      let hit = b.img.y > GROUND_Y;
      if (hit) pop(b.img.x, GROUND_Y, [SHIELD_CYAN, 0xec3013], 6, 100);
      if (!hit) hit = sweep(b.img.x, y0, b.img.y, 2);
      if (!hit && ship.visible && dead <= 0 && invuln <= 0 && Math.abs(b.img.x - ship.x) < 30 && Math.abs(b.img.y - ship.y) < 22) {
        shipDown();
        break;
      }
      if (hit) { b.img.destroy(); bombs.splice(i, 1); }
    }

    if (ufo) {
      ufo.img.x += ufo.vx * dt;
      ufo.img.y = 135 + Math.sin(clock * 5) * 6;
      if (ufo.img.x < -90 || ufo.img.x > width + 90) { ufo.img.destroy(); ufo = null; }
    } else if (alive >= 6) {
      ufoCd -= dt;
      if (ufoCd <= 0) {
        ufoCd = rng.int(12, 18);
        const fromLeft = rng.chance(0.5);
        ufo = { img: scene.add.image(fromLeft ? -70 : width + 70, 135, 'mystery').setScale(0.7).setDepth(D - 3), vx: (fromLeft ? 1 : -1) * (170 + lvl * 10) };
      }
    }
  };

  deal();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
