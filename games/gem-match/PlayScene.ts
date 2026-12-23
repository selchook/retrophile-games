import Phaser from 'phaser';
import { ArcadeScene, burst, shake, flash, popup, t, txt, rng, hudChip, HudChip, showKeyHelp, isEasy, playerSkill, adaptSkill } from '@core';
import { THEMES, makeBar, makeGlass } from './art';
import { COLS, ROWS, findGroups, findMoves, type Special, type Cell, type Group } from './logic';
import { LEVELS, TUNE, CONTINUE_MOVES, levelTarget, needsGift, givesMoves, skillDelta, type Mode } from './adapt';
import { GemView, GEM_TINTS, type Gem, type Layout } from './board';

const AUTO_BACK_MS = 380;       // a swap that matches nothing waits this long for a second swap

export class PlayScene extends ArcadeScene {
  private g: (Gem | null)[][] = [];
  private busy = false;
  private sel: Cell | null = null;
  private cursor: Cell = { r: 3, c: 3 };
  private kbMode = false;
  private drag: (Cell & { x: number; y: number; undo?: boolean }) | null = null;
  private level = 0;
  private moves = 0;
  private levelScore = 0;
  private target = 0;
  private colors = 5;
  // ADAPTIVE (adapt.ts): the level fits the player, a gift gem when it goes badly, a few more moves
  // when they run out close to the target. EASY has fixed low targets and none of this.
  private mode: Mode = 'adaptive';
  private total = 0;            // the level's moves
  private used = 0;             // moves played in it
  private gifts = 0;
  private extraHere = false;
  private extraRun = 0;
  private lossSkill = 0;        // what the last loss took from the skill; a continue gives it back
  private outTxt: Phaser.GameObjects.Text | null = null;
  private gen = 0;
  private idle = 0;
  private hinting = false;
  private cursorImg!: Phaser.GameObjects.Image;
  private selImg!: Phaser.GameObjects.Image;
  private movesTxt!: HudChip;
  private targetTxt!: HudChip;
  private barFill!: Phaser.GameObjects.Image;
  private barTip!: Phaser.GameObjects.Image;
  private barK = 0;
  /** The board's drawing (board.ts): backdrop, glass board, gems and their light; the menu's backdrop uses it too. */
  view!: GemView;
  private L!: Layout;
  private layer!: Phaser.GameObjects.Container;
  // Double move: a swap that matches nothing waits here; a second swap that makes a match turns
  // both into one move, so 4s and 5s can be built. Nothing matched after both: both go back.
  private pending: { a: Cell; b: Cell } | null = null;
  private pendingTimer: Phaser.Time.TimerEvent | null = null;
  // A second swap made while the first is still sliding is not dropped: it plays the moment the
  // first one lands (as the second half of a double move, or as a combo move if the first matched).
  private swapping = false;
  private buffered: { a: Cell; b: Cell } | null = null;
  private hintText!: Phaser.GameObjects.Text;
  // Combo move: after a swap that matches, one more swap is free while the matches clear and fall
  // (it plays at once, as soon as both gems are at rest); its matches keep the chain going.
  private resolving = false;
  private comboOpen = false;
  private comboUsed = false;
  private comboQueued: { ga: Gem; gb: Gem } | null = null;
  private comboFocus: Cell | null = null;
  private swapUntil = 0;
  /** A rainbow swapped by the player: its cell and the colour it clears (read by expandSpecials). */
  private rainbowAim: Map<string, number> | null = null;
  private comboRings: Phaser.GameObjects.Image[] = [];

  createGame(): void {
    this.gen++;
    this.g = []; this.busy = false; this.sel = null; this.cursor = { r: 3, c: 3 }; this.kbMode = false;
    this.drag = null; this.level = 0; this.idle = 0; this.hinting = false;
    this.barK = 0;
    this.mode = isEasy() ? 'easy' : 'adaptive';
    this.extraRun = 0;
    this.lossSkill = 0;
    this.outTxt = null;

    // the backdrop of the level's colour theme with drifting orbs of light, and the frosted-glass board
    const view = this.view = new GemView(this);
    const L = this.L = view.L;
    this.layer = view.layer;

    // landscape: a glass side panel right of the board holds the readouts
    if (L.land) this.add.image(L.col, L.panelY, makeGlass(this, L.panelW, L.panelH, 30)).setDepth(-4);
    // HUD: the level is the flag chip; the target and the moves left sit in chips on the second row
    // (landscape: at the top of the side panel)
    this.targetTxt = hudChip(this, L.targetX, L.chipY, { align: 'right', label: t('target'), color: '#ffd23f', minWidth: L.land ? 160 : 170 });
    this.movesTxt = hudChip(this, L.movesX, L.chipY, { align: 'left', label: t('moves'), minWidth: L.land ? 160 : 170 });
    // progress towards the target: a glossy bar with a light at its tip
    const bar = makeBar(this, L.barW);
    this.add.image(L.barX + L.barW / 2, L.barY, bar.track);
    this.barFill = this.add.image(L.barX, L.barY, bar.fill).setOrigin(0, 0.5).setCrop(0, 0, 0, 22);
    this.barTip = this.add.image(L.barX, L.barY, 'gm-glow').setScale(0.42).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    this.tweens.add({ targets: this.barTip, scale: 0.55, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.add.image(L.col, L.hintY, makeGlass(this, L.hintW, L.hintH, L.land ? 26 : 32));
    this.hintText = txt(this, L.col, L.hintY, t('hint'), { size: L.hintSize, color: '#f1e8ff', wrap: L.hintW - 20 });
    // landscape: what the specials are, in the side panel under the hint
    if (L.land) {
      const rows: Array<[string, string, number]> = [['gem0', 'gm-line', 0], ['gem1', 'gm-bomb', 0], ['gm-rainbow', '', 0]];
      ['lg_line', 'lg_bomb', 'lg_rainbow'].forEach((key, i) => {
        const y = L.legendY + i * 44, x = L.col - 150;
        const [gem, mark] = rows[i];
        this.add.image(x, y, gem).setDisplaySize(36, 36);
        if (mark) this.add.image(x, y, mark).setDisplaySize(28, 28);
        txt(this, x + 32, y, t(key), { size: 21, color: '#e8dcff' }).setOrigin(0, 0.5);
      });
    }
    // desktop: the keys, once per browser (landscape: at the foot of the side panel)
    showKeyHelp(this, L.land ? { x: L.col, maxW: L.panelW - 24, bottom: 34 } : { bottom: 40 });
    this.pending = null; this.pendingTimer = null; this.swapping = false; this.buffered = null;
    this.resolving = false; this.comboOpen = false; this.comboUsed = false; this.comboQueued = null; this.comboRings = []; this.comboFocus = null;
    this.rainbowAim = null;

    // now and then a gem catches the light
    this.time.addEvent({ delay: 700, loop: true, callback: () => this.glint() });

    this.selImg = this.add.image(0, 0, 'gm-ring').setDisplaySize(L.S * 112 / 84, L.S * 112 / 84).setVisible(false).setDepth(20);
    this.cursorImg = this.add.image(0, 0, 'gm-cursor').setDisplaySize(L.S * 112 / 84, L.S * 112 / 84).setVisible(false).setDepth(21);
    this.tweens.add({ targets: this.selImg, alpha: 0.55, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onMove(p));
    this.input.on('pointerup', () => {
      const d = this.drag;
      this.drag = null;
      if (d?.undo && this.pending && !this.busy) this.undoPending();
    });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => this.onKey(e));

    this.startLevel();
  }

  // ---------- look ----------
  /** A star of light twinkles on a random gem. */
  private glint(): void {
    if (this.isOver || !this.g.length) return;
    const gem = this.g[rng.int(0, ROWS - 1)]?.[rng.int(0, COLS - 1)];
    if (!gem || !gem.img.active) return;
    this.view.glint(gem);
  }

  // ---------- level flow ----------
  private startLevel(): void {
    this.clearPending();
    this.closeCombo();
    const [, moves, colors] = LEVELS[this.level];
    this.view.applyTheme(this.level % THEMES.length);
    this.target = levelTarget(this.level, playerSkill(), this.mode);
    this.moves = this.total = moves; this.colors = colors; this.levelScore = 0;
    this.used = 0; this.gifts = 0; this.extraHere = false;
    this.updateUi();
    // specials earned on the last level carry over to the same cells of the new board
    const carry: Array<{ r: number; c: number; sp: Special }> = [];
    this.g.forEach((row, r) => row.forEach((gem, c) => { if (gem?.special) carry.push({ r, c, sp: gem.special }); }));
    for (const row of this.g) for (const gem of row) if (gem) this.killGem(gem);
    this.g = [];
    for (let r = 0; r < ROWS; r++) {
      this.g.push([]);
      for (let c = 0; c < COLS; c++) {
        let color: number;
        do color = rng.int(0, this.colors - 1);
        while ((c >= 2 && this.colorAt(r, c - 1) === color && this.colorAt(r, c - 2) === color)
          || (r >= 2 && this.colorAt(r - 1, c) === color && this.colorAt(r - 2, c) === color));
        this.g[r].push(this.makeGem(r, c, color, -ROWS + r - 1));
      }
    }
    for (const k of carry) {
      const gem = this.g[k.r][k.c];
      if (!gem) continue;
      this.setSpecial(gem, k.sp);
      if (k.sp !== 'rainbow') this.layer.bringToTop(gem.ov!);
    }
    if (!this.findMove()) this.reshuffleColors();
    this.busy = true;
    const gen = this.gen;
    this.dropAll().then(() => {
      if (gen !== this.gen) return;
      this.busy = false;
      // the carried specials announce themselves once they have landed
      for (const k of carry) {
        const gem = this.g[k.r][k.c];
        if (!gem?.special) continue;
        this.tweens.add({ targets: gem.img, scale: gem.img.scale * 1.3, duration: 160, yoyo: true });
        this.view.glowAt(gem.img.x, gem.img.y, gem.color >= 0 ? GEM_TINTS[gem.color] : 0xffffff, 1.3, 420);
      }
      if (carry.length) this.sfx('special', { volume: 0.45 });
    });
    const pill = this.add.image(this.L.cx, this.L.cy, makeGlass(this, 360, 110, 55)).setDepth(49).setScale(0.3);
    const banner = txt(this, this.L.cx, this.L.cy, `${t('level')} ${this.level + 1}`, { title: true, size: 48, color: '#ffd23f' }).setDepth(50).setScale(0.3);
    this.tweens.add({ targets: [banner, pill], scale: 1, duration: 400, ease: 'Back.easeOut', hold: 700, yoyo: true, onComplete: () => { banner.destroy(); pill.destroy(); } });
  }

  private updateUi(): void {
    this.hud.setLevel(`${this.level + 1}/${LEVELS.length}`);
    this.targetTxt.setText(String(this.target));
    this.movesTxt.setText(String(this.moves));
    this.movesTxt.setTextColor(this.moves <= 3 ? '#ff5a4a' : '#ffffff');
    const k = Math.min(1, this.levelScore / this.target);
    this.tweens.add({ targets: this, barK: k, duration: 300, ease: 'Sine.easeOut' });
  }

  // ---------- gem helpers ----------
  private px(c: number): number { return this.view.px(c); }
  private py(r: number): number { return this.view.py(r); }
  private colorAt(r: number, c: number): number { return this.g[r]?.[c]?.color ?? -9; }
  private makeGem(r: number, c: number, color: number, startRow = r): Gem { return this.view.makeGem(r, c, color, startRow); }
  private setSpecial(gem: Gem, sp: Special): void { this.view.setSpecial(gem, sp); }
  private moveGem(gem: Gem, r: number, c: number, ms: number, ease = 'Quad.easeOut'): Promise<void> { return this.view.moveGem(gem, r, c, ms, ease); }
  private killGem(gem: Gem): void { this.view.killGem(gem); }

  private wait(ms: number): Promise<void> {
    return new Promise((res) => this.time.delayedCall(ms, () => res()));
  }

  private dropAll(): Promise<void> {
    return this.view.dropAll(this.g, () => this.sfx('land', { volume: 0.35 }));
  }

  // ---------- input ----------
  private cellAt(x: number, y: number): Cell | null {
    const { X0, Y0, S } = this.L;
    const c = Math.floor((x - X0) / S), r = Math.floor((y - Y0) / S);
    return r >= 0 && r < ROWS && c >= 0 && c < COLS ? { r, c } : null;
  }

  private onDown(p: Phaser.Input.Pointer): void {
    if (this.isOver) return;
    const cell = this.cellAt(p.x, p.y);
    this.idle = 0;
    if (!cell || !this.takesInput()) return;
    this.kbMode = false; this.cursorImg.setVisible(false);
    // a waiting gem: a drag makes the second swap with it, a plain tap (no drag) undoes it
    if (this.pending && !this.sel && this.isPending(cell)) { this.drag = { ...cell, x: p.x, y: p.y, undo: true }; return; }
    if (this.sel && Math.abs(this.sel.r - cell.r) + Math.abs(this.sel.c - cell.c) === 1) {
      const a = this.sel;
      this.setSel(null);
      this.trySwap(a, cell);
      return;
    }
    if (this.sel && this.sel.r === cell.r && this.sel.c === cell.c) this.setSel(null);
    else this.setSel(cell);
    this.drag = { ...cell, x: p.x, y: p.y };
  }

  private onMove(p: Phaser.Input.Pointer): void {
    if (!this.drag || !p.isDown || !this.takesInput() || this.isOver) return;
    const dx = p.x - this.drag.x, dy = p.y - this.drag.y;
    if (Math.hypot(dx, dy) < 28) return;
    const from = { r: this.drag.r, c: this.drag.c };
    const to = Math.abs(dx) > Math.abs(dy) ? { r: from.r, c: from.c + Math.sign(dx) } : { r: from.r + Math.sign(dy), c: from.c };
    this.drag = null;
    this.setSel(null);
    if (to.r >= 0 && to.r < ROWS && to.c >= 0 && to.c < COLS) this.trySwap(from, to);
  }

  private onKey(e: KeyboardEvent): void {
    if (this.isOver) return;
    const dirs: Record<string, [number, number]> = {
      ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], KeyW: [-1, 0], KeyS: [1, 0], KeyA: [0, -1], KeyD: [0, 1],
    };
    const d = dirs[e.code];
    if ((e.code === 'Backspace' || e.code === 'KeyX') && this.pending && !this.busy) { this.undoPending(); return; }
    const pick = e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyZ';
    if (!d && !pick) return;
    this.idle = 0;
    if (!this.kbMode) { this.kbMode = true; this.placeCursor(); if (!pick) return; }
    if (!this.takesInput()) return;
    if (pick) {
      if (this.sel && this.sel.r === this.cursor.r && this.sel.c === this.cursor.c) this.setSel(null);
      else this.setSel({ ...this.cursor });
      return;
    }
    const nr = Phaser.Math.Clamp(this.cursor.r + d[0], 0, ROWS - 1), nc = Phaser.Math.Clamp(this.cursor.c + d[1], 0, COLS - 1);
    if (this.sel) {
      const a = this.sel;
      this.setSel(null);
      if (nr !== a.r || nc !== a.c) { this.cursor = { r: nr, c: nc }; this.placeCursor(); this.trySwap(a, { r: nr, c: nc }); }
      return;
    }
    this.cursor = { r: nr, c: nc };
    this.placeCursor();
    this.sfx('cursor', { volume: 0.25 });
  }

  private placeCursor(): void {
    this.cursorImg.setVisible(true).setPosition(this.px(this.cursor.c), this.py(this.cursor.r));
  }

  private setSel(cell: Cell | null): void {
    this.sel = cell;
    this.selImg.setVisible(!!cell);
    if (cell) {
      this.selImg.setPosition(this.px(cell.c), this.py(cell.r));
      this.sfxAt('select', this.px(cell.c), { volume: 0.4 });
      const gem = this.g[cell.r][cell.c];
      if (gem) this.tweens.add({ targets: gem.img, scale: gem.img.scale * 1.12, duration: 90, yoyo: true });
    }
  }

  /** Input is taken when idle, while a chain clears (combo move) and while a swap slides. */
  private takesInput(): boolean {
    return !this.busy || this.canComboQueue() || (this.swapping && !this.buffered);
  }

  /** Plays a swap that was made while the previous one was still sliding. */
  private playBuffered(): void {
    const q = this.buffered;
    this.buffered = null;
    if (!q || this.isOver) return;
    if (this.canComboQueue()) {
      const ga = this.g[q.a.r][q.a.c], gb = this.g[q.b.r][q.b.c];
      if (ga && gb) this.queueCombo(ga, gb);
    } else if (!this.busy) this.trySwap(q.a, q.b);
  }

  // ---------- core match logic ----------
  private async trySwap(a: Cell, b: Cell): Promise<void> {
    const ga = this.g[a.r][a.c], gb = this.g[b.r][b.c];
    if (!ga || !gb || this.isOver) return;
    if (this.busy) {
      if (this.canComboQueue()) this.queueCombo(ga, gb);
      else if (this.swapping && !this.buffered) this.buffered = { a, b };
      return;
    }
    this.busy = true;
    this.swapping = true;
    this.pendingTimer?.remove(); this.pendingTimer = null;
    const gen = this.gen;
    this.sfx('swap', { volume: 0.45 });
    this.g[a.r][a.c] = gb; this.g[b.r][b.c] = ga;
    await Promise.all([this.moveGem(ga, b.r, b.c, 130), this.moveGem(gb, a.r, a.c, 130)]);
    if (gen !== this.gen) return;
    this.swapping = false;
    this.closeCombo();

    let forced: Set<string> | null = null;
    if (ga.special === 'rainbow' || gb.special === 'rainbow') {
      forced = new Set<string>();
      if (ga.special === 'rainbow' && gb.special === 'rainbow') {
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) forced.add(`${r},${c}`);
      } else {
        const other = ga.special === 'rainbow' ? gb : ga;
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (this.g[r][c]?.color === other.color) forced.add(`${r},${c}`);
        // the swapped rainbow fires at the colour it was swapped with, not the most common one
        const rk = ga.special === 'rainbow' ? `${b.r},${b.c}` : `${a.r},${a.c}`;
        forced.add(rk);
        this.rainbowAim = new Map([[rk, other.color]]);
      }
      this.sfx('rainbow', { volume: 0.65 });
      flash(this, 0xffffff, 150);
    } else if (!this.findGroups().length) {
      if (!this.pending) {
        // A swap that matches nothing goes back by itself in a moment. A second swap made right
        // away (during the slide or just after) turns the two into one double move.
        const p = { a, b };
        this.pending = p;
        if (gen !== this.gen) return;
        this.busy = false;
        const back = (): void => {
          if (gen !== this.gen || this.pending !== p) return;
          // something else is running (a hint, a slide): try again a moment later
          if (this.busy) { this.pendingTimer = this.time.delayedCall(100, back); return; }
          this.undoPending();
        };
        this.pendingTimer = this.time.delayedCall(AUTO_BACK_MS, back);
        this.playBuffered();
        return;
      }
      // two swaps and still no match: both go back, no move spent
      this.buffered = null;
      this.sfx('bad', { volume: 0.45 });
      this.g[a.r][a.c] = ga; this.g[b.r][b.c] = gb;
      await Promise.all([this.moveGem(ga, a.r, a.c, 160), this.moveGem(gb, b.r, b.c, 160)]);
      if (gen !== this.gen) return;
      await this.undoPending();
      return;
    }
    const double = !!this.pending;
    this.clearPending();
    if (double) {
      const pts = 50;
      this.levelScore += pts;
      this.addScore(pts);
      popup(this, this.L.col, this.L.popY, `${t('double')} +${pts}`, '#7fe9ff', this.L.land ? 26 : 30);
      this.sfx('special', { volume: 0.5 });
    }
    this.moves--;
    this.used++;
    this.updateUi();
    if (this.moves === 3 && this.levelScore < this.target) this.sfx('low', { volume: 0.35 });
    this.comboOpen = true; this.comboUsed = false;
    if (this.buffered) this.time.delayedCall(0, () => this.playBuffered());
    await this.resolve(b, forced, 0);
    if (gen !== this.gen || this.isOver) return;
    this.afterMove();
  }

  // ---------- combo move ----------
  /** While a chain is clearing, a combo swap is allowed (it plays at once when both gems are still). */
  private canComboQueue(): boolean {
    return this.resolving && this.comboOpen && !this.comboUsed && !this.isOver;
  }

  private queueCombo(ga: Gem, gb: Gem): void {
    if (ga.special === 'rainbow' || gb.special === 'rainbow') return;
    this.comboQueued = { ga, gb };
    this.comboUsed = true;
    this.setSel(null);
    this.playQueued();
  }

  private still(gem: Gem): boolean {
    return gem.img.active && !this.tweens.isTweening(gem.img);
  }

  /**
   * Plays the combo swap made during a chain as soon as both gems are at rest (at once, unless one
   * of them is still falling or popping). It must make a match with one of the two gems, or it
   * goes back. Its matches are cleared by the next step of the chain.
   */
  private playQueued(): void {
    const q = this.comboQueued;
    if (!q || !this.still(q.ga) || !this.still(q.gb)) return;
    this.comboQueued = null;
    const a = this.findGem(q.ga), b = this.findGem(q.gb);
    if (!a || !b || Math.abs(a.r - b.r) + Math.abs(a.c - b.c) !== 1) { this.sfx('bad', { volume: 0.4 }); return; }
    this.g[a.r][a.c] = q.gb; this.g[b.r][b.c] = q.ga;
    const hit = this.findGroups().some((grp) => grp.cells.includes(`${a.r},${a.c}`) || grp.cells.includes(`${b.r},${b.c}`));
    if (!hit) {
      this.g[a.r][a.c] = q.ga; this.g[b.r][b.c] = q.gb;
      this.sfx('bad', { volume: 0.4 });
      const nudge = (gem: Gem, to: Cell) => this.tweens.add({ targets: gem.ov ? [gem.img, gem.ov] : gem.img, x: (this.px(to.c) + gem.img.x) / 2 - (gem.img.x - this.px(to.c)) * 0.1, y: (this.py(to.r) + gem.img.y) / 2, duration: 70, yoyo: true });
      nudge(q.ga, b); nudge(q.gb, a);
      return;
    }
    this.sfx('swap', { volume: 0.5, rate: 1.1 });
    this.moveGem(q.ga, b.r, b.c, 120);
    this.moveGem(q.gb, a.r, a.c, 120);
    this.swapUntil = this.time.now + 130;
    this.comboFocus = b;
    this.comboBonus();
  }

  private clearComboRings(): void {
    for (const r of this.comboRings) { this.tweens.killTweensOf(r); r.destroy(); }
    this.comboRings = [];
  }

  private findGem(gem: Gem): Cell | null {
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (this.g[r][c] === gem) return { r, c };
    return null;
  }

  private comboBonus(): void {
    const pts = 100;
    this.levelScore += pts;
    this.addScore(pts);
    popup(this, this.L.col, this.L.popY2, `${t('comboMove')} +${pts}`, '#ffd23f', this.L.land ? 26 : 30);
    this.sfx('special', { volume: 0.55 });
    flash(this, 0xffd23f, 90);
  }

  private closeCombo(): void {
    this.comboOpen = false;
    this.comboQueued = null;
    this.clearComboRings();
    if (!this.pending) this.hintText?.setText(t('hint')).setColor('#f1e8ff').setFontSize(this.L.hintSize);
  }

  private isPending(cell: Cell): boolean {
    const p = this.pending;
    return !!p && ((p.a.r === cell.r && p.a.c === cell.c) || (p.b.r === cell.r && p.b.c === cell.c));
  }

  private clearPending(): void {
    this.pending = null;
    this.pendingTimer?.remove(); this.pendingTimer = null;
  }

  /** Puts the waiting swap back. */
  private async undoPending(): Promise<void> {
    const p = this.pending;
    if (!p) { this.busy = false; return; }
    const gen = this.gen;
    this.busy = true;
    this.clearPending();
    const ga = this.g[p.a.r][p.a.c], gb = this.g[p.b.r][p.b.c];
    if (ga && gb) {
      this.g[p.a.r][p.a.c] = gb; this.g[p.b.r][p.b.c] = ga;
      this.sfx('swap', { volume: 0.35, rate: 0.85 });
      await Promise.all([this.moveGem(ga, p.b.r, p.b.c, 160), this.moveGem(gb, p.a.r, p.a.c, 160)]);
    }
    if (gen === this.gen) this.busy = false;
  }

  private afterMove(): void {
    if (this.levelScore >= this.target) { this.closeCombo(); this.learn(false); this.levelComplete(); return; }
    if (this.moves <= 0 && this.canGiveMoves()) this.giveMoves();
    if (this.moves <= 0) {
      const before = playerSkill();
      this.learn(true);
      this.lossSkill = before - playerSkill();
      this.closeCombo();
      const m = this.outTxt = txt(this, this.L.cx, this.L.cy, t('outOfMoves'), { title: true, size: 40, color: '#ec3013' }).setDepth(50);
      this.tweens.add({ targets: m, scale: { from: 0.4, to: 1 }, duration: 350, ease: 'Back.easeOut' });
      shake(this, 0.01, 200);
      this.sfx('fail', { volume: 0.6 });
      this.endGame({ delay: 1400 });
      return;
    }
    if (!this.findMove()) {
      const s = txt(this, this.L.cx, this.L.cy, t('shuffle'), { title: true, size: 40, color: '#3ee6ff' }).setDepth(50);
      this.tweens.add({ targets: s, alpha: 0, delay: 700, duration: 300, onComplete: () => s.destroy() });
      this.shuffleBoard();
    }
    this.closeCombo();
    if (this.mode === 'adaptive' && needsGift({ target: this.target, score: this.levelScore, moves: this.moves, total: this.total, gifts: this.gifts, skill: playerSkill() })) this.giveGem();
    this.busy = false;
  }

  /** No move left on the board: new colours. */
  private shuffleBoard(): void {
    this.reshuffleColors();
    this.sfx('shuffle', { volume: 0.45 });
    for (const row of this.g) for (const gem of row) if (gem) gem.img.setTexture(gem.special === 'rainbow' ? 'gm-rainbow' : `gem${gem.color}`);
  }

  // ---------- adaptive ----------
  /** The level is over: what it showed moves the player's skill, for the next level and the next run. */
  private learn(lost: boolean): void {
    if (this.mode !== 'adaptive') return;
    adaptSkill(skillDelta(playerSkill(), { score: this.levelScore, used: this.used, colors: this.colors, lost }));
  }

  private canGiveMoves(): boolean {
    return this.mode === 'adaptive' && givesMoves({ target: this.target, score: this.levelScore, usedHere: this.extraHere, usedRun: this.extraRun });
  }

  /** The moves ran out close to the target: a few more. */
  private giveMoves(): void {
    this.extraHere = true;
    this.extraRun++;
    this.addMoves(TUNE.extraMoves);
  }

  /** Rewarded continue (`ads.continue`): the same level and board go on with more moves. */
  revive(): void {
    this.outTxt?.destroy();
    this.outTxt = null;
    // the level is not over after all: its result is learnt when it really ends
    if (this.mode === 'adaptive') adaptSkill(this.lossSkill);
    this.lossSkill = 0;
    this.addMoves(CONTINUE_MOVES);
    if (!this.findMove()) this.shuffleBoard();
    this.idle = 0;
    this.busy = false;
  }

  private addMoves(n: number): void {
    this.moves += n;
    this.updateUi();
    this.helpBanner(t('extraMoves', { n }));
    this.sfx('combo', { volume: 0.6 });
    this.tweens.add({ targets: this.movesTxt, scale: 1.18, duration: 160, yoyo: true, repeat: 1 });
  }

  /** The level is going badly: a plain gem turns into a line gem or a bomb. */
  private giveGem(): void {
    const plain = this.g.flat().filter((x): x is Gem => !!x && !x.special);
    if (!plain.length) return;
    this.gifts++;
    const gem = rng.pick(plain);
    this.setSpecial(gem, rng.pick<Special>(['h', 'v', 'bomb']));
    this.layer.bringToTop(gem.ov!);
    this.tweens.add({ targets: gem.img, scale: gem.img.scale * 1.35, duration: 200, yoyo: true, repeat: 1 });
    this.view.glowAt(gem.img.x, gem.img.y, 0xffd23f, 1.8, 700);
    this.view.shockAt(gem.img.x, gem.img.y, 0xffd23f, 2.4, 520);
    this.sfxAt('special', gem.img.x, { volume: 0.6 });
    this.helpBanner(t('giftGem'));
  }

  private helpBanner(text: string): void {
    const pill = this.add.image(this.L.cx, this.L.cy, makeGlass(this, 360, 110, 55)).setDepth(49);
    const m = txt(this, this.L.cx, this.L.cy, text, { title: true, size: 38, color: '#ffe08a' }).setDepth(50);
    this.tweens.add({ targets: [m, pill], scale: { from: 0.4, to: 1 }, duration: 260, ease: 'Back.easeOut' });
    this.tweens.add({ targets: [m, pill], alpha: 0, y: m.y - 40, delay: 900, duration: 300, onComplete: () => { m.destroy(); pill.destroy(); } });
  }

  private levelComplete(): void {
    this.busy = true;
    const gen = this.gen;
    const bonus = this.moves * 60;
    this.sfx('clear', { volume: 0.75, exact: true });
    flash(this, 0xffd23f, 200);
    const L = this.L;
    const m = txt(this, L.cx, L.cy - 40, t('levelClear'), { title: true, size: 40, color: '#5dff7a' }).setDepth(50);
    if (bonus) txt(this, L.cx, L.cy + 40, `${t('bonus')} +${bonus}`, { title: true, size: 26, color: '#ffd23f' }).setDepth(50).setName('bonusTxt');
    this.addScore(bonus);
    const bw = (COLS * L.S) / 2 - 40, bh = (ROWS * L.S) / 2 - 60;
    for (let i = 0; i < 6; i++) this.time.delayedCall(i * 120, () => burst(this, rng.int(L.cx - bw, L.cx + bw), rng.int(L.cy - bh, L.cy + bh), [0xffd23f, 0x5dff7a, 0xff4fa3], 24, 380));
    this.time.delayedCall(1700, () => {
      if (gen !== this.gen) return;
      m.destroy();
      this.children.getByName('bonusTxt')?.destroy();
      if (this.level >= LEVELS.length - 1) { this.endGame({ win: true, delay: 200 }); return; }
      this.level++;
      this.startLevel();
    });
  }

  /** Runs match → clear → fall → refill until the board is stable. */
  private async resolve(focus: Cell, forced: Set<string> | null, startChain: number): Promise<void> {
    const gen = this.gen;
    let chain = startChain;
    this.resolving = true;
    while (true) {
      // gems at rest now: a combo swap still waiting for them plays here; its moved gem decides
      // where a special appears
      this.playQueued();
      if (this.comboFocus) { focus = this.comboFocus; this.comboFocus = null; }
      // let a combo swap that is moving into place arrive before the board is read
      if (this.time.now < this.swapUntil) await this.wait(this.swapUntil - this.time.now);
      if (gen !== this.gen) return;
      const groups = forced ? [] : this.findGroups();
      if (!forced && !groups.length) break;
      chain++;
      if (this.comboOpen && !this.comboUsed) this.hintText.setText(t('comboNow')).setColor('#ffd23f').setFontSize(26);
      const clear = new Set<string>(forced ?? []);
      const creates: Array<{ r: number; c: number; sp: Special; color: number }> = [];
      for (const grp of groups) {
        grp.cells.forEach((k) => clear.add(k));
        if (grp.special) {
          const inFocus = grp.cells.includes(`${focus.r},${focus.c}`);
          const [r, c] = inFocus ? [focus.r, focus.c] : grp.anchor;
          creates.push({ r, c, sp: grp.special, color: grp.color });
        }
      }
      forced = null;
      this.expandSpecials(clear);
      // score + remove
      const pts = 10 * chain;
      let n = 0, sx = 0, sy = 0;
      for (const k of clear) {
        const [r, c] = k.split(',').map(Number);
        const gem = this.g[r][c];
        if (!gem) continue;
        n++; sx += gem.img.x; sy += gem.img.y;
        const keep = creates.find((cr) => cr.r === r && cr.c === c);
        if (keep) continue;
        this.g[r][c] = null;
        const tint = gem.color >= 0 ? GEM_TINTS[gem.color] : 0xffffff;
        burst(this, gem.img.x, gem.img.y, gem.color >= 0 ? [tint, 0xffffff] : [0xffffff, 0xffd23f], 12 + Math.min(10, chain * 2), 260 + chain * 30);
        // pops: glow and shards, swells, flashes white and vanishes
        this.view.pop(gem, chain, clear.size > 12);
      }
      for (const cr of creates) {
        const gem = this.g[cr.r][cr.c];
        if (!gem) continue;
        this.setSpecial(gem, cr.sp);
        this.tweens.add({ targets: gem.img, scale: gem.img.scale * 1.3, duration: 150, yoyo: true });
        this.sfxAt('special', gem.img.x, { volume: 0.55 });
      }
      const gained = n * pts + creates.length * 50;
      this.levelScore += gained;
      if (n) this.addScore(gained, sx / n, sy / n);
      this.sfxAt('match', n ? sx / n : this.L.cx, { volume: 0.5, detune: Math.min(1200, (chain - 1) * 200), exact: true });
      if (n) {
        const cx = sx / n, cy = sy / n;
        this.view.shockAt(cx, cy, 0xffffff, 1.2 + Math.min(2, n * 0.12 + chain * 0.25), 420);
        if (n >= 5 || chain >= 2) shake(this, Math.min(0.016, 0.003 + n * 0.0006 + chain * 0.002), 140 + chain * 30);
        if (chain >= 3) { flash(this, 0xffffff, 80, 0.25); this.view.shockAt(this.L.cx, this.L.cy, 0xffd23f, 6, 600); }
      }
      if (chain >= 2) {
        const word = chain >= 4 ? t('awesome') : chain === 3 ? t('great') : t('nice');
        popup(this, this.L.col, this.L.popY, `${word} x${chain}`, '#3ee6ff', this.L.land ? 26 : 30);
        if (chain >= 3) this.sfx('combo', { volume: 0.55, delay: 0.1 });
      }
      this.updateUi();
      await this.wait(200);
      if (gen !== this.gen) return;
      focus = { r: -1, c: -1 };
      this.collapse();
      await this.dropAll();
      if (gen !== this.gen) return;
    }
    this.resolving = false;
  }

  private findGroups(): Group[] {
    return findGroups((r, c) => this.colorAt(r, c));
  }

  /** Specials caught in the clear set fire their effect (and can chain). */
  private expandSpecials(clear: Set<string>): void {
    // a rainbow swapped by the player aims at the swapped colour (only for this clear)
    const aim = this.rainbowAim;
    this.rainbowAim = null;
    const fired = new Set<string>();
    let changed = true;
    while (changed) {
      changed = false;
      for (const k of [...clear]) {
        if (fired.has(k)) continue;
        const [r, c] = k.split(',').map(Number);
        const gem = this.g[r][c];
        if (!gem || !gem.special) continue;
        fired.add(k);
        changed = true;
        if (gem.special === 'h' || gem.special === 'v') {
          for (let i = 0; i < (gem.special === 'h' ? COLS : ROWS); i++) clear.add(gem.special === 'h' ? `${r},${i}` : `${i},${c}`);
          const horiz = gem.special === 'h';
          const tint = gem.color >= 0 ? GEM_TINTS[gem.color] : 0x7fe9ff;
          this.view.beam(r, c, horiz, tint);
          for (let i = 0; i < (horiz ? COLS : ROWS); i++) {
            const x = horiz ? this.px(i) : this.px(c), y = horiz ? this.py(r) : this.py(i);
            this.time.delayedCall(Math.abs(i - (horiz ? c : r)) * 25, () => burst(this, x, y, [tint, 0xffffff], 6, 240));
          }
          this.sfxAt('line', gem.img.x, { volume: 0.45 });
          shake(this, 0.01, 160);
        } else if (gem.special === 'bomb') {
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
            const rr = r + dr, cc = c + dc;
            if (rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS) clear.add(`${rr},${cc}`);
          }
          burst(this, gem.img.x, gem.img.y, [0xffd23f, 0xec3013, 0xffffff], 60, 520);
          this.view.bomb(gem.img.x, gem.img.y);
          this.sfxAt('bomb', gem.img.x, { volume: 0.6 });
          shake(this, 0.02, 260);
          flash(this, 0xffb347, 90, 0.3);
        } else if (gem.special === 'rainbow') {
          const counts = new Array(this.colors).fill(0);
          for (const row of this.g) for (const x of row) if (x && x.color >= 0) counts[x.color]++;
          const target = aim?.get(k) ?? counts.indexOf(Math.max(...counts));
          const hit: Array<[number, number]> = [];
          for (let rr = 0; rr < ROWS; rr++) for (let cc = 0; cc < COLS; cc++) if (this.g[rr][cc]?.color === target) {
            clear.add(`${rr},${cc}`);
            hit.push([rr, cc]);
          }
          this.view.rainbow(gem.img.x, gem.img.y, hit, GEM_TINTS[target] ?? 0xffffff);
          this.sfx('rainbow', { volume: 0.6 });
          flash(this, 0xffffff, 120);
          shake(this, 0.016, 240);
        }
      }
    }
  }

  private collapse(): void {
    for (let c = 0; c < COLS; c++) {
      let write = ROWS - 1;
      for (let r = ROWS - 1; r >= 0; r--) {
        const gem = this.g[r][c];
        if (gem) { this.g[r][c] = null; this.g[write][c] = gem; write--; }
      }
      const missing = write + 1;
      for (let r = write; r >= 0; r--) this.g[r][c] = this.makeGem(r, c, rng.int(0, this.colors - 1), r - missing - 1);
    }
  }

  private findMove(): [Cell, Cell] | null {
    return findMoves(this.g.map((row, r) => row.map((_, c) => this.colorAt(r, c))), 1)[0] ?? null;
  }

  private reshuffleColors(): void {
    for (let tries = 0; tries < 200; tries++) {
      for (const row of this.g) for (const gem of row) if (gem && gem.special !== 'rainbow') gem.color = rng.int(0, this.colors - 1);
      if (!this.findGroups().length && this.findMove()) break;
    }
    for (const row of this.g) for (const gem of row) if (gem && gem.color >= 0) this.view.recolor(gem);
  }

  updateGame(_time: number, delta: number): void {
    if (this.comboQueued) this.playQueued();
    for (const r of this.comboRings) { const gem = r.getData('gem') as Gem; if (gem.img.active) r.setPosition(gem.img.x, gem.img.y); }
    const fw = this.L.barW * this.barK;
    this.barFill.setCrop(0, 0, fw, 22);
    this.barTip.setPosition(this.L.barX + fw, this.L.barY).setAlpha(this.barK > 0.01 ? 0.9 : 0).setTint(this.barK >= 1 ? 0xffd23f : 0xb8ffd0);
    if (this.busy) { this.idle = 0; return; }
    this.idle += delta / 1000;
    if (this.idle > 6 && !this.hinting) {
      const mv = this.findMove();
      if (!mv) return;
      this.hinting = true;
      const imgs = mv.map((m) => this.g[m.r][m.c]!.img);
      const base = imgs.map((i) => i.scale);
      this.tweens.add({
        targets: imgs, scale: base[0] * 1.2, duration: 220, yoyo: true, repeat: 2,
        onComplete: () => { imgs.forEach((im, i) => im.active && im.setScale(base[i])); this.hinting = false; this.idle = 2; },
      });
    }
  }
}
