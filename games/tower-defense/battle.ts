// The battlefield as it plays: the map and its road, the enemies, their stats and the waves they
// come in, the towers, how they aim and fire, the shots and what they hit, and the effects of it
// all. Shared by the Play scene (which keeps the gold, the lives, the wave clock, the sidebar and
// the sounds) and the menu's attract mode (demo.ts), so the backdrop is the real battle. Whatever
// is scored or heard goes through the host: the Play scene's rewards and sounds, or nothing.
import Phaser from 'phaser';
import { rng } from '@core';
import { makeField } from './art';

export const CELL = 80, COLS = 13, ROWS = 8, TOP = 80, FIELD_W = COLS * CELL; // 1040 x 640 field
export const PATH: [number, number][] = [[-1, 1], [3, 1], [3, 6], [6, 6], [6, 1], [9, 1], [9, 6], [12, 6], [12, 8.7]];
export const WAVES = 15;
const ADD = Phaser.BlendModes.ADD;

export type Kind = 'soldier' | 'runner' | 'heavy' | 'tank' | 'tank2' | 'plane' | 'boss';
export const ENEMY: Record<Kind, { tex: string; top?: string; hp: number; speed: number; gold: number; lives: number; air?: boolean; scale?: number }> = {
  soldier: { tex: 'td-e0', hp: 30, speed: 62, gold: 5, lives: 1 },
  runner: { tex: 'td-e1', hp: 20, speed: 108, gold: 5, lives: 1 },
  heavy: { tex: 'td-e2', hp: 70, speed: 48, gold: 8, lives: 1 },
  tank: { tex: 'td-tank', top: 'td-tank-t', hp: 200, speed: 40, gold: 16, lives: 2 },
  tank2: { tex: 'td-tank2', top: 'td-tank2-t', hp: 360, speed: 34, gold: 24, lives: 3 },
  plane: { tex: 'td-plane', hp: 75, speed: 92, gold: 12, lives: 1, air: true },
  boss: { tex: 'td-tank2', top: 'td-tank2-t', hp: 1300, speed: 24, gold: 150, lives: 10, scale: 1.6 }, // ~21,600 at wave 15 (bot-tested)
};

export interface TDef { name: string; base: string; head: string; cost: number; dmg: number; rate: number; range: number; air: boolean; splash: number; shot: string; speed: number; homing: boolean; sfx: string }
export const TOWERS: TDef[] = [
  { name: 'tGun', base: 'td-b0', head: 'td-h0', cost: 50, dmg: 9, rate: 0.3, range: 170, air: true, splash: 0, shot: 'td-bullet', speed: 950, homing: true, sfx: 'gun' },
  { name: 'tCannon', base: 'td-b1', head: 'td-h1', cost: 80, dmg: 32, rate: 1.15, range: 165, air: false, splash: 80, shot: 'td-shell', speed: 640, homing: false, sfx: 'cannon' },
  { name: 'tMissile', base: 'td-b2', head: 'td-h2', cost: 125, dmg: 60, rate: 1.6, range: 280, air: true, splash: 45, shot: 'td-rocket', speed: 480, homing: true, sfx: 'missile' },
];

export interface Enemy { kind: Kind; spr: Phaser.GameObjects.Image; top?: Phaser.GameObjects.Image; shadow?: Phaser.GameObjects.Image; shade?: Phaser.GameObjects.Image; hp: number; max: number; speed: number; wp: number; dist: number; air: boolean; alive: boolean; vy: number }
export interface Tower { def: TDef; lv: number; c: number; r: number; x: number; y: number; base: Phaser.GameObjects.Image; head: Phaser.GameObjects.Image; shade: Phaser.GameObjects.Image; cd: number; spent: number }
export interface Shot { spr: Phaser.GameObjects.Image; tw: Tower; target: Enemy; tx: number; ty: number; dmg: number; trail: number }
export interface Tune { gold: number; lives: number; hp: number; speed: number; ramp: number }

/** What the battle reports: sounds, particle bursts, shakes, an enemy reaching the base or killed. */
export interface BattleHost {
  /** A sound at x (`throttled`: at most one of a kind every 70 ms). */
  sfx(key: string, volume: number, x: number, throttled: boolean): void;
  burst(x: number, y: number, tint: number | number[], count: number, speed: number): void;
  shake(intensity: number, ms: number): void;
  /** An enemy reached the end of the road (or crossed the field, a plane). */
  leak(e: Enemy): void;
  /** An enemy was destroyed at (x, y), after its wreck and sound. */
  killed(e: Enemy, x: number, y: number): void;
  /** An enemy joined the field. */
  spawned(e: Enemy): void;
}

/** The range of a tower at its level. */
export const rangeOf = (tw: Tower): number => tw.def.range * (1 + 0.12 * (tw.lv - 1));
/** The gold an upgrade costs (0: at the top level). */
export const upCost = (tw: Tower): number => (tw.lv >= 3 ? 0 : Math.round(tw.def.cost * (tw.lv === 1 ? 0.8 : 1.3)));

export class Battle {
  grid: number[][] = [];          // 0 grass, 1 path, 2 decor, 3 tower
  pts: Phaser.Math.Vector2[] = [];
  enemies: Enemy[] = [];
  towers: Tower[] = [];
  shots: Shot[] = [];
  gate!: Phaser.GameObjects.Image;

  /** `depth` is added to every depth (the menu puts the battle under its vignette). */
  constructor(private scene: Phaser.Scene, private host: BattleHost, public tune: Tune, private depth = 0) {}

  private z(n: number): number {
    return this.depth + n;
  }

  // ---------- map ----------
  buildMap(): void {
    const scene = this.scene;
    this.grid = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    this.pts = PATH.map(([c, r]) => new Phaser.Math.Vector2(c * CELL + CELL / 2, TOP + r * CELL + CELL / 2));
    for (let i = 0; i < PATH.length - 1; i++) {
      let [c, r] = PATH[i];
      const [c2, r2] = PATH[i + 1];
      while (c !== c2 || Math.floor(r) !== Math.floor(r2)) {
        if (c >= 0 && c < COLS && r >= 0 && r < ROWS) this.grid[Math.floor(r)][c] = 1;
        if (c !== c2) c += Math.sign(c2 - c); else r += Math.sign(r2 - r);
        if (r >= ROWS) break;
      }
      if (c >= 0 && c < COLS && r >= 0 && r < ROWS) this.grid[Math.floor(r)][c] = 1;
    }
    makeField(scene, 'td-field', COLS, ROWS, CELL, this.pts.map((p) => ({ x: p.x, y: p.y - TOP })), (c, r) => this.grid[r][c] === 1);
    scene.add.image(0, TOP, 'td-field').setOrigin(0).setDepth(this.z(0));
    // a few decorations block building and add life to the map
    const spots: [number, number, string][] = [[0, 0, 'td-bush'], [12, 0, 'td-rock2'], [0, 7, 'td-bush'], [5, 3, 'td-rock'], [7, 7, 'td-bush2'], [11, 2, 'td-bush'], [1, 4, 'td-rock2']];
    for (const [c, r, key] of spots) {
      if (this.grid[r][c] !== 0) continue;
      this.grid[r][c] = 2;
      const x = c * CELL + CELL / 2, y = TOP + r * CELL + CELL / 2;
      scene.add.image(x + 4, y + 18, 'td-shade').setDepth(this.z(5)).setScale(1.2, 1);
      scene.add.image(x, y, key).setScale(1.1).setDepth(this.z(6)).setTint(key.startsWith('td-bush') ? 0xb8dcb8 : 0xffffff).setAngle(rng.int(-20, 20)).setFlipX(rng.chance(0.5));
    }
    // the barrier guarding the base where the road leaves the map
    this.gate = scene.add.image(12 * CELL + CELL / 2, TOP + ROWS * CELL - 18, 'td-gate').setDepth(this.z(7));
  }

  // ---------- towers ----------
  /** Builds a tower of type `d` on cell (c, r): it drops in with a bounce and a puff of dust. */
  placeTower(c: number, r: number, d: TDef): Tower {
    const scene = this.scene;
    const cx = c * CELL + CELL / 2, cy = TOP + r * CELL + CELL / 2;
    this.grid[r][c] = 3;
    const shade = scene.add.image(cx + 3, cy + 16, 'td-shade').setDepth(this.z(19)).setScale(1.25, 1.1);
    const base = scene.add.image(cx, cy - 60, d.base).setDepth(this.z(20)).setScale(0.6);
    const head = scene.add.image(cx, cy - 60, d.head).setDepth(this.z(30)).setScale(0.6).setAngle(-90);
    scene.tweens.add({ targets: [base, head], y: cy, scale: 1, duration: 260, ease: 'Bounce.easeOut' });
    const tw: Tower = { def: d, lv: 1, c, r, x: cx, y: cy, base, head, shade, cd: 0.2, spent: d.cost };
    this.towers.push(tw);
    scene.time.delayedCall(120, () => this.ring(cx, cy + 10, 0xd9c7a0, 0.9, 260));
    this.host.burst(cx, cy + 10, [0xbfc7cc, 0x8a6a3a, 0x6b4a2a], 16, 170);
    return tw;
  }

  /** Raises a tower one level (paid by the caller): a new tint, a pop, a glow and a ring. */
  raise(tw: Tower, cost: number): void {
    tw.spent += cost; tw.lv++;
    if (tw.def.name === 'tMissile' && tw.lv === 3) tw.head.setTexture('td-h2b');
    const tint = tw.lv === 2 ? 0xc8f0ff : 0xffe39a;
    tw.base.setTint(tint);
    this.scene.tweens.add({ targets: [tw.base, tw.head], scale: { from: 1.35, to: 1 + (tw.lv - 1) * 0.06 }, duration: 300, ease: 'Back.easeOut' });
    this.host.burst(tw.x, tw.y, [0xffd23f, 0x3ee6ff, 0xffffff], 24, 240);
    this.glow(tw.x, tw.y, tw.lv === 2 ? 0x7fd8ff : 0xffd23f, 1.6, 380);
    this.ring(tw.x, tw.y, tw.lv === 2 ? 0x7fd8ff : 0xffd23f, 1.3, 420);
  }

  /** Takes a tower off the map, with its shots in flight. */
  removeTower(tw: Tower): void {
    this.grid[tw.r][tw.c] = 0;
    this.scene.tweens.killTweensOf([tw.base, tw.head]);
    tw.base.destroy(); tw.head.destroy(); tw.shade.destroy();
    this.towers = this.towers.filter((o) => o !== tw);
    this.shots = this.shots.filter((s) => { if (s.tw === tw) s.spr.destroy(); return s.tw !== tw; });
  }

  // ---------- waves ----------
  /** The enemies of wave `w`, in order, each with the gap before the next. */
  buildWave(w: number): { kind: Kind; gap: number }[] {
    const list: { kind: Kind; gap: number }[] = [];
    const gap = Math.max(0.42, 0.85 - w * 0.03);
    const n = 6 + w * 2;
    for (let i = 0; i < n; i++) {
      const kind: Kind = w >= 6 && i % 5 === 4 ? 'heavy' : w >= 3 && i % 3 === 2 ? 'runner' : 'soldier';
      list.push({ kind, gap });
    }
    if (w >= 3) for (let i = 0; i < Math.min(8, Math.floor((w - 1) / 2)); i++) {
      list.splice(rng.int(Math.floor(list.length / 3), list.length), 0, { kind: w >= 9 && i % 2 ? 'tank2' : 'tank', gap: gap * 1.6 });
    }
    if (w >= 5) for (let i = 0; i < Math.floor(w / 2.5); i++) list.splice(rng.int(0, list.length), 0, { kind: 'plane', gap: 0.2 });
    if (w === 10) list.push({ kind: 'tank2', gap: 2 }, { kind: 'tank2', gap: 1.4 });
    if (w === WAVES) list.push({ kind: 'boss', gap: 2.5 });
    return list;
  }

  /** An enemy of `kind` enters at the road's start (a plane at the left edge), as tough as wave `wave` makes it. */
  spawn(kind: Kind, wave: number): Enemy {
    const scene = this.scene;
    const d = ENEMY[kind];
    const w = 1 + (wave - 1) * this.tune.ramp;   // equals the wave number in Normal
    const hpMul = (1 + (w - 1) * 0.4 + Math.max(0, w - 5) ** 2 * 0.1) * this.tune.hp;
    const air = !!d.air;
    const p0 = this.pts[0];
    const x = air ? -60 : p0.x, y = air ? rng.int(TOP + 60, TOP + ROWS * CELL - 60) : p0.y;
    const scale = d.scale ?? 1;
    const spr = scene.add.image(x, y, d.tex).setDepth(this.z(air ? 55 : 35)).setScale(scale * (air ? 1.1 : kind.startsWith('tank') || kind === 'boss' ? 1 : 1.25));
    const e: Enemy = { kind, spr, hp: d.hp * hpMul, max: d.hp * hpMul, speed: d.speed * (1 + w * 0.01) * this.tune.speed, wp: 1, dist: 0, air, alive: true, vy: air ? rng.int(-30, 30) : 0 };
    if (d.top) e.top = scene.add.image(x, y, d.top).setDepth(this.z(36)).setScale(scale);
    if (kind === 'boss') { spr.setTint(0xff7070); e.top!.setTint(0xff7070); }
    if (air) e.shadow = scene.add.image(x + 18, y + 26, 'td-shadow').setDepth(this.z(34)).setAlpha(0.3).setScale(0.9);
    else e.shade = scene.add.image(x, y + 6, 'td-shade').setDepth(this.z(33)).setScale(kind === 'boss' ? 1.7 : kind.startsWith('tank') ? 1.05 : 0.55).setAlpha(0.8);
    this.enemies.push(e);
    this.host.spawned(e);
    return e;
  }

  // ---------- each frame ----------
  /** Moves the enemies, aims and fires the towers, and flies the shots. */
  update(dt: number): void {
    this.moveEnemies(dt);
    this.fireTowers(dt);
    this.moveShots(dt);
  }

  private moveEnemies(dt: number): void {
    for (const e of this.enemies) {
      if (e.air) {
        e.spr.x += e.speed * dt; e.spr.y = Phaser.Math.Clamp(e.spr.y + e.vy * dt, TOP + 40, TOP + ROWS * CELL - 40);
        e.dist = e.spr.x * 0.8;
        e.spr.rotation = Math.atan2(e.vy, e.speed);
        e.shadow!.setPosition(e.spr.x + 18, e.spr.y + 26).setRotation(e.spr.rotation);
        if (e.spr.x > FIELD_W - 20) this.host.leak(e);
        continue;
      }
      let step = e.speed * dt;
      while (step > 0 && e.alive) {
        const tgt = this.pts[e.wp];
        if (!tgt) { this.host.leak(e); break; }
        const dx = tgt.x - e.spr.x, dy = tgt.y - e.spr.y, len = Math.hypot(dx, dy);
        if (len <= step) { e.spr.setPosition(tgt.x, tgt.y); step -= len; e.dist += len; e.wp++; }
        else {
          e.spr.x += (dx / len) * step; e.spr.y += (dy / len) * step; e.dist += step; step = 0;
          const want = Math.atan2(dy, dx);
          e.spr.rotation = Phaser.Math.Angle.RotateTo(e.spr.rotation, want, 8 * dt);
        }
      }
      e.top?.setPosition(e.spr.x, e.spr.y).setRotation(e.spr.rotation);
      e.shade?.setPosition(e.spr.x + 2, e.spr.y + 8);
    }
    this.enemies = this.enemies.filter((e) => e.alive);
  }

  removeEnemy(e: Enemy): void {
    e.alive = false;
    e.spr.destroy(); e.top?.destroy(); e.shadow?.destroy(); e.shade?.destroy();
  }

  private fireTowers(dt: number): void {
    const scene = this.scene;
    for (const tw of this.towers) {
      tw.cd -= dt;
      const range = rangeOf(tw);
      let best: Enemy | null = null;
      for (const e of this.enemies) {
        if (e.air && !tw.def.air) continue;
        if (Phaser.Math.Distance.Between(tw.x, tw.y, e.spr.x, e.spr.y) > range) continue;
        if (!best || e.dist > best.dist) best = e;
      }
      if (!best) { tw.head.rotation += Math.sin(scene.time.now / 900 + tw.c * 1.7 + tw.r) * 0.5 * dt; continue; }
      const ang = Phaser.Math.Angle.Between(tw.x, tw.y, best.spr.x, best.spr.y) + Math.PI / 2;
      tw.head.rotation = Phaser.Math.Angle.RotateTo(tw.head.rotation, ang, 10 * dt);
      if (tw.cd > 0) continue;
      tw.cd = tw.def.rate * (1 - 0.12 * (tw.lv - 1));
      const dmg = tw.def.dmg * (1 + 0.6 * (tw.lv - 1));
      const mx = tw.x + Math.sin(tw.head.rotation) * 30, my = tw.y - Math.cos(tw.head.rotation) * 30;
      const spr = scene.add.image(mx, my, tw.def.shot).setDepth(this.z(50)).setScale(tw.def.name === 'tMissile' ? 0.8 : 1);
      this.shots.push({ spr, tw, target: best, tx: best.spr.x, ty: best.spr.y, dmg, trail: 0 });
      const gun = tw.def.name === 'tGun';
      const fl = scene.add.image(mx, my, 'td-flash').setDepth(this.z(51)).setBlendMode(ADD).setRotation(tw.head.rotation).setScale(gun ? 0.5 : 0.85);
      scene.tweens.add({ targets: fl, alpha: 0, scale: fl.scale * 1.5, duration: gun ? 70 : 120, onComplete: () => fl.destroy() });
      if (!gun) this.puff(mx, my, 0.5, 0.35);
      // recoil: the head kicks back and settles
      const kick = gun ? 3 : 7;
      tw.head.setPosition(tw.x - Math.sin(tw.head.rotation) * kick, tw.y + Math.cos(tw.head.rotation) * kick);
      scene.tweens.add({ targets: tw.head, x: tw.x, y: tw.y, duration: gun ? 90 : 180, ease: 'Quad.easeOut' });
      this.host.sfx(tw.def.sfx, tw.def.name === 'tGun' ? 0.16 : 0.3, tw.x, true);
    }
  }

  private moveShots(dt: number): void {
    for (const s of this.shots) {
      if (s.tw.def.homing && s.target.alive) { s.tx = s.target.spr.x; s.ty = s.target.spr.y; }
      const dx = s.tx - s.spr.x, dy = s.ty - s.spr.y, len = Math.hypot(dx, dy), step = s.tw.def.speed * dt;
      s.spr.rotation = Math.atan2(dy, dx) + Math.PI / 2;
      if (s.tw.def.name === 'tMissile') {
        s.trail -= dt;
        if (s.trail <= 0) { s.trail = 0.03; this.puff(s.spr.x, s.spr.y, 0.28, 0.5, 380); }
      }
      if (len > step + 6) { s.spr.x += (dx / len) * step; s.spr.y += (dy / len) * step; continue; }
      this.impact(s);
      s.spr.destroy();
      s.spr.setData('done', true);
    }
    this.shots = this.shots.filter((s) => !s.spr.getData('done'));
  }

  private impact(s: Shot): void {
    const scene = this.scene;
    const d = s.tw.def;
    if (d.splash > 0) {
      const r = d.splash * (1 + 0.1 * (s.tw.lv - 1));
      for (const e of this.enemies) {
        if (e.air && !d.air) continue;
        const dist = Phaser.Math.Distance.Between(s.tx, s.ty, e.spr.x, e.spr.y);
        if (dist <= r) this.damage(e, dist < 20 || e === s.target ? s.dmg : s.dmg * 0.6);
      }
      const blast = scene.add.image(s.tx, s.ty, 'td-blast').setDepth(this.z(45)).setScale(0.4).setTint(0x605040);
      scene.tweens.add({ targets: blast, scale: r / 34, alpha: 0, duration: 520, onComplete: () => blast.destroy() });
      this.glow(s.tx, s.ty, 0xff9a30, r / 40, 260);
      this.ring(s.tx, s.ty, 0xffe0a0, r / 56, 300);
      for (let i = 0; i < 2; i++) this.puff(s.tx + rng.int(-14, 14), s.ty + rng.int(-14, 14), 0.6, 0.45, 700);
      const scorch = scene.add.image(s.tx, s.ty, 'td-scorch').setDepth(this.z(8)).setAlpha(0.45).setScale(0.6);
      scene.tweens.add({ targets: scorch, alpha: 0, delay: 1200, duration: 800, onComplete: () => scorch.destroy() });
      this.host.burst(s.tx, s.ty, [0xffd23f, 0xff8a3d, 0x555555], 12, 200);
      this.host.sfx(rng.pick(['boom1', 'boom2', 'boom3']), 0.35, s.tx, true);
      if (d.name === 'tMissile') this.host.shake(0.004, 90);
    } else if (s.target.alive) {
      this.damage(s.target, s.dmg);
      this.host.burst(s.tx, s.ty, 0xffd23f, 3, 90);
      this.glow(s.tx, s.ty, 0xffd23f, 0.28, 90);
    }
  }

  /** Hurts an enemy; at 0 hp it is destroyed with its wreck and sound, then reported to the host. */
  damage(e: Enemy, dmg: number): void {
    const scene = this.scene;
    if (!e.alive) return;
    e.hp -= dmg;
    e.spr.setTintFill(0xffffff);
    scene.time.delayedCall(50, () => { if (e.alive) { if (e.kind === 'boss') e.spr.setTint(0xff7070); else e.spr.clearTint(); } });
    if (e.hp > 0) return;
    const x = e.spr.x, y = e.spr.y;
    this.host.burst(x, y, e.air ? [0xbbbbbb, 0xffd23f, 0xec3013] : [0x5dff7a, 0xec3013, 0xffd23f], e.kind === 'boss' ? 70 : e.kind.startsWith('tank') ? 30 : 14, e.kind === 'boss' ? 420 : 240);
    if (e.kind === 'boss' || e.kind.startsWith('tank')) {
      this.host.shake(e.kind === 'boss' ? 0.025 : 0.008, e.kind === 'boss' ? 500 : 160);
      const s = scene.add.image(x, y, 'td-scorch').setDepth(this.z(8)).setAlpha(0.6);
      scene.tweens.add({ targets: s, alpha: 0, delay: 2000, duration: 1000, onComplete: () => s.destroy() });
      this.wreck(x, y, e.kind === 'boss' ? 1.6 : 1);
    }
    if (e.air) this.glow(x, y, 0xff8a3d, 0.9, 260);
    if (e.kind === 'boss') this.host.sfx('killboss', 0.8, x, false);
    else if (e.kind.startsWith('tank')) this.host.sfx('killtank', 0.45, x, true);
    else if (e.air) this.host.sfx('killplane', 0.4, x, true);
    else this.host.sfx(rng.pick(['kill1', 'kill2']), 0.35, x, true);
    this.removeEnemy(e);
    this.host.killed(e, x, y);
  }

  // ---------- marks ----------
  /** Rank chevrons under upgraded towers. */
  drawRanks(g: Phaser.GameObjects.Graphics): void {
    for (const tw of this.towers) for (let i = 1; i < tw.lv; i++) {
      const y = tw.y + 24 + (i - 1) * 7;
      for (const [w, col] of [[7, 0x000000], [3, 0xffd23f]] as const) {
        g.lineStyle(w, col, 1);
        g.beginPath(); g.moveTo(tw.x - 9, y); g.lineTo(tw.x, y + 5); g.lineTo(tw.x + 9, y); g.strokePath();
      }
    }
  }

  /** Health bars over hurt enemies (always over the giant tank); clears `b` first. */
  drawBars(b: Phaser.GameObjects.Graphics): void {
    b.clear();
    for (const e of this.enemies) {
      if (e.hp >= e.max && e.kind !== 'boss') continue;
      const w = e.kind === 'boss' ? 90 : 46, x = e.spr.x - w / 2, y = e.spr.y - (e.kind === 'boss' ? 64 : 38);
      const f = Math.max(0, e.hp / e.max);
      b.fillStyle(0x000000, 0.8).fillRect(x - 2, y - 2, w + 4, 10);
      b.fillStyle(f > 0.6 ? 0x5dff7a : f > 0.3 ? 0xffd23f : 0xec3013, 1).fillRect(x, y, w * f, 6);
      b.fillStyle(0xffffff, 0.35).fillRect(x, y, w * f, 2);
    }
  }

  // ---------- effects ----------
  glow(x: number, y: number, tint: number, scale: number, ms: number): void {
    const g = this.scene.add.image(x, y, 'td-glow').setDepth(this.z(46)).setBlendMode(ADD).setTint(tint).setScale(scale * 0.4);
    this.scene.tweens.add({ targets: g, scale, alpha: 0, duration: ms, ease: 'Quad.easeOut', onComplete: () => g.destroy() });
  }

  ring(x: number, y: number, tint: number, scale: number, ms: number): void {
    const r = this.scene.add.image(x, y, 'td-ring').setDepth(this.z(46)).setTint(tint).setScale(0.1).setAlpha(0.85);
    this.scene.tweens.add({ targets: r, scale, alpha: 0, duration: ms, ease: 'Cubic.easeOut', onComplete: () => r.destroy() });
  }

  puff(x: number, y: number, scale: number, alpha: number, ms = 500): void {
    const p = this.scene.add.image(x, y, 'td-puff').setDepth(this.z(44)).setScale(scale * 0.5).setAlpha(alpha);
    this.scene.tweens.add({ targets: p, scale: scale * 1.4, alpha: 0, y: y - 10, duration: ms, ease: 'Quad.easeOut', onComplete: () => p.destroy() });
  }

  /** A burning wreck where a tank died: flames that flicker and a column of smoke. */
  private wreck(x: number, y: number, k: number): void {
    const scene = this.scene;
    const f = scene.add.image(x, y - 4, 'td-fire').setDepth(this.z(37)).setScale(0.8 * k).setOrigin(0.5, 0.8);
    scene.tweens.add({ targets: f, scaleY: 1.05 * k, scaleX: 0.65 * k, duration: 110, yoyo: true, repeat: 6 });
    scene.tweens.add({ targets: f, alpha: 0, delay: 1100, duration: 500, onComplete: () => f.destroy() });
    scene.time.addEvent({ delay: 140, repeat: 8, callback: () => this.puff(x + rng.int(-6, 6), y - 10, 0.5 * k, 0.4, 900) });
    this.glow(x, y, 0xff7a20, 1.6 * k, 380);
  }
}
