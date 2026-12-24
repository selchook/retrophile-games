// Firefly Isle: the game itself. The rules run in sim.ts at 60 steps a second; this scene reads the
// keys, the thumbs and the pad, turns the camera, shows what happened (sounds, sparks, words), opens
// the screens (the saved journey, the story, a talk, the map) and ends the run: the Great Tree lit
// (a win, with the festival round it), no heart left, or the last festival day over.
import Phaser from 'phaser';
import {
  ArcadeScene, Controls, TouchFace, t, isEasy, isLandscape, flash, padAxes, padRumble, showKeyHelp, isModalOpen,
} from '@core';
import { THREE, type World3D } from '@core/three';
import { IsleView } from './view';
import { Sim, STEP, idle, type Input, type SimEvent } from './sim';
import { DAY_SECONDS, SCORE, TREE_COST, STONE_COST, TUNING, clamp, cx, lerp, smooth, wrapPi } from './defs';
import { Player } from './bot';
import { PlayHud, S_BANNER, S_LAST, S_PLACE } from './hud';
import { MapScreen, ResumeCard, StoryCard, TalkCard, type Panel, type ScreenHost } from './screens';
import { clearRun, loadMeta, loadRun, saveMeta, saveRun, type Meta } from './meta';
import { Loops, note } from './audio';

type Phase = 'card' | 'play' | 'talk' | 'map' | 'travel' | 'win' | 'over';
const LAMP = 0xffd860;

export class PlayScene extends ArcadeScene {
  view!: IsleView; sim!: Sim; controls!: Controls; play!: PlayHud; loops!: Loops;
  /** The 3D world (found by the GPU memory check). */
  world!: World3D;
  phase: Phase = 'card'; panel: Panel | null = null;
  /** The autopilot, for the checks and the store pictures. */
  bot: Player | null = null;
  easy = false;
  private meta!: Meta; private host!: ScreenHost;
  private acc = 0; private jumpP = false; private useP = false; private dash = false;
  private touch = false; private touchUi: Phaser.GameObjects.Components.Visible[] = []; private touchOn: boolean | null = null;
  private useBtn: TouchFace | null = null; private dashBtn: TouchFace | null = null; private jumpAt: [number, number] = [0, 0];
  private drag = { id: -1, x: 0, y: 0 }; private keysQ: Record<string, Phaser.Input.Keyboard.Key> = {};
  private saveT = 0; private chime = 0; private chimeT = 9; private winT = 0; private winStep = 0; private winHour = 0; private winYaw = 0; private talkCam = { p: new THREE.Vector3(), l: new THREE.Vector3() };
  private keyHint: { close(): void } | null = null; private rumbleT = 0;
  /** The press that closed a screen is not a jump: keys count again after this many seconds. */
  private deaf = 0;

  createGame(): void {
    const land = isLandscape();
    this.easy = isEasy();
    this.meta = loadMeta();
    this.touch = this.sys.game.device.input.touch;
    this.host = { sfx: (k, v) => this.sfx(k, { volume: v ?? 0.5 }), touch: this.touch };
    this.phase = 'card'; this.panel = null; this.bot = null; this.acc = 0; this.jumpP = this.useP = this.dash = false; this.touchOn = null; this.useBtn = this.dashBtn = null;
    this.drag.id = -1; this.saveT = 0; this.chime = 0; this.chimeT = 9; this.winT = 0; this.winStep = 0; this.keyHint = null; this.rumbleT = 0; this.deaf = 0;
    this.view = new IsleView(this, { quality: this.touch ? 0.85 : 1, fov: land ? 52 : 62, dist: land ? 7.2 : 7.8, radius: this.touch ? 68 : 76 });
    this.world = this.view.w3;
    this.loops = new Loops(this);
    const save = loadRun(this.easy);
    this.begin(save ? new Sim(this.view.isle, TUNING[save.easy ? 'easy' : 'normal'], this.easy, save) : this.fresh());
    this.play = new PlayHud(this, this.hud, this.view, this.touch, () => this.openMap());
    // the thumbs: the stick, JUMP under the right thumb, USE beside it, RUN above it
    this.jumpAt = land ? [1178, 592] : [606, 1140];
    this.controls = new Controls(this, { joystick: true, buttons: ['A'], buttonIcons: { A: 'jump' }, buttonPos: { A: this.jumpAt }, buttonScale: 1 });
    this.touchUi = this.children.list.filter((o) => (o as unknown as { depth: number }).depth === 9500) as unknown as Phaser.GameObjects.Components.Visible[];
    if (this.controls.touchUi) {
      this.useBtn = new TouchFace(this, land ? 1022 : 448, land ? 634 : 1190, { icon: 'use', radius: 60 });
      this.dashBtn = new TouchFace(this, land ? 1206 : 640, land ? 432 : 976, { icon: 'dash', radius: 54 });
    }
    const K = Phaser.Input.Keyboard.KeyCodes, kb = this.input.keyboard;
    if (kb) this.keysQ = { q: kb.addKey(K.Q, true, false), e: kb.addKey(K.E, true, false) };
    kb?.on('keydown', (e: KeyboardEvent) => this.keyDown(e));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.press(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.moveCam(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => { if (p.id === this.drag.id) this.drag.id = -1; this.useBtn?.setHeld(false); });
    this.input.on('wheel', (_p: unknown, _o: unknown, _x: number, dy: number) => { if (this.phase === 'play') this.view.dist = clamp(this.view.dist + Math.sign(dy) * 0.7, 4.6, 11.5); });
    this.setTouch(false);
    if (save) this.panel = new ResumeCard(this, this.host, save, (keep) => { this.panel = null; if (keep) { this.start(); return; } clearRun(this.easy); this.begin(this.fresh()); this.setScore(0); this.story(); });
    else this.story();
  }

  private fresh(): Sim { return new Sim(this.view.isle, TUNING[this.easy ? 'easy' : 'normal'], this.easy); }
  private begin(sim: Sim): void { this.sim = sim; this.view.things.party = null; this.view.pose = null; this.view.snap(sim); this.setScore(sim.score); }
  private story(): void { this.phase = 'card'; this.panel = new StoryCard(this, this.host, this.view.isle.flies.length, this.sim.tune.days, () => { this.panel = null; this.start(); }); }

  /** The walker is the player's. */
  start(): void {
    this.back(); this.saveT = 0;
    if (!this.keyHint) this.keyHint = showKeyHelp(this, { maxW: 1060, bottom: 18 });
  }

  /** From a screen back to the walk. */
  private back(): void { this.phase = 'play'; this.jumpP = this.useP = false; this.deaf = 0.12; this.acc = 0; }

  // ---------------------------------------------------------------- keys and thumbs

  private get blocked(): boolean { return this.phase !== 'play' || isModalOpen(this); }

  private keyDown(e: KeyboardEvent): void {
    if (this.panel && !this.panel.closed) { this.panel.key(e.code); return; }
    if (this.blocked || e.repeat) return;
    switch (e.code) {
      case 'KeyF': case 'KeyJ': this.useP = true; break;
      case 'KeyM': this.openMap(); break;
      case 'KeyC': case 'KeyK': this.view.turn(wrapPi(this.view.heroYaw - this.view.yaw), 0.36 - this.view.pitch); break;
    }
  }

  private press(p: Phaser.Input.Pointer): void {
    if (this.blocked) return;
    if (this.useBtn?.contains(p.x, p.y)) { this.useP = true; this.useBtn.setHeld(true); return; }
    if (this.dashBtn?.contains(p.x, p.y)) { this.dash = !this.dash; this.sfx('move', { volume: 0.3 }); return; }
    if (this.play.hitsMap(p.x, p.y) || (p.x > this.scale.width - 110 && p.y < 110)) return;
    if (this.controls.touchUi && (p.x <= this.scale.width / 2 || Math.hypot(p.x - this.jumpAt[0], p.y - this.jumpAt[1]) < 84) && p.wasTouch) return;
    if (this.drag.id < 0) this.drag = { id: p.id, x: p.x, y: p.y };
  }

  private moveCam(p: Phaser.Input.Pointer): void {
    if (p.id !== this.drag.id || !p.isDown) return;
    const k = p.wasTouch ? 0.0062 : 0.0048;
    if (this.phase === 'play') this.view.turn(-(p.x - this.drag.x) * k, (p.y - this.drag.y) * k * 0.8);
    this.drag.x = p.x; this.drag.y = p.y;
  }

  private setTouch(on: boolean): void {
    if (!this.controls.touchUi || on === this.touchOn) return;
    this.touchOn = on;
    for (const o of this.touchUi) { const g = o as unknown as Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Visible; if (g instanceof Phaser.GameObjects.Arc && !g.input) { if (!on) g.setVisible(false); continue; } g.setVisible(on); if (g.input) g.input.enabled = on; }
    this.useBtn?.setVisible(on); this.dashBtn?.setVisible(on);
  }

  private read(dt: number): Input {
    const c = this.controls, pad = padAxes(), stick = Math.hypot(pad.lx, pad.ly) > 0.2;
    let x = stick ? pad.lx : c.axisX, y = stick ? pad.ly : c.axisY;
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    if (c.justA() && this.deaf <= 0) this.jumpP = true;
    this.deaf -= dt;
    // running on a thumb: a tap switches it on, letting the stick go switches it off
    if (this.dash && (l < 0.2 || this.sim.tired)) this.dash = false;
    this.dashBtn?.setHeld(this.dash);
    const q = (this.keysQ.q?.isDown ? 1 : 0) - (this.keysQ.e?.isDown ? 1 : 0);
    const cam = Math.hypot(pad.rx, pad.ry) > 0.12;
    if (q || cam) this.view.turn((q * 2.3 - pad.rx * 2.7) * dt, pad.ry * 1.5 * dt);
    const h = this.view.heading(x, -y);
    return { x: h.x, z: h.z, jump: this.jumpP, jumpHeld: c.a, sprint: c.b || this.dash, use: this.useP };
  }

  // ---------------------------------------------------------------- a frame

  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000, sim = this.sim, v = this.view;
    this.chimeT += dt; this.rumbleT -= dt;
    let alpha = 1;
    if (this.phase === 'play') {
      const i = this.read(dt);
      this.acc = Math.min(this.acc + dt, STEP * 5);
      while (this.acc >= STEP && this.phase === 'play') {
        this.acc -= STEP;
        v.before(sim);
        sim.step(this.bot ? this.bot.step(STEP) : i);
        i.jump = i.use = this.jumpP = this.useP = false;
        const ev = sim.events.splice(0);
        for (const e of ev) this.feel(e);
      }
      alpha = this.phase === 'play' ? this.acc / STEP : 1;
      this.autosave(dt);
      if (this.bot && sim.events.length) sim.events.length = 0;
    }
    if (this.phase === 'win') this.festival(dt);
    if (this.phase === 'talk') this.talkView(dt);
    this.panel?.update(dt);
    v.update(dt, sim, alpha);
    const quiet = this.phase !== 'play';
    this.play.update(dt, sim, quiet);
    this.setTouch(!quiet && !isModalOpen(this));
    this.play.setVisible(this.phase === 'play' || this.phase === 'talk' || this.phase === 'travel');
    if (this.useBtn) this.useBtn.setAvailable(!!sim.prompt || sim.mode === 'glide');
    this.around(dt);
  }

  /** The sounds of the place. */
  private around(dt: number): void {
    const s = this.sim, w = s.isle.world, L = this.loops, glide = s.mode === 'glide', on = this.phase !== 'over' ? 1 : 0;
    const coast = Math.abs(w.coastDist(s.x, s.z)), river = w.riverDist(s.x, s.z), camp = Math.min(...s.isle.camps.map((c) => Math.hypot(c.x - s.x, c.z - s.z)));
    const dark = this.view.sky.dark;
    L.set('fi-sea', on * 0.42 * clamp(1.05 - coast / 46, 0.05, 1));
    L.set('fi-wind', on * clamp(0.03 + s.y * 0.0035 + (glide ? 0.3 : 0) + (s.mode === 'air' ? clamp(-s.vy / 40, 0, 0.3) : 0), 0, 0.5), glide ? 1.15 : 0.9);
    L.set('fi-river', on * 0.34 * clamp(1 - river / 16, 0, 1));
    L.set('fi-fire', on * 0.4 * clamp(1 - camp / 15, 0, 1));
    let roll = 0, pace = 1;
    for (const o of s.rocks.list) if (o.st === 'roll') { const v = Math.hypot(o.vx, o.vz), a = clamp(1.05 - Math.hypot(o.x - s.x, o.z - s.z) / 52, 0, 1) ** 1.5 * clamp(v / 6, 0, 1) * (o.air ? 0.35 : 1); if (a > roll) { roll = a; pace = 0.75 + v * 0.05; } }
    L.set('fi-roll', on * 0.75 * roll, pace);
    L.set('fi-birds', on * 0.3 * (1 - dark) * clamp(coast / 26, 0.15, 1));
    L.set('fi-crickets', on * 0.34 * dark * clamp(coast / 26, 0.1, 1));
    L.update(dt);
  }

  private autosave(dt: number): void {
    if ((this.saveT += dt) < 12 || this.sim.over || (this.sim.mode !== 'ground' && this.sim.mode !== 'ride')) return;
    this.save();
  }
  private save(): void { this.saveT = 0; if (!this.sim.over && !this.bot) saveRun(this.sim.toSave()); }

  // ---------------------------------------------------------------- what happened

  /** A message shown the first time only. */
  private learn(key: string): boolean {
    if (this.meta.learnt.includes(key)) return false;
    this.meta.learnt.push(key); saveMeta(this.meta); this.play.say(key);
    return true;
  }

  private rumble(ms: number, k: number): void { if (this.rumbleT > 0) return; this.rumbleT = 0.15; padRumble(ms, k); }

  private feel(e: SimEvent): void {
    const s = this.sim, v = this.view, b = v.bits, is = s.isle, h = this.play, w = is.world;
    switch (e.e) {
      case 'step': this.footstep(); break;
      case 'jump': this.sfx('jump', { volume: 0.22 }); b.burst(s.x, s.y + 0.1, s.z, 0xe8dcc0, 4, 1.6, { up: 0.6, s: 0.16, life: 0.4 }); break;
      case 'land': this.sfx('land', { volume: 0.35 }); b.burst(s.x, s.y + 0.1, s.z, 0xe8dcc0, 9, 2.6, { up: 0.7, s: 0.2, life: 0.5 }); this.rumble(40, 0.2); break;
      case 'splash': this.sfx('fi-splash', { volume: 0.5 }); b.burst(s.x, 0.1, s.z, 0xd8f4ff, 20, 4, { up: 2.6, s: 0.2, life: 0.7 }); if (s.mode === 'swim') this.learn('m_swim'); break;
      case 'leaf': this.sfx('leaf', { volume: 0.5 }); b.burst(s.x, s.y + 2, s.z, 0x8fe06a, 8, 2, { s: 0.2, life: 0.6, g: 3 }); break;
      case 'hop': this.sfx('jump', { volume: 0.14 }); b.burst(s.x, s.y + 0.1, s.z, 0xe8dcc0, 3, 1.4, { up: 0.6, s: 0.15, life: 0.35 }); break;
      case 'high': this.learn('m_high'); break;
      case 'rock': this.rock(e.what, e.n, e.k); break;
      case 'tired': this.sfx('tired', { volume: 0.4 }); h.say('m_tired', undefined, true); break;
      case 'bounce': this.sfx('bounce', { volume: 0.5 }); b.burst(s.x, s.y, s.z, 0xff8a7a, 14, 4, { up: 2, s: 0.26, life: 0.6 }); v.shake(0.06); this.rumble(80, 0.4); break;
      case 'mount': this.sfx('mount', { volume: 0.5 }); this.learn('m_horse'); break;
      case 'dismount': case 'ashore': this.sfx('land', { volume: 0.35 }); break;
      case 'board': this.sfx('plank', { volume: 0.5 }); break;
      case 'fly': {
        const f = is.flies[e.n];
        this.chime = this.chimeT < 5 ? Math.min(10, this.chime + 1) : 0; this.chimeT = 0;
        this.sfx('fi-bell', { volume: 0.6, rate: note(this.chime) });
        b.burst(f.x, f.y, f.z, LAMP, 16, 3, { up: 1, s: 0.24, life: 0.7, g: 1, hard: false });
        this.learn('m_first');
        if (s.carried === STONE_COST && s.stones.size < 6) h.say('m_five');
        break;
      }
      case 'acorn': { const a = is.acorns[e.n]; this.sfx('acorn', { volume: 0.55 }); b.burst(a.x, a.y + 1, a.z, 0xffb03a, 22, 4, { up: 1.4, s: 0.24, life: 0.8 }); h.say('m_acorn'); this.save(); break; }
      case 'chest': { const c = is.chests[e.n]; this.sfx('chest', { volume: 0.55 }); this.sfx('coins', { volume: 0.4 }); b.burst(c.x, c.y + 0.8, c.z, LAMP, 30, 4.5, { up: 3, s: 0.24, life: 1 }); h.say(e.heart ? 'm_chestHeart' : 'm_chestFlies'); this.save(); break; }
      case 'item': { this.sfx('item', { volume: 0.5 }); b.burst(s.x, s.y + 1, s.z, e.id === 'farm' ? 0xff9a3a : 0x6ad0ff, 14, 3, { up: 1.6, s: 0.22, life: 0.6 }); if (e.left) h.say(e.id === 'farm' ? 'm_pumpkin' : 'm_shroom', { n: e.left }, true); else h.say(e.id === 'farm' ? 'm_allFarm' : 'm_allSoup', undefined, true); this.save(); break; }
      case 'stone': this.stoneLit(e.n, e.first); break;
      case 'tree': this.win(); break;
      case 'friend': { const o = s.beasts[e.n]; this.sfx('friend', { volume: 0.55 }); b.burst(o.x, o.y + 1.4, o.z, 0xff7a9a, 18, 2.6, { up: 2.4, s: 0.3, life: 1.1, g: 1 }); h.say('m_friend'); this.save(); break; }
      case 'scared': this.sfx('scared', { volume: 0.25 }); this.learn('m_animal'); break;
      case 'region': this.sfx('place', { volume: 0.45 }); h.banner(t('r' + e.r), S_PLACE, t('newPlace')); this.save(); break;
      case 'talk': this.talk(e.npc, e.line); break;
      case 'task': this.sfx('task', { volume: 0.6 }); b.burst(s.x, s.y + 1.4, s.z, LAMP, 34, 5, { up: 2.4, s: 0.26, life: 1.1, g: 2, hard: false }); h.say('m_reward'); this.save(); break;
      case 'dog': this.sfx('friend', { volume: 0.5 }); h.say('m_dog', undefined, true); break;
      case 'gate': this.sfx('gate', { volume: 0.5, rate: note(Math.min(9, e.n - 1)) }); b.burst(s.x, s.y + 1.2, s.z, LAMP, 16, 4, { s: 0.22, life: 0.6, g: 2, hard: false }); if (e.n === 1) h.say('m_go', undefined, true); break;
      case 'courseLost': this.sfx('late', { volume: 0.5 }); h.say('m_late', undefined, true); break;
      case 'hurt': this.hurt(e.why); break;
      case 'prick': this.sfx('hurt', { volume: 0.4 }); v.shake(0.1); h.say('m_prick', undefined, true); this.rumble(120, 0.5); break;
      case 'bees': this.sfx('fi-buzz', { volume: 0.55 }); h.say('m_bees', undefined, true); break;
      case 'rest': { const c = is.camps[e.n]; this.sfx('rest', { volume: 0.5 }); b.burst(c.x, c.y + 0.6, c.z, 0xff9a3a, 22, 2.4, { up: 3, s: 0.2, life: 1.2, g: -1, hard: false }); h.say('m_rest', undefined, true); flash(this, 0xffd9a0, 420, 0.25); this.save(); break; }
      case 'dawn': { const last = e.day >= s.tune.days; this.sfx(last ? 'late' : 'place', { volume: 0.5 }); if (last) h.banner(t('b_last'), S_LAST, t('b_lastSub'), 3200); else h.banner(t('b_day', { n: e.day }), S_BANNER); this.save(); break; }
      case 'dusk': this.sfx('dusk', { volume: 0.4 }); this.learn('m_dusk'); break;
      case 'denied': this.sfx('deny', { volume: 0.45 }); h.say(e.why === 'stones' ? 'm_needStones' : 'm_needFlies', undefined, true); break;
      case 'score': this.addScore(e.n); if (!s.over) h.pop('+' + e.n, s.x, s.y + 2.1, s.z); break;
      case 'edge': h.say('m_edge', undefined, true); break;
      case 'lost': this.lose(e.why); break;
    }
    void w;
  }

  private footstep(): void {
    const s = this.sim, w = s.isle.world, wet = w.waterAt(s.x, s.z) > s.y + 0.05, deck = w.decks.some((d) => Math.abs(d.y - s.y) < 0.3 && Math.abs(s.x - d.x) <= d.hw && Math.abs(s.z - d.z) <= d.hd);
    const r = w.regionAt(s.x, s.z), ride = s.mode === 'ride';
    const key = wet ? 'step-wet' : deck ? 'step-wood' : r === 4 || r === 6 || w.pathDist(s.x, s.z) < 1.4 ? 'step-stone' : s.y < 1.4 ? 'step-sand' : 'step-grass';
    this.sfx(key, { volume: ride ? 0.42 : s.sprinting ? 0.32 : 0.2 });
    if (wet) this.view.bits.burst(s.x, w.waterAt(s.x, s.z) + 0.05, s.z, 0xd8f4ff, 4, 1.8, { up: 1.2, s: 0.13, life: 0.35 });
    else if (s.speed > 8) this.view.bits.burst(s.x, s.y + 0.08, s.z, s.y < 1.4 ? 0xf0dcae : 0xd8d0b0, 3, 1.2, { up: 0.8, s: 0.17, life: 0.4 });
  }

  /** A rockfall: heard from afar, from the side it is on, and felt when it is near. */
  private rock(what: 'pebbles' | 'loose' | 'drop' | 'thud' | 'break' | 'splash', n: number, k: number): void {
    const s = this.sim, o = s.rocks.list[n], d = Math.hypot(o.x - s.x, o.z - s.z, (o.y - s.y) * 0.6), loud = clamp(1.05 - d / 62, 0, 1) ** 1.5, r = this.view.rubble;
    const side = Math.sin(Math.atan2(o.x - s.x, o.z - s.z) - this.view.yaw), x = this.scale.width * (0.5 - side * 0.42 * clamp(d / 12, 0, 1)), low = 1.25 - o.r * 0.35;
    const play = (key: string, volume: number, rate = 1): void => { if (volume * loud > 0.015) this.sfxAt(key, x, { volume: volume * loud, rate }); };
    if (what === 'thud') r.thud(o, k); else if (what === 'break') r.burst(o, k);
    switch (what) {
      case 'pebbles': play('fi-loose', 0.4, 1.7); break;
      case 'loose': play('fi-loose', 0.95, low); if (d < 44) this.learn('m_rocks'); break;
      case 'drop': play('crack', 0.4, 0.8); break;
      case 'thud': play('fi-boom', 0.35 + k * 0.6, low); if (k > 0.35) play('thud', 0.5 * k, 0.8); if (d < 24) { this.view.shake(0.13 * k * (1 - d / 24)); if (k > 0.5) this.rumble(90, 0.4 * (1 - d / 24)); } break;
      case 'break': play('crack', 0.75, low * 0.8); play('fi-boom', 0.6, 1.2); if (d < 22) this.view.shake(0.1 * (1 - d / 22)); break;
      case 'splash': play('fi-splash', 0.6); this.view.bits.burst(o.x, o.y, o.z, 0xd8f4ff, 24, 5, { up: 4, s: 0.24, life: 0.8 }); break;
    }
  }

  private hurt(why: 'fall' | 'bees' | 'boulder' | 'drown'): void {
    const s = this.sim;
    this.sfx('hurt', { volume: 0.55 }); flash(this, 0xff5a4a, 200, 0.3); this.view.shake(0.3); this.rumble(220, 0.8);
    this.view.bits.burst(s.x, s.y + 1, s.z, 0xffffff, 14, 4, { up: 2, s: 0.22, life: 0.6 });
    this.play.say(why === 'fall' ? 'm_fall' : why === 'boulder' ? 'm_boulder' : why === 'bees' ? 'm_bees' : 'm_drown', undefined, true);
    if (why === 'drown') this.view.snap(s);
  }

  private stoneLit(n: number, first: boolean): void {
    const s = this.sim, p = s.isle.stones[n], b = this.view.bits;
    this.view.things.offer(n, s.x, s.y, s.z);
    this.time.delayedCall(850, () => {
      this.sfx('stone', { volume: 0.7 }); flash(this, 0xffe9a0, 380, 0.35); this.view.shake(0.14); this.rumble(260, 0.6);
      for (let q = 0; q < 3; q++) b.burst(p.x, p.y + 2.4, p.z, [LAMP, 0xffffff, 0x9fe0ff][q], 26, 6 + q * 2, { up: 2.5, s: 0.3, life: 1.3, g: 2, hard: false });
      const all = s.stones.size === 6;
      this.play.banner(t('b_stone'), S_BANNER, first ? t('b_leaf') : all ? t('b_all') : t('b_stones', { n: s.stones.size }), first || all ? 3600 : 2300);
    });
    this.save();
  }

  // ---------------------------------------------------------------- the screens

  private talk(n: number, line: string): void {
    const s = this.sim, p = s.isle.npcs[n];
    s.vx = s.vz = 0; s.yaw = Math.atan2(p.x - s.x, p.z - s.z);
    this.sfx('talk', { volume: 0.4 });
    this.view.before(s);
    this.view.hold();
    // the camera beside the two of them, on the side with the most air
    const w = s.isle.world, a = Math.atan2(p.x - s.x, p.z - s.z), mx = (p.x + s.x) / 2, mz = (p.z + s.z) / 2, y = Math.max(p.y, s.y);
    let best = -99, land = isLandscape();
    for (const da of [1.15, -1.15, 1.5, -1.5, 0.8, -0.8]) {
      const q = a + Math.PI + da, d = land ? 4.4 : 5.6, x = mx + Math.sin(q) * d, z = mz + Math.cos(q) * d, g = Math.max(w.ground(x, z), w.waterAt(x, z), w.ground(lerp(mx, x, 0.5), lerp(mz, z, 0.5)));
      const block = w.near(x, z).some((k) => Math.hypot(w.pillars[k].x - x, w.pillars[k].z - z) < w.pillars[k].r + 0.7 && w.pillars[k].y1 > y + 1) ? 3 : 0, near = Math.cos(this.view.yaw + Math.PI - q) * 0.5, v = -Math.max(0, g - y) * 3 - block + near;
      if (v > best) { best = v; this.talkCam.p.set(x, Math.max(y + 1.9, g + 1), z); }
    }
    this.talkCam.l.set(mx, y + (land ? 0.55 : 0.2), mz);
    this.phase = 'talk';
    this.panel = new TalkCard(this, this.host, p.id, line, () => { this.panel = null; this.view.release(); this.back(); this.save(); });
  }

  private eye = new THREE.Vector3();
  private talkView(dt: number): void {
    const c = this.view.w3.camera, k = 1 - Math.exp(-dt * 6);
    c.getWorldDirection(this.eye).multiplyScalar(c.position.distanceTo(this.talkCam.l)).add(c.position);
    c.position.lerp(this.talkCam.p, k);
    c.lookAt(this.eye.lerp(this.talkCam.l, k));
  }

  openMap(): void {
    if (this.blocked) return;
    this.phase = 'map'; this.sfx('page', { volume: 0.5 });
    this.panel = new MapScreen(this, this.host, this.sim, {
      canTravel: () => (this.sim.mode === 'ground' || this.sim.mode === 'ride' || this.sim.mode === 'canoe') && !this.sim.course && !this.sim.swarms.some((q) => q.angry > 0),
      close: () => { this.panel = null; this.back(); },
      travel: (n) => { this.panel = null; this.travel(n); },
    });
  }

  /** The side of a stone (or a camp) to arrive on: flat, free, and with no tree between the camera and the walker. */
  private arrival(p: { x: number; y: number; z: number }, w: Sim['isle']['world']): number {
    const trees = w.pillars.filter((k) => Math.hypot(k.x - p.x, k.z - p.z) < 15);
    let a = 0, bd = 1e9;
    for (let q = 0; q < 24; q++) {
      const r = q * (Math.PI / 12), sx = Math.sin(r), sz = Math.cos(r);
      let d = Math.abs(w.ground(p.x + sx * 3.6, p.z + sz * 3.6) - p.y) * 3;
      for (let m = 5; m <= 11; m += 2) d += Math.max(0, w.ground(p.x + sx * m, p.z + sz * m) - p.y) * 0.5;
      for (const k of trees) {
        const along = (k.x - p.x) * sx + (k.z - p.z) * sz, off = Math.abs((k.x - p.x) * sz - (k.z - p.z) * sx);
        if (Math.hypot(k.x - p.x - sx * 3.6, k.z - p.z - sz * 3.6) < k.r + 0.7) d += 8;
        else if (along > 3 && off < 2.6) d += 2.6 - off;
      }
      if (d < bd - 0.01) { bd = d; a = r; }
    }
    return a;
  }

  /** From stone to stone in a swirl of light. */
  private travel(n: number): void {
    const { width, height } = this.scale, veil = this.add.rectangle(0, 0, width, height, 0x0d2138).setOrigin(0).setScrollFactor(0).setDepth(9300).setAlpha(0);
    this.phase = 'travel'; this.sfx('travel', { volume: 0.55 });
    this.view.bits.burst(this.sim.x, this.sim.y + 1, this.sim.z, LAMP, 40, 4, { up: 4, s: 0.3, life: 0.9, g: -4, hard: false });
    this.tweens.add({
      targets: veil, alpha: 1, duration: 340, onComplete: () => {
        const p = this.sim.isle.stones[n], w = this.sim.isle.world;
        const a = this.arrival(p, w);
        this.sim.leaveAll();
        this.sim.place(p.x + Math.sin(a) * 3.6, p.z + Math.cos(a) * 3.6, a + Math.PI);
        this.view.snap(this.sim);
        this.save();
        this.phase = 'play';
        this.view.bits.burst(this.sim.x, this.sim.y + 1, this.sim.z, LAMP, 40, 5, { up: 2, s: 0.3, life: 1, g: 2, hard: false });
        this.tweens.add({ targets: veil, alpha: 0, duration: 420, onComplete: () => veil.destroy() });
      },
    });
  }

  // ---------------------------------------------------------------- the ends

  private lose(why: 'hearts' | 'days'): void {
    this.phase = 'over'; this.view.pose = 'rest';
    this.sim.vx = this.sim.vz = 0;
    clearRun(this.easy);
    this.play.setVisible(false); this.setTouch(false);
    this.sfx('lost', { volume: 0.5 });
    this.endGame({ win: false, title: t(why === 'hearts' ? 'loseHearts' : 'loseDays'), delay: 1300 });
  }

  /** A journey can go on while there is a festival day left. */
  canContinue(): boolean { return this.sim.day <= this.sim.tune.days; }
  /** The rewarded continue: at the last camp, every heart back. */
  revive(): void {
    const s = this.sim;
    s.revive(); s.events.length = 0;
    { const c = s.isle.camps[s.camp], a = this.arrival(c, s.isle.world); s.place(c.x + Math.sin(a) * 3.6, c.z + Math.cos(a) * 3.6, a + Math.PI); }
    this.view.pose = null; this.view.free = false;
    this.view.snap(this.sim); this.play.setVisible(true);
    this.back(); this.save();
  }

  private win(): void {
    this.phase = 'win'; this.winT = 0; this.winStep = 0;
    clearRun(this.easy);
    const s = this.sim, tr = s.isle.tree;
    s.vx = s.vz = 0; s.course = null;
    this.winHour = s.time; this.winYaw = Math.atan2(s.x - tr.x, s.z - tr.z); s.yaw = this.winYaw + Math.PI;
    this.view.before(s);
    this.view.hold(); this.view.pose = 'cheer';
    this.play.setVisible(false); this.setTouch(false);
    this.keyHint?.close();
    this.sfx('stone', { volume: 0.7 });
    this.view.bits.burst(s.x, s.y + 1.4, s.z, LAMP, 60, 6, { up: 5, s: 0.34, life: 1.6, g: -3, hard: false });
  }

  /** The Great Tree lights up from its foot to its crown, night falls, everybody dances. */
  private festival(dt: number): void {
    const s = this.sim, tr = s.isle.tree, b = this.view.bits, land = isLandscape(), cam = this.view.w3.camera;
    this.winT += dt;
    const T = this.winT, a = this.winYaw + 0.5 - T * 0.11, k = smooth(0, 3.4, T), d = lerp(land ? 13 : 15, land ? 27 : 40, k), y = lerp(4.2, land ? 9 : 12, k);
    // the sky goes to a deep dusk whatever the hour was
    const day = Math.floor(this.winHour / DAY_SECONDS) * DAY_SECONDS, h0 = this.winHour - day, want = 171;
    s.time = day + lerp(h0, h0 > 200 ? 200 : want, smooth(0.2, 3, T));
    this.eye.set(tr.x + Math.sin(a) * d, tr.y + y, tr.z + Math.cos(a) * d);
    if (T < 0.05) cam.position.lerp(this.eye, 0.4); else cam.position.lerp(this.eye, 1 - Math.exp(-dt * 2.6));
    cam.lookAt(tr.x, tr.y + lerp(3.4, land ? 8.6 : 7.4, k), tr.z);
    if (this.winStep === 0 && T > 0.9) { this.winStep = 1; this.view.things.party = this.winYaw; this.sfx('tree', { volume: 0.75 }); }
    if (this.winStep === 1 && T > 2.6) { this.winStep = 2; this.play.banner(t('b_win'), S_BANNER, t('b_winSub'), 3600, land ? 96 : 250); flash(this, 0xffe9a0, 500, 0.4); this.rumble(400, 0.7); }
    if (T > 2.6 && Math.floor(T * 3.2) !== Math.floor((T - dt) * 3.2)) { const q = Math.floor(T * 3.2), r = q * 2.4; b.burst(tr.x + Math.sin(r) * 11, tr.y + 13 + (q % 4) * 2.4, tr.z + Math.cos(r) * 11, [LAMP, 0xff8ab0, 0x8fe0ff, 0xb0f07a][q % 4], 34, 8, { up: 1.5, s: 0.42, life: 1.4, g: 4, hard: false }); this.sfx('spark', { volume: 0.22 }); }
    // the days and hearts to spare, once
    if (this.winStep === 2 && T > 5.4) { this.winStep = 3; const n = this.daysSpare(); this.addScore(n * SCORE.day); this.sfx('task', { volume: 0.5 }); this.play.banner(t('b_days', { n }), S_BANNER, '+' + n * SCORE.day, 1500, land ? 96 : 250); }
    if (this.winStep === 3 && T > 7.2) { this.winStep = 4; this.addScore(s.hearts * SCORE.heart); this.sfx('task', { volume: 0.5 }); this.play.banner(t('b_hearts', { n: s.hearts }), S_BANNER, '+' + s.hearts * SCORE.heart, 1500, land ? 96 : 250); }
    if (this.winStep === 4 && T > 9) { this.winStep = 5; this.endGame({ win: true, title: t('winTitle'), delay: 500 }); }
  }
  private daysSpare(): number { return Math.max(0, this.sim.tune.days - Math.floor(this.winHour / DAY_SECONDS) - 1); }

  // ---------------------------------------------------------------- for the checks and the store pictures

  /** Straight into play: no card on screen. */
  skip(): void { const p = this.panel; if (p instanceof ResumeCard) p.choose(false); if (this.panel instanceof StoryCard) this.panel.leave(); if (this.panel instanceof TalkCard) { this.panel.tap(); this.panel?.key('Escape'); } }
  startBot(): void { this.skip(); this.bot = new Player(this.sim); }
  /** Stands the walker in a cell of the world, looking `yaw`, the camera behind (or at `cam`). */
  go(i: number, j: number, yaw = Math.PI, cam = yaw): string { this.sim.leaveAll(); this.sim.place(cx(i), cx(j), yaw); this.view.snap(this.sim); this.view.yaw = cam; return `${this.sim.mode} ${this.sim.y.toFixed(1)}`; }
  at(x: number, z: number, yaw = Math.PI, cam = yaw): void { this.sim.leaveAll(); this.sim.place(x, z, yaw); this.view.snap(this.sim); this.view.yaw = cam; }
  /** Runs the rules on without drawing. */
  run(sec: number, i: Partial<Input> = {}): string { const s = this.sim; for (let k = 0; k < sec * 60 && !s.over; k++) { this.view.before(s); s.step(this.bot ? this.bot.step(STEP) : { ...idle(), ...i, jump: !!i.jump && k === 0 }); if (!s.over) s.events.length = 0; } this.setScore(s.score); this.view.stream(s.x, s.z, true); return `${s.mode} ${s.x.toFixed(1)},${s.y.toFixed(1)},${s.z.toFixed(1)}`; }
  /** Fireflies in the lantern (and stones lit), as if they had been found. */
  give(flies: number, stones = 0): void { const s = this.sim; for (const f of s.isle.flies) if (s.carried < flies + stones * STONE_COST && !s.flies.has(f.id)) s.flies.add(f.id); for (let n = 0; n < stones; n++) if (!s.stones.has(n)) { s.stones.add(n); s.spent += STONE_COST; s.leaf = true; } s.score = s.count(); this.setScore(s.score); }
  /** At the foot of the Great Tree with everything it needs: one press of USE away from the win. */
  atTree(): void { this.skip(); this.give(TREE_COST, 6); const q = this.sim.isle.tree; for (let r = 3; r < 6; r += 0.25) { this.at(q.x, q.z + r, Math.PI); if (Math.abs(this.sim.y - q.y) < 0.6) break; } }
  use(): void { this.useP = true; }
}
