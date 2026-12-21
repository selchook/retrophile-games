// Tiny Trek: the play scene. A run starts on the island map: the player picks any unlocked level and
// the run goes on from it, level by level, to the sixteenth. Each level cleared adds its score to the
// run (once). A level the clock runs out on with too few trekkers home costs a heart and starts
// again (the helpers stay where they were); the run ends when the hearts are gone (a loss), or after
// the sixteenth level (a win when the run started on level 1; otherwise the score is banked). There
// is no button that ends a run on purpose (owner rule: no END RUN).
//   map → (START) the level's name → PLAN (the clock waits) → GO → the trekkers walk → clear → card → next
// The rules are sim.ts; the 3D view view.ts; the HUD, the tray and the buttons hud.ts; the inner
// screens screens.ts.
import Phaser from 'phaser';
import { ArcadeScene, t, isEasy, isLandscape, flash, padRumble, labelAt, labelTexture, fitWidth, showKeyHelp, GlyphText, type LabelStyle, type KeyHelpHint } from '@core';
import type { World3D } from '@core/three';
import { View } from './view';
import { Sim, predict, type SimEvent, type Placed } from './sim';
import { placeSolution } from './bot';
import { LEVELS } from './levels';
import { PIECES, TURNS, STEP, FAST, SCORE, DX, DZ, tune as tuneOf, type Dir, type PieceKind, type Tune } from './defs';
import { loadMeta, saveMeta, LEVEL_COUNT, type Meta } from './meta';
import { MapScreen, ClearScreen, Coach, type Panel, type ScreenHost } from './screens';
import { PlayHud, Tray, RoundButton, S_BANNER, S_BIG, S_LOSE, S_SUB, S_TOAST, S_WARN, S_POP, S_POPG, POP_GLYPHS } from './hud';
import { makeArt, ensureThumbs } from './art';

type Phase = 'map' | 'intro' | 'plan' | 'run' | 'clear' | 'failed' | 'summary' | 'lost' | 'end';
type Act = { a: 'place'; i: number } | { a: 'lift'; i: number; p: Placed } | { a: 'turn'; i: number; dir: Dir };

const INTRO_TIME = 1.7;
/** Steps the clock may take in one frame at most (a slow frame does not leap far ahead). */
const MAX_STEPS = 6;

export class PlayScene extends ArcadeScene {
  phase: Phase = 'map';
  meta!: Meta;
  view!: View;
  /** The island's 3D world (also found by the GPU memory check). */
  world!: World3D;
  sim: Sim | null = null;
  levelN = 1;
  /** The level this run started on (a win needs 1). */
  runStart = 1;
  tune!: Tune;
  hearts = 3;
  /** The tray's helpers for this level, their slot chosen, and the way an arrow / ladder will face. */
  kinds: PieceKind[] = [];
  sel = 0;
  dir: Dir = 1;
  cursor = -1;
  fast = false;
  hinted = false;
  panel: Panel | null = null;
  private hudp!: PlayHud;
  private tray!: Tray;
  private host!: ScreenHost;
  private touch = false;
  private phaseT = 0;
  private acc = 0;
  private coach: Coach | null = null;
  private rotL!: RoundButton;
  private rotR!: RoundButton;
  private undoBtn!: RoundButton;
  private restartBtn!: RoundButton;
  private hintBtn!: RoundButton;
  private goBtn!: RoundButton;
  private history: Act[] = [];
  private toastImg: Phaser.GameObjects.Image | null = null;
  private toastKey = '';
  private bannerImgs: Phaser.GameObjects.Image[] = [];
  private keyHint: KeyHelpHint | null = null;
  private said = new Set<string>();
  private enough = false;
  private lastWarned = false;
  private pointers = new Map<number, { x: number; y: number; x0: number; y0: number; drag: boolean }>();
  private pinch = 0;
  private tapPrev = -1;
  private auto = false;
  /** Store art: the rules hold still while the trekkers keep moving on the spot. */
  private hold = false;
  testSpeed = 1;
  perf = { frames: 0, maxCalls: 0, maxTris: 0 };

  createGame(): void {
    this.meta = loadMeta();
    this.tune = tuneOf(isEasy());
    this.phase = 'map';
    this.sim = null;
    this.panel = null;
    this.coach = null;
    this.phaseT = 0;
    this.acc = 0;
    this.sel = 0;
    this.dir = 1;
    this.cursor = -1;
    this.fast = false;
    this.hinted = false;
    this.runStart = 1;
    this.hearts = this.tune.hearts;
    this.kinds = [];
    this.history = [];
    this.toastImg = null;
    this.toastKey = '';
    this.bannerImgs = [];
    this.keyHint = null;
    this.said = new Set();
    this.enough = false;
    this.lastWarned = false;
    this.pointers = new Map();
    this.pinch = 0;
    this.tapPrev = -1;
    this.auto = false;
    this.hold = false;
    this.testSpeed = 1;
    this.perf = { frames: 0, maxCalls: 0, maxTris: 0 };
    this.levelN = Math.min(this.meta.last, this.meta.unlocked, LEVEL_COUNT);
    this.touch = this.sys.game.device.input.touch;
    this.host = { sfx: (k, v) => this.sfx(k, { volume: v ?? 0.5 }), touch: this.touch };
    makeArt(this);
    this.view = new View(this);
    this.world = this.view.world;
    ensureThumbs(this, this.world.renderer);
    this.view.onPop = () => this.sfx('bubble', { volume: 0.5 });
    this.hudp = new PlayHud(this, this.hud);
    this.tray = new Tray(this, !this.touch);
    this.tray.onPick = (slot) => this.pickSlot(slot);
    const W = this.scale.width, H = this.scale.height, land = isLandscape();
    if (land) {
      const y = H - 58;
      this.rotL = new RoundButton(this, 58, y, 38, 'left');
      this.rotR = new RoundButton(this, 148, y, 38, 'right');
      this.undoBtn = new RoundButton(this, 238, y, 38, 'undo');
      this.restartBtn = new RoundButton(this, 328, y, 38, 'restart');
      this.hintBtn = new RoundButton(this, 418, y, 38, 'hint');
      this.goBtn = new RoundButton(this, W - 96, H - 92, 58, 'go');
    } else {
      const y = H - 118 - 22 - 66;
      this.rotL = new RoundButton(this, 54, y, 36, 'left');
      this.rotR = new RoundButton(this, 138, y, 36, 'right');
      this.undoBtn = new RoundButton(this, 222, y, 36, 'undo');
      this.restartBtn = new RoundButton(this, 306, y, 36, 'restart');
      this.hintBtn = new RoundButton(this, 390, y, 36, 'hint');
      this.goBtn = new RoundButton(this, W - 86, y - 12, 56, 'go');
    }
    this.input.addPointer(1);
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.move(p));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.down(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.up(p));
    this.input.on('wheel', (_p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => { if (this.live()) this.view.zoomBy(dy > 0 ? 0.92 : 1.08); });
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => this.keyDown(e));
    this.showPlayUi(false);
    this.hooks();
    this.openMap();
  }

  // ---------------------------------------------------------------- the map

  private buttons(): RoundButton[] { return [this.rotL, this.rotR, this.undoBtn, this.restartBtn, this.hintBtn, this.goBtn]; }

  private showPlayUi(on: boolean): void {
    this.hudp.setVisible(on);
    this.tray.setVisible(on);
    for (const b of this.buttons()) b.setVisible(on);
  }

  /** Where the island sits: left of the tray (landscape) or above it (portrait); the map's preview. */
  private frame(mode: 'play' | 'map'): void {
    const land = isLandscape();
    if (mode === 'play') { this.view.rect = land ? [24, 104, 1070, 606] : [14, 184, 706, 1010]; this.view.orbit = 0; this.view.pitch = View.PITCH; }
    else { this.view.rect = land ? [716, 60, 1270, 700] : [24, 100, 696, 530]; this.view.orbit = 0.12; this.view.pitch = 0.7; }
    this.view.zoom = 1;
  }

  openMap(): void {
    this.closePanel();
    this.closeKeyHint();
    this.clearBanners();
    this.phase = 'map';
    this.auto = false;
    this.showPlayUi(false);
    this.preview(this.levelN);
    this.panel = new MapScreen(this, this.host, this.meta, this.levelN, this.tune, {
      select: (n) => { if (n !== this.levelN || !this.sim) this.preview(n); this.levelN = n; this.meta.last = n; saveMeta(this.meta); },
      play: (n) => { this.runStart = n; this.hearts = this.tune.hearts; this.startLevel(n); },
    });
  }

  /** The chosen level turning beside the map, its trekkers waiting in the pipe. */
  private preview(n: number): void {
    this.levelN = n;
    this.sim = new Sim(LEVELS[n - 1], this.tune);
    this.view.build(this.sim);
    this.frame('map');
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
    const def = LEVELS[n - 1];
    this.sim = new Sim(def, this.tune);
    this.kinds = PIECES.filter((k) => (def.pieces[k] ?? 0) > 0);
    this.tray.setKinds(this.kinds);
    this.sel = 0;
    this.dir = 1;
    this.history = [];
    this.hinted = false;
    this.hold = false;
    this.said = new Set();
    this.view.yaw = this.view.yawGoal = View.YAW0;
    this.frame('play');
    this.beginAttempt();
    this.phase = 'intro';
    this.phaseT = 0;
    this.showPlayUi(true);
    this.hud.setLevel(n);
    this.hud.setLives(this.hearts, this.tune.hearts);
    this.cursor = this.sim.b.pipeFront;
    this.refresh();
    this.banner(t('l' + n), S_BANNER, 300, 1500);
    this.banner(t('levelN', { n }), S_SUB, 236, 1500);
    this.sfx('start', { volume: 0.5 });
  }

  /** Back to PLAN with a fresh clock: the helpers stay where they are. */
  private beginAttempt(): void {
    const old = this.sim!;
    const s = new Sim(old.b.def, this.tune);
    old.placed.forEach((p, i) => { if (p) s.place(p.kind, i, p.dir); });
    this.sim = s;
    this.view.build(s);
    this.acc = 0;
    this.fast = false;
    this.enough = false;
    this.lastWarned = false;
    this.goBtn.setIcon('go');
  }

  private plan(): void {
    this.phase = 'plan';
    this.phaseT = 0;
    const land = isLandscape();
    const keys = () => { this.keyHint = showKeyHelp(this, land ? { maxW: 900, x: 600, bottom: 104 } : { bottom: 330 }); };
    const n = this.levelN;
    this.refresh();
    if (n === 1 && !this.meta.tutorial) {
      this.coach = new Coach(this, this.host, () => {
        this.coach = null;
        this.meta.tutorial = true;
        this.meta.hints = [...new Set([...this.meta.hints, 'arrow'])];
        saveMeta(this.meta);
        if (this.phase === 'plan') keys();
        this.refresh();
      });
      return;
    }
    keys();
    const f = LEVELS[n - 1].fresh;
    if (f && !this.meta.hints.includes(f)) {
      this.time.delayedCall(450, () => { if (this.phase === 'plan' && this.levelN === n) this.toast('f_' + f, S_TOAST, 3600); });
      this.meta.hints = [...new Set([...this.meta.hints, f])];
      saveMeta(this.meta);
    }
  }

  /** GO: the trekkers set off. */
  go(): void {
    if (this.phase !== 'plan' || this.blocked()) return;
    this.phase = 'run';
    this.phaseT = 0;
    this.acc = STEP * 0.6;
    this.closeKeyHint();
    this.sfx('go', { volume: 0.5 });
    this.banner(t('offGo'), S_BIG, 330, 900);
    this.goBtn.setIcon('auto');
    this.refresh();
  }

  /** Fast forward on and off (while they walk), or end the level once enough are home. */
  private goPressed(): void {
    if (this.phase === 'plan') { this.go(); return; }
    if (this.phase !== 'run' || this.blocked()) return;
    const s = this.sim!;
    if (s.canFinish && this.enough) { s.finish(); this.handle(s.events.splice(0)); return; }
    this.setFast(!this.fast);
  }

  private setFast(on: boolean): void {
    if (on === this.fast) return;
    this.fast = on;
    this.toast(on ? 't_fast' : 't_slow');
    this.sfx('turn', { volume: 0.3 });
  }

  /** Restart: back to PLAN with the helpers in place (only once they have set off). */
  private restart(): void {
    if (this.phase !== 'run' || this.blocked()) return;
    this.beginAttempt();
    this.phase = 'plan';
    this.sfx('back', { volume: 0.5 });
    this.toast('t_restart');
    this.refresh();
  }

  // ---------------------------------------------------------------- input

  private blocked(): boolean { return this.isOver || !!this.coach || (!!this.panel && !this.panel.closed); }

  /** Editing is open: PLAN, or while they walk. */
  private live(): boolean { return (this.phase === 'plan' || this.phase === 'run') && !this.blocked(); }

  private get kind(): PieceKind | null { return this.kinds[this.sel] ?? null; }

  pickSlot(slot: number): void {
    const s = this.sim;
    if (!s || !this.live() || slot >= this.kinds.length) return;
    const k = this.kinds[slot];
    if (slot === this.sel) {
      if (TURNS.has(k)) this.turn(); else if (s.left[k] <= 0) { this.tray.shake(slot); this.sfx('deny', { volume: 0.4 }); this.toast('t_empty'); }
      return;
    }
    this.sel = slot;
    this.sfx('pick', { volume: 0.5 });
    if (s.left[k] <= 0) this.toast('t_empty');
    this.refresh();
  }

  /** R / a tap on the chosen tile: turns the helper under the cursor, else the next one's way. */
  turn(): void {
    const s = this.sim;
    if (!s || !this.live()) return;
    const p = this.cursor >= 0 ? s.placed[this.cursor] : null;
    if (p && TURNS.has(p.kind)) {
      const before = p.dir;
      if (s.turnPlaced(this.cursor)) {
        this.history.push({ a: 'turn', i: this.cursor, dir: before });
        this.view.refreshPieces(-1);
        this.sfx('turn', { volume: 0.4 });
        this.refresh();
      } else { this.sfx('deny', { volume: 0.35 }); }
      return;
    }
    const k = this.kind;
    if (!k || !TURNS.has(k)) return;
    if (k === 'ladder' && this.cursor >= 0) {
      const ds = s.b.wallDirs(this.cursor);
      if (ds.length > 1) { const cur = s.ladderDir(this.cursor, this.dir); this.dir = ds[(ds.indexOf(cur) + 1) % ds.length]; }
      else this.dir = ((this.dir + 1) % 4) as Dir;
    } else this.dir = ((this.dir + 1) % 4) as Dir;
    this.sfx('turn', { volume: 0.35 });
    this.refresh();
  }

  private move(p: Phaser.Input.Pointer): void {
    const st = this.pointers.get(p.id);
    if (st && p.isDown) {
      // two fingers: pinch zoom
      if (this.pointers.size >= 2) {
        st.x = p.x; st.y = p.y;
        const [a, b] = [...this.pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (this.pinch > 0 && d > 0) this.view.zoomBy(d / this.pinch);
        this.pinch = d;
        for (const q of this.pointers.values()) q.drag = true;
        return;
      }
      const dx = p.x - st.x;
      if (!st.drag && Math.hypot(p.x - st.x0, p.y - st.y0) > 14) st.drag = true;
      if (st.drag && this.phase !== 'map') this.view.drag(dx);
      st.x = p.x; st.y = p.y;
      return;
    }
    // a mouse hovering over the island moves the cursor
    if (!this.live() || p.wasTouch || this.touch) return;
    const i = this.view.pick(p.x, p.y);
    if (i >= 0 && i !== this.cursor) { this.cursor = i; this.refresh(); }
  }

  private down(p: Phaser.Input.Pointer): void {
    if (this.phase === 'intro' && this.phaseT > 0.3) { this.phaseT = INTRO_TIME; return; }
    if (this.blocked() || this.phase === 'map') return;
    this.pointers.set(p.id, { x: p.x, y: p.y, x0: p.x, y0: p.y, drag: false });
    if (this.pointers.size === 2) { const [a, b] = [...this.pointers.values()]; this.pinch = Math.hypot(a.x - b.x, a.y - b.y); }
  }

  private up(p: Phaser.Input.Pointer): void {
    const st = this.pointers.get(p.id);
    this.pointers.delete(p.id);
    if (this.pointers.size < 2) this.pinch = 0;
    if (!st || st.drag || !this.live()) return;
    const i = this.view.pick(p.x, p.y);
    if (i < 0) return;
    const s = this.sim!;
    const mouse = !p.wasTouch && !this.touch;
    this.tapPrev = this.cursor;
    this.cursor = i;
    if (mouse) { this.act(); return; }
    // touch: the first tap shows the ghost and the footprints, a second tap on the same tile acts
    if (i === this.tapPrev) { this.act(); return; }
    this.sfx('move', { volume: 0.25 });
    this.refresh();
    if (s.placed[i]) this.toastOnce('t_tapLift');
    else if (this.kind && s.canPlace(this.kind, i) === 'ok') this.toastOnce('t_tapPlace');
  }

  private keyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (this.coach && !this.coach.closed) { this.coach.key(code); return; }
    if (this.panel && !this.panel.closed) { this.panel.key(code); return; }
    if (this.phase === 'intro' && (code === 'Space' || code === 'Enter')) { this.phaseT = INTRO_TIME; return; }
    if (!this.live()) return;
    switch (code) {
      case 'ArrowLeft': case 'KeyA': this.moveCursor(-1, 0); break;
      case 'ArrowRight': case 'KeyD': this.moveCursor(1, 0); break;
      case 'ArrowUp': case 'KeyW': this.moveCursor(0, -1); break;
      case 'ArrowDown': case 'KeyS': this.moveCursor(0, 1); break;
      case 'Digit1': case 'Numpad1': this.pickSlot(0); break;
      case 'Digit2': case 'Numpad2': this.pickSlot(1); break;
      case 'Digit3': case 'Numpad3': this.pickSlot(2); break;
      case 'Digit4': case 'Numpad4': this.pickSlot(3); break;
      case 'Digit5': case 'Numpad5': this.pickSlot(4); break;
      case 'Tab': e.preventDefault?.(); this.pickSlot((this.sel + 1) % Math.max(1, this.kinds.length)); break;
      case 'KeyR': this.turn(); break;
      case 'Space': case 'Enter': case 'NumpadEnter': this.act(); break;
      case 'KeyG': case 'KeyJ': this.goPressed(); break;
      case 'KeyF': if (this.phase === 'run') this.goPressed(); else this.go(); break;
      case 'KeyQ': this.turnView(-1); break;
      case 'KeyE': this.turnView(1); break;
      case 'KeyZ': this.undo(); break;
      case 'Backspace': case 'KeyX': this.restart(); break;
      case 'KeyH': this.hint(); break;
      case 'Equal': case 'NumpadAdd': this.view.zoomBy(1.12); break;
      case 'Minus': case 'NumpadSubtract': this.view.zoomBy(0.89); break;
    }
  }

  private moveCursor(dx: number, dy: number): void {
    const s = this.sim!;
    if (this.cursor < 0) { this.cursor = s.b.pipeFront; this.refresh(); return; }
    const [dc, dr] = this.view.gridDir(dx, dy);
    const c = s.b.col(this.cursor) + dc, r = s.b.row(this.cursor) + dr;
    if (!s.b.inside(c, r)) return;
    this.cursor = s.b.idx(c, r);
    this.sfx('move', { volume: 0.2 });
    this.refresh();
  }

  private turnView(d: number): void { this.view.rotate(d); this.sfx('turn', { volume: 0.3 }); this.time.delayedCall(260, () => this.refresh()); }

  /** Place the chosen helper on the cursor's tile, or pick up the one there. */
  act(): void {
    const s = this.sim;
    if (!s || !this.live()) return;
    const i = this.cursor;
    if (i < 0) { this.cursor = s.b.pipeFront; this.refresh(); return; }
    if (s.placed[i]) { this.lift(i); return; }
    const k = this.kind;
    if (!k) return;
    const why = s.canPlace(k, i);
    if (why !== 'ok') { this.deny(why); return; }
    s.place(k, i, this.dir);
    this.history.push({ a: 'place', i });
    this.view.refreshPieces(i);
    this.sfx('place', { volume: 0.55 });
    padRumble(50, 0.2);
    // a helper used up: on to the next one that has some left
    if (s.left[k] <= 0) { const next = this.kinds.findIndex((x) => s.left[x] > 0); if (next >= 0) this.sel = next; }
    this.refresh();
  }

  private lift(i: number): void {
    const s = this.sim!;
    const why = s.canLift(i);
    if (why !== 'ok') { this.deny(why); return; }
    const p = s.lift(i)!;
    this.history.push({ a: 'lift', i, p });
    this.view.liftFx(i);
    this.view.refreshPieces(-1);
    this.sfx('lift', { volume: 0.5 });
    const slot = this.kinds.indexOf(p.kind);
    if (slot >= 0) { this.sel = slot; if (TURNS.has(p.kind)) this.dir = p.dir; }
    this.refresh();
  }

  private deny(why: string): void {
    this.sfx('deny', { volume: 0.4 });
    this.tray.shake(this.sel);
    this.toast('t_' + why);
  }

  private undo(): void {
    const s = this.sim;
    if (!s || !this.live()) return;
    const a = this.history.pop();
    if (!a) { this.sfx('deny', { volume: 0.35 }); this.toast('t_nothing'); return; }
    let ok = true;
    if (a.a === 'place') { ok = !!s.lift(a.i); if (ok) this.view.liftFx(a.i); }
    else if (a.a === 'lift') ok = s.place(a.p.kind, a.i, a.p.dir);
    else { const p = s.placed[a.i]; if (p) s.placed[a.i] = { ...p, dir: a.dir }; else ok = false; }
    if (!ok) { this.history.push(a); this.sfx('deny', { volume: 0.35 }); this.toast('t_occupied'); return; }
    this.view.refreshPieces(a.a === 'lift' ? a.i : -1);
    this.cursor = a.i;
    this.sfx('undo', { volume: 0.5 });
    this.toast('t_undo');
    this.refresh();
  }

  /** A hint: the level's own solution, one step at a time (it caps this level's stars at two). */
  hint(): void {
    const s = this.sim;
    if (!s || !this.live()) return;
    const b = s.b, sol = b.def.solution;
    const want = new Map(sol.map(([k, c, r, d]) => [b.idx(c, r), { k, d: (d ?? 0) as Dir }]));
    this.hinted = true;
    this.sfx('hint', { volume: 0.5 });
    // a helper the solution does not use: pick it up first
    for (let i = 0; i < s.placed.length; i++) {
      const p = s.placed[i];
      if (!p) continue;
      const w = want.get(i);
      if (!w || w.k !== p.kind || (p.kind === 'arrow' && w.d !== p.dir) || (p.kind === 'ladder' && s.ladderDir(i, w.d) !== p.dir)) {
        this.cursor = i;
        this.refresh();
        this.toast('t_hintLift', S_TOAST, 2200);
        return;
      }
    }
    for (const [k, c, r, d] of sol) {
      const i = b.idx(c, r);
      if (s.placed[i]) continue;
      this.cursor = i;
      const slot = this.kinds.indexOf(k);
      if (slot >= 0) this.sel = slot;
      if (TURNS.has(k)) this.dir = (d ?? 0) as Dir;
      this.refresh();
      this.toastText(t('t_hint', { p: t('p_' + k) }), S_TOAST, 2200, 'hint' + i);
      return;
    }
    this.toast('t_hintDone', S_TOAST, 2200);
  }

  // ---------------------------------------------------------------- the preview

  /** The tray, the glowing tiles, the ghost and the footprints of the next trekker. */
  refresh(): void {
    const s = this.sim;
    if (!s || this.phase === 'map') return;
    const live = this.phase === 'plan' || this.phase === 'run' || this.phase === 'intro';
    const k = live && this.kind && s.left[this.kind] > 0 ? this.kind : null;
    const at = live ? this.cursor : -1;
    const angle = this.kind === 'arrow' ? this.screenAngle(this.dir) : null;
    this.tray.set(s.left, live ? this.sel : -1, angle);
    const lift = at >= 0 && !!s.placed[at];
    const ok = !!k && at >= 0 && !lift && s.canPlace(k, at) === 'ok';
    const cells: number[] = [];
    if (k && s.left[k] > 0 && !this.coach) for (let i = 0; i < s.b.cells.length; i++) if (s.canPlace(k, i) === 'ok') cells.push(i);
    let c = s;
    if (ok && k) { c = s.copy(); c.place(k, at, this.dir); }
    const pr = live && s.state !== 'clear' && s.state !== 'fail' ? predict(c) : { steps: [], fate: 'time' as const, id: -1 };
    this.view.setPreview(k, at, k === 'ladder' && at >= 0 ? s.ladderDir(at, this.dir) : this.dir, ok, pr.steps, pr.fate, cells, lift);
    const p = this.phase;
    this.undoBtn.setAvailable(live && this.history.length > 0);
    this.restartBtn.setAvailable(p === 'run');
    this.hintBtn.setAvailable(live);
    this.rotL.setAvailable(true);
    this.rotR.setAvailable(true);
    this.goBtn.setAvailable(p === 'plan' || p === 'run');
  }

  /** The screen angle (radians, 0 = right) of a grid way in the turned view. */
  private screenAngle(d: Dir): number {
    const yaw = this.view.yaw;
    const sx = DX[d] * Math.cos(yaw) - DZ[d] * Math.sin(yaw);
    const fwd = -DX[d] * Math.sin(yaw) - DZ[d] * Math.cos(yaw);
    return Math.atan2(-fwd * 0.6, sx);
  }

  // ---------------------------------------------------------------- the clock

  private stepSim(): void {
    const s = this.sim!;
    s.step();
    const evs = s.events.splice(0);
    this.view.apply(evs);
    this.handle(evs);
  }

  private handle(evs: SimEvent[]): void {
    const s = this.sim!;
    let changed = false;
    for (const e of evs) {
      switch (e.e) {
        case 'spawn': this.sfx('spawn', { volume: 0.3 }); changed = true; break;
        case 'move':
          if (e.kind === 'spring' || e.kind === 'long' || e.kind === 'hop') this.sfx('boing', { volume: 0.5 });
          else if (e.kind === 'climb') this.sfx('climb', { volume: 0.4 });
          else if (e.kind === 'bonk') this.sfx('bonk', { volume: 0.3 });
          break;
        case 'home': {
          this.sfx('home', { volume: 0.5 });
          this.time.delayedCall(120, () => this.sfx('door', { volume: 0.35 }));
          const q = this.view.screen(s.b.homeAt, 1.4);
          this.popText(q.x, q.y, String(e.n) + '/' + s.need, e.n >= s.need ? S_POPG : S_POP);
          if (e.n >= s.need && !this.enough && e.n < s.total) {
            this.enough = true;
            this.banner(t('enoughHome'), S_BIG, 330, 1300);
            this.sfx('enough', { volume: 0.5 });
            this.goBtn.setIcon('finish');
          }
          changed = true;
          break;
        }
        case 'bubble': this.toastOnce('t_bubble'); padRumble(80, 0.3); changed = true; break;
        case 'back': this.sfx('back', { volume: 0.3 }); changed = true; break;
        case 'coin': { this.sfx('coin', { volume: 0.45 }); const q = this.view.screen(e.i, 0.9); this.popText(q.x, q.y, '+' + SCORE.coin, S_POP); break; }
        case 'star': this.sfx('star', { volume: 0.55 }); this.toast('t_star'); flash(this, 0xfff4c0); break;
        case 'key': this.sfx('key', { volume: 0.5 }); this.toast('t_key'); changed = true; break;
        case 'unlock': this.sfx('door', { volume: 0.5 }); this.toast('t_open'); changed = true; break;
        case 'button': this.sfx('click', { volume: 0.5 }); this.toast('t_open'); changed = true; break;
        case 'lever': this.sfx('click', { volume: 0.5 }); changed = true; break;
        case 'chan': this.sfx('whirr', { volume: 0.35 }); changed = true; break;
        case 'clear': this.clearLevel(); break;
        case 'fail': this.failLevel(); break;
        default: break;
      }
    }
    if (this.phase === 'run' && !this.lastWarned && s.secondsLeft <= 10 && s.home < s.need) {
      this.lastWarned = true;
      this.toast('t_last', S_WARN, 1800);
      this.sfx('warn', { volume: 0.45 });
    }
    // the footprints follow the next trekker (refresh only when something changed: a step is cheap but not free)
    if (changed || this.phase === 'run') this.refresh();
  }

  private popText(x: number, y: number, text: string, style: LabelStyle): void {
    const g = new GlyphText(this, 0, 0, text, style, 0.5, POP_GLYPHS);
    const c = this.add.container(x, y, [g]).setDepth(8800).setScrollFactor(0).setScale(0.4);
    this.tweens.add({ targets: c, scale: 1, duration: 180, ease: 'Back.easeOut' });
    this.tweens.add({ targets: c, y: y - 56, alpha: 0, delay: 500, duration: 600, onComplete: () => c.destroy() });
  }

  private clearLevel(): void {
    const s = this.sim!;
    this.phase = 'clear';
    this.phaseT = 0;
    this.fast = false;
    this.closeKeyHint();
    this.view.setPreview(null, -1, 0, false, [], 'time', []);
    for (const b of this.buttons()) b.setVisible(false);
    this.time.delayedCall(250, () => {
      this.clearBanners();
      this.sfx('fanfare', { volume: 0.6, exact: true });
      this.banner(t(s.home >= s.total ? 'allHome' : 'enoughHome'), S_BIG, 330, 1800);
      flash(this, 0xfff4d0);
      padRumble(200, 0.5);
    });
    for (let k = 0; k < 4; k++) this.time.delayedCall(400 + k * 260, () => this.view.celebrate());
  }

  private failLevel(): void {
    this.closeKeyHint();
    this.fast = false;
    this.hearts = Math.max(0, this.hearts - 1);
    this.hud.setLives(this.hearts, this.tune.hearts);
    this.view.shake(0.25);
    this.view.setPreview(null, -1, 0, false, [], 'time', []);
    this.sfx('lose', { volume: 0.55 });
    if (this.hearts <= 0) {
      this.phase = 'lost';
      for (const b of this.buttons()) b.setVisible(false);
      this.banner(t('loseHearts'), S_LOSE, 330, 1800);
      this.endGame({ title: t('loseHearts'), delay: 1800 });
      return;
    }
    this.phase = 'failed';
    this.phaseT = 0;
    this.banner(t('timeUp'), S_LOSE, 330, 1500);
    this.time.delayedCall(700, () => this.toast('heartLost', S_WARN, 1800));
  }

  /** The level's score, the clear card, then the next level (or the run's end). */
  private finishLevel(): void {
    const s = this.sim!, n = this.levelN;
    this.phase = 'summary';
    this.clearBanners();
    this.showPlayUi(false);
    this.hud.setVisible(true);
    const stars = Math.min(this.hinted ? 2 : 3, s.stars());
    const left = Math.ceil(s.secondsLeft);
    const score = s.home * SCORE.home + s.coins * SCORE.coin + (s.star ? SCORE.star : 0) + left * SCORE.second + stars * SCORE.perStar;
    const best = this.meta.best[n - 1];
    const newStars = [0, 1, 2].map((i) => i < stars && i >= best.stars);
    this.addScore(score);
    const newBest = score > best.score;
    best.stars = Math.max(best.stars, stars);
    best.score = Math.max(best.score, score);
    if (n >= this.meta.unlocked) this.meta.unlocked = Math.min(LEVEL_COUNT + 1, n + 1);
    this.meta.last = Math.min(LEVEL_COUNT, n + 1);
    saveMeta(this.meta);
    const last = n === LEVEL_COUNT;
    this.panel = new ClearScreen(this, this.host, {
      n, stars, newStars, home: s.home, total: s.total, coins: s.coins, coinsMax: s.b.coins.length, left, score, run: this.score, newBest, hinted: this.hinted,
      note: last ? t(this.runStart === 1 ? 'cWinNote' : 'cBankNote') : undefined,
    }, () => {
      this.panel = null;
      // the grand trek is won only when the run started on level 1; a later start banks its score
      if (last) { this.phase = 'end'; this.endGame(this.runStart === 1 ? { win: true, title: t('winAll'), delay: 200 } : { banked: true, title: t('finalDone'), delay: 200 }); return; }
      this.startLevel(n + 1);
    });
  }

  /** Rewarded continue: one heart back and the same level again. */
  revive(): void {
    if (this.phase !== 'lost' || !this.sim) return;
    this.hearts = 1;
    this.hud.setLives(this.hearts, this.tune.hearts);
    this.retry();
  }

  private retry(): void {
    this.clearBanners();
    this.beginAttempt();
    this.showPlayUi(true);
    this.phase = 'plan';
    this.phaseT = 0;
    this.refresh();
  }

  // ---------------------------------------------------------------- per frame

  /** The core stops updateGame once a round is over; the island keeps living under the loss banner. */
  update(time: number, delta: number): void {
    super.update(time, delta);
    if (this.isOver && this.view) this.view.sync(Math.min(delta, 50) / 1000, 1, 1);
  }

  updateGame(_time: number, delta: number): void {
    // real time (capped): the clock and the walk keep their pace on a slow device
    const dt = (Math.min(Math.max(delta, this.realDelta || delta), 100) / 1000) * this.testSpeed;
    this.perf.frames++;
    this.phaseT += dt;
    const s = this.sim;
    if (this.phase === 'intro' && this.phaseT >= INTRO_TIME) this.plan();
    if (this.phase === 'clear' && this.phaseT > 2.6) this.finishLevel();
    if (this.phase === 'failed' && this.phaseT > 2.4) this.retry();
    if (this.rotL.take()) this.turnView(-1);
    if (this.rotR.take()) this.turnView(1);
    if (this.undoBtn.take()) this.undo();
    if (this.restartBtn.take()) this.restart();
    if (this.hintBtn.take()) this.hint();
    if (this.goBtn.take()) this.goPressed();
    // the autopilot (menu tests, store art): the solution, then GO
    if (this.auto && this.phase === 'plan' && s && !this.blocked()) { this.solveNow(); this.go(); }
    let k = 1;
    const speed = this.fast ? FAST : 1;
    if (this.phase === 'run' && s && !this.blocked() && !this.hold) {
      this.acc += dt * speed;
      let n = 0;
      while (this.acc >= STEP && this.phase === 'run' && n++ < MAX_STEPS) { this.acc -= STEP; this.stepSim(); }
      if (this.acc > STEP) this.acc = STEP;
      k = Math.min(1, this.acc / STEP);
    }
    if (this.hold) k = Math.min(1, this.acc / STEP);
    this.view.sync(dt, this.phase === 'run' ? k : 1, speed);
    // PLAN: the play button breathes, so the waiting clock has an obvious way on
    this.goBtn.face.root.setScale(this.phase === 'plan' && !this.blocked() ? 1 + 0.06 * Math.sin(this.time.now / 180) : 1);
    if (s && this.phase !== 'map' && this.phase !== 'summary') this.hudp.update(s.home, s.need, s.total, s.secondsLeft);
    if (this.phase === 'run' || this.phase === 'plan') {
      const st = this.view.stats();
      this.perf.maxCalls = Math.max(this.perf.maxCalls, st.calls);
      this.perf.maxTris = Math.max(this.perf.maxTris, st.triangles);
    }
  }

  /** Lays the level's own solution down (lifting what is there first). */
  private solveNow(): void {
    const s = this.sim!;
    s.placed.forEach((p, i) => { if (p) s.lift(i); });
    placeSolution(s);
    this.history = [];
    this.view.refreshPieces(-1);
    this.refresh();
  }

  // ---------------------------------------------------------------- banners and toasts

  /** A banner's height: `y` is for portrait; landscape keeps the banners in the band above the island. */
  private bannerY(y: number): number { return isLandscape() ? Math.round(y * 0.52) : y; }

  private banner(text: string, style: LabelStyle, y0: number, ms: number): void {
    labelTexture(this, text, style);
    const y = this.bannerY(y0);
    const x = isLandscape() ? 548 : this.scale.width / 2;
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

  /** A toast shown once per level. */
  private toastOnce(key: string): void { if (this.said.has(key)) return; this.said.add(key); this.toast(key, S_TOAST, 1900); }

  private toastText(text: string, style: LabelStyle, ms: number, key = text): void {
    if (key === this.toastKey && this.toastImg) return;
    this.toastKey = key;
    this.toastImg?.destroy();
    // landscape: under the island, right of the buttons; portrait: above the buttons
    const land = isLandscape();
    const x = land ? 760 : this.scale.width / 2, y = land ? this.scale.height - 58 : this.scale.height - 300;
    const img = labelAt(this, x, y, text, style).setScrollFactor(0).setDepth(9100);
    fitWidth(img, land ? 520 : 680);
    const sc = img.scale;
    img.setScale(sc * 0.6);
    this.toastImg = img;
    this.tweens.add({ targets: img, scale: sc, duration: 160, ease: 'Back.easeOut' });
    this.tweens.add({ targets: img, alpha: 0, delay: ms, duration: 300, onComplete: () => { if (this.toastImg === img) { this.toastImg = null; this.toastKey = ''; } img.destroy(); } });
  }

  // ---------------------------------------------------------------- test hooks

  private hooks(): void {
    const w = window as unknown as Record<string, unknown>;
    w.__tt = {
      state: () => {
        const s = this.sim;
        return {
          phase: this.phase, level: this.levelN, runStart: this.runStart, score: this.score, hearts: this.hearts, unlocked: this.meta.unlocked,
          sel: this.sel, kind: this.kind, dir: this.dir, cursor: this.cursor, fast: this.fast, hinted: this.hinted, over: this.isOver,
          sim: s ? { state: s.state, tick: s.tick, limit: s.limit, home: s.home, need: s.need, total: s.total, coins: s.coins, star: s.star, left: { ...s.left }, placed: s.placed.filter(Boolean).length, seconds: s.secondsLeft } : null,
          tune: { ...this.tune }, textures: this.textures.getTextureKeys().length, view: this.view.stats(), perf: { ...this.perf },
          panel: this.panel && !this.panel.closed ? this.panel.constructor.name : null, coach: !!this.coach,
        };
      },
      /** Starts level n (a run from `from`, default n) and skips its intro. */
      start: (n = 1, from?: number) => { this.meta.tutorial = true; this.runStart = from ?? n; this.hearts = this.tune.hearts; this.startLevel(n); this.phaseT = INTRO_TIME; },
      /** Lays the solution down (PLAN). */
      solve: () => { if (this.phase === 'plan') this.solveNow(); },
      go: () => this.go(),
      auto: (on = true) => { this.auto = on; },
      fast: (on = true) => this.setFast(on),
      /** The clock to `sec` seconds from its end (the finale's edge). */
      clock: (sec: number) => { const s = this.sim; if (s) s.tick = Math.max(0, s.limit - Math.round(sec / STEP)); },
      cell: (c: number, r: number) => { const s = this.sim; return s ? this.view.screen(s.b.idx(c, r), 0) : null; },
      tray: (i: number) => this.tray.slotPos(i),
      button: (name: string) => { const b = ({ go: this.goBtn, undo: this.undoBtn, restart: this.restartBtn, hint: this.hintBtn, left: this.rotL, right: this.rotR } as Record<string, RoundButton>)[name]; return b ? { x: b.x, y: b.y } : null; },
      speed: (k: number) => { this.testSpeed = k; },
      meta: (m: Partial<Meta>) => { Object.assign(this.meta, m); saveMeta(this.meta); },
      key: (code: string) => this.keyDown({ code } as KeyboardEvent),
      open: (which: string) => this.openForShot(which),
      stage: (n = 8, steps = 10, ui = false, turn = 2) => this.stageShot(n, steps, ui, turn),
      play: this,
    };
  }

  private openForShot(which: string): void {
    switch (which) {
      case 'map': this.openMap(); break;
      case 'coach': this.coach?.close(); this.coach = new Coach(this, this.host, () => { this.coach = null; }); break;
      case 'clear':
        this.closePanel();
        this.phase = 'summary'; this.showPlayUi(false); this.hud.setVisible(true);
        this.panel = new ClearScreen(this, this.host, { n: this.levelN, stars: 3, newStars: [false, true, true], home: 5, total: 5, coins: 2, coinsMax: 3, left: 41, score: 1074, run: 3280, newBest: true, hinted: false }, () => { this.panel = null; });
        break;
      case 'pause': this.pauseGame(); break;
    }
  }

  /** The store art's stage: level n with its solution laid down, `steps` steps into the walk, the
   *  footprints showing; `ui` false hides the tray and the buttons (the card's logo corner stays clear). */
  private stageShot(n: number, steps: number, ui: boolean, turn: number): void {
    this.meta.tutorial = true;
    this.startLevel(n);
    this.plan();
    this.closeKeyHint();
    this.clearBanners();
    this.solveNow();
    this.phase = 'run';
    this.goBtn.setIcon('auto');
    const s = this.sim!;
    for (let k = 0; k < steps && (s.state === 'run' || s.state === 'plan'); k++) this.stepSim();
    this.clearBanners();
    this.toastImg?.destroy();
    this.toastImg = null;
    this.acc = STEP * 0.5;
    this.hold = true;
    this.view.yaw = this.view.yawGoal = View.YAW0 + turn * (Math.PI / 2);
    this.refresh();
    if (!ui) {
      this.tray.setVisible(false);
      for (const b of this.buttons()) b.setVisible(false);
      // with no tray, the island takes the whole frame under the HUD
      this.view.rect = isLandscape() ? [40, 90, 1240, 700] : [12, 170, 708, 1220];
    }
  }
}

