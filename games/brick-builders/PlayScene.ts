// Brick Builders: the play scene. A run starts on the build map; each race is a build race on a
// floating island of studs: the hopper in the middle pops out loose bricks, every builder carries
// them one at a time to their own plot and snaps them into the glowing layer of their blueprint.
// The first to finish the blueprint wins the race. Losing a race costs a heart; the run ends when
// the hearts run out (a loss) or when the last race, the Castle, is won (a win when all fifteen
// races were won in this run, else the run is banked).
//   map → (BUILD!) race card → 3-2-1 GO → race → finish (cheers and sulks) → summary → map
// The sim runs at a fixed 60 Hz (sim.ts); the view draws it (view.ts); the HUD and the touch
// buttons are hud.ts; the inner screens screens.ts.
import Phaser from 'phaser';
import {
  ArcadeScene, Controls, t, isEasy, isLandscape, flash, padRumble, fitWidth, showKeyHelp, Para,
  type LabelStyle, type KeyHelpHint,
} from '@core';
import { THREE, type World3D } from '@core/three';
import { View } from './view';
import { Sim, NO_INPUT, PLOT_HALF, type Input, type SimEvent } from './sim';
import { LEVELS, LEVEL_COUNT } from './levels';
import { DT, SCORE, PURSE, TUNING, BRICK_H, POWER, type Tune } from './defs';
import { loadMeta, saveMeta, rivalsFor, type Meta } from './meta';
import {
  MapScreen, RaceCard, SummaryScreen, ShopScreen, LAYOUT, fmtTime, type Panel, type ScreenHost, type SummaryData,
} from './screens';
import { PlayHud, TouchBtn, S_BANNER, S_BIG, S_SUB, S_TOAST, S_POP, S_WARN, S_GOOD, toastW, lbl, lblTex, levelName, levelSub } from './hud';
import { RunScore } from './runscore';

type Phase = 'map' | 'card' | 'count' | 'race' | 'finish' | 'summary' | 'shop' | 'end';

const COUNT_TIME = 3.0;
const FINISH_TIME = 2.8;

/** Studs earned in the current run (the result screen's 2× reward adds them once more). */
export const runStuds = { n: 0 };

export class PlayScene extends ArcadeScene {
  phase: Phase = 'map';
  meta!: Meta;
  view!: View;
  /** The race's 3D world (also found by the GPU memory check). */
  world!: World3D;
  sim: Sim | null = null;
  levelN = 1;
  private tune!: Tune;
  private controls!: Controls;
  private dashBtn!: TouchBtn;
  private dropBtn!: TouchBtn;
  private hudp!: PlayHud;
  private panel: Panel | null = null;
  private host!: ScreenHost;
  private touch = false;
  private acc = 0;
  private phaseT = 0;
  hearts = 3;
  maxHearts = 3;
  private runScore = new RunScore();
  /** The race's points so far and its studs. */
  private points = 0;
  private raceStuds = 0;
  private studPoints = 0;
  private bannerImgs: Phaser.GameObjects.Image[] = [];
  private toastImg: Phaser.GameObjects.Image | Para | null = null;
  private toastQueue: { text: string; style: LabelStyle; ms: number; para: boolean }[] = [];
  private toastT = 0;
  private keyHint: KeyHelpHint | null = null;
  private keyHelpShown = false;
  private dashPressed = false;
  private dropPressed = false;
  private count = -1;
  private rivalWarned = false;
  private nofitT = 0;
  private hopT = 0;
  private won = false;
  testSpeed = 1;
  private firstFrame = true;

  createGame(): void {
    this.meta = loadMeta();
    this.meta.runs++;
    saveMeta(this.meta);
    this.tune = isEasy() ? TUNING.easy : TUNING.normal;
    this.maxHearts = this.tune.hearts;
    this.hearts = this.maxHearts;
    this.phase = 'map';
    this.sim = null;
    this.panel = null;
    this.acc = 0;
    this.phaseT = 0;
    this.points = 0;
    this.raceStuds = 0;
    this.bannerImgs = [];
    this.toastImg = null;
    this.toastQueue = [];
    this.toastT = 0;
    this.keyHint = null;
    this.keyHelpShown = false;
    this.dashPressed = this.dropPressed = false;
    this.testSpeed = 1;
    this.firstFrame = true;
    this.runScore.reset();
    runStuds.n = 0;
    this.setScore(0);
    this.levelN = Math.max(1, Math.min(this.meta.unlocked, this.levelN || 1));
    this.levelN = this.meta.unlocked;
    this.touch = this.sys.game.device.input.touch;
    this.host = { sfx: (k, v) => this.sfx(k, { volume: v ?? 0.5 }), touch: this.touch };
    this.view = new View(this);
    this.world = this.view.world;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.view.dispose());
    this.controls = new Controls(this, { joystick: true });
    const W = this.scale.width, H = this.scale.height;
    if (isLandscape()) {
      this.dashBtn = new TouchBtn(this, W - 132, H - 136, 78, 'dash');
      this.dropBtn = new TouchBtn(this, W - 292, H - 86, 56, 'drop');
    } else {
      this.dashBtn = new TouchBtn(this, W - 124, H - 230, 82, 'dash');
      this.dropBtn = new TouchBtn(this, W - 130, H - 420, 58, 'drop');
    }
    this.hudp = new PlayHud(this, this.hud);
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (this.panel && !this.panel.closed) { this.panel.key(e.code); return; }
    });
    this.showPlayUi(false);
    this.hooks();
    this.openMap();
  }

  // ---------------------------------------------------------------- the map

  private showPlayUi(on: boolean): void {
    this.hudp.setVisible(on);
    this.dashBtn.setVisible(on && this.touch);
    this.dropBtn.setVisible(on && this.touch);
  }

  /** Where the map's finished build turns: beside the board (landscape) or above it (portrait). */
  private mapRegion(): { cx: number; cy: number; w: number } {
    const W = this.scale.width, m = LAYOUT().map;
    if (isLandscape()) { const x0 = m.x + m.w / 2 + 10; return { cx: (x0 + W) / 2, cy: this.scale.height / 2 + 20, w: W - x0 }; }
    const y1 = m.y - m.h / 2 - 10;
    return { cx: W / 2, cy: y1 / 2 + 30, w: W };
  }

  /** Where the race card's build turns: left of the card (landscape) or above it (portrait). */
  private cardRegion(): { cx: number; cy: number; w: number } {
    const W = this.scale.width, c = LAYOUT().card;
    if (isLandscape()) { const x1 = c.x - c.w / 2 - 10; return { cx: x1 / 2, cy: this.scale.height / 2 + 10, w: x1 }; }
    const y1 = c.y - c.h / 2 - 30;
    return { cx: W / 2, cy: y1 / 2 + 50, w: W };
  }

  private region(): { cx: number; cy: number; w: number } { return this.phase === 'card' ? this.cardRegion() : this.mapRegion(); }

  openMap(): void {
    this.closePanel();
    this.closeKeyHint();
    this.clearBanners();
    this.clearToasts();
    this.phase = 'map';
    this.phaseT = 0;
    this.sim = null;
    this.showPlayUi(false);
    this.levelN = Math.max(1, Math.min(this.meta.unlocked, this.levelN));
    this.showcase(this.levelN);
    this.panel = new MapScreen(this, this.host, this.meta, {
      hearts: this.hearts, maxHearts: this.maxHearts, score: this.score, won: (n) => this.runScore.cleared(n), parK: this.tune.par,
    }, this.levelN, {
      select: (n) => { if (n !== this.levelN) this.showcase(n); },
      play: (n) => this.openCard(n),
      shop: () => this.openShop(),
    });
  }

  private showcase(n: number): void {
    this.levelN = n;
    this.view.showcase(n);
    this.view.showcaseCam(this.phaseT, this.region(), true);
  }

  private openShop(): void {
    this.closePanel();
    this.phase = 'shop';
    this.panel = new ShopScreen(this, this.host, this.meta, {
      changed: () => saveMeta(this.meta),
      close: () => { this.panel = null; this.openMap(); },
    });
  }

  private openCard(n: number): void {
    this.closePanel();
    this.levelN = n;
    this.phase = 'card';
    this.view.showcaseCam(this.phaseT, this.cardRegion(), false);
    this.panel = new RaceCard(this, this.host, { n, letters: this.letters(n), parK: this.tune.par },
      () => { this.panel = null; this.openMap(); },
      () => { this.panel = null; this.startRace(n); });
  }

  private letters(n: number): string[] {
    return [this.meta.hero, ...rivalsFor(n, this.meta.hero, LEVELS[n - 1].rivals)];
  }

  private closePanel(): void { this.panel?.close(); this.panel = null; }
  private closeKeyHint(): void { this.keyHint?.close(); this.keyHint = null; }

  // ---------------------------------------------------------------- a race

  startRace(n: number): void {
    this.closePanel();
    this.closeKeyHint();
    this.clearBanners();
    this.clearToasts();
    this.levelN = n;
    this.view.centre();
    this.sim = new Sim(LEVELS[n - 1], this.tune, this.meta.ranks, this.letters(n));
    this.view.build(this.sim);
    this.view.warm();
    // the whole island first, then down to your builder for GO
    const land = isLandscape();
    this.view.freeCam(new THREE.Vector3(0, land ? 15 : 22, land ? 12.5 : 15), new THREE.Vector3(0, 0, 0.6), true);
    this.points = 0;
    this.raceStuds = 0;
    this.studPoints = 0;
    this.runScore.begin(n);
    this.phase = 'count';
    this.phaseT = 0;
    this.count = -1;
    this.acc = 0;
    this.rivalWarned = false;
    this.nofitT = 0;
    this.won = false;
    this.dashPressed = this.dropPressed = false;
    this.showPlayUi(true);
    this.dashBtn.setVisible(false);
    this.dropBtn.setVisible(false);
    this.hud.setLevel(n);
    this.hud.setLives(this.hearts, this.maxHearts);
    this.hudp.setBuilders(this.sim.builders.map((b) => b.letter));
    this.banner(levelName(n), S_BANNER, 250, 1500);
    this.banner(levelSub(n), S_SUB, 320, 1500);
    this.sfx('start', { volume: 0.5 });
  }

  private go(): void {
    this.phase = 'race';
    this.phaseT = 0;
    this.view.follow();
    this.dashBtn.setVisible(this.touch);
    this.dropBtn.setVisible(this.touch);
    // desktop, once per run: the keys along the bottom for the first seconds
    if (!this.keyHelpShown) { this.keyHelpShown = true; this.keyHint = showKeyHelp(this); }
    const k = LEVELS[this.levelN - 1].learn;
    const keys = [...(this.levelN === 1 || !this.meta.learnt.includes('goal') ? ['goal'] : []), ...(k ? [k] : [])].filter((q, i, a) => a.indexOf(q) === i && !this.meta.learnt.includes(q));
    for (const q of keys) this.queueToast(t('l_' + q), S_TOAST, 4200, true);
    if (keys.length) { this.meta.learnt = [...new Set([...this.meta.learnt, ...keys])]; saveMeta(this.meta); }
  }

  // ---------------------------------------------------------------- per frame

  updateGame(_time: number, delta: number): void {
    const dt = Math.min(0.1, delta / 1000) * this.testSpeed;
    // the core shows its HUD after createGame: the map keeps it hidden
    if (this.firstFrame) { this.firstFrame = false; if (this.phase === 'map') this.showPlayUi(false); }
    this.phaseT += dt;
    this.toasts(dt);
    this.nofitT = Math.max(0, this.nofitT - dt);
    this.hopT = Math.max(0, this.hopT - dt);
    if (this.dashBtn.take() || this.controls.justA()) this.dashPressed = true;
    if (this.dropBtn.take() || this.controls.justB()) this.dropPressed = true;
    const s = this.sim;
    if (!s) {
      // the map, the card, the shop: the chosen build turning
      this.dashPressed = this.dropPressed = false;
      if (this.testSpeed > 0) this.view.showcaseCam(this.phaseT, this.region());
      return;
    }
    if (this.phase === 'count') {
      this.dashPressed = this.dropPressed = false;
      const c = Math.floor((this.phaseT - 0.6) / 0.6);
      if (c > this.count && c >= 0 && c <= 3) {
        this.count = c;
        if (c < 3) { this.bigWord(String(3 - c)); this.sfx('count', { volume: 0.4 }); }
        else { this.bigWord(t('go')); this.sfx('go', { volume: 0.5 }); }
      }
      if (this.phaseT > 1.4) this.view.follow();
      if (this.phaseT >= 0.6 + 0.6 * 3) this.go();
      this.view.sync(s, dt);
      this.hudp.update(s, this.meta.purse + this.raceStuds);
      return;
    }
    let evs: SimEvent[] = [];
    this.acc += dt;
    let first = true;
    while (this.acc >= DT) {
      this.acc -= DT;
      const inp = this.phase === 'race' ? this.readInput(first) : NO_INPUT;
      first = false;
      s.step(inp);
      if (s.events.length) { evs = evs.concat(s.events); this.handle(s.events, s); s.events.length = 0; }
    }
    this.view.sync(s, dt, evs);
    if (this.phase === 'race' && this.touch) {
      const h = s.hero;
      this.dashBtn.setCharge(h.cdMax > 0 ? h.cd / h.cdMax : 0);
      this.dropBtn.setAvailable(h.carry >= 0);
    }
    if (this.phase === 'finish' && this.phaseT > FINISH_TIME) this.afterRace();
    if (this.phase === 'race' || this.phase === 'finish') this.hudp.update(s, this.meta.purse + this.raceStuds);
  }

  private readInput(first: boolean): Input {
    const c = this.controls;
    const inp: Input = { x: c.axisX, z: c.axisY, dash: first && this.dashPressed, drop: first && this.dropPressed };
    if (first) { this.dashPressed = false; this.dropPressed = false; }
    return inp;
  }

  // ---------------------------------------------------------------- what happened

  private handle(evs: SimEvent[], s: Sim): void {
    if (this.phase === 'end') return;
    for (const e of evs) {
      switch (e.e) {
        case 'hop':
          if (this.hopT <= 0) { this.hopT = 0.2; this.sfx('pop', { volume: e.kind === 'brick' ? 0.18 : 0.28 }); }
          break;
        case 'grab': if (e.b === 0) this.sfx('grab', { volume: 0.4 }); break;
        case 'drop': if (e.b === 0) this.sfx('drop', { volume: 0.4 }); break;
        case 'dash': if (e.b === 0) this.sfx('dash', { volume: 0.4 }); break;
        case 'snap': {
          if (e.b === 0) {
            this.sfx('snap', { volume: 0.55 });
            const sl = s.plots[e.plot].slots[e.slot];
            this.gain(SCORE.brick, this.view.toScreen(sl.x, sl.y + BRICK_H * 2, sl.z));
            padRumble(30, 0.2);
          } else if (this.phase === 'race') this.sfx('snap', { volume: 0.12 });
          break;
        }
        case 'layer': {
          const p = s.plots[s.builders[e.b].plot];
          if (e.b === 0) {
            this.sfx('layer', { volume: 0.5 });
            this.gain(SCORE.layer);
            const at = this.view.toScreen(p.cx, (e.layer + 1) * BRICK_H + 0.8, p.cz);
            this.pop(t('layerDone', { n: e.layer + 1 }), S_POP, at.x, at.y - 40);
          } else if (!this.rivalWarned && p.layer === p.layers - 1 && this.phase === 'race') {
            this.rivalWarned = true;
            this.banner(t('rivalLast'), S_WARN, 420, 1500);
            this.sfx('warn', { volume: 0.4 });
          }
          break;
        }
        case 'finish': if (this.phase === 'race' && s.winner === e.b) this.finish(e.b); break;
        case 'fumble': {
          if (e.b !== 0) break;
          this.sfx('fumble', { volume: 0.55 });
          if (e.by === 'water') this.sfx('splash', { volume: 0.4 });
          flash(this, e.by === 'water' ? 0x8ad0ff : 0xffe07a, 120, 0.25);
          padRumble(140, 0.5);
          const at = this.view.builderScreen(s.hero);
          this.pop(t('fumble'), S_WARN, at.x, at.y - 30);
          break;
        }
        case 'bump': if (e.b === 0) this.sfx('bump', { volume: 0.4 }); break;
        case 'nofit':
          if (e.b === 0) {
            this.view.flashGhosts();
            this.sfx('deny', { volume: 0.35 });
            if (this.nofitT <= 0) { this.nofitT = 9; this.queueToast(t('noFit'), S_TOAST, 3000, true); }
          }
          break;
        case 'pick': {
          const at = this.view.toScreen(e.x, 0.6, e.z);
          if (e.kind === 'silver' || e.kind === 'gold') {
            const gold = e.kind === 'gold';
            this.sfx(gold ? 'gold' : 'stud', { volume: gold ? 0.5 : 0.3 });
            this.raceStuds += gold ? PURSE.gold : PURSE.silver;
            this.studPoints += gold ? SCORE.gold : SCORE.silver;
            this.gain(gold ? SCORE.gold : SCORE.silver, at);
          } else {
            this.sfx('power', { volume: 0.5 });
            this.pop(t('p_' + e.kind), S_GOOD, at.x, at.y - 40);
            padRumble(80, 0.3);
            if (!this.meta.learnt.includes(e.kind)) {
              this.meta.learnt.push(e.kind);
              saveMeta(this.meta);
              this.queueToast(t('l_' + e.kind), S_TOAST, 3000, true);
            }
          }
          break;
        }
        case 'splash': if (e.b === 0) this.sfx('splash', { volume: 0.3 }); break;
        case 'boing': if (this.phase === 'race') this.sfx('boing', { volume: 0.16 }); break;
        case 'tea': this.sfx('tea', { volume: 0.45 }); break;
      }
    }
  }

  /** Points in the current race: the run's score gains what beats the race's best in this run. */
  private gain(n: number, at?: { x: number; y: number }): void {
    this.points += n;
    const more = this.runScore.add(n);
    if (more > 0) this.addScore(more, at?.x, at?.y);
  }

  /** Somebody finished first: cheers and sulks, the camera on the winner's build. */
  private finish(b: number): void {
    const s = this.sim!;
    this.phase = 'finish';
    this.phaseT = 0;
    this.won = b === 0;
    this.dashBtn.setVisible(false);
    this.dropBtn.setVisible(false);
    this.closeKeyHint();
    this.clearToasts();
    for (const o of s.builders) {
      if (o.carry >= 0) s.dropCarry(o, 'drop');
      o.state = o.i === b ? 'cheer' : 'sad';
      o.st = 99; o.vx = o.vz = 0;
      o.face = 0;
    }
    const p = s.plots[s.builders[b].plot];
    const h = p.layers * BRICK_H;
    const land = isLandscape();
    const dir = new THREE.Vector3(p.cx * 0.3, 0, p.cz === 0 ? 1 : Math.sign(p.cz) * 1).normalize();
    const look = new THREE.Vector3(p.cx, h * 0.5, p.cz);
    const pos = look.clone().add(dir.multiplyScalar(land ? 6.5 : 8.5)).add(new THREE.Vector3(0, land ? 4.2 : 5.6, 0));
    this.view.freeCam(pos, look);
    if (this.won) {
      this.sfx('win', { volume: 0.6 });
      this.banner(t('youWin'), S_BANNER, 300, FINISH_TIME * 1000 - 300);
      padRumble(220, 0.5);
      this.time.delayedCall(500, () => { if (this.sim === s) this.view.confetti(p.cx, h + 1.2, p.cz, 50); });
    } else {
      this.sfx('lose', { volume: 0.55 });
      this.banner(t('rivalWin'), S_BANNER, 300, FINISH_TIME * 1000 - 300);
      void PLOT_HALF;
    }
  }

  /** The race's bonuses, its stars and studs, the meta saved, then the summary (or the run's end). */
  private afterRace(): void {
    const s = this.sim!, n = this.levelN, Lv = LEVELS[n - 1];
    this.phase = 'summary';
    this.clearBanners();
    this.showPlayUi(false);
    const par = Lv.par * this.tune.par, gold = Lv.gold * this.tune.par;
    const time = s.clock;
    if (!this.won) {
      this.hearts--;
      this.hud.setLives(this.hearts, this.maxHearts);
      this.bank(this.raceStuds);
      const done = Math.round(s.progress(0) * 100);
      if (this.hearts <= 0) {
        this.phase = 'end';
        this.showPlayUi(true);
        this.dashBtn.setVisible(false);
        this.dropBtn.setVisible(false);
        this.banner(t('runOver'), S_BANNER, 300, 1500);
        this.endGame({ title: t('runOver'), delay: 900 });
        return;
      }
      if (this.hearts === 1) this.sfx('warn', { volume: 0.4 });
      const d: SummaryData = {
        n, win: false, stars: 0, fresh: 0, lines: [], score: this.points, purse: this.raceStuds, last: false,
        winner: s.builders[s.winner]?.letter, done, hearts: this.hearts,
      };
      this.panel = new SummaryScreen(this, this.host, d, () => { this.panel = null; this.openCard(n); }, () => { this.panel = null; this.openMap(); });
      return;
    }
    const stars = 1 + (time <= par ? 1 : 0) + (time <= gold ? 1 : 0);
    const winBonus = SCORE.winBase + SCORE.winPerLevel * (n - 1);
    const speed = Math.max(0, Math.round((par - time) * SCORE.perSecond));
    this.gain(winBonus + speed);
    this.runScore.clear();
    const purse = this.raceStuds + PURSE.winBase + PURSE.perStar * stars;
    this.bank(purse);
    const fresh = Math.max(0, stars - this.meta.stars[n - 1]);
    this.meta.stars[n - 1] = Math.max(this.meta.stars[n - 1], stars);
    this.meta.best[n - 1] = Math.max(this.meta.best[n - 1], this.points);
    if (n < LEVEL_COUNT) this.meta.unlocked = Math.max(this.meta.unlocked, n + 1);
    saveMeta(this.meta);
    const p = s.plots[0];
    const last = n === LEVEL_COUNT;
    const d: SummaryData = {
      n, win: true, stars, fresh,
      lines: [
        { key: 'sTime', n: fmtTime(time), p: fmtTime(par) },
        { key: 'sBricks', n: p.count * SCORE.brick },
        { key: 'sLayers', n: (p.layers - 1) * SCORE.layer },
        { key: 'sWin', n: winBonus },
        { key: 'sSpeed', n: speed },
        { key: 'sStuds', n: this.studPoints },
      ],
      score: this.points,
      counted: this.runScore.replay ? this.runScore.gained : undefined,
      purse, last,
    };
    this.panel = new SummaryScreen(this, this.host, d, () => { this.panel = null; this.openCard(n); }, () => {
      this.panel = null;
      if (last) { this.endRun(); return; }
      this.levelN = Math.min(this.meta.unlocked, n + 1);
      this.openMap();
    });
  }

  /** Studs into the purse (kept between runs) and the run's tally. */
  private bank(n: number): void {
    if (n <= 0) return;
    this.meta.purse += n;
    runStuds.n += n;
    saveMeta(this.meta);
  }

  /** The Castle is built: the run ends; a win only when every race was won in this run. */
  private endRun(): void {
    if (this.phase === 'end') return;
    this.phase = 'end';
    const all = this.runScore.clearedAll(LEVEL_COUNT);
    this.sfx('win', { volume: 0.6 });
    this.showPlayUi(true);
    this.dashBtn.setVisible(false);
    this.dropBtn.setVisible(false);
    this.endGame({ win: all, banked: !all, title: t(all ? 'allBuilt' : 'runDone'), delay: 500 });
  }

  /** The rewarded continue (main.ts ads): one heart back, on the map. */
  revive(): void {
    this.hearts = 1;
    this.hud.setLives(this.hearts, this.maxHearts);
    this.openMap();
  }

  // ---------------------------------------------------------------- banners and toasts

  /** A banner's height: `y` is for portrait; landscape keeps the banners higher. */
  private bannerY(y: number): number { return isLandscape() ? Math.round(y * 0.62) : y; }

  private banner(text: string, style: LabelStyle, y0: number, ms: number): void {
    lblTex(this, text, style);
    const y = this.bannerY(y0);
    const img = fitWidth(lbl(this, this.scale.width / 2, y, text, style).setScrollFactor(0).setDepth(9100), this.scale.width - 80);
    const sc = img.scale;
    img.setScale(sc * 0.3);
    this.bannerImgs.push(img);
    this.tweens.add({ targets: img, scale: sc, duration: 320, ease: 'Back.easeOut' });
    this.tweens.add({ targets: img, alpha: 0, y: y - 30, delay: ms, duration: 360, onComplete: () => { img.destroy(); this.bannerImgs = this.bannerImgs.filter((b) => b !== img); } });
  }

  /** 3, 2, 1, GO! in the middle. */
  private bigWord(text: string): void {
    const img = lbl(this, this.scale.width / 2, this.scale.height * 0.42, text, S_BIG).setScrollFactor(0).setDepth(9150);
    img.setScale(1.8).setAlpha(0);
    this.bannerImgs.push(img);
    this.tweens.add({ targets: img, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: img, scale: 0.7, alpha: 0, delay: 420, duration: 200, onComplete: () => { img.destroy(); this.bannerImgs = this.bannerImgs.filter((b) => b !== img); } });
  }

  private clearBanners(): void { for (const b of this.bannerImgs) { this.tweens.killTweensOf(b); b.destroy(); } this.bannerImgs = []; }

  /** A word rising over a point. */
  private pop(text: string, style: LabelStyle, x: number, y: number): void {
    const img = lbl(this, Phaser.Math.Clamp(x, 220, this.scale.width - 220), Phaser.Math.Clamp(y, 200, this.scale.height - 200), text, style).setScrollFactor(0).setDepth(9100);
    fitWidth(img, this.scale.width - 60);
    const sc = img.scale;
    img.setScale(sc * 0.4);
    this.tweens.add({ targets: img, scale: sc, duration: 200, ease: 'Back.easeOut' });
    this.tweens.add({ targets: img, y: img.y - 60, alpha: 0, delay: 700, duration: 450, onComplete: () => img.destroy() });
  }

  private queueToast(text: string, style: LabelStyle, ms: number, para = false): void { this.toastQueue.push({ text, style, ms, para }); }

  private toasts(dt: number): void {
    if (this.phase !== 'race') return;
    this.toastT -= dt;
    if (this.toastT > 0 || !this.toastQueue.length) return;
    const q = this.toastQueue.shift()!;
    this.toastT = q.ms / 1000 + 0.4;
    this.toastImg?.destroy();
    const land = isLandscape();
    const y = this.scale.height - (land ? (this.touch ? 250 : 150) : this.touch ? 560 : 180);
    let img: Phaser.GameObjects.Image | Para;
    if (q.para) {
      const p = new Para(this, this.scale.width / 2, y, q.text, q.style, toastW(), 0.5);
      p.y = y - p.textHeight / 2;
      img = p.setScrollFactor(0).setDepth(9100);
    } else img = fitWidth(lbl(this, this.scale.width / 2, y, q.text, q.style).setScrollFactor(0).setDepth(9100), toastW());
    const sc = img.scale;
    img.setScale(sc * 0.6);
    this.toastImg = img;
    this.sfx('tip', { volume: 0.3 });
    this.tweens.add({ targets: img, scale: sc, duration: 180, ease: 'Back.easeOut' });
    this.tweens.add({ targets: img, alpha: 0, delay: q.ms, duration: 300, onComplete: () => { if (this.toastImg === img) this.toastImg = null; img.destroy(); } });
  }

  private clearToasts(): void { this.toastQueue = []; this.toastT = 0; if (this.toastImg) { this.tweens.killTweensOf(this.toastImg); this.toastImg.destroy(); this.toastImg = null; } }

  // ---------------------------------------------------------------- test hooks

  private hooks(): void {
    const w = window as unknown as Record<string, unknown>;
    w.__bb = {
      state: () => {
        const s = this.sim;
        return {
          phase: this.phase, level: this.levelN, score: this.score, hearts: this.hearts, max: this.maxHearts, won: this.won,
          clock: s?.clock ?? 0, winner: s?.winner ?? -1, progress: s ? s.builders.map((_, i) => s.progress(i)) : [],
          hero: s ? { x: s.hero.x, z: s.hero.z, carry: s.hero.carry, state: s.hero.state } : null,
          panel: !!this.panel && !this.panel.closed, purse: this.meta.purse, unlocked: this.meta.unlocked,
          run: this.runScore.save(), textures: this.textures.getTextureKeys().length,
        };
      },
      /** Straight into race n (no card, no countdown). */
      start: (n = 1) => { this.startRace(n); this.phaseT = COUNT_TIME; this.count = 3; this.go(); },
      auto: (on = true) => { if (this.sim) this.sim.autoPlayer = on; },
      /** Builder b's blueprint done but for its last `left` bricks (the finale's edge of an ending). */
      edge: (b = 0, left = 1) => this.edge(b, left),
      /** Puts the run at race n as if races 1..n-1 were won in it (for the finale and the shots). */
      runTo: (n: number) => {
        for (let k = 1; k < n; k++) { this.runScore.begin(k); this.runScore.add(200); this.runScore.clear(); }
        this.setScore(this.runScore.total);
        this.meta.unlocked = Math.max(this.meta.unlocked, n);
        this.levelN = n;
        if (this.phase === 'map') this.openMap();
      },
      unlock: (n = LEVEL_COUNT, purse = 0) => { this.meta.unlocked = n; this.meta.purse += purse; saveMeta(this.meta); if (this.phase === 'map') this.openMap(); },
      /** The hero fumbles the brick it carries (a ball's knock), for the shots. */
      fumble: () => { const s = this.sim; if (s && s.hero.carry >= 0) s.dropCarry(s.hero, 'ball'); },
      hearts: (n: number) => { this.hearts = n; this.hud.setLives(n, this.maxHearts); },
      speed: (k: number) => { this.testSpeed = k; },
      key: (code: string) => this.panel?.key(code),
      open: (which: string) => this.openForShot(which),
      stage: (n = 11, secs = 8) => this.stageShot(n, secs),
      /** Blueprint n finished, in a fixed three-quarter view (the blueprint checks). */
      bp: (n: number) => { this.closePanel(); this.sim = null; this.testSpeed = 0; this.showPlayUi(false); this.view.blueprintShot(n); },
      play: this,
    };
  }

  private edge(b: number, left: number): void {
    const s = this.sim;
    if (!s) return;
    const B = s.builders[b];
    if (B.carry >= 0) s.dropCarry(B, 'drop');
    const p = s.plots[B.plot];
    const order = p.slots.map((sl, k) => [sl.l, k] as [number, number]).sort((a, c) => a[0] - c[0] || a[1] - c[1]);
    const keep = new Set(order.slice(order.length - left).map((q) => q[1]));
    p.slots.forEach((_, k) => { p.placed[k] = !keep.has(k); p.incoming[k] = false; });
    p.count = p.slots.length - keep.size;
    p.layer = Math.min(...[...keep].map((k) => p.slots[k].l));
    this.view.refreshPlot(p.i);
  }

  private openForShot(which: string): void {
    switch (which) {
      case 'map': this.openMap(); break;
      case 'card': this.openCard(this.levelN); break;
      case 'shop': this.openShop(); break;
      case 'workshop': this.openShop(); (this.panel as ShopScreen | null)?.key('Tab'); break;
      case 'win': case 'lose': {
        this.closePanel();
        this.phase = 'summary';
        this.sim = null;
        this.showPlayUi(false);
        const win = which === 'win';
        const n = this.levelN;
        this.view.showcase(n);
        const d: SummaryData = win ? {
          n, win: true, stars: 2, fresh: 1, score: 742, purse: 34, last: false,
          lines: [
            { key: 'sTime', n: '0:41', p: fmtTime(LEVELS[n - 1].par * this.tune.par) }, { key: 'sBricks', n: 260 }, { key: 'sLayers', n: 100 },
            { key: 'sWin', n: SCORE.winBase + SCORE.winPerLevel * (n - 1) }, { key: 'sSpeed', n: 85 }, { key: 'sStuds', n: 45 },
          ],
        } : { n, win: false, stars: 0, fresh: 0, lines: [], score: 220, purse: 6, last: false, winner: this.letters(n)[1], done: 64, hearts: Math.max(1, this.hearts - 1) };
        this.panel = new SummaryScreen(this, this.host, d, () => { this.panel = null; this.openMap(); }, () => { this.panel = null; this.openMap(); });
        break;
      }
      case 'pause': this.pauseGame(); break;
    }
  }

  /** The store art's stage: the autopilot some seconds into a race, caught carrying a brick. */
  private stageShot(n: number, secs: number): void {
    this.startRace(n);
    this.phaseT = COUNT_TIME;
    this.count = 3;
    this.go();
    this.clearToasts();
    this.clearBanners();
    this.closeKeyHint();
    const s = this.sim!;
    s.autoPlayer = true;
    s.god = true;
    for (let i = 0; i < 60 * secs; i++) { s.step(NO_INPUT); this.view.sync(s, DT, s.events.splice(0)); }
    // then on until the hero carries a brick home and is out in the open
    for (let k = 0; k < 600 && !(s.hero.carry >= 0 && s.hero.z > 1.2 && s.hero.z < 3); k++) { s.step(NO_INPUT); this.view.sync(s, DT, s.events.splice(0)); }
    this.view.snap(s);
    this.view.sync(s, 0.016);
    this.hudp.update(s, this.meta.purse);
    this.testSpeed = 0;
    void POWER;
  }
}
