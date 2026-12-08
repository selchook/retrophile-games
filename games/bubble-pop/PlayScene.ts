import Phaser from 'phaser';
import { ArcadeScene, Controls, burst, shake, flash, popup, txt, t, rng, hudChip, HudChip, showKeyHelp } from '@core';
import {
  TINTS, R, D, TOP, MAXR, SHOOT_X, SHOOT_Y, SPEED, LEFT, RIGHT, HOLD_X, HOLD_Y, AMMO_X, AIM_MIN, AIM_MAX,
  Field, BoardFrame, Launcher, type Cell,
} from './board';

export class PlayScene extends ArcadeScene {
  private controls!: Controls;
  /** The hex grid (board.ts, shared with the menu's live backdrop). */
  private field!: Field;
  private frame!: BoardFrame;
  private launcher!: Launcher;
  private get grid(): (Cell | null)[][] { return this.field.grid; }
  private set grid(g: (Cell | null)[][]) { this.field.grid = g; }
  private get parity(): number { return this.field.parity; }
  private set parity(v: number) { this.field.parity = v; }
  private level = 1;
  private colors = 4;
  private shotsPerRow = 7;
  private misses = 0;
  private aim = -Math.PI / 2;
  private aiming = false;
  private cur = 0;
  private next = 0;
  private ball: { img: Phaser.GameObjects.Image; color: number; vx: number; vy: number } | null = null;
  private shotDots: Phaser.GameObjects.Image[] = [];
  private ammo!: Phaser.GameObjects.Container;
  private ammoChip!: HudChip;
  private busy = false;

  createGame(): void {
    this.field = new Field(this);
    this.level = 1; this.misses = 0; this.aim = -Math.PI / 2;
    this.aiming = false; this.ball = null; this.busy = false; this.shotDots = [];

    this.frame = new BoardFrame(this);
    this.buildLauncher();

    this.controls = new Controls(this);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.isOver) return;
      if (Phaser.Math.Distance.Between(p.x, p.y, HOLD_X, HOLD_Y) < 64) { this.swap(); return; }
      if (p.y < SHOOT_Y - 30) { this.aiming = true; this.setAimTo(p.x, p.y); }
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.aiming && p.isDown) this.setAimTo(p.x, p.y);
    });
    this.input.on('pointerup', () => {
      if (this.aiming) { this.aiming = false; this.fire(); }
    });

    this.upReady = true;
    this.startLevel();
    // the keyboard controls, once per desktop browser, over the field above the cannon
    showKeyHelp(this, { bottom: 300 });
  }

  /** The board background and accents for this level (board.ts). */
  private setStage(level: number): void {
    this.frame.setStage(level);
  }

  /** The cannon (board.ts) and its readouts: NEXT under the holder, the SHOTS chip right of the cannon. */
  private buildLauncher(): void {
    this.launcher = new Launcher(this);
    txt(this, HOLD_X, HOLD_Y + 58, t('next'), { title: true, size: 13, color: '#3ee6ff' }).setDepth(6);
    txt(this, AMMO_X + 75, HOLD_Y + 58, t('shots'), { title: true, size: 13, color: '#ffd23f' }).setDepth(6);
    // the shots left before the next row drops: a readout, so the bullets sit in a HUD chip
    this.ammo = this.add.container(0, 0);
    this.ammoChip = hudChip(this, AMMO_X + 75, HOLD_Y + 4, { align: 'center', height: 54, minWidth: 120, depth: 6, items: [this.ammo] });
  }

  private get curImg(): Phaser.GameObjects.Image { return this.launcher.curImg; }
  private get nextImg(): Phaser.GameObjects.Image { return this.launcher.nextImg; }

  private aimTurret(): void {
    this.launcher.aimAt(this.aim);
  }

  /** Barrel kick-back, muzzle smoke and a little shake. */
  private recoil(): void {
    const [mx, my] = this.launcher.kick(this.aim);
    const flashImg = this.add.image(mx, my, 'spark').setDepth(5.6).setTint(TINTS[this.ballColor()]).setScale(0.22).setAlpha(0.95)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: flashImg, scale: 0.5, alpha: 0, duration: 160, ease: 'Quad.easeOut', onComplete: () => flashImg.destroy() });
    for (let i = 0; i < 4; i++) {
      const puff = this.add.image(mx, my, 'smoke').setDepth(5.5).setScale(0.3).setAlpha(0.75);
      const d = 26 + i * 14, a = this.aim + (i - 1.5) * 0.55;
      this.tweens.add({
        targets: puff, x: mx + Math.cos(a) * d, y: my + Math.sin(a) * d,
        scale: 0.62 + i * 0.06, alpha: 0, angle: rng.int(-60, 60), duration: 420 + i * 50, ease: 'Quad.easeOut', onComplete: () => puff.destroy(),
      });
    }
    burst(this, mx, my, [TINTS[this.ballColor()], 0xffffff], 10, 220);
    shake(this, 0.003, 90);
  }

  private ballColor(): number { return this.ball?.color ?? this.cur; }

  // ---------- grid helpers (board.ts) ----------
  private rowLen(r: number): number { return this.field.rowLen(r); }
  private cx(r: number, c: number): number { return this.field.cx(r, c); }
  private cy(r: number): number { return this.field.cy(r); }
  private neighbors(r: number, c: number): [number, number][] { return this.field.neighbors(r, c); }
  private emptyRow(): (Cell | null)[] { return this.field.emptyRow(); }
  private place(r: number, c: number, color: number, fromY?: number): Cell { return this.field.place(r, c, color, fromY); }

  private startLevel(): void {
    this.field.reset();
    this.colors = Math.min(6, 3 + Math.ceil(this.level / 2));
    this.shotsPerRow = Math.max(3, 8 - this.level);
    this.misses = 0;
    const rows = Math.min(10, 4 + this.level);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < this.rowLen(r); c++) {
        const nb = this.neighbors(r, c).map(([a, b]) => this.grid[a][b]).filter(Boolean) as Cell[];
        const color = nb.length && rng.chance(0.45) ? rng.pick(nb).color : rng.int(0, this.colors - 1);
        const cell = this.place(r, c, color, this.cy(r) - 500);
        cell.img.setScale(0);
        this.tweens.add({ targets: cell.img, y: this.cy(r), scale: D / 149, duration: 450, delay: r * 50 + c * 15, ease: 'Back.easeOut' });
      }
    }
    this.setStage(this.level);
    this.cur = this.pickColor();
    this.next = this.pickColor();
    this.refreshShooter();
    this.hud.setLevel(this.level);
    this.refreshShots();
  }

  private presentColors(): number[] {
    return this.field.presentColors();
  }

  private pickColor(): number {
    const p = this.presentColors();
    return p.length ? rng.pick(p) : rng.int(0, this.colors - 1);
  }

  private refreshShooter(): void {
    this.launcher.show(this.cur, this.next);
  }

  private refreshShots(): void {
    this.shotDots.forEach((d) => d.destroy());
    this.shotDots = [];
    const left = this.shotsPerRow - this.misses;
    const step = Math.min(24, 150 / Math.max(1, this.shotsPerRow - 1));
    const span = step * (this.shotsPerRow - 1);
    for (let i = 0; i < this.shotsPerRow; i++) {
      const d = this.add.image(-span / 2 + i * step, 0, i < left ? 'ammo' : 'ammo-empty').setDisplaySize(19, 33);
      if (i >= left) d.setAlpha(0.55);
      this.shotDots.push(d);
    }
    this.ammo.add(this.shotDots).setData('chipWidth', span + 19);
    this.ammoChip.layout();
  }

  // ---------- input ----------
  private setAimTo(x: number, y: number): void {
    const a = Math.atan2(y - SHOOT_Y, x - SHOOT_X);
    this.aim = Phaser.Math.Clamp(a, AIM_MIN, AIM_MAX);
  }

  private swap(): void {
    if (this.ball || this.busy) return;
    [this.cur, this.next] = [this.next, this.cur];
    this.refreshShooter();
    this.tweens.killTweensOf([this.curImg, this.nextImg]);
    this.curImg.setPosition(HOLD_X, HOLD_Y).setDisplaySize(52, 52);
    this.nextImg.setPosition(SHOOT_X, SHOOT_Y).setDisplaySize(D, D);
    this.tweens.add({ targets: this.curImg, x: SHOOT_X, y: SHOOT_Y, scale: D / 149, duration: 170, ease: 'Back.easeOut' });
    this.tweens.add({ targets: this.nextImg, x: HOLD_X, y: HOLD_Y, scale: 52 / 149, duration: 170, ease: 'Back.easeOut' });
    this.sfx('swap', { volume: 0.45 });
  }

  private fire(): void {
    if (this.ball || this.busy || this.isOver) return;
    // the ball starts inside the barrel (drawn under it) and slides out of the muzzle
    const img = this.add.image(SHOOT_X, SHOOT_Y, `b${this.cur}`).setDisplaySize(D * 0.82, D * 0.82).setDepth(3);
    this.tweens.add({ targets: img, scale: D / 149, duration: 90 });
    this.ball = { img, color: this.cur, vx: Math.cos(this.aim) * SPEED, vy: Math.sin(this.aim) * SPEED };
    this.recoil();
    this.cur = this.next;
    this.next = this.pickColor();
    this.refreshShooter();
    // feed: the held bubble rolls from the holder into the hub, a new one pops into the holder
    this.launcher.feed();
    this.sfx(Math.random() < 0.5 ? 'shoot1' : 'shoot2', { volume: 0.4 });
    this.sfx('cannon', { volume: 0.32 });
  }

  // ---------- update ----------
  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    const c = this.controls;
    if (c.axisX) this.aim = Phaser.Math.Clamp(this.aim + c.axisX * 1.8 * dt, AIM_MIN, AIM_MAX);
    if (c.justA() || (c.up && !this.ball && this.upReady)) this.fire();
    this.upReady = !c.up;
    if (c.justB()) this.swap();

    this.aimTurret();
    this.drawGuide();

    if (this.ball) this.moveBall(dt);
  }
  private upReady = true;

  private drawGuide(): void {
    if (this.ball || this.busy) { this.launcher.guide.clear(); return; }
    this.launcher.drawGuide(this.field, this.aim, this.cur);
  }

  private hits(x: number, y: number): boolean {
    return this.field.hits(x, y);
  }

  private moveBall(dt: number): void {
    const b = this.ball!;
    const steps = Math.ceil((SPEED * dt) / 8);
    for (let i = 0; i < steps; i++) {
      b.img.x += (b.vx * dt) / steps;
      b.img.y += (b.vy * dt) / steps;
      if (b.img.x < LEFT + R) { b.img.x = LEFT + R; b.vx = Math.abs(b.vx); this.sfxAt('bounce', b.img.x, { volume: 0.4 }); }
      if (b.img.x > RIGHT - R) { b.img.x = RIGHT - R; b.vx = -Math.abs(b.vx); this.sfxAt('bounce', b.img.x, { volume: 0.4 }); }
      if (b.img.y <= TOP + R || this.hits(b.img.x, b.img.y)) { this.snap(); return; }
    }
  }

  private snap(): void {
    const b = this.ball!;
    this.ball = null;
    const { x, y } = b.img;
    // nearest empty cell that is attached (row 0 or touching a bubble)
    const best = this.field.snapCell(x, y);
    b.img.destroy();
    if (!best) { this.afterShot(false); return; }
    const [r, c] = best;
    const cell = this.place(r, c, b.color);
    cell.img.setPosition(x, y);
    this.tweens.add({ targets: cell.img, x: this.cx(r, c), y: this.cy(r), duration: 60 });
    this.sfxAt('stick', x, { volume: 0.5 });
    this.wobble(r, c);

    const group = this.flood(r, c, (n) => n.color === b.color);
    if (group.length >= 3) {
      group.forEach(([gr, gc], i) => this.popCell(gr, gc, i));
      this.addScore(group.length * 10 * this.level, this.cx(r, c), this.cy(r));
      const dropped = this.dropFloating();
      if (group.length >= 6) this.sfx('combo', { volume: 0.6, delay: 0.2 });
      if (dropped > 0) {
        this.time.delayedCall(250, () => { this.addScore(dropped * 25 * this.level, SHOOT_X, this.cy(r) + 80); if (!this.isOver) this.sfx('coins', { volume: 0.5 }); });
        if (dropped >= 4) shake(this, 0.008, 160);
      }
      this.afterShot(true);
    } else {
      if (r >= MAXR) { this.lose(); return; }
      this.afterShot(false);
    }
  }

  private wobble(r: number, c: number): void {
    for (const [a, b] of this.neighbors(r, c)) {
      const n = this.grid[a][b];
      if (!n) continue;
      const dx = this.cx(a, b) - this.cx(r, c), dy = this.cy(a) - this.cy(r);
      this.tweens.add({ targets: n.img, x: this.cx(a, b) + dx * 0.08, y: this.cy(a) + dy * 0.08, duration: 70, yoyo: true });
    }
  }

  private flood(r: number, c: number, ok: (n: Cell) => boolean): [number, number][] {
    return this.field.flood(r, c, ok);
  }

  private popCell(r: number, c: number, i: number): void {
    const cell = this.grid[r][c]!;
    this.grid[r][c] = null;
    this.time.delayedCall(i * 40, () => {
      burst(this, cell.img.x, cell.img.y, [TINTS[cell.color], 0xffffff], 14, 300);
      this.sfxAt('pop', cell.img.x, { volume: 0.45, detune: Math.min(1200, i * 120), exact: true });
      this.tweens.add({ targets: cell.img, scale: cell.img.scale * 1.5, alpha: 0, duration: 160, onComplete: () => cell.img.destroy() });
    });
  }

  private dropFloating(): number {
    const falling = this.field.takeFloating();
    for (const cell of falling) {
      this.tweens.add({
        targets: cell.img, y: 1400, x: cell.img.x + rng.int(-60, 60), angle: rng.int(-180, 180), duration: 700 + rng.int(0, 250),
        ease: 'Quad.easeIn', onComplete: () => { burst(this, cell.img.x, 1240, TINTS[cell.color], 6, 200); cell.img.destroy(); },
      });
    }
    const n = falling.length;
    if (n) this.sfx('drop', { volume: 0.45 });
    return n;
  }

  private afterShot(popped: boolean): void {
    if (this.isOver) return;
    if (this.presentColors().length === 0) { this.levelClear(); return; }
    if (!this.presentColors().includes(this.cur)) this.cur = this.pickColor();
    if (!this.presentColors().includes(this.next)) this.next = this.pickColor();
    this.refreshShooter();
    if (!popped) {
      this.misses++;
      if (this.misses >= this.shotsPerRow) { this.misses = 0; this.addRow(); }
    }
    this.refreshShots();
  }

  private addRow(): void {
    const last = this.grid.pop()!;
    last.forEach((cell) => cell?.img.destroy());
    this.parity ^= 1;
    this.grid.unshift(this.emptyRow());
    const present = this.presentColors();
    for (let c = 0; c < this.rowLen(0); c++) {
      const cell = this.place(0, c, present.length && rng.chance(0.8) ? rng.pick(present) : rng.int(0, this.colors - 1), TOP - R);
      cell.img.setScale(0);
      // the new row slides down from above the ceiling into row 0 (before 1.1 it stayed above the ceiling until the next row)
      this.tweens.add({ targets: cell.img, y: this.cy(0), scale: D / 149, duration: 250, ease: 'Back.easeOut' });
    }
    for (let r = 1; r < this.grid.length; r++) {
      for (let c = 0; c < this.rowLen(r); c++) {
        const cell = this.grid[r][c];
        if (cell) this.tweens.add({ targets: cell.img, x: this.cx(r, c), y: this.cy(r), duration: 250, ease: 'Quad.easeOut' });
      }
    }
    this.sfx('row', { volume: 0.55 });
    let lowest = -1;
    for (let r = 0; r < this.grid.length; r++) if (this.grid[r].some(Boolean)) lowest = r;
    if (lowest >= MAXR - 2 && lowest < MAXR) this.sfx('danger', { volume: 0.4, delay: 0.3 });
    shake(this, 0.012, 200);
    popup(this, 360, TOP + 300, t('newRow'), '#ec3013', 26);
    for (let r = MAXR; r < this.grid.length; r++) if (this.grid[r].some(Boolean)) { this.time.delayedCall(260, () => this.lose()); return; }
  }

  private levelClear(): void {
    this.busy = true;
    const bonus = 500 * this.level;
    this.addScore(bonus);
    this.sfx('level', { volume: 0.75, exact: true });
    flash(this, 0x5dff7a, 200);
    const msg = txt(this, 360, 560, t('clear'), { title: true, size: 40, color: '#5dff7a' }).setDepth(50).setScale(0);
    const sub = txt(this, 360, 630, `+${bonus}`, { title: true, size: 30, color: '#ffd23f' }).setDepth(50);
    this.tweens.add({ targets: msg, scale: 1, duration: 400, ease: 'Back.easeOut' });
    for (let i = 0; i < 6; i++) this.time.delayedCall(i * 150, () => burst(this, rng.int(100, 620), rng.int(300, 800), TINTS, 24, 380));
    this.time.delayedCall(1700, () => {
      msg.destroy(); sub.destroy();
      if (this.isOver) return;
      this.level++;
      this.busy = false;
      this.startLevel();
    });
  }

  private lose(): void {
    if (this.isOver) return;
    this.sfx('lose', { volume: 0.65 });
    shake(this, 0.025, 400);
    flash(this, 0xec3013, 200);
    for (const row of this.grid) for (const cell of row) if (cell) this.tweens.add({ targets: cell.img, alpha: 0.35, duration: 400 });
    this.endGame({ delay: 900 });
  }
}
