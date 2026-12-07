import Phaser from 'phaser';
import { ArcadeScene, SkinButton, burst, shake, flash, popup, txt, t, storage, hudChip, HudChip, HUD_MARGIN, HUD_GAP, showKeyHelp } from '@core';
import { generate, rowOf, colOf, boxOf, candidates, popcount } from './generator';
import { SudokuView, SudokuPad, unitsDone, type Layout } from './board';
import { DIFF_COLORS, DIFF_W, DIFF_H } from './theme';

const MAX_MISTAKES = 3;
const HINTS = 3;

interface Diff { key: string; givens: number; base: number; par: number; mult: number; color: number }
const DIFFS: Diff[] = [
  { key: 'easy', givens: 38, base: 300, par: 360, mult: 1, color: DIFF_COLORS[0] },
  { key: 'medium', givens: 32, base: 600, par: 540, mult: 2, color: DIFF_COLORS[1] },
  { key: 'hard', givens: 27, base: 1000, par: 780, mult: 3, color: DIFF_COLORS[2] },
  { key: 'expert', givens: 24, base: 1600, par: 1020, mult: 4, color: DIFF_COLORS[3] },
];

type Phase = 'select' | 'play' | 'between';

export class PlayScene extends ArcadeScene {
  private phase: Phase = 'select';
  private diff = 0;
  private puzzleNo = 1;
  private grid: number[] = [];
  private given: boolean[] = [];
  private hinted: boolean[] = [];
  private solution: number[] = [];
  private notes: number[] = [];
  private sel = 40;
  private notesMode = false;
  private mistakes = 0;
  private hintsLeft = HINTS;
  private hintsUsed = 0;
  private puzzleTime = 0;
  private lastSec = -1;

  /** The grid's drawing (board.ts): frame, cells, digits, notes; the menu's backdrop uses it too. */
  view!: SudokuView;
  /** The tools row and the digit keys (board.ts). */
  pad!: SudokuPad;
  private L!: Layout;
  private timerText!: HudChip;
  private mistakeText!: HudChip;
  private infoText!: HudChip;
  private selectLayer: Phaser.GameObjects.GameObject[] = [];
  private selectButtons: SkinButton[] = [];
  private selectFocus = 0;

  createGame(): void {
    this.phase = 'select'; this.diff = 0; this.puzzleNo = 1; this.sel = 40; this.notesMode = false;
    this.mistakes = 0; this.hintsLeft = HINTS; this.hintsUsed = 0; this.puzzleTime = 0; this.lastSec = -1;
    this.grid = []; this.given = []; this.hinted = []; this.solution = []; this.notes = [];
    this.selectLayer = []; this.selectButtons = []; this.selectFocus = 0;

    this.view = new SudokuView(this);
    this.L = this.view.L;
    this.pad = new SudokuPad(this, this.L);
    // the clock, the puzzle number and the mistakes (portrait: the HUD's second row; landscape:
    // atop the side column), placed by placeChips()
    this.timerText = hudChip(this, HUD_MARGIN, this.L.chipsY, { text: '0:00', color: '#ffd23f', minWidth: 96 });
    this.mistakeText = hudChip(this, 720 - HUD_MARGIN, this.L.chipsY, { align: 'right', color: '#ff7a7a' });
    this.infoText = hudChip(this, 360, this.L.chipsY, { align: 'center', color: '#d4d8f0' });
    this.setGameVisible(false);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onPointer(p));
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => this.onKey(e));
    this.hud.setRight('');
    this.hud.setCenter('');
    this.showSelect();
  }

  // ---------------------------------------------------------------- difficulty select

  /** Where difficulty i's button sits: a column in portrait, a 2 x 2 grid in landscape. */
  private selectPos(i: number): { x: number; y: number } {
    if (this.L.land) return { x: 640 + (i % 2 ? 1 : -1) * 250, y: 280 + Math.floor(i / 2) * 170 };
    return { x: 360, y: 380 + i * 180 };
  }

  private showSelect(): void {
    this.phase = 'select';
    const land = this.L.land;
    const title = txt(this, land ? 640 : 360, land ? 150 : 230, t('chooseDiff'), { title: true, size: 30, color: '#ffd23f' });
    this.selectLayer.push(title);
    DIFFS.forEach((d, i) => {
      const { x, y } = this.selectPos(i);
      const b = new SkinButton(this, x, y, t(d.key), () => this.pickDiff(i), { width: DIFF_W, height: DIFF_H, size: 38, color: d.color, sfx: '' });
      const best = storage.get<number>(`sudoku-time-${i}`, 0);
      b.setSub(`${d.givens} ${t('clues')} · ${t('bestTime')}: ${best ? this.fmt(best) : '-'}`, { size: 20 });
      b.setDepth(6).setScale(0);
      this.tweens.add({ targets: b, scale: 1, duration: 320, delay: i * 80, ease: 'Back.easeOut' });
      this.selectLayer.push(b);
      this.selectButtons.push(b);
    });
    // the keys line only where there is a keyboard (touch screens tap the buttons)
    const keys = this.sys.game.device.input.touch ? '' : `\n${t('keysSelect')}`;
    const note = txt(this, land ? 640 : 360, land ? 600 : 1110, `${t('runInfo')}${keys}`, { size: 26, color: '#e8eaff', wrap: land ? 900 : 640 });
    this.selectLayer.push(note);
    this.moveRing();
  }

  /** The keyboard's focus: the focused difficulty wears the hover face. */
  private moveRing(): void {
    this.selectButtons.forEach((b, i) => b.setHighlight(i === this.selectFocus));
  }

  private pickDiff(i: number): void {
    if (this.phase !== 'select') return;
    this.diff = i;
    this.selectLayer.forEach((o) => o.destroy());
    this.selectLayer = []; this.selectButtons = [];
    this.sfx('start', { volume: 0.6 });
    this.setGameVisible(true);
    // desktop: the keys, once per browser (landscape: at the foot of the side column)
    showKeyHelp(this, this.L.land ? { x: this.L.col, maxW: 540, bottom: 14 } : {});
    this.newPuzzle();
  }

  private setGameVisible(v: boolean): void {
    this.view.setVisible(v);
    this.pad.setVisible(v);
    for (const o of [this.timerText, this.mistakeText, this.infoText]) o.setVisible(v);
  }

  // ---------------------------------------------------------------- round flow

  private newPuzzle(): void {
    const d = DIFFS[this.diff];
    const p = generate(d.givens);
    this.grid = p.puzzle.slice();
    this.solution = p.solution;
    this.given = this.grid.map((v) => v > 0);
    this.hinted = new Array(81).fill(false);
    this.notes = new Array(81).fill(0);
    this.mistakes = 0; this.hintsLeft = HINTS; this.hintsUsed = 0; this.puzzleTime = 0; this.lastSec = -1;
    this.notesMode = false;
    this.sel = this.grid.findIndex((v) => v === 0);
    if (this.sel < 0) this.sel = 40;
    this.phase = 'play';
    this.hud.setCenter(t(d.key));
    this.infoText.setText(`${t('puzzle')} ${this.puzzleNo}`);
    this.view.popIn();
    this.refresh();
  }

  private refresh(): void {
    const selVal = this.sel >= 0 ? this.grid[this.sel] : 0;
    this.view.paint({ grid: this.grid, given: this.given, hinted: this.hinted, notes: this.notes, sel: this.sel });
    this.pad.update(this.grid, selVal, this.notesMode, this.hintsLeft);
    this.mistakeText.setText(`${t('mistakes')} ${this.mistakes}/${MAX_MISTAKES}`);
    this.placeChips();
  }

  /**
   * Portrait: the clock left, the mistakes right and the puzzle number in the middle (EN
   * "MISTAKES 0/3" is wide: the number moves left of centre when the two would touch).
   * Landscape: the three in a row centred atop the side column.
   */
  private placeChips(): void {
    const L = this.L, y = L.chipsY;
    if (L.land) {
      const w = this.timerText.chipWidth + this.infoText.chipWidth + this.mistakeText.chipWidth + HUD_GAP * 2;
      let x = L.col - w / 2;
      for (const c of [this.timerText, this.infoText, this.mistakeText]) { c.setAnchor(x, y, 'left'); x += c.chipWidth + HUD_GAP; }
      return;
    }
    const x = Math.min(360, this.mistakeText.left - 10 - this.infoText.chipWidth / 2);
    this.infoText.setAnchor(Math.max(this.timerText.right + 10 + this.infoText.chipWidth / 2, x), y);
  }

  // ---------------------------------------------------------------- input

  private onPointer(p: Phaser.Input.Pointer): void {
    if (this.phase !== 'play' || this.isOver) return;
    // the tools row and the digit keys
    const pad = this.pad;
    if (pad.notes.contains(p.x, p.y)) { pad.tap(pad.notes); this.toggleNotes(); return; }
    if (pad.erase.contains(p.x, p.y)) { pad.tap(pad.erase); this.erase(); return; }
    if (pad.hint.contains(p.x, p.y)) { pad.tap(pad.hint); this.useHint(); return; }
    const k = pad.keyAt(p.x, p.y);
    if (k >= 0) { pad.press(k, this.grid[this.sel] ?? 0); this.input_(k + 1); return; }
    const i = this.view.cellAt(p.x, p.y);
    if (i < 0) return;
    if (i !== this.sel) this.sfx('move', { volume: 0.35 });
    this.sel = i;
    this.refresh();
  }

  private onKey(e: KeyboardEvent): void {
    if (this.isOver) return;
    if (this.phase === 'select') {
      if (['ArrowUp', 'KeyW', 'ArrowLeft', 'KeyA'].includes(e.code)) { this.selectFocus = (this.selectFocus + 3) % 4; this.moveRing(); this.sfx('move', { volume: 0.35 }); }
      else if (['ArrowDown', 'KeyS', 'ArrowRight', 'KeyD'].includes(e.code)) { this.selectFocus = (this.selectFocus + 1) % 4; this.moveRing(); this.sfx('move', { volume: 0.35 }); }
      else if (e.code === 'Enter' || e.code === 'Space') this.pickDiff(this.selectFocus);
      else if (/^Digit[1-4]$|^Numpad[1-4]$/.test(e.code)) this.pickDiff(Number(e.code.slice(-1)) - 1);
      return;
    }
    if (this.phase !== 'play') return;
    const r = rowOf(this.sel), c = colOf(this.sel);
    let moved = -1;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') moved = ((r + 8) % 9) * 9 + c;
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') moved = ((r + 1) % 9) * 9 + c;
    else if (e.code === 'ArrowLeft' || e.code === 'KeyA') moved = r * 9 + (c + 8) % 9;
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') moved = r * 9 + (c + 1) % 9;
    if (moved >= 0) {
      this.sel = moved;
      this.sfx('move', { volume: 0.3 });
      this.refresh();
      return;
    }
    const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (m) { this.pad.press(Number(m[1]) - 1, this.grid[this.sel]); this.input_(Number(m[1])); return; }
    if (e.code === 'KeyN' || e.code === 'Space') { this.pad.tap(this.pad.notes); this.toggleNotes(); }
    else if (e.code === 'KeyH') { this.pad.tap(this.pad.hint); this.useHint(); }
    else if (e.code === 'Backspace' || e.code === 'Delete' || e.code === 'Digit0' || e.code === 'Numpad0' || e.code === 'KeyX') { this.pad.tap(this.pad.erase); this.erase(); }
  }

  private toggleNotes(): void {
    this.notesMode = !this.notesMode;
    this.sfx('toggle', { volume: 0.5 });
    this.refresh();
  }

  private erase(): void {
    const i = this.sel;
    if (this.given[i] || this.grid[i] || !this.notes[i]) { this.sfx('nope', { volume: 0.35 }); return; }
    this.notes[i] = 0;
    this.sfx('erase', { volume: 0.5 });
    this.refresh();
  }

  private input_(d: number): void {
    if (this.phase !== 'play' || this.isOver) return;
    const i = this.sel;
    if (this.given[i] || this.grid[i]) {
      // filled cell: just highlight that digit elsewhere
      this.sfx('nope', { volume: 0.3 });
      return;
    }
    if (this.notesMode) {
      this.notes[i] ^= 1 << d;
      this.sfx('note', { volume: 0.4 });
      this.refresh();
      return;
    }
    if (d === this.solution[i]) this.place(i, d, false);
    else this.mistake(i, d);
  }

  private place(i: number, d: number, byHint: boolean): void {
    this.grid[i] = d;
    if (byHint) this.hinted[i] = true;
    // clear this digit from notes in the row, column and box
    for (let k = 0; k < 81; k++) {
      if (rowOf(k) === rowOf(i) || colOf(k) === colOf(i) || boxOf(k) === boxOf(i)) this.notes[k] &= ~(1 << d);
    }
    const { x, y } = this.view.pos(i);
    this.refresh();
    this.view.land(i, byHint);
    if (!byHint) this.addScore(5 * DIFFS[this.diff].mult, x, y - 30);
    this.sfxAt(byHint ? 'hint' : 'place', x, { volume: 0.55 });

    // completed units
    const units = unitsDone(this.grid, i);
    // the units the last digit completes are paid too, before the board's own bonus
    if (units.length && !byHint) this.addScore(25 * units.length * DIFFS[this.diff].mult);
    if (this.grid.every((v) => v)) { this.solved(); return; }
    if (units.length) {
      units.forEach((u, n) => this.view.wave(u, i, n * 120));
      this.sfx('unit', { volume: 0.5 });
    }
    // a digit fully placed
    if (this.grid.filter((v) => v === d).length === 9) this.pad.cheer(d);
  }

  private mistake(i: number, d: number): void {
    this.mistakes++;
    const { x, y } = this.view.pos(i), k = this.view.k, cell = this.L.cell;
    const ghost = this.add.text(x, y + 3 * k, String(d), {
      fontFamily: '"Press Start 2P", monospace', fontSize: `${Math.round(38 * k)}px`, color: '#ff4040', stroke: '#000', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(6);
    this.tweens.add({ targets: ghost, x: { from: x - 8, to: x + 8 }, duration: 50, yoyo: true, repeat: 3 });
    this.tweens.add({ targets: ghost, alpha: 0, delay: 650, duration: 300, onComplete: () => ghost.destroy() });
    const r = this.add.rectangle(x, y, cell - 4, cell - 4, 0xff2020, 0.5).setDepth(4);
    this.tweens.add({ targets: r, alpha: 0, duration: 700, onComplete: () => r.destroy() });
    shake(this, 0.008, 160);
    flash(this, 0xff2020, 120, 0.2);
    this.sfxAt('error', x, { volume: 0.6 });
    this.refresh();
    this.tweens.add({ targets: this.mistakeText, scale: 1.35, duration: 120, yoyo: true });
    if (this.mistakes >= MAX_MISTAKES) {
      this.phase = 'between';
      // reveal the solution in red so the player sees what was missing
      for (let n = 0; n < 81; n++) if (!this.grid[n]) {
        this.view.digits[n].setText(String(this.solution[n])).setColor('#ff7a7a').setAlpha(0);
        this.tweens.add({ targets: this.view.digits[n], alpha: 0.8, delay: (rowOf(n) + colOf(n)) * 20, duration: 200 });
      }
      this.sfx('fail', { volume: 0.6 });
      shake(this, 0.015, 300);
      this.endGame({ title: t('tooMany'), delay: 1600 });
    }
  }

  private useHint(): void {
    if (this.phase !== 'play') return;
    if (this.hintsLeft <= 0) { this.sfx('nope', { volume: 0.4 }); this.tweens.add({ targets: this.pad.badge, scale: 1.3, duration: 80, yoyo: true }); return; }
    let i = this.sel;
    if (this.grid[i]) {
      // the empty cell with the fewest candidates
      let best = -1, bc = 10;
      for (let k = 0; k < 81; k++) if (!this.grid[k]) {
        const c = popcount(candidates(this.grid, k));
        if (c < bc) { bc = c; best = k; }
      }
      i = best;
    }
    if (i < 0) return;
    this.hintsLeft--; this.hintsUsed++;
    this.sel = i;
    flash(this, 0xffd23f, 100, 0.15);
    burst(this, this.pad.hint.x, this.pad.hint.y, [0xffd23f, 0xffffff], 6, 120);
    this.place(i, this.solution[i], true);
  }

  private solved(): void {
    this.phase = 'between';
    const d = DIFFS[this.diff];
    const secs = Math.floor(this.puzzleTime);
    const timeBonus = Math.max(0, d.par - secs) * d.mult;
    const hintCut = Math.round(d.base * 0.15 * this.hintsUsed);
    const mistakeCut = Math.round(d.base * 0.1 * this.mistakes);
    const gain = Math.max(50, d.base + timeBonus - hintCut - mistakeCut);
    const bestKey = `sudoku-time-${this.diff}`;
    const prev = storage.get<number>(bestKey, 0);
    if (!prev || secs < prev) storage.set(bestKey, secs);

    this.view.bounce();
    this.view.wave(Array.from({ length: 81 }, (_, k) => k), this.sel, 0);
    this.sfx('solved', { volume: 0.7, exact: true });
    const L = this.L, cx = L.x0 + 4.5 * L.cell, cy = L.y0 + 4.5 * L.cell;
    this.time.delayedCall(350, () => {
      burst(this, cx, cy, [0xffd23f, 0x5ee8ff, 0xff4fa3, 0x5dff7a], 60, 520);
      shake(this, 0.006, 200);
    });
    this.addScore(gain);
    const banner = txt(this, cx, cy - 40, t('solved'), { title: true, size: 44, color: '#5dff7a', strokeThickness: 10 }).setDepth(50).setScale(0);
    const detail = txt(this, cx, cy + 40, `${t('time')} ${this.fmt(secs)}  +${gain}`, { title: true, size: 22, color: '#ffd23f' }).setDepth(50).setAlpha(0);
    this.tweens.add({ targets: banner, scale: 1, duration: 420, ease: 'Back.easeOut' });
    this.tweens.add({ targets: detail, alpha: 1, delay: 300, duration: 300 });
    popup(this, cx, cy + 100, `+${gain}`, '#5dff7a', 30);

    const last = this.diff >= DIFFS.length - 1;
    this.time.delayedCall(2400, () => {
      banner.destroy(); detail.destroy();
      if (last) {
        this.endGame({ win: true, title: t('allSolved') });
        return;
      }
      this.diff++;
      this.puzzleNo++;
      this.sfx('start', { volume: 0.6 });
      this.newPuzzle();
    });
  }

  private fmt(s: number): string {
    const m = Math.floor(s / 60), r = Math.floor(s % 60);
    return `${m}:${String(r).padStart(2, '0')}`;
  }

  updateGame(_time: number, delta: number): void {
    if (this.phase !== 'play') return;
    this.puzzleTime += delta / 1000;
    const s = Math.floor(this.puzzleTime);
    if (s !== this.lastSec) { this.lastSec = s; this.timerText.setText(this.fmt(s)); if (this.L.land) this.placeChips(); }
  }
}
