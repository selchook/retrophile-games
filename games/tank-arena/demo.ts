import Phaser from 'phaser';
import { ensurePixel, rng } from '@core';
import {
  KINDS, PLAYER_KIND, CELL, COLS, ROWS, LAYOUTS, TREE_CELLS, cellX, cellY, type Kind, type WallKind,
  addGround, wallKey, styleWall, styleTank, poseTank, trackMark, puff, styleShell, muzzle, wreck,
} from './field';

// The menu's live backdrop: an arcade cabinet's attract mode. The blue tank, driven by a simple
// bot, holds the real arena (field.ts: the Play scene's sand, sandbags, trees, crates, barrels,
// tanks, shells and smoke, where it puts them) against a wave of enemy tanks that think like the
// Play scene's: they pick spots round the blue tank, turn their guns on it and fire. The bot keeps
// its distance, sidesteps shells it sees coming, locks its turret on the nearest enemy and fires.
// It opens mid-wave (enemies on the field, a few crates already gone), sends new waves as they
// fall, and when the blue tank is knocked out a new arena is dealt quietly. No sound, score or
// platform calls; it moves its pieces itself (no physics world), sits below the menu's vignette
// (depth -50) and stops with the menu.

const D = -200;
const LVL = 4;

type Img = Phaser.GameObjects.Image;
interface Wall { img: Img; kind: WallKind; hp: number; hw: number; hh: number }
interface Tank {
  img: Img; barrel: Img; kind: Kind; hp: number; player: boolean;
  heading: number; aim: number; fireCd: number; thinkCd: number; gx: number; gy: number; trackCd: number; r: number;
}
interface Shell { img: Img; vx: number; vy: number; mine: boolean }

export function arenaDemo(scene: Phaser.Scene): void {
  const { width, height } = scene.scale;
  const px = ensurePixel(scene);
  let objs: Phaser.GameObjects.GameObject[] = [];
  let walls: Wall[] = [];
  let enemies: Tank[] = [];
  let shells: Shell[] = [];
  let player!: Tank;
  let gen = 0, toSpawn = 0, spawnCd = 0, rest = 0, nextWave = 0, invuln = 0, dodge = 0;

  /** Pixel sparks under the menu (the core's burst sits on top of everything). */
  const pop = (x: number, y: number, tint: number[], n: number, speed: number): void => {
    const em = scene.add.particles(x, y, px, {
      speed: { min: speed * 0.3, max: speed }, angle: { min: 0, max: 360 }, scale: { start: 2.2, end: 0 },
      lifespan: { min: 250, max: 650 }, tint, emitting: false,
    }).setDepth(D + 20);
    em.explode(n);
    scene.time.delayedCall(900, () => em.destroy());
  };
  const flashHit = (imgs: Img[]): void => {
    for (const i of imgs) i.setTintFill(0xffffff);
    scene.time.delayedCall(70, () => { for (const i of imgs) if (i.active) i.clearTint(); });
  };

  const makeTank = (x: number, y: number, kind: Kind, isPlayer: boolean): Tank => {
    const img = scene.add.image(x, y, `tank-${kind.color}`);
    const barrel = styleTank(scene, img, kind, D);
    objs.push(img, barrel);
    return { img, barrel, kind, hp: isPlayer ? 3 : kind.hp, player: isPlayer, heading: 0, aim: 0, fireCd: 1 + Math.random() * 1.5, thinkCd: 0, gx: x, gy: y, trackCd: 0, r: 30 * kind.scale };
  };

  const occupied = (x: number, y: number, room: number): boolean =>
    walls.some((w) => Math.abs(w.img.x - x) < room && Math.abs(w.img.y - y) < room) ||
    [player, ...enemies].some((t) => t && Phaser.Math.Distance.Between(t.img.x, t.img.y, x, y) < room + 40);

  const addWall = (c: number, r: number, kind: WallKind): void => {
    const img = scene.add.image(cellX(c), cellY(r), wallKey(kind));
    styleWall(img, kind, D);
    objs.push(img);
    const turned = Math.abs(Math.sin(img.rotation)) > 0.5;
    const hw = (turned ? img.displayHeight : img.displayWidth) / 2, hh = (turned ? img.displayWidth : img.displayHeight) / 2;
    walls.push({ img, kind, hp: kind === 'crate' ? 2 : 1, hw: kind === 'tree' ? 30 : hw, hh: kind === 'tree' ? 30 : hh });
  };

  const spawn = (x: number, y: number): Tank => {
    const pool = ['green', 'green', 'beige', 'red', 'red', 'black'];
    const e = makeTank(x, y, KINDS[rng.pick(pool)], false);
    e.heading = e.aim = Phaser.Math.Angle.Between(x, y, width / 2, height / 2);
    enemies.push(e);
    return e;
  };

  /** A new arena, mid-wave: enemies already on the field, some crates gone. */
  const build = (): void => {
    gen++;
    for (const o of objs) { scene.tweens.killTweensOf(o); o.destroy(); }
    for (const s of shells) s.img.destroy();
    objs = []; walls = []; enemies = []; shells = [];
    objs.push(...addGround(scene, width, height, D));
    for (const [c, r] of rng.pick(LAYOUTS)) addWall(c, r, 'sandbag');
    for (const [c, r] of TREE_CELLS) if (rng.chance(0.6)) addWall(c, r, 'tree');
    player = makeTank(rng.int(4, 11) * CELL + CELL / 2, height / 2, PLAYER_KIND, true);
    player.heading = player.aim = -Math.PI / 2;
    for (let tries = 0, have = 0; tries < 200 && have < 9; tries++) {
      const c = rng.int(1, COLS - 2), r = rng.int(1, ROWS - 2);
      if (occupied(cellX(c), cellY(r), CELL * 0.6)) continue;
      addWall(c, r, rng.chance(0.25) ? 'barrel' : 'crate');
      have++;
    }
    const spots = rng.shuffle([[CELL * 1.5, CELL * 1.5], [width - CELL * 1.5, CELL * 1.5], [CELL * 1.5, height - CELL * 1.5], [width - CELL * 1.5, height - CELL * 1.5], [width / 2, CELL / 2 + 20]]);
    for (const [x, y] of spots.slice(0, 3)) spawn(x, y);
    toSpawn = 2; spawnCd = 3; rest = 0; nextWave = 0; invuln = 0; dodge = 0;
    // old track marks, as if the round had been running a while
    for (let i = 0; i < 26; i++) trackMark(scene, rng.int(80, width - 80), rng.int(80, height - 80), rng.int(0, 628) / 100, 0.9, D);
  };

  const explode = (x: number, y: number, big: boolean): void => {
    for (let i = 0; i < (big ? 4 : 2); i++) puff(scene, x + rng.int(-25, 25), y + rng.int(-25, 25), `smoke${rng.int(0, 5)}`, big ? 1.4 : 0.8, D);
    pop(x, y, [0xffd23f, 0xec3013, 0x333333], big ? 26 : 12, big ? 360 : 220);
  };

  const killTank = (tk: Tank): void => {
    explode(tk.img.x, tk.img.y, true);
    if (!tk.player) wreck(scene, tk.img.x, tk.img.y, tk.kind, tk.img.rotation, D);
    tk.img.setVisible(false); tk.barrel.setVisible(false);
    if (tk.player) { rest = 2.4; return; }
    scene.tweens.killTweensOf([tk.img, tk.barrel]);
    tk.img.destroy(); tk.barrel.destroy();
    enemies = enemies.filter((e) => e !== tk);
  };

  const damage = (tk: Tank, dmg: number): void => {
    if (!tk.img.visible) return;
    if (tk.player) {
      if (invuln > 0) return;
      invuln = 1.4;
    }
    tk.hp -= dmg;
    flashHit([tk.img, tk.barrel]);
    if (tk.hp <= 0) killTank(tk);
  };

  const breakWall = (w: Wall): void => {
    if (!walls.includes(w)) return;
    walls = walls.filter((o) => o !== w);
    const { x, y } = w.img;
    scene.tweens.killTweensOf(w.img);
    w.img.destroy();
    if (w.kind === 'barrel') {
      explode(x, y, true);
      const at = gen;
      scene.time.delayedCall(80, () => {
        if (at !== gen) return;
        for (const o of [...walls]) if ((o.kind === 'crate' || o.kind === 'barrel') && Phaser.Math.Distance.Between(x, y, o.img.x, o.img.y) < 130) breakWall(o);
        for (const e of [...enemies]) if (Phaser.Math.Distance.Between(x, y, e.img.x, e.img.y) < 130) damage(e, 2);
        if (Phaser.Math.Distance.Between(x, y, player.img.x, player.img.y) < 110) damage(player, 1);
      });
    } else pop(x, y, [0x9c6b3c, 0xd9a066, 0x5a3a1e], 16, 240);
  };

  const fire = (tk: Tank, angle: number, speed: number): void => {
    const m = muzzle(tk.img.x, tk.img.y, tk.kind, angle);
    const img = scene.add.image(m.x, m.y, tk.player ? 'bullet-p' : 'bullet-e');
    styleShell(img, angle, D);
    shells.push({ img, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, mine: tk.player });
    puff(scene, m.x, m.y, 'smokeg', 0.35, D);
    tk.barrel.setData('recoil', 6);
  };

  /** Moves a tank by its velocity, pushed out of walls, other tanks and the screen's edge. */
  const drive = (tk: Tank, vx: number, vy: number, dt: number): void => {
    if (vx || vy) {
      tk.heading = Phaser.Math.Angle.RotateTo(tk.heading, Math.atan2(vy, vx), 7 * dt);
      tk.trackCd -= dt;
      if (tk.trackCd <= 0) { tk.trackCd = 0.16; trackMark(scene, tk.img.x, tk.img.y, tk.heading, tk.kind.scale, D); }
    }
    let x = tk.img.x + vx * dt, y = tk.img.y + vy * dt;
    for (const w of walls) {
      const nx = Phaser.Math.Clamp(x, w.img.x - w.hw, w.img.x + w.hw), ny = Phaser.Math.Clamp(y, w.img.y - w.hh, w.img.y + w.hh);
      const d = Math.hypot(x - nx, y - ny);
      if (d < tk.r && d > 0.001) { x = nx + ((x - nx) / d) * tk.r; y = ny + ((y - ny) / d) * tk.r; }
    }
    for (const o of [player, ...enemies]) {
      if (o === tk || !o.img.visible) continue;
      const d = Phaser.Math.Distance.Between(x, y, o.img.x, o.img.y), min = tk.r + o.r;
      if (d < min && d > 0.001) { x = o.img.x + ((x - o.img.x) / d) * min; y = o.img.y + ((y - o.img.y) / d) * min; }
    }
    tk.img.setPosition(Phaser.Math.Clamp(x, tk.r, width - tk.r), Phaser.Math.Clamp(y, tk.r, height - tk.r));
    poseTank(tk.img, tk.barrel, tk.heading, tk.aim, dt);
  };

  const nearest = (): Tank | null => {
    let best: Tank | null = null, bd = Infinity;
    for (const e of enemies) {
      const d = Phaser.Math.Distance.Between(e.img.x, e.img.y, player.img.x, player.img.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  };

  /** The bot at the blue tank's controls. */
  const bot = (dt: number): void => {
    const p = player, target = nearest();
    p.thinkCd -= dt; p.fireCd -= dt;
    if (target && (p.thinkCd <= 0 || Phaser.Math.Distance.Between(p.img.x, p.img.y, p.gx, p.gy) < 24)) {
      p.thinkCd = 1 + Math.random() * 0.8;
      // a spot at a good range from the nearest enemy, round to its side
      const a = Phaser.Math.Angle.Between(target.img.x, target.img.y, p.img.x, p.img.y) + (Math.random() - 0.5) * 1.6;
      const r = rng.int(220, 320);
      p.gx = Phaser.Math.Clamp(target.img.x + Math.cos(a) * r, 80, width - 80);
      p.gy = Phaser.Math.Clamp(target.img.y + Math.sin(a) * r, 80, height - 80);
    }
    let vx = 0, vy = 0;
    // sidestep a shell coming its way
    dodge -= dt;
    for (const s of shells) {
      if (s.mine) continue;
      const dx = p.img.x - s.img.x, dy = p.img.y - s.img.y, d = Math.hypot(dx, dy);
      if (d > 240) continue;
      const sp = Math.hypot(s.vx, s.vy), along = (dx * s.vx + dy * s.vy) / sp;
      if (along < 0) continue;
      const miss = Math.abs(dx * s.vy - dy * s.vx) / sp;
      if (miss < 46 && dodge <= 0) {
        dodge = 0.5;
        const side = (dx * s.vy - dy * s.vx) > 0 ? 1 : -1;
        p.gx = Phaser.Math.Clamp(p.img.x + (s.vy / sp) * side * 110, 60, width - 60);
        p.gy = Phaser.Math.Clamp(p.img.y - (s.vx / sp) * side * 110, 60, height - 60);
      }
    }
    const dGoal = Phaser.Math.Distance.Between(p.img.x, p.img.y, p.gx, p.gy);
    if (dGoal > 20) {
      const ga = Phaser.Math.Angle.Between(p.img.x, p.img.y, p.gx, p.gy);
      vx = Math.cos(ga) * p.kind.speed * 0.85; vy = Math.sin(ga) * p.kind.speed * 0.85;
    }
    if (target) {
      const want = Phaser.Math.Angle.Between(p.img.x, p.img.y, target.img.x, target.img.y);
      p.aim = Phaser.Math.Angle.RotateTo(p.aim, want, 6 * dt);
      if (p.fireCd <= 0 && Math.abs(Phaser.Math.Angle.Wrap(p.aim - want)) < 0.12) { p.fireCd = p.kind.rate + Math.random() * 0.25; fire(p, p.aim, p.kind.bullet); }
    } else if (vx || vy) p.aim = Phaser.Math.Angle.RotateTo(p.aim, p.heading, 4 * dt);
    drive(p, vx, vy, dt);
    p.img.setAlpha(invuln > 0 && Math.floor(invuln * 12) % 2 === 0 ? 0.35 : 1);
    p.barrel.setAlpha(p.img.alpha);
  };

  /** The enemies think as in the Play scene (wave level LVL, Normal tuning). */
  const enemyAi = (e: Tank, dt: number): void => {
    const p = player;
    e.thinkCd -= dt; e.fireCd -= dt;
    const dGoal = Phaser.Math.Distance.Between(e.img.x, e.img.y, e.gx, e.gy);
    if (e.thinkCd <= 0 || dGoal < 30) {
      e.thinkCd = rng.int(15, 30) / 10;
      if (rng.chance(0.55 + Math.min(0.3, LVL * 0.03))) {
        const a = rng.int(0, 628) / 100, r = rng.int(140, 280);
        e.gx = p.img.x + Math.cos(a) * r; e.gy = p.img.y + Math.sin(a) * r;
      } else { e.gx = rng.int(80, width - 80); e.gy = rng.int(80, height - 80); }
      e.gx = Phaser.Math.Clamp(e.gx, 60, width - 60); e.gy = Phaser.Math.Clamp(e.gy, 60, height - 60);
    }
    const ga = Phaser.Math.Angle.Between(e.img.x, e.img.y, e.gx, e.gy);
    const sp = e.kind.speed * (1 + Math.min(0.5, LVL * 0.04));
    drive(e, dGoal > 20 ? Math.cos(ga) * sp : 0, dGoal > 20 ? Math.sin(ga) * sp : 0, dt);
    const want = Phaser.Math.Angle.Between(e.img.x, e.img.y, p.img.x, p.img.y);
    e.aim = Phaser.Math.Angle.RotateTo(e.aim, want, (1.5 + Math.min(1.5, LVL * 0.12)) * dt);
    const dist = Phaser.Math.Distance.Between(e.img.x, e.img.y, p.img.x, p.img.y);
    if (e.fireCd <= 0 && dist < 650 && Math.abs(Phaser.Math.Angle.Wrap(e.aim - want)) < 0.25 && p.img.visible) {
      e.fireCd = e.kind.rate * (0.8 + Math.random() * 0.5) / (1 + Math.min(0.6, LVL * 0.05));
      fire(e, e.aim + (Math.random() - 0.5) * 0.12, e.kind.bullet);
    }
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    if (rest > 0) {
      rest -= dt;
      if (rest <= 0) build();
      return;
    }
    invuln = Math.max(0, invuln - dt);
    bot(dt);
    for (const e of [...enemies]) enemyAi(e, dt);
    // shells: walls, tanks, the edge
    for (let i = shells.length - 1; i >= 0; i--) {
      const s = shells[i];
      s.img.x += s.vx * dt; s.img.y += s.vy * dt;
      const { x, y } = s.img;
      let hit = x < -20 || x > width + 20 || y < -20 || y > height + 20;
      if (!hit) for (const w of walls) {
        if (Math.abs(x - w.img.x) > w.hw || Math.abs(y - w.img.y) > w.hh) continue;
        hit = true;
        pop(x, y, [0xffffff, 0xffd23f], 6, 160);
        if (w.kind === 'crate' || w.kind === 'barrel') {
          w.hp--;
          if (w.hp > 0) flashHit([w.img]); else breakWall(w);
        }
        break;
      }
      if (!hit) for (const tk of s.mine ? enemies : [player]) {
        if (!tk.img.visible || Phaser.Math.Distance.Between(x, y, tk.img.x, tk.img.y) > tk.r) continue;
        hit = true;
        pop(x, y, [0xffffff, 0xffd23f], 6, 160);
        damage(tk, 1);
        break;
      }
      if (hit) { s.img.destroy(); shells.splice(i, 1); }
    }
    // waves
    if (toSpawn > 0) {
      spawnCd -= dt;
      if (spawnCd <= 0 && enemies.length < 5) {
        const spots = [[CELL / 2, height / 2], [width - CELL / 2, height / 2], [width / 2, height - CELL / 2], [CELL / 2, height - CELL / 2], [width - CELL / 2, height - CELL / 2], [width / 2 - 200, CELL / 2]]
          .filter(([x, y]) => Phaser.Math.Distance.Between(x, y, player.img.x, player.img.y) > 300 && !enemies.some((e) => Phaser.Math.Distance.Between(x, y, e.img.x, e.img.y) < 80));
        spawnCd = spots.length ? 1.6 : 0.5;
        if (spots.length) {
          const [x, y] = rng.pick(spots);
          const e = spawn(x, y);
          const sc = e.kind.scale;
          e.img.setScale(0); e.barrel.setScale(0);
          scene.tweens.add({ targets: [e.img, e.barrel], scale: sc, duration: 400, ease: 'Back.easeOut' });
          puff(scene, x, y, 'smokeg', 1.4, D);
          toSpawn--;
        }
      }
    } else if (!enemies.length) {
      nextWave += dt;
      if (nextWave > 2) { nextWave = 0; toSpawn = rng.int(4, 6); spawnCd = 0.4; }
    }
  };

  build();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
