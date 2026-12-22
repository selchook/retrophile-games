// Belt Works: the play scene. A run starts on the factory map: the player picks any unlocked level
// and the run goes on from it, level by level, to the eighteenth. On each level the player draws
// conveyor belts on the floor, watches the dotted preview of every hopper's path and presses RUN:
// the parts then ride the belts, through the painters, the packer and the scanners, to the loading
// doors. Every order met: the level is shipped (stars for few belts), the next one opens. Anything
// else (a part off the belt, a jam, a loop, a wrong part, too many or too few at a door) stops the
// line: a heart goes and the player fixes the plan. No hearts left: the run is lost (a rewarded
// continue gives one back). The eighteenth level shipped ends the run: a win when it started at
// level 1; otherwise the score is banked. There is no button that ends a run on purpose (owner rule:
// no END RUN).
//   map → (START) the level's name → edit ⇄ run → shipped → the order-shipped card → next level
// The rules are board.ts; the 3D view view.ts; the HUD hud.ts; the inner screens screens.ts.
import Phaser from 'phaser';
import {
  ArcadeScene, t, isEasy, isLandscape, flash, shake, padRumble, labelAt, labelTexture, fitWidth, showKeyHelp, inputMode,
  GlyphText, TouchFace, type LabelStyle, type KeyHelpHint, type TouchIcon,
} from '@core';
import type { World3D } from '@core/three';
import { View, type RunEvent } from './view';
import { Board, type Outcome } from './board';
import { LEVELS, LEVEL_COUNT } from './levels';
import { SCORE_BASE, SCORE_STAR, SCORE_FIRST, SCORE_HINT, HINTS, FAST, tune as tuneOf, type Dir, type Tune } from './defs';
import { loadMeta, saveMeta, type Meta } from './meta';
import { MapScreen, ClearScreen, Coach, TaskBar, LAYOUT, type Panel, type ScreenHost } from './screens';
import { PlayHud, toastLines, toastRoom, S_BANNER, S_BIG, S_LOSE, S_SUB, S_TOAST, S_WARN, S_BADGE, POP_GLYPHS } from './hud';
import { makeArt } from './art';

type Phase = 'map' | 'intro' | 'edit' | 'run' | 'fail' | 'shipped' | 'summary' | 'lost' | 'end';

const INTRO_TIME = 1.9;
/** How long a failed run stays on screen before the plan comes back. */
const FAIL_TIME = 2.2;
const SHIPPED_TIME = 2.3;

interface Btn { face: TouchFace; id: 'run' | 'undo' | 'clear' | 'hint' }

export class PlayScene extends ArcadeScene {
  phase: Phase = 'map';
  meta!: Meta;
  view!: View;
  /** The floor's 3D world (also found by the GPU memory check). */
  world!: World3D;
  board: Board | null = null;
  outcome: Outcome | null = null;
  levelN = 1;
  /** The level this run started at (a win needs 1). */
  runStart = 1;
  tune!: Tune;
  hearts = 3;
  /** Failed runs and hints used on this level. */
  fails = 0;
  hintsUsed = 0;
  panel: Panel | null = null;
  private hudp!: PlayHud;
  private host!: ScreenHost;
  private touch = false;
  private phaseT = 0;
  private coach: Coach | null = null;
  private toastImg: Phaser.GameObjects.Container | null = null;
  private toastKey = '';
  private bannerImgs: Phaser.GameObjects.Image[] = [];
  private keyHint: KeyHelpHint | null = null;
  private task = 0;
  private taskT = 0;
  private taskBar: TaskBar | null = null;
  private btns: Btn[] = [];
  private hintBadge!: Phaser.GameObjects.Container;
  private hintNum!: GlyphText;
  /** The keyboard's cursor and pen. */
  private cur = { x: 1, z: 1 };
  private pen = false;
  /** A finger or the mouse is drawing. */
  private dragging = false;
  private lastCell = { x: -1, z: -1 };
  private keysUsed = false;
  private readyTold = false;
  private layAt = 0;
  testSpeed = 1;
  perf = { frames: 0, maxCalls: 0, maxTris: 0 };

  createGame(): void {
    this.meta = loadMeta();
    this.tune = tuneOf(isEasy());
    this.phase = 'map';
    this.board = null;
    this.outcome = null;
    this.panel = null;
    this.coach = null;
    this.phaseT = 0;
    this.runStart = 1;
    this.hearts = this.tune.hearts;
    this.fails = 0;
    this.hintsUsed = 0;
    this.toastImg = null;
    this.toastKey = '';
    this.bannerImgs = [];
    this.keyHint = null;
    this.task = 0;
    this.taskT = 0;
    this.taskBar = null;
    this.btns = [];
    this.cur = { x: 1, z: 1 };
    this.pen = false;
    this.dragging = false;
    this.lastCell = { x: -1, z: -1 };
    this.keysUsed = false;
    this.readyTold = false;
    this.layAt = 0;
    this.testSpeed = 1;
    this.perf = { frames: 0, maxCalls: 0, maxTris: 0 };
    this.levelN = Math.min(this.meta.last, this.meta.unlocked, LEVEL_COUNT);
    this.touch = this.sys.game.device.input.touch;
    this.host = { sfx: (k, v) => this.sfx(k, { volume: v ?? 0.5 }), touch: this.touch };
    makeArt(this);
    this.view = new View(this);
    this.world = this.view.world;
    this.hudp = new PlayHud(this, this.hud);
    this.makeButtons();
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.down(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.move(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.up(p));
    this.input.on('pointerupoutside', (p: Phaser.Input.Pointer) => this.up(p));
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => this.keyDown(e));
    this.showPlayUi(false);
    this.hooks();
    this.openMap();
  }

  // ---------------------------------------------------------------- the buttons (icons on every device: mouse players use them too)

  private makeButtons(): void {
    const { width, height } = this.scale;
    const land = isLandscape();
    const spec: [Btn['id'], TouchIcon, number, number, number][] = land
      ? [['run', 'go', width - 84, height - 94, 64], ['hint', 'hint', width - 84, height - 236, 50], ['undo', 'undo', width - 84, height - 350, 50], ['clear', 'restart', width - 84, height - 464, 50]]
      : [['clear', 'restart', 92, height - 104, 52], ['undo', 'undo', 226, height - 104, 52], ['hint', 'hint', 360, height - 104, 52], ['run', 'go', width - 112, height - 110, 70]];
    for (const [id, icon, x, y, r] of spec) this.btns.push({ id, face: new TouchFace(this, x, y, { icon, radius: r, depth: 9300 }) });
    const h = this.btn('hint').face;
    this.hintNum = new GlyphText(this, 0, 1, String(HINTS), S_BADGE, 0.5, POP_GLYPHS);
    const disc = this.add.circle(0, 0, 17, 0x1a1a36).setStrokeStyle(3, 0xffffff);
    this.hintBadge = this.add.container(h.x + h.radius * 0.72, h.y - h.radius * 0.72, [disc, this.hintNum]).setScrollFactor(0).setDepth(9310);
  }

  private btn(id: Btn['id']): Btn { return this.btns.find((b) => b.id === id)!; }

  private showButtons(on: boolean): void {
    for (const b of this.btns) b.face.setVisible(on);
    this.hintBadge.setVisible(on);
  }

  private refreshButtons(): void {
    const edit = this.phase === 'edit';
    const b = this.board;
    this.btn('undo').face.setAvailable(edit && !!b?.canUndo);
    this.btn('clear').face.setAvailable(edit && !!b?.beltCount);
    this.btn('hint').face.setAvailable(edit && this.hintsUsed < HINTS);
    this.btn('run').face.setAvailable(edit || this.phase === 'run');
    this.hintNum.setText(String(HINTS - this.hintsUsed));
  }

  private press(id: Btn['id']): void {
    switch (id) {
      case 'run': if (this.phase === 'run') this.fastForward(); else this.runLine(); break;
      case 'undo': this.undo(); break;
      case 'clear': this.clear(); break;
      case 'hint': this.hint(); break;
    }
  }

  // ---------------------------------------------------------------- the factory map

  private showPlayUi(on: boolean): void {
    this.hudp.setVisible(on);
    this.showButtons(on);
  }

  /** The floor's part of the screen in play: under the HUD, clear of the buttons. */
  private playRect(): { x: number; y: number; w: number; h: number } {
    const { width, height } = this.scale;
    // the first level's task strip keeps its band along the bottom
    const strip = this.taskBar ? (isLandscape() ? 136 : 158) : 0;
    return isLandscape() ? { x: 20, y: 96, w: width - 196, h: height - 112 - strip } : { x: 14, y: 196, w: width - 28, h: height - 196 - 196 - strip };
  }

  openMap(): void {
    this.closePanel();
    this.closeKeyHint();
    this.clearBanners();
    this.phase = 'map';
    this.showPlayUi(false);
    this.preview(this.levelN);
    this.panel = new MapScreen(this, this.host, this.meta, this.levelN, {
      select: (n) => { if (n !== this.levelN || !this.board) this.preview(n); this.levelN = n; this.meta.last = n; saveMeta(this.meta); },
      play: (n) => { this.runStart = n; this.hearts = this.tune.hearts; this.startLevel(n); },
    });
  }

  /** The chosen level's empty floor beside the map. */
  private preview(n: number): void {
    this.levelN = n;
    this.board = new Board(LEVELS[n - 1]);
    this.view.build(this.board, false);
    this.view.previewOn = false;
    this.view.setPreview(this.board, [], this.board.dockStates([]));
    this.view.setRect(LAYOUT().preview);
    this.view.setCursor(null);
  }

  private closePanel(): void { this.panel?.close(); this.panel = null; this.coach?.close(); this.coach = null; }

  private closeKeyHint(): void { this.keyHint?.close(); this.keyHint = null; }

  // ---------------------------------------------------------------- a level

  startLevel(n: number): void {
    this.closePanel();
    this.closeKeyHint();
    this.clearBanners();
    this.levelN = n;
    this.meta.last = n;
    saveMeta(this.meta);
    this.board = new Board(LEVELS[n - 1]);
    this.outcome = null;
    this.view.build(this.board);
    this.view.previewOn = true;
    this.view.speed = 1;
    this.taskBar?.destroy();
    this.taskBar = null;
    this.view.setRect(this.playRect());
    this.fails = 0;
    this.hintsUsed = 0;
    this.readyTold = false;
    this.pen = false;
    this.dragging = false;
    const s = this.board.sources[0];
    this.cur = { x: s ? Math.max(1, Math.min(this.board.W - 2, s.x)) : 1, z: s ? Math.max(1, Math.min(this.board.H - 2, s.z)) : 1 };
    this.task = 0;
    this.phase = 'intro';
    this.phaseT = 0;
    this.showPlayUi(true);
    this.hud.setLevel(n);
    this.hud.setLives(this.hearts, this.tune.hearts);
    this.afterChange();
    this.banner(t('l' + n), S_BANNER, 300, 1900);
    this.banner(t('levelN', { n }), S_SUB, 232, 1900);
    this.banner(t('goalLine'), S_SUB, 368, 1900);
    this.sfx('start', { volume: 0.5 });
  }

  /** Drawing begins (after the level's name, and the goal card on the very first level). */
  private beginEdit(): void {
    const n = this.levelN;
    if (n === 1 && !this.meta.tutorial && !this.auto) {
      this.coach = new Coach(this, this.host, () => { this.coach = null; this.beginTasks(); }, () => { this.coach = null; this.endTutorial(false); });
      return;
    }
    this.toEdit();
    this.showKeys();
    const f = LEVELS[n - 1].fresh;
    if (f && !this.meta.hints.includes(f)) {
      this.time.delayedCall(400, () => { if (this.phase === 'edit' && this.levelN === n) this.toast('f_' + f, S_TOAST, 4600); });
      this.meta.hints = [...new Set([...this.meta.hints, f])];
      saveMeta(this.meta);
    }
  }

  private toEdit(): void {
    this.phase = 'edit';
    this.phaseT = 0;
    this.view.endRun();
    this.view.speed = 1;
    this.btn('run').face.setIcon('go');
    this.afterChange();
  }

  /** The keyboard's keys along the bottom on the first play. */
  private showKeys(): void {
    if (this.keyHint) return;
    const tut = this.task > 0;
    this.keyHint = showKeyHelp(this, isLandscape() ? { maxW: 860, x: 540, bottom: tut ? 140 : 18 } : { bottom: tut ? 400 : 220 });
  }

  // ---------------------------------------------------------------- the first level's guided tasks

  private beginTasks(): void {
    this.toEdit();
    this.taskBar = new TaskBar(this, !this.touch);
    this.view.setRect(this.playRect());
    this.setTask(1);
    this.showKeys();
  }

  private setTask(k: number): void {
    this.task = k;
    this.taskT = 0;
    this.taskBar?.set(k);
    if (k > 1) this.sfx('star', { volume: 0.4, exact: true });
  }

  /** The tutorial ends: done (the first order shipped) or skipped on the goal card. */
  private endTutorial(done: boolean): void {
    this.task = 0;
    this.meta.tutorial = true;
    this.meta.hints = [...new Set([...this.meta.hints, 'draw'])];
    saveMeta(this.meta);
    if (done) {
      this.taskBar?.finish();
      this.taskBar = null;
      this.toast('tutDone', S_TOAST, 3600);
      this.time.delayedCall(1800, () => { if (!this.taskBar && this.phase !== 'map' && this.phase !== 'summary') this.view.setRect(this.playRect()); });
    } else {
      this.taskBar?.destroy();
      this.taskBar = null;
      this.toEdit();
      this.showKeys();
    }
  }

  // ---------------------------------------------------------------- the plan changed

  /** Belts, preview, HUD and buttons after any change of the plan. */
  private afterChange(): void {
    const b = this.board;
    if (!b) return;
    this.view.refreshBelts(b);
    const trips = b.trips();
    const states = b.dockStates(trips);
    this.view.setPreview(b, trips, states);
    this.hudp.update(b.beltCount, b.par);
    this.refreshButtons();
    const allOk = trips.every((tr) => tr.end.k === 'dock' && tr.end.ok) && states.every((s) => s.state === 'ok');
    if (this.task === 1 && allOk) this.setTask(2);
    if (allOk && !this.readyTold && this.phase === 'edit' && this.levelN > 1) { this.readyTold = true; this.toast('t_ready', S_TOAST, 1800); }
    if (!allOk) this.readyTold = false;
  }

  private undo(): void {
    if (this.phase !== 'edit' || !this.board) return;
    this.endPen();
    if (this.board.undo()) { this.sfx('undo', { volume: 0.4 }); this.afterChange(); }
    else { this.sfx('deny', { volume: 0.3 }); this.toast('t_noUndo'); }
  }

  private clear(): void {
    if (this.phase !== 'edit' || !this.board) return;
    this.endPen();
    if (this.board.clear()) { this.sfx('clear', { volume: 0.45 }); this.toast('t_cleared'); this.afterChange(); }
    else this.sfx('deny', { volume: 0.3 });
  }

  private hint(): void {
    if (this.phase !== 'edit' || !this.board) return;
    this.endPen();
    if (this.hintsUsed >= HINTS) { this.sfx('deny', { volume: 0.4 }); this.toast('t_noHint', S_WARN); return; }
    const laid = this.board.hint();
    if (!laid.length) { this.toast('t_hintOk'); this.sfx('move', { volume: 0.3 }); return; }
    this.hintsUsed++;
    this.sfx('hint', { volume: 0.5 });
    this.toast('t_hint');
    for (const k of laid) { const [x, z] = this.board.xz(k); this.view.sparkAt(x, z); }
    this.afterChange();
  }

  // ---------------------------------------------------------------- drawing: pointer

  private onButton(p: Phaser.Input.Pointer): Btn | null {
    if (this.blocked() || this.isOver) return null;
    return this.btns.find((b) => b.face.contains(p.x, p.y)) ?? null;
  }

  private down(p: Phaser.Input.Pointer): void {
    const b = this.onButton(p);
    if (b) { b.face.setHeld(true); this.press(b.id); return; }
    if (this.phase !== 'edit' || this.blocked() || !this.board) return;
    const c = this.view.pick(p.x, p.y);
    if (!c) return;
    this.endPen();
    if (!this.board.beginStroke(c.x, c.z)) return;
    this.dragging = true;
    this.keysUsed = false;
    this.lastCell = c;
    this.cur = { ...c };
    this.view.setCursor(c.x, c.z, true);
    this.sfx('tap', { volume: 0.25 });
  }

  private move(p: Phaser.Input.Pointer): void {
    if (!this.board) return;
    if (!this.dragging) {
      // the mouse's hover square (desktop)
      if (this.phase === 'edit' && !this.touch && !this.blocked() && !this.keysUsed) {
        const c = this.view.pick(p.x, p.y);
        if (c && this.board.inside(c.x, c.z)) this.view.setCursor(c.x, c.z, false); else this.view.setCursor(null);
      }
      return;
    }
    const c = this.view.pick(p.x, p.y);
    if (!c || (c.x === this.lastCell.x && c.z === this.lastCell.z)) return;
    if (this.board.strokeTo(c.x, c.z)) {
      const h = this.board.strokeHead();
      if (h) { this.lastCell = { x: h[0], z: h[1] }; this.view.setCursor(h[0], h[1], true); }
      this.laid();
      this.afterChange();
    }
  }

  private up(p: Phaser.Input.Pointer): void {
    for (const b of this.btns) b.face.setHeld(false);
    if (!this.dragging || !this.board) return;
    this.dragging = false;
    const c = this.view.pick(p.x, p.y);
    const cell = c ? this.board.cell(c.x, c.z) : null;
    const changed = this.board.endStroke();
    if (changed) { this.sfx('lay', { volume: 0.3 }); this.afterChange(); }
    else if (cell?.k === 'fixed') this.toast('t_fixed');
    if (this.touch) this.view.setCursor(null);
  }

  /** A click per belt laid (at most every 45 ms). */
  private laid(): void {
    const now = this.time.now;
    if (now - this.layAt < 45) return;
    this.layAt = now;
    this.sfx('lay', { volume: 0.22, rate: 0.9 + Math.random() * 0.25 });
    padRumble(15, 0.1);
  }

  // ---------------------------------------------------------------- drawing: keyboard and pad

  private endPen(): void {
    if (!this.pen || !this.board) return;
    this.pen = false;
    if (this.board.endStroke()) this.afterChange();
    this.view.setCursor(this.cur.x, this.cur.z, false);
  }

  private blocked(): boolean { return this.isOver || !!this.coach || (!!this.panel && !this.panel.closed); }

  private keyDown(e: KeyboardEvent): void {
    if (this.isOver) return;
    if (this.coach && !this.coach.closed) { this.coach.key(e.code); return; }
    if (this.panel && !this.panel.closed) { this.panel.key(e.code); return; }
    const b = this.board;
    if (!b) return;
    if (this.phase === 'run') {
      if (['Enter', 'NumpadEnter', 'KeyG', 'KeyK', 'Space'].includes(e.code)) this.fastForward();
      return;
    }
    if (this.phase !== 'edit' || this.dragging) return;
    // screen directions (the floor may be turned on a phone)
    const dirs: Record<string, number> = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
    const sd = dirs[e.code];
    if (sd !== undefined) {
      const d = this.view.screenDir(sd);
      this.keysUsed = true;
      if (this.pen) {
        if (b.step(d)) { const h = b.strokeHead()!; this.cur = { x: h[0], z: h[1] }; this.laid(); this.afterChange(); }
        else this.sfx('deny', { volume: 0.2 });
      } else {
        const nx = this.cur.x + [0, 1, 0, -1][d], nz = this.cur.z + [-1, 0, 1, 0][d];
        if (b.inside(nx, nz)) { this.cur = { x: nx, z: nz }; this.sfx('move', { volume: 0.15 }); }
      }
      this.view.setCursor(this.cur.x, this.cur.z, this.pen);
      return;
    }
    switch (e.code) {
      case 'Space':
        this.keysUsed = true;
        if (this.pen) { this.endPen(); this.sfx('tap', { volume: 0.25 }); }
        else if (b.beginStroke(this.cur.x, this.cur.z)) { this.pen = true; this.view.setCursor(this.cur.x, this.cur.z, true); this.sfx('tap', { volume: 0.3 }); }
        break;
      case 'KeyX': case 'Backspace': case 'Delete':
        this.endPen();
        if (b.erase(this.cur.x, this.cur.z)) { this.sfx('undo', { volume: 0.35 }); this.afterChange(); }
        break;
      case 'KeyZ': case 'KeyJ': this.undo(); break;
      case 'KeyR': case 'KeyE': this.clear(); break;
      case 'KeyH': case 'KeyQ': this.hint(); break;
      case 'Enter': case 'NumpadEnter': case 'KeyG': case 'KeyK': this.runLine(); break;
    }
  }

  // ---------------------------------------------------------------- a run of the line

  private runLine(): void {
    const b = this.board;
    if (this.phase !== 'edit' || !b || this.dragging) return;
    this.endPen();
    if (!b.beltCount && b.sources.every((s) => b.cell(s.x + [0, 1, 0, -1][s.d], s.z + [-1, 0, 1, 0][s.d]).k === 'floor')) {
      this.sfx('deny', { volume: 0.4 }); this.toast('t_noBelts', S_WARN); return;
    }
    this.outcome = b.outcome();
    this.view.startRun(b, this.outcome);
    this.view.speed = 1;
    this.view.setCursor(null);
    this.phase = 'run';
    this.phaseT = 0;
    this.btn('run').face.setIcon('auto');
    this.refreshButtons();
    this.clearBanners();
    this.banner(t('runBanner'), S_BIG, 300, 700);
    this.sfx('power', { volume: 0.5 });
    this.closeToast();
    if (this.task === 2 || this.task === 3) this.setTask(3);
  }

  private fastForward(): void {
    if (this.phase !== 'run') return;
    this.view.speed = this.view.speed > 1 ? 1 : FAST;
    this.btn('run').face.setColor(this.view.speed > 1 ? 0xffa030 : 0x2fae5a);
    this.sfx('move', { volume: 0.3 });
  }

  private handle(evs: RunEvent[]): void {
    for (const e of evs) {
      switch (e.k) {
        case 'emit': this.sfx('emit', { volume: 0.18 }); break;
        case 'change': this.sfx(e.kind === 'paint' ? 'paint' : 'pack', { volume: e.kind === 'paint' ? 0.3 : 0.4 }); break;
        case 'scan': this.sfx('scan', { volume: 0.22, rate: e.match ? 1.2 : 0.9 }); break;
        case 'arrive': {
          this.sfx(e.ok && e.got <= e.n ? 'ding' : 'buzz', { volume: 0.35, rate: e.ok ? 0.9 + Math.min(e.got, 8) * 0.06 : 1 });
          break;
        }
        case 'fail': this.failRun(e.kind); break;
        case 'done': this.shipped(); break;
      }
    }
  }

  /** The line stopped: a heart goes; with none left the run is lost. */
  private failRun(kind: string): void {
    if (this.phase !== 'run') return;
    this.fails++;
    this.hearts = Math.max(0, this.hearts - 1);
    this.hud.setLives(this.hearts, this.tune.hearts);
    this.sfx('fail', { volume: 0.55 });
    shake(this, 0.006, 260);
    padRumble(180, 0.5);
    this.view.pose('emote-no');
    this.clearBanners();
    if (this.hearts <= 0) {
      this.phase = 'lost';
      this.closeKeyHint();
      this.banner(t('loseHearts'), S_LOSE, 320, 1800);
      this.toast('fail_' + kind, S_WARN, 2400);
      this.sfx('lose', { volume: 0.55 });
      this.endGame({ title: t('loseHearts'), delay: 1800 });
      return;
    }
    this.phase = 'fail';
    this.phaseT = 0;
    this.refreshButtons();
    this.toast('fail_' + kind, S_WARN, FAIL_TIME * 1000 - 300);
    this.time.delayedCall(FAIL_TIME * 500, () => { if (this.phase === 'fail') this.toast('heartLost', S_TOAST, 1800); });
  }

  private shipped(): void {
    if (this.phase !== 'run' || !this.board) return;
    this.phase = 'shipped';
    this.phaseT = 0;
    this.closeKeyHint();
    this.refreshButtons();
    const perfect = this.board.stars() === 3 && this.fails === 0;
    this.clearBanners();
    this.sfx('fanfare', { volume: 0.6, exact: true });
    this.banner(t(perfect ? 'perfect' : 'shipped'), S_BIG, 320, 1900);
    flash(this, 0xfff2d0);
    padRumble(200, 0.5);
    this.view.cheer();
    if (this.task) this.endTutorial(true);
  }

  /** The level's score, the order-shipped card, then the next level (or the run's end). */
  private finishLevel(): void {
    const b = this.board!, n = this.levelN;
    this.phase = 'summary';
    this.clearBanners();
    this.showPlayUi(false);
    this.hud.setVisible(true);
    const stars = b.stars();
    const first = this.fails === 0;
    const cost = this.tune.hintCost ? SCORE_HINT : 0;
    const score = Math.max(100, SCORE_BASE + stars * SCORE_STAR + (first ? SCORE_FIRST : 0) - this.hintsUsed * cost);
    const best = this.meta.best[n - 1];
    const newStars = [0, 1, 2].map((i) => i < stars && i >= best.stars);
    this.addScore(score);
    const newBest = score > best.score;
    best.stars = Math.max(best.stars, stars);
    best.score = Math.max(best.score, score);
    if (n >= this.meta.unlocked) this.meta.unlocked = Math.min(LEVEL_COUNT + 1, n + 1);
    this.meta.last = Math.min(LEVEL_COUNT, n + 1);
    saveMeta(this.meta);
    const heart = first && stars === 3 && this.hearts < this.tune.hearts;
    if (heart) { this.hearts++; this.hud.setLives(this.hearts, this.tune.hearts); }
    const last = n === LEVEL_COUNT;
    this.panel = new ClearScreen(this, this.host, {
      n, stars, newStars, belts: b.beltCount, par: b.par, first, hints: this.hintsUsed, hintCost: cost, firstBonus: SCORE_FIRST,
      score, run: this.score, newBest, heart,
      note: last ? t(this.runStart === 1 ? 'cWinNote' : 'cBankNote') : undefined,
    }, () => {
      this.panel = null;
      // the factory is won only when the run started at level 1; a later start banks its score
      if (last) { this.phase = 'end'; this.endGame(this.runStart === 1 ? { win: true, title: t('winAll'), delay: 200 } : { banked: true, title: t('finalDone'), delay: 200 }); return; }
      this.startLevel(n + 1);
    });
  }

  /** Rewarded continue: one heart back, the plan is back on the floor to fix. */
  revive(): void {
    if (this.phase !== 'lost' || !this.board) return;
    this.hearts = 1;
    this.hud.setLives(this.hearts, this.tune.hearts);
    this.clearBanners();
    this.showPlayUi(true);
    this.toEdit();
  }

  // ---------------------------------------------------------------- per frame

  /** The core stops updateGame once a round is over; the floor keeps living under the loss banner. */
  update(time: number, delta: number): void {
    super.update(time, delta);
    if (this.isOver && this.view) this.view.sync(Math.min(delta, 50) / 1000);
  }

  updateGame(_time: number, delta: number): void {
    const dt = (Math.min(Math.max(delta, this.realDelta || delta), 100) / 1000) * this.testSpeed;
    this.perf.frames++;
    this.phaseT += dt;
    if (this.phase === 'intro' && this.phaseT >= INTRO_TIME && !this.coach) this.beginEdit();
    if (this.phase === 'fail' && this.phaseT >= FAIL_TIME) this.toEdit();
    if (this.phase === 'shipped' && this.phaseT >= SHIPPED_TIME) this.finishLevel();
    if ((this.phase === 'run' || this.phase === 'fail' || this.phase === 'shipped') && !this.blocked()) this.handle(this.view.stepRun(dt));
    if (this.task === 2) { this.taskT += dt; if (this.taskT > 4.5) this.setTask(3); }
    // the keyboard's cursor shows when keys are in use
    if (this.phase === 'edit' && this.keysUsed && inputMode() !== 'touch') this.view.setCursor(this.cur.x, this.cur.z, this.pen);
    // the belts chip follows the score chip as it grows
    if (this.board) this.hudp.update(this.board.beltCount, this.board.par);
    this.view.sync(dt);
    if (this.phase === 'run') {
      const st = this.world.renderer.info.render;
      this.perf.maxCalls = Math.max(this.perf.maxCalls, st.calls);
      this.perf.maxTris = Math.max(this.perf.maxTris, st.triangles);
    }
  }

  // ---------------------------------------------------------------- banners and toasts

  /** A banner's height: `y` is for portrait; landscape keeps the banners in the band above the floor. */
  private bannerY(y: number): number { return isLandscape() ? Math.round(y * 0.62) : y; }

  private banner(text: string, style: LabelStyle, y0: number, ms: number): void {
    labelTexture(this, text, style);
    const y = this.bannerY(y0);
    const img = labelAt(this, isLandscape() ? (this.scale.width - 160) / 2 : this.scale.width / 2, y, text, style).setScrollFactor(0).setDepth(9100);
    fitWidth(img, isLandscape() ? 900 : 660);
    const sc = img.scale;
    img.setScale(sc * 0.3);
    this.bannerImgs.push(img);
    this.tweens.add({ targets: img, scale: sc, duration: 320, ease: 'Back.easeOut' });
    this.tweens.add({ targets: img, alpha: 0, y: y - 30, delay: ms, duration: 380, onComplete: () => { img.destroy(); this.bannerImgs = this.bannerImgs.filter((b) => b !== img); } });
  }

  private clearBanners(): void { for (const b of this.bannerImgs) { this.tweens.killTweensOf(b); b.destroy(); } this.bannerImgs = []; }

  toast(key: string, style: LabelStyle = S_TOAST, ms = 1500): void { this.toastText(t(key), style, ms, key); }

  private closeToast(): void { this.toastImg?.destroy(); this.toastImg = null; this.toastKey = ''; }

  private toastText(text: string, style: LabelStyle, ms: number, key = text): void {
    if (key === this.toastKey && this.toastImg) return;
    this.toastKey = key;
    this.toastImg?.destroy();
    // landscape: along the bottom left of the buttons; portrait: above the button row (above the task strip while it is up)
    const land = isLandscape();
    const bar = !!this.taskBar;
    const x = land ? (this.scale.width - 170) / 2 : this.scale.width / 2;
    const y = land ? (bar ? 552 : this.scale.height - 40) : this.scale.height - (bar ? 372 : 214);
    // a long line (a level's new idea) wraps onto lines that stack upwards from y, never shrinks
    const lines = toastLines(text, style), lh = Math.round((style.size ?? 23) * 1.3);
    const box = this.add.container(x, y).setScrollFactor(0).setDepth(9100);
    lines.forEach((line, i) => box.add(fitWidth(labelAt(this, 0, (i - (lines.length - 1)) * lh, line, style), toastRoom())));
    box.setScale(0.6);
    this.toastImg = box;
    this.tweens.add({ targets: box, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.tweens.add({ targets: box, alpha: 0, delay: ms, duration: 300, onComplete: () => { if (this.toastImg === box) { this.toastImg = null; this.toastKey = ''; } box.destroy(); } });
  }

  // ---------------------------------------------------------------- test hooks

  /** The autopilot draws the solution (tests, store art). */
  auto = false;

  private hooks(): void {
    const w = window as unknown as Record<string, unknown>;
    w.__bw = {
      state: () => {
        const b = this.board;
        return {
          phase: this.phase, level: this.levelN, runStart: this.runStart, score: this.score, hearts: this.hearts, unlocked: this.meta.unlocked,
          over: this.isOver, fails: this.fails, hints: this.hintsUsed,
          board: b ? { W: b.W, H: b.H, belts: b.beltCount, par: b.par, solved: b.solved(), stars: b.stars() } : null,
          outcome: this.outcome, runTime: this.view.runTime, speed: this.view.speed,
          panel: this.panel && !this.panel.closed ? this.panel.constructor.name : null, coach: !!this.coach, task: this.task,
          textures: this.textures.getTextureKeys().length, perf: { ...this.perf },
        };
      },
      /** Starts level n (a run from `from`, default n) and skips its name and the tutorial. */
      start: (n = 1, from?: number) => {
        this.meta.tutorial = true;
        this.runStart = from ?? n;
        this.hearts = this.tune.hearts;
        this.startLevel(n);
        this.phaseT = INTRO_TIME;
      },
      /** Lays the level's solution (minus `drop` belts: a plan that fails). */
      solve: (drop = 0) => {
        const b = this.board;
        if (!b || this.phase !== 'edit') return false;
        b.solve();
        const keys = [...b.belts.keys()];
        for (let i = 0; i < drop && i < keys.length; i++) b.belts.delete(keys[keys.length - 1 - i]);
        b.version++;
        this.afterChange();
        return true;
      },
      /** Draws a stroke through cells [[x, z], ...] as a finger would. */
      stroke: (cells: [number, number][]) => {
        const b = this.board;
        if (!b || this.phase !== 'edit' || !cells.length) return false;
        b.beginStroke(cells[0][0], cells[0][1]);
        for (const [x, z] of cells.slice(1)) b.strokeTo(x, z);
        b.endStroke();
        this.afterChange();
        return true;
      },
      run: () => this.runLine(),
      fast: () => this.fastForward(),
      hearts: (n: number) => { this.hearts = n; this.hud.setLives(n, this.tune.hearts); },
      speed: (k: number) => { this.testSpeed = k; },
      meta: (m: Partial<Meta>) => { Object.assign(this.meta, m); saveMeta(this.meta); },
      key: (code: string) => this.keyDown({ code } as KeyboardEvent),
      /** A screen point of a cell (for real pointer drags in tests). */
      cellAt: (x: number, z: number) => this.view.screenOf(x, z, 0.42),
      open: (which: string) => this.openForShot(which),
      /** The store art's stage: level n, its solution running `sec` seconds in. */
      stage: (n = 11, sec = 2.5) => {
        this.auto = true;
        (w.__bw as { start: (n: number) => void }).start(n);
        this.beginEdit();
        this.clearBanners();
        this.closeKeyHint();
        this.closeToast();
        (w.__bw as { solve: () => void }).solve();
        this.runLine();
        this.clearBanners();
        this.handle(this.view.stepRun(sec));
      },
      /** The store art's edit stage: level n with part of a plan drawn and the preview showing. */
      plan: (n = 12, drop = 4) => {
        this.auto = true;
        (w.__bw as { start: (n: number) => void }).start(n);
        this.beginEdit();
        this.clearBanners();
        this.closeKeyHint();
        this.closeToast();
        (w.__bw as { solve: (d: number) => void }).solve(drop);
      },
      play: this,
    };
  }

  private openForShot(which: string): void {
    switch (which) {
      case 'map': this.openMap(); break;
      case 'coach': this.coach?.close(); this.coach = null; this.meta.tutorial = false; this.startLevel(1); this.phaseT = INTRO_TIME; break;
      case 'clear':
        this.closePanel();
        this.phase = 'summary'; this.showPlayUi(false); this.hud.setVisible(true);
        this.panel = new ClearScreen(this, this.host, { n: this.levelN, stars: 3, newStars: [false, true, true], belts: 9, par: 9, first: true, hints: 1, hintCost: SCORE_HINT, firstBonus: SCORE_FIRST, score: 1100, run: 4300, newBest: true, heart: true }, () => { this.panel = null; });
        break;
      case 'pause': this.pauseGame(); break;
    }
  }
}
