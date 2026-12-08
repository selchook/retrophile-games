import Phaser from 'phaser';
import { ensurePixel, isEasy } from '@core';
import { makeField, makeFx, makeGate } from './art';
import { Battle, CELL, COLS, ROWS, TOP, ENEMY, TOWERS, WAVES, rangeOf, upCost, type Enemy, type Kind, type TDef, type Tower } from './battle';

// The menu's live backdrop, attract mode: a bot defends the real map (battle.ts: the Play scene's
// road, enemies, waves, towers, aiming, shots and effects) while real waves run. It opens mid-game
// (a defence already standing, a wave under way), earns gold from its kills and the wave bonus as a
// player does, and every second or so builds the tower that covers the most road where it has the
// gold (a gun or a missile tower when planes come and the air is open) or upgrades its best-placed
// tower, its range ring showing for a moment as in play. When the base falls or the last wave is
// beaten it starts again quietly at another wave. It never touches the score, the best, the
// platform or the sound, sits at depth -410 to -340 (under the menu theme's vignette at -50), and
// stops with the menu. Only the playfield is drawn: the lawn goes on where play has its top bar and
// sidebar, so nothing beside the menu's buttons looks like a control.

const D = -400;
const TUNE = { normal: { gold: 170, lives: 20, hp: 1, speed: 1, ramp: 1 }, easy: { gold: 260, lives: 30, hp: 0.8, speed: 0.85, ramp: 0.85 } };

export function attractBattle(scene: Phaser.Scene): void {
  makeFx(scene); makeGate(scene);
  const { width, height } = scene.scale;
  makeField(scene, 'td-menu-lawn', Math.ceil(width / CELL), Math.ceil(height / CELL), CELL, [], () => false);
  scene.add.image(0, 0, 'td-menu-lawn').setOrigin(0).setDepth(D - 10);

  const tune = isEasy() ? TUNE.easy : TUNE.normal;
  const sparks = scene.add.particles(0, 0, ensurePixel(scene), {
    speed: { min: 40, max: 240 }, angle: { min: 0, max: 360 }, scale: { start: 2.2, end: 0 }, lifespan: { min: 250, max: 600 }, emitting: false,
  }).setDepth(D + 60);
  let gold = 0, lives = 0, wave = 0, phase: 'build' | 'wave' = 'build', countdown = 0, spawnT = 0, thinkT = 1, markT = 0;
  let queue: { kind: Kind; gap: number }[] = [];
  let mark: { x: number; y: number; c: number; r: number; range: number } | null = null;

  const battle: Battle = new Battle(scene, {
    sfx: () => {},
    burst: (x, y, tint, count) => {
      const tints = Array.isArray(tint) ? tint : [tint];
      tints.forEach((c) => { sparks.setParticleTint(c); sparks.explode(Math.ceil(count / tints.length), x, y); });
    },
    shake: () => {},
    leak: (e: Enemy) => {
      if (!e.alive) return;
      battle.removeEnemy(e);
      lives -= ENEMY[e.kind].lives;
      const gate = battle.gate;
      scene.tweens.killTweensOf(gate);
      gate.setTintFill(0xffffff);
      scene.tweens.add({ targets: gate, scale: { from: 1.25, to: 1 }, duration: 260, ease: 'Back.easeOut', onComplete: () => { if (gate.active) gate.clearTint(); } });
    },
    killed: (e: Enemy) => { gold += ENEMY[e.kind].gold; },
    spawned: () => {},
  }, tune, D);
  battle.buildMap();

  const marks = scene.add.graphics().setDepth(D + 40);
  const bars = scene.add.graphics().setDepth(D + 60);
  const clouds = [0, 1].map((i) => scene.add.image(Phaser.Math.Between(0, width), Phaser.Math.Between(TOP + 120, TOP + ROWS * CELL - 120), 'td-cloud')
    .setDepth(D + 70).setScale(2.6 + i * 0.6).setAlpha(0.13));

  // road samples every 20 px, and for each free cell how much road each tower type covers from it
  const samples: { x: number; y: number }[] = [];
  battle.pts.forEach((p, i) => {
    const q = battle.pts[i + 1];
    if (!q) return;
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    for (let d = 0; d < len; d += 20) samples.push({ x: p.x + ((q.x - p.x) * d) / len, y: p.y + ((q.y - p.y) * d) / len });
  });
  const cover = (c: number, r: number, range: number): number => {
    const x = c * CELL + CELL / 2, y = TOP + r * CELL + CELL / 2;
    return samples.filter((s) => s.y >= TOP && s.y <= TOP + ROWS * CELL && Math.hypot(s.x - x, s.y - y) <= range).length;
  };
  const baseGrid = battle.grid.map((row) => [...row]);
  const scores: number[][][] = TOWERS.map((d) => baseGrid.map((row, r) => row.map((v, c) => (v === 0 ? cover(c, r, d.range) : 0))));

  /** The free cell where a tower of type `ti` covers the most road (a little shuffled), or null. */
  const bestCell = (ti: number): { c: number; r: number } | null => {
    let best: { c: number; r: number } | null = null, bs = 4;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (battle.grid[r][c] !== 0) continue;
      const s = scores[ti][r][c] * (0.85 + Math.random() * 0.3);
      if (s > bs) { bs = s; best = { c, r }; }
    }
    return best;
  };

  const show = (tw: Tower): void => {
    mark = { x: tw.x, y: tw.y, c: tw.c, r: tw.r, range: rangeOf(tw) };
    markT = 1.1;
  };

  const build = (ti: number, quiet = false): Tower | null => {
    const d: TDef = TOWERS[ti];
    const cell = bestCell(ti);
    if (!cell) return null;
    if (!quiet) gold -= d.cost;
    const tw = battle.placeTower(cell.c, cell.r, d);
    if (!quiet) show(tw);
    return tw;
  };

  /** The bot's turn: build where the road is least covered, or upgrade the best-placed tower. */
  const think = (): void => {
    const air = [...queue.map((q) => q.kind), ...battle.enemies.map((e) => e.kind)].includes('plane')
      && battle.towers.filter((t) => t.def.air).length < 3;
    const roll = Math.random();
    const ti = air ? (roll < 0.6 ? 0 : 2) : roll < 0.4 ? 0 : roll < 0.75 ? 1 : 2;
    if (gold >= TOWERS[ti].cost && (battle.towers.length < 9 || Math.random() < 0.35) && build(ti)) return;
    const up = battle.towers
      .filter((t) => upCost(t) > 0)
      .sort((a, b) => scores[TOWERS.indexOf(b.def)][b.r][b.c] - scores[TOWERS.indexOf(a.def)][a.r][a.c])[0];
    if (up && gold >= upCost(up)) {
      const cost = upCost(up);
      gold -= cost;
      battle.raise(up, cost);
      show(up);
    }
  };

  /** Walks a ground enemy `d` px down the road at once (the opening's wave already under way). */
  const advance = (e: Enemy, d: number): void => {
    while (d > 0 && battle.pts[e.wp]) {
      const tgt = battle.pts[e.wp];
      const dx = tgt.x - e.spr.x, dy = tgt.y - e.spr.y, len = Math.hypot(dx, dy);
      if (len <= d) { e.spr.setPosition(tgt.x, tgt.y); d -= len; e.dist += len; e.wp++; continue; }
      e.spr.x += (dx / len) * d; e.spr.y += (dy / len) * d; e.dist += d; d = 0;
      e.spr.rotation = Math.atan2(dy, dx);
    }
    e.top?.setPosition(e.spr.x, e.spr.y).setRotation(e.spr.rotation);
    e.shade?.setPosition(e.spr.x + 2, e.spr.y + 8);
  };

  /** A new game: a defence for wave 3 to 8 already standing, that wave under way. */
  const start = (): void => {
    for (const e of [...battle.enemies]) battle.removeEnemy(e);
    battle.enemies = [];
    for (const t of [...battle.towers]) battle.removeTower(t);
    wave = Phaser.Math.Between(3, 8);
    lives = tune.lives;
    for (let i = 0; i < 3 + wave; i++) {
      const tw = build(i % 3 === 2 && wave >= 5 ? 2 : i % 3 === 1 ? 1 : 0, true);
      if (tw && i < wave - 2) battle.raise(tw, upCost(tw));
    }
    gold = 60 + wave * 10;
    queue = battle.buildWave(wave);
    phase = 'wave';
    // the wave's first enemies are already on the road
    for (let i = 0; i < 6 && queue.length; i++) {
      const q = queue.shift()!;
      const e = battle.spawn(q.kind, wave);
      if (e.air) { e.spr.x = 120 + i * 90; continue; }
      advance(e, 520 - i * 85);
    }
    spawnT = 0.4; thinkT = 1.2;
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    if (dt <= 0) return;
    if (phase === 'build') {
      countdown -= dt;
      if (countdown <= 0) { wave++; queue = battle.buildWave(wave); phase = 'wave'; spawnT = 0.3; }
    } else if (queue.length) {
      spawnT -= dt;
      if (spawnT <= 0) { const q = queue.shift()!; battle.spawn(q.kind, wave); spawnT = queue[0]?.gap ?? 0; }
    }
    battle.update(dt);
    thinkT -= dt;
    if (thinkT <= 0) { thinkT = 0.8 + Math.random() * 0.7; think(); }
    if (phase === 'wave' && !queue.length && battle.enemies.length === 0) {
      gold += 20 + wave * 5;
      if (wave >= WAVES) start();
      else { phase = 'build'; countdown = 3 + Math.random() * 2; }
    }
    if (lives <= 0) start();

    // the bot's last choice, as play shows a selected tower: its range ring and a gold square
    marks.clear();
    markT -= dt;
    if (mark && markT > 0) {
      const a = Math.min(1, markT * 2);
      marks.fillStyle(0xffffff, 0.08 * a).fillCircle(mark.x, mark.y, mark.range);
      marks.lineStyle(3, 0xffffff, 0.55 * a).strokeCircle(mark.x, mark.y, mark.range);
      const p = 2 + Math.sin(scene.time.now / 150) * 2;
      marks.lineStyle(4, 0xffd23f, a).strokeRect(mark.c * CELL + p, TOP + mark.r * CELL + p, CELL - p * 2, CELL - p * 2);
    }
    battle.drawRanks(marks);
    battle.drawBars(bars);
    for (const c of clouds) {
      c.x += (10 + c.scale * 2) * dt;
      if (c.x - c.displayWidth / 2 > width) { c.x = -c.displayWidth / 2; c.y = Phaser.Math.Between(TOP + 120, TOP + ROWS * CELL - 120); }
    }
  };

  start();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
