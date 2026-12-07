// Twin Corridor's play scene: the corridor of rooms, two twins, solo and online co-op.
//
// One set of rules (sim.ts) runs on one machine: in solo play here, online on the host. The guest
// sends what its player pressed ('in': a step, USE, UNDO, RESET) and the host applies it to the
// shared state and sends the whole compact state back ('st', at most a few hundred bytes) after
// every change and every 1.2 s as a heartbeat. Both screens draw only from that state, by
// comparing it with the one before (`present`), so they always show the same room.
import {
  Phaser, ArcadeScene, Controls, StickDir, Button, TouchFace, hudChip, HudChip, HUD_ROW_Y, HUD_ROW2_Y, HUD_MARGIN,
  hudRightEdge, burst, t, loc, txt, net, storage, quickChat, isModalOpen, showKeyHelp, isLandscape, peerCharacter,
  type QuickChat, type KeyHelpHint,
} from '@core';
import { World3D, THREE, playerCharacter3d, miniKey, CHARACTER_MODELS } from '@core/three';
import { ROOMS } from './rooms';
import {
  parseRoom, cloneState, derive, move, use, useTarget, roomScore, applyToken, K,
  type Room, type State, type Dir, type Outcome, type Derived,
} from './sim';
import { Kit, RoomView, Twin, SKY, TWIN_COLORS, twinCss } from './view';

type Act = { k: 'm'; d: Dir } | { k: 'u' } | { k: 'z' } | { k: 'r' };
type Phase = 'choose' | 'play' | 'clear' | 'transition' | 'done';
/** What the host tells the guest happened, so both screens play the same animation and sound. */
type Fx = [who: 0 | 1, kind: 'm' | 'u' | 'z' | 'r' | '', out: Outcome | ''];

/** The compact state the host sends ('st'). */
interface Wire {
  /** Room index. */
  r: number;
  a: number; b: number; fa: Dir; fb: Dir;
  o: number[]; c: 0 | 1; m: number[]; s: number;
  /** Run score, stars per room so far. */
  sc: number; st: number[];
  /** Sequence number (heartbeats repeat the last one). */
  n: number;
  fx?: Fx;
  /** Stars of the room just cleared. */
  cl?: number;
  /** The corridor is complete. */
  d?: 1;
}

const SAVE_KEY = 'twin-corridor:run';
interface Save { room: number; score: number; stars: number[] }

/** Seconds of the room-clear celebration before the next room. */
const CLEAR_TIME = 1.9;
/** Seconds the camera takes from one room to the next. */
const PAN_TIME = 1.0;
/** Holding the UNDO button this long resets the room. */
const HOLD_RESET = 0.65;
const ELEV = THREE.MathUtils.degToRad(48);

export class PlayScene extends ArcadeScene {
  private world!: World3D;
  private kit!: Kit;
  private controls!: Controls;
  private stick!: StickDir;
  private chat: QuickChat | null = null;
  private keyHint: KeyHelpHint | null = null;

  /** Index of the room being played. */
  roomIdx = 0;
  room!: Room;
  state!: State;
  private derived!: Derived;
  private history: State[] = [];
  phase: Phase = 'play';
  private views = new Map<number, RoomView>();
  twins!: [Twin, Twin];
  /** Solo: the twin the player moves. Online: this player's twin. */
  active: 0 | 1 = 0;
  /** Stars earned per room in this run (index by room). */
  stars: number[] = [];
  private pending: Act | null = null;
  private timer = 0;
  private seq = 0;
  private lastWire: Wire | null = null;
  private heartbeat = 0;
  private sentAt = 0;
  private stepFoot = 0;

  // camera
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camFrom = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  private camTo = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  private camT = 1;

  // HUD and buttons
  private stepsChip!: HudChip;
  private twinChip: HudChip | null = null;
  private partnerChip: HudChip | null = null;
  private undoFace: TouchFace | null = null;
  private undoRing: Phaser.GameObjects.Graphics | null = null;
  private holdT = -1;
  private endBtn: Button | null = null;
  private endArmed = false;
  private endArmTimer?: Phaser.Time.TimerEvent;
  private banner: Phaser.GameObjects.Container | null = null;
  private nameTag: Phaser.GameObjects.Text | null = null;
  private choosePanel: Phaser.GameObjects.Container | null = null;
  private keyZ?: Phaser.Input.Keyboard.Key;

  get online(): boolean { return net.active; }
  /** The host (or solo play) owns the rules. */
  get authority(): boolean { return !net.active || net.isHost; }
  /** The twin this screen's player moves now. */
  get mine(): 0 | 1 { return this.online ? net.seat : this.active; }

  createGame(): void {
    // reset everything: the same scene instance restarts
    this.views = new Map();
    this.history = [];
    this.stars = [];
    this.pending = null;
    this.timer = 0;
    this.seq = 0;
    this.lastWire = null;
    this.heartbeat = 0;
    this.sentAt = 0;
    this.stepFoot = 0;
    this.active = 0;
    this.phase = 'play';
    this.camT = 1;
    this.holdT = -1;
    this.endBtn = null;
    this.endArmed = false;
    this.endArmTimer = undefined;
    this.banner = null;
    this.nameTag = null;
    this.choosePanel = null;
    this.chat = null;
    this.twinChip = null;
    this.partnerChip = null;
    this.undoFace = null;
    this.undoRing = null;

    this.world = new World3D(this, { fov: 38, background: SKY, fog: { color: SKY, near: 22, far: 46 } });
    this.world.addLights({ sky: 0xf4eeff, ground: 0x9c8fb8, ambient: 1.9, intensity: 1.7, sun: 0xfff1dc, dir: [-0.45, 1, 0.55], extent: 9 });
    this.kit = new Kit();
    const kit = this.kit;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kit.dispose());

    // the twins: online each player's own character; solo the player's and a partner
    const keyA = this.online ? (net.seat === 0 ? playerCharacter3d() : miniKey(CHARACTER_MODELS[peerCharacter()])) : playerCharacter3d();
    const keyB = this.online ? (net.seat === 1 ? playerCharacter3d() : miniKey(CHARACTER_MODELS[peerCharacter()])) : miniKey(CHARACTER_MODELS[peerCharacter()]);
    this.twins = [new Twin(kit, keyA, 0), new Twin(kit, keyB, 1)];
    for (const tw of this.twins) this.world.scene.add(tw.root);

    this.buildControls();
    this.buildHud();
    this.world.onFrame = (dt) => this.frame(dt);

    if (this.online) {
      net.onScene(this, 'st', (w: Wire) => this.receive(w));
      net.onScene(this, 'in', (a: Act) => { if (net.isHost) this.apply(1, a); });
      net.onScene(this, 'hi', () => { if (net.isHost && this.lastWire) net.send('st', this.lastWire); });
      if (!net.isHost) net.send('hi', {});
    }

    const save = this.online ? null : storage.get<Save | null>(SAVE_KEY, null);
    if (save && save.room > 0 && save.room < ROOMS.length) {
      this.loadRoom(save.room, true);
      this.setScore(save.score);
      this.stars = save.stars.slice(0, save.room);
      this.showChoose(save);
    } else {
      this.loadRoom(0, true);
      this.startRoomUi();
    }
    // the host's first state, so the guest's screen starts from the same room
    this.broadcast();
    // desktop, once: the keys along the bottom; the room goes on underneath
    this.keyHint = showKeyHelp(this);
  }

  // ------------------------------------------------------------------ rooms

  /** Builds room `idx` (and the next one ahead) and puts the twins at its start. */
  private loadRoom(idx: number, fresh: boolean): void {
    for (const v of this.views.values()) v.destroy();
    this.views.clear();
    this.roomIdx = idx;
    this.room = parseRoom(ROOMS[idx]);
    this.state = cloneState(this.room.start);
    this.history = [];
    this.derived = derive(this.room, this.state);
    const view = new RoomView(this.kit, this.room, idx, new THREE.Vector3(0, 0, 0), this.state);
    this.world.scene.add(view.group);
    this.views.set(idx, view);
    this.buildAhead(idx);
    this.placeTwins(view, fresh);
    this.fitCamera(view, true);
    this.refreshHud();
  }

  /** The next room, built beyond this one's exit so the corridor goes on into the haze. */
  private buildAhead(idx: number): void {
    const cur = this.views.get(idx);
    if (!cur || idx + 1 >= ROOMS.length || this.views.has(idx + 1)) return;
    const room = parseRoom(ROOMS[idx + 1]);
    const z = cur.origin.z - (cur.room.h - 1) / 2 - (room.h - 1) / 2 - 3.1;
    const v = new RoomView(this.kit, room, idx + 1, new THREE.Vector3(0, 0, z), room.start);
    this.world.scene.add(v.group);
    this.views.set(idx + 1, v);
  }

  private get view(): RoomView { return this.views.get(this.roomIdx)!; }

  private placeTwins(view: RoomView, drop: boolean): void {
    this.twins.forEach((tw, k) => {
      const p = view.world(this.state.tw[k]);
      if (drop) tw.dropIn(p, this.state.face[k], k * 0.12);
      else tw.place(p, this.state.face[k]);
    });
    if (drop) this.time.delayedCall(330, () => this.sfx('drop', { volume: 0.5 }));
  }

  /** Room banner, hint and the HUD for a room that just opened. */
  private startRoomUi(): void {
    this.phase = 'play';
    const def = ROOMS[this.roomIdx];
    this.refreshHud();
    this.showBanner(`${t('room')} ${this.roomIdx + 1} · ${loc(def.name)}`, def.hint ? loc(def.hint) : '');
    if (this.online && this.roomIdx === 0) this.time.delayedCall(900, () => this.notice(net.seat === 0 ? t('youAre') : t('youAreB')));
    this.save();
  }

  private save(): void {
    if (this.online) return;
    storage.set(SAVE_KEY, { room: this.roomIdx, score: this.score, stars: this.stars.slice(0, this.roomIdx) } satisfies Save);
  }

  /** Test hook (finale, store art): starts room `idx` with `score` banked so far. */
  startRoom(idx: number, score = this.score): void {
    this.pending = null;
    this.setScore(score);
    this.stars = Array.from({ length: idx }, (_, k) => this.stars[k] ?? 3);
    this.choosePanel?.destroy();
    this.choosePanel = null;
    this.loadRoom(idx, false);
    this.startRoomUi();
    this.broadcast();
  }

  // ------------------------------------------------------------------ the rules (host / solo)

  /** Applies an action of twin `who` to the shared state (host or solo only). */
  apply(who: 0 | 1, a: Act): void {
    if (!this.authority || this.phase !== 'play' || this.isOver) return;
    const prev = cloneState(this.state);
    let out: Outcome = 'none';
    if (a.k === 'm') {
      out = move(this.room, this.state, who, a.d, this.derived);
      if (out !== 'bump') this.history.push(prev);
    } else if (a.k === 'u') {
      out = use(this.room, this.state, who);
      if (out === 'use') this.history.push(prev);
    } else if (a.k === 'z') {
      const back = this.history.pop();
      if (!back) return;
      this.state = back;
    } else if (a.k === 'r') {
      if (this.state.steps === 0 && !this.history.length) return;
      this.history.push(prev);
      this.state = cloneState(this.room.start);
    }
    if (this.history.length > 600) this.history.shift();
    const fx: Fx = [who, a.k, out];
    this.present(prev, fx);
    if (this.derived.solved) this.roomSolved();
    else this.broadcast(fx);
  }

  private roomSolved(): void {
    const def = ROOMS[this.roomIdx];
    const { points, stars } = roomScore(def.par, this.state.steps);
    this.stars[this.roomIdx] = stars;
    this.setScore(this.score + points);
    this.broadcast(undefined, stars);
    this.celebrate(stars, points);
    this.time.delayedCall(CLEAR_TIME * 1000, () => this.advance());
  }

  /** On to the next room, or the end of the corridor (host / solo). */
  private advance(): void {
    if (this.isOver) return;
    if (this.roomIdx + 1 >= ROOMS.length) {
      this.phase = 'done';
      this.broadcast(undefined, undefined, true);
      this.finish();
      return;
    }
    this.goTo(this.roomIdx + 1);
    this.broadcast();
  }

  private finish(): void {
    if (this.isOver) return;
    if (!this.online) storage.set(SAVE_KEY, null);
    this.twins.forEach((tw) => tw.cheer());
    this.sfx('fanfare', { exact: true, volume: 0.6 });
    this.endGame({ win: true, title: t('corridorDone'), delay: 1400 });
  }

  // ------------------------------------------------------------------ online

  private wire(cl?: number, done?: boolean, fx?: Fx): Wire {
    const s = this.state;
    const w: Wire = {
      r: this.roomIdx, a: s.tw[0], b: s.tw[1], fa: s.face[0], fb: s.face[1], o: s.blocks.slice(), c: s.col, m: s.mir.slice(), s: s.steps,
      sc: this.score, st: this.stars.slice(), n: ++this.seq,
    };
    if (fx) w.fx = fx;
    if (cl) w.cl = cl;
    if (done) w.d = 1;
    return w;
  }

  private broadcast(fx?: Fx, cl?: number, done?: boolean): void {
    if (!this.online || !net.isHost) return;
    this.lastWire = this.wire(cl, done, fx);
    net.send('st', this.lastWire);
    this.heartbeat = 0;
  }

  /** The guest draws the host's state. */
  private receive(w: Wire): void {
    if (net.isHost || this.isOver) return;
    if (this.lastWire && w.n <= this.lastWire.n) return;   // a heartbeat or an old one
    this.lastWire = w;
    this.setScore(w.sc);
    this.stars = w.st.slice();
    if (w.r !== this.roomIdx) {
      if (w.r === this.roomIdx + 1 && this.phase !== 'choose') this.goTo(w.r);
      else { this.loadRoom(w.r, false); this.startRoomUi(); }
    }
    const prev = cloneState(this.state);
    this.state = { tw: [w.a, w.b], face: [w.fa, w.fb], blocks: w.o.slice(), col: w.c, mir: w.m.slice(), steps: w.s };
    if (this.phase === 'transition') {
      // the next room's first state: drawn when the twins drop in
      this.derived = derive(this.room, this.state);
      return;
    }
    this.present(prev, w.fx ?? [0, '', '']);
    if (w.cl && this.phase === 'play') {
      this.celebrate(w.cl, roomScore(ROOMS[this.roomIdx].par, w.s).points);
    }
    if (w.d) {
      this.phase = 'done';
      this.finish();
    }
  }

  /** Sends this player's press: applied here on the host or in solo, sent to the host by the guest. */
  private act(a: Act): void {
    if (this.phase !== 'play' || this.isOver || isModalOpen(this)) return;
    if (this.authority) { this.apply(this.mine, a); return; }
    if (performance.now() - this.sentAt < 90) return;
    this.sentAt = performance.now();
    if (a.k === 'm') this.twins[this.mine].turn(a.d);
    net.send('in', a);
  }

  /**
   * A co-op round ends for the partner who stayed with the points of the rooms solved, under a calm
   * "your partner left" title. It stays a win, as the core reports a peer leaving: the online result
   * screen knows only win or loss (a loss is a red title and a game-over jingle, wrong for a partner
   * who did nothing wrong), and online scores never reach the leaderboards.
   */
  endGame(o: Parameters<ArcadeScene['endGame']>[0] = {}): void {
    if (this.online && o.title === t('peerLeft')) o = { win: true, title: t('partnerLeft'), delay: o.delay };
    if (!this.online && (o.win || o.banked)) storage.set(SAVE_KEY, null);
    super.endGame(o);
  }

  notice(message: string): void {
    super.notice(message === t('peerLeft') ? t('partnerLeft') : message);
  }

  // ------------------------------------------------------------------ drawing a change

  /** Animates what changed between `prev` and the current state, with its sounds. */
  private present(prev: State, fx: Fx): void {
    const s = this.state, view = this.view;
    const before = this.derived;
    const after = derive(this.room, s);
    this.derived = after;
    const [who, kind, out] = fx;
    const jump = kind === 'z' || kind === 'r';
    this.twins.forEach((tw, k) => {
      const to = view.world(s.tw[k]);
      if (s.tw[k] !== prev.tw[k]) {
        if (jump) tw.slide(to, s.face[k]);
        else tw.walk(to, s.face[k], k === who && out === 'push');
      } else if (s.face[k] !== prev.face[k]) tw.turn(s.face[k]);
    });
    if (out === 'bump' && kind === 'm') {
      this.twins[who].bump(s.face[who]);
      this.sfx('bump', { volume: 0.35 });
    }
    if (kind === 'm' && (out === 'step' || out === 'push')) {
      this.stepFoot = (this.stepFoot + 1) % 4;
      this.sfx('step' + this.stepFoot, { volume: 0.32 });
    }
    if (out === 'push') {
      this.sfx('push', { volume: 0.55 });
      const b = s.blocks.findIndex((c, k) => c !== prev.blocks[k]);
      if (b >= 0) this.time.delayedCall(150, () => view.fx.burst(view.local(s.blocks[b], 0.05), 'dust', 7, { speed: 0.9, up: 0.5, size: 0.3, life: 0.6, gravity: 0.2, grow: 1.2, spread: 0.5 }));
    }
    if (out === 'use') {
      this.twins[who].interact();
      if (s.col !== prev.col) {
        this.sfx('lever', { volume: 0.6 });
        const lever = this.room.kind.findIndex((k) => k === K.Lever);
        if (lever >= 0) view.fx.burst(view.local(lever, 0.9), s.col ? 'teal' : 'rose', 8, { speed: 0.8, up: 1, size: 0.25 });
      } else {
        this.sfx('mirror', { volume: 0.7 });
        const m = this.room.mirrors.findIndex((c, k) => s.mir[k] !== prev.mir[k]);
        if (m >= 0) view.fx.burst(view.local(this.room.mirrors[m], 0.5), 'white', 6, { speed: 0.6, up: 0.6, size: 0.2 });
      }
    }
    if (kind === 'z') this.sfx('undo', { volume: 0.5 });
    if (kind === 'r') {
      this.sfx('reset', { volume: 0.4 });
      this.popupText(t('roomReset'));
    }
    // plates, doors and gates
    const newly = [...after.pressed].filter((c) => !before.pressed.has(c));
    if (newly.length) this.sfx('plate', { volume: 0.6 });
    else if ([...before.pressed].some((c) => !after.pressed.has(c))) this.sfx('plateOff', { volume: 0.45 });
    const opened = [...after.open].filter((c) => !before.open.has(c) && this.isDoor(c));
    const closed = [...before.open].filter((c) => !after.open.has(c) && this.isDoor(c));
    if (opened.length) this.sfx('door', { volume: 0.45 });
    else if (closed.length) this.sfx('doorClose', { volume: 0.4 });
    // light
    const lit = view.litNow(after);
    view.apply(s, after, jump);
    if (lit.length && !jump) {
      this.sfx('crystal', { volume: 0.55, exact: true });
      for (const c of lit) view.fx.burst(view.local(c, 0.7), 'gold', 14, { speed: 1.3, up: 1.6, size: 0.26 });
      if (after.allLit) this.time.delayedCall(200, () => this.sfx('chime', { volume: 0.5, exact: true }));
    }
    // a twin stepped onto the exit
    for (const k of [0, 1] as const) {
      if (s.tw[k] !== prev.tw[k] && this.room.exits.includes(s.tw[k]) && !jump) {
        view.fx.burst(view.local(s.tw[k], 0.2), 'mint', 8, { speed: 0.7, up: 1.2, size: 0.22 });
        this.sfx('exit', { volume: 0.4, exact: true, rate: k ? 1.12 : 1 });
      }
    }
    this.refreshHud();
  }

  private isDoor(c: number): boolean {
    const k = this.room.kind[c];
    return k === K.Door || k === K.Rose || k === K.Teal || k === K.XDoor;
  }

  /** Both twins on the exit: stars, points, sparkle, then the next room. */
  private celebrate(stars: number, points: number): void {
    this.phase = 'clear';
    this.pending = null;
    const view = this.view;
    this.twins.forEach((tw) => tw.cheer());
    this.sfx('clear', { volume: 0.55, exact: true });
    for (const e of this.room.exits) view.fx.burst(view.local(e, 0.4), 'gold', 22, { speed: 1.6, up: 2.2, size: 0.3, life: 1.2 });
    const { width, height } = this.scale;
    const y = isLandscape() ? height * 0.27 : height * 0.3;
    const box = this.add.container(width / 2, y).setDepth(9400).setScrollFactor(0);
    const title = txt(this, 0, -34, t('roomClear'), { title: true, size: 52, color: '#ffffff', strokeThickness: 8 });
    (title as Phaser.GameObjects.Text).setStroke('#5b4f8f', 10);
    box.add(title);
    for (let k = 0; k < 3; k++) {
      const star = this.add.image((k - 1) * 66, 40, k < stars ? 'tc-star' : 'tc-star-off').setScale(0);
      box.add(star);
      this.tweens.add({ targets: star, scale: 1, delay: 250 + k * 180, duration: 320, ease: 'Back.easeOut', onStart: () => { if (k < stars) this.sfx('star', { volume: 0.4, rate: 1 + k * 0.12 }); } });
    }
    const pts = txt(this, 0, 98, `+${points}`, { title: true, size: 34, color: '#fff1a8', strokeThickness: 6 });
    box.add(pts);
    box.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: box, scale: 1, alpha: 1, duration: 300, ease: 'Back.easeOut' });
    this.tweens.add({ targets: box, alpha: 0, y: y - 30, delay: CLEAR_TIME * 1000 - 300, duration: 380, onComplete: () => box.destroy() });
    burst(this, width / 2, y, [0xfff1a8, 0xffffff, TWIN_COLORS[0], TWIN_COLORS[1]], 26, 260);
  }

  /** Walks the twins out, pans to room `idx` and drops them in at its start. */
  private goTo(idx: number): void {
    this.phase = 'transition';
    this.pending = null;
    const old = this.view;
    this.buildAhead(this.roomIdx);
    const nextView = this.views.get(idx)!;
    // out through the arch
    this.twins.forEach((tw, k) => {
      const at = old.world(this.state.tw[k]);
      tw.walk(at.clone().add(new THREE.Vector3(0, 0, -1.4)), 0, false);
    });
    this.sfx('whoosh', { volume: 0.35 });
    this.roomIdx = idx;
    this.room = nextView.room;
    if (this.authority) {
      this.state = cloneState(this.room.start);
      this.history = [];
    }
    this.derived = derive(this.room, this.state);
    this.fitCamera(nextView, false);
    this.time.delayedCall(PAN_TIME * 1000, () => {
      if (this.isOver) return;
      old.destroy();
      this.views.delete(idx - 1);
      this.buildAhead(idx);
      nextView.apply(this.state, this.derived, true);
      this.placeTwins(nextView, true);
      this.startRoomUi();
    });
  }

  // ------------------------------------------------------------------ camera

  /** Frames room `view` in the free part of the screen (clear of the HUD and the touch pad). */
  private fitCamera(view: RoomView, instant: boolean): void {
    const { width: W, height: H } = this.scale;
    const land = W > H;
    const touch = this.controls.touchUi;
    const rect = land
      ? { x0: 40, x1: touch ? W - 210 : W - 40, y0: 150, y1: H - 12 }
      : { x0: 26, x1: W - 26, y0: 196, y1: touch ? H - 330 : H - 70 };
    const cam = this.world.camera;
    const { w, h } = view.room;
    const corners: THREE.Vector3[] = [];
    for (const x of [-w / 2, w / 2]) for (const z of [-h / 2 - 0.3, h / 2 + 0.1]) for (const y of [z < 0 ? 0 : -0.62, z < 0 ? 1.45 : 0.3]) corners.push(new THREE.Vector3(x, y, z).add(view.origin));
    const dir = new THREE.Vector3(0, Math.sin(ELEV), Math.cos(ELEV));
    let look = view.origin.clone();
    let dist = 10;
    const project = (d: number, lk: THREE.Vector3) => {
      cam.position.copy(lk).addScaledVector(dir, d);
      cam.lookAt(lk);
      cam.updateMatrixWorld();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const c of corners) {
        // a corner behind the camera never fits
        if (c.clone().applyMatrix4(cam.matrixWorldInverse).z > -0.5) return { x0: -1e9, x1: 1e9, y0: -1e9, y1: 1e9 };
        const v = c.clone().project(cam);
        const sx = (v.x + 1) / 2 * W, sy = (1 - v.y) / 2 * H;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      return { x0, x1, y0, y1 };
    };
    for (let pass = 0; pass < 3; pass++) {
      let lo = 3, hi = 90;
      for (let k = 0; k < 24; k++) {
        const mid = (lo + hi) / 2;
        const b = project(mid, look);
        if (b.x1 - b.x0 <= rect.x1 - rect.x0 && b.y1 - b.y0 <= rect.y1 - rect.y0) hi = mid; else lo = mid;
      }
      dist = hi;
      const b = project(dist, look);
      // move the look point so the room's box sits in the middle of the free rectangle
      const dx = (rect.x0 + rect.x1) / 2 - (b.x0 + b.x1) / 2;
      const dy = (rect.y0 + rect.y1) / 2 - (b.y0 + b.y1) / 2;
      const worldPerPx = (2 * dist * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))) / H;
      look = look.clone().add(new THREE.Vector3(-dx * worldPerPx, 0, -dy * worldPerPx / Math.sin(ELEV)));
    }
    const pos = look.clone().addScaledVector(dir, dist);
    if (instant) {
      this.camPos.copy(pos);
      this.camLook.copy(look);
      this.camT = 1;
    } else {
      this.camFrom = { pos: this.camPos.clone(), look: this.camLook.clone() };
      this.camTo = { pos, look };
      this.camT = 0;
    }
    this.applyCamera();
  }

  private applyCamera(): void {
    const cam = this.world.camera;
    cam.position.copy(this.camPos);
    cam.lookAt(this.camLook);
    this.world.followSun(this.camLook);
    // the haze starts just past the room, so the corridor ahead fades softly away
    const fog = this.world.scene.fog as THREE.Fog | null;
    if (fog) {
      const d = this.camPos.distanceTo(this.camLook);
      fog.near = d + 3;
      fog.far = d + 22;
    }
  }

  // ------------------------------------------------------------------ input

  private buildControls(): void {
    const { width: W, height: H } = this.scale;
    const land = W > H;
    const solo = !this.online;
    // touch: the standard floating stick on the left half, USE (and SWAP in solo) on the right
    const useAt: [number, number] = land ? [W - 104, H - 110] : [W - 104, H - 150];
    const swapAt: [number, number] = land ? [W - 104, H - 270] : [W - 104, H - 310];
    this.controls = new Controls(this, {
      joystick: true,
      buttons: solo ? ['A', 'B'] : ['A'],
      buttonIcons: { A: 'use', B: 'swap' },
      buttonPos: { A: useAt, B: swapAt },
      buttonScale: 0.9,
    });
    this.stick = new StickDir(this.controls, 230, 165);
    if (this.controls.touchUi) {
      // UNDO: tap to take back a step, hold to reset the room (a ring fills while held)
      const at: [number, number] = land ? [W - 252, H - 86] : [W - 262, H - 110];
      this.undoFace = new TouchFace(this, at[0], at[1], { icon: 'recover', radius: 52, depth: 9500 });
      this.undoRing = this.add.graphics().setDepth(9501).setScrollFactor(0);
      this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
        if (this.undoFace?.contains(p.x, p.y)) { this.holdT = 0; this.undoFace.setHeld(true); }
      });
      const up = () => {
        if (this.holdT < 0) return;
        if (this.holdT < HOLD_RESET) this.act({ k: 'z' });
        this.holdT = -1;
        this.undoFace?.setHeld(false);
        this.undoRing?.clear();
      };
      this.input.on('pointerup', up);
      this.input.on('pointerupoutside', up);
    }
    const kb = this.input.keyboard;
    if (kb) {
      this.keyZ = kb.addKey(Phaser.Input.Keyboard.KeyCodes.Z, false, false);
      kb.addCapture([Phaser.Input.Keyboard.KeyCodes.TAB]);
      kb.on('keydown', (e: KeyboardEvent) => this.onKey(e));
    }
    if (this.online) {
      const chatAt = land ? { x: W - 104, y: H - 270 } : { x: W - 104, y: H - 310 };
      this.chat = quickChat(this, {
        button: chatAt,
        seatAnchor: (seat) => {
          const tw = this.twins?.[seat === 1 ? 1 : 0];
          if (!tw) return null;
          const p = this.world.toScreen(tw.root.position.clone().setY(1.1));
          return { x: p.x, y: p.y, dir: 'down' };
        },
      });
    }
  }

  private onKey(e: KeyboardEvent): void {
    if (isModalOpen(this) || this.isOver) return;
    if (this.phase === 'choose') {
      if (e.code === 'Enter' || e.code === 'Space') this.chooseContinue(true);
      else if (e.code === 'KeyN' || e.code === 'Backspace') this.chooseContinue(false);
      return;
    }
    const dirs: Record<string, Dir> = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
    const d = dirs[e.code];
    if (d !== undefined) {
      if (e.repeat && this.pending) return;
      this.queue({ k: 'm', d });
      return;
    }
    if (e.code === 'KeyE') this.queue({ k: 'u' });
    else if (e.code === 'KeyZ' || e.code === 'Backspace') this.act({ k: 'z' });
    else if (e.code === 'KeyR' && !e.repeat) this.act({ k: 'r' });
    else if ((e.code === 'KeyQ' || e.code === 'Tab') && !e.repeat) {
      e.preventDefault();
      this.swap();
    }
  }

  private queue(a: Act): void {
    if (this.phase !== 'play') return;
    this.pending = a;
  }

  /** Solo: control the other twin. */
  swap(): void {
    if (this.online || this.phase === 'choose' || this.isOver) return;
    this.active = this.active ? 0 : 1;
    this.pending = null;
    this.sfx('swap', { volume: 0.5 });
    const tw = this.twins[this.active];
    this.view?.fx.burst(tw.root.position.clone().sub(this.view.origin).setY(0.6), this.active ? 'mint' : 'peach', 8, { speed: 0.8, up: 1, size: 0.22 });
    this.refreshHud();
  }

  // ------------------------------------------------------------------ the frame

  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.stick.update(delta);
    // the score chip grows with the score: keep the twin chip beside it
    if (this.twinChip && isLandscape()) this.twinChip.x = this.hud.scoreChip.right + 12;
    if (this.phase === 'choose') return;
    if (this.stick.step) this.queue({ k: 'm', d: (['up', 'right', 'down', 'left'] as const).indexOf(this.stick.step) as Dir });
    if (this.controls.justA() && !this.keyZ?.isDown) this.queue({ k: 'u' });
    if (this.controls.justB()) this.swap();
    // the pending press goes when this player's twin stands still
    if (this.pending && !this.twins[this.mine].moving) {
      const a = this.pending;
      this.pending = null;
      this.act(a);
    }
    // hold UNDO to reset
    if (this.holdT >= 0 && this.undoFace && this.undoRing) {
      this.holdT += dt;
      const k = Math.min(1, this.holdT / HOLD_RESET);
      this.undoRing.clear().lineStyle(8, 0xffffff, 0.95).beginPath()
        .arc(this.undoFace.x, this.undoFace.y, 62, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2).strokePath();
      if (k >= 1) {
        this.holdT = -1;
        this.undoFace.setHeld(false);
        this.undoRing.clear();
        this.act({ k: 'r' });
      }
    }
    // the host's heartbeat: the whole state now and then, so a lost message never leaves a gap
    if (this.online && net.isHost) {
      this.heartbeat += dt;
      if (this.heartbeat > 1.2 && this.lastWire) {
        this.heartbeat = 0;
        net.send('st', this.lastWire);
      }
    }
    if (this.nameTag) {
      const p = this.world.toScreen(this.twins[net.seat ? 0 : 1].root.position.clone().setY(1.15));
      this.nameTag.setPosition(p.x, p.y);
    }
  }

  /** Runs every rendered frame (also during the clear and the pan). */
  private frame(dt: number): void {
    for (const v of this.views.values()) v.update(dt);
    for (const tw of this.twins) tw.update(dt);
    if (this.camT < 1) {
      this.camT = Math.min(1, this.camT + dt / PAN_TIME);
      const e = this.camT < 0.5 ? 4 * this.camT ** 3 : 1 - Math.pow(-2 * this.camT + 2, 3) / 2;
      this.camPos.lerpVectors(this.camFrom.pos, this.camTo.pos, e);
      this.camLook.lerpVectors(this.camFrom.look, this.camTo.look, e);
      this.applyCamera();
    }
    this.twins[0].active = this.mine === 0;
    this.twins[1].active = this.mine === 1;
  }

  // ------------------------------------------------------------------ HUD

  private buildHud(): void {
    const { width: W } = this.scale;
    const land = isLandscape();
    this.makeTextures();
    this.stepsChip = land
      ? hudChip(this, hudRightEdge(this), HUD_ROW_Y, { align: 'right', text: '' })
      : hudChip(this, W / 2, HUD_ROW2_Y, { align: 'center', text: '' });
    if (!this.online) {
      // the twin being moved: a dot in its colour; tap it to swap
      const x = land ? this.hud.scoreChip.right + 12 : HUD_MARGIN;
      this.twinChip = hudChip(this, x, land ? HUD_ROW_Y : HUD_ROW2_Y, { icon: 'tc-dot0', iconSize: 26, text: '' , minWidth: 54 });
      this.twinChip.setSize(70, 44).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.swap());
    } else {
      this.partnerChip = hudChip(this, HUD_MARGIN, HUD_ROW2_Y, { label: t('partner'), text: net.peerName || '—', color: twinCss(net.seat ? 0 : 1) });
      this.nameTag = this.add.text(0, 0, net.peerName, {
        fontFamily: 'Nunito, sans-serif', fontSize: '22px', fontStyle: '800', color: '#ffffff', stroke: '#4a3f7a', strokeThickness: 5,
      }).setOrigin(0.5, 1).setDepth(9000).setScrollFactor(0);
    }
  }

  private refreshHud(): void {
    if (!this.stepsChip || !this.room) return;
    const def = ROOMS[this.roomIdx];
    this.hud.setLevel(`${this.roomIdx + 1}/${ROOMS.length}`);
    this.stepsChip.setText(`${t('steps')} ${this.state.steps} · ${t('par')} ${def.par}`);
    this.stepsChip.setTextColor(this.state.steps > def.par ? '#ffd9a8' : '#ffffff');
    this.twinChip?.setIcon(`tc-dot${this.active}`);
    // END RUN: solo, once a room is solved
    if (!this.online && this.score > 0 && !this.endBtn && this.phase !== 'choose') this.showEndButton();
  }

  private showEndButton(): void {
    const { width: W } = this.scale;
    const land = isLandscape();
    const x = land ? W - 120 : W - 104;
    const y = land ? HUD_ROW2_Y + 6 : HUD_ROW2_Y + 70;
    this.endBtn = new Button(this, x, y, t('endRun'), () => this.endRun(), { width: 176, height: 56, size: 20, color: 0x7a6fb0 }).setDepth(9000);
    this.endBtn.setScrollFactor(0).setScale(0);
    this.tweens.add({ targets: this.endBtn, scale: 1, duration: 260, ease: 'Back.easeOut' });
  }

  /** END RUN, pressed twice within 2.5 s: ends the run with the points so far (banked, not a win). */
  endRun(): void {
    if (!this.endBtn || this.isOver || this.online) return;
    if (!this.endArmed) {
      this.endArmed = true;
      this.endBtn.setText(t('endConfirm'));
      this.tweens.add({ targets: this.endBtn, scale: { from: 1.12, to: 1 }, duration: 220, ease: 'Back.easeOut' });
      this.sfx('swap', { volume: 0.4 });
      this.endArmTimer?.remove();
      this.endArmTimer = this.time.delayedCall(2500, () => { this.endArmed = false; this.endBtn?.setText(t('endRun')); });
      return;
    }
    this.endArmTimer?.remove();
    this.pending = null;
    this.endBtn.setVisible(false);
    this.endGame({ banked: true, title: t('runEnded'), delay: 300 });
  }

  /** Room name and hint, in the band above the room. */
  private showBanner(title: string, hint: string): void {
    this.banner?.destroy();
    const { width: W, height: H } = this.scale;
    const land = isLandscape();
    const y = land ? 112 : 250;
    const c = this.add.container(W / 2, y).setDepth(9300).setScrollFactor(0);
    const head = txt(this, 0, 0, title, { title: true, size: land ? 34 : 36, color: '#ffffff', strokeThickness: 0 }) as Phaser.GameObjects.Text;
    head.setStroke('#5b4f8f', 8);
    c.add(head);
    if (hint) {
      const tip = txt(this, 0, 44, hint, { size: 24, color: '#3f3670', wrap: land ? 760 : 620, strokeThickness: 0 }) as Phaser.GameObjects.Text;
      tip.setOrigin(0.5, 0);
      const bg = this.add.graphics();
      const bw = Math.min(tip.width + 40, W - 40), bh = tip.height + 18;
      bg.fillStyle(0xffffff, 0.78).fillRoundedRect(-bw / 2, 44 - 9, bw, bh, 16);
      c.add([bg, tip]);
    }
    c.setAlpha(0).setScale(0.9);
    this.tweens.add({ targets: c, alpha: 1, scale: 1, duration: 360, ease: 'Back.easeOut' });
    this.tweens.add({ targets: c, alpha: 0, delay: hint ? 5200 : 2600, duration: 600, onComplete: () => { if (this.banner === c) this.banner = null; c.destroy(); } });
    this.banner = c;
    void H;
  }

  private popupText(s: string): void {
    const { width: W, height: H } = this.scale;
    const y = isLandscape() ? H - 60 : H * 0.62;
    const p = txt(this, W / 2, y, s, { size: 26, color: '#ffffff', strokeThickness: 5 }).setDepth(9300).setScrollFactor(0);
    this.tweens.add({ targets: p, alpha: 0, y: y - 30, delay: 700, duration: 500, onComplete: () => p.destroy() });
  }

  /** Stars and the twins' dots, drawn once. */
  private makeTextures(): void {
    const star = (key: string, fill: number, line: number) => {
      if (this.textures.exists(key)) return;
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      const pts: Phaser.Types.Math.Vector2Like[] = [];
      for (let k = 0; k < 10; k++) {
        const r = k % 2 ? 17 : 38, a = -Math.PI / 2 + (k * Math.PI) / 5;
        pts.push({ x: 42 + Math.cos(a) * r, y: 42 + Math.sin(a) * r });
      }
      g.fillStyle(fill, 1).fillPoints(pts, true);
      g.lineStyle(5, line, 1).strokePoints(pts, true, true);
      g.generateTexture(key, 84, 84);
      g.destroy();
    };
    star('tc-star', 0xffe07a, 0x8a5a1a);
    star('tc-star-off', 0xd8d2ea, 0x8a82aa);
    for (const k of [0, 1] as const) {
      const key = `tc-dot${k}`;
      if (this.textures.exists(key)) continue;
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      g.fillStyle(0xffffff, 1).fillCircle(16, 16, 15);
      g.fillStyle(TWIN_COLORS[k], 1).fillCircle(16, 16, 12);
      g.generateTexture(key, 32, 32);
      g.destroy();
    }
  }

  // ------------------------------------------------------------------ continue

  private showChoose(save: Save): void {
    this.phase = 'choose';
    const { width: W, height: H } = this.scale;
    const land = isLandscape();
    const c = this.add.container(W / 2, land ? H / 2 : H * 0.46).setDepth(9450).setScrollFactor(0);
    const pw = land ? 620 : 600, ph = 330;
    const bg = this.add.graphics();
    bg.fillStyle(0x2f2a55, 0.55).fillRoundedRect(-pw / 2 + 6, -ph / 2 + 10, pw, ph, 30);
    bg.fillStyle(0xfbf8ff, 0.96).fillRoundedRect(-pw / 2, -ph / 2, pw, ph, 30);
    bg.lineStyle(4, 0xc9b6ff, 1).strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, 30);
    const head = txt(this, 0, -ph / 2 + 50, t('continueTitle'), { title: true, size: 34, color: '#4a3f7a', strokeThickness: 0 });
    const note = txt(this, 0, -ph / 2 + 100, t('continueNote', { n: save.room + 1, score: save.score }), { size: 26, color: '#6a6198', strokeThickness: 0 });
    const yes = new Button(this, 0, 20, t('continueRun', { n: save.room + 1 }), () => this.chooseContinue(true), { width: 440, height: 76, size: 24, color: 0x4fb89a });
    const no = new Button(this, 0, 112, t('newRun'), () => this.chooseContinue(false), { width: 300, height: 62, size: 20, color: 0x8a80b8 });
    c.add([bg, head, note, yes, no]);
    c.setScale(0.85).setAlpha(0);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 300, ease: 'Back.easeOut' });
    this.choosePanel = c;
  }

  /** CONTINUE keeps the saved run (its room and points); NEW RUN starts the corridor from room 1. */
  chooseContinue(keep: boolean): void {
    if (this.phase !== 'choose') return;
    this.choosePanel?.destroy();
    this.choosePanel = null;
    this.sfx('swap', { volume: 0.5 });
    if (!keep) {
      storage.set(SAVE_KEY, null);
      this.stars = [];
      this.setScore(0);
      this.loadRoom(0, true);
    }
    this.startRoomUi();
  }

  // ------------------------------------------------------------------ test hooks

  /** Plays one token of a stored solution ('aU', 'bl' ...) as that twin's press (finale, bots). */
  playToken(tok: string): void {
    const who = tok[0] === 'a' ? 0 : 1;
    const ch = tok[1];
    const up = 'URDL'.indexOf(ch);
    if (up >= 0) { this.apply(who, { k: 'm', d: up as Dir }); return; }
    // face the lever or mirror first (a bump turns without a step), then USE
    this.state.face[who] = 'urdl'.indexOf(ch) as Dir;
    if (useTarget(this.room, this.state, who) >= 0) this.apply(who, { k: 'u' });
  }

  /** The room's stored solution (rooms.ts). */
  solution(): string[] { return ROOMS[this.roomIdx].sol.split(' ').filter(Boolean); }

  /** Checks a token list against a copy of the state without touching the round (tests). */
  wouldSolve(toks: string[]): boolean {
    const s = cloneState(this.state);
    for (const tok of toks) applyToken(this.room, s, tok);
    return derive(this.room, s).solved;
  }
}
