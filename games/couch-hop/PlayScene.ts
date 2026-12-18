// Couch Hop: the play scene. A run starts on the home map; the player hops a room from its bed to
// its door without touching the glowing floor. Touching it costs a heart and hops the hero back to
// the last safe perch. A cleared room adds to the run's score once (a replay adds only what beats
// it), gives a heart back and saves the run; the run ends when the hearts run out (a loss) or when
// the last room, the Villa's Grand Hall, is cleared (CELEBRATE!: the win).
//   map → (HOP IN!) intro sweep from the door to the hero → play → clear (the family cheers) → card → map
// The sim runs at a fixed 60 Hz (sim.ts); the view draws it (view.ts); the HUD and the touch button
// are hud.ts; the inner screens screens.ts.
import Phaser from 'phaser';
import {
  ArcadeScene, Controls, t, isEasy, isLandscape, flash, padRumble, labelAt, labelTexture, fitWidth, showKeyHelp, Para,
  type LabelStyle, type KeyHelpHint,
} from '@core';
import { THREE, type World3D } from '@core/three';
import { View } from './view';
import { Sim, NO_INPUT, buildLevel, type Input, type SimEvent } from './sim';
import { Bot } from './bot';
import { ROOMS, ROOM_COUNT } from './rooms';
import { DT, SCORE, TUNING, HERO_H, type Tune } from './defs';
import { loadMeta, saveMeta, loadRun, saveRun, clearRun, type Meta, type RunSave } from './meta';
import { MapScreen, ClearScreen, ResumeCard, LAYOUT, type Panel, type ScreenHost, type ClearData } from './screens';
import { PlayHud, JumpButton, S_BANNER, S_BIG, S_SUB, S_TOAST, S_HOT, S_WARN, S_GOOD, toastW, roomLabel, fmtTime } from './hud';
import { RunScore } from './runscore';

type Phase = 'map' | 'intro' | 'play' | 'clear' | 'card' | 'out' | 'end';

const INTRO_TIME = 1.9;
const CLEAR_TIME = 2.4;

export class PlayScene extends ArcadeScene {
  phase: Phase = 'map';
  meta!: Meta;
  view!: View;
  /** The room's 3D world (also found by the GPU memory check). */
  world!: World3D;
  sim: Sim | null = null;
  roomN = 1;
  private tune!: Tune;
  private controls!: Controls;
  private jumpBtn!: JumpButton;
  private hudp!: PlayHud;
  private panel: Panel | null = null;
  private host!: ScreenHost;
  private touch = false;
  private acc = 0;
  private phaseT = 0;
  private prevT = 0;
  private bot: Bot | null = null;
  /** Hearts carried through the run. */
  hearts = 3;
  maxHearts = 3;
  /** The furthest room this run may play. */
  next = 1;
  /** Teddy bits found in this run, per room. */
  private runTeddies: number[] = [];
  private runScore = new RunScore();
  /** The room's points so far (cookies and teddies as they are taken). */
  private points = 0;
  private bannerImgs: Phaser.GameObjects.Image[] = [];
  private toastImg: Phaser.GameObjects.Image | Para | null = null;
  private toastQueue: { text: string; style: LabelStyle; ms: number; para: boolean }[] = [];
  private toastT = 0;
  private keyHint: KeyHelpHint | null = null;
  private keyHelpShown = false;
  private pressed = false;
  testSpeed = 1;
  private firstFrame = true;

  createGame(): void {
    this.meta = loadMeta();
    this.meta.runs++;
    saveMeta(this.meta);
    this.tune = isEasy() ? TUNING.easy : TUNING.normal;
    this.maxHearts = this.tune.hearts;
    this.phase = 'map';
    this.sim = null;
    this.bot = null;
    this.panel = null;
    this.acc = 0;
    this.phaseT = 0;
    this.points = 0;
    this.bannerImgs = [];
    this.toastImg = null;
    this.toastQueue = [];
    this.toastT = 0;
    this.keyHint = null;
    this.keyHelpShown = false;
    this.pressed = false;
    this.testSpeed = 1;
    this.firstFrame = true;
    this.newRun();
    this.touch = this.sys.game.device.input.touch;
    this.host = { sfx: (k, v) => this.sfx(k, { volume: v ?? 0.5 }), touch: this.touch };
    this.view = new View(this);
    this.world = this.view.world;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.view.dispose());
    this.controls = new Controls(this, { joystick: true });
    const W = this.scale.width, H = this.scale.height;
    this.jumpBtn = isLandscape() ? new JumpButton(this, W - 130, H - 130, 86) : new JumpButton(this, W - 128, H - 190, 90);
    this.hudp = new PlayHud(this, this.hud);
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (this.panel && !this.panel.closed) { this.panel.key(e.code); return; }
      if (this.phase === 'intro' && (e.code === 'Space' || e.code === 'Enter') && this.phaseT > 0.3) this.phaseT = INTRO_TIME;
    });
    this.showPlayUi(false);
    this.hooks();
    // a saved run: CONTINUE or NEW RUN over the map
    const save = loadRun();
    this.openMap();
    if (save) this.offerResume(save);
  }

  // ---------------------------------------------------------------- the run

  private newRun(): void {
    this.hearts = this.maxHearts;
    this.next = 1;
    this.roomN = 1;
    this.runTeddies = new Array(ROOM_COUNT).fill(0);
    this.runScore.reset();
    this.setScore(0);
  }

  private offerResume(save: RunSave): void {
    const map = this.panel;
    this.panel = new ResumeCard(this, this.host, save, (keep) => {
      this.panel = map;
      if (keep) {
        this.hearts = Math.max(1, Math.min(this.maxHearts, save.hearts));
        this.next = save.next;
        this.roomN = save.next;
        this.runTeddies = Array.from({ length: ROOM_COUNT }, (_, i) => Math.max(0, Math.min(7, Math.floor(Number(save.teddies[i]) || 0))));
        this.runScore.restore(save);
        this.setScore(save.score);
      } else {
        clearRun();
        this.newRun();
      }
      this.openMap();
    });
  }

  private saveRunNow(): void {
    saveRun({ next: this.next, score: this.score, hearts: this.hearts, teddies: [...this.runTeddies], ...this.runScore.save() });
  }

  // ---------------------------------------------------------------- the map

  private showPlayUi(on: boolean): void {
    this.hudp.setVisible(on);
    this.jumpBtn.setVisible(on && this.touch);
  }

  /** Where the map's room preview sits on the screen. */
  private previewRegion(): { cx: number; cy: number; w: number } {
    const W = this.scale.width, m = LAYOUT().map;
    if (isLandscape()) { const x0 = m.x + m.w / 2 + 10; return { cx: (x0 + W) / 2, cy: this.scale.height / 2 + 10, w: W - x0 }; }
    const y1 = m.y - m.h / 2 - 10;
    return { cx: W / 2, cy: y1 / 2 + 10, w: W };
  }

  openMap(): void {
    this.closePanel();
    this.closeKeyHint();
    this.clearBanners();
    this.clearToasts();
    this.phase = 'map';
    this.showPlayUi(false);
    this.roomN = Math.max(1, Math.min(this.next, this.roomN));
    this.preview(this.roomN);
    this.panel = new MapScreen(this, this.host, this.meta, {
      next: this.next, teddies: this.runTeddies, cleared: (n) => this.runScore.cleared(n), score: this.score, parK: this.tune.par,
    }, this.roomN, {
      select: (n) => { if (n !== this.roomN || !this.sim) this.preview(n); },
      play: (n) => this.startRoom(n),
    });
  }

  /** The chosen room live beside (landscape) or above (portrait) the map, the hero idling on its bed. */
  private preview(n: number): void {
    this.roomN = n;
    this.sim = new Sim(buildLevel(ROOMS[n - 1]), this.tune, this.hearts);
    this.sim.god = true;
    this.view.build(this.sim);
    this.view.preview(this.sim, this.phaseT, this.previewRegion(), true);
    this.bot = null;
  }

  private closePanel(): void { this.panel?.close(); this.panel = null; }
  private closeKeyHint(): void { this.keyHint?.close(); this.keyHint = null; }

  // ---------------------------------------------------------------- a room

  startRoom(n: number): void {
    this.closePanel();
    this.closeKeyHint();
    this.clearBanners();
    this.clearToasts();
    this.roomN = n;
    this.view.centre();
    this.sim = new Sim(buildLevel(ROOMS[n - 1]), this.tune, this.hearts);
    this.view.build(this.sim);
    this.view.warm();
    // the intro: from the door (the family waiting) over to the hero on the bed
    const L = this.sim.level, g = L.goal;
    const door = new THREE.Vector3((g.x0 + g.x1) / 2, 0.8, (g.z0 + g.z1) / 2);
    this.view.freeCam(door.clone().add(new THREE.Vector3(0, isLandscape() ? 3.2 : 4.4, isLandscape() ? 5.2 : 7)), door, true);
    this.points = 0;
    this.runScore.begin(n);
    this.bot = null;
    this.phase = 'intro';
    this.phaseT = 0;
    this.acc = 0;
    this.pressed = false;
    this.showPlayUi(true);
    this.jumpBtn.setVisible(false);
    this.hud.setLevel(n);
    this.hud.setLives(this.hearts, this.maxHearts);
    this.banner(t('r' + n), S_BANNER, 300, INTRO_TIME * 1000 - 300);
    this.banner(roomLabel(n), S_SUB, 372, INTRO_TIME * 1000 - 300);
    this.sfx('start', { volume: 0.5 });
  }

  private go(): void {
    this.phase = 'play';
    this.phaseT = 0;
    this.view.follow();
    this.showPlayUi(true);
    this.sfx('go', { volume: 0.45 });
    // desktop, once per run: the keys along the bottom for the first seconds
    if (!this.keyHelpShown) { this.keyHelpShown = true; this.keyHint = showKeyHelp(this); }
    // what is new in this room, taught once
    const room = ROOMS[this.roomN - 1];
    const keys = [...(this.roomN === 1 ? ['goal'] : []), ...(room.learn ?? [])].filter((k) => !this.meta.learnt.includes(k));
    for (const k of keys) this.queueToast(t(k === 'goal' ? 'goalHint' : 'l_' + k), S_TOAST, 3600, true);
    if (keys.length) { this.meta.learnt = [...new Set([...this.meta.learnt, ...keys])]; saveMeta(this.meta); }
  }

  // ---------------------------------------------------------------- per frame

  updateGame(_time: number, delta: number): void {
    const dt = Math.min(0.1, delta / 1000) * this.testSpeed;
    // the core shows its HUD after createGame: the map keeps it hidden
    if (this.firstFrame) { this.firstFrame = false; if (this.phase === 'map') this.showPlayUi(false); }
    this.phaseT += dt;
    this.toasts(dt);
    if (this.jumpBtn.take() || this.controls.justA()) this.pressed = true;
    const s = this.sim;
    if (!s) return;
    if (this.phase === 'intro') {
      if (this.pressed && this.phaseT > 0.3) this.phaseT = INTRO_TIME;
      this.pressed = false;
      if (this.phaseT > 0.75) this.view.follow();
      if (this.phaseT >= INTRO_TIME) this.go();
    }
    if (this.phase === 'map') {
      this.pressed = false;
      s.step(NO_INPUT);
      s.events.length = 0;
      this.view.preview(s, this.phaseT, this.previewRegion());
      this.view.sync(s, dt);
      return;
    }
    let evs: SimEvent[] = [];
    this.acc += dt;
    let first = true;
    while (this.acc >= DT) {
      this.acc -= DT;
      const inp = this.phase === 'play' ? (this.bot ? this.bot.input() : this.readInput(first)) : NO_INPUT;
      first = false;
      s.step(inp);
      if (s.events.length) { evs = evs.concat(s.events); this.handle(s.events, s); s.events.length = 0; }
    }
    this.view.sync(s, dt, evs);
    if (this.phase === 'clear') {
      this.view.cheer(this.phaseT);
      if (this.phaseT > CLEAR_TIME) this.finishRoom();
    }
    if (this.phase === 'play' || this.phase === 'intro' || this.phase === 'clear' || this.phase === 'out') {
      const par = ROOMS[this.roomN - 1].par * this.tune.par;
      this.hudp.update(s.s.teddies, s.s.clock, par, this.time.now);
    }
  }

  private readInput(first: boolean): Input {
    const c = this.controls;
    const inp: Input = { x: c.axisX, z: c.axisY, jump: c.a || this.jumpBtn.held, jumpPressed: first && this.pressed };
    if (first) this.pressed = false;
    return inp;
  }

  // ---------------------------------------------------------------- what happened

  private heroAt(): { x: number; y: number } { return this.view.heroScreen(this.sim!); }

  private handle(evs: SimEvent[], s: Sim): void {
    for (const e of evs) {
      switch (e.e) {
        case 'jump': this.sfx(e.bed ? 'bed' : 'jump', { volume: e.bed ? 0.5 : 0.35 }); break;
        case 'land':
          if (e.v > 4) this.sfx('land', { volume: Math.min(0.6, 0.15 + e.v * 0.04) });
          if (e.v > 9) { this.view.shake(0.12); padRumble(60, 0.3); }
          break;
        case 'bed': this.sfx('bed', { volume: e.held ? 0.6 : 0.45 }); padRumble(50, 0.25); break;
        case 'soft': this.sfx('soft', { volume: 0.45 }); break;
        case 'cookie': {
          this.sfx('cookie', { volume: 0.35 });
          this.gain(SCORE.cookie, this.view.toScreen(s.level.cookies[e.i].x, s.level.cookies[e.i].y, s.level.cookies[e.i].z));
          break;
        }
        case 'teddy': {
          const p = s.level.teddies[e.i];
          this.sfx('teddy', { volume: 0.6 });
          this.gain(SCORE.teddy, this.view.toScreen(p.x, p.y + 0.6, p.z));
          if (s.teddyCount === 3) this.banner(t('allTeddies'), S_GOOD, 420, 1300);
          padRumble(80, 0.35);
          break;
        }
        case 'hot': {
          this.hearts = s.s.hearts;
          this.hud.setLives(this.hearts, this.maxHearts);
          this.sfx('hot', { volume: 0.65 });
          flash(this, 0xff7a2a, 140, 0.3);
          this.view.shake(0.25);
          padRumble(160, 0.6);
          const p = this.heroAt();
          this.pop(t('hotFeet'), S_HOT, p.x, p.y - 30);
          if (this.hearts === 1 && !s.god) this.banner(t('lastHeart'), S_WARN, 420, 1300);
          break;
        }
        case 'hop': this.sfx('hop', { volume: 0.4 }); break;
        case 'safe': this.sfx('safe', { volume: 0.3 }); break;
        case 'shake': this.sfx('creak', { volume: 0.45 }); break;
        case 'crumble': this.sfx('crumble', { volume: 0.55 }); break;
        case 'back': this.sfx('back', { volume: 0.25 }); break;
        case 'clear': this.cleared(); break;
        case 'out': this.out(); break;
      }
    }
  }

  /** Points in the current room: the run's score gains what beats the room's best in this run. */
  private gain(n: number, at?: { x: number; y: number }): void {
    this.points += n;
    const more = this.runScore.add(n);
    if (more > 0) this.addScore(more, at?.x, at?.y);
  }

  private cleared(): void {
    this.phase = 'clear';
    this.phaseT = 0;
    this.jumpBtn.setVisible(false);
    this.closeKeyHint();
    this.clearToasts();
    this.sfx('clear', { volume: 0.6 });
    this.banner(t('roomClear'), S_BIG, 330, CLEAR_TIME * 1000 - 300);
    padRumble(200, 0.5);
  }

  private out(): void {
    this.phase = 'out';
    this.phaseT = 0;
    this.jumpBtn.setVisible(false);
    this.closeKeyHint();
    this.clearToasts();
    clearRun();
    this.sfx('lose', { volume: 0.6 });
    this.banner(t('loseHearts'), S_BANNER, 330, 1500);
    this.endGame({ title: t('loseHearts'), delay: 1500 });
  }

  /** The room's bonuses, its best, the run saved, then the card. */
  private finishRoom(): void {
    const s = this.sim!, n = this.roomN, room = ROOMS[n - 1];
    this.phase = 'card';
    this.clearBanners();
    this.showPlayUi(false);
    const par = room.par * this.tune.par;
    const time = s.s.clock;
    const timeBonus = Math.max(0, Math.round((par - time) * SCORE.perSecond));
    const cool = s.s.hot === 0 ? SCORE.cool : 0;
    const teddies = s.teddyCount, cookies = s.cookieCount;
    this.gain(SCORE.clear + timeBonus + cool);
    const firstClear = !this.runScore.cleared(n);
    this.runScore.clear();
    const bits = s.s.teddies.reduce((m, on, i) => m | (on ? 1 << i : 0), 0);
    const best = this.meta.best[n - 1];
    const fresh = s.s.teddies.map((on, i) => on && !((best.teddies >> i) & 1));
    const newBest = this.points > best.score;
    best.teddies |= bits;
    if (newBest) best.score = this.points;
    saveMeta(this.meta);
    this.runTeddies[n - 1] |= bits;
    // a first clear in this run gives a heart back and opens the next room
    if (firstClear && this.hearts < this.maxHearts) { this.hearts++; this.hud.setLives(this.hearts, this.maxHearts); this.banner(t('heartBack'), S_GOOD, 420, 1200); this.sfx('heart', { volume: 0.5 }); }
    const last = n === ROOM_COUNT;
    if (n === this.next && !last) this.next = n + 1;
    if (!last) this.saveRunNow();
    const d: ClearData = {
      n, got: [...s.s.teddies], fresh, time, par,
      lines: [
        { key: 'cTime', n: fmtTime(time), p: fmtTime(par) },
        { key: 'cRoom', n: SCORE.clear },
        { key: 'cTeddies', n: teddies * SCORE.teddy },
        { key: 'cCookies', n: cookies * SCORE.cookie },
        { key: 'cSpeed', n: timeBonus },
        { key: 'cCool', n: cool },
      ],
      score: this.points,
      newBest,
      counted: this.runScore.replay ? this.runScore.gained : undefined,
      last,
    };
    this.panel = new ClearScreen(this, this.host, d, () => { this.panel = null; this.startRoom(n); }, () => {
      this.panel = null;
      if (last) { this.celebrate(); return; }
      this.roomN = Math.min(ROOM_COUNT, n + 1);
      this.openMap();
    });
  }

  /** The last room cleared: every heart left is worth a bonus, then the win. */
  private celebrate(): void {
    if (this.phase === 'end') return;
    this.phase = 'end';
    clearRun();
    const bonus = this.hearts * SCORE.heart;
    if (bonus > 0) this.addScore(bonus, this.scale.width / 2, this.scale.height / 2);
    this.sfx('clear', { volume: 0.6 });
    this.hudp.setVisible(true);
    this.endGame({ win: true, title: t('winAll'), delay: 600 });
  }

  // ---------------------------------------------------------------- banners and toasts

  /** A banner's height: `y` is for portrait; landscape keeps the banners in the band above the hero. */
  private bannerY(y: number): number { return isLandscape() ? Math.round(y * 0.6) : y; }

  private banner(text: string, style: LabelStyle, y0: number, ms: number): void {
    labelTexture(this, text, style);
    const y = this.bannerY(y0);
    const img = fitWidth(labelAt(this, this.scale.width / 2, y, text, style).setScrollFactor(0).setDepth(9100), this.scale.width - 80);
    const sc = img.scale;
    img.setScale(sc * 0.3);
    this.bannerImgs.push(img);
    this.tweens.add({ targets: img, scale: sc, duration: 320, ease: 'Back.easeOut' });
    this.tweens.add({ targets: img, alpha: 0, y: y - 30, delay: ms, duration: 360, onComplete: () => { img.destroy(); this.bannerImgs = this.bannerImgs.filter((b) => b !== img); } });
  }

  private clearBanners(): void { for (const b of this.bannerImgs) { this.tweens.killTweensOf(b); b.destroy(); } this.bannerImgs = []; }

  /** A word rising over the hero. */
  private pop(text: string, style: LabelStyle, x: number, y: number): void {
    const img = labelAt(this, Phaser.Math.Clamp(x, 200, this.scale.width - 200), Math.max(160, y), text, style).setScrollFactor(0).setDepth(9100);
    const sc = img.scale;
    img.setScale(sc * 0.4);
    this.tweens.add({ targets: img, scale: sc, duration: 200, ease: 'Back.easeOut' });
    this.tweens.add({ targets: img, y: img.y - 60, alpha: 0, delay: 650, duration: 450, onComplete: () => img.destroy() });
  }

  private queueToast(text: string, style: LabelStyle, ms: number, para = false): void { this.toastQueue.push({ text, style, ms, para }); }

  private toasts(dt: number): void {
    if (this.phase !== 'play') return;
    this.toastT -= dt;
    if (this.toastT > 0 || !this.toastQueue.length) return;
    const q = this.toastQueue.shift()!;
    this.toastT = q.ms / 1000 + 0.5;
    this.toastImg?.destroy();
    const land = isLandscape();
    const y = this.scale.height - (land ? (this.touch ? 120 : 150) : this.touch ? 380 : 170);
    let img: Phaser.GameObjects.Image | Para;
    if (q.para) {
      const p = new Para(this, this.scale.width / 2, y, q.text, q.style, toastW(), 0.5);
      p.y = y - p.textHeight / 2;
      img = p.setScrollFactor(0).setDepth(9100);
    } else img = fitWidth(labelAt(this, this.scale.width / 2, y, q.text, q.style).setScrollFactor(0).setDepth(9100), land ? (this.touch ? 680 : 900) : 680);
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
    w.__ch = {
      state: () => {
        const s = this.sim;
        return {
          phase: this.phase, room: this.roomN, next: this.next, score: this.score, hearts: this.hearts, max: this.maxHearts,
          hero: s ? { ...s.hero } : null, teddies: s?.teddyCount ?? 0, cookies: s?.cookieCount ?? 0, clock: s?.s.clock ?? 0,
          hot: s?.s.hot ?? 0, panel: !!this.panel && !this.panel.closed, textures: this.textures.getTextureKeys().length,
          run: this.runScore.save(), meta: this.meta,
        };
      },
      start: (n = 1) => { this.startRoom(n); this.phaseT = INTRO_TIME; },
      god: (on = true) => { if (this.sim) this.sim.god = on; },
      auto: (on = true) => { this.bot = on && this.sim ? new Bot(this.sim) : null; },
      /** Puts the run at room `n` as if rooms 1..n-1 were cleared in it (for the finale and the shots). */
      runTo: (n: number) => {
        for (let k = 1; k < n; k++) { this.runScore.begin(k); this.runScore.clear(); this.runTeddies[k - 1] = 7; }
        this.next = n; this.roomN = n;
        if (this.phase === 'map') this.openMap();
      },
      hearts: (n: number) => { this.hearts = n; if (this.sim) this.sim.s.hearts = n; this.hud.setLives(n, this.maxHearts); },
      /** Drops the hero onto the floor where it stands. */
      floor: () => { const h = this.sim?.hero; if (h && h.state === 'play') { h.y = 0.3; h.vy = -2; h.grounded = false; h.support = -1; h.x = Math.max(0.5, h.x); } },
      speed: (k: number) => { this.testSpeed = k; },
      key: (code: string) => this.panel?.key(code),
      open: (which: string) => this.openForShot(which),
      stage: (n = 8, secs = 3) => this.stageShot(n, secs),
      play: this,
    };
  }

  private openForShot(which: string): void {
    switch (which) {
      case 'map': this.openMap(); break;
      case 'resume': this.offerResume({ next: 5, score: 2840, hearts: 2, teddies: [7, 5, 7, 3], best: [[1, 700], [2, 600], [3, 800], [4, 740]], done: [1, 2, 3, 4] }); break;
      case 'clear': {
        this.closePanel();
        this.phase = 'card';
        this.showPlayUi(false);
        this.panel = new ClearScreen(this, this.host, {
          n: this.roomN, got: [true, true, false], fresh: [false, true, false], time: 23.4, par: 30, score: 726, newBest: true, last: false,
          lines: [
            { key: 'cTime', n: '0:23', p: '0:30' }, { key: 'cRoom', n: SCORE.clear }, { key: 'cTeddies', n: 200 },
            { key: 'cCookies', n: 60 }, { key: 'cSpeed', n: 66 }, { key: 'cCool', n: SCORE.cool },
          ],
        }, () => { this.panel = null; }, () => { this.panel = null; this.openMap(); });
        break;
      }
      case 'pause': this.pauseGame(); break;
    }
  }

  /** The store art's stage: the autopilot a few seconds into a room, caught in the air. */
  private stageShot(n: number, secs: number): void {
    this.startRoom(n);
    this.phaseT = INTRO_TIME;
    this.go();
    this.clearToasts();
    this.clearBanners();
    this.closeKeyHint();
    const s = this.sim!;
    s.god = true;
    this.bot = new Bot(s);
    let i = 0;
    for (; i < 60 * secs && s.hero.state === 'play'; i++) { s.step(this.bot.input()); s.events.length = 0; }
    // then on to the next jump, caught just before its top
    const top = (): boolean => !s.hero.grounded && s.hero.vy > 0 && s.hero.vy < 2.5;
    let k = 0;
    // a high one (off a bed) if one comes soon, else the next jump
    for (; k < 600 && s.hero.state === 'play' && !(top() && s.hero.y > 2.6); k++) { s.step(this.bot.input()); s.events.length = 0; }
    for (; k < 1200 && s.hero.state === 'play' && !top(); k++) { s.step(this.bot.input()); s.events.length = 0; }
    this.view.snap(s);
    this.view.sync(s, 0.25);
    this.bot = null;
    this.testSpeed = 0;
    void HERO_H;
  }
}
