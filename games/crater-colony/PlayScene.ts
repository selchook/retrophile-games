// Crater Colony: the play scene. A run starts on the sector map; each sector built adds its score to
// the run (once, at its best: a replay adds only the improvement), and the map opens again with the
// next sector. The run ends when a sector is lost (the supplies run out below the target, or no card
// in the hand can be built anywhere), with END RUN on the map (banked), or after the last sector
// (a win when all eight were built in this run).
//   map → (BUILD) the sector's name and target → play → target reached → clear card → map
// The rules are rules.ts; the 3D view view.ts; the HUD, the hand and the touch buttons hud.ts; the
// inner screens screens.ts.
import Phaser from 'phaser';
import { ArcadeScene, t, isEasy, isLandscape, flash, padRumble, labelAt, labelTexture, fitWidth, showKeyHelp, GlyphText, type LabelStyle, type KeyHelpHint } from '@core';
import type { World3D } from '@core/three';
import { View } from './view';
import { Colony, type ColonyEvent } from './rules';
import { bestMove } from './bot';
import { SECTORS, SECTOR_COUNT, SCORE, CARD_COLOR, tune as tuneOf, type Tune, type CardId } from './defs';
import { loadMeta, saveMeta, type Meta } from './meta';
import { MapScreen, CodexScreen, ClearScreen, type Panel, type ScreenHost } from './screens';
import { PlayHud, Hand, RoundButton, S_BANNER, S_BIG, S_LOSE, S_SUB, S_TOAST, S_WARN, S_PLUS, S_MINUS, S_OWN, S_FUSE, POP_GLYPHS } from './hud';
import { makeArt } from './art';
import { RunScore } from './runscore';

type Phase = 'map' | 'intro' | 'play' | 'clear' | 'summary' | 'lost' | 'end';

const INTRO_TIME = 1.8;

export class PlayScene extends ArcadeScene {
  phase: Phase = 'map';
  meta!: Meta;
  view!: View;
  /** The sector's 3D world (also found by the GPU memory check). */
  world!: World3D;
  colony: Colony | null = null;
  levelN = 1;
  tune!: Tune;
  sel = 0;
  cursor = -1;
  panel: Panel | null = null;
  /** Each sector counts once per run, at its best (a replay adds only what beats that best). */
  runScore = new RunScore();
  private hudp!: PlayHud;
  private hand!: Hand;
  private host!: ScreenHost;
  private touch = false;
  private phaseT = 0;
  private codex: CodexScreen | null = null;
  private rotL: RoundButton | null = null;
  private rotR: RoundButton | null = null;
  private guideBtn: RoundButton | null = null;
  private pops: { obj: Phaser.GameObjects.Container; i: number; y: number }[] = [];
  private fuses: { obj: GlyphText; i: number; n: number }[] = [];
  private gain = 0;
  private toastImg: Phaser.GameObjects.Image | null = null;
  private toastKey = '';
  private bannerImgs: Phaser.GameObjects.Image[] = [];
  private keyHint: KeyHelpHint | null = null;
  private tapHint = 0;
  private attempt = 0;
  private bot = false;
  private botT = 0;
  testSpeed = 1;
  perf = { frames: 0, maxCalls: 0, maxTris: 0 };

  createGame(): void {
    this.meta = loadMeta();
    this.tune = tuneOf(isEasy());
    this.phase = 'map';
    this.colony = null;
    this.panel = null;
    this.codex = null;
    this.phaseT = 0;
    this.sel = 0;
    this.cursor = -1;
    this.runScore.reset();
    this.pops = [];
    this.fuses = [];
    this.gain = 0;
    this.toastImg = null;
    this.toastKey = '';
    this.bannerImgs = [];
    this.keyHint = null;
    this.tapHint = 0;
    this.attempt = 0;
    this.bot = false;
    this.botT = 0;
    this.testSpeed = 1;
    this.perf = { frames: 0, maxCalls: 0, maxTris: 0 };
    this.levelN = Math.min(this.meta.last, this.meta.unlocked, SECTOR_COUNT);
    this.touch = this.sys.game.device.input.touch;
    this.host = { sfx: (k, v) => this.sfx(k, { volume: v ?? 0.5 }), touch: this.touch };
    makeArt(this);
    this.view = new View(this);
    this.world = this.view.world;
    this.view.onImpact = (kind) => {
      if (kind === 'meteor') { this.sfx('impact', { volume: 0.6 }); padRumble(160, 0.5); }
      else if (kind === 'rover') this.sfx('crumble', { volume: 0.6 });
      else this.sfx('touchdown', { volume: 0.45 });
    };
    this.hudp = new PlayHud(this, this.hud);
    this.hand = new Hand(this, !this.touch);
    this.hand.onPick = (slot) => this.pickCard(slot);
    if (this.touch) {
      const W = this.scale.width, H = this.scale.height, land = isLandscape();
      const y = land ? H - 64 : H - 250;
      this.rotL = new RoundButton(this, 62, y, 44, 'left');
      this.rotR = new RoundButton(this, 166, y, 44, 'right');
      this.guideBtn = new RoundButton(this, land ? 270 : W - 62, y, 44, 'tasks');
    }
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.hover(p));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.tap(p));
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => this.keyDown(e));
    this.showPlayUi(false);
    this.hooks();
    this.openMap();
  }

  // ---------------------------------------------------------------- the map, the guide

  private showPlayUi(on: boolean): void {
    this.hudp.setVisible(on);
    this.hand.setVisible(on);
    for (const b of [this.rotL, this.rotR, this.guideBtn]) b?.setVisible(on);
    if (!on) { this.clearPops(); this.clearFuses(); }
  }

  /** Where the board sits: left of the hand (landscape) or above it (portrait); the map's preview. */
  private frame(mode: 'play' | 'map'): void {
    const land = isLandscape();
    if (mode === 'play') { this.view.rect = land ? [24, 100, 1030, 708] : [12, 150, 708, 980]; this.view.zoom = 1; this.view.orbit = 0; this.view.pitch = 0.93; }
    else { this.view.rect = land ? [690, 30, 1270, 700] : [20, 30, 700, 530]; this.view.zoom = 1; this.view.orbit = 0.12; this.view.pitch = 0.62; }
  }

  openMap(): void {
    this.closePanel();
    this.closeKeyHint();
    this.phase = 'map';
    this.bot = false;
    this.showPlayUi(false);
    this.preview(this.levelN);
    this.panel = new MapScreen(this, this.host, this.meta, this.levelN, this.score, this.tune, {
      select: (n) => { if (n !== this.levelN || !this.colony) this.preview(n); this.levelN = n; this.meta.last = n; saveMeta(this.meta); },
      play: (n) => this.startSector(n),
      guide: () => this.openGuide(),
      endRun: () => this.endRun(),
    });
  }

  /** The chosen sector turning beside the map, its HQ alone on the crater floor. */
  private preview(n: number): void {
    this.levelN = n;
    this.colony = new Colony(n, this.tune, 1);
    this.view.build(this.colony);
    this.frame('map');
  }

  openGuide(): void {
    if (this.codex) return;
    const reached = Math.max(this.meta.unlocked, this.levelN);
    this.codex = new CodexScreen(this, this.host, reached, () => { this.codex = null; });
  }

  private closePanel(): void { this.panel?.close(); this.panel = null; this.codex?.close(); this.codex = null; }

  private closeKeyHint(): void { this.keyHint?.close(); this.keyHint = null; }

  private endRun(): void {
    this.closePanel();
    this.phase = 'end';
    this.endGame({ banked: true, title: t('runDone'), delay: 150 });
  }

  // ---------------------------------------------------------------- a sector

  startSector(n: number): void {
    this.closePanel();
    this.closeKeyHint();
    this.levelN = n;
    this.meta.last = n;
    saveMeta(this.meta);
    this.attempt++;
    this.colony = new Colony(n, this.tune, (Date.now() + this.attempt * 7919) >>> 0);
    this.view.build(this.colony);
    this.view.turn = 0;
    this.frame('play');
    this.runScore.begin(n);
    this.phase = 'intro';
    this.phaseT = 0;
    this.bot = false;
    this.showPlayUi(true);
    this.hud.setLevel(n);
    this.sel = this.firstPlayable(0);
    // the cursor starts on the best-looking cell next to the HQ, so the ghost shows at once
    this.cursor = this.nearestLegal(this.colony.hand[this.sel], -1);
    this.refresh();
    this.clearBanners();
    this.banner(t('s' + n), S_BANNER, 300, 1700);
    this.banner(t('sectorN', { n }), S_SUB, 240, 1700);
    this.sfx('start', { volume: 0.5 });
  }

  private go(): void {
    this.phase = 'play';
    this.phaseT = 0;
    // desktop, once: the keys along the bottom for the first seconds of play
    const land = isLandscape();
    this.keyHint = showKeyHelp(this, land ? { maxW: 940, x: 520 } : { bottom: 250 });
    const n = this.levelN;
    const def = SECTORS[n - 1];
    const hint = n === 1 ? 'start' : def.fresh ? 'new-' + def.fresh : '';
    if (hint && !this.meta.hints.includes(hint)) {
      this.time.delayedCall(500, () => {
        if (this.phase !== 'play' || this.levelN !== n) return;
        if (hint === 'start') this.toast('h_start', S_TOAST, 5200);
        else this.toastText(t('h_new', { m: t('m_' + def.fresh) }), S_TOAST, 3600);
      });
      this.meta.hints = [...new Set([...this.meta.hints, hint])];
      saveMeta(this.meta);
    }
  }

  // ---------------------------------------------------------------- input

  private playable(slot: number): boolean { const s = this.colony; return !!s && s.hand[slot] !== undefined && s.legalCells(s.hand[slot]).length > 0; }

  private firstPlayable(from: number): number {
    const s = this.colony;
    if (!s) return 0;
    for (let k = 0; k < s.hand.length; k++) { const i = (from + k) % s.hand.length; if (this.playable(i)) return i; }
    return 0;
  }

  pickCard(slot: number): void {
    const s = this.colony;
    if (!s || this.phase !== 'play' || this.isOver || this.codex) return;
    if (s.hand[slot] === undefined) return;
    if (!this.playable(slot)) { this.sfx('deny', { volume: 0.4 }); this.toast(s.hand[slot] === 'rover' ? 't_noRock' : 't_touch'); return; }
    if (slot !== this.sel) this.sfx('pick', { volume: 0.5 });
    this.sel = slot;
    const card = s.hand[slot];
    if (this.cursor < 0 || !s.legal(card, this.cursor)) this.cursor = this.nearestLegal(card, this.cursor);
    this.refresh();
  }

  /** The legal cell nearest to `from` (the HQ when none), for the cursor. */
  private nearestLegal(card: CardId, from: number): number {
    const s = this.colony!;
    const cells = s.legalCells(card);
    if (!cells.length) return from >= 0 ? from : s.hq;
    const o = from >= 0 ? from : s.hq;
    const oc = s.col(o), or = s.row(o);
    let best = cells[0], bd = Infinity;
    for (const i of cells) { const d = Math.abs(s.col(i) - oc) + Math.abs(s.row(i) - or); if (d < bd) { bd = d; best = i; } }
    return best;
  }

  private hover(p: Phaser.Input.Pointer): void {
    if (this.touch || p.wasTouch || this.phase !== 'play' || this.isOver || this.codex) return;
    const i = this.view.pick(p.x, p.y);
    if (i >= 0 && i !== this.cursor) { this.cursor = i; this.refresh(); }
  }

  private tap(p: Phaser.Input.Pointer): void {
    if (this.phase === 'intro' && this.phaseT > 0.3) { this.phaseT = INTRO_TIME; return; }
    if (this.phase !== 'play' || this.isOver || this.codex || this.panel) return;
    const i = this.view.pick(p.x, p.y);
    if (i < 0) return;
    const s = this.colony!, card = s.hand[this.sel];
    if (card === undefined) return;
    const mouse = !p.wasTouch && !this.touch;
    if (s.legal(card, i) && (mouse || i === this.cursor)) { this.cursor = i; this.place(); return; }
    if (i !== this.cursor) this.sfx('move', { volume: 0.25 });
    this.cursor = i;
    this.refresh();
    if (s.legal(card, i)) { if (this.tapHint++ < 3) this.toast('t_again'); }
    else this.why(card, i);
  }

  private keyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (this.codex && !this.codex.closed) { this.codex.key(code); return; }
    if (this.panel && !this.panel.closed) { this.panel.key(code); return; }
    if (this.phase === 'intro' && (code === 'Space' || code === 'Enter')) { this.phaseT = INTRO_TIME; return; }
    if (this.phase !== 'play' || this.isOver) return;
    const s = this.colony!;
    switch (code) {
      case 'ArrowLeft': case 'KeyA': this.moveCursor(-1, 0); break;
      case 'ArrowRight': case 'KeyD': this.moveCursor(1, 0); break;
      case 'ArrowUp': case 'KeyW': this.moveCursor(0, -1); break;
      case 'ArrowDown': case 'KeyS': this.moveCursor(0, 1); break;
      case 'Digit1': case 'Numpad1': this.pickCard(0); break;
      case 'Digit2': case 'Numpad2': this.pickCard(1); break;
      case 'Digit3': case 'Numpad3': this.pickCard(2); break;
      case 'Tab': case 'KeyJ': e.preventDefault?.(); this.pickCard(this.firstPlayable((this.sel + 1) % Math.max(1, s.hand.length))); break;
      case 'Space': case 'Enter': case 'NumpadEnter': this.place(); break;
      case 'KeyQ': this.turnView(-1); break;
      case 'KeyE': this.turnView(1); break;
      case 'KeyC': case 'KeyK': this.openGuide(); break;
    }
  }

  private moveCursor(dx: number, dy: number): void {
    const s = this.colony!;
    if (this.cursor < 0) { this.cursor = this.nearestLegal(s.hand[this.sel], -1); this.refresh(); return; }
    const [dc, dr] = this.view.gridDir(dx, dy);
    const c = s.col(this.cursor) + dc, r = s.row(this.cursor) + dr;
    if (!s.inside(c, r)) return;
    this.cursor = s.idx(c, r);
    this.sfx('move', { volume: 0.2 });
    this.refresh();
  }

  private turnView(d: number): void { this.view.rotate(d); this.sfx('turn', { volume: 0.35 }); }

  /** Says why a card cannot go on a cell. */
  private why(card: CardId, i: number): void {
    const s = this.colony!, k = s.cells[i];
    this.sfx('deny', { volume: 0.35 });
    if (card === 'rover') { this.toast('t_noRock'); return; }
    if (k.warn > 0) this.toast('t_warned');
    else if (!s.buildable(i)) this.toast('t_ground');
    else this.toast('t_touch');
  }

  // ---------------------------------------------------------------- the preview

  /** The hand, the glowing cells, the ghost and its numbers, the rating bar's preview. */
  private refresh(): void {
    const s = this.colony;
    if (!s) return;
    const playable = [0, 1, 2].map((i) => this.playable(i));
    if (this.sel >= s.hand.length) this.sel = this.firstPlayable(0);
    this.hand.set(s.hand, this.phase === 'play' || this.phase === 'intro' ? this.sel : -1, playable);
    const card = s.hand[this.sel] ?? null;
    const cells = card && s.state === 'play' ? s.legalCells(card) : [];
    const ok = card !== null && this.cursor >= 0 && s.legal(card, this.cursor);
    this.view.setPreview(card, this.phase === 'play' || this.phase === 'intro' ? this.cursor : -1, cells, ok);
    this.clearPops();
    this.gain = 0;
    if (ok && card) {
      const p = s.preview(card, this.cursor);
      if (p) {
        this.gain = p.gain;
        if (card !== 'rover') this.pop(this.cursor, (p.own > 0 ? '+' : '') + p.own, S_OWN, 2.6);
        for (const d of p.deltas) this.pop(d.i, (d.d > 0 ? '+' : '−') + Math.abs(d.d), d.d > 0 ? S_PLUS : S_MINUS, 2.0);
      }
    }
    this.refreshFuses();
  }

  private pop(i: number, text: string, style: LabelStyle, y: number): void {
    const g = new GlyphText(this, 0, 0, text, style, 0.5, POP_GLYPHS);
    const c = this.add.container(0, 0, [g]).setDepth(8800).setScrollFactor(0);
    this.pops.push({ obj: c, i, y });
    c.setScale(0.4);
    this.tweens.add({ targets: c, scale: 1, duration: 180, ease: 'Back.easeOut' });
  }

  private clearPops(): void { for (const p of this.pops) p.obj.destroy(); this.pops = []; }

  /** The cards left before each marked cell's strike, over it. */
  private refreshFuses(): void {
    const s = this.colony;
    if (!s) return;
    const want = s.cells.map((k, i) => ({ i, n: k.warn })).filter((x) => x.n > 0);
    const same = want.length === this.fuses.length && want.every((w, k) => this.fuses[k].i === w.i && this.fuses[k].n === w.n);
    if (same) return;
    this.clearFuses();
    for (const w of want) this.fuses.push({ obj: new GlyphText(this, 0, 0, String(w.n), S_FUSE, 0.5, POP_GLYPHS).setDepth(8790).setScrollFactor(0), i: w.i, n: w.n });
  }

  private clearFuses(): void { for (const f of this.fuses) f.obj.destroy(); this.fuses = []; }

  // ---------------------------------------------------------------- building

  place(): void {
    const s = this.colony;
    if (!s || this.phase !== 'play' || this.isOver) return;
    const card = s.hand[this.sel];
    if (card === undefined) return;
    if (this.cursor < 0) { this.cursor = this.nearestLegal(card, -1); this.refresh(); return; }
    if (!s.legal(card, this.cursor)) { this.why(card, this.cursor); return; }
    const before = s.rating;
    const at = this.cursor;
    const slot = this.sel;
    s.play(slot, at);
    const evs = s.events.splice(0);
    this.view.apply(evs);
    this.handle(evs, at, card, s.rating - before);
    if (s.state === 'play') {
      this.sel = this.playable(slot) ? Math.min(slot, s.hand.length - 1) : this.firstPlayable(slot);
      const next = s.hand[this.sel];
      if (next && (this.cursor < 0 || !s.legal(next, this.cursor))) this.cursor = this.nearestLegal(next, at);
    }
    this.refresh();
  }

  private handle(evs: ColonyEvent[], at: number, card: CardId, gain: number): void {
    const s = this.colony!;
    for (const e of evs) {
      switch (e.e) {
        case 'build': {
          this.sfx('build', { volume: 0.6 });
          this.time.delayedCall(140, () => this.sfx('power', { volume: 0.35 }));
          const p = this.view.screen(e.i, 1.6);
          this.flyScore(p.x, p.y, gain, CARD_COLOR[e.mod]);
          break;
        }
        case 'rail': this.sfx('rail', { volume: 0.55 }); this.toast('t_railLink'); break;
        case 'rover': this.sfx('rover', { volume: 0.5 }); this.toast('t_rover'); break;
        case 'rocket': this.sfx('rocket', { volume: 0.55 }); this.time.delayedCall(600, () => { if (this.phase === 'play') this.toast('t_rocket'); }); this.tweens.add({ targets: this.hudp.deck, scale: 1.25, duration: 160, yoyo: true, repeat: 2 }); break;
        case 'draw': {
          this.sfx('draw', { volume: 0.4 });
          const d = this.hudp.deck;
          this.hand.dealt(e.slot, { x: d.left + d.chipWidth / 2, y: d.y });
          break;
        }
        case 'warn': this.sfx('alarm', { volume: 0.45 }); this.toast('t_meteor', S_WARN, 2600); this.view.shake(0.2); flash(this, 0x601010); break;
        case 'strike': this.time.delayedCall(900, () => { if (this.phase === 'play') this.toast('t_strike', S_WARN); }); break;
        case 'clear': this.clearSector(); break;
        case 'lose': this.lose(e.why); break;
      }
    }
    if (card === 'rail' && s.reach !== null && s.state === 'play') this.time.delayedCall(500, () => { if (this.phase === 'play') this.toast('t_railReady', S_TOAST, 2200); });
    if (s.state === 'play' && s.hand.length > 0 && s.deck.length === 0 && s.hand.length === 3) this.toast('t_lastCards', S_WARN);
    void at;
  }

  /** The play's points fly from the module to the rating chip. */
  private flyScore(x: number, y: number, gain: number, color: number): void {
    if (gain === 0) return;
    const g = new GlyphText(this, 0, 0, (gain > 0 ? '+' : '−') + Math.abs(gain), gain > 0 ? S_OWN : S_MINUS, 0.5, POP_GLYPHS);
    const c = this.add.container(x, y, [g]).setDepth(9200).setScrollFactor(0);
    const em = this.add.particles(x, y, 'cc-spark', { speed: { min: 60, max: 220 }, scale: { start: 0.7, end: 0 }, lifespan: 500, tint: [color, 0xffffff], blendMode: Phaser.BlendModes.ADD, emitting: false }).setDepth(9190).setScrollFactor(0);
    em.explode(14);
    this.time.delayedCall(700, () => em.destroy());
    const r = this.hudp.rating;
    this.tweens.add({ targets: c, y: y - 40, duration: 380, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: c, x: r.left + 60, y: r.y, scale: 0.5, alpha: 0.4, delay: 420, duration: 420, ease: 'Cubic.easeIn', onComplete: () => { c.destroy(); this.sfx('tick', { volume: 0.3 }); } });
  }

  private clearSector(): void {
    this.phase = 'clear';
    this.phaseT = 0;
    this.closeKeyHint();
    this.sfx('fanfare', { volume: 0.6, exact: true });
    this.banner(t('targetReached'), S_BIG, 330, 2000);
    const s = this.colony!;
    for (let k = 0; k < 4; k++) this.time.delayedCall(k * 220, () => { const p = this.view.posOf(s.hq); this.view.fx.burst(p.x + (Math.random() - 0.5) * 8, 2.5, p.z + (Math.random() - 0.5) * 8, 30, [0x4ae8ff, 0xffd25a, 0x5aff8a, 0xffffff], 5, 0.16, 5, 5); });
    flash(this, 0xc8f6ff);
    padRumble(200, 0.5);
    this.view.setPreview(null, -1, []);
    this.clearPops();
    for (const b of [this.rotL, this.rotR, this.guideBtn]) b?.setVisible(false);
  }

  private lose(why: 'deck' | 'room'): void {
    this.phase = 'lost';
    this.closeKeyHint();
    this.sfx('lose', { volume: 0.6 });
    this.view.shake(0.6);
    this.view.setPreview(null, -1, []);
    this.clearPops();
    for (const b of [this.rotL, this.rotR, this.guideBtn]) b?.setVisible(false);
    const key = why === 'deck' ? 'loseDeck' : 'loseRoom';
    this.banner(t(key), S_LOSE, 330, 1700);
    this.endGame({ title: t(key), delay: 1700 });
  }

  private finishSector(): void {
    const s = this.colony!, n = this.levelN;
    this.phase = 'summary';
    this.clearBanners();
    this.showPlayUi(false);
    this.hud.setVisible(true);
    const stars = s.stars();
    const score = s.rating * SCORE.perRating + s.left * SCORE.perCardLeft + stars * SCORE.perStar;
    const best = this.meta.best[n - 1];
    const newStars = [0, 1, 2].map((i) => i < stars && i >= best.stars);
    const gained = this.runScore.add(score);
    const replay = this.runScore.replay;
    this.addScore(gained);
    this.runScore.clear();
    const newBest = score > best.score;
    best.stars = Math.max(best.stars, stars);
    best.score = Math.max(best.score, score);
    if (n >= this.meta.unlocked) this.meta.unlocked = Math.min(SECTOR_COUNT + 1, n + 1);
    this.meta.last = Math.min(SECTOR_COUNT, n + 1);
    saveMeta(this.meta);
    const campaign = this.runScore.clearedAll(SECTOR_COUNT);
    this.panel = new ClearScreen(this, this.host, {
      n, stars, newStars, rating: s.rating, left: s.left, score, newBest,
      counted: replay ? gained : undefined,
      note: n === SECTOR_COUNT && !campaign ? t('sumFullRun') : undefined,
    }, () => { this.panel = null; this.startSector(n); }, () => {
      this.panel = null;
      // the campaign is won only when every sector was built in this run; sector 8 alone banks it
      if (n === SECTOR_COUNT) { this.phase = 'end'; this.endGame(campaign ? { win: true, title: t('winAll'), delay: 200 } : { banked: true, title: t('finalDone'), delay: 200 }); return; }
      this.levelN = Math.min(SECTOR_COUNT, n + 1);
      this.openMap();
    });
  }

  // ---------------------------------------------------------------- per frame

  updateGame(_time: number, delta: number): void {
    const dt = (delta / 1000) * this.testSpeed;
    this.perf.frames++;
    this.phaseT += dt;
    const s = this.colony;
    if (this.phase === 'intro' && this.phaseT >= INTRO_TIME) this.go();
    if (this.phase === 'clear' && this.phaseT > 2.4) this.finishSector();
    if (this.rotL?.take()) this.turnView(-1);
    if (this.rotR?.take()) this.turnView(1);
    if (this.guideBtn?.take() && this.phase === 'play') this.openGuide();
    // the autopilot (store art, tests)
    if (this.bot && this.phase === 'play' && s && !this.codex) {
      this.botT -= dt;
      if (this.botT <= 0) {
        this.botT = 0.7;
        const m = bestMove(s);
        if (m) { this.sel = m.slot; this.cursor = m.i; this.place(); }
      }
    }
    this.view.sync(dt);
    if (s && (this.phase === 'play' || this.phase === 'intro' || this.phase === 'clear' || this.phase === 'lost')) this.hudp.update(s, this.gain, this.time.now);
    // the numbers over the board follow the turning camera
    for (const p of this.pops) { const q = this.view.screen(p.i, p.y); p.obj.setPosition(q.x, q.y + Math.sin(this.time.now / 220 + p.i) * 3); }
    for (const f of this.fuses) { const q = this.view.screen(f.i, 0.9); f.obj.setPosition(q.x, q.y); f.obj.setScale(1 + Math.max(0, Math.sin(this.time.now / 130)) * 0.15); }
    if (this.phase === 'play') {
      const st = this.view.stats();
      this.perf.maxCalls = Math.max(this.perf.maxCalls, st.calls);
      this.perf.maxTris = Math.max(this.perf.maxTris, st.triangles);
    }
  }

  // ---------------------------------------------------------------- banners and toasts

  /** A banner's height: `y` is for portrait; landscape keeps the banners in the band above the board. */
  private bannerY(y: number): number { return isLandscape() ? Math.round(y * 0.6) : y; }

  private banner(text: string, style: LabelStyle, y0: number, ms: number): void {
    labelTexture(this, text, style);
    const y = this.bannerY(y0);
    const x = isLandscape() ? 520 : this.scale.width / 2;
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
    // above the hand (portrait) or under the board, left of the hand (landscape)
    const land = isLandscape();
    const x = land ? 520 : this.scale.width / 2, y = land ? this.scale.height - (this.touch ? 128 : 34) : this.scale.height - 310;
    const img = labelAt(this, x, y, text, style).setScrollFactor(0).setDepth(9100);
    fitWidth(img, land ? 900 : 680);
    const sc = img.scale;
    img.setScale(sc * 0.6);
    this.toastImg = img;
    this.tweens.add({ targets: img, scale: sc, duration: 160, ease: 'Back.easeOut' });
    this.tweens.add({ targets: img, alpha: 0, delay: ms, duration: 300, onComplete: () => { if (this.toastImg === img) { this.toastImg = null; this.toastKey = ''; } img.destroy(); } });
  }

  // ---------------------------------------------------------------- test hooks

  private hooks(): void {
    const w = window as unknown as Record<string, unknown>;
    w.__cc = {
      state: () => {
        const s = this.colony;
        return {
          phase: this.phase, sector: this.levelN, score: this.score, unlocked: this.meta.unlocked, sel: this.sel, cursor: this.cursor,
          colony: s ? { rating: s.rating, target: s.target, hand: [...s.hand], deck: s.deck.length, state: s.state, why: s.why, turn: s.turn, left: s.left, reach: s.reach, size: s.size } : null,
          tune: { ...this.tune }, textures: this.textures.getTextureKeys().length, view: this.view.stats(), perf: { ...this.perf },
          panel: this.panel ? this.panel.constructor.name : null, codex: !!this.codex,
        };
      },
      start: (n = 1) => { this.startSector(n); this.phaseT = INTRO_TIME; },
      auto: (on = true) => { this.bot = on; this.botT = 0; },
      /** Plays the autopilot's best move now (or n of them). */
      step: (n = 1) => { for (let k = 0; k < n && this.colony?.state === 'play' && this.phase === 'play'; k++) { const m = bestMove(this.colony); if (!m) break; this.sel = m.slot; this.cursor = m.i; this.place(); } },
      cell: (i: number) => this.view.screen(i, 0),
      speed: (k: number) => { this.testSpeed = k; },
      meta: (m: Partial<Meta>) => { Object.assign(this.meta, m); saveMeta(this.meta); },
      key: (code: string) => this.keyDown({ code } as KeyboardEvent),
      open: (which: string) => this.openForShot(which),
      stage: (n = 7, moves = 12) => this.stageShot(n, moves),
      play: this,
    };
  }

  private openForShot(which: string): void {
    switch (which) {
      case 'map': this.openMap(); break;
      case 'guide': this.openGuide(); break;
      case 'clear':
        this.closePanel();
        this.phase = 'summary'; this.showPlayUi(false);
        this.panel = new ClearScreen(this, this.host, { n: this.levelN, stars: 2, newStars: [false, true, false], rating: 52, left: 3, score: 695, newBest: true }, () => { this.panel = null; }, () => { this.panel = null; });
        break;
      case 'pause': this.pauseGame(); break;
    }
  }

  /** The store art's stage: a sector a dozen moves in, the cursor over a good spot. */
  private stageShot(n: number, moves: number): void {
    this.startSector(n);
    this.phaseT = INTRO_TIME;
    this.go();
    this.clearBanners();
    const s = this.colony!;
    for (let k = 0; k < moves && s.state === 'play'; k++) {
      const m = bestMove(s);
      if (!m) break;
      const before = s.rating;
      s.play(m.slot, m.i);
      const evs = s.events.splice(0);
      if (s.state !== 'play') break;
      void before;
      void evs;
    }
    this.view.build(s);
    const m = bestMove(s);
    if (m) { this.sel = m.slot; this.cursor = m.i; }
    this.refresh();
  }
}
