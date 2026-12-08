import Phaser from 'phaser';
import { ArcadeScene, Controls, burst, shake, flash, popup, loc, txt, t, rng, showKeyHelp, StickDir, hudChip, HudChip, HUD_MARGIN, HUD_GAP, HUD_ROW2_Y } from '@core';
import { ACTOR_SCALE, BOT_PREFIXES } from './cast';
import { CELL, makeMazeTextures } from './art';
import { FieldFrame } from './frame';
import {
  MAZE_REGION, paintArena, COLS, ROWS, Y0, FUSE, FLAME, WALL, CRATE, DIRS, BOT_SPAWNS, idx, cx, cy, type PowerKind,
  floorTile, wallTile, crateTile, breakCrateTile, bombSprite, bombBlink, flameTile, powerTile, actorSprites, placeActor, actorDeath,
} from './view';
import { INF, blastCells, danger, search, inLine } from './brain';

const STICK_VEC = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] } as const;

interface Actor {
  player: boolean;
  img: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  skin: string;              // texture prefix of its character: 'pc' or 'bot<k>'
  cx: number; cy: number;    // cell we come from
  tx: number; ty: number;    // cell we go to
  p: number;                 // progress 0..1
  moving: boolean;
  speed: number;             // cells per second
  range: number;
  maxBombs: number;
  placed: number;
  alive: boolean;
  think: number;
  invuln: number;
  bob: number;
}

interface Bomb { c: number; t: number; range: number; owner: Actor; img: Phaser.GameObjects.Image; spark: Phaser.GameObjects.Particles.ParticleEmitter }
interface Power { kind: PowerKind; img: Phaser.GameObjects.Image }

export class PlayScene extends ArcadeScene {
  private controls!: Controls;
  grid = new Uint8Array(COLS * ROWS);
  private tiles: Array<Phaser.GameObjects.Image | null> = [];
  bombAt: Array<Bomb | null> = [];
  bombs: Bomb[] = [];
  flameUntil = new Float32Array(COLS * ROWS);
  private flameOwner: Array<Actor | null> = [];
  private powers: Array<Power | null> = [];
  private actors: Actor[] = [];
  private player!: Actor;
  private levelObjs: Phaser.GameObjects.GameObject[] = [];
  private level = 1;
  private lives = 3;
  now = 0;
  private phase: 'play' | 'clear' | 'dead' = 'play';
  private startDelay = 0;
  private respawnAt = -1;
  private marker!: Phaser.GameObjects.Triangle;
  private stick!: StickDir;
  private stats: HudChip[] = [];
  private botChip!: HudChip;
  // carried power-ups
  private pRange = 2;
  private pBombs = 1;
  private pSpeed = 3.6;
  /** Landscape: the maze framed in the middle of the screen, the HUD beside it (frame.ts). */
  private frame!: FieldFrame;

  createGame(): void {
    makeMazeTextures(this);
    this.level = 1; this.lives = 3; this.now = 0; this.phase = 'play'; this.startDelay = 0; this.respawnAt = -1;
    this.pRange = 2; this.pBombs = 1; this.pSpeed = 3.6;
    this.levelObjs = []; this.actors = []; this.bombs = [];

    // adaptive: portrait shows the 720 × 1280 field as the screen; landscape frames the maze (and a
    // band above it for the top HUD row) in the middle at 0.8 (frame.ts), the arena round it
    this.frame = new FieldFrame(this, MAZE_REGION);
    const land = this.frame.land, side = this.frame.screen.x, sw = this.scale.width, sh = this.scale.height;
    if (land) this.frame.backdrop('bm-arena', paintArena);
    else this.add.rectangle(0, 0, 720, 1280, 0x1a1626).setOrigin(0).setDepth(-10);
    this.add.rectangle(360, Y0 + (ROWS * CELL) / 2, COLS * CELL + 16, ROWS * CELL + 16, 0x000000, 0.5).setDepth(-5);
    this.marker = this.add.triangle(0, 0, 0, 0, 22, 0, 11, 14, 0xffd23f).setDepth(900).setStrokeStyle(3, 0x000000);
    this.tweens.add({ targets: this.marker, scaleY: 0.7, duration: 300, yoyo: true, repeat: -1 });

    // second HUD row: the carried power-ups on the left, the robots left on the right (landscape:
    // the same row, in the side panels)
    const row = HUD_ROW2_Y;
    const sb = hudChip(this, HUD_MARGIN, row, { icon: 'pu-bomb', iconSize: 30, text: '1', minWidth: 84 });
    const sr = hudChip(this, sb.right + HUD_GAP, row, { icon: 'pu-range', iconSize: 30, text: '2', minWidth: 84 });
    const ss = hudChip(this, sr.right + HUD_GAP, row, { icon: 'pu-speed', iconSize: 30, text: '1', minWidth: 84 });
    this.stats = [sb, sr, ss];
    this.botChip = hudChip(this, sw - HUD_MARGIN, row, { align: 'right', label: t('bots'), text: '0', color: '#ff8ac0' });

    // touch: the standard floating stick on the left half walks, the A button (the house bomb
    // icon) drops a bomb
    this.controls = new Controls(this, { joystick: true, buttons: ['A'], buttonIcons: { A: 'bomb' } });
    this.stick = new StickDir(this.controls);
    if (this.controls.touchUi) {
      // landscape: at the foot of the left panel, on the screen camera
      txt(this, land ? side / 2 : 200, land ? sh - 70 : 1150, loc({ tr: 'Bas ve sürükle: yürü', en: 'Touch and drag: walk' }), { size: 26, color: '#c9c3e6' })
        .setAlpha(0.7).setDepth(9002).setScrollFactor(land ? 0 : 1);
    }
    // desktop: the keys, once per browser, in the free band under the maze (landscape: at the foot
    // of the left panel)
    showKeyHelp(this, land ? { x: side / 2, maxW: side - 40, bottom: 40 } : { bottom: 150 });

    this.buildLevel();
  }

  // ---------------------------------------------------------------- level

  private buildLevel(): void {
    for (const o of this.levelObjs) o.destroy();
    this.levelObjs = [];
    for (const b of this.bombs) b.spark.destroy();
    this.bombs = [];
    this.actors = [];
    this.grid = new Uint8Array(COLS * ROWS);
    this.tiles = new Array(COLS * ROWS).fill(null);
    this.bombAt = new Array(COLS * ROWS).fill(null);
    this.powers = new Array(COLS * ROWS).fill(null);
    this.flameUntil = new Float32Array(COLS * ROWS);
    this.flameOwner = new Array(COLS * ROWS).fill(null);
    this.phase = 'play';
    this.respawnAt = -1;
    const L = this.level;
    const nBots = Math.min(6, 1 + L);
    const spawns: Array<[number, number]> = [[1, 1], ...BOT_SPAWNS.slice(0, nBots)];
    const safe = new Set<number>();
    for (const [x, y] of spawns) {
      safe.add(idx(x, y));
      for (const [dx, dy] of DIRS) safe.add(idx(x + dx, y + dy));
    }
    const density = Math.min(0.78, 0.6 + L * 0.03);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const i = idx(x, y);
      const border = x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1;
      const pillar = x % 2 === 0 && y % 2 === 0;
      this.levelObjs.push(floorTile(this, x, y));
      if (border || pillar) {
        this.grid[i] = WALL;
        this.levelObjs.push(wallTile(this, x, y, border));
      } else if (!safe.has(i) && Math.random() < density) {
        this.grid[i] = CRATE;
        const c = crateTile(this, x, y);
        this.tiles[i] = c;
        this.levelObjs.push(c);
      }
    }
    this.player = this.makeActor(true, 1, 1, 'pc');
    this.player.speed = this.pSpeed; this.player.range = this.pRange; this.player.maxBombs = this.pBombs;
    BOT_SPAWNS.slice(0, nBots).forEach(([x, y], k) => {
      const b = this.makeActor(false, x, y, BOT_PREFIXES[k]);
      b.speed = Math.min(4.6, 2.5 + 0.25 * (L - 1));
      b.range = Math.min(4, 1 + Math.ceil(L / 2));
      b.maxBombs = Math.min(3, 1 + Math.floor((L - 1) / 2));
      b.think = 1.2 + k * 0.2;
    });
    this.startDelay = 1.2;
    this.hud.setCenter('');
    this.updateStats();
    const k = this.textScale();
    const b = txt(this, 360, Y0 + (ROWS * CELL) / 2, `${t('level')} ${L}`, { title: true, size: 52, color: '#ffd23f', strokeThickness: 12 }).setDepth(1000).setScale(0.2 * k);
    this.tweens.add({ targets: b, scale: k, duration: 350, ease: 'Back.easeOut' });
    this.tweens.add({ targets: b, alpha: 0, delay: 1000, duration: 400, onComplete: () => b.destroy() });
    this.sfx('start', { volume: 0.6 });
  }

  /** Text over the maze keeps its portrait screen size in landscape (scaled against the zoom). */
  private textScale(): number {
    return this.frame.land ? 1 / this.frame.zoom : 1;
  }

  /**
   * The core's floating popup at a maze point. Landscape: drawn on the screen camera over that
   * point at its portrait size (text in the field would shrink with the zoom).
   */
  private popAt(x: number, y: number, s: string, color = '#ffd23f', size = 28): void {
    if (!this.frame.land) { popup(this, x, y, s, color, size); return; }
    const p = this.frame.toScreen(x, y);
    const mark = this.children.list.length;
    popup(this, p.x, p.y, s, color, size);
    for (const o of this.children.list.slice(mark)) (o as Phaser.GameObjects.Text).setScrollFactor?.(0);
  }

  addScore(n: number, x?: number, y?: number): void {
    if (x === undefined || y === undefined || !this.frame?.land) { super.addScore(n, x, y); return; }
    if (this.isOver) return;
    super.addScore(n);
    if (n !== 0) this.popAt(x, y, (n > 0 ? '+' : '') + n);
  }

  private makeActor(player: boolean, x: number, y: number, skin: string): Actor {
    const { img, shadow } = actorSprites(this, x, y, skin);
    const a: Actor = {
      player, img, shadow, skin, cx: x, cy: y, tx: x, ty: y, p: 0, moving: false, speed: 3, range: 2, maxBombs: 1, placed: 0,
      alive: true, think: 0, invuln: player ? 1.5 : 0, bob: Math.random() * 6,
    };
    this.levelObjs.push(img, shadow);
    this.actors.push(a);
    this.place(a);
    return a;
  }

  private place(a: Actor): void {
    placeActor(a);
  }

  private cellOf(a: Actor): number {
    return a.moving && a.p >= 0.5 ? idx(a.tx, a.ty) : idx(a.cx, a.cy);
  }

  private updateStats(): void {
    const [sb, sr, ss] = this.stats;
    this.hud.setLevel(this.level);
    sb.setText(String(this.pBombs));
    sr.setText(String(this.pRange));
    ss.setText(String(Math.round((this.pSpeed - 3.6) / 0.5) + 1));
    const bots = this.actors.filter((a) => !a.player && a.alive).length;
    this.botChip.setText(bots);
    this.hud.setLives(this.lives);
  }

  // ---------------------------------------------------------------- movement

  private canEnter(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false;
    const i = idx(x, y);
    return this.grid[i] === 0 && !this.bombAt[i];
  }

  private startMove(a: Actor, dx: number, dy: number, carry = 0): boolean {
    const x = a.cx + dx, y = a.cy + dy;
    if (!this.canEnter(x, y)) return false;
    a.tx = x; a.ty = y; a.p = carry; a.moving = true;
    if (dx) a.img.setFlipX(dx < 0);
    return true;
  }

  private advance(a: Actor, dt: number, want: [number, number] | null): void {
    if (a.moving) {
      const dx = a.tx - a.cx, dy = a.ty - a.cy;
      if (want && want[0] === -dx && want[1] === -dy) {
        // reverse mid-step
        [a.cx, a.tx] = [a.tx, a.cx]; [a.cy, a.ty] = [a.ty, a.cy];
        a.p = 1 - a.p;
      }
      a.p += a.speed * dt;
      a.bob += dt * a.speed * 3;
      if (a.p >= 1) {
        const carry = a.p - 1;
        a.cx = a.tx; a.cy = a.ty; a.p = 0; a.moving = false;
        this.onArrive(a);
        if (a.player && want) this.startMove(a, want[0], want[1], carry);
      }
    } else if (want && a.player) {
      this.startMove(a, want[0], want[1]);
    }
    this.place(a);
  }

  private onArrive(a: Actor): void {
    const i = idx(a.cx, a.cy);
    if (a.player) {
      const pw = this.powers[i];
      if (pw) this.collect(pw, i);
    } else a.think = 0;
  }

  private collect(pw: Power, i: number): void {
    this.powers[i] = null;
    if (pw.kind === 'range') this.pRange = Math.min(7, this.pRange + 1);
    else if (pw.kind === 'bomb') this.pBombs = Math.min(6, this.pBombs + 1);
    else this.pSpeed = Math.min(6.1, this.pSpeed + 0.5);
    this.player.range = this.pRange; this.player.maxBombs = this.pBombs; this.player.speed = this.pSpeed;
    burst(this, pw.img.x, pw.img.y, [0xffd23f, 0xffffff, 0x3ee6ff], 18, 260);
    this.popAt(pw.img.x, pw.img.y - 30, t(`pu_${pw.kind}`), '#5dff7a', 20);
    this.sfxAt('power', pw.img.x, { volume: 0.7 });
    this.addScore(25);
    const img = pw.img;
    this.tweens.add({ targets: img, scale: 1.4, alpha: 0, duration: 200, onComplete: () => img.destroy() });
    this.updateStats();
    const chip = this.stats[pw.kind === 'bomb' ? 0 : pw.kind === 'range' ? 1 : 2];
    this.tweens.killTweensOf(chip);
    chip.setScale(1);
    this.tweens.add({ targets: chip, scale: 1.18, duration: 120, yoyo: true });
  }

  // ---------------------------------------------------------------- bombs

  private dropBomb(a: Actor): boolean {
    if (a.placed >= a.maxBombs || !a.alive) return false;
    const i = this.cellOf(a);
    if (this.bombAt[i] || this.grid[i] !== 0) return false;
    const { img, spark } = bombSprite(this, i % COLS, Math.floor(i / COLS));
    const b: Bomb = { c: i, t: FUSE, range: a.range, owner: a, img, spark };
    this.bombAt[i] = b;
    this.bombs.push(b);
    a.placed++;
    this.levelObjs.push(img);
    this.sfxAt('place', img.x, { volume: 0.6 });
    return true;
  }

  private blastCells(c: number, range: number): number[] {
    return blastCells(this, c, range);
  }

  private explode(b: Bomb): void {
    if (!this.bombAt[b.c] || this.bombAt[b.c] !== b) return;
    this.bombAt[b.c] = null;
    this.bombs.splice(this.bombs.indexOf(b), 1);
    b.owner.placed = Math.max(0, b.owner.placed - 1);
    b.img.destroy();
    b.spark.destroy();
    const cells = this.blastCells(b.c, b.range);
    const chain: Bomb[] = [];
    const center = b.c;
    for (const i of cells) {
      this.flameUntil[i] = this.now + FLAME;
      this.flameOwner[i] = b.owner;
      this.levelObjs.push(flameTile(this, i, center));
      if (this.grid[i] === CRATE) this.breakCrate(i, b.owner);
      const pw = this.powers[i];
      if (pw) {
        this.powers[i] = null;
        burst(this, pw.img.x, pw.img.y, 0xffffff, 8, 140);
        pw.img.destroy();
      }
      const other = this.bombAt[i];
      if (other && other !== b) chain.push(other);
    }
    burst(this, cx(center % COLS), cy(Math.floor(center / COLS)), [0xffd23f, 0xff7a1a, 0xffffff], 26, 360);
    shake(this, 0.008, 160);
    this.sfxAt(rng.pick(['boom1', 'boom2', 'boom3']), cx(center % COLS), { volume: 0.7 });
    for (const o of chain) this.explode(o);
  }

  private breakCrate(i: number, owner: Actor): void {
    this.grid[i] = 0;
    const img = this.tiles[i];
    this.tiles[i] = null;
    const x = i % COLS, y = Math.floor(i / COLS);
    if (img) breakCrateTile(this, img, rng.int(-40, 40));
    burst(this, cx(x), cy(y), [0xb5793c, 0x7a4a1f, 0xe2b77a], 14, 240);
    this.sfxAt('crate', cx(x), { volume: 0.5 });
    if (owner.player) this.addScore(10);
    if (Math.random() < 0.32) {
      const kind: PowerKind = rng.pick(['range', 'range', 'bomb', 'bomb', 'speed'] as PowerKind[]);
      this.time.delayedCall(FLAME * 1000 + 30, () => {
        if (this.grid[i] !== 0 || this.powers[i]) return;
        const pimg = powerTile(this, x, y, kind);
        this.levelObjs.push(pimg);
        this.powers[i] = { kind, img: pimg };
      });
    }
  }

  // ---------------------------------------------------------------- danger + AI

  /** Seconds until each cell is in a blast (chains included); 0 for burning cells, INF when safe (brain.ts). */
  private danger(extra?: { c: number; range: number }): Float32Array {
    return danger(this, extra);
  }

  /** The first step from `start` towards the nearest cell that satisfies `goal`, or null (brain.ts). */
  private search(a: Actor, start: number, d: Float32Array, goal: (i: number) => boolean, avoidDanger: boolean, blocked = -1): [number, number] | null {
    return search(this, a.speed, start, d, goal, avoidDanger, blocked);
  }

  private inLine(from: number, range: number, target: number): boolean {
    return inLine(this, from, range, target);
  }

  private botThink(b: Actor, dt: number): [number, number] | null {
    if (b.moving) return null;
    b.think -= dt;
    if (b.think > 0) return null;
    const L = this.level;
    b.think = Math.max(0.04, 0.42 - 0.06 * (L - 1)) * (0.6 + Math.random() * 0.8);
    const here = idx(b.cx, b.cy);
    const d = this.danger();
    // 1) get out of any blast
    if (d[here] < INF) {
      b.think = 0;
      return this.search(b, here, d, (i) => d[i] >= INF, false);
    }
    // 2) bomb the player or a crate when an escape exists
    const pc = this.player.alive ? this.cellOf(this.player) : -1;
    const aggr = Math.min(0.95, 0.45 + 0.1 * L);
    if (b.placed < b.maxBombs) {
      const hitsPlayer = pc >= 0 && this.inLine(here, b.range, pc) && Math.random() < aggr;
      const nearCrate = DIRS.some(([dx, dy]) => this.grid[idx(b.cx + dx, b.cy + dy)] === CRATE);
      if (hitsPlayer || (nearCrate && Math.random() < 0.4)) {
        const d2 = this.danger({ c: here, range: b.range });
        const esc = this.search(b, here, d2, (i) => d2[i] >= INF, false);
        if (esc && this.dropBomb(b)) {
          b.think = 0;
          return esc;
        }
      }
    }
    // 3) move: hunt the player, else open the way through crates, else wander
    const huntP = Math.min(0.95, 0.35 + 0.12 * (L - 1));
    if (pc >= 0 && Math.random() < huntP) {
      const step = this.search(b, here, d, (i) => i === pc || this.inLine(i, b.range, pc) && Math.random() < 0.15, true);
      if (step) return step;
    }
    if (Math.random() < 0.6) {
      const step = this.search(b, here, d, (i) => DIRS.some(([dx, dy]) => this.grid[i + dx + dy * COLS] === CRATE), true);
      if (step) return step;
    }
    const opts = DIRS.filter(([dx, dy]) => {
      const n = idx(b.cx + dx, b.cy + dy);
      return this.canEnter(b.cx + dx, b.cy + dy) && d[n] >= INF;
    });
    return opts.length ? rng.pick(opts) : null;
  }

  // ---------------------------------------------------------------- deaths

  private kill(a: Actor, i: number): void {
    a.alive = false;
    const { x, y } = a.img;
    burst(this, x, y - 20, a.player ? [0x5dff7a, 0xffffff] : [0xff8ac0, 0xffffff, 0x3ee6ff], 26, 340);
    actorDeath(this, a);
    if (a.player) {
      this.lives--;
      this.sfx('die', { volume: 0.8 });
      shake(this, 0.02, 400);
      flash(this, 0xec3013, 200, 0.4);
      this.updateStats();
      if (this.lives <= 0) {
        this.phase = 'dead';
        this.endGame({ title: t('gameOver'), delay: 1300 });
      } else this.respawnAt = this.now + 1.6;
    } else {
      this.sfx('botdie', { volume: 0.7 });
      const owner = this.flameOwner[i];
      if (owner?.player) this.addScore(200 * this.level, x, y - 50);
      this.updateStats();
      if (this.actors.every((o) => o.player || !o.alive) && this.player.alive) this.levelClear();
    }
  }

  private respawn(): void {
    const p = this.player;
    // first free starting cell, without fire or a bomb
    const d = this.danger();
    const spots: Array<[number, number]> = [[1, 1], [1, 2], [2, 1], ...BOT_SPAWNS];
    const spot = spots.find(([x, y]) => this.grid[idx(x, y)] === 0 && !this.bombAt[idx(x, y)] && d[idx(x, y)] >= INF) ?? [1, 1];
    p.cx = p.tx = spot[0]; p.cy = p.ty = spot[1]; p.p = 0; p.moving = false;
    p.alive = true; p.invuln = 2.5; p.placed = 0;
    p.img.setAngle(0).setAlpha(1).setScale(ACTOR_SCALE);
    p.shadow.setVisible(true);
    this.place(p);
    this.sfx('start', { volume: 0.5 });
    if (this.phase === 'play' && this.actors.every((o) => o.player || !o.alive)) this.levelClear();
  }

  private levelClear(): void {
    this.phase = 'clear';
    const bonus = 500 * this.level;
    this.addScore(bonus);
    this.sfx('clear', { volume: 0.8, exact: true });
    const k = this.textScale();
    const b = txt(this, 360, Y0 + (ROWS * CELL) / 2 - 40 * k, t('levelClear'), { title: true, size: 44, color: '#5dff7a', strokeThickness: 12 }).setDepth(1000).setScale(0.2 * k);
    const s = txt(this, 360, Y0 + (ROWS * CELL) / 2 + 40 * k, `+${bonus}`, { title: true, size: 32, color: '#ffd23f' }).setDepth(1000).setScale(k);
    this.tweens.add({ targets: b, scale: Math.min(k, (COLS * CELL) / Math.max(1, b.width)), duration: 400, ease: 'Back.easeOut' });
    burst(this, 360, Y0 + 300, [0xffd23f, 0x5dff7a, 0xff4fa3, 0x3ee6ff], 50, 520);
    this.time.delayedCall(2200, () => {
      b.destroy(); s.destroy();
      if (this.isOver) return;
      this.level++;
      this.buildLevel();
    });
  }

  // ---------------------------------------------------------------- loop

  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.now += dt;

    // input
    const c = this.controls;
    // the stick (with its dead zone and axis lock) wins while a thumb is on it; else the keys
    this.stick.update(delta);
    const sd = this.stick.held;
    let want: [number, number] | null = sd ? [STICK_VEC[sd][0], STICK_VEC[sd][1]] : null;
    if (!want && !this.stick.active) {
      if (Math.abs(c.axisX) > 0.3 && Math.abs(c.axisX) >= Math.abs(c.axisY)) want = [Math.sign(c.axisX), 0];
      else if (Math.abs(c.axisY) > 0.3) want = [0, Math.sign(c.axisY)];
    }
    const bombNow = c.justA();

    const p = this.player;
    if (this.phase !== 'dead') {
      if (p.alive) {
        this.advance(p, dt, want);
        if (bombNow && this.phase === 'play') this.dropBomb(p);
        if (p.invuln > 0) { p.invuln -= dt; p.img.setAlpha(Math.floor(p.invuln * 10) % 2 ? 0.45 : 1); } else p.img.setAlpha(1);
        this.marker.setVisible(true).setPosition(p.img.x, p.img.y - 74);   // the triangle is centred on its origin
      } else this.marker.setVisible(false);
      if (!p.alive && this.respawnAt > 0 && this.now >= this.respawnAt) { this.respawnAt = -1; this.respawn(); }
    }

    // bots
    if (this.startDelay > 0) this.startDelay -= dt;
    for (const b of this.actors) {
      if (b.player || !b.alive) continue;
      let dir: [number, number] | null = null;
      if (this.startDelay <= 0 && this.phase === 'play') dir = this.botThink(b, dt);
      if (dir && !b.moving) this.startMove(b, dir[0], dir[1]);
      this.advance(b, dt, null);
    }

    // bombs
    for (const b of [...this.bombs]) {
      b.t -= dt;
      bombBlink(b.img, b.t);
      if (b.t <= 0) this.explode(b);
    }

    // fire hits
    for (const a of this.actors) {
      if (!a.alive || (a.player && (a.invuln > 0 || this.phase !== 'play'))) continue;
      const i = this.cellOf(a);
      if (this.flameUntil[i] > this.now) this.kill(a, i);
    }
  }
}
