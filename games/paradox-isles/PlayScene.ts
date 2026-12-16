// Paradox Isles: the play scene. One scene holds the whole session: the island map (pick an
// island), the islands themselves (walk, cranks, pillars, plates, keys, the island turn, ladders,
// totems, rafts, sun and moon stones, moon gates), the clear card and the chapter-complete panel.
// The score is the campaign total (every island at its best, saved, reported to the platform as
// it changes); clearing the last island of all ends the session on the win screen. The rules live
// in model.ts; this file animates them and handles input.
import Phaser from 'phaser';
import {
  ArcadeScene, CHARACTER_FRAME, HUD_GAP, HUD_MARGIN, HUD_ROW2_Y, HUD_ROW_Y, HudChip, TouchFace, burst, duckMusic, flash, hudChip, hudRightEdge,
  inputMode, isLandscape, restoreMusic, sdk, shake, showKeyHelp, t, txt, type TouchIcon,
} from '@core';
import { LEVELS } from './levels';
import {
  DIRS, GeoCache, HH, HW, KEY_COLORS, allGems, apply, colorBit, dirBetween, doorBetween, initialState, ladderBetween, neighbourInDir, operate, pathTo,
  plateOn, project, replay, solve, step, tapMech,
  type Action, type Geometry, type Level, type Outcome, type Refusal, type State,
} from './model';
import { GEM_TEX, IslandView, KEY_TEX, type Rect } from './island';
import { Sky } from './sky';
import { ACCENTS } from './art';
import { campaignTotal, levelPoints, levelStars, loadProgress, recordClear, saveProgress, unlocked, type Progress } from './progress';
import { MapUI } from './mapui';
import { clearPanel } from './clear';
import { chapterJingle, chapterPanel, confetti, type ChapterPanel } from './chapter';

type Mode = 'map' | 'level' | 'clear' | 'chapter';

interface Snapshot { state: State; moves: number }

const STEP_MS = 210;
const LAST = LEVELS.length - 1;
/** The last island of its chapter: clearing it opens the chapter-complete panel (the last of all: the win). */
export const chapterEnd = (i: number): boolean => i === LAST || LEVELS[i + 1].chapter !== LEVELS[i].chapter;
/** The first island of a chapter. */
const chapterStart = (ch: number): number => LEVELS.findIndex((l) => l.chapter === ch);
/** The island the map points at after the final result (kept across restarts of the scene). */
let resumePick: number | null = null;

export class PlayScene extends ArcadeScene {
  mode: Mode = 'map';
  progress!: Progress;
  sky!: Sky;
  /** The total last sent to the platform (GHA_SCORE, `scoring.submit: 'progress'`). */
  private reported = -1;
  map?: MapUI;
  /** The island the map points at. */
  pick = 0;

  // the open island
  level?: Level;
  geoCache?: GeoCache;
  state?: State;
  geo?: Geometry;
  island?: IslandView;
  moves = 0;
  history: Snapshot[] = [];
  hinted = false;
  busy = false;
  queue: number[] = [];
  pendingDir = -1;
  selected = -1;
  manualSelect = false;
  grabbed = -1;
  private gen = 0;
  private drag: { m: number; x0: number; y0: number; v0: number; moved: boolean; want: number } | null = null;
  private tapStart: { x: number; y: number } | null = null;
  private carried?: Phaser.GameObjects.Image;
  private sparkT = 0;
  private hintObjs: Phaser.GameObjects.GameObject[] = [];
  private tip?: Phaser.GameObjects.Container;
  private toastObj?: Phaser.GameObjects.Container;
  private clearUi?: Phaser.GameObjects.Container;
  private clearTimer?: Phaser.Time.TimerEvent;
  private lastClear?: { next: () => void; replay: () => void; map: () => void };
  /** The chapter-complete panel while it is open. */
  private chapterUi?: { panel: ChapterPanel; veil: Phaser.GameObjects.Rectangle };

  // UI
  private buttons: { face: TouchFace; icon: TouchIcon; act: () => void }[] = [];
  private gemsChip!: HudChip;
  private movesChip!: HudChip;
  private starsChip!: HudChip;
  private land = true;
  /** The last input was a key (or the pad): show the selected handle. */
  private keyUsed = false;

  createGame(): void {
    this.land = isLandscape();
    this.mode = 'map';
    this.progress = loadProgress(LEVELS.length, (i) => LEVELS[i].gems.length);
    // the score is the campaign total: it opens at what the saved islands are worth
    this.setScore(campaignTotal(this.progress));
    this.reported = -1;
    this.level = undefined; this.geoCache = undefined; this.state = undefined; this.geo = undefined; this.island = undefined;
    this.moves = 0; this.history = []; this.hinted = false; this.busy = false; this.queue = []; this.pendingDir = -1;
    this.selected = -1; this.manualSelect = false; this.grabbed = -1; this.gen = 0; this.drag = null; this.tapStart = null;
    this.carried = undefined; this.sparkT = 0; this.keyUsed = false; this.hintObjs = []; this.tip = undefined; this.toastObj = undefined;
    this.clearUi = undefined; this.clearTimer = undefined; this.lastClear = undefined; this.map = undefined; this.buttons = [];
    this.chapterUi = undefined;
    this.pick = resumePick !== null && unlocked(this.progress, resumePick) ? resumePick : this.firstOpen();
    resumePick = null;
    this.sky = new Sky(this, LEVELS[this.pick].chapter, { front: false });

    const W = this.scale.width;
    this.gemsChip = hudChip(this, 0, HUD_ROW_Y, { icon: GEM_TEX[0], iconSize: 30, text: '0/0', align: 'right' });
    this.movesChip = hudChip(this, 0, HUD_ROW_Y, { label: t('movesLbl'), text: '0/0', align: 'right' });
    this.starsChip = hudChip(this, hudRightEdge(this), HUD_ROW_Y, { icon: 'pi-star', iconSize: 30, text: '0', align: 'right' });
    if (!this.land) {
      this.gemsChip.setAnchor(HUD_MARGIN, HUD_ROW2_Y, 'left');
      this.movesChip.setAnchor(W - HUD_MARGIN, HUD_ROW2_Y, 'right');
    }

    // round buttons: map, restart, hint, undo (icons from the house set)
    const defs: [TouchIcon, () => void][] = [['map', () => this.toMap()], ['restart', () => this.restart()], ['hint', () => this.hint()], ['undo', () => this.undo()]];
    defs.forEach(([icon, act], i) => {
      const { x, y } = this.buttonPos(i);
      this.buttons.push({ face: new TouchFace(this, x, y, { icon, radius: 46, depth: 9100 }), icon, act });
    });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onMove(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.onUp(p));
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => this.onKey(e));
    this.showMap();
  }

  private buttonPos(i: number): { x: number; y: number } {
    const { width: W, height: H } = this.scale;
    // landscape: a column at the right edge, undo lowest; portrait: a row along the bottom, undo right
    if (this.land) return { x: W - 70, y: H - 70 - (3 - i) * 104 };
    return { x: W / 2 + (i - 1.5) * 150, y: H - 86 };
  }

  private firstOpen(): number {
    for (let i = 0; i < LEVELS.length; i++) if (this.progress.stars[i] === 0) return i;
    return 0;
  }

  // ---------- map ----------

  showMap(): void {
    this.gen++;
    this.closeLevel();
    this.map?.destroy(); this.map = undefined;
    this.mode = 'map';
    this.hud.setCenter(' ');
    this.setLevelUi(false);
    this.sky.setChapter(LEVELS[this.pick].chapter);
    this.map = new MapUI(this, this.progress, this.pick, {
      play: (i) => this.openLevel(i),
      select: (i) => { this.pick = i; this.sky.setChapter(LEVELS[i].chapter); },
    });
    const total = this.progress.stars.reduce((a, b) => a + b, 0);
    this.starsChip.setText(`${total}/${LEVELS.length * 3}`).setVisible(true);
  }

  private setLevelUi(on: boolean): void {
    this.gemsChip.setVisible(on);
    this.movesChip.setVisible(on);
    this.starsChip.setVisible(!on);
    for (const b of this.buttons) b.face.setVisible(on);
  }

  // ---------- islands ----------

  openLevel(i: number, quick = false): void {
    if (!unlocked(this.progress, i)) return;
    this.gen++;
    this.map?.destroy(); this.map = undefined;
    this.closeLevel();
    this.pick = i;
    this.mode = 'level';
    const level = LEVELS[i];
    this.level = level;
    this.geoCache = new GeoCache(level);
    this.state = initialState(level);
    this.geo = this.geoCache.of(this.state);
    this.moves = 0; this.history = []; this.hinted = false; this.queue = []; this.pendingDir = -1; this.grabbed = -1; this.manualSelect = false;
    this.sky.setChapter(level.chapter);
    this.hud.setCenter('');
    this.hud.setLevel(i + 1);
    this.setLevelUi(true);
    this.gemsChip.setIcon(GEM_TEX[level.chapter], undefined, 30);
    this.gemsChip.setVisible(level.gems.length > 0);
    this.updateChips();

    const island = new IslandView(this, level);
    this.island = island;
    island.root.setDepth(0);
    island.fit(this.frameBox(level, island), this.area());
    island.snap(this.state.mech, this.state.opened, this.state.hero, [], []);
    island.refresh(this.geo);
    island.idle(2);
    this.selectNearest();

    const g = this.gen;
    this.busy = true;
    this.sfx('rise');
    island.setHeroLift(600);
    island.rise(quick ? 550 : 1150).then(() => {
      if (g !== this.gen) return;
      island.setPose('fall', 2);
      this.tweens.addCounter({
        from: 600, to: 0, duration: 420, ease: 'Quad.easeIn',
        onUpdate: (tw) => island.setHeroLift(tw.getValue() ?? 0),
        onComplete: () => {
          if (g !== this.gen) return;
          island.idle(2);
          this.sfx('land');
          const top = island.toScene(island.topOf(level.start).x, island.topOf(level.start).y);
          burst(this, top.x, top.y, [0xffffff, ACCENTS[level.chapter]], 10, 120);
          this.busy = false;
          if (level.tip && !quick) this.showTip(t(level.tip));
          if (i === 0 || level.mechs.length) showKeyHelp(this, this.land ? { bottom: 20, maxW: this.scale.width - 260 } : { bottom: 200 });
        },
      });
    });
  }

  /** The island's frame: every block in every mechanism's positions (the view stays put). */
  private frameBox(level: Level, island: IslandView): Rect {
    const base = level.mechs.map((m) => m.start);
    let box = island.bounds(base, 0);
    const merge = (r: Rect) => {
      const x0 = Math.min(box.x, r.x), y0 = Math.min(box.y, r.y);
      box = { x: x0, y: y0, w: Math.max(box.x + box.w, r.x + r.w) - x0, h: Math.max(box.y + box.h, r.y + r.h) - y0 };
    };
    level.mechs.forEach((m, i) => {
      if (m.kind === 'rotor' && m.world) return;
      const vals = m.kind === 'rotor' ? Array.from({ length: m.steps }, (_, k) => k)
        : m.kind === 'totem' ? m.cells.map((_, k) => k)
        : m.kind === 'track' ? m.stops.map((_, k) => k)
        : m.kind === 'phase' ? [0, 1] : [m.min, m.max];
      for (const v of vals) { const mm = base.slice(); mm[i] = v; merge(island.bounds(mm, 0)); }
    });
    // the island turn: frame the whole turn (a square around its pivot)
    const w = level.mechs.findIndex((m) => m.kind === 'rotor' && m.world);
    if (w >= 0) for (let k = 0; k < 4; k++) { const mm = base.slice(); mm[w] = k; merge(island.bounds(mm, 0)); }
    return box;
  }

  private area(): Rect {
    const { width: W, height: H } = this.scale;
    if (this.land) return { x: 36, y: 104, w: W - 36 - 160, h: H - 104 - 76 };
    return { x: 24, y: 160, w: W - 48, h: H - 160 - 236 };
  }

  private closeLevel(): void {
    this.closeChapter();
    this.clearHint();
    this.clearTimer?.remove(); this.clearTimer = undefined;
    this.clearUi?.destroy(); this.clearUi = undefined; this.lastClear = undefined;
    this.tip?.destroy(); this.tip = undefined;
    this.carried?.destroy(); this.carried = undefined;
    this.island?.destroy(); this.island = undefined;
    this.level = undefined; this.state = undefined; this.geo = undefined; this.geoCache = undefined;
    this.busy = false; this.queue = []; this.drag = null; this.grabbed = -1;
  }

  toMap(): void {
    if (this.mode === 'map' || this.isOver) return;
    this.sfx('ui-click');
    this.showMap();
  }

  restart(): void {
    if (this.mode !== 'level' || !this.level) return;
    if (this.busy && this.state?.won) return;
    this.sfx('restart');
    const hinted = this.hinted;
    this.openLevel(this.level.index, true);
    this.hinted = hinted;
  }

  undo(): void {
    if (this.mode !== 'level' || this.busy || !this.history.length || !this.level || !this.island) return;
    const prev = this.history.pop()!;
    this.queue = []; this.grabbed = -1;
    this.sfx('undo');
    this.applySnapshot(prev, 220);
  }

  private applySnapshot(s: Snapshot, ms: number): void {
    const level = this.level!, island = this.island!;
    const from = island.heroBlock;
    this.state = s.state; this.moves = s.moves;
    this.geo = this.geoCache!.of(this.state);
    const gone = [...level.gems.filter((_, i) => s.state.gems & (1 << i)), ...level.blocks.filter((b) => b.item?.kind === 'key' && s.state.taken & colorBit(b.item.color)).map((b) => b.id)];
    const plates = level.plates.map((_, i) => (plateOn(level, s.state, i) ? i : -1)).filter((i) => i >= 0);
    const g = this.gen;
    this.busy = true;
    island.hideSeams();
    island.setOpened(s.state.opened);
    island.animate(s.state.mech, ms).then(() => {
      if (g !== this.gen) return;
      island.snap(s.state.mech, s.state.opened, s.state.hero, gone, plates);
      island.refresh(this.geo);
      island.idle();
      if (from !== s.state.hero) {
        const p = island.toScene(island.topOf(s.state.hero).x, island.topOf(s.state.hero).y);
        burst(this, p.x, p.y - 30, [0xffffff, 0xc9b8ff], 8, 90);
      }
      this.syncCarried();
      this.updateChips();
      this.selectNearest();
      this.busy = false;
    });
  }

  // ---------- actions ----------

  /** Walks one step onto a joined top. Returns false when it was refused. */
  private async doStep(to: number): Promise<boolean> {
    const level = this.level!, island = this.island!, cache = this.geoCache!;
    const before = this.state!;
    const geoBefore = this.geo!;
    const r = step(level, cache, before, to);
    if (typeof r === 'string') { this.refuse(r); return false; }
    const g = this.gen;
    this.busy = true;
    this.history.push({ state: before, moves: this.moves });
    this.moves++;
    this.updateChips();
    const dir = dirBetween(geoBefore, before.hero, to);
    const ladder = ladderBetween(geoBefore, before.hero, to);
    const door = ladder ? undefined : doorBetween(geoBefore, before.hero, to);
    const visual = ladder ? ladder.visual : geoBefore.joins.some((j) => j.visual && ((j.a === before.hero && j.b === to) || (j.b === before.hero && j.a === to)));
    if (ladder) {
      this.sfx('climb', { volume: 0.6 });
      this.time.delayedCall(STEP_MS * 1.2, () => { if (g === this.gen) this.sfx('climb', { volume: 0.5 }); });
    } else if (door) {
      this.sfx('gate', { volume: 0.7 });
      const a = island.toScene(island.topOf(before.hero).x, island.topOf(before.hero).y);
      burst(this, a.x, a.y - 40, [0xffffff, ACCENTS[level.chapter]], 12, 120);
      this.time.delayedCall(STEP_MS * 1.4, () => {
        if (g !== this.gen || !this.island) return;
        const b = this.island.toScene(this.island.topOf(to).x, this.island.topOf(to).y);
        burst(this, b.x, b.y - 40, [0xffffff, ACCENTS[level.chapter]], 16, 160);
      });
    } else this.sfx(`step${level.chapter}`, { volume: 0.55 });
    if (visual && !door) this.sfx('seam', { volume: 0.5 });
    // a totem copying the step walks beside the hero
    const ms = ladder ? STEP_MS * (1.6 + ladder.len * 0.7) : door ? STEP_MS * 2.8 : visual ? STEP_MS + 60 : STEP_MS;
    const walks = [island.walk(before.hero, to, dir, visual, ms, this.moves, ladder, door)];
    const totems = r.events.filter((e) => e.e === 'totem');
    if (totems.length) {
      const mech = island.mech.map(Math.round);
      for (const e of totems) if (e.e === 'totem') mech[e.m] = e.to;
      island.hideSeams();
      this.sfx('totem', { volume: 0.55 });
      walks.push(island.animate(mech, STEP_MS, 'Sine.easeInOut'));
    }
    await Promise.all(walks);
    if (g !== this.gen) return false;
    for (const e of totems) {
      if (e.e !== 'totem') continue;
      const head = level.mechs[e.m].blocks[level.mechs[e.m].blocks.length - 1];
      const p = island.toScene(island.topOf(head).x, island.topOf(head).y + 2 * 64 + HH);
      burst(this, p.x, p.y, [0xd9c7b0, 0xffffff], 6, 70);
    }
    island.idle(dir);
    await this.arrive(r);
    if (g !== this.gen) return false;
    // the goal keeps the scene busy until the clear panel is up
    if (this.mode === 'level') this.busy = false;
    return true;
  }

  /** Applies what happened on arrival: pickups, plates, locks, the goal. */
  private async arrive(r: Outcome): Promise<void> {
    const level = this.level!, island = this.island!;
    const g = this.gen;
    const before = this.state!;
    this.state = r.state;
    const heroTop = () => island.toScene(island.topOf(this.state!.hero).x, island.topOf(this.state!.hero).y);
    for (const ev of r.events) {
      if (ev.e === 'gem') {
        island.take(ev.block);
        const p = heroTop();
        burst(this, p.x, p.y - 40, [0xffffff, 0x7dff9a, 0xfff07a, 0x7fd8ff], 18, 220);
        this.sfx('gem');
        this.tweens.add({ targets: this.gemsChip, scale: { from: 1.3, to: 1 }, duration: 300, ease: 'Back.easeOut' });
      } else if (ev.e === 'key') {
        island.take(ev.block);
        this.sfx('key');
        this.toast(t('keyGot'));
      } else if (ev.e === 'plate') {
        island.setPlate(ev.plate, ev.on);
        const look = level.plates[ev.plate].look;
        if (look === 'bell') this.sfx('bell');
        else if (look === 'sail') this.sfx('sail', { volume: 0.7 });
        else this.sfx(ev.on ? 'plateOn' : 'plateOff');
      } else if (ev.e === 'unlock') {
        this.unlockFx(ev.color);
      }
    }
    this.syncCarried();
    this.updateChips();
    if (r.moved || r.state.opened !== before.opened) {
      island.setOpened(r.state.opened);
      if (r.state.mech.some((v, i) => v !== Math.round(island.mech[i]))) {
        // a raft sailing its whole rail takes longer; the sun and moon stones fade over
        let ms = 520;
        level.mechs.forEach((m, i) => {
          const d = Math.abs(r.state.mech[i] - Math.round(island.mech[i]));
          if (!d) return;
          if (m.kind === 'track') ms = Math.max(ms, 260 + d * 300);
          if (m.kind === 'phase') { this.phaseFx(); ms = Math.max(ms, 640); }
        });
        this.sfx('rumble', { volume: 0.6 });
        island.hideSeams();
        await island.animate(r.state.mech, ms, 'Sine.easeInOut');
        if (g !== this.gen) return;
      }
      this.afterGeometry();
    }
    this.selectNearest();
    if (r.events.some((e) => e.e === 'goal')) this.cleared();
  }

  /** One click of a mechanism (a crank turn, a pillar notch). */
  private async doMech(m: number, d: 1 | -1): Promise<boolean> {
    if (this.busy || this.mode !== 'level' || !this.level) return false;
    const level = this.level, island = this.island!;
    const before = this.state!;
    const r = operate(level, this.geoCache!, before, m, d);
    if (typeof r === 'string') { this.refuse(r, m); return false; }
    const g = this.gen;
    this.busy = true;
    this.queue = [];
    this.clearHint();
    this.history.push({ state: before, moves: this.moves });
    this.moves++;
    this.updateChips();
    const def = level.mechs[m];
    const knob = island.knobs.get(m)?.getData('face') as Phaser.GameObjects.Image | undefined;
    if (def.kind === 'rotor') {
      this.sfx(def.world ? 'turn' : 'crank');
      this.sfx('rumble', { volume: 0.7 });
      if (knob) this.tweens.add({ targets: knob, angle: knob.angle + 360 * def.dir, duration: 620, ease: 'Sine.easeInOut' });
      if (def.world) shake(this, 0.004, 500);
    } else if (def.kind === 'track') {
      this.sfx('crank');
      this.sfx('rumble', { volume: 0.6 });
      if (knob) this.tweens.add({ targets: knob, angle: knob.angle + 180, duration: 520, ease: 'Sine.easeInOut' });
    } else if (def.kind === 'phase') {
      this.phaseFx();
      if (knob) this.tweens.add({ targets: knob, angle: knob.angle + 180, duration: 600, ease: 'Back.easeInOut' });
    } else {
      this.sfx('slide', { volume: 0.7 });
      if (knob) this.tweens.add({ targets: knob, scale: { from: knob.scale * 0.85, to: knob.scale }, duration: 200, ease: 'Back.easeOut' });
    }
    island.hideSeams();
    const dist = def.kind === 'track' ? (def.loop ? 1 : Math.abs(r.state.mech[m] - before.mech[m])) : 1;
    const ms = def.kind === 'rotor' ? (def.world ? 900 : 640) : def.kind === 'track' ? 260 + 300 * dist : def.kind === 'phase' ? 640 : 230;
    await island.animate(r.state.mech, ms, def.kind === 'slider' ? 'Sine.easeOut' : def.kind === 'phase' ? 'Sine.easeInOut' : 'Cubic.easeInOut');
    if (g !== this.gen) return false;
    this.state = r.state;
    if (def.kind === 'rotor' || def.kind === 'track') { this.sfx('thud', { volume: 0.6 }); shake(this, 0.002, 140); }
    for (const ev of r.events) if (ev.e === 'unlock') this.unlockFx(ev.color);
    island.setOpened(r.state.opened);
    this.syncCarried();
    this.afterGeometry();
    this.busy = false;
    return true;
  }

  /** The sun and moon stones swap: a chime and a soft flash in the chapter's light. */
  private phaseFx(): void {
    this.sfx('phase', { volume: 0.8 });
    const { width: W, height: H } = this.scale;
    const glow = this.add.rectangle(W / 2, H / 2, W, H, ACCENTS[this.level?.chapter ?? 0], 0.22).setDepth(450).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: glow, alpha: 0, duration: 700, ease: 'Quad.easeOut', onComplete: () => glow.destroy() });
  }

  /** The geometry changed: new joins chime and sparkle, a walk in progress is checked. */
  private afterGeometry(): void {
    const island = this.island!;
    const old = island.liveJoins.map((j) => `${j.a}-${j.b}`);
    this.geo = this.geoCache!.of(this.state!);
    island.refresh(this.geo);
    const fresh = island.liveJoins.filter((j) => !old.includes(`${j.a}-${j.b}`));
    if (fresh.length) {
      this.sfx('chime');
      for (const j of fresh) {
        const m = island.seamPoint(j.a, j.b);
        const p = island.toScene(m.x, m.y);
        burst(this, p.x, p.y, [0xffffff, ACCENTS[this.level!.chapter]], 16, 160);
      }
    }
    // a queued path that no longer holds stops here
    let cur = this.state!.hero;
    for (let k = 0; k < this.queue.length; k++) {
      if (!this.geo.adj.get(cur)?.includes(this.queue[k])) { this.queue = this.queue.slice(0, k); break; }
      cur = this.queue[k];
    }
  }

  private refuse(r: Refusal, m = -1): void {
    this.queue = [];
    this.sfx('nope', { volume: 0.6 });
    if (r === 'carried') this.toast(t('stepOff'));
    else if (r === 'blocked') this.toast(t('blocked'));
    if (m >= 0) {
      const knob = this.island?.knobs.get(m);
      if (knob) this.tweens.add({ targets: knob, x: knob.x + 6 / this.island!.scale, duration: 50, yoyo: true, repeat: 3 });
    } else if (this.island?.hero) {
      const h = this.island.hero;
      this.tweens.add({ targets: h, angle: { from: -8, to: 8 }, duration: 60, yoyo: true, repeat: 2, onComplete: () => h.setAngle(0) });
    }
  }

  private unlockFx(color: (typeof KEY_COLORS)[number]): void {
    const level = this.level!, island = this.island!;
    this.sfx('unlock');
    this.toast(t('unlocked'));
    for (const b of level.blocks) {
      if (b.lock !== color) continue;
      const img = island.blockImg.get(b.id);
      if (!img) continue;
      const p = island.toScene(img.x, img.y + HH);
      const ghost = this.add.image(p.x, p.y - HH * island.scale, 'iso', b.tile).setOrigin(0.5, HH / 128).setScale(island.scale).setDepth(400);
      this.tweens.add({ targets: ghost, scale: island.scale * 1.35, alpha: 0, y: ghost.y - 40, duration: 520, ease: 'Quad.easeOut', onComplete: () => ghost.destroy() });
      burst(this, p.x, p.y, [0xffffff, 0xfff1a0, 0xa8e8ff], 20, 240);
    }
    flash(this, 0xffffff);
  }

  /** The key the hero carries floats over his head. */
  private syncCarried(): void {
    const s = this.state, island = this.island;
    if (!s || !island) return;
    const held = s.taken & ~s.opened;
    const color = KEY_COLORS.find((c) => held & colorBit(c));
    if (!color) { this.carried?.destroy(); this.carried = undefined; return; }
    if (!this.carried) {
      this.carried = this.add.image(0, 0, KEY_TEX[color]).setScale(0.42).setOrigin(0.5);
      island.root.add(this.carried);
    } else this.carried.setTexture(KEY_TEX[color]);
  }

  // ---------- clear ----------

  private cleared(): void {
    const level = this.level!, island = this.island!, s = this.state!;
    const g = this.gen;
    this.mode = 'clear';
    this.busy = true;
    this.lastClear = undefined;
    this.queue = [];
    this.clearHint();
    const gems = level.gems.filter((_, i) => s.gems & (1 << i)).length;
    const pts = levelPoints(level.index, gems, this.moves, level.par, this.hinted);
    const stars = levelStars(gems === level.gems.length, this.moves, level.par, this.hinted);
    const firstClear = this.progress.stars[level.index] === 0;
    const gain = recordClear(this.progress, level.index, pts.total, stars);
    saveProgress(this.progress);
    if (gain > 0) this.setScore(campaignTotal(this.progress));

    // the hero cheers on the glowing pad
    this.sfx('clear', { exact: true });
    const top = island.toScene(island.topOf(s.hero).x, island.topOf(s.hero).y);
    const glow = this.add.image(top.x, top.y, 'pi-glow').setTint(ACCENTS[level.chapter]).setBlendMode(Phaser.BlendModes.ADD).setDepth(450).setScale(0.5).setAlpha(0.9);
    this.tweens.add({ targets: glow, scale: 4, alpha: 0, duration: 900, ease: 'Quad.easeOut', onComplete: () => glow.destroy() });
    burst(this, top.x, top.y - 50, [0xffffff, 0xffe07a, 0x9ff6ff, 0xff9ad1, 0x9dff9a], 40, 320);
    let n = 0;
    island.setPose('cheer1');
    const cheer = this.time.addEvent({
      delay: 260, repeat: 6, callback: () => {
        if (g !== this.gen) return;
        n++;
        island.setPose(n % 2 ? 'cheer2' : 'cheer1');
        island.setHeroLift(n % 2 ? 14 : 0);
      },
    });
    this.time.delayedCall(1900, () => {
      cheer.remove();
      if (g !== this.gen) return;
      island.setHeroLift(0);
      this.showClear(pts, stars, gain, firstClear);
    });
  }

  private showClear(pts: ReturnType<typeof levelPoints>, stars: number, gain: number, _first: boolean): void {
    const level = this.level!;
    const { width: W, height: H } = this.scale;
    const last = level.index === LAST;
    const ends = chapterEnd(level.index);
    const cx = W / 2, cy = this.land ? H / 2 + 20 : H / 2 - 40;
    const c = this.add.container(cx, cy).setDepth(9200);
    this.clearUi = c;
    // a soft veil over the island, the panel on top
    const veil = this.add.rectangle(W / 2, H / 2, W, H, 0x0b1a33, 0.3).setDepth(9150).setAlpha(0);
    this.tweens.add({ targets: veil, alpha: 1, duration: 300 });
    c.once('destroy', () => veil.destroy());
    for (const b of this.buttons) b.face.setVisible(false);
    const next = () => { if (last) this.finishChapter(); else if (ends) this.showChapter(level.chapter); else this.openLevel(level.index + 1); };
    const replayLv = () => this.openLevel(level.index, true);
    const map = () => this.showMap();
    this.lastClear = { next, replay: replayLv, map };
    // the themed card (clear.ts): everything on it was painted under the intro
    const panel = clearPanel(this, 0, 0, {
      level, stars, pts, moves: this.moves, hinted: this.hinted, gain, last, ends,
      sfx: (k, cfg) => this.sfx(k, cfg), next, replay: replayLv, map,
    });
    c.add(panel);
    // a chapter's last island goes on by itself after a moment (the card's one button does it at
    // once): to the chapter-complete panel, or after the last island of all to the win screen
    if (ends) this.clearTimer = this.time.delayedCall(4200, next);
    c.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 360, ease: 'Back.easeOut' });
    this.busy = false;
  }

  /**
   * The last island of all is cleared: the session ends on the core result screen with the
   * campaign total, the game's win.
   */
  private finishChapter(): void {
    if (this.isOver || !this.level || this.level.index !== LAST) return;
    this.clearTimer?.remove();
    resumePick = LAST;
    this.sfx('bank', { exact: true });
    this.endGame({ win: true, title: t('winTitle'), delay: 300 });
  }

  /**
   * A chapter's last island (chapters 1-7) is cleared: the chapter-complete panel replaces the
   * clear card, with confetti and a bright fanfare. REPLAY plays the chapter again from its first
   * island, CONTINUE opens the next chapter's first. The session goes on: the campaign total
   * already reached the platform (GHA_SCORE on every change, `scoring.submit: 'progress'`).
   */
  showChapter(ch: number): void {
    if (this.mode !== 'clear' || this.chapterUi || ch >= LEVELS[LAST].chapter) return;
    this.clearTimer?.remove(); this.clearTimer = undefined;
    const old = this.clearUi;
    this.clearUi = undefined;
    this.lastClear = undefined;
    if (old) this.tweens.add({ targets: old, scale: 0.7, alpha: 0, duration: 220, ease: 'Quad.easeIn', onComplete: () => old.destroy() });
    this.mode = 'chapter';
    this.busy = false;
    const { width: W, height: H } = this.scale;
    const veil = this.add.rectangle(W / 2, H / 2, W, H, 0x0b1a33, 0.36).setDepth(9150).setAlpha(0);
    this.tweens.add({ targets: veil, alpha: 1, duration: 300 });
    for (const b of this.buttons) b.face.setVisible(false);
    const panel = chapterPanel(this, W / 2, this.land ? H / 2 + 24 : H / 2 - 20, {
      chapter: ch, progress: this.progress, total: campaignTotal(this.progress),
      sfx: (k, cfg) => this.sfx(k, cfg),
      replay: () => this.leaveChapter(chapterStart(ch)),
      next: () => this.leaveChapter(chapterStart(ch + 1)),
    });
    panel.root.setDepth(9200).setScale(0.5).setAlpha(0);
    this.tweens.add({ targets: panel.root, scale: 1, alpha: 1, duration: 420, delay: 120, ease: 'Back.easeOut' });
    this.chapterUi = { panel, veil };
    // the celebration: confetti in the chapter's colours, a fanfare over the lowered music
    confetti(this, ch, 9300);
    duckMusic();
    chapterJingle(this, (k, cfg) => this.sfx(k, cfg));
    this.time.delayedCall(2600, () => { if (this.chapterUi?.panel === panel) restoreMusic(); });
    const g = this.gen;
    this.time.delayedCall(300, () => { if (g === this.gen) burst(this, W / 2, this.land ? 170 : 300, [0xffffff, 0xffd25a, 0xff8fb8, 0x7fd8ff], 36, 360); });
  }

  /** Leaves the chapter panel for an island (REPLAY / CONTINUE). */
  private leaveChapter(i: number): void {
    if (this.mode !== 'chapter') return;
    restoreMusic();
    this.openLevel(Phaser.Math.Clamp(i, 0, LAST));
  }

  private closeChapter(): void {
    if (!this.chapterUi) return;
    this.chapterUi.panel.root.destroy();
    this.chapterUi.veil.destroy();
    this.chapterUi = undefined;
  }

  private langKey(): 'en' | 'tr' {
    return t('next') === 'SONRAKİ' ? 'tr' : 'en';
  }

  // ---------- hint ----------

  hint(): void {
    if (this.mode !== 'level' || this.busy || !this.level || !this.state || !this.island) return;
    this.clearHint();
    const level = this.level, s = this.state;
    const need = allGems(level) & ~s.gems;
    const sol = solve(level, s, need, 120000, this.geoCache) ?? solve(level, s, 0, 120000, this.geoCache);
    if (!sol || !sol.actions.length) { this.toast(t('hintNone')); this.sfx('nope'); return; }
    this.hinted = true;
    this.sfx('hint');
    const first = sol.actions[0];
    const island = this.island;
    if (first.t === 'mech') {
      island.setKnobGlow(first.m, 1);
      const k = island.knobs.get(first.m);
      if (k) {
        const ring = k.getData('ring') as Phaser.GameObjects.Image;
        this.tweens.add({ targets: ring, alpha: { from: 1, to: 0.3 }, duration: 380, yoyo: true, repeat: 5 });
        this.hintObjs.push(ring);
        const def = level.mechs[first.m];
        if (def.kind === 'slider') {
          const p = project(def.axis);
          const arrow = txt(this, 0, 0, first.d > 0 ? '▲' : '▼', { size: 40, color: '#fff6b0' }).setRotation(Math.atan2(p.y, p.x) + Math.PI / 2);
          const sp = island.knobScene(first.m)!;
          arrow.setPosition(sp.x + Math.cos(Math.atan2(p.y, p.x)) * 70 * first.d, sp.y + Math.sin(Math.atan2(p.y, p.x)) * 70 * first.d).setDepth(9050);
          this.hintObjs.push(arrow);
        }
      }
      this.toast(t('hintMech'));
    } else {
      const steps: number[] = [];
      for (const a of sol.actions) { if (a.t !== 'step') break; steps.push(a.to); if (steps.length >= 6) break; }
      steps.forEach((id, k) => {
        const top = island.topOf(id);
        const img = this.add.image(top.x, top.y, 'pi-tile').setTint(0xfff3a0).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
        island.root.add(img);
        img.depth = 9e5;
        island.root.sort('depth');
        this.tweens.add({ targets: img, alpha: { from: 0, to: 0.9 }, duration: 260, delay: k * 120, yoyo: true, hold: 900, repeat: 1 });
        this.hintObjs.push(img);
      });
      this.toast(t('hintTiles'));
    }
    this.time.delayedCall(4200, () => this.clearHint());
  }

  private clearHint(): void {
    for (const o of this.hintObjs) {
      if (o instanceof Phaser.GameObjects.Image && o.texture.key === 'pi-glow') { this.tweens.killTweensOf(o); o.setAlpha(0); continue; }
      o.destroy();
    }
    this.hintObjs = [];
  }

  // ---------- input ----------

  private onDown(p: Phaser.Input.Pointer): void {
    this.keyUsed = false;
    if (this.isOver || this.mode !== 'level') return;
    const btn = this.buttons.find((b) => b.face.contains(p.x, p.y));
    if (btn) {
      btn.face.setHeld(true);
      this.time.delayedCall(140, () => btn.face.setHeld(false));
      btn.act();
      return;
    }
    if (!this.island || !this.level) return;
    const m = this.island.knobAt(p.x, p.y);
    if (m >= 0 && !this.tileBeatsKnob(p.x, p.y, m)) {
      this.drag = { m, x0: p.x, y0: p.y, v0: this.state!.mech[m], moved: false, want: this.state!.mech[m] };
      return;
    }
    this.tapStart = { x: p.x, y: p.y };
  }

  /**
   * A crank knob reaches over the tops beside its block (on small islands and phones it covers
   * a whole neighbouring top): a press nearer to the centre of a standable top than to the
   * knob's centre walks there instead of turning the crank.
   */
  private tileBeatsKnob(x: number, y: number, m: number): boolean {
    const island = this.island, geo = this.geo, level = this.level;
    if (!island || !geo || !level || !tapMech(level.mechs[m])) return false;
    const lp = island.fromScene(x, y);
    const hit = island.pick(geo, lp.x, lp.y);
    if (!hit || !hit[1] || !geo.tiles.has(hit[0]) || hit[0] === level.mechs[m].handle) return false;
    const tp = this.tilePoint(hit[0]), kp = island.knobScene(m);
    if (!tp || !kp) return false;
    return Math.hypot(tp.x - x, tp.y - y) < Math.hypot(kp.x - x, kp.y - y);
  }

  private onMove(p: Phaser.Input.Pointer): void {
    const d = this.drag;
    if (!d || !p.isDown || !this.level || !this.island) return;
    const def = this.level.mechs[d.m];
    if (Math.hypot(p.x - d.x0, p.y - d.y0) > 14) d.moved = true;
    if (def.kind !== 'slider') return;
    const a = project(def.axis);
    const ax = a.x * this.island.scale, ay = a.y * this.island.scale;
    const notch = ((p.x - d.x0) * ax + (p.y - d.y0) * ay) / (ax * ax + ay * ay);
    d.want = Phaser.Math.Clamp(d.v0 + Math.round(notch), def.min, def.max);
  }

  private onUp(p: Phaser.Input.Pointer): void {
    if (this.isOver) return;
    const d = this.drag;
    this.drag = null;
    if (d && this.level) {
      const def = this.level.mechs[d.m];
      if (tapMech(def) && !d.moved) void this.doMech(d.m, 1);
      // a plain tap on a pillar knob goes through to the top under it (the knob may cover a path)
      else if (def.kind === 'slider' && !d.moved && d.want === d.v0 && this.state?.mech[d.m] === d.v0) this.tapAt(p.x, p.y);
      return;
    }
    const s = this.tapStart;
    this.tapStart = null;
    if (!s || this.mode !== 'level' || Math.hypot(p.x - s.x, p.y - s.y) > 28) return;
    this.tapAt(p.x, p.y);
  }

  /** A tap on the island: walk to the tapped top (or the nearest one), or use a tapped crank block. */
  private tapAt(x: number, y: number): void {
    const island = this.island, geo = this.geo, level = this.level;
    if (!island || !geo || !level || !this.state) return;
    const lp = island.fromScene(x, y);
    const hit = island.pick(geo, lp.x, lp.y);
    if (hit) {
      const m = level.mechs.findIndex((mm) => mm.handle === hit[0]);
      if (m >= 0 && tapMech(level.mechs[m])) { void this.doMech(m, 1); return; }
    }
    let target = hit && hit[1] && geo.tiles.has(hit[0]) ? hit[0] : -1;
    if (target < 0) target = island.nearestTile(geo, lp.x, lp.y, Math.max(HW * 0.9, 46 / island.scale));
    if (target < 0) return;
    this.walkTo(target);
  }

  walkTo(target: number): void {
    if (!this.geo || !this.state || !this.island) return;
    this.clearHint();
    this.grabbed = -1;
    const from = this.busy && this.queue.length ? this.queue[0] : this.state.hero;
    if (target === this.state.hero) { this.queue = []; return; }
    const path = pathTo(this.geo, this.busy ? from : this.state.hero, target);
    // the target marker
    const top = this.island.topOf(target);
    const mark = this.add.image(top.x, top.y, 'pi-tile').setTint(path ? 0xffffff : 0xff8a8a).setAlpha(0.9);
    this.island.root.add(mark);
    mark.depth = 9e5;
    this.island.root.sort('depth');
    this.tweens.add({ targets: mark, alpha: 0, scale: 1.25, duration: 520, onComplete: () => mark.destroy() });
    if (!path) { this.sfx('nope', { volume: 0.4 }); this.toast(t('noWay')); return; }
    this.sfx('tap', { volume: 0.5 });
    this.queue = this.busy ? [from, ...path] : path;
    if (this.busy) this.queue.shift();
  }

  private onKey(e: KeyboardEvent): void {
    if (this.isOver || !this.scene.isActive()) return;
    const c = e.code;
    if (this.mode === 'map') { this.map?.key(c); return; }
    if (this.mode === 'chapter') {
      const p = this.chapterUi?.panel;
      if (!p) return;
      if (c === 'ArrowLeft' || c === 'KeyA' || c === 'KeyQ') p.focus(-1);
      else if (c === 'ArrowRight' || c === 'KeyD' || c === 'KeyE' || c === 'Tab') { e.preventDefault?.(); p.focus(1); }
      else if (c === 'Enter' || c === 'Space') p.press();
      else if (c === 'KeyN') this.chapterUi && this.leaveChapter(chapterStart((this.level?.chapter ?? 0) + 1));
      else if (c === 'KeyR') this.leaveChapter(chapterStart(this.level?.chapter ?? 0));
      else if (c === 'KeyM') { restoreMusic(); this.showMap(); }
      return;
    }
    if (this.mode === 'clear') {
      if (!this.lastClear || this.busy) return;
      if (c === 'Enter' || c === 'Space' || c === 'KeyN') this.lastClear.next();
      else if (this.level && chapterEnd(this.level.index)) return;
      else if (c === 'KeyR') this.lastClear.replay();
      else if (c === 'KeyM') this.lastClear.map();
      return;
    }
    this.keyUsed = true;
    const dirKey: Record<string, number> = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
    if (c in dirKey) {
      e.preventDefault?.();
      const dir = dirKey[c];
      if (this.grabbed >= 0) { this.nudgeGrabbed(dir); return; }
      this.queue = [];
      if (this.busy) { this.pendingDir = dir; return; }
      this.stepDir(dir);
      return;
    }
    if (c === 'Space' || c === 'Enter') { this.useSelected(); return; }
    if (c === 'KeyQ' || c === 'KeyE' || c === 'Tab') { e.preventDefault?.(); this.cycle(c === 'KeyQ' ? -1 : 1); return; }
    if (c === 'KeyX') { this.grabbed = -1; return; }
    if (c === 'KeyZ' || c === 'KeyU' || c === 'Backspace' || c === 'KeyJ') { this.undo(); return; }
    if (c === 'KeyR') { this.restart(); return; }
    if (c === 'KeyH' || c === 'KeyK') { this.hint(); return; }
    if (c === 'KeyM') { this.toMap(); return; }
  }

  /** The keyboard's step: the joined top in that screen direction. */
  private stepDir(dir: number): void {
    const geo = this.geo, s = this.state;
    if (!geo || !s) return;
    if (!geo.tiles.get(s.hero)) return;
    const to = neighbourInDir(geo, s.hero, dir);
    if (to === undefined) {
      if (this.island?.hero) { this.island.idle(dir); this.sfx('bump', { volume: 0.4 }); }
      return;
    }
    this.queue = [to];
  }

  private handleMechs(): number[] {
    return this.level ? this.level.mechs.map((m, i) => (m.handle !== undefined ? i : -1)).filter((i) => i >= 0) : [];
  }

  private selectNearest(): void {
    if (this.manualSelect || !this.island || !this.state) return;
    const ms = this.handleMechs();
    if (!ms.length) { this.selected = -1; return; }
    const h = this.island.topOf(this.state.hero);
    let best = ms[0], bd = Infinity;
    for (const m of ms) {
      const k = this.island.knobs.get(m);
      if (!k) continue;
      const d = Math.hypot(k.x - h.x, k.y - h.y);
      if (d < bd) { bd = d; best = m; }
    }
    this.selected = best;
  }

  private cycle(d: number): void {
    const ms = this.handleMechs();
    if (!ms.length) return;
    const i = ms.indexOf(this.selected);
    this.selected = ms[(i + d + ms.length) % ms.length];
    this.manualSelect = true;
    this.grabbed = -1;
    this.sfx('ui-select', { volume: 0.5 });
  }

  private useSelected(): void {
    if (this.selected < 0 || !this.level) return;
    const def = this.level.mechs[this.selected];
    if (tapMech(def)) { void this.doMech(this.selected, 1); return; }
    this.grabbed = this.grabbed === this.selected ? -1 : this.selected;
    this.sfx('ui-select', { volume: 0.5 });
  }

  private nudgeGrabbed(dir: number): void {
    const def = this.level?.mechs[this.grabbed];
    if (!def || def.kind !== 'slider') return;
    const a = project(def.axis);
    const [du, dv] = DIRS[dir];
    const sx = (du - dv) * HW, sy = (du + dv) * HH;
    const dot = a.x * sx + a.y * sy;
    if (Math.abs(dot) < 1e-6) return;
    void this.doMech(this.grabbed, dot > 0 ? 1 : -1);
  }

  // ---------- frame ----------

  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    // the platform keeps the latest campaign total of the open run (scoring.submit 'progress')
    if (this.score !== this.reported) { this.reported = this.score; sdk.progress(this.score); }
    this.sky.update(dt);
    this.map?.update(dt);
    const island = this.island;
    if (!island) return;
    island.update(dt);
    if (this.carried && island.hero) {
      // above the head (the pose's standing height at the hero's scale), bobbing a little
      this.carried.setPosition(island.hero.x, island.hero.y - CHARACTER_FRAME.standHeight * island.hero.scaleX - 16 + Math.sin(this.elapsed * 3) * 4);
      this.carried.depth = island.hero.depth + 1;
      island.root.sort('depth');
    }
    if (this.mode !== 'level') return;
    // keyboard selection ring
    const keys = this.keyUsed || inputMode() === 'gamepad';
    for (const m of this.handleMechs()) {
      if (this.hintObjs.length && this.hintObjs.some((o) => o === island.knobs.get(m)?.getData('ring'))) continue;
      const on = keys && m === this.selected;
      island.setKnobGlow(m, on ? (this.grabbed === m ? 0.95 : 0.45 + Math.sin(this.elapsed * 5) * 0.2) : 0);
    }
    // seam sparkles
    this.sparkT -= dt;
    if (this.sparkT <= 0 && island.liveJoins.length) {
      this.sparkT = 0.5 + Math.random() * 0.5;
      const j = island.liveJoins[Math.floor(Math.random() * island.liveJoins.length)];
      const m = island.seamPoint(j.a, j.b);
      const sp = this.add.image(m.x + (Math.random() - 0.5) * 30, m.y + (Math.random() - 0.5) * 10, 'pi-spark').setTint(ACCENTS[this.level!.chapter]).setBlendMode(Phaser.BlendModes.ADD).setScale(0.5 + Math.random() * 0.5);
      island.root.add(sp);
      sp.depth = 8e5;
      island.root.sort('depth');
      this.tweens.add({ targets: sp, y: sp.y - 40, alpha: 0, angle: 90, duration: 1100, onComplete: () => sp.destroy() });
    }
    if (this.busy) return;
    // a slider being dragged
    if (this.drag && this.state && this.level?.mechs[this.drag.m].kind === 'slider') {
      const cur = this.state.mech[this.drag.m];
      if (this.drag.want !== cur) {
        const ok = this.doMech(this.drag.m, this.drag.want > cur ? 1 : -1);
        void ok.then((v) => { if (!v && this.drag) this.drag.want = this.state!.mech[this.drag.m]; });
        return;
      }
    }
    if (this.pendingDir >= 0) { const d = this.pendingDir; this.pendingDir = -1; this.stepDir(d); }
    if (this.queue.length) {
      const next = this.queue.shift()!;
      void this.doStep(next).then((ok) => {
        if (!ok) this.queue = [];
        else if (!this.queue.length && this.island && this.state && !this.state.won) this.selectNearest();
      });
    }
  }

  private updateChips(): void {
    const level = this.level, s = this.state;
    if (!level || !s) return;
    const got = level.gems.filter((_, i) => s.gems & (1 << i)).length;
    this.gemsChip.setText(`${got}/${level.gems.length}`);
    this.movesChip.setText(`${this.moves}/${level.par}`).setTextColor(this.moves > level.par ? '#ffb35c' : '#ffffff');
    if (this.land) {
      const edge = hudRightEdge(this);
      this.movesChip.setAnchor(edge, HUD_ROW_Y, 'right');
      this.gemsChip.setAnchor(this.movesChip.left - HUD_GAP, HUD_ROW_Y, 'right');
      this.hud.reserveRight(edge - (this.gemsChip.visible ? this.gemsChip.left : this.movesChip.left) + HUD_GAP);
    }
  }

  private showTip(text: string): void {
    this.tip?.destroy();
    const { width: W, height: H } = this.scale;
    const y = this.land ? H - 40 : H - 196;
    const label = txt(this, 0, 0, text, { size: 22, color: '#ffffff', strokeThickness: 0, wrap: this.land ? 900 : W - 90 });
    const w = Math.min(label.width + 48, this.land ? 960 : W - 40), h = label.height + 18;
    const bg = this.add.graphics();
    bg.fillStyle(0x16233f, 0.62).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2 > 28 ? 22 : h / 2);
    const c = this.add.container(this.land ? (W - 140) / 2 + 10 : W / 2, y, [bg, label]).setDepth(9050).setAlpha(0);
    this.tip = c;
    this.tweens.add({ targets: c, alpha: 1, duration: 300 });
    this.tweens.add({ targets: c, alpha: 0, delay: 6500, duration: 600, onComplete: () => { c.destroy(); if (this.tip === c) this.tip = undefined; } });
  }

  private toast(text: string): void {
    this.toastObj?.destroy();
    const { width: W, height: H } = this.scale;
    const label = txt(this, 0, 0, text, { size: 24, color: '#ffffff', strokeThickness: 0 });
    const w = label.width + 44, h = 48;
    const bg = this.add.graphics();
    bg.fillStyle(0x16233f, 0.72).fillRoundedRect(-w / 2, -h / 2, w, h, 24);
    const y = this.land ? H - 40 : H - 196;
    const c = this.add.container(this.land ? (W - 140) / 2 + 10 : W / 2, y, [bg, label]).setDepth(9060).setAlpha(0);
    this.toastObj = c;
    this.tip?.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, y: y - 6, duration: 200 });
    this.tweens.add({ targets: c, alpha: 0, delay: 1700, duration: 400, onComplete: () => { c.destroy(); if (this.toastObj === c) this.toastObj = undefined; } });
  }

  // ---------- test hooks (smoke, finale, store art) ----------

  /** Plays the stored solution's first `k` actions at once (no animation). */
  jumpTo(k: number): void {
    if (!this.level || !this.island) return;
    const acts = this.level.solution.slice(0, k);
    const { state } = replay(this.level, acts, this.geoCache);
    this.history = [];
    this.applySnapshot({ state, moves: acts.length }, 0);
  }

  /** The stored solution's action at index k. */
  solutionAt(k: number): Action | undefined { return this.level?.solution[k]; }

  /** Scene coordinates of a block's top (a tap target) or of a mechanism's knob. */
  tilePoint(id: number): { x: number; y: number } | null {
    if (!this.island) return null;
    const p = this.island.topOf(id);
    return this.island.toScene(p.x, p.y);
  }

  knobPoint(m: number): { x: number; y: number } | null { return this.island?.knobScene(m) ?? null; }

  /** Performs an action through the game's own code (with its animation). */
  act(a: Action): void {
    if (a.t === 'mech') void this.doMech(a.m, a.d);
    else this.walkTo(a.to);
  }

  /** Applies an action instantly through the rules (tests only). */
  instant(a: Action): boolean {
    if (!this.level || !this.state) return false;
    const r = apply(this.level, this.geoCache!, this.state, a);
    if (typeof r === 'string') return false;
    this.applySnapshot({ state: r.state, moves: this.moves + 1 }, 0);
    return true;
  }
}
