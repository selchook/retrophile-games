// Purple Sector: the play scene. PLAY opens the garage; from there one of three ways to drive:
//   season      eight rounds: the calendar → one qualifying lap (or skip it) → the grid → a race of
//               three laps → the result → the calendar ... → the final table (a run, board "season")
//   quick race  circuit, laps, weather and tyres → a race from eighth place → the result (board "race")
//   hot laps    three flying laps against the ghost of the best lap (board "trial")
//   online      two players and ten computer rivals (room.ts: the room before the race, online.ts: what
//               the two screens tell each other during it) → the result (board "race")
// A season is saved after every round, so it can be driven over many sittings. Nothing ends a run on
// purpose: the player leaves through the pause.
// The rules live in race.ts (no drawing), the 3D in view.ts, the HUD in hud.ts, the screens in screens.ts.
import Phaser from 'phaser';
import {
  ArcadeScene, Controls, CarSteering, KitButton, TOUCH_COLORS, adaptSkill, inputMode, isEasy, isLandscape, labelAt, net, padAxes, padConnected, padRumble, playMusic, playerSkill, quickChat, showKeyHelp, stopMusic, t, type CarPadButton, type EndOptions, type KeyHelpHint, type QuickChat,
} from '@core';
import { THREE, type World3D } from '@core/three';
import { DUEL_WORTH, learn, paceMark, tuneFor, worth } from './adapt';
import { Loops } from './audio';
import { ENGINE, Engines } from './engine';
import { botInput } from './bot';
import { CIRCUITS, FACTS, circuit, purpleTime, type CircuitId } from './circuits';
import { adrift } from './body';
import { needsPit, wingGone } from './damage';
import { FIELD, TEAMS, TUNING, TYRE, TYRES, clamp, lapText, rivals, type TeamId, type Tune, type TyreId } from './defs';
import { CHAT_SIZE, PIT_KEYS, S_TAG, S_BAD, S_GO, S_PURPLE, S_SHOUT, PlayHud, Radio, S_WIPE, curtainKey, type TowerRow, pedalRect } from './hud';
import { SEASON_LAPS, bookRound, loadGhost, loadMeta, newSeason, saveGhost, saveMeta, seasonOf, setSeason, skyOf, standings, type Meta, type Mode } from './meta';
import { SLATE, TONE } from './paint';
import type { EndRow } from './online';
import { Room, type Go } from './room';
import type { Broke } from './damage';
import { NO_INPUT, Session, type Ev, type Input, type Kind, type Tone, type Weather } from './race';
import { beatPurple, raceScore, trialScore, type RaceScore } from './score';
import { FinalScreen, GARAGE_SHIFT, GridScreen, HubScreen, ResultScreen, RoomScreen, SeasonScreen, SetupScreen, TrialScreen, TrimScreen, adviceFor, type FinishRow, type LapRow, type Pace, type Panel, type ScreenHost } from './screens';
import { setupAdvice, trimFor, type SetupId } from './setup';
import { TIMING_THEME } from './theme';
import { trackOf } from './track';
import { hold } from './pace';
import { CAMS, RaceView, newWorld } from './view';

type Phase = 'garage' | 'screen' | 'intro' | 'run' | 'after' | 'end';
interface Plan { kind: Kind; id: CircuitId; laps: number; weather: Weather; tyre: TyreId; team: TeamId; seed: number; /** The car's set-up (Hybrid when missing). */ set?: SetupId; grid?: number[]; /** Online: the race both screens agreed on. */ go?: Go }

const SPOT = new THREE.Vector3();

/** RETRY goes back to the screen of the mode just driven; the menu starts in the garage. */
let again = false;

export class PlayScene extends ArcadeScene {
  protected useHud = false;
  phase: Phase = 'garage';
  /** The 3D world (also found by the GPU memory check). */
  world!: World3D;
  meta!: Meta; tune!: Tune;
  ss!: Session; view!: RaceView; plan!: Plan;
  panel: Panel | null = null;
  bar: PlayHud | null = null;
  private host!: ScreenHost; private controls!: Controls; private arrows!: { left: Phaser.Input.Keyboard.Key; right: Phaser.Input.Keyboard.Key }; private pads = new Map<string, CarSteering>(); private pad: CarSteering | null = null; private radio!: Radio; private loops!: Loops; private engines!: Engines; private keyHint: KeyHelpHint | null = null;
  /** The clock on the steering wheel's display wears the last sector's colour. */
  private tone = '#ffffff';
  private phaseT = 0; private parked = false; private mode: Mode = 'race';
  private curtain!: Phaser.GameObjects.Container; private pending: { f: () => void; id: CircuitId } | null = null; private wiping = false; private later: (() => void)[] = [];
  private strip: Phaser.GameObjects.Container | null = null; private back!: Phaser.Input.Keyboard.Key;
  private once: Input = { ...NO_INPUT }; private clean = true; private laps: LapRow[] = []; private best = 0; private trace: number[] | null = null; private record = false; private ghostBest = Infinity;
  private rivalTimes: { id: number; code: string; color: string; time: number }[] = []; private lapSeen: number | null = null; private said = new Set<string>(); private wingT = 0; private tvT = 0; private wrongT = 0; private fixT = 0;
  /** Tests and store art: the pilot's skill, or null for the player's hands. */
  bot: number | null = null;
  /** Online (all null or 0 in a solo game): the room, the quick chat, the friend's name over their car, the table that closed the race. */
  private room: Room | null = null; private chat: QuickChat | null = null; private tag: Phaser.GameObjects.Image | null = null; private table: EndRow[] | null = null; private told = 0; private clockAt = 0;

  createGame(): void {
    this.room = null; this.chat = null; this.tag = null; this.table = null; this.told = 0; this.clockAt = performance.now();
    this.meta = loadMeta(); this.retune(); this.mode = this.meta.mode;
    this.phase = 'garage'; this.panel = null; this.bar = null; this.pads = new Map(); this.pad = null; this.keyHint = null; this.keysUp = null; this.phaseT = 0; this.parked = false; this.pending = null; this.wiping = false; this.later = []; this.strip = null;
    this.once = { ...NO_INPUT }; this.bot = null; this.said = new Set();
    this.controls = new Controls(this, {});
    this.host = { sfx: (k, v) => this.sfx(k, { volume: v ?? 0.5 }), touch: this.controls.touchUi, pause: () => this.pauseGame() };
    this.world = newWorld(this); this.radio = new Radio(this); this.loops = new Loops(this); this.engines = new Engines(this);
    const { width: W, height: H } = this.scale; this.curtain = this.add.container(W * 3, H / 2).setDepth(9350).setScrollFactor(0).setVisible(false);
    const kb = this.input.keyboard!; kb.on('keydown', (e: KeyboardEvent) => this.keyDown(e)); this.back = kb.addKey('B', false);
    // the arrows alone steer: A is the gear below Q
    this.arrows = { left: kb.addKey('LEFT', true, false), right: kb.addKey('RIGHT', true, false) };
    this.input.on('pointerup', () => this.skip());
    const menu = this.scene.get('Menu'); const fresh = (): void => { again = false; }; menu?.events.off('create', fresh).once('create', fresh);
    this.hooks(); if (net.active) { TIMING_THEME.prebake?.(this); this.enterRoom(); return; }
    this.showcase();
    if (again) { again = false; this.shift(0); this.openMode(this.mode); } else this.openHub();
  }

  /** Easy: an arcade race. Adaptive: the simulation, its rivals at the pace the player has earned (adapt.ts); read between races only. */
  private retune(): void { this.tune = net.active ? TUNING.online : isEasy() ? TUNING.easy : tuneFor(playerSkill()); }

  // ---------------------------------------------------------------- the worlds

  /** The player's car alone on the start straight: behind the garage and its screens. */
  private showcase(): void {
    const se = this.mode === 'season' && !this.room ? seasonOf(this.meta) : null;
    this.build({ kind: 'trial', id: se ? CIRCUITS[se.round].id : this.room?.sheet.circuit ?? this.meta.circuit, laps: 1, weather: 'dry', tyre: 'soft', team: this.room?.mine.team ?? this.meta.team, seed: 1 });
    this.ss.park(); this.view.attend(true); this.view.show = 'fly'; this.view.cut(); this.view.update(1 / 60); this.parked = true;
  }

  private build(p: Plan): void {
    if (this.view) this.world.clear();
    this.bar?.destroy(); this.bar = null; this.plan = p; this.parked = false; this.clean = true; this.laps = []; this.trace = null; this.record = false; this.ghostBest = Infinity; this.lapSeen = null; this.tvT = 0; this.wrongT = 0; this.wingT = 0; this.fixT = 0;
    const g = p.go, seat = net.seat;
    this.ss = new Session({ track: trackOf(circuit(p.id)), kind: p.kind, laps: p.laps, team: p.team, tyre: p.tyre, weather: p.weather, tune: this.tune, seed: p.seed, grid: p.grid, brakeHelp: this.meta.help, manual: this.meta.manual, trim: trimFor(p.id, isEasy() ? 'hybrid' : p.set ?? 'hybrid'), playerName: t('you'), duel: g && { seat, teams: g.teams, names: seat ? [this.peerName, t('you')] : [t('you'), this.peerName], first: g.first } });
    if (g) { this.ss.cars[1 - seat].tyre = g.tyres[1 - seat]; this.table = null; this.told = 0; }
    this.view = new RaceView(this.world, this, this.ss, { low: this.host.touch }); this.tone = '#ffffff'; this.view.cam = this.meta.cam; this.view.aid = this.meta.line;
    if (g) this.room!.built(this.ss, () => (performance.now() - this.clockAt) / 1000);
  }

  /** The curtain falls (with the circuit it leads to), `f` builds behind it, the curtain goes on. */
  private wipe(id: CircuitId, f: () => void): void {
    this.pending = { f, id }; if (this.wiping) return; this.wiping = true;
    const { width: W } = this.scale, c = this.curtain; c.removeAll(true); c.add(this.add.image(0, 0, curtainKey(this))); c.add([this.add.image(0, -30, 'ps-map-' + id).setScale(isLandscape() ? 1.3 : 1.5), labelAt(this, 0, isLandscape() ? 160 : 190, t('c_' + id), S_WIPE)]); c.setScrollFactor(0, 0, true);
    c.setVisible(true).setX(-W * 1.2); this.sfx('swish', { volume: 0.4 });
    this.tweens.add({ targets: c, x: W / 2, duration: 280, ease: 'Sine.easeOut', onComplete: () => this.time.delayedCall(40, () => {
      const p = this.pending; this.pending = null; p?.f();
      this.time.delayedCall(80, () => this.tweens.add({ targets: c, x: W * 2.2, duration: 320, ease: 'Sine.easeIn', onComplete: () => {
        c.setVisible(false); this.wiping = false; if (this.pending) { this.wipe(this.pending.id, this.pending.f); return; } const l = this.later; this.later = []; l.forEach((q) => q());
      } }));
    }) });
  }
  private idle(f: () => void): void { if (this.wiping) this.later.push(f); else f(); }

  /** The picture moves into the part of the screen the garage leaves free. */
  private shift(k: number): void { const { width: W, height: H } = this.scale, s = GARAGE_SHIFT(), c = this.world.camera; if (k <= 0) { if (c.view?.enabled) c.clearViewOffset(); } else c.setViewOffset(W, H, -s.x * W * k, -s.y * H * k, W, H); }

  // ---------------------------------------------------------------- the screens

  private toScreen(p: () => Panel): void { this.phase = 'screen'; this.phaseT = 0; this.closePanel(); this.radio.clear(); this.panel = p(); }
  private closePanel(): void { const p = this.panel; this.panel = null; if (p && !p.closed) p.close(); }

  private openHub(): void {
    again = false;
    const open = (): void => { this.phase = 'garage'; this.phaseT = 0; this.closePanel(); this.shift(1); playMusic(this, 'select', 0.16); this.panel = new HubScreen(this, this.host, this.meta, { mode: (m) => { this.mode = this.meta.mode = m; this.save(); this.shift(0); this.openMode(m); }, team: (id) => { this.view.cars.repaint(0, TEAMS.findIndex((q) => q.id === id)); this.save(); }, saved: () => this.save() }); };
    if (this.parked) open(); else { this.closePanel(); this.phase = 'screen'; this.wipe(this.meta.circuit, () => this.showcase()); this.idle(open); }
  }
  private save(): void { saveMeta(this.meta); }

  private openMode(m: Mode): void {
    if (m === 'season') { this.openSeason(); return; }
    playMusic(this, 'select', 0.16);
    this.toScreen(() => new SetupScreen(this, this.host, this.meta, m === 'trial', { back: () => this.openHub(), saved: () => this.save(), start: () => {
      const q = this.meta, seed = 1 + Math.floor(Math.random() * 1e6);
      this.openTrim(q.circuit, m === 'trial' ? 'dry' : q.weather, m === 'trial' ? 'bTrial' : 'bStart', false, () => this.openMode(m), (set) => this.launchPlan(m === 'trial' ? { kind: 'trial', id: q.circuit, laps: 3, weather: 'dry', tyre: 'soft', team: q.team, seed, set } : { kind: 'race', id: q.circuit, laps: q.laps, weather: q.weather, tyre: q.tyre, team: q.team, seed, set }));
    } }));
  }
  /** The engineer's sheet, then `go` with the set-up chosen. Easy skips it: that car is the neutral one. */
  private openTrim(id: CircuitId, sky: Weather, label: string, fixed: boolean, back: () => void, go: (set: SetupId) => void): void {
    if (isEasy()) { go('hybrid'); return; }
    // in the dry the choice made here last time, else the engineer's
    const m = this.meta; let set: SetupId = (sky === 'dry' ? m.sets[id] : null) ?? setupAdvice(id, sky);
    this.toScreen(() => new TrimScreen(this, this.host, id, sky, set, label, fixed, { back, pick: (v) => { set = v; }, start: () => { if (sky === 'dry') { m.sets[id] = set; this.save(); } go(set); } }));
  }

  private openSeason(): void {
    let se = seasonOf(this.meta); if (!se) { se = newSeason(this.meta.team); setSeason(this.meta, se); this.save(); }
    const s = se, id = CIRCUITS[s.round].id, sky = skyOf(s); playMusic(this, 'select', 0.16);
    this.toScreen(() => new SeasonScreen(this, this.host, s, sky, {
      back: () => this.openHub(),
      // the set-up is chosen once a round: before qualifying, or before the grid of a round without it
      quali: () => this.openTrim(id, sky, 'bQuali', true, () => this.openSeason(), (set) => { s.set = set; this.save(); this.launchPlan({ kind: 'quali', id, laps: 1, weather: sky === 'rainLater' ? 'dry' : sky, tyre: sky === 'wet' || sky === 'dryLater' ? 'rain' : 'soft', team: s.team, seed: s.seed + s.round * 31, set }); }),
      grid: () => this.openGrid(), skip: () => this.openTrim(id, sky, 'bGo', false, () => this.openSeason(), (set) => { s.set = set; this.setGrid(0); this.openGrid(); }),
      fresh: () => { setSeason(this.meta, newSeason(this.meta.team)); this.save(); this.openSeason(); },
    }));
  }

  /** Qualifying: the rivals' laps are drawn from the season's seed, the player's is the one just driven. */
  private rivalLaps(): { id: number; time: number }[] { const s = seasonOf(this.meta)!, sky = skyOf(s); return Session.quali(trackOf(circuit(CIRCUITS[s.round].id)), s.team, this.tune, sky === 'wet' || sky === 'dryLater' ? 1 : 0, s.seed + s.round * 31); }
  private setGrid(mine: number): void {
    const s = seasonOf(this.meta)!, order = this.rivalLaps().map((r) => ({ id: r.id, time: r.time })); order.push({ id: 0, time: mine > 0 ? mine : 1e6 }); order.sort((a, b) => a.time - b.time);
    s.grid = order.map((o) => o.id); this.lapSeen = mine > 0 ? mine : null; this.save();
  }
  private openGrid(): void {
    const s = seasonOf(this.meta)!, id = CIRCUITS[s.round].id, sky = skyOf(s), names = [null, ...rivals(s.team)], times = new Map(this.rivalLaps().map((r) => [r.id, r.time])); if (this.lapSeen) times.set(0, this.lapSeen);
    const advice = adviceFor(id, sky, SEASON_LAPS); let tyre = advice;
    this.toScreen(() => new GridScreen(this, this.host, s.grid!.map((q) => ({ id: q, name: names[q]?.name ?? null, team: names[q]?.team ?? s.team, time: times.get(q) ?? 0 })), id, sky, advice, tyre, { tyre: (v) => { tyre = v; }, start: () => this.launchPlan({ kind: 'race', id, laps: SEASON_LAPS, weather: sky, tyre, team: s.team, seed: s.seed + s.round * 977, grid: s.grid!, set: s.set ?? 'hybrid' }) }));
  }

  // ---------------------------------------------------------------- online

  private get peerName(): string { return (net.peerName || t('opponent')).slice(0, 18); }
  private enterRoom(): void {
    const room = this.room = new Room(this, this.meta, {
      changed: () => { if (this.panel instanceof RoomScreen) this.panel.refresh(); },
      go: (g) => this.launchPlan({ kind: 'race', id: g.id, laps: g.laps, weather: g.weather, tyre: g.tyres[net.seat], team: g.teams[net.seat], seed: g.seed, go: g, set: room.set }),
      end: (rows) => this.closeRace(rows), done: () => this.overDuel(),
    });
    this.showcase(); this.shift(0); playMusic(this, 'select', 0.16);
    this.toScreen(() => new RoomScreen(this, this.host, room, this.peerName, { start: () => room.begin(), colours: () => this.view.cars.repaint(0, TEAMS.findIndex((q) => q.id === room.mine.team)) }));
    this.tag = labelAt(this, 0, 0, this.peerName, S_TAG).setDepth(6900).setScrollFactor(0).setVisible(false);
    // no pause online: its corner holds the chat. The camera has C, so the chat opens with T.
    const { width: W } = this.scale;
    this.chat = quickChat(this, { button: { x: W - 54, y: 54, size: CHAT_SIZE }, key: 'T', theme: true, depth: 9450, mySeat: net.seat, seatAnchor: (seat) => (seat === net.seat ? { x: W - 108, y: 54, dir: 'left' } : this.tag?.visible ? { x: clamp(this.tag.x, 160, W - 160), y: clamp(this.tag.y - 16, 170, 560), dir: 'up' } : { x: W / 2, y: 250, dir: 'up' }) });
  }

  /** Every frame online: the friend's name over their car, the word when one of the two is home, the end of the race. */
  private duel(dt: number): void {
    const room = this.room, link = room?.link, s = this.ss, tag = this.tag; room?.update(dt); if (!room || !link || !tag) return;
    const o = link.peer, me = s.me, name = this.peerName, road = this.phase === 'run' || this.phase === 'after', p = SPOT.set(o.x, o.y + 1.9, o.z), far = p.distanceTo(this.view.world.camera.position), at = road && !o.gone && far > 5 && far < 170 ? this.view.world.toScreen(p) : null;
    tag.setVisible(!!at?.visible && at.x > -60 && at.x < this.scale.width + 60); if (at && tag.visible) tag.setPosition(at.x, Math.max(24, at.y - 10)).setAlpha(clamp((170 - far) / 60, 0, 1) * clamp((far - 5) / 4, 0, 1)).setScale(clamp(1.15 - far / 260, 0.6, 1));
    if (!road || this.table) { if (this.table && this.phase === 'after' && this.phaseT > 2.4) this.duelResults(); return; }
    if (s.phase === 'grid' && this.phase === 'run' && room.waiting > 1) this.radio.say('duGrid', { name }, 2, 2);
    if (link.peerDone > 0 && !me.done && !me.out && !this.told) { this.told = 1; this.radio.say('duFirst', { name, n: Math.round(link.grace) }, 5, 5); this.sfx('ps-talk', { volume: 0.4 }); }
    if (this.phase === 'after' && !link.peerDone && !o.out && !me.out) { this.view.focus = o; if (this.phaseT > 5.5) this.radio.say('duStill', { name }, 2, 3); }
    if (link.settled(dt)) this.closeRace(room.close());
  }
  /** The race is over for both: the wheel is let go, the table waits a moment for the pictures. */
  private closeRace(rows: EndRow[]): void { if (this.table || this.isOver || !this.room?.link) return; this.table = rows; if (this.phase === 'run') this.finish(true); else this.phaseT = Math.min(this.phaseT, 2); }
  private beatPeer(rows: EndRow[]): boolean { const at = (id: number): number => rows.findIndex((r) => r[0] === id); return at(net.seat) < at(1 - net.seat); }
  private duelScore(rows: EndRow[]): RaceScore { const s = this.ss, me = s.me, g = this.plan.go!; return raceScore({ place: rows.findIndex((r) => r[0] === net.seat) + 1, start: g.first === net.seat ? 7 : 8, laps: g.laps, clean: this.clean, best: me.best, ideal: FACTS[g.id].ideal, worth: DUEL_WORTH, out: me.out }); }
  private duelResults(): void {
    const s = this.ss, rows = this.table!, win = this.beatPeer(rows), name = this.peerName, row = (id: number): EndRow => rows.find((r) => r[0] === id)!, a = row(net.seat), b = row(1 - net.seat), me = s.me, o = s.peer!,
      // stopped before anyone was home: the places as they stood, no times
      cut = !s.cars.some((c) => c.done); this.bar?.destroy(); this.bar = null; playMusic(this, 'select', 0.16);
    const list: FinishRow[] = rows.map(([id, time, best]) => { const c = s.cars[id]; return { id, name: c.human ? null : c.who.name, team: TEAMS[c.team].id, time: cut ? Infinity : time || Infinity, best: best || Infinity, out: !time, peer: c === o }; });
    this.sfx(win ? 'fanfare' : 'finish', { volume: 0.5, exact: true });
    this.toScreen(() => new ResultScreen(this, this.host, list, { score: this.duelScore(rows), pace: null, duel: { win, line: t(!b[1] ? 'duOut' : !a[1] ? 'duMeOut' : win ? 'duAhead' : 'duBehind', { name }), gap: a[1] && b[1] && me.done && o.done ? Math.abs(a[1] - b[1]) : 0 } }, () => this.overDuel()));
    this.time.delayedCall(14000, () => this.overDuel());
  }
  /** From the result to the core's online game over (rematch or menu). The host leaving it takes the guest along. */
  private overDuel(): void { const rows = this.table; if (this.isOver || !rows) return; this.room!.bye(); const win = this.beatPeer(rows); stopMusic(); this.endGame({ win, title: t(win ? 'youWin' : 'youLose'), delay: 220 }); }
  /** Online rounds also end when the friend leaves (the core calls this): what was driven to the flag still counts. */
  override endGame(o: EndOptions = {}): void {
    if (this.room && !this.isOver) { const l = this.room.link; if (l && (this.table || this.ss.me.done)) this.setScore(this.duelScore(this.table ?? l.table()).total); this.closePanel(); this.radio.clear(); this.pad?.end(); this.chat?.close(); this.tag?.setVisible(false); this.phase = 'end'; o = { ...o, board: 'race' }; }
    super.endGame(o);
  }

  // ---------------------------------------------------------------- on the road

  private launchPlan(p: Plan): void { again = true; this.closePanel(); this.phase = 'screen'; stopMusic(); this.wipe(p.id, () => { this.shift(0); this.build(p); this.start(); }); }

  private start(): void {
    const { ss, plan: p, meta } = this, race = p.kind === 'race'; this.phase = race ? 'intro' : 'run'; this.phaseT = 0; this.said = new Set(); this.once = { ...NO_INPUT };
    if (p.kind === 'trial') { const g = loadGhost(p.id, ss.track.len); this.best = meta.lap[p.id] ?? 0; this.ghostBest = this.best || Infinity; if (g && !isEasy()) this.trace = g.trace; ss.onLap = (lap, trace) => this.keepLap(lap, trace); }
    if (p.kind === 'quali') { const who = rivals(p.team); this.rivalTimes = this.rivalLaps().map((r) => ({ id: r.id, code: who[r.id - 1].code, color: TEAMS.find((q) => q.id === who[r.id - 1].team)!.main, time: r.time })); }
    this.bar = new PlayHud(this, ss, p.kind === 'trial' ? this.best : 0); this.bar.extra = p.kind === 'race' ? null : () => this.rows();
    if (race) { this.bar.setVisible(false); this.view.show = 'fly'; this.radio.lights = true; } else { ss.autopilot(true, 0.8); this.view.show = 'drive'; this.radio.say('ready', undefined, 3, 3); this.takeWheel(); }
    this.view.cut(); this.view.update(1 / 60);
  }
  /** The tower outside a race: the qualifying list, or the hot laps with the purple time among them. */
  private rows(): TowerRow[] {
    const f = (q: number): string => { const m = Math.floor(q / 60); return `${m}:${(q - m * 60).toFixed(2).padStart(5, '0')}`; }, mine = TEAMS[this.ss.me.team].main;
    if (this.plan.kind === 'quali') { const l = this.lapSeen, a = this.rivalTimes.map((r) => ({ id: r.id, code: r.code, color: r.color, time: r.time })); a.push({ id: 0, code: t('hYou'), color: mine, time: l && l > 0 ? l : 1e6 }); a.sort((x, y) => x.time - y.time); return a.map((r) => ({ id: r.id, code: r.code, color: r.color, me: r.id === 0, value: r.time > 9e5 ? '' : f(r.time) })); }
    const a = this.laps.map((l, i) => ({ id: i + 1, code: `${t('hLap')} ${i + 1}`, color: mine, time: l.valid ? l.time : 1e6 })); a.push({ id: 20, code: t('hPurple'), color: '#a45cff', time: purpleTime(this.plan.id) }); if (this.best) a.push({ id: 21, code: t('hBest'), color: '#ffffff', time: this.best });
    return a.sort((x, y) => x.time - y.time).map((r) => ({ id: r.id, code: r.code, color: r.color, value: r.time > 9e5 ? '-' : f(r.time) }));
  }

  /** The first-time keys lie where the picture from the footwell goes: it waits until they have faded. */
  private keysUp: Phaser.Time.TimerEvent | null = null;
  private takeWheel(): void { for (const s of this.pads.values()) s.end(); this.pad = this.steering(this.plan.kind === 'race'); this.pad.begin(); this.keyHint?.close(); this.keyHint = showKeyHelp(this, isLandscape() ? { x: 222, maxW: 400, bottom: 22 } : {}) ?? null; this.keysUp?.remove(); this.keysUp = this.keyHint ? this.time.delayedCall(10500, () => { this.keysUp = null; }) : null; }

  /** The shared car steering and, under the right thumb, the pedals, the boost, the pit call and the camera. */
  private steering(race: boolean): CarSteering {
    const gears = this.meta.manual, k = (race ? 'race' : 'lap') + (gears ? '-m' : ''); let s = this.pads.get(k); if (s) return s;
    const { width: W, height: H } = this.scale, land = isLandscape(), C = TOUCH_COLORS;
    const b: CarPadButton[] = land
      ? [{ id: 'gas', shape: 'pedal', x: W - 92, y: H - 128, w: 138, h: 208, color: C.gas, icon: 'gas', hit: 14 }, { id: 'brake', shape: 'pedal', x: W - 244, y: H - 108, w: 128, h: 168, color: C.brake, icon: 'brake', hit: 12 }, { id: 'boost', shape: 'round', x: W - 226, y: H - 262, r: 56, color: C.boost, icon: 'boost', hit: 10, holds: 'gas' }, { id: 'cam', shape: 'round', x: W - 46, y: 286, r: 36, color: C.camera, icon: 'camera', hit: 12 }]
      : [{ id: 'gas', shape: 'pedal', x: W - 80, y: H - 128, w: 126, h: 206, color: C.gas, icon: 'gas', hit: 12 }, { id: 'brake', shape: 'pedal', x: W - 216, y: H - 106, w: 116, h: 162, color: C.brake, icon: 'brake', hit: 10 }, { id: 'boost', shape: 'round', x: W - 76, y: H - 300, r: 54, color: C.boost, icon: 'boost', hit: 10, holds: 'gas' }, { id: 'cam', shape: 'round', x: W - 50, y: 312, r: 36, color: C.camera, icon: 'camera', hit: 12 }];
    if (race) b.push(land ? { id: 'pit', shape: 'round', x: W - 96, y: H - 296, r: 44, color: C.pit, icon: 'pit', hit: 10 } : { id: 'pit', shape: 'round', x: 76, y: H - 300, r: 50, color: C.pit, icon: 'pit', hit: 10 });
    if (gears) b.push({ id: 'up', shape: 'round', x: W - 344, y: H - 292, r: 42, color: C.gearup, icon: 'gearup', hit: 9 }, { id: 'down', shape: 'round', x: W - 356, y: H - 186, r: 42, color: C.geardown, icon: 'geardown', hit: 9 });
    s = new CarSteering(this, { touch: this.controls.touchUi, buttons: b, ramp: 0.2, keyRamp: 0.16, tiltLock: 28, ...(land ? {} : { steer: { x: 178 } }) }); s.pad?.setVisible(false); this.pads.set(k, s); return s;
  }

  /** The four tyres to come in for (touch: over the dash, after the pit button). */
  private pitStrip(open: boolean): void {
    this.strip?.destroy(); this.strip = null; if (!open) return;
    const land = isLandscape(), { width: W, height: H } = this.scale, c = this.strip = this.add.container(W / 2, land ? H - 176 : H - 418).setDepth(9410);
    TYRES.forEach((id, i) => { const b = new KitButton(this, (i - 1.5) * 108, 0, { w: 92, h: 92, kind: 'round', color: SLATE, sfx: null }, () => { this.callPit(id); this.pitStrip(false); }); b.addContent(this.add.image(0, -3, 'ps-t-' + id).setDisplaySize(68, 68)); b.setHit(106, 110); c.add(b); }); c.setScrollFactor(0, 0, true);
  }
  private callPit(id: TyreId): void {
    const c = this.ss.me; if (this.phase !== 'run' || this.plan.kind !== 'race' || this.ss.phase !== 'run' || c.mode === 'pit' || c.done || c.out) return;
    if (c.laps >= this.plan.laps - 1) { this.radio.say('ePitLate', undefined, 3); this.sfx('deny', { volume: 0.4 }); return; }
    this.ss.callPit(id);
  }
  /** What the engineer would put on now. */
  private pitAdvice(): TyreId { const s = this.ss, km = ((this.plan.laps - Math.max(0, s.me.laps) - 1) * s.track.len) / 1000; return s.wet > 0.4 || s.rain > 0.35 ? 'rain' : km * TYRE.soft.wear < 0.95 ? 'soft' : km * TYRE.medium.wear < 0.95 ? 'medium' : 'hard'; }

  // ---------------------------------------------------------------- the frame

  updateGame(_t: number, delta: number): void {
    // online the race clock keeps real time, however slow the pictures come: both screens run the same race
    const at = performance.now(), dt = this.room?.link ? Math.min(0.25, (at - this.clockAt) / 1000) : delta / 1000; this.clockAt = at; this.pad?.update(dt); this.radio.update(dt); this.step(dt); if (this.isOver) return; this.view.update(dt); for (const q of this.view.crew.cues.splice(0)) { if (q === 'gun') for (let i = 0; i < 4; i++) this.sfx('ps-gun', { volume: this.view.cam === 'cockpit' ? 0.42 : 0.34, rate: 0.93 + i * 0.045, delay: i * 0.032 }); else this.sfx(q === 'jack' ? 'ps-jack' : q === 'fuel' ? 'ps-fuel' : 'ps-knock', { volume: q === 'fuel' ? 0.30 : 0.55 }); } this.view.keepPace(); if (this.room) this.duel(dt); this.sounds(dt); this.loops.update(dt);
  }

  private step(dt: number): void {
    const s = this.ss; this.phaseT += dt;
    if (this.phase === 'garage') return;
    if (this.phase === 'screen' || this.phase === 'end') { if (s.phase === 'run') { s.update(dt, NO_INPUT); s.drain(); this.broadcast(dt); } return; }
    if (this.phase === 'intro') {
      s.update(dt, NO_INPUT); s.drain();
      if (this.phaseT > 3 || s.toGo < 6.6) { this.phase = 'run'; this.phaseT = 0; this.view.show = 'drive'; this.view.cut(); this.bar?.setVisible(true); this.takeWheel(); if (this.hint('eLights', 3)) this.radio.say('eLights', undefined, 2, 4); }
      return;
    }
    if (this.phase === 'run') {
      // the first metres of a flying lap are the autopilot's, then it hands over
      if (this.plan.kind !== 'race' && s.me.mode === 'ai' && !s.me.done && s.time > 1.9) { s.autopilot(false); this.pad?.centre(); }
      const inp = this.hands(dt); this.view.show = this.back.isDown && !this.panel ? 'back' : 'drive';
      s.update(dt, inp); this.once.up = inp.up; this.once.down = inp.down; this.once.recover = inp.recover; for (const e of s.drain()) this.tell(e); this.coach(dt); if (s.me.out && s.me.outT > 1.2) this.finish();
      if (this.pad?.take('up')) this.gear(1); if (this.pad?.take('down')) this.gear(-1); if (this.pad?.take('cam')) this.nextCam(); if (this.pad?.take('pit')) { if (s.me.pitCall) this.callPit(s.me.pitTyre); else this.pitStrip(!this.strip); }
    } else {
      s.update(dt, NO_INPUT); s.drain(); this.broadcast(dt); if (this.phaseT > 1.6 && !this.room) this.bar?.setVisible(false); if (!this.room && this.phaseT > (s.me.out ? 4.2 : this.plan.kind === 'race' ? 7 : 3.4)) this.results();
    }
    if (this.plan.kind === 'trial') this.view.ghost(this.phase === 'run' ? this.trace : null, s.me.laps >= 0 ? s.time - s.me.lapStart : -1);
    this.bar?.update(dt);
    const wheel = this.view.cam === 'cockpit' && this.view.show === 'drive'; this.bar?.cockpit(wheel); this.view.pedals = wheel && isLandscape() && !this.panel && !!this.bar && !this.keysUp && (this.phase === 'run' || s.phase === 'grid') ? pedalRect(this.host.touch) : null; this.bar?.feet(this.view.feet, this.host.touch);
    if (wheel) { const c = s.me, race = this.plan.kind === 'race'; this.view.cars.display({ gear: c.gear < 0 ? 'R' : c.mode === 'hold' ? 'N' : String(c.gear + 1), speed: Math.round(Math.abs(c.v) * 3.6), rev: clamp((c.rpm - 0.45) / 0.55, 0, 1), clock: c.laps >= 0 || race ? lapText(Math.max(0.001, s.time - (c.laps < 0 ? 0 : c.lapStart)), 1) : '-:--.-', tone: this.tone, lap: `${clamp(c.laps + 1, 1, this.plan.laps)}/${this.plan.laps}`, place: race ? String(s.place) : '-', tyre: TYRE[c.tyre].letter, tyreColor: TYRE[c.tyre].color, wear: c.wear, charge: c.battery, wing: c.wing }); }
  }

  /** After the flag and behind the screens: trackside cameras, now and then another one. */
  private broadcast(dt: number): void { this.view.show = 'tv'; this.tvT += dt; if (this.tvT > 11) { this.tvT = 0; this.view.cut(); } }

  private hands(dt: number): Input {
    const s = this.ss, c = this.controls, p = this.pad, i = this.once; if (this.bot !== null) return { ...botInput(s, this.bot, this.bot > 0.9), up: i.up, down: i.down, recover: i.recover };
    if (this.chat?.isOpen) return { ...botInput(s, 0.75, false), up: false, down: false, recover: false };
    const ax = padAxes(), pad = padConnected() && inputMode() === 'gamepad', stick = pad && Math.hypot(ax.lx, ax.ly) > 0.12;
    const turn = (this.arrows.right.isDown ? 1 : 0) - (this.arrows.left.isDown ? 1 : 0); let steer = p ? p.steer(dt, stick ? 0 : turn) : turn; if (stick) steer = Math.sign(ax.lx) * Math.abs(ax.lx) ** 1.4;
    i.steer = clamp(steer, -1, 1); i.gas = pad && ax.rt > 0.04 ? Math.min(1, ax.rt * 1.1) : p?.isDown('gas') || (c.up && !stick) ? 1 : 0; i.brake = pad && ax.lt > 0.04 ? Math.min(1, ax.lt * 1.1) : p?.isDown('brake') || (c.down && !stick) ? 1 : 0; i.boost = c.a || !!p?.isDown('boost'); return i;
  }

  /** A gear up or down. With the automatic on, the first press takes the gears over (and says how to hand them back). */
  private gear(n: 1 | -1): void { if (!this.ss.o.manual) this.gears(true); if (n > 0) this.once.up = true; else this.once.down = true; }
  private gears(manual: boolean): void { if (this.ss.o.manual === manual) return; this.ss.o.manual = this.meta.manual = manual; this.save(); this.radio.say(manual ? 'eManual' : 'eAuto', undefined, 3, 4); this.sfx('move', { volume: 0.35 }); }

  private nextCam(): void { const v = this.view; v.cam = CAMS[(CAMS.indexOf(v.cam) + 1) % CAMS.length]; v.cut(); this.meta.cam = v.cam; this.save(); this.sfx('move', { volume: 0.35 }); }

  // ---------------------------------------------------------------- what the race says

  private tell(e: Ev): void {
    const R = this.radio, s = this.ss, v = this.view, b = this.bar, race = this.plan.kind === 'race';
    switch (e.t) {
      case 'light': b?.light(e.n); this.sfx('ps-light', { volume: 0.55, exact: true }); this.pad?.centre(); break;
      case 'go': b?.lightsOut(); R.lights = false; R.shout(t('go'), S_GO, 550); this.sfx('ps-go', { volume: 0.5, exact: true }); this.sfx('ps-roar', { volume: 0.35 }); this.pad?.centre(); break;
      case 'launch': R.say(e.good > 0 ? 'eGood' : 'eBad', undefined, 2); break;
      case 'sector': this.tone = TONE[e.tone]; b?.sector(e.i, e.tone, e.time, e.gap); this.sfx('ps-' + e.tone, { volume: 0.5, exact: true }); if (e.tone === 'purple' && e.i < 2) R.shout(t('purple'), S_PURPLE, 550); break;
      case 'lap': this.lapDone(e.time, e.tone, e.valid, e.gap); break;
      case 'fastest': if (e.car === s.me.id && race) { R.say('eFast', undefined, 2); } break;
      case 'place': if (e.to < e.from) { R.say('eUp', { n: e.to }, 1); this.sfx('up', { volume: 0.4 }); } else R.say('eDown', { n: e.to }, 0, 2.4); break;
      case 'lastLap': if (race) { R.shout(t('lastLap'), S_SHOUT, 900); this.sfx('lap', { volume: 0.5, exact: true }); if (this.strip) this.pitStrip(false); } break;
      case 'finish': this.finish(); break;
      case 'wall': { const k = clamp(e.hit / 14, 0.12, 1); this.sfx(k > 0.35 ? 'ps-knock' : 'ps-scrape', { volume: 0.25 + k * 0.6 }); v.shake(0.06 + k * 0.4); this.sparks(k); padRumble(60 + k * 160, 0.3 + k * 0.6); if (k > 0.5) { this.clean = false; R.say('eWall', undefined, 1); } break; }
      case 'bump': {   // two cars (or a rival and the barrier: the same car twice): sparks and splinters fly from where they touched
        const k = clamp(e.hit / 14, 0.1, 1), a = s.cars[e.car], o = s.cars[e.other], me = a === s.me || o === s.me, d = me ? 0 : Math.hypot(e.x - s.me.x, e.z - s.me.z), near = 1 / (1 + (d / 26) ** 1.6), vx = (Math.sin(a.dir) * a.v + Math.sin(o.dir) * o.v) / 2, vz = (Math.cos(a.dir) * a.v + Math.cos(o.dir) * o.v) / 2;
        if (d < 220) { v.fx.sparks(e.x, a.y + 0.2, e.z, vx, vz, Math.round(3 + k * 26)); if (e.hit > 6) v.cars.wreck.burst(e.x, a.y + 0.2, e.z, vx, vz, a.s, Math.round(2 + k * (this.host.touch ? 5 : 12)), TEAMS[(Math.random() < 0.5 ? a : o).team].main); }
        if (near > 0.07) this.sfx(k > 0.3 ? 'ps-knock' : 'ps-scrape', { volume: (0.2 + k * 0.6) * near }); if (me) { v.shake(0.04 + k * 0.42); padRumble(60 + k * 160, 0.3 + k * 0.6); } break;
      }
      case 'broke': this.broke(e.car, e.what); break;
      case 'out': {
        const c = s.cars[e.car]; if (c !== s.me) { R.say('eOther', { name: c.who.name }, 1, 3); break; }
        this.clean = false; this.pitStrip(false); R.shout(t('retired'), S_BAD, 1500); R.say('eWheel', undefined, 6, 5); padRumble(420, 1); break;
      }
      case 'limits': this.clean = false; R.say('eLimits', { n: e.n }, 3); this.sfx('deny', { volume: 0.4 }); break;
      case 'penalty': this.clean = false; R.say('ePenalty', { n: e.sec }, 4, 4); this.sfx('deny', { volume: 0.55 }); break;
      case 'void': R.shout(t('voided'), S_BAD, 700); R.say('eVoid', undefined, 3); this.sfx('deny', { volume: 0.5 }); break;
      case 'pitCall': R.say(e.on ? 'ePit' : 'ePitOff', undefined, 3); this.sfx('ps-talk', { volume: 0.4 }); break;
      case 'pitIn': R.say('ePitIn', undefined, 3); this.pitStrip(false); break;
      case 'pitStop': break;
      case 'pitOut': R.say('ePitOut', undefined, 3, 2.6); break;
      case 'cloud': R.say('eCloud', undefined, 2, 4); this.sfx('ps-talk', { volume: 0.4 }); break;
      case 'rain': R.say(e.on ? 'eDrops' : 'eDry', undefined, 3, 4.5); break;
      case 'soaked': if (s.me.tyre === 'rain' || s.me.pitCall) break; R.say(this.host.touch ? 'eRain' : 'eRainKey', undefined, 4, 5); this.sfx('ps-talk', { volume: 0.4 }); break;
      case 'tyresGone': if (s.me.laps < this.plan.laps - 1) R.say(this.host.touch ? 'eTyres' : 'eTyresKey', undefined, 3, 4.5); break;
      case 'recover': R.say('eRecover', undefined, 2, 2); v.cut(); break;
      case 'shift': break; // heard from the engine (engine.ts)
      default:
    }
  }

  /** Something broke: the noise of it (a rival's from where it is), and what the engineer makes of ours. */
  private broke(id: number, what: Broke): void {
    const s = this.ss, c = s.cars[id], me = c === s.me, d = me ? 0 : Math.hypot(c.x - s.me.x, c.z - s.me.z), near = 1 / (1 + (d / 24) ** 1.6); if (near < 0.06) return;
    this.sfx({ wing: 'ps-crack', tail: 'ps-crack', flat: 'ps-pop', bent: 'ps-crack', wheel: 'ps-bang' }[what], { volume: { wing: 0.75, tail: 0.85, flat: 0.8, bent: 0.45, wheel: 0.95 }[what] * near }); if (!me) return;
    this.clean = false; this.view.shake(what === 'wheel' ? 0.9 : 0.4); if (what === 'wheel') return; padRumble(220, 0.9);
    this.radio.say(what === 'flat' ? 'eFlat' : what === 'bent' ? 'eBent' : what === 'tail' ? 'eTail' : wingGone(c.parts) === 2 ? 'eNose2' : 'eNose1', undefined, what === 'flat' ? 5 : 4, 3.4); this.fixT = 3.6;
  }

  private sparks(k: number): void { const c = this.ss.me; this.view.fx.sparks(c.x, c.y, c.z, Math.sin(c.dir) * c.v, Math.cos(c.dir) * c.v, Math.round(4 + k * 26)); }

  private lapDone(time: number, tone: Tone, valid: boolean, gap: number): void {
    const k = this.plan.kind; this.bar?.lapDone(tone, time, gap, valid);
    if (k === 'trial') { const purple = valid && beatPurple(this.plan.id, time); this.laps.push({ time, valid, tone }); if (purple) { this.radio.shout(t('purpleLap'), S_PURPLE, 1000); this.sfx('record', { volume: 0.5, exact: true }); } }
    if (k === 'quali') { this.lapSeen = valid ? time : -1; if (valid && this.rivalTimes.every((r) => r.time > time)) this.radio.shout(t('purpleLap'), S_PURPLE, 1000); }
  }
  /** The best lap becomes the ghost of the next one (kept between runs in Normal). */
  private keepLap(lap: number, trace: number[]): void {
    const c = this.ss.me, time = c.last; if (lap < 1 || !(time > 0) || c.best !== time || time >= this.ghostBest) return;
    this.ghostBest = time; this.trace = trace; if (isEasy()) return;
    this.record = true; this.meta.lap[this.plan.id] = time; this.save(); saveGhost(this.plan.id, { time, trace });
  }

  /** Lessons said a few times over the player's first races. */
  private hint(k: string, times = 1): boolean { if (this.bot !== null || this.said.has(k)) return false; this.said.add(k); const h = this.meta.hints, n = h.filter((q) => q === k).length; if (n >= times) return false; h.push(k); this.save(); return true; }
  private coach(dt: number): void {
    const s = this.ss, c = s.me; if (s.phase !== 'run' || c.mode !== 'drive' || c.out) return;
    if (this.fixT > 0 && (this.fixT -= dt) <= 0 && this.plan.kind === 'race' && needsPit(c.parts) && !c.pitCall && c.laps < this.plan.laps - 1) this.radio.say(this.host.touch ? 'eFix' : 'eFixKey', undefined, 4, 4);
    if (this.plan.kind === 'race' && c.laps >= 1 && s.track.wingZone(c.s) >= 0 && (this.wingT += dt) > 0.3 && !this.said.has('eWing') && this.hint('eWing', 2)) this.radio.say('eWing', undefined, 1, 4.5);
    if (c.laps >= 0 && c.battery > 0.85 && c.v > 50 && Math.abs(s.track.read(s.track.lk, c.s + 60)) < 0.002 && !this.said.has('eBoost') && this.hint('eBoost', 2)) this.radio.say('eBoost', undefined, 1, 4);
    const wrong = Math.cos(c.dir - s.track.heading(c.s)) < -0.4 && c.v > 3; this.wrongT = wrong ? this.wrongT + dt : 0; if (this.wrongT > 0.7) this.radio.say('eWrong', undefined, 4, 1.2);
  }

  /** The flag, or the end of our race: the wheel is let go, the cameras take over. */
  /** `stopped`: online, the race ended before this car was home (the friend is out, or the time to finish ran out). */
  private finish(stopped = false): void {
    const out = this.ss.me.out;
    this.phase = 'after'; this.phaseT = 0; this.pitStrip(false); this.pad?.end(); this.pad = null; this.keyHint?.close(); this.keyHint = null; this.view.cut();
    if (out) return; if (stopped) { const o = this.ss.peer!; this.radio.say(o.out ? 'duOut' : 'duTime', { name: this.peerName }, 6, 4); this.sfx('finish', { volume: 0.4, exact: true }); return; }
    this.radio.shout(t('flag'), S_SHOUT, 1400); this.radio.say('eDone', undefined, 5, 4); this.sfx('finish', { volume: 0.55, exact: true }); this.sfx('ps-roar', { volume: this.ss.place <= 3 || this.plan.kind !== 'race' ? 0.7 : 0.4 });
  }

  // ---------------------------------------------------------------- results

  private results(): void {
    if (this.phase !== 'after') return; const s = this.ss, p = this.plan, m = this.meta; this.bar?.destroy(); this.bar = null; playMusic(this, 'select', 0.16);
    if (p.kind === 'quali') { this.setGrid(this.lapSeen ?? 0); this.openGrid(); return; }
    if (p.kind === 'trial') {
      const best = this.laps.reduce((a, l) => (l.valid ? Math.min(a, l.time) : a), Infinity), ok = isFinite(best), score = ok ? trialScore(p.id, best) : 0, win = ok && beatPurple(p.id, best);
      if (this.record) this.sfx('record', { volume: 0.5, exact: true });
      this.toScreen(() => new TrialScreen(this, this.host, p.id, this.laps, ok ? best : 0, this.record, () => this.over(score, win, win ? 'endPurple' : 'endTrial', 'trial'))); return;
    }
    const table = s.classify(), order = table.map((r) => r.car.id), place = order.indexOf(0) + 1, rows: FinishRow[] = table.map((r) => ({ id: r.car.id, name: r.car.human ? null : r.car.who.name, team: TEAMS[r.car.team].id, time: r.time, best: r.car.best, out: r.car.out }));
    const out = s.me.out, skill = playerSkill(), was = paceMark(skill), k = worth(skill), pace = this.adapt(place, was, k);
    if (this.mode === 'season') {
      const se = seasonOf(m)!, x = bookRound(se, order, s.bestLapBy, table.filter((r) => r.car.out).map((r) => r.car.id), k), last = se.round >= CIRCUITS.length; if (!last) this.save(); else this.closeSeason();
      this.toScreen(() => new ResultScreen(this, this.host, rows, { season: { ...x, total: se.points[0] }, pace }, () => { if (!last) { this.openSeason(); return; } const score = se.score, champion = standings(se)[0].id === 0; if (champion) this.sfx('fanfare', { volume: 0.55, exact: true }); this.toScreen(() => new FinalScreen(this, this.host, se, () => this.over(score, champion, champion ? 'endChampion' : 'endSeason', 'season'))); })); return;
    }
    if (!isEasy() && !out) { m.place[p.id] = Math.min(m.place[p.id] || FIELD, place); this.save(); }
    const score = raceScore({ place, start: 8, laps: p.laps, clean: this.clean, best: s.me.best, ideal: FACTS[p.id].ideal, worth: k, out });
    this.toScreen(() => new ResultScreen(this, this.host, rows, { score, pace }, () => this.over(score.total, place === 1 && !out, out ? 'endOut' : place === 1 ? 'endWin' : place <= 3 ? 'endPodium' : 'endRace', 'race')));
  }
  /** The rivals of the next race: a little faster or slower for how this one went. Null in Easy, where they never change. */
  private adapt(place: number, was: number, worth: number): Pace | null {
    if (isEasy()) return null; const s = this.ss, me = s.me;
    adaptSkill(learn({ place, cars: FIELD, out: me.out, best: me.best, rivals: s.cars.filter((c) => c !== me).map((c) => c.best) })); this.retune(); return { was, now: paceMark(playerSkill()), worth };
  }
  /** The eighth round is booked: the season leaves the save, a title is kept. */
  private closeSeason(): void { const se = seasonOf(this.meta)!; if (standings(se)[0].id === 0 && !isEasy()) this.meta.titles++; setSeason(this.meta, null); this.save(); }

  private over(score: number, win: boolean, title: string, board: Mode): void { if (this.isOver || this.phase === 'end') return; this.closePanel(); this.phase = 'end'; again = true; this.engines.hear(null, null, 0); stopMusic(); this.setScore(score); this.endGame({ win, title: t(title), board, delay: 220 }); }

  // ---------------------------------------------------------------- sound

  private sounds(dt: number): void {
    const L = this.loops, s = this.ss, c = s.me, v = this.view, cam = v.world.camera.position; L.quiet();
    const seen = v.show === 'drive' || v.show === 'back', far = seen ? 0 : Math.hypot(cam.x - c.x, cam.z - c.z), near = seen ? 1 : 1 / (1 + (far / 26) ** 1.5), hush = this.panel ? 0.3 : 1;
    L.set('crowd', (this.parked ? 0.04 : 0.02 + 0.2 * clamp(1 - Math.abs(s.track.diff(0, c.s)) / 300, 0, 1) + this.view.scenery.loud(c.s) * (0.05 + 0.22 * this.view.hype)) * hush); if (s.rain > 0.05) L.set('rain', 0.16 * s.rain * hush);
    if (this.parked || this.phase === 'end') { this.engines.hear(null, null, dt); return; }
    const e = v.world.camera.matrixWorld.elements; this.engines.hear(s, { x: cam.x, z: cam.z, rx: e[0], rz: e[2], aboard: seen, helmet: v.show === 'drive' && v.cam === 'cockpit', loud: ENGINE * hush }, dt);
    if (c.boosting) L.set('whine', 0.05 * near * hush, 0.7 + c.v / 90); else if (seen && v.cam === 'cockpit' && v.show === 'drive') L.set('whine', 0.012 * hush * clamp(c.v / 40, 0, 1), 0.35 + c.v / 110);
    if (seen) {
      const q = clamp(c.v / 88, 0, 1); L.set('wind', 0.26 * q * q * hush, 0.7 + q * 0.6); if (c.ground === 1 && c.v > 8) L.set('kerb', 0.3 * hush, clamp(c.v / 34, 0.5, 2.6)); if (c.ground === 2 && c.v > 4) L.set('gravel', clamp(c.v / 30, 0.1, 0.42) * hush, 0.7 + q * 0.6);
      const p = c.parts, air = Math.max(...p.air), bent = Math.max(...p.bent, p.lost >= 0 ? 1 : 0); if (air > 0.2 && c.v > 3) L.set('flap', 0.34 * air * hush, clamp(c.v / 26, 0.35, 1.7)); if (bent > 0.2 && c.v > 6) L.set('rattle', 0.16 * bent * hush, clamp(c.v / 45, 0.5, 1.5));
      // tyres that slide: ours, or those of a car that spins near us
      let cry = c.slip > 0.22 && c.v > 8 && c.ground < 2 ? clamp((c.slip - 0.22) * 0.32, 0, 0.17) : 0, tone = 0.85 + c.slip * 0.3; for (const o of s.cars) { if (o === c || o.gone || !adrift(o) || o.v < 6 || o.ground === 2) continue; const q = (clamp(o.slip * 0.3, 0, 0.2) * clamp(o.v / 25, 0, 1)) / (1 + (Math.hypot(o.x - c.x, o.z - c.z) / 22) ** 1.7); if (q > cry) { cry = q; tone = 0.8 + clamp(o.v / 90, 0, 0.4); } }
      if (cry > 0.004) L.set('squeal', cry * (1 - 0.7 * s.wet) * hush, tone);
    }
  }

  // ---------------------------------------------------------------- keys, taps and test hooks

  /** A tap or a key moves on from the show before the start and after the flag. */
  private skip(): void { if (this.room) return; if (this.phase === 'intro' && this.phaseT > 0.6) this.ss.toGo = Math.min(this.ss.toGo, 6.5); else if (this.phase === 'after' && this.phaseT > 2) this.results(); }

  private keyDown(e: KeyboardEvent): void {
    if (this.isOver || this.chat?.isOpen) return;
    if (this.panel && !this.panel.closed) { if (!e.repeat || e.code.startsWith('Arrow')) this.panel.key(e.code); return; }
    if (e.repeat) return;
    if (this.phase === 'intro' || this.phase === 'after') { if (e.code === 'Enter' || e.code === 'Space') this.skip(); return; }
    if (this.phase !== 'run') return;
    // by the sign on the key, wherever the layout has it (on a Turkish keyboard + is Shift+4, and * is beside -)
    if (e.key === '+' || e.key === '=' || (e.key === '*' && e.code === 'Minus')) { this.gear(1); return; } if (e.key === '-' || e.key === '_' || e.key === '−') { this.gear(-1); return; }
    const n = PIT_KEYS.indexOf(e.code); if (n >= 0) { this.callPit(TYRES[n]); return; }
    if (e.code === 'KeyF' || e.code === 'KeyJ') this.callPit(this.ss.me.pitCall ? this.ss.me.pitTyre : this.pitAdvice()); else if (e.code === 'KeyC') this.nextCam(); else if (e.code === 'KeyR') this.once.recover = true; else if (e.code === 'KeyQ') this.gear(1); else if (e.code === 'KeyA') this.gear(-1); else if (e.code === 'KeyG') this.gears(!this.ss.o.manual);
  }

  private hooks(): void {
    (window as unknown as Record<string, unknown>).__ps = {
      scene: this,
      state: () => ({ phase: this.phase, mode: this.mode, kind: this.plan.kind, circuit: this.plan.id, panel: this.panel && !this.panel.closed ? this.panel.constructor.name : null, wiping: this.wiping, over: this.isOver, score: this.score, sess: this.ss.phase, time: this.ss.time, toGo: this.ss.toGo, lap: this.ss.me.laps, laps: this.plan.laps, place: this.ss.place, dist: this.ss.me.dist, len: this.ss.track.len, v: this.ss.me.v, d: this.ss.me.d, steer: this.pad?.current ?? 0, gas: this.ss.me.gas, tyre: this.ss.me.tyre, wear: this.ss.me.wear, stops: this.ss.me.stops, parts: this.ss.me.parts, out: this.ss.me.out, skill: playerSkill(), room: this.room && { ready: this.room.ready, waiting: this.room.waiting, silence: this.room.link?.silence ?? 0, peer: this.ss.peer && { dist: this.ss.peer.dist, d: this.ss.peer.d, v: this.ss.peer.v, out: this.ss.peer.out, done: this.ss.peer.done }, table: this.table }, wet: this.ss.wet, season: seasonOf(this.meta), cam: this.view.cam, textures: this.textures.getTextureKeys().length }),
      /** Straight onto the road: a plan (missing parts filled in), `sec` seconds driven by the pilot. */
      go: (o: Partial<Plan> = {}, sec = 0, skill: number | null = 0.94, mode: Mode = o.kind === 'trial' ? 'trial' : 'race') => { this.closePanel(); this.radio.clear(); this.mode = mode; this.shift(0); this.build({ kind: 'race', id: 'pinewood', laps: 3, weather: 'dry', tyre: 'medium', team: this.meta.team, seed: 5, ...o }); this.start(); this.phaseT = 9; this.bot = skill; this.ahead(sec); this.radio.clear(); this.view.cut(); },
      /** The best picture whatever the frame rate (store art). */ full: () => { hold(0); this.view.economy(); }, adv: (sec: number) => this.ahead(sec), pilot: (k: number | null) => { this.bot = k; }, open: (m: Mode) => { this.shift(0); this.mode = this.meta.mode = m; this.openMode(m); }, hub: () => this.openHub(), results: () => { this.phase = 'after'; this.results(); }, grid: () => { this.setGrid(0); this.openGrid(); },
    };
  }
  /** Runs seconds of the race at once. */
  private ahead(sec: number): void { for (let i = 0; i < sec * 60 && !this.isOver && !this.panel; i++) this.step(1 / 60); }
}
