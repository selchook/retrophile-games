import Phaser from 'phaser';
import { ensurePixel, rng } from '@core';
import {
  F, S, T, PX, GRAV, JUMP, JUMP2, CUT, HW, HH, HERO_SCALE, HERO_FEET, SLIME_HW, TOPS, type EnemyKind,
  addScenery, segmentPieces, coinSprite, enemySprite,
} from './view';

// The menu's live backdrop, an arcade cabinet's attract mode: a bot runs the player's character
// through the real generated run (the Play scene's sky, hills, ground and platform tiles, coins,
// gems, slimes, bees and spikes), with the Play scene's speed ramp, generation odds, jump, double
// jump, variable height, coyote time, jump buffer, stomps, bonks and falls. It starts 500 m in.
// The bot looks 1.3 s ahead: it tries a few press-and-hold patterns (wait, a short or long jump,
// a double jump) on a copy of the run and keeps the one that stays alive and gets the most coins
// and stomps. It never touches the score, the best, the platform or the sound; when the third
// life is lost the run quietly starts again. The whole run is lifted by LIFT px so it shows above
// the menu's how-to card instead of behind it (the Play scene's layout otherwise). It sits at
// depth -100 and below (under the menu theme's vignette at -50) and stops with the menu.

interface Seg { x: number; w: number; top: number; float: boolean; objs: Phaser.GameObjects.GameObject[] }
interface Coin { img: Phaser.GameObjects.Image; x: number; y: number; got: boolean }
interface Foe { kind: EnemyKind; img: Phaser.GameObjects.Sprite; x: number; y: number; vx: number; baseY: number; t: number; alive: boolean; minX: number; maxX: number }
interface Run { scroll: number; py: number; vy: number; grounded: boolean; jumps: number; coyote: number; buffer: number; holding: boolean }
type Plan = Array<[number, number]>;

const D = -100;
const LIFT = 170;
const START_M = 500, START_T = 45;
const HORIZON = 1.3, STEP = 1 / 50;
/** The bot's press-and-hold patterns: hold intervals [from, to] in seconds from now. */
const PLANS: Plan[] = [[]];
for (const at of [0, 0.1, 0.2, 0.35]) for (const len of [0.08, 0.2, 0.45]) PLANS.push([[at, at + len]]);
for (const first of [0.1, 0.3]) for (const second of [0.35, 0.5, 0.65]) PLANS.push([[0, first], [second, second + 0.3]]);
const heldAt = (p: Plan, t: number): boolean => p.some(([a, b]) => t >= a && t < b);

// ---------------------------------------------------------------- the runner's rules (PlayScene)

function jump(r: Run, double: boolean): void {
  r.vy = double ? JUMP2 : JUMP;
  r.jumps = double ? 2 : 1;
  r.grounded = false; r.coyote = 0; r.buffer = 0;
}
/** A press or a release of the button, as PlayScene.press / release. */
function setHeld(r: Run, held: boolean): boolean {
  if (held === r.holding) return false;
  if (held) {
    r.holding = true;
    if (r.grounded || r.coyote > 0) jump(r, false);
    else if (r.jumps < 2) jump(r, true);
    else r.buffer = 0.14;
    return true;
  }
  r.holding = false;
  if (r.vy < CUT) r.vy = CUT;
  return false;
}
/** One step of PlayScene.updateGame's vertical physics against the ground: 'bonk' into a higher block's face, 'fell' into a pit. */
function physics(r: Run, dt: number, speed: number, segs: Seg[]): { ev: 'bonk' | 'fell' | null; prevBottom: number; landed: boolean } {
  const dx = speed * dt, prevBottom = r.py + HH;
  r.scroll += dx;
  r.coyote = Math.max(0, r.coyote - dt);
  r.buffer = Math.max(0, r.buffer - dt);
  r.vy = Math.min(1500, r.vy + (r.vy < 0 && r.holding ? GRAV * 0.8 : GRAV) * dt);
  r.py += r.vy * dt;
  const wx = r.scroll + PX, was = r.grounded;
  let ev: 'bonk' | 'fell' | null = null, landed = false;
  r.grounded = false;
  for (const s of segs) {
    if (wx + HW <= s.x || wx - HW >= s.x + s.w) continue;
    const bottom = r.py + HH;
    if (r.vy >= 0 && prevBottom <= s.top + 2 && bottom >= s.top) {
      r.py = s.top - HH; r.vy = 0; r.grounded = true;
    } else if (!s.float && bottom > s.top + 14 && r.py - HH < 720 && wx + HW - dx <= s.x + 2) {
      ev = 'bonk';
      r.vy = -650; r.grounded = false; r.jumps = 1;
      r.py = s.top - HH - 4; r.vy = -500;
    }
  }
  if (r.grounded) {
    if (!was) { landed = true; if (r.buffer > 0) jump(r, false); }
    if (r.grounded) { r.jumps = 0; r.coyote = 0.09; }
  } else if (was && r.vy >= 0) r.coyote = 0.09;
  if (r.py > 800) ev = 'fell';
  return { ev, prevBottom, landed };
}
/** A foe's hit box centre and half size (PlayScene.updateGame). */
function foeBox(kind: EnemyKind, x: number, y: number): [number, number, number, number] {
  return [x, kind === 'bee' ? y : y - 18, kind === 'spike' ? 22 : 26, kind === 'spike' ? 14 : 20];
}
/** Moves a slime along its segment or a bee on its sine, by dt. */
function moveFoe(f: { kind: EnemyKind; x: number; y: number; vx: number; baseY: number; t: number; minX: number; maxX: number }, dt: number): void {
  f.t += dt;
  if (f.kind === 'slime') {
    f.x += f.vx * dt;
    if ((f.x < f.minX && f.vx < 0) || (f.x > f.maxX && f.vx > 0)) { f.x = Phaser.Math.Clamp(f.x, f.minX, f.maxX); f.vx = -f.vx; }
  } else if (f.kind === 'bee') f.y = f.baseY + Math.sin(f.t * 3) * 40;
}

export function attractRun(scene: Phaser.Scene): void {
  const { width } = scene.scale;
  const sc = addScenery(scene, -LIFT);
  sc.sky.setDepth(D - 90); sc.clouds.setDepth(D - 89); sc.bgFar.setDepth(D - 88); sc.bgNear.setDepth(D - 87); sc.pit.setDepth(D - 86);
  scene.add.rectangle(0, 560 - LIFT + 160, width, LIFT, 0x0b1206).setOrigin(0).setDepth(D - 86);
  // the world scrolls under the runner: four layers whose x follows the run
  const deco = scene.add.container(0, -LIFT).setDepth(D - 61);
  const ground = scene.add.container(0, -LIFT).setDepth(D - 60);
  const items = scene.add.container(0, -LIFT).setDepth(D - 52);
  const foesL = scene.add.container(0, -LIFT).setDepth(D - 51);
  const layers = [deco, ground, items, foesL];
  const shadow = scene.add.image(PX, 0, 'pr-shadow').setScale(3).setDepth(D - 41).setAlpha(0.35);
  const hero = scene.add.sprite(PX, 0, 'pc-walk1').setScale(HERO_SCALE).setDepth(D - 40);
  const dust = scene.add.particles(0, 0, ensurePixel(scene), {
    speed: { min: 30, max: 160 }, angle: { min: 0, max: 360 }, scale: { start: 2.2, end: 0 }, lifespan: { min: 250, max: 600 }, emitting: false,
  }).setDepth(D - 39);
  const puff = (wx: number, y: number, tint: number[], n: number): void => {
    dust.setParticleTint(tint[Math.floor(Math.random() * tint.length)]);
    dust.explode(n, wx - run.scroll, y - LIFT);
  };

  let segs: Seg[] = [], coins: Coin[] = [], foes: Foe[] = [];
  let run: Run = { scroll: 0, py: 0, vy: 0, grounded: true, jumps: 0, coyote: 0, buffer: 0, holding: false };
  let speed = 0, elapsed = START_T, meters = START_M, genX = 0, lastTop = TOPS[0];
  let lives = 3, invuln = 0, dead = false, deadT = 0, animT = 0, dustT = 0, think = 0;
  let plan: Plan = [], planT = 0;

  // ---------------------------------------------------------------- the Play scene's generation

  const addSeg = (x: number, tiles: number, top: number, float: boolean): Seg => {
    const p = segmentPieces(scene, x, tiles, top, float, 720 + LIFT);
    ground.add(p.tiles);
    deco.add(p.deco);
    const s: Seg = { x, w: tiles * T, top, float, objs: [...p.tiles, ...p.deco] };
    segs.push(s);
    return s;
  };
  const addCoin = (x: number, y: number, gem = false): void => {
    const img = coinSprite(scene, x, y, gem);
    items.add(img);
    coins.push({ img, x, y, got: false });
  };
  const addFoe = (kind: EnemyKind, x: number, y: number, seg?: Seg): void => {
    const img = enemySprite(scene, kind, x, y);
    foesL.add(img);
    foes.push({ kind, img, x, y, vx: kind === 'slime' ? -rng.int(40, 90) : 0, baseY: y, t: rng.int(0, 100) / 10, alive: true,
      minX: seg ? seg.x + SLIME_HW : x, maxX: seg ? seg.x + seg.w - SLIME_HW : x });
  };
  const generate = (): void => {
    const d = Phaser.Math.Clamp(meters / 2500, 0, 1);
    const reach = speed * ((2 * -JUMP) / GRAV);
    const maxGap = Math.max(2, Math.min(7, Math.floor((reach * 0.85) / T)));
    const gap = rng.int(2, Math.max(2, Math.min(maxGap, 2 + Math.floor(d * 4))));
    let top = lastTop;
    if (rng.chance(0.45)) top = rng.pick(TOPS.filter((tp) => Math.abs(tp - lastTop) <= T));
    const gapStart = genX;
    if (rng.chance(0.6)) {
      const n = gap + 1, gemAt = rng.chance(0.18) ? Math.floor(n / 2) : -1;
      for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n;
        addCoin(gapStart + k * gap * T, Math.min(lastTop, top) - 70 - Math.sin(k * Math.PI) * 120, i === gemAt);
      }
    }
    if (d > 0.3 && rng.chance(0.25)) {
      const extra = rng.int(3, 4), pw = 3;
      const px = genX + (gap + 0.5) * T, ptop = Math.min(lastTop, top) - T * 2;
      addSeg(px, pw, ptop, true);
      for (let i = 0; i < pw; i++) addCoin(px + (i + 0.5) * T, ptop - 40);
      if (rng.chance(0.4)) addFoe('bee', px + pw * T * 0.5, ptop - 170);
      genX += (gap + pw + extra) * T;
    } else genX += gap * T;
    const len = rng.int(Math.max(5, 9 - Math.floor(d * 4)), 14 - Math.floor(d * 4));
    const seg = addSeg(genX, len, top, false);
    lastTop = top;
    const slots = len - 3;
    if (slots > 1) {
      const roll = rng.int(0, 99);
      const at = seg.x + rng.int(2, slots) * T + T / 2;
      if (roll < 30 + d * 25) addFoe('slime', at, top, seg);
      else if (roll < 50 + d * 30) {
        const n = d > 0.5 && rng.chance(0.5) ? 2 : 1;
        for (let i = 0; i < n; i++) addFoe('spike', at + i * T, top);
      } else if (roll < 65 + d * 20) addFoe('bee', at, top - rng.int(90, 160));
      if (rng.chance(0.5)) {
        const ny = rng.chance(0.5) ? top - 40 : top - 150;
        for (let i = 0; i < Math.min(5, len - 2); i++) addCoin(seg.x + T + i * T * 0.75 + T / 2, ny);
      }
      if (d > 0.4 && rng.chance(0.3) && len > 8) addFoe('slime', seg.x + (len - 2) * T, top, seg);
    }
    genX += len * T;
  };

  // ---------------------------------------------------------------- the bot

  /** How a hold pattern fares over the next 1.3 s on a copy of the run. */
  const rate = (p: Plan, near: { segs: Seg[]; foes: Foe[]; coins: Coin[] }): number => {
    const r: Run = { ...run };
    const fs = near.foes.map((f) => ({ ...f }));
    const taken = new Set<Coin>();
    let score = 0;
    for (let t = 0; t < HORIZON; t += STEP) {
      if (setHeld(r, heldAt(p, t))) score -= 0.4;
      const { ev, prevBottom } = physics(r, STEP, speed, near.segs);
      if (ev) return -1000 + t * 10;
      const wx = r.scroll + PX;
      for (const f of fs) {
        if (!f.alive) continue;
        moveFoe(f, STEP);
        const [ex, ey, hw, hh] = foeBox(f.kind, f.x, f.y);
        // a few px of margin round the foes: the bot keeps clear of near misses
        if (Math.abs(ex - wx) < hw + HW + 2 && Math.abs(ey - r.py) < hh + HH + 2) {
          if (f.kind !== 'spike' && r.vy > 0 && prevBottom <= ey + 6) { f.alive = false; r.vy = r.holding ? -900 : -650; r.jumps = 1; score += 4; }
          else return -1000 + t * 10;
        }
      }
      for (const c of near.coins) if (!taken.has(c) && Math.abs(c.x - wx) < 34 && Math.abs(c.y - r.py) < 46) { taken.add(c); score += 3; }
    }
    return score;
  };
  const decide = (): void => {
    const lo = run.scroll + PX - 120, hi = run.scroll + PX + speed * HORIZON + 160;
    const near = {
      segs: segs.filter((s) => s.x + s.w > lo && s.x < hi),
      foes: foes.filter((f) => f.alive && f.x > lo - 200 && f.x < hi + 200),
      coins: coins.filter((c) => !c.got && c.x > lo && c.x < hi),
    };
    let best = -Infinity;
    for (const p of PLANS) {
      const v = rate(p, near);
      if (v > best) { best = v; plan = p; }
    }
    planT = 0;
  };

  // ---------------------------------------------------------------- hurt, falls and restarts

  const killFoe = (f: Foe, stomped: boolean): void => {
    f.alive = false;
    if (f.kind === 'slime') f.img.setFrame(F.slimeFlat);
    else if (f.kind === 'bee') f.img.setFrame(F.beeDead);
    puff(f.x, f.img.y - 20, f.kind === 'bee' ? [0xffd23f, 0x333333] : [0xff8ad8, 0xffffff], 12);
    scene.tweens.add({ targets: f.img, alpha: 0, y: f.img.y + (stomped ? 10 : 0), scaleY: stomped ? 1.2 : S, duration: 350, onComplete: () => f.img.destroy() });
  };
  const respawn = (): void => {
    const wx = run.scroll + PX;
    const seg = segs.find((s) => !s.float && s.x > wx - 10);
    if (!seg) return;
    run.scroll = seg.x + T * 1.5 - PX;
    for (const f of foes) if (f.alive && Math.abs(f.x - (run.scroll + PX)) < T * 4) killFoe(f, false);
    run.py = seg.top - 260; run.vy = 0; run.grounded = false; run.jumps = 1;
  };
  const hurt = (fell: boolean): void => {
    if (dead || (!fell && invuln > 0)) return;
    lives--;
    invuln = 1.6;
    if (lives <= 0) {
      dead = true; deadT = 0; run.vy = -900;
      hero.setTexture('pc-hit').setFlipY(true);
      puff(run.scroll + PX, run.py, [0xec3013, 0xffd23f], 24);
      return;
    }
    if (fell) respawn();
    else { run.vy = -650; run.grounded = false; run.jumps = 1; }
  };
  const clearAll = (): void => {
    for (const s of segs) s.objs.forEach((o) => o.destroy());
    for (const c of coins) { scene.tweens.killTweensOf(c.img); c.img.destroy(); }
    for (const f of foes) { scene.tweens.killTweensOf(f.img); f.img.destroy(); }
    segs = []; coins = []; foes = [];
  };
  /** A fresh run 500 m in: a short runway, the ground ahead already generated. */
  const reset = (): void => {
    clearAll();
    run = { scroll: 0, py: TOPS[0] - HH, vy: 0, grounded: true, jumps: 0, coyote: 0, buffer: 0, holding: false };
    elapsed = START_T; meters = START_M; lastTop = TOPS[0];
    speed = 380 + 560 * (1 - Math.exp(-elapsed / 75));
    lives = 3; invuln = 0; dead = false; plan = []; think = 0;
    hero.setTexture('pc-walk1').setFlipY(false).setAngle(0).setAlpha(1);
    addSeg(0, 9, TOPS[0], false);
    genX = 9 * T;
    while (genX < width * 2) generate();
  };

  // ---------------------------------------------------------------- the frame

  /** One step of the run: the bot's button, the physics, coins, foes, stomps and hurts. */
  const tick = (h: number): void => {
    planT += h;
    setHeld(run, heldAt(plan, planT));
    const { ev, prevBottom, landed } = physics(run, h, speed, segs);
    meters += (speed * h) / T;
    invuln = Math.max(0, invuln - h);
    if (ev === 'bonk') { hurt(false); if (!dead) run.vy = -500; }
    else if (ev === 'fell') hurt(true);
    if (dead) return;
    const wx = run.scroll + PX;
    if (landed) {
      puff(wx - 12, run.py + HH, [0xe6d3a3], 6);
      hero.setScale(HERO_SCALE * 1.2, HERO_SCALE * 0.8);
      scene.tweens.add({ targets: hero, scaleX: HERO_SCALE, scaleY: HERO_SCALE, duration: 180, ease: 'Back.easeOut' });
    }
    for (const c of coins) {
      if (c.got || Math.abs(c.x - wx) >= 34 || Math.abs(c.y - run.py) >= 46) continue;
      c.got = true;
      puff(c.x, c.y, [0xffd23f, 0xffffff], 6);
      const img = c.img;
      scene.tweens.killTweensOf(img);
      scene.tweens.add({ targets: img, y: img.y - 50, alpha: 0, duration: 250, onComplete: () => img.destroy() });
    }
    for (const f of foes) {
      if (!f.alive) continue;
      moveFoe(f, h);
      const [ex, ey, hw, hh] = foeBox(f.kind, f.x, f.y);
      if (Math.abs(ex - wx) < hw + HW - 6 && Math.abs(ey - run.py) < hh + HH - 6) {
        if (f.kind !== 'spike' && run.vy > 0 && prevBottom <= ey + 6) {
          killFoe(f, true);
          run.vy = run.holding ? -900 : -650;
          run.jumps = 1;
        } else hurt(false);
      }
    }
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    if (dt <= 0) return;
    animT += dt;
    if (dead) {
      deadT += dt;
      run.vy += GRAV * dt;
      run.py += run.vy * dt;
      hero.setPosition(PX, run.py - LIFT).setAngle(hero.angle + 360 * dt);
      shadow.setVisible(false);
      if (deadT > 1.6) reset();
      return;
    }
    elapsed += dt;
    speed = 380 + 560 * (1 - Math.exp(-elapsed / 75));
    think -= dt;
    if (think <= 0) { think = 0.05; decide(); }
    // the run in steps no longer than the bot's own, so its plans play out as it saw them
    const n = Math.ceil(dt / STEP);
    for (let i = 0; i < n && !dead; i++) tick(dt / n);
    if (dead) return;
    const wx = run.scroll + PX;
    if (run.grounded) hero.setTexture(Math.floor(animT * (speed / 380) * 9) % 2 ? 'pc-walk2' : 'pc-walk1');
    else hero.setTexture(invuln > 1.2 ? 'pc-hit' : 'pc-jump');
    hero.setPosition(PX, run.py + HH - HERO_FEET - LIFT);
    hero.setAlpha(invuln > 0 ? (Math.floor(invuln * 14) % 2 ? 0.35 : 1) : 1);
    for (const l of layers) l.x = -run.scroll;
    sc.bgFar.tilePositionX = run.scroll * 0.05;
    sc.bgNear.tilePositionX = run.scroll * 0.12;
    sc.clouds.tilePositionX += dt * 2 + speed * dt * 0.004;
    const under = segs.find((sg) => wx >= sg.x && wx <= sg.x + sg.w && sg.top >= run.py + HH - 2);
    if (under) {
      const h = under.top - (run.py + HH);
      shadow.setVisible(true).setPosition(PX, under.top + 2 - LIFT).setScale(3 * Math.max(0.4, 1 - h / 400), 3).setAlpha(0.35 * Math.max(0.2, 1 - h / 400));
    } else shadow.setVisible(false);
    dustT -= dt;
    if (run.grounded && dustT <= 0) { dustT = 0.11; puff(wx - 14, run.py + HH - 2, [0xe6d3a3, 0xc9b27a], 2); }
    for (const f of foes) {
      if (!f.alive) continue;
      if (f.kind === 'slime') f.img.setFlipX(f.vx > 0).setFrame(F.slime[Math.floor(f.t * 5) % 2]);
      else if (f.kind === 'bee') f.img.setFrame(F.bee[Math.floor(f.t * 12) % 2]);
      f.img.setPosition(f.x, f.kind === 'bee' ? f.y + 30 : f.y + 3);
    }

    while (genX < run.scroll + width * 2) generate();
    const left = run.scroll - 200;
    segs = segs.filter((s) => { if (s.x + s.w > left) return true; s.objs.forEach((o) => o.destroy()); return false; });
    coins = coins.filter((c) => { if (c.x > left && !c.got) return true; if (!c.got) { scene.tweens.killTweensOf(c.img); c.img.destroy(); } return false; });
    foes = foes.filter((f) => { if (f.x > left && f.alive) return true; if (f.alive) f.img.destroy(); return false; });
  };

  reset();
  // it opens mid-run: a moment of running already behind it
  for (let i = 0; i < 30; i++) update(0, 1000 / 60);
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, update);
    for (const c of coins) scene.tweens.killTweensOf(c.img);
    for (const f of foes) scene.tweens.killTweensOf(f.img);
  });
}
