import Phaser from 'phaser';
import { LEVELS } from './levels';
import { HERO_SCALE, HERO_ORIGIN_Y } from './hero';
import {
  TS, OY, SC, RUN, ACCEL, JUMP, SPRING, CUT, GRAVITY, ENEMY_KEY, ENEMY_DEAD, ENEMY_SPEED, levelBg, cell, solidAt, drawLevel, moverSprite,
  type Kind, type Rect,
} from './view';

// The menu's live backdrop, an arcade cabinet's attract mode: a bot plays the real levels with the
// player's character (the Play scene's tiles, spikes, lava, springs, gems, flag, moving platform
// and enemies, drawn by view.ts at the Play scene's places, lifted LIFT px: the two empty rows
// under the HUD go off the top, so the ground shows above the menu's how-to card). It moves by the
// Play scene's numbers (run speed and acceleration, jump, jump cut, coyote time and jump buffer,
// springs, stomps, the enemies' patrols) in a light fixed-step simulation of its own: the level's
// cells as boxes, no physics world. To reach the next gem (then the raised flag) the bot searches
// that simulation ahead, 0.15 s moves of run left / right / stand with or without the jump held,
// and plays the first route that gets there alive. It never touches the score, the best, the
// platform or the sound; after a clear or a fall it quietly goes on to the next level. It sits at
// depth -100 and below (under the menu theme's vignette at -50) and stops with the menu.

const D = -100;
const LIFT = 128;
const DT = 1 / 60;
const CHUNK = 9;                    // steps per bot move (0.15 s)
const MAX_NODES = 2600, MAX_DEPTH = 56;
const HW = 16, HH = 68;             // the hero's body: 32 x 68, its bottom at the feet
const FEET = 64;                    // the feet are this far below the sprite's position
const ACTIONS: Array<[number, boolean]> = [[1, false], [-1, false], [0, false], [1, true], [-1, true], [0, true]];

interface Hero { x: number; b: number; vx: number; vy: number; ground: boolean; coyote: number; buf: number; prevJump: boolean; boosted: boolean }
interface Foe { kind: Kind; x: number; y: number; dir: number; t: number; x0: number; y0: number; vy: number; alive: boolean }
interface Mover { min: number; L: number; y: number }
interface Node { h: Hero; k: number; mask: number; got: boolean; parent: Node | null; act: number; depth: number; f: number; est: number }

/** The body of a foe (Play's setSize / setOffset at scale 0.5), from its sprite's centre. */
function foeRect(f: { kind: Kind; x: number; y: number }): Rect {
  switch (f.kind) {
    case 's': return { x: f.x - 20, y: f.y + 4, w: 40, h: 28 };
    case 'n': return { x: f.x - 22, y: f.y + 1, w: 44, h: 31 };
    case 'w': return { x: f.x - 25, y: f.y - 25, w: 50, h: 50 };
    default: return { x: f.x - 20, y: f.y - 15, w: 40, h: 32 };
  }
}
const hit = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const heroRect = (h: Hero): Rect => ({ x: h.x - HW, y: h.b - HH, w: HW * 2, h: HH });

export function attractLevels(scene: Phaser.Scene): void {
  const bg = scene.add.image(0, 720, levelBg(0)).setOrigin(0, 1).setScale(1.25).setDepth(D - 90);
  const hero = scene.add.image(0, 0, 'pc-stand').setOrigin(0.5, HERO_ORIGIN_Y).setScale(HERO_SCALE).setDepth(D - 20);
  const sparks = scene.add.particles(0, 0, 'gem-yellow', {
    speed: { min: 60, max: 240 }, scale: { start: 0.14, end: 0 }, lifespan: 450, emitting: false,
  }).setDepth(D - 15);

  let level = Phaser.Math.Between(0, LEVELS.length - 1);
  let objs: Phaser.GameObjects.GameObject[] = [];
  let gems: Array<{ img: Phaser.GameObjects.Image; r: Rect; got: boolean }> = [];
  let flag: { img: Phaser.GameObjects.Image; r: Rect } | null = null;
  let springs: Array<{ r: Rect; img: Phaser.GameObjects.Image }> = [];
  let hazards: Rect[] = [];
  let movers: Mover[] = [], moverImgs: Phaser.GameObjects.TileSprite[] = [];
  let foes: Foe[] = [], foeImgs: Phaser.GameObjects.Image[] = [];
  let me: Hero = { x: 0, b: 0, vx: 0, vy: 0, ground: false, coyote: 0, buf: 0, prevJump: false, boosted: false };
  let k = 0;                        // steps since the level began (movers and foes run on it)
  let plan: number[] = [], planStep = 0, fails = 0;
  let state: 'play' | 'dead' | 'won' = 'play', stateT = 0, walkT = 0, acc = 0, levelT = 0;

  // ---------------------------------------------------------------- the level's rules

  const wall = (c: number, r: number): boolean => cell(level, c, r) === '#';
  const moverX = (m: Mover, step: number): number => {
    const d = (step * DT * 110) % (2 * m.L);
    return m.min + (d <= m.L ? d : 2 * m.L - d);
  };
  /** One step of a foe's patrol (PlayScene.updateEnemies); walkers keep to their floor. */
  const moveFoe = (f: Foe): void => {
    f.t += DT;
    const sp = ENEMY_SPEED[f.kind];
    if (f.kind === 's' || f.kind === 'n' || f.kind === 'w') {
      const r = foeRect(f), bottom = r.y + r.h;
      const aheadX = f.dir > 0 ? r.x + r.w + 4 : r.x - 4;
      const col = Math.floor(aheadX / TS), row = Math.floor((bottom + 6 - OY) / TS);
      const blocked = wall(col, Math.floor((bottom - 10 - OY) / TS));
      if (blocked || !solidAt(level, col, row) || aheadX < 4 || aheadX > 1276) f.dir = -f.dir;
      f.x += sp * f.dir * DT;
    } else if (f.kind === 'f') {
      if ((f.dir < 0 && f.x < Math.max(40, f.x0 - TS * 4)) || (f.dir > 0 && f.x > Math.min(1240, f.x0 + TS * 4))) f.dir = -f.dir;
      f.x += sp * f.dir * DT;
      f.y += Math.cos(f.t * 4) * 40 * DT;
    } else f.y += Math.cos(f.t * 2.2) * TS * 1.6 * 2.2 * DT;
  };
  /**
   * One step of the hero (PlayScene.updateGame's input, springs and hazards, then gravity and the
   * level's boxes): 'dead' on a hazard or a fall, else the spring touched (or -1).
   */
  const stepHero = (h: Hero, dir: number, jump: boolean, step: number): 'dead' | number => {
    const target = dir * RUN, acc2 = ACCEL * DT * (h.ground ? 1 : 0.7);
    h.vx = Math.abs(target - h.vx) <= acc2 ? target : h.vx + Math.sign(target - h.vx) * acc2;
    h.coyote = h.ground ? 0.1 : h.coyote - DT;
    const pressed = jump && !h.prevJump;
    h.prevJump = jump;
    h.buf = pressed ? 0.13 : h.buf - DT;
    if (h.buf > 0 && h.coyote > 0) { h.vy = JUMP; h.coyote = 0; h.buf = 0; }
    if (h.vy >= 0) h.boosted = false;
    if (!jump && !h.boosted && h.vy < CUT) h.vy = CUT;
    const pr = heroRect(h);
    let sprung = -1;
    for (let i = 0; i < springs.length; i++) {
      if (h.vy >= 0 && hit(pr, springs[i].r)) { h.vy = SPRING; h.boosted = true; h.coyote = 0; sprung = i; }
    }
    for (const z of hazards) if (hit(pr, z)) return 'dead';
    if (pr.y > 720) return 'dead';
    // gravity, then x against walls and the screen's sides, then y against ground, platforms and movers
    h.vy = Phaser.Math.Clamp(h.vy + GRAVITY * DT, -1300, 1300);
    h.x = Phaser.Math.Clamp(h.x + h.vx * DT, HW, 1280 - HW);
    const top = h.b - HH;
    for (let r = Math.floor((top + 1 - OY) / TS); r <= Math.floor((h.b - 1 - OY) / TS); r++) {
      if (h.vx > 0 && wall(Math.floor((h.x + HW) / TS), r)) { h.x = Math.floor((h.x + HW) / TS) * TS - HW; h.vx = 0; }
      else if (h.vx < 0 && wall(Math.floor((h.x - HW) / TS), r)) { h.x = (Math.floor((h.x - HW) / TS) + 1) * TS + HW; h.vx = 0; }
    }
    const prevB = h.b;
    h.b += h.vy * DT;
    h.ground = false;
    const c0 = Math.floor((h.x - HW + 1) / TS), c1 = Math.floor((h.x + HW - 1) / TS);
    if (h.vy >= 0) {
      let land = Infinity;
      for (let c = c0; c <= c1; c++) {
        for (let r = Math.floor((prevB - OY) / TS); r <= Math.floor((h.b - OY) / TS); r++) {
          const ch = cell(level, c, r), ct = OY + r * TS;
          if ((ch === '#' && h.b >= ct) || (ch === '=' && prevB <= ct && h.b >= ct)) land = Math.min(land, ct);
        }
      }
      let ride = 0;
      for (const m of movers) {
        const mx = moverX(m, step), mt = m.y - TS / 2;
        if (h.x + HW > mx - TS * 1.5 && h.x - HW < mx + TS * 1.5 && prevB <= mt && h.b >= mt && mt < land) { land = mt; ride = moverX(m, step + 1) - mx; }
      }
      if (land < Infinity) { h.b = land; h.vy = 0; h.ground = true; h.x += ride; }
    } else {
      for (let c = c0; c <= c1; c++) {
        const r = Math.floor((h.b - HH - OY) / TS);
        if (wall(c, r)) { h.b = OY + (r + 1) * TS + HH; h.vy = 0; }
      }
    }
    return sprung;
  };
  /** The foes against the hero: a stomp from above (not on a saw) bounces it, anything else kills. */
  const foesHit = (h: Hero, fs: Array<{ kind: Kind; x: number; y: number }>, mask: number, jump: boolean): number | 'dead' => {
    const pr = heroRect(h);
    for (let i = 0; i < fs.length; i++) {
      if (mask & (1 << i)) continue;
      const er = foeRect(fs[i]);
      if (!hit(pr, { x: er.x + 4, y: er.y + 4, w: er.w - 8, h: er.h - 8 })) continue;
      if (h.vy > 50 && pr.y + pr.h - er.y < 22 && fs[i].kind !== 'w') {
        h.vy = jump ? -720 : -480; h.boosted = true;
        mask |= 1 << i;
      } else return 'dead';
    }
    return mask;
  };

  // ---------------------------------------------------------------- the bot's search

  const target = (): Rect | null => {
    const left = gems.filter((g) => !g.got);
    if (!left.length) return flag ? flag.r : null;
    const hx = me.x, hy = me.b - 34;
    left.sort((a, b) => cost(a.r, hx, hy) - cost(b.r, hx, hy));
    return left[Math.min(fails >= 2 ? 1 : 0, left.length - 1)].r;
  };
  const cost = (r: Rect, x: number, y: number): number => {
    const dx = Math.abs(r.x + r.w / 2 - x), dy = y - (r.y + r.h / 2);
    return (dx + Math.max(0, dy) * 1.4 + Math.max(0, -dy) * 0.3) / RUN;
  };
  const search = (): void => {
    const goal = target();
    plan = []; planStep = 0;
    if (!goal) return;
    const gx = goal.x + goal.w / 2, gy = goal.y + goal.h / 2, isFlag = !!flag && goal === flag.r;
    // the foes' paths over the search's horizon (they do not depend on the hero)
    const clones = foes.map((f) => ({ ...f }));
    const tl: Array<Array<{ kind: Kind; x: number; y: number }>> = [];
    for (let s = 0; s <= MAX_DEPTH * CHUNK; s++) {
      tl.push(clones.map((f) => ({ kind: f.kind, x: f.x, y: f.y })));
      for (const f of clones) moveFoe(f);
    }
    let dead0 = 0;
    foes.forEach((f, i) => { if (!f.alive) dead0 |= 1 << i; });
    const heap: Node[] = [];
    const push = (n: Node): void => {
      heap.push(n);
      let i = heap.length - 1;
      while (i > 0) { const p = (i - 1) >> 1; if (heap[p].f <= heap[i].f) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
    };
    const pop = (): Node => {
      const top = heap[0], last = heap.pop()!;
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1, r = l + 1;
          let m = i;
          if (l < heap.length && heap[l].f < heap[m].f) m = l;
          if (r < heap.length && heap[r].f < heap[m].f) m = r;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i], heap[m]]; i = m;
        }
      }
      return top;
    };
    const seen = new Set<string>();
    const root: Node = { h: { ...me }, k: 0, mask: dead0, got: false, parent: null, act: -1, depth: 0, f: 0, est: cost(goal, me.x, me.b - 34) };
    push(root);
    let best: Node | null = null, deepest: Node = root, found: Node | null = null, nodes = 0;
    // a few milliseconds at most: a long search hands over the best partial route and goes on from there
    const until = performance.now() + 10;
    while (heap.length && nodes < MAX_NODES && !found && (nodes & 31 || performance.now() < until)) {
      const n = pop();
      nodes++;
      if (n.depth >= MAX_DEPTH) continue;
      for (let a = 0; a < ACTIONS.length && !found; a++) {
        const [dir, jump] = ACTIONS[a];
        const h = { ...n.h };
        let mask = n.mask, ok = true, got = n.got;
        for (let s = 1; s <= CHUNK; s++) {
          const step = n.k + s;
          if (stepHero(h, dir, jump, k + step - 1) === 'dead') { ok = false; break; }
          const m = foesHit(h, tl[step], mask, jump);
          if (m === 'dead') { ok = false; break; }
          mask = m;
          if (!got && hit(heroRect(h), goal)) got = true;
        }
        if (!ok) continue;
        // a gem counts once the hero has it and stands again (not mid-air over lava); the flag at once
        const est = got ? 0 : Math.hypot(h.x - gx, (h.b - 34 - gy) * 1.2) / RUN;
        const child: Node = { h, k: n.k + CHUNK, mask, got, parent: n, act: a, depth: n.depth + 1, f: (n.k + CHUNK) * DT + est * 2, est };
        if (got && (h.ground || isFlag)) { found = child; break; }
        const key = `${Math.round(h.x / 10)},${Math.round(h.b / 10)},${Math.round(h.vy / 150)},${h.ground ? 1 : 0},${Math.floor(child.k * DT / 0.5)},${mask},${got ? 1 : 0}`;
        if (seen.has(key)) continue;
        seen.add(key);
        // a partial route must end standing, not in mid-air over a pit
        if (h.ground && (!best || est < best.est)) best = child;
        if (child.depth > deepest.depth) deepest = child;
        push(child);
      }
    }
    // the route there, or as far towards it as the search got
    let n: Node | null = found ?? best ?? deepest;
    if (!found) fails++;
    else fails = 0;
    const acts: number[] = [];
    while (n && n.parent) { acts.push(n.act); n = n.parent; }
    plan = acts.reverse();
    if (!plan.length) plan = [2];
  };

  // ---------------------------------------------------------------- levels

  const clear = (): void => {
    for (const o of objs) { scene.tweens.killTweensOf(o); o.destroy(); }
    for (const o of moverImgs) o.destroy();
    for (const o of foeImgs) { scene.tweens.killTweensOf(o); o.destroy(); }
    objs = []; moverImgs = []; foeImgs = []; gems = []; springs = []; hazards = []; movers = []; foes = []; flag = null;
  };
  const load = (): void => {
    clear();
    bg.setTexture(levelBg(level));
    const art = drawLevel(scene, level, D - 70, -LIFT);
    objs = art.objs;
    gems = art.gems.map((img) => ({ img, got: false, r: { x: img.x - 22, y: img.y + LIFT - 5 - 25, w: 44, h: 50 } }));
    flag = { img: art.flag, r: { x: art.flag.x - 20, y: art.flag.y + LIFT - 32, w: 40, h: 64 } };
    springs = art.springs; hazards = art.hazards;
    for (const m of art.movers) {
      movers.push({ min: m.c * TS + TS * 1.5, L: TS * 8, y: m.y });
      moverImgs.push(moverSprite(scene, m.c, m.y - LIFT).setDepth(D - 64));
    }
    for (const e of art.enemies) {
      const f: Foe = { kind: e.kind, x: e.x, y: e.y, dir: -1, t: 0, x0: e.x, y0: e.y, vy: 0, alive: true };
      // walkers stand on the floor under them (the Play scene's drop under gravity)
      if (e.kind === 's' || e.kind === 'n' || e.kind === 'w') {
        const r = foeRect(f);
        f.y += OY + (Math.floor((e.y - OY) / TS) + 1) * TS - (r.y + r.h);
      }
      foes.push(f);
      foeImgs.push(scene.add.image(f.x, f.y - LIFT, ENEMY_KEY[e.kind]).setScale(SC).setDepth(D - 60));
    }
    me = { x: art.start.x, b: art.start.y + FEET, vx: 0, vy: 0, ground: true, coyote: 0, buf: 0, prevJump: false, boosted: false };
    k = 0; plan = []; planStep = 0; fails = 0; state = 'play'; stateT = 0; levelT = 0;
    hero.setTexture('pc-stand').setAngle(0).setAlpha(1).setFlipX(false);
  };
  const next = (): void => { level = (level + 1) % LEVELS.length; load(); };

  // ---------------------------------------------------------------- the step and the frame

  const tick = (): void => {
    if (state !== 'play') {
      stateT += DT;
      if (state === 'dead') { me.vy += GRAVITY * DT; me.b += me.vy * DT; }
      if (stateT > 1.5) next();
      return;
    }
    levelT += DT;
    if (planStep >= plan.length * CHUNK) search();
    const [dir, jump] = ACTIONS[plan[Math.floor(planStep / CHUNK)]];
    planStep++;
    k++;
    for (const f of foes) if (f.alive) moveFoe(f);
    const res = stepHero(me, dir, jump, k - 1);
    let mask = 0;
    foes.forEach((f, i) => { if (!f.alive) mask |= 1 << i; });
    const m = res === 'dead' ? 'dead' : foesHit(me, foes, mask, jump);
    // a hazard, a foe, a fall, or a level the bot cannot finish: on to the next one
    if (m === 'dead' || levelT > 45) {
      state = 'dead'; stateT = 0; me.vy = -420;
      hero.setTexture('pc-hit');
      return;
    }
    if (res !== 'dead' && res >= 0) {
      const img = springs[res].img;
      img.setTexture('sprung');
      scene.time.delayedCall(220, () => { if (img.active) img.setTexture('spring'); });
    }
    foes.forEach((f, i) => {
      if (f.alive && (m & (1 << i))) {
        f.alive = false;
        const img = foeImgs[i];
        img.setTexture(ENEMY_DEAD[f.kind]);
        sparks.explode(10, f.x, f.y - LIFT);
        scene.tweens.add({ targets: img, scaleY: SC * 0.5, alpha: 0, y: img.y + 14, duration: 450, delay: 150 });
      }
    });
    const pr = heroRect(me);
    for (const g of gems) {
      if (g.got || !hit(pr, g.r)) continue;
      g.got = true;
      sparks.explode(12, g.img.x, g.img.y);
      scene.tweens.killTweensOf(g.img);
      scene.tweens.add({ targets: g.img, scale: 0.8, alpha: 0, y: g.img.y - 40, duration: 260 });
      if (gems.every((x) => x.got) && flag) {
        flag.img.setTexture('flag-1');
        scene.tweens.add({ targets: flag.img, scale: SC * 1.2, duration: 160, yoyo: true });
      }
    }
    if (flag && gems.every((x) => x.got) && hit(pr, flag.r)) {
      state = 'won'; stateT = 0;
      hero.setTexture('pc-jump');
      sparks.explode(30, flag.img.x, flag.img.y - 40);
    }
  };
  const update = (_t: number, delta: number): void => {
    acc = Math.min(acc + delta / 1000, DT * 4);
    while (acc >= DT) {
      acc -= DT;
      tick();
    }
    hero.setPosition(me.x, me.b - FEET - LIFT);
    if (state === 'play') {
      if (!me.ground) hero.setTexture('pc-jump');
      else if (Math.abs(me.vx) > 20) {
        walkT += (delta / 1000) * Math.abs(me.vx) / RUN;
        hero.setTexture(Math.floor(walkT * 9) % 2 ? 'pc-walk1' : 'pc-walk2');
      } else hero.setTexture('pc-stand');
      if (me.vx > 5) hero.setFlipX(false); else if (me.vx < -5) hero.setFlipX(true);
    } else if (state === 'dead') hero.setAngle(hero.angle + 4);
    movers.forEach((m, i) => moverImgs[i].setX(moverX(m, k)));
    foes.forEach((f, i) => {
      if (!f.alive) return;
      const img = foeImgs[i];
      img.setPosition(f.x, f.y - LIFT);
      if (f.kind === 's' || f.kind === 'n') img.setTexture(Math.floor(f.t * 4) % 2 ? `${ENEMY_KEY[f.kind]}-move` : ENEMY_KEY[f.kind]).setFlipX(f.dir > 0);
      else if (f.kind === 'w') img.setAngle(img.angle - f.dir * 400 * (delta / 1000));
      else if (f.kind === 'f') img.setTexture(Math.floor(f.t * 14) % 2 ? 'e-fly' : 'e-fly-2').setFlipX(f.dir > 0);
      else img.setTexture(Math.floor(f.t * 14) % 2 ? 'e-bee' : 'e-bee-move');
    });
  };

  load();
  // it opens mid-level: a moment of play already behind it
  for (let i = 0; i < 70; i++) tick();
  update(0, 0);
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, update);
    clear();
  });
}
