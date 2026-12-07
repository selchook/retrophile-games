import Phaser from 'phaser';
import {
  ArcadeScene, TouchFace, burst, shake, flash, t, txt, rng, COLORS, hudChip, HudChip, HUD_MARGIN, showKeyHelp,
} from '@core';
import { Tubes, Move, generate, levelSpec, lowerBound, pour, unpour, pourCount, usefulMoves, solved, isDone, top } from './logic';
import { LIQUIDS, TUBE_W, TUBE_H, makeTextures, surfaceY } from './art';
import { LIFT, layout, tubeSpots, makeTube, drawTube, drawRoom, Racks, pourTween, splash, type TubeView, type Layout } from './board';

const UNDOS = 3;
const MAX_MULT = 5;
/** Faces of the two help buttons: a violet undo, a teal extra tube. */
const UNDO_COLOR = 0x7b4fd8, TUBE_COLOR = 0x2a9d8f;

export class PlayScene extends ArcadeScene {
  private tubes: Tubes = [];
  private views: TubeView[] = [];
  private history: Move[] = [];
  private level = 1;
  private moves = 0;
  private par = 0;
  private mult = 1;
  private undos = UNDOS;
  private extraUsed = false;
  private helped = false;
  private selected = -1;
  private cursor = 0;
  private busy = false;
  private running = false;
  private timeLeft = 0;
  private timeTotal = 1;
  private lastTick = 0;
  private perRow = 1;
  private stream!: Phaser.GameObjects.Graphics;
  private cursorMark!: Phaser.GameObjects.Graphics;
  private info!: HudChip;
  private timeChip!: HudChip;
  private hint!: Phaser.GameObjects.Text;
  private multChip: HudChip | null = null;
  private bar!: Phaser.GameObjects.Graphics;
  private undoBtn!: TouchFace;
  private tubeBtn!: TouchFace;
  private undoChip!: HudChip;
  private tubeChip!: HudChip;
  private racks!: Racks;
  private pointerUsed = false;
  /** The layout of this run's orientation (board.ts). */
  L!: Layout;

  createGame(): void {
    makeTextures(this);
    this.tubes = []; this.views = []; this.history = [];
    this.level = 1; this.moves = 0; this.par = 0; this.mult = 1; this.undos = UNDOS;
    this.extraUsed = false; this.helped = false; this.selected = -1; this.cursor = 0;
    this.busy = false; this.running = false; this.timeLeft = 0; this.timeTotal = 1; this.lastTick = 0;
    // the keyboard cursor shows at once on keyboard-only desktops; on touch screens after a key press
    const device = this.sys.game.device;
    this.pointerUsed = !device.os.desktop || device.input.touch;

    const L = this.L = layout();
    // the room, its bubbles and (landscape) the side panel; the racks the tubes stand on
    drawRoom(this, L, 0);
    this.racks = new Racks(this, 4);

    // the readouts: moves, par and multiplier, and the time left with its bar (portrait: HUD rows
    // 2 and 3 across the screen; landscape: stacked at the top of the side panel)
    this.info = hudChip(this, L.col, L.infoY, { align: 'center', size: 24, minWidth: L.land ? 290 : 0 });
    this.multChip = L.land ? hudChip(this, L.col, L.multY, { align: 'center', label: t('mult'), text: 'x1', size: 24, color: '#ffd23f', minWidth: 290 }) : null;
    this.bar = this.add.graphics().setData('chipWidth', L.barW);
    this.timeChip = hudChip(this, L.col, L.timeY, { align: 'center', text: '0s', size: 24, minWidth: L.land ? 290 : L.sw - HUD_MARGIN * 2, items: [this.bar] });
    this.stream = this.add.graphics().setDepth(30);
    this.cursorMark = this.add.graphics().setDepth(5);
    this.hint = txt(this, L.hintX, L.hintY, '', { size: L.hintSize, color: '#ffd23f', wrap: L.hintWrap }).setDepth(60).setAlpha(0);

    // the helps: round touch faces with the game's own art (a curling arrow, a tube with a plus),
    // each with a chip under it saying how many are left
    this.undoBtn = this.helpButton(L.undoX, undoArt(this), UNDO_COLOR, () => this.undo());
    this.tubeBtn = this.helpButton(L.tubeX, tubeArt(this), TUBE_COLOR, () => this.addTube());
    const chipSize = L.land ? 20 : 24;
    this.undoChip = hudChip(this, L.undoX, L.chipY, { align: 'center', label: t('undo'), text: '3', size: chipSize, depth: 20 });
    this.tubeChip = hudChip(this, L.tubeX, L.chipY, { align: 'center', label: t('extraTube'), text: '1', size: chipSize, depth: 20 });
    // desktop: the keys, once per browser (landscape: under the first level's single row of tubes)
    showKeyHelp(this, L.land ? { x: L.cx, maxW: 780, bottom: 14 } : { bottom: 12 });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      // the helps (portrait: under the tubes; landscape: the side panel) and the pause corner
      if ((L.land ? p.x > L.col - 175 : p.y > L.helpY - L.faceR - 8) || (p.x > L.sw - 130 && p.y < 130)) return;
      const i = this.tubeAt(p.x, p.y);
      this.pointerUsed = true;
      if (i >= 0) this.tap(i);
      else if (this.selected >= 0 && !this.busy) this.deselect();
    });
    const kb = this.input.keyboard;
    kb?.on('keydown-LEFT', () => this.moveCursor(-1, 0));
    kb?.on('keydown-RIGHT', () => this.moveCursor(1, 0));
    kb?.on('keydown-A', () => this.moveCursor(-1, 0));
    kb?.on('keydown-D', () => this.moveCursor(1, 0));
    kb?.on('keydown-UP', () => this.moveCursor(0, -1));
    kb?.on('keydown-DOWN', () => this.moveCursor(0, 1));
    kb?.on('keydown-W', () => this.moveCursor(0, -1));
    kb?.on('keydown-S', () => this.moveCursor(0, 1));
    const act = () => { this.pointerUsed = false; this.tap(this.cursor); };
    kb?.on('keydown-SPACE', act);
    kb?.on('keydown-ENTER', act);
    kb?.on('keydown-Z', () => this.undo());
    kb?.on('keydown-U', () => this.undo());
    kb?.on('keydown-BACKSPACE', () => this.undo());
    kb?.on('keydown-X', () => this.addTube());
    kb?.on('keydown-T', () => this.addTube());

    this.startLevel();
  }

  // ---------- levels ----------

  private startLevel(): void {
    const spec = levelSpec(this.level);
    this.tubes = generate(spec);
    this.history = []; this.moves = 0; this.undos = UNDOS; this.extraUsed = false; this.helped = false;
    this.selected = -1; this.cursor = 0;
    this.par = Math.ceil(lowerBound(this.tubes) * 1.3) + 2;
    this.timeTotal = Math.round(spec.colours * Math.max(8, 13 - this.level * 0.25) + 15);
    this.timeLeft = this.timeTotal; this.lastTick = 0;
    this.hud.setLevel(this.level);
    this.buildViews(true);
    this.updateUi();
    this.busy = true;
    this.time.delayedCall(450, () => { this.busy = false; this.running = true; });
  }

  private buildViews(intro: boolean): void {
    for (const v of this.views) v.c.destroy();
    this.views = [];
    this.tubes.forEach((_, i) => this.views.push(this.makeView(i)));
    this.layout(false);
    if (intro) {
      this.views.forEach((v, i) => {
        v.c.setScale(0.2).setAlpha(0);
        this.tweens.add({ targets: v.c, scale: 1, alpha: 1, duration: 320, delay: i * 45, ease: 'Back.easeOut' });
      });
    }
    this.views.forEach((_, i) => this.redraw(i));
  }

  /** A round help button: the face presses while held and acts on release over it. */
  private helpButton(x: number, art: string, color: number, act: () => void): TouchFace {
    const L = this.L;
    const face = new TouchFace(this, x, L.helpY, { texture: art, color, radius: L.faceR, depth: 20 });
    let held = false;
    const hold = (v: boolean) => { held = v; face.setHeld(v); };
    face.disc.setInteractive({ useHandCursor: true });
    face.disc.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      hold(true);
    });
    face.disc.on('pointerout', () => hold(false));
    face.disc.on('pointerup', () => {
      if (!held) return;
      hold(false);
      act();
    });
    return face;
  }

  private makeView(i: number): TubeView {
    const v = makeTube(this, 10);
    v.done = isDone(this.tubes[i]);
    return v;
  }

  /** Places the tubes in one or two rows, centred; animates when the count changes. */
  private layout(animate: boolean): void {
    const { perRow, spots } = tubeSpots(this.views.length, this.L);
    this.perRow = perRow;
    this.views.forEach((v, i) => {
      v.hx = spots[i].x;
      v.hy = spots[i].y;
      const y = v.hy - (i === this.selected ? LIFT : 0);
      if (animate) {
        this.tweens.killTweensOf(v.c);
        this.tweens.add({ targets: v.c, x: v.hx, y, rotation: 0, duration: 260, ease: 'Cubic.easeOut' });
      } else v.c.setPosition(v.hx, y).setRotation(0);
    });
    this.racks.draw(this.views);
    this.drawCursor();
  }

  private redraw(i: number): void {
    drawTube(this.views[i], this.tubes[i]);
  }

  // ---------- input ----------

  private tubeAt(x: number, y: number): number {
    const n = this.views.length;
    const { gap } = tubeSpots(n, this.L);
    for (let i = 0; i < n; i++) {
      const v = this.views[i];
      if (Math.abs(x - v.hx) <= Math.max(gap / 2, 45) && y >= v.hy - LIFT - 50 && y <= v.hy + TUBE_H + 20) return i;
    }
    return -1;
  }

  private moveCursor(dx: number, dy: number): void {
    const n = this.views.length;
    if (!n) return;
    this.pointerUsed = false;
    let c = this.cursor;
    if (dx) c = (c + dx + n) % n;
    if (dy) {
      const next = c + dy * this.perRow;
      if (next >= 0 && next < n) c = next;
      else if (dy > 0 && this.perRow < n && c < this.perRow) c = n - 1;
    }
    this.cursor = c;
    this.drawCursor();
    this.sfx('tick', { volume: 0.25 });
  }

  private drawCursor(): void {
    const g = this.cursorMark;
    g.clear();
    const v = this.views[this.cursor];
    if (!v || this.pointerUsed) return;
    g.lineStyle(6, 0xffd23f, 1).strokeRoundedRect(v.hx - TUBE_W / 2 - 14, v.hy - LIFT - 30, TUBE_W + 28, TUBE_H + LIFT + 54, 16);
  }

  private tap(i: number): void {
    if (this.busy || !this.running || this.isOver) return;
    this.cursor = i;
    this.drawCursor();
    if (this.selected < 0) {
      this.select(i);
      return;
    }
    if (this.selected === i) {
      this.deselect();
      return;
    }
    const from = this.selected;
    if (pourCount(this.tubes, from, i) > 0) {
      this.doPour(from, i);
      return;
    }
    // cannot pour there: pick that tube instead when it can be lifted
    if (this.tubes[i].length && !isDone(this.tubes[i])) {
      this.deselect(true);
      this.select(i);
    } else {
      this.sfx('error', { volume: 0.5 });
      this.wiggle(i);
    }
  }

  private select(i: number): void {
    const layers = this.tubes[i];
    if (!layers.length || isDone(layers)) {
      this.sfx('error', { volume: 0.5 });
      this.wiggle(i);
      return;
    }
    this.selected = i;
    const v = this.views[i];
    this.tweens.killTweensOf(v.c);
    this.tweens.add({ targets: v.c, y: v.hy - LIFT, x: v.hx, rotation: 0, duration: 120, ease: 'Back.easeOut' });
    this.sfxAt('pick', v.hx, { volume: 0.5 });
  }

  private deselect(quiet = false): void {
    const i = this.selected;
    this.selected = -1;
    if (i < 0) return;
    const v = this.views[i];
    this.tweens.killTweensOf(v.c);
    this.tweens.add({ targets: v.c, y: v.hy, x: v.hx, rotation: 0, duration: 140, ease: 'Cubic.easeOut' });
    if (!quiet) this.sfxAt('putback', v.hx, { volume: 0.4 });
  }

  private wiggle(i: number): void {
    const v = this.views[i];
    if (!v) return;
    this.tweens.killTweensOf(v.c);
    v.c.setPosition(v.hx, v.hy).setRotation(0);
    this.tweens.add({ targets: v.c, rotation: { from: -0.08, to: 0.08 }, duration: 60, yoyo: true, repeat: 2, onComplete: () => v.c.setRotation(0) });
  }

  // ---------- pouring ----------

  private doPour(a: number, b: number): void {
    const before = this.tubes[a].slice();
    const tgtBefore = this.tubes[b].slice();
    const colour = top(before);
    const m = pour(this.tubes, a, b)!;
    this.history.push(m);
    this.moves++;
    this.selected = -1;
    this.busy = true;
    this.updateUi();

    const src = this.views[a], dst = this.views[b];
    // draw the layers being poured from the old contents while the model already moved on
    const srcModel = this.tubes[a];
    this.tubes[a] = before;
    this.tubes[b] = tgtBefore;
    pourTween(this, this.L, src, dst, this.stream, before, tgtBefore, colour, m.n, {
      onStream: () => this.sfxAt(rng.pick(['pour1', 'pour2', 'pour3']), dst.hx, { volume: 0.7 }),
      onFilled: () => {
        this.tubes[a] = srcModel;
        this.tubes[b] = tgtBefore.concat(Array(m.n).fill(colour));
        this.redraw(a); this.redraw(b);
        const y = dst.hy + surfaceY(this.tubes[b].length);
        burst(this, dst.hx, y, LIQUIDS[colour], 8, 140);
        splash(this, dst.hx, y, colour, 31);
        this.afterPour(b);
      },
    });
  }

  private afterPour(b: number): void {
    const v = this.views[b];
    if (isDone(this.tubes[b]) && !v.done) {
      v.done = true;
      const col = this.tubes[b][0];
      burst(this, v.hx, v.hy + 20, [LIQUIDS[col], 0xffffff, 0xffd23f], 26, 300);
      v.cork.setScale(1.8).setAlpha(0);
      this.tweens.add({ targets: v.cork, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
      this.tweens.add({ targets: v.c, scaleX: 1.08, scaleY: 0.94, duration: 90, yoyo: true });
      this.sfxAt('full', v.hx, { volume: 0.6 });
    }
    if (solved(this.tubes)) {
      this.levelClear();
      return;
    }
    this.busy = false;
    this.checkStuck();
  }

  private checkStuck(): void {
    if (usefulMoves(this.tubes).length) { this.hideHint(); return; }
    if (this.undos > 0 || !this.extraUsed) {
      this.showHint(t('noMoves'));
      this.sfx('error', { volume: 0.4 });
      return;
    }
    this.fail(t('stuck'));
  }

  private showHint(s: string): void {
    this.tweens.killTweensOf(this.hint);
    this.hint.setText(s).setAlpha(1).setScale(0.6);
    this.tweens.add({ targets: this.hint, scale: 1, duration: 200, ease: 'Back.easeOut' });
  }

  private hideHint(): void {
    if (this.hint.alpha <= 0) return;
    this.tweens.killTweensOf(this.hint);
    this.tweens.add({ targets: this.hint, alpha: 0, duration: 200 });
  }

  // ---------- helps ----------

  private undo(): void {
    if (this.busy || !this.running || this.isOver) return;
    if (!this.history.length || this.undos <= 0) {
      this.sfx('error', { volume: 0.4 });
      this.nudge(this.undoBtn);
      return;
    }
    if (this.selected >= 0) this.deselect(true);
    const m = this.history.pop()!;
    unpour(this.tubes, m);
    this.undos--;
    this.helped = true;
    this.views[m.to].done = isDone(this.tubes[m.to]);
    this.redraw(m.from); this.redraw(m.to);
    const v = this.views[m.from];
    burst(this, v.hx, v.hy + surfaceY(this.tubes[m.from].length), LIQUIDS[top(this.tubes[m.from])], 8, 120);
    this.sfx('undo', { volume: 0.55 });
    this.updateUi();
    this.checkStuck();
  }

  private addTube(): void {
    if (this.busy || !this.running || this.isOver) return;
    if (this.extraUsed) {
      this.sfx('error', { volume: 0.4 });
      this.nudge(this.tubeBtn);
      return;
    }
    if (this.selected >= 0) this.deselect(true);
    this.extraUsed = true;
    this.helped = true;
    this.tubes.push([]);
    const v = this.makeView(this.tubes.length - 1);
    this.views.push(v);
    this.layout(true);
    v.c.setPosition(v.hx, v.hy + 400).setAlpha(0);
    this.tweens.killTweensOf(v.c);
    this.tweens.add({ targets: v.c, y: v.hy, alpha: 1, duration: 380, ease: 'Back.easeOut' });
    this.redraw(this.tubes.length - 1);
    this.sfx('addtube', { volume: 0.6 });
    flash(this, 0x3ee6ff, 120, 0.2);
    this.updateUi();
    this.hideHint();
  }

  /** A short side-to-side shake of a help that is used up. */
  private nudge(face: TouchFace): void {
    const x = face === this.undoBtn ? this.L.undoX : this.L.tubeX;
    this.tweens.killTweensOf(face.root);
    this.tweens.add({ targets: face.root, x: { from: x - 8, to: x + 8 }, duration: 50, yoyo: true, repeat: 2, onComplete: () => face.root.setX(x) });
  }

  // ---------- results ----------

  private levelClear(): void {
    this.running = false;
    this.busy = true;
    this.hideHint();
    const timeBonus = Math.ceil(this.timeLeft) * 5;
    const fewBonus = Math.max(0, this.par - this.moves) * 30;
    const base = 100 + 50 * this.level;
    const gained = (base + timeBonus + fewBonus) * this.mult;
    const clean = !this.helped;
    const nextMult = clean ? Math.min(MAX_MULT, this.mult + 1) : 1;
    this.time.delayedCall(350, () => {
      this.sfx('clear', { volume: 0.7, exact: true });
      shake(this, 0.006, 200);
      for (const v of this.views) {
        if (this.tubes[this.views.indexOf(v)].length) burst(this, v.hx, v.hy + 60, [0xffd23f, 0xffffff, 0x3ee6ff, 0xff4fa3], 18, 380);
        this.tweens.add({ targets: v.c, y: v.hy - 30, duration: 160, yoyo: true, ease: 'Sine.easeOut' });
      }
      const L = this.L;
      this.addScore(gained, L.bannerX, L.bannerY + 40);
      const lines = [t('levelClear'), `+${gained}`];
      if (fewBonus) lines.push(t('fewMoves', { n: fewBonus }));
      if (timeBonus) lines.push(t('timeBonus', { n: timeBonus }));
      if (clean) lines.push(t('clean', { n: nextMult }));
      const banner = txt(this, L.bannerX, L.bannerY, lines.join('\n'), { title: true, size: 26, color: '#5dff7a', strokeThickness: 8 }).setDepth(80).setScale(0.3);
      const panel = clearPanel(this, L.bannerX, L.bannerY, L.bannerW, banner.height + 50).setDepth(79).setScale(0.3);
      this.tweens.add({ targets: [banner, panel], scale: 1, duration: 260, ease: 'Back.easeOut' });
      this.tweens.add({ targets: [banner, panel], alpha: 0, delay: 1500, duration: 300, onComplete: () => { banner.destroy(); panel.destroy(); } });
    });
    this.mult = nextMult;
    if (clean) this.time.delayedCall(700, () => this.sfx('bonus', { volume: 0.5 }));
    this.time.delayedCall(2100, () => {
      if (this.isOver) return;
      for (const v of this.views) this.tweens.add({ targets: v.c, y: v.hy - 900, alpha: 0, duration: 300, ease: 'Cubic.easeIn' });
      this.time.delayedCall(320, () => {
        if (this.isOver) return;
        this.level++;
        this.startLevel();
      });
    });
  }

  private fail(title: string): void {
    if (this.isOver) return;
    this.running = false;
    this.sfx('fail', { volume: 0.7 });
    shake(this, 0.012, 300);
    flash(this, COLORS.red, 200, 0.3);
    for (const v of this.views) this.tweens.add({ targets: v.c, angle: rng.int(-12, 12), duration: 300, ease: 'Sine.easeOut' });
    this.endGame({ title, delay: 1100 });
  }

  private updateUi(): void {
    const counts = `${t('moves')} ${this.moves}  ·  ${t('par')} ${this.par}`;
    if (this.multChip) {
      this.info.setText(counts);
      this.multChip.setText(`x${this.mult}`);
    } else this.info.setText(`${counts}  ·  ${t('mult')} x${this.mult}`);
    this.undoBtn.setAvailable(this.undos > 0);
    this.tubeBtn.setAvailable(!this.extraUsed);
    this.undoChip.setText(String(this.undos)).setTextColor(this.undos > 0 ? '#ffffff' : '#8a84a8');
    this.tubeChip.setText(this.extraUsed ? '0' : '1').setTextColor(this.extraUsed ? '#8a84a8' : '#ffffff');
    this.drawBar();
  }

  private drawBar(): void {
    const g = this.bar, BAR_W = this.L.barW;
    const k = Phaser.Math.Clamp(this.timeLeft / this.timeTotal, 0, 1);
    const low = this.timeLeft < 10;
    g.clear();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(-BAR_W / 2, -9, BAR_W, 18, 9);
    g.fillStyle(low ? 0xec3013 : k < 0.4 ? 0xffd23f : 0x5dff7a, 1).fillRoundedRect(-BAR_W / 2, -9, Math.max(18, BAR_W * k), 18, 9);
    this.timeChip.setText(`${Math.max(0, Math.ceil(this.timeLeft))}s`).setTextColor(low ? '#ff8a7a' : '#ffffff');
  }

  updateGame(_time: number, delta: number): void {
    if (!this.running) return;
    this.timeLeft -= delta / 1000;
    const sec = Math.ceil(this.timeLeft);
    if (this.timeLeft < 10 && sec !== this.lastTick && sec > 0) {
      this.lastTick = sec;
      this.sfx('tick', { volume: 0.5 });
      if (sec === 9) this.showHint(t('hurry'));
      if (sec === 7) this.hideHint();
    }
    this.drawBar();
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.drawBar();
      this.fail(t('timeUp'));
    }
  }
}

/** The level-clear banner's card: dark frosted glass with a green rim. */
function clearPanel(scene: Phaser.Scene, x: number, y: number, w: number, h: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x, y });
  g.fillStyle(0x0a0818, 0.88).fillRoundedRect(-w / 2, -h / 2, w, h, 24);
  g.lineStyle(4, 0x5dff7a, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 24);
  return g;
}

/** The undo button's art: a white arrow curling back to the left. */
function undoArt(scene: Phaser.Scene): string {
  const key = 'ws-undo';
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, 96, 96)!;
  const c = tex.getContext();
  c.strokeStyle = '#ffffff'; c.fillStyle = '#ffffff'; c.lineWidth = 12; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(42, 28); c.lineTo(54, 28); c.arc(54, 54, 26, -Math.PI / 2, Math.PI * 0.72, false); c.stroke();
  c.beginPath(); c.moveTo(12, 28); c.lineTo(42, 8); c.lineTo(42, 48); c.closePath(); c.fill();
  tex.refresh();
  return key;
}

/** The extra-tube button's art: an empty white test tube with a plus beside it. */
function tubeArt(scene: Phaser.Scene): string {
  const key = 'ws-addtube';
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, 96, 96)!;
  const c = tex.getContext();
  c.strokeStyle = '#ffffff'; c.fillStyle = '#ffffff'; c.lineWidth = 8; c.lineCap = 'round'; c.lineJoin = 'round';
  // the tube: a lip, straight sides, a round bottom
  c.beginPath(); c.moveTo(22, 14); c.lineTo(22, 70); c.arc(36, 70, 14, Math.PI, 0, true); c.lineTo(50, 14); c.stroke();
  c.beginPath(); c.moveTo(14, 12); c.lineTo(58, 12); c.stroke();
  // a little water in it
  c.beginPath(); c.moveTo(26, 56); c.lineTo(46, 56); c.lineTo(46, 70); c.arc(36, 70, 10, 0, Math.PI, false); c.closePath(); c.fill();
  // the plus
  c.lineWidth = 9;
  c.beginPath(); c.moveTo(76, 26); c.lineTo(76, 54); c.moveTo(62, 40); c.lineTo(90, 40); c.stroke();
  tex.refresh();
  return key;
}
