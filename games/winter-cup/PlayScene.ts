// Ayvago Winter Cup: one winter cup of five events against three rivals (online: the other player
// and two rivals), then the medal table and the podium ceremony. The 3D world (the venues, built
// when an event first needs them, and the athletes) lives for the whole cup; each event is a small
// state machine in events/*.ts driven from here. Online (duel.ts) each screen runs its own athlete
// and draws the other one.
import Phaser from 'phaser';
import {
  ArcadeScene, t, isEasy, burst, flash, shake, showKeyHelp, labelAt, labelTexture, placeLabel, fitWidth, net, rng,
  quickChat, isModalOpen, upper, Para, type KeyHelpHint, type QuickChat,
} from '@core';
import { World3D, THREE } from '@core/three';
import { Athlete, celebrate } from './athlete';
import { playerKey, peerKey, pickRivals, OFFICIAL_MODEL } from './cast';
import { miniKey } from '@core/three';
import { portrait } from './portraits';
import { ordinal } from './strings';
import { Venues, TEAM_COLORS, type VenueBase } from './venue';
import { Pad } from './pad';
import { Particles3D, Confetti, Snowfall } from './fx3d';
import { CrowdLoop } from './crowd-audio';
import { EventCard, ResultsBoard, MedalTable, ChipBoard, callout, type Panel, type ResultLine, type TableLine, type Row } from './panels';
import { calloutStyle, S_HINT } from './callouts';
import { L, ly, cy, viewFov } from './layout';
import {
  EVENTS, type EventId, basePoints, beatsRecord, ranking, markText, rivalMark, rivalMisses, noteOf, MEDAL_BONUS, RECORD_BONUS, RECORDS, RIVAL_FORM,
} from './scoring';
import {
  SKATE_TUNE, JUMP_TUNE, BOB_TUNE, SLALOM_TUNE,
} from './physics';
import { XC_TUNE } from './biathlon';
import { groundReport, type GroundStats } from './ground';
import { SportEvent } from './events/base';
import { Skate } from './events/skate';
import { SkiJump } from './events/jump';
import { Bob } from './events/bob';
import { Slalom } from './events/slalom';
import { Biathlon } from './events/biathlon';
import { Duel, WAIT_LIMIT } from './duel';

export interface Entrant {
  /** Model key of the athlete's Mini Character. */
  model: string;
  /** Texture of the athlete's portrait on the boards (drawn when first needed: faceOf()). */
  face: string;
  name: string;
  color: number;
  /** This screen's player. */
  player: boolean;
  /** The online opponent. */
  peer: boolean;
  /** Ties on the boards go to the lower (solo: the player first; online: the seats, then the rivals). */
  prio: number;
  athlete: Athlete;
  medals: [number, number, number];
  total: number;
}

type Phase = 'card' | 'wait' | 'event' | 'results' | 'table' | 'podium' | 'end';

const MAKERS: Record<EventId, new (s: PlayScene) => SportEvent> = {
  skate: Skate, jump: SkiJump, bob: Bob, slalom: Slalom, biathlon: Biathlon,
};

/** The rivals' form: solo three rivals from strong to weaker, online two. */
const SOLO_BASES = [0.06, 0.38, 0.7];
const ONLINE_BASES = [0.16, 0.55];

export class PlayScene extends ArcadeScene {
  world!: World3D;
  venues!: Venues;
  pad!: Pad;
  fx!: Particles3D;
  confetti!: Confetti;
  snow!: Snowfall;
  crowdLoop!: CrowdLoop;
  entrants: Entrant[] = [];
  easy = false;
  online = false;
  /** Autopilot (tests and store art: `?autoplay`, or `__fc.auto = true`). */
  auto = false;
  /** Tests on slow software WebGL: `?speed=N` runs the cup N times faster (1 in play). */
  private speed = 1;
  /** performance.now() of the last update: the events run on real time (Phaser smooths delta). */
  private lastNow = 0;
  /** Game-time scale (slow motion). */
  slow = 1;
  private slowTarget = 1;
  private slowUntil = 0;
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camPosT = new THREE.Vector3();
  private camLookT = new THREE.Vector3();
  private camK = 4;
  private fovT = 50;
  phase: Phase = 'card';
  eventIndex = 0;
  event: SportEvent | null = null;
  /** The screen on top (event card, results, medal table), if any. */
  panel: Panel | null = null;
  /** Event widgets (cleared when the event ends). */
  ui!: Phaser.GameObjects.Container;
  private hintText!: Phaser.GameObjects.Image;
  private hintPara: Para | null = null;
  /** The pad's input count when the event began, and whether its hint has faded. */
  private hintInputs = 0;
  private hintGone = false;
  /** The event's time when the hint at the foot was (last) shown. */
  private hintAt = 0;
  private waitText: Phaser.GameObjects.Image | null = null;
  private clock = 0;
  private phaseT = 0;
  private podiumTime = 0;
  private podiumMedals: { img: Phaser.GameObjects.Image; e: Entrant; y: number }[] = [];
  private podiumOrder: Entrant[] = [];
  private podiumDone = false;
  private skipKey: ((e: KeyboardEvent) => void) | null = null;
  private keyHint: KeyHelpHint | null = null;
  /** Every entrant's mark per event (index 0 this player; online index 1 the opponent). */
  private marks: number[][] = [];
  /** The rivals' marks per event, decided at the start of the cup (seeded online). */
  private rivals: number[][] = [];
  /** More about every entrant's mark per event (the biathlon's misses per bout): rivals seeded, the player's own, the opponent's from the duel. */
  private extras: (number[] | undefined)[][] = [];
  private duel: Duel | null = null;
  private chat: QuickChat | null = null;
  private board: ChipBoard | null = null;
  private boardIdx: number[] = [];
  private official: Athlete | null = null;
  private resultsWait = -1;

  createGame(): void {
    this.easy = isEasy();
    this.online = net.active;
    this.auto = /[?&]autoplay\b/.test(location.search);
    this.speed = Phaser.Math.Clamp(Number(new URLSearchParams(location.search).get('speed')) || 1, 1, 8);
    this.time.timeScale = this.tweens.timeScale = this.speed;
    this.lastNow = 0;
    this.slow = this.slowTarget = 1;
    this.slowUntil = 0;
    this.phase = 'card';
    this.eventIndex = 0;
    this.event = null;
    this.panel = null;
    this.clock = 0;
    this.phaseT = 0;
    this.podiumTime = 0;
    this.podiumMedals = [];
    this.podiumOrder = [];
    this.podiumDone = false;
    this.skipKey = null;
    this.keyHint = null;
    this.marks = [];
    this.duel = null;
    this.chat = null;
    this.board = null;
    this.boardIdx = [];
    this.waitText = null;
    this.hintPara = null;
    this.hintInputs = 0;
    this.hintGone = false;
    this.hintAt = 0;
    this.resultsWait = -1;

    this.fovT = 50;
    this.world = new World3D(this, { fov: viewFov(50), background: 0xbcd8f0, fog: { color: 0xd6e7f6, near: 70, far: 420 }, far: 1300 });
    this.world.addLights({ sky: 0xeaf4ff, ground: 0xaebfd6, ambient: 1.75, intensity: 2.3, dir: [-0.5, 1, 0.45], extent: 32 });
    this.venues = new Venues(this.world, t('cup'));
    this.venues.use(this.venues.rink);
    this.fx = new Particles3D(this.world.scene);
    this.snow = new Snowfall(this.world.scene, 1300, new THREE.Vector3(26, 14, 26), 0.14);
    this.pad = new Pad(this);
    this.crowdLoop = new CrowdLoop(this);
    this.events.once('shutdown', () => this.venues.rink.mirror.dispose());

    // the field: the player (their ayvago.com character in 3D) and three rivals; online the
    // opponent takes the first rival's place, and the two rivals come from the round's seed
    const seed = this.online ? net.seed : (Math.random() * 2 ** 31) >>> 0;
    const rivals = pickRivals(this.online ? 2 : 3, rng.seeded(seed ^ 0x2545f491));
    const mySeat = this.online ? net.seat : 0;
    const peerName = upper(net.peerName || t('opponent')).slice(0, 12);
    const field = [
      { key: playerKey(), name: t('you'), player: true, peer: false, prio: mySeat, color: TEAM_COLORS[mySeat] },
      ...(this.online ? [{ key: peerKey(), name: peerName, player: false, peer: true, prio: 1 - mySeat, color: TEAM_COLORS[1 - mySeat] }] : []),
      ...rivals.map((r, k) => ({ key: r.key, name: r.name, player: false, peer: false, prio: (this.online ? 2 : 1) + k, color: TEAM_COLORS[(this.online ? 2 : 1) + k] })),
    ];
    this.entrants = field.map((c) => ({
      model: c.key, face: `face:${c.key}`, name: c.name, color: c.color, player: c.player, peer: c.peer, prio: c.prio,
      athlete: new Athlete(c.key, c.color), medals: [0, 0, 0] as [number, number, number], total: 0,
    }));
    this.events.once('shutdown', () => { this.entrants.forEach((e) => e.athlete.dispose()); this.official?.dispose(); });
    // the rivals' marks in every event, drawn once (the same on both screens online)
    const r = rng.seeded(seed ^ 0x6a09e667);
    const bases = this.online ? ONLINE_BASES : SOLO_BASES;
    const first = this.online ? 2 : 1;
    this.rivals = EVENTS.map((id) => this.entrants.map((_, i) => {
      if (i < first) return NaN;
      const weak = bases[i - first] + (r() - 0.5) * 0.6;
      return rivalMark(id, weak, this.easy, r);
    }));
    // the rivals' misses at the range (their own seeded draw, so the marks above stay as they were)
    const rx = rng.seeded(seed ^ 0x3c6ef372);
    this.extras = EVENTS.map((id) => this.entrants.map((_, i) => {
      if (id !== 'biathlon' || i < first) return undefined;
      return rivalMisses(bases[i - first] + (rx() - 0.5) * 0.5, this.easy, rx);
    }));
    this.official = new Athlete(miniKey(OFFICIAL_MODEL), 0xffffff);
    this.official.showMarks(true, false);
    const pod = this.venues.rink.podium.position;
    this.confetti = new Confetti(this.venues.rink.group, new THREE.Vector3(pod.x, 0, pod.z), 7);

    this.ui = this.add.container(0, 0).setDepth(9000);
    this.hintText = this.add.image(L().cx, L().hintY, '__DEFAULT').setDepth(9000).setAlpha(0);
    this.hud.setCenter('');
    this.world.onFrame = (dt) => this.frame(Math.min(0.1, dt) * this.speed);

    if (this.online) this.setupOnline();
    this.startEvent(0);
    // test hook: the running cup (Playwright checks events, marks and tuning from here)
    (window as unknown as { __fc?: unknown }).__fc = this;
  }

  private setupOnline(): void {
    const duel = new Duel(this);
    this.duel = duel;
    duel.onGo = (e, d) => {
      if (e !== this.eventIndex || this.phase !== 'wait') return;
      this.beginEvent(d);
    };
    duel.onMark = (e) => {
      if (duel.marks[e] !== undefined) {
        this.marks[e] ??= [];
        this.marks[e][1] = duel.marks[e]!;
      }
      if (this.board && e === this.eventIndex) this.fillBoard();
    };
    const { width } = this.scale;
    this.chat = quickChat(this, {
      button: { x: width - 52, y: 52, size: 70 },
      seatAnchor: (seat) => seat === net.playerIndex
        ? { x: L().cx - (L().land ? 300 : 150), y: L().land ? 470 : 860, dir: 'up' }
        : { x: width - 150, y: 110, dir: 'down' },
    });
  }

  /** The tuning of this run, Normal or Easy (for tests: compare the two). */
  get tune() {
    const d = this.easy ? 'easy' : 'normal';
    return {
      difficulty: d,
      skate: SKATE_TUNE[d], jump: JUMP_TUNE[d], bob: BOB_TUNE[d], slalom: SLALOM_TUNE[d], biathlon: XC_TUNE[d],
      rivals: Object.fromEntries(EVENTS.map((e) => [e, RIVAL_FORM[e][d]])),
    };
  }

  // ---------------------------------------------------------------- helpers for events

  get player(): Entrant {
    return this.entrants[0];
  }

  /** Local randomness (wind, the judges' spread): only this player's own run depends on it. */
  rand = (): number => Math.random();

  /** The rivals' marks of an event (NaN for the humans). */
  rivalMarks(id: EventId): number[] {
    return this.rivals[EVENTS.indexOf(id)];
  }

  /** The online opponent's mark in an event (NaN = none), undefined until it has arrived. */
  peerMark(id: EventId): number | undefined {
    return this.duel?.marks[EVENTS.indexOf(id)];
  }

  /** The online opponent's first-run mark of a two-run event (undefined until it has arrived). */
  peerRunMark(id: EventId): number | undefined {
    return this.duel?.runMarks[EVENTS.indexOf(id)];
  }

  /** What came with the opponent's first-run mark (the biathlon: the prone bout's misses). */
  peerRunExtra(id: EventId): number[] | undefined {
    return this.duel?.runExtras[EVENTS.indexOf(id)];
  }

  /** The rivals' extras of an event (the biathlon's misses per bout), by entrant. */
  rivalExtra(id: EventId): (number[] | undefined)[] {
    return this.extras[EVENTS.indexOf(id)];
  }

  /** Sends this player's first-run mark of the current two-run event (online), with its extra. */
  sendRunMark(m: number, extra?: number[]): void {
    this.duel?.sendRunMark(this.eventIndex, m, extra);
  }

  /** Shows or hides the standings chips (the biathlon's scope hides them in portrait). */
  setBoardVisible(v: boolean): void {
    this.board?.root.setVisible(v);
  }

  /** Swaps the hint at the foot for another one (a new phase of an event); it fades like the first. */
  eventHint(s: string): void {
    if (this.phase !== 'event') return;
    this.showHint(s);
    this.hintAt = this.phaseT;
    this.hintInputs = this.pad.inputs;
    this.hintGone = false;
  }

  /** Fades the hint at the foot now (the phase it explained is over). */
  endHint(): void {
    if (this.phase === 'event' && !this.hintGone) this.fadeHint();
  }

  /** The standings chips at the right: entrants `idx` with their marks in this event. */
  showBoard(title: string, idx: number[], top?: number): void {
    if (this.board) { this.board.root.destroy(); this.board = null; }
    const rows: Row[] = idx.map((i) => this.rowOf(this.entrants[i]));
    // portrait: under the race strip and the hint chips
    this.board = new ChipBoard(this, title, rows, '—', top ?? (L().land ? undefined : 230));
    this.boardIdx = idx;
    this.ui.add(this.board.root);
    this.fillBoard();
  }

  /** Redraws the standings chips (a two-run event's second run, a mark that came in). */
  refreshBoard(): void {
    this.fillBoard();
  }

  private fillBoard(): void {
    if (!this.board || !this.event) return;
    const ev = this.event, id = ev.id, e = this.eventIndex;
    this.boardIdx.forEach((i, k) => {
      const ent = this.entrants[i];
      const final = ent.peer ? this.duel?.marks[e] : this.rivals[e][i];
      const own = ev.boardText(i, final);
      const m = ev.boardMark(i, final);
      this.board!.values[k].setText(own ?? (m === undefined ? '—' : markText(id, m)));
    });
  }

  private rowOf(e: Entrant): Row {
    return { face: this.faceOf(e), name: e.name, color: e.color, player: e.player, peer: e.peer };
  }

  /** Shows one venue (in its light) and puts every athlete in it, standing, with no gear on. */
  useVenue(venue: VenueBase): void {
    const vs = this.venues, v = venue.group;
    vs.use(venue);
    for (const e of this.entrants) {
      v.add(e.athlete.root);
      const a = e.athlete;
      a.root.visible = true;
      a.root.rotation.set(0, 0, 0);
      a.wearSkis(false);
      a.wearSkates(false);
      a.wearPoles(false);
      a.wearRifle(false);
      a.splay = 0;
      a.skiGround = null;
      a.setGhost(false);
      a.setPose('none');
      a.showMarks(true);
      a.lift = 0;
      a.pitch = 0;
      a.roll = 0;
      a.face(0);
      a.play('idle', { fade: 0 });
    }
    // the starter beside the skating start
    if (this.official) {
      const o = this.official;
      o.root.visible = venue === vs.rink;
      vs.rink.group.add(o.root);
    }
    this.fx.clear();
  }

  /** The starter: at (x, z) of the rink, facing `yaw`. */
  placeOfficial(x: number, z: number, yaw: number, clip: 'idle' | 'interact-right' | 'emote-yes' = 'idle'): void {
    const o = this.official;
    if (!o) return;
    o.root.position.set(x, 0, z);
    o.face(yaw);
    o.play(clip, { fade: 0.25 });
  }

  /** The event's own right-hand HUD text (race clock, points); ignored once the event has ended. */
  eventHud(text: string): void {
    if (this.phase === 'event' || text === '') this.hud.setRight(this.phase === 'event' ? text : '');
  }

  /** Moves the camera smoothly towards a position, looking at a point (venue coordinates). */
  camTo(pos: THREE.Vector3, look: THREE.Vector3, k = 4): void {
    this.camPosT.copy(pos);
    this.camLookT.copy(look);
    this.camK = k;
  }

  /** Where the camera is heading (its target position and look point). */
  camTarget(): { pos: THREE.Vector3; look: THREE.Vector3 } {
    return { pos: this.camPosT.clone(), look: this.camLookT.clone() };
  }

  /** Cuts the camera to a shot at once. */
  cut(pos: THREE.Vector3, look: THREE.Vector3): void {
    this.camTo(pos, look, 4);
    this.camPos.copy(this.camPosT);
    this.camLook.copy(this.camLookT);
    this.applyCam();
  }

  fov(f: number, now = false): void {
    this.fovT = f;
    if (now) {
      this.world.camera.fov = viewFov(f);
      this.world.camera.updateProjectionMatrix();
    }
  }

  /** Slow motion: game time runs at `scale` for `ms` real milliseconds. */
  slowMo(scale: number, ms: number): void {
    this.slowTarget = scale;
    this.slow = Math.min(this.slow, scale + 0.2);
    this.slowUntil = this.clock + ms / 1000;
  }

  /** Game pixels of a point in the current venue. */
  screenOf(p: THREE.Vector3): { x: number; y: number; visible: boolean } {
    return this.world.toScreen(p.clone());
  }

  /** A floating word over a point of the venue. */
  popAt(p: THREE.Vector3, s: string, color = '#ffffff', size = 30): void {
    const sp = this.screenOf(p);
    if (!sp.visible) return;
    const x = Phaser.Math.Clamp(sp.x, 120, this.scale.width - 120), y = Phaser.Math.Clamp(sp.y, 150, this.scale.height - 200);
    const text = labelAt(this, x, y, s, calloutStyle(color, size)).setDepth(9050);
    text.setScale(0.5);
    this.tweens.add({ targets: text, scale: 1, duration: 180, ease: 'Back.easeOut' });
    this.tweens.add({ targets: text, y: y - 60, alpha: 0, delay: 500, duration: 500, onComplete: () => text.destroy() });
  }

  call(s: string, color?: string, o?: { y?: number; size?: number; hold?: number }): void {
    callout(this, s, color, o);
  }

  /** 3D particles at a point of the current venue. */
  emit(p: THREE.Vector3, n: number, colors: number[], o?: Parameters<Particles3D['emit']>[3]): void {
    this.fx.emit(p.clone(), n, colors, o);
  }

  burstAt(p: THREE.Vector3, colors: number[], n = 16): void {
    const sp = this.screenOf(p);
    if (sp.visible) burst(this, sp.x, sp.y, colors, n, 220);
  }

  cheer(level = 1, roar = true): void {
    for (const c of this.venues.crowds) if (c.venue.visible) c.crowd.cheer(level);
    if (roar) this.sfx('roar', { volume: 0.3 + level * 0.4 });
    this.crowdLoop.level(0.16 + level * 0.25, 300);
    this.time.delayedCall(1800, () => this.crowdLoop.level(0.16, 1500));
  }

  shake(i = 0.006, ms = 200): void {
    shake(this, i, ms);
  }

  flash(c = 0xffffff, alpha = 0.3): void {
    flash(this, c, 120, alpha);
  }

  /** The athlete's portrait for the boards, drawn by the 3D renderer the first time. */
  private faceOf(e: Entrant): string {
    return portrait(this, this.world.renderer, e.face, e.model, { clip: 'idle', at: 0, bust: true });
  }

  // ---------------------------------------------------------------- the cup

  private startEvent(i: number): void {
    this.eventIndex = i;
    this.teardownEventUi(true);
    this.ui.setVisible(true);
    this.slow = this.slowTarget = 1;
    const id = EVENTS[i];
    const ev = new MAKERS[id](this);
    this.event = ev;
    ev.setup();
    if (id === 'skate') this.placeOfficial(-45 + 3, 29 - 8.5, Math.PI / 2 + 0.6);
    this.hud.setCenter(L().land ? `${i + 1}/5 · ${t('ev_' + id)}` : `${i + 1}/5`);
    this.pad.set([]);
    this.hintText.setAlpha(0);
    this.phase = 'card';
    this.phaseT = 0;
    const touch = this.pad.touch;
    const rec = RECORDS[id];
    const card = () => {
      if (this.event !== ev || this.isOver) return;
      this.panel = new EventCard(this, {
        n: i + 1,
        name: t('ev_' + id),
        hint: t(`h_${id}_${touch ? 't' : 'k'}`),
        record: `${t('record').replace('!', '')}: ${markText(id, rec)}`,
        picture: portrait(this, this.world.renderer, `pic:${id}:${this.player.model}`, this.player.model, { w: 192, h: 224, ...ev.picture() }),
        touch,
      }, () => this.ready());
    };
    // the first card comes in after a short look at the venue: its 3D picture waits for the GPU,
    // which is still busy with the new world's shaders in the first frames
    if (i === 0) this.time.delayedCall(450, card);
    else card();
  }

  /** READY on the card: solo the event starts; online it waits for the other player's READY. */
  private ready(): void {
    if (!this.event || this.isOver) return;
    if (!this.duel) {
      this.beginEvent(1.1 + Math.random() * 1.3);
      return;
    }
    this.phase = 'wait';
    this.phaseT = 0;
    this.showWait(t('waitPeer'));
    this.duel.ready(this.eventIndex);
  }

  private showWait(s: string): void {
    this.waitText?.destroy();
    const w = fitWidth(labelAt(this, L().cx, cy(300), s, calloutStyle('#ffffff', 34)), L().callW).setDepth(9100);
    this.tweens.add({ targets: w, alpha: 0.4, duration: 700, yoyo: true, repeat: -1 });
    this.waitText = w;
  }

  private hideWait(): void {
    this.waitText?.destroy();
    this.waitText = null;
  }

  private beginEvent(wait: number): void {
    if (!this.event || this.isOver) return;
    this.hideWait();
    this.phase = 'event';
    this.phaseT = 0;
    this.pad.set(this.event.buttons());
    this.pad.reset();
    this.showHint(t(`h_${this.event.id}_${this.pad.touch ? 't' : 'k'}`));
    this.hintInputs = this.pad.inputs;
    this.hintGone = false;
    this.hintAt = 0;
    this.event.begin(wait);
  }

  /** Desktop, once per browser: every key along the bottom when the event really starts. */
  showKeys(): void {
    if (this.phase === 'event' && !this.keyHint && !this.isOver) this.keyHint = showKeyHelp(this, { bottom: L().keysBottom });
    if (this.official && this.event?.id === 'skate') this.official.play('interact-right', { fade: 0.15 });
  }

  /** Called by an event when its mark is in and the moment has played out. */
  finishEvent(): void {
    if (this.phase !== 'event' || !this.event) return;
    const ev = this.event, e = this.eventIndex;
    const mine = ev.myMark();
    this.marks[e] = [...this.rivals[e]];
    this.marks[e][0] = mine === undefined ? NaN : mine;
    this.extras[e][0] = Number.isNaN(this.marks[e][0]) ? undefined : ev.myExtra();
    if (this.duel) {
      this.duel.sendMark(e, this.marks[e][0], this.extras[e][0]);
      this.marks[e][1] = this.duel.marks[e] ?? NaN;
    }
    this.phase = 'results';
    this.phaseT = 0;
    this.pad.releaseAll();
    this.time.delayedCall(ev.resultDelay, () => {
      // the cup moved on meanwhile (the skipTo test hook): this event's board is not wanted
      if (this.event !== ev || this.isOver) return;
      if (this.duel && this.duel.marks[e] === undefined) {
        this.resultsWait = 0;
        this.showWait(t('waitMark'));
      } else this.showResults(e);
    });
  }

  /** Points, places and medals of every event so far, from the marks (both screens agree). */
  private tally(upTo: number): ResultLine[][] {
    for (const en of this.entrants) { en.total = 0; en.medals = [0, 0, 0]; }
    const prio = this.entrants.map((en) => en.prio);
    const out: ResultLine[][] = [];
    for (let e = 0; e <= upTo; e++) {
      const id = EVENTS[e];
      const marks = [...this.marks[e]];
      if (this.duel) marks[1] = this.duel.marks[e] ?? NaN;
      const places = ranking(id, marks, prio);
      out.push(this.entrants.map((en, i) => {
        const record = beatsRecord(id, marks[i]);
        const pts = basePoints(id, marks[i]);
        const valid = !Number.isNaN(marks[i]);
        const bonus = valid ? MEDAL_BONUS[places[i]] + (record ? RECORD_BONUS : 0) : 0;
        if (valid && places[i] < 3) en.medals[places[i]]++;
        en.total += pts + bonus;
        const extra = en.peer ? this.duel?.extras[e] : this.extras[e]?.[i];
        const note = valid ? noteOf(id, extra) : undefined;
        return { ...this.rowOf(en), place: places[i], mark: markText(id, marks[i]), points: pts, bonus, record, note };
      }));
    }
    return out;
  }

  private showResults(e: number): void {
    this.hideWait();
    this.resultsWait = -1;
    // the event's HUD, buttons and hint go before the board (the event behind it may still run)
    this.teardownEventUi(false);
    const id = EVENTS[e];
    const lines = this.tally(e)[e];
    const mine = lines[0];
    this.setScore(this.player.total);
    const last = e === EVENTS.length - 1;
    const valid = !Number.isNaN(this.marks[e][0]);
    if (valid && mine.place === 0) {
      this.sfx('gold', { volume: 0.8, exact: true });
      this.cheer(1);
      burst(this, L().cx, ly(120), [0xffd23f, 0xffffff, 0x3ee6ff], 40, 320);
    } else if (valid && mine.place < 3) {
      this.sfx('medal', { volume: 0.7, exact: true });
      this.cheer(0.6);
    } else this.sfx('lose', { volume: 0.5 });
    if (mine.record) this.time.delayedCall(900, () => { this.sfx('record', { volume: 0.7 }); callout(this, t('record'), '#ffd23f', { y: L().land ? 678 : L().H - 150, size: 34, hold: 1600 }); });
    this.panel = new ResultsBoard(this, t('ev_' + id), lines, this.player.total, last, () => {
      this.event?.cleanup();
      this.event = null;
      if (last) this.showTable();
      else this.startEvent(e + 1);
    });
  }

  /** Takes down an event's HUD: its widgets, its touch buttons, the hint, the clock. */
  private teardownEventUi(destroy: boolean): void {
    this.keyHint?.close();
    this.keyHint = null;
    if (destroy) { this.ui.removeAll(true); this.board = null; }
    this.ui.setVisible(false);
    this.pad.releaseAll();
    this.pad.set([]);
    this.hintText.setAlpha(0);
    this.hintPara?.destroy();
    this.hintPara = null;
    this.hud.setRight('');
  }

  /** The event's one-line hint at the bottom (between the thumb buttons on touch screens). */
  private showHint(s: string): void {
    this.hintPara?.destroy();
    this.hintPara = null;
    if (!L().land) {
      // portrait: two lines across the foot of the screen, under the thumb buttons
      const p = new Para(this, L().cx, 0, s, S_HINT, 660, 0.5, 26).setDepth(9000);
      p.y = L().hintY - p.textHeight / 2 + (p.textHeight > 30 ? -4 : 0);
      this.hintPara = p;
      return;
    }
    const maxW = this.pad.touch ? L().hintTouchW : L().hintKeysW;
    placeLabel(this.hintText, labelTexture(this, s, S_HINT)).setAlpha(0.95);
    fitWidth(this.hintText, maxW);
  }

  private fadeHint(): void {
    this.hintGone = true;
    const targets = [this.hintText, this.hintPara].filter(Boolean);
    this.tweens.add({ targets, alpha: 0, duration: 600 });
  }

  private standings(): Entrant[] {
    return [...this.entrants].sort((a, b) => b.total - a.total || a.prio - b.prio);
  }

  private showTable(): void {
    this.phase = 'table';
    this.phaseT = 0;
    this.teardownEventUi(true);
    this.hud.setCenter(t('medalTable'));
    this.tally(EVENTS.length - 1);
    this.setScore(this.player.total);
    const order = this.standings();
    const lines: TableLine[] = order.map((e) => ({ ...this.rowOf(e), medals: e.medals, total: e.total }));
    this.sfx('tick');
    this.panel = new MedalTable(this, lines, () => this.startPodium(order));
  }

  private startPodium(order: Entrant[]): void {
    this.phase = 'podium';
    this.phaseT = 0;
    this.teardownEventUi(true);
    this.podiumOrder = order;
    this.podiumTime = 0;
    this.hud.setCenter(t('podium'));
    this.useVenue(this.venues.rink);
    this.official!.root.visible = false;
    const pod = this.venues.rink.podium.position;
    const xs = [0, -2.1, 2.1], hs = [1.0, 0.7, 0.45];
    order.forEach((e, i) => {
      const a = e.athlete;
      a.showMarks(i === 3, false);
      if (i < 3) {
        a.root.position.set(pod.x + xs[i], hs[i], pod.z);
        a.face(Math.PI / 2 + (i === 1 ? -0.2 : i === 2 ? 0.2 : 0));
      } else {
        a.root.position.set(pod.x + 4.8, 0, pod.z + 0.8);
        a.face(Math.PI / 2 + 0.5);
      }
      a.play('idle', { fade: 0 });
    });
    const back = L().land ? 1 : 1.5;
    this.cut(new THREE.Vector3(pod.x + 0.4, 2.6, pod.z + 11 * back), new THREE.Vector3(pod.x, 1.6, pod.z));
    this.camTo(new THREE.Vector3(pod.x, 2.3, pod.z + 7.2 * back), new THREE.Vector3(pod.x, 1.9, pod.z), 0.6);
    this.fov(46);
    this.confetti.start();
    this.cheer(1);
    this.crowdLoop.level(0.4, 500);
    this.sfx('podium', { volume: 0.8, exact: true });
    this.podiumMedals = order.slice(0, 3).map((e, i) => {
      const img = this.add.image(0, 0, ['medal-gold', 'medal-silver', 'medal-bronze'][i]).setDepth(9050).setScale(0).setAlpha(0);
      this.tweens.add({ targets: img, scale: 1.0, alpha: 1, delay: 900 + (2 - i) * 450, duration: 400, ease: 'Back.easeOut', onStart: () => this.sfx('tick') });
      return { img, e, y: hs[i] };
    });
    const place = order.findIndex((e) => e.player);
    // online the duel decides: the human with the higher cup total wins
    const peer = this.entrants.find((e) => e.peer);
    const outcome = peer ? (this.player.total > peer.total ? 'win' : this.player.total < peer.total ? 'lose' : 'draw') : null;
    const title = outcome === 'win' ? t('youWin') : outcome === 'lose' ? t('youLose') : outcome === 'draw' ? t('draw')
      : place === 0 ? t('champion') : t('placeTitle', { n: ordinal(place + 1) });
    const big = place === 0 ? t('champion') : t('placeTitle', { n: ordinal(place + 1) });
    this.time.delayedCall(2200, () => {
      if (this.isOver) return;
      const txt = fitWidth(labelAt(this, L().cx, ly(150), big, calloutStyle(place === 0 ? '#ffd23f' : '#ffffff', 66)), L().callW).setDepth(9100);
      const sc = txt.scale;
      txt.setScale(sc * 0.3);
      this.tweens.add({ targets: txt, scale: sc, duration: 400, ease: 'Back.easeOut' });
      if (place === 0) burst(this, L().cx, ly(150), [0xffd23f, 0xffffff, 0x3ee6ff], 50, 380);
      this.podiumDone = true;
    });
    const end = () => {
      if (this.isOver || this.phase === 'end') return;
      this.phase = 'end';
      if (outcome) this.endGame({ win: outcome === 'win', draw: outcome === 'draw', title, delay: 300 });
      else this.endGame({ win: place === 0, title, delay: 300 });
    };
    this.time.delayedCall(6500, end);
    this.skipKey = (e: KeyboardEvent) => { if (this.podiumDone && (e.code === 'Space' || e.code === 'Enter')) end(); };
    this.input.keyboard?.on('keydown', this.skipKey);
    this.input.on('pointerup', () => { if (this.podiumDone && !this.online) end(); });
  }

  /**
   * Test hook (finale recipes, store art): goes straight to event `i` as if the earlier events
   * had been run, with the player's marks `mine` (the rivals keep their own). Never ends the cup.
   */
  skipTo(i: number, mine: number[] = []): void {
    if (this.isOver || i < 0 || i >= EVENTS.length) return;
    this.panel?.close();
    this.panel = null;
    this.event?.cleanup();
    this.event = null;
    this.hideWait();
    this.resultsWait = -1;
    for (let e = 0; e < i; e++) {
      this.marks[e] = [...this.rivals[e]];
      this.marks[e][0] = mine[e] ?? NaN;
      this.extras[e][0] = undefined;
    }
    if (i > 0) { this.tally(i - 1); this.setScore(this.player.total); }
    this.startEvent(i);
  }

  /**
   * Dev test hook (`__fc.groundCheck()`): builds every venue and checks every placed prop against
   * the snow under it (ground.ts): the floaters and the props buried too deep, per venue.
   */
  groundCheck(): GroundStats[] {
    const cur = this.venues.current;
    const out = this.venues.all().map((v) => groundReport(v.name, v.group, v.placer.recs));
    if (cur) this.venues.use(cur);
    return out;
  }

  // ---------------------------------------------------------------- frame

  updateGame(_time: number, delta: number): void {
    // real time between frames (Phaser's delta is smoothed, which slows a struggling machine's
    // cup to a crawl), at most 0.1 s a frame; the events substep their physics
    const now = performance.now();
    const real = this.lastNow ? (now - this.lastNow) / 1000 : delta / 1000;
    this.lastNow = now;
    const rdt = Math.min(0.1, real) * this.speed;
    this.clock += rdt;
    this.phaseT += rdt;
    if (this.clock > this.slowUntil) this.slowTarget = 1;
    this.slow += (this.slowTarget - this.slow) * Math.min(1, rdt * 6);
    const dt = rdt * this.slow;
    this.pad.enabled = !isModalOpen(this);
    const ev = this.event, e = this.eventIndex;
    if (this.auto) this.autopilot(dt);
    if (ev && (this.phase === 'event' || this.phase === 'results')) ev.update(dt, rdt);
    else if (ev && (this.phase === 'card' || this.phase === 'wait')) ev.idle(rdt);
    if (this.duel) {
      this.duel.update(rdt);
      if (ev && (this.phase === 'event' || this.phase === 'results')) this.duel.send(e, ev.netState());
      if (ev && this.phase !== 'table') ev.showPeer(this.duel.peerAt(e), dt);
      // waiting for the opponent's mark before the results board (at most WAIT_LIMIT seconds)
      if (this.resultsWait >= 0) {
        this.resultsWait += rdt;
        if (this.duel.marks[e] !== undefined || this.resultsWait > WAIT_LIMIT) this.showResults(e);
      }
    }
    // the hint at the foot fades once play is under way: seven seconds in once the player has pressed, or
    // ten seconds in at the latest (the event card keeps the full text)
    if (this.phase === 'event' && !this.hintGone && this.phaseT - this.hintAt > (this.pad.inputs > this.hintInputs ? 7 : 10)) this.fadeHint();
    if (this.phase === 'podium' || this.phase === 'end') this.updatePodium(rdt);
    for (const en of this.entrants) en.athlete.update(dt);
    this.official?.update(dt);
  }

  /** The autopilot: READY, NEXT and the event's own bot. */
  private autopilot(dt: number): void {
    const p = this.panel as (Panel & { closed?: boolean }) | null;
    if (p && !p.closed && this.phaseT > 1.2 && (this.phase === 'card' || this.phase === 'table' || (this.phase === 'results' && this.phaseT > 3.5))) {
      this.phaseT = 0;
      p.go();
    }
    if (this.event && this.phase === 'event') this.event.bot(dt);
  }

  private updatePodium(dt: number): void {
    this.podiumTime += dt;
    const tt = this.podiumTime;
    this.podiumOrder.forEach((e, i) => {
      const a = e.athlete;
      if (i === 0) celebrate(a, tt);
      else if (i < 3) a.play(tt > 1.6 && Math.floor((tt - 1.6) / 2.4 + i * 0.5) % 2 === 0 ? 'emote-yes' : 'idle', { fade: 0.3 });
      else a.play(tt > 0.8 && tt < 2.2 ? 'emote-no' : 'idle', { fade: 0.3 });
    });
    for (const m of this.podiumMedals) {
      const p = m.e.athlete.root.position.clone().add(new THREE.Vector3(0, 2.25, 0));
      const sp = this.world.toScreen(p.add(this.venues.rink.group.position));
      m.img.setPosition(sp.x, sp.y + Math.sin(this.podiumTime * 3) * 4);
    }
  }

  /** Runs every rendered frame (also under the cards): camera, crowds, snow, effects. */
  private frame(dt: number): void {
    if (!this.world) return;
    const k = 1 - Math.exp(-this.camK * dt);
    this.camPos.lerp(this.camPosT, k);
    this.camLook.lerp(this.camLookT, k);
    const cam = this.world.camera;
    const fovT = viewFov(this.fovT);
    if (Math.abs(cam.fov - fovT) > 0.01) {
      cam.fov += (fovT - cam.fov) * Math.min(1, dt * 3.5);
      cam.updateProjectionMatrix();
    }
    this.applyCam();
    const time = performance.now() / 1000;
    for (const c of this.venues.crowds) if (c.venue.visible) c.crowd.update(dt, time);
    this.fx.update(dt * this.slow);
    this.confetti.update(dt, time);
    this.snow.update(dt * this.slow, time, cam.position, 0.5);
    this.venues.sky.position.copy(cam.position);
    this.event?.frame(dt, time);
  }

  private applyCam(): void {
    this.world.camera.position.copy(this.camPos);
    this.world.camera.lookAt(this.camLook);
    this.world.followSun(this.camLook);
  }
}

