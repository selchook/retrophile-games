import Phaser from 'phaser';
import {
  ArcadeScene, SkinButton, Controls, COLORS, burst, shake, flash, popup, t, rng, StickDir, type Dir4, hudChip, HudChip, HUD_ROW_Y,
  hudRightEdge, isLandscape, showKeyHelp, themeText,
} from '@core';
import {
  FOODS, BONUS_FRAME, UP, DOWN, LEFT, RIGHT, type Dir, type FieldLayout, fieldLayout, cellPos, drawFloor, drawBorder, drawRocks, drawSnake,
} from './field';

const BONUS_W = 110;      // the bonus timer bar in its HUD chip
const STICK_DIR: Record<Dir4, Dir> = { up: UP, down: DOWN, left: LEFT, right: RIGHT };
type Mode = 'classic' | 'walls';
let lastMode: Mode = 'classic';

export class PlayScene extends ArcadeScene {
  private gfx!: Phaser.GameObjects.Graphics;
  private snake: { x: number; y: number }[] = [];
  private dir: Dir = RIGHT;
  private queue: Dir[] = [];
  private grow = 0;
  private stepT = 0;
  private interval = 0.16;
  private level = 1;
  private eaten = 0;
  private mode: Mode = 'classic';
  private started = false;
  private dead = false;
  private food!: Phaser.GameObjects.Image;
  private foodCell = { x: 0, y: 0 };
  private bonus: Phaser.GameObjects.Image | null = null;
  private bonusCell = { x: -1, y: -1 };
  private bonusT = 0;
  private bonusBar!: Phaser.GameObjects.Graphics;
  private bonusChip!: HudChip;
  private rocks: { x: number; y: number }[] = [];
  private rockGfx!: Phaser.GameObjects.Graphics;
  private chooser: Phaser.GameObjects.GameObject[] = [];
  private controls!: Controls;
  private stick!: StickDir;
  private modeText!: HudChip;
  private L!: FieldLayout;
  private border!: Phaser.GameObjects.Graphics;
  /** Landscape side panels: the snake's length and the fruit left to the next speed-up. */
  private lenChip: HudChip | null = null;
  private pips: Phaser.GameObjects.Rectangle[] = [];
  private keysShown = false;

  createGame(): void {
    this.textures.get('onebit').setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.snake = []; this.queue = []; this.rocks = []; this.chooser = [];
    this.dir = RIGHT; this.grow = 0; this.stepT = 0; this.interval = 0.16; this.level = 1; this.eaten = 0;
    this.started = false; this.dead = false; this.bonus = null; this.bonusT = 0;
    this.mode = lastMode;
    this.L = fieldLayout();
    this.lenChip = null; this.pips = []; this.keysShown = false;
    const L = this.L;

    // the checkerboard field (field.ts, shared with the menu's attract-mode demo)
    drawFloor(this.add.graphics(), L);
    this.border = this.add.graphics();
    this.rockGfx = this.add.graphics().setDepth(2);
    this.gfx = this.add.graphics().setDepth(3);
    // while a bonus crown is on the board: the crown and the time left to grab it, in the top
    // HUD row's right slot (clear of the field's top wall)
    this.bonusBar = this.add.graphics().setData('chipWidth', BONUS_W);
    this.bonusChip = hudChip(this, hudRightEdge(this), HUD_ROW_Y, { align: 'right', icon: 'onebit', iconFrame: BONUS_FRAME, iconSize: 36, items: [this.bonusBar] }).setVisible(false);
    // the mode (and its rule) in a chip under the field
    this.modeText = hudChip(this, this.scale.width / 2, L.chipY, { align: 'center', text: '', size: 14 }).setVisible(false);
    this.food = this.add.image(0, 0, 'onebit', FOODS[0]).setScale(L.cell / 16 * 0.9).setDepth(2).setVisible(false);
    if (isLandscape()) this.sidePanels();

    for (let i = 0; i < 4; i++) this.snake.push({ x: 6 - i, y: L.startRow });
    this.drawBorder();
    this.drawSnake();
    this.updateHud();
    this.showChooser();

    // input: keyboard arrows/WASD; on touch the standard floating stick (anywhere on screen),
    // where every new stick direction queues the next turn
    const kb = this.input.keyboard;
    const keyDir: Record<string, Dir> = { UP, DOWN, LEFT, RIGHT, W: UP, S: DOWN, A: LEFT, D: RIGHT };
    for (const [k, d] of Object.entries(keyDir)) kb?.on(`keydown-${k}`, () => this.turn(d));
    this.controls = new Controls(this, { joystick: true });
    this.stick = new StickDir(this.controls);
  }

  /** Landscape: the side panels beside the field hold the snake's length and the speed-up pips. */
  private sidePanels(): void {
    const L = this.L, lx = L.ox / 2, rx = this.scale.width - L.ox / 2;
    this.lenChip = hudChip(this, lx, 200, { align: 'center', label: t('length'), text: '4', minWidth: 170 }).setVisible(false);
    for (let i = 0; i < 6; i++) this.pips.push(this.add.rectangle(0, 0, 9, 9, 0x9dff6a).setStrokeStyle(2, 0x9dff6a).setData('chipWidth', 9));
    hudChip(this, rx, 200, { align: 'center', label: t('speedUp'), items: this.pips, minWidth: 170 });
    this.updatePanels();
  }

  private updatePanels(): void {
    if (!this.lenChip) return;
    this.lenChip.setText(String(this.snake.length + this.grow));
    const left = this.eaten % 6;
    this.pips.forEach((p, i) => p.setFillStyle(0x9dff6a, i < left ? 1 : 0.12));
  }

  private showChooser(): void {
    const { width: W, height: H } = this.scale;
    const land = isLandscape();
    const title = themeText(this, W / 2, land ? 190 : 380, t('choose'), { size: 46, color: '#ffd23f' }).setDepth(50);
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.55).setDepth(49);
    const spot = (mode: Mode) => (land
      ? { x: W / 2 + (mode === 'classic' ? -250 : 250), y: 370 }
      : { x: W / 2, y: mode === 'classic' ? 560 : 800 });
    const mk = (mode: Mode, color: number) => {
      const p = spot(mode);
      const b = new SkinButton(this, p.x, p.y, t(mode), () => this.start(mode), { width: 420, height: 110, color, size: 44, sfx: '' }).setDepth(51);
      const info = themeText(this, p.x, p.y + 88, t(mode + 'Info'), { size: 28, color: '#e8ffd8' }).setDepth(51);
      return [b, info];
    };
    const sel = this.add.rectangle(0, 0, 450, 140).setStrokeStyle(6, 0xffd23f).setDepth(50);
    const [b1, i1] = mk('classic', 0x2f9e44);
    const [b2, i2] = mk('walls', COLORS.red);
    const place = () => { const p = spot(this.mode); sel.setPosition(p.x, p.y + 4); };
    place();
    this.tweens.add({ targets: sel, alpha: 0.3, duration: 400, yoyo: true, repeat: -1 });
    this.chooser = [title, shade, b1, i1, b2, i2, sel];
    const kb = this.input.keyboard;
    const toggle = () => { if (!this.started) { this.mode = this.mode === 'classic' ? 'walls' : 'classic'; place(); this.sfx('mode', { volume: 0.45 }); } };
    for (const k of land ? ['LEFT', 'RIGHT', 'A', 'D', 'UP', 'DOWN', 'W', 'S'] : ['UP', 'DOWN', 'W', 'S']) kb?.on(`keydown-${k}`, toggle);
    const go = () => { if (!this.started) this.start(this.mode); };
    kb?.on('keydown-SPACE', go); kb?.on('keydown-ENTER', go);
  }

  private start(mode: Mode): void {
    if (this.started) return;
    this.mode = lastMode = mode;
    this.started = true;
    this.queue = [];
    this.dir = RIGHT;
    for (const o of this.chooser) o.destroy();
    this.chooser = [];
    this.drawBorder();
    this.sfx('go', { volume: 0.55 });
    this.placeFood();
    this.lenChip?.setVisible(true);
    this.updatePanels();
    if (!this.keysShown) { this.keysShown = true; showKeyHelp(this); }
  }

  private cellPos(c: { x: number; y: number }): { x: number; y: number } {
    return cellPos(this.L, c);
  }

  private updateHud(): void {
    this.hud.setLevel(this.level);
  }

  private drawBorder(): void {
    const walls = this.mode === 'walls' && this.started;
    drawBorder(this.border, this.L, walls);
    this.modeText.setVisible(this.started).setText(`${t(this.mode)} · ${t(this.mode + 'Info')}`).setTextColor(walls ? '#ff7a5c' : '#9dff6a');
  }

  private turn(d: Dir): void {
    if (!this.started || this.dead) return;
    const last = this.queue[this.queue.length - 1] ?? this.dir;
    if ((d.x === -last.x && d.y === -last.y) || (d.x === last.x && d.y === last.y)) return;
    if (this.queue.length < 3) { this.queue.push(d); this.sfx('turn', { volume: 0.22 }); }
  }

  private occupied(x: number, y: number): boolean {
    return this.snake.some((s) => s.x === x && s.y === y) || this.rocks.some((r) => r.x === x && r.y === y)
      || (this.foodCell.x === x && this.foodCell.y === y && this.food.visible) || (this.bonus !== null && this.bonusCell.x === x && this.bonusCell.y === y);
  }

  private freeCell(margin = 0): { x: number; y: number } {
    const h = this.snake[0];
    const { cols: COLS, rows: ROWS } = this.L;
    for (let i = 0; i < 500; i++) {
      const x = rng.int(margin, COLS - 1 - margin), y = rng.int(margin, ROWS - 1 - margin);
      if (!this.occupied(x, y) && Math.abs(x - h.x) + Math.abs(y - h.y) > 3) return { x, y };
    }
    return { x: 0, y: 0 };
  }

  private placeFood(): void {
    this.food.setVisible(false);
    this.foodCell = this.freeCell();
    const p = this.cellPos(this.foodCell);
    this.food.setFrame(rng.pick(FOODS)).setPosition(p.x, p.y).setVisible(true).setScale(0);
    this.tweens.add({ targets: this.food, scale: (this.L.cell / 16) * 1.15, duration: 300, ease: 'Back.easeOut' });
  }

  private placeBonus(): void {
    this.bonusCell = this.freeCell(1);
    const p = this.cellPos(this.bonusCell);
    this.bonus = this.add.image(p.x, p.y, 'onebit', BONUS_FRAME).setDepth(2).setScale(0);
    this.tweens.add({ targets: this.bonus, scale: (this.L.cell / 16) * 1.05, duration: 300, ease: 'Back.easeOut' });
    this.tweens.add({ targets: this.bonus, angle: { from: -12, to: 12 }, duration: 300, yoyo: true, repeat: -1 });
    this.bonusT = 7;
    this.bonusChip.setVisible(true).setScale(0.6);
    this.tweens.add({ targets: this.bonusChip, scale: 1, duration: 260, ease: 'Back.easeOut' });
    this.sfxAt('spawn', p.x, { volume: 0.45 });
  }

  private clearBonus(): void {
    if (!this.bonus) return;
    const b = this.bonus;
    this.tweens.killTweensOf(b);
    this.tweens.add({ targets: b, scale: 0, duration: 200, onComplete: () => b.destroy() });
    this.bonus = null;
    this.bonusBar.clear();
    this.bonusChip.setVisible(false);
  }

  private addRocks(n: number): void {
    let added = 0;
    for (let i = 0; i < n; i++) {
      // never drop a rock on the cells the head is about to cross, turns already queued included
      const path = this.pathAhead();
      const clear = (c: { x: number; y: number }) => !path.has(c.x + ',' + c.y);
      let c = this.freeCell(1);
      for (let k = 0; k < 20 && !clear(c); k++) c = this.freeCell(1);
      if (!clear(c) || this.occupied(c.x, c.y)) {
        // the random tries ran out: pick from every cell that is still safe, or drop no rock at all
        const h = this.snake[0], safe: { x: number; y: number }[] = [];
        const { cols: COLS, rows: ROWS } = this.L;
        for (let y = 1; y < ROWS - 1; y++) for (let x = 1; x < COLS - 1; x++) {
          if (!this.occupied(x, y) && Math.abs(x - h.x) + Math.abs(y - h.y) > 3 && clear({ x, y })) safe.push({ x, y });
        }
        if (!safe.length) continue;
        c = rng.pick(safe);
      }
      this.rocks.push(c);
      added++;
      const p = this.cellPos(c);
      burst(this, p.x, p.y, [0x8a8a8a, 0xc9b28a], 10, 160);
    }
    this.drawRocks();
    if (added > 0) this.sfx('rock', { volume: 0.5 });
  }

  /** The next six cells the head will enter, following the queued turns (wrapping in CLASSIC),
   *  plus the six cells straight ahead in the current direction. */
  private pathAhead(): Set<string> {
    const cells = new Set<string>();
    const { cols: COLS, rows: ROWS } = this.L;
    const walk = (dirs: Dir[]) => {
      let { x, y } = this.snake[0];
      let d = this.dir;
      for (let i = 0; i < 6; i++) {
        d = dirs[i] ?? d;
        x += d.x; y += d.y;
        if (this.mode === 'classic') { x = (x + COLS) % COLS; y = (y + ROWS) % ROWS; }
        else if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return;
        cells.add(x + ',' + y);
      }
    };
    walk([]);
    walk(this.queue);
    return cells;
  }

  private drawRocks(): void {
    drawRocks(this.rockGfx, this.L, this.rocks);
  }

  private drawSnake(): void {
    drawSnake(this.gfx, this.L, this.snake, this.queue[0] ?? this.dir);
  }

  private step(): void {
    if (this.queue.length) this.dir = this.queue.shift()!;
    const h = this.snake[0];
    const { cols: COLS, rows: ROWS } = this.L;
    let nx = h.x + this.dir.x, ny = h.y + this.dir.y;
    if (this.mode === 'classic') { nx = (nx + COLS) % COLS; ny = (ny + ROWS) % ROWS; }
    else if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) { this.die(); return; }
    // the tail moves away this step unless we are growing
    const body = this.grow > 0 ? this.snake : this.snake.slice(0, -1);
    if (body.some((s) => s.x === nx && s.y === ny) || this.rocks.some((r) => r.x === nx && r.y === ny)) { this.die(); return; }
    this.snake.unshift({ x: nx, y: ny });
    if (this.grow > 0) this.grow--; else this.snake.pop();

    const mult = this.mode === 'walls' ? 2 : 1;
    if (nx === this.foodCell.x && ny === this.foodCell.y) {
      const p = this.cellPos(this.foodCell);
      this.grow += 2;
      this.eaten++;
      this.addScore(10 * this.level * mult, p.x, p.y - 20);
      // Each bite steps up a major scale.
      this.sfxAt('eat', p.x, { volume: 0.45, detune: [0, 200, 400, 500, 700, 900][this.eaten % 6], exact: true });
      burst(this, p.x, p.y, [0xec3013, 0xffd23f, 0x9dff6a], 14, 220);
      this.placeFood();
      if (this.eaten % 5 === 0 && !this.bonus) this.placeBonus();
      if (this.eaten % 6 === 0) this.levelUp();
    } else if (this.bonus && nx === this.bonusCell.x && ny === this.bonusCell.y) {
      const p = this.cellPos(this.bonusCell);
      const pts = Math.round((40 + this.bonusT * 15) * this.level * mult);
      this.addScore(pts, p.x, p.y - 20);
      popup(this, p.x, p.y - 70, t('bonus'), '#ff4fa3', 22);
      this.grow += 3;
      this.sfxAt('bonus', p.x, { volume: 0.6 });
      flash(this, 0xffd23f, 100);
      burst(this, p.x, p.y, [0xffd23f, 0xffffff], 30, 320);
      this.clearBonus();
    }
    this.drawSnake();
    this.updatePanels();
  }

  private levelUp(): void {
    this.level++;
    this.interval = Math.max(0.06, 0.16 - (this.level - 1) * 0.012);
    this.updateHud();
    this.sfx('level', { volume: 0.55 });
    popup(this, this.scale.width / 2, this.scale.height / 2, t('faster'), '#3ee6ff', 30);
    if (this.level >= 3) this.addRocks(this.level >= 6 ? 3 : 2);
  }

  private die(): void {
    if (this.dead) return;
    this.dead = true;
    this.sfx('die', { volume: 0.75 });
    shake(this, 0.02, 300);
    flash(this, 0xec3013, 160);
    this.clearBonus();
    const segs = [...this.snake];
    segs.forEach((s, i) => this.time.delayedCall(i * 30, () => {
      const p = this.cellPos(s);
      burst(this, p.x, p.y, [0x9dff6a, 0x1f7a2e], 6, 200);
      if (i % 2 === 0) this.sfxAt('crumble', p.x, { volume: 0.25 });
      this.snake = this.snake.filter((q) => q !== s);
      this.drawSnakeSafe();
    }));
    this.endGame({ delay: Math.min(1800, 500 + segs.length * 30) });
  }

  private drawSnakeSafe(): void {
    if (this.snake.length) this.drawSnake(); else this.gfx.clear();
  }

  updateGame(_time: number, delta: number): void {
    if (!this.started || this.dead) return;
    this.stick.update(delta);
    if (this.stick.pressed) this.turn(STICK_DIR[this.stick.pressed]);
    const dt = delta / 1000;
    this.stepT += dt;
    while (this.stepT >= this.interval && !this.dead) { this.stepT -= this.interval; this.step(); }
    if (this.bonus) {
      this.bonusT -= dt;
      const g = this.bonusBar.clear();
      const w = (BONUS_W - 4) * Math.max(0, this.bonusT / 7);
      g.fillStyle(0x000000, 0.6).fillRect(-BONUS_W / 2, -8, BONUS_W, 16);
      g.fillStyle(this.bonusT < 2 ? 0xec3013 : 0xffd23f).fillRect(-BONUS_W / 2 + 2, -6, w, 12);
      this.bonus.setAlpha(this.bonusT < 2 ? (Math.floor(this.bonusT * 8) % 2 ? 0.4 : 1) : 1);
      if (this.bonusT <= 0) { this.sfxAt('expire', this.bonus.x, { volume: 0.35 }); this.clearBonus(); }
    }
  }
}
