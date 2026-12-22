// Corner Market: the play scene. A run starts on the calendar: the player picks any unlocked day and
// the run goes on from it, day by day, to the tenth. Each day the shop opens at 9:00 and shoppers
// come in until 18:00; the day is done when the last of them has left. A shopper who runs out of
// patience leaves unhappy and costs a heart; a perfect day (three stars) gives one back. The run
// ends when the hearts are gone (a loss), or after the tenth day (a win when the run started on day
// 1; otherwise the score is banked). There is no button that ends a run on purpose (owner rule:
// no END RUN). The day's takings go into the savings, spent on upgrades between days.
//   calendar → (OPEN SHOP) the day's name → play → day done → the day-done card (UPGRADES) → next day
// The rules are sim.ts; the autopilot bot.ts; the 3D view view.ts; the HUD and the bubbles hud.ts;
// the inner screens screens.ts.
import Phaser from 'phaser';
import {
  ArcadeScene, Controls, t, isEasy, isLandscape, flash, shake, padRumble, labelAt, labelTexture, fitWidth, showKeyHelp,
  GlyphText, type LabelStyle, type KeyHelpHint,
} from '@core';
import type { World3D } from '@core/three';
import { View } from './view';
import { Sim, type SimEvent } from './sim';
import { Bot } from './bot';
import {
  DAYS, STEP, STAR_SCORE, UPGRADE_COST, CASHIER, REGISTER, cx, cz, stationSpot, displaySpot, tune as tuneOf,
  type Tune, type UpgradeId,
} from './defs';
import { loadMeta, saveMeta, DAY_COUNT, type Meta } from './meta';
import { CalendarScreen, ShopScreen, ClearScreen, Coach, TaskBar, type Panel, type ScreenHost } from './screens';
import { PlayHud, Bubbles, S_BANNER, S_BIG, S_LOSE, S_SUB, S_TOAST, S_WARN, S_POP, S_POPG, POP_GLYPHS } from './hud';
import { makeArt } from './art';

type Phase = 'map' | 'intro' | 'play' | 'done' | 'summary' | 'lost' | 'end';

const INTRO_TIME = 2.6;
/** Steps the clock may take in one frame at most (a slow frame does not leap far ahead). */
const MAX_STEPS = 5;

export class PlayScene extends ArcadeScene {
  phase: Phase = 'map';
  meta!: Meta;
  view!: View;
  /** The shop's 3D world (also found by the GPU memory check). */
  world!: World3D;
  sim: Sim | null = null;
  dayN = 1;
  /** The day this run started on (a win needs 1). */
  runStart = 1;
  tune!: Tune;
  hearts = 3;
  panel: Panel | null = null;
  private shop: ShopScreen | null = null;
  private controls!: Controls;
  private touchUi: Phaser.GameObjects.Components.Visible[] = [];
  private touchShown: boolean | null = null;
  private hudp!: PlayHud;
  private bubbles!: Bubbles;
  private host!: ScreenHost;
  private touch = false;
  private phaseT = 0;
  private acc = 0;
  private coach: Coach | null = null;
  private toastImg: Phaser.GameObjects.Image | null = null;
  private toastKey = '';
  private toastAt = new Map<string, number>();
  private bannerImgs: Phaser.GameObjects.Image[] = [];
  private keyHint: KeyHelpHint | null = null;
  private said = new Set<string>();
  /** The tutorial's arrow on the first day played for the first time. */
  private guide = false;
  /** The first day's guided task (1..3; 0 when none) and its strip. */
  private task = 0;
  private taskBar: TaskBar | null = null;
  /** A box went onto a display during the second task. */
  private putSeen = false;
  private bot: Bot | null = null;
  /** The autopilot plays the day (tests, store art, the calendar's preview). */
  auto = false;
  private lastShare = 0;
  testSpeed = 1;
  perf = { frames: 0, maxCalls: 0, maxTris: 0 };

  createGame(): void {
    this.meta = loadMeta();
    this.tune = tuneOf(isEasy());
    this.phase = 'map';
    this.sim = null;
    this.panel = null;
    this.shop = null;
    this.coach = null;
    this.phaseT = 0;
    this.acc = 0;
    this.runStart = 1;
    this.hearts = this.tune.hearts;
    this.toastImg = null;
    this.toastKey = '';
    this.toastAt = new Map();
    this.bannerImgs = [];
    this.keyHint = null;
    this.said = new Set();
    this.guide = false;
    this.task = 0;
    this.taskBar = null;
    this.putSeen = false;
    this.bot = null;
    this.auto = false;
    this.lastShare = 0;
    this.testSpeed = 1;
    this.touchShown = null;
    this.perf = { frames: 0, maxCalls: 0, maxTris: 0 };
    this.dayN = Math.min(this.meta.last, this.meta.unlocked, DAY_COUNT);
    this.touch = this.sys.game.device.input.touch;
    this.host = { sfx: (k, v) => this.sfx(k, { volume: v ?? 0.5 }), touch: this.touch };
    makeArt(this);
    this.view = new View(this);
    this.world = this.view.world;
    this.hudp = new PlayHud(this, this.hud);
    this.bubbles = new Bubbles(this);
    const { width, height } = this.scale;
    const land = isLandscape();
    this.controls = new Controls(this, {
      joystick: true, buttons: ['A'], buttonIcons: { A: 'dash' },
      buttonPos: { A: land ? [width - 116, height - 120] : [width - 108, height - 150] },
    });
    // the stick and the DASH button hide while a screen is up
    this.touchUi = this.children.list.filter((o) => (o as unknown as { depth: number }).depth === 9500) as unknown as Phaser.GameObjects.Components.Visible[];
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => this.keyDown(e));
    this.showPlayUi(false);
    this.hooks();
    this.openMap();
  }

  // ---------------------------------------------------------------- the calendar

  private showPlayUi(on: boolean): void {
    this.hudp.setVisible(on);
    this.bubbles.visible = on;
    if (!on) this.bubbles.clear();
  }

  private setTouch(on: boolean): void {
    if (on === this.touchShown) return;
    this.touchShown = on;
    for (const o of this.touchUi) {
      if (o instanceof Phaser.GameObjects.Arc && on) continue;
      o.setVisible(on);
      if (o instanceof Phaser.GameObjects.Container) for (const c of o.list) { const inp = (c as Phaser.GameObjects.Arc).input; if (inp) inp.enabled = on; }
      const inp = (o as unknown as Phaser.GameObjects.GameObject).input;
      if (inp && !(o instanceof Phaser.GameObjects.Arc)) inp.enabled = on;
    }
  }

  openMap(): void {
    this.closePanel();
    this.closeKeyHint();
    this.clearBanners();
    this.phase = 'map';
    this.showPlayUi(false);
    this.preview(this.dayN);
    this.panel = new CalendarScreen(this, this.host, this.meta, this.dayN, this.tune, {
      select: (n) => { if (n !== this.dayN || !this.sim) this.preview(n); this.dayN = n; this.meta.last = n; saveMeta(this.meta); },
      play: (n) => { this.runStart = n; this.hearts = this.tune.hearts; this.startDay(n); },
      upgrades: () => this.openShop(),
    });
  }

  /** The chosen day's shop beside the calendar, the autopilot minding it. */
  private preview(n: number): void {
    this.dayN = n;
    this.sim = new Sim(DAYS[n - 1], this.tune, this.meta.up, n);
    this.view.build(this.sim);
    this.view.mapMode = true;
    this.view.pointAt = null;
    this.bot = new Bot(0.7);
    // a few seconds in, so shoppers are already about
    for (let k = 0; k < 150; k++) { this.sim.input = this.bot.drive(this.sim, STEP); this.sim.step(); }
    this.sim.events.length = 0;
  }

  /** The upgrades, over the calendar or the day-done card. */
  private openShop(): void {
    if (this.shop) return;
    const under = this.panel;
    if (under instanceof ClearScreen) under.setShown(false);
    this.shop = new ShopScreen(this, this.host, this.meta, (id) => this.buy(id), () => {
      this.shop = null;
      if (under instanceof ClearScreen) under.setShown(true);
      else if (this.phase === 'map') this.openMap();
    });
    if (!(under instanceof ClearScreen)) { under?.close(); if (under) this.panel = null; }
  }

  private buy(id: UpgradeId): boolean {
    const lvl = this.meta.up[id], cost = UPGRADE_COST[id][lvl];
    if (cost === undefined || this.meta.savings < cost) return false;
    this.meta.savings -= cost;
    this.meta.up[id] = lvl + 1;
    saveMeta(this.meta);
    return true;
  }

  private closePanel(): void { this.panel?.close(); this.panel = null; this.shop?.close(); this.shop = null; this.coach?.close(); this.coach = null; }

  private closeKeyHint(): void { this.keyHint?.close(); this.keyHint = null; }

  // ---------------------------------------------------------------- a day

  startDay(n: number): void {
    this.closePanel();
    this.closeKeyHint();
    this.clearBanners();
    this.dayN = n;
    this.meta.last = n;
    saveMeta(this.meta);
    this.sim = new Sim(DAYS[n - 1], this.tune, this.meta.up, n);
    this.view.build(this.sim);
    this.view.mapMode = false;
    this.view.pointAt = null;
    this.bot = this.auto ? new Bot(1) : null;
    this.acc = 0;
    this.said = new Set();
    this.toastAt = new Map();
    this.lastShare = 0;
    this.guide = false;
    this.taskBar?.destroy();
    this.taskBar = null;
    this.task = 0;
    this.putSeen = false;
    this.phase = 'intro';
    this.phaseT = 0;
    this.showPlayUi(true);
    this.hud.setLevel(n);
    this.hud.setLives(this.hearts, this.tune.hearts);
    this.hudp.update(this.sim);
    this.banner(t('d' + n), S_BANNER, 300, 2300);
    this.banner(t('dayN', { n }), S_SUB, 232, 2300);
    this.banner(t('goalLine', { n: this.sim.total }), S_SUB, 372, 2300);
    this.sfx('start', { volume: 0.5 });
  }

  /** The doors open (after the day's name, and the tutorial on the very first day). */
  private open(): void {
    const n = this.dayN;
    if (n === 1 && !this.meta.tutorial && !this.auto && this.sim) {
      // the goal card, then three guided tasks while the shop clock waits
      this.guide = true;
      this.sim.hold = true;
      this.sim.calm = true;
      this.coach = new Coach(this, this.host, () => { this.coach = null; this.beginTasks(); }, () => { this.coach = null; this.endTutorial(false); });
      return;
    }
    this.letIn();
    this.showKeys();
    const f = DAYS[n - 1].fresh;
    if (f && f !== 'tutorial' && !this.meta.hints.includes(f)) {
      this.time.delayedCall(600, () => { if (this.phase === 'play' && this.dayN === n) this.toast('f_' + f, S_TOAST, 4200); });
      this.meta.hints = [...new Set([...this.meta.hints, f])];
      saveMeta(this.meta);
    }
  }

  /** The keyboard's keys along the bottom on the first play (above the task strip during the tutorial). */
  private showKeys(): void {
    if (this.keyHint) return;
    const tut = this.task > 0;
    this.keyHint = showKeyHelp(this, isLandscape() ? { maxW: 900, x: 600, bottom: tut ? 112 : 20 } : { bottom: tut ? 330 : 250 });
  }

  // ---------------------------------------------------------------- the first day's guided tasks

  private beginTasks(): void {
    this.letIn();
    this.taskBar = new TaskBar(this);
    this.setTask(1);
    this.showKeys();
  }

  private setTask(k: number): void {
    this.task = k;
    this.putSeen = false;
    this.taskBar?.set(k);
    if (k > 1) { this.sfx('star', { volume: 0.4, exact: true }); this.view.cheer(); }
    // the last task brings the first shopper in at once; they keep their patience until served
    if (k === 3) this.sim?.release();
  }

  /** Checks the guided task against what the player did (every frame of play). */
  private checkTask(): void {
    const s = this.sim;
    if (!s || !this.task) return;
    const me = s.player, z = s.zoneOf(me.x, me.z);
    if (this.task === 1 && me.n > 0 && (me.n >= s.carryCapacity || z.kind !== 'cart')) this.setTask(2);
    else if (this.task === 2 && this.putSeen && (me.n === 0 || z.kind !== 'shelf')) this.setTask(3);
  }

  /** The tutorial ends: done (the first shopper paid) or skipped on the goal card. */
  private endTutorial(done: boolean): void {
    const s = this.sim;
    this.task = 0;
    if (s) { s.hold = false; s.calm = false; }
    this.meta.tutorial = true;
    this.meta.hints = [...new Set([...this.meta.hints, 'tutorial'])];
    saveMeta(this.meta);
    if (done) {
      this.taskBar?.finish();
      this.taskBar = null;
      this.sfx('fanfare', { volume: 0.45, exact: true });
      this.toast('tutDone', S_TOAST, 4200);
    } else {
      this.taskBar?.destroy();
      this.taskBar = null;
      this.letIn();
      this.showKeys();
    }
  }

  private letIn(): void {
    this.phase = 'play';
    this.phaseT = 0;
    this.acc = 0;
    this.banner(t('openBanner'), S_BIG, 320, 1000);
    this.sfx('bell', { volume: 0.5 });
  }

  /** The tutorial arrow on the first day: the next thing to do. */
  private guideArrow(): void {
    const s = this.sim;
    if (!s || !this.guide) { this.view.pointAt = null; return; }
    const me = s.player;
    let c;
    if (this.task === 1) c = me.n > 0 && me.carry ? displaySpot(me.carry) : stationSpot(s.products[0]);
    else if (this.task === 2) c = displaySpot(me.carry ?? s.products[0]);
    else if (this.task === 3) c = CASHIER;
    else if (s.regQ.length && !s.atTill && me.n === 0) c = CASHIER;
    else if (me.n > 0 && me.carry) c = displaySpot(me.carry);
    else {
      const p = s.neediest() ?? s.products.find((q) => (s.stock.get(q) ?? 0) < s.cap * 0.5) ?? null;
      c = p ? stationSpot(p) : s.regQ.length ? CASHIER : null;
    }
    this.view.pointAt = c ? { x: cx(c), z: cz(c) } : null;
  }

  // ---------------------------------------------------------------- input

  private blocked(): boolean { return this.isOver || !!this.coach || !!this.shop || (!!this.panel && !this.panel.closed); }

  private keyDown(e: KeyboardEvent): void {
    if (this.isOver) return;
    if (this.shop && !this.shop.closed) { this.shop.key(e.code); return; }
    if (this.coach && !this.coach.closed) { this.coach.key(e.code); return; }
    if (this.panel && !this.panel.closed) { this.panel.key(e.code); return; }
  }

  // ---------------------------------------------------------------- the clock

  private stepSim(): void {
    const s = this.sim!;
    if (this.bot) s.input = this.bot.drive(s, STEP);
    else {
      const c = this.controls;
      s.input = { mx: c.axisX, mz: c.axisY, dash: c.a || c.b };
    }
    s.step();
    const evs = s.events.splice(0);
    this.view.apply(evs);
    this.handle(evs);
  }

  private handle(evs: SimEvent[]): void {
    const s = this.sim!;
    for (const e of evs) {
      switch (e.k) {
        case 'arrive': {
          const sh = s.shoppers.find((o) => o.id === e.id);
          this.sfx('bell', { volume: 0.25 });
          if (sh?.vip) { this.toastOnce('t_vip'); this.sfx('vip', { volume: 0.4 }); }
          break;
        }
        case 'take': this.sfx('take', { volume: 0.25 }); break;
        case 'want': this.toastEvery('t_want', t('t_want', { p: t('p_' + e.p) }), S_WARN, 6); this.sfx('warn', { volume: 0.35 }); break;
        case 'queue': if (!s.atTill && s.regQ.length === 1 && !s.hasSelf) this.toastEvery('t_till', t('t_till'), S_TOAST, 9); break;
        case 'scan': this.sfx('beep', { volume: 0.35 }); break;
        case 'pay': {
          this.sfx(e.vip ? 'cash' : 'coin', { volume: 0.5 });
          if (this.task === 3) this.endTutorial(true);
          const c = e.self ? { x: 9.5, z: 6.5 } : { x: cx(REGISTER), z: cz(REGISTER) };
          const q = this.view.screenOf(c.x, c.z, 1.2);
          if (q.visible) this.popText(q.x, q.y, '+' + (e.amount + e.tip), e.tip > 0 ? S_POPG : S_POP);
          break;
        }
        case 'impatient': this.sfx('warn', { volume: 0.3 }); break;
        case 'sad': this.unhappy(); break;
        case 'pick': if (e.who === 'player') this.sfx('pick', { volume: 0.4 }); break;
        case 'swap': this.toast('t_swap'); this.sfx('swap', { volume: 0.4 }); break;
        case 'stock': if (e.who === 'player') { this.sfx('put', { volume: 0.4 }); if (this.task === 2) this.putSeen = true; } break;
        case 'full': this.toastOnce('t_full'); this.sfx('deny', { volume: 0.3 }); break;
        case 'dash': this.sfx('dash', { volume: 0.4 }); padRumble(40, 0.2); break;
        case 'spill': this.toastEvery('t_spill', t('t_spill'), S_WARN, 12); this.sfx('splash', { volume: 0.45 }); break;
        case 'slip': this.toastEvery('t_slip', t('t_slip'), S_TOAST, 8); this.sfx('slip', { volume: 0.5 }); break;
        case 'clean': {
          this.sfx('wipe', { volume: 0.5 });
          const q = this.view.playerScreen();
          if (q.visible && e.bonus > 0) this.popText(q.x, q.y - 30, '+' + e.bonus, S_POPG);
          break;
        }
        case 'closing': this.banner(t('closingBanner'), S_LOSE, 320, 1500); this.sfx('closing', { volume: 0.45 }); break;
        case 'done': this.dayDone(); break;
        default: break;
      }
    }
  }

  /** A shopper left unhappy: a heart goes; with none left the run is lost. */
  private unhappy(): void {
    if (this.phase !== 'play') return;
    this.hearts = Math.max(0, this.hearts - 1);
    this.hud.setLives(this.hearts, this.tune.hearts);
    this.sfx('sad', { volume: 0.55 });
    shake(this, 0.006, 220);
    padRumble(160, 0.5);
    if (this.hearts <= 0) {
      this.phase = 'lost';
      this.closeKeyHint();
      this.view.pointAt = null;
      this.banner(t('loseHearts'), S_LOSE, 330, 1800);
      this.sfx('lose', { volume: 0.55 });
      this.endGame({ title: t('loseHearts'), delay: 1800 });
      return;
    }
    this.toast('heartLost', S_WARN, 1800);
  }

  private popText(x: number, y: number, text: string, style: LabelStyle): void {
    const g = new GlyphText(this, 0, 0, text, style, 0.5, POP_GLYPHS);
    const c = this.add.container(x, y, [g]).setDepth(8800).setScrollFactor(0).setScale(0.4);
    this.tweens.add({ targets: c, scale: 1, duration: 180, ease: 'Back.easeOut' });
    this.tweens.add({ targets: c, y: y - 56, alpha: 0, delay: 500, duration: 600, onComplete: () => c.destroy() });
  }

  private dayDone(): void {
    const s = this.sim!;
    this.phase = 'done';
    this.phaseT = 0;
    this.closeKeyHint();
    this.view.pointAt = null;
    this.guide = false;
    const perfect = s.stars() === 3;
    this.time.delayedCall(200, () => {
      this.clearBanners();
      this.sfx('fanfare', { volume: 0.6, exact: true });
      this.banner(t(perfect ? 'perfectDay' : 'dayDone'), S_BIG, 330, 1900);
      flash(this, 0xfff4d0);
      padRumble(200, 0.5);
      this.view.cheer();
    });
  }

  /** The day's score, the day-done card, then the next day (or the run's end). */
  private finishDay(): void {
    const s = this.sim!, n = this.dayN;
    this.phase = 'summary';
    this.clearBanners();
    this.showPlayUi(false);
    this.hud.setVisible(true);
    const stars = s.stars();
    const takings = Math.round(s.money);
    const score = takings + stars * STAR_SCORE;
    const best = this.meta.best[n - 1];
    const newStars = [0, 1, 2].map((i) => i < stars && i >= best.stars);
    this.addScore(score);
    const newBest = score > best.score;
    best.stars = Math.max(best.stars, stars);
    best.score = Math.max(best.score, score);
    if (n >= this.meta.unlocked) this.meta.unlocked = Math.min(DAY_COUNT + 1, n + 1);
    this.meta.last = Math.min(DAY_COUNT, n + 1);
    // the takings go into the savings (practice days in Easy too: the upgrades are not ranked)
    this.meta.savings += takings;
    saveMeta(this.meta);
    const perfect = stars === 3 && this.hearts < this.tune.hearts;
    if (stars === 3) { this.hearts = Math.min(this.tune.hearts, this.hearts + 1); this.hud.setLives(this.hearts, this.tune.hearts); }
    const last = n === DAY_COUNT;
    this.panel = new ClearScreen(this, this.host, {
      n, stars, newStars, sales: takings - s.tips, tips: s.tips, happy: s.served, total: s.total, sad: s.sad, score, run: this.score,
      saved: takings, newBest, perfect,
      note: last ? t(this.runStart === 1 ? 'cWinNote' : 'cBankNote') : undefined,
    }, () => {
      this.panel = null;
      // the grand opening is won only when the run started on day 1; a later start banks its score
      if (last) { this.phase = 'end'; this.endGame(this.runStart === 1 ? { win: true, title: t('winAll'), delay: 200 } : { banked: true, title: t('finalDone'), delay: 200 }); return; }
      this.startDay(n + 1);
    }, () => this.openShop());
  }

  /** Rewarded continue: one heart back, every shopper in the shop calmed down, the day goes on. */
  revive(): void {
    if (this.phase !== 'lost' || !this.sim) return;
    this.hearts = 1;
    this.hud.setLives(this.hearts, this.tune.hearts);
    for (const sh of this.sim.shoppers) if (sh.state !== 'sad' && sh.state !== 'leave' && sh.state !== 'out') { sh.patience = 1; sh.warned = false; }
    this.clearBanners();
    this.showPlayUi(true);
    this.phase = 'play';
    this.phaseT = 0;
    this.acc = 0;
  }

  // ---------------------------------------------------------------- per frame

  /** The core stops updateGame once a round is over; the shop keeps living under the loss banner. */
  update(time: number, delta: number): void {
    super.update(time, delta);
    if (this.isOver && this.view) this.view.sync(Math.min(delta, 50) / 1000);
  }

  updateGame(_time: number, delta: number): void {
    // real time (capped): the clock keeps its pace on a slow device
    const dt = (Math.min(Math.max(delta, this.realDelta || delta), 100) / 1000) * this.testSpeed;
    this.perf.frames++;
    this.phaseT += dt;
    const s = this.sim;
    if (this.phase === 'intro' && this.phaseT >= INTRO_TIME && !this.coach) this.open();
    if (this.phase === 'done' && this.phaseT > 2.6) this.finishDay();
    const running = (this.phase === 'play' && !this.blocked()) || (this.phase === 'map' && !this.shop) || this.phase === 'done';
    if (s && running) {
      this.acc += dt;
      let n = 0;
      while (this.acc >= STEP && n++ < MAX_STEPS * Math.max(1, Math.ceil(this.testSpeed))) {
        this.acc -= STEP;
        if (this.phase === 'map') { s.input = this.bot!.drive(s, STEP); s.step(); this.view.apply(s.events.splice(0)); if (s.state === 'done') { this.preview(this.dayN); break; } }
        else if (this.phase === 'done') { s.input = { mx: 0, mz: 0, dash: false }; s.step(); s.events.length = 0; }
        else this.stepSim();
        if (this.phase !== 'play' && this.phase !== 'map' && this.phase !== 'done') break;
      }
      if (this.acc > STEP) this.acc = STEP;
    }
    if (s && this.phase === 'play') {
      // a banner when a rush hour starts
      const share = s.dayShare;
      if (s.day.rush.some(([a]) => this.lastShare < a && share >= a)) { this.banner(t('rushBanner'), S_BIG, 320, 1200); this.sfx('rush', { volume: 0.45 }); }
      this.lastShare = share;
      if (!this.blocked()) this.checkTask();
      this.guideArrow();
      // standing at a display with the wrong boxes, or at a full one
      const me = s.player, z = s.zoneOf(me.x, me.z);
      if (z.kind === 'shelf' && z.p && me.n > 0 && !me.moving && !this.bot) {
        if (me.carry !== z.p) this.toastEvery('t_wrong', t('t_wrong', { p: t('p_' + z.p) }), S_TOAST, 4);
        else if ((s.stock.get(z.p) ?? 0) >= s.cap) this.toastEvery('t_shelfFull', t('t_shelfFull'), S_TOAST, 4);
      }
    }
    this.view.sync(dt);
    if (s && this.phase !== 'map' && this.phase !== 'summary') {
      this.hudp.update(s);
      this.bubbles.update(s, (id) => this.view.headOf(id));
    }
    this.setTouch(this.phase === 'play' && !this.blocked() && this.controls.touchUi);
    if (this.phase === 'play') {
      const st = this.world.renderer.info.render;
      this.perf.maxCalls = Math.max(this.perf.maxCalls, st.calls);
      this.perf.maxTris = Math.max(this.perf.maxTris, st.triangles);
    }
  }

  // ---------------------------------------------------------------- banners and toasts

  /** A banner's height: `y` is for portrait; landscape keeps the banners in the band above the shop. */
  private bannerY(y: number): number { return isLandscape() ? Math.round(y * 0.5) : y; }

  private banner(text: string, style: LabelStyle, y0: number, ms: number): void {
    labelTexture(this, text, style);
    const y = this.bannerY(y0);
    const img = labelAt(this, this.scale.width / 2, y, text, style).setScrollFactor(0).setDepth(9100);
    fitWidth(img, isLandscape() ? 900 : 660);
    const sc = img.scale;
    img.setScale(sc * 0.3);
    this.bannerImgs.push(img);
    this.tweens.add({ targets: img, scale: sc, duration: 320, ease: 'Back.easeOut' });
    this.tweens.add({ targets: img, alpha: 0, y: y - 30, delay: ms, duration: 380, onComplete: () => { img.destroy(); this.bannerImgs = this.bannerImgs.filter((b) => b !== img); } });
  }

  private clearBanners(): void { for (const b of this.bannerImgs) { this.tweens.killTweensOf(b); b.destroy(); } this.bannerImgs = []; }

  toast(key: string, style: LabelStyle = S_TOAST, ms = 1500): void { this.toastText(t(key), style, ms, key); }

  /** A toast shown once per day. */
  private toastOnce(key: string): void { if (this.said.has(key)) return; this.said.add(key); this.toast(key, S_TOAST, 1900); }

  /** A toast at most every `gap` seconds. */
  private toastEvery(key: string, text: string, style: LabelStyle, gap: number): void {
    const now = this.sim?.time ?? 0, at = this.toastAt.get(key);
    if (at !== undefined && now - at < gap) return;
    this.toastAt.set(key, now);
    this.toastText(text, style, 1800, key);
  }

  private toastText(text: string, style: LabelStyle, ms: number, key = text): void {
    if (key === this.toastKey && this.toastImg) return;
    this.toastKey = key;
    this.toastImg?.destroy();
    // landscape: along the bottom, between the stick's corner and the DASH button; portrait: above the controls
    const land = isLandscape();
    // above the first day's task strip while it is up
    const bar = !!this.taskBar;
    const x = this.scale.width / 2, y = this.scale.height - (land ? (bar ? 150 : 40) : (bar ? 430 : 330));
    const img = labelAt(this, x, y, text, style).setScrollFactor(0).setDepth(9100);
    fitWidth(img, land ? 760 : 680);
    const sc = img.scale;
    img.setScale(sc * 0.6);
    this.toastImg = img;
    this.tweens.add({ targets: img, scale: sc, duration: 160, ease: 'Back.easeOut' });
    this.tweens.add({ targets: img, alpha: 0, delay: ms, duration: 300, onComplete: () => { if (this.toastImg === img) { this.toastImg = null; this.toastKey = ''; } img.destroy(); } });
  }

  // ---------------------------------------------------------------- test hooks

  private hooks(): void {
    const w = window as unknown as Record<string, unknown>;
    w.__cm = {
      state: () => {
        const s = this.sim;
        return {
          phase: this.phase, day: this.dayN, runStart: this.runStart, score: this.score, hearts: this.hearts, unlocked: this.meta.unlocked,
          savings: this.meta.savings, up: { ...this.meta.up }, over: this.isOver, auto: this.auto,
          sim: s ? {
            state: s.state, time: s.time, money: s.money, potential: s.potential, served: s.served, sad: s.sad, total: s.total, stars: s.stars(),
            shoppers: s.shoppers.length, regQ: s.regQ.length, player: { x: s.player.x, z: s.player.z, carry: s.player.carry, n: s.player.n },
            stock: Object.fromEntries(s.stock), spills: s.spills.length,
          } : null,
          tune: { ...this.tune }, textures: this.textures.getTextureKeys().length, perf: { ...this.perf },
          panel: this.panel && !this.panel.closed ? this.panel.constructor.name : null, shop: !!this.shop, coach: !!this.coach, task: this.task,
        };
      },
      /** Starts day n (a run from `from`, default n) and skips its name and the tutorial. */
      start: (n = 1, from?: number) => {
        this.meta.tutorial = true;
        this.runStart = from ?? n;
        this.hearts = this.tune.hearts;
        this.startDay(n);
        this.phaseT = INTRO_TIME;
      },
      /** The autopilot plays (on) or the player does (off). */
      auto: (on = true) => { this.auto = on; this.bot = on ? new Bot(1) : null; },
      /** Runs the day `sec` seconds on at once with the autopilot (the finale's edge, the store art). */
      ffwd: (sec: number) => {
        const s = this.sim;
        if (!s || this.phase !== 'play') return;
        const bot = this.bot ?? new Bot(1);
        const steps = Math.round(sec / STEP);
        for (let k = 0; k < steps && s.state !== 'done' && this.phase === 'play'; k++) {
          s.input = bot.drive(s, STEP);
          s.step();
          const evs = s.events.splice(0);
          if (evs.some((e) => e.k === 'sad' || e.k === 'done')) { this.view.apply(evs); this.handle(evs); }
        }
      },
      /** Every shopper in the shop at the end of their patience (the finale's loss edge). */
      impatient: () => { for (const sh of this.sim?.shoppers ?? []) if (sh.state === 'wait' || sh.state === 'queue' || sh.state === 'toQueue') sh.patience = 0.004; },
      hearts: (n: number) => { this.hearts = n; this.hud.setLives(n, this.tune.hearts); },
      speed: (k: number) => { this.testSpeed = k; },
      meta: (m: Partial<Meta>) => { Object.assign(this.meta, m); saveMeta(this.meta); },
      key: (code: string) => this.keyDown({ code } as KeyboardEvent),
      open: (which: string) => this.openForShot(which),
      /** The store art's stage: day n, `sec` seconds in, the autopilot at work. */
      stage: (n = 6, sec = 40) => {
        this.meta.tutorial = true;
        this.auto = true;
        this.runStart = n;
        this.startDay(n);
        this.phaseT = INTRO_TIME;
        this.open();
        this.clearBanners();
        (w.__cm as { ffwd: (s: number) => void }).ffwd(sec);
        this.clearBanners();
        this.closeKeyHint();
        this.toastImg?.destroy();
        this.toastImg = null;
      },
      play: this,
    };
  }

  private openForShot(which: string): void {
    switch (which) {
      case 'map': this.openMap(); break;
      case 'shop': this.openShop(); break;
      case 'coach': this.coach?.close(); this.coach = null; this.meta.tutorial = false; this.startDay(1); this.phaseT = INTRO_TIME; break;
      case 'clear':
        this.closePanel();
        this.phase = 'summary'; this.showPlayUi(false); this.hud.setVisible(true);
        this.panel = new ClearScreen(this, this.host, { n: this.dayN, stars: 3, newStars: [false, true, true], sales: 412, tips: 96, happy: 14, total: 14, sad: 0, score: 598, run: 2140, saved: 508, newBest: true, perfect: true }, () => { this.panel = null; }, () => this.openShop());
        break;
      case 'pause': this.pauseGame(); break;
    }
  }
}

