import Phaser from 'phaser';
import { ArcadeScene, Controls, burst, shake, flash, popup, txt, t, rng, hudChip, HudChip, showKeyHelp, TouchFace, touchScreen } from '@core';
import {
  TINTS, R, D, TOP, MAXR, SHOOT_X, SHOOT_Y, SPEED, LEFT, RIGHT, HOLD_X, HOLD_Y, AMMO_X, AIM_MIN, AIM_MAX, FIELD_REGION,
  Field, BoardFrame, Launcher, paintBooth, type Cell,
} from './board';
import { FieldFrame } from './frame';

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
  /** Landscape: the board framed in the middle of the screen, the HUD beside it (frame.ts). */
  private view!: FieldFrame;
  /** Landscape on a touch screen: a swap button beside the board (the holder still swaps too). */
  private swapBtn: TouchFace | null = null;

  createGame(): void {
    this.field = new Field(this);
    this.level = 1; this.misses = 0; this.aim = -Math.PI / 2;
    this.aiming = false; this.ball = null; this.busy = false; this.shotDots = [];

    // adaptive: portrait shows the 720 × 1280 field as the screen; landscape frames the whole field
    // in the middle at 0.5625 (frame.ts), the level badge in its own top band as in portrait, and
    // paints the booth behind the screen
    this.view = new FieldFrame(this, FIELD_REGION);
    this.view.backdrop('bp-booth', paintBooth);
    this.frame = new BoardFrame(this);
    this.buildLauncher();

    this.controls = new Controls(this);
    this.swapBtn = null;
    if (this.view.land && touchScreen(this)) {
      // left panel, level with the holder
      const at = this.view.toScreen(HOLD_X, HOLD_Y);
      this.swapBtn = new TouchFace(this, this.view.screen.x / 2, at.y - 40, { icon: 'swap', radius: 62 });
    }
    // landscape: the pointer maps through the field's zoom into field units
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.isOver) return;
      if (this.swapBtn?.contains(p.x, p.y)) { this.swapBtn.setHeld(true); this.swap(); return; }
      const f = this.view.toField(p);
      if (Phaser.Math.Distance.Between(f.x, f.y, HOLD_X, HOLD_Y) < 64) { this.swap(); return; }
      if (f.y < SHOOT_Y - 30) { this.aiming = true; this.setAimTo(f.x, f.y); }
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.aiming && p.isDown) { const f = this.view.toField(p); this.setAimTo(f.x, f.y); }
    });
    this.input.on('pointerup', () => this.swapBtn?.setHeld(false));
    this.input.on('pointerup', () => {
      if (this.aiming) { this.aiming = false; this.fire(); }
    });

    this.upReady = true;
    this.startLevel();
    // the keyboard controls, once per desktop browser, over the field above the cannon
    // (landscape: at the foot of the left panel)
    const side = this.view.screen.x;
    showKeyHelp(this, this.view.land ? { x: side / 2, maxW: side - 40, bottom: 40 } : { bottom: 300 });
  }

  /** The board background and accents for this level (board.ts). */
  private setStage(level: number): void {
    this.frame.setStage(level);
  }

  /**
   * The cannon (board.ts) and its readouts: NEXT under the holder, the SHOTS chip right of the
   * cannon. Landscape: NEXT keeps its screen size under the holder (scaled up against the zoom),
   * and the SHOTS chip with its caption sits in the right panel, level with the cannon.
   */
  private buildLauncher(): void {
    this.launcher = new Launcher(this);
    const v = this.view;
    txt(this, HOLD_X, HOLD_Y + 58, t('next'), { title: true, size: 13, color: '#3ee6ff' }).setDepth(6).setScale(1 / v.zoom);
    // the shots left before the next row drops: a readout, so the bullets sit in a HUD chip
    this.ammo = this.add.container(0, 0);
    if (v.land) {
      const x = v.screen.x + v.screen.w + v.screen.x / 2, y = v.toScreen(0, HOLD_Y).y - 40;
      txt(this, x, y + 54, t('shots'), { title: true, size: 15, color: '#ffd23f' }).setDepth(6).setScrollFactor(0);
      this.ammoChip = hudChip(this, x, y, { align: 'center', height: 54, minWidth: 120, depth: 6, items: [this.ammo] });
    } else {
      txt(this, AMMO_X + 75, HOLD_Y + 58, t('shots'), { title: true, size: 13, color: '#ffd23f' }).setDepth(6);
      this.ammoChip = hudChip(this, AMMO_X + 75, HOLD_Y + 4, { align: 'center', height: 54, minWidth: 120, depth: 6, items: [this.ammo] });
    }
  }

  /**
   * The core's floating popup at a board point. Landscape: drawn on the screen camera over that
   * point at its portrait size (text on the board would shrink with the zoom).
   */
  private popAt(x: number, y: number, s: string, color = '#ffd23f', size = 28): void {
    if (!this.view.land) { popup(this, x, y, s, color, size); return; }
    const p = this.view.toScreen(x, y);
    const mark = this.children.list.length;
    popup(this, p.x, p.y, s, color, size);
    for (const o of this.children.list.slice(mark)) (o as Phaser.GameObjects.Text).setScrollFactor?.(0);
  }

  addScore(n: number, x?: number, y?: number): void {
    if (x === undefined || y === undefined || !this.view?.land) { super.addScore(n, x, y); return; }
    if (this.isOver) return;
    super.addScore(n);
    if (n !== 0) this.popAt(x, y, (n > 0 ? '+' : '') + n);
  }

  /** A banner on the board: in landscape it keeps its screen size (scaled up against the zoom). */
  private onBoard<T extends Phaser.GameObjects.Text>(o: T): T {
    if (this.view.land) o.setScale(o.scaleX / this.view.zoom);
    return o;
  }

  /** The level's flash over the board (the core's flash covers the whole screen in landscape). */
  private flashBoard(color: number): void {
    if (!this.view.land) { flash(this, color, 200); return; }
    const r = this.add.rectangle(LEFT, TOP, RIGHT - LEFT, SHOOT_Y + 86 - TOP, color, 0.45).setOrigin(0).setDepth(9000);
    this.tweens.add({ targets: r, alpha: 0, duration: 200, onComplete: () => r.destroy() });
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
    this.popAt(360, TOP + 300, t('newRow'), '#ec3013', 26);
    for (let r = MAXR; r < this.grid.length; r++) if (this.grid[r].some(Boolean)) { this.time.delayedCall(260, () => this.lose()); return; }
  }

  private levelClear(): void {
    this.busy = true;
    const bonus = 500 * this.level;
    this.addScore(bonus);
    this.sfx('level', { volume: 0.75, exact: true });
    this.flashBoard(0x5dff7a);
    const msg = txt(this, 360, 560, t('clear'), { title: true, size: 40, color: '#5dff7a' }).setDepth(50).setScale(0);
    const sub = this.onBoard(txt(this, 360, 630, `+${bonus}`, { title: true, size: 30, color: '#ffd23f' }).setDepth(50));
    this.tweens.add({ targets: msg, scale: this.view.land ? Math.min(1 / this.view.zoom, 640 / Math.max(1, msg.width)) : 1, duration: 400, ease: 'Back.easeOut' });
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
    this.flashBoard(0xec3013);
    for (const row of this.grid) for (const cell of row) if (cell) this.tweens.add({ targets: cell.img, alpha: 0.35, duration: 400 });
    this.endGame({ delay: 900 });
  }
}
