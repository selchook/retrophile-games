import Phaser from 'phaser';
import { ArcadeScene, TouchFace, burst, shake, popup, t, loc, upper, COLORS, hudChip, HudChip, showKeyHelp } from '@core';
import { PUZZLES } from './puzzles';
import { NonogramView, EMPTY, FILLED, MARKED, MISTAKE, modeIcons } from './board';

type Mode = 'fill' | 'mark';

const PENALTY = 10;              // seconds lost per wrong fill
const START_TIME = 60;
const ALLOWANCE: Record<number, number> = { 5: 90, 8: 150, 10: 240 };

export class PlayScene extends ArcadeScene {
  private idx = 0;
  /** The puzzle's drawing (board.ts): clues, cells, crosses, cursor, reveal; the menu's backdrop uses it too. */
  view!: NonogramView;
  get n(): number { return this.view.n; }
  get cs(): number { return this.view.cs; }
  get x0(): number { return this.view.x0; }
  get y0(): number { return this.view.y0; }
  private sol: boolean[][] = [];
  private state: number[][] = [];
  private rowDone: boolean[] = [];
  private colDone: boolean[] = [];
  private timeLeft = START_TIME;
  private lastWarn = 0;
  private fillRun = 0;
  private lastFillAt = -1000;
  private mode: Mode = 'fill';
  private locked = true;
  private mistakes = 0;
  private cursor: [number, number] = [0, 0];
  private kbActive = false;
  /** What holding Space / Z / Enter does to the cells the cursor moves over (as a drag). */
  private held: 'fill' | 'mark' | 'unmark' | null = null;
  private drag: { action: 'fill' | 'mark' | 'unmark'; r0: number; c0: number; axis: 'r' | 'c' | null } | null = null;

  private infoChip!: HudChip;
  private fillBtn!: TouchFace;
  private markBtn!: TouchFace;
  /** The gold ring round the chosen mode's button. */
  private modeRing!: Phaser.GameObjects.Arc;
  private flashRect!: Phaser.GameObjects.Rectangle;

  createGame(): void {
    this.idx = 0;
    this.timeLeft = START_TIME;
    this.lastWarn = 0;
    this.mode = 'fill';
    this.locked = true;
    this.kbActive = false;
    this.held = null;
    this.drag = null;

    const { width, height } = this.scale;
    this.view = new NonogramView(this);
    const L = this.view.L;
    // the puzzle's title goes in the HUD's centre chip; the mistakes in a chip under the board
    // (landscape: atop the side column)
    this.infoChip = hudChip(this, L.col, L.infoY, { align: 'center', text: '', size: 24 });

    // FILL and MARK: round house touch faces with the game's own art (a painted square, a cross);
    // the chosen one is solid in its colour with a gold ring, M or Tab on the keyboard
    modeIcons(this);
    this.fillBtn = this.modeButton(L.fill.x, L.fill.y, 'fill');
    this.markBtn = this.modeButton(L.mark.x, L.mark.y, 'mark');
    this.modeRing = this.add.circle(L.fill.x, L.fill.y, L.modeR + 9).setStrokeStyle(6, 0xffd23f).setDepth(21);
    // desktop: the keys, once per browser (landscape: at the foot of the side column)
    showKeyHelp(this, L.land ? { x: L.col, maxW: 420, bottom: 20 } : {});
    this.flashRect = this.add.rectangle(0, 0, width, height, 0xffffff, 0).setOrigin(0).setDepth(7000);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onMove(p));
    this.input.on('pointerup', () => { this.drag = null; });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => this.onKey(e));
    this.input.keyboard?.on('keyup', (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'KeyZ' || e.code === 'Enter') this.held = null;
    });

    this.buildPuzzle();
  }

  // ---------------------------------------------------------------- UI pieces

  private modeButton(x: number, y: number, m: Mode): TouchFace {
    const f = new TouchFace(this, x, y, { texture: m === 'fill' ? 'ng-fill' : 'ng-mark', color: 0x3a3450, radius: this.view.L.modeR, depth: 20 });
    f.disc.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.setMode(m));
    return f;
  }

  private setMode(m: Mode, silent = false): void {
    this.mode = m;
    // the chosen mode: solid in its colour (FILL teal, MARK violet) inside the gold ring
    this.fillBtn.setColor(m === 'fill' ? 0x1f8aa0 : 0x3a3450).setHeld(m === 'fill');
    this.markBtn.setColor(m === 'mark' ? 0x8b5cff : 0x3a3450).setHeld(m === 'mark');
    const b = m === 'fill' ? this.fillBtn : this.markBtn;
    this.modeRing.setPosition(b.x, b.y);
    this.tweens.add({ targets: this.modeRing, scale: { from: 1.15, to: 1 }, duration: 160, ease: 'Back.easeOut' });
    if (!silent) this.sfx('toggle', { volume: 0.55 });
  }

  private flashLocal(color: number, alpha: number): void {
    this.flashRect.setFillStyle(color, 1).setAlpha(alpha);
    this.tweens.add({ targets: this.flashRect, alpha: 0, duration: 260 });
  }

  // ---------------------------------------------------------------- puzzle setup

  private buildPuzzle(): void {
    this.drag = null;
    this.mistakes = 0;

    const P = PUZZLES[this.idx];
    this.sol = P.rows.map((r) => [...r].map((c) => c !== '.'));
    this.view.build(P, this.sol);
    const n = this.n;
    this.state = this.sol.map((r) => r.map(() => EMPTY));
    this.rowDone = new Array(n).fill(false);
    this.colDone = new Array(n).fill(false);
    this.cursor = [Math.floor(n / 2), Math.floor(n / 2)];

    // empty lines ([0]) are complete from the start
    for (let i = 0; i < n; i++) {
      if (!this.sol[i].some(Boolean)) this.completeLine('r', i, true);
      if (!this.sol.some((row) => row[i])) this.completeLine('c', i, true);
    }
    this.hud.setCenter(`${t('puzzle', { n: this.idx + 1, m: PUZZLES.length })} · ${n}x${n}`);
    this.hud.centerChip.setTextColor('#ffd23f');
    this.tweens.add({ targets: this.hud.centerChip, scale: { from: 0.4, to: 1 }, duration: 360, ease: 'Back.easeOut' });
    this.timeLeft += ALLOWANCE[n] ?? 120;
    popup(this, this.scale.width - 140, 90, `+${ALLOWANCE[n] ?? 120}s`, '#5dff7a', 22);
    this.setMode(this.mode, true);
    this.refreshInfo();
    this.showTime();
    this.drawCursor();
    this.locked = true;
    this.time.delayedCall(400, () => { this.locked = false; });
    this.sfx('reveal', { volume: 0.5 });
  }

  // ---------------------------------------------------------------- input

  private cellAt(x: number, y: number): [number, number] | null {
    return this.view.cellAt(x, y);
  }

  private onDown(p: Phaser.Input.Pointer): void {
    if (this.locked || this.isOver) return;
    const cell = this.cellAt(p.x, p.y);
    if (!cell) return;
    const [r, c] = cell;
    this.kbActive = false;
    this.cursor = [r, c];
    const s = this.state[r][c];
    let action: 'fill' | 'mark' | 'unmark';
    if (this.mode === 'fill') {
      if (s !== EMPTY) { this.drawCursor(); return; }
      action = 'fill';
    } else {
      if (s === MARKED) action = 'unmark';
      else if (s === EMPTY) action = 'mark';
      else { this.drawCursor(); return; }
    }
    this.drag = { action, r0: r, c0: c, axis: null };
    this.apply(r, c, action);
    this.drawCursor();
  }

  private onMove(p: Phaser.Input.Pointer): void {
    if (!this.drag || !p.isDown || this.locked) return;
    const cell = this.cellAt(p.x, p.y);
    if (!cell) return;
    let [r, c] = cell;
    const d = this.drag;
    if (!d.axis) {
      if (r === d.r0 && c === d.c0) return;
      d.axis = Math.abs(r - d.r0) >= Math.abs(c - d.c0) ? 'c' : 'r';
    }
    if (d.axis === 'r') r = d.r0; else c = d.c0;
    if (this.cursor[0] === r && this.cursor[1] === c) return;
    // fill every cell between the previous and the new position (fast drags skip cells)
    const [pr, pc] = this.cursor;
    const steps = Math.max(Math.abs(r - pr), Math.abs(c - pc));
    for (let i = 1; i <= steps && this.drag; i++) {
      const rr = pr + Math.sign(r - pr) * i, cc = pc + Math.sign(c - pc) * i;
      this.cursor = [rr, cc];
      this.apply(rr, cc, d.action);
    }
    this.drawCursor();
  }

  private onKey(e: KeyboardEvent): void {
    if (this.isOver) return;
    const k = e.code;
    const mv: Record<string, [number, number]> = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0], KeyA: [0, -1], KeyD: [0, 1], KeyW: [-1, 0], KeyS: [1, 0] };
    if (k === 'Tab' || k === 'KeyM') {
      e.preventDefault();
      this.setMode(this.mode === 'fill' ? 'mark' : 'fill');
      return;
    }
    if (this.locked) return;
    if (mv[k]) {
      if (this.kbActive) {
        this.cursor = [Phaser.Math.Clamp(this.cursor[0] + mv[k][0], 0, this.n - 1), Phaser.Math.Clamp(this.cursor[1] + mv[k][1], 0, this.n - 1)];
        if (this.held && this.state[this.cursor[0]][this.cursor[1]] === (this.held === 'unmark' ? MARKED : EMPTY)) this.apply(this.cursor[0], this.cursor[1], this.held);
        else this.sfx('move', { volume: 0.3 });
      }
      this.kbActive = true;
    } else if (k === 'Space' || k === 'KeyZ' || k === 'Enter') {
      this.kbActive = true;
      const [r, c] = this.cursor;
      // held while moving, the key keeps doing what this press did: fill, or in MARK mode mark / unmark
      this.held = this.mode === 'fill' ? 'fill' : this.state[r][c] === MARKED ? 'unmark' : 'mark';
      if (this.mode === 'mark') this.toggleMark(r, c);
      else if (this.state[r][c] === EMPTY) this.apply(r, c, 'fill');
    } else if (k === 'KeyX') {
      this.kbActive = true;
      this.toggleMark(...this.cursor);
    } else return;
    this.drawCursor();
  }

  private toggleMark(r: number, c: number): void {
    const s = this.state[r][c];
    if (s === EMPTY) this.apply(r, c, 'mark');
    else if (s === MARKED) this.apply(r, c, 'unmark');
  }

  private drawCursor(): void {
    const [r, c] = this.cursor;
    this.view.cursor(r, c, !this.locked, this.kbActive);
  }

  // ---------------------------------------------------------------- rules

  private apply(r: number, c: number, action: 'fill' | 'mark' | 'unmark'): void {
    const s = this.state[r][c];
    const rect = this.view.rects[r][c];
    const cx = rect.x, cy = rect.y;
    if (action === 'mark') {
      if (s !== EMPTY) return;
      this.state[r][c] = MARKED;
      this.sfxAt('mark', cx, { volume: 0.45 });
    } else if (action === 'unmark') {
      if (s !== MARKED) return;
      this.state[r][c] = EMPTY;
      this.sfxAt('mark', cx, { volume: 0.35, rate: 0.8 });
    } else {
      if (s !== EMPTY) return;
      if (this.sol[r][c]) {
        this.state[r][c] = FILLED;
        this.view.fill(r, c);
        this.addScore(5);
        // Quick runs of fills (a drag) climb in pitch.
        const now = this.time.now;
        this.fillRun = now - this.lastFillAt < 450 ? Math.min(10, this.fillRun + 1) : 0;
        this.lastFillAt = now;
        this.sfxAt('fill', cx, { volume: 0.45, rate: 1 + this.fillRun * 0.04 });
        this.checkLines(r, c);
      } else {
        this.state[r][c] = MISTAKE;
        this.mistakes++;
        this.drag = null;
        rect.setFillStyle(0x5a1020);
        this.timeLeft = Math.max(0, this.timeLeft - PENALTY);
        popup(this, cx, cy - 20, `-${PENALTY}s`, '#ec3013', 26);
        burst(this, cx, cy, COLORS.red, 14, 220);
        shake(this, 0.008, 160);
        this.flashLocal(COLORS.red, 0.22);
        this.sfxAt('wrong', cx, { volume: 0.6 });
        this.tweens.add({ targets: rect, angle: 8, duration: 50, yoyo: true, repeat: 2 });
        this.refreshInfo();
      }
    }
    this.drawMarks();
  }

  private drawMarks(): void {
    this.view.drawMarks(this.state);
  }

  private checkLines(r: number, c: number): void {
    if (!this.rowDone[r] && this.sol[r].every((v, x) => !v || this.state[r][x] === FILLED)) this.completeLine('r', r);
    if (!this.colDone[c] && this.sol.every((row, y) => !row[c] || this.state[y][c] === FILLED)) this.completeLine('c', c);
    if (this.sol.every((row, y) => row.every((v, x) => !v || this.state[y][x] === FILLED))) this.solved();
  }

  /** Greys the clue, auto-crosses the rest of the line and rewards it. */
  private completeLine(axis: 'r' | 'c', i: number, quiet = false): void {
    if (axis === 'r') this.rowDone[i] = true; else this.colDone[i] = true;
    for (let j = 0; j < this.n; j++) {
      const [r, c] = axis === 'r' ? [i, j] : [j, i];
      if (this.state[r][c] === EMPTY) this.state[r][c] = MARKED;
    }
    this.drawMarks();
    this.view.lineDone(axis, i, this.sol, quiet);
    if (quiet) return;
    this.addScore(20);
    this.sfx('line', { volume: 0.5 });
  }

  private solved(): void {
    this.locked = true;
    this.drag = null;
    const P = PUZZLES[this.idx];
    const n = this.n;
    const bonus = 100 * n + (this.mistakes === 0 ? 300 : 0);
    this.sfx('solved', { volume: 0.8, exact: true });
    if (this.mistakes === 0) this.time.delayedCall(450, () => this.sfx('perfect', { volume: 0.6 }));
    this.flashLocal(0xffffff, 0.3);
    shake(this, 0.006, 200);

    // reveal the coloured picture, its name under it (landscape: in the side column)
    const { x: cx, y: cy } = this.view.reveal(P, upper(loc(P.name)) + '!');
    this.infoChip.setText(this.mistakes === 0 ? t('perfect') : t('solved')).setTextColor(this.mistakes === 0 ? '#5dff7a' : '#f3f2f2');
    this.time.delayedCall(500, () => this.addScore(bonus, cx, cy));

    this.time.delayedCall(2400, () => {
      if (this.idx >= PUZZLES.length - 1) {
        const tb = Math.ceil(this.timeLeft) * 5;
        this.addScore(tb);
        this.endGame({ win: true, title: t('allDone'), delay: 200 });
        return;
      }
      this.idx++;
      this.buildPuzzle();
    });
  }

  private refreshInfo(): void {
    this.infoChip.setText(`${t('mistakes')}: ${this.mistakes}`).setTextColor(this.mistakes ? '#ff8080' : '#f3f2f2');
  }

  private showTime(): number {
    const secs = Math.max(0, Math.ceil(this.timeLeft));
    this.hud.setRight(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`);
    return secs;
  }

  updateGame(_time: number, delta: number): void {
    if (this.locked) return;
    this.timeLeft -= delta / 1000;
    const secs = this.showTime();
    if (secs <= 10 && secs > 0 && secs !== this.lastWarn) {
      this.lastWarn = secs;
      this.sfx('warn', { volume: secs <= 3 ? 0.6 : 0.45, rate: secs <= 3 ? 1.15 : 1 });
    }
    if (this.timeLeft <= 0) {
      this.locked = true;
      this.drag = null;
      // show the answer
      for (let r = 0; r < this.n; r++) for (let c = 0; c < this.n; c++) {
        if (this.sol[r][c] && this.state[r][c] !== FILLED) this.view.rects[r][c].setFillStyle(0x8b5cff, 0.6);
      }
      shake(this, 0.012, 300);
      this.flashLocal(COLORS.red, 0.3);
      this.sfx('timeup', { volume: 0.7 });
      this.endGame({ title: t('timeUp'), delay: 1300 });
    }
  }
}
