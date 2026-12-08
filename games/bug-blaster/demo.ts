import Phaser from 'phaser';
import { ensurePixel, rng } from '@core';
import {
  W, H, CELL, COLS, ROW0, ZONE, MAXR, PALETTES, cx, cy, makeTextures, drawField, emptyGrid, stepChains, renderChains, moveWand,
  type Chain, type Grid, type Seg,
} from './field';
import { menuFrame, sidePanels } from './frame';
import { paintSides } from './sides';

// The menu's live backdrop: an arcade cabinet's attract mode. The real mushroom field (field.ts,
// where the Play scene puts it) with the Play scene's waves: a centipede of the wave's length and
// pace that weaves down by the same grid walk, splits when hit and leaves a mushroom behind, extra
// heads from wave 3, the spider zigzagging through the zone and fleas sowing mushrooms. A simple
// bot moves the wand (firing is automatic, as in play): it lines up under the lowest centipede and
// slips away from the spider, a falling flea and segments that reach its row. It opens mid-wave,
// sends the next wave in the next palette when one is cleared, and after three lost wands starts
// over quietly. No sound, no score, no platform calls; everything sits below the menu's vignette
// (depth -50) and stops with the menu.

const D = -100;
/** The demo wand keeps to the zone's upper rows, clear of the menu's bottom row. */
const BOT_TOP = cy(ZONE), BOT_LOW = cy(ZONE + 3);

interface Spider { img: Phaser.GameObjects.Image; vx: number; vy: number }
interface Flea { img: Phaser.GameObjects.Image; hp: number; vy: number; lastRow: number }

export function bugDemo(scene: Phaser.Scene): void {
  makeTextures(scene);
  // landscape frames the field in the middle as in the Play scene (frame.ts), night soil beside it
  const framing = menuFrame(scene);
  if (framing.land) sidePanels(scene, 'bb-sides-menu', framing.screen, -60, (c, w, h, f) => paintSides(c, w, h, f, false)).setData('screen', true);
  drawField(scene, D - 10);
  const px = ensurePixel(scene);
  const player = scene.add.image(W / 2, BOT_LOW, 'shooter').setDepth(D).setScale(1.3);
  const bolt = scene.add.image(0, 0, 'bolt').setDepth(D - 1).setVisible(false);

  let grid: Grid = emptyGrid();
  let chains: Chain[] = [];
  let spider: Spider | null = null, flea: Flea | null = null;
  let wave = 1, acc = 0, stepT = 0.1, clock = 0, fireCd = 0, boltOn = false;
  let zoneT = 0, spiderCd = 4, dead = 0, lost = 0, nextWaveIn = 0;
  let quiet = false;
  let dodge = 0, dodgeX = W / 2;

  const lvl = (): number => wave;
  const pal = () => PALETTES[(wave - 1) % PALETTES.length];

  const pop = (x: number, y: number, tint: number[], n: number, speed: number): void => {
    if (quiet) return;
    const em = scene.add.particles(x, y, px, {
      speed: { min: speed * 0.3, max: speed }, angle: { min: 0, max: 360 }, scale: { start: 2.2, end: 0 },
      lifespan: { min: 250, max: 650 }, tint, emitting: false,
    }).setDepth(D + 5);
    em.explode(n);
    scene.time.delayedCall(900, () => em.destroy());
  };

  const addMush = (c: number, r: number): void => {
    if (c < 0 || c >= COLS || r < ROW0 || r > MAXR || grid[r][c]) return;
    const img = scene.add.image(cx(c), cy(r), 'mush0').setTint(pal().mush).setDepth(D - 6);
    if (!quiet) {
      img.setScale(0.2);
      scene.tweens.add({ targets: img, scale: 1, duration: 180, ease: 'Back.easeOut' });
    }
    grid[r][c] = { hp: 4, img };
  };

  const hitMush = (c: number, r: number): void => {
    const m = grid[r]?.[c];
    if (!m) return;
    if (--m.hp <= 0) {
      pop(m.img.x, m.img.y, [pal().mush, 0xffffff], 10, 160);
      m.img.destroy();
      grid[r][c] = null;
    } else m.img.setTexture('mush' + (4 - m.hp));
  };

  const spawnChain = (len: number, c: number, dx: number): void => {
    const segs: Seg[] = [];
    for (let i = 0; i < len; i++) {
      const sc = c - dx * i;
      const img = scene.add.image(cx(sc), cy(ROW0), i === 0 ? 'head' : 'seg').setTint(pal().seg).setDepth(D - 4);
      segs.push({ c: sc, r: ROW0, pc: sc - dx, pr: ROW0, img });
    }
    chains.push({ segs, dx, dy: 1 });
  };

  /** The Play scene's wave: its pace, length, extra heads and palette. */
  const startWave = (): void => {
    stepT = Math.max(0.05, 0.1 - (lvl() - 1) * 0.006);
    for (const row of grid) for (const m of row) if (m) m.img.setTint(pal().mush);
    const len = Math.min(16, 9 + Math.floor(lvl()));
    const fromLeft = rng.chance(0.5);
    spawnChain(len, fromLeft ? 0 : COLS - 1, fromLeft ? 1 : -1);
    for (let i = 0; i < Math.min(4, Math.floor((lvl() - 1) / 2)); i++) spawnChain(1, rng.int(2, COLS - 3), rng.pick([-1, 1]));
  };

  const clearBugs = (): void => {
    for (const ch of chains) for (const s of ch.segs) s.img.destroy();
    chains = [];
    spider?.img.destroy(); spider = null;
    flea?.img.destroy(); flea = null;
  };

  /** A fresh run that is already under way: wave 1-3 on a new field, its centipede well down. */
  const deal = (): void => {
    clearBugs();
    for (const row of grid) for (const m of row) m?.img.destroy();
    grid = emptyGrid();
    wave = rng.int(1, 3); lost = 0; dead = 0; zoneT = 0; spiderCd = 2; nextWaveIn = 0; acc = 0;
    boltOn = false; bolt.setVisible(false);
    quiet = true;
    for (let i = 0; i < 42; i++) addMush(rng.int(0, COLS - 1), rng.int(ROW0 + 1, ZONE - 1));
    for (let i = 0; i < 4; i++) {
      const c = rng.int(0, COLS - 1);
      if (Math.abs(c - COLS / 2) > 2) addMush(c, rng.int(ZONE, ZONE + 3));
    }
    player.setPosition(W / 2, BOT_LOW).setVisible(true).setAlpha(1);
    startWave();
    // play the wave's first seconds unseen, so the first frame already has the centipede in the field
    for (let k = 0; k < 90; k++) tick(1 / 30);
    quiet = false;
  };

  const hitSegment = (ch: Chain, idx: number): void => {
    const s = ch.segs[idx];
    pop(s.img.x, s.img.y, [pal().seg, 0xffffff], idx === 0 ? 20 : 12, idx === 0 ? 300 : 220);
    s.img.destroy();
    if (s.c >= 0 && s.c < COLS) addMush(s.c, s.r);
    const tail = ch.segs.slice(idx + 1);
    ch.segs = ch.segs.slice(0, idx);
    if (tail.length) {
      const nh = tail[0];
      chains.push({ segs: tail, dx: nh.c !== nh.pc ? Math.sign(nh.c - nh.pc) : ch.dx, dy: ch.dy });
    }
    chains = chains.filter((c) => c.segs.length > 0);
    if (!chains.length) { wave++; nextWaveIn = 0.6; }
  };

  const die = (): void => {
    pop(player.x, player.y, [0x3ee6ff, 0xffffff, 0xec3013], 50, 460);
    player.setVisible(false);
    boltOn = false; bolt.setVisible(false);
    lost++;
    dead = 1.4;
  };

  /** After a lost wand: the bugs go, damaged mushrooms grow back and the wave starts again. */
  const respawn = (): void => {
    if (lost >= 3) { deal(); return; }
    for (const ch of chains) for (const s of ch.segs) pop(s.img.x, s.img.y, [pal().seg], 6, 120);
    clearBugs();
    for (const row of grid) for (const m of row) if (m && m.hp < 4) { m.hp = 4; m.img.setTexture('mush0'); }
    for (let r = ZONE + 2; r <= ZONE + 4; r++) for (let c = 8; c <= 9; c++) { const m = grid[r][c]; if (m) { m.img.destroy(); grid[r][c] = null; } }
    player.setPosition(W / 2, BOT_LOW).setVisible(true).setAlpha(0);
    scene.tweens.add({ targets: player, alpha: 1, duration: 300 });
    spiderCd = 5; zoneT = 0;
    startWave();
  };

  /** The bot: away from danger, else under the lowest centipede, a cell ahead of its head. */
  const bot = (dt: number): void => {
    let tx = player.x, ty = BOT_LOW;
    const target = chains.flatMap((ch) => ch.segs.map((s, i) => ({ s, ch, i })))
      .sort((a, b) => b.s.r - a.s.r || (a.i === 0 ? -1 : 1))[0];
    if (target) tx = cx(target.s.c + (target.i === 0 ? target.ch.dx : 0));
    // danger: the spider close by, a flea coming down the wand's column, segments in the zone near it
    let flee = 0;
    if (spider && Math.abs(spider.img.x - player.x) < 200 && Math.abs(spider.img.y - player.y) < 170) {
      flee = player.x < spider.img.x ? -1 : 1;
      ty = spider.img.y > player.y ? BOT_TOP : BOT_LOW;
    }
    if (flea && flea.img.y < player.y && Math.abs(flea.img.x - player.x) < 60) flee = player.x < flea.img.x ? -1 : 1;
    for (const ch of chains) for (const s of ch.segs) {
      if (s.r >= ZONE - 1 && Math.abs(s.img.y - player.y) < 70 && Math.abs(s.img.x - player.x) < 130) flee = player.x < s.img.x ? -1 : 1;
    }
    if (flee) { dodge = 0.35; dodgeX = Phaser.Math.Clamp(player.x + flee * 220, 40, W - 40); if (dodgeX === player.x) dodgeX = player.x - flee * 220; }
    if (dodge > 0) { dodge -= dt; tx = dodgeX; }
    const dx = Phaser.Math.Clamp(tx, 30, W - 30) - player.x, dy = Phaser.Math.Clamp(ty, BOT_TOP, BOT_LOW) - player.y;
    const len = Math.hypot(dx, dy);
    if (len > 4) {
      const sp = Math.min(560, len * 8) * dt;
      moveWand(grid, player, (dx / len) * sp, (dy / len) * sp);
    }
  };

  const moveBolt = (dt: number): void => {
    const total = 1700 * dt;
    const steps = Math.ceil(total / 14);
    for (let i = 0; i < steps; i++) {
      bolt.y -= total / steps;
      const bx = bolt.x, by = bolt.y - 10;
      const stop = (): void => { boltOn = false; bolt.setVisible(false); };
      if (by < ROW0 * CELL) { stop(); return; }
      for (const ch of chains) for (let k = 0; k < ch.segs.length; k++) {
        const s = ch.segs[k];
        if (Math.abs(s.img.x - bx) < 20 && Math.abs(s.img.y - by) < 20) { stop(); hitSegment(ch, k); return; }
      }
      if (spider && Math.abs(spider.img.x - bx) < 28 && Math.abs(spider.img.y - by) < 20) {
        stop();
        pop(spider.img.x, spider.img.y, [0x8b5cff, 0xffd23f, 0xffffff], 30, 360);
        spider.img.destroy(); spider = null; spiderCd = rng.int(30, 70) / 10;
        return;
      }
      if (flea && Math.abs(flea.img.x - bx) < 18 && Math.abs(flea.img.y - by) < 18) {
        stop();
        if (--flea.hp <= 0) { pop(flea.img.x, flea.img.y, [0xff4fa3, 0xffffff], 20, 280); flea.img.destroy(); flea = null; }
        else flea.vy *= 1.8;
        return;
      }
      const c = Math.floor(bx / CELL), r = Math.floor(by / CELL);
      if (grid[r]?.[c]) { stop(); hitMush(c, r); return; }
    }
  };

  /** One tick of the round: the Play scene's update with the bot's hands on the wand. */
  function tick(dt: number): void {
    clock += dt;
    if (nextWaveIn > 0) { nextWaveIn -= dt; if (nextWaveIn <= 0) startWave(); }
    if (dead > 0) {
      dead -= dt;
      renderChains(chains, acc / stepT, clock);
      if (dead <= 0) respawn();
      return;
    }
    acc += dt;
    while (acc >= stepT) { acc -= stepT; stepChains(chains, grid); }
    renderChains(chains, acc / stepT, clock);
    bot(dt);

    fireCd -= dt;
    if (!boltOn && fireCd <= 0) { boltOn = true; bolt.setPosition(player.x, player.y - 24).setVisible(true); fireCd = 0.07; }
    if (boltOn) moveBolt(dt);

    // extra heads while the centipede lingers in the zone
    if (chains.some((ch) => ch.segs.some((s) => s.r >= ZONE))) {
      zoneT += dt;
      if (zoneT > Math.max(3, 7 - lvl() * 0.4)) {
        zoneT = 0;
        const fromLeft = rng.chance(0.5), c0 = fromLeft ? -1 : COLS;
        const img = scene.add.image(fromLeft ? -20 : W + 20, cy(ZONE), 'head').setTint(pal().seg).setDepth(D - 4);
        chains.push({ segs: [{ c: c0, r: ZONE, pc: c0, pr: ZONE, img }], dx: fromLeft ? 1 : -1, dy: 1 });
      }
    } else zoneT = 0;

    // the spider (kept to the zone's upper rows here, clear of the menu's bottom row)
    spiderCd -= dt;
    if (!spider && spiderCd <= 0) {
      const fromLeft = rng.chance(0.5);
      const sp = 120 + Math.min(10, lvl()) * 12;
      spider = { img: scene.add.image(fromLeft ? -40 : W + 40, rng.int(cy(ZONE - 2), cy(ZONE + 3)), 'spider').setDepth(D - 2), vx: fromLeft ? sp : -sp, vy: rng.pick([-1, 1]) * rng.int(180, 300) };
    }
    if (spider) {
      const s = spider;
      s.img.x += s.vx * dt; s.img.y += s.vy * dt;
      s.img.setAngle(Math.sin(clock * 20) * 8);
      const top = cy(ZONE - 3), low = cy(ZONE + 3);
      if (s.img.y < top) { s.img.y = top; s.vy = Math.abs(s.vy); }
      if (s.img.y > low) { s.img.y = low; s.vy = -Math.abs(s.vy); }
      if (rng.chance(dt * 0.8)) s.vy = rng.pick([-1, 1]) * rng.int(150, 320);
      const mc = Math.floor(s.img.x / CELL), mr = Math.floor(s.img.y / CELL);
      const m = grid[mr]?.[mc];
      if (m && rng.chance(dt * 6)) { m.img.destroy(); grid[mr][mc] = null; }
      if (s.img.x < -80 || s.img.x > W + 80) { s.img.destroy(); spider = null; spiderCd = rng.int(30, 70) / 10; }
      else if (Phaser.Math.Distance.Between(s.img.x, s.img.y, player.x, player.y) < 34) { die(); return; }
    }

    // a flea drops when the zone is too clear
    if (wave >= 2 && !flea) {
      let n = 0;
      for (let r = ZONE; r <= MAXR; r++) for (let c = 0; c < COLS; c++) if (grid[r][c]) n++;
      if (n < 3 + lvl() && rng.chance(dt * 0.5)) {
        flea = { img: scene.add.image(cx(rng.int(0, COLS - 1)), 80, 'flea').setDepth(D - 2), hp: 2, vy: 420 + lvl() * 20, lastRow: 1 };
      }
    }
    if (flea) {
      const f = flea;
      f.img.y += f.vy * dt;
      const row = Math.floor(f.img.y / CELL);
      if (row !== f.lastRow) {
        f.lastRow = row;
        if (row >= ROW0 + 1 && row < ZONE + 3 && rng.chance(0.28)) addMush(Math.floor(f.img.x / CELL), row);
      }
      if (f.img.y > H + 30) { f.img.destroy(); flea = null; }
      else if (Phaser.Math.Distance.Between(f.img.x, f.img.y, player.x, player.y) < 30) { die(); return; }
    }

    for (const ch of chains) for (const s of ch.segs) {
      if (s.r >= ZONE - 1 && Phaser.Math.Distance.Between(s.img.x, s.img.y, player.x, player.y) < 30) { die(); return; }
    }
    // a long wave starts over before the screen fills with mushrooms
    if (wave > 7) deal();
  }

  const update = (_t: number, delta: number): void => tick(Math.min(0.05, delta / 1000));

  deal();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
