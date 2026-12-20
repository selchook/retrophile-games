import Phaser from 'phaser';
import {
  ArcadeScene, SkinButton, Controls, burst, shake, txt, t, storage, COLORS, StickDir, type Dir4,
  hudChip, HudChip, HUD_ROW_Y, HUD_ROW2_Y, HUD_MARGIN, isLandscape, showKeyHelp, themeText, themeCard,
  TouchFace, TOUCH_COLORS, type TouchIcon,
} from '@core';
import { PAGE_BTN } from './theme';
import { PALETTE, makeSymbols, softFlash, banner } from './symbols';
import { generate, slide, DIRS, type Level } from './logic';
import { BG, MazeView, boardArea, fitLevel } from './board';

const LEVELS = 60;
const PER_PAGE = 20;
const KEY_MAX = 'paint-roll:max';
const KEY_STARS = 'paint-roll:stars';
/** A run is a set of this many cleared levels; then the score goes to the leaderboard. */
const SET_LEN = 5;
/** Points per second left on the level's bonus clock (the clock never ends the run). */
const BONUS_PER_SEC = 2;
/** Stick direction to the slide direction index of `logic.ts` (right, left, down, up). */
const STICK_DIR: Record<Dir4, number> = { right: 0, left: 1, down: 2, up: 3 };

type Phase = 'select' | 'play' | 'clear';

/** The level select's grid: 4 x 5 in portrait, 5 x 4 in landscape. */
interface SelectGrid { cols: number; x: (c: number) => number; y: (r: number) => number; k: number }
const SELECT: Record<'land' | 'port', SelectGrid> = {
  port: { cols: 4, x: (c) => 360 + (c - 1.5) * 160, y: (r) => 310 + r * 160, k: 1 },
  land: { cols: 5, x: (c) => 640 + (c - 2) * 150, y: (r) => 252 + r * 128, k: 0.84 },
};

interface Snapshot { pos: number; painted: number[]; moves: number }

export class PlayScene extends ArcadeScene {
  private phase: Phase = 'select';
  private level = 1;
  private lv!: Level;
  private view!: MazeView;
  private land = false;
  private barW = 420;
  private pos = 0;
  private painted = new Set<number>();
  private moves = 0;
  private undoStack: Snapshot[] = [];
  private sliding = false;
  private queued = -1;
  private timeLeft = 0;
  private timeMax = 1;
  private cleared = 0;          // levels cleared in this run (set)
  private gen = 0;              // bumps whenever the board is torn down: stale slide callbacks bail out
  private colour = 0;
  private faces: Array<{ face: TouchFace; zone: Phaser.GameObjects.Zone }> = [];
  private info!: HudChip;
  private setChip!: HudChip;
  private bonusChip!: HudChip;
  private timerBar!: Phaser.GameObjects.Graphics;
  private pips!: Phaser.GameObjects.Graphics;
  private selectUi: Phaser.GameObjects.GameObject[] = [];
  private page = 0;
  private focus = 1;
  private focusRing?: Phaser.GameObjects.Rectangle;
  private controls!: Controls;
  private stick!: StickDir;
  private keyHelpDone = false;

  /** The view's paint tiles and ball (the finale recipe paints through these). */
  private get paintRects(): Map<number, Phaser.GameObjects.Container> { return this.view.paintRects; }
  private get ball(): Phaser.GameObjects.Container { return this.view.ball!; }
  private get cell(): number { return this.view.cell; }
  private get grid(): SelectGrid { return SELECT[this.land ? 'land' : 'port']; }

  createGame(): void {
    makeSymbols(this);
    this.phase = 'select'; this.level = 1; this.pos = 0; this.painted = new Set(); this.moves = 0;
    this.undoStack = []; this.sliding = false; this.queued = -1; this.timeLeft = 0; this.timeMax = 1; this.cleared = 0; this.gen++;
    this.selectUi = []; this.page = 0; this.focusRing = undefined; this.faces = [];
    this.land = isLandscape();
    const { width: W, height: H } = this.scale;

    this.add.rectangle(0, 0, W, H, BG).setOrigin(0).setDepth(-20);
    this.view = new MazeView(this);
    // HUD row 2 (and row 3 in portrait) while a level is on: moves and par, the set's progress
    // pips, and the bonus clock with its bar (in landscape between the two on row 2)
    this.barW = this.land ? 300 : 420;
    this.info = hudChip(this, HUD_MARGIN, HUD_ROW2_Y, { text: '' }).setVisible(false);
    this.pips = this.add.graphics().setData('chipWidth', SET_LEN * 26 + (SET_LEN - 1) * 12);
    this.setChip = hudChip(this, W - HUD_MARGIN, HUD_ROW2_Y, { align: 'right', label: t('set'), items: [this.pips] }).setVisible(false);
    this.timerBar = this.add.graphics().setData('chipWidth', this.barW);
    this.bonusChip = hudChip(this, W / 2, this.land ? HUD_ROW2_Y : HUD_ROW2_Y + (HUD_ROW2_Y - HUD_ROW_Y), {
      align: 'center', label: t('timeBonus'), text: '+0', color: '#5dff7a', minWidth: this.land ? 0 : W - HUD_MARGIN * 2, items: [this.timerBar],
    }).setVisible(false);

    // touch: the standard floating stick, anywhere on the screen; each flick sends the ball
    this.controls = new Controls(this, { joystick: true });
    this.stick = new StickDir(this.controls);
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => this.onKey(e));
    this.showSelect();
  }

  // ---------- level select ----------
  private maxLevel(): number { return Phaser.Math.Clamp(storage.get<number>(KEY_MAX, 1), 1, LEVELS); }
  private starsOf(): number[] { return storage.get<number[]>(KEY_STARS, []); }

  private showSelect(): void {
    this.phase = 'select';
    this.clearBoard();
    this.faces.forEach(({ face, zone }) => { face.root.destroy(); zone.destroy(); });
    this.faces = [];
    for (const c of [this.info, this.setChip, this.bonusChip]) c.setVisible(false);
    this.hud.setRight('');
    const max = this.maxLevel();
    this.focus = Math.min(max, this.focus > 1 ? this.focus : max);
    this.page = Math.floor((this.focus - 1) / PER_PAGE);
    this.drawSelect();
  }

  private drawSelect(): void {
    if (this.focusRing) this.tweens.killTweensOf(this.focusRing);
    this.selectUi.forEach((o) => o.destroy());
    this.selectUi = [];
    const max = this.maxLevel();
    const stars = this.starsOf();
    const G = this.grid, land = this.land;
    const W = this.scale.width;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => { this.selectUi.push(o); return o; };
    add(themeText(this, W / 2, land ? 118 : 148, t('chooseLevel'), { size: land ? 40 : 46, color: '#ffd23f' }));
    const total = stars.reduce((a, b) => a + (b || 0), 0);
    const starsY = land ? 172 : 212;
    add(this.add.image(W / 2 - 60, starsY, 'icon-star').setScale(0.45).setTint(0xffd23f));
    add(txt(this, W / 2 - 30, starsY, `${total} / ${LEVELS * 3}`, { size: 28 }).setOrigin(0, 0.5));
    for (let i = 0; i < PER_PAGE; i++) {
      const n = this.page * PER_PAGE + i + 1;
      if (n > LEVELS) break;
      const c = i % G.cols, r = Math.floor(i / G.cols);
      const open = n <= max;
      const col = PALETTE[(n - 1) % PALETTE.length];
      const box = add(this.add.container(G.x(c), G.y(r)));
      const bg = this.add.rectangle(0, 0, 138, 138, open ? col : 0x2c2545).setStrokeStyle(5, 0x000000, 0.8);
      const shine = this.add.rectangle(0, -58, 118, 6, 0xffffff, open ? 0.35 : 0.08);
      const label = txt(this, 0, -14, String(n), { title: true, size: 30, color: open ? '#ffffff' : '#6b6488' });
      box.add([this.add.rectangle(4, 8, 138, 138, 0x000000, 0.5), bg, shine, label]);
      if (open) {
        for (let s = 0; s < 3; s++) {
          box.add(this.add.image((s - 1) * 38, 38, 'icon-star').setScale(0.62).setTint((stars[n - 1] ?? 0) > s ? 0xffd23f : 0x3a3352));
        }
        box.setSize(138, 138).setInteractive({ useHandCursor: true });
        box.on('pointerup', () => this.startLevel(n));
      } else {
        box.add(this.add.image(0, 40, 'icon-star').setScale(0.42).setTint(0x3a3352).setAlpha(0.5));
      }
      box.setScale(0);
      this.tweens.add({ targets: box, scale: G.k, duration: 260, delay: i * 18, ease: 'Back.easeOut' });
    }
    this.focusRing = add(this.add.rectangle(0, 0, 156 * G.k, 156 * G.k).setStrokeStyle(6, 0xffffff).setDepth(10));
    this.placeFocus();
    const pages = Math.ceil(LEVELS / PER_PAGE);
    // portrait: paging under the grid; landscape: a column each side of it
    const prev: [number, number] = land ? [150, 380] : [110, 1185];
    const next: [number, number] = land ? [1130, 380] : [610, 1185];
    if (this.page > 0) add(new SkinButton(this, prev[0], prev[1], '<', () => this.flip(-1), { width: PAGE_BTN.w, height: PAGE_BTN.h }));
    if (this.page < pages - 1) add(new SkinButton(this, next[0], next[1], '>', () => this.flip(1), { width: PAGE_BTN.w, height: PAGE_BTN.h }));
    add(txt(this, land ? 1130 : 360, land ? 470 : 1185, `${this.page + 1} / ${pages}`, { title: true, size: 22, color: '#aab0d0' }));
    add(themeText(this, land ? 150 : 360, land ? 470 : 1130, `${t('set')} ${this.cleared} / ${SET_LEN}`, { size: 26, color: '#ffd23f' }));
    add(txt(this, land ? 150 : 360, land ? 580 : 1080, t('selectHint'), { size: land ? 20 : 24, color: '#aab0d0', wrap: land ? 230 : 640 }));
  }

  private placeFocus(): void {
    const i = this.focus - 1 - this.page * PER_PAGE;
    if (!this.focusRing) return;
    const G = this.grid;
    const c = i % G.cols, r = Math.floor(i / G.cols);
    this.focusRing.setPosition(G.x(c), G.y(r)).setVisible(i >= 0 && i < PER_PAGE);
    this.tweens.killTweensOf(this.focusRing);
    this.focusRing.setAlpha(1);
    this.tweens.add({ targets: this.focusRing, alpha: 0.4, duration: 500, yoyo: true, repeat: -1 });
  }

  private flip(dir: number): void {
    const pages = Math.ceil(LEVELS / PER_PAGE);
    this.page = Phaser.Math.Clamp(this.page + dir, 0, pages - 1);
    this.focus = Phaser.Math.Clamp(this.page * PER_PAGE + 1, 1, this.maxLevel());
    if (Math.floor((this.focus - 1) / PER_PAGE) !== this.page) this.focus = this.page * PER_PAGE + 1;
    this.drawSelect();
    this.sfx('turn', { volume: 0.4 });
  }

  // ---------- level ----------
  private startLevel(n: number): void {
    if (this.isOver) return;
    if (this.focusRing) this.tweens.killTweensOf(this.focusRing);
    this.selectUi.forEach((o) => o.destroy());
    this.selectUi = [];
    this.focusRing = undefined;
    this.level = n;
    this.focus = n;
    this.sfx('start', { volume: 0.5 });
    this.buildLevel();
  }

  private clearBoard(): void {
    this.gen++;
    this.sliding = false;
    this.queued = -1;
    this.view.clear();
  }

  private buildLevel(): void {
    this.clearBoard();
    // a tall maze lies on its side in landscape when that makes its cells bigger (board.ts fitLevel)
    const area = boardArea(this.land);
    this.lv = fitLevel(generate(this.level), area);
    const lv = this.lv;
    this.colour = (this.level - 1) % PALETTE.length;
    this.view.build(lv, this.colour, area);

    this.pos = lv.start;
    this.painted = new Set([lv.start]);
    this.paintRects.get(lv.start)?.setVisible(true);
    this.moves = 0;
    this.undoStack = [];
    this.sliding = false;
    this.queued = -1;
    this.timeMax = Math.round(20 + lv.floorCount * 0.6 + lv.par * 2.5);
    this.timeLeft = this.timeMax;
    this.phase = 'play';
    this.buildButtons();
    this.updateInfo();
    this.drawPips();
    banner(this, this.scale.height / 2, `${t('level')} ${this.level}`, '#ffd23f', 40);
    if (!this.keyHelpDone) {
      this.keyHelpDone = true;
      // the keyboard controls (desktop), once per run: under the maze in portrait, beside it in landscape
      showKeyHelp(this, this.land ? { x: 1180, maxW: 190, bottom: 40 } : { bottom: 160 });
    }
  }

  /**
   * UNDO, RESTART and LEVELS: house-icon faces (a curved arrow, the restart arrow, the map) in a row under
   * the maze in portrait and a column right of it in landscape. Touch, mouse and keys (Z, R, L).
   */
  private buildButtons(): void {
    this.faces.forEach(({ face, zone }) => { face.root.destroy(); zone.destroy(); });
    this.faces = [];
    const defs: Array<[TouchIcon, number, () => void]> = [
      ['undo', 0x2f6fd0, () => this.undo()],
      ['restart', TOUCH_COLORS.restart, () => this.restartLevel()],
      ['map', 0x55508a, () => this.toSelect()],
    ];
    defs.forEach(([icon, color, act], k) => {
      const x = this.land ? 1180 : 360 + (k - 1) * 150, y = this.land ? 250 + k * 130 : 1185;
      const r = this.land ? 50 : 56;
      const face = new TouchFace(this, x, y, { icon, color, radius: r, depth: 40 });
      const zone = this.add.zone(x, y, r * 2 + 16, r * 2 + 16).setInteractive({ useHandCursor: true }).setDepth(41);
      zone.on('pointerdown', () => face.setHeld(true));
      zone.on('pointerout', () => face.setHeld(false));
      zone.on('pointerup', () => { face.setHeld(false); act(); });
      this.faces.push({ face, zone });
    });
  }

  /** Back to the level select from a level (the run and its score carry on). */
  private toSelect(): void {
    if (this.phase !== 'play' || this.isOver) return;
    this.showSelect();
  }

  /** Progress through the set: one paint tile per level cleared in this run. */
  private drawPips(): void {
    const g = this.pips;
    g.clear();
    const s = 26, gap = 12, x0 = -(SET_LEN * s + (SET_LEN - 1) * gap) / 2;
    for (let i = 0; i < SET_LEN; i++) {
      const x = x0 + i * (s + gap);
      g.fillStyle(i < this.cleared ? PALETTE[i % PALETTE.length] : 0x2c2545, 1).fillRoundedRect(x, -s / 2, s, s, 6);
      g.lineStyle(3, i < this.cleared ? 0xffffff : 0x6b6488, i < this.cleared ? 0.9 : 1).strokeRoundedRect(x, -s / 2, s, s, 6);
    }
  }

  private cellXY(i: number): { x: number; y: number } { return this.view.cellXY(i); }

  private updateInfo(): void {
    this.hud.setLevel(this.level);
    this.info.setVisible(true).setText(`${t('moves')} ${this.moves} · ${t('par')} ${this.lv.par}`);
    this.info.setTextColor(this.moves > this.lv.par ? '#ff8a1f' : '#f3f2f2');
    this.setChip.setVisible(true);
    this.bonusChip.setVisible(true);
  }

  // ---------- moves ----------
  private onKey(e: KeyboardEvent): void {
    if (this.isOver) return;
    const dir = ({ ArrowRight: 0, KeyD: 0, ArrowLeft: 1, KeyA: 1, ArrowDown: 2, KeyS: 2, ArrowUp: 3, KeyW: 3 } as Record<string, number>)[e.code];
    if (this.phase === 'select') {
      const max = this.maxLevel();
      if (dir !== undefined) {
        const cols = this.grid.cols;
        const step = [1, -1, cols, -cols][dir];
        const nf = Phaser.Math.Clamp(this.focus + step, 1, max);
        if (nf === this.focus) return;
        this.focus = nf;
        const pg = Math.floor((nf - 1) / PER_PAGE);
        if (pg !== this.page) { this.page = pg; this.drawSelect(); } else this.placeFocus();
        this.sfx('turn', { volume: 0.3 });
      } else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyZ') {
        this.startLevel(this.focus);
      }
      return;
    }
    if (this.phase !== 'play') return;
    if (dir !== undefined) this.move(dir);
    else if (e.code === 'KeyZ' || e.code === 'Backspace') this.undo();
    else if (e.code === 'KeyR' || e.code === 'KeyX') this.restartLevel();
    else if (e.code === 'KeyL') this.toSelect();
  }

  private move(d: number): void {
    if (this.phase !== 'play') return;
    if (this.sliding) { this.queued = d; return; }
    const s = slide(this.lv, this.pos, d);
    if (!s.path.length) {
      // bump against the wall
      const [dx, dy] = DIRS[d];
      this.tweens.add({ targets: this.ball, x: this.ball.x + dx * 8, y: this.ball.y + dy * 8, duration: 50, yoyo: true });
      this.sfx('bump', { volume: 0.35 });
      return;
    }
    this.undoStack.push({ pos: this.pos, painted: [...this.painted], moves: this.moves });
    this.moves++;
    this.updateInfo();
    this.sliding = true;
    this.view.trail?.start();
    const to = this.cellXY(s.end);
    const [dx, dy] = DIRS[d];
    this.ball.setScale(dx ? 1.15 : 0.88, dy ? 1.15 : 0.88);
    this.sfx('roll', { volume: 0.35 });
    let k = 0;
    const gen = this.gen;
    this.tweens.add({
      targets: this.ball, x: to.x, y: to.y, duration: 50 + s.path.length * 42, ease: 'Sine.easeIn',
      onUpdate: () => {
        while (k < s.path.length) {
          const c = this.cellXY(s.path[k]);
          const passed = dx > 0 ? this.ball.x >= c.x - 2 : dx < 0 ? this.ball.x <= c.x + 2 : dy > 0 ? this.ball.y >= c.y - 2 : this.ball.y <= c.y + 2;
          if (!passed) break;
          this.paint(s.path[k]);
          k++;
        }
      },
      onComplete: () => {
        if (gen !== this.gen) return;
        s.path.forEach((c) => this.paint(c));
        this.pos = s.end;
        this.sliding = false;
        this.view.trail?.stop();
        this.ball.setScale(dx ? 0.8 : 1.2, dy ? 0.8 : 1.2);
        this.tweens.add({ targets: this.ball, scaleX: 1, scaleY: 1, duration: 120, ease: 'Back.easeOut' });
        this.cameras.main.shake(70, 0.003);
        this.sfx('stop', { volume: 0.45 });
        burst(this, to.x + dx * this.cell * 0.45, to.y + dy * this.cell * 0.45, [PALETTE[this.colour], 0xffffff], 8, 160);
        if (this.painted.size === this.lv.floorCount) { this.levelClear(); return; }
        if (this.queued >= 0) { const q = this.queued; this.queued = -1; this.move(q); }
      },
    });
  }

  private paint(i: number): void {
    if (this.painted.has(i)) return;
    this.painted.add(i);
    if (!this.paintRects.has(i)) return;
    this.view.paintTile(i);
    const frac = this.painted.size / this.lv.floorCount;
    this.sfx('paint', { volume: 0.3, exact: true, rate: 0.85 + frac * 0.7 });
  }

  private undo(): void {
    if (this.phase !== 'play' || this.sliding) return;
    const s = this.undoStack.pop();
    if (!s) { this.sfx('bump', { volume: 0.3 }); return; }
    this.pos = s.pos;
    this.moves = s.moves;
    this.painted = new Set(s.painted);
    this.view.showPainted(this.painted);
    const { x, y } = this.cellXY(this.pos);
    this.tweens.add({ targets: this.ball, x, y, duration: 120, ease: 'Cubic.easeOut' });
    this.sfx('undo', { volume: 0.5 });
    this.updateInfo();
  }

  private restartLevel(): void {
    if (this.phase !== 'play' || this.sliding || !this.undoStack.length) return;
    const first = this.undoStack[0];
    this.undoStack = [];
    this.pos = first.pos;
    this.moves = 0;
    this.painted = new Set(first.painted);
    this.view.showPainted(this.painted);
    const { x, y } = this.cellXY(this.pos);
    this.ball.setPosition(x, y).setScale(0.3);
    this.tweens.add({ targets: this.ball, scale: 1, duration: 220, ease: 'Back.easeOut' });
    this.sfx('restart', { volume: 0.5 });
    this.updateInfo();
  }

  private levelClear(): void {
    this.phase = 'clear';
    const par = this.lv.par;
    const stars = this.moves <= par ? 3 : this.moves <= par + Math.max(1, Math.ceil(par * 0.25)) ? 2 : 1;
    const bonus = Math.ceil(this.timeLeft) * BONUS_PER_SEC;
    const pts = stars * 100 + this.level * 20 + bonus;
    this.cleared++;
    this.drawPips();
    this.bonusChip.setText(`+${bonus}`);
    // save progress
    const all = this.starsOf();
    all[this.level - 1] = Math.max(all[this.level - 1] ?? 0, stars);
    storage.set(KEY_STARS, all);
    storage.set(KEY_MAX, Math.max(this.maxLevel(), Math.min(LEVELS, this.level + 1)));
    this.addScore(pts);

    this.sfx('clear', { volume: 0.6, exact: true });
    softFlash(this, 0xffffff, 100, 0.25);
    shake(this, 0.008, 200);
    this.view.wave();
    burst(this, this.ball.x, this.ball.y, [PALETTE[this.colour], 0xffffff, 0xffd23f], 50, 520);

    // the clear card: the theme's card (theme.ts cards) in the middle of the screen
    const panel = this.add.container(this.scale.width / 2, this.scale.height / 2).setDepth(60);
    panel.add(themeCard(this, 0, 0, 600, 380));
    panel.add(themeText(this, 0, -112, t('levelClear'), { size: 44, color: '#7dff8a' }));
    for (let s = 0; s < 3; s++) {
      const st = this.add.image((s - 1) * 110, -10, 'icon-star').setScale(0).setTint(s < stars ? 0xffd23f : 0x3a3352);
      panel.add(st);
      this.tweens.add({ targets: st, scale: 1.7, duration: 280, delay: 250 + s * 200, ease: 'Back.easeOut' });
      if (s < stars) this.time.delayedCall(250 + s * 200, () => this.sfx('star', { volume: 0.5, exact: true, rate: 1 + s * 0.12 }));
    }
    panel.add(txt(this, 0, 86, `${t('moves')} ${this.moves} · ${t('par')} ${par}   +${pts}`, { size: 28, color: '#ffd23f' }));
    panel.add(txt(this, 0, 134, `${t('timeBonus')} +${bonus}  ·  ${t('set')} ${this.cleared} / ${SET_LEN}`, { size: 24, color: '#aab0d0' }));
    panel.setScale(0.4).setAlpha(0);
    this.tweens.add({ targets: panel, scale: 1, alpha: 1, duration: 300, ease: 'Back.easeOut' });

    const setDone = this.cleared >= SET_LEN;
    this.time.delayedCall(2100, () => {
      panel.destroy();
      if (this.isOver) return;
      // the run ends after a set of levels (or the last level): the score goes to the leaderboard
      if (this.level >= LEVELS) { this.endGame({ win: true, title: t('allClear'), delay: 200 }); return; }
      if (setDone) { this.endGame({ win: true, title: t('setDone'), delay: 200 }); return; }
      this.level++;
      this.focus = this.level;
      this.buildLevel();
    });
  }

  // ---------- update ----------
  updateGame(_time: number, delta: number): void {
    this.stick.update(delta);
    if (this.phase !== 'play') return;
    if (this.stick.pressed) this.move(STICK_DIR[this.stick.pressed]);
    // the bonus clock only shrinks the time bonus; a calm puzzle never fails on time
    this.timeLeft = Math.max(0, this.timeLeft - delta / 1000);
    const f = this.timeLeft / this.timeMax;
    const g = this.timerBar;
    g.clear();
    const bw = this.barW;
    g.fillStyle(0x000000, 0.35).fillRoundedRect(-bw / 2, -11, bw, 22, 11);
    if (f > 0) g.fillStyle(f < 0.35 ? COLORS.yellow : COLORS.green, 1).fillRoundedRect(-bw / 2 + 2, -9, Math.max(18, (bw - 4) * f), 18, 9);
    this.bonusChip.setText(`+${Math.ceil(this.timeLeft) * BONUS_PER_SEC}`).setTextColor(f > 0 ? '#5dff7a' : '#8a84a8');
  }
}
