import Phaser from 'phaser';
import { ArcadeScene, TouchFace, burst, shake, popup, txt, t, getLang, upper, type Lang, hudChip, HudChip, showKeyHelp } from '@core';
import { makePuzzle, shapeFor, fold, type Dict, type Placed, type Puzzle } from './logic';
import { LoopView, dictFor, ACCENT, GOOD, BAD, GOLD, type WheelLetter } from './board';

const TIME_W = 96;   // the time bar, in the HUD's right chip after the clock
const BONUS_DY = -12;   // the bonus star and its ring sit a little above the button row, the count under them
const START_HINTS = 3;
const BONUS_PER_HINT = 5;

interface GridWord {
  p: Placed;
  keys: string[];
  found: boolean;
}

/** Letter Loop: swipe across the wheel letters to fill a small crossword before time runs out. */
export class PlayScene extends ArcadeScene {
  protected pauseOnP = false;

  private lang: Lang = 'en';
  private dict!: Dict;
  private used = new Set<string>();
  private level = 0;
  private puzzle!: Puzzle;
  private words: GridWord[] = [];
  private bonusFound = new Set<string>();
  private bonusCount = 0;
  private hints = START_HINTS;
  private timeLeft = 0;
  private timeMax = 1;
  private lastTick = 0;
  private locked = true;
  private streak = 0;

  private chain: WheelLetter[] = [];
  private dragging = false;
  private pointer = { x: 0, y: 0 };

  /** The puzzle's drawing (board.ts): backdrop, crossword, wheel, swipe line; the menu's backdrop uses it too. */
  view!: LoopView;
  private timeBar!: Phaser.GameObjects.Graphics;
  private hintBadge!: Phaser.GameObjects.Container;
  private hintCount!: Phaser.GameObjects.Text;
  private hintBtn!: TouchFace;
  private shuffleBtn!: TouchFace;
  private bonusRing!: Phaser.GameObjects.Graphics;
  private bonusChip!: HudChip;
  private bonusBtn!: Phaser.GameObjects.Container;

  private get cells() { return this.view.cells; }
  private get letters() { return this.view.letters; }

  createGame(): void {
    this.lang = getLang();
    this.dict = dictFor(this.lang);
    this.used = new Set();
    this.level = 0;
    this.words = [];
    this.bonusFound = new Set();
    this.bonusCount = 0;
    this.hints = START_HINTS;
    this.timeLeft = 0;
    this.timeMax = 1;
    this.lastTick = 0;
    this.locked = true;
    this.streak = 0;
    this.chain = [];
    this.dragging = false;

    this.view = new LoopView(this);

    // time bar: in the HUD's right chip, after the clock
    this.timeBar = this.add.graphics().setData('chipWidth', TIME_W);
    this.hud.rightChip.setItems([this.timeBar]);

    this.buildButtons();
    // desktop: the keys, once per browser (landscape: over the crossword's foot)
    const L = this.view.L;
    showKeyHelp(this, L.land ? { x: L.gridCx, maxW: L.gridW, bottom: 20 } : { bottom: 150 });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onMove(p));
    this.input.on('pointerup', () => this.onUp());
    this.input.on('pointerupoutside', () => this.onUp());
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => this.onKey(e));

    this.nextLevel();
  }

  // ---------------------------------------------------------------- buttons

  /** A round touch face with the game's own glyph; acts on press. */
  private roundButton(x: number, y: number, icon: string, color: number, onClick: () => void): TouchFace {
    const b = new TouchFace(this, x, y, { texture: icon, color, radius: this.view.L.btnR, depth: 7 });
    b.disc.setInteractive({ useHandCursor: true }).on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      b.setHeld(true);
      this.time.delayedCall(120, () => b.setHeld(false));
      onClick();
    });
    return b;
  }

  private buildButtons(): void {
    const L = this.view.L;
    this.shuffleBtn = this.roundButton(L.shuffleX, L.btnY, 'll-shuffle', 0x4361ee, () => this.shuffleWheel());
    this.hintBtn = this.roundButton(L.hintX, L.btnY, 'll-bulb', 0xf4a261, () => this.useHint());
    const br = Math.round(L.btnR * 0.44);
    this.hintCount = txt(this, 0, -1, '', { title: true, size: 24, color: '#ffffff' });
    this.hintBadge = this.add.container(L.hintX + L.btnR * 0.72, L.btnY - L.btnR * 0.72, [
      this.add.circle(0, 0, br, BAD).setStrokeStyle(3, 0xffffff),
      this.hintCount,
    ]).setDepth(8);

    // bonus words: a star with a ring that fills up to the next free hint
    this.bonusRing = this.add.graphics();
    const star = this.add.image(0, BONUS_DY, 'll-star').setDisplaySize(64, 64).setTint(GOLD);
    this.bonusBtn = this.add.container(L.bonusX, L.btnY, [this.bonusRing, star]).setDepth(7);
    // the bonus words found, in a chip under the star
    this.bonusChip = hudChip(this, L.bonusX, L.btnY + 48, { align: 'center', label: t('bonus'), text: '0', size: 20, height: 34, depth: 8 });
    this.refreshButtons();
  }

  private refreshButtons(): void {
    this.hintCount.setText(String(this.hints));
    this.hintBtn.setAvailable(this.hints > 0);
    this.hintBadge.setAlpha(this.hints > 0 ? 1 : 0.55);
    const k = this.bonusCount % BONUS_PER_HINT;
    this.bonusRing.clear();
    this.bonusRing.lineStyle(8, 0x000000, 0.3).strokeCircle(0, BONUS_DY, 44);
    if (k > 0) {
      this.bonusRing.lineStyle(8, GOLD, 1);
      this.bonusRing.beginPath();
      this.bonusRing.arc(0, BONUS_DY, 44, -Math.PI / 2, -Math.PI / 2 + (k / BONUS_PER_HINT) * Math.PI * 2, false);
      this.bonusRing.strokePath();
    }
    this.bonusChip.setText(this.bonusCount);
  }

  // ---------------------------------------------------------------- levels

  private nextLevel(): void {
    this.level++;
    let shape = shapeFor(this.level);
    let puzzle: Puzzle | null = null;
    for (let i = 0; i < 4 && !puzzle; i++) {
      puzzle = makePuzzle(this.dict, shape, this.used, Math.random);
      if (!puzzle) shape = { len: Math.max(4, shape.len - 1), minWords: Math.max(3, shape.minWords - 1), maxWords: shape.maxWords };
    }
    if (!puzzle) {
      // the list ran out of unused bases: allow repeats
      this.used.clear();
      puzzle = makePuzzle(this.dict, shapeFor(this.level), this.used, Math.random)!;
    }
    this.puzzle = puzzle;
    this.hud.setLevel(this.level);
    this.timeMax = this.timeLeft = Math.round((22 + puzzle.words.length * 9 + (puzzle.base.length - 4) * 6) * Math.max(0.72, 1 - (this.level - 1) * 0.02));
    this.lastTick = 0;
    this.streak = 0;
    this.view.buildGrid(puzzle);
    this.words = puzzle.words.map((p, i) => ({ p, keys: this.view.keys[i], found: false }));
    this.view.buildWheel(puzzle.letters);
    this.clearChain();
    this.updateTimeUi();
    this.time.delayedCall(450, () => { this.locked = false; });
  }

  // ---------------------------------------------------------------- input

  private onDown(p: Phaser.Input.Pointer): void {
    if (this.locked || this.isOver) return;
    const L = this.view.letterAt(p.x, p.y, this.view.L.letterR + 8);
    if (!L) return;
    this.clearChain();
    this.dragging = true;
    this.pointer = { x: p.x, y: p.y };
    this.add_(L);
  }

  private onMove(p: Phaser.Input.Pointer): void {
    if (!this.dragging) return;
    this.pointer = { x: p.x, y: p.y };
    const L = this.view.letterAt(p.x, p.y, this.view.L.letterR - 6);
    if (L) {
      const idx = this.chain.indexOf(L);
      if (idx < 0) this.add_(L);
      else if (idx === this.chain.length - 2) this.pop_();
    }
    this.drawLine();
  }

  private onUp(): void {
    if (!this.dragging) return;
    this.dragging = false;
    this.submit();
  }

  private onKey(e: KeyboardEvent): void {
    if (this.locked || this.isOver || this.dragging) return;
    if (e.key === 'Enter') { this.submit(); return; }
    if (e.key === 'Backspace') { this.pop_(); this.drawLine(); return; }
    if (e.key === ' ') { this.shuffleWheel(); return; }
    if (e.key === '1' || e.key === '?') { this.useHint(); return; }
    if (e.key.length !== 1) return;
    const ch = upper(e.key);
    const free = this.letters.filter((L) => !this.chain.includes(L));
    const L = free.find((x) => x.ch === ch) ?? (this.lang === 'tr' ? free.find((x) => fold(x.ch) === fold(ch)) : undefined);
    if (L) { this.add_(L); this.drawLine(); }
    else if (/\p{L}/u.test(e.key)) this.nudgePreview();
  }

  private add_(L: WheelLetter): void {
    this.chain.push(L);
    this.view.press(L);
    this.sfx('sel', { rate: 0.9 + this.chain.length * 0.08 });
    this.refreshPreview();
  }

  private pop_(): void {
    const L = this.chain.pop();
    if (!L) return;
    this.view.release(L);
    this.refreshPreview();
  }

  private clearChain(): void {
    for (const L of this.chain) this.view.release(L);
    this.chain = [];
    this.view.lineG.clear();
    this.refreshPreview();
  }

  private drawLine(): void {
    this.view.drawLine(this.chain, this.dragging ? this.pointer : null);
  }

  private refreshPreview(color = ACCENT): void {
    this.view.setPreview(this.chain.map((L) => L.ch).join(''), color);
  }

  private nudgePreview(): void {
    const x = this.view.L.previewX;
    this.tweens.add({ targets: this.view.preview, x: x + 10, duration: 40, yoyo: true, repeat: 2, onComplete: () => this.view.preview.setX(x) });
  }

  // ---------------------------------------------------------------- words

  private submit(): void {
    const word = this.chain.map((L) => L.ch).join('');
    this.view.lineG.clear();
    if (word.length < 2) { this.clearChain(); return; }
    const gw = this.words.find((w) => w.p.word === word);
    if (gw && !gw.found) this.foundWord(gw);
    else if (gw) this.repeat(t('already'), () => this.view.pulse(gw.keys));
    else if (this.puzzle.bonus.has(word) && !this.bonusFound.has(word)) this.foundBonus(word);
    else if (this.bonusFound.has(word)) this.repeat(t('already'));
    else this.wrong(word.length < 3 ? t('tooShort') : '');
  }

  /** Flies the preview letters into the word's cells, then reveals them. */
  private foundWord(gw: GridWord): void {
    gw.found = true;
    this.streak++;
    const word = gw.p.word;
    const full = word.length === this.puzzle.base.length;
    const pts = word.length * 10 * (full ? 2 : 1) + Math.min(this.streak - 1, 5) * 5;
    this.refreshPreview(GOOD);
    this.sfx('found');
    this.view.flyWord(word, gw.keys, true);
    const mid = this.cells.get(gw.keys[Math.floor(gw.keys.length / 2)])!;
    this.time.delayedCall(300 + word.length * 55, () => {
      this.addScore(pts, mid.x, mid.y - 30);
      this.autoComplete();
      const last = this.words.every((w) => w.found);
      if (full && !last) {
        this.banner(t('fullWord'), GOLD);
        shake(this, 0.006, 160);
      } else if (this.streak >= 3 && !last) {
        this.banner(t(this.streak >= 5 ? 'praise3' : this.streak >= 4 ? 'praise2' : 'praise1'), 0xffffff);
      }
      this.checkClear();
    });
    this.time.delayedCall(260, () => this.clearChain());
  }

  private reveal(k: string, tint: number): void {
    this.view.reveal(k, tint, true);
  }

  /** Words whose every cell is already shown count as found (half points). */
  private autoComplete(): void {
    for (const gw of this.words) {
      if (gw.found || !gw.keys.every((k) => this.cells.get(k)!.shown)) continue;
      gw.found = true;
      const mid = this.cells.get(gw.keys[Math.floor(gw.keys.length / 2)])!;
      this.addScore(gw.p.word.length * 5, mid.x, mid.y - 30);
      this.view.pulse(gw.keys);
    }
  }

  private foundBonus(word: string): void {
    const V = this.view.L;
    this.bonusFound.add(word);
    this.bonusCount++;
    this.refreshPreview(GOLD);
    this.sfx('bonus');
    const star = this.add.image(V.previewX, V.previewY, 'll-star').setTint(GOLD).setDisplaySize(56, 56).setDepth(20);
    this.tweens.add({
      targets: star, x: this.bonusBtn.x, y: this.bonusBtn.y + BONUS_DY, angle: 360, duration: 520, ease: 'Cubic.easeIn',
      onComplete: () => {
        star.destroy();
        burst(this, this.bonusBtn.x, this.bonusBtn.y, [GOLD, 0xffffff], 10, 160);
        this.tweens.add({ targets: this.bonusBtn, scale: 1.18, duration: 110, yoyo: true });
        this.addScore(word.length * 5, this.bonusBtn.x, this.bonusBtn.y - 70);
        if (this.bonusCount % BONUS_PER_HINT === 0) {
          this.hints++;
          this.sfx('hint');
          popup(this, this.hintBtn.x, this.hintBtn.y - 80, t('newHint'), '#ffd23f', 30);
          this.tweens.add({ targets: [this.hintBtn.root, this.hintBadge], scale: 1.2, duration: 140, yoyo: true });
        }
        this.refreshButtons();
      },
    });
    popup(this, V.previewX, V.msgY, t('bonusWord'), '#ffd23f', 30);
    this.time.delayedCall(300, () => this.clearChain());
  }

  private repeat(msg: string, extra?: () => void): void {
    const V = this.view.L;
    this.refreshPreview(0x8d99ae);
    this.sfx('dup');
    popup(this, V.previewX, V.msgY, msg, '#e0e7ff', 28);
    extra?.();
    this.time.delayedCall(320, () => this.clearChain());
  }

  private wrong(msg: string): void {
    const V = this.view.L;
    this.streak = 0;
    this.refreshPreview(BAD);
    this.sfx('wrong');
    if (msg) popup(this, V.previewX, V.msgY, msg, '#ffb3c1', 28);
    this.tweens.add({
      targets: this.view.preview, x: V.previewX + 14, duration: 45, yoyo: true, repeat: 3,
      onComplete: () => { this.view.preview.setX(V.previewX); this.clearChain(); },
    });
  }

  private banner(text: string, color: number): void {
    const V = this.view.L;
    const b = txt(this, V.previewX, V.bannerY, text, { title: true, size: 44, color: Phaser.Display.Color.IntegerToColor(color).rgba, wrap: V.land ? 360 : 680 }).setDepth(30).setScale(0.4).setAlpha(0);
    this.tweens.add({ targets: b, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: b, y: b.y - 50, alpha: 0, duration: 400, delay: 700, onComplete: () => b.destroy() });
  }

  // ---------------------------------------------------------------- helpers: hint, shuffle, clear

  private useHint(): void {
    if (this.locked || this.isOver) return;
    if (this.hints <= 0) {
      this.sfx('dup');
      this.tweens.add({ targets: this.hintBtn.root, angle: 8, duration: 50, yoyo: true, repeat: 3, onComplete: () => this.hintBtn.root.setAngle(0) });
      return;
    }
    // the unfound word with the fewest hidden letters gets its first hidden letter
    const open = this.words.filter((w) => !w.found);
    if (!open.length) return;
    const hidden = (w: GridWord) => w.keys.filter((k) => !this.cells.get(k)!.shown).length;
    open.sort((a, b) => hidden(a) - hidden(b));
    const k = open[0].keys.find((key) => !this.cells.get(key)!.shown);
    if (!k) return;
    this.hints--;
    this.refreshButtons();
    this.sfx('hint');
    const cell = this.cells.get(k)!;
    const bulb = this.add.image(this.hintBtn.x, this.hintBtn.y, 'll-bulb').setDisplaySize(50, 50).setTint(GOLD).setDepth(20);
    this.tweens.add({
      targets: bulb, x: cell.x, y: cell.y, duration: 380, ease: 'Cubic.easeInOut',
      onComplete: () => {
        bulb.destroy();
        this.reveal(k, GOLD);
        this.autoComplete();
        this.checkClear();
      },
    });
  }

  private shuffleWheel(): void {
    if (this.locked || this.isOver || this.dragging) return;
    this.clearChain();
    const n = this.letters.length;
    const slots = Phaser.Utils.Array.Shuffle([...Array(n).keys()]);
    if (slots.every((s, i) => s === this.letters[i].slot)) slots.push(slots.shift()!);
    this.sfx('shuffle');
    this.view.shuffle(slots);
  }

  private checkClear(): void {
    if (this.isOver || this.locked || !this.words.every((w) => w.found)) return;
    this.locked = true;
    this.dragging = false;
    this.clearChain();
    this.sfx('clear', { exact: true });
    const bonus = Math.ceil(this.timeLeft) * 3 + this.level * 20;
    // a wave across the grid
    this.view.wave(true);
    const V = this.view.L, cx = V.gridCx, cy = V.gridTop + V.gridH / 2, bw = Math.min(V.gridW, 640);
    const band = this.add.graphics().setDepth(29).setAlpha(0);
    band.fillStyle(0x10132e, 0.82).fillRoundedRect(cx - bw / 2, cy - 70, bw, 170, 34);
    band.lineStyle(3, GOLD, 0.6).strokeRoundedRect(cx - bw / 2, cy - 70, bw, 170, 34);
    this.tweens.add({ targets: band, alpha: 1, duration: 200 });
    const title = txt(this, cx, cy, t('levelClear'), { title: true, size: 58, color: '#ffd23f', wrap: bw - 20 }).setDepth(30).setScale(0.3);
    const sub = txt(this, cx, cy + 64, `${t('timeBonus')} +${bonus}`, { size: 30, color: '#ffffff' }).setDepth(30).setAlpha(0);
    this.tweens.add({ targets: title, scale: 1, duration: 360, ease: 'Back.easeOut' });
    this.tweens.add({ targets: sub, alpha: 1, duration: 300, delay: 300 });
    this.time.delayedCall(500, () => this.addScore(bonus));
    this.time.delayedCall(1700, () => {
      this.tweens.add({ targets: [title, sub, band], alpha: 0, duration: 250, onComplete: () => { title.destroy(); sub.destroy(); band.destroy(); } });
      this.tweens.add({
        targets: [this.view.gridLayer, this.view.wheelLayer], alpha: 0, duration: 250,
        onComplete: () => {
          this.view.gridLayer.setAlpha(1);
          this.view.wheelLayer.setAlpha(1);
          if (!this.isOver) this.nextLevel();
        },
      });
    });
  }

  // ---------------------------------------------------------------- clock

  private updateTimeUi(): void {
    const f = Phaser.Math.Clamp(this.timeLeft / this.timeMax, 0, 1);
    const h = 12;
    this.timeBar.clear().fillStyle(0x000000, 0.3).fillRoundedRect(-TIME_W / 2, -h / 2, TIME_W, h, h / 2);
    if (f > 0) this.timeBar.fillStyle(this.timeLeft <= 10 ? BAD : f < 0.4 ? GOLD : GOOD, 1).fillRoundedRect(-TIME_W / 2, -h / 2, Math.max(h, TIME_W * f), h, h / 2);
    const s = Math.max(0, Math.ceil(this.timeLeft));
    this.hud.setRight(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
  }

  updateGame(_time: number, delta: number): void {
    if (this.dragging) this.drawLine();
    if (this.locked) return;
    this.timeLeft -= delta / 1000;
    const whole = Math.ceil(this.timeLeft);
    if (whole <= 10 && whole > 0 && whole !== this.lastTick) {
      this.lastTick = whole;
      this.sfx('tick');
      this.tweens.add({ targets: this.timeBar, scaleY: 1.6, duration: 90, yoyo: true });
    }
    this.updateTimeUi();
    if (this.timeLeft <= 0) {
      this.locked = true;
      this.dragging = false;
      this.clearChain();
      this.sfx('timeup');
      // show the missed words before the result screen
      for (const gw of this.words) if (!gw.found) gw.keys.forEach((k) => this.reveal(k, BAD));
      this.endGame({ title: t('timeUp'), delay: 1400 });
    }
  }
}
