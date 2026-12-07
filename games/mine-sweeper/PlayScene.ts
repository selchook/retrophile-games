import Phaser from 'phaser';
import { ArcadeScene, SkinButton, TouchFace, burst, shake, popup, txt, t, rng, storage, hudChip, HudChip, HUD_MARGIN, HUD_ROW2_Y, showKeyHelp } from '@core';
import { MineView, OB } from './board';
import { DIFF_COLORS, DIFF_SIZES } from './theme';

export { OB };

const PENALTY = 15;       // seconds lost per mine hit

interface Diff { cols: number; rows: number; mines: number; time: number; mult: number; grow: number }
const DIFFS: Diff[] = [
  { cols: 8, rows: 10, mines: 10, time: 180, mult: 1, grow: 1 },
  { cols: 8, rows: 12, mines: 16, time: 240, mult: 2, grow: 2 },
  { cols: 8, rows: 12, mines: 22, time: 300, mult: 3, grow: 2 },
];
const DIFF_KEYS = ['easy', 'medium', 'hard'];

/**
 * Best clear times are kept per field layout (columns × rows and mine count), so a field with more
 * mines never competes with the 10-mine opener. Fields of the same layout share one record, whichever
 * difficulty dealt them (MEDIUM's field 4 is HARD's field 1: 8×12 with 22 mines).
 */
function bestKey(cols: number, rows: number, mines: number): string {
  return `ms-best-${cols}x${rows}-${mines}`;
}

/**
 * Saves before 1.0.1 kept one best per difficulty (`ms-best-0..2`). Field 1 nearly always set it,
 * so it becomes that difficulty's field-1 record unless that record already exists.
 */
function migrateBestTimes(): void {
  DIFFS.forEach((d, i) => {
    const old = storage.get<number>(`ms-best-${i}`, 0);
    if (!old) return;
    const key = bestKey(d.cols, d.rows, d.mines);
    if (!storage.get<number>(key, 0)) storage.set(key, old);
    storage.set(`ms-best-${i}`, 0);
  });
}

type Phase = 'select' | 'play' | 'between' | 'over';

export class PlayScene extends ArcadeScene {
  private phase: Phase = 'select';
  private diff = 0;
  private level = 1;
  /** The field as the rules see it (columns x rows of DIFFS); the view may lay it on its side. */
  private cols = 8;
  private rows = 10;
  private mineCount = 10;
  private view!: MineView;
  private mines: boolean[] = [];
  private adj: number[] = [];
  private open: boolean[] = [];
  private flags: boolean[] = [];
  private blown: boolean[] = [];
  private selectLayer: Phaser.GameObjects.GameObject[] = [];
  private selectButtons: SkinButton[] = [];
  private selectFocus = 0;
  private seeded = false;
  private timeLeft = 0;
  private boardTime = 0;
  private flagMode = false;
  private modeBtn!: TouchFace;
  private cursor = 0;
  private showCursor = false;
  private downCell = -1;
  private downX = 0;
  private downY = 0;
  private longPressed = false;
  private pressTimer?: Phaser.Time.TimerEvent;
  private timerChip!: HudChip;
  private mineChip!: HudChip;
  private infoText!: Phaser.GameObjects.Text;
  private lastTick = 0;
  private stun = 0;

  createGame(): void {
    this.phase = 'select'; this.diff = 0; this.level = 1; this.seeded = false; this.flagMode = false;
    this.cursor = 0; this.showCursor = false; this.downCell = -1; this.longPressed = false; this.pressTimer = undefined;
    this.selectLayer = []; this.selectButtons = []; this.selectFocus = 0; this.lastTick = 0; this.stun = 0;
    this.timeLeft = 0; this.boardTime = 0;
    this.mines = []; this.adj = []; this.open = []; this.flags = []; this.blown = [];
    this.input.mouse?.disableContextMenu();
    migrateBestTimes();

    this.view = new MineView(this);
    const L = this.view.L;

    // the clock and the mines left: the HUD's second row in portrait, the side column in landscape
    const cy = L.land ? L.chipsY : HUD_ROW2_Y;
    this.timerChip = hudChip(this, L.land ? L.col - 8 : HUD_MARGIN, cy, { align: L.land ? 'right' : 'left', icon: 'ob', iconFrame: OB.hourglass, iconSize: 32, text: '0:00', color: '#ffd23f', minWidth: 150 });
    this.timerChip.icon?.setTint(0xffd23f);
    this.mineChip = hudChip(this, L.land ? L.col + 8 : 720 - HUD_MARGIN, cy, { align: L.land ? 'left' : 'right', icon: 'ob', iconFrame: OB.bomb, iconSize: 32, text: '0', color: '#ff5a5a', minWidth: 110 });
    this.infoText = txt(this, L.infoX, L.infoY, '', { size: 24, color: '#c8ccff', wrap: L.infoW }).setDepth(9);

    // DIG / FLAG: one button whose art is the mode in use (a shovel on indigo, a flag on red)
    this.modeBtn = new TouchFace(this, L.modeX, L.modeY, { texture: 'ms-dig', color: 0x4c54a6, radius: L.modeR, depth: 20 });
    this.modeBtn.disc.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.toggleMode());
    this.modeBtn.setVisible(false);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.downCell >= 0 && Phaser.Math.Distance.Between(p.x, p.y, this.downX, this.downY) > 36) this.cancelPress();
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.onUp(p));
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => this.onKey(e));

    this.hud.setCenter('');
    this.updateHud();
    this.showSelect();
  }

  // ---------- difficulty select ----------

  /** Difficulty i's button: a column in portrait, a row of three in landscape. */
  private selectPos(i: number): { x: number; y: number } {
    return this.view.L.land ? { x: 640 + (i - 1) * 400, y: 330 } : { x: 360, y: 430 + i * 210 };
  }

  private showSelect(): void {
    this.phase = 'select';
    const land = this.view.L.land;
    this.timerChip.setVisible(false); this.mineChip.setVisible(false);
    const title = txt(this, land ? 640 : 360, land ? 190 : 260, t('chooseDiff'), { title: true, size: 32, color: '#ffd23f' }).setDepth(20);
    this.selectLayer.push(title);
    const size = DIFF_SIZES[land ? 1 : 0];
    DIFFS.forEach((d, i) => {
      const { x, y } = this.selectPos(i);
      const b = new SkinButton(this, x, y, t(DIFF_KEYS[i]), () => this.pickDiff(i), { width: size.w, height: size.h, size: 32, color: DIFF_COLORS[i], sfx: '' });
      // the field as it will appear: on its side in landscape
      const [w, h] = land ? [d.rows, d.cols] : [d.cols, d.rows];
      b.setSub(`${w}×${h} · ${d.mines} ${t('mines')}`, { size: 20 });
      b.setDepth(20).setScale(0);
      this.tweens.add({ targets: b, scale: 1, duration: 320, delay: i * 90, ease: 'Back.easeOut' });
      const best = storage.get<number>(bestKey(d.cols, d.rows, d.mines), 0);
      const info = txt(this, x, y + 76, `${t('bestTime')}: ${best ? this.fmt(best) : t('none')}`, { size: 22, color: '#c8ccff' }).setDepth(20);
      this.selectLayer.push(b, info);
      this.selectButtons.push(b);
    });
    // the keys line only where there is a keyboard (touch screens tap the buttons)
    const keys = this.sys.game.device.input.touch ? '' : `\n${t('keysHint')}`;
    const hint = txt(this, land ? 640 : 360, land ? 540 : 1060, `${t('firstSafe')}${keys}`, { size: 26, color: '#f3f2f2' }).setDepth(20);
    this.selectLayer.push(hint);
    this.selectFocus = 0;
    this.moveSelectRing();
  }

  /** The keyboard's focus: the focused difficulty wears the hover face. */
  private moveSelectRing(): void {
    this.selectButtons.forEach((b, i) => b.setHighlight(i === this.selectFocus));
  }

  private pickDiff(i: number): void {
    if (this.phase !== 'select') return;
    this.diff = i;
    this.selectLayer.forEach((o) => o.destroy());
    this.selectLayer = []; this.selectButtons = [];
    this.timerChip.setVisible(true); this.mineChip.setVisible(true);
    this.modeBtn.setVisible(true);
    this.sfx('pick', { volume: 0.6 });
    // desktop: the keys, once per browser (landscape: at the foot of the side column)
    const L = this.view.L;
    showKeyHelp(this, L.land ? { x: L.col, maxW: 380, bottom: 16 } : {});
    this.buildBoard();
  }

  // ---------- board ----------

  private buildBoard(): void {
    const d = DIFFS[this.diff];
    this.cols = d.cols; this.rows = d.rows;
    const n = this.cols * this.rows;
    this.mineCount = Math.min(Math.floor(n * 0.3), d.mines + (this.level - 1) * d.grow);
    this.timeLeft = Math.max(d.time * 0.55, d.time - (this.level - 1) * 10);
    this.boardTime = 0;
    this.seeded = false;
    this.stun = 0;
    this.mines = new Array(n).fill(false);
    this.adj = new Array(n).fill(0);
    this.open = new Array(n).fill(false);
    this.flags = new Array(n).fill(false);
    this.blown = new Array(n).fill(false);
    this.view.build(this.cols, this.rows);
    this.cursor = this.view.at(Math.floor(this.view.rows / 2), Math.floor(this.view.cols / 2));
    this.moveCursor();
    this.phase = 'play';
    this.infoText.setText(t('firstSafe'));
    this.updateHud();
  }

  /** Square i's centre on screen (the finale recipe taps through it). */
  private cellPos(i: number): { x: number; y: number } {
    return this.view.pos(i);
  }

  private neighbors(i: number): number[] {
    const r = Math.floor(i / this.cols), c = i % this.cols, out: number[] = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && cc >= 0 && rr < this.rows && cc < this.cols) out.push(rr * this.cols + cc);
    }
    return out;
  }

  /** Mines are placed on the first reveal, never on or around the first cell. */
  private seed(first: number): void {
    const n = this.cols * this.rows;
    const banned = new Set([first, ...this.neighbors(first)]);
    const pool = rng.shuffle([...Array(n).keys()].filter((i) => !banned.has(i)));
    pool.slice(0, this.mineCount).forEach((i) => (this.mines[i] = true));
    for (let i = 0; i < n; i++) this.adj[i] = this.neighbors(i).filter((j) => this.mines[j]).length;
    this.seeded = true;
    this.infoText.setText('');
  }

  // ---------- input ----------

  private onDown(p: Phaser.Input.Pointer): void {
    if (this.phase !== 'play') return;
    const i = this.view.cellAt(p.x, p.y);
    if (i < 0) return;
    if (p.rightButtonDown()) { this.toggleFlag(i); return; }
    this.downCell = i; this.downX = p.x; this.downY = p.y; this.longPressed = false;
    this.view.covers[i].setTint(0xc8ccff);
    this.pressTimer?.remove();
    this.pressTimer = this.time.delayedCall(380, () => {
      if (this.downCell !== i || this.phase !== 'play') return;
      this.longPressed = true;
      this.toggleFlag(i);
    });
  }

  private cancelPress(): void {
    if (this.downCell >= 0) this.view.covers[this.downCell]?.clearTint();
    this.downCell = -1;
    this.pressTimer?.remove();
  }

  private onUp(p: Phaser.Input.Pointer): void {
    const i = this.downCell;
    const long = this.longPressed;
    this.cancelPress();
    if (this.phase !== 'play' || i < 0 || long || p.rightButtonReleased()) return;
    if (this.view.cellAt(p.x, p.y) !== i) return;
    this.showCursor = false; this.cursor = i; this.moveCursor();
    if (this.flagMode && !this.open[i]) this.toggleFlag(i);
    else this.reveal(i);
  }

  private onKey(e: KeyboardEvent): void {
    if (this.phase === 'select') {
      const land = this.view.L.land;
      const back = land ? ['ArrowLeft', 'KeyA', 'ArrowUp', 'KeyW'] : ['ArrowUp', 'KeyW', 'ArrowLeft', 'KeyA'];
      const fwd = land ? ['ArrowRight', 'KeyD', 'ArrowDown', 'KeyS'] : ['ArrowDown', 'KeyS', 'ArrowRight', 'KeyD'];
      if (e.code === 'Digit1' || e.code === 'Numpad1') this.pickDiff(0);
      else if (e.code === 'Digit2' || e.code === 'Numpad2') this.pickDiff(1);
      else if (e.code === 'Digit3' || e.code === 'Numpad3') this.pickDiff(2);
      else if (back.includes(e.code)) { this.selectFocus = (this.selectFocus + 2) % 3; this.moveSelectRing(); this.sfx('move', { volume: 0.45 }); }
      else if (fwd.includes(e.code)) { this.selectFocus = (this.selectFocus + 1) % 3; this.moveSelectRing(); this.sfx('move', { volume: 0.45 }); }
      else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyZ') this.pickDiff(this.selectFocus);
      return;
    }
    if (this.phase !== 'play') return;
    // the cursor moves the way the arrow points on screen (landscape lays the field on its side)
    const V = this.view;
    let [r, c] = V.rc(this.cursor);
    switch (e.code) {
      case 'ArrowLeft': case 'KeyA': c = (c + V.cols - 1) % V.cols; break;
      case 'ArrowRight': case 'KeyD': c = (c + 1) % V.cols; break;
      case 'ArrowUp': case 'KeyW': r = (r + V.rows - 1) % V.rows; break;
      case 'ArrowDown': case 'KeyS': r = (r + 1) % V.rows; break;
      case 'Space': case 'KeyZ': case 'Enter':
        this.showCursor = true; this.moveCursor(); this.reveal(this.cursor); return;
      case 'KeyX': case 'KeyF':
        this.showCursor = true; this.moveCursor(); this.toggleFlag(this.cursor); return;
      case 'KeyM': case 'Tab':
        e.preventDefault(); this.toggleMode(); return;
      default: return;
    }
    this.cursor = V.at(r, c);
    this.showCursor = true;
    this.moveCursor();
    this.sfx('move', { volume: 0.3 });
  }

  private moveCursor(): void {
    this.view.cursor(this.cursor, this.showCursor && this.phase === 'play');
  }

  private toggleMode(): void {
    if (this.phase !== 'play') return;
    this.flagMode = !this.flagMode;
    this.modeBtn.setTexture(this.flagMode ? 'ms-flag' : 'ms-dig').setColor(this.flagMode ? 0xb3261e : 0x4c54a6).setHeld(this.flagMode);
    this.sfx('mode', { volume: 0.5 });
    this.tweens.add({ targets: this.modeBtn.root, scale: { from: 1.15, to: this.flagMode ? 0.94 : 1 }, duration: 220, ease: 'Back.easeOut' });
    burst(this, this.modeBtn.x, this.modeBtn.y, this.flagMode ? [0xec3013, 0xffffff] : [0x8c95e8, 0xffffff], 8, 110);
  }

  // ---------- actions ----------

  private toggleFlag(i: number): void {
    if (this.phase !== 'play' || this.open[i]) return;
    this.flags[i] = !this.flags[i];
    const { x } = this.cellPos(i);
    this.view.flag(i, this.flags[i]);
    if (this.flags[i]) this.sfxAt('flag', x, { volume: 0.5 });
    else this.sfxAt('unflag', x, { volume: 0.4 });
    this.updateHud();
  }

  private reveal(i: number): void {
    if (this.phase !== 'play' || this.stun > 0) return;
    if (this.flags[i]) { this.sfx('nope', { volume: 0.35 }); return; }
    if (!this.seeded) this.seed(i);
    if (this.open[i]) { this.chord(i); return; }
    if (this.mines[i]) { this.explode(i); return; }
    this.flood([i]);
  }

  /** Opening a satisfied number opens all its unflagged neighbours. */
  private chord(i: number): void {
    if (this.blown[i] || this.adj[i] === 0) return;
    const nb = this.neighbors(i);
    const marked = nb.filter((j) => this.flags[j] || this.blown[j]).length;
    if (marked !== this.adj[i]) {
      this.sfx('nope', { volume: 0.3 });
      // The number appears a moment after its cell opens (flood animation), so it can still be null.
      const num = this.view.nums[i];
      if (num) this.tweens.add({ targets: num, scale: { from: 1.3, to: 1 }, duration: 200 });
      return;
    }
    const todo = nb.filter((j) => !this.open[j] && !this.flags[j]);
    const bad = todo.find((j) => this.mines[j]);
    if (bad !== undefined) { this.explode(bad); return; }
    if (todo.length) this.flood(todo);
  }

  private flood(start: number[]): void {
    const dist = new Map<number, number>();
    const q: number[] = [];
    for (const s of start) if (!this.open[s] && !this.mines[s]) { dist.set(s, 0); q.push(s); }
    while (q.length) {
      const c = q.shift()!;
      if (this.adj[c] !== 0) continue;
      for (const j of this.neighbors(c)) {
        if (dist.has(j) || this.open[j] || this.flags[j] || this.mines[j]) continue;
        dist.set(j, dist.get(c)! + 1);
        q.push(j);
      }
    }
    const d = DIFFS[this.diff];
    let gained = 0;
    for (const [j, k] of dist) {
      this.open[j] = true;
      gained += 5 * d.mult;
      this.view.openSquare(j, this.adj[j], k * 35, dist.size > 6 && k % 3 === 0);
    }
    const at = this.cellPos(start[0]).x;
    if (dist.size > 1) this.sfxAt('flood', at, { volume: 0.4 + Math.min(0.3, dist.size / 80) });
    else this.sfxAt(rng.pick(['dig', 'dig2', 'dig3']), at, { volume: 0.5 });
    if (dist.size) {
      const first = this.cellPos(start[0]);
      this.addScore(gained, first.x, first.y - 30);
    }
    this.updateHud();
    if (this.checkWin()) this.boardClear();
  }

  private explode(i: number): void {
    const { x, y } = this.cellPos(i);
    this.open[i] = true;
    this.blown[i] = true;
    this.view.boom(i);
    shake(this, 0.022, 320);
    softFlash(this, 0xec3013);
    this.sfxAt('boom', x, { volume: 0.8 });
    this.time.delayedCall(180, () => this.sfx('penalty', { volume: 0.5 }));
    this.timeLeft = Math.max(0, this.timeLeft - PENALTY);
    const b = this.view.box;
    popup(this, Phaser.Math.Clamp(x, b.x - b.w / 2 + 100, b.x + b.w / 2 - 100), Math.max(200, y - 40), t('penalty'), '#ff5a5a', 30);
    this.tweens.add({ targets: this.timerChip, scale: { from: 1.3, to: 1 }, duration: 400, ease: 'Back.easeOut' });
    this.timerChip.setTextColor('#ff5a5a');
    this.addScore(-25 * DIFFS[this.diff].mult);
    this.stun = 0.9;
    this.updateHud();
    if (this.timeLeft <= 0) this.timeUp();
    else if (this.checkWin()) this.boardClear();
  }

  private checkWin(): boolean {
    for (let i = 0; i < this.mines.length; i++) if (!this.mines[i] && !this.open[i]) return false;
    return true;
  }

  private boardClear(): void {
    this.phase = 'between';
    this.moveCursor();
    const d = DIFFS[this.diff];
    const t0 = this.boardTime;
    const key = bestKey(this.cols, this.rows, this.mineCount);
    const prev = storage.get<number>(key, 0);
    const newBest = !prev || t0 < prev;
    if (newBest) storage.set(key, Math.round(t0 * 10) / 10);
    // flag the remaining mines
    this.mines.forEach((m, i) => {
      if (!m || this.flags[i] || this.blown[i]) return;
      this.view.flagRest(i, rng.int(0, 300));
    });
    const bonus = 250 * d.mult * this.level + Math.floor(this.timeLeft) * 2 * d.mult;
    this.time.delayedCall(350, () => {
      this.sfx('clear', { volume: 0.75, exact: true });
      if (newBest) this.time.delayedCall(450, () => this.sfx('best', { volume: 0.6 }));
      softFlash(this, 0x5dff7a);
      const b = this.view.box;
      this.addScore(bonus, b.x, b.y + 10);
      for (let k = 0; k < 6; k++) this.time.delayedCall(k * 120, () => burst(this, rng.int(b.x - b.w / 2 + 40, b.x + b.w / 2 - 40), rng.int(b.y - b.h / 2 + 60, b.y + b.h / 2 - 60), [0xffd23f, 0x5dff7a, 0x3ee6ff, 0xff4fa3], 24, 380));
      // this field layout's record: a new one, or the one still standing
      const second = newBest ? t('newBestTime') : `${t('bestTime')}: ${this.fmt(prev)}`;
      const parts = this.view.banner(t('cleared'), '#5dff7a', { text: `${t('time')}: ${this.fmt(t0)}\n${second}`, color: newBest ? '#ff4fa3' : '#ffd23f' });
      this.time.delayedCall(2200, () => {
        parts.forEach((o) => o.destroy());
        if (this.isOver) return;
        this.level++;
        this.buildBoard();
      });
    });
  }

  private timeUp(): void {
    if (this.phase === 'over') return;
    this.phase = 'over';
    this.moveCursor();
    this.sfx('bigboom', { volume: 0.8 });
    shake(this, 0.03, 500);
    const list = this.mines.map((m, i) => (m && !this.blown[i] ? i : -1)).filter((i) => i >= 0);
    list.forEach((i, k) => this.time.delayedCall(80 + k * 45, () => {
      this.view.showMine(i, this.flags[i]);
      if (!this.flags[i]) this.sfxAt('pop', this.cellPos(i).x, { volume: 0.35 });
    }));
    this.view.banner(t('timeUp'), '#ec3013');
    this.endGame({ delay: 1600 + list.length * 45, title: t('timeUp') });
  }

  // ---------- loop + hud ----------

  updateGame(_time: number, delta: number): void {
    if (this.phase !== 'play' || !this.seeded) return;
    const dt = delta / 1000;
    this.stun = Math.max(0, this.stun - dt);
    this.boardTime += dt;
    this.timeLeft -= dt;
    if (this.timeLeft <= 10 && Math.ceil(this.timeLeft) !== this.lastTick) {
      this.lastTick = Math.ceil(this.timeLeft);
      this.sfx('tick', { volume: this.lastTick <= 3 ? 0.6 : 0.45, rate: this.lastTick <= 3 ? 1.15 : 1 });
      this.tweens.add({ targets: this.timerChip, scale: { from: 1.15, to: 1 }, duration: 250 });
    }
    if (this.timeLeft <= 0) { this.timeLeft = 0; this.updateHud(); this.timeUp(); return; }
    this.updateHud();
  }

  private fmt(s: number): string {
    const v = Math.max(0, Math.ceil(s));
    return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`;
  }

  private updateHud(): void {
    this.hud.setCenter(this.phase === 'select' ? '' : `${t('field')} ${this.level}`);
    this.hud.setRight('');
    if (!this.timerChip) return;
    this.timerChip.setText(this.fmt(this.timeLeft));
    if (this.stun <= 0) this.timerChip.setTextColor(this.timeLeft <= 10 && this.seeded ? '#ff5a5a' : '#ffd23f');
    const flagsUsed = this.flags.filter(Boolean).length + this.blown.filter(Boolean).length;
    this.mineChip.setText(this.mineCount - flagsUsed);
  }
}

/** Semi-transparent screen flash (the camera flash starts fully opaque). */
function softFlash(scene: Phaser.Scene, color: number, alpha = 0.35, ms = 220): void {
  const { width, height } = scene.scale;
  const r = scene.add.rectangle(0, 0, width, height, color, alpha).setOrigin(0).setDepth(7000);
  scene.tweens.add({ targets: r, alpha: 0, duration: ms, onComplete: () => r.destroy() });
}
