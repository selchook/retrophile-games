import Phaser from 'phaser';
import { ArcadeScene, Controls, burst, shake, flash, popup, loc, t, txt, rng, StickDir, type Dir4, isLandscape, showKeyHelp } from '@core';
import {
  MAZE, COLS, ROWS, TUNNEL_ROW, OUTSIDE, HOUSE_Y, FIND_CELL, CREATURE_COLORS, DIRS, NONE, type Dir, type Mover,
  CELL, OX, OY, setLayout, cx, cy, tex, makeTextures, drawMine, setMineLit, makeChip, makeGlow, makeRobot, drawRobot, drawCreature,
  type RobotView, isOpen, stepMover, creatureTarget,
} from './maze';

const FIND_PTS = [100, 300, 500, 700, 1000, 2000, 3000, 5000];
const FINDS = 8;
const STICK_DIRS: Record<Dir4, Dir> = { up: DIRS[0], left: DIRS[1], down: DIRS[2], right: DIRS[3] };

type CState = 'house' | 'leaving' | 'active' | 'stunned' | 'entering';
interface Creature extends Mover {
  id: number; state: CState; scared: boolean; release: number; homeX: number;
  sprite: Phaser.GameObjects.Image;
}
type Phase = 'ready' | 'play' | 'freeze' | 'dying' | 'clear';

export class PlayScene extends ArcadeScene {
  private mine!: Phaser.GameObjects.Image;
  private bot!: RobotView;
  private chips = new Map<string, Phaser.GameObjects.Image>();
  private glows = new Map<string, Phaser.GameObjects.Image>();
  private creatures: Creature[] = [];
  private me: Mover = { x: 9, y: 15, dx: 0, dy: 0 };
  private want: Dir = NONE;
  private facing: Dir = { x: -1, y: 0 };
  private phase: Phase = 'ready';
  private phaseT = 0;
  private level = 1;
  private lives = 3;
  private totalOre = 0;
  private eatenOre = 0;
  private panic = 0;
  private stunChain = 0;
  private modeIdx = 0;
  private modeT = 0;
  private lifeT = 0;
  private spin = 0;
  private chipT = 0;
  private find: Phaser.GameObjects.Image | null = null;
  private findT = 0;
  private findsShown = 0;
  private extraGiven = false;
  private banner!: Phaser.GameObjects.Text;
  private levelIcons: Phaser.GameObjects.Image[] = [];
  private controls!: Controls;
  private stick!: StickDir;

  createGame(): void {
    setLayout();
    makeTextures(this);
    this.chips = new Map(); this.glows = new Map(); this.creatures = []; this.levelIcons = [];
    this.level = 1; this.lives = 3; this.panic = 0; this.stunChain = 0; this.extraGiven = false;
    this.find = null; this.findT = 0; this.want = NONE; this.spin = 0; this.chipT = 0;

    this.mine = drawMine(this);
    this.bot = makeRobot(this, 5);
    for (let i = 0; i < 4; i++) {
      const sprite = this.add.image(0, 0, tex(`cr${i}_0`)).setDepth(6);
      this.creatures.push({ id: i, x: 0, y: 0, dx: 0, dy: 0, state: 'house', scared: false, release: 0, homeX: 9, sprite });
    }
    this.banner = txt(this, cx(9), cy(11), '', { title: true, size: 26, color: '#ffc83a' }).setDepth(20).setStroke('#120a06', 8);

    this.bindInput();
    this.startLevel(true);
    showKeyHelp(this);
  }

  // ---------- setup ----------

  private startLevel(first: boolean): void {
    for (const d of this.chips.values()) { this.tweens.killTweensOf(d); d.destroy(); }
    for (const p of this.glows.values()) { this.tweens.killTweensOf(p); p.destroy(); }
    this.chips.clear(); this.glows.clear();
    this.totalOre = 0; this.eatenOre = 0; this.findsShown = 0;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const ch = MAZE[r][c];
      if (ch === '.') {
        const d = makeChip(this, c, r, 2);
        if (!first) { d.setScale(0); this.tweens.add({ targets: d, scale: 1, duration: 250, delay: (r + c) * 12 }); }
        this.chips.set(`${c},${r}`, d); this.totalOre++;
      } else if (ch === 'o') {
        this.glows.set(`${c},${r}`, makeGlow(this, c, r, 2)); this.totalOre++;
      }
    }
    this.levelIcons.forEach((i) => i.destroy());
    this.levelIcons = [];
    // the level finds: a row bottom right in portrait, a column in the right side panel in landscape
    const land = isLandscape();
    for (let i = 0; i < Math.min(this.level, 6); i++) {
      const lv = this.level - i;
      const x = land ? OX + COLS * CELL + (this.scale.width - OX - COLS * CELL) / 2 : 676 - i * 54;
      const y = land ? OY + ROWS * CELL - 30 - i * 54 : 1230;
      this.levelIcons.push(this.add.image(x, y, tex(`find${(lv - 1) % FINDS}`)).setScale(50 / (CELL * 1.1 + 4)).setDepth(5));
    }
    this.updateHud();
    this.resetActors();
  }

  private resetActors(): void {
    this.me = { x: 9, y: 15, dx: 0, dy: 0 };
    this.want = NONE; this.facing = { x: -1, y: 0 };
    this.panic = 0; this.stunChain = 0; this.modeIdx = 0; this.modeT = 0; this.lifeT = 0;
    const releases = [0, 1, Math.max(1.5, 5 - this.level * 0.5), Math.max(2.5, 9 - this.level)];
    const homes = [9, 8, 9, 10];
    this.creatures.forEach((g, i) => {
      g.state = i === 0 ? 'active' : 'house';
      g.homeX = homes[i];
      g.x = i === 0 ? OUTSIDE.x : homes[i]; g.y = i === 0 ? OUTSIDE.y : HOUSE_Y;
      g.dx = i === 0 ? -1 : 0; g.dy = 0;
      g.scared = false; g.release = releases[i];
      g.sprite.setVisible(true).setAlpha(1);
    });
    if (this.find) { this.tweens.killTweensOf(this.find); this.find.destroy(); this.find = null; }
    this.setPhase('ready', this.level === 1 && this.lives === 3 && this.eatenOre === 0 ? 2.2 : 1.6);
    this.banner.setText(t('ready')).setVisible(true).setScale(0.3);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 350, ease: 'Back.easeOut' });
    this.sfx('ready', { volume: 0.55, exact: true });
    this.drawActors();
  }

  private setPhase(p: Phase, time = 0): void {
    this.phase = p; this.phaseT = time;
  }

  private updateHud(): void {
    this.hud.setLevel(this.level);
    this.hud.setLives(this.lives);
  }

  // ---------- drawing ----------

  private drawActors(): void {
    const dying = this.phase === 'dying' ? Phaser.Math.Clamp(1 - this.phaseT / 1.4, 0, 1) : 0;
    this.bot.body.setVisible(this.phase !== 'dying' || this.phaseT > 0);
    drawRobot(this.bot, this.me.x, this.me.y, this.facing, this.spin, dying);
    for (const g of this.creatures) {
      const look = g.state === 'stunned' || g.state === 'entering' ? 'stunned' : g.scared ? (this.panic < 2 ? 'waking' : 'scared') : 'hunt';
      drawCreature(g.sprite, g.id, g.x, g.y, g.dx, this.elapsed, look);
    }
  }

  // ---------- input ----------

  private bindInput(): void {
    const kb = this.input.keyboard;
    const map: Record<string, Dir> = { UP: DIRS[0], LEFT: DIRS[1], DOWN: DIRS[2], RIGHT: DIRS[3], W: DIRS[0], A: DIRS[1], S: DIRS[2], D: DIRS[3] };
    for (const [k, d] of Object.entries(map)) kb?.on(`keydown-${k}`, () => this.steer(d));
    // touch: the standard floating stick, anywhere on the screen; its direction is the next turn
    this.controls = new Controls(this, { joystick: true });
    this.stick = new StickDir(this.controls);
    if (this.controls.touchUi) {
      // under the mine in portrait, in the left side panel in landscape
      const land = isLandscape();
      txt(this, land ? OX / 2 : 360, land ? OY + (ROWS * CELL) / 2 : 1040, loc({ tr: 'Ekrana bas ve sürükle: yön ver', en: 'Touch and drag to steer' }),
        { size: 26, color: '#d8a868', wrap: land ? OX - 60 : 680 }).setAlpha(0.85);
    }
  }

  /** The stick's held direction becomes the wanted turn (and re-applies after a reset). */
  private readStick(delta: number): void {
    this.stick.update(delta);
    const h = this.stick.held;
    if (!h) return;
    const d = STICK_DIRS[h];
    if (this.stick.pressed || this.want.x !== d.x || this.want.y !== d.y) this.steer(d);
  }

  private steer(d: Dir): void {
    if (this.isOver) return;
    this.want = d;
    // instant reversal mid-corridor
    if (this.me.dx === -d.x && this.me.dy === -d.y && (d.x || d.y)) { this.me.dx = d.x; this.me.dy = d.y; this.facing = d; }
  }

  // ---------- grid movement ----------

  private open(c: number, r: number, door = false): boolean {
    return isOpen(c, r, door);
  }

  /** Moves along the grid; `choose` runs at every tile centre to pick the next direction. */
  private step(m: Mover, dist: number, choose: (m: Mover) => void, door = false): void {
    stepMover(m, dist, choose, door);
  }

  private chooseRobot = (m: Mover): void => {
    if ((this.want.x || this.want.y) && this.open(m.x + this.want.x, m.y + this.want.y)) {
      if (m.dx !== this.want.x || m.dy !== this.want.y) this.sfx('turn', { volume: 0.12 });
      m.dx = this.want.x; m.dy = this.want.y;
    } else if (!this.open(m.x + m.dx, m.y + m.dy)) { m.dx = 0; m.dy = 0; }
    if (m.dx || m.dy) this.facing = { x: m.dx, y: m.dy };
  };

  private creatureTarget(g: Creature): Dir {
    const scatter = this.modeIdx % 2 === 0 && this.modeIdx < 7;
    return creatureTarget(g.id, g.state === 'stunned', g.x, g.y, this.me, this.facing, this.creatures[0], scatter, this.oreLeft());
  }

  private chooseCreature = (m: Mover): void => {
    const g = m as Creature;
    if (g.state === 'stunned' && g.x === OUTSIDE.x && g.y === OUTSIDE.y) { g.state = 'entering'; g.dx = 0; g.dy = 0; return; }
    const opts = DIRS.filter((d) => !(d.x === -g.dx && d.y === -g.dy && (g.dx || g.dy)) && this.open(g.x + d.x, g.y + d.y));
    if (!opts.length) { g.dx = -g.dx; g.dy = -g.dy; return; }
    let pick: Dir;
    if (g.scared && g.state === 'active') pick = rng.pick(opts);
    else {
      const tg = this.creatureTarget(g);
      pick = opts[0];
      let best = Infinity;
      for (const d of opts) {
        const dd = (g.x + d.x - tg.x) ** 2 + (g.y + d.y - tg.y) ** 2;
        if (dd < best - 1e-9) { best = dd; pick = d; }
      }
    }
    g.dx = pick.x; g.dy = pick.y;
  };

  // ---------- rules ----------

  private oreLeft(): number {
    return this.totalOre - this.eatenOre;
  }

  private robotSpeed(): number {
    return Math.min(8.4, 6 + (this.level - 1) * 0.3) + (this.panic > 0 ? 0.4 : 0);
  }

  private creatureSpeed(g: Creature): number {
    if (g.state === 'stunned' || g.state === 'entering') return 13;
    if (g.state === 'house' || g.state === 'leaving') return 3;
    if (g.y === TUNNEL_ROW && (g.x < 4 || g.x > 14)) return 3;
    if (g.scared) return 3.4 + this.level * 0.05;
    let s = Math.min(8.6, 5.5 + (this.level - 1) * 0.38);
    if (g.id === 0 && this.oreLeft() < 20) s *= 1.1;
    return s;
  }

  private schedule(): number[] {
    return this.level === 1 ? [7, 20, 7, 20, 5, 20, 5] : this.level < 5 ? [7, 20, 7, 20, 5, 40, 1] : [5, 20, 5, 20, 5, 40, 1];
  }

  private reverseActive(): void {
    for (const g of this.creatures) if (g.state === 'active') { g.dx = -g.dx; g.dy = -g.dy; }
  }

  private collectAt(c: number, r: number): void {
    const key = `${c},${r}`;
    const d = this.chips.get(key);
    if (d) {
      this.tweens.killTweensOf(d); d.destroy(); this.chips.delete(key); this.eatenOre++;
      this.addScore(10);
      if (this.chipT <= 0) { this.sfx('chip', { volume: 0.22 }); this.chipT = 0.09; }
    }
    const p = this.glows.get(key);
    if (p) {
      this.tweens.killTweensOf(p); p.destroy(); this.glows.delete(key); this.eatenOre++;
      this.addScore(50, cx(c), cy(r) - 20);
      this.sfx('flare', { volume: 0.65 });
      flash(this, 0xb8fff4, 140);
      burst(this, cx(c), cy(r), [0xffffff, 0xb8fff4, 0x3fe0c8], 22, 240);
      this.panic = Math.max(1.5, 7 - this.level * 0.7);
      this.stunChain = 0;
      for (const g of this.creatures) if (g.state !== 'stunned' && g.state !== 'entering') g.scared = true;
      this.reverseActive();
    }
    if ((d || p) && (this.eatenOre === 50 || this.eatenOre === 120) && !this.find && this.findsShown < 2) this.spawnFind();
    if (this.extraGiven === false && this.score >= 10000) {
      this.extraGiven = true; this.lives++; this.updateHud();
      this.sfx('life', { volume: 0.75 }); popup(this, cx(9), cy(13), t('extraLife'), '#5dff7a', 26);
    }
    if ((d || p) && this.oreLeft() <= 0) this.levelClear();
  }

  private spawnFind(): void {
    this.findsShown++;
    const lv = (this.level - 1) % FINDS;
    const f = this.add.image(cx(FIND_CELL.x), cy(FIND_CELL.y), tex(`find${lv}`)).setScale(0).setDepth(4);
    this.find = f;
    this.tweens.add({ targets: f, scale: 1, duration: 300, ease: 'Back.easeOut' });
    this.tweens.add({ targets: f, y: f.y - 4, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 300 });
    this.findT = 9;
  }

  private levelClear(): void {
    this.setPhase('clear', 2.2);
    if (this.find) { this.tweens.killTweensOf(this.find); this.find.destroy(); this.find = null; }
    this.sfx('clear', { volume: 0.75 });
    this.banner.setText(t('levelClear')).setVisible(true).setScale(0.3);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 350, ease: 'Back.easeOut' });
    for (const g of this.creatures) g.sprite.setVisible(false);
    let n = 0;
    this.time.addEvent({ delay: 220, repeat: 7, callback: () => setMineLit(this.mine, n++ % 2 === 0) });
    this.addScore(this.level * 250, cx(9), cy(9));
  }

  private die(): void {
    this.setPhase('dying', 1.4);
    this.sfx('die', { volume: 0.7, exact: true });
    shake(this, 0.015, 300);
    flash(this, 0xec3013, 150);
    for (const g of this.creatures) g.sprite.setVisible(false);
  }

  private afterDeath(): void {
    burst(this, cx(this.me.x), cy(this.me.y), [0xf2762e, 0xe4e9f0, 0xffe27a], 30, 300);
    this.lives--;
    this.updateHud();
    if (this.lives <= 0) {
      this.bot.body.setVisible(false); this.bot.lamp.setVisible(false);
      this.endGame();
      return;
    }
    this.resetActors();
  }

  private stunCreature(g: Creature): void {
    this.stunChain++;
    const pts = 200 * 2 ** Math.min(3, this.stunChain - 1);
    g.scared = false; g.state = 'stunned';
    burst(this, cx(g.x), cy(g.y), [0x8d8f94, 0xffe27a, CREATURE_COLORS[g.id]], 26, 320);
    shake(this, 0.008, 120);
    this.sfxAt('bonk', cx(g.x), { volume: 0.7, rate: 1 + (Math.min(4, this.stunChain) - 1) * 0.12 });
    this.addScore(pts, cx(g.x), cy(g.y));
    this.setPhase('freeze', 0.45);
    // snap the pebble to the grid so the pathing stays exact
    g.x = Math.round(g.x) % COLS; g.y = Math.round(g.y);
    g.dx = 0; g.dy = 0;
  }

  // ---------- loop ----------

  updateGame(_time: number, delta: number): void {
    this.readStick(delta);
    const dt = delta / 1000;
    this.chipT -= dt;
    if (this.phase !== 'play') {
      this.phaseT -= dt;
      if (this.phase === 'dying') { this.drawActors(); }
      if (this.phaseT > 0) return;
      if (this.phase === 'ready') { this.banner.setVisible(false); this.setPhase('play'); }
      else if (this.phase === 'freeze') this.setPhase('play');
      else if (this.phase === 'dying') { this.afterDeath(); return; }
      else if (this.phase === 'clear') {
        this.level++;
        setMineLit(this.mine, false);
        this.banner.setVisible(false);
        this.startLevel(false);
        return;
      }
    }

    this.lifeT += dt;
    // scatter/chase schedule pauses while the creatures panic
    if (this.panic > 0) {
      const wasLong = this.panic >= 2;
      this.panic -= dt;
      if (wasLong && this.panic < 2 && this.panic > 0) this.sfx('wake', { volume: 0.4 });
      if (this.panic <= 0) { this.panic = 0; for (const g of this.creatures) g.scared = false; }
    } else {
      const sch = this.schedule();
      if (this.modeIdx < sch.length) {
        this.modeT += dt;
        if (this.modeT >= sch[this.modeIdx]) { this.modeT = 0; this.modeIdx++; this.reverseActive(); }
      }
    }

    // robot
    const moving = this.me.dx || this.me.dy;
    this.step(this.me, this.robotSpeed() * dt, this.chooseRobot);
    if (moving || this.me.dx || this.me.dy) this.spin += dt * 16;
    this.collectAt(Math.round(this.me.x) % COLS, Math.round(this.me.y));
    if (this.phase !== 'play') { this.drawActors(); return; }

    // bonus find
    if (this.find) {
      this.findT -= dt;
      if (Math.abs(this.me.x - FIND_CELL.x) < 0.5 && Math.abs(this.me.y - FIND_CELL.y) < 0.5) {
        const pts = FIND_PTS[Math.min(FIND_PTS.length - 1, this.level - 1)];
        this.addScore(pts, this.find.x, this.find.y - 20);
        this.sfxAt('find', this.find.x, { volume: 0.6 });
        burst(this, this.find.x, this.find.y, [0xffc83a, 0xff3d5e, 0xbdf6ff], 20, 260);
        this.tweens.killTweensOf(this.find); this.find.destroy(); this.find = null;
      } else if (this.findT <= 0) {
        const f = this.find; this.find = null;
        this.tweens.killTweensOf(f);
        this.tweens.add({ targets: f, scale: 0, duration: 200, onComplete: () => { if (f.active) f.destroy(); } });
      }
    }

    // creatures
    for (const g of this.creatures) {
      const sp = this.creatureSpeed(g) * dt;
      switch (g.state) {
        case 'house':
          g.y = HOUSE_Y + Math.sin(this.elapsed * 6 + g.id) * 0.25;
          if (this.lifeT >= g.release) { g.state = 'leaving'; }
          break;
        case 'leaving':
          if (Math.abs(g.x - 9) > 1e-3) {
            g.dx = Math.sign(9 - g.x); g.dy = 0;
            g.x += Phaser.Math.Clamp(9 - g.x, -sp, sp);
            g.y += Phaser.Math.Clamp(HOUSE_Y - g.y, -sp, sp);
          } else {
            g.x = 9; g.y -= sp; g.dx = 0; g.dy = -1;
            if (g.y <= OUTSIDE.y) { g.y = OUTSIDE.y; g.state = 'active'; g.dx = rng.chance(0.5) ? -1 : 1; g.dy = 0; }
          }
          break;
        case 'entering':
          g.dx = 0; g.dy = 1;
          g.y = Math.min(HOUSE_Y, g.y + sp);
          if (g.y >= HOUSE_Y) { g.state = 'leaving'; g.scared = false; g.release = 0; }
          break;
        case 'stunned':
          this.step(g, sp, this.chooseCreature, false);
          break;
        default:
          this.step(g, sp, this.chooseCreature);
      }
      const sameTile = Math.round(g.x) % COLS === Math.round(this.me.x) % COLS && Math.round(g.y) === Math.round(this.me.y);
      if (g.state === 'active' && (sameTile || Math.hypot(g.x - this.me.x, g.y - this.me.y) < 0.65)) {
        if (g.scared) this.stunCreature(g);
        else { this.die(); break; }
      }
    }
    this.drawActors();
  }
}
