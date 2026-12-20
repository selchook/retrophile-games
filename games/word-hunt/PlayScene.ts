import Phaser from 'phaser';
import { ArcadeScene, TouchFace, themeCard, burst, shake, popup, txt, t, loc, getLang, rng, COLORS, hudChip, hudText, HUD_MARGIN, showKeyHelp } from '@core';
import { CLEAR_H } from './theme';
import { THEMES, ALPHABET, type Theme } from './words';
import { LEVELS, FOUND_COLORS, generate, line, type Cell } from './logic';
import { GridView, makeHintTexture } from './board';

/** Width of the theme slot in the HUD chip. */
const SLOT_W = 200;

interface Word {
  text: string;
  cells: Cell[];
  found: boolean;
  label: Phaser.GameObjects.Text;
}

export class PlayScene extends ArcadeScene {
  private levelIdx = 0;
  private words: Word[] = [];
  private theme!: Theme;
  private themeOrder: number[] = [];
  private timeLeft = 0;
  private lastTick = 0;
  private hints = 3;
  private combo = 0;
  private lastFoundAt = -99;
  private locked = true;
  private colorIdx = 0;
  private dragStart: Cell | null = null;
  private dragEnd: Cell | null = null;
  private kbCursor: Cell = [0, 0];
  private kbAnchor: Cell | null = null;
  private kbActive = false;

  /** The puzzle's drawing (board.ts): room, grid, capsules, list; the menu's backdrop uses it too. */
  view!: GridView;
  private themeText!: Phaser.GameObjects.Text;
  private timeBar!: Phaser.GameObjects.Rectangle;
  private selText!: Phaser.GameObjects.Text;
  private timeBarW = 0;
  private hintBtn!: TouchFace;
  private hintBadge!: Phaser.GameObjects.Container;
  private hintCount!: Phaser.GameObjects.Text;
  private flashRect!: Phaser.GameObjects.Rectangle;

  createGame(): void {
    this.levelIdx = 0;
    this.hints = 3;
    this.combo = 0;
    this.lastFoundAt = -99;
    this.locked = true;
    this.colorIdx = 0;
    this.dragStart = this.dragEnd = null;
    this.kbAnchor = null;
    this.kbActive = false;
    this.kbCursor = [0, 0];
    this.words = [];
    this.themeOrder = rng.shuffle(THEMES.map((_, i) => i));

    const { width, height } = this.scale;
    const view = this.view = new GridView(this);
    const L = view.L;

    // one chip with the theme (or the letters being selected) and the time bar: portrait on the
    // HUD's second row, landscape at the top of the side column
    this.themeText = hudText(this, '', 28, '#ffd23f');
    this.selText = hudText(this, '', 24).setVisible(false);
    const slot = this.add.container(0, 0, [this.themeText, this.selText]).setData('chipWidth', SLOT_W);
    const barW = L.chipW - 36 - 8 - SLOT_W;
    const track = this.add.rectangle(-barW / 2, 0, barW, 14, 0x000000, 0.35).setOrigin(0, 0.5);
    this.timeBar = this.add.rectangle(-barW / 2 + 2, 0, barW - 4, 10, COLORS.green).setOrigin(0, 0.5);
    this.timeBarW = barW - 4;
    const bar = this.add.container(0, 0, [track, this.timeBar]).setData('chipWidth', barW);
    hudChip(this, L.chipX, L.chipY, { items: [slot, bar], align: L.land ? 'center' : 'left' });

    // the hint: a round touch face with a magnifying glass and the hints left on a badge; H on keys
    makeHintTexture(this);
    this.hintBtn = new TouchFace(this, L.col, L.hintY, { texture: 'wh-hint', color: COLORS.purple, radius: L.hintR, depth: 20 });
    this.hintBtn.disc.setInteractive({ useHandCursor: true }).on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.hintBtn.setHeld(true);
      this.useHint();
    });
    const br = Math.round(L.hintR * 0.42);
    this.hintCount = txt(this, 0, 1, '3', { size: Math.round(br * 1.2), color: '#14213d', strokeThickness: 0, shadow: false });
    this.hintBadge = this.add.container(L.col + L.hintR * 0.74, L.hintY - L.hintR * 0.74, [
      this.add.circle(0, 0, br, 0xffd23f).setStrokeStyle(3, 0xffffff),
      this.hintCount,
    ]).setDepth(21);
    this.flashRect = this.add.rectangle(0, 0, width, height, 0xffffff, 0).setOrigin(0).setDepth(7000);
    // desktop: the keys, once per browser (landscape: at the foot of the side column)
    showKeyHelp(this, L.land ? { x: L.col, maxW: 540, bottom: 16 } : { bottom: 160 });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onMove(p));
    this.input.on('pointerup', () => { this.hintBtn.setHeld(false); this.onUp(); });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => this.onKey(e));

    this.buildLevel();
  }

  // ---------------------------------------------------------------- level setup

  private buildLevel(): void {
    const L = LEVELS[this.levelIdx];
    this.timeLeft = L.time;
    this.lastTick = 0;
    this.combo = 0;
    this.dragStart = this.dragEnd = null;
    this.kbAnchor = null;
    this.kbCursor = [Math.floor(L.n / 2), Math.floor(L.n / 2)];

    this.theme = THEMES[this.themeOrder[this.levelIdx % this.themeOrder.length]];
    const lang = getLang();
    this.themeText.setText(loc(this.theme.name));
    this.themeText.setScale(0.3);
    this.tweens.add({ targets: this.themeText, scale: 1, duration: 450, ease: 'Back.easeOut' });

    const { grid, placed } = generate(L, this.theme[lang], ALPHABET[lang]);
    const labels = this.view.build(grid, placed.map((p) => p.text), lang);
    this.words = placed.map((p, i) => ({ text: p.text, cells: p.cells, found: false, label: labels[i] }));

    this.refreshHud();
    this.locked = true;
    this.time.delayedCall(450, () => { this.locked = false; });
    this.sfx('start', { volume: 0.5 });
  }

  // ---------------------------------------------------------------- geometry

  /** Centre of a cell (the finale recipe reads it too). */
  center(cell: Cell): [number, number] {
    return this.view.center(cell);
  }

  // ---------------------------------------------------------------- input

  private onDown(p: Phaser.Input.Pointer): void {
    if (this.locked || this.isOver) return;
    const c = this.view.cellAt(p.x, p.y);
    if (!c) return;
    this.kbActive = false;
    this.kbAnchor = null;
    this.view.cursorBox.setVisible(false);
    this.dragStart = c;
    this.dragEnd = c;
    this.sfx('tap', { volume: 0.45 });
    this.drawSelection();
  }

  private onMove(p: Phaser.Input.Pointer): void {
    if (!this.dragStart || !p.isDown) return;
    const end = this.view.snapEnd(this.dragStart, p.x, p.y);
    if (end[0] !== this.dragEnd?.[0] || end[1] !== this.dragEnd?.[1]) {
      this.dragEnd = end;
      // each extra letter in the selection ticks one step higher
      const len = line(this.dragStart, end)?.length ?? 1;
      this.sfx('tick', { volume: 0.35, rate: 1 + Math.min(len - 1, 12) * 0.05, exact: true });
      this.drawSelection();
    }
  }

  private onUp(): void {
    if (!this.dragStart || !this.dragEnd) return;
    const a = this.dragStart, b = this.dragEnd;
    this.dragStart = this.dragEnd = null;
    this.view.select(null, null);
    this.selText.setVisible(false);
    this.themeText.setVisible(true);
    if (a[0] === b[0] && a[1] === b[1]) return;   // plain tap
    this.trySelection(a, b);
  }

  private onKey(e: KeyboardEvent): void {
    if (this.isOver || this.locked) return;
    const k = e.code;
    const n = this.view.n;
    const move: Record<string, Cell> = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0], KeyA: [0, -1], KeyD: [0, 1], KeyW: [-1, 0], KeyS: [1, 0] };
    if (move[k]) {
      this.kbActive = true;
      const [dr, dc] = move[k];
      this.kbCursor = [Phaser.Math.Clamp(this.kbCursor[0] + dr, 0, n - 1), Phaser.Math.Clamp(this.kbCursor[1] + dc, 0, n - 1)];
      this.sfx('tick', { volume: 0.3 });
    } else if (k === 'Space' || k === 'Enter' || k === 'KeyZ') {
      this.kbActive = true;
      if (!this.kbAnchor) {
        this.kbAnchor = [...this.kbCursor] as Cell;
        this.sfx('tap', { volume: 0.45 });
      } else {
        const a = this.kbAnchor;
        this.kbAnchor = null;
        if (line(a, this.kbCursor) && (a[0] !== this.kbCursor[0] || a[1] !== this.kbCursor[1])) this.trySelection(a, this.kbCursor);
        else this.sfx('wrong', { volume: 0.4 });
      }
    } else if (k === 'KeyX' || k === 'Backspace') {
      this.kbAnchor = null;
    } else if (k === 'KeyH') {
      this.useHint();
      return;
    } else return;
    this.drawSelection();
  }

  private drawSelection(): void {
    let a: Cell | null = null, b: Cell | null = null;
    if (this.dragStart && this.dragEnd) { a = this.dragStart; b = this.dragEnd; }
    else if (this.kbAnchor) { a = this.kbAnchor; b = line(this.kbAnchor, this.kbCursor) ? this.kbCursor : this.kbAnchor; }
    if (this.kbActive) this.view.cursor(this.kbCursor, true);
    this.view.select(a, b);
    if (!a || !b) { this.selText.setVisible(false); this.themeText.setVisible(true); return; }
    this.themeText.setVisible(false);
    this.selText.setText(this.view.read(a, b)).setVisible(true);
  }

  // ---------------------------------------------------------------- game logic

  private trySelection(a: Cell, b: Cell): void {
    const cells = line(a, b);
    if (!cells) return;
    const s = this.view.read(a, b);
    const rev = [...s].reverse().join('');
    const w = this.words.find((w) => !w.found && (w.text === s || w.text === rev));
    if (!w) {
      this.sfx('wrong', { volume: 0.45 });
      this.combo = 0;
      this.view.wrong(a, b);
      this.cameras.main.shake(90, 0.004);
      return;
    }
    this.foundWord(w, a, b);
  }

  private foundWord(w: Word, a: Cell, b: Cell): void {
    w.found = true;
    this.view.hintRing.setVisible(false);
    const color = FOUND_COLORS[this.colorIdx++ % FOUND_COLORS.length];
    this.view.found(w.label, w.cells, color, true);

    // combo: words found within 8 seconds of each other
    this.combo = this.elapsed - this.lastFoundAt < 8 ? this.combo + 1 : 1;
    this.lastFoundAt = this.elapsed;
    const len = [...w.text].length;
    const pts = (20 + len * 10) * (1 + this.levelIdx * 0.25) * Math.min(this.combo, 4);
    const [mx, my] = this.center([Math.round((a[0] + b[0]) / 2), Math.round((a[1] + b[1]) / 2)]);
    this.addScore(Math.round(pts), mx, my - 30);
    if (this.combo > 1) popup(this, mx, my + 30, `${t('combo')} x${Math.min(this.combo, 4)}`, '#ff4fa3', 22);
    this.sfxAt('found', mx, { volume: 0.55, rate: 1 + (Math.min(this.combo, 4) - 1) * 0.06, exact: true });

    this.refreshHud();
    if (this.words.every((x) => x.found)) this.levelComplete();
  }

  private levelComplete(): void {
    this.locked = true;
    this.dragStart = this.dragEnd = null;
    this.kbAnchor = null;
    this.view.select(null, null);
    this.view.cursorBox.setVisible(false);
    const bonus = Math.ceil(this.timeLeft) * 5 + 150 * (this.levelIdx + 1);
    const V = this.view, G = V.L, cx = G.gridCx, cy = V.midY, half = G.gridSize / 2;
    this.flashLocal(0xffffff, 0.35);
    shake(this, 0.008, 220);
    this.sfx('clear', { volume: 0.7, exact: true });
    for (let i = 0; i < 6; i++) {
      this.time.delayedCall(i * 120, () => burst(this, rng.int(cx - half + 60, cx + half - 60), rng.int(cy - half + 60, cy + half - 60), FOUND_COLORS, 22, 380));
    }
    const pw = Math.min(G.gridSize + 4, 660);
    // the theme's card (theme.ts declares both orientations' sizes)
    const panel = themeCard(this, cx, cy, pw, CLEAR_H).setDepth(49).setScale(1, 0);
    this.tweens.add({ targets: panel, scaleY: 1, duration: 250, ease: 'Quad.easeOut' });
    const banner = txt(this, cx, cy - 40, t('levelClear'), { title: true, size: 40, color: '#5dff7a', wrap: pw - 20 }).setDepth(50).setScale(0);
    const sub = txt(this, cx, cy + 40, `${t('timeBonus')} +${bonus}`, { title: true, size: 22, color: '#ffd23f' }).setDepth(50).setAlpha(0);
    this.tweens.add({ targets: banner, scale: 1, duration: 420, ease: 'Back.easeOut' });
    this.tweens.add({ targets: sub, alpha: 1, duration: 300, delay: 300 });
    this.time.delayedCall(500, () => this.addScore(bonus));

    const last = this.levelIdx >= LEVELS.length - 1;
    if (!last && this.levelIdx % 2 === 1) this.hints++;   // a fresh hint every second level
    this.time.delayedCall(1900, () => {
      banner.destroy();
      sub.destroy();
      panel.destroy();
      if (last) {
        this.endGame({ win: true, title: t('allFound'), delay: 200 });
        return;
      }
      this.levelIdx++;
      this.buildLevel();
    });
  }

  private useHint(): void {
    if (this.locked || this.isOver) return;
    const open = this.words.filter((w) => !w.found);
    if (!open.length || this.hints <= 0) {
      this.sfx('wrong', { volume: 0.4 });
      return;
    }
    this.hints--;
    this.timeLeft = Math.max(1, this.timeLeft - 10);
    const w = rng.pick(open);
    const [x, y] = this.center(w.cells[0]);
    this.view.hint(w.cells[0]);
    popup(this, x, y - 20, '-10s', '#ec3013', 22);
    burst(this, x, y, 0x5dff7a, 14, 200);
    this.tweens.add({ targets: w.label, scale: 1.3, duration: 180, yoyo: true, repeat: 2 });
    this.sfxAt('hint', x, { volume: 0.5 });
    this.tweens.add({ targets: this.hintBadge, scale: 1.3, duration: 120, yoyo: true });
    this.refreshHud();
  }

  private flashLocal(color: number, alpha: number): void {
    this.flashRect.setFillStyle(color, 1).setAlpha(alpha);
    this.tweens.add({ targets: this.flashRect, alpha: 0, duration: 260 });
  }

  private refreshHud(): void {
    this.hud.setLevel(this.levelIdx + 1);
    this.hintCount.setText(String(this.hints));
    this.hintBtn.setAvailable(this.hints > 0);
    this.hintBadge.setAlpha(this.hints > 0 ? 1 : 0.5);
  }

  updateGame(_time: number, delta: number): void {
    if (this.locked) return;
    this.timeLeft -= delta / 1000;
    const L = LEVELS[this.levelIdx];
    const frac = Phaser.Math.Clamp(this.timeLeft / L.time, 0, 1);
    this.timeBar.width = this.timeBarW * frac;
    this.timeBar.fillColor = frac > 0.5 ? COLORS.green : frac > 0.2 ? COLORS.yellow : COLORS.red;
    const secs = Math.max(0, Math.ceil(this.timeLeft));
    this.hud.setRight(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`);
    if (secs <= 10 && secs > 0 && secs !== this.lastTick) {
      this.lastTick = secs;
      // the last ten seconds tick a little higher each second
      this.sfx('warn', { volume: 0.45, rate: 1 + (10 - secs) * 0.03, exact: true });
      this.tweens.add({ targets: this.timeBar, alpha: 0.3, duration: 120, yoyo: true });
    }
    if (this.timeLeft <= 0) {
      this.locked = true;
      this.view.select(null, null);
      this.dragStart = this.dragEnd = null;
      // reveal the words that were missed
      for (const w of this.words) if (!w.found) this.view.miss(w.cells);
      shake(this, 0.012, 300);
      this.flashLocal(0xec3013, 0.3);
      this.sfx('timeup', { volume: 0.5 });
      this.endGame({ title: t('timeUp'), delay: 1400 });
    }
  }
}
