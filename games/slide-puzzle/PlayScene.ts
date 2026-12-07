import Phaser from 'phaser';
import { ArcadeScene, SkinButton, shake, popup, txt, t, rng, storage, hudChip, HudChip, showKeyHelp } from '@core';
import { SlideView, type Tile } from './board';
import { SIZE_COLORS, SIZE_SIZES, END_COLOR } from './theme';

const SIZES = [3, 4, 5];
const BASE: Record<number, number> = { 3: 500, 4: 1500, 5: 3000 };
const PAR_MOVES: Record<number, number> = { 3: 40, 4: 120, 5: 260 };
const PAR_TIME: Record<number, number> = { 3: 60, 4: 180, 5: 420 };

type Phase = 'select' | 'play' | 'between';

export class PlayScene extends ArcadeScene {
  private phase: Phase = 'select';
  private n = 3;
  private startSize = 3;
  private puzzle = 1;
  private grid: number[] = [];          // grid[pos] = value (0 = gap)
  private view!: SlideView;
  private moves = 0;
  private puzzleTime = 0;
  private selectLayer: Phaser.GameObjects.GameObject[] = [];
  private selectFocus = 0;
  private selectButtons: SkinButton[] = [];
  private infoText!: HudChip;
  private downX = 0;
  private downY = 0;
  private downPos = -1;
  /** END RUN: banks the points of the puzzles solved so far (shown once a run has some). */
  private endBtn: SkinButton | null = null;
  private endArmed = false;
  private endArmTimer?: Phaser.Time.TimerEvent;

  createGame(): void {
    this.phase = 'select'; this.n = 3; this.startSize = 3; this.puzzle = 1; this.grid = [];
    this.moves = 0; this.puzzleTime = 0; this.selectLayer = []; this.selectButtons = []; this.selectFocus = 0; this.downPos = -1;
    this.endBtn = null; this.endArmed = false; this.endArmTimer = undefined;
    this.view = new SlideView(this);
    const L = this.view.L;
    this.infoText = hudChip(this, L.col, L.infoY, { align: 'center', size: 16, color: '#c8d4f0' }).setVisible(false);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.phase !== 'play') return;
      this.downX = p.x; this.downY = p.y;
      this.downPos = this.posAt(p.x, p.y);
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.onUp(p));
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => this.onKey(e));
    this.updateHud();
    this.showSelect();
  }

  // ---------- size select ----------

  /** Size i's button: a column in portrait, a row of three in landscape. */
  private selectPos(i: number): { x: number; y: number } {
    return this.view.L.land ? { x: 640 + (i - 1) * 400, y: 320 } : { x: 360, y: 420 + i * 210 };
  }

  private showSelect(): void {
    this.phase = 'select';
    const land = this.view.L.land;
    this.hud.setRight('');
    this.infoText.setVisible(false);
    this.selectLayer.push(txt(this, land ? 640 : 360, land ? 180 : 250, t('chooseSize'), { title: true, size: 34, color: '#ffd23f' }));
    const size = SIZE_SIZES[land ? 1 : 0];
    SIZES.forEach((n, i) => {
      const { x, y } = this.selectPos(i);
      const b = new SkinButton(this, x, y, `${n}×${n}`, () => this.pick(i), { width: size.w, height: size.h, size: 36, color: SIZE_COLORS[i], sfx: '' });
      b.setSub(`${n * n - 1} ${t('tiles')}`, { size: 20 });
      const bm = storage.get<number>(`sp-moves-${n}`, 0), bt = storage.get<number>(`sp-time-${n}`, 0);
      const moves = `${t('bestMoves')}: ${bm || t('none')}`, time = `${t('bestTime')}: ${bt ? this.fmt(bt) : t('none')}`;
      const info = txt(this, x, y + (land ? 96 : 82), land ? `${moves}\n${time}` : `${moves} · ${time}`, { size: 22, color: '#c8d4f0' });
      b.setScale(0);
      this.tweens.add({ targets: b, scale: 1, duration: 300, delay: i * 80, ease: 'Back.easeOut' });
      this.selectLayer.push(b, info);
      this.selectButtons.push(b);
    });
    // the keys line only where there is a keyboard (touch screens tap the buttons)
    const keys = this.sys.game.device.input.touch ? '' : `\n${t('keysHint')}`;
    this.selectLayer.push(txt(this, land ? 640 : 360, land ? 560 : 1060, `${t('runInfo')}${keys}`, { size: 26 }));
    this.selectFocus = 0;
    this.moveSelectRing();
  }

  /** The keyboard's focus: the focused size wears the hover face. */
  private moveSelectRing(): void {
    this.selectButtons.forEach((b, i) => b.setHighlight(i === this.selectFocus));
  }

  private pick(i: number): void {
    if (this.phase !== 'select') return;
    this.selectLayer.forEach((o) => o.destroy());
    this.selectLayer = []; this.selectButtons = [];
    this.startSize = SIZES[i];
    this.n = SIZES[i];
    this.puzzle = 1;
    this.sfx('pick', { volume: 0.6 });
    // desktop: the keys, once per browser (landscape: at the foot of the side column)
    const L = this.view.L;
    showKeyHelp(this, L.land ? { x: L.col, maxW: 480, bottom: 16 } : {});
    this.buildPuzzle();
  }

  // ---------- puzzle ----------

  private buildPuzzle(): void {
    const n = this.n;
    // solvable shuffle: a long random walk of the gap from the solved state
    this.grid = [...Array(n * n).keys()].map((i) => (i + 1) % (n * n));
    let gap = n * n - 1, prev = -1;
    const steps = { 3: 90, 4: 260, 5: 520 }[n] ?? 200;
    for (let s = 0; s < steps || this.isSolved(); s++) {
      const opts = this.adjacent(gap).filter((q) => q !== prev);
      const q = rng.pick(opts);
      this.grid[gap] = this.grid[q]; this.grid[q] = 0;
      prev = gap; gap = q;
    }
    this.view.build(n, this.grid);
    this.sfx('shuffle', { volume: 0.5 });
    this.moves = 0;
    this.puzzleTime = 0;
    this.phase = 'play';
    this.refreshCorrect();
    this.updateHud();
    // after a solve the run has points to keep: END RUN banks them instead of leaving through pause
    if (this.score > 0) {
      const L = this.view.L;
      this.endBtn = new SkinButton(this, L.col, L.endY, t('endRun'), () => this.endRun(), { width: 400, height: 76, size: 20, color: END_COLOR });
      this.endBtn.setScale(0);
      this.tweens.add({ targets: this.endBtn, scale: 1, duration: 260, delay: 400, ease: 'Back.easeOut' });
    }
  }

  /** END RUN, pressed twice (a slip of the finger must not end a long run): ends it with its score. */
  private endRun(): void {
    if (this.phase !== 'play' || !this.endBtn) return;
    if (!this.endArmed) {
      this.endArmed = true;
      this.endBtn.setText(t('endConfirm'));
      this.endBtn.setHighlight(true);
      this.tweens.add({ targets: this.endBtn, scale: { from: 1.12, to: 1 }, duration: 220, ease: 'Back.easeOut' });
      this.sfx('move', { volume: 0.5 });
      this.endArmTimer?.remove();
      this.endArmTimer = this.time.delayedCall(2500, () => this.disarmEnd());
      return;
    }
    this.endArmTimer?.remove();
    this.phase = 'between';
    this.sfx('pick', { volume: 0.6 });
    this.endBtn.destroy(); this.endBtn = null;
    this.endGame({ banked: true, title: t('runEnded'), delay: 300 });
  }

  private disarmEnd(): void {
    this.endArmed = false;
    this.endArmTimer?.remove(); this.endArmTimer = undefined;
    this.endBtn?.setText(t('endRun'));
    this.endBtn?.setHighlight(false);
  }

  private adjacent(pos: number): number[] {
    const n = this.n, r = Math.floor(pos / n), c = pos % n, out: number[] = [];
    if (r > 0) out.push(pos - n);
    if (r < n - 1) out.push(pos + n);
    if (c > 0) out.push(pos - 1);
    if (c < n - 1) out.push(pos + 1);
    return out;
  }

  /** The tiles on the tray (the finale recipe sets their positions). */
  private get tiles(): Map<number, Tile> {
    return this.view.tiles;
  }

  private posXY(pos: number): { x: number; y: number } {
    return this.view.posXY(pos);
  }

  private posAt(px: number, py: number): number {
    return this.view.posAt(px, py);
  }

  private isSolved(): boolean {
    const L = this.grid.length;
    for (let i = 0; i < L - 1; i++) if (this.grid[i] !== i + 1) return false;
    return true;
  }

  // ---------- input ----------

  private onUp(p: Phaser.Input.Pointer): void {
    if (this.phase !== 'play' || this.downPos < 0) return;
    const dx = p.x - this.downX, dy = p.y - this.downY;
    const from = this.downPos;
    this.downPos = -1;
    if (Math.hypot(dx, dy) > 40) {
      // swipe: push the tile next to the gap in the swipe direction
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      this.push(dir);
    } else this.tapTile(from);
  }

  private onKey(e: KeyboardEvent): void {
    if (this.phase === 'select') {
      const pickKey = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
      if (pickKey >= 0) { this.pick(pickKey); return; }
      const back = ['ArrowUp', 'KeyW', 'ArrowLeft', 'KeyA'], fwd = ['ArrowDown', 'KeyS', 'ArrowRight', 'KeyD'];
      if (back.includes(e.code) || fwd.includes(e.code)) {
        this.selectFocus = (this.selectFocus + (back.includes(e.code) ? 2 : 1)) % 3;
        this.moveSelectRing();
        this.sfx('move', { volume: 0.4 });
      } else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyZ') this.pick(this.selectFocus);
      return;
    }
    if (this.phase !== 'play') return;
    if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') { this.endRun(); return; }
    const map: Record<string, string> = {
      ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    };
    if (map[e.code]) this.push(map[e.code]);
  }

  /** Moves the tile that sits on the opposite side of the gap in direction `dir`. */
  private push(dir: string): void {
    const n = this.n, gap = this.grid.indexOf(0), r = Math.floor(gap / n), c = gap % n;
    let src = -1;
    if (dir === 'left' && c < n - 1) src = gap + 1;
    if (dir === 'right' && c > 0) src = gap - 1;
    if (dir === 'up' && r < n - 1) src = gap + n;
    if (dir === 'down' && r > 0) src = gap - n;
    if (src < 0) { this.bump(); return; }
    this.slide([src]);
  }

  /** Tapping a tile in the gap's row or column slides the whole line toward the gap. */
  private tapTile(pos: number): void {
    if (pos < 0) return;
    const n = this.n, gap = this.grid.indexOf(0);
    if (pos === gap) return;
    const pr = Math.floor(pos / n), pc = pos % n, gr = Math.floor(gap / n), gc = gap % n;
    if (pr !== gr && pc !== gc) { this.bump(pos); return; }
    const step = pr === gr ? (pc > gc ? 1 : -1) : (pr > gr ? n : -n);
    const chain: number[] = [];
    for (let q = gap + step; ; q += step) { chain.push(q); if (q === pos) break; }
    this.slide(chain);
  }

  /** chain[0] is next to the gap; each tile moves one step toward the gap, in order. */
  private slide(chain: number[]): void {
    let gap = this.grid.indexOf(0);
    for (const q of chain) {
      const v = this.grid[q];
      this.grid[gap] = v; this.grid[q] = 0;
      this.view.slideTo(v, gap);
      gap = q;
      this.moves++;
    }
    this.sfx(rng.pick(['slide1', 'slide2']), { volume: 0.45 });
    this.refreshCorrect();
    this.updateHud();
    if (this.isSolved()) this.solved();
  }

  private bump(pos = -1): void {
    this.sfx('bump', { volume: 0.35 });
    const tl = pos >= 0 ? this.tiles.get(this.grid[pos]) : undefined;
    if (tl) this.tweens.add({ targets: tl.c, angle: { from: -6, to: 0 }, duration: 160, ease: 'Back.easeOut' });
  }

  private refreshCorrect(): void {
    const gained = this.view.markCorrect(this.grid, this.moves > 0);
    if (gained && !this.isSolved()) this.time.delayedCall(110, () => this.sfx('correct', { volume: 0.3 }));
  }

  private solved(): void {
    this.phase = 'between';
    this.disarmEnd();
    this.endBtn?.destroy(); this.endBtn = null;
    const n = this.n, moves = this.moves, secs = this.puzzleTime;
    const mk = `sp-moves-${n}`, tk = `sp-time-${n}`;
    const bm = storage.get<number>(mk, 0), bt = storage.get<number>(tk, 0);
    const record = !bm || moves < bm || !bt || secs < bt;
    if (!bm || moves < bm) storage.set(mk, moves);
    if (!bt || secs < bt) storage.set(tk, Math.round(secs));
    const eff = Phaser.Math.Clamp((PAR_MOVES[n] * 2) / (moves + PAR_MOVES[n]), 0.3, 1.5);
    const pts = Math.round(BASE[n] * eff + Math.max(0, PAR_TIME[n] - secs) * 5 * (n - 2));

    // drop in the missing last tile and celebrate
    this.view.celebrate(() => { this.sfx('place', { volume: 0.6 }); shake(this, 0.008, 120); });
    this.time.delayedCall(600, () => {
      this.sfx('solved', { volume: 0.7, exact: true });
      softFlash(this, 0x5dff7a);
      const L = this.view.L;
      this.addScore(pts, L.cx, L.cy);
      const done = n === 5;
      const parts = this.view.banner(done ? t('allSolved') : t('solved'),
        `${t('moves')}: ${moves} · ${t('time')}: ${this.fmt(secs)}${record ? '  ' + t('record') : ''}${done ? '' : '\n' + t('nextSize', { n: `${n + 1}×${n + 1}` })}`,
        record ? '#ff4fa3' : '#ffd23f');
      if (record) { popup(this, L.cx, L.cy - 140, t('record'), '#ff4fa3', 26); this.time.delayedCall(450, () => this.sfx('record', { volume: 0.5, exact: true })); }
      if (done) { this.endGame({ win: true, delay: 2600, title: t('allSolved') }); return; }
      this.time.delayedCall(2800, () => {
        parts.forEach((o) => o.destroy());
        if (this.isOver) return;
        this.n++;
        this.puzzle++;
        this.buildPuzzle();
      });
    });
  }

  // ---------- loop + hud ----------

  updateGame(_time: number, delta: number): void {
    if (this.phase !== 'play') return;
    this.puzzleTime += delta / 1000;
    this.hud.setRight(`${t('time')} ${this.fmt(this.puzzleTime)}`);
  }

  private fmt(s: number): string {
    const v = Math.max(0, Math.floor(s));
    return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`;
  }

  private updateHud(): void {
    if (this.phase === 'select') { this.hud.setCenter(''); return; }
    this.hud.setCenter(`${t('moves')} ${this.moves}`);
    const bm = storage.get<number>(`sp-moves-${this.n}`, 0);
    this.infoText.setVisible(true).setText(`${t('puzzle')} ${this.puzzle} · ${this.n}×${this.n} · ${t('best')}: ${bm || t('none')}`);
  }
}

/** Semi-transparent screen flash (the camera flash starts fully opaque). */
function softFlash(scene: Phaser.Scene, color: number, alpha = 0.35, ms = 220): void {
  const { width, height } = scene.scale;
  const r = scene.add.rectangle(0, 0, width, height, color, alpha).setOrigin(0).setDepth(7000);
  scene.tweens.add({ targets: r, alpha: 0, duration: ms, onComplete: () => r.destroy() });
}
