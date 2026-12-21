// Skate Street: the play scene. One scene holds a whole run:
//   map    the street map (screens.ts) over the live street: TOUR | ENDLESS, the course, RIDE;
//   intro  the course's name, READY, GO (a tap or Space skips it);
//   play   the ride: the simulation (sim.ts) at fixed steps, its events turned into sounds, sparks,
//          dust, banners, praise words, a slow-motion beat on big landings and shake on bails;
//   finish the rider rolls through the finish arch, the passers-by cheer;
//   clear  the course-clear card, then the next course of the run (or the map);
//   end    the run is over (all boards gone, or the tour's last course done): the result screen.
// The tour's run score is earned once per course: each course counts with the best this run rode
// it, so a replay only adds what beats it. The endless street ends only when the boards run out.
import Phaser from 'phaser';
import {
  ArcadeScene, Controls, StickDir, t, isEasy, isLandscape, labelAt, labelTexture, fitWidth, showKeyHelp, padRumble, flash,
  type EndOptions, type LabelStyle, type KeyHelpHint,
} from '@core';
import { playerCharacter3d } from '@core/three';
import { COURSES, COURSE_COUNT, SCORE, STEP, TUNING, clamp, type Tune } from './defs';
import { Sim, NO_INPUT, type Input, type SimEvent } from './sim';
import { Bot, SKILL } from './bot';
import { View } from './view';
import { poseOf } from './rider';
import { loadMeta, saveMeta, type Meta } from './meta';
import { MapScreen, ClearScreen, CoachCard, COACH_STEPS, setStickerCount, type Panel, type ScreenHost, type RunInfo } from './screens';
import { PlayHud, TouchPad, courseLine, S_BANNER, S_SUB, S_PRAISE, S_BAIL, S_CALL, S_POP } from './hud';
import { makeLoops, Loop } from './audio';
import { Course } from './course';

type Phase = 'map' | 'intro' | 'play' | 'finish' | 'clear' | 'end';
type Mode = 'tour' | 'endless';

const INTRO_T = 1.7;
const FINISH_T = 2.4;
/** Endless: a call every this many metres (the street speeds up). */
const ENDLESS_CALL_M = 500;

export class PlayScene extends ArcadeScene {
  meta!: Meta;
  tune!: Tune;
  view!: View;
  /** The 3D world (the GPU memory check finds the renderer through it). */
  world!: View['world'];
  sim!: Sim;
  phase: Phase = 'map';
  mode: Mode = 'tour';
  courseN = 1;
  runStart = 1;
  private runBest: number[] = [];
  private runDone: number[] = [];
  private runHigh = 0;
  private carry = 3;
  private phaseT = 0;
  private panel: Panel | null = null;
  private coach: CoachCard | null = null;
  private coachWait: string | null = null;
  private coachHold = 0;
  private hudp!: PlayHud;
  private pad: TouchPad | null = null;
  private controls!: Controls;
  private stick!: StickDir;
  private host!: ScreenHost;
  private touch = false;
  private q = { left: false, right: false, ollie: false, trick: false };
  private held!: Record<'K' | 'S' | 'DOWN', Phaser.Input.Keyboard.Key>;
  private acc = 0;
  private slowT = 0;
  private testSpeed = 1;
  private bot: Bot | null = null;
  private previewBot: Bot | null = null;
  private banners: Phaser.GameObjects.GameObject[] = [];
  private speedLines!: Phaser.GameObjects.Graphics;
  private roll: Loop | null = null;
  private grindL: Loop | null = null;
  private ledgeL: Loop | null = null;
  private keyHint: KeyHelpHint | null = null;
  private keysShown = false;
  private pushT = 0;
  private cheerT = 0;
  private lastDistrict = '';
  private nextCall = ENDLESS_CALL_M;
  private lastLives = 0;
  private seedN = 1;
  perf = { frames: 0, maxCalls: 0, maxTris: 0 };

  createGame(): void {
    this.meta = loadMeta();
    this.tune = isEasy() ? TUNING.easy : TUNING.normal;
    this.phase = 'map';
    this.mode = this.meta.mode;
    this.courseN = Math.min(this.meta.last, this.meta.unlocked, COURSE_COUNT);
    this.runStart = 1;
    this.runBest = [];
    this.runDone = [];
    this.runHigh = 0;
    this.carry = this.tune.boards;
    this.phaseT = 0;
    this.panel = null;
    this.coach = null;
    this.coachWait = null;
    this.coachHold = 0;
    this.acc = 0;
    this.slowT = 0;
    this.testSpeed = 1;
    this.bot = null;
    this.banners = [];
    this.keyHint = null;
    this.keysShown = false;
    this.pushT = 0;
    this.cheerT = 0;
    this.perf = { frames: 0, maxCalls: 0, maxTris: 0 };
    this.q = { left: false, right: false, ollie: false, trick: false };
    this.touch = this.sys.game.device.input.touch;
    this.host = { sfx: (k, v) => this.sfx(k, { volume: v ?? 0.5 }), touch: this.touch };
    for (let n = 1; n <= COURSE_COUNT; n++) setStickerCount(n, new Course(n, 1).stickerCount);
    makeLoops(this.game);

    this.sim = this.previewSim();
    this.view = new View(this, { districtAt: (d) => this.sim.course.districtAt(d), finishAt: this.sim.length });
    this.view.addRider(playerCharacter3d());
    this.world = this.view.world;
    this.previewBot = new Bot(this.sim, SKILL.good, this.seedN);
    this.speedLines = this.add.graphics().setScrollFactor(0).setDepth(20);
    this.hudp = new PlayHud(this, this.hud);
    this.controls = new Controls(this, { joystick: true });
    this.stick = new StickDir(this.controls);
    if (this.controls.touchUi) this.pad = new TouchPad(this);
    this.roll = new Loop(this, 'roll-loop');
    this.grindL = new Loop(this, 'grind-loop');
    this.ledgeL = new Loop(this, 'ledge-loop');
    const kb = this.input.keyboard!;
    this.held = kb.addKeys('K,S,DOWN', false) as Record<'K' | 'S' | 'DOWN', Phaser.Input.Keyboard.Key>;
    kb.on('keydown', (e: KeyboardEvent) => this.keyDown(e.code));
    this.input.on('pointerdown', () => { if (this.phase === 'intro' && this.phaseT > 0.25) this.phaseT = INTRO_T; });
    this.hooks();
    this.showPlayUi(false);
    this.openMap();
  }

  // ---------------------------------------------------------------- the map and the run

  /** The street behind the map: the chosen course (or the endless street), ridden by a bot. */
  private previewSim(): Sim {
    this.seedN++;
    return new Sim(this.mode === 'endless' ? 0 : this.courseN, this.tune, this.seedN, 99);
  }

  private preview(): void {
    this.sim = this.previewSim();
    this.previewBot = new Bot(this.sim, SKILL.good, this.seedN);
    this.view.reset({ districtAt: (d) => this.sim.course.districtAt(d), finishAt: this.sim.length });
    this.menuCamera(true);
  }

  private menuCamera(on: boolean): void {
    const land = isLandscape();
    this.view.sideShift = on && land ? -2.6 : 0;
    this.view.camDist = on ? (land ? 1.15 : 1.05) : 1;
    this.view.lift = 0;
    // portrait: the map covers the middle, so the rider shows above it
    this.view.shiftY = on && !land ? 0.5 : 0;
  }

  private runInfo(): RunInfo | null {
    if (!this.runDone.length) return null;
    return { start: this.runStart, highest: this.runHigh, score: this.runScore(), done: [...this.runDone] };
  }

  openMap(): void {
    this.closePanel();
    this.closeKeyHint();
    this.clearBanners();
    this.phase = 'map';
    this.showPlayUi(false);
    const run = this.runInfo();
    if (run) { this.mode = 'tour'; this.courseN = Math.min(COURSE_COUNT, run.highest + 1); }
    this.preview();
    this.panel = new MapScreen(this, this.host, this.meta, this.courseN, this.mode, this.tune, run, {
      select: (n) => {
        if (n === this.courseN && this.mode === 'tour') return;
        this.courseN = n;
        if (!run) { this.meta.last = n; saveMeta(this.meta); }
        this.preview();
      },
      mode: (m) => {
        if (m === this.mode) return;
        this.mode = m;
        this.meta.mode = m;
        saveMeta(this.meta);
        this.preview();
      },
      ride: (n) => {
        if (n === 0) { this.startEndless(); return; }
        if (!this.runDone.length) this.newRun(n);
        this.startCourse(n);
      },
    });
  }

  private newRun(n: number): void {
    this.runStart = n;
    this.runBest = [];
    this.runDone = [];
    this.runHigh = n - 1;
    this.carry = this.tune.boards;
    this.setScore(0);
  }

  /** The tour run's score: every course at its best this run, the live one at least its best. */
  runScore(): number {
    let s = 0;
    for (let n = 1; n <= COURSE_COUNT; n++) {
      const b = this.runBest[n] ?? 0;
      s += n === this.courseN && this.mode === 'tour' && (this.phase === 'play' || this.phase === 'intro' || this.phase === 'finish') ? Math.max(b, this.sim.points) : b;
    }
    return s;
  }

  startCourse(n: number, seed?: number): void {
    this.mode = 'tour';
    this.courseN = n;
    this.begin(new Sim(n, this.tune, seed ?? (Date.now() >>> 0) % 100000, this.carry));
    this.hud.setCenter('');
    this.hud.setLevel(n);
    this.hudp.showProgress(true);
    this.banner(t('c' + n), S_BANNER, 0, 1500);
    this.banner(courseLine(n), S_SUB, -62, 1500);
  }

  startEndless(seed?: number): void {
    this.mode = 'endless';
    this.courseN = 0;
    this.runDone = [];
    this.runBest = [];
    this.setScore(0);
    this.begin(new Sim(0, this.tune, seed ?? (Date.now() >>> 0) % 100000));
    this.hud.setCenter('0 m');
    this.hudp.showProgress(false);
    this.banner(t('endlessName'), S_BANNER, 0, 1500);
    this.banner(t('d_' + this.sim.course.districtAt(0)), S_SUB, -62, 1500);
  }

  private begin(sim: Sim): void {
    this.closePanel();
    this.clearBanners();
    this.sim = sim;
    this.bot = this.bot ? new Bot(sim, SKILL.good, 5) : null;
    this.previewBot = null;
    this.view.reset({ districtAt: (d) => this.sim.course.districtAt(d), finishAt: sim.length });
    this.menuCamera(false);
    this.phase = 'intro';
    this.phaseT = 0;
    this.acc = 0;
    this.slowT = 0;
    this.pushT = 0;
    this.lastDistrict = sim.course.districtAt(0);
    this.nextCall = ENDLESS_CALL_M;
    this.lastLives = sim.lives;
    this.q = { left: false, right: false, ollie: false, trick: false };
    this.stick.latch();
    this.showPlayUi(true);
    this.hud.setLives(sim.lives, Math.max(this.tune.boards, sim.lives));
    this.hud.setRight('0', 'ss-sticker');
    this.refreshScore();
    this.sfx('start', { volume: 0.5 });
    this.time.delayedCall(450, () => { if (this.phase === 'intro') this.call('ready'); });
  }

  private go(): void {
    this.phase = 'play';
    this.phaseT = 0;
    this.pushT = 1.1;
    this.call('go', 1.15);
    this.sfx('pop', { volume: 0.5 });
    if (this.mode === 'tour' && this.courseN === 1 && !this.meta.tutorial && !this.coach) {
      this.coach = new CoachCard(this, this.host, () => this.endCoach());
    } else this.showKeys();
  }

  private showKeys(): void {
    if (this.keysShown || this.touch) return;
    this.keysShown = true;
    this.keyHint = showKeyHelp(this, isLandscape() ? { bottom: 24 } : { bottom: 60 });
  }

  private endCoach(): void {
    this.coach?.close();
    this.coach = null;
    this.coachWait = null;
    this.meta.tutorial = true;
    saveMeta(this.meta);
    if (this.phase === 'play') this.showKeys();
  }

  private closePanel(): void { this.panel?.close(); this.panel = null; }
  private closeKeyHint(): void { this.keyHint?.close(); this.keyHint = null; }

  private showPlayUi(on: boolean): void {
    this.hudp.setVisible(on);
    this.pad?.setVisible(on);
    if (!on) this.speedLines.clear();
  }

  // ---------------------------------------------------------------- input

  private keyDown(code: string): void {
    if (this.panel && !this.panel.closed) { this.panel.key(code); return; }
    if (this.isOver) return;
    if (this.phase === 'intro' && (code === 'Space' || code === 'Enter') && this.phaseT > 0.25) { this.phaseT = INTRO_T; return; }
    if (this.phase !== 'play') return;
    switch (code) {
      case 'ArrowLeft': case 'KeyA': this.q.left = true; break;
      case 'ArrowRight': case 'KeyD': this.q.right = true; break;
      case 'Space': case 'ArrowUp': case 'KeyW': this.q.ollie = true; break;
      case 'KeyJ': case 'KeyX': this.q.trick = true; break;
    }
  }

  /** This frame's presses from the stick and the buttons join the keys' (until a step takes them). */
  private gather(): void {
    const st = this.stick, pad = this.pad, q = this.q;
    if (st.pressed === 'left') q.left = true;
    if (st.pressed === 'right') q.right = true;
    if (st.pressed === 'up' || pad?.jump.pressed) q.ollie = true;
    if (pad?.flip.pressed) q.trick = true;
  }

  private readInput(): Input {
    const inp: Input = { ...this.heldOnly(), ...this.q };
    this.q = { left: false, right: false, ollie: false, trick: false };
    return inp;
  }

  // ---------------------------------------------------------------- per frame

  update(time: number, delta: number): void {
    super.update(time, delta);
    // the street keeps living under the loss banner until the result screen pauses the scene
    if (this.isOver && this.view) {
      const dt = Math.min(delta, 50) / 1000;
      if (this.sim.state === 'bail' || this.sim.over) this.sim.stateT += dt;
      this.view.sync(this.sim, poseOf(this.sim), dt);
      this.roll?.hush(); this.grindL?.hush(); this.ledgeL?.hush();
    }
  }

  updateGame(_time: number, delta: number): void {
    const real = (delta / 1000) * this.testSpeed;
    this.perf.frames++;
    this.phaseT += real;
    this.stick.update(delta);
    this.pad?.update();
    const s = this.sim;
    let dt = real;

    if (this.phase === 'map') {
      // the core shows the HUD after createGame: the map hides it again
      if (this.hud.scoreChip.visible) this.showPlayUi(false);
      // the bot rides the preview; it starts over at the end
      this.acc += real;
      while (this.acc >= STEP) {
        this.acc -= STEP;
        s.step(STEP, this.previewBot ? this.previewBot.input(STEP) : NO_INPUT);
        s.events.length = 0;
      }
      if (s.finished || s.over || s.time > 75) this.preview();
    } else if (this.phase === 'intro') {
      if (this.phaseT >= INTRO_T) this.go();
    } else if (this.phase === 'play') {
      // slow motion: a big landing, or the coach waiting for a move
      let scale = 1;
      if (this.slowT > 0) { this.slowT -= real; scale = 0.38; }
      if (this.coachWait) scale = Math.min(scale, 0.45);
      dt = real * scale;
      this.acc += dt;
      this.gather();
      while (this.acc >= STEP && !s.finished && !s.over) {
        this.acc -= STEP;
        const inp = this.bot ? this.bot.input(STEP) : this.readInput();
        s.step(STEP, inp);
        for (const e of s.events) this.onEvent(e);
        s.events.length = 0;
      }
      this.pushT = Math.max(0, this.pushT - dt);
      if (this.coachHold > 0) { this.coachHold -= real; if (this.coachHold <= 0 && this.coach && !this.coachWait) this.coach.hide(); }
      if (s.finished && this.phase === 'play') this.finishCourse();
      else if (s.over && this.phase === 'play') this.lose();
    } else if (this.phase === 'finish') {
      // rolling out through the arch
      s.d += s.speed * real;
      s.speed = Math.max(0, s.speed - 5 * real);
      s.stateT += real;
      if (this.phaseT > FINISH_T) this.showClear();
    }

    this.cheerT = Math.max(0, this.cheerT - real);
    const pose = poseOf(s, { pushing: this.phase === 'play' && this.pushT > 0 && s.state === 'ground', cheer: this.phase === 'finish' || (this.phase === 'intro' && this.phaseT < 0.6) });
    this.view.sync(s, pose, dt);
    this.updateHud();
    this.updateSound(real);
    this.drawSpeedLines();
    if (this.phase === 'play') {
      const st = this.view.stats();
      this.perf.maxCalls = Math.max(this.perf.maxCalls, st.calls);
      this.perf.maxTris = Math.max(this.perf.maxTris, st.triangles);
    }
  }

  /** The held controls only (a second step in one frame must not press again). */
  private heldOnly(): Input {
    const st = this.stick, pad = this.pad;
    return {
      ...NO_INPUT,
      grab: this.held.K.isDown || !!pad?.grab.held,
      manual: this.held.S.isDown || this.held.DOWN.isDown || st.held === 'down' || !!pad?.manual.held,
    };
  }

  private refreshScore(): void {
    this.setScore(this.mode === 'endless' ? this.sim.points : this.runScore());
  }

  private updateHud(): void {
    if (this.phase === 'map' || this.phase === 'clear') return;
    const s = this.sim;
    this.refreshScore();
    if (this.mode === 'tour') this.hudp.setProgress(s.progress);
    else this.hud.setCenter(`${Math.floor(s.d)} m`);
    this.hudp.setCombo(s.mult, s.comboValue, s.combo.map((c) => c.id));
    this.hudp.setBalance(s.state === 'manual' ? clamp(1 - s.manualT / this.tune.manualMax, 0, 1) : null);
    if (s.lives !== this.lastLives) { this.lastLives = s.lives; this.hud.setLives(s.lives, Math.max(this.tune.boards, s.lives)); }
    if (this.mode === 'endless' && this.phase === 'play') {
      const id = s.course.districtAt(s.d + 10);
      if (id !== this.lastDistrict) {
        this.lastDistrict = id;
        this.banner(t('d_' + id), S_SUB, 0, 1600);
        this.call('newDistrict');
        this.sfx('district', { volume: 0.45 });
      }
      if (s.d >= this.nextCall) { this.nextCall += ENDLESS_CALL_M; this.call('speedUp'); this.sfx('speedUp', { volume: 0.4 }); }
    }
  }

  private updateSound(dt: number): void {
    const s = this.sim;
    const live = this.phase === 'play' || this.phase === 'finish' || this.phase === 'map';
    const quiet = this.phase === 'map' ? 0.35 : 1;
    const rolling = live && (s.state === 'ground' || s.state === 'manual' || s.state === 'finish') && s.speed > 0.5;
    this.roll?.set(rolling ? (0.16 + s.speed * 0.012) * quiet : 0, 0.75 + s.speed * 0.028, dt, 14);
    const g = s.state === 'grind' && live ? s.grind?.f.kind : null;
    this.grindL?.set(g === 'rail' || g === 'high' ? 0.42 * quiet : 0, 0.9 + s.speed * 0.015, dt, 20);
    this.ledgeL?.set(g === 'ledge' || g === 'bench' ? 0.5 * quiet : 0, 0.85 + s.speed * 0.012, dt, 20);
  }

  private drawSpeedLines(): void {
    const g = this.speedLines;
    g.clear();
    if (this.phase !== 'play' && this.phase !== 'finish') return;
    const s = this.sim;
    const k = clamp((s.speed - 11) / 6, 0, 1) + (s.state === 'air' && s.air?.ramp ? 0.5 : 0);
    if (k <= 0.02) return;
    const W = this.scale.width, H = this.scale.height, cx = W / 2, cy = H * (isLandscape() ? 0.5 : 0.52);
    const n = Math.round(10 + 14 * k);
    const t = this.time.now / 1000;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.sin(i * 12.9898) * 0.3;
      const ph = (t * (1.6 + (i % 5) * 0.3) + i * 0.37) % 1;
      const r0 = Math.max(W, H) * (0.34 + ph * 0.5), len = 60 + 120 * k;
      const x0 = cx + Math.cos(a) * r0, y0 = cy + Math.sin(a) * r0 * 0.8;
      const x1 = cx + Math.cos(a) * (r0 + len), y1 = cy + Math.sin(a) * (r0 + len) * 0.8;
      g.lineStyle(2 + (i % 3), 0xffffff, 0.22 * Math.min(1, k) * (1 - ph * 0.6));
      g.lineBetween(x0, y0, x1, y1);
    }
  }

  // ---------------------------------------------------------------- the ride's events

  private chest(): { x: number; y: number } {
    const r = this.view.rider;
    if (!r) return { x: this.scale.width / 2, y: this.scale.height / 2 };
    const p = this.view.world.toScreen(r.chest);
    return { x: p.x, y: p.y };
  }

  private onEvent(e: SimEvent): void {
    const s = this.sim;
    switch (e.e) {
      case 'lane': this.sfx('lane', { volume: 0.18 }); this.coachDid('lane'); break;
      case 'ollie': this.sfx('pop', { volume: 0.55 }); this.coachDid('ollie'); break;
      case 'pop': this.sfx('flick', { volume: 0.45 }); break;
      case 'launch':
        this.sfx('launch', { volume: 0.5 });
        if (e.vy > 10) this.pop(t('pop'));
        break;
      case 'trick':
        this.sfx(e.kind === 'flip' ? 'flip' : 'grab', { volume: 0.5 });
        this.coachDid('trick');
        break;
      case 'trickDone': this.sfx('trick', { volume: 0.3, rate: 1 + Math.min(0.5, s.mult * 0.05) }); break;
      case 'grind': {
        const metal = e.f.kind === 'rail' || e.f.kind === 'high';
        this.sfx(metal ? 'clank' : 'ledgeHit', { volume: 0.55 });
        this.coachDid('grind');
        break;
      }
      case 'grindEnd': break;
      case 'manual': this.sfx('flick', { volume: 0.35 }); this.coachDid('manual'); break;
      case 'manualEnd': break;
      case 'land': {
        const key = e.surface === 'metal' ? 'landMetal' : e.surface === 'wood' ? 'landWood' : e.air > 0.7 ? 'land2' : 'land';
        this.sfx(key, { volume: Math.min(0.75, 0.35 + e.air * 0.4) });
        if (e.air > 0.45) this.view.puff(s, e.air > 0.8 ? 14 : 8);
        if (e.air > 0.8) this.view.shake(0.12, 0.2);
        if (e.big && s.mult >= 4) { this.slowT = 0.32; flash(this, 0xffffff); }
        if (e.sketchy) this.call('sketchy');
        break;
      }
      case 'bail': {
        this.sfx('crash', { volume: 0.7 });
        this.sfx('bail', { volume: 0.45 });
        this.view.shake(0.55, 0.45);
        this.view.puff(s, 16, [0xd8d0c0, 0xffffff]);
        padRumble(260, 0.7);
        this.cameras.main.flash(120, 255, 80, 80);
        this.bigBanner(t(e.why === 'flip' ? 'bailFlip' : 'bail'), S_BAIL);
        // in the skate school a bail costs no board
        if (this.coach) s.lives++;
        this.hud.setLives(s.lives, Math.max(this.tune.boards, s.lives));
        this.lastLives = s.lives;
        if (s.lives === 1) this.time.delayedCall(1400, () => { if (this.phase === 'play' && this.sim.lives === 1) { this.call('lastBoard'); this.sfx('lastBoard', { volume: 0.45 }); } });
        break;
      }
      case 'dropped': if (e.base > 60) this.call('comboLost', 1.1); break;
      case 'respawn': this.sfx('push', { volume: 0.4 }); this.pushT = 0.8; break;
      case 'sticker': {
        this.view.take(e.s);
        this.sfx('sticker', { volume: 0.4, rate: 1 + Math.min(0.4, (s.stickers % 6) * 0.06) });
        this.hud.setRight(String(s.stickers), 'ss-sticker');
        this.hudp.pulse(this.hud.rightChip);
        break;
      }
      case 'bank': {
        const c = this.chest();
        this.hudp.points(c.x, c.y - 40, e.pts);
        const pr = e.mult >= 9 ? 5 : e.mult >= 7 ? 4 : e.mult >= 5 ? 3 : e.mult >= 4 ? 2 : e.mult >= 3 ? 1 : 0;
        if (pr) { this.praise(t('pr' + pr)); this.sfx(pr >= 3 ? 'comboBig' : 'combo', { volume: 0.5 }); } else this.sfx('bank', { volume: 0.35 });
        if (pr >= 2 && this.cheerT <= 0 && this.view.street.cheer(s.d) > 0) { this.cheerT = 3; this.sfx('cheer', { volume: 0.35 }); }
        if (pr >= 3) this.view.party(s, 24);
        break;
      }
      case 'hint': if (this.coach && COACH_STEPS.includes(e.key)) { this.coachWait = e.key; this.coachHold = 0; this.coach.show(e.key); this.sfx('tick', { volume: 0.4 }); } break;
      case 'pass': this.sfx('whoosh', { volume: 0.3 }); break;
      case 'finish': break;
      case 'over': break;
    }
  }

  private coachDid(step: string): void {
    if (!this.coach || this.coachWait !== step) return;
    this.coachWait = null;
    this.coachHold = 1.3;
    this.sfx('star', { volume: 0.4 });
    if (step === 'manual') {
      this.coach.show('done');
      this.coachHold = 0;
      this.time.delayedCall(2800, () => { if (this.coach) this.endCoach(); });
    }
  }

  // ---------------------------------------------------------------- course ends

  private finishCourse(): void {
    this.phase = 'finish';
    this.phaseT = 0;
    this.coachWait = null;
    const s = this.sim;
    this.closeKeyHint();
    this.bigBanner(t('finishLine'), S_BANNER);
    this.sfx('goal', { volume: 0.6, exact: true });
    this.view.party(s, 60);
    this.view.street.cheer(s.d, 60);
    this.sfx('cheer', { volume: 0.45 });
    padRumble(200, 0.4);
    this.hudp.setCombo(1, 0, []);
    this.hudp.setBalance(null);
    this.pad?.setVisible(false);
  }

  private showClear(): void {
    const s = this.sim, n = this.courseN;
    this.phase = 'clear';
    this.clearBanners();
    this.speedLines.clear();
    if (this.coach) this.endCoach();
    const pts = s.points;
    const [s2, s3] = COURSES[n - 1].stars;
    const stars = 1 + (pts >= s2 ? 1 : 0) + (pts >= s3 ? 1 : 0);
    const best = this.meta.best[n - 1];
    const newStars = [0, 1, 2].map((i) => i < stars && i >= best.stars);
    const newBest = pts > best.score;
    best.stars = Math.max(best.stars, stars);
    best.score = Math.max(best.score, pts);
    this.meta.unlocked = Math.max(this.meta.unlocked, Math.min(COURSE_COUNT + 1, n + 1));
    this.meta.last = Math.min(COURSE_COUNT, n + 1);
    saveMeta(this.meta);
    this.runBest[n] = Math.max(this.runBest[n] ?? 0, pts);
    if (!this.runDone.includes(n)) this.runDone.push(n);
    this.runHigh = Math.max(this.runHigh, n);
    // a cleared course gives a board back (up to the start count)
    this.carry = Math.min(this.tune.boards, s.lives + 1);
    this.refreshScore();
    const last = this.runHigh >= COURSE_COUNT;
    const bonus = SCORE.finish + SCORE.perBoard * s.lives;
    this.pad?.setVisible(false);
    this.panel = new ClearScreen(this, this.host, {
      n, stars, newStars, tricks: Math.max(0, pts - bonus - s.stickers * SCORE.sticker), stickers: s.stickers, stickerTotal: s.course.stickerCount,
      combo: s.bestCombo, bonus, score: pts, run: this.score, newBest,
      note: last ? t(this.runStart === 1 ? 'cWinNote' : 'cBankNote') : undefined,
    }, () => {
      this.panel = null;
      if (last) { this.finishTour(); return; }
      this.startCourse(this.runHigh + 1);
    }, last ? null : () => { this.panel = null; this.openMap(); });
  }

  /** After the tour's last course: a win when the run started on course 1, else the score is kept. */
  private finishTour(): void {
    this.phase = 'end';
    this.showPlayUi(false);
    this.hud.setVisible(true);
    if (this.runStart === 1) this.endGame({ win: true, title: t('winTour'), delay: 200 });
    else this.endGame({ banked: true, title: t('tourDone'), delay: 200 });
  }

  private lose(): void {
    this.phase = 'end';
    this.coachWait = null;
    this.closeKeyHint();
    this.sfx('lose', { volume: 0.55 });
    this.pad?.setVisible(false);
    this.hudp.setBalance(null);
    if (this.mode === 'endless') {
      const s = this.sim;
      this.meta.endlessBest = Math.max(this.meta.endlessBest, s.points);
      this.meta.endlessFar = Math.max(this.meta.endlessFar, Math.floor(s.d));
      saveMeta(this.meta);
      this.bigBanner(t('roadEnd'), S_BAIL);
      this.endGame({ title: t('roadEnd'), delay: 1500 });
    } else {
      this.bigBanner(t('outOfBoards'), S_BAIL);
      this.endGame({ title: t('outOfBoards'), delay: 1500 });
    }
  }

  override endGame(o: EndOptions = {}): void {
    super.endGame({ ...o, board: this.mode === 'endless' ? 'endless' : 'tour' });
  }

  /** The rewarded continue (ads.continue): one board back, the ride goes on. */
  revive(): void {
    const s = this.sim;
    if (!s.over) return;
    s.revive();
    this.phase = 'play';
    this.phaseT = 0;
    this.acc = 0;
    this.lastLives = s.lives;
    this.hud.setLives(s.lives, Math.max(this.tune.boards, s.lives));
    this.pad?.setVisible(true);
    this.clearBanners();
    this.call('revived', 1.4);
    this.sfx('revived', { volume: 0.5 });
  }

  // ---------------------------------------------------------------- banners

  private bandY(): number { return isLandscape() ? 230 : 380; }

  private place(img: Phaser.GameObjects.Image, y: number, ms: number, room?: number): void {
    img.setScrollFactor(0).setDepth(9100);
    fitWidth(img, room ?? (isLandscape() ? 900 : 660));
    const sc = img.scale;
    img.setScale(sc * 0.3);
    this.banners.push(img);
    this.tweens.add({ targets: img, scale: sc, duration: 300, ease: 'Back.easeOut' });
    this.tweens.add({ targets: img, alpha: 0, y: y - 30, delay: ms, duration: 360, onComplete: () => { img.destroy(); this.banners = this.banners.filter((b) => b !== img); } });
  }

  private banner(text: string, style: LabelStyle, dy: number, ms: number): void {
    labelTexture(this, text, style);
    const y = this.bandY() + dy;
    this.place(labelAt(this, this.scale.width / 2, y, text, style), y, ms);
  }

  private bigBanner(text: string, style: LabelStyle): void { this.banner(text, style, 0, 1100); }

  /** A short call under the band (READY, GO, SKETCHY ...). */
  private call(key: string, ms = 900): void {
    const y = this.bandY() + (isLandscape() ? 92 : 120);
    const style = key === 'go' ? S_BANNER : S_CALL;
    labelTexture(this, t(key), style);
    this.place(labelAt(this, this.scale.width / 2, y, t(key), style), y, ms);
  }

  private praise(text: string): void {
    const y = this.bandY() - (isLandscape() ? 40 : 60);
    const img = labelAt(this, this.scale.width / 2, y, text, S_PRAISE).setAngle(-6);
    this.place(img, y, 800);
  }

  private pop(text: string): void {
    const c = this.chest();
    const img = labelAt(this, c.x, c.y - 90, text, S_POP);
    this.place(img, c.y - 90, 500, 400);
  }

  private clearBanners(): void { for (const b of this.banners) { this.tweens.killTweensOf(b); b.destroy(); } this.banners = []; }

  // ---------------------------------------------------------------- test hooks

  private hooks(): void {
    const w = window as unknown as Record<string, unknown>;
    w.__ss = {
      state: () => {
        const s = this.sim;
        return {
          phase: this.phase, mode: this.mode, course: this.courseN, runStart: this.runStart, runHigh: this.runHigh, runDone: [...this.runDone],
          score: this.score, isOver: this.isOver, unlocked: this.meta.unlocked, tutorial: this.meta.tutorial,
          sim: { d: s.d, lane: s.lane, y: s.y, length: s.length, state: s.state, lives: s.lives, points: s.points, mult: s.mult, combo: s.comboValue, stickers: s.stickers, speed: s.speed, finished: s.finished, over: s.over, bails: s.bails, district: s.course.districtAt(s.d) },
          panel: this.panel && !this.panel.closed ? this.panel.constructor.name : null, coach: !!this.coach, coachWait: this.coachWait,
          view: this.view.stats(), perf: { ...this.perf }, textures: this.textures.getTextureKeys().length,
        };
      },
      /** Starts course n now (a run from `from`, default n), past its countdown. */
      start: (n = 1, from?: number) => { this.newRun(from ?? n); for (let k = from ?? n; k < n; k++) { this.runDone.push(k); this.runBest[k] = 0; } this.runHigh = n - 1; this.startCourse(n, 7); this.phaseT = INTRO_T; },
      endless: () => { this.startEndless(7); this.phaseT = INTRO_T; },
      auto: (on = true) => { this.bot = on ? new Bot(this.sim, SKILL.good, 5) : null; },
      speed: (k: number) => { this.testSpeed = k; },
      meta: (m: Partial<Meta>) => { Object.assign(this.meta, m); saveMeta(this.meta); },
      key: (code: string) => this.keyDown(code),
      /** Brings the ride to an ending's edge: 'finish' (near the line), 'lastBoard' (one board left). */
      edge: (what: string) => {
        const s = this.sim;
        if (what === 'finish' && Number.isFinite(s.length)) { for (const f of s.course.features) if (f.d0 > s.d - 2) f.cleared = true; s.d = Math.max(s.d, s.length - 30); }
        if (what === 'lastBoard') { s.lives = 1; this.lastLives = -1; }
      },
      open: (which: string) => this.openForShot(which),
      stage: (n = 5, until = 'air', minD = 140) => this.stageShot(n, until, minD),
      play: this,
    };
  }

  private openForShot(which: string): void {
    switch (which) {
      case 'map': this.openMap(); break;
      case 'coach': this.coach?.close(); this.coach = new CoachCard(this, this.host, () => this.endCoach()); this.coach.show('trick'); break;
      case 'clear': {
        this.closePanel();
        this.phase = 'clear';
        this.showPlayUi(false);
        this.hud.setVisible(true);
        this.panel = new ClearScreen(this, this.host, { n: this.courseN || 1, stars: 2, newStars: [false, true, false], tricks: 14820, stickers: 31, stickerTotal: 46, combo: 4260, bonus: 1900, score: 19820, run: 43170, newBest: true }, () => { this.panel = null; }, () => { this.panel = null; });
        break;
      }
      case 'pause': this.pauseGame(); break;
    }
  }

  /** The store art's stage: course n under way, the autopilot run ahead (no rendering) until the
   *  rider is in the state asked for (air with a trick, a grind) past metre minD. */
  private stageShot(n: number, until: string, minD: number): boolean {
    this.meta.tutorial = true;
    if (n === 0) this.startEndless(11); else { this.newRun(n); this.startCourse(n, 11); }
    this.phase = 'play';
    this.phaseT = 2;
    this.clearBanners();
    const s = this.sim, bot = new Bot(s, SKILL.pro, 11);
    for (let k = 0; k < 60 * 120; k++) {
      s.step(STEP, bot.input(STEP));
      s.events.length = 0;
      if (s.over || s.finished) break;
      if (s.d < minD) continue;
      if (until === 'air' && s.state === 'air' && s.air && (s.air.flip || s.air.grab) && s.mult >= 2) break;
      if (until === 'grind' && s.state === 'grind' && s.mult >= 2) break;
    }
    this.bot = new Bot(s, SKILL.pro, 12);
    return s.state === until;
  }
}

