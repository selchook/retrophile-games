// Castlewright: the play scene. A run starts on the island chart: the player picks any unlocked island
// and the run sails on from it, island by island, to the tenth. Each island built adds its score to
// the run; the run ends when an island is lost (the pieces run out below the target, or nothing left
// fits anywhere) or after the tenth island (a win when the run started on island 1; otherwise the
// score is banked). There is no button that ends a run on purpose (owner rule: no END RUN).
//   chart → (SET SAIL) the island's name → play → target reached → clear card → next island
// The rules are rules.ts; the 3D view view.ts; the HUD, the tray and the buttons hud.ts; the inner
// screens screens.ts.
import Phaser from 'phaser';
import { ArcadeScene, t, isEasy, isLandscape, flash, padRumble, labelAt, labelTexture, fitWidth, showKeyHelp, GlyphText, type LabelStyle, type KeyHelpHint } from '@core';
import type { World3D } from '@core/three';
import { View } from './view';
import { Island, type IslandEvent } from './rules';
import { bestMove } from './bot';
import { ISLANDS, ISLAND_COUNT, SCORE, PIECE_COLOR, tune as tuneOf, type Tune, type PieceId } from './defs';
import { loadMeta, saveMeta, type Meta } from './meta';
import { ChartScreen, GuideScreen, ClearScreen, Coach, type Panel, type ScreenHost } from './screens';
import { PlayHud, Tray, RoundButton, S_BANNER, S_BIG, S_COURT, S_LOSE, S_SUB, S_TOAST, S_WARN, S_PLUS, S_MINUS, S_OWN, POP_GLYPHS } from './hud';
import { makeArt, ensureThumbs } from './art';

type Phase = 'chart' | 'intro' | 'play' | 'clear' | 'summary' | 'lost' | 'end';

const INTRO_TIME = 1.8;
/** A placement worth this much keeps the combo going. */
const COMBO_GAIN = 8;

export class PlayScene extends ArcadeScene {
  phase: Phase = 'chart';
  meta!: Meta;
  view!: View;
  /** The island's 3D world (also found by the GPU memory check). */
  world!: World3D;
  island: Island | null = null;
  levelN = 1;
  /** The island this run set sail from (a win needs 1). */
  runStart = 1;
  tune!: Tune;
  sel = 0;
  cursor = -1;
  panel: Panel | null = null;
  private hudp!: PlayHud;
  private tray!: Tray;
  private host!: ScreenHost;
  private touch = false;
  private phaseT = 0;
  private guide: GuideScreen | null = null;
  private coach: Coach | null = null;
  private rotL!: RoundButton;
  private rotR!: RoundButton;
  private undoBtn!: RoundButton;
  private guideBtn!: RoundButton;
  private pops: { obj: Phaser.GameObjects.Container; i: number; y: number }[] = [];
  private gain = 0;
  private combo = 0;
  private toastImg: Phaser.GameObjects.Image | null = null;
  private toastKey = '';
  private bannerImgs: Phaser.GameObjects.Image[] = [];
  private keyHint: KeyHelpHint | null = null;
  private tapPrev = -1;
  private dragFrom = -1;
  private dragged = false;
  private tapHint = 0;
  private attempt = 0;
  private bot = false;
  private botT = 0;
  testSpeed = 1;
  perf = { frames: 0, maxCalls: 0, maxTris: 0 };

  createGame(): void {
    this.meta = loadMeta();
    this.tune = tuneOf(isEasy());
    this.phase = 'chart';
    this.island = null;
    this.panel = null;
    this.guide = null;
    this.coach = null;
    this.phaseT = 0;
    this.sel = 0;
    this.cursor = -1;
    this.runStart = 1;
    this.pops = [];
    this.gain = 0;
    this.combo = 0;
    this.toastImg = null;
    this.toastKey = '';
    this.bannerImgs = [];
    this.keyHint = null;
    this.tapPrev = -1;
    this.dragFrom = -1;
    this.dragged = false;
    this.tapHint = 0;
    this.attempt = 0;
    this.bot = false;
    this.botT = 0;
    this.testSpeed = 1;
    this.perf = { frames: 0, maxCalls: 0, maxTris: 0 };
    this.levelN = Math.min(this.meta.last, this.meta.unlocked, ISLAND_COUNT);
    this.touch = this.sys.game.device.input.touch;
    this.host = { sfx: (k, v) => this.sfx(k, { volume: v ?? 0.5 }), touch: this.touch };
    makeArt(this);
    this.view = new View(this);
    this.world = this.view.world;
    ensureThumbs(this, this.world.renderer);
    this.view.onLand = (_i, piece) => this.thunk(piece);
    this.hudp = new PlayHud(this, this.hud);
    this.tray = new Tray(this, !this.touch);
    this.tray.onPick = (slot) => this.pickPiece(slot);
    const W = this.scale.width, H = this.scale.height, land = isLandscape();
    const y = land ? H - 60 : H - 236;
    this.rotL = new RoundButton(this, 60, y, 42, 'left');
    this.rotR = new RoundButton(this, 160, y, 42, 'right');
    this.undoBtn = new RoundButton(this, land ? 270 : W - 160, y, 42, 'undo');
    this.guideBtn = new RoundButton(this, land ? 370 : W - 60, y, 42, 'tasks');
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.hover(p));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.down(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.up(p));
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => this.keyDown(e));
    this.showPlayUi(false);
    this.hooks();
    this.openChart();
  }

  // ---------------------------------------------------------------- the chart, the guide

  private buttons(): RoundButton[] { return [this.rotL, this.rotR, this.undoBtn, this.guideBtn]; }

  private showPlayUi(on: boolean): void {
    this.hudp.setVisible(on);
    this.tray.setVisible(on);
    for (const b of this.buttons()) b.setVisible(on);
    this.undoBtn.setCount(this, on && this.island ? this.island.undosLeft : null);
    if (!on) this.clearPops();
  }

  /** Where the board sits: left of the tray (landscape) or above it (portrait); the chart's preview. */
  private frame(mode: 'play' | 'chart'): void {
    const land = isLandscape();
    if (mode === 'play') { this.view.rect = land ? [20, 96, 1040, 640] : [12, 176, 708, 1000]; this.view.zoom = 1; this.view.orbit = 0; this.view.pitch = 0.86; }
    else { this.view.rect = land ? [690, 40, 1270, 700] : [20, 40, 700, 500]; this.view.zoom = 1; this.view.orbit = 0.1; this.view.pitch = 0.6; }
  }

  openChart(): void {
    this.closePanel();
    this.closeKeyHint();
    this.phase = 'chart';
    this.bot = false;
    this.showPlayUi(false);
    this.preview(this.levelN);
    this.panel = new ChartScreen(this, this.host, this.meta, this.levelN, this.tune, {
      select: (n) => { if (n !== this.levelN || !this.island) this.preview(n); this.levelN = n; this.meta.last = n; saveMeta(this.meta); },
      play: (n) => { this.runStart = n; this.startIsland(n); },
      guide: () => this.openGuide(),
    });
  }

  /** The chosen island turning beside the chart, bare. */
  private preview(n: number): void {
    this.levelN = n;
    this.island = new Island(n, this.tune, 1);
    this.view.build(this.island);
    this.frame('chart');
  }

  openGuide(): void {
    if (this.guide) return;
    const reached = Math.max(this.meta.unlocked, this.levelN);
    this.guide = new GuideScreen(this, this.host, reached, () => { this.guide = null; });
  }

  private closePanel(): void { this.panel?.close(); this.panel = null; this.guide?.close(); this.guide = null; this.coach?.close(); this.coach = null; }

  private closeKeyHint(): void { this.keyHint?.close(); this.keyHint = null; }

  // ---------------------------------------------------------------- an island

  startIsland(n: number, seed?: number): void {
    this.closePanel();
    this.closeKeyHint();
    this.levelN = n;
    this.meta.last = n;
    saveMeta(this.meta);
    this.attempt++;
    this.island = new Island(n, this.tune, seed ?? (Date.now() + this.attempt * 7919) >>> 0);
    this.view.build(this.island);
    this.view.turn = 0;
    this.frame('play');
    this.phase = 'intro';
    this.phaseT = 0;
    this.bot = false;
    this.combo = 0;
    this.showPlayUi(true);
    this.hud.setLevel(n);
    this.sel = this.firstPlayable(0);
    this.cursor = this.nearestLegal(this.island.tray[this.sel], -1);
    this.refresh();
    this.clearBanners();
    this.banner(t('i' + n), S_BANNER, 300, 1700);
    this.banner(t('islandN', { n }), S_SUB, 238, 1700);
    this.sfx('start', { volume: 0.5 });
  }

  private go(): void {
    this.phase = 'play';
    this.phaseT = 0;
    // desktop, once: the keys along the bottom for the first seconds of play
    const land = isLandscape();
    const keys = () => { this.keyHint = showKeyHelp(this, land ? { maxW: 860, x: 620, bottom: 104 } : { bottom: 300 }); };
    const n = this.levelN;
    if (n === 1 && !this.meta.tutorial) {
      // the tutorial card first; the keys come up once it is closed
      this.coach = new Coach(this, this.host, () => {
        this.coach = null;
        if (this.phase === 'play') keys();
        this.meta.tutorial = true;
        this.meta.hints = [...new Set([...this.meta.hints, 'new-wall'])];
        saveMeta(this.meta);
        this.refresh();
      });
      this.refresh();
      return;
    }
    keys();
    const def = ISLANDS[n - 1];
    const hint = def.fresh ? 'new-' + def.fresh : '';
    if (hint && !this.meta.hints.includes(hint)) {
      this.time.delayedCall(500, () => { if (this.phase === 'play' && this.levelN === n) this.toastText(t('h_new', { p: t('p_' + def.fresh) }), S_TOAST, 3200); });
      this.meta.hints = [...new Set([...this.meta.hints, hint])];
      saveMeta(this.meta);
    }
  }

  // ---------------------------------------------------------------- input

  private blocked(): boolean { return this.isOver || !!this.guide || !!this.coach || (!!this.panel && !this.panel.closed); }

  private playable(slot: number): boolean { const s = this.island; return !!s && s.tray[slot] !== undefined && s.legalCells(s.tray[slot]).length > 0; }

  private firstPlayable(from: number): number {
    const s = this.island;
    if (!s) return 0;
    for (let k = 0; k < s.tray.length; k++) { const i = (from + k) % s.tray.length; if (this.playable(i)) return i; }
    return 0;
  }

  pickPiece(slot: number): void {
    const s = this.island;
    if (!s || this.phase !== 'play' || this.blocked()) return;
    if (s.tray[slot] === undefined) return;
    if (!this.playable(slot)) { this.sfx('deny', { volume: 0.4 }); this.toast(s.tray[slot] === 'banner' ? 't_banner' : s.tray[slot] === 'gate' ? 't_gate' : 't_water'); return; }
    if (slot !== this.sel) this.sfx('pick', { volume: 0.5 });
    this.sel = slot;
    const piece = s.tray[slot];
    if (this.cursor < 0 || !s.legal(piece, this.cursor)) this.cursor = this.nearestLegal(piece, this.cursor);
    this.refresh();
  }

  /** The legal cell nearest to `from` (the middle when none), for the cursor. */
  private nearestLegal(piece: PieceId, from: number): number {
    const s = this.island!;
    const cells = s.legalCells(piece);
    const mid = s.idx(Math.floor(s.size / 2), Math.floor(s.size / 2));
    if (!cells.length) return from >= 0 ? from : mid;
    const o = from >= 0 ? from : mid;
    const oc = s.col(o), or = s.row(o);
    let best = cells[0], bd = Infinity;
    for (const i of cells) { const d = Math.abs(s.col(i) - oc) + Math.abs(s.row(i) - or); if (d < bd) { bd = d; best = i; } }
    return best;
  }

  private hover(p: Phaser.Input.Pointer): void {
    if (this.phase !== 'play' || this.blocked()) return;
    const touch = p.wasTouch || this.touch;
    if (touch && !p.isDown) return;
    const i = this.view.pick(p.x, p.y);
    if (touch) {
      // a finger dragging over the board moves the ghost with it
      if (this.dragFrom < 0 || i < 0) return;
      if (i !== this.cursor) { this.dragged = true; this.cursor = i; this.sfx('move', { volume: 0.18 }); this.refresh(); }
      return;
    }
    if (i >= 0 && i !== this.cursor) { this.cursor = i; this.refresh(); }
  }

  private down(p: Phaser.Input.Pointer): void {
    if (this.phase === 'intro' && this.phaseT > 0.3) { this.phaseT = INTRO_TIME; return; }
    if (this.phase !== 'play' || this.blocked()) return;
    const i = this.view.pick(p.x, p.y);
    this.dragFrom = -1;
    this.dragged = false;
    if (i < 0) return;
    const s = this.island!, piece = s.tray[this.sel];
    if (piece === undefined) return;
    const mouse = !p.wasTouch && !this.touch;
    if (mouse) {
      this.cursor = i;
      if (s.legal(piece, i)) this.place(); else { this.refresh(); this.why(piece, i); }
      return;
    }
    // touch: the first tap shows the ghost, a second tap on the same cell (or a drag and release) places
    this.tapPrev = this.cursor;
    this.dragFrom = i;
    if (i !== this.cursor) { this.cursor = i; this.sfx('move', { volume: 0.25 }); this.refresh(); }
  }

  private up(p: Phaser.Input.Pointer): void {
    if (this.dragFrom < 0) return;
    const from = this.dragFrom;
    this.dragFrom = -1;
    if (this.phase !== 'play' || this.blocked()) return;
    const s = this.island!, piece = s.tray[this.sel];
    const i = this.view.pick(p.x, p.y) >= 0 ? this.cursor : -1;
    if (i < 0 || piece === undefined) return;
    if (s.legal(piece, i) && ((this.dragged && i !== from) || (!this.dragged && i === this.tapPrev))) { this.place(); return; }
    if (s.legal(piece, i)) { if (this.tapHint++ < 3) this.toast('t_again'); }
    else this.why(piece, i);
  }

  private keyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (this.guide && !this.guide.closed) { this.guide.key(code); return; }
    if (this.coach && !this.coach.closed) { this.coach.key(code); return; }
    if (this.panel && !this.panel.closed) { this.panel.key(code); return; }
    if (this.phase === 'intro' && (code === 'Space' || code === 'Enter')) { this.phaseT = INTRO_TIME; return; }
    if (this.phase !== 'play' || this.isOver) return;
    const s = this.island!;
    switch (code) {
      case 'ArrowLeft': case 'KeyA': this.moveCursor(-1, 0); break;
      case 'ArrowRight': case 'KeyD': this.moveCursor(1, 0); break;
      case 'ArrowUp': case 'KeyW': this.moveCursor(0, -1); break;
      case 'ArrowDown': case 'KeyS': this.moveCursor(0, 1); break;
      case 'Digit1': case 'Numpad1': this.pickPiece(0); break;
      case 'Digit2': case 'Numpad2': this.pickPiece(1); break;
      case 'Digit3': case 'Numpad3': this.pickPiece(2); break;
      case 'Tab': case 'KeyJ': e.preventDefault?.(); this.pickPiece(this.firstPlayable((this.sel + 1) % Math.max(1, s.tray.length))); break;
      case 'Space': case 'Enter': case 'NumpadEnter': this.place(); break;
      case 'KeyQ': this.turnView(-1); break;
      case 'KeyE': this.turnView(1); break;
      case 'KeyZ': case 'Backspace': case 'KeyL': this.undo(); break;
      case 'KeyC': case 'KeyK': this.openGuide(); break;
    }
  }

  private moveCursor(dx: number, dy: number): void {
    const s = this.island!;
    if (this.cursor < 0) { this.cursor = this.nearestLegal(s.tray[this.sel], -1); this.refresh(); return; }
    const [dc, dr] = this.view.gridDir(dx, dy);
    const c = s.col(this.cursor) + dc, r = s.row(this.cursor) + dr;
    if (!s.inside(c, r)) return;
    this.cursor = s.idx(c, r);
    this.sfx('move', { volume: 0.2 });
    this.refresh();
  }

  private turnView(d: number): void { this.view.rotate(d); this.sfx('turn', { volume: 0.35 }); }

  /** Says why a piece cannot go on a cell. */
  private why(piece: PieceId, i: number): void {
    const s = this.island!, k = s.cells[i];
    this.sfx('deny', { volume: 0.35 });
    if (piece === 'banner') this.toast('t_banner');
    else if (piece === 'tower' && k.piece === 'tower') this.toast('t_tall');
    else if (k.piece) this.toast('t_taken');
    else if (piece === 'bridge') this.toast('t_water');
    else if (k.g === 'water') this.toast('t_noWater');
    else if (k.g === 'tree') this.toast('t_tree');
    else if (k.g === 'rock') this.toast('t_rock');
    else if (k.g === 'hill') this.toast('t_hill');
    else if (piece === 'gate') this.toast('t_gate');
  }

  // ---------------------------------------------------------------- the preview

  /** The tray, the glowing cells, the ghost and its numbers, the target bar's preview. */
  private refresh(): void {
    const s = this.island;
    if (!s) return;
    const playable = [0, 1, 2].map((i) => this.playable(i));
    if (this.sel >= s.tray.length) this.sel = this.firstPlayable(0);
    const live = this.phase === 'play' || this.phase === 'intro';
    this.tray.set(s.tray, live ? this.sel : -1, playable);
    const piece = s.tray[this.sel] ?? null;
    const cells = piece && s.state === 'play' ? s.legalCells(piece) : [];
    const ok = piece !== null && this.cursor >= 0 && s.legal(piece, this.cursor);
    this.view.setPreview(piece, live ? this.cursor : -1, cells, ok);
    this.clearPops();
    this.gain = 0;
    this.undoBtn.setAvailable(s.canUndo);
    this.undoBtn.setCount(this, s.undosLeft);
    // no numbers under the tutorial's card (they would peek between its buttons)
    if (ok && piece && !this.coach) {
      const p = s.preview(piece, this.cursor);
      if (p) {
        this.gain = p.gain;
        this.pop(this.cursor, (p.gain >= 0 ? '+' : '−') + Math.abs(p.gain), p.gain >= 0 ? S_OWN : S_MINUS, this.view.heightOf(this.cursor) + 1.1);
        const courtSet = new Set(p.court);
        for (const d of p.deltas) {
          if (courtSet.has(d.i) && !s.cells[d.i].piece) continue;
          this.pop(d.i, (d.d > 0 ? '+' : '−') + Math.abs(d.d), d.d > 0 ? S_PLUS : S_MINUS, this.view.heightOf(d.i) + 0.5);
        }
        if (p.court.length) {
          // the courtyard it would close: one number in the middle of it
          const mid = p.court.reduce((a, i) => a + s.col(i), 0) / p.court.length, mr = p.court.reduce((a, i) => a + s.row(i), 0) / p.court.length;
          let best = p.court[0], bd = Infinity;
          for (const i of p.court) { const d = Math.hypot(s.col(i) - mid, s.row(i) - mr); if (d < bd) { bd = d; best = i; } }
          this.pop(best, '+' + p.courtBonus, S_PLUS, 0.6);
        }
      }
    }
  }

  private pop(i: number, text: string, style: LabelStyle, y: number): void {
    const g = new GlyphText(this, 0, 0, text, style, 0.5, POP_GLYPHS);
    const c = this.add.container(0, 0, [g]).setDepth(8800).setScrollFactor(0);
    this.pops.push({ obj: c, i, y });
    const q = this.view.screen(i, y);
    c.setPosition(q.x, q.y);
    c.setScale(0.4);
    this.tweens.add({ targets: c, scale: 1, duration: 180, ease: 'Back.easeOut' });
  }

  private clearPops(): void { for (const p of this.pops) p.obj.destroy(); this.pops = []; }

  // ---------------------------------------------------------------- placing

  place(): void {
    const s = this.island;
    if (!s || this.phase !== 'play' || this.blocked()) return;
    const piece = s.tray[this.sel];
    if (piece === undefined) return;
    if (this.cursor < 0) { this.cursor = this.nearestLegal(piece, -1); this.refresh(); return; }
    if (!s.legal(piece, this.cursor)) { this.why(piece, this.cursor); return; }
    const before = s.points;
    const at = this.cursor;
    const slot = this.sel;
    s.play(slot, at);
    const evs = s.events.splice(0);
    this.view.apply(evs);
    this.handle(evs, at, piece, s.points - before);
    if (s.state === 'play') {
      this.sel = this.playable(slot) ? Math.min(slot, s.tray.length - 1) : this.firstPlayable(slot);
      const next = s.tray[this.sel];
      if (next && (this.cursor < 0 || !s.legal(next, this.cursor))) this.cursor = this.nearestLegal(next, at);
    }
    this.refresh();
  }

  /** The stone (or timber) thunk when a dropped piece lands. */
  private thunk(piece: PieceId): void {
    if (piece === 'cottage' || piece === 'bridge') this.sfx('wood', { volume: 0.55 });
    else { this.sfx('thunk', { volume: 0.6 }); this.sfx('chink', { volume: 0.3 }); }
    padRumble(60, 0.25);
  }

  private undo(): void {
    const s = this.island;
    if (!s || this.phase !== 'play' || this.blocked()) return;
    if (!s.canUndo) { this.sfx('deny', { volume: 0.35 }); this.toast(s.undosLeft <= 0 ? 't_noUndo' : 't_nothing', s.undosLeft <= 0 ? S_WARN : S_TOAST); return; }
    const at = s.undo();
    this.view.apply(s.events.splice(0));
    this.sfx('undo', { volume: 0.5 });
    this.toast('t_undo');
    this.combo = 0;
    this.sel = Math.min(this.sel, s.tray.length - 1);
    if (at >= 0) this.cursor = at;
    this.refresh();
  }

  private handle(evs: IslandEvent[], at: number, piece: PieceId, gain: number): void {
    const s = this.island!;
    let court = false;
    for (const e of evs) {
      switch (e.e) {
        case 'place': {
          if (e.raise) { this.sfx('raise', { volume: 0.5 }); this.toast('t_raise'); }
          if (e.piece === 'banner') this.sfx('flag', { volume: 0.55 });
          const p = this.view.screen(e.i, this.view.heightOf(e.i) + 0.6);
          this.time.delayedCall(e.raise || e.piece === 'banner' ? 80 : 330, () => this.flyScore(p.x, p.y, gain, PIECE_COLOR[piece]));
          break;
        }
        case 'court': {
          court = true;
          this.time.delayedCall(360, () => {
            if (this.phase !== 'play' && this.phase !== 'clear') return;
            this.sfx('bell', { volume: 0.55, exact: true });
            this.sfx('court', { volume: 0.5, exact: true });
            this.banner(t(e.first ? 'firstCourt' : 'courtyard'), S_COURT, 330, 1300);
            flash(this, 0xfff0c0);
            padRumble(180, 0.45);
          });
          break;
        }
        case 'draw': {
          this.sfx('draw', { volume: 0.35 });
          const d = this.hudp.pieces;
          this.tray.dealt(e.slot, { x: d.left + d.chipWidth / 2, y: d.y });
          break;
        }
        case 'discard': {
          this.sfx('discard', { volume: 0.5 });
          this.toastText(t('t_discard', { p: t('p_' + e.piece) }), S_WARN, 2200);
          this.tray.shake(0);
          break;
        }
        case 'clear': this.clearIsland(evs.some((v) => v.e === 'court')); break;
        case 'lose': this.lose(e.why); break;
        default: break;
      }
    }
    // the combo: good placements in a row
    if (gain >= COMBO_GAIN || court) {
      this.combo++;
      if (this.combo >= 3 && s.state === 'play') { this.time.delayedCall(420, () => { if (this.phase === 'play') this.toastText(t('t_combo', { n: this.combo }), S_TOAST, 1400, 'combo' + this.combo); }); this.sfx('combo', { volume: 0.35 }); }
    } else this.combo = 0;
    if (s.state === 'play' && s.deck.length === 0 && s.tray.length === 3) this.toast('t_lastPieces', S_WARN);
    // a first-island nudge towards the ring after a few pieces with no courtyard yet
    if (s.state === 'play' && this.levelN <= 2 && s.turn === 5 && s.courts === 0 && !this.meta.hints.includes('ring')) {
      this.meta.hints.push('ring');
      saveMeta(this.meta);
      this.time.delayedCall(900, () => { if (this.phase === 'play') this.toast('h_ring', S_TOAST, 3200); });
    }
    void at;
  }

  /** The placement's points fly from the piece to the castle-score chip. */
  private flyScore(x: number, y: number, gain: number, color: number): void {
    if (gain === 0 || !this.island) return;
    const g = new GlyphText(this, 0, 0, (gain > 0 ? '+' : '−') + Math.abs(gain), gain > 0 ? S_OWN : S_MINUS, 0.5, POP_GLYPHS);
    const c = this.add.container(x, y, [g]).setDepth(9200).setScrollFactor(0);
    const em = this.add.particles(x, y, 'cw-spark', { speed: { min: 60, max: 220 }, scale: { start: 0.7, end: 0 }, lifespan: 500, tint: [color, 0xffe8a0, 0xffffff], blendMode: Phaser.BlendModes.ADD, emitting: false }).setDepth(9190).setScrollFactor(0);
    em.explode(16);
    this.time.delayedCall(700, () => em.destroy());
    const r = this.hudp.target;
    this.tweens.add({ targets: c, y: y - 40, duration: 380, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: c, x: r.left + 70, y: r.y, scale: 0.5, alpha: 0.4, delay: 420, duration: 420, ease: 'Cubic.easeIn', onComplete: () => { c.destroy(); this.sfx('tick', { volume: 0.3 }); } });
  }

  /** `afterCourt`: the last piece also closed a courtyard, so its banner plays first. */
  private clearIsland(afterCourt = false): void {
    this.phase = 'clear';
    this.phaseT = afterCourt ? -1.4 : 0;
    this.closeKeyHint();
    this.time.delayedCall(afterCourt ? 1750 : 380, () => {
      this.sfx('fanfare', { volume: 0.6, exact: true });
      this.banner(t('targetReached'), S_BIG, 330, 1900);
      flash(this, 0xfff4d0);
      padRumble(200, 0.5);
    });
    const s = this.island!;
    this.view.celebrate();
    for (let k = 0; k < 5; k++) this.time.delayedCall(400 + k * 220, () => { const p = this.view.posOf(s.idx(Math.floor(s.size / 2), Math.floor(s.size / 2))); this.view.fx.burst(p.x + (Math.random() - 0.5) * 4, 2.2, p.z + (Math.random() - 0.5) * 4, 30, [0xffd25a, 0x5a74e0, 0xe0584a, 0xffffff], 2.6, 0.07, 3, 3); });
    this.view.setPreview(null, -1, []);
    this.clearPops();
    for (const b of this.buttons()) b.setVisible(false);
  }

  private lose(why: 'deck' | 'stuck'): void {
    this.phase = 'lost';
    this.closeKeyHint();
    this.sfx('lose', { volume: 0.6 });
    this.view.shake(0.3);
    this.view.setPreview(null, -1, []);
    this.clearPops();
    for (const b of this.buttons()) b.setVisible(false);
    const key = why === 'deck' ? 'loseDeck' : 'loseStuck';
    this.banner(t(key), S_LOSE, 330, 1700);
    this.endGame({ title: t(key), delay: 1700 });
  }

  private finishIsland(): void {
    const s = this.island!, n = this.levelN;
    this.phase = 'summary';
    this.clearBanners();
    this.showPlayUi(false);
    this.hud.setVisible(true);
    const stars = s.stars();
    const score = s.points * SCORE.perPoint + s.left * SCORE.perPieceLeft + stars * SCORE.perStar;
    const best = this.meta.best[n - 1];
    const newStars = [0, 1, 2].map((i) => i < stars && i >= best.stars);
    this.addScore(score);
    const newBest = score > best.score;
    best.stars = Math.max(best.stars, stars);
    best.score = Math.max(best.score, score);
    if (n >= this.meta.unlocked) this.meta.unlocked = Math.min(ISLAND_COUNT + 1, n + 1);
    this.meta.last = Math.min(ISLAND_COUNT, n + 1);
    saveMeta(this.meta);
    const last = n === ISLAND_COUNT;
    this.panel = new ClearScreen(this, this.host, {
      n, stars, newStars, points: s.points, left: s.left, courts: s.regions().length, score, run: this.score, newBest,
      note: last ? t(this.runStart === 1 ? 'cWinNote' : 'cBankNote') : undefined,
    }, () => {
      this.panel = null;
      // the kingdom is won only when the run set sail from island 1; a later start banks its score
      if (last) { this.phase = 'end'; this.endGame(this.runStart === 1 ? { win: true, title: t('winAll'), delay: 200 } : { banked: true, title: t('finalDone'), delay: 200 }); return; }
      this.startIsland(n + 1);
    });
  }

  // ---------------------------------------------------------------- per frame

  /** The core stops updateGame once a round is over; the island keeps living (a piece still
   *  dropping, flags, people) under the loss banner until the result screen pauses the scene. */
  update(time: number, delta: number): void {
    super.update(time, delta);
    if (this.isOver && this.view) {
      this.view.sync(Math.min(delta, 50) / 1000);
      if (this.island) this.hudp.update(this.island, 0);
    }
  }

  updateGame(_time: number, delta: number): void {
    const dt = (delta / 1000) * this.testSpeed;
    this.perf.frames++;
    this.phaseT += dt;
    const s = this.island;
    if (this.phase === 'intro' && this.phaseT >= INTRO_TIME) this.go();
    if (this.phase === 'clear' && this.phaseT > 2.6) this.finishIsland();
    if (this.rotL.take()) this.turnView(-1);
    if (this.rotR.take()) this.turnView(1);
    if (this.undoBtn.take()) this.undo();
    if (this.guideBtn.take() && this.phase === 'play' && !this.blocked()) this.openGuide();
    // the autopilot (store art, tests)
    if (this.bot && this.phase === 'play' && s && !this.blocked()) {
      this.botT -= dt;
      if (this.botT <= 0) {
        this.botT = 0.7;
        const m = bestMove(s);
        if (m) { this.sel = m.slot; this.cursor = m.i; this.place(); }
      }
    }
    this.view.sync(dt);
    if (s && (this.phase === 'play' || this.phase === 'intro' || this.phase === 'clear' || this.phase === 'lost')) this.hudp.update(s, this.gain);
    // the numbers over the board follow the turning camera
    for (const p of this.pops) { const q = this.view.screen(p.i, p.y); p.obj.setPosition(q.x, q.y + Math.sin(this.time.now / 220 + p.i) * 3); }
    if (this.phase === 'play') {
      const st = this.view.stats();
      this.perf.maxCalls = Math.max(this.perf.maxCalls, st.calls);
      this.perf.maxTris = Math.max(this.perf.maxTris, st.triangles);
    }
  }

  // ---------------------------------------------------------------- banners and toasts

  /** A banner's height: `y` is for portrait; landscape keeps the banners in the band above the board. */
  private bannerY(y: number): number { return isLandscape() ? Math.round(y * 0.52) : y; }

  private banner(text: string, style: LabelStyle, y0: number, ms: number): void {
    labelTexture(this, text, style);
    const y = this.bannerY(y0);
    const x = isLandscape() ? 530 : this.scale.width / 2;
    const img = labelAt(this, x, y, text, style).setScrollFactor(0).setDepth(9100);
    fitWidth(img, isLandscape() ? 900 : 660);
    const sc = img.scale;
    img.setScale(sc * 0.3);
    this.bannerImgs.push(img);
    this.tweens.add({ targets: img, scale: sc, duration: 320, ease: 'Back.easeOut' });
    this.tweens.add({ targets: img, alpha: 0, y: y - 30, delay: ms, duration: 380, onComplete: () => { img.destroy(); this.bannerImgs = this.bannerImgs.filter((b) => b !== img); } });
  }

  private clearBanners(): void { for (const b of this.bannerImgs) { this.tweens.killTweensOf(b); b.destroy(); } this.bannerImgs = []; }

  toast(key: string, style: LabelStyle = S_TOAST, ms = 1500): void { this.toastText(t(key), style, ms, key); }

  private toastText(text: string, style: LabelStyle, ms: number, key = text): void {
    if (key === this.toastKey && this.toastImg) return;
    this.toastKey = key;
    this.toastImg?.destroy();
    // above the tray's buttons (portrait) or under the board, right of the buttons (landscape)
    const land = isLandscape();
    const x = land ? 700 : this.scale.width / 2, y = land ? this.scale.height - 60 : this.scale.height - 300;
    const img = labelAt(this, x, y, text, style).setScrollFactor(0).setDepth(9100);
    fitWidth(img, land ? 560 : 680);
    const sc = img.scale;
    img.setScale(sc * 0.6);
    this.toastImg = img;
    this.tweens.add({ targets: img, scale: sc, duration: 160, ease: 'Back.easeOut' });
    this.tweens.add({ targets: img, alpha: 0, delay: ms, duration: 300, onComplete: () => { if (this.toastImg === img) { this.toastImg = null; this.toastKey = ''; } img.destroy(); } });
  }

  // ---------------------------------------------------------------- test hooks

  private hooks(): void {
    const w = window as unknown as Record<string, unknown>;
    w.__cw = {
      state: () => {
        const s = this.island;
        return {
          phase: this.phase, island: this.levelN, runStart: this.runStart, score: this.score, unlocked: this.meta.unlocked, sel: this.sel, cursor: this.cursor,
          isle: s ? { points: s.points, target: s.target, tray: [...s.tray], deck: s.deck.length, state: s.state, why: s.why, turn: s.turn, left: s.left, courts: s.courts, size: s.size, undos: s.undosLeft } : null,
          tune: { ...this.tune }, textures: this.textures.getTextureKeys().length, view: this.view.stats(), perf: { ...this.perf },
          panel: this.panel && !this.panel.closed ? this.panel.constructor.name : null, guide: !!this.guide, coach: !!this.coach,
        };
      },
      start: (n = 1, from?: number) => { this.runStart = from ?? n; this.startIsland(n); this.phaseT = INTRO_TIME; },
      auto: (on = true) => { this.bot = on; this.botT = 0; },
      /** Plays the autopilot's best move now (or n of them). */
      step: (n = 1) => { for (let k = 0; k < n && this.island?.state === 'play' && this.phase === 'play'; k++) { const m = bestMove(this.island); if (!m) break; this.sel = m.slot; this.cursor = m.i; this.place(); } },
      cell: (i: number) => this.view.screen(i, 0),
      tray: (i: number) => this.tray.slotPos(i),
      speed: (k: number) => { this.testSpeed = k; },
      meta: (m: Partial<Meta>) => { Object.assign(this.meta, m); saveMeta(this.meta); },
      key: (code: string) => this.keyDown({ code } as KeyboardEvent),
      open: (which: string) => this.openForShot(which),
      stage: (n = 8, moves = 0, seed = 26) => this.stageShot(n, moves, seed),
      play: this,
    };
  }

  private openForShot(which: string): void {
    switch (which) {
      case 'chart': this.openChart(); break;
      case 'guide': this.openGuide(); break;
      case 'coach': this.coach?.close(); this.coach = new Coach(this, this.host, () => { this.coach = null; }); break;
      case 'clear':
        this.closePanel();
        this.phase = 'summary'; this.showPlayUi(false); this.hud.setVisible(true);
        this.panel = new ClearScreen(this, this.host, { n: this.levelN, stars: 2, newStars: [false, true, false], points: 96, left: 3, courts: 1, score: 1135, run: 2480, newBest: true }, () => { this.panel = null; });
        break;
      case 'pause': this.pauseGame(); break;
    }
  }

  /** The store art's stage: an island well under way (a fixed deck: island 8's seed 26 closes its ring at 221 of 240) with a courtyard closed and
   *  the cursor over the autopilot's next spot; it stops before any move that would clear it. */
  private stageShot(n: number, moves: number, seed: number): void {
    this.meta.tutorial = true;
    this.startIsland(n, seed);
    this.phaseT = INTRO_TIME;
    this.go();
    this.clearBanners();
    const s = this.island!;
    for (let k = 0; k < 60 && s.state === 'play'; k++) {
      if (k >= moves && s.courts > 0) break;
      const m = bestMove(s);
      if (!m) break;
      const p = s.preview(s.tray[m.slot], m.i);
      if (p && p.total >= s.target) break;
      s.play(m.slot, m.i);
      s.events.splice(0);
    }
    this.view.build(s);
    const m = bestMove(s);
    if (m) { this.sel = m.slot; this.cursor = m.i; }
    this.refresh();
  }

}
